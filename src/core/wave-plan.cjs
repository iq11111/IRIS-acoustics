// SPDX-License-Identifier: AGPL-3.0-only
// Explicit boundaries for prescribed volume flow or one voltage-driven motor.
// Neither a compact duct nor a v29 project is an input to this solver.
const WavePlanSI=((math,base,data,cell,path)=>{
  'use strict';
  const {record,number,fail}=base;
  const schema='iris.waveguide.si/1',model='waveguide.qw/1';
  const known=(code,v,k)=>{if(!v)fail(code,k)};
  function frequencies(a,segments,trace){
    known('GRID',Array.isArray(a)&&a.length>0&&a.length<=4096,'frequencies_Hz');
    // Limit output size, not the number of physical turns in the solver.
    known('TRACE_SIZE',!trace||segments*a.length<=25000,'profile');
    a.forEach((f,i)=>{
      number(f,'frequencies_Hz.'+i,.001,2e4);
      if(i&&f-a[i-1]<1e-10*f)fail('GRID_ORDER','frequencies_Hz.'+i);
    });
  }
  function portEnd(e,active){
    if(e?.kind==='pressure-release'&&!active){
      record(e,'end',['kind','extension_m']);
      return number(e.extension_m,'end.extension_m',0,50);
    }
    if(e?.kind==='resistive'&&!active){
      record(e,'end',['kind','R_Pa_s_m3']);
      number(e.R_Pa_s_m3,'end.R_Pa_s_m3',1e-9,1e14);
    }else{
      known('TERMINATION',e?.kind===(active?'baffled-disk':'matched'),'end.kind');
      record(e,'end',['kind']);
    }
    return 0;
  }
  function losses(l){
    if(l?.kind==='lossless'){
      record(l,'loss',['kind']);return 0;
    }
    known('LOSS_LAW',l?.kind==='one-way-sqrt','loss');
    record(l,'loss',['kind','alpha100_Np_m']);
    return number(l.alpha100_Np_m,'loss.alpha100_Np_m',0,10);
  }
  function disk(area,point,normal,mic,reference,rho,c,rule){
    const rel=mic.map((x,i)=>x-point[i]);
    const z=rel.reduce((s,x,i)=>s+x*normal[i],0);
    const b=Math.hypot(...rel.map((x,i)=>x-normal[i]*z));
    // Neither microphone can lie on a radiating aperture.
    if(Math.abs(z)<1e-10&&b<=Math.sqrt(area/Math.PI)+1e-10)fail('ON_APERTURE','listener.position_m');
    return cell.piston(area,b,z,reference,rho,c,rule);
  }
  function motor(d,src,listener,duct,rho,c,frontHorn=false){
    record(src,'source',base.sourceKeys(src,['kind','voltage_Vrms','phase_rad','hp_Hz','lp_Hz','rs_ohm']));
    number(src.voltage_Vrms,'source.voltage_Vrms',0,1e4);
    number(src.phase_rad,'source.phase_rad',-2*Math.PI,2*Math.PI);
    number(src.rs_ohm,'source.rs_ohm',0,1e5);
    for(const k of ['hp_Hz','lp_Hz'])if(src[k]!==0)number(src[k],'source.'+k,.001,1e6);
    record(d,'driver',['count','polarity','fs_Hz','vas_m3','re_ohm','le_H','sd_m2','qms','qes',
      'blocked_RL','centre_m','normal','xmax_m','massConvention']);
    known('TOPOLOGY',d.count===1,'driver.count');
    known('POLARITY',d.polarity===1||d.polarity===-1,'driver.polarity');
    known('MASS_REFERENCE',d.massConvention==='Mms-2piston','driver.massConvention');
    for(const k of ['fs_Hz','vas_m3','re_ohm','sd_m2','qms','qes'])number(d[k],'driver.'+k,1e-10,1e6);
    number(d.sd_m2,'driver.sd_m2',1e-8,10);
    number(d.le_H,'driver.le_H',0,100);
    if(d.xmax_m!==null)number(d.xmax_m,'driver.xmax_m',1e-8,10);
    if(d.blocked_RL!==null){
      known('COIL_MODEL',Array.isArray(d.blocked_RL)&&[1,2].includes(d.blocked_RL.length)&&d.le_H===0,'driver.blocked_RL');
      for(const b of d.blocked_RL){
        record(b,'coil',['r_ohm','l_H']);
        number(b.r_ohm,'coil.r_ohm',1e-9,1e6);
        number(b.l_H,'coil.l_H',1e-12,100);
      }
    }
    const centre=path.vector(d.centre_m,'driver.centre_m'),normal=path.vector(d.normal,'driver.normal');
    known('DIRECTION',Math.abs(Math.hypot(...normal)-1)<=1e-10,'driver.normal');
    record(listener,'listener',['position_m','referenceDistance_m','quadrature']);
    known('QUADRATURE',['edge-refined-gl6','v29-gl6'].includes(listener.quadrature),'listener.quadrature');
    const mic=path.vector(listener.position_m,'listener.position_m');
    const r=number(listener.referenceDistance_m,'listener.referenceDistance_m',1e-5,1e4);
    const {mouth_m,outward}=duct.report,S=d.sd_m2;
    const front=frontHorn?null:disk(S,centre,normal,mic,r,rho,c,listener.quadrature);
    const mouth=disk(duct.out.area_m2,mouth_m,outward,mic,r,rho,c,listener.quadrature);
    const m=math.motor(d.fs_Hz,d.vas_m3,d.qms,d.qes,d.re_ohm,rho,c,S);
    // The rear-fed line replaces both reference terms in Mms. A front
    // horn replaces only the exposed side. It retains the rear air load.
    const airMass=(frontHorn?8:16)*rho*(S/Math.PI)**1.5/3;
    known('NONPOSITIVE_MOVING_MASS',m.M>airMass,'driver');
    const ref=rho*S*m.bl/(2*Math.PI*r*m.M*(d.re_ohm+src.rs_ohm));
    return {m,airMass,front,mouth,ref,phasor:[src.voltage_Vrms*Math.cos(src.phase_rad),
      src.voltage_Vrms*Math.sin(src.phase_rad)]};
  }
  function prepare(input){
    const s=data.copy(input);
    record(s,'input',['schema','model','air','geometry','closed','end','loss','source','driver',
      'listener','frequencies_Hz','profile']);
    known('SCHEMA',s.schema===schema,'schema');
    known('TOPOLOGY',s.model===model,'model');
    known('CLOSED_END',s.closed==='rigid','closed');
    known('FLAG',typeof s.profile==='boolean','profile');
    record(s.air,'air',['c_m_s','rho_kg_m3']);
    const c=number(s.air.c_m_s,'air.c_m_s',100,2000);
    const rho=number(s.air.rho_kg_m3,'air.rho_kg_m3',.01,50);
    const active=s.source?.kind==='voltage';
    if(!active){
      known('EXCITATION',s.source?.kind==='flow','source.kind');
      known('TOPOLOGY',s.driver===null&&s.listener===null,'driver');
      record(s.source,'source',['kind','flow_m3_s']);
      const q=s.source.flow_m3_s;
      known('PHASOR',Array.isArray(q)&&q.length===2,'source.flow_m3_s');
      for(const v of q)number(v,'source.flow_m3_s',-100,100);
      known('ZERO_REFERENCE_FLOW',math.amp(q)>0,'source.flow_m3_s');
    }
    const alpha100=losses(s.loss),extension=portEnd(s.end,active);
    const duct=path.build(s.geometry,rho,c,extension);
    frequencies(s.frequencies_Hz,duct.report.segments.length+2,s.profile);
    const bound=alpha100*Math.sqrt(s.frequencies_Hz.at(-1)/100)*duct.report.length_m;
    // Two-port products grow exponentially. Do not hide ill-conditioning.
    known('EXCESS_ATTENUATION',bound<=50,'loss');
    if(active&&s.listener?.quadrature==='edge-refined-gl6'){
      const a=Math.sqrt(Math.max(s.driver?.sd_m2||0,duct.out.area_m2)/Math.PI);
      if(2*Math.PI*s.frequencies_Hz.at(-1)*a/c>256)fail('APERTURE_RESOLUTION','frequencies_Hz');
    }
    const drive=active?motor(s.driver,s.source,s.listener,duct,rho,c):null;
    return {s,c,rho,alpha100,duct,drive};
  }
  return Object.freeze({schema,model,prepare,motor,portEnd,losses,frequencies});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./acoustic-ops.cjs'):AcousticOpsSI,
   typeof module!=='undefined'&&module.exports?require('./wave-cell.cjs'):WaveCellSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/wave-path.cjs'):WavePathSI);
if(typeof module!=='undefined'&&module.exports)module.exports=WavePlanSI;
