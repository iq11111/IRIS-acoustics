// SPDX-License-Identifier: AGPL-3.0-only
// Only for trusted locally built IRIS. Node's vm is not a security sandbox.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const file=process.argv[2],target=process.argv[3];
const baseline=require('../../tests/chamber-acceptance.json');
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const fixture=fs.readFileSync(path.resolve(__dirname,'../../tests/physics.cjs'),'utf8');
const head=fixture.slice(fixture.indexOf('const scripts ='),fixture.indexOf('return vm.runInNewContext(['));
const run=fixture.slice(fixture.indexOf('return vm.runInNewContext(['),fixture.indexOf('const pr ='));
assert(head&&run.includes('const bandpass ='));
const html=fs.readFileSync(file,'utf8');
const {bp22Solve,bandpass}=vm.runInNewContext('function loadSolvers(){'+head+run+'\n;({bp22Solve,bandpass})',{html,vm,assert},{timeout:3000,contextCodeGeneration:{strings:false,wasm:false}});
const variants=[{}, {w:525,h:410,d:411,t:21,fill:'0',rs:.42,angle:-33,dist:2.7,le:0,hp:18,lp:112,volts:4.12,extra:-.08},
 {w:630,fill:'3',volts:0,angle:52,dist:3,speed:347,extra:.14},
 {w:570,h:430,d:393,rs:1.21,volts:13,fs:44,sd:328.12,fill:'2',qms:4.98,brace:.13,angle:28,extra:.034}];
function record(q){
 const r=bp22Solve(q),g=r.bp22,room=bp22Solve(q,[13.89,26.56781,39.6,70,123.6]);
 return {q,g:[r.fb,g.rear.fb,r.f3,g.fHi,g.peakHz,r.net,g.front.V,g.rear.V,r.portLitres],
   rows:r.rows.map(x=>[x.f,x.db,x.spl,x.z,x.exc,x.airF,x.airR,x.power,x.phase,x.gd,x.zPhase,x.splF,x.splR,x.phaseF,x.phaseR]),
   fields:room.rows.map(x=>[x.f,x.bpBase,x.spl,...x.force,...x.bpPorts.flatMap(y=>[y.dx,y.re,y.im])])};
}
const fmt={version:hash(html),tests:[]};
if(!process.argv[4]){
 assert.equal(fmt.version,baseline.htmlSHA256);
 for(const order of [4,6])for(const {extra=0,...change} of variants){
   const q=bandpass(order);q.bp22.extra=extra;Object.assign(q,change);fmt.tests.push(record(q));
 }
 fs.writeFileSync(target,JSON.stringify(fmt)+'\n',{flag:'wx'});
 console.log('Baseline',fmt.version,fmt.tests.length,'projects,',fmt.tests[0].rows.length,'bins/curve');
}else{
 const old=JSON.parse(fs.readFileSync(process.argv[4],'utf8'));
 assert.equal(old.version,baseline.htmlSHA256);assert.equal(old.tests.length,8);
 const summary={base:old.version,build:fmt.version,cases:0,noRear:0,oldSignedZero:0,checks:0,exact:0,maxima:{}};
 const tol=baseline.comparison.legacy;
 function compare(x,y,units,trace){
   assert.equal(x.length,y.length);
   for(const [j,v] of x.entries()){
     const u=y[j],unit=units[j]||'unitless';
     // Legacy BP4 ran atan2 on (±0, ±0) for a physically absent radiator.
     // Check absence, its old numerical artefact and its new null explicitly.
     if(j===14&&x[12]===null){
       assert.equal(x[6],0);assert.equal(y[6],0);assert.equal(y[12],null);
       assert(v===0||Math.abs(v)===180);assert.equal(u,null);
       summary.noRear++;
       if(v!==0)summary.oldSignedZero++;
       continue;
     }
     summary.checks++;
     if(v===u){summary.exact++;continue}
     assert(Number.isFinite(v)&&Number.isFinite(u),trace+' '+j+' null');
     const delta=unit==='phase_deg'?Math.abs((u-v)-360*Math.round((u-v)/360)):Math.abs(u-v);
     summary.maxima[unit]=Math.max(delta,summary.maxima[unit]||0);
     assert(delta<=(tol[unit]??1e-9)+tol.relative*Math.max(Math.abs(u),Math.abs(v)),trace+' '+unit+' '+j+' '+v+' vs '+u);
   }
 }
 for(const a of old.tests){
   const b=record(a.q);
   const index=summary.cases++;
   compare(a.g,b.g,['Hz','Hz','Hz','Hz','Hz','L','L','L','L'],index+' summary');
   assert.equal(a.rows.length,b.rows.length);
   assert.equal(a.fields.length,b.fields.length);
   a.rows.forEach((row,i)=>compare(row,b.rows[i],['Hz','dB','dB','ohm','mm','m_s','m_s','W','phase_deg','gd_ms','phase_deg','dB','dB','phase_deg','phase_deg'],index+' '+i));
   a.fields.forEach((row,i)=>compare(row,b.fields[i],['Hz','dB','dB'],index+' room '+i));
   fmt.tests.push(b);
 }
 fs.writeFileSync(target,JSON.stringify(fmt)+'\n');
 console.log(JSON.stringify(summary,null,2));
}
