// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Synthetic SI fixtures. No user projects, drivers or recordings.
const {uniform:spec}=require('./wave-acceptance.json');
const rect=(w=.2,h=.2)=>({kind:'rect',width_m:w,height_m:h});
const circle=(d=.18)=>({kind:'circle',diameter_m:d});
const span=(x,s,y=0,z=0)=>({end_m:[x,y,z],section:s});
function flow(tap_m=1,segments=[span(spec.L_m,rect())],grid=spec.frequency_Hz){
  return {schema:'iris.waveguide.si/1',model:'waveguide.qw/1',
    air:{c_m_s:spec.c_m_s,rho_kg_m3:spec.rho_kg_m3},
    geometry:{origin_m:[0,0,0],segments,tap_m,cabinet:null},
    closed:'rigid',end:{kind:'pressure-release',extension_m:0},loss:{kind:'lossless'},
    source:{kind:'flow',flow_m3_s:[.001,0]},driver:null,listener:null,frequencies_Hz:grid.slice(),profile:true};
}
function active(tap_m=.64,segments=[span(.64,rect(.14,.24)),span(.64,circle(.15),.8),span(0,rect(.11,.24),.8)]){
  const q=flow(tap_m,segments,[10,21,27.4,36.7,43,52.8,61,73,83,97,122,150,202,301,415]);
  q.source={kind:'voltage',voltage_Vrms:2.83,phase_rad:.28,hp_Hz:19,lp_Hz:215,rs_ohm:.15};
  q.driver={count:1,polarity:1,massConvention:'Mms-2piston',fs_Hz:34.4,qes:.49,qms:5.5,vas_m3:.0431,
    re_ohm:3.6,le_H:.00081,sd_m2:.032,blocked_RL:null,centre_m:[tap_m,0,-.12],normal:[0,0,-1],xmax_m:.007};
  q.listener={quadrature:'edge-refined-gl6',position_m:[.38,.25,-1.8],referenceDistance_m:1.8};
  q.end={kind:'baffled-disk'};
  q.loss={kind:'one-way-sqrt',alpha100_Np_m:.045};
  return q;
}
function smoke(){
  const a=flow(0),b=flow(1);
  const c=flow(.3,[span(.3,rect(.05,.10)),span(.6,rect(.15,.10))]);c.source.flow_m3_s=[-.02,.017];
  const d=flow(.1,[span(.3,rect(.15,.10)),span(.6,rect(.05,.10))]);d.end.extension_m=.029;
  const e=flow(.42,[span(.68,circle()),span(.68,rect(.16,.08),.8)]);
  e.loss={kind:'one-way-sqrt',alpha100_Np_m:.12};e.end={kind:'matched'};
  const f=active(0),g=active(.64),h=active(.3);
  h.source.voltage_Vrms=0;
  return [a,b,c,d,e,f,g,h].map((input,i)=>({id:['closed-feed','tap-third','interface','extension','matched','motor-end','motor-step','silent'][i],input}));
}
function* matrix(){
  const hz=[11.5,17.8,20,25.9,28.1,31.8,37.6,40.2,56,71,83.5,99.4,123,144,185,237,309];
  for(let g=0;g<4;g++){
    const A=rect(.18,.16),B=rect(.12,.15),C=circle(.158);
    const segments=[[span(2.2,A)],[span(.4,B),span(1.18,A),span(2.3,C)],
      [span(.4,A),span(.4,B,.85),span(-.43,C,.85)], [span(.4,C),span(.98,C),span(2,B),span(2.1,A)]][g];
    for(const [t,tap] of [0,.17,.4,.66].entries())for(let v=0;v<6;v++){
      const q=v<2?flow(tap,segments):active(tap,segments);
      q.frequencies_Hz=hz.slice();
      q.air={rho_kg_m3:[1.12,1.2,1.204,1.28][g],c_m_s:[337,343,344,349][g]};
      q.loss=v===0||v===2?{kind:'lossless'}:{kind:'one-way-sqrt',alpha100_Np_m:.015*(1+t+v)};
      if(v<2){
        q.source.flow_m3_s=[.002*(t+1),.001*(g-1)];
        q.end=v===1?{kind:'resistive',R_Pa_s_m3:9000*(t+1)}:{kind:'pressure-release',extension_m:g%2?.037:0};
      }else{
        const side=g===2&&tap>.4;
        // Source centres are on the exterior of the fed section, with a
        // fixed half-width transverse offset. No rear air chamber.
        Object.assign(q.driver,{polarity:v===4?-1:1,fs_Hz:25+3*g+v,
          sd_m2:.013+.004*v,re_ohm:2.7+t,qms:3.1+.5*g,vas_m3:.016+.007*t,
          xmax_m:v===5?null:.002,centre_m:side?[.49,tap-.4,0]:[tap,0,-.10],normal:side?[1,0,0]:[0,0,-1]});
        if(v===5){q.driver.le_H=0;q.driver.blocked_RL=[{r_ohm:4,l_H:.001},{r_ohm:1.5,l_H:.00017}]}
        q.source={...q.source,phase_rad:(t-2)*.55,voltage_Vrms:[0,0,.5,2.83,8,16][v],rs_ohm:(v-2)*.37,
          hp_Hz:t===0?0:18,lp_Hz:g===0?0:146};
        q.listener.position_m=[.26*(v-1),.43,-2];
        q.listener.referenceDistance_m=2;
      }
      q.profile=v!==3;
      yield {id:'line-g'+g+'-t'+t+'-v'+v,input:q};
    }
  }
}
function blocked(){
  return [['flare','UNSUPPORTED_SECTION','geometry.segments.0.section',q=>q.geometry.segments[0].section={kind:'flare'}],
    ['array','TOPOLOGY','driver.count',q=>q.driver.count=2],
    ['closed','CLOSED_END','closed',q=>q.closed='vented'],
    ['radiation','TERMINATION','end.kind',q=>q.end={kind:'pressure-release',extension_m:0}],
    ['future','TOPOLOGY','model',q=>q.model='waveguide.horn/2'],
    ['loss','LOSS_LAW','loss',q=>q.loss={kind:'unmeasured-fill'}]
  ].map(([key,reason,path,modify])=>{
    const input=active();modify(input);
    return {id:'unsupported-'+key,input,reason,path};
  });
}
module.exports={flow,active,rect,circle,span,smoke,matrix,blocked};
