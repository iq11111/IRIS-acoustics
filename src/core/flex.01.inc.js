const Flex13=(()=>{
'use strict';
const pi=Math.PI,tau=2*pi,sq=Math.sqrt,arr=n=>new Float64Array(n);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const shift=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const sub=(a,b)=>shift(a,b,-1);
const point=(p,x,y)=>shift(shift(p.o,p.u,x),p.v,y);
const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
const rules=new Map();
function rule(n){
 if(rules.has(n))return rules.get(n);
 const q=[];
 for(let i=0;i<n;i++){
  let z=Math.cos(pi*(i+.75)/(n+.5)),d;
  for(let j=0;j<20;j++){
   let x=1,y=z;
   for(let k=2;k<=n;k++){let next=((2*k-1)*z*y-(k-1)*x)/k;x=y;y=next}
   d=n*(z*y-x)/(z*z-1);
   const v=y/d;z-=v;if(Math.abs(v)<1e-15)break;
  }
  q.push([(1-z)/2,1/((1-z*z)*d*d)]);
 }
 rules.set(n,q);return q;
}
function leg(z,size,n){
 const a=[1,z],b=[0,1],c=[0,0],u=2/size;
 for(let i=2;i<n;i++){
  const p=(2*i-1)/i,q=(i-1)/i;
  a[i]=p*z*a[i-1]-q*a[i-2];
  b[i]=p*(a[i-1]+z*b[i-1])-q*b[i-2];
  c[i]=p*(2*b[i-1]+z*c[i-1])-q*c[i-2];
 }
 return [a,b.map(v=>v*u),c.map(v=>v*u*u)];
}
function basis(b,x,y){
 const p=b.plate,[a,dx,xx]=leg(2*x/p.w-1,p.w,b.nx),[c,dy,yy]=leg(2*y/p.h-1,p.h,b.ny);
 const w=arr(b.n),u=arr(b.n),v=arr(b.n),ex=arr(b.n),ey=arr(b.n),sh=arr(b.n);
 for(let i=0;i<b.n;i++){
  const [k,l]=b.idx[i];w[i]=a[k]*c[l];u[i]=dx[k]*c[l];v[i]=a[k]*dy[l];
  ex[i]=xx[k]*c[l];ey[i]=a[k]*yy[l];sh[i]=2*dx[k]*dy[l];
 }
 return {w,u,v,ex,ey,sh}
}
function tensor(nx,ny){
 const a=[];for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)a.push([i,j]);return a;
}
function space(p,quality,first){
 const order=[5,6,7][quality],short=p.kind==='rib'?4:Math.min(order,5);
 const nx=p.w*3<p.h?short:order,ny=p.h*3<p.w?short:order;
 const idx=tensor(nx,ny),n=idx.length;
 const inplane=tensor(Math.max(2,nx-2),Math.max(2,ny-2)).map(([i,j])=>i*ny+j);
 return {plate:p,first,idx,n,nx,ny,inplane,d:n+2*inplane.length};
}
// Positive area quadrature on the visible solid, splitting the integration
// strips at each hole. Circular caps use a sine substitution near tangency.
function integrate(b,fn,limits){
 const {w,h,holes=[]}=b.plate,x0=limits?.[0]??0,x1=limits?.[1]??w,yA=limits?.[2]??0,yB=limits?.[3]??h,breaks=[x0,x1];
 for(const r of holes){
  const h=r.r||r.w/2;
  for(const x of r.outline?Frame29.knots(r.outline,r.angle):[-h,h])breaks.push(clamp(r.x+x,x0,x1))
 }
 breaks.sort((a,b)=>a-b);
 for(let z=1;z<breaks.length;z++){
  const lo=breaks[z-1],hi=breaks[z];if(!(hi>lo))continue;
  const arcs=holes.filter(r=>r.r&&Math.abs((hi+lo)/2-r.x)<r.r);
  // A driver and a port can be disjoint in 2D but tangent to opposite
  // ends of the same x strip. Map BOTH ends quadratically in this case
  // so neither sqrt cap degrades the pressure, inertia or stiffness.
  const multiple=arcs.length>1||!!arcs[0]?.outline;
  const circ=multiple?{x:(lo+hi)/2,r:(hi-lo)/2}:arcs[0];
  const a=multiple?-pi/2:circ?Math.asin(clamp((lo-circ.x)/circ.r,-1,1)):lo;
  const e=multiple?pi/2:circ?Math.asin(clamp((hi-circ.x)/circ.r,-1,1)):hi;
  for(const [t,xx] of rule(multiple?4*Math.max(b.nx,b.ny)+4:circ?b.nx*2+4:b.nx)){
   const v=a+(e-a)*t,x=circ?circ.x+circ.r*Math.sin(v):v;
   const wx=xx*(e-a)*(circ?circ.r*Math.cos(v):1);
   const intervals=[];
   for(const r of holes){
    if(Math.abs(x-r.x)>=(r.r||r.w/2))continue;
    if(r.outline){
      const cut=Frame29.slice(r.outline,r.angle,x-r.x);
      if(cut)intervals.push(cut.map(v=>clamp(r.y+v,yA,yB)));continue
    }
    const r0=r.r?sq(Math.max(0,r.r*r.r-(x-r.x)**2))*((r.ry??r.r)/r.r):r.h/2;
    intervals.push([clamp(r.y-r0,yA,yB),clamp(r.y+r0,yA,yB)]);
   }
   intervals.push([yB,yB]);intervals.sort((a,b)=>a[0]-b[0]);
   let y0=yA;
   for(const [y1,end] of intervals){
    if(y1>y0)for(const [ty,wy] of rule(b.ny))fn(x,y0+(y1-y0)*ty,wx*wy*(y1-y0));
    y0=Math.max(y0,end);
   }
  }
 }
}
function bulk(b,K,M,N,E,nu,rho){
 const {first,n,inplane,plate}=b,r=inplane.length,t=plate.t;
 const C=E*t/(1-nu*nu),I=t*t/12,D=C*I,G=(1-nu)/2;
 b.area=0;
 integrate(b,(x,y,a)=>{
  b.area+=a;
  const {w,u,v,ex,ey,sh}=basis(b,x,y);
  const mass=rho*t*a;
  for(let i=0;i<n;i++){
   let off=(first+i)*N+first;
   const kx=a*D*(ex[i]+nu*ey[i]),ky=a*D*(ey[i]+nu*ex[i]),kxy=a*D*G*sh[i];
   for(let j=0;j<=i;j++,off++){
    K[off]+=kx*ex[j]+ky*ey[j]+kxy*sh[j];
    M[off]+=mass*(w[i]*w[j]+I*(u[i]*u[j]+v[i]*v[j]));
   }
  }
  for(let i=0;i<r;i++){
   let s=(first+n+i)*N+first+n,k=inplane[i];
   for(let j=0;j<r;j++,s++){
    const l=inplane[j],xx=u[k]*u[l],yy=v[k]*v[l];
    K[s+r*N]+=C*a*(nu*v[k]*u[l]+G*u[k]*v[l]);
    if(i>=j){
     K[s]+=C*a*(xx+G*yy);K[s+r*N+r]+=C*a*(yy+G*xx);
     M[s]+=mass*w[k]*w[l];M[s+r*N+r]+=mass*w[k]*w[l];
    }
   }
  }
 });
}
function surface(b,X,sign){
 const p=b.plate,r=sub(X,p.o),z=dot(r,p.n),{u,v,w}=basis(b,dot(r,p.u),dot(r,p.v));
 const out=[];
 for(let j=0;j<b.n;j++)out.push([b.first+j,...[0,1,2].map(k=>sign*(p.n[k]*w[j]-z*(p.u[k]*u[j]+p.v[k]*v[j])))]);
 let j=b.first+b.n;
 for(const axis of [p.u,p.v])for(const i of b.inplane)out.push([j++,axis[0]*sign*w[i],axis[1]*sign*w[i],axis[2]*sign*w[i]]);
 return out;
}
function matrix(mesh,p,opt){
 const blocks=[];let N=0,quality=opt.quality;
 const driver=mass14(p,opt,0),spring=opt.mountK>0;
 // One relative axial coordinate for the stationary assembly. Its absolute
 // displacement is the mean rim displacement plus this spring extension.
 const extra=spring?1:0;
 do{
  blocks.length=0;N=0;
  for(const a of mesh.plates){const b=space(a,quality,N);N+=b.d;blocks.push(b)}
  if(N+extra<=1000||quality===0)break;
  quality--;
 }while(true);
 const mount=spring?N++:-1;
 if(N>1750)throw RangeError('Слишком много деталей для локального расчёта. Уменьшите число рёбер или перегородок.');
 const K=arr(N*N),M=arr(N*N),J=arr(N*N);
 const E=1e9*p.elastic,rho=p.density,nu=p.nu;
 let mass=0,bondArea=0;
 for(const b of blocks){
  bulk(b,K,M,N,E,nu,rho);mass+=b.area*b.plate.t*rho;
  if(!(b.area>1e-9))throw RangeError('Нет материала после вырезов · '+b.plate.label)
 }
 // Approximate driver's stationary mass and the applied axial reaction
 // on the annulus, separate from the moving mass already in the T/S model.
 const stock=mass;
 const target=DW29.on(p)?p.driverWall29:'front';
 const ring=arr(N),face=blocks.find(b=>b.plate.face===target&&(!p.contour29&&!DW29.on(p)||b.plate.holes?.some(h=>h.role==='driver')));
 const advanced=driver.stationary>0&&(opt.totalKg>0||opt.cgMm!==0||spring||opt.mmdG>0);
 const X=advanced?arr(N):null,Y=advanced?arr(N):null;
 if(face){
  const radius=(p.cut>0?p.cut+p.diam:1.9*p.diam)/4000;
  // The screw locations are real when provided. With adhesive or an
  // unspecified pattern, average the reaction over the mounting land.
  const c=p.contour29;
  const points=c?Frame29.bolts(c.bolts.count?c:{...c,bolts:{mode:'mid',count:40,start:0}},true):null;
  const hole=face.plate.holes.find(h=>h.role==='driver');
  const m=points?points.length:40;let hits=0;
  for(let i=0;i<m;i++){
   const angle=tau*i/m,x=points?hole.x+points[i][0]/1000:(hole?.x??p.x/1000)+radius*Math.cos(angle),
     y=points?hole.y+points[i][1]/1000:(hole?.y??p.y/1000)+radius*Math.sin(angle);
   if(x<0||x>face.plate.w||y<0||y>face.plate.h)continue;
   const {w,u,v}=basis(face,x,y);
   for(let j=0;j<face.n;j++)ring[face.first+j]+=w[j];
   if(advanced){
    // Project the point mass onto the average translation and tilt at
    // the mounting circle. Local z is outward, cgMm is positive inward.
    const depth=opt.cgMm*.001;
    for(let j=0;j<face.n;j++){
     X[face.first+j]+=depth*u[j];Y[face.first+j]+=depth*v[j];
    }
    let k=face.first+face.n;
    for(const j of face.inplane)X[k++]+=w[j];
    for(const j of face.inplane)Y[k++]+=w[j];
   }
   hits++;
  }
  if(hits){
   for(let j=0;j<N;j++){
    ring[j]/=hits;
    if(advanced){X[j]/=hits;Y[j]/=hits}
   }
   const size=advanced?face.d:face.n;
   for(let i=0;i<size;i++)for(let j=0;j<=i;j++){
    const a=face.first+i,b=face.first+j;
    M[a*N+b]+=driver.stationary*ring[a]*ring[b];
    if(advanced)M[a*N+b]+=driver.stationary*(X[a]*X[b]+Y[a]*Y[b]);
   }
   if(spring){
    ring[mount]=1;
    for(let j=0;j<N;j++)M[mount*N+j]+=driver.stationary*ring[j];
    K[mount*N+mount]=opt.mountK*1000;
   }
   mass+=driver.stationary;
  }else if(driver.stationary>0)throw RangeError('Окружность крепления выходит за контур стенки установки.');
 }

 // Four equal normal point springs at 10% inset from the bottom panel
 // edges, referred to a fixed base. Width and depth are already in m.
 const feet29=[],k29=opt.footK*1000;
 if(k29>0){
  const b=blocks.find(b=>b.plate.face==='bottom');
  if(!b)throw Error('Для опор нужно дно корпуса.');
  const plate=b.plate;
  for(const z of [.1,.9])for(const x of [.1,.9]){
   const X=x*plate.w,Z=z*plate.h;
   if(plate.holes?.some(r=>r.outline?Frame29.within(r,X,Z):r.r?((X-r.x)/r.r)**2+((Z-r.y)/(r.ry??r.r))**2<=1:Math.abs(X-r.x)<=r.w/2&&Math.abs(Z-r.y)<=r.h/2))
    throw Error('Точка опоры попала в вырез днища. Перенесите отверстие или обнулите жёсткость опор.');
   const v=basis(b,X,Z).w;
   feet29.push({i:b.first,v});
   for(let i=0;i<b.n;i++)for(let j=0;j<=i;j++)K[(b.first+i)*N+b.first+j]+=k29*v[i]*v[j]
  }
 }
 // Finite strip, two independent tangential tractions plus through-thickness
 // traction; the variation across its width transmits a moment. Elastic
 // modulus here is the effective normal modulus measured for the seam.
 const Eg=opt.glueE*1e6,Gg=opt.glueG*1e6;
 for(const seam of mesh.seams){
  const a=blocks[seam.a],b=blocks[seam.b],L=sub(seam.q,seam.p),length=Math.hypot(...L);
  const area=length*seam.width*opt.cover/100;if(!(area>0))continue;
  bondArea+=area;
  // Series compliance of the adhesive and the local substrate from each
  // mid-plane to the bond. This represents deformation through the thickness
  // which a Kirchhoff displacement field otherwise suppresses.
  const beds=.5*(a.plate.t+b.plate.t),G=E/(2*(1+nu));
  const kn=1/(opt.glueT/1000/Eg+beds/E),ks=1/(opt.glueT/1000/Gg+beds/G);
  const nx=Math.max(a.nx,a.ny,b.nx,b.ny);
  const {normal:n}=seam;
  const glueShareN=kn*opt.glueT/1000/Eg,glueShareS=ks*opt.glueT/1000/Gg;
  // Oblique trace of a tensor polynomial can reach degree 2(n-1).
  for(const [x,wx] of rule(2*nx-1))for(const [y,wy] of rule(nx)){
   const X=shift(shift(seam.p,L,x),seam.across,(y-.5)*seam.width);
   const cols=surface(a,X,1).concat(surface(b,X,-1));
   const wt=area*wx*wy,ds=wt*ks,dn=wt*(kn-ks);
   for(let i=0;i<cols.length;i++){
    const [ix,l,m,o]=cols[i],t=dn*(l*n[0]+m*n[1]+o*n[2]);
    const g0=ds*l+t*n[0],g1=ds*m+t*n[1],g2=ds*o+t*n[2],off=ix*N;
    const ts=(l*n[0]+m*n[1]+o*n[2])*wt*(kn*glueShareN-ks*glueShareS);
    const j0=ds*glueShareS*l+ts*n[0],j1=ds*glueShareS*m+ts*n[1],j2=ds*glueShareS*o+ts*n[2];
    for(let j=0;j<cols.length;j++){
     const c=cols[j];if(c[0]>ix)continue;
     K[off+c[0]]+=g0*c[1]+g1*c[2]+g2*c[3];
     J[off+c[0]]+=j0*c[1]+j1*c[2]+j2*c[3];
    }
   }
  }
 }
 for(let i=0;i<N;i++)for(let j=0;j<=i;j++){
  const x=i*N+j,y=j*N+i;K[y]=K[x];M[y]=M[x];J[y]=J[x];
 }
 return {feet29,k29,blocks,N,K,M,J,mass,bondArea,quality,ring,mount,
  mass14:{...driver,stock,system:stock+driver.total}};
}
const driverDefaults={driverMass:0,totalKg:0,mmdG:0,cgMm:0,mountK:0};
const defaults={footK:0,footEta:.05,glueE:1150,glueG:400,glueT:.20,cover:100,glueEta:.08,...driverDefaults,quality:1};
const ranges={footK:[0,1e5],footEta:[0,1],glueE:[.1,20000],glueG:[.05,10000],glueT:[.02,5],cover:[1,100],glueEta:[0,1.5],
 driverMass:[0,100],totalKg:[0,150],mmdG:[0,50000],cgMm:[-1000,1000],mountK:[0,1e7],quality:[0,2]};
function resetDriver14(data){return data==null?null:{...data,...driverDefaults}}
function settings(data){
 const r={...defaults};
 if(data!=null)for(const k of Object.keys(ranges)){
  if(data[k]===undefined)continue;
  const [a,b]=ranges[k];if(!Number.isFinite(data[k])||data[k]<a||data[k]>b||(k==='quality'&&!Number.isInteger(data[k])))throw RangeError('Проверьте параметры склейки и массу.');
  r[k]=data[k]
 }
 if(r.driverMass&&r.totalKg)throw RangeError('Укажите полную массу или массу рамы.');
 if((r.mountK||r.cgMm)&&!r.driverMass&&!r.totalKg)throw RangeError('Для ЦТ и крепления нужна масса головки или рамы.');
 return r;
}
// p is the same working driver passed to simulate(): an isobaric pair
// already has half Vas. Weights include both physical assemblies but never
// the moving air. Mms includes the voice coil. Use the same two-sided,
// low-ka, baffled piston air mass as line.js unless measured Mmd is supplied.
// https://docs.klippel.de/db-lab/latest/transducer-parameter-identification/lpm/lpm.html
function mass14(p,options=p.flex13,stock){
 const o=settings(options),count=p.isobaric==='parallel'||p.isobaric==='series'?2:1;
 const c=p.speed||343,rho=p.tsData?.bulk?p.tsData.bulk/(c*c):1.204,S=(p.sd||0)*1e-4;
 const mms=p.vas>0&&p.fs>0?rho*c*c*S*S/(p.vas*.001*(tau*p.fs)**2):0;
 const airEstimate=count*16*rho*(S/pi)**1.5/3;
 const moving=o.mmdG?count*o.mmdG*.001:Math.max(0,mms-airEstimate);
 if(o.mmdG&&mms>0&&moving>mms+1e-10)throw RangeError('Mmd без воздуха не может быть больше Mms. Проверьте массы и единицы.');
 if(o.totalKg&&!(moving>0))throw RangeError('Невозможно оценить подвижную массу. Введите Mmd по паспорту.');
 const stationary=o.totalKg?o.totalKg*count-moving:o.driverMass;
 if(o.totalKg&&stationary<.0001)throw RangeError('Полная масса должна превышать массу подвижных деталей Mmd.');
 const known=stationary>0&&moving>0,total=stationary+(stationary?moving:0);
 if(stock===undefined){
  const mesh=(typeof Mesh13!=='undefined'?Mesh13:require('./mesh13.js')).build(p);
  stock=0;
  for(const plate of mesh.plates){
   let area=0;
   integrate({plate,nx:7,ny:7},(x,y,a)=>{area+=a});
   stock+=area*plate.t*(p.density||720);
  }
 }
 return {stock,stationary,moving,mms,air:Math.max(0,mms-moving),count,known,total,system:stock+total,
  estimated:!o.mmdG,cgMm:o.cgMm,mountK:o.mountK};
}
function modes(A,eta,opt){
 const Eigensolver=typeof Eigen13!=='undefined'?Eigen13:require('./eigen13.js');
 const {N,M,K,J,blocks}=A;
 const {values,vectors}=Eigensolver.solve(K,M,8500);
 const shapes=[];let free=0;
 for(let j=0;j<values.length;j++){
  const ev=values[j],v=vectors[j];
  if(ev< -((tau*.25)**2))throw RangeError('Неустойчивая сборка. Проверьте панели и толщины.');
  if(ev<(tau*.25)**2){free++;continue}
  let adhesive=0,frame=0;
  for(let k=0;k<N;k++){
   let t=0;for(let i=0;i<N;i++)t+=J[k*N+i]*v[i];
   adhesive+=t*v[k];frame+=v[k]*A.ring[k];
  }
  const share=clamp(adhesive/ev,0,1);
  let loss=(1-share)*eta+share*opt.glueEta;
  let contacts=null;
  if(A.feet29.length){
   // Eigenvectors are mass-normalized. Spring energy is already in K,
   // so remove its share from the panel-loss term before assigning eta.
   contacts=A.feet29.map(({i,v:b})=>{
    let u=0;for(let j=0;j<b.length;j++)u+=v[i+j]*b[j];return u
   });
   const ratio=clamp(A.k29*contacts.reduce((n,x)=>n+x*x,0)/ev,0,1-share);
   loss+=ratio*(opt.footEta-eta)
  }
  shapes.push({v,ev,f:sq(ev)/tau,loss,share,frame,contacts});
 }
 if(A.feet29.length){
   if(free!==3)throw RangeError('Для четырёх вертикальных опор ожидаются три свободных движения. Проверьте стыки и жёсткость опор. Моды ниже 0,25 Гц неразличимы.');
 }else if(free<6)throw RangeError('Не удалось отделить шесть общих движений корпуса. Проверьте стыки.');
 if(!shapes.length)throw RangeError('Нет упругих форм ниже 8500 Гц. Эта конструкция слишком мала для выбранного диапазона.');
 return {shapes,free};
}
function project(b,w,v){
 let s=0;for(let j=0;j<b.n;j++)s+=v[b.first+j]*w[j];return s
}
// A blocked port is a blind exterior recess. In the lumped source its
// air and walls are excluded from the chamber. Integrate the wetted
// portions separately; the outward-radiating stock does not change.
// Rims and bevels follow the same nominal stock envelope as net volume.
function blockedPressure(b,q,port,rect,fn){
 const a=b.plate,{face,role}=a,{w,h,d,t,pl,sh}=q;
 if(a.kind==='rib')return;
 const T=t*.001;
 if(q.slot&&q.floor){
  // The straight duct removes a horizontal slab. A blind elbow removes
  // a vertical slab as well, leaving an exactly rectangular cavity.
  const H=(h-3*t-sh)*.001,D=(d-2*t-(port.bend?sh+t:0))*.001;
  if(face==='bottom'||(face==='back'&&port.bend))return;
  if(face==='front'||face==='back')return integrate(b,fn,[T,a.w-T,T,T+H]);
  if(face==='left'||face==='right')return integrate(b,fn,[0,D,0,H]);
  if(face==='top')return integrate(b,fn,[T,a.w-T,0,D]);
  if(role==='shelf')return integrate(b,fn,[0,a.w,0,D]);
  if(role==='riser')return integrate(b,fn);
  return;
 }
 const x=(port.px+(port.wall22?(port.wall22==='left'?t/2:-t/2):0))*.001,y=port.py*.001,W=port.u*.001,H=port.v*.001;
 const x0=x-W/2,x1=x+W/2,y0=y-H/2,y1=y+H/2;
 const left=x0<=T+1e-11,right=x1>=(w-t)*.001-1e-11;
 const top=y0<=T+1e-11,bottom=y1>=(h-t)*.001-1e-11;
 // If all four sides are flush, even a nonzero back gap can have
 // zero escape perimeter. That gap is then part of the working chamber.
 const reachesBack=port.gap13.clearance===0;
 let mask;
 if(face==='front'||(face==='back'&&reachesBack)){
  mask=q.slot?{x,y,w:W,h:H}:{x,y,r:W/2,ry:H/2};
 }else if(q.slot){
  if((role==='shelf'&&top)||(role==='ductBottom'&&bottom)||
     (role==='ductLeft'&&left)||(role==='ductRight'&&right))return;
  const L=(pl-t)*.001;
  if((face==='left'&&left)||(face==='right'&&right))
   mask={x:L/2,y:y-T,w:L,h:H};
  if((face==='top'&&top)||(face==='bottom'&&bottom))
   mask={x,y:L/2,w:W,h:L};
 }
 if(!mask)return integrate(b,fn,rect);
 // Replace the clear opening by the footprint including the stock.
 // This temporary integration region changes neither panel mass nor area.
 const holes=a.holes.filter(r=>r.role!=='port').concat(mask);
 integrate({...b,plate:{...a,holes}},fn,rect);
}
function loads(A,shapes,q,g){
 const size=shapes.length,pressure=arr(size),groups=new Map(),rad=[];
 const {w,h,d,t,pl,sh,dist=1}=q,angle=(q.angle||0)*pi/180;
 const mic=[w/2000+dist*Math.sin(angle),h/2000,-dist*Math.cos(angle)-(q.horn?q.len/100:0)];
 const port=q.vent&&!q.fold&&!q.horn?
  (typeof portGeometry==='function'?portGeometry:require('./physics.js').portGeometry)(q):null;
 const blocked=!!port?.gap13?.blocked,duct=port&&q.slot,bend=!!port?.bend;
 const segment=q.fold?(typeof lineIndex13==='function'?lineIndex13:require('./line.js').lineIndex13):null;
 const frame=bend?Elbow29.frame(q):null;
 const depth29=frame?frame.D:d,top=(frame?frame.H:h)-t-sh,edge=depth29-t-sh,exit=top-t-(pl-depth29);
 function innerWeight(b,X){
  const world=X.map(v=>v*1000),[x,y,z]=frame?frame.uvn(world):world,r=b.plate.role;
  // Open duct: plane-flow pressure ramp from outlet (0) to inlet (1).
  if(r==='fin'||r==='return'||r==='brace')return 0;
  if(!duct)return 1;
  let depth=frame?z:Dock26.active(q)?q.portWall26==='back'?d-z:q.portWall26==='right'?w-x:x:z;
  if(bend&&r==='riser')depth=depth29+top-t-y;
  if(r!=='face')return 1-clamp(depth/pl,0,1);
  if(port.wall22&&z<=pl&&(port.wall22==='left'?x<=t+q.sw:x>=w-t-q.sw))return clamp(z/pl,0,1);
  if(!q.floor)return 1;
  if(z>edge&&bend&&y>=exit){
   depth=depth29-t-sh/2+Math.max(0,top+sh/2-y);
   return clamp(depth/pl,0,1)
  }
  if(y>=top&&z<=(bend?depth29-t:pl))return clamp(z/pl,0,1);
  return 1
 }
 for(const b of A.blocks){
  const p=b.plate,outer=p.kind==='outer';
  const [cutU,cutV]=(p.mapOffset||[0,0]).map(x=>Math.max(0,x));
  const rect=outer?[cutU,p.w-cutU,cutV,p.h-cutV]:null;
  if(blocked){
   blockedPressure(b,q,port,rect,(x,y,area)=>{
    const F=basis(b,x,y).w;
    for(let j=0;j<size;j++)pressure[j]+=area*project(b,F,shapes[j].v);
   });
   if(!outer)continue;
  }
  integrate(b,(x,y,area)=>{
   const X=point(p,x,y),normal=p.n;
   const ex=shift(X,normal,p.t/2),inside=shift(X,normal,-p.t/2);
   const F=basis(b,x,y).w,weights=arr(size);
   for(let j=0;j<size;j++)weights[j]=area*project(b,F,shapes[j].v);
   if(outer){
    const R=Math.max(.001,Math.hypot(...sub(mic,ex)));
    rad.push({weights,R,delay:tau*(R-dist)/q.speed});
    if(blocked)return;
   }
   if(q.fold){
    function add(P,sign){
     const idx=segment(q,g,clamp(P[0]*1000,t,w-t),clamp(P[2]*1000,t,d-t));
     if(idx<0)return;
     if(!groups.has(idx))groups.set(idx,arr(size));
     const s=groups.get(idx);
     for(let j=0;j<size;j++)s[j]+=sign*weights[j];
    }
    add(inside,1);if(!outer)add(ex,-1);
   }
   const rate=q.fold?(outer?1:0):innerWeight(b,inside);
   for(let j=0;j<size;j++)pressure[j]+=rate*weights[j];
  },rect);
 }
 // Integrate all exposed outer patches with a free-space monopole kernel.
 // Keep the relative delay to the reference radiator, including rear faces.
 const S=q.sd/10000,remaining=q.contour29?Frame29.area(q.contour29.cut)/1e6-S:q.cut?pi*(q.cut/2000)**2-S:0;
 const support=arr(size);
 for(let j=0;j<size;j++){
  support[j]=shapes[j].frame*remaining;
  pressure[j]+=support[j];
 }
 const source=DW29.on(q)?DW29.point(q).map(v=>v/1000):[q.x/1000,q.y/1000,0];
 const range=Math.max(.001,Math.hypot(...sub(mic,source)));
 return {pressure,S,support,range,blocked,delay:tau*(range-dist)/q.speed,channels:[...groups],rad,rho:q.tsData?.bulk?q.tsData.bulk/q.speed**2:1.204};
}
const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],add=([a,b],[c,d])=>[a+c,b+d];
function div([a,b],[c,d]){
 const t=c*c+d*d;if(!(t>1e-45))throw RangeError('Вырожденная система на резонансе. Проверьте потери.');
 return [(a*c+b*d)/t,(b*c-a*d)/t]
}
const db=z=>20*Math.log10(Math.max(1e-16,Math.hypot(...z))/2e-5);
function response(model,f,s,withState=false){
 const {shapes,load:{pressure,channels,rad,rho,S,support,range,delay}}=model,n=shapes.length;
 const w=f*tau,Qr=arr(n),Qi=arr(n),Tr=arr(n),Ti=arr(n);
 const Hr=arr(n),Hi=arr(n),base=s.frame13;
 const gamma=base?.gamma||[1,0];
 let ar=0,ai=0,br=0,bi=0,cr=0,ci=0;
 let fr=0,fi=0,gr=0,gi=0,hr=0,hi=0;
 // Eliminate the two feedback ports: box volume velocity and frame
 // speed, using a 2x2 Schur complement. The line uses a distributed
 // forcing profile and a single equivalent feedback tap at the driver.
 for(let j=0;j<n;j++){
  const m=shapes[j],d=[m.ev-w*w,m.ev*m.loss],F=m.frame;
  let a=F*s.force[0],b=F*s.force[1],c=F*s.dforce[0],e=F*s.dforce[1];
  if(s.seg){
   a+=support[j]*s.pc[0];b+=support[j]*s.pc[1];c+=support[j]*s.zin[0];e+=support[j]*s.zin[1];
   for(const [index,weights] of channels){
    const z=s.seg[index],y=s.zseg[index];if(!z||!y)continue;
    const g=weights[j];a+=g*z[0];b+=g*z[1];c+=g*y[0];e+=g*y[1];
   }
  }else{
   const g=pressure[j];a+=g*s.pc[0];b+=g*s.pc[1];c+=g*s.zin[0];e+=g*s.zin[1];
  }
  const x=div([a,b],d),y=div([c,e],d);
  Qr[j]=x[0];Qi[j]=x[1];Tr[j]=y[0];Ti[j]=y[1];
  const z=base?div([F*base.force[0],F*base.force[1]],d):[0,0];Hr[j]=z[0];Hi[j]=z[1];
  ar+=pressure[j]*x[0];ai+=pressure[j]*x[1];br+=pressure[j]*y[0];bi+=pressure[j]*y[1];
  cr+=pressure[j]*z[0];ci+=pressure[j]*z[1];
  fr+=F*x[0];fi+=F*x[1];gr+=F*y[0];gi+=F*y[1];hr+=F*z[0];hi+=F*z[1];
 }
 const a11=[1-w*bi,w*br],a12=[S*gamma[0]-w*ci,S*gamma[1]+w*cr];
 const a21=[w*gi,-w*gr],a22=[1+w*hi,-w*hr],b1=[w*ai,-w*ar],b2=[-w*fi,w*fr];
 const det=(a,b,c,d)=>{const x=mul(a,d),y=mul(b,c);return [x[0]-y[0],x[1]-y[1]]};
 const den=det(a11,a12,a21,a22),U=div(det(b1,a12,b2,a22),den),V=div(det(a11,b1,a21,b2),den);
 for(let j=0;j<n;j++){
  Qr[j]+=Tr[j]*U[0]-Ti[j]*U[1];Qi[j]+=Ti[j]*U[0]+Tr[j]*U[1];
  Qr[j]+=Hr[j]*V[0]-Hi[j]*V[1];Qi[j]+=Hi[j]*V[0]+Hr[j]*V[1];
 }
 let pr=0,pi=0;
 for(const {weights,R,delay} of rad){
  let a=0,b=0;for(let j=0;j<n;j++){a+=weights[j]*Qr[j];b+=weights[j]*Qi[j]}
  const phase=-delay*f,c=Math.cos(phase),t=Math.sin(phase),k=-rho*w*f/(2*R);
  pr+=k*(a*c-b*t);pi+=k*(a*t+b*c);
 }
 const face=[rho*f*Math.sin(delay*f)/range,rho*f*Math.cos(delay*f)/range];
 const dead=model.remaining;
 const shell=add([pr,pi],mul(mul(face,[dead,0]),V));
 const adjusted=add(add(s.pa,mul(s.h,U)),mul(base?.pa||mul(face,[S,0]),V));
 const total=add(adjusted,shell);
 const baseline=db(s.pa),spl=db(total);
 if(!Number.isFinite(spl+baseline))throw RangeError('Некорректное давление на частоте '+f.toFixed(2)+' Гц.');
 const r={f,baseline,spl,delta:spl-baseline,skin:db(shell),inside:db(adjusted),phase:Math.atan2(total[1],total[0])*180/Math.PI};

 if(model.info.footK>0){
  // Q denotes complex RMS displacement. Multiply each by k*(1+i*eta).
  // Take the amplitude only after summing the four complex reactions.
  const k=model.info.footK*1000,eta=model.info.footEta;
  let real=0,imag=0,peak=0;
  for(let i=0;i<4;i++){
    let u=0,v=0;
    for(let j=0;j<n;j++){
      const c=shapes[j].contacts[i];u+=Qr[j]*c;v+=Qi[j]*c
    }
    const a=k*(u-eta*v),b=k*(v+eta*u),F=Math.hypot(a,b);
    real+=a;imag+=b;
    peak=Math.max(peak,F);
    r['footN'+i]=F
  }
  r.groundN=Math.hypot(real,imag);r.maxFootN=peak;
  if(!Number.isFinite(r.groundN+peak))throw Error('Невозможно оценить усилие опор на этой частоте.')
 }
 if(model.info.mass14.stationary>0){
  let a=0,b=0;
  if(model.mount>=0)for(let j=0;j<n;j++){
   const z=shapes[j].v[model.mount];a+=z*Qr[j];b+=z*Qi[j];
  }
  const scale=1e6*Math.SQRT2;
  r.frameUm=scale*Math.hypot(...V)/w;
  r.mountUm=scale*Math.hypot(a,b);
  r.rimUm=scale*Math.hypot(V[1]/w-a,-V[0]/w-b);
 }
 if(withState)Object.assign(r,{Qr,Qi,U,V,total,shell,adjusted});
 return r;
}
function fields(model,amplitudes){
 const {blocks,shapes}=model,{Qr,Qi}=amplitudes;
 const toPeak=1e6*Math.SQRT2;
 return blocks.map(b=>{
  const p=b.plate,cols=Math.max(16,Math.round(35*Math.min(1,p.w/p.h))),rows=Math.max(16,Math.round(35*Math.min(1,p.h/p.w)));
  const map=arr(cols*rows),re=arr(map.length),im=arr(map.length);
  const R=arr(b.d),I=arr(b.d);
  const ur=arr(map.length),ui=arr(map.length),vr=arr(map.length),vi=arr(map.length);
  const rx=arr(map.length),ix=arr(map.length),ry=arr(map.length),iy=arr(map.length);
  for(let i=0;i<shapes.length;i++){
   const v=shapes[i].v;
   for(let j=0;j<b.d;j++){R[j]+=Qr[i]*v[b.first+j]*toPeak;I[j]+=Qi[i]*v[b.first+j]*toPeak}
  }
  let peak=0;
  for(let m=0;m<rows;m++)for(let n=0;n<cols;n++){
   const x=n*p.w/(cols-1),y=m*p.h/(rows-1),k=m*cols+n;
   const {w,u,v}=basis(b,x,y);
   for(let j=0;j<b.n;j++){
    re[k]+=R[j]*w[j];im[k]+=I[j]*w[j];
    rx[k]+=R[j]*u[j];ix[k]+=I[j]*u[j];ry[k]+=R[j]*v[j];iy[k]+=I[j]*v[j];
   }
   for(let j=0;j<b.inplane.length;j++){
    const a=b.n+j,c=a+b.inplane.length,z=w[b.inplane[j]];
    ur[k]+=R[a]*z;ui[k]+=I[a]*z;vr[k]+=R[c]*z;vi[k]+=I[c]*z;
   }
   if(p.holes?.some(r=>r.outline?Frame29.within(r,x,y):r.r?((x-r.x)/r.r)**2+((y-r.y)/(r.ry??r.r))**2<1:Math.abs(x-r.x)<r.w/2&&Math.abs(y-r.y)<r.h/2))continue;
   // Maximum length of the 3-D displacement vector over ONE common phase.
   const a=re[k]**2+ur[k]**2+vr[k]**2,d=im[k]**2+ui[k]**2+vi[k]**2;
   const cross=re[k]*im[k]+ur[k]*ui[k]+vr[k]*vi[k];
   map[k]=sq((a+d+Math.hypot(a-d,2*cross))/2);peak=Math.max(peak,map[k]);
  }
  return {cols,rows,re,im,ur,ui,vr,vi,rx,ix,ry,iy,map,peak};
 });
}
function prepare(p,g,options=p.flex13){
 p={density:720,nu:.3,elastic:4,eta:.04,speed:343,...p};
 const opt=settings(options),Mesh=typeof Mesh13!=='undefined'?Mesh13:require('./mesh13.js');
 const mesh=Mesh.build(p);
 const A=matrix(mesh,p,opt),{shapes,free}=modes(A,p.eta,opt);
 const load=loads(A,shapes,p,g);
 const warnings=[...(mesh.warnings||[])];
 if(opt.mountK)warnings.push('Крепление представлено общей осевой пружиной. Для неё принят коэффициент потерь панели. Неплотный контакт и утечки не моделируются.');
 if(opt.driverMass&&!opt.totalKg&&!opt.mmdG&&!opt.cgMm&&!opt.mountK)warnings.push('Введена только масса рам. Сохранена прежняя модель с инерцией вдоль оси.');
 if(!opt.footK&&free!==6)warnings.push('Свободных перемещений '+free+' вместо шести. Проверьте непроклеенные или отдельно стоящие детали.');
 if(A.quality!==opt.quality)warnings.push('Много деталей. Порядок аппроксимации автоматически уменьшен.');
 if(p.fold)warnings.push('В лабиринте учтено давление по участкам. Обратная связь сведена к одной точке врезки.');
 if(load.blocked)warnings.push('Порт перекрыт. Внутреннее давление действует только на поверхности рабочей камеры.');
 else if(p.vent)warnings.push('Распределение давления в порту линейное по длине. Вблизи продольных резонансов точность ниже.');
 const info={footK:opt.footK,footEta:opt.footEta,expectedFree:opt.footK?3:6,free,N:A.N,quality:A.quality,bondArea:A.bondArea,mass:A.mass,mass14:A.mass14,warnings,modes:shapes.map(({f,loss,share})=>({f,loss,share}))};
 return {mesh,blocks:A.blocks,shapes,load,info,mount:A.mount,remaining:p.contour29?Frame29.area(p.contour29.cut)/1e6-p.sd/10000:p.cut?pi*(p.cut/2000)**2-p.sd/10000:0};
}
return {prepare,matrix,settings,defaults,ranges,response,fields,mass14,resetDriver14};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Flex13;

;
