 if(multi20(p)){
  const issue=portProblem20(p);
  if(!issue&&closeMouths28(p))add('Устья труб расположены близко. Проверьте зазор и настройку по замеру. Взаимная нагрузка в модели не учтена.','warn');
  if(issue)add(issue);
  else for(const t of tubes20(p))if(duct28(p,t).length-p.t-t.pl<Tube29.major(t))add('Зазор за трубой №'+t.tubeId28+' меньше '+(Tube29.oval(t)?'большой оси':'диаметра')+'. Проверьте свободный выход.','warn')
 }
 if(p.slot&&p.vent&&p.fins18?.length){const b=portGeometry(p);if(b.finError18)add('Перегородки щели. '+b.finError18);if(b.fin18&&b.fin18.minArea<.5*b.a)add('Пластины перекрывают больше половины сечения. Проверьте поток и сходимость по сетке.','warn')}
 if(p.horn&&p.s2<p.s1)add('Устье должно быть не меньше горла.');
 if(p.horn&&Math.sqrt(p.s1*400/Math.PI)>p.diam)add('Горло шире фланца. Проверьте переходную камеру.','warn');
 if(!result){if(!geometry?.error)add(p.fold?'Проверьте объём первого хода, вытеснение и массу динамика.':p.horn?'Проверьте объём задней камеры, сечения и массу подвижной системы.':'Проверьте объём, стенки, вытеснение и размер порта.')}
 else{
 if(p.horn&&result.compression>4)add('Высокое отношение Sd/S1. Возможна нелинейная компрессия.','warn');
 const ex=peak('exc'),air=peak('air'),pw=peak('power');
 if(p.xmax&&ex.exc>p.xmax)add('Превышен Xmax. Ход '+fmt(ex.exc)+' мм на '+fmt(ex.f)+' Гц. Проверьте ФВЧ и напряжение.','warn');
 if((p.vent||p.fold)&&air.air>p.airlimit)add('Пик по тракту '+fmt(air.air)+' м/с на '+fmt(air.f)+' Гц. Возможен шум потока.','warn');
 if(p.pe&&pw.power>pairPe(p))add('Расчётное рассеяние на Re превышает Pe. Уточните режим сигнала.','warn');
 }
 if(!p.xmax||!p.pe)add('Укажите Xmax и Pe для оценки перегрузки.','warn');
 if(!p.cut)add('Диаметр выреза не задан. Уточните перед раскроем.','warn');
 if(p.est.startsWith('Проверьте оценки'))add(p.est,'warn');
 if(p.lp>0&&p.hp>=p.lp)add('ФВЧ задан не ниже ФНЧ. Проверьте полосу.','warn');
 if(p.tsData?.warning)add('Замер T/S. '+p.tsData.warning,'warn');
 motorWarnings(p,add);addRibWarnings(list,p);
 if(p.vent&&song13?.message)list.push({song13:true,level:'warn',s:song13.message});return list
}
function showPage(k,scroll=false){
 if(page!==k)GuideMotion40.cancel();
 if(k==='layout'&&scroll){$('drawingTab').click();d21Jump('d21cuts');return}
 if(scroll)focusDetail20();
 page=k;all('#detailTabs button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));details();
 if(scroll)$('detailTabs').scrollIntoView({block:'center',behavior:'smooth'})
}
all('#detailTabs button').forEach(b=>b.onclick=()=>showPage(b.dataset.page));
$('check').onclick=()=>showPage('report',true);
const table=(heads,rows)=>'<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
// The band-pass page deliberately uses its own peak-connected band.
function cutoffView28(r){
 if(!r?.rows?.length||r.bp22)return null;
 const messages={
   F3_OPEN_LOW:"АЧХ уже на пороге или выше у левой границы. Нижний F3 вне подтверждённого диапазона. Повторный подъём после провала его не заменяет.",
   F3_NOT_REACHED:"В диапазоне расчёта нет восходящего пересечения −3,01 дБ. Проверьте полосу и фильтры.",
   F3_SPLIT:"Выше порога есть несколько участков. Указан нижний F3 первого участка. Проверьте провалы на АЧХ.",
   F3_OUTSIDE_MODEL:"Пересечение выше оценочной границы модели. Частота приведена для справки.",
 };
 const limit=p.vent&&!r.gap13?.blocked&&!p.slot&&!multi20(p)&&p.pl>0?
   Math.min(r.limitHz,p.speed*250/p.pl):r.limitHz;
 const notes=TransducerSI.cutoffWarnings(r.rows,r.f3,limit).map(k=>messages[k]);
 const hz=Number.isFinite(r.f3)?fmt(r.f3,2)+' Гц':'—';
 const grid=fmt(r.rows[0].f,1)+' – '+fmt(r.rows.at(-1).f,1)+' Гц';
 const body='<p><b>F3 · '+hz+'</b></p><p>F3 — первый подъём через −3,01 дБ относительно расчётной полки 0 дБ с учётом ФВЧ и ФНЧ.</p>'+
   '<p><span>Сетка расчёта</span> · '+grid+'</p>'+
   notes.map(x=>'<p class="warn">'+x+'</p>').join('')+
   '<p>Fb показывает настройку, Fc — резонанс закрытого ящика. Эти частоты могут сильно отличаться от F3.</p><p>Пик, среднее в выбранной полосе и отклик среды имеют другие опорные уровни. Масштаб графика на F3 не влияет.</p>';
 return {notes,body}
}
function details(){
 const r=result,b=port(),ax=p.w-2*p.t,ay=p.h-2*p.t,az=p.d-2*p.t;
 const errors=issues.map((o,i)=>'<div class="fixLine"><div><b class="'+o.level+'">'+(o.level==='bad'?'Ошибка. ':'Внимание. ')+'</b>'+esc(o.s)+'</div><button class="outline" data-fix="'+i+'">'+(o.song13?'Подробнее и как исправить':'Исправить')+'</button></div>').join('');
 if(p.bp22)return bp22Details(errors);
 let s='';
 if(page==='stiff')s=riserPanel()+stiffnessDetail();
 else if(p.fold&&page!=='limits')s=foldPage(errors);
 else if(page==='report'){
 s=(errors||'<p><b class="good">Пересечений и превышений заданных пределов не найдено.</b> На 10–1000 Гц, при '+fmt(p.volts,2)+' В RMS.</p>')+
 (r?fillReport(p,r)+'<p>Внутри '+fmt(r.gross,2)+' л. Вычтено '+fmt(driverLitres21(p),2)+' л на головки, '+fmt(p.brace+ribLitres(p),2)+' л на распорки'+(p.activePR25?' и '+fmt(r.prLitres,2)+' л на ПИ':p.vent?' и '+fmt(r.portLitres,2)+' л на канал':'')+'. Полезный объём <b>'+fmt(r.net,2)+' л</b>.</p>':'')+
 '<p>Зазор за магнитом '+fmt(cooling.minGap)+' мм'+(p.vent?(p.bend?' · у выхода Г-порта ':' · за портом ')+fmt(port().topGap)+' мм · между фланцем и каналом '+fmt(clearance())+' мм':'')+'.</p>'+
 '<p>'+esc(p.source)+' · '+esc(p.name)+'. '+esc(p.est)+'</p>';
 }else if(page==='layout'){
 s=parts()+'<button id="print" class="outline full">Печать проекта и раскроя</button>';
 }else if(page==='limits'&&r){
 const a=peak('exc'),v=peak('air'),w=peak('power'),limits=[['Ход',a.exc,p.xmax,a.f,'мм'],...(p.activePR25?[['Ход ПИ',peak('prExc').prExc,p.pr25.x,peak('prExc').f,'мм']]:[]),...(p.vent||p.fold?[['Поток',v.air,p.airlimit,v.f,'м/с']]:[]),['Нагрев Re',w.power,pairPe(p),w.f,'Вт']];
 const limit=Math.min(...limits.map(([label,val,max])=>!max?Infinity:label==='Нагрев Re'?Math.sqrt(max/val):max/val))*p.volts;
 s=table(['Пик 10–1000 Гц','Значение','Частота','Ориентир'],limits.map(([label,val,max,f,u])=>[label,fmt(val)+' '+u,fmt(f)+' Гц',max||'—']))+
 '<p>До первого из заданных порогов при синусоидальном свипе <b>'+fmt(limit,2)+' В RMS</b>. Это линейная оценка. Pe и шум порта зависят от сигнала, охлаждения и скругления кромок.</p>';
 }else if(page==='modes'){
 s=table(['Первая осевая мода','Частота','Связь с центром динамика'],[['Ширина',ax,p.x-p.t],['Высота',ay,p.y-p.t],['Глубина',az,0]].map(([label,L,pos])=>[label,fmt(p.speed*500/L)+' Гц',fmt(Math.abs(Math.cos(Math.PI*pos/L))*100,0)+' %']))+
 '<p>Приближение пустой жёсткой полости. Связь точечного источника с модой равна |cos(πx/L)|. Ноль соответствует узлу, 100 % — пучности. Это не уровень звука. Моды не добавляются к АЧХ.</p>';
 }else if(p.activePR25&&r&&(page==='port'||page==='technical')){
  const a=p.pr25;s=table(['Пассивный излучатель · '+a.n+' шт.','Значение'],[['Настройка системы',fmt(r.fb,2)+' Гц'],['Резонанс ПИ с грузом вне короба',fmt(r.pr25.fp,2)+' Гц'],['Масса каждого ПИ с грузом',fmt(a.m+a.add)+' г'],['Потери Rms',fmt(r.pr25.R,3)+' кг/с'],['Ход одного ПИ на '+fmt(freq,1)+' Гц',fmt(valueAt(r,'prExc'),2)+' мм'],...a.spots.map((v,i)=>[PR25.names[v.face]+' · ПИ '+(i+1),fmt(r.pr25.paths[i],3)+' м'])])+'<p>Fb = √((1/Cms + N·Sd²/Cab)/(Mms + груз))/(2π). Значения в СИ. Cab = Vэфф/(ρc²). АЧХ — сумма комплексных давлений поршней в опоре 2π. Утечка влияет на давление в камере, прямого излучения утечки нет. Реальная дифракция и экранирование не рассчитываются.</p>';
 }else if(page==='port'&&r&&p.horn){
 s=table(['Рупор · '+(p.profile==='exp'?'экспонента':'конус'),'Результат'],[['Диаметры горла и устья',fmt(r.throatDiam)+' / '+fmt(r.mouthDiam)+' мм'],['Сжатие Sd/S1',fmt(r.compression,2)],['Объём канала',fmt(r.hornLitres,2)+' л'],['Объём горловой камеры',fmt(p.vtc,3)+' л'],['Частота среза профиля',r.hornCutoff?fmt(r.hornCutoff,2)+' Гц':'—'],['Пик скорости в горле',fmt(peak('throatAir').throatAir,2)+' м/с'],['Пик скорости в устье',fmt(peak('air').air,2)+' м/с'],['Пик акустической мощности',fmt(peak('acoustic').acoustic,2)+' Вт'],['Ориентировочная граница 1D',fmt(r.limitHz,2)+' Гц']])+
 '<p>Рупор вынесен перед фасадом. Габариты и раскрой относятся к задней камере. Расстояние до слушателя отсчитывается от устья. При перемещении всего узла акустическая ось следует за ним.</p><button id="hornAbout" class="outline full">Методика и ввод Hornresp</button>';
 }else if(page==='port'&&r&&p.vent&&!multi20(p)){
 const L=b.leff;
 if(b.gap13?.blocked)s=portNote10(r)+volumeReport(p,b,r)+elbowReport(p);
 else s=portNote10(r)+volumeReport(p,b,r)+elbowReport(p)+bevelReport(p,b,r)+compareRiser()+table(['Параметр канала','Результат'],[[b.fin18?'Проход min':'Сечение',fmt((b.fin18?.minArea??b.a)/100,2)+' см²'],[b.fin18?'Диаметр исходного канала по площади':'Равновеликий диаметр',fmt(b.eq)+' мм'],['Эффективная длина',fmt(L)+' мм'],['Продольный резонанс ≈ c / 2Lэфф',fmt(p.speed*500/L)+' Гц'],['Длина волны на Fb',fmt(p.speed/r.fb,2)+' м'],['Пиковая скорость',fmt(peak('air').air)+' м/с']])+
 '<p>Для заданной длины и чистого объёма используется резонатор Гельмгольца. Для обратного расчёта нажмите «Подобрать размеры». Оценка продольного резонанса приближённая. Для щели поправка по равновеликому кругу.</p>';
 }else if(page==='technical'&&r){
 s='<p>Fs '+fmt(p.fs,2)+' Гц · Qts '+fmt(r.qts,3)+' · Mms '+fmt(r.mms)+' г · Cms '+fmt(r.cms,4)+' мм/Н · BL '+fmt(r.bl,2)+' Тл·м'+(!p.vent?(p.horn?' · Qtc задней камеры без рупора ':' · Qtc ')+fmt(r.qtc,3):'')+'.</p><p>Путь от '+(p.horn?'устья ':'динамика ')+fmt(r.rDriver,4)+' м'+(multi20(p)?[...r.ports20].sort((a,b)=>a.tubeId28-b.tubeId28).map(a=>', от трубы №'+a.tubeId28+' '+fmt(a.r,4)+' м').join(''):p.vent?', от порта '+fmt(r.rPort,4)+' м':'')+'. Граница применимости около '+fmt(r.limitHz,0)+' Гц. Около неё и выше расчёт менее надёжен.</p><p>0 дБ соответствует '+fmt(r.refSpl,2)+' дБ SPL в полупространстве на '+fmt(p.dist,2)+' м при '+fmt(p.volts,2)+' В. F3 — первое восходящее пересечение −3,01 дБ с фильтрами. Прочерк означает отсутствие такого пересечения.</p><button class="outline full" id="method">Методика и ограничения</button>';
 }else s=errors||'<p>Выберите фазоинвертор для расчёта порта.</p>';
 if(multi20(p)&&page==='port')s=portsReport20(p,r)||errors;
 if(multi20(p)&&page==='report')s+=portsReport20(p,r);
 if(page==='port'&&p.vent&&p.rib&&r)s=portReport()+s;
 if(page==='port'&&isElbow(p)&&r)s='<details class="height13" id="compareHeight13"><summary>Сравнить высоту подъёма Г-порта</summary><div></div></details>'+s;
 if(page==='port'&&p.vent&&r&&song13&&!b.gap13?.blocked)s='<section id="songPort13">'+advicePanel14(song13)+Song13.html(song13)+'</section>'+s;
 if(page==='report'&&hasTwin21(p))s+='<p>Одинаковые головки × '+Drivers29.count(p)+' · '+(Drivers29.distributed(p)?Drivers29.all(p).map((d,i)=>'№'+(i+1)+' '+PR25.names[DW29.key(d)]).join(', ')+' · ':'')+Drivers29.description(p)+'. Ход для одной, мощность суммарная. Давление рассчитано по отдельным поршням в общей камере. Взаимная нагрузка излучателей и различия охлаждения не моделируются. У сложения фаз вклад головок общий.</p>';if(page==='report'&&r?.foamCalc20){const f=r.foamCalc20;s+='<p>Оклейка · '+fmt(f.area,3)+' м². Полный объём слоя '+fmt(f.volume,2)+' л, вычет из Vb '+fmt(f.solid,3)+' л. Оценка для открытых пор. См. «Оклейка» для допущений и источника.</p>'}
 if(page==='report'&&p.stiffeners.length)s+='<p>Рёбра стенок · '+p.stiffeners.length+' шт. · дополнительно вычтено '+fmt(ribLitres(p),3)+' л.</p>';
 if(page==='report'&&r?.rows?.length){
   const info=cutoffView28(r);
   if(info?.notes.length)s+='<aside id="cutoffReport28">'+info.body+'</aside>'
 }
 $('detail').innerHTML=s;
 if(page==='report')markerControls15();
 if($('pickAdvice14'))$('pickAdvice14').onclick=openAdvice14;
 const more=$('compareHeight13');
 if(more)more.ontoggle=()=>{if(more.open&&more.isConnected&&!more.lastElementChild.children.length)more.lastElementChild.innerHTML=compareHeight13()};
 all('#detail [data-fix]').forEach(b=>b.onclick=()=>applyCorrection(issues[+b.dataset.fix]));if($('foldHelp'))$('foldHelp').onclick=p.free?customHelp:explainFold;if($('hornAbout'))$('hornAbout').onclick=hornHelp;if($('print'))$('print').onclick=()=>window.print();if($('method'))$('method').onclick=p.horn?hornHelp:help
}
function valueAt(r,k,hz=freq){
 if(r?.at28&&(k==='spl'||k==='phase'||k==='db'))return r.at28(clamp(hz,10,1000))[k];
 const u=clamp(Math.log10(hz/10)*256,0,512),i=Math.min(511,Math.floor(u)),a=r.rows[i][k],b=r.rows[i+1][k];
 return k==='phase'&&Math.abs(b-a)>180?(u-i<.5?a:b):a+(b-a)*(u-i)
}
function livePhase28(){
 const el=$('live28');if(!el)return;
 const hz=clamp(+freq,10,1000),sample=result?.at28?.(hz),v=sample?.waves28?.find(a=>a.id===p.tubeId28);
 el.textContent=v?(hz>=result.limitHz?'Вне полосы · ':'')+n18(hz,1)+' Гц  ·  №'+v.id+'  '+n18(v.phase,1)+'°  ·  Сумма  '+n18(sample.phase,1)+'°':'Проверьте размеры и зазоры';
}
function updateTone(){
 livePhase28();
 bp22Readout();
 if(tab==='signal')updateSignal21();
 updateThermalDelta();if(sheet==='walls')refreshWalls();syncBoxStats10();
 Analysis29.paint();
 const v=k=>result?valueAt(result,k):null;
 $('live').innerHTML='<div>SPL &nbsp;<strong>'+fmt(v('spl'),2)+' <small>дБ</small></strong></div><div>Импеданс &nbsp;<b>'+fmt(v('z'),2)+' Ом</b></div>';
 const meter=(name,val,u,max)=>'<div class="meter"><div class="row">'+name+'<div class="push"></div><b class="'+(max&&val>max?'excess':'')+'">'+fmt(val,2)+' '+u+'</b>'+(max?' / '+fmt(max)+' '+u:'')+'</div><div class="track"><div class="'+(max&&val>max?'excess':'')+'" style="width:'+(max?clamp(100*val/max,0,100):0)+'%"></div></div></div>';
 $('bars').innerHTML=meter('Ход · Xpeak',v('exc'),'мм',p.xmax)+(p.activePR25?meter('ПИ · Xpeak',v('prExc'),'мм',p.pr25.x):p.horn?meter('Устье / пик',v('air'),'м/с',result?peak('air').air:null):p.bp22?meter('Пик в портах',v('air'),'м/с',p.airlimit):p.vent||p.fold?meter(p.fold?'Скорость в устье':speedLabel29(result),v('air'),'м/с',p.airlimit):meter('Нагрев Re',v('power'),'Вт',pairPe(p)));
 draw()
}
function selectFreq(v,expand=true){Analysis29.manual(v,expand)}
Analysis29.init();
const graph=$('graph'),ctx=graph.getContext('2d');

let measured=null,probe29=null;
const measure=document.createElement('button');measure.id='measure';measure.className='outline';measure.textContent='Замер';measure.title='Наложить измерение SPL или импеданса';$('compare').after(measure);
const readMeasure=document.createElement('input');readMeasure.type='file';readMeasure.accept='.txt,.frd,.zma,.dat';readMeasure.hidden=true;document.body.append(readMeasure);
measure.onclick=()=>{
 modal('Сравнение с измерением','<p>Загрузите текстовый файл. По одной точке в строке, сначала частота в Гц, затем SPL или относительная АЧХ в дБ, либо модуль импеданса в Ом. Диапазон 10 Гц – 20 кГц. Поддерживаются пробелы, табуляция и точка с запятой. Для CSV с разделителем-запятой используйте десятичную точку. Остальные столбцы игнорируются.</p><p>Для сопоставления SPL задайте те же напряжение, фильтры, расстояние и угол. Кривая накладывается без сглаживания и автоподгонки уровня. Наложение действует до закрытия страницы.</p><button class="primary full" id="loadFull9">Кривая импеданса · подгонка и отклонения</button><div class="grid"><button class="outline" id="loadDb29">АЧХ · дБ</button><button class="outline" id="loadSpl">SPL · FRD / TXT</button><button class="outline" id="loadZ">Импеданс · ZMA</button></div>'+(measured?'<p>'+esc(measured.name)+' · '+measured.pts.length+' точек.</p><button id="removeMeasure" class="full">Снять измерение</button>':''));
 $('loadFull9').onclick=()=>openCurve9(p);
 for(let [id,k] of [['loadDb29','db'],['loadSpl','spl'],['loadZ','z']])$(id).onclick=()=>{readMeasure.dataset.k=k;readMeasure.click()};
 if(measured)$('removeMeasure').onclick=()=>{
 if(!measured.trace9){const data={...p.overlays29};delete data[measured.k];remember();p={...p,overlays29:Object.keys(data).length?data:null}}
 measured=null;measure.classList.remove('on');$('dialog').close();render()}
};
readMeasure.onchange=async()=>{
 const f=readMeasure.files[0],k=readMeasure.dataset.k;readMeasure.value='';if(!f)return;
 try{
 if(f.size>10000000)throw Error('Размер файла превышает 10 МБ.');
 const pts=[],raw=await f.text();
 for(let line of raw.split(/\r?\n/)){
 line=line.trim();if(!/^\+?[\d.]/.test(line))continue;
 const fields=(!line.includes(';')&&/^\+?[0-9.]+\s*,\s*[+-]?[0-9.]+\s*,/.test(line)&&!/^\d+,\d+\s+\d+,\d+/.test(line))?line.split(','):line.split(/[;\s]+/);
 let [x,y]=fields.map(a=>Number(a.trim().replace(',','.')));
 if(!Number.isFinite(y)&&line.split(',').length===2)[x,y]=line.split(',').map(Number);
 if(x>=10&&x<=20000&&Number.isFinite(y)&&Math.abs(y)<1e6&&(k!=='z'||y>=0))pts.push([x,y])
 }
 pts.sort((a,b)=>a[0]-b[0]);if(pts.length<2||pts.at(-1)[0]===pts[0][0])throw Error('Нужны хотя бы две разные частоты от 10 до 20 000 Гц.');
 const source=readOverlays29({...p.overlays29,[k]:{pts,k,name:f.name}});
 remember();p={...p,overlays29:source};measured=source[k];measure.classList.add('on');render();$('band').value=pts.at(-1)[0]>1000?'20000':pts.at(-1)[0]>500?'1000':pts.at(-1)[0]>200?'500':'200';
 $('dialog').close();setCurve(k);if(!Analysis29.state(p,result).locked)cursor29(clamp(freq,pts[0][0],pts.at(-1)[0]));notify('Бирюзовая кривая — замер. Снять кривую можно в «Замерах».')
 }catch(err){$('dialog').close();notify(err.message)}
};
function measuredAt(f){
 const a=measured.pts;if(f<a[0][0]||f>a.at(-1)[0])return null;
 let l=0,h=a.length-1;
 while(h-l>1){let i=(l+h)>>1;if(a[i][0]<f)l=i;else h=i}
 return a[h][0]===a[l][0]?a[h][1]:a[l][1]+(a[h][1]-a[l][1])*Math.log(f/a[l][0])/Math.log(a[h][0]/a[l][0])
}
function cursor29(v,commit=true){
 v=clamp(v,10,+$('band').value);
 if(+$('band').value>1000&&measured?.k===curve){
  const pts=measured.pts;let l=0,h=pts.length;
  while(l<h){let i=(l+h)>>1;if(pts[i][0]<v)l=i+1;else h=i}
  const i=l===0?0:l===pts.length||v-pts[l-1][0]<pts[l][0]-v?l-1:l;
  if(Math.abs(Math.log(v/pts[i][0]))<Math.log(2000)*6/Math.max(180,graph.clientWidth-66))v=pts[i][0];
 }
 if(v>1000){probe29=v;draw()}else Analysis29.manual(v,false,commit)
}
let zoom31=null;
 function axes31(k,auto){
  const z=$('scale31'),slider=$('zDb31');if(!z||!slider)return;
  z.hidden=slider.hidden=k!=='db';
  if(k!=='db')return;
  const fixed=VariantsR2.state(p).axes.db;
  slider.disabled=!!fixed;
  const limit=fixed?.[0]??zoom31??auto,txt=String(limit).replace('-','−')+' дБ';
  slider.value=clamp(limit,-60,-5);slider.title='Нижняя граница АЧХ · '+txt+' · двойной щелчок для авто';
  slider.setAttribute('aria-valuetext',(zoom31==null?'Авто · ':'')+txt);
  $('zAuto31').setAttribute('aria-pressed',!fixed&&zoom31==null);$('z20_31').setAttribute('aria-pressed',!fixed&&zoom31===-20);
  $('z20_31').textContent='−20 дБ';
 }
 function graphPos(e){
 const rect=graph.getBoundingClientRect();cursor29(10*(+$('band').value/10)**clamp((e.clientX-rect.left-48)/(rect.width-66),0,1),false)
}
graph.addEventListener('lostpointercapture',Analysis29.finish);
graph.onpointerdown=e=>{graph.setPointerCapture(e.pointerId);graphPos(e)};
graph.onpointermove=e=>{if(graph.hasPointerCapture(e.pointerId))graphPos(e)};
graph.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();(()=>{const v=probe29??freq,inc=e.key==='ArrowRight';
 if(measured?.k===curve&&+$('band').value>1000){
 const pts=measured.pts,pt=inc?pts.find(z=>z[0]>v+.000001):pts.findLast(z=>z[0]<v-.000001);if(pt){cursor29(pt[0]);return}}
 cursor29(v+(inc?1:-1))})()}};
