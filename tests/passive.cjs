// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const solver=require('../src/core/chambers.cjs'),graph=require('../src/core/chamber-circuit.cjs');
const pr=require('../src/core/passive.cjs'),project=require('../src/core/passive-project.cjs');
const {example,build,smoke,matrix}=require('./passive-fixtures.cjs');
const ref=require('./passive-oracle.cjs'),{comparison:eps,fixture:f}=require('./passive-acceptance.json');
const T=2*Math.PI,norm=x=>Math.hypot(...x),scale=(a,k)=>a.map(x=>k*x),minus=(a,b)=>a.map((x,i)=>x-b[i]);
const near=(a,b,tol)=>assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol,a+' versus '+b+' eps='+tol);
function close(a,b,key){
  if(!Array.isArray(a)){a=[a];b=[b]}
  near(norm(minus(a,b)),0,eps.atol[key]+eps.rtol*Math.max(norm(a),norm(b)));
}
test('isolated PR without a motor: lossless chamber pole and loaded 40 Hz mechanical impedance',()=>{
  const s=example();
  const cab=f.volume_m3/(f.rho_kg_m3*f.c_m_s**2);
  near(cab,f.cab_m3_Pa,1e-20);
  const p={mass_kg:f.mms_kg+f.addedMass_kg,compliance_m_N:f.compliance_m_N,sd_m2:f.sd_m2,resistance_Ns_m:0};
  const Z=graph.membrane(p);
  let l=1,r=140;
  for(let i=0;i<70;i++){
    const m=(r+l)/2,w=T*m;
    if(Z.impedance(w)[1]-1/(w*cab)<0)l=m;else r=m;
  }
  const root=(l+r)/2;
  near(root,f.fixedDriver_Hz,eps.ideal_Hz);
  const loaded=graph.membrane({...p,resistance_Ns_m:f.resistance_Ns_m}).impedance(T*f.probe_Hz);
  near(norm(minus(loaded,f.zac_Pa_s_m3)),0,eps.ideal_Z);
  const a=solver.solve(s);near(a.volume.net_m3,.030,1e-15);
  near(a.alignment.fb_Hz,root,eps.ideal_Hz);
  close(a.rows.find(t=>t.frequency_Hz===40).passive.impedance_Pa_s_m3,loaded,'Pa_s_m3');
  console.log('passive-only',JSON.stringify({cab,root,loaded}));
});
test('independent six-equation circuit and two-disk pressure, all faces and silent excitation',()=>{
  const stats=ref.counters();
  for(const {input,id} of smoke()){
    const saved=JSON.stringify(input),a=solver.solve(input);
    assert.equal(JSON.stringify(input),saved);
    ref.check(id,input,a,stats);
    assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(solver.solve(structuredClone(input)))));
    if(!input.source.voltage_Vrms)for(const row of a.rows){
      assert.equal(row.pressurePhase_rad,null);assert.equal(row.spl_dB,null);
      assert.equal(row.passive.displacementPeak_m,0);
      assert(Number.isFinite(row.relative_dB));assert(norm(row.impedance_ohm)>0);
    }
  }
  console.log('full reference',JSON.stringify(stats));
});
test('added mass changes the pole but not Qms-derived unloaded resistance, volume, or area',()=>{
  const q=example(),before=solver.solve(q),p=q.radiator;
  p.addedMass_kg+=.080;
  const after=solver.solve(q);
  near(after.alignment.fb_Hz,before.alignment.fb_Hz/Math.SQRT2,eps.ideal_Hz);
  near(after.alignment.parameters.free_Hz,before.alignment.parameters.free_Hz/Math.SQRT2,eps.ideal_Hz);
  assert.deepEqual(before.volume.cells[0].occupied,after.volume.cells[0].occupied);
  assert.equal(after.rows[3].passive.mechanical_Ns_m[0],before.rows[3].passive.mechanical_Ns_m[0]);
  assert(norm(minus(before.rows[6].pressure_Pa,after.rows[6].pressure_Pa))>.01);
  const a={m:55,add:105,sd:350,cms:.7,q:Math.sqrt(.055/.0007)/.8,x:12};
  near(project.massForHz(a,f.cab_m3_Pa,f.fixedDriver_Hz),25,1e-10);
  assert(pr.parameters(p,f.cab_m3_Pa).mass_kg>p.mms_kg);
});
test('zero membrane impedance stays regular and active excursion cancels at ideal tuning',()=>{
  const s=example(),r=s.radiator;
  s.chambers[0].ql=s.chambers[0].qa=null;r.resistance_Ns_m=0;
  // Exact zero acoustic impedance in binary arithmetic, using a 32 rad/s reactance scale.
  r.sd_m2=.03125;r.mms_kg=.0625;r.addedMass_kg=0;r.compliance_m_N=1/64;
  const f0=32/T,fb=pr.parameters(r,f.cab_m3_Pa).fixedDriver_Hz;
  s.frequencies_Hz=[f0-1e-7,f0,f0+1e-7,fb,fb+1e-4];
  const a=solver.solve(s),z=a.rows[1],peak=a.rows[3];
  assert.equal(norm(z.passive.impedance_Pa_s_m3),0);
  near(norm(z.chambers[0].pressure_Pa),0,1e-11);
  assert(norm(z.passive.flowOut_m3_s)>1e-5);
  near(norm(minus(z.passive.flowOut_m3_s,scale(z.heads[0].coneFlow_m3_s,-1))),0,1e-13);
  near(peak.heads[0].displacementPeak_m,0,1e-12);
  assert(peak.passive.displacementPeak_m>1e-5&&Math.abs(peak.energy.residual_W)<eps.power_W);
  assert(a.rows.every(t=>t.passive.loss_W===0));
});
test('locked PR approaches the accepted sealed solution with loss terms disabled at identical net volume',()=>{
  const q=example(),s=structuredClone(require('../examples/sealed.json'));
  const {wall_m,outer_m,active,passive,brace_m3,ribs_m3}=q.geometry;
  q.chambers[0].ql=q.chambers[0].qa=null;q.source.rs_ohm=.324;
  s.driver=q.driver;s.air=q.air;s.frequencies_Hz=q.frequencies_Hz;s.listener=q.listener;
  s.source={...q.source};delete s.source.phase_rad;
  Object.assign(s.geometry,{wall_m,outer_m,x_m:active.u_m,y_m:active.v_m,
    driver_m3:active.displaced_m3,brace_m3:brace_m3+passive.displaced_m3,ribs_m3});
  const base=require('../src/core/sealed.cjs').solve(s);
  q.radiator.state='locked';
  const blocked=solver.solve(q);
  near(blocked.volume.net_m3,base.volume.net_m3,1e-16);
  assert.equal(blocked.alignment.fb_Hz,null);
  let prev=Infinity;
  for(const mass of [1,1e3,1e7]){
    q.radiator.state='free';q.radiator.addedMass_kg=mass;
    const approx=solver.solve(q);
    let max=0;
    for(const [i,r] of blocked.rows.entries()){
      const t=base.rows[i],z=approx.rows[i];
      assert.equal(r.radiation.length,1);assert.equal(r.passive.velocityPeak_m_s,0);
      for(const [key,unit] of [['pressure_Pa','Pa'],['current_A','A'],['impedance_ohm','ohm']]){
        close(r[key],t[key],unit);
        max=Math.max(max,norm(minus(t[key],z[key]))/norm(t[key]));
      }
      close(r.heads[0].velocity_m_s,t.velocity_m_s,'m_s');
      close(r.chambers[0].pressure_Pa,t.rearPressure_Pa,'Pa');
    }
    assert(max<prev);prev=max;
  }
  console.log('locked and high-inertia PR limit',prev);
  assert(prev<eps.limitRelative);
});
test('polarity, scaling, peak/RMS, distinct losses, explicit Xmax and acoustic phase at real locations',()=>{
  const a=build('back',1,1);
  a.radiator.xmax_m=.00012;a.heads[0].xmax_m=.00012;
  const init=solver.solve(a);a.source.voltage_Vrms*=2;a.heads[0].polarity*=-1;
  const double=solver.solve(a);
  assert.deepEqual(double.diagnostics.filter(x=>x.code==='EXCURSION_LIMIT').map(x=>x.id),['h1','pr']);
  for(const [i,row] of init.rows.entries()){
    const t=double.rows[i];
    close(t.impedance_ohm,row.impedance_ohm,'ohm');
    close(t.pressure_Pa,scale(row.pressure_Pa,-2),'Pa');
    close(t.passive.velocity_m_s,scale(row.passive.velocity_m_s,-2),'m_s');
    close(t.terminalActive_W,4*row.terminalActive_W,'W');
    close(t.spl_dB-row.spl_dB,20*Math.log10(2),'dB');
    close(t.energy.passive_W,4*row.passive.loss_W,'W');
    assert(t.sourceActive_W>t.terminalActive_W&&t.terminalActive_W>t.energy.coilRe_W);
  }
  const b=build('front',1,1),changed=solver.solve(b);
  const r=init.rows[9],t=changed.rows[9];
  assert.deepEqual(r.impedance_ohm,t.impedance_ohm);
  close(r.radiation[0].pressure_Pa,t.radiation[0].pressure_Pa,'Pa');
  assert(norm(minus(r.radiation[1].pressure_Pa,t.radiation[1].pressure_Pa))>1e-3);
  assert(Math.abs(t.pressurePhase_rad-r.pressurePhase_rad)>.001);
  assert(t.pressureRms_Pa<norm(t.radiation[0].pressure_Pa)+norm(t.radiation[1].pressure_Pa));
  const r2=solver.solve(build('top',2,2));assert(r2.rows.every(y=>y.energy.blocked_W>0&&y.passive.exceedsXmax===null));
});
test('lateral reflection including receiver, conservative emitter collisions and volume accounting',()=>{
  const a=example();a.listener.angle_rad=.391;
  const x=solver.solve(a),b=structuredClone(a);
  const w=b.geometry.outer_m[0];
  // Reflect along X. Reflect the source coordinates and observer together.
  a.geometry.active.u_m-=.019;a.geometry.passive.u_m+=.022;
  b.geometry.active.u_m=w-a.geometry.active.u_m;b.geometry.passive.u_m=w-a.geometry.passive.u_m;
  b.listener.angle_rad*=-1;
  const left=solver.solve(a),right=solver.solve(b);
  for(const [i,row] of left.rows.entries())close(row.pressure_Pa,right.rows[i].pressure_Pa,'Pa');
  b.geometry.passive.displaced_m3+=.001;
  const sub=solver.solve(b);close(x.volume.net_m3-sub.volume.net_m3,.001,'m3');
  assert(sub.alignment.fb_Hz>x.alignment.fb_Hz);
});
test('non-front active placements keep the correct sign and tuning diagnostic names the actual membrane',()=>{
  const stats=ref.counters();
  for(const face of ['front','back','left','right','top','bottom']){
    const a=build(face,1,1),g=a.geometry;
    for(const key of ['face','u_m','v_m']){
      [g.passive[key],g.active[key]]=[g.active[key],g.passive[key]];
    }
    ref.check('active-'+face,a,solver.solve(a),stats);
  }
  const q=example();
  Object.assign(q.radiator,{mms_kg:.0005,addedMass_kg:0,id:'passive1'});
  const result=solver.solve(q);
  assert(result.alignment.fb_Hz>result.applicability.compact_Hz);
  assert.deepEqual(result.diagnostics.filter(x=>x.code==='TUNING_OUTSIDE_COMPACT_SCREEN').map(x=>x.id),['passive1']);
  console.log('active placements',stats.cases,'checks',stats.checks,'maxFraction',stats.maxFraction);
});
test('reject unsupported and malformed projects before simulation; no hidden vent, motor or relabelled schema',()=>{
  const edits=[
    a=>delete a.radiator,a=>a.radiator.addedMass_kg=-1,a=>a.radiator.mms_kg=0,
    a=>a.radiator.resistance_Ns_m=-.1,a=>a.radiator.re_ohm=1,a=>a.radiator.sd_m2=0,
    a=>a.radiator.compliance_m_N=0,a=>a.radiator.xmax_m=0,a=>a.radiator.state='disabled',
    a=>a.radiator.id='rear',a=>a.radiator.id='front',a=>a.heads[0].id='link',a=>a.radiator.id='h1',a=>a.radiator.from='outside',
    a=>a.radiator.to='rear',a=>a.radiator.addedMass_g=1,a=>a.radiator.sd_m2=.049,
    a=>a.heads.push({...a.heads[0]}),a=>a.heads[0].positive='rear',a=>a.heads[0].polarity=0,
    a=>a.driver.count=2,a=>a.chambers.push({}),a=>a.chambers[0].id='link',a=>a.ducts.push({}),
    a=>a.topology='bp4',a=>a.topology='pr',a=>a.connection='parallel',a=>a.geometry.kind='split-rect',
    a=>a.geometry.brace_m3=1,a=>a.geometry.wall_m=.32,a=>a.geometry.ribs_m3=-1,
    a=>a.geometry.passive.face='front',a=>a.geometry.passive.face='invalid',
    a=>a.geometry.passive.u_m=.08,a=>a.geometry.passive.cut_m=.25,
    a=>a.geometry.passive.depth_m=.23,a=>a.geometry.active.depth_m=.34,
    a=>a.geometry.passive.displaced_m3=-.001,a=>a.geometry.active.frame_m=null,
    a=>a.geometry.outer_m[1]=.27,a=>delete a.geometry.passive.displaced_m3,
    a=>{a.listener.distance_m=.1;a.listener.angle_rad=Math.PI},
    a=>a.chambers[0].ql=0,a=>a.source.voltage_Vrms=-1,a=>a.source.volts=1,
    a=>a.frequencies_Hz=[22,22],a=>a.source.phase_rad=4,a=>a.air.rho_kg_m3=NaN,
    a=>a.driver.le_H=Infinity,a=>a.radiator.mms_kg='0.08',a=>a.geometry.net_m3=.03,
    a=>a.geometry.passive.face='__proto__',a=>a.geometry.active.callback=()=>true
  ];
  for(const edit of edits){
    const q=example();edit(q);
    const status=solver.diagnose(q);
    assert(!status.ok&&status.code&&status.path,edit.toString());
    assert.throws(()=>solver.solve(q),err=>err.code===status.code&&err.path===status.path);
  }
  let read=false;
  const doc=example();Object.defineProperty(doc.radiator,'addedMass_kg',{get(){read=true;return 0}});
  assert.equal(solver.diagnose(doc).code,'DATA_ONLY');assert(!read);
  const jobs=[...matrix()];assert.equal(jobs.length,72);
  assert(jobs.every(r=>solver.diagnose(r.input).ok));
  console.log('negative inputs',edits.length+1,'valid',jobs.length);
});
