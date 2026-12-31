// SPDX-License-Identifier: AGPL-3.0-only
// node tests/multi-r13.cjs trusted/IRIS-Car.html proof/two.json
// Supply the R13 synthetic 448 / 340 fixture. No browser or DOM.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const [html,fixture]=process.argv.slice(2);
const text=fs.readFileSync(html,'utf8');
const worker=text.match(/<script id="flexCode13" type="text\/plain">([\s\S]*?)<\/script>/)[1];
const {simulate,adapter}=vm.runInNewContext(worker+'\n;({simulate,adapter:ProjectInputs2})',
 {self:{},structuredClone},{timeout:10000,contextCodeGeneration:{strings:false,wasm:false}});
const params=JSON.parse(fs.readFileSync(fixture)).params;
const {PI:pi,cos,sin,hypot,sqrt,abs}=Math;
let checks=0;
function near(a,b,e=1e-8){assert(abs(a-b)<e,JSON.stringify({a,b,e}));checks++}
const D=428.6620904485418, m=D*.344/394,top=params.d-430*m;
const gross=644*394*D*.828/1e6;
const frontReach=top+m*(340-53)-18*hypot(1,m);
const lid=(x,z)=>({id:'top',at:[x,0,z],n:[0,1,0],u:[1,0,0],v:[0,0,1]});
const p1={...lid(340,239.05375),tubeId28:1,reach:412};
const p2={id:'front',at:[448,340,0],u:[1,0,0],v:[0,1,0],n:[0,0,1],tubeId28:2,reach:frontReach};
const apertures29={head:lid(145,156),second:lid(543,156),pipe:p1,pipes:[p1,p2]};
const inputs={shape:{airShapeLitres29:gross,portReach29:412,apertures29}};
const job=adapter.packet(params,inputs,null);
const solve=job=>simulate({...adapter.read(structuredClone(job)).q,source13:true,sourceHz13:77});
const a=solve(job),z=a.rows[0].waves28;
assert.equal(z.map(x=>x.wall).join(','),'top,top,front');
const displacement=pi*(33**2*(176-18)+(53**2-33**2)*22)/1e6;
const net=gross-2*displacement;
near(a.net,net);
near(a.ports20[0].gap,236);
near(a.ports20[1].gap,frontReach-176);
// Independent composite Simpson quadrature of the two flares, throat-referred.
const n=4096,h=pi/(2*n);
let leff=136+.732*60*.6;
for(let i=0;i<=n;i++){
 const t=i*h;
 leff+=2*h/3*(i===0||i===n?1:i%2?4:2)*20*cos(t)*(30/(50-20*cos(t)))**2;
}
for(const v of a.ports20){near(v.leff,leff);near(v.share,.5);near(v.litres,displacement)}
near(a.fb,343/(2*pi)*sqrt(2*pi*30**2/(leff*net)));
const mic=[340,215,-1000];
// Area midpoint integration in world axes, using equal volume-flow ratio.
// The common delay and all electrical factors cancel in P1/P2.
function integral(f){
 let x=0,y=0;
 for(let i=0;i<128;i++)for(let j=0;j<96;j++){
   const r=50*sqrt((i+.5)/128),t=2*pi*j/96;
   const d=hypot(...mic.map((s,k)=>s-f.at[k]-r*(cos(t)*f.u[k]+sin(t)*f.v[k])))/1000;
   x+=cos(2*pi*77*d/343)/d;y-=sin(2*pi*77*d/343)/d
 }
 return [x/(128*96),y/(128*96)]
}
const [x,y]=integral(p1),[u,v]=integral(p2);
near(z[1].re*u-z[1].im*v,z[2].re*x-z[2].im*y,2e-8);
near(z[1].re*v+z[1].im*u,z[2].re*y+z[2].im*x,2e-8);
for(const f of [p1,p2])near(z[f.tubeId28].r,hypot(...f.at.map((r,i)=>r-mic[i]))/1000);
near(a.rows[0].spl,20*Math.log10(hypot(...['re','im'].map(k=>z.reduce((sum,t)=>sum+t[k],0)))/2e-5));
for(const change of [f=>f.pop(),f=>f.reverse(),f=>f[0].n=[0,0,0],f=>f[1].reach=100]){
 const bad=structuredClone(job);
 change(bad.inputs.shape.apertures29.pipes);
 assert.throws(()=>solve(bad),e=>e.code==='MISSING_PREPARATION')
}
console.log({checks,blocked:4,net,leff,fb:a.fb,frontGap:frontReach-176,topGap:236,spl:a.rows[0].spl});
