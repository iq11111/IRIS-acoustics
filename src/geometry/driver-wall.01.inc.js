
const DW29=(()=>{
 const key=q=>q.driverWall29||'front';
 // In a quarter-wave cabinet the horizontal coordinate is measured
 // from the front edge along Z on either side. Keep the true board
 // segments in the driver's local coordinates for all clearance checks.
 const maze=q=>q.fold==='qw'&&q.free===true;
 const side=q=>maze(q)&&['right','left'].includes(key(q));
 function qwBlank(q){
   const face=key(q),{t,h,d}=q;
   const lo=q.exitZ-q.exitW/2,hi=q.exitZ+q.exitW/2;
   let a=t,b=d-t,name=face==='left'?'Левая':'Правая';
   if(face===q.exitSide){
     if(q.x<=q.exitZ){b=lo;name='До выхода'}
     else{a=hi;name='После выхода'}
   }
   return {name,face,w:b-a,h:h-2*t,x:q.x-a,y:q.y-t,dx:a,dy:t}
 }
 function qwIssue(q){
   if(q.exitSide==='front'){
     try{QwFrontR3.geometry(q);return ''}catch(e){return e.message}
   }
   const isSide=side(q),body=isSide?local(q):q;
   if(isSide){
     const u=qwBlank(q),r=q.contour29?Frame29.ext(q.contour29.frame,q.contour29.angle)[0]:q.diam/2;
     if(!Number.isFinite(u.w)||Math.min(u.x,u.w-u.x)<r-.001)return 'Для динамика нет места на этой части боковины. Не перекрывайте устье ЧВ.'
   }
   // Treat the basket as a conservative extrusion of its cutout.
   // Include a larger motor, a rear flange and the axial vent separately.
   const cut=q.cut||q.diam,diam=q.dims?.d||q.magnetDiam;
   const frame=q.contour29||{frame:Frame29.ellipse(q.diam),cut:Frame29.ellipse(cut),angle:0,
     motor:diam?{d:q.dims?.square?diam*Math.SQRT2:diam,e:q.dims?.e||q.magnetDepth||q.depth*.38}:null};
   const why=Frame29.divider({...body,contour29:frame});
   if(why)return why;
   return ''
 }
 const eligible=q=>(!q.fold||q.fold==='qw'&&(key(q)==='front'||q.free&&['left','right'].includes(key(q))))&&!q.horn&&!q.bp22&&!q.activePR25&&!q.ortho27&&!q.shape29&&(!q.twin21||!q.fold)&&(!q.isobaric||q.isobaric==='single')&&!q.stiffeners?.length;
 // Keep generic cross-edge placement single-only. A pair needs an explicit
 // listener check and a separate transaction for the two motors.
 const sidePair=q=>!!q&&['series','parallel'].includes(q.isobaric)&&['left','right'].includes(key(q));
 function pairFrame(q){
  // mm, origin at top left of front. Positive local depth runs towards rear
  // on BOTH sides. Listener remains referenced to the centre of the front.
  const sign=key(q)==='left'?-1:1,a=q.angle*Math.PI/180,R=1000*q.dist;
  const plane=q.isoGap+2*q.flange,tip=plane+q.driverDepth;
  const axial=sign*R*Math.sin(a)-q.w/2-plane;
  const lateral=Math.hypot(q.x+R*Math.cos(a),q.y-q.h/2);
  return {sign,plane,tip,axial,lateral,path:Math.hypot(axial,lateral),
   u:q.x-q.t,v:q.y-q.t,width:q.d-2*q.t,height:q.h-2*q.t}
 }
 const on=q=>!!q&&key(q)!=='front'&&(eligible(q)||sidePair(q));
 const any=q=>on(q)||Drivers29.distributed(q);
 const dim=q=>PR25.dims(q,on(q)?key(q):'front');
 const point=(q,z=0)=>PR25.pos(q,{face:key(q),u:q.x,v:q.y},-z);
 const axes=f=>PR25.dirs[f][0]?[2,1,0]:PR25.dirs[f][1]?[0,2,1]:[0,1,2];
 // Re-express the two axes of a tube and the enclosure in coordinates of the driver panel.
 function local(q,v){
  const k=key(q),a=axes(k),[w,h,d]=dim(q);
  const convert=o=>{
   const face=o.portWall26||q.portWall26||'front',m=PR25.pos(q,{face,u:o.px,v:o.py});
   const i=a.indexOf(PR25.axis(face)),pt=a.map(j=>m[j]);
   if(PR25.dirs[k][a[2]]>0)pt[2]=d-pt[2];
   const f=[['left','right'],['top','bottom'],['front','back']][i][pt[i]>0?1:0];
   const [u,v]=axes(f),swap=a[u]!==axes(face)[0],oval=Tube29.oval(o);
   return {px:pt[u],py:pt[v],pd:swap&&oval?o.ph29:o.pd,ph29:oval?(swap?o.pd:o.ph29):null,pl:o.pl,tubeId28:o.tubeId28,portWall26:f,flare29:o.flare29||null}
  };
  if(v)return convert(v);
  if(side(q)){
    const depth=x=>k==='right'?q.w-x:x;
    return {...q,w,h,d,driverWall29:'front',boards:q.boards.map(({x1,x2,z1,z2})=>({
       x1:z1,z1:depth(x1),x2:z2,z2:depth(x2)
    }))}
  }
  if(q.vent&&q.slot&&!Elbow29.on(q)){
    // Cooling is ray-tested in driver coordinates. Do not reinterpret a
    // bottom shelf in the driver's new basis as a different bottom shelf.
    const ductBoxes29=Elbow29.straight(q).blocks().map(box=>{
      const lo=a.map(i=>box[i]),hi=a.map(i=>box[i+3]);
      if(PR25.dirs[k][a[2]]>0)[lo[2],hi[2]]=[d-hi[2],d-lo[2]];
      return [...lo,...hi]
    });
    return {...q,w,h,d,driverWall29:'front',ductBoxes29}
  }
  return {...q,w,h,d,driverWall29:'front',...(Elbow29.on(q)?Elbow29.driverLocal(q,a):q.vent?convert(q):{}),ports20:q.ports20?.map(convert)||null}
 }
 const border=q=>q.t+Math.max(q.diam,q.cut||0)/2;
 // Separate the flange, basket, oversized motor and axial vent. Use the
 // mounting wall of each head, even when its centre happens to coincide
 // with another centre in the two different panel coordinate systems.
 function envelopes(q,d){
   const f=key(d),i=PR25.axis(f),L=[q.w,q.h,q.d][i],reverse=PR25.dirs[f][i]>0;
   const body=duct28(q,{portWall26:f,px:d.x,py:d.y,pd:q.cut||q.diam,pl:q.depth});
   const list=[],add=(r,ry,start,end,square=false)=>{
    if(r>0&&ry>0&&end>start)list.push({...body,r,ry,lo:reverse?L-end:start,hi:reverse?L-start:end,square})
   };
   const r=(q.cut||q.diam)/2,m=q.contour29;
   const [rx,ry]=m?Frame29.ext(m.cut,m.angle):[r,r];
   add(rx,ry,q.t,q.depth,!!m);
   const motor=m?.motor||q.dims,rad=(motor?.d||q.magnetDiam||0)/2;
   add(rad,rad,Math.max(q.t,q.depth-(motor?.e||q.magnetDepth||q.depth*.38)),q.depth,!!motor?.square);
   add(q.ventDia/2,q.ventDia/2,q.depth,q.depth+Math.max(q.ventMin||0,(q.ventDia||0)/4));
   return list
 }
 function contact(q,d1,d2){
   const box=a=>{
    const [u,v]=axes(a.face),lo=a.center.slice(),hi=a.center.slice();
    lo[u]-=a.r;hi[u]+=a.r;lo[v]-=a.ry;hi[v]+=a.ry;lo[a.axis]=a.lo;hi[a.axis]=a.hi;
    return [...lo,...hi]
   };
   const pack=envelopes(q,d2);
   return envelopes(q,d1).some(a=>pack.some(b=>{
    // Conservative boxes for non-circular contours. The cylinders use the
    // exact orthogonal intersection already used for two straight tubes.
    if(!a.square&&!b.square)return crossed28(a,b);
    const A=box(a),B=box(b);return [0,1,2].every(k=>A[k]<B[k+3]-1e-6&&B[k]<A[k+3]-1e-6)
   }))
 }
 const groupBorder=q=>Math.max(q.diam/2,(q.cut||0)/2+q.t);
 function groupProblem(q,inspectPort){
 if(!Drivers29.active(q))return '';
 const {t,diam,cut}=q,all=Drivers29.all(q),R=groupBorder(q);
 for(let i=0;i<all.length;i++){
  const d=all[i],{x,y}=d,[w,h,depth]=PR25.dims(q,DW29.key(d));
  if(q.depth>=depth-t||Drivers29.distributed(q)&&q.depth+Math.max(q.ventMin||0,(q.ventDia||0)/4)>depth-t)
    return 'Динамик '+(i+1)+' · проверьте глубину установки и зазор за магнитом.';
  if(q.contour29?Frame29.edge(q,w,h,d)<-1e-6:Math.min(x,y,w-x,h-y)<R-.001)
   return 'Динамик '+(i+1)+' выходит за границу установки. Увеличьте панель или сдвиньте центр.';
  for(let j=0;j<i;j++){
   if(DW29.key(d)!==DW29.key(all[j])){
    if(DW29.contact(q,all[j],d))return 'Динамики '+(j+1)+' и '+(i+1)+' пересекаются внутри короба. Разнесите корзины, магниты и вентиляцию.';
    continue
   }
   const dx=x-all[j].x,dy=y-all[j].y;
   if(q.contour29?Frame29.hit(q.contour29,dx/2,dy/2):Math.hypot(dx,dy)<diam-.001)
    return 'Пересекаются динамики '+(j+1)+' и '+(i+1)+'. Раздвиньте центры.'
  }
  if(q.vent&&inspectPort(Drivers29.local(q,d))<-.001)return 'Динамик '+(i+1)+' пересекает порт. Сместите центр или перенесите порт.'
 }
 return ''
}
 function problem(q){
  if(Drivers29.active(q)){
   const warn=groupProblem(q,d=>d.slot?Elbow29.gap(d):Math.min(...tubes20(d).map(v=>driverGap28(d,v))));
   if(warn)return warn;
   return q.vent&&!q.slot?portProblem20(q):''
  }
  const [w,h,d]=dim(q),r=border(q);
  if(q.contour29){const msg=Frame29.mounted(q,w,h);if(msg)return msg}
  else if(w<2*r||h<2*r)return 'Головка не помещается на эту стенку. Увеличьте панель.';
  else if(Math.min(q.x,q.y,w-q.x,h-q.y)<r-.01)return 'Сместите головку от кромки панели.';
  if(q.depth+q.t+Math.max(1,q.ventMin||0)>d)return 'Проверьте монтажную глубину и зазор за магнитом.';
  if(maze(q))return qwIssue(q);
  if(q.vent&&q.slot&&!Elbow29.on(q))return Elbow29.gap(q)<-1e-6?'Динамик пересекает щелевой порт. Измените положение.':'';
  if(Elbow29.on(q))return Elbow29.gap(q)<-1e-6?'Динамик пересекает Г-порт. Выберите другую кромку или переместите динамик.':'';
  return q.vent?portProblem20(q):''
 }
 return {key,sidePair,pairFrame,eligible,on,any,contact,envelopes,groupProblem,groupBorder,dim,local,point,axes,border,problem,maze,side,qwBlank,qwIssue}
})();
