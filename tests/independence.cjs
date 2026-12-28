// Independent allowlist. Changes to static imports must also be reviewed here.
'use strict';
const path=require('node:path').posix;
const entries=[["transducer","TransducerSI",[]],
  ["../geometry/airbox","AirBoxSI",[]],
  ["network","NetworkSI",[0]],
  ["piston","PistonSI",[0,2,1]],
  ["sealed","SealedSI",[3,1]],
  ["project-basis","ProjectBasisSI",[0]],
  ["sealed-project","SealedProject",[4,5]],
  ["project-inputs","ProjectInputs2",[6]],
  ["worker-revision","WorkerRevision2",[]],
  ["../geometry/tube","TubeSI",[]],
  ["boundary","BoundarySI",[]],
  ["vented","VentedSI",[3,2,0,1,9,10]],
  ["vented-project","VentedProject",[11,5,9]],
  ["ema-graph","EMAGraphSI",[2,3,4,11]],
  ["ema-flow","EMAFlowSI",[0,3]],
  ["ema","ArraySI",[13,0,3,14,4,11]],
  ["ema-project","ArrayProject",[5,6,12,13,14,15,4,11]]];
const names=entries.map(e=>e[0]),links=entries.map(e=>e[1]),deps=entries.map(e=>e[2]);
const files=names.map(n=>path.normalize('src/core/'+n+'.cjs'));
const request=(i,j)=>{
 const s=path.relative(path.dirname(files[i]),files[j]);
 return s.startsWith('.')?s:'./'+s;
};
module.exports={names,links,deps,files,request};
