   R. H. Small, Vented-Box Loudspeaker Systems, Part I, JAES 21(5), 1973.
   https://www.renatogiussani.it/pdf/Vented-Box-Loudspeaker-Systems-Part-1-Small-Signal-Analysis.pdf
   End correction (one flanged, one free): https://jahonen.kapsi.fi/Audio/Papers/Portlengths.pdf
   Rayleigh integral: https://www.comsol.com/model/baffled-piston-radiation-10137
*/
// BassBox 6 "Box Preferences" presets. 'none' is the legacy RIS model;
// preset 1 is a distinct, finite absorption loss even though gamma = 1.
// Rigid open porous layer on a rigid wall. Coordinates use mm.
function foamCuts20(p){
 const {w,h,d,t}=p,out=[],rad=Math.max(p.cut||0,p.diam||0)/2;
 // Reserve the basket and the pole vent on the actual driver axis.
 const housing=(face,u,v,r,reach,s=r)=>{
  const a=PR25.pos(p,{face,u:u-r,v:v-s},-t),b=PR25.pos(p,{face,u:u+r,v:v+s},-reach);
  out.push([...a.map((z,i)=>Math.min(z,b[i])),...a.map((z,i)=>Math.max(z,b[i]))])
 };
 for(const head of Drivers29.all(p)){
  const face=DW29.any(p)?DW29.key(head):'front',depth=PR25.dims(p,face)[2];
  const end=Math.min(depth-t,(p.depth||p.driverDepth||0)+Math.max(p.ventMin||0,(p.ventDia||0)/4));
  const [rx,ry]=p.contour29?Frame29.ext(p.contour29.frame,p.contour29.angle):[rad,rad];
  housing(face,head.x,head.y,rx,Math.max(t,end),ry);
  if(p.ventDia>0)housing(face,head.x,head.y,p.ventDia/2,depth-t)
 }
 if(p.activePR25&&p.pr25&&!p.vent&&!p.horn&&!p.fold&&!p.bp22){const a=p.pr25;for(const s of a.spots){const n=PR25.axis(s.face),depth=Math.max(t+1,a.depth+a.x),m=PR25.pos(p,s,-depth/2),rad=a.diam/2,sz=m.map((_,j)=>j===n?depth/2:rad);out.push([...m.map((v,j)=>v-sz[j]),...m.map((v,j)=>v+sz[j])])}}

  if(Elbow29.on(p))out.push(...Elbow29.frame(p).blocks(p.sh));
  else if(multi20(p)){for(const tube of tubes20(p))out.push(Dock26.box({...p,...tube},Tube29.major(tube)))}
  else if(Dock26.active(p)){out.push(Dock26.box(p,p.slot?Math.min(p.sh,p.sw):Tube29.major(p)));if(!p.slot)for(const v of p.ports20||[])out.push(Dock26.box({...p,...v},Tube29.major(v)))}
 else if(p.vent){
  if(p.slot){
   if(p.floor){
    out.push([t,h-2*t-p.sh,t,w-t,h-t,p.pl+p.sh])
   }else{
    const a=p.sw/2+t,b=p.sh/2+t;
    out.push([p.px-a,p.py-b,t,p.px+a,p.py+b,p.pl+Math.min(p.sh,p.sw)])
   }
  }else for(const v of [p,...(p.ports20||[])]){
   const r=Bell29.width(v)/2,b=Bell29.width(v,true)/2;out.push([v.px-r,v.py-b,t,v.px+r,v.py+b,v.pl+Tube29.major(v)])
  }
 }
 for(const r of p.stiffeners||[]){
  const a=Math.min(r.x1,r.x2)+t-r.b/2,b=Math.min(r.y1,r.y2)+t-r.b/2,A=Math.max(r.x1,r.x2)+t+r.b/2,B=Math.max(r.y1,r.y2)+t+r.b/2;
  const [k,s]=r.face==='left'?[0,1]:r.face==='right'?[0,-1]:r.face==='top'?[1,1]:r.face==='bottom'?[1,-1]:r.face==='front'?[2,1]:[2,-1];
  const c=s===1?t:[w,h,d][k]-t-r.h,C=c+r.h;
  out.push(k===0?[c,b,a,C,B,A]:k===1?[a,c,b,A,C,B]:[a,b,c,A,B,C])
 }
 return out
}
function foamDiff20(a,b){
 if(a[3]<=b[0]||a[4]<=b[1]||a[5]<=b[2]||a[0]>=b[3]||a[1]>=b[4]||a[2]>=b[5])return [a];
 const cur=a.slice(),parts=[];
 for(let k=0;k<3;k++){
  if(cur[k]<b[k]){const cut=cur.slice();cut[k+3]=cur[k]=b[k];parts.push(cut)}
  if(cur[k+3]>b[k+3]){const cut=cur.slice();cut[k]=cur[k+3]=b[k+3];parts.push(cut)}
 }
 return parts
}
function foamGeometry20(p,layers=p.foam20,extraCuts=[]){
 if(!layers||p.fold||p.horn)return null;
 const {t,w,h,d}=p,min=[t,t,t],max=[w-t,h-t,d-t];
 if(!max.every(v=>v>t))return null;
 const cuts=[...foamCuts20(p),...extraCuts],parts=[],slabs=[],order=['back','front','top','bottom','left','right'];
 let solid=0,volume=0,area=0,pores=0;
 const faces={};
 for(const wall of order){
  const m=layers[wall];if(!m)continue;
  const k=wall==='front'||wall==='back'?2:wall==='left'||wall==='right'?0:1;
  const plus=wall==='front'||wall==='left'||wall==='top';
  const start=[...min,...max],depth=max[k]-min[k];
  if(m.mm>=depth||m.mm+(layers[order[order.indexOf(wall)^1]]?.mm||0)>=depth)
    throw Error('Оклейка перекрывает короб. Уменьшите толщину слоя.');
  if(plus)start[k+3]=t+m.mm;else start[k]=max[k]-m.mm;
  let pieces=[start];
  for(const c of cuts){
   if(c[3]<=c[0]||c[4]<=c[1]||c[5]<=c[2])continue;
   if(c[k]>=start[k+3]||c[k+3]<=start[k])continue;
   const blank=c.slice();blank[k]=start[k];blank[k+3]=start[k+3];
   pieces=pieces.flatMap(a=>foamDiff20(a,blank));
   if(pieces.length>6000)throw Error('Слишком много пересечений рёбер с оклейкой.')
  }
  cuts.push(start);
  // Keep only full thickness pieces adjacent to this wall. A shorter
  // remnant at an obstacle is a through-cut in a real sheet.
  const phi=m.phi/100;let total=0;
  for(const box of pieces){
   if(Math.abs(box[k+3]-box[k]-m.mm)>1e-6)continue;
   const v=(box[3]-box[0])*(box[4]-box[1])*(box[5]-box[2])/1e6;
   total+=v;parts.push({box,wall,k})
  }
  const a=total/m.mm;
  faces[wall]=a;area+=a;volume+=total;solid+=total*(1-phi);pores+=total*phi;
  if(a>0)slabs.push({a,l:m.mm*.001,phi,sigma:m.sigma})
 }
 return {parts,faces,slabs,solid,area,volume,pores}
}
// Darcy resistance sigma and pore-air inertance rho/phi per metre.
// Transfer matrix of a rigidly backed line: Y = A tanh(gL) * y/g,
// g² = (sigma + j omega rho/phi) y, y = j omega phi/K.
// The free-air branch excludes the pore volume to avoid double counting.
function foamAir20(layout,netEq,rho,c){
 return TransducerSI.liningAir(SealedProject.slabsSI(layout),(netEq-layout.pores)*.001,rho,c);
}
function fillParameters(p){return SealedProject.fillParameters(p)}
// All dimensions in mm; areas in mm². Geometry may be previewed even for a
// currently sealed system. Only simulate() applies the actual vent switch.
// Parallel neck inertances: https://pmc.ncbi.nlm.nih.gov/articles/PMC10609198/
// Ignore mutual end interaction and use the user's end correction per branch.
function attachFin29(q,a){
  const k=a.link29;
  if(!k)return a;
  const [u,v]=[a.x2-a.x1,a.z2-a.z1],L=Math.hypot(u,v);
  if(!L)return a;
  const x=k==='left'||k==='right',axis=x?'x':'z',lo=k==='left'||k==='front';
  const half=.5*a.t*Math.abs(x?v:u)/L;
  const size=x?(Elbow29.on(q)?Elbow29.frame(q).sw:q.floor?q.w-2*q.t:q.sw):q.pl;
  const b=a[axis+1],c=a[axis+2],delta=lo?half-Math.min(b,c):size-half-Math.max(b,c);
  if(Math.abs(delta)<1e-10)return a;
  return {...a,[axis+1]:b+delta,[axis+2]:c+delta}
}
function finGeom18(p){
 if(Elbow29.rotated(p))p=Elbow29.frame(p).local();
 // Straight plates in an unfolded slit. Slices between corner ordinates
 // have affine blocked widths. Integrate 1/S exactly on every open band.
 const W=p.floor?p.w-2*p.t:p.sw,H=p.sh,L=p.pl,A=W*H;
 const polys=[],cuts=[0,p.t,L],fins=p.slot&&p.fins18?.length?p.fins18.map(a=>attachFin29(p,a)):[];
 if(!fins.length||p.rib)return {volume:0,inside:0,extra:0,loss:0,minArea:A-(p.rib?p.ribT*p.ribH*p.ribCount:0),polys};
 let volume=0,inside=0,extra=0,loss=0,minArea=A,angle=0;
 if(W<=0||H<=0||L<p.t)throw Error('Проверьте габариты щели.');
 for(const {x1,z1,x2,z2,t} of fins){
  const u=x2-x1,v=z2-z1,len=Math.hypot(u,v);
  if(!(t>0&&len>1))throw Error('Разведите концы пластины хотя бы на 1 мм.');
  const i=t*v/(2*len),j=-t*u/(2*len);
  const c=[[x1+i,z1+j],[x1-i,z1-j],[x2-i,z2-j],[x2+i,z2+j]];
  if(c.some(([x,z])=>x<-.0000001||x>W+.0000001||z<-.00001||z>L+.00001))throw Error('Кромка выходит за канал. Отодвиньте её с учётом толщины.');
  for(const a of polys){
   const separate=[a,c].some(b=>[0,1].some(k=>{
    const dx=b[k][1]-b[k+1][1],dz=b[k+1][0]-b[k][0],pr=([x,z])=>x*dx+z*dz;
    return Math.max(...a.map(pr))<Math.min(...c.map(pr))-1e-6||Math.max(...c.map(pr))<Math.min(...a.map(pr))-1e-6
   }));
   if(!separate)throw Error('Пластины соприкасаются или пересекаются. Разведите их.');
  }
  polys.push(c);volume+=t*len*H/1e6;
  cuts.push(...c.map(a=>Math.min(L,Math.max(0,a[1]))));
  angle=Math.max(angle,Math.atan2(Math.abs(u),Math.abs(v))*180/Math.PI)
 }
 const zs=[...new Set(cuts)].sort((a,b)=>a-b),P=2*(W+H);
 for(let k=1;k<zs.length;k++){
  const lo=zs[k-1],hi=zs[k],dz=hi-lo,mid=(lo+hi)/2;
  if(dz<1e-8)continue;
  let y=0,z=0,edges=0;
  for(const c of polys){
   let a=[],b=[];
   for(let j=0;j<4;j++){
    const [x0,z0]=c[j],[x1,z1]=c[(j+1)%4];
    if((z0>mid)===(z1>mid))continue;
    const m=(x1-x0)/(z1-z0);a.push(x0+(lo-z0)*m);b.push(x0+(hi-z0)*m);
    edges+=Math.hypot(1,m)
   }
   if(a.length){y+=Math.abs(a[0]-a[1]);z+=Math.abs(b[0]-b[1])}
  }
  if(!edges)continue;
  const s0=(W-y)*H,s1=(W-z)*H;
  minArea=Math.min(minArea,s0,s1);
  if(minArea<1e-4)throw Error('Канал перекрыт. Оставьте проход для воздуха.');
  if(mid>=p.t)inside+=(y+z)*.5*dz*H/1e6;
  extra+=dz*((Math.abs(s1-s0)<1e-7?2/(s1+s0):Math.log1p((s1-s0)/s0)/(s1-s0))*A-1);
  for(const k of [.0694318442,.3300094782,.6699905218,.9305681558]){
   const weight=k<.1||k>.9?.1739274226:.3260725774;
   loss+=weight*dz*((P-2*(y+(z-y)*k)+H*edges)/(s0+(s1-s0)*k)**2-P/A**2)
  }
 }
 return {minArea,volume,inside,extra,loss,polys,angle}
}

