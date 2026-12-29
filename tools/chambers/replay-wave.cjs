// SPDX-License-Identifier: AGPL-3.0-only
// Compare only trusted local builds of IRIS. No user-supplied script execution.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const rule=require('../../tests/wave-acceptance.json');
const eps=rule.comparison.legacy;
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const [file,target,base]=process.argv.slice(2),html=fs.readFileSync(file,'utf8');
const fixture=fs.readFileSync(path.resolve(__dirname,'../../tests/physics.cjs'),'utf8');
const setup=fixture.slice(fixture.indexOf('const scripts ='),fixture.indexOf('const runs ='));
assert(setup.includes('const q ='));
const {simulateLine,simulateHorn,Maze,q}=vm.runInNewContext('function loadSolvers(){'+setup+'\n;({simulateLine,simulateHorn,Maze,q})',
  {html,vm,assert},{timeout:4500,contextCodeGeneration:{strings:false,wasm:false}});
const cases=[];
for(const i of [1,2,3,5,7]){
  const p=Maze.preset({...q,fold:'qw',rs:.1*i,loss:.15*i,angle:17-9*i,volts:i===1?0:2.83,hp:i===2?22:0,lp:i===3?105:0},i);
  cases.push([p,Maze.structure(p)]);
}
for(const flare of ['narrow','wide']){
  const p=Maze.preset({...q,fold:'qw',flare},3);cases.push([p,Maze.structure(p)]);
}
const bh=Maze.preset({...q,fold:'bh'},3);
cases.push([bh,Maze.structure(bh)],[{...q,horn:true}],[{...q,horn:true,profile:'exp'}]);
const fields=['f','db','spl','z','zPhase','phase','gd','xArg29','exc','power','air','acoustic','lineZ'];
const old=base?JSON.parse(fs.readFileSync(base)):null,version=hash(html);
assert.equal(old?.version??version,rule.htmlSHA256);
const stats={base:old?.version,version,cases:0,checks:0,exact:0,maxima:{},routes:[]};
const tests=[];
function compare(a,b,k){
 stats.checks++;
 if(a===b){stats.exact++;return}
 assert(Number.isFinite(a)&&Number.isFinite(b),k);
 const period=k==='phase'||k==='zPhase'?360:k==='xArg29'?2*Math.PI:0;
 const err=period?Math.abs((a-b)-period*Math.round((a-b)/period)):Math.abs(a-b);
 stats.maxima[k]=Math.max(stats.maxima[k]||0,err);
 assert(err<=eps[k]+eps.relative*Math.max(Math.abs(a),Math.abs(b)),k+' '+a+' vs '+b);
}
for(const [p,g] of cases){
 const r=g?simulateLine(p,g):simulateHorn(p);
 const t={p,route:r.wave?.engine??'legacy',rows:r.rows.map(a=>fields.map(k=>a[k]??null))};
 for(const k of ['net','lineHz','lengthMm','quarter','rDriver','rPort','refSpl','f3'])t[k]=r[k]??null;
 const last=old?.tests[stats.cases++];tests.push(t);
 stats.routes.push(t.route);
 assert.equal(t.rows.length,513);
 if(!old)continue;
 assert.equal(JSON.stringify(t.p),JSON.stringify(last.p));
 if(p.fold==='qw')assert.equal(t.route,'waveguide.qw/1');
 for(const k of Object.keys(t).filter(k=>!['p','route','rows'].includes(k)))compare(t[k],last[k],k);
 t.rows.forEach((a,i)=>a.forEach((v,j)=>compare(v,last.rows[i][j],fields[j])));
}
assert.equal(tests.length,cases.length);
// The car optimizer is the third script context using the shared primitive.
// Synthetic QW19 sample, report only. This is the digest of the parent HTML's
// complete metric and drawing response, verified in its unmodified worker.
{
  const worker=html.match(/<script id="qwWorker19" type="text\/plain">([\s\S]+?)<\/script>/)[1];
  let out;
  const request=`self.onmessage({data:{type:'report',input:QW19.sample,params:{
    ...base,...QW19.sample,...QW19.sample.driver,driverDepth:187,angle:0,dist:1,fold:'qw',
    free:false,boards:[],stiffeners:[],horn:false,vent:false,slot:false,rib:false,
    brace:0,ratio:1,flare:'flat',w:910,h:460,d:665,x:260,y:230,volts:20,hp:20,lp:0,
    loss:.35,walls:[{z:239,gap:211},{z:479,gap:205}]}}});`;
  vm.runInNewContext(worker+'\n'+request,{self:{postMessage:x=>out=x}},
    {timeout:3500,contextCodeGeneration:{strings:false,wasm:false}});
  assert(out.result.ok);
  stats.trunkSHA256=hash(JSON.stringify(out));
  assert.equal(stats.trunkSHA256,'4bda7db5daff3f733d294de71295f4f6e49af3b8c2def5d49cf70439a5651101');
}
fs.writeFileSync(target,JSON.stringify({version,tests})+'\n',{flag:'wx'});
console.log(JSON.stringify(stats,null,2));
