// SPDX-License-Identifier: AGPL-3.0-only
// Synthetic single-head projects, quantities all SI. Never supply a v29 file here.
'use strict';
function example(){return structuredClone(require('../examples/pr-single.json'))}
function build(face,load,caseId){
  const q=example(),g=q.geometry,p=q.radiator;
  g.outer_m=[.622,.448,.467];
  g.brace_m3=.000185;g.ribs_m3=.000168;
  Object.assign(g.active,{u_m:.168,v_m:.221});
  Object.assign(g.passive,{face,u_m:['left','right'].includes(face)?.324:.451,v_m:.224});
  q.listener={angle_rad:[-.383,.197,.661,-.821][caseId],distance_m:[1.23,2.58,1.93,1.50][caseId]};
  p.addedMass_kg=[0,.025,.072][load];
  q.source.phase_rad=[.723,-.995,.456,0][caseId];
  q.source.voltage_Vrms=[2.83,15.43,9.34,1.732][caseId];
  q.driver.qms+=caseId*.21;
  if(caseId===0){
    Object.assign(q.chambers[0],{qa:null,ql:null});
    p.resistance_Ns_m=0;
  }else if(caseId===1){
    q.source.rs_ohm=.189;q.source.hp_Hz=21;
    q.chambers[0].gamma=1.14;q.chambers[0].qa=6;
    q.heads[0].polarity=-1;p.xmax_m=.002;
    Object.assign(q.air,{rho_kg_m3:1.211,c_m_s:345.25});
  }else if(caseId===2){
    Object.assign(q.driver,{fs_Hz:31.125,vas_m3:.047,re_ohm:4.46,sd_m2:.0319,le_H:0,
      blocked_RL:[{r_ohm:1.4,l_H:.000483},{r_ohm:.72,l_H:.00108}]});
    Object.assign(p,{compliance_m_N:.000489,sd_m2:.03138,resistance_Ns_m:2.1,xmax_m:null});
    q.chambers[0].qa=null;q.source.lp_Hz=96;
    q.heads[0].xmax_m=.002;q.source.rs_ohm=1.45;
  }else{
    q.chambers[0].ql=null;q.heads[0].xmax_m=null;
    p.state='locked';q.source.rs_ohm=.24;
  }
  return q;
}
function smoke(){
  const s=example(),silent=example();
  silent.source.voltage_Vrms=0;
  return [{id:'reference-pr',input:s},{id:'silent-pr',input:silent},
    ...['front','right','back','bottom','top','left'].map((f,i)=>({id:'quick-'+f,input:build(f,i%3,i%4)}))];
}
function* matrix(){
  for(const face of ['front','right','back','bottom','top','left']){
    for(let i=0;i<3;i++)for(let j=0;j<4;j++)yield {id:'pr-'+face+'-m'+i+'-s'+j,input:build(face,i,j)};
  }
}
module.exports={example,build,smoke,matrix};
