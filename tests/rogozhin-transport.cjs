// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const gate=require('../tools/chambers/rogozhin-cases.cjs'),q0=require('../tools/q0/jobs.cjs');
const {compare}=require('../tools/chambers/accept.cjs'),{run}=require('../tools/duct/runner.cjs');
const {write}=require('../tools/chambers/cases.cjs');
const {encode,decode}=gate.portable;
// Ephemeral envelopes. The real six packets are bound by pack.py to HEAD.
const revision='e'.repeat(40);
test('two distinct geometry digests, fixed original controls, exact six-packet transport',t=>{
  const base=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'iris-rog-'));
  t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
  // Untrusted changes in either live scope fail before a packet is issued.
  const clone=path.join(base,'copy');
  for(const dir of ['src/core','src/modules','src/geometry'])
    fs.cpSync(path.resolve(__dirname,'..',dir),path.join(clone,dir),{recursive:true});
  const scopes=gate.verifySources(clone);
  const core=path.join(clone,'src/core/waveguide.cjs'),original=fs.readFileSync(core);
  fs.appendFileSync(core,' ');
  assert.throws(()=>gate.verifySources(clone),/unreviewed live core/);
  fs.writeFileSync(core,original);
  const extra=path.join(clone,'src/geometry/unlisted.cjs');
  fs.writeFileSync(extra,'');
  assert.throws(()=>gate.verifySources(clone),/unreviewed live geometry/);
  fs.unlinkSync(extra);
  fs.unlinkSync(path.join(clone,'src/geometry/inner-tandem-r47.cjs'));
  assert.throws(()=>gate.verifySources(clone),/unreviewed live geometry/);
  assert.throws(()=>gate.suite(gate.portable.parent),/historical revision/);
  const generated=gate.suite(revision),{targets}=generated;
  const {geometrySHA256,sourceSHA256,previousGeometrySHA256}=targets;
  const manifest={revision,sourceSHA256,geometrySHA256};
  assert.deepEqual({sourceSHA256,geometrySHA256},scopes.live);
  assert.notEqual(geometrySHA256,previousGeometrySHA256);
  const old=gate.archived(gate.portable.parent);
  for(const [name,p] of Object.entries(old.packs)){
    assert.equal(p.revision,gate.portable.parent);
    assert.notEqual(p.sourceSHA256,sourceSHA256);
    assert.equal(q0.digest(p.jobs),q0.digest(generated.packs[name].jobs));
  }
  assert.throws(()=>gate.verifyPackage(base,{...manifest,...scopes.p13},
    {...generated,targets:{...targets,...scopes.p13}}),/strictly equal/);
  const saved=gate.portable.reference(revision);
  assert.equal(saved.geometrySHA256,previousGeometrySHA256);
  assert.equal(saved.sourceSHA256,require('../tools/q1/pins.json').sourceSHA256);
  assert.equal(sourceSHA256,q0.fingerprint(path.join(__dirname,'..')));
  assert.notEqual(saved.sourceSHA256,sourceSHA256);
  for(const p of Object.values(generated.packs))assert.equal(p.sourceSHA256,sourceSHA256);
  for(const [name,p] of Object.entries(saved.packs))assert.deepEqual(targets.packs[name],p);
  assert.throws(()=>gate.archived(revision));
  write(()=>generated,revision,base);
  const verify=()=>gate.verifyPackage(base,manifest,generated);
  const {verification:v}=verify();
  assert.equal(v.exactControls,51);assert.equal(v.regeneration.checked,702);
  assert.throws(()=>gate.verifyPackage(base,{...manifest,geometrySHA256:previousGeometrySHA256},generated));
  const ref=path.join(base,'targets.json'),orig=fs.readFileSync(ref);
  const edit=JSON.parse(orig);
  edit.packs.preset.jobs[0].tap_m+=1e-15;
  fs.writeFileSync(ref,JSON.stringify(edit,null,2)+'\n');
  assert.throws(verify,/byte mismatch/);
  fs.writeFileSync(ref,orig);
  fs.appendFileSync(path.join(base,'jobs','preset.json'),' ');
  assert.throws(verify,/byte mismatch/);
});
test('one and eight workers, real unsupported codes, guarded wave parity and tamper detection',async()=>{
  const {targets,packs}=gate.suite(revision);
  const accept=(name,r)=>compare(name==='rejected'?'guards':name,packs[name],targets.packs[name],r,gate.forBatch(name));
  const read=r=>decode(Buffer.from(encode(r)));
  const rejected=read(await run(packs.rejected,8));
  assert.equal(accept('rejected',rejected).blocked,4);
  rejected.results[0].field='driver.wrongField';
  assert.throws(()=>accept('rejected',rejected));
  const solo=read(await run(packs.preset,1)),parallel=read(await run(packs.preset,8));
  assert.equal(parallel.workers,8);
  assert.deepEqual(solo.results,parallel.results);
  const good=accept('preset',parallel);
  assert.equal(good.passed,24);assert.equal(good.parity.exact,24);
  const tiny=read(solo),row=tiny.results[3],part=row.result.rows[1].response.profile[1];
  const recompute=()=>{row.outputSHA256=q0.digest(row.result);return accept('preset',read(tiny))};
  const original=part.p0_Pa[0];
  part.p0_Pa[0]+=1e-14;
  assert.throws(()=>accept('preset',tiny),/output hash/);
  assert.equal(recompute().parity.numeric,1);
  part.p0_Pa[0]+=.05;assert.throws(recompute);
  part.p0_Pa[0]=NaN;assert.throws(()=>encode(tiny),/nonfinite/);
  part.p0_Pa[0]=Infinity;assert.throws(()=>encode(tiny),/nonfinite/);
  part.p0_Pa[0]=original;row.result.rows[1].status='invented';
  assert.throws(recompute);
  const corrupt=Buffer.from(encode(solo).replace('rog-flow-0','rog-flow-X'));
  assert.throws(()=>decode(corrupt),/report SHA/);
});
