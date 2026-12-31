// SPDX-License-Identifier: AGPL-3.0-only
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=x=>fs.readFileSync(path.join(__dirname,'../src',x+'.inc.js'),'utf8');
const guide=read('ui/driver-guides-r35');
const G=vm.runInNewContext(guide.split('const DriverGuides35=')[0]+';GuideMath35');
const ident={a:1,b:0,c:0,d:1};

const parts=['geometry/elbow','core/oval','core/bell-mouth','core/box.01',
 'core/radiator.01','core/measurement.01','core/drivers','geometry/driver-wall.01','ui/box-turn','ui/pipe-guides-r38'];
const script=parts.map(name=>{
 const text=read(name);
 if(name==='core/box.01')return text.slice(text.indexOf('function multi20('),text.indexOf('function parallelPorts20('));
 if(name==='ui/pipe-guides-r38')return text.split('PipeGuides38.attach(')[0];
 return text
}).join('\n;')+';({P:PipeGuides38,B:Bell29})';
const {P,B}=vm.runInNewContext(script,{VentedProject:require('../src/core/vented-project.cjs'),
 irisLanguage:{term:k=>k,english:false}});
const q={...require('./panel-shell-r29.json').params,w:800,h:520,d:420,t:18,
 diam:160,cut:126,depth:88,x:145,y:140,vent:true,slot:false,pd:70,pl:180,px:150,py:360,
 portWall26:'front',tubeId28:1};
const t={portWall26:'front',px:650,py:360,pd:100,pl:200,tubeId28:3};
const many={...q,ports20:[t,{...t,px:480,py:315,pd:80,pl:190,tubeId28:2}]};
function near(a,b){assert(Math.abs(a-b)<1e-8,a+' vs '+b)}
function pick(raw,others,diam,opt={}){
 return G.choose({raw,span:[800,520],margin:diam/2+18,diam,others,projection:ident,enabled:true,...opt},()=>true)
}
test('R38 | bore, external flange and exact wall limit',()=>{
 assert.equal(B.bore(q),76);near(B.rim(q),41.3);near(B.margin(q,18),56);
 assert(P.supported(q));assert(P.supported(many));
 assert(P.problem({...q,px:55.99}));assert(!P.problem({...q,px:56}));
 assert(P.problem({...q,pl:402}));assert(P.problem({...q,px:150,py:160}));
 assert(P.problem(P.moved(many,2,150,360)));
 assert(!P.problem(P.moved(many,2,391.15,360)));
});
test('R38 | real motor depth, axial overlap only and square corners',()=>{
 const nearMotor={...q,px:280,py:140,dims:{d:210,e:20}};
 assert.equal(P.problem(nearMotor),'pipe.motor');
 assert(!P.problem({...nearMotor,pl:67}));
 assert.equal(P.problem({...nearMotor,px:260,py:255,dims:{d:210,e:20,square:true}}),'pipe.motor')
});
test('R38 | ID and order survive edits, unsupported shapes stay out',()=>{
 const orig=JSON.stringify(many),b=P.moved(many,2,391.15,360);
 assert.equal(JSON.stringify(many),orig);
 assert.equal(b.ports20[0],t);
 assert.deepEqual({...b.ports20[1]},{...many.ports20[1],px:391.15,py:360});
 for(const patch of [{brace:true},{shape29:{}},{slot:true},{ph29:50},{flare29:{in:5}},
   {stiffeners:[{}]},{ports20:[{...t,portWall26:'back'}]},{ports20:[{...t,flare29:{out:10}}]}])
   assert(!P.supported({...q,...patch}))
});
test('R38 | unequal flange clearances in both axes and extension',()=>{
 const others=[{n:1,x:150,y:360,r:41.3},{n:3,x:650,y:360,r:59}];
 const h=pick([394,362],others,94.4);
 near(h.point[0],391.15);near(h.point[1],360);
 assert.equal(h.match.groups[0].count,2);
 near(h.match.groups[0].len,152.65);
 const v=pick([362,394],others.map(d=>({...d,x:d.y,y:d.x})),94.4,{span:[520,800]});
 near(v.point[1],391.15);near(v.match.groups[0].len,152.65);
 const e=pick([493,363],[others[0],{n:3,x:320,y:360,r:59}],94.4);
 near(e.point[0],495.9);near(e.match.groups[0].len,69.7)
});
test('R38 | neighbouring rim vs centre, latch and temporary bypass',()=>{
 const a=[{n:0,x:145,y:140,r:80}];
 const r=pick([403,262],a,82.6);near(r.point[0],400);near(r.point[1],261.3);
 near(pick([403,258],a,82.6).point[1],260);
 near(pick([403,255],a,82.6,{held:r.held}).point[1],261.3);
 near(pick([403,262],a,82.6,{held:r.held,enabled:false}).point[1],262)
});
