#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// This is an example host, not a second solver or the v29 project loader.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const sealed=require('../src/core/sealed.cjs');
const vented=require('../src/core/vented.cjs');
const api=require('../src/modules/registry.cjs');
function solve(text,builtIn){
  const input=JSON.parse(text.replace(/^\uFEFF/,''));
  if(builtIn)input.frequencies_Hz=sealed.grid513();
  if(input.schema===sealed.schema)return sealed.solve(input);
  if(input.schema===vented.schema)return vented.solve(input);
  if(input.schema===require('../src/core/ema.cjs').schema)return require('../src/modules/box-ema.cjs').setup().solve(input);
  if(input.format!==api.format)throw new RangeError('Expected SI or modular project');
  const kit=require('../src/modules/kit.cjs');
  const {registry}=kit.setup([kit.rect(),require('../src/modules/box-sealed.cjs').builtIn(),
    require('../src/modules/box-vented.cjs').builtIn(),
    require('../src/modules/box-ema.cjs').builtIn(),require('../src/modules/axial.cjs').builtIn()]);
  const {doc}=registry.open(text);
  const {ok,issues,result,extras,executed}=registry.run(doc);
  if(!ok)throw Object.assign(new RangeError(issues.map(x=>x.id+' '+x.code).join(', ')),{code:'PROJECT_BLOCKED'});
  return {api:api.api,issues,executed,result,extras};
}
const args=process.argv.slice(2);
const builtIn=args.length===0;
if(args.length>1){
  console.error('Usage: node examples/solve.cjs [input-si.json|-]');
  process.exitCode=2;
}else try{
  const file=builtIn?path.join(__dirname,'sealed.json'):args[0]==='-'?0:args[0];
  const result=solve(fs.readFileSync(file,'utf8'),builtIn);
  process.stdout.write(JSON.stringify(result)+'\n');
}catch(error){
  console.error(JSON.stringify({code:error.code||error.name,field:error.path||null,message:error.message}));
  process.exitCode=1;
}
