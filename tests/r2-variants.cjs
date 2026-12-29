// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const V=require('../src/ui/variants-r2.cjs');
const {pair}=require('../tools/r1/cases.cjs');
const {viaWorkspace}=require('../tools/r2/accept.cjs');
const board=require('./r2-board.json');
const copy=structuredClone;
function project(params){return {app:'IRIS',format:'iris.box-project',schemaVersion:1,version:29,params}}
// This boundary deliberately fails closed. Test the workspace, not a parallel
// implementation of the v29 parser (that parser is exercised in Chromium).
function read(d){
  assert.equal(d.app,'IRIS');assert.equal(d.version,29);assert.equal(d.format,'iris.box-project');
  assert(!d.moduleVersions);assert(Number.isFinite(d.params.fs));return d.params
}
const change=(q,next)=>V.switchTo(q,next,project,read);
const reopen=q=>V.read(JSON.parse(JSON.stringify(V.state(q))),read);
test('Real R2 desktop JSON has three independent captures, one other box and four axes',()=>{
  const w=V.read(board.workspaceR2,read);
  assert.deepEqual(w,board.workspaceR2);
  assert.deepEqual(Object.keys(w.stored),['sealed']);
  assert.deepEqual(w.axes,{db:[-9.5,1.5],exc:[0,2],z:[0,17],gd:[-1,4]});
  assert.deepEqual(w.slots.map(a=>[a.id,a.project.params.fs,a.project.params.volts,a.project.params.d]),
    [['A',36,10,360],['B',43,6,404],['C',29,14,360]]);
  const live={...copy(board.params),workspaceR2:w};
  assert.equal(live.volts,8);assert.equal(live.d,490);
  assert.equal(V.restore(live,'sealed',read).volts,6);
  assert(!Object.hasOwn(V.bare(live),'workspaceR2'));
  assert.equal(V.bare(live).volts,8);
  assert.deepEqual(w.slots[0].project.params.flare29,{in:12,out:12});
  assert(!V.supports(w.slots[1].project.params,'air'));
});
test('A → B → A retains wiring, positions, filters, flares, materials and T/S. Title and cursor are shared',()=>{
  const a={...pair(),flare29:{in:12,out:12},fill:'2',hp:21.5,lp:98.125,project:'One'};
  const before=copy(a),b={...pair(),project:'Renamed',vent:false,fs:47,re:4.125,volts:6,analysis29:{manual:133.125},twin21:null};
  const current=change(a,b);
  a.flare29.in=1;a.twin21.wire='series';a.x=200;
  const dest=V.restore(current,'vented',read);
  assert.deepEqual(dest,{...before,duo29:null,analysis29:b.analysis29,project:'Renamed'});
  dest.flare29.out=17;
  assert.equal(V.restore(current,'vented',read).flare29.out,12);
  const again=change(current,dest);
  assert.equal(V.restore(again,'sealed',read).re,4.125);
  assert.deepEqual(Object.keys(again.workspaceR2.stored),['sealed']);
  assert.equal(V.restore(again,'vented',read),null)
});
test('Non-recursive slots, stable A/B/C identifiers and explicit wizard carry',()=>{
  let q=change(pair(),{...pair(),vent:false,project:'Other'});
  for(const id of V.ids)q=V.add(q,q,id,project);
  q=V.range(q,'gd',[-2.5,25.125]);
  assert.throws(()=>V.add(q,q,'D',project));
  const old=copy(q.workspaceR2),edited=V.remove(q,'B');
  const newer=V.add(edited,{...q,fs:44},'Other B',project);
  assert.deepEqual(q.workspaceR2,old);
  assert.deepEqual(newer.workspaceR2.slots.map(s=>s.id),['A','B','C']);
  const w=reopen(newer);
  assert.equal(w.slots[1].project.params.fs,44);
  assert.equal(w.slots[0].project.params.fs,q.fs);
  assert.throws(()=>{w.slots[0].project.params.twin21.x=55});
  assert.throws(()=>V.add(edited,q,' '.repeat(7),project));
  assert.throws(()=>V.remove(edited,'B'));
  for(const s of w.slots)assert(!('workspaceR2' in s.project.params));
  const fresh=V.carry(pair(),newer);
  assert.deepEqual(fresh.workspaceR2,{...w,stored:{}});
  assert.equal(fresh.project,pair().project);
  assert.notEqual(fresh.workspaceR2.slots,w.slots)
});
test('Size is bounded by the number of types, not switch history',()=>{
  const a=pair(),b={...pair(),vent:false,volts:1.25};
  let q=change(a,b);
  const sizes=[];
  for(let i=0;i<64;i++){
    q=change(q,V.restore(q,q.vent?'sealed':'vented',read));
    assert.equal(Object.keys(q.workspaceR2.stored).length,1);
    sizes.push(JSON.stringify(q).length)
  }
  assert.deepEqual(sizes.slice(2),sizes.slice(0,-2));
});
test('Independent ranges, finite numerical limits, zero physical minima and fixed phase',()=>{
  const a=pair(),before=copy(a),db=V.range(a,'db',[-20,5]),both=V.range(db,'z',[0,40]);
  assert.deepEqual(a,before);
  assert.deepEqual(V.range(both,'z',null),db);
  assert.deepEqual(V.range(db,'db',null),a);
  for(const bad of [[0,0],[2,1],['0',2],[1,NaN],[Infinity,2],[1,1e10],[0,.000000001],[1,2,3],{}]){
    assert.throws(()=>V.range(a,'exc',bad))
  }
  assert.throws(()=>V.range(a,'z',[-1,5]));
  assert.throws(()=>V.range(a,'phase',[10,60]));
  assert(V.rangeOK('gd',[-1,1]));
  for(const cap of [200,500,1000,20000])assert(V.rangeOK('gd',[-1,1,cap]));
  for(const cap of [NaN,0,'500',2000])assert(!V.rangeOK('z',[0,40,cap]));
  assert(V.rangeOK('spl',[-50,140]))
});
test('Restoration refuses duplicate IDs, unknown modules/versions, nested state and bad fields',()=>{
  for(const mutate of [
    w=>w.version++,w=>w.future={},w=>w.back='unknown',w=>w.stored.v2=project(pair()),
    w=>w.stored.sealed.params.vent=true,w=>w.slots.push(w.slots[0]),
    w=>w.slots[2].id='A',w=>w.slots[1].id='Z',w=>w.slots[0].title='',
    w=>w.slots[0].title='x'.repeat(81),w=>w.slots[1].title=0,
    w=>w.slots[0].project.workspaceR2={},w=>w.slots[0].project.params.workspaceR2={},
    w=>w.slots[0].project.moduleVersions={future:1},w=>w.stored.sealed.params.duo29={},
    w=>w.slots[0].project.params.fs=NaN,w=>w.slots[1].project.params.ortho27=true,
    w=>w.axes.db=[15,-5],w=>w.axes.z=[0,null],w=>w.axes.gd=[0,Infinity],w=>w.axes.future=[0,1],
    w=>w.axes=JSON.parse('{"__proto__":[0,1]}')
  ]){
    const w=copy(board.workspaceR2);mutate(w);assert.throws(()=>V.read(w,read),String(mutate))
  }
});
test('Modes, positive quantity availability and upper/lower enclosures are distinct',()=>{
  const cases=[
    [{},'vented'],[{vent:false},'sealed'],[{fold:'qw'},'qw'],[{fold:'bh'},'bh'],
    [{bp22:{order:4}},'bp4'],[{bp22:{order:6}},'bp6'],[{activePR25:true},'pr'],[{horn:true},'horn'],
    [{isobaric:'series'},'isoVented'],[{isobaric:'parallel',vent:false},'isoSealed'],[{ortho27:true},'ortho']
  ];
  for(const [values,k] of cases){
    const q={...pair(),...values};assert.equal(V.kind(q),k);
    assert.equal(V.key({...q,duo29:{active:1}}),'upper.'+k);
    assert.equal(V.key({...q,duo29:{active:0}}),k)
  }
  const duo29={active:1,peer:pair()};
  const q=change({...pair(),duo29},{...pair(),vent:false,duo29});
  assert.equal(V.restore(q,'vented',read).duo29,duo29);
  assert(!V.restore({...q,duo29:null},'vented',read));
  assert(!V.unpair({...q,duo29:null}).workspaceR2);
  assert(!V.supports(q,'air'));assert(!V.supports(q,'prExc'));
  assert(!V.supports(pair(),'air',{gap13:{blocked:true}}));
  assert(!V.supports(q,'lineZ'));assert(V.supports(q,'power'));
  assert(V.supports({...q,activePR25:true},'prExc'));
  assert(V.supports({...q,fold:'qw'},'lineZ'))
});
test('Supported Q0 pair reopens without workspace data in solver inputs',()=>{
  for(const wire of ['series','parallel']){
    const q=pair(wire),out=viaWorkspace(q);
    assert.equal(out.twin21.wire,wire);assert(!Object.hasOwn(out,'workspaceR2'));
    assert.deepEqual(out,{...q,duo29:null})
  }
});
