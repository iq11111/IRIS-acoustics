// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Reconstruct only synthetic, audited inputs. An editor v29 record is never a job.
const path=require('node:path');
const assert=require('node:assert/strict');
const q0=require('../q0/jobs.cjs'),rules=require('../q0/targets.json');
const fixtures=require('../../tests/duct-fixtures.cjs');
const oracle=require('../../tests/duct-oracle.cjs');
const root=path.resolve(__dirname,'../..');
const controls={
  'sealed-1':'4786c485903767a6f57cd12d2a9df402893f4975f4b1b005621bf8e7185bd647',
  'port-220':'45a8451193936cb474a0fd1c8d9145b1f35090134616587ae9d3cd93ac183711',
  'ema-2s2p':'30d476b6327a46786d9e614b0499f774630c2d1e765b47e349a25ed97e1a8359',
  'port-260':'cf435288b321aae7b2d453cdb66b0dcf8ee2b179ae1533b5056ae8300f5f4792',
  'blocked-version':null
};
function control(){
  // Same five inputs as Q0. Check against the independent original input digests.
  const kit=require('../../src/modules/kit.cjs');
  const {start}=kit.setup([kit.rect(),require('../../src/modules/box-vented.cjs').builtIn()]);
  const vented=require('../../examples/vented.json');
  const tube=structuredClone(vented);
  tube.port.length_m=.26;
  const valid=start(tube),blocked=structuredClone(valid);
  blocked.modules.find(m=>m.id==='box.vented').version='999.0.0';
  const objects=[require('../../examples/sealed.json'),vented,require('../../examples/ema-four.json'),valid,blocked];
  return [...rules.packs.si,...rules.packs.modules].map(({id,inputSHA256},i)=>{
    const input=objects[i];
    assert.equal(q0.digest(input),inputSHA256,id);
    return {id,input};
  });
}
function expected(job){
  const {id,input:g}=job,inputSHA256=q0.digest(g);
  if(Object.hasOwn(controls,id))return {id,inputSHA256,status:controls[id]?'pass':'blocked',
    outputSHA256:controls[id],reason:controls[id]?null:'VERSION_MISMATCH'};
  // Only algebraic targets are frozen in the package. The PC independently
  // solves the four equations at every frequency when comparing a report.
  const geo=oracle.operator(g),n=g.heads.length,x=g.box.geometry;
  const net=x.outer_m.reduce((v,y)=>v*(y-2*x.wall_m),1)-n*x.driver_m3-x.brace_m3-x.ribs_m3-geo.air-geo.material;
  const c=g.air.c_m_s,fb=c/(2*Math.PI)*Math.sqrt(g.air.rho_kg_m3/(geo.nominal*net*g.box.losses.gamma));
  return {id,status:'pass',inputSHA256,net_m3:net,fb_Hz:fb,length_m:geo.length,
    airInside_m3:geo.air,solid_m3:geo.material,nominalMass_kg_m4:geo.nominal,
    ductLimit_Hz:Math.min(c/(4*Math.PI*geo.length),c/(2*Math.max(...g.ducts[0].port.sections.flatMap(s=>[s.height_m,s.width_m]))))};
}
function suite(revision){
  assert.match(revision,/^[0-9a-f]{40}$/);
  const sourceSHA256=q0.fingerprint(root),geometrySHA256=q0.fingerprint(root,['src/geometry']);
  const targets={schema:'iris.duct.targets/1',revision,sourceSHA256,geometrySHA256,
    units:rules.units,extraUnits:{kg_m4:[1e-10,1e-10],Pa_s_m3:[1e-9,1e-10],area:[1e-13,1e-10]},packs:{}};
  const seen=new Set(),packs={};
  const groups={control:control(),matrix:[...fixtures.batches()],walls:[...fixtures.rotations()]};
  assert.deepEqual(Object.values(groups).map(v=>v.length),[5,189,24]);
  for(const [name,jobs] of Object.entries(groups)){
    packs[name]={schema:'iris.compute.jobs/1',revision,sourceSHA256,jobs};
    targets.packs[name]={jobSHA256:q0.digest(jobs),jobs:jobs.map(job=>{
      assert(!seen.has(job.id));seen.add(job.id);
      if(name!=='control'){
        const status=require('../../src/core/ema.cjs').diagnose(job.input);
        assert.equal(status.ok,true,job.id+' '+status.code+' '+status.path);
      }
      return expected(job);
    })};
  }
  return {packs,targets};
}
module.exports={root,controls,control,suite};
if(require.main===module){
  const [, ,revision,out]=process.argv;
  const fs=require('node:fs'),{packs,targets}=suite(revision);
  fs.mkdirSync(path.join(out,'jobs'),{recursive:true});
  for(const [name,data] of Object.entries(packs))
    fs.writeFileSync(path.join(out,'jobs',name+'.json'),JSON.stringify(data)+'\n',{flag:'wx'});
  fs.writeFileSync(path.join(out,'targets.json'),JSON.stringify(targets,null,2)+'\n',{flag:'wx'});
}
