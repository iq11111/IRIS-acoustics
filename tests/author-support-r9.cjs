// SPDX-License-Identifier: AGPL-3.0-only
// Offline PC checks for the built editions. Browser behavior is covered by the companion Playwright test.
'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const kit = require('../src/modules/kit.cjs');
const controls = require('./author-support-controls.json');
const url = 'https://www.donationalerts.com/r/mikhalych_4130';
const sha = value => crypto.createHash('sha256').update(value).digest('hex');

function verifyEdition(file) {
  const html = fs.readFileSync(file, 'utf8');
  const compact = path.basename(file) === 'IRIS-Compact.html';
  const anchors = [...html.matchAll(/<a\b[^>]*\bdata-author-support\b[^>]*>/gi)].map(match => match[0]);
  assert.equal(anchors.length, compact ? 0 : 2, 'Desktop header and new-project wizard');
  for (const a of anchors) {
    assert.ok(a.includes('href="'+url+'"'));
    assert.match(a, /target="_blank"/);
    assert.match(a, /rel="noopener noreferrer"/);
    assert.match(a, /aria-label="Помощь автору"/);
    assert.doesNotMatch(a, /\b(?:on\w+|ping|download|attributionsrc)\s*=/i);
  }
  // The modular header is rendered in a shadow root in both the embedded workbench and Compact.
  assert.ok(html.includes("link.href='"+url+"'"));
  assert.ok(html.includes("link.target='_blank'") && html.includes("link.rel='noopener noreferrer'"));
  assert.ok(html.includes("link.setAttribute('aria-label',name)"));
  assert.ok(html.includes("'Помощь автору','Support the author'"));
  assert.ok(!html.includes('@IRIS_SUPPORT_URL@'));
  assert.equal(html.split('donationalerts.com').length-1, anchors.length+1,
    'Every occurrence of the destination belongs to a navigation link');
  if (compact) {
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 1);
    const digest = crypto.createHash('sha256').update(scripts[0][1]).digest('base64');
    assert.ok(html.includes("script-src 'sha256-"+digest+"'"));
    assert.ok(html.includes("connect-src 'none'"));
  }
  return {name:path.basename(file),bytes:Buffer.byteLength(html),sha256:sha(html)};
}

function close(actual, expected, name) {
  if (expected === null) return assert.equal(actual, null, name);
  assert.ok(Number.isFinite(actual) && Number.isFinite(expected), name);
  const tolerance = controls.absoluteTolerance + controls.relativeTolerance*Math.abs(expected);
  assert.ok(Math.abs(actual-expected) <= tolerance, name);
}

function verifyResponse(kind) {
  const control = controls.cases[kind];
  const model = require('../src/modules/box-'+kind+'.cjs').builtIn();
  const {registry} = kit.setup([kit.rect(),model]);
  const run = registry.run(control.project);
  assert.ok(run.ok, kind);
  const {rows,volume,alignment} = run.result;
  assert.equal(rows.length,control.rowCount);
  for (const [result,reference] of [[volume,control.volume],[alignment,control.alignment]]) {
    assert.deepEqual(Object.keys(result).sort(),Object.keys(reference).sort());
    for (const [key,value] of Object.entries(reference)) close(result[key],value,kind+' '+key);
  }
  for (const {index,values} of control.samples)
    for (const [key,value] of Object.entries(values)) close(rows[index][key],value,kind+' '+index+' '+key);
  return {kind,points:rows.length,sampledPoints:control.samples.length,
    exactBaselineRows:sha(JSON.stringify(rows)) === control.orderedRowsSHA256};
}

const folder = process.argv[2];
if (!folder || process.argv.length !== 3) throw Error('Usage: node tests/author-support-r9.cjs <built-html-directory>');
const editions = ['IRIS-29.2.html','IRIS-Car.html','IRIS-Home.html','IRIS-Compact.html']
  .map(file => verifyEdition(path.join(folder,file)));
const responses = ['sealed','vented'].map(verifyResponse);
console.log(JSON.stringify({pass:true,editions,responses}));
