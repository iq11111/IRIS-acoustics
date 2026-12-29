// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Usage from the unpacked IRIS-3C directory: node source/tools/duct/accept.cjs verify
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const q0=require('../q0/jobs.cjs');
const root=path.resolve(__dirname,'../..'),base=path.dirname(root);
const data=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
// Optional hooks are supplied exclusively by trusted repository code, never by a job.
function preflight(scope=null){
  assert(/^24\./.test(process.versions.node),'Use Node.js v24, reference v24.24.0');
  const manifest=data(path.join(base,'source-manifest.json'));
  assert.equal(manifest.schema,scope?.schema??'iris.duct.source/1');
  assert.equal(manifest.parent,scope?.parent??'902e187a32f50310be4a4a413fbdbb2f006dab16');
  assert.match(manifest.revision,/^[a-f0-9]{40}$/);
  const files=q0.files(base,'source').map(k=>k.slice(7)).sort();
  assert.deepEqual(files,Object.keys(manifest.files).sort(),'unlisted, missing or moved source');
  for(const k of files){
    assert.equal(q0.hash(fs.readFileSync(path.join(root,k))),manifest.files[k],k);
  }
  assert.equal(q0.fingerprint(root),manifest.sourceSHA256,'core and modules');
  assert.equal(q0.fingerprint(root,['src/geometry']),manifest.geometrySHA256,'geometry');
  const generated=(scope?.suite??require('./cases.cjs').suite)(manifest.revision);
  if(scope?.verifyPackage)return {manifest,...scope.verifyPackage(base,manifest,generated)};
  const {packs,targets}=generated;
  assert.deepEqual(data(path.join(base,'targets.json')),targets,'stale independent targets');
  for(const [name,pack] of Object.entries(packs)){
    const actual=data(path.join(base,'jobs',name+'.json'));
    // Preserve property ordering used by the installed Q0 runner.
    assert.equal(q0.digest(actual),q0.digest(pack),'stale or reordered jobs: '+name);
  }
  return {manifest,packs,targets};
}
function compare(name,pack,target,report,scope=null){
  assert.equal(report.schema,'iris.compute.report/1');
  assert.equal(report.revision,pack.revision,'wrong revision');
  assert.equal(report.sourceSHA256,pack.sourceSHA256,'wrong source');
  assert.equal(report.jobSHA256,q0.digest(pack.jobs),'wrong job list');
  assert.equal(report.jobSHA256,target.jobSHA256,'target does not describe these jobs');
  assert(!report.error&&!report.errors&&report.status!=='error','runner error');
  assert(Array.isArray(report.results)&&!report.jobs,'ambiguous or missing results');
  assert.equal(report.results.length,pack.jobs.length);
  assert.equal(report.projects,pack.jobs.length);
  const oracle=scope?.oracle??require('../../tests/duct-oracle.cjs');
  const stats=oracle.counters();
  const output=[],ids=new Set();
  let passed=0,blocked=0,points=0;
  for(const [i,{id,input}] of pack.jobs.entries()){
    const row=report.results[i],goal=target.jobs[i];
    assert(!ids.has(id));ids.add(id);
    assert.equal(row.id,id,'row order '+i);assert.equal(id,goal.id);
    assert.equal(row.inputSHA256,q0.digest(input),id+' input hash');
    assert.equal(row.inputSHA256,goal.inputSHA256);
    assert.equal(row.status,goal.status,id+' status');
    if(goal.status==='blocked'){
      assert.equal(row.ok,false);assert.equal(row.code,'PROJECT_BLOCKED');
      const guide=scope?.wave&&name==='guards';
      if(guide){
        assert.equal(row.message,(scope.taper?'taper ':'waveguide ')+goal.reason);assert.equal(row.field,goal.path);
        assert.equal(input.schema,scope.taper?'iris.taper.si/1':'iris.waveguide.si/1');
      }else assert.equal(row.message,'box.vented VERSION_MISMATCH');
      assert(row.outputSHA256==null&&row.result==null&&row.output==null);
      blocked++;output.push([id,guide?goal.reason:'VERSION_MISMATCH']);continue;
    }
    assert.equal(row.ok,true);
    assert(row.result&&!row.output&&!row.error,'send the full report: '+id);
    assert.equal(row.outputSHA256,q0.digest(row.result),id+' output hash');
    const body=row.result.result??row.result;
    assert(Array.isArray(body.rows)&&body.rows.length>0);
    assert.equal(row.points,body.rows.length);
    if(name==='control'){
      assert.equal(row.outputSHA256,goal.outputSHA256,id+' Q0 exact hash. Check Node version.');
    }else{
      assert.equal(body.rows.length,input.frequencies_Hz.length);
      assert.equal(row.heads,scope?.wave?goal.heads:input.heads.length);
      oracle.check(id,input,body,stats);
      if(scope?.taper&&goal.net_m3!==null)assert(Math.abs(row.net_m3-goal.net_m3)<1e-14);
      else if(scope?.wave)assert.equal(row.net_m3,goal.net_m3);
      else assert(Math.abs(body.volume.net_m3-goal.net_m3)<1e-14);
      if(scope)scope.verifyBody(body,goal);
      else{
        assert(Math.abs(body.alignment.fb_Hz-goal.fb_Hz)<1e-9);
        assert(Math.abs(body.applicability.ductLimit_Hz-goal.ductLimit_Hz)<1e-9);
      }
      assert.equal(body.applicability.validatedByMeasurement,false);
    }
    passed++;points+=body.rows.length;output.push([id,row.outputSHA256]);
  }
  assert.equal(report.passed,passed);assert.equal(report.blocked,blocked);
  assert.equal(report.failed,blocked);assert.equal(report.errors,0);assert.equal(report.frequencyPoints,points);
  return {ok:true,batch:name,passed,blocked,points,revision:report.revision,sourceSHA256:report.sourceSHA256,
    jobSHA256:report.jobSHA256,orderedOutputSHA256:q0.digest(output),workers:report.workers,
    node:report.node,producer:report.producer||'external',oracle:name==='control'?null:stats};
}
async function main(cmd,name,file,workers,...more){
  assert(!more.length,'unexpected arguments');
  const {manifest,packs,targets}=preflight();
  if(cmd==='verify'&&!name){
    return {ok:true,revision:manifest.revision,sourceSHA256:manifest.sourceSHA256,geometrySHA256:manifest.geometrySHA256,
      files:Object.keys(manifest.files).length,batches:Object.fromEntries(Object.entries(packs).map(([k,x])=>[k,x.jobs.length]))};
  }
  assert(Object.hasOwn(packs,name)&&file,'verify | compare <batch> <report> | run <batch> <report> [1..8]');
  const pack=packs[name];
  const full=path.resolve(file);
  if(cmd==='run'){
    assert(!fs.existsSync(full),'choose a fresh report filename');
    const dir=fs.realpathSync(path.dirname(full));
    assert(dir!==root&&!dir.startsWith(root+path.sep),'keep reports outside source/');
    const result=await require('./runner.cjs').run(pack,Number(workers??8));
    fs.writeFileSync(full,JSON.stringify(result)+'\n',{flag:'wx',mode:0o600});
  }else assert(cmd==='compare'&&!workers,'unknown command');
  return compare(name,pack,targets.packs[name],data(full));
}
if(require.main===module)main(...process.argv.slice(2)).then(
  result=>console.log(JSON.stringify(result,null,2)),
  e=>{console.error(String(e.message).slice(0,1100));process.exitCode=1});
module.exports={compare,preflight};
