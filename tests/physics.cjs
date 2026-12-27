'use strict';
// node tests/physics.cjs [path/to/IRIS.html]
// Only load a trusted local build. vm here isolates the script globals, not hostile code.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = process.argv[2] || path.resolve(__dirname, '../dist/IRIS-' + require('../layout.json').preview.release + '.html');
const html = fs.readFileSync(source, 'utf8');
function loadSolvers() {
  const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), m => m[1]);
  function script(part) {
    return scripts.find(s => s.includes(part)) || assert.fail('Missing script ' + part);
  }
  function between(start, stop) {
    const a = html.indexOf(start);
    const b = html.indexOf(stop, a);
    assert.ok(a >= 0 && b > a, 'Missing code boundary ' + start + ' / ' + stop);
    return html.slice(a,b);
  }
  return vm.runInNewContext([
    script('const DW29='),
    between('const Room9=(()=>{','\n})();')+'\n})();',
    script('function simulate(p) {'),
    script('function simulateHorn(p) {'),
    script('const Maze='),
    script('function simulateLine(p,g) {'),
    between('function noGeo26(t,a)','const helpOrtho27='),
    between('function bp22Name(q)','function bp22Switch(order)'),
    between('function bp29Ribs(q,front)','function bp29Conflict(q)'),
    between('function driverOffset(mount,t,f)','function seatCorrection('),
    between('function isPair(q)','function offsetLabel('),
    html.match(/^function ribSize\(r\).*$/m)[0],
    '({simulate,simulateHorn,simulateLine,Maze,Room9,bp22Solve,noGeo26,noDefault26,noWave26})'
  ].join('\n;\n'), {}, {timeout:5000,contextCodeGeneration:{strings:false,wasm:false}});
}
const {simulate,simulateHorn,simulateLine,Maze,Room9,bp22Solve,noGeo26,noDefault26,noWave26} = loadSolvers();
// Synthetic inputs corresponding to the built-in IRIS BP4/BP6 test designs.
// Dimensions in mm, volumes in litres, Sd and horn areas in cm², horn length in cm.
const q = {
  w:490, h:360, d:374, t:18, diam:265, depth:145, cut:228, x:199.5, y:166.5,
  horn:false, profile:'con', s1:240, s2:1800, len:65, vtc:1.5, vent:false,
  slot:false, sw:60, sh:106, end:.732, speed:343, airlimit:17, pd:90, pl:260, px:459, py:293,
  fs:36, qes:.46, qms:5, vas:38, re:3.4, le:.9, sd:330, xmax:13, pe:300,
  disp:2.5, brace:0, volts:2.83, ql:7, rs:0, hp:0, lp:0, angle:0, dist:1,
  portFriction:true, fill:'1', fillProfiles:{}, fillMaterial:'polyester', mount:'front',
  flange:6, driverDepth:145, refVolume:-1, isobaric:'single', isoGap:40, stiffeners:[],
  ventDia:0, ventMin:0, fold:'', walls:[], goal:38, ratio:1.5, flare:'flat',
  loss:.35, edgeOuter:'radius', edgeInner:'radius', bevelOuter:0, bevelInner:0,
  free:false, rib:false, floor:false, bend:false
};
const bandpass = order => ({...q,bp22:{order,rear:280,df:74,dr:62,lf:159,lr:231,qf:9,qr:9,pf:32,pr:32,end:.732,extra:0}});
const pr = {...q,activePR25:true, pr25:{n:1,sd:300,m:80,cms:1,add:20,q:4,x:12,disp:.5,depth:50,diam:245,cut:221,spots:[{face:'back',u:245,v:180}]}};
const vent = {...q,vent:true,px:400,py:180,pl:160};
function line(fold) {
  const p = Maze.preset({...q,fold},3);
  return simulateLine(p,Maze.structure(p));
}
const runs = {
  sealed: simulate(q),
  vented: simulate(vent),
  passive: simulate(pr),
  bp4: bp22Solve(bandpass(4)),
  bp6: bp22Solve(bandpass(6)),
  horn: simulateHorn({...q,horn:true}),
  qw: line('qw'),
  bh: line('bh')
};

