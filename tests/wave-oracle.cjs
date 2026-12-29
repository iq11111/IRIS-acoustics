// SPDX-License-Identifier: AGPL-3.0-only
// No production imports. Every span has FOUR independent complex endpoint
// variables. An unreduced real elimination solves all junctions, terminations,
// the mechanical equation, coil current and terminal voltage simultaneously.
'use strict';
const assert=require('node:assert/strict');
const {system,counters}=require('./chamber-oracle.cjs');
const eps=require('./wave-acceptance.json').comparison;
const T=2*Math.PI,zero=[0,0],one=[1,0],j=[0,1];
const add=([x,y],[a,b])=>[x+a,y+b],scale=([x,y],s)=>[x*s,y*s];
const prod=([x,y],[a,b])=>[x*a-y*b,x*b+y*a],neg=v=>scale(v,-1);
const abs=v=>Math.hypot(...v),conj=([x,y])=>[x,-y],sub=(a,b)=>add(a,neg(b));
const div=(a,b)=>scale(prod(a,conj(b)),1/abs(b)**2),watt=(a,b)=>prod(a,conj(b))[0];
const phase=a=>abs(a)===0?null:Math.atan2(a[1],a[0]),db=v=>v>0?20*Math.log10(v):null;
const polar=(phase,mag=1)=>[mag*Math.cos(phase),mag*Math.sin(phase)];
// Independent quadrature. Integrate the radial piston field in the source
// frame, and integrate its self-load over angles with composite GL12.
const knots=[.1252334085114689,.3678314989981802,.5873179542866175,.7699026741943047,.9041172563704749,.9815606342467192];
const weights=[.2491470458134028,.2334925365383548,.2031674267230659,.1600783285433462,.1069393259953184,.04717533638651183];
function piston(q,A,centre,n){
  const {position_m:mic,referenceDistance_m:ref}=q.listener;
  const v=mic.map((v,k)=>v-centre[k]),a=Math.sqrt(A/Math.PI);
  const axial=v.reduce((s,x,k)=>s+x*n[k],0),r=Math.hypot(...v);
  const b=Math.hypot(...v.map((x,i)=>x-n[i]*axial));
  const surface=[],pairs=[];
  for(const [i,x] of knots.entries())for(const sign of [-1,1]){
    const u=(1+sign*x)/2;
    for(let m=0;m<64;m++){
      const d=Math.sqrt(axial**2+b*b+(u*a)**2-2*u*a*b*Math.cos(T*(m+.5)/64));
      surface.push([d-ref,weights[i]*u/(64*d)]);
    }
    for(let m=0;m<10;m++){
      const t=Math.PI/2*(u+m)/10;
      pairs.push([2*a*Math.sin(t),weights[i]*Math.cos(t)**2/10]);
    }
  }
  const mult=q.air.rho_kg_m3*q.air.c_m_s/A;
  return {r,load(k){
    let z=zero;
    for(const [d,a] of pairs)z=add(z,scale(sub(one,polar(-k*d)),a));
    return scale(z,mult);
  },field(k){
    let v=zero;
    for(const [d,a] of surface)v=add(v,polar(-k*d,a));
    return v;
  }};
}
function model(q){
  const {geometry:g,driver:d,air:{c_m_s:c,rho_kg_m3:rho}}=q;
  let axis=0,volume=0,cutoff=Infinity,foot=null,start=g.origin_m,outNormal;
  const spans=[],sections=[];
  for(const [i,{end_m:end,section:s}] of g.segments.entries()){
    const rect=s.kind==='rect';
    const A=rect?s.width_m*s.height_m:Math.PI*(s.diameter_m*.5)**2;
    const per=rect?2*(s.width_m+s.height_m):Math.PI*s.diameter_m;
    cutoff=Math.min(cutoff,rect?c*.5/Math.max(s.width_m,s.height_m):1.8411837813406593*c/(Math.PI*s.diameter_m));
    const offset=end.map((v,j)=>v-start[j]),L=Math.hypot(...offset),next=axis+L;
    outNormal=offset.map(v=>v/L);
    sections.push({L,A,per});
    if(!foot&&g.tap_m<=next+1e-12)foot=start.map((v,j)=>v+(g.tap_m-axis)*outNormal[j]);
    const cells=[axis,next];
    if(g.tap_m-axis>1e-12&&next-g.tap_m>1e-12)cells.splice(1,0,g.tap_m);
    for(let n=1;n<cells.length;n++)spans.push({i,A,Z:rho*c/A,x:cells[n-1],L:cells[n]-cells[n-1]});
    axis=next;volume+=L*A;start=end;
  }
  const endSpan=spans.length-1,tail=spans[endSpan];
  const correction=q.end.extension_m||0;
  if(correction)spans.push({...tail,i:-1,x:axis,L:correction});
  const tap=spans.findIndex(v=>Math.abs(v.x-g.tap_m)<1e-10);assert(tap>=0);
  const info={sections,spans,axis,volume,corrected:axis+correction,foot,start,outNormal,rho,c,cutoff,tap,tail,endSpan};
  if(d){
    const S=d.sd_m2,W=T*d.fs_Hz,K=rho*c*c*S*S/d.vas_m3,M=K/W**2;
    const B=Math.sqrt(d.re_ohm*Math.sqrt(K*M)/d.qes),R=Math.sqrt(K*M)/d.qms;
    const air=16/3*rho*S/Math.PI*Math.sqrt(S/Math.PI);
    const ref=rho*S*B/(T*q.listener.referenceDistance_m*M*(q.source.rs_ohm+d.re_ohm));
    Object.assign(info,{S,K,M,B,R,air,ref,driver:piston(q,S,d.centre_m,d.normal),mouth:piston(q,tail.A,start,outNormal)});
  }
  return info;
}
function matrix(span,k,alpha){
  const x=span.i<0?0:span.L*alpha,y=span.L*k;
  // T from the two independent travelling factors, not a chain product
  // copied from the solver. det T = 1 also with reciprocal attenuation.
  const fw=polar(y,Math.exp(x)),bw=polar(-y,Math.exp(-x));
  const a=scale(add(fw,bw),.5),b=scale(sub(fw,bw),.5);
  return [a,scale(b,span.Z),scale(b,1/span.Z),a];
}
function full(q,m,f){
  const {source:s,driver:d}=q,{S,K,M,R,B,air,rho,c,tap,tail,spans}=m;
  const w=T*f,k=w/c,alpha=(q.loss.alpha100_Np_m||0)*Math.sqrt(f)/10;
  const n=4*spans.length,[V,I,X]=[n,n+1,n+2],{eq,run}=system(n+(d?3:0));
  const Zt=d?m.mouth.load(k):[q.end.kind==='matched'?tail.Z:q.end.R_Pa_s_m3||0,0];
  for(const [i,a] of spans.entries()){
    const [A,B,C,D]=matrix(a,k,alpha),u=i*4;
    eq([[u,1],[u+2,neg(A)],[u+3,neg(B)]]);
    eq([[u+1,1],[u+2,neg(C)],[u+3,neg(D)]]);
    if(i)eq([[u,1],[u-2,-1]]);
    const current=[[u+1,1]];if(i)current.push([u-1,-1]);
    if(d&&i===tap)current.push([X,S]);
    eq(current,i===tap&&!d?s.flow_m3_s:zero);
  }
  eq([[n-2,1],[n-1,neg(Zt)]]);
  let stimulus,Zfront,blocked;
  if(d){
    stimulus=one;
    for(const [cut,high] of [[s.hp_Hz,true],[s.lp_Hz,false]])if(cut){
      const wc=T*cut;
      stimulus=prod(stimulus,div([high?-w*w:wc*wc,0],[wc*wc-w*w,Math.SQRT2*wc*w]));
    }
    let coil=[d.re_ohm,w*d.le_H];
    for(const a of d.blocked_RL??[])coil=add(coil,div(one,[1/a.r_ohm,-1/(w*a.l_H)]));
    blocked=coil[0]-d.re_ohm;
    Zfront=m.driver.load(k);
    const mechanical=add([R,w*(M-air)-K/w],scale(Zfront,S*S));
    eq([[V,1],[I,s.rs_ohm]],stimulus);
    eq([[V,1],[I,neg(coil)],[X,-d.polarity*B]]);
    eq([[X,mechanical],[I,-d.polarity*B],[4*tap,-S]]);
  }
  const x=run();
  const drive=d?polar(s.phase_rad,s.voltage_Vrms):one;
  const real=a=>prod(a,drive),sol=i=>real(x(i));
  const segments=spans.map((a,i)=>{
    const j=4*i,p0=sol(j),u0=sol(j+1),p1=sol(j+2),u1=sol(j+3);
    const loss=watt(p0,u0)-watt(p1,u1);
    return {...a,p0,u0,p1,u1,loss};
  });
  const inlet=sol(4*tap),left=tap?sol(4*tap-1):zero,right=sol(4*tap+1);
  const Q=d?scale(sol(X),-S):s.flow_m3_s;
  const um=segments[m.endSpan].u1,pm=segments[m.endSpan].p1;
  const out=sol(n-1),term=sol(n-2);
  const response={f,alpha,segments,Zt,um,pm,Q,inlet,left,right,closed:sol(0),out,term,
    Z:div(x(4*tap),d?scale(x(X),-S):Q),endW:watt(term,out),feedW:watt(inlet,Q),
    reflection:div(sub(Zt,[tail.Z,0]),add(Zt,[tail.Z,0])),losssum:segments.reduce((p,a)=>p+a.loss,0)};
  if(!d)return response;
  const direct=prod([0,rho*f],prod(scale(x(X),S),m.driver.field(k)));
  const rear=prod([0,rho*f],prod(x(n-1),m.mouth.field(k)));
  const transfer=add(direct,rear),v=sol(X),i=sol(I),exc=real(stimulus);
  const ze=div(x(V),x(I));
  return Object.assign(response,{v,i,exc,ze,rv:sol(V),transfer,direct:real(direct),rear:real(rear),
    field:real(transfer),supply:watt(exc,i),terminal:watt(sol(V),i),
    front:Zfront[0]*abs(v)**2*S*S,blocked:blocked*abs(i)**2});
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
  assert.equal(answer.model,q.model);assert.equal(answer.schema,'iris.waveguide.result/1');
  assert.equal(answer.applicability.validatedByMeasurement,false);
  near(g.length_m,m.axis,'m');near(g.effective_m,m.corrected,'m');near(g.airOnAxis_m3,m.volume,'m3');
  near(g.cutoff_Hz,m.cutoff,'Hz');near(g.sourceOnAxis_m,m.foot,'m');near(g.mouth_m,m.start,'m');
  near(g.outward,m.outNormal,'unitless');near(answer.quarterScale_Hz,m.c/4/m.corrected,'Hz');
  assert.equal(g.segments.length,m.sections.length);
  m.sections.forEach((a,i)=>{
    const b=g.segments[i];near(b.area_m2,a.A,'m2');near(b.length_m,a.L,'m');near(b.perimeter_m,a.per,'m');
  });
  if(!d)assert.equal(answer.source.type,'flow');
  else{
    near(answer.source.Mms_kg,m.M,'kg');near(answer.source.replacedAir_kg,m.air,'kg');
    near(answer.source.reference_Pa_V,m.ref,'Pa');
    near(answer.source.rangeFront_m,m.driver.r,'m');near(answer.source.rangeMouth_m,m.mouth.r,'m');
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
    near(u.reflection,a.reflection,'unitless');
    const zu=scale(a.um,m.tail.Z);
    if(abs(add(a.pm,zu))>1e-12)near(u.mouthReflection,div(sub(a.pm,zu),add(a.pm,zu)),'unitless');
    near(u.radiationEquivalent_m,a.Zt[1]*m.tail.A/(T*a.f*m.rho),'m');
    assert(abs(u.reflection)<=1+1e-12);
    near(u.alpha_Np_m,a.alpha,'unitless');near(u.terminalZ_Pa_s_m3,a.Zt,'Pa_s_m3');
    near(u.tapZ_Pa_s_m3,a.Z,'Pa_s_m3','tap');
    near(r.tap.source_m3_s,a.Q,'m3_s','flow jump');
    near(r.tap.left_m3_s,a.left,'m3_s');near(r.tap.right_m3_s,a.right,'m3_s');
    near(r.tap.pressure_Pa,a.inlet,'Pa');near(r.closedPressure_Pa,a.closed,'Pa');
    near(r.terminal.flow_m3_s,a.out,'m3_s');near(r.terminal.pressure_Pa,a.term,'Pa');
    near(r.mouth.flow_m3_s,a.um,'m3_s');near(r.mouth.pressure_Pa,a.pm,'Pa');
    near(r.mouth.velocity_m_s,scale(a.um,1/m.tail.A),'m_s');
    near(r.mouth.peak_m_s,Math.SQRT2*abs(a.um)/m.tail.A,'m_s');
    const watts=r.watts;
    near(watts.feed_W,a.feedW,'W');near(watts.termination_W,a.endW,'W');near(watts.propagation_W,a.losssum,'W');
    assert(watts.propagation_W>=-eps.residual_W&&watts.termination_W>=-eps.residual_W);
    const continuity=abs(sub(sub(r.tap.right_m3_s,r.tap.left_m3_s),r.tap.source_m3_s));
    stats.maxContinuity=Math.max(stats.maxContinuity,continuity,abs(r.tap.flowResidual_m3_s),abs(sub(sub(a.right,a.left),a.Q)));
    stats.maxPowerResidual=Math.max(stats.maxPowerResidual,Math.abs(a.feedW-a.losssum-a.endW),
      Math.abs(watts.feed_W-watts.termination_W-watts.propagation_W));
    assert(stats.maxContinuity<eps.residual_m3_s&&stats.maxPowerResidual<eps.residual_W,id+' '+at+' line balance');
    if(q.profile){
      assert.equal(r.profile.length,a.segments.length);
      assert.equal(watts.lossMethod,'travelling-waves');
      near(watts.lineResidual_W,0,'W');
      for(const [t,w] of r.profile.entries()){
        const b=a.segments[t];assert.equal(w.segment,b.i);
        near(w.start_m,b.x,'m');near(w.length_m,b.L,'m');
        near(w.p0_Pa,b.p0,'Pa');near(w.p1_Pa,b.p1,'Pa');
        near(w.u0_m3_s,b.u0,'m3_s');near(w.u1_m3_s,b.u1,'m3_s');near(w.loss_W,b.loss,'W');
        near(w.incidentFromLeft_Pa,scale(add(b.p0,scale(b.u0,b.Z)),.5),'Pa');
        near(w.incidentFromRight_Pa,scale(sub(b.p1,scale(b.u1,b.Z)),.5),'Pa');
        assert(w.loss_W>=0);
        if(t)near(w.p0_Pa,r.profile[t-1].p1_Pa,'Pa','continuity');
      }
    }else{
      assert.equal(r.profile,null);assert.equal(watts.lineResidual_W,null);
    }
    if(!d){
      for(const k of ['cone','electrical','field'])assert.equal(r[k],null);
      near(r.flowRatio,div(a.um,a.Q),'unitless');near(r.terminalRatio,div(a.out,a.Q),'unitless');
      continue;
    }
    const e=r.electrical,c=r.cone,F=r.field;
    assert.equal(r.flowRatio,null);
    near(e.applied_V,a.exc,'V');near(e.current_A,a.i,'A');near(e.terminal_V,a.rv,'V');
    near(e.impedance_ohm,a.ze,'ohm');near(e.impedancePhase_rad,phase(a.ze),'rad');
    const disp=div(a.v,[0,T*a.f]);
    near(c.velocity_m_s,a.v,'m_s');near(c.flow_m3_s,neg(a.Q),'m3_s');near(c.displacement_m,disp,'m');
    near(c.displacementPeak_m,abs(disp)*Math.SQRT2,'m');
    assert.equal(c.exceedsXmax,d.xmax_m===null?null:abs(disp)*Math.SQRT2>d.xmax_m);
    near(F.front_Pa,a.direct,'Pa','front pressure');near(F.mouth_Pa,a.rear,'Pa','mouth pressure');
    near(F.frontPhase_rad,phase(a.direct),'rad','front phase');near(F.mouthPhase_rad,phase(a.rear),'rad','mouth phase');
    near(F.frontSPL_dB,db(abs(a.direct)/2e-5),'dB','front SPL');near(F.mouthSPL_dB,db(abs(a.rear)/2e-5),'dB','mouth SPL');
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
    const residual=a.supply-energy.series_W-energy.coilRe_W-a.blocked-energy.mechanical_W-a.front-a.endW-a.losssum;
    stats.maxPowerResidual=Math.max(stats.maxPowerResidual,Math.abs(residual),Math.abs(watts.systemResidual_W));
    assert(stats.maxPowerResidual<=eps.residual_W,id+' '+at+' total power');
  }
  return stats;
}
module.exports={piston,model,full,check,counters,matrix,prod,add,div,abs,scale,neg,sub,one,zero};
