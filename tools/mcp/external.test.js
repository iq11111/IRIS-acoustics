import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {openIRIS} from './engine.js'
import {calculate} from './calculations.js'
import {compare,prepare,curve,combine} from './external.js'

test('absolute SPL, peak frequency shift and native grid limits',()=>{
  const ref=[[20,75],[30,80],[40,79]]
  const r=curve(ref,'Hz;dB SPL\r\n20;76,0\r\n30;78\r\n40;81')
  assert.equal(r.peakShiftHz,10)
  assert.equal(r.peakDeltaDb,1)
  assert.equal(r.maxAbsDb,2)
  assert.ok(Math.abs(r.rmsDb-Math.sqrt(3))<1e-10)
  for(const rows of ['20,75\n30,80','20,75\n31,80\n40,79','20,75\n30,NaN\n40,79','20,75\n20,80\n40,79'])
    assert.throws(()=>curve(ref,rows))
})

test('BP6 exchange binds all three independent slots to one run',async t=>{
  const root=await mkdtemp(join(tmpdir(),'iris-external-'))
  const engine=await openIRIS()
  t.after(async()=>{await engine.browser.close();await rm(root,{recursive:true,force:true})})
  const params={w:490,h:360,d:374,t:18,diam:265,depth:145,driverDepth:145,cut:228,x:199.5,y:166.5,
    fs:36,qes:.46,qms:5,vas:38,re:3.4,le:.9,sd:330,xmax:13,pe:300,disp:2.5,volts:2.83,rs:0,
    bp22:{order:6,rear:280,df:74,dr:62,lf:159,lr:231,qf:9,qr:9,pf:32,pr:32,end:.732,extra:0}}
  const [item]=await engine.page.evaluate(calculate,{demo:true,frequencies:[],variants:[{kind:'bp6',params}]})
  const task=await prepare(root,engine,{project:item.project,mode:'synthetic',band:[20,100]})
  assert.equal(task.kind,'bp6')
  assert.deepEqual(task.chambers.map(c=>c.role),['rear','front'])
  assert.deepEqual(task.chambers.map(c=>c.diameterMm),[62,74])
  assert.ok(task.chambers.every(c=>c.netL>0&&c.tuningHz>0))
  const payload=JSON.parse(await readFile(join(task.dir,'handoff.json'),'utf8'))
  assert.equal(payload.grid.length,task.points)
  assert.ok(!payload.reference)
  assert.equal(payload.requests[0].conditions.units.volts,'Vrms')
  const ref=JSON.parse(await readFile(join(task.dir,'reference.json'),'utf8'))
  const results=task.requests.map((request,i)=>({...request,version:'fixture',format:'CSV',
    exportedAt:new Date().toISOString(),evidence:'synthetic-'+i,
    csv:ref.map(([f,s])=>[f,s+i+1].join(',')).join('\n')}))
  const run=results=>compare(root,{runId:task.runId,results})
  const partial=await run(results.slice(0,2))
  assert.equal(partial.missing.length,1)
  assert.equal(partial.matrix.length,27)
  for(const change of [
    r=>r.ticket=results[1].ticket,r=>r.exportedAt='2000-01-01T00:00:00Z',
    r=>r.conditions.volts=5,r=>r.conditions.dist=2,r=>r.conditions.unit='dB',
    r=>r.csv=results[1].csv,r=>r.runId=results[1].ticket,r=>r.program=results[1].program,
    r=>r.chambers.reverse(),r=>r.driver.fs++,r=>r.chambers[0].netL++
  ]){
    const bad=structuredClone(results)
    change(bad[0])
    await assert.rejects(run(bad))
  }
  const done=await run(results)
  assert.equal(done.status,'synthetic')
  assert.equal(done.missing.length,0)
  assert.ok(done.comparisons.every((c,i)=>Math.abs(c.rmsDb-i-1)<1e-8))
  assert.equal(done.matrix.filter(m=>m.output==='synthetic').length,3)
  assert.ok(!done.validated)
  assert.equal((await readFile(join(done.dir,'levels-1.csv'),'utf8')).split('\n').length,1+task.points)
  const bench=await prepare(root,engine,{project:item.project,mode:'bench',band:[20,100]})
  await assert.rejects(compare(root,{runId:bench.runId,results}))
  const copy={...results[0],...bench.requests[0],exportedAt:new Date().toISOString(),
    csv:ref.map(row=>row.join(',')).join('\n')}
  await assert.rejects(compare(root,{runId:bench.runId,results:[copy]}),/совпадает/)
  await assert.rejects(compare(root,{runId:'../invalid',results:[]}))

})

test('matrix keeps nine projects, operation status and evidence separate',async t=>{
  const root=await mkdtemp(join(tmpdir(),'iris-matrix-'))
  const engine=await openIRIS()
  t.after(async()=>{await engine.browser.close();await rm(root,{recursive:true,force:true})})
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
  const items=await engine.page.evaluate(calculate,{variants,demo:true,frequencies:[]})
  const reports=[]
  for(const kind of ['bp6','bp4',...kinds.filter(k=>!k.startsWith('bp'))]){
    const project=items[kinds.indexOf(kind)].project
    const task=await prepare(root,engine,{project,mode:'synthetic',band:[25,100]})
    assert.equal(task.kind,kind)
    const {reportId}=await compare(root,{runId:task.runId,attempts:[{
      program:'WinISD',version:'fixture',format:'test',input:'reported',calculation:'failed',
      output:'untested',reason:'synthetic failure',evidence:'fixture-'+kind}]})
    reports.push({runId:task.runId,reportId})
  }
  const combined=await combine(root,reports)
  assert.equal(combined.matrix.length,27)
  assert.ok(combined.matrix.every(r=>r.reason&&r.source))
  assert.equal(combined.matrix.filter(r=>r.calculation==='failed').length,9)
  await assert.rejects(combine(root,[reports[0],reports[0]]))
  await assert.rejects(combine(root,[{...reports[0],reportId:'../other'}]))
})
