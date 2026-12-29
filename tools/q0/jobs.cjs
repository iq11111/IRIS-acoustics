// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// No project conversion or physics here. Use the stock SI examples and the registry.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const revision = '03965becd6f521d9bdb88ad53cc1c0286b4093ab';
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const digest = obj => hash(JSON.stringify(obj));
function check(ok, note) { if (!ok) throw new Error(note); }
function files(root, dir) {
  const result = [];
  function walk(k) {
    const p = path.join(root, k), st = fs.lstatSync(p);
    if (st.isDirectory()) for (const child of fs.readdirSync(p)) walk(k + '/' + child);
    else if (st.isFile()) result.push(k);
    else throw new Error('Nonregular source: ' + k);
  }
  walk(dir);
  return result;
}
function fingerprint(root, dirs=['src/core','src/modules']) {
  const names = dirs.flatMap(d=>files(root, d)).sort();
  return hash(names.map(k => k+'\0'+hash(fs.readFileSync(path.join(root,k)))+'\n').join(''));
}
const pin = '5cffe82b20d71793b3827fc209703a202968614bb16549ac3c693be9715a5f3d';
function envelope(jobs) {
  return {schema:'iris.compute.jobs/1',revision,sourceSHA256:pin,jobs};
}
function fixtures(root) {
  root=path.resolve(root);
  check(fingerprint(root)===pin, 'Wrong solver revision');
  const read = name=>JSON.parse(fs.readFileSync(path.join(root,'examples',name+'.json'),'utf8'));
  const kit=require(path.join(root,'src/modules/kit.cjs'));
  const {start}=kit.setup([kit.rect(),require(path.join(root,'src/modules/box-vented.cjs')).builtIn()]);
  const input=read('vented');
  input.port.length_m=.260;
  const normal=start(input), blocked=structuredClone(normal);
  blocked.modules.find(x=>x.id==='box.vented').version='999.0.0';
  // Order is deliberately different from both alphabetic order and completion order.
  return {
    si:envelope([{id:'sealed-1',input:read('sealed')},{id:'port-220',input:read('vented')},{id:'ema-2s2p',input:read('ema-four')}]),
    modules:envelope([{id:'port-260',input:normal},{id:'blocked-version',input:blocked}])
  };
}
module.exports={revision,pin,fixtures,hash,digest,files,fingerprint,check};
