// SPDX-License-Identifier: AGPL-3.0-only
// Native SI response. No UI values, rounding, browser state, mutable caches or external I/O.
const ChambersSI=((math,base,graph,builder,passive)=>{
  'use strict';
  const {amp,arg,mul,sum}=math,{scale,sub,power}=graph,tau=2*Math.PI;
  const phase=z=>amp(z)===0?null:arg(z);
  const db=x=>x>0?20*Math.log10(x):null;
  const phasor=(angle,gain=1)=>[gain*Math.cos(angle),gain*Math.sin(angle)];
  // The sole pressure operator sees only signed exterior flows. Translating
  // the microphone phase origin by its nominal distance matches the v29 room handoff.
  function point(plan,f){
    const {s,links,circuit}=plan,raw=circuit.at(f);
    const {source,listener:{distance_m:r},air:{rho_kg_m3:rho,c_m_s:c},driver:{sd_m2:S}}=s;
    const filter=math.stimulus(f,source.hp_Hz,source.lp_Hz,source);
    const ports=[],out=[];
    function radiate(id,flow,range,dx,disk=null){
      const kernel=disk?disk.response(tau*f):phasor(-tau*f*(range-r)/c,1/range);
      const pressure=mul([0,rho*f],mul(flow,kernel));
      out.push({id,flow,pressure,offset_m:dx,distance_m:range});
    }
    const seats=plan.v.mounts;
    for(const [i,l] of links.entries()){
      const U=mul(filter,raw.linkFlow[i]);
      ports.push(U);
      if(!l.internal&&!plan.pr)radiate(l.id,l.to==='outside'?U:scale(U,-1),l.range_m,l.offset_m);
    }
    for(const [i,h] of s.heads.entries()){
      if(h.positive==='outside'||h.negative==='outside'){
        const flow=scale(mul(filter,raw.v[i]),h.positive==='outside'?S:-S);
        if(plan.pr)radiate(h.id,flow,seats.active.range_m,seats.active.offset_m,plan.pr.active);
        else radiate(h.id,flow,r,0);
      }
    }
    if(plan.pr&&links.length)radiate(s.radiator.id,ports[0],seats.passive.range_m,seats.passive.offset_m,plan.pr.passive);
    const total=out.reduce((p,o)=>sum(p,o.pressure),[0,0]);
    const magnitude=out.reduce((a,o)=>a+amp(o.pressure),0);
    // A round-off residue of destructive interference has no phase or delay.
    // Use the same relative conditioning guard as the stage 3B array.
    const cancelled=plan.mirrorNull||(out.length>1&&amp(total)<=16*Number.EPSILON*magnitude);
    return {f,raw,filter,ports,out,velocity:raw.v.map(v=>mul(v,filter)),current:mul(raw.current,filter),
      pressures:raw.p.map(y=>mul(y,filter)),transfer:cancelled?[0,0]:total};
  }
  function reference(plan){
    const {s,mechanics:m}=plan;
    const n=s.heads.length,k=s.connection==='series'?n:1;
    return s.air.rho_kg_m3*s.driver.sd_m2*m.bl/(tau*s.listener.distance_m*m.M*
      (k*s.driver.re_ohm+(n/k)*s.source.rs_ohm));
  }
  const {delays}=graph;
  function describe(plan,t,delay,ref){
    const {s,cells,links,mechanics:m,circuit}=plan;
    const {f,raw,out,filter,transfer}=t;
    const w=tau*f,source=s.source,gain=phasor(source.phase_rad,source.voltage_Vrms);
    const lift=z=>mul(z,gain),V=lift(filter),effective=z=>mul(z,V);
    const I=effective(raw.current),terminal=effective(raw.terminal);
    const P=power(V,I),load=power(terminal,I);
    const pressure=lift(transfer);
    const chambers=cells.map((a,i)=>{
      const p=effective(raw.p[i]),storage=effective(raw.storage[i]),leak=scale(p,a.leak_m3_Pa_s);
      const spring=sub(storage,leak);
      return {id:a.id,pressure_Pa:p,phase_rad:phase(p),volumeFlow_m3_s:storage,leak_m3_s:leak,
        continuity_m3_s:effective(raw.continuity[i]),leak_W:a.leak_m3_Pa_s*amp(p)**2,
        absorption_W:a.absorption_Pa_s_m3*amp(spring)**2};
    });
    const ducts=plan.pr?[]:links.map((a,i)=>{
      const flow=lift(t.ports[i]),z=raw.Z[i];
      const delta=circuit.graph.links[i].incidence.reduce((q,b,j)=>sum(q,scale(chambers[j].pressure_Pa,b)),[0,0]);
      return {id:a.id,from:a.from,to:a.to,internal:a.internal,flow_m3_s:flow,phase_rad:phase(flow),
        pressureDrop_Pa:delta,impedance_Pa_s_m3:z,velocityPeak_m_s:Math.SQRT2*amp(flow)/a.area_m2,
        loss_W:a.resistance_Pa_s_m3*amp(flow)**2};
    });
    const heads=s.heads.map((h,i)=>{
      const v=lift(t.velocity[i]),x=[v[1]/w,-v[0]/w],localI=effective(raw.headCurrents[i]);
      const u=effective(raw.headVoltages[i]);
      const cone=scale(v,s.driver.sd_m2);
      const acousticLoad=circuit.graph.heads[i].injection_m2.reduce((p,k,j)=>sum(p,scale(chambers[j].pressure_Pa,k)),[0,0]);
      const force=scale(localI,m.bl);
      return {...h,current_A:localI,voltage_V:u,terminalActive_W:power(u,localI)[0],velocity_m_s:v,
        displacement_m:x,displacementRms_m:amp(x),displacementPeak_m:amp(x)*Math.SQRT2,
        velocityPhase_rad:phase(v),coneFlow_m3_s:cone,driveForce_N:force,acousticLoad_N:acousticLoad,
        coilReLoss_W:s.driver.re_ohm*amp(localI)**2,blockedLoss_W:(raw.coil[0]-s.driver.re_ohm)*amp(localI)**2,
        mechanicalLoss_W:m.R*amp(v)**2};
    });
    const pr=plan.pr?passive.response(plan,w,links.length?lift(t.ports[0]):null,chambers[0].pressure_Pa):null;
    if(pr)Object.assign(heads[0],passive.travel(heads[0].velocity_m_s,w,s.heads[0].xmax_m));
    const radiation=out.map(o=>{
      const y=lift(o.pressure);
      return {id:o.id,offset_m:o.offset_m,distance_m:o.distance_m,flowOut_m3_s:lift(o.flow),
        pressure_Pa:y,phase_rad:phase(y),spl_dB:db(amp(y)/2e-5)};
    });
    const sourceLoss_W=source.rs_ohm*amp(I)**2;
    const cuts=(a,k)=>a.reduce((x,h)=>x+h[k],0);
    const energy={sourceLoss_W,coilRe_W:cuts(heads,'coilReLoss_W'),blocked_W:cuts(heads,'blockedLoss_W'),
      mechanical_W:cuts(heads,'mechanicalLoss_W'),leaks_W:cuts(chambers,'leak_W'),
      absorption_W:cuts(chambers,'absorption_W'),ducts_W:cuts(ducts,'loss_W')};
    if(pr)energy.passive_W=pr.loss_W;
    energy.residual_W=P[0]-Object.values(energy).reduce((a,b)=>a+b,0);
    return {frequency_Hz:f,sourceVoltage_V:V,current_A:I,terminalVoltage_V:terminal,impedance_ohm:raw.impedance,
      impedancePhase_rad:raw.impedance?phase(raw.impedance):null,
      pressure_Pa:pressure,pressureRms_Pa:amp(pressure),pressurePhase_rad:phase(pressure),
      pressurePerVolt_Pa_V:transfer,transferPhase_rad:phase(transfer),relative_dB:db(amp(transfer)/ref),
      spl_dB:db(amp(pressure)/2e-5),delay_s:delay,sourceActive_W:P[0],terminalActive_W:load[0],
      terminalReactive_var:load[1],energy,heads,chambers,ducts,radiation,
      ...(pr?{passive:pr}:{}),withinCompactLimit:f<=plan.applicability.compact_Hz};
  }
  // Connected half-power band about the highest *sampled* in-range peak.
  // The legacy reader retains its historical window and bisection count.
  function band(plan,points,limit,legacy=false){
    const useful=points.filter(t=>t.f<=limit);
    if(useful.length<2)return null;
    const mag=t=>amp(t.transfer);
    const i=useful.reduce((m,t,j)=>mag(t)>mag(useful[m])?j:m,0);
    const high=useful[i],peak=mag(high);
    if(peak===0)return null;
    const threshold=peak/Math.SQRT2;
    function edge(dir){
      let j=i;
      while(useful[j]&&mag(useful[j])>=threshold)j+=dir;
      if(!useful[j])return null;
      let low=useful[j].f,inside=useful[j-dir].f;
      for(let k=0;k<(legacy?16:48);k++){
        const mid=(low+inside)/2;
        if(mag(point(plan,mid))<threshold)low=mid;else inside=mid;
      }
      return (low+inside)/2;
    }
    const lo=edge(-1),hi=edge(1);
    return {gridPeak_Hz:high.f,peak_dB:db(peak/reference(plan)),lower_Hz:lo,upper_Hz:hi,
      threshold_dB:db(threshold/reference(plan)),edgePeak:i===0||i===useful.length-1,
      split:useful.some(t=>mag(t)>=threshold&&((lo!==null&&t.f<lo)||(hi!==null&&t.f>hi)))};
  }
  function validateNumbers(value,path){
    if(typeof value==='number')base.number(value,path);
    else if(value!==null&&typeof value==='object'){
      for(const key of Object.keys(value))validateNumbers(value[key],path+'.'+key);
    }else if(value!==null&&typeof value!=='boolean'&&typeof value!=='string')base.fail('OUTPUT_TYPE',path);
  }
  function solve(input){
    const plan=builder.compile(input),{s,v,circuit,mechanics,diagnostics,applicability}=plan;
    const sweep=s.frequencies_Hz.map(f=>point(plan,f));
    const delay=delays(sweep),ref=base.pos(reference(plan),'reference');
    const rows=sweep.map((t,i)=>describe(plan,t,delay[i],ref));
    const isBand=!plan.pr&&s.topology!=='iso-sealed';
    const passband=!isBand?null:band(plan,sweep,applicability.compact_Hz);
    if(isBand&&(!passband||passband.edgePeak||passband.lower_Hz===null||passband.upper_Hz===null))
      diagnostics.push({code:'INCOMPLETE_BAND',severity:'warning',id:'frequencies_Hz'});
    const result={schema:'iris.chambers.response/1',model:'chambers.compact/1',topology:s.topology,
      network:s,incidence:circuit.graph,volume:v,passband,diagnostics,applicability,reference:{
        pressure_Pa:2e-5,relative_Pa_V:ref,convention:'exp(+jwt), RMS, listener phase relative to r/c'},
      motor:{mms_kg:mechanics.M,cms_m_N:mechanics.C,rms_Ns_m:mechanics.R,bl_N_A:mechanics.bl},rows};
    if(plan.pr){
      result.model='chambers.pr/1';
      result.alignment=passive.summary(s,rows,plan,diagnostics);
    }
    validateNumbers(result,'response');
    return result;
  }
  function diagnose(input){
    try{
      const plan=builder.compile(input);
      return {ok:true,model:plan.pr?'chambers.pr/1':'chambers.compact/1',topology:plan.s.topology,diagnostics:plan.diagnostics};
    }catch(e){if(!e.code||!e.path)throw e;return {ok:false,code:e.code,path:e.path}}
  }
  return Object.freeze({schema:builder.schema,solve,diagnose,point,describe,delays,band,reference});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./chamber-circuit.cjs'):ChamberCircuitSI,
   typeof module!=='undefined'&&module.exports?require('./chamber-plan.cjs'):ChamberPlanSI,
   typeof module!=='undefined'&&module.exports?require('./passive.cjs'):PassiveBranchSI);
if(typeof module!=='undefined'&&module.exports)module.exports=ChambersSI;
