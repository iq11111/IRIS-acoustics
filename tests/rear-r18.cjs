// SPDX-License-Identifier: AGPL-3.0-only
// Standalone geometry, independent partition, bounds and previous SI route.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const project=require('../src/core/duct-project.cjs'),engine=require('../src/core/ema.cjs');
const geom=require('../src/geometry/rect-duct.cjs');
const q=JSON.parse(fs.readFileSync(process.argv[2])).params;
const original=project.fromProject(q),bytes=JSON.stringify(original);
let checks=0;
function near(a,b){assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b);checks++}
const volume=b=>(b[3]-b[0])*(b[4]-b[1])*(b[5]-b[2]);
for(const [w,h,d,t,s] of [[582,620,640,18,34],[536,550,712,15,43],[610.3,740,649.9,22,26.5]]){
 const a=structuredClone(original);
 Object.assign(a.box.geometry,{outer_m:[w/1000,h/1000,d/1000],wall_m:t/1000});
 const input=geom.rearVariant(a,s/1000);
 const r=engine.solve(input),g=r.duct;
 assert.deepEqual(r,engine.solve(JSON.parse(JSON.stringify(r.network))));
 const span=w-2*t,L=d/2+h/2-t-s/2,air=span*(s*(d/2-t)+s*(h/2-s/2-t));
 const wood=span*t*(L-t),net=(span*(h-2*t)*(d-2*t)-air-wood)/1e6-q.disp;
 near(g.area_m2*1e6,span*s);near(g.length_m*1e3,L);
 near(g.airInside_m3*1e6,air/1e3);near(g.solid_m3*1e6,wood/1e3);
 near(r.volume.net_m3*1e3,net);
 near(r.alignment.fb_Hz,q.speed/(2*Math.PI)*Math.sqrt(span*s/(net*(L+q.end*Math.sqrt(4*span*s/Math.PI)))));
 const expected=[[w/2,h/2,d],[w/2,h/2,d-t-s/2],[w/2,t+s/2,d-t-s/2],[w/2,t+s/2,d/2]];
 expected.forEach((v,i)=>v.forEach((x,j)=>near(g.path_m[i][j]*1000,x)));
 near(g.boards.reduce((n,b)=>n+volume(b.box_m),0)*1e6,wood/1e3);
 near(g.blocks_m.reduce((n,b)=>n+volume(b),0)*1e6,(wood+air)/1e3);
 for(const [i,b] of g.boards.entries()){
  const x=b.box_m;
  near(b.length_m*span*t/1e6,volume(x));
  for(const {box_m:y} of g.boards.slice(0,i))
    assert([0,1,2].some(j=>x[j+3]<=y[j]+1e-12||y[j+3]<=x[j]+1e-12));
 }
 assert.deepEqual(g.inner.exitNormal,[0,0,-1]);
 console.log({span,L,net,fb:r.alignment.fb_Hz,rows:r.rows.length});
}
const input=geom.rearVariant(original,.034);
function block(key,edit){
 const a=structuredClone(input);edit(a);
 assert.throws(()=>engine.solve(a),e=>e.code===key,'expected '+key);
}
block('DUCT_BASKET_COLLISION',a=>{a.heads[0].mount.y_m=.177;a.ducts[0].port.keepouts[0].depth_m=.41});
block('REAR_FRONT_DRIVER',a=>a.heads[0].mount.face='back');
block('REAR_SCOPE',a=>a.ducts[0].port.edge='left');
block('PATH_LENGTH',a=>a.ducts[0].port.sections[0].length_m+=.001);
block('BAD_REAR_LEGS',a=>a.ducts[0].port.sections[0].height_m=.231);
block('SLOT_NOT_FULL_SPAN',a=>a.ducts[0].port.sections[0].width_m-=.003);
assert.equal(JSON.stringify(original),bytes);
assert.equal(engine.solve(original).duct.path_m.length,3);
console.log('PASS',checks,'numerical checks, 6 explicit rejections');
