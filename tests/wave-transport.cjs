// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const profile=require('../tools/chambers/wave-cases.cjs'),{compare}=require('../tools/chambers/accept.cjs');
const {run}=require('../tools/duct/runner.cjs'),q0=require('../tools/q0/jobs.cjs');
const rules=require('./wave-acceptance.json');
const root=path.join(__dirname,'..');
test('explicit SI entry only, real modes, continuation and standalone CLI',()=>{
  for(const name of ['wave-flow','qw-drive']){
    const file=path.join(root,'examples/'+name+'.json');
    const result=spawnSync(process.execPath,['tools/chambers/solve.cjs',file],{cwd:root,encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    const v=JSON.parse(result.stdout);
    if(name==='wave-flow'){
      assert.equal(v.rows.filter(t=>t.status==='pole').length,2);
      assert.equal(v.rows[4].status,'limit');
      assert.equal(v.rows[4].response.flowRatio[0],-1/3);
    }else profile.oracle.check(name,JSON.parse(fs.readFileSync(file)),v);
  }
  const bad=spawnSync(process.execPath,['tools/chambers/solve.cjs','layout.json'],{cwd:root,encoding:'utf8'});
  assert.equal(bad.status,1);assert.equal(bad.stdout,'');assert.equal(JSON.parse(bad.stderr).ok,false);
  // Require the headless solver itself in a clean process to inspect its
  // dependency closure. The acceptance harness intentionally imports more.
  const deps=JSON.parse(spawnSync(process.execPath,['-e',`
    const p=require('node:path');require('./src/core/waveguide.cjs');
    console.log(JSON.stringify(Object.keys(require.cache).map(k=>p.basename(k)).sort()))
  `],{cwd:root,encoding:'utf8'}).stdout);
  assert.deepEqual(deps,['acoustic-ops.cjs','airbox.cjs','network.cjs','piston.cjs','transducer.cjs',
    'wave-cell.cjs','wave-path.cjs','wave-plan.cjs','waveguide.cjs']);
});
test('worker count, stale envelopes, unsupported vs error, numeric tampering even with rewritten hash',async()=>{
  // Ephemeral test envelopes only. Delivered jobs are pinned to the real commit by pack.py.
  const {packs,targets}=profile.suite('f'.repeat(40));
  const wire=v=>JSON.parse(JSON.stringify(v));
  assert.deepEqual(wire(targets),targets);
  assert.deepEqual(wire(packs),packs);
  const gate=(k,r)=>compare(k,packs[k],targets.packs[k],r,profile);
  const g=await run(packs.guards,8);
  assert.equal(gate('guards',g).blocked,6);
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
    r=>{const a=r.results[6];a.result.rows[0].response.field.front_Pa[0]+=.001;a.outputSHA256=q0.digest(a.result)}
  ]){
    const bad=structuredClone(fast);alter(bad);assert.throws(()=>gate('smoke',bad));
  }
  const falseGuard=structuredClone(g);falseGuard.results[0].field='driver';assert.throws(()=>gate('guards',falseGuard));
});
