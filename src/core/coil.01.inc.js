const Coil14=(()=>{
 'use strict';
 const metals={cu:{alpha:.0038,cp:.386},al:{alpha:.0039,cp:.900}};
 // These are numeric input bounds, not suggested operating values.
 const ranges={
  diameter:[.01,1500],winding:[.01,1000],plate:[.01,1000],appliedXmax:[0,150],
  mass:[.001,10000],rth:[.0001,10000],ambient:[-80,350],limit:[-80,400],
  hz:[10,1000],duration:[.001,604800],pause:[0,604800],
  cold:[.001,500],hot:[.001,1000],cooled:[.001,1000],
  heatW:[.0001,1e6],onTime:[.001,604800],offTime:[.001,604800]
 };
 function check(ok,msg){if(!ok)throw new RangeError(msg)}
 function settings(data){
  if(data==null)return null;
  check(typeof data==='object'&&!Array.isArray(data),'Проверьте параметры катушки.');
  const material=data.material??'unknown', mode=data.mode??'mass';
  check(['unknown','cu','al'].includes(material),'Проверьте материал обмотки.');
  check(['mass','measured'].includes(mode),'Выберите способ расчёта нагрева.');
  const s={material,mode};
  for(const [k,[lo,hi]] of Object.entries(ranges)){
   const v=data[k];
   if(v==null)continue;
   check(Number.isFinite(v)&&v>=lo&&v<=hi,'Проверьте данные катушки. Допустимый диапазон от '+lo+' до '+hi+'.');
   s[k]=v;
  }
  return s
 }
 function xmax(data){
  const s=settings(data);
  if(!s?.winding||!s.plate)return null;
  // Centred winding, uniform gap field, one-way geometric over/underhang.
  return Math.abs(s.winding-s.plate)/2
 }
 function material(s){
  const m=metals[s?.material];
  check(!!m,'Выберите материал провода.');
  check(Number.isFinite(s.ambient),'Укажите температуру воздуха.');
  return m
 }
 function calibrate(data){
  const s=settings(data), m=material(s);
  const {cold,hot,cooled,heatW,onTime,offTime,ambient}=s;
  check(cold&&hot&&cooled&&heatW&&onTime&&offTime,'Заполните три замера Re, мощность и оба интервала времени.');
  check(cold<cooled&&cooled<hot,'После остывания Re должно быть между холодным и горячим значениями.');
  // Heat from ambient at constant dissipated power. Free exponential
  // cooling determines tau without knowing either Rth or C beforehand.
  const tau=offTime/Math.log1p((hot-cooled)/(cooled-cold));
  const rise=(hot-cold)/cold*(1/m.alpha+ambient-20);
  const rth=rise/(heatW*-Math.expm1(-onTime/tau)),capacity=tau/rth;
  check([rth,tau,capacity].every(x=>Number.isFinite(x)&&x>0),'Замеры не позволяют определить тепловые параметры.');
  check(ambient+rise<=400,'Температура по замеру выходит за диапазон модели. Проверьте Re и единицы.');
  return {rth,tau,capacity,rise}
 }
 function constants(data){
  const s=settings(data), m=material(s);
  if(s.mode==='measured')return calibrate(s);
  check(s.mass&&s.rth,'Укажите массу провода и тепловое сопротивление либо используйте замеры.');
  const capacity=m.cp*s.mass;
  return {capacity,rth:s.rth,tau:capacity*s.rth}
 }

 // evaluate(Re,Hz) runs the existing enclosure model at fixed RMS drive,
 // updating Qes with Re to hold BL fixed. It returns one row for that tone.
 function simulate(p,data,evaluate){
  const s=settings(data),m=material(s), {capacity,rth,tau}=constants(s);
  const {ambient,hz,duration,pause=0}=s;
  check(hz&&duration,'Укажите частоту и длительность сигнала.');
  const limit=s.limit??400;
  check(limit>ambient,'Предел должен быть выше температуры воздуха.');
  const reRef=p.re,tRef=p.measureTemp??20;
  check(Number.isFinite(reRef)&&reRef>0&&Number.isFinite(tRef)&&tRef>=-80&&tRef<=350,'Проверьте исходные Re и температуру замера.');
  const reAt=temp=>reRef*(1+m.alpha*(temp-20))/(1+m.alpha*(tRef-20));
  const re0=reAt(ambient);
  const factor=p.isobaric==='series'?2:p.isobaric==='parallel'?.5:1;
  const count=factor===1?1:2;
  const cold=evaluate(re0,hz);
  check(cold&&[cold.z,cold.zPhase,cold.spl,cold.power].every(Number.isFinite)&&cold.power>=0,
    'Для выбранного оформления не удалось рассчитать ток катушки.');
  const phase=cold.zPhase*Math.PI/180;
  const a=cold.z*Math.cos(phase)+(p.rs??0),x=cold.z*Math.sin(phase);
  const power0=cold.power/count, den0=a*a+x*x;
  check(den0>0&&Number.isFinite(den0),'Проверьте импеданс и сопротивление кабеля.');
  // At a fixed frequency only the real series term changes. Reduced
  // electrical impedance of the motor stays unchanged at constant BL.
  // P = I_rms^2 Re per driver, with the original electrical filters.
  function power(temp){
   const re=reAt(temp);
   return power0*(re/re0)*den0/((a+(re-re0)*factor)**2+x*x)
  }
  const derivative=temp=>rth*power(temp)-(temp-ambient);
  // Integrate in t/tau. A small normalized step resolves the exponential
  // transient even for very short tau. Limit the temperature increment as
  // well, so an excessive input is stopped before leaving the model domain.
  function advance(t,h){
   const d1=derivative(t),d2=derivative(t+d1*h/2);
   const d3=derivative(t+d2*h/2),d4=derivative(t+d3*h);
   return t+h*(d1+2*d2+2*d3+d4)/6
  }
  const rows=[];
  let time=0,temp=ambient,stopped=false,iterations=0;
  function point(cooling){
   const re=reAt(temp);
   // Exact SPL prediction from the full model, including impedance,
   // motor, acoustic loading, geometry, delay, filter and crossover.
   const r=rows.length?evaluate(re,hz):cold;
   check(r&&Number.isFinite(r.spl)&&Number.isFinite(r.power),'Не удалось пересчитать отклик при нагреве.');
   const predicted=power(temp);
   check(Math.abs(r.power/count-predicted)<=1e-7*Math.max(1,predicted),'Ток и импеданс не согласованы. Проверьте подключение.');
   const row={time,temp,re,cooling,power:cooling?0:r.power/count,drop:cold.spl-r.spl,spl:r.spl};
   rows.push(row);
   return row
  }
  point(false);
  for(let i=1;i<=60&&!stopped;i++){
   const target=duration*(i/60)**2;
   while(time<target){
    const slope=derivative(temp);
    if(Math.abs(slope)<1e-10){time=target;break}
    check(++iterations<=10000,'Проверьте постоянную времени и мощность.');
    const remain=(target-time)/tau;
    const h=Math.min(.05,remain,4/Math.abs(slope));
    const next=advance(temp,h);
    check(Number.isFinite(next),'Проверьте тепловые параметры.');
    if(next>=limit){
     let lo=0,hi=h;
     for(let k=0;k<36;k++){
      const mid=(lo+hi)/2;
      if(advance(temp,mid)<limit)lo=mid;else hi=mid
     }
     time+=tau*hi;temp=limit;stopped=true;
     break
    }
    temp=next;time=h===remain?target:time+tau*h;
   }
   point(false)
  }
  const hot=rows.at(-1);
  if(pause>0)for(let i=1;i<=40;i++){
   const elapsed=pause*(i/40)**2;
   temp=ambient+(hot.temp-ambient)*Math.exp(-elapsed/tau);
   time=hot.time+elapsed;
   point(true)
  }
  return {rows,initial:rows[0],hot,end:rows.at(-1),stopped,limit,tau,rth,capacity,count}
 }
 return {settings,xmax,calibrate,constants,simulate,ranges};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Coil14;

;
/* IRIS · arbitrary room editor. Metres, x right, y from front to back,
   z upward. The acoustic grid includes both edges of the bounding box. */
