}
$('checkModel').onclick=compareSources;

;// Port air and material are a partition of the same excluded envelope.
// Only the part behind the baffle belongs in the cabinet volume budget.
function tidyPortFeatures(q){
 if(!q.vent||!q.slot)return q;
 if(!q.bend||!q.rib||q.ribDir==='h')q.ribUp=false;
 const b=portGeometry(q);
 q.bevelInner=b.bevelInner;q.bevelOuter=b.bevelOuter;
 return q
}
function volumeButton(){
 return '<button type="button" class="outline full" id="portVolume" title="Из чего складывается вытеснение порта"><span>Порт занимает</span><strong id="portSum"></strong><span>›</span></button>'
}
function edgeChoice(q,side,pre=''){
 const key='edge'+side,outer=side==='Outer';
 return seatSelector(pre+key,outer?'Снаружи':'Внутри',{radius:'radius',chamfer:'chamfer'}[q[key]]||'chamfer',{radius:'Радиус R',chamfer:'Фаска 45°'})
}
function edgeName(q,side){
 const v=q['bevel'+side];
 return !v?'без обработки':(q['edge'+side]==='radius'?'R':'45° × ')+fmt(v)+' мм'
}
function bevelControls(){
 const slider=(side,title)=>{
  const k='bevel'+side;
  return '<div class="flareSlider">'+edgeChoice(p,side)+field(k).replace('>'+fields[k][0]+'<','><span class="sr8">'+title+'</span><')+'<input type="range" min="0" max="'+(p.t-1)+'" step="0.1" value="'+p[k]+'" id="drag_'+k+'" aria-label="'+title+'"></div>'
 };
 return '<details id="portFlares"'+(p.bevelOuter||p.bevelInner?' open':'')+'><summary>Раструбы и скосы <span id="bevelBadge"></span></summary>'+
 '<div class="flareProfile" id="flareProfile"></div>'+
 '<div class="grid">'+slider('Outer','Размер у входа')+slider('Inner','Размер внутри короба')+'</div>'+
 '<nav class="seg" id="bevelPresets"><button type="button" id="flatEdges">Обнулить</button><button type="button" id="bothEdges">Оба по 8 мм</button></nav>'+
 '<button type="button" class="outline full" id="editEdges">Изменить в 3D</button>'+
 '<div id="bevelNote"></div></details>'
}
function upChoice(){
 if(!isElbow(p)||!p.rib)return '';
 if(p.ribDir==='h')return '<p>Горизонтальные рёбра идут до поворота. Для прохода до выхода выберите «Вертикально».</p>';
 const set=(id,txt,on)=>'<button type="button" id="'+id+'" class="'+(on?'active':'')+'" aria-pressed="'+on+'">'+txt+'</button>';
 return '<div class="ribPath"><b>Куда идёт ребро</b><nav class="seg" aria-label="Продолжение ребра">'+set('ribLow','До поворота',!p.ribUp)+set('ribUp','До выхода',!!p.ribUp)+'</nav><div id="ribSummary"></div><button type="button" id="compareUp" class="outline full">Сравнить оба варианта</button></div>'
}
function bindPortTools(){
 if($('portVolume'))$('portVolume').onclick=()=>{
  modal('Куда уходит объём',volumeReport(p,port(),result));$('dialog').scrollTop=0
 };
 syncPortTools();if(!p.slot)return;
 const details=$('portFlares');
 details.ontoggle=()=>{if(details.isConnected&&sheet==='model'&&p.vent&&p.slot)display()};
 $('editEdges').onclick=()=>{
   sheet='model';details.open=true;view.resize=false;view.draw=false;view.exploded=false;view.wire=false;
   scene.xray(false);scene.reset();xray=true;scene.xray(true);display();
   $('top').scrollIntoView({block:'start',behavior:'smooth'})
 };
 for(const key of ['edgeOuter','edgeInner']){
  $(key).onchange=e=>{if(p[key]===e.target.value)return;remember();p={...p,[key]:e.target.value};schedule()}
 }
 if($('ribUp')){
  const choose=up=>{if(!!p.ribUp!==up)replace({...p,ribUp:up});if(!xray||sheet!=='model')showElbow()};
  $('ribLow').onclick=()=>choose(false);$('ribUp').onclick=()=>choose(true);
  $('compareUp').onclick=()=>{modal('Ребро в Г-порте',compareRiser()+riserPanel());$('dialog').scrollTop=0}
 }
 for(const k of ['bevelOuter','bevelInner']){
  const el=$('drag_'+k);
  el.onpointerdown=el.onfocus=()=>el.dataset.fresh='1';
  el.oninput=()=>{
   if(el.dataset.fresh){remember();delete el.dataset.fresh}
   p=tidyPortFeatures({...p,[k]:el.valueAsNumber});schedule()
  };
  el.onchange=()=>{el.dataset.fresh='1'}
 }
 const preset=n=>{
   if(n)n=Math.min(n,port().bevelMaxOuter,port().bevelMaxInner);
   const q=tidyPortFeatures({...p,bevelInner:n,bevelOuter:n});
   if(q.bevelOuter===p.bevelOuter&&q.bevelInner===p.bevelInner)return;
   replace(q);$('portFlares').open=true;syncPortTools();
 };
 $('flatEdges').onclick=()=>preset(0);
 $('bothEdges').onclick=()=>preset(8)
}
function syncPortTools(){
 if(!$('portSum')||!p.vent)return;
 const b=port();
 $('portSum').textContent=fmt(b.dispMm3/1e6,3)+' л';
 if(!p.slot||!$('bevelBadge'))return;
 const a=b.bevelOuter,z=b.bevelInner,min=Math.min(8,b.bevelMaxOuter,b.bevelMaxInner);
 $('bevelBadge').textContent=a||z?[a,z].map((n,i)=>n?((i?p.edgeInner:p.edgeOuter)==='radius'?'R':'')+fmt(n,n%1?1:0):'0').join(' / '):'нет';
 for(const [k,max] of [['bevelOuter',b.bevelMaxOuter],['bevelInner',b.bevelMaxInner]]){
  const n=$('v_'+k),bar=$('drag_'+k);
  n.max=max;bar.max=max;bar.value=b[k];
  if(document.activeElement!==n)n.value=round(b[k])
 }
 $('bothEdges').textContent='Оба по '+fmt(min,min%1?1:0)+' мм';
 $('bothEdges').disabled=min<=0;
 const r=15*a/p.t,s=15*z/p.t;
 const edge=bottom=>{
  const end=(p.side22?bottom===(p.side22==='right'):bottom&&p.floor)?0:s;
  const left=r?(p.edgeOuter==='radius'?'a'+r+' '+r+' 0 0 0 '+r+' '+r:'l'+r+' '+r):'';
  const right=end?(p.edgeInner==='radius'?'a'+end+' '+end+' 0 0 0 '+end+' '+(-end):'l'+end+' '+(-end)):'';
  const path='M12 '+(21-r)+left+'H'+(236-end)+right;
  return '<g '+(bottom?'transform="translate(0 60) scale(1 -1)"':'')+'><path fill="#edc58e" stroke="#996436" d="'+path+'V4H12Z"/><path fill="none" stroke="#db571e" stroke-width="2.4" d="M12 '+(21-r)+left+'M'+(236-end)+' 21'+right+'"/></g>'
 };
 $('flareProfile').innerHTML='<svg viewBox="0 0 248 60" aria-label="Условный профиль вдоль щели" role="img"><rect x="12" y="6" width="224" height="48" fill="#d9f4f4"/>'+edge(false)+edge(true)+'<path stroke="#137483" stroke-dasharray="4 4" d="M17 30H231"/></svg>';
 const where=p.side22?'Снаружи слева и справа. Внутри только край перегородки.':p.floor?'Снаружи обработайте обе длинные кромки. Внутри обработайте край '+(p.bend?'второй доски.':'полки.'):p.sw>=p.sh?'Две кромки сверху и снизу.':'Две кромки слева и справа.';
 const apart=b.lipSegmentsOuter.length>1;
 $('bevelNote').innerHTML=where+(apart?' Напротив рёбер оставлена ровная полоса.':'')+'<div class="portFlow"><span>'+Dock26.names[p.portWall26||'front']+'<b>'+fmt(b.mouthOuter/100,2)+'</b></span><span>Горло<b>'+fmt(b.a/100,2)+'</b></span><span>Внутри<b>'+fmt(b.mouthInner/100,2)+'</b></span></div>Сечения в см². Ноль оставляет прямой край. Минимальный остаток материала 1 мм.';
 if($('ribSummary'))$('ribSummary').textContent='Сечение после поворота '+fmt(b.turnArea/100,2)+' см². '+(b.ribUp?(b.ribH===b.sh?'Есть опора на стенку у поворота.':'Ребро не доходит до стенки у поворота.'):'За поворотом канал свободен.')
}
function volumeReport(q,b,r){
 const v=n=>fmt(n,3)+' л',vol=n=>v(n/1e6);
 const rows=[[multi20(q)?'Воздух в трубах':'Воздух в канале за панелью',vol(b.airMm3)],[q.side22?'Перегородка порта':q.slot?'Доски порта':multi20(q)?'Стенки труб':'Стенка трубы',vol(b.boardsMm3)]];
 if((q.rib||b.fin18)&&q.slot)rows.push(['Рёбра внутри порта',vol(b.ribsMm3)]);
 rows.push(['<b>Весь порт</b>','<b>'+vol(b.dispMm3)+'</b>']);
 const braces=q.brace+ribLitres(q);
 const gross=shape29.calc(q)?.L??(q.w-2*q.t)*(q.h-2*q.t)*(q.d-2*q.t)/1e6;
 const net=gross-driverLitres21(q)-braces-b.dispMm3/1e6;
 const calc=[['Внутри короба',v(gross)],['Динамики с учётом монтажа',v(-driverLitres21(q))],['Распорки и рёбра стенок',v(-braces||0)],['Порт целиком',vol(-b.dispMm3||0)],['<b>Чистый объём Vb</b>','<b>'+v(r?.net??net)+'</b>']];
 if(r?.foamCalc20)calc.splice(calc.length-1,0,['Каркас оклейки',v(-r.foamCalc20.solid)]);
 if(r&&Math.abs(r.netEq-r.net)>.0005)calc.push(['С учётом наполнителя',v(r.netEq)]);
 return '<div class="portBudget">'+table(['Расчёт короба','Объём'],calc)+'<h3>Что входит в объём порта</h3>'+table(['Внутри корпуса','Объём'],rows)+
 '<p>Толщина панели уже вычтена при расчёте внутренних размеров.'+(q.side22?' Верх, дно и боковина общие с коробом. В вычет вошли только объём канала и одна перегородка.':q.bend?' Стенки корпуса образуют часть канала. Их объём повторно не вычитается.':q.floor?' Дно и боковины используются совместно с коробом.':'')+'</p>'+
 (q.slot?'<p>Ребро вытесняет воздух внутри самого канала. При неизменных наружных размерах порта суммарный вычет остаётся прежним. В поле «Распорки» указывайте только дополнительные детали, которых нет в модели.</p>':'')+
 ((!b.fitBend||b.topGap< -1e-8||!r)?'<p class="warn">Проверьте геометрию перед раскроем. Здесь приведены размеры всего заданного канала.</p>':'')+'</div>'
}
function compareRiser(){
 if(!isElbow(p)||!p.rib||p.ribDir==='h')return '';
 const cases=[false,true].map(ribUp=>{
   const q={...p,ribUp};let r;try{r=simulate(working(q))}catch{}
   return {b:port(q),r}
 });
 const pair=(label,fn)=>[label,...cases.map(fn)];
 const closed=cases.every(x=>x.r?.gap13?.blocked);
 return '<h3>Продолжать ли ребро после поворота</h3>'+table(['Вариант','До поворота','До выхода'],[
  pair('После поворота, см²',x=>fmt(x.b.turnArea/100,2)),
  pair('Весь порт, л',x=>fmt(x.b.dispMm3/1e6,3)),
  pair('Рёбра за входной панелью, л',x=>fmt(x.b.ribsMm3/1e6,3)),
  closed?pair('ЗЯ · Fc, Гц',x=>fmt(x.r.fc,2)):pair('Настройка Fb, Гц',x=>fmt(x.r?.fb,2)),
  pair('Пиковая скорость, м/с',x=>fmt(x.r?Math.max(...x.r.rows.map(a=>a.air)):null,2))
 ])+'<p>Ребро до поворота усиливает полку. Продление поддерживает вторую доску и сужает проход после поворота. При опоре на стенку ребро работает как распорка. '+(closed?'Чтобы сравнить настройку и скорость, откройте выход порта.':'Сравните прогиб, настройку и скорость при своей мощности.')+'</p>'
}
function riserPanel(){
 if(!isElbow(p))return '';
 const s=riserRigidity({...p,flexSupports:true});if(!s)return '';
 const m=Math.max(s.bare.peak,s.braced.peak);
 return '<h3>Доска после поворота · перепад 100 Па</h3>'+
 (!s.available?'<p>Пиковый прогиб без рёбер '+fmt(s.bare.peak,3)+' мкм. Для сравнения добавьте вертикальное ребро на первом участке.</p>':
 '<div class="heat"><div>До поворота'+heatmap(s.bare.map,m)+'</div><div>До выхода'+heatmap(s.braced.map,m)+'</div></div>'+
 table(['Прогиб доски','До поворота','До выхода'],[['Пик, мкм',fmt(s.bare.peak,3),fmt(s.braced.peak,3)],['Средний, мкм',fmt(s.bare.avg,3),fmt(s.braced.avg,3)],['Жёсткость','× 1','× '+fmt(s.ratio,2)]])+
 '<p>Выбрано «'+(s.enabled?'До выхода':'До поворота')+'». Красный соответствует '+fmt(m,3)+' мкм на обеих картах. Внизу карты показан стык с полкой.</p>')+
 '<p>Статическая оценка при жёстком стыке с полкой, двух боковых опорах и свободном крае у выхода. Для распорки учтена податливость стенки у поворота. Влияние обработки краёв, податливость клея и совместная вибрация досок не учтены. При короткой доске погрешность выше.</p>'
}
function portCutNotes(q,b){
 if(isElbow(q))return elbowCutNotes29(q,b);
 let html='';
 if(b.ribUp)html+='<p>Состыкуйте две полосы каждого ребра в торец. Нижняя полоса идёт от фасада до поворота, следующая поднимается от её нижней кромки до верха вертикальной доски. Совместите их по одной оси X. '+(b.ribH===b.sh?'Полосы опираются на дно и заднюю стенку.':'Просвет у дна и задней стенки '+fmt(b.sh-b.ribH)+' мм.')+'</p>';
 if(b.bevelInner||b.bevelOuter){
  const pair=q.floor||!q.side22&&b.sw>=b.sh?'верхнюю и нижнюю кромки':'левую и правую кромки';
  const parts=b.lipSegmentsOuter;
  const breaks=parts.slice(1).map((seg,i)=>fmt(parts[i].to)+'–'+fmt(seg.from)).join(', ');
  html+='<h3>Обработка щели</h3><p>Разметьте узкое сечение. '+
   (b.bevelOuter?'На фасаде обработайте '+pair+' · '+edgeName(q,'Outer')+'. ':'')+
   (b.bevelInner?'Внутри обработайте '+(q.side22?'край перегородки со стороны щели':q.floor?(b.bend?'верхний край вертикальной доски со стороны канала':'край полки со стороны канала'):pair)+' · '+edgeName(q,'Inner')+'. ':'')+
   (breaks?'Оставьте ровные полосы под рёбрами '+(q.floor||!q.side22&&b.sw>=b.sh?'по X от левой грани':'по Y от верхней грани')+' в интервалах '+breaks+' мм'+(b.bend&&!b.ribUp?' только на фасаде':' на обрабатываемых торцах')+'. Рёбра заподлицо.':'')+'</p>';
 }
 return html
}
function bevelReport(q,b,r){
 if(Bell29.any(q)&&!multi20(q)){
   const plain=simulate({...working(q),flare29:null});
   return table(['Труба','Без раструбов','В проекте'],[
    ['Наружное устье, см²',fmt(b.a/100,2),fmt(b.mouthOuter/100,2)],
    ['Горло, см²',fmt(b.a/100,2),fmt(b.a/100,2)],
    ['Внутреннее устье, см²',fmt(b.a/100,2),fmt(b.mouthInner/100,2)],
    ['Объём Vb, л',fmt(plain.net,3),fmt(r.net,3)],
    ['Эффективная длина, мм',fmt(plain.leff,2),fmt(r.leff,2)],
    ['Настройка Fb, Гц',fmt(plain.fb,2),fmt(r.fb,2)]
   ])+'<p>Корпус, горло и L одинаковы. Втулки внутри корпуса меняют вытеснение. Поправка торца приближённая. Шум и компрессию нужно измерить.</p>'
 }
 if(!q.slot||!(b.bevelOuter||b.bevelInner))return '';
 if(r.gap13?.blocked)return portCutNotes(q,b)+'<p>Внутренний выход перекрыт. Обработка кромок сама по себе не откроет проход.</p>';
 const plain=simulate({...working(q),bevelOuter:0,bevelInner:0});
 return portCutNotes(q,b)+table(['Профиль щели','Прямой край','С обработкой'],[
 ['Снаружи, см²',fmt(b.a/100,2),fmt(b.mouthOuter/100,2)],['Горло, см²',fmt(b.a/100,2),fmt(b.a/100,2)],
 ['Внутри, см²',fmt(b.turnArea/100,2),fmt(b.mouthInner/100,2)],['Эффективная длина, мм',fmt(plain.leff,2),fmt(r.leff,2)],
 ['Настройка Fb, Гц',fmt(plain.fb,2),fmt(r.fb,2)]
 ])+'<p>Для расширяющегося участка учитывается изменение сечения вдоль оси через интеграл ∫dx/S(x). Поправка торцов приближённая. Для каждого конца взята половина исходной поправки с пересчётом по площади раскрытия. Для радиуса профиль задан четвертью окружности. Обработка кромок влияет на настройку даже при неизменном объёме. Потери в углу и <a href="https://aes.org/publications/elibrary-page/?id=20683" target="_blank" rel="noopener">шум потока</a> требуют проверки замером.</p>'
}

