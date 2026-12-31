// SPDX-License-Identifier: AGPL-3.0-only
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=x=>fs.readFileSync(path.join(__dirname,'../src',x+'.inc.js'),'utf8');
const plan=vm.runInNewContext(read('ui/driver-row-r37')+';planRow37');
const drivers=vm.runInNewContext(read('core/drivers')+';Drivers29');
for(let n=2;n<=10;n++)test(n+' drivers: anchor every index and preserve physical order, both axes',()=>{
 for(const vertical of [false,true]){
   const span=n*160+(n+1)*43.125,k=vertical?'y':'x',j=vertical?'x':'y';
   const run=(holes,a)=>plan(holes,vertical?450:span,vertical?span:450,160,vertical,a);
   const pts=Array.from({length:n},(_,i)=>({n:i+1,[k]:123.125+(n-1-i)*203.125,[j]:191+i}));
   const frozen=JSON.stringify(pts);
   for(const h of pts){
     const r=run(pts,h.n);
     assert.equal(r.error,'');
     assert.equal(r.changed,true);
     assert.equal(r.g,43.125);
     assert.deepEqual(Array.from(r.order),pts.map(p=>p.n).reverse());
     for(const p of r.points){
       assert.equal(p[k],pts[p.n-1][k]);assert.equal(p[j],h[j])
     }
     const anchored=run(pts.map(p=>({...p,[k]:p[k]+.5})),h.n);
     assert.equal(anchored.error,'anchor');
     assert.equal(run(r.points,0).changed,false)
   }
   const r=run(pts,0);
   assert(r.points.every(p=>p[j]===225));
   assert.equal(JSON.stringify(pts),frozen)
 }
});
test('800 mm: physical order, clearance and explicit anchor refusal',()=>{
 const pts=[650,330,150].map((x,i)=>({x,y:180,n:i+1}));
 const a=plan(pts,800,410,160,false,0);
 assert.deepEqual(Array.from(a.points,p=>p.x),[640,400,160]);
 assert.equal(a.g,80);
 assert.equal(plan(pts,800,410,160,false,3).error,'anchor');
 assert.equal(pts[2].x,150);
 assert.equal(plan(pts,470,410,160,false,0).error,'fit');
 assert.equal(plan(pts,800,410,160,false,4).error,'invalid');
 assert.equal(plan(pts,800,410,NaN,false,0).error,'invalid')
});
test('left blank datum, wiring unchanged, fractional gaps and idempotence',()=>{
 const holes=[150,603,400].map((x,i)=>({n:i+1,x,y:152}));
 const r=plan(holes,801.387,410,160,false,0);
 const q=drivers.assign({isobaric:'single',twin21:{wire:'series'}},r.points.map(p=>({driverWall29:'left',x:p.x+18,y:p.y+18})));
 assert.equal(q.twin21.wire,'series');
 const pts=drivers.coords(q).map((p,i)=>({x:p.x-18,y:p.y-18,n:i+1}));
 const s=Array.from(pts,p=>p.x).sort((a,b)=>a-b);
 for(const g of [s[0]-80,s[1]-s[0]-160,s[2]-s[1]-160,801.387-s[2]-80])assert(Math.abs(g-80.34675)<1e-10);
 assert.equal(plan(pts,801.387,410,160,false,0).changed,false)
});