// IRIS 29.1 standalone baseline (SHA-256 of ordinary HTML)
// ab172d5f8cb35d312269e5cad84d74371b50f36dd9e9967b4594fd7b8c2ce61f
// Synthetic regression points, not measurement data or third-party reference curves.
// [net L, F3 Hz, then dB, |Z| Ω, phase °, delay ms, peak excursion mm, air m/s
// at grid indices 160, 256, 384 (42.17, 100 and 316.23 Hz)]. Never update on test run.
const snapshots = {
  sealed: [47.218448, 67.9708014,
    -7.0488933, 16.289878, 97.290158, 3.883706, 1.0851556, 0,
    -1.0584571, 4.9062772, 44.9950156, 1.6079818, 0.3846083, 0,
    -0.2461453, 3.563717, -13.6368502, 0.4049909, 0.0422365, 0],
  vented: [46.1906194, 37.0615948,
    0.5460846, 4.9734936, 176.1882197, 17.9415995, 0.4230885, 3.6857609,
    1.1394947, 4.8332214, 48.6125468, 1.9822028, 0.4079795, 0.2938846,
    -0.0443941, 3.5443203, -13.8509922, 0.4049953, 0.0425194, 0.008119],
  passive: [46.718448, 48.9434298,
    -3.9458817, 9.8082435, 108.025322, 7.1905824, 0.9870727, 0,
    -0.1977467, 4.7632956, 41.7419577, 1.6582109, 0.4054363, 0,
    -0.2103586, 3.5445511, -15.2547695, 0.3873567, 0.042506, 0],
  bp4: [44.5384887, 40.2838655,
    -2.830837, 8.5451063, 59.1256474, 10.9907952, 0.9416732, 3.616628,
    -4.3000161, 11.4938603, -97.9936774, 4.5312978, 0.4650696, 1.2877895,
    -28.2888103, 3.5400017, 167.6206631, 0.4318034, 0.0442787, 0.0257279],
  bp6: [43.7649406, 39.5167303,
    0.1455735, 6.7786138, 107.8957395, 22.489409, 0.6899379, 3.7818118,
    -6.6248802, 12.4693123, -94.941092, 4.7470093, 0.4644737, 1.2861394,
    -31.5895936, 3.5400153, 166.7677588, 0.4473378, 0.0443116, 0.0257471],
  horn: [47.218448, 50.9594154,
    -5.2502532, 29.0056079, 93.409703, 4.675393, 1.1892774, 0.0655128,
    5.3561877, 4.1927242, 27.5068913, 2.4920126, 0.3473557, 0.0936888,
    11.7238965, 3.7246469, 126.0905184, 4.1562451, 0.0382929, 0.0617319],
  qw: [108.3105423, 33.7894311,
    1.5136606, 5.9762968, 111.3215656, 15.7072299, 0.7843661, 0.6147813,
    2.2360384, 4.1309713, -13.8608173, 11.269298, 0.3073348, 0.2851499,
    2.5492419, 3.5620998, -28.0890851, 3.8225188, 0.0444329, 0.0438046],
  bh: [165.0064351, 32.0004554,
    1.4608868, 7.0781037, 99.9088681, 12.7984035, 0.9278256, 0.3066505,
    0.0463002, 5.6831643, 105.6074016, 13.7330039, 0.4339726, 0.1439136,
    -0.8774813, 3.5479844, -12.1780802, -0.0062745, 0.0450399, 0.0079297],
};

