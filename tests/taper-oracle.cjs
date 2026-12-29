// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Independent reference: integrate p,U forward in physical space. No production
// solver, taper matrix, area integral or loss calculation is imported here.
const assert=require('node:assert/strict');
const {system,counters}=require('./chamber-oracle.cjs');
const {piston,prod,add,sub,div,abs,scale,neg,one,zero}=require('./wave-oracle.cjs');
const eps=require('./taper-acceptance.json').comparison;
const T=2*Math.PI,polar=(x,r=1)=>[r*Math.cos(x),r*Math.sin(x)];
const pow=(a,b)=>a[0]*b[0]+a[1]*b[1];
const phase=z=>abs(z)===0?null:Math.atan2(z[1],z[0]);
const db=x=>x>0?20*Math.log10(x):null;
function model(q){
  const {geometry:g,driver:d,air:{rho_kg_m3:rho,c_m_s:c},source:s}=q;
  const delta=g.mouth_m.map((x,i)=>x-g.origin_m[i]),axis=Math.hypot(...delta);
  const n=delta.map(x=>x/axis),x=g.tap_m,A=g.inlet_m2,B=g.outlet_m2;
  const area=g.profile==='cone'?
    t=>(Math.sqrt(A)+(Math.sqrt(B)-Math.sqrt(A))*t/axis)**2:t=>A*(B/A)**(t/axis);
  // Composite Simpson over S(x). No logarithmic-mean identity is used.
  let sum=A+B;
  for(let i=1;i<4096;i++)sum+=(i%2?4:2)*area(axis*i/4096);
  const m={rho,c,axis,n,x,area,volume:sum*axis/(3*4096),Z:rho*c/Math.sqrt(A*B),endZ:rho*c/B,
    cutoff:1.8411837813406593*c/(T*Math.sqrt(Math.max(A,B)/Math.PI)),horn:q.model==='horn.front/1'};
  if(d){
    const W=T*d.fs_Hz,S=d.sd_m2,K=rho*c*c*S*S/d.vas_m3,M=K/(W*W);
    const bl=Math.sqrt(d.re_ohm*M*W/d.qes),R=M*W/d.qms;
    const air=(m.horn?8:16)*rho*S*Math.sqrt(S/Math.PI)/(3*Math.PI);
    const ref=rho*S*bl/(T*q.listener.referenceDistance_m*M*(s.rs_ohm+d.re_ohm));
    Object.assign(m,{S,K,M,R,bl,air,ref,mouth:piston(q,B,g.mouth_m,n),
      front:m.horn?null:piston(q,S,d.centre_m,d.normal)});
    if(m.horn){
      const r=q.boundary.rear;
      m.net=r.inside_m[0]*r.inside_m[1]*r.inside_m[2]-(r.driver_m3+r.braces_m3+r.ribs_m3);
      m.Ct=q.boundary.vtc_m3/(rho*c*c);m.Cb=m.net/(rho*c*c);
    }
  }
  return m;
}
// RK4, fourth-order Richardson extrapolation, then a second refinement to
// certify the difference. Last component integrates acoustic dissipation
// alpha * (Z(x)|U|² + |p|²/Z(x)). Use the same RMS convention throughout.
function integrate(m,f,alpha,lo,hi,p,u){
  const k=T*f/m.c,Z=m.Z;
  const start=[...p,...scale(u,Z),0];
  const evalAt=(a,x,v)=>{
    const s=m.area(x)*Z/(m.rho*m.c);
    v[0]=(-alpha*a[2]+k*a[3])/s;v[1]=(-alpha*a[3]-k*a[2])/s;
    v[2]=(-alpha*a[0]+k*a[1])*s;v[3]=(-alpha*a[1]-k*a[0])*s;
    v[4]=alpha*((a[0]**2+a[1]**2)*s+(a[2]**2+a[3]**2)/s)/Z;
  };
  function march(n){
    const y=start.slice(),h=(hi-lo)/n;
    const a=[],b=[],c=[],d=[],w=[];
    for(let i=0;i<n;i++){
      const x=lo+i*h;
      evalAt(y,x,a);
      for(let j=0;j<4;j++)w[j]=y[j]+h*a[j]/2;
      evalAt(w,x+h/2,b);
      for(let j=0;j<4;j++)w[j]=y[j]+h*b[j]/2;
      evalAt(w,x+h/2,c);
      for(let j=0;j<4;j++)w[j]=y[j]+h*c[j];
      evalAt(w,x+h,d);
      for(let j=0;j<5;j++)y[j]+=h*(a[j]+2*(b[j]+c[j])+d[j])/6;
    }
    return y;
  }
  const pack=(v,n,e)=>({p:v.slice(0,2),u:scale(v.slice(2,4),1/Z),loss:v[4],steps:n,delta:e});
  if(hi===lo||start.every(x=>x===0))return pack(start,0,0);
  const norm=Math.hypot(...start);
  let count=Math.max(12,Math.ceil(8*k*(hi-lo))),last=march(count),prior;
  for(let pass=0;pass<10;pass++){
    count*=2;
    const v=march(count),rich=v.map((a,i)=>a+(a-last[i])/15);
    if(prior){
      const e=Math.hypot(...rich.map((x,j)=>x-prior[j]))/norm;
      if(e<=eps.richardson)return pack(rich,count,e);
    }
    prior=rich;last=v;
  }
  assert.fail('Reference integration has not converged: '+[f,lo,hi,alpha]);
}
function full(q,m,f,stations=true){
  const {source:s,driver:d}=q,{S,K,M,R,bl,air,rho,c,horn,x,axis}=m;
  const w=T*f,k=w/c,alpha=(q.loss.alpha100_Np_m||0)*Math.sqrt(f)*.1;
  // Seven acoustic variables (two values of U at the tap), three driver
  // variables, plus an independent rear pressure for the front horn.
  const [P0,U0,Pt,Ul,Ur,Pe,Ue,V,I,Vel,Pr]=[0,1,2,3,4,5,6,7,8,9,10];
  const {eq,run}=system(!d?7:horn?11:10);
  const Zt=d?m.mouth.load(k):[q.end.kind==='matched'?m.endZ:q.end.R_Pa_s_m3||0,0];
  let maxStep=0,maxDelta=0;
  function step(lo,hi,p,u){
    const r=integrate(m,f,alpha,lo,hi,p,u);
    maxStep=Math.max(r.steps,maxStep);maxDelta=Math.max(maxDelta,r.delta);
    return r;
  }
  for(const [a,b,l,r,l2,r2] of [[0,x,P0,U0,Pt,Ul],[x,axis,Pt,Ur,Pe,Ue]]){
    const t=step(a,b,one,zero),v=step(a,b,zero,one);
    eq([[l2,1],[l,neg(t.p)],[r,neg(v.p)]]);
    eq([[r2,1],[l,neg(t.u)],[r,neg(v.u)]]);
  }
  eq([[U0,1]]);
  eq([[Pe,1],[Ue,neg(Zt)]]);
  if(!d)eq([[Ur,1],[Ul,-1]],s.flow_m3_s);
  else if(horn)eq([[Ur,1],[Ul,-1],[Pt,[0,w*m.Ct]],[Vel,-S]]);
  else eq([[Ur,1],[Ul,-1],[Vel,S]]);
  let stimulus,blocked,Zf;
  if(d){
    stimulus=one;
    for(const [fc,hp] of [[s.hp_Hz,true],[s.lp_Hz,false]])if(fc){
      const wc=T*fc;
      stimulus=prod(stimulus,div([hp?-w*w:wc*wc,0],[wc*wc-w*w,Math.SQRT2*wc*w]));
    }
    let coil=[d.re_ohm,w*d.le_H];
    for(const b of d.blocked_RL||[])coil=add(coil,div(one,[1/b.r_ohm,-1/(w*b.l_H)]));
    blocked=coil[0]-d.re_ohm;
    Zf=horn?zero:m.front.load(k);
    const Zm=add([R,w*(M-air)-K/w],scale(Zf,S*S));
    eq([[V,1],[I,s.rs_ohm]],stimulus);
    eq([[V,1],[I,neg(coil)],[Vel,-d.polarity*bl]]);
    if(horn){
      eq([[Vel,Zm],[I,-d.polarity*bl],[Pt,S],[Pr,-S]]);
      eq([[Pr,[0,w*m.Cb]],[Vel,S]]);
    }else eq([[Vel,Zm],[I,-d.polarity*bl],[Pt,-S]]);
  }
  const v=run(),amp=d?polar(s.phase_rad,s.voltage_Vrms):one;
  const actual=t=>prod(t,amp),get=i=>actual(v(i));
  const inlet=get(Pt),left=get(Ul),right=get(Ur),um=get(Ue),pm=get(Pe);
  const input=d?scale(v(Vel),horn?S:-S):s.flow_m3_s;
  const Q=actual(input);
  const loss=step(0,x,get(P0),get(U0)).loss+step(x,axis,inlet,right).loss;
  const sample=q.stations_m.map(z=>{
    if(!stations)return null;
    if(z===x)return {z,p:inlet,left,right};
    const r=z<x?step(0,z,get(P0),get(U0)):step(x,z,inlet,right);
    return {z,p:r.p,left:r.u,right:r.u};
  });
  const result={f,alpha,Q,inlet,left,right,um,pm,Zt,closed:horn?null:get(P0),Z:div(v(Pt),input),
    endW:pow(pm,um),feedW:pow(inlet,Q),loss,sample,maxStep,maxDelta,
    storage:horn?prod([0,w*m.Ct],inlet):zero,rearPa:horn?get(Pr):null,
    reflection:div(sub(Zt,[m.endZ,0]),add(Zt,[m.endZ,0]))};
  if(!d)return result;
  const direct=horn?zero:prod([0,rho*f],prod(scale(v(Vel),S),m.front.field(k)));
  const outlet=prod([0,rho*f],prod(v(Ue),m.mouth.field(k)));
  const transfer=add(direct,outlet),i=get(I),vel=get(Vel),exc=actual(stimulus);
  return Object.assign(result,{i,v:vel,exc,ze:div(v(V),v(I)),rv:get(V),transfer,
    direct:horn?null:actual(direct),outlet:actual(outlet),field:actual(transfer),
    supply:pow(exc,i),terminal:pow(get(V),i),front:Zf[0]*abs(vel)**2*S*S,blocked:blocked*abs(i)**2});
}
function check(id,q,answer,stats=counters()){
  const m=model(q),d=q.driver,s=q.source,g=answer.geometry;
  let at='geometry';
  function near(a,b,unit,desc=''){
    stats.checks++;
    if(b===null){assert.equal(a,null,id+' '+desc+' expected null');stats.explicitNulls++;return}
    const A=Array.isArray(a)?a:[a],B=Array.isArray(b)?b:[b];
    assert(A.length===B.length&&A.every(Number.isFinite)&&B.every(Number.isFinite),id+' '+at+' finite '+unit+' '+desc);
    let err=Math.hypot(...A.map((x,i)=>x-B[i]));
    if(unit==='rad')err=Math.abs(Math.atan2(Math.sin(err),Math.cos(err)));
    const tol=eps.atol[unit]+eps.relative*Math.max(abs(A),abs(B));
    assert(err<=tol,id+' '+at+' '+unit+' '+desc+' '+a+' expected '+b+', |Δ| '+err+' > '+tol);
    stats.maxError[unit]=Math.max(stats.maxError[unit]||0,err);
    if(err/tol>stats.maxFraction){stats.maxFraction=err/tol;stats.worst=id+' @ '+at+' '+desc+' '+unit}
  }
  assert.equal(answer.model,q.model);assert.equal(answer.schema,'iris.taper.result/1');
  assert.equal(answer.applicability.validatedByMeasurement,false);
  near(g.length_m,m.axis,'m');near(g.effective_m,m.axis,'m');near(g.airOnAxis_m3,m.volume,'m3');
  near(g.cutoff_Hz,m.cutoff,'Hz');near(g.mouth_m,q.geometry.mouth_m,'m');
  near(g.outward,m.n,'unitless');near(g.tap_m,m.x,'m');
  if(d){
    near(answer.source.Mms_kg,m.M,'kg');near(answer.source.replacedAir_kg,m.air,'kg');
    near(answer.source.reference_Pa_V,m.ref,'Pa');near(answer.source.rangeMouth_m,m.mouth.r,'m');
    near(answer.source.rangeFront_m,m.front?.r??null,'m');
    if(m.horn)near(answer.chambers.rear.net_m3,m.net,'m3');
  }
  assert.equal(answer.rows.length,q.frequencies_Hz.length);
  const refs=q.frequencies_Hz.map(f=>full(q,m,f));
  stats.cases++;
  for(const [i,u] of answer.rows.entries()){
    const a=refs[i],r=u.response;
    at=a.f+' Hz';
    stats.points++;if(d)stats.heads++;
    assert.equal(u.status,'ok',id+' '+at);
    assert.equal(u.frequency_Hz,a.f);assert.equal(u.planeWave,a.f<m.cutoff);
    stats.rkStepsMax=Math.max(stats.rkStepsMax||0,a.maxStep);
    stats.rkDeltaMax=Math.max(stats.rkDeltaMax||0,a.maxDelta);
    near(u.reflection,a.reflection,'unitless');assert(abs(u.reflection)<=1+1e-12);
    near(u.radiationEquivalent_m,a.Zt[1]*m.area(m.axis)/(T*a.f*m.rho),'m');
    near(u.alpha_Np_m,a.alpha,'unitless');near(u.terminalZ_Pa_s_m3,a.Zt,'Pa_s_m3');
    near(u.tapZ_Pa_s_m3,a.Z,'Pa_s_m3','tap');
    near(r.tap.source_m3_s,a.Q,'m3_s','flow jump');
    near(r.tap.left_m3_s,a.left,'m3_s');near(r.tap.right_m3_s,a.right,'m3_s');
    near(r.tap.storage_m3_s,a.storage,'m3_s','Vtc');
    near(r.tap.pressure_Pa,a.inlet,'Pa');near(r.closedPressure_Pa,a.closed,'Pa');
    near(r.rearPressure_Pa,a.rearPa,'Pa');
    near(r.mouth.flow_m3_s,a.um,'m3_s');near(r.mouth.pressure_Pa,a.pm,'Pa');
    near(r.mouth.velocity_m_s,scale(a.um,1/m.area(m.axis)),'m_s');
    near(r.mouth.peak_m_s,Math.SQRT2*abs(a.um)/m.area(m.axis),'m_s');
    const watts=r.watts;
    near(watts.feed_W,a.feedW,'W');near(watts.termination_W,a.endW,'W');near(watts.propagation_W,a.loss,'W','integral');
    assert(watts.propagation_W>=-eps.residual_W&&watts.termination_W>=-eps.residual_W);
    const continuity=abs(sub(add(sub(r.tap.right_m3_s,r.tap.left_m3_s),r.tap.storage_m3_s),r.tap.source_m3_s));
    stats.maxContinuity=Math.max(stats.maxContinuity,continuity,abs(r.tap.flowResidual_m3_s),abs(sub(add(sub(a.right,a.left),a.storage),a.Q)));
    stats.maxPowerResidual=Math.max(stats.maxPowerResidual,Math.abs(a.feedW-a.loss-a.endW),
      Math.abs(watts.feed_W-watts.termination_W-watts.propagation_W));
    assert(stats.maxContinuity<eps.residual_m3_s&&stats.maxPowerResidual<eps.residual_W,id+' '+at+' line balance');
    assert.equal(r.stations.length,a.sample.length);
    for(const [j,t] of a.sample.entries()){
      const h=r.stations[j],S=m.area(t.z);
      near(h.position_m,t.z,'m');near(h.area_m2,S,'m2');near(h.perimeter_m,2*Math.sqrt(Math.PI*S),'m');
      near(h.point_m,m.n.map((v,l)=>q.geometry.origin_m[l]+t.z*v),'m');
      near(h.pressure_Pa,t.p,'Pa','station '+j);
      for(const key of ['left','right']){
        near(h[key+'_m3_s'],t[key],'m3_s',key);
        near(h[key+'_m_s'],scale(t[key],1/S),'m_s',key);
        near(h[key+'_W'],pow(t.p,t[key]),'W',key);
      }
    }
    if(!d){
      for(const k of ['cone','electrical','field'])assert.equal(r[k],null);
      near(r.flowRatio,div(a.um,a.Q),'unitless');
      continue;
    }
    const e=r.electrical,c=r.cone,F=r.field;
    assert.equal(r.flowRatio,null);
    near(e.applied_V,a.exc,'V');near(e.current_A,a.i,'A');near(e.terminal_V,a.rv,'V');
    near(e.impedance_ohm,a.ze,'ohm');near(e.impedancePhase_rad,phase(a.ze),'rad');
    const disp=div(a.v,[0,T*a.f]);
    near(c.velocity_m_s,a.v,'m_s');near(c.flow_m3_s,m.horn?a.Q:neg(a.Q),'m3_s');near(c.displacement_m,disp,'m');
    near(c.displacementPeak_m,abs(disp)*Math.SQRT2,'m');
    assert.equal(c.exceedsXmax,d.xmax_m===null?null:abs(disp)*Math.SQRT2>d.xmax_m);
    near(F.front_Pa,a.direct,'Pa','front pressure');near(F.mouth_Pa,a.outlet,'Pa','mouth pressure');
    near(F.frontPhase_rad,m.horn?null:phase(a.direct),'rad','front phase');near(F.mouthPhase_rad,phase(a.outlet),'rad','mouth phase');
    near(F.frontSPL_dB,m.horn?null:db(abs(a.direct)/2e-5),'dB','front SPL');near(F.mouthSPL_dB,db(abs(a.outlet)/2e-5),'dB','mouth SPL');
    near(F.sum_Pa,a.field,'Pa','sum');near(F.pressurePhase_rad,phase(a.field),'rad');
    near(F.transfer_Pa_V,a.transfer,'Pa','transfer');near(F.transferPhase_rad,phase(a.transfer),'rad');
    near(F.relative_dB,db(abs(a.transfer)/m.ref),'dB','response');near(F.spl_dB,db(abs(a.field)/2e-5),'dB','SPL');
    let gd=null;
    if(refs.length>=3){
      const first=Math.min(Math.max(0,i-1),refs.length-3);
      const triplet=refs.slice(first,first+3);
      // Derivative of the three Lagrange basis polynomials, with each
      // neighbour expressed relative to the centre to avoid phase wraps.
      if(triplet.every(t=>abs(t.transfer)))gd=-triplet.reduce((v,o,t)=>{
        const l=triplet[(t+1)%3].f,h=triplet[(t+2)%3].f;
        return v+phase(div(o.transfer,triplet[1].transfer))*(2*a.f-l-h)/((o.f-l)*(o.f-h));
      },0)/T;
    }
    near(F.delay_s,gd,'s');
    const energy={supply_W:a.supply,terminal_W:a.terminal,series_W:s.rs_ohm*abs(a.i)**2,
      front_W:a.front,mouth_W:a.endW,selfRadiation_W:a.front+a.endW,
      coilRe_W:d.re_ohm*abs(a.i)**2,coilExtra_W:a.blocked,mechanical_W:m.R*abs(a.v)**2};
    for(const [key,x] of Object.entries(energy)){
      near(watts[key],x,'W',key);assert(watts[key]>=-eps.residual_W);
    }
    const residual=a.supply-energy.series_W-energy.coilRe_W-a.blocked-energy.mechanical_W-a.front-a.endW-a.loss;
    stats.maxPowerResidual=Math.max(stats.maxPowerResidual,Math.abs(residual),Math.abs(watts.systemResidual_W));
    assert(stats.maxPowerResidual<=eps.residual_W,id+' '+at+' total power');
  }
  return stats;
}
module.exports={model,full,check,counters,integrate};