function draw(){
 const w=graph.clientWidth,h=graph.clientHeight,dpr=Math.min(devicePixelRatio||1,3);
 if(w<100||h<80)return;
 if(graph.width!==Math.round(w*dpr)||graph.height!==Math.round(h*dpr)){graph.width=Math.round(w*dpr);graph.height=Math.round(h*dpr)}
 const c=ctx,night=isDark12(),colour=night?'#ff814a':'#ef5724';
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);c.fillStyle=night?'#c5d5e6':'#334456';
 let label=$('airRegional29');if(!label){label=document.createElement('small');label.id='airRegional29';$('excNoteYT').after(label)}
 label.hidden=!(result?.gap13?.active&&curve==='air'&&!ref);
 $('excNoteYT').hidden=!result||!['exc','prExc'].includes(curve);
 const splNote=$('splNoteR1');
 splNote.hidden=!result||curve!=='spl'||!!(p.horn||p.fold||p.bp22||p.activePR25||p.ortho27);
 if(!splNote.hidden){
   const en=document.documentElement.lang==='en';
   const number=x=>en?String(+x.toFixed(2)):fmt(x,2);
   const text=en?
     'Model · dB SPL re 20 µPa RMS · 2π · '+number(p.dist)+' m · '+number(p.angle)+'° · '+number(p.volts)+' V RMS before filters · Linear, no room or cabin':
     'Расчёт · дБ SPL от 20 мкПа RMS · 2π · '+number(p.dist)+' м · '+number(p.angle)+'° · '+number(p.volts)+' В RMS до фильтров · Линейная оценка без комнаты и салона';
   if(splNote.textContent!==text)splNote.textContent=text
 }
 labSummary15();$('graphValue').textContent='';if(!result){ChartR2.noResult();c.fillText(geometry?.error||'Проверьте объём короба',50,h/2,w-80);return}
 const end=ChartR2.axisEnd(curve),x0=48,x1=w-18,y0=20,y1=h-27,X=f=>x0+(x1-x0)*Math.log(f/10)/Math.log(end/10);
 const k=curve,u=ChartR2.unit(k),wide=end>1000,stop29=r=>Math.min(end,r.rows.at(-1).f,wide?r.limitHz||1000:1000),
 values=r=>r.rows.filter(a=>a.f<=stop29(r)).map(a=>a[k]).filter(Number.isFinite);
 const current29=wide&&probe29!=null?probe29:freq,lim29=stop29(result),insideR2=current29<=end,model29=insideR2&&(!wide||current29<=lim29);
 const desc=$('wideNote29');if(desc){desc.hidden=!wide;desc.textContent=wide?'Расчёт до '+fmt(lim29,0)+' Гц · дальше только замеры'+(measured?.k===k?'  /  '+measured.pts.length+' точек':'  /  Загрузите файл кнопкой «Замер»'):''}
 const hasNow=ChartR2.usable(ChartR2.current(),k),compared=ChartR2.lines(k);
 const reference=compared.find(a=>a.r===ref?.r);
 const vals=hasNow?values(result):[];
 for(const a of compared)for(const v of values(a.r))vals.push(v);
 const enriched31=skinLines31(k,end),overlay=measured?.k===k;
 for(const a of enriched31)for(const d of a.pts)vals.push(d.v);
 let mLo=Infinity,mHi=-Infinity;
 if(overlay)for(let [f,v] of measured.pts){if(f>end)break;mLo=Math.min(mLo,v);mHi=Math.max(mHi,v)}
 const lim=hasNow?({db:result.bp22?.threshold??-3.0103,prExc:p.pr25?.x||null,exc:p.xmax||null,air:p.bp22||p.vent||p.fold?p.airlimit:null,power:pairPe(p)||null})[k]:null;
 if(!vals.length&&!isFinite(mLo))vals.push(0,1);
 const bottom=Math.min(mLo,...vals),top=Math.max(mHi,...vals);
 let lo=bottom,hi=top;if(k==='db'){hi=Math.max(hi,1);lo=Math.min(lo,-6)}if(['prExc','exc','air','power','z'].includes(k))lo=0;
 const fixedR2=VariantsR2.state(p).axes[k];
 const manual31=!fixedR2&&k==='db'&&zoom31!=null;
 if(manual31)lo=zoom31;
 if(fixedR2)[lo,hi]=fixedR2;
 let step=(hi-lo||1)/5,scale=10**Math.floor(Math.log10(step));step=([1,1.5,2,2.5,3,4,5,6,8,10].find(a=>a*scale>=step)||10)*scale;
 lo=Math.floor(lo/step)*step;hi=Math.ceil(hi/step)*step;if(lo===hi)hi+=step;
 if(k==='phase'){lo=-180;hi=180;step=90}
 if(manual31)lo=zoom31;
 if(fixedR2)[lo,hi]=fixedR2;
 ChartR2.scale(k,lo,hi,bottom,top,!insideR2);
 axes31(k,lo);
 const Y=v=>y1-(y1-y0)*(v-lo)/(hi-lo),line=(a,b,d,e,color,lw=1)=>{c.strokeStyle=color;c.lineWidth=lw;c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.stroke()};
 c.font='11px "Segoe UI",sans-serif';c.textAlign='right';c.textBaseline='middle';c.fillStyle=night?'#b7c8da':'#607084';
 const numberR2=x=>document.documentElement.lang==='en'?String(x):String(x).replace('.',',');
 const first31=Math.ceil(lo/step-1e-7)*step;
 if(first31-lo>step*.1){line(x0,y1,x1,y1,night?'#546b80':'#ccd4df');c.fillText(numberR2(lo),x0-10,y1,36)}
 for(let i=0;i<14&&first31+step*i<hi+step*(fixedR2?1e-7:.1);i++){
 let v=first31+i*step;if(fixedR2&&hi-v>step*1e-7&&Y(v)-y0<13)continue;if(i===0&&v-lo>step*.1&&y1-Y(v)<13)continue;line(x0,Y(v),x1,Y(v),Math.abs(v)<1e-6?(night?'#546b80':'#ccd4df'):(night?'#324254':'#e7ebef'));
 c.fillText(numberR2(+v.toPrecision(4)),x0-10,Y(v),36)
 }
 if(fixedR2&&hi-Math.floor(hi/step+1e-7)*step>step*1e-7){
  line(x0,y0,x1,y0,night?'#546b80':'#ccd4df');c.fillText(numberR2(hi),x0-10,y0,36)
 }
 c.fillText(u,x0-10,6,40);c.textAlign='center';
 let prev=-100;
 for(let f of [10,15,20,25,30,40,50,60,70,80,90,100,125,150,175,200,250,300,400,500,600,700,800,900,1000,1500,2000,3000,4000,5000,7000,10000,15000,20000]){
 if(f>end)break;const x=X(f);line(x,y0,x,y1,night?'#2a3848':'#edf0f3');
 if(f===end||x-prev>Math.max(28,(w-66)/18)&&x<x1-33){c.fillText(f>=1000?String(f/1000).replace('.',',')+'к':f,x,y1+15);prev=x}
 }
 const faded29=wide?lim29:result.limitHz;if(end>faded29){c.fillStyle='#818da318';c.fillRect(X(faded29),y0,x1-X(faded29),y1-y0)}
 c.save();c.beginPath();c.rect(x0,y0,x1-x0,y1-y0);c.clip();
 if(lim!=null&&lim<hi&&lim>lo){
 c.setLineDash([4,4]);line(x0,Y(lim),x1,Y(lim),k==='db'?'#9ca8b8':'#db5527');c.setLineDash([]);
 c.fillStyle=night?'#b7c8da':'#66778a';c.textAlign='left';c.fillText(k==='db'?(p.bp22?'−3 дБ от пика':'−3 дБ'):'Порог '+fmt(lim),x0+6,Y(lim)-9)
 }
 function trace(r,old){
 const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'rgba(249,100,41,.16)');g.addColorStop(1,'rgba(249,100,41,.005)');
 const [ink,dash]=ChartR2.style(old);c.strokeStyle=ink;c.setLineDash(dash);c.lineWidth=old?1.9:2.4;c.lineJoin='round';c.beginPath();let last=null;
 let tx29=x0; for(const a of r.rows){
 if(wide&&a.f>stop29(r))break;tx29=X(a.f);
 if(last===null||k==='phase'&&Math.abs(last-a[k])>180)c.moveTo(X(a.f),Y(a[k]));else c.lineTo(X(a.f),Y(a[k]));last=a[k];if(a.f>=end)break
 }
 c.stroke();if(!old&&k!=='phase'){c.lineTo(tx29,y1);c.lineTo(x0,y1);c.closePath();c.fillStyle=g;c.fill()}
 }
 // Keep every dash above the active fill, including coincident curves.
 if(hasNow)trace(result,false);
 for(const a of compared)trace(a.r,a.id);
 c.setLineDash([]);
 if(!label.hidden){
   const en=document.documentElement.lang==='en',T=(ru,eng)=>en?eng:ru;
   const at=k=>model29?fmt(valueAt(result,k,current29),2)+T(' м/с',' m/s'):'—';
   const gapWins=result.rows.every(v=>v.airGap>=v.air-1e-9);
   const comp=gapWins?'airMean':'airGap';
   c.save();c.lineWidth=2;c.strokeStyle=night?'#61d6d3':'#00736f';c.setLineDash([6,3]);c.beginPath();
   for(const v of result.rows){if(wide&&v.f>lim29)break;c.lineTo(X(v.f),Y(v[comp]));if(v.f>=end)break}
   c.stroke();c.restore();
   label.textContent=(gapWins?T('Сплошная · зазор ','Solid · gap ')+at('airGap'):T('Сплошная · максимум ','Solid · maximum ')+at('air'))+
     '    /    '+(gapWins?T('Штриховая · канал ','Dashed · duct ')+at('airMean'):T('Штриховая · зазор ','Dashed · gap ')+at('airGap'))+
     (gapWins?'':'    /    '+T('Среднее по каналу ','Duct mean ')+at('airMean'))
 }
 for(const a of enriched31){
   c.beginPath();c.setLineDash(a.old?[4,3]:[]);c.lineWidth=1.9;c.strokeStyle=a.color;
   for(const d of a.pts)c.lineTo(X(d.f),Y(d.v));
   c.stroke();c.setLineDash([])
 }
 if(p.bp22?.order===6&&k==='air'&&!compared.length){for(const [key,color] of [['airF','#0fa999'],['airR','#478ad7']]){c.beginPath();c.strokeStyle=color;c.lineWidth=1.8;c.setLineDash([]);result.rows.filter(v=>!wide||v.f<=lim29).forEach((v,i)=>c[i?'lineTo':'moveTo'](X(v.f),Y(v[key])));c.stroke()}}
 if(overlay){
 c.beginPath();c.strokeStyle=night?'#44daca':'#00887d';c.lineWidth=1.65;
 for(let [f,v] of measured.pts){c.lineTo(X(f),Y(v));if(f>end)break}
 c.stroke()
 }
 c.restore();
 const x=X(current29),val=model29&&hasNow?valueAt(result,k,current29):null,y=Y(val);
 if(insideR2){
 c.setLineDash([3,3]);line(x,y0,x,y1,night?'#a7c3d6':'#647084');c.setLineDash([]);
 const dot=(y,color)=>{if(y>y1+.1||y<y0-.1){let edge=y>y1?y1:y0,dy=y>y1?-7:7;c.beginPath();c.moveTo(x,edge);c.lineTo(x-4,edge+dy);c.lineTo(x+4,edge+dy);c.closePath();c.fillStyle=color;c.fill();return}c.beginPath();c.arc(x,y,4.7,0,Math.PI*2);c.fillStyle=color;c.fill();c.strokeStyle='white';c.lineWidth=2;c.stroke()};
 for(const a of compared)if(current29<=stop29(a.r))dot(Y(valueAt(a.r,k,current29)),ChartR2.style(a.id)[0]);
 if(Number.isFinite(val))dot(y,colour);if(overlay&&measuredAt(current29)!=null)dot(Y(measuredAt(current29)),'#00887d');
 }
 const dial=Analysis29.digits()===2&&current29===freq&&document.documentElement.lang==='en'?
  current29.toFixed(2)+' Hz':fmt(current29,current29===freq?Analysis29.digits():1)+' Гц';
 if(insideR2){
 const cx=clamp(x,x0+30,x1-30);c.fillStyle=night?'#42607a':'#233045';c.beginPath();c.roundRect(cx-30,0,60,19,5);c.fill();c.textAlign='center';c.fillStyle='white';c.font='600 11px "Segoe UI",sans-serif';c.fillText(dial,cx,9,55)
 }
 const baseline=reference&&current29<=stop29(reference.r)?valueAt(reference.r,k,current29):null;
 const delta=Number.isFinite(val)&&Number.isFinite(baseline)&&ChartR2.comparable(ChartR2.current(),reference,k);
 $('graphValue').textContent=!hasNow?(document.documentElement.lang==='en'?'Current · unavailable':'Сейчас · нет величины'):
  !insideR2?(document.documentElement.lang==='en'?'Outside scale':'Вне шкалы'):!model29?(document.documentElement.lang==='en'?'Outside model':'Вне расчёта'):fmt(val,2)+' '+u+(delta?'  /  '+fmt(baseline,2)+' '+u+'   (Δ '+fmt(k==='phase'?((val-baseline+540)%360-180):val-baseline,3)+')':'');
 ChartR2.legend(k,current29,stop29);
 if(overlay){
 const m=measuredAt(current29);
 const tag=document.createElement('span');tag.style.color=night?'#44daca':'#00786d';tag.textContent='   ·   Замер '+fmt(m,2)+(m===null?'':' '+u+(model29&&hasNow?'   (Δ '+fmt(val-m,2)+')':''));$('graphValue').append(tag);
 }
 skinInfo31(k,current29,enriched31);
 graph.setAttribute('aria-valuemax',end);graph.setAttribute('aria-valuenow',Math.min(end,current29));graph.setAttribute('aria-valuetext',dial+', '+$('graphValue').textContent)
}
new ResizeObserver(draw).observe(graph);
function syncCurvesR2(){
 if(!ChartR2.available(curve))curve='db';
 all('#curves button').forEach(b=>{b.classList.toggle('active',b.dataset.k===curve);b.hidden=!ChartR2.available(b.dataset.k)})
}
function setCurve(k){
 curve=k;syncCurvesR2();syncOverlay29();draw()
}
$('curves').innerHTML=Object.entries(curves).map(([k,a])=>'<button data-k="'+k+'">'+a[0]+'</button>').join('');
all('#curves button').forEach(b=>b.onclick=()=>setCurve(b.dataset.k));
// QW readout only. Both v29 line solvers already return quarter from the
// complete centreline (including traversal of the outlet wall). No second
// end correction, response peak lookup or rounded cursor value here.
const QwPanel21=(()=>{
 const positive=n=>Number.isFinite(n)&&n>0;
 function values(q,g,r){
   if(q.fold!=='qw'||!g||g.error||!positive(g.length))return null;
   const length=g.length;
   const valid=positive(q.speed)&&positive(r?.lengthMm)&&Math.abs(length-r.lengthMm)<=1e-6&&positive(r.quarter);
   return {length,quarter:valid?r.quarter:null,three:valid?3*r.quarter:null,
     peak:valid&&positive(r.lineHz)?r.lineHz:null,speed:positive(q.speed)?q.speed:null}
 }
 const en=()=>document.documentElement.lang==='en',T=(ru,eng)=>en()?eng:ru;
 const num=(x,d=2)=>positive(x)?x.toFixed(d).replace('.',en()?'.':','):'—';
 function summary(v){
   return v?.quarter?num(v.length)+' '+T('мм','mm')+' · ¼ ≈ '+num(v.quarter)+' · ¾ ≈ '+num(v.three)+' '+T('Гц','Hz'):'—'
 }
 function markup(v,section){
   const hz=irisLanguage.term('unit.hz');
   const item=(key,label,x,d=2)=>'<span class="stat" data-qw21="'+key+'">'+label+'<strong>'+num(x,d)+'</strong></span>';
   return '<button id="qwPanel21" type="button" translate="no" aria-haspopup="dialog" title="'+
     T('Как читать длину и частоты ЧВ','How to read the path and frequencies')+'">'+
     item('path',irisLanguage.term('qw.path')+', '+irisLanguage.term('unit.m')+' <i aria-hidden="true">?</i>',v?.length/1000,3)+
     item('quarter','≈ ¼ λ, '+hz,v?.quarter)+item('three','≈ ¾ λ, '+hz,v?.three)+
     item('peak',irisLanguage.term('qw.peak')+', '+hz,v?.peak)+QwSection22.badge(section)+'</button>'
 }
 function explain(v,section){
   const hz=T(' Гц',' Hz');
   const text=v?.quarter?
    '<p><b>'+T('Длина по оси','Centreline length')+' '+num(v.length)+T(' мм',' mm')+'</b> · c = '+num(v.speed)+T(' м/с',' m/s')+'</p>'+
    '<p>'+T('От закрытого конца до наружной плоскости устья, включая повороты и проход через стенку. Излучение устья учтено нагрузкой. Отдельная постоянная поправка длины не добавляется.',
      'From the closed end to the outer mouth plane, including bends and the outlet wall. The radiation load models the mouth. No fixed end extension is added.')+'</p>'+
    '<p><b>¼ λ</b> · c/(4L) ≈ '+num(v.quarter)+hz+'<br><b>¾ λ</b> · 3c/(4L) ≈ '+num(v.three)+hz+'</p>'+
    '<p>'+T('Это ориентиры для однородного канала с открытым устьем. Сужение, расширение, потери и нагрузка устья могут сдвинуть резонансы. Положение динамика влияет на возбуждение мод.',
      'These are references for a uniform open-ended duct. Taper, losses and mouth loading can shift the resonances. Driver position affects modal excitation.')+'</p>'+
    '<p>'+T('Первый расчётный пик входного акустического импеданса линии','First calculated peak of the line input acoustic impedance')+
    ' · <b>'+(v.peak?num(v.peak)+hz:T('не найден','not resolved'))+'</b>. '+T('Пики АЧХ определяются отдельно.','Response peaks are separate.')+'</p>':
    '<p>'+T('Нет расчёта ЧВ. Проверьте путь и параметры.','No QW result. Check the path and inputs.')+'</p>';
   modal(T('Путь, сечение и частоты ЧВ','QW path, section and frequencies'),'<div translate="no">'+QwSection22.details(section)+text+'</div>')
 }
 return {values,summary,markup,explain}
})();
// Panel-to-panel clear dimensions. Never infer a board gap from the
// solver's area, which may have been volume-normalised or debited for solids.
const QwSection22=(()=>{
 const pos=x=>Number.isFinite(x)&&x>0;
 function read(q,g,r){
   if(q.fold!=='qw'||q.horn||q.shape29||q.ortho27||q.vent||q.bp22||q.activePR25)return {error:'shape'};
   if(q.twin21||q.duo29||q.isobaric&&q.isobaric!=='single')return {error:'array'};
   const h=q.h-2*q.t;
   if(!pos(q.t)||!pos(h)||!g||g.error||!pos(g.length)||!g.segments?.length)return {error:'path'};
   if(q.foam20||q.stiffeners?.length||q.brace)return {error:'solid'};
   const list=[];
   const add=(w,kind,i)=>list.push({w,kind,i,area:w*h/100});
   if(g.rog)add(g.rog.g,'all');
   else if(g.frontR3){
     // R3 keeps a separate uncorrected section ledger, with a final wall pass.
     if(!g.segs?.length)return {error:'layout'};
     g.segs.slice(0,-1).forEach((s,i)=>add(s.area*100/h,i%2?'turn':'lane',1+(i>>1)));
   }else{
     const a=q.free&&Array.isArray(q.boards)?qwLayout26(q):null;
     const mouth=q.free?g.openWidth:null;
     if(!q.free||a?.lanes){
       const widths=q.free?a.lanes:g.lanes?.map(l=>l.width),gaps=q.free?a.gaps:q.walls?.map(w=>w.gap);
       if(!widths?.length||gaps?.length!==widths.length-1)return {error:'layout'};
       widths.forEach((w,i)=>{
         add(w,'lane',i+1);
         if(i<gaps.length)add(gaps[i],'turn',i+1)
       });
     }else if(a?.L)add(a.span,'lane',1);
     else if(a?.n===1)add(a.first,'lane',1);
     else return {error:'layout'};
     if(q.free)add(mouth,'mouth')
   }
   if(!list.length||list.some(s=>!pos(s.w)||!pos(s.area)))return {error:'path'};
   const min=list.reduce((a,b)=>a.w<=b.w?a:b),first=list[0],last=list.at(-1);
   const spread=Math.max(...list.map(s=>s.w))-min.w;
   const sd=pos(q.sd)?q.sd:null,ratio=sd?min.area/sd:null;
   // Resolve one hundredth of a millimetre in the location label only.
   // Keep the full minimum for the ratio, including sub-display differences.
   const varied=spread>.01000001;
   const narrowed=varied&&list.some((s,i)=>i&&list[i-1].w-s.w>.01000001);
   let peak=null;
   if(sd&&r?.wave?.engine==='waveguide.qw/1'&&pos(q.speed)&&pos(q.volts)&&
      Math.abs(r.lengthMm-g.length)<=1e-6&&pos(r.limitHz)){
     for(const row of r.rows||[]){
       if(pos(row.f)&&row.f<r.limitHz&&pos(row.air)&&(!peak||row.air>peak.air))peak=row
     }
   }
   const air=peak?{f:peak.f,v:peak.air,mach:peak.air/q.speed,volts:q.volts,
     over:pos(q.airlimit)&&peak.air>q.airlimit,limit:q.airlimit}:null;
   return {min,first,last,h,sd,ratio,varied,narrowed,air}
 }
 const en=()=>document.documentElement.lang==='en',tr=(ru,eng)=>en()?eng:ru;
 const num=(x,n=2)=>Number.isFinite(x)?String(+x.toFixed(n)).replace('.',en()?'.':','):'—';
 const unit=()=>' '+Locales28.text(document.documentElement.lang,'unit.cm2');
 const dim=(s,h)=>num(s.w)+' × '+num(h)+tr(' мм',' mm');
 const area=s=>num(s.area)+unit();
 const reasons={
   path:['Проверьте размеры и проходимость канала','Check dimensions and path clearance'],
   shape:['Сечение ЧВ доступно для прямоугольного канала','QW section requires a rectangular duct'],
   array:['Сопоставление с Sd доступно для одной головки','Sd comparison requires a single driver'],
   layout:['Для свободной трассы минимум не подтверждён','Minimum unknown for a custom path'],
   solid:['Проход у распорок или облицовки не проверен','Clearance at bracing or lining is unknown']
 };
 const reason=v=>tr(...reasons[v.error]);
 function place(s){
   const words={all:tr('весь канал','uniform'),lane:tr('ход','run'),turn:tr('поворот','turn'),mouth:tr('устье','mouth')};
   return words[s.kind]+(s.i?' '+s.i:'')
 }
 function badge(v){
   if(v.error)return '<span class="section22 warn22">'+reason(v)+'</span>';
   const below=v.sd&&v.min.area<v.sd;
   const note=[
     !v.sd?tr('Проверьте Sd','Check Sd'):below?'Smin < ΣSd':'',
     v.narrowed?tr('Сужение','Narrowing')+(v.min!==v.first?' · '+place(v.min):''):'',
     v.air?.over?tr('Превышен порог устья','Above mouth limit'):''
   ].filter(Boolean).join(' · ');
   const flag=!v.sd||v.narrowed||v.air?.over;
   return '<span class="section22"><span>Smin <b>'+area(v.min)+'</b> · '+dim(v.min,v.h)+'</span>'+
     '<span>ΣSd '+(v.sd?num(v.sd)+unit():'—')+' · Smin/ΣSd <b>'+num(v.ratio,v.ratio<.01||Math.abs(v.ratio-1)<.005?4:2)+'</b></span>'+
     (note?'<span class="'+(flag?'warn22':'')+'">'+note+'</span>':'')+'</span>'
 }
 function details(v){
   if(v.error)return '<p>'+reason(v)+'</p>';
   const {first,last,min,h,sd,ratio,air}=v;
   const at=v.varied?' ('+place(min)+')':'';
   const line=s=>dim(s,h)+' = '+area(s);
   return '<p><b>'+tr('Между стенками','Clear wall dimensions')+'</b><br>'+
     tr('Начало','Start')+' · '+line(first)+'<br>'+tr('Устье','Mouth')+' · '+line(last)+'<br>'+
     tr('Минимум','Minimum')+at+' · '+line(min)+'</p><p>'+
     tr('Ширина × высота в свету. Локальное обтекание корзины не моделируется. Вытеснение учитывается отдельно в расчёте.',
        'Clear width × height. Local flow around the basket is unresolved. Displacement is accounted for separately.')+'</p><p>'+
     (sd?'ΣSd = '+num(sd)+unit()+tr(' (одна активная головка)',' (one active driver)')+' · Smin/ΣSd = '+num(ratio,4)+'. ':
       tr('Проверьте Sd. ','Check Sd. '))+
     tr('Универсальной нормы отношения нет. По нему нельзя предсказать шум или потери.',
       'There is no universal target ratio. It cannot predict noise or losses.')+'</p>'+
     (air?'<p><b>'+tr('Устье, максимум по сетке ниже поперечной отсечки','Mouth, grid maximum below transverse cutoff')+'</b><br>'+
       num(air.v)+tr(' м/с пик при ',' m/s peak at ')+num(air.f)+tr(' Гц · источник ',' Hz · source ')+num(air.volts)+' V RMS · M ≈ '+num(air.mach,4)+'. '+
       (air.over?tr('Превышен заданный в проекте порог ','Above the project threshold of ')+num(air.limit)+tr(' м/с. ',' m/s. '):'')+
       tr('Для линейной модели необходимо v/c ≪ 1. Скорость в сужении и свист не определены.',
         'Linear acoustics requires v/c ≪ 1. Local speed at a restriction and whistling are unknown.')+'</p>':'')
 }
 return {read,badge,details}
})();
const summary=(q,r)=>(q.bp22?'БП-'+q.bp22.order+' · '+fmt(r.bp22.rear.V,1)+' / '+fmt(r.bp22.front.V,1)+' л':q.fold?foldTitle(q)+' · путь '+fmt(r.lengthMm/1000,3)+' м':q.horn?'Рупор · '+q.len+' см':(q.activePR25?'ПИ × '+q.pr25.n+' · +'+fmt(q.pr25.add)+' г':r.gap13?.blocked?'ФИ перекрыт':q.vent?'ФИ':'ЗЯ')+' · '+fmt(r.net)+' л · '+fmt((q.vent||q.activePR25)&&!r.gap13?.blocked?r.fb:r.fc)+' Гц');
$('compare').onclick=ChartR2.quick;
const projectClock2=WorkerRevision2.create();
function schedule(){
 // Invalidate immediately, even before a queued frame, including A -> B -> A.
 projectClock2.advance();
 if(!frame)frame=requestAnimationFrame(render)
}
function render(){
 projectClock2.advance();
 cancelAnimationFrame(frame);frame=0;headReset29();displayMaterial31();if(p.ortho27){cancelSkin31();syncHistory22();orthoRun27();backup21.later();return}if(oDesk27)orthoExit27();
 if(measured?.trace9&&measured.trace9!==p.zTrace9){measured=null;measure.classList.remove('on')}
 syncOverlay29();derived();
 document.querySelector('[data-page="port"]').textContent=p.activePR25?'ПИ':p.fold?'Канал':p.horn?'Рупор':'Порт';
 document.querySelector('#curves [data-k="air"]').textContent=p.horn||p.fold?'Устье':'Порт';
 geometry=projectLine(p);updateDriverBadge();Isobaric29.sync();
 cooling=ventClearance(p);syncCooling();
 wallState.cache=null;
 rigidity=p.vent&&p.slot?panelRigidity({...p,flexSupports:true}):null;
 const stiffnessTab=document.querySelector('[data-page="stiff"]');stiffnessTab.hidden=!(p.vent&&p.slot);
 if(stiffnessTab.hidden&&page==='stiff'){page='report';all('#detailTabs button').forEach(el=>el.classList.toggle('active',el.dataset.page===page))}
 syncPort();syncFree();
 if(p.fold&&$('estimate')){
 const a=Maze.target(p);$('estimate').textContent='Ориентир '+fmt(a.length/1000,3)+' м · '+fmt(a.inlet,0)+' → '+fmt(a.outlet,0)+' см²';
 syncWalls()
 }
 try{result=solveModel(working(VariantsR2.bare(p),cooling),geometry)}catch(e){if(!(e instanceof RangeError))throw e;result=null}
 if(p.fold==='qw')qwFeedback3e();
 if(p.horn)hornFeedback3e();
 Analysis29.sync();
 computeSkin31();
 song13=p.vent&&!multi20(p)&&result?Song13.analyze(working(p,cooling),port(),result):null;
 $('flex13').disabled=$('wallFlex13').disabled=!result;
 updateColdCurve();ChartR2.sync();issues=inspect(song13);pruneMarkers15();
 $('projectName').textContent=p.project;
 const name=p.name.split(' '),n=name[0]==='DL'?2:1;$('make').textContent=name.slice(0,n).join(' ');$('model').textContent=name.slice(n).join(' ')||p.source;$('choose').title=p.name+' · Заменить динамик';
 syncHistory22();$('csv').disabled=!result;
 const status=issues.length?(issues.some(a=>a.level==='bad')?'bad':'warn'):'good';
 $('check').className=status;$('check').innerHTML='<i>'+icon(issues.length?'warning':'check')+'</i>'+(issues.length?'Замечания · '+issues.length:'Проверено');$('check').title=issues.map(o=>o.s).join('\n')||'Проверки геометрии и нагрузки';
 const stat=(l,v,u)=>'<div class="stat">'+l+'<strong>'+fmt(v)+' <small>'+u+'</small></strong></div>';
 if(p.fold==='qw'){
   const v=QwPanel21.values(p,geometry,result),section=QwSection22.read(p,geometry,result);
   $('metrics').innerHTML=QwPanel21.markup(v,section);
   $('qwPanel21').onclick=()=>QwPanel21.explain(v,section)
 }else $('metrics').innerHTML=p.bp22?stat('Слева',result?.bp22?.rear.V,'л')+stat('Справа',result?.bp22?.front.V,'л')+stat('Пик',result?.bp22?.peakHz,'Гц'):p.fold?'<div class="stat">Путь, м<strong>'+fmt(geometry.length/1000,3)+'</strong></div>'+stat('¼ волны',result?.quarter,'Гц')+stat('Пик Z линии',result?.lineHz,'Гц'):stat('Объём Vb',result?.net,'л')+(p.horn?stat('Сжатие',result?.compression,'×'):stat(result?.gap13?.blocked?'Перекрыт · Fc':p.vent||p.activePR25?'Настройка Fb':'Резонанс Fc',(p.vent||p.activePR25)&&!result?.gap13?.blocked?result?.fb:result?.fc,'Гц'))+stat('Срез F3',result?.f3,result?.f3==null?'':'Гц');
 if(p.fold==='bh'||p.horn)$('metrics').insertAdjacentHTML('beforeend','<small class="section22" translate="no">'+(document.documentElement.lang==='en'?'Horn profile · QW section comparison does not apply':'Профиль рупора · сравнение сечения ЧВ неприменимо')+'</small>');
 if(result&&!p.fold&&!p.bp22){
   const info=cutoffView28(result),stat=$('metrics').lastElementChild;
   if(info&&stat){
     const more=document.createElement('button');
     more.id='cutoffGuide28';more.type='button';more.title='Как читать F3';
     more.setAttribute('aria-haspopup','dialog');
     more.textContent='Срез F3';
     more.dataset.notice=info.notes.length?'yes':'no';
     more.onclick=()=>modal('Как читать F3',info.body);
     stat.firstChild.replaceWith(more)
   }
 }
 $('keyNow').textContent=result?summary(p,result):'Нет расчёта';$('keyNow').title=p.name;
 display();
 syncCurvesR2();
 updateTone();details();
 syncDuo29();syncPr25();
 syncRoute26();
 updateMusic19();/*@iris:car*/if(!bridge19.enabled){const btn=$("mcp19"),inCar=p.qw19&&p.fold==="qw";btn.querySelector("b").textContent=inCar?"Проверить":"MCP";btn.title=inCar?"Эскиз ЧВ. Проверьте проект и доступ к подполу перед изготовлением.":"Проект багажника и подключение внешнего агента"}/*@iris:end*/syncSimple();backup21.later()
}
function hornFeedback3e(){
 const n=$('hornEngine3e');
 if(!n)return;
 const en=document.documentElement.lang==='en';
 const t=result?.taper;
 if(!t){
  n.textContent=p.s2<p.s1?(en?'Mouth area must be at least the throat area.':'Площадь устья должна быть не меньше площади горла.'):
   (en?'Check the driver and chamber geometry.':'Проверьте динамик и размеры камер.');
 }else if(t.engine==='legacy'){
  const labels={LINING:['наполнение','lining'],SPECIAL_MOUNT:['монтаж','mount'],ARRAY:['группа','array'],
   OTHER_TOPOLOGY:['другая схема','other topology'],BEHIND_APERTURE:['за устьем','behind mouth'],
   NO_DRAWING:['геометрия','geometry']};
  n.textContent=(en?'Legacy model · ':'Прежняя модель · ')+(labels[t.reason]?.[+en]||t.reason);
 }else{
  const format=x=>x.toFixed(2).replace('.',en?'.':',');
  const fc=result.hornCutoff,shown=fc>0&&fc<.005?'< '+format(.01):fc>0?format(fc):'';
  const cut=shown?(en?' Profile cutoff '+shown+' Hz.':' Срез профиля '+shown+' Гц.'):'';
  n.textContent=en?'3E-2 · Webster 1D · '+format(result.hornLitres)+' L. Mouth only.'+cut+' Extrapolated from '+format(result.limitHz)+' Hz.':
   '3Д-2 · Вебстер 1D · '+format(result.hornLitres)+' л. Излучает устье.'+cut+' От '+format(result.limitHz)+' Гц — экстраполяция.';
 }
}
function hornHelp(){
 modal('Рупор · параметры Hornresp','<p>Одна круглая секция перед динамиком и закрытая задняя камера. Укажите S1, S2 в см², длину в см и горловую камеру Vtc в литрах. Для сравнения с Hornresp выберите полупространство 2π и один динамик.</p><p>Звук в канале рассчитывается по <a target="_blank" rel="noopener" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3316681/">уравнению Вебстера</a>. Нагрузка устья — круглый поршень в жёстком экране. Из Mms вычитается оценка передней присоединённой массы воздуха. На графике задержки учтён проход по рупору. F3 относится к той же опорной полке, что у прямого излучателя.</p><p>Расстояние и угол задаются от оси устья. Перемещение в сборе сохраняет этот ракурс. Корпус сзади и Vtc учтены как сосредоточенные объёмы. Высшие моды, складки, потери стенок, многосекционные и tapped horn не моделируются.</p><h3>Обмен через TXT</h3><p>Упрощённый список в обозначениях <a href="https://pearl-hifi.com/06_Lit_Archive/14_Books_Tech_Papers/Kolbrek_Bjorn/Horn_Response_Manual.pdf" target="_blank" rel="noopener">Hornresp</a>. По одному параметру в строке. В TXT без обозначения единиц Vtc задаётся в см³, Vrc в литрах. Для обеих камер можно явно указать единицы, например Vrc=25000 см³ и Vtc=1,2 л. Двоичные базы Hornresp не читаются. Скачайте образец с текущим динамиком или откройте подготовленный TXT.</p><button class="primary full" id="hornText">Скачать параметры TXT</button><button class="outline full" id="readHorn">Открыть список TXT</button><button class="full" id="moreHelp">Общее управление</button>');
 $('hornText').onclick=()=>{
 if(!result){$('modalContent').insertAdjacentHTML('beforeend','<p>Исправьте параметры камеры.</p>');return}
 const rec={S1:p.s1,S2:p.s2,L12:p.len,Profile:p.profile==='exp'?'Exp':'Con',Vrc:round(result.net),Vtc:round(p.vtc*1000),Eg:p.volts,Rg:p.rs,Ang:'2 x Pi',Nd:1,Fs:p.fs,Vas:p.vas,Qms:p.qms,Qes:p.qes,Sd:p.sd,Re:p.re,Le:p.le,Xmax:p.xmax,Pe:p.pe};
 download('IRIS Horn.txt',Object.entries(rec).map(([k,v])=>k+'='+v).join('\r\n'),'text/plain')
 };
 $('readHorn').onclick=()=>{$('dialog').close();$('file').click()};$('moreHelp').onclick=()=>help(true)
}
function openHorn(d){
 const q={...p,bp22:null,isobaric:'single',free:false,fold:'',walls:[],vent:false,horn:true,thermal:'cold',ventDia:0,ventMin:0};
 for(let k of ['s1','s2','len','profile','vtc','volts','rs'])if(k in d)q[k]=d[k];
 if(d.fs){
 for(let k of [...core,'le'])q[k]=d[k];q.xmax=d.xmax||0;q.pe=d.pe||0;
 if(core.some(k=>Math.abs(p[k]/q[k]-1)>.0001)){
 Object.assign(q,motorDefaults(),resetExtra14(q),{zTrace9:null,coneMaterial:'unknown',surround:'unknown'});q.tsData=null;q.dims=null;q.refVolume=-1;q.measureTemp=q.coilTemp=20;q.mount='front';q.flange=base.flange;q.name='Динамик из TXT';q.source='Hornresp TXT';q.cut=0;q.diam=Math.ceil(Math.sqrt(d.sd*400/Math.PI)*1.22);q.driverDepth=q.depth=Math.ceil(q.diam*.55);q.disp=0;q.est='Проверьте оценки габаритов и задайте вытеснение динамика.'
 }}
 q.d=round(2*q.t+1e6*(d.vb+q.disp+q.brace+ribLitres(q))/((q.w-2*q.t)*(q.h-2*q.t)));
 const checked=validate(q);
 modal('Параметры рупора из TXT','<p>'+esc(q.name)+' · '+(q.profile==='exp'?'Экспонента':'Конус')+' · '+q.len+' см</p><p>Площади '+q.s1+' → '+q.s2+' см² · Vtc '+q.vtc+' л · Vrc '+d.vb+' л. Глубина задней камеры по текущему фасаду '+fmt(q.d)+' мм.</p><p>'+(d.fs?'Загружены параметры динамика. При вводе Mmd добавленная масса воздуха приблизительна.':'Нет полного набора T/S. Останется текущий динамик.')+' Фильтры и точка прослушивания сохраняются. Atc и Lrc по отдельности не моделируются.</p><p>'+esc(q.est)+'</p><button id="acceptHorn" class="primary full">Применить</button>');
 $('acceptHorn').onclick=()=>{tab='box';replace(checked);$('dialog').close();scene.reset()}
}
function help(general=false){
 if(p.free&&general!==true)return customHelp();if(p.fold&&general!==true)return explainFold();if(p.horn&&general!==true)return hornHelp();
