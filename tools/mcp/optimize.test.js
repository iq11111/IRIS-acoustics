import test from 'node:test'
import assert from 'node:assert/strict'
import {openIRIS} from './engine.js'
import {calculate} from './calculations.js'
import {optimize,rank,gridMetrics} from './optimize.js'

const driver={name:'Synthetic',fs:36,qes:.46,qms:5,vas:38,re:3.4,le:.9,sd:330,xmax:13,pe:300,disp:2.5,diam:265,depth:145,cut:228,flange:6}
const params={w:490,h:360,d:374,t:18,x:199.5,y:166.5,px:400,py:180,pl:160,volts:2.83,dist:1,angle:0,rs:0}
const pr25={n:1,sd:300,m:80,cms:1,add:20,q:4,x:12,disp:.5,depth:50,diam:245,cut:221,spots:[{face:'back',u:245,v:180}]}
const task={driver,box:params,pr25,band:[25,100],budget:27,stepMm:1,
  priorities:['ripple','volume'],limits:{depth:900},tsPct:5,toleranceMm:1}

test('interpolation and missing metrics',()=>{
  const m=gridMetrics([{f:20,spl:80,exc:2},{f:100,spl:90,exc:3}],[20,60,100],'sealed')
  assert.equal(m.ripple,10)
  assert.equal(m.spl,80)
  assert.equal(m.z,null)
  assert.equal(m.air,null)
  assert.equal(m.exc,3)
})

test('only feasible, non-dominated alternatives',()=>{
  const entries=[[1,4],[2,2],[3,3],[0,0]].map(([ripple,volume],i)=>({id:i,metrics:{ripple,volume},reasons:i===3?['limit']:[]}))
  assert.deepEqual(rank(entries,task.priorities).map(c=>c.id),[0,1])
  assert.deepEqual(rank(entries,['volume','ripple']).map(c=>c.id),[1,0])
})

test('Preview compares nine families with equal budgets',async t=>{
  const {page,browser}=await openIRIS()
  t.after(()=>browser.close())
  for(const priorities of [task.priorities,['low','spl','volume']]){
    const results=[]
    for(const strategy of ['initial','adaptive']){
      const r=await optimize(page,{...task,strategy,priorities})
      assert.equal(r.families.length,9)
      assert.equal(r.trials.length,27)
      assert.equal(r.status,'verified')
      assert.equal(r.sensitivity.length,4)
      assert.ok(r.sensitivity.every(a=>a.metrics&&a.delta))
      assert.equal(r.counts.search,task.budget)
      assert.ok(r.alternatives.every(a=>a.geometry.w>0))
      assert.ok(r.trials.filter(a=>a.filters).every(a=>a.filters.hp===0&&a.filters.lp===0))
      assert.ok(r.families.every(f=>f.accepted||f.reasons.length))
      assert.ok(r.trials.some(a=>a.kind==='passive'&&a.metrics))
      assert.ok(r.trials.some(a=>a.kind==='bp6'&&a.metrics))
      const [again]=await page.evaluate(calculate,{variants:[{project:r.winner.project}],frequencies:[]})
      assert.equal(again.summary.net,r.winner.metrics.volume)
      assert.ok(r.front.every(id=>!r.trials[id].reasons.length))
      console.log(strategy,priorities[0],r.winner.kind,r.winner.metrics[priorities[0]],r.front.length)
      results.push(r)
    }
    assert.equal(results[0].trials.length,results[1].trials.length)
    const key=priorities[0]
    assert.ok(results[1].winner.metrics[key]<=results[0].winner.metrics[key])
    assert.ok(results[1].alternatives.length)
    assert.ok(results[1].alternatives.every(a=>Object.values(a.delta).some(d=>d!==0)))
  }
  const exhausted=await optimize(page,{...task,pr25:undefined,limits:{spl:200},budget:9})
  assert.equal(exhausted.status,'exhausted')
  assert.ok(exhausted.families.every(f=>f.reasons.length))
  assert.ok(!exhausted.winner)
  const thermal=await optimize(page,{...task,box:{...params,hp:15,lp:120},budget:18,varyFilters:true,
    coil:{material:'cu',ambient:20,mass:10,rth:2,winding:18,plate:8,hz:50,duration:1,pause:1},
    limits:{temperature:100}})
  assert.ok(thermal.trials[0].metrics.temperature>20)
  assert.ok(thermal.trials[0].metrics.temperature>thermal.trials[0].metrics.afterPause)
  assert.ok(thermal.trials.some(a=>a.filters&&a.filters.hp!==15))
  assert.ok(thermal.trials[8].reasons.length)
  await assert.rejects(optimize(page,{...task,band:[100,25]}),/полоса/)
  const impossible=await optimize(page,{...task,limits:{width:200}})
  assert.equal(impossible.status,'incompatible')
})
