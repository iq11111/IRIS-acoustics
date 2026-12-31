// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../src/geometry/panel-response-r30.cjs');
const shell=require('../src/geometry/panel-shell-r29.cjs');
const raw=require('./panel-shell-r29.json').params;
const support='SSSS',basis={support,illustrate:true},pi=Math.PI;
function near(x,y,rel=1e-12){
 assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=rel*Math.max(Math.abs(y),1e-18),x+' vs '+y)
}
// Independent Navier double-sine modal expansion. Unit pressure. A sine
// mode is normalized to peak one, with one fourth of the plate mass.
function navier(a,b,t,E,nu,rho,N=601){
 const D=E*t*t*t/(12-12*nu*nu),mass=rho*t*a*b/4;
 function K(m,n){return D*a*b/4*((pi*m/a)**2+(pi*n/b)**2)**2}
 let w=0;
 for(let m=N;m>=1;m-=2)for(let n=N;n>=1;n-=2){
   const modalForce=4*a*b/(pi*pi*m*n);
   w+=Math.sin(m*pi/2)*Math.sin(n*pi/2)*modalForce/K(m,n)
 }
 return {D,f:Math.sqrt(K(1,1)/mass)/(2*pi),w}
}
test('independent 600 by 400 mm simply supported benchmark',()=>{
 const p=R.plate({a_m:.6,b_m:.4,t_m:.018,E_Pa:3e9,rho_kg_m3:750,nu:.3,support});
 near(p.D_Nm,1602.1978021978023);near(p.f11_Hz,154.4869925935851);
 near(p.centre_m,navier(.6,.4,.018,3e9,.3,750).w,2e-11);
 const square=R.plate({a_m:.5,b_m:.5,t_m:.012,E_Pa:3e9,rho_kg_m3:750,nu:.3,support});
 near(square.centre_m*square.D_Nm/.5**4,.004062352660675,2e-10)
});
test('five actual internal spans with asymmetric overhang, three individual thicknesses',()=>{
 const q={...raw,w:636,h:436,d:536,elastic:3,density:750};
 const before=JSON.stringify(q);
 for(const [face,a,b] of [['left',.5,.4],['right',.5,.4],['top',.6,.5],['bottom',.6,.5],['back',.6,.4]]){
   const rows=[10,18,24].map(t=>{
     const g=shell.geometry(q,{left:13,right:22,top:21,bottom:10,back:17,[face]:t});
     const p=R.evaluate(g,face,q,basis),x=navier(a,b,t/1000,3e9,.3,750);
     near(p.a_m,a);near(p.b_m,b);near(p.t_m,t/1000);
     near(p.D_Nm,x.D);near(p.f11_Hz,x.f);near(p.centre_m,x.w,2e-11);
     return p
   });
   near(rows[1].D_Nm/rows[0].D_Nm,5.832);near(rows[2].D_Nm/rows[1].D_Nm,64/27);
   for(const r of rows){
     near(r.reference.f11_Hz,rows[1].f11_Hz);
     near(r.f11_Hz/rows[1].f11_Hz,r.t_m/.018);
     near(r.centre_m/rows[1].centre_m,rows[1].D_Nm/r.D_Nm)
   }
 }
 assert.equal(JSON.stringify(q),before)
});
test('six masses, annulus and recess counted once against envelope minus void',()=>{
 const w=.474,h=.354,d=.374,b=pi*.115**2,r=pi*.1375**2;
 for(const f of [.010,.018,.024]){
   const g=shell.geometry(raw,{front:f*1000,left:10,right:24,top:13,bottom:20,back:12});
   const W=w+.034,H=h+.033,D=d+f+.012;
   const removed=b*Math.min(f,.018)+r*Math.max(0,f-.018);
   const ring=(r-b)*Math.max(.018-f,0),total=720*(W*H*D-w*h*d-removed+ring);
   const parts={left:.01*h*d,right:.024*h*d,top:W*d*.013,bottom:W*d*.02,front:W*H*f-removed,back:W*H*.012};
   for(const [k,vol] of Object.entries(parts)){
     const p=R.evaluate(g,k,raw,basis);
     near(p.panel_kg,vol*720);near(p.shell_kg,total);near(p.ring_kg,720*ring);
     near(p.rebateRemoved_kg,720*(r-b)*Math.max(0,f-.018));
     if(k==='front'){
       assert.equal(p.reason,'front');assert.ok(!('f11_Hz' in p||'centre_m' in p||'D_Nm' in p))
     }
   }
 }
});
test('material and support guards independent of saved v29 defaults',()=>{
 const g=shell.geometry(raw,{}),read=(q,b=basis)=>R.evaluate(g,'left',q,b);
 assert.equal(read(raw,{support}).reason,'confirm');
 assert.equal(read({...raw,panel31:'custom'},{support}).reason,'confirm');
 for(const tag of ['ply','birch','unknown']){
   const r=read({...raw,panel31:tag});
   assert.ok(r.panel_kg>0&&r.reason&&!r.D_Nm&&!r.f11_Hz)
 }
 for(const change of [{nu:undefined},{nu:.5},{density:'720'},{elastic:null},{elastic:NaN},{density:0},{elastic:Infinity}]){
   const r=read({...raw,...change});assert.equal(r.reason,'missing');assert.ok(!r.f11_Hz)
 }
 assert.equal(read({...raw,density:null}).shell_kg,undefined);
 assert.equal(read(raw,{support:'fixed'}).reason,'support');
 assert.equal(read({...raw,flex13:{footK:3}}).reason,'support');
 const ref=read({...raw,panel31:'mdf'},{support}),r=read({...raw,elastic:8,density:1440});
 near(r.D_Nm,2*ref.D_Nm);near(r.f11_Hz,ref.f11_Hz);near(r.centre_m,ref.centre_m/2);near(r.shell_kg,ref.shell_kg*2);
 assert.throws(()=>R.evaluate(g,'middle',raw,basis));
});
test('thin plate and small deflection limits are per wall, not whole shell',()=>{
 const g=shell.geometry(raw,{left:24,top:24});
 const left=R.evaluate(g,'left',raw,basis),top=R.evaluate(g,'top',raw,basis);
 assert.ok(left.D_Nm>0&&!left.f11_Hz&&!left.centre_m);
 assert.equal(left.reason,'thick');assert.ok(top.f11_Hz>0&&top.centre_m>0);
 const spec={a_m:.36,b_m:.52,t_m:.024,E_Pa:4e9,nu:.3,rho_kg_m3:720,support};
 assert.ok(R.plate(spec).f11_Hz>0);
 assert.equal(R.plate({...spec,a_m:.359999}).reason,'thick');
 const soft=R.plate({...spec,t_m:.003,E_Pa:1e7,a_m:1,b_m:1});
 assert.equal(soft.reason,'large');assert.ok(!soft.centre_m);
 assert.throws(()=>R.plate({...spec,t_m:0}));
 assert.equal(R.plate({...spec,support:null}).reason,'support');
});
