// SPDX-License-Identifier: AGPL-3.0-only
// Run on the built Full, Car or Home HTML. Evaluate trusted source only.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const html=fs.readFileSync(process.argv[2], 'utf8');
const scripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), match=>match[1]);
const appIndex=scripts.findIndex(s=>s.includes('function validate(data){'));
const first=scripts.findIndex(s=>s.includes('const DW29='));
assert(first>=0 && first<appIndex);
const app=scripts[appIndex], startup=app.indexOf('try{const saved=bridge19.enabled');
assert(startup>0);
const events={addEventListener(){}};
const element={...events,dataset:{},querySelectorAll(){return []}};
const document={...events,getElementById(){return element},querySelectorAll(){return []},
  querySelector(){return null},documentElement:{lang:'en',dataset:{}}};
const context=vm.createContext({document,window:events,structuredClone,URL,Blob,location:{protocol:'file:',pathname:'/IRIS.html'},
  setTimeout(){},clearTimeout(){},verify});
for(const s of scripts.slice(first,appIndex))vm.runInContext(s,context);
const state='let powerMode21=false,signalDraft21=null;';
assert.equal(app.split(state).length,2);
vm.runInContext(app.slice(0,startup)+state+'globalThis.verify(p,SwitchR2,Isobaric29,VariantsR2,Format20,isoDimensions29);return;\n'+app.slice(startup).replace(state,''),context);
function verify(seed,editor,pair,V,format,dimensions){
  const base={...seed,fold:'',free:false,vent:false,driverWall29:'front',twin21:null,stiffeners:[],
    w:582.14,h:410,d:876.1,t:18,x:400,y:205,fs:37.125,vas:58.2,sd:490};
  let cases=0;
  for(const [wall,x,y,X,Y] of [
    ['left',400,204,291.07,204],['right',400,205,291.07,205],
    ['top',200,400,200,205],['bottom',281,380,281,205],['back',209,206,209,206]]){
    const source={...base,driverWall29:wall,x,y};
    const initial=JSON.stringify(source);
    const keep={...source};
    assert.equal(editor.prepareMount(source,keep,false),false);
    assert.deepEqual([keep.driverWall29,keep.x,keep.y],[wall,x,y]);
    const target={...source};
    assert.equal(editor.prepareMount(source,target,true),true);
    assert.deepEqual([target.driverWall29,target.x,target.y],['front',X,Y]);
    const next=pair.convert(target,'series','face',40);
    assert.equal(editor.mountingIssue(next),'');
    for(const field of ['w','h','d','t','fs','vas','sd'])assert.equal(next[field],source[field]);
    // The independent volume reference is calculated from the external dimensions.
    const gross= (next.w-2*next.t)*(next.h-2*next.t)*(next.d-2*next.t)/1e6;
    assert(Math.abs(gross-171.59576803599998)<1e-9,'gross '+gross);
    const workspace=V.switchTo(source,next,format.project,format.migrate);
    const restored=V.restore(workspace,'sealed',format.migrate);
    assert.deepEqual([restored.driverWall29,restored.x,restored.y],[wall,x,y]);
    assert.equal(JSON.stringify(source),initial);cases++;
  }
  // The spacer uses the real cut area, including corner rounding. Matching
  // outer spans alone cannot distinguish these two apertures.
  for(const kind of ['ellipse','square']){
    const shape=(w,h,r)=>({kind,w,h:kind==='square'?w:h,r:kind==='square'?r:0});
    const contour={frame:shape(240,170,30),cut:shape(210,140,22),cone:shape(195,126,15),
      angle:13,bolts:{mode:'mid',count:8,dia:5,start:0,x:225,y:155},motor:{d:100,e:30}};
    const target={...base,driverWall29:'right',refVolume:3,sd:170,contour29:contour,dims:null,profile15:null};
    editor.prepareMount({...target},target,true);
    const next=pair.convert(target,'parallel','face',40),g=dimensions(next);
    const area=kind==='ellipse'?Math.PI*210*140/4:210*210-(4-Math.PI)*22*22;
    assert.equal(editor.mountingIssue(next),'');
    assert(Math.abs(g.shell-area*40/1e6)<1e-12,kind+' spacer volume');
    assert.deepEqual(structuredClone(next.contour29),contour);
    assert.equal(next.sd,170);
    cases++;
  }
  const narrow={...base,w:150,driverWall29:'left'};
  const copy=structuredClone(narrow);editor.prepareMount(narrow,copy,true);
  assert(editor.mountingIssue(copy));cases++;
  const shallow={...base,d:200,driverWall29:'right'};
  const dst=structuredClone(shallow);editor.prepareMount(shallow,dst,true);
  assert(editor.mountingIssue(dst));cases++;
  const top={...base,driverWall29:'top',x:254,y:230};
  const collision={...top,vent:true,slot:false,pd:50,pl:100,px:254,py:205};
  editor.prepareMount(top,collision,true);
  assert(editor.mountingIssue(collision));cases++;
  const slot={...base,vent:true,slot:true,sw:40,sh:60,px:475,py:250,
    x:200,y:205,pl:185,floor:false,side22:null,bend:false,rib:false};
  assert.equal(editor.mountingIssue(slot),'');
  assert.match(editor.mountingIssue({...slot,pl:slot.d-slot.t}),/blocked/);cases++;
  assert.match(editor.mountingIssue({...slot,px:slot.w-1}),/panel edge/);cases++;
  process.stdout.write(JSON.stringify({pass:true,geometryCases:cases})+'\n');
}
