 ['Динамик',[
  ['Параметры Тиля — Смолла',()=>jump14('speaker','ts'),'ts fs qts vas re le sd bl'],
  ['Профиль диффузора',()=>openProfile15(),'геометрия колпачок подвес ширина конус объём vtc hornresp'],
  ['Перемещаемый воздух',()=>openProfile15(true),'vd ход sd объём динамик'],
  ['Габариты и вытеснение',()=>jump14('speaker','size'),'размеры глубина монтаж корзина изобарик'],
  ['Катушка · Рассчитать Xmax',()=>openCoil14('size'),'намотка фланец ход иксмакс'],
  ['Материалы и магнит',()=>jump14('speaker','materials'),'неодим феррит подвес'],
  ['Керн и нагрев катушки',()=>jump14('speaker','cool'),'охлаждение вентиляция'],
  ['Нагрев и остывание',()=>openCoil14('heat'),'катушка температура время'],
  ['Масса и крепление',()=>openFlex13('mass'),'вес центр тяжести mms']]],
 ['Короб',[
  ['Подбор оформления',()=>$('wizard').click(),'мастер'],
  ['Размеры и положение динамика',()=>jump14('box','size'),'корпус ширина глубина высота центр'],
  ...p.vent?[['Порт и разделители',()=>jump14('box','port'),'настройки настройка порта фазоинвертор щель труба г-образный раструбы port settings tuning vent'],['Как убрать «пение» порта',()=>song13?.message?openAdvice14():showPage('port',true),'фазоинвертор шум свист резонанс']]:[],
  ...p.fold||p.horn?[['Канал и геометрия',()=>jump14('box','line'),'рупор чв лабиринт']]:[['Заполнение',()=>jump14('box','fill'),'синтепон поглощение']],
  ['Рёбра и вибрации',()=>$('wallsTab').click(),'жесткость распорки стенки'],
  ['Сборка, швы и АЧХ',()=>openFlex13(),'клей колебания панели'],
  ['Чертёж и размеры',()=>$('drawingTab').click(),'раскрой детали']]],
 ['Сигнал и замеры',[
  ['Усилитель и фильтры',()=>jump14('signal'),'фнч фвч напряжение угол расстояние мощность'],
  ['Кривые и параметры REW',()=>jump14('measure'),'сравнение импеданс сверка замеры spl'],
  ['Проверки проекта',()=>showPage('report',true),'предупреждения исправить ошибки']]],
 ['Эксперименты',[
   [Edition10.environmentTitle(),()=>openEnvironment15(),'среда земля рэв rew расстояние передаточная функция'/*@iris:car*/+' авто салон'/*@iris:end*//*@iris:room*/+' помещение'/*@iris:end*/],
  ['Прослушивание',()=>openMusic19(),'музыка бас ABX'],/*@iris:car*/['ЧВ для автомобиля и MCP',()=>openAgent19(),'агент багажник раскрой'],/*@iris:end*/
   /*@iris:car*/['Дверь автомобиля · установка',()=>DoorFit10.open(),'проставка стекло зазор'],/*@iris:end*/
  ['Лаборатория IRIS @IRIS_VERSION@',overview18,'формы корректор экспо'/*@iris:room*/+' мебель'/*@iris:end*/],['Выбор формы · STEP / STL',openSolid18,'импорт'],['ЗЯ + LT и ФИ',openLT18,'линквиц'],['Подбор ребра',openBrace18,'стенка'],['Рупоры и экспо',openHorn18,'камера'],['Поток 3D',openFlow18,'вихри'],['Перегородки щели',openFins18,'пластины'],/*@iris:room*/['Мебель в комнате',openRoom18,'стол'],/*@iris:end*/
  ['Вихри и шум порта',()=>openVortex17(),'срыв свист кромка раструб турбулентность wav'],
  ['Воздух · порт и динамик',()=>openAir16(),'скорость поток движение анимация порт мультитон все частоты'],
  ['Фаза · сложение давлений',()=>openPhasor15(),'волны планар полярность интерференция сумма давление задержка'],
  ['Метки замечаний на модели',()=>showPage('report',true),'скрыть вернуть показать предупреждения проверки']]], 
/*@iris:room*/ ['Комната',[
  ['Расстановка и моды 3D',()=>$('roomBtn9').click(),'прямоугольник измерение rt60'],
  ['Контур и потолок',()=>openSpace14(),'г-образная помещение крыша скат комната'],
  ['Дом, пол и опоры',()=>openSpace14(null,'floor'),'вибрации шипы ножки резина кирпич панель 60 гц']]]
/*@iris:end*/ ];
 if(p.ortho27)groups.splice(0,groups.length,['Ортогональная АС Носова',[
   ['Восстановить проект',()=>openBackup21(),'автосохранение резервная копия'],
   ['Угол наклона перегородки',()=>$('o27_angle')?.focus(),'разрез градусы наклон луч'],
   ['Габариты корпуса',()=>$('o27_w')?.focus(),'высота ширина перегородка размеры'],
   ['Сигнал и фильтры',()=>$('o27_hp')?.focus(),'фвч фнч напряжение частота'],
   ['Прослушивание',()=>$('a19pick')?.focus(),'музыка трек'],
   ['График',()=>$('o27_freq')?.focus(),'бас ачх фаза ход давление'],
   ['Чертёж и распил',()=>$('finish27')?.click(),'финиш экспорт раскрой детали csv pdf'],
   ['Оформления',()=>$('leave27')?.click(),'корпус динамик закрытый ящик фазоинвертор']
  ]]);
  modal('Инструменты','<div class="tools14"><div class="entry"><input id="query14" type="search" autocomplete="off" aria-label="Найти инструмент" placeholder="Например, Xmax, свист, шипы"></div><div id="list14"></div></div>');
 const input=$('query14'),list=$('list14'),norm=s=>s.toLowerCase().replaceAll('ё','е');
 // Include natural queries with inflections, as well as translated command names.
 const synonyms=new Map([
  ['Добавить динамик','добавление динамика установить одинаковый одинакового add speaker driver duplicate'],
  ['Добавить другой динамик','добавление другого динамика add different speaker driver two way crossover'],
  ['Восстановить проект','восстановление проекта предыдущая версия история папка резервные копии restore project backup history autosave'],
  ['Несколько труб','добавить трубы на бок тыл фасад стенка отдельно multiple ports vents'],
  ['Катушка · Рассчитать Xmax','расчет хода катушки voice coil excursion']
 ]);
 const en=window.irisLanguage?.english===true;
 const index=groups.map(([title,entries])=>[title,entries.map(([label,go,keywords])=>[
   label,go,norm([title,label,keywords,synonyms.get(label)||'',en?window.irisLanguage.translate(title):'',en?window.irisLanguage.translate(label):''].join(' '))
 ])]);
 function update(){
  list.replaceChildren();const words=norm(input.value).trim().split(/\s+/);
  for(const [title,entries] of index){
   const section=document.createElement('section');section.innerHTML='<h3>'+title+'</h3>';
   for(const [label,go,keywords] of entries){
    if(!words.every(w=>keywords.includes(w)))continue;
    const b=document.createElement('button');b.textContent=label;b.onclick=()=>{$('dialog').close();setTimeout(go,0)};section.append(b)
   }
   if(section.childElementCount>1)list.append(section)
  }
  if(!list.children.length)list.textContent='Совпадений нет. Попробуйте часть названия.'
 }
 input.oninput=update;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();list.querySelector('button')?.click()}};update();input.focus()
}
function advicePanel14(a){
 if(!a?.message)return '';
 return '<div class="advice14"><h3>Как уменьшить пик около '+fmt(a.peakHz,0)+' Гц</h3>'+
 '<p>Сначала попробуйте изменить положение '+(p.floor?'динамика':'динамика или порта')+'. Если пик связан с модой камеры, сдвиг к узлу давления ослабит её возбуждение. При изменении длины канала перепроверьте настройку Fb.</p>'+
 '<button id="pickAdvice14" class="primary">Подобрать варианты для этого короба</button>'+
 '<details><summary>Что можно сделать при сборке</summary><p>Попробуйте добавить поглотитель в область высокой скорости воздуха между стенками. Оставьте свободными вход в порт и вентиляцию магнита. Проверьте результат у выхода порта свипом на малой громкости и сравните с исходным.</p>'+
 '<p>Если призвук появляется только на большой громкости, уменьшите уровень и проверьте скорость воздуха. Скругление обоих концов или увеличение сечения с пересчётом длины может уменьшить шум потока. Фильтр сигнала не исключает вихревого возбуждения.</p>'+
 '<a target="_blank" rel="noopener" href="https://assets.kef.com/pdf_doc/REF/REF-White-Paper-201219-LR.pdf#page=10">KEF · положение порта</a> · <a target="_blank" rel="noopener" href="https://research.tue.nl/en/publications/vortex-sound-in-bass-reflex-ports-of-loudspeakers-part-1-observat/">Roozen и др. · вихри</a></details></div>'
}
function openAdvice14(){
 if(!song13?.message||!result)return showPage('port',true);
 Preview15.open()
}