// IRIS 20: identical rear pressure at each neck, parallel *acoustic*
// admittances. Keep acoustic masses distinct even for equal diameters.
function multi20(p){
 return !!(p?.vent&&!p.slot&&!p.fold&&!p.horn&&p.ports20?.length)
}
function tube20({pd,ph29=null,pl,px,py,portWall26='front',tubeId28=1,flare29=null}){return {pd,ph29,pl,px,py,portWall26,tubeId28,flare29}}
function tubes20(p){
 const first=tube20(p),list=[first];
 if(multi20(p)){
  if(p.shape29)first.portWall26=p.shape29.portFacet||'front';
  const used=new Set([first.tubeId28]);
  for(const a of p.ports20){
   const tubeId28=a.tubeId28??[1,2,3,4].find(n=>!used.has(n));
   used.add(tubeId28);list.push(tube20({...a,tubeId28,portWall26:a.portWall26||first.portWall26}))
  }
 }
 return list
}
// Coordinates are measured in mm from the front-left-top corner. Intervals run
// along z (front/rear) or x (left/right). Tube stock has a 3 mm radial wall.
function duct28(p,v){
 const face=v.portWall26||p.portWall26||'front',side=face==='left'||face==='right';
 const flat=face==='top'||face==='bottom',axis=flat?1:side?0:2;
 const length=flat?p.h:side?p.w:p.d,reverse=face==='right'||face==='back'||face==='bottom';
 const center=flat?[v.px,0,v.py]:side?[0,v.py,v.px]:[v.px,v.py,0];
 return {face,side,flat,axis,center,height:flat?p.d:p.h,length,width:side?p.d:p.w,u:v.px,y:v.py,r:Bell29.width(v)/2,ry:Bell29.width(v,true)/2,
  flange:Bell29.rim(v),flangeY:Bell29.rim(v,true),
  lo:reverse?length-v.pl:p.t,hi:reverse?length-p.t:v.pl}
}
function crossed28(a,b){
 if(a.axis===b.axis){
  if(a.face===b.face)return Tube29.gap(a.u-b.u,a.y-b.y,a.flange,a.flangeY,b.flange,b.flangeY)<-1e-6||
    Tube29.gap(a.u-b.u,a.y-b.y,a.r,a.ry,b.r,b.ry)<-1e-6;
  return Math.min(a.hi,b.hi)>=Math.max(a.lo,b.lo)-1e-6&&Tube29.gap(a.u-b.u,a.y-b.y,a.r,a.ry,b.r,b.ry)<-1e-6
 }
 const i=a.axis,j=b.axis,k=3-i-j;
 const radius=(c,d)=>d===(c.side?2:0)?c.r:c.ry;
 const x=Math.max(0,b.lo-a.center[j],a.center[j]-b.hi),z=Math.max(0,a.lo-b.center[i],b.center[i]-a.hi);
 const ax=radius(a,j),bz=radius(b,i);
 return x<ax&&z<bz&&Math.abs(a.center[k]-b.center[k])<
   radius(a,k)*Math.sqrt(1-(x/ax)**2)+radius(b,k)*Math.sqrt(1-(z/bz)**2)-1e-6
}
function driverGap28(p,v){
 if(Drivers29.distributed(p))return Drivers29.clearance(p,d=>driverGap28(Drivers29.local(p,d),v));
 if(DW29.on(p))return driverGap28(DW29.local(p),DW29.local(p,v));
 const a=duct28(p,v);
 const gap=d=>{
  if(p.contour29)return Frame29.tube(p,d,a);
  const r=(p.cut||p.diam)/2;
  if(a.face==='front'){
   const atPanel=Tube29.distance(d.x-a.u,d.y-a.y,a.flange,a.flangeY)-p.diam/2;
   if(!Bell29.on(v))return atPanel;
   const rear=Tube29.distance(d.x-a.u,d.y-a.y,a.r,a.ry)-Math.max(r,(p.dims?.d||p.magnetDiam||0)/2);
   return Math.min(atPanel,rear)
  }
  if(a.flat){
   const dy=Math.max(0,a.lo-d.y,d.y-a.hi),dz=Math.max(0,p.t-a.y,a.y-p.depth);
   if(dy>=r||dz>=a.ry)return Math.max(dy-r,dz-a.ry);
   return Math.abs(a.u-d.x)-Math.sqrt(r*r-dy*dy)-a.r*Math.sqrt(1-(dz/a.ry)**2)
  }
  if(!a.side)return Math.max(Tube29.distance(d.x-a.u,d.y-a.y,a.r,a.ry)-r,a.lo-p.depth);
  // Conservative bounding cylinder for the basket and motor; exact intersection
  // of orthogonal cylindrical envelopes in their common vertical plane.
  const dx=Math.max(0,a.lo-d.x,d.x-a.hi),dz=Math.max(0,p.t-a.u,a.u-p.depth);
  if(dx>=r||dz>=a.r)return Math.max(dx-r,dz-a.r);
  return Math.abs(a.y-d.y)-Math.sqrt(r*r-dx*dx)-a.ry*Math.sqrt(1-(dz/a.r)**2)
 };
 return Drivers29.clearance(p,gap)
}
function portProblem20(p,list=tubes20(p)){
 if(p.shape29&&multi20(p)){
  if(p.apertures29)return p.apertures29.pipeIssue||'';
  return globalThis.irisShape29?.tubeIssue(p,list)??'Проверьте монтаж труб в профиле.'
 }
 const {h,t}=p,placed=[];
 for(const [i,v] of list.entries()){
  const {px,py,pl,pd}=v,a=duct28(p,v),label='Труба №'+(v.tubeId28||i+1)+' · ';
  if(Bell29.problem(v,t))return label+Bell29.problem(v,t);
  if(![px,py,pl,pd,Tube29.height(v)].every(Number.isFinite)||Tube29.minor(v)<10||Tube29.major(v)>600||pl<t||pl>5000)
   return label+'обе оси от 10 до 600 мм, длина не меньше толщины панели.';
  if(Math.min(px,a.width-px)<Math.max(a.r+t,a.flange)-1e-6||Math.min(py,a.height-py)<Math.max(a.ry+t,a.flangeY)-1e-6)return label+'вырез пересекает стенку. Сдвиньте центр или уменьшите диаметр.';
  if(a.length-t-pl<=1e-7)return label+'нет зазора до противоположной стенки. Уменьшите длину.';
  if(driverGap28(p,v)<-1e-6)return label+'канал или фланец пересекает габарит динамика.';
  for(let j=0;j<i;j++)if(crossed28(a,placed[j]))return label+'пересечение с трубой №'+(list[j].tubeId28||j+1)+'. Разнесите центры или укоротите каналы.';
  placed.push(a)
 }
 return ''
}
function parallelPorts20(p,g,rho,wb){
 // Current small-signal Z_i = port wall resistance + i*w*M_i
 // plus the existing clearance loading when a throat faces a wall.
 const circuits=g.parallel20.map(({ref,shape})=>{
  const gap=shape.gap13,baseMass=1000*rho*(gap?.active?gap.leff0:shape.leff)/shape.a;
  const wall=portWallModel({...p,...ref,ports20:null},shape,rho,wb,baseMass);
  const imp=gap?.active?portGapEngine13().circuit(gap,rho,baseMass,wall.impedance):wall.impedance;
  return {imp:imp||(w=>({R:0,X:baseMass*w})),info:wall.info}
 });
 const info={enabled:circuits.some(b=>b.info.enabled),length:null,parts:circuits.flatMap(b=>b.info.parts),
  deltaMm:circuits[0].info.deltaMm,minRadiusMm:circuits[0].info.enabled?Math.min(...circuits.map(b=>b.info.minRadiusMm)):null};
 function impedance(w){
  let a=0,b=0;
  const y=circuits.map(c=>{
   const {R,X}=c.imp(w),q=1/(R*R+X*X);
   a+=R*q;b-=X*q;
   return [R*q,-X*q]
  });
  const m=1/(a*a+b*b),R=a*m,X=-b*m;
  return {R,X,shares:y.map(([u,v])=>[R*u-X*v,R*v+X*u])}
 }
 return {info,impedance}
}
function portGeometry(p) {
  'use strict';
  const world28=p;
  if(Elbow29.on(p))p=Elbow29.frame(p).local();
  else if(Dock26.flat(p))p={...p,h:p.d,d:p.h,portWall26:'front'};else if(Dock26.side(p))p={...p,w:p.d,d:p.w,portWall26:'front'};
  const pi=Math.PI, {w,h,t,pd,pl=0,end=.732}=p;
  const slot=p.slot===true, floor=slot && !!p.floor;
  const wall22=slot&&!floor&&p.side22;
  const sw=slot?(floor?w-2*t:p.sw):pd, sh=slot?(wall22?h-2*t:p.sh):Tube29.height(p);
  const oval=!slot&&Tube29.oval(p)?Tube29.shape(sw,sh):null;
  const shapeFactor=oval?.factor??1;
  const px=floor?w/2:wall22?(wall22==='left'?t+sw/2:w-t-sw/2):p.px, py=floor?h-t-sh/2:wall22?h/2:p.py;
  // The full-width vent shares the cabinet bottom and both sidewalls.
  const u=slot?(floor?sw:wall22?sw+t:sw+2*t):pd+6;
  const v=slot?(floor?sh+t:wall22?sh:sh+2*t):sh+6;
  const round=!slot&&!oval?TubeSI.section(pd,3,pl,t,end):null;
  const out=round?round.outside:slot?u*v:pi*u*v/4;
  // The elbow's centreline runs from z=0 to the turn centre and up
  // to the internal mouth. Ltotal=d+up. Shelf starts at z=t, ribs at z=0.
  // The inner outlet points along -V. Radiation is integrated on the selected panel.
  const bend=!!(p.vent&&floor&&p.bend);
  const up=bend?pl-p.d:0;
  const topGap=bend?h-3*t-sh-up:p.d-t-pl;
  const shelfLen=bend?p.d-2*t-sh:Math.max(0,pl-t);
  const ribLen=bend?p.d-t-sh:pl;
  const fitBend=!bend || (up>=1-1e-8 && topGap>=-1e-8 && shelfLen-t>=1-1e-8);
  // Shelf and upstand plus enclosed air, no double count at the turn.
  // W*[sh*(pl-t)+t*(shelfLen+up)]=W*(sh+t)*(pl-2t).
  const dispMm3=p.vent?(round?round.displaced:out*Math.max(0,pl-(bend?2*t:t))):0;
  const rib=slot && !!p.rib, ribT=rib?p.ribT:0, ribH=rib?p.ribH:0;
  // Along the edge: x for vertical ribs down from the top, y for
  // horizontal ribs from the left. Across it: distance from that edge.
  const horizontal=rib && p.ribDir==='h';
  const span=horizontal?sh:sw, run=horizontal?sw:sh;
  const centre=horizontal?py:px, start=centre-span/2;
  const ribCount=rib?(p.ribCount===2?2:1):0;
  const ribX=p.ribX??(ribCount===2?centre-span/6:centre);
  const ribX2=p.ribX2??(centre+span/6);
  const positions=ribCount===2?[ribX,ribX2]:rib?[ribX]:[];
  const blocked=ribCount*ribT*ribH;
  const ribUp=!!(bend&&rib&&!horizontal&&p.ribUp);
  // The outside cut is wholly inside the front baffle.
  // The internal cut exchanges exactly its removed solid volume for air.
  const limit=x=>Math.max(0,Math.min(t-1,x-1));
  const bevelMaxOuter=slot&&p.vent?limit(t):0;
  const bevelMaxInner=slot&&p.vent?limit(bend?up:pl-t):0;
  const bevelOuter=Math.min(bevelMaxOuter,Math.max(0,Number(p.bevelOuter)||0));
  const bevelInner=Math.min(bevelMaxInner,Math.max(0,Number(p.bevelInner)||0));
  const acrossY=floor||(!wall22&&sw>=sh);
  const lipLength=slot?(acrossY?sw:sh):0;
  const edgeOuter=p.edgeOuter==='radius'?'radius':'chamfer';
  const edgeInner=p.edgeInner==='radius'?'radius':'chamfer';
  const a=(round?round.area:slot?sw*sh:pi*pd*sh/4)-blocked;
  const turnArea=bend&&!ribUp?sw*sh:a;
  const ribsMm3=p.vent&&rib?blocked*Math.max(0,ribLen-t+(ribUp?ribH+t+up:0)):0;
  const stock=slot?sw*sh:pi*pd*sh/4;
  // Bands between ribs. When a rib stops short, its tip has a free
  // rectangle behind it carrying the same particle velocity as the bands.
  const bands=[];
  let cursor=start;
  for(const z of positions) {
    bands.push({from:cursor,size:z-ribT/2-cursor});
    cursor=z+ribT/2;
  }
  if(rib)bands.push({from:cursor,size:centre+span/2-cursor});
  const valid=(!oval||sw>0&&sh>0&&Number.isFinite(sw+sh))&&(!rib||(ribT>=0&&ribH>=0&&ribH<=run&&a>0&&
    bands.every(b=>b.size>=-1e-8)&&
    (ribCount!==2||ribX2>ribX)));
  const left=rib?Math.max(0,bands[0].size):span;
  const right=rib?Math.max(0,bands[bands.length-1].size):0;
  const airAreaL=rib?left*run:a,airAreaR=rib?right*run:0;
  const free=bands.filter(b=>b.size>1e-8);
  const split=rib&&ribT>0&&ribH===run&&free.length>1;
  const diam=area=>Math.sqrt(4*area/pi);
  const areas=split?free.map(b=>b.size*run):[a];
  const diameters=slot?areas.map(diam):[oval?Math.sqrt(sw*sh):pd];
  // Lip segments are absolute x (wide or floor slots) or y (tall slots)
  // coordinates in mm, shared by both long edges. A perpendicular fin
  // leaves a flat on BOTH edges, even if it obstructs only part of the slot.
  // At a bend only a continued fin reaches the inside edge.
  const interrupted=blocked>0 && acrossY!==horizontal;
  const mid=(acrossY?px:py)??0;
  const fullLip=slot&&p.vent?[{from:mid-lipLength/2,to:mid+lipLength/2}]:[];
  const lipSegmentsOuter=interrupted&&fullLip.length?
    free.map(({from,size})=>({from,to:from+size})):fullLip;
  const shared=bend&&!ribUp;
  const lipSegmentsInner=shared?fullLip:lipSegmentsOuter;
  const lengthOf=parts=>parts.reduce((n,r)=>n+(r.to-r.from),0);
  const lipSpanOuter=2*lengthOf(lipSegmentsOuter);
  const lipSpanInner=(floor||wall22?1:2)*lengthOf(lipSegmentsInner);
  const mouthOuter=p.vent?a+lipSpanOuter*bevelOuter:0;
  const mouthInner=p.vent?turnArea+lipSpanInner*bevelInner:0;
  // A true roundover removes a square minus its inscribed quarter disk.
  const outerCutMm3=lipSpanOuter*bevelOuter**2*(edgeOuter==='radius'?1-pi/4:.5);
  const innerCutMm3=lipSpanInner*bevelInner**2*(edgeInner==='radius'?1-pi/4:.5);
  const boardsMm3=!p.vent?0:Math.max(0,
    (floor?sw*t*(shelfLen+up):(out-stock)*shelfLen)-innerCutMm3);
  const airMm3=dispMm3-boardsMm3-ribsMm3;
  const strips=[],outerSpans=areas.map(()=>0),innerSpans=areas.map(()=>0);
  const outerCuts=areas.map(()=>0), innerCuts=areas.map(()=>0);
  function lips(parts,signs,spans,outside){
    for(let i=0;i<parts.length;i++)for(const sign of signs){
      const {from,to}=parts[i];
      const channel=split?(interrupted?i:sign<0?0:areas.length-1):0;
      spans[channel]+=to-from;
      (outside?outerCuts:innerCuts)[channel]++;
      if(outside)strips.push({channel,sign,size:to-from,centre:(from+to)/2-mid});
    }
  }
  if(bevelOuter)lips(lipSegmentsOuter,[-1,1],outerSpans,true);
  if(bevelInner&&!shared)lips(lipSegmentsInner,floor?[-1]:wall22?[wall22==='left'?1:-1]:[-1,1],innerSpans,false);
  const branchLength=shared?ribLen:pl;
  const outerAreas=areas.map((A,i)=>A+bevelOuter*outerSpans[i]);
  // Uniform volume flow: return A * integral_0^B dx/S(x) minus B.
  // u = extra area / A. x=0 at throat, B at mouth. For R=B:
  // S/A=1+u*(1-sqrt(1-(x/B)^2)). Substitute x=B*sin(theta).
  // Integral / B = [2*(1+u)*atan(sqrt(1+2*u))/sqrt(1+2*u) - pi/2]/u.
  // Use atan(s)=pi/4+atan((s-1)/(s+1)) and rationalize near u=0.
  // As before, split measured end factor equally, scaling each part
  // with 1/sqrt(1+u). No added empirical turbulence or bend penalties.
  function taper(B,u,edge) {
    if(!(u>0))return 0;
    if(edge==='chamfer')return B*(Math.log1p(u)/u-1);
    if(u<1e-5)return B*u*(-(1-pi/4)+u*(5/3-pi/2-u*(3-15*pi/16)));
    const s=Math.sqrt(1+2*u), z=2*u/((s+1)*(s+1));
    const integral=(pi*u/(2*(1+u+s))+4*(1+u)/((s+1)*(s+1))*(Math.atan(z)/z))/s;
    return B*(integral-1);
  }
  const commonRise=shared?lipSpanInner*bevelInner/turnArea:0;
  const turnShift=taper(bevelInner,commonRise,edgeInner);
  const corrections=diameters.map((d,i)=>{
    const u=bevelOuter*outerSpans[i]/areas[i];
    const v=shared?commonRise:bevelInner*innerSpans[i]/areas[i];
    return end*d*shapeFactor*.5*(1/Math.sqrt(1+u)+1/Math.sqrt(1+v))+
      taper(bevelOuter,u,edgeOuter)+(shared?0:taper(bevelInner,v,edgeInner));
  });
  const conductances=areas.map((area,i)=>area/(branchLength+corrections[i]));
  const total=conductances.reduce((x,y)=>x+y,0);
  const fracs=split?conductances.map((u,i)=>total>0&&Number.isFinite(total)?u/total:areas[i]/a):[1];
  const eq=diameters.reduce((s,d,i)=>s+d*fracs[i],0);
  const shift=round?round.correction:bevelOuter||bevelInner?corrections.reduce((s,v,i)=>s+v*fracs[i],0):end*eq*shapeFactor;
  const leff=branchLength+shift+(shared?(pl-ribLen+turnShift)*a/turnArea:0);
  const windows=[];
  if(valid && blocked>0){
    function add(z,width,from,depth,fraction) {
      if(width<=0 || depth<=0) return;
      const offset=from+depth/2-run/2;
      windows.push(horizontal?{x:px+offset,y:z,w:depth,h:width,fraction}
                             :{x:z,y:py+offset,w:width,h:depth,fraction});
    }
    free.forEach(({from,size},i)=>add(from+size/2,size,0,run,split?fracs[i]:size*run/a));
    for(const z of positions)add(z,ribT,ribH,run-ribH,ribT*(run-ribH)/a);
  }
  // Rayleigh aperture: the new lips radiate too. Distribute each
  // branch's flow uniformly over its expanded outer mouth.
  if(valid && bevelOuter>0){
    if(!blocked)windows.push({x:px,y:py,w:sw,h:sh,fraction:1});
    windows.forEach((rect,i)=>{
      const index=split?i:0;
      rect.fraction*=areas[index]/outerAreas[index];
    });
    for(const s of strips){
      const offset=s.sign*((acrossY?sh:sw)+bevelOuter)/2;
      const fraction=fracs[s.channel]*s.size*bevelOuter/outerAreas[s.channel];
      windows.push(acrossY?{x:px+s.centre,y:py+offset,w:s.size,h:bevelOuter,fraction}
                          :{x:px+offset,y:py+s.centre,w:bevelOuter,h:s.size,fraction});
    }
  }
  // Full dividers create separate rectangular ducts. A partial fin replaces
  // the width of its root with its tip and adds two exposed sides. Adjacent
  // fins or fins against the wall do not add a pair of wetted sides there.
  const perimeters=areas.map(A=>!slot?(oval?.perimeter??pi*pd):blocked>0&&ribH===run?
    2*(run+A/run):2*(sw+sh+(blocked>0?ribH*(free.length-1):0)));
  if(split && (p.portFriction===true || (p.source13 && p.phasorTrace15))){
    // The full-depth windows precede the extra flared mouth strips.
    windows.forEach((rect,i)=>{rect.channel=i<areas.length?i:strips[i-areas.length].channel;});
  }
  const g={shapeFactor,wall22,edgeOuter,edgeInner,lipSpanOuter,lipSpanInner,lipSegmentsOuter,lipSegmentsInner,
          branchLength,shared,perimeters,outerSpans,innerSpans,outerCuts,innerCuts,
          outerCutMm3,innerCutMm3,ribUp,bevelOuter,bevelInner,bevelMaxOuter,bevelMaxInner,mouthOuter,mouthInner,
          airMm3,boardsMm3,ribsMm3,corrections,turnShift,shift,
          a,eq,u,v,out,blocked,airAreaL,airAreaR,split,leff,fracL:fracs[0],sw,sh,px,py,
          ribT,ribH,ribX,ribX2,ribCount,left,right,dL:diam(airAreaL),dR:diam(airAreaR),
          valid,areas,diameters,fracs,windows,localD:p.d,localH:h,bend,up,topGap,shelfLen,ribLen,dispMm3,fitBend,turnArea};
  if(p.vent&&slot&&!p.rib&&p.fins18?.length){try{const ff=finGeom18(p);g.fin18=ff;g.shift+=ff.extra;g.leff+=ff.extra;g.corrections[0]+=ff.extra;g.ribsMm3+=ff.inside*1e6;g.airMm3-=ff.inside*1e6}catch(err){g.finError18=err.message;g.valid=false}}
  if(p.vent&&!slot&&Bell29.on(p))Bell29.apply(p,g);
  if(p.shape29&&p.vent&&!bend){
    const reach=p.portReach29??globalThis.irisShape29?.portReach?.(p,g);
    if(Number.isFinite(reach)){g.topGap=reach-pl;g.localD=reach+t}
  }
  // Driving dimensions, displacement and acoustic corrections share the
  // network geometry. A drag/length search can query an invalid draft.
  // Only its handles use the old preview below. simulate() rejects the input.
  if(DuctProject.accepts(world28)){
    try{
      const t3=DuctProject.geometry(world28);
      const mm=x=>Math.abs(x-Math.round(x))<1e-7?Math.round(x):x;
      g.a=g.turnArea=mm(t3.area_m2*1e6);
      g.topGap=mm(t3.gap.clearance*1000);
      g.shelfLen=mm(t3.boards[0].length_m*1000);
      g.up=bend?mm(t3.boards[1].length_m*1000):0;
      g.boardsMm3=mm(t3.solid_m3*1e9);
      g.airMm3=mm(t3.airInside_m3*1e9);
      g.dispMm3=mm(t3.displacement_m3*1e9);
      g.shift=t3.endCorrection_m*1000;
      g.leff=t3.effective_m*1000;
      g.gap13=VentedProject.gapMM(t3.gap);
      return g;
    }catch(e){
      if(!e.code||!e.path)throw e;
      g.ductIssue3c={code:e.code,path:e.path};
    }
  }
  g.gap13=g.bell29?Bell29.gap(p,g,portGapEngine13()):portGapEngine13()?.geometry(p,g)??null;
  if(g.gap13?.active)g.leff+=g.gap13.extra;
  if(multi20(world28)){
   // Geometry is also queried in the editor for invalid drafts.
   // Preserve the active tube's footprint for its individual 3D handles.
   g.parallel20=tubes20(world28).map(ref=>{
    let one={...world28,...ref,ports20:null};
    if(world28.shape29){
      // Dock26 rotates a rectangular box. Profile frames already supply
      // the normal, available depth and world-space mouth explicitly.
      const pipes=world28.apertures29?.pipes;
      if(pipes)one={...one,portWall26:'front',portReach29:pipes.find(a=>a.tubeId28===ref.tubeId28)?.reach};
      else if(globalThis.irisShape29)one=globalThis.irisShape29.tubeOn(world28,ref)
    }
    return {ref,shape:portGeometry(one)}
   });
   const sum=k=>g.parallel20.reduce((a,t)=>a+t.shape[k],0);
   g.dispMm3=sum('dispMm3');g.airMm3=sum('airMm3');g.boardsMm3=sum('boardsMm3');
   if(g.parallel20.some(a=>a.shape.flareError29))g.valid=false;
   g.sumArea20=sum('a');
   g.inertance20=g.parallel20.reduce((a,t)=>a+t.shape.a/t.shape.leff,0);
  }
  return g;
}
// Browser bundles include port-gap13.js. Legacy sandboxes evaluating
// physics.js alone (no module loader) retain the original free-end model.
function portGapEngine13(){
  if(typeof PortGap13!=='undefined')return PortGap13;
  return typeof require==='function'?require('./port-gap13.js'):null;
}
// Required centreline length (mm) for actual net volume (litres).
// A negative length is a mathematical root outside the buildable domain.
// If the requested edge is impossible even after clipping, return NaN.
function portLength(p,net,fb) {
  'use strict';
  const b=portGeometry(p);
  const L=b.a/(net*fillParameters(p).gamma*(2*Math.PI*fb/(p.speed??343))**2);
  const nominal=portLengthOpen13(p,b,L);
  if(Bell29.on(p)&&(!b.bell29||nominal<Bell29.minLength(p)-1e-7))return NaN;
  if(!b.gap13)return nominal;
  return portGapEngine13().solve(p,b,L,nominal,portGeometry);
}
function portLengthOpen13(p,b,L){
  'use strict';
  function inverse(g){
    // If the ribs stop before the elbow, only the common leg varies.
    if(g.bend&&!g.ribUp)
      return g.ribLen+(L-g.ribLen-g.shift)*g.turnArea/g.a-g.turnShift;
    if(!g.split)return L-g.shift;
    // Dividers reaching the inner outlet run in parallel for the entire
    // length. At fixed edge profiles their admittance sum decreases monotonically.
    const ends=g.corrections;
    const low=Math.min(...ends), high=Math.max(...ends);
    let lo=Math.max(-low,L-high), hi=L-low;
    for(let n=0;n<56&&hi>lo;n++){
      const length=(lo+hi)/2;
      let sum=0;
      for(let i=0;i<ends.length;i++)sum+=g.areas[i]/(length+ends[i]);
      if(sum*L>g.a)lo=length;else hi=length;
    }
    return (lo+hi)/2;
  }
  const want=Math.min(b.bevelMaxOuter,Math.max(0,Number(p.bevelInner)||0));
  if(!want)return inverse(b);
  const base=(b.bend?b.localD:p.t)+1, full=base+want;
  if(b.bevelInner<want&&Math.abs(L-(b.gap13?.leff0??b.leff))<1e-10)return p.pl;
  // Do not cap the new cut at the OLD port length.
  const uncut=b.bevelInner===want?b:portGeometry({...p,pl:full});
  const fixed=inverse(uncut);
  if(fixed>=full-1e-9)return fixed;
  // In the final few mm the inside profile itself is length-limited.
  // Its end correction may cause multiple roots. Prefer the largest
  // feasible edge width, then try the interval without an inside cut.
  const residual=pl=>{
    const g=portGeometry({...p,pl});
    return (g.gap13?.leff0??g.leff)-L;
  };
  let hi=full, fhi=residual(hi);
  for(let i=1;i<=48;i++){
    let lo=full-want*i/48, flo=residual(lo);
    if(Math.abs(flo)<1e-10)return lo;
    if(flo*fhi<0){
      for(let n=0;n<48;n++){
        const mid=(lo+hi)/2;
        if(residual(mid)*flo>0)lo=mid;else hi=mid;
      }
      return (lo+hi)/2;
    }
    hi=lo;fhi=flo;
  }
  const plain=inverse(portGeometry({...p,pl:base,bevelInner:0}));
  return plain<=base+1e-9?plain:NaN;
}
// Dissipative part of the linear, thin Stokes layer on a rigid duct wall.
// Rienstra & Hirschberg, §§4.5.2-3, (4.81)-(4.82):
