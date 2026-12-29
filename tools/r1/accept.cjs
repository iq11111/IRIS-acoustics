// SPDX-License-Identifier: AGPL-3.0-only
// Private, offline. Uses only local JS and the 3B SI input path.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const q0=require('../q0/jobs.cjs');
const {preflight}=require('../duct/accept.cjs');
const {encode,decode}=require('../chambers/taper-portable.cjs');
const {packet}=require('./cases.cjs');
const pins=require('../q1/pins.json');
const rules=require('../../tests/r1-acceptance.json');
const {comparison:{SI}}=require('../../tests/ema-acceptance.json');
const root=path.resolve(__dirname,'../..');
const jobSHA256='2873124cee2bbcd749445643f1a9010fb5309436d48252b2a71341beabc3ed47';
const targetSHA256='ecfb869a2cc3d418e44f106670bd8de00fa6d08404aeb79f02e305d2ea63b995';
const roomSHA256='32a6cd1b69378eb452dd613602c2d1b1a088d8879c75cb8015b8a6c1967b49b7';
function suite(revision){
  const pack=packet(revision);
  const raw=fs.readFileSync(path.join(root,'tests/r1-targets.json'));
  assert.equal(q0.hash(raw),targetSHA256,'saved independent targets');
  assert.equal(q0.digest(pack.jobs),jobSHA256,'input order and units');
  const targets=JSON.parse(raw);
  assert.equal(targets.schema,'iris.spl.targets/1');
  assert.equal(targets.jobs.length,pack.jobs.length);
  for(const [i,goal] of targets.jobs.entries()){
    assert.equal(goal.id,pack.jobs[i].id);
    assert.equal(goal.values.length,pack.jobs[i].input.frequencies_Hz.length);
    goal.inputSHA256=q0.digest(pack.jobs[i].input);
    goal.status='pass';
  }
  return {pack,goals:{...targets,jobSHA256}};
}
const profile={
  schema:'iris.r1.source/1',parent:rules.base,suite,
  verifyPackage(base,manifest,current){
    assert.equal(manifest.sourceSHA256,pins.sourceSHA256);
    assert.equal(manifest.geometrySHA256,pins.geometrySHA256);
    assert.equal(q0.fingerprint(root,['src/room']),roomSHA256);
    assert.deepEqual(fs.readdirSync(path.join(base,'jobs')),['spl.json']);
    const file=path.join(base,'jobs','spl.json');
    assert(fs.lstatSync(file).isFile());
    assert(fs.readFileSync(file).equals(Buffer.from(JSON.stringify(current.pack)+'\n')),'job bytes');
    return current;
  }
};
function oracle(goals){
  return {
    counters:()=>({comparisons:0,maxFraction:0,maxAbs_dB:0}),
    check(id,input,body,stats){
      const goal=goals.jobs.find(g=>g.id===id);
      assert.equal(body.schema,'iris.ema.response/1');
      assert.equal(body.reference.pressure_Pa,20e-6);
      assert.deepEqual(body.network,input);
      for(const [i,row] of body.rows.entries()){
        const ref=goal.values[i];
        assert.equal(row.frequency_Hz,ref[0]);
        assert.equal(row.frequency_Hz,input.frequencies_Hz[i]);
        for(const [j,[key,unit]] of goals.columns.entries()){
          const x=row[key],y=ref[j+1],where=id+' @ '+row.frequency_Hz+' Hz '+key;
          if(y===null){
            assert.equal(key,'portPressure_Pa');assert.equal(input.ducts.length,0);
            assert(x===undefined || x===null,where);continue;
          }
          let error,scale;
          if(Array.isArray(y)){
            assert(Array.isArray(x)&&x.length===2&&x.every(Number.isFinite),where);
            error=Math.hypot(x[0]-y[0],x[1]-y[1]);
            scale=Math.max(Math.hypot(...x),Math.hypot(...y));
          }else{
            assert(Number.isFinite(x),where);
            error=Math.abs(unit==='rad'?Math.atan2(Math.sin(x-y),Math.cos(x-y)):x-y);
            scale=Math.max(Math.abs(x),Math.abs(y));
          }
          const [abs,rel]=SI[unit],fraction=error/(abs+rel*scale);
          assert(fraction<=1,where+' exceeds tolerance '+fraction);
          stats.comparisons++;
          stats.maxFraction=Math.max(stats.maxFraction,fraction);
          if(unit==='dB')stats.maxAbs_dB=Math.max(stats.maxAbs_dB,error);
        }
      }
    }
  };
}
function check({pack,goals},report){
  assert(Number.isInteger(report.workers)&&report.workers>=1&&report.workers<=8);
  assert(Number.isFinite(report.elapsed_ms)&&report.elapsed_ms>=0);
  // 3B declares applicability.validation="computational". 3C uses
  // validatedByMeasurement=false. Check the original 3B bytes and schema.
  assert.equal(report.schema,'iris.compute.report/1');
  assert.equal(report.revision,pack.revision);
  assert.equal(report.sourceSHA256,pack.sourceSHA256);
  assert.equal(report.jobSHA256,goals.jobSHA256);
  assert.equal(report.jobSHA256,q0.digest(pack.jobs));
  assert.equal(report.projects,12);
  assert.equal(report.projects,pack.jobs.length);
  assert.equal(report.results.length,pack.jobs.length);
  assert.equal(report.passed,12);
  for(const key of ['failed','blocked','errors'])assert.equal(report[key],0);
  assert(!report.error&&!report.jobs);
  const ref=oracle(goals),stats=ref.counters(),ordered=[];
  let points=0;
  for(const [i,{id,input}] of pack.jobs.entries()){
    const item=report.results[i],body=item.result,goal=goals.jobs[i];
    assert.equal(item.id,id);
    assert.equal(item.inputSHA256,goal.inputSHA256);
    assert.equal(item.inputSHA256,q0.digest(input));
    assert.equal(item.status,'pass');
    assert(item.ok===true&&body&&!item.error&&!item.output);
    assert.equal(item.outputSHA256,q0.digest(body));
    assert.equal(item.schema,body.schema);
    assert.equal(body.model,'ema.rect.shared/1');
    assert.equal(body.applicability.validation,'computational');
    assert(!Object.hasOwn(body.applicability,'validatedByMeasurement'));
    assert.equal(body.reference.phasor,'RMS exp(+jwt)');
    assert.equal(item.heads,input.heads.length);
    assert.equal(item.points,input.frequencies_Hz.length);
    assert.equal(body.rows.length,item.points);
    assert.equal(item.net_m3,body.volume.net_m3);
    assert(Math.abs(item.net_m3-goal.net_m3)<1e-14);
    ref.check(id,input,body,stats);
    points+=item.points;
    ordered.push([id,item.outputSHA256]);
  }
  assert.equal(points,132);assert.equal(report.frequencyPoints,points);
  assert.equal(stats.comparisons,1672);
  return {ok:true,batch:'spl',revision:report.revision,sourceSHA256:report.sourceSHA256,
    node:report.node,workers:report.workers,passed:report.passed,errors:0,blocked:0,points,oracle:stats,
    jobSHA256,orderedOutputSHA256:q0.digest(ordered),elapsed_ms:report.elapsed_ms};
}
async function main(command,file,count,...rest){
  assert(!rest.length,'verify | test | run NEW.json [1..8] | compare REPORT.json');
  const kit=preflight(profile),m=kit.manifest;
  if(command==='verify'&&!file)return {ok:true,revision:m.revision,tree:m.tree,parent:m.parent,
    files:Object.keys(m.files).length,sourceSHA256:m.sourceSHA256,geometrySHA256:m.geometrySHA256,
    roomSHA256,jobSHA256,targetSHA256,jobs:kit.pack.jobs.length};
  if(command==='test'&&!file){
    const proc=spawnSync(process.execPath,['--test','--test-concurrency=1','tests/r1-spl.cjs',
      'tests/r1-transport.cjs'],{cwd:root,stdio:'inherit',shell:false});
    if(proc.error)throw proc.error;
    assert.equal(proc.status,0,'R1 tests failed');
    return {ok:true,revision:m.revision};
  }
  assert(['run','compare'].includes(command)&&file,'Expected verify | test | run NEW.json [1..8] | compare REPORT.json');
  const full=path.resolve(file);
  if(command==='run'){
    assert(/^[1-8]$/.test(count??'8'),'Worker count must be 1 to 8');
    const rel=path.relative(fs.realpathSync(root),fs.realpathSync(path.dirname(full)));
    assert(rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel),'Write outside source/');
    assert(!fs.existsSync(full),'Use a fresh report filename');
    const report=await require('../duct/runner.cjs').run(kit.pack,Number(count??8));
    report.producer='IRIS R1 via Q0/3C';
    fs.writeFileSync(full,encode(report),{flag:'wx',mode:0o600});
  }else assert(count===undefined);
  assert(fs.lstatSync(full).isFile());
  const data=fs.readFileSync(full);
  return {...check(kit,decode(data)),fileSHA256:q0.hash(data)};
}
if(require.main===module)main(...process.argv.slice(2)).then(
  x=>console.log(JSON.stringify(x,null,2)),
  e=>{console.error(String(e.message).slice(0,460));process.exitCode=1});
module.exports={suite,check};
