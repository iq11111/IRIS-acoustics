'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.resolve(__dirname,'../src',name),'utf8');
const lead=read('ui/project.01.inc.js'),editor=read('geometry/shape-editor.01.inc.js'),measure=read('core/measurement.01.inc.js');
const src=['core/oval.inc.js','core/bell-mouth.inc.js','core/drivers.inc.js','geometry/contour.inc.js','core/plate-dkt.cjs','geometry/panel-domain.inc.js'].map(read)
  .concat(lead.slice(lead.lastIndexOf('function solidTools18(){')),read('geometry/shapes.01.inc.js'),
   editor.slice(0,editor.indexOf('window.irisShape29')),measure.slice(measure.indexOf('function wallResponse(')).split("if(typeof module!=='undefined'")[0],
   '({kit:solidTools18(),shape:shape29,plates:PanelDomain29,contour:Frame29,dkt:PlateDKT29})').join('\n');
const api=vm.runInNewContext(src,{TextDecoder,Math,Number,Array,ArrayBuffer,Map,Set,Float64Array,JSON,Int32Array},{timeout:5000,contextCodeGeneration:{strings:false,wasm:false}});
module.exports=api;

if(require.main===module){
 const {kit,shape,plates,contour}=api;
 const tolerance=require('./panel-acceptance.json').reference;
 const close=(x,y,e=1e-6)=>assert.ok(Math.abs(x-y)<=e,[x,y,e].join(' '));
 const out={mountChecks:0,panelChecks:0,cuts:[],mirrors:[],extras:[]},t=18;
 function example(kind,extra={}){
   const s=kit.clean({kind,w:524,h:540,d:446,a:60,n:7,vent:false,grid:0,plane:2,slice:50,sx:50,sy:43,sz:50,px:50,py:75,pz:50,...extra});
   const m=kit.shape(s);
   let [w,h,d]=m.span.map(x=>x+2*t);
   if(['wedge','twin','front','half','tri','slant','trap','corner','corner5','bevel','regular','hex','oct','prism'].includes(kind)){
     const sec=shape.section(s,t,m.span[1],m.span[2],m.span[0]);w=sec.width;h=sec.height;d=sec.depth
   }
   return {w,h,d,t,shape29:s,diam:92,cut:74,depth:65,elastic:3,density:750,eta:.04,nu:.30,stiffeners:[],
     mount:'front',vent:false,slot:false,isobaric:'single',pd:42,pl:138,x:w/2,y:h/2,px:162,py:110}
 }
 function centre(q,frame){
   const pts=frame.face.under;
   const [a,b]=frame.uv(pts.reduce((v,p)=>v.map((val,i)=>val+p[i]/pts.length),[0,0,0]));
   return {x:a,y:b}
 }
 const slanted=['wedge','front','twin','half','tri','trap','corner','corner5','bevel','slant','hex','oct','prism','regular'];
 let fitted;
 for(const kind of slanted){
   const q=example(kind),m=shape.model(q),sec=shape.calc(q).sec;
   for(const [i,f] of m.frames.entries()){
     const alt=m.frames[(i+1)%m.frames.length],head=centre(q,f),pipe=centre(q,alt);
     const r={...q,...head,diam:18,cut:12,pd:8,ph29:6,px:pipe.x,py:pipe.y,vent:true,
       shape29:{...q.shape29,headFacet:f.id,portFacet:alt.id}};
     const raw=JSON.stringify(r),volume=shape.calc(r).L;
     const layout=shape.cutGeometry29(r,sec),a=plates.inspect(r,44,false);
     assert.equal(a.panels.length,m.frames.length);
     const lid=a.panels.find(panel=>panel.id===f.id),port=a.panels.find(panel=>panel.id===alt.id);
     for(const {frame,g,role,expected} of [
       {frame:f,g:head,role:'driver',expected:lid},{frame:alt,g:pipe,role:'port',expected:port}
     ]){
       const list=a.panels.filter(row=>row.holes.some(e=>e.role===role));
       assert.equal(list.length,1);assert.equal(list[0],expected);
       assert.ok(!expected.reason,[kind,frame.id,expected.reason]);
       const hole=expected.holes[0],world=expected.point(hole.x,hole.y);
       close(Math.hypot(...world.map((v,i)=>v-frame.point(g.x,g.y)[i])),0);
       const blank=[...layout.faces.values()].find(b=>b.frame.id===frame.id);
       const drill=blank.holes[0],mark=layout.point(blank.i,drill.u,drill.v);
       close(Math.hypot(...mark.map((v,i)=>v-world[i])),0);
       close(drill.diam,2*hole.r);close(drill.diamY,2*hole.ry);
       out.mountChecks++
     }
     assert.equal(JSON.stringify(r),raw);close(shape.calc(r).L,volume,0);
     for(const row of a.panels){
       const support=row.face.cap!=null?sec.inner.map(([x,y])=>sec.plan?[x,row.face.cap?r.h-t:t,y]:[row.face.cap?r.w-t:t,y,x]):row.face.under;
       const pts=row.polygon.map(([x,y])=>row.point(x,y).map((v,i)=>v-row.face.n[i]*r.t));
       assert.equal(support.length,pts.length);
       for(const v of pts)close(Math.min(...support.map(u=>Math.hypot(...v.map((x,i)=>x-u[i])))),0);
       out.panelChecks++
     }
   }
 }
 const mirrors=['wedge','front'].map(k=>plates.inspect(example(k),82).panels.find(f=>f.id==='right'));
 const [u,v]=mirrors.map(p=>p.response);
 close(u.hz,v.hz,1e-11);close(u.peak,v.peak,1e-11);
 for(let j=0;j<u.rows;j++)for(let i=0;i<u.cols;i++){
   close(u.map[j*u.cols+i],v.map[j*v.cols+v.cols-1-i],1e-12)
 }
 out.mirrors.push({frequency:u.hz,amplitude:u.peak,nodes:u.mask.length});
 // Rigid rotation about an arbitrary axis plus translation, including the
 // normal and the in-plane measurement location. The same projection must
 // be recovered independent of the world coordinates.
 const move=([x,y,z])=>[.36*x-.48*y+.8*z+261,.8*x+.6*y-455,-.48*x+.64*y+.6*z+87];
 const axis=p=>move(p).map((x,i)=>x-move([0,0,0])[i]);
 const face=shape.mount(example('front')),b=face.face,base=plates.domain(face,b.under);
 const shifted={...face,u:axis(face.u),v:axis(face.v),face:{...b,n:axis(b.n)},point:(...a)=>move(face.point(...a)),
  uv:point=>{const delta=point.map((x,i)=>x-move(face.point(0,0))[i]);return [kit.dot(delta,axis(face.u))*face.sx,kit.dot(delta,axis(face.v))*face.sy]}};
 const plane=plates.domain(shifted,b.under.map(move));
 close(plane.area/base.area,1,tolerance.rotation_rel);
 const probe=move(base.point(122,187));
 close(Math.hypot(...plane.point(122,187).map((x,i)=>x-probe[i])),0,tolerance.rotation_rel);
 for(const contour29 of [
   {frame:contour.ellipse(160,110),cut:contour.ellipse(140,82),angle:37},
   {frame:contour.rect(150,150,16),cut:contour.rect(128,128,13),angle:23},
 ]){
   const q=example('wedge',{headFacet:'left',portFacet:'right'});
   const head=centre(q,shape.mount(q)),port=centre(q,shape.mount(q,true));
   const r={...q,...head,vent:true,contour29,px:port.x,py:port.y,pd:72,ph29:56,flare29:{in:7,out:5}};
   const data=plates.inspect(r,60);
   assert.equal(data.mapped.length,6,JSON.stringify(data.panels.map(p=>p.reason)));
   for(const id of ['left','right']){
     const panel=data.panels.find(f=>f.id===id),site=panel.holes[0];
     const area=id==='left'?contour.area(contour29.cut):Math.PI*88*72/4;
     const removed=panel.area-panel.response.surface*1e6;
     close(removed/area,1,tolerance.hole_area_relative_to_hole);
     assert.equal(site.role,id==='left'?'driver':'port');
     const drill=shape.cutGeometry29(r,data.a.sec);
     const blank=[...drill.faces.values()].find(f=>f.frame.id===id);
     const hole=blank.holes[0],at=drill.point(blank.i,hole.u,hole.v);
     close(Math.hypot(...panel.point(site.x,site.y).map((x,i)=>x-at[i])),0);
     out.cuts.push({shape:contour29.cut.kind,id,removed_mm2:removed,target_mm2:area})
   }
 }
 // Straight slots keep their rectangular footprint.
 const slot=example('wedge');
 Object.assign(slot,{vent:true,slot:true,sw:51,sh:79});
 const duct=plates.inspect(slot,70).panels.find(f=>f.id==='front');
 assert.equal(duct.holes[1].w,51);assert.equal(duct.holes[1].h,79);
 close(duct.area-duct.response.surface*1e6,51*79+Math.PI*(slot.cut/2)**2,1e-6);
 // The fabricated solid is used only with real side cuts. In that mode
 // EVERY part of the shell is flat, not just the two mounting sites.
 for(const kind of ['tube','barrel','sphere','frustum']){
   const q=example(kind,{...(kind==='barrel'?{}:{pad:24}),segments:8,cuts29:{right:18},portFacet:'right'});
   const m=shape.model(q);
   assert.ok(m,kind);
   const pipe=centre(q,shape.mount(q,true));
   Object.assign(q,centre(q,shape.mount(q)),{vent:true,px:pipe.x,py:pipe.y});
   const volume=shape.calc(q).L,report=plates.inspect(q,50),plan=shape.segmentPlan(q);
   assert.ok(!report.mesh);
   assert.equal(report.panels.length,plan.parts.length);
   assert.equal(new Set(report.panels.map(f=>f.id)).size,plan.parts.length);
   for(const f of report.panels)assert.ok(f.response,[kind,f.id,f.reason]);
   close(volume,plan.volume,1e-6);
   out.extras.push({kind,boards:plan.parts.length,solved:report.mapped.length,cutVolume_L:plan.volume})
 }
 // Import class: a convex air solid, including non-mount targets.
 const solid=kit.shape(example('wedge').shape29);
 const cad=example('cad',{cad:{v:solid.v,f:solid.f,walls:false,unit:1}});
 Object.assign(cad,centre(cad,shape.mount(cad)));
 const poly=plates.inspect(cad,38);
 assert.equal(poly.panels.length,6);assert.equal(poly.mapped.length,6);
 assert.equal(poly.panels.filter(f=>!f.rectangular).length,2);
 out.extras.push({kind:'CAD wedge',boards:poly.panels.length,solved:poly.mapped.length});
 const nonsolved=example('wedge',{headFacet:'right'});
 nonsolved.x=0;
 const miss=plates.inspect(nonsolved,40).panels.find(f=>f.id==='right');
 assert.ok(!miss.response&&miss.reason==='cutout');
 const lost=example('twin',{headFacet:'face-999'});
 const invalid=plates.inspect(lost,54);
 assert.ok(!invalid.mapped.length&&invalid.panels.every(f=>f.reason==='mount'));
 close(plates.minSpan([[0,0],[30,40],[22,46],[-8,6]]),10);
 const rib={...example('front'),stiffeners:[{face:'left'}]};
 const ribbed=plates.inspect(rib,40);
 assert.ok(!ribbed.mapped.length&&ribbed.panels.every(f=>f.reason==='ribs'));
 // Extra stress matrix on the segment builder. A sub-thickness scrap
 // has no plate field: ensure it has an explicit reason, not zero.
 if(process.argv.includes('--all')){
   out.facets=[];
   for(const n of [8,12,16,20,24])for(const kind of 'barrel semi tube oval angled cone frustum sphere ell drop egg dome capsule vaulted'.split(' ')){
     const q=example(kind,{...(['barrel','semi'].includes(kind)?{}:{pad:24}),segments:n,cuts29:{right:18},portFacet:'right'});
     const port=centre(q,shape.mount(q,true));
     Object.assign(q,centre(q,shape.mount(q)),{vent:true,px:port.x,py:port.y});
     const json=JSON.stringify(q),V=shape.calc(q).L,layout=shape.segmentPlan(q),r=plates.inspect(q,50);
     assert.ok(!r.mesh);
     assert.equal(r.panels.length,layout.parts.length);
     assert.equal(new Set(r.panels.map(f=>f.id)).size,r.panels.length);
     assert.equal(JSON.stringify(q),json);
     close(V,layout.volume,1e-6);
     const ids=[];
     for(const f of r.panels){
       const item={id:f.id,span_mm:f.span,area_mm2:f.area};
       if(f.span<=q.t){
         assert.ok(f.reason==='sliver'&&!f.response,[kind,n,f.id,f.reason]);
         item.unsupported=f.reason
       }else{
         assert.ok(f.response&&f.response.hz>0&&Number.isFinite(f.response.peak),[kind,n,f.id,f.span,f.reason]);
         item.hz=f.response.hz;item.um_Pa=f.response.peak
       }
       ids.push(item)
     }
     out.facets.push({kind,n,parts:ids.length,solved:r.mapped.length,skipped:ids.length-r.mapped.length,volume_L:V,panels:ids})
   }
 }
 console.log(JSON.stringify(out,null,2))
}
