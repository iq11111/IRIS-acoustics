// SPDX-License-Identifier: AGPL-3.0-only
// One unbranched rectangular port. World axes: right, down, rear.
// Public measure() is SI. frame() and turn() are homogeneous, also used
// directly by the v29 millimetre drawing and by the legacy rib modeller.
const RectDuctSI=((tube,ops)=>{
 'use strict';
 const schema='iris.rect-duct.si/1',pi=Math.PI,eps=1e-11;
 function fail(code,path){
   const e=new RangeError(code+' ('+path+')');
   e.code=code;e.path=path;throw e;
 }
 function record(v,keys,path){
   if(!v||typeof v!=='object'||Array.isArray(v))fail('EXPECTED_RECORD',path);
   for(const k of keys)if(!Object.hasOwn(v,k))fail('MISSING_FIELD',path+'.'+k);
   for(const k of Object.keys(v))if(!keys.includes(k))fail('UNKNOWN_FIELD',path+'.'+k);
 }
 function positive(v,path,allowZero=false){
   if(!Number.isFinite(v)||(allowZero?v<0:v<=0))fail('INVALID_NUMBER',path);
   return v;
 }
 function axis(face){
   if(face==='front'||face==='back')return 2;
   if(face==='top'||face==='bottom')return 1;
   if(face==='left'||face==='right')return 0;
   fail('MOUNT','port.face');
 }
 function axes(k){return axis(k)===2?[0,1,2]:axis(k)===1?[0,2,1]:[2,1,0]}
 const unit=i=>[0,1,2].map(j=>+(i===j));
 const positiveFace=k=>k==='right'||k==='back'||k==='bottom';
 const normal=k=>unit(axis(k)).map(v=>v*(positiveFace(k)?1:-1));
 const pair=(a,b)=>[...a.map((x,j)=>Math.min(x,b[j])),...a.map((x,j)=>Math.max(x,b[j]))];
 function point(m,k,x,y,n=0){
    const [a,b,c]=axes(k),p=[];
    p[a]=x;p[b]=y;p[c]=positiveFace(k)?m[c]-n:n;return p;
 }
 function frame(m,t,k,s,sh,pl){
  const z=axis(k),v=axis(s),u=3-z-v;
  if(z===v)fail('ADJACENT_WALL_REQUIRED','port.edge');
  const U=unit(u),V=normal(s),N=normal(k).map(a=>-a);
  const W=m[u],H=m[v],D=m[z],sw=W-2*t,up=pl-D;
  const px=W/2,py=H-t-sh/2,top=H-2*t-sh,end=D-t-sh,exit=top-up;
  const point=(x,y,n=0)=>{
   const a=[];a[u]=x;a[v]=V[v]>0?y:H-y;a[z]=N[z]>0?n:D-n;return a
  };
  const uvn=a=>[a[u],V[v]>0?a[v]:H-a[v],N[z]>0?a[z]:D-a[z]];
  const box=(x,y,n,X,Y,Z)=>pair(point(x,y,n),point(X,Y,Z));
  const beam=(x,y,n,b,h,d)=>box(x,y,n,x+b,y+h,n+d);
  const [a,b]=axes(k),centre=point(px,py);
  // Panel blanks: front/back overlap all edges. Top/bottom overlap the sides.
  const du=z===0?t:0,dv=z===2?0:t;
  const mouth={face:k,u:centre[a],v:centre[b],w:u===a?sw:sh,h:u===b?sw:sh};
  const cut={...mouth,x:centre[a]-du,y:centre[b]-dv,pw:m[a]-2*du,ph:m[b]-2*dv,du,dv};
  const path=[centre,point(px,py,end+sh/2),point(px,exit,end+sh/2)];
  const shelf=beam(t,top,t,sw,t,end-t),riser=beam(t,exit,end-t,sw,up,t);
  // Disjoint envelopes contain all wood and all air. They meet at V=top.
  const blocks=(gap=0)=>[box(t,top,t,W-t,H-t,D-t),box(t,exit-gap,end-t,W-t,top,D-t)];
  return {face:k,edge:s,u,v,z,U,V,N,W,H,D,sw,px,py,top,end,up,exit,point,uvn,box,beam,
    mouth,cut,path,shelf,riser,blocks}
 }
  // Uniform normal inflow over the mouth, leaving via its exposed edges.
  // At distance x inward, the fraction still crossing a contour is the
  // remaining area / full area. Kinetic energy gives a dimensionless
  // J = integral (U(x)/U)^2 dx / perimeter(x), hence M = rho*J/gap.
  // For one edge it is H/(3W). For a disk U(r)/U=r²/R² gives 1/(8 pi).
  // For a freestanding rectangle the equal-normal-speed contour is an
  // approximation. Apply 8-point Gauss quadrature to the eroded rectangle.
  function turn(w,h,nx,ny){
    if(!nx)return h/(3*w*ny*ny);
    if(!ny)return w/(3*h*nx*nx);
    const full=w*h, half=.5*Math.min(w/nx,h/ny);
    let sum=0;
    for(const [u,weight] of [[.1834346424956498,.362683783378362],
      [.525532409916329,.3137066458778873],[.7966664774136267,.2223810344533745],
      [.9602898564975363,.1012285362903763]]){
      for(const sign of [-1,1]){
        const x=half*(1+sign*u), a=w-nx*x, b=h-ny*x;
        sum+=weight*(a*b/full)**2/(nx*b+ny*a);
      }
    }
    return half*sum;
  }


 // Rectangular centreline data. Sections run from the exterior face
 // towards the chamber. The compact flow has the opposite positive sign.
 function integrals(sections){
   if(!Array.isArray(sections)||!sections.length||sections.length>64)fail('CARDINALITY','port.sections');
   let length_m=0,air_m3=0,inertia_m1=0,friction_m2=0,minimum_m=Infinity;
   const parts=sections.map((s,i)=>{
     const key='port.sections.'+i;
     record(s,['length_m','width_m','height_m'],key);
     const {length_m:L,width_m:w,height_m:h}=s;
     positive(L,key+'.length_m');positive(w,key+'.width_m');positive(h,key+'.height_m');
     const area_m2=positive(w*h,key+'.area_m2'),perimeter_m=positive(2*(w+h),key+'.perimeter_m');
     length_m+=L;air_m3+=L*area_m2;
     inertia_m1+=L/area_m2;friction_m2+=perimeter_m*L/(area_m2*area_m2);
     minimum_m=Math.min(minimum_m,area_m2/perimeter_m);
     return {...s,area_m2,perimeter_m};
   });
   for(const v of [length_m,air_m3,inertia_m1,friction_m2,minimum_m])positive(v,'port.integrals');
   return {parts,length_m,air_m3,inertia_m1,friction_m2,minimum_m};
 }
 function termination(e,first,n){
   if(e?.kind==='v29-area'){
     record(e,['kind','factor'],'port.end');
     if(n!==1)fail('SPECIFY_BOTH_ENDS','port.end');
     // Only the calibration length uses the historical equal-area diameter.
     // The area, wetted perimeter, aperture, dispersion guard and gap never do.
     const half=positive(e.factor,'port.end.factor',true)*Math.sqrt(first/pi);
     return {outside_m:half,inside_m:half,kind:e.kind};
   }
   record(e,['kind','outside_m','inside_m'],'port.end');
   if(e.kind!=='specified')fail('END_MODEL','port.end');
   positive(e.outside_m,'port.end.outside_m',true);positive(e.inside_m,'port.end.inside_m',true);
   return {...e};
 }
 // Full-span rear study. Exterior to cavity: rear penetration, ascent,
 // under-lid reach. The two square corners are each counted once. SI only.
 const rearRoute=route=>route==='rear-mid'||route==='rear-offset';
 // Positions are referenced to OUTER planes. The old route has no
 // coordinates and always denotes the two midpoints. Never infer missing
 // values in a rear-offset record from its nominal length.
 function rearPath(m,t,h,anchors){
   const [W,H,D]=m,x=W/2,w=W-2*t;
   const y=anchors===undefined?H/2:positive(anchors.outletY_m,'port.anchors.outletY_m');
   const z=anchors===undefined?D/2:positive(anchors.inletZ_m,'port.anchors.inletZ_m');
   const rear=D-t,top=t+h,end=rear-h,bottom=y+h/2;
   const fixed=anchors===undefined;
   if(!fixed&&(h<.005||h>2))fail('SLOT_HEIGHT','port.sections');
   if(!(w>0&&end-t>z+eps&&z-t>=h))
     fail(fixed?'BAD_REAR_LEGS':'INLET_BOUNDS',fixed?'port.sections':'port.anchors.inletZ_m');
   if(!(y-h/2>top+eps&&bottom+t<H-t-eps))
     fail(fixed?'BAD_REAR_LEGS':'OUTLET_BOUNDS',fixed?'port.sections':'port.anchors.outletY_m');
   const path=[[x,y,D],[x,y,rear-h/2],[x,t+h/2,rear-h/2],[x,t+h/2,z]];
   const block=(y0,z0,y1,z1)=>[t,y0,z0,W-t,y1,z1];
   const boards=[
     {role:'shelf',width_m:w,length_m:end-t-z,box_m:block(top,z,top+t,end-t)},
     {role:'riser',width_m:w,length_m:bottom-top,box_m:block(top,end-t,bottom,end)},
     {role:'sill',width_m:w,length_m:t+h,box_m:block(bottom,end-t,bottom+t,rear)}
   ];
   const blocks=[block(top+t,end-t,bottom+t,rear),block(t,z,top+t,rear)];
   const hull=blocks.reduce((a,b)=>a+w*(b[4]-b[1])*(b[5]-b[2]),0);
   return {path,blocks,boards,hull,length_m:D-z+y-t-h/2};
 }
 // Explicit construction of a new network. Preserve the existing project
 // and all electrical, acoustic and environmental inputs.
 function rearVariant(network,h,position){
   // A candidate can subsequently be edited or rejected. Keep its driver
   // positions, clearances and frequency grid separate from the undo state.
   const input=ops.copy(network);
   const g=input.box.geometry,old=input.ducts[0]?.port;
   if(input.ducts.length!==1||old?.kind!=='rect-duct'||old.route!=='elbow'&&!rearRoute(old.route))
     fail('DUCT_ROUTE','port.route');
   const edit=position!==undefined||old.route==='rear-offset';
   const anchors=position===undefined?old.anchors:ops.copy(position,'port.anchors');
   if(edit)record(anchors,['inletZ_m','outletY_m'],'port.anchors');
   const r=rearPath(g.outer_m,g.wall_m,positive(h,'height_m'),edit?anchors:undefined);
   const port={...old,route:edit?'rear-offset':'rear-mid',face:'back',edge:'top',x_m:null,y_m:null,
     ...(edit?{anchors:{...anchors}}:{}),
     sections:[{width_m:g.outer_m[0]-2*g.wall_m,height_m:h,length_m:r.length_m}]};
   return {...input,ducts:[{...input.ducts[0],port}]}
 }
 // Freestanding duct behind the baffle. The face itself contains only
 // the clear opening. Shared with the single front outlet of BP4.
 function straightBoards(x,y,w,h,t,L,shell){
   const boards=[],B=w+2*t;
   for(const sign of [-1,1]){
       const u=x+sign*w/2,v=y+sign*h/2;
       boards.push({role:sign<0?'top':'bottom',width_m:B,length_m:L-t,box_m:shell(x-B/2,v,x+B/2,v+sign*t)},
         {role:sign<0?'left':'right',width_m:h,length_m:L-t,box_m:shell(u,y-h/2,u+sign*t,y+h/2)});
     }
   return boards
 }
 function straightFront(x,y,t,L,width_m,height_m,factor){
   const {parts:[a]}=integrals([{width_m,height_m,length_m:L}]);
   const end=termination({kind:'v29-area',factor},a.area_m2,1);
   const boards=straightBoards(x,y,width_m,height_m,t,L,
     (u,v,U,V)=>pair([u,v,t],[U,V,L]));
   return {area:a.area_m2,perimeter:a.perimeter_m,boards,
     outside:(width_m+2*t)*(height_m+2*t),correction:end.inside_m+end.outside_m}
 }
 function measure(g,p){
   const edit=p?.route==='rear-offset';
   record(p,['schema','kind','route','face','edge','x_m','y_m','sections','end',
     'wallFriction','dynamicViscosity_Pa_s','closure','keepouts',...(edit?['anchors']:[])],'port');
   if(edit)record(p.anchors,['inletZ_m','outletY_m'],'port.anchors');
   if(p.schema!==schema||p.kind!=='rect-duct')fail('SCHEMA','port');
   const m=g.outer_m,t=positive(g.wall_m,'geometry.wall_m');
   if(!Array.isArray(m)||m.length!==3||m.some(v=>!Number.isFinite(v)||v<=2*t))
     fail('DIMENSIONS','geometry.outer_m');
   const k=p.face,s=p.edge,elbow=p.route==='elbow',mid=rearRoute(p.route),attached=s!==null;
   if(mid&&(k!=='back'||s!=='top'||p.closure!=='open'||p.keepouts?.length!==1||
      g.lining?.length||g.brace_m3||g.ribs_m3))fail('REAR_SCOPE','port');
   if((!elbow&&!mid&&p.route!=='straight')||(elbow&&!attached))fail('DUCT_ROUTE','port.route');
   const [a,b,z]=axes(k),W=m[a],H=m[b],D=m[z];
   if(attached&&axis(s)===z)fail('ADJACENT_WALL_REQUIRED','port.edge');
   if(typeof p.wallFriction!=='boolean')fail('EXPECTED_BOOLEAN','port.wallFriction');
   positive(p.dynamicViscosity_Pa_s,'port.dynamicViscosity_Pa_s');
   if(!['open','plugged'].includes(p.closure))fail('CLOSURE','port.closure');
   if(!Array.isArray(p.keepouts)||!p.keepouts.length||p.keepouts.length>10)fail('CARDINALITY','port.keepouts');
   const I=integrals(p.sections),parts=I.parts,L=I.length_m,first=parts[0],last=parts[parts.length-1];
   const {width_m:w,height_m:h,area_m2:A}=first,Al=last.area_m2;
   if(first.length_m<t)fail('BAFFLE_CROSSING','port.sections.0.length_m');
   if(attached&&parts.length!==1)fail('UNSUPPORTED_STEPPED_WALL','port.sections');
   const end=termination(p.end,A,parts.length);
   const endCorrection_m=positive(end.outside_m+A*end.inside_m/Al,'end.reference',true);
   const effectiveFree_m=positive(A*I.inertia_m1+endCorrection_m,'port.effectiveFree_m');
   let x,y,nx,ny,land=t,clearance,kind='slot',path,blocks,boards=[],hull_m3;
   const wMax=Math.max(...parts.map(u=>u.width_m)),hMax=Math.max(...parts.map(u=>u.height_m));
   if(attached){
     if(p.x_m!==null||p.y_m!==null)fail('CONFLICTING_ANCHOR','port.edge');
     const across=axis(s)===b,slot=across?h:w,span=across?w:h;
     if(Math.abs(span-((across?W:H)-2*t))>eps)fail('SLOT_NOT_FULL_SPAN','port.sections.0');
     if(slot+3*t>= (across?H:W))fail('MOUNT_OUTSIDE','port');
     const f=frame(m,t,k,s,slot,L);
     x=f.mouth.u;y=f.mouth.v;nx=+!across;ny=+across;
     if(mid){
       const r=rearPath(m,t,h,edit?p.anchors:undefined);
       kind=p.route;x=r.path[0][0];y=r.path[0][1];clearance=r.path[3][2]-t;
       path=r.path;blocks=r.blocks;boards=r.boards;hull_m3=r.hull;
     }else if(elbow){
       if(f.up<=eps||f.end-2*t<=eps)fail('BAD_ELBOW_LEGS','port.sections');
       kind='elbow';clearance=f.exit-t;
       path=f.path;blocks=f.blocks();
       boards=[{role:'shelf',width_m:span,length_m:f.end-t,box_m:f.shelf},
         {role:'riser',width_m:span,length_m:f.up,box_m:f.riser}];
       hull_m3=span*(slot+t)*(L-2*t);
     }else{
       kind=across?'floor':'slot';clearance=D-t-L;
       const box=f.box(t,f.top,t,f.W-t,f.H-t,L);
       blocks=[box];path=[f.path[0],point(m,k,x,y,L)];
       boards=[{role:'shelf',width_m:span,length_m:L-t,box_m:f.box(t,f.top,t,f.W-t,f.top+t,L)}];
       hull_m3=span*(slot+t)*(L-t);
     }
   }else{
     x=positive(p.x_m,'port.x_m');y=positive(p.y_m,'port.y_m');
     const B=wMax+2*t,F=hMax+2*t;
     const margins=[x-B/2-t,W-t-x-B/2,y-F/2-t,H-t-y-F/2];
     if(Math.min(...margins)<-eps)fail('MOUNT_OUTSIDE','port');
     nx=+(margins[0]>eps)+ +(margins[1]>eps);ny=+(margins[2]>eps)+ +(margins[3]>eps);
     if(!nx&&!ny)fail('NO_OPEN_EDGE','port');
     clearance=D-t-L;
     path=[point(m,k,x,y),point(m,k,x,y,L)];
     const shell=(x1,y1,x2,y2)=>pair(point(m,k,x1,y1,t),point(m,k,x2,y2,L));
     blocks=[shell(x-B/2,y-F/2,x+B/2,y+F/2)];
     hull_m3=B*F*(L-t);
     // A step is bored in a constant outer solid. Do not invent butt joints.
     if(parts.length===1)boards=straightBoards(x,y,w,h,t,L,shell);
   }
   if(clearance< -eps)fail('INTERSECTS_WALL','port.sections');
   if(Math.abs(clearance)<=eps)clearance=0;
   const P=nx*last.height_m+ny*last.width_m;
   const turnJ=turn(last.width_m,last.height_m,nx,ny),growth=nx*ny*pi/2;
   const landJ=growth?Math.log1p(growth*land/P)/growth:land/P;
   const gap=tube.gap(kind,clearance,P,Al,A,land,turnJ,landJ,nx+ny,effectiveFree_m);
   if(gap.active&&parts.length>1&&(wMax!==last.width_m||hMax!==last.height_m))
     fail('STEPPED_GAP_UNVERIFIED','port.sections');
   const airInside_m3=Math.max(0,I.air_m3-A*t);
   const solid_m3=hull_m3-airInside_m3;
   if(solid_m3< -1e-15)fail('VOLUME_PARTITION','port');
   const portMouth={face:k,x_m:x,y_m:y,width_m:w,height_m:h};
   const worldLength=path.slice(1).reduce((sum,v,i)=>sum+Math.hypot(...v.map((c,j)=>c-path[i][j])),0);
   if(Math.abs(worldLength-L)>eps||!Number.isFinite(hull_m3))fail('PATH_LENGTH','port');
   return {area_m2:A,perimeter_m:first.perimeter_m,displacement_m3:hull_m3,airInside_m3,
     solid_m3:Math.max(0,solid_m3),endCorrection_m,effectiveFree_m,
     effective_m:positive(effectiveFree_m+(gap.extra||0),'port.effective_m'),end,gap,
     mouth:portMouth,inner:{centre_m:path[path.length-1],area_m2:Al,exitNormal:mid?[0,0,-1]:elbow?normal(s).map(x=>-x):normal(k).map(x=>-x)},
     path_m:path,blocks_m:blocks,boards,stock:parts.length===1?'panels':'solid-stepped-bore',...I};
 }

 // Distances to the cut in the panel and to the duct in the cavity
 // are distinct. The outer flange does not extend behind the baffle.
 function separation(g,t,a,b){
     const m=g.outer_m,wall=g.wall_m,[u,v,n]=axes(a.face);
     const rad=Math.max(b.cut_m,b.motor_m)/2;
     let faceGap=Infinity,bodyGap=Infinity;
     if(a.face===t.mouth.face){
       const dx=Math.max(0,Math.abs(a.x_m-t.mouth.x_m)-t.mouth.width_m/2);
       const dy=Math.max(0,Math.abs(a.y_m-t.mouth.y_m)-t.mouth.height_m/2);
       faceGap=Math.hypot(dx,dy)-b.frame_m/2;
     }
     function solid(radius,lo,hi){
       const origin=point(m,a.face,a.x_m,a.y_m,0);
       if(positiveFace(a.face))[lo,hi]=[m[n]-hi,m[n]-lo];
       return {n,origin,radius,lo,hi};
     }
     const solids=[solid(rad,wall,b.depth_m)];
     if(b.vent_m>0){
       if(!b.ventBore_m)fail('MISSING_VENT_BORE','port.keepouts');
       solids.push(solid(b.ventBore_m/2,b.depth_m,b.depth_m+b.vent_m));
     }
     // A restricted mouth assumes the path up to the opposing wall is free.
     // The last block is the ascending leg for an elbow. Do not grow
     // the material volume along with this clearance check.
     const obstacles=t.blocks_m.slice();
     if(t.gap.active){
       const mouth=obstacles[obstacles.length-1].slice();
       for(let j=0;j<3;j++){
         const dir=t.inner.exitNormal[j];
         if(dir)mouth[j+(dir>0?3:0)]+=dir*t.gap.clearance;
       }
       obstacles.push(mouth);
     }
     for(const d of solids)for(const block of obstacles){
       const offset=j=>Math.max(0,block[j]-d.origin[j],d.origin[j]-block[j+3]);
       const axial=Math.max(block[n]-d.hi,d.lo-block[n+3]);
       const lateral=Math.hypot(offset(u),offset(v))-d.radius;
       bodyGap=Math.min(bodyGap,axial>0&&lateral>0?Math.hypot(axial,lateral):Math.max(axial,lateral));
     }
     return {solids,faceGap,bodyGap,minimum_m:Math.min(faceGap,bodyGap)};
 }
 // Mount coordinates appear only once, on the actual network heads.
 // These are bounding solids, not an inference of basket dimensions from Sd.
 function checkMounts(g,p,t,mounts){
   if(mounts.length!==p.keepouts.length)fail('KEEPOUT_COUNT','port.keepouts');
   const m=g.outer_m,wall=g.wall_m,parts=[];
   for(const [i,a] of mounts.entries()){
     if(rearRoute(p.route)&&a.face!=='front')fail('REAR_FRONT_DRIVER','heads.0.mount');
     const key='port.keepouts.'+i;
     const b=p.keepouts[i];
     const keys=['frame_m','cut_m','depth_m','motor_m','vent_m','ventBore_m'];
     record(b,keys,key);
     for(const [j,k] of keys.entries())positive(b[k],key+'.'+k,j>=3);
     const [u,v,n]=axes(a.face),r=b.cut_m/2,R=b.frame_m/2;
     const margin=Math.min(a.x_m,m[u]-a.x_m,a.y_m,m[v]-a.y_m);
     if(R<r||margin+eps<Math.max(R,wall+r)||b.depth_m<wall||b.depth_m+b.vent_m>m[n]-wall+eps)
       fail('BASKET_OUTSIDE',key);
     if(b.vent_m>0&&!b.ventBore_m)fail('MISSING_VENT_BORE',key);
     const {solids,faceGap,bodyGap}=separation(g,t,a,b);
     if(rearRoute(p.route)){
       // Reserve a full slot height at the inner entrance as well.
       const last=t.blocks_m[1].slice();last[2]-=t.mouth.height_m;
       if(separation(g,{...t,blocks_m:[last]},a,b).bodyGap< -eps)
         fail('DUCT_BASKET_COLLISION',key);
     }
     if(faceGap< -eps)fail('MOUTH_OVERLAP',key);
     if(bodyGap< -eps)fail('DUCT_BASKET_COLLISION',key);
     for(const prior of parts)if(prior.face===a.face&&Math.hypot(a.x_m-prior.x,a.y_m-prior.y)<R+prior.R-eps)
       fail('BASKET_OVERLAP',key);
     const rad=Math.max(r,b.motor_m/2);
     if(margin+eps<wall+Math.max(rad,b.vent_m?b.ventBore_m/2:0))fail('MOTOR_OUTSIDE',key);
     for(const d of solids){
       for(const prior of parts)for(const c of prior.solids){
         const dist=(x,l,h)=>Math.max(l-x,x-h,0);
         if(n===c.n){
           if(c.hi>d.lo+eps&&c.lo<d.hi-eps&&Math.hypot(c.origin[u]-a.x_m,c.origin[v]-a.y_m)<c.radius+d.radius-eps)
             fail('BASKET_COLLISION',key);
         }else{
           const j=3-n-c.n,dx=dist(c.origin[n],d.lo,d.hi),dy=dist(d.origin[c.n],c.lo,c.hi);
           if(dx<c.radius-eps&&dy<d.radius-eps&&Math.abs(c.origin[j]-d.origin[j])<
             Math.sqrt(c.radius**2-dx**2)+Math.sqrt(d.radius**2-dy**2)-eps)fail('BASKET_COLLISION',key);
         }
       }
     }
     parts.push({face:a.face,x:a.x_m,y:a.y_m,R,solids});
   }
 }
 return Object.freeze({schema,axes,point,frame,turn,integrals,straightFront,measure,rearVariant,separation,checkMounts});
})(typeof module!=='undefined'&&module.exports?require('./tube.cjs'):TubeSI,
   typeof module!=='undefined'&&module.exports?require('../core/acoustic-ops.cjs'):AcousticOpsSI);
if(typeof module!=='undefined'&&module.exports)module.exports=RectDuctSI;