;// Inside the main application closure. All edits remain local until Save.
function openCoil14(section='size'){
 const initial=Coil14.settings(p.coil14)||{}, start=p, id=k=>'c14_'+k;
 const defaults={ambient:p.measureTemp??20,hz:clamp(round(freq),10,1000),...initial};
 const labels={
  diameter:['Ø каркаса снаружи','мм'],winding:['Высота намотки','мм'],plate:['Верхний фланец магнита','мм'],
  mass:['Масса провода','г'],rth:['Теплосопротивление Rth','К/Вт'],
  ambient:['Воздух','°C'],limit:['Предел по паспорту','°C'],hz:['Частота','Гц'],
  duration:['Сигнал','с'],pause:['Пауза','с'],
  cold:['Re до нагрева','Ом'],hot:['Re в конце нагрева','Ом'],cooled:['Re после паузы','Ом'],
  heatW:['Мощность в обмотке','Вт'],onTime:['Время нагрева','с'],offTime:['Время паузы','с']
 };
 const keys=Object.keys(labels);
 function field14(k){
  const [lo,hi]=Coil14.ranges[k], [name,unit]=labels[k];
  return '<label class="field">'+name+'<div class="entry"><input type="number" step="any" id="'+id(k)+'" min="'+lo+'" max="'+hi+'" value="'+(defaults[k]??'')+'"><span>'+unit+'</span></div></label>'
 }
 const fields14=list=>list.split(' ').map(field14).join('');
 const choice=(k,name,list)=>'<label class="field">'+name+'<select id="'+id(k)+'">'+list.map(([val,text])=>
  '<option value="'+val+'"'+(defaults[k]===val?' selected':'')+'>'+text+'</option>').join('')+'</select></label>';
 const link=(url,title)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+title+'</a>';
 const sizeHelp=link('https://www.klippel.de/fileadmin/klippel/Files/Know_How/Literature/Papers/Assessment_of_Voice_coil_peak_displacement_XMAX_02.pdf','Методика Klippel для Xmax');
 const thermalHelp=link('https://www.klippel.de/resources/measurements/power-handling-heat-dissipation/thermal-parameter-measurements/','Тепловые измерения Klippel');
 const coeffHelp=link('https://www.klippel.de/fileadmin/klippel/Bilder/Our_Products/R-D_System/PDF/S6_PWT.pdf#page=17','Коэффициенты Re');
 const capacityHelp=link('https://www.hyperphysics.phy-astr.gsu.edu/hbase/Tables/sphtt.html','Теплоёмкость металлов');
 const size='<section id="c14_size">'+
  '<div class="c14size"><div class="c14stack">'+fields14('diameter winding plate')+'</div>'+
  '<div class="c14sketch"><div id="c14_svg"></div><small>Осевой разрез в мм. Поперечные зазоры условны.</small><div class="warn" id="c14_fitWarning"></div></div></div>'+
  '<p>Введите высоту намотанного провода и толщину верхнего фланца магнита вдоль оси хода. Диаметр каркаса нужен для разреза.</p>'+
  '<button class="primary" type="button" id="c14_calc">Рассчитать Xmax</button>'+
  '<div id="c14_estimate" class="c14result" role="status"></div>'+
  '<label id="c14_accept" class="c14accept" hidden><input type="checkbox" id="c14_use"> Перенести оценку в пустое поле Xmax при сохранении</label>'+
  '<details><summary>Как получена оценка</summary><p>Xmax = |высота намотки − толщина фланца| / 2. Это геометрический ход в одну сторону для центрированной катушки. Реальный предел зависит от BL(x), подвеса и механических зазоров. Геометрия не изменяет параметры Тиля — Смолла.</p>'+sizeHelp+'</details></section>';
 const calibration='<div id="c14_measured" hidden><p>Введите результаты одной серии при выбранной температуре воздуха. Холодная катушка должна быть в тепловом равновесии. Укажите постоянную мощность потерь в проводе одной головки, без потерь в кабеле и усилителе.</p>'+
  '<div class="c14grid">'+fields14('cold hot cooled heatW onTime offTime')+'</div>'+
  '<p>Второй замер относится к моменту отключения сигнала, третий — к концу паузы. Мощность усилителя по паспорту для такой калибровки не подходит.</p>'+
  '<button class="outline" type="button" id="c14_fit">Рассчитать Rth и теплоёмкость</button><div id="c14_fitResult" role="status"></div></div>';
 const heat='<section id="c14_heat" hidden>'+
  '<div class="c14grid">'+choice('material','Материал провода',[['unknown','Не указан'],['cu','Медь'],['al','Алюминий']])+fields14('ambient limit')+'</div>'+
  '<p>Указанный предел остановит расчёт. Оставьте поле пустым, если нет паспортных данных.</p>'+
  choice('mode','Тепловая модель',[['mass','По массе провода и Rth'],['measured','Калибровка по трём замерам Re']])+
  '<div id="c14_massMode"><div class="c14grid c14two">'+fields14('mass rth')+'</div><p>Введите массу металла одной обмотки без каркаса и клея. Rth задаёт установившийся перегрев на ватт тепла.</p></div>'+
  calibration+
  '<h3>Сигнал проекта · '+fmt(p.volts,2)+' В RMS</h3>'+
  '<div class="c14grid">'+fields14('hz duration pause')+'</div><p>Один синус, фильтры проекта. Катушка начинает с температуры воздуха. За паузу питание выключено. '+(isPair(p)?'Показан нагрев каждой из двух одинаковых головок. ':'')+
  'Исходное Re '+fmt(p.re,3)+' Ом при '+fmt(p.measureTemp,1)+' °C. Разовый расчёт не изменит температурный режим проекта.</p>'+
  '<button class="primary" type="button" id="c14_run">Рассчитать нагрев</button>'+
  '<div id="c14_result" aria-live="polite"></div>'+
  '<details><summary>Метод и ограничения</summary><p>Для одной тепловой ёмкости C постоянная времени τ = Rth × C. В проводе выделяется I²Re. Рост Re изменяет ток. Модель короба пересчитывает уровень на выбранной частоте при неизменном BL и соответствующем Qes.</p>'+
  '<p>Калибровка определяет τ по экспоненциальному остыванию. Rth получается из нагрева за известное время при постоянных потерях, C = τ / Rth. Для работы модели используются оба результата калибровки. Основное значение Re динамика остаётся прежним.</p>'+
  '<p>Приняты линейные коэффициенты Re при 20 °C по Klippel PWT для меди 0,0038 и алюминия 0,0039 1/К. Теплоёмкость металла соответственно 0,386 и 0,900 Дж/(г·К). Для сплавов, омеднённого алюминия, нескольких тепловых масс и переменного обдува точность ограничена.</p>'+
  '<p>'+thermalHelp+' · '+coeffHelp+' · '+capacityHelp+'</p></details></section>';
 modal('Звуковая катушка','<div id="coil14"><nav class="c14tabs" aria-label="Свойства катушки"><button type="button" id="c14_sizeTab">Размеры и Xmax</button><button type="button" id="c14_heatTab">Нагрев и остывание</button></nav>'+
  size+heat+'<div class="c14actions"><button type="button" class="outline" id="c14_cancel">Отмена</button><button type="button" class="primary" id="c14_save">Сохранить в проект</button></div><div class="warn" role="alert" id="c14_error"></div></div>');
 const el=k=>$(id(k)),error=e=>{
  el('error').textContent=e?.message||'';
  if(e)el('error').scrollIntoView({block:'nearest'})
 };
 let estimate=null,heatChanged=false;
 function tab14(k){
  for(const key of ['size','heat']){
   el(key).hidden=k!==key;
   el(key+'Tab').setAttribute('aria-pressed',String(k===key))
  }
  $('dialog').scrollTop=0;error(null)
 }
 function read(){
  const data={material:el('material').value,mode:el('mode').value};
  for(const k of keys){
   const f=el(k);
   if(!f.validity.valid){
    tab14(keys.indexOf(k)<3?'size':'heat');
    f.reportValidity();throw Error('Проверьте поле «'+labels[k][0]+'».')
   }
   if(f.value!=='')data[k]=f.valueAsNumber
  }
  return Coil14.settings(data)
 }
 function sketch(){
  const dims={material:el('material').value};
  for(const k of ['diameter','winding','plate']){
   const f=el(k);if(f.validity.valid&&f.value!=='')dims[k]=f.valueAsNumber
  }
  el('svg').innerHTML=typeof RISCone9!=='undefined'&&RISCone9.coilSvg?RISCone9.coilSvg(dims):'<strong>Намотка и магнитный зазор</strong>';
  const d=p.dims;
  const outside=d&&(dims.diameter>=d.d||dims.plate>=d.e||(dims.plate+dims.winding)/2>=d.e);
  el('fitWarning').textContent=outside?'Размеры выходят за габариты магнита. Проверьте D и E перед просмотром в 3D.':'';
 }
 function resetEstimate(){
  estimate=null;el('use').checked=false;el('accept').hidden=true;
  el('estimate').textContent=p.xmax>0?(initial.appliedXmax===p.xmax?'В проект перенесена оценка':'В проекте уже указан')+' Xmax ±'+fmt(p.xmax,3)+' мм. Значение сохранится.':'Xmax в проекте пока не задан.';
  sketch()
 }
 function calculate(){
  error(null);
  try{
   const q=read();
   estimate=Coil14.xmax(q);
   if(estimate==null)throw Error('Для Xmax нужны высота намотки и толщина фланца.');
   const canApply=p.xmax===0&&estimate>0&&valid('xmax',estimate);
   el('accept').hidden=!canApply;el('use').checked=false;
   const note=p.xmax>0?'Значение проекта ±'+fmt(p.xmax,2)+' мм останется без изменений.':!estimate?'При равной высоте геометрического запаса нет.':canApply?'По умолчанию сохраняются только размеры.':'Оценка вне допустимого диапазона Xmax.';
   el('estimate').innerHTML='<b>Оценка Xmax ±'+fmt(estimate,3)+' мм</b><br>|'+fmt(q.winding,2)+' − '+fmt(q.plate,2)+'| / 2 · '+note;
  }catch(e){error(e)}
 }
 function mode(){
  const measured=el('mode').value==='measured';
  el('massMode').hidden=measured;el('measured').hidden=!measured;
 }
 function coeffs(v){
  return 'Rth '+fmt(v.rth,3)+' К/Вт · C '+fmt(v.capacity,3)+' Дж/К · τ '+fmt(v.tau,2)+' с'
 }
 function chart(r){
  const first=r.initial,hot=r.hot,end=r.end;
  const X=t=>53+530*t/end.time,Y=v=>143-116*(v-first.temp)/Math.max(.01,hot.temp-first.temp);
  const pts=rows=>rows.map(v=>X(v.time).toFixed(2)+','+Y(v.temp).toFixed(2)).join(' ');
  const path=(rows,color)=>'<polyline points="'+pts(rows)+'" stroke="'+color+'" stroke-width="2.8" stroke-linejoin="round" fill="none"/>';
  const grid=[0,.5,1].map(f=>{
   const t=first.temp+f*(hot.temp-first.temp),y=143-f*116;
   return '<path d="M53 '+y+'H583" stroke="currentColor" opacity=".18"/><text x="46" y="'+(y+4)+'" text-anchor="end">'+fmt(t,1)+'</text>'
  }).join('');
  return '<svg class="c14chart" viewBox="0 0 605 172" role="img" aria-label="Температура обмотки во времени">'+grid+
   '<text x="19" y="12">°C</text><text x="53" y="165">0 с</text><text x="583" text-anchor="end" y="165">'+fmt(end.time,2)+' с</text>'+
   path(r.rows.filter(v=>!v.cooling),'var(--hot)')+path([hot,...r.rows.filter(v=>v.cooling)],'#129f93')+
   '<line id="c14_cursor" y1="20" y2="145" stroke="currentColor" opacity=".65" stroke-dasharray="4 3"/><circle id="c14_point" r="4" fill="currentColor"/></svg>'+
   '<input type="range" min="0" max="'+(r.rows.length-1)+'" step="1" value="'+r.rows.indexOf(hot)+'" aria-label="Момент на графике нагрева" id="c14_time"><div id="c14_at" class="c14result"></div>'
 }
 function showHeat(r,s){
  const {hot,end}=r;
  const results=el('result');
  const cell=(title,text)=>'<div><small>'+title+'</small><b>'+text+'</b></div>';
  const warnings=[];
  if(r.stopped)warnings.push((s.limit!=null?'Достигнут заданный предел':'Достигнута численная граница модели 400 °C')+'. Сигнал в расчёте прерван через '+fmt(hot.time,3)+' с.');
  if(!s.limit)warnings.push('Паспортный предел не указан. Расчёт не определяет безопасное время работы.');
  if(p.pe>0&&r.rows.some(a=>a.power>p.pe))warnings.push('Рассеяние на обмотке выше указанной Pe одной головки.');
  if(r.count===2)warnings.push('Обе головки приняты одинаково охлаждаемыми. В реальной паре охлаждение может различаться.');
  results.innerHTML='<div class="c14cards">'+cell('После сигнала',fmt(hot.temp,1)+' °C')+
   cell('Re нагретой катушки',fmt(hot.re,3)+' Ом')+cell('Снижение SPL',fmt(hot.drop,2)+' дБ')+
   '</div><p>'+coeffs(r)+'</p>'+chart(r)+
   (end.cooling?'<p>После паузы '+fmt(s.pause,1)+' с · '+fmt(end.temp,2)+' °C · '+fmt(end.re,3)+' Ом. В паузе снижение SPL показывает, что произойдёт при повторном включении сигнала.</p>':'')+
   '<p class="warn">'+warnings.join(' ')+'</p>';
  const cursor=()=>{
   const v=r.rows[Number(el('time').value)],x=53+530*v.time/end.time;
   const y=143-116*(v.temp-r.initial.temp)/Math.max(.01,hot.temp-r.initial.temp);
   el('cursor').setAttribute('x1',x);el('cursor').setAttribute('x2',x);
   el('point').setAttribute('cx',x);el('point').setAttribute('cy',y);
   el('at').innerHTML='<b>'+(v.cooling?'Пауза':'Нагрев')+' · '+fmt(v.time,2)+' с</b> · '+fmt(v.temp,2)+' °C · '+fmt(v.re,3)+' Ом<br>'+
    'Тепло '+fmt(v.power,2)+' Вт · снижение SPL '+fmt(v.drop,2)+' дБ'+(v.cooling?' при включении':' · '+fmt(v.spl,2)+' дБ SPL')
  };
  el('time').oninput=cursor;cursor();
  results.scrollIntoView({block:'nearest'})
 }
 function run(){
  try{
   error(null);const s=read(),g=projectLine(p),info=ventClearance(p);
   if(Drivers29.active(p))throw new RangeError('Тепловой расчёт группы пока недоступен. На основном графике мощность дана для всей группы, а тепловые параметры относятся к одной катушке.');
   const oneTone=(re,hz)=>{
    const q=working({...p,thermal:'hot',hotRe:re,source13:true,sourceHz13:hz},info);
    // Some enclosures return a full sweep even for a single-tone request.
    // Never use the first or the closest row as the requested frequency.
    const rows=solveModel(q,g)?.rows;
    const point=rows?.find(x=>x.f===hz);
    if(point)return point;
    if(p.bp22&&rows?.length){
     const lo=rows.filter(v=>v.f<hz).at(-1),hi=rows.find(v=>v.f>hz);
     const err=new RangeError('Для бандпасса нагрев доступен в точках расчётной сетки. Выберите частоту для отдельного расчёта.');
     err.bracket29=[lo,hi].filter(Boolean).map(v=>v.f);
     throw err
    }
    throw new RangeError('Для этой частоты нет согласованного расчёта. Проверьте проект и частоту.')
   };
   showHeat(Coil14.simulate(p,s,oneTone),s)
  }catch(e){
   const box=el('result');box.textContent=e.message;box.classList.add('warn');
   if(e.bracket29?.length){
    const row=document.createElement('div');row.className='i18row';box.append(row);
    for(const f of e.bracket29){
     const b=document.createElement('button');b.type='button';b.className='outline';b.dataset.hz29=String(f);
     b.textContent=fmt(f,5)+(document.documentElement.lang==='en'?' Hz':' Гц');
     b.title=String(f)+(document.documentElement.lang==='en'?' Hz':' Гц');
     b.onclick=()=>{
      const inp=el('hz');inp.value=String(f);inp.dispatchEvent(new Event('input',{bubbles:true}));
      inp.focus();el('run').scrollIntoView({block:'nearest'})
     };
     row.append(b)
    }
   }
   box.scrollIntoView({block:'nearest'})
  }
 }
 el('sizeTab').onclick=()=>tab14('size');el('heatTab').onclick=()=>tab14('heat');
 el('calc').onclick=calculate;
 el('fit').onclick=()=>{
  try{
   const r=Coil14.calibrate(read());
   el('fitResult').textContent=coeffs(r)+' · перегрев '+fmt(r.rise,1)+' °C'
  }catch(e){el('fitResult').textContent=e.message}
 };
 el('run').onclick=()=>{el('result').classList.remove('warn');run()};
 for(const k of [...keys,'mode','material'])el(k).oninput=()=>{
  error(null);
  if(['diameter','winding','plate'].includes(k))resetEstimate();
  else{
   heatChanged=true;mode();el('result').textContent='';el('fitResult').textContent='';
   if(k==='material')sketch()
  }
 };
 el('cancel').onclick=()=>$('dialog').close();
 el('save').onclick=()=>{
  try{
   if(start!==p)throw Error('Проект изменился. Откройте настройки заново.');
   const s=read();
   if(!heatChanged){
    for(const k of ['ambient','hz'])if(initial[k]==null)delete s[k]
   }
   if(s.mode==='measured'&&s.cold&&s.hot&&s.cooled&&s.heatW&&s.onTime&&s.offTime&&s.ambient!=null&&s.material!=='unknown')Coil14.calibrate(s);
   if(initial.appliedXmax===p.xmax&&p.xmax>0)s.appliedXmax=p.xmax;
   const any=keys.some(k=>s[k]!=null)||s.mode!=='mass'||s.material!=='unknown'||s.appliedXmax>0;
   const next={...p,coil14:any?s:null};
   if(el('use').checked&&p.xmax===0&&estimate>0&&valid('xmax',estimate)&&estimate===Coil14.xmax(s)){
    next.xmax=s.appliedXmax=estimate
   }
   if(JSON.stringify(next)!==JSON.stringify(p)){
    replace(next);
    if(p!==next)throw Error('Не удалось сохранить параметры. Проверьте геометрию проекта.');
    notify('Настройки катушки сохранены. Отменить можно по Ctrl+Z.')
   }
   $('dialog').close()
  }catch(e){error(e)}
 };
 mode();resetEstimate();tab14(section==='heat'?'heat':'size')
}

