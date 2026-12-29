// SPDX-License-Identifier: AGPL-3.0-only
// Passive attachment: no electrical port. The link coordinate points from
// chamber to atmosphere. Positive internal pressure drives outward motion.
const PassiveBranchSI=((math,base,graph,geometry)=>{
  'use strict';
  const {pos,nonnegative,fields,record,fail}=base;
  const {amp}=math,{scale,power}=graph,tau=2*Math.PI;
  const free=s=>s.radiator.state==='free';
  function validate(s){
    const g=s.geometry;
    record(g,'geometry',['kind','outer_m','wall_m','active','passive','brace_m3','ribs_m3']);
    if(g.kind!=='pr-rect'||s.connection!=='single')fail('TOPOLOGY','geometry');
    if(!Array.isArray(g.outer_m)||g.outer_m.length!==3)fail('DIMENSIONS','geometry.outer_m');
    for(const x of g.outer_m)pos(x,'geometry.outer_m');
    pos(g.wall_m,'geometry.wall_m');fields(g,'geometry',['brace_m3','ribs_m3'],nonnegative);
    for(const k of ['active','passive']){
      const a=g[k],name='geometry.'+k;
      const seat=['frame_m','cut_m','depth_m','u_m','v_m'];
      record(a,name,['face','displaced_m3',...seat]);
      fields(a,name,seat);
      nonnegative(a.displaced_m3,name+'.displaced_m3');
    }
    const keys=['sd_m2','mms_kg','compliance_m_N'],extra=['addedMass_kg','resistance_Ns_m'];
    const p=record(s.radiator,'radiator',['id','from','to','state','xmax_m',...keys,...extra]);
    if(!['free','locked'].includes(p.state))fail('MEMBRANE_STATE','radiator.state');
    if(p.from!=='rear'||p.to!=='outside')fail('BAD_ENDPOINT','radiator');
    fields(p,'radiator',keys);
    fields(p,'radiator',extra,nonnegative);
    if(p.xmax_m!==null)pos(p.xmax_m,'radiator.xmax_m');
    if(s.heads[0].xmax_m!==null)pos(s.heads[0].xmax_m,'heads.0.xmax_m');
  }
  function parameters(p,Cab){
    const mass_kg=pos(p.mms_kg+p.addedMass_kg,'radiator.mass_kg');
    const suspension=pos(1/p.compliance_m_N,'radiator.stiffness');
    const stiffness=pos(suspension+p.sd_m2**2/pos(Cab,'cell.C'),'radiator.loadedStiffness');
    return {mass_kg,free_Hz:pos(Math.sqrt(suspension/mass_kg)/tau,'radiator.free_Hz'),
      fixedDriver_Hz:pos(Math.sqrt(stiffness/mass_kg)/tau,'radiator.fixedDriver_Hz'),stiffness_N_m:stiffness};
  }
  function impedance(p,mass_kg){
    return graph.membrane({mass_kg,sd_m2:p.sd_m2,compliance_m_N:p.compliance_m_N,resistance_Ns_m:p.resistance_Ns_m});
  }
  function measure(s){return geometry.measure(s.geometry,s,fail)}
  function prepare(s,v,warn){
    const a=v.cells[0],p=s.radiator,d=s.heads[0];
    const info=parameters(p,a.compliance_m3_Pa);
    // Freeze the same loss coefficients for the immobilized comparison.
    a.isolated_Hz=free(s)?info.fixedDriver_Hz:null;
    const disk=(seat,sd)=>math.disk(sd,seat.transverse_m,seat.axial_m,s.listener.distance_m,s.air.c_m_s);
    const mounts=v.mounts;
    const active=disk(mounts.active,s.driver.sd_m2),passive=disk(mounts.passive,p.sd_m2);
    const load=impedance(p,info.mass_kg);
    const links=free(s)?[{kind:'membrane',id:p.id,from:p.from,to:p.to,sd_m2:p.sd_m2,load,
      internal:false,range_m:passive.r,offset_m:mounts.passive.offset_m}]:[];
    if(!free(s))warn('IMMOBILIZED_KEEP_DISPLACEMENT',p.id);
    if(s.geometry.brace_m3||s.geometry.ribs_m3)warn('CHECK_OBJECT_CLEARANCE_SEPARATELY','geometry');
    if(!s.source.voltage_Vrms)warn('NO_EXCITATION','source');
    if(s.listener.distance_m<Math.max(...s.geometry.outer_m))warn('CHECK_FAR_FIELD','listener');
    for(const [id,seat] of [[d.id,mounts.active],[p.id,mounts.passive]]){
      if(id===p.id&&!free(s))continue;
      if(seat.face!=='front')warn('NO_CABINET_SHADOW',id);
      if((id===p.id?p:d).xmax_m===null)warn('UNKNOWN_EXCURSION_LIMIT',id);
    }
    return {links,active,passive,load,info};
  }
  function travel(v,w,xmax){
    const x=[v[1]/w,-v[0]/w],peak=amp(x)*Math.SQRT2;
    return {velocity_m_s:v,velocityRms_m_s:amp(v),velocityPeak_m_s:amp(v)*Math.SQRT2,
      displacement_m:x,displacementRms_m:amp(x),displacementPeak_m:peak,
      xmax_m:xmax,exceedsXmax:xmax===null?null:peak>xmax};
  }
  function response(plan,w,flow,pressure){
    const {radiator:p}=plan.s;
    const U=flow??[0,0],v=scale(U,1/p.sd_m2);
    const Z=plan.pr.load.impedance(w),area=p.sd_m2;
    const loss=p.resistance_Ns_m*amp(v)**2;
    return {id:p.id,state:p.state,...travel(v,w,p.xmax_m),
      flowOut_m3_s:U,pressureDrop_Pa:pressure,pressureForce_N:scale(pressure,area),
      impedance_Pa_s_m3:Z,mechanical_Ns_m:scale(Z,area**2),loss_W:loss,
      pressureWork_W:power(pressure,U)[0],velocityPhase_rad:amp(v)?math.arg(v):null};
  }
  function summary(s,rows,plan,diagnostics){
    for(const [id,check] of [[s.heads[0].id,r=>r.heads[0]],[s.radiator.id,r=>r.passive]]){
      const row=rows.find(r=>check(r).exceedsXmax);
      if(row)diagnostics.push({severity:'warning',id,code:'EXCURSION_LIMIT',first_Hz:row.frequency_Hz});
    }
    return {state:s.radiator.state,parameters:plan.pr.info,
      fb_Hz:plan.cells[0].isolated_Hz,
      tuning:'lossless fixed active diaphragm, not the poles of the coupled system'};
  }
  return Object.freeze({validate,measure,prepare,parameters,impedance,travel,response,summary});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./chamber-circuit.cjs'):ChamberCircuitSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/passive.cjs'):PassiveGeometrySI);
if(typeof module!=='undefined'&&module.exports)module.exports=PassiveBranchSI;
