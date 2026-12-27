// A full-span L-slot is specified in millimetres. X right, Y down, Z rearward.
// U runs along the opening, V towards the shared wall, N into the cabinet.
// Do not rotate the enclosure or its microphone to fit the vent.
const Elbow29=(()=>{
 const on=q=>!!(q?.vent&&q.slot&&q.floor&&q.bend);
 const sides=[['left','right'],['top','bottom'],['front','back']];
 const opposite=k=>sides[PR25.axis(k)][PR25.dirs[k][PR25.axis(k)]<0?1:0];
 const face=q=>q.portWall26||'front';
 const edges=k=>PR25.axis(k)===1?['back','front','left','right']:
   PR25.axis(k)===0?['bottom','top','back','front']:['bottom','top','left','right'];
 const edge=q=>q.portEdge29||edges(face(q))[0];
 const rotated=q=>on(q)&&(face(q)!=='front'||edge(q)!=='bottom');
 const valid=q=>Object.hasOwn(PR25.dirs,face(q))&&edges(face(q)).includes(edge(q));
 const unit=i=>[0,1,2].map(j=>+(i===j));
 const pair=(a,b)=>[...a.map((x,j)=>Math.min(x,b[j])),...a.map((x,j)=>Math.max(x,b[j]))];
 function frame(q){
  const k=face(q),s=edge(q),m=[q.w,q.h,q.d],{t,sh,pl}=q;
  if(!valid(q))throw new RangeError('Для Г-порта выберите две соседние стенки.');
  const z=PR25.axis(k),v=PR25.axis(s),u=3-z-v;
  const U=unit(u),V=PR25.dirs[s],N=PR25.dirs[k].map(a=>-a);
  const W=m[u],H=m[v],D=m[z],sw=W-2*t,up=pl-D;
  const px=W/2,py=H-t-sh/2,top=H-2*t-sh,end=D-t-sh,exit=top-up;
  const point=(x,y,n=0)=>{
   const a=[];a[u]=x;a[v]=V[v]>0?y:H-y;a[z]=N[z]>0?n:D-n;return a
  };
  const uvn=a=>[a[u],V[v]>0?a[v]:H-a[v],N[z]>0?a[z]:D-a[z]];
  const box=(x,y,n,X,Y,Z)=>pair(point(x,y,n),point(X,Y,Z));
  const beam=(x,y,n,b,h,d)=>box(x,y,n,x+b,y+h,n+d);
  const [a,b]=DW29.axes(k),centre=point(px,py);
  // Panel blanks: front/back overlap all edges. Top/bottom overlap the sides.
  const du=z===0?t:0,dv=z===2?0:t;
  const mouth={face:k,u:centre[a],v:centre[b],w:u===a?sw:sh,h:u===b?sw:sh};
  const cut={...mouth,x:centre[a]-du,y:centre[b]-dv,pw:m[a]-2*du,ph:m[b]-2*dv,du,dv};
  const path=[centre,point(px,py,end+sh/2),point(px,exit,end+sh/2)];
  const shelf=beam(t,top,t,sw,t,end-t),riser=beam(t,exit,end-t,sw,up,t);
  // Disjoint envelopes contain all wood and all air. They meet at V=top.
  const blocks=(gap=0)=>[box(t,top,t,W-t,H-t,D-t),box(t,exit-gap,end-t,W-t,top,D-t)];
  const local=()=>({...q,w:W,h:H,d:D,px,py,sw,portWall26:'front',portEdge29:'bottom'});
  return {face:k,edge:s,u,v,z,U,V,N,W,H,D,sw,px,py,top,end,up,exit,point,uvn,box,beam,
    mouth,cut,path,shelf,riser,blocks,local}
 }
 // Preserve the local rib coordinate convention used by the acoustic kernel.
 // Physical panel coordinates are always obtained through frame().mouth / cut.
 function sync(q){
  const f=frame(q);
  if(q.rib&&q.ribDir==='h'&&q.ribH===q.sw)q.ribH=f.sw;
  q.sw=f.sw;q.px=f.px;q.py=f.py;return q
 }
 // A new divider spans the duct. The stored reach remains explicit so that
 // a historical, intentionally short fin can still be opened losslessly.
 function follow(q,src,target=q){
  if(!on(src)||!on(q)||!src.rib||!q.rib||q.ribDir!==src.ribDir||q.ribCount!==src.ribCount)return q;
  const h=q.ribDir==='h',span=h?'sh':'sw',depth=h?'sw':'sh',mid=h?'py':'px';
  if(src.ribH===src[depth])q.ribH=target[depth];
  if(src[span]===target[span]&&src[mid]===target[mid])return q;
  // Scale each clear passage, not the thickness of the solid. Local X and Y
  // follow the two duct axes even on a side wall or an inverted cabinet.
  const n=src.ribCount===2?2:1,air=src[span]-n*src.ribT,free=target[span]-n*q.ribT;
  if(!(air>0&&free>0))return q;
  const first=src[mid]-src[span]/2,start=target[mid]-target[span]/2;
  for(let i=0;i<n;++i){
   const key=i?'ribX2':'ribX';
   const fraction=(src[key]-first-(i+.5)*src.ribT)/air;
   q[key]=start+(i+.5)*q.ribT+fraction*free
  }
  return q
 }
 // Use the same enclosure coordinates for all rectangular channels.
 function straight(q){
  const {w,h,t,sw,sh,px,py,pl}=q,k=face(q);
  const channel=q.floor?[t,h-2*t-sh,t,w-t,h-t,pl]:
    q.side22==='left'?[t,t,t,2*t+sw,h-t,pl]:
    q.side22==='right'?[w-2*t-sw,t,t,w-t,h-t,pl]:Dock26.box(q);
  return {face:k,mouth:{u:px,v:py,w:sw,h:sh},blocks:()=>[channel]}
 }
 function gap(q){
  if(Drivers29.distributed(q))return Drivers29.clearance(q,d=>gap(Drivers29.local(q,d)));
  const f=on(q)?frame(q):straight(q),k=q.driverWall29||'front',axis=PR25.axis(k),[a,b]=DW29.axes(k);
  const L=[q.w,q.h,q.d][axis],reverse=PR25.dirs[k][axis]>0,boxes=f.blocks();
  const depth=q.depth||q.driverDepth||q.t,r=(q.cut||q.diam)/2;
  const motor=Math.max(0,q.dims?.d||q.magnetDiam||0)/2;
  const offset=q.dims?.e||q.magnetDepth||.35*depth;
  function one(d){
   let best=Infinity;
   if(k===f.face){
    const {u,v,w,h}=f.mouth;
    best=q.contour29?Frame29.gap(q.contour29.frame,q.contour29.angle,u-d.x,v-d.y,Frame29.rect(w,h)):Math.hypot(Math.max(0,Math.abs(d.x-u)-w/2),Math.max(0,Math.abs(d.y-v)-h/2))-q.diam/2;
   }
   for(const box of boxes){
    const lo=reverse?L-box[axis+3]:box[axis],hi=reverse?L-box[axis]:box[axis+3];
    if(q.contour29){
     best=Math.min(best,Frame29.block(q,d,(box[a]+box[a+3])/2,(box[b]+box[b+3])/2,box[a+3]-box[a],box[b+3]-box[b],lo,hi));
     continue
    }
    const dx=Math.max(box[a]-d.x,0,d.x-box[a+3]),dy=Math.max(box[b]-d.y,0,d.y-box[b+3]);
    const dist=Math.hypot(dx,dy);
    // Signed separation from a conservative cylindrical basket and the motor.
    const sep=(rad,start,end)=>{
     const axial=Math.max(lo-end,start-hi),lateral=dist-rad;
     return axial>0&&lateral>0?Math.hypot(axial,lateral):Math.max(axial,lateral)
    };
    best=Math.min(best,sep(r,q.t,depth));
    if(motor>r)best=Math.min(best,sep(motor,Math.max(q.t,depth-offset),depth));
    if(q.ventMin>0)best=Math.min(best,sep((q.ventDia||0)/2,depth,depth+q.ventMin));
   }
   return best
  }
  return Drivers29.clearance(q,one)
 }
 // Rotate the two wall normals into the coordinate system of a non-front driver.
 function driverLocal(q,axes){
  const k=q.driverWall29;
  const map=f=>{
   const j=PR25.axis(f),i=axes.indexOf(j),sign=i===2&&PR25.dirs[k][j]>0?-1:1;
   return sides[i][+(PR25.dirs[f][j]*sign>0)]
  };
  return {portWall26:map(face(q)),portEdge29:map(edge(q))}
 }
 // Make the actual stock list. A side slot consumes the whole end of an
 // inset side. Across a lid from front to back it splits off a narrow strip.
 // Only the remaining two topologies require cutting an opening in a blank.
 function panels(q){
  const f=frame(q),c=f.cut,t=q.t,out=[];
  const X=c.x-c.w/2,Y=c.y-c.h/2,tol=1e-6;
  for(const k of ['front','back','top','bottom','left','right']){
   const [w,h]=PR25.dims(q,k),z=PR25.axis(k),du=z===0?t:0,dv=z===2?0:t;
   const W=w-2*du,H=h-2*dv;
   const piece=(x,y,w,h,opening=false,strip=false)=>{
    if(Math.min(w,h)>tol)out.push({face:k,dx:du+x,dy:dv+y,w,h,opening,strip})
   };
   if(f.face!==k){piece(0,0,W,H);continue}
   if(Math.abs(c.w-W)<tol){
    piece(0,0,W,Y);piece(0,Y+c.h,W,H-Y-c.h)
   }else if(Math.abs(c.h-H)<tol){
    piece(0,0,X,H,false,X<=t+tol);piece(X+c.w,0,W-X-c.w,H,false,W-X-c.w<=t+tol)
   }else piece(0,0,W,H,true)
  }
  return out
 }
 return {straight,on,face,edge,edges,opposite,rotated,valid,frame,sync,follow,gap,driverLocal,panels}
})();
