// SPDX-License-Identifier: AGPL-3.0-only
// The wall domain is separate from the set of mount targets. The outer
// cover is for visibility. Edge conditions live on the air-side contour.
// Cabinet coordinates and dimensional annotations here are in mm.
const PanelDomain29=(()=>{
 'use strict';
 const {abs,sqrt,max,min,hypot,cos,sin,PI}=Math,eps=1e-6;
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),plus=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]);
 const norm=a=>a.map(x=>x/hypot(...a));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const area=pts=>abs(pts.reduce((s,[x,y],i)=>{const [u,v]=pts[(i+1)%pts.length];return s+x*v-y*u},0))/2;
 // A construction face with no mount target still has a physical span.
 function frame(face,id,name){
   const {n}=face,o=face.pts[0];
   const u=norm(cross(abs(n[1])>.98?[0,0,1]:[0,1,0],n)),v=cross(n,u);
   return {face,id,name,sx:1,sy:1,u,v,n:n.map(x=>-x),
     point:(x,y,z=0)=>plus(plus(plus(o,u,x),v,y),n,-z),
     uv:p=>[dot(sub(p,o),u),dot(sub(p,o),v)]}
 }
 // Retained arc of the true air ellipse. A sloping lid has the same
 // slope as the generator used for volume, clearance and segment planes.
 function lids(q,a){
   const {kind:k,W,H,D}=a,s=q.shape29,t=q.t;
   if(!a.m.pad||a.cells)return [];
   const pad=s.pad/100,offset=1-2*pad,rawD=D/(1-pad);
   const slope=k==='angled'?(1-s.a/100)*H/(rawD*(1-(1-s.a/100)*pad)):0;
   const items=[];
   for(const top of [true,false]){
     const radius=solidTools18().padRadius(s,top?1:0);
     if(!(radius>1e-8))continue;
     const r=radius,theta=Math.asin(min(1,offset/r)),under=[],n=top?norm([0,-1,slope]):[0,1,0];
     const count=Math.ceil(128*(PI+2*theta)/(2*PI));
     for(let j=0;j<=count;j++){
       if(j===count&&offset>=r)break;
       const u=-theta+(PI+2*theta)*j/count,z=rawD*(offset+r*sin(u))/2;
       under.push([t+W*(1+r*cos(u))/2,t+(top?slope*z:H),t+z])
     }
     const pts=under.map(v=>plus(v,n,t));
     const cover=under.map(([x,y,z])=>[(x-t)*q.w/W,(y-t)*q.h/H,(z-t)*q.d/D]);
     const lid=frame({under,n,pts,cover},top?'top':'bottom',top?'Крышка':'Дно');
     // Local U along the X axis (same convention as a top mount).
     lid.u=[1,0,0];lid.v=norm([0,n[2],-n[1]]);
     if(lid.v[2]<0)lid.v=lid.v.map(x=>-x);
     lid.uv=v=>[v[0]-pts[0][0],dot(sub(v,pts[0]),lid.v)];
     lid.point=(x,y,z=0)=>plus(plus(plus(pts[0],lid.u,x),lid.v,y),n,-z);
     items.push(lid)
   }
   return items
 }
 function planes(q,a,m){
   const frames=m.frames.slice(),faces=new Set(frames.map(f=>f.face));
   if(a.cells)for(const [j,face] of m.faces.entries())if(!faces.has(face)){
     const absolute=abs(face.n[1])>1-1e-10?(face.n[1]<0?'top':'bottom'):'';
     const id=absolute&&!m.byId.has(absolute)?absolute:face.panelId;
     frames.push(frame(face,id,face.panelName||'Сегмент '+(j+1)))
   }
   frames.push(...lids(q,a));
   return frames
 }
 function span(q,a,face){
   // A cap covers the end grain of the strips. Its cover and underside
   // both overhang the support line. Do not include that strip of stock.
   if(a.sec&&face.cap!=null){
     const dim=a.sec.plan?q.h:q.w,x=face.cap?dim-q.t:q.t;
     return a.sec.inner.map(([u,v])=>a.sec.plan?[u,x,v]:[x,v,u])
   }
   if(!a.cells&&(a.kind==='semi'||a.kind==='barrel')){
     return face.pts.map(v=>v.map((x,i)=>q.t+x*[a.W/q.w,a.H/q.h,a.D/q.d][i]))
   }
   return face.under
 }
 function clean(pts){
   const p=[];
   for(const v of pts)if(!p.length||hypot(v[0]-p.at(-1)[0],v[1]-p.at(-1)[1])>eps)p.push(v);
   if(p.length>1&&hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<=eps)p.pop();
   return p.filter(([x,y],i)=>{
     const [a,b]=p[(i+p.length-1)%p.length],[c,d]=p[(i+1)%p.length];
     return abs((c-a)*(y-b)-(d-b)*(x-a))>eps*hypot(c-a,d-b)
   })
 }
 // All lengths in the returned polygon and all aperture centres are in
 // one physical, orthonormal basis. The stored slant X/Y values may instead
 // be projected elevations. The diameters are already true lengths.
 function domain(f,points){
   const {sx,sy}=f;
   if(!(sx>0&&sy>0&&points?.length>=3)||
      max(abs(dot(f.u,f.v)),abs(dot(f.u,f.face.n)),abs(dot(f.v,f.face.n)),abs(hypot(...f.u)-1),abs(hypot(...f.v)-1),abs(hypot(...f.face.n)-1))>1e-7||
      points.some(v=>abs(dot(f.face.n,sub(v,points[0])))>eps))return null;
   const pts=clean(points.map(p=>{const [x,y]=f.uv(p);return [x/sx,y/sy]}));
   if(pts.length<3)return null;
   const bounds=[0,1].map(k=>[min(...pts.map(v=>v[k])),max(...pts.map(v=>v[k]))]);
   const [[x0,x1],[y0,y1]]=bounds,width=x1-x0,height=y1-y0;
   if(!(width>eps&&height>eps))return null;
   const polygon=pts.map(([x,y])=>[x-x0,y-y0]);
   const point=(x,y)=>f.point((x+x0)*sx,(y+y0)*sy);
   const local=(x,y)=>[x/sx-x0,y/sy-y0];
   const rectangular=pts.length===4&&polygon.every(([x,y],i)=>{
     const [a,b]=polygon[(i+1)%4];
     return min(abs(x),abs(x-width))<eps&&min(abs(y),abs(y-height))<eps&&
       (abs(x-a)<eps&&abs(abs(y-b)-height)<eps||abs(y-b)<eps&&abs(abs(x-a)-width)<eps)
   })&&abs(area(polygon)-width*height)<eps*(width+height);
   return {width,height,polygon,point,local,area:area(polygon),rectangular}
 }
 // Smallest caliper width of the supported contour. This is a global
 // slenderness diagnostic, not an estimate of the ligament around a hole.
 function minSpan(polygon){
   let span=Infinity;
   for(let k=0;k<polygon.length;k++){
     const [x,y]=polygon[k],[a,b]=polygon[(k+1)%polygon.length];
     const u=b-y,v=x-a;
     let lo=Infinity,hi=-Infinity;
     for(const [X,Y] of polygon){
       const h=X*u+Y*v;lo=min(lo,h);hi=max(hi,h)
     }
     span=min(span,(hi-lo)/hypot(u,v))
   }
   return span
 }
 function describe(q,a,f){
   const face=f.face,props=domain(f,span(q,a,face));
   const panel={id:f.id,name:f.name,face,pts:face.cover||face.pts,holes:[],...props};
   if(!props)return {...panel,reason:'outline'};
   const {holes,local,width,height}=panel;
   panel.span=minSpan(panel.polygon);
   // The 1:15 rule is an applicability warning for homogeneous thin
   // sections, not a stiffness correction. With no spread beyond the
   // thickness the stock cannot be modelled as this type of plate.
   if(panel.span<=q.t)panel.reason='sliver';
   panel.thick=panel.span<15*q.t;
   if(!shape29.mount(q)||q.vent&&!shape29.mount(q,true))panel.reason='mount';
   if(f===shape29.mount(q))for(const d of Drivers29.all(q)){
     const [x,y]=local(d.x,d.y);
     if(!q.contour29&&!(q.cut>0))panel.reason='cutout';
     else holes.push(q.contour29?Frame29.opening(q.contour29,x,y):{x,y,r:q.cut/2,ry:q.cut/2,role:'driver'})
   }
   if(q.vent&&q.ports20?.length&&multi20(q)){
     for(const t of tubes20(q))if(t.portWall26===f.id){
       const [x,y]=local(t.px,t.py);
       holes.push({x,y,r:Bell29.bore(t)/2,ry:Bell29.bore(t,true)/2,role:'port'})
     }
   }else if(q.vent&&f===shape29.mount(q,true)){
     const [x,y]=local(q.px,q.py);
     holes.push(q.slot?{x,y,w:q.sw,h:q.sh,role:'port'}:
       {x,y,r:Bell29.bore(q)/2,ry:Bell29.bore(q,true)/2,role:'port'})
   }
   if(holes.some(h=>{
     const rx=h.r??h.w/2,ry=h.ry??h.h/2;
     return !(rx>0&&ry>0&&h.x>=rx-eps&&h.x<=width-rx+eps&&h.y>=ry-eps&&h.y<=height-ry+eps)
   }))panel.reason='cutout';
   if(q.stiffeners?.length||q.fins18?.length)panel.reason='ribs';
   panel.smooth=!a.cells&&!!(a.m.pad||['semi','barrel'].includes(a.kind));
   return panel
 }
 // The same outline parameters drive the exact visual clip and the
 // traction-free boundary of the plate mesh. No equivalent radius.
 function path(h){return h.outline||(h.r?Frame29.ellipse(2*h.r,2*h.ry):Frame29.rect(h.w,h.h))}
 function opening(h){
   const shape=path(h),loop=[];
   const put=(x,y)=>{
     const [a,b]=Frame29.rotate(x,y,(h.angle||0)*PI/180);
     loop.push([h.x+a,h.y+b])
   };
   if(Frame29.round(shape)){
     for(let j=0;j<96;j++)put(shape.w*cos(j*PI/48)/2,shape.h*sin(j*PI/48)/2)
   }else{
     const r=shape.r||0,x=shape.w/2-r,y=shape.h/2-r;
     for(let k=0;k<4;k++)for(let j=0;j<=(r?24:0);j++){
       const t=(k+j/24)*PI/2;
       put((k===0||k===3?x:-x)+r*cos(t),(k<2?y:-y)+r*sin(t))
     }
   }
   return loop
 }
 // Keep sharp corners. Reduce the hundreds of adaptive samples in a
 // pad template for the FE mesh only. Error bounded by 0.03% of span.
 function outline(panel){
   const p=panel.polygon;
   if(!panel.smooth||p.length<=144)return p;
   const tol=.00030*max(panel.width,panel.height),out=[];
   function reduce(i,j){
     const a=p[i],b=p[j%p.length],x=b[0]-a[0],y=b[1]-a[1],d=x*x+y*y;
     let at=-1,error=tol;
     for(let k=i+1;k<j;k++){
       const u=p[k][0]-a[0],v=p[k][1]-a[1],f=d?max(0,min(1,(x*u+y*v)/d)):0;
       const e=hypot(u-f*x,v-f*y);
       if(e>error){at=k;error=e}
     }
     if(at<0)out.push(a);
     else{reduce(i,at);reduce(at,j)}
   }
   reduce(0,p.length);
   return out
 }
 // Canonical panel axes avoid a diagonal tie in a square of four
 // mesh points changing the answer when a plate is mirrored or flipped.
 // Apply exactly the inverse permutation to the finished map and probe.
 function canonical(f){
   const loops=[f.polygon,...f.holes.map(opening)];
   let choice;
   for(let mode=0;mode<8;mode++){
     const trans=!!(mode&4),dx=mode&1,dy=mode&2;
     const w=trans?f.height:f.width,h=trans?f.width:f.height;
     const position=([x,y])=>{
       if(trans)[x,y]=[y,x];
       return [Math.round((dx?w-x:x)*1e8)/1e11,Math.round((dy?h-y:y)*1e8)/1e11]
     };
     const compare=([x,y],[X,Y])=>x-X||y-Y;
     const orient=loop=>{
       const p=loop.map(position),n=p.length;
       let root=0;
       for(let i=1;i<n;i++)if(compare(p[i],p[root])<0)root=i;
       const inc=compare(p[(root+1)%n],p[(root+n-1)%n])<=0?1:-1;
       return p.map((_,i)=>p[(n+root+i*inc)%n])
     };
     const [outer,...holes]=loops.map(orient);
     holes.sort((a,b)=>compare(a[0],b[0]));
     const key=JSON.stringify([outer,holes]);
     if(!choice||key<choice.key)choice={mode,outer,holes,key}
   }
   const {outer,holes,mode}=choice;
   const outer_m=outline({width:f.width/1000,height:f.height/1000,polygon:outer,smooth:f.smooth});
   return {geometry:{outer_m,holes_m:holes,smooth:f.smooth},mode}
 }
 function restore(r,f,mode){
   if(!mode)return r;
   const {rows:n,cols:m}=r,dx=mode&1,dy=mode&2,t=mode&4;
   const map=new Float64Array(n*m),mask=new Uint8Array(n*m);
   for(let i=0;i<n;i++)for(let j=0;j<m;j++){
     const a=dx?m-1-j:j,b=dy?n-1-i:i;
     const k=t?a*n+b:b*m+a;map[k]=r.map[i*m+j];mask[k]=r.mask[i*m+j]
   }
   const x=dx?(t?f.height:f.width)-r.x:r.x,y=dy?(t?f.width:f.height)-r.y:r.y;
   return {...r,rows:t?m:n,cols:t?n:m,x:t?y:x,y:t?x:y,map,mask}
 }
 const matrices=new Map(),images=new Map();
 let memory=0;
 const MAX_BYTES=24*1024*1024;
 function solve(f,q,at){
   if(f.reason)return;
   if(f.rectangular){
     f.response=wallResponse(f.width,f.height,q.t,q,[],at,f.holes);
     if(!f.response)f.reason='result';
     return
   }
   // Only normalise last-bit projection noise below 1e-8 mm. No model
   // parameters are changed. Matrices do not depend on pressure or damping.
   const {geometry,mode}=canonical(f);geometry.nu=q.nu;
   const material={frequency_Hz:at,thickness_m:q.t/1000,elastic_Pa:q.elastic*1e9,density_kg_m3:q.density,loss:q.eta};
   const name=JSON.stringify(geometry),key=name+JSON.stringify(material);
   try{
     if(images.has(key)){
       const value=images.get(key);images.delete(key);images.set(key,value);
       f.response=restore(value,f,mode);return
     }
     let sys=matrices.get(name);
     if(!sys){
       sys=PlateDKT29.prepare(geometry);
       const size=sys.K.byteLength+sys.M.byteLength+sys.F.byteLength+sys.p.length*512;
       if(size<=MAX_BYTES){
         while(memory+size>MAX_BYTES||matrices.size>=36){
           const id=matrices.keys().next().value;
           memory-=matrices.get(id).bytes;matrices.delete(id)
         }
         sys.bytes=size;memory+=size;matrices.set(name,sys)
       }
     }else{matrices.delete(name);matrices.set(name,sys)}
     const value=PlateDKT29.response(sys,material);
     f.response=restore(value,f,mode);
     if(images.size>=80)images.delete(images.keys().next().value);
     images.set(key,value)
   }catch(e){
     if(!(e instanceof RangeError))throw e;
     f.reason=e.message
   }
 }
 function inspect(q,at,compute=true){
   const a=shape29.calc(q),m=shape29.model(q);
   if(!a||!m)return null;
   const panels=planes(q,a,m).map(f=>describe(q,a,f));
   if(compute)for(const f of panels)solve(f,q,at);
   const mesh=!a.cells&&!!(a.m.pad||!m.faces.length||['barrel','semi'].includes(a.kind));
   return finish({a,m,q,at,panels,mesh})
 }
 function finish(data){
   const mapped=data.panels.filter(f=>f.response);
   return {...data,mapped,scale:max(1e-14,...mapped.map(f=>f.response.peak))}
 }
 return {inspect,finish,solve,frame,domain,path,opening,minSpan}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PanelDomain29;
