'use strict';
// Only run on a trusted build. Observe the existing worker's load projections.
// The synthetic forces below are independent of the driver's electrical input.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),A=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'..','dist','IRIS-'+require('../layout.json').preview.release+'.html'),'utf8');
const worker=html.match(/<script id="flexCode13" type="text\/plain">([\s\S]*?)<\/script>/)[1];
const source=worker.slice(0,worker.indexOf('let state=null;'));
const {mesh,F,B}=vm.runInNewContext(source.replace('return {prepare,matrix,settings,defaults,ranges,response,fields,mass14,resetDriver14};',
   'return {prepare,matrix,settings,defaults,ranges,response,fields,mass14,resetDriver14,loads};')+
   '\n;({mesh:Mesh13,F:Flex13,B:Bell29})',{Math,Number,Float64Array,Map,Set,Array,JSON,structuredClone},
   {timeout:10000,contextCodeGeneration:{strings:false,wasm:false}});
const tol=require('./panel-acceptance.json').reference;
const near=(x,y,t,label)=>A.ok(Math.abs(x-y)<=t,label+' '+[x,y,t].join(' '));
const base={w:540,h:540,d:540,t:18,elastic:3,density:750,nu:.3,eta:.04,glueEta:.08,speed:343,dist:1,angle:0,cut:148,
    depth:98,driverDepth:98,x:238,y:268,diam:174,flange:6,sd:127,vas:32,fs:31,isobaric:'single',
    vent:false,slot:false,px:117,py:118,pd:58,pl:205,portWall26:'front',end:.732,mount:'front',
    edgeOuter:'radius',edgeInner:'radius',b13:0,portFriction:true,loss:.35,stiffeners:[],fold:'',walls:[]};
const faces=['front','right','top','left','bottom','back'];
const out={sides:[],rotation:{},decomposition:{}};
const settings=F.settings({quality:0,driverMass:1.75});
const area=(base.w/1e3-2*base.t/1e3)**2,cut=Math.PI*(base.cut/2000)**2,S=base.sd/10000;
function sample(a,p){
 const shapes=a.blocks.map(b=>{
   const v=new Float64Array(a.N);v[b.first]=1;
   return {frame:a.ring[b.first],v}
 });
 return F.loads(a,shapes,p)
}
for(const vent of [false,true])for(const face of faces){
 const p={...base,vent,driverWall29:face};
 const m=mesh.build(p),a=F.matrix(m,p,settings),loads=sample(a,p);
 A.equal(m.plates.filter(x=>x.holes.some(h=>h.role==='driver')).length,1);
 A.equal(m.plates.filter(x=>x.holes.some(h=>h.role==='port')).length,+vent);
 for(const [j,b] of a.blocks.entries()){
   const active=b.plate.face===face,port=vent&&b.plate.face==='front';
   const drill=b.plate.holes.find(h=>h.role==='driver');
   A.equal(!!drill,active);
   if(active){
     near(drill.x,(p.x-p.t)/1000+b.plate.mapOffset[0],1e-12,'X coordinate');
     near(drill.y,(p.y-p.t)/1000+b.plate.mapOffset[1],1e-12,'Y coordinate');
     near(drill.r,.074,1e-12,'driver radius')
   }
   // Probe modes are constant normal translation of ONE plate at a time.
   // Pressure over stock and annular support sum to A - Sd on the loaded wall.
   const opening=port?Math.PI*(B.bore(p)/2000)**2:0;
   near(loads.pressure[j]-loads.support[j],area-(active?cut:0)-opening,tol.area_rel,'board pressure');
   near(loads.support[j],active?cut-S:0,tol.area_rel,'annulus pressure');
   near(loads.pressure[j],area-(active?S:0)-opening,tol.area_rel,'total pressure');
   near(a.ring[b.first],active?1:0,2e-12,'1 N basket reaction');
   if(!active)for(let k=b.first;k<b.first+b.d;k++)near(a.ring[k],0,1e-15,'cross-plate reaction');
 }
 out.sides.push({face,vent,pressure1Pa_N:Array.from(loads.pressure),force1N_N:a.blocks.map(b=>a.ring[b.first]),range_m:loads.range})
}
// Rotate and translate the ENTIRE cube. Rebuilding boards with a different
// butt-joint order would be a different experiment. R(x,y,z)=(-z,y,x).
const name={front:'right',right:'back',back:'left',left:'front',top:'top',bottom:'bottom'};
const rotate=([x,y,z])=>[-z,y,x],move=v=>rotate(v).map((x,i)=>i?x:x+.54);
// Intersection of the two r = 1 m loci in actual listener coordinates.
const angle=Math.acos(-.27/Math.SQRT2)*180/Math.PI-45;
const p={...base,driverWall29:'front',angle:-angle},q={...p,driverWall29:'right',angle};
const sensor=u=>[.27+Math.sin(u.angle*Math.PI/180),.27,-Math.cos(u.angle*Math.PI/180)];
const difference=(a,b)=>{A.equal(a.length,b.length);let worst=0,scale=0;
  for(let j=0;j<a.length;j++){worst=Math.max(worst,Math.abs(a[j]-b[j]));scale=Math.max(scale,Math.abs(a[j]),Math.abs(b[j]))}
  return worst/(scale||1)
};
near(difference(move(sensor(p)),sensor(q)),0,1e-13,'sensor transform');
const m=mesh.build(p);
const n={...m,plates:m.plates.map(b=>({...b,face:name[b.face],id:name[b.face],o:move(b.o),u:rotate(b.u),v:rotate(b.v),n:rotate(b.n)})),
   seams:m.seams.map(e=>({...e,p:move(e.p),q:move(e.q),across:rotate(e.across),normal:rotate(e.normal)}))};
