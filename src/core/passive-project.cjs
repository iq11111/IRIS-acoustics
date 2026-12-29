// SPDX-License-Identifier: AGPL-3.0-only
// v29 uses grams, mm/N, cm², litres, and a Qms measured WITHOUT weights.
// Resolve the unloaded damping once at this boundary. No UI or mutable state.
const PassiveProject=((math,basis,branch,plan,engine)=>{
  'use strict';
  const tau=2*Math.PI;
  const db=x=>20*Math.log10(Math.max(1e-12,x));
  function exclusion(q,a=q.pr25){
    if(!q.activePR25||q.vent||q.horn||q.fold||q.bp22||q.ortho27||q.shape29||
       q.isobaric&&q.isobaric!=='single')return 'OTHER_TOPOLOGY';
    if(!a||a.n!==1||q.twin21)return 'ARRAY';
    if(q.foam20)return 'POROUS_LAYER';
    if(q.source13)return 'FLEX_PROBE';
    if(q.contour29||q.driverWall29&&q.driverWall29!=='front'||q.mount&&q.mount!=='front'||
       q.cut===0||q.depth===0||q.disp<0)return 'SPECIAL_MOUNT';
    return null;
  }
  function radiator(a){
    const mass=a.m*.001,compliance=a.cms*.001;
    return {id:'pr',from:'rear',to:'outside',state:'free',sd_m2:a.sd/1e4,
      mms_kg:mass,addedMass_kg:a.add*.001,compliance_m_N:compliance,
      resistance_Ns_m:Math.sqrt(mass/compliance)/a.q,xmax_m:a.x===0?null:a.x*.001};
  }
  function massForHz(a,Cab,hz){
    const p=radiator(a);
    if(!(Number.isFinite(hz)&&hz>0))basis.bad('target_Hz');
    return branch.parameters(p,Cab).stiffness_N_m*1000/(tau*hz)**2-a.m;
  }
  function fromEffective(q,a=q.pr25,grid=math.grid513()){
    const reason=exclusion(q,a);if(reason)basis.bad('pr25',reason);
    if(!Array.isArray(a.spots)||a.spots.length!==1||!a.spots[0])basis.bad('pr25.spots');
    const s=basis.toSI(q,plan.schema,'pr-rect',{grid});
    const seat=(x,y,face,p)=>({face,u_m:x*.001,v_m:y*.001,frame_m:p.diam*.001,cut_m:p.cut*.001,
      depth_m:p.depth*.001,displaced_m3:p.disp*.001});
    const {face,u,v}=a.spots[0];
    const {kind,outer_m,wall_m,brace_m3,ribs_m3}=s.geometry;
    const geometry={kind,outer_m,wall_m,brace_m3,ribs_m3,
      active:seat(q.x,q.y,'front',q),passive:seat(u,v,face,a)};
    // Leakage is active on v29 PR even when the fill profile is disabled.
    return {schema:plan.schema,topology:'pr-single',geometry,driver:s.driver,air:s.air,listener:s.listener,
      frequencies_Hz:grid,source:{...s.source,phase_rad:0},connection:'single',
      heads:[{id:'h1',positive:'outside',negative:'rear',polarity:1,xmax_m:q.xmax===0?null:q.xmax*.001}],
      chambers:[{id:'rear',gamma:s.losses.gamma,qa:s.losses.qa,ql:q.ql}],ducts:[],radiator:radiator(a)};
  }
  function fromProject(q,context={}){
    return fromEffective(basis.prepare(q,context),q.pr25,context.grid);
  }
  // Same numerical point as the SI API. Keep v29's historical transfer
  // reference, 513-bin grid, F3 interpolation and zero-level display floor.
  function legacy(q,a){
    const p=plan.compile(fromEffective(q,a));
    const {s,v,mechanics:m,pr,applicability}=p;
    const V=s.source.voltage_Vrms,ref=engine.reference(p);
    const rows=[],angles=[];
    function sample(f,i=-1){
      const t=engine.point(p,f);
      const level=db(math.amp(t.transfer)/ref);
      if(i<0)return level;
      const y=engine.describe(p,t,null,ref),b=y.heads[0],rad=y.passive;
      const ph=math.arg(t.transfer);
      angles.push(i?ph+tau*Math.round((angles[i-1]-ph)/tau):ph);
      rows.push({f,db:level,spl:db(y.pressureRms_Pa/2e-5),wallPa:Math.SQRT2*math.amp(y.chambers[0].pressure_Pa),
        z:math.amp(y.impedance_ohm),zPhase:y.impedancePhase_rad*360/tau,
        exc:b.displacementPeak_m*1000,prExc:rad.displacementPeak_m*1000,prSpeed:rad.velocityPeak_m_s,
        prOver:rad.exceedsXmax,xArg29:math.arg(t.velocity[0])-Math.PI/2,uArg29:[],
        air:0,airMean:0,airL:0,airR:0,airMid:0,airTurn:0,airGap:0,portR:0,
        power:b.coilReLoss_W,phase:ph*360/tau,gd:0});
    }
    const f3=math.sweep(s.frequencies_Hz,sample,rows,angles,1000);
    const cell=v.cells[0],{gamma,qa}=s.chambers[0];
    return {prLitres:s.geometry.passive.displaced_m3*1000,
      pr25:{fp:pr.info.free_Hz,paths:[v.mounts.passive.range_m],R:s.radiator.resistance_Ns_m,
        Cab:cell.compliance_m3_Pa,engine:'chambers.pr/1'},
      gross:cell.gross_m3*1000,net:v.net_m3*1000,netEq:v.net_m3*gamma*1000,gamma,qa,
      portLitres:0,eqD:0,leff:0,fb:cell.isolated_Hz,fc:null,qtc:null,qts:m.qts,f3,rows,
      mms:m.M*1000,cms:m.C*1000,bl:m.bl,portR:0,portQ:null,
      portLoss:{enabled:false,length:0,parts:[],deltaMm:null,minRadiusMm:null},gap13:null,
      limitHz:applicability.compact_Hz,rDriver:v.mounts.active.range_m,rPort:null,refSpl:db(ref*V/2e-5)};
  }
  return Object.freeze({fromEffective,fromProject,massForHz,exclusion,legacy});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./project-basis.cjs'):ProjectBasisSI,
   typeof module!=='undefined'&&module.exports?require('./passive.cjs'):PassiveBranchSI,
   typeof module!=='undefined'&&module.exports?require('./chamber-plan.cjs'):ChamberPlanSI,
   typeof module!=='undefined'&&module.exports?require('./chambers.cjs'):ChambersSI);
if(typeof module!=='undefined'&&module.exports)module.exports=PassiveProject;
