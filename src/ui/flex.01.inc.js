}
function overlayBox10(type){
 if(!result)return notify('Сначала проверьте параметры короба.');
 const q=type==='fill'?{...p,fill:'1',foam20:null}:{...p,portFriction:!p.portFriction};
 const label=type==='fill'?'Пустой короб':q.portFriction?'С трением':'Без трения';
 let r;try{r=simulate(working(q))}catch{return notify('Недостаточно данных для сравнения.')}
 ref={p:q,r};$('compare').textContent='Снять сравнение';$('compare').classList.add('on');$('keyOld').hidden=false;
 $('keyOld').textContent=label+' · '+summary(q,r);$('keyOld').title=label;
 updateThermalDelta();setCurve('spl');$('graph').scrollIntoView({block:'center'})
}
function bindBoxPanel10(){
 if($('portFriction10')){
  $('portFriction10').onchange=e=>replace({...p,portFriction:e.target.checked});
  $('compareFriction10').textContent='Сравнить '+(p.portFriction?'с каналом без трения':'с учётом трения');
  $('compareFriction10').onclick=()=>overlayBox10('port')
 }
 if($('fillMode')){
  $('fm20open').onclick=openFoam20;$('fm20show').onclick=foamReveal20;
  for(const b of all('#fillMode button'))b.onclick=()=>{
   if(b.dataset.amount!==(p.fill==='none'?'1':p.fill)){replace({...p,fill:b.dataset.amount});foamReveal20()}
  };
  if($('classic10'))$('classic10').onchange=e=>replace({...p,fill:e.target.checked?'none':'1'});
  if($('fillMaterial10'))$('fillMaterial10').onchange=e=>replace({...p,fillMaterial:e.target.value});
  if($('fillCompare10'))$('fillCompare10').onclick=()=>overlayBox10('fill');
  if($('fillMeasure10'))$('fillMeasure10').onclick=fillCalibration10;
  $('fillExtra10').ontoggle=e=>{if(e.target.isConnected)fillExpanded10=e.target.open};
  if($('fillApply10')){
   $('fillApply10').onclick=()=>{
    for(const id of ['fillQa10','fillGain10'])if(!$(id).reportValidity())return;
    const profile={gamma:$('fillGain10').valueAsNumber,qa:$('fillQa10').valueAsNumber};
    replace({...p,fillProfiles:{...p.fillProfiles,[fillKey10(p)]:profile}});notify('Коэффициенты сохранены в проекте.')
   };
   $('fillReset10').onclick=()=>{
    const profiles={...p.fillProfiles};delete profiles[fillKey10(p)];
    replace({...p,fillProfiles:profiles})
   }
  }
 }
 syncBoxStats10()
}
function syncBoxStats10(){
 if(p.bp22)return bp22Stats();
 if(tab!=='box')return;
 const portBox=$('portLive10'),fb=$('fillLive10'),r=result,gap=$('portGap13');
 const closed=!p.vent&&!p.activePR25||r?.gap13?.blocked;
 const row=(s,v)=>'<div><span>'+s+'</span><b>'+v+'</b></div>';
 if(gap){
  const info=portGap13(r);
  gap.hidden=!info;gap.innerHTML=info
 }
 const pulse=$('songPulse13');
 if(pulse){
   const peak=song13?.peak;
   pulse.hidden=closed||!peak;
   if(!pulse.hidden){
     pulse.textContent='Пик порта · '+fmt(peak.f,0)+' Гц · '+(peak.db>0?'+':'')+fmt(peak.db,1)+' дБ  ›';
     if(song13?.message)pulse.textContent='Как уменьшить пик · '+fmt(peak.f,0)+' Гц  ›';
       pulse.title='Открыть график и способы исправления. Уровень относительно опоры динамика, с фильтрами.';
     pulse.classList.toggle('warn',!!song13.message);
     pulse.onclick=()=>fixIssue({song13:true})
   }
 }
 if(portBox){
  $('compareFriction10').disabled=!r||closed;
  portBox.innerHTML=!r?'Проверьте размеры порта.':closed?'При закрытом выходе трение в порте не влияет на АЧХ.':p.portFriction?
   row('Rp при '+fmt(freq,1)+' Гц',fmt(valueAt(r,'portR'),2)+' Па·с/м³')+
   row('Rp при Fb',fmt(r.portR,2)+' Па·с/м³')+row('Добротность Qp',fmt(r.portQ,1)):
   (r.gap13?.active?'Трение вдоль канала отключено. Сопротивление зазора при Fb '+fmt(r.gap13.loss,2)+' Па·с/м³.':'Трение отключено. Учитываются масса воздуха и утечки корпуса.')
 }
 if(fb){
  if($('fillCompare10'))$('fillCompare10').disabled=!r;
  fb.innerHTML=!r?'Проверьте объём короба.':
   row('Чистый объём',fmt(r.net,2)+' л')+row('Акустический',fmt(r.netEq,2)+' л')+
   row('Множитель / Qa','×'+fmt(r.gamma,3)+' / '+(r.qa==null?'выкл.':fmt(r.qa,2)))+
   row(closed?'Резонанс Fc':'Настройка Fb',fmt(closed?r.fc:r.fb,2)+' Гц')+
   (closed?row('Добротность Qtc',fmt(r.qtc,3)):'')+row('Срез F3',r.f3==null?'—':fmt(r.f3,2)+' Гц')+
   row('SPL при '+fmt(freq,1)+' Гц',fmt(valueAt(r,'spl'),2)+' дБ')
 }
}


