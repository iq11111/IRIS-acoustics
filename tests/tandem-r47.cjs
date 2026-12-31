// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const tandem=require('../src/geometry/inner-tandem-r47.cjs'),engine=require('../src/core/chambers.cjs');
const q=require('./panel-shell-r29.json').params;
const a={length_mm:160,bore_mm:300,wall_mm:18,projection_mm:8,clear_mm:10,link_L:9.558,rear_L:45.221,wiring:'parallel'};
const run=(data={},patch={})=>tandem.build({...q,...patch},{...a,...data});
const near=(x,y,e=1e-10)=>assert(Math.abs(x-y)<e,[x,y]);
test('Cylindrical sleeve and annular support reserve one envelope, both motors inside',()=>{
 const v=run(),r=v.result;
 near(v.sleeve,Math.PI*(168**2-150**2)*160/1e6);
 near(v.ring,Math.PI*(168**2-115**2)*18/1e6);
 near(v.envelope,v.sleeve+v.ring+Math.PI*(150**2*160+115**2*18)/1e6);
 near(v.gross,474*354*374/1e6);
 near(v.delta,.97274463222453+.779);
 near(v.rearEstimate,45.22060076341159);
 assert.deepEqual([v.z,v.back,v.tip,v.rest,v.run,v.tail],[178,196,320,28,15,72]);
 near(r.volume.cells[0].net_m3,.045221);near(r.volume.cells[1].net_m3,.009558);
 near(r.applicability.compact_Hz,343/.948);
 // Do not subtract the old project's volume a second time.
 const original=run({},{disp:1});
 assert.notEqual(original.rearEstimate,v.rearEstimate);assert.deepEqual(original.result,r);
});
test('Travel, sleeve, rear wall, vent, flange, cut and unsupported topologies',()=>{
 near(run({clear_mm:15}).run,15);near(run({clear_mm:15},{ventDia:60}).run,15);
 for(const bad of [{clear_mm:15.001},{length_mm:155-.001},{length_mm:223},{bore_mm:275},
   {wall_mm:2},{projection_mm:5},{projection_mm:14},{length_mm:0}])assert.throws(()=>run(bad));
 for(const patch of [{ventDia:61},{ventMin:11},{x:186},{y:186},{vent:true},{isobaric:'parallel'},
   {profile15:{d1:140}},{driverWall29:'left'},{stiffeners:[{}]},{dims:{d:231}},{d:347},{twin21:{}},{xmax:.01}])
   assert.throws(()=>run({},patch),undefined,JSON.stringify(patch));
 // Shorter rear span, exactly 10 mm free beyond the tip.
 near(run({rear_L:34.819},{d:348}).tail,10)
});
test('No inferred gas, fabricated branch or rewiring',()=>{
 for(const k of ['rear_L','link_L'])for(const x of [0,-1,null,undefined,NaN,Infinity,{},'2',.1,60])
   assert.throws(()=>run({[k]:x}));
 for(const x of [{wiring:'single'},{polarity:-1},{vent:true},{link_L:18},{rear_L:48}])
   assert.throws(()=>run(x));
 const s=run().result.network;
 s.heads[1].polarity=-1;assert.equal(engine.diagnose(s).code,'PAIR_POLARITY');
});
test('Finite link is active. Only h2 radiates. Zero signal leaves Z intact',()=>{
 for(const wiring of ['series','parallel']){
   const r=run({wiring}).result,b=run({wiring,link_L:8.5}).result;
   const zero=engine.solve({...r.network,source:{...r.network.source,voltage_Vrms:0}});
   assert.equal(r.rows.length,129);
   assert(r.rows.some((x,i)=>Math.abs(x.spl_dB-b.rows[i].spl_dB)>.01));
   for(const [i,x] of r.rows.entries()){
     assert(x.withinCompactLimit);assert.deepEqual(x.radiation.map(a=>a.id),['h2']);
     assert(Math.abs(x.energy.residual_W)<1e-10);
     assert.deepEqual(zero.rows[i].impedance_ohm,x.impedance_ohm);
     assert(zero.rows[i].heads.every(d=>d.displacementPeak_m===0));
     assert.equal(zero.rows[i].spl_dB,null)
   }
 }
});
