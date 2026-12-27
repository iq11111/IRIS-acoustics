// IR-96. A bounded ISO 10303-21 reader for *planar* closed solids.
// Never replace a curve by its end chord and never add up an assembly.
const planarStep29=(()=>{
 const fail=msg=>{throw Error(msg)};
 function read(data,unit,T){
  if(!data.byteLength||data.byteLength>16*1024*1024)fail('STEP · до 16 МБ.');
  const raw=new TextDecoder().decode(data);
  if(!/^\s*ISO-10303-21\s*;/i.test(raw)||!/\bEND-ISO-10303-21\s*;/i.test(raw))fail('Ожидается текстовый STEP ISO 10303-21.');
  const src=raw.replace(/'(?:''|[^'])*'|\/\*[\s\S]*?\*\//g,v=>v[0]==="'"?"''":' ').toUpperCase();
  const defs=new Map(),lengths=new Set(),shells=[];
  const units={'.MILLI.':1,'.CENTI.':10,'$':1000};
  for(const entry of src.split(';')){
   if(!entry.trimStart().startsWith('#'))continue;
   const hit=entry.trim().match(/^#(\d+)\s*=\s*([A-Z_0-9]*)\s*\(([\s\S]*)\)$/);
   if(!hit||defs.size>=160000||hit[3].length>500000)fail('Проверьте структуру STEP или упростите модель.');
   const [,id,k,body]=hit;
   if(defs.has(id))fail('Повтор номера STEP #'+id);
   if(!k&&/\bLENGTH_UNIT\s*\(/.test(body)){
    const si=body.match(/\bSI_UNIT\s*\(\s*([^,\s]+)\s*,\s*\.METRE\.\s*\)/);
    if(si&&Object.hasOwn(units,si[1]))lengths.add(units[si[1]]);
    else if(/CONVERSION_BASED_UNIT/.test(body))lengths.add('manual');
    else fail('Неподдерживаемые единицы STEP.')
   }
   if(k==='CLOSED_SHELL')shells.push(id);
   defs.set(id,{k,body,refs:[...body.matchAll(/#(\d+)/g)].map(x=>x[1]),rev:/\.F\.\s*$/.test(body)})
  }
  if(!shells.length)fail('В STEP нет замкнутой оболочки CLOSED_SHELL. Закройте отверстия в САПР.');
  if(lengths.size>1)fail('В STEP разные единицы длины. Выполните экспорт в одной системе единиц.');
  if(shells.length>128)fail('Слишком много оболочек. Оставьте нужные тела в САПР.');
  const si=[...lengths][0],scale=typeof si==='number'?si:unit;
  if(![1,10,25.4,1000].includes(scale))fail('Проверьте единицы длины.');
  function entity(id,allowed){
   const e=defs.get(id);
   if(!e||!allowed.split(' ').includes(e.k))fail('STEP #'+id+' · '+(e?.k||'ссылка')+'. Поддерживаются плоские грани с прямыми рёбрами. Для кривых используйте STL.');
   return e
  }
  function shell(id){
   const faces=entity(id,'CLOSED_SHELL').refs;
   if(faces.length<4||faces.length>30000)fail('Нужно от 4 до 30 000 граней.');
   const v=[],f=[],index=new Map(),edges=new Map(),adj=[];
   const point=id=>{
    const d=entity(id,'CARTESIAN_POINT').body.match(/\(([^()]*)\)\s*$/);
    if(!d)fail('Ошибка координат STEP #'+id);
    const xyz=d[1].split(',').map(x=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?$/.test(x.trim())?Number(x)*scale:NaN);
    if(xyz.length!==3||!xyz.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e8))fail('Ошибка координат STEP #'+id);
    const key=xyz.join(',');
    if(!index.has(key))index.set(key,v.push(xyz)-1);
    return index.get(key)
   };
   function vertex(id){return point(entity(id,'VERTEX_POINT').refs[0])}
   function line(id){
    const oe=entity(id,'ORIENTED_EDGE'),edge=entity(oe.refs.at(-1),'EDGE_CURVE');
    let shape=entity(edge.refs[2],'LINE SURFACE_CURVE SEAM_CURVE');
    if(shape.k!=='LINE')entity(shape.refs[0],'LINE');
    const ends=edge.refs.slice(0,2).map(vertex);
    return oe.rev?ends.reverse():ends
   }
   function triangle(a,b,c){
    if(f.length>=30000)fail('Упростите STEP до 30 000 треугольников.');
    const i=f.length;f.push([a,b,c]);adj.push([]);
    for(const [x,y] of [[a,b],[b,c],[c,a]]){
     const key=Math.min(x,y)+'/'+Math.max(x,y);
     if(!edges.has(key)){edges.set(key,{i,x,y});continue}
     const other=edges.get(key);
     if(!other)fail('Больше двух граней на ребре STEP.');
     const flip=other.x===x;
     adj[i].push([other.i,flip]);adj[other.i].push([i,flip]);edges.set(key,null)
    }
   }
   let work=0;
   for(const faceId of faces){
    const face=entity(faceId,'FACE ADVANCED_FACE FACE_SURFACE');
    if(face.k!=='FACE')entity(face.refs.at(-1),'PLANE');
    if(face.refs.length!==(face.k==='FACE'?1:2))fail('Грань #'+faceId+' имеет отверстия. Загрузите замкнутое тело воздуха в STL.');
    const border=entity(face.refs[0],'FACE_OUTER_BOUND FACE_BOUND'),loop=entity(border.refs[0],'POLY_LOOP EDGE_LOOP');
    if(loop.refs.length<3||loop.refs.length>512||(work+=loop.refs.length**2)>3e6)fail('Упростите контур грани #'+faceId+'.');
    let ids;
    if(loop.k==='POLY_LOOP')ids=loop.refs.map(point);
    else{
     const path=loop.refs.map(line);
     if(path.some((a,i)=>a[1]!==path[(i+1)%path.length][0]))fail('Разрыв контура STEP на грани #'+faceId+'.');
     ids=path.map(e=>e[0])
    }
    if(ids.at(-1)===ids[0])ids.pop();
    if(ids.length<3||new Set(ids).size!==ids.length)fail('Повтор вершины STEP на грани #'+faceId+'.');
    const origin=v[ids[0]],vec=i=>T.sub(v[i],origin);
    let n=[0,0,0];
    for(let i=1;i<ids.length-1;i++){
     const c=T.cross(vec(ids[i]),vec(ids[i+1]));n=n.map((x,j)=>x+c[j])
    }
    const size=Math.hypot(...n);
    if(size<1e-8||ids.some(i=>Math.abs(T.dot(n,vec(i)))>size*1e-5))fail('Неплоская или вырожденная грань STEP #'+faceId+'.');
    const axis=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))),a=(axis+1)%3,b=(axis+2)%3;
    const turn=(i,j,k)=>Math.sign(n[axis])*((v[j][a]-v[i][a])*(v[k][b]-v[i][b])-(v[j][b]-v[i][b])*(v[k][a]-v[i][a]));
    // Ear clipping also handles non-convex, simple planar outlines.
    while(ids.length>3){
     const j=ids.findIndex((mid,i)=>{
      const first=ids[(i+ids.length-1)%ids.length],last=ids[(i+1)%ids.length];
      return turn(first,mid,last)>1e-9&&!ids.some(k=>k!==first&&k!==mid&&k!==last&&
        turn(first,mid,k)>=-1e-9&&turn(mid,last,k)>=-1e-9&&turn(last,first,k)>=-1e-9)
     });
     if(j<0)fail('Проверьте самопересечение на грани STEP #'+faceId+'.');
     triangle(ids[(j+ids.length-1)%ids.length],ids[j],ids[(j+1)%ids.length]);ids.splice(j,1)
    }
    triangle(...ids)
   }
   for(const e of edges.values())if(e)fail('Незамкнутое ребро STEP · XYZ '+v[e.x].join(' / ')+' — '+v[e.y].join(' / ')+' мм.');
   const signs=new Map([[0,false]]),stack=[0];
   while(stack.length){
    const i=stack.pop();
    for(const [j,rev] of adj[i]){
     const sign=rev!==signs.get(i);
     if(!signs.has(j)){signs.set(j,sign);stack.push(j)}
     else if(signs.get(j)!==sign)fail('Несогласованные грани STEP.')
    }
   }
   if(signs.size!==f.length)fail('Выберите одну связную полость STEP.');
   signs.forEach((rev,i)=>{if(rev)f[i].reverse()});
   return {v,f}
  }
  function select(index,walls){
   if(!Number.isInteger(index)||index<0||index>=shells.length)fail('Выберите полость STEP.');
   let m=shell(shells[index]);
   if(walls){
    if(shells.length!==2)fail('Для стенок нужны две вложенные оболочки. Для выбора одной укажите тело воздуха.');
    const other=shell(shells[1-index]),d=m.v.length;
    m={v:m.v.concat(other.v),f:m.f.concat(other.f.map(t=>t.map(x=>x+d)))}
   }
   const shape=T.body(T.extract(m,walls));
   if(!shape.span.every(v=>v>=1&&v<=10000))fail('Стороны полости от 1 мм до 10 м. Уточните единицы.');
   return {v:shape.v,f:shape.f,unit:scale,walls,step:true}
  }
  return {shells,scale,detected:typeof si==='number',select}
 }
 return {read}
})();

