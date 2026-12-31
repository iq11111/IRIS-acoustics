// SPDX-License-Identifier: AGPL-3.0-only
// Reciprocal uniform cells in cascade. Complex RMS, exp(+jwt).
// The signed discontinuity represents a single point feed, not a free
// volume source in parallel with a voltage-driven voice coil.
const WaveguideSI=((math,base,ops,cell,contract)=>{
  'use strict';
  const {sum,mul,div,amp,arg}=math,{sub,scale,power}=ops;
  const {fail,number}=base;
  const tau=2*Math.PI;
  const ZERO=()=>[0,0];
  const realPower=(p,u)=>power(p,u)[0];
  const db=v=>v>0?20*Math.log10(v):null;
  const phase=x=>amp(x)>0?arg(x):null;
  const squared=v=>v[0]*v[0]+v[1]*v[1];
  const one=()=>[1,0];
  const guard=(x,path)=>{number(x[0],path);number(x[1],path);return x};
  function term(plan,k){
    const {drive,s,duct}=plan;
    switch(s.end.kind){
      case 'pressure-release':return ZERO();
      case 'matched':return [duct.out.Zc_Pa_s_m3,0];
      case 'resistive':return [s.end.R_Pa_s_m3,0];
      case 'baffled-disk':return drive.mouth.radiation(k);
      default:fail('TERMINATION','end.kind');
    }
  }
  // Left column propagates a unit pressure from the rigid stop to the
  // source with negative physical U. Right column propagates a unit flow
  // back from the termination. At the tap: pL=pR, Uright-Uleft=Q.
  function load(plan,f,trace=false){
    const {c,alpha100,duct:{left,right,out},s}=plan;
    const k=tau*f/c,alpha=alpha100*Math.sqrt(f/100),Z=term(plan,k);
    const L=trace?[]:null,R=trace?[]:null;
    const ideal=alpha===0&&s.end.kind==='pressure-release';
    const [pl,ul,dpl,dul]=cell.propagate(left,one(),ZERO(),alpha,k,math,L,null,ideal);
    const [pr,ur,dpr,dur]=cell.propagate(right,Z,one(),alpha,k,math,R,null,ideal);
    const P=guard(mul(pl,pr),'tap.numerator'),D=guard(sum(mul(ur,pl),mul(ul,pr)),'tap.determinant');
    const z=out.Zc_Pa_s_m3;
    const reflection=div(sub(Z,[z,0]),sum(Z,[z,0]));
    const lmag=amp(pl)+amp(ul)*(left.at(-1)?.[1]??z),rmag=amp(ur)+amp(pr)/right.at(-1)[1];
    const floor=64*Number.EPSILON*(1+left.length+right.length);
    const atPole=ideal&&amp(D)<=floor*Math.max(1,lmag*rmag);
    let limit=null;
    if(atPole&&amp(pl)<=floor*lmag&&amp(pr)<=floor*rmag*right.at(-1)[1]){
      // Continuation in k at a shared node. This is a limit of the driven
      // transfer, not uniqueness of the homogeneous boundary value problem.
      const dD=sum(sum(mul(dur,pl),mul(ur,dpl)),sum(mul(dul,pr),mul(ul,dpr)));
      if(!amp(dD))fail('DEGENERATE_MODE','tap');
      limit={closed:div(dpr,dD),mouth:div(dpl,dD)};
    }
    if(!atPole&&!amp(D))fail('ILL_CONDITIONED','tap');
    const Zin=atPole?(limit?ZERO():null):guard(div(P,D),'tap.impedance');
    return {k,alpha,Z,pl,pr,ul,ur,D,P,Zin,reflection,L,R,atPole,limit};
  }
  function motorPoint(plan,loadAtF,f){
    const {drive:{m,airMass,front,mouth,phasor},s:{driver:d,source},rho}=plan;
    const {k,P,D,pl,pr,Z}=loadAtF,omega=tau*f,S=d.sd_m2,rs=source.rs_ohm;
    // The load determines which side drives the guide. A direct radiator
    // and a horn throat must never be counted as simultaneous front loads.
    const horn=plan.drive.throat,zf=horn?ZERO():front.radiation(k);
    const blocked=d.blocked_RL?math.blocked(d.blocked_RL,omega):[0,omega*d.le_H];
    const coil=sum([d.re_ohm,0],blocked);
    const stimulus=math.stimulus(f,source.hp_Hz,source.lp_Hz,source);
    // Multiplying the mechanical equation by D avoids division by a small
    // junction pressure or a velocity node. Solve per applied RMS volt.
    const zm=horn?[m.R,omega*(m.M-airMass)-horn.K_N_m/omega]:
      sum([m.R,omega*(m.M-airMass)-1/(omega*m.C)],scale(zf,S*S));
    const mech=sum(mul(zm,D),scale(P,S*S));
    const ze=guard(sum(coil,div(scale(D,m.bl2),mech)),'terminal');
    const current=div(stimulus,sum(ze,[rs,0]));
    const gain=div(scale(current,d.polarity*m.bl),mech);
    const velocity=mul(gain,D),Uf=scale(velocity,S),factor=scale(gain,horn?S:-S);
    const Um=mul(pl,factor),Uc=mul(pr,factor),pt=mul(P,factor);
    const jrf=[0,rho*f];
    const direct=horn?ZERO():mul(jrf,mul(Uf,front.pressureKernel(k)));
    const rear=mul(jrf,mul(Um,mouth.pressureKernel(k)));
    const field=guard(sum(direct,rear),'pressure');
    const transfer=amp(field)<=16*Number.EPSILON*(amp(direct)+amp(rear))?ZERO():field;
    const act=x=>mul(phasor,x),v=act(velocity),i=act(current),u=act(Uf),um=act(Um);
    const Q=horn?u:scale(u,-1),tap=act(pt),closed=horn?null:act(Uc);
    const terminal=mul(i,ze),applied=act(stimulus),I2=squared(i);
    const radiated=squared(um)*Z[0]+squared(u)*zf[0];
    const watts={supply_W:realPower(applied,i),terminal_W:realPower(terminal,i),series_W:I2*rs,
      coilRe_W:I2*d.re_ohm,coilExtra_W:I2*blocked[0],mechanical_W:m.R*squared(v),
      front_W:squared(u)*zf[0],mouth_W:squared(um)*Z[0],selfRadiation_W:radiated};
    const motion=amp(v)*Math.SQRT2/omega;
    const frontPa=act(direct),mouthPa=act(rear),totalPa=act(transfer);
    return {Q,closed,tap,um,transfer,velocity,Um,ze,watts,
      electrical:{applied_V:applied,terminal_V:terminal,current_A:i,impedance_ohm:ze,impedancePhase_rad:arg(ze)},
      cone:{velocity_m_s:v,flow_m3_s:u,displacement_m:[v[1]/omega,-v[0]/omega],
        displacementPeak_m:motion,exceedsXmax:d.xmax_m===null?null:motion>d.xmax_m},
      field:{front_Pa:horn?null:frontPa,mouth_Pa:mouthPa,sum_Pa:totalPa,
        frontPhase_rad:phase(frontPa),mouthPhase_rad:phase(mouthPa),
        frontSPL_dB:db(amp(frontPa)/2e-5),mouthSPL_dB:db(amp(mouthPa)/2e-5),
        pressurePhase_rad:phase(totalPa),transfer_Pa_V:transfer,transferPhase_rad:phase(transfer),
        relative_dB:db(amp(transfer)/plan.drive.ref),spl_dB:db(amp(transfer)*plan.s.source.voltage_Vrms/2e-5)}};
  }
  function flowPoint(plan,b){
    const Q=plan.s.source.flow_m3_s;
    const ratio=b.limit?.mouth??div(b.pl,b.D);
    const um=mul(Q,ratio);
    return {Q,um,ratio,closed:mul(Q,b.limit?.closed??div(b.pr,b.D)),tap:mul(b.Zin,Q)};
  }
  function profile(b,t){
    const rows=[];
    let total=0;
    function add(v,stub){
      const [l,z,i,x]=v.part;
      const a=stub?t.closed:t.um;
      const p0=mul(a,stub?v.P:v.next),p1=mul(a,stub?v.next:v.P);
      const u0=mul(a,stub?scale(v.U,-1):v.nextU),u1=mul(a,stub?scale(v.nextU,-1):v.U);
      const plus=scale(sum(p0,scale(u0,z)),.5);
      const minus=scale(sub(p1,scale(u1,z)),.5);
      // Independent passive dissipation from the two incoming travelling
      // waves. expm1 keeps small one-way losses resolvable near alpha=0.
      const dissipated=i<0?0:-Math.expm1(-2*b.alpha*l)*(squared(plus)+squared(minus))/z;
      total+=dissipated;
      rows.push({segment:i,start_m:x,length_m:l,p0_Pa:p0,u0_m3_s:u0,p1_Pa:p1,u1_m3_s:u1,
        incidentFromLeft_Pa:plus,incidentFromRight_Pa:minus,loss_W:dissipated});
    }
    for(const h of b.L)add(h,true);
    for(let i=b.R.length-1;i>=0;i--)add(b.R[i],false);
    return {rows,total};
  }
  function point(plan,f,trace=plan.s.profile){
    const b=load(plan,f,trace);
    const status=b.limit?'limit':b.atPole?'pole':'ok';
    const ext=plan.duct.report.extension_m,phi=2*b.k*ext;
    // Reflection is referred both to the mathematical termination and to
    // the physical mouth. The radiation reactance is reported in metres of
    // the final bore for interpretation only; it is never cascaded again.
    const mouthReflection=mul(b.reflection,[Math.cos(phi),-Math.sin(phi)]);
    const radiationEquivalent_m=b.Z[1]*plan.duct.out.area_m2/(tau*f*plan.rho);
    const header={frequency_Hz:f,status,planeWave:f<plan.duct.report.cutoff_Hz,
      mouthReflection,radiationEquivalent_m,
      k_rad_m:b.k,alpha_Np_m:b.alpha,terminalZ_Pa_s_m3:b.Z,reflection:b.reflection,tapZ_Pa_s_m3:b.Zin};
    if(status==='pole')return {...header,reason:'IDEAL_DRIVEN_POLE',response:null};
    const t=plan.drive?motorPoint(plan,b,f):flowPoint(plan,b);
    const {Q,um,closed,tap}=t;
    const uLeft=scale(mul(b.ul,closed),-1),uRight=mul(b.ur,um);
    const probe=trace?profile(b,t):null;
    const pEnd=mul(b.Z,um);
    const extra=ext?cell.propagate([plan.duct.right[0]],b.Z,one(),0,b.k,math):null;
    const pMouth=extra?mul(um,extra[0]):pEnd;
    const uMouth=extra?mul(um,extra[1]):um;
    const feed=realPower(tap,Q),end=realPower(pEnd,um);
    const loss=probe?probe.total:feed-end;
    const watts={...t.watts,feed_W:feed,termination_W:end,propagation_W:loss,
      lossMethod:probe?'travelling-waves':'power-difference',lineResidual_W:probe?feed-loss-end:null};
    if(plan.drive)watts.systemResidual_W=watts.supply_W-watts.series_W-watts.coilRe_W-
      watts.coilExtra_W-watts.mechanical_W-watts.selfRadiation_W-loss;
    const a=plan.duct.out.area_m2;
    const response={tap:{source_m3_s:Q,pressure_Pa:tap,left_m3_s:uLeft,right_m3_s:uRight,
        flowResidual_m3_s:sub(sub(uRight,uLeft),Q)},closedPressure_Pa:closed,
      mouth:{flow_m3_s:uMouth,pressure_Pa:pMouth,velocity_m_s:scale(uMouth,1/a),peak_m_s:Math.SQRT2*amp(uMouth)/a},
      terminal:{flow_m3_s:um,pressure_Pa:pEnd},
      flowRatio:t.ratio?(extra?mul(t.ratio,extra[1]):t.ratio):null,terminalRatio:t.ratio??null,electrical:t.electrical??null,cone:t.cone??null,field:t.field??null,
      watts,profile:probe?.rows??null};
    guard(tap,'tap.pressure');guard(uMouth,'mouth.flow');number(loss,'loss_W');
    return {...header,response};
  }
  // Evaluate the *solved*, serializable profile without another network
  // solve. At a step, particle velocity is side-dependent. At the point
  // feed even the volume flow is discontinuous. Never average the two.
  function sampleAt(result,index,x,side){
    if(result?.schema!=='iris.waveguide.result/1'||result.model!==contract.model)fail('SCHEMA','result');
    const row=Number.isInteger(index)&&result.rows[index];
    if(!row)fail('SAMPLE_INDEX','index');
    if(!row.response)fail('NO_FINITE_RESPONSE','row');
    const list=row.response.profile,geo=result.geometry;
    if(!list)fail('PROFILE_DISABLED','row');
    number(x,'position_m',0,geo.length_m);
    if(side!=='upstream'&&side!=='downstream')fail('SAMPLE_SIDE','side');
    const tol=8*Number.EPSILON*Math.max(1,geo.length_m);
    const t=list.find(a=>{
      const start=a.start_m,end=start+a.length_m;
      if(a.segment<0)return false;
      if(Math.abs(x-start)<=tol)return side==='downstream';
      if(Math.abs(x-end)<=tol)return side==='upstream';
      return x>start&&x<end;
    });
    if(!t)fail('OUTSIDE_PHYSICAL_LINE','side');
    const s=geo.segments[t.segment],u=Math.max(0,Math.min(t.length_m,x-t.start_m));
    function travel(a,d){
      const phase=row.k_rad_m*d;
      return scale(mul(a,[Math.cos(phase),-Math.sin(phase)]),Math.exp(-row.alpha_Np_m*d));
    }
    const forward=travel(t.incidentFromLeft_Pa,u),back=travel(t.incidentFromRight_Pa,t.length_m-u);
    const pressure=sum(forward,back),flow=scale(sub(forward,back),1/s.Zc_Pa_s_m3);
    return {segment:s.index,position_m:x,side,
      point_m:s.start_m.map((v,i)=>v+s.direction[i]*(x-s.s_m)),
      pressure_Pa:pressure,flow_m3_s:flow,velocity_m_s:scale(flow,1/s.area_m2),
      forward_Pa:forward,backward_Pa:back,power_W:realPower(pressure,flow)};
  }
  function peak(plan,rows){
    for(let i=1;i<rows.length-1;i++){
      if(rows[i].z>rows[i-1].z&&rows[i].z>=rows[i+1].z){
        let lo=rows[i-1].f,hi=rows[i+1].f;
        for(let j=0;j<20;j++){
          const a=(2*lo+hi)/3,b=(lo+2*hi)/3;
          if(amp(load(plan,a).Zin)>amp(load(plan,b).Zin))hi=b;else lo=a;
        }
        return (lo+hi)/2;
      }
    }
    return null;
  }
  function describe(plan){
    const {drive,s,duct:{report}}=plan;
    const diagnostics=['ONE_DIMENSIONAL','NO_LOCAL_BEND_OR_STEP_LOSS','NO_MEASURED_VALIDATION'];
    if(plan.alpha100)diagnostics.push('EMPIRICAL_ATTENUATION_NO_DISPERSION');
    if(s.frequencies_Hz.at(-1)>=report.cutoff_Hz)diagnostics.push('TRANSVERSE_CUTOFF');
    if(report.cabinet)diagnostics.push(report.cabinet.kind==='traced'?'SAMPLED_AXIS':'REDUCED_SECTION');
    if(drive){
      if(s.listener.quadrature==='v29-gl6')diagnostics.push('V29_RAYLEIGH_QUADRATURE');
      diagnostics.push('BAFFLED_ISOLATED_SELF_LOADS','NO_SHADOW_OR_MUTUAL_LOAD');
      if(report.segments.at(-1).section.kind==='rect')diagnostics.push('EQUIVALENT_AREA_MOUTH_RADIATION');
    }
    const source=drive?{type:'voltage',quadrature:s.listener.quadrature,
      centre_m:s.driver.centre_m,normal:s.driver.normal,position_m:s.listener.position_m,Mms_kg:drive.m.M,replacedAir_kg:drive.airMass,
      Cms_m_N:drive.m.C,Rms_kg_s:drive.m.R,Bl_N_A:drive.m.bl,qts:drive.m.qts,
      reference_Pa_V:drive.ref,referenceDistance_m:s.listener.referenceDistance_m,
      rangeFront_m:drive.front.r,rangeMouth_m:drive.mouth.r,splReference_Pa:2e-5}: {type:'flow'};
    return {schema:'iris.waveguide.result/1',model:contract.model,geometry:report,
      air:s.air,loss:s.loss,closed:s.closed,end:s.end,
      source,diagnostics,applicability:{validatedByMeasurement:false,smallSignal:true,
        maxExclusive_Hz:report.cutoff_Hz,aboveCutoff:'extrapolated',mutualRadiation:false},phasors:'rms exp(+jwt)',quarterScale_Hz:plan.c/(4*report.effective_m)};
  }
  function solve(input){
    const plan=contract.prepare(input);
    const rows=plan.s.frequencies_Hz.map(f=>point(plan,f));
    if(plan.drive){
      const delays=ops.delays(rows.map(v=>({f:v.frequency_Hz,transfer:v.response.field.transfer_Pa_V})));
      rows.forEach((v,i)=>{v.response.field.delay_s=delays[i]});
    }
    const result={...describe(plan),rows};
    // Never silently serialize non-finite output as a null sample.
    return ops.copy(result,'result');
  }
  return Object.freeze({schema:contract.schema,model:contract.model,solve,sampleAt,load,motorPoint,flowPoint,term,describe,peak});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./acoustic-ops.cjs'):AcousticOpsSI,
   typeof module!=='undefined'&&module.exports?require('./wave-cell.cjs'):WaveCellSI,
   typeof module!=='undefined'&&module.exports?require('./wave-plan.cjs'):WavePlanSI);
if(typeof module!=='undefined'&&module.exports)module.exports=WaveguideSI;
