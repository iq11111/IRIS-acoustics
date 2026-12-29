// SPDX-License-Identifier: AGPL-3.0-only
// Independent, flat, homogeneous, simply supported plates. No cabinet globals.
// SI throughout. Unknowns at each vertex: w and the two first derivatives
// of w with respect to dimensionless panel coordinates. See docs/PANELS.md.
const PlateDKT29=(()=>{
 'use strict';
 const abs=Math.abs,max=Math.max,min=Math.min,hypot=Math.hypot,sqrt=Math.sqrt,PI=Math.PI;
 const vec=n=>new Float64Array(n);
 const finite=Number.isFinite;
 function check(test,reason){if(!test)throw new RangeError(reason)}
 const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 const length=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
 const lerp=(a,b,s)=>[a[0]+s*(b[0]-a[0]),a[1]+s*(b[1]-a[1])];
 const signed=loop=>loop.reduce((v,a,i)=>v+cross(loop[0],a,loop[(i+1)%loop.length]),0)/2;
 function dist2(p,a,b){
   const dx=b[0]-a[0],dy=b[1]-a[1],x=p[0]-a[0],y=p[1]-a[1];
   const u=max(0,min(1,(x*dx+y*dy)/(dx*dx+dy*dy)));
   return (x-u*dx)**2+(y-u*dy)**2
 }
 function inside(p,poly){
   let hit=false;
   for(let i=0,j=poly.length-1;i<poly.length;j=i++){
     const a=poly[i],b=poly[j];
     if((p[1]<a[1])!==(p[1]<b[1])&&p[0]<a[0]+(p[1]-a[1])*(b[0]-a[0])/(b[1]-a[1]))hit=!hit
   }
   return hit
 }
 function clean(loop){
   check(Array.isArray(loop)&&loop.length<=4096,'outline');
   const run=[];
   for(const p of loop){
     check(Array.isArray(p)&&p.length===2&&p.every(finite),'outline');
     if(!run.length||length(run.at(-1),p)>1e-10)run.push(p)
   }
   if(run.length>1&&length(run[0],run.at(-1))<=1e-10)run.pop();
   return run.filter((p,i)=>{
     const a=run[(i+run.length-1)%run.length],b=run[(i+1)%run.length];
     return length(a,b)<1e-10||dist2(p,a,b)>1e-21
   })
 }
 function validate(loops){
   const segments=[];
   for(const [j,poly] of loops.entries()){
     check(poly.length>=3&&abs(signed(poly))>1e-10,'outline');
     if(j)check(inside(poly[0],loops[0]),'cutout');
     for(let k=1;k<j;k++)check(!inside(poly[0],loops[k])&&!inside(loops[k][0],poly),'cutout');
     for(let i=0;i<poly.length;i++){
       const a=poly[i],b=poly[(i+1)%poly.length];
       check(length(a,b)>1e-9,'outline');
       for(const [c,d] of segments){
         if(a===d||b===c)continue;
         if(min(a[0],b[0])>max(c[0],d[0])+1e-10||min(c[0],d[0])>max(a[0],b[0])+1e-10||
             min(a[1],b[1])>max(c[1],d[1])+1e-10||min(c[1],d[1])>max(a[1],b[1])+1e-10)continue;
         const intersects=cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;
         check(!intersects&&min(dist2(a,c,d),dist2(b,c,d),dist2(c,a,b),dist2(d,a,b))>1e-18,'cutout')
       }
       segments.push([a,b])
     }
   }
 }
 // Incremental empty-circumcircle triangulation. No unconstrained edge
 // crossing a boundary is accepted (see split-and-retry in mesh).
 function triangulate(points){
   const n=points.length,p=points.concat([[-32,-16],[33,-16],[.5,33]]);
   function triangle(i,j,k){
     const a=p[i],b=p[j],c=p[k],d=2*cross(a,b,c);
     if(abs(d)<1e-16)return null;
     const u=b[0]-a[0],v=b[1]-a[1],r=c[0]-a[0],s=c[1]-a[1];
     const B=u*u+v*v,C=r*r+s*s,x=(s*B-v*C)/d,y=(u*C-r*B)/d;
     return {x:x+a[0],y:y+a[1],r2:x*x+y*y,ids:d>0?[i,j,k]:[j,i,k]}
   }
   let tris=[triangle(n,n+1,n+2)];
   const faces=new Map();
   for(let i=0;i<n;i++){
     faces.clear();
     const [x,y]=p[i];
     let m=0;
     for(const t of tris){
       if((x-t.x)**2+(y-t.y)**2>t.r2*(1+2e-13)){tris[m++]=t;continue}
       const ids=t.ids;
       for(let j=0;j<3;j++){
         const a=ids[j],b=ids[(j+1)%3],key=min(a,b)*(n+3)+max(a,b);
         if(!faces.delete(key))faces.set(key,[a,b])
       }
     }
     tris.length=m;
     for(const [a,b] of faces.values()){
       const t=triangle(a,b,i);if(t)tris.push(t)
     }
   }
   return tris.filter(t=>t.ids.every(i=>i<n)).map(t=>t.ids)
 }
 // A straight support has w=0 and zero tangential slope. A sharp corner
 // satisfies both adjoining supports. Smooth knots retain normal rotation.
 function supported(loop,smooth,i){
   const a=loop[(i+loop.length-1)%loop.length],v=loop[i],b=loop[(i+1)%loop.length];
   const l=length(a,v),r=length(b,v);
   const ax=(v[0]-a[0])/l,ay=(v[1]-a[1])/l,bx=(b[0]-v[0])/r,by=(b[1]-v[1])/r;
   if(ax*bx+ay*by<(smooth ? .94 : 1-1e-11))return [0,0];
   const x=r*ax+l*bx,y=r*ay+l*by,s=hypot(x,y);
   return [-y/s,x/s]
 }
 function mesh(outer,holes,steps,smooth){
   const all=[outer,...holes];
   validate(all);
   const area=abs(signed(outer))-holes.reduce((a,h)=>a+abs(signed(h)),0);
   check(area>1e-9,'cutout');
   const w=max(...outer.map(p=>p[0])),h=max(...outer.map(p=>p[1]));
   // Resolution is expressed across the square root of the footprint area.
   // Keep elements approximately isotropic on long, narrow mitred plates.
   // At least five cells run across the short side. Limit the lengthwise
   // count rather than growing the band matrix without a bound.
   const transverse=max(5,Math.round(steps/3));
   const step=max(max(w,h)/min(210,steps*14),min(sqrt(w*h)/steps,min(w,h)/transverse));
   const nx=max(5,Math.round(w/step)),ny=max(5,Math.round(h/step));
   const p=[],bc=[],edges=[];
   const add=(v,normal)=>{bc.push(normal);return p.push(v)-1};
   let count=0;
   for(const loop of all){
     const ids=[];
     for(let i=0;i<loop.length;i++){
       const a=loop[i],b=loop[(i+1)%loop.length],n=max(1,Math.round(length(a,b)/step));
       for(let j=0;j<n;j++)ids.push(add(j?lerp(a,b,j/n):a,null))
     }
     count+=ids.length;
     check(count<=1800,'complexity');
     const path=ids.map(k=>p[k]);
     ids.forEach((k,i)=>{
       if(loop===outer)bc[k]=supported(path,smooth,i);
       edges.push([k,ids[(i+1)%ids.length],loop===outer])
     })
   }
   const material=v=>inside(v,outer)&&!holes.some(h=>inside(v,h));
   for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
     const v=[(i+.5)*w/nx,(j+.5)*h/ny];
     if(material(v)&&!edges.some(([a,b])=>dist2(v,p[a],p[b])<.20*min(w/nx,h/ny)**2))add(v,null)
   }
   for(let pass=0;pass<9;pass++){
     check(p.length<=2600,'complexity');
     const list=triangulate(p),n=p.length,seen=new Set();
     const edge=(i,j)=>min(i,j)*n+max(i,j);
     for(const [i,j,k] of list){seen.add(edge(i,j));seen.add(edge(j,k));seen.add(edge(i,k))}
     const size=edges.length;
     for(let k=0;k<size;k++){
       const [a,b,wall]=edges[k];if(seen.has(edge(a,b)))continue;
       const len=length(p[a],p[b]);check(len>1e-7,'edge');
       const m=add(lerp(p[a],p[b],.5),wall?[(p[a][1]-p[b][1])/len,(p[b][0]-p[a][0])/len]:null);
       edges[k]=[a,m,wall];edges.push([m,b,wall])
     }
     if(edges.length!==size)continue;
     const tris=list.filter(t=>material([0,1].map(k=>(p[t[0]][k]+p[t[1]][k]+p[t[2]][k])/3)));
     const used=new Map();let integral=0;
     for(const t of tris){
       const [a,b,c]=t.map(i=>p[i]),det=cross(a,b,c);check(det>1e-13,'edge');
       integral+=det/2;
       for(let i=0;i<3;i++){
         const k=edge(t[i],t[(i+1)%3]);used.set(k,(used.get(k)||0)+1)
       }
     }
     for(const [a,b] of edges){const k=edge(a,b);check(used.get(k)===1,'edge');used.delete(k)}
     check(Array.from(used.values()).every(x=>x===2)&&abs(area-integral)<area*1e-9,'mesh');
     return {p,bc,tris,area,step}
   }
   throw new RangeError('edge')
 }
 // Translation is in metres. g is the scaled gradient of the translation.
 // Cubic extension of edge Hermite values, exact for every quadratic w.
 function basis(points,L,F){
   for(let i=0;i<3;i++){F[3*i]=L[i];F[3*i+1]=F[3*i+2]=0}
   for(let i=0;i<3;i++){
     const j=(i+1)%3,x=points[j][0]-points[i][0],y=points[j][1]-points[i][1];
     const a=L[i],b=L[j],p=a*b*(1+a-b)/2,q=a*b*(1+b-a)/2;
     F[3*i]+=p-q;F[3*j]+=q-p;
     F[3*i+1]+=x*p;F[3*i+2]+=y*p;
     F[3*j+1]-=x*q;F[3*j+2]-=y*q
   }
   return F
 }
 function element(points,nu){
   const A=cross(...points)/2,K=vec(81),M=vec(81),F=vec(9);
   const dx=vec(3),dy=vec(3),B=vec(9),U=vec(9),V=vec(9),Z=vec(9);
   check(A>0,'orientation');
   for(let i=0;i<3;i++){
     const a=points[(i+1)%3],b=points[(i+2)%3];
     dx[i]=(a[1]-b[1])/(2*A);dy[i]=(b[0]-a[0])/(2*A)
   }
   // Quadratic rotations fixed by nodal slopes and midpoint constraints.
   // Tangential midpoint slope = cubic Hermite derivative, normal slope
   // = linear interpolation. Curvatures are linear over the triangle.
   for(let v=0;v<3;v++){
     U.fill(0);V.fill(0);Z.fill(0);
     const L=[.5,.5,.5];L[v]=0;
     for(let i=0;i<3;i++){
       U[3*i+1]+=dx[i];V[3*i+2]+=dy[i];
       Z[3*i+1]+=dy[i];Z[3*i+2]+=dx[i];
       const j=(i+1)%3,x=points[j][0]-points[i][0],y=points[j][1]-points[i][1];
       const k=3/(x*x+y*y),gx=k*(dx[i]*L[j]+dx[j]*L[i]),gy=k*(dy[i]*L[j]+dy[j]*L[i]);
       const add=(out,s)=>{
         out[3*i]-=2*s;out[3*j]+=2*s;
         out[3*i+1]-=x*s;out[3*j+1]-=x*s;out[3*i+2]-=y*s;out[3*j+2]-=y*s
       };
       add(U,gx*x);add(V,gy*y);add(Z,gy*x+gx*y)
     }
     for(let i=0;i<9;i++)for(let j=0;j<9;j++){
       K[9*i+j]+=A/3*((U[i]+nu*V[i])*U[j]+(V[i]+nu*U[i])*V[j]+(1-nu)*Z[i]*Z[j]/2)
     }
   }
   const gauss=[.06943184420297371,.33000947820757187,.6699905217924281,.9305681557970262];
   const weights=[.17392742256872693,.32607257743127307,.32607257743127307,.17392742256872693];
   // Consistent transverse mass and pressure. Degree six in a triangle.
   for(let a=0;a<4;a++)for(let b=0;b<4;b++){
     const x=gauss[a],y=(1-x)*gauss[b],dA=2*A*(1-x)*weights[a]*weights[b];
     basis(points,[1-x-y,x,y],B);
     for(let i=0;i<9;i++){
       const v=dA*B[i];F[i]+=v;
       for(let j=0;j<9;j++)M[i*9+j]+=v*B[j]
     }
   }
   return {K,M,F}
 }
 // Pick a low-bandwidth ordering for a symmetric band factorisation.
 function ordering({p,bc,tris}){
   const adj=p.map(()=>new Set()),indices=p.map((_,i)=>i);
   for(const t of tris)for(const v of t)for(const k of t)if(v!==k)adj[v].add(k);
   const size=bc.map(b=>!b?3:b[0]||b[1]?1:0);
   const degree=(a,b)=>adj[a].size-adj[b].size||a-b;
   const rcm=[],seen=new Set();
   for(const root of indices.slice().sort(degree)){
     if(seen.has(root))continue;
     const queue=[root];seen.add(root);
     for(let i=0;i<queue.length;i++){
       const j=queue[i];rcm.push(j);
       for(const k of Array.from(adj[j]).sort(degree))if(!seen.has(k)){seen.add(k);queue.push(k)}
     }
   }
   let best;
   function fit(order){
     const at=[];let N=0,B=1;
     for(const i of order){at[i]=N;N+=size[i]}
     for(const i of order)if(size[i])for(const j of adj[i])if(size[j])B=max(B,at[j]+size[j]-at[i]);
     if(!best||B<best.B)best={at,N,B}
   }
   fit(rcm.reverse());
   for(const axis of [0,1])fit(indices.sort((i,j)=>p[i][axis]-p[j][axis]||p[i][1-axis]-p[j][1-axis]));
   const {N,B,at}=best;
   check(N>0&&N*B<1100000&&N*B*B<105000000,'complexity');
   const links=bc.map((b,i)=>{
     const k=at[i];
     return !b?[[k,1],[k+1,1],[k+2,1]]:[null,b[0]?[k,b[0]]:null,b[1]?[k,b[1]]:null]
   });
   return {N,B,links}
 }
 function assemble(domain,nu){
   const {N,B,links}=ordering(domain);
   const K=vec(N*B),M=vec(N*B),F=vec(N);
   for(const ids of domain.tris){
     const e=element(ids.map(i=>domain.p[i]),nu),link=ids.flatMap(i=>links[i]);
     for(let i=0;i<9;i++)if(link[i]){
       const [u,a]=link[i];F[u]+=a*e.F[i];
       for(let j=0;j<9;j++)if(link[j]){
         const [v,b]=link[j];if(v<u)continue;
         const k=u*B+v-u;
         K[k]+=a*b*e.K[i*9+j];M[k]+=a*b*e.M[i*9+j]
       }
     }
   }
   return {...domain,N,B,links,K,M,F}
 }
 function apply({N,B},A,x){
   const y=vec(N);
   for(let i=0,k=0;i<N;i++,k+=B){
     const count=min(N-i,B);
     let v=A[k]*x[i];
     for(let a=1;a<count;a++){v+=A[k+a]*x[i+a];y[i+a]+=A[k+a]*x[i]}
     y[i]+=v
   }
   return y
 }
 const dot=(a,b)=>{let sum=0;for(let i=0;i<a.length;i++)sum+=a[i]*b[i];return sum};
 function fundamental(sys){
   const {K,M,N,B,F}=sys,R=K.slice();
   // Inverse iteration normally converges quickly. For a slender part
   // several modes can be almost coincident. Certify the first eigenvalue
   // from below using the inertia of K - lambda M, not from the change of
   // two consecutive Rayleigh quotients alone. K is positive definite,
   // M is positive semidefinite. No diagonal shifts or fictitious damping.
   function positive(lambda){
     for(let k=0;k<K.length;k++)R[k]=K[k]-lambda*M[k];
     // In-place band LDL^T, with L^T above the diagonal.
     for(let i=0,k=0;i<N;i++,k+=B){
       const pivot=R[k],end=min(N-i,B);
       if(!(pivot>0&&finite(pivot)))return false;
       for(let r=1;r<end;r++){
         const s=R[k+r]/pivot;if(s===0)continue;
         const a=k+r*(B-1);
         for(let j=r;j<end;j++)R[a+j]-=s*R[k+j];
         R[k+r]=s
       }
     }
     return true
   }
   function first(upper){
     // The Rayleigh quotient bounds lambda_1 from above for any trial
     // displacement, even with no pressure coupling to the first mode.
     let gap=2e-8,hi=upper,lo=hi*(1-gap);
     if(positive(lo))return hi;
     while(lo>0){
       hi=lo;gap=min(1,gap*8);lo=upper*(1-gap);
       if(positive(lo))break
     }
     for(let j=0;j<60;j++){
       if(hi-lo<=1e-9*hi)return (lo+hi)/2;
       const mid=(lo+hi)/2;
       if(positive(mid))lo=mid;
       else hi=mid
     }
     throw new RangeError('convergence')
   }
   check(positive(0),'rank');
   let f=F.slice(),val=Infinity;
   for(let pass=0;pass<32;pass++){
     for(let i=0,k=0;i<N;i++,k+=B)for(let j=1;j<min(B,N-i);j++)f[i+j]-=R[k+j]*f[i];
     for(let i=N-1;i>=0;i--){
       const k=i*B;
       let u=f[i]/R[k];
       for(let j=1;j<min(B,N-i);j++)u-=R[k+j]*f[i+j];
       f[i]=u
     }
     const m=apply(sys,M,f),n=dot(f,m),next=dot(f,apply(sys,K,f))/n;
     check(next>0&&finite(next),'rank');
     if(abs(next-val)<=next*1e-10)return first(next);
     val=next;f=m;
     for(let i=0;i<N;i++)f[i]/=sqrt(n)
   }
   return first(val)
 }
 // exp(+jwt), complex symmetric, NOT Hermitian. No modulus is taken before
 // superposition. Reject unresolved singularities and verify the residual.
 function harmonic(sys,lambda,eta,force=sys.F){
   const {K,M,N,B}=sys,R=vec(N*B),I=vec(N*B),u=force.slice(),v=vec(N);
   for(let k=0;k<R.length;k++){R[k]=K[k]-lambda*M[k];I[k]=eta*K[k]}
   for(let i=0,k=0;i<N;i++,k+=B){
     const x=R[k],y=I[k],d=x*x+y*y,end=min(N-i,B);
     check(d>0&&finite(d),'singular');
     const a=x/d,b=-y/d;
     for(let l=1;l<end;l++){
       const A=R[k+l],C=I[k+l];if(A===0&&C===0)continue;
       const s=A*a-C*b,t=A*b+C*a,r=k+l*(B-1);
       for(let j=l;j<end;j++){
         const h=R[k+j],g=I[k+j];
         R[r+j]-=s*h-t*g;I[r+j]-=s*g+t*h
       }
       u[i+l]-=s*u[i]-t*v[i];v[i+l]-=s*v[i]+t*u[i];
       R[k+l]=s;I[k+l]=t
     }
     R[k]=a;I[k]=b
   }
   for(let i=N-1;i>=0;i--){
     const k=i*B;
     let x=u[i]*R[k]-v[i]*I[k],y=u[i]*I[k]+v[i]*R[k];
     for(let j=1;j<min(B,N-i);j++){
       x-=R[k+j]*u[i+j]-I[k+j]*v[i+j];y-=R[k+j]*v[i+j]+I[k+j]*u[i+j]
     }
     u[i]=x;v[i]=y
   }
   const ku=apply(sys,K,u),kv=apply(sys,K,v),mu=apply(sys,M,u),mv=apply(sys,M,v);
   let error=0;
   for(let i=0;i<N;i++)error+=(ku[i]-eta*kv[i]-lambda*mu[i]-force[i])**2+(kv[i]+eta*ku[i]-lambda*mv[i])**2;
   const residual=sqrt(error/dot(force,force));
   check(residual<=1e-7,'residual');
   return {u,v,residual,integral:dot(mu,u)+dot(mv,v)}
 }
 // Evaluate in the actual triangle at a grid point. The mask is not a
 // boundary condition: the material ends at the meshed contour or cutout.
 function field(sys,u,v,toUm,samples){
   const {w,h,links,p,tris,L}=sys;
   const cols=samples+1,rows=cols,map=vec(cols*rows),mask=new Uint8Array(map.length);
   const s=w/samples,t=h/samples;
   let peak=0,x=0,y=0;
   const save=(a,b,V)=>{if(V>peak){peak=V;x=a*L*1000;y=b*L*1000}};
   const F=vec(9),U=vec(9),V=vec(9);
   for(let j=0;j<p.length;j++)if(links[j][0]){
     const k=links[j][0][0];save(...p[j],toUm*hypot(u[k],v[k]))
   }
   for(const ids of tris){
     const points=ids.map(i=>p[i]),[a,b,c]=points,det=cross(a,b,c);
     const lo=max(0,Math.ceil(min(a[0],b[0],c[0])/s-1e-8)),hi=min(samples,Math.floor(max(a[0],b[0],c[0])/s+1e-8));
     const top=max(0,Math.ceil(min(a[1],b[1],c[1])/t-1e-8)),bottom=min(samples,Math.floor(max(a[1],b[1],c[1])/t+1e-8));
     for(let r=0;r<9;r++){
       const item=links[ids[Math.floor(r/3)]][r%3];
       U[r]=item?u[item[0]]*item[1]:0;V[r]=item?v[item[0]]*item[1]:0
     }
     for(let j=top;j<=bottom;j++)for(let i=lo;i<=hi;i++){
       const k=j*cols+i;if(mask[k])continue;
       const q=[s*i,t*j],l=cross(b,c,q)/det,m=cross(c,a,q)/det,n=1-l-m;
       if(min(l,m,n)<-1e-9)continue;
       basis(points,[l,m,n],F);
       const z=toUm*hypot(dot(U,F),dot(V,F));
       mask[k]=1;map[k]=z;save(q[0],q[1],z)
     }
   }
   check(peak>0&&finite(peak)&&mask.includes(1),'map');
   return {map,mask,cols,rows,peak,x,y}
 }
 function prepare({outer_m,holes_m=[],nu,smooth=false,divisions=14}){
   check(nu>-.99&&nu<.5&&finite(nu),'material');
   check(Number.isInteger(divisions)&&divisions>=5&&divisions<=40,'resolution');
   check(Array.isArray(outer_m)&&outer_m.length>=3&&outer_m.length<=4096&&Array.isArray(holes_m)&&holes_m.length<=24,'outline');
   for(const loop of [outer_m,...holes_m])check(Array.isArray(loop)&&loop.length>=3&&loop.length<=4096&&
     loop.every(p=>Array.isArray(p)&&p.length===2&&p.every(finite)),'outline');
   const x=outer_m.map(v=>v[0]),y=outer_m.map(v=>v[1]),x0=min(...x),y0=min(...y);
   const L=max(max(...x)-x0,max(...y)-y0);
   check(finite(L)&&L>0,'outline');
   const normalized=loop=>clean(loop.map(([a,b])=>[(a-x0)/L,(b-y0)/L]));
   const outer=normalized(outer_m),holes=holes_m.map(normalized);
   const sys=assemble(mesh(outer,holes,divisions,smooth),nu);
   return {...sys,L,nu,w:(max(...x)-x0)/L,h:(max(...y)-y0)/L,eigen:fundamental(sys)}
 }
 function response(sys,{thickness_m:t,density_kg_m3:rho,elastic_Pa:E,loss,frequency_Hz:f,samples=80}){
   check([t,rho,E,loss,f].every(finite)&&t>0&&rho>0&&E>0&&loss>=0&&f>=0,'material');
   check(Number.isInteger(samples)&&samples>=12&&samples<=320,'resolution');
   const {nu,L,area,eigen}=sys,D=E*t**3/(12*(1-nu*nu)),scale=L**4/D;
   const hz=sqrt(eigen/(scale*rho*t))/(2*PI);
   const sol=harmonic(sys,(2*PI*f)**2*scale*rho*t,loss);
   const avg=1e6*scale*sqrt(sol.integral/area),surface=area*L*L;
   check(finite(avg+hz+surface),'result');
   return {...field(sys,sol.u,sol.v,1e6*scale,samples),avg,hz,surface,mass:surface*t*rho,
     method:'DKT',triangles:sys.tris.length,dofs:sys.N,residual:sol.residual}
 }
 return {prepare,response,element}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PlateDKT29;