const a=F.matrix(m,p,settings),b=F.matrix(n,q,settings);
const original=sample(a,p),turned=sample(b,q);
function pair(label,x,y){
 const e=difference(x,y);near(e,0,tol.rotation_rel,label);out.rotation[label]=e
}
for(const key of ['K','M','J','ring'])pair(key,a[key],b[key]);
for(const key of ['pressure','support'])pair(key,original[key],turned[key]);
for(const key of ['R','delay'])pair(key,original.rad.map(s=>s[key]),turned.rad.map(s=>s[key]));
pair('mount-to-microphone',[original.range,original.delay],[turned.range,turned.delay]);
const model=F.prepare(p,null,settings),frequency=85;
A.equal(model.info.free,6);
function excite(pressure,force){
 const pc=[pressure,0],z=[0,0];
 return F.response(model,frequency,{pc,force:[force,0],pa:z,h:z,dforce:z,zin:z},true)
}
const acoustic=excite(1,0),reaction=excite(0,1),both=excite(1,1),zero=excite(0,0);
for(const key of ['Qr','Qi','U','V','total','shell']){
 const sum=both[key].map((_,i)=>acoustic[key][i]+reaction[key][i]);
 near(difference(both[key],sum),0,1e-10,'linearity '+key);
 A.ok(zero[key].every(v=>v===0))
}
for(const [kind,r] of Object.entries({acoustic,reaction,both})){
 const fields=F.fields(model,r);A.ok(fields.some(u=>u.peak>0));
 out.decomposition[kind]={um_peak:fields.map(f=>f.peak),radiated_Pa_rms:r.total};
}
// Cross-check the response including the rotated microphone, not just matrices.
const transformed={...model,blocks:b.blocks,load:F.loads(b,model.shapes,q)};
const turnedField=F.response(transformed,frequency,{pc:[1,0],force:[1,0],pa:[0,0],h:[0,0],dforce:[0,0],zin:[0,0]},true);
pair('radiated Pa',both.total,turnedField.total);
pair('plate peaks',F.fields(model,both).map(v=>v.peak),F.fields(transformed,turnedField).map(v=>v.peak));
console.log(JSON.stringify(out,null,2));
