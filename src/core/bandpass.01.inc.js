// The solver and project files use one RMS voltage. Invalid UI drafts never reach either.
let powerMode21=false,signalDraft21=null;
function wiredSignal21(q){
 // Same driver, single, isobaric pair or parallel/series group. R is the complete nominal load.
 if(!p.rated21)return q;
 const ratio=Drivers29.factor(q)/Drivers29.factor(p);
 q.rated21=p.rated21*ratio;
 if(q.rated21<.1||q.rated21>200)throw Error('Общий номинал вне диапазона 0,1–200 Ом. Проверьте подключение и номинал одной головки.');
 if(powerMode21)q.volts=p.volts*Math.sqrt(ratio);
 if(!valid('volts',q.volts))throw Error('Напряжение должно быть в пределах 0,01–500 В RMS.');
 return q
}
function pendingSignal21(){
 if(signalDraft21&&(signalDraft21.volts!==p.volts||signalDraft21.rated!==p.rated21))signalDraft21=null;
 return signalDraft21
}
function discardSignal21(){
 signalDraft21=null;updateSignal21()
}
const tips21={
 hp:'Ниже этой частоты бас постепенно ослабевает. На частоте среза вклад одного фильтра составляет −3 дБ, дальше спад стремится к 12 дБ на октаву. Ноль отключает фильтр.',
 lp:'Выше этой частоты сигнал постепенно ослабевает. На частоте среза вклад одного фильтра составляет −3 дБ, дальше спад стремится к 12 дБ на октаву. Ноль отключает фильтр.',
 rs:'Сопротивление проводки и выходное сопротивление усилителя. Часть напряжения падает на них.',
 volts:'Действующее напряжение источника до фильтров. Срезы и импеданс влияют на мощность в катушке.',
 dist:'Расстояние от центра фасада до точки прослушивания.',angle:'Угол от оси короба в горизонтальной плоскости.',
 w:'Внешняя ширина короба.',h:'Внешняя высота короба.',d:'Внешняя глубина от фасада до задней стенки.',t:'Толщина материала корпуса. Вычитается при определении внутренних размеров.',
 brace:'Дополнительный объём, занятый распорками. Нарисованные рёбра уже учтены отдельно.',
 x:'До центра динамика от левого края фасада.',y:'До центра динамика от верхнего края фасада.',
 px:'До центра отверстия порта от левого края.',py:'До центра порта от верхнего края.',pd:'Внутренняя ширина трубы. При равных осях это диаметр.',ph29:'Внутренняя высота эллипса. Равные оси дают круг.',pl:'Длина канала вместе с толщиной фасада. Удлинение обычно снижает настройку.',sw:'Ширина прохода щелевого порта.',sh:'Высота прохода щелевого порта.',
 s1:'Площадь горла рупора.',s2:'Площадь устья рупора.',len:'Длина рупора вдоль оси.',vtc:'Объём воздушной полости перед горлом рупора.',
 airlimit:'Порог предупреждения о повышенной скорости потока. Для разных кромок риск шума различается.',speed:'Скорость звука в воздухе для заданных условий.',ql:'Добротность утечек корпуса. Чем выше Ql, тем меньше потери через неплотности.',goal:'Целевая частота для подбора линии.',ratio:'Отношение площади сечения к площади диффузора.',loss:'Потери в канале ослабляют его резонансы.'
};
function updateSignal21(){
 for(const el of document.querySelectorAll('#editor input[data-k]')){
  const host=el.closest('label.field');if(host&&tips21[el.dataset.k])host.dataset.why=tips21[el.dataset.k]
 }
 const source=$('v_volts');if(!source||tab!=='signal')return;
 const container=source.closest('label.field'),parent=container.parentElement;
 if(!$('unit21')){
  const wrap=document.createElement('div');wrap.className='powerUi21';parent.insertBefore(wrap,container);wrap.append(container);
  wrap.insertAdjacentHTML('beforeend','<label class="field" id="wattLabel21" data-why="Ориентир для выбора усилителя. Укажите номинальное сопротивление всей сборки. Фактическая мощность зависит от частоты.">Мощность<div class="entry"><input type="number" step="any" min="0" id="watts21"><span>Вт</span></div></label><button id="unit21" class="outline" type="button" aria-label="Переключить напряжение и мощность" title="Поменять вольты и ватты">⇄</button>');
  parent.insertAdjacentHTML('afterend','<section id="wattsBox21"><label id="ref21" class="field" data-why="Опорное сопротивление на выходе усилителя для пересчёта мощности. Для параллельной пары 4 + 4 Ом укажите 2 Ом.">Номинал всей нагрузки<div class="entry"><input id="ohms21" type="number" min="0.1" max="200" step="any" placeholder="Например 4"><span>Ом</span></div></label><div id="powerHint21"></div></section>');
  const watts=$('watts21'),ohms=$('ohms21');
  const hint=$('powerHint21');hint.setAttribute('role','status');
  hint.insertAdjacentHTML('afterend','<button type="button" id="revert21" class="outline" hidden>Отменить ввод</button>');
  $('revert21').onclick=discardSignal21;
  $('unit21').onclick=()=>{powerMode21=!powerMode21;updateSignal21();(powerMode21?(ohms.value?watts:ohms):source).focus()};
  function reject(field){
   signalDraft21={id:field.id,raw:field.value,volts:p.volts,rated:p.rated21};updateSignal21()
  }
  function commit(field,u,r=p.rated21){
   if(!valid('volts',u))return reject(field);
   if(!field.dataset.touched){remember();field.dataset.touched='1'}
   signalDraft21=null;p={...p,volts:u,rated21:r};schedule()
  }
  for(const field of [source,watts,ohms]){
   field.setAttribute('aria-describedby','powerHint21');
   field.onblur=()=>{delete field.dataset.touched;updateSignal21()}
  }
  // The generic field handler restores out-of-range data on blur. Signal edits
  // stay visibly incomplete instead, including when another unit is selected.
  source.onchange=null;
  source.oninput=()=>commit(source,source.valueAsNumber,signalDraft21?.id==='ohms21'?null:p.rated21);
  watts.oninput=()=>commit(watts,Math.sqrt(watts.valueAsNumber*p.rated21));
  ohms.onchange=()=>{
   const r=ohms.valueAsNumber;
   if(!Number.isFinite(r)||r<.1||r>200)return reject(ohms);
   if(pendingSignal21()){
    remember();p={...p,rated21:r};
    signalDraft21={id:'watts21',raw:'',volts:p.volts,rated:r};
    schedule();updateSignal21();return
   }
   // A changed reference in W mode holds total nominal watts constant.
   const u=p.rated21?p.volts*Math.sqrt(r/p.rated21):p.volts;
   if(!valid('volts',u))return reject(ohms);
   commit(ohms,u,r);updateSignal21()
  }
 }
 const unit=$('unit21'),r=p.rated21,w=$('watts21'),ohms=$('ohms21'),draft=pendingSignal21();
 container.hidden=powerMode21;$('wattLabel21').hidden=!powerMode21;$('ref21').hidden=!powerMode21;
 unit.textContent=powerMode21?'⇄ В':'⇄ Вт';unit.setAttribute('aria-pressed',String(powerMode21));w.disabled=!r||draft?.id==='ohms21';
 $('revert21').hidden=!draft;
 for(const field of [ohms,source,w]){
  const invalid=draft&&(draft.id===field.id||field===(powerMode21?w:source));
  if(invalid)field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid');
  if(document.activeElement===field)continue;
  if(draft?.id===field.id)field.value=draft.raw;
  else if(field===ohms)field.value=r||'';
  else if(draft)field.value='';
  else field.value=field===source?p.volts:r?Number((p.volts*p.volts/r).toPrecision(12)):''
 }
 if(draft){
  const warning=draft.id==='ohms21'?'Сопротивление от 0,1 до 200 Ом.':'Напряжение должно быть в пределах 0,01–500 В RMS.';
  $('powerHint21').textContent=warning+' Ввод не применён. Графики рассчитаны при '+n18(p.volts,4)+' В RMS.';
  return
 }
 const m=powerMode21?(r?'U = √(P × R) = '+n18(p.volts,3)+' В RMS. Ватты заданы для номинальной нагрузки до фильтров.':'Введите номинал всей нагрузки, затем мощность. Сопротивление Re из замера для этого пересчёта не используется.'):(r?'При '+n18(r,2)+' Ом это '+n18(p.volts*p.volts/r,3)+' Вт до фильтров.':'');
 $('powerHint21').textContent=m;
 if(result?.rows?.length){const a={f:freq,power:valueAt(result,'power')};$('powerHint21').textContent+=(m?' ':'')+'Мощность на Re при '+n18(a.f,1)+' Гц ≈ '+n18(a.power,2)+' Вт.'}
}


