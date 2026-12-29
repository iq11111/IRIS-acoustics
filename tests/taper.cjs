// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const W=require('../src/core/webster.cjs'),G=require('../src/geometry/taper.cjs');
const P=require('../src/core/taper-plan.cjs'),E=require('../src/core/taper.cjs');
const L=require('../src/core/waveguide.cjs'),adapter=require('../src/core/taper-project.cjs');
const O=require('./taper-oracle.cjs'),{flow,horn,guide,smoke,blocked}=require('./taper-fixture.cjs');
const {prod,sub,add,abs,scale,one,zero}=require('./wave-oracle.cjs');
const {comparison:eps,exp,cone}=require('./taper-acceptance.json');
const tau=2*Math.PI,rc=1.2*343;
const near=(a,b,e=eps.cone)=>assert(Number.isFinite(a)&&Math.abs(a-b)<=e,a+' vs '+b+' ± '+e);
const same=(a,b,e=eps.cone)=>near(abs(sub(a,b)),0,e);
function normalized(profile,A,B,L,f,alpha=0){
  const m=W.matrix(profile,A,B,L,rc,tau*f/343,alpha),q=Math.sqrt(A/B);
  const Z=rc/Math.sqrt(A*B);
  return [scale(m.A,q),scale(m.B,1/Z),scale(m.H,Z),scale(m.D,1/q)];
}
function det([a,b,c,d]){return sub(prod(a,d),prod(b,c))}
function compose([a,b,c,d],[e,f,g,h]){
  const z=(a,b,c,d)=>add(prod(a,c),prod(b,d));
  return [z(a,b,e,g),z(a,b,f,h),z(c,d,e,g),z(c,d,f,h)];
}
function err(code){return e=>e instanceof RangeError&&e.code===code&&!!e.path}
function root(f,lo,hi){
  const a=Math.sign(f(lo));
  assert.notEqual(Math.sign(f(hi)),a);
  for(let i=0;i<64;i++){
    const mid=(lo+hi)*.5;if(Math.sign(f(mid))===a)lo=mid;else hi=mid;
  }
  return (lo+hi)*.5;
}
test('exponential integral · equal, adjacent binary64, ±1e-15, ±1e-6, reversed ends',()=>{
  const {L_m:l,S0_m2:s,volumeAtol_l:tol,defect:d}=exp;
  for(const [e,target] of exp.volumes_l){
    const b=s*(1+e),f=G.volume('exponential',s,b,l);
    assert.equal(f,G.volume('exponential',b,s,l));
    near(1000*f,target,tol);
    if(Math.abs(e)<=1e-15)assert.equal((1000*f).toFixed(9),'15.600000000');
    if(e===0)assert.equal(f,s*l);
  }
  const a=d.s1_cm2/1e4,b=d.s2_cm2/1e4;
  // Reproduce v29.2's lost low bits without using the expression in production.
  const prior=d.L_cm*10*(b-a)/Math.log(b/a);
  near(prior,d.old_l,tol);
  const actual=G.volume('exponential',a,b,d.L_cm/100)*1000;
  near(actual,d.correct_l,tol);
  assert(Math.abs(actual-prior)>5);
  console.log('Near-cylinder, litres:',prior,'→',actual);
});
test('Webster cone: signed mouth ratios for specified flow and exact DC limit',()=>{
  const q=flow(),a=E.solve(q);
  const {a_m:r0,b_m:r1,L_m:l,c_m_s:c}=cone;
  near(a.geometry.airOnAxis_m3,Math.PI*l*(r0*r0+r0*r1+r1*r1)/3);
  for(const [i,t] of a.rows.entries()){
    const k=tau*t.frequency_Hz/c,s=(r1-r0)/l;
    const ref=r1*k/(r0*k*Math.cos(k*l)+s*Math.sin(k*l));
    near(t.frequency_Hz,cone.Hz[i]);near(ref,cone.ratio[i]);
    same(t.response.flowRatio,[ref,0]);same(t.response.mouth.pressure_Pa,zero);
    assert.equal(t.response.field,null);
  }
  for(const a of ['cone','exponential'])for(const [S0,S1] of [[.02,.08],[.08,.02],[.02,.02],[1e-5,10]]){
    const m=W.matrix(a,S0,S1,2,rc,0);
    same(m.D,one,eps.dc);same(m.A,one,eps.dc);
    same(m.H,zero,eps.dc);same(m.B,zero,eps.dc);
    const v=W.matrix(a,S0,S1,2,rc,1e-10);
    near(1/v.D[0],1,eps.dc);
  }
});
test('exponential transition in [sqrt(S) p, rho*c U/sqrt(S)] including B²=0',()=>{
  const {L_m:l,S0_m2:a,S1_m2:b,transition_Hz:f0,matrixAtol:e}=exp;
  near(343*Math.log(b/a)/(2*tau*l),f0,e);
  for(const [v,h,j,z] of exp.normalized){
    const M=normalized('exponential',a,b,l,v*f0);
    [[h,0],[0,z],[0,z],[j,0]].forEach((p,i)=>same(M[i],p,e));
    same(det(M),one,e);
    if(v===1){
      const N=M.map((t,i)=>sub(t,i===0||i===3?one:zero));
      for(const t of compose(N,N))same(t,zero,e);
    }
  }
  const q=horn(),r=E.solve(q);
  near(r.geometry.transition_Hz,f0,e);
  assert.equal(r.rows[2].status,'ok');
  assert(!('fb_Hz' in r.geometry));
});
test('reciprocity, reversed axis, two exact subspans and constant cylinder',()=>{
  for(const profile of ['cone','exponential'])for(const b of [.008,.04,.04*(1+1e-15),.23])
    for(const f of [.001,15,48.51154541817916,170,1600])for(const a of [0,.12]){
      const A=.04,l=1.7,x=.62,s=profile==='cone'?((1-x)*.2+x*Math.sqrt(b))**2:A*(b/A)**x;
      const full=normalized(profile,A,b,l,f,a),rev=normalized(profile,b,A,l,f,a);
      const joined=compose(normalized(profile,A,s,x*l,f,a),normalized(profile,s,b,(1-x)*l,f,a));
      same(det(full),one);
      for(const [i,v] of full.entries()){
        same(joined[i],v);same(rev[[3,1,2,0][i]],v);
      }
      if(A===b&&a===0){
        const kl=tau*f*l/343;
        same(full[0],[Math.cos(kl),0]);same(full[1],[0,Math.sin(kl)]);
      }
    }
});
test('no finite response at driven poles, resolved node and first-loss perturbation',()=>{
  for(const profile of ['cone','exponential']){
    const q=flow();q.geometry.profile=profile;
    const den=f=>{
      const z=tau*f*2/343;
      if(profile==='cone')return z*Math.cos(z)+Math.sin(z);
      const a=Math.log(2),w=Math.sqrt(z*z-a*a);
      return w*Math.cos(w)+a*Math.sin(w);
    };
    const expected=root(den,35,70),plan=P.prepare(q);
    const actual=root(f=>E.load(plan,f).D[0],35,70);
    near(actual,expected,eps.pole_Hz);
    q.frequencies_Hz=[expected-.001,expected,expected+.001];
    const r=E.solve(q);
    assert.equal(r.rows[1].status,'pole');assert.equal(r.rows[1].response,null);
    assert.equal(r.rows[1].tapZ_Pa_s_m3,null);
    assert(r.rows[0].response.flowRatio[0]*r.rows[2].response.flowRatio[0]<0);
    assert.throws(()=>E.sampleAt(r,1,1),err('NO_FINITE_RESPONSE'));
    q.loss={kind:'one-way-sqrt',alpha100_Np_m:.003};
    assert(E.solve(q).rows.every(v=>v.status==='ok'&&v.response.watts.propagation_W>0));
    // Second closed/open eigenmode. In the axial phase coordinate h,
    // D(t)=[cos(ht)+beta*t*sinc(ht)]/r(t), t=x/L. One half-wave
    // between tap and mouth gives a removable singularity at the node.
    const beta=profile==='cone'?1:Math.log(2);
    const h=root(w=>w*Math.cos(w)+beta*Math.sin(w),1.5*Math.PI,2*Math.PI);
    const t=1-Math.PI/h;
    const slope=t=>{
      const v=h*t,r=profile==='cone'?1+t:2**t;
      return t/r*(-Math.sin(v)+t*beta*(v*Math.cos(v)-Math.sin(v))/v**2);
    };
    const tap=flow();tap.geometry.profile=profile;tap.geometry.tap_m=2*t;
    const f=(profile==='cone'?h:Math.hypot(h,beta))*343/(2*tau);
    tap.frequencies_Hz=[f-.0001,f,f+.0001];
    const [lo,mid,hi]=E.solve(tap).rows;
    assert.equal(mid.status,'limit');assert.equal(lo.status,'ok');assert.equal(hi.status,'ok');
    same(mid.response.flowRatio,[slope(t)/slope(1),0]);
    same(mid.response.tap.pressure_Pa,zero);
    same(mid.response.flowRatio,scale(add(lo.response.flowRatio,hi.response.flowRatio),.5),eps.atol.unitless);
  }
  const q=flow();q.geometry.outlet_m2=q.geometry.inlet_m2;
  q.geometry.tap_m=2/3;q.frequencies_Hz=[3*343/8];
  const row=E.solve(q).rows[0];
  assert.equal(row.status,'limit');same(row.response.flowRatio,[-1/3,0]);same(row.response.tap.pressure_Pa,zero);
});
test('3E-1 stepped solver and smooth cylinder agree for flow and a real motor',()=>{
  for(const source of [flow,guide])for(const profile of ['cone','exponential'])for(const alpha of [0,.09]){
    const q=source(),g=q.geometry;
    g.profile=profile;g.inlet_m2=g.outlet_m2=.02;
    if(alpha)q.loss={kind:'one-way-sqrt',alpha100_Np_m:alpha};
    if(q.driver)q.driver.centre_m[1]=Math.sqrt(.02/Math.PI);
    const s={...q,schema:L.schema,model:L.model,closed:'rigid',profile:true};
    delete s.boundary;delete s.stations_m;
    const section={kind:'circle',diameter_m:2*Math.sqrt(.02/Math.PI)};
    s.geometry={origin_m:g.origin_m,tap_m:g.tap_m,cabinet:null,
      segments:[.35,1].map(t=>({end_m:g.mouth_m.map(x=>x*t),section}))};
    const next=E.solve(q),old=L.solve(s);
    for(const [i,t] of next.rows.entries()){
      const a=t.response,b=old.rows[i].response;
      same(a.mouth.flow_m3_s,b.mouth.flow_m3_s);
      same(a.tap.pressure_Pa,b.tap.pressure_Pa,eps.atol.Pa);
      if(q.driver){
        same(a.cone.velocity_m_s,b.cone.velocity_m_s);
        same(a.field.sum_Pa,b.field.sum_Pa);
        same(a.electrical.impedance_ohm,b.electrical.impedance_ohm);
      }
    }
  }
});
test('independent forward ODE and fully coupled system, both topologies, no direct horn field',()=>{
  const stats=O.counters();
  for(const {id,input:q} of smoke()){
    const json=JSON.stringify(q),answer=E.solve(q);
    assert.equal(JSON.stringify(q),json);
    O.check(id,q,JSON.parse(JSON.stringify(answer)),stats);
    if(q.model==='horn.front/1'){
      for(const row of answer.rows){
        const a=row.response;
        assert.equal(a.field.front_Pa,null);same(a.field.sum_Pa,a.field.mouth_Pa);
        near(a.watts.selfRadiation_W,a.watts.mouth_W);
      }
    }
  }
  assert(stats.rkDeltaMax<=eps.richardson);
  console.log('ODE',JSON.stringify(stats));
});
test('RMS scaling, electrical polarity, complex field, energy and chamber accounting',()=>{
  for(const make of [horn,guide]){
    const q=make();
    q.loss={kind:'one-way-sqrt',alpha100_Np_m:.074};
    const a=E.solve(q);
    q.source.voltage_Vrms*=2;q.driver.polarity=-1;
    const b=E.solve(q);
    for(const [i,v] of a.rows.entries()){
      const lo=v.response,hi=b.rows[i].response;
      same(hi.electrical.impedance_ohm,lo.electrical.impedance_ohm);
      same(hi.electrical.current_A,scale(lo.electrical.current_A,2));
      same(hi.mouth.flow_m3_s,scale(lo.mouth.flow_m3_s,-2));
      same(hi.field.sum_Pa,scale(lo.field.sum_Pa,-2));
      near(hi.field.spl_dB-lo.field.spl_dB,20*Math.log10(2));
      near(hi.cone.displacementPeak_m,2*lo.cone.displacementPeak_m);
      near(hi.watts.mechanical_W,4*lo.watts.mechanical_W);
      near(hi.watts.systemResidual_W,0,eps.residual_W);
      assert(hi.watts.propagation_W>0);
    }
    O.check('reversed',q,b);
    if(make===horn){
      q.boundary.vtc_m3=0;q.driver.centre_m=q.geometry.origin_m;
      const c=E.solve(q);
      near(c.chambers.rear.net_m3,b.chambers.rear.net_m3);
      assert(abs(sub(c.rows[5].response.mouth.flow_m3_s,b.rows[5].response.mouth.flow_m3_s))>1e-7);
      same(c.rows[3].response.tap.storage_m3_s,zero);
    }
  }
});
test('fields along x, tap sides, power loss, modal limits and explicit diagnostics',()=>{
  const q=guide(),ideal=E.solve(q);
  q.loss={kind:'one-way-sqrt',alpha100_Np_m:.045};
  const a=E.solve(q);q.geometry.profile='cone';
  // Same axial tap, but the old driver now lies inside the cone.
  assert.throws(()=>E.solve(q),err('FEED_POSITION'));
  // A deliberate SI profile edit keeps the tap's axial coordinate, then
  // relocates the side source onto the actual new section.
  const g0=q.geometry,t=g0.tap_m/g0.mouth_m[0];
  q.driver.centre_m[1]=((1-t)*Math.sqrt(g0.inlet_m2)+t*Math.sqrt(g0.outlet_m2))/Math.sqrt(Math.PI);
  const switched=E.solve(q);
  near(switched.geometry.source.position_m,a.geometry.source.position_m,eps.atol.m);
  assert.notEqual(switched.geometry.source.radius_m,a.geometry.source.radius_m);
  assert.notDeepEqual(switched.rows[0].response.field.sum_Pa,a.rows[0].response.field.sum_Pa);
  O.check('edited-qw-tap',q,switched);
  for(const [i,r] of a.rows.entries()){
    const g=a.geometry,tap=E.sampleAt(a,i,g.tap_m);
    same(sub(tap.right_m3_s,tap.left_m3_s),r.response.tap.source_m3_s);
    const l=E.sampleAt(a,i,g.tap_m-1e-10),u=E.sampleAt(a,i,g.tap_m+1e-10);
    same(l.right_m3_s,tap.left_m3_s,eps.residual_m3_s);same(u.left_m3_s,tap.right_m3_s,eps.residual_m3_s);
    const p=E.sampleAt(a,i,.49),t=E.sampleAt(a,i,.77);
    near(E.sampleAt(ideal,i,.49).left_W,E.sampleAt(ideal,i,.77).left_W,eps.residual_W);
    assert(p.left_W>t.left_W);
    near(p.area_m2,.02*4**(.49/.78),eps.atol.m2);
    same(E.sampleAt(a,i,0).left_m3_s,zero);
    assert.throws(()=>E.sampleAt(a,i,.83),err('INVALID_NUMBER'));
  }
  const m=horn();m.frequencies_Hz=[10,1000];
  const r=E.solve(m);assert.equal(r.rows[1].planeWave,false);
  assert(r.diagnostics.includes('EXTRAPOLATED'));
  assert.equal(r.applicability.validatedByMeasurement,false);
  assert.equal(r.rows[0].response.field.delay_s,null);
});
test('guard unsupported topology, wrong units, malformed profiles, data snapshots and numerical domain',()=>{
  for(const {reason,path,input} of blocked()){
    assert.throws(()=>E.solve(input),e=>e.code===reason&&e.path===path);
  }
  const cases=[
    ['NO_AIR',q=>q.boundary.rear.driver_m3=.11],
    ['NOT_COAXIAL',q=>q.driver.centre_m[1]=.025],
    ['THROAT_SPACING',q=>q.boundary.vtc_m3=0],
    ['HORN_CONTRACTION',q=>q.geometry.outlet_m2=.005],
    ['BEHIND_APERTURE',q=>q.listener.position_m=[-.30,0,0]],
    ['INVALID_NUMBER',q=>q.geometry.outlet_m2=0],
    ['INVALID_NUMBER',q=>q.geometry.inlet_m2=-1e-4],
    ['INVALID_NUMBER',q=>q.geometry.mouth_m=[0,0,0]],
    ['AREA_CONTRAST',q=>q.geometry.inlet_m2=1e-9],
    ['UNKNOWN_FIELD',q=>q.geometry.length_cm=40],
    ['UNKNOWN_FIELD',q=>q.end.extension_m=.01],
    ['DATA_ONLY',q=>q.geometry.inlet_m2=NaN],
    ['DATA_ONLY',q=>Object.defineProperty(q.driver,'le_H',{get(){throw Error('executed')}})],
    ['EXCESS_ATTENUATION',q=>{q.loss={kind:'one-way-sqrt',alpha100_Np_m:10};q.frequencies_Hz=[400]}],
    ['STATION_ORDER',q=>q.stations_m=[.5,.25]],
    ['GRID_ORDER',q=>q.frequencies_Hz=[100,40]],
    ['GRID_ORDER',q=>q.frequencies_Hz=[30,30]],
    ['POLARITY',q=>q.driver.polarity=0],
    ['INVALID_NUMBER',q=>q.source.voltage_Vrms=-1]
  ];
  for(const [code,edit] of cases){const q=horn();edit(q);assert.throws(()=>E.solve(q),err(code))}
  assert.throws(()=>E.solve({schema:'iris.box-project'}));
  for(const [field,why] of [[{fold:'qw'},'OTHER_TOPOLOGY'],[{source13:true},'FLEX_PROBE'],
    [{centres18:500},'RECTANGULAR_LAB'],[{isobaric:'parallel'},'ARRAY'],[{foam20:{}},'LINING']])
    assert.equal(adapter.exclusion({horn:true,diam:316,...field}),why);
});
