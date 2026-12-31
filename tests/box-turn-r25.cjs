// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const SealedProject=require('../src/core/sealed-project.cjs'),VentedProject=require('../src/core/vented-project.cjs');
const files=['core/drivers.inc.js','core/radiator.01.inc.js','core/measurement.01.inc.js','geometry/driver-wall.01.inc.js','ui/box-turn.inc.js'];
const {turn}=vm.runInNewContext(files.map(x=>fs.readFileSync(path.join(__dirname,'../src',x),'utf8')).join('\n;')+'\n;BoxTurn25',
  {SealedProject,VentedProject,ArrayProject:require('../src/core/ema-project.cjs'),document:{documentElement:{lang:'en'}}});
const base=require('./box-turn-r25.json').params;
function near(a,b,e=1e-10){assert(Math.abs(a-b)<e,a+' vs '+b)}
const axis={front:[2,-1,0,1],back:[2,1,0,1],left:[0,-1,2,1],right:[0,1,2,1],top:[1,-1,0,2],bottom:[1,1,0,2]};
function xyz(q,port,z=0){
 const [i,s,u,v]=axis[port?q.portWall26:q.driverWall29],dims=[q.w,q.h,q.d],pt=[];
 pt[i]=(s>0?dims[i]:0)-s*z;
 pt[u]=port?q.px:q.x;pt[v]=port?q.py:q.y;
 return pt
}
function transform(q,p,sign){
 const [x,y,z]=p;
 return [q.h/2-sign*(y-q.h/2),q.w/2+sign*(x-q.w/2),z]
}
function check(q,sign){
 const initial=JSON.stringify(q),r=turn(q,sign===1);
 assert.equal(r.w,q.h);assert.equal(r.h,q.w);
 for(const port of q.vent?[true,false]:[false])for(const z of [0,port?q.pl:q.depth]){
   const a=transform(q,xyz(q,port,z),sign);
   xyz(r,port,z).forEach((v,i)=>near(v,a[i]))
 }
 const back=turn(r,sign===-1);
 assert.equal(JSON.stringify(back),initial);
 let t=r;
 for(let i=0;i<3;i++)t=turn(t,sign===1);
 assert.equal(JSON.stringify(t),initial);
 assert.equal(JSON.stringify(q),initial);
 return r
}
test('D28-03 | both signs, all six normal directions, surface and interior, inverse and four turns',()=>{
 for(const face of Object.keys(axis))for(const sign of [-1,1]){
   check({...base,driverWall29:face,portWall26:face,px:364.125,py:345.875},sign);
   check({...base,driverWall29:face,vent:false},sign)
 }
});
test('D28-03 | projected net volume, tuning, impedance and centred free-field path',()=>{
 for(const vent of [true,false])for(const side of [true,false]){
   const q={...base,vent,driverWall29:side?'left':'front',portWall26:side?'top':'front'};
   const solve=(vent?VentedProject:SealedProject).solveProject,ref=solve(q);
   const gross=(q.w-2*q.t)*(q.h-2*q.t)*(q.d-2*q.t)*1e-9;
   const woodAir=vent?Math.PI*((q.pd+6)/2)**2*(q.pl-q.t)*1e-9:0;
   const net=gross-woodAir-q.disp/1000;
   const area=Math.PI*(q.pd/2000)**2,len=(q.pl+q.end*q.pd)/1000;
   const hz=vent?q.speed/(2*Math.PI)*Math.sqrt(area/(net*len)):q.fs*Math.sqrt(1+q.vas/1000/net);
   for(const sign of [1,-1]){
     const b=check(q,sign),r=solve(b);
     near(r.volume.net_m3,net);near(r.volume.gross_m3,gross);
     if(vent){
       near(r.duct.effectiveLength_m,len);near(r.duct.area_m2,area);
       near(r.duct.displacement_m3,woodAir);near(r.duct.clearance_m,ref.duct.clearance_m);
       near(r.duct.distance_m,ref.duct.distance_m)
     }
     near(vent?r.alignment.fb_Hz:r.alignment.fc_Hz,hz,1e-8);
     near(r.reference.distanceToPiston_m,ref.reference.distanceToPiston_m);
     assert.equal(r.rows.length,513);
     r.rows.forEach((v,i)=>{
       const a=ref.rows[i];
       near(v.spl_dB,a.spl_dB,1e-7);
       for(const k of [0,1])near(v.impedance_ohm[k],a.impedance_ohm[k],1e-9)
     })
   }
 }
});
test('D28-03 | stationary off-axis listener is not attached to the driver',()=>{
 const q={...base,angle:30},a=VentedProject.solveProject(q),b=VentedProject.solveProject(check(q,1));
 const delta=Math.max(...a.rows.map((r,i)=>Math.abs(r.spl_dB-b.rows[i].spl_dB)));
 assert(delta>.05);console.log('fixed +30 deg receiver, max change in dB',delta);
 near(a.alignment.fb_Hz,b.alignment.fb_Hz)
});
test('D28-03 | no fabricated upright QW, shaped project, group or unmodelled hardware',()=>{
 for(const patch of [{fold:'qw'},{fold:'bh'},{shape29:{}},{bp22:{}},{activePR25:true},{isobaric:'face'},
   {stiffeners:[{}]},{brace:1},{foam20:{}},{slot:true},{ports20:[{}]},{ph29:68},{flare29:{in:5}},
   {mount:'flush'},{twin21:{}},{contour29:{}},{horn:true}]){
   const q={...base,...patch},copy=JSON.stringify(q);
   assert.throws(()=>turn(q,true));assert.equal(JSON.stringify(q),copy)
 }
});
