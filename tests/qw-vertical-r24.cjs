// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {test}=require('node:test'),assert=require('node:assert/strict');
const {sample,near}=require('./qw-front-fixture.cjs'),{source}=require('./rogozhin-fixture.cjs');
const project=require('../src/core/wave-project.cjs'),F=require('../src/geometry/qw-front.cjs');
const parts=['core/measurement.01.inc.js','core/line.03.inc.js','geometry/driver-wall.01.inc.js',
  'geometry/elbow.inc.js','geometry/dock.01.inc.js','ui/qw-front.inc.js'];
const {reflect,verify,trace}=vm.runInNewContext(parts.map(k=>fs.readFileSync(path.join(__dirname,'../src',k),'utf8')).join('\n;')+
  '\n;({reflect:QwMirror23.reflected,verify:QwMirror23.verify,trace:traceMaze})',
  {QwFrontR3:F,document:{documentElement:{lang:'en'}}});
function turn(){
  return source({w:582.14,h:410,d:876.1,t:18,free:true,x:207,y:205,angle:21,exitSide:'left',
    exitW:196.53,exitZ:759.835,walls:[],vent:false,boards:[
      {x1:18,z1:223.52,x2:476.14,z2:223.52},
      {x1:214.52,z1:438.05,x2:564.14,z2:438.05},
      {x1:18,z1:652.57,x2:367.62,z2:652.57}]});
}
const W=require('../src/core/waveguide.cjs');
function check(q){
  const raw=JSON.stringify(q),g=trace(q),b=reflect(q,true),h=trace(b);
  assert.equal(JSON.stringify(q),raw);
  assert.equal(JSON.stringify(b),JSON.stringify({...q,y:q.h-q.y}));
  assert.equal(JSON.stringify(reflect(b,true)),raw);
  verify(q,g,h,true);
  for(const k of ['path','mouth','segments','tap','net','gross','length','openWidth'])
    assert.deepEqual(g[k],h[k],k);
  const si=project.fromEffective(q,g),other=project.fromEffective(b,h);
  near(si.driver.centre_m[1]*1000,q.y);
  near(other.driver.centre_m[1]*1000,q.h-q.y);
  near(si.listener.position_m[1]*2000,q.h);
  assert.deepEqual(si.listener,other.listener);
  assert.deepEqual(si.geometry,other.geometry);
  const a=project.project(q,g),r=project.project(b,h);
  near(a.wave.mouth_m[1],q.h/2000);
  near(r.rDriver,a.rDriver);
  assert.equal(a.rows.length,513);
  for(const [i,row] of a.rows.entries()){
    for(const k of ['f','db','spl','z','air','exc','power','gd'])near(row[k],r.rows[i][k],1e-8,k);
    near(Math.sin((row.phase-r.rows[i].phase)*Math.PI/360),0,1e-9);
  }
  return [si,other]
}
test('D28-02 | full-height duct, off-centre source and independent SI listener positions',()=>{
  const q={...turn(),y:126,saved:{y:89}};
  const [s,t]=check(q);
  const field=(u,dy)=>{
    const input=structuredClone(u);
    input.listener.position_m[1]+=dy;
    input.frequencies_Hz=[18,35,58,88,128,156,275];
    return W.solve(input).rows.map(row=>row.response.field);
  };
  const a=field(s,-.14),b=field(t,.14),fixed=field(t,-.14);
  let max=0;
  for(const [i,row] of a.entries()){
    for(const k of ['front_Pa','mouth_Pa','sum_Pa'])for(const j of [0,1])
      near(row[k][j],b[i][k][j],1e-10,k);
    near(row.spl_dB,b[i].spl_dB,1e-9);
    max=Math.max(max,Math.abs(row.spl_dB-fixed[i].spl_dB));
  }
  assert(max>.01);
  console.log('Fixed displaced observer max change (dB)',max);
  const g=trace(q);
  assert.throws(()=>verify(q,g,{...g,mouth:{...g.mouth,x:1}},true));
});
test('D28-02 | through-cut and flange top/bottom edge limits, both hands and all three walls',()=>{
  for(const id of ['edge','before','outer','outlet','side-return'])for(const flip of [true,false]){
    const {q}=sample(id,flip,{y:182,angle:19});
    check(q);
    const y0=q.t+q.diam/2;
    for(const y of [y0,q.h-y0]){
      const b=reflect({...q,y},true);
      near(Math.min(b.y,b.h-b.y)-q.diam/2,q.t);
      near(Math.min(b.y,b.h-b.y)-q.t-q.cut/2,(q.diam-q.cut)/2);
      F.geometry(b);
    }
    for(const y of [y0-.001,q.h-y0+.001,NaN,Infinity])assert.throws(()=>reflect({...q,y},true));
  }
});
test('D28-02 | unchanged centre, exclusions and unmodified inactive settings',()=>{
  const a=turn();
  assert.equal(JSON.stringify(reflect(a,true)),JSON.stringify(a));
  for(const override of [{shape29:{}},{contour29:{}},{stiffeners:[{}]},{free:false},{fold:'bh'},
    {horn:true},{activePR25:true},{brace:.05},{isobaric:'series'},{twin21:true},{flare:'rogozhin-v1'},
    {cut:0},{cut:a.diam+1},{boards:[{x1:18,x2:450,z1:200,z2:355}]}]){
    const q={...a,...override},raw=JSON.stringify(q);
    assert.throws(()=>reflect(q,true));assert.equal(JSON.stringify(q),raw);
  }
});
