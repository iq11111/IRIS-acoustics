import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'

test('Native projects, curves, editor and auxiliary calculations',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'iris-mcp-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const client=new Client({name:'integration',version:'1'})
  await client.connect(new StdioClientTransport({command:process.execPath,
    args:[fileURLToPath(new URL('./server.js',import.meta.url))],env:{...process.env,IRIS_OUTPUT_DIR:dir}}))
  t.after(()=>client.close())
  async function call(name,args={}){
    const reply=await client.callTool({name,arguments:args},undefined,{timeout:180000})
    assert.ok(!reply.isError,reply.content[0].text)
    return JSON.parse(reply.content[0].text)
  }
  const kinds=['sealed','vented','passive','bp4','bp6','horn','qw','bh','ortho']
  const params={w:490,h:360,d:374,t:18,diam:265,depth:145,driverDepth:145,cut:228,x:199.5,y:166.5,
    fs:36,qes:.46,qms:5,vas:38,re:3.4,le:.9,sd:330,xmax:13,pe:300,disp:2.5,volts:2.83,rs:0}
  const variants=kinds.map(kind=>({kind,params:{...params}}))
  Object.assign(variants[1].params,{px:400,py:180,pl:160})
  variants[2].params.pr25={n:1,sd:300,m:80,cms:1,add:20,q:4,x:12,disp:.5,depth:50,diam:245,cut:221,spots:[{face:'back',u:245,v:180}]}
  for(const [index,order] of [[3,4],[4,6]])variants[index].params.bp22={order,rear:280,df:74,dr:62,lf:159,lr:231,qf:9,qr:9,pf:32,pr:32,end:.732,extra:0}
  variants[8].params.driverDepth=115
  variants[8].params.depth=115
  variants[8].params.t=13
  const room={w:5,d:4,h:3,sources:[{x:0,y:2,z:1}],listener:{x:1,y:2,z:1},alpha:[0,1,1,1,1,1],order:1}
  const {results}=await call('iris_calculate',{demo:true,variants,room})
  assert.equal(results.length,9)
  for(const [i,r] of results.entries()){
    assert.ok(!r.error,kinds[i]+': '+r.error)
    const curves=JSON.parse(await readFile(r.files.curves))
    assert.ok(curves.rows.length>10)
    assert.ok(curves.room.rows.length>10)
    assert.ok(Math.abs(curves.room.modes[0].f-34.3)<.001)
    assert.ok(Math.abs(r.net-[47.218448,46.1906,46.718448,44.53849,43.76494,47.218448,108.31054,165.00644,43.50374][i])<.001,kinds[i]+' '+r.net)
    assert.ok((await readFile(r.files.model3d,'utf8')).includes('IRIS'))
    assert.match(await readFile(r.files.drawing1,'utf8'),/<svg/)
    assert.ok((await readFile(r.files.panels,'utf8')).length>60)
    if(i!==8){
      const expected=[67.9708014,37.0615948,48.9434298,40.2838655,39.5167303,50.9594154,33.7894311,32.0004554]
      assert.ok(Math.abs(r.f3-expected[i])<.001,kinds[i]+' F3: '+r.f3)
    }
  }
  const projects=await Promise.all(results.map(r=>readFile(r.files.project,'utf8').then(JSON.parse)))
  const original=structuredClone(projects)
  const grids=await Promise.all(results.map(r=>readFile(r.files.curves,'utf8').then(s=>JSON.parse(s).rows)))
  const frequencies=[...new Set(grids.flatMap(g=>[g[0].f,g.at(-1).f]))]
  const reopened=await call('iris_calculate',{variants:projects.map(project=>({project})),frequencies})
  const refused=await call('iris_calculate',{variants:projects.map(project=>({project:{...project,schemaVersion:999}}))})
  for(const [i,kind] of kinds.entries()){
    const r=reopened.results[i],grid=grids[i]
    assert.ok(!r.error,kind+' '+r.error)
    assert.deepEqual(JSON.parse(await readFile(r.files.project)).params,projects[i].params,kind)
    assert.equal(r.net,results[i].net,kind)
    for(const point of [grid[0],grid.at(-1)]){
      const sample=r.samples.find(x=>x.requested===point.f)
      assert.equal(sample.f,point.f,kind)
      assert.ok(Math.abs(sample.spl-point.spl)<1e-7,kind)
    }
    assert.match(refused.results[i].error,/верс|схем|формат|schema/i,kind)
    assert.deepEqual(JSON.parse(await readFile(results[i].files.project)),original[i])
    assert.deepEqual(JSON.parse(await readFile(results[i].files.run)).request.variants,[variants[i]])
  }
  const project=projects[3]
  const units={diam:'cm',sd:'mm2',vas:'m3',re:'ohm',volts:'Vrms',pe:'W'}
  const converted={kind:'sealed',params:{...params,diam:26.5,sd:33000,vas:.038},units}
  const inputs=await call('iris_calculate',{demo:true,variants:[converted,
    {...converted,units:{volts:'W'}},{...converted,units:{pe:'Vrms'}},
    {...converted,units:{re:'W'}},{kind:'sealed',params:{...params,pe:0,xmax:0}},
    {kind:'sealed',ocrVerified:false},{kind:'sealed',params:{...params,sd:33000}}]})
  assert.equal(inputs.results[0].net,results[0].net)
  assert.equal(inputs.results[0].f3,results[0].f3)
  for(const [i,key] of [[1,'volts'],[2,'pe'],[3,'re'],[5,'OCR'],[6,'sd']])
    assert.match(inputs.results[i].error,new RegExp(key,'i'))
  assert.ok(inputs.results[4].warnings.some(w=>w.includes('Pe')&&w.includes('Xmax')))
  const incomplete=await client.callTool({name:'iris_calculate',arguments:{
    driver:{name:'Example',fs:36,qes:.46,qms:5,vas:38,re:3.4,sd:330},variants:[{kind:'sealed'}]}})
  assert.ok(incomplete.isError)
  assert.match(incomplete.content[0].text,/diam|cut|depth/)
  const ports=['tube','slot','floor','elbow'].map(port=>({kind:'vented',goal:{port,fb:35,vb:60}}))
  const batch=await call('iris_calculate',{demo:true,variants:[{project},{project:{...project,schemaVersion:999}},
    ...ports,...['horn','qw','bh'].map(kind=>({kind,goal:{}})),
    {kind:'sealed',params:{isobaric:'series'},goal:{}},{kind:'vented',params:{unexpected:1}}]})
  assert.equal(batch.results[0].net,results[3].net)
  assert.ok(batch.results[1].error)
  for(const [i,result] of batch.results.slice(2,10).entries()){
    assert.ok(!result.error,result.error)
    const data=JSON.parse(await readFile(result.files.project)).params
    if(i<4){
      assert.equal(!!data.slot,i>0)
      assert.equal(!!data.floor,i>=2)
      assert.equal(!!data.bend,i===3)
      assert.ok(Math.abs(result.fb-35)<.2)
    }
    if(i===7)assert.equal(data.isobaric,'series')
  }
  assert.ok(batch.results.at(-1).error)
  const info=await call('iris_reference')
  assert.ok(info.fields.fs)
  const ts=await call('iris_module',{module:'TsBench.solve',args:[info.tsExample]})
  assert.ok(ts.result.params.fs>0)
  const projection=await call('iris_module',{module:'PR25.project',
    args:[params,'front',[[2,0,0,1],[0,3,0,2]],0,[5,11]]})
  assert.deepEqual(projection.result.uv,[2,3])
  const sealed=JSON.parse(await readFile(results[0].files.project))
  const flex=await call('iris_module',{module:'Flex13.prepare',args:[sealed.params,null,{quality:0}]})
  assert.equal(JSON.parse(await readFile(flex.file)).blocks.length,6)
  assert.ok((await client.callTool({name:'iris_module',arguments:{module:'constructor.constructor'}})).isError)
  const request=(await call('iris_reference',{section:'vehicle'})).sample
  const search=await call('iris_module',{module:'QW19.search',args:[request]})
  assert.ok(search.result.ok)
  const candidate=JSON.parse(await readFile(search.result.candidates[0].path))
  const report=await call('iris_module',{module:'QW19.report',args:[request,candidate]})
  assert.match(await readFile(report.drawing,'utf8'),/<svg/)
  const ui=await call('iris_editor',{action:'open',project})
  assert.ok(ui.controls.length>0)
  const saved=await call('iris_editor',{action:'project'})
  assert.equal(saved.project.params.bp22.order,4)
  const click=async control=>{
    assert.ok(control,'Missing editor control')
    return call('iris_editor',{action:'click',ref:control.ref,waitMs:250})
  }
  const menu=await click(ui.controls.find(c=>c.menu==='0'))
  const files=await click(menu.controls.find(c=>c.command==='save'))
  assert.equal(JSON.parse(await readFile(files.downloads[0].path)).params.bp22.order,4)
  const single=await click(files.controls.find(c=>c.id==='sealed'))
  assert.deepEqual(single.errors,[])
  assert.ok(!(await call('iris_editor',{action:'project'})).project.params.bp22)
  await call('iris_editor',{action:'press',value:'Control+z'})
  assert.equal((await call('iris_editor',{action:'project'})).project.params.bp22.order,4)
  const shot=await client.callTool({name:'iris_editor',arguments:{action:'inspect',screenshot:true}})
  assert.equal(shot.content[1].type,'image')
  const view=JSON.parse(shot.content[0].text)
  const fileMenu=await click(view.controls.find(c=>c.menu==='0'))
  const picker=await click(fileMenu.controls.find(c=>c.command==='open'))
  assert.ok(picker.awaitingFile)
  await call('iris_editor',{action:'upload',file:{name:'example.json',
    base64:(await readFile(results[4].files.project)).toString('base64')},waitMs:350})
  const imported=await call('iris_editor',{action:'project'})
  assert.equal(imported.project.params.bp22.order,6)
  await call('iris_editor',{action:'close'})
})
