'use strict';
// No DOM or UI. Independent constructions in panel millimetres.
const A=require('node:assert/strict');
require('../src/geometry/contour.inc.js');
const F=globalThis.Frame29,pi=Math.PI;
const near=(x,y,eps=1e-6)=>A.ok(Math.abs(x-y)<eps,[x,y,eps].join(' '));
const config={frame:F.ellipse(240,170),cone:F.ellipse(195,126),cut:F.ellipse(210,140),
 angle:0,bolts:{mode:'mid',count:8,dia:5,start:0,x:225,y:155},motor:{d:100,e:30}};
const c=F.clean(config),p={contour29:c,driverDepth:140,depth:140,x:200,y:200,flange:7,refVolume:3,
 t:18,sd:170,mount:'front',isobaric:'single'};
A.equal(F.reference(p),'');
near(F.area(c.frame),pi*120*85);
near(F.area(F.rect(300,300,30)),300*300-4*30*30+pi*900);
near(F.seat(p),-pi*105*70*18/1e6);
near(F.seat({...p,mount:'flush'}),-pi*105*70*11/1e6);
near(F.seat({...p,mount:'rear'}),pi*120*85*7/1e6);
near(F.land(F.rect(210,210,22),F.rect(200,200,12)),10-5*Math.SQRT2);
near(F.land(F.ellipse(210,140),F.ellipse(210,140)),0);
near(F.land(F.ellipse(240,240),F.rect(120,160)),20);
A.deepEqual(F.bolts(c)[0],[112.5,0]);
near(F.bolts({...c,angle:90},true)[0][1],112.5);
A.ok(F.hit(c,119,0)&&!F.hit(c,119,20));
A.ok(!F.hit({...c,angle:90},119,0));
A.ok(F.mounted(p,400,300)==='');
A.ok(F.mounted(p,400,289));
A.ok(F.mounted({...p,contour29:{...c,angle:90}},400,300));
A.ok(F.place({...p,contour29:{...c,angle:90}},400,300,200,200));
A.equal(F.place({...p,contour29:{...c,angle:90}},400,260,200,200),null);
for(const patch of [{angle:'90'},{frame:F.rect(10,240)},{frame:F.rect(240,200,104)},
 {cut:F.rect(215,159)},{frame:{kind:'square',w:300,h:290,r:12}},
 {cone:F.ellipse(205,235)},{angle:NaN},{motor:{d:120}},{untrusted:2},
 {bolts:{...c.bolts,count:1e7}},{bolts:{...c.bolts,mode:'manual',points:[]}},
 ...[[[120,0]],[[0,0]],[[103,0]],[[113,0],[114,1]],[[113,Infinity]]].map(points=>({
 bolts:{...c.bolts,mode:'manual',points,count:points.length}}))])
 A.throws(()=>F.clean({...c,...patch}),Error);
A.ok(F.reference({...p,sd:400}));
A.ok(F.reference({...p,mount:'rear',contour29:{...c,cone:F.ellipse(211,145)}}));
A.ok(F.reference({...p,contour29:{...c,motor:{d:142,e:40}}}));
const m=F.clean({...c,bolts:{...c.bolts,mode:'manual',points:[[111,0],[0,-80]],count:2}});
A.equal(F.bolts(m).length,2);
A.match(F.marks(m,3,4),/data-drill29="2" cx="0" cy="-80"/);
// Locate a contact by constructing two supporting points directly,
// then translate along the common unit normal by a known amount.
function boundary(s,t){
 const a=s.w/2,b=s.h/2,x=Math.cos(t),y=Math.sin(t);
 if(s.kind==='rect')return [(a-s.r)*Math.sign(x)+s.r*x,(b-s.r)*Math.sign(y)+s.r*y];
 const u=Math.atan2(b*y,a*x);
 return [a*Math.cos(u),b*Math.sin(u)]
}
let count=0;
for(const s of [c.frame,F.rect(270,200,38),F.rect(222,222),F.ellipse(220)])
 for(const o of [F.ellipse(81,130),F.rect(80,120),F.ellipse(92),F.rect(60,51,22)])
 for(let i=0;i<37;i++){
  const t=pi*(i*1.611+.205),a=i*11-192,r=a*pi/180;
  const [x,y]=boundary(s,t-r),[u,v]=boundary(o,t);
  for(const d of [0,.02,3.25]){
   const dx=x*Math.cos(r)-y*Math.sin(r)+u+d*Math.cos(t);
   const dy=x*Math.sin(r)+y*Math.cos(r)+v+d*Math.sin(t);
   near(F.gap(s,a,dx,dy,o),d,2e-6);
   if(d===0)A.ok(F.gap(s,a,dx*.9999,dy*.9999,o)<0);
   count++
  }
 }