/*@iris:room*/;// Separate optional scenario. Opening or editing it never overwrites the
// classic rectangular room, the measurement, or an unfinished draft.
function validateSpace14(v){
 const check=(ok,label)=>{if(!ok)throw Error('Проверьте комнату. '+label)};
 const n=(x,a,b,k)=>{check(Number.isFinite(x)&&x>=a&&x<=b,k+' от '+a+' до '+b);return x};
 const bool=b=>{check(typeof b==='boolean','Некорректный переключатель');return b};
 const w=n(v.w,1,50,'Ширина'),d=n(v.d,1,50,'Длина'),h=n(v.h,1,20,'Высота');
 const roof=v.roof;check(['flat','shed','gable'].includes(roof),'Выберите форму потолка.');
 const rise=n(v.rise,0,30-h,'Подъём'),ridge=n(v.ridge,.01,.99,'Доля ширины у конька');
 check(Array.isArray(v.poly)&&v.poly.length>=3&&v.poly.length<=32,'Допустимо от 3 до 32 вершин.');
 const poly=v.poly.map(a=>[n(a?.[0],0,w,'X угла'),n(a?.[1],0,d,'Y угла')]);
 const room={w,d,h,poly,roof,rise,ridge};
 check(RoomShape14.valid(room),'Контур должен быть замкнутым, без пересечений.');
 const xyz=(a,k)=>{
  const x=n(a?.x,0,w,'X'),y=n(a?.y,0,d,'Y'),z=n(a?.z,0,RoomShape14.height(room,x)+1e-8,'Высота точки');
  check(RoomShape14.inside(room,x,y),k+' за пределами контура. Переместите точку внутрь.');
  return {x,y,z}
 };
 check(Array.isArray(v.sources)&&v.sources.length&&v.sources.length<=8,'Допустимо 1–8 источников.');
 const sources=v.sources.map((a,i)=>({...xyz(a,'АС '+(i+1)),gain:n(a.gain,-60,24,'Усиление'),delay:n(a.delay,0,500,'Задержка'),enabled:bool(a.enabled),invert:bool(a.invert),phase:n(a.phase??0,-360,360,'Фаза')}));
 check(sources.some(s=>s.enabled),'Включите хотя бы одну АС.');
 const listener=xyz(v.listener,'Слушатель'),floor=Floor14.settings(v.floor);
 // Reject altered or clipped numerical settings when restoring a saved project.
 function verify(input,clean){
  check(input&&typeof input==='object'&&!Array.isArray(input),'Проверьте параметры дома и опор.');
  for(const key of Object.keys(clean))if(Object.hasOwn(input,key)){
   if(typeof clean[key]==='object')verify(input[key],clean[key]);
   else check(input[key]===clean[key],'Недопустимый параметр дома или опоры. Проверьте '+key+'.')
  }
 }
 if(v.floor!=null)verify(v.floor,floor);
 return {...room,sources,listener,equalPower:bool(v.equalPower),speed:n(v.speed,300,380,'Скорость звука'),rt60:n(v.rt60,.05,20,'RT60'),
  f:Math.round(n(v.f,20,200,'Частота')),z:n(v.z,0,h+(roof==='flat'?0:rise),'Срез'),quality:v.quality===1?1:0,compare:bool(v.compare),floor}
}
function shapeFrom9(r,box){
 const w=r?.w||5.4,d=r?.d||6.6,h=r?.h||2.7;
 const point=(x,y,z)=>({x:w*x,y:d*y,z:Math.min(h,z),enabled:true,gain:0,delay:0,phase:0,invert:false});
 const listener=r?.listener||{x:w*.45,y:d*.65,z:Math.min(1.15,h)};
 return validateSpace14({w,d,h,roof:'flat',rise:1,ridge:.5,poly:[[0,0],[w,0],[w,d],[0,d]],
  listener,sources:r?.sources?.some(a=>a.enabled)?r.sources:[point(.24,.17,box.bottom),point(.76,.17,box.bottom)],
  equalPower:!!r?.equalPower,speed:r?.speed||p.speed,rt60:r?.rt60??.4,f:60,z:listener.z,quality:0,compare:false,floor:null})
}
function spaceSource14(){
 if(DW29.sidePair(p))throw Error('Для боковой пары недоступен фронтальный эталон среды / Front room reference unavailable for a side pair.');
 // Compute each frequency directly, including phase and port cancellation.
 const input={...p,dist:1,angle:0},q=working(input,ventClearance(input)),g=projectLine(input);
 let stock;
 if(q.bp22){
  // Uniform sheet stock and ribs, excluding cutouts. Pipes, adhesives
  // and hardware are not weighed here. Prefer an entered total mass.
  const {w,h,t,d,cut}=q,{front,rear,H,Z}=bp22Layout(q);
  const holes=Math.PI/4*((cut||0)**2+front.D**2+rear.D**2)+(front.slot?front.area*1e6:0)+(rear.slot?rear.area*1e6:0);
  const boards=[front,rear].reduce((s,a)=>s+(a.slot?a.port/1000-a.area*(a.L-t)/1000:0),0);
  stock=((2*w*h+2*w*Z+3*H*Z-holes)*t/1e9+(front.ribs+rear.ribs)/1000+boards)*(q.density||720)
 }
 const {known,system}=Flex13.mass14(q,q.flex13,stock);
 const source=q.bp22?bp22Solve(q,Array.from({length:181},(_,i)=>20+i)).rows:Array.from({length:181},(_,i)=>{
  const f=i+20,a=solveModel({...q,source13:true,sourceHz13:f},g)?.rows[0];
  if(!a?.source13||!Number.isFinite(a.spl))throw Error('Нет отклика короба на '+f+' Гц.');
  const {force,pa}=a.source13;
  return {f,force,sourcePhase:Math.atan2(pa[1],pa[0])*180/Math.PI,spl:a.spl,exc:a.exc}
 });
 return {source,meta:{known,mass:system,w:q.w,h:q.h,d:q.d,x:q.bp22?q.w/2:q.x,y:q.bp22?q.h/2:q.y,depthToBack:roomBox9(p).d*1000}}
}
// A first-order image-source path is meaningful here only for an empty
// rectangular hull. Timing starts at emission and excludes electronic delay.
function bassTiming14(room,rt60){
 const i=room.sources.findIndex(s=>s.enabled),s=room.sources[i],l=room.listener;
 const decay=rt60/Math.log(1000),out={channel:i+1,rise90:decay*Math.log(10),decay};
 const {w,d,h,poly}=room;
 const rectangular=poly.length===4&&[[0,0],[w,0],[w,d],[0,d]].every(
  ([x,y])=>poly.some(([a,b])=>Math.abs(x-a)<1e-8&&Math.abs(y-b)<1e-8));
 if(!s||!rectangular||room.roof!=='flat'&&room.rise>0)return out;
 const range=(x,y,z)=>Math.hypot(x-l.x,y-l.y,z-l.z);
 const direct=range(s.x,s.y,s.z);
 const paths=[range(-s.x,s.y,s.z),range(2*w-s.x,s.y,s.z),range(s.x,-s.y,s.z),
  range(s.x,2*d-s.y,s.z),range(s.x,s.y,-s.z),range(s.x,s.y,2*h-s.z)];
 const first=Math.min(...paths);
 return {...out,wall:paths.indexOf(first),direct,first,lag:1000*Math.max(0,first-direct)/room.speed,arrival:1000*first/room.speed}
}
function bassHelp14(r,rt60,open){
 const t=bassTiming14(r,rt60),wall=['левая стена','правая стена','стена Y = 0','стена Y = D','пол','потолок'][t.wall];
 const paths=wall?'<p>АС '+t.channel+' · прямой путь '+fmt(t.direct,2)+' м. Кратчайшее отражение ('+wall+') проходит '+fmt(t.first,2)+' м за '+fmt(t.arrival,2)+' мс. Разница с прямой волной '+fmt(t.lag,2)+' мс. Это время от излучения при зеркальном отражении, без мебели и электронной задержки.</p>':
  '<p>Для оценки первого отражения выберите прямоугольную комнату с плоским потолком.</p>';
 return '<details id="labBassHelp"'+(open?' open':'')+'><summary>? Когда приходит отражение и нарастает бас</summary>'+paths+
  '<p>Чем короче путь отражённой волны, тем раньше она приходит. Сдвиньте стену и сравните задержку. Затем оставьте стены на месте и измените RT60 или поглощение.</p>'+
  '<p>При общем RT60 '+fmt(rt60,2)+' с давление отдельной моды на резонансе нарастает до 90 % примерно за '+fmt(1000*t.rise90,1)+' мс. После отключения оно падает на 60 дБ за RT60.</p>'+
  '<p>Оценка для одной экспоненты с постоянной времени RT60 / ln(1000). Реальные моды теряют энергию по-разному. Вне резонанса нарастание зависит и от частоты сигнала. По одному объёму его определить нельзя.</p></details>'
}
function openSpace14(rect=null,start='shape'){
 if(!result)return notify('Проверьте расчёт короба.');
 let input,room;
 const box=roomBox9(p),initial=rect||p.roomState;
 try{input=spaceSource14();room=p.space14?validateSpace14(p.space14):shapeFrom9(initial,box)}
 catch(e){notify(e.message);return}
 const night=isDark12(),D=document.createElement('dialog');D.id='lab14';D.setAttribute('aria-labelledby','labName14');
 const el=id=>D.querySelector('#lab'+id),btn=(id,text)=>'<button type="button" class="outline" id="lab'+id+'">'+text+'</button>';
 const num=(id,label,v,a,b,step='any')=>'<label class="sn14">'+label+'<input type="number" step="'+step+'" required id="lab'+id+'" min="'+a+'" max="'+b+'" value="'+(+v.toFixed(5))+'"></label>';
 const select=(id,opts,v)=>'<select id="lab'+id+'">'+opts.map(([k,label])=>'<option value="'+k+'" '+(String(k)===String(v)?'selected':'')+'>'+label+'</option>').join('')+'</select>';
 const check=(id,label,v)=>'<label class="tick14"><input type="checkbox" id="lab'+id+'" '+(v?'checked':'')+'>'+label+'</label>';
 D.innerHTML='<div class="top14"><div><h2 id="labName14">Комната · контур и вибрации</h2><div class="sub14">'+esc(p.name)+' · '+fmt(p.volts,2)+' В RMS</div></div><div class="push"></div>'+btn('Cancel','Отмена')+'<button class="primary" id="labSave">Сохранить в проект</button></div>'+
 '<div class="main14"><div class="viewer14"><div class="row switches14">'+btn('Iso','3D')+btn('Plan','План')+btn('Reset','↺ Вид')+'<div class="push"></div>'+btn('Spl','Звук')+btn('Vib','Пол')+btn('Mode','Моды')+'</div>'+
 '<div class="stage14"><canvas id="labMap" aria-label="Карта комнаты и объектов"></canvas><div id="labStatus" role="status"></div></div>'+
 '<div id="labBand"><div class="row freq14">'+btn('Sixty','60 Гц')+'<input id="labSlide" type="range" min="20" max="200" step="1" aria-label="Частота">'+num('F','Гц',room.f,20,200,1)+'<span id="labAt"></span>'+btn('Csv','CSV')+'</div>'+
 '<div id="labLeg"></div><div class="curve14"><canvas id="labPlot" aria-label="АЧХ у слушателя"></canvas></div></div>'+
 '<div id="labModes" hidden></div></div>'+
 '<div class="side14"><div class="row menu14">'+btn('Shape','Контур')+btn('Sources','Расстановка')+btn('Floor','Дом и опоры')+'</div>'+
 '<div class="scroll14">'+btn('Objects18','Мебель и фаза')+'<div id="labForm"></div><div id="labSummary"></div><div id="labNotes"></div></div></div></div>';
 document.body.append(D);D.showModal();
 let pane=start,active=0,selected=0,plan=false,mode='spl',current=null,worker=null,serial=0,timer=0,modeIndex=0,closed=false,streaming=false,queued=false;
 if(start==='floor')room.compare=true;
 const url=URL.createObjectURL(new Blob([$('waveCode14').textContent],{type:'text/javascript'}));
 const viewer=RoomShape14.create(el('Map'),edit),chart=RoomPlot14.create(el('Plot'),(f,done)=>choose(f,done));
 const pressed=(k,b)=>el(k).setAttribute('aria-pressed',String(b));
 const bind=(k,fn)=>{if(el(k))el(k).onclick=fn};
 const selectedObject=()=>active<0?room.listener:room.sources[active];
 const warn=text=>{el('Status').textContent=text;el('Status').hidden=!text};
 const value=(k,v)=>{if(el(k))el(k).value=round(v)};
 const updateView=()=>{
  const modal=mode==='mode',floor=mode==='vibration',m=current?.modal?.modes[modeIndex];
  const field=modal?m?.field:floor?current?.floor?.field:current?.field;
  const limits=modal?[-35,0]:floor&&Number.isFinite(field?.max)?[field.max-50,field.max]:undefined;
  viewer.update(room,{plan,field,z:room.z,box,dark:night,active,selected,edit:pane==='shape',floor,limits,unit:floor?'дБ ускор.':modal?'дБ отн.':'дБ SPL'});
  pressed('Iso',!plan);pressed('Plan',plan);pressed('Vib',floor);pressed('Spl',mode==='spl');pressed('Mode',modal);
  el('Band').hidden=modal;el('Modes').hidden=!modal;
  if(!modal)chart.update(current?.rows||[],{f:room.f,dark:night,mode,mount:room.floor.mount,compare:!!current?.floor,names:{base:'Без вибраций',other:room.floor.building==='panel'?'Кирпичный':'Панельный'}})
 };
 function choose(f,done=true){
  if(mode==='mode')return;
  room.f=clamp(Math.round(f),20,200);
  value('F',room.f);value('Slide',room.f);legend();schedule(done?15:115)
 }
 function legend(){
  const data=current?.rows?.find(x=>x.f===room.f),lab=el('Leg');
  if(!data){lab.textContent='';el('At').textContent='';return}
  const acc=mode==='vibration',cols=RoomPlot14.colors(night),names=Floor14.names,m=room.floor.mount;
  const attr=k=>acc?'acc'+k[0].toUpperCase()+k.slice(1):k;
  const keys=current.floor?[...acc?[]:['base'],'direct','rubber','spikes','other']:['base'];
  const other=names[room.floor.building==='panel'?'brick':'panel'];
  lab.innerHTML=keys.map(k=>'<span style="--key14:'+cols[k]+'">'+(k==='base'?'Без вибраций':k==='other'?other+' · '+names[m]:names[k])+' <b>'+fmt(data[attr(k)],2)+'</b></span>').join('');
  el('At').textContent=fmt(data[attr(current.floor?m:'base')],2)+(acc?' дБ от 1 мкм/с²':' дБ SPL')
 }
 function constraints(){
  const max=room.h+(room.roof==='flat'?0:room.rise);
  room.z=clamp(room.z,0,max);
  for(const s of [...room.sources,room.listener])s.z=clamp(s.z,0,RoomShape14.height(room,s.x))
 }
 function edit({kind,index,x,y,done}){
  if(kind==='point'){
   selected=index;room.poly[index]=[x,y];
   value('Point',index);value('PX',x);value('PY',y)
  }else{
   active=kind==='source'?index:-1;
   Object.assign(selectedObject(),{x,y});
   if(pane==='sources'){
    if(Number(el('Obj').value)!==active)form();
    value('X',x);value('Y',y)
   }
  }
  constraints();if(done&&pane!=='floor')form();schedule(done?20:95);
 }
 function schedule(wait=45){
  // Let one preview finish while a handle moves. Always recompute the
  // final position on release, even if an earlier worker is still busy.
  const preview=wait>=95;
  if(preview&&streaming){queued=true;updateView();return}
  queued=false;streaming=preview;
  const n=++serial;
  clearTimeout(timer);worker?.terminate();worker=null;
  el('Save').disabled=el('Csv').disabled=true;
  updateView();
  warn('Пересчёт…');
  timer=setTimeout(()=>{
   if(n!==serial||closed)return;
   try{
    const r=validateSpace14(room);
    worker=new Worker(url);
    const stop=()=>{worker?.terminate();worker=null;streaming=false};
    const fail=msg=>{el('Save').disabled=el('Csv').disabled=true;stop();current=null;warn(msg);updateView();legend();el('Summary').textContent='';el('Notes').textContent=msg;el('Modes').textContent=''};
    worker.onmessage=e=>{
     if(closed||n!==serial)return;
     if(e.data.error){
      if(queued){stop();schedule(95);return}
      return fail(e.data.error)
     }
     stop();current=e.data;
     if(queued){schedule(95);return}
     warn('');
     el('Save').disabled=el('Csv').disabled=false;
     try{paint()}catch(err){console.error(err);fail(err.message)}
    };
    worker.onerror=e=>{if(n===serial&&!closed)fail(e.message||'Ошибка расчёта комнаты.')};
    worker.postMessage({...input,room:r,modal:mode==='mode',compare:room.compare,options:{quality:preview?0:r.quality,f:r.f,z:r.z,bpDrive:input.source[0]?.bpPorts?input.source:null}})
   }catch(e){streaming=false;current=null;warn(e.message);updateView();legend();el('Summary').textContent='';el('Notes').textContent=e.message;el('Modes').textContent=''}
  },preview?0:wait)
 }
 function paint(){
  const {modal,grid,peaks,floor,limitHz,warnings,time,convergence:cv}=current;
  const notes=el('Notes'),summary=el('Summary');
  summary.innerHTML=floor&&pane==='floor'?FloorUI14.summary(floor):'';
  if(modal){
   const list=modal.modes;
   modeIndex=clamp(modeIndex,0,Math.max(0,list.length-1));
   el('Modes').innerHTML='<h3>Собственные моды воздуха</h3><div class="chips14">'+list.map((m,i)=>'<button class="outline" aria-pressed="'+(modeIndex===i)+'" data-mi="'+i+'">'+(i+1)+' · '+fmt(m.f,1)+' Гц</button>').join('')+'</div>'+
   (list.length?'<p>Связь с источниками '+fmt(100*list[modeIndex].coupling,1)+' % · у слушателя '+fmt(100*Math.abs(list[modeIndex].listener),1)+' % от пучности. Цвет показывает относительную амплитуду выбранной формы.</p>':'Для этой сетки нет надёжно определённых мод.');
   for(const b of D.querySelectorAll('[data-mi]'))b.onclick=()=>{modeIndex=+b.dataset.mi;paint()};
   notes.textContent='Сетка мод '+modal.grid.nx+' × '+modal.grid.ny+' × '+modal.grid.nz+'. '+(modal.warnings||[]).join(' ');
  }else{
   legend();
   const issues=[...warnings,...(floor?.warnings||[])];
   const caution=room.sources.some(s=>s.enabled&&(
    s.z<box.bottom-.001||[s.x-box.left,s.x+box.right].some(x=>s.z+box.top>RoomShape14.height(room,x)+.001||
     [s.y-box.d,s.y].some(y=>!RoomShape14.inside(room,x,y)))));
   if(caution)issues.push('Проверьте габариты АС у стен и пола. Расчёт использует точки излучения.');
   const limit=Math.min(limitHz,result.limitHz??Infinity);
   if(room.f>limit)issues.unshift('Частота выше расчётной границы. Не используйте уровень как точный прогноз.');
   const chips=peaks.filter(i=>i.f<limit).sort((a,b)=>b.db-a.db).slice(0,6).sort((a,b)=>a.f-b.f);
   notes.innerHTML='<h3>Отклик комнаты у слушателя</h3><p>'+fmt(time.area,1)+' м² · '+fmt(time.volume,1)+' м³ · RT60 '+fmt(current.rt60,2)+' с</p>'+
    (chips.length?'<p>Пики передачи при этой расстановке</p><div class="chips14">'+chips.map(a=>'<button class="outline" data-hz="'+Math.round(a.f)+'">'+fmt(a.f,0)+' Гц</button>').join('')+'</div>':'')+
    '<p>Сетка '+grid.nx+' × '+grid.ny+' × '+grid.nz+' · граница около '+Math.floor(limit)+' Гц</p>'+
    (cv?'<div class="converge14">Звук без вибраций · '+room.f+' Гц<br>Шаг сетки '+fmt(cv.step*100,1)+' → '+fmt(grid.step*100,1)+' см<br>'+fmt(cv.coarse,2)+' → '+fmt(cv.fine,2)+' дБ SPL <b>('+((cv.diff>0?'+':'')+fmt(cv.diff,2))+' дБ)</b><p>Разница показывает чувствительность к сетке. Погрешность относительно замера может быть другой.</p></div>':'')+
    issues.map(s=>'<p class="warn">'+esc(s)+'</p>').join('')+
    bassHelp14(room,current.rt60,el('BassHelp')?.open)+
    '<details><summary>Как читать результат</summary><p>Воздушный объём разбит на ячейки с жёсткими границами и общим затуханием по RT60. Ступени сетки приближают скаты и стены. Сравните с уточнённой сеткой перед выводами. АЧХ рассчитана с шагом 1 Гц.</p><p>Карта звука показывает только воздушное поле. Вклад вибраций строения учитывается отдельно на графике у слушателя. В режиме «Пол» показано ускорение плиты, точка наблюдения находится под слушателем.</p></details>';
   for(const b of notes.querySelectorAll('[data-hz]'))b.onclick=()=>choose(+b.dataset.hz)
  }
  updateView()
 }

 function form(){
  const target=el('Form'),r=room,o=selectedObject(),[x,y]=r.poly[selected];
  pressed('Shape',pane==='shape');pressed('Sources',pane==='sources');pressed('Floor',pane==='floor');
  const group=(...s)=>'<div class="grid14">'+s.join('')+'</div>';
  if(pane==='shape'){
   target.innerHTML='<h3>Границы помещения, м</h3>'+group(num('W','Ширина',r.w,1,50),num('D','Длина',r.d,1,50),num('H','Высота',r.h,1,20))+
    group(btn('Square','Прямоугольник'),btn('L','Г-образная'))+
    '<p>На плане тяните углы или задавайте координаты. В 3D тяните за пустое место для поворота, колесо меняет масштаб.</p>'+
    group('<label class="sn14">Вершина'+select('Point',r.poly.map((_,i)=>[i,'№ '+(i+1)]),selected)+'</label>',num('PX','X',x,0,r.w),num('PY','Y',y,0,r.d))+
    group(btn('Add','+ Угол после'),btn('Remove','Убрать угол'))+
    '<h3>Потолок</h3>'+select('Roof',[['flat','Плоский'],['shed','Односкатный'],['gable','Двускатный']],r.roof)+
    (r.roof==='flat'?'':group(num('Rise','Подъём, м',r.rise,0,30-r.h),...(r.roof==='gable'?[num('Ridge','Конёк от левой стены, %',r.ridge*100,1,99)]:[]))+
     '<p>У левой стены высота '+fmt(r.h,2)+' м. Максимум '+fmt(r.h+r.rise,2)+' м.</p>')+
    '<h3>Затухание и срез</h3>'+group(num('RT','RT60, с',r.rt60,.05,20),num('Z','Срез Z, м',r.z,0,r.h+(r.roof==='flat'?0:r.rise)),num('C','Звук, м/с',r.speed,300,380))+
    (r.floor.manual?'<p>RT60 определяется поглощением в разделе «Дом и опоры».</p>':'<p>Для сопоставления с замером введите своё RT60. Начальное значение 0,4 с — пример.</p>')+
    check('Quality','Уточнить сетку расчёта',r.quality===1)+
    '<details><summary>Отдельный проект комнаты</summary><p>Этот контур сохраняется отдельно от прямоугольной комнаты. При первом открытии копируются размеры и расстановка. Если RT60 в исходной комнате не задано, укажите его здесь.</p>'+
    (initial?btn('Import','Взять текущую прямоугольную комнату'):'')+'</details>';
   el('Remove').disabled=r.poly.length<=3;el('Add').disabled=r.poly.length>=32;el('RT').disabled=r.floor.manual;
   bind('Square',()=>{r.poly=[[0,0],[r.w,0],[r.w,r.d],[0,r.d]];selected=0;plan=true;form();schedule()});
   bind('L',()=>{
    const {w,d}=r;r.poly=[[0,0],[w,0],[w,round(.49*d)],[round(.62*w),round(.49*d)],[round(.62*w),d],[0,d]];
    selected=3;plan=true;form();schedule()
   });
   bind('Add',()=>{const [u,v]=r.poly[(selected+1)%r.poly.length];r.poly.splice(++selected,0,[(x+u)/2,(y+v)/2]);plan=true;form();schedule()});
   bind('Remove',()=>{r.poly.splice(selected,1);selected%=r.poly.length;plan=true;form();schedule()});
   bind('Import',()=>{const next=shapeFrom9(initial,box);room={...next,floor:r.floor,compare:r.compare};value('Slide',room.f);value('F',room.f);active=selected=0;form();schedule()})
  }else if(pane==='sources'){
   target.innerHTML='<h3>Колонки и слушатель</h3>'+select('Obj',[[-1,'Слушатель'],...r.sources.map((s,i)=>[i,'АС '+(i+1)+(s.enabled?'':' · выкл.')])],active)+
    group(num('X','X, м',o.x,0,r.w),num('Y','Y, м',o.y,0,r.d),num('OZ','Z, м',o.z,0,r.h+(r.roof==='flat'?0:r.rise)))+
    (active>=0?group(num('Gain','Уровень, дБ',o.gain,-60,24),num('Delay','Задержка, мс',o.delay,0,500),num('Phase','Фаза, °',o.phase,-360,360))+
    group(check('Enabled','Включена',o.enabled),check('Invert','Инверсия',o.invert))+group(btn('OnFloor','На пол'),btn('Drop','Удалить АС')):'')+
    group(btn('More','+ Колонка'),btn('Stacks','Стеки 2 + 2'))+
    check('Power','Одинаковая суммарная мощность',r.equalPower)+
    '<p>Перетащите колонку или слушателя по карте. Координаты АС относятся к центру излучения. Y идёт от передней стены. Для сравнения опор ставьте короба по одному на пол.</p>'+
    '<p>Стеки заменят текущую расстановку четырьмя одинаковыми АС.</p>';
   el('More').disabled=r.sources.length>=8;
   if(el('Drop'))el('Drop').disabled=r.sources.length===1;
   bind('OnFloor',()=>{o.z=box.bottom;form();schedule()});
   bind('Drop',()=>{r.sources.splice(active,1);active=0;form();schedule()});
   bind('More',()=>{
    const t=r.sources[Math.max(0,active)],next={...t,enabled:true};
    for(const delta of [box.w+.05,-box.w-.05,.05,-.05])if(RoomShape14.inside(r,t.x+delta,t.y)){next.x+=delta;break}
    active=r.sources.push(next)-1;constraints();form();schedule()
   });
   bind('Stacks',()=>{
    r.sources=[.24,.76,.24,.76].map((x,i)=>({x:x*r.w,y:Math.max(box.d,.17*r.d),z:box.bottom+(i>1?box.h:0),gain:0,delay:0,phase:0,enabled:true,invert:false}));
    active=0;form();schedule()
   })
  }else{
   target.innerHTML=check('Compare','Сравнивать опоры и конструкции',r.compare)+
    '<p>Масса одной АС '+fmt(input.meta.mass,2)+' кг'+(input.meta.known?' с динамиком.':' по панелям. Уточните массу в «Динамик → Размеры» или введите массу в сборе ниже.')+'</p>'+
    '<div id="labMaterial">'+FloorUI14.html(r.floor)+'</div>';
   FloorUI14.bind(el('Material'),r.floor,next=>{room.floor=next;room.compare=true;el('Compare').checked=true;mode=mode==='mode'?'spl':mode;schedule()})
  }
  target.onchange=e=>{
   const t=e.target;if(!t.id.startsWith('lab'))return;
   if(!t.reportValidity()){warn('Проверьте диапазон поля.');el('Save').disabled=el('Csv').disabled=true;return}
   const k=t.id.slice(3),v=t.type==='checkbox'?t.checked:t.tagName==='SELECT'?t.value:t.valueAsNumber;
   if(k==='Point'){selected=+v;plan=true;form();updateView();return}
   if(k==='Obj'){active=+v;form();updateView();return}
   if(k==='W'||k==='D'){
    const a=k.toLowerCase(),i=k==='W'?0:1,ratio=v/r[a];
    for(const u of r.poly)u[i]=clamp(u[i]*ratio,0,v);
    for(const a of [...r.sources,r.listener])a[i?'y':'x']=clamp(a[i?'y':'x']*ratio,0,v);
    r[a]=v
   }else if(k==='PX'||k==='PY'){
    const tmp=r.poly.map(t=>t.slice());tmp[selected][k==='PX'?0:1]=v;
    if(!RoomShape14.valid({...r,poly:tmp})){t.value=k==='PX'?x:y;warn('Нельзя пересекать стены.');return}
    r.poly=tmp;plan=true
   }else if(k==='H'){r.h=v;r.rise=Math.min(r.rise,30-v)}
   else if(k==='Ridge')r.ridge=v/100;
   else if(k==='Compare'){r.compare=v;if(!v&&mode==='vibration'){current=null;mode='spl'}}
   else if(k==='Quality')r.quality=v?1:0;
   else if(k==='Power')r.equalPower=v;
   else if(pane==='sources')o[k==='OZ'?'z':k.toLowerCase()]=v;
   else r[({C:'speed',RT:'rt60'})[k]||k.toLowerCase()]=v;
   constraints();form();schedule()
  }
 }
 for(const k of ['Shape','Sources','Floor'])bind(k,()=>{
  pane=k.toLowerCase();el('Form').parentNode.scrollTop=0;
  if(k==='Floor'){room.compare=true;if(mode==='mode'){mode='spl';current=null}}
  form();if(k==='Floor')schedule();else{el('Summary').textContent='';updateView()}
 });
 bind('Iso',()=>{plan=false;updateView()});bind('Plan',()=>{plan=true;updateView()});bind('Reset',()=>viewer.reset());
 for(const [k,v] of [['Spl','spl'],['Vib','vibration'],['Mode','mode']])bind(k,()=>{
  if(mode===v)return;
  mode=v;current=null;warn('');
  if(v==='vibration'){room.compare=true;pane='floor'}else if(v==='mode'&&pane==='floor')pane='shape';
  form();schedule(1)
 });
 el('F').onchange=e=>{if(e.target.reportValidity())choose(+e.target.value)};
 el('Slide').oninput=e=>choose(+e.target.value,false);
 el('Slide').onchange=e=>choose(+e.target.value);
 bind('Objects18',()=>openRoom18({space:room}));bind('Sixty',()=>choose(60));value('Slide',room.f);
 bind('Csv',()=>{
  if(!current?.rows||el('Save').disabled)return;
  const keys=['f','base'],names=['Частота Гц','Без вибраций дБ SPL'];
  if(current.floor){
   const {building,other,mount}=current.floor.info;
   for(const k of ['direct','rubber','spikes','other']){
    const label=Floor14.names[k==='other'?other:building]+' '+Floor14.names[k==='other'?mount:k];
    keys.push(k,'acc'+k[0].toUpperCase()+k.slice(1));names.push(label+' дБ SPL',label+' ускорение дБ от 1 мкм/с²');
   }
  }
  const lines=current.rows.map(row=>keys.map(k=>Number.isFinite(row[k])?fmt(row[k],k==='f'?0:5):'').join(';'));
  download(p.project+' · комната.csv','\ufeff'+[names.join(';'),...lines].join('\r\n'),'text/csv;charset=utf-8');
 });
 bind('Cancel',()=>D.close());
 bind('Save',()=>{
  try{
   if(D.querySelector('input:invalid'))return D.querySelector('input:invalid').reportValidity();
   const space14=validateSpace14(room);
   remember();p={...p,space14};render();D.close();
   if(rect&&$('labEnter14'))$('labEnter14').textContent='Открыть сохранённый контур и пол';
   notify('Контур, расстановка и опоры сохранены в проекте.')
  }catch(e){warn(e.message)}
 });
 D.addEventListener('close',()=>{closed=true;serial++;clearTimeout(timer);worker?.terminate();viewer.dispose();chart.dispose();URL.revokeObjectURL(url);D.remove()},{once:true});
 form();schedule(1)
}
/*@iris:end*/
;// Explanations operate only on rendered results. No different beginner solver.
/* IRIS · The existing exact-frequency model supplies the drive, losses,
 * filters, thermal correction (via working()) and complex branch currents.
 * All output quantities are SI RMS, exp(+jωt), positive outwards. x right,
 * y up from the bottom of the front panel. peakX in mm and peakV in m/s.
 * The cumulative area of the windows equals the expanded mouth, not the
 * minimum section reported by the original port velocity chart.
 */
