// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const P=require('../tools/chambers/front-cases.cjs');
const {compare}=require('../tools/chambers/accept.cjs'),{write}=require('../tools/chambers/cases.cjs');
const {run}=require('../tools/duct/runner.cjs'),q0=require('../tools/q0/jobs.cjs');
const {encode,decode}=P.portable;
const revision='3'.repeat(40),kit=P.suite(revision),{packs,targets}=kit;
const verify=(name,r)=>compare(name==='rejected'?'guards':name,packs[name],targets.packs[name],r,P.forBatch(name));
const wire=report=>decode(Buffer.from(encode(report)));

test('R3 | immutable source fingerprints, inputs, targets, reference control and manifest',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'iris-front-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const {geometrySHA256,sourceSHA256}=targets,manifest={geometrySHA256,sourceSHA256,revision};
  assert.notEqual(geometrySHA256,targets.previousGeometrySHA256);
  assert.notEqual(sourceSHA256,targets.previousSourceSHA256);
  write(()=>kit,revision,dir);
  const check=()=>P.verifyPackage(dir,manifest,kit);
  assert.equal(check().verification.exactControls,51);
  assert.throws(()=>P.verifyPackage(dir,{...manifest,sourceSHA256:targets.previousSourceSHA256},kit));
  assert.throws(()=>P.verifyPackage(dir,{...manifest,geometrySHA256:targets.previousGeometrySHA256},kit));
  const ref=path.join(dir,'targets.json');
  const bytes=fs.readFileSync(ref);
  const data=JSON.parse(bytes);data.packs.front.jobs[0].reference.tap+=1e-15;
  fs.writeFileSync(ref,JSON.stringify(data,null,2)+'\n');
  assert.throws(check,/byte mismatch/);
  fs.writeFileSync(ref,bytes);
  fs.appendFileSync(path.join(dir,'jobs/front.json'),' ');
  assert.throws(check,/byte mismatch/);
});
test('R3 | two, future, terminal and section blocked. Strict order, codes, fields and metadata',async()=>{
  const g=wire(await run(packs.rejected,8));
  assert.equal(verify('rejected',g).blocked,4);
  for(const change of [
    b=>b.results[0].code='other',b=>b.results[1].field='driver.count',b=>b.results[2].status='pass',
    b=>b.results[3].message='invented',b=>b.results.reverse(),b=>b.sourceSHA256=targets.previousSourceSHA256,
    b=>b.results[0].inputSHA256='stale',b=>b.workers=9]){
    const bad=structuredClone(g);change(bad);assert.throws(()=>verify('rejected',bad));
  }
});
test('R3 | same results in 1 and 8 workers, independent phase and power, tamper checks',async()=>{
  const report=wire(await run(packs.front,8));
  const check=r=>verify('front',r);
  const a=check(report),single=wire(await run(packs.front,1));
  assert.equal(a.passed,20);assert.equal(a.oracle.points,360);
  assert(a.oracle.maxFraction<=1&&a.oracle.checks>=44000);
  assert.equal(q0.digest(single.results),q0.digest(report.results));
  const bad=structuredClone(report),row=bad.results[2];
  row.result.rows[0].response.field.mouth_Pa[0]+=.001;
  assert.throws(()=>check(bad),/output hash/);
  row.outputSHA256=q0.digest(row.result);
  assert.throws(()=>check(bad),/mouth pressure/);
  assert.throws(()=>decode(Buffer.from(encode(report).replace('r3-edge','r3-edit'))),/report SHA/);
  row.result.rows[0].response.field.mouth_Pa[0]=NaN;
  assert.throws(()=>encode(bad),/nonfinite/);
});
