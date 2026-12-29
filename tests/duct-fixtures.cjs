// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Synthetic normalized SI networks. No user files, forecasts or measured data.
const {build}=require('../src/core/ema.cjs');
const template=require('../examples/vented.json');
const faces=['front','back','left','right','top','bottom'];
const axis=k=>[['left','right'],['top','bottom'],['front','back']].findIndex(a=>a.includes(k));
const section=(w,h,l)=>({width_m:w,height_m:h,length_m:l});
const specified=(a=0,b=0)=>({kind:'specified',outside_m:a,inside_m:b});
const mouths={A:[.100,.100],B:[.050,.150],C:[.150,.050]};
const grid=[10,12.8,16,19,23,27,31,34,39,48,57,71,89,110,144,181];
function fixture(mode,n=1,k=1,face='front',edge='bottom'){
  const x=structuredClone(template),g=x.geometry,t=g.wall_m;
  const orient=mode==='rotate',step=Object.hasOwn(mouths,mode);
  const elbow=['elbow','slit','rotate'].includes(mode);
  const anchored=elbow||mode==='shelf';
  const cols=Math.ceil(n/2),W=.36+.26*cols,H=.72,D=.68;
  const m=g.outer_m=orient?[.674,.527,.603]:[W,H,D];
  const z=axis(face),v=axis(edge),a=z===0?2:0,b=z===1?2:1;
  const mounts=Array.from({length:n},(_,i)=>orient?
    {face,x_m:m[a]/2+.008,y_m:m[b]/2-.006}:
    {face,x_m:.15+.26*(i%cols),y_m:i<cols?.165:.433});
  Object.assign(g,mounts[0],{driver_m3:.00145});
  const thin=mode==='slit'?.043:orient?.029:.032;
  const L=elbow?m[z]+(mode==='slit'?m[v]-3*t-thin-.009:.112):mode==='shelf'?.309:.245;
  const sides=anchored?[v===b?m[a]-2*t:thin,v===b?thin:m[b]-2*t]:[.084,.121];
  const wallFriction=elbow||mode==='shelf'||n%2===0;
  const sections=step?mouths[mode].map(h=>section(.1,h,.30)):[section(...sides,L)];
  x.port={schema:'iris.rect-duct.si/1',kind:'rect-duct',route:elbow?'elbow':'straight',face,
    edge:anchored?edge:null,x_m:anchored?null:W-.14,y_m:anchored?null:.302,sections,
    end:step?specified(.012,.023):{kind:'v29-area',factor:.732},
    wallFriction,dynamicViscosity_Pa_s:.0000181,closure:'open',
    keepouts:mounts.map(()=>({frame_m:.225,cut_m:.201,depth_m:.135,motor_m:.128,vent_m:.025,ventBore_m:.025}))};
  Object.assign(x.driver,{sd_m2:.0248,fs_Hz:37.5,qms:4.85,qes:.453,re_ohm:3.7,le_H:.00086,vas_m3:.039});
  if(n%3===0)Object.assign(x.driver,{sd_m2:.0206,fs_Hz:43,qms:3.7,qes:.526,re_ohm:5.8,le_H:.0011,vas_m3:.028});
  x.losses=mode==='A'||mode==='free'?{gamma:1,ql:null,qa:null}:{gamma:1.035,ql:7.4,qa:44};
  x.air=n%2===0?{c_m_s:346,rho_kg_m3:1.19}:{c_m_s:343,rho_kg_m3:1.204};
  x.source={voltage_Vrms:n%2===0?5.12:2.83,rs_ohm:step?.18:0,hp_Hz:0,lp_Hz:0};
  x.listener={distance_m:2.6,angle_rad:orient?.52:-.24};
  x.frequencies_Hz=grid.slice();
  return build(x,mounts,k,Array(n).fill(1),n%2?0:.31);
}
function* batches(){
  for(let n=1;n<=10;n++)for(let k=1;k<=n;k++)if(n%k===0){
    for(const mode of ['free','shelf','elbow','slit','A','B','C']){
      yield {id:'duct-'+mode+'-'+k+'s'+(n/k)+'p',input:fixture(mode,n,k)};
    }
  }
}
function* rotations(){
  for(const face of faces)for(const edge of faces)if(axis(face)!==axis(edge))
    yield {id:'elbow-'+face+'-'+edge,input:fixture('rotate',1,1,face,edge)};
}
function smoke(){
  return [['free',1,1],['shelf',3,3],['slit',4,2],['B',2,1],['C',10,5],['rotate',1,1,'right','back']]
    .map(args=>({id:'small-'+args.join('-'),input:fixture(...args)}));
}
module.exports={fixture,section,specified,smoke,batches,rotations};
