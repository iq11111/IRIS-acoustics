// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Optional offline host. Runs the committed JS modules, never project-supplied code.
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {performance}=require('node:perf_hooks');
const {digest}=require('../q0/jobs.cjs');
const assert=require('node:assert/strict');
function solve(input){
  if(input.schema==='iris.taper.si/1'){
    try{return require('../../src/core/taper.cjs').solve(input)}
    catch(e){
      if(['TOPOLOGY','EXCITATION','UNSUPPORTED_PROFILE','CLOSED_END','TERMINATION','LOSS_LAW',
        'NO_EXTENSION','HORN_FEED','HORN_CONTRACTION'].includes(e.code))
        throw Object.assign(Error('taper '+e.code),{code:'PROJECT_BLOCKED',path:e.path});
      throw e;
    }
  }
  if(input.schema==='iris.waveguide.si/1'){
    try{return require('../../src/core/waveguide.cjs').solve(input)}
    catch(e){
      // Unsupported choices are explicit blocks. Invalid dimensions,
      // numerical failures or missing data remain errors.
      if(['TOPOLOGY','UNSUPPORTED_SECTION','CLOSED_END','TERMINATION','LOSS_LAW','EXCITATION'].includes(e.code))
        throw Object.assign(Error('waveguide '+e.code),{code:'PROJECT_BLOCKED',path:e.path});
      throw e;
    }
  }
  if(input.schema==='iris.chambers.si/1')return require('../../src/core/chambers.cjs').solve(input);
  const ema=require('../../src/modules/box-ema.cjs');
  if(input.schema==='iris.ema.si/1')return ema.setup().solve(input);
  const sealed=require('../../src/core/sealed.cjs'),vented=require('../../src/core/vented.cjs');
  if(input.schema===sealed.schema)return sealed.solve(input);
  if(input.schema===vented.schema)return vented.solve(input);
  const api=require('../../src/modules/registry.cjs');
  if(input.format!==api.format)throw Error('Unsupported input. Convert v29 explicitly.');
  const kit=require('../../src/modules/kit.cjs');
  const {registry}=kit.setup([kit.rect(),require('../../src/modules/box-sealed.cjs').builtIn(),
    require('../../src/modules/box-vented.cjs').builtIn(),ema.builtIn(),require('../../src/modules/axial.cjs').builtIn()]);
  const {doc}=registry.open(JSON.stringify(input));
  const {ok,issues,result,extras,executed}=registry.run(doc);
  if(!ok)throw Object.assign(Error(issues.map(i=>i.id+' '+i.code).join(', ')),{code:'PROJECT_BLOCKED'});
  return {api:api.api,issues,executed,result,extras};
}
function one({id,input}){
  const inputSHA256=digest(input);
  try{
    const result=solve(input);
    const body=result.result??result,taper=body.schema==='iris.taper.result/1',wave=taper||body.schema==='iris.waveguide.result/1';
    return {id,ok:true,status:'pass',inputSHA256,outputSHA256:digest(result),
      schema:body.schema,points:body.rows.length,heads:wave?(input.driver?1:0):body.network?.heads?.length??1,
      net_m3:taper?(body.chambers?.rear.net_m3??null):wave?(body.geometry.cabinet?.net_m3??null):body.volume.net_m3,fb_Hz:body.alignment?.fb_Hz,fc_Hz:body.alignment?.fc_Hz,result};
  }catch(e){
    return {id,ok:false,inputSHA256,status:e.code==='PROJECT_BLOCKED'?'blocked':'error',
      code:e.code||e.name,field:e.path||null,message:e.message};
  }
}
if(!isMainThread&&workerData?.stage==='duct-3c'){
  parentPort.on('message',m=>parentPort.postMessage({index:m.index,item:one(m.job)}));
}
async function run(pack,count){
  assert.equal(pack.schema,'iris.compute.jobs/1');
  assert(Number.isInteger(count)&&count>=1&&count<=8,'Use 1 to 8 workers');
  assert(pack.jobs.length>0);
  const start=performance.now(),jobs=pack.jobs,results=new Array(jobs.length);
  const n=Math.min(count,jobs.length),pool=[];
  let next=0;
  function launch(){
    return new Promise((resolve,reject)=>{
      const w=new Worker(__filename,{workerData:{stage:'duct-3c'}});
      pool.push(w);
      let inFlight=-1,done=false;
      const send=()=>{
        if(next===jobs.length){done=true;resolve();return}
        inFlight=next++;
        w.postMessage({index:inFlight,job:jobs[inFlight]});
      };
      w.once('error',reject);
      w.once('exit',()=>{if(!done)reject(Error('Worker stopped before completing its job'))});
      w.on('message',({index,item})=>{
        if(index!==inFlight||results[index]||item.id!==jobs[index].id){reject(Error('Order mismatch'));return}
        results[index]=item;send();
      });
      send();
    });
  }
  try{await Promise.all(Array.from({length:n},launch))}
  finally{await Promise.all(pool.map(w=>w.terminate()))}
  const submitted=results.length,passed=results.filter(r=>r.status==='pass').length;
  const blocked=results.filter(r=>r.status==='blocked').length;
  return {schema:'iris.compute.report/1',producer:jobs.some(j=>j.input.schema==='iris.taper.si/1')?
      'IRIS 3E-2 taper':jobs.some(j=>j.input.schema==='iris.waveguide.si/1')?
      'IRIS 3E waveguide':jobs.some(j=>j.input.schema==='iris.chambers.si/1')?'IRIS 3D chambers':'IRIS 3C offline companion',
    revision:pack.revision,sourceSHA256:pack.sourceSHA256,jobSHA256:digest(jobs),
    node:process.version,workers:n,elapsed_ms:performance.now()-start,projects:submitted,
    passed,blocked,failed:submitted-passed,errors:submitted-passed-blocked,
    frequencyPoints:results.reduce((s,r)=>s+(r.points||0),0),results};
}
module.exports={run};
