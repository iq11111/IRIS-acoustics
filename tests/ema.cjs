// SPDX-License-Identifier: AGPL-3.0-only
// No runtime dependencies, HTML or browser state.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {input,matrix}=require('./ema-cases.cjs');
const {comparison:{SI:limits}}=require('./ema-acceptance.json');
const api=require('../src/core/ema.cjs');
const project=require('../src/core/ema-project.cjs');
const v3a=require('../src/core/vented.cjs');
const s2=require('../src/core/sealed.cjs');
const math=require('../src/core/transducer.cjs');
const nodal=require('../src/core/network.cjs');
const pi=Math.PI,tau=2*pi;
const abs=z=>Math.hypot(...z),scale=(z,k)=>z.map(x=>x*k);
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const sum=(xs,k)=>xs.reduce((a,b)=>add(a,b[k]),[0,0]);
const rotate=([x,y],p)=>[x*Math.cos(p)-y*Math.sin(p),x*Math.sin(p)+y*Math.cos(p)];
const active=([x,y],[a,b])=>x*a+y*b;
function near(k,a,b){
  const [x,r]=limits[k],pair=Array.isArray(a);
  const d=pair?abs(add(a,scale(b,-1))):k==='rad'?Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b))):Math.abs(a-b);
  const mag=pair?abs:Math.abs;
  assert.ok((pair||Number.isFinite(a)&&Number.isFinite(b))&&d<=x+r*Math.max(mag(a),mag(b)),k+' '+a+' vs '+b+' Δ '+d);
}
function roundTrip(g){
  const j=JSON.stringify(g);
  const r=api.solve(g);
  assert.equal(j,JSON.stringify(g));
  assert.equal(j,JSON.stringify(r.network));
  assert.notEqual(r.network.heads,g.heads);
  assert.equal(JSON.stringify(r),JSON.stringify(api.solve(JSON.parse(j))));
  assert.doesNotMatch(JSON.stringify(r),/NaN|Infinity/);
  return r;
}
function one(g){
  return {schema:g.ducts.length?v3a.schema:s2.schema,geometry:{...g.box.geometry,...g.heads[0].mount},
    driver:g.models[0].ts,losses:g.box.losses,air:g.air,
    source:Object.fromEntries(['voltage_Vrms','rs_ohm','hp_Hz','lp_Hz'].map(k=>[k,g.source[k]])),
    ...(g.ducts.length?{port:g.ducts[0].port}:{}),coupling:'none',listener:g.listener,frequencies_Hz:g.frequencies_Hz};
}
function rejected(fn,code){
  const g=JSON.parse(JSON.stringify(input(true,4,2)));
  fn(g);
  const d=api.diagnose(g);
  assert.equal(d.ok,false,'did not reject '+code);
  assert.ok(d.path);
  assert.equal(d.code,code,d.path);
  assert.throws(()=>api.solve(g),e=>e.name==='RangeError'&&e.code===code&&e.path===d.path);
}
test('Versioned SI input, strict records, no execution or inherited configuration',()=>{
  assert.equal(api.schema,'iris.ema.si/1');
  assert.equal(api.model,'ema.rect.shared/1');
  for(const x of [null,undefined,new Date(),[],1n,Symbol(),()=>0])assert.equal(api.diagnose(x).ok,false);
  assert.throws(()=>api.build(null,[{}],1),{code:'SCHEMA'});
  let called=0;
  rejected(g=>Object.defineProperty(g.box,'gear',{get(){called++;return 42},enumerable:true}),'DATA_ONLY');
  assert.equal(called,0);
  rejected(g=>{g.box.x=g.box},'DATA_DEPTH');
  rejected(g=>{g.source.voltage_Vrms=NaN},'DATA_ONLY');
  rejected(g=>{g.schema='iris.ema.si/2'},'SCHEMA');
  rejected(g=>{g.language='ru'},'UNKNOWN_FIELD');
  rejected(g=>{g.source.kind='current'},'SOURCE_TYPE');
  rejected(g=>{delete g.source.rs_ohm},'MISSING_FIELD');
  rejected(g=>{delete g.ducts[0].port},'MISSING_FIELD');
  rejected(g=>{g.source.phase_rad=360},'INVALID_NUMBER');
  rejected(g=>{g.radiation.frontLoad='also-radiation-mass'},'RADIATION_MODEL');
  rejected(g=>{g.models[0].ts.blocked_RL=[{r_ohm:1,l_H:.1}]},'COIL_MODEL');
  rejected(g=>{g.heads[1].polarity=0},'POLARITY');
  rejected(g=>{g.models[0].ts.count=4},'TOPOLOGY');
  rejected(g=>{g.box.losses.ql=-1},'INVALID_NUMBER');
  rejected(g=>{g.frequencies_Hz=[10,10]},'GRID');
  rejected(g=>{g.frequencies_Hz=Array.from({length:25001},(_,i)=>i+1)},'GRAPH_SAMPLE_LIMIT');
});
test('Open circuit, loop, short, missing and heterogeneous nodes, invalid incidence and wiring',()=>{
  rejected(g=>{g.nodes.push({...g.nodes[0]})},'DUPLICATE_ID');
  rejected(g=>{g.nodes[0].flow='m/s'},'PORT_UNITS');
  rejected(g=>{g.nodes[0].domain='custom'},'INVALID_ELEMENT');
  rejected(g=>{g.nodes.push(nodal.node('f','mechanical'))},'DISCONNECTED_NODE');
  rejected(g=>{g.source.negative='plus'},'SOURCE_SHORT');
  rejected(g=>{g.heads[0].negative='plus'},'SHORTED_BRANCH');
  rejected(g=>{g.heads[0].negative='gone'},'MISSING_NODE');
  rejected(g=>{g.heads[0].negative=g.heads[0].moving},'CROSS_DOMAIN');
  rejected(g=>{g.heads[1].moving=g.heads[0].moving},'NODE_ALREADY_BOUND');
  rejected(g=>{g.heads[0].rear=g.heads[0].front},'UNBOUND_REAR');
  rejected(g=>{g.heads[0].model='other'},'MISSING_MODEL');
  rejected(g=>{g.models.push({...g.models[0],id:'other'});g.heads[2].model='other'},'HETEROGENEOUS_UNVERIFIED');
  rejected(g=>{g.models.push({...g.models[0],id:'other'})},'UNUSED_MODEL');
  rejected(g=>{g.heads[3].positive='plus'},'OPEN_BRANCH');
  rejected(g=>{g.heads[1].positive='j3'},'OPEN_BRANCH');
  rejected(g=>{g.heads[0].negative='j3'},'OPEN_BRANCH');
  rejected(g=>{g.heads[2].negative='j1';g.heads[3].positive='j1'},'BRIDGE_UNSUPPORTED');
  rejected(g=>{g.heads[0].negative='minus';g.heads[1].positive='plus';g.heads[1].negative='j1';g.heads[2].positive='j1'},'UNBALANCED_STRINGS');
  rejected(g=>{
    g.heads[0].negative='minus';g.heads[1].positive='plus';
    g.heads[2].positive='j1';g.heads[3].negative='j1';
  },'FLOATING_LOOP');
  rejected(g=>{g.heads.length=0},'CARDINALITY');
  rejected(g=>{g.heads.push(...Array(7).fill(g.heads[0]))},'CARDINALITY');
  rejected(g=>{g.ducts.push(g.ducts[0])},'CARDINALITY');
  rejected(g=>{g.ducts[0].from='front0'},'UNBOUND_PORT');
  rejected(g=>{g.ducts[0].to='front1'},'NODE_ALREADY_BOUND');
});
test('Real volume and geometry, no shape or missing-load fallback',()=>{
  rejected(g=>{g.box.geometry.kind='wedge'},'LOAD_MISMATCH');
  rejected(g=>{g.ducts=[];g.nodes=g.nodes.filter(x=>x.id!=='mouth')},'LOAD_MISMATCH');
  rejected(g=>{g.ducts[0].port.kind='slot'},'TOPOLOGY');
  rejected(g=>{g.ducts[0].port.bore_m=0},'INVALID_NUMBER');
  rejected(g=>{g.ducts[0].port.length_m=9},'INTERSECTS_WALL');
  rejected(g=>{g.ducts[0].port.length_m=.005},'TOO_SHORT');
  rejected(g=>{g.ducts[0].port.x_m=0},'MOUNT_OUTSIDE');
  rejected(g=>Object.assign(g.ducts[0].port,g.heads[3].mount),'COINCIDENT_CENTRES');
  rejected(g=>{g.heads[3].mount=g.heads[0].mount},'COINCIDENT_CENTRES');
  rejected(g=>{g.heads[2].mount.x_m=12},'INVALID_NUMBER');
  rejected(g=>{g.box.geometry.driver_m3=.06},'NONPOSITIVE_AIR_VOLUME');
  const g=input(false,2,1);g.heads[1].mount.x_m=g.heads[0].mount.x_m+.001;
  g.heads[1].mount.y_m=g.heads[0].mount.y_m;
  assert.ok(api.solve(g).diagnostics.some(x=>x.code==='CHECK_EQUIVALENT_DISKS'));
});
test('Compatible transfer functions on the full 513-point grids for one head vs previous solvers',()=>{
  for(const opened of [false,true])for(const variant of ['aligned','lossy','walls','complex']){
    const g=input(opened,1,1,variant);
    const classic=opened?v3a:s2;
    g.frequencies_Hz=classic.grid513();
    const expected=classic.solve(one(g)),actual=api.solve(g);
    assert.deepEqual(actual.volume,expected.volume);
    assert.deepEqual(actual.alignment,expected.alignment);
    assert.equal(actual.rows.length,513);
    for(const [i,r] of actual.rows.entries()){
      const z=expected.rows[i];
      for(const field of ['impedance_ohm','current_A','pressure_Pa','pressurePerVolt_Pa_V','displacement_m','relative_dB',
        'velocity_m_s','volumeFlow_m3_s','coilReLoss_W','delay_s','sourceActive_W','terminalActive_W',
        'transferPhase_rad','pressurePhase_rad','spl_dB','portFlow_m3_s','rearPressure_Pa','portPressure_Pa']){
        assert.deepEqual(r[field],z[field],field+' '+i);
      }
      near('m',r.heads[0].displacementPeak_m,z.displacementPeak_m);
      near('Pa',r.heads[0].pressure_Pa,z.conePressure_Pa??z.pressure_Pa);
    }
  }
});
test('All 27 balanced string counts in each alignment. Kirchhoff currents and signed energy',()=>{
  let cases=0;
  for(const {g} of matrix(['aligned','lossy','opposed'])){
    cases++;
    const s=api.solve(g);
    const n=g.heads.length,{paths,series:k,parallel:b}=s.wiring;
    assert.equal(k*b,n);
    assert.equal(paths.length,b);
    assert.equal(new Set(paths.flat()).size,n);
    for(const r of s.rows){
      near('A',sum(r.strings,'current_A'),r.current_A);
      for(const [i,t] of r.strings.entries()){
        near('V',t.voltage_V,r.terminalVoltage_V);
        for(const id of paths[i])near('A',r.heads.find(x=>x.id===id).current_A,t.current_A);
      }
      near('V',add(r.terminalVoltage_V,scale(r.current_A,g.source.rs_ohm)),r.sourceVoltage_V);
      near('W',r.sourceActive_W,active(r.sourceVoltage_V,r.current_A));
      near('W',r.terminalActive_W,r.heads.reduce((a,x)=>a+x.terminalActive_W,0));
      near('W',r.terminalActive_W+r.seriesLoss_W,r.sourceActive_W);
      near('W',r.coilReLoss_W,r.heads.reduce((a,x)=>a+x.coilReLoss_W,0));
      near('W',r.energy.residual_W,0);
      assert.ok(r.impedance_ohm[0]>0&&r.sourceActive_W>=0);
      for(const h of r.heads){
        near('m',h.displacementPeak_m,Math.SQRT2*h.displacementRms_m);
        near('W',h.coilReLoss_W,h.currentRms_A**2*g.models[0].ts.re_ohm);
        assert.ok(h.coilReLoss_W>=0);
      }
      near('m3_s',r.volumeFlow_m3_s,sum(r.heads,'volumeFlow_m3_s'));
      near('Pa',r.pressure_Pa,add(sum(r.heads,'pressure_Pa'),add(r.portPressure_Pa||[0,0],r.leakPressure_Pa)));
    }
  }
  assert.equal(cases,162);
});

