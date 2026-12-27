// Independent check, including wrap-around and both one-sided endpoints.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('src/core/ortho.01.inc.js','utf8');
const delay=vm.runInNewContext(src.slice(src.indexOf('function delayOrtho29('),src.indexOf('function orthoPlot27('))+';delayOrtho29',{}, {timeout:500});
for(const ms of [-7,0,2.1,10,30]){
 const signal={limit:250,sample(f){const phi=-.002*Math.PI*f*ms;return {phase:Math.atan2(Math.sin(phi),Math.cos(phi))*180/Math.PI}}};
 for(const f of [10,49.999,50,50.001,100,150,249.999,250])assert.ok(Math.abs(delay(signal,f)-ms)<1e-8);
}
console.log('PASS ORTHO group delay, 40 analytic checks in ms including phase wraps');
