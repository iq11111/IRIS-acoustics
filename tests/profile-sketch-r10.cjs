// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const wizard = require('../src/ui/wizard-draft.cjs');
const variants = require('../src/ui/variants-r2.cjs');

const measurements = Object.freeze({
  d1:'180', d2:'155', d3:'100', h1:'5', h2:'22,00', h3:'10',
  outer:'180', curve:'+10'
});
const rawProject = Object.freeze({ profileSketchR10: measurements, profile15: null, isobaric:'single' });

test('a deferred profile and an explicitly omitted wizard draft preserve the original strings', () => {
  const saved = wizard.profileSketch(measurements);
  assert.notEqual(saved, measurements);
  assert.deepEqual(saved, measurements);
  saved.curve = '4,25';
  assert.equal(measurements.curve, '+10');
  const doc = {
    schema:wizard.schema, step:2,
    state:{v:{...measurements, ventMin:'0'}, omitProfileR10:true, origin:'Вручную', watts:false,
      profilePistonR10:'flat', kind:'vented', pair:'single', wire:'parallel', port:'tube'}
  };
  const reopened = wizard.read(JSON.parse(JSON.stringify(doc)));
  assert.deepEqual(reopened, {step:2,state:doc.state});
  reopened.state.v.curve = '4,25';
  assert.equal(reopened.state.omitProfileR10, true);
  assert.equal(doc.state.v.curve, '+10');
  assert.throws(() => wizard.read({...doc,state:{...doc.state,omitProfileR10:'true'}}));
  assert.throws(() => wizard.read({...doc,state:{...doc.state,profilePistonR10:'box'}}));
});

test('sketch metadata accepts only known fields with bounded nonempty text and no computed results', () => {
  for (const bad of [null, [], {}, {curve:10}, {curve:'  '}, {curve:'3'.repeat(501)},
    {curve:'10',units:'mm'}, {vtc:'1.5'}, {piston:'dome'}, {curve:'0',piston:'unknown'}, {d1:'180', profile15:{d1:180}},
    JSON.parse('{"__proto__":"unrecognized"}')]) assert.throws(() => wizard.profileSketch(bad));
  for (const piston of ['flat','dome']) assert.deepEqual(wizard.profileSketch({...measurements,piston}), {...measurements,piston});
  for (const curve of ['0','+10','4,250','1e','не измерено']) {
    assert.deepEqual(wizard.profileSketch({curve}), {curve});
  }
});

test('target alignment and actual driver connections independently guard chamber-dependent uses', () => {
  for (const kind of ['sealed','vented']) wizard.checkProfileUse(rawProject,kind);
  for (const kind of ['horn','isoSealed','isoVented']) assert.throws(() => wizard.checkProfileUse(rawProject,kind));
  for (const wiring of ['parallel','series']) {
    for (const props of [{fold:'qw'},{fold:'bh'},{activePR25:true},{bp22:{order:4}}]) {
      const project = {...rawProject,...props,isobaric:wiring};
      // These labels take precedence over the pair in the R2 display taxonomy.
      assert(!variants.kind(project).startsWith('iso'));
      assert.throws(() => wizard.checkProfileUse(project,variants.kind(project)));
      delete project.profileSketchR10;
      wizard.checkProfileUse(project,variants.kind(project));
    }
  }
  assert.throws(() => wizard.checkProfileUse({...rawProject,horn:true},'ortho'));
});
