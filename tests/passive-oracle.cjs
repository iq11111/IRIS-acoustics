// SPDX-License-Identifier: AGPL-3.0-only
// Independent reference. No production solver or geometry imports.
// The general real-block elimination utility and counters are test-only.
'use strict';
const assert=require('node:assert/strict');
const {system,counters}=require('./chamber-oracle.cjs');
const eps=require('./passive-acceptance.json').comparison;
const T=2*Math.PI;
const norm=z=>Math.hypot(...z),arg=([x,y])=>Math.atan2(y,x),phase=z=>norm(z)?arg(z):null;
const scale=([a,b],c)=>[a*c,b*c],plus=([a,b],[c,d])=>[a+c,b+d];
const product=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],conj=([a,b])=>[a,-b];
const div=(x,y)=>scale(product(x,conj(y)),1/(y[0]**2+y[1]**2));
const polar=(phi,m)=>[m*Math.cos(phi),m*Math.sin(phi)],db=x=>x>0?20*Math.log10(x):null;
const real=(a,b)=>product(a,conj(b))[0],one=[1,0];
function model(q){
  const {geometry:g,driver:d,radiator:p,air,source:s,listener:l}=q;
  const [X,Y,Z]=g.outer_m,t=g.wall_m,bulk=air.rho_kg_m3*air.c_m_s**2;
  const gross=(Z-2*t)*(Y-2*t)*(X-2*t);
  const net=gross-(g.brace_m3+g.ribs_m3+g.active.displaced_m3+g.passive.displaced_m3);
  const {gamma,ql,qa}=q.chambers[0];
  const Cab=gamma*net/bulk,mp=p.mms_kg+p.addedMass_kg;
  const spring=1/p.compliance_m_N;
  const wb=Math.sqrt((spring+bulk*p.sd_m2**2/net/gamma)/mp);
  const G=ql===null?0:wb*Cab/ql,Ra=qa===null?0:1/(qa*wb*Cab);
  const Km=bulk*d.sd_m2**2/d.vas_m3,Mm=Km/(T*d.fs_Hz)**2;
  const Bl=Math.sqrt(T*d.fs_Hz*Mm*d.re_ohm/d.qes),Rm=Math.sqrt(Km*Mm)/d.qms;
  const ref=air.rho_kg_m3*d.sd_m2*Bl/(T*l.distance_m*Mm*(d.re_ohm+s.rs_ohm));
  const mic=[X/2+l.distance_m*Math.sin(l.angle_rad),Y/2,-l.distance_m*Math.cos(l.angle_rad)];
  function disk({face,u_m:u,v_m:v},sd){
    const [centre,i,j]={front:[[u,v,0],0,1],back:[[u,v,Z],0,1],left:[[0,v,u],2,1],
      right:[[X,v,u],2,1],top:[[u,0,v],0,2],bottom:[[u,Y,v],0,2]}[face];
    const length=z=>Math.hypot(...z.map((x,k)=>x-mic[k]));
    const radius=Math.sqrt(sd/Math.PI);
    // Different quadrature: 12-point GL in radius (not radius squared),
    // 48 complete azimuths, Cartesian microphone paths in world coordinates.
    const roots=[.1252334085114689,.3678314989981802,.5873179542866175,.7699026741943047,.9041172563704749,.9815606342467192];
    const weights=[.2491470458134028,.2334925365383548,.2031674267230659,.1600783285433462,.1069393259953184,.04717533638651183];
    const samples=[];
    for(const [k,x] of roots.entries())for(const sign of [-1,1])for(let n=0;n<48;n++){
      const u=(1+sign*x)/2,phi=n*T/48;
      const xyz=centre.slice();xyz[i]+=u*radius*Math.cos(phi);xyz[j]+=u*radius*Math.sin(phi);
      const r=length(xyz);
      samples.push([(l.distance_m-r)/air.c_m_s,u*weights[k]/(48*r)]);
    }
    return {centre,path:length(centre),at(w){
      let a=0,b=0;
      for(const [dt,t] of samples){a+=t*Math.cos(w*dt);b+=t*Math.sin(w*dt)}
      return [a,b];
    }};
  }
  return {net,gross,Cab,mp,spring,wb,G,Ra,Km,Mm,Bl,Rm,ref,
    driver:disk(g.active,d.sd_m2),radiator:disk(g.passive,p.sd_m2),limit:air.c_m_s/(2*(Math.max(X,Y,Z)-2*t))};
}
// Six independent complex unknowns. In particular the passive diaphragm
// equation is written in Newtons, never as the admittance of an air duct.
function full(q,m,f){
  const {source:s,driver:d,radiator:p}=q;
  const w=T*f,free=p.state==='free',a=d.sd_m2,b=p.sd_m2,sgn=q.heads[0].polarity;
  const z=[d.re_ohm,w*d.le_H];
  if(d.blocked_RL)for(const e of d.blocked_RL){
    const y=[1/e.r_ohm,-1/(w*e.l_H)],r=div(one,y);z[0]+=r[0];z[1]+=r[1];
  }
  let input=one;
  for(const [cut,high] of [[s.hp_Hz,true],[s.lp_Hz,false]])if(cut){
    const h=T*cut;
    input=product(input,div([high?-w*w:h*h,0],[h*h-w*w,w*h*Math.SQRT2]));
  }
  const {eq,run}=system(6),[V,I,va,P,vp,Uc]=[0,1,2,3,4,5];
  const passiveZ=[p.resistance_Ns_m,w*m.mp-m.spring/w];
  eq([[V,1],[I,s.rs_ohm]],input);
  eq([[V,1],[I,scale(z,-1)],[va,-sgn*m.Bl]]);
  eq([[I,-sgn*m.Bl],[va,[m.Rm,w*m.Mm-m.Km/w]],[P,-a]]);
  eq([[va,a],[vp,b],[Uc,1],[P,m.G]]);
  eq([[P,1],[Uc,[-m.Ra,1/(w*m.Cab)]]]);
  if(free)eq([[P,-b],[vp,passiveZ]]);else eq([[vp,1]]);
  const x=run(),gain=polar(s.phase_rad,s.voltage_Vrms);
  const physical=i=>product(x(i),gain),voltage=physical(V),current=physical(I);
  const velocity=physical(va),passiveVelocity=physical(vp),pressure=physical(P);
  function radiator(disk,idx,area,id){
    const transfer=product([0,q.air.rho_kg_m3*f*area],product(x(idx),disk.at(w)));
    return {id,disk,flow:scale(physical(idx),area),transfer,pa:product(transfer,gain)};
  }
  const rays=[radiator(m.driver,va,a,q.heads[0].id)];
  if(free)rays.push(radiator(m.radiator,vp,b,p.id));
  const H=rays.reduce((total,k)=>plus(total,k.transfer),[0,0]);
  const output=product(gain,H),drive=product(gain,input);
  return {w,drive,voltage,current,impedance:div(x(V),x(I)),velocity,passiveVelocity,pressure,passiveZ,
    compliance:physical(Uc),blocked:z[0]-d.re_ohm,rays,H,output};
}
function check(id,q,answer,stats=counters()){
  const m=model(q),p=q.radiator,d=q.driver,h=q.heads[0],free=p.state==='free';
  const prefix=id+': ';
  let at='meta';
  function near(a,b,unit){
    stats.checks++;
    if(b===null){assert.equal(a,null,prefix+at+' expected null '+unit);stats.explicitNulls++;return}
    const array=Array.isArray(b);
    const x=array?a:[a],y=array?b:[b];
    assert(Array.isArray(x)&&x.length===y.length&&x.every(Number.isFinite)&&y.every(Number.isFinite),prefix+unit);
    let e=norm(x.map((t,i)=>t-y[i]));
    if(unit==='rad')e=Math.abs(Math.atan2(Math.sin(e),Math.cos(e)));
    const tol=eps.atol[unit]+eps.rtol*Math.max(norm(x),norm(y));
    assert(e<=tol,prefix+at+' '+unit+' expected '+b+' got '+a+' (error '+e+', tolerance '+tol+')');
    stats.maxError[unit]=Math.max(stats.maxError[unit]||0,e);
    if(e/tol>stats.maxFraction){stats.maxFraction=e/tol;stats.worst=id+' @ '+at+' '+unit}
  }
  assert.deepEqual(answer.network,q);
  assert.equal(answer.schema,'iris.chambers.response/1');assert.equal(answer.model,'chambers.pr/1');
  assert.equal(answer.topology,'pr-single');assert.equal(answer.passband,null);
  assert.equal(answer.incidence.heads.length,1);
  assert.equal(answer.incidence.links.length,+free);
  if(free){
    assert.equal(answer.incidence.links[0].kind,'membrane');
    assert.deepEqual(answer.incidence.links[0].incidence,[1]);
  }
  assert.equal(answer.applicability.validatedByMeasurement,false);
  assert.equal(answer.applicability.feedback,'no-radiation-resistance');
  near(answer.applicability.compact_Hz,m.limit,'Hz');
  const {volume:v,alignment:k}=answer;
  assert.equal(v.cells.length,1);assert.equal(v.routes.length,0);
  near(v.net_m3,m.net,'m3');near(v.cells[0].gross_m3,m.gross,'m3');
  near(v.cells[0].compliance_m3_Pa,m.Cab,'m3_Pa');near(v.cells[0].lossReference_Hz,m.wb/T,'Hz');
  near(k.parameters.mass_kg,m.mp,'kg');near(k.parameters.free_Hz,Math.sqrt(m.spring/m.mp)/T,'Hz');
  near(k.fb_Hz,free?m.wb/T:null,'Hz');
  near(v.mounts.active.centre_m,m.driver.centre,'m');near(v.mounts.passive.centre_m,m.radiator.centre,'m');
  near(answer.reference.relative_Pa_V,m.ref,'Pa');near(answer.reference.pressure_Pa,2e-5,'Pa');
  const rows=q.frequencies_Hz.map(f=>full(q,m,f)),phi=[];
  assert.equal(rows.length,answer.rows.length);
  for(const [i,r] of rows.entries())
    phi.push(!i?arg(r.H):phi[i-1]+arg(product(r.H,conj(rows[i-1].H))));
  stats.cases++;
  for(const [i,x] of rows.entries()){
    at=q.frequencies_Hz[i];
    const r=answer.rows[i],e=r.energy,t=r.heads[0],u=r.passive,c=r.chambers[0];
    stats.points++;stats.heads++;
    assert.equal(r.frequency_Hz,at);assert.equal(r.withinCompactLimit,at<=m.limit);
    assert.equal(r.heads.length,1);assert.equal(r.ducts.length,0);assert.equal(r.chambers.length,1);
    assert.equal(r.radiation.length,x.rays.length);assert.equal(u.id,p.id);assert.equal(u.state,p.state);
    assert(!('current_A' in u||'voltage_V' in u||'coilReLoss_W' in u));
    near(r.sourceVoltage_V,x.drive,'V');near(r.current_A,x.current,'A');near(r.terminalVoltage_V,x.voltage,'V');
    near(r.impedance_ohm,x.impedance,'ohm');near(r.impedancePhase_rad,phase(x.impedance),'rad');
    near(r.sourceActive_W,real(x.drive,x.current),'W');
    near(r.terminalActive_W,real(x.voltage,x.current),'W');
    near(r.terminalReactive_var,product(x.voltage,conj(x.current))[1],'W');
    near(t.current_A,scale(x.current,h.polarity),'A');near(t.voltage_V,scale(x.voltage,h.polarity),'V');
    near(t.driveForce_N,scale(x.current,m.Bl*h.polarity),'N');near(t.acousticLoad_N,scale(x.pressure,-d.sd_m2),'N');
    near(c.pressure_Pa,x.pressure,'Pa');near(c.leak_m3_s,scale(x.pressure,m.G),'m3_s');
    near(c.volumeFlow_m3_s,plus(x.compliance,scale(x.pressure,m.G)),'m3_s');
    near(t.coneFlow_m3_s,scale(x.velocity,d.sd_m2),'m3_s');
    near(u.flowOut_m3_s,scale(x.passiveVelocity,p.sd_m2),'m3_s');
    near(u.pressureDrop_Pa,x.pressure,'Pa');near(u.pressureForce_N,scale(x.pressure,p.sd_m2),'N');
    near(u.impedance_Pa_s_m3,scale(x.passiveZ,1/p.sd_m2**2),'Pa_s_m3');
    near(u.mechanical_Ns_m,x.passiveZ,'Ns_m');
    for(const [part,vel,limit] of [[t,x.velocity,h.xmax_m],[u,x.passiveVelocity,p.xmax_m]]){
      const displacement=product(vel,[0,-1/x.w]),peak=Math.SQRT2*norm(displacement);
      near(part.velocity_m_s,vel,'m_s');near(part.velocityPhase_rad,phase(vel),'rad');
      near(part.velocityPeak_m_s,Math.SQRT2*norm(vel),'m_s');near(part.velocityRms_m_s,norm(vel),'m_s');
      near(part.displacement_m,displacement,'m');near(part.displacementPeak_m,peak,'m');
      near(part.displacementRms_m,norm(displacement),'m');
      assert.equal(part.xmax_m,limit);assert.equal(part.exceedsXmax,limit===null?null:peak>limit);
    }
    for(const [j,b] of x.rays.entries()){
      const ray=r.radiation[j];
      assert.equal(ray.id,b.id);near(ray.distance_m,b.disk.path,'m');near(ray.flowOut_m3_s,b.flow,'m3_s');
      near(ray.pressure_Pa,b.pa,'Pa');near(ray.phase_rad,phase(b.pa),'rad');near(ray.spl_dB,db(norm(b.pa)/2e-5),'dB');
    }
    near(r.pressure_Pa,x.output,'Pa');near(r.pressureRms_Pa,norm(x.output),'Pa');
    near(r.pressurePhase_rad,phase(x.output),'rad');near(r.spl_dB,db(norm(x.output)/2e-5),'dB');
    near(r.pressurePerVolt_Pa_V,x.H,'Pa');near(r.transferPhase_rad,phase(x.H),'rad');
    near(r.relative_dB,db(norm(x.H)/m.ref),'dB');
    const first=Math.max(0,Math.min(rows.length-3,i-1)),freq=q.frequencies_Hz.slice(first,first+3);
    const gd=freq.length===3?-freq.reduce((v,f,k)=>{
      const l=freq[(k+1)%3],h=freq[(k+2)%3];
      return v+(phi[first+k]-phi[i])*(2*at-l-h)/((f-l)*(f-h));
    },0)/T:null;
    near(r.delay_s,gd,'s');
    const loss={sourceLoss_W:q.source.rs_ohm*norm(x.current)**2,coilRe_W:d.re_ohm*norm(x.current)**2,
      blocked_W:x.blocked*norm(x.current)**2,mechanical_W:m.Rm*norm(x.velocity)**2,
      leaks_W:m.G*norm(x.pressure)**2,absorption_W:m.Ra*norm(x.compliance)**2,ducts_W:0,
      passive_W:p.resistance_Ns_m*norm(x.passiveVelocity)**2};
    for(const [key,L] of Object.entries(loss)){near(e[key],L,'W');assert(e[key]>=0)}
    near(t.coilReLoss_W,loss.coilRe_W,'W');near(u.loss_W,loss.passive_W,'W');near(u.pressureWork_W,loss.passive_W,'W');
    const residual=Math.abs(Object.values(loss).reduce((l,v)=>l-v,r.sourceActive_W));
    const continuity=norm(plus(c.volumeFlow_m3_s,plus(t.coneFlow_m3_s,u.flowOut_m3_s)));
    stats.maxPowerResidual=Math.max(stats.maxPowerResidual,residual,Math.abs(e.residual_W));
    stats.maxContinuity=Math.max(stats.maxContinuity,continuity,norm(c.continuity_m3_s));
    assert(stats.maxPowerResidual<=eps.power_W&&stats.maxContinuity<=eps.flow_m3_s,prefix+at+' balance');
  }
  return stats;
}
module.exports={model,full,check,counters};
