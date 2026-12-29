// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Synthetic SI data only. No catalog entries or old editor files.
const T=2*Math.PI;
const flow=()=>structuredClone(require('../examples/taper-flow.json'));
const horn=()=>structuredClone(require('../examples/horn-front.json'));
const guide=()=>structuredClone(require('../examples/qw-smooth.json'));
function smoke(){
  const a=flow(),b=flow(),c=horn(),d=horn(),e=guide(),f=guide(),g=horn(),h=flow();
  const ratio=[.99,1,1.01],f0=343*Math.log(2)/(.78*T);
  for(const q of [b,c]){
    q.frequencies_Hz=ratio.map(x=>x*f0);
    if(q===b){q.geometry=structuredClone(c.geometry);q.stations_m=c.stations_m.slice()}
  }
  d.geometry.profile='cone';
  e.geometry.profile='cone';
  e.driver.centre_m[1]=(2*Math.sqrt(.02)+Math.sqrt(.08))/(3*Math.sqrt(Math.PI));
  const x=f.geometry;[x.inlet_m2,x.outlet_m2]=[x.outlet_m2,x.inlet_m2];
  f.driver.centre_m[1]=.12665627911676533; // frozen SI input, see expRadius below
  f.loss={kind:'one-way-sqrt',alpha100_Np_m:.039};
  g.source.voltage_Vrms=0;
  h.geometry.outlet_m2=h.geometry.inlet_m2;h.geometry.tap_m=.45;
  h.end={kind:'matched'};
  return [a,b,c,d,e,f,g,h].map((input,i)=>({id:['cone-feed','exp-transition','exp-drive','cone-drive',
    'cone-tap','converging-tap','unexcited','uniform-match'][i],input}));
}
// The fixtures are immutable wire inputs. Fractional powers differ by
// one ulp across libm implementations. Use the original 3E-2 radii in m
// for the two exponential tap coordinates (v5, v6) of each length.
// The transport test also checks these positions against the area law.
const expRadius=[
  [.06180387232371034,.06180387232371034],
  [.13051828495442694,.122624897903081],
  [.1435773645658282,.13857246954598293],
  [.15103274663402674,.1383699259776468]
];
function* matrix(){
  for(const profile of ['cone','exponential'])for(let i=0;i<4;i++)for(let j=0;j<8;j++){
    const L=[.39,.78,1.34,2][i],A=[.012,.02,.037,.018][i];
    const ratio=[1,4,2.2,7][i],narrow=j===1||j===5||j===7;
    const q=j<3?flow():j<5?horn():guide(),g=q.geometry;
    g.inlet_m2=A*(narrow?ratio:1);g.outlet_m2=A*(narrow?1:ratio);
    g.mouth_m=[L,0,0];g.profile=profile;
    const x=[0,.37,.5,0,0,.29,.62,0][j]*L;
    g.tap_m=x;
    q.stations_m=[...new Set([0,x,L*.71,L])].sort((a,b)=>a-b);
    q.air={rho_kg_m3:1.13+i*.038,c_m_s:[337,343,340,349][i]};
    q.frequencies_Hz=[11.5,17,23,28,36.2,41,50.6,63,78,90,114,139,175,218,269,329,415];
    if([1,2,4,5,6].includes(j))q.loss={kind:'one-way-sqrt',alpha100_Np_m:.018*(i+j+1)};
    if(j===0)q.source.flow_m3_s=[.0023,.0021];
    if(j===1)q.end={kind:'resistive',R_Pa_s_m3:2600+1600*i};
    if(j===2)q.end={kind:'matched'};
    if(q.driver){
      const d=q.driver;
      Object.assign(d,{fs_Hz:26+3*i+j,qms:3.3+.33*j,qes:.31+i*.06,re_ohm:3.2+.54*j,
        sd_m2:A*.95,vas_m3:.027+i*.01,polarity:j%2===0?-1:1,xmax_m:i===1?null:.005});
      if(i===2){d.le_H=0;d.blocked_RL=[{r_ohm:1.8,l_H:.0016},{r_ohm:.45,l_H:.00012}]}
      Object.assign(q.source,{voltage_Vrms:[.4,2.83,5.5,15][i],phase_rad:(j-4)*.42,rs_ohm:.27*i,
        hp_Hz:i===0?0:22,lp_Hz:j===4?0:208});
      q.listener.position_m=[L+1.4,.2*j,.1*i];
      if(j===3){q.boundary.vtc_m3=0;d.centre_m=[0,0,0]}
      if(j===4)q.boundary.vtc_m3=.00035*(1+i);
      if(j===7){d.centre_m=[0,0,0];d.normal=[-1,0,0]}
      if(x>0){
        const r=profile==='cone'?
          (Math.sqrt(g.inlet_m2)+(Math.sqrt(g.outlet_m2)-Math.sqrt(g.inlet_m2))*x/L)/Math.sqrt(Math.PI):
          expRadius[i][j-5];
        d.centre_m=[x,r,0];
      }
    }
    yield {id:profile+'-L'+i+'-v'+j,input:q};
  }
}
function blocked(){
  return [
    ['other-profile','UNSUPPORTED_PROFILE','geometry.profile',flow,q=>q.geometry.profile='tractrix'],
    ['open-stub','CLOSED_END','boundary.kind',guide,q=>q.boundary.kind='open'],
    ['more-drivers','TOPOLOGY','driver.count',horn,q=>q.driver.count=2],
    ['unknown-law','LOSS_LAW','loss',flow,q=>q.loss.kind='stuffing'],
    ['unknown-model','TOPOLOGY','model',flow,q=>q.model='horn.folded/2'],
    ['extra-end','NO_EXTENSION','end.extension_m',flow,q=>q.end.extension_m=.02],
    ['direct-pressure','TERMINATION','end.kind',horn,q=>q.end={kind:'pressure-release',extension_m:0}],
    ['side-throat','HORN_FEED','geometry.tap_m',horn,q=>q.geometry.tap_m=.2]
  ].map(([id,reason,path,make,edit])=>{const input=make();edit(input);return {id,reason,path,input}});
}
module.exports={flow,horn,guide,smoke,matrix,blocked};
