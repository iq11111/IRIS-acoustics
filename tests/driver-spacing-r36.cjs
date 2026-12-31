// SPDX-License-Identifier: AGPL-3.0-only
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=x=>fs.readFileSync(path.join(__dirname,'../src',x+'.inc.js'),'utf8');
const guide=read('ui/driver-guides-r35');
const G=vm.runInNewContext(guide.split('const DriverGuides35=')[0]+';GuideMath35');
const ident={a:1,b:0,c:0,d:1};

function pick(xs,rawX,opt={},guard=()=>true){
 return G.choose({raw:[rawX,182],span:[800,410],margin:81,diam:160,
   others:xs.map((x,i)=>({x,y:180,n:i+1})),projection:ident,enabled:true,...opt},guard)
}
const lengths=r=>Array.from(r.match.groups,g=>[g.kind,g.count,g.len]);
const intervals=r=>Array.from(r.match.groups,g=>Array.from(g.parts,p=>[p.a,p.b]));
test('800 mm blank: two different equalities vs four equal distances',()=>{
 const r=pick([650,150],403);
 assert.deepEqual([...r.point],[400,180]);
 assert.deepEqual(lengths(r),[['gaps',2,90],['fields',2,70]]);
 assert.deepEqual(intervals(r),[[[230,320],[480,570]],[[0,70],[730,800]]]);
 const uniform=pick([160,640],397);
 assert.deepEqual(lengths(uniform),[['all',4,80]]);
 assert.deepEqual(intervals(uniform),[[[0,80],[240,320],[480,560],[720,800]]]);
});
test('pair: reflected margins, equal fields + gap, partial match and reverse',()=>{
 assert.deepEqual(lengths(pick([150],647)),[['fields',2,70]]);
 assert.deepEqual(lengths(pick([650],151)),[['fields',2,70]]);
 assert.deepEqual(lengths(pick([160],402,{span:[560,410]})),[['all',3,80]]);
 assert.deepEqual(lengths(pick([400],161)),[['mixed',2,80]]);
});
test('vertical row on a side blank, offset from the box origin',()=>{
 const v=pick([],0,{span:[410,836],bounds:[[18,392],[18,818]],raw:[201,415],
   others:[{x:198,y:168,n:2},{x:198,y:668,n:1}]});
 assert.equal(v.match.i,1);
 assert.deepEqual([...v.point],[198,418]);
 assert.deepEqual(intervals(v),[[[248,338],[498,588]],[[18,88],[748,818]]]);
});
test('five drivers in arbitrary order, extension and retained target',()=>{
 const span=[1240,410];
 const r=pick([810,150,1030,370],593,{span});
 assert.deepEqual([...r.point],[590,180]);
 assert.deepEqual(lengths(r),[['gaps',4,60]]);
 assert.deepEqual(lengths(pick([150,370],586,{span})),[['gaps',2,60]]);
 assert.deepEqual(lengths(pick([1030,810],594,{span})),[['gaps',2,60]]);
 assert.equal(pick([150,370],597,{span,held:r.held}).point[0],590);
 assert.equal(pick([150,370],599,{span,held:r.held}).point[0],599);
 assert.equal(pick([150,370],596,{span}).match,undefined);
 const zoom={a:2,b:0,c:0,d:2};
 assert.equal(pick([150,370],593,{span,projection:zoom}).point[0],593);
 assert.equal(pick([150,370],592,{span,projection:zoom}).point[0],590);
});
test('ten: every moving index, row sorted by physical position, no mutation',()=>{
 const centres=[1520,320,120,1920,1120,520,1720,720,1320,920];
 for(const x of centres){
   const others=centres.map((u,i)=>({x:u,y:180,n:i+1})).filter(p=>p.x!==x);
   const original=JSON.stringify(others);
   const r=pick([],x+3,{others,span:[2040,410]});
   assert.deepEqual([...r.point],[x,180]);
   assert.deepEqual(lengths(r),[['all',11,40]]);
   assert.equal(JSON.stringify(others),original);
 }
});
test('disabled, off-row, obstructed, competing and invalid positions',()=>{
 const span=[1240,410],xs=[150,370],first=pick(xs,593,{span});
 const off=pick(xs,593,{span,held:first.held,enabled:false});
 assert.deepEqual([...off.point],[593,182]);
 assert.equal(off.match,undefined);
 assert.equal(pick(xs,593,{span,raw:[593,189]}).match,undefined);
 assert.equal(pick([],403,{others:[{x:150,y:180,n:1},{x:650,y:198,n:3}]}).match,undefined);
 const blocked=pick(xs,593,{span},x=>x!==590);
 assert.equal(blocked.point[0],593);assert.equal(blocked.match,undefined);
 // Occluding flange centre is >160 from both neighbours, but clips the comparison line.
 const obstacles=[{x:150,y:180},{x:750,y:180},{x:300,y:250}];
 assert.equal(G.measures(0,450,180,obstacles,160,[[0,800],[0,410]]),null);
 const r=pick(xs,593,{span:[1188,410],held:first.held});
 assert.equal(r.point[0],590);
});
