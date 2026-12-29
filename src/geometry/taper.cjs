// SPDX-License-Identifier: AGPL-3.0-only
// One straight, circular profile. Axial distance is the integration variable.
// Neither axial bends nor an implicit end extension are part of this geometry.
const TaperGeometrySI=((base,path)=>{
  'use strict';
  const {record,number,fail}=base;
  const pi=Math.PI;
  function validate(profile,S0,S1){
    if(profile!=='cone'&&profile!=='exponential')fail('UNSUPPORTED_PROFILE','geometry.profile');
    number(S0,'geometry.inlet_m2',1e-10,1e4);
    number(S1,'geometry.outlet_m2',1e-10,1e4);
  }
  // Sorting the end areas makes integration exactly invariant under reversal.
  // log(S1/S0) starts by rounding an almost-one quotient. Subtract first.
  function volume(profile,S0,S1,L){
    validate(profile,S0,S1);
    number(L,'geometry.length_m',1e-7,500);
    const lo=Math.min(S0,S1),hi=Math.max(S0,S1);
    if(lo===hi)return L*lo;
    if(profile==='cone')return L*(lo+Math.sqrt(lo*hi)+hi)/3;
    const r=Math.log1p((hi-lo)/lo);
    return L*lo*(Math.expm1(r)/r);
  }
  function logRadius(S0,S1){
    return S0<=S1 ? .5*Math.log1p((S1-S0)/S0):-.5*Math.log1p((S0-S1)/S1);
  }
  function area(profile,S0,S1,t){
    if(t===0||S0===S1)return S0;
    if(t===1)return S1;
    if(profile==='cone')return ((1-t)*Math.sqrt(S0)+t*Math.sqrt(S1))**2;
    return S0*Math.exp(2*logRadius(S0,S1)*t);
  }
  // In the editor the Vtc drawing is an equivalent frustum. Its length is
  // used to locate the mouth, never added to the Webster propagation length.
  function front(profile,S0,S1,L,Vtc,baseRadius){
    validate(profile,S0,S1);
    const r0=Math.sqrt(S0/pi);
    number(baseRadius,'baseRadius',1e-7,100);
    const spacing=3*number(Vtc,'vtc_m3',0,1e4)/(pi*(baseRadius**2+r0*baseRadius+r0**2));
    return {spacing_m:spacing,length_m:number(L,'length_m',1e-7,500),radius_m:t=>
      Math.sqrt(area(profile,S0,S1,number(t,'position',0,1))/pi)};
  }
  function section(g,x){
    const t=number(x,'position_m',0,g.length_m)/g.length_m;
    const S=area(g.profile,g.inlet_m2,g.outlet_m2,t);
    const r=Math.sqrt(S/pi);
    return {position_m:x,point_m:g.origin_m.map((a,i)=>a+x*g.outward[i]),
      radius_m:r,area_m2:S,perimeter_m:2*pi*r};
  }
  function build(g,rho,c){
    record(g,'geometry',['origin_m','mouth_m','profile','inlet_m2','outlet_m2','tap_m']);
    const start=path.vector(g.origin_m,'geometry.origin_m'),end=path.vector(g.mouth_m,'geometry.mouth_m');
    const delta=end.map((x,i)=>x-start[i]),L=Math.hypot(...delta);
    const {profile,inlet_m2:S0,outlet_m2:S1}=g;
    const V=volume(profile,S0,S1,L),outward=delta.map(x=>x/L);
    // Contrast is a numerical guard on propagation, not on a geometrical
    // integral used by legacy instruments with a rectangular shutter.
    if(Math.max(S0,S1)/Math.min(S0,S1)>1e6)fail('AREA_CONTRAST','geometry');
    const x=number(g.tap_m,'geometry.tap_m',0,L);
    if(x>=L)fail('TAP_AT_TERMINUS','geometry.tap_m');
    const a=Math.sqrt(S0/pi),b=Math.sqrt(S1/pi);
    const u=logRadius(S0,S1),exponential=profile==='exponential';
    const slope=exponential?Math.abs(u)*Math.max(a,b)/L:Math.abs(b-a)/L;
    const report={...g,origin_m:start,mouth_m:end,outward,length_m:L,effective_m:L,extension_m:0,
      airOnAxis_m3:V,maxWallSlope:slope,cutoff_Hz:1.8411837813406593*c/(2*pi*Math.max(a,b)),
      transition_Hz:exponential?Math.abs(u)*c/(2*pi*L):null};
    report.start=section(report,0);
    report.source=section(report,x);
    report.end=section(report,L);
    return {report,out:{area_m2:S1,Zc_Pa_s_m3:rho*c/S1}};
  }
  return Object.freeze({volume,logRadius,front,section,build});
})(typeof module!=='undefined'&&module.exports?require('../core/piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./wave-path.cjs'):WavePathSI);
if(typeof module!=='undefined'&&module.exports)module.exports=TaperGeometrySI;
