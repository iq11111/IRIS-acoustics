// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Q0 companion for D28-64/65. No application code is loaded from a job.
// The old PC kit remains an independent fixture. Reuse its frozen answers
// and its 702-component libm check, never relabel a current archive as 3E2.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {root,write}=require('./cases.cjs'),q0=require('../q0/jobs.cjs');
const prior=require('./taper-cases.cjs'),portable=prior.portable;
const F=require('../../tests/rogozhin-fixture.cjs'),cfg=require('../../tests/rogozhin-acceptance.json');
const wave=require('../../tests/wave-acceptance.json'),oracle=require('../../tests/wave-oracle.cjs');
const parent=cfg.base, precisions=cfg.comparison;
const reviewedGeometry='80c2a9e940961870b15fcca90bfae1365b7cd4dacfc453e51365befcd8b3c0c0';
// Previous blob digests for exactly the four changed adapters. All other
// files, including wave-path, taper and airbox, must still be byte-identical.
const baseline={
  'src/geometry/drawings.01.inc.js':'68c93531a365600bb658d7a4ab94fffcfc5cd85917dc1ff837a14cd7b499347f',
  'src/geometry/fold.01.inc.js':'315e885f3ba4c08a0d2e7bd3ecb18e39b88c5c7e935ddd2b0067df401d3a3398',
  'src/geometry/maze.01.inc.js':'48b3f5dcc05bd7ba92654458012b12ae19b83eaeb2c78f82ff38f9ae8202e66a',
  'src/geometry/mount.01.inc.js':'dc88519271fe11d8694495a98cc0c5a51459eae2285ff9ac2d265a341941e0bb'
};
const inputPins={preset:'91f86604e48f25f56263dc6483d1ef81a1f4742db243637758455cd758b2e3b8',
  rejected:'a447dcbbaa5ae1e21460ef146233d86e55746e6a76d45736ba58a40d5956a5ea'};

