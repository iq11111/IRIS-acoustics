   heading('Для расчёта','Введите Fs, Vas, Re, Sd и две добротности. Сигнал задаётся в вольтах RMS или в ваттах при известном номинальном сопротивлении.')+
   '<p>Нужны Fs, Vas, Re, Sd, любые две согласованные добротности и проверочный сигнал.</p>'+
   grid(['fs','vas','re','sd','qts','qes','qms'])+'<div class="iwNote" id="iwLive" aria-live="polite"></div>'+
   heading('Проверочный сигнал','Xmax — ход в одну сторону. Pe — допустимая мощность одной головки. Напряжение RMS до фильтров U = √(P × R). R — номинал всей нагрузки. Реальная мощность зависит от частоты и импеданса.')+
   '<div class="iwPower22">'+(state.watts?field('rated21'):'')+'<div class="iwLevel22">'+field(state.watts?'watts':'volts')+btn('Unit',state.watts?'⇄ В':'⇄ Вт','iwOutline')+'</div></div>'+
   '<div class="iwLine"><h3>Дополнительно · Le, Xmax, Pe и замеры</h3>'+btn('More','Все параметры')+'</div>'+grid(['le','xmax','pe'])+
   '<p id="iwPowerInfo" aria-live="polite"></p><p id="iwSource"><span>Введите параметры одной головки. Дробные числа можно писать через запятую или точку.</span> '+esc(state.origin==='Вручную'?'Le, Xmax и Pe можно пропустить. Незаполненные параметры отключают соответствующую поправку или проверку.':'Источник · '+state.origin)+passportInfo29(state.passport)+'</p>'
 }
 function adviceData(){
  const a=review(),e=a.ebp,t=a.qt;
  const byQ=t?(t<=.4?'vented':t<.7?'sealed':''):'',byE=e?(e<=50?'sealed':e>=100?'vented':''):'';
  const high=t>=.7,conflict=byE&&byQ&&byE!==byQ,k=high||conflict?'':byQ||byE;
  const msg=high?'Высокая Qts. Проверьте подъём АЧХ даже в большом ЗЯ и возможность открытой установки.':conflict?'Шкалы расходятся. Сравните оба варианта по АЧХ и ходу.':k?'Для начала предлагаю '+names[k].toLowerCase()+'. Можно выбрать другой вариант.':'Однозначного выбора нет. Сравните отдачу и ход в ЗЯ и ФИ.';
  return {...a,k,msg}
 }

 function scale(title,value,ratio,desc,left,right,note){
  return '<div class="iwScale" tabindex="0" data-iw-tip="'+esc(desc)+'"><b>'+title+' · '+esc(value)+'</b>'+help(desc)+
   '<div class="iwBar"><i>'+esc(left)+'</i><span>'+(Number.isFinite(ratio)?'<em style="left:'+Math.max(1,Math.min(99,100*ratio))+'%"></em>':'')+'</span><i>'+esc(right)+'</i></div><p>'+esc(note)+'</p></div>'
 }
 const pick22=(id,label,options,choice)=>'<label class="iwField"><span>'+label+'</span><select id="iw'+id+'">'+Object.entries(options).map(([v,s])=>'<option value="'+v+'" '+(v===choice?'selected':'')+'>'+s+'</option>').join('')+'</select></label>';
 function pairPanel(){
  const pane=q('PairPanel');
  if(!pane||!paired())return;
  const r=refLoad(),v=currentVolts();
  pane.innerHTML='<div class="iwIso22">'+pick22('IsoBase','Основной корпус',{sealed:'Закрытый ящик',vented:'Фазоинвертор'},state.kind)+
   pick22('Wire','Соединение',{parallel:'Параллельное',series:'Последовательное'},state.wire)+'</div><p id="iwPairNote"></p>';
  q('PairNote').textContent='Две одинаковые головки. Расположение и зазор можно изменить в разделе «Короб».'+
   (r?' Нагрузка '+n(r,3)+' Ом.':'')+(v?' Сигнал '+n(v,3)+' В RMS.':'');
  q('IsoBase').onchange=()=>{state.kind=q('IsoBase').value;clearWarn()};
  q('Wire').onchange=()=>{state.wire=q('Wire').value;clearWarn();pairPanel();q('Wire').focus()}
 }
 function kindsMarkup(recommended){
  const button=(key,title)=>'<button type="button" data-kind="'+key+'" aria-pressed="'+(key===kindChoice29())+'">'+title+(recommended===key?'<small>Рекомендация</small>':'')+'</button>';
  return '<div class="iwChoiceTitle22">'+heading('Выберите оформление','Шкалы относятся к ЗЯ и ФИ. Для рупоров и четвертьволновых линий важен профиль канала. У бандпасса две камеры. При четвёртом порядке задняя камера закрыта, при шестом у обеих камер есть порты.')+'</div>'+
   '<div class="iwKinds">'+Object.keys(names).filter(k=>!['qw','bh','horn'].includes(k)).map(k=>button(k,names[k])).join('')+
   waveGroup52(true,kindChoice29(),button)+'</div>'
 }
 function physicsIssues(){return ask([...tKeys,'volts'],0)}
 function draftNotice(issues){
  return '<div class="iwAlert" role="status"><strong>Черновик · расчёт недоступен</strong>'+issues.map(s=>'<p>'+esc(s)+'</p>').join('')+'</div>'
 }
 function second(){
  const issues=physicsIssues();
  if(issues.length){
   if(!state.kind)state.kind='sealed';
   return draftNotice(issues)+kindsMarkup(null)
  }
  const a=adviceData();if(!state.kind)state.kind=a.k||'sealed';
  const f=get('fs'),fts=a.qt&&f?f/a.qt:null,rd=rawTS(),full=resolveTS();
  const measured=!state.coreOnly&&rd.bl>0&&rd.mms>0;
  const m=measured?rd:full?.values;
  const acc=m?.mms>0&&m.bl>0?1000*m.bl/m.mms:null;
  const tick=x=>{if(!x)return null;const p=10**Math.floor(Math.log10(x));return [1,2,3,5,8,10].find(y=>y*p>=x)*p};
  const fmax=tick(fts*1.03),amax=tick(acc*1.03);
  const number=x=>x?n(x,x<1?4:x<10?2:1):'—';
  const fc=fts*Math.SQRT1_2;
  const fNote=!fts?'Укажите Fs и добротности.':a.qt<Math.SQRT1_2?'В идеальном ЗЯ при Qtc ≈ 0,707 резонанс Fc ≈ '+number(fc)+' Гц.':'Для ЗЯ с Qtc ≈ 0,707 одной воздушной пружины недостаточно. Сравните варианты с коррекцией.';
  const aNote=!acc?(state.coreOnly?'Уточните противоречивые данные полного замера.':'Нужны Bℓ и Mms либо согласованные параметры T/S.'):(measured?'По Bℓ и Mms из исходных данных. ':'Оценка по T/S. ')+'Сравните ход в ЗЯ и ФИ при одинаковом сигнале.';
  return '<p class="iwNote">'+a.msg+'</p>'+
   '<div class="iwScales">'+
   scale('Qts',n(a.qt,3),a.qt?(a.qt-.25)/.45:NaN,'Полная добротность. До 0,4 часто пробуют ФИ, от 0,4 до 0,7 — ЗЯ. Шкала от 0,25 до 0,7, метки вне её границ прижаты к краям.','ФИ','ЗЯ',!a.qt?'Укажите добротности.':a.qt>=.7?'В ЗЯ возможен подъём АЧХ.':a.qt>.4?'Начните с закрытого ящика.':'Начните с фазоинвертора.')+
   scale('EBP',n(a.ebp)+' Гц',a.ebp?(100-a.ebp)/50:NaN,'Fs / Qes. Шкала от 100 до 50 Гц, значения за её пределами показаны у края. Подсказка для первого сравнения, особенно если Qms велика.','ФИ','ЗЯ',!a.ebp?'Укажите Fs и Qes.':a.ebp<=50?'Сначала проверьте ЗЯ.':a.ebp>=100?'Сначала проверьте ФИ.':'Сравните оба оформления.')+
   scale('Fts',number(fts)+' Гц',fts?fts/fmax:NaN,'Fts = Fs / Qts = EBP + Fs / Qms. Для идеального ЗЯ Fc = Fts × Qtc, если Qtc > Qts. Не учитываются утечки, заполнение и сопротивление кабелей. Чем выше Fc, тем раньше начинается спад баса.','0',fmax?number(fmax)+' Гц':'Гц',fNote)+
   scale('ACC',number(acc)+' м/с² на А',acc?acc/amax:NaN,'Bℓ / Mms, масса в кг. Вклад силы мотора в ускорение на ампер. Реальный ход зависит и от подвеса, нагрузки, частоты и тока. Сравните ход с Xmax, особенно ниже настройки ФИ, где порт перестаёт сдерживать диффузор.'+(m&&acc?' Bℓ = '+n(m.bl,3)+' Тл·м, Mms = '+n(m.mms,3)+' г.':''),'0',amax?number(amax):'м/с² на А',aNote)+'</div>'+
   '<p>Qts и EBP дают <a target="_blank" rel="noopener noreferrer" href="https://www.livesound.co.nz/pages/understanding-loud-speaker-data">ориентиры</a>. У Fts и ACC своя шкала без порогов выбора короба.</p>'+
   (state.tsIssue?'<p class="iwAlert">'+esc(state.tsIssue)+' Проверьте «Все параметры».</p>':'')+
   kindsMarkup(a.k)
 }
 function measures(d){
  delete state.profilePistonR10;
  state.dims=d.dims;state.mount=d.mount;state.mountEst='';state.coneMaterial=d.coneMaterial;state.magMaterial=d.magMaterial;
  for(const k of mountKeys)state.v[k]=String(d[k]??'').replace('.',',')
 }
 function third(){
  return (paired()?'<div id="iwPairPanel"></div>':'')+'<p>'+esc(names[kindChoice29()])+' · '+esc(val('name')||'Мой динамик')+'. Монтаж '+({front:'снаружи',rear:'изнутри',flush:'впотай'}[state.mount]||'снаружи')+', размеры в мм. Изменить монтаж и материалы можно в A–G.</p>'+
   '<div class="iwLine">'+heading('Монтаж и вытеснение','Внутри корпуса корзина и магнит занимают место. Измеренный вычет помогает точнее определить чистый объём и настройку.')+btn('AG','Размеры A–G')+'</div>'+
   grid(mountKeys)+'<p>Размеры можно заполнить позже. Без габаритов мастер оценит диаметр и глубину по Sd. Пустой вычет принимается равным 0 л. Сверьте посадку перед раскроем.</p>'+
   heading('Диффузор и колпачок','Профиль уточняет модель в 3D и объём перед диффузором. Эта полость учитывается отдельно от вытеснения сзади.')+
   '<div class="iwCone"><div>'+grid(coneKeys)+'</div><div id="iwFigure"></div></div><p id="iwProfileNote" role="status" aria-live="polite"></p>'+
   '<label id="iwProfileChoice" hidden><input type="checkbox" id="iwOmitProfile"> <span id="iwProfileChoiceLabel"></span></label><p>Этот блок можно пропустить. Глубины H1–H3 измеряйте от передней плоскости прокладки.</p>'
 }
 const hasProfile=()=>coneKeys.some(k=>val(k));
 const canOmitProfile=()=>!paired()&&['sealed','vented'].includes(state.kind);
 const selectedPiston=()=>state.dims?.piston??state.profilePistonR10;
 const omittedProfile=()=>hasProfile()&&state.omitProfileR10===true;
 const sketchNotice='Измерения профиля сохранены как эскиз. Объём перед диффузором по ним не рассчитывается.';
 const needProfile='Для этого оформления исключение измеренного профиля в мастере недоступно. Исправьте профиль или сохраните черновик.';
 function profile(){
  if(!hasProfile())return null;
  const raw={};
  for(const k of coneKeys)if(val(k)){
   raw[k]=num(k);
   if(!within(k,raw[k])){
    const [label,,min,max]=defs[k];
    throw Object.assign(RangeError(label+' · диапазон '+min+' … '+max+' мм.'),{
     code:'WIZARD_PROFILE_RANGE',fields:[k],messageEn:k.toUpperCase()+' · range '+min+' … '+max+' mm.'})
   }
  }
  if(state.profile?.example)raw.example=true;
  return Profile15.forDriver(raw,{diam:get('diam'),dims:{piston:selectedPiston()}})
 }
 const profileMessage=e=>Profile15.message(e,qEnglish()?'en':'ru');
 const wizardKey=k=>k==='piston'?'AG':k;
 const wizardControl=k=>k==='AG'?q(k):q('_'+k);
 function figure(){
  let g=null,error=null;
  try{
   const measured=profile();
   if(measured&&!omittedProfile())g=Profile15.geometry({profile15:measured})
  }catch(e){error=e}
  const note=q('ProfileNote');
  for(const el of allw('[aria-describedby="iwProfileNote"]')){
   el.removeAttribute('aria-describedby');el.removeAttribute('aria-invalid')
  }
  delete note.dataset.code;
  const lines=[];
  if(error){
   note.dataset.code=error.code;lines.push(profileMessage(error));
   for(const field of error.fields){
    const el=wizardControl(wizardKey(field));
    el?.setAttribute('aria-invalid','true');el?.setAttribute('aria-describedby','iwProfileNote')
   }
  }
  if(!state.dims&&state.profilePistonR10)lines.push('После ручной правки монтажа сохранена форма поршня. Проверьте остальные размеры в A–G.');
  if(omittedProfile()&&canOmitProfile())lines.push(sketchNotice);
  if((omittedProfile()||error)&&!canOmitProfile())lines.push(needProfile);
  note.replaceChildren(...lines.map(text=>{const p=document.createElement('span');p.textContent=text+' ';return p}));
  note.hidden=!lines.length;
  q('ProfileChoice').hidden=!hasProfile()||(!error&&!omittedProfile())||(!canOmitProfile()&&!!error);
  q('ProfileChoiceLabel').textContent=canOmitProfile()?'Сохранить размеры профиля как эскиз и рассчитать по Т/С без профиля':'Профиль исключён. Снимите отметку, чтобы применить исправленные размеры.';
  q('OmitProfile').checked=omittedProfile();
  q('Figure').innerHTML=error||omittedProfile()?'':profileDiagram15(g,null)+'<small>'+esc(g?'Угол '+n(g.angle)+'° · полость '+n(Profile15.volume(g).litres,3)+' л':'Схема замера · пример')+'</small>'
 }
 function input(useMount=true,forDimensions=false){
  const a=review(),d=fresh();miss=[];d.coil14=structuredClone(state.coil14||null);
  for(const k of ['fs','re','sd','vas','le','xmax','pe'])if(get(k)!=null)d[k]=get(k);
  if(d.coil14&&d.coil14.appliedXmax!==d.xmax)delete d.coil14.appliedXmax;
  if(state.raw&&!state.tsData){
   const resolved=resolveTS();if(resolved&&TsBench.core.every(k=>Math.abs(resolved.params[k]-({qes:a.qe,qms:a.qm}[k]??d[k]))<1e-8))state.tsData=resolved.record
  }
  if(state.coreOnly)d.source=d.source.slice(0,110)+' · только базовые T/S';
  d.isobaric=paired()?state.wire:'single';d.isoLayout22=paired()?state.pair:'face';d.isoGap=get('isoGap')||40;
  d.rated21=within('rated21',refLoad())?refLoad():null;d.volts=currentVolts();
  if(useMount&&!signalValid21())throw Error('Проверьте сигнал и нагрузку на шаге «Динамик».');
  Object.assign(d,{qms:a.qm,qes:a.qe,tsData:state.tsData,name:val('name')||'Мой динамик'});
  if(a.qe&&a.qm)d.qualityR8=WizardQualityR8.record(get,state.qualityR8);
  if(!useMount)return d;
  const de=get('sd')?Math.sqrt(d.sd*400/Math.PI):200;
  const approx={diam:Math.min(1300,Math.max(20,Math.ceil(de*1.22))),driverDepth:Math.min(1000,Math.max(5,Math.ceil(de*.62))),flange:6,cut:0,disp:0,t:18,ventDia:0,ventMin:0};
  for(const k of mountKeys){
   const ok=get(k)!=null;d[k]=ok?get(k):approx[k];
   if(!ok&&!k.startsWith('vent'))miss.push(k)
  }
  if(d.diam<de){miss.push('diam');d.diam=approx.diam}
  if(d.cut>=d.diam){miss.push('cut');d.cut=0}
  if(d.flange>=d.driverDepth){miss.push('flange');d.flange=Math.min(6,d.driverDepth/2)}
  d.mount=state.mount||'front';d.dims=state.dims;d.surround=state.surround||'unknown';d.coneMaterial=state.coneMaterial||'unknown';d.magMaterial=state.magMaterial||'unknown';
  if(d.dims&&state.mountRef!=null)d.refVolume=state.mountRef;
  if(forDimensions){
   // A–G must remain editable when its piston shape prevents using the profile.
   try{if(!omittedProfile())d.profile15=profile()}catch(error){if(!error.code)throw error}
  }else{
   if(omittedProfile()){
    if(!canOmitProfile())throw Error(needProfile);
    d.profile15=null;
    const sketch=Object.fromEntries(coneKeys.filter(k=>val(k)).map(k=>[k,state.v[k]]));
    if(['flat','dome'].includes(selectedPiston()))sketch.piston=selectedPiston();
    d.profileSketchR10=WizardDraftR8.profileSketch(sketch)
   }else d.profile15=profile()
  }
  if(miss.length||state.mountEst)d.est=miss.length?'Оценка мастера. Проверьте '+[...new Set(miss)].map(k=>defs[k][0]).join(', ')+'.':state.mountEst;
  if(miss.length)d.source=d.source.slice(0,120)+' · эскиз с неполными размерами';
  return paired()&&d.mount!=='front'?changeSeat(d,'front',state.wire):syncDriverVolume(d)
 }
 function signalValid21(){
  const r=refLoad();
  return !!currentVolts()&&(!r||within('rated21',r))
 }
 function ask(keys,at=step,allowMissingMount=false){
  const problems=[];badKeys=[];
  function add(k,s){badKeys.push(k);problems.push(s)}
  if(state.watts&&at===0)keys=keys.filter(k=>k!=='volts').concat('rated21','watts');
  for(const k of keys)if(!(at===2&&coneKeys.includes(k))&&val(k)&&!within(k,num(k)))add(k,k==='watts'?'Для этой нагрузки укажите мощность, соответствующую 0,01–500 В RMS.':defs[k][0]+' — укажите число от '+n(defs[k][2],4)+' до '+n(defs[k][3],4)+' '+defs[k][1]+'.');
  if(at===0){
   const a=review(),baseNeeds=['fs','vas','re','sd'].filter(k=>!val(k));
   if(baseNeeds.length){
    badKeys.push(...baseNeeds);
    problems.push('Заполните '+baseNeeds.map(k=>defs[k][0]+(defs[k][1]?' ('+defs[k][1]+')':'')).join(', ')+'.')
   }
   const qs=['qts','qes','qms'],have=qs.filter(k=>get(k)),empty=qs.filter(k=>!val(k));
   if(have.length<2&&empty.length){
    if(qs.filter(k=>val(k)).length<2){
     badKeys.push(...empty);
     problems.push(have.length===0?'Укажите любые две добротности из Qts, Qes и Qms.':'Добавьте '+empty.map(k=>defs[k][0]).join(' или ')+'. Третью добротность рассчитаю.')
    }
   }else if(have.length===2&&empty.length&&!derived[empty[0]]){
    badKeys.push(...have);
    problems.push(get('qts')&&get('qts')>=Math.min(get('qes')||Infinity,get('qms')||Infinity)?
     'Qts должна быть меньше Qes и Qms. Проверьте введённые добротности.':'Расчётная '+defs[empty[0]][0]+' вне диапазона. Проверьте обе добротности.')
   }
   if(a.diff)add('qts','По Qes и Qms получается Qts '+n(a.qt,3)+'. Сверьте данные с источником и исправьте нужное поле.');
   if(refLoad()&&!within('rated21',refLoad()))add(state.watts?'rated21':'volts','Номинал пары вне диапазона 0,1–200 Ом. Проверьте подключение и номинал одной головки.');
   if(state.watts){
    if(!val('rated21'))add('rated21','Укажите номинальное сопротивление одной головки.');
    if(!val('watts'))add('watts','Укажите мощность в ваттах.');
    if(get('rated21')&&get('watts')&&!currentVolts())add('watts','Напряжение должно быть в пределах 0,01–500 В RMS.')
   }else if(!val('volts'))add('volts','Укажите напряжение от 0,01 до 500 В RMS.')
  }
  if(at===2){
   if(paired()&&state.mount&&state.mount!=='front')add('AG','Для изобарической пары нужен наружный монтаж. При продолжении пересчитаю вычет для наружного монтажа.');
   const req=mountKeys.slice(0,6).filter(k=>get(k)==null);
   if(!allowMissingMount&&req.length)add(req[0],'Пропущено или некорректно · '+req.map(k=>defs[k][0]).join(', ')+'.');
   if(get('diam')<Math.sqrt(get('sd')*400/Math.PI))add('diam','Диаметр фланца меньше эффективного диаметра по Sd.');
   if(get('cut')>=get('diam'))add('cut','Вырез должен быть меньше фланца.');
   if(get('flange')>=get('driverDepth'))add('flange','Толщина фланца должна быть меньше глубины.');
   if(!allowMissingMount&&problems.length)problems.push('При продолжении получится эскиз. Допущения покажу перед построением.');
   if(omittedProfile()&&!canOmitProfile())problems.push(needProfile);
   if(!omittedProfile()||!canOmitProfile())try{profile()}catch(e){
    badKeys.push(...e.fields.map(wizardKey));problems.push(profileMessage(e))
   }
  }
  return problems
 }
 // Keep the two box types' manual net-volume requests independent.
 const ventGoals={fb:'fb',ventVb:'vb',maxWidth:'width',maxHeight:'height',maxDepth:'depth'};
 function ventExplanation(m,r,d){
  const {score,costs,smaller,low,high,edge}=m.ranking;
  const peak=k=>r.rows.reduce((a,b)=>a[k]>b[k]?a:b);
  const sample=r.rows.reduce((a,b)=>Math.abs(a.f-r.fb)<Math.abs(b.f-r.fb)?a:b);
  const at=(row,k,u)=>n(row[k],3)+' '+u+' · '+n(row.f)+' Гц';
  const labels=['Отклонение от 0 дБ','Подъём выше 0,7 дБ','Нижняя граница','Объём','Скорость в порте','Ход','Мощность','Геометрия','Сумма'];
  const terms=(x,sum)=>[x[0],x[1],x[2],x[3],x[4]+x[5],x[6],x[7],x[8],sum];
  const first=terms(costs,score),other=smaller&&terms(smaller.costs,smaller.score);
  const tag=x=>n(x.net,2)+' л<br>'+n(x.fb)+' Гц';
  const limit=(key,v)=>key+' '+(v?n(v,3):'—');
  return '<details class="iwNote" id="iwRank"><summary>Как выбран короб</summary>'+
   '<p>Поиск по сетке с уточнением. Чем меньше сумма баллов, тем лучше вариант по выбранным весам. Результат зависит от напряжения, порта и размеров.</p>'+
   '<p>Заданные Vb и Fb фиксируют цели. После округления размеров возможны отклонения.</p>'+
   '<p>Полоса оценки ровности · '+n(low)+'–'+n(high)+' Гц.</p>'+
   '<p>В карточке F3 показано первое пересечение −3 дБ снизу. Для баллов выбирается непрерывный участок от −3 дБ и выше с наибольшим числом точек в полосе оценки. При равенстве выбирается нижний участок.</p>'+
   (edge?'<p>Граница по сетке · '+n(edge)+' Гц.</p>':'<p>Перекрытия нет. В расчёте баллов применён штраф.</p>')+
   (smaller?'<p>Для сравнения справа показан лучший из найденных коробов с объёмом хотя бы на 20 % меньше.</p>':'')+
   '<table style="width:100%;font-size:12px;overflow-wrap:anywhere;text-align:right"><thead><tr><th scope="col" style="text-align:left">Баллы</th><th scope="col">'+tag(m)+'</th>'+(smaller?'<th scope="col">'+tag(smaller)+'</th>':'')+'</tr></thead><tbody>'+
   labels.map((label,i)=>'<tr><th scope="row" style="text-align:left">'+label+'</th><td>'+n(first[i],3)+'</td>'+(other?'<td>'+n(other[i],3)+'</td>':'')+'</tr>').join('')+'</tbody></table>'+
   '<p>Превышение порогов увеличивает балл. Пропущенные Xmax и Pe не проверяются. '+limit('Xmax',d.xmax)+' мм · '+limit('Pe',pairPe(d))+' Вт · '+n(d.airlimit)+' м/с.</p>'+
   '<p>Максимумы на сетке 10–1000 Гц при '+n(d.volts,3)+' В RMS</p>'+
   '<p>Xpeak · '+at(peak('exc'),'exc','мм')+'<br>Пик скорости · '+at(peak('air'),'air','м/с')+'<br>Мощность на Re · '+at(peak('power'),'power','Вт')+'</p>'+
   '<p>Групповая задержка около Fb · '+at(sample,'gd','мс')+'. В баллы не входит.</p>'+
   '<p>Скорость звука · '+n(d.speed)+' м/с · QL '+n(d.ql,2)+' · γ '+n(r.gamma,3)+'. Катушка и порт оцениваются по линейной модели.</p>'+
   '<p>Глубина с выступом динамика · '+n(m.totalDepth)+' мм.<br>Длина порта с поправками · '+n(r.leff)+' мм.</p></details>'
 }
 function suggest(){
  if(state.kind==='pi25'){return '<p>Пассивный излучатель · стартовый пример. Геометрию и паспортные данные можно изменить в разделе «Корпус».</p><div class="iwLine">'+field('piMass25')+btn('Calc','Пересчитать')+'</div><div id="iwPreview" aria-live="polite"></div>'}
  if(isBP())return '<p>'+esc(names[state.kind])+' · '+esc(val('name')||'Мой динамик')+'</p>'+
   heading('Две камеры','Стартовый расчёт по модели малых сигналов. В редакторе уточните объёмы, порты и проверьте ход.')+
   btn('Calc','Пересчитать')+'<div id="iwPreview" aria-live="polite"></div>';
  const target=state.kind==='sealed'?'vb':state.kind==='vented'?'fb':'target';
  const select=state.kind==='vented'?'<select id="iwPort" aria-label="Тип порта">'+Object.entries({tube:'Труба',floor:'Щель по дну',elbow:'Г-порт вверх',slot:'Прямоугольный'}).map(([v,s])=>'<option value="'+v+'" '+(v===state.port?'selected':'')+'>'+s+'</option>').join('')+'</select>':'';
  return '<p>'+esc(names[state.kind])+' · '+esc(val('name')||'Мой динамик')+'</p>'+
   heading('Автоподбор','Для ЗЯ ориентир Qtc ≈ 0,707. Для ФИ подбираю объём и частоту по АЧХ с проверкой хода и скорости. Для ЧВ и рупоров подбираю геометрию канала. Можно задать свою цель.')+
   '<div class="iwLine">'+select+field(target)+(select?field('ventVb'):'')+btn('Calc','Пересчитать')+btn('Auto',select?'Сбросить цели':'Оптимальный короб','iwOutline')+'</div>'+
   (select?'<details class="iwNote" id="iwVentBounds" '+(['maxWidth','maxHeight','maxDepth'].some(val)?'open':'')+'><summary>Ограничить габариты</summary><p>Наружные размеры с учётом выступа динамика. Пустые поля оставляют выбор мастеру.</p>'+grid(['maxWidth','maxHeight','maxDepth'])+'</details>':'')+
   '<div id="iwPreview" aria-live="polite"></div>'
 }
 async function calculate(){
  const token=++epoch,kind=state.kind,preview=q('Preview');
  const target=kind==='pi25'?'piMass25':kind==='sealed'?'vb':kind==='vented'?'fb':'target';
  proposed=null;lock=false;q('Next').textContent='В редактор';
  q('Next').disabled=false;
  const issues=physicsIssues();
  if(issues.length){
   preview.innerHTML=draftNotice(issues)+btn('Return','Дополнить параметры');
   q('Return').onclick=()=>go(0);q('Next').disabled=true;return
  }
  if(kind==='pi25'&&!state.piExample){
   preview.innerHTML='<p>В мастере отсутствуют параметры вашей пассивной мембраны. Для предварительного графика можно выбрать учебный пример ПИ.</p>'+btn('ExamplePR','Использовать учебный ПИ');
   q('ExamplePR').onclick=()=>{
    state.piExample=true;
    if(!val('piMass25'))q('_piMass25').value=state.v.piMass25='20';
    calculate()
   };q('Next').disabled=true;return
  }
  const mounting=ask([...mountKeys,...coneKeys],2,true);
  if(paired()&&get('isoGap')==null)mounting.push('Укажите зазор от 1 до 500 мм.');
  if(mounting.length){
   preview.innerHTML=draftNotice(mounting)+btn('Return','Исправить размеры');
   q('Return').onclick=()=>go(2);q('Next').disabled=true;return
  }
  if(kind!=='vented'&&val(target)&&get(target)==null){
   preview.innerHTML=draftNotice([defs[target][0]+' · '+defs[target][2]+'–'+defs[target][3]+' '+defs[target][1]+'.']);
   q('Next').disabled=true;return
  }
  if(kind==='vented'){
   let first=null;
   for(const k of Object.keys(ventGoals)){
    const invalid=val(k)&&get(k)==null;
    q('_'+k).setAttribute('aria-invalid',invalid?'true':'false');
    if(invalid&&!first)first=k
   }
   if(first){
    const [label,unit,a,b]=defs[first],el=q('_'+first),bounds=el.closest('details');
    if(bounds)bounds.open=true;
    preview.innerHTML='<p class="iwAlert">'+label+' · '+n(a,2)+'–'+n(b)+' '+unit+'. Исправьте или очистите поле.</p>';
    q('Next').textContent='Пересчитать';el.focus();return
   }
  }
  if(!isBP()&&val(target)&&get(target)==null){preview.innerHTML='<p class="iwAlert">Цель вне диапазона '+defs[target][2]+'–'+defs[target][3]+' '+defs[target][1]+'. Исправьте или запустите автоподбор.</p>';return}
  preview.textContent='Подбираю объём и геометрию…';lock=true;q('Next').disabled=true;
  await new Promise(resolve=>setTimeout(resolve,30));
  if(epoch!==token||step!==3||!dlg.open)return;
  try{
   const d=input(),cfg={port:state.port};if(get(target))cfg[target==='vb'?'vb':'fb']=get(target);
   if(kind==='vented')for(const [k,key] of Object.entries(ventGoals))if(get(k)!=null)cfg[key]=get(k);
   const item=kind==='pi25'?startPi25(d,get('piMass25')??20):isBP()?{q:bp22Default(d,kind==='bp4'?4:6),metrics:{},warnings:[],reason:'Стартовый вариант. Уточните камеры и порты в редакторе.'}:(kind==='sealed'||kind==='vented'?designBox:designLine)(d,kind,cfg);
   if(!item.q)throw Error(item.reason);
   const next=validate({...item.q,project:((paired()?'Изобарик · ':'')+names[kind]+' · '+d.name).slice(0,180)});
   const ev=evaluateCandidate(next);if(!ev?.result)throw Error('Проверьте параметры динамика и размеры.');
   const errs=(ev.issues||[]).filter(z=>z.level==='bad');if(errs.length)throw Error(errs.map(z=>z.s).join(' '));
   const m=item.metrics,r=ev.result,fb=r.fb||m.fb;
   const facts=[['Объём',n(m.net??r.net)+' л'],kind==='sealed'?['Qtc',n(m.qtc,3)]:kind==='pi25'||kind==='vented'?['Настройка Fb',n(fb)+' Гц']:[kind==='horn'?'Срез профиля':'Пик линии',n(m.actual)+' Гц'],['F3',(m.f3||r.f3)?n(m.f3||r.f3)+' Гц':'—'],['Корпус, мм',[next.w,next.h,next.d].map(x=>n(x,0)).join(' × ')]];
   if(kind==='vented'){
    facts[0]=['Чистый Vb',n(r.net,2)+' л'];
    facts[3][1]=[next.w,next.h,next.d].map(x=>n(x)).join(' × ')
   }
   const port=next.vent?'Порт '+(next.slot?n(next.sw)+' × '+n(next.sh):Tube29.text(next,n))+' мм, длина '+n(next.pl)+' мм. Fb/Fs = '+n(fb/d.fs,3)+'. Коэффициент получен для этой конструкции.':'';
   const limits=miss.length?'Эскиз · уточните '+[...new Set(miss)].map(k=>defs[k][0]).join(', ')+'. Для пропусков возможны оценки по Sd, фланец 6 мм, стенка 18 мм, нулевой вычет и неизвестный вырез.':state.mountEst||'';
   let details=port;
   if(kind==='pi25')details='ПИ · груз '+n(next.pr25.add,1)+' г · '+PR25.names[next.pr25.spots[0].face].toLowerCase()+'.';
   if(isBP()){
    const b=r.bp22;
    const vent=x=>x.fb?'Ø '+n(x.D)+' × '+n(x.L)+' мм · Fb '+n(x.fb)+' Гц':'закрыта';
    facts.splice(0,3,['Передняя',n(b.front.V)+' л'],['Задняя',n(b.rear.V)+' л'],['Полоса −3 дБ',r.f3&&b.fHi?n(r.f3)+'–'+n(b.fHi)+' Гц':'—']);
    details='Передняя камера · '+vent(b.front)+'. Задняя · '+vent(b.rear)+'.'
   }
   if(paired())details+=' Изобарическая пара · '+({face:'диффузор к диффузору',back:'магнит к магниту',tandem:'тандем'}[state.pair])+', '+(state.wire==='series'?'последовательно':'параллельно')+', зазор '+n(d.isoGap)+' мм. '+isoAdvice22(d)+' Проверьте монтаж.';
   if(state.watts)details+=currentVolts()&&d.rated21?' Сигнал '+n(get('watts'),3)+' Вт при '+n(d.rated21,3)+' Ом.':' Проверочный сигнал в вольтах. Уточните мощность и номинальную нагрузку.';
   if(state.tsIssue)item.warnings.push(state.tsIssue);
   const warn=[...new Set([limits,...item.warnings,...ev.issues.filter(z=>z.level==='warn').map(z=>z.s)].filter(Boolean))];
   preview.innerHTML='<div class="iwFacts">'+facts.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div><p>'+esc(details+' '+item.reason)+'</p>'+
    (d.profileSketchR10?'<p class="iwNote" id="iwProfileResult">'+esc(sketchNotice)+'</p>':'')+
    (kind==='vented'&&cfg.fb&&!cfg.vb&&!cfg.width&&!cfg.height&&!cfg.depth?'<p class="iwNote">Задана только Fb. Объём подбирается свободно. Чтобы ограничить его, введите чистый Vb или габариты.</p>':'')+
    (kind==='vented'&&cfg.fb&&m.ranking.edge>r.fb?'<p class="iwAlert" id="iwBandEdge">Fb задаёт настройку порта. Основная полоса по уровню −3 дБ начинается выше · '+n(m.ranking.edge)+' Гц по сетке.</p>':'')+
    (kind==='vented'?ventExplanation(m,r,d):'')+
    '<div class="iwChart">'+proposalChart(isBP()?{...r,rows:r.rows.map(x=>({...x,db:x.db-r.bp22.peakDb}))}:r)+'</div>'+(isBP()?'<p>АЧХ относительно пика. Пунктир показывает −3 дБ.</p>':'')+
    '<p class="iwMuted">Оценка · '+esc(d.source)+' · '+n(d.volts,2)+' В RMS · 1 м на оси · 20 °C. Малый сигнал, без комнаты. Перед распилом проверьте монтаж и АЧХ по измерению.</p>'+
    (warn.length?'<details class="iwAlert" '+(miss.length?'open':'')+'><summary>Что проверить · '+warn.length+'</summary>'+warn.map(t=>'<p>'+esc(t)+'</p>').join('')+'</details>':'');
   proposed=next;q('Next').textContent='Построить короб'
  }catch(e){if(kind==='vented')q('Next').textContent='Пересчитать';preview.innerHTML='<p class="iwAlert">'+esc(e.message)+' Попробуйте другую цель или оформление. Исходный проект сохранён.</p>'}
  finally{lock=false;q('Next').disabled=false}
 }
 let checking29=false;
 function check29(focus=false){
  const messages=ask([...tKeys,'volts']), area=q('Err');
  checking29=!!messages.length;
  const inputs=allw('input[data-w]');
  for(const field of inputs){
   if(badKeys.includes(field.dataset.w)){
    field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby','iwChecks29')
   }else{
    field.removeAttribute('aria-invalid');
    if(field.getAttribute('aria-describedby')==='iwChecks29')field.removeAttribute('aria-describedby')
   }
  }
  area.hidden=!checking29;
  if(!checking29){area.replaceChildren();return true}
  area.setAttribute('role','status');area.className='iwCheck29';
  const lines=messages.map(m=>'<p>'+esc(m)+'</p>').join('');
  if(!q('Checks29')){
   area.innerHTML='<div id="iwChecks29"></div>'+btn('Proceed','Посмотреть без расчёта','iwLink');
   q('Proceed').onclick=()=>{state.planOnly=true;go(1)};
  }
  q('Proceed').hidden=false;
  if(q('Checks29').innerHTML!==lines)q('Checks29').innerHTML=lines;
  if(focus){
   const first=inputs.find(e=>e.getAttribute('aria-invalid')==='true'&&!e.disabled);
   first?.focus({preventScroll:true});first?.scrollIntoView({block:'nearest'});first?.select()
  }
  return false
 }
 function clearWarn(){
  if(!step&&checking29){check29();return}
  q('Err').hidden=true;allw('[aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid'))
 }
 function warn(messages){
  const area=q('Err');area.hidden=false;
  area.innerHTML='<strong>Проверим данные?</strong><div>'+messages.map(x=>'<p>'+esc(x)+'</p>').join('')+'</div><div class="iwLine">'+btn('Fix','Исправить','iwPrimary')+btn('Proceed','Продолжить','iwLink')+'</div>';
  for(const k of badKeys)wizardControl(k)?.setAttribute('aria-invalid','true');
  q('Fix').onclick=()=>{area.hidden=true;const el=wizardControl(badKeys[0]);el?.focus();el?.select?.()};
  q('Proceed').onclick=()=>go(step+1);
  q('Fix').focus()
 }
 function exit(keep=true){
  ++epoch;welcomeDraft20=keep?{state,step}:null;dlg.close();dlg.remove()
 }
 function next(){
  if(lock)return;
  if(step===0){if(!check29(true))return;state.planOnly=false}else if(!q('Err').hidden){q('Fix')?.focus();return}
  if(step===3){
   if(!proposed&&(window.irisLanguage?.source(q('Next'))??q('Next').textContent)==='Пересчитать'){calculate();return}
   if(!proposed){exit();notify('Черновик остался в мастере до закрытия вкладки. Проект не изменён.');return}
   try{
    const proposal=ChartR2.fromWizard(validate({...VariantsR2.bare(proposed),duo29:null,overlays29:null}),dlg);
    plainShape={...base};lastMaze={};sheet='model';tab='box';curve='db';page='report';view.selected=0;
    view.lid=false;view.cool=false;view.exploded=false;view.wire=false;xray=false;scene.xray(false);
    powerMode21=state.watts&&!!proposal.rated21;replace(proposal,true);if(p!==proposal)throw Error('Проверьте размеры и геометрию.');
    activeScene().reset();if(isPair(p)){xray=true;scene.xray(true);display()}else if(isElbow(p))showElbow();setCurve('db');showPage('report');exit(false);
    window.enterSimple20?.();notify('Короб построен. Проверьте АЧХ и монтаж перед изготовлением.')
    if(p.activePR25){prIndex25=0;prPost25()}
   }catch(e){if(q('Preview'))q('Preview').textContent=e.message}
   return
  }
  if((step===1||step===2)&&!signalValid21()&&!state.planOnly){go(0);check29(true);return}
  if((step===1||step===2)&&physicsIssues().length){go(step+1);return}
  const issues=step===2?ask([...mountKeys,...coneKeys]):[];
  if(step===2&&paired()){
   if(!get('isoGap')){badKeys=['isoGap'];issues.push('Укажите зазор от 1 до 500 мм. При продолжении приму 40 мм.')}
   if(state.mount&&state.mount!=='front')issues.push('Для пары нужен наружный монтаж. При продолжении переключу монтаж и пересчитаю вычет.')
  }
  if(issues.length)return warn(issues);
  go(step+1)
 }
 function go(to){
  if(resume){to=resume.step;resume=null}
  ++epoch;step=to;lock=false;proposed=null;checking29=false;
  const escaped=esc(intro[step]);
