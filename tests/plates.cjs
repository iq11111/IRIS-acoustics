'use strict';
// Three different checks: exact separated solution, unchanged rectangular
// implementation and an independently discretised triangular plate.
const assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const DKT=require('../src/core/plate-dkt.cjs');
const {Navier:T,reference:R}=require('./panel-acceptance.json');
const {sin,abs,sqrt,PI:pi}=Math;
const out={navier:{},benchmarks:[],mesh:[]};
function near(x,y,tol,n){assert.ok(abs(x-y)<=tol,n+' '+[x,y,tol].join(' '))}
function match(label,observed,expected,tolerance){
  const error=abs(observed/expected-1);
  out.benchmarks.push({label,observed,expected,error,tolerance});
  near(error,0,tolerance,label)
}
const a=.60,b=.40,h=.018,E=3e9,nu=.3,rho=750;
const D=E*h**3/(12*(1-nu**2)),modalMass=rho*h*a*b/4;
const f=(m,n)=>pi/2*sqrt(D/(rho*h))*((m/a)**2+(n/b)**2);
const uniform=(m,n)=>(1-(-1)**m)*(1-(-1)**n)*a*b/(pi*pi*m*n);
const concentrated=(m,n,x,y)=>sin(m*pi*x/a)*sin(n*pi*y/b);
const freq=[f(1,1),f(2,1),f(1,2)];
near(D,T.D_Nm,T.tolerance_printed,'D');
freq.forEach((u,i)=>near(u,T.frequencies_Hz[i],T.tolerance_printed,'modal Hz'));
near(modalMass,T.mass_kg,1e-14,'modal mass');
near(uniform(1,1),T.uniform_11_N,5.1e-10,'pressure');
for(let m=1;m<=10;m++)for(let n=1;n<=10;n++)if(!(m*n%2))near(uniform(m,n),0,T.zero_N,'even');
near(concentrated(2,1,a/2,b/2),0,T.zero_N,'centre');
near(concentrated(2,1,a/4,b/2),1,T.zero_N,'offset');
out.navier={D,modalMass,freq,F11:uniform(1,1),F21centre:concentrated(2,1,a/2,b/2),F21quarter:concentrated(2,1,a/4,b/2)};
function sum(hz){
  let value=0;
  for(let i=1;i<130;i+=2)for(let j=1;j<130;j+=2)
    value+=uniform(i,j)*concentrated(i,j,a/2,b/2)/(modalMass*4*pi*pi*(f(i,j)**2-hz*hz));
  return value*1e6
}
const stat=sum(0),dynamic=sum(80);
const src=fs.readFileSync(path.join(__dirname,'../src/core/measurement.01.inc.js'),'utf8');
const wall=vm.runInNewContext(src.slice(src.indexOf('function wallResponse(')).split("if(typeof module!=='undefined'")[0]+'\nwallResponse');
for(const [hz,expected] of [[0,stat],[80,dynamic]]){
  const old=wall(600,400,18,{elastic:3,nu,density:750,eta:0},[],hz);
  match('Ritz f11 '+hz,old.hz,freq[0],1e-8);
  match('Ritz centre '+hz,old.peak,expected,.001)
}
// DKT constant curvature, rigid translation/tilt and virtual work.
const points=[[.03,.15],[.62,.28],[.37,.83]],el=DKT.element(points,nu);
const area=((.62-.03)*(.83-.15)-(.37-.03)*(.28-.15))/2;
const quad=(v,A,u=v)=>v.reduce((s,t,i)=>s+t*u.reduce((p,w,j)=>p+w*A[9*i+j],0),0);
const flat=points.flatMap(()=>[1,0,0]);
const rigid=points.flatMap(([x,y])=>[.8*x-1.2*y+3,.8,-1.2]);
near(quad(flat,el.M),area,1e-13,'consistent mass');
near(el.F[0]+el.F[3]+el.F[6],area,1e-13,'unit pressure');
near(quad(rigid,el.K),0,1e-10,'rigid tilt');
for(const [u,v,k] of [[1,0,0],[0,1,0],[0,0,1],[3,-4,.9]]){
  const w=points.flatMap(([x,y])=>[(u*x*x+v*y*y)/2+k*x*y,u*x+k*y,v*y+k*x]);
  const exact=area*(u*u+v*v+2*nu*u*v+2*(1-nu)*k*k);
  near(quad(w,el.K),exact,R.patch_test_rel*exact,'plate patch')
}
const rect=[[0,0],[a,0],[a,b],[0,b]],tri=[[0,0],[b,0],[0,b]];
const disk=(x=0,y=0,r=.2,n=96)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(2*pi*i/n),y+r*sin(2*pi*i/n)]);
const prepare=(outer_m,options)=>DKT.prepare({outer_m,nu,...options});
const solve=(model,frequency_Hz=0,options)=>DKT.response(model,{frequency_Hz,loss:0,density_kg_m3:rho,elastic_Pa:E,thickness_m:h,...options});
const model=prepare(rect),plate=solve(model),plate80=solve(model,80);
match('DKT f11',plate.hz,freq[0],R.rectangle_frequency_rel);
match('DKT centre 0 Hz',plate.map[(plate.map.length-1)/2],stat,R.rectangle_static_rel);
match('DKT centre 80 Hz',plate80.map[(plate80.map.length-1)/2],dynamic,R.rectangle_dynamic_80Hz_rel);
match('DKT surface',plate.surface,a*b,R.area_rel);
match('DKT mass',plate.mass,rho*h*a*b,R.area_rel);
const right=solve(prepare(tri)),circle=solve(prepare(disk(),{smooth:true}));
// Antisymmetric square modes (1,2) and (2,1) vanish on the diagonal.
match('DKT right isosceles triangle',right.hz,pi/2*sqrt(D/(rho*h))*5/b**2,R.triangle_frequency_rel);
match('DKT simply supported disk',circle.peak,1e6*.2**4/(64*D)*(5+nu)/(1+nu),R.circle_static_rel);
match('Twice h, f',solve(model,0,{thickness_m:2*h}).hz,2*plate.hz,1e-10);
match('Twice h, displacement',solve(model,0,{thickness_m:2*h}).peak,plate.peak/8,1e-9);
match('Twice E, f',solve(model,0,{elastic_Pa:2*E}).hz,sqrt(2)*plate.hz,1e-10);
match('Twice density, f',solve(model,0,{density_kg_m3:2*rho}).hz,plate.hz/sqrt(2),1e-10);
const damped=solve(model,plate.hz,{loss:.08}),light=solve(model,plate.hz,{loss:.01});
assert.ok(light.peak>7*damped.peak&&damped.peak>plate.peak);
const trap=[[0,0],[.31,0],[.48,.42],[0,.42]];
const punched={holes_m:[disk(.185,.234,.087),disk(.31,.09,.033)]};
for(const [name,loop,params] of [['rectangle',rect,{}],['right',tri,{}],['trapezoid',trap,{}],
  ['holes',trap,punched],['round insert',disk(),{smooth:true,holes_m:[disk(.025,.016,.116)]}]]){
  const [normal,fine]=[14,24].map(divisions=>{
    const r=solve(prepare(loop,{...params,divisions}));
    out.mesh.push({name,divisions,triangles:r.triangles,area:r.surface,hz:r.hz,peak:r.peak,residual:r.residual});
    assert.ok(r.residual<R.linear_residual_rel);
    return r
  });
  match(name+' f convergence',normal.hz,fine.hz,R.mesh_refinement_frequency_rel);
  match(name+' peak convergence',normal.peak,fine.peak,R.mesh_refinement_static_rel);
  if(name==='holes'){
    match('Material removed',(.31+.48)*.42/2-normal.surface,pi*(.087**2+.033**2),R.hole_area_relative_to_hole);
    assert.ok(!normal.mask[45*normal.cols+31]&&!normal.mask[1*normal.cols+79]);
  }
}
// Close roots in slender, genuinely thin panels. Use the same reference
// and the same tolerance as for the large rectangle, not a fitted factor.
for(const ratio of [4,8,12,16,24,40]){
  const span=.8,short=span/ratio,t=.001;
  const expected=pi/2*(span**-2+short**-2)*sqrt(E*t*t/(12*(1-nu*nu)*rho));
  const r=solve(prepare([[0,0],[span,0],[span,short],[0,short]]),0,{thickness_m:t});
  match('slender rectangle '+ratio+' f11',r.hz,expected,R.rectangle_frequency_rel)
}
for(const input of [
 {outer_m:[null,[0,0],[.1,.1]]},{outer_m:rect,holes_m:[null]},
 {outer_m:[[0,0],[1,1],[0,1],[1,0]]},{outer_m:[[0,0],[1,1],[2,2]]},
 {outer_m:rect,holes_m:[disk(.1,.1,.13)]},{outer_m:rect,holes_m:[disk(.2,.2,.12),disk(.3,.2,.10)]},
 {outer_m:rect,holes_m:[disk(.2,.2,.12),disk(.2,.2,.10)]},{outer_m:rect,nu:.5},
 {outer_m:rect,divisions:0},{outer_m:[[1,2],[1,NaN],[2,4]]}
])assert.throws(()=>DKT.prepare({nu,...input}),RangeError);
for(const opt of [{loss:-1},{frequency_Hz:NaN},{thickness_m:0},{elastic_Pa:0},{density_kg_m3:-40}])
  assert.throws(()=>solve(model,0,opt),RangeError);
console.log(JSON.stringify(out,null,2));
