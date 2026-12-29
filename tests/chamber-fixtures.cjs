// SPDX-License-Identifier: AGPL-3.0-only
// Declared fixtures use no inversion of IRIS output and no user projects.
'use strict';
const source={voltage_Vrms:2.83,phase_rad:0,rs_ohm:0,hp_Hz:0,lp_Hz:0};
const grid=[10,13.051347,17,20.337,24,28,31.887625,37,41.52,48,56,65,75,88.12,102,126,157,182];
const air={c_m_s:343,rho_kg_m3:1.204};
const driver={count:1,fs_Hz:36,vas_m3:.038,re_ohm:3.4,qes:.46,qms:5,le_H:.0009,sd_m2:.033,blocked_RL:null};
const outlet=(id,from,bore_m,length_m)=>({id,from,to:'outside',
  geometry:{kind:'face-round',bore_m,length_m,wall_m:.003,end_over_d:.732},loss:{kind:'fixed-Q',q:32}});
function make(topology='bp4',layout='face',connection='series'){
  const iso=topology==='iso-sealed',bridge=topology==='bp6-series';
  const chambers=[{id:'rear',gamma:1,ql:9,qa:100},
    iso?{id:'link',gamma:1,ql:null,qa:null}:{id:'front',gamma:1,ql:9,qa:100}];
  const heads=iso?[layout==='back'?{id:'h1',positive:'rear',negative:'link',polarity:-1}:
    {id:'h1',positive:'link',negative:'rear',polarity:1},
    layout==='face'?{id:'h2',positive:'link',negative:'outside',polarity:-1}:
    {id:'h2',positive:'outside',negative:'link',polarity:1}]:[{id:'h1',positive:'front',negative:'rear',polarity:1}];
  const geometry=iso?{kind:'measured-pair',layout,rearNet_m3:.038,linkNet_m3:.0018,rearMax_m:.48,linkMax_m:.276}:
    {kind:'split-rect',outer_m:bridge?[.56,.484,.492]:[.49,.36,.374],wall_m:.018,divider_m:.018,rearWidth_m:.28,
     frame_m:.265,cut_m:.228,rearDepth_m:.127,frontDepth_m:.019,rearDriver_m3:.0025,
     frontDriver_m3:0,frontObjects_m3:0,rearObjects_m3:0};
  const ducts=iso?[]:[outlet('fp','front',.074,.159)];
  if(topology==='bp6-parallel')ducts.push(outlet('rp','rear',.062,.231));
  if(bridge)ducts.push({id:'bridge',from:'rear',to:'front',
    geometry:{kind:'divider-round',bore_m:.057,wall_m:.003,end_over_d:.658,y_m:.092,z_m:.397,rear_m:.096,front_m:.082},
    loss:{kind:'specified',resistance_Pa_s_m3:735}});
  return {schema:'iris.chambers.si/1',topology,driver:{...driver},air:{...air},source:{...source},
    listener:{distance_m:1,angle_rad:0},frequencies_Hz:grid.slice(),geometry,heads,chambers,connection:iso?connection:'single',ducts};
}

function* bands(){
  for(const type of ['bp4','bp6-parallel','bp6-series']){
    for(let size=0;size<3;size++)for(let loss=0;loss<4;loss++)for(let signal=0;signal<3;signal++){
      const s=make(type),g=s.geometry,bridge=type==='bp6-series';
      g.outer_m[0]+=.03*size;g.rearWidth_m=.266+.017*size;
      g.rearObjects_m3=.00016*size;g.frontDriver_m3=(size-1)*.000065;
      g.divider_m=.016+.003*size;
      const front=s.ducts[0].geometry;
      front.bore_m=.061+.012*size;
      front.length_m=.128+.094*size;
      if(bridge)Object.assign(s.ducts[1].geometry,{bore_m:.041+.009*size,front_m:.035+size*.036,rear_m:.061+size*.044});
      if(type==='bp6-parallel')Object.assign(s.ducts[1].geometry,{bore_m:.062+.006*size,length_m:.28-.047*size});
      if(!loss){
        for(const h of s.chambers){h.ql=null;h.qa=null}
        for(const z of s.ducts){
          z.geometry.end_over_d=0;
          z.loss={kind:'specified',resistance_Pa_s_m3:0};
        }
      }
      if(loss===2)Object.assign(s.chambers[1],{gamma:1.074,qa:23.5,ql:6});
      if(loss===3){
        Object.assign(s.chambers[0],{gamma:1.131,qa:8.9,ql:null});
        s.ducts[0].loss={kind:'specified',resistance_Pa_s_m3:252.115};
        const a=s.ducts.at(-1);[a.from,a.to]=[a.to,a.from];
      }
      stimulus(s,signal);
      yield {id:type+'-g'+size+'-q'+loss+'-d'+signal,input:s};
    }
  }
}
function stimulus(s,i){
  if(i===1){
    Object.assign(s.driver,{fs_Hz:46.52,vas_m3:.0234,qms:3.41,qes:.58,sd_m2:.0225,re_ohm:6.15,le_H:0,
      blocked_RL:[{l_H:.00081,r_ohm:5.25},{l_H:.00011,r_ohm:7.1}]});
    Object.assign(s.source,{voltage_Vrms:4.031,lp_Hz:116.42,hp_Hz:17.78,phase_rad:1.11,rs_ohm:.31});
    Object.assign(s.listener,{distance_m:2.8,angle_rad:.86});
    s.air={c_m_s:346.7,rho_kg_m3:1.172};
  }
  if(i===2){
    Object.assign(s.driver,{fs_Hz:26.4,vas_m3:.055,qms:6.14,qes:.31,sd_m2:.0312,re_ohm:2.1,le_H:.00155});
    Object.assign(s.source,{voltage_Vrms:1.36,phase_rad:-1.23,rs_ohm:.12});
    for(const h of s.heads)h.polarity*=-1;
    s.listener.angle_rad=-.73;
  }
}
function* pairs(){
  for(const layout of ['face','back','tandem'])for(const wiring of ['series','parallel']){
    for(let size=0;size<3;size++)for(let signal=0;signal<3;signal++){
      const s=make('iso-sealed',layout,wiring);
      s.geometry.linkNet_m3=[.00034,.00135,.00318][size];
      s.geometry.rearNet_m3=[.046,.022,.054][size];
      if(size===1)Object.assign(s.chambers[0],{qa:null,ql:null});
      if(size===2)Object.assign(s.chambers[0],{gamma:1.15,qa:13.8,ql:8.35});
      stimulus(s,signal);
      yield {id:'pair-'+layout+'-'+wiring+'-v'+size+'-d'+signal,input:s};
    }
  }
}
function small(){
  return ['bp4','bp6-parallel','bp6-series','iso-sealed'].map(t=>({id:'quick-'+t,input:make(t)}));
}
module.exports={make,bands,pairs,small};
