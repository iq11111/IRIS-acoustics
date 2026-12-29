// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {parent,suite,check}=require('../tools/r2/accept.cjs');
const prior=require('../tools/r1/accept.cjs');
const {run}=require('../tools/duct/runner.cjs');
const {encode,decode}=require('../tools/chambers/taper-portable.cjs');
const {digest}=require('../tools/q0/jobs.cjs');
test('Nine restored projects enter the unmodified SI adapter. Three direct controls retain R1 identities',()=>{
  const kit=suite(parent),old=prior.suite(parent);
  assert.equal(kit.roundTrips,9);assert.equal(kit.pack.jobs.length,12);
  assert.deepEqual(kit.pack,old.pack);assert.deepEqual(kit.goals,old.goals);
  assert(!JSON.stringify(kit.pack).includes('workspaceR2'));
  assert.throws(()=>suite('unknown'))
});
test('Q0 portable acceptance keeps exact order, revision, payload integrity and independent numbers',async()=>{
  const kit=suite(parent),report=decode(Buffer.from(encode(await run(kit.pack,2))));
  const good=check(kit,report);
  assert.equal(good.oracle.comparisons,1672);assert.equal(good.points,132);
  for(const mutate of [
    x=>x.revision='0'.repeat(40),x=>x.workers=9,x=>x.results.reverse(),
    x=>x.results[0].id='bad',x=>x.results[0].status='blocked',
    x=>x.results[0].inputSHA256='wrong',x=>x.results[0].outputSHA256='wrong',
    x=>{const r=x.results[0];r.result.rows[0].spl_dB+=.05;r.outputSHA256=digest(r.result)},
    x=>{const r=x.results[1];r.result.rows[1].pressure_Pa[0]=NaN;r.outputSHA256=digest(r.result)}
  ]){const bad=structuredClone(report);mutate(bad);assert.throws(()=>check(kit,bad),String(mutate))}
});
