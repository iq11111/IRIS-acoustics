// SPDX-License-Identifier: AGPL-3.0-only
// node tests/tube-restore.cjs path/to/R6-Full.html path/to/R5-Full.html
// Use trusted standalone builds. Project records are data and never evaluated.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const savedProject = require('./tube-restore.json');

function fixtures() {
  const base = structuredClone(savedProject.params);
  const common = {...base, w:670, h:630, d:625, x:195, y:210,
    px:481, py:411, pd:120, pl:143, t:18, vent:true, slot:false};
  const round = {...common, flare29:{out:22, in:19.5}};
  const oval = {...common, ph29:60, flare29:{out:0, in:11.5}};
  const second = {pd:70, ph29:44, px:497, py:170, pl:110, tubeId28:2, flare29:{out:7, in:8}};
  const clearBrace = {face:'front', x1:20, y1:20, x2:100, y2:20, b:9, h:20};
  return {
    valid:{
      'round':base, 'oval/outer-zero':oval,
      'round/inner-zero':{...round, flare29:{out:12.75, in:0}},
      'round/straight-ends':{...round, flare29:{out:0,in:0}},
      'round+oval/secondary-only':{...common, flare29:null, ports20:[second]},
      'round+oval/with-brace':{...round, ports20:[second], stiffeners:[clearBrace]}
    },
    invalid:{
      'overlap':[{...round, flare29:{out:100, in:44}},/перекрываются/],
      'collar-at-sidewall':[{...round, px:50},/вырез пересекает стенку/],
      'two-tubes-intersect':[{...round, ports20:[{...second,px:round.px,py:round.py}]},/пересечение с трубой/],
      'brace-through-mouth':[{...round, stiffeners:[{...clearBrace,x1:400,y1:393,x2:535,y2:393}]},/пересекает ребро/],
      'negative-radius':[{...round,flare29:{out:2,in:-1}},/оба радиуса/],
      'missing-inner-radius':[{...round,flare29:{out:0}},/оба радиуса/],
      'radius-as-text':[{...round,flare29:{out:'12',in:0}},/оба радиуса/]
    }
  };
}

