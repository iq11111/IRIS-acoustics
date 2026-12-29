// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Synthetic v29 adapter data. No catalogue, DOM or private projects.
const R=require('../src/geometry/rogozhin.cjs'),adapter=require('../src/core/wave-project.cjs');
const {flow}=require('./wave-fixture.cjs');
const {designs}=require('./rogozhin-acceptance.json');
const {uniform}=require('./wave-acceptance.json');
const grid=[13,20,25,31.4,40,58.1,73,80,85.75,90,103,120,143.19,165.5,197.628];
function source(overrides={}){
  return {fold:'qw',flare:'flat',sd:137,diam:168,cut:145,depth:90,disp:.75,t:18,h:236,stiffeners:[],brace:0,
    ventMin:9,ventDia:12,isobaric:'single',mount:'front',driverWall29:'front',loss:.35,speed:343,
    fs:35,vas:27,qes:.45,qms:5.3,re:6.2,le:.52,xmax:7,rs:.08,volts:2.83,hp:0,lp:0,dist:1.65,angle:0,
    fill:'1',ql:7,thermal:'cold',blMode:'baseline',...overrides};
}
function layout(d=designs[0],extra={},frequencies=grid){
  const q=R.design(source(extra),d),g=R.geometry(q);
  return {q,g,input:adapter.fromEffective(q,g,frequencies.slice(),true)};
}
function ideal(i=0,t=1/3,frequencies=uniform.frequency_Hz){
  const d=designs[i],v=layout(d,{disp:0}),u=flow(d.L*t/1000,undefined,frequencies);
  // The x=0 prescribed feed is a boundary condition, NOT a cabinet with
  // half of its driver protruding past the edge. No voltage source here.
  u.geometry={...v.input.geometry,tap_m:d.L*t/1000};
  return u;
}
function jobs(){
  const out=[];
  for(const [i,d] of designs.entries()){
    for(const [label,x] of [['closed',0],['third',1/3]]){
      out.push({id:'rog-flow-'+i+'-'+label,input:ideal(i,x)});
    }
    for(const [j,tap] of [d.L/3,d.L*.25].entries()){
      for(const [k,disp] of [0,.75].entries()){
        const q={disp,loss:k?.35:0,volts:i%2?4:2.83,angle:(i-1)*11};
        // The exact zero of the mouth signal is checked separately against
        // its analytic node, without dividing by that zero to infer phase.
        const hz=!i&&!j&&!k?grid.flatMap(f=>f===85.75?[85.625,85.875]:[f]):grid;
        out.push({id:'rog-drive-'+i+'-'+j+'-'+k,input:layout({...d,tap},q,hz).input});
      }
    }
  }
  return out;
}
function guards(){
  return [
    ['two-heads','TOPOLOGY','driver.count',q=>{q.driver.count=2}],
    ['future-law','TOPOLOGY','model',q=>{q.model='waveguide.qw/99'}],
    ['closed-mouth','TERMINATION','end.kind',q=>{q.end={kind:'pressure-release',extension_m:0}}],
    ['ellipse','UNSUPPORTED_SECTION','geometry.segments.1.section',q=>{q.geometry.segments[1].section={kind:'ellipse',a:.2,b:.2}}]
  ].map(([id,reason,path,edit])=>{
    const {input}=layout();
    edit(input);return {id:'rog-block-'+id,input,reason,path};
  });
}
module.exports={source,designs,grid,ideal,layout,jobs,guards};
