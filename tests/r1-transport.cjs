// SPDX-License-Identifier: AGPL-3.0-only
const test=require('node:test'),assert=require('node:assert/strict');
const {suite,check}=require('../tools/r1/accept.cjs');
const {run}=require('../tools/duct/runner.cjs');
const {encode,decode}=require('../tools/chambers/taper-portable.cjs');
const {digest}=require('../tools/q0/jobs.cjs');
const {base}=require('./r1-acceptance.json');

test('strict R1 transport: order, identity, actual bytes and numeric tolerances',async()=>{
  // Placeholder revision for transport tests only. Delivery uses the manifest revision.
  const kit=suite(base);
  const report=await run(kit.pack,2);
  const bytes=Buffer.from(encode(report));
  const good=decode(bytes);
  assert(check(kit,good).ok);
  const alter=fn=>{const r=structuredClone(good);fn(r);return r};
  assert.throws(()=>decode(Buffer.concat([bytes,Buffer.from(' ')])));
  assert.throws(()=>decode(Buffer.from(bytes.toString().replace('"passed":12','"passed":11'))));
  assert.throws(()=>encode(alter(r=>{r.elapsed_ms=Infinity})));
  for(const change of [
    r=>r.results.reverse(),r=>{r.results[0].id='wrong'},r=>{r.workers=9},
    r=>{r.results[0].inputSHA256='wrong'},r=>{r.sourceSHA256='wrong'},r=>{r.revision='wrong'},
    r=>{r.results[0].status='blocked'},r=>{r.results[0].outputSHA256='wrong'}
  ])assert.throws(()=>check(kit,alter(change)));
  // Even an internally rehashed result must still meet the independent target.
  const revised=fn=>alter(r=>{
    const item=r.results[0];
    fn(item.result.rows[0]);item.outputSHA256=digest(item.result);
  });
  for(const change of [
    t=>{t.spl_dB+=.01},t=>{t.spl_dB=String(t.spl_dB)},t=>{t.spl_dB=null},
    t=>{t.spl_dB=NaN},t=>{t.pressure_Pa[1]*=-1},t=>{t.terminalVoltage_V=[10]},
    t=>{t.frequency_Hz+=.01},t=>{t.coilReLoss_W=t.terminalActive_W}
  ])assert.throws(()=>check(kit,revised(change)));
  const fake=alter(r=>{r.results[0].result.applicability.validation='measured'});
  fake.results[0].outputSHA256=digest(fake.results[0].result);
  assert.throws(()=>check(kit,fake));
  assert(check(kit,revised(t=>{t.spl_dB+=1e-12})).ok);
});
