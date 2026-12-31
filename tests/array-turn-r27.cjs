// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ArrayProject=require('../src/core/ema-project.cjs');
const files=['geometry/elbow.inc.js','core/oval.inc.js','core/bell-mouth.inc.js','core/box.01.inc.js','core/radiator.01.inc.js','core/measurement.01.inc.js','core/drivers.inc.js','geometry/driver-wall.01.inc.js','ui/box-turn.inc.js'];
const script=files.map(x=>{
 const text=fs.readFileSync(path.join(__dirname,'../src',x),'utf8');
 return x==='core/box.01.inc.js'?text.slice(text.indexOf('function multi20('),text.indexOf('function parallelPorts20(')):text
}).join('\n;')+'\n;BoxTurn25';
const {turn}=vm.runInNewContext(script,{ArrayProject,document:{documentElement:{lang:'en'}}});
const base=require('./box-turn-r25.json').params,samples=require('./array-turn-r27.json');
const coord=([face,x,y])=>({x,y,...(face==='front'?{}:{driverWall29:face})});
function fixture(s,vent){
 const [first,second,...more]=s.heads.map(coord);
 return {...base,...first,driverWall29:s.heads[0][0],w:s.w,h:s.h,d:s.d,vent,portWall26:s.port[0],px:s.port[1],py:s.port[2],
   twin21:{...second,wire:s.wire,...(more.length?{more}:{})}}
}
function near(a,b,e=1e-9){assert(Math.abs(a-b)<e,a+' vs '+b)}
const axis={front:[2,-1,0,1],back:[2,1,0,1],left:[0,-1,2,1],right:[0,1,2,1],top:[1,-1,0,2],bottom:[1,1,0,2]};
function world(q,d,z){
 const [i,s,u,v]=axis[d.driverWall29||'front'],p=[];
 p[i]=(s>0?[q.w,q.h,q.d][i]:0)-s*z;p[u]=d.x;p[v]=d.y;
 return p
}
const parts=q=>[q,q.twin21,...q.twin21.more||[],...q.vent?[{driverWall29:q.portWall26,x:q.px,y:q.py}]:[]];
function pair(q,sign){
 const raw=JSON.stringify(q),b=turn(q,sign>0);
 assert.equal(b.twin21.wire,q.twin21.wire);
 assert.deepEqual([b.w,b.h,b.d,b.t],[q.h,q.w,q.d,q.t]);
 assert.equal(parts(b).length,parts(q).length);
 for(const [i,d] of parts(q).entries())for(const z of [0,q.vent&&i===parts(q).length-1?q.pl:q.depth]){
   const [x,y,t]=world(q,d,z),goal=[q.h/2-sign*(y-q.h/2),q.w/2+sign*(x-q.w/2),t];
   world(b,parts(b)[i],z).forEach((v,k)=>near(v,goal[k]))
 }
 const same=v=>assert.deepEqual(JSON.parse(JSON.stringify(v)),JSON.parse(raw));
 same(turn(b,sign<0));let v=b;
 for(let i=1;i<4;i++)v=turn(v,sign>0);
 same(v);assert.equal(JSON.stringify(q),raw);
 return b
}
for(const spec of samples)for(const vent of [false,true])test('D28-05 | '+spec.n+' '+spec.wire+' '+(vent?'vented':'sealed'),()=>{
 const q=fixture(spec,vent),a=ArrayProject.solveProject(q);
 const m3=(q.w-2*q.t)*(q.h-2*q.t)*(q.d-2*q.t)*1e-9-spec.n*q.disp/1000-
    (vent?Math.PI*((q.pd+6)/2)**2*(q.pl-q.t)*1e-9:0);
 const hz=vent?q.speed/(2*Math.PI)*Math.sqrt(Math.PI*(q.pd/2000)**2/(m3*(q.pl+q.end*q.pd)/1000)):
   q.fs*Math.sqrt(1+spec.n*q.vas/1000/m3);
 for(const sign of [1,-1]){
   const b=pair(q,sign),r=ArrayProject.solveProject(b);
   near(r.volume.net_m3,m3,1e-12);near(vent?r.alignment.fb_Hz:r.alignment.fc_Hz,hz);
   if(vent)for(const k of ['effectiveLength_m','area_m2','clearance_m','distance_m'])near(a.duct[k],r.duct[k]);
   assert.deepEqual(a.wiring,r.wiring);
   assert.equal(r.rows.length,513);
   for(const [i,row] of r.rows.entries()){
     const old=a.rows[i];
     near(row.spl_dB,old.spl_dB,1e-7);
     assert.equal(row.heads.length,spec.n);
     for(const j of [0,1]){
       near(row.impedance_ohm[j],old.impedance_ohm[j]);
       near(row.pressure_Pa[j],old.pressure_Pa[j]);
       for(const [k,h] of row.heads.entries()){
         const o=old.heads[k];
         assert.equal(h.id,o.id);
         near(h.current_A[j],o.current_A[j]);near(h.voltage_V[j],o.voltage_V[j]);
         near(h.displacement_m[j],o.displacement_m[j],1e-12);
         near(h.pressure_Pa[j],o.pressure_Pa[j])
       }
     }
   }
 }
});
test('D28-05 | fixed oblique listener, response is allowed to change',()=>{
 const q={...fixture(samples[1],true),angle:30};
 const a=ArrayProject.solveProject(q),b=ArrayProject.solveProject(pair(q,1));
 const diff=Math.max(...a.rows.map((v,i)=>Math.abs(v.spl_dB-b.rows[i].spl_dB)));
 assert(diff>.05);console.log('stationary +30 deg, max dB difference',diff);
 for(const [i,row] of a.rows.entries())near(row.impedance_ohm[0],b.rows[i].impedance_ohm[0])
});
test('D28-05 | reject unsupported wiring, nonidentical data and unsupported hardware',()=>{
 const q=fixture(samples[1],true);
 for(const change of [{wire:'sp3'},{re:5},{driverWall29:'unknown'},{more:Array(9).fill({x:200,y:200})}]){
   const src={...q,twin21:{...q.twin21,...change}},raw=JSON.stringify(src);
   assert.throws(()=>turn(src,true));assert.equal(JSON.stringify(src),raw)
 }
 for(const f of [{shape29:{}},{fold:'qw'},{isobaric:'face'},{flare29:{out:3}},{ports20:[{}]},{slot:true},{ph29:30},{mount:'flush'}])
   assert.throws(()=>turn({...q,...f},true))
});
test('D28-05 | verify all-front and intermediate counts via actual mount guards',()=>{
 const problem=vm.runInNewContext(script+';DW29.problem',{ArrayProject});
 for(let i=2;i<=10;i++){
   const s=samples[2],sub={...s,wire:'series',heads:s.heads.slice(0,i).map(([,x,y])=>['front',x,y])};
   for(const v of [true,false]){
     const q=fixture(sub,v);
     for(const d of [q,pair(q,1),pair(q,-1)])assert.equal(problem(d),'')
   }
 }
});
test('D28-05 | collision on extra head refuses preview via the actual command',()=>{
 const q=fixture(samples[1],false);
 for(const [ch,pattern] of [
   [{x:94},/границ/],
   [{driverWall29:'front',x:369,y:356},/Пересекаются/],
   [{driverWall29:'bottom',x:420,y:672},/границ/],
   [{driverWall29:'right',x:q.px,y:q.py},/пересекает порт/]
 ]){
   const p=structuredClone(q);
   if(ch.driverWall29==='right')p.vent=true;
   Object.assign(p.twin21.more[1],ch);
   const raw=JSON.stringify(p),nodes={pane10_size:{insertAdjacentHTML(){}},turnLeft25:{},turnRight25:{},turnIssue25:{}};
   let dialog;
   const ctx={ArrayProject,p,document:{documentElement:{lang:'ru'}},$:k=>nodes[k],modal:(title,html)=>{dialog=html}};
   const api=vm.runInNewContext(script,ctx);
   api.bind();
   nodes.turnRight25.onclick();
   assert.match(dialog,/turnIssue25/);
   assert.match(nodes.turnIssue25.textContent,pattern);
   assert.equal(JSON.stringify(p),raw)
 }
});
