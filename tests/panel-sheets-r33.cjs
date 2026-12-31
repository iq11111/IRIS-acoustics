// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const shell=require('../src/geometry/panel-shell-r29.cjs');
const sheets=require('../src/geometry/panel-sheets-r33.cjs');
const {solveProject}=require('../src/core/vented-project.cjs');
const q=require('./panel-shell-r29.json').params;
const near=(x,y)=>a.ok(Number.isFinite(x)&&Math.abs(x-y)<1e-12*Math.max(1,Math.abs(y)),x+' vs '+y);
const mm=(actual,expected)=>{a.equal(actual.length,expected.length);actual.forEach((x,i)=>near(x,expected[i]/1000))};
const spec={left:10,right:24,top:12,bottom:20,front:24,back:22};
const control={
 front:[508,386,'left right top bottom',[10,24,12,20]],
 back:[508,386,'right left top bottom',[24,10,12,20]],
 left:[374,354,'back front top bottom',[0,0,0,0]],
 right:[374,354,'front back top bottom',[0,0,0,0]],
 top:[508,374,'left right back front',[10,24,0,0]],
 bottom:[508,374,'left right front back',[10,24,0,0]]
};
function check(g,settings){
 const before=JSON.stringify(g),doc=sheets.collect(g,q);
 a.equal(JSON.stringify(g),before);
 a.deepEqual(doc.parts.map(p=>p.face),Object.keys(control));
 let sum=0;
 for(const p of doc.parts){
   const [w,h,adj,insets]=control[p.face];
   mm([p.W,p.H,p.t],[w,h,settings[p.face]]);
   a.equal(p.edges.join(' '),adj);
   mm(p.joints,insets);
   // Every butt joint has one covering face; the uncovered panel ends at it.
   p.edges.forEach((id,i)=>{
     const mate=doc.parts.find(z=>z.face===id),slot=mate.edges.indexOf(p.face);
     a.ok(slot>=0);
     if(p.joints[i]>0){near(p.joints[i],mate.t);near(mate.joints[slot],0)}
     else near(mate.joints[slot],p.t)
   });
   for(const o of p.holes){
     near(o.u+o.oppositeU,p.W);near(o.v+o.oppositeV,p.H);
     a.ok(Math.min(o.u,o.v,o.oppositeU,o.oppositeV)>=o.r);
   }
   near(g.boards[p.face].solid_m3*720,p.kg);
   sum+=p.kg;
 }
 near(sum+doc.seat.ringKg,doc.kg);
 const volume=.508*.386*(.374+(settings.front+22)/1000)-.474*.354*.374;
 const cut=Math.PI*(.115**2*.018+.1375**2*(settings.front-18)/1000);
 const port=doc.tube?Math.PI*.038**2*settings[doc.tube.face]/1000:0;
 near(doc.kg,(volume-cut-port)*720);
 return doc
}
test('sealed butt joints, actual front thickness, spacer and recess accounting',()=>{
 for(const front of [10,18,24]){
   const settings={...spec,front};
   const doc=check(shell.geometry(q,settings),settings);
   const o=doc.parts[0].holes[0];
   mm([o.u,o.v,o.oppositeU,o.oppositeV,2*o.r],[204,189,304,197,230]);
   mm([doc.seat.ring,doc.seat.rebate,doc.seat.depth],[Math.max(18-front,0),Math.max(front-18,0),18]);
   near(doc.seat.ringKg,Math.PI*(.1375**2-.115**2)*doc.seat.ring*720);
   a.equal(doc.tube,null);
 }
});
for(const [face,x,y,u,v] of [
 ['front',425,136,417,130],['back',425,136,91,130],
 ['left',273,136,119,118],['right',273,136,255,118],
 ['top',198,283,190,109],['bottom',198,283,190,265]
])test(face+' outside view, complementary edges, actual tube stock',()=>{
 const g=shell.vented({...q,vent:true,portWall26:face,px:x,py:y},spec,solveProject,1400);
 const doc=check(g,spec),p=doc.parts.find(t=>t.face===face),o=p.holes.find(h=>h.type==='port');
 mm([o.u,o.v,2*o.r],[u,v,76]);
 a.equal(doc.parts.flatMap(t=>t.holes).length,2);
 mm([2*doc.tube.r,2*doc.tube.R,doc.tube.reach,doc.tube.length],[70,76,156,156+spec[face]]);
 near(doc.tube.kg,1400*Math.PI*(.038**2-.035**2)*(.156+spec[face]/1000))
});
test('missing density never becomes zero mass, inconsistent slab not issued',()=>{
 const g=shell.geometry(q,spec),doc=sheets.collect(g,{});
 a.equal(doc.kg,null);
 a.ok(doc.parts.every(x=>x.kg===null));
 g.boards.front.solid_m3+=.000001;
 a.throws(()=>sheets.collect(g,q),/wall.invalid/)
});