// IRIS 29.1 · parallel-tuned 4th / 6th order bandpass.
// Linear two-sided Thiele/Small circuit. All pressures, currents and velocities
// use RMS phasors exp(+jwt) before conversion to peak excursion and air speed.
function bp22Name(q){return 'Бандпасс · '+q.bp22.order+'-й порядок'}
function bp22Bounds(){return {rear:[5,3000],df:[10,600],dr:[10,600],lf:[3,3000],lr:[3,3000],qf:[.2,1000],qr:[.2,1000],pf:[.2,1000],pr:[.2,1000],end:[.1,2],extra:[-100,100]}}
function bp22Clean(b){
 if(b==null)return null;
 if(![4,6].includes(b.order)||Array.isArray(b))throw Error('Неизвестный тип бандпасса.');
 const out={order:b.order};
 for(const [k,[a,z]] of Object.entries(bp22Bounds())){
  if(!Number.isFinite(b[k])||b[k]<a||b[k]>z)throw Error('Проверьте поле бандпасса '+k);
  out[k]=b[k];
 }
 return out
}
function bp22Default(q,order){
 if(q.bp22&&[4,6].includes(order))return {...q,bp22:{...q.bp22,order}};
 // This is a geometric starter, not a purported optimal alignment.
 const {t,diam:A}=q,df=Math.min(300,Math.max(25,Math.round(A*.27))),dr=Math.round(df*.84);
 const h=Math.min(3000,Math.ceil(Math.max(100,2*t+1.12*A,2*t+df+25)));
 const d=Math.min(3000,Math.ceil(Math.max(100,2*t+1.14*A,2*t+2*df+25)));
 const rear=Math.ceil(Math.max(dr+45+Math.max(0,q.depth-t)+q.ventMin,(q.disp+q.brace+.4)*1e6/((h-2*t)*(d-2*t))+dr+20));
 const front=Math.ceil(df+Math.max(35,q.xmax+22)+driverExtension(q));
 const w=Math.min(3000,front+rear+3*t);
 const baseLen=(D,hz,width,disp)=>{
  const V=Math.max(.1,(h-2*t)*(d-2*t)*width/1e6-disp);
  return Math.round(Math.max(t+2,Math.min(d-t-D,(q.speed/(2*Math.PI*hz))**2*Math.PI*D*D/4/V-.732*D)));
 };
 const bp22={order,rear,df,dr,lf:baseLen(df,Math.max(40,1.7*q.fs),front,0),lr:baseLen(dr,Math.max(20,q.fs*.87),rear,q.disp+q.brace),qf:q.ql,qr:q.ql,pf:35,pr:35,end:.732,extra:0};
 return {...q,activePR25:false,h,w,d,x:w/2,y:h/2,bp22,fold:'',free:false,boards:[],walls:[],vent:false,horn:false,
 slot:false,floor:false,rib:false,bend:false,ribUp:false,stiffeners:[],foam20:null,shape29:null,solid18:null,ports20:null,fins18:null,twin21:null,...(q.side22?{side22:null}:{}),
 rated21:q.twin21?null:q.rated21,qw19:null}
}
function bp22Layout(q){
 const b=q.bp22,{w,h,t,d,speed:c}=q,H=h-2*t,Z=d-2*t,cut=t+b.rear,top=w-3*t-b.rear;
 const {qa,gamma}=fillParameters(q);
 // A positive extra displaces front air. A dished cone gives a negative
 // correction here. The rear volume is already net of the entered Vd.
 const build=(front,width,enabled)=>{
  const D=enabled?(front?b.df:b.dr):0,L=enabled?(front?b.lf:b.lr):0;
  const gross=width*Z*H/1e6,port=enabled?Math.PI*(D/2+3)**2*(L-t)/1e6:0;
  const ribs=bp29Ribs(q,front);
  const V=gross-port-ribs-(front?b.extra:q.disp+q.brace),leff=L+b.end*D;
  const area=Math.PI*D*D/4e6;
  const fb=enabled&&V>0?c/(2*Math.PI)*Math.sqrt(1e6*area/(leff*V*gamma)):0;
  const inset=(front?driverExtension(q)+(q.xmax||0):Math.max(0,q.depth-t)+q.ventMin);
  const x=front?w-t-(width-inset)/2:t+(width-inset)/2,y=h/2;
  const path=Math.hypot(q.dist*Math.cos(q.angle*Math.PI/180),q.dist*Math.sin(q.angle*Math.PI/180)-(x-w/2)/1000);
  return {D,L,width,gross,port,ribs,V,leff,fb,area,x,y,path,inset,gap:d-t-L,
   ql:front?b.qf:b.qr,qp:front?b.pf:b.pr,free:width-inset-D-6};
 };
 const rear=build(false,b.rear,b.order===6),front=build(true,top,true);
 const panel=t*H*Z/1e6;
 return {rear,front,H,Z,cut,panel,gross:(w-2*t)*Z*H/1e6,qa,gamma,order:b.order}
}
function bp22Fault(q,g=bp22Layout(q)){
 if(q.fold||q.horn||q.vent||q.twin21||q.ports20||q.foam20)return 'Для БП нужна отдельная перегородка с одним излучателем. Снимите несовместимые элементы.';
 if(q.contour29){
  const issue=Frame29.mounted({...q,t:0},g.Z,g.H,{x:g.Z/2,y:g.H/2});
  if(issue)return issue
 }else if(Math.min(g.H,g.Z)<Math.max(q.diam,q.cut||0))return 'Динамик не помещается на перегородке. Увеличьте высоту или глубину.';
 for(const a of [g.front,g.rear]){
  const front=a===g.front,name=front?'Передняя камера':'Задняя камера';
  if(a.width<=0||a.V<=0)return name+' не имеет свободного объёма. '+(front?'Увеличьте ширину короба.':'Отодвиньте перегородку вправо.');
  if(a.D&&(a.L<q.t||a.gap<=0))return name+'. Длина трубы от плоскости фасада должна быть не меньше толщины панели и не доходить до задней стенки.';
  if(a.D&&a.D+6>g.H)return name+'. Труба не помещается по высоте.';
  if(a.width<=a.inset||a.D&&a.free<0)return name+'. Недостаточно места с учётом динамика и трубы. '+(front?'Увеличьте ширину короба или сдвиньте перегородку влево.':'Сдвиньте перегородку вправо или уменьшите Ø трубы.');
 }
 return ''
}
function bp22Solve(q, roomHz){
 const b=q.bp22,g=bp22Layout(q),fault=bp22Fault(q,g);
 if(fault)throw new RangeError(fault);
 const {rear,front,gross,gamma,qa}=g,{fs,qms,qes,re,rs,le,volts,dist,speed:c}=q;
 const tau=2*Math.PI,rho=q.tsData?.bulk?q.tsData.bulk/(c*c):1.204,S=q.sd/1e4,ws=tau*fs;
 const C=q.vas/1000/(rho*c*c*S*S),M=1/(C*ws*ws),R=ws*M/qms,bl2=ws*M*re/qes,bl=Math.sqrt(bl2);
 const db=x=>20*Math.log10(Math.max(1e-12,x)),mag=([a,b])=>Math.hypot(a,b);
 const add=([a,b],[x,y])=>[a+x,b+y],mul=([a,b],[x,y])=>[a*x-b*y,a*y+b*x];
 const inv=([a,b])=>{const z=a*a+b*b;return [a/z,-b/z]},scale=([a,b],k)=>[a*k,b*k];
 const ref=rho*S*bl/(tau*dist*M*(re+rs)),refSpl=db(volts*ref/2e-5),peak=Math.SQRT2*volts;
 function chamber(a){
  const Cb=a.V*.001*gamma/(rho*c*c),w0=a.fb?tau*a.fb:ws;
  const Mp=a.D?rho*a.leff*.001/a.area:0,Rp=w0*Mp/a.qp,G=w0*Cb/a.ql,Ra=qa?1/(qa*w0*Cb):0;
  Object.assign(a,{Cb,Mp,Rp,G,Ra});
  return w=>{
   const Yp=Mp?inv([Rp,w*Mp]):[0,0],Yc=inv([Ra,-1/(w*Cb)]);
   const Z=inv(add(add(Yc,Yp),[G,0]));
   const u=w*(a.path-dist)/c;
   return {Z,Yp,k:[Math.cos(u)/a.path,-Math.sin(u)/a.path]}
  }
 }
 const F=chamber(front),B=chamber(rear);
 const limitHz=Math.min(c*500/Math.max(g.H,g.Z,front.width,rear.width),c*250/Math.max(front.leff,rear.leff));
 const rows=[],angles=[];
 function sample(f){
  const w=tau*f,fr=F(w),rr=B(w);
  const filter=(cut,high)=>{const x=f/cut;return scale(inv([1-x*x,Math.SQRT2*x]),high?-x*x:1)};
  const U=mul(q.hp>0?filter(q.hp,true):[1,0],q.lp>0?filter(q.lp,false):[1,0]);
  const Zm=add([R,w*M-1/(w*C)],scale(add(fr.Z,rr.Z),S*S));
  const Z0=q.tsData?.fit?TsBench.branch(q,w):[re,w*le/1000];
  const Z=add(Z0,scale(inv(Zm),bl2)),I=mul(U,inv(add(Z,[rs,0]))),v=scale(mul(I,inv(Zm)),bl);
  const Ud=scale(v,S),Pf=mul(Ud,fr.Z),Pr=scale(mul(Ud,rr.Z),-1);
  const Uf=mul(Pf,fr.Yp),Ur=mul(Pr,rr.Yp),airF=peak*mag(Uf)/front.area,airR=rear.D?peak*mag(Ur)/rear.area:0;
  const pf=mul([0,f*rho],mul(fr.k,Uf)),pr=mul([0,f*rho],mul(rr.k,Ur)),pa=add(pf,pr);
  const arg=a=>Math.atan2(a[1],a[0])*360/tau;
  const phase=arg(pa),power=(mag(I)*volts)**2*re;
  return {f,db:db(mag(pa)/ref),spl:db(mag(pa)*volts/2e-5),z:mag(Z),zPhase:arg(Z),
   power,exc:peak*mag(v)*1000/w,air:Math.max(airF,airR),airF,airR,airMean:Math.max(airF,airR),
   phase,gd:0,bp29delta:peak*Math.hypot(Pf[0]-Pr[0],Pf[1]-Pr[1]),wallPa:peak*Math.max(mag(Pf),mag(Pr)),phaseF:arg(pf),phaseR:arg(pr),
   splF:db(mag(pf)*volts/2e-5),splR:rear.D?db(mag(pr)*volts/2e-5):null,
   state22:{I,v,Uf,Ur,Pf,Pr,pf,pr,U}}
 }
 // RMS 2π pressure referred to 1 m, exp(+jωt). The room applies
 // propagation from each mouth once. Rear polarity is already in Ur.
 // Use the largest mouth as the common scale, never a sum at a null.
 if(roomHz)return {rows:roomHz.map(f=>{
  const {state22:{I,v,Uf,Ur},exc,spl:bpBase}=sample(f);
  const ports=(rear.D?[[front,Uf],[rear,Ur]]:[[front,Uf]]).map(([port,flow])=>
   ({dx:(port.x-q.w/2)/1000,p:mul([0,f*rho*volts],flow)}));
  const amp=Math.max(1e-12,...ports.map(a=>mag(a.p)));
  const bpPorts=ports.map(({dx,p:[x,y]})=>({dx,re:x/amp,im:y/amp}));
  const force=scale(add(mul([R,-1/(tau*f*C)],v),scale(I,-bl)),volts);
  return {f,bpPorts,bpBase,spl:db(amp/2e-5),phase:0,sourcePhase:0,exc,force}
 }),limitHz};
 const n=512;
 for(let i=0;i<=n;i++){
  const row=sample(10*100**(i/n)),ph=row.phase*tau/360;
  rows.push(row);angles.push(i?ph+tau*Math.round((angles[i-1]-ph)/tau):ph)
 }
 for(let i=0;i<=n;i++){
  const j=Math.max(1,Math.min(n-1,i)),a=rows[j].f-rows[j-1].f,b=rows[j+1].f-rows[j].f;
  const lo=(angles[j]-angles[j-1])/a,hi=(angles[j+1]-angles[j])/b;
  rows[i].gd=-(lo*b+hi*a+2*(rows[i].f-rows[j].f)*(hi-lo))*1000/((a+b)*tau)
 }
 // Find the connected half-power band around the strongest in-range peak.
 const useful=rows.filter(z=>z.f<=limitHz);
 if(useful.length<2)throw new RangeError('Размеры выходят за пределы применимости модели.');
 const i=useful.reduce((m,a,j)=>a.db>useful[m].db?j:m,0),max=useful[i];
 const threshold=max.db-10*Math.log10(2);
 function edge(dir){
  let j=i;
  while(useful[j]&&useful[j].db>=threshold)j+=dir;
  if(!useful[j])return null;
  let l=useful[j].f,h=useful[j-dir].f;
  for(let n=0;n<16;n++){const m=(l+h)/2;if(sample(m).db<threshold)l=m;else h=m}
  return (l+h)/2
 }
 const f3=edge(-1),fHi=edge(1),net=front.V+rear.V;
 Object.assign(g,{fHi,peakHz:max.f,peakDb:max.db,threshold,openPeak:i===0||i===useful.length-1,
  split:useful.some(x=>x.db>=threshold&&((f3&&x.f<f3)||(fHi&&x.f>fHi)))});
 return {bp22:g,gross,net,netEq:net*gamma,gamma,qa,portLitres:front.port+rear.port,eqD:front.D,
  leff:front.leff,fb:front.fb,fc:null,qtc:null,qts:1/(1/qms+1/qes),f3,rows,mms:M*1000,cms:C*1000,bl,
  portR:front.Rp,portQ:front.qp,limitHz,rDriver:dist,rPort:front.path,refSpl}
}

