  const id=+e.target.closest('[data-pipe28]')?.dataset.pipe28;if(!id)return;
  const i=p.ports20.findIndex(t=>t.tubeId28===id);
  if(i>=0)$('model3d').risTube20(i);
  cameraPR25(p.portWall26)
 }
}
function syncPort(){
 syncRoute26();
 if(!p.vent)return;
 if($('songPulse13')&&multi20(p))$('songPulse13').hidden=true;
 syncElbow();syncPortTools();BellUI29.sync();
 if($('v_pl'))$('v_pl').max=round(shape29.active(p)?(port().localD-p.t):p.bend?Math.min(5000,Dock26.length(p)+Elbow29.frame(p).H-3*p.t-p.sh):Dock26.length(p)-p.t);
 if($('v_ph29')&&document.activeElement!==$('v_ph29'))$('v_ph29').value=+Tube29.height(p).toFixed(2);
 if($('round29'))$('round29').disabled=!Tube29.oval(p);
 if($('ovaSection29')){
   const b=port(),info=$('ovaSection29');
   info.textContent=(Tube29.oval(p)?'Эллипс':'Круг')+' · '+fmt(b.a/100,2)+' см² · вырез '+Bell29.text(p,x=>fmt(x,1))+' мм.'+
     (Bell29.on(p)?'':Tube29.oval(p)?' Стенка 3 мм на осях. Поправка торцов — оценка. Проверьте Fb по импедансу.':' Стенка 3 мм.')
 }
 for(let k of ['pd','pl','sw','sh','px','py','ribH','ribT','ribX','ribX2','y']){
  const el=$('v_'+k);if(el&&document.activeElement!==el)el.value=round(p[k])
 }
 if(!$('ribCard')||!p.slot)return;
 const b=port(),r=rigidity,a=portRibLayout(p),two=a.n===2;
 if(b.fin18&&$('ribBtn'))$('ribBtn').textContent='Редактор пластин · '+p.fins18.length;
 const label=a.horizontal?'левой стенки':p.side22?'крышки':'полки';
 $('ribCard').innerHTML='<div class="row"><span>Проход'+(b.fin18?' min':'')+'</span><div class="push"></div><b>'+fmt((b.fin18?.minArea??b.a)/100,2)+' см²</b></div>'+
 (p.rib?'<div class="row"><span>'+(two?'Два ребра':'Ребро')+'</span><div class="push"></div>−'+fmt(b.blocked/100,2)+' см²</div><div class="row"><span>Жёсткость '+label+'</span><div class="push"></div><b>× '+fmt(r?.ratio,2)+'</b></div>'+
 '<small>Просветы '+a.clear.map(x=>fmt(x,1)).join(' / ')+' мм</small><br>':'')+
 (p.floor||p.side22?'<small>Щель '+fmt(p.sw,1)+' × '+fmt(p.sh,1)+' мм</small>':'');
 if($('ribFit29')){
  const full=p.ribH===a.reach,el=$('ribFit29'),button=$('joinRib');
  el.classList.toggle('warn',!full);
  el.textContent=(full?(a.horizontal?'Во всю ширину щели':'Во всю высоту щели'):'Сохранён неполный вылет')+' · '+fmt(p.ribH,1)+' мм';
  if(button){button.hidden=full;button.textContent='Подогнать под щель'}
 }
 else if($('joinRib'))$('joinRib').textContent=p.ribH===a.reach?(two?'Укоротить рёбра':'Укоротить ребро'):(a.horizontal?'До правой стенки':b.ribUp?'До дна и задней стенки':'Довести до дна')
}
function heatmap(a,peak){
 const c=document.createElement('canvas');c.width=51;c.height=25;
 const ctx=c.getContext('2d');
 for(let i=0;i<a.length;i++){ctx.fillStyle='hsl('+(211-205*a[i]/peak)+' 78% 53%)';ctx.fillRect(i%51,24-Math.floor(i/51),1,1)}
 return '<img src="'+c.toDataURL()+'" alt="Карта прогиба">'
}
function stiffnessDetail(){
 const d=rigidity;if(!d)return '<p>Задайте щелевой канал с полкой длиннее толщины фасада.</p>';
 const b=port(),a=d.bare,k=d.braced,m=Math.max(a.peak,k.peak),surface=d.horizontal?(p.side22==='right'?'перегородки':'левой стенки'):p.side22?'участка крышки':'полки';
 return (p.bend?'<p>Расчёт полки без учёта сцепления с доской после поворота.</p>':'')+'<h3>Прогиб '+surface+' при перепаде 100 Па</h3><div class="heat"><div>Без рёбер'+heatmap(a.map,m)+'</div><div>Текущий вариант'+heatmap(k.map,m)+'</div></div><p>Фасад внизу. Слева направо — '+(d.horizontal?'от верха к низу стенки':'по ширине полки')+'. Общая шкала от синего (0) до красного ('+fmt(m,2)+' мкм).</p>'+
 table(['Показатель','Без рёбер','Сейчас'],[
 ['Чистое сечение, см²',fmt(p.sw*p.sh/100,2),fmt(b.a/100,2)],
 ['Пик прогиба, мкм',fmt(a.peak,3),fmt(k.peak,3)],['Средний прогиб, мкм',fmt(a.avg,3),fmt(k.avg,3)],
 ['Жёсткость F / средний прогиб, Н/мм',fmt(a.stiff/1000),fmt(k.stiff/1000)],
 ['Продольная EI, Н·м²',fmt(d.EIbase,2),fmt(d.EI,2)],
 ['Изменение жёсткости','× 1','× '+fmt(d.ratio,3)]])+
 (d.count?'<p>Положение от '+(d.horizontal?'верха':'левого края')+' щели — '+d.positions.map(x=>fmt(x,2)).join(' и ')+' мм. Вылет '+fmt(p.ribH,1)+' из '+fmt(d.reach,1)+' мм. '+(d.split?'Учтена опора на противоположную стенку с поправкой на её податливость.':'Свободные концы не опираются на противоположную стенку.')+'</p>':'')+
 '<p>Статическая нагрузка задана отдельно от громкости. Модель '+surface+' шириной '+fmt(d.span,1)+' мм предполагает шарнирные боковые кромки, защемление у фасада и свободный задний край. Модуль упругости '+fmt(p.elastic,2)+' ГПа, ν = '+fmt(p.nu,2)+'. Склейка идеальная.</p>'+
 '<p>Метод Ритца, 36 функций. Жёсткость пластины D = Et³/[12(1−ν²)]. Для продольного изгиба учтены сечения всех рёбер и общей панели. Податливость клея, вибрации и анизотропия фанеры не рассчитаны. '+(Math.min(d.span,d.length??p.pl-p.t)<10*p.t?'При короткой или толстой панели точность ниже.':'')+'</p>'+
 '<p><a target="_blank" rel="noopener" href="https://web.eng.fiu.edu/LEVY/images/Stanford-ME%20Courses/ME241-ME241A-Theory%20of%20Plates%26Shells-Steele-Mallett.pdf">Энергия изгиба пластины</a> · <a target="_blank" rel="noopener" href="https://www.imperial.ac.uk/media/imperial-college/faculty-of-engineering/mechanical-engineering/public/DandF-A4-PRINT-TEXT.pdf">Изгиб составных сечений</a></p>'
}
function portReport(){
 if(!p.slot||!p.rib||!result)return '';
 const b=port(),bare=simulate({...working(p),rib:false}),a=portRibLayout(p);
 const closed=result.gap13?.blocked;
 const tuning=closed?['ЗЯ · Fc, Гц',fmt(bare.fc,2),fmt(result.fc,2)]:['Fb, Гц',fmt(bare.fb,2),fmt(result.fb,2)];
 return table(['Влияние рёбер','Без рёбер',a.n===2?'Два ребра':'Одно ребро'],[['Сечение, см²',fmt(p.sw*p.sh/100,2),fmt(b.a/100,2)],tuning,['Скорость, пик м/с',fmt(Math.max(...bare.rows.map(v=>v.air)),2),fmt(peak('air').air,2)]])+
 '<p>Занято '+fmt(b.blocked/100,2)+' см². Просветы '+(a.horizontal?'сверху вниз':'слева направо')+' — '+a.clear.map(x=>fmt(x,2)).join(' / ')+' мм.</p><p>'+
 (closed?'В обоих вариантах выход закрыт.':b.split?'Каналы площадью '+b.areas.map(x=>fmt(x/100,2)).join(' / ')+' см² работают параллельно. Показана наибольшая из скоростей. Взаимное влияние устьев не учтено.':'Поток проходит и за свободным краем. Из площади щели вычтена сумма сечений рёбер. Поправка по равновеликому диаметру приближённая.')+' Вытеснение считается один раз по наружному объёму канала.</p>'
}

