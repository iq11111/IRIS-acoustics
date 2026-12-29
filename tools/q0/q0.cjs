// SPDX-License-Identifier: AGPL-3.0-only
// Five fixed inputs. Uses the original CLI for the local control, never calls the PC runner.
'use strict';
const fs=require('node:fs'), path=require('node:path'), cp=require('node:child_process');
const J=require('./jobs.cjs'), {check,revision,pin,hash,digest}=J;
const root=path.join(__dirname,'source');
const bytes=f=>fs.readFileSync(path.join(__dirname,f));
const read=f=>JSON.parse(bytes(f));
const targetBytes=bytes('targets.json');
check(hash(targetBytes)==='f55e62fb94d2563f5aafaa7955b9bf7e6f5a538c663608d626d3ebac36bb7572','Changed targets');
const T=JSON.parse(targetBytes);
const sourceTree='367e56935bc1765a7d2c839259b1af46a386a1a10da2d28a2cf847ff3db49c71';
const geometry='a286f3dac6a0d27ea8855e2a6765a900d85f89a1349aacc64527f0fd680f5c59';
const html='c04634edbed195aaeaa5d679afc9a2f032ea8daefa8bed6882c8fb0ec509ddc4';
function header(d,schema){
  check(d?.schema===schema,'schema: '+schema);
  check(d.revision===revision,'revision');
  check(d.sourceSHA256===pin,'sourceSHA256');
}
function batch(name,d){
  check(Object.hasOwn(T.packs,name),'Unknown batch');
  header(d,'iris.compute.jobs/1');
  const goals=T.packs[name];
  check(Array.isArray(d.jobs)&&d.jobs.length===goals.length,'job count');
  const seen=new Set();
  d.jobs.forEach(({id,input},i)=>{
    check(id&&!seen.has(id),'Duplicate id');
    seen.add(id);
    check(id===goals[i].id,'job order');
    check(['iris.sealed.si/1','iris.vented.si/1','iris.ema.si/1'].includes(input?.schema)||
      input?.format==='iris.modular-project','Unsupported input. Editor v29 requires an explicit adapter');
    check(digest(input)===goals[i].inputSHA256,id+' inputSHA256');
  });
}
function preflight(){
  header(T,'iris.q0.targets/1');
  check(Number(process.versions.node.split('.')[0])===24,'Use Node.js v24');
  const manifest=read('source-manifest.json');
  header(manifest,'iris.q0.source/1');
  const files=J.files(__dirname,'source').map(k=>k.slice(7)).sort();
  const artifact='dist/IRIS-29.2.html';
  check(files.length===460&&files.includes(artifact),'Expected 459 files and 1 panel fixture');
  const parts=[];
  for(const k of files){
    const h=hash(bytes('source/'+k));
    check(h===manifest.files[k],'file mismatch: '+k);
    if(k===artifact) check(h===html,'panel worker fixture');
    else parts.push(k+'\0'+h+'\n');
  }
  check(Object.keys(manifest.files).length===files.length&&hash(parts.join(''))===sourceTree,'Git source tree');
  check(J.fingerprint(root)===pin,'sourceSHA256 mismatch');
  check(J.fingerprint(root,['src/geometry'])===geometry,'geometry mismatch');
  check(digest(read('source/tests/ema-acceptance.json').comparison.SI)===digest(T.units),'SI tolerance change');
  const expected=J.fixtures(root), packs={};
  for(const [name,j] of Object.entries(expected)){
    const file='jobs/'+name+'.json';
    batch(name,packs[name]=read(file));
    check(bytes(file).equals(Buffer.from(JSON.stringify(j,null,2)+'\n')),file+' bytes');
  }
  return packs;
}
function same(a,b,k,where,totals){
  const unit=Object.keys(T.units).sort((x,y)=>y.length-x.length).find(u=>k.endsWith('_'+u));
  const complex=unit&&Array.isArray(b);
  if(complex||typeof b==='number'){
    const ok=x=>complex?Array.isArray(x)&&x.length===2&&x.every(Number.isFinite):Number.isFinite(x);
    check(ok(a)&&ok(b)&&unit,'bad quantity '+where);
    const [atol,rtol]=T.units[unit];
    const mag=x=>complex?Math.hypot(...x):Math.abs(x);
    const d=complex?Math.hypot(a[0]-b[0],a[1]-b[1]):a-b;
    const delta=unit==='rad'?Math.abs(Math.atan2(Math.sin(d),Math.cos(d))):Math.abs(d);
    const limit=atol+rtol*Math.max(mag(a),mag(b));
    check(Number.isFinite(delta)&&Number.isFinite(limit)&&delta<=limit,'outside tolerance '+where+' ('+delta+' > '+limit+')');
    totals.quantities++;
    totals.maxFraction=Math.max(totals.maxFraction,delta/limit);
  }else if(Array.isArray(b)){
    check(Array.isArray(a)&&a.length===b.length,'length '+where);
    b.forEach((v,i)=>same(a[i],v,String(i),where+'['+i+']',totals));
  }else if(b&&typeof b==='object'){
    check(a&&typeof a==='object'&&!Array.isArray(a),'object '+where);
    for(const key of Object.keys(b)) same(a[key],b[key],key,where+'.'+key,totals);
  }else check(a===b,'value '+where);
}
const sortedDigest=o=>hash(JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(s=>[s,v[s]])):v));
function hashOf(value,sha,where){
  if(sha===digest(value)) return 'JSON';
  check(sha===sortedDigest(value),'hash mismatch '+where);
  return 'sorted JSON';
}
function compare(name,pack,report,localControl=false){
  batch(name,pack);
  header(report,localControl?'iris.q0.reference/1':'iris.compute.report/1');
  check(!report.error&&report.status!=='error','report error');
  check(report.results==null||report.jobs==null,'ambiguous result list');
  const rows=report.results??report.jobs;
  check(Array.isArray(rows)&&rows.length===pack.jobs.length,'results count');
  const totals={quantities:0,maxFraction:0,frequencies:0};
  const jobs=T.packs[name].map((goal,i)=>{
    const item=rows[i], {id,status}=goal;
    check(item?.id===id,'result order '+id);
    check(item.status===status,id+' expected '+status+', got '+item.status);
    const input=pack.jobs[i].input;
    const inputHash=hashOf(input,item.inputSHA256,id+' inputSHA256');
    const raw=item.output??item.result;
    if(status==='blocked'){
      const blockedReview=raw?.ok===false&&raw.result===null&&Array.isArray(raw.executed)&&!raw.executed.length;
      check(!(item.output!=null&&item.result!=null)&&!item.rows&&!item.curves&&!raw?.rows&&!raw?.curves&&
        !item.executed?.length&&(raw==null||blockedReview),id+' unexpected result');
      const issues=[item.issues,item.diagnostics,raw?.issues].filter(Array.isArray).flat();
      const detail=[item.reason,item.error?.message,item.message,typeof item.error==='string'?item.error:null];
      check(issues.some(x=>x?.id==='box.vented'&&x.code===goal.reason&&x.blocks!==false)||
        detail.some(x=>typeof x==='string'&&x.includes('box.vented')&&x.includes(goal.reason)),id+' expected '+goal.reason);
      if(raw!=null||item.outputSHA256!=null)hashOf(raw??null,item.outputSHA256,id+' blocked outputSHA256');
      return {id,status,inputHash,reason:goal.reason};
    }
    check(raw&&typeof raw==='object'&&!item.error,id+' missing full result');
    check(item.output==null||item.result==null,id+' ambiguous output');
    const outputHash=hashOf(raw,item.outputSHA256,id+' outputSHA256');
    check(raw.ok!==false&&!raw.issues?.some(x=>x.blocks),id+' blocked output marked pass');
    const d=raw.result??raw;
    same(d,goal.output,'',id,totals);
    totals.frequencies+=d.rows.length;
    return {id,status,inputHash,outputHash,outputSHA256:item.outputSHA256,net_m3:d.volume.net_m3,...d.alignment};
  });
  return {name,jobs,...totals};
}
function local(pack){
  // Internal normalization only. This is a sequential reference, not IRIS Compute.
  return {...pack,schema:'iris.q0.reference/1',jobs:pack.jobs.map(({id,input})=>{
    const r=cp.spawnSync(process.execPath,['examples/solve.cjs','-'],{cwd:root,encoding:'utf8',
      input:JSON.stringify(input),timeout:30000,maxBuffer:8388608,windowsHide:true});
    if(r.error)throw r.error;
    const base={id,inputSHA256:digest(input)};
    if(r.status===1){
      const error=JSON.parse(r.stderr);
      check(error.code==='PROJECT_BLOCKED'&&!r.stdout&&error.message==='box.vented VERSION_MISMATCH',id+' CLI failure');
      return {...base,status:'blocked',error};
    }
    check(r.status===0&&!r.stderr,id+' CLI exit '+r.status);
    const output=JSON.parse(r.stdout);
    return {...base,status:'pass',output,outputSHA256:digest(output)};
  })};
}
function main(mode,name,file,...extra){
  check(!extra.length&&((['verify','accept'].includes(mode)&&!name)||
    (mode==='compare'&&file&&Object.hasOwn(T.packs,name))),'node q0.cjs verify | accept | compare si|modules report.json');
  const packs=preflight();
  const checks=mode==='accept'?Object.entries(packs).map(([k,p])=>compare(k,p,local(p),true)):
    mode==='compare'?[compare(name,packs[name],JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')))]:[];
  console.log(JSON.stringify({schema:'iris.q0.acceptance/1',revision,sourceSHA256:pin,mode,
    node:process.version,checks,ok:true},null,2));
}
module.exports={compare,batch,preflight,sortedDigest};
if(require.main===module)try { main(...process.argv.slice(2)); }
catch(e){console.error('Q0 FAIL: '+e.message);process.exitCode=1;}
