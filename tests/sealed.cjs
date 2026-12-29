// SPDX-License-Identifier: AGPL-3.0-only
// Run with node --test tests/sealed.cjs. No DOM, bundler or browser required.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const core=require('../src/core/sealed.cjs'),bridge=require('../src/core/sealed-project.cjs');
const inputs=require('../src/core/project-inputs.cjs'),clock=require('../src/core/worker-revision.cjs');
const {fixture,analytical,mag}=require('./sealed-oracle.cjs');
const rules=require('./sealed-acceptance.json');
const root=path.join(__dirname,'..');
function approx(a,b,pair=rules.theory.default){
  assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=pair[0]+pair[1]*Math.max(Math.abs(a),Math.abs(b)),JSON.stringify([a,b,pair]));
}
function reject(f,code){assert.throws(f,e=>e instanceof RangeError&&e.code===code&&!!e.path)}
function project(){
  return {w:490,h:360,d:374,t:18,x:245,y:180,vent:false,fold:'',horn:false,driverWall29:'front',isobaric:'single',
    disp:2.5,stiffeners:[],brace:0,speed:343,fill:'none',ql:7,fs:36,qes:.46,qms:5,vas:58.2,re:3.4,le:0,sd:330,
    rs:0,volts:1,dist:1,angle:0,hp:0,lp:0,thermal:'cold',blMode:'baseline',measureTemp:20,magTemp:20,pe:300};
}
function freeze(o){
  if(o&&typeof o==='object'){for(const v of Object.values(o))freeze(v);Object.freeze(o)}
  return o;
}

