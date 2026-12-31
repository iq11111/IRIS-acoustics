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

// Release checks must also work in a shallow checkout and in a source ZIP.
// Only the two reviewed deltas may be reversed. No checkout or subprocess
// is used to reconstruct names, and no archived application code is run.
const historyPin='563b0fb276a54d45639ada11d21a9b564e608cfb83adcd8573506081f1e594cd';
function frozen(file,pin){
  const p=path.join(root,'tests',file);
  assert(fs.lstatSync(p).isFile());
  const bytes=fs.readFileSync(p);
  assert.equal(q0.hash(bytes),pin,file+' changed');
  return JSON.parse(bytes);
}
function verifySources(base=root){
  const delta=frozen('transport-history-r49.json',historyPin);
  const pins=frozen('qw-front-pins.json','ed1938e4cf909a0cec237110d982710e14a07ee05e6561af82612c30ae8647be');
  const files=new Map();
  for(const dir of ['src/core','src/modules','src/geometry'])
    for(const name of q0.files(base,dir))files.set(name,q0.hash(fs.readFileSync(path.join(base,name))));
  function digest(geo){
    const keys=[...files.keys()].filter(k=>k.startsWith('src/geometry/')===geo).sort();
    return q0.hash(keys.map(k=>k+'\0'+files.get(k)+'\n').join(''));
  }
  function match(label,pair){
    assert.equal(digest(true),pair.geometrySHA256,label+' geometry');
    assert.equal(digest(false),pair.sourceSHA256,label+' core');
  }
  function priorBytes(k,before){
    if(before===null)assert(files.delete(k),k);
    else files.set(k,before);
  }
  function reverse(paths){
    for(const [k,[before,after]] of Object.entries(paths)){
      assert.equal(files.get(k)??null,after,k);
      priorBytes(k,before);
    }
  }
  match('unreviewed live',delta.live);
  reverse(delta.p13ToLive);match('P13',delta.p13);
  reverse(delta.r3ToP13);match('R3',pins);
  for(const [k,value] of Object.entries(pins.previous))priorBytes(k,value);
  const saved=portable.reference(portable.parent);
  match('3E-3',{sourceSHA256:saved.sourceSHA256,geometrySHA256:reviewedGeometry});
  for(const [k,value] of Object.entries(baseline))priorBytes(k,value);
  priorBytes('src/geometry/rogozhin.cjs',null);
  match('3E-2',saved);
  return delta;
}
function history(revision){
  const delta=verifySources();
  const saved=portable.reference(revision),fresh=prior.suite(revision);
  const {geometrySHA256:current,sourceSHA256:live}=fresh.targets;
  assert.equal(current,delta.live.geometrySHA256);
  assert.equal(live,delta.live.sourceSHA256);
  // Only compare reconstructed numerical references in the old scope.
  // The actual jobs and results retain the live source identity.
  const comparison={...fresh.targets,sourceSHA256:saved.sourceSHA256,geometrySHA256:saved.geometrySHA256};
  const regeneration=portable.compareTargets(comparison,saved);
  assert.equal(regeneration.checked,702);
  assert.equal(saved.packs.control.jobs.filter(j=>j.status==='pass').length,precisions.legacyExact);
  return {saved,regeneration,current,fresh,delta};
}
// These are the original four job envelopes generated from 573dd607.
// Never attach historical source hashes to a live pack.
function archived(revision){
  assert.equal(revision,portable.parent);
  const {saved,delta,fresh}=history(revision);
  const packs=frozen('taper-packets-r49.json',delta.oldPackets);
  assert.deepEqual(Object.keys(packs),Object.keys(saved.packs));
  for(const [k,p] of Object.entries(packs)){
    assert.equal(p.schema,'iris.compute.jobs/1');
    assert.equal(p.revision,revision);
    assert.equal(p.sourceSHA256,saved.sourceSHA256);
    assert.equal(q0.digest(p.jobs),saved.packs[k].jobSHA256);
    assert.equal(q0.digest(fresh.packs[k].jobs),saved.packs[k].jobSHA256);
  }
  return {packs,targets:saved};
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
  assert(![portable.parent,parent,require('../q1/pins.json').parent,
    '25a1a81ee0c663b179ef511128a7377faa7f4527','8fa189662bd7597df5f7526ba201ff386ec7a3c0'].includes(revision),
    'historical revision cannot identify live inputs');
  const {saved,fresh,regeneration,current}=history(revision);
  const packs={...fresh.packs},sourceSHA256=fresh.targets.sourceSHA256;
  const targets={...saved,schema:'iris.rogozhin.targets/1',sourceSHA256,geometrySHA256:current,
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
  const {live}=verifySources();
  assert.equal(targets.sourceSHA256,live.sourceSHA256);
  assert.equal(targets.geometrySHA256,live.geometrySHA256);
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
module.exports={schema:'iris.rogozhin.source/1',parent,archived,verifySources,suite,taper:true,portable,verifyPackage,forBatch};
if(require.main===module)write(suite,...process.argv.slice(2));