// Separate measured thermal effects from purely geometric clearance.
let cooling=null;
function working(q,info){
 let factor=1;
 if(q.thermal==='rise')factor=temperatureFactor(q);
 if(q.thermal==='hot'&&q.hotRe>0)factor=q.hotRe/q.re;
 if(q.thermal==='pair'&&q.reA>0&&q.reB>0&&q.gapA!==q.gapB){
  const u=clamp(((info||ventClearance(q)).gap-q.gapA)/(q.gapB-q.gapA),0,1);
  factor=(q.reA+u*(q.reB-q.reA))/q.re
 }
 if(q.shape29&&shape29.active(q)){
  const a=shape29.calc(q);
  if(!a)throw Error('Проверьте толщину стенок и габариты полости.');
  q={...q,airShapeLitres29:a.L,apertures29:shape29.mountingData(q),portReach29:q.vent?shape29.portReach(q,portGeometry(q)):null,liningAir29:q.foam20?foamShape29.layout(q):null}
 }
 return acousticPair({...q,re:q.re*factor,qes:motorQes(q,factor),brace:q.brace+((q.fold||q.bp22)?0:ribLitres(q))})
}
function clearanceWarning(){
 return cooling.minGap<=0||cooling.minGap<p.ventMin||cooling.ratio!==null&&cooling.ratio<1
}
function coolingEditor(){
 return group('Зазор за керном',grid('ventDia ventMin')+'<p>Укажите диаметр осевого отверстия и минимальный зазор по паспорту. Ноль — неизвестно.</p><div id="coolData"></div><button id="gapView" class="outline full">Показать зазор на модели</button>')+
 group('Нагрев катушки','<select id="thermal" style="width:100%"><option value="cold">При температуре замера</option><option value="rise">По температуре катушки</option><option value="hot">Измеренное Re</option><option value="pair">Два замера Re при разных зазорах</option></select><div class="portGrid">'+
 (p.thermal==='cold'||p.thermal==='rise'?grid('measureTemp coilTemp')+'<div id="coilInfo"></div><button id="tempReset" class="outline full">Вернуть температуру замера</button><p>Введите температуру катушки в момент измерения Re и T/S, затем её рабочую температуру. '+(p.coil14?.material==='al'?'Алюминий.':p.coil14?.material==='cu'?'Медь, коэффициент Klippel.':'По умолчанию медь.')+' Если катушка остыла до комнатной температуры, укажите температуру комнаты при замере.</p>':p.thermal==='hot'?grid('measureTemp hotRe')+'<p>Сопротивление постоянному току при рабочей температуре без кабелей.</p>':p.thermal==='pair'?grid('measureTemp')+grid('gapA reA gapB reB')+'<p>Измерьте при одинаковом сигнале, времени и температуре воздуха. Между точками — линейная интерполяция по осевому зазору, за ними — ближайшее значение.</p>':'<p>Пока нет данных о нагреве, расстояние само по себе не меняет параметры катушки.</p>')+
 '</div><div id="effective"></div><button class="outline full" id="thermalGraph">Сравнить SPL с исходным</button><p id="thermalDelta"></p><button id="whyCooling" class="full">Методика и ограничения</button>')
}
function syncCooling(){
 if(!cooling)return;
 const q=working({...p,isobaric:'single'},cooling),c=cooling;
 motorReadout(p,q);
 view.coolGap=Math.max(0,c.gap);view.coolWarn=clearanceWarning();
 $('coolBtn').classList.toggle('warnGap',view.coolWarn);
 $('coolBtn').innerHTML='Керн · '+fmt(c.minGap,1)+' мм'+(p.thermal!=='cold'?'<span> · Re '+fmt(q.re,3)+' Ом</span>':'');
 $('coolBtn').title=c.obstacle+' · нажмите для проверки охлаждения';
 if($('coilInfo')){
  const dt=p.coilTemp-p.measureTemp,sgn=dt>0?'+':'';
  $('thermal').value=p.thermal;
  $('coilInfo').textContent='ΔT '+sgn+fmt(dt,1)+' °C · '+(Math.abs(dt)<1e-8?'Re без изменения':'Re '+sgn+fmt(100*(temperatureFactor(p)-1),2)+' %');
  $('tempReset').disabled=dt===0;
 }
 if($('coolData')){
 $('coolData').innerHTML='<p class="'+(view.coolWarn?'bad':'')+'"><b>'+esc(c.obstacle)+'</b><br>По оси '+fmt(c.gap,2)+' мм · минимум '+fmt(c.minGap,2)+' мм</p>'+
 (p.ventDia?'<p>Отверстие '+fmt(c.ventArea,1)+' мм² · оценка выхода '+fmt(c.area,1)+' мм²'+(p.ventMin?' · ниже минимума '+fmt(100*c.coverage,1)+' %':'')+'</p>':'')+
 (view.coolWarn?'<p class="bad">Проверьте свободный выход воздуха.</p>':'');
 const invalid=p.thermal==='pair'&&(!p.reA||!p.reB||p.gapA===p.gapB)||p.thermal==='hot'&&!p.hotRe;
 $('effective').innerHTML=(isPair(p)?'<p>Re одной головки. Для пары принят одинаковый нагрев. Сверьте зазоры у обоих магнитов.</p>':'')+(invalid?'<p class="warn">Укажите положительные Re и разные зазоры. Сейчас используется базовое Re.</p>':'')+
 '<p class="note">Re '+fmt(p.re,3)+' → <b>'+fmt(q.re,3)+' Ом</b><br>Qes '+fmt(p.qes,3)+' → '+fmt(q.qes,3)+'<br>Qts '+fmt(1/(1/p.qes+1/p.qms),3)+' → '+fmt(1/(1/q.qes+1/p.qms),3)+'</p>'
 }
}
function toggleCooling(){
 tab='speaker';driverTab9='cool';editor();view.cool=true;sheet='model';view.exploded=false;view.draw=false;
 if(p.fold){view.lid=false;foldedScene.top()}else{xray=true;scene.reset();scene.xray(true)}
 display();syncCooling()
}
function solveModel(q,g){
 if(q.bp22)return bp22Solve(q);
 if(q.fold){
 if(g.error)throw RangeError(g.error);
 const r=simulateLine(q,g);
 r.limitHz=Math.min(r.limitHz,q.speed*500/(q.h-2*q.t));
 for(const a of r.rows)a.lineZ/=1000;
 return r
 }
 if(hasTwin21(q)&&twinProblem21(q))throw new RangeError(twinProblem21(q));return q.horn?(q.s2>=q.s1?simulateHorn(q):null):simulate(q)
}
function updateColdCurve(){
 if(!ref?.thermal||!result)return;
 const magOnly=!!ref.magOnly,q={...p,blMode:'baseline',thermal:magOnly?p.thermal:'cold'};
 ref={thermal:true,magOnly,p:q,r:solveModel(working(q),geometry)};
 if(magOnly){$('keyOld').textContent='Исходный BL · при том же Re';$('keyOld').title='Сравнение влияния только магнитной системы';return}
 $('keyOld').textContent='Замер · '+fmt(p.measureTemp,1)+' °C · '+fmt(acousticPair(p).re,3)+' Ом';$('keyOld').title='Тот же короб с исходными Re и BL'
}
function updateThermalDelta(){
 const d=$('thermalDelta');if(!d)return;
 d.textContent=ref?.thermal&&result?'ΔSPL на '+fmt(freq,1)+' Гц = '+fmt(valueAt(result,'spl')-valueAt(ref.r,'spl'),2)+' дБ. Обе кривые следуют за геометрией.':''
}
function bindCooling(){
 $('gapView').onclick=toggleCooling;$('thermal').value=p.thermal;
 const resetTemp=()=>replace({...p,thermal:'cold',coilTemp:p.measureTemp});
 if($('tempReset'))$('tempReset').onclick=resetTemp;
 $('thermal').onchange=e=>e.target.value==='cold'?resetTemp():replace({...p,thermal:e.target.value,coilTemp:['hot','pair'].includes(p.thermal)?p.measureTemp:p.coilTemp});
 $('thermalGraph').onclick=()=>{
 if(!result)return notify('Сначала исправьте геометрию.');
 ref={thermal:true};updateColdCurve();updateThermalDelta();
 $('compare').textContent='Снять сравнение';$('compare').classList.add('on');$('keyOld').hidden=false;

 setCurve('spl');notify('Синяя линия показывает исходные Re и BL при температуре замера.')
 };