function exercise(file, historical) {
  const html = fs.readFileSync(file,'utf8');
  const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), m=>m[1]);
  const appIndex = scripts.findIndex(s=>s.includes('function validate(data){'));
  const app = scripts[appIndex];
  const start = app.indexOf('try{const saved=bridge19.enabled');
  const end = app.indexOf('let future22=',start);
  const editor = app.indexOf('const BellUI29=');
  const editorEnd = app.indexOf('\n})();',editor) + '\n})();'.length;
  assert.ok(start>=0 && end>start && editor>end && editorEnd>editor,'Missing startup boundary');
  const first = scripts.findIndex(s=>s.includes('const DW29='));
  assert.ok(first>=0 && first<appIndex,'Missing standalone dependencies');

  const events = {addEventListener(){}};
  const element = {...events,dataset:{},querySelectorAll(){return []}};
  const document = {...events,getElementById(){return element},querySelectorAll(){return []},
    querySelector(){return null},documentElement:{lang:'ru',dataset:{}}};
  let raw;
  const storage = {getItem(key){return key==='iris.boxlab.v29'?raw:null}};
  const results = {};
  const context = vm.createContext({document,window:events,localStorage:storage,URL,structuredClone,
    location:{protocol:'file:',pathname:'/IRIS-29.2.html'},setTimeout(){},clearTimeout(){},
    cold(api) {
      const {valid,invalid} = fixtures();
      // A sealed active project can contain a vented configuration and an A snapshot.
      // Its own port is disabled. The same validator must reach both nested leaves.
      const stored = api.project(valid.round);
      const sealed = {...valid.round,vent:false,flare29:null,workspaceR2:{
        version:1,stored:{vented:stored},slots:[{id:'A',title:'Oval',project:api.project(valid['oval/outer-zero'])}],axes:{}
      }};
      for (const [name,q] of Object.entries({...valid,'sealed+stored+pin':sealed})) {
        raw=JSON.stringify(q);
        const expectedFailure = historical && name!=='round/straight-ends';
        const result=api.restore();
        assert.equal(result.failed,expectedFailure,name+' cold storage');
        if(expectedFailure) {
          assert.throws(()=>api.validate(q),e=>e.name==='ReferenceError' && /BellUI29/.test(e.message),name);
          assert.equal(q.fold,'',name+' recorded alignment');
          assert.equal(result.q.fold,'qw',name+' historical fallback');
        } else {
          const loaded=api.validate(q);
          assert.deepEqual(structuredClone(result.q),structuredClone(loaded),name+' startup value');
          const expected = q.flare29?.in || q.flare29?.out ? q.flare29 : null;
          assert.deepEqual(structuredClone(loaded.flare29),expected,name);
          assert.deepEqual(structuredClone(loaded.ports20?.map(t=>t.flare29)),
            q.ports20?.map(t=>t.flare29),name+' secondary tubes');
          assert.deepEqual(structuredClone(loaded.workspaceR2),structuredClone(q.workspaceR2),name);
        }
      }
      if(!historical) for (const [name,[q,reason]] of Object.entries(invalid)) {
        raw=JSON.stringify(q);
        assert.equal(api.restore().failed,true,name+' cold refusal');
        assert.throws(()=>api.validate(q),reason,name+' cold diagnostic');
      }
    },
    warm(api) {
      const {valid,invalid}=fixtures();
      assert.deepEqual(structuredClone(api.project(api.migrate(savedProject))),savedProject,
        'unchanged user export, including inactive R2 configurations');
      for (const [name,q] of Object.entries(valid)) {
        const measured=api.measure(q);
        const opened=api.migrate(api.project(api.validate(q)));
        assert.deepEqual(structuredClone(measured),structuredClone(api.measure(opened)),name+' JSON round trip');
        const tubes = [q,...(q.ports20 || [])];
        const shapes = measured.geometry.parallel20?.map(t=>t.shape) || [measured.geometry];
        assert.equal(shapes.length,tubes.length,name+' tube count');
        tubes.forEach((tube,i)=>{
          const profile = shapes[i].bell29;
          assert.equal(profile?.outer.R ?? 0,tube.flare29?.out ?? 0,name+' outside radius');
          assert.equal(profile?.inner.R ?? 0,tube.flare29?.in ?? 0,name+' inside radius');
          if (profile) {
            const allowance=2*tube.flare29.out+6; // Two lips plus two 3 mm walls.
            assert.equal(profile.boreX,tube.pd+allowance,name+' cut width');
            assert.equal(profile.boreY,(tube.ph29 ?? tube.pd)+allowance,name+' cut height');
          }
        });
        assert.equal(measured.model.rows.length,513,name);
        for (const row of measured.model.rows) for (const k of ['f','spl','db','phase','z','air','exc','power']) {
          assert.ok(Number.isFinite(row[k]),name+' '+k);
        }
        assert.ok(measured.model.fb>0 && measured.model.net>0,name);
        results[name]=structuredClone(measured);
      }
      for (const [name,[q,reason]] of Object.entries(invalid)) {
        assert.throws(()=>api.validate(q),reason,name+' warm refusal');
      }
    }
  });
  // Load the same ordinary scripts as the application (no text/plain workers).
  for (const s of scripts.slice(first,appIndex)) vm.runInContext(s,context,{filename:'standalone-dependency.js'});

  // Observe the real synchronous localStorage read. Run it once per case from
  // the same pre-restore state. Only the browser surfaces above are substituted.
  // Then initialise the actual editor and exercise ordinary import from the
  // same scope, without starting unrelated painting, workers or history storage.
  const hooks = `
    const seedR6 = p;
    const apiR6 = {validate, project:Format20.project, migrate:Format20.migrate,
      restore() {
        p=seedR6; restoreFailed15=false;
        ${app.slice(start,end)}
        return {q:p,failed:restoreFailed15};
      },
      measure(q) {
        const params=validate(q);
        return {geometry:portGeometry(params),model:simulate(working(params))};
      }
    };
    globalThis.cold(apiR6);
    ${app.slice(editor,editorEnd)}
    globalThis.warm(apiR6);
    return;
  `;
  vm.runInContext(app.slice(0,start)+hooks+app.slice(end,editor)+app.slice(editorEnd),context,
    {filename:'standalone-restore.js',timeout:30000});
  return results;
}
const [fixed,old] = process.argv.slice(2);
assert.ok(fixed && old,'Expected fixed and historical Full HTML paths');
const before=exercise(old,true);
const after=exercise(fixed,false);
assert.deepEqual(after,before,'R6 geometry, tuning, losses, derived metrics and every response row vs R5');
console.log(JSON.stringify({ok:true,valid:6,coldControls:7,invalid:7,matchedRows:6*513}));
