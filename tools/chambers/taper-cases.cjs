// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Recreate all fields from deterministic SI data, never from the solver
// under test. Pins were captured from the accepted 3E-1 receipt.
const assert=require('node:assert/strict');
const {root,write}=require('./cases.cjs');
const portable=require('./taper-portable.cjs');
const q0=require('../q0/jobs.cjs'),oracle=require('../../tests/taper-oracle.cjs');
const rules=require('../../tests/taper-acceptance.json'),beds=require('../../tests/taper-fixture.cjs');
const previous=require('../../tests/taper-pins.json');
function control(){
  assert.equal(previous.revision,rules.base);assert.equal(previous.receipt,rules.receiptSHA256);
  const old=require('./wave-cases.cjs').suite(rules.base).packs;
  return Object.entries(previous.jobs).map(([id,p])=>{
    const job=old[p.batch].jobs.find(j=>j.id===id);
    assert(job&&p.inputSHA256===q0.digest(job.input),id);
    return job;
  });
}
function objective(name,{id,input},guard){
  const inputSHA256=q0.digest(input);
  if(name==='control'){
    const pin=previous.jobs[id];assert.equal(pin.inputSHA256,inputSHA256,id);
    return {id,inputSHA256,status:pin.status,outputSHA256:pin.outputSHA256,
      reason:pin.status==='blocked'?'VERSION_MISMATCH':null};
  }
  if(guard)return {id,inputSHA256,status:'blocked',reason:guard.reason,path:guard.path};
  const m=oracle.model(input),grid=input.frequencies_Hz;
  // JSON encodes -0 as 0. Canonicalize only the reference samples
  // transported as JSON, never the working solution or tolerance.
  const pair=v=>v==null?null:v.map(x=>{
    assert(Number.isFinite(x),'non-finite reference');return Object.is(x,-0)?0:x;
  });
  const samples=[0,Math.floor(grid.length/2),grid.length-1].map(index=>{
    const v=oracle.full(input,m,grid[index],false);
    return {index,f_Hz:v.f,pressure_Pa:pair(v.inlet),flow_m3_s:pair(v.um),sum_Pa:pair(v.field),impedance_ohm:pair(v.ze)};
  });
  return {id,inputSHA256,status:'pass',axis_m:m.axis,cutoff_Hz:m.cutoff,
    net_m3:m.net??null,heads:input.driver?1:0,samples};
}
function suite(revision){
  assert.match(revision,/^[a-f0-9]{40}$/);
  const sourceSHA256=q0.fingerprint(root),geometrySHA256=q0.fingerprint(root,['src/geometry']);
  const targets={schema:'iris.taper.targets/1',revision,sourceSHA256,geometrySHA256,
    comparison:rules.comparison,cone:rules.cone,exp:rules.exp,packs:{}};
  const reject=beds.blocked();
  const groups={control:control(),smoke:beds.smoke(),matrix:[...beds.matrix()],
    guards:reject.map(({id,input})=>({id,input}))};
  const packs={},seen=new Set();
  assert.deepEqual(Object.values(groups).map(x=>x.length),[52,8,64,8]);
  for(const [name,jobs] of Object.entries(groups)){
    packs[name]={schema:'iris.compute.jobs/1',revision,sourceSHA256,jobs};
    targets.packs[name]={jobSHA256:q0.digest(jobs),jobs:jobs.map(job=>{
      assert(!seen.has(job.id));seen.add(job.id);
      return objective(name,job,reject.find(g=>g.id===job.id));
    })};
  }
  return {packs,targets};
}
function verifyBody(y,goal){
  assert.equal(y.schema,'iris.taper.result/1');
  assert.equal(y.source.kind,goal.heads?'voltage':'flow');
  if(goal.net_m3!==null)assert(Math.abs(y.chambers.rear.net_m3-goal.net_m3)<rules.comparison.atol.m3);
  const {atol,relative}=rules.comparison;
  assert(Math.abs(y.geometry.length_m-goal.axis_m)<=atol.m);
  assert(Math.abs(y.geometry.cutoff_Hz-goal.cutoff_Hz)<=atol.Hz);
  for(const v of goal.samples){
    const row=y.rows[v.index],r=row.response;
    assert.equal(row.frequency_Hz,v.f_Hz);
    for(const [x,b,u] of [[r.tap.pressure_Pa,v.pressure_Pa,'Pa'],[r.mouth.flow_m3_s,v.flow_m3_s,'m3_s'],
      [r.field?.sum_Pa??null,v.sum_Pa,'Pa'],[r.electrical?.impedance_ohm??null,v.impedance_ohm,'ohm']]){
      if(b===null)assert.equal(x,null);
      else assert(Math.hypot(x[0]-b[0],x[1]-b[1])<=atol[u]+relative*Math.max(Math.hypot(...x),Math.hypot(...b)));
    }
  }
}
module.exports={schema:'iris.taper.source/1',parent:portable.parent,suite,oracle,verifyBody,wave:true,taper:true,
  portable,verifyPackage:portable.verifyPackage};
if(require.main===module)write(revision=>{
  const {packs,targets:fresh}=suite(revision),targets=portable.reference(revision);
  portable.compareTargets(fresh,targets);
  return {packs,targets};
},...process.argv.slice(2));