const a={face:'front',u:200,y:320,r:30,ry:30,flange:35,flangeY:35,lo:18,hi:200};
near(F.tube(p,p,a),0);
near(F.tube(p,p,{...a,y:318}),-2);
near(F.tube(p,p,{...a,face:'back',y:200,lo:148}),8);
const b={...a,face:'left',side:true,y:280,u:90,lo:18,hi:230};
near(F.tube(p,p,b),-20);
near(F.tube(p,p,{...b,u:164}),-8);
A.ok(F.tube(p,p,{...b,u:175})>0);
near(F.block(p,p,200,300,260,70,30,250),-5);
near(F.block(p,p,200,300,260,70,160,250),20);
console.log('Frame29: volume, clearance, drill coordinates, wall bounds, invalid shapes, perpendicular ducts and',count,'support-plane contact checks OK');

// Independently recover the aperture removed by the plate quadrature.
// Check both the quick plate estimator and the coupled model integrator.
// Orthogonal drawing changes include mirrors and arbitrary azimuths.
// Use an asymmetric set of holes so a reflected pitch cannot pass unnoticed.
const asym=F.clean({...config,angle:31,bolts:{...config.bolts,mode:'manual',count:3,points:[[111,0],[0,-78],[-109,12]]}});
for(let j=0;j<72;j++)for(const s of [1,-1]){
 const r=j*pi/36,xx=Math.cos(r),yx=Math.sin(r),xy=-s*yx,yy=s*xx;
 const rigid=F.remap(asym,xx,yx,xy,yy);
 const raw=F.bolts(asym,true);
 F.bolts(rigid,true).forEach(([a,b],i)=>{
   const [x,y]=raw[i];near(a,xx*x+xy*y);near(b,yx*x+yy*y)
 });
 const a=r-.17,l=Math.cos(a),m=Math.sin(a);
 near(F.bearing(rigid.frame,rigid.angle,l,m),F.bearing(asym.frame,asym.angle,l*xx+m*yx,l*xy+m*yy));
}
A.throws(()=>F.remap(asym,1,.1,0,1));
console.log('144 rotated and reflected drill patterns and projections OK');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../src/core/'+name+'.01.inc.js'),'utf8');
const measurement=source('measurement');
const ctx={Frame29:F};
const driverSource=fs.readFileSync(path.join(__dirname,'../src/core/drivers.inc.js'),'utf8');
ctx.Drivers29=vm.runInNewContext(driverSource+'\nDrivers29',{});
const wall=vm.runInNewContext(measurement.slice(measurement.indexOf('function wallResponse('),measurement.indexOf('module.exports=wallResponse;')-1).split("if(typeof module!=='undefined'")[0]+'\nwallResponse',ctx);
const integral=vm.runInNewContext(source('flex').replace('return {prepare,matrix,settings','return {integrate,prepare,matrix,settings')+'\nFlex13.integrate',ctx);
const props={elastic:6,density:660,nu:.32,eta:.045};
const testShapes=[F.ellipse(282,186),F.rect(262,225,26),F.rect(231,231),F.rect(192,192,96)];
let residual=0;
for(const cut of testShapes)for(const angle of [-85,-45,-21,0,17.5,59,90,150]){
 const x=F.opening({cut,angle},210,212),h={...x};
 const target=(448*460-(cut.kind==='rect'?cut.w*cut.h-(4-Math.PI)*cut.r*cut.r:pi*cut.w*cut.h/4))/1e6;
 const calc=wall(448,460,18,props,[],40,[x]);
 A.ok(Number.isFinite(calc.hz)&&calc.hz>0);
 near(calc.surface,target,2e-8);
 near(calc.mass,target*.018*660,3e-7);
 for(const k of ['x','y','r','ry'])h[k]*=.001;
 h.outline={...cut,w:cut.w*.001,h:cut.h*.001,r:cut.r*.001};
 let area=0;
 integral({nx:5,ny:6,plate:{w:.448,h:.46,holes:[h]}},(x,y,dA)=>{area+=dA});
 residual=Math.max(residual,Math.abs(area-target),Math.abs(calc.surface-target));
 near(area,target,2e-8);
 for(let i=0;i<27;i++){
  const [a,b]=F.boundary(x,i*.33);
  A.ok(F.within(x,x.x+(a-x.x)*.99,x.y+(b-x.y)*.99));
  A.ok(!F.within(x,x.x+(a-x.x)*1.01,x.y+(b-x.y)*1.01));
  const slice=F.slice(cut,angle,a-x.x);
  A.ok(slice&&slice[0]-.0001<=b-x.y&&b-x.y<=slice[1]+.0001)
 }
 const [m,M]=F.span(cut,angle,-300,300);
 near(M,x.r);near(m,-x.r);
}
console.log('32 rotated plate area/mass checks. Maximum area residual in mm²',residual*1e6);
const leg={c:[200,280,52],axis:[[1,0,0],[0,1,0],[0,0,1]],half:[55,9,34]};
A.ok(F.prism(p,p,leg)>0);
A.ok(F.prism({...p,contour29:{...c,angle:90}},p,leg)<0);
A.ok(F.prism(p,p,{...leg,c:[200,258,200]})>0);
A.ok(F.prism(p,p,{...leg,c:[200,258,90]})<0);
const div={...p,h:400,w:400,fold:'qw',free:true,boards:[{x1:10,x2:380,z1:160,z2:159}]};
A.equal(F.divider(div),'');
A.ok(F.divider({...div,boards:[{x1:10,x2:380,z1:240,z2:22}]}));
console.log('Front and sloping brace contacts OK');

