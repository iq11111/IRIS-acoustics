// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const S=require('../src/geometry/panel-shell-r29.cjs');
const seed={w:510,h:390,d:410,t:18,x:212,y:195,diam:275,cut:230,depth:142,flange:6,
  disp:2.5-Math.PI*.115**2*18,vent:false,mount:'front',isobaric:'single',ventMin:0};
const near=(x,y)=>a.ok(Number.isFinite(x)&&Math.abs(x-y)<1e-12,x+' vs '+y);
const vec=(x,y)=>{a.equal(x.length,y.length);x.forEach((v,i)=>near(v,y[i]))};
const v=xyz=>xyz.reduce((x,y)=>x*y,1);
const initial=[.510,.390,.410],inside=[.474,.354,.374];
function verify(g){
 vec(g.inside,inside);
 near(g.gross,v(inside));near(g.net,v(inside)-seed.disp/1000);
 vec(g.seat.center,[.194,.177,-.018]);near(g.seat.gap,.250);
 near(g.seat.motorEnd,.124);near(g.seat.depth,.018);
 const blocks=Object.values(g.boards),bore=Math.PI*.115**2,land=Math.PI*.1375**2;
 const hole=bore*Math.min(.018,g.wall.front)+land*Math.max(0,g.wall.front-.018);
 near(g.seat.cut_m3,hole);
 near(g.seat.ring_m3,Math.max(0,.018-g.wall.front)*(land-bore));
 near(blocks.reduce((n,b)=>n+b.solid_m3,0)+g.gross+hole,v(g.outer));
 const all=[...blocks,{min:[0,0,0],max:inside}];
 for(const [i,b] of all.entries()){
   for(const c of all.slice(i+1)){
     const overlap=b.min.map((x,k)=>Math.min(b.max[k],c.max[k])-Math.max(x,c.min[k]));
     a.ok(Math.min(...overlap)<=1e-12)
   }
 }
 for(const [i,key] of S.faces.entries()){
   const n=i>>1,board=g.boards[key];
   near(board.size[n],g.wall[key]);
   near(i%2?board.min[n]:board.max[n],i%2?inside[n]:0)
 }
}
for(const [i,face] of ['left','right','top','bottom','front','back'].entries()){
 test(face+' outward 18 → 10 / 24, pinned inside, no double counting',()=>{
   for(const t of [10,24]){
     const delta=(t-18)*.001,x=i>>1;
     const q=Object.freeze({...seed}),input=Object.freeze({[face]:t}),g=S.geometry(q,input);
     verify(g);
     vec(g.outer,initial.map((u,k)=>u+(k===x?delta:0)));
     vec(g.lo,[-.018,-.018,-.018].map((u,k)=>u-(i===k*2?delta:0)));
     vec(g.hi,[.492,.372,.392].map((u,k)=>u+(i===k*2+1?delta:0)));
     vec(g.seat.local,[.212+(i===0?delta:0),.195+(i===2?delta:0)]);
     vec(S.geometry(q,{}).outer,initial)
   }
 })
}
test('asymmetric seams and independent through bore, seat and back clearance',()=>{
 const doc=JSON.parse(JSON.stringify({schema:S.schema,base:{format:'iris.box-project',params:seed},
  panels_mm:{left:10,right:24,top:13.5,bottom:21,front:24,back:10}}));
 const {q,mm}=S.read(doc,d=>d.params),g=S.geometry(q,mm);
 verify(g);vec(g.outer,[.508,.3885,.408]);vec(g.seat.local,[.204,.1905]);
 vec(g.boards.left.size,[.010,.354,.374]);vec(g.boards.top.size,[.508,.0135,.374]);
 vec(g.boards.front.size,[.508,.3885,.024]);near(g.seat.rebate,.006);
 near(g.seat.ring,0);
 const q2={...q,w:514,h:394,d:414,t:20,x:214,y:197,depth:144};
 near(S.geometry(q2,mm).wall.right,.024);
 near(S.geometry(q2,{}).wall.right,.020)
});
test('strict shape and placement guards including invalid serialized inputs',()=>{
 for(const x of [{bad:10},{left:'10'},{top:0},{right:NaN},{bottom:Infinity},{front:24.0001},{back:91},null,[]])
   a.throws(()=>S.geometry(seed,x),/wall\./);
 for(const x of [{driverWall29:'top'},{vent:true},{brace:2},{twin21:{}},{contour29:{}},{fold:'qw'},
  {mount:'rear'},{isobaric:'series'},{shape29:{}},{x:140},{y:20},{depth:392},{ventMin:251},{cut:0},{disp:64}])
   a.throws(()=>S.geometry({...seed,...x},{}),/wall\./);
 for(const doc of [{},{schema:'iris.sealed-panels/2'},null,{schema:S.schema,panels_mm:{},base:{format:'iris.box-project'},extra:1}])
   a.throws(()=>S.read(doc,()=>seed),/wall\./)
});
test('projected hit on six near faces and miss outside',()=>{
 for(const side of [-1,1])for(const elevation of [-1,1]){
   const P=(x,y,z)=>[20+side*(x*.8+z*.6),10+elevation*(.6*x-.8*z)*side*.6+y*.8];
   for(const [i,k] of [side>0?'right':'left',elevation>0?'top':'bottom',side>0?'front':'back'].entries()){
     const target=[255,195,205];target[i]=[seed.w,seed.h,seed.d][i]*(S.faces.indexOf(k)%2);
     a.equal(S.pick(seed,P,...P(...target)),k)
   }
   a.equal(S.pick(seed,P,-9999,1300),null)
 }
});
test('free sealed low-frequency reference with the same seating datum',()=>{
 const Project=require('../src/core/sealed-project.cjs');
 const q={...require('./panel-shell-r29.json').params};
 const r=Project.solveProject(q);
 const net=.474*.354*.374-.0025+Math.PI*.115**2*.018;
 near(r.volume.net_m3,net);near(r.volume.gross_m3,.474*.354*.374);
 near(r.alignment.fc_Hz,36*Math.sqrt(1+.038/net));
 for(const face of S.faces)for(const t of [10,24]){
   const g=S.geometry(q,{[face]:t});
   near(g.net,net);
   near(g.seat.local[0]-g.wall.left,.194);
   near(g.seat.local[1]-g.wall.top,.177);
   near(g.seat.depth,.018);
   near(g.seat.gap,.25)
 }
});
