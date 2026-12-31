// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {make}=require('./chamber-fixtures.cjs');
const engine=require('../src/core/chambers.cjs'),oracle=require('./chamber-oracle.cjs');
const adapter=require('../src/core/chamber-project.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<=2e-11*Math.max(1,Math.abs(b)),a+' vs '+b);
function slot(width=.08,height=.045,length=.18){
 const s=make();
 s.ducts[0].geometry={kind:'face-slot',width_m:width,height_m:height,length_m:length,end_over_d:.732};
 return s
}
test('BP4 slot: independent two-node network, real boards and baffle',()=>{
 const stats=oracle.counters();
 for(const [u,v,l] of [[.08,.045,.18],[.042,.17,.139],[.065,.035,.211]]){
   const s=slot(u,v,l);s.listener.angle_rad=.42;
   const r=engine.solve(s),a=r.volume.routes[0],cells=r.volume.cells;
   oracle.check('slot',s,r,stats);
   assert.equal(r.volume.routes.length,1);
   assert.equal(a.from,'front');assert.equal(a.to,'outside');
   assert.equal(cells[0].isolated_Hz,null);
   near(cells[0].net_m3,.28*.324*.338-.0025);
   const displaced=(u+.036)*(v+.036)*(l-.018),net=.156*.324*.338-displaced;
   near(cells[1].net_m3,net);
   near(cells[1].isolated_Hz,343/(2*Math.PI)*Math.sqrt(u*v/(net*(l+.732*Math.sqrt(4*u*v/Math.PI)))));
   near(a.perimeter_m,2*(u+v));near(a.throughPanelAir_m3,.018*u*v);near(a.throughPanelSolid_m3,0);
   near(a.centre_m[0],.316+(.156+.019)/2);
   const boxes=a.slot.boards.map(b=>b.box_m);
   assert.equal(boxes.length,4);
   let sum=0;
   for(const [i,b] of boxes.entries()){
     near(b[2],.018);near(b[5],l);
     assert(b[0]>.335&&b[3]<.472&&b[1]>.018&&b[4]<.342);
     sum+=(b[3]-b[0])*(b[4]-b[1])*(b[5]-b[2]);
     for(const c of boxes.slice(0,i))assert([0,1,2].some(j=>Math.max(b[j],c[j])>=Math.min(b[j+3],c[j+3])-1e-12));
   }
   near(sum,displaced-(l-.018)*u*v);near(sum,a.solid_m3);
 }
 console.log('slot full-system reference',JSON.stringify(stats))
});
test('Equal area, Leff, Vnet, Q and listener give equal complex load. Different shell alone changes it.',()=>{
 const s=slot(),tube=make(),D=Math.sqrt(.08*.045*4/Math.PI);
 Object.assign(tube.ducts[0].geometry,{bore_m:D,length_m:.18});
 const a=engine.solve(s),other=engine.solve(tube);
 assert(Math.abs(a.volume.cells[1].isolated_Hz-other.volume.cells[1].isolated_Hz)>.1);
 tube.geometry.frontDriver_m3=(.116*.081-Math.PI*(D/2+.003)**2)*.162;
 const b=engine.solve(tube);
 for(const [i,x] of a.rows.entries()){
   const y=b.rows[i];
   for(const k of ['pressure_Pa','impedance_ohm'])x[k].forEach((n,j)=>near(n,y[k][j]));
   near(x.heads[0].displacementPeak_m,y.heads[0].displacementPeak_m);
   near(x.transferPhase_rad,y.transferPhase_rad)
 }
});
test('BP4 slot refuses zero area, unverified routing, contact, restricted mouth, lost volume',()=>{
 for(const [s,code] of [[slot(0),'RANGE'],[slot(.12),'MOUTH_OR_MOTOR_OVERLAP'],[slot(.08,.31),'MOUTH_OR_MOTOR_OVERLAP'],
  [slot(.08,.04,.01),'MOUTH_OR_MOTOR_OVERLAP'],[slot(.08,.04,.356),'PORT_END_INTERSECTION'],
  [slot(.08,.04,.355),'RESTRICTED_SLOT_END']]){
   assert.throws(()=>engine.solve(s),e=>code==='RANGE'?e.path==='duct.width_m':e.code===code)
 }
 const s=slot();s.geometry.frontDriver_m3=.017;
 assert.throws(()=>engine.solve(s),{code:'CHAMBER_VOLUME_OR_DEPTH'});
 const b=make('bp6-parallel');b.ducts[0]=slot().ducts[0];
 assert.throws(()=>engine.solve(b),{code:'DUCT_TOPOLOGY'});
 const slot41={active:true,width:80,height:45,length:180,end:.732,qp:35};
 assert.equal(adapter.legacyTopology({order:4,slot41}),'bp4');
 for(const patch of [{width:0},{length:Infinity},{qp:NaN},{active:1},{path:[]}])
   assert.equal(adapter.legacyTopology({order:4,slot41:{...slot41,...patch}}),null)
});
