  target:'Используйте целевую частоту для подбора геометрии выбранного оформления.',
  diameter:'Наружный диаметр каркаса звуковой катушки. Уточните по чертежу производителя.',
  winding:'Высота намотки вдоль оси катушки. Длина всего каркаса для этой оценки не подходит.',
  plate:'Толщина верхнего фланца магнитной системы по оси катушки. Нужна для геометрической оценки Xmax.',
  mass:'Масса проводника обмотки без клея и каркаса.',rth:'Тепловое сопротивление показывает рост установившейся температуры на каждый ватт потерь.',
  ambient:'Температура окружающего воздуха перед началом расчёта.',limit:'Предельная температура катушки по данным производителя.',
  duration:'Продолжительность подачи сигнала.',pause:'Интервал остывания без сигнала.',cold:'Сопротивление остывшей катушки постоянному току.',
  hot:'Сопротивление в конце измеренного нагрева.',cooled:'Сопротивление после заданной паузы.',heatW:'Средняя мощность нагрева провода катушки в эксперименте.',
  onTime:'Длительность измеренного нагрева.',offTime:'Время между отключением нагрева и измерением остывшей катушки.'
 };
 const dm={
  a:tips.diam,b:'B — диаметр окружности через центры крепёжных отверстий. При чётном числе отверстий измерьте расстояние между центрами противоположных.',c:tips.cut,
  d:'D — наружный диаметр магнитной системы или сторона квадратной системы. Для квадратного магнита отметьте флажок под D.',e:'E — полная осевая толщина магнитной системы, включая обе стальные пластины.',f:tips.flange,g:tips.driverDepth,
  k:'K — малый диаметр расчётного усечённого конуса. Для приближения измерьте горловину у стыка с каркасом катушки. Пустое поле оставляет оценку по A.',
  actual:'Объём головки до поправки на монтаж. Если известен, он имеет приоритет над расчётом по геометрии.',
  method:'Оценка по образцам BassBox использует C, D, E, G и K. Режим «По деталям» учитывает геометрию корзины и диффузора.',
  square:'Форма магнита влияет на расчёт занятого объёма. Для квадратного магнита D обозначает сторону.',basket:'Изготовление корзины. Оба варианта требуют её размеров для расчёта вытеснения.',
  piston:'Форма излучающей поверхности определяет способ оценки объёма.',coneMaterial:tips.cone9,
  arms:'Количество спиц, соединяющих обод корзины с магнитной системой.',holes:'Количество монтажных отверстий фланца.',width:'Ширина одной спицы поперёк её длины.',
  metal:'Толщина спицы и обода. Для профиля разделите площадь металлического сечения спицы на её ширину.',rim:'Глубина обода от опорной плоскости фланца до начала спиц.',bore:tips.ventDia,
  coneDia:'Диаметр широкой части конуса у подвеса.',neck:'Фактический диаметр узкой части конуса у катушки для расчёта по деталям. Параметр K применяется в упрощённой оценке отдельно.',
  coneDepth:'Глубина от опорной плоскости до горловины или высота купола при соответствующей форме диффузора.'
 };
 const host=document.createElement('div');host.id='d21Help';host.hidden=true;host.setAttribute('role','tooltip');
 let current=null,pending=0;
 function clear(){clearTimeout(pending);current=null;host.hidden=true}
 function hint(ev){
  const box=ev.target?.closest?.('#driverPanels9 label,#dm_form label,#iw20 .iwField,#tsMeter .tsLine:not(.tsCap),#coil14 label,.pv15field,#wizardFrame label,#zLab9 label,[data-drvhint]');
  if(!box||!box.closest('dialog[open],#driverPanels9')||current===box)return;
  const item=box.dataset.drvhint?box:box.querySelector('input,select');if(!item)return;
  const k=item.dataset.drvhint||item.dataset.ts||item.dataset.w||item.dataset.k||item.id.replace(/^(?:v|dm|ts|iw|pf15|wiz|c14)_/,'');
  const message=(item.id.startsWith('dm_')?dm[k]:null)||tips[k];if(typeof message!=='string')return;
  clear();current=box;
  if(!item.getAttribute('aria-description'))item.setAttribute('aria-description',message);
  if(box.classList.contains('tsLine'))for(const e of box.querySelectorAll('[title]'))e.removeAttribute('title');
  pending=setTimeout(()=>{
   if(!box.isConnected||current!==box||!box.getClientRects().length)return;
   const owner=box.closest('dialog[open]')||document.body;
   if(host.parentNode!==owner)owner.appendChild(host);
   host.textContent=message;host.hidden=false;
   const r=box.getBoundingClientRect(),width=host.offsetWidth,height=host.offsetHeight;
   host.style.left=Math.max(8,Math.min(innerWidth-width-8,r.left))+'px';
   host.style.top=Math.max(8,r.bottom+height+15<innerHeight?r.bottom+7:r.top-height-7)+'px'
  },ev.type==='focusin'?270:410)
 }
 document.addEventListener('pointerover',hint);document.addEventListener('focusin',hint);
 for(const evt of ['focusout','pointerout'])document.addEventListener(evt,e=>{if(current&&!current.contains(e.relatedTarget))clear()});
 for(const evt of ['input','pointerdown','keydown','scroll','close'])document.addEventListener(evt,clear,true);
 window.addEventListener('resize',clear)
})();

