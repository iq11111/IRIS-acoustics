 return {read,write};
}

// IRIS 29.1. One-driver WPR adapter and independent, small-signal comparison.
// Data sources and checks are listed in win23-test.cjs. No WinISD execution.
// Dimensionless circuit uses s = jw/ws, impedance unit ws*Mms and piston area
// referred to the diaphragm. Le, room, panel modes and nonlinearities omitted.
function win23(){
 const c=343.684120962152,rho=1.20095217714682,tau=2*Math.PI;
 const kinds=['sealed','vented','bp4','bp6'];
 const inside=(x,lo=1e-8,hi=1e8)=>Number.isFinite(x)&&x>=lo&&x<=hi;
 const fail=m=>{throw Error('WinISD · '+m)};
 const fmt=x=>String(+x.toFixed(3)).replace('.',',');
 const coincides=(x,y)=>Math.abs(x-y)<=0.001*Math.max(Math.abs(x),Math.abs(y));
 const tune=(q,speed)=>speed/tau*Math.sqrt((Math.PI/4)*q.pd*q.pd/(q.net*(q.pl+q.end*q.pd)));
 // mm² / (litre * mm) is numerically m⁻². 'end' multiplies diameter once.
 function read(text){
  if(typeof text!=='string'||text.length>5000000||text.includes('\0'))fail('Нужен текстовый файл WPR до 5 МБ.');
  const f=Object.create(null);
  let group;
  for(const raw of text.replace(/^\uFEFF/,'').split(/\r\n?|\n/)){
   const line=raw.trim();
   if(!line||/^[;#]/.test(line))continue;
   if(line.length>10000)fail('Слишком длинная строка в проекте.');
   const header=line.match(/^\[([a-z0-9._ -]+)\]$/i);
   if(header){
    const key=header[1].toLowerCase();
    if(f[key])fail('Повтор раздела проекта.');
    group=f[key]=Object.create(null);continue;
   }
   const i=line.indexOf('=');
   if(!group||i<=0)fail('Неизвестный формат WPR.');
   const key=line.slice(0,i).trim().toLowerCase();
   if(!/^[a-z0-9._ -]+$/.test(key)||key in group)fail('Повтор или ошибка имени поля.');
   group[key]=line.slice(i+1).trim();
  }
  function num(section,key,lo=1e-14,hi=1e9,missing){
   const s=f[section]?.[key]?.replace(',','.');
   if(s==null&&missing!==undefined)return missing;
   if(!s||s.length>48||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)||!inside(+s,lo,hi))
    fail('Проверьте поле '+key+' в разделе '+section+'.');
   return +s;
  }
  const b=(...a)=>num('box',...a),d=(...a)=>num('driver',...a);
  const kind=kinds[b('btype',0,3)],notes=['В WPR хранятся входы проекта. Файл не содержит отсчётов АЧХ или F3.'];
  if(!kind)fail('Поддерживаются ЗЯ, ФИ, БП‑4 и параллельный БП‑6.');
  if(b('nd')!==1||b('isobarik',0)!==0||b('med',0)!==0||b('dtvc',-300)!==0)fail('Нужна одна головка без изобарической пары, нагрева или добавочной массы.');
  if(num('filters','count',0)!==0||num('simulatoroptions','flatresponse',0,1,0)||num('simulatoroptions','tlports',0,1,0))
   fail('Отключите фильтры, FlatResponse и расчёт портов в режиме линии.');
  const name=[f.driver?.brand,f.driver?.model].filter(Boolean).join(' ').replace(/[\x00-\x1f<>]/g,'').trim().slice(0,120)||'Динамик WPR';
  const p={name,kind,notes,fs:d('fs'),qes:d('qes'),qms:d('qms'),re:d('re'),sd:d('sd')*1e4,vas:d('vas')*1e3,le:d('le',0)*1000,pe:d('pe',0),xmax:d('xmax',0)*1000,rs:num('signalsource','rg',0),watts:num('signalsource','p',0),vcInd:num('simulatoroptions','vcind',0,1,0)};
  const speed=d('c',0,1000,0);
  if(speed)p.speed=speed;
  const qts=d('qts',0,1e6,0);
  if(qts)p.qts=qts;
  if(qts&&Math.abs(qts*(1/p.qms+1/p.qes)-1)>.05)notes.push('Qts не согласуется с Qes и Qms в пределах 5 %.');
  if(p.le>0)notes.push(p.vcInd?'В WPR учёт Le включён.':'Значение Le сохранено. Режим VCInd выключен или не задан.');
  if(['IRIS 23','IRIS 24','IRIS 25','IRIS 26','IRIS 27','IRIS 28','IRIS 29','IRIS 29.1'@IRIS_NEW_CREATOR@].includes(f.projectinfo?.creator))notes.push('Файл подготовлен IRIS. Сам файл не подтверждает пересчёт в WinISD.');
  function chamber(s,port){
   const q={net:b('v'+s)*1000,ql:b('ql'+s),qa:b('qa'+s)},freq=b('f'+s,0);
   if(!port){if(freq>0)q.fc=freq;return q}
   const v=(...a)=>num(s==='f'?'ventfront':'ventrear',...a);
   if(v('num')!==1||v('shape')!==1)fail('Для каждой открытой камеры нужна одна круглая труба.');
   Object.assign(q,{fb:freq,qp:b('qp'+s),pd:v('dia1')*1000,pl:v('len')*1000,end:v('endcorrection',0,5)});
   if(!freq)fail('Для трубы не задана частота.');
   const area=v('carea',0),Ab=b('sd'+s+'port',0,1000,0),A=Math.PI*(q.pd/2000)**2;
   if((area&&!coincides(area,A))||(Ab&&!coincides(Ab,A)))fail('Проверьте площадь и диаметр трубы.');
   if(!coincides(v('fb'),freq)||!coincides(v('vb')*1000,q.net))fail('Объём или настройка в Box и Vent не совпадают. Пересохраните проект в WinISD.');
   if(!coincides(tune(q,c),freq))notes.push('При 20 °C и 30 % влажности размеры трубы дают '+fmt(tune(q,c))+' Гц, в WPR задано '+fmt(freq)+' Гц. Уточните воздух, длину и настройку.');
   return q;
  }
  const r=chamber('r',kind==='vented'||kind==='bp6');
  if(kind.startsWith('bp')){
   p.front=chamber('f',true);p.rear=r;p.net=p.front.net+r.net;p.fb=p.front.fb;if(p.rear.fb)p.fbRear=p.rear.fb;p.qicl=b('qiclfr');
  }else Object.assign(p,r);
  if(kind!=='sealed')notes.push('Fb в WPR — заданная настройка. Она может отличаться от расчёта по длине.');
  return p;
 }
 // Both writer and live view operate on the same geometry, including the
 // same computed frequency at fixed duct length. Never adjust net volumes.
 function setup(p){
  if(!p||!kinds.includes(p.kind)||p.simple!==true||p.hp||p.lp||
    !inside(p.fs,1,5000)||!inside(p.vas,1e-4,1e5)||!inside(p.qes,.001,1000)||!inside(p.qms,.001,1000)||
    !inside(p.re,.01,1000)||!inside(p.rs,0,1000)||!inside(p.le,0,1000))return null;
  const notes=[],bp=p.kind.startsWith('bp'),qicl=p.qicl??100;
  if(bp&&!inside(qicl,.01,1e6))return null;
  function chamber(a,port){
   if(!a||!inside(a.net,1e-4,1e5)||!inside(a.ql,.01,1e6)||
     (a.gamma??p.gamma??1)!==1||!['1','none'].includes(String(a.fill??p.fill??'1')))return null;
   const q={net:a.net,ql:a.ql,qa:a.qa??p.qa??100,qp:100};
   if(!inside(q.qa,.01,1e6))return null;
   if(a.qa==null&&p.qa==null)notes.push('Qa не задана. Для сравнения принята 100.');
   if(port){
    q.pd=a.pd;q.pl=a.pl;q.end=a.end??p.end??.732;q.qp=a.qp??100;
    if(!inside(q.pd,1,5000)||!inside(q.pl,.1,1e5)||!inside(q.end,0,5)||!inside(q.qp,.01,1e6))return null;
    q.fb=tune(q,c);
    if(!inside(q.fb,.1,1e4))return null;
    if(a.qp==null)notes.push('Qp не задана. Для сравнения принята 100.');
   }
   return q;
  }
  const rear=chamber(bp?p.rear:p,p.kind==='vented'||p.kind==='bp6'),front=bp?chamber(p.front,true):null;
  if(!rear||(bp&&!front))return null;
  notes.unshift('Малый сигнал, одна головка, без фильтров, комнаты, нагрева и поправки на положение. VCInd выключен, Le не участвует в АЧХ.');
  if(p.kind!=='sealed')notes.push('Одна круглая труба на открытую камеру. Fb по Гельмгольцу при тех же размерах и чистых объёмах. c ≈ 343,68 м/с при 20 °C, 30 % и 101 325 Па. Потери в трубе заданы постоянной Qp.');
  if(bp)notes.push('Связь камер Qiclfr = '+fmt(qicl)+(p.qicl==null?' принята по примеру WPR.':' из входных данных.'));
  return {p,rear,front,bp,qicl,notes:[...new Set(notes)]};
 }
 // Fixed-Q comparison at the chamber's nominal angular frequency.
 // Rl || (Ra + 1/sC) || (Rp + sM). A leak radiates with its port.
 // For BP the chambers are connected by an extra R = Qiclfr*ws*Mms.
 const add=([a,b],[x,y])=>[a+x,b+y],sub=([a,b],[x,y])=>[a-x,b-y];
 const mul=([a,b],[x,y])=>[a*x-b*y,a*y+b*x],inv=([x,y])=>[x/(x*x+y*y),-y/(x*x+y*y)];
 function solve({p,rear,front,bp,qicl}){
  const t=1/p.qms+(p.re/(p.re+p.rs))/p.qes;
  function load(q){
   const a=p.vas/q.net,k=q.fb?q.fb/p.fs:Math.sqrt(1+a);
   const rl=a*q.ql/k,ra=(q.fb?a/k:k)/q.qa,rp=a/k/q.qp;
   function sample(x){
    const cap=inv([ra,-a/x]),port=q.fb?inv([rp,x*a/(k*k)]):[0,0];
    const y=add([1/rl,0],port),z=inv(add(cap,y));
    return {z,rad:mul(z,y),stored:mul(z,cap)};
   }
   return {sample,a,k,rl,ra};
  }
  const back=load(rear),face=bp?load(front):null;
  function db(f){
   if(!inside(f))return NaN;
   const x=f/p.fs,driver=[t,x-1/x],r=back.sample(x);
   let numerator=r.stored,denominator=add(driver,r.z);
   if(bp){
    const h=face.sample(x),both=add(r.z,h.z);
    numerator=sub(h.rad,r.rad);
    denominator=add(both,mul(driver,add([1,0],mul([1/qicl,0],both))));
   }
   return 20*Math.log10(x*Math.hypot(...numerator)/Math.hypot(...denominator));
  }
  // Factor the lossy cubic using its isolated real root. If all roots
  // are real, remove the slowest pole, retaining the faster pair.
  function closed(){
   const {a,rl,ra}=back,g=a/(ra+rl),b=t+g+ra*rl/(ra+rl),c1=1+g*(t+rl);
   const poly=x=>x*(x*(x-b)+c1)-g;
   let lo=0,hi=b+c1+g+1;
   if(b*b>3*c1){
    const first=c1/(b+Math.sqrt(b*b-3*c1));
    if(poly(first)>=0)hi=first;
   }
   for(let j=0;j<90;j++){const m=(lo+hi)/2;if(poly(m)<0)lo=m;else hi=m}
   const root=(lo+hi)/2,k=Math.sqrt(g/root);
   return {fc:p.fs*k,qtc:k/(b-root)};
  }
  return {db,...(p.kind==='sealed'?closed():{})};
 }
 // Derived half-power limits. For bandpass use the connected region
 // that contains the dominant peak, not the span across separate lobes.
 function bounds(db,bp){
  let peakHz=1,peak=-Infinity;
  for(let i=0;i<=1440;i++){
   const f=2**(i/120),d=db(f);
   if(d>peak){peak=d;peakHz=f}
  }
  if(!Number.isFinite(peak))return {};
  const level=(bp?peak:0)-10*Math.log10(2);
  function edge(start,step){
   let a=start;
   for(let i=1;i<=1440;i++){
    const b=start*2**(step*i/120);
    if(b<1||b>4096)break;
    if(db(b)<level){
     let l=a,h=b;
     for(let j=0;j<32;j++){const x=(l+h)/2;if(db(x)>=level)l=x;else h=x}
     return (l+h)/2;
    }
    a=b;
   }
  }
  if(peak<level)return {};
  const out={f3:edge(peakHz,-1)};
  if(bp)Object.assign(out,{hi:edge(peakHz,1),peakHz,peak});
  return out;
 }
 function estimate(p){
  const s=setup(p);
  if(!s)return null;
  const v=solve(s),{front,rear,bp,notes}=s;
  const out=bp?{rear,front,fb:front.fb,fbRear:rear.fb,net:rear.net+front.net}:rear;
  notes.push('АЧХ — независимый расчёт IRIS по схеме с утечками. Проверена на одном примере WinISD с W5‑1138SMF в диапазоне 10–300 Гц. Корпус считается акустически малым.');
  notes.push('F3 определена по спаду на 3,01 дБ '+(bp?'от наибольшего пика, без перехода через провал.':'от уровня 0 дБ.')+' Это оценка по кривой.');
  return {kind:p.kind,...out,...v,...bounds(v.db,bp),notes};
 }
 function write(p){
  const s=setup(p);
  if(!s||!inside(p.xmax,0,500)||!inside(p.pe,0,1e7)||!inside(p.sd,.01,1e6))return null;
  const {rear,front,bp,qicl,notes}=s;
  const Sd=p.sd/1e4,Vas=p.vas/1e3,Xmax=p.xmax/1e3,Re=p.re,Fs=p.fs,w=tau*Fs;
  const Cms=Vas/(rho*c*c*Sd*Sd),Mms=1/(w*w*Cms),Rms=w*Mms/p.qms,BL=Math.sqrt(w*Mms*Re/p.qes);
  const no=tau*tau*Fs**3*Vas/(c**3*p.qes),SPL=109+10*Math.log10(no*rho*c*c/tau),Vd=Sd*Xmax;
  if(!inside(no,1e-14,1)||!inside(Mms,1e-8,1000)||!inside(BL,.00001,1e4))return null;
  const model=String(p.name??'').replace(/[^a-zA-Z0-9_. +()-]/g,' ').replace(/\s+/g,' ').trim().slice(0,60)||'Driver';
  const day=new Date().toISOString().slice(0,10).replace(/-/g,'');
  const znom=inside(p.znom,.01,1000)?p.znom:0;
  const disp=inside(p.disp,0,1e5)?p.disp/1e3:0;
  const driver={Brand:'IRIS',Model:model,Manufacturer:'',ProvidedBy:'IRIS',Comment:'IRIS @IRIS_VERSION@ - linear comparison',DateAdded:day,DateModified:day,
   Qts:1/(1/p.qms+1/p.qes),Znom:znom,Fs,Pe:p.pe,SPL,Re,Le:p.le/1000,fLe:0,KLe:0,BL,Xmax,Cms,Qms:p.qms,Qes:p.qes,Rms,Mms,Sd,Vas,Dia:0,Vd,no,
   Dd:Math.sqrt(4*Sd/Math.PI),EBP:Fs/p.qes,numVC:1,Hc:0,Hg:0,SPLmax:p.pe?SPL+10*Math.log10(p.pe)-3:0,
   SPLmaxLF:Vd?20*Math.log10(rho*(tau*20)**2*Vd/(tau*Math.SQRT2*2e-5)):0,USPL:SPL+10*Math.log10(8/Re),alfaVC:.0039,Rt:0,Ct:0,
   gamma:BL/Mms,Rme:BL*BL/Re,Mpow:BL/Math.sqrt(Re),Mcost:0,Gloss:Xmax?9.80665/(w*w*Xmax):0,VCCon:1,c,roo:rho,
   Thick:0,Depth:0,MagDepth:0,Magnet:0,Basket:0,Outer:0,Vcd:0,DVol:disp};
  const state=Array(49).fill('N');
  for(const i of [2,3,5,6,10,13,14,18,20,24,30,47,48,49])state[i-1]='E';
  for(const i of [4,9,12,15,16,17,19,22,23,27,28,29,33,34,35,36,38])state[i-1]='C';
  if(znom)state[0]='E';
  if(disp)state[45]='E';
  driver.ParState=state.join('');
  const area=q=>q?.fb?Math.PI*(q.pd/2000)**2:0;
  const Fr=rear.fb??(bp?Fs*Math.sqrt(1+p.vas/rear.net):solve(s).fc);
  const box={BType:kinds.indexOf(p.kind),Vf:front?front.net/1e3:0,Ff:front?.fb??0,Qlf:front?.ql??10,Qaf:front?.qa??100,Qpf:front?.qp??100,
   Vr:rear.net/1e3,Fr,Qlr:rear.ql,Qar:rear.qa,Qpr:rear.qp,Vc:0,Fc:0,Qlc:0,Qac:0,Qpc:0,Qiclfr:qicl,Qiclfc:0,Qiclcr:0,
   T:293.15,p:101325,phi:.3,d:1,Med:0,Nd:1,Angle:0,Isobarik:0,alfaVC:.0039,dTVC:0,Sdfport:area(front),Sdrport:area(rear)};
  const vent=q=>({Num:q?.fb?1:0,Shape:1,Fb:q?.fb??0,Vb:q?.fb?q.net/1e3:0,dia1:q?.fb?q.pd/1e3:0,dia2:q?.fb?q.pd/1e3:0,
   carea:area(q),len:q?.fb?q.pl/1e3:0,endcorrection:q?.end??.732,crosscalc:1});
  const data={ProjectInfo:{Description:'IRIS normalized comparison',Creator:'IRIS @IRIS_VERSION@',CreateDate:day,ModifyDate:day},Driver:driver,Box:box,
   VentFront:vent(front),VentRear:vent(rear),VentIntra:vent(null),PlotSettings:{Color:9329119,Width:1},SignalSource:{Rg:p.rs,P:1},
   Filters:{Count:0},SimulatorOptions:{VCInd:0,FlatResponse:0,TLPorts:0}};
  const num=x=>String(+x.toPrecision(15)).replace('.',',').replace('e','E');
  const text=Object.entries(data).map(([k,group])=>'['+k+']\r\n'+Object.entries(group).map(([key,v])=>key+'='+(typeof v==='number'?num(v):v)).join('\r\n')).join('\r\n\r\n')+'\r\n';
  const check=read(text);
  if(check.kind!==p.kind||!coincides(check.vas,p.vas)||!coincides(check.sd,p.sd))fail('Ошибка преобразования единиц WPR.');
  notes.push('WPR подготовлен для сравнения Transfer function magnitude при 1 Вт. Ватты не пересчитаны из напряжения IRIS. Сравнивайте нормированную АЧХ.');
  notes.push('Формат проверен обратным чтением. Контрольный БП‑6 открыт в WinISD 0.7.0.950. Сам экспорт программу не запускает. В файле десятичная запятая, имена записаны латиницей. Перед выводами сверьте поля после открытия.');
  return {text,name:'IRIS-'+p.kind+'.wpr',notes};
 }
 return {read,write,estimate};
}

// IRIS 29.1 · JBL SpeakerShop. Only the data columns active in the BDS are read.
// The compact equations below are independent engineering approximations.
// Their regression checks use saved numbers rather than a running JBL process.
function jbl23(){
 const pi=Math.PI, inch=25.4, ft3=28.316846592, squareInch=6.4516;
 const ok=x=>Number.isFinite(x)&&x>0, within=(x,lo,hi)=>x>=lo&&x<=hi;
 const fail=t=>{throw Error('JBL SpeakerShop · '+t)};
 const nfc=v=>v.replace(/[\x00-\x1f\x7f<>"\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,100);
 const fm=(v,n=6)=>Number.isFinite(v)?String(+v.toFixed(n)).replace('.',','):'—';
 const qOf=p=>1/(1/p.qms+1/p.qes);
 // Equivalent constant + Leff obtained from the 308 saved Helmholtz branches.
 // Physical, not effective, Vb for port geometry. n identical ducts.
 function fbAt({pd,pl,net,count=1}){
  const d=pd/1000,l=pl/1000;
  return 340.06666/(2*pi)*Math.sqrt(count*pi*d*d/4/(net/1000*(l+count**.25*d)))
 }
 function read(text){
  if(typeof text!=='string'||text.length>5000000||text.includes('\0'))fail('Нужен текстовый проект BDS до 5 МБ.');
  const rows=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
  if(!/^"?v5\.10"?$/i.test(rows[1]?.trim())||rows.length<1125||rows.length>1128||rows.slice(1126).some(x=>x.trim()))fail('Нужен полный проект BDS v5.10 с известной структурой.');
  const num=(i,min=0,max=1e8)=>{
   const s=rows[i].trim().replace(',','.');
   if(s.length>40||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)||!within(+s,min,max))fail('Проверьте число в строке '+(i+1)+' проекта BDS.');
   return +s;
  };
  const pos=i=>num(i,1e-12), near=(x,y)=>Math.abs(x/y-1)<.06;
  const mode=num(861),bp=mode===3,style=bp?num(882):0;
  if((mode!==2&&!bp)||num(918)!==mode||bp&&![1,2,3].includes(style))fail('Подтверждён импорт активных проектов ФИ, БП‑4 и БП‑6 v5.10. Для других типов используйте экспорт АЧХ.');
  const kind=bp?(style===1?'bp4':'bp6'):'vented';
  const p={kind,name:[nfc(rows[12]),nfc(rows[13])].filter(Boolean).join(' ')||'Головка JBL',
   fs:pos(18),vas:pos(20)*ft3,qms:pos(19),qes:pos(27),qts:pos(33),re:pos(28),le:num(29),sd:pos(25)*squareInch,
   xmax:num(24)*inch,pe:num(32),f3:pos(bp?877:876)};
  if(!near(p.qts,qOf(p))||!near(pos(25),pi*pos(26)**2/4)||!near(p.fs,1000/(2*pi*Math.sqrt(pos(21)*pos(22)))))fail('Проверьте Fs, Sd и Qts. Не сходятся контрольные поля динамика BDS.');
  const notes=['Сохранённые поля JBL v5.10. Взяты чистые физические объёмы. Проверьте фильтры, сопротивление и дату пересчёта в самой программе.'];
  const multi=pos(15),assembly=num(16),limited=[];
  if(!Number.isInteger(multi)||![[1,0],[2,1],[2,3]].some(([m,a])=>multi===m&&assembly===a))fail('Неизвестная схема соединения головок BDS.');
  if(assembly===3)limited.push('изобарическая пара');
  if(assembly===1)limited.push('две головки и три камеры');
  if(style===3)limited.push('БП‑6 варианта B');
  if(style===2)notes.push('БП‑6 варианта A. Перед сравнением проверьте, что обе трубы выходят наружу.');
  if(assembly===1&&!bp)fail('Неизвестная двухголовочная схема ФИ.');
  function chamber(i){
   const net=pos(i===2?920:919)*ft3;
   if(i===1&&style===1)return {net,fc:pos(871)};
   const count=num(900+i,1,3);
   if(!Number.isInteger(count))fail('Неверное число труб.');
   const v={net,pd:pos(907+i)*inch,pl:pos(911+i)*inch,count,fb:pos(870+i)};
   if(count>1)limited.push((i===1?'задняя камера':i===2?'передняя камера':'ФИ')+' с '+count+' трубами');
   const expected=fbAt({...v,net:assembly===1&&i===1?net/2:net});
   if(Math.abs(expected/v.fb-1)>.01)fail('Настройка и геометрия трубы противоречат образцам JBL более чем на 1 %. Проверьте длину, объём, единицы и пересчитайте проект.');
   return v;
  }
  if(bp){
   p.hi=pos(878);if(p.hi<=p.f3)fail('Верхняя граница полосы не выше нижней.');
   p.rear=chamber(1);p.front=chamber(2);
   p.fb=p.front.fb;
   if(p.rear.fb)p.fbRear=p.rear.fb;
   if(style===1)notes.push('В задней закрытой камере показан резонанс Fc. Сравнение границ зависит от способа выбора опорного уровня.');
  }else{
   Object.assign(p,chamber(0));
   p.ql=pos(1124);
   p.gamma=pos(863)*ft3/(p.net*(assembly===3?2:1));
   if(!within(p.gamma,.9,1.6))fail('Несогласованные физический и акустический объёмы ФИ в BDS.');
   notes.push('Отношение объёмов с учётом заполнения γ ≈ '+fm(p.gamma,3)+'. F3 в проверенных BDS ФИ близка к −3 дБ от опорной полки.');
  }
  if(limited.length){
   p.sourceKind=p.kind;p.kind='other';
   notes.push('Прямое сравнение исключено. В файле '+limited.join(', ')+'. Данные динамика приведены для одной головки.');
  }
  return {...p,notes};
 }
 // Threshold of the fourth-order high-pass transfer function relative to its
 // reference shelf. More than one up-crossing makes a single F3 ambiguous.
 function crossing(db,fs,fb){
  let a=Math.min(fs,fb)/64,prev=db(a)+3,cross;
  const scale=(64*Math.max(fs,fb)/a)**(1/1024);
  for(let i=1;i<=1024;i++){
   const b=a*scale,next=db(b)+3;
   if(prev<0&&next>=0){
    if(cross)return null;
    let lo=a,hi=b;
    for(let k=0;k<44;k++){const x=(lo+hi)/2;if(db(x)<-3)lo=x;else hi=x}
    cross=(lo+hi)/2;
   }
   a=b;prev=next;
  }
  return cross||null
 }
 function estimate(p){
  if(!p||p.simple!==true||!['sealed','vented','bp4','bp6'].includes(p.kind)||p.hp>0||p.lp>0)return null;
  const notes=['Оценка IRIS по сохранённым образцам JBL SpeakerShop v5.10. Запуска JBL и измерений нет.'];
  const out={notes},bp=p.kind==='bp4'||p.kind==='bp6';
  let extra=false;
  if(p.kind!=='sealed'){
   const ports=bp?(p.kind==='bp4'?[p.front]:[p.front,p.rear]):[p];
   if(ports.some(v=>!v||![v.pd,v.pl,v.net].every(ok)||(v.count??1)!==1))return null;
   const fbs=ports.map(v=>fbAt(v));
   if(!fbs.every(ok))return null;
   out.fb=fbs[0];
   if(bp){out.front={fb:fbs[0]};if(fbs.length===2){out.rear={fb:fbs[1]};out.fbRear=fbs[1]}}
   notes.push('Для одной круглой трубы Fb = 340,067/(2π)·√(S/(V·(L + D))) в СИ. V — чистый физический объём. Это численный эквивалент по 224 BDS. Проверены 226 одиночных труб и 82 группы одинаковых труб.');
   extra=ports.some((v,i)=>!within(v.pd,50.799,152.401)||!within(v.pl,32.054,626.429)||!within(v.net,5.663,283.169)||!within(fbs[i],19.999,85.001));
   if(extra)notes.push('За диапазоном образцов труб. Оценка не проверена. В выборке D 50,8–152,4 мм, L 32–627 мм, камеры 5,66–283 л, Fb 20–85 Гц.');
   if(bp){
    notes.push('Для бандпасса оценена только настройка открытых камер. Для F3 и АЧХ нужен результат самой программы.');
    return out;
   }
  }
  const gamma=p.gamma,qt=qOf(p);
  if(![p.net,p.fs,p.vas,p.qms,p.qes,qt,gamma].every(ok)||!within(gamma,.9,1.6)||p.kind==='vented'&&!ok(p.ql))return out.fb?out:null;
  const alpha=p.vas/(p.net*gamma),fs=p.fs;
  if(!ok(alpha))return out.fb?out:null;
  notes.push('Малый сигнал, одна головка, опорная полка 0 дБ. Использованы Fs, Vas, Qts из Qes и Qms, акустический объём V = γ·Vb с γ = '+fm(gamma,3)+'. Без Le, внешнего Rs, фильтров, нагрева, разности путей и нелинейных потерь. Проверены только отдельные показатели, форма АЧХ независимо не проверена.');
  extra=!within(fs,24,67)||!within(qt,.337,.645)||!within(p.vas,7.78,362.5);
  if(p.kind==='sealed'){
   const h=Math.sqrt(1+alpha),qtc=1/(1/(qt*h)+.1),fc=h*fs,u=1/qtc**2-2;
   const f3=fc*Math.sqrt((u+Math.hypot(u,2))/2);
   if(![qtc,fc,f3].every(ok))return null;
   Object.assign(out,{qtc,fc,f3,db:f=>{
    if(!ok(f))return NaN;
    const x=f/fc;return 20*Math.log10(x*x/Math.hypot(1-x*x,x/qtc));
   }});
   notes.push('ЗЯ, модель второго порядка. Fc = Fs·√(1 + Vas/V), 1/Qtc = Fs/(Qts·Fc) + 1/10. F3 при −3,0103 дБ. Добавка 1/10 соответствует вспомогательным полям в 14 из 15 разных наборов BDS с паспортным Qts. В одном расхождение до 13 %. Активных образцов ЗЯ нет.');
   extra=extra||!within(p.net*gamma,6.07,170.57)||!within(qtc,.70,1.01);
  }else{
   const h=out.fb/fs,ql=p.ql;
   out.db=f=>{
    if(!ok(f))return NaN;
    const x=f/fs,x2=x*x;
    const re=(1-x2)*(h*h-x2)-x2*(alpha+h/(qt*ql));
    const im=x*((1-x2)*h/ql+(h*h-x2)/qt);
    return 20*Math.log10(x2*x2/Math.hypot(re,im));
   };
   const f3=crossing(out.db,fs,out.fb);
   if(f3)out.f3=f3;else notes.push('Единая граница F3 не определена. Проверьте пересечения −3 дБ.');
   notes.push('ФИ, модель четвёртого порядка с QL = '+fm(ql,2)+' и без отдельного сопротивления трубы. F3 при −3 дБ от полки. На 84 BDS при их акустических объёмах и QL расхождение с полем F3 до 0,1 Гц. В образцах γ = 1,1 и QL = 5 или 7.');
   extra=extra||Math.abs(gamma-1.1)>.001||![5,7].includes(ql)||!within(p.net,7.079,283.169)||!within(out.fb,22.99,47.01);
  }
  if(extra)notes.push('Параметры выходят за проверенные сочетания. F3 и кривая являются экстраполяцией. В выборке Fs 24–67 Гц, Qts 0,34–0,64 и Vas 7,8–362 л.');
  return out;
 }
 function write(p){
  const labels={sealed:'Закрытый ящик',vented:'Фазоинвертор',bp4:'Бандпасс четвёртого порядка',bp6:'Параллельный бандпасс шестого порядка'};
  if(!p||p.simple!==true||!Object.hasOwn(labels,p.kind)||![p.fs,p.qes,p.qms,p.vas,p.sd,p.re].every(ok))return null;
  const bp=p.kind==='bp4'||p.kind==='bp6';
  const vals=['IRIS @IRIS_VERSION@ → JBL SpeakerShop','Карточка для ручного ввода. В JBL откройте новый проект и выберите одну головку. Это текстовый файл, его нельзя открывать как BDS.','',labels[p.kind],nfc(String(p.name||'')),
   'Fs = '+fm(p.fs)+' Гц','Qes = '+fm(p.qes),'Qms = '+fm(p.qms),'Qts ≈ '+fm(qOf(p)),
   'Vas = '+fm(p.vas)+' л = '+fm(p.vas/ft3)+' ft³','Re = '+fm(p.re)+' Ом','Le = '+fm(p.le)+' мГн',
   'Sd = '+fm(p.sd)+' см² = '+fm(p.sd/squareInch)+' in²','Xmax = '+fm(p.xmax)+' мм = '+fm(p.xmax/inch)+' in','Pe = '+fm(p.pe)+' Вт'];
  for(const [x,port,label] of (bp?[[p.rear,p.kind==='bp6','Задняя камера'],[p.front,true,'Передняя камера']]:[[p,p.kind==='vented','Короб']])){
   if(!x||!ok(x.net)||port&&(!ok(x.pd)||!ok(x.pl)||(x.count??1)!==1))return null;
   vals.push('',label,'Vb = '+fm(x.net)+' л = '+fm(x.net/ft3)+' ft³ (чистый объём)');
   if(ok(x.ql))vals.push('QL = '+fm(x.ql));
   if(port)vals.push('Одна круглая труба','D = '+fm(x.pd)+' мм = '+fm(x.pd/inch)+' in','L = '+fm(x.pl)+' мм = '+fm(x.pl/inch)+' in',
    'Если JBL запрашивает Fb, начните с '+fm(fbAt(x),3)+' Гц по оценке IRIS для образцов JBL. После расчёта проверьте фактическую длину трубы.');
  }
  vals.push('','Используйте только одну систему единиц в соответствующих полях. Повторно вычитать головку и трубы из Vb не нужно.',
   'Проверьте заполнение и потери. Условия IRIS для проверки — γ = '+fm(p.gamma)+', Rs = '+fm(p.rs)+' Ом, c = '+fm(p.speed)+' м/с.',
   'Убедитесь, что в JBL выбрана правильная схема. Сохраните пересчитанный проект под новым именем. Для сверки вернитесь к разделу сравнения в IRIS.');
  if(p.kind==='sealed')vals.push('Для ЗЯ используйте таблицу АЧХ. Импорт активного ЗЯ из BDS не подтверждён.');
  return {text:'\uFEFF'+vals.join('\r\n'),name:'IRIS-JBL-'+p.kind+'.txt',notes:['Карточка для ручного ввода в JBL, не проект BDS. Автоматический запуск и пересчёт в SpeakerShop не выполняются.']};
 }
 return {read,write,estimate};
}

function equivBP23(q){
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
  const Mp=a.D?rho*a.leff*.001/a.area:0,Rp=w0*Mp/a.qp,G=w0*Cb/a.ql,Ra=0;
  Object.assign(a,{Cb,Mp,Rp,G,Ra});
  return w=>{
   const Yp=Mp?inv([Rp,w*Mp]):[0,0],Yc=inv([Ra,-1/(w*Cb)]);
   const Z=inv(add(add(Yc,Yp),[G,0]));
   const u=w*(a.path-dist)/c;
   return {Z,Yp,k:[Math.cos(u)/a.path,-Math.sin(u)/a.path]}
  }
 }
 for(const a of [front,rear]){
  a.path=dist;a.qp=Infinity;a.ql=a.D?1/(1/a.ql+.01):Infinity;
  if(a.D){a.leff=(a.D+a.L)/1.1;a.fb=c/tau*Math.sqrt(a.area*1e6/(a.V*a.leff))}
 }
 const F=chamber(front),B=chamber(rear);
 const limitHz=Math.min(c*500/Math.max(g.H,g.Z,front.width,rear.width),c*250/Math.max(front.leff,rear.leff));
 const rows=[],angles=[];
 function sample(f){
  const w=tau*f,fr=F(w),rr=B(w);
  const filter=(cut,high)=>{const x=f/cut;return scale(inv([1-x*x,Math.SQRT2*x]),high?-x*x:1)};
  const U=(q.hpOrder??2)!==2||(q.lpOrder??2)!==2?TransducerSI.stimulus(f,q.hp??0,q.lp??0,q):
    mul(q.hp>0?filter(q.hp,true):[1,0],q.lp>0?filter(q.lp,false):[1,0]);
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
   phase,gd:0,wallPa:peak*Math.max(mag(Pf),mag(Pr)),phaseF:arg(pf),phaseR:arg(pr),
   splF:db(mag(pf)*volts/2e-5),splR:rear.D?db(mag(pr)*volts/2e-5):null,
   state22:{I,v,Uf,Ur,Pf,Pr,pf,pr,U}}
 }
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
 return {sample23:sample,bp22:g,gross,net,netEq:net*gamma,gamma,qa,portLitres:front.port+rear.port,eqD:front.D,
  leff:front.leff,fb:front.fb,fc:null,qtc:null,qts:1/(1/qms+1/qes),f3,rows,mms:M*1000,cms:C*1000,bl,
  portR:front.Rp,portQ:front.qp,limitHz,rDriver:dist,rPort:front.path,refSpl}
}
// Read-only views. Keep estimated, file, cursor and external sources distinct.
