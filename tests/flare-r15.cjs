// SPDX-License-Identifier: AGPL-3.0-only
// node tests/flare-r15.cjs IRIS-Car.html fixture.json [R14/IRIS-Car.html]
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const assert=require('node:assert/strict'),vm=require('node:vm');
const [file,fixture,prior]=process.argv.slice(2);
const worker=f=>fs.readFileSync(f,'utf8').match(/<script id="flexCode13" type="text\/plain">([\s\S]*?)<\/script>/)[1];
const core=worker(file);
if(prior)assert(worker(prior)===core,'Changed worker');
console.log('Worker SHA256',crypto.createHash('sha256').update(core).digest('hex'));
const scene=fs.readFileSync(path.join(__dirname,'../src/geometry/scene.01.inc.js'),'utf8');
const moduleText=scene.slice(scene.indexOf('const TubeSkin15='),scene.indexOf('function makeScene('));
assert(fs.readFileSync(file,'utf8').includes(moduleText.trim()));
const {skin,geom,bell}=vm.runInNewContext(core+'\n;'+moduleText+'\n;({skin:TubeSkin15,geom:portGeometry,bell:Bell29})',
 {self:{},structuredClone},{timeout:5000,contextCodeGeneration:{strings:false,wasm:false}});
const base=JSON.parse(fs.readFileSync(fixture)).params;
const {PI,abs,sqrt,max,min}=Math;
function close(a,b,e=1e-8){assert(abs(a-b)<=e,JSON.stringify({a,b,e}))}
function wall(x,R){
 if(x>=R)return 0;
 const land=min(3,R/2);
 if(x<=land)return R;
 const u=(R-x)/(R-land);
 return R*u*u*(3-2*u)
}
function air(x,R){return x>=R?0:R-sqrt(max(0,R*R-(R-x)**2))}
function volume(f,t,L){
 const n=32768,h=(L-t)/n;
 let sum=f(t)+f(L);
 for(let j=1;j<n;j++)sum+=(j%2?4:2)*f(t+h*j);
 return sum*h/3
}
let count=0;
for(const [w,h,L,ro,ri] of [[60,60,176,20,20],[60,60,176,0,0],[60,60,176,12,9],
 [60,60,176,0,18],[60,60,176,8,0],[60,60,176,1,0.1],[120,60,143,24,12],
 [60,120,143,12,24],[60,60,38,18,20],[60,60,44,24,20]]){
 const q={...base,shape29:null,ports20:null,portWall26:'front',pd:w,ph29:w===h?null:h,pl:L,
   flare29:bell.clean({out:ro,in:ri})};
 const {t}=q;
 assert.equal(t,18);
 assert.equal(bell.problem(q),'');
 const g=geom(q);
 assert(g.valid);
 const shell=z=>wall(z,ro)+wall(L-z,ri),inner=z=>air(z,ro)+air(L-z,ri);
 const area=r=>PI*(w/2+3+r)*(h/2+3+r);
 const stock=area(ro)*max(0,ro-t)+area(0)*(L-max(t,ro)-ri)+area(ri)*ri;
 close(g.dispMm3,stock);
 close(bell.bore(q),w+2*ro+6);close(bell.bore(q,true),h+2*ro+6);
 const envelope=volume(z=>area(shell(z)),t,L);
 close(skin.shellMm3(q),envelope,.001);
 assert(envelope<=stock+.001);
 let last=-1;
 for(const [z,r,slope] of skin.rings(q,64)){
   assert(z>last&&z<=L&&Number.isFinite(slope));
   close(r,shell(z));assert(r>=inner(z)-1e-9);
   if([0,ro,L-ri,L].includes(z))close(slope,0);
   last=z;count++
 }
 close(last,L);
 const airVol=volume(z=>PI*(w/2+inner(z))*(h/2+inner(z)),t,L);
 close(g.airMm3,airVol,1);
 console.log({w,h,L,ro,ri,stock_L:stock/1e6,envelope_L:envelope/1e6,leff_mm:g.leff})
}
for(const out of [-1,NaN,Infinity,1501])assert.throws(()=>bell.clean({out,in:0}));
for(const [out,i] of [[20,157],[0,159]])assert(bell.problem({...base,pl:176,flare29:{out,in:i}}));
console.log('PASS 10 geometries, stations',count,'6 rejected radii/overlaps');
