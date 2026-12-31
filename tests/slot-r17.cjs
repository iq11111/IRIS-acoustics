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
const source=[worker,read('ui/application.04.inc.js').split('\n').find(s=>s.startsWith('const clamp=')),part('ui/project.01.inc.js','function solidTools18(){'),
 read('geometry/shapes.01.inc.js'),part('geometry/scene.01.inc.js','const RISSceneSolids=','const foamShape29='),
 part('geometry/shape-editor.01.inc.js','const shape29=','window.irisShape29'),
 part('ui/view.03.inc.js','function fitPort(','function portRibLayout('),part('ui/compare.15.inc.js','function tidyPortFeatures(','function volumeButton('),
 part('ui/history.01.inc.js','function port(q=p)','function portOptions'),
 part('geometry/drawings.03.inc.js','const hasTwin21=','function isoLayoutName22'),
 part('catalog/search.02.inc.js','function clearance(q=p)','function move(x,y,isPort)'),
 'globalThis.irisShape29=shape29;({a:shape29,fitPort,simulate,portGeometry,catalog:solidTools18().catalog})'].join('\n');
const {a,fitPort,simulate,portGeometry,catalog}=vm.runInNewContext(source,{self:{},structuredClone,TextDecoder},{timeout:5000,contextCodeGeneration:{strings:false,wasm:false}});
const base=JSON.parse(fs.readFileSync(fixture)).params;
let checks=0;
function near(x,y){assert(Math.abs(x-y)<1e-7,x+' vs '+y);checks++}
const ini=JSON.stringify(base);
assert(!a.fit(structuredClone(base)));
for(const wall of ['front','back','bottom','top']){
 assert(!a.place(base,wall,true,null,true));
 assert(a.wallFailure17(base,wall,false).includes('505'))
}
assert(a.place(base,'right',true,null,true));
for(const k of ['slot','floor','left','right','elbow'])assert(a.slotMode17(base,k,false));
assert.equal(JSON.stringify(base),ini);
const tube=a.place({...base,pl:230},'front',true,null,true);
assert(tube&&!tube.shape29.portFacet);
const floor=fitPort({...tube,slot:true,floor:true,sh:65},true);
const free=fitPort({...tube,slot:true,sw:60,sh:106},true);
const slope=428.6620904485418*.344/394;
const gross=732*394*428.6620904485418*.828/1e6;
function test(q,width,height,top){
 const why=a.fit(structuredClone(q));assert.equal(why,'');
 const s=a.solverSnapshot(q),g=portGeometry(q);
 const at=s.apertures29.pipe.at;
 near(at[0],q.px);near(at[1],q.py);near(at[2],0);
 const reach=q.d-(430-top)*slope-18*Math.hypot(1,slope);
 near(s.portReach29,reach);near(g.topGap,reach-q.pl);
 near(g.dispMm3,width*height*(q.pl-18));
 near(s.airShapeLitres29,gross);near(g.a,q.sh*q.sw);
 const raw={...q,source13:true,sourceHz13:77};
 const r=simulate({...raw,...structuredClone(s)});
 assert.equal(JSON.stringify(r.rows),JSON.stringify(simulate(raw).rows));
 near(r.net,gross-g.dispMm3/1e6);
 near(r.fb,343/(2*Math.PI)*Math.sqrt(q.sh*q.sw/(r.net*g.leff)));
 const map=a.cutGeometry29(q,a.calc(q).sec);
 const f=map.faces.get(map.front),hole=f.holes.find(h=>h.slot);
 near(hole.u,q.px-18);near(hole.v,q.py);near(hole.diam,q.sw);near(hole.diamY,q.sh);
 assert(a.cuttingError(q)&&a.panels(q,true).length===0);
 console.log({sw:q.sw,sh:q.sh,net:r.net,fb:r.fb,reach,gap:g.topGap,clear:a.separation(q),cool:a.motorClearance(q).minGap});
}
test(floor,732,83,329);assert(Math.abs(a.motorClearance(floor).minGap-(329-130))<430/2**26);
test(free,96,142,144);
assert(a.fit({...floor,pl:451}));
assert(a.fit({...free,py:170}));
for(const side22 of ['left','right']){
 const full=fitPort({...tube,slot:true,side22,sw:51.7},true);
 assert(a.fit(full));
 const q={...full,twin21:null,x:384};
 test(q,69.7,394,18)
}
console.log('numerical checks',checks);
for(const kind of Object.keys(catalog)){
 if(['box','cube','square','cad'].includes(kind))continue;
 const shape29={...tube.shape29,kind,a:80,h:900};delete shape29.headFacet;
 const q={...tube,shape29,x:200,y:200,px:485,py:220,twin21:null,diam:120,cut:100,depth:65,driverDepth:65,sw:60,sh:70,pl:90};
 const f=a.model(q)?.front;
 if(!f){console.log(kind,'no front');continue}
 const slot={...q,slot:true};
 const reason=a.slotMode17(slot,'slot',false)||a.fit(slot);
 const shared=a.slotMode17(q,'floor',false);
 console.log(kind,reason||'free OK',shared?'no shared':'shared candidate');
 if(['wedge','front','twin','trap'].includes(kind))assert(!reason,kind);
 if(['front','twin','trap'].includes(kind))assert(shared);
 assert(a.slotMode17(q,'elbow',true))
}
