// SPDX-License-Identifier: AGPL-3.0-only
// YT29-01, synthetic RMS phasors. Numerical tests do not calibrate a sound level meter.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const sealed=require('../src/core/sealed.cjs'),ema=require('../src/core/ema.cjs');
const array=require('../src/core/ema-project.cjs'), inputs=require('../src/core/project-inputs.cjs');
const single=require('../src/core/vented-project.cjs');
const axial=require('./sealed-oracle.cjs');
const {jobs,pair}=require('../tools/r1/cases.cjs');
const rules=require('./r1-acceptance.json');
const tau=2*Math.PI,step=20*Math.log10(2),mag=z=>Math.hypot(...z);
const db=x=>20*Math.log10(x),mul=([a,b],[x,y])=>[a*x-b*y,a*y+b*x];
const scale=(z,k)=>z.map(v=>v*k),plus=([a,b],[c,d])=>[a+c,b+d];
function near(a,b,eps=rules.identities.absolute,rel=rules.identities.relative){
  const diff=Math.abs(a-b);
  assert(Number.isFinite(diff)&&diff<=eps+rel*Math.max(Math.abs(a),Math.abs(b)),a+' != '+b);
}
function phasor(a,b){
  assert.equal(a.length,2);
  near(a[0],b[0]);near(a[1],b[1]);
}
const source=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const fields=vm.runInNewContext(['frequency.cjs','modes.01.inc.js','images.01.inc.js','environment.01.inc.js']
  .map(k=>source('room/'+k)).join('\n;\n')+'\n;Environment15');
const cases=new Map(jobs().map(({id,input})=>[id,ema.solve(input).rows]));

test('sealed analytic piston, exp(+jwt), remove one common flight time only; pressure and travel RMS vs peak',()=>{
  const g=axial.fixture(),result=sealed.solve(g);
  const {count,maxima}=axial.analytical(result);
  assert(count>513);
  const t=result.rows[256];
  near(t.frequency_Hz,100);
  near(db(t.pressureRms_Pa/20e-6),t.spl_dB);
  near(db(t.pressureRms_Pa*Math.SQRT2/20e-6)-t.spl_dB,step/2);
  near(t.displacementPeak_m,Math.SQRT2*t.displacementRms_m);
  console.log('sealed analytic',count,'comparisons, peak pressure error (Pa)',maxima.Pa);
});

test('point limit at fixed Q, finite disk on axis and inverse distance in far field',()=>{
  const g=axial.fixture(),S=g.driver.sd_m2,rho=g.air.rho_kg_m3,speed=g.air.c_m_s;
  const f=100,k=tau*f/speed;
  g.frequencies_Hz=[80,f,125];
  const t=[1,2,10,20].map(r=>{
    g.listener.distance_m=r;
    const row=sealed.solve(g).rows[1];
    // p=jωρQ exp(-jkr)/(2πr); the model has removed the common r/c delay.
    const phase=[Math.cos(k*r),-Math.sin(k*r)];
    const point=mul(mul([0,tau*f*rho/(2*Math.PI*r)],row.volumeFlow_m3_s),phase);
    const delta=(S/Math.PI)/(Math.sqrt(r*r+S/Math.PI)+r);
    const z=k*delta/2;
    const disk=scale([Math.cos(z),-Math.sin(z)],2*r/(2*r+delta)*Math.sin(z)/z);
    const expected=mul(point,disk);
    const residual=mag(plus(mul(row.pressure_Pa,phase),scale(expected,-1)));
    assert(residual/mag(expected)<rules.axis_disk_relative);
    return {point,row};
  });
  for(const x of t.slice(1))phasor(x.row.volumeFlow_m3_s,t[0].row.volumeFlow_m3_s);
  near(db(mag(t[1].point)/mag(t[0].point)),-step,rules.point_difference_dB,0);
  const delta=i=>t[i+1].row.spl_dB-t[i].row.spl_dB;
  assert(Math.abs(delta(0)+step)>.001);
  near(delta(2),-step,rules.far_field_disk_difference_dB,0);
  console.log('disk delta dB, 1→2 and 10→20 m',delta(0),delta(2));
});