function bp22Switch(order){
 if(p.bp22?.order===order)return;
 if(p.twin21)return notify('Для БП выберите одну головку. Соединение двух камер с парой требует отдельного расчёта.');
 const camera=activeScene().getCamera?.();let q;
 try{q=bp22Default(Isobaric29.single(p),order);bp22Clean(q.bp22);syncDriverVolume(q)}catch(e){return notify(e.message)}
 if(!p.bp22){if(p.fold)lastMaze[p.fold]=p;else plainShape=p}
 sheet='model';page='report';boxTab10='size';view.resize=false;view.cool=false;
 replace(q);showPage('report');if(camera)scene.setCamera({...camera,cut:xray});
 if(!result)return notify(bp22Fault(p)||'Проверьте параметры бандпасса.');
 notify('БП-'+order+' · стартовые размеры. Проверьте настройку обеих камер. Ctrl+Z вернёт исходный проект.')
}
function bp22Editor(){
 const b=p.bp22;
 const fieldB=(k,label,u='мм')=>{
  const [a,z]=bp22Bounds()[k];
  return '<label class="field">'+label+'<div class="entry"><input type="number" step="any" min="'+a+'" max="'+z+'" required data-bp="'+k+'" id="bp22_'+k+'" value="'+b[k]+'"><span>'+u+'</span></div></label>'
 };
 return group('Размеры корпуса','<div id="bp22warning" role="status"></div><div class="grid">'+gridB()+'</div>'+
 '<p>Тяните за стенку, перегородку или трубу. Щёлкните по детали для точного ввода. За свободное поле можно вращать короб.</p>'+
 '<div id="bp29info"><div id="bp22readr"></div><div id="bp22readf"></div></div>'+
 '<details class="bp22loss"><summary>Вытеснение, торцы и потери</summary><div class="grid">'+fieldB('extra','Спереди ±','л')+field('brace').replace('Распорки','Распорки сзади')+
 fieldB('end','Поправка','×D')+fieldB('qf','QL передней','')+fieldB('qr','QL задней','')+fieldB('pf','Qp спереди','')+(b.order===6?fieldB('pr','Qp сзади',''):'')+
 '</div><p>Корзина вычтена сзади. Спереди задайте вычет со знаком плюс или добавочный объём под конусом со знаком минус. QL задаёт потери камеры, Qp — трубы. Чем меньше Q, тем сильнее потери.</p></details>'+
 '<div id="bp22band"></div><button id="bp22about" type="button" class="outline full">Как читать результат</button>')
 function gridB(){return field('w')+field('h')+field('d')+field('t')+field('airlimit')}
}
function bp22Bind(){
 for(const el of all('#editor input[data-bp]')){
  const k=el.dataset.bp;
  el.onfocus=()=>{el.dataset.initial='1';el.select()};
  el.oninput=()=>{
   if(!el.validity.valid)return;
   if(el.dataset.initial){remember();delete el.dataset.initial}
   p={...p,bp22:{...p.bp22,[k]:el.valueAsNumber}};schedule()
  };
  el.onchange=()=>{if(!el.validity.valid){el.value=p.bp22[k];notify('Проверьте допустимый диапазон.')}}
 }
 for(const btn of all('[data-bptarget]'))btn.onclick=()=>bp22Target(...btn.dataset.bptarget);
 $('bp22about').onclick=()=>modal(bp22Name(p),bp22Physics()+bp22Report());
 bp22Stats()
}
function bp22Target(type,key){
 const front=key==='f',vol=type==='V',g=bp22Layout(p),cam=front?g.front:g.rear;
 modal((front?'Передняя':'Задняя')+' камера · '+(vol?'полезный объём':'частота порта'),
  '<p>'+(vol?'Изменится ширина корпуса. Соседняя камера сохранит свой объём.':'Подберу прямую трубу с учётом её вытеснения. Диаметр и внешние размеры сохранятся.')+'</p>'+
  '<label class="field">'+(vol?'Объём воздуха, л':'Настройка Fb, Гц')+'<div class="entry"><input type="number" step="any" min=".01" required id="bp22target" value="'+Math.max(.01,Math.round((vol?cam.V:cam.fb)*100)/100)+'"></div></label>'+
  '<p id="bp22test"></p><button class="primary full" id="bp22apply">Применить</button>');
 const input=$('bp22target'),apply=$('bp22apply');
 function test(){
  const target=input.valueAsNumber,b={...p.bp22},q={...p,bp22:b};
  let message='';
  if(!input.validity.valid)message='Введите положительное число.';
  else if(vol){
   const delta=(target-cam.V)*1e6/(g.H*g.Z);
   q.w=+(q.w+delta).toFixed(2);if(!front)b.rear=+(b.rear+q.w-p.w).toFixed(3);
   if(!valid('w',q.w)||b.rear<5||b.rear>3000)message='Для такого объёма измените высоту или глубину.';
  }else{
   // (L + end*D) (V0 - Aouter*L) = k. Select shorter feasible root.
   const D=cam.D,A=Math.PI*(D/2+3)**2*1e-6,L0=D*b.end,V0=cam.V+(cam.L+L0)*A;
   const K=(q.speed/(2*Math.PI*target))**2*cam.area*1e6/g.gamma;
   const disc=V0*V0-4*A*K,L=2*K/(V0+Math.sqrt(disc))-L0;
   if(!Number.isFinite(L)||L<p.t-.001||L>=q.d-q.t-.001)message='Прямая труба не помещается. Измените Ø, глубину корпуса или цель.';
   else b['l'+key]=Math.max(p.t,+L.toFixed(2))
  }
  if(vol&&!front)bp29ShiftRibs(q,p,q.w-p.w);
  q.x=q.w/2;
  message=message||bp22Fault(q)||bp29Conflict(q);
  const a=bp22Layout(q)[front?'front':'rear'];
  $('bp22test').textContent=message||('Корпус '+fmt(q.w,1)+' мм · '+fmt(a.V,2)+' л'+(a.D?' · L '+fmt(a.L,1)+' мм · Fb '+fmt(a.fb,1)+' Гц':''));
  apply.disabled=!!message;
  apply.onclick=()=>{if(!message){$('dialog').close();replace(q)}}
 }
 input.oninput=test;test();input.select()
}
function bp22Hz(n){return n>0?fmt(n,1)+' Гц':'—'}
function bp22Band(r){
 return !r?'—':(r.bp22.openPeak?'Пик вне диапазона':'−3 дБ от пика · '+bp22Hz(r.f3)+' — '+bp22Hz(r.bp22.fHi))
}
function bp22Stats(){
 if(!$('bp22warning')||!p.bp22)return;
 const g=bp22Layout(p),warn=bp22Fault(p,g);
 $('bp22warning').textContent=warn;
 $('bp22warning').hidden=!warn;
 for(const [id,a] of [['f',g.front],['r',g.rear]]){
  $('bp22read'+id).textContent=(id==='f'?'Передняя':'Задняя')+' · '+(a.V>0?fmt(a.V,2)+' л':'—')+' · '+(a.D?'Fb '+bp22Hz(a.fb)+(result?' · '+fmt(valueAt(result,id==='f'?'airF':'airR'),2)+' м/с':''):'закрыта');
 }
 $('bp22band').textContent=result?.bp22?bp22Band(result):'';
}
function bp22Physics(){
 return '<p>Динамик нагружен с двух сторон. Удлинение трубы повышает инерцию воздуха и обычно снижает Fb. Положение перегородки меняет объёмы в противоположных направлениях. В БП‑6 при равных давлениях в противофазе появляется провал.</p>'+
 '<p>Линейная оценка для малых сигналов в дальней зоне портов. В каждой полости применяется схема Тиля — Смолла. Методика потерь описана в работе R. H. Small, Vented-Box Loudspeaker Systems, Part I, JAES 21, 1973. Нужны Fs, Qes, Qms, Re, Vas, Sd, размеры камер и труб. Для уточнения задайте Le, вытеснения и потери по замеру.</p>'+
 '<p>C = γV/(ρc²), M = ρ(L + kD)/S, Fb = 1/(2π√(MC)). Трубы прямые, стенка 3 мм. k — суммарная поправка торцов. Потери трубы R = ωbM/Qp, камеры G = ωbC/QL, для закрытой опорная частота Fs. Qa и γ одинаковы для двух камер. QL и Qp оценочные, потери не излучают.</p>'+
 '<p>Давление в 2π для точечных выходов пропорционально jρf Σ(Uᵢ exp(−jkΔrᵢ)/rᵢ). Uᵢ — объёмные скорости выходов с противоположными знаками возбуждения. Общая задержка исключена. Ноль АЧХ соответствует массовой полке головки. Полоса −3 дБ указана вокруг сильнейшего пика с фильтрами.</p>'+
 '<p>Граница на графике определяется первой осевой модой или четвертью волны в трубе. Достоверность падает уже при приближении к ней. Сопоставьте SPL и Z с замерами до изготовления. Не учтены распределённые моды, дифракция, взаимное излучение, шум, нелинейность и гибкость стенок. БП‑6 параллельный, один динамик. Раздельное заполнение, последовательная схема и связанная изобарическая пара в этой модели не поддерживаются. Колебания перегородки и рёбер в АЧХ не учитываются.</p>'
}
function bp22Report(){
 const r=result,g=r?.bp22;
 if(!g)return '<p>'+esc(bp22Fault(p)||'Проверьте проект.')+'</p>';
 const s1=(x,u=' л')=>fmt(x,2)+u;
 return '<p><b>'+bp22Name(p)+'</b> · '+bp22Band(r)+' · ориентир применимости до '+bp22Hz(r.limitHz)+'.</p>'+
 table(['Камера','Справа · перед','Слева · тыл'],[
 ['Брутто',s1(g.front.gross),s1(g.rear.gross)],['Труба внутри',s1(g.front.port),s1(g.rear.port)],
 ['Нетто',s1(g.front.V),s1(g.rear.V)],['Fb',bp22Hz(g.front.fb),bp22Hz(g.rear.fb)],
 ['Зазор трубы',s1(g.front.gap,' мм'),g.rear.D?s1(g.rear.gap,' мм'):'—'],
 ['Первая мода',...([g.front,g.rear].map(a=>bp22Hz(p.speed*500/Math.max(a.width,g.H,g.Z))))],
 ['QL',g.front.ql,g.rear.ql],['Qp',g.front.qp,g.rear.D?g.rear.qp:'—']])+
 '<p>Перегородка '+s1(g.panel)+' · вычет сзади '+s1(p.disp+p.brace)+' · поправка спереди '+s1(p.bp22.extra)+'. При двух трубах на графике скорости показан максимум. Без сравнения видны обе кривые, зелёная для передней трубы и синяя для задней. В CSV они записаны отдельно.</p>'
}
function bp22Issues(){
 const b=result?.bp22,out=[],add=(s,level='warn',target='box')=>out.push({s,level,bp22:target});
 addRibWarnings(out,p);
 if(!b){add(bp22Fault(p)||'Проверьте параметры модели.','bad');return out}
 const rows=result.rows.filter(a=>a.f<=result.limitHz);
 for(const [k,v,n,u] of [['exc',p.xmax,'Ход','мм'],['power',p.pe,'Нагрев Re','Вт'],['airF',p.airlimit,'Передняя труба','м/с'],['airR',p.airlimit,'Задняя труба','м/с']]){
  const a=rows.reduce((m,z)=>z[k]>m[k]?z:m);
  if(v>0&&a[k]>v)add(n+' · '+fmt(a[k],1)+' '+u+' при '+bp22Hz(a.f)+' выше порога '+fmt(v)+'. Уменьшите сигнал'+(k.startsWith('air')?' или увеличьте Ø и пересчитайте Fb.':'.'),'warn','signal')
 }
 for(const [n,a] of [['Передняя',b.front],['Задняя',b.rear]])if(a.D){
  if(a.gap<a.D)add(n+' труба ближе одного диаметра к стенке. Увеличьте глубину и проверьте Fb по замеру.');
  if(a.fb>result.limitHz)add(n+' настройка выше применимого диапазона. Пересмотрите геометрию.');
  if(a.free<a.D/2)add(n+' труба близко к стенке. Проверьте концевую поправку по замеру.')
 }
 if(!b.rear.D&&cooling.minGap<p.ventMin)add('Мал зазор за магнитом. Увеличьте ширину задней камеры.');
 if(b.split)add('В полосе есть провал ниже −3 дБ. Границы показаны для сильнейшего пика.');
 if(b.peakDb<=-230)add('Полное гашение. Фаза, задержка и полоса не определены. −240 дБ — численный порог отображения.');
 else if(b.openPeak||!result.f3||!b.fHi)add('Одна из границ −3 дБ не найдена в пределах модели. Проверьте график и настройки.');
 if(!p.xmax||!p.pe)add('Не задан Xmax или Pe. Заполните паспортные ограничения.','warn','speaker');
 return out
}
function bp22Blocked(){return notify('Для бандпасса этот инструмент пока недоступен. В «Анализ» есть расчёт обеих камер.')}
function bp22Details(errors){
 const r=result;
 let html=page==='report'?errors:'';
 if(page==='layout')html+=parts();
 else if(page==='limits'&&r){
  const useful=r.rows.filter(z=>z.f<=r.limitHz);
  const lim=[['Ход','exc',p.xmax,'мм'],['Нагрев Re','power',p.pe,'Вт'],['Передняя труба','airF',p.airlimit,'м/с']];
  if(p.bp22.order===6)lim.push(['Задняя труба','airR',p.airlimit,'м/с']);
  html+=table(['Пики до '+bp22Hz(r.limitHz),'Значение','Частота','Порог'],lim.map(([n,k,v,u])=>{
   const a=useful.reduce((m,z)=>z[k]>m[k]?z:m);return [n,fmt(a[k],2)+' '+u,bp22Hz(a.f),v||'—']
  }))+'<p>Пиковый ход и скорость при синусе '+fmt(p.volts,2)+' В RMS. Мощность — средний нагрев Re. Порог скорости указывает на риск шума, точную громкость свиста не определяет.</p>'
 }else html+=bp22Report()+(page==='technical'?bp22Physics():'');
 $('detail').innerHTML=html;
 all('#detail [data-fix]').forEach(el=>el.onclick=()=>applyCorrection(issues[+el.dataset.fix]))
}