function airSources16(q,frequencies){
 'use strict';
 if(!q||q.fold||q.horn)throw RangeError('Для движения воздуха выберите закрытый ящик или фазоинвертор. Для рупора и ЧВ нужны другие излучающие поверхности.');
 const fs=Array.from(frequencies||[]);
 if(!fs.length||fs.some(f=>!Number.isFinite(f)||f<10||f>1000))
   throw RangeError('Выберите частоты от 10 до 1000 Гц.');
 const cfg={...q,source13:true,phasorTrace15:true};
 const speed=cfg.speed??343, rho=cfg.tsData?.bulk?cfg.tsData.bulk/(speed*speed):1.204;
 const width=q.w/1000,height=q.h/1000,volts=q.volts??2.83;
 if(!(Number.isFinite(volts)&&volts>0))throw RangeError('Укажите положительное напряжение сигнала.');
 const g=portGeometry(cfg),open=!!q.vent&&!g.gap13?.blocked;
 const notes=[],apertures=[];
 const sd=q.sd/10000,diam=2*Math.sqrt(sd/Math.PI);
 function put(kind,channel,shape,x,y,w,h,area,share){
   if(![x,y,w,h,area,share].every(Number.isFinite)||Math.min(w,h,area,share)<=0)
     throw RangeError('Проверьте размеры и положение излучающих поверхностей.');
   if(x-w/2 < -1e-8 || x+w/2>width+1e-8 || y-h/2 < -1e-8 || y+h/2>height+1e-8)
     throw RangeError('Излучающая поверхность выходит за фасад. Исправьте размеры или положение.');
   if(kind==='port'){
     const dx=Math.abs(q.x/1000-x),dy=Math.abs((q.h-q.y)/1000-y);
     const gap=shape==='rect'?Math.hypot(Math.max(0,dx-w/2),Math.max(0,dy-h/2)):Math.hypot(dx,dy)-w/2;
     if(gap<diam/2-1e-8)throw RangeError('Порт и эффективный диск динамика пересекаются. Сдвиньте их на фасаде.');
   }
   apertures.push({kind,channel,shape,x,y,w,h,area,share});
 }
 put('cone',-1,'disk',q.x/1000,(q.h-q.y)/1000,diam,diam,sd,1);
 if(q.isobaric==='parallel'||q.isobaric==='series')notes.push('У изобарической пары снаружи излучает один эквивалентный диск. Выступание наружной корзины не моделируется.');
 if(q.vent&&!open)notes.push('Внутренний выход перекрыт. IRIS рассчитывает короб как закрытый, работает только диффузор.');
 if(open){
   if(!g.valid||!(g.mouthOuter>0))throw RangeError('Проверьте сечение и рёбра порта.');
   if(!q.slot){
     const delta=Bell29.extra(q);
     put('port',0,'disk',g.px/1000,(q.h-g.py)/1000,(g.sw+delta)/1000,(g.sh+delta)/1000,g.mouthOuter/1e6,1);
     if(delta>0)notes.push('Показана скорость на расширенном наружном устье. В горле она выше.')
   }
   else {
     // Reuse every exact Rayleigh window. The auxiliary flare strips and
     // gaps beyond a partial rib carry the uniform speed of their branch.
     const windows=g.windows.length?g.windows:[{x:g.px,y:g.py,w:g.sw,h:g.sh}];
     const pieces=windows.map(({channel=0,x,y,w,h})=>({channel,x,y,w,h}));
     // Fuse only contiguous complete edges in the same acoustic branch.
     const eq=(x,y)=>Math.abs(x-y)<1e-8;
     for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++){
       const a=pieces[i],b=pieces[j];
       if(a.channel!==b.channel)continue;
       if(eq(a.x,b.x)&&eq(a.w,b.w)&&eq(Math.abs(a.y-b.y),(a.h+b.h)/2)){
         a.y=(a.y*a.h+b.y*b.h)/(a.h+b.h);a.h+=b.h;
       }else if(eq(a.y,b.y)&&eq(a.h,b.h)&&eq(Math.abs(a.x-b.x),(a.w+b.w)/2)){
         a.x=(a.x*a.w+b.x*b.w)/(a.w+b.w);a.w+=b.w;
       }else continue;
       pieces.splice(j,1);j=i;
     }
     const areas=g.areas.map((a,i)=>a+g.bevelOuter*g.outerSpans[i]);
     for(const {channel,x,y,w,h} of pieces)
       put('port',channel,'rect',x/1000,(q.h-y)/1000,w/1000,h/1000,w*h/1e6,w*h/areas[channel]);
     areas.forEach((area,channel)=>{
       const fraction=apertures.reduce((s,a)=>a.channel===channel?s+a.share:s,0);
       if(!(area>0)||Math.abs(fraction-1)>1e-7)throw RangeError('Сечение выхода не согласуется с площадью канала. Проверьте рёбра и скругления.');
     });
     if(g.bevelOuter>0)notes.push('Скорость на фасаде рассчитана по расширенному выходу. В узком сечении порта она может быть выше.');
   }
   notes.push('Утечки Ql учтены в нагрузке. Условную утечку из расчёта давления не добавляем к движению диффузора.');
 }
 let fb=null,limit=null;
 const rows=fs.map(f=>{
   const r=simulate({...cfg,sourceHz13:f});
   const t=r.rows[0],source=t.source13,outs=source?.outputs15;
   fb=r.fb;limit=r.limitHz;
   if(t.f!==f||!source?.v||outs?.length!==(open?1+g.areas.length:1))
     throw RangeError('Не удалось выделить комплексные расходы воздуха на выбранной частоте.');
   // Use actual diaphragm velocity, not outputs15[0].flow (includes leakage).
   const flows=apertures.map(a=>{
     const x=a.kind==='cone'?source.v:outs[a.channel+1].flow;
     const k=a.kind==='cone'?sd:a.share;
     return [k*x[0],k*x[1]];
   });
   if(![t.exc,t.air,...flows.flat()].every(Number.isFinite))throw RangeError('Проверьте исходные данные короба и динамика.');
   return {f,flows,peakX:t.exc,peakV:t.air};
 });
 return {speed,rho,volts,fb,limit,width,height,notes,apertures,rows};
}


