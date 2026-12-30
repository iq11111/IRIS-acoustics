// SPDX-License-Identifier: AGPL-3.0-only
// Run directly with node --test tests/qw-front.cjs. No browser, network or compiler.
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('./qw-front-fixture.cjs'),{near,vector,sample,refs}=C;
const F=require('../src/geometry/qw-front.cjs'),A=require('../src/core/wave-project.cjs');
const W=require('../src/core/waveguide.cjs'),oracle=require('./wave-oracle.cjs');
const {hash}=require('../tools/q0/jobs.cjs');
function blocked(fn,code){
  assert.throws(fn,e=>(assert.equal(e.code,code,e.stack),true));
}
test('D28-55 | frozen dimensions, inventory by solid slabs and actual driver coordinates',()=>{
  assert.equal(hash(fs.readFileSync(path.join(__dirname,'qw-front-reference.json'))),
    '88577d4789be7413482dc056f11da7b11512b4e76597ab7d67a236cda9aacd0a');
  for(const [id] of C.feeds)for(const flip of [true,false]){
    const {q,g,goal,input}=sample(id,flip);
    C.checkBody(W.solve(input),goal);
    const b=F.aperture(q);
    near(b.h,q.h-2*q.t);near(b.hi-b.lo,b.w);near(b.x,goal.mouth[0]*1000);
    const raw=structuredClone(q);
    raw.boards=raw.boards.reverse().map(({x1,z1,x2,z2})=>({x1:x2,z1:z2,x2:x1,z2:z1}));
    const immutable=JSON.stringify(raw);
    const g2=F.geometry(raw);
    near(g2.net,g.net);near(g2.tap,g.tap);
    assert.deepEqual(g2.path,g.path);
    F.verify(raw,g2);
    assert.equal(JSON.stringify(raw),immutable);
    // Locate the actual point by abscissa on the documented, adjacent run.
    const {axis,index,tap}=goal;
    const prev=goal.lengths.slice(0,index).reduce((v,d)=>v+d*1000,0);
    const part=(tap-prev)/1000/goal.lengths[index];
    assert(part>=0&&part<=1);
    vector([g.tap29.x,g.tap29.z],axis[index].map((x,i)=>x*(1-part)+axis[index+1][i]*part));
    assert.equal(q.driverWall29,goal.normal[2]?'front':goal.normal[0]===-1?'left':'right');
  }
});
test('D28-55 | four-run positions, shifted feed and a changed wall are different physics',()=>{
  const a=sample('before'),b=sample('after'),c=sample('side-return');
  const first=A.project(a.q,a.g),second=A.project(b.q,b.g);
  assert.equal(first.wave.quadrature,'edge-refined-gl6');
  for(const [k,d] of [['lengthMm',a.goal.L],['net',a.goal.net_m3*1000],['quarter',a.goal.Hz]]){
    near(first[k],d);near(second[k],d);
  }
  assert.equal(first.rows.length,513);
  assert(first.rows.some((r,i)=>Math.abs(r.phase-second.rows[i].phase)>30));
  assert(first.rows.some((r,i)=>Math.abs(r.db-second.rows[i].db)>3));
  assert(first.rows.some((r,i)=>Math.abs(r.z-second.rows[i].z)>1));
  const x=F.geometry({...a.q,x:240});
  near(x.tap-a.g.tap,10);
  near(c.g.tap,1831.5);
});
test('D28-55 | both mirror pairs, reversed acoustic path relative to fixed cabinet, physical phase',()=>{
  for(const id of ['edge','before','after','outer']){
    const {q,g}=sample(id,false,{angle:21}),b=sample(id,true,{angle:-21}),c=sample(id,true,{angle:21});
    const L=A.project(q,g),R=A.project(b.q,b.g),fixed=A.project(c.q,c.g);
    assert(L.rows.some((a,i)=>Math.abs(a.spl-fixed.rows[i].spl)>.1));
    for(const [i,row] of L.rows.entries()){
      const other=R.rows[i],tol=refs.tolerance;
      for(const [k,e] of Object.entries({f:tol.hz,spl:tol.dB,db:tol.dB,air:tol.airPeak,exc:tol.mmPeak,
          z:tol.ohm,power:tol.watts,gd:1e-6}))near(row[k],other[k],e,id+' '+k+' @ '+row.f);
      for(const k of ['phase','zPhase']){
        const d=(row[k]-other[k])*Math.PI/180;
        near(Math.atan2(Math.sin(d),Math.cos(d))*180/Math.PI,0,tol.phaseDeg);
      }
    }
  }
});
test('D28-55 | variable width, depth, t and height. No shortcut, no double wall volume',()=>{
  const base=sample('before').q;
  let cases=0;
  for(const nested of [false,true])for(const flip of [false,true])for(const [w,h,d,t,m,gap] of [
    [1100,410,900,18,180,215],[1250,500,1134,24,215.5,260.375],[1321.75,470.5,975,16,242.25,275.125]]){
    const q=F.design({...base,w,h,d,t,x:flip?w-230:230},{nested,flip,width:m,gap});
    const {length,segs,segments,gross,wood,net}=F.geometry(q);
    const W=w-2*t,H=h-2*t,D=d-2*t;
    const e=(W-m-2*t)/2;
    // Board lengths in Z and X from the actual strip cutting schedule.
    const stock=nested?2*(D-2*gap-t)+(D-gap-t)+(W-e-(e-t)/2):D-gap;
    near(wood,stock*t*H/1e6,refs.tolerance.litres);
    near(gross,W*D*H/1e6);
    near(net,(W*D-stock*t)*H/1e6-q.disp,refs.tolerance.litres);
    const integrate=a=>a.reduce((v,b)=>v+b.area*b.len/1e4,0);
    const passage=m*H*t/1e6;
    near(integrate(segs)-passage,net+q.disp,refs.tolerance.litres);
    near(integrate(segments)-passage,net,refs.tolerance.litres);
    near(length,segments.reduce((v,b)=>v+b.len,0));
    near(segments.at(-1).len,t);
    cases++;
  }
  assert.equal(cases,12);
});
test('D28-55 | reject unsupported enclosure, collision, damaged topology and stale output',()=>{
  const {q,g}=sample('edge');
  const invalid=(changes,code)=>blocked(()=>F.geometry({...q,...changes}),'FRONT_'+code);
  for(const delta of [{vent:true},{fold:'bh'},{flare:'wide'},{free:false},{shape29:{}},{horn:true}])
    invalid(delta,'QW_ONLY');
  for(const delta of [{twin21:{}},{isobaric:'series'},{mount:'flush'},{driverWall29:'top'},{contour29:{}}])
    invalid(delta,'DRIVER');
  for(const delta of [{stiffeners:[{}]},{brace:.6},{foam20:{}},{fill:'3'}])invalid(delta,'BARE');
  for(const delta of [{x:NaN},{cut:0},{diam:240},{depth:-3},{disp:-1}])invalid(delta,'DIMENSIONS');
  for(const delta of [{exitX:0},{exitZ:1},{boards:[]},{walls:[{}]},{boards:[{...q.boards[0],x2:q.boards[0].x2+.1}]}])
    invalid(delta,'LAYOUT');
  invalid({x:100},'EDGE');invalid({x:375},'OVERLAP');invalid({cut:300},'BASKET');
  invalid({driverWall29:'right',x:400,depth:241},'BASKET');
  invalid({driverWall29:'right',x:400,ventMin:41},'DEPTH');
  invalid({disp:110},'DISPLACEMENT');
  for(const [width,gap,code] of [[8,120,'INPUT'],[Infinity,120,'INPUT'],[120,800,'INNER'],[540,100,'INNER']])
    blocked(()=>F.design(q,{width,gap,nested:true,flip:false}),'FRONT_'+code);
  const mid=sample('before');
  invalid({boards:[...mid.q.boards,mid.q.boards[0]]},'LAYOUT');
  const stale=[v=>v.mouth.x++,v=>v.tap++,v=>v.net--,v=>v.segs[0].area++,v=>v.segments[1].len--,
    v=>v.segments[2].area++,v=>v.path[2].z++,v=>v.feed3e.u_mm++,v=>v.tap29.x++,v=>v.frontR3.index++];
  for(const edit of stale){
    const copy=structuredClone(g);edit(copy);
    blocked(()=>A.fromEffective(q,copy,[30]),'FRONT_STALE');
  }
  blocked(()=>A.fromEffective({...q,x:195},g,[30]),'FRONT_STALE');
  assert.throws(()=>A.fromEffective({...q,exitSide:'left'},g,[30]));
  assert.throws(()=>A.fromEffective(q,{...g,tap29:null},[30]));
});
test('D28-55 | exposure window near the disk rim. Old quadrature fails independent pressure bound',()=>{
  const {input}=sample('outer');
  const old=structuredClone(input);
  old.listener.quadrature='v29-gl6';
  old.frequencies_Hz=[17,37,80,140,323];
  const y=W.solve(old);
  assert.throws(()=>oracle.check('v29-on-new-outlet',old,y),/17 Hz Pa mouth pressure/);
  const stats=oracle.check('front',input,W.solve(input));
  assert(stats.maxFraction<1);
});
test('D28-55 | actual #12 SI snapshots, both mirrors, 513 x 11 cells each',()=>{
  const baseline=require('./qw-front-p12.json');
  assert.equal(hash(fs.readFileSync(path.join(__dirname,'qw-front-p12.json'))),
    'e7f100f1dc31ef5a3af565a79e51db2d573506e15db1d49faae8438b26f83f34');
  assert.equal(baseline.release,'1550fa97e55f6dd1ff2755bab99cd09a5afa4244');
  for(const [face,snap] of Object.entries(baseline.examples)){
    const result=W.solve({...snap.input,profile:false,frequencies_Hz:Array.from({length:513},(_,i)=>10*100**(i/512))});
    const g=result.geometry;
    near(1000*g.length_m,1906.4861692737281);
    near(1000*g.tap_m,939.8685089614161);
    near(1000*g.cabinet.net_m3,161.53484251599997);
    near(343/(4*g.length_m),44.97803413526272);
    assert.deepEqual(g.outward,[face==='left'?-1:1,0,0]);
    const rows=result.rows.map(row=>{
      const {field:f,electrical:e,cone,mouth,watts}=row.response;
      return [row.frequency_Hz,f.relative_dB,f.spl_dB,Math.hypot(...e.impedance_ohm),cone.displacementPeak_m*1000,
        mouth.peak_m_s,watts.coilRe_W,f.transferPhase_rad*180/Math.PI,f.delay_s*1000,
        Math.hypot(...row.tapZ_Pa_s_m3)/1000,e.impedancePhase_rad*180/Math.PI].map(v=>v.toFixed(6).replace('.',',')).join(';');
    });
    assert.equal(hash(rows.join('\n')),snap.rowsSHA256,face);
  }
});
