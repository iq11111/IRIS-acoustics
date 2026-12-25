const Phasor15=(()=>{
'use strict';
const rad=Math.PI/180;
const mul=([a,b],[x,y])=>[a*x-b*y,a*y+b*x];
const polar=(amp,deg)=>{const x=rad*wrap(deg);return [amp*Math.cos(x),amp*Math.sin(x)]};
const mag=v=>Math.hypot(...v);
const wrap=x=>{const a=x-360*Math.ceil((x-180)/360);return Math.abs(a)<1e-10?0:a};
const arg=v=>mag(v)?wrap(Math.atan2(v[1],v[0])/rad):null;
const spl=a=>a>0?20*Math.log10(a/2e-5):null;
function number(x,a,b,name){
 if(!Number.isFinite(x)||x<a||x>b)throw RangeError(name+' от '+a+' до '+b+'.');
 return x;
}
const hz=f=>number(f,10,1000,'Частота, Гц');
const xyz=p=>({x:number(p?.x,-100,100,'X, м'),y:number(p?.y,-100,100,'Y, м'),z:number(p?.z,-100,100,'Z, м')});
const distance=(s,t)=>Math.hypot(s.x-t.x,s.y-t.y,s.z-t.z);
function validate(o){
 if(!o||!['box','demo','measure'].includes(o.mode)||!Array.isArray(o.src)||o.src.length<2||o.src.length>6)
  throw RangeError('Нужно от двух до шести когерентных источников.');
 const point=xyz(o.point);
 const src=o.src.map((s,i)=>{
  const u=xyz(s);
  if(distance(u,point)<.05)throw RangeError('От источника '+(i+1)+' до точки нужно не менее 5 см.');
  if(typeof s.inv!=='boolean')throw RangeError('Проверьте полярность источника.');
  return {...u,a:number(s.a,0,1000,'Давление, Па'),phi:number(s.phi,-360,360,'Фаза, °'),
   ms:number(s.ms,0,100,'Задержка, мс'),inv:s.inv,...geometry29(s)};
 });
 return {mode:o.mode,hz:hz(o.hz),speed:number(o.speed,300,380,'Скорость звука, м/с'),point,src,
  angle:number(o.angle,-80,80,'Угол, °'),dist:number(o.dist,.25,100,'Радиус, м')};
}
function defaults(p={},f=60){
 const src=[-.6,.6].map((x,i)=>({x,y:0,z:0,a:i?.8:1,phi:0,ms:0,inv:false}));
 return validate({mode:'demo',hz:f,src,point:{x:0,y:0,z:.8},speed:p.speed??343,angle:p.angle??0,dist:p.dist??1});
}
// Avoid turning floating-point residues, e.g. sin(π), into an SPL or phase.
// Relative to the sum of magnitudes, never to a fixed Pa threshold.
function sum(vs){
 let x=0,y=0,bound=0;
 for(const v of vs){x+=v[0];y+=v[1];bound+=mag(v)}
 if(!Number.isFinite(x+y+bound))throw RangeError('Ошибка комплексного давления.');
 const amp=Math.hypot(x,y);
 if(amp<=64*Number.EPSILON*bound)return {v:[0,0],amp:0,db:null,phase:null};
 return {v:[x,y],amp,db:spl(amp),phase:arg([x,y])};
}
const diff=(a,b)=>a==null||b==null?null:wrap(a-b);
function finish(f,parts){
 const total=sum(parts.map(t=>t.v));
 for(const r of parts){
  Object.assign(r,sum([r.v]));
  r.delta=diff(r.phase,parts[0].phase);
 }
 return {f,parts,...total,gain:total.db==null||parts[0].db==null?null:total.db-parts[0].db};
}

function geometry29(s){
 const a=s.curve29;
 if(!a)return {};
 if(!Array.isArray(a)||a.length<2||a.length>20000)throw RangeError('Требуется от 2 до 20 000 строк.');
 let prev=0;
 for(const row of a){
  if(!Array.isArray(row)||row.length!==3||!row.every(Number.isFinite))throw RangeError('Нужны три числа в каждой строке.');
  const [f,d,p]=row;
  if(f<=prev||f>1e6)throw RangeError('Частоты должны возрастать без повторов и быть положительными.');
  number(d,-300,260,'Уровень, дБ SPL');number(p,-1e7,1e7,'Угол, °');prev=f;
 }
 if(a.at(-1)[0]<=10||a[0][0]>=1000)throw RangeError('Нужны данные в полосе 10–1000 Гц.');
 return {curve29:a,active29:s.active29!==false,ref29:number(s.ref29??1,.01,100,'Расстояние замера, м'),to29:number(s.to29??1,.01,100,'До слушателя, м')};
}
function parse29(raw){
 if(!raw||raw.length>3000000)throw RangeError('Нужна таблица до 3 МБ.');
 const a=[];
 for(let [j,line] of raw.split(/\r\n?|\n/).entries()){
  line=line.trim().replace(/−/g,'-');
  if(!line)continue;
  if(/(?:dbfs|dbv|ohm|khz|кгц|дбфс|рад(?:иан)?\b|\brad\b)/i.test(line))throw RangeError('Нужны Гц, дБ SPL и градусы. Проверьте единицы.');
  if(/^(?:[*!#%]|\/\/)/.test(line)||(!a.length&&/^(freq|частот|гц|hz)/i.test(line)))continue;
  let cells=line.includes(';')?line.split(';'):line.includes('\t')?line.split('\t'):line.split(/\s+/);
  if(cells.length!==3 || cells.some(x=>x.endsWith(',')))cells=line.split(',');
  cells=cells.map(x=>x.trim().replace(',','.'));
  if(cells.length!==3||cells.some(x=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(x)))throw RangeError('Строка '+(j+1)+' · ожидались частота, дБ SPL и фаза.');
  a.push(cells.map(Number));
 }
 return geometry29({curve29:a}).curve29;
}
function measured29(o,summarise){
 const active=o.src.map((v,j)=>({...v,j})).filter(v=>v.curve29&&v.active29);
 if(!active.length)throw RangeError('Добавьте замер хотя бы одного открытого выхода.');
 const lo=Math.max(10,...active.map(v=>v.curve29[0][0])),hi=Math.min(1000,...active.map(v=>v.curve29.at(-1)[0]));
 if(!(hi>lo))throw RangeError('Для включённых выходов нет общей полосы. Проверьте кривые.');
 const probe=f=>{
  number(f,lo,hi,'Общая полоса, Гц');
  return finish(f,active.map(v=>{
   const a=v.curve29;let l=0,h=a.length-1;
   while(h>l+1){const m=(l+h)>>1;if(a[m][0]<=f)l=m;else h=m}
   const [f0,d0,p0]=a[l],[f1,d1,p1]=a[h],db=d0+(d1-d0)*Math.log(f/f0)/Math.log(f1/f0);
   const origin=p0+wrap(p1-p0)*(f-f0)/(f1-f0),r=v.to29,pol=v.inv?180:0,delay=-.36*f*v.ms,path=-360*f*(r-v.ref29)/o.speed;
   return {name:String.fromCharCode(65+v.j),r,origin,delay,path,pol,v:polar(2e-5*10**(db/20)*v.ref29/r,origin+delay+path+pol)};
  }));
 };
 const dt=Math.max(...active.map(v=>Math.abs((v.to29-v.ref29)/o.speed+v.ms*.001)));
 const grid=new Set([lo,hi]),n=Math.max(512,Math.ceil(dt*(hi-lo)*16));
 for(let j=1;j<n;j++)grid.add(lo+j*(hi-lo)/n);
 for(let j=1;j<513;j++){const f=10*100**(j/512);if(f>lo&&f<hi)grid.add(f)}
 for(const v of active){const a=v.curve29;for(let j=0;j<a.length;j+=Math.ceil(a.length/1200)){const f=a[j][0];if(f>lo&&f<hi)grid.add(f)}}
 return {range29:[lo,hi],probe,rows:[...grid].sort((a,b)=>a-b).map(f=>summarise(probe(f)))};
}
function demoPoint(o,f){
 return finish(f,o.src.map((s,i)=>{
  const r=distance(s,o.point),pol=s.inv?180:0,delay=-.36*f*s.ms;
  // A and phi describe the direct pressure at 1 m on the same reference
  // clock. Keep the residual propagation delay, never a second 1 m delay.
  const path=-360*f*(r-1)/o.speed;
  return {name:String.fromCharCode(65+i),r,origin:s.a?s.phi:null,path,delay,pol,
    v:polar(s.a/r,s.phi+delay+path+pol)};
 }));
}
function boxPoint(q,row){
 const {f,source13:s}=row;
 if(!s?.outputs15?.length)throw RangeError('Не удалось выделить излучающие выходы.');
 const rho=q.tsData?.bulk?q.tsData.bulk/(q.speed*q.speed):1.204;
 const a=finish(f,s.outputs15.map(({flow,kernel,leak},i)=>{
  const from=u=>mul([0,rho*f],u),origin=from(flow);
  const part={name:i&&q.activePR25?'ПИ '+i:i?(s.outputs15.length===2?'Порт':'Порт '+(s.outputs15[i].tubeId28||i)):q.activePR25?'Диффузор':'Диффузор*',
   origin:arg(origin),path:arg(kernel),delay:0,pol:0,v:mul(origin,kernel)};
  if(leak){
   part.leak=mul(from(leak),kernel);
   part.cone=mul(from([flow[0]-leak[0],flow[1]-leak[1]]),kernel);
  }
  return part;
 }));
 const err=Math.hypot(a.v[0]-s.pa[0],a.v[1]-s.pa[1]);
 if(err>1e-10*a.parts.reduce((n,r)=>n+r.amp,0)+1e-15)
  throw RangeError('Сумма выходов расходится с расчётом короба.');
 return a;
}
function summary(t){return {f:t.f,db:t.db,phase:t.phase,levels:t.parts.map(s=>s.db)}}
// Separate the cone from Small's lumped leakage term. Sum actual vent
// apertures at the listener, after each aperture's complex radiation kernel.
function listenerParts(q,row){
 const raw=boxPoint(q,row),[front,...vents]=raw.parts;
 if(!vents.length||!front.cone||!front.leak)throw RangeError('Нет данных для разделения выходов.');
 const port=sum(vents.map(a=>a.v));
 const out=finish(row.f,[
   {name:'Диффузор',v:front.cone},
   {name:q.activePR25?(vents.length===1?'ПИ':'ПИ ×'+vents.length):vents.length===1?'Порт':'Порты ×'+vents.length,v:port.v},
   {name:'Утечка',v:front.leak}
 ]);
 // Preserve the model's total including leakage. Relative near-zero tolerance
 // depends on the unsplit sources, even when two vent windows cancel.
 const bound=raw.parts.reduce((n,r)=>n+r.amp,0)+out.parts.reduce((n,r)=>n+r.amp,0);
 if(Math.hypot(raw.v[0]-out.v[0],raw.v[1]-out.v[1])>1e-12*bound+1e-15)
   throw RangeError('Проверка суммы давлений не пройдена.');
 return {...out,raw:raw.parts,v:raw.v,amp:raw.amp,phase:raw.phase,db:raw.db,
   gain:raw.db==null||out.parts[0].db==null?null:raw.db-out.parts[0].db};
}
function solve(data,project,detail=false){
 const summarise=t=>detail?{...summary(t),traces:t.parts.map(a=>({phase:a.phase,db:a.db}))}:summary(t);
 const o=validate(data);
 if(o.mode==='measure')return measured29(o,summarise);
 if(o.mode==='box'){
  if(!(project?.vent||project?.activePR25)||project.fold||project.horn)throw RangeError('Для этого режима нужен фазоинвертор с открытым портом.');
  const run=typeof simulate==='function'?simulate:require('./physics.js');
  const q={...project,dist:o.dist,angle:o.angle,source13:true,phasorTrace15:true,sourceHz13:undefined};
  const r=run(q);
  if(!(r.fb>0))throw RangeError('Порт перекрыт. В расчёте остался один излучатель.');
  const point=detail?listenerParts:boxPoint;
  const rows=r.rows.map(t=>summarise(point(q,t)));
  return {rows,fb:r.fb,limit:r.limitHz,probe:f=>point(q,run({...q,sourceHz13:hz(f)}).rows[0])};
 }
 // A fine linear supplement to the logarithmic sweep resolves delayed
 // sources. Keep arbitrary probes exact even between displayed samples.
 const dt=Math.max(...o.src.map(s=>Math.abs((distance(s,o.point)-1)/o.speed+s.ms*.001)));
 const n=Math.min(8192,Math.ceil(dt*990*8)),grid=[];
 for(let i=0;i<=512;i++)grid.push(10*100**(i/512));
 for(let j=1;j<n;j++)grid.push(10+j*990/n);
 grid.sort((a,b)=>a-b);
 return {rows:grid.filter((f,i)=>!i||f-grid[i-1]>1e-8).map(f=>summarise(demoPoint(o,f))),
  probe:f=>demoPoint(o,hz(f))};
}
return {defaults,validate,sum,solve,diff,wrap,parse29};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Phasor15;
