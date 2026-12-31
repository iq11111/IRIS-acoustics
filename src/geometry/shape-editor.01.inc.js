const shape29=(()=>{
 const T=solidTools18(),native=new Set(['wedge','front','twin','half','tri','slant']),rect=new Set(['box','cube','square']);
 const horizontal=new Set(['trap','corner','corner5','bevel','prism','regular','hex','oct']);
 const active=q=>!!(q?.shape29&&!q.bp22&&!q.horn&&!q.fold&&!q.activePR25&&!q.ortho27);
 // Geometry probes also run without the desktop measurement helpers.
 const pairedHead=q=>q.isobaric==='parallel'||q.isobaric==='series';
 const cached=new WeakMap(),hints=new WeakMap();
 const pyramids=new Set(['tower','taper','tetra']);
 const planar29=q=>active(q)&&pyramids.has(q.shape29.kind);
 const segmented29=q=>curved(q)||planar29(q);
 function raw(s){
   if(!cached.has(s))cached.set(s,T.shape(s));
   return cached.get(s)
 }
 // Counterclockwise in mathematical coordinates. Discard interior cap vertices.
 function hull(data){
   const order=data.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
   const chain=(vs)=>{
     const out=[];
     for(const c of vs){
       while(out.length>=2){
         const a=out.at(-2),b=out.at(-1);
         if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>1e-7)break;
         out.pop()
       }
       out.push(c)
     }
     return out.slice(0,-1)
   };
   return [...chain(order),...chain(order.reverse())]
 }
 // Offset each edge by the wall thickness along its own unit normal.
 // Vertical profiles use [Z,Y], plans use [X,Z]. End boards cover the strips.
 function section(s,t,H,D,W=s.w){
   const a=s.a/100,plan=horizontal.has(s.kind);
   let pts;
   if(plan){
     const m=raw(s);
     pts=hull(m.v.map(([x,y,z])=>[x*W/m.span[0],z*D/m.span[2]]))
   }else{
     const front=s.kind==='front'?1-a:s.kind==='twin'?(1-a)/2:s.kind==='slant'?a/2:0;
     const back=s.kind==='twin'?(1+a)/2:['front','slant'].includes(s.kind)?1:a;
     pts=[[front*D,0]];
     if(s.kind!=='tri')pts.push([back*D,0]);
     if(s.kind==='half')pts.push([D,H/2]);
     pts.push([D*(s.kind==='slant'?1-a/2:1),H],[0,H])
   }
   const n=pts.length;
   const norm=pts.map(([z,y],i)=>{
     const [Z,Y]=pts[(i+1)%n],m=Math.hypot(Z-z,Y-y);
     return [(Y-y)/m,(z-Z)/m]
   });
   const turns=[];
   const outer=pts.map(([z,y],i)=>{
     const [a,b]=norm[(i+n-1)%n],[c,d]=norm[i],dot=Math.min(1,a*c+b*d);
     turns.push(Math.acos(Math.max(-1,dot))*90/Math.PI);
     return [z+t*(a+c)/(1+dot),y+t*(b+d)/(1+dot)]
   });
   const lo=[0,1].map(k=>Math.min(...outer.map(v=>v[k])));
   for(const v of outer){v[0]-=lo[0];v[1]-=lo[1]}
   const inner=pts.map(([z,y])=>[z-lo[0],y-lo[1]]);
   const wide=Math.max(...outer.map(a=>a[0])),tall=Math.max(...outer.map(a=>a[1]));
   const dist=(q,i)=>Math.hypot(...q[i].map((x,k)=>x-q[(i+1)%n][k]));
   const front=plan?norm.reduce((best,n,i)=>n[1]<norm[best][1]-1e-8?i:best,0):n-1;
   const rear=plan?norm.findIndex(v=>v[1]>.99999999):s.kind==='tri'?0:s.kind==='half'?2:1;
   const strips=norm.map(([x,y],i)=>{
     const name=i===front?'Фасад':i===rear&&s.kind!=='tri'?'Задняя стенка':plan?'Панель '+(i+1):y>.99?'Дно':y<-.99?'Крышка':'Скос';
     return {name,i,L:dist(outer,i),l:dist(inner,i),start:turns[i],end:turns[(i+1)%n]}
   });
   return {inner,outer,depth:plan?tall:wide,height:plan?H+2*t:tall,width:plan?wide:W+2*t,norm,strips,plan,front,rear}
 }
 function calc(q){
   if(!active(q))return null;
   const s=q.shape29,{w,h,d,t}=q;
   const key=[w,h,d,t].join('/');
   if(hints.get(s)?.key===key)return hints.get(s);
   const plan=horizontal.has(s.kind),exact=plan||native.has(s.kind);
   let W=w-2*t,H=h-2*t,D=d-2*t,sec=null,m=raw(s);
   const [w0,h0,d0]=m.span;
   if(!(Math.min(W,H,D)>0))return null;
   if(exact){
     const first=section(s,t,h0,d0,w0);
     if(Math.max(Math.abs(first.width-w),Math.abs(first.height-h),Math.abs(first.depth-d))<1e-7){
       W=w0;H=h0;D=d0;sec=first
     }else if(s.kind==='tri'){
       const k=1-t*((h+d+Math.hypot(h,d))/(h*d));
       if(k<=0)return null;
       H=h*k;D=d*k
     }else if(plan){
       // Recover the cavity from edited outside spans, including the mitres.
       for(let turn=0;turn<14;turn++){
         const a=section(s,t,H,D,W),dx=w-a.width,dz=d-a.depth;
         if(Math.hypot(dx,dz)<1e-7)break;
         const e=.001,b=section(s,t,H,D,W+e),c=section(s,t,H,D+e,W);
         const u=(b.width-a.width)/e,v=(c.width-a.width)/e,r=(b.depth-a.depth)/e,l=(c.depth-a.depth)/e;
         const det=u*l-v*r;
         if(Math.abs(det)<1e-9)return null;
         W+=(l*dx-v*dz)/det;D+=(u*dz-r*dx)/det;
         if(!(Math.min(W,D)>.0001))return null
       }
     }else{
       let lo=0,hi=d;
       for(let i=0;i<42;i++){
         const z=(lo+hi)/2;
         if(section(s,t,H,z,W).depth<d)lo=z;else hi=z
       }
       D=(lo+hi)/2
     }
     sec=sec||section(s,t,H,D,W);
     if(!(Math.hypot(sec.width-w,sec.height-h,sec.depth-d)<.0001))return null
   }
   const L=m.L*W/w0*H/h0*D/d0;
   const out={m,key,L,W,H,D,sec,exact,kind:s.kind,name:T.catalog[s.kind]};
   if(s.cuts29||pyramids.has(s.kind)){
     try{
       const body=clippedAssembly(q,out);
       if(pyramids.has(s.kind)&&Math.abs(body.volume-L)>1e-7*Math.max(1,L))return null;
       out.smooth=L;out.L=body.volume;
       out.cells=body.faces;out.airMesh=body.mesh;
       const low=[Infinity,Infinity,Infinity],high=low.map(()=>-Infinity);
       for(const face of out.cells)for(const v of face.pts)for(let i=0;i<3;i++){
         low[i]=Math.min(low[i],v[i]);high[i]=Math.max(high[i],v[i])
       }
       out.bounds={low,high,span:minus(high,low)}
     }catch{return null}
   }
   hints.set(s,out);return out
 }
 function start(q){
   const a=calc(q);if(!a)return q.shape29;
   const s={...q.shape29,vent:q.vent};
   if(a.kind==='cad'){
     const span=[a.W,a.H,a.D];
     if(span.some((x,i)=>Math.abs(x-a.m.span[i])>1e-6))
       s.cad={...s.cad,v:s.cad.v.map(v=>v.map((x,i)=>x*span[i]/a.m.span[i]))}
   }else{
     const [w,h,d]=a.m.span,k=[a.W/w,a.H/h,a.D/d];
     const differs=(x,y)=>Math.abs(x-y)>1e-7;
     if(s.kind==='sphere'&&(differs(k[0],k[2])||differs(k[0],k[1])))s.kind='ell';
     if(s.kind==='tube'&&differs(k[0],k[2]))s.kind='oval';
     if(s.kind==='regular'&&differs(k[0],k[2]))s.kind='prism';
     if(s.kind==='regular'){s.w*=k[0];s.h=a.H}
     else if(['barrel','frustum','drop','egg','capsule','angled','vaulted','dome','cone'].includes(s.kind)){
       const prior=s.stretch||[1,1,1],v=k.map((x,i)=>x*prior[i]);
       if(v.some(x=>differs(x,1)))s.stretch=v
     }else Object.assign(s,{w:a.W,h:a.H,d:a.D/(1-(s.pad||0)/100)})
   }
   return s
 }
 // True visibility per pixel. Interpolate the depth of every projected
 // triangle instead of relying on its average Z. No internal edge strokes.
 let surface;
 // Texture coordinates come from the solid, so the grain follows camera rotation.
 // These swatches are illustrative. Material constants live in the project.
 const finishes29={
   ply:[[134,88,45],[251,226,181],6],birch:[[157,113,74],[255,243,210],4],
   mdf:[[108,74,45],[219,187,154],2],chip:[[103,73,53],[228,197,143],13],
   dark:[[37,42,52],[85,93,106],1]
 };
 const swatches=new Map();
 function swatch(mat){
   if(swatches.has(mat))return swatches.get(mat);
   const tex=new Int8Array(256*256),strength=finishes29[mat][2];
   let seed=1057;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
   for(let y=0;y<256;y++)for(let x=0;x<256;x++){
     const a=x*Math.PI/128,b=y*Math.PI/128;
     const grain=Math.sin(b*42+Math.sin(a*2)+1.2*Math.sin(b*3))+Math.sin(b*27+Math.sin(a)*2)*.55;
     tex[y*256+x]=strength*(mat==='ply'||mat==='birch'?grain+rand():rand()*2)
   }
   swatches.set(mat,tex);return tex
 }
 function raster(c,coords,faces,wood=false,dark=false,stock='',verts=null){
   const mat=dark?'dark':Object.hasOwn(finishes29,stock)?stock:'ply';
   const [base,high]=finishes29[mat],tex=wood&&verts?swatch(mat):null;
   const uv=tex&&verts.map(([a,b,d])=>[a+d*.8,b+d*.19]);
   const w=c.canvas.width,h=c.canvas.height,m=c.getTransform(),sx=m.a,sy=m.d;
   if(!surface||surface.w!==w||surface.h!==h){
     const cv=document.createElement('canvas');cv.width=w;cv.height=h;
     const g=cv.getContext('2d');
     surface={w,h,g,cv,depth:new Float32Array(w*h),pixel:g.createImageData(w,h)};
   }
   const {g,cv,depth,pixel}=surface,buf=pixel.data;
   depth.fill(-Infinity);buf.fill(0);
   const points=coords.map(([x,y,z])=>[x*sx+m.e,y*sy+m.f,z*sx]);
   for(const [i,j,k] of faces){
    const [x,y,z]=points[i],[X,Y,Z]=points[j],[a,b,d]=points[k];
    const ux=X-x,uy=Y-y,uz=Z-z,vx=a-x,vy=b-y,vz=d-z;
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    if(Math.abs(nz)<1e-10)continue;
    const sign=Math.sign(nz),r=sign/Math.hypot(nx,ny,nz);
    const light=.56+.44*(-.48*nx-.74*ny+.46*nz)*r;
    const rgb=wood?base.map((v,k)=>v+light*(high[k]-v)):[22+light*102,76+light*137,100+light*127];
    const x0=uv&&uv[i][0],y1=uv&&uv[i][1],xu=uv&&uv[j][0]-x0,yu=uv&&uv[j][1]-y1;
    const xv=uv&&uv[k][0]-x0,yv=uv&&uv[k][1]-y1;
    const left=Math.max(0,Math.floor(Math.min(x,X,a))),right=Math.min(w-1,Math.floor(Math.max(x,X,a)));
    const lo=Math.max(0,Math.floor(Math.min(y,Y,b))),hi=Math.min(h-1,Math.floor(Math.max(y,Y,b)));
    const A=vy/nz,B=-vx/nz,C=-uy/nz,D=ux/nz;
    for(let py=lo;py<=hi;py++){
     const y0=py+.5-y;let u=(left+.5-x)*A+y0*B,v=(left+.5-x)*C+y0*D;
     for(let px=left,id=py*w+left;px<=right;px++,id++,u+=A,v+=C){
       if(u< -1e-8||v< -1e-8||u+v>1.00000001)continue;
       const zz=z+u*uz+v*vz;
       if(zz<=depth[id])continue;
       depth[id]=zz;const l=id*4;
       const grain=tex?tex[((Math.floor(y1+yu*u+yv*v)&255)<<8)+(Math.floor(x0+xu*u+xv*v)&255)]:0;
       buf[l]=rgb[0]+grain;buf[l+1]=rgb[1]+grain;buf[l+2]=rgb[2]+grain;buf[l+3]=255;
     }
    }
   }
   g.putImageData(pixel,0,0);
   c.save();c.resetTransform();c.drawImage(cv,0,0);c.restore();
 }
 // One list of real faces feeds material painting, picking, mounting and clearance.
 const minus=T.sub,dot=T.dot,unit=v=>v.map(x=>x/Math.hypot(...v));
 const plus=(u,v,k=1)=>u.map((x,i)=>x+k*v[i]);
 const centre=pts=>[0,1,2].map(i=>pts.reduce((a,v)=>a+v[i],0)/pts.length);
 function model(q){
   const a=calc(q);if(!a)return null;
   if(a.model)return a.model;
   const b=a.sec,{w,h,d,t}=q,faces=[];
   let verts=[],front,back;
   const add=(pts,n,under,side=false)=>{
     const item={pts,n,under,side};
     faces.push(item);return item
   };
   if(a.cells){
     for(const v of a.cells){
       const face=add(v.pts,v.n,v.under);
       face.mountId=v.key;
       if(!v.key){face.panelId=v.panelId;face.panelName=v.panelName}
       verts.push(...face.pts);
       if(v.key==='front')front=face;
       if(v.key==='back')back=face
     }
   }else if(b){
     const {plan,outer,inner}=b,M=plan?h:w;
     const at=plan?((x,[u,v])=>[u,x,v]):((x,[u,v])=>[x,v,u]);
     for(const x of [0,M]){
       const n=x===0?-1:1,pts=outer.map(v=>at(x,v));
       verts.push(...pts);
       const cap=add(pts,plan?[0,n,0]:[n,0,0],outer.map(v=>at(x-n*t,v)),true);
       cap.cap=x===0?0:1
     }
     for(const {i} of b.strips){
       const j=(i+1)%outer.length,[u,v]=b.norm[i],n=plan?[u,0,v]:[0,v,u];
       const poly=(arr,r)=>[at(r,arr[i]),at(M-r,arr[i]),at(M-r,arr[j]),at(r,arr[j])];
       const item=add(poly(outer,t),n,poly(inner,t));
       item.cover=poly(outer,0);item.strip=i;
       if(i===b.front)front=item;
       if(i===b.rear)back=item
     }
   }else{
     const {m}=a;
     verts=m.v.map(v=>v.map((x,i)=>(i===1?m.span[i]-x:x)*[w,h,d][i]/m.span[i]));
     if(m.pad){
       const {pts}=padLayout(q);
       front=add(pts,[0,0,-1],pts.map(([x,y])=>[x,y,t]))
     }else if(['tower','taper','tetra','semi','barrel','cad'].includes(a.kind)){
       const c=centre(verts),groups=new Map();
       for(const tri of m.f){
         const [x,y,z]=tri.map(i=>verts[i]);
         let n=unit(T.cross(minus(y,x),minus(z,x)));
         if(dot(n,minus(x,c))<0)n=n.map(k=>-k);
         if(!Number.isFinite(n[0]))continue;
         const key=n.map(v=>Math.round(v*1e7)).join('/')+'/'+Math.round(dot(n,x)*1e5);
         if(!groups.has(key))groups.set(key,{n,ids:new Set()});
         for(const id of tri)groups.get(key).ids.add(id)
       }
       // CAD is a cavity, not an arbitrary set of boards. Enable mounting
       // only if all triangles form one convex polyhedron. Never take the
       // convex hull of a recessed panel or pretend a curved patch is flat.
       let certified=true;
       if(a.kind==='cad'){
         certified=groups.size>=4&&groups.size<=256;
         if(certified)for(const {n,ids} of groups.values()){
           const h=dot(n,verts[ids.values().next().value]);
           if(verts.some(v=>dot(n,v)>h+1e-5)){certified=false;break}
         }
       }
       if(certified)for(const {n,ids} of groups.values()){
         const U=unit(T.cross(Math.abs(n[1])<.98?[0,1,0]:[1,0,0],n)),V=T.cross(n,U);
         const pts=hull([...ids].map(i=>[dot(U,verts[i]),dot(V,verts[i]),verts[i]])).map(t=>t[2]);
         const item=add(pts,n,pts.map(v=>plus(v,n,-t)));
         if(a.kind==='cad'){
           const inner=pts.map(v=>v.map((x,i)=>t+x*([w,h,d][i]-2*t)/[w,h,d][i]));
           const axis=unit(n.map((x,i)=>x*[w,h,d][i]/([w,h,d][i]-2*t)));
           item.n=axis;item.under=inner;item.cover=pts;
           item.pts=inner.map(v=>plus(v,axis,t))
         }
         if(!front||item.n[2]<front.n[2])front=item;
         if(!back||item.n[2]>back.n[2])back=item
       }
     }
   }
   // Keep the old X/Y elevation coordinates on the original front and
   // rear panels. New placements use true millimetres in a face basis.
   function local(face,id){
     const n=face.n.map(x=>-x),ref=face.pts[0];
     let u,v,origin,sx=1,sy=1;
     const elevation=(id==='front'||id==='back')&&Math.abs(n[2])>1e-7&&Math.abs(n[0]*n[1])<1e-9;
     if(elevation){
       v=unit([0,Math.abs(n[2]),-n[1]*Math.sign(n[2])]);
       u=unit([Math.abs(n[2]),0,-n[0]*Math.sign(n[2])]);
       sx=u[0];sy=v[1];origin=[0,0,dot(n,ref)/n[2]]
     }else{
       if(Math.abs(n[1])>.99999999){u=[1,0,0];v=[0,0,1]}
       else{
         u=unit([n[2],0,-n[0]]);
         if((Math.abs(u[0])>1e-7?u[0]:u[2])<0)u=u.map(x=>-x);
         v=T.cross(n,u);if(v[1]<0)v=v.map(x=>-x)
       }
       const basis=face.cover||face.pts;
       const low=axis=>a.cells&&!planar29(q)?0:Math.min(...basis.map(pt=>dot(pt,axis)));
       origin=plus(plus(n.map(x=>x*dot(n,ref)),u,low(u)),v,low(v))
     }
     const point=(x,y,z=0)=>plus(plus(plus(origin,u,x/sx),v,y/sy),n,z);
     const uv=p=>{const delta=minus(p,origin);return [dot(delta,u)*sx,dot(delta,v)*sy]};
     const poly=face.pts.map(uv),mid=uv(centre(face.pts));
     const bounds=[0,1].map(i=>[Math.max(0,Math.min(...poly.map(r=>r[i]))),Math.min(3000,Math.max(...poly.map(r=>r[i])))]);
     const title={front:'Фасад',back:'Задняя стенка',top:'Крышка',bottom:'Дно',left:'Левая стенка',right:'Правая стенка'};
     return {face,id,name:title[id]||'Грань '+(faces.indexOf(face)+1),u,v,n,sx,sy,point,uv,poly,mid,bounds,elevation}
   }
   const frames=[],byId=new Map();
   if(front===back)back=null;
   for(const [j,face] of faces.entries()){
     const [x,y,z]=face.n;
     if(a.cells&&!face.mountId)continue;
     const id0=face===front?'front':face===back?'back':Math.abs(y)>.99999999?y<0?'top':'bottom':
       Math.abs(x)>.99999999?x<0?'left':'right':Math.abs(z)>.99999999?z<0?'front':'back':'';
     // Narrow triangles around a smooth curve are visual tessellation,
     // not separate load-bearing panels.
     if(!a.cells&&['barrel','semi'].includes(a.kind)){
       if(a.kind==='barrel'&&Math.abs(z)<.999999)continue;
       if(a.kind==='semi'&&face!==front&&Math.abs(y)<.999999)continue
     }
     const id=face.mountId||(id0&&!byId.has(id0)?id0:'face-'+j);
     const frame=local(face,id);frames.push(frame);byId.set(id,frame)
   }
   const shape={faces,verts,frames,byId,front:byId.get('front')||null,back:byId.get('back')||null};
   a.model=shape;return shape
 }
 function mount(q,port=false){
   const s=q.shape29,m=model(q);
   const id=port?s?.portFacet:s?.headFacet||(s?.rear?'back':'front');
   return m?.byId.get(id||'front')||null
 }
 function projection(q,P,eye,port=false,other=false){
   const b=mount(q,port),m=model(q);
   const s=typeof other==='string'?m?.byId.get(other):other?(b===m?.back?m?.front:m?.back):b;
   if(!s)return null;
   const {u,v,n,sx,sy,point}=s,zero=P(0,0,0),vec=a=>minus(P(...a),zero);
   const A=vec(u),B=vec(v),C=vec(n),det=A[0]*B[1]-B[0]*A[1];
   const tv=dot(eye,v),tu=dot(eye,u),tz=-dot(eye,n),co=Math.hypot(tz,tu)||1e-10;
   const origin=P(...point(0,0,0));
   const panel=(x,y,z=0)=>plus(plus(plus(origin,A,x/sx),B,y/sy),C,z);
   const delta=([x,y])=>Math.abs(det)<1e-8?[0,0]:[(x*B[1]-y*B[0])/det,(y*A[0]-x*A[1])/det];
   const inverse=(p,z=0)=>{const [x,y]=delta(minus(p,panel(0,0,z)));return [x*sx,y*sy]};
   const around=(cy,cx=q.x)=>(x,y,z=0)=>panel(cx+(x-cx)*sx,cy+(y-cy)*sy,z);
   return {id:s.id,A,B,C,ca:tz/co,sa:tu/co,ce:co,se:-tv,cos:tz,panel,delta,inverse,around,face:s.face}
 }
 function pointIn(poly,[x,y]){
   let yes=false;
   for(let i=0;i<poly.length;i++){
     const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length];
     if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))yes=!yes
   }
   return yes
 }
 function projected(q,P,eye,port=false){
   const m=model(q);
   if(!m)return [];
   return m.frames.filter(f=>-dot(f.n,eye)>.025).map(f=>{
     const v=projection(q,P,eye,port,f.id);
     return {id:f.id,name:f.name,poly:(f.face.cover||f.face.pts).map(p=>P(...p)),uv:v.inverse}
   })
 }
 function identify(q,P,eye,pt,port){
   for(const f of projected(q,P,eye,port))if(pointIn(f.poly,pt))return {...f,at:f.uv(pt)};
   if(!curved(q))return null;
   // Pick the visible triangle of the actual shell. A curved patch requests
   // a real cut, never a floating piston tangent to the mesh.
   const a=calc(q),m=model(q),c=[q.w/2,q.h/2,q.d/2];
   let best=-Infinity,hit=null;
   const candidate=(pts,normal)=>{
     const poly=pts.map(pt=>P(...pt));if(!pointIn(poly,pt))return;
     const middle=centre(pts),dep=dot(middle,eye);
     if(dep<=best)return;
     let n=normal||unit(T.cross(minus(pts[1],pts[0]),minus(pts[2],pts[0])));
     if(!normal&&dot(n,minus(middle,c))<0)n=n.map(x=>-x);
     if(dot(n,eye)<=0)return;
     const ids=Object.keys(panelAxes29).filter(k=>k!=='front'&&dot(panelAxes29[k],eye)>.025);
     const id=ids.sort((l,r)=>dot(panelAxes29[r],n)-dot(panelAxes29[l],n))[0];
     if(id&&dot(panelAxes29[id],n)>.07){
       best=dep;hit={id,at:null,name:panelNames29[id]+' · площадка'}
     }
   };
   if(a.cells||['barrel','semi'].includes(a.kind)){
     for(const f of m.faces)candidate(f.pts,f.n)
   }else{
     const screen=m.verts.map(p=>P(...p));
     for(const [i,j,k] of a.m.f)if(pointIn([screen[i],screen[j],screen[k]],pt))candidate([m.verts[i],m.verts[j],m.verts[k]])
   }
   return hit
 }
 function outline(q,P){
   const m=model(q);
   return m?hull(m.verts.map(v=>P(...v))):[]
 }
 // A shape stores the active tube's wall in portFacet. Additional
 // tubes retain stable ids and their own wall in ports20, in project mm.
 function tubeOn(q,t){
   const shape29={...q.shape29},a=calc(q);
   if(t.portWall26==='front')delete shape29.portFacet;
   else shape29.portFacet=t.portWall26;
   if(a){hints.set(shape29,a);cached.set(shape29,a.m)}
   return {...q,...t,shape29,portWall26:'front',ports20:null}
 }
 function tubeScope(q){
   if(!['wedge','front','twin','trap'].includes(q.shape29.kind)||!calc(q)?.sec)
     return 'Несколько труб доступны на трёх клиньях и трапеции в плане. / Multiple tubes require a wedge or plan trapezoid.';
   if(q.slot||q.bend||q.stiffeners?.length||q.foam20||q.contour29||q.isobaric&&q.isobaric!=='single'||Dock26.active(q))
     return 'Для нескольких труб на профиле нужны круглые динамики, без рёбер, облицовки и изобарика. / Use round drivers without braces, lining or isobaric coupling.';
   return ''
 }
 function tubeIssue(q,list){
   const why=tubeScope(q);if(why)return why;
   if(list.length>2)return 'До двух труб на этом профиле. / Two tubes maximum on this profile.';
   const done=[];
   for(const t of list){
     const label='№'+t.tubeId28+' · ',single=tubeOn(q,t),f=mount(single,true);
     if(!f||!Object.hasOwn(Dock26.names,t.portWall26))return label+'Грань недоступна. / Face unavailable.';
     if(Tube29.oval(t))return label+'На профиле поддержаны несколько круглых труб. / Use round tubes.';
     if(![t.px,t.py,t.pd,t.pl].every(Number.isFinite)||t.pd<10||t.pd>600||t.pl<q.t||t.pl>5000)
       return label+'Проверьте размеры трубы. / Check tube dimensions.';
     const problem=Bell29.problem(t,q.t);if(problem)return label+problem;
     const u=Bell29.width(t),a=f.point(t.px,t.py),b=f.point(t.px,t.py,t.pl);
     const reason={};
     if(!portFits(single,{u,v:u},reason)){
       if(reason.wall||reason.driver)return label+portMessage(reason,false)+' / '+portMessage(reason,true);
       return label+(separation(single,{u,v:u})<-.0001?
         'Габарит трубы у динамика. Сместите центр. / Check driver clearance.':
         'Проверьте край панели и зазор у стенки. / Check panel edges and wall clearance.')
     }
     const r=Math.max(Bell29.rim(t),u/2);
     for(const other of done)if(distanceAxes(a,b,other.a,other.b)<=r+other.r+1e-7)
       return label+'Перекрытие габаритов с трубой №'+other.id+'. / Tube envelopes overlap.';
     done.push({a,b,r,id:t.tubeId28})
   }
   return ''
 }
 function surfaceMode(q){
   const m=model(q);
   if(!m?.front)return T.padKinds.has(q.shape29?.kind)?'Включите «Монтажная площадка» в редакторе формы.':'Для этой формы нужна отдельная плоская площадка в САПР.';
   if(q.ports20?.length&&multi20(q))return tubeScope(q)||(!mount(q)?'Выберите грань динамика.':'');
   if(!mount(q)||q.vent&&!mount(q,true))return 'Монтажная грань недоступна. Выберите другую стенку.';
   if(q.vent&&q.slot&&q.shape29.portFacet&&q.shape29.portFacet!=='front')return 'Для щели оставьте фасад или выберите трубу.';
   if(q.shape29.pad&&q.vent&&q.slot)return 'Для площадки выберите прямую круглую трубу.';
   if(q.vent&&(q.bend||Dock26.active(q)))return 'Для этого корпуса нужен прямой порт на фасаде.';
   if(q.vent&&q.slot&&(q.floor||q.side22)&&Math.abs(m.front.n[1])>.0001)return 'Для наклонного фасада выберите свободную щель или трубу.';
   return ''
 }
 // Evaluate support functions of circles in the true mounting plane. Because
 // every material plane is linear, testing both ends also covers the frustum.
 // Coordinates for the insert are taken at its inner face. The cabinet
 // thickness lies outside the retained air volume, just as on the straight box.
 // Use the generating curve for the insertion template, independent of the
 // triangulation used for the wave solver. y runs up from the base.
 function padContour(s,W,H,t){
   const h=1-2*s.pad/100,k=s.kind;
   const shift=k==='drop'?s.a/100:k==='egg'?.32:0;
   const at=k==='cone'||k==='frustum'||k==='dome'?0:
     k==='vaulted'?1-s.w/(2*s.h):.5-shift/(1+Math.sqrt(1+8*shift*shift));
   const width=y=>{
     const r=T.padRadius(s,y);
     return W/2*Math.sqrt(Math.max(0,r*r-h*h))
   };
   const end=e=>{
     if(T.padRadius(s,e)>=h)return e;
     let l=e,r=at;
     for(let i=0;i<55;i++){
       const m=(l+r)/2;
       if(T.padRadius(s,m)>h)r=m;else l=m
     }
     return r
   };
   const lo=end(0),hi=end(1),marks=[lo,hi,at];
   if(k==='capsule')marks.push(s.w/(2*s.h),1-s.w/(2*s.h));
   const ys=[...new Set(marks)].sort((a,b)=>a-b);
   const half=[];
   // Subdivide until the transverse error at the midpoint is below 0.02 mm.
   function piece(a,b,u,v,level){
     const y=(a+b)/2,x=width(y),dy=(b-a)*H;
     const error=Math.abs(x-(u+v)/2)*dy/Math.hypot(dy,v-u);
     if(level<20&&error>.02){
       piece(a,y,u,x,level+1);piece(y,b,x,v,level+1)
     }else half.push([u,a])
   }
   const edge=y=>y>0&&y<1?0:width(y);
   const rad=y=>y===lo||y===hi?edge(y):width(y);
   for(let i=1;i<ys.length;i++)piece(ys[i-1],ys[i],rad(ys[i-1]),rad(ys[i]),0);
   half.push([rad(hi),hi]);
   const point=([x,y])=>[t+W/2+x,t+H*(1-y),0];
   return half.map(point).concat(half.reverse().filter(v=>v[0]>0).map(([x,y])=>point([-x,y])))
 }
 function padLayout(q){
   const a=calc(q),m=a?.m;
   if(!m?.pad)return null;
   if(a.insert)return a.insert;
   const {W,H,D}=a,{t}=q;
   const pts=a.cells?a.cells.find(f=>f.key==='front').under.map(([x,y])=>[x,y,0]):padContour(q.shape29,W,H,t);
   const bounds=[0,1].map(i=>[Math.min(...pts.map(v=>v[i])),Math.max(...pts.map(v=>v[i]))]);
   const [[x0,x1],[y0,y1]]=bounds;
   const edges=pts.map(([x,y],i)=>{
     const [a,b]=pts[(i+1)%pts.length],dx=a-x,dy=b-y;
     return {x,y,dx,dy,len:dx*dx+dy*dy}
   });
   return a.insert={pts,edges,W,H,D,x0,x1,y0,y1,width:x1-x0,height:y1-y0}
 }
 function padHoles(q,all=false){
   const s=q.shape29,head=s.headFacet||(s.rear?'back':'front'),wall=s.portFacet||'front';
   const holes=[{id:head,x:q.x,y:q.y,d:q.cut,rim:q.diam,part:'Динамик',...(q.contour29?{shape:q.contour29,flush:q.mount==='flush'?q.flange:0}:{})}];
   Drivers29.extra(q).forEach(({x,y},j)=>holes.push({...holes[0],x,y,part:'Динамик '+(j+2)}));
   if(q.vent)holes.push({id:wall,x:q.px,y:q.py,d:Bell29.bore(q),dy:Bell29.bore(q,true),rim:Bell29.rim(q)*2,rimY:Bell29.rim(q,true)*2,part:'Порт'});
   if(!all)return holes.filter(h=>h.id==='front');
   for(const hole of holes){
     hole.at=hole.id==='front'&&!planar29(q)?[hole.x,hole.y,0]:model(q).byId.get(hole.id).point(hole.x,hole.y)
   }
   return holes
 }
 function holeSVG29(x,y,dx,dy=dx,attrs=''){
   const elem=dx===dy?'<circle r="'+dx/2+'"':'<ellipse rx="'+dx/2+'" ry="'+dy/2+'"';
   return elem+' cx="'+x+'" cy="'+y+'" '+attrs+'/>'
 }
 function mountingLabel29(c,display=segDim){
   const label={ellipse:'Овал',circle:'Круг',rect:'Прямоугольник',square:'Квадрат'}[c.cut.kind];
   return label+' '+Frame29.sizes(c.cut,display)+' · '+display(c.angle)+'°'
 }
 function punched29(g,x,y,k,pen,turn=false,fill='#fff'){
   const c=turn?{...g.shape,angle:g.shape.angle+90}:g.shape;
   return Frame29.marks(c,x,y,k,pen,{fill,frame:true,rebate:g.flush})
 }
 function holeDim29(g){
   if(g.shape)return mountingLabel29(g.shape);
   return g.dy!=null&&g.dy!==g.d?segDim(g.d)+' × '+segDim(g.dy):'Ø '+segDim(g.d)
 }
 function padTemplate(q){
   const b=padLayout(q);
   if(!b||fit({...q}))throw Error('Проверьте посадку на площадке.');
   const num=x=>+x.toFixed(4),w=num(b.width+20),h=num(b.height+32);
   const X=x=>num(10+x-b.x0),Y=y=>num(10+y-b.y0);
   const contour=b.pts.map(([x,y])=>X(x)+','+Y(y)).join(' ');
   let body='<polygon points="'+contour+'"/>';
   for(const g of padHoles(q)){
     const x=X(g.x),y=Y(g.y);
     if(g.shape){body+=punched29(g,x,y,1,.2);continue}
     if(g.d>0)body+=holeSVG29(x,y,num(g.d),num(g.dy??g.d));
     body+=holeSVG29(x,y,num(g.rim),num(g.rimY??g.rim),'stroke="#828282" stroke-dasharray="3 2"')+
       '<path d="M'+(x-3)+' '+y+'h6M'+x+' '+(y-3)+'v6"/>'
   }
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'mm" height="'+h+'mm" viewBox="0 0 '+w+' '+h+'">'+
     '<title>IRIS Wavecraft · Площадка · вид снаружи · 1:1</title>'+
     '<g fill="none" stroke="#111" stroke-width=".2">'+body+'<path d="M10 '+(h-10)+'h50m-50 -2v4m50 -4v4"/></g>'+
     '<text x="10" y="'+(h-4)+'" font-size="3.5">50 мм · t = '+num(q.t)+' мм</text></svg>'
 }
 function insidePad(b,x,y,r,ry=r){
   if(x-r<b.x0||x+r>b.x1||y-ry<b.y0||y+ry>b.y1)return false;
   let inside=false;
   for(const e of b.edges){
     const u=x-e.x,v=y-e.y;
     if((v<0)!==(v<e.dy)&&u<e.dx*v/e.dy)inside=!inside;
     const k=r/ry,d=e.dx**2+(k*e.dy)**2;
     const a=d?Math.min(1,Math.max(0,(u*e.dx+v*e.dy*k*k)/d)):0;
     if((u-e.dx*a)**2+((v-e.dy*a)*k)**2<r*r)return false
   }
   return inside
 }
 function shapedPad29(b,x,y,s,angle,extra=1){
   const [w,h]=Frame29.ext(s,angle);
   if(x-w-extra<b.x0||x+w+extra>b.x1||y-h-extra<b.y0||y+h+extra>b.y1)return false;
   let inside=false;
   // Works with a non-convex edge as well. Prove a separating line
   // against the finite segment in its own axes if the easy test fails.
   for(const e of b.edges){
     const u=x-e.x,v=y-e.y;
     if((v<0)!==(v<e.dy)&&u<e.dx*v/e.dy)inside=!inside;
     const d=Math.hypot(e.dx,e.dy);
     if(!d)continue;
     const ct=e.dx/d,st=e.dy/d,off=st*u-ct*v;
     if(Math.abs(off)>=Frame29.bearing(s,angle,st,-ct)+extra)continue;
     if(Math.abs(u-e.dx/2)>w+extra+Math.abs(e.dx/2)||Math.abs(v-e.dy/2)>h+extra+Math.abs(e.dy/2))continue;
     if(Frame29.gap(s,angle-Math.atan2(st,ct)*180/Math.PI,d/2-u*ct-v*st,off,Frame29.rect(d,0))<extra-1e-7)return false
   }
   return inside
 }
 function padFits(q,x,y,rings){
   const b=padLayout(q),s=q.shape29,{t}=q;
   const p=s.pad/100,rx=b.W/2;
   // Check the whole rim against the polygon, with 1 mm of edge allowance.
   if(rings[0][5]?!shapedPad29(b,x,y,rings[0][5],rings[0][6]):!insidePad(b,x,y,rings[0][1]+1,(rings[0][3]??rings[0][1])+1))return false;
   for(const [z,r,inside,ry,square,outline,angle=0,ox=0,oy=0] of rings){
     const half=ry??r;
     if(z<=t&&Math.abs(ox)+r<=rings[0][1]&&Math.abs(oy)+half<=(rings[0][3]??rings[0][1]))continue;
     const u=p+(1-p)*Math.max(0,z-t)/b.D;
     if(u>=1||y-half<t||y+half>t+b.H)return false;
     const limit=s.kind==='angled'?(1-(1-s.a/100)*u)/(1-(1-s.a/100)*p):1;
     const z2=(2*u-1)**2;
     // Bound each horizontal strip of the motor (or pipe) by a rectangle.
     // The generating curves have at most one maximum, hence the smaller
     // radius at the strip endpoints is conservative over the entire strip.
     const sample=v=>{
       const Y=1-(y-t+v*half)/b.H;
       return Y<0||Y>limit?-1:T.padRadius(s,Y)
     };
     const steps=square?1:48;
     let prev=sample(-1);
     for(let i=1;i<=steps;i++){
       const v=2*i/steps-1,next=sample(v),R=Math.min(prev,next);
       if(R<0)return false;
       const near=Math.max(0,-v,v-2/steps);
       const extent=outline?Frame29.span(outline,angle,(v-2/steps)*half,v*half):null;
       const dx=extent?Math.max(...extent.map(u=>Math.abs(x+u-q.w/2))):
         Math.abs(x-q.w/2)+(square||outline?r:r*Math.sqrt(1-near*near));
       if((dx/rx)**2+z2>R*R+1e-10)return false;
       prev=next
     }
   }
   return true
 }
 function fits(q,s,x,y,rings,issue){
   if(q.shape29?.pad&&!q.shape29.cuts29&&s?.id==='front')return padFits(q,x,y,rings);
   if(!s)return false;
   let valid=true;
   for(const [z,r,inside,ry,square,outline,angle=0,ox=0,oy=0] of rings){
     const pos=s.point(x+ox*s.sx,y+oy*s.sy,z);
     for(const face of model(q).faces){
       if(face===s.face)continue;
       const n=face.n,du=dot(n,s.u),dv=dot(n,s.v);
       const radius=outline?Frame29.bearing(outline,angle,du,dv):
         square?Math.abs(du)*r+Math.abs(dv)*ry:Math.hypot(du*r,dv*(ry??r));
       const gap=dot(n,minus(face.pts[0],pos))-radius;
       if(gap<(inside?q.t:0)-.0001){
         if(!issue)return false;
         valid=false;
         // Report the tightest plane, including the thickness behind the visible rim.
         if(!issue.short||issue.short<(inside?q.t:0)-gap){
           const f=model(q).frames.find(v=>v.face===face);
           issue.wall=f?.id;issue.name=f?.name;issue.short=(inside?q.t:0)-gap
         }
       }
     }
   }
   return valid
 }
 function shapeRanges29(q){
   const c=q.contour29;
   if(!c){const r=Math.max(q.diam/2,q.t+(q.cut||q.diam*.9)/2);return [r,r]}
   const [l,u,r,b]=Frame29.margins(q);
   return [Math.max(l,r),Math.max(u,b)]
 }
 function driverFits(q,g=q){
   const m=RISSceneSolids.mounting(q),mag=Math.max(q.t,q.depth-m.dims.e),sq=!!m.dims.square;
   const rim=q.mount==='rear'||q.mount==='flush';
   if(q.contour29){
     const {frame,cut,angle,bolts}=q.contour29;
     const ring=(outline,z,inside=true)=>{
       const [u,v]=Frame29.ext(outline,angle);
       return [z,u,inside,v,false,outline,angle]
     };
     const edge=m.base+Math.max(0,Math.min(m.G-m.dims.e,m.dims.rim||0));
     const rings=[ring(frame,0,rim),...(rim?[ring(frame,m.front),ring(frame,m.base)]:[]),
       ring(cut,0),ring(cut,q.t),ring(cut,Math.max(q.t,edge)),
       [mag,m.m,true,m.m],[q.depth+Math.max(1,q.ventMin||0),m.m,true,m.m]];
     // Include drilling cylinders at both plane boundaries. The contour
     // alone cannot establish clearance from an interior mitre.
     if(!q.shape29?.pad||q.shape29.cuts29||mount(q)?.id!=='front')
       for(const [x,y] of Frame29.bolts(q.contour29,true))
         for(const z of [0,q.t])rings.push([z,bolts.dia/2,true,bolts.dia/2,false,null,0,x,y]);
     return fits(q,mount(q),g.x,g.y,rings)
   }
   return fits(q,mount(q),g.x,g.y,[[0,m.r,rim],...(rim?[[m.front,m.r,true],[m.base,m.r,true]]:[]),[0,m.cut,true],[q.t,m.cut,true],
     [mag,m.m,true,m.m,sq],[q.depth+Math.max(1,q.ventMin||0),m.m,true,m.m,sq]])
 }
 // Exact closest distance between finite axes, including parallel and
 // endpoint cases. A conservative envelope protects both housing and magnet.
 function distanceAxes(a,b,c,d){
   const u=minus(b,a),v=minus(d,c),r=minus(a,c);
   const U=dot(u,u),V=dot(v,v),uv=dot(u,v),ur=dot(u,r),vr=dot(v,r);
   const det=U*V-uv*uv,bound=k=>Math.min(1,Math.max(0,k));
   let x=det>1e-10?bound((uv*vr-V*ur)/det):0;
   const y=V>0?bound((uv*x+vr)/V):0;
   x=U>0?bound((uv*y-ur)/U):0;
   return Math.hypot(...minus(plus(a,u,x),plus(c,v,y)))
 }
 // For perpendicular axes the closest point on each tube-axis interval
 // to a finite driver cylinder has constant axial coordinate h and the
 // smallest radial coordinate attained by clamping x to that interval.
 // Subtracting the tube radius bounds clearance from below (rounded ends
 // overbound the flat ones). Keep the same collars as body28, not the
 // outer flange radius over the full length. All lengths in mm.
 function crossClearance(q,a,b,start,inlet,d){
   const delta=minus(start,inlet),x=dot(delta,b.n),h=-dot(delta,a.n);
   const offset=dot(delta,T.cross(a.n,b.n));
   const ro=Bell29.outside(q),ri=Bell29.inside(q),land=ro?Math.max(q.t,ro):0;
   const radius=q.pd/2+3,neck=q.depth-d.dims.e;
   const body=[[0,0,Bell29.rim(q)],[0,land,radius+ro],[land,q.pl-ri,radius],[q.pl-ri,q.pl,radius+ri]];
   const parts=[[d.front,d.base,d.r,'flange'],[d.base,neck,Math.max(d.r,d.cut,d.m),'basket'],
     [neck,q.depth,d.m,'motor']];
   if(q.ventMin>0)parts.push([q.depth,q.depth+q.ventMin,(q.ventDia||0)/2,'vent']);
   let gap=Infinity,part='';
   for(const [u,v,r] of body){
     const radial=Math.hypot(offset,Math.max(u-x,0,x-v));
     for(const [i,j,R,key] of parts){
       const g=Math.hypot(Math.max(0,radial-R),Math.max(i-h,0,h-j))-r;
       if(g<gap){gap=g;part=key}
     }
   }
   return {gap,part}
 }
 // Slot centre is the air opening. The material envelope is offset by half
 // one board when a wall belongs to the cabinet. Coordinates in mm.
 function envelope17(q){
   return [q.px+(q.slot&&q.side22?(q.side22==='left'?1:-1)*q.t/2:0),
           q.py-(q.slot&&q.floor?q.t/2:0)]
 }
 // Test perpendicular cylindrical driver envelopes against a finite box.
 // Coordinates are relative to the outside mounting plane of the driver.
 // A positive answer is a separating distance. Negative means that the
 // conservative envelope is occupied, not a measured basket intersection.
 function slotGap17(q,f,delta,axis,r,y,d,probe=null){
   const frame=[f.u,f.v,f.n],half=[r,y,q.pl/2];
   const i=frame.findIndex(v=>Math.abs(dot(axis,v))>1-1e-12);
   if(i<0)return null;
   const center=plus(delta,f.n,q.pl/2);
   const h=dot(center,axis);
   const radial=Math.hypot(...frame.map((v,j)=>j===i?0:Math.max(0,Math.abs(dot(center,v))-half[j])));
   const gap=([lo,hi,R])=>Math.max(lo-h-half[i],h-half[i]-hi,radial-R);
   if(probe)return gap(probe);
   const neck=q.depth-d.dims.e;
   const parts=[[d.front,d.base,d.r],[d.base,neck,Math.max(d.r,d.cut,d.m)],[neck,q.depth,d.m]];
   if(q.ventMin>0)parts.push([q.depth,q.depth+q.ventMin,(q.ventDia||0)/2]);
   return Math.min(...parts.map(gap))
 }
 function slotMode17(q,k,en){
   if(!active(q)||k==='tube')return '';
   const name=calc(q)?.name||q.shape29.kind;
   if(k==='elbow')return en?'An L-port needs a rectangular box. This profile has no verified turn.':
       name+' · Г-порт рассчитан только для прямоугольного корпуса. Поворот на этом профиле не проверен.';
   const f=mount(q,true);
   if(!f||q.shape29.pad)return en?'No slot model for this mounting pad. Keep the tube.':
       name+' · для монтажной площадки предусмотрена труба. Щель не поддерживается.';
   if(f.id!=='front')return en?'Slots need the front panel. Move the tube to Front first. Left/right refer to edges of the front panel.':
       name+' · '+f.name+'. Для щели перенесите трубу на фасад. «Слева» и «Справа» — края фасада.';
   if(k!=='slot'&&!shared17(q))return en?'Shared walls require a square corner and parallel sides. Try a free front slot.':
       name+' · нет проверенного прямого стыка с общими стенками. Выберите свободную щель на фасаде.';
   return ''
 }
 function shared17(q){
   const a=calc(q);
   // These extrusions have parallel sides and a square front-to-floor joint.
   return !!a?.sec&&!a.sec.plan&&['wedge','half','tri'].includes(a.kind)
 }
 function wallFailure17(q,id,en){
   const m=model(q),f=m?.byId.get(id);
   if(!f||q.slot||curved(q)||multi20(q))return '';
   // Even the outer supporting plane is an upper bound, independent of
   // the sampled landing point. Do not claim the locator found a maximum.
   const max=Math.max(...m.verts.map(v=>dot(f.n,minus(v,f.face.pts[0]))))-q.t;
   const title=en?({front:'Front',back:'Rear',top:'Top',bottom:'Bottom',left:'Left',right:'Right'}[id]||'Panel'):f.name;
   if(q.pl>max+1e-6)return title+' · L '+q.pl+(en?' mm exceeds the depth bound of ':' мм больше предельной глубины ')+
      (Math.ceil(max*100)/100).toFixed(2).replace('.',en?'.':',')+(en?' mm. Shorten the tube first.':' мм. Сначала укоротите трубу.');
   return title+(en?' · No clear landing found for the tube and rim. Check length, slope and drivers.':
      ' · не найдена свободная посадка трубы с фланцем. Проверьте длину, скос и динамики.')
 }
 function separation(q,geometry=null,issue){
   if(q.ports20?.length&&multi20(q))return Math.min(...tubes20(q).map(t=>separation(tubeOn(q,t),{u:Bell29.width(t),v:Bell29.width(t,true)})));
   if(!q.vent)return Infinity;
   const a=mount(q),b=mount(q,true);
   if(!a||!b)return -Infinity;
   const {u,v}=geometry||port(q),r=u/2,y=v/2,[px,py]=envelope17(q);
   const mouth=q.slot?Math.hypot(r,y):Math.max(r,y,Math.max(Bell29.rim(q),Bell29.rim(q,true)));
   let min=Infinity,index=0;
   for(const g of Drivers29.all(q)){
     index++;
     if(a===b){
       if(q.contour29){
         const c=q.contour29,out=q.slot?Frame29.rect(u,v):Frame29.ellipse(Math.max(Bell29.rim(q)*2,u),Math.max(Bell29.rim(q,true)*2,v));
         min=Math.min(min,Frame29.gap(c.frame,c.angle,(px-g.x)/a.sx,(py-g.y)/a.sy,out));
         continue
       }
       const dx=Math.abs(g.x-px)/a.sx,dy=Math.abs(g.y-py)/a.sy;
       const gap=q.slot?Math.hypot(Math.max(0,dx-r),Math.max(0,dy-y)):Tube29.distance(dx,dy,Math.max(Bell29.rim(q),r),Math.max(Bell29.rim(q,true),y));
       min=Math.min(min,gap-q.diam/2);
       continue
     }
     const start=a.point(g.x,g.y),end=a.point(g.x,g.y,q.depth);
     const inlet=b.point(px,py),outlet=b.point(px,py,q.pl);
     const driver=RISSceneSolids.mounting(q),mag=driver.m*(driver.dims.square?Math.SQRT2:1);
     if(q.slot&&!q.bend&&!q.contour29&&!driver.paired&&!driver.dims.square&&driver.G>=driver.dims.e&&
        driver.dims.e>0&&driver.base>=0&&q.depth>0){
       const gap=slotGap17(q,b,minus(inlet,start),a.n,r,y,driver);
       if(gap!==null){min=Math.min(min,gap);continue}
     }
     if(!q.slot&&!q.bend&&!q.contour29&&!driver.paired&&!driver.dims.square&&!Tube29.oval(q)&&
        ['wedge','front','twin','trap'].includes(q.shape29.kind)&&Math.abs(dot(a.n,b.n))<1e-12&&
        driver.G>=driver.dims.e&&driver.dims.e>0&&q.depth>0&&driver.base>=0){
       const c=crossClearance(q,a,b,start,inlet,driver);
       if(c.gap<-.0001&&c.gap<min&&issue){issue.driver=index;issue.part=c.part}
       min=Math.min(min,c.gap)
     }else min=Math.min(min,distanceAxes(start,end,inlet,outlet)-Math.max(mag,q.contour29?Frame29.outerRadius(q.contour29.frame):q.diam/2)-mouth)
   }
   return min
 }
 function portMessage(reason,en){
   if(reason.wall){
     const title=en?({bottom:'Bottom',top:'Top',left:'Left',right:'Right',front:'Front',back:'Rear'})[reason.wall]||'Panel':reason.name;
     const x=(Math.ceil(reason.short*100-1e-9)/100).toFixed(2);
     return title+(en?' · needs '+x+' mm more':' · не хватает '+x.replace('.',',')+' мм')
   }
   if(reason.driver){
     const parts=en?{motor:'magnet',basket:'basket',flange:'flange',vent:'vent gap'}:
       {motor:'магнит',basket:'корзина',flange:'фланец',vent:'зазор вентиляции'};
     return (en?'Driver ':'Динамик №')+reason.driver+' · '+parts[reason.part]+(en?' envelope':' · габарит')
   }
   return ''
 }
 function portFits(q,geometry=null,issue){
   if(!q.vent)return true;
   const {u,v}=geometry||port(q),r=u/2,y=v/2,z=q.pl;
   if(z<q.t||Bell29.problem(q))return false;
   const [px,py]=envelope17(q);
   if(!fits(q,mount(q,true),px,py,[[0,q.slot?r:Bell29.rim(q),false,q.slot?y:Bell29.rim(q,true),q.slot],
     [0,r,true,y,q.slot],[q.t,r,true,y,q.slot],[z+.01,r,true,y,q.slot]],issue))return false;
   return separation(q,{u,v},issue)>=-.0001
 }
 function locate(q,keys,condition,marginX,marginY){
   const [keyX,keyY]=keys,ox=q[keyX],oy=q[keyY];
   if(condition(q))return true;
   const frame=mount(q,keyX==='px');if(!frame)return false;
   const [[l,r],[u,b]]=frame.bounds;
   marginX*=frame.sx;marginY*=frame.sy;
   const xs=[ox,(l+r)/2,frame.mid[0]],ys=[oy,(u+b)/2,frame.mid[1]];
   const pad=frame.id==='front'&&padLayout(q);
   if(pad){
     const ext=q.contour29?Frame29.ext(q.contour29.frame,q.contour29.angle):[q.diam/2,q.diam/2];
     if(pad.width<2*(keyX==='px'?Bell29.rim(q):ext[0])+2||
        pad.height<2*(keyX==='px'?Bell29.rim(q,true):ext[1])+2)return false
   }
   for(let i=0;i<=16;i++)xs.push(l+marginX+(r-l-2*marginX)*i/16);
   for(let i=0;i<=32;i++)ys.push(u+marginY+(b-u-2*marginY)*i/32);
   let dist=Infinity,at;
   for(const x of xs)for(const y of ys){
     if(x<0||x>3000||y<0||y>3000)continue;
     const d=((ox-x)/frame.sx)**2+((oy-y)/frame.sy)**2;
     if(d>=dist)continue;
     q[keyX]=x;q[keyY]=y;
     if(condition(q)){dist=d;at=[x,y]}
   }
   [q[keyX],q[keyY]]=at||[ox,oy];return !!at
 }
 function fit(q,place=false){
   const a=calc(q);if(!a)return 'Проверьте размеры полости.';
   if(pairedHead(q)){const why=Isobaric29.issue(q);if(why)return why}
   if(rect.has(a.kind))return '';
   const why=surfaceMode(q);if(why)return why;
   const {w,h,t}=q,[hi,hj]=shapeRanges29(q);
   if(place&&!q.twin21)locate(q,['x','y'],driverFits,hi,hj);
   for(const g of Drivers29.all(q)){
     if(!driverFits(q,g))return 'Фланец, корзина или магнит пересекают стенку. Сдвиньте динамик или увеличьте корпус.'
   }
   if(q.ports20?.length&&multi20(q)){
     const why=tubeIssue(q,tubes20(q));if(why)return why
   }
   if(hasTwin21(q)&&twinProblem21(q))return twinProblem21(q);
   if(q.ports20?.length&&multi20(q))return '';
   if(q.vent){
     if(!fitPort(q))return 'Порт не помещается. Сначала измените его сечение.';
     const g=port(q),rx=t+g.u/2,ry=t+g.v/2;
     if(place&&!q.floor&&!q.side22)locate(q,['px','py'],v=>portFits(v,g),rx,ry);
     if(place&&!portFits(q)&&!q.slot&&!q.twin21&&mount(q)===mount(q,true)&&mount(q).id==='front'){
       // The nearest valid driver position can occupy the only clear path
       // for a through pipe. Try paired placements before growing the box.
       const old=[q.x,q.y,q.px,q.py],pad=padLayout(q);
       const l=pad?.x0??0,r=pad?.x1??w,b=pad?.y1??h,u=pad?.y0??0;
       const ext=q.contour29?Frame29.ext(q.contour29.frame,q.contour29.angle):[q.diam/2,q.diam/2];
       const rr=Math.max(hi,ext[0]+1.01),rs=Math.max(hj,ext[1]+1.01),rp=Math.max(rx,Bell29.rim(q)+1.01),rpY=Math.max(ry,Bell29.rim(q,true)+1.01);
       const cx=(l+r)/2,cy=(u+b)/2;
       const probes=[[l+rr,cy,r-rp,cy],[r-rr,cy,l+rp,cy],[cx,u+rs,cx,b-rpY],[cx,b-rs,cx,u+rpY],
         [l+rr,u+rs,r-rp,b-rpY],[r-rr,u+rs,l+rp,b-rpY],[l+rr,b-rs,r-rp,u+rpY],[r-rr,b-rs,l+rp,u+rpY]];
       for(const a of probes){
         [q.x,q.y,q.px,q.py]=a;
         if(driverFits(q)&&portFits(q))return ''
       }
       [q.x,q.y,q.px,q.py]=old
     }
     if(q.slot){
       const reason={};
       if(!portFits(q,g,reason)){
         const why=portMessage(reason,en12());
         if(why)return why+(en12()?'. Check slot length and position.':'. Проверьте длину и положение щели.');
         return en12()?'Check slot clearance to the driver, basket and magnet.':'Проверьте зазор щели до габаритов динамика, корзины и магнита.'
       }
     }else if(!portFits(q))return 'Порт пересекает стенку или динамик. Укоротите трубу, смените её положение или увеличьте корпус.'
   }
   return ''
 }
 // Move one part only. Keep the other part and all design dimensions
 // unchanged. The locator is used for transfers, not for each mouse pixel.
 function targets(q){
   const frames=model(q)?.frames||[];
   if(pairedHead(q))return frames.filter(f=>f.id==='front');
   if(!curved(q)||!frames.length)return frames;
   return Object.keys(panelAxes29).map(id=>({id,name:panelNames29[id]}))
 }
 function place(q,id,portPart=false,at=null,seek=true,paired=false,issue){
   if(!curved(q)||!Object.hasOwn(panelAxes29,id))return placeOn(q,id,portPart,at,seek,issue);
   if(!q.shape29.pad&&!['barrel','semi'].includes(q.shape29.kind))return null;
   const s=q.shape29,previous=s.cuts29||{},other=(portPart?s.headFacet:s.portFacet)||'front';
   if((s[portPart?'portFacet':'headFacet']||'front')===id)return placeOn(q,id,portPart,at,seek);
   const reuse=other!=='front'&&Object.hasOwn(previous,other)?{[other]:previous[other]}:{};
   const a=calc(q);if(!a)return null;
   const key=JSON.stringify([id,portPart,at,seek,paired,s.headFacet,s.portFacet,q.x,q.y,q.px,q.py,q.diam,q.cut,q.contour29,
     q.depth,q.twin21,q.isobaric,q.mount,q.dims,q.ventMin,q.vent,q.slot,q.pd,q.ph29,q.pl,q.flare29]);
   const memo=a.landings??=new Map();
   if(memo.has(key)){
     const found=memo.get(key);
     return found?{...q,...found}:null
   }
   const attempts=id==='front'?[0]:Object.hasOwn(previous,id)?[previous[id]]:[0,2,4,6,8,10,12,15,18,21,24,28,32,36,40,44,48,49];
   for(const depth of attempts){
     const cuts=id==='front'?reuse:{...reuse,[id]:depth};
     const updated={...s},probe={...q,shape29:updated};
     if(Object.keys(cuts).length)updated.cuts29=cuts;else delete updated.cuts29;
     cached.set(updated,a.m);
     if(id!=='front'&&!Object.hasOwn(previous,id)){
       const planes=segmentPlanes(probe,a,updated.segments||12),f=planes.find(v=>v.key===id);
       if(!f)continue;
       const contour=segmentPolygon(f,planes,0);
       const bore=q.contour29&&Frame29.ext(q.contour29.cut,q.contour29.angle);
       const diameter=portPart?Bell29.bore(q):bore?bore[0]*2:q.cut||q.diam,diamY=portPart?Bell29.bore(q,true):bore?bore[1]*2:diameter;
       const span=i=>Math.max(...contour.map(v=>v[i]))-Math.min(...contour.map(v=>v[i]));
       if(contour.length<3||span(0)<diameter||span(1)<diamY)continue
     }
     if(!calc(probe))continue;
     let placed;
     if(paired){
       if(!q.vent||q.twin21||q.slot||!seek)return null;
       delete updated.rear;
       const key=portPart?'portFacet':'headFacet';
       if(id==='front')delete updated[key];else updated[key]=id;
       if(fit(probe,true))continue;
       placed=probe
     }else placed=placeOn(probe,id,portPart,at,seek);
     if(!placed||segmentError(placed))continue;
     const {x,y,px,py,shape29}=placed;
     if(memo.size>=16)memo.clear();
     memo.set(key,{x,y,px,py,shape29});return placed
   }
   if(memo.size>=16)memo.clear();
   memo.set(key,null);return null
 }
 function placeOn(q,id,portPart,at,seek,issue){
   if(pairedHead(q)&&id!=='front')return null;
   const m=model(q),frame=m?.byId.get(id);
   if(!frame||portPart&&(!q.vent||q.slot)||!portPart&&q.twin21)return null;
   const s={...q.shape29};
   if(portPart){
     if(id==='front')delete s.portFacet;else s.portFacet=id
   }else{
     delete s.rear;delete s.headFacet;
     if(id==='back'&&native.has(s.kind)&&s.kind!=='tri')s.rear=true;
     else if(id!=='front')s.headFacet=id
   }
   hints.set(s,calc(q));cached.set(s,calc(q).m);
   const next={...q,shape29:s},[kx,ky]=portPart?['px','py']:['x','y'];
   const [[l,r],[u,b]]=frame.bounds,[x,y]=at||frame.mid;
   if(!Number.isFinite(x+y))return null;
   next[kx]=Math.min(r,Math.max(l,x));next[ky]=Math.min(b,Math.max(u,y));
   const g=q.vent?port(q):null;
   const check=portPart?t=>portFits(t,g,seek?null:issue):t=>driverFits(t)&&(!q.vent||separation(t,g)>=-.0001);
   const [radius,vertical]=shapeRanges29(q);
   if(!check(next)&&(!seek||!locate(next,[kx,ky],check,portPart?q.t+g.u/2:radius,portPart?q.t+g.v/2:vertical))){
     if(issue&&portPart&&!seek&&multi20(next)&&!issue.wall)issue.text=tubeIssue(next,tubes20(next));
     return null
   }
   const why=fit(next);
   if(why&&issue&&portPart&&!seek)issue.text=why;
   return why?null:next
 }
 // Distance from the outer mounting plane to the first interior wall,
 // along the mounting normal. The entire outlet must fit, including its rim.
 function depthLimit(q,frame,x,y,rx,ry=rx,square=false){
   if(!frame)return null;
   const a=calc(q),m=model(q);
   const id=[frame.id,x,y,rx,ry,square].join(':');
   if(a.depthMemo?.has(id))return a.depthMemo.get(id);
   let max=Math.hypot(q.w,q.h,q.d);
   if(q.shape29.pad&&!q.shape29.cuts29&&frame.id==='front'){
     let lo=q.t,hi=q.d;
     // Intersections with the smooth, tapered cavity, not its bounding box.
     const valid=z=>padFits(q,x,y,[[0,rx,false,ry],[z,rx,true,ry,square]]);
     if(!valid(lo))return null;
     for(let j=0;j<24;j++){
       const mid=(lo+hi)/2;
       if(valid(mid))lo=mid;else hi=mid
     }
     max=lo
   }else{
     const origin=frame.point(x,y);
     for(const face of m.faces){
       if(face===frame.face)continue;
       const nx=dot(face.n,frame.n);if(nx<=1e-10)continue;
       const u=dot(face.n,frame.u)*rx,v=dot(face.n,frame.v)*ry;
       const r=square?Math.abs(u)+Math.abs(v):Math.hypot(u,v);
       max=Math.min(max,(dot(face.n,minus(face.pts[0],origin))-q.t-r)/nx)
     }
   }
   if(!a.depthMemo||a.depthMemo.size>32)a.depthMemo=new Map();
   a.depthMemo.set(id,max);
   return max
 }
 function portReach(q,g){
   if(!active(q)||!q.vent||q.bend||q.slot&&(q.floor||q.side22)&&!shared17(q))return null;
   const [px,py]=envelope17(q);
   return depthLimit(q,mount(q,true),px,py,g.u/2,g.v/2,q.slot)
 }
 function mountingData(q){
   if(!active(q))return null;
   function data(f,a){
     return f?{at:f.point(a.x,a.y),u:f.u,v:f.v,n:f.n,id:f.id}:null
   }
   const head=mount(q),pipe=mount(q,true);
   const extra={};
   if(q.ports20?.length&&multi20(q)){
     const list=tubes20(q);
     extra.pipeIssue=fit({...q});
     if(!extra.pipeIssue)extra.pipes=list.map(t=>{
       const v=tubeOn(q,t),f=mount(v,true),r=Bell29.width(t)/2;
       return {...data(f,{x:t.px,y:t.py}),tubeId28:t.tubeId28,reach:depthLimit(v,f,t.px,t.py,r)}
     })
   }
   return {...extra,head:data(head,q),second:q.twin21?data(head,q.twin21):null,more:q.twin21?.more?.map(a=>data(head,a)),
     pipe:q.vent?data(pipe,{x:q.px,y:q.py}):null}
 }
 // One geometry snapshot for both the legacy page probes and the normal
 // project pipeline. The worker receives only data, never this adapter.
 function solverSnapshot(q){
   const a=calc(q);
   if(!a)throw new RangeError('Проверьте толщину стенок и габариты полости.');
   return {airShapeLitres29:a.L,apertures29:mountingData(q),
     portReach29:q.vent?portReach(q,portGeometry(q)):null,liningAir29:q.foam20?foamShape29.layout(q):null};
 }
 function motorClearance(q){
   const f=mount(q);if(!f)return null;
   const d=q.ventDia||0,r=d/2,axis=z=>f.point(q.x,q.y,z);
   const air=depthLimit(q,f,q.x,q.y,0),rim=depthLimit(q,f,q.x,q.y,r);
   if(air===null||rim===null)return null;
   let gap=air-q.depth,minGap=rim-q.depth,obstacle='Стенка полости',centerObstacle=obstacle;
   const channels=q.ports20?.length&&multi20(q)?tubes20(q).map(t=>tubeOn(q,t)):[q];
   for(const v of channels)if(v.vent&&mount(v,true)&&mount(v,true)!==f){
     const b=mount(v,true),g=port(v),[px,py]=envelope17(v),a=b.point(px,py),tip=b.point(px,py,v.pl);
     const rad=q.slot?Math.hypot(g.u,g.v)/2:Math.max(g.u,g.v)/2;
     const stop=(max,radius)=>{
       const inside=x=>{
         const gap=v.slot?slotGap17(v,b,minus(a,axis(0)),f.n,g.u/2,g.v/2,null,[q.depth,q.depth+x,radius]):null;
         return gap===null?distanceAxes(axis(q.depth),axis(q.depth+x),a,tip)<=rad+radius:gap<=0
       };
       if(max<=0||!inside(max))return max;
       let lo=0,hi=max;
       for(let j=0;j<26;j++){const v=(lo+hi)/2;if(inside(v))hi=v;else lo=v}
       return lo
     };
     const m=stop(minGap,r),c=stop(gap,0);
     if(m<minGap){minGap=m;obstacle='Канал порта'}
     if(c<gap){gap=c;centerObstacle='Канал порта'}
   }
   const ratio=d?4*Math.max(0,minGap)/d:null,ventArea=d?Math.PI*d*d/4:null;
   return {gap,minGap,obstacle,centerObstacle,ratio,coverage:+(minGap<q.ventMin),ventArea,
     area:d?ventArea*Math.min(1,ratio):null,samples:0}
 }
 function invalidChange(q,old){
   return active(q)&&(!calc(q)||!!fit({...q})&&!fit({...old}))
 }
 function draw(q,{g,P,ca,sa,ce,se,scale,separation:sep,cut,wire,view,poly,face,panel,showRibs,hardware,foam}){
   const a=calc(q),m=model(q);if(!a||!m)return;
   const eye=[sa*ce,-se,-ca*ce],exposed=cut||wire||sep;
   if(!a.cells&&(a.m.pad||!m.faces.length||['barrel','semi'].includes(a.kind))){
     if(exposed){foam();hardware('inside')}
     const projected=m.verts.map(v=>[...P(...v),dot(v,eye)*scale]);
     g.save();g.globalAlpha=wire?.28:cut?.33:1;
     raster(g,projected,sep&&a.m.pad?a.m.f.slice(0,a.m.pad.capStart):a.m.f,true,view.material==='dark',q.panel31||view.material,m.verts);g.restore();
     if(a.m.pad&&(eye[2]<0||sep||wire)){
       const b=padLayout(q),show=b.pts.map(([x,y])=>P(x,y,-sep));
       const origin=P(0,0,0),A=minus(P(1,0,0),origin),B=minus(P(0,1,0),origin);
       if(sep){
         const under=b.pts.map(([x,y])=>P(x,y,q.t-sep));
         for(let i=0;i<show.length;i++){
           const j=(i+1)%show.length;
           poly([show[i],show[j],under[j],under[i]],wire?null:'#b28c65',null)
         }
       }
       if(!wire){
         g.save();g.beginPath();show.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();
         if(cut)g.globalAlpha=.13;
         face(0,0,-sep,A,B,()=>panel(q.w,q.h,['#596472','#454f5c','#323d48'],true,'front'));g.restore()
       }
       poly(show,null,wire?'#328c9c':view.material==='ply'?'#9b6b40':'#89939b',1.25)
     }
     hardware('outside');
     return
   }
   const edge=wire?'#328c9c':view.material==='ply'?'#906338':'#5c6870';
   const plates=[];
   for(const side of m.faces){
     const {n,under}=side,push=v=>plus(v,n,sep);
     const outer=(!sep&&side.cover||side.pts).map(push),inner=under.map(push);
     const near=dot(n,eye)>1e-6;
     if(!exposed&&!near)continue;
     const pts=near||!sep?outer:inner,depth=dot(centre(pts),eye);
     const outline=pts.map(v=>P(...v));
     plates.push({near,depth,paint(){
       if((sep||wire)&&outer.length===inner.length){
         const c=centre(outer.concat(inner));
         for(let i=0;i<outer.length;i++){
           const j=(i+1)%outer.length,a=outer[i],b=outer[j],d=inner[j],e=inner[i],
             normal=T.cross(minus(b,a),minus(e,a));
           if(!wire&&dot(minus(a,c),normal)*dot(eye,normal)<=0)continue;
           g.save();if(cut)g.globalAlpha=.5;
           poly([a,b,d,e].map(v=>P(...v)),wire?null:view.material==='ply'?'#d1a878':view.material==='mdf'?'#a5825f':'#515d68',edge,.74);
           g.restore()
         }
       }
       if(!wire){
         // Orthonormal texture basis, clipped to the actual polygon, not a bounding face.
         const plane=Math.abs(n[1])>.72?n[1]>0?'bottom':'top':Math.abs(n[0])>.72?'side':'front';
         const axis=Math.abs(n[1])>.999?[1,0,0]:unit(T.cross([0,1,0],n)),up=T.cross(n,axis);
         const uv=pts.map(v=>[dot(v,axis),dot(v,up)]);
         const lo=[0,1].map(k=>Math.min(...uv.map(v=>v[k]))),size=lo.map((x,k)=>Math.max(...uv.map(v=>v[k]))-x);
         const o=plus(plus(pts[0],axis,lo[0]-uv[0][0]),up,lo[1]-uv[0][1]);
         const dir=v=>minus(P(...plus(o,v)),P(...o));
         const shade=plane==='top'?['#737b84','#646b73','#525860']:plane==='front'?['#505862','#414852','#303640']:['#343b45','#22272f','#15181d'];
         g.save();g.beginPath();outline.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();
         if(cut&&near)g.globalAlpha=.16;
         face(...o,dir(axis),dir(up),()=>panel(...size,shade,!sep&&!side.side&&plane==='front',plane));
         g.restore()
       }
       g.save();g.globalAlpha=near||sep?1:.6;poly(outline,null,edge,.85);g.restore()
     }})
   }
   plates.sort((a,b)=>a.depth-b.depth);
   if(pairedHead(q)&&eye[2]>=0)hardware('behind');
   for(const v of plates)if(!v.near)v.paint();
   if(exposed){foam();showRibs(false);hardware('inside');showRibs(true)}
   for(const v of plates)if(v.near)v.paint();
   g.save();if(cut)g.globalAlpha=.62;
   hardware('outside');g.restore()
 }
 // Construct the proposed geometry without changing the open project. Avoid
 // running a frequency sweep for every rejected cut or dimension.
 function prepare(s,source=p){
   const shape=T.clean(s),m=raw(shape),[W,H,D]=m.span,t=source.t;
   const sec=native.has(shape.kind)||horizontal.has(shape.kind)?section(shape,t,H,D,W):null;
   const w=sec?sec.width:W+2*t,h=sec?sec.height:H+2*t,d=sec?sec.depth:D+2*t;
   if(!valid('w',w)||!valid('h',h)||!valid('d',d))throw Error('Для основной модели ширина и высота снаружи 100–3000 мм, глубина 60–3000 мм. Измените полость.');
   if(!native.has(shape.kind)||shape.kind==='tri')delete shape.rear;
   const q={...source,shape29:rect.has(shape.kind)?null:shape,solid18:null,fold:'',free:false,horn:false,bp22:null,ortho27:false,activePR25:false,vent:shape.vent,w,h,d};
   if(!q.vent){q.bend=false;q.slot=false;q.floor=false;q.rib=false;q.side22=null;q.ports20=null;q.portWall26='front';q.tubeId28=1;q.fins18=null}
   if(q.stiffeners?.length&&(!rect.has(shape.kind)||q.w!==source.w||q.h!==source.h||q.d!==source.d))throw Error('Перед изменением формы проверьте и снимите рёбра прямоугольного короба. Они могут пересечь скос.');
   if(multi20(source)&&source.shape29&&(!q.shape29||q.shape29.kind!==source.shape29.kind||!s.vent))
     throw Error('Сначала явно снимите вторую трубу перед сменой формы. / Remove the second tube before changing the profile.');
   if(q.shape29){
     if(pairedHead(source)){
       if(source.vent)throw Error(en12()?'Select the sealed alignment before creating a wedge pair.':'Перед установкой пары в клин выберите закрытый ящик.');
       const why=Isobaric29.issue(q);if(why)throw Error(why)
     }
     if(DW29.any(source))throw Error('Для этой формы выберите стенку динамика заново.');
     if(multi20(q)){
       const issue=fit(q);if(issue)throw Error(issue)
     }
     if(q.vent&&(q.bend||Dock26.active(q)))throw Error('Для этого корпуса нужен один прямой порт на фасаде. Проверьте конфигурацию порта.');
     if(!model(q))throw Error('Недопустимый профиль. Измените габариты полости.');
     if(!multi20(q)&&!pairedHead(q))fit(q,true)
   }else{
     const [r,v]=shapeRanges29(q);
     if(2*r>w||2*v>h||q.depth+t>=d)throw Error('Динамик не помещается. Увеличьте размеры полости.');
     q.x=clamp(q.x,r,w-r);q.y=clamp(q.y,v,h-v);
     if(q.vent){
       const {pl,pd,ph29,sw,sh}=q;
       if(!fitPort(q,true)||pl!==q.pl||(q.slot?!q.floor&&!q.side22&&(sw!==q.sw||sh!==q.sh):pd!==q.pd||(ph29??pd)!==Tube29.height(q)))
         throw Error('Порт не помещается. Измените габариты полости или параметры порта.')
     }
   }
   return {q,m}
 }
 function apply(s,source=p){
   const {q,m}=prepare(s,structuredClone(source));
   const clean=validate(q),r=simulate(working(clean));
   if(!(r.net>0)||q.vent&&!(r.fb>0))throw Error('Нет рабочего объёма или закрыт порт. Проверьте размеры.');
   if(Math.abs(r.gross-(s.cuts29?calc(clean).L:m.L))>.0005)throw Error('Проверьте объём перед применением.');
   return clean
 }
 // Search only the proposed cavity. Applying an edit is a separate action.
 // Each solution is checked with the same mounting and net volume tests
 // as manual input. Never shorten a pipe or reduce a driver's envelope.
 function trial(s,source){
   try{
     const {q}=prepare(s,source);
     if(q.shape29&&fit(q))return null;
     return {s,source:{...source,x:q.x,y:q.y,px:q.px,py:q.py}}
   }catch{return null}
 }
 function cutFor(s,source,full=true){
   if(!T.padKinds.has(s.kind))return null;
   if(s.cuts29){
     for(let pad=1;pad<=49;pad+=2){
       const test=trial({...s,pad},source);
       if(test)return test
     }
     return null
   }
   if(source.stiffeners?.length||DW29.any(source)||s.vent&&(source.slot||source.bend||source.ports20?.length||source.portWall26!=='front'))return null;
   const blank=T.shape({...s,pad:undefined}).span;
   const radii=source.contour29?Frame29.ext(source.contour29.frame,source.contour29.angle):[source.diam/2,source.diam/2];
   const radius=radii[0]+1;
   if(blank[0]<2*radius||blank[1]<2*(radii[1]+1))return null;
   const lo=Math.max(1,Math.ceil(50*(1-Math.sqrt(Math.max(0,1-(2*radius/blank[0])**2)))));
   const hi=Math.min(49,Math.floor(100*(1-(Math.max(source.depth+Math.max(1,source.ventMin||0),s.vent?source.pl+.01:0)-source.t)/blank[2])));
   // The radial envelope and retained depth are analytic. Quick searches
   // use just those, then rebuild and check the actual clipped mesh once.
   const test=pad=>{
     const x={...s,pad},[W,H,D]=blank,t=source.t;
     const h0=s.kind==='angled'?H*(1-(1-s.a/100)*pad/100):H,d0=D*(1-pad/100);
     if(!valid('w',W+2*t)||!valid('h',h0+2*t)||!valid('d',d0+2*t))return null;
     const shape={...x},q={...source,shape29:shape,vent:s.vent,w:W+2*t,h:h0+2*t,d:d0+2*t,
       fold:'',free:false,horn:false,bp22:null,ortho27:false,activePR25:false};
     if(!s.vent)Object.assign(q,{slot:false,side22:null,floor:false,rib:false,ports20:null,bend:false});
     hints.set(shape,{m:{pad:true,v:[],span:[W,h0,d0]},key:[q.w,q.h,q.d,t].join('/'),W,H:h0,D:d0,kind:s.kind});
     if(fit(q,true))return null;
     return trial(x,{...source,x:q.x,y:q.y,px:q.px,py:q.py})
   };
   const step=full?3:6;
   for(let pad=lo;pad<=hi;pad=Math.min(pad+step,hi)){
     let hit=test(pad);
     if(hit){
       if(full)for(let k=Math.max(lo,pad-step+1);k<pad;k++){
         const lower=test(k);
         if(lower)return lower
       }
       return hit
     }
     if(pad===hi)break
   }
   if(full)for(let pad=lo+1;pad<hi;pad++)if((pad-lo)%step){
     const result=test(pad);if(result)return result
   }
   return null
 }
 function propose(s,initial){
   const source=structuredClone(initial),dims=T.dimensions(s.kind),changes=[];
   if(multi20(source)&&source.shape29)throw Error('Для двух труб измените размеры вручную. / Adjust dimensions manually for two tubes.');
   if(!rect.has(s.kind)){
     if(source.stiffeners?.length){
       source.stiffeners=[];changes.push('Рёбра прежнего короба сняты. Проверьте жёсткость и расставьте их заново.')
     }
     if(Drivers29.distributed(source))throw Error('Для этой формы сначала перенесите группу на фасад. Положение головок сохранено.');
     if(DW29.on(source)){
       source.driverWall29='front';changes.push('Динамик перенесён на фасад.')
     }
     if(s.vent&&(source.slot||source.bend||source.ports20?.length||source.portWall26!=='front')){
       const area=source.slot?port({...source,vent:true}).a:
         tubes20({...source,vent:true}).reduce((a,t)=>a+Math.PI*t.pd*Tube29.height(t)/4,0);
       const pd=Math.round(Math.sqrt(4*area/Math.PI)*10)/10;
       if(!valid('pd',pd))throw Error('Для равной площади нужна труба вне диапазона 10–600 мм. Задайте другое сечение.');
       Object.assign(source,{slot:false,floor:false,side22:null,rib:false,ribUp:false,bend:false,
         portEdge29:null,fins18:null,ports20:null,tubeId28:1,portWall26:'front',pd,ph29:null});
       changes.push('Одна прямая труба близкой площади. Проверьте новую настройку.')
     }
   }
   const curved=T.padKinds.has(s.kind);
   const usable=out=>{
     if(!out)return false;
     try{
       const candidate=apply(out.s,out.source);
       if(!candidate.shape29)return true;
       if(fit(candidate))return false;
       if(!candidate.vent||candidate.slot)return true;
       const g=port(candidate),gap=g.gap13;
       if(!gap?.active)return true;
       // Only the explicit sizing proposal may search for a new position.
       // A 0.01 mm mechanical gap can pass the collision check, but throttles
       // the opening. Prefer a free perimeter before increasing the enclosure.
       const ok=v=>portFits(v,g)&&portReach(v,g)>=v.pl+gap.reference;
       const found=locate(candidate,['px','py'],ok,candidate.t+g.u/2,candidate.t+g.v/2);
       if(!found)return false;
       const check=port(candidate);
       if(!check.gap13||check.gap13.active||check.gap13.blocked||check.gap13.invalid)return false;
       out.source={...out.source,px:candidate.px,py:candidate.py};
       return true
     }catch{return false}
   };
   const search=k=>{
     const x={...s};
     if(k!==1)for(const d of dims)x[d]=Math.ceil(s[d]*k);
     if(!curved||x.pad){
       const hit=trial(x,source);
       if(usable(hit))return hit
     }
     if(curved){
       const hit=cutFor(x,source,false);
       if(usable(hit))return hit
     }
     return null
   };
   let result=search(1);
   if(!result&&dims.length){
     let lo=1;
     for(let hi=1.1;hi<=32;hi*=1.17){
       const limit=Math.min(...dims.map(k=>Math.max(1,(3000-2*source.t-1)/s[k])));
       hi=Math.min(hi,limit);
       result=search(hi);
       if(result){
         for(let j=0;j<5;j++){
           const mid=(lo+hi)/2,hit=search(mid);
           if(hit){result=hit;hi=mid}else lo=mid
         }
         changes.push('Полость увеличена. Проверьте размеры и объём.');break
       }
       if(hi>=limit)break;
       lo=hi
     }
   }
   if(!result)throw Error(s.kind==='cad'?'Не удалось разместить узлы на плоской грани. Проверьте геометрию в САПР.':'В пределах 3000 мм места не нашлось. Измените пропорции полости или параметры порта.');
   if(s.vent&&Math.hypot(result.source.px-source.px,result.source.py-source.py)>.001)
     changes.push('Труба перемещена. Проверьте зазор у внутреннего выхода.');
   return {...result,changes}
 }
 function issues(q,add){
   if(!active(q))return;
   const a=calc(q),reason=fit({...q});
   if(reason)add(reason+' Показана оболочка. До проверки монтажа АЧХ и вычеты объёма ориентировочные.');
   if(q.vent&&!reason)add('Для сложной формы зазор оценён по сечению выхода. Поправка на стенку и излучение без дифракции требуют проверки по замеру.','warn');
   if(planar29(q))add('Сборка по плоским граням. Размеры полости и наружной сборки различаются из-за запилов.');
   else if(a?.cells)add('Объём, посадки и АЧХ рассчитаны по плоским сегментам с дополнительными площадками.','warn');
   else if(!a?.exact)add(curved(q)?'Раскрой на плоские детали доступен в «Финиш → Чертёж» после проверки монтажа. АЧХ рассчитана для гладкой формы.':'Наружный контур показан по габаритам. Для раскроя нужен чертёж в САПР.','warn');

 }
 // IR-123..126. The finished shell is a separate, circumscribed polyhedron.
 // Coordinates in mm inside the smooth box, Y down, Z towards the rear.
 const curved=q=>active(q)&&(T.padKinds.has(q.shape29.kind)||['semi','barrel'].includes(q.shape29.kind));
 const segmentCases=[8,12,16,20,24];
 const panelAxes29={front:[0,0,-1],back:[0,0,1],left:[-1,0,0],right:[1,0,0],top:[0,-1,0],bottom:[0,1,0]};
 const panelNames29={front:'Фасад',back:'Задняя стенка',left:'Левая стенка',right:'Правая стенка',top:'Крышка',bottom:'Дно'};
 function sidePads(q,a,planes){
   const cuts=q.shape29.cuts29;
   if(planes[0].name==='Фасад')planes[0].key='front';
   if(!cuts)return planes;
   for(const [key,d] of Object.entries(cuts)){
     const n=panelAxes29[key],k=n.findIndex(x=>x!==0);
     const span=[a.W,a.H,a.D][k];
     // Inward cut as a fraction of the original retained air span.
     const h=span*((n[k]>0?1:0)-d/100);
     const u=k===1?[1,0,0]:[-n[2],0,n[0]],v=T.cross(u,n);
     const entry={key,n,h,u,v,name:panelNames29[key]+' · площадка',band:0};
     const parallel=planes.findIndex(f=>dot(n,f.n)>1-1e-10);
     if(parallel>=0)planes.splice(parallel,1,entry);else planes.push(entry)
   }
   return planes
 }
 // A second mounting wall is a physical planar cut. The displayed body,
 // net volume, collision tests and cutting list use the same convex solid.
 function clippedAssembly(q,a){
   const planes=segmentPlanes(q,a,q.shape29.segments||12);
   const inner=planes.filter(f=>{
     f.poly=segmentPolygon(f,planes,0);
     return segmentArea(f.poly)>1e-6
   });
   const faces=[],v=[],triangles=[],residual=[0,0,0];
   let volume=0,area=0;
   for(const f of inner){
     const {n,u,v:b,h,poly,key}=f,A=segmentArea(poly);
     volume+=A*h/3e6;area+=A;
     residual.forEach((s,i)=>residual[i]=s+n[i]*A);
     const outer=segmentPolygon(f,inner,q.t);
     if(outer.length<3||segmentArea(outer)<A-1e-4)throw Error('Слишком мала грань.');
     const xyz=([x,y],offset)=>n.map((c,i)=>q.t+(h+offset)*c+u[i]*x+b[i]*y);
     const under=poly.map(p=>xyz(p,0)),pts=outer.map(p=>xyz(p,q.t));
     const panelId='segment-'+(q.shape29.segments||12)+'-'+planes.indexOf(f);
     faces.push({pts,under,n,key,panelId,panelName:f.name});
     const base=v.length;
     for(const [x,y,z] of under)v.push([x-q.t,a.H+q.t-y,z-q.t]);
     for(let j=2;j<poly.length;j++)triangles.push([base,base+j-1,base+j])
   }
   if(!(volume>0&&Math.hypot(...residual)<1e-7*area&&faces.length>=4)||
      !['front',...Object.keys(q.shape29.cuts29||{})].every(k=>faces.some(f=>f.key===k)))throw Error('Нет монтажной грани.');
   return {volume,faces,mesh:{span:[a.W,a.H,a.D],v,f:triangles,L:volume}}
 }
 // A pyramid is already faceted. Work on its true interior planes in
 // millimetres, offset each by one *normal* thickness, then intersect.
 // Scaling a triangular face to the nominal external AABB changes its
 // angle, the thickness and the position of every mounting hole.
 function pyramidPlanes(a){
   const extent=[a.W,a.H,a.D];
   const vertices=a.m.v.map(pt=>pt.map((x,i)=>(i===1?a.m.span[i]-x:x)*extent[i]/a.m.span[i]));
   const c=centre(vertices),planes=[];
   for(const ids of a.m.f){
     const [p,b,d]=ids.map(i=>vertices[i]);
     let n=unit(T.cross(minus(b,p),minus(d,p)));
     if(!Number.isFinite(n[0])||Math.hypot(...n)<.9)continue;
     if(dot(n,minus(p,c))<0)n=n.map(v=>-v);
     const h=dot(n,p);
     if(planes.some(f=>dot(n,f.n)>1-1e-10&&Math.abs(f.h-h)<1e-6))continue;
     if(vertices.some(v=>dot(v,n)>h+1e-6))throw Error('Грань не образует выпуклую оболочку.');
     const u=Math.hypot(n[0],n[2])<1e-12?[1,0,0]:unit([-n[2],0,n[0]]);
     planes.push({n,u,v:T.cross(u,n),h,band:0})
   }
   if(planes.length!==({tower:5,taper:6,tetra:4})[a.kind])throw Error('Проверьте число граней корпуса.');
   // Stable identities agree with the ordering in the original mesh.
   const front=planes.reduce((a,b)=>b.n[2]<a.n[2]?b:a),rear=planes.reduce((a,b)=>b.n[2]>a.n[2]?b:a);
   for(const [j,f] of planes.entries()){
     const bottom=f.n[1]>.99999999,top=f.n[1]<-.99999999;
     f.key=f===front?'front':f===rear?'back':top?'top':bottom?'bottom':'face-'+j;
     f.name=panelNames29[f.key]||'Грань '+(j+1);
     f.band=+(f!==front)
   }
   return [front,...planes.filter(f=>f!==front)]
 }
 function segmentPlanes(q,a,N){
   if(pyramids.has(a.kind))return pyramidPlanes(a);
   const {W,H,D,kind:k}=a,s=q.shape29,p=(s.pad||0)/100,rawD=D/(1-p),planes=[],pi=Math.PI;
   function add(normal,h,name,band=0){
     const n=unit(normal),u=Math.hypot(n[0],n[2])<1e-12?[1,0,0]:unit([-n[2],0,n[0]]);
     planes.push({n,h:h/Math.hypot(...normal),u,v:T.cross(u,n),name,band})
   }
   if(s.pad||k==='semi'||k==='barrel')add([0,0,-1],0,'Фасад');
   if(k==='barrel'){
     add([0,0,1],D,'Тыл');
     for(let i=0;i<N;i++){
       const t=2*pi*i/N,c=Math.cos(t),d=Math.sin(t);
       add([2*c/W,2*d/H,0],1+c+d,'Пояс 1 · '+(i+1),1)
     }
     return sidePads(q,a,planes)
   }
   add([0,1,0],H,'Дно');
   if(k==='angled'){
     const slope=1-s.a/100;
     add([0,-1,slope*H/(rawD*(1-slope*p))],0,'Крышка')
   }else if(k!=='cone')add([0,-1,0],0,'Крышка');
   const lines=[];
   if(['tube','oval','angled','semi'].includes(k))lines.push([0,1]);
   else if(k==='cone'||k==='frustum')lines.push([k==='cone'?-1:s.a/100-1,1]);
   else {
     // Tangent to the meridian at each latitude. For a strongly asymmetric
     // drop the profile may have an inflection. Support the whole meridian,
     // including either endpoint, to keep a convex, buildable envelope.
     const r=y=>T.padRadius(s,y),quarter=N/4,b=s.w/(2*s.h);
     function support(y){
       const eps=Math.min(1e-6,y/4,(1-y)/4);
       const m=y===0?0:(r(y+eps)-r(y-eps))/(2*eps);
       let h=r(y)-m*y;
       if(k==='drop'){
         const f=x=>r(x)-m*x;
         h=Math.max(h,f(0),f(1));
         for(let j=1;j<128;j++){
           let l=(j-1)/128,u=(j+1)/128;
           if(f(j/128)<Math.max(f(l),f(u)))continue;
           for(let t=0;t<45;t++){
             const x=(2*l+u)/3,z=(l+2*u)/3;
             if(f(x)<f(z))l=x;else u=z
           }
           h=Math.max(h,f((l+u)/2))
         }
       }
       if(!lines.some(([l])=>Math.abs(l-m)<1e-7))lines.push([m,h])
     }
     if(k==='capsule'||k==='vaulted'){
       if(k==='capsule')for(let j=1;j<quarter;j++)support(b*(1-Math.cos(2*pi*j/N)));
       lines.push([0,1]);
       for(let j=1;j<quarter;j++)support(1-b*(1-Math.sin(2*pi*j/N)))
     }else if(k==='dome'){
       for(let j=0;j<quarter;j++)support(Math.sin(2*pi*j/N))
     }else for(let j=1;j<N/2;j++)support((1-Math.cos(2*pi*j/N))/2)
   }
   lines.forEach(([m,b],j)=>{
     for(let i=0;i<(k==='semi'?N/2+1:N);i++){
       const theta=2*pi*i/N,c=Math.cos(theta),z=Math.sin(theta);
       add([2*c/W,m/H,(k==='semi'?1:2)*z/rawD],b+m+c+(k==='semi'?0:z*(1-2*p)),'Пояс '+(j+1)+' · '+(i+1),j+1)
     }
   });
   return sidePads(q,a,planes)
 }
 // Solve each face by half-plane clipping in its own orthonormal chart.
 // A thickness offset is made along every normal, including the flat insert.
 // The difference between the two normalized support functions gives the
 // common bisector of the joint, including corners shared by 4+ faces.
 function segmentPolygon(face,all,t){
   const {n,u,v,h}=face,R=1e5;
   let pts=[[-R,-R],[R,-R],[R,R],[-R,R]];
   for(const g of all){
     if(g===face)continue;
     const x=dot(g.n,u),y=dot(g.n,v),d=g.h+t-dot(g.n,n)*(h+t);
     const clip=[];
     let a=pts.at(-1),da=x*a[0]+y*a[1]-d;
     for(const b of pts){
       const db=x*b[0]+y*b[1]-d;
       if((da>1e-8)!==(db>1e-8)){
         const f=Math.max(0,Math.min(1,da/(da-db)));
         clip.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])])
       }
       if(db<=1e-8)clip.push(b);
       a=b;da=db
     }
     if(clip.length<3)return [];
     pts=clip
   }
   pts=pts.filter((p,i)=>Math.hypot(...minus(p,pts[(i+1)%pts.length]))>1e-6);
   // Stable edge numbering, from the leftmost of the top vertices.
   const i=pts.reduce((a,b,i)=>b[1]<pts[a][1]-1e-6||Math.abs(b[1]-pts[a][1])<1e-6&&b[0]<pts[a][0]?i:a,0);
   return pts.slice(i).concat(pts.slice(0,i))
 }
 function segmentArea(pts){
   return .5*pts.reduce((s,[x,y],i)=>{
     const [a,b]=pts[(i+1)%pts.length];return s+x*b-y*a
   },0)
 }
 function segmentPlan(q){
   const a=calc(q),s=q.shape29,N=s.segments||12,{t}=q;
   if(!a||!segmented29(q)||!(t>0)||!segmentCases.includes(N))throw Error('Проверьте габариты, толщину и число секторов.');
   const holes=s.pad||a.kind==='semi'||a.kind==='barrel'||planar29(q)?padHoles(q,true):[];
   const key=JSON.stringify([N,t,holes]);
   if(a.segmentCache?.key===key)return a.segmentCache;
   const planes=segmentPlanes(q,a,N);
   const parts=planes.filter(f=>{
     f.inner=segmentPolygon(f,planes,0);
     return segmentArea(f.inner)>1e-6
   });
   parts.forEach((f,i)=>f.id=i+1);
   const low=[Infinity,Infinity,Infinity],high=low.map(()=>-Infinity),residual=[0,0,0];
   let volume=0,area=0,maxAngle=0,minEdge=Infinity,change=false;
   for(const f of parts){
     const {n,u,v,h,inner}=f,A=segmentArea(inner);
     area+=A;volume+=A*h/3e6;
     for(let j=0;j<3;j++)residual[j]+=n[j]*A;
     const outer=segmentPolygon(f,parts,t);
     if(outer.length<3||segmentArea(outer)<A-1e-4)throw Error('Не удалось построить наружную грань. Измените число секторов.');
     const x=Math.min(...outer.map(p=>p[0])),y=Math.min(...outer.map(p=>p[1]));
     f.w=Math.max(...outer.map(p=>p[0]))-x;f.hgt=Math.max(...outer.map(p=>p[1]))-y;
     f.holes=holes.filter(g=>g.id===f.key).map(g=>{
       const pos=g.at.map(x=>x-t);
       const h=mount(q,g.part==='Порт');
       if(g.shape){
         const shape=Frame29.remap(g.shape,dot(u,h.u),dot(v,h.u),dot(u,h.v),dot(v,h.v));
         return {x:dot(pos,u)-x,y:dot(pos,v)-y,d:shape.cut.w,dy:shape.cut.h,shape,flush:g.flush,part:g.part}
       }
       const swap=h&&Math.abs(dot(u,h.v))>.5;
       return {x:dot(pos,u)-x,y:dot(pos,v)-y,d:swap?(g.dy??g.d):g.d,dy:swap?g.d:g.dy,rim:g.rim,part:g.part}
     });
     const world=([X,Y],off)=>n.map((c,i)=>c*(h+off)+u[i]*X+v[i]*Y);
     f.xyz=outer.map(pt=>world(pt,t));
     f.origin=world([x,y],t);
     for(const p of f.xyz)p.forEach((z,i)=>{low[i]=Math.min(low[i],z);high[i]=Math.max(high[i],z)});
     function contour(pts,off){
       return pts.map((p,i)=>{
         const b=pts[(i+1)%pts.length],mid=world([(p[0]+b[0])/2,(p[1]+b[1])/2],off);
         let other,gap=Infinity;
         for(const g of parts)if(g!==f){
           const dist=Math.abs(dot(g.n,mid)-g.h-off);
           if(dist<gap){gap=dist;other=g}
         }
         if(!(gap<1e-5))throw Error('Есть незамкнутый стык. Измените число секторов.');
         const angle=90/Math.PI*Math.acos(Math.max(-1,Math.min(1,dot(n,other.n))));
         const length=Math.hypot(...minus(p,b));
         minEdge=Math.min(minEdge,length);maxAngle=Math.max(maxAngle,angle);
         return {x:p[0]-x,y:p[1]-y,length,angle,to:other.id}
       })
     }
     f.outer=contour(outer,t);f.inner=contour(inner,0);
     f.trim=f.inner.filter(e=>!f.outer.some(g=>g.to===e.to));
     change=change||f.trim.length>0||f.outer.length!==f.inner.length
   }
   if(!(volume>0&&Math.hypot(...residual)<1e-7*area&&parts.length>=4))throw Error('Оболочка не замкнулась. Измените разбиение.');
   for(const f of parts)for(const side of ['inner','outer'])for(const e of f[side]){
     const mate=parts[e.to-1][side].find(g=>g.to===f.id);
     if(!mate||Math.abs(mate.length-e.length)>1e-4)throw Error('Не совпали парные кромки. Измените число секторов или срез.')
   }
   return a.segmentCache={key,N,parts,volume,pyramid:planar29(q),installed:!!a.cells,smooth:a.smooth??a.L,span:minus(high,low),t,maxAngle,minEdge,change,kind:a.kind}
 }
 function segmentError(q){
   const why=fit({...q});
   if(why)return why;
   if(q.stiffeners?.length||q.fins18?.length)return 'Для рёбер и пластин нужна отдельная разметка стыков.';
   if(q.vent&&q.slot)return 'Для сегментированного раскроя выберите круглую трубу на фасаде.';
   if(!(q.cut>0&&q.cut<=q.diam))return 'Укажите диаметр выреза динамика.';
   try{
     const plan=segmentPlan(q);
     if(plan.parts.reduce((n,f)=>n+f.holes.length,0)!==Drivers29.count(q)+(q.vent?1:0))return 'Для разметки отверстий выберите монтажную площадку.';
     for(const front of plan.parts)for(const hole of front.holes){
       if(![hole.x,hole.y,hole.d].every(Number.isFinite))return 'Проверьте координаты отверстий.';
       for(let i=0;i<front.inner.length;i++){
         const a=front.inner[i],b=front.inner[(i+1)%front.inner.length];
         const nx=(a.y-b.y)/a.length,ny=(b.x-a.x)/a.length;
         const support=hole.shape?Math.max(Frame29.bearing(hole.flush?hole.shape.frame:hole.shape.cut,hole.shape.angle,nx,ny),
            ...Frame29.bolts(hole.shape,true).map(([x,y])=>-nx*x-ny*y+hole.shape.bolts.dia/2)):
           Math.hypot(nx*hole.d,ny*(hole.dy??hole.d))/2;
         if(((hole.x-a.x)*(a.y-b.y)+(hole.y-a.y)*(b.x-a.x))/a.length<support-.0001)return 'Отверстие заходит на стык фасада. Увеличьте площадку.'
       }
     }
   }catch(e){return e.message}
   return ''
 }
 const segNum=x=>+x.toFixed(5),segDim=x=>fmt(x,2),segPt=({x,y})=>segNum(x)+','+segNum(y);
 function segInfo(z){
   if(z.pyramid)return 'Деталей '+z.parts.length+' · толщина '+segDim(z.t)+' мм · габариты сборки '+z.span.map(segDim).join(' × ')+' мм · объём полости до вычетов '+segDim(z.volume)+' л.';
   return 'Деталей '+z.parts.length+' · толщина '+segDim(z.t)+' мм · габариты сборки '+z.span.map(segDim).join(' × ')+' мм. '+
     'Объём до вычетов — гладкая форма '+segDim(z.smooth)+' л, по сегментам '+segDim(z.volume)+' л ('+
     (z.volume>=z.smooth?'+':'')+segDim(100*(z.volume/z.smooth-1))+' %).'
 }
 function segWarnings(z){
   return [
     z.pyramid?'Для угловых швов сверяйте длины обеих кромок и положение вершины.':z.installed?'АЧХ и объём рассчитаны по сегментам. Исходная гладкая форма приведена для сравнения.':'Плоские панели касаются гладкой полости снаружи. АЧХ остаётся для исходного объёма. Для гранёного фасада используйте шаблон из чертежа.',
     z.kind==='drop'?'Капля огибается выпуклой оболочкой. При сильной асимметрии проверьте форму вершины.':'',
     z.maxAngle>45.00001?'Запил до '+segDim(z.maxAngle)+'°. Проверьте диапазон пилы и способ крепления детали.':'',
     z.minEdge<5?'Есть кромки короче 5 мм. Проверьте возможность обработки углов или измените разбиение.':'',
     z.change?'Есть переходы между кромками по толщине. Проверьте угловые подрезки по обоим контурам.':''
   ].filter(Boolean).join(' ')
 }
 const segGuide='Размеры в мм. Вид снаружи. Начало X, Y в левом верхнем углу заготовки, X вправо, Y вниз. Нумерация кромок идёт по часовой стрелке от верхней точки. Если их две, начните с левой. Цифра у ребра обозначает его номер. Угол запила от прямого реза, 0° — без наклона. Наклон внутрь, наружная поверхность шире. Перед сборкой проверьте парный стык на обрезках.';
 function segBlanks(z,q,only){
   if(only)return z.parts.map(f=>[f.name,1,f.w,f.hgt]);
   const rows=z.parts.map(f=>[f.id,f.name,[f.w,f.hgt].map(segDim).join(' × '),
    f.outer.map(e=>segDim(e.angle)+'°').join(' / '),f.outer.map(e=>e.to).join(' / ')]);
   const extra=z.parts.flatMap(f=>f.trim.map(e=>[f.id,e.to,segDim(e.length),segDim(e.angle)+'°']));
   const holes=z.parts.flatMap(f=>f.holes.map(g=>['№ '+f.id+' · '+g.part,holeDim29(g),segDim(g.x),segDim(g.y)]));
   return (z.installed?'<h3>Отверстия на деталях</h3>':'<h3>Фасад · № 1</h3>')+table(['Отверстие',q.contour29?'Контур':'Ø выреза','X центра','Y центра'],holes)+
     (q.vent?'<p>Труба внутри '+Tube29.text(q,segDim)+' мм, длина с фасадом '+segDim(q.pl)+' мм. Сверьте вырез с наружным контуром.</p>':'')+
     (q.mount==='flush'?'<p>Выборка под фланец '+(q.contour29?Frame29.sizes(q.contour29.frame,segDim):'Ø '+segDim(q.diam))+' мм, глубина '+segDim(q.flange)+' мм.</p>':'')+
     '<h3>Кромки'+(z.pyramid?'':' · '+z.N+' секторов до среза')+'</h3><p>'+segInfo(z)+'</p><p>'+segGuide+'</p><p>'+segWarnings(z)+'</p>'+
     table(['№','Деталь','Заготовка','Углы по внешнему контуру','Соседние №'],rows)+
     (extra.length?'<h3>Дополнительные подрезки с внутренней стороны</h3>'+table(['Деталь','Сосед','Кромка, мм','Запил'],extra):'')+
     '<p>Точные координаты и длины всех кромок доступны в CSV. Для разметки выгрузите SVG 1:1 нужной детали. Печатный лист A4 служит для сверки.</p>'
 }
 function segOutline(f,k,labels){
   let body='<polygon points="'+f.outer.map(segPt).join(' ')+'" fill="'+(labels?'#e7f6f3':'none')+'" stroke="#105560" stroke-width="'+(labels?1.8/k:.22)+'"/>'+
     '<polygon points="'+f.inner.map(segPt).join(' ')+'" fill="none" stroke="#71878c" stroke-dasharray="'+(labels?5/k+' '+3/k:'4 2')+'" stroke-width="'+(labels?1.2/k:.18)+'"/>';
   for(const g of f.holes){
     const x=segNum(g.x),y=segNum(g.y);
     if(g.shape){
       body+=punched29(g,x,y,1,labels?1.2/k:.2);
       body+='<path d="M'+(x-3)+' '+y+'h6M'+x+' '+(y-3)+'v6" stroke="#17334b" stroke-width="'+(labels?1.2/k:.2)+'"/>';
       continue
     }
     body+=holeSVG29(x,y,segNum(g.d),segNum(g.dy??g.d),'fill="white" stroke="#17334b" stroke-width="'+(labels?1.6/k:.22)+'"')+
       '<path d="M'+(x-3)+' '+y+'h6M'+x+' '+(y-3)+'v6" stroke="#17334b" stroke-width="'+(labels?1.2/k:.2)+'"/>';
     if(labels&&g.d*k>(g.dy&&g.dy!==g.d?128:68))body+='<text x="'+x+'" y="'+(y-9/k)+'" text-anchor="middle" fill="#18455a" font-size="'+13/k+'">'+holeDim29(g)+'</text>'
   }
   if(labels){
     const placed=[];
     f.outer.forEach(({x,y,length},i)=>{
       const b=f.outer[(i+1)%f.outer.length],dx=(b.y-y)/length,dy=(x-b.x)/length;
       let X,Y;
       for(const gap of [14,34,53]){
         X=(x+b.x)/2+dx*gap/k;Y=(y+b.y)/2+dy*gap/k;
         if(placed.every(p=>Math.hypot(X-p[0],Y-p[1])*k>19))break
       }
       placed.push([X,Y]);
       body+='<path stroke="#74a6a4" stroke-width="'+.85/k+'" d="M'+(x+b.x)/2+' '+(y+b.y)/2+' L'+X+' '+Y+'"/>'+
         '<circle cx="'+X+'" cy="'+Y+'" r="'+9.6/k+'" fill="#126c71"/><text x="'+X+'" y="'+(Y+4/k)+'" text-anchor="middle" font-weight="600" font-size="'+12/k+'" fill="white">'+(i+1)+'</text>'
     })
   }
   return body
 }
 function segTemplate(f){
   const w=Math.max(120,segNum(f.w+20)),h=segNum(f.hgt+37);
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'mm" height="'+h+'mm" viewBox="0 0 '+w+' '+h+'">'+
     '<title>IRIS · № '+f.id+' · '+f.name+' · наружная сторона</title><g transform="translate(10 10)">'+segOutline(f,1,false)+'</g>'+
     '<g font-size="3.3" font-family="sans-serif" fill="#163245"><text x="10" y="'+(h-17)+'">№ '+f.id+' · '+f.name+' · '+segNum(f.w)+' × '+segNum(f.hgt)+' мм</text>'+
     '<text x="10" y="'+(h-11)+'">Снаружи · пунктир внутри · сверить 100 мм</text>'+
     '<path stroke="#163245" stroke-width="0.2" d="M10 '+(h-8)+'v4m0 -2h100m0 -2v4"/></g></svg>'
 }
 function segCSV(z){
   const lines=['№;Деталь;Сторона;Кромка;X1;Y1;X2;Y2;Длина;Угол;Сосед;Толщина;Ширина;Высота;Отверстия'];
   for(const f of z.parts)for(const side of ['outer','inner'])f[side].forEach((a,i)=>{
     const b=f[side][(i+1)%f[side].length];
     const holes=f.holes.map(g=>{
       const c=g.shape,at='X '+segNum(g.x)+' Y '+segNum(g.y);
       if(!c)return at+' D '+segNum(g.d)+(g.dy&&g.dy!==g.d?' x '+segNum(g.dy):'');
       return at+' '+c.cut.kind+' '+Frame29.sizes(c.cut,segNum)+' A '+segNum(c.angle)+
        (g.flush?' rebate '+c.frame.kind+' '+Frame29.sizes(c.frame,segNum)+' depth '+segNum(g.flush):'')+
        (c.bolts.count?' drill D '+segNum(c.bolts.dia)+' XY '+Frame29.bolts(c,true).map(([x,y])=>segNum(g.x+x)+' '+segNum(g.y+y)).join(' | '):'')
     }).join(' / ');
     lines.push([f.id,f.name,side==='outer'?'наружная':'внутренняя',i+1,...[a.x,a.y,b.x,b.y,a.length,a.angle,a.to,z.t,f.w,f.hgt].map(segNum),holes].join(';'))
   });
   return '\ufeff'+lines.join('\r\n')+'\r\n'
 }
 function segSvg(w,h,body){
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" style="min-width:0!important;max-width:100%;height:auto" role="img" aria-label="Сегменты корпуса" font-family="Arial,sans-serif">'+body+'</svg>'
 }
 function segDrawing(f,w,h){
   const k=Math.min((w-130)/f.w,(h-126)/f.hgt);
   return '<g transform="translate('+((w-f.w*k)/2)+' '+((h-f.hgt*k)/2)+') scale('+k+')">'+segOutline(f,k,true)+'</g>'
 }
 function projectedDriver29(g,point){
   const [x,y]=point(0,0),[a,b]=point(1,0),[c,d]=point(0,1);
   return '<g transform="matrix('+[a-x,b-y,c-x,d-y,x,y].join(' ')+')">'+punched29(g,0,0,1,1.2)+'</g>'
 }
 function segProjection(z,rear,chosen,w,h){
   const sa=rear?-.59:.59,ca=(rear?-1:1)*Math.sqrt(1-sa*sa),se=rear?-.37:.37,ce=Math.sqrt(1-se*se);
   const eye=[sa*ce,-se,-ca*ce],axisX=[ca,0,sa],axisY=[sa*se,ce,-ca*se];
   const project=v=>[dot(v,axisX),dot(v,axisY)];
   const visible=z.parts.filter(f=>dot(f.n,eye)>1e-5);
   const all=visible.flatMap(f=>f.xyz.map(project));
   const [[x0,x1],[y0,y1]]=[0,1].map(i=>[Math.min(...all.map(v=>v[i])),Math.max(...all.map(v=>v[i]))]);
   const k=Math.min((w-24)/(x1-x0),(h-26)/(y1-y0));
   const P=v=>{const [x,y]=project(v);return [w/2+k*(x-(x0+x1)/2),h/2+k*(y-(y0+y1)/2)]};
   let body='';
   for(const f of visible){
     const [x,y]=P(centre(f.xyz)),pts=f.xyz.map(P),shade=dot(f.n,eye);
     const color=f.id===chosen?'#f8aa58':f.name==='Фасад'?'#9ddcd4':'hsl(187,30%,'+(51+shade*29)+'%)';
     body+=(chosen?'<g data-face29="'+f.id+'" style="cursor:pointer"><title>№ '+f.id+' · '+f.name+'</title>':'')+'<polygon points="'+pts.map(v=>v.map(segNum).join(',')).join(' ')+'" fill="'+color+'" stroke="#275666" stroke-width=".85"/>';
     for(const g of f.holes){
       if(g.shape){
         body+=projectedDriver29(g,(x,y)=>P(plus(plus(f.origin,f.u,g.x+x),f.v,g.y+y)));continue
       }
       const circle=Array.from({length:64},(_,i)=>{
         const phi=i*Math.PI/32;
         return P(plus(plus(f.origin,f.u,g.x+g.d*Math.cos(phi)/2),f.v,g.y+(g.dy??g.d)*Math.sin(phi)/2)).map(segNum).join(',')
       });
       body+='<polygon points="'+circle.join(' ')+'" fill="#f7fcfc" stroke="#31747a"/>'
     }
     const labelW=(String(f.id).length*3.5+1),room=pts.every(([a,b],i)=>{
       const [c,d]=pts[(i+1)%pts.length],dx=c-a,dy=d-b;
       return Math.abs(dx*(y-b)-dy*(x-a))>labelW*Math.abs(dy)+6*Math.abs(dx)
     });
     if(room&&shade>.18)body+='<text text-anchor="middle" fill="#103948" font-size="12" font-weight="bold" x="'+x+'" y="'+(y+4)+'">'+f.id+'</text>';
     if(chosen)body+='</g>'
   }
   return body
 }
 function segAxon(z){
   return segSvg(960,404,'<rect width="960" height="404" fill="#f7fbfc"/>'+[false,true].map((rear,i)=>
     '<g transform="translate('+(480*i)+' 0)"><text x="14" y="24" font-size="16" fill="#124b58">'+(rear?'Сзади и снизу':'Фасад и крышка')+'</text><g transform="translate(0 26)">'+segProjection(z,rear,0,480,370)+'</g></g>').join(''))
 }
 function segSheet(z){
   const front=z.parts.find(f=>f.holes.some(g=>g.shape))||z.parts[0];
   const sample=z.parts.find(f=>f!==front&&f.holes.length)||z.parts.find(f=>f!==front&&f.band)||z.parts.find(f=>f!==front);
   return segSvg(960,416,[front,sample].map((f,i)=>'<g transform="translate('+(480*i)+' 0)">'+
     '<rect x="1" y="1" width="478" height="411" fill="white" stroke="#d6e5ea"/>'+
     '<text x="15" y="26" font-size="17" fill="#104654">№ '+f.id+' · '+f.name+' · '+segDim(f.w)+' × '+segDim(f.hgt)+' мм</text>'+
     '<g transform="translate(0 30)">'+segDrawing(f,480,372)+'</g></g>').join(''))
 }
 function segMark(f,a,w,fill){
   const point=({x,y})=>a.x===a.w?[a.left+x,a.top+y]:[a.left+a.w-y,a.top+x];
   const pts=f.outer.map(point),size=Math.min(w/52,Math.min(a.w,a.h)*.23);
   const mid=[0,1].map(k=>pts.reduce((s,v)=>s+v[k],0)/pts.length);
   return '<g><title>№ '+f.id+' · '+f.name+'</title><rect x="'+a.left+'" y="'+a.top+'" width="'+a.w+'" height="'+a.h+'" stroke="#a2aeb4" stroke-width="0.6" fill="#c6d1d6"/>'+
    '<polygon points="'+pts.map(v=>v.map(segNum).join(',')).join(' ')+'" stroke="#fff" stroke-width=".8" fill="'+fill+'"/>'+
    f.holes.map(g=>{const [x,y]=point(g),d=g.d,h=g.dy??d;
      if(g.shape)return punched29(g,x,y,1,w/1200,a.x!==a.w);
      return holeSVG29(x,y,a.x===a.w?d:h,a.x===a.w?h:d,'fill="#fff" fill-opacity=".72"')}).join('')+
    '<text fill="white" stroke="#153941" stroke-width="'+size*.15+'" paint-order="stroke" text-anchor="middle" dominant-baseline="middle" x="'+mid[0]+'" y="'+mid[1]+'" font-size="'+size+'">'+f.id+'</text></g>'
 }
 function segmentUI(bp,q){
   if(!segmented29(q))return;
   const why=cuttingError(q),N=q.shape29.segments||12;
   const row='display:flex;align-items:center;gap:8px;flex-wrap:wrap';
   const styles='display:block;width:min(100%,210mm);margin:12px auto 16px;line-height:1.55;border:1px solid var(--border20);border-radius:10px;padding:14px;font-size:13px';
   bp.insertAdjacentHTML('afterbegin','<section id="seg29" style="'+styles+'">'+
    '<div style="'+row+';justify-content:space-between"><strong style="font-size:17px">'+(planar29(q)?'Раскрой по граням':'Раскрой по сегментам')+'</strong>'+
    '<label style="'+row+'">Секторов по окружности <select id="segCount29" style="width:auto">'+segmentCases.map(n=>'<option value="'+n+'" '+(n===N?'selected':'')+'>'+n+'</option>').join('')+'</select></label></div>'+
    (why?'<p class="cuts20warn">'+esc(why)+'</p>':'<p id="segInfo29" role="status" style="margin:8px 0"></p>'+
      '<div style="'+row+'"><button id="segPrev29" class="outline" aria-label="Предыдущая деталь">Назад</button><select id="segPart29" aria-label="Деталь" style="max-width:48%;width:auto"></select>'+
      '<button id="segNext29" class="outline" aria-label="Следующая деталь">Далее</button><button id="segSvg29" class="outline" style="margin-left:auto">Деталь SVG · 1:1</button><button id="segCsv29" class="outline">Все кромки CSV</button></div>'+
      '<div id="segDetail29"></div><details><summary style="cursor:pointer">Как читать чертёж</summary>Нажмите на грань модели или выберите её по номеру. '+segGuide+' Сплошная линия — наружная сторона, пунктир — внутренняя. На шаблоне проверьте контрольные 100 мм.</details>'+
      '<p id="segWarn29" style="margin:7px 0 0;font-size:12px"></p>')+'</section>');
   if(planar29(q))$('segCount29').closest('label').remove();
   else $('segCount29').onchange=e=>{
     const n=Number(e.target.value);
     if(!segmentCases.includes(n)||n===N)return;
     const next={...p,shape29:{...p.shape29,segments:n}};
     if(next.shape29.cuts29){
       const why=segmentError(next);
       if(why){e.target.value=N;notify(why);return}
     }
     remember();p=next;d21LastKey=null;render();
     if($('blueprint')&&sheet==='drawing')d21Render()
   };
   if(why)return;
   const z=segmentPlan(q),select=$('segPart29');
   $('segInfo29').textContent=segInfo(z);$('segWarn29').textContent=segWarnings(z);
   select.innerHTML=z.parts.map(f=>'<option value="'+f.id+'">№ '+f.id+' · '+f.name+'</option>').join('');
   const selected=()=>z.parts[select.selectedIndex];
   const detail=()=>{
     const f=selected();
     const listing=(edges,side)=>table([side,'Длина, мм','Запил','Сосед','X, мм','Y, мм'],edges.map((e,i)=>[i+1,segDim(e.length),segDim(e.angle)+'°','№ '+e.to,segDim(e.x),segDim(e.y)]));
     const rear=dot(f.n,[.59*Math.sqrt(1-.37**2),-.37,-Math.sqrt((1-.59**2)*(1-.37**2))])<0;
     $('segDetail29').innerHTML='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr));gap:7px;margin:9px 0;text-align:center">'+
       '<div style="background:#f7fbfc;border-radius:6px;color:#114459">№ '+f.id+' · '+(rear?'вид сзади':'вид спереди')+segSvg(392,291,segProjection(z,rear,f.id,392,291))+'</div>'+
       '<div style="background:white;border-radius:6px;color:#114459">Заготовка '+segDim(f.w)+' × '+segDim(f.hgt)+' мм'+segSvg(392,291,segDrawing(f,392,291))+'</div></div>'+
       '<div style="overflow:auto;max-height:270px">'+listing(f.outer,'Кромка')+'<details><summary style="cursor:pointer">Внутренний контур'+(f.trim.length?' · есть дополнительные подрезки':'')+'</summary>'+listing(f.inner,'Кромка')+'</details></div>'+
       (f.holes.length?'<p>Вырезы от левого верхнего угла заготовки, мм · '+f.holes.map(g=>holeDim29(g)+' (X '+segDim(g.x)+', Y '+segDim(g.y)+')').join(' · ')+'</p>':'')
   };
   $('segDetail29').onclick=e=>{
     const node=e.target.closest('[data-face29]');
     if(node){select.value=node.dataset.face29;detail()}
   };
   select.onchange=detail;
   const move=step=>{select.selectedIndex=(select.selectedIndex+step+z.parts.length)%z.parts.length;detail()};
   $('segPrev29').onclick=()=>move(-1);$('segNext29').onclick=()=>move(1);
   $('segSvg29').onclick=()=>download('IRIS-деталь-'+selected().id+'.svg',segTemplate(selected()),'image/svg+xml');
   $('segCsv29').onclick=()=>download('IRIS-кромки.csv',segCSV(z),'text/csv;charset=utf-8');
   detail()
 }

 // Exterior assembly edges, in mm. Never measure an inset strip, a
 // triangulation chord or an air-cavity percentage as an outside edge.
 function edgeDimensions(q){
   const a=calc(q);
   if(!a||q.shape29.cuts29||(!a.sec&&!pyramids.has(a.kind))||
      ['wedge','front','twin'].includes(a.kind))return null;
   const m=model(q),groups=[],eps=1e-6;
   const lo=[0,1,2].map(k=>Math.min(...m.verts.map(v=>v[k])));
   const hi=lo.map((_,k)=>Math.max(...m.verts.map(v=>v[k])));
   function edge(from,to,strip){
     const delta=minus(to,from),mm=Math.hypot(...delta);
     if(!(mm>eps))return;
     const axis=delta.findIndex((_,i)=>delta.every((v,k)=>i===k||Math.abs(v)<eps));
     let group=groups.find(g=>g.axis===axis&&Math.abs(g.mm-mm)<eps);
     if(!group){
       group={mm,axis,strip,lines:[]};
       groups.push(group)
     }
     group.lines.push({from,to})
   }
   if(a.sec){
     const [left,right]=m.faces.filter(f=>f.cap!=null).map(f=>f.pts);
     for(const ring of [left,right])ring.forEach((v,i)=>edge(v,ring[(i+1)%ring.length],i));
     left.forEach((v,i)=>edge(v,right[i],null))
   }else{
     // Offset pyramid planes can meet in a short ridge, not a point.
     for(const {pts} of m.faces)pts.forEach((v,i)=>edge(v,pts[(i+1)%pts.length],null))
   }
   // Keep missing overall spans explicitly separate from panel edges.
   for(let axis=0;axis<3;axis++){
     const mm=hi[axis]-lo[axis];
     if(mm>eps&&!groups.some(g=>g.axis===axis&&Math.abs(g.mm-mm)<eps))
       groups.push({axis,mm,span:true,lines:[]})
   }
   return {groups,lo,hi,plan:a.sec?.plan}
 }
 // Millimetres in the assembled exterior section [Z,Y]. Values already
 // include the offset of BOTH adjoining planes at each mitre.
 function wedgeEdges(q){
   if(!active(q)||!['wedge','front','twin'].includes(q.shape29.kind))return null;
   const b=calc(q)?.sec;
   if(!b||b.plan||b.outer.length!==4)return null;
   const edge=(i,j)=>({from:b.outer[i],to:b.outer[j],length:b.strips[i].L});
   return {top:edge(0,1),bottom:edge(2,3)}
 }
 const en12=()=>globalThis.irisLanguage?.english;
 function drillIssue(q){
   if(!active(q)||q.contour29||!calc(q)?.sec)return '';
   if(!(q.cut>0))return en12()?'Sketch only. Enter the driver cutout diameter in Driver before cutting.':
     'Эскиз. Укажите диаметр выреза в разделе «Динамик» перед раскроем.';
   if(q.cut>q.diam||q.dims?.c>0&&Math.abs(q.dims.c-q.cut)>1e-6)
     return en12()?'Check the cutout and flange diameters.':'Проверьте диаметры выреза и фланца.';
   if(!wedgeEdges(q))return '';
   const s=mount(q);
   if(!s)return en12()?'Select a mounting face.':'Выберите монтажную грань.';
   // Unlike the visual basket proxy, use only the specified through bore.
   // The support distance to each interior half-space is affine in depth,
   // so both ends bound the full cylinder, also at sloping mitres.
   for(const d of Drivers29.all(q))for(const face of model(q).faces){
     if(face===s.face)continue;
     const n=face.n,r=q.cut/2*Math.hypot(dot(n,s.u),dot(n,s.v));
     for(const z of [0,q.t]){
       const margin=dot(n,minus(face.pts[0],s.point(d.x,d.y,z)))-q.t-r;
       if(margin<=1e-7)return en12()?'Driver cutout touches or crosses a joint. Move the centre or check the cutout.':
         'Вырез динамика касается стыка или пересекает его. Сместите центр или проверьте диаметр выреза.'
     }
   }
   return ''
 }
 function cuttingError(q){return pairedHead(q)?Isobaric29.blocked(q):drillIssue(q)||layoutError(q)}
 function layoutError(q){
   if(segmented29(q))return segmentError(q);
   const a=calc(q);
   if(!a?.exact)return 'Для этой поверхности раскрой нужно подготовить в САПР. Прямоугольные детали исключены.';
   const f=fit({...q});if(f)return f;
   if(q.vent&&q.slot)return en12()?'Slot sketch only. Check joints and duct boards in CAD before cutting.':'Щель · эскиз без раскроя. Проверьте стыки и детали канала в САПР.';
   if(q.vent&&Dock26.active(q))return 'Для раскроя скоса с таким каналом нужна отдельная разметка. Доступны ЗЯ и прямая труба на фасаде.';
   if(q.stiffeners?.length)return 'Для рёбер проверьте длины по профилю боковины. Автоматический раскрой недоступен.';
   return ''
 }
 // Outside profile, flat strip dimensions and common drill coordinates.
 // With plan=true the extrusion axis is Y. Otherwise it is X.
 function cutGeometry29(q,b){
   const {w,h,d,t}=q,plan=!!b.plan;
   const width=(plan?h:w)-2*t,blank=plan?[w,d]:[d,h];
   const caps=plan?'Крышка и дно по контуру':'Боковины по контуру';
   const front=b.front??(plan?0:b.outer.length-1);
   const edge=i=>[b.outer[i],b.outer[(i+1)%b.outer.length]];
   const faces=new Map(),count=b.strips.length;
   // Use one reference orientation for every printout: the outer profile
   // order for plan strips, X and distance from the upper end for side
   // profiles. End plates retain the profile's two world coordinates.
   function ordered(i){
     const [a,z]=edge(i);
     return plan||a[1]<z[1]||a[1]===z[1]&&a[0]<z[0]?[a,z]:[z,a]
   }
   function drill(frame,g,label,diam,rim=0,diamY=diam,slot=false){
     const xyz=frame.point(g.x,g.y),{cap,strip}=frame.face;
     const isCap=cap!==undefined,i=isCap?count+cap:strip;
     let u,v,X,Y;
     if(isCap){
       [X,Y]=blank;[u,v]=plan?[xyz[0],xyz[2]]:[xyz[2],xyz[1]]
     }else{
       const [a,z]=ordered(i),L=b.strips[i].L;
       const along=((xyz[plan?0:2]-a[0])*(z[0]-a[0])+(xyz[plan?2:1]-a[1])*(z[1]-a[1]))/L;
       [X,Y]=plan?[L,width]:[width,L];
       [u,v]=plan?[along,xyz[1]-t]:[xyz[0]-t,along]
     }
     if(!faces.has(i))faces.set(i,{i,w:X,h:Y,holes:[],cap:isCap,frame,
       name:frame.name+' · № '+(i+1),profile:isCap?b.outer:[[0,0],[X,0],[X,Y],[0,Y]]});
     if(rim&&q.contour29){
       const a=point(i,0,0),ex=minus(point(i,1,0),a),ey=minus(point(i,0,1),a);
       const shape=Frame29.remap(q.contour29,dot(ex,frame.u),dot(ey,frame.u),dot(ex,frame.v),dot(ey,frame.v));
       faces.get(i).holes.push({u,v,label,diam:shape.cut.w,diamY:shape.cut.h,shape,flush:q.mount==='flush'?q.flange:0})
     }else faces.get(i).holes.push({u,v,label,diam,diamY,rim,...(slot?{slot:true}:{})})
   }
   const head=mount(q);
   drill(head,q,'Динамик',q.cut,q.diam);
   Drivers29.extra(q).forEach((a,i)=>drill(head,a,'Динамик '+(i+2),q.cut,q.diam));
   if(q.vent&&q.ports20?.length&&multi20(q)){
     for(const t of tubes20(q))drill(mount(tubeOn(q,t),true),{x:t.px,y:t.py},'Порт №'+t.tubeId28,Bell29.bore(t))
   }else if(q.vent&&q.slot)drill(mount(q,true),{x:q.px,y:q.py},'Щель',q.sw,0,q.sh,true);
   else if(q.vent)drill(mount(q,true),{x:q.px,y:q.py},'Порт',Bell29.bore(q),0,Bell29.bore(q,true));
   function point(i,u,v){
     if(i>=count)return plan?[u,i===count?0:h,v]:[i===count?0:w,v,u];
     const [a,z]=ordered(i),s=(plan?u:v)/b.strips[i].L;
     const x=a[0]+s*(z[0]-a[0]),y=a[1]+s*(z[1]-a[1]);
     return plan?[x,t+v,y]:[t+u,y,x]
   }
   return {plan,width,blank,caps,front,faces,edge,point}
 }
 function panels(q,only){
   const why=only||pairedHead(q)?cuttingError(q):layoutError(q);
   if(why)return only?[]:'<p>'+esc(why)+'</p>';
   if(segmented29(q))return segBlanks(segmentPlan(q),q,only);
   const b=calc(q).sec,{plan,width,blank,caps,faces,front}=cutGeometry29(q,b);
   const f=n=>fmt(n,2),rows=b.strips.map(r=>plan?[r.name,1,r.L,width]:[r.name,1,width,r.L]);
   rows.push([caps,2,...blank]);
   if(only)return rows;
   const strips=b.strips.map((r,i)=>[esc(r.name),(i+1)+' → '+((i+1)%b.outer.length+1),f(width),f(r.L),f(r.l),f(r.start)+'° / '+f(r.end)+'°']);
   const vertices=b.outer.map(([x,y],i)=>[i+1,f(x),f(y)]);
   const holes=[...faces.values()].flatMap(r=>r.holes.map(g=>[
     r.name,g.label,g.shape?mountingLabel29(g.shape,f):g.diam?f(g.diam)+(g.diamY!==g.diam?' × '+f(g.diamY):''):(en12()?'Not specified':'Не задан'),f(g.u),f(g.v)]));
   return table(['Полоса','Вершины','Ширина','Снаружи','Внутри','Скосы'],strips)+
     '<p>По одной полосе толщиной '+f(q.t)+' мм между '+(plan?'крышкой и дном':'боковинами')+'. Номер полосы совпадает с начальной вершиной. Скосы заданы в порядке обхода от начала к концу полосы. Стыки на ус. Проверьте диапазон наклона пилы от прямого реза.</p>'+
     '<p>'+caps+' · две заготовки '+blank.map(f).join(' × ')+' мм. Выпилить по наружным вершинам профиля, торцы прямые.</p>'+
     table(plan?['Вершина','X от левого края, мм','Z от фасада, мм']:['Вершина','Z от фасада, мм','Y от верха, мм'],vertices)+
     '<p>Детали пронумерованы как на карте раскроя. '+
     (plan?'Полосы. U от первой вершины ко второй, V от верхнего края. На крышке и дне U = X, V = Z.':
       'Полосы. U от левой кромки по X, V от верхнего края вдоль панели. На горизонтальной панели V от фасада. На боковинах U = Z, V = Y.')+'</p>'+
     table(['Деталь','Отверстие','Вырез, мм','U, мм','V, мм'],holes)+
     (q.vent?'<p>Труба внутри '+Tube29.text(q,f)+' мм, длина с фасадом '+f(q.pl)+' мм. Проверьте наружный контур перед резкой.</p>':'')+
     (q.mount==='flush'?'<p>Выборка под фланец '+(q.contour29?Frame29.sizes(q.contour29.frame,f):'Ø '+f(q.diam))+' мм, глубина '+f(q.flange)+' мм.</p>':'')
 }
 function sheet(q){
   if(segmented29(q)&&!cuttingError(q))return segSheet(segmentPlan(q));
   const a=calc(q),b=a?.sec,why=layoutError(q),f=n=>fmt(n,2);
   const label=(x,y,s,size=15)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="#214557">'+esc(String(s))+'</text>';
   let body='<rect x="1" y="1" width="958" height="552" fill="#fbfdff" stroke="#a9bccb"/>';
   const pairEN=pairedHead(q)&&en12();
   if(pairEN)body+=label(20,30,'Rear wedge · sealed · '+[q.w,q.h,q.d].map(f).join(' × ')+' mm · '+fmt(a.L,3)+' L gross',18);
   else body+=label(20,30,(a?.name||'Корпус')+'  ·  '+(q.vent?'ФИ':'ЗЯ')+'  ·  '+[q.w,q.h,q.d].map(f).join(' × ')+' мм'+(a?'  ·  '+fmt(a.L,3)+' л до вычетов':''),18);
   if(b&&!why){
     const {plan,faces,blank,front}=cutGeometry29(q,b),[W,H]=blank;
     const edges=wedgeEdges(q),seams=[];
     const slot=418/faces.size;
     let top=65;
     for(const face of faces.values()){
       const k=Math.min(410/face.w,(slot-50)/face.h),X=31,Y=top+17;
       body+=label(X,top,(pairEN?'Front':face.name)+'  ·  '+f(face.w)+' × '+f(face.h),14);
       body+='<polygon points="'+face.profile.map(([u,v])=>[X+u*k,Y+v*k].join(',')).join(' ')+'" stroke="#205270" fill="#edf6fb"/>';
       for(const g of face.holes){
         const x=X+k*g.u,y=Y+k*g.v;
         const C=(diam,dash)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(diam*k/2)+'" stroke="#135879" fill="'+(dash?'none':'#fff')+'" stroke-dasharray="'+(dash?'5 3':'none')+'"/>';
         if(g.shape){body+=punched29(g,x,y,k,1.2);continue}
         if(g.rim){
           body+=C(g.rim,true);
           // A surface-mounted rim can rest on an adjoining end board.
           // Keep the entire dashed footprint in the same strip coordinates.
           if(edges&&!face.cap&&q.mount==='front'){
             const over=g.rim/2-Math.min(g.u,face.w-g.u);
             if(over>1e-6)seams.push(over)
           }
         }
         if(g.diam)body+=g.diam===g.diamY?C(g.diam,false):'<ellipse cx="'+x+'" cy="'+y+'" rx="'+g.diam*k/2+'" ry="'+g.diamY*k/2+'" stroke="#135879" fill="#fff"/>';
         body+='<path stroke="#086965" d="M'+(x-5)+' '+y+'h10M'+x+' '+(y-5)+'v10"/>';
       }
       body+=label(X,Y+face.h*k+18,pairEN?'U right · V down':face.cap?(plan?'U = X · V = Z':'U = Z · V = Y'):'U вправо · V вниз',13);
       top+=slot
     }
     const k=Math.min(389/W,367/H);
     const point=([x,y])=>[522+k*x,99+k*y];
     const polygon=(arr,color)=>'<polygon points="'+arr.map(x=>point(x).join(',')).join(' ')+'" fill="'+color+'" stroke="#175265" stroke-width="1.5"/>';
     body+=label(505,65,pairEN?'Side · Z right, Y down':plan?'Крышка и дно  ·  X вправо, Z вниз':'Боковина  ·  Z вправо, Y вниз')+polygon(b.outer,'#b3d4d7')+polygon(b.inner,'white');
     b.outer.forEach((v,i)=>{const [x,y]=point(v);body+=label(x+(v[0]<W/2?-19:7),y+5,i+1)});
     if(edges){
       const depth=(edge,dy)=>{
         const [u,v]=point(edge.from),[x]=point(edge.to);
         return '<text x="'+(u+x)/2+'" y="'+(v+dy)+'" text-anchor="middle" font-size="14" fill="#214557">'+f(edge.length)+(en12()?' mm':' мм')+'</text>'
       };
       body+=depth(edges.top,-8)+depth(edges.bottom,18)
     }
     body+=label(31,505,en12()?'Flat panel · solid = cutout, dashed = flange. Thickness '+f(q.t)+' mm.':
       'Развёртка · сплошная линия — вырез, пунктир — фланец. Толщина '+f(q.t)+' мм.',14);
     if(seams.length)body+=label(31,525,en12()?'Flange overlap onto side panel up to '+f(Math.max(...seams))+' mm. Check fixing points.':
       'Заход фланца на боковину до '+f(Math.max(...seams))+' мм. Проверьте крепёж.',14);
     const issue=drillIssue(q);
     if(issue)body+='<g font-weight="bold">'+label(31,545,issue,14)+'</g>';
   }else if(b&&q.vent&&q.slot&&!fit({...q})&&mount(q,true)?.id==='front'){
     // Dimensional reference only. No panel export without validated joints.
     const face=cutGeometry29(q,b).faces.get(b.front),hole=face?.holes.find(h=>h.slot);
     body+=label(30,68,why,16);
     if(hole){
       const k=Math.min(850/face.w,320/face.h),x=(960-k*face.w)/2;
       body+='<g transform="translate('+x+' 92) scale('+k+')" fill="#e0eef1" stroke="#1d5268" stroke-width="'+1.5/k+'">'+
        '<rect width="'+face.w+'" height="'+face.h+'"/><rect data-slot17="front" x="'+(hole.u-q.sw/2)+'" y="'+(hole.v-q.sh/2)+'" width="'+q.sw+'" height="'+q.sh+'" fill="#1e5361"/></g>';
       body+=label(30,460,(en12()?'Front · slot only, mm':'Фасад · только щель, мм')+' · '+f(q.sw)+' × '+f(q.sh)+' · L '+f(q.pl),18);
       body+=label(30,495,(en12()?'Centre from upper left on flat panel':'Центр от левого верхнего угла развёртки')+' · U '+f(hole.u)+' · V '+f(hole.v),16)
     }
   }else body+=label(30,110,why||'Нет сечения для раскроя.');
   return '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="554" viewBox="0 0 960 554">'+body+'</svg>'
 }
 function cutMark(q,a,w,fill){
   if(segmented29(q))return segMark(segmentPlan(q).parts[a.idx-1],a,w,fill);
   const b=calc(q)?.sec;
   if(!b||cuttingError(q))return '';
   const i=a.idx-1,{faces}=cutGeometry29(q,b),face=faces.get(i);
   const cap=i>=b.strips.length;
   if(!cap&&!face)return '';
   const turn=a.x!==a.w,move=([x,y])=>turn?[a.left+a.w-y,a.top+x]:[a.left+x,a.top+y];
   const poly=cap?b.outer:face.profile,points=poly.map(move);
   const center=[0,1].map(k=>points.reduce((s,v)=>s+v[k],0)/points.length);
   const size=Math.min(w/31,Math.min(a.w,a.h)*.39);
   const holes=(face?.holes||[]).map(h=>{
     const [x,y]=move([h.u,h.v]),dx=(turn?h.diamY:h.diam)/2,dy=(turn?h.diam:h.diamY)/2;
     if(h.shape)return punched29(h,x,y,1,w/1200,turn);
     return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+dx+'" ry="'+dy+'" fill="#fff" stroke="#18455b" stroke-width="'+w/1200+'"/>'
   }).join('');
   const shape=cap?'<polygon points="'+points.map(v=>v.join(',')).join(' ')+'" stroke="#eef8fa" stroke-width="'+w/1000+'" fill="'+fill+'"/>':'';
   return '<g><title>№ '+a.idx+' · '+esc(face?.name||a.name)+'</title><rect x="'+a.left+'" y="'+a.top+'" width="'+a.w+'" height="'+a.h+'" stroke="#748591" stroke-width="'+w/1200+'" stroke-dasharray="7 6" fill="'+(cap?'#c6d1d6':fill)+'"/>'+
    shape+holes+'<text fill="#163249" stroke="#ffffff" stroke-width="'+size*.07+'" paint-order="stroke" text-anchor="middle" dominant-baseline="middle" x="'+center[0]+'" y="'+center[1]+'" font-size="'+size+'">'+a.idx+'</text></g>'
 }
 function axon(q){
   if(segmented29(q)&&!cuttingError(q))return segAxon(segmentPlan(q));
   const b=calc(q)?.sec,{w,h,d,t}=q;
   let body='<rect x="1" y="1" width="958" height="400" fill="#fff" stroke="#abc2d1"/>';
   if(b&&!layoutError(q)){
     const {plan,front,faces,point,edge}=cutGeometry29(q,b);
     const panels=[...faces.values()],slot=940/panels.length;
     const polygon=(pts,fill,stroke='#205270',dash='none')=>'<polygon points="'+pts.map(x=>x.join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-dasharray="'+dash+'"/>';
     panels.forEach((face,j)=>{
       // Place the eye outside the drilled face, including a lid or end cap.
       const {n,u,v}=face.frame;
       // Keep the lid above the front as in 3D. Project the same world
       // vertices and drill points, never the flat template or bounding box.
       const lid=face.frame.id==='top'&&wedgeEdges(q);
       const view=lid?unit([.63,-.85,-1]):unit(plus(plus(n.map(x=>-x),u,.39),v,-.31));
       const axis=lid?unit([-view[2],0,view[0]]):unit(plus(u,view,-dot(u,view)));
       const up=lid?unit(plus([0,1,0],view,-view[1])):unit(plus(plus(v,view,-dot(v,view)),axis,-dot(v,axis)));
       const uv=v=>[dot(v,axis),dot(v,up)],m=model(q),points=m.verts.map(uv);
       const bounds=[0,1].map(k=>[Math.min(...points.map(p=>p[k])),Math.max(...points.map(p=>p[k]))]);
       const scale=Math.min(...bounds.map(([a,b],k)=>(k?310:slot-47)/(b-a)));
       const P=p=>uv(p).map((x,k)=>(k?212:10+slot*(j+.5))+(x-(bounds[k][0]+bounds[k][1])/2)*scale);
       const caption=lid?(en12()?'Assembly view · ':'Проекция сборки · '):'';
       body+='<text x="'+(30+slot*j)+'" y="32" font-size="16" fill="#214557">'+caption+esc(face.name)+'</text>';
       for(const board of m.faces)if(dot(board.n,view)>1e-6){
         body+=polygon((board.cover||board.pts).map(P),'#91bac6');
         body+=polygon(board.pts.map(P),board===face.frame.face?'#edf6fb':'#bdd7e5')
       }
       for(const g of face.holes){
         if(g.shape){body+=projectedDriver29(g,(x,y)=>P(point(face.i,g.u+x,g.v+y)));continue}
         const ring=(x,y=x)=>Array.from({length:72},(_,k)=>{
           const theta=Math.PI*k/36;
           return P(point(face.i,g.u+x*Math.cos(theta)/2,g.v+y*Math.sin(theta)/2))
         });
         if(g.rim)body+=polygon(ring(g.rim),'none','#155477','4 3');
         if(g.diam)body+=polygon(ring(g.diam,g.diamY),'#467e90','#155477')
       }
     })
   }else body+='<text x="44" y="100" font-size="18">Проверьте условия раскроя. См. модель в 3D.</text>';
   return '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="404" viewBox="0 0 960 404">'+body+'</svg>'
 }

 return {active,calc,tubeOn,tubeIssue,tubeScope,edgeDimensions,wedgeEdges,drillIssue,raw,raster,draw,fit,apply,cutFor,propose,issues,cuttingError,panels,section,sheet,axon,start,cutMark,curved,planar29,segmented29,segmentPlan,segmentUI,
   projection,model,hull,outline,mount,cutGeometry29,identify,projected,targets,place,portMessage,wallFailure17,slotMode17,separation,distanceAxes,depthLimit,portReach,mountingData,solverSnapshot,motorClearance,invalidChange,surfaceMode,padLayout,padHoles,padTemplate,supportsPad:q=>T.padKinds.has(q.shape29?.kind)};
})();
window.irisShape29=shape29;

function openSolid18(insert=false){
 if(p.bp22)return bp22Blocked();
 const T=solidTools18(),{catalog,check}=T;
 const before=shape29.active(p)?shape29.start(p):{kind:'box',w:p.w-2*p.t,h:p.h-2*p.t,d:p.d-2*p.t,
   vent:!!p.vent,a:60,n:7,sx:50,sy:43,sz:50,px:50,py:75,pz:50,plane:2,slice:50,grid:0};
 // A legacy saved experiment may supply the mesh but never override the
 // active alignment, an installed shape or the current driver's parameters.
 const start={...(!shape29.active(p)&&p.solid18?T.clean(p.solid18):before),vent:insert?.alignment??!!p.vent};
 let s={...start},source=p,mesh,az=.58,el=.38,drag,lastCAD=start.cad||p.solid18?.cad;
 let proposal=[],manual=!!s.pad,canApply=false,reading=false,failed=false;
 const opt=(items)=>items.map(([k,label])=>'<option value="'+k+'">'+label+'</option>').join('');
 const canvas=(id,H,label)=>'<canvas width="1120" height="'+2*H+'" id="so'+id+'" aria-label="'+label+'" role="img"></canvas>';
 const num=k=>'<label class="sNum"><span></span><input id="so'+k+'" type="number" step="any"></label>';
 const dialog=lab18('Выбор формы','',
 '<div id="so18"><div class="i18grid"><div class="i18card">'+
 '<div class="i18row"><h2>Воздушная полость</h2><select aria-label="Форма" id="sokind">'+opt(Object.entries(catalog))+'</select><select id="sovent" aria-label="Оформление"><option value="0">ЗЯ</option><option value="1">ФИ</option></select></div>'+
 '<div class="sInputs">'+['w','h','d','a','n'].map(num).join('')+'</div>'+
 '<details id="soimport"><summary>Загрузить твёрдое тело из САПР · STEP / STL</summary><div class="i18row">'+
 '<label>Тело <select id="sowalls"><option value="0">Воздух полости</option><option value="1">Стенки с полостью</option></select></label>'+
 '<label>Единицы файла <select id="sounit"><option value="1">мм</option><option value="10">см</option><option value="1000">м</option><option value="25.4">дюймы</option></select></label>'+
 '<input type="file" id="sofile" accept=".stl,.step,.stp" aria-label="Выбрать STL / STEP"></div>'+
 '<label id="soPartLabel" hidden>Оболочка STEP <select id="soPart"></select></label> <span id="soUnitNote"></span>'+
 '<p class="i18note">STEP · выберите одну полость с плоскими гранями без отверстий и прямыми рёбрами. Единицы СИ берутся из файла. Для криволинейных поверхностей экспортируйте STL.</p>'+
 '<p class="i18note">Сначала задайте тело и единицы, затем выберите файл. Для воздуха нужна одна замкнутая поверхность. Для стенок нужны две вложенные оболочки, будет взята внутренняя. В САПР закройте отверстия, исключите самопересечения и пересечения оболочек. Проверяются рёбра, обход граней, связность у вершин и базовые признаки вложенности. Полный контроль пересечений остаётся в САПР. До 30 000 граней, 16 МБ, ASCII или binary. В проекте сохраняется сетка внутренней поверхности в мм.</p><div id="sofileerror" role="alert" class="i18warn"></div></details>'+

 canvas('preview',252,'Трёхмерная геометрия полости')+
 '<div class="i18note" id="sopreviewNote"></div>'+
 '<div class="i18row soInstall"><span id="sosize" class="i18note"></span>'+
 '<button id="sofitSize" hidden>Исправить</button><button id="soapply29" class="i18primary" disabled>Применить к коробу</button></div>'+
 '<div id="sofit29" role="status"></div><div id="sostate" class="i18note" role="status"></div>'+
 '<label id="soBareOption" hidden><input id="soBare" type="checkbox"> Только эскиз без монтажа и раскроя</label>'+
 '<div id="sopads" hidden style="margin:10px 0;padding:10px 12px;border:1px solid #6c98a657;border-radius:10px">'+
 '<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:650"><input id="sopadOn" type="checkbox" style="accent-color:#07837e;width:17px;height:17px;margin:0">Монтажная площадка</label>'+
 '<div class="i18note" id="sopadOff">Срежьте часть фасада под динамик и порт. Срез уменьшит внутренний объём.</div>'+
 '<div id="sopadSettings" hidden><label for="sopad" style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:8px;font-size:13px">Глубина среза <output id="sopadValue" style="font-weight:650"></output></label>'+
 '<input id="sopad" aria-label="Глубина среза в процентах" type="range" min="1" max="49" value="22" step="1" style="display:block;width:100%;margin:5px 0;accent-color:#07837e">'+
 '<div id="sopadVolume" role="status" style="font-size:13px;line-height:1.55"></div><div class="i18note" id="sopadSize"></div>'+
 '<div class="i18row" style="margin:7px 0 0"><button id="sopadAuto">Подобрать срез</button><button id="sopadSVG" disabled>Шаблон SVG · 1:1</button></div>'+
 '<div class="i18note" style="margin-top:5px">Сплошная линия — контур и вырезы, пунктир — фланцы. Сверьте отверстия по шаблону изготовителя.</div></div></div>'+
 '</div><div class="i18card">'+
 '<h2>АЧХ по объёму · оценка</h2><p id="soresult"></p>'+canvas('plot',164,'Расчётная АЧХ до и после')+
 '<div id="soab" class="i18note"></div><details><summary>Условия сравнения и метод</summary><p class="i18note" id="soparams"></p>'+
 '<p class="i18note">IRIS использует модель Тиля и Смолла. Из внутреннего объёма вычитаем вытеснение динамика, распорок и порта проекта. Эквивалентный объём учитывает наполнитель. Загружайте для АЧХ пустую полость до этих вычетов. Если они уже заложены в STL, потребуется скорректировать входные данные. График использует объём выбранной полости и параметры предлагаемого порта. Пространственные моды, дифракция и резонансы стенок в эту оценку не входят. График ограничен 200 Гц и ориентиром c/(2L), где L — наибольший габарит среди двух вариантов. Этот ориентир не гарантирует отсутствия низких мод сложной полости.</p>'+
 '<p class="i18note">Объём многогранника по ориентированным граням равен |Σ a·(b×c)|/6. Для тел вращения интегрируется площадь сечения. У капли радиус пропорционален √(1−x²)·(1−a·x), x от −1 до 1 по высоте. У яйца a = 0,32. Изогнутые поверхности на рисунке разбиты на треугольники. Список форм опирается на справку BassBox 6 Pro, Index. Размеры задают внутренние габариты.</p></details>'+
/*@iris:car*/ '<details id="soCompare"><summary>Подбор НЧ и мидбаса · ниша двери</summary></details>'+/*@iris:end*/
 '</div></div></div>');
 const $=id=>dialog.querySelector('#so'+id);
 const note=(id,msg)=>$(id).textContent=msg;
 const mm=x=>fmt(x,x<10?2:1),vec=a=>a.map(x=>mm(x)).join(' × '),xyz='XYZ';
 const other=['w','h','d','n','a'];
 function padFields(){
  $('pads').hidden=!T.padKinds.has(s.kind);
  $('padOn').checked=!!s.pad;
  $('padOff').hidden=!!s.pad;$('padSettings').hidden=!s.pad;
  $('pad').step=s.pad&&!Number.isInteger(s.pad)?'0.1':'1';$('pad').value=s.pad||22
 }
 function fields(){
  padFields();
  const dims=T.dimensions(s.kind),labels={w:'Ширина X, мм',h:'Высота Y, мм',d:'Глубина Z, мм',n:'Число граней'};
  if(dims.length<3&&!['square','cube'].includes(s.kind))labels.w='Диаметр, мм';
  if(s.kind==='regular')labels.w='Ø опис., мм';
  if(['square','cube'].includes(s.kind))labels.w='Сторона, мм';
  if(['regular','prism'].includes(s.kind))dims.push('n');
  labels.a={wedge:'Верх, %',front:'Верх, %',twin:'Верх, %',half:'Верх, %',trap:'Задник, %',corner5:'Остаток, %',bevel:'Срез ×2, %',slant:'Сдвиг ×2, %',taper:'Верх, %',frustum:'Ø вверху, %',drop:'Асимметрия, %',angled:'Мин. высота, %'}[s.kind];
  if(labels.a)dims.push('a');
  for(const k of other){
   const el=$(k);
   el.parentNode.hidden=!dims.includes(k);
   el.previousSibling.textContent=labels[k]||'';
   el.min=k==='a'?5:k==='n'?3:1;
   el.max=k==='a'?95:k==='n'?32:10000;
   el.step=k==='n'?1:'any';el.value=s[k];
  }
  const modelOption=$('kind').querySelector('[value="cad"]');
  modelOption.disabled=!lastCAD;modelOption.textContent=lastCAD?.step?'Модель STEP':'Модель STL';
  $('kind').value=s.kind;
  $('vent').value=+s.vent;
 }
 function context(id){
  const c=$(id).getContext('2d'),h=c.canvas.height/2;
  c.setTransform(2,0,0,2,0,0);c.fillStyle='#111f2f';c.fillRect(0,0,560,h);
  c.textAlign='left';c.fillStyle='#d5e0ec';c.font='13px Segoe UI, sans-serif';
  return c
 }
 let padProject=null,candidate=null;
 function preview(){
  const c=context('preview');if(!mesh)return;
  const {v,f,span}=mesh,L=Math.hypot(...span),size=Math.min(395/Math.hypot(span[0],span[2]),217/(span[1]*Math.abs(Math.cos(el))+Math.hypot(span[0],span[2])*Math.abs(Math.sin(el))));
  function rotate([x,y,z]){
   const u=x*Math.cos(az)+z*Math.sin(az),w=x*Math.sin(az)-z*Math.cos(az);
   return [u,-y*Math.cos(el)+w*Math.sin(el),y*Math.sin(el)+w*Math.cos(el)]
  }
  const pts=v.map(a=>rotate(a.map((x,i)=>(x-span[i]/2)*size)));
  shape29.raster(c,pts.map(([x,y,z])=>[x+280,y+124,z]),f);
  if(mesh.pad&&Math.cos(az)*Math.cos(el)>0){
   const outline=mesh.pad.loop.map(i=>pts[i]);
   c.beginPath();outline.forEach(([x,y],i)=>i?c.lineTo(x+280,y+124):c.moveTo(x+280,y+124));
   c.closePath();c.fillStyle='#307577';c.fill();c.strokeStyle='#8bf5d7';c.lineWidth=1.6;c.stroke();
   if(padProject){
    const t=padProject.t;
    for(const g of shape29.padHoles(padProject)){
     const loop=(diam,dash,dy=diam,outline=null,cx=0,cy=0)=>{
      c.setLineDash(dash);c.beginPath();
      for(let i=0;i<=80;i++){
       const angle=i*Math.PI/40;
       const [dx,dy1]=outline?Frame29.boundary({x:0,y:0,angle:g.shape.angle,outline},angle):[Math.cos(angle)*diam/2,Math.sin(angle)*dy/2];
       const [x,y]=rotate([(g.x+cx-t+dx-span[0]/2)*size,(span[1]/2-g.y-cy+t-dy1)*size,-span[2]/2*size]);
       if(i)c.lineTo(280+x,124+y);else c.moveTo(280+x,124+y)
      }
      if(!dash.length){c.fillStyle='#142d39';c.fill()}
      c.strokeStyle='#e2f9f8';c.lineWidth=1;c.stroke()
     };
     if(g.shape){
       loop(0,[],0,g.shape.cut);loop(0,[4,3],0,g.shape.frame);
       for(const [x,y] of Frame29.bolts(g.shape,true))loop(g.shape.bolts.dia,[],g.shape.bolts.dia,null,x,y)
     }else {if(g.d>0)loop(g.d,[],g.dy);loop(g.rim,[4,3],g.rimY)}
     c.setLineDash([])
    }
   }
  }
  c.lineWidth=1.6;
  for(let i=0;i<3;i++){
   const [x,y]=rotate([0,1,2].map(j=>i===j?38:0));
   c.beginPath();c.strokeStyle=c.fillStyle=['#ffa262','#70e7ba','#83c2ff'][i];c.moveTo(58,192);c.lineTo(58+x,192+y);c.stroke();c.fillText(xyz[i],54+1.26*x,196+1.26*y)
  }
  c.fillStyle='#d5e0ec';c.fillText(catalog[s.kind],14,22);c.textAlign='right';c.fillText('Поверните мышью',548,240)
 }
 const colors=['#73d7f0','#ff9e59'];
 function plot(id,pairs,max,xLab,log,top,bottom){
  const c=context(id),h=c.canvas.height/2;
  if(!(max>(log?10:0))){c.fillText('Нет данных в этом диапазоне',20,30);return}
  const X=x=>50+494*(log?Math.log(x/10)/Math.log(max/10):x/max),Y=y=>30+(h-53)*(top-y)/(top-bottom);
  c.strokeStyle='#364757';c.lineWidth=.7;c.textAlign='right';
  for(let i=0;i<=2;i++){
   const y=bottom+(top-bottom)*i/2;
   c.fillText(fmt(y,log?0:2),44,Y(y)+4);c.beginPath();c.moveTo(50,Y(y));c.lineTo(544,Y(y));c.stroke();
  }
  c.textAlign='left';
  c.fillText(log?'10 Гц':'0 мс',50,h-5);c.textAlign='center';c.fillText(fmt(log?Math.sqrt(10*max):max/2,log?0:2),297,h-5);c.textAlign='right';c.fillText(fmt(max,log?0:2)+' '+xLab,544,h-5);
  pairs.forEach((pts,i)=>{
   c.strokeStyle=c.fillStyle=colors[i];c.lineWidth=i?2:4;c.fillText(i?'После':'До',i?544:476,17);
   c.beginPath();for(const [x,y] of pts)if(x<=max)c.lineTo(X(x),Y(y));
   c.stroke();
  })
 }
 function simulation(q,m){
  if(q===s){
   check(candidate,'Проверьте монтаж перед сравнением.');
   return simulate(working(candidate))
  }
  if(!p.fold&&!p.horn&&!p.activePR25&&!p.ortho27)return simulate(working(p));
  return simulate(working({...p,horn:false,fold:'',activePR25:false,ortho27:false,vent:q.vent}))
 }
 function compare(A){
  note('params','Динамик проекта · '+p.name+' · '+fmt(p.volts,2)+' В RMS · '+fmt(p.dist,2)+' м · '+fmt(p.angle,0)+'° · ФВЧ '+fmt(p.hp,0)+' Гц · ФНЧ '+fmt(p.lp,0)+' Гц. '+(p.fold||p.horn?'Линия и рупор в этом опыте отключены. ':'')+'Измерений нет.');
  const desc=(q,m,r)=>catalog[q.kind]+' · '+(q.vent?'ФИ':'ЗЯ')+' · '+mm(m.L)+' л'+(r?' → '+mm(r.net)+' л нетто · '+(q.vent?'Fb ':'Fc ')+fmt(r.fb||r.fc,1)+' Гц':'');
  let a,b;
  try{
   a=simulation(before,A);b=simulation(s,mesh);
   const max=Math.min(200,p.speed*500/Math.max(...A.span,...mesh.span));
   const pairs=[a,b].map(r=>r.rows.filter(pt=>pt.f<=max).map(pt=>[pt.f,pt.spl]));
   const vals=pairs.flat().map(pt=>pt[1]);
   plot('plot',pairs,max,'Гц',true,Math.ceil(Math.max(...vals)+1),Math.floor(Math.min(...vals)-1));
   const diff=b.net-a.net;
   const say=before.vent!==s.vent?'Изменилось оформление.':s.vent?'Сравните частоты настройки.':'Сравните резонансы короба.';
   note('ab','ΔV нетто '+(diff>0?'+':'')+fmt(diff,2)+' л. '+say+' Вертикальная ось — SPL, дБ.');
  }catch(e){
   const c=context('plot');c.textAlign='center';
   c.fillText('АЧХ',280,80);note('ab',e.message)
  }
  note('result','До · '+desc(before,A,a)+'\nПосле · '+desc(s,mesh,b));
 }

 function choosePad(){
  if(!T.padKinds.has(s.kind)||manual)return;
  s.pad=22;
  try{
   const next=shape29.cutFor(s,source);
   if(next){s=next.s;source=next.source}
  }catch{}
 }
/*@iris:car*/ const refreshDrivers=driverSelection29($('Compare'),()=>({s,mesh}));/*@iris:end*/
 function refresh(){
  /*@iris:car*/$('Compare').hidden=true;/*@iris:end*/mesh=candidate=padProject=null;
  $('padSVG').disabled=true;$('BareOption').hidden=true;
  $('apply29').disabled=true;$('fitSize').hidden=true;canApply=false;
  for(const id of ['padVolume','padSize','size','result','ab','previewNote','fit29','params'])note(id,'');
  note('state',proposal.join(' '));note('padValue',s.pad?s.pad+' %':'');
  for(const id of ['plot','preview'])context(id);
  if(reading||failed)return;
  try{
   T.clean(s);mesh=T.shape(s);
/*@iris:car*/   $('Compare').hidden=false;refreshDrivers();/*@iris:end*/
   note('size',vec(mesh.span)+' мм · '+mm(mesh.L)+' л');
   note('previewNote',(s.kind==='cad'?(s.cad.step?'STEP · ':'STL · ')+mesh.f.length+' граней · '+(s.cad.walls?'внутренняя оболочка':'тело воздуха')+' · 1 ед. = '+fmt(s.cad.unit,1)+' мм. ':'')+
     (s.stretch?'Масштаб по осям × '+s.stretch.map(x=>fmt(x,3)).join(' / '):''));
   if(mesh.pad){
    const b=mesh.pad;
    note('padValue',s.pad+' % · '+fmt(b.cut,1)+' мм');
    note('padVolume','До среза '+fmt(b.original,3)+' л  −  '+fmt(b.removed,3)+' л  =  '+fmt(mesh.L,3)+' л до вычетов')
   }
   try{
    candidate=shape29.apply(s,source);
    const m=shape29.calc(candidate);
    const reason=m?shape29.fit({...candidate}):'';
    if(m?.cells){
     mesh=m.airMesh;
     note('size',vec(mesh.span)+' мм · '+mm(m.L)+' л');
     note('padVolume','По сегментам · '+fmt(m.L,3)+' л до вычетов');
     note('previewNote',shape29.planar29(candidate)?'Наружные размеры учитывают толщину панелей по нормали и запилы.':'Расчёт и раскрой по сегментам. Размеры заготовки до дополнительных срезов.');/*@iris:car*/
     refreshDrivers()
/*@iris:end*/    }
    const sketch=!!reason&&(s.kind==='cad'||T.padKinds.has(s.kind)&&!s.pad);
    $('BareOption').hidden=!sketch;
    if(mesh.pad||m?.cells&&s.pad){
     const b=shape29.padLayout(candidate);
     note('padSize','Вставка '+fmt(b.width,1)+' × '+fmt(b.height,1)+' мм по контуру · толщина '+fmt(candidate.t,1)+' мм.');
     if(!reason&&!m?.cells){padProject=candidate;$('padSVG').disabled=false}
     if(m?.cells)note('padSize','Шаблоны всех площадок с вырезами — в чертеже по сегментам.')
    }
    const size=(m?.bounds?'Габариты сборки ':'Снаружи ')+(m?.bounds?.span||[candidate.w,candidate.h,candidate.d]).map(x=>fmt(x,1)).join(' × ')+' мм.';
    const pipe=multi20(candidate)?' Трубы · 2.':s.vent&&!candidate.slot?' Труба '+Tube29.text(candidate,x=>fmt(x,1))+' мм · L '+fmt(candidate.pl,1)+' мм.':'';
    const extra=reason?' '+reason:shape29.planar29(candidate)?' Точные габариты и раскрой по граням в «Финиш → Чертёж».':shape29.curved(candidate)?' Раскрой по сегментам в «Финиш → Чертёж».':m&&!m.exact?' Наружная поверхность приближённая. Раскрой в САПР.':'';
    const gate=!reason&&m&&s.vent&&!candidate.slot?port(candidate).gap13:null;
    const advice=gate?.active?' Внутренний выход близок к стенке. Зазор '+fmt(gate.clearance,2)+' мм, ориентир по площади '+fmt(gate.reference,2)+' мм. Для скоса это оценка. Нажмите «Исправить» для подбора свободного выхода.':'';
    $('fit29').className=reason||advice?'i18warn':'i18note';note('fit29',size+pipe+extra+advice);
    $('fitSize').hidden=(!reason&&!advice)||sketch&&$('Bare').checked;
    canApply=!reason||sketch&&$('Bare').checked;
    if(!canApply)candidate=null;
    $('apply29').disabled=!canApply
   }catch(e){$('fit29').className='i18warn';note('fit29',e.message);$('fitSize').hidden=false}
   preview();compare(before.cuts29?shape29.calc(p).airMesh:T.shape(before))
  }catch(e){$('fit29').className='i18warn';note('fit29',e.message);$('apply29').disabled=true;canApply=false}
 }
 $('Bare').onchange=refresh;
 $('padOn').onchange=()=>{
  manual=true;$('Bare').checked=false;
  if($('padOn').checked)s.pad=+$('pad').value;
  else{delete s.pad;delete s.cuts29;delete s.headFacet;delete s.portFacet}
  padFields();refresh()
 };
 $('pad').oninput=()=>{if(s.pad){manual=true;s.pad=+$('pad').value;refresh()}};
 $('padSVG').onclick=()=>{
  if(!padProject)return;
  try{download('IRIS-площадка.svg',shape29.padTemplate(padProject),'image/svg+xml')}
  catch(e){note('state',e.message)}
 };
 $('padAuto').onclick=()=>{
  if(!s.pad)return;
  try{
   const result=shape29.cutFor(s,source);
   if(!result)throw Error('Среза недостаточно. Нажмите «Исправить» или измените размеры.');
   manual=false;s=result.s;source=result.source;padFields();refresh()
  }catch(e){note('state',e.message)}
 };
 for(const k of other){
  $(k).oninput=()=>{s[k]=$(k).valueAsNumber;$('Bare').checked=false;choosePad();padFields();refresh()}
 }
 for(const k of ['kind','vent']){
  $(k).onchange=()=>{
   s[k]=k==='kind'?$(k).value:!!+$(k).value;
   $('Bare').checked=false;source=p;proposal=[];
   if(k==='kind'){
    failed=false;note('fileerror','');manual=false;
    delete s.rear;delete s.stretch;delete s.pad;delete s.segments;
    delete s.headFacet;delete s.portFacet;delete s.cuts29;
    if(s.kind==='cad')s.cad=lastCAD;
    if(s.kind==='capsule'&&s.h<=s.w)s.h=Math.min(10000,s.w*1.6);
    if(s.kind==='vaulted'&&s.h<=s.w/2)s.h=s.w;
    for(const id of other)if(!Number.isFinite(s[id]))s[id]=start[id]
   }
   choosePad();fields();refresh()
  }
 }
 $('fitSize').onclick=()=>{
  if(reading||failed)return;
  try{
   const result=shape29.propose(s,source);
   s=result.s;source=result.source;proposal=[...proposal,...result.changes];$('Bare').checked=false;
   fields();refresh()
  }catch(e){note('state',e.message)}
 };
 $('apply29').onclick=()=>{
  if(!canApply||!candidate||reading||failed)return;
  try{
   const q=shape29.apply(s,source);
   const reason=q.shape29?shape29.fit({...q}):'';
   if(reason&&($('BareOption').hidden||!$('Bare').checked))throw Error(reason);
   replace(q);
   if(p!==q)throw Error('Не удалось применить геометрию. Исходный короб сохранён.');
   dialog.close();sheet='model';view.exploded=false;view.resize=false;view.wire=false;
   xray=false;scene.xray(false);boxTab10='size';editor();render();scene.reset();
   notify(result&&reason?'Эскиз без монтажа. '+reason:catalog[s.kind]+' · '+fmt(result.gross,2)+' л до вычетов · '+fmt(result.net,2)+' л чистыми')
  }catch(e){note('fit29',e.message)}
 };
 let stepFile=null;
 function installMesh(cad){
  lastCAD=cad;s={...s,kind:'cad',cad};delete s.pad;delete s.rear;delete s.stretch;
  delete s.headFacet;delete s.portFacet;delete s.cuts29;
  $('Bare').checked=false;manual=false;source=p;proposal=[];failed=reading=false;
  for(const k of other)if(!Number.isFinite(s[k]))s[k]=start[k];
  note('fileerror','');fields();refresh()
 }
 function failMesh(e){
  note('fileerror',e.message+' Предыдущая геометрия не изменена.');
  failed=true;reading=false;refresh()
 }
 function selectStep(){
  if(!stepFile)return;
  try{
   const file=planarStep29.read(stepFile,+$('unit').value,T),walls=!!+$('walls').value;
   if(!$('Part').options.length)file.shells.forEach((id,i)=>$('Part').add(new Option('#'+id,i)));
   $('PartLabel').hidden=walls||file.shells.length<2;
   note('UnitNote',(file.detected?'STEP · СИ':'STEP · единицы вручную')+' · 1 = '+fmt(file.scale,1)+' мм');
   installMesh(file.select(+$('Part').value,walls))
  }catch(e){failMesh(e)}
 }
 $('Part').onchange=$('walls').onchange=$('unit').onchange=selectStep;
 $('file').onchange=async()=>{
  const file=$('file').files[0];if(!file)return;
  const unit=+$('unit').value,walls=!!+$('walls').value;
  $('file').value='';$('file').disabled=true;reading=true;refresh();
  try{
   stepFile=null;$('Part').replaceChildren();$('PartLabel').hidden=true;note('UnitNote','');
   check(file.size<=16*1024*1024,'STL / STEP · до 16 МБ.');
   const data=await file.arrayBuffer();if(!dialog.open)return;
   if(/\.(step|stp)$/i.test(file.name)){stepFile=data;selectStep()}
   else installMesh(T.readSTL(data,unit,walls))
  }catch(e){failMesh(e)}
  finally{$('file').disabled=false}
 };
 const previewEl=$('preview');
 previewEl.onpointerdown=e=>{drag=[e.clientX,e.clientY,az,el];previewEl.setPointerCapture(e.pointerId)};
 previewEl.onpointermove=e=>{if(drag){az=drag[2]+(e.clientX-drag[0])*.012;el=clamp(drag[3]+(e.clientY-drag[1])*.012,-1.56,1.56);preview()}};
 previewEl.onlostpointercapture=()=>drag=null;
 choosePad();fields();refresh();
}



;
/*@iris:room*/// IRIS 18. An independent snapshot of the existing rectangular or contour room.
function cleanFurniture18(v){
 if(v==null)return null;
 const check=b=>{if(!b)throw Error('Проверьте расстановку мебели, размеры и параметры комнаты.')};
 const num=(n,a,b)=>{check(Number.isFinite(n)&&n>=a&&n<=b);return n};
 const bool=b=>{check(typeof b==='boolean');return b};
 const angle=a=>{check([0,90,180,270].includes(a));return a};
 const room=validateSpace14(v.room);
 check(Array.isArray(v.items)&&v.items.length<=32);
 const items=Array.from(v.items,o=>{
  check(['desk','chair','night','fridge','case'].includes(o?.kind));
  return {kind:o.kind,x:num(o.x,0,50),y:num(o.y,0,50),w:num(o.w,.2,12),d:num(o.d,.2,12),h:num(o.h,.25,8),a:angle(o.a),monitor:bool(o.monitor),niche:bool(o.niche??false),wall:num(o.wall??.018,.005,.08),alpha:num(o.alpha??0,0,1),skin:bool(o.skin??false),da:num(o.da??0,0,100000)}
 });
 check(Array.isArray(v.angles)&&v.angles.length===room.sources.length);
 const angles=Array.from(v.angles,angle);
 check(['rect','shape','sample'].includes(v.origin));
 const decay=v.decay??'fixed',measured=v.measured==null?null:num(v.measured,.05,20);
 check(['fixed','sabine','measured'].includes(decay)&&!(decay==='measured'&&measured==null));
 return {room,items,angles,origin:v.origin,flat:bool(v.flat),decay,measured}
}
function validateFurniture18(v){return cleanFurniture18(v)}
function decayFurniture18(data,geo){
 const r=data.room,delta=data.items.reduce((s,o)=>s+(o.skin?o.w*o.h*(o.alpha??0):(o.da??0)),0),k=24*Math.LN10/r.speed;
 const a0=k*geo.vol/r.rt60;
 const b=data.decay==='measured'?data.measured:data.decay==='sabine'?k*geo.free/(a0+delta):r.rt60;
 return {a:r.rt60,b,a0,delta,valid:Number.isFinite(b)&&b>=.05&&b<=20}
}
function furnitureGeometry18(){
 const presets={desk:['Стол',2.2,1.08,.75],chair:['Стул',.46,.48,.9],night:['Тумба',.5,.45,.6],case:['Шкаф',1.25,.62,2.1],fridge:['Холодильник',.62,.65,1.9]};
 const rotate=(a,x,y)=>a===90?[-y,x]:a===180?[-x,-y]:a===270?[y,-x]:[x,y];
 const eps=1e-7;
 function solid(o,x,y,w,d,z,h,part){
  const [u,v]=rotate(o.a,x,y),W=o.a%180?d:w,D=o.a%180?w:d;
  return {lo:[o.x+u-W/2,o.y+v-D/2,z],hi:[o.x+u+W/2,o.y+v+D/2,z+h],part}
 }
 function pieces(o){
  const {kind,w,d,h}=o;
  if((kind==='night'||kind==='case')&&o.niche){
   const t=o.wall??.018;
   return [solid(o,0,0,w,d,h-t,t,'top'),solid(o,0,0,w,d,0,t,'bottom'),solid(o,0,t/2-d/2,w,t,t,h-2*t,'back'),
     ...[-1,1].map(side=>solid(o,side*(w-t)/2,t/2,t,d-t,t,h-2*t,'side'))]
  }
  if(kind!=='desk'&&kind!=='chair')return [solid(o,0,0,w,d,0,h,'body')];
  const desk=kind==='desk',H=desk?h:h*.5,T=desk?.035:.04,L=Math.min(.05,w/6,d/6);
  const a=[solid(o,0,0,w,d,H-T,T,desk?'desk':'seat')];
  for(const u of [-1,1])for(const v of [-1,1])a.push(solid(o,u*(w/2-L),v*(d/2-L),L,L,0,H-T,'leg'));
  if(!desk)a.push(solid(o,0,d/2-.02,w,.04,H,h-H,'back'));
  if(desk&&o.monitor){
   a.push(solid(o,0,-.32*d,.06,.05,H,.12,'stand'));
   a.push(solid(o,0,-.32*d,Math.min(.6,.65*w),.05,H+.12,.36,'screen'))
  }
  return a
 }
 const shell=(s,a,b)=>solid({...s,a},(b.right-b.left)/2,-b.d/2,b.w,b.d,s.z-b.bottom,b.h,'source');
 const volume=o=>o.hi.reduce((p,x,i)=>p*(x-o.lo[i]),1);
 const collide=(a,b)=>a.lo.every((x,i)=>x<b.hi[i]-eps&&b.lo[i]<a.hi[i]-eps);
 const within=(a,p)=>[p.x,p.y,p.z].every((v,i)=>v>a.lo[i]+eps&&v<a.hi[i]-eps);
 // Even a concavity ending exactly on an edge may cut a box. Test open interval intersection.
 function fits(room,a){
  const [x,y,z]=a.lo,[X,Y,Z]=a.hi;
  if(z<-eps)return false;
  for(const i of [x,X])for(const j of [y,Y])
   if(!RoomShape14.inside(room,i,j)||Z>RoomShape14.height(room,i)+eps)return false;
  return !room.poly.some((v,i)=>{
   const u=room.poly[(i+1)%room.poly.length];
   let l=0,h=1;
   for(let j=0;j<2;j++){
    const d=u[j]-v[j],A=a.lo[j]+eps-v[j],B=a.hi[j]-eps-v[j];
    if(Math.abs(d)<eps){if(A>=0||B<=0)return false;continue}
    const a0=A/d,b0=B/d;
    l=Math.max(l,Math.min(a0,b0));h=Math.min(h,Math.max(a0,b0))
   }
   return h>l
  })
 }
 function analyze(data,b){
  const {items,room,angles}=data;
  const solids=items.flatMap((o,i)=>pieces(o).map(v=>({...v,name:presets[o.kind][0]+' '+(i+1)})));
  const speakers=room.sources.map((s,i)=>({...shell(s,angles[i],b),name:'АС '+(i+1)}));
  const parts=[...solids,...speakers],errors=[];
  for(const [i,a] of parts.entries()){
   if(!fits(room,a))errors.push(a.name+' выходит за границы комнаты.');
   if(within(a,room.listener))errors.push('Слушатель внутри объекта «'+a.name+'».');
   const c=parts.find((v,j)=>j<i&&a.name!==v.name&&collide(v,a));
   if(c)errors.push(a.name+' и '+c.name+' пересекаются.')
  }
  const vol=Floor14.geometry(room).volume,used=solids.reduce((t,v)=>t+volume(v),0);
  return {solids,speakers,errors:[...new Set(errors)],vol,used,free:vol-used}
 }
 // Snap the full physical footprint of a cabinet to the top, rotating the baffle with the table.
 function seat(data,b,j,i,side){
  const o=data.items[i],s=data.room.sources[j],x=side*(o.w-b.w)/2;
  if(o.w+eps<b.w||o.d+eps<b.d)return false;
  const [X,Y]=rotate(o.a,x+(b.left-b.right)/2,o.d/2);
  Object.assign(s,{x:o.x+X,y:o.y+Y,z:o.h+b.bottom});data.angles[j]=o.a;return true
 }
 function move(data,b,i,changes){
  const o=data.items[i],next={...o,...changes};
  if(o.kind==='desk'||o.kind==='night'){
   const t=pieces(o)[0];
   data.room.sources.forEach((s,j)=>{
    const a=shell(s,data.angles[j],b);
    if(Math.abs(a.lo[2]-o.h)>eps||[0,1].some(k=>a.lo[k]<t.lo[k]-eps||a.hi[k]>t.hi[k]+eps))return;
    const turn=(next.a-o.a+360)%360;
    const [x,y]=rotate(turn,s.x-o.x,s.y-o.y);
    s.x=next.x+x;s.y=next.y+y;s.z=next.h+b.bottom;data.angles[j]=(data.angles[j]+turn)%360;
   })
  }
  Object.assign(o,next)
 }
 return {presets,rotate,pieces,shell,solid,volume,analyze,seat,move}
}
function openRoom18(initial={}){
 const G=furnitureGeometry18(),box=roomBox9(p),dark=isDark12(),deg=180/Math.PI;
 const fmtR=(v,n=1)=>Number.isFinite(v)?v.toFixed(n).replace('.',','):'—';
 const signed=(v,n=1)=>(v>0?'+':'')+fmtR(v,n);
 const clampR=(v,a,b)=>Math.max(a,Math.min(b,v));
 const colors=dark?['#a9bace','#68e2cb','#ffb380','#a8bdfb']:['#697992','#04766f','#b04714','#2f60af'];
 const rect=initial.rect||p.roomState,shape=initial.space||p.space14;
 function make(origin){
  const r=origin==='shape'?validateSpace14(shape):shapeFrom9(origin==='rect'?rect:null,box);
  if(origin==='shape')r.rt60=Floor14.rt(r,r.floor).rt60;
  if(origin==='rect'){
   if(!rect.sources.some(s=>s.enabled))throw Error('Включите хотя бы одну АС в комнате.');
   r.rt60=rect.rt60??Modes11.rt60(rect);
   if(!(r.rt60>=.05&&r.rt60<=20))throw Error('RT60 по поглощению вне 0,05–20 с. Задайте его вручную в комнате.');
   r.f=clampR(Math.round(rect.field.frequency),20,200);
   r.z=rect.field.follow?r.listener.z:rect.field.z;
  }
  return {room:r,items:[],angles:r.sources.map(()=>0),flat:!!initial.flat,origin,decay:'fixed',measured:null}
 }
 let data,drive=null,driveError='';
 try{data=cleanFurniture18(p.furniture18)||make(initial.rect?'rect':shape?'shape':rect?'rect':'sample')}
 catch(e){notify(e.message);return}
 try{drive=spaceSource14().source}catch(e){driveError=e.message;data.flat=true}
 const initialData=structuredClone(data);
 let key=data.items.length?'o0':'s0',map='p',iso=false,A=false,result18=null,status='',timer,worker,rev=0,history=[],geo,drag=null;
 const names={sample:'Пример',rect:'Прямоугольная комната',shape:'Контур и потолок'};
 const btn=(id,label,cls='')=>'<button type="button" class="'+cls+'" id="fr'+id+'">'+label+'</button>';
 const sel=(id,list,val,title)=>'<select aria-label="'+title+'" id="fr'+id+'">'+list.map(([k,t])=>'<option value="'+k+'" '+(String(k)===String(val)?'selected':'')+'>'+t+'</option>').join('')+'</select>';
 const check=(id,title,b)=>'<label class="frCheck"><input id="fr'+id+'" type="checkbox" '+(b?'checked':'')+'>'+title+'</label>';
 const num=(id,label,v,min,max,step=.01)=>'<label>'+label+'<input type="number" id="fr'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+(+v.toFixed(5))+'" required></label>';
 const d=lab18('Мебель и фаза','Оценка · 20–200 Гц · волновая модель',`
 <div class="i18row frTop"><span id="frOrigin"></span>
 ${rect?btn('Rect','Взять комнату'):''}${shape?btn('Shape','Взять контур'):''}
 <div class="i18row frRight">${btn('Undo','↶ Отменить')}${btn('Reset','К исходному')}${btn('Save','Сохранить в проект','i18primary')}</div></div>
 <div class="frStats i18card" id="frStats"></div>
 <div class="i18row frDecay"><b>Затухание в B</b>${sel('Decay',[['fixed','Как в A'],['sabine','Оценка по ΔA'],['measured','RT60 по замеру']],'fixed','Затухание с мебелью')}
 <label id="frMeasure" hidden>Замер RT60 B, с <input type="number" step="any" min="0.05" max="20" required id="frRTB" placeholder="Ввести"></label>
 <span class="i18note" id="frAbsNote"></span></div>
 <div class="frGrid">
 <div class="frCol">
 <section class="i18card">
 <div class="i18row">${btn('Plan','План')}${btn('Iso','3D')}${sel('Map',[['p','Давление'],['phi','Фаза'],['u','Скорость воздуха'],['off','Без карты']],'p','Карта')}${btn('AB','B · с мебелью','frRight')}</div>
 <div id="frStage"><svg id="frScene" viewBox="0 0 540 330" role="img" aria-label="Комната. Перетаскивайте объекты на плане."></svg></div>
 <div id="frScale"></div><div id="frHint" class="i18note"></div>
 <div class="i18row frAdd">${Object.entries(G.presets).map(([k,[name]])=>btn(k,'+ '+name)).join('')}</div>
 <div id="frEdit"></div>
 </section>
 <details class="i18card" id="frSettings"><summary>Размеры, срез и затухание</summary><div id="frParams"></div></details>
 </div>
 <div class="frCol">
 <section class="i18card"><div class="i18row"><strong>У слушателя</strong>${check('Flat','Ровная АЧХ',data.flat)}${check('Quality','Уточнить сетку',data.room.quality)}</div>
 <div class="i18note" id="frDrive"></div>
 <div class="frFreq"><input id="frBand" aria-label="Частота, Гц" type="range" min="20" max="200" step="1">${num('Hz','Гц',data.room.f,20,200,1)}</div>
 <div id="frStatus" role="status"></div>
 <div id="frCharts"></div>
 <div id="frRead"></div>
 <div id="frVector"></div>
 <div class="i18note" id="frReason"></div></section>
 <details class="i18card"><summary>？ Почему габариты не определяют подъём баса</summary>
 <p>Размеры задают возможные резонансы. Если поставить колонку в узле, она слабо возбудит эту моду. В узле у слушателя давление мало, хотя скорость частиц воздуха может быть большой.</p>
 <p>Переместите одну АС или слушателя. Волны складываются по фазе, а преграды меняют их путь. Затухание определяет, сколько энергии остаётся к следующему периоду. При одинаковом RT60 виден эффект геометрии. Если добавить поглощение, энергия спадает быстрее. Вблизи узла это не обязательно уменьшит суммарное давление.</p>
 <p>QL описывает утечки в корпусе. Для скорости частиц нужна плотность воздуха ρ. Ни QL, ни размеры мебели не задают её поглощение.</p>
 <div class="i18row"><strong>Опыт 1 · отражение</strong><label>До стены, м <input type="range" min=".1" max="5" step=".1" value="1" id="frDist29"></label></div>
 <p id="frEcho29"></p>
 <div class="i18row"><strong>Опыт 2 · потери одной моды</strong><label>Добавить поглощение, м² Сабин <input type="range" min="0" max="35" step=".5" value="6" id="frAbs29"></label></div>
 <p id="frMode29"></p>
 <small>Источник и микрофон рядом. Для одной моды на резонансе нарастание до 90 % занимает RT60 / 3. Оценка по Сабину при тех же размерах. Ползунки опыта не меняют проект.</small></details>
 <details class="i18card"><summary>Инженерный режим · метод и ограничения</summary>
 <p>Метод конечных объёмов IRIS для уравнения Гельмгольца, жёсткие границы. Источник метода — B. Hamilton, <i>Finite Volume Perspectives on Sound Synthesis and Simulation</i> (2016). Решение через разложение резольвенты по Чебышёву, как в «Контуре». Затухание σ = 3 ln(10) / RT60 задаётся равномерно, член 2iωσ/c². Расчёт с фазорами RMS, exp(iωt).</p>
 <p>Сумма p = Σ Hᵢp₀gᵢ exp[i(φᵢ − ωτᵢ)] с учётом полярности. Уровень = 20 lg(|p| / 20 мкПа). Фаза от входного сигнала, без вычитания задержки пути. Скорость частиц u = i∇p / (ρω) для потерь в уравнении непрерывности. На карте показана норма трёх комплексных компонент. Производные усредняются с граней ячейки. ρ = 1,204 кг/м³ для воздуха около 20 °C.</p>
 <p>Оценка по Сабину. Введите для каждого предмета известную добавочную эквивалентную площадь поглощения ΔA в одной НЧ-полосе. Ноль означает, что добавка не задана. K = 24 ln(10) / c, A₀ = K Vпуст / Tₐ, Tᵦ = K Vсв / (A₀ + ΣΔA). Даже при нулевой добавке меняется свободный объём. Это диффузное приближение, слабое для отдельных мод. Для всей полосы расчёта применяется одно время спада. Локальное поглощение поверхностей мебели не моделируется.</p>
 <p>Если есть измерение RT60 для варианта B, выберите «RT60 по замеру» и введите его в секундах. Сумма ΔA тогда не добавляется. При изменении комнаты проверьте, подходит ли прежнее измерение. АЧХ и карты остаются расчётными.</p>
 <p>Прямоугольная комната передаёт геометрию, точки, скорость звука и RT60 (вручную или по Эйрингу). Отдельные α, порядок и выключатель отражений из лучевого метода здесь не применяются. Из контура берём его действующее RT60. Здесь его можно изменить независимо. Нет расчёта вибраций пола.</p>
 <p>Шкаф, тумба и холодильник заданы закрытыми телами. У стола плита 35 мм и четыре ножки до 50 мм, у стула сиденье и спинка 40 мм, сиденье на половине высоты. Экран до 60 × 36 × 5 см со стойкой 6 × 5 × 12 см. Эти размеры условны. Свободный объём равен геометрическому объёму комнаты за вычетом деталей мебели. АС считаются точечными, габариты нужны только для расстановки.</p>
 <p>На сетке крупные тела исключают ячейки по центрам, тонкая панель перекрывает ближайшие грани. Элементы уже шага по двум осям в волновой модели пропускаются. Кромки и скаты ступенчатые. Возможна чувствительность к сдвигам меньше шага. Сравните с уточнённой сеткой, особенно у источника и в провалах.</p>
 <p>Нет измеренной АЧХ, учёта пористости и изгиба мебели, проёмов, направленности и акустической нагрузки комнаты на короб. Геометрия и RT60 требуют проверки. Перед изготовлением сопоставьте обе кривые с замерами REW при тех же точках, настройках и напряжении.</p></details>
 </div></div>`);
 d.id='room18';
 const el=id=>d.querySelector('#fr'+id),on=(id,fn)=>{if(el(id))el(id).onclick=fn};
 const press=(id,b)=>el(id).setAttribute('aria-pressed',String(b));
 const selected=()=>key==='m'?data.room.listener:key[0]==='s'?data.room.sources[+key.slice(1)]:data.items[+key.slice(1)];
 const snapshot=()=>({data:structuredClone(data),key});
 function rememberR(a=snapshot()){history.push(a);if(history.length>48)history.shift()}
 function change(fn,rebuild=true){
  const before=snapshot();
  try{fn();rememberR(before);refresh(rebuild)}
  catch(e){data=before.data;key=before.key;refresh();el('Hint').textContent=e.message}
 }
 function experiments29(){
   const {speed,rt60}=data.room,dist=+el('Dist29').value,B=24*Math.LN10*geo.vol/speed;
   const after=B/(B/rt60+ +el('Abs29').value);
   el('Echo29').textContent='При 2 м задержка '+fmtR(4000/speed,2)+' мс. При '+fmtR(dist)+' м — '+fmtR(2000*dist/speed,2)+' мс (путь туда и обратно).';
   el('Mode29').textContent='При добавке '+fmtR(+el('Abs29').value)+' м² время до 90 % меняется с '+fmtR(rt60*1000/3,0)+' до '+fmtR(after*1000/3,0)+' мс. Спад на 60 дБ — с '+fmtR(rt60,2)+' до '+fmtR(after,2)+' с.';
 }
 el('Dist29').oninput=el('Abs29').oninput=experiments29;
 function summary(){
  experiments29();
  const r=data.room;
  const loss=decayFurniture18(data,geo);
  el('Decay').value=data.decay;
  el('Measure').hidden=el('RTB').disabled=data.decay!=='measured';
  if(document.activeElement!==el('RTB'))el('RTB').value=data.measured??'';
  el('AbsNote').textContent=data.decay==='sabine'?'ΣΔA = '+fmtR(loss.delta,2)+' м². Диффузная оценка для НЧ, точность для отдельных мод ограничена.':data.decay==='measured'?'Измеренный RT60 задаёт общее затухание. Проверьте соответствие расстановке. ΔA не добавляется.':'Одинаковое RT60. Сравниваем только геометрию, ΔA не применяется.';
  el('Origin').textContent=names[data.origin]+' · '+[r.w,r.d,r.h].map(v=>fmtR(v,2)).join(' × ')+' м'+(r.roof==='flat'?'':' + скат');
  el('Stats').innerHTML=[['Комната',fmtR(geo.vol,2)+' м³'],['Занято мебелью',geo.errors.length?'—':fmtR(geo.used,3)+' м³'],['Свободно',geo.errors.length?'—':fmtR(geo.free,3)+' м³'],['RT60 A → B, с',fmtR(r.rt60,2)+' → '+(loss.valid&&!geo.errors.length?fmtR(loss.b,2):'—')],['Срез Z',fmtR(r.z,2)+' м']].map(([t,v])=>'<div>'+t+'<strong>'+v+'</strong></div>').join('');
  el('Undo').disabled=!history.length;
  el('Quality').checked=!!r.quality;el('Flat').checked=data.flat;el('Flat').disabled=!!driveError;
  el('Drive').textContent=(data.flat?'Источник 1 Па при 1 м, 2π, 0°. Остаются комната, позиции и настройки каналов.':'АЧХ и фаза короба · '+fmtR(p.volts,2)+' В RMS · опора 1 м, 2π.')+(driveError?' Нет расчёта короба. '+driveError:'');
  el('Band').value=r.f;el('Hz').value=r.f;
 }

 function controls(){
  const r=data.room,idx=+key.slice(1),o=selected(),item=key[0]==='o',source=key[0]==='s';
  const options=[...data.items.map((o,i)=>['o'+i,G.presets[o.kind][0]+' '+(i+1)]),...r.sources.map((s,i)=>['s'+i,'АС '+(i+1)+(s.enabled?'':' (выкл.)')]),['m','Слушатель']];
  const seatable=o.kind==='desk'||o.kind==='night';
  const anchor=seatable?'Центр опоры по X и Y. При повороте колонки на поверхности следуют за ней.':item?'X и Y задают центр на полу.':source?'Координаты центра излучения. Габарит '+[box.w,box.d,box.h].map(v=>fmtR(v,2)).join(' × ')+' м.':'Координаты точки прослушивания.';
  el('Edit').innerHTML='<div class="i18row">'+sel('Pick',options,key,'Выбрать предмет')+(item||source?btn('Turn','↻ '+(item?o.a:data.angles[idx])+'°'):'')+
   (item||source&&r.sources.length>1?btn('Del','Убрать'):'')+(r.sources.length<8?btn('New','+ АС','frRight'):'')+'</div>'+
   '<div class="frInputs">'+num('X','X, м',o.x,0,r.w)+num('Y','Y, м',o.y,0,r.d)+
   (item?num('W','Ширина, м',o.w,.2,12)+num('D','Глубина, м',o.d,.2,12)+num('H','Высота, м',o.h,.25,8):num('Z','Высота, м',o.z,0,30))+
   (item?(o.skin?num('Alpha','α панели',o.alpha??0,0,1,.01):num('DA','ΔA, м² Сабин',o.da??0,0,100000,'any')):'')+
   (item&&o.niche?num('Wall','Стенка, м',o.wall??.018,.005,.08,.001):'')+
   (source?num('Gain','дБ',o.gain,-60,24,.1)+num('Delay','мс',o.delay,0,500,.1)+num('Phase','Фаза, °',o.phase,-360,360,1):'')+'</div>'+
   '<div class="i18note">'+anchor+(item?' ΔA — известная добавка поглощения в НЧ-полосе для режима «Оценка по ΔA».':'')+'</div>'+
   (source?'<div class="i18row">'+check('Enabled','Вкл.',o.enabled)+check('Invert','Инверсия',o.invert)+check('Equal','Общая мощность',r.equalPower)+'</div>':'')+
   (item&&['night','case'].includes(o.kind)?'<div class="i18row">'+check('Niche','Открытая ниша',!!o.niche)+check('Skin','Поглощение задней панели',!!o.skin)+'</div><div class="i18note">'+(o.niche?'Вычитается только материал стенок.':'Закрытая полость исключена из воздуха комнаты.')+(o.skin?' ΔA ≈ α × ширина × высота. Вместо ручного ΔA. Модель усредняет потери по комнате.':'')+'</div>':'')+
   (seatable?'<div class="i18row frSeat">'+(o.kind==='desk'?check('Monitor','Монитор',o.monitor):'')+
     sel('Which',r.sources.map((s,i)=>[i,'АС '+(i+1)]),0,'Короб на поверхности')+btn('Seat','На поверхность')+
     (r.sources.length>=2?btn('Pair','Поставить пару'):'')+'</div>':'');
  el('Pick').onchange=e=>{key=e.target.value;controls();scene()};
  on('Turn',()=>change(()=>{if(item)G.move(data,box,idx,{a:(o.a+90)%360});else data.angles[idx]=(data.angles[idx]+90)%360}));
  on('Del',()=>change(()=>{if(item)data.items.splice(idx,1);else{r.sources.splice(idx,1);data.angles.splice(idx,1)}key='s0'}));
  on('New',()=>change(()=>{
   const s={...r.sources[0],enabled:true};
   r.sources.push(s);data.angles.push(0);key='s'+(r.sources.length-1);
   findSpace(s,v=>{v.x=Math.max(box.left,Math.min(v.x,r.w-box.right));v.y=Math.max(box.d,v.y);v.z=box.bottom})
  }));
  function put(both){
   change(()=>{
    const j=+el('Which').value;
    for(const k of (both?[0,1]:[j])){
     if(!G.seat(data,box,k,idx,both?(k?1:-1):0))throw Error('Для АС нужна поверхность от '+fmtR(box.w,2)+' × '+fmtR(box.d,2)+' м.');
    }
    const error=G.analyze(data,box).errors[0];
    if(error)throw Error(error+' Проверьте ширину опоры и зазор до монитора.')
   })
  }
  on('Seat',()=>put(false));on('Pair',()=>put(true));
  for(const id of ['Enabled','Invert','Monitor','Equal','Niche','Skin'])if(el(id))el(id).onchange=e=>change(()=>{(id==='Equal'?r:o)[id.toLowerCase()]=e.target.checked});
  const H=r.h+(r.roof==='flat'?0:r.rise);
  el('Params').innerHTML='<div class="frInputs">'+num('RoomW','Ширина, м',r.w,1,50)+num('RoomD','Глубина, м',r.d,1,50)+num('RoomH','Стена, м',r.h,1,20)+num('RT','RT60 A, с',r.rt60,.05,20)+num('C','Звук, м/с',r.speed,300,380,1)+num('Slice','Срез Z, м',r.z,0,H)+'</div>'+btn('Ear','На высоте ушей')+
   '<p class="i18note">Масштабируется только контур. Позиции остаются в метрах. Сценарий с мебелью сохраняется отдельно. Измените форму стен и крышу в «Контуре» и нажмите «Взять контур», чтобы обновить геометрию и позиции АС.</p>';
  on('Ear',()=>change(()=>r.z=r.listener.z));
  const mapR={RoomW:'w',RoomD:'d',RoomH:'h',RT:'rt60',C:'speed',Slice:'z'};
  for(const id of ['X','Y','Z','W','D','H','Wall','Alpha','DA','Gain','Delay','Phase',...Object.keys(mapR)])if(el(id)){
   const a=el(id);a.step='any';
   a.onchange=()=>{
    if(!a.reportValidity()){el('Save').disabled=true;return}
    const v=a.valueAsNumber,k=mapR[id]||id.toLowerCase();
    change(()=>{
     if(mapR[id]){
      if(k==='w'||k==='d')for(const pt of r.poly)pt[k==='w'?0:1]*=v/r[k];
      r[k]=v
     }else if(item){G.move(data,box,idx,{[k]:v});A=false}
     else{if(key==='m'&&k==='z'&&o.z===r.z)r.z=v;o[k]=v}
    },false)
   }
  }
 }
 function findSpace(obj,adjust=()=>{}){
  const r=data.room;
  for(const y of [.36,.22,.5,.75,.88,.12,.6,.94])for(const x of [.5,.2,.8,.08,.92,.35,.65]){
   obj.x=+(r.w*x).toFixed(3);obj.y=+(r.d*y).toFixed(3);adjust(obj);
   if(!G.analyze(data,box).errors.length)return
  }
  obj.x=r.w/2;obj.y=r.d/2;adjust(obj)
 }
 function refresh(rebuild=true,wait=65){
  if(rebuild)controls();
  geo=G.analyze(data,box);summary();
  const r=data.room,id=++rev;
  clearTimeout(timer);worker?.terminate();worker=null;result18=null;
  status=geo.errors.join(' ');
  const loss=decayFurniture18(data,geo);
  if(!status&&!loss.valid)status=data.decay==='measured'?'Введите измеренный RT60 B от 0,05 до 20 с.':'Расчётное RT60 B вне диапазона 0,05–20 с. Проверьте ΔA и объём.';
  if(!status)try{cleanFurniture18(data)}catch(e){status=e.message}
  const bad=!!status;
  el('Save').disabled=true;
  if(!bad)status='Сравниваем A и B…';
  paint();
  if(bad||drag)return;
  timer=setTimeout(()=>{
   const fail=m=>{if(id===rev){status=m;worker?.terminate();worker=null;paint()}};
   try{
    worker=new Worker(url);
    worker.onerror=e=>fail(e.message||'Ошибка решателя комнаты.');
    worker.onmessage=e=>{
     if(id!==rev)return;
     if(e.data.error)return fail(e.data.error);
     worker.terminate();worker=null;result18=e.data;status='';
     el('Save').disabled=false;
     try{paint()}catch(e){result18=null;el('Save').disabled=true;fail(e.message)}
    };
    worker.postMessage({furniture18:true,room:r,afterRT:loss.b,solids:geo.solids,options:{bpDrive:!data.flat&&drive?.[0]?.bpPorts?drive:null,bpAngles:data.angles,meshRT60:Math.max(loss.a,loss.b),quality:r.quality,f:r.f,z:r.z,velocity18:true,rho18:1.204,cols:81,rows:71}})
   }catch(e){fail(e.message)}
  },wait)
 }
 function polar(f){
  const s=data.flat||!drive?null:drive[f-20];
  return {spl:s?s.spl:20*Math.log10(1/2e-5),phi:s?s.sourcePhase:0,amp:s?2e-5*10**(s.spl/20):1}
 }
 const wrap=v=>v-360*Math.floor((v+180)/360);
 const db=v=>v>1e-12?20*Math.log10(v):-Infinity;
 const level=row=>db(Math.hypot(row.re,row.im))+polar(row.f).spl;
 const phase=row=>Math.hypot(row.re,row.im)>1e-12?wrap(row.phase+polar(row.f).phi):NaN;
 const swatch=t=>{const x=clampR(t,0,1),k=Math.min(3,Math.floor(4*x)),arr=map==='phi'?[[72,35,147],[53,149,225],[98,221,167],[247,143,54],[72,35,147]]:[[22,55,131],[40,149,188],[61,194,163],[244,205,83],[193,49,44]];return 'rgb('+arr[k].map((v,i)=>Math.round(v+(4*x-k)*(arr[k+1][i]-v))).join(',')+')'};
 let coords;
 function scene(){
  const {w,d:D,h,poly,listener,sources,f,z}=data.room,r=data.room;
  const H=h+(r.roof==='flat'?0:r.rise);
  const a=iso?Math.min(480/(w+D),260/(.45*(w+D)+H)):Math.min(460/w,274/D);
  const X=(x,y)=>270+a*(iso?x-y+(D-w)/2:x-w/2),Y=(x,y,z=0)=>162+a*(iso?.45*(x+y-(D+w)/2)-z+H/2:y-D/2);
  coords=(x,y)=>[(x-270)/a+w/2,(y-162)/a+D/2];
  const pt=([x,y,z])=>[X(x,y),Y(x,y,z)];
  const polyTag=(points,fill,stroke,width=1)=>'<polygon points="'+points.map(pt).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round"/>';
  const text=(x,y,t,c='currentColor',size=12)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="middle" fill="'+c+'" font-weight="600">'+t+'</text>';
  const segment=(a,b,c,width=1)=>'<line x1="'+pt(a)[0]+'" y1="'+pt(a)[1]+'" x2="'+pt(b)[0]+'" y2="'+pt(b)[1]+'" stroke="'+c+'" stroke-width="'+width+'"/>';
  let s=polyTag(poly,dark?'#1f3141':'#e7f0f4',colors[0],2);
  if(iso){
   const top=[];
   poly.forEach(([x,y],i)=>{
    const [u,v]=poly[(i+1)%poly.length],k=w*r.ridge;
    s+=segment([x,y],[x,y,RoomShape14.height(r,x)],colors[0]);
    top.push([x,y,RoomShape14.height(r,x)]);
    if(r.roof==='gable'&&(x-k)*(u-k)<0)top.push([k,y+(k-x)*(v-y)/(u-x),H])
   });
   s+=polyTag(top,'none',colors[0])
  }
  const heat=map!=='off'&&result18;
  el('Scale').hidden=!heat;
  if(heat){
   const cur=polar(f),field=(A?result18.air:result18.furnished).field;
   const val=(q,i)=>map==='u'?db(q.u[i]*cur.amp*1e6):map==='phi'?(Math.hypot(q.re[i],q.im[i])>1e-12?wrap(Math.atan2(q.im[i],q.re[i])*deg+cur.phi):NaN):q.values[i]+cur.spl;
   const arr=[result18.air.field,result18.furnished.field].flatMap(q=>Array.from(q.values,(_,i)=>val(q,i)).filter(Number.isFinite));
   const hi=map==='phi'?180:arr.length?Math.ceil(Math.max(...arr)):0,lo=map==='phi'?-180:hi-40;
   const canvas=document.createElement('canvas'),n=canvas.width=field.cols,m=canvas.height=field.rows;
   const ctx=canvas.getContext('2d');
   for(let i=0;i<n*m;i++){
    const v=val(field,i);if(!Number.isFinite(v))continue;
    ctx.fillStyle=swatch((v-lo)/(hi-lo));ctx.fillRect(i%n,Math.floor(i/n),1,1)
   }
   const W=w*a/(n-1),B=D*a/(m-1);
   if(iso){
    const plane=poly.map(([x,y])=>[x,y,r.z]);
    s+='<defs><clipPath id="isoMask29">'+polyTag(plane,'#000','none')+'</clipPath></defs><g clip-path="url(#isoMask29)"><image transform="matrix(1 .45 -1 .45 '+X(0,0)+' '+Y(0,0,r.z)+')" x="'+(-W/2)+'" y="'+(-B/2)+'" width="'+(w*a+W)+'" height="'+(D*a+B)+'" opacity=".92" preserveAspectRatio="none" href="'+canvas.toDataURL()+'"/></g>'+polyTag(plane,'none',colors[0]);
   }else s+='<defs><clipPath id="frMask">'+polyTag(poly,'#000','none')+'</clipPath></defs><image x="'+(X(0,0)-W/2)+'" y="'+(Y(0,0)-B/2)+'" width="'+(w*a+W)+'" height="'+(D*a+B)+'" clip-path="url(#frMask)" preserveAspectRatio="none" href="'+canvas.toDataURL()+'"/>'+polyTag(poly,'none',colors[0],2);
   el('Scale').innerHTML='<span>'+lo+'</span><i style="background:linear-gradient(to right,'+[0,.25,.5,.75,1].map(swatch).join(',')+')"></i><span>'+hi+' '+(map==='phi'?'°':map==='u'?'дБ от 1 мкм/с':'дБ SPL')+'</span>'
  }
  const badge=(id,x,y,z,t,c)=>'<g data-pick="'+id+'"><circle cx="'+X(x,y)+'" cy="'+Y(x,y,z)+'" r="11" fill="'+c+'" stroke="'+(key===id?'#fcbe46':'#fff')+'" stroke-width="'+(key===id?3:1.4)+'"/>'+text(X(x,y),Y(x,y,z)+4,t,'#fff',11)+'</g>';
  let objects=[],badges='';
  function draw(o,id,c){
   const [x,y,z]=o.lo,[u,v,t]=o.hi,stroke=key===id?'#ffb239':heat?'white':'#2e4656';
   const q=[[x,y,t],[u,y,t],[u,v,t],[x,v,t]];
   let html='<g data-pick="'+id+'">';
   if(iso)html+=polyTag([[u,y,z],[u,v,z],q[2],q[1]],c,stroke)+polyTag([[u,v,z],[x,v,z],q[3],q[2]],c,stroke);
   html+=polyTag(q,heat?c+'50':c,stroke,key===id?2:1)+'</g>';
   objects.push({order:iso?t+x+y+u+v:t,html})
  }
  if(!A)data.items.forEach((o,i)=>{
   const key='o'+i;
   for(const v of G.pieces(o))draw(v,key,v.part==='screen'?'#415471':o.kind==='fridge'?'#a1bbca':'#be9162');
   badges+=badge(key,o.x,o.y,o.h,''+(i+1),'#784623')
  });
  sources.forEach((o,i)=>{
   const id='s'+i;draw(geo.speakers[i],id,o.enabled?'#3273b3':'#768396');
   badges+=badge(id,o.x,o.y,o.z,'А'+(i+1),'#13518d')
  });
  s+=objects.sort((a,b)=>a.order-b.order).map(x=>x.html).join('')+badges+badge('m',listener.x,listener.y,listener.z,'М','#117767');
  if(!iso)s+=text(270,Y(0,D)+21,'X · '+fmtR(w,2)+' м')+text(X(0,0)+5,Y(0,0)-10,'0')+text(X(w,0)-14,Y(0,0)-10,'Y ↓');
  el('Scene').innerHTML=s;
  el('Hint').textContent=iso?(heat?'Сечение на высоте '+fmtR(r.z,2)+' м. ':'')+'Перетаскивайте объекты на плане.':(A?'Без мебели. ':'Цифры — мебель. ')+'А — колонка, М — слушатель. Тяните метки по плану.';
  press('Iso',iso);press('Plan',!iso);press('AB',!A);
  el('AB').textContent=A?'A · без мебели':'B · с мебелью';el('Map').disabled=false
 }

 function charts(){
  const {air,furnished:B}=result18,all=[air,B],f=data.room.f,cur=polar(f),k=f-20;
  const rows=all.map(t=>t.rows[k]),vals=all.flatMap(t=>t.rows.map(level)).filter(Number.isFinite);
  const low=vals.length?5*Math.floor(Math.min(...vals)/5)-2:-20,high=vals.length?5*Math.ceil(Math.max(...vals)/5)+2:20;
  let svg='<svg viewBox="0 0 540 225" aria-label="АЧХ и фаза в точке прослушивания">';
  const X=f=>44+(f-20)*2.65;
  const txt=(x,y,t,a='end')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'" fill="currentColor" font-size="12">'+t+'</text>';
  for(const [top,h,fn,lo,hi,title] of [[17,85,level,low,high,'дБ SPL'],[131,66,phase,-180,180,'Фаза, °']]){
   const Y=v=>top+h*(hi-v)/(hi-lo);
   svg+=txt(5,top-5,title,'start');
   for(const v of [hi,(hi+lo)/2,lo])svg+='<path d="M44 '+Y(v)+'h477" stroke="var(--iLine)"/>'+txt(39,Y(v)+4,fmtR(v,0));
   for(let n=20;n<=200;n+=20){
    svg+='<path d="M'+X(n)+' '+top+'v'+h+'" stroke="var(--iLine)"/>';
    if(top>100)svg+=txt(X(n),214,n,'middle')
   }
   for(const [idx,q] of all.entries()){
    let path='',last=NaN;
    for(const row of q.rows){
     const n=fn(row);
     if(Number.isFinite(n))path+=(!Number.isFinite(last)||fn===phase&&Math.abs(n-last)>180?'M':'L')+X(row.f)+' '+Y(n);
     last=n
    }
    svg+='<path d="'+path+'" stroke="'+colors[idx]+'" fill="none" stroke-width="'+(idx?2.1:1.75)+'" '+(idx?'':'stroke-dasharray="6 3"')+'/>';
    if(B.limitHz<200)svg+='<rect x="'+X(Math.max(20,B.limitHz))+'" y="'+top+'" width="'+(521-X(Math.max(20,B.limitHz)))+'" height="'+h+'" fill="#eb88241e"/>'
   }
  }
  el('Charts').innerHTML=svg+'<path d="M'+X(f)+' 13v186" stroke="'+colors[2]+'" stroke-width="1.5"/></svg>';
  const v=rows.map(level),phi=rows.map(phase);
  const speed=all.map(q=>q.field.listenerU==null?NaN:q.field.listenerU*cur.amp*1e6);
  const stat=(l,a,b,n=1,delta=b-a)=>'<tr><td>'+l+'</td><td>'+fmtR(a,n)+'</td><td>'+fmtR(b,n)+'</td><td>'+signed(delta,n)+'</td></tr>';
  const title='<tr><th>'+f+' Гц</th><th style="color:'+colors[0]+'">A · без</th><th style="color:'+colors[1]+'">B · с мебелью</th><th>Δ B−A</th></tr>';
  el('Read').innerHTML='<table>'+title+stat('Уровень, дБ SPL',...v)+stat('Фаза, °',...phi,0,wrap(phi[1]-phi[0]))+
    (Number.isFinite(speed[0])?stat('Скорость, мкм/с',...speed,0):'')+'</table>';
  const row=rows[+!A],pieces=[...row.parts,row],max=Math.max(1e-12,...pieces.map(x=>Math.hypot(x.re,x.im)));
  el('Vector').innerHTML='<div class="i18note">'+(A?'A · без мебели':'B · с мебелью')+' · фазы вкладов и суммы</div><div class="frVectors">'+pieces.map(x=>{
   const amp=Math.hypot(x.re,x.im),angle=wrap(Math.atan2(x.im,x.re)*deg+cur.phi),u=amp/max*17,c=x===row?colors[1]:colors[3];
   return '<div><svg viewBox="-21 -21 42 42"><circle r="19.5" stroke="var(--iLine)" fill="var(--iBand)"/><path d="M-19 0H19M0 -19V19" stroke="var(--iLine)"/>'+
   (u>.001?'<g transform="rotate('+(-angle)+')"><path d="M0 0H'+u+'" stroke="'+c+'" stroke-width="2"/><path d="M'+u+' 0l-4 -3v6z" fill="'+c+'"/></g>':'')+
   '</svg><span><b>'+(x===row?'Σ':'АС '+(x.id+1))+'</b> '+(amp>1e-12?fmtR(angle,0)+'°':'—')+'<br>'+fmtR(db(amp)+cur.spl)+' дБ</span></div>'
  }).join('')+'</div>';
  const sep=row.parts.length===2?Math.abs(wrap((Math.atan2(row.parts[0].im,row.parts[0].re)-Math.atan2(row.parts[1].im,row.parts[1].re))*deg)):null;
  const grid=B.grid;
  el('Reason').textContent=(sep==null?'':'Разность фаз '+fmtR(sep,0)+'°. ')+(data.items.length?'Преграды меняют отражения, поэтому в этой точке волны могут как усиливать, так и ослаблять друг друга.':'Добавьте предмет. Пока кривые совпадают.')+
   ' Сетка '+fmtR(grid.step*100,1)+' см, тел '+grid.bodies+', экранов '+grid.screens+', мелких деталей вне сетки '+grid.missed+'. Позиции АС одинаковы. АЧХ расчётная. '+(data.decay==='fixed'?'RT60 одинаково.':data.decay==='sabine'?'Затухание по Сабину. Изменились и объём, и расчётное время спада.':'Для B использовано введённое время спада.');
  const warnings=[...new Set(all.flatMap(q=>q.warnings))];
  if(f>B.limitHz)warnings.unshift('Выше границы сетки. Значения не подтверждены.');
  el('Status').className=warnings.length?'i18warn':'i18note';
  el('Status').textContent=warnings.join(' ')
 }
 function paint(){
  scene();
  if(result18){charts();return}
  el('Status').className=status.startsWith('Сравниваем')?'i18note':'i18warn';
  el('Status').textContent=status;
  for(const id of ['Charts','Read','Vector','Reason'])el(id).textContent=''
 }
 for(const [kind,[name,w,d,h]] of Object.entries(G.presets))on(kind,()=>change(()=>{
  if(data.items.length>=32)throw Error('Максимум 32 предмета.');
  const o={kind,w,d,h,a:0,x:0,y:0,monitor:kind==='desk',da:0};
  key='o'+data.items.length;data.items.push(o);findSpace(o);A=false
 }));
 for(const origin of ['rect','shape'])on(origin==='rect'?'Rect':'Shape',()=>change(()=>{
  const next=make(origin);data={...next,flat:data.flat,items:data.items};key='s0'
 }));
 on('Reset',()=>change(()=>{data=structuredClone(initialData);key='s0';A=false}));
 on('Undo',()=>{if(history.length){({data,key}=history.pop());refresh()}});
 on('Plan',()=>{iso=false;scene()});on('Iso',()=>{iso=true;scene()});
 on('AB',()=>{A=!A;paint()});
 el('Map').onchange=e=>{map=e.target.value;scene()};
 el('Flat').onchange=e=>{data.flat=e.target.checked;summary();paint()};
 el('Decay').onchange=e=>change(()=>{data.decay=e.target.value},false);
 el('RTB').onchange=e=>change(()=>{data.measured=e.target.validity.valid?e.target.valueAsNumber:null},false);
 el('Quality').onchange=e=>{data.room.quality=+e.target.checked;refresh(false)};
 function tune(f){data.room.f=clampR(Math.round(f),20,200);refresh(false,90)}
 el('Band').oninput=e=>tune(e.target.valueAsNumber);
 el('Hz').onchange=e=>{if(e.target.reportValidity())tune(e.target.valueAsNumber)};
 on('Charts',e=>{const b=el('Charts').getBoundingClientRect();if(b.width)tune(20+((e.clientX-b.left)*540/b.width-44)/2.65)});
 const cv=el('Scene');
 function loc(e){const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(cv.getScreenCTM().inverse());return coords(q.x,q.y)}
 cv.onpointerdown=e=>{
  const id=e.target.closest('[data-pick]')?.dataset.pick;if(!id||drag)return;
  key=id;controls();
  if(!iso){const o=selected(),[x,y]=loc(e);drag={id:e.pointerId,x:x-o.x,y:y-o.y,before:snapshot(),moved:false};cv.setPointerCapture(e.pointerId)}
  scene()
 };
 cv.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const [u,v]=loc(e),r=data.room,o=selected(),x=+clampR(u-drag.x,0,r.w).toFixed(3),y=+clampR(v-drag.y,0,r.d).toFixed(3);
  if(x===o.x&&y===o.y)return;
  drag.moved=true;
  if(key[0]==='o')G.move(data,box,+key.slice(1),{x,y});else Object.assign(o,{x,y});
  el('X').value=x;el('Y').value=y;refresh(false)
 };
 cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const prev=drag;drag=null;if(prev.moved){rememberR(prev.before);refresh()}
 };
 on('Save',()=>{
  try{
   if(d.querySelector('input:invalid'))return d.querySelector('input:invalid').reportValidity();
   if(!result18||geo.errors.length)return;
   const furniture18=cleanFurniture18(data);replace({...p,furniture18});
   if(p.furniture18!==furniture18)return;
   d.close();notify('Сценарий с мебелью сохранён в проекте.')
  }catch(e){el('Status').textContent=e.message}
 });
 const url=URL.createObjectURL(new Blob([$('waveCode14').textContent],{type:'text/javascript'}));
 d.addEventListener('close',()=>{rev++;clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url)},{once:true});
 refresh()
}


;
/*@iris:end*/
// IRIS · MAC projection in a duct. Coordinates in mm for geometry, SI in the solver.
// No dependencies outside this closure: copied verbatim to a local Worker.
function solveFlow18(o,report=()=>{}){

 const {W,H,D,T,bend,slot,f,Q,nu,rho,ro,ri,floor,fins,grade}=o,PI=Math.PI;
 if(![W,H,D,T,f,Q,nu,rho].every(a=>a>0&&Number.isFinite(a)))throw Error('Нужны положительные размеры, частота и расход.');
 const d=Math.min(W,H),L=bend?D+T-H:D, h=d/grade, m=h*.001, area=m*m, pad=Math.ceil(grade*.68), b=pad+3;
 const nx=Math.round(W/h)+2*b,ny=Math.round(T/h)+2*b,nz=Math.round(D/h)+2*b, xy=nx*ny,N=xy*nz;
 if(N>950000||d>3*D||D<3*h)throw Error('Этой сетки недостаточно для пропорций канала. Измените шаг или длину.');
 const code=new Int8Array(N),coord=i=>[(i%nx-b+.5)*h,(Math.floor(i/nx)%ny-b+.5)*h,(Math.floor(i/xy)-b+.5)*h];
 const axes=[1,nx,xy],neigh=[1,-1,nx,-nx,xy,-xy],X=(i)=>i%nx,Y=i=>Math.floor(i/nx)%ny,Z=i=>Math.floor(i/xy);
 const B=D-H,wide=!o.side22&&(W>=H||floor);
 function lip(z,r,kind){return z>=r?0:kind==='radius'?r-Math.sqrt(Math.max(0,2*z*r-z*z)):r-z}
 // Quarter corner: the diagonal maps to the turn centre. The two sides
 // of a section have different path lengths at a sharp bend.
 function path(y,z){
   if(!bend||z<B)return z;
   if(y>=H)return D+y-H;
   if(z-B<=H-y)return B+H*.5*(z-B)/(H-y);
   return D-H*.5*(H-y)/(z-B);
 }
 function solid(x,y,z){
   if(o.ribT>0)for(const a of o.ribs){
     if(o.horizontal){
       if(Math.abs(y-a)<=Math.max(h,o.ribT)/2&&x<=o.ribH&&(!bend||z<B))return true;
     }else if(Math.abs(x-a)<=Math.max(h,o.ribT)/2&&
       ((!bend||z<B)&&y>=H-o.ribH||bend&&o.ribUp&&z>=B&&z<B+o.ribH&&y>=H-o.ribH))return true
   }
   for(const a of fins){
     const u=path(y,z),dx=a.x2-a.x1,dz=a.z2-a.z1;
     const t=((x-a.x1)*dx+(u-a.z1)*dz)/(dx*dx+dz*dz);
     if(!(t>=0&&t<=1))continue;
     if((x-a.x1-t*dx)**2+(u-a.z1-t*dz)**2<Math.max(h*1.04,a.t)**2/4)return true;
   }
   return false;
 }
 function voxel(x,y,z){
   if(z<0)return 2;  // outside front baffle
   if((bend?y>=T:z>=D)&&(!bend||z>=B-pad*h)){
     if(x < -o.left||x>W+o.right)return 0;
     if(bend){if(z>D||y>T+o.gap)return 0}
     else if(z>D+o.gap||y < -o.bottom||y>H+o.top)return 0;
     return 3
   }
   if(z>=D||bend&&y>=T)return 0;
   const ex=lip(z,ro,o.ko),inset=lip(bend?T-y:D-z,ri,o.ki);
   if(!slot)return (x-W/2)**2+(y-H/2)**2<=(W/2+ex+inset)**2?1:0;
   if(wide){
     if(x<0||x>=W||y < -ex-(floor?0:inset)||y>H+ex+(bend?0:inset)&&(z<B-inset||!bend))return 0;
   }else if(y<0||y>=H||x < -ex-(o.side22==='left'?0:inset)||x>W+ex+(o.side22==='right'?0:inset))return 0;
   return solid(x,y,z)?-1:1;
 }
 const list=[];
 for(let k=3;k<nz-3;k++)for(let j=3;j<ny-3;j++)for(let i=3;i<nx-3;i++){
   const v=i+nx*j+xy*k;
   const c=voxel((i-b+.5)*h,(j-b+.5)*h,(k-b+.5)*h);
   code[v]=c;
   if(c>0)list.push(v)
 }
 if(list.length>49000)throw Error('Более 49 тысяч ячеек воздуха. Уменьшите разрешение или проверьте пропорции.');
 // Orient each velocity face towards a positive coordinate. Open ends have
 // equal external pressure at each cut, with half-cell pressure gradients.
 const A=Int32Array.from(list),n=A.length,st=()=>new Float64Array(N),diag=st(),invd=st(),rhs=st(),pot=st();
 const links=[[],[],[]],open=[],acoustic=[],sample=[],zone=[],counts=new Uint32Array(nx+ny+nz);
 let ni=0,no=0;
 for(const i of A){
   const [x,y,z]=coord(i),t=code[i];
   let near=false;
   for(let a=0;a<6;a++){
     const s=neigh[a],j=i+s,c=code[j],r=a>>1;
     if(c===-1)near=true;
     if(c>0){
       diag[i]++;
       if(s>0)links[r].push(i);
       if(t===1&&c===2)acoustic.push(i-xy);
     }else if(t===2&&s===-xy&&Z(i)===3||t===3&&
       (X(i)===3&&s===-1||X(i)===nx-4&&s===1||Y(i)===ny-4&&s===nx||
        !bend&&(Y(i)===3&&s===-nx||Z(i)===nz-4&&s===xy)||
        bend&&s===-xy&&z-h<B-pad*h)){
       diag[i]+=2;
       if(t===3){rhs[i]+=2;ni++}else no++;
       open.push({i,r,k:s>0?i:j,sign:Math.sign(s),back:s>0?i-s:i,inner:t===3});
     }
   }
   if(!diag[i])throw Error('Изолированная ячейка воздуха. Проверьте зазоры и шаг.');
   invd[i]=1/diag[i];
   if(t===1){
     let g=0;
     if(near)g=4;
     else if(z<=ro+1.6*h)g=1;
     else if((bend?T-y:D-z)<=ri+1.6*h)g=2;
     else if(bend&&z>=B-1.6*h&&y<=H+1.6*h)g=3;
     sample.push(i);zone.push(g);
     if(!bend||z<B)counts[Z(i)]++;
     if(bend&&y>=H)counts[nz+Y(i)]++;
   }
 }
 if(!ni||!no||!acoustic.length)throw Error('Сетка не разрешает открытые концы или зазор. Уменьшите шаг и проверьте выход.');
 let amin=Infinity;
 for(const val of counts)if(val&&val<amin)amin=val;
 // Connectivity: reject an accidental wall through the entire mesh.
 const reach=new Uint8Array(N),queue=[acoustic[0]];
 for(let j=0;j<queue.length;j++)for(const s of neigh){
   const k=queue[j]+s;if(!reach[k]&&code[k]>0){reach[k]=1;queue.push(k)}
 }
 if(A.some(i=>!reach[i]))throw Error('Сетка разделила воздушный тракт. Проверьте перегородки, зазоры или задайте более мелкий шаг.');
 const r=st(),v=st(),ap=st();
 function laplacian(x,i){return diag[i]*x[i]-x[i-1]-x[i+1]-x[i-nx]-x[i+nx]-x[i-xy]-x[i+xy]}
 function poisson(x,tol){
   let rr=0;
   for(let k=0;k<n;k++){
     const i=A[k],e=rhs[i]-laplacian(x,i);r[i]=e;v[i]=e*invd[i];rr+=v[i]*e;
   }
   const limit=tol*tol*n;
   for(let it=0;rr>limit&&it<360;it++){
     let va=0;
     for(let k=0;k<n;k++){const i=A[k];ap[i]=laplacian(v,i);va+=ap[i]*v[i]}
     if(!(va>0))throw Error('Не удалось решить уравнение для давления.');
     let rr2=0,alpha=rr/va;
     for(let k=0;k<n;k++){
       const i=A[k];x[i]+=alpha*v[i];const e=r[i]-alpha*ap[i];r[i]=e;rr2+=e*e*invd[i]
     }
     let beta=rr2/rr;rr=rr2;
     for(let k=0;k<n;k++){const i=A[k];v[i]=r[i]*invd[i]+beta*v[i]}
   }
   if(!Number.isFinite(rr)||rr>limit*100)throw Error('Невязка давления велика. Упростите геометрию или измените сетку.');
 }
 poisson(pot,1e-10);
 const u=axes.map(st),F=axes.map(st),drive=axes.map(st),mask=axes.map(()=>new Uint8Array(N)),p=st();
 for(let a=0;a<3;a++){
   links[a]=Int32Array.from(links[a]);
   for(const i of links[a]){drive[a][i]=pot[i]-pot[i+axes[a]];mask[a][i]=1}
 }
 let unit=0;
 for(const e of open){
   const dv=e.sign*2*(pot[e.i]-Number(e.inner));drive[e.r][e.k]=dv;mask[e.r][e.k]=1;
   if(!e.inner)unit+=e.sign*dv;
 }
 if(!(unit>1e-9))throw Error('Сквозной расход отсутствует. Проверьте сечение.');
 const theta=2*PI*f,period=1/f,frames=24,amp=Q/area,bulk=amp/amin,dt0=period/frames;
 if(bulk/o.c>.22)throw Error('Скорость выше 0,22 М. Уменьшите сигнал для несжимаемой модели.');
 for(let a=0;a<3;a++)for(const j of links[a])u[a][j]=drive[a][j]*amp/unit;
 for(const e of open)u[e.r][e.k]=drive[e.r][e.k]*amp/unit;
 const data=[],prev=axes.map(st),pos=Float32Array.from(sample.flatMap(coord)),regions=Uint8Array.from(zone);
 // Kinetic storage from the cell-centred field, kinetic transport through
 // each pressure cut. This is a diagnostic balance, not a turbulence closure.
 function kinetic(){
   let s=0;
   for(let a=0;a<3;a++){
     const U=u[a],d=axes[a];
     for(let k=0;k<n;k++){const i=A[k],z=U[i]+U[i-d];s+=z*z}
   }
   return rho*m*area*s/8;
 }
 function transport(){
   let s=0;
   for(let j=0;j<open.length;j++){
     const e=open[j],normal=u[e.r][e.k];let mag=normal*normal;
     for(let a=0;a<3;a++)if(a!==e.r){
       const w=.5*(u[a][e.i]+u[a][e.i-axes[a]]);
       mag+=w*w;
     }
     s+=e.sign*normal*mag;
   }
   return rho*area*s/2;
 }
 let initial=0,flux=0,lastFlux=0;
 let t=0,peak=0,curlMax=0,pMax=0,steps=0,maxErr=0,maxDiv=0,maxCFL=0,work=0,drag=0,peakReverse=0,drift=0,mag=0;
 // MAC velocities at faces. First-order donor cell transport, explicit
 // diffusion. Odd extension of tangential velocity at stationary walls.
 function advance(end){
   let scale=0;
   for(let k=0;k<n;k++){
     const i=A[k],s=Math.abs(u[0][i])+Math.abs(u[1][i])+Math.abs(u[2][i]);
     if(s>scale)scale=s;
   }
   if(++steps>2100||scale>Math.max(14*bulk,200))throw Error('Слишком много подшагов или рост скорости. Уменьшите напряжение.');
   const dt=Math.min(end-t,period/(o.timeSteps||frames),.57*m/(Math.max(scale,bulk)+12*nu/m));
   maxCFL=Math.max(maxCFL,scale*dt/m);
   const tau=dt/m,mu=nu/m;
   for(let a=0;a<3;a++){
     const A=links[a],U=u[a],M=mask[a],s=axes[a],FF=F[a];
     for(let k=0;k<A.length;k++){
       const i=A[k],w=U[i];let acc=0;
       for(let d=0;d<3;d++){
         const h=axes[d],V=u[d];
         const vel=d===a?w:(V[i]+V[i-h]+V[i+s]+V[i+s-h])*.25;
         const lo=M[i-h]?U[i-h]:d===a?0:code[i]>=2&&code[i-h]===0&&rhsCut(i,-h)?w:-w;
         const hi=M[i+h]?U[i+h]:d===a?0:code[i]>=2&&code[i+h]===0&&rhsCut(i,h)?w:-w;
         acc+=mu*(hi+lo-2*w)-vel*(vel>=0?w-lo:hi-w);
       }
       FF[i]=w+tau*acc;
     }
   }
   for(const e of open)F[e.r][e.k]=u[e.r][e.k]+F[e.r][e.back]-u[e.r][e.back];
   const [a,b,c]=F;
   for(let k=0;k<n;k++){
     const i=A[k];rhs[i]=a[i-1]-a[i]+b[i-nx]-b[i]+c[i-xy]-c[i];
   }
   poisson(p,bulk*1.3e-6);
   const tn=t+dt,q1=amp*Math.cos(theta*tn),q0=amp*Math.cos(theta*t);
   let out=0;
   for(const e of open){F[e.r][e.k]+=2*e.sign*p[e.i];if(!e.inner)out+=e.sign*F[e.r][e.k]}
   const add=(q1-out)/unit, delta=(q1-q0)/unit;
   for(let a=0;a<3;a++){
     const s=axes[a],active=links[a],U=u[a],D=drive[a],FF=F[a];
     for(let k=0;k<active.length;k++){
       const i=active[k];U[i]=FF[i]+p[i]-p[i+s]+add*D[i];
     }
   }
   let incoming=0;
   for(const e of open){u[e.r][e.k]=F[e.r][e.k]+add*drive[e.r][e.k];if(e.inner)incoming-=e.sign*u[e.r][e.k]}
   maxErr=Math.max(maxErr,Math.abs(incoming-q1)/amp);
   const coeff=rho*m/dt;
   if(t>=period-1e-12){
     const factor=coeff*.5*(q1+q0)*area*dt;
     work+=factor*add;drag+=factor*(add-delta);
     const now=transport();flux+=(lastFlux+now)*.5*dt;lastFlux=now;
   }
   t=tn;
   return {coeff,add:add-delta-amp*theta*Math.sin(theta*t)*dt/unit};
 }
 function rhsCut(i,s){return mask[s===1||s===-1?0:s===nx||s===-nx?1:2][s>0?i:i+s]===1}
 function snapshot(j,pressure){
   const [vx,vy,vz]=u,vals=new Float32Array(sample.length*5),back=new Uint8Array(sample.length);
   let q=0,rev=0;
   for(const k of acoustic)q-=vz[k];
   maxErr=Math.max(maxErr,Math.abs(q-amp*Math.cos(theta*t))/amp);
   for(let k=0;k<sample.length;k++){
     const i=sample[k],idx=k*5,xyz=3*k;
     const x=vals[idx]=(vx[i]+vx[i-1])*.5,y=vals[idx+1]=(vy[i]+vy[i-nx])*.5,z=vals[idx+2]=(vz[i]+vz[i-xy])*.5;
     const pr=vals[idx+3]=(p[i]+pressure.add*pot[i])*pressure.coeff;
     const vel=Math.hypot(x,y,z);
     // Reference tangent follows the unit-pressure flow through the turn.
     const rx=drive[0][i]+drive[0][i-1],ry=drive[1][i]+drive[1][i-nx],rz=drive[2][i]+drive[2][i-xy];
     const along=(x*rx+y*ry+z*rz)/Math.max(1e-10,Math.hypot(rx,ry,rz));
     if(Math.abs(q)>.1*amp&&along*Math.sign(q) < -.05*bulk){back[k]=1;rev++}
     function deriv(U,h,s){
       const w=U[i]+U[i-h];
       return ((code[i+s]>0?U[i+s]+U[i+s-h]:-w)-(code[i-s]>0?U[i-s]+U[i-s-h]:-w))/(4*m)
     }
     const curl=vals[idx+4]=Math.hypot(deriv(vz,xy,nx)-deriv(vy,nx,xy),deriv(vx,1,xy)-deriv(vz,xy,1),deriv(vy,nx,1)-deriv(vx,1,nx));
     peak=Math.max(peak,vel);curlMax=Math.max(curlMax,curl);pMax=Math.max(pMax,Math.abs(pr));
     maxDiv=Math.max(maxDiv,Math.abs(vx[i]-vx[i-1]+vy[i]-vy[i-nx]+vz[i]-vz[i-xy])/bulk);
     if(j===frames*2)for(let a=0;a<3;a++){drift+=(u[a][i]-prev[a][i])**2;mag+=u[a][i]**2}
   }
   peakReverse=Math.max(peakReverse,rev/sample.length);
   data[j%frames]={vals,back,q:q*area,dp:pressure.add*pressure.coeff};
 }
 for(let j=1;j<=frames*2;j++){
   const end=j*dt0;let pressure;
   while(end-t>period*1e-10)pressure=advance(end);
   if(j===frames){initial=kinetic();lastFlux=transport();for(let a=0;a<3;a++)prev[a].set(u[a])}
   if(j>frames)snapshot(j,pressure);
   report(j/(2*frames));
 }
 if(![peak,pMax,work,drift,maxErr].every(Number.isFinite))throw Error('Расчёт потерял устойчивость. Уменьшите сигнал.');
 // Averaged RMS harmonic pressure (not radiated sound) in each zone.
 const bands=[];
 for(let reg=1;reg<=4;reg++){
   const cells=[];
   for(let k=0;k<sample.length;k++)if(regions[k]===reg)cells.push(5*k+3);
   if(!cells.length){bands.push(null);continue}
   const levels=[];
   for(let l=1;l<10;l++){
     const c=data.map((_,j)=>Math.cos(2*PI*j*l/frames)),s=data.map((_,j)=>Math.sin(2*PI*j*l/frames));
     let power=0;
     for(const i of cells){
       let re=0,im=0;
       for(let j=0;j<frames;j++){re+=data[j].vals[i]*c[j];im+=data[j].vals[i]*s[j]}
       power+=re*re+im*im;
     }
     levels.push(Math.sqrt(2*power/cells.length)/frames)
   }
   bands.push(levels);
 }
 const storage=kinetic()-initial,loss=drag-flux-storage;
 return {data,pos,regions,bands,peak,pMax,curlMax,peakReverse,steps,work,drag,storage,flux,loss,drift:Math.sqrt(drift/Math.max(1e-25,mag)),maxCFL,maxDiv,maxErr,vol:n,area:amin*h*h,h};
}


function cleanFlow18(v){
 if(!v||typeof v!=='object'||!(v.f>=10&&v.f<=1000&&v.volts>0&&v.volts<=1000))return null;
 return {f:+v.f,volts:+v.volts,grade:[4,5,7,9].includes(v.grade)?v.grade:5};
}
function flowInput18(project,f,volts,grade,readSection){
 // The voxelizer supports a circle and a slot, never a disc of width pd in place of an oval.
 if(Tube29.has(project))throw RangeError('Для овала объёмная сетка ещё не проверена.');
 const q=working({...project,volts}),s=section17(q,f,volts),g=s.g;
 const r29=simulate({...q,volts,probeFlow29:true,source13:true,phasorTrace15:true,sourceHz13:f}).rows[0],src=r29.source13;
 // Read the existing acoustic solution before optional local loss iterations.
 if(readSection&&!q.slot&&g.gap13?.area>0&&[r29.airMean,r29.airGap].every(Number.isFinite))readSection(r29);
 const z=src.outputs15.slice(1).reduce((a,r)=>[a[0]+r.flow[0],a[1]+r.flow[1]],[0,0]);
 const phase=Math.atan2(src.v[1],src.v[0])-Math.atan2(z[1],z[0]),Q=Math.hypot(...z)*Math.SQRT2;
 const slotFrame=g.bend?Elbow29.frame(q):null;
 const W=g.sw,H=g.sh,D=g.bend?slotFrame.D-q.t:q.pl,T=g.bend?H+q.t+g.up:H;
 const horizontal=q.ribDir==='h',ribs=[g.ribX,g.ribX2].slice(0,g.ribCount).map(x=>horizontal?g.py+H/2-x:x-g.px+W/2);
 const fins=q.slot&&Array.isArray(q.fins18)?q.fins18:[];
 const minArea=fins.length&&typeof finGeom18==='function'?finGeom18(q).minArea:g.a;
 if(!(Q>0&&minArea>0&&[phase,W,H,D,T].every(Number.isFinite)))throw Error('Не удалось получить расход или проходное сечение.');
 if(f*q.pl/1000/q.speed>.22)throw Error('Слишком длинный порт для несжимаемой модели. Выберите частоту до '+Math.floor(220*q.speed/q.pl)+' Гц.');
 if(g.topGap<.5*Math.min(W,H)/grade)throw Error('Зазор меньше половины ячейки. Измельчите сетку или проверьте длину.');
 const uArg=Math.atan2(z[1],z[0]),pressure=Math.SQRT2*Math.hypot(...src.pc),pPhase=Math.atan2(src.pc[1],src.pc[0])-uArg,branches=src.outputs15.slice(1).map(({flow})=>[1000*Math.SQRT2*Math.hypot(...flow),Math.atan2(flow[1],flow[0])-uArg]);
 const flow=src.flow29,err29=Math.hypot(...[0,1].map(k=>flow.reduce((a,v)=>a+v[k],0)))/Math.max(1e-14,...flow.map(v=>Math.hypot(...v)));
 const balance=flow.map(([u,v])=>[1000*Math.SQRT2*Math.hypot(u,v),Math.atan2(v,u)-uArg]);
 return {balance,err29,R:r29.portR,spl:r29.spl,phase29:r29.phase,z:r29.z,W,H,D,T,minArea,f,volts,grade,Q,pressure,pPhase,branches,nu:s.nu,rho:1.81e-5/s.nu,c:q.speed,  ro:q.slot?g.bevelOuter:Bell29.outside(q),ri:q.slot?g.bevelInner:Bell29.inside(q),
  ko:q.slot?g.edgeOuter:'radius',ki:q.slot?g.edgeInner:'radius',slot:q.slot,
  side22:g.wall22||null,floor:q.floor&&q.slot,bend:g.bend,mode:s.mode,gap:g.topGap,left:g.px-W/2-q.t,right:(slotFrame?.W??Dock26.width(q))-q.t-g.px-W/2,bottom:(slotFrame?.H??Dock26.height(q))-q.t-g.py-H/2,top:g.py-H/2-q.t,
  horizontal,ribs,ribT:g.ribT,ribH:g.ribH,ribUp:g.ribUp,fins,phase,exc:s.exc,fb:s.fb,delta:s.delta,limit:s.limit};
}
function openFlow18(){
 if(p.bp22)return bp22Blocked();
 if(multi20(p))return warnOneTube20();
 if(document.getElementById('fl18'))return;
 if(Tube29.has(p))return limitedFlow29('Поток в порту','Для овала объёмная сетка ещё не проверена.');
 if(!p.vent||p.horn||p.fold){
   lab18('Поток в порту','Объёмная модель','<p class="i18note">Выберите фазоинвертор с круглым, щелевым или Г-образным портом. Для закрытого ящика, рупора и лабиринта эти граничные условия неприменимы.</p>');return
 }
 const g=portGeometry(p),saved=cleanFlow18(p.flow18),f0=saved?.f||Math.min(1000,Math.max(10,Math.round((result?.fb||+freq||40)*10)/10));
 const d=lab18('Поток в порту','3D · нестационарная модель',`
 <div class="i18row">
 <label>Частота, Гц <input id="flFreq" type="number" min="10" max="1000" step=".1"></label>
 <button id="flFb">На Fb</button>
 <label>Сигнал, В RMS <input id="flVolts" type="number" min="0.001" max="1000" step=".1"></label>
 <label>Сетка <select id="flGrade"><option value="4">4 · эскиз</option><option value="5">5 · быстрая</option><option value="7">7 · мелкая</option><option value="9">9 · детальная</option></select></label>
 <label><input id="flLoad29" type="checkbox"> Учесть потери потока на этой частоте</label><button id="flCheck">Сверить сетки</button><button id="flTimeCheck">Проверить шаг времени</button><button id="flStop">Остановить</button>
 </div>
 <div id="flEdit" class="i18row i18card"></div>
 <p id="flResolution29" class="i18note" hidden></p>
 <p id="flClearance29" class="i18note" role="status" hidden></p>
 <p id="flSection29" class="i18note" hidden></p>
 <div class="i18row"><strong id="flStatus" role="status"></strong><progress id="flProg" max="100" value="0"></progress></div>
 <div class="i18row">
 <select id="flShow" aria-label="Поле"><option value="speed">Скорость</option><option value="curl">Вихревость</option><option value="press">Давление</option><option value="back">Обратный поток и застой</option></select>
 <select id="flPlane" aria-label="Срез"><option value="-1">Объём 3D</option><option value="0">Сбоку · X</option><option value="1">Сверху · Y</option><option value="2">Спереди · Z</option></select>
 <label>Срез <input type="range" min="0" max="100" value="41" id="flSlice"></label><span id="flLoc"></span>
 <label><input id="flVec" type="checkbox" checked> Векторы</label>
 <button id="flReset">Сбросить вид</button>
 </div>
 <div class="i18grid" id="flPics">${[0,1].map(i=>'<div class="flPanel"><b id="flTitle'+i+'"></b><canvas id="flView'+i+'" aria-label="Поле потока '+(i?'после':'до')+'"></canvas><div id="flCue'+i+'"></div></div>').join('')}</div>
 <div class="i18row flStrip"><button id="flPlay">Пауза</button><input id="flStep" type="range" min="0" max="23" value="0" aria-label="Фаза"><b id="flAngle">0°</b><span id="flKey"></span></div>
 <div class="i18note" id="flProbe">Поверните объём мышью. Наведите на точку для проверки трёх компонент. Фазы совмещены по пику расхода наружу.</div>
 <div id="flReport"></div>
 <details><summary>Пульсации потока и свист</summary><div id="flNoise"></div>
 <h3>Измерение · запись микрофона</h3><div id="flMic"></div></details>
 <details><summary>Инженерный режим · метод и границы расчёта</summary>
 <p>Оценка для синуса. Источники — геометрия проекта и комплексные RMS-расходы IRIS, заданные частота, напряжение, фильтры, параметры динамика и воздуха. На фасаде Q(t) = √2 |ΣQᵢ| cos θ. Положительное направление у диффузора и порта — наружу. Фаза скорости диффузора относительно потока взята из той же модели без условной утечки, смещение отстаёт от скорости на 90°. Расход ветвей внутри области перераспределяет поле давления. По умолчанию нагрузка линейная. Для связи с 3D включите «Учесть потери потока». Сопротивление R = 2 f E / Q²пик уточняется по потерям E за цикл до сходимости. Выбираем большее из линейной и численной оценок, чтобы не складывать одни потери дважды. Инерцию берём из линейной модели. Численная вязкость может завысить потери. Пересчёт действует только в этом окне, для выбранных частоты и напряжения. Сверяйте сетки и шаг времени.</p>
 <p>Метод проекции Чорина на разнесённой сетке MAC. Три компоненты скорости в уравнениях Навье — Стокса для несжимаемого воздуха. Перенос против потока первого порядка, явная вязкость μ = 1,81·10⁻⁵ Па·с при 20 °C, прилипание к стенкам. Давление из уравнения Пуассона, PCG с диагональным предобусловливанием. Условные открытые области снаружи и в коробе обрезаны примерно в 0,7 меньшего размера сечения. На срезах заданы равномерные давления, снаружи ноль, внутри подбирается для Q(t). Ближняя стенка ограничивает внутреннее устье. Корпус динамика, распорки вне канала и весь объём короба не моделируются.</p>
 <p>Красное выделение в режиме обратного потока показывает движение против локального потенциального течения, включая поворот. Порог продольной скорости 5% от пиковой средней скорости в узком сечении сетки. Жёлтый показывает модуль скорости ниже 10% того же ориентира. Оба признака отключены вблизи смены направления, при |Q| &lt; 10% амплитуды. Обратный ход приведён по максимальной доле объёма канала за цикл. Он может сопровождать отрыв потока, но не доказывает его.</p>
 <p>Показан второй из двух циклов, 24 фазы с адаптивными подшагами. «Проверить шаг времени» повторяет расчёт при том же пространственном шаге с ограничением Δt ≤ T/96 вместо T/24. Первый цикл стартует с потенциального потока. Невязка циклов — L₂-разница полей скоростей при 0° относительно второго. Баланс сравнивает потоки на открытых границах и у фасада с амплитудой Q. Сходимость по шагу проверяйте повторным расчётом. Сетка ступенчатая. Тонкие перегородки могут расширяться до ячейки, скругления и щели меньше шага теряются. Локальные пики, завихрённость и отрыв чувствительны к сетке. Это не DNS и не акустический прогноз.</p>
 <p>Работа давления за цикл ∫Δp Q dt. Инерционная часть пропорциональна dQ/dt и возвращает энергию за период. Из работы вычитаем перенос кинетической энергии наружу ∫∫½ρ|v|²vₙ dS dt и изменение её запаса в объёме. Остаток включает вязкое рассеяние, численные потери и погрешность баланса. Отрицательный остаток указывает на ошибку баланса, количественный вывод невозможен. Для изготовления нужны сеточная и временная сходимость, синхронные замеры расхода и давления у обоих концов при том же напряжении.</p>
 <p>Ориентиры применимости — локальное M &lt; 0,1 и длина канала мала относительно длины волны. Встроенный предел L/λ = 0,22. Сильные градиенты в пограничном слое без разрешения сеткой количественно не воспроизводятся. Численный метод — Harlow &amp; Welch, 1965, DOI 10.1063/1.1761178 и Chorin, 1968, DOI 10.1090/S0025-5718-1968-0242392-2.</p>
 </details>
 <div class="i18row"><button id="flKeep" class="i18primary">Запомнить частоту, сигнал и сетку</button><span class="i18note">Пробы геометрии действуют только в этом окне.</span></div>`);
 d.id='fl18';
 const e=name=>d.querySelector('#fl'+name),num=(v,d=2)=>Number.isFinite(v)?(+v.toPrecision(d)).toString().replace('.',','):'—';
 const hint='Поверните объём мышью. Наведите на точку для проверки трёх компонент. Фазы совмещены по пику расхода наружу.';
 const mic=whistle17(e('Mic')),cn=[e('View0'),e('View1')],hasFins=!!(p.slot&&p.fins18?.length);
 let demo=!p.rib&&!hasFins&&p.slot,edit={},baseline=false;
 e('Freq').value=f0;e('Volts').value=saved?.volts||p.volts;e('Grade').value=saved?.grade||5;
 function toolbar(){
   e('Edit').hidden=!p.slot;
   if(!p.slot)return;
   edit={bevelOuter:g.bevelOuter,bevelInner:g.bevelInner,edgeOuter:g.edgeOuter,edgeInner:g.edgeInner};
   const row=e('Edit');
   row.innerHTML='<b>Проба</b>';
   const add=(name,key,min,max,step=.5)=>{
      const label=document.createElement('label');
      label.innerHTML=name+' <input type="range" min="'+min+'" max="'+max+'" step="'+step+'"> <span></span>';
      const slider=label.querySelector('input'),out=label.querySelector('span');
      out.textContent=num(edit[key],4)+' мм';slider.value=edit[key];slider.disabled=min>=max;
      slider.oninput=()=>{edit[key]=+slider.value;out.textContent=num(edit[key],4)+' мм';queue()};
      row.append(label);
   };
   for(const k of ['Outer','Inner']){
     const kind=document.createElement('select');kind.setAttribute('aria-label',k==='Outer'?'Фасад':'Внутри');
     kind.innerHTML='<option value="radius">Радиус</option><option value="chamfer">Скос</option>';
     kind.value=edit['edge'+k];kind.onchange=()=>{edit['edge'+k]=kind.value;queue()};
     row.append(kind);add(k==='Outer'?'Фасад':'Внутри','bevel'+k,0,g['bevelMax'+k]);
   }
   if(demo){
     Object.assign(edit,{rib:true,ribCount:1,ribX:g.px,ribH:g.sh,ribT:Math.min(p.t,g.sw/6),ribDir:'v',ribUp:g.bend});
   }
   if(demo||p.rib){
     const horiz=!demo&&p.ribDir==='h',center=horiz?g.py:g.px,span=horiz?g.sh:g.sw,t=demo?edit.ribT:g.ribT;
     if(!demo)Object.assign(edit,{ribX:g.ribX,ribX2:g.ribX2});
     add(demo?'Пример · ребро':'Ребро 1','ribX',center-(span-t)/2,g.ribCount===2?g.ribX2-t:center+(span-t)/2);
     if(g.ribCount===2)add('Ребро 2','ribX2',g.ribX+t,center+(span-t)/2);
   }
   if(hasFins)row.append('Перегородки из редактора · '+p.fins18.length);
   const btn=document.createElement('button');btn.textContent='Вернуть исходное';btn.onclick=()=>{toolbar();queue()};row.append(btn);
   const lab=document.createElement('label');lab.innerHTML='<input type="checkbox"> До = проект';lab.firstChild.checked=baseline;lab.firstChild.onchange=()=>{baseline=lab.firstChild.checked;queue()};row.append(lab);
 }
 toolbar();
 let token=0,timer,worker,url,items=[],fields=[],phase=0,playing=!window.matchMedia('(prefers-reduced-motion: reduce)').matches,angle=-.88,tilt=.42;
 let hits=[[],[]],dragging=null,scales=[1,1,1],closed=false,compared=null;
 function stop(){
   token++;clearTimeout(timer);worker?.terminate();worker=null;
   if(url)URL.revokeObjectURL(url);url=null;
 }
 function status(msg,percent){
   e('Status').textContent=msg;e('Prog').hidden=percent==null;e('Stop').disabled=percent==null;
   if(percent!=null)e('Prog').value=percent;
 }
 function clear(){
   fields=[];hits=[[],[]];compared=null;
   e('Keep').disabled=true;
   for(const key of ['Noise','Report','Cue0','Cue1','Key','Probe','Loc'])e(key).replaceChildren();
   cn.forEach(v=>v.width=v.width);
   mic.update({f:0,mode:0});
 }
 // Mirror the centre samples and Z padding in solveFlow18 without altering the grid.
 function describeClearance29(){
   const msg=e('Clearance29'),ref=e('Section29'),grade=+e('Grade').value;
   msg.hidden=ref.hidden=true;msg.replaceChildren();ref.replaceChildren();
   const D=p.pl,h=g.sw/grade,gap=g.topGap;
   if(p.slot||!(gap>0&&h>0&&D>0)||![D,gap,h].every(Number.isFinite))return;
   const last=Math.round(D/h),pad=Math.ceil(grade*.68),end=last+pad;
   if(!Number.isSafeInteger(end))return;
   let count=0;
   for(let i=-1;i<pad;i++){
     const z=(last+i+.5)*h;
     if(z>=D&&z<=D+gap)count++;
   }
   const en=document.documentElement.lang==='en',txt=(a,b)=>en?b:a;
   const fmt=v=>en?String(+v.toFixed(2)):n18(v,2);
   const beyond=D+gap>end*h+1e-8;
   msg.hidden=false;
   msg.dataset.layers=String(count);
   msg.className=!beyond&&count<2?'i18warn':'i18note';
   msg.textContent=txt('Зазор '+fmt(gap)+' мм · шаг '+fmt(h)+' мм. ','Gap '+fmt(gap)+' mm · cell '+fmt(h)+' mm. ')+
     (beyond?txt('Стенка за границей локальной карты.','The wall is beyond the local grid.'):
      txt('Слоёв ячеек в зазоре — '+count+'. ','Cell layers in gap — '+count+'. ')+
       (count===0?txt('Сетка пропустила зазор. Смените шаг.','The grid misses the gap. Change the cell size.'):
        count===1?txt('Один слой. Карта годится только для эскиза. Пик в ячейке и потери ненадёжны.','One layer. Use the map as a sketch only. Cell peak and loss estimates are unreliable.'):
        txt('Проверьте сходимость на разных сетках.','Check convergence across grids.')));
 }
 function showSection29(row){
   const el=e('Section29'),en=document.documentElement.lang==='en';
   const fmt=v=>en?String(+v.toFixed(3)):n18(v,3);
   el.hidden=false;
   el.textContent=en?'Acoustic reference at '+fmt(row.f)+' Hz · section-averaged peaks. Throat '+fmt(row.airMean)+' m/s · gap '+fmt(row.airGap)+' m/s. A grid cell shows a local value.':
     'Основной расчёт при '+fmt(row.f)+' Гц · пики по сечению. В трубе '+fmt(row.airMean)+' м/с · в зазоре '+fmt(row.airGap)+' м/с. В ячейке показана местная скорость.';
 }
 function queue(check=false){
   stop();clear();status('Подготовка расчёта…',0);
   describeClearance29();
   const desc=e('Resolution29');desc.hidden=true;desc.replaceChildren();
   if(Bell29.on(p)){
     const step=p.pd/Number(e('Grade').value);
     // A geometric radius in the input does not imply a resolved shape on a coarse grid.
     const small=[Bell29.outside(p),Bell29.inside(p)].some(r=>r>0&&r<2*step);
     const en=document.documentElement.lang==='en';
     desc.hidden=false;
     desc.textContent=en?'Outer R '+Bell29.outside(p)+' mm · inner R '+Bell29.inside(p)+' mm · cell '+step.toFixed(2)+' mm.':
       'Снаружи R '+n18(Bell29.outside(p),3)+' мм · внутри R '+n18(Bell29.inside(p),3)+' мм · шаг '+n18(step,2)+' мм.';
     if(small)desc.textContent+=en?' Fewer than two cells per radius. Check grid sensitivity before comparing the ends.':
        ' На один из радиусов приходится меньше двух ячеек. Сверьте сетки перед сравнением кромок.';
   }
   const id=token;
   timer=setTimeout(()=>{
     try{
       const f=+e('Freq').value,V=+e('Volts').value,grade=+e('Grade').value;
       const q0=baseline?p:{...p,rib:false,ribUp:false,fins18:[]},q1={...p,...edit};
       items=[q0,q1].map((q,i)=>flowInput18(q,f,V,grade,i?showSection29:null));
       e('Title0').textContent=baseline||!p.slot?'До · проект':'До · без рёбер';
       e('Title1').textContent=demo?'После · пример с ребром':!p.slot?'Круглый порт · контроль':'После · проект с пробными правками';
       const same=JSON.stringify(items[0])===JSON.stringify(items[1]),jobs=same?[items[0]]:items.slice();
       if(check)jobs.push(check==='time'?{...items[1],timeSteps:96}:{...items[1],grade:grade>=7?5:7});
       const body='const run='+solveFlow18.toString()+';onmessage=({data})=>{try{const result=run(data,p=>postMessage({p}));postMessage({result})}catch(err){postMessage({error:err.message})}}';
       url=URL.createObjectURL(new Blob([body],{type:'text/javascript'}));
       worker=new Worker(url);let j=0;
       const results=[],load=e('Load29').checked,baseline29=items.slice(),steps=jobs.map(()=>0),projects=[q0,q1];
       const fail=msg=>{if(token===id){stop();clear();status(msg)}};
       worker.onerror=v=>fail('Ошибка фонового расчёта. '+(v.message||'Проверьте поддержку Worker в браузере.'));
       worker.onmessage=({data})=>{
         if(token!==id)return;
         if(data.error){fail(data.error);return}
         if(!data.result){status('Расчёт '+(j+1)+' из '+jobs.length+' · '+Math.round(data.p*100)+' %',(j+data.p)/jobs.length*100);return}
         if(load){
          try{
           const field=data.result,item=jobs[j],ix=j===0?0:1,project=projects[ix];
           if(field.peak/item.c>=.1||field.loss<0||field.drift>.1||field.maxErr>.005)
            return fail('Связь с потоком ненадёжна. Проверьте сходимость без учёта потерь или уменьшите сигнал.');
           const target=Math.max(baseline29[ix].R,2*f*field.loss/item.Q**2),scale=Math.max(1e-9,target,item.R);
           if(!Number.isFinite(target))return fail('Не удалось вычислить потери.');
           if(Math.abs(target-item.R)>.02*scale){
            if(++steps[j]>7)return fail('Нагрузка не сошлась за 7 уточнений. Уменьшите сигнал или проверьте сетку.');
            const next=flowInput18({...project,probeR29:steps[j]===1?target:(target+item.R)/2},f,V,item.grade);
            jobs[j]={...next,timeSteps:item.timeSteps};worker.postMessage(jobs[j]);return
           }
           if(j<(same?1:2))items[ix]=item;
           if(same&&j===0)items[1]=item;
          }catch(err){return fail(err.message)}
         }
         results.push(data.result);j++;
         if(j<jobs.length){worker.postMessage(jobs[j]);return}
         stop();
         fields=[results[0],results[same?0:1]];compared=check?results[j-1]:null;
         scales=['peak','curlMax','pMax'].map(k=>Math.max(...fields.map(r=>r[k]),1e-10));
         mic.update({f,mode:items[1].mode});
         status('Оценка · '+num(f,4)+' Гц · '+num(V,4)+' В RMS · измерений в модели нет');
         e('Keep').disabled=false;e('Keep').textContent='Запомнить частоту, сигнал и сетку';e('Probe').textContent=hint;
         report(check,projects,baseline29,load);paint();
       };
       worker.postMessage(jobs[0]);
     }catch(err){stop();clear();status(err.message)}
   },170)
 }


 function report(check,projects,baseline29,load){
   const [a,b]=fields,[A,B]=items;
   let html='<div class="i18grid"><div class="i18card"><table><thead><tr><th>Расчёт</th><th>До</th><th>После</th><th>Δ</th></tr></thead><tbody>';
   function row(label,x,y){
     const u=y-x;
     html+='<tr><th>'+label+'</th><td>'+num(x,3)+'</td><td>'+num(y,3)+'</td><td>'+(u>0?'+':'')+num(u)+'</td></tr>';
   }
   row('Мин. сечение, см²',A.minArea/100,B.minArea/100);
   row('Q пик, л/с',A.Q*1000,B.Q*1000);
   row('Пик в ячейке, м/с',a.peak,b.peak);
   row('Обратный ход, % объёма',a.peakReverse*100,b.peakReverse*100);
   row('Работа без инерции, мДж',a.drag*1000,b.drag*1000);
   row('Перенос через границы, мДж',a.flux*1000,b.flux*1000);
   row('Изменение запаса, мДж',a.storage*1000,b.storage*1000);
   row('Потери модели, мДж/цикл',a.loss*1000,b.loss*1000);
   row('Настройка, Гц',A.fb,B.fb);
   row('Нагрузка R, Па·с/м³',A.R,B.R);
   row('SPL, дБ',A.spl,B.spl);
   row('Импеданс, Ом',A.z,B.z);
   if(load)row('Δ к линейной модели, дБ',A.spl-baseline29[0].spl,B.spl-baseline29[1].spl);
   row('Ход диффузора, мм',A.exc,B.exc);
   row('Баланс · ошибка, %',a.maxErr*100,b.maxErr*100);
   row('Между циклами, %',a.drift*100,b.drift*100);
   html+='</tbody></table></div><div class="i18card"><b>Что меняется</b><p>'+
     (A.minArea>B.minArea?'Перегородка сужает проход. При том же расходе в узком месте скорость выше. ':A.minArea<B.minArea?'После расширения тот же расход требует меньшей средней скорости. ':'Минимальное сечение одинаково. ')+
     'Расход пересчитан для каждого порта при одном напряжении. Потоку приходится огибать препятствия. Вблизи стенки он может сменить направление раньше основной струи.</p>'+
     '<p>До → после. Фаза скорости диффузора относительно потока '+[A,B].map(o=>num(Math.atan2(Math.sin(o.phase),Math.cos(o.phase))*180/Math.PI,3)+'°').join(' → ')+'.</p>'+
     '<p>Шаг '+num(b.h,3)+' мм · ячеек воздуха '+a.vol+' → '+b.vol+' · шагов по времени '+a.steps+' → '+b.steps+' · CFL до '+num(Math.max(a.maxCFL,b.maxCFL))+'. Сечение сетки на прямых участках '+num(a.area/100,3)+' → '+num(b.area/100,3)+' см². Толщина слоя Стокса '+num(1000*B.delta)+' мм.</p>'+
     '</div></div><p class="i18warn">Численная оценка. Пограничный слой и мелкие кромки могут быть тоньше ячейки. Работа за цикл включает численные потери и обмен через границы. Измерений для выбора конструкции нет.'+
     (b.peak/B.c>.1||a.peak/A.c>.1?' Скорость выше 0,1 М. Несжимаемая модель ненадёжна.':'')+
     (Math.max(a.drift,b.drift)>.1?' Различие циклов более 10%. Поток ещё не установился.':'')+
     (Math.max(a.maxErr,b.maxErr)>.005?' Ошибка баланса превышает 0,5%. Не используйте результат для выводов.':'')+
     (a.loss<0||b.loss<0?' Отрицательный остаток энергии. Баланс не замкнулся, сравнивать потери нельзя.':'')+
     (B.exc>p.xmax&&p.xmax>0?' Расчётный ход выше Xmax.':'')+'</p>';
   if(compared){
     const c=compared;
     html+='<p class="i18note"><b>После · '+(check==='time'?'проверка шага времени':'сверка сеток')+'.</b> Шаг '+num(b.h)+' → '+num(c.h)+' мм, подшагов за два цикла '+b.steps+' → '+c.steps+'. Скорость '+num(b.peak)+' → '+num(c.peak)+' м/с ('+num((c.peak/b.peak-1)*100)+' %), потери модели '+num(b.loss*1000)+' → '+num(c.loss*1000)+' мДж, ошибка баланса '+num(c.maxErr*100)+' %. '+(check==='time'&&b.steps===c.steps?'Автоматический шаг уже мал, число шагов не изменилось. ':'')+'Для проверки сходимости нужны дополнительные расчёты с меньшим шагом.</p>';
   }
   e('Report').innerHTML=html+'<p>Баланс в камере. Положительные расходы направлены наружу. Сжатие учитывает податливость и поглощение. Невязка до '+(100*Math.max(A.err29,B.err29)).toExponential(2)+' %.</p><button id="flFlex29">С учётом вибраций стенок</button><div id="flFlexResult29" class="i18note" role="status"></div>';
   const btn=e('Flex29'),dest=e('FlexResult29');
   btn.onclick=()=>{
    btn.disabled=true;dest.textContent='Сборка матриц…';
    try{
      const ticket=projectClock2.token(),jobs=[A,B].map((o,i)=>{
       const q={...projects[i],volts:o.volts,probeR29:o.R,source13:true,sourceHz13:o.f,phasorTrace15:true};
       return {job:workerJob2(q,projectLine(q)),f:o.f}
      });
      const compute29=({data})=>{try{
        postMessage({ticket:data.ticket,rows:data.jobs.map(({job,f})=>{
          const {q,g}=ProjectInputs2.read(job);
          const model=Flex13.prepare(q,g,Flex13.settings(q.flex13)),src=simulate(q).rows[0].source13;
          const {spl,phase,skin}=Flex13.response(model,f,src,true);return [spl,phase,skin]
        })})
      }catch(err){postMessage({ticket:data.ticket,error:err.message})}};
      const uri=URL.createObjectURL(new Blob([$('flexCode13').textContent,';self.onmessage='+compute29.toString()],{type:'text/javascript'}));
      const worker29=new Worker(uri);URL.revokeObjectURL(uri);
      let ended=false;
      const end29=()=>{ended=true;btn.disabled=false;worker29.terminate();d.removeEventListener('close',end29)};
      d.addEventListener('close',end29);
      worker29.onerror=err=>{if(!ended&&d.open&&projectClock2.current(ticket))dest.textContent=err.message;end29()};
      worker29.onmessage=({data:{rows,error,ticket:reply}})=>{
       if(ended||!d.open||!projectClock2.accept(ticket,reply))return end29();
       end29();if(error){dest.textContent=error;return}
       const data=rows.map(([spl,phase,skin],i)=>(i?'После':'До')+' · '+num(spl,4)+' дБ SPL · '+num(phase,4)+'° · вклад стенок '+num(skin,4)+' дБ SPL');
       dest.textContent=data.join('  /  ')+'. Давление действует на панели. Расход для оценки сопротивления получен при жёстких стенках. Внутренние пластины потока не добавляют жёсткость несущим панелям.'
      };worker29.postMessage({ticket,jobs})
    }catch(err){dest.textContent=err.message;btn.disabled=false}
   };
   let noise='<h3>Расчёт · локальное давление в варианте «После»</h3><p>Среднеквадратичное давление гармоник по ячейкам зоны, Па. Частота продольной моды ≈ '+num(B.mode,3)+' Гц по c/(2Lэфф). Ближайшая гармоника возбуждения № '+Math.max(1,Math.round(B.mode/B.f))+'.</p><div class="flScroll"><table><tr><th>Зона</th>';
   for(let i=2;i<=9;i++)noise+='<th>'+num(i*B.f,4)+' Гц</th>';
   noise+='</tr>';
   const max=Math.max(1e-10,...b.bands.flatMap(x=>x?x.slice(1):[]));
   b.bands.forEach((levels,i)=>{
     if(!levels)return;
     noise+='<tr><th>'+['Фасад','Внутри','Поворот','У рёбер'][i]+'</th>'+levels.slice(1).map(z=>'<td style="background:rgba(38,183,170,'+(.55*Math.sqrt(z/max))+')">'+num(z)+'</td>').join('')+'</tr>';
   });
   e('Noise').innerHTML=noise+'</table></div><p>Периодические пульсации могут возбуждать канал при совпадении частот. В таблице — гармоники 2–9 одного цикла, включая переходные и численные эффекты. Их нельзя переводить в громкость свиста. Узкая линия на записи указывает на тон, поднятый фон в полосе — на широкополосный шум. Проверьте, следует ли линия за частотой сигнала или остаётся около моды. Источник шума устанавливают повторными измерениями.</p>';
 }
 function paint(){
   if(!fields.length)return;
   const field=e('Show').value,plane=+e('Plane').value,vol=plane<0;
   const axis=plane===0?0:plane===1?1:2;
   e('Slice').disabled=vol;
   e('Key').textContent=field==='back'?'Красный · против потока, жёлтый · малая скорость':field==='press'?'Синий − / красный + · ±'+num(scales[2])+' Па':'Синий → жёлтый · 0–'+(field==='curl'?num(scales[1])+' с⁻¹':num(scales[0])+' м/с');
   e('Angle').textContent=phase*15+'°';e('Step').value=phase;
   for(let j=0;j<2;j++){
     const v=cn[j],c=v.getContext('2d'),w=v.clientWidth,h=v.clientHeight,pr=Math.min(2,window.devicePixelRatio||1);
     if(!w||!h)continue;
     if(v.width!==Math.round(w*pr)||v.height!==Math.round(h*pr)){v.width=Math.round(w*pr);v.height=Math.round(h*pr)}
     c.setTransform(pr,0,0,pr,0,0);c.clearRect(0,0,w,h);
     const o=items[j],grid=fields[j],{pos,regions}=grid,{vals,q,dp}=grid.data[phase],{W,H,D,T,bend}=o;
     const slice=(.5+Math.round((Math.round([W,T,D][axis]/grid.h)-1)*e('Slice').value/100))*grid.h;
     e('Loc').textContent=vol?'':['X','Y','Z'][axis]+' ≈ '+num(slice,3)+' мм';
     const ca=Math.cos(angle),sa=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt);
     function flat(x,y,z){
       return vol?[ca*x-sa*z,-ct*y-st*(sa*x+ca*z)]:plane===0?[z,-y]:plane===1?[x,-z]:[x,-y]
     }
     let lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
     for(const x of [0,W])for(const y of [0,T])for(const z of [0,D]){
       const a=flat(x,y,z);
       for(let r=0;r<2;r++){lo[r]=Math.min(lo[r],a[r]);hi[r]=Math.max(hi[r],a[r])}
     }
     const scale=Math.min((w-45)/(hi[0]-lo[0]),(h-68)/(hi[1]-lo[1]));
     function pt(x,y,z){const [a,b]=flat(x,y,z);return [w/2+scale*(a-(lo[0]+hi[0])/2),h/2+scale*(b-(lo[1]+hi[1])/2)]}
     function line(path,color,width=1,fill=''){
       c.beginPath();for(const t of path)c.lineTo(...pt(...t));c.strokeStyle=color;c.lineWidth=width;c.stroke();
       if(fill){c.fillStyle=fill;c.fill()}
     }
     const edge='#77b8cc9c',boundary=bend?[[0,0],[0,D],[T,D],[T,D-H],[H,D-H],[H,0],[0,0]]:[[0,0],[0,D],[H,D],[H,0],[0,0]];
     if(o.slot){
       if(vol||plane===0)for(const x of [0,W])line(boundary.map(([y,z])=>[x,y,z]),edge);
       if(vol||plane!==0)for(const [y,z] of boundary)line([[0,y,z],[W,y,z]],edge);
       if(!vol&&plane!==0)for(const x of [0,W])line(boundary.map(([y,z])=>[x,y,z]),edge);
     }else{
       for(const z of [0,D])line(Array.from({length:49},(_,i)=>[W/2*(1+Math.cos(i*Math.PI/24)),H/2*(1+Math.sin(i*Math.PI/24)),z]),edge);
       for(let i=0;i<8;i++){const x=W/2*(1+Math.cos(i*Math.PI/4)),y=H/2*(1+Math.sin(i*Math.PI/4));line([[x,y,0],[x,y,D]],edge)}
     }
     c.font='600 11px system-ui';c.fillStyle='#ceeaf3';c.textAlign='left';
     c.fillText('ФАСАД  ·  '+num(q*1000,3)+' л/с',10,16);
     c.textAlign='right';c.fillText('ВНУТРИ  ·  '+num(dp,3)+' Па',w-10,16);
     const points=hits[j]=[],vectors=e('Vec').checked,step=Math.max(1,Math.ceil(pos.length/3/1850)),stride=Math.max(1,Math.ceil(21/(scale*grid.h)));
     const active=Math.abs(q)>.1*o.Q,cell=scale*grid.h;
     for(let k=0;k<regions.length;k++){
       if(!vol&&Math.abs(pos[k*3+axis]-slice)>grid.h*.48)continue;
       if(vol&&k%step)continue;
       const x=pos[3*k],y=pos[3*k+1],z=pos[3*k+2],[a,b]=pt(x,y,z);
       const i=5*k,u=vals[i],v=vals[i+1],l=vals[i+2],pressure=vals[i+3],curl=vals[i+4],speed=Math.sqrt(u*u+v*v+l*l);
       const reverse=grid.data[phase].back[k];
       const slow=active&&speed<.1*o.Q*1e6/grid.area;
       const r=field==='press'?pressure/scales[2]:field==='curl'?curl/scales[1]:speed/scales[0];
       const ink=field==='back'?(reverse?'#ff4669':slow?'#ffcb60':'#38739c'):field==='press'?'hsl('+(r<0?206:10)+' 80% '+(20+Math.abs(r)*50)+'%)':'hsl('+(220-174*r)+' 91% '+(32+r*30)+'%)';
       c.fillStyle=ink;c.globalAlpha=vol?(field==='back'&&(reverse||slow)?.93:.47):1;
       if(vol){
         c.beginPath();c.arc(a,b,Math.max(1.3,Math.min(4,cell*.24)),0,2*Math.PI);c.fill();
       }else c.fillRect(a-cell*.51,b-cell*.51,cell*1.02,cell*1.02);
       c.globalAlpha=1;
       points.push([a,b,i,x,y,z]);
     }
     if(vectors){
       c.beginPath();
       for(let k=0;k<points.length;k++){
         const [a,b,i,x,y,z]=points[k];
         if(vol?k%Math.ceil(points.length/115):[x,y,z].some((t,j)=>j!==axis&&Math.floor(t/grid.h+1e-4)%stride))continue;
         const [dx,dy]=flat(vals[i],vals[i+1],vals[i+2]),len=Math.hypot(dx,dy);
         if(len<.02*scales[0])continue;
         const factor=(vol?18:22)/scales[0],xx=a+dx*factor,yy=b+dy*factor;
         const sx=dx/len*2.7,sy=dy/len*2.7;
         c.moveTo(a,b);c.lineTo(xx,yy);c.lineTo(xx-sx-sy*.58,yy-sy+sx*.58);c.moveTo(xx,yy);c.lineTo(xx-sx+sy*.58,yy-sy-sx*.58);
       }
       c.lineWidth=1.15;c.strokeStyle='#e3f7ffde';c.stroke()
     }
     if(vol){
       for(const x of o.ribs){
         const path=o.horizontal?[[0,x,0],[o.ribH,x,0],[o.ribH,x,bend?D-H:D],[0,x,bend?D-H:D],[0,x,0]]:
           [[x,H,0],[x,H-o.ribH,0],[x,H-o.ribH,bend?D-H:D],[x,H,bend?D-H:D],[x,H,0]];
         line(path,'#ffc386',1,'#ffb95e42');
         if(o.ribUp)line([[x,H-o.ribH,D-H],[x,H-o.ribH,D-H+o.ribH],[x,T,D-H+o.ribH],[x,T,D-H],[x,H-o.ribH,D-H]],'#ffc386',1,'#ffb95e42')
       }
       for(const fin of o.fins){
         const trace=[];
         for(let l=0;l<=32;l++){
           const t=l/32,u=fin.z1+t*(fin.z2-fin.z1),x=fin.x1+t*(fin.x2-fin.x1),corner=D-H/2;
           trace.push(bend&&u>corner?[x,H/2+u-corner,corner]:[x,H/2,u]);
         }
         line(trace,'#ffbb6c',2)
       }
     }
     const th=phase*Math.PI/12+o.phase,displacement=o.exc*Math.sin(th),bar=w*.16,x=w*.5-displacement*bar/Math.max(.001,o.exc);
     c.strokeStyle='#648aa2';c.beginPath();c.moveTo(w/2-bar,h-13);c.lineTo(w/2+bar,h-13);c.stroke();
     c.fillStyle='#ffc574';c.fillRect(x-2,h-21,4,16);
     c.textAlign='left';c.fillText('← наружу',10,h-9);c.textAlign='right';c.fillText('внутрь →',w-10,h-9);
     const rates=o.balance.map(([a,b])=>num(a*Math.cos(phase*Math.PI/12+b),3));
     e('Cue'+j).textContent='Диффузор '+num(displacement,3)+' мм · '+(Math.cos(th)>0?'идёт наружу':'идёт внутрь')+' · порт '+(Math.abs(q)<.001*o.Q?'меняет направление':q>0?'выдувает':'втягивает')+' · в камере '+num(o.pressure*Math.cos(phase*Math.PI/12+o.pPhase),3)+' Па'+(o.branches.length>1?' · ветви, л/с '+o.branches.map(([a,b])=>num(a*Math.cos(phase*Math.PI/12+b),3)).join(' / '):'')+' · л/с — диффузор '+rates[0]+', порт '+rates[1]+', утечка '+rates[2]+', сжатие '+rates[3];
   }
 }


 cn.forEach((v,j)=>{
   v.onpointerdown=a=>{if(+e('Plane').value<0){dragging=[a.clientX,a.clientY,angle,tilt];v.setPointerCapture(a.pointerId)}};
   v.onpointerup=v.onpointercancel=v.onlostpointercapture=()=>dragging=null;
   v.onpointermove=a=>{
     if(dragging){angle=dragging[2]+(a.clientX-dragging[0])*.009;tilt=Math.min(1.48,Math.max(-1.48,dragging[3]+(a.clientY-dragging[1])*.009));paint();return}
     if(!fields.length)return;
     let best,delta=250;
     for(const cell of hits[j]){
       const d=(a.offsetX-cell[0])**2+(a.offsetY-cell[1])**2;
       if(d<delta){best=cell;delta=d}
     }
     if(!best){e('Probe').textContent=hint;return}
     const [x,y,i,...xyz]=best,values=fields[j].data[phase].vals;
     e('Probe').textContent=(j?'После':'До')+' · '+phase*15+'° · XYZ '+xyz.map(x=>num(x,3)).join(' / ')+' мм · Vx, Vy, Vz '+[0,1,2].map(k=>num(values[i+k],3)).join(' / ')+' м/с · '+num(values[i+3])+' Па · '+num(values[i+4])+' с⁻¹';
   }
 });
 function setPlay(v){playing=v;e('Play').textContent=v?'Пауза':'Пуск'}
 setPlay(playing);e('Play').onclick=()=>setPlay(!playing);
 e('Step').oninput=()=>{setPlay(false);phase=+e('Step').value;paint()};
 e('Reset').onclick=()=>{angle=-.88;tilt=.42;e('Plane').value=-1;paint()};
 for(const k of ['Plane','Slice','Show','Vec'])e(k).oninput=paint;
 for(const k of ['Freq','Volts','Grade','Load29'])e(k).oninput=()=>queue();
 e('Fb').onclick=()=>{if(result?.fb){e('Freq').value=Math.round(result.fb*10)/10;queue()}};
 e('Check').onclick=()=>queue('mesh');e('TimeCheck').onclick=()=>queue('time');
 e('Stop').onclick=()=>{stop();clear();status('Остановлено. Измените параметр или нажмите «Сверить сетки».')};
 e('Keep').onclick=()=>{if(!fields.length)return;replace({...p,flow18:{f:items[1].f,volts:items[1].volts,grade:items[1].grade}});e('Keep').textContent='Параметры записаны в проект'};
 const timer2=setInterval(()=>{if(playing&&fields.length&&!document.hidden){phase=(phase+1)%24;paint()}},125);
 const obs=new ResizeObserver(paint);obs.observe(cn[0]);
 d.addEventListener('close',()=>{closed=true;stop();clearInterval(timer2);obs.disconnect();mic.dispose()},{once:true});
 queue();
}

;
function quick18(){
 const button=(target,id,label,fn)=>{
  const t=$(target);if(!t)return;
  const b=document.createElement('button');b.type='button';b.id=id+'Quick18';b.className='outline full add18';b.textContent=label;b.onclick=fn;
  t.append(b)
 };
 if(!p.horn&&!p.fold){
  button('pane10_size','shape','Форма корпуса и STL',openSolid18);
  if(shape29.active(p))button('pane10_size','shapeReset','Вернуть прямоугольный корпус',()=>replace({...p,shape29:null,solid18:null}));
  button('pane10_size','br','Подобрать ребро жёсткости',openBrace18);
  button('pane10_size','lt','ЗЯ с корректором и ФИ',openLT18)
 }
 if(p.vent){
  button('pane10_port','flow','Поток в 3D',openFlow18);
  if(p.slot)button('pane10_port','fins',p.fins18?.length?'Перегородки · '+p.fins18.length+' шт.':'Поставить перегородки',openFins18)
 }
 if(p.horn||p.fold==='bh')button('pane10_line','horn','Передний и задний рупоры · экспо',openHorn18);
}
function cleanFins18(v){
 if(!Array.isArray(v)||v.length>12)throw Error('До 12 пластин на канал.');
 return !v.length?null:v.map(r=>record18(r,{x1:[0,3000],z1:[0,5000],x2:[0,3000],z2:[0,5000],t:[1,200],link29:[['','left','right','front','back'],0,'']}))
}
function openFins18(){
 if(Dock26.active(p)&&!Elbow29.on(p))return notify(Dock26.warning);
 if(!p.vent||!p.slot||p.horn||p.fold){
  const first=lab18('Перегородки щели','Сначала выберите канал','<p>Пластины здесь идут от нижней до верхней поверхности щелевого порта. Выберите в проекте «Фазоинвертор», затем «Щель», «Снизу» или «Г-образный».</p><button id="goSlot18" class="i18primary">Открыть редактор порта</button><p class="i18note">Переключение изменит тип оформления в проекте. Сохраните исходный вариант. Вернуться можно через Ctrl+Z.</p>');
  first.querySelector('#goSlot18').onclick=()=>{first.close();changeTab('box');if(!p.vent)switchType('',true);if(p.vent&&!p.slot)$('floor')?.click();if(p.slot&&p.vent)openFins18()};return
 }
 const g=portGeometry(p),W=g.sw,H=g.sh,L=p.pl,corner=g.localD-p.t-H/2;
 const d=lab18('Перегородки порта','Вид сверху · '+(g.bend?'развёртка Г-образного канала':'прямой канал')+' · мм',
 '<div class="i18row"><button id="finAdd18">＋ Пластина</button><select id="finList18" aria-label="Выбор перегородки"></select><button id="finDel18">Удалить</button><button id="finMid18">По центру</button><button id="finReset18">Без рёбер</button></div>'+
 (p.rib?'<p class="i18warn">В проекте есть штатные рёбра. «До» учитывает их. Применение заменит их пластинами из этого окна.</p>':'')+
 '<div class="i18grid" style="margin-top:10px"><div class="i18card"><canvas id="finMap18" style="height:clamp(225px,39vh,415px);touch-action:none;border-radius:8px;cursor:grab"></canvas><p class="i18note">Тяните за конец или середину. X отсчитывается от левого края, Z идёт от фасада внутрь по оси канала. Высота пластины равна высоте щели. Ручная правка на развёртке снимает привязку этой пластины.</p><div id="finFields18" class="i18ctrl"></div></div>'+
 '<div class="i18card"><div class="i18row"><b>До и после</b><select id="finMode18" aria-label="График"><option value="spl">АЧХ</option><option value="air">Пик скорости</option><option value="portR">Сопротивление порта</option><option value="exc">Ход</option></select></div><div id="finWarn18" class="i18warn" hidden></div><div id="finGraph18"><canvas class="i18plot"></canvas><div class="i18legend"></div><div id="finMetrics18" class="i18kv"></div><div id="finExplain18" class="i18note"></div></div></div></div>'+
 '<div class="i18footer"><span>Примерная оценка для низких частот. Проверьте сходимость в «Потоке в 3D».</span><button id="finApply18">Применить</button><button class="i18primary" id="finFlow18">Применить и проверить поток</button></div>'+
 '<details class="i18card"><summary>Почему меняется настройка</summary><p>Пластина заменяет воздух внутри уже вычтенного порта. Камера сохраняет свой полезный объём. Сужение повышает инерцию воздуха, а боковые поверхности меняют вязкое сопротивление. Для сечения S(z) используем M = ρ∫dz/S и поправку трения через ∫P dz/S², P — смоченный периметр. На развёртке угол сгиба отмечен штрихом.</p><p>Одномерная модель предполагает одинаковое давление поперёк щели. Чем резче поворот или сужение, тем менее надёжна оценка. Поправки торцов исходные, не учитывают наложение пластины на раструб. Скорость по сечению не учитывает отдельные струи. Выходы при разной длине путей, локальные потери на отрыве, вибрация самих пластин и отдельные стыки поворота не рассчитываются. Для косых перегородок на повороте проверьте стыки в CAD.</p></details>');
 const el=id=>d.querySelector('#fin'+id+'18'),map=el('Map'),ctx=map.getContext('2d'),graph=graph18(d,d.querySelector('.i18plot'));
 let fins=(p.fins18||[]).map(r=>({...r})),index=0,s=1,X=0,Y=0,active=null,last,raf;
 const anchor=d.querySelector(".i18footer"),f0=clamp(freq,10,1000),peek=finPeek18(d,anchor,f0),coupled=assembly18(d,anchor);
 const before=(()=>{try{return simulate(working(p))}catch{return null}})();
 const pin=(x,z)=>[X+s*x,Y+s*z],from=e=>[(e.offsetX-X)/s,(e.offsetY-Y)/s];
 function draw(){
  const w=map.clientWidth,h=map.clientHeight,k=Math.min(2,devicePixelRatio);if(w<1||h<1)return;
  map.width=w*k;map.height=h*k;ctx.scale(k,k);ctx.fillStyle='#102536';ctx.fillRect(0,0,w,h);
  s=Math.min((w-58)/W,(h-70)/L);X=(w-s*W)/2;Y=(h-s*L)/2;
  const line=(u,v,col,width=1)=>{ctx.beginPath();ctx.moveTo(...u);ctx.lineTo(...v);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()};
  ctx.fillStyle='#203e52';ctx.fillRect(X,Y,W*s,L*s);
  const step=Math.max(10,Math.ceil(24/s/10)*10);
  for(let x=step;x<W;x+=step)line(pin(x,0),pin(x,L),'#31556d');
  for(let z=step;z<L;z+=step)line(pin(0,z),pin(W,z),'#31556d');
  for(const x of [0,W])line(pin(x,0),pin(x,L),'#d0a570',5);
  ctx.strokeStyle='#4aa6b5';ctx.setLineDash([5,4]);line(pin(W/2,0),pin(W/2,L),'#58b1ba');
  if(g.bend)line(pin(0,corner),pin(W,corner),'#ffc167',2);ctx.setLineDash([]);
  ctx.font='600 12px Segoe UI';ctx.textAlign='center';ctx.fillStyle='#ecf7ff';ctx.fillText('Фасад · '+n18(W)+' × '+n18(H),w/2,Y-13);ctx.fillText('В корпус · '+n18(L)+' мм',w/2,Y+L*s+23);
  if(g.bend){ctx.fillStyle='#ffc979';ctx.fillText('↱',X-14,Y+s*corner+4)}
  fins.forEach(({x1,z1,x2,z2,t},i)=>{
   const a=pin(x1,z1),b=pin(x2,z2),on=i===index,col=on?'#fb9646':'#64c8c0';
   line(a,b,col,Math.max(3,t*s));
   for(const v of [a,b]){ctx.beginPath();ctx.arc(...v,on?6:4,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=1.6;ctx.stroke()}
   const [x,y]=pin((x1+x2)/2,(z1+z2)/2);ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fillStyle='#102133';ctx.fill();ctx.fillStyle='#fff';ctx.fillText(i+1,x,y+4)
  })
 }
 function show(){
  const r=fins[index];el('Del').disabled=el('Mid').disabled=el('List').disabled=!r;el('Add').disabled=fins.length>=12;
  el('List').innerHTML=fins.map((_,i)=>'<option value="'+i+'">№ '+(i+1)+'</option>').join('');el('List').selectedIndex=index;
  el('Fields').innerHTML=r?['x1','z1','x2','z2','t'].map(k=>'<label>'+(k==='t'?'Толщина':k.toUpperCase())+'<input type="number" step="any" min="0" data-f="'+k+'" value="'+r[k]+'"></label>').join(''):'Добавьте пластину, чтобы задать её положение.'
 }
 function paint(){
  if(!last)return;
  const key=el('Mode').value;
  graph([...(before?[{name:'До',rows:before.rows}]:[]),{name:'После',rows:last.rows}],key,({spl:'дБ SPL',air:'м/с',portR:'Па·с/м³',exc:'мм'})[key],200,key==='air'?p.airlimit:key==='exc'?p.xmax||null:null,last.limitHz)
 }
 function update(){
  draw();last=null;coupled.stop();peek.stop();
  try{
   const q={...p,rib:false,ribUp:false,fins18:cleanFins18(fins)},geom=finGeom18(q),z=simulate(working(q));
   if(!z.fb)throw Error('Выход порта закрыт. Освободите внутреннее устье.');
   const peak=r=>r?Math.max(...r.rows.filter(a=>a.f<=200).map(a=>a.air)):NaN;
   el('Metrics').innerHTML=[['Сечение min, см²',n18((g.fin18?.minArea??g.a)/100)+' → '+n18(geom.minArea/100)],['Fb, Гц',n18(before?.fb,2)+' → '+n18(z.fb,2)],['Пик до 200 Гц, м/с',n18(peak(before))+' → '+n18(peak(z))],['Материал пластин',n18(geom.volume,3)+' л']].map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('');
   el('Explain').textContent='Относительно пустой щели проход сужен на '+n18(100*(1-geom.minArea/(W*H)))+' %. Прибавка к эффективной длине '+n18(geom.extra,2)+' мм. Объём камеры '+n18(z.net,2)+' л.'+(geom.angle>25?' Сильный наклон. Проверьте местные потери и вихри отдельно.':'');
   el('Graph').hidden=false;el('Warn').hidden=true;last=z;paint();coupled.run(p,q,f0);peek.run(p,q)
  }catch(e){el('Graph').hidden=true;el('Warn').hidden=false;el('Warn').textContent=e.message}
  el('Apply').disabled=el('Flow').disabled=!last
 }
 function add(){
  const pos=[.5,.25,.75,.125,.875,.375,.625,.18,.82,.32,.68,.58],t=Math.max(1,Math.min(p.t,W*.07));
  let r;
  for(const a of pos){
   r={x1:round(a*W),x2:round(a*W),z1:round(.15*L),z2:round(.84*L),t:round(t)};
   try{finGeom18({...p,rib:false,fins18:[...fins,r]});break}catch{}
  }
  index=fins.push(r)-1;show();update()
 }
 el('Add').onclick=add;el('Mode').onchange=paint;el('List').onchange=e=>{index=+e.target.value;show();draw()};
 el('Del').onclick=()=>{fins.splice(index,1);index=Math.max(0,index-1);show();update()};
 el('Reset').onclick=()=>{fins=[];index=0;show();update()};
 el('Mid').onclick=()=>{const r=fins[index],dx=W/2-(r.x1+r.x2)/2;r.link29='';r.x1=round(r.x1+dx);r.x2=round(r.x2+dx);show();update()};
 el('Fields').oninput=e=>{const t=e.target;if(t.dataset.f){fins[index].link29='';fins[index][t.dataset.f]=t.valueAsNumber;update()}};
 map.onpointerdown=e=>{
  const [x,z]=from(e);let hit=null,dist=20/s;
  fins.forEach((f,i)=>{
   const dx=f.x2-f.x1,dz=f.z2-f.z1,t=clamp(((x-f.x1)*dx+(z-f.z1)*dz)/(dx*dx+dz*dz||1),0,1);
   const v=Math.hypot(x-f.x1-t*dx,z-f.z1-t*dz);
   if(v<dist){dist=v;hit={i,x,z,r:{...f},k:t<.21?1:t>.79?2:0}}
  });
  if(!hit)return;active=hit;index=hit.i;map.setPointerCapture(e.pointerId);show();draw()
 };
 map.onpointermove=e=>{
  if(!active)return;
  const [x,z]=from(e),{k,r}=active,b=fins[index],dx=x-active.x,dz=z-active.z;
  b.link29='';
  for(const j of [1,2])if(!k||k===j){
   const u=r['x'+j]+dx;
   b['x'+j]=+clamp(k&&view.magnet&&Math.abs(u-W/2)*s<5?W/2:u,0,W).toFixed(2);
   b['z'+j]=+clamp(r['z'+j]+dz,0,L).toFixed(2)
  }
  for(const t of el('Fields').querySelectorAll('input'))t.value=b[t.dataset.f];
  if(!raf)raf=requestAnimationFrame(()=>{raf=0;update()})
 };
 map.onlostpointercapture=map.onpointerup=map.onpointercancel=()=>{active=null;update()};
 const apply=flow=>{update();if(!last)return;const q={...p,rib:false,ribUp:false,fins18:cleanFins18(fins)};
  replace(q);if(p!==q)return;d.close();sheet='model';xray=true;scene.xray(true);display();if(flow)openFlow18()
 };
 el('Apply').onclick=()=>apply(false);el('Flow').onclick=()=>apply(true);
 const ob=new ResizeObserver(draw);ob.observe(map);d.addEventListener('close',()=>{ob.disconnect();cancelAnimationFrame(raf)});
 if(!fins.length)add();else{show();update()}
}

function finPeek18(d,anchor,f0){
 const e=document.createElement('section');e.className='i18card';e.innerHTML='<b>Проверка потока на '+n18(f0)+' Гц</b> <span class="i18note"></span>';
 anchor.before(e);const label=e.querySelector('span');
 let worker,url,id=0,deadline,cached;
 function stop(){
  ++id;worker?.terminate();worker=null;clearTimeout(deadline);label.textContent='Ожидаем корректную геометрию.'
 }
 d.addEventListener('close',()=>{stop();if(url)URL.revokeObjectURL(url)});
 function run(a,b){
  stop();const n=id;label.textContent='Готовим сравнение…';
  deadline=setTimeout(()=>{
   if(!d.open||n!==id)return;
   function fail(msg){stop();label.textContent=msg}
   try{
    if(!url)url=URL.createObjectURL(new Blob(['const run=',solveFlow18.toString(),';self.onmessage=({data})=>{try{const {peak,loss,area,drift}=run(data,p=>postMessage({p}));postMessage({peak,loss,area,drift})}catch(e){postMessage({error:e.message})}}'],{type:'text/javascript'}));
    const jobs=[a,b].map(q=>flowInput18(q,f0,p.volts,5));
    let j=cached?1:0;worker=new Worker(url);
    worker.onerror=e=>fail(e.message||'Ошибка фонового расчёта');
    worker.onmessage=({data:r})=>{
     if(n!==id||!d.open)return;
     if(r.error)return fail(r.error);
     if(r.p!=null){label.textContent=(j?'После':'До')+' · '+Math.round(r.p*100)+' %';return}
     if(!j){cached=r;j++;worker.postMessage(jobs[j]);return}
     worker.terminate();worker=null;
     const diff=Math.max(...[cached,r].map((s,i)=>Math.abs(s.area/jobs[i].minArea-1)));
     label.textContent='Пик в ячейках '+n18(cached.peak,2)+' → '+n18(r.peak,2)+' м/с. Расход, пик '+n18(jobs[0].Q*1000)+' → '+n18(jobs[1].Q*1000)+' л/с. '+
       (Math.min(cached.loss,r.loss)<0?'Баланс энергии не замкнулся. ':'Потери модели '+n18(cached.loss*1000,3)+' → '+n18(r.loss*1000,3)+' мДж/цикл. ')+
       'Эскиз на 5 ячейках по меньшей стороне. Расхождение сечения на сетке до '+n18(100*diff)+' %, дрейф циклов до '+n18(100*Math.max(cached.drift,r.drift))+' %. Потери включают численное рассеяние. Сверьте на мелкой сетке.'
    };worker.postMessage(jobs[j])
   }catch(e){fail(e.message)}
  },470)
 }
 return {run,stop}
}
;
// Ported from IRIS 17 simulateHorn. Rear chamber on the throat side.
function rearHorn18(p) {
  'use strict';
  const pi = Math.PI, tau = 2*pi, c = p.speed ?? 343, rho = p.tsData?.bulk?p.tsData.bulk/(c*c):1.204, sqrt2 = Math.SQRT2;
  const {w,h,d,t,fs,qes,qms,vas,re,vtc=0,profile='con'} = p;
  const {rs=0,le=0,dist=1,volts=2.83,angle=0,disp=0,brace=0} = p;
  const gross = (w-2*t)*(h-2*t)*(d-2*t)/1e6;
  const net = gross-disp-brace; // brace includes any internal duct subtraction
  const S=p.sd/1e4, A1=p.s1/1e4, A2=p.s2/1e4, L=p.len/100;
  const a=Math.sqrt(A2/pi), b=Math.sqrt(A1/pi);
  if (!(w>2*t && h>2*t && d>2*t && net>0 && S>0 && fs>0 && re>0 && c>0 &&
        qes>0 && qms>0 && vas>0 && dist>0 && re+rs>0 && vtc>=0 &&
        A2>=A1 && A1>0 && L>0 && (profile==='exp'||profile==='con'))) {
    throw new RangeError('Проверьте параметры рупора, камеры и динамика');
  }
  const ws=tau*fs, C=vas/1000/(rho*c*c*S*S), M=1/(ws*ws*C), R=ws*M/qms;
  const bl2=ws*M*re/qes, bl=Math.sqrt(bl2);
  // Estimate one side's low-frequency air mass in Mms from lim Im(Zrad)/w.
  // Retain the direct side air mass. Replace the other side by the rear horn.
  const airM=8*rho*Math.pow(S/pi,1.5)/3;
  if (!(M>airM)) throw new RangeError('Масса Mms меньше воздушной нагрузки одной стороны');
  const qts=1/(1/qms+1/qes);
  const K=1/C, Ct=net/1000/(rho*c*c);
  const exp=profile==='exp';
  const slope=Math.log(a/b)/L;
  const g1=exp?slope:(a-b)/(L*b), g2=exp?slope:(a-b)/(L*a);
  const hornCutoff=exp?slope*c/tau:null;
  const hornLitres=1000*TaperGeometrySI.volume(exp?'exponential':'cone',A1,A2,L);
  const limitHz=Math.min(c*500/(Math.max(w,h,d)-2*t),1.84118*c/(tau*a));
  const ref = rho*S*bl/(tau*dist*M*(re+rs));
  const dB = v => 20*Math.log10(Math.max(1e-12,v));
  const refSpl = dB(ref*volts/2e-5);
  // Composite Gauss-Legendre on [0,1] for the radiation integrals only.
  const nodes=[.033765242898424,.169395306766868,.380690406958402,
               .619309593041598,.830604693233132,.966234757101576];
  const weights=[.085662246189585,.180380786524069,.233956967286346,
                 .233956967286346,.180380786524069,.085662246189585];
  // Common microphone one metre from the baffle centre. Both outlets
  // lie symmetrically about the normal in the same rigid plane.
  function piston(a,A2){
  const panels=Math.min(96,4+Math.ceil(1000*a/c));
  const rad=[], fieldPts=[];
  const lateral=p.centres18/2000;
  const z=dist;
  for(let j=0;j<panels;j++) for(let i=0;i<6;i++) {
    const theta=pi*(j+nodes[i])/panels;
    const weight=weights[i]/panels;
    // R+jX = 1-J1(2ka)/ka + j H1(2ka)/ka via integral forms.
    rad.push([2*a*Math.sin(theta/2),2*weight*Math.cos(theta/2)**2]);
    // Rayleigh kernel over circular rings centred on the microphone's
    // projection onto the mouth. Each ring subtends angle 2*alpha.
    if(lateral>0) {
      const alpha=Math.atan2(a*Math.sin(theta),lateral-a*Math.cos(theta));
      const range=Math.sqrt(dist*dist+lateral*lateral+a*a-2*lateral*a*Math.cos(theta));
      fieldPts.push([range-dist,2*weight*alpha*lateral*Math.sin(theta)/(a*range)]);
    }
  }
  const inner=Math.max(a-lateral,0), axial=Math.abs(z);
  const span=inner>0?inner*inner/(Math.hypot(axial,inner)+axial):0;
  function radiation(k) {
    let rr=0,xx=0;
    for(let n=0;n<rad.length;n++) {
      const phase=k*rad[n][0];
      rr+=rad[n][1]*2*Math.sin(phase/2)**2;
      xx+=rad[n][1]*Math.sin(phase);
    }
    return [rho*c*rr/A2,rho*c*xx/A2];
  }
  function pressureKernel(k) {
    // All rings inside the aperture, including the on-axis case: analytic.
    const u=k*span/2, level=2*span/(a*a)*(u?Math.sin(u)/u:1);
    const phase=k*(axial-dist)+u;
    let x=level*Math.cos(phase), y=-level*Math.sin(phase);
    for(let n=0;n<fieldPts.length;n++) {
      const phase=k*fieldPts[n][0];
      x+=fieldPts[n][1]*Math.cos(phase);
      y-=fieldPts[n][1]*Math.sin(phase);
    }
    return [x,y];
  }
  return {radiation,pressureKernel}
  }
  const mouth=piston(a,A2),direct=piston(Math.sqrt(S/pi),S);
  // rms phasors [real, imaginary]
  const mul = ([a,b],[u,v]) => [a*u-b*v,b*u+a*v];
  const div = ([a,b],[u,v]) => {
    const sq = u*u+v*v;
    return [(a*u+b*v)/sq,(b*u-a*v)/sq];
  };
  const sum = ([a,b],[u,v]) => [a+u,b+v];
  const amp = ([a,b]) => Math.hypot(a,b);
  const rows=[], angles=[];
  const intervals = 512;
  let f3 = null;
  const threshold = -10*Math.log10(2);
  for (let i=0;i<=intervals;i++) {
    const f = 10*100**(i/intervals), omega = f*tau;
    const input=TransducerSI.stimulus(f,p.hp??0,p.lp??0,p);
    // With psi=sqrt(A)*pressure, Webster gives psi''+kappa^2 psi=0.
    // Back-propagate [p2,U2]=[Zrad,1] without dividing by the throat flow.
    const k=omega/c, kappa2=k*k-(exp?slope*slope:0), q=Math.sqrt(Math.abs(kappa2));
    const co=kappa2<0?Math.cosh(q*L):Math.cos(q*L);
    const si=q===0 ? L : (kappa2<0?Math.sinh(q*L):Math.sin(q*L))/q;
    const Zr=mouth.radiation(k);
    const A=a/b*(co-g2*si), B=omega*rho*si/(pi*a*b);
    const H=pi*a*b*((g1*g2+kappa2)*si-(g1-g2)*co)/(omega*rho);
    const J=b/a*(co+g1*si);
    const pressure=[A*Zr[0],A*Zr[1]+B];
    const throat=[J-H*Zr[1],H*Zr[0]];
    const flow=sum(throat,mul([0,omega*Ct],pressure));
    const Zm=[R,omega*(M-airM)-K/omega];
    const D=sum(mul(Zm,flow),mul([S*S,0],pressure));
    const coil=p.tsData?.fit?(typeof TsBench!=='undefined'?TsBench:require('./ts-measure.js')).branch(p,omega):[re,omega*le/1000];
    const Ze=sum(coil,div(mul([bl2,0],flow),D));
    const current=div(input,[Ze[0]+rs,Ze[1]]);
    const forceOverD=div(mul([bl,0],current),D);
    const velocity=mul(forceOverD,flow);
    const output=mul([S,0],forceOverD);
    // Positive velocity points toward the listener. Back radiation is
    // inverted exactly once, independent of any horn propagation phase.
    const conePa=mul([0,rho*f*S],mul(velocity,direct.pressureKernel(k)));
    const mouthPa=mul([0,-rho*f],mul(output,mouth.pressureKernel(k)));
    const pa=sum(conePa,mouthPa);
    const db = dB(amp(pa)/ref);
    const ph = Math.atan2(pa[1],pa[0]);
    const prev = rows[i-1];
    if (prev && f3===null && rows[0].db<threshold && prev.db<threshold && db>=threshold) {
      f3 = prev.f*(f/prev.f)**((threshold-prev.db)/(db-prev.db));
    }
    angles.push(i ? ph+tau*Math.round((angles[i-1]-ph)/tau) : ph);
    rows.push({
      f, db, wallPa:sqrt2*volts*amp(output)*amp(pressure), spl: dB(amp(pa)*volts/2e-5), z:amp(Ze),zPhase:Math.atan2(Ze[1],Ze[0])*180/pi,
      exc: sqrt2*volts*amp(velocity)*1000/omega,
      xArg29:Math.atan2(velocity[1],velocity[0])-Math.PI/2,uArg29:[Math.atan2(output[1],output[0])],
      air: sqrt2*volts*amp(output)/A2, acoustic:(amp(output)*volts)**2*Zr[0],
      throatAir:sqrt2*volts*amp(output)*amp(throat)/A1,
      power: (amp(current)*volts)**2*re,
      phase: ph*180/pi, gd:0, conePa:mul([volts,0],conePa),mouthPa:mul([volts,0],mouthPa),
      coneSpl:dB(amp(conePa)*volts/2e-5), mouthSpl:dB(amp(mouthPa)*volts/2e-5)
    });

  }
  // -d(phi)/d(omega), central differences on an irregular frequency grid.
  for (let i=0;intervals && i<=intervals;i++) {
    const j = Math.max(1,Math.min(intervals-1,i));
    const a=rows[j].f-rows[j-1].f, b=rows[j+1].f-rows[j].f;
    const lo=(angles[j]-angles[j-1])/a, hi=(angles[j+1]-angles[j])/b;
    const slope=(lo*b+hi*a+2*(rows[i].f-rows[j].f)*(hi-lo))/(a+b);
    rows[i].gd = -slope*1000/tau;
  }
  return {gross,net,portLitres:0,eqD:0,leff:0,fb:null,fc:null,qtc:null,qts,f3,rows,mms:M*1000,cms:C*1000,bl,
          limitHz,rDriver:dist,rPort:null,refSpl,hornLitres,compression:S/A1,hornCutoff,
          throatDiam:2000*b,mouthDiam:2000*a,airMass:airM*1000};
}
function horn18Defs(){
 return {side:[['front','rear'],['Передний рупор','Задний рупор'],'front'],
  profile:[['exp','con'],['Экспонента','Конус'],'exp'],placement:[['outside','inside'],['Вне объёма короба','Внутри короба'],'outside'],
  width:[1,3000,320],height:[1,3000,320],depth:[.1,3000,20],gap:[.1,3000,75],
  s2:[.1,50000,1800],len:[1,1500,65],centres:[1,5000,500],extra:[0,1000,0]}
}
function cleanHorn18(v){
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Проверьте опыт с рупором.');
 const defs=horn18Defs();
 if(Object.keys(defs).some(k=>v[k]==null))throw Error('Не хватает параметров рупора.');
 const out=record18(v,defs);
 geometryHorn18(out);
 return out
}
function geometryHorn18(s){
 const rear=s.side==='rear',inside=s.placement==='inside';
 const s1=s.gap*s.height/100,vtc=rear?0:s.width*s.height*s.depth/1e6;
 if(s.gap>s.width)throw Error('Проём шире рамы. Уменьшите его или раздвиньте боковые стенки.');
 if(s.s2<s1)throw Error('Устье S₂ должно быть не меньше горла S₁ ('+n18(s1)+' см²).');
 // Same area integral for inventory and display. This does not convert
 // the rectangular shutter or the rear radiation path to a front horn.
 const volume=1000*TaperGeometrySI.volume(s.profile==='exp'?'exponential':'cone',s1/1e4,s.s2/1e4,s.len/100);
 return {rear,inside,s1,vtc,volume,sub:(inside?volume+vtc:0)+s.extra}
}
function defaultsHorn18(q){
 const width=Math.min(3000,Math.ceil(Math.max(q.diam,Math.sqrt(q.s1*100)))),height=width;
 const gap=Math.min(width,Math.max(.1,q.s1*100/height));
 const depth=Math.min(3000,Math.max(.1,q.vtc*1e6/(width*height)));
 const centres=Math.ceil(Math.max(q.diam/2,Math.sqrt(q.sd*100/Math.PI))+Math.sqrt(q.s2*100/Math.PI)+25);
 const x=record18({width,height,gap:+gap.toFixed(5),depth:+depth.toFixed(4),
  centres:Math.min(5000,centres),s2:Math.min(50000,Math.max(q.s2,Math.ceil(gap*height/100))),len:q.len},horn18Defs());
 return x;
}
function solveHorn18(q,s){
 const g=geometryHorn18(s),gross=(q.w-2*q.t)*(q.h-2*q.t)*(q.d-2*q.t)/1e6;
 if(!(gross>q.disp+q.brace+g.sub))throw Error('Для задней камеры не осталось объёма. Проверьте размещение канала и вытеснение.');
 const minSpacing=Math.max(q.diam/2,Math.sqrt(q.sd*100/Math.PI))+Math.sqrt(s.s2*100/Math.PI);
 if(g.rear&&s.centres<minSpacing)throw Error('Излучатели перекрываются. Разнесите центры минимум на '+Math.ceil(minSpacing)+' мм.');
 const input={...q,dist:1,angle:0,source13:false,brace:q.brace+g.sub,profile:s.profile,
  vtc:g.vtc,s1:g.s1,s2:s.s2,len:s.len,centres18:s.centres};
 const result=g.rear?rearHorn18(input):simulateHorn(input);
 if(!result.rows.every(r=>[r.spl,r.phase,r.exc,r.z,r.throatAir,r.air].every(Number.isFinite)))throw Error('Проверьте исходные параметры, численное решение неустойчиво.');
 // Cutoff of the first transverse mode for a rectangular throat and
 // first axial closed-chamber mode. Equivalent circular mouth in the solver.
 const dim=Math.max(s.height,s.gap,g.rear?0:Math.max(s.depth,s.width));
 const limit=Math.min(result.limitHz,q.speed*500/dim);
 return {...g,...result,limit,settings:s}
}
function openHorn18(){
 const q=working({...p,isobaric:'single',horn:true,vent:false,fold:'',free:false});
 const defs=horn18Defs();
 let s=p.horn18?cleanHorn18(p.horn18):defaultsHorn18(q),before={...s},A,B;
 const edit=labels=>edit18(defs,s,labels);
 const dlg=lab18('Рупор и экспо','Передняя и задняя нагрузка · один динамик · расчётная модель',
 '<div id="hornExp18"><p id="hrLegacy18" class="i18note" translate="no"></p><div class="i18ctrl">'+edit({side:'Нагрузка',profile:'Профиль',placement:'Размещение'})+
 '<button id="hrPin">Принять за «До»</button><button id="hrReset">Вернуть «До»</button><button id="hrOther">Сравнить обе стороны</button></div>'+
 '<div class="i18grid"><div class="i18card"><h2 id="hrTitle">Проём и канал</h2>'+
 '<div id="hrSection"></div>'+
 '<div class="i18row"><span>Прикрыть</span><input type="range" min="0.1" max="320" step="0.1" id="hrGate" aria-label="Ширина проёма шторок"><span>Открыть</span></div>'+
 '<div class="i18ctrl">'+edit({width:'Рама X, мм',height:'Рама Y, мм',gap:'Проём X, мм',depth:'Глубина, мм',centres:'Между осями, мм',s2:'Устье S₂, см²',len:'Длина L, см',extra:'Доп. вычет, л'})+'</div>'+
 '<div id="hrGeometry" class="i18note"></div>'+
 '<div id="hrFault" class="i18warn" role="alert"></div>'+
 '<div id="hrData"></div></div>'+
 '<div class="i18card"><div class="i18row"><h2>До и после</h2><select id="hrCurve" aria-label="График"><option value="spl">SPL</option><option value="exc">Ход</option><option value="z">Импеданс</option><option value="throatAir">Скорость в горле</option><option value="air">Скорость в устье</option><option value="phase">Фаза</option></select>'+
 '<select id="hrTop" aria-label="Верхняя частота"><option value="200">До 200 Гц</option><option value="500">До 500 Гц</option><option value="1000">До 1 кГц</option></select></div>'+
 '<div id="hrCurves"><canvas class="i18plot" id="hrGraph" aria-label="Частотная характеристика"></canvas><div class="i18legend"></div>'+
 '<p id="hrProbe"></p><div id="hrVectors"></div><p id="hrPoint" class="i18note"></p></div>'+
 '<p id="hrLimits" class="i18warn"></p><p id="hrExplain" class="i18note"></p></div></div>'+
 '<p class="i18note" id="hrCondition"></p>'+
 '<details><summary>Инженерный режим · что именно рассчитано</summary>'+
 '<p>Используйте фактические размеры канала, камер и вытеснения. Начальные размеры шторок и зазора между излучателями — пример, рассчитанный по параметрам проекта. У переднего варианта шторки расположены на выходе из камеры. S₁ = проём × высота. Объём перед диффузором Vtc = полная ширина × высота × глубина. Шторки считаются тонкими, изменения глубины с одной стороны или собственного объёма диффузора здесь нет. Используйте эквивалентную глубину для известного Vtc. У заднего варианта та же рама ограничивает проём из задней камеры. Отдельной передней камеры нет.</p>'+
 '<p>Задний объём Vrc равен внутреннему прямоугольному объёму проекта за вычетом динамика, распорок и дополнительных деталей. При размещении внутри из него также вычитаются объём канала и Vtc. В «Доп. вычет» внесите только новые объёмы, например материал перегородок. Основной порт, рупор или лабиринт в вычисление не входят. Посадки, развороты и толщины стенок автоматически не проверяются.</p>'+
 '<p>Модель Тиля и Смолла, одномерное уравнение Вебстера для жёсткого канала без потерь. Экспонента S(x)=S₁·exp(mx), m=ln(S₂/S₁)/L. Частота отсечки бесконечной экспоненты c·m/(4π) не равна частоте −3 дБ короткого рупора. У конуса √S растёт линейно. Давления и расходы связаны аналитической матрицей канала. Импеданс излучения устья — круглый поршень в бесконечном экране. Круг и прямоугольник одной площади дают лишь приближённую замену. Сильные сужения, углы, потери, насыщение, турбулентность и взаимный импеданс отверстий не учтены. Нагрузка свободной стороны в Mms сохраняется, для нагруженной стороны вычитается оценка присоединённой массы воздуха.</p>'+
 '<p>У переднего рупора Vrc добавляет жёсткость, Vtc шунтирует вход канала, излучает только устье. У заднего механическая жёсткость равна 1/Cms, податливость Vrc/(ρc²) подключена параллельно горлу. Давление снаружи p = jρf · (Sd·v·Gд − U₂·Gу). Минус задаёт противоположное направление тыльного излучения. U₂ уже содержит фазу канала. Gд и Gу получены интегрированием ядра Рэлея по апертурам, с вычетом общей задержки 1 м. Излучатели для задней нагрузки лежат в одной плоскости симметрично относительно оси микрофона. Опорное давление 20 мкПа RMS.</p>'+
 '<p>Методика · уравнение Вебстера, обзор PMC3316681. Излучение круглого поршня, COMSOL Baffled Piston Radiation, модель 10137. Оценка верхней границы учитывает первую поперечную моду круглого устья, прямоугольного горла и первую осевую моду камер. При крутом раскрытии или сложной геометрии одномерность может нарушиться раньше.</p></details>'+
 '<div class="i18footer"><span id="hrStatus" role="status">Измерений нет. Перед изготовлением проверьте геометрию в САПР и сопоставьте АЧХ и импеданс с измерением прототипа.</span><button class="i18primary" id="hrSave">Сохранить опыт в проект</button></div></div>');
 const $=id=>dlg.querySelector('#hr'+id),ctrl=k=>dlg.querySelector('[data-n18="'+k+'"]');
 const txt=(id,str)=>$(id).textContent=str;
 txt('Legacy18',document.documentElement.lang==='en'?'Legacy model · rectangular throat, equivalent circular mouth.':
  'Прежняя модель · прямоугольное горло и эквивалентное круглое устье.');
 const n=n18,label=r=>(r.rear?'Задний':'Передний')+' · '+(r.settings.profile==='exp'?'экспо':'конус');
 const units={spl:'дБ SPL',exc:'мм, пик',z:'Ом',throatAir:'м/с, пик',air:'м/с, пик',phase:'°'};
 const graph=graph18(dlg,$('Graph'),(pts,hz)=>{
  if(!B)return;
  const [a,b]=pts,k=$('Curve').value,diff=b[k]-a[k];
  txt('Probe',n(hz)+' Гц · Δ '+(diff>0?'+':'')+n(diff,2)+' '+units[k]+(hz>Math.min(A.limit,B.limit)?' · выше ориентира применимости':''));
  const r=B.rear?b:A.rear?a:null;
  if(!r){
   $('Vectors').innerHTML='';txt('Point','Излучает устье. Вклад тыльной стороны остаётся внутри закрытой задней камеры.');return
  }
  const x=r.conePa,y=r.mouthPa,z=[x[0]+y[0],x[1]+y[1]];
  const angle=v=>Math.atan2(v[1],v[0])*180/Math.PI;
  const delta=Math.abs(((angle(x)-angle(y)+540)%360)-180);
  const vectors=[x,y,z],scale=56/Math.max(1e-14,...vectors.map(v=>Math.hypot(...v)));
  const arrow=(v,j)=>{
   const l=Math.hypot(...v)*scale;
   return '<g transform="translate(78 72) rotate('+(-angle(v))+')" fill="'+['#76d4fd','#ffad71','#8be7b2'][j]+'"><rect x="0" y="-1.7" width="'+l+'" height="3.4"/>'+(l>7?'<path d="M'+l+' 0l-7 -4v8Z"/>':'')+'</g>'
  };
  const names=['Диффузор','Устье','Сумма'];
  $('Vectors').innerHTML='<svg viewBox="0 0 430 144" role="img" aria-label="Векторы давления диффузора, устья и суммы"><circle cx="78" cy="72" r="60" fill="none" stroke="#516477"/><path d="M10 72h136M78 6v132" stroke="#516477"/>'+vectors.map(arrow).join('')+
   '<g font-size="14" fill="#ecf1f8"><text x="159" y="24">Задний рупор · '+(B.rear?'После':'До')+'</text>'+vectors.map((v,j)=>'<text x="159" y="'+(54+j*25)+'" fill="'+['#76d4fd','#ffad71','#8be7b2'][j]+'">'+names[j]+' · '+n([r.coneSpl,r.mouthSpl,r.spl][j])+' дБ · '+(Math.hypot(...v)>1e-12?n(angle(v),0)+'°':'—')+'</text>').join('')+'<text x="159" y="130">Разность фаз '+n(delta,0)+'°</text></g></svg>';
  txt('Point',delta>90?'В этой точке устье и диффузор частично гасят друг друга. Глубина провала зависит и от соотношения уровней.':'Давления усиливают друг друга. Фазу устья задают обратная сторона диффузора, камера, канал и путь до микрофона.')
 });
 function drawSection(){
  const rear=s.side==='rear';
  const w=Math.min(1,s.gap/s.width),a=Math.sqrt(s.height*s.gap/(100*s.s2));
  const top=[],bottom=[];
  for(let i=0;i<=36;i++){
   const x=i/36,R=(s.profile==='exp'?a**(1-x):a+x*(1-a))*55;
   top.push((211+194*x)+','+(86-R));bottom.push((211+194*x)+','+(86+R))
  }
  const edge=51*(1-w),x=rear?117:164;
  const horn=top.join(' ')+' '+bottom.reverse().join(' ');
  $('Section').innerHTML='<svg viewBox="0 0 550 170" role="img" aria-label="Схема камер, горла и шторок"><g stroke="#86d5ec" stroke-width="2" fill="#1e4058">'+
   '<path d="M15 34H210V138H15Z"/><polygon points="'+horn+'" fill="#214958"/>'+
   (rear?'<rect x="66" y="24" width="64" height="22" stroke="none" fill="#112336"/><path d="M66 34L91 61H105L130 34" fill="#41536a" stroke="#d7efff"/><path d="M98 34V8m-6 7 6 -7 6 7" stroke="#84e5ae" fill="none"/>':
   '<path d="M139 34V48L105 78V94L139 124V138" fill="none" stroke="#d7efff"/><path d="M139 49V123" stroke="#839eb7" stroke-dasharray="4 4"/>')+
   '<path d="M211 34v'+edge+'M211 138v-'+edge+'" stroke="#ffac68" stroke-width="6"/><path d="M405 86h26m-7 -6 7 6 -7 6" stroke="#84e5ae" fill="none"/>'+
   '<rect x="441" y="34" width="102" height="104" fill="#254353"/><path d="M442 35h'+edge+'v102h-'+edge+'ZM542 35h-'+edge+'v102h'+edge+'Z" fill="#bd7745" stroke="none"/></g>'+
   '<g fill="#e1eff8" font-size="14"><text x="34" y="94">Vrc</text>'+(rear?'':'<text x="151" y="92">Vtc</text>')+
   '<text x="197" y="20">S₁</text><text x="386" y="20">S₂</text><text x="454" y="20">Шторки</text><text x="268" y="160">'+n(s.len)+' см</text><text x="453" y="160">'+n(s.gap)+' мм</text></g></svg>';
 }
 function sync(){
  const rear=ctrl('side').value==='rear';
  ctrl('centres').parentNode.hidden=!rear;ctrl('depth').parentNode.hidden=rear;
  const min=Math.max(.1,ctrl('width').valueAsNumber||.1);
  $('Gate').max=min;$('Gate').value=ctrl('gap').value;
  txt('Title',rear?'Из задней камеры к устью':'Передняя камера со шторками');
 }
 function chart(){
  if(!A||!B)return;
  const k=$('Curve').value,hi=+$('Top').value,limit=Math.min(A.limit,B.limit);
  graph([{name:'До · '+label(A),rows:A.rows},{name:'После · '+label(B),rows:B.rows}],k,units[k],hi,null,limit)
 }
 function update(){
  sync();B=null;
  $('Curves').hidden=true;$('Save').disabled=$('Pin').disabled=$('Other').disabled=true;
  for(const id of ['Fault','Geometry','Limits','Explain','Data','Section'])txt(id,'');
  try{
   s=gather18(dlg,defs,s);
   const g=geometryHorn18(s);
   drawSection();
   txt('Geometry','По '+n((s.width-s.gap)/2,2)+' мм с каждой стороны · S₁ '+n(g.s1,2)+' см² · сжатие Sd/S₁ '+n(q.sd/g.s1,2)+' · '+(g.rear?'проём задней камеры':'Vtc '+n(g.vtc,3)+' л'));
   B=solveHorn18(q,s);
   if(!A){try{A=solveHorn18(q,before)}catch{before={...s};A=B}}
   $('Save').disabled=$('Pin').disabled=$('Other').disabled=false;
   $('Curves').hidden=false;
   const fields=[['Горло S₁, см²',r=>n(r.s1,2)],['Передняя камера Vtc, л',r=>r.rear?'—':n(r.vtc,3)],['Канал, л',r=>n(r.hornLitres,2)],['Задняя камера Vrc, л',r=>n(r.net,2)],['Отсечка экспо, Гц',r=>r.hornCutoff==null?'—':n(r.hornCutoff,2)],['Ориентир до, Гц',r=>n(r.limit,0)]];
   $('Data').innerHTML='<table><tr><th>Расчёт</th><th>До</th><th>После</th></tr>'+fields.map(([name,fn])=>'<tr><td>'+name+'</td><td>'+fn(A)+'</td><td>'+fn(B)+'</td></tr>').join('')+'</table>';
   const warn=['Оценка до '+n(Math.min(A.limit,B.limit),0)+' Гц для этой пары. За границей применимость не подтверждена.'];
   if(!B.rear&&Math.min(s.height,s.width)<Math.sqrt(q.sd*400/Math.PI))warn.push('Рама уже эквивалентного диаметра поршня. Проверьте посадку.');
   if(B.rows.some(r=>r.f<=B.limit&&r.exc>q.xmax)&&q.xmax>0)warn.push('В диапазоне есть превышение Xmax.');
   if(B.rows.some(r=>r.f<=B.limit&&Math.max(r.air,r.throatAir)>.05*q.speed))warn.push('Скорость воздуха выше 0,05 c. Возможны нелинейные потери.');
   if(B.rows.some(r=>r.f<=B.limit&&r.exc>=s.depth)&&!B.rear)warn.push('Ход достигает глубины передней камеры. Проверьте зазор.');
   txt('Limits',warn.join(' '));
   txt('Explain',B.rear!==A.rear?'Спереди излучает только устье. В заднем варианте прямой звук складывается с излучением устья, а задняя камера нагружена каналом.':B.settings.profile!==A.settings.profile?'Закон расширения меняет распределение площади вдоль канала. Изменяются его объём и нагрузка на динамик.':'Чем уже проём, тем выше скорость при одном и том же расходе. Сдвиг шторок меняет S₁, но сохраняет полный объём камеры при неизменной раме.');
   chart()
  }catch(e){B=null;txt('Fault',e.message)}
 }
 function setValues(x){for(const k in defs)ctrl(k).value=x[k];update()}
 for(const k in defs)ctrl(k).oninput=()=>{txt('Status','Есть несохранённые изменения.');update()};
 $('Gate').oninput=()=>{ctrl('gap').value=$('Gate').value;ctrl('gap').oninput()};
 $('Pin').onclick=()=>{before={...s};A=B;update();txt('Status','«До» зафиксировано на время опыта.')};
 $('Reset').onclick=()=>{setValues(before);txt('Status','Восстановлены параметры «До».')};
 $('Other').onclick=()=>{
  before={...s};A=B;setValues({...s,side:s.side==='rear'?'front':'rear'});
  txt('Status','Изменена сторона нагрузки. Одинаковые канал и проём сохранены для сравнения.')
 };
 $('Curve').onchange=$('Top').onchange=chart;
 $('Save').onclick=()=>{
  if(!B)return;
  try{
   const horn18=cleanHorn18(s);replace({...p,horn18});
   txt('Status',p.horn18===horn18?'Опыт добавлен в проект. Основной короб не изменён. Для JSON сохраните проект в главном окне.':'Проверьте параметры проекта, опыт не сохранён.')
  }catch(e){txt('Fault',e.message)}
 };
 txt('Condition','Оценка · один динамик '+p.name+' · '+n(q.volts,2)+' В RMS · Re '+n(q.re,2)+' Ом · ФВЧ '+n(q.hp,0)+' Гц · ФНЧ '+n(q.lp,0)+' Гц · скорость звука '+n(q.speed)+' м/с. Бесконечный экран 2π. Микрофон на нормали в 1 м от центра устья или от середины между излучателями. Схема условная, стрелки показывают направление излучения. Измерений нет. Для изготовления требуется сверка с прототипом.');
 setValues(s)
}


;
// Compare axis-aligned wall stiffeners using IRIS's existing pressure and plate solvers.
function braceKeepOut18(q,r,g,line){
 const {w,h,d,t}=q;
 const vertical=r.x1===r.x2,du=vertical?r.b/2:0,dv=vertical?0:r.b/2;
 const U=[t+r.x1-du,t+r.x2+du],V=[t+r.y1-dv,t+r.y2+dv];
 const a=[t,t+r.h],b=[w-t-r.h,w-t],e=[h-t-r.h,h-t],z=[d-t-r.h,d-t];
 const [X,Y,Z]=({front:[U,V,a],back:[U,V,z],left:[a,V,U],right:[b,V,U],top:[U,a,V],bottom:[U,e,V]})[r.face];
 const gap=(s,x,y)=>Math.max(0,x-s[1],s[0]-y);
 const D=(s,x)=>gap(s,x,x);
 const pole=Math.hypot(D(X,q.x),D(Y,q.y));
 const forbid=Z[1]>=q.depth&&pole<=Math.max(0,q.ventDia||0)/2+1e-8;
 if(forbid)return {reason:'ось вентиляции динамика'};
 if(line){
  // Segment to axis-aligned box minimum distance. On each interval of
  // constant active box faces, squared distance is a convex quadratic.
  let dist=Infinity;
  for(let i=1;i<line.path.length;i++){
   const l=line.path[i-1],s=line.path[i],dx=s.x-l.x,dz=s.z-l.z;
   const cuts=[0,1,...X.map(x=>(x-l.x)/dx),...Z.map(z=>(z-l.z)/dz)].filter(v=>v>=0&&v<=1).sort((a,b)=>a-b);
   for(let j=1;j<cuts.length;j++){
    const a=cuts[j-1],b=cuts[j],mid=(a+b)/2;
    let u=0,v=0;
    for(const [x,k,span] of [[l.x,dx,X],[l.z,dz,Z]]){
     const n=x+k*mid;
     if(n>=span[0]&&n<=span[1])continue;
     u+=k*((n<span[0]?span[0]:span[1])-x);v+=k*k
    }
    const t=v?Math.max(a,Math.min(b,u/v)):a;
    dist=Math.min(dist,Math.hypot(D(X,l.x+t*dx),D(Y,h/2),D(Z,l.z+t*dz)))
   }
  }
  if(!(dist>1e-6&&Number.isFinite(dist)))return {reason:'ось акустического канала'};
  return {axis:dist}
 }
 if(!g)return {dist:null,required:null};
 const extra=g.bevelInner||0;
 let dist;
 if(g.bend){
  const f=Elbow29.frame(q),opening=f.box(t,f.exit,f.end-extra,f.W-t,f.exit,f.D-t);
  dist=Math.hypot(...[X,Y,Z].map((s,k)=>gap(s,opening[k],opening[k+3])))
 }else{
  const rear=Math.max(q.pl,t);
  const x=g.px,y=g.py;
  dist=q.slot?Math.hypot(D(Z,rear),gap(X,x-g.sw/2-extra,x+g.sw/2+extra),gap(Y,y-g.sh/2-extra,y+g.sh/2+extra)):
   Math.hypot(D(Z,rear),Math.max(0,Tube29.distance(D(X,x),D(Y,y),Bell29.width(q)/2,Bell29.width(q,true)/2)))
 }
 const required=g.gap13?.reference;
 if(!(required>0)||dist+1e-7<required)return {reason:'зона внутреннего устья'};
 return {dist,required}
}
function braceSearch18(face,f,b,h){
 const index=p.stiffeners.length,names=wallNames(),keys=Object.keys(names);
 if(index>=48)throw Error('В проекте уже 48 рёбер.');
 const issues=p.stiffeners.map((_,i)=>ribProblem(p,i)).filter(Boolean);
 if(issues.length)throw Error('Сначала проверьте установленные рёбра. '+issues[0]+'.');
 const vent=p.vent&&!p.horn&&!p.fold,g=vent?port(p):null,line0=projectLine(p);
 if(g&&(!g.valid||!g.fitBend||!g.gap13||g.gap13.blocked||g.gap13.invalid))throw Error('Сначала освободите выход порта и проверьте его геометрию.');
 function solve(q){
  const line=projectLine(q);
  if(line?.error)throw Error(line.error);
  const s=solveModel({...working(q,ventClearance(q)),source13:true,sourceHz13:f},line);
  const a=s?.rows?.[0],pa=p.fold?1:a?.wallPa;
  if(!a||!(pa>0)||!(s.net>0)||Math.abs(a.f-f)>1e-6)throw Error('Нет расчётного давления для данной геометрии.');
  const sup=braceContacts(q),panels={};
  for(const id of keys){
   const [w,H]=wallSize(q,id);
   const contacts=sup[id]||[],active=q.stiffeners.filter(t=>t.face===id).concat(contacts);
   const v=wallResponse(w,H,q.t,q,active,f,wallHoles(id));
   if(!v)throw Error('Нет расчёта панели «'+names[id]+'». Проверьте отверстия и материал.');
   panels[id]={v,peak:v.peak*pa,w,H,contacts}
  }
  const hottest=keys.reduce((a,b)=>panels[a].peak>panels[b].peak?a:b);
  return {pa,net:s.net,area:line?Math.min(...line.segments.map(v=>v.area)):null,air:a.air,peak:panels[hottest].peak,hottest,panels,fb:s.fb,fc:s.fc,limit:s.limitHz}
 }
 const base=solve(p),rejected=new Map(),skipped=[];
 const order=face==='auto'?keys.slice().sort((i,j)=>base.panels[j].peak-base.panels[i].peak):[face];
 let first=null;
 const viable=t=>t.local<1&&t.global<=1+1e-8;
 const reject=t=>rejected.set(t,(rejected.get(t)||0)+1);
 let tested=0;
 for(const id of order){
 const {w,H}=base.panels[id],list=[];
 for(const vertical of [true,false]){
  const L=vertical?H:w,B=vertical?w:H;
  for(const x of [.5,.3,.7,.15,.85,.4,.6])for(const [lo,hi] of [[0,1],[0,.65],[.35,1],[.2,.8]]){
   const pos=+(B*x).toFixed(2),u=+(L*lo).toFixed(2),v=+(L*hi).toFixed(2);
   const r={face:id,b,h,...vertical?{x1:pos,x2:pos,y1:u,y2:v}:{x1:u,x2:v,y1:pos,y2:pos}};
   const q={...p,stiffeners:[...p.stiffeners,r]};
   tested++;
   const error=ribProblem(q,index);
   if(error){reject(error);continue}
   const safe=braceKeepOut18(q,r,g,line0);
   if(safe.reason){reject(safe.reason);continue}
   let trial;
   try{trial=solve(q)}catch(e){reject(e.message);continue}
   const local=trial.panels[id].peak/base.panels[id].peak,global=trial.peak/base.peak;
   list.push({r,trial,local,global,safe,vertical,vol:ribSize(r)*b*h/1e6})
  }
 }
 // Optimize the chosen panel. A whole-cabinet regression is shown and never preferred.
 list.sort((a,b)=>Number(viable(b))-Number(viable(a))||a.local-b.local||a.global-b.global||a.vol-b.vol);
 if(list.length&&!first)first={list,id};
 if(list.some(x=>x.local<1))return {list,id,base,rejected,tested,viable,g,skipped};
 skipped.push('«'+names[id]+'»'+(list.length?' (нет снижения)':' (нет свободного места)'))
 }
 return {...(first||{list:[],id:order[0]}),base,rejected,tested,viable,g,skipped}
}
function openBrace18(){
 if(shape29.active(p))return enterWalls();
 if(DW29.any(p))return notify('Сначала верните динамики на фасад.');
 if(p.bp22)return bp22Blocked();
 if(!result)return notify('Проверьте проект и геометрию короба перед подбором.');
 const names=wallNames(),keys=Object.keys(names),source=p;
 const input=(key,title,a,b,v)=>'<label>'+title+'<input type="number" step="any" min="'+a+'" max="'+b+'" required id="br'+key+'" value="'+v+'"></label>';
 const d=lab18('Подбор ребра','Оценка прогиба и проверка проходов',`
 <div class="i18ctrl"><label>Стенка<select id="brFace"><option value="auto">Авто · по убыванию прогиба</option>${keys.map(id=>'<option value="'+id+'">'+names[id]+'</option>').join('')}</select></label>
 ${input('F','Частота, Гц',10,1000,Math.max(10,Math.min(1000,+freq.toFixed(1))))}
 ${input('B','Ширина, мм',1,3000,wallState.b)}${input('H','Выступ, мм',1,3000,wallState.h)}
 <button id="brReset">Сбросить</button></div>
 <div id="brStatus" role="status" class="i18note"></div>
 <div id="brBody" hidden>
 <div class="i18grid"><section class="i18card">
 <h3 id="brPanel"></h3><div id="brMaps"></div><div class="i18note" id="brLegend"></div>
 <div id="brStats"></div>
 <div class="i18note" id="brWhy"></div></section>
 <section class="i18card"><h3>Варианты для проверки</h3>
 <div class="i18note">Меньше прогиб выбранной панели — выше место. Сначала показаны варианты без роста максимума по корпусу.</div>
 <div id="brOptions"></div><div id="brClear"></div>
 <div id="brLimits" class="i18warn"></div>
 <div class="i18footer"><span>В проект добавится одно ребро. Действие можно отменить.</span><button class="i18primary" id="brApply">Добавить в проект</button></div></section></div>
 </div>
 <details class="i18card"><summary>Почему отброшены другие места</summary><div id="brReject"></div></details>
 <details class="i18card"><summary>Инженерный режим · условия сравнения</summary>
 <p>В режиме «Авто» проверяем стенки от наиболее подвижной до первой, где есть свободное место и уменьшается прогиб. Для каждой стенки рассматриваем 7 положений по каждой оси и 4 варианта длины и смещения концов. Результат ограничен этой выборкой и выбранной частотой. Смещение на соседних частотах может вырасти. Проверьте рабочую полосу перед изготовлением.</p>
 <p>Используется модель IRIS «Вибрации стенок». Изотропная пластина Кирхгофа — Лява, шарнирные края, метод Рэлея — Ритца, 6 × 6 членов, комплексная жёсткость K(1 + iη). Учитываются вырезы, масса и изгиб рёбер из материала стенки. Пиковое смещение на сетке 33 × 25 при равномерном пиковом давлении. Расчёт контактов приближённый. Швы, кручение рёбер, масса динамика, совместные моды сборки и обратная связь с воздухом здесь не решаются.</p>
 <p id="brMaterial"></p>
 <p>В ЧВ и складном рупоре полагаем пиковую нагрузку на стенки равной 1 Па, чтобы сравнить жёсткость. Давление там неоднородно, поэтому абсолютная амплитуда не прогнозируется. Ребро должно оставлять незанятой центральную линию хода на половине высоты. Вычисляется минимум средних сечений участков с проекцией вытеснения. Детальные изменения сечения около ребра в него не входят.</p>
 <p>Для фазоинвертора отступ от внутреннего устья проверяется по ориентиру A/P. На таком расстоянии от плоскости преграды площадь бокового прохода равна площади окна A при открытом периметре P. У круглой трубы в проверку включена стенка 3 мм. Для щели скругление учтено с запасом. Фактический поток, вихри и шум вокруг ребра не вычисляются. Fb и скорость в порте пересчитываются по модели короба с учётом вытеснения. Изменение концевой поправки от самого ребра неизвестно.</p>
 <p>Геометрию корзины и вентиляции проверьте на образце. Если диаметр вентиляции не задан, зарезервирована только ось за магнитом. Это сравнение расчётных вариантов без натурного измерения. Для проверки нужны виброметр на одной и той же панели и замер импеданса до и после при одинаковом напряжении.</p>
 </details>`);
 d.id='brace18';
 const el=k=>d.querySelector('#br'+k),n=(x,k=1)=>n18(x,k),pct=v=>(v>1?'+':'')+n((v-1)*100,1)+' %';
 const amp=x=>Number.isFinite(x)?displayAmp(x):'—';
 let solved=null,current=0,timer;const coupled=assembly18(d,el('Body').querySelector('.i18grid'));
 const axes=id=>['front','back'].includes(id)?'вправо и вниз':id==='left'||id==='right'?'вглубь и вниз':'вправо и вглубь';
 function pos(o){return '('+n(o.x1,2)+' × '+n(o.y1,2)+') → ('+n(o.x2,2)+' × '+n(o.y2,2)+')'}
 function picture(q,id,scale,r){
  const {w,H,v,contacts}=q.panels[id];
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=v.cols;canvas.height=v.rows;
  v.map.forEach((value,i)=>{
   const t=Math.max(0,Math.min(1,value*q.pa/scale));
   ctx.fillStyle='hsl('+(210-195*t)+' 72% '+(34+20*t)+'%)';ctx.fillRect(i%v.cols,Math.floor(i/v.cols),1,1)
  });
  const line=(u,c,width,dash='')=>'<line x1="'+u.x1+'" y1="'+u.y1+'" x2="'+u.x2+'" y2="'+u.y2+'" stroke="'+c+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/>';
  const holes=wallHoles(id).map(v=>v.r?'<circle cx="'+v.x+'" cy="'+v.y+'" r="'+v.r+'"/>':'<rect x="'+(v.x-v.w/2)+'" y="'+(v.y-v.h/2)+'" width="'+v.w+'" height="'+v.h+'"/>').join('');
  return '<svg viewBox="0 0 '+w+' '+H+'" aria-label="Карта прогиба"><image width="'+w+'" height="'+H+'" preserveAspectRatio="none" href="'+canvas.toDataURL()+'"/><g fill="var(--iBase)">'+holes+'</g>'+
   p.stiffeners.filter(v=>v.face===id).map(v=>line(v,'#102233bc',v.b)).join('')+contacts.map(v=>line(v,'#e5e9f2',w/180,'6 4')).join('')+
   (r?line(r,'#162a47',r.b+w/95)+line(r,'#fff',r.b):'')+'<circle cx="'+v.x+'" cy="'+v.y+'" r="'+Math.max(w,H)/47+'" stroke="white" fill="none" stroke-width="'+w/160+'"/></svg>'
 }
 function renderTrial(i){
  current=i;
  const {list,id,base,tested,viable,g}=solved,t=list[i],{r,trial:a,safe}=t;
  const m=base.panels[id],b=a.panels[id],scale=Math.max(m.peak,b.peak),f=el('F').valueAsNumber;
  const row=(name,x,y)=>'<tr><td>'+name+'</td><td>'+x+'</td><td>'+y+'</td></tr>';
  const head='<tr><th>'+n(f)+' Гц</th><th>До</th><th>С ребром</th></tr>';
  coupled.run(p,{...p,stiffeners:[...p.stiffeners,r]},f);
  el('Panel').textContent=names[id]+' · '+n(m.w)+' × '+n(m.H)+' мм';
  el('Maps').innerHTML=[base,a].map((x,j)=>'<div><b>'+(j?'С ребром':'До')+' · '+amp(x.panels[id].peak)+' мкм</b>'+picture(x,id,scale,j?r:null)+'</div>').join('');
  el('Legend').innerHTML='<div class="brScale">0 <i></i> '+amp(scale)+' мкм</div>Кружок — максимум. Белая линия — пробное ребро. Координаты U и V от внутреннего угла, '+axes(id)+'.';
  el('Stats').innerHTML='<table>'+head+
    row('Прогиб стенки, мкм',amp(m.peak),amp(b.peak)+' ('+pct(t.local)+')')+
    row('Первая мода, Гц',n(m.v.hz),n(b.v.hz))+
    row('Максимум 6 стенок, мкм',amp(base.peak),amp(a.peak))+
    row('Давление, Па (пик)',n(base.pa,2),n(a.pa,2))+
    row('Объём, л',n(base.net,2),n(a.net,2))+
    (p.fold?row('Мин. сечение модели, см²',n(base.area),n(a.area)):g?row('Настройка Fb, Гц',n(base.fb,2),n(a.fb,2))+row('Скорость в порте, м/с',n(base.air,2),n(a.air,2)):base.fc?row('Резонанс Fc, Гц',n(base.fc,2),n(a.fc,2)):'')+'</table>';
  el('Why').textContent='Ребро меняет жёсткость и массу панели, поэтому сдвигаются её резонансы. Оно вытесняет '+n(t.vol,3)+' л.'+(g?' При том же порте меньший объём повышает Fb.':'');
  el('Clear').innerHTML='<p><b>Длина '+n(ribSize(r))+' мм</b> · U × V, мм '+pos(r)+'</p><p>Пересечений с заданными деталями нет. '+
    (p.fold?'До оси линии '+n(safe.axis)+' мм. Расчётная трасса свободна от нового ребра.':g?'До внутреннего устья '+n(safe.dist)+' мм, ориентир не менее '+n(safe.required)+' мм. Зазор до стенки '+n(g.topGap)+' мм.':'')+'</p>';
  const beyond=Number.isFinite(a.limit)&&f>a.limit;
  el('Limits').textContent=(viable(t)?'':t.local>=1?'На этой частоте прогиб стенки не снижается. ':'Меньше прогиб выбранной панели, но общий максимум вырастает на '+n(100*(t.global-1),2)+' %. ')+
   (beyond?'Частота выше границы модели '+n(a.limit,0)+' Гц. ':'')+
   (g?.gap13?.active?'Проход уже ограничен стенкой. ':'')+
   (p.fold?'Линия рассчитана при одинаковой нагрузке 1 Па. Проверена ось прохода. Местные сужения возможны. ':'')+
   'Оценка без замера. Проверьте на макете, особенно зазоры и охлаждение.';
  el('Apply').disabled=beyond||!(t.local<1);
  el('Options').querySelectorAll('button').forEach((a,j)=>a.setAttribute('aria-pressed',String(i===j)))
 }
 function search(){coupled.stop();
  el('Status').className='i18note';el('Status').textContent='Проверяем стенки и свободные проходы…';
  el('Body').hidden=true;el('Reject').textContent='';solved=null;clearTimeout(timer);
  timer=setTimeout(()=>{
   try{
    const bad=d.querySelector('input:invalid');if(bad)throw Error('Проверьте диапазон поля. Допустимо от '+bad.min+' до '+bad.max+'.');
    const f=el('F').valueAsNumber;
    solved=braceSearch18(el('Face').value,f,el('B').valueAsNumber,el('H').valueAsNumber);
    const {id,list,rejected,tested,viable,skipped}=solved;
    el('Reject').textContent=rejected.size?[...rejected].map(([reason,n])=>n+' × '+reason).join(' · '):'Все места прошли геометрическую проверку.';
    if(!list.length)throw Error((skipped.length>1?'Проверены все шесть стенок':names[id])+'. Подходящих мест нет. Проверьте причины ниже или измените ширину и выступ.');
    const m=Math.min(5,list.length);
    el('Options').innerHTML=list.slice(0,m).map((t,j)=>'<button><span><b>'+(j+1)+' · '+(t.vertical?'Вдоль V':'Вдоль U')+'</b><small>'+pos(t.r)+' мм</small></span><b>'+pct(t.local)+'</b></button>').join('');
    el('Options').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>renderTrial(i));
    el('Status').textContent=(skipped.length?'Поиск пропустил '+skipped.join(', ')+'. ':'')+'Проверено '+tested+' мест. '+names[id]+' · расчёт прошли '+list.length+', показано '+m+'. '+(p.fold?'Условная нагрузка 1 Па.':'Напряжение '+n(p.volts,2)+' В RMS.')+' Пик на выбранной частоте, без поиска по полосе.';
    el('Body').hidden=false;renderTrial(0)
   }catch(e){el('Status').className='i18warn';el('Status').textContent=e.message}
  },95)
 }
 el('Material').textContent='Из проекта взяты толщина '+n(p.t)+' мм, E '+n(p.elastic,2)+' ГПа, плотность '+n(p.density,0)+' кг/м³, ν '+n(p.nu,3)+', η '+n(p.eta,3)+'.';
 for(const id of ['Face','B','H','F'])el(id).oninput=search;
 el('Reset').onclick=()=>{el('Face').value='auto';for(const id of ['F','B','H'])el(id).value=el(id).defaultValue;search()};
 el('Apply').onclick=()=>{
  if(!solved||p!==source||el('Apply').disabled)return;
  const t=solved.list[current],stiffeners=[...p.stiffeners,t.r];
  if(ribProblem({...p,stiffeners},stiffeners.length-1))return search();
  replace({...p,stiffeners});
  if(p.stiffeners===stiffeners){d.close();notify('Добавлено ребро №'+stiffeners.length+' · '+names[t.r.face]+'.')}
 };
 d.addEventListener('close',()=>clearTimeout(timer),{once:true});search()
}


;
// Compare the rigid and coupled response on one common frequency grid.
function solveAssembly18(event){
 try{
  const {jobs,hz,ticket}=event.data;
  if(!WorkerRevision2.valid(ticket))throw new RangeError('Missing project revision');
  const mul=([a,b],[x,y])=>[a*x-b*y,a*y+b*x],sum=([a,b],[x,y])=>[a+x,b+y],mag=v=>Math.hypot(...v);
  const deg=v=>Math.atan2(v[1],v[0])*180/Math.PI,db=v=>mag(v)>1e-16?20*Math.log10(mag(v)/2e-5):null;
  const cases=jobs.map(job=>{
   const {q,g}=ProjectInputs2.read(job);
   const model=Flex13.prepare(q,g,Flex13.settings(q.flex13));
   const run=sourceHz13=>{const a={...q,source13:true,sourceHz13,phasorTrace15:!q.horn&&!q.fold};return q.fold?simulateLine(a,g):q.horn?simulateHorn(a):simulate(a)};
   return {model,q,run,full:run()}
  });
  const probes=new Set([hz]);
  for(const a of cases)for(const m of a.model.info.modes)for(const i of [-.5,0,.5]){
   const f=m.f*(1+i*m.loss);if(f>=10&&f<=1000)probes.add(f)
  }
  for(const [j,{model,q,run,full}] of cases.entries()){
   const rho=q.tsData?.bulk?q.tsData.bulk/q.speed**2:1.204;
   let mismatch=0;
   function sample(t){
    const s=t.source13,f=t.f,a=Flex13.response(model,f,s,true);
    const out={f,baseline:a.baseline,spl:a.spl,skin:a.skin,delta:a.delta,phase:a.phase,skinDeg:deg(a.shell),inside:a.inside};
    if(s.outputs15&&mag(s.pc)>1e-17){
     // The vent and lumped leak flows scale with chamber pressure. The
     // moving frame and the acoustic volume port both add to cone speed.
     const r=sum(s.pc,mul(s.zin,a.U)),gain=mul(r,[s.pc[0]/mag(s.pc)**2,-s.pc[1]/mag(s.pc)**2]);
     const v=sum(s.v,sum(mul(s.dv,a.U),mul(s.frame13.gamma,a.V))),S=q.sd/10000;
     const pressure=(u,k)=>mul([0,rho*f],mul(u,k));
     const [driver,...ports]=s.outputs15;
     const cone=pressure(sum(mul([S,0],v),mul(gain,driver.leak)),driver.kernel);
     const vent=ports.reduce((u,b)=>sum(u,pressure(mul(gain,b.flow),b.kernel)),[0,0]);
     const total=sum(a.shell,sum(cone,vent));
     const err=Math.hypot(a.total[0]-total[0],a.total[1]-total[1])/(mag(cone)+mag(vent)+mag(a.shell)+1e-18);
     if(!Number.isFinite(err)||err>1e-7)throw Error('Сумма давлений не прошла проверку. Сопоставьте параметры динамика и выходов.');
     mismatch=Math.max(mismatch,err);
     Object.assign(out,{cone:db(cone),coneDeg:deg(cone),vent:db(vent),ventDeg:deg(vent)})
    }
    return out
   }
   const rows=full.rows.map(sample);for(const f of probes)rows.push(sample(run(f).rows[0]));
   rows.sort((a,b)=>a.f-b.f);
   self.postMessage({ticket,j,rows,limit:full.limitHz,free:model.info.free,expectedFree:model.info.expectedFree,warnings:model.info.warnings,mismatch})
  }
 }catch(e){self.postMessage({ticket:event.data?.ticket,error:e.message||String(e)})}
}
function assembly18(d,anchor){
 const section=document.createElement('section');section.className='i18card';section.id='assembly18';
 section.innerHTML='<div class="i18row"><h3>Как изменится звук</h3><span data-ab="status" class="i18note"></span></div>'+
 '<div data-ab="body" hidden><div class="i18row"><select data-ab="mode" aria-label="Отклик сборки"><option value="spl">Суммарная АЧХ</option><option value="phase">Фаза суммы</option><option value="skin">Только стенки</option><option value="delta">Поправка от вибраций</option><option value="baseline">Жёсткий корпус</option></select><span class="i18note">Двигайте указатель по графику, чтобы посмотреть вклады.</span></div><div class="i18grid"><div><canvas class="i18plot"></canvas><div class="i18legend"></div></div><div><div data-ab="parts"></div><p data-ab="text" class="i18note"></p></div></div></div>'+
 '<details><summary>Чем отличается расчёт сборки</summary><p>Быстрый отбор сравнивает панели по отдельности. Здесь заново решается совместная задача стенок, груза динамика и клеевых швов из раздела «Сборка и АЧХ». На графике сумма комплексных давлений в точке прослушивания проекта. У ЗЯ и ФИ вклад утечек совмещён с диффузором. Для рупора или лабиринта источник показан целиком. Фаза определена относительно сигнала с исключённой общей задержкой пути. Переход через ±180° может выглядеть скачком.</p><p data-ab="limits"></p></details>';
 anchor.after(section);const get=id=>section.querySelector('[data-ab="'+id+'"]');
 const status=get('status'),body=get('body'),mode=get('mode'),canvas=section.querySelector('canvas');
 let worker,deadline,url,list=[],limit=200,f0=40,pass=0;
 const plot=graph18(d,canvas,(pts,hz)=>{
  const row=(caption,key,angle)=>'<tr><td>'+caption+'</td>'+pts.map(t=>'<td>'+n18(t[key],2)+(angle&&Number.isFinite(t[key])?' / '+n18(t[angle],0)+'°':'')+'</td>').join('')+'</tr>';
  const pieces=pts[0].cone!=null?row('Диффузор*','cone','coneDeg')+(pts.some(t=>t.vent!=null)?row('Порт','vent','ventDeg'):''):row('Источник','inside');
  get('parts').innerHTML='<table style="width:100%"><tr><th>'+n18(hz)+' Гц</th><th>До</th><th>После</th></tr>'+pieces+row('Стенки','skin','skinDeg')+row('Сумма','spl','phase')+row('Вибрации, дБ','delta')+'</table>';
  get('text').textContent='Изменение общей АЧХ '+n18(pts[1].spl-pts[0].spl,3)+' дБ. Строка «Вибрации» показывает разность с жёстким корпусом для каждого варианта. Уровни в дБ SPL. * Включая утечки.'
 });
 const draw=()=>plot(list,mode.value,mode.value==='phase'?'°':mode.value==='delta'?'дБ':'дБ SPL',Math.min(1000,Math.max(200,Math.ceil(f0/100)*100)),null,limit);
 mode.onchange=draw;
 function stop(){
  ++pass;clearTimeout(deadline);worker?.terminate();worker=null;body.hidden=true;list=[]
 }
 d.addEventListener('close',()=>{stop();if(url)URL.revokeObjectURL(url)});
 function run(a,b,hz){
  stop();const n=pass,ticket=projectClock2.token();f0=hz;status.textContent='Подготовка расчёта швов и панелей…';status.className='i18note';
  deadline=setTimeout(()=>{
   if(!d.open||n!==pass||!projectClock2.current(ticket))return;
   try{
    if(!url)url=URL.createObjectURL(new Blob([$('flexCode13').textContent,'\nself.onmessage=(',solveAssembly18.toString(),');'],{type:'text/javascript'}));
    const jobs=[a,b].map(q=>workerJob2(q,projectLine(q)));
    status.textContent='Сборка · 1 из 2…';worker=new Worker(url);
    const fail=msg=>{stop();status.className='i18warn';status.textContent=msg};
    const running=worker;
    worker.onerror=e=>{if(worker===running&&n===pass&&d.open&&projectClock2.current(ticket))fail(e.message||'Не удалось запустить расчёт сборки.')};
    worker.onmessage=e=>{
     if(n!==pass||!d.open||worker!==running||!projectClock2.accept(ticket,e.data?.ticket))return;
     const t=e.data;if(t.error)return fail(t.error);
     list[t.j]={...t,name:t.j?'После':'До'};
     if(!t.j){status.textContent='Сборка · 2 из 2…';return}
     worker.terminate();worker=null;
     const warn=[...new Set(list.flatMap(s=>s.warnings))];limit=Math.min(...list.map(s=>s.limit||1000));
     if(a.shape29||b.shape29)warn.push('Колебания панелей оценены по габаритам прямоугольного короба, без наклона стенок.');
     if(b.fins18?.length&&b.vent&&b.slot)warn.push('Произвольные пластины влияют на импеданс порта. Их масса и крепление к полке в механике здесь не учтены.');
     get('limits').textContent='Предел общей оценки около '+n18(limit,0)+' Гц. За ним точность ниже. '+warn.join(' ');
     body.hidden=false;status.className=list.every(s=>s.free===s.expectedFree)?'i18note':'i18warn';
     const at=list.map(s=>s.rows.find(r=>r.f===hz));
     status.textContent='На '+n18(hz)+' Гц сумма изменилась на '+n18(at[1].spl-at[0].spl,3)+' дБ.'+(list.some(s=>s.free!==s.expectedFree)?' Проверьте незакреплённые детали.':'')+(hz>limit?' Частота выше границы модели.':'');
     draw()
    };
    worker.postMessage({ticket,jobs,hz})
   }catch(e){status.className='i18warn';status.textContent=e.message}
  },320)
 }
 return {run,stop}
}

;
try{const saved=bridge19.enabled?null:(localStorage.getItem(storage)||(Edition10.id==='Full'&&(localStorage.getItem('iris.boxlab.v28')||localStorage.getItem('iris.boxlab.v27')||localStorage.getItem('iris.boxlab.v26')||localStorage.getItem('iris.boxlab.v25')||localStorage.getItem('iris.boxlab.v24')||localStorage.getItem('iris.boxlab.v23')||localStorage.getItem('iris.boxlab.v22')||localStorage.getItem('iris.boxlab.v21')||localStorage.getItem('iris.boxlab.v20')||localStorage.getItem('iris.boxlab.v19')||localStorage.getItem('iris.boxlab.v18')||localStorage.getItem('ris.boxlab.v1'))));if(saved){const record31=JSON.parse(saved);p=validate(record31);if(mouthChanged31(record31,p))setTimeout(()=>notify(mouthNotice31()),100)}}catch{restoreFailed15=true}
let future22=[],lastProject22=null,historyBusy22=false,mark22=false,group22=null;
function push22(a,str){
 if(a.at(-1)!==str)a.push(str);
 while(a.length>80)a.shift()
}
function remember(){
 if(historyBusy22)return;