test('analytical closed-box transfer, axial integral, terminal and mechanical observables, all 513 bins',()=>{
  const result=core.solve(freeze(fixture()));
  assert.equal(analytical(result).count,9240);
  assert.equal(result.model,'sealed.rect.single/1');
  assert.equal(result.applicability.validation,'computational');
  assert.ok(result.diagnostics.some(x=>x.code==='ABOVE_FIRST_AXIAL_MODE'));
  assert.equal(result.rows.at(-1).withinAxialLimit,false);
});
test('IR-169 text and v29 numbers never share a heuristic',()=>{
  for(const s of ['58,2 л','58.2 L','0,0582 м³','0.0582 m³','0.0582 m^3','58200 cm³','58200 мл','5.82e1 L'])
    approx(bridge.volumeSI(s),.0582);
  for(const bad of ['unknown','58.2','58 cubic?','58 метры','0 м³','58.2 ohm','58,2 rm3','58 m3 L','1e309 L','1/4 литра','-1 L',null,58])
    assert.throws(()=>bridge.volumeSI(bad),RangeError);
  const old=freeze({...project(),vas:.0582});
  assert.equal(bridge.fromProject(old).driver.vas_m3,.0582/1000);
  assert.equal(old.vas,.0582);
  reject(()=>bridge.fromProject({...old,vas:'0,0582 м³'}),'INVALID_PROJECT');
});
test('strict topology, missing units, no guessed data, no malformed frequency axes',()=>{
  const cases=[
    [x=>delete x.driver.fs_Hz,'MISSING_FIELD'],[x=>x.driver.vas_L=58.2,'UNKNOWN_FIELD'],
    [x=>x.driver.vas_m3=NaN,'INVALID_NUMBER'],[x=>x.driver.sd_m2='330','INVALID_NUMBER'],
    [x=>x.source.voltage_Vrms=null,'INVALID_NUMBER'],[x=>x.source.rs_ohm=-1,'INVALID_NUMBER'],
    [x=>x.air.c_m_s=Infinity,'INVALID_NUMBER'],[x=>x.air.rho_kg_m3=0,'INVALID_NUMBER'],
    [x=>x.geometry.outer_m[1]=.02,'WALL'],[x=>x.geometry.driver_m3=10,'NONPOSITIVE_AIR_VOLUME'],
    [x=>x.geometry.face='diagonal','MOUNT'],[x=>x.geometry.x_m=2,'MOUNT_CENTRE_OUTSIDE'],
    [x=>x.geometry.kind='ported','TOPOLOGY'],[x=>x.driver.count=2,'TOPOLOGY'],
    [x=>x.losses.ql=4,'INVALID_NUMBER'],[x=>x.losses.gamma=1.1,'INCONSISTENT_FILL'],
    [x=>x.driver.blocked_RL=[],'COIL_MODEL'],[x=>x.coupling=true,'COUPLING'],
    [x=>x.schema='v29','SCHEMA'],[x=>x.driver.re_ohm=0,'INVALID_NUMBER']
  ];
  for(const [change,code] of cases){const x=fixture();change(x);reject(()=>core.solve(x),code)}
  for(const grid of [[],[5,5],[0,2],[5,4],[Infinity],[NaN],['50'],[3,undefined]])
    reject(()=>core.solve({...fixture(),frequencies_Hz:grid}),'GRID');
  for(const key of ['shape29','vent','twin21','fold','horn','activePR25','bp22','ortho27','isobaric'])
    reject(()=>bridge.fromProject({...project(),[key]:true}),'UNSUPPORTED_PROJECT');
  reject(()=>bridge.fromProject({...project(),airShapeLitres29:40}),'MISSING_GEOMETRY');
  reject(()=>bridge.fromProject({...project(),foam20:{}}),'MISSING_GEOMETRY');
});
test('cold project, input in SI and result A -> B -> A share no state',()=>{
  const q=freeze(project()),x=freeze(bridge.fromProject(q)),expected=core.solve(x);
  assert.deepEqual(x,fixture());
  const a=core.solve(x);a.rows[0].impedance_ohm[0]=1e6;a.volume.net_m3=0;
  const b=bridge.solveProject({...q,volts:5,brace:7});
  assert.notEqual(expected.alignment.fc_Hz,b.alignment.fc_Hz);
  assert.deepEqual(core.solve(x),expected);
  assert.equal(JSON.stringify(core.solve(JSON.parse(JSON.stringify(x)))),JSON.stringify(expected));
  assert.deepEqual(core.grid513(),x.frequencies_Hz);
});
test('thermal and magnetic preparation, explicit geometry and redundant T/S diagnostics',()=>{
  const q=project(),a=bridge.fromProject({...q,thermal:'hot',hotRe:6.8,blMode:'measured',blBefore:10,blAfter:8});
  approx(a.driver.qes,q.qes*2/.64);approx(a.driver.re_ohm,6.8);
  const cal={...q,thermal:'pair',gapA:10,gapB:30,reA:4,reB:5};
  reject(()=>bridge.fromProject(cal),'INVALID_PROJECT');
  approx(bridge.fromProject(cal,{clearance_mm:20}).driver.re_ohm,4.5);
  const geom={...q,brace:.6,stiffeners:[{x1:0,y1:0,x2:300,y2:400,b:18,h:30}]};
  const r=bridge.solveProject(geom);
  approx(r.volume.net_m3,(47.218448-.6-.27)*.001);
  const bad={...q,qts:.91,mms:4.7};
  const d=bridge.solveProject(freeze(bad));
  assert.deepEqual(d.diagnostics.filter(t=>t.code==='TS_REDUNDANCY').map(t=>t.field),['qts','mms']);
  assert.deepEqual(d.rows,bridge.solveProject(q).rows);
  assert.equal(bad.mms,4.7);
  for(const face of ['front','back','top','bottom','left','right']){
    const b=bridge.solveProject({...q,driverWall29:face,angle:14},{grid:[30]});
    approx(mag(b.rows[0].impedance_ohm),mag(core.solve({...fixture(),frequencies_Hz:[30]}).rows[0].impedance_ohm));
    assert.ok(b.reference.distanceToPiston_m>0);
  }
});
test('effective volume, lining, two blocked RL branches, output units and energy balance',()=>{
  reject(()=>require('../src/core/transducer.cjs').liningAir([],0,1.204,343),'NONPOSITIVE_AIR_VOLUME');
  const q={...project(),volts:2.83,rs:1.25,fill:'3',fillMaterial:'polyester',foam20:{},le:.9,hp:15,lp:700,
    tsData:{bulk:1.204*343**2,raw:{le:.9},fit:{branches:[{l:.6,r:2.1},{l:.4,r:.7}]}}};
  const layout={solid:.1,pores:.9,slabs:[{a:.1,l:.01,phi:.9,sigma:10000}]};
  const s=bridge.fromProject(q,{layout}),r=core.solve(s),old=bridge.toLegacy(r,s,layout);
  approx(r.volume.pores_m3,.0009);approx(r.volume.solid_m3,.0001);
  approx(r.volume.effective_m3,.047118448*1.08);
  assert.equal(s.driver.blocked_RL[0].l_H,.0006);
  assert.equal(s.driver.le_H,0);
  reject(()=>bridge.fromProject(q,{layout:{...layout,pores:.8}}),'INCONSISTENT_GEOMETRY');
  for(const [i,t] of r.rows.entries()){
    const [ir,ii]=t.current_A,[ur,ui]=t.terminalVoltage_V,[sr,si]=t.sourceVoltage_V;
    approx(t.terminalActive_W,ur*ir+ui*ii);approx(t.terminalReactive_var,ui*ir-ur*ii);
    approx(t.sourceActive_W,ir*sr+ii*si);approx(t.sourceActive_W,t.terminalActive_W+t.seriesLoss_W);
    approx(t.coilReLoss_W,(ir*ir+ii*ii)*q.re);
    assert.ok(t.terminalActive_W>t.coilReLoss_W&&t.seriesLoss_W>0);
    approx(t.displacementPeak_m,t.displacementRms_m*Math.SQRT2);
    approx(t.terminalApparent_VA,Math.hypot(t.terminalReactive_var,t.terminalActive_W));
    const a=old.rows[i];
    approx(a.exc,1000*t.displacementPeak_m);approx(a.gd,t.delay_s*1000);
    approx(a.phase,t.transferPhase_rad*180/Math.PI);approx(a.zPhase,t.impedancePhase_rad*180/Math.PI);
    approx(a.power,t.coilReLoss_W);approx(a.db,t.relative_dB);
  }
});
test('no excitation is not a measurement, but the transfer is defined',()=>{
  const x=fixture();x.source.voltage_Vrms=0;x.frequencies_Hz=[30];
  const r=core.solve(x),t=r.rows[0],legacy=bridge.toLegacy(r,x);
  assert.equal(r.reference.spl_dB,null);assert.equal(t.spl_dB,null);assert.equal(t.pressurePhase_rad,null);
  assert.equal(t.coilReLoss_W,0);assert.equal(t.delay_s,null);assert.equal(mag(t.pressure_Pa),0);
  assert.ok(Number.isFinite(t.relative_dB));assert.equal(legacy.rows[0].spl,-240);
  assert.equal(legacy.rows[0].gd,0);assert.equal(r.alignment.f3_Hz,null);
  assert.ok(core.solve({...x,frequencies_Hz:[20,30]}).rows.every(t=>t.delay_s===null));
});
test('packet is cold at both ends, malformed geometry fails closed, no double scaling',()=>{
  const q={...project(),isobaric:'parallel',isoLayout22:'back'};
  const job=inputs.packet(q,{backDisp_L:-.61},null);
  const {q:p}=inputs.read(structuredClone(job));
  assert.equal(p.re,q.re/2);assert.equal(p.vas,q.vas/2);assert.equal(p.sd,q.sd);
  assert.equal(p.disp,-.61);assert.doesNotThrow(()=>inputs.checkPair(p));
  reject(()=>inputs.packet(p,{},null),'MISSING_PREPARATION');
  reject(()=>inputs.checkPair(q),'MISSING_PREPARATION');
  reject(()=>inputs.read(q),'MISSING_PREPARATION');
  reject(()=>inputs.prepare(q,{}),'MISSING_PREPARATION');
  const shaped={...project(),shape29:{kind:'sphere'}};
  reject(()=>inputs.prepare(shaped,{}),'MISSING_PREPARATION');
  reject(()=>inputs.prepare(shaped,{shape:{airShapeLitres29:43}}),'MISSING_PREPARATION');
  reject(()=>inputs.prepare(shaped,{shape:{airShapeLitres29:0,apertures29:{}}}),'MISSING_PREPARATION');
  assert.deepEqual(inputs.prepare(project(),{}),project());
});
test('request identity + revision, cancellation and repeated A -> B -> A',()=>{
  const c=clock.create(),a=c.token(),b=c.token();
  assert.ok(c.accept(b,structuredClone(b)));assert.ok(!c.accept(b,a));
  c.advance();assert.ok(!c.accept(a,a));
  const mid=c.token();c.advance();const end=c.token();
  assert.ok(!c.accept(end,mid));assert.ok(!c.accept(end,a));assert.ok(!c.accept(mid,mid));
  assert.ok(!c.accept(end,null));assert.ok(c.accept(end,{...end}));
});
test('core dependency allowlist, no host services, identical worker and page sources',()=>{
  const {files,deps,request,links}=require('./independence.cjs');
  const layout=JSON.parse(fs.readFileSync(path.join(root,'layout.json'))),exports=[];
  for(const [i,f] of files.entries()){
    const p=f,src=fs.readFileSync(path.join(root,p),'utf8');
    assert.equal(layout.order.filter(t=>t===p).length,p==='src/core/wave-cell.cjs'?3:2,p);
    assert.ok(layout.previewOnly.includes(p));
    assert.doesNotMatch(src.replace(/^\s*\/\/[^\n]*/gm,''),/\b(?:window|document|globalThis|self|localStorage|navigator|sessionStorage|indexedDB|WebGL\w*|Worker|XMLHttpRequest|fetch|Date|performance|setTimeout|location|eval|process|Buffer|importScripts|Function)\b|Math\s*\.\s*random\b|\bimport\b\s*(?:[('"{*]|[a-z])/);
    assert.deepEqual(Array.from(src.matchAll(/\brequire\('([^']+)'\)/g),m=>m[1]),deps[i].map(j=>request(i,j)));
    const module={exports:{}};
    const requireHere=k=>{const j=deps[i].find(t=>request(i,t)===k);assert.ok(deps[i].includes(j));return exports[j]};
    const env={module,require:requireHere};
    vm.runInNewContext(src,env,{timeout:1500,contextCodeGeneration:{strings:false,wasm:false}});
    assert.deepEqual(Object.keys(env),['module','require']);assert.ok(Object.isFrozen(module.exports));
    exports.push(module.exports);
  }
  const r=exports[links.indexOf('SealedSI')].solve(exports[links.indexOf('SealedProject')].fromProject(freeze(project())));
  assert.equal(analytical(r).count,9240);
});

test('curve projection is an exact subset of solve(), including coupling, filters and silence',()=>{
  for(const coupling of ['none','mechanical','trace'])for(const voltage_Vrms of [0,2.83]){
    const x=fixture(.0012);
    Object.assign(x.source,{voltage_Vrms,rs_ohm:.23,hp_Hz:18,lp_Hz:91});
    x.coupling=coupling;x.listener.angle_rad=.59;
    x.losses={gamma:1.04,qa:50,ql:7};
    const full=core.solve(freeze(x)),curve=core.curve(x);
    assert.equal(curve.schema,'iris.sealed.curve/1');
    assert.equal(curve.rows.length,513);
    assert.deepEqual(bridge.toLegacy(curve,x),bridge.toLegacy(full,x));
    curve.rows.forEach((v,i)=>{
      for(const k of Object.keys(v))assert.deepEqual(v[k],full.rows[i][k],k+' at '+i);
    });
  }
});

test('complete adapters reject missing active measurements, invalid loss profiles and incomplete geometry',()=>{
  const q=project();
  for(const change of [
    {thermal:'rise',coilTemp:-310},{thermal:'hot',hotRe:'6'},{thermal:'pair',reA:3,reB:8,gapA:2},
    {blMode:'estimate',magTemp:null},{blMode:'measured',blBefore:'7',blAfter:8},
    {blMode:'coefficient'},{fill:3,fillMaterial:'wool',fillProfiles:{wool_3:{gamma:1.9,qa:50}}}
  ])reject(()=>bridge.fromProject({...q,...change}),'INVALID_PROJECT');
  const g=fixture();g.geometry.brace_m3=2;
  reject(()=>core.validate(g),'NONPOSITIVE_AIR_VOLUME');
  reject(()=>inputs.prepare({...q,airShapeLitres29:42},{}),'MISSING_PREPARATION');
  const a={at:[0,0,0],u:[1,0,0],v:[0,1,0],n:[0,0,1]};
  const shaped={...q,shape29:{kind:'wedge'},vent:true};
  const shape={airShapeLitres29:42,apertures29:{head:a,pipe:a},portReach29:210};
  for(const change of [{apertures29:{}},{apertures29:{head:a}},{portReach29:null},{portReach29:-1},
      {apertures29:{head:{...a,u:[0,0,0]},pipe:a}}])
    reject(()=>inputs.read(inputs.packet(shaped,{shape:{...shape,...change}})),'MISSING_PREPARATION');
  assert.equal(inputs.prepare(shaped,{shape}).airShapeLitres29,42);
});
test('example host and contract use the exact same input and projection as the independent module',()=>{
  const {spawnSync}=require('node:child_process');
  const cli=path.join(root,'examples/solve.cjs'),example=require('../examples/sealed.json');
  const schema=require('../contracts/sealed-si.schema.json');
  function keys(value,s){
    if(!s.properties)return;
    assert.equal(s.additionalProperties,false);
    assert.deepEqual(Object.keys(value).sort(),[...s.required].sort());
    for(const k of Object.keys(value))keys(value[k],s.properties[k]);
  }
  keys(example,schema);
  assert.deepEqual({...example,frequencies_Hz:core.grid513()},fixture(.0009));
  assert.equal(example.schema,schema.properties.schema.const);
  const run=(args,input='')=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',input,maxBuffer:4*1024*1024});
  for(const [args,data,x] of [[[],'',fixture(.0009)],[['-'],JSON.stringify(example),example],
                              [[path.join(root,'examples/sealed.json')],'',example]]){
    const r=run(args,data);assert.equal(r.status,0,r.stderr);
    assert.equal(r.stdout,JSON.stringify(core.solve(x))+'\n');
  }
  const rejected=run(['-'],JSON.stringify({...example,driver:{...example.driver,vas:58.2}}));
  assert.equal(rejected.status,1);assert.equal(rejected.stdout,'');
  assert.equal(JSON.parse(rejected.stderr).code,'UNKNOWN_FIELD');
});

test('low-level shape simulation refuses partial jobs with a known volume and detached panel data',()=>{
  const snippets=require('../layout.json').order,read=f=>fs.readFileSync(path.join(root,f),'utf8');
  const app=snippets.flatMap(t=>typeof t==='string'?[t]:t.standard).map(read).join('');
  const text=app.split('<script id="flexCode13" type="text/plain">')[1].split('</script>')[0];
  const worker={self:{},postMessage(){}};
  vm.runInNewContext(text,worker,{timeout:5000,contextCodeGeneration:{strings:false,wasm:false}});
  const a={at:[240,190,20],u:[1,0,0],v:[0,1,0],n:[0,0,1]};
  const shape={...project(),vent:true,shape29:{kind:'wedge'},airShapeLitres29:42,
    apertures29:{head:a,pipe:a},portReach29:243};
  for(const partial of [{apertures29:null},{apertures29:{head:a}},{apertures29:{pipe:a}},
    {apertures29:{head:{...a,u:a.v},pipe:a}},{apertures29:{head:a,pipe:{...a,n:[0,0,3]}}},
    {airShapeLitres29:0},{portReach29:undefined},{shape29:null},{twin21:{x:130,y:110}},
    {foam20:{top:1},liningAir29:{}},{shape29:{}}]){
      assert.throws(()=>worker.simulate({...shape,...partial}),{code:'MISSING_PREPARATION'});
  }
  reject(()=>bridge.fromProject({...project(),portReach29:127}),'MISSING_GEOMETRY');
});

test('closed-form group delay including the axial disk, on nonuniform frequency stencils',()=>{
  const {wc,Qtc}=require('./sealed-oracle.cjs');
  const q=fixture(),s=q.driver.sd_m2,r=q.listener.distance_m,c=q.air.c_m_s;
  const lag=(Math.sqrt(r*r+s/Math.PI)-r)/(2*c);
  for(const f of [15,30,40,wc/(2*Math.PI),80,150,260]){
    const h=f*3e-6,w=2*Math.PI*f;
    q.frequencies_Hz=[f-h,f,f+1.5*h];
    const y=core.solve(q).rows[1],a=wc/Qtc,b=wc*wc;
    const derivative=a*(b+w*w)/((b-w*w)**2+(w*a)**2)+lag;
    approx(1000*y.delay_s,1000*derivative,rules.legacy.gd_ms);
  }
});

test('voltage scaling, KVL, terminal complex power, cabinet compression sign and X peak',()=>{
  const a=fixture(.0009);
  a.frequencies_Hz=[13,27,42.5,53.79,75.2,110,259,350];
  Object.assign(a.source,{hp_Hz:14,lp_Hz:172,rs_ohm:.87,voltage_Vrms:2.83});
  const first=core.solve(a),doubled=core.solve({...a,source:{...a.source,voltage_Vrms:5.66}});
  const C=first.volume.net_m3/(a.air.rho_kg_m3*a.air.c_m_s**2);
  assert.deepEqual(first.alignment,doubled.alignment);
  for(const [i,t] of first.rows.entries()){
    const b=doubled.rows[i],w=2*Math.PI*t.frequency_Hz;
    const [vi,vq]=t.terminalVoltage_V,[ii,iq]=t.current_A;
    approx(t.terminalActive_W,vi*ii+vq*iq,rules.theory.W);
    approx(t.terminalReactive_var,vq*ii-vi*iq,rules.theory.W);
    approx(t.terminalApparent_VA,Math.hypot(t.terminalActive_W,t.terminalReactive_var));
    approx(t.sourceActive_W,t.seriesLoss_W+t.terminalActive_W,rules.theory.W);
    assert.ok(t.terminalActive_W>t.coilReLoss_W && t.sourceActive_W>t.terminalActive_W);
    approx(t.rearPressure_Pa[0],-t.volumeFlow_m3_s[1]/(w*C),rules.theory.Pa);
    approx(t.rearPressure_Pa[1], t.volumeFlow_m3_s[0]/(w*C),rules.theory.Pa);
    for(const j of [0,1]){
      approx(t.sourceVoltage_V[j],t.terminalVoltage_V[j]+a.source.rs_ohm*t.current_A[j]);
      approx(b.pressure_Pa[j],2*t.pressure_Pa[j],rules.theory.Pa);
      approx(t.volumeFlow_m3_s[j],t.velocity_m_s[j]*a.driver.sd_m2);
    }
    assert.deepEqual(b.impedance_ohm,t.impedance_ohm);
    approx(t.displacementPeak_m,Math.sqrt(2)*mag(t.displacement_m),rules.theory.m);
    approx(b.displacementPeak_m,2*t.displacementPeak_m,rules.theory.m);
    approx(b.spl_dB-t.spl_dB,20*Math.log10(2),rules.theory.dB);
    assert.equal(b.relative_dB,t.relative_dB);assert.equal(b.delay_s,t.delay_s);
    for(const w of ['sourceActive_W','terminalActive_W','seriesLoss_W','coilReLoss_W'])
      approx(b[w],4*t[w],rules.theory.W);
  }
});

test('legacy transport for cut lining carries its real plane across structuredClone and rejects stale layouts',()=>{
  const snippets=require('../layout.json').order,read=f=>fs.readFileSync(path.join(root,f),'utf8');
  const app=snippets.flatMap(t=>typeof t==='string'?[t]:t.standard).map(read).join('');
  const text=app.split('<script id="flexCode13" type="text/plain">')[1].split('</script>')[0];
  const host={self:{},postMessage(){}};
  vm.runInNewContext(text,host,{timeout:5000,contextCodeGeneration:{strings:false,wasm:false}});
  const q=freeze({...project(),diam:226,cut:201,depth:125,shape29:{kind:'wedge',headFacet:'top'},
    foam20:{back:{mm:20,phi:95,sigma:10500}},angle:10});
  const frame={at:[245,0,180],u:[1,0,0],v:[0,0,-1],n:[0,1,0]};
  const data=freeze({airShapeLitres29:42,apertures29:{head:frame},
    liningAir29:{area:.1,volume:2,solid:.1,pores:1.9,slabs:[{a:.1,l:.02,phi:.95,sigma:10500}]}});
  const complete=host.simulate({...q,...data});
  assert.equal(complete.foamCalc20.cutouts29,undefined);
  host.irisShape29={solverSnapshot:()=>data};
  const page=host.simulate(q);
  delete host.irisShape29;
  const message=structuredClone({...q,airShapeLitres29:page.gross,liningAir29:page.foamCalc20});
  const actual=host.simulate(message);
  assert.equal(actual.rDriver,complete.rDriver);
  assert.deepEqual(actual.rows,complete.rows);
  const front=host.simulate({...q,...data,apertures29:{head:{at:[q.x,q.y,0],u:[1,0,0],v:[0,1,0],n:[0,0,1]}}});
  assert.ok(Math.abs(front.rDriver-actual.rDriver)>.01);
  for(const partial of [{x:99},{t:15},{w:q.w+50},{ventMin:20},{ventDia:42},{stiffeners:[{}]},{shape29:{kind:'wedge'}},{foam20:{back:{mm:12}}},
       {vent:true},{apertures29:null},{airShapeLitres29:40},{liningAir29:data.liningAir29}]){
    assert.throws(()=>host.simulate({...message,...partial}),{code:'MISSING_PREPARATION'});
  }
});
