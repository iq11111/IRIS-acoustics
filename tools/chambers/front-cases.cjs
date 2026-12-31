// SPDX-License-Identifier: AGPL-3.0-only
// D28-55. Bind the independent geometry fixtures and 51 frozen Q0 results
// to the actual R3 tree. No private project, code loading from JSON, or fork.
'use strict';
const assert=require('node:assert/strict');
const {root}=require('./cases.cjs');
const prior=require('./rogozhin-cases.cjs'),q0=require('../q0/jobs.cjs');
const pins=require('../../tests/qw-front-pins.json'),history=require('../q1/pins.json');
const F=require('../../tests/qw-front-fixture.cjs'),oracle=require('../../tests/wave-oracle.cjs');
const jobPins={control:history.control.jobSHA256,
  front:'6085bd23c693a084a187cf3ebc2e87539662de2188bd31332f46fb68b9fd01b0',
  rejected:'c8a5082f02b25d84d6b84efdb8aa14b9ae70c4751fc686dd3850920b41c3c6a1'};

function suite(revision){
  const previous=prior.suite(revision);
  const packs={control:previous.packs.control},sourceSHA256=packs.control.sourceSHA256;
  // prior.suite authenticates both live scopes and the R3 reconstruction.
  assert.equal(sourceSHA256,q0.fingerprint(root));
  const geometrySHA256=q0.fingerprint(root,['src/geometry']);
  assert.equal(geometrySHA256,previous.targets.geometrySHA256);
  const targets={schema:'iris.front.targets/1',revision,sourceSHA256,geometrySHA256,
    previousGeometrySHA256:history.geometrySHA256,previousSourceSHA256:history.sourceSHA256,
    packs:{control:previous.targets.packs.control},tolerances:F.refs.tolerance,
    oracle:require('../../tests/wave-acceptance.json').comparison};
  for(const [name,items] of [['front',F.jobs()],['rejected',F.guards()]]){
    const jobs=items.map(({id,input})=>({id,input}));
    packs[name]={schema:'iris.compute.jobs/1',revision,sourceSHA256,jobs};
    targets.packs[name]={jobSHA256:q0.digest(jobs),jobs:items.map(({id,input,goal,reason,path})=>{
      const inputSHA256=q0.digest(input);
      if(reason)return {id,inputSHA256,status:'blocked',reason,path};
      const c=input.geometry.cabinet;
      const net_m3=c.gross_m3-c.partitions_m3-c.isolated_m3-c.occupied_m3;
      F.near(net_m3,goal.net_m3,F.refs.tolerance.litres/1000);
      return {id,inputSHA256,status:'pass',heads:1,net_m3,reference:goal};
    })};
  }
  const ids=new Set();
  for(const [name,pack] of Object.entries(packs)){
    assert.equal(q0.digest(pack.jobs),jobPins[name],name+' changed normalized inputs');
    assert.equal(targets.packs[name].jobSHA256,jobPins[name]);
    for(const {id} of pack.jobs){assert(!ids.has(id));ids.add(id)}
  }
  assert.equal(ids.size,76);
  return {packs,targets,regeneration:previous.regeneration};
}
function verifyPackage(base,manifest,generated){
  // Exact file/order checks are shared. The raw historical targets remain
  // unchanged. Regeneration of the 702 ODE components uses the existing bound.
  const kit=prior.verifyPackage(base,manifest,generated);
  kit.verification.inputPins=jobPins;
  kit.verification.published=require('../../tests/qw-front-p12.json').release;
  assert.equal(kit.verification.exactControls,51);
  assert.equal(kit.verification.regeneration.checked,702);
  return kit;
}
const gate={guide:true,wave:true,oracle,portable:prior.portable,verifyBody:(body,goal)=>F.checkBody(body,goal.reference)};
module.exports={schema:'iris.front.source/1',parent:pins.parent,suite,verifyPackage,portable:prior.portable,
  pcTests:['tests/qw-front.cjs','tests/qw-front-transport.cjs'],pcCount:10,
  forBatch:()=>gate};
