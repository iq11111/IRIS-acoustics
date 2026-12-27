#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// This is an example host, not a second solver or the v29 project loader.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const sealed=require('../src/core/sealed.cjs');
const args=process.argv.slice(2);
const builtIn=args.length===0;
if(args.length>1){
  console.error('Usage: node examples/solve.cjs [input-si.json|-]');
  process.exitCode=2;
}else try{
  const file=builtIn?path.join(__dirname,'sealed.json'):args[0]==='-'?0:args[0];
  const input=JSON.parse(fs.readFileSync(file,'utf8'));
  if(builtIn)input.frequencies_Hz=sealed.grid513();
  const result=sealed.solve(input);
  process.stdout.write(JSON.stringify(result)+'\n');
}catch(error){
  console.error(JSON.stringify({code:error.code||error.name,field:error.path||null,message:error.message}));
  process.exitCode=1;
}
