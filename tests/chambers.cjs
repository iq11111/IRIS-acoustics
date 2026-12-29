// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../src/core/chambers.cjs');
const plan=require('../src/core/chamber-plan.cjs');
const graph=require('../src/core/chamber-circuit.cjs');
const math=require('../src/core/transducer.cjs');
const net=require('../src/core/network.cjs');
const {make}=require('./chamber-fixtures.cjs');
const oracle=require('./chamber-oracle.cjs');
const {comparison:eps,fixture:f}=require('./chamber-acceptance.json');
const topologies=['bp4','bp6-parallel','bp6-series','iso-sealed'];
const norm=a=>Array.isArray(a)?Math.hypot(...a):Math.abs(a);
const difference=(a,b)=>Array.isArray(a)?a.map((x,i)=>x-b[i]):a-b;
const times=(v,r)=>v.map(x=>r*x);
function near(a,b,key='m',limit=null){
  const [x,y]=eps.units[key];
  const delta=norm(difference(a,b)),tol=limit??(x+y*Math.max(norm(a),norm(b)));
  assert(delta<=tol,String(a)+' vs '+String(b)+' '+key+': '+delta+' > '+tol);
}
function controlled(s,label=s.topology,stats){
  const save=JSON.stringify(s);
  const r=api.solve(s);
  assert.equal(JSON.stringify(s),save);
  oracle.check(label,s,r,stats);
  assert.equal(JSON.stringify(api.solve(JSON.parse(save))),JSON.stringify(r));
  return r;
}
function swap(a){[a.from,a.to]=[a.to,a.from]}
function passive(){
  return {air:{rho_kg_m3:f.rho_kg_m3,c_m_s:f.c_m_s},
    chambers:f.V_m3.map((v,i)=>({id:'v'+i,net_m3:v})),
    links:[{from:'v0',to:'v1'},{from:'v1',to:'outside'}].map((d,i)=>{
      const {length_m,area_m2}=i?f.out:f.inside;return {...d,length_m,area_m2};
    })};
}
test('two cavities: passive eigenproblem, blocked outlet, endpoint reversal and changed bridge',()=>{
  const m=passive(),a=graph.modes(m);
  assert.equal(a.staticMode,false);
  assert.deepEqual(a.mass_kg_m4,[f.inside.mass_kg_m4,f.out.mass_kg_m4]);
  const [c,d]=a.compliance_m3_Pa;
  function roots(r,t,branched){
    for(const [i,x] of r.modes_Hz.entries()){
      near(x,t[i],'Hz',eps.acoustic_modes_Hz);
      near(r.compliance_m3_Pa[i],f.compliance_m3_Pa[i],'m3_Pa');
      const w2=(2*Math.PI*x)**2,k=1/f.inside.mass_kg_m4,h=branched?1/f.out.mass_kg_m4:0;
      near((k-w2*c)*(k+h-w2*d)-k*k,0,'Hz',1e-17);
    }
  }
  roots(a,f.open_Hz,true);
  const opposite=structuredClone(m);
  opposite.links.forEach(swap);opposite.links.reverse();opposite.chambers.reverse();
  near(graph.modes(opposite).modes_Hz,a.modes_Hz,'Hz',eps.acoustic_modes_Hz);
  const longer=structuredClone(m);
  longer.links[0].length_m*=2;
  assert(graph.modes(longer).modes_Hz.every((v,i)=>v<a.modes_Hz[i]));
  m.links.pop();
  const plugged=graph.modes(m);assert.equal(plugged.staticMode,true);
  roots(plugged,f.closed_Hz,false);
  console.log('eigenfrequencies (Hz)',a.modes_Hz,plugged.modes_Hz);
  m.links[0].to='outside';assert.throws(()=>graph.modes(m),{code:'DISCONNECTED_CHAMBERS'});
  m.links[0].to='v0';assert.throws(()=>graph.modes(m),{code:'BAD_ENDPOINT'});
});
test('four circuits, independent unreduced V, I, v, U, p and energy, arbitrary phase / RL / filters',()=>{
  const stats=oracle.counters();
  for(const k of topologies){
    const s=make(k);
    const a=controlled(s,k+'-bare',stats);
    assert.equal(a.rows[1].frequency_Hz,13.051347);
    assert.equal(a.rows[0].radiation.length,k==='bp6-parallel'?2:1);
    assert.equal(a.rows[0].radiation.some(x=>x.id==='bridge'||x.id==='h1'),false);
    Object.assign(s.source,{phase_rad:-.78,rs_ohm:.31,hp_Hz:24.5,lp_Hz:95});
    s.listener.angle_rad=.94;s.chambers[0].gamma=1.08;
    Object.assign(s.driver,{le_H:0,blocked_RL:[{r_ohm:4.3,l_H:.0006},{r_ohm:8.1,l_H:.00021}]});
    const b=controlled(s,k+'-complex',stats);
    assert(b.rows.every(x=>x.energy.blocked_W>0&&x.energy.sourceLoss_W>0));
    assert(b.rows.some(x=>Math.abs(x.terminalActive_W-x.energy.coilRe_W)>.005));
  }
  console.log('unreduced',JSON.stringify(stats));
});
test('bp6-series: ledger, internal reference flip, no internal radiator or double deduction',()=>{
  const q=make('bp6-series'),a=api.solve(q);
  const [out,bridge]=a.volume.routes,[r,b]=a.volume.cells;
  for(const u of [out,bridge]){
    for(const key of ['air_m3','solid_m3'])near(u.occupancy.reduce((z,v)=>z+v[key],0)+
      u[key==='air_m3'?'throughPanelAir_m3':'throughPanelSolid_m3'],u[key],'m3');
  }
  near(a.volume.internalGross_m3,a.volume.net_m3+a.volume.dividerEnvelope_m3+
    a.volume.displacedByDucts_m3+r.diaphragm_m3+b.diaphragm_m3,'m3');
  assert.equal(r.isolated_Hz,null);
  assert.equal(a.rows[1].radiation[0].id,'fp');
  assert.deepEqual(a.incidence.links[1].incidence,[1,-1]);
  swap(q.ducts[1]);
  const reverse=controlled(q);
  swap(q.ducts[0]);q.ducts.reverse();
  const swapped=controlled(q);
  for(const [i,row] of a.rows.entries()){
    const other=reverse.rows[i];
    near(other.ducts[1].flow_m3_s,times(row.ducts[1].flow_m3_s,-1),'m3_s');
    near(other.ducts[1].pressureDrop_Pa,times(row.ducts[1].pressureDrop_Pa,-1),'Pa');
    for(const o of [other,swapped.rows[i]]){
      near(o.impedance_ohm,row.impedance_ohm,'ohm');
      near(o.pressure_Pa,row.pressure_Pa,'Pa');
      near(o.pressure_Pa,o.radiation[0].pressure_Pa,'Pa');
    }
  }
  q.ducts[0].geometry.rear_m+=.018234;
  const shifted=controlled(q);
  assert(shifted.volume.cells[0].net_m3<r.net_m3);
  near(shifted.volume.cells[1].net_m3,b.net_m3,'m3');
  assert(norm(difference(shifted.rows[7].impedance_ohm,a.rows[7].impedance_ohm))>.001);
});
test('removal is explicit. Parallel outlets add as phasors including differential path',()=>{
  const s=make('bp6-parallel');
  s.listener.angle_rad=1.3;
  const a=controlled(s);
  for(const r of a.rows){
    const [x,y]=r.radiation.map(o=>o.pressure_Pa);
    near(r.pressure_Pa,[x[0]+y[0],x[1]+y[1]],'Pa');
  }
  assert(a.rows.some(r=>r.radiation.reduce((n,x)=>n+norm(x.pressure_Pa),0)>r.pressureRms_Pa*2));
  s.ducts.pop();
  assert.equal(api.diagnose(s).code,'CARDINALITY');
  s.topology='bp4';
  const b=controlled(s);
  const ref=make();
  ref.listener.angle_rad=1.3;
  assert.deepEqual(b,api.solve(ref));
  assert.equal(b.rows[3].radiation.length,1);
  assert(b.volume.cells[0].net_m3>a.volume.cells[0].net_m3);
});
test('RMS, linear scaling, silent stimulus, polarity, phase and explicit frequency screens',()=>{
  const s=make('bp6-series');
  s.frequencies_Hz.push(475.21131);
  const a=api.solve(s);
  assert.equal(a.rows.at(-1).withinCompactLimit,false);
  assert(a.diagnostics.some(x=>x.code==='EXTRAPOLATION'));
  s.source.voltage_Vrms*=2;
  const b=api.solve(s);
  s.heads[0].polarity=-1;
  const c=api.solve(s);
  s.source.voltage_Vrms=0;
  const d=controlled(s);
  a.rows.forEach((x,i)=>{
    const y=b.rows[i],t=c.rows[i],m=d.rows[i];
    near(y.spl_dB-x.spl_dB,20*Math.log10(2),'dB');
    near(y.current_A,times(x.current_A,2),'A');
    near(y.pressure_Pa,times(x.pressure_Pa,2),'Pa');
    near(t.pressure_Pa,times(y.pressure_Pa,-1),'Pa');
    near(y.sourceActive_W,x.sourceActive_W*4,'W');
    for(const r of [y,t,m])near(r.impedance_ohm,x.impedance_ohm,'ohm');
    assert.equal(m.spl_dB,null);assert.equal(m.pressurePhase_rad,null);
    near(m.heads[0].displacementPeak_m,0,'m');
    near(m.relative_dB,x.relative_dB,'dB');
  });
  s.frequencies_Hz=[37.51311];
  const sparse=api.solve(s);
  assert.equal(sparse.passband,null);assert.equal(sparse.rows[0].delay_s,null);
  assert(sparse.diagnostics.some(x=>x.code==='INCOMPLETE_BAND'));
});
test('finite isobaric link, every real orientation & wiring, rigid symmetric limit against sealed',()=>{
  const sealed=require('../src/core/sealed.cjs');
  const reference=structuredClone(require('../examples/sealed.json'));
  Object.assign(reference.geometry,{outer_m:[.436,.416,.286],driver_m3:0,x_m:.218,y_m:.208});
  let maxRelative=0,finiteChange=0;
  for(const wiring of ['parallel','series']){
    let previous;
    for(const orientation of ['face','back','tandem']){
      const q=make('iso-sealed',orientation,wiring);
      q.source.rs_ohm=.17;
      Object.assign(q.chambers[0],{ql:null,qa:null});
      const a=controlled(q);
      const signs=orientation==='face'?[1,-1]:orientation==='back'?[-1,1]:[1,1];
      assert.deepEqual(a.rows[2].heads.map(y=>y.polarity),signs);
      assert(a.rows.every(row=>row.radiation.length===1&&row.radiation[0].id==='h2'));
      for(const [i,t] of a.rows.entries()){
        if(previous){
          near(t.pressure_Pa,previous[i].pressure_Pa,'Pa');near(t.impedance_ohm,previous[i].impedance_ohm,'ohm');
        }
        const [rear,front]=t.heads.map((z,k)=>times(z.coneFlow_m3_s,signs[k]));
        near(front,t.radiation[0].flowOut_m3_s,'m3_s');
        near(difference(rear,front),t.chambers[1].volumeFlow_m3_s,'m3_s');
      }
      previous=a.rows;
      const d=q.driver;
      // Only a limiting check: link compliance tends to 0. With identical
      // velocities the two mechanical impedances add; Sd radiates once.
      const factor=wiring==='series'?2:.5;
      reference.driver={...d,vas_m3:d.vas_m3/2,re_ohm:d.re_ohm*factor,le_H:d.le_H*factor};
      reference.frequencies_Hz=q.frequencies_Hz;
      reference.source.voltage_Vrms=q.source.voltage_Vrms;
      reference.source.rs_ohm=q.source.rs_ohm;
      const limit=sealed.solve(reference);
      near(limit.volume.net_m3,q.geometry.rearNet_m3,'m3');
      q.geometry.linkNet_m3=1e-10;
      const rigid=api.solve(q);
      for(const [j,r] of rigid.rows.entries()){
        const control=limit.rows[j];
        for(const [u,v] of [[r.impedance_ohm,control.impedance_ohm],[r.current_A,control.current_A],
          [r.radiation[0].flowOut_m3_s,times(control.velocity_m_s,d.sd_m2)],
          ...r.heads.map((h,i)=>[times(h.velocity_m_s,signs[i]),control.velocity_m_s])]){
          const err=norm(difference(u,v))/norm(v);
          assert(err<=eps.isoLimitRelative,'link limit '+err);
          maxRelative=Math.max(maxRelative,err);
        }
        finiteChange=Math.max(finiteChange,norm(difference(a.rows[j].impedance_ohm,r.impedance_ohm)));
      }
    }
  }
  assert(finiteChange>.001);
  console.log('isobaric: max limit relative, finite-link change (ohm)',maxRelative,finiteChange);
});
test('3B / 3C reduction: one motor on a single cell with a lossless rectangular vent',()=>{
  const q=require('./duct-fixtures.cjs').fixture('free');
  const old=require('../src/core/ema.cjs').solve(q);
  const d=q.models[0].ts,{rho_kg_m3:rho,c_m_s:c}=q.air;
  const mechanics=math.motor(d.fs_Hz,d.vas_m3,d.qms,d.qes,d.re_ohm,rho,c,d.sd_m2);
  const m=old.duct.nominalMass_kg_m4,C=old.volume.net_m3/(rho*c*c);
  const g=graph.compile({driver:d,mechanics,source:q.source,connection:'single',
    cells:[{id:'rear',load:net.chamber(C,null,0,0)}],
    links:[{from:'rear',to:'outside',id:'neck',load:net.series([{kind:'mass',kg_m4:m}])}],
    heads:[{positive:'outside',negative:'rear',id:'motor',polarity:1}]});
  for(const p of old.rows){
    const r=g.at(p.frequency_Hz),K=q.source.voltage_Vrms;
    near(r.impedance,p.impedance_ohm,'ohm');
    near(times(r.v[0],K),p.velocity_m_s,'m_s');
    near(times(r.current,K),p.current_A,'A');
    near(times(r.p[0],K),p.rearPressure_Pa,'Pa');
    near(times(r.linkFlow[0],K),p.portFlow_m3_s,'m3_s');
  }
});
test('passive diaphragm impedance / Sd² and pressure work, no hidden PR product',()=>{
  const w=2*Math.PI*47,sd=.031;
  const p={mass_kg:.081,sd_m2:sd,compliance_m_N:.0004,resistance_Ns_m:1.7};
  const m=graph.membrane(p);
  const z=m.impedance(w);
  near(z,[1.7/sd**2,(w*.081-1/(w*.0004))/sd**2],'Pa_s_m3');
  const q=make('bp6-series');
  const {cells,links,mechanics}=plan.compile(q);
  links[1].load=m;
  const a=graph.compile({...q,cells,links,mechanics}).at(47);
  const drive=difference(a.p[0],a.p[1]),u=a.linkFlow[1];
  near(drive,math.mul(z,u),'Pa');
  near(graph.power(drive,u)[0],p.resistance_Ns_m*(norm(u)/sd)**2,'W');
  assert.throws(()=>graph.membrane({...p,sd_m2:0}));
  q.topology='passive';assert.equal(api.diagnose(q).code,'TOPOLOGY');
});
test('occupancy, endpoint and type guards, no topology downgrade or execution',()=>{
  const cases=[
    ['SCHEMA',s=>s.schema='iris.chambers.si/2'],
    ['TOPOLOGY',s=>s.topology='bp6'],
    ['CARDINALITY',s=>s.topology='bp6-parallel'],
    ['TOPOLOGY',s=>s.geometry.kind='wedge'],
    ['TOPOLOGY',s=>s.driver.count=2],
    ['TOPOLOGY',s=>s.ducts[0].geometry.kind='slot'],
    ['TOPOLOGY',s=>s.heads[0].negative='outside'],
    ['DUPLICATE_ID',s=>s.heads[0].id='rear'],
    ['DUPLICATE_ID',s=>s.ducts[0].id='h1'],
    ['DUPLICATE_ID',s=>s.ducts[1].id='fp','bp6-series'],
    ['BAD_ENDPOINT',s=>s.ducts[0].to='front'],
    ['BAD_ENDPOINT',s=>s.ducts[0].to='absent'],
    ['DUCT_TOPOLOGY',s=>s.ducts[0].from='rear'],
    ['DUCT_TOPOLOGY',s=>s.topology='bp6-parallel','bp6-series'],
    ['DUCT_TOPOLOGY',s=>s.topology='bp6-series','bp6-parallel'],
    ['POLARITY',s=>s.heads[0].polarity=0],
    ['GRID',s=>s.frequencies_Hz[1]=s.frequencies_Hz[0]],
    ['GRID',s=>s.frequencies_Hz=[]],['GRID',s=>s.frequencies_Hz=[-1]],
    ['DATA_ONLY',s=>s.driver.re_ohm=Infinity],
    ['COIL_MODEL',s=>s.driver.blocked_RL=[{l_H:.002,r_ohm:4}]],
    ['CHAMBER_VOLUME_OR_DEPTH',s=>s.geometry.frontObjects_m3=.9],
    ['CHAMBER_VOLUME_OR_DEPTH',s=>s.geometry.rearWidth_m=.1],
    ['PARTITION_MOUNT',s=>s.geometry.frame_m=.61],
    ['IMPOSSIBLE_POCKET',s=>s.geometry.frontDriver_m3=-.5],
    ['MOUTH_OR_MOTOR_OVERLAP',s=>s.ducts[0].geometry.bore_m=.16],
    ['MOUTH_OR_MOTOR_OVERLAP',s=>s.ducts[0].geometry.length_m=.015],
    ['PORT_END_INTERSECTION',s=>s.ducts[0].geometry.length_m=.356],
    ['DIVIDER_OVERLAP',s=>Object.assign(s.ducts[1].geometry,{y_m:.25,z_m:.25}),'bp6-series'],
    ['BRIDGE_OUTSIDE',s=>s.ducts[1].geometry.y_m=.01,'bp6-series'],
    ['DUCT_INTERSECTION',s=>Object.assign(s.ducts[1].geometry,{y_m:.24,z_m:.067,front_m:.112}),'bp6-series'],
    ['PAIR_POLARITY',s=>s.heads[1].polarity=1,'iso-sealed'],
    ['PAIR_ORIENTATION',s=>s.geometry.layout='unknown','iso-sealed'],
    ['PAIR_NOT_SEALED',s=>s.chambers[1].ql=4,'iso-sealed'],
    ['WIRING',s=>s.connection='single','iso-sealed'],
    ['INCONSISTENT_SPAN',s=>s.geometry.linkMax_m=.01,'iso-sealed'],
    [null,s=>s.driver.fs_Hz=0],[null,s=>s.driver.sd_m2=-.1],
    [null,s=>s.source.voltage_Vrms=-2],[null,s=>s.source.rs_ohm=-1],
    [null,s=>s.ducts[0].loss.q=0],[null,s=>s.ducts[1].loss.resistance_Pa_s_m3=-.1,'bp6-series'],
    [null,s=>s.geometry.extra=true],[null,s=>s.chambers[0].ql=0],[null,s=>delete s.geometry.rearWidth_m],
    [null,s=>s.geometry.linkNet_m3=0,'iso-sealed'],[null,s=>s.air.c_m_s=1e308],
    [null,s=>s.chambers[0].gamma=1.5],[null,s=>s.geometry.outer_m[0]=-1],
    [null,s=>s.ducts[1].loss={kind:'fixed-Q',q:50},'bp6-series']
  ];
  for(const [i,[expected,edit,k='bp4']] of cases.entries()){
    const q=make(k);edit(q);
    const d=api.diagnose(q);
    assert(!d.ok&&d.path&&d.code,'expected diagnostic at case '+i);
    if(expected)assert.equal(d.code,expected,'case '+i+' '+JSON.stringify(d));
    assert.throws(()=>api.solve(q),{code:d.code,path:d.path});
  }
  let touched=false;
  const s=make();Object.defineProperty(s.air,'c_m_s',{get:()=>{touched=true;return 300}});
  assert.equal(api.diagnose(s).code,'DATA_ONLY');assert.equal(touched,false);
  const a=make(),r=api.solve(a);r.network.geometry.outer_m[0]=0;assert.equal(a.geometry.outer_m[0],.49);
  const gap=make();
  gap.ducts[0].geometry.length_m=.346;
  const v=api.solve(gap);
  assert(v.applicability.restrictedEnd);
  assert(v.diagnostics.some(d=>d.code==='RESTRICTED_END_FIXED_TERMINATION'));
  console.log('negative cases',cases.length+1);
});
test('known aperture, explicit unknown and projected contour keep their own geometry',()=>{
  const s=make();
  const regular=api.solve(s);
  s.geometry.cut_m=null;
  const unknown=api.solve(s);
  assert.equal(unknown.network.geometry.cut_m,null);
  assert(unknown.diagnostics.some(v=>v.code==='UNKNOWN_CUTOUT'));
  assert.deepEqual(unknown.rows,regular.rows);
  delete s.geometry.cut_m;
  assert.equal(api.diagnose(s).code,'MISSING_FIELD');
  delete s.geometry.frame_m;
  s.geometry.contour={height_m:.215,depth_m:.337,cutArea_m2:.04};
  const ellipse=api.solve(s);
  assert.deepEqual(regular.rows,ellipse.rows);
  s.geometry.contour.height_m=.337;
  assert.equal(api.diagnose(s).code,'PARTITION_MOUNT');
  s.geometry.contour.cutArea_m2=.8;
  assert.equal(api.diagnose(s).code,'IMPOSSIBLE_CUT');
  const q=make('bp6-series');
  q.geometry.cut_m=null;
  assert.equal(api.diagnose(q).code,'BRIDGE_REQUIRES_CUT');
  delete q.geometry.frame_m;delete q.geometry.cut_m;
  q.geometry.contour=ellipse.network.geometry.contour;
  assert.equal(api.diagnose(q).code,'BRIDGE_REQUIRES_ROUND_FRAME');
});
test('symmetric BP6: exact pressure null despite floating-point residue, off-axis radiation is retained',()=>{
  const q=make('bp6-parallel');
  Object.assign(q.geometry,{outer_m:[.60,.38,.4],rearWidth_m:.273,frontDepth_m:.111,
    rearDepth_m:.111,frontDriver_m3:.00145,rearDriver_m3:.00145});
  q.ducts[1].geometry={...q.ducts[0].geometry};
  for(const loss of [true,false]){
    if(!loss){
      q.ducts.forEach(t=>t.loss.q=1000);
      q.chambers.forEach(c=>{c.ql=null;c.qa=null});
    }
    const r=api.solve(q);
    assert.equal(r.passband,null);
    assert(r.diagnostics.some(d=>d.code==='SYMMETRIC_OUTPUT_NULL'));
    for(const x of r.rows){
      assert.equal(x.spl_dB,null);assert.equal(x.relative_dB,null);
      assert.equal(x.transferPhase_rad,null);assert.equal(x.pressurePhase_rad,null);
      assert.equal(x.delay_s,null);assert.equal(x.pressureRms_Pa,0);
      assert(x.terminalActive_W>0&&x.radiation.length===2);
      const [a,b]=x.radiation;
      assert(norm(a.pressure_Pa)>0);
      near(a.pressure_Pa,times(b.pressure_Pa,-1),'Pa');
      near(a.flowOut_m3_s,times(b.flowOut_m3_s,-1),'m3_s');
    }
  }
  q.listener.angle_rad=.76;
  const r=api.solve(q);
  assert(r.rows.every(x=>x.pressureRms_Pa>0));
  assert(!r.diagnostics.some(x=>x.code==='SYMMETRIC_OUTPUT_NULL'));
  q.listener.angle_rad=0;
  q.ducts[0].geometry.length_m+=1e-9;
  assert(api.solve(q).rows.every(x=>x.pressureRms_Pa>0));
});
test('3C elbows, wall losses, restricted slit and steps via a trusted frequency-dependent branch (component only)',()=>{
  for(const kind of ['elbow','slit','B','C']){
    const q=require('./duct-fixtures.cjs').fixture(kind);
    const old=require('../src/core/ema.cjs').solve(q),d=q.models[0].ts;
    const {rho_kg_m3:rho,c_m_s:c}=q.air;
    const mechanics=math.motor(d.fs_Hz,d.vas_m3,d.qms,d.qes,d.re_ohm,rho,c,d.sd_m2);
    const [cell,leak,neck]=old.loads.chamber;
    // The prior result supplies the physical load Zduct at matching frequencies.
    // No conversion to a round bore or separate fit is performed here.
    const z=new Map(old.rows.map(x=>[2*Math.PI*x.frequency_Hz,x.portImpedance_Pa_s_m3]));
    const ckt=graph.compile({driver:d,mechanics,source:q.source,connection:'single',
      cells:[{id:'rear',load:net.chamber(cell.m3_Pa,null,leak.m3_Pa_s,cell.series_Pa_s_m3)}],
      links:[{from:'rear',to:'outside',id:'neck',load:{elements:neck.elements,impedance:w=>z.get(w)}}],
      heads:[{positive:'outside',negative:'rear',id:'h1',polarity:1}]});
    for(const p of old.rows){
      const r=ckt.at(p.frequency_Hz),K=q.source.voltage_Vrms;
      near(r.impedance,p.impedance_ohm,'ohm');near(times(r.v[0],K),p.velocity_m_s,'m_s');
      near(times(r.current,K),p.current_A,'A');near(times(r.p[0],K),p.rearPressure_Pa,'Pa');
      near(times(r.linkFlow[0],K),p.portFlow_m3_s,'m3_s');
    }
  }
});
test('legacy adapter rejects undeclared acoustic connections even without the UI',()=>{
  const adapter=require('../src/core/chamber-project.cjs');
  const b={order:6,rear:280,df:74,dr:62,lf:159,lr:231,qf:9,qr:9,pf:32,pr:32,end:.732,extra:0};
  assert.equal(adapter.legacyTopology(b),'bp6-parallel');
  assert.equal(adapter.legacyTopology({...b,order:4}),'bp4');
  for(const extra of [{topology:'bp6-series'},{ducts:[]},{coupled:true},{extraLink:{}}]){
    assert.equal(adapter.legacyTopology({...b,...extra}),null);
    assert.throws(()=>adapter.parts({bp22:{...b,...extra}},{}),{code:'TOPOLOGY'});
  }
});