// An orthogonal PR cylinder may fit on the short side of an oval
// opening, yet foul the long side. Touch test in real millimetres.
// Side: 200 - (106+4) = 90. Cut radii 105 and 70. Rear: 130 - 30 = 100.
const PR=vm.runInNewContext(source('radiator')+'\nPR25',ctx);
for(const angle of [0,90,180,270]){
 const box={...p,contour29:{...c,angle},w:400,h:400,d:245,xmax:5,diam:240,cut:210};
 function passive(face,u,v){
  const pr={n:1,diam:70,cut:60,depth:106,x:4,spots:[{face,u,v}]};
  if(face==='front')return !!PR.conflict(box,pr,0);
  A.equal(PR.conflict(box,pr,0),'');
  return PR.buried(box,pr)
 }
 const longX=angle%180===0;
 for(const face of ['right','left']){
   A.equal(passive(face,85,200),longX);
   A.equal(passive(face,178,200),false);
 }
 for(const face of ['top','bottom'])A.equal(passive(face,200,85),!longX);
 A.equal(passive('back',330,200),longX);
 A.equal(passive('front',340,200),longX);
 box.d=256; // 1 mm clear between moving envelopes.
 A.equal(passive('back',330,200),false);
}
console.log('Passive radiator and oval driver, six faces, four orientations and travel clearances OK');
