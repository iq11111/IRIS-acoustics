import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {openIRIS} from './engine.js'
import {calculate,inspectOrCall} from './calculations.js'

test('Workshop through stdio',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'iris-tools-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const client=new Client({name:'workshop',version:'1'})
  await client.connect(new StdioClientTransport({command:process.execPath,
    args:[fileURLToPath(new URL('./server.js',import.meta.url))],env:{...process.env,IRIS_OUTPUT_DIR:dir}}))
  t.after(()=>client.close())
  async function call(name,args){
    const reply=await client.callTool({name:'iris_'+name,arguments:args},undefined,{timeout:180000})
    assert.ok(!reply.isError,reply.content[0].text)
    const data=JSON.parse(reply.content[0].text)
    if(data.file)data.result=JSON.parse(await readFile(data.file))
    return data
  }
  const {browser,page}=await openIRIS()
  t.after(()=>browser.close())
  const {project}=await page.evaluate(inspectOrCall,{section:'project'})
  const variants=['bp4','bp6','passive','ortho'].map(kind=>({kind,goal:kind==='ortho'?{vb:120}:{fb:40}}))
  variants.push({kind:'bp4',goal:{width:1}})
  const results=await page.evaluate(calculate,{demo:true,frequencies:[40],variants})
  for(const [i,{kind}] of variants.slice(0,4).entries())await t.test('goal '+kind,()=>{
    const r=results[i]
    assert.ok(!r.error,r.error)
    assert.equal(r.summary.kind,kind)
    assert.ok(r.summary.warnings.some(x=>x.includes('Локальный подбор')))
    assert.ok(kind==='ortho'?Math.abs(r.summary.net-120)<2:Math.abs(r.summary.fb-40)<1)
  })
  assert.ok(results.at(-1).error)
  await t.test('ocr',async()=>{
    const image=await page.evaluate(()=>{
      const c=document.createElement('canvas')
      c.width=640;c.height=280
      const ctx=c.getContext('2d')
      ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
      ctx.fillStyle='black';ctx.font='50px Arial'
      ctx.fillText('Fs 36 Hz',40,90);ctx.fillText('Vas 38 L',40,180)
      return c.toDataURL().split(',')[1]
    })
    const data=await call('ocr',{image})
    assert.equal(data.fields.fs,36,data.text)
    assert.equal(data.ocrVerified,false)
    assert.equal(data.fields.vas,38,data.text)
    const russian=await call('ocr',{image,language:'rus'})
    assert.equal(russian.fields.fs,36,russian.text)
    assert.equal(russian.fields.vas,38,russian.text)
  })
  await t.test('cut',async()=>{
    const data=await call('cut',{project,stock:{trim:10,kerf:4}})
    assert.equal(data.pieces.length,6)
    for(const a of data.pieces){
      assert.ok(a.left>=10&&a.top>=10&&a.left+a.w<=2430&&a.top+a.h<=1210)
      for(const b of data.pieces)if(a!==b&&a.sheet===b.sheet)
        assert.ok(Math.max(a.left-b.left-b.w,b.left-a.left-a.w,a.top-b.top-b.h,b.top-a.top-a.h)>=4)
    }
    assert.equal((await readFile(data.pdf)).subarray(0,4).toString(),'%PDF')
    assert.equal((await readFile(data.csv,'utf8')).trim().split('\n').length,7)
  })
  const frequencies=[50,100]
  await t.test('duo',async()=>{
    const upper={...project,params:{...project.params,vent:false,fs:44,vas:35}}
    const data=await call('duo',{project,upper,frequencies})
    assert.ok(data.result.rows.every(r=>Number.isFinite(r.sum)&&r.low!==r.high))
    assert.ok((await readFile(data.model,'utf8')).includes('duo29'))
    const saved=JSON.parse(await readFile(data.project))
    assert.equal(await page.evaluate(p=>getAPI().load(p).duo29.peer.fs,saved),44)
  })
  await t.test('phase',async()=>{
    const ports20=[{pd:70,pl:220,px:459,py:110,tubeId28:2}]
    const {result}=await call('phase',{project:{...project,params:{...project.params,ports20}},frequencies})
    assert.equal(result.length,2)
    assert.deepEqual(result[0].waves28.map(w=>w.id).sort(),[0,1,2])
    assert.ok(result[0].waves28.every(w=>Number.isFinite(w.phase)))
  })
  await t.test('motion',async()=>{
    const samples=Array(9000).fill(0)
    samples[8500]=1
    const {result}=await call('motion',{project,rate:8000,volts:2,samples})
    assert.equal(result.out.length,2)
    assert.equal(result.out[0].length,9000)
    assert.ok(result.peak[0].v>0&&result.peak[0].idx>8192)
  })
  await t.test('air',async()=>{
    const {result}=await call('air',{project,frequencies,points:[{x:.2,y:.2,z:.1}],times:[0,.003]})
    assert.ok(result.rms[0]>0)
    assert.notDeepEqual(result.frames[0].value,result.frames[1].value)
  })
  await t.test('room',async()=>{
    const {result}=await call('room',{room:{w:5,d:4,h:3,poly:[[0,0],[5,0],[0,4]]},
      points:[{x:1,y:1,z:1},{x:4,y:3,z:1}]})
    assert.deepEqual(result.map(p=>p.inside),[true,false])
  })
})
