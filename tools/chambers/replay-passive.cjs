// SPDX-License-Identifier: AGPL-3.0-only
// Trusted, local, single-file builds only. Freeze the v29 projection before changing the solver.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const rule=require('../../tests/passive-acceptance.json');
const oldTol=require('../../tests/chamber-acceptance.json').comparison.legacy;
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const [file,target,base]=process.argv.slice(2),html=fs.readFileSync(file,'utf8');
const fixture=fs.readFileSync(path.resolve(__dirname,'../../tests/physics.cjs'),'utf8');
const setup=fixture.slice(fixture.indexOf('const scripts ='),fixture.indexOf('const vent ='));
assert(setup.includes('const pr ='));
const {simulate,pr}=vm.runInNewContext('function loadSolvers(){'+setup+'\n;({simulate,pr})',
  {html,vm,assert},{timeout:3000,contextCodeGeneration:{strings:false,wasm:false}});
function* variants(){
  yield pr;
  for(const [i,face] of ['front','back','right','left','top','bottom'].entries()){
    const q={...pr,w:650,h:460,d:520,x:171,y:221,angle:[41,-12,23,-8,37,-48][i],
      rs:.37,dist:1.45,speed:345.4,hp:i%2?18:0,lp:i%3?110:0,fill:String(i%4),volts:i===3?0:4.3,
      brace:.7,pr25:{...pr.pr25,m:63.5,add:10.35*i,x:i===0?0:12,disp:.185,
        spots:[{face,u:i<2?450:313,v:212}]}};
    yield q;
  }
  yield {...pr,pr25:{...pr.pr25,n:2,spots:[{face:'right',u:200,v:180},{face:'left',u:200,v:180}]}};
}
const fields={f:'Hz',db:'dB',spl:'dB',z:'ohm',zPhase:'phase_deg',exc:'mm',prExc:'mm',phase:'phase_deg',gd:'gd_ms',power:'W',air:'m_s',wallPa:'Pa',xArg29:'rad'};
const maxima={},prev=base?JSON.parse(fs.readFileSync(base)):null;
const tests=[],result={version:hash(html),tests};
assert.equal(prev?.version??result.version,rule.htmlSHA256);
let checks=0,exact=0;
function compare(a,b,k){
  checks++;
  if(a===b){exact++;return}
  assert(Number.isFinite(a)&&Number.isFinite(b));
  const period=k==='phase_deg'?360:k==='rad'?2*Math.PI:0;
  const err=period?Math.abs((a-b)-period*Math.round((a-b)/period)):Math.abs(a-b);
  maxima[k]=Math.max(maxima[k]||0,err);
  assert(err<=(oldTol[k]??rule.comparison.atol[k])+oldTol.relative*Math.max(Math.abs(a),Math.abs(b)),k+' '+a+' versus '+b);
}
for(const q of variants()){
  const r=simulate(q),x={q,engine:r.pr25.engine??'before',fb:r.fb,f3:r.f3,net:r.net,path:r.pr25.paths[0],
    rows:r.rows.map(row=>Object.keys(fields).map(k=>row[k]))};
  const prevCase=prev?.tests[tests.length];tests.push(x);
  assert.equal(x.rows.length,513);
  if(!prev)continue;
  assert.equal(JSON.stringify(x.q),JSON.stringify(prevCase.q));
  assert.equal(x.engine,q.pr25.n===1?'chambers.pr/1':'legacy');
  for(const [k,u] of Object.entries({fb:'Hz',f3:'Hz',net:'L',path:'m'}))compare(x[k],prevCase[k],u);
  x.rows.forEach((row,j)=>Object.values(fields).forEach((u,i)=>compare(row[i],prevCase.rows[j][i],u)));
}
if(prev)assert.equal(tests.length,prev.tests.length);
fs.writeFileSync(target,JSON.stringify(result)+'\n',{flag:'wx'});
console.log(JSON.stringify({html:result.version,base:prev?.version,cases:tests.length,checks,exact,maxima},null,2));
