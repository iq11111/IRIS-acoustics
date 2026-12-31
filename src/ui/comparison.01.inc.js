const Compare23=(()=>{
const names={bass:'BassBox 6 Pro',win:'WinISD',jbl:'JBL SpeakerShop'},kinds={sealed:'Закрытый ящик',vented:'Фазоинвертор',bp4:'Бандпасс 4-го порядка',bp6:'Бандпасс 6-го порядка · параллельный',other:'Другая схема'};
const adapters={bass:bass23(),win:win23(),jbl:jbl23()};
const fin=Number.isFinite,copy=structuredClone;
const metrics={fb:'Fb, Гц',fbRear:'Fb сзади, Гц',fc:'Fc, Гц',qtc:'Qtc',f3:'F3, Гц',hi:'Верх, Гц'};
const fields={fs:'Fs, Гц',vas:'Vas, л',qes:'Qes',qms:'Qms',re:'Re, Ом',le:'Le, мГн',sd:'Sd, см²',xmax:'Xmax, мм',pe:'Pe, Вт',rs:'Rs, Ом',net:'Vb нетто, л',pd:'Ø, мм',pl:'Длина, мм',ql:'QL',qp:'Qp',qa:'Qa',gamma:'γ',end:'k / D',speed:'c, м/с',volts:'В RMS',hp:'ФВЧ, Гц',lp:'ФНЧ, Гц',dist:'Дистанция, м',angle:'Угол, °'};
const get=(o,key)=>key.split('.').reduce((a,k)=>a?.[k],o);
function context(q,r){
 if(BPPort41.active(q)||q.bp22?.rearEnd42!==undefined&&q.bp22.rearEnd42!==q.bp22.end)throw Error(BPPort41.T('unavailable'));
 if(!r||!r.rows?.length)throw Error('Для сравнения нужен рассчитанный проект. Проверьте раздел «Риски».');
 const b=r.bp22,kind=b?'bp'+b.order:q.activePR25||q.fold||q.horn?'other':q.vent?'vented':'sealed',a=working(q),faults=[];
 if(kind==='other')faults.push(q.activePR25?'Для ПИ сравните импортированную АЧХ. Автоматический перенос в другие оформления отключён.':'Для рупоров и линий доступны импорт нормированной АЧХ и отдельные контрольные примеры.');
 if(kind==='vented'&&(q.slot||multi20(q)||Bell29.any(q)||q.bend||q.bevelInner||q.bevelOuter))faults.push('Сравнительные формулы рассчитаны на одну прямую круглую трубу без раструбов. Щель или несколько труб автоматически не заменяем.');
 if(isPair(q)||hasTwin21(q))faults.push('Нужна одна головка без изобарической пары.');
 if(q.hp||q.lp)faults.push('Для одинаковой полосы отключите срезы в «Сигнал».');
 if(q.tsData?.fit||q.thermal!=='cold'||q.blMode!=='baseline'||q.foam20?.length||r.foamCalc20?.volume)faults.push('Уточнённая модель мотора, нагрев или локальное поглощение требуют отдельного переноса.');
 if(q.tsData?.bulk||q.angle||q.dist!==1)faults.push('Для стандартной сверки нужны штатные условия воздуха и точка на оси в 1 м.');
 if(!fin(r.net)||r.net<=0)faults.push('Нет подтверждённого чистого объёма.');
 if(Tube29.has(q))faults.push('Формат сравнения принимает только круглые трубы. Для эллипса загрузите рассчитанную кривую.');
 if(q.shape29)faults.push('Форма полости не переносится. Сравните загруженные отклики в общей полосе.');
 if(q.driverWall29&&q.driverWall29!=='front'||q.portWall26&&q.portWall26!=='front'&&q.vent)faults.push('Положение источников на разных стенках не переносится.');
 const input={kind,name:String(q.name||'IRIS'),simple:!faults.length};
 for(const k of Object.keys(fields))if(fin(a[k]))input[k]=a[k];
 Object.assign(input,{net:r.net,fb:r.fb,fc:r.fc,qtc:r.qtc,f3:r.f3,fill:q.fill,gamma:r.gamma,qa:r.qa,qp:r.portQ,hi:b?.fHi});
 if(kind!=='vented'||multi20(q)||q.slot||Bell29.any(q)||Tube29.has(q)){delete input.pd;delete input.pl;delete input.qp}
 if(b){
  input.end=q.bp22.end;delete input.ql;
  for(const key of ['front','rear']){const c=b[key];input[key]={net:c.V,ql:c.ql,...(c.D?{pd:c.D,pl:c.L,qp:c.qp,fb:c.fb}:{})}}
  if(b.rear.D)input.fbRear=b.rear.fb
 }
 const hi=Math.min(300,r.limitHz||300), points=r.rows.filter(z=>fin(z.f)&&fin(z.db)&&z.f>=10&&z.f<=hi).map(z=>[z.f,z.db]);
 const finger=JSON.stringify([input,q.w,q.h,q.d,q.t,q.x,q.y,q.px,q.py,q.vent,q.bp22,q.thermal,points]);
 return {input,r,q,hi,points,faults,finger}
}
function transfer(a){
 const o={kind:a.kind};
 for(const k of Object.keys(fields))if(fin(a[k]))o[k]=a[k];
 for(const side of ['front','rear'])if(a[side])o[side]=Object.fromEntries(['net','pd','pl','ql','qp'].filter(k=>fin(a[side][k])).map(k=>[k,a[side][k]]));
 return o
}
function records(a){
 const m=transfer(a),keys=Object.keys(fields).filter(k=>k in m);
 for(const side of ['front','rear'])for(const k of Object.keys(m[side]||{}))keys.push(side+'.'+k);
 return keys.map(k=>[k,(k.includes('.')?(k.startsWith('front')?'Перед · ':'Тыл · '):'')+fields[k.split('.').at(-1)],get(a,k)])
}
const F=(x,n=2)=>fin(x)?Number(x.toFixed(n)).toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:n}):'—';
function card(a,id){
 return ['IRIS @IRIS_VERSION@ → '+names[id],kinds[a.kind],a.name,'Одна головка, малый сигнал. Перенесите чистые объёмы без повторного вычета труб и динамика. Укажите физическую длину с фасадом.',...records(a).map(([,label,n])=>label+' = '+F(n,6)),'Сверьте единицы, модель потерь, поправки торцов, отсчёт уровня и фильтры. Снимите нормированную АЧХ.'].join('\r\n')
}
function estimateBB(c){
 const {input:a,q}=c,notes=[];
 if(!a.simple)return null;
 if(a.kind==='sealed'){
  const fc=a.fs*Math.sqrt(1+a.vas/(a.net*a.gamma)),qtc=1/((a.fs/fc)*(1/a.qms+a.re/(a.re+a.rs)/a.qes)+1/a.ql+(a.qa?1/a.qa:0));
  const k=1/(qtc*qtc)-2,f3=fc*Math.sqrt((k+Math.sqrt(k*k+4))/2);
  return {fc,qtc,f3,db:f=>-10*Math.log10((1-(fc/f)**2)**2+(fc/f/qtc)**2),notes:['Оценка второго порядка по Fc и Qtc. Сверка на closed box sample.bb6 подтвердила Fc и Qtc. F3 и АЧХ рассчитаны без индуктивности. В этом примере F3 примерно на 0,8 Гц выше поля файла.']}
 }
 if(a.kind==='vented'){
  const k=a.fill==='2'?1.08:a.fill==='1'?1.10:0;
  if(!k)return {notes:['Не проверена поправка на такое заполнение. Сравните с сохранённым BB6.']};
  const fb=344.67/(2*Math.PI)*Math.sqrt(Math.PI*(a.pd/2)**2*k/(a.net*a.gamma*(a.pl+a.pd)));
  return {fb,notes:['Только оценка Fb для круглой трубы с одним концом заподлицо. Lэфф = (L + D) / '+F(k)+', c = 344,67 м/с. '+(a.fill==='2'?'Обычный vented box sample.bb6 даёт 30,21 Гц. На активном примере эта поправка не подтверждена.':'Коэффициент перенесён с двух труб БП, на отдельном пустом ФИ не проверен.')]}
 }
 if(!q.bp22||a.fill!=='1'||a.qa!==100||a.gamma!==1)return {notes:['Проверочная схема БП применима только к пустым камерам со штатным Qa = 100.']};
 // Reuse a private copy of the exact complex solver with specified shunt losses.
 const out=equivBP23({...q,speed:344.67,tsData:{bulk:1.1955*344.67**2}}),b=out.bp22;
 return {fb:out.fb,fbRear:b.rear.D?b.rear.fb:undefined,f3:out.f3,hi:b.fHi,db:f=>out.sample23(f).db,notes:['Гипотеза по двум контрольным БП. c = 344,67 м/с, ρ = 1,1955 кг/м³, Lэфф = (L + D) / 1,10. Оба пути 1 м, сопротивление труб отключено, потери параллельно с 1/Q = 1/QL + 1/100 только у камер с трубой.','Для контрольных труб СКО около 0,045 дБ. Остальные размеры и Rs ≠ 0 — экстраполяция.']}
}
function sample(pts,f){
 if(!pts?.length||f<pts[0][0]||f>pts.at(-1)[0])return null;
 let l=0,h=pts.length-1;
 while(h-l>1){let m=(l+h)>>1;if(pts[m][0]<=f)l=m;else h=m}
 if(l===h)return pts[l][1];
 const [a,u]=pts[l],[b,v]=pts[h];return u+(v-u)*Math.log(f/a)/Math.log(b/a)
}
function asCurve(text){
 const raw=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/),pts=[];
 if(raw.length>25000)throw Error('Не более 25 000 строк.');
 for(const s of raw){
  const line=s.trim().replace(/−/g,'-');if(!line||/^[*!#]/.test(line))continue;
  const cols=line.includes(';')?line.split(';'):line.includes('\t')?line.split(/\t+/):line.includes(' ')?line.split(/\s+/):line.split(',');
  const read=x=>/^[-+]?(?:\d+[.,]?\d*|[.,]\d+)(?:e[+-]?\d+)?$/i.test(x?.trim())?Number(x.replace(',','.')):NaN;
  const f=read(cols[0]),db=read(cols[1]);
  if(!pts.length&&!fin(f)&&/freq|частот|hz|гц/i.test(line))continue;
  if(cols.length!==2||!fin(f)||!fin(db)||f<=0||f>1e6||Math.abs(db)>400||f<=(pts.at(-1)?.[0]||0))throw Error('Нужны два столбца без повторов по возрастанию частоты. Например, 40,5;−2,1. Для десятичной запятой ставьте между столбцами точку с запятой.');
  pts.push([f,db])
 }
 if(pts.length<3)throw Error('Для кривой нужно не меньше трёх точек.');
 return pts
}


const sourceColors={bass:'#c25912',win:'#4977d0',jbl:'#9c55c5',iris:'var(--iTeal)',past:'var(--iFog)'};
function flat(o){return {...o,fb:o?.front?.fb??o?.fb,fbRear:o?.rear?.fb??o?.fbRear}}
function checkInputs(a,b){
 const changes=[],missing=[];
 if(a.kind!==b.kind)changes.push('Схема · '+(kinds[b.kind]||'Другая'));
 for(const [k,label,x] of records(a)){
  if(!['fs','vas','qes','qms','le','re','sd','net','pd','pl','ql','rs','qp','qa','gamma'].includes(k.split('.').at(-1)))continue;
  const v=get(b,k);if(!fin(v)){missing.push(label);continue}
  if(Math.abs(x-v)>Math.max(.00005,Math.abs(x)*.0005))changes.push(label+' · '+F(x,5)+' → '+F(v,5))
 }
 return {changes,missing}
}
function stats(c,pts){
 const dif=pts.filter(([f])=>f<=c.hi).map(([f,v])=>[f,sample(c.points,f),v]).filter(z=>fin(z[1]));
 if(!dif.length)return null;
 const worst=dif.reduce((a,b)=>Math.abs(a[1]-a[2])>Math.abs(b[1]-b[2])?a:b);
 return {n:dif.length,rms:Math.sqrt(dif.reduce((s,[,u,v])=>s+(u-v)**2,0)/dif.length),worst}
}
function graph(target,all,peak,where){
 const W=920,H=268,L=48,R=900,T=28,B=229,fMin=10,fMax=300,lo=peak?-12:-33,hi=peak?1:9;
 const X=f=>L+(R-L)*Math.log(f/fMin)/Math.log(fMax/fMin),Y=y=>T+(B-T)*(hi-y)/(hi-lo);
 const curves=all.filter(o=>o.points?.length).map(o=>({...o,pts:o.points.filter(([f,v])=>f>=fMin&&f<=fMax&&fin(v))})).filter(o=>o.pts.length);
 let svg='<svg class="c23plot" viewBox="0 0 920 268" role="img" aria-label="Нормированная АЧХ, дБ относительно частоты в герцах"><defs><clipPath id="c23bounds"><rect x="48" y="28" width="852" height="201"/></clipPath></defs>';
 for(const f of [10,15,20,25,30,40,50,63,80,100,125,160,200,250,300])svg+='<path d="M'+X(f)+' '+T+'V'+B+'"/><text x="'+X(f)+'" y="251">'+f+'</text>';
 for(let v=lo;v<=hi;v+=3)svg+='<path d="M'+L+' '+Y(v)+'H'+R+'"'+(v===-3?' style="stroke:var(--iWarm);stroke-dasharray:6 5"':'')+'/><text x="23" y="'+(Y(v)+5)+'">'+v+'</text>';
 svg+='<text x="20" y="15">дБ</text><text x="893" y="17">Гц</text><g clip-path="url(#c23bounds)">';
 for(const o of curves){
  o.shift=peak?o.pts.reduce((a,b)=>Math.max(a,b[1]),-Infinity):0;
  let xy=o.pts.map(([f,v])=>[X(f).toFixed(2),Y(v-o.shift).toFixed(2)]),color=sourceColors[o.id];
  if(o.type!=='cursor')svg+='<polyline stroke="'+color+'" stroke-width="'+(o.id==='iris'?2.9:2.1)+'" fill="none" points="'+xy.map(p=>p.join(',')).join(' ')+'"'+(o.type==='model'||o.id==='past'?' stroke-dasharray="7 4"':'')+'/>';
  if(['cursor','agent','curve'].includes(o.type)&&xy.length<=512)svg+=xy.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+color+'" stroke="var(--iBase)"/>').join('')
 }
 svg+='<path id="c23line" d="M0 '+T+'V'+B+'" style="stroke:var(--iInk);opacity:.72"/></g></svg>';
 const key=o=>'<span style="border-color:'+sourceColors[o.id]+'">'+(o.type==='cursor'?'● ':o.type==='model'?'┄ ':'')+esc(o.title)+'</span>';
 target.innerHTML='<div class="c23key">'+curves.map(key).join('')+'</div><div class="c23scroll">'+svg+'</div><div class="c23where"><input type="range" aria-label="Частота сравнения" step=".01" min="10" max="300"><output></output></div>';
 const chart=target.querySelector('svg'),slider=target.querySelector('input'),out=target.querySelector('output');
 function move(f){
  f=Math.round(Math.max(10,Math.min(300,f))*100)/100;slider.value=f;where.f=f;
  target.querySelector('#c23line').setAttribute('transform','translate('+X(f)+' 0)');
  const iris=curves.find(o=>o.id==='iris'),ref=iris?sample(iris.pts,f):null;
  out.innerHTML='<b>'+F(f,2)+' Гц</b>'+curves.map(o=>{
   const v=sample(o.pts,f),delta=fin(v)&&fin(ref)&&o.id!=='iris'?(v-o.shift)-(ref-iris.shift):null;
   return '<span style="border-color:'+sourceColors[o.id]+'">'+esc(o.short)+' '+(fin(v)?F(v-o.shift,f===46.97&&o.id==='win'&&o.type==='cursor'?3:2)+' дБ':'—')+(fin(delta)?' ('+(delta>0?'+':'')+F(delta)+')':'')+'</span>'
  }).join('')
 }
 chart.onpointermove=e=>{const box=chart.getBoundingClientRect();move(fMin*(fMax/fMin)**(((e.clientX-box.left)*W/box.width-L)/(R-L)))};
 slider.oninput=()=>move(+slider.value);move(where.f)
}
