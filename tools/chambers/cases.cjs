// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Fixed trust boundary. No dynamic path, external executable, v29 project or UI data.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const q0=require('../q0/jobs.cjs');
const root=path.resolve(__dirname,'../..');
const rules=require('../../tests/chamber-acceptance.json');
const pins=require('../../tests/chamber-pins.json');
const oracle=require('../../tests/chamber-oracle.cjs');
const beds=require('../../tests/chamber-fixtures.cjs');
function controls(){
  assert.equal(pins.revision,rules.base);assert.equal(pins.source,rules.receipt3cSHA256);
  const old=require('../duct/cases.cjs'),m=require('../../tests/duct-fixtures.cjs');
  const lists={control:old.control(),matrix:[...m.batches()],walls:[...m.rotations()]};
  return Object.entries(pins.jobs).map(([id,pin])=>{
    const item=lists[pin.batch].find(a=>a.id===id);
    assert(item);assert.equal(q0.digest(item.input),pin.inputSHA256,id);
    if(pin.batch==='control')assert.equal(old.controls[id],pin.outputSHA256);
    return item;
  });
}
function objective({id,input}){
  const inputSHA256=q0.digest(input);
  if(Object.hasOwn(pins.jobs,id)){
    const {status,outputSHA256}=pins.jobs[id];
    return {id,inputSHA256,status,outputSHA256,reason:status==='blocked'?'VERSION_MISMATCH':null};
  }
  // Use only the independent algebraic construction to freeze physical targets.
  // The full unreduced system is solved at comparison time on the receiving PC.
  const m=oracle.model(input);
  return {id,inputSHA256,status:'pass',topology:input.topology,
    net_m3:m.volumes[0]+m.volumes[1],cells_m3:m.volumes,compliance_m3_Pa:m.cells.map(c=>c.C),
    mass_kg_m4:m.arms.map(b=>b.M),external:m.iso?[input.heads[1].id]:m.arms.filter(x=>!x.inner).map(x=>x.id)};
}
function suite(revision){
  assert.match(revision,/^[0-9a-f]{40}$/);
  const sourceSHA256=q0.fingerprint(root),geometrySHA256=q0.fingerprint(root,['src/geometry']);
  const targets={schema:'iris.chambers.targets/1',revision,sourceSHA256,geometrySHA256,
    comparison:rules.comparison,passive:rules.fixture,packs:{}};
  const groups={control:controls(),smoke:beds.small(),band:[...beds.bands()],pair:[...beds.pairs()]};
  assert.deepEqual(Object.values(groups).map(a=>a.length),[14,4,108,54]);
  const packs={},seen=new Set();
  for(const [name,jobs] of Object.entries(groups)){
    packs[name]={schema:'iris.compute.jobs/1',revision,sourceSHA256,jobs};
    targets.packs[name]={jobSHA256:q0.digest(jobs),jobs:jobs.map(job=>{
      assert(!seen.has(job.id));seen.add(job.id);
      if(name!=='control'){
        const d=require('../../src/core/chambers.cjs').diagnose(job.input);
        assert(d.ok,job.id+' '+d.code+' '+d.path);
      }
      return objective(job);
    })};
  }
  return {packs,targets};
}
function write(make,revision,out){
  const {packs,targets}=make(revision);
  fs.mkdirSync(path.join(out,'jobs'),{recursive:true});
  for(const [name,pack] of Object.entries(packs)){
    fs.writeFileSync(path.join(out,'jobs',name+'.json'),JSON.stringify(pack)+'\n',{flag:'wx'});
  }
  fs.writeFileSync(path.join(out,'targets.json'),JSON.stringify(targets,null,2)+'\n',{flag:'wx'});
}
module.exports={root,suite,controls,write};
if(require.main===module)write(suite,...process.argv.slice(2));
