// SPDX-License-Identifier: AGPL-3.0-only
// R2 uses the existing v29 -> EMA adapter, R1 independent SPL targets,
// portable comparison tolerances and Q0 workers. No browser UI or npm here.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const V=require('../../src/ui/variants-r2.cjs');
const ema=require('../../src/core/ema-project.cjs');
const {preflight}=require('../duct/accept.cjs');
const {pair}=require('../r1/cases.cjs');
const r1=require('../r1/accept.cjs');
const q0=require('../q0/jobs.cjs');
const {encode,decode}=require('../chambers/taper-portable.cjs');
const pins=require('../q1/pins.json');
const parent='0e7efafc3ef600a20a5c481893a08db0356676b9';
const root=path.resolve(__dirname,'../..');
// Minimal in-memory envelope for already validated synthetic cases. It is
// deliberately NOT an importer. R2 browser tests use the actual v29 parser.
function envelope(params){
  return {app:'IRIS',version:29,format:'iris.box-project',schemaVersion:1,params}
}
function unpack(doc){
  assert.equal(doc.format,'iris.box-project');assert.equal(doc.version,29);
  assert.equal(doc.app,'IRIS');assert(ema.supported(doc.params));
  return doc.params
}
function viaWorkspace(source){
  const before=structuredClone(source),key=V.kind(before);
  const next={...source,vent:!source.vent,volts:1.23,fs:39,h:520,dist:2,x:233,twin21:null,rated21:4};
  let q=V.add(source,source,'Original',envelope);
  q=V.switchTo(q,next,envelope,unpack);
  q=V.add(q,q,'Changed',envelope);
  q=V.range(q,'db',[-27.5,4]);
  // Force a real text round-trip before making more changes to the live copy.
  const store=JSON.parse(JSON.stringify(q));
  store.workspaceR2=V.read(store.workspaceR2,unpack);
  store.h+=4;store.volts*=2;
  const saved=V.restore(store,key,unpack);
  const pin=V.decode(store.workspaceR2.slots[0].project,unpack);
  const reopened=V.switchTo(store,saved,envelope,unpack);
  for(const item of [pin,V.bare(reopened)]){
    const x={...item};delete x.duo29;
    assert.deepEqual(x,before);
  }
  assert.deepEqual(source,before);
  assert.equal(V.restore(reopened,V.kind(next),unpack).volts,2.46);
  return V.bare(reopened)
}
function suite(revision){
  const {pack,goals}=r1.suite(revision);
  const box={...pair(),x:465,twin21:null,rated21:4},closed={...box,vent:false};
  const states=[{...closed,volts:5},closed,box,{...box,volts:20},pair(),pair('series'),
    {...pair(),angle:54},{...pair(),rs:.45,hp:24,lp:105},{...closed,volts:100}];
  const jobs=pack.jobs.map(({id,input},i)=>{
    // The last three are native-SI 2S2P and opposed-polarity controls.
    if(i>=states.length)return {id,input};
    const recovered=ema.fromProject(viaWorkspace(states[i]));
    recovered.frequencies_Hz=input.frequencies_Hz;
    assert.deepEqual(recovered,input,id);
    return {id,input:recovered}
  });
  assert.equal(q0.digest(jobs),goals.jobSHA256);
  return {pack:{...pack,jobs},goals,roundTrips:states.length}
}
const bytes=pack=>Buffer.from(JSON.stringify(pack)+'\n');
const profile={schema:'iris.r2.source/1',parent,suite,verifyPackage(base,m,current){
  for(const k of ['sourceSHA256','geometrySHA256'])assert.equal(m[k],pins[k],k);
  assert.equal(q0.fingerprint(root,['src/room']),'32a6cd1b69378eb452dd613602c2d1b1a088d8879c75cb8015b8a6c1967b49b7');
  assert.deepEqual(fs.readdirSync(path.join(base,'jobs')),['variants.json']);
  const file=path.join(base,'jobs/variants.json');
  assert(fs.lstatSync(file).isFile()&&bytes(current.pack).equals(fs.readFileSync(file)),'jobs/variants.json');
  return current
}};
async function main(command,file,count,...extra){
  assert(!extra.length,'Unexpected arguments');
  const kit=preflight(profile),m=kit.manifest;
  if(command==='verify'&&!file)return {ok:true,revision:m.revision,parent:m.parent,tree:m.tree,files:Object.keys(m.files).length,
    sourceSHA256:m.sourceSHA256,geometrySHA256:m.geometrySHA256,jobSHA256:kit.goals.jobSHA256,
    roundTrips:kit.roundTrips,controls:kit.pack.jobs.length-kit.roundTrips};
  if(command==='test'&&!file){
    const proc=spawnSync(process.execPath,['--test','--test-concurrency=1','tests/r2-variants.cjs',
      'tests/r2-transport.cjs','tests/q1-contract.cjs'],{cwd:root,stdio:'inherit',shell:false});
    if(proc.error)throw proc.error;
    assert.equal(proc.status,0,'R2 tests failed');
    return {ok:true,revision:m.revision};
  }
  assert(['run','compare'].includes(command)&&file,'verify | test | run NEW.json [1..8] | compare REPORT.json');
  const full=path.resolve(file);
  if(command==='run'){
    assert(/^[1-8]$/.test(count??'8'),'Use 1 to 8 workers');
    const rel=path.relative(fs.realpathSync(root),fs.realpathSync(path.dirname(full)));
    assert(rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel),'Write outside source/');
    assert(!fs.existsSync(full),'Use a fresh report filename');
    const r=await require('../duct/runner.cjs').run(kit.pack,Number(count??8));
    r.producer='IRIS R2 via Q0/3C';
    fs.writeFileSync(full,encode(r),{flag:'wx',mode:0o600});
  }else assert.equal(count,undefined);
  assert(fs.lstatSync(full).isFile());
  const raw=fs.readFileSync(full);
  return {...r1.check(kit,decode(raw)),batch:'variants',roundTrips:kit.roundTrips,fileSHA256:q0.hash(raw)}
}
if(require.main===module)main(...process.argv.slice(2)).then(
  x=>console.log(JSON.stringify(x,null,2)),
  e=>{console.error(String(e.message).slice(0,520));process.exitCode=1});
module.exports={suite,viaWorkspace,parent,check:r1.check};
