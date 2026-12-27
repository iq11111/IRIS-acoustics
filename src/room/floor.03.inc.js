 };
 const mounts=['direct','rubber','spikes'],names={direct:'На полу',rubber:'Резина',spikes:'Шипы',panel:'Панельный',brick:'Кирпичный'};
 const number=(x,def,l,h)=>Number.isFinite(x)?Math.max(l,Math.min(h,x)):def;
 function plate(p,mat,t){
  const material=Object.hasOwn(materials,p?.material)?p.material:mat,a=materials[material];
  return {material,t:number(p?.t,t,20,900),rho:number(p?.rho,a.rho,100,9000),E:number(p?.E,a.E,.05,300),
   nu:number(p?.nu,a.nu,0,.49),eta:number(p?.eta,a.eta,.001,.5),alpha:number(p?.alpha,.1,.001,.99),
   edge:p?.edge==='fixed'?'fixed':'simple'};
 }
 function settings(o){
  const a={building:o?.building==='brick'?'brick':'panel',mount:mounts.includes(o?.mount)?o.mount:'direct',
   manual:o?.manual===true,bearing:number(o?.bearing,0,-180,180),tilt:number(o?.tilt,0,-90,90),
   mass:number(o?.mass,0,0,5000),spacing:number(o?.spacing,0,0,3000),lever:number(o?.lever,0,0,4000)};
  for(const key of ['panel','brick']){
   const p=o?.[key],br=key==='brick';
   a[key]={wall:plate(p?.wall,br?'brick':'rc',br?250:160),slab:plate(p?.slab,'rc',160),ceiling:plate(p?.ceiling,'rc',160)};
  }
  for(const [key,k,z] of [['direct',100,.05],['rubber',.2,.15],['spikes',50,.03]]){
   const b=o?.[key];a[key]={k:number(b?.k,k,.001,10000),zeta:number(b?.zeta,z,.001,2)};
  }
  return a;
 }
 const polygon=r=>Array.isArray(r.poly)&&r.poly.length>=3?r.poly:[[0,0],[r.w,0],[r.w,r.d],[0,r.d]];
 function inside(poly,x,y){
  let inPoly=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [u,v]=poly[i],[a,b]=poly[j];
   if(Math.abs((x-u)*(b-v)-(y-v)*(a-u))<1e-8&&(x-u)*(x-a)<1e-9&&(y-v)*(y-b)<1e-9)return true;
   if((v>y)!==(b>y)&&x<u+(y-v)*(a-u)/(b-v))inPoly=!inPoly;
  }
  return inPoly;
 }
 function geometry(r){
  const {w,d,h}=r,poly=polygon(r),ridge=w*number(r.ridge,.5,.001,.999);
  if(!(w>0&&d>0&&h>0))throw RangeError('Проверьте размеры комнаты.');
  const rise=(r.roof==='gable'||r.roof==='shed')?number(r.rise,0,.1-h,100):0;
  const gable=r.roof==='gable'&&rise!==0;
  const height=x=>h+rise*(gable?Math.min(x/ridge,(w-x)/(w-ridge)):x/w);
  const slope=x=>gable?(x<ridge?rise/ridge:-rise/(w-ridge)):rise/w;
  // Green's theorem. For piecewise linear roofs, splitting at the ridge
  // makes the trapezoidal wall and polygon volume integrals exact.
  let signed=0,vol=0,roof=0,wall=0;
  const walls=[];
  for(let i=0;i<poly.length;i++){
   const [x,y]=poly[i],[X,Y]=poly[(i+1)%poly.length],dx=X-x,dy=Y-y,L=Math.hypot(dx,dy);
   if(L<1e-9)continue;
   const cuts=[0,1];
   if(gable&&(x-ridge)*(X-ridge)<0)cuts.splice(1,0,(ridge-x)/dx);
   let avg=0;
   for(let j=1;j<cuts.length;j++){
    const a=cuts[j-1],b=cuts[j],x0=x+a*dx,x1=x+b*dx,y0=y+a*dy,y1=y+b*dy,s=x1-x0;
    const h0=height(x0),h1=height(x1);
    avg+=(b-a)*(h0+h1)/2;
    vol-=s*((2*y0+y1)*h0+(2*y1+y0)*h1)/6;
    signed-=s*(y0+y1)/2;roof-=s*(y0+y1)/2*Math.hypot(1,slope((x0+x1)/2));
   }
   wall+=avg*L;walls.push({x,y,dx,dy,L,avg});
  }
  const area=Math.abs(signed),volume=Math.abs(vol),ceiling=Math.abs(roof);
  if(!(volume>0&&area>0))throw RangeError('Проверьте контур пола.');
  return {area,volume,ceiling,wall,total:area+ceiling+wall,poly,walls,height,slope};
 }
 function rt(room,input){
  const conf=settings(input),geo=geometry(room),{area,volume,wall,ceiling,total}=geo;
  const rc=a=>{
   const mean=(a.slab.alpha*area+a.wall.alpha*wall+a.ceiling.alpha*ceiling)/total;
   return 24*Math.log(10)*volume/((room.speed||343)*total*-Math.log1p(-mean));
  };
  const b=conf.building==='panel'?'brick':'panel';
  const a=rc(conf[conf.building]),z=rc(conf[b]);
  const fit=v=>number(v,.5,.05,20);
  return {manual:conf.manual,rt60:conf.manual?fit(a):room.rt60,
   otherRT60:conf.manual?fit(z):room.rt60,clippedRT:conf.manual&&(a!==fit(a)||z!==fit(z)),volume,area,total};
 }
 // Fixed-fixed beam root cosh(b) cos(b)=1. Evaluate exponentials from
 // the nearest end to avoid cancellation for high order. Integral φ²=1.
 const beams=new Map();
 function beam(n,fixed){
  if(!fixed){
   const b=n*pi;return {b,j:b*b,fn:t=>t<=0||t>=1?0:Math.SQRT2*Math.sin(b*t)};
  }
  if(beams.has(n))return beams.get(n);
  let b=(n+.5)*pi;
  for(let k=0;k<6;k++)b+=(Math.cos(b)-1/Math.cosh(b))/(Math.sin(b)-Math.tanh(b)/Math.cosh(b));
  const e=Math.exp(-b),a=(Math.cos(b)-Math.sin(b)-e)/(1-e*e-2*e*Math.sin(b)),s=1-2*e*a;
  const fn=t=>t<=0||t>=1?0:(1+s)/2*Math.exp(-b*t)+a*Math.exp(-b*(1-t))-Math.cos(b*t)+s*Math.sin(b*t);
  let j=0;
  for(let i=0;i<256;i++){
   const t=(i+.5)/256;
   j+=b*b*(-(1+s)/2*Math.exp(-b*t)+a*Math.exp(-b*(1-t))+Math.sin(b*t)+s*Math.cos(b*t))**2/256;
  }
  const f={b,j,fn};beams.set(n,f);return f;
 }
 function modes(w,h,m,limit=300){
  const t=m.t/1000,mass=m.rho*t*w*h,D=m.E*1e9*t**3/(12*(1-m.nu*m.nu));
  const out=[],c=Math.sqrt(D/(m.rho*t))/tau,fixed=m.edge==='fixed';
  for(let i=1;i<=12;i++)for(let j=1;j<=12;j++){
   const a=beam(i,fixed),b=beam(j,fixed);
   const f=c*Math.sqrt((a.b/w)**4+(b.b/h)**4+2*a.j*b.j/(w*h)**2);
   if(f<=limit*1.6||i<=4&&j<=4)out.push({i,j,f,ev:(tau*f)**2,mass,fn:(x,y)=>a.fn(x/w)*b.fn(y/h)});
  }
  return out.sort((a,b)=>a.f-b.f);
 }
 const mag=(x,y)=>Math.hypot(x,y);
 const level=(x,y,ref=2e-5)=>20*Math.log10(Math.max(1e-12,mag(x,y)/ref));
 const dbAcc=(x,y)=>level(x,y,1e-6);
 const find=(rows,hz)=>rows.reduce((a,b)=>Math.abs(a.f-hz)<=Math.abs(b.f-hz)?a:b);
 const dist=(a,x,y,z)=>Math.max(.1,Math.hypot(a.x-x,a.y-y,a.z-z));
 // Complex Gaussian elimination for the 2N fore and aft contact forces.
 // Index arrays contain pairs of real numbers, one augmented column.
 function eliminate(A,n){
  const width=2*(n+1),ix=(i,j)=>width*i+2*j;
  for(let k=0;k<n;k++){
   let p=k,best=0;
   for(let i=k;i<n;i++){
    const a=ix(i,k),m=A[a]**2+A[a+1]**2;
    if(m>best){best=m;p=i}
   }
   if(!best)throw RangeError('Вырожденная система опор.');
   if(p!==k)for(let j=k*2;j<width;j++){const h=k*width+j,l=p*width+j,t=A[h];A[h]=A[l];A[l]=t}
   const d=ix(k,k),x=A[d]/best,y=-A[d+1]/best;
   for(let j=k;j<=n;j++){
    const a=ix(k,j),u=A[a],v=A[a+1];A[a]=x*u-y*v;A[a+1]=x*v+y*u;
   }
   for(let i=0;i<n;i++)if(i!==k){
    const l=ix(i,k),r=A[l],s=A[l+1];
    for(let j=k+1;j<=n;j++){
     const a=ix(k,j),b=ix(i,j);A[b]-=r*A[a]-s*A[a+1];A[b+1]-=r*A[a+1]+s*A[a];
    }
   }
  }
  return A;
 }

 function solve(room,input,rows,hz=60,meta={}){
  if(!rows?.length)throw RangeError('Нет данных АЧХ для пола.');
  const config=settings(input),geo=geometry(room),{w,d,listener}=room,rtInfo=rt(room,config);
  const c=room.speed||343,rho=meta.rho||1.204,which=config.building,other=which==='panel'?'brick':'panel';
  const sources=(room.sources||[]).filter(s=>s.enabled!==false);
  const warnings=[],ref=find(rows,hz),near60=find(rows,60),limit=Math.max(200,...rows.map(r=>r.f));
  const divisor=room.equalPower?Math.sqrt(sources.reduce((sum,s)=>sum+10**((s.gain||0)/10),0))||1:1;
  if(rtInfo.clippedRT)warnings.push('Оценка RT60 ограничена диапазоном 0,05–20 с.');
  const M=config.mass||meta.mass||0,massKnown=!!config.mass||meta.known!==false;
  const H=(meta.h||0)/1000,D=(meta.d||0)/1000,W=(meta.w||0)/1000;
  // The BP diaphragm moves along the cabinet width. Use that span
  // for rocking and exchange the fore/aft and side axes of the feet.
  const bp=!!rows[0].bpPorts,span=bp?W:D,across=bp?D:W;
  const half=(config.spacing*.001||span)*.5,lever=config.lever*.001||(H-(meta.y||0)*.001);
  const J=M*(H*H/3+span*span/12),a=config.bearing*rad,b=config.tilt*rad;
  const dx=bp?Math.cos(a):Math.sin(a),dy=bp?-Math.sin(a):Math.cos(a);
  const mouths=bp?sources.flatMap(s=>rows[0].bpPorts.map(({dx})=>({...s,x:s.x+dx}))):sources;
  if(bp)warnings.push('БП · качание по ширине короба. Для давления порты на оси X, угол опор влияет только на механическую связь. Проверьте массу АС.');
  // Room sources mark the acoustic centre on the front baffle. Rotate
  // its offset to the support centre in the same frame as the four feet.
  // Optional offsets are in mm. Without them use the previous centroid.
  const sideShift=Number.isFinite(meta.x)?W/2-meta.x*.001:0;
  const forwardShift=Number.isFinite(meta.depthToBack)?D/2-meta.depthToBack*.001:0;
  const cx=Math.cos(a)*sideShift+Math.sin(a)*forwardShift,cy=-Math.sin(a)*sideShift+Math.cos(a)*forwardShift;
  const dzLoad=Math.sin(b),dyLoad=Math.cos(b)*lever+dzLoad*(bp?0:forwardShift);
  const mech=M>0&&J>0&&half>0&&rows.some(r=>Array.isArray(r.force)||ArrayBuffer.isView(r.force));
  if(!mech)warnings.push('Нет массы, габаритов или силы. Учтено только звуковое давление.');
  else if(!massKnown)warnings.push('Масса головки не задана. Уточните массу всей колонки.');
  if(mech&&sources.some(s=>s.z>H+.02))
   warnings.push('Высота источника влияет на давление. Для механической связи приняты отдельные опоры на полу, без стоек и штабеля.');
  if(!sources.length)warnings.push('Все источники выключены.');
  if(geo.area<w*d*.999999||geo.ceiling>geo.area*1.00001)
   warnings.push('Сложный контур ограничивает область нагрузки и карты. Формы перекрытий рассчитаны для прямоугольного пролёта, стены по средней высоте.');
  if(config.manual&&rows.some(r=>!Number.isFinite(r.otherRe+r.otherIm)))
   warnings.push('Для второго помещения использована та же передача комнаты.');
  const controls=Object.fromEntries(mounts.map(key=>{
   const v=config[key],k=v.k*1e6,C=2*v.zeta*Math.sqrt(k*M);
   return [key,{k,C,vertical:M?Math.sqrt(k/M)/tau:null,rock:J?half*Math.sqrt(k/J)/tau:null}];
  }));
  const feet=[];
  let clipped=false;
  if(mech)for(const s of sources)for(const sign of [-1,1]){
   const ends=[];
   for(const side of [-.5,.5]){
    let x=s.x+cx+dx*half*sign+dy*across*side,y=s.y+cy+dy*half*sign-dx*across*side;
    if(!inside(geo.poly,x,y)){
     clipped=true;
     let l=0,h=1;
     for(let k=0;k<24;k++){
      const u=(l+h)/2;if(inside(geo.poly,s.x+u*(x-s.x),s.y+u*(y-s.y)))l=u;else h=u;
     }
     x=s.x+l*(x-s.x);y=s.y+l*(y-s.y);
    }
    ends.push([x,y]);
   }
   feet.push({s,ends,l:-sign*half});
  }
  if(clipped)warnings.push('Опоры выходят за стену. Точки контакта ограничены контуром комнаты.');
  const count=feet.length,idx=(i,j)=>2*(i*(count+1)+j);
  const descriptors=[{kind:'slab',u:w,v:d},{kind:'ceiling',u:w,v:d},...geo.walls.map(r=>({kind:'wall',u:r.L,v:r.avg,r}))];
  const grid=(def)=>{
   const {kind,u,v,r}=def,wall=kind==='wall',upper=kind==='ceiling';
   const nu=Math.min(24,Math.max(12,Math.ceil(u*limit*3/c))),nv=Math.min(24,Math.max(12,Math.ceil(v*limit*3/c)));
   const points=[];
   for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const a=(i+.5)/nu,b=(j+.5)/nv,x=wall?r.x+a*r.dx:a*u,y=wall?r.y+a*r.dy:b*v;
    if(!wall&&!inside(geo.poly,x,y))continue;
    const h=geo.height(x),z=wall?b*h:upper?h:0;
    const da=u*v/(nu*nv)*(wall?h/v:upper?Math.hypot(1,geo.slope(x)):1);
    points.push({x:a*u,y:b*v,da,r:dist(listener,x,y,z),src:mouths.map(s=>dist(s,x,y,z))});
   }
   return {points,...def};
  };
  const surfaces=descriptors.map(grid);
  const models=(building)=>surfaces.map(({kind,u,v,points})=>{
   const material=config[building][kind],list=modes(u,v,material,limit);
   const maxModes=64;
   if(list.length>maxModes||list.some(m=>(m.i===12||m.j===12)&&m.f<limit))
    if(!warnings.includes('Есть усечение мод. Выше последней формы точность снижается.'))warnings.push('Есть усечение мод. Выше последней формы точность снижается.');
   return list.slice(0,maxModes).map(m=>{
    const f=kind==='slab'?feet.map(q=>(m.fn(...q.ends[0])+m.fn(...q.ends[1]))/2):[];
    return {...m,eta:material.eta,shape:Float64Array.from(points,p=>m.fn(p.x,p.y)*p.da),feet:f,
     probe:kind==='slab'?m.fn(listener.x,listener.y):0};
   });
  });
  const primary=models(which),secondary=models(other);
  const spectrum=[],info={...rtInfo,mass:M,controls,building:which,mount:config.mount,other,
   modes:primary[0].map(({i,j,f})=>({i,j,f})),otherModes:secondary[0].map(({i,j,f})=>({i,j,f})),
   wallHz:Math.min(...primary.slice(2).map(list=>list[0].f)),ceilingHz:primary[1][0].f};
  let field=null,otherField=null;
  function paint(list,f){
   const cols=51,ny=2*Math.round(25*d/w)+1,rows=Math.max(21,Math.min(81,ny)),values=arr(cols*rows);
   for(let j=0,k=0;j<rows;j++)for(let i=0;i<cols;i++,k++){
    const x=i*w/(cols-1),y=j*d/(rows-1);
    if(!inside(geo.poly,x,y)){values[k]=NaN;continue}
    let re=0,im=0;
    for(const m of list){const p=m.fn(x,y);re+=p*m.x;im+=p*m.y}
    values[k]=dbAcc(re,im);
   }
   let min=Infinity,max=-Infinity;
   for(const v of values)if(Number.isFinite(v)){min=Math.min(min,v);max=Math.max(max,v)}
   return {cols,rows,nx:cols,ny:rows,values,z:0,f,min,max,unit:'дБ от 1 мкм/с²'};
  }
  for(const row of rows){
   const {f}=row,omega=tau*f,ww=omega*omega,k=omega/c;
   const amp=2e-5*10**(row.spl/20),phase=(row.sourcePhase??0)*rad;
   const pr=amp*Math.cos(phase),pi0=amp*Math.sin(phase),force=row.force||[0,0];
   const TR=sources.map(s=>{
    const l=10**((s.gain||0)/20)*(s.invert?-1:1)/divisor;
    const t=(s.phase||0)*rad-omega*(s.delay||0)*.001,x=l*Math.cos(t),y=l*Math.sin(t);
    return {p:x*pr-y*pi0,q:x*pi0+y*pr,F:x*force[0]-y*force[1],G:x*force[1]+y*force[0]};
   });
   const acoustic=bp?TR.flatMap(s=>row.bpPorts.map(({re,im})=>({
    p:s.p*re-s.q*im,q:s.p*im+s.q*re
   }))):TR;
   const baseR=row.re*pr-row.im*pi0,baseI=row.re*pi0+row.im*pr;
   const diff=config.manual&&Number.isFinite(row.otherRe+row.otherIm);
   const altR=diff?row.otherRe*pr-row.otherIm*pi0:baseR,altI=diff?row.otherRe*pi0+row.otherIm*pr:baseI;
   // Direct monopole = pressure at 1 m into 2π / (2R). Pressure on
   // locally rigid surface doubles it; higher-order reflections omitted.
   let commonR=baseR,commonI=baseI,otherR=altR,otherI=altI;
   for(let l=0;l<surfaces.length;l++){
    const {points}=surfaces[l];
    for(const p of points){
     let a=0,b=0;
     for(let u=0;u<acoustic.length;u++){
      const R=p.src[u],ca=Math.cos(k*R)/R,sa=Math.sin(k*R)/R,s=acoustic[u];
      a-=s.p*ca+s.q*sa;b-=s.q*ca-s.p*sa;
     }
     p.a=a;p.b=b;
     // Positive acceleration is toward the listener. Rayleigh kernel.
     p.c=rho/tau*Math.cos(k*p.r)/p.r;p.d=-rho/tau*Math.sin(k*p.r)/p.r;
    }
    for(const set of [primary,secondary])for(const mode of set[l]){
     let x=0,y=0,z=0,t=0;
     for(let j=0;j<points.length;j++){
      const p=points[j],u=mode.shape[j];
      x+=u*p.a;y+=u*p.b;z+=u*p.c;t+=u*p.d;
     }
     const d=mode.ev-ww,e=mode.ev*mode.eta,r=1/(mode.mass*(d*d+e*e));
     mode.r=d*r;mode.i=-e*r;mode.rayR=z;mode.rayI=t;
     mode.ar=x*mode.r-y*mode.i;mode.ai=y*mode.r+x*mode.i;
     if(l!==0){
      const re=-ww*(z*mode.ar-t*mode.ai),im=-ww*(z*mode.ai+t*mode.ar);
      if(set===primary){commonR+=re;commonI+=im}else{otherR+=re;otherI+=im}
     }
    }
   }
   const item={f,base:level(baseR,baseI),otherBase:level(altR,altI)};
   function solveGroup(list,isOther){
    const G=arr(2*count*(count+1));
    let acousticX=0,acousticY=0;
    for(const m of list){
     acousticX-=ww*m.ar*m.probe;acousticY-=ww*m.ai*m.probe;
     for(let i=0;i<count;i++){
      const v=m.feet[i],rhs=idx(i,count);
      G[rhs]-=v*m.ar;G[rhs+1]-=v*m.ai;
      for(let j=0;j<count;j++){
       const z=v*m.feet[j],h=idx(i,j);G[h]+=z*m.r;G[h+1]+=z*m.i;
      }
     }
    }
    if(!isOther)item.accBare=dbAcc(acousticX,acousticY);
    const air=G.slice();
    // Eliminate cabinet heave and pitch. The feet act back on the
    // compliant floor, including interaction between different cabinets.
    for(let i=0;i<count;i++){
     const l=feet[i].l,rhs=idx(i,count),s=TR[i>>1];
     const t=(dzLoad/M+l*dyLoad/J)/ww;
     G[rhs]-=t*s.F;G[rhs+1]-=t*s.G;
     for(let j=(i>>1)*2;j<=(i>>1)*2+1;j++)G[idx(i,j)]-=(1/M+l*feet[j].l/J)/ww;
    }
    for(const key of isOther?[config.mount]:mounts){
     const {k,C}=controls[key],A=G.slice(),d=C*omega,r=2/(k*k+d*d);
     for(let i=0;i<count;i++){A[idx(i,i)]+=k*r;A[idx(i,i)+1]-=d*r}
     if(count)eliminate(A,count);
     let x=0,y=0,pr=isOther?otherR:commonR,pi=isOther?otherI:commonI;
     for(const m of list){
      let fr=0,fi=0;
      for(let i=0;i<count;i++){const j=idx(i,count);fr+=m.feet[i]*A[j];fi+=m.feet[i]*A[j+1]}
      m.x=-ww*(m.ar+m.r*fr-m.i*fi);m.y=-ww*(m.ai+m.i*fr+m.r*fi);
      x+=m.probe*m.x;y+=m.probe*m.y;
      pr+=m.rayR*m.x-m.rayI*m.y;pi+=m.rayI*m.x+m.rayR*m.y;
     }
     const id=isOther?'other':key;
     item[id]=level(pr,pi);
     item['acc'+id[0].toUpperCase()+id.slice(1)]=dbAcc(x,y);
     if(!isOther&&key===config.mount){
      item.acceleration=mag(x,y);
      item.floorSPL=level(pr-commonR,pi-commonI);
      // Split the two excitations on the SAME, mass-loaded system.
      // Set drive force to zero and keep pressure, spring and inertia.
      for(let i=0;i<count;i++)for(let j=0;j<count;j++){
       const h=idx(i,j);air[h]=G[h];air[h+1]=G[h+1];
       if(i===j){air[h]+=k*r;air[h+1]-=d*r}
      }
      if(count)eliminate(air,count);
      for(const m of list)for(let i=0;i<count;i++){
       const j=idx(i,count),fac=ww*m.probe*m.feet[i];
       acousticX-=fac*(m.r*air[j]-m.i*air[j+1]);
       acousticY-=fac*(m.i*air[j]+m.r*air[j+1]);
      }
      item.accAir=dbAcc(acousticX,acousticY);
      item.accContact=dbAcc(x-acousticX,y-acousticY);
     }
     if(row===ref&&key===config.mount){
      if(isOther)otherField=paint(list,f);
      else field=paint(list,f);
     }
    }
   }
   solveGroup(primary[0],false);solveGroup(secondary[0],true);
   spectrum.push(item);
  }
  const selected=spectrum[rows.indexOf(ref)],at60=spectrum[rows.indexOf(near60)];
  const band=spectrum.filter(r=>r.f>=40&&r.f<=90);
  info.peak=band.length?band.reduce((a,b)=>a.acceleration>=b.acceleration?a:b):null;
  return {rows:spectrum,selected,at60,field,otherField,info,warnings};
 }
 return {settings,solve,rt,modes,geometry,materials,names,mounts};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Floor14;

;
