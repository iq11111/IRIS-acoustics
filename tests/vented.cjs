// SPDX-License-Identifier: AGPL-3.0-only
// Direct test, Node 22+, no browser or network.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const solver=require('../src/core/vented.cjs'),sealed=require('../src/core/sealed.cjs');
const project=require('../src/core/vented-project.cjs'),units=require('../src/core/project-basis.cjs');
const net=require('../src/core/network.cjs');
const rules=require('./vented-acceptance.json');
const example=require('../examples/vented.json');
const fixture=()=>({...structuredClone(example),frequencies_Hz:solver.grid513()});
const mag=a=>Math.hypot(...a);
const add=(...z)=>z.reduce(([a,b],[x,y])=>[a+x,b+y],[0,0]);
const scale=([a,b],k)=>[a*k,b*k];
const mul=([a,b],[x,y])=>[a*x-b*y,b*x+a*y];
const sub=(a,b)=>add(a,scale(b,-1));
const tau=2*Math.PI;
function near(a,b,unit='default'){
  if(Array.isArray(a)){assert.equal(a.length,b.length);for(let i=0;i<a.length;i++)near(a[i],b[i],unit);return}
  const [abs,rel]=rules.theory[unit]||rules.theory.default;
  assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=abs+rel*Math.max(Math.abs(a),Math.abs(b)),a+' vs '+b+' '+unit);
}
function freeze(o){
  if(o&&typeof o==='object'){for(const v of Object.values(o))freeze(v);Object.freeze(o)}
  return o;
}
function finite(o){
  if(typeof o==='number')assert.ok(Number.isFinite(o));
  else if(o&&typeof o==='object')for(const v of Object.values(o))finite(v);
}
function record(){
  return {w:490,h:360,d:374,t:18,x:158,y:180,vent:true,fold:'',horn:false,driverWall29:'front',isobaric:'single',
    disp:2.5,stiffeners:[],brace:0,speed:343,fill:'1',ql:7,fs:36,qes:.46,qms:5,vas:58.2,re:3.4,le:.9,sd:330,
    rs:0,volts:1,dist:1,angle:0,hp:0,lp:0,thermal:'cold',blMode:'baseline',measureTemp:20,magTemp:20,pe:300,
    slot:false,pd:80,px:385,py:180,pl:220,portFriction:false,end:.732};
}
test('SI contract, signed phasors and repeatability of a frozen project',()=>{
  const q=freeze(record()),a=freeze(fixture());
  assert.deepEqual(project.fromProject(q),a);
  const x=solver.solve(a),y=project.solveProject(q);
  finite(x);assert.deepEqual(x.rows,y.rows);
  const z=solver.solve(fixture());z.rows[0].pressure_Pa[0]=0;
  assert.deepEqual(x,solver.solve(a));assert.deepEqual(q,record());
  assert.equal(x.reference.phasor,'RMS exp(+jwt)');
  assert.equal(x.applicability.validation,'computational');
  assert.equal(x.network.api,'iris.ema/1');
  assert.deepEqual(x.network.links.filter(k=>k.kind==='piston').map(e=>e.ratio_m2),[.033,-.033]);
  assert.equal(x.network.links.filter(k=>k.kind==='shunt')[0].elements.filter(e=>e.kind==='radiationMass').length,1);
});
test('Helmholtz, independent electrical peaks, diaphragm notch, acoustic sum and continuity',()=>{
  const p=fixture(),x=solver.solve(p),a=x.rows;
  const V=.454*.324*.338-.0025-Math.PI*.043**2*.202;
  const A=Math.PI*.04**2,L=.220+.080*.732;
  const fb=343/tau*Math.sqrt(A/(V*L));
  near(x.volume.net_m3,V,'m3');near(x.duct.effectiveLength_m,L,'m');near(x.alignment.fb_Hz,fb,'fb_Hz');
  const maxima=[],minima=[];
  for(let i=1;i<a.length-1;i++){
    const [prev,v,next]=a.slice(i-1,i+2);
    if([prev,next].every(k=>mag(k.impedance_ohm)<mag(v.impedance_ohm)))maxima.push(v.frequency_Hz);
    if([prev,next].every(k=>k.displacementPeak_m>v.displacementPeak_m))minima.push(v.frequency_Hz);
  }
  assert.equal(maxima.length,2);assert.ok(maxima[0]<fb&&fb<maxima[1]);
  assert.ok(minima.some(f=>Math.abs(f/fb-1)<.02));
  const Ca=V/(1.204*343**2),Ra=1/(fb*tau*Ca*100);
  for(const z of a){
    const w=z.frequency_Hz*tau;
    const uc=add(z.volumeFlow_m3_s,z.portFlow_m3_s,z.leakFlow_m3_s);
    near(add(z.rearPressure_Pa,mul([Ra,-1/(w*Ca)],uc)),[0,0],'Pa');
    near(mul([0,w*1.204*L/A],z.portFlow_m3_s),z.rearPressure_Pa,'Pa');
    near(add(z.conePressure_Pa,z.leakPressure_Pa,z.portPressure_Pa),z.pressure_Pa,'Pa');
    near(mul(z.impedance_ohm,z.current_A),z.terminalVoltage_V);
    near(z.portVelocityPeak_m_s,Math.SQRT2*mag(z.portFlow_m3_s)/A);
    near(z.conePressurePhase_rad,Math.atan2(z.conePressure_Pa[1],z.conePressure_Pa[0]),'rad');
    near(z.portPressurePhase_rad,Math.atan2(z.portPressure_Pa[1],z.portPressure_Pa[0]),'rad');
    near(z.energy.residual_W,0,'W');
  }
  // Strong opposition at the low end rejects magnitude-only summation.
  assert.ok(mag(a[0].pressure_Pa)<.05*(mag(a[0].primaryPressure_Pa)+mag(a[0].portPressure_Pa)));
});
test('linear excitation doubles RMS and peak, power quadruples, source and Re are distinct',()=>{
  const s=fixture();
  s.source.rs_ohm=.32;s.source.hp_Hz=16;s.source.lp_Hz=110;
  s.port.wallFriction=true;s.port.length_m=.348;
  s.driver.le_H=0;s.driver.blocked_RL=[{r_ohm:.41,l_H:.0006}];
  s.geometry.lining=[{area_m2:.075,thickness_m:.023,porosity:.94,resistivity_Pa_s_m2:13500}];
  const a=solver.solve(s);s.source.voltage_Vrms*=2;const b=solver.solve(s);
  for(let i=0;i<a.rows.length;i++){
    const u=a.rows[i],v=b.rows[i];
    for(const k of ['displacement_m','pressure_Pa','portFlow_m3_s','current_A','portPressure_Pa','velocity_m_s'])near(v[k],scale(u[k],2));
    near(v.spl_dB-u.spl_dB,20*Math.log10(2),'dB');
    near(v.displacementPeak_m,2*u.displacementPeak_m,'m');near(mag(u.displacement_m),u.displacementRms_m,'m');
    assert.deepEqual(v.impedance_ohm,u.impedance_ohm);
    near(v.sourceActive_W,4*u.sourceActive_W,'W');
    near(v.coilReLoss_W,mag(v.current_A)**2*s.driver.re_ohm,'W');
    near(add(v.terminalVoltage_V,scale(v.current_A,s.source.rs_ohm)),v.sourceVoltage_V);
    near(v.terminalActive_W+v.seriesLoss_W,v.sourceActive_W,'W');
    assert.ok(v.sourceActive_W>v.terminalActive_W&&v.terminalActive_W>v.coilReLoss_W);
    near(v.energy.residual_W,0,'W');
  }
  assert.ok(a.diagnostics.some(w=>w.code==='PARALLEL_SLIT_ESTIMATE'));
  assert.ok(a.duct.restricted&&a.portLoss.slit_Pa_s_m3>0&&a.portLoss.wall_Pa_s_m3>0);
});
test('isolated changes of Vb, area and length at prescribed net volume',()=>{
  const x=fixture();x.geometry.brace_m3=.006;
  const base=solver.solve(x);
  for(const k of ['V','D','L']){
    const q=structuredClone(x);
    if(k==='V')q.geometry.brace_m3=0;
    else {
      if(k==='D')q.port.bore_m=.1;else q.port.length_m=.3;
      const before=base.duct.displacement_m3,after=Math.PI*(q.port.bore_m/2+.003)**2*(q.port.length_m-.018);
      q.geometry.brace_m3+=before-after;
    }
    const a=solver.solve(q),fb=a.alignment.fb_Hz;
    if(k!=='V')near(a.volume.net_m3,base.volume.net_m3,'m3');
    assert.ok(k==='D'?fb>base.alignment.fb_Hz:fb<base.alignment.fb_Hz);
    near(fb/base.alignment.fb_Hz,Math.sqrt((a.duct.area_m2/base.duct.area_m2)*(base.volume.net_m3/a.volume.net_m3)*
       (base.duct.effectiveLength_m/a.duct.effectiveLength_m)));
  }
});
test('occlusion retains tube material and air volume, blocked branch reduces to stage 2',()=>{
  for(const state of ['plug','touch']){
    const s=fixture();
    if(state==='plug')s.port.closure='plugged';else s.port.length_m=.356;
    const x=solver.solve(s);
    assert.equal(x.alignment.fb_Hz,null);assert.ok(x.duct.blocked);
    const y=structuredClone(s);delete y.port;y.schema=sealed.schema;y.geometry.kind='rectangular-sealed';
    y.geometry.brace_m3+=x.duct.displacement_m3;
    const t=sealed.solve(y);
    near(x.alignment.fc_Hz,t.alignment.fc_Hz);near(t.alignment.qtc,x.alignment.qtc);
    for(let i=0;i<x.rows.length;i++){
      const a=x.rows[i],b=t.rows[i];
      near(a.impedance_ohm,b.impedance_ohm,'ohm');near(a.pressure_Pa,b.pressure_Pa,'Pa');near(a.portFlow_m3_s,[0,0]);
    }
  }
});
test('continuous approach to the ideal sealed limit with leakage and chamber absorption disabled',()=>{
  const s=fixture();s.losses.ql=s.losses.qa=null;
  s.frequencies_Hz=[18,25,36,55,80,150,300];
  let prev=Infinity;
  for(const clearance of [.0005,.0001,.00002,.000005]){
    s.port.length_m=.356-clearance;s.port.closure='open';const a=solver.solve(s);
    s.port.closure='plugged';const b=solver.solve(s);
    const diff=Math.max(...a.rows.map((v,i)=>mag(sub(v.impedance_ohm,b.rows[i].impedance_ohm))));
    assert.ok(diff<prev,[diff,prev]);prev=diff;
  }
  assert.ok(prev<.001);
});
test('lossless tuning, silent drive, sparse grid and small / large enclosures',()=>{
  for(const factor of [.35,1,3]){
    const s=fixture();
    for(const k of ['x_m','y_m','wall_m']){s.geometry[k]*=factor;s.port[k]*=factor}
    for(const k of ['length_m','bore_m'])s.port[k]*=factor;
    s.geometry.driver_m3*=factor**3;s.geometry.outer_m=s.geometry.outer_m.map(t=>t*factor);
    s.driver.sd_m2*=factor**2;s.losses.ql=null;s.losses.qa=null;
    const fb=solver.solve(s).alignment.fb_Hz;s.frequencies_Hz=[fb];
    const a=solver.solve(s);finite(a);
    assert.ok(a.rows[0].displacementPeak_m<1e-14);
    assert.equal(a.rows[0].delay_s,null);
    s.source.voltage_Vrms=0;
    const z=solver.solve(s).rows[0];assert.equal(z.spl_dB,null);assert.equal(z.pressurePhase_rad,null);
    near(z.coilReLoss_W,0);near(z.displacementPeak_m,0);
  }
});
test('front and rear reaction enter Newton’s law with opposite orientations',()=>{
  const driver=fixture().driver,source=fixture().source;
  const R=1.84,M=.042,C=.00039,bl=8.2,S=driver.sd_m2;
  const front=net.series([{kind:'resistance',Pa_s_m3:63},{kind:'mass',kg_m4:4.7}]);
  const rear=net.chamber(3.1e-7,null,.00001,52);
  const x=net.compile({driver,source,mechanics:{R,M,C,bl,bl2:bl*bl},extraResistance:0,front,rear,outlet:null});
  for(const f of [13,45,103,512]){
    const w=f*tau,step=x.at(f,w),{velocity,current,Ud,pressure}=step.a;
    const pFront=mul(front.impedance(w),Ud);
    const pRear=scale(pressure,-1);
    const load=add(mul([R,w*M-1/(w*C)],velocity),scale(sub(pFront,pRear),S));
    near(load,scale(current,bl));
    near(add(Ud,mul(pRear,rear.admittance(w))),[0,0]);
    near(add(mul([driver.re_ohm,w*driver.le_H],current),scale(velocity,bl)),[1,0]);
  }
  assert.throws(()=>net.series([{kind:'mass',kg_m4:-2}]),{code:'INVALID_ELEMENT'});
});
test('strict SI, IR169, malformed geometry, units, excitation and unsupported projects',()=>{
  const bad=[
    s=>s.port.bore_m=0,s=>s.port.length_m=.014,s=>s.port.bore_m='80 mm',s=>s.port.bore_m=NaN,
    s=>s.port.wall_m=-.01,s=>s.port.end_over_d=-1,s=>s.port.dynamicViscosity_Pa_s=Infinity,
    s=>s.port.length_m=.365,s=>s.port.face='rear',s=>s.port.x_m=.48,s=>s.port.y_m=.015,
    s=>s.port.kind='double',s=>s.port.closure='maybe',s=>s.port.wallFriction=1,s=>delete s.port.face,
    s=>s.geometry.kind='wedge',s=>s.driver.count=2,s=>s.driver.sd_m2=0,s=>s.driver.re_ohm=-1,
    s=>s.driver.vas_l=58.2,s=>s.driver.qes=NaN,s=>s.driver.qms=Infinity,s=>s.losses.ql=0,
    s=>s.losses.qa=-.9,s=>s.air.c_m_s=0,s=>s.air.rho_kg_m3=-1,s=>s.source.voltage_Vrms=null,
    s=>s.source.rs_ohm=-1,s=>s.geometry.brace_m3=.05,s=>s.geometry.outer_m=[.4,.03,.3],
    s=>s.frequencies_Hz=[5,4],s=>s.frequencies_Hz=[0],s=>s.frequencies_Hz=[20,20],
    s=>s.listener.distance_m=0,s=>s.schema=sealed.schema,s=>s.ignored=true,
    s=>s.driver.blocked_RL=[{r_ohm:1,l_H:.1}],s=>s.geometry.lining=[{porosity:1.2}],
    s=>s.coupling='script',s=>s.source.voltage_Vrms=Number.MAX_VALUE,
    s=>s.frequencies_Hz=[Number.MAX_VALUE],s=>s.geometry.driver_m3=-.1
  ];
  for(const edit of bad){
    const s=fixture();edit(s);
    assert.throws(()=>solver.solve(s),e=>e instanceof RangeError&&!!e.code&&!!e.path,String(edit));
  }
  assert.ok(bad.length>=rules.targets.invalidMin);
  for(const u of ['58,2 л','58.2 L','0,0582 м³','0.0582 m³']){
    near(units.volumeSI(u),.0582,'m3');
  }
  assert.throws(()=>units.volumeSI('58,2 quux'));
  const unsupported=[{shape29:{kind:'wedge'}},{ports20:[{}]},{slot:true},{ph29:50},{flare29:{out:10}},
    {twin21:{}},{bend:true},{bp22:{}},{horn:true},{fold:'qw'},{activePR25:true},{ortho27:true},{isobaric:'parallel'}];
  for(const edit of unsupported)assert.throws(()=>project.fromProject({...record(),...edit}),{code:'UNSUPPORTED_PROJECT'});
  for(const k of ['pd','pl','ql','portFriction','end','speed','volts','re','sd','vas']){
    const q=record();delete q[k];assert.throws(()=>project.fromProject(q),k);
  }
  console.log('Invalid SI cases',bad.length,'unsupported project kinds',unsupported.length);
});
test('silent pressure and flow have no phase. A projected transfer phase remains available to v29',()=>{
  const s=fixture(),live=solver.solve(s);
  s.source.voltage_Vrms=0;
  const muted=solver.solve(s),curve=solver.curve(s);
  for(const [i,t] of muted.rows.entries()){
    for(const key of ['portFlowPhase_rad','conePressurePhase_rad','pressurePhase_rad','portPressurePhase_rad','leakPressurePhase_rad'])
      assert.equal(t[key],null,key);
    for(const key of ['conePressureRms_Pa','pressureRms_Pa','portPressureRms_Pa','leakPressureRms_Pa'])
      assert.equal(t[key],0,key);
    assert.equal(t.portFlowTransferPhase_rad,live.rows[i].portFlowPhase_rad);
    assert.equal(t.portFlowTransferPhase_rad,curve.rows[i].portFlowTransferPhase_rad);
    for(const key of ['conePressure','pressure','portPressure','leakPressure']){
      near(live.rows[i][key+'Rms_Pa'],mag(live.rows[i][key+'_Pa']),'Pa');
    }
    assert.equal(live.rows[i].energy.liner_W,0);
  }
});
test('plugged vent keeps each independent 1/Q term including leakage when Qa is absent',()=>{
  const s=fixture();s.port.closure='plugged';s.frequencies_Hz=[18,55,120];
  const q=(ql,qa)=>solver.solve({...s,losses:{gamma:1,ql,qa}}).alignment.qtc;
  const ideal=q(null,null);
  for(const [ql,qa] of [[7,null],[null,100],[7,100]]){
    const value=q(ql,qa);assert.ok(value<ideal);
    near(1/value,1/ideal+1/(ql??Infinity)+1/(qa??Infinity),'qtc');
  }
});
test('power nodes carry SI units, reject invalid domain crossings and isolate coil coefficients',()=>{
  const a=net.node('a','electrical'),b=net.node('b','mechanical'),c=net.node('c','acoustic');
  assert.equal(net.gyrator(a,b,4).bl_N_A,4);
  assert.equal(net.piston(b,c,-.03).ratio_m2,-.03);
  const i=fixture(),driver=i.driver;
  driver.le_H=0;driver.blocked_RL=[{r_ohm:.41,l_H:.0006}];
  const def={driver,source:i.source,mechanics:{R:1.9,M:.04,C:.0004,bl:7,bl2:49},
    extraResistance:0,front:null,rear:net.chamber(3e-7,null,0,0),outlet:null};
  const solved=net.compile(def),point=solved.at(50);
  driver.blocked_RL[0].r_ohm=8;
  assert.deepEqual(solved.at(50),point);
  assert.deepEqual(solved.describe().nodes.map(x=>[x.effort,x.flow]),[['V','A'],['V','A'],['N','m/s'],['Pa','m3/s'],['Pa','m3/s']]);
  for(const test of [
    ()=>net.node('a','fluid'),()=>net.node('','electrical'),
    ()=>net.gyrator(a,c,4),()=>net.piston(a,b,.01),()=>net.piston(b,c,0),
    ()=>net.gyrator({...a,flow:'mA'},b,8),()=>net.piston(b,{...c,effort:'bar'},.02),
    ()=>net.compile({...def,mechanics:{...def.mechanics,bl2:35}}),()=>solved.at(0),()=>solved.at(55,55),
    ()=>net.series([{kind:'compliance',m3_Pa:7e-6}]).impedance(0)
  ])assert.throws(test,{code:'INVALID_ELEMENT'});
  const w=2*Math.PI*35;
  const branch=net.series([{kind:'resistance',Pa_s_m3:124},{kind:'compliance',m3_Pa:7e-6},
     {kind:'mass',kg_m4:34},{kind:'radiationMass',kg_m4:3}]);
  near(branch.impedance(w),[124,w*37-1/(w*7e-6)]);
});
test('v29 loss selector affects a blocked duct exactly as it did in stage 2',()=>{
  const q={...record(),pl:356,fill:'none'};
  const a=project.fromProject(q);
  assert.deepEqual(a.losses,{gamma:1,ql:null,qa:null});
  const result=project.solveProject(q);
  near(result.alignment.qtc,.6369091042822885,'qtc');
  assert.ok(result.diagnostics.some(x=>x.code==='V29_CLOSED_LOSSES_DISABLED'));
  assert.equal(project.fromProject({...q,pl:220}).losses.ql,7);
  assert.equal(project.fromProject({...q,fill:'1'}).losses.ql,7);
  assert.deepEqual(q,{...record(),pl:356,fill:'none'});
  assert.equal(solver.solve({...a,losses:{...a.losses,ql:7}}).alignment.qtc<result.alignment.qtc,true);
});
test('equivalent same-panel radiators flag potential overlap without inventing a basket diameter',()=>{
  const s=fixture();
  s.port.x_m=s.geometry.x_m;s.port.y_m=s.geometry.y_m;s.frequencies_Hz=[16,51,150];
  assert.ok(solver.solve(s).diagnostics.some(x=>x.code==='CHECK_APERTURE_OVERLAP'));
  s.port.face='back';
  assert.ok(!solver.solve(s).diagnostics.some(x=>x.code==='CHECK_APERTURE_OVERLAP'));
});
