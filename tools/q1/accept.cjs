// SPDX-License-Identifier: AGPL-3.0-only
// Small private Q1 carrier for the unchanged 3E-3 control packet.
// Reuse its generator, portable comparator and Q0 workers without a solver fork.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const q0=require('../q0/jobs.cjs');
const prior=require('../chambers/rogozhin-cases.cjs');
const {preflight}=require('../duct/accept.cjs');
const {compare}=require('../chambers/accept.cjs');
const {encode,decode}=prior.portable;
const pin=require('./pins.json');
const root=path.resolve(__dirname,'../..');

function targets(revision){
  assert.match(revision,/^[a-f0-9]{40}$/);
  const {packs,targets,regeneration}=prior.suite(revision);
  const pack=packs.control, goals=targets.packs.control;
  assert.equal(pack.sourceSHA256,pin.sourceSHA256);
  assert.equal(targets.geometrySHA256,pin.geometrySHA256);
  assert.equal(q0.digest(pack.jobs),pin.control.jobSHA256);
  assert.equal(goals.jobSHA256,pin.control.jobSHA256);
  assert.equal(regeneration.checked,702);
  assert(regeneration.maxFraction<=1);
  return {pack,goals,regeneration};
}
const bytes=value=>Buffer.from(JSON.stringify(value)+'\n','utf8');
const snapshot=(base,{pack,goals})=>[
  [path.join(base,'jobs','control.json'),bytes(pack)],
  [path.join(base,'targets.json'),bytes(goals)]
];

const profile={
  schema:'iris.q1.source/1',parent:pin.parent,suite:targets,
  verifyPackage(base,manifest,current){
    assert.equal(manifest.sourceSHA256,pin.sourceSHA256);
    assert.equal(manifest.geometrySHA256,pin.geometrySHA256);
    assert.deepEqual(fs.readdirSync(path.join(base,'jobs')),['control.json']);
    for(const [file,expected] of snapshot(base,current)){
      assert(fs.lstatSync(file).isFile() && fs.readFileSync(file).equals(expected),path.basename(file));
    }
    for(const name of ['package.json','package-lock.json']){
      const file=path.join(base,'checks',name);
      assert(fs.lstatSync(file).isFile());
      assert.equal(q0.hash(fs.readFileSync(file)),manifest.files[name]);
    }
    return current;
  }
};

async function main(cmd,arg,workers){
  assert(process.argv.length<=5,'verify | run NEW-REPORT [1..8] | compare REPORT');
  const {manifest,pack,goals,regeneration}=preflight(profile);
  const state={ok:true,revision:manifest.revision,tree:manifest.tree,parent:manifest.parent,
    files:Object.keys(manifest.files).length,sourceSHA256:manifest.sourceSHA256,
    geometrySHA256:manifest.geometrySHA256,jobSHA256:goals.jobSHA256,regeneration};
  if(cmd==='verify'&&!arg&&!workers)return state;
  assert((cmd==='run'||cmd==='compare')&&arg,'run NEW-REPORT [1..8] | compare REPORT');
  const file=path.resolve(arg);
  if(cmd==='run'){
    assert(/^[1-8]$/.test(workers??'8'),'Worker count must be 1 to 8');
    const dir=fs.realpathSync(path.dirname(file));
    const rel=path.relative(fs.realpathSync(root),dir);
    assert(rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel),'Write outside source');
    assert(!fs.existsSync(file),'Use a fresh report filename');
    const report=await require('../duct/runner.cjs').run(pack,Number(workers??8));
    fs.writeFileSync(file,encode(report),{flag:'wx',mode:0o600});
  }else assert(!workers,'compare REPORT');
  assert(fs.lstatSync(file).isFile());
  const data=fs.readFileSync(file);
  const result=compare('control',pack,goals,decode(data),prior.forBatch('control'));
  assert.equal(result.orderedOutputSHA256,pin.control.orderedOutputSHA256);
  assert.equal(result.passed,51);
  assert.equal(result.parity.exact,51);
  assert.equal(result.blocked,1);
  assert.equal(result.points,844);
  return {...result,fileSHA256:q0.hash(data)};
}
if(require.main===module)main(...process.argv.slice(2)).then(
  x=>console.log(JSON.stringify(x,null,2)),
  err=>{console.error(String(err.message).slice(0,360));process.exitCode=1});
module.exports={targets,snapshot};