;// Coupled enclosure audit. Local edits affect neither the design nor the
// rigid reference until the user expressly saves the seam specifications.
function openFlex13(start){
 if(p.flare==='rogozhin-v1')return RogUI.panelWarning();
 const english=document.documentElement.lang==='en';
 if(shape29.active(p))return notify(english?
   'Coupled analysis needs a rectangular cabinet. Use Stiffness for individual face maps.':
   'Для расчёта сборки нужен прямоугольный короб. Карты отдельных граней есть в «Жёсткости».');
 if(DW29.any(p)&&(p.fold||Drivers29.count(p)!==1||!(p.cut>0)))return notify(english?
   'A non-front mount requires one driver with a known cutout in a sealed or vented box.':
   'Для расчёта сборки с головкой вне фасада нужен ЗЯ или ФИ с одной головкой и известным вырезом.');
 if((Dock26.active(p)||Elbow29.rotated(p))&&port().gap13?.blocked)return notify('Для расчёта вибраций укоротите перекрытый канал.');
 if(p.bp22)return bp22Blocked();
 if(!result||geometry?.error)return notify('Сначала исправьте геометрию и проверьте расчёт АЧХ.');
 const dark=isDark12(),g=geometry,job=structuredClone(workerJob2(VariantsR2.bare(p),g,cooling));
 const {q}=ProjectInputs2.read(job),opened=projectClock2.token();
 let ticket=null;
 const currentProject=()=>projectClock2.current(opened);
 const original=Flex13.settings(p.flex13),dlg=$('dialog');
 let settings={...original},worker=null,workerURL='',busy=false,dirty=false,deadline=0;
 let sweep=[],point=null,mesh=null,info=null,fields=null,focus=-1,hz=+freq,limit=result.limitHz;
 let metric='spl',band=1000,raf=0,stopped=false,largest=0,peakIndex=0;
 const signed=(n,d=3)=>(n>0?'+':'')+fmt(n,d);
 const f=id=>$('fx'+id);
 const controls=[
  ['glueT','Шов, мм'],['cover','Проклейка, %'],['glueE','E шва, МПа'],['glueG','G шва, МПа'],
  ['glueEta','Потери шва η'],['driverMass','Рамы с магнитами, кг'],
  ['totalKg','Одна головка, кг'],['mmdG','Mmd одной, г · 0 авто'],
  ['cgMm','Глубина ЦТ, мм'],['mountK','Крепление, Н/мм'],['footK','Одна опора, Н/мм'],['footEta','Потери опоры η']
 ];
 const control=([id,label],i)=>{
  const [a,b]=Flex13.ranges[id];
  return '<label class="'+(id==='driverMass'?'':i<5?'fxGlue14':'fxMass14')+'">'+label+'<input id="fx'+id+'" type="number" step="any" min="'+a+'" max="'+b+'" value="'+settings[id]+'" required></label>';
 };
 dlg.classList.add('flexDialog13');
 modal('Совместные колебания и АЧХ',
 '<div id="fxApp"><div class="fxTop"><div><strong>'+esc(p.name)+'</strong><span> · '+fmt(p.w,0)+' × '+fmt(p.h,0)+' × '+fmt(p.d,0)+' мм · '+fmt(p.volts,2)+' В RMS</span></div><div role="status" id="fxStatus"></div></div>'+
 '<div class="fxGrid"><div class="fxLeft"><section class="fxCard fxModel">'+
 '<div class="fxBar"><select aria-label="Выделить деталь" id="fxPart"><option value="-1">Все детали</option></select><button id="fxCut" aria-pressed="false">Разрез</button><button id="fxSeams" aria-pressed="false">Швы</button><button id="fxMotion" aria-pressed="false">▶ Колебания</button><button class="icon" title="Сбросить вид" aria-label="Сбросить вид" id="fxReset">'+icon('reset')+'</button></div>'+
 '<div class="fxFrame"><canvas id="fxModel" aria-label="Общая карта перемещений деталей корпуса"></canvas><div id="fxPeak"></div><small id="fxScale"></small></div>'+
 '<div class="fxLegend"><span>0</span><i></i><span id="fxMax">мкм</span><span>Пик за цикл</span></div></section>'+
 '<section class="fxCard fxChart"><div class="fxBar"><strong>АЧХ</strong><button id="fxSpl" aria-pressed="true">Уровень</button><button id="fxDelta" aria-pressed="false">Разница</button><button id="fxSkin" aria-pressed="false">Излучение стенок</button>'+
 '<select aria-label="Полоса графика" id="fxBand"><option value="200">до 200 Гц</option><option value="500">до 500 Гц</option><option value="1000" selected>до 1 кГц</option></select></div>'+
 '<div class="fxCanvas"><canvas id="fxPlot" aria-label="АЧХ с учётом колебаний и для жёсткого корпуса. Нажмите для выбора частоты."></canvas></div>'+
 '<div class="fxKeys" id="fxKeys"></div></section></div>'+
 '<div class="fxRight"><section class="fxCard fxNumbers"><div class="fxBar"><label for="fxHz">Частота, Гц</label><input id="fxHz" type="number" required min="10" max="1000" step="any" value="'+hz+'"></div>'+
 '<input aria-label="Частота" type="range" min="0" max="2000" step="1" id="fxSlider">'+
 '<div id="fxReadings" aria-live="polite"></div><div id="fxNotes"></div></section>'+
 '<section class="fxCard fxHardware" id="fxHardware"><div class="fxBar fxTabs14"><button id="fxTabAssembly">Сборка</button><button id="fxTabMass">Масса и крепление</button></div>'+
 '<div class="fxSpecs">'+controls.map(control).join('')+'</div>'+
 '<p class="fxMass14">Задайте массу одной головки целиком или общую массу рам с магнитами без подвижных деталей. Глубину центра тяжести рамы отсчитывайте от середины толщины стенки установки вглубь корпуса. Жёсткость всех креплений вдоль оси, 0 для жёсткой связи.</p><p class="fxMass14"><b>Четыре опоры.</b> Введите вертикальную жёсткость одной опоры. При 0 корпус свободен. Опоры отстоят на 10 % от краёв дна. Основание неподвижно. Для сравнения выберите «Со свободным корпусом».</p>'+
 '<label class="fxMass14 fxQuality">Сравнить<select id="fxCompare14"><option value="">Не сравнивать</option><option value="bare">Без массы рамы</option><option value="rigid">С жёстким креплением</option><option value="free29">Со свободным корпусом</option></select></label>'+
 '<div class="fxMass14" id="fxMassInfo"></div>'+
 '<label class="fxMass14 fxQuality">На весах в сборе, кг<input id="fxScaleKg" type="number" step="any" min="0.001" placeholder="Для сверки"></label>'+
 '<div class="fxMass14" id="fxScaleDiff" role="status"></div><div class="fxMass14" id="fxMotion14"></div>'+
 '<label class="fxQuality">Точность<select id="fxPrecision"><option value="0">Быстрее</option><option value="1">Обычная</option><option value="2">Уточнить</option></select></label>'+
 '<p class="fxGlue14">Параметры шва даны для примера. Масса рам без подвижных деталей. Полную массу головки и жёсткость можно задать во вкладке «Масса и крепление».</p>'+
 '<div class="fxBar"><button id="fxDefaults" class="outline">Пример</button><button id="fxApply" class="primary">Сохранить в проект</button></div></section>'+
 '<section class="fxCard fxModes"><h3>Моды всей сборки</h3><div id="fxList"></div><small id="fxMeta"></small></section></div></div>'+
 '<div class="fxFooter"><details><summary>Как читать результат и где границы расчёта</summary>'+
 '<p>Для сверки с весами складываются массы панелей после вырезов, рам с магнитами и подвижных деталей Mmd. Клей, крепёж, проводка, набивка и отдельная труба не взвешены. Показание весов используется только для сверки в этом окне. Укажите Mmd по паспорту одной головки. При нуле из Mms вычитается оценка присоединённой массы воздуха для плоского поршня с двух сторон на низкой частоте. Катушка уже учтена. <a href="https://docs.klippel.de/db-lab/latest/transducer-parameter-identification/lpm/lpm.html" target="_blank" rel="noopener noreferrer">Определения Mms и Mmd у Klippel</a>.</p>'+
 '<p>Для пары вводите полную массу одной головки или суммарную массу двух рам и общий центр тяжести рам с магнитами на оси. Модель сосредоточенной массы учитывает средний наклон кольца крепления и осевую податливость, без отдельных винтов и собственного момента инерции магнита. Прежний ввод одной массы рам сохраняет осевую модель. Сравнение оставляет T/S неизменными. «Без массы рамы» убирает также податливость крепления. На графике «Разница» обе кривые отсчитываются от жёсткого короба.</p>'+
 '<p>Кликните по графику или частоте моды и выберите деталь. Цвет показывает пик полного перемещения в срединной плоскости за один цикл при выбранном сигнале. Анимация синхронно замедлена и увеличена. Откройте «Разрез», чтобы видеть внутренние детали. Для поворота тяните фон, для сдвига удерживайте колесо.</p>'+
 '<p>Все панели входят в одну систему пластин. Шов передаёт нормальное усилие, сдвиг и момент по ширине склейки. Для всех швов заданы одинаковые параметры. Процент склейки масштабирует площадь равномерно, разрыв в конкретной точке не задан. Учитывается местная податливость материала. При нулевой жёсткости опор исключены шесть общих движений. Четыре одинаковые вертикальные пружины сохраняют два горизонтальных сдвига и вращение вокруг вертикали свободными. Они моделируют малые колебания без отрыва, проскальзывания и изгиба пола. Потери опор заданы коэффициентом η. На основание передаётся комплексная сумма сил с учётом фаз. Показано её действующее значение без статического веса. Вибрация реального пола здесь не рассчитывается. В CSV опоры идут попарно слева направо, сначала со стороны фасада. Собственные частоты получены без присоединённой массы воздуха. Потери оцениваются по энергии каждой формы.</p>'+
 '<p>На панели действуют давление и реакция динамика. Изменение объёма возвращается в акустическую модель. Суммарный уровень получен из комплексных давлений с учётом фазы и пути до слушателя. Внешние панели представлены набором малых источников в свободном поле, без дифракции и полной взаимной нагрузки. На главном экране остаётся исходная АЧХ жёсткого короба.</p>'+
 '<p>Это линейная оценка. Поля вблизи вырезов, частоты выше границы модели и узкие пики уточняйте измерениями. Сравните результаты на двух уровнях точности. Материал панелей задаётся в «Рёбра и вибрации».</p><p id="fxCaveats"></p></details>'+
 '<button id="fxExport" class="outline">Скачать CSV</button></div></div>');
 f('Precision').value=settings.quality;
 function tab14(mass){
  f('Hardware').classList.toggle('isMass14',mass);
  f('TabMass').setAttribute('aria-pressed',mass);
  f('TabAssembly').setAttribute('aria-pressed',!mass);
 }
 f('TabAssembly').onclick=()=>tab14(false);
 f('TabMass').onclick=()=>tab14(true);
 tab14(start==='mass');
 function compareScale14(){
  const field=f('ScaleKg'),kg=field.valueAsNumber,m=info?.mass14;
  f('ScaleDiff').textContent=!field.validity.valid?'Введите положительную массу в кг.':
   !m||!(kg>0)?'':!m.known?'Для сверки нужна масса головки.':
   'Расчёт минус весы '+signed(m.system-kg)+' кг ('+signed(100*(m.system-kg)/kg,1)+' %)';
 }
 f('ScaleKg').oninput=compareScale14;
 if(start==='mass'&&matchMedia('(max-width:900px)').matches)f('Hardware').scrollIntoView({block:'nearest'});
 const plot=f('Plot'),ctx=plot.getContext('2d');
 const viewer=FlexView13.create(f('Model'),i=>{focus=focus===i?-1:i;f('Part').value=focus;show()});
 const pressed=id=>f(id).getAttribute('aria-pressed')==='true';
 function show(){
  if(!mesh||!fields)return;
  viewer.update(mesh,fields,{selected:focus,scale:Math.max(1e-14,largest),cut:pressed('Cut'),joints:pressed('Seams'),motion:pressed('Motion'),dark});
  const i=focus<0?peakIndex:focus;
  f('Peak').innerHTML='<small>'+(focus<0?'Максимум':'Выбрано')+' · '+fmt(point.f,1)+' Гц</small><b>'+esc(mesh.plates[i].label)+'</b>'+fmt(fields[i].peak,fields[i].peak<.01?5:3)+' мкм';
  f('Scale').textContent=pressed('Motion')?'Замедленно · × '+fmt(viewer.magnification,1):'';
  f('Max').textContent=fmt(largest,largest<.01?5:3)+' мкм';
 }
 for(const id of ['Cut','Seams','Motion'])f(id).onclick=()=>{
  f(id).setAttribute('aria-pressed',!pressed(id));
  if(id==='Motion')f(id).textContent=pressed(id)?'Ⅱ Пауза':'▶ Колебания';
  show()
 };
 f('Part').onchange=()=>{focus=+f('Part').value;show()};
 f('Reset').onclick=()=>viewer.reset();
 function syncHz(){
  if(document.activeElement!==f('Hz'))f('Hz').value=+hz.toFixed(2);
  const position=1000*Math.log10(hz/10);
  f('Slider').value=position;f('Slider').style.setProperty('--pc',position/20+'%');
  for(const a of f('List').children)a.setAttribute('aria-pressed',Math.abs(+a.dataset.hz-hz)<.05)
 }
 function request(){
  if(!worker||busy||!mesh||dirty)return;
  if(!currentProject())return;
  busy=true;worker.postMessage({ticket,hz});
 }
 function setHz(n){
  hz=clamp(+n,10,1000);if(hz>band){band=hz<=500?500:1000;f('Band').value=band}
  syncHz();paint();request()
 }
 f('Slider').oninput=e=>setHz(+(10*10**(+e.target.value/1000)).toFixed(2));
 f('Hz').oninput=e=>{if(e.target.validity.valid)setHz(e.target.valueAsNumber)};
 f('Hz').onblur=()=>{f('Hz').value=+hz.toFixed(2)};
 f('Band').onchange=e=>{band=+e.target.value;setHz(Math.min(hz,band))};
 function updateMetrics(){
  const item=(label,val)=>'<div><span>'+label+'</span><b>'+val+' дБ</b></div>';
  f('Readings').innerHTML=item('Жёсткий короб',fmt(point.baseline,2))+item('С колебаниями',fmt(point.spl,2))+item('Изменение',signed(point.delta))+item('Только стенки',fmt(point.skin,2));
  f('Notes').textContent=point.f>limit?'Выше границы модели '+fmt(limit,0)+' Гц. Оценка ориентировочная.':'Уровни SPL на расстоянии '+fmt(p.dist,2)+' м. Разность учитывает фазу.';
  if(q.airShapeLitres29)f('Notes').textContent+=' Объём полости учтён. Для вибраций и опор использована прямоугольная оболочка по габаритам. Наклон панелей не учитывается.';
  f('Notes').classList.toggle('warn',point.f>limit||!!q.airShapeLitres29);
  const um=x=>fmt(x,x<.1?4:2);
  const face=point.mountFace||'front';
  const wall=(english?{left:'Left',right:'Right',top:'Top',bottom:'Bottom',front:'Front',back:'Rear'}:wallNames())[face];
  let t=esc(wall)+(english?', peak ':', пик ')+um(point.plateUm??point.frontUm)+(english?' µm':' мкм');
  if(info.reference)t+=(english?' vs ':' против ')+um(point.plateRef??point.frontRef)+(english?' µm · ΔSPL ':' мкм · ΔSPL ')+signed(point.spl-point.massRef)+(english?' dB':' дБ');
  if(point.frameUm!=null)t+='<br>Рама '+um(point.frameUm)+' · обод '+um(point.rimUm)+' · ход крепления '+um(point.mountUm)+' мкм';
  if(info.footK>0){
   const force=x=>x===0?'0 Н':x>=1?fmt(x,3)+' Н':x>=1e-3?fmt(x*1e3,3)+' мН':fmt(x*1e6,3)+' мкН';
   t+='<br><b>На основание · '+force(point.groundN)+' RMS</b><br>Максимум на одной опоре · '+force(point.maxFootN)+' RMS';
  }else t+='<br>Свободный корпус · на основание 0 Н';
  f('Motion14').innerHTML=t;
 }
 function paint(){
  cancelAnimationFrame(raf);raf=requestAnimationFrame(drawPlot)
 }
 const margin=44;
 function drawPlot(){
  const W=plot.clientWidth,H=plot.clientHeight,dpr=Math.min(2,devicePixelRatio||1);
  if(!W||!H||!sweep.length)return;
  plot.width=W*dpr;plot.height=H*dpr;ctx.scale(dpr,dpr);
  const x1=W-16,y0=15,y1=H-22,X=f=>margin+(x1-margin)*Math.log(f/10)/Math.log(band/10);
  const orange=dark?'#ff8b4b':'#df5315',teal=dark?'#5adacc':'#067c70',blue=dark?'#94bef8':'#416fa2';
  const lines=metric==='spl'?[['baseline',blue,'Жёсткий короб'],['spl',orange,'С колебаниями']]:
    metric==='delta'?[['delta',teal,'Разница, дБ']]:[['spl',orange,'Суммарно'],['skin',teal,'Только стенки']];
  if(info?.reference)lines.push([metric==='delta'?'deltaRef':metric==='skin'?'skinRef':'massRef',dark?'#d8a6ff':'#8c47b6',
   (metric==='skin'?'Стенки · ':'')+(info.reference.kind==='free29'?'Свободный корпус':info.reference.kind==='bare'?'Без массы рамы':'Жёсткое крепление')]);
  const data=sweep.filter(r=>r.f<=band);
  const values=data.flatMap(o=>lines.map(([k])=>o[k]));
  let hi=Math.max(...values),lo=Math.min(...values);
  if(metric==='delta'){lo=Math.min(-.01,lo);hi=Math.max(.01,hi)}
  else{hi+=1;lo=Math.max(hi-100,Math.min(hi-15,lo))}
  const step0=(hi-lo)/Math.max(3,Math.floor(H/40)),exp=10**Math.floor(Math.log10(step0));
  const step=exp*[1,2,2.5,5,10].find(a=>a*exp>=step0);
  hi=Math.ceil(hi/step)*step;lo=Math.floor(lo/step)*step;
  const Y=v=>y1-(y1-y0)*(v-lo)/(hi-lo);
  function stroke(x,y,u,v,col){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=col;ctx.lineWidth=1;ctx.stroke()}
  const grid=dark?'#344759':'#dee6ed',ink=dark?'#b8cce1':'#5d7081';
  ctx.font='11px Segoe UI';ctx.textBaseline='middle';ctx.textAlign='right';ctx.fillStyle=ink;
  for(let v=lo;v<hi+.5*step;v+=step){
   const y=Y(v);stroke(margin,y,x1,y,Math.abs(v)<step*.2?ink:grid);
   ctx.fillText(String(+v.toFixed(5)).replace('.',','),margin-6,y,36)
  }
  ctx.textAlign='center';let prev=0;
  for(let v of [10,15,20,30,40,50,60,80,100,150,200,300,400,500,700,1000]){
   if(v>band)break;const x=X(v);stroke(x,y0,x,y1,grid);
   if(v===band||x-prev>32&&x<x1-32){ctx.fillStyle=ink;ctx.fillText(String(v),x,y1+12);prev=x}
  }
  ctx.save();ctx.beginPath();ctx.rect(margin,y0,x1-margin,y1-y0);ctx.clip();
  if(limit<band){ctx.fillStyle=dark?'#b3c2d114':'#7f92a11c';ctx.fillRect(X(limit),y0,x1-X(limit),y1-y0)}
  for(const [key,color] of lines){
   ctx.strokeStyle=color;ctx.lineWidth=key==='baseline'?2.8:1.9;ctx.lineJoin='round';
   ctx.setLineDash(key==='baseline'?[6,4]:[]);ctx.beginPath();
   for(const v of sweep){ctx.lineTo(X(v.f),Y(v[key]));if(v.f>band)break}
   ctx.stroke()
  }
  ctx.setLineDash([3,3]);stroke(X(hz),y0,X(hz),y1,ink);ctx.setLineDash([]);
  if(point&&Math.abs(point.f-hz)<.05)for(const [key,c] of lines){
   ctx.beginPath();ctx.arc(X(hz),Y(point[key]),3.4,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()
  }
  ctx.restore();
  f('Keys').innerHTML=lines.map(([,c,label])=>'<span style="--key:'+c+'">'+label+'</span>').join('')+'<small>дБ · Гц</small>';
 }
 function interact(e){
  const r=plot.getBoundingClientRect(),t=clamp((e.clientX-r.left-margin)/(r.width-margin-16),0,1);
  setHz(+(10*(band/10)**t).toFixed(2))
 }
 plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);interact(e)};
 plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))interact(e)};
 const observer=new ResizeObserver(paint);observer.observe(plot);
 for(const id of ['Spl','Delta','Skin'])f(id).onclick=()=>{
  metric=id.toLowerCase();
  for(const k of ['Spl','Delta','Skin'])f(k).setAttribute('aria-pressed',k===id);
  paint()
 };
 function updateInfo(){
  f('Part').innerHTML='<option value="-1">Все детали</option>'+mesh.plates.map((a,i)=>'<option value="'+i+'">'+esc(a.label)+'</option>').join('');
  f('Part').value=focus;
  const m=info.mass14,kg=x=>fmt(x,3)+' кг',gram=x=>fmt(x*1000,1)+' г';
  const total=m.known?'В сборе ≈ '+kg(m.system):'Панели '+kg(m.stock)+' · масса головки неизвестна';
  f('Meta').textContent=mesh.plates.length+' дет. · '+mesh.seams.length+' швов · '+fmt(info.bondArea*1e4,1)+' см² склейки · '+total+' · '+info.N+' степеней свободы';
  let desc='<b>'+total+'</b>';
  if(m.known)desc+='<br>Панели '+kg(m.stock)+' · '+(m.count===2?'пара ':'головка ')+kg(m.total)+' · рамы '+kg(m.stationary);
  desc+='<br>'+(m.count===2?'На пару · ':'')+'Mms '+gram(m.mms)+' · Mmd '+(m.estimated?'≈ ':'')+gram(m.moving)+' · воздух '+gram(m.air);
  if(info.reference)desc+='<br>Первая мода '+fmt(info.modes[0].f,1)+' против '+fmt(info.reference.first,1)+' Гц';
  else if(f('Compare14').value==='free29')desc+='<br>Введите жёсткость одной опоры выше нуля.';
  else if(f('Compare14').value)desc+='<br>'+(m.known?'Для сравнения введите ненулевую жёсткость.':'Для сравнения введите массу.');
  f('MassInfo').innerHTML=desc;
  compareScale14();
  const active=info.modes.filter(x=>x.f>=10&&x.f<=1000);
  f('List').innerHTML=active.length?active.map(m=>'<button class="outline" type="button" title="Потери η ≈ '+fmt(m.loss,4)+'" data-hz="'+m.f+'">'+fmt(m.f,1)+' Гц</button>').join(''):'<span>Первая мода '+fmt(info.modes[0].f,1)+' Гц за пределами графика.</span>';
  for(const b of f('List').querySelectorAll('button'))b.onclick=()=>setHz(+b.dataset.hz);
  f('Caveats').textContent=info.warnings.join(' ')+' Граница акустической модели '+fmt(limit,0)+' Гц. Масса динамика в расчёте указывается отдельно от Mms. Для трубы учтён вырез, изгиб трубы не моделируется. Для рупоров упрощена связь с рамой.';
  syncHz();paint()
 }
 function fail(s){
  busy=false;dirty=true;f('Status').textContent=s;f('Status').className='bad';f('Apply').disabled=f('Export').disabled=true;
  f('App').classList.add('fxPending')
 }
 function run(){
  if(stopped||!currentProject())return;
  ticket=projectClock2.token();
  dirty=false;mesh=null;fields=null;point=null;sweep=[];busy=true;
  f('Status').className='';f('Status').textContent='Расчёт матриц и мод…';
  f('App').classList.add('fxPending');f('Apply').disabled=f('Export').disabled=true;
  if(worker)worker.terminate();
  try{
   if(!workerURL)workerURL=URL.createObjectURL(new Blob([$('flexCode13').textContent],{type:'text/javascript'}));
   const running=worker=new Worker(workerURL);
   worker.onerror=e=>{if(worker===running&&currentProject()&&!stopped&&!dirty)fail(e.message||'Не удалось запустить расчёт. Проверьте разрешение на локальные сценарии.')};
   worker.onmessage=e=>{
    if(stopped||running!==worker||dirty||!projectClock2.accept(ticket,e.data?.ticket))return;
    const d=e.data;
    if(d.type==='error')return fail(d.message);
    if(d.type==='sweep'){
     ({sweep,info,mesh}=d);limit=Math.min(result.limitHz||1000,d.limit||1000);updateInfo();return
    }
    busy=false;
    if(Math.abs(hz-d.metrics.f)>1e-6){request();return}
    ({fields,index:peakIndex,largest,metrics:point}=d);
    f('App').classList.remove('fxPending');
    f('Apply').disabled=f('Export').disabled=false;
    f('Status').textContent=info.free===info.expectedFree?info.N+' степеней свободы · '+sweep.length+' частот':'Проверьте стыки · есть свободные детали';
    f('Status').className=info.free===info.expectedFree?'good':'warn';
    show();updateMetrics();paint()
   };
   worker.postMessage({ticket,job,options:settings,hz,compare:f('Compare14').value})
  }catch(e){fail(e.message)}
 }
 function changed(e){
  clearTimeout(deadline);dirty=true;f('Apply').disabled=f('Export').disabled=true;
  f('App').classList.add('fxPending');
  if(e?.target.valueAsNumber>0){
   if(e.target===f('driverMass'))f('totalKg').value=0;
   if(e.target===f('totalKg'))f('driverMass').value=0;
  }
  for(const [id] of controls){
   if(!f(id).validity.valid){fail('Проверьте поля параметров сборки.');return}
   settings[id]=f(id).valueAsNumber
  }
  settings.quality=+f('Precision').value;f('Status').textContent='Параметры изменены…';
  deadline=setTimeout(run,350)
 }
 for(const [id] of controls)f(id).oninput=changed;
 f('Precision').onchange=f('Compare14').onchange=changed;
 f('Defaults').onclick=()=>{for(const [id] of controls)f(id).value=Flex13.defaults[id];f('Precision').value=1;f('Compare14').value='';changed()};
 f('Apply').onclick=()=>{
  if(dirty||!point||!currentProject())return;
  const next=Flex13.settings(settings);remember();p={...p,flex13:next};dlg.close();selectFreq(hz);render();notify('Свойства шва, масса, крепление и опоры сохранены в проекте.')
 };
 f('Export').onclick=()=>{
  if(!currentProject()||dirty||!point)return;
  const keys=['f','baseline','spl','delta','skin','inside','phase'];
  let header='Гц;Жёсткий SPL дБ;С колебаниями SPL дБ;Разница дБ;Стенки SPL дБ;Динамик и порт с обратной связью SPL дБ;Фаза суммы град';
  if(info.footK>0){keys.push('groundN','maxFootN','footN0','footN1','footN2','footN3');header+=';На основание Н RMS;Макс опора Н RMS;Опора 1 Н RMS;Опора 2 Н RMS;Опора 3 Н RMS;Опора 4 Н RMS'}
  if(info.mass14.stationary>0){keys.push('frameUm','rimUm','mountUm');header+=';Рама мкм;Обод мкм;Ход крепления мкм'}
  if(info.reference){keys.push('massRef','skinRef');header+=';'+(info.reference.kind==='free29'?'Свободный корпус':info.reference.kind==='bare'?'Без массы рамы':'Жёсткое крепление')+' SPL дБ;Стенки сравнения SPL дБ'}
  download(p.project+' · колебания.csv','\ufeff'+header+'\r\n'+sweep.map(t=>keys.map(k=>t[k].toFixed(6).replace('.',',')).join(';')).join('\r\n'),'text/csv;charset=utf-8');
 };
 dlg.addEventListener('close',()=>{
  stopped=true;clearTimeout(deadline);cancelAnimationFrame(raf);observer.disconnect();viewer.dispose();
  if(worker)worker.terminate();if(workerURL)URL.revokeObjectURL(workerURL);
  dlg.classList.remove('flexDialog13')
 },{once:true});
 syncHz();run()
}
$('flex13').onclick=$('wallFlex13').onclick=openFlex13;

