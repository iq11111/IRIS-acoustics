// IRIS 19 · folded quarter-wave cabinet. No network or filesystem I/O.
// Parent supplies the same Maze geometry, simulateLine solver and clean
// defaults used by the interactive app. Node and Worker are static bundles.
function createQW19({Maze,simulateLine,base}){
 const obj=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
 const num=(description,minimum,maximum,def)=>({type:'number',minimum,maximum,description,...(def==null?{}:{default:def})});
 const str=(description,n=200)=>({type:'string',minLength:1,maxLength:n,description});
 const verify={source:str('Источник и условия, ссылка или дата измерения',700),verified:{type:'boolean',description:'Подтверждено владельцем по его измерениям. Для агента всегда false.',default:false}};
 const driver=obj({
  name:str('Модель, ревизия, подключение катушек',120),
  fs:num('Fs, Гц',1,2000),qes:num('Qes',.01,100),qms:num('Qms',.01,300),
  vas:num('Vas, л',.001,10000),re:num('Re в выбранной схеме, Ом',.01,500),sd:num('Sd, см²',1,10000),
  le:num('Le, мГн',0,100),xmax:num('Xmax в одну сторону, мм',0,150),pe:num('Pe, Вт',0,50000),
  diam:num('Внешний Ø фланца, мм',20,1300),cut:num('Вырез Ø, мм',0,1300),
  flange:num('Толщина фланца, мм',.01,650),depth:num('Монтажная глубина от наружной плоскости, мм',5,1000),disp:num('Вытеснение внутри корпуса при наружном монтаже, л',0,600),
  ventMin:num('Минимальный зазор за керном, мм',0,500),ventDia:num('Вентиляция керна Ø, мм. 0 при отсутствии',0,300),
  ...verify
 },['name','fs','qes','qms','vas','re','sd','diam','depth']);
 const vehicle=obj({
  name:str('Автомобиль и год выпуска',120),
  width:num('Минимум между арками и обшивкой, мм',100,5000),
  height:num('Доступная высота с учётом закрытия двери, мм',100,5000),
  depth:num('Доступная глубина до двери с учётом наклона спинки, мм',100,5000),
  accessDepth:num('Доступная глубина с запасом на полный ход крышки подпола, мм',100,5000),
  sideGap:num('Минимальный боковой запас на сторону, мм',0,500,10),
  topGap:num('Запас сверху, мм',0,500,10),
  frontGap:num('Зона перед фасадом включая решётку и полный ход динамика, мм',0,500,40),
  rearGap:num('Запас за коробом, мм',0,500,10),
  mouthGap:num('Минимум от бокового выхода до препятствия, мм. Дополнительно проверяется площадь отвода',0,1500),
  ...verify
 },['width','height','depth','accessDepth']);
 const validation=obj({key:str('Ключ рассчитанного варианта из report.key',1800),source:str('Ссылка на сопоставимый эталон или замер и условия сверки',700),lineHz:num('Первый максимум входного акустического импеданса, Гц',10,1000),toleranceHz:num('Допустимое отклонение для этой проверки, Гц',0,100)},['key','source','lineHz','toleranceHz']);
 const schema=obj({driver,vehicle,t:num('Фактическая толщина листа, мм',3,90,18),kerf:num('Ширина пропила, мм',0,15,3.2),
  goal:num('Целевой первый максимум входного импеданса канала, Гц',10,200,35),
  low:num('Полоса сравнения от, Гц',10,300,30),high:num('Полоса сравнения до, Гц',11,500,80),
  volts:num('Максимальный синус до фильтров, В RMS',.01,500,20),
  airlimit:num('Порог пиковой скорости в устье, м/с',1,150,17),
  loss:num('Оценка потерь при 100 Гц, дБ/м',0,10,.35),
  hp:num('ФВЧ Баттерворта, Гц. 0 выключен',0,1000,0),lp:num('ФНЧ Баттерворта, Гц. 0 выключен',0,1000,0),
  rs:num('Сопротивление цепи, Ом',0,50,.1),speed:num('Скорость звука, м/с',300,380,343),validation
 },['driver','vehicle']);
 const sample={
  driver:{name:'Учебный динамик 15″',fs:29,qes:.46,qms:5.7,vas:92,re:3.4,sd:810,le:1.75,xmax:13,pe:650,diam:390,flange:6,cut:354,depth:187,disp:4.7,ventDia:23,ventMin:28,source:'Синтетический пример. Данные не относятся к реальному динамику.',verified:false},
  vehicle:{name:'Контрольный габарит',width:1160,height:524,depth:930,accessDepth:740,sideGap:12,topGap:12,frontGap:55,rearGap:12,source:'Условные габариты, не измерение автомобиля.',verified:false},
  t:18,kerf:3.2,goal:35,low:30,high:80,volts:20,airlimit:17,loss:.35,hp:20,lp:0,rs:.1,speed:343
 };
 const rd=(x,n=4)=>Number(x.toFixed(n)),up=x=>Math.ceil(x-1e-8),dn=x=>Math.floor(x+1e-8);
 const f=(x,n=1)=>Number.isFinite(x)?String(rd(x,n)).replace('.',','):'—';
 const labels={driver:'Динамик',vehicle:'Багажник',validation:'Сверка'};
 function clean(v){
  const read=(raw,s,label)=>{
   if(s.type==='object'){
    if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error(label+' · нужен объект.');
    if(Object.keys(raw).some(k=>!Object.hasOwn(s.properties,k)))throw Error(label+' · неизвестное поле.');
    const out={};
    for(const [k,item] of Object.entries(s.properties)){
     let u=Object.hasOwn(raw,k)?raw[k]:undefined;
     if(u===undefined){
      if(s.required.includes(k))throw Error(label+' · не заполнено '+(labels[k]||item.description||k)+'.');
      continue
     }
     out[k]=read(u,item,labels[k]||item.description||k)
    }return out
   }
   if(s.type==='number'&&(!Number.isFinite(raw)||raw<s.minimum||raw>s.maximum))throw Error(label+' · нужно число от '+s.minimum+' до '+s.maximum+'.');
   if(s.type==='string'&&(typeof raw!=='string'||raw.trim().length<1||raw.length>s.maxLength||/[\x00-\x1f\x7f]/.test(raw)))throw Error(label+' · проверьте текст.');
   if(s.type==='boolean'&&typeof raw!=='boolean')throw Error('Для подтверждения используйте true или false.');
   return typeof raw==='string'?raw.trim():raw
  };
  return read(v,schema,'Запрос ЧВ')
 }
 function defaults(s){return Object.fromEntries(Object.entries(s.properties).filter(([k,v])=>v.default!==undefined).map(([k,v])=>[k,v.default]))}
 function setup(raw){
  const input=clean(raw),o={...defaults(schema),...input},d=o.driver,v={...defaults(vehicle),...o.vehicle};
  if(d.sd>Math.PI*d.diam**2/400||d.cut>=d.diam)throw Error('Sd или диаметр выреза противоречат внешнему диаметру фланца.');
  if(o.high-o.low<5)throw Error('Задайте полосу сравнения шириной от 5 Гц.');
  if(v.accessDepth>v.depth)throw Error('Глубина с открытым подполом превышает общую доступную глубину.');
  if(o.hp&&o.lp&&o.lp<=o.hp)throw Error('Частота ФНЧ должна быть выше ФВЧ.');
  const t=o.t,flange=d.flange??6,minPole=Math.max(16,d.ventMin||0,(d.ventDia||0)/4);
  const front=Math.max(v.frontGap,flange+(d.xmax||0));
  const limits={
   maxW:rd(Math.min(3000,v.width-v.sideGap-Math.max(v.sideGap,v.mouthGap||0))),maxH:rd(Math.min(3000,v.height-v.topGap)),
   maxD:rd(Math.min(3000,Math.min(v.depth,v.accessDepth)-front-v.rearGap)),
   minW:Math.max(100,rd(d.diam+2*t+8)),minH:Math.max(100,rd(d.diam+2*t+8)),
   minFirst:rd(Math.max(10,d.depth-t+minPole)),minPole,front,low:o.low,high:o.high,goal:o.goal,volts:o.volts,airlimit:o.airlimit
  };
  const frame={...base,fold:'qw',free:false,boards:[],walls:[],stiffeners:[],horn:false,vent:false,slot:false,rib:false,brace:0,ratio:1,flare:'flat',
   name:d.name,source:(d.source||'Источник динамика не задан').slice(0,240),project:('ЧВ · '+d.name+' · '+(v.name||'Багажник')).slice(0,120),est:'Проект ЧВ · оценка. Перед раскроем проверьте замеры и чертёж.',
   fs:d.fs,qms:d.qms,qes:d.qes,re:d.re,vas:d.vas,sd:d.sd,le:d.le??0,xmax:d.xmax??0,pe:d.pe??0,diam:d.diam,cut:d.cut??0,depth:d.depth,driverDepth:d.depth,flange,
   disp:d.disp??0,ventMin:d.ventMin??0,ventDia:d.ventDia??0,t,goal:o.goal,volts:o.volts,airlimit:o.airlimit,speed:o.speed,loss:o.loss,hp:o.hp,lp:o.lp,rs:o.rs,
   qw19:{input}
  };
  const warnings=[
   'Низкочастотная модель линии IRIS. Сравнение в 1 м на оси фасада, без передаточной функции салона, влияния обшивки и нагрузки на боковой выход.',
   'Подпол проверяется по свободному прямоугольнику, который должен оставаться доступным при полном ходе крышки. Проверьте проход через дверь, наклон спинки, крепления и зазоры на месте.',
   'Вход ограничен по известным Xmax, Pe и скорости в устье. Локальные струи на поворотах, нагрев во времени и клиппинг здесь не рассчитаны.'
  ],blocked=[];
  if(!d.verified||!d.source)blocked.push('Не подтверждены размеры и параметры динамика с источником.');
  if(!v.verified||!v.source)blocked.push('Не подтверждены замеры багажника и ход крышки с источником.');
  if([v.source,d.source,d.name,v.name].some(s=>s&&/синтетич|учебны|условны|пример данных|контрольный габарит/i.test(s)))blocked.push('Учебный пример. Для изготовления нужны реальные данные.');
  if(!d.cut)blocked.push('Нужен диаметр выреза.');
  if(!d.flange)blocked.push('Толщина фланца неизвестна. Принято 6 мм для эскиза.');
  if(!d.xmax)blocked.push('Xmax неизвестен. Предел по ходу не проверен.');
  if(!d.pe)blocked.push('Pe неизвестна. Предел по мощности не проверен.');
  if(d.disp==null)blocked.push('Вытеснение неизвестно. В эскизе вычет динамика 0 л.');
  if(d.ventDia==null||d.ventDia>0&&!d.ventMin)blocked.push('Нужно уточнить вентиляцию керна и зазор до перегородки.');
  if(input.kerf==null||input.t==null)blocked.push('Уточните фактическую толщину листа и ширину пропила.');
  if(d.le==null)warnings.push('Le неизвестна, реактивность катушки не учтена.');
  if(d.ventDia==null||!d.ventMin)warnings.push('Используется проектный запас за магнитом от '+f(minPole)+' мм. Это не паспортное значение.');
  if(!d.pe||!d.xmax)warnings.push('Нет части пределов динамика. Нельзя подтвердить допустимую мощность или предельную громкость.');
  if(input.volts==null)warnings.push('Оценка при верхней границе 20 В RMS. Проверьте предел усилителя.');
  return {input,o,v,d,t,limits,frame,warnings,blocked}
 }
 function checkEdits(s,p){
  if(!p||typeof p!=='object'||p.fold!=='qw'||p.free||p.horn||p.vent||p.stiffeners?.length||p.brace!==0||p.dims||p.tsData||p.thermal!=='cold'||p.blMode!=='baseline'||p.isobaric!=='single'||p.mount!=='front'||p.refVolume>=0)throw Error('Поддерживается базовый ЧВ с поперечными перегородками и одной головкой наружного монтажа. Пересоберите проект.');
  for(const k of ['name','fs','qes','qms','vas','re','sd','le','xmax','pe','diam','cut','depth','driverDepth','flange','disp','ventMin','ventDia','t','speed','airlimit','goal','rs','angle','dist']){
   if(p[k]!==s.frame[k])throw Error('Изменились исходные данные «'+k+'». Обновите ввод и повторите подбор.');
  }
  for(const [k,min,max] of [['w',100,3000],['h',100,3000],['d',60,3000],['x',0,3000],['y',0,3000],['volts',.01,500],['hp',0,1000],['lp',0,1000],['loss',0,10]]){
   if(!Number.isFinite(p[k])||p[k]<min||p[k]>max)throw Error('Проверьте поле '+k+'.');
  }
  if(p.hp&&p.lp&&p.hp>=p.lp)throw Error('Проверьте срезы ФВЧ и ФНЧ.');
  if(!Array.isArray(p.walls)||p.walls.length<1||p.walls.length>7||p.walls.some(b=>!b||!Number.isFinite(b.z)||!Number.isFinite(b.gap)))throw Error('Неверные перегородки.');
 }
 function inspect(s,p){
  const {v,limits:L,t}=s,{w,h,d,x,y,diam}=p,H=h-2*t;
  if(w>L.maxW+.0001)throw Error('Корпус шире доступного места между арками.');
  if(h>L.maxH+.0001)throw Error('Превышена высота с зазором.');
  if(d>L.maxD+.0001)throw Error('Превышена глубина с запасом на открытие подпола.');
  if(Math.min(x,w-x,y,h-y)<t+diam/2+4-.0001)throw Error('Фланец заходит на стык панелей или не оставляет 4 мм.');
  const g=Maze.structure(p);
  if(g.lanes[0].width<L.minFirst-1e-6||g.clear<L.minPole-1e-6)throw Error('Недостаточная глубина перед магнитом или зазор у вентиляции.');
  if(x-t>=g.segs[0].len-.1)throw Error('Ось динамика находится на повороте канала.');
  if(g.net<=0||g.segments.some(seg=>seg.area<.2*p.sd||seg.len<=0))throw Error('Недостаточно места для рабочего сечения канала.');
  const out=g.lanes.at(-1),mouthMin=Math.max(v.sideGap,v.mouthGap||0,.5*Math.min(out.width,H));
  const room=v.width-w;if(room+1e-6<mouthMin+v.sideGap)throw Error('Сбоку не хватает свободного места для выхода ЧВ.');
  const mouthGap=Math.max(room/2,mouthMin),left=g.mouth.x===0?mouthGap:room-mouthGap;
  const fit={left:rd(left),right:rd(room-left),front:L.front,rear:rd(v.depth-L.front-d),top:rd(v.height-h),access:rd(v.accessDepth-L.front-d-v.rearGap),depthUsed:rd(L.front+d+v.rearGap),pole:rd(g.clear),mouthMin:rd(mouthMin),mouthGap:rd(mouthGap),mouthSide:g.mouth.x===0?'left':'right'};
  return {g,fit}
 }
 function score(s,p,z){
  const {g,fit}=z,{o}=s,r=simulateLine(p,g),lineHz=r.lineHz;
  if(!(lineHz>0))throw Error('Первый максимум входного импеданса линии не определён.');
  const limitHz=Math.min(r.limitHz,500*p.speed/Math.max(p.h-2*p.t,...g.lanes.map(l=>l.width),...p.walls.map(b=>b.gap)));
  if(o.high>limitHz)throw Error('Верхняя граница полосы выше оценки применимости модели.');
  let exc=0,air=0,power=0,heat=0,minSpl=Infinity,maxSpl=-Infinity,lowHz=Infinity,highHz=0;
  let before=null;
  for(const a of r.rows){
   const f=a.f;if(f>limitHz)break;
   const watts=a.power/p.re*a.z*Math.cos(a.zPhase*Math.PI/180);
   heat=Math.max(heat,a.power);power=Math.max(power,watts);exc=Math.max(exc,a.exc);air=Math.max(air,a.air);
   if(f>=o.low&&f<=o.high){
    minSpl=Math.min(minSpl,a.spl);maxSpl=Math.max(maxSpl,a.spl);lowHz=Math.min(lowHz,f);highHz=f
   }
   if(before)for(const edge of [o.low,o.high])if(before.f<edge&&f>=edge){
    const spl=before.spl+(a.spl-before.spl)*Math.log(edge/before.f)/Math.log(f/before.f);
    minSpl=Math.min(minSpl,spl);maxSpl=Math.max(maxSpl,spl)
   }
   before=a
  }
  if(![minSpl,maxSpl,exc,air,power,heat].every(Number.isFinite)||highHz<lowHz)throw Error('Недостаточная частотная сетка для выбранной полосы.');
  const bounds=[['Вход',Math.min(p.volts,o.volts)/p.volts],['Скорость в устье',p.airlimit/air]];
  if(p.xmax)bounds.push(['Xmax',p.xmax/exc]);
  if(p.pe)bounds.push(['Pe',Math.sqrt(p.pe/Math.max(power,heat))]);
  const [limiter,k]=bounds.sort((a,b)=>a[1]-b[1])[0],volts=k===1?p.volts:Math.floor(p.volts*k*1e4+1e-9)/1e4;
  if(!(volts>=.01))throw Error('Допустимое напряжение ниже 0,01 В. Пересмотрите пределы.');
  const gain=volts/p.volts,shift=20*Math.log10(gain),err=Math.abs(Math.log(lineHz/o.goal));
  const area=Math.min(...g.segments.map(a=>a.area)),ripple=maxSpl-minSpl;
  const metrics={lineHz,quarter:r.quarter,lengthMm:r.lengthMm,net:g.net,lanes:g.lanes.length,area,minSpl:minSpl+shift,maxSpl:maxSpl+shift,ripple,exc:exc*gain,air:air*gain,power:power*gain*gain,heat:heat*gain*gain,volts,limitHz,score:minSpl+shift,limiter,match:Math.abs(lineHz/o.goal-1)<=.1};
  return {params:p,metrics,fit,err}
 }
 function status(s,a){
  const {params:p,metrics:m}=a,z=s.o.validation;
  const key=JSON.stringify(['qw19',...['w','h','d','t','x','y','speed','loss','sd','disp','diam','depth','cut','ventDia','ventMin','flange','fs','qes','qms','vas','re','le','xmax','pe','hp','lp','volts','rs','airlimit'].map(k=>p[k]),...p.walls.map(b=>[b.z,b.gap])]);
  const blocked=s.blocked.slice(),warnings=s.warnings.slice(),geometricReady=!blocked.length;
  let discrepancy=null;
  if(!z)blocked.push('Нужна сверка первой моды линии с измерением или валидированным эталоном.');
  else if(z.key!==key)blocked.push('Сверка относится к другому варианту. Повторите после изменений.');
  else{
   discrepancy=m.lineHz-z.lineHz;
   if(Math.abs(discrepancy)>z.toleranceHz)blocked.push('Отклонение первой моды '+f(discrepancy,2)+' Гц превышает допуск '+f(z.toleranceHz,2)+' Гц.');
   if(/пример|условны|синтетич/i.test(z.source))blocked.push('Учебная кривая не подтверждает реальную настройку.');
  }
  if(m.volts<p.volts-1e-6)blocked.push('Заданная амплитуда превышает предел. Уменьшите сигнал до '+f(m.volts,3)+' В RMS или ниже.');
  if(!m.match)warnings.push('Первая мода отличается от цели более чем на 10 %. Проверьте другой габарит или сечение.');
  if(!m.match)blocked.push('Целевая частота не достигнута в пределах ±10 %.');
  if(m.volts<s.o.volts-1e-5)warnings.push('Сигнал снижен до '+f(m.volts,3)+' В RMS с учётом ограничений.');
  const cutReady=!blocked.length;
  const stamp=cutReady?'Сверка частоты пройдена · проверьте сборку и допуски':geometricReady?'Раскрой макета · требуется проверка звучания':'Эскиз · размеры не подтверждены · не пускать в раскрой';
  return {key,blocked,warnings,cutReady,geometricReady,discrepancy,stamp}
 }
 const fail=(e,s)=>({ok:false,issues:[e.message||String(e)],warnings:s?.warnings||[],tested:0,rejected:{},candidates:[],limits:s?.limits||null,cutReady:false,geometricReady:false,blocked:s?.blocked||[]});
 function search(raw){
  let s;
  try{
   s=setup(raw);
   const {v,o,t,frame:q,limits:L}=s,issues=[],rejected={},seen=new Set(),cases=[],buckets=[];
   const reject=why=>{rejected[why]=(rejected[why]||0)+1};
   if(L.maxW<L.minW)throw Error('Для фланца нужна ширина от '+f(L.minW)+' мм без боковых зазоров.');
   if(L.maxH<L.minH)throw Error('Для фланца нужна высота от '+f(L.minH)+' мм без верхнего зазора.');
   if(L.maxD<L.minFirst+3*t+10)throw Error('Не хватает глубины при открытом подполе даже для двух ходов. Проверьте ориентацию корпуса.');
   const heights=[...new Set([up(L.minH),dn(L.maxH),dn((L.maxH+L.minH)/2)])].filter(h=>h>=L.minH&&h<=L.maxH);
   let tested=0;
   function attempt(q){
    const id=[q.w,q.h,q.d,q.x,...q.walls.flatMap(b=>[b.z,b.gap])].join('/');
    if(seen.has(id)||tested>=192)return;
    seen.add(id);
    try{
     const z=inspect(s,q);tested++;
     const a=score(s,q,z);cases.push(a);return a;
    }catch(e){reject(e.message)}
   }
   for(let lanes=2;lanes<=8;lanes++)for(const h of heights){
    const H=h-2*t,room=L.maxD-(lanes+1)*t,minLane=up(Math.max(10,q.sd*100*.2/H));
    const maxLane=dn(Math.min(room/lanes,(room-up(L.minFirst))/(lanes-1)));
    if(maxLane<minLane){reject('Недостаточная глубина для '+lanes+' ходов.');continue}
    const maxScale=maxLane*H/(100*q.sd),sMax=Math.min(2.4,maxScale);
    const scales=[...new Set([sMax,Math.min(1.05,.72*sMax),Math.min(1.38,.86*sMax),Math.min(.78,.55*sMax)].map(r=>Math.max(minLane,Math.min(maxLane,dn(100*r*q.sd/H)))))];
    for(const lane of scales){
     const first=Math.max(up(L.minFirst),lane),ratio=Math.min(6,Math.max(.1,lane*H/(q.sd*100)));
     const x=up(t+q.diam/2+6),y=rd(h/2,3);
     let proto={...q,h,x,y,ratio,exitSide:lanes%2?'right':'left',exitW:lane,loss:o.loss};
     let seed;
     try{seed=Maze.preset(proto,lanes-1)}catch{}
     // Equal-clear-width lanes with the first widened for motor clearance.
     // Recompute walls from finished widths rather than rounding centrelines
     // independently (also handles half-mm centre coordinates).
     let head=t;proto.walls=[];
     for(let i=0;i<lanes-1;i++){
      const dz=i?lane:first;head+=dz;
      const gap=i===0?Math.max(lane,Math.round((first+lane)/2)):lane;
      proto.walls.push({z:rd(head+t/2),gap});head+=t;
     }
     proto.d=rd(head+lane+t);proto.exitZ=rd(head+lane/2);
     const mouth=Math.max(v.mouthGap||0,.5*Math.min(lane,H),v.sideGap);
     const maxW=dn(Math.min(L.maxW,v.width-mouth-v.sideGap)),minW=up(Math.max(L.minW,2*t+q.diam+12,2*t+proto.walls[0].gap+lane+5));
     if(maxW<minW){reject('Недостаточно места для устья или перекрытия перегородок.');continue}
     const near=u=>Math.max(minW,Math.min(maxW,Math.round(u)));
     const w0=near(seed?.w||maxW);
     let g;try{g=Maze.structure({...proto,w:w0})}catch(e){reject(e.message);continue}
     const root=w0+(q.speed*250/q.goal-g.length)/lanes;
     const widths=[near(root*.94),near(root*1.03)];
     if(widths[0]===widths[1]&&Math.abs(root/widths[0]-1)>.38){reject('Длина пути далека от цели при '+lanes+' ходах.');}
     // Try every physically fitting topology once, including a nearest
     // out-of-tolerance result instead of claiming the requested frequency.
     buckets.push({proto,widths,root,near,lanes,delta:Math.abs(root-widths[0])/widths[0]})
    }
   }
   buckets.sort((a,b)=>a.delta-b.delta);
   for(const a of buckets){
    const {proto,widths}=a;
    const c=attempt({...proto,w:widths[0]});if(c)a.first=c;
   }
   for(const {proto,widths,first,near,lanes} of buckets){
    if(!first||first.err>.35)continue;
    const w=near(first.params.w+(first.metrics.lengthMm*(first.metrics.lineHz/o.goal-1))/lanes);
    attempt({...proto,w:w===widths[0]?widths[1]:w})
   }
   function compare(a,b){
    if(a.metrics.match!==b.metrics.match)return a.metrics.match?-1:1;
    if(!a.metrics.match)return a.err-b.err||b.metrics.score-a.metrics.score;
    return b.metrics.minSpl-a.metrics.minSpl||a.metrics.ripple-b.metrics.ripple||a.err-b.err;
   }
   // Refine tap position and usable width around the best discrete layouts.
   for(const a of [...cases].sort(compare).slice(0,7)){
    const p=a.params;
    for(const dt of [0,.16,.32]){
     const x=rd(p.x+dt*Math.max(0,p.w-2*p.x),1);
     for(const dx of [-.04,0,.04]){
      const w=Math.round(p.w*(1+dx));if(w<L.minW||w>L.maxW)continue;
      attempt({...p,x,w})
     }
    }
   }
   const candidates=[];
   cases.sort(compare);
   for(const a of cases){
    const p=a.params;
    if(candidates.some(b=>p.w===b.params.w&&p.h===b.params.h&&p.d===b.params.d&&a.metrics.lanes===b.metrics.lanes))continue;
    p.volts=a.metrics.volts;
    const {cutReady,geometricReady,stamp,blocked,key}=status(s,a);
    p.est=stamp+'. Первая мода '+f(a.metrics.lineHz,2)+' Гц. Проверка только в рамках замеров.';
    candidates.push({params:p,metrics:a.metrics,fit:a.fit,geometricReady,cutReady,stamp,blocked,key});
    if(candidates.length>=5)break
   }
   const warnings=s.warnings.slice();
   if(!candidates.length)issues.push('Допустимые варианты не найдены в этой сетке. Проверьте размеры и причины отсева.');
   else{
    const a=cases[0];
    warnings.push(...status(s,a).warnings.slice(s.warnings.length),...s.blocked);
    warnings.push('Перебор 2–8 ходов. При попадании в ±10 % цели выше вариант с большим минимумом SPL по полосе. Вне допуска выше ближайшая частота. Глобальный максимум не доказан.');
   }
   return {ok:candidates.length>0,issues,warnings,limits:L,tested,rejected,candidates}
  }catch(e){return fail(e,s)}
 }
 function report(input,params){
  let s;
  try{
   s=setup(input);checkEdits(s,params);
   const p={...s.frame};
   for(const k of ['w','h','d','x','y','volts','hp','lp','loss'])p[k]=params[k];
   p.walls=params.walls.map(({z,gap})=>({z,gap}));
   const z=inspect(s,p),a=score(s,p,z),state=status(s,a);
   return {ok:true,issues:[],...state,metrics:a.metrics,fit:a.fit,limits:s.limits,...drawings(s,p,z,state)}
  }catch(e){return fail(e,s)}
 }
 function drawings(s,p,z,state){
  const {w,h,d,t,x,y,diam,cut,walls}=p,{g,fit}=z,W=w-2*t,H=h-2*t,D=d-2*t;
  const left=fit.mouthSide==='left',end=walls.at(-1).z+t/2,mouth=d-t-end,kerf=s.o.kerf;
  const name=left?'Левая':'Правая',other=left?'Правая':'Левая';
  const parts=[];
  function panel(id,name,a,b,qty,note,extra={}){
   parts.push({id,name,a:rd(a),b:rd(b),qty,t,kerf,note,...extra})
  }
  panel('A','Фасад',w,h,1,cut?'Вырез Ø '+f(cut,3)+' мм. Центр X '+f(x,3)+' и Y '+f(y,3)+' мм от левого верхнего угла':'Вырез не определён. Уточнить до раскроя',{cut:cut||null,x,y});
  panel('B','Задняя стенка',w,h,1,'Снаружи');
  panel('C','Верх и дно',w,D,2,'Между фасадом и задней стенкой');
  panel('D',other+' боковина',D,H,1,'Полная, между дном и крышкой');
  panel('E',name+' боковина',end-t,H,1,'До устья. Оставить проём '+f(mouth,3)+' × '+f(H,3)+' мм сзади');
  walls.forEach((v,i)=>{
   const x0=i%2?t+v.gap:t;
   panel('P'+(i+1),'Перегородка '+(i+1),W-v.gap,H,1,
    'К '+(i%2?'правой':'левой')+' стенке. Z оси '+f(v.z,3)+' мм. Зазор '+f(v.gap,3)+' мм',
    {x:rd(x0),z:rd(v.z),gap:rd(v.gap),side:i%2?'right':'left'});
  });
  const cleanText=v=>String(v??'').replace(/"/g,'""'),attr=v=>'"'+cleanText(v)+'"';
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  // All notes and labels below are constants or finite dimensions only.
  const table=[
   ['IRIS 19 · ЧВ',state.stamp],['Чистовые размеры, мм','Пропил между деталями '+f(kerf,3)+' мм. Не добавлять к размеру детали.'],
   ['Начало координат','Слева сверху на фасаде. X вправо, Y вниз, Z вглубь. Стыки в торец.'],
   ['Корпус',f(w,3)+' × '+f(h,3)+' × '+f(d,3)+' мм','Устье '+(left?'слева':'справа')],
   ['ID','Деталь','Кол-во','A мм','B мм','Толщина мм','Пропил мм','X мм','Y мм','Z оси мм','Ø мм','Зазор мм','Примечание'],
   ...parts.map(a=>[a.id,a.name,a.qty,a.a,a.b,t,kerf,a.x,a.y,a.z,a.cut,a.gap,a.note])
  ];
  const csv='\ufeff'+table.map(row=>row.map(v=>attr(typeof v==='number'?f(v,4):v)).join(';')).join('\r\n')+'\r\n';
  const k=Math.min(480/w,330/Math.max(h,d)),width=w*k,height=h*k,depth=d*k;
  const q=n=>rd(n,3),ink='#102f45',muted='#465f6e',blue='#0e6586',green='#00776a',orange='#a84f0d';
  const text=(x,y,v,color=ink,size=16,align='start',bold=false)=>'<text x="'+q(x)+'" y="'+q(y)+'" fill="'+color+'" font-size="'+size+'" text-anchor="'+align+'" font-weight="'+(bold?'700':'400')+'">'+esc(v)+'</text>';
  const line=(x,y,x2,y2,c=ink,dots=false,thick=1)=>'<line x1="'+q(x)+'" y1="'+q(y)+'" x2="'+q(x2)+'" y2="'+q(y2)+'" stroke="'+c+'" stroke-width="'+thick+'"'+(dots?' stroke-dasharray="6 4"':'')+'/>';
  const rect=(x,y,a,b,fill,stroke=ink)=>'<rect x="'+q(x)+'" y="'+q(y)+'" width="'+q(a)+'" height="'+q(b)+'" fill="'+fill+'" stroke="'+stroke+'"/>';
  const dim=(x,y,a,v)=>line(x,y,x+a,y,muted)+line(x,y-5,x,y+5,muted)+line(x+a,y-5,x+a,y+5,muted)+text(x+a/2,y-6,v,muted,15,'middle',true);
  const dimV=(x,y,a,v)=>'<g transform="translate('+q(x)+' '+q(y+a)+') rotate(-90)">'+dim(0,0,a,v)+'</g>';
  const xF=307-width/2,yF=338-height/2,xT=893-width/2,yT=338-depth/2,px=xF+x*k,py=yF+y*k;
  const svgH=826+parts.length*31;
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="'+svgH+'" viewBox="0 0 1200 '+svgH+'" role="img" aria-label="IRIS 19. ЧВ. Фасад, план и ведомость"><g font-family="Segoe UI,Arial,sans-serif">'+
   rect(0,0,1200,svgH,'white','none')+rect(0,0,1200,83,ink,'none')+
   text(30,35,'IRIS   19     /     Четвертьволновой короб    ·    '+f(w,3)+' × '+f(h,3)+' × '+f(d,3)+' мм','white',24,'start',true)+
   text(30,65,state.stamp,state.cutReady?'#7ce4d0':'#ffc27b',17,'start',true)+
   text(34,116,'01     Фасад снаружи',ink,18,'start',true)+text(630,116,'02     Сверху без крышки  ·  фасад выше',ink,18,'start',true)+
   line(600,110,600,598,'#c7d7e3')+dim(xF,yF-18,width,'W  '+f(w,3))+dimV(xF-16,yF,height,'H  '+f(h,3))+
   rect(xF,yF,width,height,'#f3f8fa')+rect(xF+k*t,yF+k*t,width-2*k*t,height-2*k*t,'white','#c7d7e3')+
   '<circle cx="'+q(px)+'" cy="'+q(py)+'" r="'+q(k*diam/2)+'" fill="#dbf0f3" stroke="'+blue+'" stroke-width="2"/>'+
   (cut?'<circle cx="'+q(px)+'" cy="'+q(py)+'" r="'+q(k*cut/2)+'" fill="white" stroke="'+orange+'" stroke-width="2"/>':'')+
   line(xF,py,xF+width,py,muted,true)+line(px,yF,px,yF+height,muted,true)+line(px-7,py,px+7,py,ink,false,2)+line(px,py-7,px,py+7,ink,false,2)+
   text(34,542,'Центр от левого верхнего угла    X '+f(x,3)+'    Y '+f(y,3),ink,16,'start',true)+
   text(34,569,'Фланец Ø '+f(diam,3)+' мм',blue)+text(280,569,cut?'Вырез Ø '+f(cut,3)+' мм':'Вырез не подтверждён',orange,16,'start',true)+
   text(34,593,'Монтаж снаружи. Крепёж по шаблону динамика.',muted,15)+
   dim(xT,yT-18,width,'W  '+f(w,3))+dimV(xT-16,yT,depth,'D  '+f(d,3));
  const stock=(x,y,a,b,c='#d9e6ee')=>rect(xT+x*k,yT+y*k,a*k,b*k,c);
  svg+=stock(0,0,w,t)+stock(0,d-t,w,t)+stock(0,t,t,left?end-t:D)+stock(w-t,t,t,left?D:end-t)+
   line(xT+x*k,yT,xT+x*k,yT+p.depth*k,orange,true,1.7);
  walls.forEach((m,i)=>{
   const b=parts[5+i];
   svg+=stock(b.x,m.z-t/2,b.a,t,'#c4e7de');
   if(t*k>=10)svg+=text(xT+(b.x+b.a/2)*k,yT+m.z*k+3,b.id,ink,10,'middle',true)
  });
  svg+='<polyline points="'+g.path.map(a=>q(xT+a.x*k)+','+q(yT+a.z*k)).join(' ')+'" fill="none" stroke="'+blue+'" stroke-width="1.8" stroke-dasharray="5 4"/>';
  const ex=xT+g.mouth.x*k,ez=yT+g.mouth.z*k,sign=left?-1:1;
  svg+=line(ex,ez,ex+sign*17,ez,green,false,2.4)+line(ex+sign*10,ez-4,ex+sign*17,ez,green,false,2.4)+line(ex+sign*10,ez+4,ex+sign*17,ez,green,false,2.4)+
   text(630,542,'Устье '+(left?'слева':'справа')+'    '+f(mouth,3)+' × '+f(H,3)+' мм',green,16,'start',true)+
   text(630,569,'Оси Z от наружной стороны фасада. Путь '+f(g.length,1)+' мм.',ink,15)+
   text(630,593,'За керном '+f(g.clear,2)+' мм. Сбоку у выхода '+f(fit.mouthGap,2)+' мм.',muted,15)+
   rect(26,614,1148,34,'#e1eff3','none')+text(38,637,'ID',ink,15,'start',true)+text(101,637,'Деталь',ink,15,'start',true)+text(348,637,'Шт.',ink,15,'start',true)+text(420,637,'Чистовой размер, мм',ink,15,'start',true)+text(629,637,'Установка',ink,15,'start',true);
  parts.forEach((a,i)=>{
   const y=670+31*i;
   const note=a.z?'X '+f(a.x,3)+'    Z '+f(a.z,3)+'    Зазор '+f(a.gap,3)+'    К '+(a.side==='left'?'левой стенке':'правой стенке'):a.id==='A'?'По виду 01':a.note;
   svg+=text(38,y,a.id,blue,15,'start',true)+text(101,y,a.name,ink,15)+text(362,y,a.qty,ink,15,'middle')+text(420,y,f(a.a,4)+' × '+f(a.b,4),ink,15)+text(629,y,note,muted,14)+line(28,y+9,1174,y+9,'#d7e3eb')
  });
  const bottom=680+parts.length*31;
  svg+=text(34,bottom,'Материал '+f(t,3)+' мм. Стыки в торец. Пропил '+f(kerf,3)+' мм учитывайте между деталями, размеры деталей не увеличивайте.',ink,16,'start',true)+
   text(34,bottom+30,'Перегородки идут от дна до крышки. X — начало слева. Z — ось толщины, от фасада вглубь. Пунктир — осевая линия канала.',muted,15)+
   text(34,bottom+57,'Установка между арками. Зазоры слева и справа '+f(fit.left,2)+' / '+f(fit.right,2)+' мм. Дополнительный запас до зоны доступа в подпол '+f(fit.access,2)+' мм.',muted,15)+
   text(34,bottom+84,'Схема для проверки размеров, не шаблон 1:1 и не программа ЧПУ. Сверьте проём багажника, крепёж и траекторию крышки.',orange,15)+
   line(34,bottom+100,1166,bottom+100,'#d7e3eb')+text(34,bottom+125,state.stamp,ink,15,'start',true)+'</g></svg>';
  return {parts,csv,svg}
 }

 return {schema,sample,clean,search,report};
}

const QW19=createQW19({Maze,simulateLine,base});
