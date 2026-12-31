// SPDX-License-Identifier: AGPL-3.0-only
// Read the trusted local release scripts, as in mount-transfer-r7.cjs.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const scripts=Array.from(read(process.argv[2]).matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
const start=scripts.findIndex(s=>s.includes('const DW29='));
const end=scripts.findIndex(s=>s.includes('function validate(data){'));
assert(start>=0&&end>start);
const window={addEventListener(){}},element={...window,dataset:{},querySelectorAll(){return []}};
const document={...window,getElementById:()=>element,querySelectorAll:()=>[],querySelector:()=>null,documentElement:{lang:'en',dataset:{}}};
const ctx=vm.createContext({window,document,structuredClone,Blob,URL,setTimeout(){},clearTimeout(){},location:{protocol:'file:',pathname:'/IRIS.html'},check});
for(const s of scripts.slice(start,end))vm.runInContext(s,ctx);
const marker='try{const saved=bridge19.enabled';
assert(scripts[end].includes(marker));
vm.runInContext(scripts[end].replace(marker,
 'globalThis.check(Format20,DW29,isoDimensions29,RISSceneSolids,dw29Panel,q=>simulate(ProjectInputs2.prepare(q)));return;\n'+marker),ctx);
function check(format,dw,dimensions,scene,stock,solve){
 const doc=JSON.parse(read(process.argv[3]));
 const near=(a,b)=>assert(Math.abs(a-b)<1e-9,[a,b]);
 const V=454*324*338/1e6-2.5;
 let count=0;
 for(const s of [-1,1])for(const wire of ['series','parallel']){
  const face=s<0?'left':'right';
  const load=patch=>format.migrate({...doc,params:{...doc.params,isobaric:wire,driverWall29:face,x:168,y:171,angle:s*45,...patch}});
  const q=load({}),d=dimensions(q),m=scene.mounting(q),panel=stock(q),f=dw.pairFrame(q);
  const x=s<0?0:490;
  for(const [z,offset] of [[m.base,0],[m.front,6],[m.mate,52],[m.tip,197],[m.base+m.G,-145]]){
    assert.deepEqual([...dw.point(q,z)],[x+s*offset,171,168]);
  }
  assert.deepEqual([panel.face,panel.w,panel.h,panel.x,panel.y],[face,338,324,150,153]);
  assert.equal(d.reverse,true);
  near(d.air,Math.PI*114**2*40/1e6);
  near(d.displacement,2.5);
  near(f.path,Math.hypot(1000/Math.SQRT2-297,168+1000/Math.SQRT2,9));
  const r=solve(q);
  near(r.net,V);near(r.fc,36*Math.sqrt(1+19/V));
  assert.equal(r.rows.length,513);
  for(const valid of [{x:150.5},{y:209.5},{ventMin:327},{isoGap:26.001}])load(valid);
  for(const bad of [{x:150.499},{y:209.501},{ventMin:327.001},{isoGap:26},{angle:-s*30},{vent:true,slot:true},{brace:.1},{isoLayout22:'tandem'}])
    assert.throws(()=>load(bad));
  // R43 used to refuse vent:true outright. Its stored front tube is
  // clear on the left, but crosses the right-hand basket.
  if(s<0)load({vent:true});else assert.throws(()=>load({vent:true}),/basket/);
  count++;
 }
 console.log('PASS',count,'side and wiring combinations, 20 world points, Vb/Fc, air and path, 16 accepted boundaries, 32 refusals');
}
