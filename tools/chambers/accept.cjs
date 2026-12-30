// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Stand-alone Q0-compatible companion for the IRIS-3D archive.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {root,suite}=require('./cases.cjs');
const shared=require('../duct/accept.cjs');
const oracle=require('../../tests/chamber-oracle.cjs');
const rules=require('../../tests/chamber-acceptance.json');
const scope={schema:'iris.chambers.source/1',parent:rules.base,suite,oracle,verifyBody};
function verifyBody(body,goal){
  assert.equal(body.topology,goal.topology);
  const v=body.volume;
  assert.deepEqual(body.rows[0].radiation.map(t=>t.id),goal.external);
  for(const [j,t] of v.cells.entries()){
    assert(Math.abs(t.net_m3-goal.cells_m3[j])<=rules.comparison.units.m3[0]);
    assert(Math.abs(t.compliance_m3_Pa-goal.compliance_m3_Pa[j])<=rules.comparison.units.m3_Pa[0]);
  }
  for(const [j,a] of v.routes.entries()){
    assert(Math.abs(a.mass_kg_m4+a.added_kg_m4-goal.mass_kg_m4[j])<=rules.comparison.units.kg_m4[0]);
  }
}
function compare(name,pack,target,report,profile=scope){
  assert.equal(report.sourceSHA256,pack.sourceSHA256);
  assert(Number.isInteger(report.workers)&&report.workers>=1&&report.workers<=8);
  assert(report.workers<=pack.jobs.length);
  assert(Number.isFinite(report.elapsed_ms)&&report.elapsed_ms>=0);
  for(const [i,item] of report.results.entries()){
    const goal=target.jobs[i];
    if(goal.status==='pass'){
      const body=item.result?.result??item.result;
      assert(body&&Array.isArray(body.rows)&&body.rows.length);
      const taper=body.schema==='iris.taper.result/1',wave=body.schema==='iris.waveguide.result/1';
      assert.equal(item.net_m3,taper?(body.chambers?.rear.net_m3??null):
        wave?(body.geometry.cabinet?.net_m3??null):body.volume.net_m3);
      assert.equal(item.schema,body.schema);
      assert.equal(item.heads,wave||taper?(pack.jobs[i].input.driver?1:0):body.network?.heads?.length??1);
      if(name!=='control'){
        assert.equal(item.result,body);
        assert.equal(item.schema,profile.taper?'iris.taper.result/1':profile.wave?'iris.waveguide.result/1':'iris.chambers.response/1');
      }
    }
  }
  const ok=shared.compare(name,pack,target,report,profile);
  if(profile.taper||profile.guide)ok.parity=profile.portable.verifyReport(name,pack,report,!!profile.guide);
  return {...ok,elapsed_ms:report.elapsed_ms};
}
async function main(...args){
  const profile=args[0]==='--front'?require('./front-cases.cjs'):
    args[0]==='--rogozhin'?require('./rogozhin-cases.cjs'):
    args[0]==='--taper'?require('./taper-cases.cjs'):
    args[0]==='--pr'?require('./passive-cases.cjs'):
    args[0]==='--wave'?require('./wave-cases.cjs'):scope;
  if(profile!==scope)args.shift();
  const [cmd,name,file,workers,...more]=args;
  assert(!more.length,'unexpected arguments');
  const {manifest,packs,targets,verification}=shared.preflight(profile);
  if((profile.pcTests||profile.taper)&&cmd==='test'&&!name){
    const tests=profile.pcTests??['tests/taper.cjs','tests/taper-transport.cjs','tests/wave.cjs','tests/wave-transport.cjs'];
    if(!profile.pcTests&&profile.forBatch)tests.push('tests/rogozhin.cjs','tests/rogozhin-transport.cjs');
    const data=require('node:child_process').execFileSync(process.execPath,
      ['--test','--test-concurrency=1','--test-reporter=tap',...tests],{cwd:root,encoding:'utf8'});
    const count=Number(data.match(/^# pass (\d+)/m)?.[1]);
    assert.equal(count,profile.pcCount??(profile.forBatch?37:30),'Unexpected number of passing checks');
    assert(/^# fail 0$/m.test(data)&&/^# skipped 0$/m.test(data)&&/^# cancelled 0$/m.test(data));
    return {ok:true,revision:manifest.revision,tests,passed:count,failed:0,skipped:0};
  }
  if(cmd==='verify'&&!name)return {ok:true,revision:manifest.revision,parent:manifest.parent,tree:manifest.tree,
    sourceSHA256:manifest.sourceSHA256,geometrySHA256:manifest.geometrySHA256,files:Object.keys(manifest.files).length,
    verification,batches:Object.fromEntries(Object.entries(packs).map(([k,x])=>[k,x.jobs.length]))};
  assert(Object.hasOwn(packs,name)&&file,'verify | test (--taper) | compare <batch> <report> | run <batch> <report> [1..8]');
  const pack=packs[name],full=path.resolve(file);
  if(cmd==='run'){
    assert(!fs.existsSync(full),'choose a fresh report filename');
    const dir=fs.realpathSync(path.dirname(full));
    const rel=path.relative(fs.realpathSync(root),dir);
    assert(rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel),'keep reports outside source/');
    const report=await require('../duct/runner.cjs').run(pack,Number(workers??8));
    const bytes=profile.portable?profile.portable.encode(report):JSON.stringify(report)+'\n';
    fs.writeFileSync(full,bytes,{flag:'wx',mode:0o600});
  }else assert(cmd==='compare'&&!workers,'unknown command');
  const bytes=fs.readFileSync(full);
  const data=profile.portable?profile.portable.decode(bytes):JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
  const gate=profile.forBatch?.(name)??profile;
  const answer=compare(gate.guide&&name==='rejected'?'guards':name,pack,targets.packs[name],data,gate);
  answer.batch=name;
  if(profile.pcTests&&name==='control')assert.equal(answer.orderedOutputSHA256,require('../q1/pins.json').control.orderedOutputSHA256);
  if(profile.portable)answer.fileSHA256=require('../q0/jobs.cjs').hash(bytes);
  return answer;
}
if(require.main===module)main(...process.argv.slice(2)).then(
  answer=>console.log(JSON.stringify(answer,null,2)),
  error=>{console.error(String(error.message).slice(0,810));process.exitCode=1});
module.exports={compare};
