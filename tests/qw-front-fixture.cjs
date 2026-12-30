// SPDX-License-Identifier: AGPL-3.0-only
// The two dimensioned plans were frozen before the adapter change. Feed
// indices, lengths and clear sections here are derived from those drawings,
// never from the production trace. No browser or catalogue is required.
'use strict';
const assert=require('node:assert/strict');
const refs=require('./qw-front-reference.json');
const source=require('./rogozhin-fixture.cjs').source;
const F=require('../src/geometry/qw-front.cjs'),A=require('../src/core/wave-project.cjs');
const grid=[13,17,23,24.1958,28,36,40,44.98,48.07,60,79.1,84,113,166,234,316,385,493];
const near=(a,b,tol=1e-10,where='')=>assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol,
  where+' : '+a+' != '+b+' (atol '+tol+')');
const vector=(a,b,tol)=>{assert.equal(a.length,b.length);a.forEach((n,i)=>near(n,b[i],tol))};
const feeds=[
  // id | drawing | wall | X or Z | distance from closed end | fed segment
  ['edge',0,'front',207,0,0],
  ['drag',0,'front',180,0,0],
  ['outer',0,'left',438.05,420.05,0],
  ['outlet',0,'right',438.05,1345.69,2],
  ['before',1,'front',230,2266.5,3],
  ['after',1,'front',870,0,0],
  ['side-return',1,'left',450,1831.5,2],
  ['side-start',1,'right',450,432,0]
];
function sample(id,flip=false,options={}){
  const row=feeds.find(o=>o[0]===id);
  assert(row);
  const [,i,face,u,tap,index]=row,r=refs.projects[i];
  const {w,h,d,t,diam,depth,cut,mouthW:width,gap}=r;
  const X=x=>flip?w-x:x;
  const driverWall29=flip&&face!=='front'?(face==='left'?'right':'left'):face;
  const x=face==='front'?X(u):u;
  const q=F.design(source({free:true,fs:32,vas:55,qes:.48,qms:5,sd:490,re:3.4,le:1,dist:1,volts:10,rs:.1,
    xmax:12,w,h,d,t,x,y:r.y,diam,depth,cut,disp:r.disp,ventMin:0,ventDia:0,driverWall29,...options}),
    {nested:i===1,flip,width,gap});
  const axis=r.axis.map(([x,z])=>[X(x),z]);
  const end=axis.at(-1);
  const boards=r.boards.map(([u,v,U,V])=>[X(u),v,X(U),V]);
  const centre=[face==='front'?x/1000:driverWall29==='left'?0:w/1000,q.y/1000,face==='front'?0:u/1000];
  const normal=face==='front'?[0,0,-1]:[driverWall29==='left'?-1:1,0,0];
  const origin=pt=>[pt[0]/1000,h/2000,pt[1]/1000];
  const clear=r.widths.map(b=>b*(h-2*t)/1e6);
  const areas=clear.slice(),lengths=axis.slice(1).map(([x,z],i)=>Math.hypot(x-axis[i][0],z-axis[i][1])/1e3);
  areas[index]-=q.disp/(1000*lengths[index]);
  const goal={axis,boards,centre,normal,mouth:origin(end),L:r.L,tap,index,Hz:r.Hz,clear,areas,lengths,
    net_m3:(r.net+r.disp-q.disp)/1000};
  const g=F.geometry(q);
  const input=A.fromEffective(q,g,grid.slice(),true);
  assert.equal(input.listener.quadrature,'edge-refined-gl6');
  vector(input.driver.centre_m,centre);assert.deepEqual(input.driver.normal,normal);
  near(input.source.voltage_Vrms,q.volts);
  near(input.air.c_m_s,refs.air.speed);near(input.air.rho_kg_m3,refs.air.rho);
  vector(input.geometry.origin_m,origin(axis[0]));
  near(input.geometry.tap_m,tap/1e3);
  near(input.geometry.cabinet.occupied_m3,q.disp/1e3);
  assert.equal(g.frontR3.index,index);
  assert.equal(q.boards.length,boards.length);
  for(const [i,v] of q.boards.entries())vector([v.x1,v.z1,v.x2,v.z2],boards[i]);
  assert.equal(input.geometry.segments.length,clear.length);
  for(const [i,a] of input.geometry.segments.entries()){
    vector(a.end_m,origin(axis[i+1]));
    assert.equal(a.section.kind,'rect');
    near(a.section.height_m,(h-2*t)/1000);
    near(a.section.width_m*a.section.height_m,areas[i],1e-12);
    near(g.segs[i].area,clear[i]*1e4,refs.tolerance.cm2);
  }
  near(g.net,goal.net_m3*1000,refs.tolerance.litres);
  near(g.tap,tap,refs.tolerance.mm);
  near(g.length,r.L,refs.tolerance.mm);
  return {q,g,input,goal};
}
function jobs(){
  const cases=[];
  for(const [id] of feeds)for(const flip of [false,true]){
    const {input,goal}=sample(id,flip);
    cases.push({id:'r3-'+id+(flip?'-mirror':''),input,goal});
  }
  for(const [label,opts] of [['oblique',{angle:21}],['low',{volts:5}],['unoccupied',{disp:0}],['high-loss',{loss:1.2}]]){
    const {input,goal}=sample('before',false,opts);
    cases.push({id:'r3-'+label,input,goal});
  }
  return cases;
}
function guards(){
  return [
    ['dual','TOPOLOGY','driver.count',u=>u.driver.count=2],
    ['future','TOPOLOGY','model',u=>u.model='waveguide.qw/99'],
    ['wrong-end','TERMINATION','end.kind',u=>u.end={kind:'pressure-release',extension_m:0}],
    ['unknown-shape','UNSUPPORTED_SECTION','geometry.segments.1.section',u=>u.geometry.segments[1].section={kind:'other'}]
  ].map(([id,reason,path,edit])=>{
    const {input}=sample('before');edit(input);return {id:'r3-block-'+id,input,reason,path};
  });
}
function checkBody(body,goal){
  const v=body.geometry,t=refs.tolerance;
  vector(v.mouth_m,goal.mouth);
  assert.deepEqual(v.outward,[0,0,-1]);
  near(v.length_m*1000,goal.L,t.mm);
  near(v.tap_m*1000,goal.tap,t.mm);
  near(refs.air.speed/(4*v.length_m),goal.Hz,t.hz);
  near(v.cabinet.net_m3,goal.net_m3,t.litres/1000);
  near(v.cabinet.integratedInside_m3,goal.net_m3,t.litres/1000);
  assert.equal(v.segments.length,goal.areas.length);
  for(const [i,s] of v.segments.entries()){
    near(s.length_m,goal.lengths[i],t.mm/1000);
    near(s.area_m2,goal.areas[i],t.cm2/1e4);
  }
  assert(body.rows.some(r=>r.planeWave)&&body.rows.some(r=>!r.planeWave));
  assert.equal(body.applicability.validatedByMeasurement,false);
}
module.exports={near,vector,feeds,sample,jobs,guards,checkBody,refs};
