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
 const area=Math.PI*.035**2,L=.174+.732*.070;
 const pipe=Math.PI*38**2*156/1e6,V=784*384*338/1e6-2.5-pipe;
 assert.equal(doc.params.vent,true);
 let count=0;
 for(const s of [-1,1])for(const wire of ['series','parallel']){
  const face=s<0?'left':'right',X=distance=>s<0?distance:820-distance;
  const load=patch=>format.migrate({...doc,params:{...doc.params,isobaric:wire,driverWall29:face,x:168,y:171,angle:s*45,...patch}});
  const q=load({}),m=scene.mounting(q),panel=stock(q);
  for(const [z,offset] of [[m.base,0],[m.front,6],[m.mate,52],[m.tip,197],[m.base+m.G,-145]]){
    assert.deepEqual([...dw.point(q,z)],[X(0-offset),171,168]);
  }
  assert.deepEqual([panel.face,panel.w,panel.h,panel.x,panel.y],[face,338,384,150,153]);
  const r=solve(q),S=343/(2*Math.PI)*Math.sqrt(area/(L*V*.001));
  near(r.net,V);near(r.portLitres,pipe);near(r.leff,L*1000);near(r.fb,S);
  assert.equal(r.rows.length,513);
  for(const a of r.rows){
    const [driver,port]=a.waves28;
    assert.equal(driver.wall,face);assert.equal(port.wall,'front');
    near(driver.r,Math.hypot(1/Math.SQRT2-.462,.168+1/Math.SQRT2,.039));near(port.r,1);
    near(20*Math.log10(Math.hypot(driver.re+port.re,driver.im+port.im)/2e-5),a.spl)
  }
  // 145 mm axial depth + 38 mm radius + 1 mm vent reserve.
  // At the same y as the axis, z=168 is inside the tube run.
  for(const valid of [{pl:286},{px:X(185),py:171},{px:X(218),py:171,ventDia:20,ventMin:34},{px:X(110),py:324},{px:X(110),x:220,pl:34}])load(valid);
  for(const bad of [{px:X(182),py:171},{px:X(110),py:323},{px:X(110),x:220,pl:37},
    {px:X(200),py:171,ventDia:20,ventMin:18},{disp:101.5},{pl:286.01},{pl:18},{px:56},{angle:0},
    {slot:true},{ph29:55},{flare29:{in:10,out:10}},{portWall26:'back'},
    {ports20:[{tubeId28:2,px:556,py:211,pd:70,pl:174,portWall26:'front'}]}])
   assert.throws(()=>load(bad),JSON.stringify(bad));
  count++;
  console.log(face,wire,{V,pipe,Fb:r.fb,paths:r.rows[0].waves28.map(v=>v.r)});
  if(process.argv[4]){
   for(const px of s<0&&wire==='parallel'?[410,110]:[410]){
    const v=solve(load({px,py:px===410?210:340}));
    fs.writeFileSync(process.argv[4]+'/'+face+'-'+wire+'-'+px+'.json',JSON.stringify(v.rows.map(x=>[x.f,x.waves28.map(y=>[y.re,y.im])])))
   }
  }
 }
 console.log('PASS',count,'cases, 20 world points, 20 accepted, 56 refused, 2052 complex sums');
}
