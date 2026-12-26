import test from 'node:test'
import assert from 'node:assert/strict'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {readFile,writeFile,mkdtemp,mkdir,cp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {preview} from './engine.js'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
const driver={name:'Demo',fs:32,qes:.48,qms:5,vas:55,re:3.4,le:1,sd:490,xmax:12,pe:350,disp:3,diam:316,cut:272,depth:192,flange:6}
test('Preview follows source edits and refuses a broken layout even with a cached HTML',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'iris-source-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  await mkdir(join(dir,'tools'))
  for(const name of ['tools/build.py','layout.json','src'])
    await cp(new URL('../../'+name,import.meta.url),join(dir,name),{recursive:true})
  const first=preview(dir)
  const layout=join(dir,'layout.json')
  const spec=JSON.parse(await readFile(layout))
  const file=join(dir,spec.order.find(x=>typeof x==='string'&&x.startsWith('src/')))
  await writeFile(file,(await readFile(file,'utf8'))+' ')
  const changed=preview(dir)
  assert.notEqual(changed.buildSha256,first.buildSha256)
  assert.equal(createHash('sha256').update(await readFile(changed.viewer)).digest('hex'),changed.buildSha256)
  await writeFile(layout,'{}')
  assert.throws(()=>preview(dir),/build.py/)
  assert.equal(createHash('sha256').update(await readFile(changed.viewer)).digest('hex'),changed.buildSha256)
})
test('MCP catalog, validation and project export',async()=>{
  const client=new Client({name:'test',version:'1'})
  await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('./server.js',import.meta.url))],env:{...process.env,IRIS_OUTPUT_DIR:process.env.IRIS_OUTPUT_DIR||tmpdir()}}))
  try{
    const call=async(name,args)=>{
      const r=await client.callTool({name,arguments:args})
      assert.ok(!r.isError,r.content[0].text)
      return JSON.parse(r.content[0].text)
    }
    const names=(await client.listTools()).tools.map(t=>t.name)
    for(const name of ['search_drivers','build_box','iris_calculate','iris_reference','iris_module','iris_editor'])
      assert.ok(names.includes(name))
    assert.ok((await client.callTool({name:'build_box',arguments:{driver,kind:'sealed',count:2}})).isError)
    for(const count of [2,1])for(const kind of ['vented','sealed']){
      const r=await call('build_box',{driver,count,wire:'parallel',kind,goal:kind==='vented'?{vb:60*count,fb:35}:{}})
      assert.equal(r.buildSha256,createHash('sha256').update(await readFile(r.viewer)).digest('hex'))
      const p=JSON.parse(await readFile(r.files.project)).params
      assert.equal(!!p.twin21,count===2)
      const html=await readFile(r.files.model3d,'utf8')
      const data=JSON.parse(html.match(/drivers,port}=(.*)/)[1])
      assert.equal(data.drivers.length,count)
      assert.equal(data.W,p.w)
      assert.equal(data.drivers[0].y,p.y)
      assert.equal(data.port?.pl,kind==='vented'?p.pl:undefined)
      assert.ok(r.f3Hz>0)
      if(kind==='vented')assert.ok(Math.abs(r.netLitres-60*count)<.1&&Math.abs(r.fbHz-35)<.1)
      assert.match(await readFile(r.files.front,'utf8'),/Ø 272/)
      assert.match(await readFile(r.files.panels,'utf8'),/Боковины/)
    }
    assert.ok((await call('search_drivers',{query:'IRIS Demo'})).length)
  }finally{await client.close()}
})
