// SPDX-License-Identifier: AGPL-3.0-only
// Small fixtures model the documented fields. No worker, solver or native report is invoked.
'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {compare,sortedDigest}=require('./q0.cjs'),J=require('./jobs.cjs'),T=require('./targets.json');
const root=fs.existsSync(path.join(__dirname,'source'))?path.join(__dirname,'source'):path.join(__dirname,'../..');
const batches=J.fixtures(root);
function fixture(name){
  const {jobs,...header}=batches[name];
  return {...header,schema:'iris.compute.report/1',results:T.packs[name].map(({id,status,inputSHA256,output,reason})=>
    output?{id,status,inputSHA256,output:structuredClone(output),outputSHA256:J.digest(output)}:
      {id,status,inputSHA256,issues:[{id:'box.vented',code:reason,blocks:true}]})};
}
let negative=0;
function reject(edit,pattern,name='si'){
  const p=structuredClone(batches[name]), r=fixture(name);
  edit(p,r);
  A.throws(()=>compare(name,p,r),pattern);
  negative++;
}
function change(edit){
  return (p,r)=>{const a=r.results[0];edit(a.output);a.outputSHA256=J.digest(a.output);};
}
for(const [name,p] of Object.entries(batches)){
  const r=fixture(name),s=compare(name,p,r);
  A.equal(s.maxFraction,0);
  A.equal(s.frequencies,name==='si'?53:17);
  A.deepEqual(s.jobs.map(j=>j.id),p.jobs.map(j=>j.id));
  const item=r.results[0];
  item.inputSHA256=sortedDigest(p.jobs[0].input);
  item.outputSHA256=sortedDigest(item.output);
  compare(name,p,r);
  console.log('synthetic',name,s.frequencies,s.quantities);
}
reject(p=>p.schema='bad',/schema/);
reject(p=>p.jobs[1].id=p.jobs[0].id,/Duplicate/);
reject(p=>p.jobs.reverse(),/job order/);
reject(p=>p.jobs[0].input={params:{},version:29},/explicit adapter/);
reject(p=>p.jobs[1].input.port.length_m=.223,/inputSHA256/);
reject((p,r)=>r.schema='bad',/schema/);
reject((p,r)=>r.revision='HEAD',/revision/);
reject((p,r)=>r.sourceSHA256='0'.repeat(64),/sourceSHA256/);
reject((p,r)=>r.results.pop(),/count/);
reject((p,r)=>r.error='worker failed',/report error/);
reject((p,r)=>r.jobs=[],/ambiguous result list/);
reject((p,r)=>r.results.reverse(),/order/);
reject((p,r)=>r.results[0].inputSHA256='bad',/inputSHA256/);
reject((p,r)=>r.results[0].outputSHA256='bad',/outputSHA256/);
reject((p,r)=>r.results[0].status='error',/expected pass/);
reject((p,r)=>r.results[1].status='error',/expected blocked/,'modules');
reject((p,r)=>r.results[1].output={rows:[]},/unexpected result/,'modules');
reject((p,r)=>r.results[1].issues=[],/expected VERSION/,'modules');
reject((p,r)=>r.results[1].issues[0].id='another',/expected VERSION/,'modules');
reject((p,r)=>r.results[1].executed=['box.vented'],/unexpected result/,'modules');
const blocked=fixture('modules'), b=blocked.results[1];
b.output={ok:false,result:null,issues:b.issues,executed:[]};
delete b.issues;
b.outputSHA256=J.digest(b.output);
compare('modules',batches.modules,blocked);
reject(change(d=>d.rows.pop()),/length/);
reject(change(d=>d.rows[0].impedance_ohm[1]=null),/bad quantity/);
reject(change(d=>d.alignment.fc_Hz+=.001),/outside tolerance/);
reject(change(d=>d.duct.clearance_m+=.001),/outside tolerance/,'modules');
reject((p,r)=>{let a=r.results[2];a.output.rows[2].heads[2].voltage_V[1]+=.001;
  a.outputSHA256=J.digest(a.output);},/heads\[2\].voltage/);
const r=fixture('si');
change(d=>{d.rows[0].pressurePhase_rad+=2*Math.PI;d.rows[1].impedance_ohm[1]+=1e-12;})(null,r);
const q=compare('si',batches.si,r);
A.ok(q.maxFraction>0&&q.maxFraction<1);
console.log('expected rejections:',negative,'; wrapped angle and in-tolerance perturbation OK');
