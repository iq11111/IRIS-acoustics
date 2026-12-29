// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const {run}=require('../tools/duct/runner.cjs'),profile=require('../tools/chambers/passive-cases.cjs');
const {compare}=require('../tools/chambers/accept.cjs'),q0=require('../tools/q0/jobs.cjs');
const {packs,targets}=profile.suite('0'.repeat(40)); // local test identity, never an archive ID
const inspect=(name,data)=>compare(name,packs[name],targets.packs[name],data,profile);
test('13 Q0/3C and 14 accepted chamber hashes, expected version refusal, no additional errors',async()=>{
  const out=await run(packs.control,4),ok=inspect('control',out);
  assert.deepEqual([ok.passed,ok.blocked,ok.points],[27,1,466]);
  console.log('control',ok.orderedOutputSHA256);
  const last=out.results.at(-1);
  last.result.rows[0].heads[1].displacementPeak_m*=2;
  last.outputSHA256=q0.digest(last.result);
  assert.throws(()=>inspect('control',out));
});
test('offline CLI, deterministic job order, report tampering and changed physics cannot pass',async()=>{
  const report=await run(packs.smoke,3),ok=inspect('smoke',report);
  assert.deepEqual([ok.passed,ok.blocked,ok.points],[8,0,160]);
  const cli=spawnSync(process.execPath,[path.resolve(__dirname,'../tools/chambers/solve.cjs'),
    path.resolve(__dirname,'../examples/pr-single.json')],{encoding:'utf8'});
  assert.equal(cli.status,0,cli.stderr);
  assert.equal(q0.digest(JSON.parse(cli.stdout)),report.results[0].outputSHA256);
  function edit(fn){return report=>{
    const item=report.results[0];
    fn(item.result,item.result.rows[2]);
    item.outputSHA256=q0.digest(item.result);
  }}
  const wrong=[r=>r.sourceSHA256='stale',r=>r.revision='stale',r=>r.results.reverse(),r=>r.results.pop(),
    r=>r.results[1].id=r.results[0].id,r=>r.results[1].heads++,r=>r.results[0].outputSHA256='x',
    r=>r.results[0].inputSHA256='other',r=>r.frequencyPoints--,r=>r.workers=9,
    edit(y=>y.incidence.links[0].kind='duct'),edit(y=>y.volume.cells[0].compliance_m3_Pa*=2),
    edit(y=>y.volume.mounts.passive.centre_m[2]=0),edit(y=>y.network.radiator.sd_m2=.00001),
    edit(y=>y.alignment.fb_Hz+=.01),edit(y=>y.alignment.parameters.mass_kg*=2),
    edit((y,r)=>r.passive.current_A=[1,1]),edit((y,r)=>r.passive.displacementPeak_m/=Math.SQRT2),
    edit((y,r)=>r.passive.flowOut_m3_s[1]*=-1),edit((y,r)=>r.passive.mechanical_Ns_m[1]*=-1),
    edit((y,r)=>r.energy.passive_W=.21),edit((y,r)=>r.passive.exceedsXmax=true),
    edit((y,r)=>r.radiation.pop()),edit((y,r)=>r.radiation[0].phase_rad+=.1),
    edit((y,r)=>r.terminalActive_W=r.energy.coilRe_W),edit(y=>y.applicability.validatedByMeasurement=true)];
  for(const f of wrong){const q=structuredClone(report);f(q);assert.throws(()=>inspect('smoke',q),f.toString())}
  const bad=await run({...packs.smoke,jobs:[{id:'pr-wrong',input:{...packs.smoke.jobs[0].input,connection:'series'}}]},1);
  assert.equal(bad.errors,1);assert.equal(bad.results[0].code,'TOPOLOGY');
  assert(!bad.results[0].result);
  console.log('CLI equals worker, rejected reports',wrong.length,'worker errors surfaced',bad.errors);
});