test('fixed geometry: twice the RMS voltage, same impedance, twice the pressure and excursion, four times the loss',()=>{
  for(const [first,last] of [['sealed-5V','sealed-10V'],['vented-10V','vented-20V']]){
    for(const [i,a] of cases.get(first).entries()){
      const b=cases.get(last)[i];
      near(b.spl_dB-a.spl_dB,step,rules.point_difference_dB,0);
      near(b.relative_dB,a.relative_dB);
      phasor(a.impedance_ohm,b.impedance_ohm);
      phasor(scale(a.pressure_Pa,2),b.pressure_Pa);
      near(a.peakMax_m*2,b.peakMax_m);
      near(a.coilReLoss_W*4,b.coilReLoss_W);
      near(a.terminalActive_W*4,b.terminalActive_W);
    }
  }
  // SPL can be calculated above Xmax; it is then an extrapolation, not achievable peak SPL.
  const mm=id=>Math.max(...cases.get(id).map(r=>1000*r.peakMax_m));
  assert(mm('sealed-10V')<pair().xmax && mm('over-excursion')>pair().xmax);
  near(mm('over-excursion'),10*mm('sealed-10V'));
});

test('nominal, complex terminal power and coil loss are distinct; filters and wiring matter',()=>{
  const at=id=>cases.get(id).find(r=>r.frequency_Hz===100);
  const p=at('parallel'),s=at('series'),a=at('sealed-10V');
  near(mag(a.terminalVoltage_V)**2/4,25);
  assert(Math.abs(a.terminalActive_W-25)>1);
  assert(Math.abs(a.coilReLoss_W-a.terminalActive_W)>.01);
  for(const row of [a,p,s,at('filtered'),at('sealed-2S2P'),at('vented-2S2P')]){
    const [v,w]=row.terminalVoltage_V,[i,j]=row.current_A;
    near(row.terminalActive_W,v*i+w*j);
    near(row.coilReLoss_W,row.heads.reduce((sum,h)=>sum+h.coilReLoss_W,0));
    near(row.energy.residual_W,0);
  }
  near(mag(s.terminalVoltage_V),10);near(mag(p.terminalVoltage_V),10);
  near(mag(s.heads[0].voltage_V),5);near(mag(p.heads[0].voltage_V),10);
  near(p.spl_dB-s.spl_dB,step);
  assert(mag(at('filtered').terminalVoltage_V)<9);
});

test('coherent exterior sum including the leak and port, on axis, off axis and near cancellation',()=>{
  for(const [id,rows] of cases){
    for(const row of rows){
      const terms=row.heads.map(h=>h.pressure_Pa);
      const sum=terms.reduce(plus,[0,0]);
      phasor(sum,row.conePressure_Pa);
      phasor(plus(plus(sum,row.leakPressure_Pa),row.portPressure_Pa??[0,0]),row.pressure_Pa);
      near(row.spl_dB,db(mag(row.pressure_Pa)/20e-6));
      if(id==='opposed')assert(mag(sum)<.01*terms.map(mag).reduce((a,b)=>a+b));
    }
  }
  const a=cases.get('parallel').at(-2),b=cases.get('angled').at(-2);
  phasor(a.volumeFlow_m3_s,b.volumeFlow_m3_s);
  assert(Math.abs(b.spl_dB-a.spl_dB)>.1);
});

test('environment only: 2π/4π and inverse range at identical flow; no new acoustic loading',()=>{
  const ref=cases.get('parallel').map(t=>({f:t.frequency_Hz,spl:t.spl_dB}));
  const a=fields.solve(ref,{outdoor:'free',distance:1,speed:343});
  const b=fields.solve(ref,{outdoor:'ground',distance:2,sourceHeight:0,micHeight:0,speed:343});
  for(const [i,r] of a.rows.entries()){
    const t=b.rows[i];
    near(r.base,ref[i].spl);
    near(r.free-r.ground,-step,rules.point_difference_dB,0);
    near(t.free-r.free,-step,rules.point_difference_dB,0);
    near(t.ground-r.ground,-step,rules.point_difference_dB,0);
    near(r.ground,r.base);
    near(r.car,r.base);
    near(r.outdoor,r.free);
    near(t.outdoor,t.ground);
  }
});

