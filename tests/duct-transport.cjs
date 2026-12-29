// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Small offline transport contract test. No performance claims.
const assert=require('node:assert/strict'),{test}=require('node:test');
const {compare}=require('../tools/duct/accept.cjs');
const {run}=require('../tools/duct/runner.cjs');
const {suite}=require('../tools/duct/cases.cjs');
const {digest}=require('../tools/q0/jobs.cjs');
const {packs,targets}=suite('0'.repeat(40)); // header fixture, never exported
test('Five byte-identical Q0 inputs and four exact outputs. Fifth must be blocked',async()=>{
  const out=await run(packs.control,8),ok=compare('control',packs.control,targets.packs.control,out);
  assert.deepEqual([ok.passed,ok.points,ok.blocked,ok.workers],[4,70,1,5]);
  console.log('Q0 controls',ok.orderedOutputSHA256);
  const bad=structuredClone(out);
  bad.results[4].message='unrelated blockage';
  assert.throws(()=>compare('control',packs.control,targets.packs.control,bad));
});
test('A small worker pool uses ID order, authentic inputs, full curves and trusted numerical targets',async()=>{
  const jobs=[packs.matrix.jobs[0],packs.matrix.jobs[9],packs.walls.jobs[3]];
  const pack={...packs.matrix,jobs};
  const target={jobSHA256:digest(jobs),jobs:[targets.packs.matrix.jobs[0],targets.packs.matrix.jobs[9],targets.packs.walls.jobs[3]]};
  const report=await run(pack,2);
  const bench=r=>compare('smoke',pack,target,r);
  const ok=bench(report);
  assert.deepEqual([ok.passed,ok.points,ok.workers],[3,48,2]);
  const defects=[
    r=>r.schema='bad',r=>r.sourceSHA256='bad',r=>r.revision='bad',r=>r.jobSHA256='other',
    r=>r.results.reverse(),r=>r.results[0].id=r.results[1].id,r=>r.results.length--,
    r=>r.results[0].status='blocked',r=>r.results[0].ok=false,
    r=>r.results[1].inputSHA256='x',r=>r.results[0].outputSHA256='x',
    r=>delete r.results[1].result,r=>r.passed--,r=>r.errors++,r=>r.frequencyPoints++,
    r=>r.results[0].output={},r=>r.results[0].heads++,
    r=>{
      const row=r.results[0];row.result.rows[0].portPressure_Pa[1]*=-1;
      row.outputSHA256=digest(row.result);
    },
    r=>{
      const row=r.results[0];row.result.duct.solid_m3*=2;
      row.outputSHA256=digest(row.result);
    }
  ];
  for(const edit of defects){
    const bad=structuredClone(report);edit(bad);assert.throws(()=>bench(bad),edit.toString());
  }
  await assert.rejects(run(pack,0));await assert.rejects(run(pack,9));
  const legacy=await run({...pack,jobs:[{id:'old',input:require('../examples/legacy-3a.json')}]},1);
  assert.equal(legacy.errors,1);assert.equal(legacy.results[0].status,'error');
  console.log('Report mutations refused:',defects.length,'plus blocked-version reason. Worker bounds and raw v29 refused.');
});