;// Re and force-factor changes enter separately. All conditions are per driver.
// The original measured T/S data remain untouched, including on JSON export.
function motorDefaults(t=20){
 return {magMaterial:'unknown',blMode:'baseline',magTemp:t,magLimit:0,blCoefficient:0,blBefore:0,blAfter:0}
}
function checkMotor(q){
 return ['unknown','neo','ferrite','other'].includes(q.magMaterial)&&
   ['baseline','estimate','coefficient','measured'].includes(q.blMode)
}
function motorPoint(q){return SealedProject.motorPoint(q)}
function motorQes(q,ratio){
 const g=motorPoint(q).gain;
 return q.qes*ratio/(g*g)
}
function motorWarnings(q,add){
 const z=motorPoint(q);
 if(z.reason)add('Магнит. '+z.reason+' Использован исходный BL.','warn');
 if(z.notice)add('Магнит. '+z.notice,'warn');
 if(z.over)add('Магнит. Температура '+fmt(q.magTemp)+' °C превышает указанный предел '+fmt(q.magLimit)+' °C. Проверьте паспорт и охлаждение. Необратимые потери не рассчитаны.','bad')
}
function motorControls(q,pre=''){
 const val=k=>field(k,q[k],pre||'v_');
 const grid2=(a,b)=>'<div class="grid">'+val(a)+val(b)+'</div>';
 const names={unknown:'Не указан',neo:'Неодим · NdFeB',ferrite:'Феррит',other:'Другой'};
 const modes={baseline:'Исходные T/S',estimate:'Оценить по материалу',coefficient:'Свой коэффициент BL',measured:'Два замера BL'};
 const modesEl=seatSelector(pre+'blMode','Поправка к BL',q.blMode,modes);
 return '<div class="motor8">'+seatSelector(pre+'magMaterial','Магнит',q.magMaterial,names)+modesEl+
  (q.blMode==='baseline'?'<p>Измеренные параметры уже учитывают магнитную систему. Выбор материала сам по себе сохраняет исходную АЧХ.</p>':
  '<div class="motorRef">При замере T/S <b id="'+pre+'magRef">'+fmt(q.measureTemp)+' °C</b></div>'+
  grid2('magTemp','magLimit')+'<p>Задайте температуру самого магнита отдельно от катушки. Предел берите из документации на динамик. Ноль отключает проверку предела.</p>'+
  (q.blMode==='estimate'?'<p>Оценка при BL ∝ Br, 20–100 °C. '+(q.magMaterial==='neo'?'Пример N35SH, −0,12 %/°C.':q.magMaterial==='ferrite'?'Пример Y30, −0,20 %/°C.':'Выберите материал.')+' Это допущение для сравнения.</p>':
   q.blMode==='measured'?grid2('blBefore','blAfter')+'<p>Одна головка, одинаковое положение диффузора. Применяется отношение рабочего BL к исходному, без поправки по материалу.</p>':
   val('blCoefficient')+'<p>Введите знаковый коэффициент изменения BL конкретного мотора относительно температуры замера.</p>'))+
 '<div class="motorReadout" id="'+pre+'motorLive"></div>'+
 (pre?'':'<button type="button" class="outline full" id="motorOverlay">Сравнить SPL без поправки BL</button><button type="button" class="full" id="motorStudy">Физика и исследования</button>')+'</div>'
}
function motorReadout(q,e,pre=''){
 const box=$(pre+'motorLive');if(!box)return;
 if($(pre+'magRef'))$(pre+'magRef').textContent=fmt(q.measureTemp)+' °C';
 const z=motorPoint(q);
 const delta=(z.gain-1)*100,qt=1/(1/e.qes+1/e.qms);
 box.innerHTML='<div>BL, Тл·м <b>'+fmt(z.baseBl,2)+' → '+fmt(z.bl,2)+'</b></div>'+
 '<div>Изменение BL <b>'+(delta>0?'+':'')+fmt(delta,2)+' %</b></div>'+
 '<div>Qes / Qts <b>'+fmt(e.qes,3)+' / '+fmt(qt,3)+'</b></div>'+
 (z.reason?'<p class="warn">'+z.reason+' Принят исходный BL.</p>':'')+(z.notice?'<p class="warn">'+z.notice+'</p>':'')+
 (z.over?'<p class="bad">Выше заданного предела магнита. Проверьте паспорт.</p>':'');
 if(!pre&&$('motorOverlay'))$('motorOverlay').disabled=z.gain===1
}
function bindMotor(){
 if(!$('magMaterial'))return;
 motorReadout(p,working({...p,isobaric:'single'},cooling));
 $('magMaterial').onchange=e=>replace({...p,magMaterial:e.target.value});
 $('blMode').onchange=e=>replace({...p,blMode:e.target.value,...(p.blMode==='baseline'?{magTemp:p.measureTemp}:{})});
 $('motorOverlay').onclick=()=>{
  if(!result)return notify('Сначала проверьте размеры и параметры.');
  ref={thermal:true,magOnly:true};updateColdCurve();updateThermalDelta();
  $('compare').textContent='Снять сравнение';$('compare').classList.add('on');$('keyOld').hidden=false;
  setCurve('spl');notify('Синяя линия показывает тот же режим катушки при исходном BL.')
 };
 $('motorStudy').onclick=()=>modal('Магнитная система и BL',
 '<h3>Как ввести параметры</h3><p>Для головки с известными параметрами Тиля — Смолла оставьте «Исходные T/S». При смене динамика загрузите его собственные данные. Для оценки нагрева выберите материал и режим поправки. Температуру магнита задайте по измерению или как условие расчёта.</p>'+
 '<h3>Что меняется</h3><p>Для неподвижной катушки в центре зазора силовой фактор определяется полем и длиной провода. Из материала магнита нельзя узнать индукцию в зазоре. Для известного изменения BL при неизменных Fs и Mms используем Qes′ = Qes × (Re′/Re) × (BL/BL′)². Затем меняется Qts, пересчитываются АЧХ, SPL, импеданс и ход. Объём и частота настройки порта зависят от геометрии и воздуха.</p>'+
 '<p>По двум измерениям берём отношение BL. Режим «Оценить по материалу» приближённо заменяет изменение BL относительным изменением остаточной индукции Br. Примеры марок не указывают состав вашего динамика. Насыщение стали, BL(x), токи Фуко, динамический нагрев и необратимое размагничивание здесь не моделируются.</p>'+
 '<h3>Источники</h3><p><a target="_blank" rel="noopener" href="https://aes.org/publications/elibrary-page/?id=21053">Jacques и др. · температурная стабильность NdFeB</a></p><p><a target="_blank" rel="noopener" href="https://aes.org/publications/elibrary-page/23456.pdf#page=6">Devantier и Bezzola · таблица 2, коэффициенты Br</a></p><p><a target="_blank" rel="noopener" href="https://docs.klippel.de/db-lab/latest/transducer-parameter-identification/lsi/lsi.html">KLIPPEL · BL и электрическая добротность</a></p><p><a target="_blank" rel="noopener" href="https://aes.org/publications/elibrary-page/?id=12535">Klippel · теплопередача в динамике</a></p>')
}
function focusMotor(){
 openDriver9('materials');
 const field=$('magMaterial');if(!field)return;
 field.scrollIntoView({block:'center'});field.focus({preventScroll:true})
}

