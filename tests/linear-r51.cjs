// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict'),{test}=require('node:test');
const W=require('../src/core/waveguide.cjs'),P=require('../src/core/project-basis.cjs');
const O=require('./taper-oracle.cjs'),C=require('./wave-oracle.cjs');
const S=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/ui/linear-study-r51.inc.js'),'utf8')+
  '\nLinearStudy51',{WaveguideSI:W,ProjectBasisSI:P});
const q=require('./rogozhin-fixture.cjs').source({diam:130,cut:110,sd:65,vas:9,fs:60,w:620,h:350,d:600,x:240,y:175});
const drive=S.drive(q),v={L:1715,x:570,D:100,A:100,B:300};
const near=(a,b,e=1e-10)=>assert(Math.abs(a-b)<=e,[a,b,e].join(' '));
function geometry(s,v,c){
 const {L,x,D,A,B}=v,i=c.input,{geometry:g}=c.result;
 near(g.length_m,L/1000);near(g.airOnAxis_m3,L*(A+B)/2e7);
 near(g.tap_m,x/1000);near(g.mouth_m[0],L/1000);near(g.mouth_m[2],D/2000);
 near(g.outward[0],1);near(g.sourceOnAxis_m[0],x/1000);
 near(i.driver.normal[2],-1);near(i.driver.centre_m[0],x/1000);near(i.driver.centre_m[2],0);
 assert(i.listener.position_m[0]>g.mouth_m[0]&&i.listener.position_m[2]<0);
 assert.equal(i.closed,'rigid');assert.equal(i.end.kind,'baffled-disk');
 const n=g.segments.length-1;
 // Recover sample positions from the cell interfaces and check the
 // area at every station, including the exact crossing of the physical tap.
 let u=0,atTap=false,start=0;
 for(const [j,a] of g.segments.entries()){
   near(a.area_m2*1e4,A+(B-A)*u/L,1e-8);
   if(Math.abs(u-x)<1e-7)atTap=true;
   start+=a.length_m*1000;
   if(j<n)u=2*start-u
 }
 if(n){assert(atTap);near(u,L,1e-7)}
 const slope=50*(B-A)/(D*L);
 near(g.cutoff_Hz,s.air.c_m_s*500/Math.max(D,100*A/D,100*B/D));
 assert((50*A/D+slope*x)/Math.hypot(1,slope)>=s.diam_mm/2+5);
}
test('equal volumes, exact physical ends, constant channel equals one WaveguideSI span',()=>{
 for(const [A,B] of [[100,300],[300,100],[200,200]]){
   const a={...v,A,B},c=S.compare(drive,a);
   near(c.profile.volume_L,34.3);near(c.profile.F,50);near(c.profile.grid[60],150);
   geometry(drive,a,c.linear);
   if(A===B){
     assert.deepEqual(c.linear,c.uniform);
     const dense=W.solve(S.input(drive,a,384));
     for(const [j,row] of dense.rows.entries()){
       const t=c.linear.result.rows[j].response;
       near(C.abs(C.sub(row.response.field.sum_Pa,t.field.sum_Pa)),0);
       near(C.abs(C.sub(row.response.electrical.impedance_ohm,t.electrical.impedance_ohm)),0);
     }
   }
 }
});
test('no horn substitution, invalid aperture, slope, source fit and band blocked',()=>{
 for(const p of [{horn:true},{fold:'horn'},{isobaric:'pair'},{twin21:true},{foam20:true}])
   assert.throws(()=>S.drive({...q,...p}),{reason:'scope'});
 for(const [p,reason] of [[{A:0},'area'],[{B:-1},'area'],[{A:99},'area'],[{D:0},'size'],
   [{A:100,B:300,D:80,L:1200,x:12},'seat'],[{x:1715},'seat'],[{x:0},'seat'],[{x:70},'seat'],
   [{D:100,A:200,B:550,L:1200},'size'],[{A:500,B:550,L:1200},'band'],[{x:NaN},'invalid']])
   assert.throws(()=>S.model(drive,{...v,...p}),{reason});
});


