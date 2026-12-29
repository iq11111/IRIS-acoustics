// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Usage: node tools/chambers/solve.cjs network.json [new-result.json]
const fs=require('node:fs');
const solver=require('../../src/core/chambers.cjs');
try{
  const [file,target,...extra]=process.argv.slice(2);
  if(!file||extra.length)throw Error('Usage: node tools/chambers/solve.cjs network.json [new-result.json]');
  if(!fs.statSync(file).isFile()||fs.statSync(file).size>3000000)throw Error('Expected a small SI network JSON');
  const input=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  const engine=input?.schema==='iris.taper.si/1'?require('../../src/core/taper.cjs'):
    input?.schema==='iris.waveguide.si/1'?require('../../src/core/waveguide.cjs'):solver;
  const result=JSON.stringify(engine.solve(input))+'\n';
  if(target)fs.writeFileSync(target,result,{flag:'wx',mode:0o600});
  else process.stdout.write(result);
}catch(e){
  console.error(JSON.stringify({ok:false,code:e.code||'INVALID_INPUT',path:e.path??'input',
    message:e instanceof SyntaxError?'Expected JSON':e.message}));
  process.exitCode=1;
}
