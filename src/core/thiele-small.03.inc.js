 const fields={
 re:['Re','Ом',3,.01,500,'Активное сопротивление в модели при замере'],
 zmin:['Zmin','Ом',3,.01,5000,'Минимум модуля импеданса за резонансным пиком'],
 fmin:['fmin','Гц',1,1,1e5,'Частота минимума импеданса'],
 f3z:['f3 · Z','Гц',1,1,1e5,'На восходящей ветви |Z| = √2 × Zmin'],
 le:['Le(f3)','мГн',3,0,100,'Эффективная индуктивность на частоте f3 импеданса'],
 dd:['Dd','см',3,.1,120,'Эффективный диаметр излучения, не диаметр фланца'],
 sd:['Sd','см²',2,1,10000,'Эффективная площадь поршня'],
 fs:['Fs','Гц',3,1,2000,'Резонанс головки в свободном воздухе'],
 qms:['Qms','',4,.01,300,'Механическая добротность'],
 qes:['Qes','',4,.01,100,'Электрическая добротность'],
 qts:['Qts','',4,.001,100,'Полная добротность'],
 fts:['Fts','Гц',2,.01,1e6,'Fs / Qts. Для EBP используется Qes'],
 lp:['Lp','дБ',2,-20,150,'Чувствительность 1 Вт / 1 м в полупространстве'],
 mms:['Mms','г',3,.001,5e4,'Подвижная масса с присоединённым воздухом'],
 cms:['Cms','мм/Н',6,.000001,1e3,'Гибкость подвеса'],
 rms:['Rms','кг/с',4,.00001,1e5,'Механические потери'],
 vas:['Vas','л',3,.001,10000,'Эквивалентный объём'],
 bl:['Bℓ','Тл·м',4,.0001,500,'Силовой фактор в малом сигнале'],
 eff:['Eta','%',4,.000001,100,'Опорный КПД в процентах']};
 const core=['fs','qes','qms','vas','re','sd','le'];
 const modes={area:['sd','dd'],mass:['mms','cms','vas'],damping:['qms','rms'],electric:['qes','bl','qts','fts','eff','lp']};
 function check(k,v){
  const [name,u,,lo,hi]=fields[k];
  if(!Number.isFinite(v)||v<lo||v>hi)throw Error(name+' вне диапазона '+lo+' … '+hi+' '+u+'. Проверьте единицы.');
  return v
 }
 function air(q){return q.tsData?.bulk?q.tsData.bulk/(q.speed??343)**2:1.204}
 function branch(q,omega){
  const t=q.tsData;
  if(!t?.fit)return [q.re,omega*(q.le??0)/1000];
  const [r,x]=fitter.at(t.fit,omega),k=q.le/t.raw.le; // acousticPair scales Le and all blocked branches equally
  return [q.re+k*r,k*x]
 }
 function free(q,f){
  const w=tau*f,ws=tau*q.fs,x=q.qms*(w/ws-ws/w),z=q.re*q.qms/q.qes/(1+x*x);
  const a=branch(q,w);
  return Math.hypot(a[0]+z,a[1]-z*x)
 }
 // Locate extrema independently from the fitting routine. Used for the constant-Le comparison.
 function landmarks(q){
  const fn=f=>free(q,f);
  let a=q.fs,b=a*1.04,c=b*1.04;
  for(let i=0;i<320&&c<2e5;i++){
   if(fn(a)>fn(b)&&fn(b)<fn(c)){
    for(let j=0;j<52;j++){const h=(c-a)/3;if(fn(a+h)<fn(c-h))c-=h;else a+=h}
    const fmin=(a+c)*.5,zmin=fn(fmin),lim=zmin*Math.SQRT2;
    a=fmin;c=2*a;while(fn(c)<lim&&c<1e6)c*=2;
    if(fn(c)<lim)return {fmin,zmin};
    for(let j=0;j<54;j++){b=(a+c)/2;if(fn(b)<lim)a=b;else c=b}
    return {fmin,zmin,f3z:(a+c)/2}
   }
   a=b;b=c;c*=1.04
  }
  return {}
 }
 let lastKey='',lastFit=null;
 function fitCached(input){
  const key=JSON.stringify(input);if(key===lastKey)return lastFit;
  const r=fitter.fit(input);lastKey=key;return lastFit=r
 }
 function solve(input,opt={},speed=343){
  if(!(speed>=300&&speed<=380))throw Error('Проверьте скорость звука.');
  const raw={},choices={},used=new Set(),problems=[];
  for(const k in fields)if(input[k]!=null)raw[k]=check(k,input[k]);
  const pick=(group,fallback)=>{
   const key=opt[group]||'auto',order=modes[group];
   if(key!=='auto'&&!order.includes(key))throw Error('Неверный выбор опорной величины.');
   choices[group]=key;
   const source=key==='auto'?order.find(k=>raw[k]>0):key;
   if(!source&&fallback)return null;
   if(!source||!raw[source])throw Error('Укажите '+(source?fields[source][0]:order.map(k=>fields[k][0]).join(' или '))+'.');
   used.add(source);return source
  };
  if(!raw.re)throw Error('Укажите Re при температуре замера.');
  used.add('re');const re=raw.re,le=raw.le??0;
  if('le' in raw)used.add('le');
  const sd=pick('area')==='sd'?raw.sd:pi*raw.dd**2/4,S=sd/1e4;
  let fs=raw.fs;
  if(fs)used.add('fs');
  else if(raw.mms&&raw.cms){fs=1000/(tau*Math.sqrt(raw.mms*raw.cms));used.add('mms');used.add('cms')}
  else if(raw.fts&&raw.qts){fs=raw.fts*raw.qts;used.add('fts');used.add('qts')}
  else throw Error('Нужны Fs либо пара Mms и Cms.');
  const w=tau*fs,c=speed,source=pick('mass');
  const C=source==='mms'?1000/(w*w*raw.mms):source==='cms'?raw.cms/1000:raw.vas/1000/(1.204*c*c*S*S);
  const M=1/(C*w*w),vas=raw.vas??(1000*1.204*c*c*S*S*C);
  if(raw.vas)used.add('vas');
  const bulk=source==='vas'?null:raw.vas?vas/1000/(C*S*S):1.204*c*c,rho=bulk?bulk/(c*c):1.204;
  if(rho<.6||rho>1.65)throw Error('Vas, Sd и масса дают несовместимую плотность воздуха '+rho.toFixed(3)+' кг/м³. Проверьте единицы. Если масса и гибкость неизвестны, оставьте Mms и Cms пустыми.');
  if(Math.abs(rho/1.204-1)>.09)problems.push('Проверьте Vas, Sd и массу. Из них следует необычная плотность воздуха.');
  const damper=pick('damping',true),drive=pick('electric');
  let qms=damper==='qms'?raw.qms:damper==='rms'?w*M/raw.rms:NaN;
  const etaQ=4*pi*pi*fs**3*vas/1000/c**3,ref=rho*c/(tau*(2e-5)**2);
  const qes=({qes:raw.qes,bl:w*M*re/raw.bl**2,qts:1/(1/raw.qts-1/qms),fts:1/(raw.fts/fs-1/qms),
   eff:etaQ*100/raw.eff,lp:etaQ*ref/10**(raw.lp/10)})[drive];
  if(!damper){
   if(['qts','fts'].includes(drive)||!(raw.qts||raw.fts))throw Error('Укажите Qms или Rms.');
   const qt=raw.qts||fs/raw.fts;used.add(raw.qts?'qts':'fts');qms=1/(1/qt-1/qes)
  }
  if(!(qms>0&&qes>0))throw Error('Проверьте добротности. Qts должна быть меньше Qms и Qes.');
  const params={fs,qes,qms,vas,re,sd,le};
  for(const k of core)check(k,params[k]);
  const qts=1/(1/qms+1/qes),eta=etaQ/qes;
  if(eta>1)throw Error('Расчётный КПД выше 100 %. Проверьте исходные данные.');
  const values={...params,dd:2*Math.sqrt(sd/pi),qts,fts:fs/qts,lp:10*Math.log10(ref*eta),mms:M*1000,cms:C*1000,rms:w*M/qms,bl:Math.sqrt(w*M*re/qes),eff:eta*100};
  choices.lossy=opt.lossy!==false;
  const {zmin,fmin,f3z}=raw,complete=!!(zmin&&fmin&&f3z&&le>0);
  let fit=null;
  if((zmin&&zmin<=re)||(fmin&&fmin<=fs)||(f3z&&fmin&&f3z<=fmin)){
   if(choices.lossy)throw Error('Для подбора нужны Zmin > Re и Fs < fmin < f3. Проверьте частоты и единицы.');
   problems.push('Проверьте порядок частот или Zmin. Включена постоянная Le.')
  }
  if(complete&&choices.lossy){
   fit=fitCached({re,fs,qes,qms,le,zmin,fmin,f3z});
   if(!fit||['zmin','fmin','f3z','le'].some(k=>!Number.isFinite(fit[k])||Math.abs(fit[k]/raw[k]-1)>.05)){
    problems.push('Не удалось согласовать точки импеданса в пределах 5 %. Принята постоянная Le.');fit=null
   }else ['zmin','fmin','f3z'].forEach(k=>used.add(k))
  }
  const lm=fit||landmarks(params);
  for(const k of ['zmin','fmin','f3z','le'])if(lm[k]!=null)values[k]=lm[k];
  const mismatch=Object.keys(raw).filter(k=>Number.isFinite(values[k])&&(k==='lp'?Math.abs(values[k]-raw[k])>.5:Math.abs(values[k]-raw[k])>.02*raw[k]));
  if(mismatch.length)problems.push('Расхождение больше 2 % или 0,5 дБ у '+mismatch.map(k=>fields[k][0]).join(', ')+'.');
  const record={raw,choices,speed,bulk,fit,warning:problems.join(' ')};
  return {params,values,rho,record,used,mismatch,complete}
 }
 function restore(record,p){
  if(!record)return null;
  if(!record.raw||!Number.isFinite(record.speed))throw Error('Повреждены данные замера.');
  if(record.fromZ9)return (typeof CurveRecord9!=='undefined'?CurveRecord9:require('./curve-record9')).restore(record,p);
  const a=solve(record.raw,record.choices,record.speed);
  if(record.inactive||core.some(k=>Math.abs(p[k]-a.params[k])>1e-8*Math.max(1,p[k])))return inactive(a.record);
  return a.record
 }
 function inactive(t){return t?.fromZ9?{...t,bulk:null,fit:null,inactive:true,savedFit9:t.savedFit9||t.fit}:t?{raw:t.raw,choices:t.choices,speed:t.speed,inactive:true}:null}
 return {example,fields,core,modes,air,branch,free,landmarks,solve,restore,inactive}
})();
if(typeof module!=='undefined')module.exports=TsBench;

;