let comparisons = 0;
// Absolute tolerance in each field's units. 1e-6 for rounded snapshots, 1e-8 for identities.
// These are computational checks only. They say nothing about manufacturing tolerances,
// driver nonlinearity or measured in-room response.
function near(key, actual, target, eps=1e-8) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual-target) <= eps,
    key + ': expected ' + target + ' ±' + eps + ', got ' + actual);
  comparisons++;
}
for (const [k, expected] of Object.entries(snapshots)) {
  const r = runs[k];
  assert.equal(r.rows.length,513,k);
  near(k+' net',r.net,expected[0],1e-6);
  near(k+' F3',r.f3,expected[1],1e-6);
  let n = 2;
  for (const i of [160,256,384]) {
    for (const field of ['db','z','phase','gd','exc','air']) {
      near(k+'['+i+'] '+field,r.rows[i][field],expected[n++],1e-6);
    }
  }
  for (const [i,row] of r.rows.entries()) {
    const id = k+'['+i+']';
    near(id+' Hz',row.f,10*100**(i/512));
    for (const field of ['spl','db','z','gd','phase','exc','air','power']) {
      assert.ok(Number.isFinite(row[field]), id+' '+field);
    }
    assert.ok(row.z>=q.re && row.exc>=0 && row.air>=0,id);
    // Coil heat in watts, not total active input power.
    near(id+' Joule',row.power,q.re*(q.volts/row.z)**2);
  }
  console.log('ok',k,'513 bins, net',r.net.toFixed(4),'L, F3',r.f3.toFixed(4),'Hz');
}

// Closed box without leakage, absorption, crossover or voice-coil inductance.
// Independent 2nd-order solution in SI; damping and motional impedance from T/S.
const rho = 1.204, c = 343, tau = 2*Math.PI;
const volume = .454*.324*.338-.0025;
const ideal = simulate({...q,fill:'0',le:0,x:245,y:180});
const ws = tau*36, wc = ws*Math.sqrt(1+.038/volume);
const qts = 1/(1/.46+1/5), qtc = qts*wc/ws;
const m = rho*c*c*.033**2/(.038*ws*ws);
const bl = Math.sqrt(m*ws*3.4/.46);
near('sealed net L',ideal.net,volume*1000);
near('sealed Fc',ideal.fc,wc/tau);
near('sealed Qtc',ideal.qtc,qtc);
near('sealed Qts',ideal.qts,qts);
for (const row of ideal.rows) {
  const w = tau*row.f, t=w/wc;
  const y = 5*(w-wc*wc/w)/ws;
  const motional = 3.4*5/.46/(1+y*y);
  near('sealed Z '+row.f,row.z,Math.hypot(3.4+motional,motional*y));
  const denom = Math.hypot(1-t*t,t/qtc);
  near('sealed peak X '+row.f,row.exc,1000*Math.SQRT2*bl*2.83/(3.4*m*wc*wc*denom));
  // The on-axis idealization omits IRIS listener path and baffle corrections.
  near('sealed high-pass '+row.f,row.db,20*Math.log10(t*t/denom),.03);
}

// YT-04. Reference solution in SI for a 1 V RMS sine, lossless sealed air spring.
// No measured distortion or nonlinear displacement limit is inferred here.
const sine = volts => simulate({...q,fill:'0',le:0,x:245,y:180,volts});
const one = sine(1), raised = sine(Math.SQRT2);
for(const [i, row] of one.rows.entries()) {
  const omega=tau*row.f;
  const xrms = 1000*bl/(q.re*m*Math.hypot(wc*wc-omega*omega,omega*wc/qtc));
  const xpp = 2*Math.SQRT2*xrms;
  near('1 V RMS peak mm '+row.f, row.exc, Math.SQRT2*xrms);
  near('peak to peak mm '+row.f, 2*row.exc,xpp);
  near('voltage scaling '+row.f,raised.rows[i].exc,Math.SQRT2*row.exc);
  near('power scaling '+row.f,raised.rows[i].power,2*row.power);
}
const peak1=Math.max(...one.rows.map(r=>r.exc));
assert.ok(peak1>0);
const atLimit = sine(q.xmax/peak1);
near('voltage at one-sided Xmax',Math.max(...atLimit.rows.map(r=>r.exc)),q.xmax);
console.log('ok RMS, one-way peak, peak-to-peak and sealed Xmax voltage, 513 points');

