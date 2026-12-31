// SPDX-License-Identifier: AGPL-3.0-only
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=x=>fs.readFileSync(path.join(__dirname,'../src',x+'.inc.js'),'utf8');
const guide=read('ui/driver-guides-r35');
const G=vm.runInNewContext(guide.split('const DriverGuides35=')[0]+';GuideMath35');
const ident={a:1,b:0,c:0,d:1};
function pick(x,y,opt={},guard=()=>true){
 return G.choose({raw:[x,y],span:[510,390],diam:275,margin:155.5,others:[],projection:ident,enabled:true,...opt},guard)
}
const eq=(out,x,y)=>assert.deepEqual([...out.point],[x,y]);
test('R35 local axes, endpoints and disabled mode',()=>{
 eq(pick(250,178),255,178);eq(pick(225,197),225,195);eq(pick(258,193),255,195);
 eq(pick(153,237),155.5,234.5);eq(pick(358,156),354.5,155.5);
 eq(pick(258,193,{enabled:false}),258,193);
 eq(pick(200,225),200,225);
});
test('R35 pixel thresholds and release under zoom and shear',()=>{
 for(const s of [.125,.5,1,2,4]){
   const projection={a:s,b:0,c:0,d:s},opt={projection,diam:80,margin:58};
   eq(pick(255+5.1/s,195,opt),255+5.1/s,195);
   const a=pick(255+4.9/s,195,opt);eq(a,255,195);
   eq(pick(255+8/s,195,{...opt,held:a.held}),255,195);
   eq(pick(255+8.1/s,195,{...opt,held:a.held}),255+8.1/s,195)
 }
 // y direction (3,4), perpendicular (4,-3)/5. x direction (2,0).
 // At 1/8 scale leaving the centre can already enter the right edge.
 eq(pick(319.8,195,{projection:{a:.125,b:0,c:0,d:.125}}),354.5,195);
 const projection={a:2,b:0,c:3,d:4};
 assert.deepEqual([...G.scale(projection)],[1.6,4]);
 eq(pick(258,196,{projection}),255,195);
 eq(pick(259,197,{projection}),259,197);
 eq(pick(258,196,{projection:{a:0,b:0,c:1,d:0}}),258,196)
});
test('R35 deterministic competing targets and independent latches',()=>{
 const opt={others:[{x:262,y:700,n:2}]};
 const a=pick(255,192,opt);
 eq(pick(261,206,{...opt,held:a.held}),255,206);
 eq(pick(264,206,{...opt,held:a.held}),262,206);
 eq(pick(258.5,192,opt),255,195);
 eq(pick(261,191,{...opt,held:a.held,enabled:false}),261,191)
});
test('R35 rim alignment, not a claim of zero radial gap',()=>{
 const spec={span:[850,450],margin:137.5,others:[{x:212,y:195,n:1}]};
 const valid=(x,y)=>Math.hypot(x-212,y-195)>=275;
 eq(pick(490,196,spec,valid),487,195);
 eq(pick(489,222,spec,valid),487,225);
 assert.equal((Math.hypot(275,30)-275).toFixed(2),'1.63');
 eq(pick(488,224,spec,(x,y)=>x!==487||y!==225),487,224);
 eq(pick(488,224,spec,()=>false),488,224)
});
test('R35 mounting guards reuse actual side and group datums',()=>{
 const code=['geometry/elbow','core/radiator.01','core/drivers','geometry/driver-wall.01'].map(read).join('\n;');
 const {DW29,Drivers29}=vm.runInNewContext(code+';({DW29,Drivers29})');
 const q={...require('./panel-shell-r29.json').params,driverWall29:'left',d:555};
 assert.equal(DW29.border(q),155.5);
 assert.equal(DW29.problem({...q,x:155.5}),'');
 assert.ok(DW29.problem({...q,x:155}));
 const pair={...q,d:850,twin21:{driverWall29:'left',x:625,y:220,wire:'parallel'}};
 assert.equal(DW29.groupBorder(pair),137.5);
 assert.equal(DW29.problem(Drivers29.move(pair,1,{x:487,y:195})),'');
 assert.ok(DW29.problem(Drivers29.move(pair,1,{x:486,y:195})));
 assert.equal(pair.twin21.x,625)
});

test('R40 invalid raw positions release both locks instead of snapping back',()=>{
 const legal=(x,y)=>x>=155.5&&y>=155.5;
 const latch=pick(156,200,{},legal);eq(latch,155.5,195);
 const rejected=pick(154,200,{held:latch.held},legal);
 eq(rejected,154,200);
 assert.equal(rejected.held.length,0);
 assert.ok(rejected.guides.every(g=>g===null));
 eq(pick(162,201,{held:rejected.held},legal),162,201);
 // The same rule applies when the nearest legal rim would conceal overlap.
 const opt={span:[850,450],margin:137.5,others:[{x:212,y:195,n:1}]};
 eq(pick(486,195,opt,(x,y)=>Math.hypot(x-212,y-195)>=275),486,195)
});
test('R40 exact pixel thresholds and Ctrl release with a competing centre',()=>{
 const opt={others:[{x:262,y:700,n:2}]};
 const first=pick(250,190,opt);eq(first,255,195);
 const held=pick(263,203,{...opt,held:first.held});eq(held,255,195);
 const off=pick(263,203,{...opt,held:held.held,enabled:false});eq(off,263,203);
 eq(pick(263,203,{...opt,held:off.held}),262,203)
});
