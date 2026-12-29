// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const wave=require('../src/core/waveguide.cjs'),plan=require('../src/core/wave-plan.cjs');
const cell=require('../src/core/wave-cell.cjs'),compact=require('../src/core/duct-load.cjs');
const op=require('./wave-oracle.cjs'),{one,zero,sub,neg,scale,abs,prod,add}=op;
const {flow,rect,circle,span,active,smoke,blocked}=require('./wave-fixture.cjs');
const {comparison:eps,uniform:u,cavity:C}=require('./wave-acceptance.json');
const T=2*Math.PI;
const near=(a,b,t=eps.ratio)=>assert(Number.isFinite(a)&&Math.abs(a-b)<=t,a+' vs '+b+' ±'+t);
const same=(a,b,t=eps.ratio)=>near(abs(sub(a,b)),0,t);
function root(fn,lo,hi){
  const sign=Math.sign(fn(lo));
  assert.notEqual(sign,Math.sign(fn(hi)));
  for(let i=0;i<65;i++){
    const mid=(lo+hi)*.5;
    if(Math.sign(fn(mid))===sign)lo=mid;else hi=mid;
  }
  return (lo+hi)*.5;
}
test('3 m rigid line: first three independent roots and ten signed mouth ratios',()=>{
  const q=flow(0),p=plan.prepare(q);
  const roots=u.modes_Hz.map((v,i)=>{
    const f=root(f=>wave.load(p,f).D[0],v-8,v+8);
    near(f,(2*i+1)*u.c_m_s/(4*u.L_m),eps.ideal_Hz);near(f,v,eps.ideal_Hz);
    return f;
  });
  const ratios=[];
  for(const [i,t] of u.tap_m.entries()){
    const sample=flow(t);sample.source.flow_m3_s=[-.021,.017];
    const result=wave.solve(sample);
    near(result.geometry.segments[0].area_m2,u.S_m2);
    ratios.push(result.rows.map((r,k)=>{
      const h=r.response.flowRatio,a=T*r.frequency_Hz/u.c_m_s;
      same(h,[u.ratio[k][i],0]);near(h[0],Math.cos(a*t)/Math.cos(a*u.L_m));
      return h[0];
    }));
  }
  console.log('Ideal modes and signed ratios',JSON.stringify({roots,ratios}));
});
test('ideal poles stay null, a coinciding source node uses the analytic limit, losses lift the mode',()=>{
  const f=u.modes_Hz[1],q=flow(0,undefined,[343/12,f,5*343/12]);
  for(const r of wave.solve(q).rows){
    assert.equal(r.status,'pole');assert.equal(r.response,null);assert.equal(r.tapZ_Pa_s_m3,null);
    assert.equal(r.reason,'IDEAL_DRIVEN_POLE');
  }
  for(const segments of [[span(3,rect())],[span(.3,rect()),span(1,rect()),span(2.5,rect()),span(3,rect())]]){
    const s=flow(1,segments,[f-.0005,f,f+.0005]);
    const a=wave.solve(s).rows;assert.equal(a[1].status,'limit');
    for(const [i,x] of a.entries()){
      const v=x.response;
      same(v.flowRatio,[u.limit,0],i===1?eps.ratio:3e-10);
      same(v.tap.flowResidual_m3_s,zero);
      if(i===1)same(v.tap.pressure_Pa,zero);
      assert.equal(v.field,null);
    }
  }
  q.loss={kind:'one-way-sqrt',alpha100_Np_m:.002};
  for(const r of wave.solve(q).rows)assert(r.status==='ok'&&r.response.watts.propagation_W>0);
});
test('two equal halves, reflections, propagation loss and sign reversal at every junction',()=>{
  const q=flow(.76),s=structuredClone(q);
  s.geometry.segments=[span(1.5,rect()),span(3,rect())];
  for(const alpha of [0,.075]){
    if(alpha)q.loss=s.loss={kind:'one-way-sqrt',alpha100_Np_m:alpha};
    const a=wave.solve(q),b=wave.solve(s);
    for(const [i,t] of a.rows.entries()){
      same(t.reflection,[-1,0]);
      same(t.response.mouth.flow_m3_s,b.rows[i].response.mouth.flow_m3_s);
      same(t.response.tap.pressure_Pa,b.rows[i].response.tap.pressure_Pa);
      const k=T*t.frequency_Hz/343;
      for(const v of b.rows[i].response.profile){
        const l=v.length_m,Z=1.2*343/.04;
        // x' = L-x flips flow but not pressure. The same cell maps the
        // physical inlet to the physical outlet in the reverse frame.
        const [p,u]=cell.propagate([[l,Z]],v.p0_Pa,neg(v.u0_m3_s),t.alpha_Np_m,k,
          {sum:add,mul:prod,div:op.div});
        same(p,v.p1_Pa);same(u,neg(v.u1_m3_s));
      }
    }
  }
  const m=flow(0);m.end={kind:'matched'};m.loss=q.loss;
  for(const r of wave.solve(m).rows){
    const {frequency_Hz:f,alpha_Np_m:alpha}=r;
    same(r.reflection,zero);
    same(r.tapZ_Pa_s_m3,[1.2*343/.04,0]);
    near(abs(r.response.flowRatio),Math.exp(-alpha*3));
    same(r.response.flowRatio,scale([Math.cos(T*f*3/343),-Math.sin(T*f*3/343)],Math.exp(-alpha*3)));
    near(r.response.watts.lineResidual_W,0,eps.residual_W);
  }
});
test('50 L chamber, same 6 L air volume: order matters for waves, not for the compact masses',()=>{
  const V=C.net_m3,rho=u.rho_kg_m3,c=u.c_m_s,Cab=V/(rho*c*c);
  const values=C.areas_m2.map(([a,b],i)=>{
    const [x,y]=C.length_m;
    const p=plan.prepare(flow(0,[span(x,rect(a/.1,.1)),span(x+y,rect(b/.1,.1))]));
    near(p.duct.report.airOnAxis_m3,.006);
    const dist=root(f=>{
      const v=wave.load(p,f);
      return v.D[0]-v.P[1]*T*f*Cab;
    },8,40);
    // Closed-form T12 and T22 of a two-step lossless guide.
    const alt=root(f=>{
      const k=T*f/c,A=k*x,B=k*y;
      const m=rho*c*(Math.sin(A)*Math.cos(B)/a+Math.sin(B)*Math.cos(A)/b);
      return Math.cos(A)*Math.cos(B)-(a/b)*Math.sin(A)*Math.sin(B)-T*f*Cab*m;
    },8,40);
    const lump=compact.ideal([a,b].map((v,j)=>({width_m:v/.1,height_m:.1,length_m:C.length_m[j]})),V,rho,c).fb_Hz;
    near(lump,C.compact_Hz[i],eps.cavity_Hz);near(dist,C.distributed_Hz[i],eps.cavity_Hz);
    near(alt,dist,eps.ideal_Hz);
    near(wave.load(p,dist).Zin[1],1/(T*dist*Cab),eps.atol.Pa_s_m3);
    return {dist,lump};
  });
  assert(values[1].dist-values[2].dist>.7);
  near(values[1].lump,values[2].lump);
  console.log('Guide + compliance vs compact',JSON.stringify(values));
});
test('assembled complex endpoint equations, independent radiation and field integrals',()=>{
  const stats=op.counters();
  for(const {id,input:q} of smoke()){
    const pin=structuredClone(q),out=wave.solve(q);
    assert.deepEqual(q,pin);
    assert.equal(JSON.stringify(out),JSON.stringify(wave.solve(structuredClone(pin))));
    op.check(id,q,out,stats);
  }
  console.log('Independent endpoint equations',JSON.stringify(stats));
});
test('reversal of an unequal stepped guide exchanges diagonal entries with appropriate flow conventions',()=>{
  const q=active(.52);
  const p=plan.prepare(q),list=p.duct.report.segments.map(s=>[s.length_m,s.Zc_Pa_s_m3]);
  const math={sum:add,mul:prod,div:op.div};
  for(const f of q.frequencies_Hz){
    const a=.041*Math.sqrt(f/100),k=T*f/p.c;
    const columns=order=>[cell.propagate(order,one,zero,a,k,math),cell.propagate(order,zero,one,a,k,math)];
    const [[A,C],[B,D]]=columns(list);
    const [[d,c],[b,x]]=columns(list.slice().reverse());
    same(A,x);same(C,c);same(b,B,1e-9);same(D,d);
    same(sub(prod(A,D),prod(B,C)),one);
    const P=[8,-11],U=[.00021,.00147];
    const [lo,u]=cell.propagate(list,P,U,a,k,math);
    const [po,v]=cell.propagate(list.slice().reverse(),lo,neg(u),a,k,math);
    same(po,P);same(v,neg(U));
  }
});
test('real source/load coupling, polarity, scaling, rigid transformation and pressure superposition',()=>{
  const q=active(.21),p=structuredClone(q),z=structuredClone(q),turn=structuredClone(q);
  p.source.voltage_Vrms*=2;z.driver.polarity=-1;
  const vec=([x,y,z])=>[z,-x,-y],point=a=>vec(a).map((v,k)=>v+[.85,1.4,-.5][k]);
  turn.driver.centre_m=point(turn.driver.centre_m);turn.driver.normal=vec(turn.driver.normal);
  turn.listener.position_m=point(turn.listener.position_m);turn.geometry.origin_m=point(turn.geometry.origin_m);
  turn.geometry.segments.forEach(x=>x.end_m=point(x.end_m));
  const [a,b,c,h]=[q,p,z,turn].map(v=>wave.solve(v).rows);
  for(const [i,row] of a.entries()){
    const [r,d,n,w]=[row,b[i],c[i],h[i]].map(v=>v.response);
    same(r.field.sum_Pa,add(r.field.front_Pa,r.field.mouth_Pa));
    same(d.field.sum_Pa,scale(r.field.sum_Pa,2));
    same(n.field.sum_Pa,neg(r.field.sum_Pa));
    same(w.field.sum_Pa,r.field.sum_Pa);
    same(w.mouth.flow_m3_s,r.mouth.flow_m3_s);
    same(r.tap.source_m3_s,neg(r.cone.flow_m3_s));
    same(d.electrical.current_A,scale(r.electrical.current_A,2));
    same(n.electrical.current_A,r.electrical.current_A);
    same(d.electrical.impedance_ohm,r.electrical.impedance_ohm);
    near(d.field.spl_dB-r.field.spl_dB,20*Math.log10(2));
    near(d.watts.supply_W,4*r.watts.supply_W);near(d.cone.displacementPeak_m,2*r.cone.displacementPeak_m);
    near(r.cone.displacementPeak_m,Math.SQRT2*abs(r.cone.displacement_m));
    near(r.watts.systemResidual_W,0,eps.residual_W);
    assert(r.watts.propagation_W>0&&r.watts.front_W>0&&r.watts.mouth_W>0);
  }
  const silence=structuredClone(q);silence.source.voltage_Vrms=0;
  for(const t of wave.solve(silence).rows){
    for(const key of ['spl_dB','frontSPL_dB','mouthSPL_dB','pressurePhase_rad','frontPhase_rad','mouthPhase_rad'])
      assert.equal(t.response.field[key],null);
    assert(Number.isFinite(t.response.field.relative_dB));
  }
  const moved=wave.solve(active(.61)).rows;
  assert(abs(sub(moved[3].response.tap.source_m3_s,a[3].response.tap.source_m3_s))>1e-6);
});
test('termination is explicit, extension is virtual and geometry and applicability remain separate',()=>{
  const q=flow(.24,[span(.9,rect(.2,.25)),span(1,rect(.2,.25))],[20,600,686,800]);
  q.end.extension_m=.09;
  q.geometry.cabinet={kind:'axis',gross_m3:.06,partitions_m3:.01,isolated_m3:.002,occupied_m3:.003,wall_m:.1};
  const a=wave.solve(q);
  assert(a.diagnostics.includes('TRANSVERSE_CUTOFF'));
  assert.deepEqual(a.rows.map(x=>x.planeWave),[true,true,false,false]);
  near(a.geometry.length_m,1);near(a.geometry.effective_m,1.09);near(a.geometry.airOnAxis_m3,.05);
  near(a.geometry.cabinet.net_m3,.045);near(a.geometry.cabinet.integratedInside_m3,.045);
  for(const v of a.rows){
    const x=v.response,k=v.frequency_Hz*T/343;
    same(x.terminal.pressure_Pa,zero);assert(abs(x.mouth.pressure_Pa)>0);
    same(x.flowRatio,scale(x.terminalRatio,Math.cos(k*.09)));
    assert.equal(x.profile.at(-1).segment,-1);
    near(x.profile.at(-1).loss_W,0);
  }
  const no=wave.solve({...q,profile:false});
  a.rows.forEach(({response:t},i)=>same(t.mouth.flow_m3_s,no.rows[i].response.mouth.flow_m3_s));
  const disc=wave.solve(flow(.16,[span(1,circle(.20))]));
  near(disc.geometry.cutoff_Hz,1.8411837813406593*343/(Math.PI*.2));
  const v=wave.solve(active());
  assert.equal(v.geometry.extension_m,0);
  const a0=active();a0.frequencies_Hz=[.01];
  const lf=wave.solve(a0);
  const mouthRadius=Math.sqrt(lf.geometry.segments.at(-1).area_m2/Math.PI);
  near(lf.rows[0].radiationEquivalent_m,8*mouthRadius/(3*Math.PI),eps.atol.m);
  near(lf.geometry.effective_m,lf.geometry.length_m);
  assert(v.diagnostics.includes('EQUIVALENT_AREA_MOUTH_RADIATION'));
});
test('signed field between vertices survives JSON and respects feed and step sides',()=>{
  const q=flow(1),a=JSON.parse(JSON.stringify(wave.solve(q)));
  for(const [i,row] of a.rows.entries()){
    const z=1.2*343/.04,k=T*row.frequency_Hz/343,m=row.response;
    const point=(x,s='downstream')=>wave.sampleAt(a,i,x,s);
    for(const x of [0,.12,.96,1,1.12,1.99,2.88,3]){
      const t=point(x,x===3?'upstream':'downstream');
      const h=k*(3-x);
      same(t.pressure_Pa,x<1?scale(m.closedPressure_Pa,Math.cos(k*x)):prod(m.mouth.flow_m3_s,[0,z*Math.sin(h)]));
      same(t.flow_m3_s,x<1?prod(m.closedPressure_Pa,[0,-Math.sin(k*x)/z]):scale(m.mouth.flow_m3_s,Math.cos(h)));
    }
    const l=point(1,'upstream'),r=point(1);
    same(sub(r.flow_m3_s,l.flow_m3_s),q.source.flow_m3_s);same(l.pressure_Pa,r.pressure_Pa);
  }
  const step=active(.15);
  const before=wave.solve(step);
  const mid=wave.sampleAt(before,1,.81,'upstream');
  same(mid.point_m,[.64,.17,0]);
  const split=structuredClone(step);
  split.geometry.segments.splice(1,0,span(.64,circle(.15),.17));
  const b=op.full(split,op.model(split),split.frequencies_Hz[1]);
  const expected=b.segments.find(s=>Math.abs(s.x-.81)<1e-12);
  same(mid.pressure_Pa,expected.p0,eps.atol.Pa);same(mid.flow_m3_s,expected.u0,eps.atol.m3_s);
  const l=wave.sampleAt(before,1,.64,'upstream'),r=wave.sampleAt(before,1,.64,'downstream');
  same(l.flow_m3_s,r.flow_m3_s);same(l.pressure_Pa,r.pressure_Pa);
  assert(abs(sub(l.velocity_m_s,r.velocity_m_s))>.01);
  assert.throws(()=>wave.sampleAt(before,0,.7),{code:'SAMPLE_SIDE'});
  assert.throws(()=>wave.sampleAt(before,0,0,'upstream'),{code:'OUTSIDE_PHYSICAL_LINE'});
  assert.throws(()=>wave.sampleAt(wave.solve({...q,profile:false}),0,1,'upstream'),{code:'PROFILE_DISABLED'});
  assert.throws(()=>wave.sampleAt(wave.solve(flow(0,undefined,[343/12])),0,1,'upstream'),{code:'NO_FINITE_RESPONSE'});
});
test('off-axis Rayleigh integral at the projected rim, including both sides and exact axial symmetry',()=>{
  let oldPeak=0,newPeak=0;
  for(const b of [0,.25,.70,.9,.98,.99,.999999,1,1.000001,1.01,1.10,1.20,1.40,2]){
    const q=active(0,[span(2.2,rect())]);
    q.frequencies_Hz=[41,175,413];
    q.listener.position_m=[b*Math.sqrt(q.driver.sd_m2/Math.PI),0,-1.12];
    const m=op.model(q);
    const exact=q.frequencies_Hz.map(f=>op.full(q,m,f).direct);
    function deviation(rule){
      q.listener.quadrature=rule;
      const r=wave.solve(q);
      assert.equal(r.source.quadrature,rule);
      const p=r.rows.map(x=>x.response.field.front_Pa);
      return Math.max(...p.map((x,i)=>abs(sub(x,exact[i]))/abs(exact[i])));
    }
    const before=deviation('v29-gl6'),after=deviation('edge-refined-gl6');
    oldPeak=Math.max(oldPeak,before);newPeak=Math.max(newPeak,after);
  }
  assert(oldPeak>1e-5&&newPeak<1e-9,JSON.stringify({oldPeak,newPeak}));
  console.log('Off-axis maximum relative pressure error on 42 synthetic points',JSON.stringify({oldPeak,newPeak}));
});
test('unknown, impossible, ambiguous or multiple inputs do not fall through to another model',()=>{
  for(const {input,reason,path} of blocked())assert.throws(()=>wave.solve(input),{code:reason,path});
  for(const [code,change] of [
    ['UNKNOWN_FIELD',q=>q.geometry.length_m=10],['UNKNOWN_FIELD',q=>q.end.extension_m=.05],
    ['INVALID_NUMBER',q=>q.geometry.segments[0].section.width_m=0],
    ['INVALID_NUMBER',q=>q.geometry.segments[0].end_m=[0,0,0]],
    ['BACKTRACK',q=>q.geometry.segments[1].end_m=[.1,0,0]],
    ['INVALID_NUMBER',q=>q.geometry.tap_m=40],['TAP_AT_TERMINUS',q=>q.geometry.tap_m=2.08],
    ['GRID_ORDER',q=>q.frequencies_Hz=[100,55]],['GRID_ORDER',q=>q.frequencies_Hz=[10,10]],
    ['DATA_ONLY',q=>q.source.voltage_Vrms=Infinity],['INVALID_NUMBER',q=>q.source.rs_ohm=-1],
    ['MASS_REFERENCE',q=>q.driver.massConvention='arbitrary'],['NONPOSITIVE_MOVING_MASS',q=>q.driver.vas_m3=30],
    ['COIL_MODEL',q=>q.driver.blocked_RL=[{r_ohm:1,l_H:.01}]],
    ['QUADRATURE',q=>q.listener.quadrature='fast'],['DIRECTION',q=>q.driver.normal=[.5,0,0]],['INVALID_NUMBER',q=>q.loss.alpha100_Np_m=-.1],
    ['POLARITY',q=>q.driver.polarity=0],['ON_APERTURE',q=>q.listener.position_m=q.driver.centre_m],
    ['INVALID_NUMBER',q=>q.source.voltage_Vrms=null],['MISSING_FIELD',q=>delete q.driver.sd_m2],
    ['EXCESS_ATTENUATION',q=>{q.loss.alpha100_Np_m=9;q.frequencies_Hz=[15000]}],
    ['DATA_ONLY',q=>Object.defineProperty(q,'hook',{enumerable:true,get(){throw Error('unexpected read')}})]
  ]){
    const input=active();change(input);assert.throws(()=>wave.solve(input),{code});
  }
  assert.throws(()=>wave.solve({...flow(),driver:active().driver}),{code:'TOPOLOGY'});
  assert.throws(()=>wave.solve({...flow(),source:{kind:'flow',flow_m3_s:zero}}),{code:'ZERO_REFERENCE_FLOW'});
});
