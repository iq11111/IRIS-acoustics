// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const core=require('../src/core/ema.cjs'),load=require('../src/core/duct-load.cjs');
const api=require('../src/modules/box-ema.cjs').setup(),geo=require('../src/geometry/rect-duct.cjs');
const project=require('../src/core/duct-project.cjs');
const {fixture,section,specified,smoke}=require('./duct-fixtures.cjs');
const oracle=require('./duct-oracle.cjs'),acceptance=require('./duct-acceptance.json');
const port=g=>g.ducts[0].port;
function near(a,b,eps=1e-10){
  assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=eps,Math.abs(a-b)+' > '+eps+' ('+a+' vs '+b+')');
}
function complex(p,q,s=1){near(p[0],s*q[0]);near(p[1],s*q[1])}
function dimensions(box){
  return [box[3]-box[0],box[4]-box[1],box[5]-box[2]];
}
const volume=b=>dimensions(b).reduce((a,x)=>a*x,1);
test('Unloaded chamber A/B/C. Preserve equal air volume, not an arithmetic mean area',()=>{
  const a=acceptance.reference;
  const roots=a.bore_m2.map((areas,i)=>{
    const sections=areas.map((s,j)=>section(.1,s/.1,a.sections_m[j]));
    const r=load.ideal(sections,a.volume_m3,a.rho_kg_m3,a.c_m_s);
    near(r.channel_m3,a.channel_m3,1e-14);
    near(r.mass_kg_m4,i===0?72:96,1e-11);
    near(r.fb_Hz,a.compact_Hz[i],acceptance.tolerances.roundedRoot_Hz);
    return r.fb_Hz;
  });
  near(roots[0],load.ideal([section(.1,.1,.6)],.05,1.2,343).fb_Hz);
  near(roots[1],roots[2]);assert(roots[0]-roots[1]>4);
  console.log('Lumped, Hz',roots);
});
test('Test-only plane wave reference, cavity first, exterior pressure release. No production routing',()=>{
  const a=acceptance.reference;
  const roots=a.bore_m2.map((areas,i)=>{
    const rho=a.rho_kg_m3,c=a.c_m_s,C=a.volume_m3/(rho*c*c);
    // T12/j and T22 from the ordered product of two transmission matrices.
    const [za,zb]=areas.map(A=>rho*c/A);
    function residual(f){
      const w=2*Math.PI*f,[x,y]=a.sections_m.map(L=>L*w/c);
      const j12=za*Math.sin(x)*Math.cos(y)+zb*Math.sin(y)*Math.cos(x);
      const d=Math.cos(x)*Math.cos(y)-zb/za*Math.sin(x)*Math.sin(y);
      assert(d>0,'first continuous interval');
      return w*C*j12-d;
    }
    let lo=0,hi=42;assert(residual(lo)<0&&residual(hi)>0);
    for(let step=0;step<60;step++){
      const m=(lo+hi)/2;
      if(residual(m)<0)lo=m;else hi=m;
    }
    near(lo,a.distributedNotProduction_Hz[i],acceptance.tolerances.roundedRoot_Hz);
    return lo;
  });
  assert(roots[1]-roots[2]>.7);console.log('Distributed reference only, Hz',roots);
});
test('The registry and the CPU reference agree at complex pressure, per-head, flow and energy levels',()=>{
  const stats=oracle.counters();
  for(const {id,input} of smoke()){
    const bytes=JSON.stringify(input);
    const r=api.solve(input);
    assert.equal(bytes,JSON.stringify(input));assert.equal(JSON.stringify(r),JSON.stringify(core.solve(JSON.parse(bytes))));
    oracle.check(id,input,r,stats);
    assert.equal(r.applicability.validatedByMeasurement,false);
    assert(r.diagnostics.some(d=>d.code==='OUTSIDE_COMPACT_SCREEN'));
    assert(r.rows.some(s=>s.withinDuctLimit)&&r.rows.some(s=>!s.withinDuctLimit));
    r.network.ducts[0].port.sections[0].length_m=2;
    assert.equal(JSON.stringify(input),bytes);
  }
  assert.equal(stats.cases,6);console.log('4 unknowns vs 3C',JSON.stringify(stats));
});
test('Actual mouth, clearances, stock and air agree with disjoint hulls and paths',()=>{
  for(const mode of ['free','shelf','elbow','slit','A','B','C']){
    const q=fixture(mode),g=q.box.geometry,t=geo.measure(g,port(q));
    const hull=t.blocks_m.reduce((v,a)=>v+volume(a),0);
    near(hull,t.displacement_m3,1e-14);near(hull,t.airInside_m3+t.solid_m3,1e-14);
    near(t.air_m3-t.area_m2*g.wall_m,t.airInside_m3,1e-14);
    const L=t.path_m.slice(1).reduce((v,a,i)=>v+Math.hypot(...a.map((p,j)=>p-t.path_m[i][j])),0);
    near(L,t.length_m,1e-12);
    if(t.stock==='panels'){
      let sum=0;
      for(const [i,b] of t.boards.entries()){
        const board=b.width_m*b.length_m*g.wall_m;
        near(volume(b.box_m),board,1e-14);sum+=board;
        for(const other of t.boards.slice(0,i)){
          const overlap=[0,1,2].map(j=>Math.min(other.box_m[j+3],b.box_m[j+3])-Math.max(other.box_m[j],b.box_m[j]));
          assert(Math.min(...overlap)<1e-11,'stock overlap');
        }
      }
      near(sum,t.solid_m3,1e-14);
    }else{
      assert.equal(t.stock,'solid-stepped-bore');assert.deepEqual(t.boards,[]);
    }
  }
});
test('Two sections, unequal end masses and wall loss depend on actual areas and perimeters',()=>{
  const q=fixture('B',2,2),p=port(q);
  p.end=specified();const first=core.solve(q);
  p.sections.reverse();const second=core.solve(q);
  near(first.alignment.fb_Hz,second.alignment.fb_Hz);
  near(first.volume.net_m3,second.volume.net_m3,1e-14);
  near(first.duct.airInside_m3-second.duct.airInside_m3,(.015-.005)*q.box.geometry.wall_m,1e-14);
  near(second.duct.solid_m3-first.duct.solid_m3,(.015-.005)*q.box.geometry.wall_m,1e-14);
  const mass=first.duct.baseMass_kg_m4;
  near(mass,q.air.rho_kg_m3*(.3/.005+.3/.015));
  near(second.duct.baseMass_kg_m4,mass);
  const fixed=first.rows[4].sectionVelocityPeak_m_s;
  near(fixed[0],3*fixed[1]);
  const area1=port(q).sections[0].width_m*port(q).sections[0].height_m;
  p.end=specified(.011,.023);
  const withEnd=core.solve(q);
  near(withEnd.duct.baseMass_kg_m4-mass,q.air.rho_kg_m3*(.011/area1+.023/.005));
  near(withEnd.volume.net_m3,second.volume.net_m3-q.box.geometry.brace_m3,1e-14);
  assert(withEnd.alignment.fb_Hz<second.alignment.fb_Hz);
  assert(withEnd.diagnostics.some(d=>d.code==='NO_STEP_EVANESCENT_OR_SEPARATION_TERMS'));
});
test('Same physical port under a mirror, including projected radiation and cut coordinates',()=>{
  for(const [face,mirror,edge] of [['right','left','bottom'],['top','bottom','back']]){
    const a=fixture('rotate',1,1,face,edge),b=fixture('rotate',1,1,mirror,edge);
    if(face==='right')b.listener.angle_rad*=-1;
    const r=core.solve(a),s=core.solve(b);
    near(r.alignment.fb_Hz,s.alignment.fb_Hz);
    const j=face==='right'?0:1;
    r.duct.path_m.forEach((pt,i)=>near(pt[j]+s.duct.path_m[i][j],a.box.geometry.outer_m[j]));
    for(const [i,row] of r.rows.entries()){
      complex(row.pressure_Pa,s.rows[i].pressure_Pa);complex(row.impedance_ohm,s.rows[i].impedance_ohm);
      complex(row.portFlow_m3_s,s.rows[i].portFlow_m3_s);
    }
  }
});
test('Restricted mouth uses a single series load. The free-flow aperture speed is distinct',()=>{
  const q=fixture('slit'),p=port(q);
  const r=core.solve(q),d=r.duct;
  assert(d.restricted&&!d.blocked);
  near(d.clearance_m,.009);near(d.equalArea_m,.043);
  for(const row of r.rows){
    near(row.gapVelocityPeak_m_s/row.portVelocityPeak_m_s,43/9);
    near(row.portVelocityPeak_m_s,Math.SQRT2*row.portVelocityRms_m_s);
    assert(row.portResistance_Pa_s_m3>0);
    const [u,v]=row.portFlow_m3_s,[R,X]=row.portImpedance_Pa_s_m3;
    complex(row.rearPressure_Pa,[u*R-v*X,v*R+u*X]);
    assert(X>2*Math.PI*row.frequency_Hz*d.baseMass_kg_m4);
  }
  const copy=structuredClone(q);port(copy).wallFriction=false;
  const quiet=core.solve(copy);
  near(quiet.alignment.fb_Hz,r.alignment.fb_Hz);
  assert(quiet.portLoss.slit_Pa_s_m3>0);
  near(quiet.portLoss.wall_Pa_s_m3,0);
  p.sections[0].length_m-=.034;
  const at=core.solve(q);assert(!at.duct.restricted);near(at.duct.gapCorrection_m,0);
  p.sections[0].length_m+=.043;
  const closed=core.solve(q);
  assert.equal(closed.alignment.fb_Hz,null);assert(closed.alignment.fc_Hz>0);
  assert(closed.duct.blocked);assert.equal(closed.applicability.ductLimit_Hz,null);
  assert(closed.volume.duct_m3>0);
  for(const row of closed.rows){
    complex(row.portFlow_m3_s,[0,0]);assert.equal(row.portPressurePhase_rad,null);
    assert.equal(row.gapVelocityPeak_m_s,0);near(row.energy.shunt_W,0);
  }
  port(copy).closure='plugged';
  const occluded=core.solve(copy);
  near(occluded.volume.net_m3,quiet.volume.net_m3);
  assert(occluded.duct.blocked&&occluded.diagnostics.some(d=>d.code==='PORT_PLUGGED'));
});
test('Phase, signed flow, silence and scaling are shared with the 3B solution',()=>{
  const q=fixture('elbow',4,2);
  const r=core.solve(q);
  q.source.voltage_Vrms*=2;
  const twice=core.solve(q);
  for(const [i,t] of r.rows.entries()){
    const x=twice.rows[i];
    complex(x.impedance_ohm,t.impedance_ohm);near(x.spl_dB-t.spl_dB,20*Math.log10(2));
    complex(x.portFlow_m3_s,t.portFlow_m3_s,2);complex(x.portPressure_Pa,t.portPressure_Pa,2);
    near(x.terminalActive_W,4*t.terminalActive_W);near(x.coilReLoss_W,4*t.coilReLoss_W);
  }
  q.heads.forEach(h=>h.polarity=-1);
  const reversed=core.solve(q);
  for(const [i,t] of twice.rows.entries()){
    complex(reversed.rows[i].portPressure_Pa,t.portPressure_Pa,-1);
    complex(reversed.rows[i].pressure_Pa,t.pressure_Pa,-1);
    complex(reversed.rows[i].impedance_ohm,t.impedance_ohm);
  }
  q.heads[1].polarity=q.heads[3].polarity=1;
  for(const t of core.solve(q).rows){
    complex(t.portPressure_Pa,[0,0]);near(t.energy.residual_W,0);assert(t.peakMax_m>0);
  }
  q.source.voltage_Vrms=0;
  for(const t of core.solve(q).rows){
    near(t.portVelocityPeak_m_s,0);assert.equal(t.spl_dB,null);
    assert.equal(t.portPressurePhase_rad,null);assert.equal(t.portFlowPhase_rad,null);
  }
});
test('Malformed, conflicting and unsupported records do not route to a different chamber',()=>{
  const cases=[
    ['free','SCHEMA',p=>p.schema='iris.rect-duct.si/2'],
    ['free','UNKNOWN_FIELD',p=>p.bore_m=.1],
    ['free','MISSING_FIELD',p=>delete p.closure],
    ['free','MISSING_FIELD',p=>delete p.sections[0].width_m],
    ['free','CLOSURE',p=>p.closure='maybe'],
    ['free','EXPECTED_BOOLEAN',p=>p.wallFriction=1],
    ['free','INVALID_NUMBER',p=>p.dynamicViscosity_Pa_s=0],
    ['free','INVALID_NUMBER',p=>p.sections[0].width_m=0],
    ['free','INVALID_NUMBER',p=>p.end.factor=-.1],
    ['free','INVALID_NUMBER',p=>p.sections[0].length_m='200 mm'],
    ['B','END_MODEL',p=>p.end.kind='flanged-circular'],
    ['B','SPECIFY_BOTH_ENDS',p=>p.end={kind:'v29-area',factor:.7}],
    ['C','STEPPED_GAP_UNVERIFIED',p=>p.sections[1].length_m=.36],
    ['free','CARDINALITY',p=>p.sections=[]],
    ['free','CARDINALITY',p=>p.sections=Array(65).fill(p.sections[0])],
    ['free','BAFFLE_CROSSING',p=>p.sections[0].length_m=.01],
    ['free','MOUNT_OUTSIDE',p=>p.x_m=.005],
    ['free','MOUNT',p=>p.face='floor'],
    ['free','MOUTH_OVERLAP',p=>{p.x_m=.155;p.y_m=.174}],
    ['free','DUCT_BASKET_COLLISION',p=>{p.x_m=.15;p.y_m=.342}],
    ['free','MISSING_VENT_BORE',p=>p.keepouts[0].ventBore_m=0],
    ['free','MOTOR_OUTSIDE',p=>p.keepouts[0].motor_m=.4],
    ['free','BASKET_OUTSIDE',p=>p.keepouts[0].depth_m=.67],
    ['free','KEEPOUT_COUNT',p=>p.keepouts.push({...p.keepouts[0]})],
    ['elbow','BAD_ELBOW_LEGS',p=>p.sections[0].length_m=.67],
    ['elbow','CONFLICTING_ANCHOR',p=>p.x_m=.313],
    ['elbow','ADJACENT_WALL_REQUIRED',p=>p.edge='back'],
    ['elbow','SLOT_NOT_FULL_SPAN',p=>p.sections[0].width_m=.2],
    ['elbow','UNSUPPORTED_STEPPED_WALL',p=>p.sections.push({...p.sections[0]})],
    ['elbow','DUCT_ROUTE',p=>p.edge=null],
    ['slit','INTERSECTS_WALL',p=>p.sections[0].length_m+=.0091],
    ['free','INTERSECTS_WALL',p=>p.sections[0].length_m=.67]
  ];
  for(const [mode,code,edit] of cases){
    const g=fixture(mode);
    edit(port(g));
    const status=core.diagnose(g);assert.equal(status.ok,false,code);
    assert.equal(status.code,code,code+' '+JSON.stringify(status));
    assert.throws(()=>core.solve(g),e=>e.code===code&&e.path===status.path);
  }
  console.log('Strict rejections',cases.length);
});
test('v29 topology selection, no shape/slot substitution and no stale dimensions',()=>{
  const q=structuredClone(require('../examples/legacy-3a.json').params);
  Object.assign(q,{w:672,h:536,d:512,slot:true,floor:true,bend:true,sh:36,pl:642,
    x:201,y:235,px:37,py:41,sw:91});
  assert(project.accepts(q));
  const g=project.fromProject(q,{grid:[20,30,40]}),r=api.solve(g);
  near(r.duct.mouth.width_m,.636);near(r.duct.mouth.x_m,.336);near(r.duct.mouth.y_m,.500);
  assert.deepEqual([q.px,q.py,q.sw],[37,41,91]);
  for(const props of [{shape29:{}},{rib:true},{fins18:[{}]},{bevelOuter:2},{bevelInner:2},{ports20:[{}]},
    {isobaric:'parallel'},{slot:false},{foam20:{left:{}}},{contour29:{}},{activePR25:true}]){
    const x={...q,...props};assert(!project.accepts(x));
    assert.throws(()=>project.fromProject(x),e=>e.code==='UNSUPPORTED_PROJECT');
  }
  for(const extra of [{sh:0},{pl:510},{portWall26:'bottom',portEdge29:'top'},
    {slot:true,bend:false,floor:false,portWall26:'top'},{portReach29:412}]){
    const x={...q,...extra};assert(project.accepts(x));
    assert.throws(()=>project.solveProject(x),e=>e instanceof RangeError);
  }
});