;// Visibility is a view preference for this project only. Never remove checks or
// mute a different warning at the same component. Changes to severity or text
// are a fresh warning. When the issue clears, forget the dismissal immediately.
const hiddenMarkers15=new Set();
function markerKey15(issue){return JSON.stringify([issue.level,issue.rib??null,!!issue.song13,issue.s])}
function pruneMarkers15(){
 if(!hiddenMarkers15.size)return;
 const active=new Set(issues.map(markerKey15));
 for(const key of hiddenMarkers15)if(!active.has(key))hiddenMarkers15.delete(key)
}
function setMarker15(issue,show){
 if(!issue)hiddenMarkers15.clear();
 else if(show)hiddenMarkers15.delete(markerKey15(issue));
 else hiddenMarkers15.add(markerKey15(issue));
 // Reproject without touching project history or resetting the camera.
 display();
 if(page==='report')details()
}
function markerControls15(){
 if(!hiddenMarkers15.size)return;
 const lines=all('#detail [data-fix]');
 for(const fix of lines){
  const issue=issues[+fix.dataset.fix];
  if(!issue||!hiddenMarkers15.has(markerKey15(issue)))continue;
  const b=document.createElement('button');
  b.className='showMarker15';b.type='button';b.textContent='Вернуть метку в 3D';
  b.setAttribute('aria-label','Вернуть метку в 3D. '+issue.s);
  b.onclick=()=>setMarker15(issue,true);
  fix.parentElement.firstElementChild.appendChild(b);
 }
 const host=document.createElement('div');host.className='markerSummary15';
 host.innerHTML='<span>Скрыто в 3D · '+hiddenMarkers15.size+'<small>Все проверки продолжают действовать.</small></span><button type="button" id="restoreMarks15" class="outline">Вернуть все метки</button>';
 host.lastElementChild.onclick=()=>setMarker15(null,true);
 $('detail').prepend(host)
}
// Project on every camera frame. The overlay has no hit surface except
// the small labels, so the drag handles on the actual model stay usable.
function sceneProjection(data){PanelDesign29.project(data);if($('model3d').risProject)$('model3d').risProject(data)}
// A bore label belongs to the projected mouth, not to the pointer.
// Test all four padded corners in the projected ellipse's own basis.
function boreLabel16(el,data,handles,grips,paths){
 const d=data.diameter16;
 el.hidden=!d;
 if(!d)return null;
 const {o:[x,y],a,b,key,tube}=d,{width:W,height:H}=data;
 const en=document.documentElement.lang==='en';
 const mm=v=>String(v).replace('.',en?'.':',');
 const width=mm(round(d.w)),height=mm(+d.h.toFixed(2));
 const axis=key==='diam0'?(en?'W ':'Ш '):key==='diam1'?(en?'H ':'В '):'';
 const value=d.w===d.h?'Ø '+width:axis?axis+(key==='diam0'?width:height):width+' × '+height;
 el.textContent=(tube?'№'+tube+' · ':'')+value+(en?' mm':' мм');
 const w=el.offsetWidth,h=el.offsetHeight,det=a[0]*b[1]-a[1]*b[0];
 const fits=[-1,1].every(sign=>{
   const u=w/2+3,v=sign*(h/2+3);
   return Math.hypot(u*b[1]-v*b[0],v*a[0]-u*a[1])<=Math.abs(det)
 });
 const options=[];
 function add(cx,cy,center){
   const left=clamp(cx-w/2,6,Math.max(6,W-w-6)),top=clamp(cy-h/2,6,Math.max(6,H-h-6));
   if(center&&(left!==cx-w/2||top!==cy-h/2))return;
   const gap=([u,v])=>Math.hypot(u-clamp(u,left,left+w),v-clamp(v,top,top+h));
   const near=handles.filter(p=>gap(p)<14).length;
   if(center&&near)return;
   const rank=near*10000+(gap(data.handles[key]||[x,y])<14?50000:0)+
     (center?0:grips.filter(p=>gap(p)<15).length*5000+Math.hypot(left+w/2-x,top+h/2-y))+
     (left<64&&top<110?1500:0)+(left+w>W-126&&top<46?1500:0);
   options.push({x:left,y:top,w,h,center,rank})
 }
 if(fits&&Math.abs(det)>1e-6)add(x,y,true);
 for(const sign of [-1,1])for(const offset of [0,-1,1]){
   add(x+offset*(w/2+14),y+sign*(h/2+34),false);
   add(x+sign*(w/2+34),y+offset*(h/2+22),false)
 }
 const slot=options.sort((a,b)=>a.rank-b.rank)[0];
 el.dataset.place=slot.center?'center':'near';
 el.style.transform='translate('+slot.x+'px,'+slot.y+'px)';
 if(!slot.center){
   const X=clamp(x,slot.x+4,slot.x+w-4),Y=clamp(y,slot.y+4,slot.y+h-4);
   paths.push('<path d="M'+x+' '+y+' L'+X+' '+Y+'" stroke="#102438" stroke-width="3"/><path d="M'+x+' '+y+' L'+X+' '+Y+'" stroke="#79f9ea" stroke-width="1.5"/>')
 }
 return slot
}
function initMarkers(){
 for(const id of ['model3d','fold3d','wall3d']){
  const target=$(id),layer=document.createElement('div');
  layer.className='risMarks';layer.id=id+'Marks';layer.setAttribute('aria-label','Замечания на модели');
  target.after(layer);
  const links=document.createElementNS('http://www.w3.org/2000/svg','svg');
  links.setAttribute('aria-hidden','true');layer.appendChild(links);
  const bore=document.createElement('span');
  bore.className='diameter16';bore.hidden=true;layer.appendChild(bore);
  const buttons=new Map();
  target.risProject=data=>{
   if(!data||target.hidden||target.closest('[hidden]')||!data.width||!data.height){layer.hidden=true;return}
   const visible=issues.filter(issue=>!hiddenMarkers15.has(markerKey15(issue)));
   layer.hidden=!visible.length&&!data.diameter16;
   if(layer.hidden){links.innerHTML='';for(const el of buttons.values())el.remove();buttons.clear();return}
   const W=data.width,H=data.height;
   const groups=new Map();
   for(const issue of visible){
    const [part,title,at]=markTarget(issue,data,id),key=markerKey15(issue);
    groups.set(key,{key,part,title,at,items:[issue],bad:issue.level==='bad'})
   }
   for(const [part,el] of buttons)if(!groups.has(part)){el.remove();buttons.delete(part)}
   const finite=a=>a&&Number.isFinite(a[0])&&Number.isFinite(a[1]);
   const handles=Object.values(data.handles||{}).filter(finite);
   // Every visible mouth and driver is also the starting point of a drag.
   // Protect them even when a warning references a different component.
   const grips=[data.driver,data.outer,...(data.tubes28||[]).filter(t=>t.visible).map(t=>t.outer)].filter(finite);
   const spots=[],paths=[];
   const badge=boreLabel16(bore,data,handles,grips,paths);
   if(badge)spots.push(badge);
   for(const g of [...groups.values()].sort((a,b)=>+b.bad-+a.bad)){
    const [x0,y0]=finite(g.at)?g.at:[W/2,H/2];
    const x=clamp(x0,6,W-6),y=clamp(y0,6,H-6),color=g.bad?'#b5312d':'#97520a';
    let group=buttons.get(g.key);
    if(!group){
     group=document.createElement('div');group.className='markerChip15';
     const mark=document.createElement('button'),dismiss=document.createElement('button');
     mark.type=dismiss.type='button';mark.className='risMark';mark.dataset.part=g.part;
     dismiss.className='dismissMark15';dismiss.innerHTML='<svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 3L9 9M9 3L3 9"/></svg>';
     group.append(mark,dismiss);layer.appendChild(group);buttons.set(g.key,group);
    }
    const btn=group.firstElementChild,dismiss=group.lastElementChild,label=(g.bad?'Ошибка':'Внимание')+' · '+g.title;
    btn.classList.toggle('isBad',g.bad);
    btn.title=g.items[0].s;btn.setAttribute('aria-label',label+'. '+btn.title);
    btn.onclick=()=>openMarker(g.items);
    dismiss.title='Скрыть в 3D. Вернуть можно в разделе «Риски».';
    dismiss.setAttribute('aria-label','Скрыть в 3D. '+btn.title);
    dismiss.onclick=e=>{e.stopPropagation();setMarker15(g.items[0],false)};
    const legend=W<460?'':g.title;
    if(btn.dataset.text!==legend){btn.dataset.text=legend;btn.innerHTML='<i>!</i>'+(legend?'<span>'+esc(legend)+'</span>':'')}
    const w=group.offsetWidth||46,h=group.offsetHeight||26;
    let best=null,score=Infinity;
    for(const dir of (x<W/2?[-1,1]:[1,-1]))for(const shift of [0,-32,32,-64,64,-96,96,-128,128]){
     const left=clamp(x+(dir<0?-w-40:40),7,Math.max(7,W-7-w)),top=clamp(y-h/2+shift,10,Math.max(10,H-10-h));
     const hit=([cx,cy],gap)=>cx>left-gap&&cx<left+w+gap&&cy>top-gap&&cy<top+h+gap;
     let n=spots.filter(a=>left<a.x+a.w+5&&left+w+5>a.x&&top<a.y+a.h+4&&top+h+4>a.y).length*10000;
     if(badge&&left<badge.x+badge.w+5&&left+w>badge.x-5&&top<badge.y+badge.h+4&&top+h>badge.y-4)n+=100000;
     n+=handles.filter(a=>hit(a,19)).length*2500+(hit([x,y],20)?700:0);
     n+=grips.filter(a=>hit(a,24)).length*3500;
     for(const a of data.wedgeLabels||[])
       if(left<a.x+a.rx+4&&left+w>a.x-a.rx-4&&top<a.y+a.ry+4&&top+h>a.y-a.ry-4)n+=5000;
     if(left<64&&top<110)n+=600;

     if(left+w>W-126&&top<46)n+=300;
     if(id==='wall3d'&&top<48)n+=300;
     n+=Math.abs(shift)+((dir<0)===(x<W/2)?0:12);
     if(n<score){score=n;best={x:left,y:top,w,h}}
    }
    spots.push(best);
    group.style.transform='translate('+Math.round(best.x)+'px,'+Math.round(best.y)+'px)';
    const X=clamp(x,best.x+5,best.x+w-5),Y=best.y+h/2;
    const active=badge&&data.handles[data.diameter16.key];
    const dist=active?Math.hypot(active[0]-clamp(active[0],best.x,best.x+w),active[1]-clamp(active[1],best.y,best.y+h)):Infinity;
    group.style.opacity=dist<14?'.25':'';
    // Keep warnings; soften only leaders crossing the active grip or bore.
    let muted=false;
    if(active){
      const dx=X-x,dy=Y-y,t=clamp(((active[0]-x)*dx+(active[1]-y)*dy)/(dx*dx+dy*dy||1),0,1);
      muted=Math.hypot(x+t*dx-active[0],y+t*dy-active[1])<12||Math.hypot(x-data.diameter16.o[0],y-data.diameter16.o[1])<6
    }
    if(muted)paths.push('<g opacity=".18">');
    paths.push('<path d="M'+x+' '+y+' L'+X+' '+Y+'" stroke="white" opacity=".8" stroke-width="3"/><path d="M'+x+' '+y+' L'+X+' '+Y+'" stroke="'+color+'" stroke-width="1.5"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="'+color+'" stroke="#fff" stroke-width="1.6"/>')
    if(muted)paths.push('</g>')
   }
   links.innerHTML=paths.join('')
  }
 }
}
function markTarget(item,z,id){
 const t=item.s||'',panel=z.panel||z.project;
 const box=z.project(p.w*.72,p.t,p.d*.4),nose=z.driver||panel(p.x,p.y,0),throat=z.slot29?.tag||z.outer||panel(p.px,p.py,0);
 if(item.song13)return ['song13','Резонанс порта',throat];
 if(t.startsWith('Замер T/S.'))return ['ts','Замер',nose];
 if(item.rib!=null){