test('cabin estimate is frequency, volume and leak dependent with a limit; correction is bounded by data',()=>{
  const f0=343/6,ref=[15,20,40,f0,100].map(f=>({f,spl:90}));
  for(const vol of [3,4.2])for(const leak of [0,12]){
    const a=fields.solve(ref,{speed:343,car:'estimate',carLength:3,carVolume:vol,leakHz:leak});
    near(a.carLimit,f0);
    for(const r of a.rows){
      if(r.f>=f0){assert.equal(r.car,null);continue}
      // Absolute cavity pressure for the same injected flow. Divide by the
      // reference 2π point pressure. These are a check of the estimate only.
      const rho=1.2,Q=.01,C=vol/(rho*343**2);
      const pc=Q/(tau*C*Math.hypot(r.f,leak)),p1=rho*r.f*Q;
      near(r.car-r.base,db(pc/p1));
    }
  }
  const correction={kind:'correction',unit:'dB',name:'synthetic',conditions:{},
    points:[{f:20,db:5},{f:40,db:3}]};
  const a=fields.solve(ref,{car:'correction',correction});
  assert.deepEqual(Array.from(a.rows,r=>r.car),[null,95,93,null,null]);
  const missing=fields.solve(ref,{car:'difference'});
  assert(missing.rows.every(r=>r.car===null));
});

// Exercise the *shipped* UI function with a minimal host and the real
// preparation, wiring and legacy projection. Only repository JS is evaluated.
const ui=source('ui/preview.01.inc.js');
const start=ui.indexOf('function environmentInput15(){'),end=ui.indexOf('/*@iris:room*/',start);
assert(start>=0 && end>start);
function displayed(p,reference){
  const code=source('core/drivers.inc.js')+'\n;'+ui.slice(start,end)+'\n;environmentInput15()';
  return vm.runInNewContext(code,{p,ArrayProject:array,roomReference9:()=>reference,
    working:q=>inputs.prepare(q),ventClearance:()=>({})}).rows;
}
test('YT29-01 witness: 10 V at terminals for both wires; mixed, heated and filtered arrays use actual Re and |Z|',()=>{
  const four=pair();
  Object.assign(four,{h:750,py:650});
  Object.assign(four.twin21,{wire:'sp2',more:[{x:222,y:506},{x:792.5,y:506}]});
  const exact=(q,setup)=>({...q,...setup});
  for(const p of [pair(),pair('series'),four,exact(pair(),{twin21:null}),
    exact(pair(),{thermal:'hot',hotRe:6}),exact(pair(),{rs:.45,hp:24,lp:105})]){
    const q=inputs.prepare(p),project=p.twin21?array:single;
    const legacy=project.legacy(q);
    const v=displayed(p,legacy);
    const si=ema.solve(array.fromProject(p));
    // Probe an exact grid point and log-interpolated values. Never
    // substitute pre-filter source voltage for actual terminal voltage.
    for(const hz of [10,20,40,63,100,100.1,160,300]){
      const u=Math.log10(hz/10)*256,i=Math.floor(u),t=u-i;
      const a=si.rows[i],b=si.rows[i+1],row=v[Math.round((hz-10)*10)];
      const lerp=(x,y)=>x+(y-x)*t;
      near(row.terminal,lerp(mag(a.terminalVoltage_V),mag(b.terminalVoltage_V)));
      near(row.spl,lerp(a.spl_dB,b.spl_dB));
      if(!p.rs&&!p.hp&&!p.lp)near(row.terminal,10);
    }
  }
});
test('do not apply a second array ratio to already prepared isobaric coils',()=>{
  for(const isobaric of ['parallel','series']){
    const p={...pair(),twin21:null,isobaric};
    const re=inputs.prepare(p).re;
    near(re,isobaric==='parallel'?2:8);
    // A synthetic resistive reference isolates the projection, not a PR or pair solver.
    const ref={rows:[10,300].map(f=>({f,power:100/re,z:re,phase:0,spl:90}))};
    near(displayed(p,ref)[900].terminal,10);
  }
});
