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
  ["acoustic-ops","AcousticOpsSI",[0,3]],
  ["../geometry/rect-duct","RectDuctSI",[9,13]],
  ["duct-load","DuctLoadSI",[3,2,0,1,14,10]],
  ["ema-graph","EMAGraphSI",[2,3,4,11,15,13]],
  ["ema-flow","EMAFlowSI",[0,3]],
  ["ema","ArraySI",[16,0,3,17,4,11,15]],
  ["ema-project","ArrayProject",[5,6,12,16,17,18,4,11]],
  ["duct-project","DuctProject",[5,12,19,16,17,18,15,14]],
  ["chamber-circuit","ChamberCircuitSI",[0,2,3,13]],
  ["../geometry/chambers","ChamberGeometrySI",[9,14]],
  ["../geometry/passive","PassiveGeometrySI",[1]],
  ["passive","PassiveBranchSI",[0,3,21,23]],
  ["chamber-plan","ChamberPlanSI",[0,2,3,22,21,16,24]],
  ["chambers","ChambersSI",[0,3,21,25,24]],
  ["chamber-project","ChamberProject",[0,5,21,25,26]],
  ["passive-project","PassiveProject",[0,5,24,25,26]],
  ["wave-cell","WaveCellSI",[]],
  ["../geometry/wave-path","WavePathSI",[3]],
  ["wave-plan","WavePlanSI",[0,3,13,29,30]],
  ["waveguide","WaveguideSI",[0,3,13,29,31]],
  ["../geometry/qw-front","QwFrontR3",[]],
  ["wave-project","WaveProject",[0,5,32,31,33]],
  ["../geometry/taper","TaperGeometrySI",[3,30]],
  ["webster","WebsterSI",[0,3,13,35]],
  ["taper-plan","TaperPlanSI",[0,3,13,35,31]],
  ["taper","TaperSI",[0,3,13,35,36,32,37]],
  ["taper-project","TaperProject",[0,5,35,32,37,38]]];
const names=entries.map(e=>e[0]),links=entries.map(e=>e[1]),deps=entries.map(e=>e[2]);
const files=names.map(n=>path.normalize('src/core/'+n+'.cjs'));
const request=(i,j)=>{
 const s=path.relative(path.dirname(files[i]),files[j]);
 return s.startsWith('.')?s:'./'+s;
};
module.exports={names,links,deps,files,request};