function bp22Parts(only){
 const {w,h,t,d,cut}=p,{front,rear,H,Z}=bp22Layout(p),rows=[
  ['Фасад и задняя',2,w,h],['Верх и дно',2,w,Z],['Боковины',2,Z,H],['Перегородка БП',1,Z,H]
 ];
 if(only)return rows;
 return table(['Деталь · '+fmt(t)+' мм','Размер, мм','Кол-во'],rows.map(([k,n,x,y])=>[k,fmt(x,1)+' × '+fmt(y,1),n]))+
 '<p>Перегородка перпендикулярна фасаду. Левая грань на '+fmt(t+rear.width,1)+' мм от левого края. Центр выреза перегородки от её переднего верхнего угла '+fmt(Z/2,1)+' × '+fmt(H/2,1)+' мм. '+(p.contour29?'Вырез '+FrameSheets29.desc(p.contour29.cut)+' мм.':cut?'Вырез Ø '+fmt(cut,1)+' мм.':'Уточните Ø выреза по чертежу головки.')+' Магнит направлен влево. Монтаж относительно правой плоскости · '+offsetLabel(p.mount)+'.</p>'+
 table(['Порт на фасаде','X / Y от левого верха','Внутри Ø × L, мм','Наружный Ø'],[front,rear].filter(a=>a.D).map(a=>[a===front?'Передний':'Задний',fmt(a.x,1)+' / '+fmt(a.y,1),fmt(a.D,1)+' × '+fmt(a.L,1),fmt(a.D+6,1)]))+
 '<p>Длина включает фасад. Трубы со стенкой 3 мм. Сверьте посадочные диаметры, стыки, доступ к головке и припуски. Распорки, заданные только объёмом, в раскрой не входят.</p>'+ribParts()
}
// True orthographic projection and opaque shading of cylinders and ruled
// cones. Outer faces are schematic, always cut away on the observer side.
function bp22Svg(q,az=.58,el=.44,closed=false,print=false){
 const {w,h,d,t}=q,g=bp22Layout(q),{cut,front,rear}=g;
 const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el),right=sa>=0;
 const width=print?578:920,height=print?360:520;
 const k=Math.min((width-28)/(Math.abs(ca*w)+Math.abs(sa*d)),(height-26)/(ce*h+Math.abs(se)*(Math.abs(sa*w)+Math.abs(ca*d))));
 const pt=([x,y,z])=>[width/2+k*((x-w/2)*ca+(z-d/2)*sa),height/2+k*((y-h/2)*ce+se*((x-w/2)*sa-(z-d/2)*ca))].map(x=>x.toFixed(2)).join(',');
 let body='';
 const face=(points,fill,edge='#634128',a=1,lw=1)=>body+='<polygon points="'+points.map(pt).join(' ')+'" fill="'+fill+'" stroke="'+edge+'" stroke-width="'+lw+'" stroke-linejoin="round" opacity="'+a+'"/>';
 function panel(x,y,z,W,H,D,color,tint,op=1){
  const A=[x,y,z],B=[x+W,y,z],C=[x+W,y+H,z],E=[x,y+H,z],f=v=>[v[0],v[1],v[2]+D];
  const edge='#715b46';
  face(right?[B,C,f(C),f(B)]:[A,E,f(E),f(A)],tint,edge,op);
  face([A,B,f(B),f(A)],color,edge,op);
  face([A,B,C,E],color,edge,op)
 }
 const shade=(c,k)=>'rgb('+c.map(v=>Math.max(0,Math.min(255,Math.round(v*k)))).join(',')+')';
 // Facing toward the reader, or along the interior baffle normal.
 function tube(axis,centre,a,b,r1,r2,color,inner=0,entry=null,exit=null){
  const n=entry||exit?120:48,ring=(u,r,outline)=>Array.from({length:n},(_,i)=>{
   if(outline){
    const [dx,dy]=Frame29.boundary({outline,x:0,y:0,angle:q.contour29.angle},Math.PI/2-i*2*Math.PI/n);
    return [u,centre[1]+dy,centre[2]+dx]
   }
   const y=r*Math.cos(i*2*Math.PI/n),z=r*Math.sin(i*2*Math.PI/n);
   return axis==='x'?[u,centre[1]+y,centre[2]+z]:[centre[0]+z,centre[1]+y,u]
  });
  const ra=ring(a,r1,entry),rb=ring(b,r2,exit);
  const mesh=[];
  for(let i=0;i<n;i++){
   const j=(i+1)%n,u=(i+.5)*2*Math.PI/n;
   const dot=-(Math.cos(u)*se+Math.sin(u)*(axis==='x'?ca:-sa)*ce);
   const sh=shade(color,.74-.28*Math.cos(u)+.14*Math.sin(u)+.16*dot);
   mesh.push({dot,sh,quad:[ra[i],ra[j],rb[j],rb[i]]})
  }
  mesh.sort((a,b)=>a.dot-b.dot);
  for(const a of mesh)face(a.quad,a.sh,a.sh,1,.65);
  face(rb,shade(color,1.14),'#243744',1,1.2);
  if(inner>0)face(ring(b,inner),'#111e29','#465669',1,1.2);
  return ring
 }
 const z=d/2,y=h/2,x=cut+t-q.depth,fl=cut+t+driverExtension(q),r=q.diam/2;
 const profile=q.contour29;
 const mag=(profile?Frame29.inclined(profile).motor:q.dims?.d||q.diam*.53)/2,magX=x+(profile?.motor?.e||q.dims?.e||q.depth*.32),center=[0,y,z];
 const back=()=>{
  tube('x',center,cut,magX,r*.86,mag*.88,[76,91,105],0,profile?.cut);
  tube('x',center,magX+3,magX-2,mag*1.03,mag*1.03,[193,124,71]);
  tube('x',center,magX-2,x,mag,mag,[52,64,76],q.ventDia/2)
 };
 const cone=()=>{
  tube('x',center,cut+t,fl,r,r,[40,52,59],0,profile?.frame,profile?.frame);
  if(profile){
   const rim=(u,s,c)=>face(Array.from({length:120},(_,i)=>{
    const [dx,dy]=Frame29.boundary({outline:profile.cone,x:0,y:0,angle:profile.angle},i*Math.PI/60);
    return [u,y+dy*s,z+dx*s]
   }),c,c,1,.6);
   rim(fl+.25,1,'#c2864d');
   for(let i=0;i<24;i++){
    const a=i/23,bump=Math.sin(Math.PI*a);
    rim(fl+.3+q.diam*.015*bump,.98-.16*a,shade([36,43,51],.62+1.2*bump))
   }
   for(let i=0;i<32;i++)rim(fl+.34,.82-.82*i/32,shade([47,56,66],1.3-.88*i/31));
   for(const [a,b] of Frame29.bolts(profile,true)){
    const R=profile.bolts.dia/2;
    face(Array.from({length:16},(_,i)=>[fl+.45,y+b+R*Math.cos(i*Math.PI/8),z+a+R*Math.sin(i*Math.PI/8)]),'#b5c4c9','#788b93',1,.6)
   }
   return
  }
  const ring=(x,unit,c)=>face(Array.from({length:64},(_,i)=>[x,y+r*unit*Math.cos(i*Math.PI/32),z+r*unit*Math.sin(i*Math.PI/32)]),c,c,1,.65);
  ring(fl+.25,.925,'#c2864d');
  for(let i=0;i<34;i++){
   const a=i/33,bump=Math.sin(Math.PI*a);
   ring(fl+.3+q.diam*.015*bump,.90-.15*a,shade([36,43,51],.62+1.2*bump))
  }
  for(let i=0;i<40;i++)ring(fl+.34,.75-.48*i/39,shade([47,56,66],1.3-.88*i/39));
  for(let i=0;i<24;i++)ring(fl+.4,.28-.27*i/23,shade([49,59,69],.52+.95*i/23))
 };
 panel(0,0,d-t,w,h,t,'#c89461','#986239');
 panel(0,h-t,t,w,t,d-2*t,'#edc28e','#c19464');
 panel(right?0:w-t,t,t,t,h-2*t,d-2*t,'#e7bd90','#a47a53');
 if(right)back();else cone();
 // Through-cut panel, with a transparent front edge in the cutaway view.
 panel(cut,t,t,t,h-2*t,d-2*t,'#ffd9a1','#ce9861',.78);
 if(right)cone();else back();
 if(!closed)panel(right?w-t:0,t,t,t,h-2*t,d-2*t,'#e8c08f','#a97755',.16);
 const ports=[rear,front].filter(a=>a.D).sort((a,b)=>right?a.x-b.x:b.x-a.x);
 if(!closed){
  for(const a of ports)tube('z',[a.x,a.y,0],a.L,0,a.D/2+3,a.D/2+3,a===front?[25,166,153]:[70,136,208],a.D/2);
  face([[0,0,0],[w,0,0],[w,h,0],[0,h,0]],'none',print?'#506c70':'#b0c5d3',.65,1.4);
 }else{
  panel(right?w-t:0,t,t,t,h-2*t,d-2*t,'#ddad7c','#a5774c');
  panel(0,0,t,w,t,d-2*t,'#f3d09f','#b67a46');
  panel(0,0,0,w,h,t,'#e9bd89','#bc8353');
  for(const a of ports)tube('z',[a.x,a.y,0],0,-.1,a.D/2+3,a.D/2+3,a===front?[25,166,153]:[70,136,208],a.D/2);
 }
 if(print){
  const txt=(i,s,v=19)=>d21Text(604,i,s,v,'#16405a',600);
  body+=txt(40,bp22Name(q),23)+txt(84,[w,h,d].map(n=>fmt(n,1)).join(' × ')+' мм')+txt(114,'Толщина панелей '+fmt(t,1)+' мм',17)+
   txt(175,'Слева · за магнитом')+txt(202,fmt(rear.V,2)+' л · '+(rear.D?'Fb '+bp22Hz(rear.fb):'закрытая'),17)+
   txt(255,'Справа · перед диффузором')+txt(282,fmt(front.V,2)+' л · Fb '+bp22Hz(front.fb),17)+txt(338,'Перегородка · X '+fmt(cut,1)+' мм',17);
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+(print?960:width)+'" height="'+height+'" viewBox="0 0 '+(print?960:width)+' '+height+'">'+body+'</svg>'
}
function bp22Plan(q){
 const {w,h,t,d}=q,g=bp22Layout(q),{front,rear,cut,Z,H}=g;
 let body='';
 const rect=(x,y,w,h,fill='#fdf7ec',stroke='#38526b')=>body+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.7"/>';
 const circle=(x,y,r,fill='#d8edf0')=>body+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="#234858" fill="'+fill+'" stroke-width="1.7"/>';
 const text=(x,y,s)=>body+=d21Text(x,y,s,17,'#193d4a',600,'middle');
 function project(ax,ay,W,H,s,label,fn){
  const k=Math.min(395/W,238/H),x=ax-W*k/2,y=ay-H*k/2;
  text(ax,ay-136,label);rect(x,y,W*k,H*k);fn(x,y,k);text(ax,ay+146,s)
 }
 project(239,170,w,h,fmt(w,1)+' × '+fmt(h,1)+' мм','Фасад',(x,y,k)=>{
  for(const a of [front,rear])if(a.D)circle(x+k*a.x,y+k*a.y,k*(a.D/2+3));
 });
 project(717,170,Z,H,fmt(Z,1)+' × '+fmt(H,1)+' мм','Перегородка · со стороны конуса',(x,y,k)=>{
  if(q.contour29)body+=FrameSheets29.marks(q,717,170,k,1.5,'#fff');
  else{circle(717,170,k*q.diam/2,'#ced4d9');if(q.cut)circle(717,170,k*q.cut/2,'#fff')}
 });
 project(239,520,w,d,'Левая грань перегородки · X '+fmt(cut,1)+' мм','Горизонтальный разрез',(x,y,k)=>{
  rect(x+t*k,y+t*k,(w-2*t)*k,(d-2*t)*k,'white');
  rect(x+cut*k,y+t*k,t*k,Z*k,'#ecd19d');
  for(const a of [rear,front])if(a.D)rect(x+k*(a.x-a.D/2-3),y+(d-a.L)*k,(a.D+6)*k,a.L*k,a===front?'#aae0d7':'#aacfea');
  rect(x+(cut+t-q.depth)*k,520-q.diam*k*.24,Math.max(0,q.depth-t)*k,k*q.diam*.48,'#678093');
  const span=q.contour29?2*Frame29.ext(q.contour29.frame,q.contour29.angle)[0]:q.diam;
  rect(x+(cut+t)*k,520-span*k/2,k*q.flange,k*span,'#36516b');
 });
 project(717,520,d,h,fmt(d,1)+' × '+fmt(h,1)+' мм','Правая стенка',(x,y,k)=>{
  rect(x+t*k,y+t*k,Z*k,H*k,'#fff7ec');
 });
 text(480,718,'Основание камеры · фасад внизу разреза. Размеры отверстий сверить по спецификации.');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="742" viewBox="0 0 960 742">'+body+'</svg>'
}

