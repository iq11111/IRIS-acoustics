// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const profile=require('../tools/chambers/taper-cases.cjs'),{compare}=require('../tools/chambers/accept.cjs');
const {run}=require('../tools/duct/runner.cjs'),q0=require('../tools/q0/jobs.cjs');
const rules=require('./taper-acceptance.json');
const root=path.join(__dirname,'..');
test('CLI SI contract, v29 rejection, exact dependency closure',()=>{
  for(const name of ['taper-flow','horn-front','qw-smooth']){
    const file=path.join(root,'examples/'+name+'.json');
    const result=spawnSync(process.execPath,['tools/chambers/solve.cjs',file],{cwd:root,encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    const v=JSON.parse(result.stdout);
    profile.oracle.check(name,JSON.parse(fs.readFileSync(file)),v);
  }
  const bad=spawnSync(process.execPath,['tools/chambers/solve.cjs','layout.json'],{cwd:root,encoding:'utf8'});
  assert.equal(bad.status,1);assert.equal(bad.stdout,'');assert.equal(JSON.parse(bad.stderr).ok,false);
  // Require the headless solver itself in a clean process to inspect its
  // dependency closure. The acceptance harness intentionally imports more.
  const deps=JSON.parse(spawnSync(process.execPath,['-e',`
    const p=require('node:path');require('./src/core/taper.cjs');
    console.log(JSON.stringify(Object.keys(require.cache).map(k=>p.relative(process.cwd(),k).split(p.sep).join('/')).sort()))
  `],{cwd:root,encoding:'utf8'}).stdout);
  assert.deepEqual(deps,['src/core/acoustic-ops.cjs','src/core/network.cjs','src/core/piston.cjs',
    'src/core/taper-plan.cjs','src/core/taper.cjs','src/core/transducer.cjs','src/core/wave-cell.cjs',
    'src/core/wave-plan.cjs','src/core/waveguide.cjs','src/core/webster.cjs','src/geometry/airbox.cjs',
    'src/geometry/taper.cjs','src/geometry/wave-path.cjs']);
});
test('worker count, stale envelopes, unsupported vs error, numeric tampering even with rewritten hash',async()=>{
  // Ephemeral test envelopes only. Delivered jobs are pinned to the real commit by pack.py.
  const {packs,targets}=profile.suite('f'.repeat(40));
  const wire=v=>JSON.parse(JSON.stringify(v));
  assert.deepEqual(wire(targets),targets);
  assert.deepEqual(wire(packs),packs);
  const gate=(k,r)=>compare(k,packs[k],targets.packs[k],r,profile);
  const g=await run(packs.guards,8);
  assert.equal(gate('guards',g).blocked,8);
  const small=await run(packs.smoke,1),fast=await run(packs.smoke,8);
  assert.equal(fast.workers,8);
  assert.deepEqual(gate('smoke',wire(fast)),gate('smoke',fast));
  assert.equal(gate('smoke',small).orderedOutputSHA256,gate('smoke',fast).orderedOutputSHA256);
  await assert.rejects(run(packs.smoke,9));await assert.rejects(run(packs.smoke,0));
  const malformed=structuredClone(packs.smoke);malformed.jobs=malformed.jobs.slice(0,1);
  malformed.jobs[0].input.geometry.tap_m=-1;
  const failed=await run(malformed,1);
  assert.equal(failed.errors,1);assert.equal(failed.blocked,0);assert.equal(failed.results[0].code,'INVALID_NUMBER');
  assert(fast.revision!==rules.base);
  for(const alter of [
    r=>{r.revision=rules.base},r=>{r.results.reverse()},r=>{r.sourceSHA256='stale'},
    r=>{r.results[0].inputSHA256='wrong'},r=>{r.results[0].points--},
    r=>{r.results[2].outputSHA256='stale'},r=>{r.results[5].heads=2},
    r=>{r.results[3].net_m3=0},r=>{r.workers=9},r=>{r.results.pop()},
    r=>{const a=r.results[6];a.result.rows[0].response.mouth.flow_m3_s[0]+=.001;a.outputSHA256=q0.digest(a.result)}
  ]){
    const bad=structuredClone(fast);alter(bad);assert.throws(()=>gate('smoke',bad));
  }
  const falseGuard=structuredClone(g);falseGuard.results[0].field='driver';assert.throws(()=>gate('guards',falseGuard));
});
test('data-only target references and accepted historic hashes',async()=>{
  const {packs,targets}=profile.suite('e'.repeat(40));
  const a=await run(packs.control,8);
  const historical=compare('control',packs.control,targets.packs.control,a,profile);
  assert.equal(historical.passed,51);assert.equal(historical.blocked,1);
  assert.equal(historical.points,844);
  const body=a.results.find(t=>t.id==='motor-step');
  body.result.rows[0].response.field.mouth_Pa[1]+=.001;
  body.outputSHA256=q0.digest(body.result);
  assert.throws(()=>compare('control',packs.control,targets.packs.control,a,profile));
});

// Cross-platform preflight. Never run the engine to manufacture ODE samples.
const portable=profile.portable;
const saved=portable.reference(portable.parent);
const matrixCase=t=>t.packs.matrix.jobs.find(j=>j.id==='exponential-L2-v4');
const sampleAt78=t=>matrixCase(t).samples[1];
test('actual 3E-2 preflight discrepancy at 78 Hz is confined to regenerated complex samples',()=>{
  const copy=structuredClone(saved),s=sampleAt78(copy);
  assert.equal(s.index,8);assert.equal(s.f_Hz,78);
  assert.deepEqual(s.flow_m3_s,[.017375549161754926,.02542468783269061]);
  assert.deepEqual(s.pressure_Pa,[-179.35879572947758,97.68555939347581]);
  assert.deepEqual(s.impedance_ohm,[14.5626808565018,3.5647541857461604]);
  Object.assign(s,{
    flow_m3_s:[.017375549161754964,.0254246878326906],
    impedance_ohm:[14.562680856501848,3.5647541857461555],
    pressure_Pa:[-179.35879572947795,97.68555939347588]
  });
  assert.throws(()=>assert.deepEqual(copy,saved,'stale independent targets'),/stale independent targets/);
  for(const [x,y] of [[copy,saved],[saved,copy]]){
    const r=portable.compareTargets(x,y);
    assert.equal(r.checked,702);assert.equal(r.different,3);
    assert(r.maxFraction>0&&r.maxFraction<.01);
  }
  const a=sampleAt78(saved);
  assert.notDeepEqual(s,a);
  const limit=1e-12+1e-12*Math.hypot(...a.pressure_Pa);
  s.pressure_Pa=[a.pressure_Pa[0]+.99*limit,a.pressure_Pa[1]];
  assert(portable.compareTargets(copy,saved).maxFraction>.98);
  s.pressure_Pa[0]=a.pressure_Pa[0]+1.01*limit;
  assert.throws(()=>portable.compareTargets(copy,saved),/exponential-L2-v4\/8\/78Hz\/pressure_Pa/);
});
test('regenerated goals cannot change controls, status, nonnumeric values, grid, schema or tolerances',()=>{
  for(const alter of [
    t=>t.packs.control.jobs[0].outputSHA256='wrong',
    t=>t.packs.guards.jobs[0].reason='WRONG',t=>t.packs.guards.jobs[0].path='other',
    t=>t.packs.smoke.jobs[0].samples[0].sum_Pa=[0,0],
    t=>t.packs.matrix.jobs.reverse(),t=>matrixCase(t).inputSHA256='wrong',
    t=>matrixCase(t).id='renamed',t=>matrixCase(t).heads='1',t=>matrixCase(t).status='blocked',
    t=>matrixCase(t).samples.pop(),t=>sampleAt78(t).index=9,t=>sampleAt78(t).f_Hz+=1e-11,
    t=>t.comparison.relative*=2,t=>t.schema='wrong',t=>sampleAt78(t).extra=true,
    ...[NaN,Infinity,-Infinity,'0.017375549161754926',null,false,.01737555].map(v=>t=>sampleAt78(t).flow_m3_s[0]=v),
    t=>sampleAt78(t).sum_Pa=null,t=>sampleAt78(t).pressure_Pa.pop(),t=>delete sampleAt78(t).impedance_ohm
  ]){
    const copy=structuredClone(saved);alter(copy);
    assert.throws(()=>portable.compareTargets(copy,saved));
  }
});
test('immutable target and job bytes, including a tiny edit inside the arithmetic tolerance',t=>{
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'iris-taper-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  // The old byte fixture describes its original four UI adapters. Validate
  // the current and historical geometry scopes separately before replay.
  const revision=portable.parent,suite=require('../tools/chambers/rogozhin-cases.cjs').archived(revision),manifest={revision};
  const verify=()=>portable.verifyPackage(dir,manifest,suite);
  const ref=path.join(dir,'targets.json'),jobs=path.join(dir,'jobs');
  fs.mkdirSync(jobs);
  fs.copyFileSync(path.join(__dirname,'taper-reference.json'),ref);
  for(const [key,pack] of Object.entries(suite.packs)){
    fs.writeFileSync(path.join(jobs,key+'.json'),JSON.stringify(pack)+'\n');
    assert.equal(q0.digest(pack.jobs),saved.packs[key].jobSHA256);
    // Guards deliberately include an impossible side feed into the horn.
    // They must remain pinned as invalid inputs, not pass geometry checks.
    if(key==='guards'){
      assert(saved.packs.guards.jobs.every(j=>j.status==='blocked'));
      assert.equal(saved.packs.guards.jobs.find(j=>j.id==='side-throat').reason,'HORN_FEED');
      continue;
    }
    for(const {input:q} of pack.jobs){
      if(q.schema!=='iris.taper.si/1'||!q.driver||!q.geometry.tap_m)continue;
      const g=q.geometry,x=g.tap_m/g.mouth_m[0],A=g.inlet_m2,B=g.outlet_m2;
      const r=g.profile==='cone'?((1-x)*Math.sqrt(A)+x*Math.sqrt(B))/Math.sqrt(Math.PI):
        Math.sqrt(A*Math.exp(x*Math.log(B/A))/Math.PI);
      assert(Math.abs(q.driver.centre_m[1]-r)<1e-15);
    }
  }
  const result=verify();
  assert.deepEqual(result.targets,saved);
  assert.equal(result.verification.targetSHA256,result.verification.referenceSHA256);
  const edit=structuredClone(saved);sampleAt78(edit).sum_Pa[0]+=1e-16;
  assert.equal(portable.compareTargets(edit,saved).different,1);
  fs.writeFileSync(ref,JSON.stringify(edit,null,2)+'\n');
  assert.throws(verify,/targets.json byte mismatch/);
  fs.writeFileSync(ref,JSON.stringify(saved,null,2)+'\r\n');
  assert.throws(verify,/targets.json byte mismatch/);
  fs.writeFileSync(ref,JSON.stringify(saved,null,2)+'\n');
  fs.appendFileSync(path.join(jobs,'matrix.json'),' ');
  assert.throws(verify,/matrix.json byte mismatch/);
});
test('portable report requires both digests, strict metadata, valid codes and bounded numeric parity',async()=>{
  const {packs}=profile.suite(portable.parent);
  const smoke=await run(packs.smoke,2),guards=await run(packs.guards,2);
  const read=raw=>portable.decode(Buffer.from(raw));
  const wire=r=>read(portable.encode(r));
  const gate=(name,r)=>compare(name,packs[name],saved.packs[name],wire(r),profile);
  assert.equal(gate('smoke',smoke).parity.exact,8);
  assert.equal(gate('guards',guards).blocked,8);
  const raw=portable.encode(smoke);
  assert.throws(()=>read(raw.replace('"workers":2','"workers":1')),/report SHA-256/);
  assert.throws(()=>read(raw+' '),/noncanonical/);
  assert.throws(()=>read(raw.replace('"workers":2','"workers":1e999')),/nonfinite/);
  for(const v of [NaN,Infinity,-Infinity]){
    const r=structuredClone(smoke);
    r.results[0].result.rows[0].response.electrical=v;
    assert.throws(()=>wire(r),/nonfinite/);
  }
  for(const [k,v] of [['field','bad'],['code','ERROR'],['message','taper BAD'],['other',0]]){
    const r=structuredClone(guards);r.results[0][k]=v;
    assert.throws(()=>gate('guards',r));
  }
  const r=wire(smoke),j=r.results[2];
  j.result.rows[0].response.tap.pressure_Pa[0]+=1e-13;
  assert.throws(()=>gate('smoke',r),/output hash/);
  j.outputSHA256=q0.digest(j.result);
  const parity=gate('smoke',r).parity;
  assert.equal(parity.numeric,1);assert.equal(parity.exact,7);assert.equal(parity.different,1);
  for(const alter of [
    x=>x.diagnostics[0]='wrong',x=>x.phasors='peak',x=>x.rows[0].status='pole',
    x=>x.geometry.profile='cone',x=>x.rows[0].response.tap.pressure_Pa[0]+=1e-8,
    x=>x.rows[0].response.watts.lossMethod='wrong',x=>x.applicability.mutualRadiation=true,
    x=>x.source.polarity=-1,x=>x.rows[0].frequency_Hz+=1e-10,
    x=>x.rows[0].response.tap.flowResidual_m3_s[0]='0',x=>x.geometry.extra='unused'
  ]){
    const forged=wire(smoke),item=forged.results[2];
    alter(item.result);item.outputSHA256=q0.digest(item.result);
    assert.throws(()=>gate('smoke',forged));
  }
});
