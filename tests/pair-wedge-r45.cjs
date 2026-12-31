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
 const doc=JSON.parse(read(process.argv[3])),s=doc.params.shape29;
 const load=patch=>format.migrate({...doc,params:{...doc.params,isobaric:'parallel',...patch}});
 const near=(x,y,eps=1e-8)=>assert(Math.abs(x-y)<eps,[x,y]);
 const cases=[[338,.60],[412,.45],[338,.95],[360,.8]];
 for(const [D,r] of cases){
  const t=18,H=324,k=D*(1-r)/H,outer=t+D+t*(Math.hypot(1,k)+k);
  // Outside rear z=d+k(y-h); inner plane loses t*sqrt(1+k²).
  const limit=(y,R=0)=>outer+k*(y-R-360)-t*Math.hypot(1,k);
  for(const wire of ['parallel','series']){
   const q=load({d:outer,shape29:{...s,a:r*100},isobaric:wire});
   const g=shape.calc(q),f=shape.mount(q),v=dimensions(q),m=scene.mounting(q);
   assert.equal(f.id,'front');assert.equal(pair.issue(q),'');
   assert.deepEqual([...f.point(q.x,q.y)],[231,171,0]);
   assert.deepEqual([...f.n].map(x=>x||0),[0,0,1]);
   near(g.D,D);near(g.L,454*324*((limit(t)+limit(360-t))/2-t)/1e6);
   near(g.sec.inner[1][0],limit(t));near(g.sec.inner[2][0],limit(360-t));
   near(g.sec.outer[1][0],limit(0)+t*Math.hypot(1,k));
   near(shape.depthLimit(q,f,231,171,114),limit(171,114));
   near(cooling(q).gap,limit(171)-145);near(cooling(q).minGap,limit(171,10)-145);
   near(v.air,Math.PI*114**2*40/1e6);near(v.plane,52);
   near(m.tip,-197);near(m.mate,-52);near(m.base+m.G,145);
   const plan=shape.cutGeometry29(q,g.sec),face=plan.faces.get(plan.front);
   const hole=face.holes[0];
   assert.deepEqual([face.w,face.h,face.holes.length,hole.u,hole.v,hole.diam,hole.rim],[454,360,1,213,171,228,265]);
   assert.deepEqual([...plan.point(plan.front,hole.u,hole.v)],[231,171,0]);
   assert(shape.cuttingError(q));assert.equal(shape.panels(q,true).length,0);
   assert.equal(shape.place(q,'back'),null);
   const z=solve(q);near(z.net,454*324*D*(1+r)/2e6-2.5);near(z.fc,36*Math.sqrt(1+19/z.net));
   assert.equal(z.rows.length,513);
   console.log(wire,r,z.gross,z.net,z.fc);
  }
 }
 // Analytic limit k=0. The shape editor's range ends at 95%, so compare
 // its exact rectangular section at 100% to the standard sealed project.
 const b=shape.section({...s,a:100},18,324,338,454);
 near(b.depth,374);near(b.outer[1][0],374);
 near(solve(load({shape29:null,d:374})).net,454*324*338/1e6-2.5);
 const baseline=load({}),max=18+338*(.6+.4*39/324)-145;
 for(const valid of [{x:150.5},{y:209.5},{isoGap:26.001},{ventMin:max-.0001}])load(valid);
 const bad=[{ventMin:max+.0001},{x:150.499},{y:209.501},{isoGap:26},{angle:90},{cut:0},{disp:48},{vent:true},{brace:1},{driverWall29:'right'},{isoLayout22:'back'},{isoLayout22:'tandem'},{depth:235,driverDepth:235},
  ...[{kind:'front'},{kind:'twin'},{rear:true},{headFacet:'top'},{vent:true}].map(item=>({shape29:{...s,...item}}))];
 for(const patch of bad)assert.throws(()=>load(patch),undefined,JSON.stringify(patch));
 const profile15={d1:220,d2:200,d3:70,h1:2,h2:30,h3:30};
 const prof=load({profile15});
 assert(dimensions(prof).air>dimensions(baseline).air);
 near(solve(prof).net,solve(baseline).net);
 const dims={a:265,b:246,c:228,d:120,e:45,f:6,g:145,square:false,basket:'stamped',piston:'cone',bore:20,
  arms:6,width:10,metal:3,rim:12,coneDepth:56,coneDia:190,neck:55,holes:8};
 // Explicit motor radius 60 instead of the unknown housing envelope 114.
 const gap=18+338*(.6+.4*(171-60-18)/324)-145;
 const measured=load({dims,ventMin:gap-.0001});
 near(solve(measured).net,39.7747584-measured.disp);
 assert.throws(()=>load({dims,ventMin:gap+.0001}),/vent clearance/);
 assert.throws(()=>load({dims:{...dims,g:270,e:20}}),/Basket/);
 assert.throws(()=>load({dims:{...dims,square:true}}));
 const roll={profile15:{...profile15,outer:220},surround:'single'};
 near(dimensions(load({...roll,isoGap:32.001})).margin,26.001);
 assert.throws(()=>load({...roll,isoGap:32}));
 assert.throws(()=>load({profile15:{...profile15,d1:232}}));
 console.log('PASS',cases.length*2,'shape/wiring cases, rectangle, profile, 4 accepted boundaries,',bad.length,'refusals')
}
