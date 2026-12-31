// SPDX-License-Identifier: AGPL-3.0-only
// Trusted local Car HTML + matching source tree, no browser or dependencies.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const [html,fixture]=process.argv.slice(2);
const read=name=>fs.readFileSync(path.resolve(__dirname,'../src',name),'utf8');
function part(file,first,last){
 const s=read(file),i=s.indexOf(first),j=last?s.indexOf(last,i):s.length;
 assert(i>=0&&j>i,file);return s.slice(i,j)
}
const worker=fs.readFileSync(html,'utf8').match(/<script id="flexCode13" type="text\/plain">([\s\S]*?)<\/script>/)[1];
const source=[worker,part('ui/project.01.inc.js','function solidTools18(){'),
 read('geometry/shapes.01.inc.js'),part('geometry/scene.01.inc.js','const RISSceneSolids=','const foamShape29='),
 part('geometry/shape-editor.01.inc.js','const shape29=','window.irisShape29'),
 part('ui/view.03.inc.js','function fitPort(','function portRibLayout('),part('ui/compare.15.inc.js','function tidyPortFeatures(','function volumeButton('),
 part('ui/history.01.inc.js','function port(q=p)','function portOptions'),
 part('geometry/drawings.03.inc.js','const hasTwin21=','function isoLayoutName22'),
 part('catalog/search.02.inc.js','function clearance(q=p)','function move(x,y,isPort)'),
 'shape29'].join('\n');
const a=vm.runInNewContext(source,{self:{},structuredClone,TextDecoder},{timeout:5000,contextCodeGeneration:{strings:false,wasm:false}});
const q=JSON.parse(fs.readFileSync(fixture)).params;
assert.deepEqual([q.w,q.h,q.t,q.pl,q.depth,q.pd],[768,430,18,695,130,138]);
const ini=JSON.stringify(q);
let checks=0;
function near(x,y){assert(Math.abs(x-y)<1e-7,x+' vs '+y);checks++}
function move(base,x,y,ok,wall=base.shape29.portFacet){
 const reason={},target=a.place(base,wall,true,[x,y],false,false,reason);
 assert.equal(!!target,ok,JSON.stringify({x,y,reason,wall,ok}));checks++;
 if(ok){near(target.px,x);near(target.py,y);assert.equal(a.fit(target),'')}
 return reason
}
const plain={...q,flare29:null};
for(const r of [0,20]){
 const b=r?q:plain;
 // Real internal bottom and perpendicular offset of the rear panel.
 const m=.344*428.6620904485418/394,rear=q.d-m*(430-310)-(18+72+r)*Math.hypot(1,m);
 const bottom=430-18-72-r;
 move(b,rear-.01,310,true);
 const back=move(b,rear+.01,310,false);
 assert.equal(back.wall,'back');near(back.short,.01/Math.hypot(1,m));
 move(b,230,bottom-.01,true);
 const floor=move(b,230,bottom+.01,false);
 assert.equal(floor.wall,'bottom');near(floor.short,.01);
 assert.match(a.portMessage(floor,true),/Bottom.*0.01 mm/);
 move(b,250,302,true);move(b,180,305,true,'right');
 near(a.portReach(b,{u:144+2*r,v:144+2*r})-695,55);
}
for(const n of [505,695]){
 const b={...plain,pl:n};
 // At the motor centreline, exact vertical clearance to a cylinder.
 move(b,150,130+72+.01,true);
 const issue=move(b,150,130+72-.01,false);
 assert.equal(issue.part,'motor');assert.match(a.portMessage(issue,true),/Driver 1.*magnet/);
 move(b,157,290,true);
 near(a.separation({...b,px:180,py:305}),103)
}
for(const [x,y] of [[302.90743,314.96744],[265.08576,317.67719]])move(plain,x,y,true);
// Only the third motor is deeper along Z. Here its radius is known
// from this deliberately specified fixture, not a manufacturer's data.
const isolate={...plain,dims:{c:220,d:120,e:45},y:135,twin21:{x:384,y:135,wire:'parallel',more:[{x:638,y:175}]}};
assert.equal(move(isolate,246,184,false).driver,3);
move({...isolate,pl:505},246,184,true);
const second={...isolate,twin21:{...isolate.twin21,y:175,more:[{x:638,y:135}]}};
assert.equal(move(second,246,184,false).driver,2);
// Inner collar by the last motor, away from the wall. A straight tube
// clears it; an inner R20 collar reaches into the motor envelope.
const end={...plain,pl:650};
move(end,156,212,true);
const collar=move({...end,flare29:{out:0,in:20}},156,212,false);
assert.equal(collar.driver,3);
assert.equal(move({...plain,ventMin:18,ventDia:12},150,210,false).part,'vent');

// Explicit wall and axial gap. Body fits in a 750 mm run, 751 mm cannot.
move({...plain,pl:749},180,305,true);
assert.equal(move({...plain,pl:751},180,305,false).wall,'right');
for(const kind of ['front','twin']){
 const b={...plain,diam:176,cut:150,twin21:null,shape29:{...plain.shape29,kind}};
 move(b,230,305,true);move(b,230,341,false)
}
const pair={...plain,tubeId28:1,ports20:[{tubeId28:2,portWall26:'front',px:380,py:235,pl:80,pd:56}]};
move(pair,180,305,true);move(pair,150,180,false);
assert.equal(JSON.stringify(q),ini);
console.log({checks,axialGap_mm:55,under_mm:103,source:'immutable'});