function history(revision){
  const saved=portable.reference(revision),fresh=prior.suite(revision);
  const current=fresh.targets.geometrySHA256;
  assert.equal(current,reviewedGeometry,'unreviewed change in the live geometry');
  const names=q0.files(root,'src/geometry').sort().filter(k=>k!=='src/geometry/rogozhin.cjs');
  const projection=q0.hash(names.map(k=>k+'\0'+(baseline[k]??q0.hash(fs.readFileSync(path.join(root,k))))+'\n').join(''));
  assert.equal(projection,saved.geometrySHA256,'unreviewed change to 3E-2 dependencies');
  const archived={packs:fresh.packs,targets:{...fresh.targets,geometrySHA256:projection}};
  const regeneration=portable.compareTargets(archived.targets,saved);
  assert.equal(saved.packs.control.jobs.filter(j=>j.status==='pass').length,precisions.legacyExact);
  return {saved,archived,regeneration,current};
}
// Restricted to the historical transport test. New packets always bind to
// the new full geometry hash and their actual engineering revision.
function archived(revision){
  assert.equal(revision,portable.parent);return history(revision).archived;
}
function objective({id,input,reason,path:field},index){
  const inputSHA256=q0.digest(input);
  if(reason)return {id,inputSHA256,status:'blocked',reason,path:field};
  const d=cfg.designs[Math.floor(index/6)],n=index%6;
  const tap=n===0?0:n<=3?d.L/3:d.L/4,disp=(n===3||n===5) ? .75 : 0;
  const {gross_m3,partitions_m3,isolated_m3,occupied_m3}=input.geometry.cabinet;
  const net_m3=gross_m3-partitions_m3-isolated_m3-occupied_m3;
  const axis_m=d.L/1000,area_m2=d.S/1e4,tap_m=tap/1000;
  const volume_m3=(d.L-d.t)*d.S/1e7-disp/1000;
  assert(Math.abs(volume_m3-net_m3)<=precisions.volume_L/1e3,id+' air inventory');
  assert.equal(occupied_m3,disp/1000);
  return {id,inputSHA256,status:'pass',heads:n<2?0:1,axis_m,tap_m,area_m2,volume_m3,net_m3};
}
function suite(revision){
  const {saved,archived,regeneration,current}=history(revision);
  const packs={...archived.packs},sourceSHA256=saved.sourceSHA256;
  const targets={...saved,schema:'iris.rogozhin.targets/1',geometrySHA256:current,
    previousGeometrySHA256:saved.geometrySHA256,packs:{...saved.packs},rogozhin:precisions,
    active:wave.comparison,ideal:wave.uniform};
  const seen=new Set();
  for(const [name,rows] of Object.entries({preset:F.jobs(),rejected:F.guards()})){
    const jobs=rows.map(({id,input})=>({id,input})),jobSHA256=q0.digest(jobs);
    assert.equal(jobSHA256,inputPins[name],name+' changed SI inputs');
    packs[name]={schema:'iris.compute.jobs/1',revision,sourceSHA256,jobs};
    targets.packs[name]={jobSHA256,jobs:rows.map(objective)};
  }
  for(const [name,pack] of Object.entries(packs)){
    assert.equal(q0.digest(pack.jobs),targets.packs[name].jobSHA256);
    for(const {id} of pack.jobs){assert(!seen.has(id),id);seen.add(id)}
  }
  assert.deepEqual(Object.values(packs).map(x=>x.jobs.length),[52,8,64,8,24,4]);
  return {packs,targets,regeneration};
}
function verifyBody(body,goal){
  const g=body.geometry;
  assert.equal(body.source.type,goal.heads?'voltage':'flow');
  assert.equal(g.segments.length,5);assert.deepEqual(g.outward,[-1,0,0]);
  assert(Math.abs(g.length_m-goal.axis_m)<=precisions.axis_mm/1000);
  assert(Math.abs(g.tap_m-goal.tap_m)<=precisions.axis_mm/1000);
  assert.equal(g.extension_m,0);
  for(const v of [g.cabinet.net_m3,g.cabinet.integratedInside_m3])
    assert(Math.abs(v-goal.volume_m3)<=precisions.volume_L/1e3);
  for(const [i,s] of g.segments.entries()){
    const delta=(s.area_m2-goal.area_m2)*s.length_m+(i?0:g.cabinet.occupied_m3);
    assert(Math.abs(delta)<=precisions.volume_L/1e3);
  }
  if(!goal.heads)for(const row of body.rows){
    const k=2*Math.PI*row.frequency_Hz/wave.uniform.c_m_s;
    const expected=Math.cos(k*goal.tap_m)/Math.cos(k*goal.axis_m);
    const [x,y]=row.response.flowRatio;
    assert(Math.hypot(x-expected,y)<=precisions.ratio,goal.id+' pressure-release response');
    assert.equal(row.response.field,null);
  }
}
function verifyPackage(base,manifest,{packs,targets,regeneration}){
  assert.equal(manifest.revision,targets.revision);
  assert.equal(targets.geometrySHA256,manifest.geometrySHA256);
  assert.equal(targets.sourceSHA256,manifest.sourceSHA256);
  const exact=(name,content)=>{
    const file=path.join(base,name);
    assert(fs.lstatSync(file).isFile());
    const bytes=fs.readFileSync(file);
    assert(bytes.equals(Buffer.from(content+'\n')),name+' byte mismatch');
    return q0.hash(bytes);
  };
  const targetSHA256=exact('targets.json',JSON.stringify(targets,null,2));
  assert.deepEqual(fs.readdirSync(path.join(base,'jobs')).sort(),Object.keys(packs).map(k=>k+'.json').sort());
  for(const [name,pack] of Object.entries(packs))exact('jobs/'+name+'.json',JSON.stringify(pack));
  return {packs,targets,verification:{targetSHA256,previousGeometrySHA256:targets.previousGeometrySHA256,
    frozenReferenceSHA256:q0.hash(fs.readFileSync(path.join(root,'tests/taper-reference.json'))),
    regeneration,exactControls:precisions.legacyExact,inputPins}};
}
const guide={wave:true,guide:true,oracle,verifyBody,portable};
function forBatch(name){return Object.hasOwn(inputPins,name)?guide:prior}
module.exports={schema:'iris.rogozhin.source/1',parent,archived,suite,taper:true,portable,verifyPackage,forBatch};
if(require.main===module)write(suite,...process.argv.slice(2));