;// Tools use the same editors and project as the main window.
function resetExtra14(q){return {...(q.profileSketchR10?{profileSketchR10:null}:{}),basket29:'stamped',contour29:null,profile15:null,coil14:null,flex13:q.flex13?Flex13.resetDriver14(q.flex13):null}}
function updateMeasures14(){
 const state=$('trace14');if(!state)return;
 state.textContent=p.zTrace9?p.zTrace9.name+' · '+p.zTrace9.total+' точек':'Полная кривая в воздухе для подгонки или в коробе для проверки.';
}
function initNavigation14(){
 const host=$('measurePanel14');
 host.innerHTML=group('Динамик · REW','<div id="traceHost14"></div><p id="trace14"></p>')+
 group('Сравнение с расчётом','<div id="compareHost14"></div><p>Сравнивайте при одинаковом напряжении, расстоянии и угле. По одному файлу АЧХ, SPL и импеданса сохраняется с каждым модулем проекта.</p>');

 for(const [id,title,parent] of [['zGraph9','Импеданс и подгонка','traceHost14'],['measure','Наложить SPL или импеданс','compareHost14'],['checkModel','Сверка с исходным файлом','compareHost14']]){
  const b=$(id);b.textContent=title;b.classList.add('full');$(parent).append(b)
 }
 const b=document.createElement('button');b.className='outline';b.id='graphMeasure14';b.textContent='Замеры';
 b.onclick=()=>jump14('measure');new MutationObserver(()=>b.classList.toggle('on',measure.classList.contains('on'))).observe(measure,{attributes:true,attributeFilter:['class']});$('compare').after(b);updateMeasures14();
 $('findTools14').onclick=toolbox14;
 document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.code==='KeyK'&&!document.querySelector('dialog[open]')){e.preventDefault();toolbox14()}});
}
function jump14(t,k){
 if(t==='speaker')openDriver9(k);
 else{changeTab(t);if(k)switchPanel10(k)}
 $('tabs').scrollIntoView({block:'nearest'});
}
function toolbox14(){
 const groups=[
