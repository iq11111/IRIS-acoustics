// SPDX-License-Identifier: AGPL-3.0-only
// Explicit topology, never decided by S1/S0. The taper is not a v29 project,
// a list of constant channels, a transformer for a port, or a folded horn.
const TaperPlanSI=((math,base,ops,path,common)=>{
  'use strict';
  const schema='iris.taper.si/1';
  const {record,number,fail}=base;
  const check=(yes,code,key)=>{if(!yes)fail(code,key)};
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const delta=(a,b)=>a.map((x,i)=>x-b[i]);
  function chamber(boundary,g,driver,rho,c,m){
    const {rear,vtc_m3:vtc}=boundary;
    record(boundary,'boundary',['kind','rear','vtc_m3']);
    check(boundary.kind==='closed-rear','REAR_CHAMBER','boundary.kind');
    record(rear,'rear',['inside_m','driver_m3','braces_m3','ribs_m3']);
    check(Array.isArray(rear.inside_m)&&rear.inside_m.length===3,'DIMENSIONS','rear.inside_m');
    const gross=rear.inside_m.reduce((v,a)=>v*number(a,'rear.inside_m',1e-5,100),1);
    const net=['driver_m3','braces_m3','ribs_m3'].reduce((v,a)=>v-number(rear[a],'rear.'+a,0,1e6),gross);
    check(net>1e-10,'NO_AIR','rear.net_m3');
    number(vtc,'vtc_m3',0,1e4);
    const offset=delta(g.origin_m,driver.centre_m),axial=dot(offset,g.outward);
    check(Math.abs(1-dot(g.outward,driver.normal))<1e-10&&
      Math.hypot(...offset.map((x,i)=>x-axial*g.outward[i]))<=1e-9,'NOT_COAXIAL','driver.centre_m');
    check(vtc===0?Math.abs(axial)<=1e-10:axial>0,'THROAT_SPACING','boundary.vtc_m3');
    const K=(1+driver.vas_m3/net)/m.C;
    return {vtc_m3:vtc,Ct_m3_Pa:vtc/(rho*c*c),spacing_m:axial,K_N_m:K,
      rear:{...rear,gross_m3:gross,net_m3:net,cutoff_Hz:c/(2*Math.max(...rear.inside_m))}};
  }
  function prepare(input){
    const s=ops.copy(input);
    record(s,'input',['schema','model','air','geometry','boundary','end','loss','source',
      'driver','listener','frequencies_Hz','stations_m']);
    check(s.schema===schema,'SCHEMA','schema');
    const horn=s.model==='horn.front/1',qw=s.model==='qw.smooth/1',active=horn||qw;
    check(active||s.model==='waveguide.smooth/1','TOPOLOGY','model');
    record(s.air,'air',['c_m_s','rho_kg_m3']);
    const c=number(s.air.c_m_s,'air.c_m_s',100,2000);
    const rho=number(s.air.rho_kg_m3,'air.rho_kg_m3',.01,50);
    const duct=path.build(s.geometry,rho,c),g=duct.report;
    if(horn){
      check(g.tap_m===0,'HORN_FEED','geometry.tap_m');
      check(g.outlet_m2>=g.inlet_m2,'HORN_CONTRACTION','geometry.outlet_m2');
    }else{
      record(s.boundary,'boundary',['kind']);
      check(s.boundary.kind==='rigid','CLOSED_END','boundary.kind');
    }
    if(active){
      check(s.source?.kind==='voltage','EXCITATION','source.kind');
    }else{
      check(s.source?.kind==='flow','EXCITATION','source.kind');
      check(s.driver===null&&s.listener===null,'TOPOLOGY','driver');
      record(s.source,'source',['kind','flow_m3_s']);
      const q=s.source.flow_m3_s;
      check(Array.isArray(q)&&q.length===2,'PHASOR','source.flow_m3_s');
      for(const v of q)number(v,'source.flow_m3_s',-100,100);
      check(math.amp(q)>0,'ZERO_REFERENCE_FLOW','source.flow_m3_s');
    }
    const extension=common.portEnd(s.end,active);
    check(!extension,'NO_EXTENSION','end.extension_m');
    const alpha100=common.losses(s.loss),f=s.frequencies_Hz;
    check(Array.isArray(s.stations_m)&&s.stations_m.length<=64,'STATIONS','stations_m');
    common.frequencies(f,s.stations_m.length+3,true);
    s.stations_m.forEach((v,i)=>{
      number(v,'stations_m.'+i,0,g.length_m);
      if(i&&v<=s.stations_m[i-1])fail('STATION_ORDER','stations_m.'+i);
    });
    check(alpha100*Math.sqrt(f.at(-1)/100)*g.length_m<=12,'EXCESS_ATTENUATION','loss');
    const drive=active?common.motor(s.driver,s.source,s.listener,duct,rho,c,horn):null;
    if(active){
      const d=s.driver,listener=s.listener;
      const a=Math.sqrt(Math.max(horn?0:d.sd_m2,g.outlet_m2)/Math.PI);
      if(listener.quadrature==='edge-refined-gl6'&&2*Math.PI*f.at(-1)*a/c>256)
        fail('APERTURE_RESOLUTION','frequencies_Hz');
      check(!horn||dot(delta(listener.position_m,g.mouth_m),g.outward)>=-1e-10,
        'BEHIND_APERTURE','listener.position_m');
      if(horn)drive.throat=chamber(s.boundary,g,d,rho,c,drive.m);
      else{
        const v=delta(d.centre_m,g.source.point_m);
        const axial=dot(d.normal,g.outward);
        // A source in the end cap or a side tap on the circular wall.
        const end=g.tap_m===0&&Math.abs(axial+1)<1e-10&&Math.hypot(...v)<1e-9;
        const side=g.tap_m>0&&Math.abs(axial)<1e-10&&
          Math.hypot(...v.map((x,i)=>x-g.source.radius_m*d.normal[i]))<1e-9;
        check(end||side,'FEED_POSITION','driver.centre_m');
      }
    }
    return {s,c,rho,alpha100,duct,drive,horn};
  }
  return Object.freeze({schema,prepare});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./acoustic-ops.cjs'):AcousticOpsSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/taper.cjs'):TaperGeometrySI,
   typeof module!=='undefined'&&module.exports?require('./wave-plan.cjs'):WavePlanSI);
if(typeof module!=='undefined'&&module.exports)module.exports=TaperPlanSI;