// Helmholtz law in SI. Port wall 3 mm, baffle 18 mm, end correction 0.732D.
const tube = (d,l) => Math.PI*(d/2+.003)**2*(l-.018);
const tune = (d,l,v,speed=c) => speed/tau*Math.sqrt(Math.PI*(d/2)**2/((l+.732*d)*v));
const ventVolume = volume-tube(.09,.16);
near('vent volume',runs.vented.net,1000*ventVolume);
near('vent Fb',runs.vented.fb,tune(.09,.16,ventVolume));
for (const order of [4,6]) {
  const name = 'bp'+order;
  const result = runs[name];
  const {front,rear,fHi,peakHz} = result.bp22;
  const vf = .156*.324*.338-tube(.074,.159);
  const vr = .280*.324*.338-.0025-(order===6 ? tube(.062,.231) : 0);
  near(name+' front L',front.V,vf*1000);
  near(name+' rear L',rear.V,vr*1000);
  near(name+' front Fb',front.fb,tune(.074,.159,vf));
  near(name+' rear Fb',rear.fb,order===6 ? tune(.062,.231,vr) : 0);
  // Repeat at another air temperature/humidity equivalent. Same cavity and ducts.
  const ambient = bp22Solve({...bandpass(order),speed:343.68}).bp22;
  near(name+' speed front',ambient.front.fb,tune(.074,.159,vf,343.68));
  near(name+' speed rear',ambient.rear.fb,order===6 ? tune(.062,.231,vr,343.68) : 0);
  near(name+' upper F3',fHi,order===6 ? 67.3526061 : 95.2257380,1e-6);
  near(name+' peak',peakHz,order===6 ? 47.4003174 : 63.2093392,1e-6);
  const twice = bp22Solve({...bandpass(order),volts:5.66});
  for (const [i,row] of result.rows.entries()) {
    const id = name+'['+i+']';
    if (order===4) {
      assert.equal(row.splR,null);
      near(id+' rear flow',row.airR,0);
      near(id+' single output',row.spl,row.splF);
    } else {
      // Coherent far-field sum of independently reported port levels and phases.
      const a=10**(row.splF/20), b=10**(row.splR/20);
      const u=row.phaseF*tau/360, v=row.phaseR*tau/360;
      const x=a*Math.cos(u)+b*Math.cos(v), y=a*Math.sin(u)+b*Math.sin(v);
      near(id+' summed SPL',row.spl,20*Math.log10(Math.hypot(x,y)));
      const error = Math.atan2(y,x)-row.phase*tau/360;
      near(id+' phase rad',Math.atan2(Math.sin(error),Math.cos(error)),0);
    }
    near(id+' voltage SPL',twice.rows[i].spl-row.spl,20*Math.log10(2));
    near(id+' voltage X',twice.rows[i].exc,row.exc*2);
    near(id+' voltage W',twice.rows[i].power,row.power*4);
  }
  const invalid = bandpass(order);
  invalid.bp22.lf=400;
  assert.throws(()=>bp22Solve(invalid),/Длина трубы/);
}

// PR mass on two springs in parallel (suspension and box compliance).
const k = 1/.001+rho*c*c*.03**2/(volume-.0005);
near('PR resonance',runs.passive.fb,Math.sqrt(k/.1)/tau);
const heavy = simulate({...pr,pr25:{...pr.pr25,add:120}});
near('PR doubled total mass',heavy.fb,runs.passive.fb/Math.SQRT2);
assert.ok(Math.abs(heavy.rows[160].db-runs.passive.rows[160].db)>.1);

// Integrated conical and exponential areas, and quarter-wave frequency.
near('conical L',runs.horn.hornLitres,650*(.024+Math.sqrt(.024*.18)+.18)/3);
const exp = simulateHorn({...q,horn:true,profile:'exp'});
near('exp L',exp.hornLitres,650*(.18-.024)/Math.log(.18/.024));
for (const line of [runs.qw,runs.bh]) {
  near('quarter-wave',line.quarter,c*250/line.lengthMm);
  near('line design target',line.quarter,38,.001); // Rounded panel dimensions.
}

