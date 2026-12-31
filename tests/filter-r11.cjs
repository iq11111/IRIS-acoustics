// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {stimulus}=require('../src/core/transducer.cjs');
const pi=Math.PI;
function near(a,b,t=2e-12){
  assert.ok(Math.abs(a-b)<=t,`${a} != ${b}, tol ${t}`);
}
const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
const abs=h=>Math.hypot(...h);
function angle(h,g=[1,0]){
  return Math.atan2(h[1]*g[0]-h[0]*g[1],h[0]*g[0]+h[1]*g[1]);
}
// Independent first-order complex poles, not the production real biquads.
function oracle(f,fc,n,hp){
  let h=[1,0],delay=0;
  for(let j=0;j<n;j++){
    const theta=pi/2+pi*(2*j+1)/(2*n),a=-Math.cos(theta),b=f/fc-Math.sin(theta);
    const w=a*a+b*b;
    h=mul(h,hp?[b*f/fc/w,a*f/fc/w]:[a/w,-b/w]);
    delay+=a/w/(2*pi*fc);
  }
  return {h,delay};
}
const gd=(fn,f,d=f*1e-5)=>-angle(fn(f+d),fn(f-d))/(4*pi*d);
for(const hp of [false,true])for(let n=1;n<=4;n++)test((hp?'HP ':'LP ')+n,()=>{
  const fc=80,run=f=>stimulus(f,hp?fc:0,hp?0:fc,{hpOrder:n,lpOrder:n});
  near(abs(run(0)),hp?0:1);
  near(abs(run(1e140)),hp?1:0);
  near(20*Math.log10(abs(run(fc))),-3.010299956639812);
  near(Math.cos(angle(run(fc))-(hp?1:-1)*n*pi/4),1);
  for(const r of [.25,.5,1,2,4]){
    const f=r*fc,{h,delay}=oracle(f,fc,n,hp);
    run(f).forEach((v,i)=>near(v,h[i]));
    near(angle(run(f),h),0);near(gd(run,f),delay,1e-11);
  }
  const a=hp?.001:1000;
  near(20*Math.log10(abs(run(fc*a))/abs(run(fc*a*(hp?.5:2)))),n*6.020599913279624,4e-6);
});
test('all cascades, unity, defaults and invalid inputs',()=>{
  for(let hpOrder=1;hpOrder<=4;hpOrder++)for(let lpOrder=1;lpOrder<=4;lpOrder++){
    const opt={hpOrder,lpOrder};
    assert.deepEqual(stimulus(90,0,0,opt),[1,0]);
    const run=f=>stimulus(f,25,200,opt);
    for(const f of [10,25,80,200,400]){
      const a=oracle(f,25,hpOrder,true),b=oracle(f,200,lpOrder,false);
      mul(a.h,b.h).forEach((v,i)=>near(run(f)[i],v));
      near(gd(run,f),a.delay+b.delay,1e-10);
    }
  }
  for(const n of [null,0,1.5,5,NaN,Infinity,'2'])for(const k of ['hpOrder','lpOrder'])
    assert.throws(()=>stimulus(30,25,200,{[k]:n}),/BUTTERWORTH_ORDER/);
  for(const v of [-1,Infinity,NaN])for(let i=0;i<3;i++){
    const args=[30,25,200];args[i]=v;assert.throws(()=>stimulus(...args),/FREQUENCY/);
  }
});
for(const kind of ['sealed','vented'])test(kind+' SI: phase, GD, voltage, SPL and passive Z',()=>{
  const m=require('../src/core/'+kind+'.cjs'),x=structuredClone(require('../examples/'+kind+'.json'));
  x.frequencies_Hz=[10,24.999,25,25.001,99.999,100,100.001,199.999,200,200.001,500];
  const off=m.solve(x);
  Object.assign(x.source,{hp_Hz:25,lp_Hz:200});
  const old=m.solve(x);
  Object.assign(x.source,{hpOrder:2,lpOrder:2});
  assert.deepEqual(m.solve(x).rows,old.rows);
  for(const [hpOrder,lpOrder] of [[1,4],[4,1],[2,3],[3,2]]){
    Object.assign(x.source,{hpOrder,lpOrder});
    const s=m.solve(x);
    assert.deepEqual(s.volume,off.volume);
    for(const k of ['fc_Hz','fb_Hz','qtc'])assert.equal(s.alignment[k],off.alignment[k]);
    for(const i of [2,5,8]){
      const u=off.rows[i],v=s.rows[i],f=v.frequency_Hz;
      const a=oracle(f,25,hpOrder,true),b=oracle(f,200,lpOrder,false),h=mul(a.h,b.h);
      for(const k of ['sourceVoltage_V','pressure_Pa','current_A','displacement_m'])
        mul(u[k],h).forEach((z,j)=>near(v[k][j],z));
      near(v.spl_dB-u.spl_dB,20*Math.log10(abs(h)));
      near(v.delay_s-u.delay_s,a.delay+b.delay,1e-10);
      near(v.coilReLoss_W,u.coilReLoss_W*abs(h)**2);
      assert.deepEqual(v.impedance_ohm,u.impedance_ohm);
    }
  }
  x.source.hpOrder=0;assert.throws(()=>m.solve(x));
});
for(const name of ['ema-four','bp4','bp6-series','pr-single','iso-sealed','qw-drive','qw-smooth','horn-front'])
  test(name+': single application to complex source, field and no effect on Z',()=>{
    const x=structuredClone(require('../examples/'+name+'.json')),id=x.schema.split('.')[1];
    const engine=id==='ema'?require('../src/modules/box-ema.cjs').setup():require('../src/core/'+id+'.cjs');
    Object.assign(x.source,{hp_Hz:0,lp_Hz:0});
    const before=engine.solve(x);
    Object.assign(x.source,{hp_Hz:25,lp_Hz:200,hpOrder:3,lpOrder:1});
    const after=engine.solve(x);
    const read=r=>r.response?[r.response.electrical.applied_V,r.response.field.sum_Pa,r.response.electrical.impedance_ohm]:
      [r.sourceVoltage_V,r.pressure_Pa,r.impedance_ohm];
    assert.equal(after.rows.length,x.frequencies_Hz.length);
    after.rows.forEach((r,i)=>{
      const f=x.frequencies_Hz[i],h=mul(oracle(f,25,3,true).h,oracle(f,200,1,false).h);
      const u=read(before.rows[i]),v=read(r);
      for(const j of [0,1])mul(u[j],h).forEach((val,k)=>near(v[j][k],val,2e-11));
      u[2].forEach((val,k)=>near(v[2][k],val,2e-11));
    });
    x.source.lpOrder=4.1;
    assert.throws(()=>engine.solve(x));
  });
