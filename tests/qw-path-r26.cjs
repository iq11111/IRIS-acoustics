// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {test}=require('node:test'),assert=require('node:assert/strict');
const {sample,near}=require('./qw-front-fixture.cjs'),{source}=require('./rogozhin-fixture.cjs');
const project=require('../src/core/wave-project.cjs'),F=require('../src/geometry/qw-front.cjs');
const parts=['core/measurement.01.inc.js','core/line.03.inc.js','geometry/driver-wall.01.inc.js',
  'geometry/elbow.inc.js','geometry/dock.01.inc.js','ui/qw-front.inc.js'];
const plot=fs.readFileSync(path.join(__dirname,'../src/ui/plot.01.inc.js'),'utf8');
const section=plot.slice(plot.indexOf('const QwSection22='),plot.indexOf('const summary=(q,r)'));
const {reflect,verify,trace,read}=vm.runInNewContext(section+'\n;'+parts.map(k=>fs.readFileSync(path.join(__dirname,'../src',k),'utf8')).join('\n;')+
  '\n;({reflect:QwMirror23.reflected,verify:QwMirror23.verify,trace:traceMaze,read:QwSection22.read})',
  {QwFrontR3:F,document:{documentElement:{lang:'en'}}});
function turn(){
  return source({w:582.14,h:410,d:876.1,t:18,free:true,x:207,y:205,angle:21,exitSide:'left',
    exitW:196.53,exitZ:759.835,walls:[],vent:false,boards:[
      {x1:18,z1:223.52,x2:476.14,z2:223.52},
      {x1:214.52,z1:438.05,x2:564.14,z2:438.05},
      {x1:18,z1:652.57,x2:367.62,z2:652.57}]});
}
const {checkBody}=require('./qw-front-fixture.cjs'),W=require('../src/core/waveguide.cjs'),oracle=require('./wave-oracle.cjs');
const move=q=>reflect(q,false,true);
function pair(q){
 const raw=JSON.stringify(q),b=move(q),g=trace(q),h=trace(b);
 assert.equal(JSON.stringify(q),raw);
 for(const k of Object.keys(q))if(!['boards','exitSide','exitX'].includes(k))assert.equal(b[k],q[k],k);
 for(const [i,c] of b.boards.entries())for(const j of ['1','2']){
   near(c['x'+j]+q.boards[i]['x'+j],q.w);
   assert.equal(c['z'+j],q.boards[i]['z'+j]);
 }
 // R3 constructs reflected X by native subtraction. Only these derived
 // coordinates can differ by a few binary ulps after decimal restoration.
 const back=move(b);
 if(q.exitSide!=='front')assert.equal(JSON.stringify(back),raw);
 else{
   const eps=4*Number.EPSILON*q.w;
   near(back.exitX,q.exitX,eps);
   for(const [i,c] of back.boards.entries())for(const k of ['x1','x2'])near(c[k],q.boards[i][k],eps);
   assert.equal(JSON.stringify({...back,boards:q.boards,exitX:q.exitX}),raw)
 }
 verify(q,g,h,false,b);
 const a=project.fromEffective(q,g),z=project.fromEffective(b,h);
 assert.deepEqual(a.listener,z.listener);assert.deepEqual(a.driver,z.driver);
 near(g.net,h.net);near(g.length,h.length);
 const l=project.project(q,g),r=project.project(b,h);
 near(l.quarter,q.speed*250/g.length);near(l.quarter,r.quarter);
 assert(l.rows.some((v,i)=>Math.abs(v.spl-r.rows[i].spl)>.01));
 assert.throws(()=>verify(q,g,h)); // Whole-cabinet mode still demands identical taps.
 return {b,h,g}
}
test('D28-04 | asymmetric meander, fixed off-axis driver and clear turn area',()=>{
 const q=turn(),{g,h,b}=pair(q);
 near(g.tap,189);near(h.tap,351.61113480350815,1e-6);
 near(read(q,g).min.area,88*374/100);
 near(read(b,h).min.area,88*374/100);
 near(g.net,(546.14*840.1-(458.14+349.62+349.62)*18)*374/1e6-q.disp,1e-7);
 assert.throws(()=>verify(q,g,h,false,{...b,x:b.x+.01}));
 assert.throws(()=>verify(q,g,{...h,tap:h.length},false,b));
 assert.throws(()=>verify(q,g,{...h,openWidth:h.openWidth-1},false,b));
 assert.throws(()=>verify(q,g,{...h,segments:[{...h.segments[0],area:0},...h.segments.slice(1)]},false,b));
});
test('D28-04 | two and four run front returns, both hands, independent feeds and complex network',()=>{
 let count=0,worst=0;
 for(const [src,dst] of [['outer','outlet'],['before','after'],['side-return','side-start']])for(const flipped of [true,false]){
   const {q,goal}=sample(src,flipped),t=sample(dst,!flipped);
   const {g,h,b}=pair(q);
   near(g.tap,goal.tap);near(h.tap,t.goal.tap);near(h.mouth.x,t.goal.mouth[0]*1000);
   near(read(b,h).min.area,Math.min(...t.goal.clear)*1e4);
   const input=project.fromEffective(b,h,t.input.frequencies_Hz,true),body=W.solve(input);
   checkBody(body,t.goal);
   const stats=oracle.check('front',input,body);
   count+=stats.checks;worst=Math.max(worst,stats.maxFraction);
   assert(stats.maxFraction<1);
 }
 console.log('Independent front calculations',count,'maxFraction',worst)
});
test('D28-04 | invalid mirrored flange, template and unrecognised path do not mutate the source',()=>{
 const {q}=sample('edge'),raw=JSON.stringify(q);
 assert.throws(()=>F.geometry(move(q)),e=>e.code==='FRONT_OVERLAP');
 assert.equal(JSON.stringify(q),raw);
 for(const patch of [{free:false},{shape29:{}},{twin21:true},{boards:[]},{brace:.1}]){
   assert.throws(()=>move({...turn(),...patch}))
 }
});