function openWelcome20(imported=null){
 if($('iw20'))return;

function startPi25(d,grams){
 const edge=Math.max(d.diam,130),t=d.t;
 const w=Math.ceil(edge*1.25+2*t),h=Math.ceil(edge*1.15+2*t),z=Math.ceil(Math.max(edge*1.06+2*t,d.depth+d.ventMin+2*t+55));
 const q={...d,activePR25:true,pr25:null,pr24:null,vent:false,slot:false,rib:false,floor:false,bend:false,bp22:null,horn:false,fold:'',w,h,d:z,x:w/2,y:h/2};
 q.pr25=PR25.preset(q);q.pr25.add=grams;
 return {q,metrics:{},warnings:['ПИ для примера. В редакторе укажите Sd, Mms, Cms, Qms, Xmax, размеры и вытеснение вашей мембраны.'],reason:'Стартовый размер выбран по габаритам динамика. Настройте груз и положение ПИ в редакторе.'}
}

 const dlg=document.createElement('dialog');dlg.id='iw20';dlg.setAttribute('aria-labelledby','iwTitle');
 const names={sealed:'Закрытый ящик',vented:'Фазоинвертор',isobaric:'Изобарик',pi25:'Пассивный излучатель',qw:'Четверть волны',horn:'Передний рупор',bh:'Складной рупор',bp4:'Бандпасс 4-го порядка',bp6:'Бандпасс 6-го порядка'};
 const steps=['Динамик','Оформление','Размеры','Подбор'];
 const intro=['Привет, я Ирис. Соберём новое оформление?','Какой короб подойдёт?','Уточним размеры динамика','Посмотрим, что получилось'];
 const extras={
  piMass25:['Груз ПИ','г',0,50000],
  watts:['Мощность','Вт',.0000005,2500000],rated21:['Номинал головки','Ом',.1,200],isoGap:['Зазор','мм',1,500],
  qts:['Qts','',.001,100],d1:['D1 · Ø прокладки','мм',1,1300],d2:['D2 · Ø конуса','мм',1,1300],d3:['D3 · Ø колпачка','мм',1,1300],
  h1:['H1 · Прокладка','мм',0,1300],h2:['H2 · Край колпачка','мм',0,1300],h3:['H3 · Центр колпачка','мм',0,1300],
  outer:['Ø подвеса снаружи','мм',1,1300],curve:['Выгиб конуса','мм',-1300,1300],
  ventVb:['Чистый Vb','л',.01,30000],maxWidth:['Ширина до','мм',100,3000],
  maxHeight:['Высота до','мм',100,3000],maxDepth:['Глубина до','мм',60,6000],
  fb:['Цель Fb','Гц',10,400],vb:['Цель Vb','л',.01,30000],target:['Цель','Гц',10,200]
 };
 const defs={...fields,...extras,disp:['Вычет из объёма','л',0,600],cut:['Ø выреза','мм',1,1300]};
 const tKeys=['fs','qts','qes','qms','vas','re','sd','le','xmax','pe'],mountKeys=['diam','cut','driverDepth','flange','disp','t','ventDia','ventMin'],coneKeys=WizardDraftR8.profileKeys;
 const blank=()=>({v:{volts:'2,83',t:'18',isoGap:'40'},pair:'single',wire:'parallel',watts:false,kind:'',port:'tube',origin:'Вручную',dims:null,tsData:null,profile:null});
 let resume=imported||welcomeDraft20,state=resume?.state||blank(),step=0,proposed=null,epoch=0,derived={},miss=[],advice='',badKeys=[],lock=false;
 const q=id=>dlg.querySelector('#iw'+id),allw=s=>[...dlg.querySelectorAll(s)],val=k=>String(state.v[k]??'').trim();
 const num=k=>/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(val(k))?Number(val(k).replace(',','.')):NaN;
 const within=(k,n)=>Number.isFinite(n)&&n>=defs[k][2]&&n<=defs[k][3];
 const get=k=>within(k,num(k))?num(k):undefined;
 const n=(v,d=1)=>Number.isFinite(v)?String(+v.toFixed(d)).replace('.',','):'—';
 const help=t=>'<button type="button" class="iwHint" aria-label="'+esc(t)+'" data-iw-tip="'+esc(t)+'">?</button>';
 const heading=(s,t)=>'<h3>'+s+help(t)+'</h3>';
 const field=k=>{const [label,u]=defs[k];return '<label class="iwField"><span>'+label+'</span><span class="iwEntry"><input autocomplete="off" inputmode="decimal" id="iw_'+k+'" data-w="'+k+'" value="'+esc(state.qualityR8?.[k]&&get(k)!==undefined?WizardQualityR8.display(get(k),qEnglish()):val(k))+'" maxlength="22" aria-label="'+esc(label)+'" placeholder="'+(['fb','vb','ventVb','target'].includes(k)?'Авто':'—')+'"><small>'+u+'</small></span></label>'};
 const grid=keys=>'<div class="iwGrid">'+keys.map(field).join('')+'</div>';
 const btn=(id,text,c='')=>'<button type="button" class="'+c+'" id="iw'+id+'">'+text+'</button>';
 const fresh=()=>({...structuredClone(base),ports20:null,side22:null,foam20:null,qw19:null,rs:0,measureTemp:20,coilTemp:20,est:'',source:state.origin,le:0,pe:0,xmax:0});
 function loadDriver(d){
  const prior=state;
  state=blank();if(prior.kindExplicit)Object.assign(state,{kind:prior.kind,kindExplicit:true,pair:prior.pair,wire:prior.wire,port:prior.port});
  state.coil14=structuredClone(d.coil14||null);state.origin=d.source||'Из проекта';if(d.notice)state.origin+=' · '+d.notice;state.coneMaterial=d.coneMaterial;state.magMaterial=d.magMaterial;
  state.passport=lookupPassport29(d);
  if(state.passport)state.origin=state.passport.source+' · '+state.passport.name;
  const w=state.v;w.name=d.name;
  // A catalog selection supplies a driver, not a new amplifier setting.
  if(!Number.isFinite(d.volts)){
   state.watts=prior.watts;state.signalEdited=prior.signalEdited;
   const key=state.watts?'watts':'volts';
   delete w.volts;w[key]=prior.v[key]??''
  }else state.signalEdited=true;
  for(const k of tKeys.concat(['volts']))if(Number.isFinite(d[k]))w[k]=String(d[k]).replace('.',',');
  state.tsData=structuredClone(d.tsData?.inactive?null:d.tsData||null);
  if(d.rated21){
   const single=d.rated21/Drivers29.factor(d);
   if(within('rated21',single))w.rated21=n(single,8)
  }
  if(isPair(d)){
   state.pair=d.isoLayout22||'face';state.wire=d.isobaric;if(d.isoGap)w.isoGap=n(d.isoGap,5)
  }
  if(state.tsData){
   if(!val('qts')&&state.tsData.raw?.qts)w.qts=String(state.tsData.raw.qts).replace('.',',')
  }else if(d.bl||d.mms||d.qts){
   state.raw=Object.fromEntries(Object.keys(TsBench.fields).filter(k=>Number.isFinite(d[k])).map(k=>[k,d[k]]));
   if(d.derived22){delete state.raw[d.derived22];delete w[d.derived22]}
   if(d.skipped22)state.origin+=' · уточните '+d.skipped22.map(k=>TsBench.fields[k]?.[0]||k).join(', ');
   const a=resolveTS();
   if(a){
    for(const k of TsBench.core)if(a.params[k]>0&&!val(k)&&k!==d.derived22&&!WizardQualityR8.keys.includes(k))w[k]=String(a.params[k]).replace('.',',');
    state.tsData=a.record
   }
  }
  if(d.qualityR8){
   const restored=WizardQualityR8.read(d.qualityR8,d,within);
   if(restored){
    state.qualityR8=restored.calculated;
    for(const k of WizardQualityR8.keys){
     if(restored.values[k]===undefined)delete w[k];else w[k]=qText(restored.values[k])
    }
   }
  }
  if((d.diam||state.passport)&&d.mount!=='rear'&&d.mount!=='flush'&&!isPair(d)){
   for(const k of mountKeys){
    const value=k==='driverDepth'?d.driverDepth??d.depth:d[k];
    if(within(k,value))w[k]=String(value).replace('.',',')
   }
   state.dims=structuredClone(d.dims||null);state.profile=structuredClone(d.profile15||null);state.surround=d.surround;
   for(const k of coneKeys)if(Number.isFinite(d.profile15?.[k]))w[k]=String(d.profile15[k]).replace('.',',');
   state.mountEst=d.est||''
  }
  if(d.profileSketchR10){
   const {piston,...measurements}=WizardDraftR8.profileSketch(d.profileSketchR10);
   Object.assign(w,measurements);
   const knownPiston=d.dims?.piston??piston;
   if(!state.dims&&['flat','dome'].includes(knownPiston))state.profilePistonR10=knownPiston;
   state.omitProfileR10=true
  }
  go(0)
 }
 function rawTS(){
  if(state.tsData?.raw)return {...state.tsData.raw};
  const r={...state.raw};
  for(const k of tKeys)if(k in TsBench.fields){
   if(get(k)!=null)r[k]=get(k);else delete r[k]
  }
  return r
 }
 function resolveTS(){
  state.tsIssue='';state.coreOnly=false;
  try{
   const a=TsBench.solve(rawTS(),state.tsData?.choices||{},state.tsData?.speed||base.speed);
   state.tsIssue=a.record.warning;return a
  }catch(e){
   if(state.raw){
    state.coreOnly=!review().essential.length;
    state.tsIssue=e.message+(state.coreOnly?' Полный замер не согласован. Для короба использую только базовые T/S.':'')
   }
   return null
  }
 }
 const isBP=()=>['bp4','bp6'].includes(state.kind);
 const paired=()=>['sealed','vented'].includes(state.kind)&&state.pair!=='single';
 const kindChoice29=()=>paired()?'isobaric':state.kind;
 function refLoad(){
  const r=get('rated21');return r?r*(paired()?(state.wire==='series'?2:.5):1):undefined
 }
 function currentVolts(){
  if(!state.watts)return get('volts');
  const v=Math.sqrt(get('watts')*refLoad());return within('volts',v)?v:undefined
 }
 function showPower(){
  const r=get('rated21'),w=get('watts'),u=get('volts'),ok=within('volts',Math.sqrt(r*w));
  q('PowerInfo').textContent=state.watts?(!r?'Укажите номинальное сопротивление одной головки. Re из замера для пересчёта не используется.':
   !w?'Введите мощность на номинальной нагрузке.':!ok?'Напряжение за пределами 0,01–500 В RMS.':'Одна головка · '+n(Math.sqrt(r*w),4)+' В RMS. Для пары мощность общая, напряжение пересчитаю по схеме подключения.'):(r&&u?'Одна головка · '+n(u*u/r,4)+' Вт при '+n(r,3)+' Ом.':'');
  if(paired()&&r){
   const rr=refLoad(),uu=currentVolts();
   q('PowerInfo').textContent=uu?'Для пары при '+n(rr,3)+' Ом · '+n(uu*uu/rr,4)+' Вт, '+n(uu,4)+' В RMS.':'Проверьте мощность на паре и номинал одной головки.'
  }
  if(!state.signalEdited&&!state.watts&&u===2.83){
   const info=q('PowerInfo');
   info.textContent='Начальное напряжение 2,83 В RMS. Его можно изменить. '+info.textContent
  }
  if(q('_watts'))q('_watts').disabled=!r
 }
 function switchPower(){
  const r=get('rated21'),load=refLoad(),u=currentVolts();
  // Only the active field is authoritative. Never fall back to its old counterpart.
  const asWatts=!state.watts;
  const value=asWatts?(u&&load?u*u/load:null):u;
  delete state.v[asWatts?'volts':'watts'];
  state.v[asWatts?'watts':'volts']=value==null?'':String(value).replace('.',',');
  if(!asWatts&&!r)delete state.v.rated21;
  state.watts=asWatts;state.signalEdited=true;go(0);
  q('_'+(state.watts?(r?'watts':'rated21'):'volts')).focus()
 }
 const qEnglish=()=>document.documentElement.lang.startsWith('en');
 const qText=(v,decimals)=>{const text=String(decimals===undefined?v:Number(v.toFixed(decimals)));return qEnglish()?text:text.replace('.',',')};
 function derive(){
  const values=Object.fromEntries(WizardQualityR8.keys.map(k=>[k,get(k)]));
  derived={};
  for(const k of WizardQualityR8.keys){
   const v=WizardQualityR8.candidate(k,values);
   if(!val(k)&&within(k,v))derived[k]=v
  }
  return {qe:values.qes??derived.qes,qm:values.qms??derived.qms,qt:WizardQualityR8.candidate('qts',values)??values.qts}
 }
 function review(){
  const {qe,qm,qt}=derive();
  const essential=['fs','vas','re','sd'].filter(k=>!get(k));if(!qe)essential.push('qes');if(!qm)essential.push('qms');
  const diff=get('qts')&&qe&&qm&&Math.abs(qt-get('qts'))>Math.max(.0015,qt*.01);
  return {qe,qm,qt,diff,essential,ebp:get('fs')&&qe?get('fs')/qe:null}
 }
 function signal(){
  const a=review(),u=Object.keys(derived)[0],en=qEnglish();
  const phrase=(ru,english)=>en?english:ru;
  const hint=phrase('Нажмите поле или Enter, чтобы принять подсказку.','Click the field or press Enter to use the estimate.');
  const origins=[];
  for(const k of WizardQualityR8.keys){
   const el=q('_'+k),value=derived[k],calculated=state.qualityR8?.[k];
   if(calculated&&get(k)!==undefined)el.value=WizardQualityR8.display(get(k),en);
   el.placeholder=value===undefined?'—':'≈ '+qText(value,3);
   el.dataset.qualityOrigin=!val(k)?'empty':calculated?'calculated':'entered';
   el.setAttribute('aria-describedby','iwLive');
   if(value===undefined){el.removeAttribute('aria-keyshortcuts');el.removeAttribute('title')}
   else{el.setAttribute('aria-keyshortcuts','Enter');el.title=hint}
   if(get(k)!==undefined)origins.push(defs[k][0]+' '+(calculated?phrase('≈ вычислено','≈ calculated'):phrase('введено','entered')));
   const accept=()=>{
    if(val(k)||el.value)return false;
    derive();
    if(derived[k]===undefined)return false;
    state.v[k]=String(derived[k]);(state.qualityR8??={})[k]=true;
    // Accepting the third Q does not invalidate a measured impedance fit.
    signal();clearWarn();return true
   };
   el.onclick=()=>{accept()};
   el.onkeydown=e=>{if(e.key==='Enter'&&!e.repeat&&!e.isComposing&&accept())e.preventDefault()}
  }
  let msg='';
  if(a.diff)msg=phrase('По Qes и Qms получается Qts ','Qes and Qms imply Qts ')+qText(a.qt,3)+'. '+phrase('Проверьте исходные значения.','Check the inputs.');
  else if(u)msg=defs[u][0]+' ≈ '+qText(derived[u],3)+'. '+hint;
  else if(WizardQualityR8.keys.some(k=>!val(k))){
   const count=WizardQualityR8.keys.filter(k=>get(k)!==undefined).length;
   msg=count<2?phrase('Укажите любые две добротности.','Enter any two Q factors.'):
    phrase('Проверьте значения: Qts должна быть меньше Qes и Qms, а результат — в диапазоне поля.','Check the values: Qts must be below Qes and Qms, and the result must fit the field range.')
  }
  q('Live').textContent=[origins.join(' · '),msg].filter(Boolean).join('. ')
 }
 function first(){
  // No request is made until the visitor chooses a link. A downloaded HTML
  // may have no sibling files. Identify the public baseline explicitly.
  const web=/^https?:$/.test(location.protocol),repo='https://github.com/iq11111/IRIS-acoustics',
        branch='preview/@IRIS_VERSION@-@IRIS_BUILD@',outside=' target="_blank" rel="noopener noreferrer"';
  const files='<div id="iwFiles8"><a id="iwEditions10" translate="no" data-term28="start.editions" href="'+Edition10.back()+'">Все редакции</a><button type="button" id="iwModules3" translate="no" data-term28="start.modules">Модули 3A</button>'+
   (web?'<a id="iwDownload8" href="./@IRIS_FILENAME@" download>Скачать HTML</a>':'')+
   (web?'<a id="iwSource8" translate="no" data-term28="start.source" href="./IRIS-source.zip" download>Исходный код ZIP</a>':'<a id="iwSource8" translate="no" data-term28="start.repository" href="'+repo+'/tree/'+branch+'"'+outside+'>Исходный код на GitHub</a>')+
   '<a id="iwLicense8" href="'+(web?'./LICENSE.txt':repo+'/blob/'+branch+'/LICENSE')+'"'+outside+'>AGPL v3</a>'+
   '<a id="iwReport8" translate="no" data-term28="start.report" href="'+repo+'/issues"'+outside+'>Сообщить об ошибке</a></div>';
  return '<p id="iwVas8"><strong id="iwEngineering2">@IRIS_PRODUCT@ · Ядро 3B</strong> <b id="iwDuct3c" translate="no">· A/B · R2</b> <span>В старых проектах сверьте импортированный Vas с паспортом. IRIS показывает Vas в литрах.</span></p>'+files+
