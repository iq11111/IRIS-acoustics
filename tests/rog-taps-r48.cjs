// SPDX-License-Identifier: AGPL-3.0-only
// Independent network oracle on actual comparison downloads.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=require('../src/geometry/rogozhin.cjs'),O=require('./wave-oracle.cjs');
const near=(a,b,e=1e-9)=>assert(Math.abs(a-b)<e,[a,b].join(' vs '));
const ideal=R.reference({rog:{id:'rogozhin-v1',g:100,H:220},length:1715,tap:1715/3},343);
assert.deepEqual(ideal.map(m=>m.hz),[50,150,250]);
near(ideal[1].coupling,0);
const stats=O.counters();
const dir=process.argv[2];
if(!dir)throw Error('Pass the directory with exported comparisons');
for(const name of process.argv.length>3?process.argv.slice(3):['Car','Full','Home']){
 const read=id=>JSON.parse(fs.readFileSync(path.join(dir,name+'-'+id+'.json')));
 const q=read('start').params,doc=read('taps'),moved=read('moved').params;
 const a=q.w-2*q.t-q.exitW,H=q.h-2*q.t;
 near(doc.length_mm,2*a+2*q.t+4*(Math.SQRT2-1)*q.exitW);
 near(doc.area_cm2,H*q.exitW/100);
 near(doc.net_L,(doc.length_mm-q.t)*doc.area_cm2/1e4-q.disp);
 assert.deepEqual(doc.cases.map(c=>c.id),['current','third','A','B']);
 assert.deepEqual(moved,{...q,x:q.t+500.25});
 const clean=v=>{const i=structuredClone(v);delete i.geometry.tap_m;delete i.driver.centre_m;return i};
 const reference=clean(doc.cases[0].input);
 const at3=[];
 for(const [j,c] of doc.cases.entries()){
   const {input:i,result:r}=c;
   const x=[800,1000,500.25,1100][j];
   assert(x>=q.diam/2&&x<=a-q.diam/2);
   near(i.geometry.tap_m*1000,x);near(c.x_mm,x);near(c.centre_mm,q.t+x);
   assert.deepEqual(i.driver.centre_m,[(q.t+x)/1000,q.h/2000,0]);
   assert.deepEqual(clean(i),reference);
   assert.equal(i.geometry.segments.length,5);
   assert.equal(i.end.kind,'baffled-disk');
   assert.equal(r.rows.length,i.frequencies_Hz.length);
   assert(r.rows.every(row=>row.planeWave));
   assert.deepEqual(c.reference.map(m=>m.n),[1,3,5]);
   for(const m of c.reference){
     near(m.hz,q.speed*m.n/12);
     near(m.coupling,Math.cos(m.n*Math.PI*x/6000));
     assert(i.frequencies_Hz.includes(m.hz));
   }
   const row=r.rows.find(v=>v.frequency_Hz===c.reference[1].hz);
   const field=row.response.field;
   for(let n=0;n<2;n++)near(field.sum_Pa[n],field.front_Pa[n]+field.mouth_Pa[n]);
   at3.push(field.spl_dB);
   if(j===1){near(c.reference[1].coupling,0);assert(Math.hypot(...field.sum_Pa)>1e-8)}
   O.check(name+c.id,i,r,stats);
 }
 assert(new Set(at3).size===4);
 console.log(name,doc.length_mm,doc.net_L,'L, 3F dB',at3);
}
if(process.argv.length===3||process.argv.slice(3).includes('Car')){
 const edge=JSON.parse(fs.readFileSync(path.join(dir,'Car-edge.json'))).cases[2];
 const input=structuredClone(edge.input);
 near(edge.x_mm,600.25);
 const actual=edge.result;
 assert.equal(input.listener.quadrature,'v29-gl6');
 input.listener.quadrature='edge-refined-gl6';
 const fine=require('../src/core/waveguide.cjs').solve(input);
 console.log('Independent refined check at 600.25 mm',O.check('rim',input,fine).maxFraction);
 const M=O.model(input);
 let peak=0,pa=0,maxSPL=0;
 for(const [i,row] of actual.rows.entries()){
   const f=row.frequency_Hz,v=O.full(input,M,f),r=row.response;
   near(O.abs(O.sub(v.ze,r.electrical.impedance_ohm)),0);
   near(O.abs(O.sub(v.v,r.cone.velocity_m_s)),0);
   near(O.abs(O.sub(v.rear,r.field.mouth_Pa)),0);
   pa=Math.max(pa,O.abs(O.sub(v.direct,r.field.front_Pa)));
   maxSPL=Math.max(maxSPL,Math.abs(20*Math.log10(O.abs(v.field)/2e-5)-r.field.spl_dB));
   peak=Math.max(peak,Math.abs(fine.rows[i].response.field.spl_dB-r.field.spl_dB));
 }
 near(edge.maxDelta_dB,peak,1e-10);
 console.log('v29-gl6 separate diagnostic, same geometry and load',{pa,maxSPL,peak});
}
console.log(stats);
