 const catalog={
  box:'Прямоугольный', cube:'Куб', wedge:'Клин сзади', front:'Клин спереди', twin:'Двойной клин', half:'Частичный скос', tri:'Клин до ребра', 
  trap:'Трапеция в плане', corner:'Угловой', corner5:'Угловой со срезом', bevel:'Срезанные углы', slant:'Наклонный', tower:'Пирамида', taper:'Усечённая пирамида',
  prism:'Многогранная призма', hex:'Шестиугольник', oct:'Восьмиугольник', tube:'Цилиндр', barrel:'Цилиндр лёжа', oval:'Овальный цилиндр', semi:'Полуцилиндр', cone:'Конус', frustum:'Усечённый конус',
  sphere:'Сфера', ell:'Эллипсоид', drop:'Капля', egg:'Яйцо', dome:'Полусфера', capsule:'Капсула',
  square:'Квадратная призма', regular:'Правильная призма', tetra:'Треугольная пирамида', angled:'Цилиндр со скосом', vaulted:'Цилиндр с куполом',
  cad:'Модель STL'
 };
 const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
 const sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const cross=([x,y,z],[X,Y,Z])=>[y*Z-z*Y,z*X-x*Z,x*Y-y*X];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 function indexed(tris){
  const v=[],f=[],m=new Map();
  for(const tri of tris) f.push(tri.map(a=>{
   const k=a.join(',');
   if(!m.has(k)){m.set(k,v.length);v.push(a)}
   return m.get(k);
  }));
  return {v,f}
 }
 function bounds(v){
  const l=[Infinity,Infinity,Infinity],u=l.map(x=>-x);
  for(const a of v)for(let k=0;k<3;k++){
   l[k]=Math.min(l[k],a[k]);u[k]=Math.max(u[k],a[k]);
  }
  return {l,u,span:sub(u,l)}
 }
 function volume(v,f){
  let sum=0;
  // Translate before summation for STL files with a remote datum.
  for(const [a,b,c] of f)sum+=dot(sub(v[a],v[0]),cross(sub(v[b],v[0]),sub(v[c],v[0])));
  return Math.abs(sum)/6e6;
 }
 function body(mesh){
  const {v,f}=mesh,{l,span}=bounds(v);
  return {v:v.map(a=>sub(a,l)),f,span,L:volume(v,f)}
 }
 function inspect(mesh){
  const {v,f}=mesh||{};
  check(Array.isArray(v)&&Array.isArray(f)&&f.length>=4&&f.length<=maxFaces&&v.length>=4&&v.length<=maxFaces*3,'Ожидается замкнутая поверхность до 30 000 треугольников.');
  for(const a of v)check(Array.isArray(a)&&a.length===3&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e8),'Проверьте координаты вершин STL.');
  const edges=new Map(),adj=f.map(()=>[]),fans=v.map(()=>[]);
  for(let i=0;i<f.length;i++){
   const t=f[i];
   check(Array.isArray(t)&&t.length===3&&t.every(x=>Number.isInteger(x)&&x>=0&&x<v.length),'Проверьте индексы граней.');
   const [a,b,c]=t.map(k=>v[k]);
   check(Math.hypot(...cross(sub(b,a),sub(c,a)))>1e-10,'Есть вырожденная грань. Исправьте STL в САПР.');
   for(let j=0;j<3;j++){
    const a=t[j],b=t[(j+1)%3],key=Math.min(a,b)*v.length+Math.max(a,b);
    fans[a].push(i);
    if(!edges.has(key))edges.set(key,[a,i]);
    else {
     const hit=edges.get(key);
     check(hit&&hit[0]!==a,'Ребро принадлежит лишним граням или нарушена ориентация. Проверьте нормали в САПР.');
     adj[i].push(hit[1]);adj[hit[1]].push(i);edges.set(key,null);
    }
   }
  }
  for(const hit of edges.values())check(!hit,'Обнаружен край или щель. Замкните все отверстия в САПР.');
  for(let k=0;k<fans.length;k++){
   const seen=new Set(),stack=[fans[k][0]];
   while(stack.length){
    const j=stack.pop();if(j==null||seen.has(j))continue;seen.add(j);
    for(const n of adj[j])if(f[n].includes(k))stack.push(n)
   }
   check(seen.size>0&&seen.size===fans[k].length,'Разрыв поверхности у вершины STL.');
  }
  const done=new Uint8Array(f.length),parts=[];
  for(let k=0;k<f.length;k++)if(!done[k]){
   const stack=[k],tris=[];
   while(stack.length){
    const j=stack.pop();if(done[j])continue;done[j]=1;
    tris.push(f[j].map(i=>v[i]));stack.push(...adj[j]);
   }
   const part=indexed(tris);
   check(volume(part.v,part.f)>1e-8,'Нет замкнутого объёма.');
   parts.push(part);
  }
  return parts;
 }
 // Solid angle of an oriented, watertight mesh in steradians.
 function inside(point,{v,f}){
  let sum=0;
  for(const tri of f){
   const [a,b,c]=tri.map(i=>sub(v[i],point));
   const A=Math.hypot(...a),B=Math.hypot(...b),C=Math.hypot(...c);
   sum+=2*Math.atan2(dot(a,cross(b,c)),A*B*C+dot(a,b)*C+dot(b,c)*A+dot(c,a)*B)
  }
  return Math.abs(sum)>2*pi;
 }
 function extract(mesh,walls){
  const parts=inspect(mesh);
  if(!walls){
   check(parts.length===1,'Для объёма воздуха нужна одна замкнутая оболочка. Для стенок с полостью выберите другой режим.');
   return parts[0]
  }
  check(parts.length===2,'Для стенок нужны две замкнутые оболочки без отверстий. Иначе экспортируйте из САПР само тело воздуха.');
  parts.sort((a,b)=>volume(a.v,a.f)-volume(b.v,b.f));
  const [a,b]=parts,ib=bounds(a.v),ob=bounds(b.v);
  check(ib.l.every((q,i)=>q>ob.l[i]&&ib.u[i]<ob.u[i])&&inside(a.v[0],b),'Внутренняя оболочка должна находиться внутри внешней.');
  return a;
 }
 function readSTL(buf,unit,walls){
  const dv=new DataView(buf),len=buf.byteLength,n=len>=84?dv.getUint32(80,true):0;
  check(len>0&&len<=16*1024*1024&&[1,10,25.4,1000].includes(unit),'Размер STL до 16 МБ. Укажите единицы.');
  let tris=[];
  if(n>0&&84+n*50===len){
   check(n<=maxFaces,'Упростите модель до 30 000 граней в САПР.');
   for(let i=0;i<n;i++)tris.push([0,1,2].map(j=>[0,1,2].map(k=>dv.getFloat32(96+i*50+j*12+k*4,true)*unit)))
  }else{
   const src=new TextDecoder().decode(buf).trim(),num='[-+]?(?:[0-9]+[.]?[0-9]*|[.][0-9]+)(?:[eE][-+]?[0-9]+)?';
   const vertex='vertex\\s+('+num+')\\s+('+num+')\\s+('+num+')\\s+';
   const facet=new RegExp('facet\\s+normal\\s+'+num+'\\s+'+num+'\\s+'+num+'\\s+outer\\s+loop\\s+'+vertex.repeat(3)+'endloop\\s+endfacet','igy');
   const lines=src.split(/\r?\n/).filter(s=>!/^\s*(?:end)?solid\b/i.test(s)).join(' ');
   const ws=/\s*/y;
   let pos=0;
   while(pos<lines.length){
    ws.lastIndex=pos;ws.exec(lines);pos=ws.lastIndex;if(pos===lines.length)break;
    facet.lastIndex=pos;const match=facet.exec(lines);
    check(match,'Ожидается STL в двоичном или ASCII-формате. Проверьте размер и структуру файла.');
    pos=facet.lastIndex;
    tris.push([0,1,2].map(j=>[0,1,2].map(k=>Number(match[1+j*3+k])*unit)));
    check(tris.length<=maxFaces,'Упростите модель до 30 000 граней в САПР.');
   }
  }
  const out=extract(indexed(tris),walls),{l,span}=bounds(out.v);
  check(span.every(x=>x>=1&&x<=10000),'Каждая сторона должна быть от 1 мм до 10 м. Уточните единицы.');
  return {v:out.v.map(a=>sub(a,l)),f:out.f,unit,walls};
 }
 function clean(s){
  const out={};
  check(s&&Object.hasOwn(catalog,s.kind)&&typeof s.kind==='string'&&typeof s.vent==='boolean','Проверьте тип корпуса.');
  out.kind=s.kind;out.vent=s.vent;
  if(s.segments!=null&&(padKinds.has(s.kind)||['semi','barrel'].includes(s.kind))){
   check([8,12,16,20,24].includes(s.segments),'Выберите число секторов от 8 до 24 с шагом 4.');
   out.segments=s.segments
  }
  if(s.pad!=null){
   check(padKinds.has(s.kind)&&Number.isFinite(s.pad)&&s.pad>=1&&s.pad<=49,'Срез площадки должен составлять 1…49 % глубины полости.');
   out.pad=s.pad
  }
  if(s.cuts29!=null){
   const parts=Object.entries(s.cuts29);
   check((padKinds.has(s.kind)&&out.pad||['barrel','semi'].includes(s.kind))&&parts.length>=1&&parts.length<=2&&
     parts.every(([k,d])=>['left','right','back','top','bottom'].includes(k)&&Number.isFinite(d)&&d>=0&&d<=49),
     'Проверьте стенки и глубину дополнительных площадок.');
   out.cuts29=Object.fromEntries(parts)
  }
  for(const key of ['headFacet','portFacet'])if(s[key]!=null){
   check(typeof s[key]==='string'&&/^(?:front|back|left|right|top|bottom|face-[0-9]{1,4})$/.test(s[key]),'Неизвестная монтажная грань.');
   if(s[key]!=='front')out[key]=s[key]
  }
  if(!out.headFacet&&s.rear===true&&['front','wedge','twin','slant','half'].includes(s.kind))out.rear=true;
  if(s.stretch&&['barrel','frustum','drop','egg','capsule','angled','vaulted','dome','cone'].includes(s.kind)){
   check(Array.isArray(s.stretch)&&s.stretch.length===3&&s.stretch.every(v=>Number.isFinite(v)&&v>0&&v<=10000),'Проверьте масштаб полости.');
   out.stretch=s.stretch.slice()
  }
  for(const [k,min,max] of [['w',1,10000],['h',1,10000],['d',1,10000],['a',5,95],['n',3,32],['sx',0,100],['sy',0,100],['sz',0,100],['px',0,100],['py',0,100],['pz',0,100],['plane',0,2],['slice',0,100],['grid',0,1]]){
   check(Number.isFinite(s[k])&&s[k]>=min&&s[k]<=max&&(!['n','plane','grid'].includes(k)||Number.isInteger(s[k])),'Параметр '+k+' должен быть от '+min+' до '+max+'.');
   out[k]=s[k]
  }
  if(out.kind==='cad'){
   const {v,f,walls,unit}=s.cad||{};
   check([1,10,25.4,1000].includes(unit)&&typeof walls==='boolean'&&inspect({v,f}).length===1&&bounds(v).span.every(a=>a>=1&&a<=10000),'Проверьте оболочку STL.');
   out.cad={v,f,walls,unit,...(s.cad.step===true?{step:true}:{})}
  }
  return out;
 }
 function dimensions(key){
  if(key==='cad')return [];
  if(['cube','sphere','dome'].includes(key))return ['w'];
  if(['tube','cone','frustum','drop','egg','capsule','square','regular','angled','vaulted'].includes(key))return ['w','h'];
  if(key==='barrel')return ['w','d'];
  return ['w','h','d'];
 }
 // The plane is located from the foremost point of the original AIR volume.
 // Aperture and port displacements belong to the acoustic model, not to this cut.
 const padKinds=new Set(['tube','oval','cone','frustum','sphere','ell','egg','drop','dome','capsule','angled','vaulted']);
 function padRadius(s,y){
  // Relative horizontal semiaxes, 0 <= y <= 1 from the bottom.
  const k=s.kind;
  if(k==='tube'||k==='oval'||k==='angled')return 1;
  if(k==='cone'||k==='frustum')return 1-y*(k==='cone'?1:1-s.a/100);
  if(k==='capsule'||k==='vaulted'){
   const u=1-2*s.h/s.w*(k==='capsule'?Math.min(y,1-y):1-y);
   return u<=0?1:Math.sqrt(Math.max(0,1-u*u))
  }
  const x=k==='dome'?y:2*y-1,t=k==='drop'?s.a/100:k==='egg'?.32:0;
  const u=t?2*t/(1+Math.sqrt(1+8*t*t)):0;
  return Math.sqrt(Math.max(0,1-x*x)/(1-u*u))*(1-t*x)/(1+t*u)
 }
 function removedLitres(s,[W,H,D]){
  const h=1-2*s.pad/100,mul=W*H*D/4e6;
  function segment(r){
   if(r<=h)return 0;
   return r*r*Math.acos(h/r)-h*Math.sqrt(Math.max(0,r*r-h*h))
  }
  const k=s.kind;
  if(k==='tube'||k==='oval')return mul*segment(1);
  if(k==='angled'){
   // Height on the original ellipse is (1+a)/2 - (1-a) z/2, z in [-1,1].
   const a=s.a/100;
   return mul*((1+a)*segment(1)/2+(1-a)*(1-h*h)**1.5/3)
  }
  if(k==='sphere'||k==='ell'||k==='dome')return mul*pi*(1-h)**2*(2+h)/6;
  const fn=y=>segment(padRadius(s,y));
  // Integrate circular segments over the generating curve. Seed the
  // maximum and the joins explicitly so even a shallow cap is sampled.
  function integral(a,b,fa,fc,fb,eps,depth){
   const c=(a+b)/2,l=fn((a+c)/2),r=fn((c+b)/2);
   const one=(b-a)*(fa+4*fc+fb)/6,two=(b-a)*(fa+4*l+2*fc+4*r+fb)/12;
   if(depth<=0||Math.abs(two-one)<15*eps)return two+(two-one)/15;
   return integral(a,c,fa,l,fc,eps/2,depth-1)+integral(c,b,fc,r,fb,eps/2,depth-1)
  }
  const breaks=[0,1];
  if(k==='capsule'||k==='vaulted'){
   const b=s.w/(2*s.h);
   if(k==='capsule')breaks.push(b);
   breaks.push(1-b)
  }else if(k==='egg'||k==='drop'){
   const t=k==='egg'?.32:s.a/100;
   breaks.push(.5-t/(1+Math.sqrt(1+8*t*t)))
  }
  breaks.sort((a,b)=>a-b);
  let area=0;
  for(let i=1;i<breaks.length;i++){
   const a=breaks[i-1],b=breaks[i];
   area+=integral(a,b,fn(a),fn((a+b)/2),fn(b),1e-12,24)
  }
  return mul*area
 }
 function slicePad(m,s){
  const cut=m.span[2]*s.pad/100,tol=m.span[2]*1e-7;
  const v=[],f=[],ids=new Map(),edges=new Map(),rim=new Map();
  const dz=m.v.map(p=>Math.abs(p[2]-cut)<tol?0:p[2]-cut);
  function vertex(i){
   if(!ids.has(i))ids.set(i,v.push([m.v[i][0],m.v[i][1],dz[i]])-1);
   return ids.get(i)
  }
  function meet(i,j){
   const key=Math.min(i,j)*m.v.length+Math.max(i,j);
   if(!edges.has(key)){
    const a=m.v[i],b=m.v[j],t=dz[i]/(dz[i]-dz[j]);
    edges.set(key,v.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),0])-1)
   }
   return edges.get(key)
  }
  for(const tri of m.f){
   const face=[];
   for(let k=0;k<3;k++){
    const i=tri[k],j=tri[(k+1)%3];
    if(dz[i]>=0)face.push(vertex(i));
    if(dz[i]*dz[j]<0)face.push(meet(i,j))
   }
   if(face.length<3)continue;
   for(let k=1;k+1<face.length;k++)f.push([face[0],face[k],face[k+1]]);
   for(let k=0;k<face.length;k++){
    const i=face[k],j=face[(k+1)%face.length];
    if(v[i][2]===0&&v[j][2]===0)rim.set(j,i)
   }
  }
  // The cut has one closed contour, including the edges shared by adjacent triangles.
  const loop=[],first=rim.keys().next().value;
  for(let i=first;i!=null&&loop.length<rim.size;i=rim.get(i))loop.push(i);
  check(loop.length>2&&new Set(loop).size===rim.size&&rim.get(loop.at(-1))===first,'Проверьте контур площадки.');
  const cy=loop.reduce((a,i)=>a+v[i][1],0)/loop.length;
  const mid=v.push([m.span[0]/2,cy,0])-1,capStart=f.length;
  for(const [i,j] of rim)f.push([i,j,mid]);
  const {span}=bounds(v),removed=removedLitres(s,m.span);
  check(removed>0&&removed<m.L,'Нет объёма после среза.');
  return {v,f,span,L:m.L-removed,pad:{cut,original:m.L,removed,loop,capStart}}
 }
 function shape(s){
  const {kind:k,w:W,h:H,d:D}=s, a=s.a/100;
  if(k==='cad')return body(s.cad);
  const v=[],f=[],point=q=>v.push(q)-1;
  let prev=null,analytic=null;
  function ring(r){
   if(prev){
    const m=Math.max(r.length,prev.length);
    for(let i=0;i<m;i++){
     const a=prev[i%prev.length],b=prev[(i+1)%prev.length],c=r[(i+1)%r.length],d=r[i%r.length];
     if(a!==b)f.push([a,b,c]);
     if(c!==d)f.push([a,c,d]);
    }
   }
   prev=r;
  }
  // Loft convex sections. End fans also close sharp apices without zero-area facets.
  function loft(rows){
   const cap=r=>ring([point([0,1,2].map(i=>r.reduce((u,p)=>u+p[i],0)/r.length))]);
   if(rows[0].length>1)cap(rows[0]);
   for(const r of rows)ring(r.map(point));
   if(rows.at(-1).length>1)cap(rows.at(-1));
  }
  const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const rect=(y,x0=0,x1=W,z0=0,z1=D)=>[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]];
  const prism=pts=>loft([0,H].map(y=>pts.map(([x,z])=>[x*W,y,z*D])));
  const oval=(y,w,d,flip=false)=>w<1e-9?[[0,y,0]]:seq(64,i=>{
   const x=w*Math.cos(i*pi/32)/2,z=d*Math.sin(i*pi/32)/2;
   return flip?[x,z,y]:[x,y,z]
  });
  const ra=W/2;
  switch(k){
   case 'box':loft([rect(0),rect(H)]);break;
   case 'cube':loft([rect(0,0,W,0,W),rect(W,0,W,0,W)]);break;
   case 'square':loft([rect(0,0,W,0,W),rect(H,0,W,0,W)]);break;
   case 'regular':loft([0,H].map(y=>seq(s.n,i=>[ra*Math.cos(i*2*pi/s.n),y,ra*Math.sin(i*2*pi/s.n)])));break;
   case 'tetra':loft([[[0,0,0],[W,0,0],[W/2,0,D]],[[W/2,H,D/3]]]);break;
   case 'angled':loft([oval(0,W,W),oval(H,W,W).map(([x,y,z])=>[x,H*(1-(1-a)*(z/W+.5)),z])]);analytic=pi*ra*ra*H*(1+a)/2;break;
   case 'vaulted':{
    check(H>ra,'Для купола высота должна быть больше радиуса.');
    loft([oval(0,W,W),...seq(21,i=>pi*i/40).map(x=>oval(H-ra+ra*Math.sin(x),W*Math.cos(x),W*Math.cos(x)))]);
    analytic=pi*ra*ra*(H-ra/3);break
   }
   case 'wedge':loft([rect(0),rect(H,0,W,0,D*a)]);break;
   case 'front':loft([rect(0),rect(H,0,W,D*(1-a),D)]);break;
   case 'half':loft([rect(0),rect(H/2),rect(H,0,W,0,D*a)]);break;
   case 'twin':loft([rect(0),rect(H,0,W,D*(1-a)/2,D*(1+a)/2)]);break;
   case 'tri':prismXYZ();break;
   case 'trap':prism([[0,0],[1,0],[(1+a)/2,1],[(1-a)/2,1]]);break;
   case 'corner':prism([[0,0],[1,0],[0,1]]);break;
   case 'corner5':prism([[0,0],[1,0],[1,a],[a,1],[0,1]]);break;
   case 'bevel':{
    const b=a/2;prism([[b,0],[1-b,0],[1,b],[1,1-b],[1-b,1],[b,1],[0,1-b],[0,b]]);break
   }
   case 'slant':loft([rect(0,0,W,0,D*(1-a/2)),rect(H,0,W,D*a/2,D)]);break;
   case 'tower':loft([rect(0),[[W/2,H,D/2]]]);break;
   case 'taper':loft([rect(0),rect(H,W*(1-a)/2,W*(1+a)/2,D*(1-a)/2,D*(1+a)/2)]);break;
   case 'prism':case 'hex':case 'oct':{
    const n=k==='hex'?6:k==='oct'?8:s.n;
    const poly=seq(n,i=>[Math.cos(2*pi*i/n),0,Math.sin(2*pi*i/n)]),{l,span}=bounds(poly);
    prism(poly.map(([x,,z])=>[(x-l[0])/span[0],(z-l[2])/span[2]]));break
   }
   case 'tube':case 'oval':case 'cone':case 'frustum':{
    const b=k==='cone'?0:k==='frustum'?a:1,d=k==='oval'?D:W;
    loft([oval(0,W,d),oval(H,b*W,b*d)]);
    analytic=pi*W*d*H*(1+b+b*b)/12;break
   }
   case 'semi':prism(seq(49,i=>[(1+Math.cos(i*pi/48))/2,Math.sin(i*pi/48)]));analytic=pi*W*D*H/4;break;
   case 'barrel':loft([oval(0,W,W,true),oval(D,W,W,true)]);analytic=pi*ra*ra*D;break;
   case 'sphere':case 'ell':case 'dome':case 'egg':case 'drop':{
    const t=k==='drop'?a:k==='egg'?.32:0;
    const u=t?2*t/(1+Math.sqrt(1+8*t*t)):0;
    const peak=Math.sqrt(1-u*u)*(1+t*u);
    const d=k==='ell'?D:W,h=['sphere','dome'].includes(k)?W:H;
    const ph=seq(41,i=>pi*(k==='dome'?i/80:i/40));
    if(t&&!ph.some(x=>Math.abs(x-Math.acos(-u))<1e-10))ph.push(Math.acos(-u));
    loft(ph.sort((a,b)=>b-a).map(angle=>{
     const x=Math.cos(angle),r=Math.sin(angle)*(1-t*x)/peak;
     return oval(h*(1+x)/2,W*r,d*r)
    }));
    analytic=pi*W*d*h/6*(1+t*t/5)/(peak*peak)*(k==='dome'?.5:1);break
   }
   case 'capsule':{
    check(H>W,'Для капсулы нужна высота больше диаметра.');
    const rounds=seq(21,i=>pi*i/40);
    loft([...rounds.map(x=>oval(ra*(1-Math.cos(x)),W*Math.sin(x),W*Math.sin(x))),
      ...rounds.reverse().map(x=>oval(H-ra*(1-Math.cos(x)),W*Math.sin(x),W*Math.sin(x)))]);
    analytic=pi*ra*ra*(H-W/3);break
   }
   default:throw Error('Форма не найдена.');
  }
  function prismXYZ(){loft([0,W].map(x=>[[x,0,0],[x,H,0],[x,0,D]]))}
  const m=body({v,f});
  if(analytic!=null)m.L=analytic/1e6;
  if(s.stretch){
   const scale=a=>a.map((x,i)=>x*s.stretch[i]);
   m.v=m.v.map(scale);m.span=scale(m.span);
   check(m.span.every(x=>x>=1&&x<=10000),'Растянутая полость должна быть в пределах 1…10000 мм.');
   m.L*=s.stretch.reduce((v,k)=>v*k,1)
  }
  return s.pad?slicePad(m,s):m;
 }

 function wave(mesh,s,c,sigmaOverride){
  const n=s.grid?48:32,{span,v,f}=mesh,M=Math.max(...span);
  const N=span.map(x=>Math.max(1,Math.round(n*x/M))),[nx,ny,nz]=N;
  check(Math.min(...N)>=4,'По тонкой оси меньше 4 ячеек. Уточните сетку или измените размеры.');
  const step=N.map((a,i)=>span[i]/a),[dx,dy,dz]=step,sx=nx+2,sz=sx*(ny+2),size=sz*(nz+2);
  const at=(i,j,k)=>1+sx+sz+i+sx*j+sz*k;
  const mask=new Uint8Array(size),cuts=Array.from({length:nx*ny},()=>[]);
  // Parallel +Z rays through cell centres with a sub-cell perturbation
  // to avoid shared edges when a diagonal coincides with a grid line.
  let budget=4e6;
  for(const [a,b,t] of f){
   const [x,y,z]=v[a], [u,r,w]=sub(v[b],v[a]),[h,q,g]=sub(v[t],v[a]),det=u*q-r*h;
   if(Math.abs(det)<1e-14)continue;
   const ix=Math.max(0,Math.floor(Math.min(x,x+u,x+h)/dx)),ex=Math.min(nx-1,Math.floor(Math.max(x,x+u,x+h)/dx));
   const iy=Math.max(0,Math.floor(Math.min(y,y+r,y+q)/dy)),ey=Math.min(ny-1,Math.floor(Math.max(y,y+r,y+q)/dy));
   budget-=(ex-ix+1)*(ey-iy+1);
   check(budget>=0,'Сетка STL слишком сложна. Упростите поверхность.');
   for(let j=iy;j<=ey;j++)for(let i=ix;i<=ex;i++){
    const X=(i+.500000013)*dx-x,Y=(j+.500000029)*dy-y;
    const A=(q*X-h*Y)/det,B=(u*Y-r*X)/det;
    if(A>=0&&B>=0&&A+B<=1)cuts[i+j*nx].push(z+A*w+B*g);
   }
  }
  let cells=0,first;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const hits=cuts[i+nx*j].sort((a,b)=>a-b);
   check(!(hits.length%2),'Неоднозначная граница. Проверьте замкнутость поверхности или смените сетку.');
   let a=0;
   for(let k=0;k<nz;k++){
    while(a<hits.length&&hits[a]<(k+.500000037)*dz)a++;
    if(a%2){first=at(i,j,k);mask[first]=1;cells++}
   }
  }
  check(cells>0,'Сетка не разрешает эту полость.');
  const offsets=[-1,1,-sx,sx,-sz,sz],indices=new Int32Array(cells);
  indices[0]=first;mask[first]=2;
  let m=1;
  for(let i=0;i<m;i++)for(const offset of offsets){
   const a=indices[i]+offset;
   if(mask[a]===1){indices[m++]=a;mask[a]=2}
  }
  check(m===cells,'На сетке есть изолированные участки воздуха. Проверьте узкие проходы и шаг.');
  const litres=cells*dx*dy*dz/1e6;
  check(Math.abs(litres/mesh.L-1)<.1,'Объём сетки расходится с объёмом оболочки на 10% или больше. Проверьте геометрию, пересечения и шаг.');
  const dt=.95/(c*Math.hypot(...step.map(h=>1/h))),[cx,cy,cz]=step.map(h=>(c*dt/h)**2);
  const diag=new Float64Array(size),initial=new Float64Array(size);
  const sigma=sigmaOverride??M/14;
  function marker(prefix){
   const target=['x','y','z'].map((k,j)=>s[prefix+k]*span[j]/100);
   const nearest=target.map((x,j)=>Math.min(N[j]-1,Math.floor(x/step[j])));
   const candidate=at(...nearest);
   if(mask[candidate]){
    const position=nearest.map((i,j)=>(i+.5)*step[j]);
    return {index:candidate,position,offset:Math.hypot(...sub(position,target))}
   }
   let best=Infinity,index,position;
   for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const z=at(i,j,k);if(!mask[z])continue;
    const X=(i+.5)*dx,Y=(j+.5)*dy,Z=(k+.5)*dz;
    const ds=(X-target[0])**2+(Y-target[1])**2+(Z-target[2])**2;
    if(ds<best){best=ds;index=z;position=[X,Y,Z]}
   }
   return {index,position,offset:Math.sqrt(best)}
  }
  const src=marker('s'),probe=marker('p');
  let edge=0;
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const a=at(i,j,k);if(!mask[a])continue;
   // Missing face = zero normal derivative, neighbouring ghost equals centre.
   diag[a]=2-.5*(cx*(mask[a-1]+mask[a+1])+cy*(mask[a-sx]+mask[a+sx])+cz*(mask[a-sz]+mask[a+sz]));
   const [x,y,z]=src.position;
   initial[a]=Math.exp(-(((i+.5)*dx-x)**2+((j+.5)*dy-y)**2+((k+.5)*dz-z)**2)/(2*sigma*sigma));
   if(offsets.some(b=>!mask[a+b]))edge=Math.max(edge,initial[a])
  }
  const pressure=new Float64Array(size),prev=new Float64Array(size);
  let u=pressure,b=prev,tick=0;
  const history=[];
  function reset(){
   tick=0;u.set(initial);b.fill(0);history.length=0;history.push(u[probe.index])
  }
  function advance(t){
   const goal=Math.max(0,Math.round(t/dt));
   if(goal<tick)reset();
   for(;tick<goal;tick++){
    for(let i=0;i<cells;i++){
     const a=indices[i];
     const v=diag[a]*u[a]+cx*(u[a-1]+u[a+1])+cy*(u[a-sx]+u[a+sx])+cz*(u[a-sz]+u[a+sz]);
     b[a]=tick?v-b[a]:v*.5;
    }
    const tmp=u;u=b;b=tmp;
    history.push(u[probe.index])
   }
   return u
  }
  reset();
  return {advance,reset,initial,at,mask,cells,N,span,step,dt,litres,src,probe,sigma,edge,history,get time(){return dt*tick},limit:c*100/Math.max(...step)}
 }
 return {catalog,check,clean,body,readSTL,inspect,extract,inside,dimensions,shape,wave,padKinds,padRadius,sub,dot,cross}
}

