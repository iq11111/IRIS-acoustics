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
 function shell(q,mm){
   check(record(q)&&q.isobaric==='single'&&q.mount==='front'&&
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
 // A separate schema keeps older readers from interpreting a vent as sealed.
 const ventSchema='iris.vented-panels/1';
 function geometry(q,mm){
   check(q?.vent===false,'scope');
   return shell(q,mm)
 }
 function vented(q,mm,solve,rho=null){
   // v29 stores U,V from the negative OUTER edges in the PR25 frame.
   // X/Y/Z increase right/down/back. Never reverse axes on opposite faces.
   const face=q.portWall26??'front',index=faces.indexOf(face);
   check(q?.vent===true&&index>=0&&q.slot===false&&!q.floor&&!q.bend&&
     !q.ports20?.length&&!q.fins18?.length&&!q.flare29?.in&&!q.flare29?.out&&
     (q.ph29==null||q.ph29===q.pd)&&q.fill==='none'&&!q.flex13,'tube');
   check(rho===null||Number.isFinite(rho)&&rho>=1&&rho<=25000,'density');
   const g=shell(q,mm),[w,h,d]=g.inside,t=g.wall[face],board=g.boards[face];
   const axis=Math.floor(index/2),sign=index%2?1:-1;
   const axes=axis===0?[2,1]:axis===1?[0,2]:[0,1];
   const {center:[a,b],rim,motorEnd}=g.seat;
   check([q.pd,q.pl,q.px,q.py,q.end].every(Number.isFinite)&&q.pd>0&&q.end>=0&&q.pl>q.t,'tube');
   const r=q.pd/2000,R=r+.003,reach=(q.pl-q.t)/1000,length=reach+t;
   const inner=[0,0,0],span=g.inside[axis],clearance=span-reach;
   inner[axes[0]]=(q.px-q.t)/1000;
   inner[axes[1]]=(q.py-q.t)/1000;
   inner[axis]=sign>0?clearance:reach;
   const mouth=inner.slice();
   mouth[axis]=sign>0?g.hi[axis]:g.lo[axis];
   const edge=Math.min(...axes.map(i=>Math.min(inner[i],g.inside[i]-inner[i])))-R;
   // Require a clear cylinder all the way to the opposite panel. In axial
   // projection the driver envelope is a disk. From either transverse axis
   // it is a rectangle, including the motor vent keep-out. Conservative
   // across the whole basket, independent of any cosmetic driver profile.
   const [cx,cy,cz]=inner;
   const lateral=axis===0?Math.abs(cy-b):Math.abs(cx-a);
   const limit=motorEnd+Math.max(1,q.ventMin||0)/1000;
   const separation=axis===2?Math.hypot(cx-a,cy-b)-R-rim:
     Math.hypot(Math.max(0,lateral-rim),Math.max(0,cz-limit))-R;
   check(edge>1e-9,'edge');
   check(clearance>=2*r-1e-12,'space');
   check(separation>1e-9,'overlap');
   const area=Math.PI*R**2,displaced=area*reach;
   board.solid_m3-=area*t;
   g.net-=displaced;
   check(g.net>0&&board.solid_m3>0,'space');
   // WaveCore /1 expects one common thickness. Encode the SAME clear
   // cavity using the port wall as its datum. The synthetic outer envelope
   // is for alignment only: never export it as CAD or use listener rows.
   const u=t*1000,shift=u-q.t;
   const input={...q,t:u,w:q.w+2*shift,h:q.h+2*shift,d:q.d+2*shift,
     x:q.x+shift,y:q.y+shift,px:q.px+shift,py:q.py+shift,pl:q.pl+shift};
   // The single grid sample is required by the API. Fb is analytic, not a grid peak.
   const result=solve(input,{grid:[50],clearance_mm:g.seat.gap*1000});
   const duct=result.duct,fb=result.alignment.fb_Hz;
   const close=(m,n)=>Math.abs(m-n)<1e-12;
   check(!duct.blocked&&!duct.restricted&&Number.isFinite(fb)&&fb>0&&
     close(result.volume.gross_m3,g.gross)&&close(result.volume.net_m3,g.net)&&
     close(duct.displacement_m3,displaced)&&close(duct.clearance_m,clearance)&&
     close(duct.area_m2,Math.PI*r*r)&&close(duct.effectiveLength_m,length+duct.endCorrection_m)&&
     fb<duct.quarter_Hz&&fb<q.speed/(2*Math.max(w,h,d)),'alignment');
   const stock=(area-duct.area_m2)*length;
   g.port={face,axis,sign,axes,inner,mouth,clearance,
     local:axes.map(i=>inner[i]-board.min[i]),outer:axes.map(i=>inner[i]-g.lo[i]),
     r,R,edge,separation,length,reach,displaced,stock,kg:rho===null?null:stock*rho,
     effective:duct.effectiveLength_m,correction:duct.endCorrection_m,fb};
   return g
 }
 function read(doc,decode,solve){
   const port=doc?.schema===ventSchema;
   check(record(doc)&&(port||doc.schema===schema)&&Object.keys(doc).sort().join()===(port?'base,panels_mm,schema,tube_kg_m3':'base,panels_mm,schema')
    &&doc.base?.format==='iris.box-project'&&record(doc.panels_mm));
   const q=decode(doc.base);
   if(port){
     const raw=doc.base.params;
     check(raw?.vent===true&&(raw.portWall26??'front')===(q.portWall26??'front')&&raw.slot===false&&
       !raw.flare29?.in&&!raw.flare29?.out&&!raw.ports20?.length&&(raw.ph29==null||raw.ph29===raw.pd)&&
       ['px','py','pd','pl','end','w','h','d','t','x','y','disp'].every(k=>raw[k]===q[k]),'tube');
     vented(q,doc.panels_mm,solve,doc.tube_kg_m3)
   }else geometry(q,doc.panels_mm);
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
 return Object.freeze({geometry,faces,schema,read,pick,vented,ventSchema})
})();
if(typeof module!=='undefined'&&module.exports)module.exports=WallShellR29;