test('Analytical Fc, Qtc and two lossless ported resonances for 1 through 10 identical motors',()=>{
  for(const {g} of matrix(['aligned'])){
    const n=g.heads.length,d=g.models[0].ts;
    d.le_H=0;
    const {outer_m:D,wall_m:t,driver_m3:s,brace_m3:b,ribs_m3:ri}=g.box.geometry;
    const V=D.reduce((v,l)=>v*(l-2*t),1)-n*s-b-ri;
    const p=g.ducts[0]?.port;
    if(!p){
      const r=api.solve(g),a=Math.sqrt(1+n*d.vas_m3/V);
      near('Hz',r.alignment.fc_Hz,d.fs_Hz*a);
      near('Hz',r.alignment.qtc,a/(1/d.qms+1/d.qes));
      near('m3',r.volume.net_m3,V);
    }else{
      g.box.losses={gamma:1,qa:null,ql:null};
      const area=pi*(p.bore_m/2)**2;
      const air=V-pi*(p.bore_m/2+p.wall_m)**2*(p.length_m-t);
      const fb=g.air.c_m_s/tau*Math.sqrt(area/(air*(p.length_m+p.bore_m*p.end_over_d)));
      const F=fb*fb,J=d.fs_Hz**2;
      const sumSquares=F+J*(1+n*d.vas_m3/air);
      const hi=Math.sqrt((sumSquares+Math.sqrt(sumSquares**2-4*F*J))/2);
      const lo=d.fs_Hz*fb/hi;
      assert.ok(lo<fb&&hi>fb);
      g.frequencies_Hz=[lo,fb,hi];
      const a=api.solve(g),z=a.rows.map(r=>r.impedance_ohm);
      near('Hz',a.alignment.fb_Hz,fb);
      near('m3',a.volume.net_m3,air);
      for(const i of [0,2]){
        near('ohm',z[i],[a.wiring.factor_ohm_ratio*d.re_ohm*(1+d.qms/d.qes),0]);
        assert.ok(a.rows[i].peakMax_m>a.rows[1].peakMax_m);
      }
      near('ohm',z[1],[a.wiring.factor_ohm_ratio*d.re_ohm,0]);
      near('m',a.rows[1].peakMax_m,0);
      assert.ok(a.rows[1].portVelocityPeak_m_s>0);
      // The same limiting case must work without dividing by Ybox in differential mode.
      if(n>1){
        g.heads[0].polarity=-1;
        const signed=api.solve(g);
        near('m3_s',signed.rows[1].volumeFlow_m3_s,[0,0]);
        assert.ok(signed.rows[1].peakMax_m>0);
      }
    }
  }
});
test('Scaling at fixed per-head voltage is independent of balanced wiring. Raw drive ×2 gives +6.0206 dB',()=>{
  const variants=new Map();
  for(const {g} of matrix(['aligned'])){
    const n=g.heads.length,id=[g.ducts.length,n].join('.');
    const k=api.diagnose(g).wiring.series;
    g.source.voltage_Vrms=k;
    const normal=api.solve(g);
    if(!variants.has(id))variants.set(id,normal);
    g.source.voltage_Vrms*=2;
    const high=api.solve(g).rows;
    for(const [i,t] of normal.rows.entries()){
      const parallel=variants.get(id).rows[i];
      near('ohm',t.impedance_ohm,scale(parallel.impedance_ohm,k*k));
      near('Pa',t.pressure_Pa,parallel.pressure_Pa);
      near('W',t.sourceActive_W,parallel.sourceActive_W);
      near('m',t.peakMax_m,parallel.peakMax_m);
      near('ohm',t.impedance_ohm,high[i].impedance_ohm);
      near('dB',high[i].spl_dB-t.spl_dB,20*Math.log10(2));
      near('Pa',high[i].pressure_Pa,scale(t.pressure_Pa,2));
      near('W',high[i].coilReLoss_W,t.coilReLoss_W*4);
      near('m',high[i].peakMax_m,t.peakMax_m*2);
      for(const x of t.heads)near('V',x.voltage_V,[1,0]);
    }
  }
  assert.equal(variants.size,20);
});
test('Signed heads, geometry, and nulls. A silent listener can coexist with large cone travel',()=>{
  for(const opened of [false,true])for(const k of [1,2]){
    const g=input(opened,2,k);
    const a=g.heads[0].mount;
    g.heads[1].mount={...a,y_m:g.box.geometry.outer_m[1]-a.y_m};
    g.heads[1].polarity=-1;
    const r=roundTrip(g);
    assert.equal(r.collective,null);
    assert.equal(r.alignment.fc_Hz,null);
    assert.equal(r.alignment.f3_Hz,null);
    assert.ok(r.diagnostics.some(x=>x.code==='ACOUSTIC_NULL'));
    for(const z of r.rows){
      near('Pa',z.pressure_Pa,[0,0]);near('Pa',z.rearPressure_Pa,[0,0]);
      near('m',z.displacementPeak_m,0);
      assert.ok(z.peakMax_m>0&&z.coilReLoss_W>0);
      assert.equal(z.spl_dB,null);assert.equal(z.relative_dB,null);
      assert.equal(z.pressurePhase_rad,null);assert.equal(z.transferPhase_rad,null);
      assert.equal(z.delay_s,null);
    }
    g.heads[1].mount.y_m-=.035;
    const off=api.solve(g);
    assert.ok(off.rows.every(t=>t.pressureRms_Pa>0));
    near('ohm',r.rows[0].impedance_ohm,off.rows[0].impedance_ohm);
    near('m',r.rows[0].peakMax_m,off.rows[0].peakMax_m);
  }
});
test('Transfer phase excludes a source phase rotation. Polarity flips acoustics and not impedance',()=>{
 for(const variant of ['lossy','opposed'])for(const opened of [false,true]){
  const g=input(opened,6,2,variant);g.source.phase_rad=0;
  const zero=api.solve(g);
  for(const phase of [-Math.PI,-.5,1.23,Math.PI]){
   g.source.phase_rad=phase;
   for(const [i,r] of api.solve(g).rows.entries()){
    const t=zero.rows[i];
    near('Pa',r.pressure_Pa,rotate(t.pressure_Pa,phase));
    near('V',r.terminalVoltage_V,rotate(t.terminalVoltage_V,phase));
    near('Pa',r.pressurePerVolt_Pa_V,t.pressurePerVolt_Pa_V);
    near('rad',r.transferPhase_rad,t.transferPhase_rad);
    near('rad',r.displacementTransferPhase_rad,t.displacementTransferPhase_rad);
    near('rad',r.pressurePhase_rad,t.pressurePhase_rad+phase);
    if(opened)near('rad',r.portFlowTransferPhase_rad,t.portFlowTransferPhase_rad);
    near('s',r.delay_s,t.delay_s);
   }
  }
  g.source.phase_rad=0;g.heads.forEach(h=>h.polarity*=-1);
  for(const [i,r] of api.solve(g).rows.entries()){
    near('Pa',r.pressure_Pa,scale(zero.rows[i].pressure_Pa,-1));
    near('ohm',r.impedance_ohm,zero.rows[i].impedance_ohm);
    near('W',r.terminalActive_W,zero.rows[i].terminalActive_W);
  }
 }
});
test('Exact transfer zero at a rising F3 crossing does not yield NaN; a grid starting above threshold remains open',()=>{
  function sweep(xs){
    const records=[],phases=[];
    return math.sweep(xs,(f,i)=>{
      const db=20*Math.log10((f-10)/4);
      if(i!==undefined){records.push({f,db});phases.push(i?0:null)}
      return db;
    },records,phases);
  }
  near('Hz',sweep([10,15,20]),10+4/Math.SQRT2);
  assert.equal(sweep([15,20]),null);
});
test('Zero drive has a defined transfer, no SPL or acoustic phase, and no residual power',()=>{
  for(const opened of [false,true]){
    const g=input(opened,6,3,'complex'),r=api.solve(g);
    g.source.voltage_Vrms=0;
    const z=roundTrip(g);
    for(const [i,t] of z.rows.entries()){
      near('dB',r.rows[i].relative_dB,t.relative_dB);
      near('ohm',r.rows[i].impedance_ohm,t.impedance_ohm);
      assert.equal(t.spl_dB,null);
      assert.equal(t.sourceActive_W,0);assert.equal(t.pressurePhase_rad,null);
      for(const h of t.heads){
        assert.equal(h.pressurePhase_rad,null);assert.equal(h.currentPhase_rad,null);
        assert.equal(h.displacementPeak_m,0);assert.equal(h.coilReLoss_W,0);
      }
    }
  }
});
test('Plugged duct has sealed loading and still consumes tangible volume. Arbitrary node order preserves the pressure',()=>{
  const g=input(true,6,3,'lossy');
  g.ducts[0].port.closure='plugged';
  const a=api.solve(g);
  const h=structuredClone(g);
  h.ducts.length=0;h.nodes=h.nodes.filter(x=>x.id!=='mouth');
  h.box.geometry.kind='rectangular-sealed';
  h.box.geometry.brace_m3+=a.duct.displacement_m3;
  h.nodes.reverse();h.heads.reverse();
  const b=api.solve(h);
  near('m3',a.volume.net_m3,b.volume.net_m3);
  near('Hz',a.alignment.fc_Hz,b.alignment.fc_Hz);
  for(const [i,r] of a.rows.entries()){
    near('Pa',r.pressure_Pa,b.rows[i].pressure_Pa);
    near('ohm',r.impedance_ohm,b.rows[i].impedance_ohm);
    assert.equal(r.portVelocityPeak_m_s,0);
  }
});
test('Project boundary uses explicit balanced strings and refuses unsupported shapes, motors, loss parameters and slots',()=>{
  const q=structuredClone(require('../examples/legacy-3a.json').params);
  Object.assign(q,{w:1470,twin21:{x:504,y:180,wire:'sp2',more:[{x:800,y:180},{x:1100,y:180}]},px:1370});
  const a=project.solveProject(q,{grid:[20,40,60]});
  assert.deepEqual(a.wiring.paths,[['h1','h2'],['h3','h4']]);
  for(const [n,w] of [[3,'sp2'],[4,'sp4'],[11,'series'],[2,'S2'],[2,undefined],[4,'sp0']]){
    assert.throws(()=>project.wiring(n,w),RangeError);
  }
  for(const field of ['activePR25','slot','bend','shape29','bp22','fold','horn','ortho27','isobaric','rib']){
    const t={...q,[field]:true};
    assert.equal(project.supported(t),false);
    assert.throws(()=>project.fromProject(t),{code:'UNSUPPORTED_PROJECT'});
  }
  assert.throws(()=>project.fromProject({...q,airShapeLitres29:17}),{code:'MISSING_GEOMETRY'});
  assert.throws(()=>project.fromProject({...q,twin21:{...q.twin21,re:9}}),{code:'UNKNOWN_HEAD_FIELD'});
  assert.throws(()=>project.fromProject({...q,ql:0}),RangeError);
});

