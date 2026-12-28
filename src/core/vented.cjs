// SPDX-License-Identifier: AGPL-3.0-only
// One straight circular vent and one driver. No network or browser I/O.
const VentedSI=((base,network,math,box,tube,wall)=>{
  'use strict';
  const schema='iris.vented.si/1',model='vented.rect.single.round/1',tau=2*Math.PI;
  const {amp,mul,arg}=math;
  const {record,fail,fields,number,pos}=base;
  const scale=(x,k)=>[x[0]*k,x[1]*k];
  const phase=x=>x[0]===0&&x[1]===0?null:arg(x);
  function validate(s){
    const g=base.validate(s,schema,'rectangular-vented',['port']);
    const p=record(s.port,'port',['kind','face','x_m','y_m','length_m','bore_m','wall_m',
      'end_over_d','dynamicViscosity_Pa_s','wallFriction','closure']);
    if(p.kind!=='straight-round'||!['open','plugged'].includes(p.closure))fail('TOPOLOGY','port');
    if(!['front','back','left','right','top','bottom'].includes(p.face))fail('MOUNT','port.face');
    fields(p,'port',['length_m','bore_m','wall_m','dynamicViscosity_Pa_s']);
    fields(p,'port',['x_m','y_m','end_over_d'],base.nonnegative);
    if(typeof p.wallFriction!=='boolean')fail('EXPECTED_BOOLEAN','port.wallFriction');
    if(p.length_m<g.wall_m)fail('TOO_SHORT','port.length_m');
    const t=tube.measure(g,p);
    if(t.gap.invalid)fail('INTERSECTS_WALL','port.length_m');
    if(t.edgeClearance_m< -1e-9)fail('MOUNT_OUTSIDE','port');
    fields(t,'port',['area_m2','perimeter_m','effectiveFree_m','effective_m']);
    number(t.gap.area,'port.gap.area_m2',0);
    number(t.gap.ratio,'port.gap.ratio',0);
    const v=box.box(g,t.displacement_m3);
    return {tube:t,volume:{...v,duct_m3:t.displacement_m3}};
  }
  function calculate(s,full,probe,instruments=null){
    const {tube:t,volume}=validate(s);
    const {air:{rho_kg_m3:rho,c_m_s:c},port:p,losses:l}=s;
    const {dynamicViscosity_Pa_s:mu}=p;
    const A=t.area_m2,g=t.gap;
    const blocked=g.blocked||p.closure==='plugged';
    const geometric={area_m2:A,perimeter_m:t.perimeter_m,displacement_m3:t.displacement_m3,
      clearance_m:g.clearance,clearArea_m2:g.area,equalArea_m:g.reference,areaRatio:g.ratio,
      endCorrection_m:t.endCorrection_m,freeLength_m:t.effectiveFree_m,
      effectiveLength_m:blocked?null:t.effective_m,gapCorrection_m:blocked?null:g.extra,
      restricted:!blocked&&g.active,blocked};
    function assemble(ctx){
      const {Cab,warn}=ctx;
      const fbFree=c/tau*Math.sqrt(A/(ctx.V*t.effectiveFree_m));
      if(blocked){
        warn(g.blocked?'PORT_TOUCHES_WALL':'PORT_PLUGGED');
        const a=base.closed(s,ctx);
        return {...a,alignment:{...a.alignment,fb_Hz:null},
          extensions:{duct:{...geometric,fbFree_Hz:fbFree},portLoss:null}};
      }
      // The end correction is the compact termination. The extra nominal
      // slit inertia determines Fb only. The dynamic slit replaces it in Z.
      const mass=network.series([
        {kind:'mass',kg_m4:rho*p.length_m/A},
        {kind:'radiationMass',kg_m4:rho*t.endCorrection_m/A}
      ]);
      const Map=pos(rho*t.effective_m/A,'Map');
      const wb=pos(1/Math.sqrt(Map*Cab),'wb');
      const G=l.ql===null?0:wb*Cab/l.ql,Ra=l.qa===null?0:1/(wb*Cab*l.qa);
      const coef=p.wallFriction?wall.wallCoefficient(rho,mu,t.perimeter_m,p.length_m,A,0):0;
      const resistanceAtFb=coef*Math.sqrt(wb);
      const extra=(w)=>wall.impedance(g,rho,w,mu);
      const nominal=extra(wb);
      const portR=resistanceAtFb+nominal.R;
      const x=mass.mass_kg_m4*wb+nominal.X;
      const delta=wall.thickness(rho,mu,wb);
      const channel={elements:[...mass.elements,{kind:'wallFriction',enabled:p.wallFriction},
          {kind:'dynamicSlit',enabled:g.active}],
        impedance(w){
          const z=mass.impedance(w);
          if(coef)z[0]+=coef*Math.sqrt(w);
          if(g.active){const gap=extra(w);z[0]+=gap.R;z[1]+=gap.X}
          // Existing single-frequency diagnostic supplied by the host.
          // It never changes nominal tuning or a saved project.
          if(probe&&w===probe.omega&&probe.resistance>z[0])z[0]=probe.resistance;
          return z;
        }};
      const aperture=base.piston({...s.geometry,face:p.face,x_m:p.x_m,y_m:p.y_m},s.listener,A,c);
      const quarter=c/(4*p.length_m);
      if(g.active)warn('PARALLEL_SLIT_ESTIMATE');
      if(!instruments&&p.face===s.geometry.face&&Math.hypot(p.x_m-s.geometry.x_m,p.y_m-s.geometry.y_m)<
          Math.sqrt(ctx.S/Math.PI)+p.bore_m/2+p.wall_m)warn('CHECK_APERTURE_OVERLAP');
      if(p.wallFriction&&delta>0.1*A/t.perimeter_m)warn('CHECK_THIN_LAYER_AT_FB');
      if(p.face!=='front'&&s.geometry.face==='front')warn('NO_CABINET_SHADOW');
      if(s.frequencies_Hz[s.frequencies_Hz.length-1]>quarter)warn('CHECK_LUMPED_DUCT',{quarter_Hz:quarter});
      const extensions={
        duct:{...geometric,fbFree_Hz:fbFree,quarter_Hz:quarter,distance_m:aperture.r,
          nominalMass_kg_m4:Map,baseMass_kg_m4:mass.mass_kg_m4,velocityConvention:'peak'},
        portLoss:{resistance_Pa_s_m3:portR,wall_Pa_s_m3:resistanceAtFb,slit_Pa_s_m3:nominal.R,
          slitReactive_Pa_s_m3:nominal.X,skinDepth_m:delta,q:portR>0?x/portR:null,
          gapQ:nominal.R>0?x/nominal.R:null,leak_m3_Pa_s:G,absorption_Pa_s_m3:Ra}};
      for(const item of Object.values(extensions))for(const k of Object.keys(item)){
        if(typeof item[k]==='number')number(item[k],k);
      }
      function capture(row,{step,f,volts,primary,aux,leak,kernel}){
        const {Up,z,a:{Ud}}=step;
        const toPressure=v=>[-rho*f*v[1]*volts,rho*f*v[0]*volts];
        const peak=Math.SQRT2*volts*amp(Up)/A;
        row.portResistance_Pa_s_m3=z[0];row.portFlowTransferPhase_rad=phase(Up);
        row.portVelocityPeak_m_s=peak;row.gapVelocityPeak_m_s=peak*A/g.area;
        row.primaryPressure_Pa=toPressure(primary);
        row.portPressure_Pa=toPressure(aux);
        if(!Number.isFinite(peak+row.gapVelocityPeak_m_s)||
            !Number.isFinite(row.primaryPressure_Pa[0])||!Number.isFinite(row.primaryPressure_Pa[1])||
            !Number.isFinite(row.portPressure_Pa[0])||!Number.isFinite(row.portPressure_Pa[1]))
          fail('NUMERIC_OVERFLOW','port.'+f);
        if(full){
          row.portImpedance_Pa_s_m3=z;row.portFlow_m3_s=scale(Up,volts);
          row.portFlowPhase_rad=phase(row.portFlow_m3_s);
          row.leakFlow_m3_s=leak?scale(leak,volts):[0,0];
          row.portVelocityRms_m_s=peak/Math.SQRT2;
          row.conePressure_Pa=toPressure(mul(kernel,Ud));
          row.leakPressure_Pa=leak?toPressure(mul(kernel,leak)):[0,0];
          row.conePressureRms_Pa=amp(row.conePressure_Pa);
          row.portPressureRms_Pa=amp(row.portPressure_Pa);
          row.leakPressureRms_Pa=amp(row.leakPressure_Pa);
          row.conePressurePhase_rad=phase(row.conePressure_Pa);
          row.portPressurePhase_rad=phase(row.portPressure_Pa);
          row.leakPressurePhase_rad=phase(row.leakPressure_Pa);
          row.primaryPressurePhase_rad=phase(row.primaryPressure_Pa);
          row.withinDuctLimit=f<=quarter;
        }
      }
      return {outlet:channel,window2:aperture,alignment:{fc_Hz:null,qtc:null,fb_Hz:wb/tau},
        Rbox:0,G,Ra,capture,extensions,traceFlow:!!probe?.traceFlow};
    }
    const result=base.calculate(s,full,volume,model,'iris.vented',assemble,instruments);
    if(blocked&&full)for(const r of result.rows){
      r.portFlow_m3_s=[0,0];r.leakFlow_m3_s=[0,0];
      r.primaryPressure_Pa=r.pressure_Pa.slice();r.conePressure_Pa=r.pressure_Pa.slice();
      r.conePressurePhase_rad=r.primaryPressurePhase_rad=r.pressurePhase_rad;
      r.portPressure_Pa=[0,0];r.leakPressure_Pa=[0,0];
      r.portFlowTransferPhase_rad=r.portFlowPhase_rad=r.portPressurePhase_rad=r.leakPressurePhase_rad=null;
      r.conePressureRms_Pa=r.pressureRms_Pa;r.portPressureRms_Pa=r.leakPressureRms_Pa=0;
      r.portVelocityRms_m_s=r.portVelocityPeak_m_s=r.gapVelocityPeak_m_s=0;
      r.portImpedance_Pa_s_m3=r.portResistance_Pa_s_m3=null;
    }
    return result;
  }
  const solve=s=>calculate(s,true,null);
  const curve=(s,probe=null)=>calculate(s,false,probe);
  return Object.freeze({schema,model,solve,curve,run:calculate,validate,grid513:base.grid513});
})(typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./network.cjs'):NetworkSI,
   typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/airbox.cjs'):AirBoxSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/tube.cjs'):TubeSI,
   typeof module!=='undefined'&&module.exports?require('./boundary.cjs'):BoundarySI);
if(typeof module!=='undefined'&&module.exports)module.exports=VentedSI;
