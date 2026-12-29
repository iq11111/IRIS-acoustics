// SPDX-License-Identifier: AGPL-3.0-only
// Exercise the actual CommonJS boundary without the compiler or browser.
'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/core/webster.cjs');
const {fromUnknown, evaluate} = require('../tools/q1/webster-contract.cjs');
const {cone,comparison} = require('./taper-acceptance.json');
const sample = Object.freeze({
  profile:'exponential', inlet_m2:.02, outlet_m2:.08, length_m:.78,
  rhoC_Pa_s_m:1.2*343, k_rad_m:1, alpha_Np_m:0
});
const fail = (code,path)=>({ok:false,error:{code,path}});
const wire = x=>JSON.parse(JSON.stringify(x));

test('Q1: 48 mappings to the sole native entry preserve all complex entries, including derivatives',()=>{
  let checked=0;
  for (const profile of ['cone','exponential']) for (const S of [.005,.02,.08])
    for (const k of [0,.00001,Math.log(4)/(2*.78),3.2]) for (const alpha of [0,.12]) {
      const d=Object.freeze({...sample, profile,outlet_m2:S,k_rad_m:k,alpha_Np_m:alpha});
      const exact=engine.matrix(profile,.02,S,.78,1.2*343,k,alpha);
      assert.deepEqual(evaluate(engine,d),{ok:true,value:exact});
      assert.deepEqual(fromUnknown(engine,wire(d)),{ok:true,value:exact});
      checked++;
    }
  assert.equal(checked,48);
});

test('Q1: legacy analytic cone pins both signs of U_mouth/Q in the lossless convention',()=>{
  for (const [i,hz] of cone.Hz.entries()) {
    const r=fromUnknown(engine,{...sample, profile:'cone',
      inlet_m2:Math.PI*cone.a_m**2, outlet_m2:Math.PI*cone.b_m**2,
      length_m:cone.L_m, k_rad_m:2*Math.PI*hz/cone.c_m_s});
    assert(r.ok);
    assert(Math.abs(r.value.D[1])<=comparison.cone);
    assert(Math.abs(1/r.value.D[0]-cone.ratio[i])<=comparison.cone);
  }
});

test('Q1: malformed data and lookalike units never reach a solver, even from plain JS',()=>{
  let visits=0;
  const trap={matrix(){visits++; throw Error('unexpected core call')}};
  const invalid=[null,[],0,'',false,{},new Date(),Object.create(sample),
    {...sample,profile:'linear'}, {...sample,profile:null},
    {...sample,inlet_cm2:200},{...sample,frequency_Hz:50},{...sample,alpha_Np_m:undefined},
    {...sample,k_rad_m:NaN},{...sample,rhoC_Pa_s_m:Infinity},{...sample,alpha_Np_m:-Infinity},
    {...sample, length_m:'0.78'},{...sample, length_m:null},{...sample,[Symbol()]:1},
    Object.defineProperty({...sample},'length_m',{get(){throw Error('getter')}})];
  for (const field of Object.keys(sample)) {
    const x={...sample};
    delete x[field];
    invalid.push(x);
  }
  for (const d of invalid) for (const enter of [fromUnknown,evaluate])
    assert.deepEqual(enter(trap,d),fail('INPUT_SHAPE','input'));
  assert.equal(visits,0);
});

test('Q1: no new numeric bounds, original code and path retained on a physical rejection',()=>{
  for (const [change,code,path] of [
    [{inlet_m2:0},'INVALID_NUMBER','S0'],[{outlet_m2:-.1},'INVALID_NUMBER','S1'],
    [{length_m:-1},'INVALID_NUMBER','length_m'],[{rhoC_Pa_s_m:0},'INVALID_NUMBER','rhoC'],
    [{k_rad_m:-1},'INVALID_NUMBER','k'],[{alpha_Np_m:-.1},'INVALID_NUMBER','alpha'],
    [{inlet_m2:1e-9},'AREA_CONTRAST','geometry'],[{alpha_Np_m:16},'EXCESS_ATTENUATION','loss']
  ]){
    const d={...sample,...change};
    assert.throws(()=>engine.matrix(d.profile,d.inlet_m2,d.outlet_m2,d.length_m,
      d.rhoC_Pa_s_m,d.k_rad_m,d.alpha_Np_m),e=>e instanceof RangeError && e.code===code && e.path===path);
    const reply=fromUnknown(engine,d);
    assert.deepEqual(reply,fail(code,path));
    assert.deepEqual(wire(reply),reply);
  }
});

test('Q1: malformed responses, units and unexpected exceptions are never accepted',()=>{
  const valid=engine.matrix('cone',.01,.02,.4,415,.52);
  const malformed=[null,{},[],{...valid,extra:1}];
  for (const field of Object.keys(valid)) {
    const x={...valid};
    delete x[field];
    malformed.push(x);
    for (const value of [undefined,null,[1],[1,2,0],['1',2],[0,Infinity],[NaN,0],
      [0,,],{re:0,im:0},Object.defineProperty([1,2],0,{get(){throw Error('getter')}})])
      malformed.push({...valid,[field]:value});
  }
  for (const value of malformed)
    assert.deepEqual(fromUnknown({matrix:()=>value},sample),fail('OUTPUT_SHAPE','matrix'));
  for (const exc of [new Error('infrastructure'),null,new RangeError('unknown'),
    Object.assign(new RangeError(),{code:'INVALID_NUMBER',path:'unit'}),
    Object.assign(new RangeError(),{code:'AREA_CONTRAST',path:'loss'})])
    assert.throws(()=>fromUnknown({matrix(){throw exc}},sample),e=>e===exc);
});
