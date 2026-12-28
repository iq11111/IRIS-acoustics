const Environment15=(()=>{
 'use strict';
 const tau=2*Math.PI,db=x=>20*Math.log10(Math.max(1e-12,x));
 const fail=m=>{throw new RangeError(m)};
 const range=(x,a,b,msg)=>{
  if(!Number.isFinite(x)||x<a||x>b)fail(msg+' вне диапазона '+a+'…'+b+'.');
  return x;
 };
 const string=(x,n)=>typeof x==='string'?x.slice(0,n):'';
 function choice(x,options){
  if(x==null)return options[0];
  if(!options.includes(x))fail('Неизвестный вариант сравнения.');
  return x;
 }
 const enums={field:['ground','free'],import:['correction','cabin','reference']};
 function context(input){
  const o=input||{};
  return {mic:choice(o.mic,['driver','passenger','rear','custom']),
   install:choice(o.install,['trunk','seat','custom']),
   orientation:choice(o.orientation,['back','front','up','side']),
   notes:string(o.notes,240),signal:string(o.signal,65536),
   carDistance:range(o.carDistance??1,.1,15,'Расстояние в салоне'),
   refField:choice(o.refField,enums.field),refDistance:range(o.refDistance??1,.1,1000,'Опорное расстояние')};
 }
 function point(v,fallback,box){
  const [x,y,z]=['x','y','z'].map((k,i)=>range(v?.[k]??fallback[i],0,box[i],'Координата '+k));
  return {x,y,z};
 }
 function rectangle(config,c){
  const r=config||{};
  const w=range(r.w??4,1,50,'Ширина'),d=range(r.d??5,1,50,'Длина'),h=range(r.h??3,1,20,'Высота');
  const order=range(r.order??24,0,32,'Порядок отражений');
  if(!Number.isInteger(order))fail('Порядок отражений должен быть целым.');
  const alpha=r.alpha??Array(6).fill(.2);
  if(!Array.isArray(alpha)||alpha.length!==6)fail('Нужны коэффициенты поглощения шести поверхностей.');
  return {w,d,h,order,alpha:Array.from(alpha,a=>range(a,0,1,'Поглощение')),
   speed:range(r.speed??c,300,380,'Скорость звука в комнате'),
   source:point(r.source??r.sources?.[0],[w*.24,d*.17,Math.min(.4,h)],[w,d,h]),
   listener:point(r.listener,[w*.45,d*.65,Math.min(1.15,h)],[w,d,h]),
   rt60:r.decay==='alpha'&&!(r.rt60>=.05&&r.rt60<=20) ? .4 : range(r.rt60??.4,.05,20,'RT60'),
   decay:choice(r.decay??(r.rt60==null?'alpha':'rt60'),['alpha','rt60']),
   reflections:r.reflections!==false};
 }
/*@iris:room*/ function spaceRoom(s){
  if(s==null)return null;
  // Reuse the polygon, roof and current RT60, but never add extra
  // enclosures or transfer their gain, delay or polarity to this one.
  if(!s.sources?.length||!s.listener||!Array.isArray(s.poly)||s.poly.length<3||s.poly.length>128)
   fail('Проверьте контур, выбранную колонку и микрофон.');
  const w=range(s.w,1,50,'Ширина'),d=range(s.d,1,50,'Длина'),h=range(s.h,1,20,'Высота');
  const roof=choice(s.roof,['flat','shed','gable']),rise=range(s.rise??0,.1-h,30-h,'Подъём');
  const box=[w,d,h+(roof==='flat'?0:Math.max(0,rise))];
  function xyz(v){
   if(!v||![v.x,v.y,v.z].every(Number.isFinite))fail('Проверьте координаты комнаты.');
   return point(v,null,box);
  }
  const F=typeof Floor14==='undefined'?require('./floor14'):Floor14;
  const floor=s.floor?F.settings(s.floor):null;
  return {w,d,h,roof,rise,ridge:range(s.ridge??.5,.001,.999,'Конёк'),
   poly:s.poly.map(v=>[range(v?.[0]??v?.x,0,w,'X угла'),range(v?.[1]??v?.y,0,d,'Y угла')]),
   sources:[{...xyz(s.sources[0]),enabled:true,gain:0,phase:0,delay:0,invert:false}],
   listener:xyz(s.listener),speed:range(s.speed??343,300,380,'Скорость звука'),
   rt60:range(s.rt60??.4,.05,20,'RT60'),quality:s.quality===1?1:0,floor};
 }
/*@iris:end*//*@iris:car*/ function record(x,kind){
  if(x==null)return null;
  if(x.unit!=null&&x.unit!==(kind==='correction'?'dB':'dB SPL'))
   fail('Единицы измерения не соответствуют назначению файла.');
  if(x.kind!==kind||!x.conditions||!Array.isArray(x.points)||!x.points.length||x.points.length>100000)
   fail('Проверьте тип файла, точки и условия замера.');
  let prev=0;
  const points=Array.from(x.points,p=>{
   if(!(p?.f>prev&&Number.isFinite(p.f))||!Number.isFinite(p.db))fail('Проверьте частоты и уровни замера.');
   prev=p.f;
   return {f:p.f,db:p.db};
  });
  if(points[0].f>300||points.at(-1).f<10)fail('Нет данных для графика 10–300 Гц.');
  return {kind,name:string(x.name,180),conditions:context(x.conditions),points,
   min:points[0].f,max:points.at(-1).f,unit:kind==='correction'?'dB':'dB SPL'};
 }
/*@iris:end*/ const defaults={car:'off',carLength:3,carVolume:3,leakHz:0,carDistance:1,mic:'driver',
  install:'trunk',orientation:'back',refField:'ground',refDistance:1,notes:'',
  cabin:null,correction:null,reference:null};
 // Compare supplied keys recursively. A new key is never considered neutral.
 function match(value,expected){
  if(value===expected)return true;
  if(!value||!expected||typeof value!=='object'||typeof expected!=='object')return false;
  if(Array.isArray(value)!==Array.isArray(expected)||Array.isArray(value)&&value.length!==expected.length)return false;
  return Object.keys(value).every(k=>Object.hasOwn(expected,k)&&match(value[k],expected[k]))
 }
 function needsRoom(e,defaultRoom){
  return !!e&&(!!e.useSpace||e.space!=null||e.room!=null&&!match(e.room,defaultRoom()))
 }
 function needsCar(e){
  return !!e&&Object.keys(defaults).some(k=>Object.hasOwn(e,k)&&e[k]!==defaults[k])
 }
 function dependencies(x){
  const required={};
  if(needsRoom(x,()=>rectangle(null,x.speed??343)))required['room.legacy']=1;
  if(needsCar(x))required['cabin.legacy']=1;
  return required
 }
 const included=new Set([/*@iris:room*/'room.legacy',/*@iris:end*//*@iris:car*/'cabin.legacy',/*@iris:end*/]);
 function settings(input){
  const x=input||{},speed=range(x.speed??343,300,380,'Скорость звука');
  for(const id of Object.keys(dependencies(x)))if(!included.has(id))fail('Нужен модуль '+id);
  const out={...context(x),speed,outdoor:choice(x.outdoor,['free','ground']),
   distance:range(x.distance??1,.1,1000,'Расстояние от излучателя'),
   sourceHeight:range(x.sourceHeight??0,0,100,'Высота источника'),
   micHeight:range(x.micHeight??0,0,100,'Высота микрофона'),
   room:rectangle(x.room,speed),space:/*@iris:room*/spaceRoom(x.space)??/*@iris:end*/null,useSpace:!!x.useSpace,
   car:choice(x.car,['off','estimate','correction','difference']),
   carLength:range(x.carLength??3,1,12,'Длина салона'),
   carVolume:range(x.carVolume??3,.5,50,'Объём воздуха в салоне'),
   leakHz:range(x.leakHz??0,0,100,'Частота утечки')};
  for(const k of enums.import)out[k]=/*@iris:car*/record(x[k],k)??
    /*@iris:end*/null;
  return out;
 }
/*@iris:car*/ // REW exports: quoted CSV, whitespace, TSV and decimal comma TXT.
 // https://www.roomeqwizard.com/REWhelp.pdf#page=122 (trace A/B).
 function columns(s){
  if(s.includes(';'))return s.split(';');
  if(s.includes('\t'))return s.split(/\t+/);
  if(/,\s+/.test(s))return s.split(/,\s+/);
  if(/\s/.test(s)&&!/"\s*,/.test(s))return s.split(/\s+/);
  if(!s.includes('"'))return s.split(',');
  let quote=false,idx=0;const cols=[];
  for(let i=0;i<s.length;i++){
   if(s[i]==='"')quote=!quote;
   else if(!quote&&s[i]===','){cols.push(s.slice(idx,i));idx=i+1}
  }
  cols.push(s.slice(idx));return cols;
 }
 function parse(text,kind,name='',config=null){
  if(!enums.import.includes(kind))fail('Укажите назначение файла.');
  if(typeof text!=='string'||text.includes('\0')||text.length>16000000)fail('Ожидается текст REW TXT или CSV до 16 МБ.');
  const points=new Map(),relative=kind==='correction';
  let line=0,heading=false,phase=false,units=null;
  const issue=t=>fail('Строка '+line+'. '+t);
  function numeric(s){
   s=s.trim().replace(/^"([^"]*)"$/,'$1').trim().replace(',','.');
   if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)||!Number.isFinite(Number(s)))
    issue('Ожидалось число. Проверьте десятичные знаки и разделители.');
   return Number(s);
  }
  const wrong='Не добавляйте дБ SPL как поправку. Загрузите два замера или их отношение в дБ.';
  for(const m of text.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)){
   if(!m[0])break;
   let s=m[0].trim().replace(/\u2212/g,'-');
   if(++line>300000||s.length>16384)issue('Слишком большой экспорт. Ограничьте диапазон.');
   if(!s)continue;
   if(!/^"?[+\-.,\d]/.test(s)){
    const title=s.replace(/^(?:[#*%!/]+\s*)+/,'').replace(/["']/g,'').toLowerCase().trim();
    if(/^(?:impedance|thiele|distortion|time\s*\(|impulse response|rt60\b|импеданс)/.test(title))
     issue('Нужны частоты в Гц и уровни в дБ.');
    if(relative&&/^(?:spl\s+(?:data|measurement)|ачх\s+в\s+дб\s+spl)/.test(title))issue(wrong);
    if(/^(?:freq(?:uency)?|hz|khz|f)(?![a-z])|^(?:частота|к?гц)(?![а-яё])/.test(title)&&
       !/^freq(?:uency)?\s+(?:step|range|resolution|spacing)\b/.test(title)){
     if(heading||points.size)issue('На один файл нужен один график.');
     if(/khz|кгц|ohm|ом\b|импеданс|dbfs|dbv|dbu|дбфс|percent|%|impedance|ω/.test(title))
      issue('Проверьте единицы. Нужны Гц и дБ.');
     const absolute=/spl|узд|звуков\w*\s+давлен/.test(title);
     const gain=/correction|transfer|gain|ratio|поправ|усилен|передаточ|delta|дельта|dbr/.test(title);
     if(relative&&absolute)issue(wrong);
     if(!relative&&gain&&!absolute)issue('Для разности нужны два уровня SPL одной калибровки.');
     const at=title.search(/spl|db|дб|gain|поправ|correction|узд/),ph=title.search(/phase|фаз|°|degrees/);
     if(at<0||ph>=0&&ph<at)issue('Порядок колонок — Гц, дБ и необязательно фаза.');
     heading=true;phase=ph>=0;units=absolute?'absolute':gain?'gain':'db';
     continue;
    }
    if(/^[#*%!/]/.test(s))continue;
    if(points.size||heading||/^(nan|inf|n\/a)\b/.test(title))issue('Повреждённая строка данных.');
    continue;
   }
   s=s.replace(/\s(?:#|\/\/|\*).*/,'').trim();
   const parts=columns(s);
   if(parts.length<2||parts.length>3||parts.length===3&&!phase&&heading&&!s.includes('.')&&/^\d+,\d+,\d+$/.test(s))
    issue('Нужны две колонки и необязательно фаза. При десятичной запятой используйте табуляцию или точку с запятой.');
   const f=numeric(parts[0]),v=numeric(parts[1]);
   if(parts.length===3&&parts[2].trim())numeric(parts[2]);
   if(f===0&&!points.size)continue;
   if(f<=0)issue('Частота должна быть положительной.');
   if(points.has(f)&&points.get(f)!==v)issue('Два уровня на одной частоте.');
   points.set(f,v);
   if(points.size>100000)issue('Свыше 100 000 точек. Сузьте диапазон в REW.');
  }
  if(!points.size)fail('Нет точек АЧХ.');
  if(relative&&!heading)fail('Укажите единицы поправки в заголовке, например «Freq(Hz) Correction(dB)». '+wrong);
  const data=Array.from(points,([f,db])=>({f,db})).sort((x,y)=>x.f-y.f);
  if(relative&&units!=='gain')fail('Укажите явно назначение второй колонки, например «Correction(dB)». '+wrong);
  if(data[0].f>300||data.at(-1).f<10)fail('Нет данных для графика 10–300 Гц.');
  return record({kind,name,conditions:context(config),points:data},kind);
 }

 function sample(file,f){
  const a=file.points;
  if(f<file.min||f>file.max)return null;
  let l=0,r=a.length-1;
  while(r-l>1){
   const m=(l+r)>>1;
   if(a[m].f<f)l=m;else r=m;
  }
  if(f===a[l].f)return a[l].db;
  if(f===a[r].f)return a[r].db;
  return a[l].db+(a[r].db-a[l].db)*Math.log(f/a[l].f)/Math.log(a[r].f/a[l].f);
 }
/*@iris:end*/ function reference(field,distance){
  // Conversion of the actual measurement reference to the 2π 1 m axis.
  return db((field==='free' ? .5 : 1)/distance);
 }
/*@iris:car*/ function cabin(s,out){
  if(s.car==='off')return ()=>0;
  if(s.car==='estimate'){
   out.warnings.push('Оценка салона применима много ниже первой продольной моды. В этой области давление принято одинаковым во всём объёме. Направление, место микрофона и кузовные резонансы не учтены.');
   // Lumped air compliance V/(rho*c²), with a parallel leak. Divide by
   // the 1 m half-space monopole pressure rho*f*U for the SAME flow U.
   return f=>f>=out.carLimit?null:db(s.speed*s.speed/(tau*s.carVolume*f*Math.hypot(f,s.leakHz)));
  }
  const pair=s.car==='difference',data=pair?[s.cabin,s.reference]:[s.correction];
  if(data.some(x=>!x)){
   out.warnings.push(pair?'Нужны два замера с общей калибровкой, в салоне и в опорном поле.':'Загрузите измеренную поправку в дБ.');
   return ()=>null;
  }
  const min=Math.max(...data.map(x=>x.min)),max=Math.min(...data.map(x=>x.max));
  if(min>max){
   out.warnings.push('Диапазоны замеров не пересекаются.');
   return ()=>null;
  }
  const current=JSON.stringify(context(s));
  if(data.some(x=>JSON.stringify(x.conditions)!==current)){
   out.warnings.push('Условия замера изменились. Верните условия файла или импортируйте замер для текущего положения и сигнала. Поправка отключена.');
   return ()=>null;
  }
  out.measured={min,max};
  if(min>10||max<300)out.warnings.push('Вне полосы замера АЧХ салона не рассчитана. Экстраполяции нет.');
  const ref=reference(s.refField,s.refDistance);
  return f=>{
   if(f<min||f>max)return null;
   return (pair?sample(s.cabin,f)-sample(s.reference,f):sample(s.correction,f))+ref;
  };
 }
/*@iris:end*//*@iris:room*/ // The measured box response is added AFTER the propagation calculation.
 // Cache the pressure transfer, never the driver's actual signal or level.
 const spaceCache=new Map();
 function roomCurve(s,freq,out){
  let a;
  if(s.useSpace){
   if(!s.space)fail('Сначала укажите контур комнаты и одну колонку.');
   const wave=typeof RoomWave14==='undefined'?require('./room-wave14'):RoomWave14;
   const floor=typeof Floor14==='undefined'?require('./floor14'):Floor14;
   const space={...s.space},band=freq.filter(f=>f>=20&&f<=200);
   if(!band.length)fail('Для произвольной комнаты нужны частоты в полосе 20–200 Гц.');
   if(space.floor)space.rt60=floor.rt(space,space.floor).rt60;
   const key=JSON.stringify([space,band]);
   a=spaceCache.get(key);
   if(!a){
    a=wave.solve(space,band,{field:false,quality:space.quality});
    if(spaceCache.size>=3)spaceCache.delete(spaceCache.keys().next().value);
    spaceCache.set(key,a);
   }
   out.rt60=a.rt60;
   out.schroeder=2000*Math.sqrt(a.rt60/a.volume);
   out.limitHz=a.limitHz;
   out.spacePeaks=a.peaks.map(p=>({...p}));
   out.warnings.push('Комната по контуру рассчитана в полосе 20–200 Гц. Максимумы передачи зависят от положения колонки и слушателя.');
  }else{
   const R=typeof Room9==='undefined'?require('./room9'):Room9;
   const M=typeof Modes11==='undefined'?require('./modes11'):Modes11;
   const r={...s.room,sources:[s.room.source]},manual=r.decay==='rt60';
   const info=M.room(r,manual?r.rt60:null);
   if(manual)r.alpha=Array(6).fill(info.alpha);
   a=R.simulate({rows:freq.map(f=>({f,spl:0,phase:0}))},r);
   out.roomOrder=a.order;
   out.modes=a.modes;
   out.modeCount=a.modeCount;
   out.rt60=info.rt60;
   out.schroeder=info.schroeder;
   out.alpha=r.alpha.slice();
   if(!r.reflections||!r.order)out.warnings.push('В комнате учтён только прямой звук. RT60 и моды приведены для справки.');
  }
  out.roomDistance=a.distances[0];
  out.warnings.push(...a.warnings);
  return new Map(a.rows.map(x=>[x.f,x.db]));
 }
/*@iris:end*/ function solve(base,config=null){
  const s=settings(config),input=Array.isArray(base)?base:base?.rows;
  if(!Array.isArray(input))fail('Нет опорной АЧХ короба в полупространстве на 1 м.');
  const a=input.filter(x=>x&&x.f>=10&&x.f<=300);
  if(!a.length||a.length>4096||a.some((x,i)=>!Number.isFinite(x.f)||!Number.isFinite(x.spl)||(i&&x.f<=a[i-1].f)))
   fail('Нужны от 1 до 4096 точек АЧХ с возрастающей частотой 10–300 Гц.');
  const out={rows:[],conditions:context(s),warnings:[],modes:[],spacePeaks:[],roomDistance:null,roomOrder:null,
   modeCount:0,rt60:null,schroeder:null,measured:null/*@iris:car*/,carLimit:s.speed/(2*s.carLength)/*@iris:end*/};
  const R=s.distance,hs=s.sourceHeight,hm=s.micHeight,valid=R>=Math.abs(hs-hm)-1e-12;
  if(!valid)out.warnings.push('Прямой путь короче разности высот. Увеличьте расстояние для расчёта отражения от земли.');
  if(R<.5)out.warnings.push('Ближе 50 см точечный источник может плохо описывать реальный короб.');
  const D=Math.sqrt(R*R+4*hs*hm),gainFree=reference('free',R)/*@iris:car*/,gain=cabin(s,out)/*@iris:end*/;
/*@iris:room*/  let transfer;
  try{transfer=roomCurve(s,a.map(x=>x.f),out)}
  catch(err){
   if(!(err instanceof RangeError))throw err;
   out.warnings.push('Комната не рассчитана. '+err.message);
   transfer=new Map();
  }
/*@iris:end*/  for(const {f,spl} of a){
   const phi=tau*f*(D-R)/s.speed;
   const gainGround=!valid?null:D===R?reference('ground',R):
    db(.5*Math.hypot(1/R+Math.cos(phi)/D,Math.sin(phi)/D));
   const gainOutdoor=s.outdoor==='ground'?gainGround:gainFree;
    /*@iris:room*/const gainRoom=transfer.get(f)??null;/*@iris:end*//*@iris:car*/const gainCar=gain(f);/*@iris:end*/
   const add=g=>g===null?null:spl+g;
   out.rows.push({f,base:spl,free:add(gainFree),ground:add(gainGround),outdoor:add(gainOutdoor),
      /*@iris:room*/room:add(gainRoom),gainRoom,/*@iris:end*//*@iris:car*/car:add(gainCar),gainCar,/*@iris:end*/gainFree,gainGround,gainOutdoor});
  }
  return out;
 }
 return {dependencies,settings,solve/*@iris:car*/,parse/*@iris:end*/};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Environment15;

;
/* IR-22. Coherent, RMS pressure vectors with the exp(+jωt) convention.
   T. Smyth, Fundamentals of Audio, Acoustics and Sound, UCSD, p. 15.
   The project view observes the existing Small/Rayleigh solver in physics.js.
   No reconstruction from SPL and no length-to-phase shortcut for a vent. */
