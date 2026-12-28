// SPDX-License-Identifier: AGPL-3.0-only
// node --test tests/cutoff.cjs. Absolute tolerances are in Hz.
// Ideal transfer functions below do not call any IRIS load / radiation helpers.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const t=require('../src/core/transducer.cjs'),vented=require('../src/core/vented.cjs'),sealed=require('../src/core/sealed.cjs');
const target=-10*Math.log10(2);
const fixture=()=>{
  const v=structuredClone(require('../examples/vented.json'));
  v.geometry.outer_m=[.75,.56,.56];
  Object.assign(v.driver,{fs_Hz:52,qes:.30,le_H:.00045});
  Object.assign(v.port,{x_m:.42,bore_m:.10,length_m:.25});
  v.frequencies_Hz=t.grid513();
  return v;
};
const clipped=()=>{
  const v=fixture();
  Object.assign(v.driver,{fs_Hz:14,qes:.33,vas_m3:.03});
  Object.assign(v.port,{bore_m:.05,length_m:.28});
  return v;
};
const extended=()=>Array.from({length:769},(_,i)=>10**(i/256));
function near(x,y,tol){
  assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=tol,[x,y,tol].join(' / '));
}
function mock(grid,db){
  const rows=[],angles=[];
  const hz=t.sweep(grid,(f,i)=>{
    const v=db(f);
    if(i==null)return v;
    rows.push({f,db:v});angles.push(0);
  },rows,angles);
  return hz;
}
const note=(r,code)=>r.diagnostics.some(w=>w.code===code);
test('the first rising crossing is on a log-frequency, linear dB axis',()=>{
  near(mock([10,20,50,100],f=>target+Math.log2(f/17)),17,1e-12);
  near(mock([10,20,40,80],f=>target+({10:-1,20:1,40:-1,80:1})[f]),Math.sqrt(200),1e-12);
  near(mock([10,20,40],f=>target+Math.log2(f/20)),20,1e-12);
  near(mock([10,20],f=>target+Math.log2(f/20)),20,1e-12);
  for(const f of [()=>target-1,()=>target+1,()=>target])assert.equal(mock([10,20,30],f),null);
  assert.equal(mock([10],()=>target-2),null);
});
test('a left-censored response must not report a later band as the low cutoff',()=>{
  for(const initial of [target, -1,3]){
    assert.equal(mock([10,20,40],f=>f===10?initial:f===20?-6:0),null);
  }
  // The same rule applies when a narrow local peak would otherwise trigger refinement.
  assert.equal(mock([10,20,30,40,50],f=>f===10?0:target+.02-((f-32)/9)**2),null);
});
test('the verified shallow resonance search is retained',()=>{
  near(mock([20,30,40,50],f=>target+.02-((f-32)/9)**2),32-9*Math.sqrt(.02),2e-6);
  assert.equal(mock([20,30,40,50],f=>target-.001-((f-32)/9)**2),null);
});
test('physical vented fixture at both frequency bounds, 2nd crossing and no crossing',()=>{
  const q=clipped(),r=vented.solve(q);
  assert.ok(r.rows[0].relative_dB>target&&r.rows.some(z=>z.relative_dB<target));
  assert.equal(r.alignment.f3_Hz,null);
  assert.ok(note(r,'F3_OPEN_LOW'));
  const w=vented.solve({...q,frequencies_Hz:extended()});
  assert.ok(w.alignment.f3_Hz>5&&w.alignment.f3_Hz<10);
  assert.ok(note(w,'F3_SPLIT'));
  const all=w.rows.slice(-513);
  for(let i=0;i<r.rows.length;i++)near(all[i].relative_dB,r.rows[i].relative_dB,1e-10);
  const x=fixture();
  const high=vented.solve({...x,frequencies_Hz:[10,20,40,80,120]});
  assert.equal(high.alignment.f3_Hz,null);assert.ok(note(high,'F3_NOT_REACHED'));
  const filtered=vented.solve({...x,source:{...x.source,lp_Hz:90}});
  assert.equal(filtered.alignment.f3_Hz,null);assert.ok(note(filtered,'F3_NOT_REACHED'));
  const hf=vented.solve({...x,source:{...x.source,hp_Hz:310}});
  assert.ok(hf.alignment.f3_Hz>hf.applicability.max_Hz);
  assert.ok(note(hf,'F3_OUTSIDE_MODEL'));
  assert.equal(vented.solve({...x,frequencies_Hz:[154]}).alignment.f3_Hz,null);
});
test('a large real-geometry FI can have Fb near 19 Hz and a shelf F3 near 153 Hz',()=>{
  const x=fixture(),a=vented.solve(x);
  const V=.714*.524*.524-.0025-Math.PI*.053**2*.232;
  const fb=343/(2*Math.PI)*Math.sqrt(Math.PI*.05**2/(V*(.25+.0732)));
  near(a.volume.net_m3,V,2e-15);near(a.alignment.fb_Hz,fb,2e-12);
  // Independent electromechanical + Rayleigh integration, 0.01 Hz including grid interpolation.
  near(a.alignment.f3_Hz,153.0,.01);
  const z=vented.solve({...x,source:{...x.source,voltage_Vrms:0}});
  assert.ok(z.rows.every(a=>a.spl_dB===null));
  assert.equal(z.alignment.f3_Hz,a.alignment.f3_Hz);
  const b=vented.solve({...x,source:{...x.source,voltage_Vrms:2}});
  near(b.rows[100].spl_dB-a.rows[100].spl_dB,20*Math.log10(2),1e-10);
  assert.equal(b.alignment.f3_Hz,a.alignment.f3_Hz);
});
// The ideal closed form is |H|^2 = x^4 / [(1-x^2)^2 + (x/Qtc)^2], x=f/Fc.
test('sealed roots use the asymptotic shelf even with a resonant peak',()=>{
  for(const qes of [.30,.49,.82,1.38,2.8]){
    const x=fixture();delete x.port;
    x.schema='iris.sealed.si/1';x.geometry.kind='rectangular-sealed';
    x.driver.le_H=0;x.driver.qes=qes;
    x.losses.ql=x.losses.qa=null;x.listener.distance_m=1000;
    const ratio=Math.sqrt(1+.0582/(.714*.524*.524-.0025));
    const Q=ratio/(1/qes+1/5);
    const u=1/(Q*Q)-2;
    const expected=52*ratio*Math.sqrt((u+Math.sqrt(u*u+4))/2);
    const r=sealed.solve(x);
    near(r.alignment.f3_Hz,expected,.01);
    if(qes>2)assert.ok(Math.max(...r.rows.map(a=>a.relative_dB))>4);
  }
});
// Independently eliminate the three branches in the ideal point-source limit.
// x = f/Fs, b = Fb/Fs. Ql shunts compliance. Sum leak and port radiation.
// No Le, absorption or duct resistance. Find the zero of |den|^2 - 2 x^4.
function ideal(V,Fb){
  const b=Fb/52,g=b/7,r=1/.3+1/5;
  function residual(f){
    const x=f/52,y=x-b*b/x,z=x-1/x;
    return (58.2/V+g*r-y*z)**2+(g*z+r*y)**2-2*x**4;
  }
  let a=5,c=230;
  assert.ok(residual(a)>0&&residual(c)<0);
  for(let i=0;i<60;i++){
    const f=(a+c)/2;
    if(residual(f)>0)a=f;else c=f;
  }
  return (a+c)/2;
}
test('two independent ideal vented roots at the same net volume, Ql and tuning',()=>{
  for(const [litres,fb,d,w,h] of [[191.5,19.446,.10,.75,.56],[45,35,.07,.49,.36]]){
    const v=fixture(),V=litres/1000;
    const L=(343/(2*Math.PI*fb))**2*Math.PI*(d/2)**2/V-.732*d;
    const depth=.036+(V+.0025+Math.PI*(d/2+.003)**2*(L-.018))/((w-.036)*(h-.036));
    v.geometry.outer_m=[w,h,depth];v.port.bore_m=d;v.port.length_m=L;
    v.driver.le_H=0;v.losses.qa=null;
    // Distance large compared with the baffle to suppress differential paths.
    v.listener.distance_m=1000;
    const r=vented.solve(v);
    near(r.volume.net_m3,V,1e-14);near(r.alignment.fb_Hz,fb,1e-10);
    near(r.alignment.f3_Hz,ideal(litres,fb),.01);
  }
});
