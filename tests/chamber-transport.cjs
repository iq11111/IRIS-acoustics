// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const {compare}=require('../tools/chambers/accept.cjs');
const {run}=require('../tools/duct/runner.cjs');
const {root,suite}=require('../tools/chambers/cases.cjs');
const {digest}=require('../tools/q0/jobs.cjs');
const {packs,targets}=suite('0'.repeat(40)); // In-memory fixture, never a delivery ID
test('Q0 and 3C approved PC receipt: identical input and output digests plus VERSION_MISMATCH',async()=>{
  const out=await run(packs.control,3);
  const yes=compare('control',packs.control,targets.packs.control,out);
  assert.deepEqual([yes.passed,yes.points,yes.blocked],[13,214,1]);
  console.log('control',yes.orderedOutputSHA256,yes.points,yes.blocked);
  const bad=structuredClone(out);
  bad.results[9].result.rows[0].frequency_Hz+=1;
  bad.results[9].outputSHA256=digest(bad.results[9].result);
  assert.throws(()=>compare('control',packs.control,targets.packs.control,bad));
});
test('CLI fixture, API, reordering, malformed jobs, invalid tickets, recomputed hashes and wrong flows',async()=>{
  const pack=packs.smoke,ref=targets.packs.smoke;
  const out=await run(pack,2);
  const bench=r=>compare('smoke',pack,ref,r);
  const accepted=bench(out);
  assert.deepEqual([accepted.passed,accepted.points,accepted.workers],[4,72,2]);
  const cli=(name)=>spawnSync(process.execPath,[path.join(root,'tools/chambers/solve.cjs'),
    path.join(root,'examples',name+'.json')],{encoding:'utf8'});
  for(const [index,q] of pack.jobs.entries()){
    const c=cli(q.input.topology);
    assert.equal(c.status,0,c.stderr);
    assert.equal(digest(JSON.parse(c.stdout)),out.results[index].outputSHA256);
  }
  const bad=cli('legacy-3a');assert.equal(bad.status,1);assert.equal(bad.stdout,'');
  assert.equal(JSON.parse(bad.stderr).ok,false);
  const mod=fn=>o=>{
    const item=o.results[2];fn(item.result);
    item.outputSHA256=digest(item.result);
  };
  const edits=[
    r=>r.results.reverse(),r=>r.revision='x',r=>r.sourceSHA256='x',r=>r.jobSHA256='x',r=>r.results.pop(),
    r=>r.frequencyPoints--,r=>r.results[0].id=r.results[1].id,r=>r.results[0].inputSHA256='x',
    r=>r.results[0].outputSHA256='x',r=>delete r.results[0].result,r=>r.errors++,
    r=>r.results[0].heads++,r=>r.results[0].schema='invalid',r=>r.results[0].net_m3+=.01,
    r=>r.results[0].status='error',r=>r.results[0].ok=false,r=>r.passed++,r=>r.workers=9,
    mod(x=>x.rows[0].ducts[1].flow_m3_s[0]*=-1),mod(x=>x.rows[2].energy.residual_W=.04),
    mod(x=>x.rows[0].radiation.push(x.rows[0].radiation[0])),mod(x=>x.volume.cells[0].net_m3-=.001),
    mod(x=>x.rows[1].current_A[1]*=-1),mod(x=>x.rows[1].heads[0].displacementPeak_m*=Math.SQRT2),
    mod(x=>x.applicability.validatedByMeasurement=true),mod(x=>x.passband.peak_dB+=.15),
    mod(x=>x.applicability.compact_Hz*=2)
  ];
  for(const apply of edits){
    const r=structuredClone(out);apply(r);assert.throws(()=>bench(r),apply.toString());
  }
  await assert.rejects(run(pack,0));await assert.rejects(run(pack,9));
  const legacy=await run({...pack,jobs:[{id:'v29',input:require('../examples/legacy-3a.json')}]},1);
  assert.equal(legacy.errors,1);
  console.log('smoke',accepted.oracle.checks,'comparisons, fraction',accepted.oracle.maxFraction);
  console.log('mutated chamber reports refused',edits.length);
});
