// SPDX-License-Identifier: AGPL-3.0-only
// Data for the PR companion. Jobs contain only SI objects (or existing Q0 controls).
'use strict';
const assert=require('node:assert/strict');
const {root,controls,write}=require('./cases.cjs');
const q0=require('../q0/jobs.cjs'),oracle=require('../../tests/passive-oracle.cjs');
const rules=require('../../tests/passive-acceptance.json');
const old=require('../../tests/chamber-fixtures.cjs'),beds=require('../../tests/passive-fixtures.cjs');
const previous=require('../../tests/passive-pins.json');
const fingerprints={...require('../../tests/chamber-pins.json').jobs,...previous.jobs};
function control(){
  assert.equal(previous.revision,rules.base);assert.equal(previous.receipt,rules.receiptSHA256);
  const sets={smoke:old.small(),band:[...old.bands()],pair:[...old.pairs()]};
  const before=Object.entries(previous.jobs).map(([id,goal])=>{
    const job=sets[goal.batch].find(t=>t.id===id);
    assert(job&&goal.inputSHA256===q0.digest(job.input));
    return job;
  });
  return [...controls(),...before];
}
function objective(name,{id,input}){
  const inputSHA256=q0.digest(input);
  if(name==='control'){
    const pin=fingerprints[id];assert.equal(pin.inputSHA256,inputSHA256,id);
    return {id,inputSHA256,status:pin.status,outputSHA256:pin.outputSHA256,
      reason:pin.status==='blocked'?'VERSION_MISMATCH':null};
  }
  assert(!Object.hasOwn(fingerprints,id));
  const m=oracle.model(input),p=input.radiator,free=p.state==='free';
  return {id,inputSHA256,status:'pass',net_m3:m.net,compliance_m3_Pa:m.Cab,mass_kg:m.mp,
    fb_Hz:free?m.wb/(2*Math.PI):null,external:[input.heads[0].id,...(free?[p.id]:[])]};
}
function suite(revision){
  assert.match(revision,/^[a-f0-9]{40}$/);
  const sourceSHA256=q0.fingerprint(root),geometrySHA256=q0.fingerprint(root,['src/geometry']);
  const targets={schema:'iris.passive.targets/1',revision,sourceSHA256,geometrySHA256,
    comparison:rules.comparison,fixture:rules.fixture,packs:{}};
  const groups={control:control(),smoke:beds.smoke(),matrix:[...beds.matrix()]};
  const packs={},seen=new Set();
  assert.deepEqual(Object.values(groups).map(x=>x.length),[28,8,72]);
  for(const [name,jobs] of Object.entries(groups)){
    packs[name]={schema:'iris.compute.jobs/1',revision,sourceSHA256,jobs};
    targets.packs[name]={jobSHA256:q0.digest(jobs),jobs:jobs.map(job=>{
      assert(!seen.has(job.id));seen.add(job.id);
      return objective(name,job);
    })};
  }
  return {packs,targets};
}
function verifyBody(y,goal){
  const eps=rules.comparison.atol;
  assert.deepEqual(y.rows[0].radiation.map(x=>x.id),goal.external);
  assert(Math.abs(y.volume.cells[0].compliance_m3_Pa-goal.compliance_m3_Pa)<=eps.m3_Pa);
  assert(Math.abs(y.alignment.parameters.mass_kg-goal.mass_kg)<=eps.kg);
  if(goal.fb_Hz===null)assert.equal(y.alignment.fb_Hz,null);
  else assert(Math.abs(y.alignment.fb_Hz-goal.fb_Hz)<=eps.Hz);
}
module.exports={schema:'iris.passive.source/1',parent:rules.base,suite,oracle,verifyBody};
if(require.main===module)write(suite,...process.argv.slice(2));
