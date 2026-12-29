// SPDX-License-Identifier: AGPL-3.0-only
// Compare only trusted local builds of IRIS. No user-supplied script execution.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const rule=require('../../tests/taper-acceptance.json');
const eps=rule.comparison.legacy;
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const [file,target,base]=process.argv.slice(2),html=fs.readFileSync(file,'utf8');
const fixture=fs.readFileSync(path.resolve(__dirname,'../../tests/physics.cjs'),'utf8');
const setup=fixture.slice(fixture.indexOf('const scripts ='),fixture.indexOf('const runs ='));
assert(setup.includes('const q ='));
const {simulateLine,simulateHorn,Maze,q}=vm.runInNewContext('function loadSolvers(){'+setup+'\n;({simulateLine,simulateHorn,Maze,q})',
  {html,vm,assert},{timeout:4500,contextCodeGeneration:{strings:false,wasm:false}});
const cases=[],a=rule.exp.defect;
for(const profile of ['con','exp']){
  for(const d of [{},{s2:q.s1,vtc:0,rs:.48,hp:21,lp:211,angle:32},
      {s1:200,s2:800,len:78,angle:-37,vtc:3.2,le:0,dist:1.47,volts:10},
      {s1:92,s2:600,len:124,vtc:0,angle:40,volts:0},{s2:240.1,len:167,angle:1.5}]){
    cases.push({...q,horn:true,profile,...d});
  }
}
const fields=['f','db','spl','z','zPhase','phase','gd','xArg29','exc','power','air','acoustic','wallPa','throatAir','uArg29'];
const old=base?JSON.parse(fs.readFileSync(base)):null,version=hash(html);
assert.equal(old?.version??version,rule.htmlSHA256);
const stats={base:old?.version,version,cases:cases.length,checks:0,exact:0,maxima:{},routes:[]};
const tests=[];
function compare(a,b,k){
  stats.checks++;
  if(a===b){stats.exact++;return}
  assert(Number.isFinite(a)&&Number.isFinite(b),k+' '+a+' vs '+b);
  const degree=k==='phase'||k==='zPhase',rad=k==='xArg29'||k==='uArg29';
  const period=degree?360:rad?2*Math.PI:0;
  const err=period?Math.abs((a-b)-period*Math.round((a-b)/period)):Math.abs(a-b);
  stats.maxima[k]=Math.max(stats.maxima[k]||0,err);
  const tolerance=degree?eps.degree:rad?eps.xArg29:k==='gd'?eps.ms:['db','spl','refSpl'].includes(k)?eps.dB:eps.absolute;
  assert(err<=tolerance+eps.relative*Math.max(Math.abs(a),Math.abs(b)),k+' '+a+' vs '+b);
}
for(const [i,p] of cases.entries()){
  const r=simulateHorn(p),last=old?.tests[i];
  const t={p,rows:r.rows.map(a=>fields.map(k=>k==='uArg29'?a.uArg29[0]:a[k]))};
  for(const k of ['net','gross','fc','f3','qtc','qts','mms','cms','bl','limitHz','rDriver','refSpl',
     'hornLitres','compression','hornCutoff','throatDiam','mouthDiam','frontMass'])t[k]=r[k];
  stats.routes.push(r.taper?.engine??'legacy');
  assert.equal(t.rows.length,513);
  tests.push(t);
  if(!old)continue;
  assert.equal(r.taper?.engine,'horn.front/1');
  assert.equal(JSON.stringify(p),JSON.stringify(last.p));
  for(const k of Object.keys(t).filter(k=>!['p','rows'].includes(k)))compare(t[k],last[k],k);
  t.rows.forEach((row,i)=>row.forEach((v,j)=>compare(v,last.rows[i][j],fields[j])));
}
const bug=simulateHorn({...q,horn:true,profile:'exp',len:a.L_cm,s1:a.s1_cm2,s2:a.s2_cm2}).hornLitres;
assert(Math.abs(bug-(old?a.correct_l:a.old_l))<rule.exp.volumeAtol_l);
if(old)assert(Math.abs(old.bug-a.old_l)<rule.exp.volumeAtol_l);
stats.floatingLimit_l=bug;
fs.writeFileSync(target,JSON.stringify({version,tests,bug})+'\n',{flag:'wx'});
console.log(JSON.stringify(stats,null,2));