// ORTHO uses a separate limited-band solver. Check two frequencies and invalid geometry.
const driver = {...q,magnetDiam:130,driverDepth:115};
const ortho = noDefault26(driver,13);
const geom = noGeo26(driver,ortho);
assert.equal(geom.tight,false);
near('ORTHO net L',geom.v,43.5037404,1e-6);
const wave = noWave26(driver,geom,rho);
for (const [f,db,mm,phase] of [[40,69.7632278,1.2455926,-94.9406039],[80,96.1292535,.1505241,-171.9352016]]) {
  assert.ok(wave.limit>=f);
  const sample = wave.sample(f);
  near('ORTHO SPL '+f,sample.db,db,1e-6);
  near('ORTHO peak X '+f,sample.mm,mm,1e-6);
  near('ORTHO phase '+f,sample.phase,phase,1e-6);
}
assert.equal(noWave26(driver,noGeo26(driver,{...ortho,angle:1}),rho),null);
console.log('ok ORTHO, 40 and 80 Hz, invalid opening rejected');

// Room9 accepts SPL referenced to a half-space source at 1 m. The free-space
// pressure from the same monopole is halved. A single rigid plane at x=0
// with the source on it provides one equal, in-phase image.
const tone = {rows:[{f:40,spl:90,phase:0}]};
const point = {x:0,y:2,z:1};
const room = {w:5,d:4,h:3,speed:c,sources:[point],listener:{x:1,y:2,z:1},
  alpha:[0,1,1,1,1,1],order:1};
const direct = Room9.simulate(tone,{...room,reflections:false});
const plane = Room9.simulate(tone,room);
near('free-space SPL',direct.rows[0].spl,90-20*Math.log10(2));
near('one metre phase',direct.rows[0].phase,-360*40/c);
near('rigid plane SPL',plane.rows[0].spl,90);
near('rigid plane phase',plane.rows[0].phase,-360*40/c);
near('first room mode',plane.modes[0].f,c/10);
const oblique = plane.modes.find(m=>m.nx===1 && m.ny===1 && m.nz===1);
near('oblique room mode',oblique.f,c/2*Math.hypot(1/5,1/4,1/3));
const delayed = Room9.simulate(tone,{...room,sources:[{...point,delay:2.5}]});
near('source delay ms',delayed.rows[0].phase,-360*40*(1/c+.0025));
const both = Room9.simulate(tone,{...room,sources:[point,point],equalPower:true});
near('coherent equal total power',both.rows[0].spl,90+10*Math.log10(2));
const cancelled = Room9.simulate(tone,{...room,sources:[point,{...point,invert:true}]});
assert.ok(cancelled.rows[0].db < -180,'opposite identical sources should cancel');
console.log('ok Room9, direct, plane image, modes, delay and two-source interference');
console.log('PASS',path.basename(source), '9 enclosures + Room9,',comparisons,'numeric comparisons');

// YT-27. Independent differentiation of each saved phase curve, in degrees.
// A Lagrange polynomial on three nonuniform Hz samples also tests both ends.
let delayBins=0, wrapped=0;
for (const [name,{rows}] of Object.entries(runs)) {
  const angle=[];
  for(const [i,r] of rows.entries()) {
    if(!i){angle.push(r.phase);continue;}
    const delta=r.phase-rows[i-1].phase, rad=delta*Math.PI/180;
    if(Math.abs(delta)>180)wrapped++;
    angle.push(angle[i-1]+180/Math.PI*Math.atan2(Math.sin(rad),Math.cos(rad)));
  }
  for(const [i,r] of rows.entries()) {
    const origin=Math.min(Math.max(i-1,0),rows.length-3);
    const indices=[origin,origin+1,origin+2];
    let derivative=0;
    for(const a of indices){
      const [b,c]=indices.filter(k=>k!==a);
      const fa=rows[a].f,fb=rows[b].f,fc=rows[c].f;
      derivative+=(angle[a]-angle[i])*(2*r.f-fb-fc)/((fa-fb)*(fa-fc));
    }
    const ms=-1000*derivative/360;
    assert.ok(Math.abs(ms-r.gd)<1e-8,name+' group delay at '+r.f+' Hz, '+ms+' vs '+r.gd+' ms');
    delayBins++;
  }
}
assert.equal(delayBins,4104);
assert.ok(wrapped>0);
console.log('PASS delay', delayBins,'samples including',wrapped,'phase wraps');