/*
 * IRIS · Rayleigh integral for uniform normal velocity over coplanar disks
 * and rectangles in a rigid infinite baffle. Coordinates in m, outward +z,
 * flows in m³/s, velocities in m/s, RMS phasors with exp(+iωt).
 * See Mast & Yu, JASA 118, 3457 (2005), eq. (1), doi:10.1121/1.2108997
 * (conjugate time convention). No viscous flow, edge shedding or DC jet.
 * Keep dependencies inside this function for serialisation to a Worker.
 */
function airField16(model, points) {
  'use strict';
  const {speed, apertures, rows} = model;
  const tau = 2*Math.PI;
  const pos = n => Number.isFinite(n) && n > 0;
  if (!pos(speed) || !Array.isArray(points) || !Array.isArray(apertures) || !Array.isArray(rows))
    throw new RangeError('Проверьте скорость звука, геометрию и частоты.');
  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !pos(p.z))
      throw new RangeError('Точки поля должны быть перед фасадом, z > 0.');
  }
  let kmax = 0;
  const ks = rows.map(({f,flows})=>{
    if (!pos(f) || flows.length !== apertures.length ||
        flows.some(q=>!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1])))
      throw new RangeError('Укажите частоту и комплексный расход для каждого источника.');
    const k = tau*f/speed;
    kmax = Math.max(kmax,k);
    return k;
  });
  const result = rows.map(()=>({
    cone: new Float64Array(6*points.length), port: new Float64Array(6*points.length)
  }));
  if (!rows.length || !points.length) return result;

  // If G=exp(−ikr)/r and d is the in-plane vector from the observation
  // point's projection to a boundary point, the normalised kernel is
  // −grad G. Green's theorem turns the two planar integrals into ∮ n G dl.
  // For the axial one, the radial primitive in the source plane gives
  // ∮ (d·n) [exp(−ikz) − z G] / |d|² dl, finite even above the rim.
  // rho cancels by Euler's equation. Scale all three by Q/(2π area).
  const gx = [-0.9602898564975363,-0.7966664774136267,-0.525532409916329,
              -0.1834346424956498,0.1834346424956498,0.525532409916329,
               0.7966664774136267,0.9602898564975363];
  const gw = [0.1012285362903763,0.2223810344533745,0.3137066458778873,
              0.362683783378362,0.362683783378362,0.3137066458778873,
              0.2223810344533745,0.1012285362903763];
  // Cache geometry and quadrature for all frequencies at this point.
  const dist=[], wx=[], wy=[], wz=[], delta=[];
  let n=0, z=0;
  function node(s2, nx, ny, dn, weight) {
    const r = Math.sqrt(s2+z*z);
    dist[n] = r;
    wx[n] = nx*weight/r;
    wy[n] = ny*weight/r;
    // The usual difference loses precision near the rim. Use the smooth
    // divided difference there, keeping r−z accurate using s²/(r+z).
    const near = s2 < z*z*1e-5;
    delta[n] = near ? s2/(r+z) : -1;
    wz[n++] = dn*weight/(near ? r*(r+z) : s2);
  }
  // 8-point Gauss-Legendre on panels split close to the observation
  // point, or where the phase across the panel can exceed two radians.
  function edge(lo, hi, fixed, nx, ny) {
    const len=hi-lo, mid=(lo+hi)*0.5;
    const minT=Math.max(0,lo,-hi);
    if (len*len > 2.25*(fixed*fixed+minT*minT+z*z) || kmax*len>2) {
      edge(lo,mid,fixed,nx,ny);
      edge(mid,hi,fixed,nx,ny);
      return;
    }
    for (let j=0;j<8;j++) {
      const t=mid+gx[j]*len*0.5;
      node(fixed*fixed+t*t,nx,ny,fixed,gw[j]*len*0.5);
    }
  }
  let radius=0, axis=0, dirX=0, dirY=0;
  function arc(lo,hi) {
    // By axial symmetry, pair +/- angle about the radial observation line.
    const len=radius*(hi-lo), mid=(lo+hi)*0.5;
    const minS2=(radius-axis)**2+4*radius*axis*Math.sin(lo*0.5)**2;
    if (len*len > 2.25*(minS2+z*z) || kmax*len>2 || hi-lo>Math.PI*0.5+1e-14) {
      arc(lo,mid);
      arc(mid,hi);
      return;
    }
    for (let j=0;j<8;j++) {
      const t = mid+gx[j]*(hi-lo)*0.5;
      const ct = Math.cos(t);
      const s2 = (radius-axis)**2 + 4*radius*axis*Math.sin(t*0.5)**2;
      node(s2,dirX*ct,dirY*ct,radius-axis*ct,gw[j]*len);
    }
  }
  function integrate(a,kind,m,scale) {
    for (let b=0;b<rows.length;b++) {
      const q=rows[b].flows[a], qr=q[0]*scale, qi=q[1]*scale;
      if (!qr && !qi) continue;
      const k=ks[b], zr=Math.cos(k*z), zi=-Math.sin(k*z);
      let xr=0,xi=0,yr=0,yi=0,ar=0,ai=0;
      for (let j=0;j<n;j++) {
        const r=dist[j], d=delta[j], c=Math.cos(k*r), s=-Math.sin(k*r);
        xr+=c*wx[j]; xi+=s*wx[j];
        yr+=c*wy[j]; yi+=s*wy[j];
        if (d<0) {
          ar+=wz[j]*(zr-z*c/r);
          ai+=wz[j]*(zi-z*s/r);
        } else {
          // (1−exp(−ikd))/d, with the removable singularity at d=0.
          const dr=d ? 2*Math.sin(k*d*0.5)**2/d : 0;
          const di=d ? Math.sin(k*d)/d : k;
          ar+=wz[j]*(zr+z*(zr*dr-zi*di));
          ai+=wz[j]*(zi+z*(zr*di+zi*dr));
        }
      }
      const out=result[b][kind], i=6*m;
      out[i  ]+=qr*xr-qi*xi; out[i+1]+=qr*xi+qi*xr;
      out[i+2]+=qr*yr-qi*yi; out[i+3]+=qr*yi+qi*yr;
      out[i+4]+=qr*ar-qi*ai; out[i+5]+=qr*ai+qi*ar;
    }
  }
  for (let a=0;a<apertures.length;a++) {
    const ap=apertures[a];
    const disk=ap.shape==='disk';
    if ((ap.kind!=='cone' && ap.kind!=='port') || !pos(ap.area) ||
        !Number.isFinite(ap.x) || !Number.isFinite(ap.y) ||
        (!disk && (ap.shape!=='rect' || !pos(ap.w) || !pos(ap.h))))
      throw new RangeError('Проверьте форму, площадь и центр излучателя.');
    const area=disk ? ap.area : ap.w*ap.h;
    if (Math.abs(ap.area-area)>1e-5*area)
      throw new RangeError('Ширина и высота должны соответствовать открытому сечению порта.');
    if (rows.every(row=>!row.flows[a][0] && !row.flows[a][1])) continue;
    const scale=1/(tau*area);
    radius=Math.sqrt(area/Math.PI);
    for (let m=0;m<points.length;m++) {
      const p=points[m], x=p.x-ap.x, y=p.y-ap.y;
      z=p.z;
      n=0;
      if (disk) {
        axis=Math.hypot(x,y);
        dirX=axis ? x/axis : 0;
        dirY=axis ? y/axis : 0;
        arc(0,Math.PI);
      } else {
        const u=ap.w*0.5, v=ap.h*0.5;
        edge(-v-y,v-y,u-x,1,0);
        edge(-v-y,v-y,u+x,-1,0);
        edge(-u-x,u-x,v-y,0,1);
        edge(-u-x,u-x,v+y,0,-1);
      }
      integrate(a,ap.kind,m,scale);
    }
  }
  return result;
}

// IRIS 16 • separate electrical drive, source flows and exterior velocity.
// All quantities are linear RMS phasors. Display values are in SI except mm.
