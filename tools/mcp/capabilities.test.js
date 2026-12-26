import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {openIRIS,preview} from './engine.js'
import {inspectOrCall,calculate} from './calculations.js'
import {inventory} from './capabilities.js'
import {laboratory,labSchema} from './lab.js'

const baseline=JSON.parse(await readFile(new URL('./baseline-1.6.json',import.meta.url)))
const tools=[...baseline.tools,'iris_capabilities','iris_lab'].sort()
const coil={diameter:45,winding:18,plate:8,material:'cu'}
const radiator={vb:55,n:1,sd:300,m:80,add:20,cms:1,q:4,x:12,ql:9,u:2.83,r:1}

test('standard Preview, isolated preview and native reference results',async t=>{
  const e=await openIRIS(),{page}=e
  t.after(()=>e.browser.close())
  const report=await inventory(e,tools)
  assert.equal(report.baseline.version,'1.6.0')
  assert.equal(baseline.tools.length,18)
  assert.equal(Object.keys(baseline.methods).length,175)
  assert.deepEqual(report.counts,{tools:20,methods:175})
  assert.deepEqual(report.drift.methods,{added:[],removed:[],changed:[]})
  assert.deepEqual(report.drift.modules,{added:[],removed:[]})
  assert.deepEqual([...new Set(report.operations.map(x=>x.access))].sort(),['direct','editor','unavailable','unverified'])
  assert.ok(report.operations.some(o=>o.access==='editor'&&o.command==='cross23'))
  const project=await page.evaluate(()=>getAPI().Format20.project(getAPI().base))
  const run=o=>page.evaluate(laboratory,labSchema.parse({project,...o}))
  const original=structuredClone(project)
  const current=()=>page.evaluate(()=>getAPI().current())
  const snapshot=await current()
  await t.test('Preview15',async()=>{
    const r=await run({action:'preview',patch:{pl:270}})
    assert.deepEqual(await current(),snapshot)
    const [item]=await page.evaluate(calculate,{variants:[{project,params:{pl:270}}],frequencies:[]})
    assert.equal(r.after.net,item.summary.net)
    assert.equal(r.after.fb,item.summary.fb)
    assert.ok(r.series.before.points.length>100&&r.after.fb!==r.before.fb)
    await assert.rejects(run({action:'preview',patch:{x:1}}))
  })
  await t.test('radiator24',async()=>{
    const r=await run({action:'radiator',radiator,frequencies:[40],targetHz:25})
    const reference=await page.evaluate(({project,p})=>{
      const a=getAPI(),q=a.Format20.migrate(project)
      return a.lab.radiator(q,p,a.modules.TsBench.air(q)).point(40)
    },{project,p:radiator})
    assert.deepEqual(r.rows[0],reference)
    const tuned=await run({action:'radiator',radiator:{...radiator,add:r.addedGrams},frequencies:[25]})
    assert.ok(Math.abs(tuned.fb-25)<1e-7)
    assert.ok(Math.abs(r.rows[0].db-89.23492871752273)<1e-7)
    await assert.rejects(run({action:'radiator',radiator:{...radiator,n:9},frequencies:[40]}))
  })
  await t.test('noWave26',async()=>{
    const [item]=await page.evaluate(calculate,{demo:true,variants:[{kind:'ortho',goal:{vb:120}}],frequencies:[]})
    assert.ok(!item.error,item.error)
    const r=await run({action:'wave',project:item.project,frequencies:[40]})
    const reference=await page.evaluate(project=>{
      const a=getAPI(),q=a.Format20.migrate(project)
      return a.hearCurve27(q,a.noGeo26(q,q.nosov26)).sample(40)
    },item.project)
    assert.ok(Math.abs(r.rows[0].db-reference.db)<1e-7)
    await assert.rejects(run({action:'wave',project:item.project,frequencies:[1000]}))
    await assert.rejects(run({action:'wave',frequencies:[40]}))
  })
  await t.test('RISCone9',async()=>{
    const r=await run({action:'cone',coil})
    const native=await page.evaluate(c=>getAPI().lab.cone.coilSvg(c),coil)
    assert.equal(r.svg,native)
    assert.equal(r.coil.margin,5)
    assert.equal(r.coil.overlap,8)
    assert.match(r.svg,/^<svg/)
    assert.equal(Buffer.from(r.png,'base64').readUInt32BE(16),512)
    assert.throws(()=>labSchema.parse({project,action:'cone',coil:{...coil,winding:-1}}))
  })
  assert.deepEqual(project,original)
})

test('test copy detects changes and denies new or changed methods',async t=>{
  const build=preview()
  const src=build.source.replaceAll('return {example,fields,core,modes,air,branch,free,landmarks,solve,restore,inactive}',
    'return {example,fields,core,modes,air,branch,free,landmarks,solve,restore:newArg=>newArg,unlisted:()=>42}')
  assert.notEqual(src,build.source)
  const e=await openIRIS({...build,source:src,buildSha256:createHash('sha256').update(src).digest('hex')})
  t.after(()=>e.browser.close())
  const r=await inventory(e,tools)
  assert.deepEqual(r.drift.methods,{added:['TsBench.unlisted'],removed:['TsBench.inactive'],changed:['TsBench.restore']})
  assert.equal(r.counts.methods,173)
  for(const module of ['TsBench.unlisted','TsBench.restore','TsBench.inactive','RISCone9.render','constructor'])
    await assert.rejects(e.page.evaluate(inspectOrCall,{module,args:[]}),/Неизвестный метод/)
})

test('actual stdio registry and visual files',async t=>{
  const root=await mkdtemp(join(tmpdir(),'iris-cap-'))
  const client=new Client({name:'inventory',version:'1'})
  t.after(async()=>{await client.close();await rm(root,{recursive:true,force:true})})
  await client.connect(new StdioClientTransport({command:process.execPath,
    args:[fileURLToPath(new URL('./server.js',import.meta.url))],env:{...process.env,IRIS_OUTPUT_DIR:root}}))
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args},undefined,{timeout:120000})
    assert.ok(!r.isError,r.content[0].text)
    return JSON.parse(r.content[0].text)
  }
  const names=(await client.listTools()).tools.map(t=>t.name).sort()
  const report=await call('iris_capabilities',{})
  assert.deepEqual(report.tools,names)
  assert.deepEqual(names,tools)
  assert.deepEqual(JSON.parse(await readFile(report.file)).baseline,baseline)
  const {project}=await call('iris_reference',{section:'project'})
  const result=await call('iris_lab',{action:'cone',project,coil})
  for(const file of Object.values(result.files))assert.ok((await readFile(file)).length>100)
})