test('Module registry routes the shared chamber once. Locked projects stay byte-for-byte intact',()=>{
  const net=require('../src/modules/box-ema.cjs'),kit=require('../src/modules/kit.cjs');
  const reg=require('../src/modules/registry.cjs'),{registry,start}=net.setup();
  const g=structuredClone(require('../examples/ema-four.json'));
  const d=start(g);
  const r=registry.run(d);
  assert.deepEqual(r.executed,['geometry.rect','box.ema']);
  assert.deepEqual(r.result,api.solve(g));
  const disabled=structuredClone(d);
  disabled.modules[1].enabled=false;
  assert.equal(registry.run(disabled).result,null);
  const bare=reg.create([kit.rect(),require('../src/modules/box-sealed.cjs').builtIn()]);
  const text='  '+JSON.stringify(d)+'\n';
  const locked=bare.open(text);
  assert.ok(locked.locked);assert.equal(bare.save(locked),text);
  assert.equal(bare.run(locked.doc).result,null);
  assert.deepEqual(registry.run(registry.open(bare.save(locked)).doc).result,r.result);
  const v=text.replace('"id":"box.ema","version":"1.0.0"','"id":"box.ema","version":"9.0.0"');
  assert.notEqual(v,text);
  assert.equal(registry.run(registry.open(v).doc).result,null);
  assert.equal(registry.save(registry.open(v)),v);
  const changed=structuredClone(d);
  changed.modules[1].data.box.geometry=g.box.geometry;
  assert.throws(()=>registry.run(changed),RangeError);
  const cli=require('node:child_process').spawnSync(process.execPath,[require.resolve('../examples/solve.cjs'),require.resolve('../examples/ema-four.json')]);
  assert.equal(cli.status,0);
  assert.equal(JSON.stringify(JSON.parse(cli.stdout)),JSON.stringify(r.result));
});
