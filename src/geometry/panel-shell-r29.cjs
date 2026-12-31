// SPDX-License-Identifier: AGPL-3.0-only
// Origin at the inner front/top/left corner. X right, Y down, Z back.
// The v29 adapter and the sparse JSON override map use mm. Solids use SI.
const WallShellR29=(()=>{
 'use strict';
 const faces=Object.freeze(['left','right','top','bottom','front','back']);
 const schema='iris.sealed-panels/1';
 const check=(ok,key='invalid')=>{if(!ok)throw new RangeError('wall.'+key)};
 const thickness=v=>Number.isFinite(v)&&v>=3&&v<=90;
 const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const volume=v=>v.reduce((a,b)=>a*b,1);
 function geometry(q,mm){
   check(record(q)&&q.vent===false&&q.isobaric==='single'&&q.mount==='front'&&
    (q.driverWall29??'front')==='front'&&!q.twin21&&!q.contour29&&!q.fold&&!q.horn&&!q.bp22&&!q.ortho27&&
    !q.shape29&&!q.solid18&&!q.duo29&&!q.stiffeners?.length&&!q.brace&&!q.rib&&!q.foam20&&!q.activePR25&&
    !q.nosov26&&!q.free&&!q.source13&&!q.bevelOuter&&!q.bevelInner&&!q.dims?.square,'scope');
   check(record(mm)&&Object.keys(mm).every(f=>faces.includes(f)&&thickness(mm[f]))&&thickness(q.t),'range');
   check([q.w,q.h,q.d,q.x,q.y,q.diam,q.cut,q.flange,q.depth,q.disp,q.ventMin??0].every(Number.isFinite));
   const t=q.t/1000, wall=Object.fromEntries(faces.map(f=>[f,(Object.hasOwn(mm,f)?mm[f]:q.t)/1000]));
   const {left,right,top,bottom,front,back}=wall;
   const inside=[q.w,q.h,q.d].map(x=>(x-2*q.t)/1000);
   const [w,h,d]=inside,lo=[-left,-top,-front],hi=[w+right,h+bottom,d+back];
   const outer=hi.map((x,i)=>x-lo[i]);
   check(inside.every(x=>x>0)&&outer.every(x=>x<=3+1e-12));
   const a=(q.x-q.t)/1000,b=(q.y-q.t)/1000,R=q.diam/2000,r=q.cut/2000;
   const gap=d+t-q.depth/1000;
   check(r>0&&R>r&&q.flange>0&&q.depth>q.t&&q.disp>=0&&
     Math.min(a,w-a,b,h-b)>=R-1e-12&&gap>=Math.max(1,q.ventMin||0)/1000-1e-12,'fit');
   // Keep the original seating plane. A front slab cannot bury the rim.
   check(front<=t+q.flange/1000+1e-12,'deep');
   const ring=Math.max(0,t-front),rebate=Math.max(0,front-t);
   const bore=Math.PI*r*r,land=Math.PI*R*R;
   const boards={};
   function add(id,min,max){
     const size=max.map((v,i)=>v-min[i]);
     const solid=volume(size)-(id==='front'?bore*front+(land-bore)*rebate:0);
     check(solid>0);
     boards[id]={min,max,size,solid_m3:solid}
   }
   // Butt joints. Front/rear cap the box. Top/base cap the sides.
   add('front',lo.slice(),[hi[0],hi[1],0]);
   add('back',[lo[0],lo[1],d],hi.slice());
   add('top',[lo[0],lo[1],0],[hi[0],0,d]);
   add('bottom',[lo[0],h,0],[hi[0],hi[1],d]);
   add('left',[lo[0],0,0],[0,h,d]);
   add('right',[w,0,0],[hi[0],h,d]);
   const gross=volume(inside),net=gross-q.disp/1000;
   check(net>0,'fit');
   return {inside,outer,lo,hi,wall,boards,gross,net,
     seat:{center:[a,b,-t],local:[a+left,b+top],rim:R,bore:r,depth:t,gap,ring,rebate,
       ring_m3:(land-bore)*ring,cut_m3:bore*front+(land-bore)*rebate,
       flange:q.flange/1000,motorEnd:q.depth/1000-t}}
 }
 function read(doc,decode){
   check(record(doc)&&doc.schema===schema&&Object.keys(doc).sort().join()==='base,panels_mm,schema'
    &&doc.base?.format==='iris.box-project'&&record(doc.panels_mm));
   const q=decode(doc.base);
   geometry(q,doc.panels_mm);
   return {q,mm:{...doc.panels_mm}}
 }
 // Pick the near plane of the six projected outer quads. Derivatives are
 // CSS pixels per mm, the eye points against the screen basis cross product.
 function pick(q,project,x,y){
   const dim=[q.w,q.h,q.d],o=project(0,0,0);
   const A=dim.map((d,i)=>project(...dim.map((_,k)=>i===k?d:0)).map((v,k)=>v-o[k]));
   const det=([u,v],[s,t])=>u*t-v*s;
   for(let i=0;i<3;i++){
     const a=A[(i+1)%3],b=A[(i+2)%3],den=det(a,b);
     if(Math.abs(den)<1e-7)continue;
     const plus=den<0,pt=[x-o[0],y-o[1]].map((v,k)=>v-(plus?A[i][k]:0));
     const u=det(pt,b)/den,v=det(a,pt)/den;
     if(u>0&&u<1&&v>0&&v<1)return faces[i*2+Number(plus)]
   }
   return null
 }
 return Object.freeze({geometry,faces,schema,read,pick})
})();
if(typeof module!=='undefined'&&module.exports)module.exports=WallShellR29;
