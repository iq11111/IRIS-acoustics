// SPDX-License-Identifier: AGPL-3.0-only
// Boundary checks without UI; pass a Chromium output directory for SI parity.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),{test}=require('node:test');
const R=require('../src/geometry/rogozhin.cjs'),A=require('../src/core/wave-project.cjs');
const F=require('./rogozhin-fixture.cjs'),O=require('./wave-oracle.cjs'),W=require('../src/core/waveguide.cjs');
const code=fs.readFileSync(path.join(__dirname,'../src/ui/rogozhin.inc.js'),'utf8');
const turn=vm.runInNewContext(code.replace('return {page,panelWarning','return {turn50,page,panelWarning')+'\nRogUI.turn50',
  {Rogozhin3e:R,WaveProject:A});
const near=(a,b,e=1e-8)=>assert(Math.abs(a-b)<=e,a+' vs '+b);
function inspect(q,c){
 const {t,w,d,h,disp}=q,{r,input:i}=c,B=(d-3*t)/2,H=h-2*t;
 const X=w-t-B-r,Z=t+B+r;
 const run=X-t,link=t-2*r;
 assert(link>=0&&q.x+q.diam/2<=X);
 near(c.centres[0][0],X);near(c.centres[1][0],X);
 near(c.centres[0][1],Z);near(c.centres[1][1],d-Z);
 near(c.ri,r);near(c.ro,r+B);near(c.rm,r+B/2);near(c.bridge,link);
 near(c.area,B*H/100);near(c.straight,run);
 // Integrate the two physical annular quadrants by inscribed polygons,
 // without using the solver knots, symbolic sector area or reported length.
 let sector=0,length=0;
 for(const [x,z] of c.centres){
   let prev;
   const n=16384;
   for(let k=0;k<=n;k++){
     const a=(k/n)*Math.PI/2;
     const pt=radius=>[radius*Math.cos(a),radius*Math.sin(a)];
     const [inner,mid,outer]=[c.ri,c.rm,c.ro].map(pt);
     const cross=(p,q)=>p[0]*q[1]-p[1]*q[0],dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
     near(dist(inner,outer),B);near(dist(inner,mid),B/2);
     assert(x+outer[0]<=w-t+1e-9&&z+outer[1]<=d-t+1e-9&&z-outer[1]>=t-1e-9);
     if(prev){
       sector+=(cross(prev.outer,outer)-cross(prev.inner,inner))*H/2e6;
       length+=dist(prev.mid,mid)
     }
     prev={inner,mid,outer}
   }
 }
 near(c.sector,sector,1e-6);near(c.arc,length,1e-6);
 near(c.L,run*2+length+link+t,1e-6);
 near(c.net,(run*2+link)*B*H/1e6+sector-disp,1e-6);
 near(c.wood+c.net+disp,(w-2*t)*H*(d-2*t)/1e6);
 near(c.wood,c.divider+c.fill);near(c.isolated,0);
 near(c.first*100,B*H-disp*1e6/run);
 const result=c.result||W.solve(structuredClone(i)),g=result.geometry;
 near(g.length_m*1000,c.L);near(g.cabinet.net_m3*1000,c.net);
 near(g.cabinet.integratedInside_m3*1000,c.net);
 near(g.tap_m*1000,q.x-t);near(g.sourceOnAxis_m[0]*1000,q.x);
 near(g.sourceOnAxis_m[2]*1000,t+B/2);
 near(g.mouth_m[0],0);near(g.mouth_m[2]*1000,d-t-B/2);near(g.outward[0],-1);
 near(g.segments[0].length_m*1000,run);near(g.segments.at(-1).length_m*1000,run+t);
 near(g.segments.slice(1,-1).reduce((a,v)=>a+v.length_m*1000,0),length+link,1e-6);
 for(const [j,s] of g.segments.entries())near(s.area_m2*1e4,j?c.area:c.first);
}
test('four authentic fixtures, exact R=0, two fillets and semicircle, rejected limits',()=>{
 for(const d of F.designs){
   const {q,g}=F.layout(d),snapshot=JSON.stringify(q);
   assert.deepEqual(turn(q,0,F.grid).input,A.fromEffective(q,g,F.grid));
   for(const r of [q.t/4,q.t/2])inspect(q,turn(q,r,F.grid));
   for(const r of [NaN,Infinity,-1,q.t/2+1e-9,'4'])assert.throws(()=>turn(q,r,F.grid),{bend:'radius'});
   const edge={...q,x:g.rog.tip-q.diam/2};
   turn(edge,0,F.grid);
   assert.throws(()=>turn(edge,1,F.grid),{bend:'rim'});
   assert.equal(snapshot,JSON.stringify(q))
 }
});
const dir=process.argv[2];
if(dir)test('actual study exports, separate linear network oracle and real tangency constraints',()=>{
 const stats=O.counters();
 for(const name of process.argv.slice(3).length?process.argv.slice(3):['Car','Full','Home']){
   const read=k=>JSON.parse(fs.readFileSync(path.join(dir,name+'-'+k+'.json')));
   const q=read('start').params;
   for(const key of ['mid','bend']){
     const doc=read(key),[base,c]=doc.cases;
     assert.equal(doc.radius_mm,key==='mid'?4.5:9);
     assert.equal(c.r,doc.radius_mm);
     assert.equal(base.r,0);
     assert.deepEqual(doc.source.input,base.input);
     assert.deepEqual(base.input,A.fromEffective(q,R.geometry(q),base.input.frequencies_Hz));
     assert.deepEqual({...c.input,geometry:base.input.geometry},base.input);
     assert.deepEqual(c.input.geometry.origin_m,base.input.geometry.origin_m);
     inspect(q,c);
     assert.notEqual(base.result.rows[25].response.field.spl_dB,c.result.rows[25].response.field.spl_dB);
     if(key==='mid')O.check(name+'-original',base.input,base.result,stats);
     else assert.deepEqual(base,read('mid').cases[0]);
     O.check(name+'-'+key,c.input,c.result,stats);
     console.log(name,key,c.L,c.net,c.first,c.sector)
   }
 }
 console.log(stats);
});
