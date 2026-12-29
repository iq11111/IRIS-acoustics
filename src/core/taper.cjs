// SPDX-License-Identifier: AGPL-3.0-only
// A continuous guide with one drive. Closed-end, throat and listening
// conditions are established explicitly by TaperPlanSI.
const TaperSI=((math,base,ops,path,cell,line,plan)=>{
  'use strict';
  const {mul,amp,div,sum}=math,{scale,sub}=ops,{number,fail}=base;
  const tau=2*Math.PI;
  const watts=(p,u)=>ops.power(p,u)[0];
  const zero=()=>[0,0];
  function load(a,f){
    const {c,rho,duct:{report:g,out},alpha100,drive,horn}=a;
    const L=g.length_m,x=g.tap_m,k=tau*f/c,alpha=alpha100*Math.sqrt(f/100);
    const Z=line.term(a,k),z=out.Zc_Pa_s_m3;
    const span=(l,h)=>cell.span(g,l,h,rho*c,k,alpha);
    const right=span(x,L),left=span(0,x),all=x===0?right:span(0,L);
    // Left inverse acting on [1,0] gives [D,-H]. On the right the
    // normalization is [Z_end,1]. p is continuous and U jumps by Q.
    const pl=left.D,ul=left.H;
    const [pr,ur]=cell.apply(right,Z,[1,0]);
    // By unit determinant, pl*ur+ul*pr = H_total*Z_end+D_total.
    // Using the full span keeps a near-node input from shifting a pole.
    const baseD=sum(mul(all.H,Z),all.D);
    const D=horn?sum(baseD,mul([0,tau*f*drive.throat.Ct_m3_Pa],pr)):baseD;
    const P=mul(pl,pr);
    const reflection=div(sub(Z,[z,0]),sum(Z,[z,0]));
    const floor=128*Number.EPSILON*(1+k*L);
    const ideal=alpha===0&&a.s.end.kind==='pressure-release';
    const atPole=ideal&&amp(D)<=floor*Math.max(1,amp(all.B)/z,amp(all.A));
    let limit=null;
    if(atPole&&amp(pl)<=floor*Math.max(1,amp(left.A))&&
      amp(pr)<=floor*Math.max(z,rho*c/g.source.area_m2)){
      if(amp(all.dD)<Number.EPSILON*L)fail('DEGENERATE_MODE','geometry.tap_m');
      limit={closed:div(right.dB,all.dD),mouth:div(left.dD,all.dD)};
    }
    if(!atPole&&!amp(D))fail('ILL_CONDITIONED','geometry');
    const Zin=atPole?(limit?zero():null):div(P,D);
    return {k,alpha,Z,pl,pr,ul,ur,D,P,Zin,reflection,atPole,limit};
  }
  function point(a,f){
    const b=load(a,f),{drive,horn,duct:{report:g}}=a;
    const status=b.limit?'limit':b.atPole?'pole':'ok';
    const header={frequency_Hz:f,status,planeWave:f<g.cutoff_Hz,k_rad_m:b.k,alpha_Np_m:b.alpha,
      terminalZ_Pa_s_m3:b.Z,reflection:b.reflection,tapZ_Pa_s_m3:b.Zin,
      radiationEquivalent_m:b.Z[1]*g.outlet_m2/(tau*f*a.rho)};
    if(status==='pole')return {...header,reason:'IDEAL_DRIVEN_POLE',response:null};
    const t=drive?line.motorPoint(a,b,f):line.flowPoint(a,b);
    const {Q,um,closed,tap}=t;
    const uLeft=horn?zero():scale(mul(b.ul,closed),-1),uRight=mul(b.ur,um);
    const shunt=horn?mul([0,tau*f*drive.throat.Ct_m3_Pa],tap):zero();
    const pm=mul(b.Z,um);
    const feed=watts(tap,Q),end=watts(pm,um);
    // This is an endpoint power difference. The acceptance oracle separately
    // integrates the nonnegative power density over the physical guide.
    const loss=b.alpha?feed-end:0;
    const power={...t.watts,feed_W:feed,termination_W:end,propagation_W:loss,
      lossMethod:b.alpha?'endpoint-difference':'lossless',lineResidual_W:feed-end-loss};
    if(drive)power.systemResidual_W=power.supply_W-power.series_W-power.coilRe_W-
      power.coilExtra_W-power.mechanical_W-power.selfRadiation_W-loss;
    const tol=1e-10*Math.max(1,Math.abs(feed),Math.abs(end),Math.abs(power.supply_W||0));
    if(loss< -tol||end< -tol||Math.abs(power.lineResidual_W)>tol||
       (drive&&Math.abs(power.systemResidual_W)>tol))fail('POWER_RESIDUAL','frequency_Hz');
    const response={tap:{source_m3_s:Q,pressure_Pa:tap,left_m3_s:uLeft,right_m3_s:uRight,
        storage_m3_s:shunt,flowResidual_m3_s:sub(sum(sub(uRight,uLeft),shunt),Q)},
      closedPressure_Pa:closed,rearPressure_Pa:horn?mul([0,a.rho*a.c*a.c/(tau*f*drive.throat.rear.net_m3)],Q):null,
      mouth:{flow_m3_s:um,pressure_Pa:pm,velocity_m_s:scale(um,1/g.outlet_m2),peak_m_s:Math.SQRT2*amp(um)/g.outlet_m2},
      flowRatio:t.ratio??null,electrical:t.electrical??null,cone:t.cone??null,field:t.field??null,watts:power};
    const node={...header,response};
    response.stations=a.s.stations_m.map(x=>sample(g,a.rho*a.c,node,x));
    return node;
  }
  // The route to each requested station only uses the solved boundary
  // phasors. At the tap both limiting volume flows are returned.
  function sample(g,rhoC,row,x){
    const r=row.response;
    if(!r)fail('NO_FINITE_RESPONSE','row');
    const s=path.section(g,x),k=row.k_rad_m,alpha=row.alpha_Np_m;
    let p,u,v;
    if(x===g.tap_m){
      p=r.tap.pressure_Pa;u=r.tap.left_m3_s;v=r.tap.right_m3_s;
    }else if(x<g.tap_m){
      const m=cell.span(g,0,x,rhoC,k,alpha);
      p=mul(m.D,r.closedPressure_Pa);
      u=v=scale(mul(m.H,r.closedPressure_Pa),-1);
    }else{
      const m=cell.span(g,x,g.length_m,rhoC,k,alpha);
      [p,u]=cell.apply(m,r.mouth.pressure_Pa,r.mouth.flow_m3_s);v=u;
    }
    return {...s,pressure_Pa:p,left_m3_s:u,right_m3_s:v,
      left_m_s:scale(u,1/s.area_m2),right_m_s:scale(v,1/s.area_m2),
      left_W:watts(p,u),right_W:watts(p,v)};
  }
  function sampleAt(result,i,x){
    if(result?.schema!=='iris.taper.result/1')fail('SCHEMA','result');
    const r=Number.isInteger(i)&&result.rows[i];
    if(!r)fail('SAMPLE_INDEX','index');
    return sample(result.geometry,result.air.rho_kg_m3*result.air.c_m_s,r,x);
  }
  function describe(a){
    const {s,drive,horn,duct:{report:g}}=a;
    const end=Math.min(g.cutoff_Hz,horn?drive.throat.rear.cutoff_Hz:Infinity);
    const diagnostics=['CIRCULAR_WEBSTER_1D','NO_BENDS','NO_MEASURED_VALIDATION'];
    if(s.frequencies_Hz.at(-1)>=end)diagnostics.push('EXTRAPOLATED');
    if(a.alpha100)diagnostics.push('EMPIRICAL_ATTENUATION_NO_DISPERSION');
    if(g.inlet_m2!==g.outlet_m2)diagnostics.push('SLOW_VARIATION_ASSUMED');
    if(horn)diagnostics.push('CLOSED_REAR','MOUTH_ONLY','LUMPED_CHAMBERS');
    else if(drive)diagnostics.push('INDEPENDENT_DISKS_NO_SHADOW','POINT_FEED');
    const source=drive?{...s.source,centre_m:s.driver.centre_m,normal:s.driver.normal,polarity:s.driver.polarity,
      Mms_kg:drive.m.M,replacedAir_kg:drive.airMass,Cms_m_N:drive.m.C,Rms_kg_s:drive.m.R,Bl_N_A:drive.m.bl,
      qts:drive.m.qts,reference_Pa_V:drive.ref,splReference_Pa:2e-5,rangeMouth_m:drive.mouth.r,
      rangeFront_m:drive.front?.r??null}:s.source;
    return {schema:'iris.taper.result/1',model:s.model,geometry:g,air:s.air,loss:s.loss,end:s.end,
      boundary:s.boundary,source,listener:s.listener,chambers:drive?.throat??null,diagnostics,
      phasors:'rms exp(+jwt)',applicability:{smallSignal:true,validatedByMeasurement:false,
        maxExclusive_Hz:end,aboveCutoff:'extrapolated',mutualRadiation:false}};
  }
  function solve(input){
    const a=plan.prepare(input);
    const rows=a.s.frequencies_Hz.map(f=>point(a,f));
    if(a.drive){
      const d=ops.delays(rows.map(r=>({f:r.frequency_Hz,transfer:r.response.field.transfer_Pa_V})));
      rows.forEach((r,i)=>{r.response.field.delay_s=d[i]});
    }
    return ops.copy({...describe(a),rows},'result');
  }
  return Object.freeze({schema:plan.schema,solve,sampleAt,load,describe,point});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./acoustic-ops.cjs'):AcousticOpsSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/taper.cjs'):TaperGeometrySI,
   typeof module!=='undefined'&&module.exports?require('./webster.cjs'):WebsterSI,
   typeof module!=='undefined'&&module.exports?require('./waveguide.cjs'):WaveguideSI,
   typeof module!=='undefined'&&module.exports?require('./taper-plan.cjs'):TaperPlanSI);
if(typeof module!=='undefined'&&module.exports)module.exports=TaperSI;
