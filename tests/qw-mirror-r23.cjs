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
function check(q){
  const initial=JSON.stringify(q),g=trace(q),b=reflect(q),h=trace(b);
  assert.equal(JSON.stringify(q),initial);
  assert.equal(b.angle,q.angle);assert.equal(b.y,q.y);
  assert.equal(b.exitSide,q.exitSide==='front'?'front':'right');
  for(const [i,a] of q.boards.entries())for(const end of ['1','2']){
    near(b.boards[i]['x'+end]+a['x'+end],q.w,1e-8);
    assert.equal(b.boards[i]['z'+end],a['z'+end]);
  }
  verify(q,g,h);
  const twice=reflect(b);
  for(const [i,a] of q.boards.entries())for(const k of ['x1','z1','x2','z2'])near(twice.boards[i][k],a[k],1e-8);
  near(twice.x,q.x,1e-8);assert.equal(twice.driverWall29,q.driverWall29);
  const left=project.project(q,g),fixed=project.project(b,h),right=project.project({...b,angle:-q.angle},h);
  const ref=project.fromEffective(q,g),mir=project.fromEffective({...b,angle:-q.angle},h);
  near(mir.driver.centre_m[0]+ref.driver.centre_m[0],q.w/1000);
  near(mir.listener.position_m[0]+ref.listener.position_m[0],q.w/1000);
  near(mir.driver.normal[0],-ref.driver.normal[0]);
  assert(left.rows.some((a,i)=>Math.abs(a.spl-fixed.rows[i].spl)>.1));
  for(const [i,a] of left.rows.entries()){
    const other=right.rows[i];
    for(const k of ['f','db','spl','z','air','exc','power','gd'])near(a[k],other[k],1e-6,k);
    near(Math.sin((a.phase-other.phase)*Math.PI/360),0,1e-8);
    near(a.z,fixed.rows[i].z,1e-7);
  }
  return {g,b,h};
}
test('D28-01 | asymmetrical serpentine, physical endpoints, tap, unchanged inactive data and mirrored receiver',()=>{
  const q=turn();
  q.saved={note:'inactive',x:731};
  const {g,b,h}=check(q);
  assert.equal(JSON.stringify(reflect(b)),JSON.stringify(q));
  near(b.x,375.14);near(b.boards[0].x2,106);
  near(g.tap,207-18,1e-6);near(h.tap,g.tap,1e-6);
  const wood=(458.14+349.62+349.62)*18;
  near(g.net,(546.14*840.1-wood)*374/1e6-q.disp,1e-7);
  for(const dh of [{tap:h.tap+1},{net:h.net+.01},{path:h.path.slice(1)},{openWidth:h.openWidth-1}])
    assert.throws(()=>verify(q,g,{...h,...dh}));
});
test('D28-01 | edge and central front returns, both side normals, reversed endpoints',()=>{
  for(const id of ['edge','before','after','outer','outlet','side-return']){
    const {q}=sample(id,false,{angle:21});
    q.boards.reverse();
    for(const a of q.boards){
      [a.x1,a.x2]=[a.x2,a.x1];[a.z1,a.z2]=[a.z2,a.z1];
    }
    const {b}=check(q);
    near(b.exitX+q.exitX,q.w,1e-8);
    if(q.driverWall29!=='front')assert.equal(q.x,b.x);
  }
});
test('D28-01 | guards reject unsupported projects without mutating the input',()=>{
  for(const override of [{shape29:{}},{contour29:{}},{stiffeners:[{}]},{free:false},{fold:'bh'},
    {horn:true},{activePR25:true},{brace:.05},{isobaric:'series'},{twin21:true},{flare:'rogozhin-v1'},
    {boards:[{x1:18,x2:450,z1:200,z2:355}]}]){
    const q={...turn(),...override},raw=JSON.stringify(q);
    assert.throws(()=>reflect(q));assert.equal(JSON.stringify(q),raw);
  }
});
