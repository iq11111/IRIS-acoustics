// SPDX-License-Identifier: AGPL-3.0-only
// Geometry and electrical fields from a synthetic v29 project saved by the real UI.
// The PC jobs themselves are typed SI netlists; no legacy project is submitted as SI.
'use strict';
const assert=require('node:assert/strict');
const array=require('../../src/core/ema-project.cjs');
const {input}=require('../../tests/ema-cases.cjs');
const {sourceSHA256}=require('../q1/pins.json');
const {params}=require('../../tests/r1-pair.json');

function pair(wire='parallel'){
  const q=structuredClone(params);
  q.twin21.wire=wire;
  q.rated21=wire==='series'?8:2;
  return q;
}
function jobs(){
  const box=pair();
  Object.assign(box,{x:465,twin21:null,rated21:4});
  const closed={...box,vent:false};
  const g=q=>array.fromProject(q);
  const opposed=input(true,2,1,'opposed');
  // This two-high pair is symmetric about the horizontal plane. Move one
  // radiator so that a polarity reversal has a small nonzero far-field sum.
  opposed.heads[1].mount.y_m-=.035;
  const items=[
    ['sealed-5V',g({...closed,volts:5})],['sealed-10V',g(closed)],
    ['vented-10V',g(box)],['vented-20V',g({...box,volts:20})],
    ['parallel',g(pair())],['series',g(pair('series'))],
    ['angled',g({...pair(),angle:54})],
    ['filtered',g({...pair(),rs:.45,hp:24,lp:105})],
    ['over-excursion',g({...closed,volts:100})],
    ['sealed-2S2P',input(false,4,2,'lossy')],
    ['vented-2S2P',input(true,4,2,'lossy')],
    ['opposed',opposed]
  ];
  return items.map(([id,input])=>{
    input.frequencies_Hz=[10,15,20,25,31.5,40,50,63,80,100,125];
    return {id,input};
  });
}
function packet(revision){
  assert.match(revision,/^[a-f0-9]{40}$/);
  return {schema:'iris.compute.jobs/1',revision,sourceSHA256,jobs:jobs()};
}
if(require.main===module)process.stdout.write(JSON.stringify(jobs())+'\n');
module.exports={pair,jobs,packet};
