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
 'globalThis.irisShape29=shape29;globalThis.check(Format20,DW29,isoDimensions29,RISSceneSolids,shape29,q=>simulate(working(q)),ventClearance,Isobaric29);return;\n'+marker),ctx);
// Cavity is reconstructed from the outside slope, independently of section().
function check(format,dw,dimensions,scene,shape,solve,cooling,pair){
 const [ui,out]=process.argv.slice(3);
 const near=(x,y,e=1e-8)=>assert(Math.abs(x-y)<e,[x,y]);
 fs.mkdirSync(out,{recursive:true});
 const results={};
 for(const name of fs.readdirSync(ui).filter(n=>n.endsWith('.json'))){
  const doc=JSON.parse(read(ui+'/'+name));
  const load=patch=>format.migrate({...doc,params:{...doc.params,...patch}});
  const q=load({}),r=q.shape29.a/100,t=18,k=338*(1-r)/324;
  const limit=R=>q.d+k*(q.py-R-q.h)-t*Math.hypot(1,k);
  const g=shape.calc(q),f=shape.mount(q,true);
  near(q.d,t+338+t*(k+Math.hypot(1,k)));
  assert.equal(pair.issue(q),'');assert.equal(f.id,'front');
  for(const R of [0,35,38])near(shape.depthLimit(q,f,q.px,q.py,R),limit(R));
  const v=dimensions(q),m=scene.mounting(q);
  near(v.air,Math.PI*114**2*40/1e6);near(v.plane,52);
  near(m.tip,-197);near(m.mate,-52);near(m.base+m.G,145);
  const plan=shape.cutGeometry29(q,g.sec),face=plan.faces.get(plan.front);
  assert.deepEqual([face.w,face.h,face.holes.length],[584,360,2]);
  for(const [hole,x,y,d] of [[face.holes[0],201,171,228],[face.holes[1],q.px,204,76]]){
   assert.deepEqual([hole.u,hole.v,hole.diam,hole.diamY],[x-18,y,d,d]);
   assert.deepEqual([...plan.point(plan.front,hole.u,hole.v)],[x,y,0])
  }
  assert(shape.cuttingError(q));assert.equal(shape.panels(q,true).length,0);
  const pipe=Math.PI*38**2*(q.pl-t)/1e6,L=q.pl+.732*70;
  const V=584*324*338*(1+r)/2e6-2.5-pipe;
  const z=results[name]=solve(q);
  near(z.portLitres,pipe);near(z.leff,L);near(z.net,V);
  near(z.fb,343/(2*Math.PI)*Math.sqrt(Math.PI*35**2/(L*V)));
  assert.equal(z.rows.length,513);
  for(const row of z.rows){
   const [a,b]=row.waves28;
   assert.equal(a.wall,'front');assert.equal(b.wall,'front');
   near(a.r,Math.hypot(.109,.009,.948));near(b.r,Math.hypot((q.px-310)/1000,.024,1));
   near(20*Math.log10(Math.hypot(a.re+b.re,a.im+b.im)/2e-5),row.spl)
  }
  fs.writeFileSync(out+'/'+name,JSON.stringify(z.rows.map(x=>[x.f,x.waves28.map(y=>[y.re,y.im])])));
  console.log(name,z.net,z.fb,z.rows[0].waves28.map(w=>w.r),limit(38)-q.pl);
  if(name!=='Car-parallel.json')continue;
  const max=limit(38)-70;
  assert(max<213&&limit(35)-70>213);
  for(const ok of [{pl:max-.0001},{px:374.801,py:171},{px:560.69},{angle:77,dist:.25}])load(ok);
  const bad=[{pl:max+.0001},{pl:213},{pl:limit(38)+.1},{pl:18},{px:374.799,py:171},{px:340},{px:560.71},{angle:80,dist:.25},{disp:51},
   {slot:true},{ph29:55},{flare29:{in:10,out:10}},{portWall26:'back'},{shape29:{...q.shape29,portFacet:'left'}},
   {ports20:[{tubeId28:2,px:550,py:211,pd:70,pl:174,portWall26:'front'}]}];
  for(const patch of bad)assert.throws(()=>load(patch),undefined,JSON.stringify(patch));
  console.log('4 valid boundaries and',bad.length,'refusals')
 }
 const a=results['Car-offset.json'],b=results['Car-series.json'];
 if(a&&b){
  assert.equal(a.fb,b.fb);assert.equal(a.net,b.net);
  assert(a.rows.some((v,i)=>Math.abs(v.spl-b.rows[i].spl)>.02));
 }
 assert(Object.keys(results).length)
}
