// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {make}=require('./chamber-fixtures.cjs');
const engine=require('../src/core/chambers.cjs'),oracle=require('./chamber-oracle.cjs');
const adapter=require('../src/core/chamber-project.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<=2e-11*Math.max(1,Math.abs(b)),a+' vs '+b);
function input(kind){
  const q=make('bp6-parallel');
  q.listener.angle_rad=.39;
  for(const [i,a] of q.ducts.entries()){
    if(kind[i]!=='S')continue;
    const [width_m,height_m,length_m,end_over_d]=i?[.057,.061,.247,.64]:[.081,.042,.169,.72];
    a.geometry={kind:'face-slot',width_m,height_m,length_m,end_over_d};
    a.loss.q=i?19:37
  }
  return q
}
test('BP6 independent network: both faces on Z=0, two paths, four layouts, reverse storage order',()=>{
  const stats=oracle.counters(),all={};
  for(const k of ['TT','TS','ST','SS']){
    const q=input(k),r=engine.solve(q);
    all[k]=r;
    oracle.check(k,q,r,stats);
    for(const [i,a] of r.volume.routes.entries()){
      const seat=i?'rear':'front',cell=r.volume.cells[1-i];
      assert.equal(a.seat,seat);assert.equal(a.from,seat);assert.equal(a.to,'outside');
      assert.equal(a.occupancy.length,1);assert.equal(a.occupancy[0].cell,seat);
      near(a.centre_m[0],i?.018+(.28-.127)/2:.472-(.156-.019)/2);
      near(a.centre_m[1],.180);near(a.centre_m[2],0);
      assert.equal(!!a.slot,k[i]==='S');
      if(!a.slot)continue;
      const {width_m:w,height_m:h,length_m:L,end_over_d:e}=q.ducts[i].geometry;
      const S=w*h,Le=L+e*Math.sqrt(4*S/Math.PI),disp=(w+.036)*(h+.036)*(L-.018);
      const V=(i?.28:.156)*.324*.338-(i?.0025:0)-disp;
      near(a.area_m2,S);near(a.perimeter_m,2*(w+h));near(a.effective_m,Le);
      near(a.gapReference_m,S/(2*(w+h)));near(a.clearances_m[0],.356-L);
      near(a.throughPanelAir_m3,.018*S);near(a.air_m3,L*S);near(cell.net_m3,V);
      near(cell.isolated_Hz,343/(2*Math.PI)*Math.sqrt(S/(V*Le)));
      near(a.resistance_Pa_s_m3,2*Math.PI*cell.isolated_Hz*1.204*Le/S/q.ducts[i].loss.q);
      let stock=0;
      const boards=a.slot.boards.map(z=>z.box_m);
      assert.equal(boards.length,4);
      for(const [j,b] of boards.entries()){
        const [x,y,z,X,Y,Z]=b;
        assert(x>(i?.018:.335)&&X<(i?.171:.472)&&y>.018&&Y<.342);
        near(z,.018);near(Z,L);
        for(const c of boards.slice(0,j))assert([0,1,2].some(u=>Math.max(b[u],c[u])>=Math.min(b[u+3],c[u+3])-1e-12));
        stock+=(X-x)*(Y-y)*(Z-z)
      }
      near(stock,a.solid_m3);near(stock+S*(L-.018),disp)
    }
    q.ducts.reverse();
    const y=engine.solve(q);
    oracle.check(k+' reversed',q,y,stats);
    y.rows.forEach((v,i)=>v.pressure_Pa.forEach((z,j)=>near(z,r.rows[i].pressure_Pa[j])))
  }
  for(const [k,f,r] of [['TT','TS','ST'],['SS','ST','TS']]){
    assert.deepEqual(all[k].volume.cells[1],all[f].volume.cells[1]);
    assert.deepEqual(all[k].volume.cells[0],all[r].volume.cells[0]);
    assert.notDeepEqual(all[k].rows[4].impedance_ohm,all[f].rows[4].impedance_ohm);
    assert.notDeepEqual(all[k].rows[4].pressure_Pa,all[r].rows[4].pressure_Pa)
  }
  console.log('R42',JSON.stringify(stats))
});
test('rear slot and pipe: equal inertance, loss, net volume and listener give same complex response',()=>{
  const q=input('SS'),a=engine.solve(q),g=q.ducts[1].geometry;
  const D=Math.sqrt(4*g.height_m*g.width_m/Math.PI);
  q.ducts[1].geometry={kind:'face-round',bore_m:D,wall_m:.003,length_m:g.length_m,end_over_d:g.end_over_d};
  q.geometry.rearDriver_m3+=((g.width_m+.036)*(g.height_m+.036)-Math.PI*(D/2+.003)**2)*(g.length_m-.018);
  const b=engine.solve(q);
  for(const [i,v] of a.rows.entries()){
    for(const key of ['pressure_Pa','impedance_ohm'])v[key].forEach((x,j)=>near(x,b.rows[i][key][j]));
    near(v.transferPhase_rad,b.rows[i].transferPhase_rad);
    near(v.heads[0].displacementPeak_m,b.rows[i].heads[0].displacementPeak_m)
  }
});
test('reject motor contact, zero section, wall, insufficient clearance, absent air and wrong branch',()=>{
  for(const i of [0,1]){
    for(const [key,value,code] of [['width_m',0,'RANGE'],['width_m',i?.117:.101,'MOUTH_OR_MOTOR_OVERLAP'],
       ['height_m',.29,'MOUTH_OR_MOTOR_OVERLAP'],['length_m',.018,'MOUTH_OR_MOTOR_OVERLAP'],
       ['length_m',.356,'PORT_END_INTERSECTION'],['length_m',.351,'RESTRICTED_SLOT_END']]){
      const s=input('SS');s.ducts[i].geometry[key]=value;
      assert.throws(()=>engine.solve(s),code==='RANGE'?e=>e.path==='duct.width_m':{code})
    }
    const q=input('SS');
    q.geometry[i?'rearDriver_m3':'frontDriver_m3']=i?.03:.017;
    assert.throws(()=>engine.solve(q),{code:'CHAMBER_VOLUME_OR_DEPTH'});
    const a=input('SS');a.ducts[i].from=a.ducts[1-i].from;
    assert.throws(()=>engine.solve(a),{code:'DUCT_TOPOLOGY'})
  }
  const s=make('bp6-series');s.ducts[0]=input('SS').ducts[0];
  assert.throws(()=>engine.solve(s),{code:'DUCT_TOPOLOGY'});
  const d={active:false,width:51,height:49,length:220,end:.7,qp:27};
  const b={order:6,frontSlot42:d,rearSlot42:{...d,active:true},rearEnd42:.74};
  assert.equal(adapter.legacyTopology(b),'bp6-parallel');
  for(const patch of [{order:4},{slot41:d},{rearSlot42:{...d,path:[]}},{frontSlot42:{...d,width:0}},
    {rearEnd42:NaN},{rearEnd42:3},{topology:'bp6-series'}])
    assert.equal(adapter.legacyTopology({...b,...patch}),null)
});
