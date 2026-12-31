// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const {shape}=require('./panel-geometry.cjs');
const near=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' vs '+y);
// Independent offsets. For a slope m, extension at the bottom is
// t*(sqrt(1+m²)+m), at the top t*(sqrt(1+m²)-m).
function fixture(kind,a=.656,D=428.6620904485418,w=680,h=430){
  const t=18,H=h-2*t,W=w-2*t;
  const front=kind==='front'?1:kind==='twin'?.5:0;
  const slope=D*(1-a)/H,m=front*slope,n=(1-front)*slope;
  const d=D+t*(Math.hypot(1,m)+m+Math.hypot(1,n)+n);
  const top=D*a+t*(Math.hypot(1,m)-m+Math.hypot(1,n)-n);
  const q={w,h,d,t,shape29:{kind,w:W,h:H,d:D,a:100*a,n:8,grid:0,slice:50,plane:2,vent:false,
    sx:50,sy:43,sz:50,px:50,py:75,pz:50,headFacet:'top'},x:145,y:156,cut:220,diam:254,
    twin21:{x:543,y:149,wire:'parallel'},mount:'front',isobaric:'single',vent:false};
  return {q,top,m,n,gross:W*H*D*(1+a)/2e6};
}
for(const kind of ['wedge','front','twin']){
 test(kind+' exterior, two mitres, cap and eccentric holes',()=>{
   const {q,top,m,n,gross}=fixture(kind),saved=JSON.stringify(q);
   const a=shape.calc(q),g=shape.cutGeometry29(q,a.sec),e=shape.wedgeEdges(q);
   near(a.L,gross);near(e.top.length,top);near(e.bottom.length,q.d);
   near(e.top.from[0],m*q.h);near(e.top.to[0],q.d-n*q.h);
   near(e.bottom.from[0],q.d);near(e.bottom.to[0],0);
   near(e.top.from[1],0);near(e.bottom.to[1],q.h);
   near(a.sec.strips[1].L,q.h*Math.hypot(1,n));
   near(a.sec.strips[3].L,q.h*Math.hypot(1,m));
   const lid=g.faces.get(0);
   near(lid.w,644);near(lid.h,top);
   assert.equal(lid.holes.length,2);
   for(const [j,d] of [q,q.twin21].entries()){
     const hole=lid.holes[j];
     near(hole.u,d.x-q.t);near(hole.v,d.y);
     const xyz=g.point(0,hole.u,hole.v);
     near(xyz[0],d.x);near(xyz[1],0);near(xyz[2],d.y+m*q.h);
     near(hole.diam,q.cut);near(hole.rim,q.diam);
   }
   const right=lid.holes[1];
   near(right.u+right.rim/2-lid.w,8);near(lid.w-right.u-right.diam/2,9);
   assert.equal(shape.drillIssue(q),'');
   assert.equal(JSON.stringify(q),saved);
   for(const cut of [0,238,240,256])assert.ok(shape.drillIssue({...q,cut}),cut);
   assert.equal(shape.drillIssue({...q,cut:237.99}),'');
   assert.ok(shape.drillIssue({...q,cut:220,dims:{c:219}}));
   assert.equal(shape.drillIssue({...q,twin21:null,cut:240}),'');
   // No reach into the mitre even when the circle fits the outside face.
   const y=top-111;
   assert.ok(shape.drillIssue({...q,twin21:null,y}));
 });
}
test('D28-87 edited outer depth, reference depths and rectangular scope',()=>{
  const {q,top,gross}=fixture('wedge',.8,455.61883167316364,925,451);
  near(q.d,496);near(top,396.9715214050136);near(gross,151.2843602970048);
  for(const d of [496,501,480]){
    const z={...q,d},a=shape.calc(z),edges=shape.wedgeEdges(z);
    const r=.2/415,b=d-18;
    // Solve b = D*(1+t*r) + t*sqrt(1+(rD)^2).
    const A=1+36*r,B=b*(1+18*r),D=(B-Math.sqrt(B*B-A*(b*b-324)))/A;
    near(a.D,D);near(edges.top.length,d-451*r*D);near(edges.bottom.length,d);
  }
  assert.equal(shape.wedgeEdges({...q,shape29:null}),null);
  assert.equal(shape.drillIssue({...q,shape29:null}),"");
});
