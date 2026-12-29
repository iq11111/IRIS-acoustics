// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('../src/geometry/rogozhin.cjs'),W=require('../src/core/waveguide.cjs');
const A=require('../src/core/wave-project.cjs'),O=require('./wave-oracle.cjs'),F=require('./rogozhin-fixture.cjs');
const {comparison:T,removableLimit}=require('./rogozhin-acceptance.json');
const {uniform:u,comparison:eps}=require('./wave-acceptance.json');
const {designs}=F;
const near=(x,y,t=T.axis_mm)=>assert(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=t,x+' vs '+y+' ± '+t);
function pair(x,y,t){near(Math.hypot(x[0]-y[0],x[1]-y[1]),0,t)}
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const area=p=>Math.abs(p.reduce((s,v,i)=>{
  const w=p[(i+1)%p.length];return s+v.x*w.z-v.z*w.x
},0))/2;
test('actual divider, perpendicular clearances, saw cuts and two isolated pockets',()=>{
  for(const d of designs){
    const {q,g,input}=F.layout(d),{w,h,t}=q,a=g.rog,H=h-2*t;
    const width=w-2*t,D=q.d-2*t,channel=(D-t)/2;
    near(channel*H,d.S*100,T.area_cm2*100);
    near(g.path[0].x,t);near(g.path[0].z,t+channel/2);
    near(g.tap,d.tap);near(q.x,t+d.tap);near(q.y,h/2);
    near(g.tap29.x,q.x);near(g.tap29.z,g.path[0].z);
    near(q.exitW,channel);near(q.exitZ,g.mouth.z);near(g.mouth.x,0);
    near(g.mouth.y,q.y);near(g.mouth.z,q.d-t-channel/2);
    const X=w-t,Y=q.d-t,tip=X-q.walls[0].gap;
    let material=(tip-t)*t,dead=0;
    for(const [i,pts] of a.mitres.entries()){
      const [v,b,c,z]=pts,outer={x:X,z:i?Y:t};
      const stop={x:tip,z:q.walls[0].z+(i?1:-1)*t/2};
      const midpoint={x:(b.x+v.x)/2,z:(b.z+v.z)/2};
      // Projection of the divider corner onto the actual air face, measured
      // in the drawing plane without using the builder's angle formula.
      near(dist(stop,midpoint),channel);
      near((midpoint.x-stop.x)*(b.x-v.x)+(midpoint.z-stop.z)*(b.z-v.z),0,1e-7);
      near(dist(v,b),a.span);near(dist(c,z),a.short);
      near((dist(v,b)-dist(c,z))/2,t);
      near(v.z,outer.z);near(b.x,X);near(z.z,outer.z);near(c.x,X);
      material+=area(pts);dead+=area([c,z,outer]);
    }
    const litres=s=>s*H/1e6;
    near(g.wood,litres(material),T.volume_L);
    near(g.isolated,litres(dead),T.volume_L);
    near(g.net,litres(width*D-material-dead)-q.disp,T.volume_L);
    near(g.rog.integrated,g.net,T.volume_L);
    let length=0;
    for(const [i,b] of g.path.slice(1).entries()){
      const v=g.path[i];length+=dist(v,b);near(g.segs[i].area,d.S,T.area_cm2);
      near(Math.atan2(b.z-v.z,b.x-v.x),i*Math.PI/4,T.ratio);
      near(g.segments[i].len,dist(v,b));if(i)near(g.segments[i].area,d.S,T.area_cm2);
      const {end_m,section}=input.geometry.segments[i];
      near(end_m[0]*1000,b.x);near(end_m[2]*1000,b.z);
      near(section.height_m*1000,H);near(section.width_m*section.height_m*1e4,g.segments[i].area,T.area_cm2);
    }
    near(length,d.L);near(length,(g.net+q.disp)*1e4/d.S+t);
    const r=W.solve(input);
    near(r.geometry.cabinet.net_m3*1000,g.net,T.volume_L);
    near(r.geometry.cabinet.integratedInside_m3*1000,g.net,T.volume_L);
    near(r.geometry.tap_m*1000,d.tap);near(r.geometry.length_m*1000,d.L);
    near(r.geometry.sourceOnAxis_m[0]*1000,q.x);
    assert.deepEqual(r.geometry.outward,[-1,0,0]);
    const no=F.layout(d,{disp:0});
    near(no.g.net-g.net,q.disp,T.volume_L);
    assert.equal(no.g.segments.at(-1).area,g.segments.at(-1).area);
    assert.equal(q.x,no.q.x);
  }
});
test('real folded constant-area guide, closed injection vs third, not a clipped front mount',()=>{
  for(const [i,d] of designs.entries()){
    const {g}=F.layout(d,{disp:0});
    const refs=R.reference(g,u.c_m_s);
    if(!i){
      for(const [j,m] of refs.entries())near(m.hz,u.modes_Hz[j],T.frequency_Hz);
      near(refs[1].coupling,0,T.ratio);
    }
    for(const [j,t] of [0,1/3].entries()){
      const q=F.ideal(i,t),v=W.solve(q);
      for(const [k,row] of v.rows.entries()){
        near(v.geometry.tap_m*1000,t*d.L);
        const phase=2*Math.PI*row.frequency_Hz/u.c_m_s*d.L/1000;
        const fact=row.response.flowRatio;
        pair(fact,[Math.cos(phase*t)/Math.cos(phase),0],T.ratio);
        if(!i)near(fact[0],u.ratio[k][j],T.ratio);
        assert.equal(row.response.field,null);
      }
    }
  }
  const f=[343/12,85.75,343*5/12],a=W.solve(F.ideal(0,0,f)),b=W.solve(F.ideal(0,1/3,f));
  for(const row of a.rows)assert(row.status==='pole'&&row.response===null);
  assert.deepEqual(b.rows.map(r=>r.status),['pole','limit','pole']);
  pair(b.rows[1].response.flowRatio,[removableLimit,0],T.ratio);
  const giant=F.layout({...designs[0],L:1400,h:800,S:1390,tap:260},{diam:124,cut:100,depth:70});
  assert.deepEqual(R.reference(giant.g,343).map(o=>o.n),[1,3]);
});
test('loaded node at 85.75 Hz: use terminal load for reflection and absolute pressure/flow at the node',()=>{
  const q=F.layout(designs[0],{disp:0,loss:0},[85.75]).input;
  const v=W.solve(q).rows[0],p=v.response,o=O.full(q,O.model(q),85.75);
  // A radiating mouth and voltage drive differ from an ideal pressure
  // release with prescribed Q. The rigid stub is a quarter wave here.
  // Do not form reflection from two near-zero solved fields or use their
  // unstable phases. Independent terminal load is nonzero.
  pair(v.reflection,o.reflection,T.ratio);pair(v.mouthReflection,o.reflection,T.ratio);
  pair(p.tap.pressure_Pa,[0,0],eps.atol.Pa);pair(p.tap.pressure_Pa,o.inlet,eps.atol.Pa);
  pair(p.mouth.flow_m3_s,[0,0],eps.atol.m3_s);pair(p.mouth.flow_m3_s,o.um,eps.atol.m3_s);
  pair(p.field.sum_Pa,o.field,eps.atol.Pa);pair(p.field.sum_Pa,o.direct,eps.atol.Pa);
  pair(p.electrical.impedance_ohm,o.ze,eps.atol.ohm);
  near(p.watts.systemResidual_W,0,eps.residual_W);
  assert(O.abs(p.field.sum_Pa)>.1&&O.abs(p.tap.source_m3_s)>1e-4);
});
test('finite driver results, independent complex endpoints, common grid, v29 round trip',()=>{
  const r=O.counters();
  for(const {id,input} of F.jobs()){
    const a=W.solve(input);O.check(id,input,a,r);
    assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(W.solve(JSON.parse(JSON.stringify(input))))));
  }
  for(const d of designs){
    const {q,g}=F.layout(d),out=A.project(q,g),saved=JSON.parse(JSON.stringify(q));
    assert.equal(out.rows.length,513);assert.equal(out.wave.engine,'waveguide.qw/1');
    assert.deepEqual(out,A.project(saved,R.geometry(saved)));
    const changed=F.layout({...d,tap:d.L*.25});
    assert.notDeepEqual(out.rows,A.project(changed.q,changed.g).rows);
    assert.throws(()=>A.fromEffective(changed.q,g));
    assert.equal(g.net,changed.g.net);
  }
  assert.equal(r.cases,24);console.log('Rogozhin endpoint comparison',JSON.stringify(r));
});
test('reject impossible geometry, reserved channels and contaminated layouts without editing input',()=>{
  const d=designs[0],b=F.source(),{q}=F.layout(),pin=JSON.stringify(q);
  function reject(change,code){
    assert.throws(()=>R.design(b,{...d,...change}),{code})
  }
  reject({tap:0},'POSITION');reject({tap:d.L*.55},'POSITION');reject({tap:NaN},'POSITION');
  reject({S:0},'INPUT');reject({S:Infinity},'INPUT');reject({L:-1},'INPUT');
  reject({S:150},'DEPTH');reject({t:48,S:100},'MITRE');reject({h:185},'HEIGHT');
  reject({t:2},'SIZE');reject({h:3001},'SIZE');reject({L:90,tap:45},'SIZE');reject({L:8200},'SIZE');
  for(const patch of [{fold:'bh'},{mount:'rear'},{driverWall29:'left'},{isobaric:'series'},{twin21:{}},
     {contour29:{}},{shape29:{}},{exitZ:0},{exitSide:'right'},{exitW:15},{free:true},{flare:'flat'},
     {walls:[]},{walls:[{z:q.d/2,gap:201}]},{boards:[{}]},{stiffeners:[{}]},{brace:.5},{disp:400},
     {disp:-1},{y:q.y+.5},{x:q.t},{depth:400},{cut:0},{vent:true},{activePR25:true},{foam20:{}},{fill:'2'},{fill:'4'}]){
    assert.throws(()=>R.geometry({...q,...patch}),RangeError);
  }
  for(const {input,reason,path} of F.guards())assert.throws(()=>W.solve(input),{code:reason,path});
  const reversal=F.layout().input;
  reversal.geometry.segments[1].end_m=reversal.geometry.origin_m.slice();
  assert.throws(()=>W.solve(reversal),{code:'BACKTRACK',path:'geometry.segments.1'});
  assert.equal(JSON.stringify(q),pin);
  assert(!R.has({...q,flare:'flat'}));
  const demo=F.source({diam:316,cut:272,depth:192,disp:3,h:410,t:18,sd:490});
  const choice=R.start(demo),start=R.design(demo,choice);
  near(choice.S,706.86,T.area_cm2);near(R.geometry(start).clear,15);
  assert.throws(()=>R.design(demo,{...choice,S:490}),{code:'DEPTH'});
});
