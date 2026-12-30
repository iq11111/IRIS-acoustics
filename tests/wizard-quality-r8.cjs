'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const quality = require('../src/ui/wizard-quality.cjs');
const within = (key, n) => Number.isFinite(n) && n >= (key === 'qts' ? .001 : .01) && n <= (key === 'qms' ? 300 : 100);
const record = (inputs, calculated) => quality.record(k => inputs[k], calculated);
const roundTrip = value => JSON.parse(JSON.stringify(value));
function near(actual, expected) {
 assert.ok(Math.abs(actual - expected) <= 2e-13 * Math.max(Math.abs(expected), 1), actual+' vs '+expected);
}

test('three inverses match reciprocal-Q arithmetic at full precision', () => {
 const qts = .498, qes = .558, qms = 1 / (1/qts - 1/qes);
 near(quality.candidate('qms', {qts, qes}), 4.6314);
 near(quality.candidate('qms', {qts, qes}), qms);
 near(quality.candidate('qes', {qts, qms}), qes);
 near(quality.candidate('qts', {qes, qms}), qts);
 const accepted = quality.candidate('qms', {qts, qes});
 assert.notEqual(accepted, Number(accepted.toFixed(3)));
 assert.equal(quality.display(accepted,true), '4.6314');
 assert.equal(quality.display(accepted,false), '4,6314');
 assert.notEqual(accepted, Number(quality.display(accepted,true)));
 assert.equal(roundTrip(accepted), accepted);
});

test('unknown, zero, negative, nonnumeric and impossible pairs never yield candidates', () => {
 for (const [key, values] of [
  ['qms',{qts:.5,qes:.5}], ['qms',{qts:.51,qes:.5}], ['qes',{qts:.5,qms:.45}],
  ['qts',{qes:-1,qms:5}], ['qts',{qes:0,qms:5}], ['qts',{qes:'.4',qms:5}],
  ['qes',{qms:5}], ['qts',{qes:NaN,qms:5}], ['qms',{qts:.5,qes:Infinity}], ['other',{}]
 ]) assert.equal(quality.candidate(key, values), undefined);
 // A mathematically finite inverse can exceed the supported input range.
 assert.ok(!within('qms', quality.candidate('qms', {qts:.5, qes:.500001})));
});

test('a two-input project keeps its missing wizard field empty after JSON', () => {
 for (const empty of quality.keys) {
  const values = {qts:.498, qes:.558, qms:4.6314};
  delete values[empty];
  const project = {...values, [empty]:quality.candidate(empty, values)};
  const stored = roundTrip(record(values, {}));
  const restored = quality.read(stored, project, within);
  assert.deepEqual(restored.values, values);
  assert.deepEqual(restored.calculated, {});
  assert.ok(!(empty in restored.values));
 }
});

test('accepted/entered origin survives JSON, manual replacement and driver changes', () => {
 const inputs = {qts:.498, qes:.558};
 inputs.qms = quality.candidate('qms', inputs);
 const stored = roundTrip(record(inputs, {qms:true}));
 assert.equal(stored.inputs.qms.value, inputs.qms);
 assert.deepEqual(quality.read(stored,inputs,within), {values:inputs,calculated:{qms:true}});
 assert.equal(quality.read(stored,{...inputs,qms:7},within), null);
 assert.equal(record({...inputs,qms:7},{}).inputs.qms.origin,'entered');
});

test('published rounded LAB 12 Q values remain separate from inverse estimates', () => {
 // https://eminence.com/products/lab_12 , LAB 12 (6 ohm), T/S data table.
 const factory = {qms:13.32, qes:.39, qts:.38};
 const stored = roundTrip(record(factory, {}));
 near(quality.candidate('qms',factory),14.82);
 const total = quality.candidate('qts',factory);
 near(total, 1/(1/factory.qes+1/factory.qms));
 assert.equal(Number(total.toFixed(2)), factory.qts);
 assert.deepEqual(quality.read(stored,factory,within),{values:factory,calculated:{}});
});

test('reject malformed origin, shape, nonfinite and out-of-range Q metadata', () => {
 const good = record({qts:.498,qes:.558}, {});
 for (const bad of [
  {...good, version:2}, {...good, inputs:[1,2]}, {...good, inputs:{qts:good.inputs.qts}},
  {...good, inputs:{...good.inputs, fs:{value:33,origin:'entered'}}},
  ...[NaN, Infinity, 0, null, 301, '1'].map(value => ({...good, inputs:{...good.inputs,qms:{value,origin:'calculated'}}})),
  {...good, inputs:{...good.inputs, qts:{value:.498,origin:'other'}}}
 ]) assert.throws(() => quality.read(bad,{},within));
});
