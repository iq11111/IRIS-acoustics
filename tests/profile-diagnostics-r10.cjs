// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('../src/room/profile.02.inc.js');
const measured = Object.freeze({d1:180, d2:155, d3:100, h1:5, h2:22, h3:10, outer:180, curve:10});
const driver = {diam:225, dims:{piston:'cone'}};
const flat = {...measured, curve:0};

function rejects(fn, code, fields) {
  let reason;
  assert.throws(fn, error => {
    assert.ok(error instanceof RangeError);
    assert.equal(error.code, code);
    assert.deepEqual(error.fields, fields);
    assert.notEqual(api.message(error, 'en'), api.message(error, 'ru'));
    reason = error;
    return true;
  });
  return reason;
}

test('The reported bow reverses the slope inside the cone annulus', () => {
  // Evaluate the two ends and vertex of the independent quadratic interpolant.
  const c = measured.curve, drop = measured.h2-measured.h1;
  const u = (4*c-drop)/(8*c);
  assert.equal(u, .2875);
  assert.equal(measured.h2-drop*u+4*c*u*(1-u), 25.30625);
  assert.ok(-drop+4*c > 0 && -drop-4*c < 0);
  const error = rejects(() => api.forDriver(measured, driver), 'CONE_CURVE_LIMIT', ['curve']);
  assert.equal(error.limitMm, 4.25);
  assert.match(api.message(error,'ru'), /4,25 мм/);
  assert.match(api.message(error,'en'), /4\.25 mm/);
  assert.equal(measured.curve, 10);
  assert.equal(api.geometry({...driver, profile15:measured}), null);
});

test('Symmetric limits follow the measured H1 and H2 including equal heights', () => {
  for (const [h1,h2] of [[5,22],[3,23],[6,7],[12,12]]) {
    const limit = (h2-h1)/4;
    for (const curve of [-limit,0,limit])
      assert.equal(api.forDriver({...measured,h1,h2,curve},driver).curve, curve);
    for (const curve of [limit+.01,-limit-.01,10,-10]) {
      const error = rejects(() => api.clean({...measured,h1,h2,curve}), 'CONE_CURVE_LIMIT',['curve']);
      assert.equal(error.limitMm,limit);
    }
  }
  assert.equal(api.clean({...measured,curve:4}).curve,4);
});

test('Range, ordering, cap, surround and mount diagnostics identify participating measurements', () => {
  for (const [patch,code,fields] of [
    [{d1:NaN},'PROFILE_NUMBER',['d1']],
    [{h3:Infinity},'PROFILE_NUMBER',['h3']],
    [{d3:0},'CAP_DIAMETER',['d3']],
    [{d2:181},'DIAMETER_ORDER',['d1','d2']],
    [{d2:99},'DIAMETER_ORDER',['d2','d3']],
    [{d1:90,d2:91},'DIAMETER_ORDER',['d1','d2','d3']],
    [{outer:155},'SURROUND_INNER',['outer','d2']],
    [{outer:181},'SURROUND_OUTER',['outer','d1']],
    [{h2:4},'CONE_DEPTH_ORDER',['h1','h2']],
    [{h3:73},'CAP_SEGMENT_HEIGHT',['h2','h3','d3']],
    [{h1:null,d2:null},'PROFILE_INCOMPLETE',['d2','h1']],
    [{total:1},'PROFILE_CHAMBER_VOLUME',['rest','total']],
    [{deff:0},'EFFECTIVE_DIAMETER',['deff']]
  ]) rejects(() => api.clean({...flat,...patch}),code,fields);
  for (const [mount,code,fields] of [
    [{diam:179},'PROFILE_FLANGE',['d1','diam']],
    [{dims:{piston:'dome'}},'PROFILE_PISTON',['piston']]
  ]) {
    rejects(() => api.forDriver(flat,mount),code,fields);
    assert.equal(api.geometry({...mount,profile15:flat}), null);
  }
  assert.equal(api.forDriver(null,driver), null);
  assert.deepEqual(api.clean({deff:140}), {deff:140});
  assert.equal(api.geometry({profile15:{deff:140}}), null);
  rejects(() => api.forDriver({curve:0},driver), 'PROFILE_INCOMPLETE',['d1','d2','d3','h1','h2','h3']);
});

test('The editor can keep a standalone effective diameter or clear all measurements', () => {
  const editor = {requireProfile:false};
  assert.equal(api.forDriver({curve:0},driver,editor), null);
  assert.equal(api.forDriver(null,driver,editor), null);
  assert.deepEqual(api.forDriver({deff:140},driver,editor), {deff:140});
  rejects(() => api.forDriver({deff:140,h1:5},driver,editor),
    'PROFILE_INCOMPLETE',['d1','d2','d3','h2','h3']);
  rejects(() => api.forDriver(flat,{diam:175},editor), 'PROFILE_FLANGE',['d1','diam']);
});

test('R9 accepted profiles keep geometry, height samples and integrated front volume', () => {
  // Recorded on R9 e672189 with Node 24. Compare in mm / cm³ at full precision
  // (relative 1e-12 or 1e-12 absolute also allows platform math-library drift).
  const cases = [
    [{...measured,curve:4.25}, 'single', 31.723602957684026, 298.54278648751574, 1.25,
      [0,25,50,63.75,83.75,90], [10,12.874101945506029,22,17.75,-1.25,5]],
    [{d1:160,d2:131,d3:51,h1:6,h2:29,h3:34,curve:-5.75}, 'unknown', 29.89890183861456, 241.19747767537706, 0,
      [0,12.75,25.5,45.5,72.75,80], [34,32.78535458357918,29,11.75,6,6]],
    [{d1:240,d2:190,d3:74,h1:10,h2:52,h3:35,outer:230,example:true}, 'double', 35.90972307917768, 973.1941063761252, 0,
      [0,18.5,37,66,107.5,120], [35,38.64545788560118,52,31,5.669872981077806,10]]
  ];
  function near(actual, expected) {
    assert.ok(Math.abs(actual-expected) <= 1e-12*Math.max(1,Math.abs(expected)), actual+' vs '+expected);
  }
  for (const [raw,surround,angle,cc,protrusion,r,z] of cases) {
    const d = api.forDriver(Object.freeze(raw),{diam:250});
    const geometry = api.geometry({profile15:d,diam:250,surround});
    assert.deepEqual(d,{...raw,curve:raw.curve??0});
    near(geometry.angle,angle);
    near(api.volume(geometry).cc,cc);
    near(api.volume(geometry).protrusion,protrusion);
    for (let i=0; i<r.length; ++i) near(api.atRadius(geometry,r[i]),z[i]);
  }
});

test('Front horn Vtc requires confirmed geometry and a separately measured remainder', () => {
  for (const profile15 of [null, measured, {deff:140}])
    assert.throws(() => api.chamber({profile15,horn:true},0.1), RangeError);
  assert.throws(() => api.chamber({profile15:flat,horn:true,dims:{piston:'flat'}},0.1),RangeError);
  assert.throws(() => api.chamber({profile15:flat,horn:true},NaN), RangeError);
  const p={profile15:flat,horn:true,vtc:7};
  const geometry=api.geometry(p);
  const next=api.chamber(p,.1);
  assert.equal(next.vtc,.1+api.volume(geometry).litres);
  assert.equal(p.vtc,7);
});
