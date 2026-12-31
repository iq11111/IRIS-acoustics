// SPDX-License-Identifier: AGPL-3.0-only
// Independent mm construction for IRIS-R18/Car/study.json. No browser.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const model=require('../src/geometry/rect-duct.cjs'),core=require('../src/core/ema.cjs');
const input=JSON.parse(fs.readFileSync(process.argv[2])),snapshot=JSON.stringify(input);
const base=core.solve(input),p0=input.ducts[0].port;
const sha=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
assert.equal(p0.route,'rear-mid');
assert.deepEqual(input.box.geometry.outer_m,[.582,.620,.640]);
const change=(z,y,h=34)=>model.rearVariant(input,h/1000,{inletZ_m:z/1000,outletY_m:y/1000});
let count=0,denied=0;
function near(a,b,eps=1e-8){assert(Math.abs(a-b)<eps,a+' vs '+b);count++}
function volume([a,b,c,d,e,f]){return (d-a)*(e-b)*(f-c)}
function check(z,y,h=34){
 const n=change(z,y,h),r=core.solve(n),g=r.duct;
 assert.deepEqual(r,core.solve(JSON.parse(JSON.stringify(n))));
 for(const key of Object.keys(input))if(key!=='ducts')assert.deepEqual(n[key],input[key]);
 const w=546,t=18,D=640,H=620;
 // Air = horizontal prism + vertical continuation up to sill, no
 // overlap, excluding the rear panel. Add the panel to get axis length.
 const horizontal=D-t-z,vertical=y+h/2-(t+h),L=horizontal+vertical+t;
 const air=w*h*(horizontal+vertical);
 const wood=w*t*((horizontal-h-t)+vertical+(h+t));
 const net=(w*(H-2*t)*(D-2*t)-air-wood)/1e6-3;
 const eff=L+.732*Math.sqrt(4*w*h/Math.PI);
 const expected=[[291,y,D],[291,y,D-t-h/2],[291,t+h/2,D-t-h/2],[291,t+h/2,z]];
 for(let i=0;i<4;i++)for(let j=0;j<3;j++)near(g.path_m[i][j]*1000,expected[i][j]);
 near(g.length_m*1000,L);near(g.effectiveLength_m*1000,eff);
 near(g.area_m2*1e6,w*h);near(g.clearance_m*1000,z-t);
 near(g.displacement_m3*1e3,(air+wood)/1e6);near(g.solid_m3*1e3,wood/1e6);
 near(g.airInside_m3*1e3,air/1e6);near(r.volume.net_m3*1e3,net);
 near(g.mouth.y_m*1000,y);near(g.inner.centre_m[2]*1000,z);
 near(r.alignment.fb_Hz,343/(2*Math.PI)*Math.sqrt(w*h/(net*eff)));
 near(g.boards.reduce((v,b)=>v+volume(b.box_m),0),wood/1e9,1e-13);
 near(g.blocks_m.reduce((v,b)=>v+volume(b),0),(air+wood)/1e9,1e-13);
 // Check actual solid/air cuboids pairwise including the corner joints.
 const boxes=g.boards.map(b=>b.box_m).concat([[.018,.018,z/1000,.564,(t+h)/1000,.622],
  [.018,(t+h)/1000,(622-h)/1000,.564,(y+h/2)/1000,.622]]);
 for(const [i,b] of boxes.entries()){
   assert(volume(b)>0);
   for(const other of boxes.slice(0,i))
     assert([0,1,2].some(k=>Math.min(b[k+3],other[k+3])-Math.max(b[k],other[k])<1e-12));
 }
 // A centred listener still sees the real offset of the external mouth.
 const {angle_rad:a,distance_m:l}=input.listener;
 const dist=Math.hypot(l*Math.sin(a),y/1000-.31,l*Math.cos(a)+.64);
 near(r.duct.distance_m,dist);
 console.log({z,y,h,L,net,fb:r.alignment.fb_Hz});
 return r
}
function reject(code,fn){
 assert.throws(()=>{const n=fn();core.solve(n)},e=>e.code===code,code);denied++;
}
function invalid(code,edit){
 reject(code,()=>{const n=change(260,390);edit(n.ducts[0].port,n);return n})
}
const centred=check(320,310);
assert.equal(sha(centred.rows),sha(base.rows));
const a=check(260,390),b=check(180,310);
near(a.alignment.fb_Hz,b.alignment.fb_Hz);
assert(Math.abs(a.rows[80].transferPhase_rad-b.rows[80].transferPhase_rad)>1e-6);
check(300.5,393.04,44);check(480,225,21);check(52,310);check(569.9,566.9);
const h=model.rearVariant(a.network,.038);
assert.deepEqual(h.ducts[0].port.anchors,a.network.ducts[0].port.anchors);
assert.equal(core.solve(h).duct.mouth.y_m,.39);
for(const z of [51.99,570,640])reject('INLET_BOUNDS',()=>change(z,310));
for(const y of [68.99,69,567,621])reject('OUTLET_BOUNDS',()=>change(320,y));
for(const z of [NaN,Infinity])reject('DATA_ONLY',()=>change(z,310));
for(const z of [0,-1])reject('INVALID_NUMBER',()=>change(z,310));
reject('SLOT_HEIGHT',()=>change(320,310,4));
invalid('PATH_LENGTH',p=>p.sections[0].length_m+=.0001);
invalid('MISSING_FIELD',p=>delete p.anchors);
invalid('MISSING_FIELD',p=>delete p.anchors.inletZ_m);
invalid('UNKNOWN_FIELD',p=>p.anchors.tilt=1);
invalid('UNKNOWN_FIELD',p=>p.route='rear-mid');
invalid('REAR_SCOPE',p=>p.face='top');
invalid('SLOT_NOT_FULL_SPAN',p=>p.sections[0].width_m-=.001);
invalid('DUCT_BASKET_COLLISION',(p,n)=>{n.heads[0].mount.y_m=.17;p.keepouts[0].depth_m=.36});
invalid('DUCT_BASKET_COLLISION',(p,n)=>{n.heads[0].mount.y_m=.17;p.keepouts[0].depth_m=.23});
assert.equal(snapshot,JSON.stringify(input));
console.log('PASS',count,'numerical checks,',denied,'blocked; R18 SHA',sha(base.rows));
