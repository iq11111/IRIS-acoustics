// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const file=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const measurement=file('core/measurement.01.inc.js'),plot=file('ui/plot.01.inc.js');
const {read,badge,details,Maze,axis}=vm.runInNewContext(
  file('geometry/maze.01.inc.js')+'\n'+measurement.slice(measurement.indexOf('function qwLayout26'),measurement.indexOf('function traceMaze(p)'))+
  plot.slice(plot.indexOf('const QwSection22='),plot.indexOf('const summary=(q,r)'))+
  '\n;({...QwSection22,Maze,axis:qwAxis26})',{document:{documentElement:{lang:'en'}},Locales28:vm.runInNewContext(file('ui/locale28.inc.js')+';createLocales28')(file('ui/locale28.json'))});
const {sample}=require('./qw-front-fixture.cjs'),{layout,source}=require('./rogozhin-fixture.cjs');
const adapter=require('../src/core/wave-project.cjs');
const near=(a,b)=>assert(Number.isFinite(a)&&Math.abs(a-b)<1e-8,a+' vs '+b);
const base=()=>source({w:600,d:240,h:340,t:20,free:true,boards:[],exitSide:'right',exitW:200,exitZ:120,x:160,y:150,sd:400});

test('Straight and L ducts use clear dimensions, not displacement-corrected area or the target ratio',()=>{
  const q=base(),g=axis(q),v=read(q,g);
  near(v.h,300);near(v.min.w,200);near(v.min.area,600);near(v.ratio,1.5);
  assert(g.segments[0].area<600);
  const elbow={...q,d:490,exitZ:370,boards:[{x1:270,z1:20,x2:270,z2:270},{x1:280,z1:260,x2:580,z2:260}]};
  const e=read(elbow,axis(elbow));
  near(e.first.w,240);near(e.first.area,720);near(e.last.area,600);
  assert(e.narrowed);near(e.min.w,200);
});
test('Actual alternating panel gaps, mirrored mounting, partly closed mouth, unrecognised route',()=>{
  const q={...base(),d:680,exitZ:560,boards:[{x1:20,x2:500,z1:230,z2:230},{x1:210,x2:580,z1:450,z2:450}]};
  // Independent ruler: three 200 mm runs, 80 and 190 mm side gaps.
  const g={length:1300,openWidth:200,segments:[{area:1}]};
  for(const p of [q,{...q,exitSide:'left',boards:q.boards.map(b=>({...b,x1:600-b.x1,x2:600-b.x2})).reverse()}]){
    const v=read(p,g);
    near(v.first.area,600);near(v.last.area,600);near(v.min.w,80);near(v.min.area,240);near(v.ratio,.6);
    assert.equal(v.min.kind,'turn');assert.equal(v.min.i,1);assert.match(details(v),/turn 1/);
    near(read({...p,sd:120},g).ratio,2);
  }
  const obstructed=read(q,{...g,openWidth:43});
  near(obstructed.min.area,129);assert.equal(obstructed.min.kind,'mouth');
  assert.equal(read({...q,boards:[{...q.boards[0],z2:251}]},g).error,'layout');
});
test('Stepped template distinguishes a real throat from monotonically increasing widths',()=>{
  const q={...base(),free:false,d:620,walls:[{z:180,gap:180},{z:400,gap:80}],flare:'wide'};
  const v=read(q,Maze.structure(q));
  near(v.first.w,150);near(v.last.w,190);near(v.min.area,240);assert.equal(v.min.i,2);
  const a={...q,d:640,walls:[{z:180,gap:160},{z:390,gap:200}]};
  const b=read(a,Maze.structure(a));
  assert(b.varied&&!b.narrowed);near(b.min.area,450);near(b.last.area,(640-20-390-10)*300/100);
});
test('Dimensioned front plans from R3 and uniform 3 m reference retain their unadjusted areas',()=>{
  for(const id of ['edge','before'])for(const mirror of [false,true]){
    const {q,g,goal}=sample(id,mirror),v=read(q,g);
    near(v.first.area,goal.clear[0]*1e4);near(v.last.area,goal.clear.at(-1)*1e4);
    near(v.min.area,Math.min(...goal.clear)*1e4);near(v.ratio,v.min.area/q.sd);
  }
  const {q,g}=layout(),v=read(q,g);
  near(v.min.area,400);near(v.h,200);near(v.min.w,200);near(v.sd,137);assert(!v.varied);
});
test('Only solved peak velocity at mouth, signal scaling, project threshold and cutoff',()=>{
  function run(volts){
    const {q,g}=layout(undefined,{volts,airlimit:1e-5}),r=adapter.project(q,g);
    const old=JSON.stringify({q,g,r});
    const v=read(q,g,r);
    assert.equal(JSON.stringify({q,g,r}),old);
    const peak=Math.max(...r.rows.filter(x=>x.f<r.limitHz).map(x=>x.air));
    near(v.air.v,peak);near(v.air.mach,peak/q.speed);
    assert(v.air.over);assert.match(badge(v),/Above mouth limit/);
    assert.equal(read(q,g,{...r,wave:{engine:'legacy'}}).air,null);
    assert.equal(read(q,g,{...r,rows:[{f:r.limitHz,air:1e4}]}).air,null);
    return v.air.v;
  }
  near(run(10),2*run(5));
});
test('Unsupported layouts, invalid physical data and blocked projects never yield invented ratios',()=>{
  const q=base(),g=axis(q);
  for(const d of [{fold:'bh'},{horn:true},{shape29:{}},{isobaric:'series'},{twin21:true},
    {brace:1},{stiffeners:[{}]},{foam20:true},{h:40},{t:NaN}]){
    const a=read({...q,...d},g);
    assert(a.error);assert(!('ratio' in a));assert.doesNotMatch(badge(a),/NaN|Infinity|Smin/);
  }
  for(const s of [0,NaN,Infinity,-1,undefined]){
    const a=read({...q,sd:s},g);
    assert.equal(a.ratio,null);assert.match(badge(a),/Check Sd/);
  }
  for(const bad of [null,{...g,error:'blocked'},{...g,openWidth:0}])assert.equal(read(q,bad).error,'path');
});
