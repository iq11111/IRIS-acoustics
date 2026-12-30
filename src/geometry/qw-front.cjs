// SPDX-License-Identifier: AGPL-3.0-only
// D28-55. Physical front returns in the v29 cabinet frame (mm, cm², litres).
// A path goes FROM its closed end TO the exterior baffle plane. No solver,
// listener rotation or equivalent side cabinet is used here.
const QwFrontR3=(()=>{
 'use strict';
 const eps=1e-7;
 const has=q=>q?.exitSide==='front';
 const same=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=eps;
 function check(ok,code,limit){
   if(ok)return;
   const e=new RangeError('QW / '+code);e.code=code;e.limit=limit;throw e
 }
 function scope(q){
   check(q.fold==='qw'&&q.free===true&&!q.vent&&!q.horn&&!q.bp22&&!q.activePR25&&
     !q.ortho27&&!q.shape29&&!q.solid18&&q.flare==='flat','FRONT_QW_ONLY');
   check(!q.twin21&&q.isobaric==='single'&&!q.contour29&&q.mount==='front'&&
     ['front','left','right'].includes(q.driverWall29??'front'),'FRONT_DRIVER');
   check(q.brace===0&&Array.isArray(q.stiffeners)&&!q.stiffeners.length&&
     !q.foam20&&['none','1'].includes(String(q.fill)),'FRONT_BARE');
   check([q.diam,q.cut,q.depth,q.disp,q.x,q.y,q.ventMin,q.ventDia].every(Number.isFinite)&&
     q.diam>q.cut&&q.cut>0&&q.depth>0&&q.disp>=0&&q.ventMin>=0&&q.ventDia>=0,'FRONT_DIMENSIONS')
 }
 function aperture(q){
   const {exitX:x,exitW:w,h,t}=q;
   return {x,y:h/2,w,h:h-2*t,lo:x-w/2,hi:x+w/2,z:0}
 }
 // Canonical U: closed at the front left, one long divider, right outlet.
 // Nested: start at the right, go behind the bridge, return on the far
 // left, then through two inner legs. The outlet stays in the middle.
 // Reflection changes only the partitions, path and aperture.
 function plan(q,opt){
   const {w,d,h,t}=q,{nested,flip,width:m,gap:g}=opt;
   const W=w-2*t,D=d-2*t,Z=d-t,H=h-2*t;
   check([w,d,h,t].every(Number.isFinite)&&[w,d,h].every(n=>n>2*t&&n<=3000)&&
     t>=3&&t<=90&&H>=20,'FRONT_SIZE');
   check(typeof flip==='boolean'&&typeof nested==='boolean'&&[m,g].every(Number.isFinite)&&
     m>=20&&g>=20,'FRONT_INPUT');
   const X=x=>flip?w-x:x;
   const path=[],boards=[],widths=[];
   function board(x1,z1,x2,z2){boards.push({x1:X(x1),z1,x2:X(x2),z2})}
   function point(x,z,span){path.push({x:X(x),z});if(span!==undefined)widths.push(span)}
   const turn=Z-g/2;
   if(!nested){
     const a=W-m-t,mid=t+a+t/2,closed=t+a/2,out=w-t-m/2;
     check(a>=20&&D-g>=20,'FRONT_SPACE');
     board(mid,t,mid,Z-g);
     point(closed,t);point(closed,turn,a);point(out,turn,g);point(out,t,m);
     point(out,0,m)
   }else{
     const e=(W-m-2*t)/2,a=(e-t)/2;
     const xa=t+a/2,xb=xa+a+t,xc=w/2,xe=w-t-e/2;
     const end=Z-g-t,back=end-g/2,front=t+g/2;
     // The inner dividers must overlap, otherwise there is a shortcut.
     check(a>=20&&D-3*g-t>=5,'FRONT_INNER');
     board(t+a+t/2,t+g,t+a+t/2,end);
     board(xc-m/2-t/2,t,xc-m/2-t/2,end-g);
     board(xc+m/2+t/2,t,xc+m/2+t/2,end);
     board(t+a,end+t/2,w-t-e,end+t/2);
     point(xe,t);point(xe,turn,e);point(xa,turn,g);point(xa,front,a);
     point(xb,front,g);point(xb,back,a);point(xc,back,g);point(xc,t,m);
     point(xc,0,m)
   }
   return {path,boards,widths,exitX:path.at(-1).x,exitW:m,exitZ:0,exitSide:'front'}
 }
 function design(q,opt){
   scope(q);
   const {boards,exitX,exitW,exitZ,exitSide}=plan(q,opt);
   return {...q,boards,walls:[],exitSide,exitX,exitW,exitZ}
 }
 // Match actual material, irrespective of order and drawing direction.
 // Do not repair malformed documents by regenerating their coordinates.
 function read(q){
   check(has(q)&&q.exitZ===0&&Number.isFinite(q.exitX)&&Array.isArray(q.walls)&&
     !q.walls.length&&Array.isArray(q.boards)&&[1,4].includes(q.boards.length),'FRONT_LAYOUT');
   const nested=q.boards.length===4,b=q.boards;
   check(b.every(o=>o&&[o.x1,o.z1,o.x2,o.z2].every(Number.isFinite)),'FRONT_LAYOUT');
   const gap=q.d-q.t-(nested?Math.max(...b.map(v=>v.z1),...b.map(v=>v.z2))+q.t/2:Math.max(b[0].z1,b[0].z2));
   const matches=(u,v)=>same(u.x1,v.x1)&&same(u.z1,v.z1)&&same(u.x2,v.x2)&&same(u.z2,v.z2)||
     same(u.x1,v.x2)&&same(u.z1,v.z2)&&same(u.x2,v.x1)&&same(u.z2,v.z1);
   for(const flip of [false,true]){
     const opt={nested,flip,gap,width:q.exitW},s=plan(q,opt);
     if(same(s.exitX,q.exitX)&&s.boards.every(o=>b.some(v=>matches(o,v))))return {opt,...s}
   }
   check(false,'FRONT_LAYOUT')
 }
 // The face of the frame, basket/motor envelope and axial vent are
 // different constraints. These boards are rectangular and full height.
 function mounting(q){
   const wall=q.driverWall29??'front',side=wall!=='front',right=wall==='right';
   const {w,d,t,diam,cut,depth,x,y}=q,r=diam/2;
   const length=side?d:w,stop=(side?w:d)-t;
   check(Math.min(x,length-x,y,q.h-y)>=r+t-eps,'FRONT_EDGE');
   if(!side)check(Math.abs(x-q.exitX)>=q.exitW/2+r-eps,'FRONT_OVERLAP');
   let clear=stop-depth;
   const motor=q.dims?.d??q.magnetDiam??0;
   const body=Math.max(cut,motor*(q.dims?.square?Math.SQRT2:1))/2;
   const vent=q.ventDia/2,reserve=Math.max(q.ventMin,vent/2);
   check(Number.isFinite(body)&&body<=r&&clear>=Math.max(1,reserve)-eps,'FRONT_DEPTH');
   for(const b of q.boards){
     const u1=side?b.z1:b.x1,u2=side?b.z2:b.x2;
     const v1=side?(right?w-b.x1:b.x1):b.z1,v2=side?(right?w-b.x2:b.x2):b.z2;
     const du=same(u1,u2)?t/2:0,dv=same(v1,v2)?t/2:0;
     const margin=Math.max(Math.min(u1,u2)-x,x-Math.max(u1,u2))-du;
     const delta=Math.min(v1,v2)-dv-depth;
     if(margin<body-eps)check(delta>=-eps,'FRONT_BASKET');
     if(margin<=vent+eps)clear=Math.min(clear,delta)
   }
   check(clear>=reserve-eps,'FRONT_DEPTH');
   return clear
 }
 // The physical inlet normal identifies its adjacent run. Project only
 // onto that run, never through an intervening divider to another leg.
 function feed(q,s){
   const {path,opt:{nested,flip}}=s,face=q.driverWall29??'front';
   const local=flip?q.w-q.x:q.x;
   const left=(face==='left')!==flip;
   const index=face==='front'?(nested&&local<q.w/2?3:0):nested?(left?2:0):(left?0:2);
   const a=path[index],b=path[index+1];
   const clamp=(x,u,v)=>Math.max(Math.min(u,v),Math.min(x,Math.max(u,v)));
   const foot=face==='front'?(index===0?{...a}:{x:clamp(q.x,a.x,b.x),z:a.z}):
     {x:a.x,z:clamp(q.x,a.z,b.z)};
   return {face,index,foot}
 }
 function geometry(q){
   scope(q);
   const s=read(q),clear=mounting(q),{path,widths,opt}=s;
   const {face,index,foot}=feed(q,s);
   const {w,d,h,t}=q,H=h-2*t;
   const gross=(w-2*t)*(d-2*t)*H/1e6;
   const wood=q.boards.reduce((v,b)=>v+Math.hypot(b.x2-b.x1,b.z2-b.z1)*H*t/1e6,0);
   const net=gross-wood-q.disp;
   const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
   const segs=path.slice(1).map((v,i)=>{
     const len=distance(path[i],v),area=widths[i]*H/100;
     return {len,area,turnDeg:i>0&&i<widths.length-1?90:0,name:i===widths.length-1?'Устье':'Ход '+(i+1)}
   });
   // Same volume convention as the checked two-lane guide. The magnet
   // displacement is debited once in the fed leg, never at the outlet.
   const segments=segs.map(o=>({...o}));
   segments[index].area-=q.disp*1e4/segments[index].len;
   check(net>0&&segments[index].area>0,'FRONT_DISPLACEMENT');
   const integrated=segments.slice(0,-1).reduce((v,a)=>v+a.len*a.area/1e4,0);
   check(same(integrated,net),'FRONT_VOLUME');
   const sum=items=>items.reduce((v,a)=>v+a.len,0);
   const length=sum(segs),tap=sum(segs.slice(0,index))+distance(path[index],foot);
   const mouth={...path.at(-1),y:h/2},openWidth=q.exitW;
   return {gross,wood,net,isolated:0,chamber:0,clear,openWidth,length,total:length,tap,
     minWidth:Math.min(...widths),bendDeg:90*(widths.length-2),mouth,path,segments,segs,
     tap29:foot,feed3e:{face,u_mm:q.x},frontR3:{...opt,index,integrated},
     warnings:[],invalid:[],error:''}
 }
 function verify(q,g){
   const expected=geometry(q);
   const ok=(a,b)=>check(same(a,b),'FRONT_STALE');
   check(g?.frontR3&&g.segments?.length===expected.segments.length&&
     g.segs?.length===expected.segs.length&&g.path?.length===expected.path.length&&
     g.feed3e?.face===expected.feed3e.face&&!g.axis26&&!g.rog&&!g.error,'FRONT_STALE');
   for(const k of ['length','tap','net','wood','gross','openWidth','isolated','chamber'])ok(g[k],expected[k]);
   for(const k of ['index','flip','nested'])check(g.frontR3[k]===expected.frontR3[k],'FRONT_STALE');
   for(const k of ['width','gap','integrated'])ok(g.frontR3[k],expected.frontR3[k]);
   ok(g.feed3e.u_mm,expected.feed3e.u_mm);
   for(const k of ['x','z'])ok(g.tap29?.[k],expected.tap29[k]);
   for(const k of ['x','y','z'])ok(g.mouth?.[k],expected.mouth[k]);
   for(const [i,v] of expected.path.entries()){
     ok(g.path[i]?.x,v.x);ok(g.path[i]?.z,v.z)
   }
   for(const [i,v] of expected.segments.entries()){
     ok(g.segs[i]?.len,expected.segs[i].len);ok(g.segs[i]?.area,expected.segs[i].area);
     ok(g.segments[i]?.len,v.len);ok(g.segments[i]?.area,v.area)
   }
 }
 return Object.freeze({has,aperture,design,read,geometry,verify});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=QwFrontR3;