let bp29Visible=false;
function bp29Snap(node){
 if(!node.bp29PreviousTitle)node.bp29PreviousTitle=node.getAttribute('aria-label');
 node.setAttribute('aria-label','Бандпасс. Потяните стенку, перегородку или трубу. Выберите деталь для точного ввода.')
}
function bp29Ribs(q,front){
 return (q.stiffeners||[]).reduce((v,r)=>{
  const side=r.face==='right'||r.face!=='left'&&(r.x1+r.x2)/2>=q.bp22.rear+q.t/2;
  return side===front?v+ribSize(r)*r.b*r.h/1e6:v
 },0)
}
function bp29Conflict(q){
 for(let i=0;i<(q.stiffeners||[]).length;i++){
  const e=ribProblem(q,i);if(e)return 'Ребро №'+(i+1)+' · '+e
 }
 return ''
}
function bp29ShiftRibs(q,src,dx){
 if(!dx||!src.stiffeners?.length)return;
 q.stiffeners=src.stiffeners.map(r=>['left','right'].includes(r.face)?r:{...r,x1:r.x1+dx,x2:r.x2+dx})
}
const bp29Names={left:'Задняя камера',right:'Передняя камера',divider:'Перегородка',lf:'Передняя труба',lr:'Задняя труба',h:'Высота',d:'Глубина',w:'Ширина'};
function bp29Value(src,key){
 const g=bp22Layout(src);
 return key==='left'?g.rear.width:key==='right'?g.front.width:key==='divider'?g.cut:src.bp22[key]??src[key]
}
function bp29Build(src,key,v,diam){
 const b={...src.bp22},q={...src,bp22:b},dx=v-bp29Value(src,key);
 const round=v=>+v.toFixed(5);
 if(!Number.isFinite(v))return {error:'Введите число.'};
 if(key==='divider')b.rear=round(v-q.t);
 else if(key==='left'||key==='right'){
  q.w=round(q.w+dx);
  if(key==='left'){b.rear=round(v);bp29ShiftRibs(q,src,dx)}
 }else if(key==='lf'||key==='lr'){
  b[key]=v;
  if(diam!==undefined)b['d'+key[1]]=diam
 }else q[key]=v;
 q.x=q.w/2;q.y=q.h/2;
 if(!['w','h','d'].every(k=>valid(k,q[k])))return {error:'Проверьте габариты корпуса.'};
 try{bp22Clean(b)}catch(e){return {error:e.message}}
 const geometry=bp22Layout(q);
 const error=bp22Fault(q,geometry)||bp29Conflict(q);
 return {q,geometry,error}
}
function bp29Exact(key){
 const src=p,pipe=key==='lf'||key==='lr',side=key==='left'||key==='right',front=key==='lf'||key==='right';
 const label=pipe?'Длина от фасада':side?'Ширина внутри':key==='divider'?'От левого края до перегородки':bp29Names[key];
 const block=(id,title,v)=>'<label class="field">'+title+'<div class="entry"><input type="number" step="any" min="0.01" required id="'+id+'" value="'+(+v.toFixed(4))+'"><span>мм</span></div></label>';
 modal(bp29Names[key],'<form id="bp29form"><div id="bp29exact">'+block('bp29num',label,bp29Value(p,key))+(pipe?block('bp29diam','Внутренний Ø',p.bp22['d'+key[1]]):'')+'</div><p id="bp29preview" role="status"></p><div class="row">'+(pipe||side?'<button type="button" class="outline" id="bp29target">'+(pipe?'Настроить Fb':'Задать литры')+'</button>':'')+'<div class="push"></div><button id="bp29apply" class="primary" type="submit">Применить</button></div></form>');
 const form=$('bp29form'),entry=$('bp29num');
 const test=()=>{
   const r=bp29Build(src,key,entry.valueAsNumber,pipe?$('bp29diam').valueAsNumber:undefined);
   const desc=c=>fmt(c.V,2)+' л'+(c.D?' · '+bp22Hz(c.fb):'');
   $('bp29preview').textContent=r.error||('Задняя '+desc(r.geometry.rear)+' / передняя '+desc(r.geometry.front));
   $('bp29apply').disabled=!!r.error;
   return r
 };
 form.oninput=test;form.onsubmit=e=>{e.preventDefault();const r=test();if(!r.error){$('dialog').close();replace(r.q)}};
 if($('bp29target'))$('bp29target').onclick=()=>{$('dialog').close();bp22Target(pipe?'F':'V',front?'f':'r')};
 test();entry.focus();entry.select()
}
function bp29Drag(t,phase,delta){
 if(phase==='start'){t.origin=p;t.v0=bp29Value(p,t.key);t.prev=p;return}
 if(!p.bp22||t.prev!==p)return;
 if(phase==='move'){
  let v=Math.round((t.v0+delta)*10)/10;
  if(view.magnet&&t.key==='divider'&&Math.abs(v-(t.origin.w-t.origin.t)/2)<4)v=(t.origin.w-t.origin.t)/2;
  let next=bp29Build(t.origin,t.key,v);
  t.warning=next.error;
  if(next.error){
   let a=bp29Value(p,t.key),b=v,ok=null;
   for(let i=0;i<16&&Math.abs(b-a)>.09;i++){
    const mid=Math.round((b+a)*5)/10;if(mid===a||mid===b)break;
    const c=bp29Build(t.origin,t.key,mid);
    if(c.error)b=mid;else{a=mid;ok=c}
   }
   if(!ok)return;
   next=ok
  }
  if(bp29Value(p,t.key)===bp29Value(next.q,t.key))return;
  p=t.prev=next.q;
  for(const k of ['w','h','d'])if($('v_'+k))$('v_'+k).value=p[k];
  const was=historyBusy22;historyBusy22=true;
  try{render()}finally{historyBusy22=was}
  return
 }
 if(phase==='click'){bp29Exact(t.key);return}
 const changed=t.origin!==p&&bp29Value(p,t.key)!==t.v0;
 if(phase==='cancel'||!changed){
   p=t.origin;
   const was=historyBusy22;historyBusy22=true;
   try{editor();render()}finally{historyBusy22=was}
 }else{
   push22(hist,JSON.stringify(t.origin));future22.length=0;mark22=true;
   editor();render()
 }
 if(t.warning&&phase!=='cancel')notify(t.warning)
}
function bp22Scene(){
 const g=bp22Layout(p);
 bp29Snap($('model3d'));scene.update(p,{...view,bp29:{g,names:bp29Names,on:bp29Drag}})
}
function bp22Readout(){if(p.bp22)bp22Stats()}