// Retain the accepted independent RK4 + Richardson pressure/flow method,
// piston quadrature and ten-equation circuit. Supply only the continuous
// area law, never a sample of the production cell mesh.
function reference(s,v,i){
 const {L,x,D,A,B}=v;
 const z=D/2000,l=L/1000;
 const raw={...i,geometry:{origin_m:[0,0,z],mouth_m:[l,0,z],tap_m:x/1000,
   inlet_m2:A/10000,outlet_m2:B/10000},stations_m:[]};
 const m=O.model(raw);
 m.area=u=>(A+(B-A)*u/l)/10000;
 m.volume=l*(A+B)/20000;
 const refs=i.frequencies_Hz.map(f=>O.full(raw,m,f,false));
 return refs
}
function error(c,refs){
 const max={};
 const track=(k,v)=>{assert(Number.isFinite(v));max[k]=Math.max(max[k]||0,Math.abs(v))};
 const rel=(k,a,b)=>track(k,C.abs(C.sub(a,b))/Math.max(1e-10,C.abs(b)));
 for(const [j,r] of c.result.rows.entries()){
   const t=r.response,o=refs[j],f=r.frequency_Hz;
   near(o.f,f);
   rel('p',t.field.sum_Pa,o.field);
   rel('front',t.field.front_Pa,o.direct);rel('mouth',t.field.mouth_Pa,o.outlet);
   rel('z',t.electrical.impedance_ohm,o.ze);
   rel('cone',t.cone.velocity_m_s,o.v);
   rel('flow',t.mouth.flow_m3_s,o.um);
   track('dB',t.field.spl_dB-20*Math.log10(C.abs(o.field)/2e-5));
   track('mm',1000*(t.cone.displacementPeak_m-Math.SQRT2*C.abs(o.v)/(2*Math.PI*f)));
   const phase=t.field.pressurePhase_rad-Math.atan2(o.field[1],o.field[0]);
   track('deg',Math.atan2(Math.sin(phase),Math.cos(phase))*180/Math.PI)
 }
 return max
}
function verify(s,v,doc){
 const m=doc.linear;
 geometry(s,v,m);
 const expected=S.input(s,v,384);
 assert.deepEqual(m.input,structuredClone(expected));
 const refs=reference(s,v,m.input);
 const mesh=[96,192].map(n=>({result:W.solve(S.input(s,v,n))})).concat(m);
 const errors=mesh.map(c=>error(c,refs));
 console.log('S0/S1',v.A,v.B,'peak errors w.r.t. smooth ODE',errors);
 for(const k of ['p','z','cone','dB']){
   assert(errors[0][k]>3*errors[1][k]&&errors[1][k]>3*errors[2][k],k);
   assert(errors[2][k]<.001,k)
 }
 for(const k of ['front','mouth','flow','mm'])assert(errors[2][k]<.001,k);
 assert(errors[2].deg<.01);
 near(doc.meshDelta_dB,Math.max(...mesh[1].result.rows.map((r,i)=>
   Math.abs(r.response.field.spl_dB-m.result.rows[i].response.field.spl_dB))));
}
const dir=process.argv[2];
if(dir)test('Webster ODE convergence on actual files, both directions, physical uniform control',()=>{
 for(const name of ['Car','Full','Home']){
   const read=id=>JSON.parse(fs.readFileSync(path.join(dir,name+'-'+id+'.json')));
   const q=read('start').params,s=structuredClone(S.drive(q));
   const up=read('up'),down=read('down');
   assert.deepEqual(up.drive,s);assert.deepEqual(down.drive,s);
   assert.deepEqual(up.params,name==='Car'?v:{...v,A:648,B:972,D:180});
   assert.deepEqual(down.params,{...up.params,A:up.params.B,B:up.params.A});
   assert.deepEqual(up.uniform,down.uniform);
   const avg=(up.params.A+up.params.B)/2,a={...up.params,A:avg,B:avg};
   geometry(s,a,up.uniform);
   const errors=error(up.uniform,reference(s,a,up.uniform.input));
   assert(Object.values(errors).every(x=>x<1e-6));
   for(const doc of [up,down])verify(s,doc.params,doc);
   console.log(name,'uniform vs ODE',errors,'50 Hz dB',[up,down].map(d=>d.linear.result.rows[12].response.field.spl_dB))
 }
});
