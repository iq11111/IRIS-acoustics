// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const wave=require('../src/core/waveguide.cjs'),plan=require('../src/core/wave-plan.cjs');
const adapter=require('../src/core/wave-project.cjs');
const {flow,span,rect}=require('./wave-fixture.cjs');
const {sample}=require('./qw-front-fixture.cjs');
const {layout}=require('./rogozhin-fixture.cjs');
const source=fs.readFileSync(path.join(__dirname,'../src/ui/plot.01.inc.js'),'utf8');
const panel=vm.runInNewContext(source.slice(source.indexOf('const QwPanel21='),source.indexOf('const summary=(q,r)'))+'\nQwPanel21');
function near(a,b,t=1e-9){assert(Number.isFinite(a)&&Math.abs(a-b)<=t,a+' vs '+b)}

test('Ideal pressure release: geometric vs effective length, independent modal roots',()=>{
  for(const delta of [0,.015]){
    const spec=flow(0,[span(1.715-delta,rect())],[13,44,92,148,165]);
    spec.end.extension_m=delta;
    const result=wave.solve(spec),p=plan.prepare(spec);
    near(result.geometry.length_m,1.715-delta);
    near(result.geometry.effective_m,1.715);
    near(result.quarterScale_Hz,50);
    for(const hz of [50,150]){
      const d=f=>wave.load(p,f).D[0];
      near(d(hz),0);
      assert(d(hz-.001)*d(hz+.001)<0);
    }
  }
});
test('Loaded projects: centreline, mirrors, speed, closed end to outer plane and distinct Z peak',()=>{
  for(const {q,g,goal} of [sample('edge'),sample('before'),sample('before',true),layout(),layout(undefined,{speed:350})]){
    const r=adapter.project(q,g),v=panel.values(q,g,r);
    const L=g.path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-g.path[i].x,p.z-g.path[i].z),0);
    near(L,goal?goal.L:3000,1e-7);
    near(v.length,L,1e-7);near(r.leff,L,1e-7);
    near(v.quarter,q.speed*250/L);near(v.three,q.speed*750/L);
    assert.equal(v.peak,r.lineHz);assert(Math.abs(v.peak-v.quarter)>.01);
  }
});
test('No stale frequencies for inconsistent, missing or invalid results',()=>{
  const {q,g}=layout(),r=adapter.project(q,g);
  for(const other of [null,{...g,error:true},{...g,length:NaN},{...g,length:0}])assert.equal(panel.values(q,other,r),null);
  assert.equal(panel.values({...q,fold:'bh'},g,r),null);
  for(const bad of [null,{...r,lengthMm:g.length+1},{...r,quarter:Infinity}]){
    const v=panel.values(q,g,bad);
    assert.equal(v.length,g.length);
    for(const key of ['quarter','three','peak'])assert.equal(v[key],null);
  }
  assert.equal(panel.values(q,g,{...r,lineHz:null}).peak,null);
});
