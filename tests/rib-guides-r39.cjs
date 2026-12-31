// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=x=>fs.readFileSync(path.join(__dirname,'../src/ui',x+'.inc.js'),'utf8');
const view=read('view.03');
const code=read('driver-guides-r35').split('const DriverGuides35=')[0]+view.slice(view.indexOf('function portRibLayout'),view.indexOf('function alignPortRibs'))+
 read('rib-guides-r39').split("$('model3d').risRib39")[0]+';RibGuides39.candidate';
const pick=vm.runInNewContext(code),q={px:351,py:245,sw:300,sh:100,ribDir:'v',ribCount:2,ribT:18,ribH:100,ribX:291,ribX2:411};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
function check(o,axes,gaps){
 assert.ok(o.valid);assert.deepEqual(Array.from(o.axes),axes);
 assert.deepEqual(Array.from(o.clear),gaps);
 near(o.clear.reduce((u,v)=>u+v),300-18*axes.length)
}
test('offset origin, both grips, true gaps and independent move',()=>{
 check(pick(q,'ribX',291,true,false,1,false),[291,411],[81,102,81]);
 for(const [key,x] of [['ribX',301],['ribX2',401]]){
   check(pick(q,key,x,true,false,1,false),[301,401],[91,82,91]);
   check(pick(q,key,x,true,true,1,false),[298,404],[88,88,88])
 }
 check(pick(q,'ribX',301,false,false,1,false),[301,411],[91,92,81]);
 check(pick(q,'ribX2',401,false,false,1,false),[291,401],[81,92,91]);
 assert.equal(q.ribX,291);assert.equal(q.ribX2,411)
});
test('horizontal, opposite active grip, arbitrary thickness and off-centre slot',()=>{
 for(const t of [1,9,18,23.5])for(const dx of [28,55,112]){
   const s={...q,sw:100,sh:300,ribDir:'h',ribT:t,ribX:185,ribX2:305};
   for(const i of [0,1]){
     const r=pick(s,i?'ribX2':'ribX',245+dx*(i?1:-1),true,false,1,false);
     assert.ok(r.valid);near(r.clear[0],150-dx-t/2);near(r.clear[1],2*dx-t);near(r.clear[2],r.clear[0])
   }
 }
});
test('one centred divider, pair, CSS acquisition/retention and free override',()=>{
 for(const scale of [.25,.5,1,2]){
   for(const [s,x] of [[{...q,ribCount:1},351],[q,298]]){
     for(const [px,held,locked] of [[5,false,true],[5.01,false,false],[8,true,true],[8.01,true,false]]){
       const raw=x+px/scale,o=pick(s,'ribX',raw,true,true,scale,held);
       assert.equal(o.locked,locked);near(o.axes[0],locked?x:raw);
       near(pick(s,'ribX',raw,true,false,scale,held).axes[0],raw)
     }
   }
 }
});
test('no clipping, crossing, or rescue by a nearby snap at small scale',()=>{
 for(const linked of [false,true])for(const [k,x] of [['ribX',210],['ribX2',492],['ribX',394],['ribX2',308],['ribX',NaN]]){
    const r=pick(q,k,x,linked,true,.02,true);
    assert.ok(!r.valid&&!r.locked)
 }
 for(const [k,x] of [['ribX',342],['ribX2',360]])assert.ok(!pick(q,k,x,true,false,1).valid);
 near(pick(q,'ribX',210.1,true,false,1).clear[0],.1);
 assert.equal(pick(q,'ribX',210.1,true,false,1).valid,true);
 assert.equal(pick(q,'ribX',210.099,true,false,1).valid,false)
});
test('blocked equal target leaves legal independent position unchanged',()=>{
 const s={...q,ribX2:314};
 const r=pick(s,'ribX',295,false,true,1);
 assert.ok(!r.locked&&r.valid);near(r.clear[1],1)
});
test('single-path SI adapter stays excluded',()=>{
 const D=require('../src/core/duct-project.cjs');
 assert.equal(D.accepts({...q,vent:true,slot:true,isobaric:'single',rib:true}),false)
});
