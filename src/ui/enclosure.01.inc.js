}
function wallSelect(id,i){
 if(shape29.active(p))return Surface29.select(id);
 const st=wallState;st.face=id;st.selected=i;refreshWalls()
}
function enterWalls(id='back',i=-1){
 if(p.flare==='rogozhin-v1')return RogUI.panelWarning();
 if(DW29.any(p)&&p.fold)return notify(document.documentElement.lang==='en'?
   'The split outlet wall needs separate plate supports.':'Для бокового устья с головкой нужна модель раздельных участков стенки.');
 const entering=sheet!=='walls';
 sheet='walls';view.draw=false;wallState.face=id;wallState.selected=i;wallState.draw=false;wallState.bare=false;
 if(!$('wallDraw'))updateWallPanel();display();
 if(entering)wallView.setCamera(activeScene().getCamera());
}
const wallView=makeWallView($('wall3d'),wallChange,wallSelect,camera=>{
 if(sheet==='walls')activeScene().setCamera(camera)
});
$('wallsTab').onclick=()=>enterWalls(wallState.face,wallState.selected);
$('wallOrbit').onclick=()=>wallView.reset();$('wallFace').onclick=()=>shape29.active(p)?Surface29.focusPanel():wallView.focus(wallState.face);
$('wallBare').onclick=()=>{wallState.bare=!wallState.bare;wallState.draw=false;refreshWalls()};
new ResizeObserver(()=>{if(sheet==='walls')wallView.resize()}).observe($('wall3d'));
document.addEventListener('keydown',e=>{if(sheet==='walls'&&e.key==='Escape'){wallState.draw=false;refreshWalls()}});

function refreshWalls(){
 if(sheet!=='walls')return;
 if(!$('wallDraw'))updateWallPanel();
 if(shape29.active(p))return Surface29.update();
 if($('wallStudio').classList.contains('surface29'))Surface29.switchUI(false);
 const st=wallState,{faces,scale,solids}=wallModes(),names=wallNames();
 // A manual rib invalidates DW29.eligible(). Keep pressure inspection
 // independent of rib editing, or the next save can relocate a driver.
 const off=DW29.any(p)||QwFrontR3.has(p),english=document.documentElement.lang==='en';
 if(off)st.draw=false;
 for(const id of ['wallDraw','wallAdd','wr_b','wr_h'])$(id).disabled=off;
 $('wall3d').setAttribute('aria-label',off?(english?'Pressure deflection map. Select a wall.':'Карта прогиба от давления. Выберите стенку.'):
   (english?'Peak deflection. Select a wall and draw a rib.':'Пиковый прогиб. Выберите стенку и проведите линию ребра.'));
 if(!p.stiffeners[st.selected]||p.stiffeners[st.selected].face!==st.face)st.selected=-1;
 if($('bp29plate'))$('bp29plate').remove();
 if(p.bp22){
  const z=bp22Layout(p),hole=p.contour29?Frame29.opening(p.contour29,z.Z/2,z.H/2):{x:z.Z/2,y:z.H/2,r:(p.cut||p.diam*.88)/2};
  const plate=wallResponse(z.Z,z.H,p.t,p,[],freq,[hole]);
  const delta=result?valueAt(result,'bp29delta'):null;
  const wrap=$('wallContacts12').parentElement.insertBefore(document.createElement('p'),$('wallContacts12'));
  wrap.id='bp29plate';wrap.textContent='Перегородка · X '+fmt(z.cut,1)+' мм · '+fmt(z.Z)+' × '+fmt(z.H)+' мм'+(plate?' · 1-я мода '+fmt(plate.hz,0)+' Гц · прогиб '+displayAmp(plate.peak*(st.auto&&Number.isFinite(delta)?delta:st.pa))+' мкм':'')+'. Оценка с вырезом без массы динамика.';
 }
 const r=p.stiffeners[st.selected],active=faces.find(o=>o.id===st.face);
 const value=!p.fold&&result&&Number.isFinite(result.rows[0].wallPa)?valueAt(result,'wallPa'):null;
 const auto=Number.isFinite(value)&&value>=0;
 const pa=auto&&st.auto?value:st.pa;
 $('wallAuto').disabled=!auto;$('wallAuto').checked=!!auto&&st.auto;$('wallPa').disabled=$('wallAuto').checked;
 const set=(id,v)=>{if(document.activeElement!==$(id))$(id).value=v};
 set('wallPa',+pa.toFixed(3));for(const k of ['elastic','density','eta','nu'])set('wm_'+k,p[k]);
 const approx=p.bp22?'Приближённый расчёт стенок с опорами по контуру перегородки. '+(auto&&st.auto?'Принято большее из пиковых давлений в двух камерах.':'Задана равномерная нагрузка.'):p.fold?'В лабиринте давление неоднородно. Сравнение при заданной равномерной нагрузке.':auto&&st.auto?'Давление в камере по сигналу '+fmt(p.volts,2)+' В RMS.':'Одинаковая нагрузка на все панели.';
 $('wallCaution').textContent=approx+' Кромки шарнирные. Подкрепление стенок в местах склейки оценено приближённо. Масса динамика и совместные колебания всего корпуса не моделируются.';
 if(!p.bp22&&!p.fold){
   $('wallCaution').textContent=english?
     (auto&&st.auto?'Peak pressure from the signal. ':'Manual peak pressure. ')+
     'Uniform pressure, simply supported edges. Holes follow their mounting walls. Support from glued parts is approximate. No driver mass, basket reaction or coupled vibration in this map.':
     approx+' Давление равномерное, кромки шарнирные. Вырезы привязаны к стенкам монтажа. Опоры в местах склейки приближённые. Масса и реакция корзины, совместные колебания не учтены.';
 }
 $('wallHz').textContent=fmt(freq,1)+' Гц';$('wallTitle').textContent=names[st.face];$('wallSize').textContent=fmt(active.width,0)+' × '+fmt(active.height,0)+' мм';
 let max=null;
 for(const f of faces){
  f.response=st.bare?f.a:f.b;
  const row=document.querySelector('[data-wall="'+f.id+'"]'),cells=row.children;
  row.classList.toggle('picked',f.id===st.face);
  row.title=f.missing?(english?'Specify the driver cutout first.':'Задайте вырез под динамик.'):f.contacts.length?'Линии опор · '+f.contacts.map(c=>c.label).join(', '):'Показать стенку';
  cells[1].textContent=displayAmp(f.a?.peak*pa);cells[2].textContent=displayAmp(f.b?.peak*pa);
  cells[3].textContent=f.b?fmt(f.b.hz,0)+' Гц':'—';
  if(f.response&&(!max||f.response.peak>max.response.peak))max=f
 }
 const shown=st.bare?'Без рёбер':'Сейчас';
 const supportBox=$('wallContacts12');
 supportBox.hidden=!faces.some(f=>f.contacts.length);
 if(!supportBox.hidden){
  supportBox.classList.toggle('inactive',st.bare);
  const title=st.bare?'Опоры временно отключены':active.contacts.length?'Линии опор · '+names[st.face].toLowerCase():'Нет дополнительных опор';
  const lines=st.bare?['Для карты взята колонка «Было».']:active.contacts.map(c=>c.label+' · '+fmt(ribSize(c),1)+' мм');
  supportBox.replaceChildren();
  const heading=document.createElement('b');heading.textContent=title;supportBox.append(heading);
  for(const s of lines){const line=document.createElement('span');line.textContent=s;supportBox.append(line)}
 }
 const factor=active.a?.peak>0&&active.b?100*(active.b.peak/active.a.peak-1):null;
 $('wallOverlay').innerHTML='<small>'+shown+' · '+fmt(freq,1)+' Гц · '+fmt(pa,1)+' Па</small><b>'+(max?names[max.id]+' · '+displayAmp(max.response.peak*pa)+' мкм':'Нет расчёта')+'</b><small>Максимум по корпусу</small>';
 $('wallLegend').innerHTML=!max?'<span>'+(english?'Not solved':'Без расчёта')+'</span>':!pa?'<span>'+(english?'Zero pressure':'Нагрузка 0 Па')+'</span>':
   '<span>0</span><i></i><span>'+displayAmp(scale*pa)+' мкм</span>';
 $('wallFoot').innerHTML=st.draw?'<b>Проведите линию по стенке · Esc для отмены</b>':'<b>'+names[st.face]+'</b> '+(active.a&&active.b?displayAmp(active.a.peak*pa)+' → '+displayAmp(active.b.peak*pa)+' мкм'+(factor!=null?' ('+(factor>0?'+':'')+fmt(factor)+' %)':''):'Проверьте вырезы')+'<div class="push"></div><span>Первая мода '+fmt(active.a?.hz)+' → '+fmt(active.b?.hz)+' Гц</span>';
 if(!st.draw&&!active.response)$('wallFoot').textContent=names[st.face]+' · '+(active.missing?
   (english?'Unknown deflection. Specify the driver cutout.':'Прогиб неизвестен. Задайте вырез под динамик.'):
   (english?'No result. Check the panel and cutouts.':'Нет расчёта. Проверьте стенку и вырезы.'));
 $('wallBare').textContent=st.bare?'Без рёбер':'С рёбрами';
 $('wallBare').title=st.bare?'Показать с рёбрами':'Показать без рёбер';
 $('wallBare').setAttribute('aria-pressed',String(!st.bare));
 $('wallDraw').textContent=st.draw?'Отмена':'＋ Нарисовать';
 const code=p.stiffeners.map((v,i)=>'<button data-rib="'+i+'" title="'+names[v.face]+'" class="'+(i===st.selected?'on':'')+'">'+(i+1)+'</button>').join('');
 if($('ribIndex').dataset.code!==code){
  $('ribIndex').dataset.code=code;$('ribIndex').innerHTML=code;
  all('#ribIndex button').forEach((el,i)=>el.onclick=()=>{st.draw=false;st.bare=false;wallSelect(p.stiffeners[i].face,i);wallView.focus(st.face)})
 }
 $('endInputs').hidden=!r;$('wallEven').hidden=!r||!spaceWallRibs(false);
 if(r){st.b=r.b;st.h=r.h;for(const k of ['x1','y1','x2','y2'])set('wr_'+k,+r[k].toFixed(3))}
 set('wr_b',+st.b.toFixed(3));set('wr_h',+st.h.toFixed(3));
 const axes=['top','bottom'].includes(st.face)?'X / Z':['front','back'].includes(st.face)?'X / Y':'Z / Y';
 $('wallNumbers').textContent=(r?'№ '+(st.selected+1)+' · '+fmt(ribSize(r))+' мм · U/V = '+axes+' · ':'')+'Рёбра вручную · '+p.stiffeners.length+' шт. · '+fmt(ribLitres(p),3)+' л';
 if(QwFrontR3.has(p))$('wallNumbers').textContent=english?'Front returns do not support ribs yet.':'Фасадный возврат пока доступен без рёбер.';
 else if(off)$('wallNumbers').textContent=english?
   'The pressure map uses the actual cutouts. Manual ribs are unavailable with drivers away from the front.':
   'Карта учитывает вырезы по месту установки. Для головок вне фасада ручные рёбра пока недоступны.';
 const conflict=issues.find(o=>o.rib!=null);
 $('wallError').textContent=conflict?conflict.s+' Откройте «Замечания».':'';
 wallView.update(p,faces,{solids,zero:!pa,bg:isDark12()?'#223240':'#eaf0ee',scale,b:st.b,h:st.h,magnet:view.magnet,selected:st.selected,draw:st.draw,face:st.face,showRibs:!st.bare})
}
$('wallHelp').onclick=()=>shape29.active(p)?modal('Грани корпуса','<p>'+Surface29.hint()+'</p>'):modal('Вибрации стенок','<p>Для расчёта всех стенок с общими швами и нагрузкой на раму откройте «Сборка и АЧХ». На этом экране показана быстрая оценка отдельных панелей.</p><p>Нажмите на стенку в таблице для вида прямо на неё. Нажмите «Нарисовать», затем проведите отрезок. Перетащите середину ребра или любую из его двух точек. Для вращения тяните за пустое место. Колесо меняет масштаб. Удерживайте колесо или Shift с левой кнопкой, чтобы сдвинуть вид. Home возвращает общий вид. Координаты отсчитаны от внутреннего края. X направлена вправо, Y вниз, Z в глубину.</p><p>Цвет показывает пиковую амплитуду перемещения на частоте под моделью. Пик отмечен точкой. Красный цвет означает большой прогиб относительно общей шкалы корпуса. Допустимый прогиб зависит от конструкции. «Было» и «Без рёбер» показывают отклик без рёбер и опор порта. «Сейчас» учитывает их при том же давлении и на той же шкале. Рёбра могут перенести резонанс ближе к частоте сигнала и увеличить амплитуду на ней.</p><p>Пунктиром показаны линии контакта со стенкой. Это могут быть детали щелевого порта, перегородки лабиринта и рёбра с других стенок. Модель предполагает проклейку стыков. Учитываются масса, изгиб и податливость опор. Укороченная распорка не связывает стенки через воздушный зазор. Опоры порта меняются вместе с его геометрией. Его детали уже входят в объём порта и не добавляются к объёму рёбер вручную.</p><p>Каждая из шести стенок рассчитана как отдельная тонкая пластина на шарнирных опорах. Использован метод Ритца, 36 функций. Изгибная жёсткость Et³/[12(1−ν²)]. Учитываются вырезы, масса и изгиб идеально приклеенных рёбер. Коэффициент потерь η задаёт демпфирование. E, плотность и потери по умолчанию приведены для примера.</p><p>Для ЗЯ, ФИ и задней камеры прямого рупора давление оценивается по сигналу, для ЧВ и складного рупора задаётся вручную. Вырезы, тонкие перемычки, старшие моды и толстые рёбра снижают точность. Расчёт не включает совместное движение соседних стенок, массу установленного динамика и излучение стенок. В АЧХ входит вытеснение рёбер. В лабиринте оно приближённо отнесено к ближайшим участкам пути.</p><p><a target="_blank" rel="noopener" href="https://users.math.msu.edu/users/weig/paper/p116.pdf">Собственные частоты пластин</a> · <a target="_blank" rel="noopener" href="https://doc.comsol.com/6.3/doc/com.comsol.help.sme/sme_ug_modeling.05.127.html">Расчёт потерь</a></p>');
function magnetic(x,span){
 return view.magnet&&Math.abs(x-span/2)<=clamp(span*.018,4,14)?span/2:x
}
function centerDriver(axis){
 if(shape29.active(p)&&!hasTwin21(p)){
  const f=shape29.mount(p);
  if(!f)return notify('Сначала проверьте монтажную площадку.');
  return commitFacet29(f.id,false,[axis==='y'?p.x:f.mid[0],axis==='x'?p.y:f.mid[1]],false)
 }
 if(hasTwin21(p)){
 const pts=Drivers29.coords(p),mid=values=>(Math.min(...values)+Math.max(...values))/2;
 const q=Drivers29.assign(p,pts.map(d=>{
   const f=DW29.key(d),[w,h]=PR25.dims(p,f),own=pts.filter(a=>DW29.key(a)===f);
   const ax=axis==='y'?0:w/2-mid(own.map(v=>v.x)),ay=axis==='x'?0:h/2-mid(own.map(v=>v.y));
   return {...d,x:d.x+ax,y:d.y+ay}
 }));if(twinProblem21(q))return notify(twinProblem21(q));return replace(q)}
 const [a29,b29]=DW29.dim(p);
 const q={...p,x:axis==='y'?p.x:a29/2,y:axis==='x'?p.y:b29/2};
 if((DW29.on(p)||DW29.maze(p)&&DW29.eligible(p)||isElbow(p))&&DW29.problem(q))return notify(DW29.problem(q));
 if(q.x===p.x&&q.y===p.y)return notify('Динамик уже по центру выбранных осей.');
 replace(q);
 if(q.vent&&clearance(q)<0)notify('Центр занят портом. Откройте «Замечания» для исправления или нажмите Ctrl+Z.');
 else notify((DW29.side(q)?'Центр динамика · Z ':'Центр динамика · X ')+fmt(q.x)+' · Y '+fmt(q.y)+' мм')
}
$('magnet').onclick=()=>{
 view.magnet=!view.magnet;$('magnet').setAttribute('aria-pressed',view.magnet);display();
 notify(PipeGuides38.supported(p)&&view.magnet?PipeGuides38.T('magnet'):DriverGuides35.supported(p)||PipeGuides38.supported(p)?irisLanguage.term(view.magnet?'guide.hint':'guide.off'):
   (view.magnet?'Магнит включён. Привязка к центру по каждой оси.':'Магнит выключен. Свободное перемещение.'))
};


function spaceWallRibs(apply){
 const st=wallState,r=p.stiffeners[st.selected];if(!r)return;
 const key=Math.abs(r.x1-r.x2)<.01?'x':Math.abs(r.y1-r.y2)<.01?'y':null;if(!key)return;
 const u=key+'1',v=key+'2',span=wallSize(p,r.face)[key==='x'?0:1];
 const group=p.stiffeners.map((s,i)=>({s,i})).filter(({s})=>s.face===r.face&&Math.abs(s[u]-s[v])<.01).sort((a,b)=>a.s[u]-b.s[u]);
 if(group.length<2)return;
 const step=(span-group.reduce((n,a)=>n+a.s.b,0))/(group.length+1);if(step<=0)return;
 const list=p.stiffeners.slice();let ofs=step;
 for(const {s,i} of group){
  const center=ofs+s.b/2;list[i]={...s,[u]:center,[v]:center};ofs+=s.b+step
 }
 if(!apply)return list;
 const q={...p,stiffeners:list};
 if(list.some((s,i)=>ribProblem(q,i)&&!ribProblem(p,i)))return notify('Выравнивание создаёт пересечение. Измените длину или положение соседних деталей.');
 replace(q);notify('Свободные просветы по '+fmt(step,2)+' мм.')
}

;// User-triggered one-step adjustments. Never infer measured driver data.
// Re-evaluate the exact proposal, reject newly introduced hard conflicts,
// and commit a single history entry only if the requested issue clears.
function fixIssue(issue){
 const text=issue?.s||'';
 if(issue?.song13){
  if($('dialog')?.open)$('dialog').close();
  showPage('port');
  const target=$('songPort13')||$('detailTabs');
  if(target){
   target.setAttribute('tabindex','-1');
   target.focus({preventScroll:true});
   target.scrollIntoView({block:'center',inline:'nearest'})
  }
  return false
 }
 if(text.startsWith('Замер T/S.')){openMeter(p);return false}
 if(text.startsWith('Магнит.')){focusMotor();notify('Уточните данные магнита по замерам или паспорту.');return false}
 if(text.startsWith('Проставка пары')){replace({...p,isoGap:Math.min(500,Math.ceil(2*p.xmax+5))});return true}
 if(text.startsWith('Выборка под фланец')){replace(changeSeat(p,'front','single'));return true}
 const kinds=[
  ['bounds',/^Динамик выходит|^Фланец заходит|^Вырез динамика пересекает/],
  ['cut',/^Монтажный вырез|^Диаметр выреза/],['sd',/^Площадь Sd/],
  ['channel',/^Канал пересекает/],['touch',/^Динамик пересекается/],
  ['length',/^Длина порта меньше/],['rear',/^Порт упирается|^Зазор за портом/],['elbow',/^Зазор у выхода Г-порта/],
  ['narrow',/^Узкая щель/],['gap',/^Перекрыта ось|^Зазор за керном|^Площадь бокового выхода|^Магнит не помещается|^Глубина динамика превышает/],
  ['tap',/^Динамик попал на поворот/],['small',/^Узкое сечение/],
  ['mouth',/^Устье должно быть не меньше/],['throat',/^Горло шире/],['compression',/^Высокое отношение/],
  ['load',/^Превышен Xmax|^Пик в порте|^Расчётное рассеяние/],
  ['limits',/^Укажите Xmax/],['estimated',/^Проверьте оценки/],['band',/^ФВЧ задан/],
  ['volume',/^Проверьте объём|^Не осталось свободного|^Уменьшите вытеснение|^Вытеснение превышает|^Вытеснение распределено/],
  ['exit',/^Устье должно находиться|^Часть устья закрыта|^Центр устья перекрыт|^Перегородка перекрывает центр/],
  ['cross',/^Пересечение перегородок/],['bridge',/^Не найден сквозной|^Изолированные полости|^Возможное сужение/],
  ['attach',/^Есть свободная перегородка/],['joint',/^Объём досок оценён/],
  ['inlet',/^На оси динамика|^Перегородка перекрывает точку|^Подвод у динамика/],
  ['empty',/^Нет перегородок/],['edge',/^Проверьте длину и границы/],
  ['path',/^Сложная полость|^Не удалось определить проходное|^Для камеры обратного/]
 ];
 const kind=s=>kinds.find(([,re])=>re.test(s))?.[0]||s;
 const type=kind(text),step=v=>Math.ceil(v*10)/10;
 const prior=issues.filter(x=>x.level==='bad').map(x=>kind(x.s));
 const problem=i=>kind(i.s)===type;
 const focus=(id,note,group='box')=>{
  if($('dialog')?.open)$('dialog').close();
  changeTab(group);
  if(group==='speaker')section9(['driverDepth','diam','disp','cut','flange','isoGap'].includes(id)?'size':'ts');
  const el=$(id.startsWith('#')?id.slice(1):'v_'+id);
  if(group==='box'&&el)revealBox10(el);
  if(el){el.scrollIntoView({block:'center'});el.focus();if(el.type==='number')el.select()}
  notify(note);return false
 };
 const direct=(k,s)=>{
  if(p.dims&&['diam','depth','cut','disp'].includes(k)&&typeof openDimensions==='function'){
   openDimensions();notify(s);return false
  }
  return focus(k==='depth'?'driverDepth':k,s,'speaker')
 };
 let calls=0;
 function commit(candidate,note){
  if(!candidate||calls>=16)return false;
  let q,e;
  try{
   q=validate({...candidate});if(JSON.stringify(q)===JSON.stringify(p))return false;
   calls++;e=evaluateCandidate(q);
  }catch{return false}
  if(!e||!e.issues||e.issues.some(problem)||(!e.result&&result))return false;
  if((type==='joint'||type==='cross')&&e.issues.some(x=>kind(x.s)==='attach')&&!issues.some(x=>kind(x.s)==='attach'))return false;
  const remaining=prior.slice();
  for(const x of e.issues)if(x.level==='bad'){
   const i=remaining.indexOf(kind(x.s));
   if(i<0)return false;
   remaining.splice(i,1)
  }
  if($('dialog')?.open)$('dialog').close();
  replace(q);notify(note+' · Отменить можно по Ctrl+Z');return true
 }
 if(type==='cut')return direct('cut','Измерьте вырез под корзину. Его диаметр должен быть меньше диаметра фланца.');
 if(type==='sd')return direct('sd','Сверьте Sd в см² и Ø фланца в мм с паспортом динамика.');
 if(type==='limits')return direct(!p.xmax?'xmax':'pe','Введите паспортные Xmax в одну сторону и Pe в ваттах.');
 if(type==='estimated')return direct(/фланца/i.test(text)?'diam':/глубин/i.test(text)?'depth':'disp','Замените оценки на измеренные размеры и вытеснение динамика.');
 if(type==='load'&&result){
  const max=k=>result.rows.reduce((a,b)=>Math.max(a,b[k]),0);
  const factor=Math.min(1,p.xmax?p.xmax/max('exc'):1,(p.vent||p.fold)?p.airlimit/max('air'):1,p.pe?Math.sqrt(pairPe(p)/max('power')):1);
  // RMS amplitude is linear in voltage, heating in Re is quadratic.
  const volts=Math.max(.01,Math.floor(1000*p.volts*factor*.99)/1000);
  if(volts<p.volts&&commit({...p,volts},'Напряжение снижено с '+fmt(p.volts,3)+' до '+fmt(volts,3)+' В RMS'))return true;
  return focus('volts','Нужен другой режим усилителя или фильтра. Пределы динамика сохранены.','signal')
 }
 if(type==='band'){
  const hp=p.hp===p.lp?round(p.lp/2):p.lp,lp=p.hp;
  if(commit({...p,hp,lp},'Полоса фильтров '+fmt(hp,2)+'–'+fmt(lp,2)+' Гц'))return true;
  return focus('hp','Задайте частоту ФВЧ ниже частоты ФНЧ.','signal')
 }
 if(['mouth','throat','compression'].includes(type)){
  const s1=type==='throat'?Math.floor(100*Math.PI*p.diam*p.diam/400)/100:type==='compression'?Math.ceil(p.sd*25)/100:p.s1;
  const s2=Math.max(p.s2,s1);
  if(commit({...p,s1,s2},'Горло '+fmt(s1,2)+' см², устье '+fmt(s2,2)+' см²'))return true;
  return focus('s1','Согласуйте площади S1 и S2 с размерами динамика.')
 }
 const R=p.diam/2,t=p.t,margin=R+t+1;
 const needGap=Math.max(1,p.ventMin||0,(p.ventDia||0)/4);
 const depthNeeded=step(p.depth+t+needGap+.1);
 function expand(w,h,d){
  const q={...p,w:step(Math.max(p.w,w)),h:step(Math.max(p.h,h)),d:step(Math.max(p.d,d))};
  if(Math.max(q.w,q.h,q.d)>3000)return null;
  if(q.free||q.fold)return adjust(q);
  return fitPort(q)
 }
 function rearFix(){
  if(isElbow(p)){
   const f=Elbow29.frame(p),k=['w','h','d'][PR25.axis(DW29.key(p))];
   const q={...p,[k]:step(Math.max(p[k],p.depth+needGap+2*t+p.sh+.5))};
   q.pl=round(Elbow29.frame(q).D+f.up);
   return q[k]<=3000&&fitPort(q)&&commit(q,'Габариты увеличены с сохранением второй доски. Проверьте настройку.')
  }
  const required=p.vent?Math.max(p.slot?Math.min(p.sw,p.sh):Tube29.major(p),port().gap13?.reference||0):0;
  const req=p.vent?p.pl+t+required+1:0;
  let q=expand(0,0,Math.max(depthNeeded,req));
  if(q&&commit(q,'Глубина короба '+fmt(q.d)+' мм'))return true;
  if(p.vent&&type==='rear'){
   const pl=Math.floor(p.d-t-required-1);
   if(pl>=t&&commit({...p,pl},'Порт укорочен до '+pl+' мм. Настройка изменилась'))return true
  }
  return false
 }
 if(type==='length'){
  const pl=t;
  if(commit({...p,pl},'Длина порта доведена до толщины фасада '+fmt(t)+' мм'))return true
 }
 if(type==='rear'&&rearFix())return true;
 if(type==='elbow'&&isElbow(p)){
  const b=port(),required=Math.max(p.sh,b.gap13?.reference||0);
  const f=Elbow29.frame(p),up=Math.floor((f.H-3*t-p.sh-required)*10+1e-8)/10;
  if(up>=1&&commit({...p,pl:round(f.D+up)},'Участок после поворота укорочен до '+fmt(up)+' мм. Проверьте новую настройку Fb.'))return true;
  const dims=[0,0,0];dims[f.v]=f.H+required-b.topGap+.1;
  const q=expand(...dims);
  if(q&&commit(q,'Габариты увеличены для выхода порта. Проверьте новую настройку Fb.'))return true;
  return focus('pl','Не удалось открыть выход Г-порта без новых пересечений. Проверьте высоту и длину щели.')
 }
 // Preserve aperture, rib offset and the original driver wherever practical.
 // Candidate placements are ranked by movement, and cabinet expansion is last.
 function place(src,reason=''){
  const r=src.diam/2,m=r+src.t+1;
  let w=Math.max(src.w,2*m),h=Math.max(src.h,2*m);
  if(src.vent){
   const b=port(src);
   if(src.side22)w=Math.max(w,src.diam+src.sw+3*t+3);
   else if(!src.floor){w=Math.max(w,2*t+b.u);h=Math.max(h,2*t+b.v)}
   else h=Math.max(h,src.diam+src.sh+3*t+3)
  }
  if(w>3000||h>3000)return false;
  let q=src.fold?expand(w,h,0):fitPort({...src,w:step(w),h:step(h)});
  if(!q)return false;
  function arrange(a){
   const u=port(a),x=clamp(a.x,m,a.w-m),y=clamp(a.y,m,a.h-m);
   if(a.vent&&a.side22)return {...a,x:a.side22==='left'?Math.max(x,2*t+a.sw+r+1):Math.min(x,a.w-2*t-a.sw-r-1),y};
   if(!a.vent||a.floor||Dock26.active(a)){
    if(Dock26.active(a))return fitPort({...a,x,y},true);
    const cy=a.vent&&a.floor?Math.min(y,a.h-2*t-a.sh-r-1):y;
    return {...a,x,y:cy}
   }
   const x0=t+u.u/2,x1=a.w-x0,y0=t+u.v/2,y1=a.h-y0;
   const px=clamp(a.px,x0,x1),py=clamp(a.py,y0,y1);
   const cx=r+u.u/2+1,cy=r+u.v/2+1;
   let best=null,score=Infinity;
   for(const X of [x,m,a.w-m,px-cx,px+cx])for(const Y of [y,m,a.h-m,py-cy,py+cy]){
    if(X<m||X>a.w-m||Y<m||Y>a.h-m)continue;
    for(const P of [px,x0,x1,X-cx,X+cx])for(const Q of [py,y0,y1,Y-cy,Y+cy]){
     if(P<x0||P>x1||Q<y0||Q>y1)continue;
     const v=(X-a.x)**2+(Y-a.y)**2+(P-a.px)**2+(Q-a.py)**2;if(v>=score)continue;
     const b={...a,x:X,y:Y,px:P,py:Q};if(a.rib){const delta=a.ribDir==='h'?Q-a.py:P-a.px;b.ribX+=delta;if(a.ribCount===2)b.ribX2+=delta}
     if(clearance(b)<.5)continue;
     best=b;score=v
    }
   }
   return best
  }
  let b=arrange(q);
  if(!b&&q.vent&&!q.floor){
   const dim=port(q),W=2*t+q.diam+dim.u+4,H=2*t+q.diam+dim.v+4;
   b=arrange(W-w<=H-h?{...q,w:W}:{...q,h:H})
  }
  if(!b)return false;
  const changed=b.w!==p.w||b.h!==p.h;
  const note=reason||(p.vent?'Скорректировано положение динамика и порта':'Скорректировано положение динамика');
  return commit(b,note+(changed?'. Фасад '+fmt(b.w)+' × '+fmt(b.h)+' мм':''))
 }
 if(['bounds','channel','touch'].includes(type)&&place(p))return true;
 if(type==='narrow'&&p.slot){
  const wide=p.sw>p.sh;
  let sw=p.sw,sh=p.sh;
  if(p.side22)sw=step(p.sh/5.99);
  else if(p.floor)sh=step(p.sw/5.99);
  else{
   const short=step(Math.sqrt(p.sw*p.sh/5.95)),long=round(p.sw*p.sh/short);
   sw=wide?long:short;sh=wide?short:long
  }
  const q={...p,sw,sh};
  if(isElbow(q)){
   // Use the same local datum as a direct resize. A correction to the
   // slot aspect ratio must not re-centre the user's offset dividers.
   Elbow29.sync(q);
   if(p.rib)Elbow29.follow(q,p)
  }else if(p.rib){
   const a=portRibLayout(p);
   if(p.ribH===a.reach)q.ribH=portRibLayout(q).reach;
   if(q.floor){q.py=q.h-q.t-sh/2;q.px=q.w/2}
   if(view.magnet)alignPortRibs(q)
  }
  if((!p.rib||portRibLayout(q).span>p.ribT*p.ribCount+1&&portRibLayout(q).reach>=q.ribH)&&place(q,'Щель '+fmt(sw)+' × '+fmt(sh)+' мм. Проверьте настройку'))return true;
  return focus('sh','Проверьте сечение и ребро. Отношение сторон щели желательно не выше 6.')
 }
 // Depth and cooling: move the actual obstructor, never change the
 // required gap, magnet, or vent diameter. Retain all the panels.
 if(type==='gap'){
  const target=p.depth+needGap+.2;
  const obstacle=cooling?.obstacle||'';
  const i=Number(obstacle.match(/^Перегородка №(\d+)/)?.[1]||0)-1;
  const rib=Number(obstacle.match(/^Ребро №(\d+)/)?.[1]||0)-1;
  const delta=step(Math.max(0,needGap+.2-(cooling?.minGap??Infinity)));
  if(rib>=0&&p.stiffeners[rib]){
   const r=p.stiffeners[rib];
   if(r.face==='back'){
    const q=expand(0,0,target+r.h+t);
    if(q&&commit(q,'Глубина увеличена до '+fmt(q.d)+' мм для зазора за магнитом'))return true
   }
   const next=ribCandidate(r,rib,false,needGap);
   if(next){
    const stiffeners=p.stiffeners.slice();stiffeners[rib]=next;
    if(commit({...p,stiffeners},'Ребро №'+(rib+1)+' сдвинуто от оси динамика'))return true
   }
  }
  if(p.fold&&i>=0){
   if(p.free&&p.boards[i]){
    const b=p.boards[i];
    // Keep an angled panel's orientation. Moving an end glued to a front
    // or rear face would disconnect it, so try a different correction.
    if(Math.min(b.z1,b.z2)>t+.25&&Math.max(b.z1,b.z2)+delta<=p.d-t){
     const boards=p.boards.slice();
     boards[i]={...b,z1:round(b.z1+delta),z2:round(b.z2+delta)};
     if(commit({...p,boards},'Перегородка '+(i+1)+' сдвинута от динамика'))return true
    }
   }else if(!p.free&&p.walls[i]){
    const walls=p.walls.slice();walls[i]={...walls[i],z:step(target+t/2)};
    if(commit({...p,walls},'Увеличен зазор у перегородки '+(i+1)))return true
   }
   // When the next pass is in the way, add the missing distance before
   // the entire maze. The other clear sections, bends and exit stay intact.
   const depth=step(p.d+delta),shift=depth-p.d;
   if(shift>0&&depth<=3000&&(!p.free||p.boards.every(b=>Math.min(b.z1,b.z2)>t+.25))){
    const q={...p,d:depth};
    if(p.free){
     q.boards=p.boards.map(b=>({...b,z1:round(b.z1+shift),z2:round(b.z2+shift)}));
     q.exitZ=round(p.exitZ+shift)
    }else q.walls=p.walls.map(b=>({...b,z:round(b.z+shift)}));
    if(commit(q,'Глубина увеличена до '+fmt(depth)+' мм. Лабиринт сдвинут к задней стенке'))return true
   }
   const wr=p.free?p.boards[i]:p.walls[i];
   const start=p.free?Math.min(wr?.z1,wr?.z2):wr?.z;
   if(start>t){
    const d=step(2*t+(p.d-2*t)*Math.max(1,(target-t/2)/(start-t)));
    const q=expand(0,0,d);
    if(q&&commit(q,'Глубина увеличена до '+fmt(d)+' мм, положения перегородок пересчитаны'))return true
   }
  }
  if(p.d-t<target&&rearFix())return true;
  if(p.vent&&place(p))return true;
  if(!p.fold&&rearFix())return true
 }
 if(type==='tap'){
  const x=round(Math.min(p.w-margin,p.t+geometry.segs[0].len-1));
  if(x>=margin&&commit({...p,x},'Динамик перенесён на первый ход, X '+fmt(x)+' мм'))return true
 }
 if(type==='small'&&!p.free){
  const min=step(p.sd*20/(p.h-2*t)+.1);
  const walls=p.walls.map(a=>({...a,gap:Math.max(a.gap,min)}));
  if(commit({...p,walls},'Расширены узкие проходы между торцами и стенками'))return true;
  const minArea=Math.min(...geometry.segments.map(a=>a.area));
  if(minArea>0){
   const q=expand(0,2*t+(p.h-2*t)*p.sd*.201/minArea,0);
   if(q&&commit(q,'Высота короба увеличена до '+fmt(q.h)+' мм'))return true
  }
 }
 if(type==='volume'){
  const intern=(p.w-2*t)*(p.h-2*t);
  const occupied=driverLitres21(p)+p.brace+(p.fold?0:ribLitres(p))+(p.vent?port(p).dispMm3/1e6:0);
  const d=step(Math.max(depthNeeded,2*t+1e6*(occupied+Math.max(1,occupied*.1))/intern));
  if(!p.fold&&d>p.d){
   const q=expand(0,0,d);if(q&&commit(q,'Глубина '+fmt(d)+' мм. Проверьте полезный объём'))return true
  }
  if(p.fold){
   for(const k of [1.12,1.3,1.55,2]){
    for(const q of [expand(0,p.h*k,0),expand(0,0,p.d*k)])if(q&&commit(q,'Увеличен объём канала. Короб '+[q.w,q.h,q.d].map(x=>fmt(x)).join(' × ')+' мм'))return true
   }
  }
 }
 if(p.free){
  const W=p.w-2*t,D=p.d-2*t,X=p.w-t,Z=p.d-t;
  const count=p.boards.length;
  const bad=geometry?.invalid||[];
  const order=[...new Set([...bad,view.selected,...p.boards.map((a,i)=>i)])].filter(i=>p.boards[i]);
  const boardFix=(i,b)=>{
   if(lenBoard(b)<10)return false;
   const boards=p.boards.slice();boards[i]=b;
   return commit({...p,boards},'Скорректирована перегородка '+(i+1)+'. Проверьте новый путь')
  };
  if(type==='edge'){
   const i=bad[0];if(p.boards[i]){
    const b={...p.boards[i]};for(const j of [1,2]){b['x'+j]=clamp(b['x'+j],t,X);b['z'+j]=clamp(b['z'+j],t,Z)}
    if(boardFix(i,b))return true
   }
  }
  if(type==='cross'&&bad.length>1||type==='joint'){
   // Intersect the extended centre segments. Try first trimming the
   // shorter overhang on either board back to the intersected face.
   const changes=[];
   const target=type==='cross'?bad:order;
   for(const i of target)for(const j of target){
    const a=p.boards[i],b=p.boards[j];
    if(!a||!b||i===j)continue;
    const dx=a.x2-a.x1,dz=a.z2-a.z1,ux=b.x2-b.x1,uz=b.z2-b.z1;
    const det=dx*uz-dz*ux;
    if(Math.abs(det)>1e-4){
     const u=((b.x1-a.x1)*uz-(b.z1-a.z1)*ux)/det;
     // Centreline intersection plus the projection of both half widths
     // onto the receiving board's normal. Keep contact without overlap.
     const cos=Math.abs(dx*ux+dz*uz)/(lenBoard(a)*lenBoard(b));
     const padding=t/2*(1+cos)*lenBoard(b)/Math.abs(det);
     const v=((b.x1-a.x1)*dz-(b.z1-a.z1)*dx)/det;
     if(v<-.001||v>1.001)continue;
     for(const k of [1,2]){
      const f=u+(k===1?padding:-padding),portion=k===1?f:1-f;
      if(portion<=0||portion>.6||type==='joint'&&Math.abs(u-(k-1))*lenBoard(a)>t*1.5)continue;
      changes.push({i,cost:lenBoard(a)*portion,b:{...a,['x'+k]:round(a.x1+f*dx),['z'+k]:round(a.z1+f*dz)}})
     }
    }
    if(type==='joint')continue;
    const l=lenBoard(a);
    for(const shift of [t+1,-t-1]){
     const sx=-dz/l*shift,sz=dx/l*shift;
     changes.push({i,cost:Math.abs(shift),b:{x1:round(a.x1+sx),z1:round(a.z1+sz),x2:round(a.x2+sx),z2:round(a.z2+sz)}})
    }
   }
   for(const a of changes.sort((a,b)=>a.cost-b.cost))if(boardFix(a.i,a.b))return true
  }
  if(type==='attach'){
   const changes=[];
   for(const i of order){
    const a=p.boards[i];
    if(Math.min(a.x1-t,a.x2-t,X-a.x1,X-a.x2,a.z1-t,a.z2-t,Z-a.z1,Z-a.z2)<.25)continue;
    for(const j of [1,2])for(const axis of ['x','z'])for(const pos of [t,axis==='x'?X:Z]){
     const k=axis+j,b={...a,[k]:pos};
     changes.push({i,b,cost:Math.abs(a[k]-pos)})
    }
   }
   for(const a of changes.sort((a,b)=>a.cost-b.cost).slice(0,8)){
    if(a.cost>Math.max(t*4,lenBoard(a.b)*.45))break;
    if(boardFix(a.i,a.b))return true
   }
  }
  if(type==='inlet'||type==='gap'){
   for(const dx of [-t*1.5,t*1.5,-p.diam/4,p.diam/4,-p.diam/2,p.diam/2]){
    const x=round(clamp(p.x+dx,margin,p.w-margin));
    if(commit({...p,x},'Динамик смещён от преграды, X '+fmt(x)+' мм'))return true
   }
  }
  if(['exit','cross','bridge','inlet','path','gap'].includes(type)){
   // Open a local channel without deleting or flipping any of the panels.
   const candidates=[];
   for(const i of order){
    const a=p.boards[i],L=lenBoard(a);
    for(const k of [1,2]){
     const l=3-k,x=a['x'+k],z=a['z'+k];
     const border=Math.min(x-t,X-x,z-t,Z-z);
     const priority=type==='exit'?Math.hypot(x-(p.exitSide==='left'?t:X),z-p.exitZ)
       :type==='gap'||type==='inlet'?Math.hypot(x-p.x,z-p.depth)
       :border;
     const shift=Math.max(25,1.5*t);
     if(shift>L*.45)continue;
     const f=shift/L;
     const b={...a,['x'+k]:round(x+f*(a['x'+l]-x)),['z'+k]:round(z+f*(a['z'+l]-z))};
     candidates.push({b,i,priority})
    }
   }
   for(const {i,b} of candidates.sort((a,b)=>a.priority-b.priority)){
    if(boardFix(i,b))return true
   }
  }
  if(type==='empty'&&!count){
   const z=round(t+D*.5),gap=Math.min(W*.35,Math.max(30,p.exitW)),right=p.exitSide==='right';
   if(z>p.depth+needGap+t/2&&p.exitZ>z+t/2){
    const boards=[{x1:right?t+gap:t,x2:right?X:X-gap,z1:z,z2:z}];
    if(commit({...p,boards},'Установлена одна перегородка напротив выхода'))return true
   }
   return focus('#drawPanel','Нажмите «Нарисовать» и проведите перегородку на плане.')
  }
  if(bad.length)view.selected=bad[0];
  if(type==='path')return focus('#waveBtn','Расчёт одномерный. Проверьте резонанс в 2D или упростите путь.');
  if(type==='exit')return focus(count?'#fp_x1':'#drawPanel','Проверьте положение перегородки у выхода. Ширина прохода должна быть от 20 мм.');
  return focus(count?'#fp_x1':'#drawPanel','Однозначное исправление не найдено. Проверьте торцы и зазоры на плане.')
 }
 if(type==='volume'&&p.horn)return direct('sd','Сверьте единицы Sd, Vas и Fs, затем проверьте объём камеры.');
 if(type==='gap')return focus('d','Увеличьте расстояние за магнитом, сохранив паспортный минимум.');
 if(type==='small'||type==='tap')return focus('#boardGap','Проверьте торцевые зазоры и ширину ходов.');
 if(type==='narrow')return focus('sh','Проверьте высоту и ширину порта.');
 if(type==='rear'||type==='length')return focus('pl','Не удалось разместить порт. Проверьте длину и размеры короба.');
 if(type==='bounds'||type==='touch'||type==='channel')return focus('w','Увеличьте фасад для размещения динамика и канала.');
 return focus('d','Проверьте размеры и объём. Изменения не внесены.')
}


;/* RIS Box — deterministic candidate search, all dimensions in mm.
 * Closed box: https://engineering.purdue.edu/ece103/LectureNotes/SRS_Loudspeaker_Parameters.pdf
 * Vent model follows Small (https://aes.org/publications/elibrary/elibrary-page/?id=1951).
 * The ranking weights and search bounds below express design preferences;
 * they are not physical constants, safety limits, or manufacturer ratings.
 */
function designBox(p,kind,goal={}) {
  const fail=reason=>({q:null,reason,warnings:[],metrics:null});
  const engine=typeof simulate==='function'?simulate:require('./physics.js');
  const pi=Math.PI, vent=kind==='vented', port=goal.port||'tube';
  const bend=vent&&port==='elbow';
  const floor=vent&&(port==='floor'||bend),slot=vent&&port!=='tube';
  const phi=v=>Number(v.toFixed(1)), text=v=>String(phi(v)).replace('.',',');
  const up=x=>Math.ceil(x*10-1e-7)/10, down=x=>Math.floor(x*10+1e-7)/10;
  const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
  const options=['width','height','depth','vb','fb','qtc'];
  if((!vent&&kind!=='sealed')||(vent&&!['tube','slot','floor','elbow'].includes(port)))
    return fail('Неизвестный тип оформления или порта.');
  if(options.some(k=>goal[k]!=null && goal[k]!==0 && !(Number.isFinite(goal[k])&&goal[k]>0)))
    return fail('Проверьте объём, настройку, добротность и ограничения габаритов.');
  const q0={speed:343,end:.732,airlimit:17,rs:0,ql:7,hp:0,lp:0,dist:1,angle:0,
    le:0,disp:0,cut:0,volts:2.83,ventDia:0,ventMin:0,pe:0,xmax:0,isobaric:'single',
    pd:75,pl:180,sw:60,sh:100,px:0,py:0,...p,ph29:null,
    bevelOuter:p.bevelOuter??0,bevelInner:p.bevelInner??0,
    edgeOuter:p.edgeOuter??'chamfer',edgeInner:p.edgeInner??'chamfer',
    fold:'',free:false,boards:[],walls:[],stiffeners:[],brace:0,rib:false,ribCount:1,
    activePR25:false,ribDir:'v',ribUp:false,horn:false,thermal:'cold',vent,slot,floor,bend,
    portWall26:'front',portEdge29:null,driverWall29:'front',side22:null,ports20:null,fins18:null};
  const {t,diam,cut,airlimit,speed,end}=q0,depth=isPair(q0)&&q0.isoLayout22==='back'?t:q0.depth,disp=isPair(q0)&&q0.isoLayout22==='back'?isoDimensions29(q0).displacement:q0.disp;
  if(!['fs','re','qes','qms','vas','sd','t','depth','diam','volts','speed','airlimit'].every(k=>Number.isFinite(q0[k])&&q0[k]>0)
    || !(Number.isFinite(disp)&&(disp>=0||isPair(q0)&&q0.isoLayout22==='back'||q0.refVolume>=0&&disp>=-(q0.contour29?Frame29.area(q0.contour29.cut):pi*cut**2/4)*t/1e6)&&cut>=0&&cut<diam&&q0.sd<=(q0.contour29?Frame29.area(q0.contour29.frame)/100:pi*diam**2/400)))
    return fail('Проверьте исходные параметры, диаметр фланца, вырез и площадь Sd.');
  if(slot&&![q0.bevelOuter,q0.bevelInner].every(v=>Number.isFinite(v)&&v>=0))
    return fail('Укажите неотрицательные размеры фасок или скруглений щели в миллиметрах.');
  if(slot&&![q0.edgeOuter,q0.edgeInner].every(v=>v==='chamfer'||v==='radius'))
    return fail('Выберите фаску или скругление для каждой кромки щели.');
  const edgeLimit=slot?Math.max(0,t-1):0;
  const outer=slot?Math.min(q0.bevelOuter,edgeLimit):0, inner=slot?Math.min(q0.bevelInner,edgeLimit):0;
  const pair=q0.isobaric==='parallel'||q0.isobaric==='series';
  // Depth bounds include everything forward of the outside baffle plane.
  // Legacy inputs lacking a flange keep zero projection for single drivers.
  const projection=typeof driverExtension==='function'?driverExtension:require('./mounting.js').driverExtension;
  const extension=projection({...q0,driverDepth:q0.driverDepth??depth,flange:q0.flange??0,isoGap:q0.isoGap??0});
  if(!Number.isFinite(extension)||extension<0)return fail('Проверьте размер фланца и глубину установки.');
  function equivalent(q){
    if(!pair)return q;
    if(typeof acousticPair==='function')return acousticPair({...q});
    const k=q.isobaric==='series'?2:.5;
    return {...q,vas:q.vas/2,pe:q.pe*2,re:q.re*k,le:q.le*k};
  }
  const eq=equivalent(q0), {fs,vas}=eq;
  const fill=typeof fillParameters==='function'?fillParameters(q0):engine.fillParameters(q0);
  const gamma=fill.gamma, losses=fill.active?1/q0.ql+1/fill.qa:0;
  const qt=1/(1/eq.qms+eq.re/((eq.re+eq.rs)*eq.qes));
  const widthMax=down(Math.min(3000,goal.width||3000)-2*t);
  const heightMax=down(Math.min(3000,goal.height||3000)-2*t);
  const depthMax=down(Math.min(3000,(goal.depth||Infinity)-extension)-2*t);
  const radius=diam/2;
  // Normal layout keeps the flange clear of the cabinet sides. The compact
  // fallback permits flange overlap, never overlap of a known cutout.
  const minR=q0.mount==='rear'?radius:Math.max((cut||diam)/2,radius-t+1);
  const minW=up(Math.max(100-2*t,2*minR));
  const clearance=Math.max(1,q0.ventMin||0,(q0.ventDia||0)/4);
  const minD=up(Math.max(1,60-2*t,depth-t+clearance));
  const minShell=vent&&bend?Math.max(minD,up(depth+5+clearance),up(t+6)):minD;
  if(widthMax<minW||heightMax<minW)
    return fail('Для динамика нужен фасад не меньше '+text(minW+2*t)+' × '+text(minW+2*t)+' мм.');
  if(depthMax<minShell)
    return fail('С учётом зазора за магнитом'+(pair?' и выступа пары':extension?' и фланца':'')+' нужна общая глубина от '+text(minShell+2*t+extension)+' мм.');
  const maxLitres=widthMax*heightMax*depthMax/1e6-disp;
  const minLitres=Math.max(.001,minW*minW*minD/1e6-disp);
  if(maxLitres<=0 || (goal.vb&&goal.vb>maxLitres+.001))
    return fail('При этих габаритах до вычета порта доступно не более '+text(Math.max(0,maxLitres))+' л.');
  const target=goal.qtc||Math.SQRT1_2;
  // Solve the damped closed-box Qtc for actual (not equivalent) litres.
  const Qfree=1/(1/qt+losses), inverseRatio=qt*(1/target-losses);
  const sealedV=inverseRatio<=0?0:inverseRatio>=1?Infinity:
                vas/gamma*inverseRatio**2/(1-inverseRatio**2);
  const warnings=[];
  let tested=0,best=null;
  // Retain only the final costs per feasible Vb/Fb, never full response rows.
  const ranked=[];
  // For a fixed pair of edge profiles and no dividers, the length correction
  // depends only on the throat. Reuse it across all Vb and Fb candidates.
  const profiles=outer||inner?new Map():null;
  const geometry=typeof portGeometry==='function'?portGeometry:engine.portGeometry;
  const inverse=profiles&&(typeof portLength==='function'?portLength:engine.portLength);
  function profile(sw,sh){
    const key=sw+':'+sh;
    if(!profiles.has(key)){
      // A reference duct with room for both lips. At an elbow the rise
      // contributes a separate shift, already included in leff.
      const d=sh+4*t+2;
      const probe={slot,vent,floor,bend,sw,sh,t,end,speed,fill:q0.fill,fillProfiles:q0.fillProfiles,fillMaterial:q0.fillMaterial,
        w:sw+2*t,h:d,d,pl:bend?d+2*t:2*t,px:t+sw/2,py:t+sh/2,
        bevelOuter:outer,bevelInner:inner,edgeOuter:q0.edgeOuter,edgeInner:q0.edgeInner};
      const g=geometry(probe);
      // The reference duct only describes the edge profiles. Its artificial
      // rear wall / lid must never detune an actual, unobstructed candidate.
      profiles.set(key,{probe,shift:(g.gap13?.leff0??g.leff)-probe.pl});
    }
    return profiles.get(key);
  }
  // Internal cross-section times depth equals air + driver + port envelope.
  // Search side-by-side, stacked and opposite-corner placements. For each
  // footprint solve the admissible depth interval before rounding to 0.1 mm.
  function layouts(vb,fb){
    const choices=[],short=[];
    const V=(vb+disp)*1e6;
    if(!(V>0))return choices;
    function aperture(pd,sw,sh,Wfixed,shortD=0){
      const area=slot?sw*sh:pi*pd*pd/4;
      const eqD=slot?Math.sqrt(area*4/pi):pd;
      const u=!vent?0:!slot?pd+6:floor?sw:sw+2*t;
      const v=!vent?0:!slot?pd+6:floor?sh+t:sh+2*t;
      if(u>widthMax||v>heightMax)return;
      const A=slot?u*v:pi*u*v/4;
      const lip=profiles&&profile(sw,sh);
      let pl=vent?phi(area/(vb*gamma*(2*pi*fb/speed)**2)-(lip?lip.shift:end*eqD)):0;
      if(shortD){
        // A short flare can have two mathematical roots. Exclude cuts
        // requiring a longer duct than the available gross volume allows.
        const room=((Wfixed||widthMax)*heightMax*shortD-V)/A-(bend?shortD:0);
        const bevelInner=clamp(room-1,0,inner);
        pl=phi(inverse({...lip.probe,d:shortD+2*t,h:heightMax+2*t,bevelInner},vb,fb));
      }
      if(vent&&(!Number.isFinite(pl)||pl<t||pl>5000))return;
      if(!bend&&inner&&!shortD&&pl<t+1+inner-1e-8){
        short.push(()=>aperture(pd,sw,sh,Wfixed,depthMax));
        return;
      }
      if(vent&&!bend&&pl>=depthMax+t)return;
      const volume=V+(vent?A*(pl-(bend?2*t:t)):0);
      const refSide=Math.cbrt(volume), gap=floor?sh:slot?Math.min(sw,sh):pd;
      let pick=null;
      if(bend){
        // W,H,D here are internal. H*D is fixed for this net target.
        // For an upward outlet, clearance G = H + D + t - sh - pl.
        // Check the balanced shape, both endpoints and the roots for G=sh.
        const W=sw,product=volume/W;
        const minimumD=Math.max(minD,depth+sh+clearance,t+sh+1);
        const lo=up(Math.max(minimumD,product/heightMax));
        // Reserve a 1 mm land above the inside cut. If even the shallowest
        // box clips this lip, solve each short taper at its actual depth.
        const riseMin=1+(shortD?0:inner);
        if(inner&&!shortD&&pl-2*t-lo<riseMin-1e-8){
          // A shorter duct displaces less air. Bound D with a 1 mm rise
          // and the original full length before checking the narrow range.
          const first=up(Math.max(minimumD,(V/W+v)/(heightMax-v)));
          const last=down(Math.min(lo,depthMax,pl-2*t-1));
          if(first<=last&&heightMax>=v+minR+radius+(minR<radius?1:4))
            short.push(()=>{
              const n=choices.length;
              for(let D=first;D<=last&&choices.length===n;D=phi(D+.1))
                aperture(pd,sw,sh,Wfixed,D);
            });
          return;
        }
        for(const R of minR<radius?[radius,minR]:[radius]){
          if(W<2*R)continue;
          const normal=R>=radius, margin=normal?4:1;
          const minimumH=Math.max(minW,2*R,v+R+radius+margin);
          const hi=down(Math.min(depthMax,pl-2*t-riseMin,product/minimumH));
          if(lo>hi)continue;
          const tries=shortD?[shortD]:[lo,hi,clamp(phi(Math.sqrt(product)),lo,hi)];
          const half=(pl+2*sh-t+.1)/2;
          const delta=half*half-product;
          if(!shortD&&delta>0)tries.push(down(half-Math.sqrt(delta)),up(half+Math.sqrt(delta)));
          for(const D of tries){
            if(D<lo||D>hi)continue;
            const H=phi(product/D), rise=pl-2*t-D, pg=H-t-sh-rise;
            // Automatic starting designs reserve the full exit section.
            // Manual editing and portLength also support constricted ports.
            if(H>heightMax||H<minimumH-1e-8||pg<sh-1e-8||rise<1-1e-8)continue;
            const penalty=.3*Math.log(Math.max(W,H,D)/Math.min(W,H,D))+
              .35*(volume-V)/V+(normal?0:2)+.06*Math.max(0,Math.max(sw/sh,sh/sw)-6)+
              .5*Math.max(0,1-rise/t);
            if(!pick||penalty<pick.penalty)pick={W,H,D,x:W/2,y:Math.min((H-v)/2,H-v-margin-radius),
              px:W/2,py:H-sh/2,pl,pd,sw,sh,area,pg,gap:sh,penalty,normal};
          }
          if(pick&&pick.normal&&pick.pg>=sh)break;
        }
        if(pick)choices.push(pick);
        return;
      }
      function attempt(R,angle,relax){
        const normal=R>=radius, margin=normal?4:1;
        const sep=vent?radius+margin+(slot?0:u/2):0;
        const baseX=slot?u:u/2,baseY=slot?v:v/2;
        const offY=angle===0&&vent?0:baseY+sep*Math.sin(angle);
        const stack=angle===pi/2;
        let lW=up(Math.max(minW,2*R,u,vent&&!stack?R+baseX+sep*Math.cos(angle):0));
        let lH=up(Math.max(minW,2*R,v,vent&&angle!==0?R+offY:0));
        const lD=Math.max(minD,vent?up(pl-t+Math.max(1,gap*relax)):0);
        if(lW>widthMax||lH>heightMax||lD>depthMax)return;
        const minArea=volume/depthMax,maxArea=volume/lD;
        const wl=up(Math.max(lW,minArea/heightMax)),wh=down(Math.min(widthMax,maxArea/lH));
        if(wl>wh || Wfixed&&(Wfixed<wl||Wfixed>wh))return;
        const W=Wfixed||clamp(Math.round(refSide*1.12),wl,wh);
        const hl=up(Math.max(lH,minArea/W)),hh=down(Math.min(heightMax,maxArea/W));
        if(hl>hh)return;
        const H=clamp(Math.round(Math.sqrt(volume/W)),hl,hh);
        const D=clamp(phi(volume/(W*H)),lD,depthMax);
        const pg=vent?D+t-pl:0;
        const maxL=Math.max(W,H,D),minL=Math.min(W,H,D);
        const penalty=.3*Math.log(maxL/minL)+.35*(volume-V)/V+
          (normal?0:2)+(vent&&pg<gap?2*(1-pg/gap)+1:0)+
          (slot?.06*Math.max(0,Math.max(sw/sh,sh/sw)-6):0);
        if(pick&&pick.penalty<=penalty)return;
        // Put both centres as far from side walls as the separation permits.
        let x=W/2,y=H/2,px=W/2,py=H/2;
        if(floor) {
          y=Math.min((H-v)/2,H-v-margin-radius);py=H-sh/2;
        } else if(vent){
          if(!stack){
            const slack=Math.max(0,W-R-baseX-sep*Math.cos(angle));
            x=Math.min(W/2,R+slack/2);px=W-u/2-slack/2;
          }
          if(angle!==0){
            const slack=Math.max(0,H-R-offY);
            y=Math.min(H/2,R+slack/2);py=H-v/2-slack/2;
          }
        }
        const layout={W,H,D,x,y,px,py,pl,pd,sw,sh,area,pg,gap,penalty,normal};
        // A freestanding slot can touch other walls, closing escape edges.
        // Test the rounded, installed position before discarding alternatives.
        if(slot&&!floor){
          const outlet=geometry(params(layout)).gap13;
          if(outlet&&(outlet.blocked||outlet.invalid||outlet.active))return;
        }
        pick=layout;
      }
      for(const r of minR<radius?[radius,minR]:[radius]){
        // A shelf has one free edge, a tube reaches equal area at D/4.
        for(const relax of !vent||floor?[1]:slot?[1,.5,0]:[1,.5,.25]){
          if(floor)attempt(r,pi/2,relax);
          else {
            attempt(r,0,relax);
            if(vent){attempt(r,pi/2,relax);attempt(r,pi/4,relax)}
          }
          if(pick&&pick.normal&&pick.pg>=gap)break;
        }
        if(pick&&pick.normal&&pick.pg>=gap)break;
      }
      if(pick)choices.push(pick);
    }
    if(!vent)aperture(0,0,0);
    else if(floor){
      const side=Math.cbrt(V), widths=new Set([minW,up(diam),widthMax,
        ...[.78,.9,1,1.12,1.25,1.45,1.75,2].map(n=>Math.round(side*n))]);
      for(const W of widths){
        if(W<minW||W>widthMax)continue;
        for(let H=5;H<=Math.min(heightMax-t,2000);H+=Math.max(1,Math.floor(H*.095))){
          // Both edge profiles widen the mouth. The plain length remains
          // a lower bound for the required physical length.
          const len=W*H/(vb*gamma*(2*pi*fb/speed)**2)-end*Math.sqrt(4*W*H/pi);
          if(len>=(bend?depthMax+heightMax+t-H+1:depthMax+t+1))break;
          aperture(0,W,H,W);
        }
      }
    } else {
      const diams=new Set([10,25,32,40,50,63,75,80,90,100,110,125,150,160,200,250,300,400,500,600]);
      for(let d=11;d<=600;d*=1.08)diams.add(Math.round(d));
      for(const dia of diams){
        if(!slot)aperture(dia,0,0);
        else for(const ratio of [1.5,3.8]){
          const sw=Math.max(5,Math.round(dia*Math.sqrt(pi/(4*ratio)))),sh=Math.round(sw*ratio);
          aperture(0,sw,sh);aperture(0,sh,sw);
        }
      }
    }
    // A clipped lip is a fallback only if the requested profile will not fit.
    if(!choices.length)for(const retry of short)retry();
    return choices;
  }
  function params(l){
    const center=n=>Number(n.toFixed(3));
    const q={...q0,w:phi(l.W+2*t),h:phi(l.H+2*t),d:phi(l.D+2*t),
             x:center(l.x+t),y:center(l.y+t),px:center(l.px+t),py:center(l.py+t)};
    if(vent){
      q.pl=l.pl;
      if(slot){
        q.sw=l.sw;q.sh=l.sh;
        q.bevelOuter=outer;
        q.bevelInner=Math.min(inner,Math.max(0,Number((q.pl-(bend?q.d:t)-1).toFixed(8))));
      }else {q.pd=l.pd;q.ph29=null}
      if(floor){q.px=q.w/2;q.py=q.h-t-q.sh/2}
    }
    q.ribX=q.px;q.ribX2=Math.min(3000,phi(q.px+q.sw/4));
    return q;
  }
  const high=Math.min(500,Math.max(100,fs*3.2)),low=Math.min(high*.75,fs*1.35);
  function evaluate(l){
    const q=params(l),r=engine(equivalent(q));tested++;
    let exc=0,air=0,power=0,peakDb=-Infinity,peakHz=0,excHz=0,airHz=0;
    let err=0,count=0,edge=0,hump=0;
    let run=0,overlap=0,covered=0,firstEdge=0;
    // Keep filters for all mechanical limits. For ranking only, remove the
    // known Butterworth attenuation to compare the boxes in the same band.
    for(const z of r.rows){
      if(z.exc>exc){exc=z.exc;excHz=z.f}
      if(z.air>air){air=z.air;airHz=z.f}
      power=Math.max(power,z.power);
      if(z.f>high)continue;
      if(z.db>peakDb){peakDb=z.db;peakHz=z.f}
      const db=z.db+10*Math.log10(1+(q.hp/z.f)**(2*(q.hpOrder??2)))+(q.lp?10*Math.log10(1+(z.f/q.lp)**(2*(q.lpOrder??2))):0);
      // YT-03. A narrow isolated bass peak must not buy extension credit
      // across a sub-threshold dip. Count the overlap of each contiguous
      // passband with [low,high] on the uniform log-frequency grid.
      // Keep the lower band on ties. No overlap uses the existing 2*high
      // fallback. This preference never alters the actual response or F3.
      if(db>=-10*Math.log10(2)){
        if(!run)run=z.f;
        if(!firstEdge)firstEdge=run;
        if(z.f>=low&&++overlap>covered){covered=overlap;edge=run}
      }else{run=0;overlap=0}
      hump=Math.max(hump,db);
      if(z.f>=low){err+=db*db;count++}
    }
    const metrics={net:r.net,netEq:r.netEq,gamma:r.gamma,qa:r.qa,fb:r.fb,fc:r.fc,qtc:r.qtc,qts:r.qts,f3:r.f3,
      air,exc,power,peakDb,peakHz,airHz,excHz,clearance:pair&&q0.isoLayout22==='back'?q.isoGap:q.d-q.t-q.depth-(bend?q.t+q.sh:0),
      portGap:vent?(bend?q.h-3*q.t-q.sh-(q.pl-q.d):q.d-q.t-q.pl):null,
      totalDepth:q.d+extension,extension};
    const stress=(value,limit)=>limit>0?Math.max(0,value/limit-1):0;
    // Preference for a smooth passband, extension and reasonable volume.
    // Avoid sacrificing a substantial peak in exchange for a low F3.
    // Same terms and left-to-right arithmetic as the original search.
    // Delay is reported to the user but does not take part in this ranking.
    const costs=vent ? [
      1.15*Math.sqrt(err/Math.max(1,count)),1.5*Math.max(0,hump-.7),
      2.4*Math.log2((edge||high*2)/fs),.6*Math.log2(1+r.net/vas),
      10*stress(air,airlimit),air>airlimit?1.8:0,3*stress(exc,q.xmax),stress(power,eq.pe),l.penalty*.6
    ] : [Math.abs(Math.log(r.qtc/target))];
    return {q,metrics,score:costs.reduce((a,b)=>a+b),l,costs,edge,firstEdge};
  }
  function consider(vb,fb){
    if(!(vb>0&&vb<=maxLitres+.001&&(!vent||fb>0)))return;
    const plans=layouts(vb,fb);if(!plans.length)return;
    const find=score=>plans.reduce((a,b)=>score(a)<=score(b)?a:b);
    // At fixed Vb and Fb, port volume velocity is invariant to section in
    // the lumped model. Infer the required section from one real simulation
    // and recheck the selected enclosure including all rounding differences.
    const first=find(l=>l.penalty-.15*Math.log(1+l.area));
    let item=evaluate(first);
    if(vent){
      const need=first.area*item.metrics.air/airlimit;
      const chosen=find(l=>{
        const ratio=need/l.area;
        return l.penalty+(ratio>1?1.8:0)+10*Math.max(0,ratio-1)+.26*ratio**2+
               .28*Math.max(0,Math.log(l.area/Math.max(1,need*1.5)));
      });
      if(chosen!==first)item=evaluate(chosen);
      ranked.push({net:item.metrics.net,fb:item.metrics.fb,score:item.score,costs:item.costs});
    }
    if(!best||item.score<best.score)best=item;
  }
  const compactV=Math.max(.001,Math.max(minW,diam)**2*minD/1e6-disp);
  if(!vent){
    if(goal.vb)consider(goal.vb,0);
    else {
      const cap=goal.qtc&&Number.isFinite(sealedV)?maxLitres:Math.min(maxLitres,Math.max(3*vas,2*compactV));
      const desired=Math.min(cap,Math.max(minLitres,sealedV));
      for(const volume of [desired,Math.max(desired,compactV),desired*1.001,desired*.999,
                            desired*1.01,desired*.99,cap*.985]){
        consider(volume,0);
        if(best&&Math.abs(best.metrics.net-desired)<Math.max(.02,.001*desired))break;
      }
    }
  } else {
    const grid=(l,h,n)=>Array.from({length:n},(_,i)=>l*(h/l)**(i/(n-1)));
    const lo=Math.max(.15,Math.min(vas*.23,Math.max(compactV,1))*.6,Math.min(minLitres*.8,maxLitres*.2));
    const hi=Math.min(maxLitres,Math.max(vas*5,compactV*5,lo*2));
    const volumes=goal.vb?[goal.vb]:[...grid(Math.min(lo,hi),hi,11),hi*.96,
      Math.min(hi,compactV*1.3),Math.min(hi,compactV*1.75)];
    const tunes=goal.fb?[goal.fb]:[.58,.7,.82,.92,1,1.1,1.24,1.4,1.62].map(x=>clamp(fs*x,12,400));
    for(const volume of new Set(volumes))for(const tune of new Set(tunes))consider(volume,tune);
    if(best&&(!goal.fb||!goal.vb)){
      const {net,fb}=best.metrics;
      for(const m of goal.vb?[1]:[.84,.93,1,1.09,1.19])
        for(const n of goal.fb?[1]:[.94,.97,1,1.03,1.06])
          consider(goal.vb||Math.min(hi,net*m),goal.fb||fb*n);
    }
  }
  if(!best)return fail(vent?
    (bend?'Г-образный порт не поместился с заданной настройкой и зазорами. Измените габариты, объём, частоту или тип порта.':
    'Не найден прямой порт и короб, которые одновременно подходят под заданные размеры и настройку. Измените габариты, объём, частоту или тип порта.'): 
    'Заданный объём не помещается с учётом фланца, глубины и вытеснения. Проверьте ограничения и объём.');
  const {q,l,metrics:m}=best;
  m.tested=tested;
  if(vent){
    // 80% is a display-only comparison, never a design constraint.
    const smaller=goal.vb?null:ranked.filter(v=>v.net<=.8*m.net)
      .reduce((a,b)=>!a||b.score<a.score?b:a,null);
    m.ranking={score:best.score,costs:best.costs,smaller,high,low,edge:best.edge};
    if(!best.edge)warnings.push('В целевой полосе нет точек выше порога −3 дБ. Проверьте настройку и АЧХ.');
    else if(best.firstEdge!==best.edge)warnings.push('Между первым пересечением −3 дБ и основной полосой есть провал. Для подбора принята граница '+text(best.edge)+' Гц.');
  }
  if(!vent&&(!goal.vb||goal.qtc)&&Math.abs(m.qtc-target)>.005){
    const why=goal.vb?'Задан приоритет объёма.':target<=Qfree?
      'Заданная Qtc ниже достижимой в конечном объёме.':inverseRatio<=0?
      'Из-за потерь целевая Qtc превышает доступный предел.':
      'Расчётная цель вне выбранного диапазона объёмов или габаритов.';
    warnings.push(why+' Получено Qtc '+m.qtc.toFixed(3).replace('.',',')+'.');
  }
  if(slot&&(q.bevelOuter<q0.bevelOuter-1e-8||q.bevelInner<q0.bevelInner-1e-8)){
    const label=(edge,size)=>size?(edge==='radius'?'радиус ':'фаска 45° на ')+text(size)+' мм':'без обработки';
    warnings.push('Размеры обработки кромок уменьшены с учётом толщины стенки и длины порта. '+
      'Снаружи — '+label(q.edgeOuter,q.bevelOuter)+', внутри — '+label(q.edgeInner,q.bevelInner)+'.');
  }
  if(!l.normal)warnings.push('Фланец заходит на область стенок. Проверьте места под крепёж.');
  if(vent&&m.portGap<l.gap-.05)warnings.push(bend?'Зазор над выходом меньше высоты щели. Уточните настройку замером.':'Зазор за портом меньше поперечного размера. Уточните настройку замером.');
  if(bend)warnings.push('Поворот учтён по осевой длине. Дополнительные потери в углу и влияние стенок уточните по измерению Fb.');
  if(slot&&Math.max(q.sw/q.sh,q.sh/q.sw)>6)warnings.push('Узкий порт. Поправка по равновеликому диаметру приближённая.');
  if(vent&&m.air>airlimit)warnings.push('Скорость воздуха '+text(m.air)+' м/с выше заданного порога '+text(airlimit)+' м/с.');
  if(q.xmax&&m.exc>q.xmax)warnings.push('Ход превышает Xmax на '+text(m.excHz)+' Гц. Проверьте ФВЧ и напряжение.');
  if(eq.pe&&m.power>eq.pe)warnings.push('Рассеяние на звуковой катушке выше номинальной мощности.');
  if(!q.xmax||!eq.pe)warnings.push('Для проверки перегрузки заполните Xmax и Pe.');
  if(!q.cut||!q.disp)warnings.push('Перед раскроем уточните вырез и вытеснение динамика.');
  if(m.peakDb>3)warnings.push('Подъём АЧХ '+text(m.peakDb)+' дБ на '+text(m.peakHz)+' Гц.');
  if(!m.f3)warnings.push('В выбранном режиме нет нижнего пересечения −3 дБ в диапазоне расчёта.');
  if(vent&&goal.fb&&Math.abs(m.fb-goal.fb)>.15)warnings.push('Фактическая настройка с округлением '+text(m.fb)+' Гц.');
  if(pair)warnings.push('Пара рассчитана для двух одинаковых согласованных динамиков. Проверьте монтаж, полярность и зазор между подвижными частями.');
  const reason=vent?'Перебор размеров и настройки по АЧХ, нижней границе, ходу и скорости воздуха. Проверено расчётов — '+tested+'.':
    (goal.vb?'Короб рассчитан по заданному чистому объёму.':'Подбор по Qtc '+target.toFixed(3).replace('.',',')+' с учётом сопротивления проводки.');
  return {q,reason,warnings,metrics:m};
}
if(typeof module!=='undefined'&&module.exports)module.exports=designBox;

;/* Starting layouts for RIS Box. Units follow the editor: mm, cm², L, Hz.
   No candidate changes driver ratings, amplifier settings or source data.
   All final scores use the same acoustic models as the graph. */
function designLine(p,kind,goal={}){
 const maze=typeof Maze!=='undefined'?Maze:require('./labyrinth.js');
 const hornModel=typeof simulateHorn==='function'?simulateHorn:require('./horn.js');
 const lineModel=typeof simulateLine==='function'?simulateLine:require('./line.js');
 p={isobaric:'single',speed:343,rs:0,loss:.35,airlimit:17,dist:1,angle:0,le:0,cut:0,
  pe:0,xmax:0,hp:0,lp:0,volts:2.83,ventDia:0,ventMin:0,disp:0,...p};
 const horn=kind==='horn',rear=kind==='bh',pair=p.isobaric==='parallel'||p.isobaric==='series';
 const {t,diam,sd,fs,depth,disp}=p,c=p.speed,pi=Math.PI;
 const fmt=(n,d=1)=>n.toFixed(d).replace('.',','), clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
 const rd=x=>Math.round(x*10)/10,up=x=>Math.ceil(x*10-1e-7)/10,down=x=>Math.floor(x*10+1e-7)/10;
 const fail=reason=>({q:null,reason,warnings:[],metrics:null});
 if(!horn&&!rear&&kind!=='qw')return fail('Выберите ЧВ, складной или передний рупор.');
 if(!pair&&p.isobaric!=='single')return fail('Проверьте схему подключения динамиков.');
 if(horn&&pair)return fail('Для переднего рупора нужен одиночный динамик. Наружная пара занимает место горла.');
 if(![t,diam,sd,fs,depth,c,p.vas,p.qes,p.qms,p.re,p.volts,p.dist,p.airlimit].every(n=>Number.isFinite(n)&&n>0)||!Number.isFinite(disp)||disp<0&&!(p.refVolume>=0&&disp>=-pi*p.cut**2*t/4e6))
  return fail('Проверьте параметры Тиля — Смолла, толщину панели, диаметр, глубину и вытеснение.');
 if(!(p.cut>=0&&p.cut<diam)||sd>(p.contour29?Frame29.area(p.contour29.frame)/100:pi*diam*diam/400))return fail('Сверьте диаметр фланца, вырез и площадь Sd с паспортом динамика.');
 // A front horn already includes the adapter and flare. Do not count
 // a separate flange in front of this assembly. Folded horns use the
 // same driver mounting rule as closed and vented boxes.
 const projection=typeof driverExtension==='function'?driverExtension:require('./mounting.js').driverExtension;
 const protrusion=horn?0:projection({...p,driverDepth:p.driverDepth??depth,flange:p.flange??0,isoGap:p.isoGap??0});
 if(!Number.isFinite(protrusion)||protrusion<0)return fail('Проверьте размер фланца и глубину установки.');
 for(const k of ['width','height','depth','fb','vb'])if(goal[k]!=null&&goal[k]!==''&&(!Number.isFinite(+goal[k])||+goal[k]<0))
  return fail('Проверьте частоту, объём и ограничения размеров.');
 const target=+goal.fb||rd(clamp(fs*(horn?1.2:1),20,120));
 if(target<10||target>200)return fail('Задайте частоту от 10 до 200 Гц.');
 // The response grid starts at 10 Hz. Leave samples on the low side
 // so that a first-mode maximum can be identified near that boundary.
 const tune=horn?target:Math.max(10.15,target);
 const W=down(Math.min(3000,+goal.width||3000)),H=down(Math.min(3000,+goal.height||3000));
 const maxTotal=+goal.depth||Infinity,D=down(Math.min(3000,maxTotal-protrusion));
 const margin=clamp(Math.min(W,H)-diam-2*t,0,12);
 const minSide=up(Math.max(100,diam+2*t+margin));
 const clearance=Math.max(16,(p.ventMin||0)+.5,(p.ventDia||0)/4+.5);
 const lane=up(Math.max(22,depth-t+clearance)),minD=Math.max(60,lane+2*t);
 if(minSide>W||minSide>H||minD>D)return fail('Недостаточно места для фланца или магнита. Минимальный фасад '+fmt(minSide)+' × '+fmt(minSide)+' мм, глубина с запасом за магнитом от '+fmt(minD+protrusion)+' мм ещё без канала.');
 const base={stock22:null,...p,vent:false,slot:false,rib:false,ribCount:1,ribDir:'v',floor:false,
  stiffeners:[],brace:0,boards:[],walls:[],free:false,fold:horn?'':kind,horn,
  goal:target,thermal:'cold',speed:c,flare:rear?'wide':'flat'};
 function driver(q){
  if(typeof working==='function')return working(q);
  if(typeof acousticPair==='function')return acousticPair(q);
  if(!pair)return q;
  // Same small-signal equivalent for stand-alone Node calculations.
  const k=q.isobaric==='series'?2:.5;
  return {...q,vas:q.vas/2,pe:q.pe*2,re:q.re*k,le:q.le*k}
 }
 const eff=driver(base), options=[],warnings=[];
 let best=null,attempts=0,lastError='';
 // Score the actual passband, excursion, mouth speed and electrical loading.
 // Penalties rank alternatives only. They are never additional physical losses.
 function verify(a){
  const q=a.q;
  if(q.w>W||q.h>H||q.d>D||q.d<60||a.total>maxTotal+1e-8||q.w<minSide||q.h<minSide)return null;
  let g,r;
  try{
   g=horn?null:maze.structure(q);
   if(g&&(!(g.net>0)||g.clear<clearance-.001||g.tap>=g.segs[0].len-.02||rear&&g.chamber<=0||g.segments.some(s=>s.area<sd*.2)))return null;
   const work=driver(q);
   r=horn?hornModel(work):lineModel(work,g);
  }catch(e){lastError=e.message;return null}
  const actual=horn?r.hornCutoff:r.lineHz;
  if(!(actual>0&&Number.isFinite(actual))||g&&below(g,actual*.72))return null;
  attempts++;
  const limit=horn?r.limitHz:Math.min(r.limitHz,c*500/(q.h-2*t));
  const low=Math.max(10,target),high=Math.min(target*2.15,limit,1000);
  let min=Infinity,max=-Infinity,peakAir=0,peakExc=0,peakPower=0;
  for(const row of r.rows){
   if(row.f>=low&&row.f<=high){min=Math.min(min,row.db);max=Math.max(max,row.db)}
   peakAir=Math.max(peakAir,row.air,row.throatAir||0);
   peakExc=Math.max(peakExc,row.exc);peakPower=Math.max(peakPower,row.power)
  }
  const span=Number.isFinite(max-min)?max-min:null;
  const strain=Math.max(1,eff.pe?Math.sqrt(peakPower/eff.pe):1,q.xmax?peakExc/q.xmax:1,q.airlimit?peakAir/q.airlimit:1);
  const score=a.rank+Math.abs(Math.log(actual/target))*24+(span??24)*.048+Math.log(strain)*.6;
  if(Number.isFinite(score)&&(!best||score<best.score))best={q,g,r,actual,score,peakAir,peakExc,peakPower,span,low,high,total:a.total};
  return actual
 }
 // The fast bracket below uses a lossless, closed upstream boundary.
 // Real state = pressure P and Q = j*rho*c*U in consistent mm units.
 // The first pressure zero, with the baffled end correction of line.js,
 // estimates the mode. simulateLine refines it including radiation and loss.
 function below(g,hz){
  const k=2*pi*hz/(1000*c);
  let P=1,Q=k*g.chamber*1e6;
  for(let i=0;i<g.segments.length;i++){
   const s=g.segments[i],A=100*s.area;
   const z=k*(s.len+(i===g.segments.length-1?8*Math.sqrt(A/pi)/(3*pi):0));
   if(z>=pi/2)return true;
   const C=Math.cos(z),S=Math.sin(z),v=C*P-S*Q/A;
   if(v<=0)return true;
   Q=C*Q+S*P*A;P=v
  }
  return false
 }
 function folded(n,h,ratio){
  const inner=h-2*t,nom=100*sd*ratio/inner;
  const widths=Array.from({length:n+1},(_,i)=>rd(rear?(i===0?lane:nom*.5*4**(i/n)):i?nom:Math.max(lane,nom)));
  if(Math.min(...widths)<20)return;
  let z=t;
  const walls=[];
  for(let i=0;i<n;i++){
   const gap=rd(rear?nom*.5*4**(i/n):(widths[i]+widths[i+1])/2);
   if(gap<18||gap*inner/100<.2*sd)return;
   z+=widths[i];
   walls.push({z:rd(z+t/2),gap});z+=t
  }
  const d=rd(z+widths[n]+t);
  if(d>D||d<minD)return;
  const minChamber=disp+(rear?Math.max(.5,.04*eff.vas):.5);
  const w0=up(Math.max(minSide,2*t+walls[0].gap/2+minChamber*1e6/(widths[0]*inner),
    2*t+diam/2+walls[0].gap/2+margin/2+4,
    ...walls.map((a,i)=>2*t+a.gap+(walls[i-1]?.gap||0)+16)));
  if(w0>W)return;
  const shape=w=>{
   const x=clamp(rd(t+diam/2+margin/2),t+diam/2,w-t-diam/2),y=h/2;
   const q={...base,w,h,d,x,y,ratio,walls};
   const g=maze.structure(q);
   return {q,g,rank:0,total:d+protrusion}
  };
  let lo=w0,hi=W;
  if(below(shape(lo).g,tune))hi=lo;
  else if(!below(shape(hi).g,tune))lo=hi;
  else for(let j=0;j<15&&hi-lo>.12;j++){
   const mid=(lo+hi)/2;
   if(below(shape(mid).g,tune))hi=mid;else lo=mid
  }
  const a=shape(clamp(rd((lo+hi)/2),w0,W));
  let f0=1,f1=1000;
  for(let i=0;i<16;i++){
   const f=(f0+f1)/2;
   if(below(a.g,f))f1=f;else f0=f
  }
  const pref=rear?1.15:1.2;
  a.rank=.32*Math.abs(Math.log(a.q.w/d))+.08*n+.28*Math.abs(Math.log(h/minSide))
   +.58*Math.abs(Math.log(ratio/pref))+.12*Math.abs(Math.log(a.g.segments[0].area/(sd*(rear?.6:1.25))));
  a.estimate=a.rank+Math.abs(Math.log((f0+f1)/(2*tune)))*22;
  options.push({...a,shape,w0})
 }
 function direct(compression,multiple,volume){
  // Match scene.js: the equivalent throat chamber is a frustum; allow
  // room in front of the cone, and count the entire external assembly.
  const s1=rd(sd/compression),r0=diam*.424,r1=10*Math.sqrt(s1/pi);
  if(s1<1||2*r1>diam)return;
  const factor=pi*(r0*r0+r1*r1+r0*r1)/3e6;
  const vtc=Math.ceil(1000*factor*Math.max(15,(p.xmax||0)+8))/1000;
  if(vtc>200)return;
  const adapter=vtc/factor;
  const maxD=down(Math.min(D,maxTotal-adapter-80));
  if(maxD<minD)return;
  const minV=(minSide-2*t)**2*(minD-2*t),maxV=(W-2*t)*(H-2*t)*(maxD-2*t);
  const gross=clamp((volume+disp)*1e6,minV,maxV);
  if(gross<=disp*1e6)return;
  // A nearly square rear chamber. Trade depth for face area if the
  // external length bound leaves too little room for the flare.
  const minArea=(minSide-2*t)**2;
  const ideal=clamp(Math.cbrt(gross),minSide-2*t,Math.max(W,H)-2*t);
  const area=clamp(ideal*ideal,Math.max(minArea,gross/(maxD-2*t)),Math.min((W-2*t)*(H-2*t),gross/(minD-2*t)));
  const w=clamp(rd(2*t+clamp(Math.sqrt(area),area/(H-2*t),W-2*t)),minSide,W);
  const h=clamp(rd(2*t+area/(w-2*t)),minSide,H);
  const d=clamp(rd(2*t+gross/(w-2*t)/(h-2*t)),minD,maxD);
  const vb=(w-2*t)*(h-2*t)*(d-2*t)/1e6-disp;
  if(vb<=0)return;
  const maxLen=down(Math.min(6500,maxTotal-d-adapter));
  const m=4*pi*target/(c*1000);
  const limitArea=pi*Math.min(W-2*t,H-2*t)**2/400;
  const minMouth=up(Math.max(sd,1.35*s1));
  const s2=down(Math.min(100000,limitArea,multiple*sd,Math.max(minMouth,s1*Math.exp(Math.min(15,m*maxLen)))));
  if(s2<minMouth)return;
  const len=clamp(rd(Math.log(s2/s1)/m),80,maxLen)/10;
  const q={...base,w,h,d,x:w/2,y:h/2,profile:'exp',s1,s2,vtc,len:+len.toFixed(2)};
  const total=d+adapter+q.len*10;
  const rank=Math.abs(Math.log(vb/volume))*(+goal.vb>0?7:.24)
    +Math.abs(Math.log(compression/1.7))*.35+.08*Math.abs(Math.log(s2/(sd*7)))
   +Math.abs(Math.log(Math.log(s2/s1)/(q.len*10*m)))*18;
  if(!options.some(a=>a.q.s1===s1&&a.q.s2===s2&&a.q.d===d&&a.q.h===h&&a.q.w===w))
   options.push({q,total,rank,estimate:rank})
 }
 if(horn){
  const qts=1/(1/eff.qms+eff.re/((eff.re+eff.rs)*eff.qes));
  const vb=eff.vas/clamp((.78/qts)**2-1,.55,4);
  const volumes=+goal.vb>0?[+goal.vb]:[vb,vb*1.6,vb*.68];
  for(const v of volumes)for(const k of [1.65,1.25,2.1])for(const a of [7,4,12])direct(k,a,v);
 }else{
  const heights=new Set([minSide,Math.min(H,rd(1.19*minSide)),Math.min(H,rd(1.5*minSide))]);
  if(+goal.height&&H<minSide*3)heights.add(H);
  for(const h of heights)for(let n=1;n<=7;n++)for(const r of [1.2,1.5,.95,1.9,.7,2.35,.48,.41,.32])folded(n,h,r)
 }
 options.sort((a,b)=>a.estimate-b.estimate);
 for(const a of options.slice(0,horn?12:7)){
  let actual=verify(a);
  if(horn||!actual)continue;
  let w=a.q.w;
  for(let i=0;i<3&&Math.abs(actual-tune)>.045;i++){
   // The leading sensitivity of line length to cabinet width is the
   // number of straight runs. Refine with the simulation still in the loop.
   const delta=(actual/tune-1)*a.g.length/(a.q.walls.length+(rear?.6:1));
   const next=clamp(rd(w+delta),a.w0,W);
   if(next===w)break;
   w=next;
   actual=verify({...a.shape(w),rank:a.rank});
   if(!actual)break
  }
 }
 if(!best){
  if(lastError)return fail(lastError);
  return fail(horn?'Передний рупор и задняя камера не помещаются. Увеличьте допустимую длину, ширину или высоту.':'Не найден проход с доступной шириной и глубиной. Увеличьте габариты, проверьте вытеснение и потери в канале.')
 }
 const {q,r,g,actual,total,peakExc,peakAir,peakPower,span}=best;
 const width=horn?Math.max(q.w,r.mouthDiam+2*t):q.w;
 const height=horn?Math.max(q.h,r.mouthDiam+2*t):q.h;
 const peak=r.rows.reduce((a,b)=>a.db>b.db?a:b);
 const metrics={target,actual,net:r.net,vb:horn?r.net:rear?g.chamber:null,
  fb:r.fb,fc:r.fc,qtc:r.qtc,qts:r.qts,peakDb:peak.db,peakHz:peak.f,
  air:peakAir,exc:peakExc,power:peakPower,clearance:horn?q.d-t-q.depth:g.clear,
  excHz:r.rows.find(x=>x.exc===peakExc)?.f,airHz:r.rows.find(x=>Math.max(x.air,x.throatAir||0)===peakAir)?.f,
  portGap:null,totalDepth:total,extension:total-q.d,tested:attempts,
  f3:r.f3,lineHz:r.lineHz??null,quarter:r.quarter??null,hornCutoff:r.hornCutoff??null,
  lengthMm:horn?q.len*10:g.length,width,height,depth:total,peakExc,peakAir,peakPower,
  chamber:horn?r.net:g.chamber,clear:horn?q.d-t-q.depth:g.clear,span,bandLow:best.low,bandHigh:best.high,attempts,
  mouthDiam:r.mouthDiam??null,limitHz:horn?r.limitHz:Math.min(r.limitHz,c*500/(q.h-2*t))};
 if(Math.abs(actual-target)>.5)
  warnings.push('Получено '+fmt(actual)+' Гц при цели '+fmt(target)+' Гц. Проверьте ограничения размеров и сечение.');
 if(horn){
  if(q.s2<sd*2)warnings.push('Размеры ограничивают устье до '+fmt(q.s2)+' см². Проверьте отдачу на низких частотах.');
  if(+goal.vb>0&&Math.abs(r.net-goal.vb)>Math.max(.1,.01*goal.vb))
   warnings.push('По габаритам доступно '+fmt(r.net)+' л вместо '+fmt(+goal.vb)+' л задней камеры.');
  warnings.push('Срез экспоненты задаёт профиль. Низ АЧХ зависит также от размера устья и камеры. Уточните Vtc по реальной форме перехода.');
 }else{
  if(+goal.vb>0)warnings.push('Объём задаётся геометрией ходов. Поле Vb применяется только к задней камере переднего рупора.');
  if(rear)warnings.push('Первый ход принят за камеру, далее идёт ступенчатое расширение. Проверьте повороты и колебания АЧХ.');
  else warnings.push('Частота пика нагрузки учитывает сечения, потери и излучение устья. Формула c/(4L) даёт ориентир.');
 }
 if(margin<6)warnings.push('Осталось мало места для крепления фланца. Сверьте отверстия и кромки перед раскроем.');
 if(q.xmax&&peakExc>q.xmax)warnings.push('Ход превышает Xmax при заданном напряжении. Проверьте ФВЧ и уровень сигнала.');
 if(eff.pe&&peakPower>eff.pe)warnings.push('Расчётное рассеяние на Re превышает Pe. Снизьте напряжение.');
 if(q.airlimit&&peakAir>q.airlimit)warnings.push('Пиковая скорость воздуха '+fmt(peakAir)+' м/с выше заданного порога.');
 if(!q.cut||!q.disp)warnings.push('Перед раскроем уточните вырез и вытеснение динамика.');
 if(!q.xmax||!q.pe)warnings.push('Для проверки перегрузки заполните Xmax и Pe по паспорту.');
 if(pair)warnings.push('Глубина с наружным динамиком '+fmt(total)+' мм. Проверьте согласование пары, полярность и зазор между диффузорами.');
 if(span>10)warnings.push('Перепад АЧХ от '+fmt(best.low)+' до '+fmt(best.high)+' Гц составляет '+fmt(span)+' дБ. Проверьте график и фильтры.');
 if(metrics.limitHz<=target)warnings.push('Цель выше границы применимости одномерной модели. Уточните отклик измерением.');
 const reason=horn?'Экспоненциальный рупор. Срез профиля '+fmt(actual)+' Гц, камера '+fmt(r.net)+' л, длина рупора '+fmt(q.len)+' см. Габариты с рупором '+[width,height,total].map(x=>fmt(x,0)).join(' × ')+' мм.'
  :(rear?'Складной рупор':'ЧВ')+'. Перегородок '+q.walls.length+', длина канала '+fmt(g.length/1000,2)+' м. Первый пик нагрузки '+fmt(actual)+' Гц, c/(4L) ≈ '+fmt(r.quarter)+' Гц.';
 return {q,reason,warnings,metrics}
}
if(typeof module!=='undefined'&&module.exports)module.exports=designLine;

;// The same installation controls serve the editor and a private design draft.
function seatSelector(id,title,value,options,disabled=false){
 return '<label class="seatLabel">'+title+'<select id="'+id+'" '+(disabled?'disabled':'')+'>'+Object.entries(options).map(([v,s])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'
}
function mountControls(q,pre){
 const pairs={single:hasTwin21(q)?'Головки × '+Drivers29.count(q):'Один динамик',series:'Изобарик · последовательно',parallel:'Изобарик · параллельно'};
 return '<div class="seatControls">'+seatSelector(pre+'isobaric','Схема подключения',q.isobaric,pairs)+seatSelector(pre+'mount','Установка',q.mount,{front:'Снаружи',flush:'В потай',rear:'Изнутри'},isPair(q))+'</div>'
}
function volumeLabel(q){
 const e=acousticPair(q);
 if(hasTwin21(q))return '<b>Головки × '+Drivers29.count(q)+' · '+fmt(driverLitres21(q),3)+' л</b>. На одну '+fmt(q.disp,3)+' л. Параметры T/S указаны для одной головки.';
 return '<b>Вычет '+fmt(driverLitres21(q),3)+' л</b> · '+(q.refVolume>=0?'M-Vd '+fmt(q.refVolume,3)+' л':'прямой ввод')+(isPair(q)&&q.isoLayout22==='back'?'<br>Оба магнита снаружи':'<br>До магнита от фасада '+fmt(q.depth)+' мм')+
 (q.dims?' · '+(q.dims.basket==='cast'?'Литая':'Штампованная')+' корзина':'')+
 (isPair(q)?'<br><b>Пара</b> · Vas '+fmt(e.vas,2)+' л · Re '+fmt(e.re,3)+' Ом · Le '+fmt(e.le,2)+' мГн · Pe '+(e.pe?fmt(e.pe,0)+' Вт':'—')+'<br>Выступ вперёд '+fmt(driverExtension(q))+' мм. '+isoAdvice22(q)+'':'')
}
function bindMount(){
 const seat=()=>{
  const wire=$('isobaric').value,mount=$('mount').value;
  if((wire!=='single')!==isPair(p)){
   // Enter and leave the pair through the alignment bank, just like the Box tab.
   // Refresh the selector even if that request is rejected or restores a saved wire.
   const vented=p.vent&&!p.fold&&!p.bp22&&!p.activePR25&&!p.horn;
   switchType('',vented,false,false,wire==='single'?'single':'pair',wire);
   if($('isobaric'))$('isobaric').value=p.isobaric;
   return
  }
  try{
   const q=isPair(p)?Isobaric29.convert(p,wire,p.isoLayout22,p.isoGap):wiredSignal21(changeSeat(p,mount,wire));
   replace(q)
  }catch(e){notify(e.message);editor()}
 };
 $('mount').onchange=$('isobaric').onchange=seat;if(isPair(p)){const link=document.createElement('button');link.type='button';link.className='outline full';link.textContent=isoLayoutName22(p)+' · изменить';link.onclick=()=>{$('go20_box').click();$('iso29')?.click()};$('isobaric').closest('.seatControls').after(link)}
}
function proposalChart(r){
 const x=f=>36+Math.log(f/10)/Math.log(20)*406;
 const y=v=>14+(12-v)*2.65;
 const pts=r.rows.filter(z=>z.f>=10&&z.f<=200&&Number.isFinite(z.db));
 const path=pts.map(z=>x(z.f).toFixed(2)+','+y(z.db).toFixed(2)).join(' ');
 return '<svg class="wizChart" viewBox="0 0 468 149" role="img" aria-label="Расчётная АЧХ от 10 до 200 герц">'+
 [-24,-12,-3,0,12].map(v=>'<path stroke="'+(v===-3?'#fb9258':'#d7e3ed')+'" d="M36 '+y(v)+'h406" '+(v===-3?'stroke-dasharray="4 3"':'')+'/><text text-anchor="end" x="30" y="'+(y(v)+(v===0?1:v===-3?6:4))+'">'+v+'</text>').join('')+
 [10,20,30,50,80,120,200].map(f=>'<path stroke="#d7e3ed" d="M'+x(f)+' 14v111"/><text text-anchor="middle" x="'+x(f)+'" y="141">'+f+'</text>').join('')+
 '<defs><clipPath id="wizPlotArea"><rect x="36" y="14" width="406" height="111.3"/></clipPath></defs><polyline clip-path="url(#wizPlotArea)" points="'+path+'" stroke="#1268a0" stroke-width="2.4" stroke-linejoin="round" fill="none"/></svg>'
}
function openWizard(){
 let d=structuredClone(p),goal={port:p.bend?'elbow':p.slot?(p.floor?'floor':'slot'):'floor'},step=1,selected='',list=[],choices={},revision=0;
 d.activePR25=false;
 if(d.thermal!=='rise'){d.thermal='cold';d.coilTemp=d.measureTemp}
 const names={sealed:'Закрытый ящик',vented:'Фазоинвертор',qw:'Четверть волны',bh:'Складной рупор',horn:'Передний рупор'};
 const steps=['Динамик','Монтаж','Оформление','Построение'];
 const portNames={elbow:'Г-порт вверх',floor:'Щель по дну',tube:'Труба',slot:'Прямоугольный'};
 const inputs=(ks,n=4)=>'<div class="wizGrid g'+n+'">'+ks.split(' ').map(k=>field(k,Number.isFinite(d[k])?d[k]:null,'wiz_')).join('')+'</div>';
 const opt=(key,label,unit,min,max,v)=>'<label class="field">'+label+'<div class="entry"><input type="number" step="any" min="'+min+'" max="'+max+'" id="goal_'+key+'" data-goal="'+key+'" value="'+(v||'')+'" placeholder="Авто"><span>'+unit+'</span></div></label>';
 const note=(s,cls='')=>'<div class="wizNote '+cls+'">'+s+'</div>';
 function frame(content,next,ready=true){
  modal('Подбор короба','<div id="wizardFrame"><nav class="wizSteps">'+steps.map((s,i)=>'<button type="button" class="'+(step===i+1?'here':step>i+1?'done':'')+'" data-step="'+(i+1)+'" '+(step<=i+1?'disabled':'')+'><i>'+(i+1)+'</i>'+s+'</button>').join('')+'</nav><form id="wizForm"><div class="wizBody">'+content+'</div><div id="wizError" role="alert"></div><footer><button type="button" class="outline" id="wizBack">'+(step===1?'Отмена':'Назад')+'</button><span>Шаг '+step+' из 4</span><button class="primary" id="wizNext" '+(ready?'':'disabled')+'>'+next+'</button></footer></form></div>');
  $('dialog').scrollTop=0;$('modalContent').scrollTop=0;
  $('wizBack').onclick=()=>step===1?$('dialog').close():go(step-1);
  all('[data-step]').forEach(b=>b.onclick=()=>go(+b.dataset.step));
  $('wizForm').onsubmit=e=>{e.preventDefault();advance()}
 }
 function error(s){$('wizError').textContent=s}
 function go(n){
  revision++;step=n;
  if(n===1)first();
  if(n===2)second();
  if(n===3)compare();
  if(n===4)preview()
 }
 function first(){
  frame('<div class="wizTitle"><h3>Параметры одной головки</h3><button type="button" id="wizLibrary" class="outline">Из каталога · '+catalog.length+'</button></div><div id="wizList" hidden></div><div class="grid"><button type="button" class="outline full" id="wizTS">Таблица REW</button><button type="button" class="outline full" id="wizCurve9">Кривая импеданса</button></div><div id="wizTSStatus"></div>'+
  '<label class="field">Модель<div class="entry"><input type="text" maxlength="150" id="wizName" required value="'+esc(d.name)+'"></div></label>'+
  inputs('fs vas qes qms re le sd xmax pe volts rs airlimit')+'<div class="wizTemp">'+field('measureTemp',d.measureTemp,'wiz_')+field('coilTemp',d.coilTemp,'wiz_')+'<div class="wizNote" id="wizThermal"></div></div>'+note('','derived5')+
  '<p>Введите значения из паспорта или измерений. Поле «Порог» задаёт предельную скорость воздуха для сравнения. Нулевые Pe и Xmax отключают соответствующую проверку. Le = 0 отключает индуктивность.</p>'+
  '<details id="wizMotor" '+(d.blMode!=='baseline'?'open':'')+'><summary>Магнитная система</summary>'+motorControls(d,'wiz_')+'</details>'+
  '<details><summary>Фильтры и условия расчёта</summary>'+inputs('hp lp ql speed')+fillControls(d,'wiz_')+'<p>Для расчёта при температуре замера укажите одинаковые температуры. Нагрев рассчитывается для медной обмотки. Сохраняются текущая точка прослушивания, потери линии и поправка торцов порта.</p></details>','К монтажу');
  $('wizCurve9').onclick=()=>openCurve9(d,q=>{if(q){d=q;selected=''}first()});
  $('wizTS').onclick=()=>openMeter(d,q=>{if(q){d=q;selected=''}first()});
  function live(){
   tsBadge(d,'wizTSStatus');motorReadout(d,{...d,qes:motorQes(d,temperatureFactor(d))},'wiz_');
   $('wizThermal').textContent=Number.isFinite(d.coilTemp+d.measureTemp)?'Медь · ΔT '+fmt(d.coilTemp-d.measureTemp,1)+' °C · Re '+fmt(d.re*temperatureFactor(d),3)+' Ом':'Проверьте температуру';
   const a=d.qms&&d.qes?1/(1/d.qes+1/d.qms):null;
   document.querySelector('.derived5').textContent='Qts '+fmt(a,3)+'   ·   EBP '+fmt(d.fs>0&&d.qes>0?d.fs/d.qes:null,1)+' Гц   ·   '+d.source+'   ·   Расчёт при '+fmt(d.volts,2)+' В RMS'
  }
  for(const k of ['magMaterial','blMode'])$('wiz_'+k).onchange=e=>{
   if(k==='blMode'&&d.blMode==='baseline')d.magTemp=d.measureTemp;
   d[k]=e.target.value;first();$('wizMotor').open=true;$('wizMotor').scrollIntoView({block:'nearest'})
  };
  $('wiz_fillMode').onchange=e=>d.fill=e.target.value;
  $('wizName').oninput=e=>{d.name=e.target.value};
  all('#wizForm [data-k]').forEach(el=>el.oninput=()=>{
   const k=el.dataset.k;d[k]=el.valueAsNumber;
   if(k==='measureTemp'&&d.thermal==='cold'&&Number.isFinite(d.measureTemp)){$('wiz_coilTemp').value=d.coilTemp=d.measureTemp}
   if(k==='measureTemp'||k==='coilTemp')d.thermal=d.measureTemp===d.coilTemp||!Number.isFinite(d.measureTemp)?'cold':'rise';
   if(driverKeys.includes(k))d.source='Вручную';if(d.tsData&&TsBench.core.includes(k))d.tsData=TsBench.inactive(d.tsData);live()
  });live();
  $('wizLibrary').onclick=()=>{
   const host=$('wizList');host.hidden=!host.hidden;if(host.hidden)return;
   host.innerHTML='<div class="entry"><input type="search" id="wizSearch" placeholder="Марка или модель"></div><div id="wizHits"></div>';
   const update=()=>{
    const words=$('wizSearch').value.toLowerCase().trim().split(/\s+/);
    const hits=catalog.filter(c=>words.every(w=>c.name.toLowerCase().includes(w))).slice(0,80);
    $('wizHits').innerHTML=hits.map((c,i)=>'<button type="button" data-pick="'+i+'"><b>'+esc(c.name)+'</b><small>'+esc(c.source)+' · Fs '+fmt(c.fs)+' Гц</small></button>').join('')||'<p>Совпадений нет</p>';
    all('[data-pick]').forEach(b=>b.onclick=()=>chooseDriver(hits[+b.dataset.pick]))
   };
   $('wizSearch').oninput=update;update();$('wizSearch').focus()
  }
 }
 function chooseDriver(row){
  row=importGeometry(row,d.t);
  const c=row.name===base.name&&row.fs===base.fs?{...row,diam:316,depth:192,cut:272,est:base.est}:row;
  const de=Math.sqrt((c.sd||0)*400/Math.PI);
  const guesses={diam:Math.ceil(de*1.22)||null,depth:Math.ceil(de*.62)||null};
  for(const k of driverKeys)d[k]=valid(k,c[k])?c[k]:core.includes(k)?null:k in guesses?guesses[k]:0;
  const absent=['diam','depth','disp','cut'].filter(k=>!valid(k,c[k])).map(k=>fields[k][0]);
  Object.assign(d,{...motorDefaults(),...resetExtra14(d),tsData:null,zTrace9:null,surround:'unknown',coneMaterial:'unknown',name:c.name,source:c.source,dims:null,driverDepth:d.depth,flange:6,mount:'front',refVolume:-1,ventDia:0,ventMin:0,measureTemp:20,coilTemp:20,thermal:'cold',hotRe:0,gapA:0,gapB:0,reA:0,reB:0,est:c.est||(absent.length?'Проверьте оценки: '+absent.map(k=>k===fields.depth[0]?fields.driverDepth[0]:k).join(', ')+'.':'Сверьте толщину фланца с чертежом.')});
  restoreGeometry(d,c);selected='';first()
 }
 function second(){
  frame('<div class="wizTitle"><h3>'+esc(d.name)+'</h3><button id="wizDims" class="outline" type="button">Размеры и вытеснение · A–G</button></div>'+
  mountControls(d,'wiz_')+inputs('diam cut driverDepth flange t disp ventDia ventMin'+(isPair(d)?' isoGap':''))+
  '<div class="wizNote" id="wizSeat"></div><p class="warn" id="wizEst"></p><h3>Свободное место и порт ФИ</h3><div class="wizGrid g4">'+
  ['width','height','depth'].map((k,i)=>opt(k,['Макс. ширина','Макс. высота','Макс. глубина'][i],'мм',1,12000,goal[k])).join('')+
  seatSelector('wizPort','Форма порта',goal.port,portNames)+'</div><div id="wizBevel" '+(goal.port==='tube'?'hidden':'')+'><h3>Раструбы и скосы</h3><div class="wizGrid g2">'+edgeChoice(d,'Outer','wiz_')+edgeChoice(d,'Inner','wiz_')+'</div>'+inputs('bevelOuter bevelInner',2)+'<p>Оставьте 0 для прямой кромки. Рёбра порта добавляются после построения.</p></div><p>Пустые поля оставляют габариты свободными. Глубина включает выступающие детали. Для изобарика предусмотрена наружная установка.</p>','Сравнить варианты');
  function update(){
   $('wizSeat').innerHTML=volumeLabel(d);$('wizEst').textContent=d.est;
   if(document.activeElement!==$('wiz_disp'))$('wiz_disp').value=round(d.disp);
   error('')
  }
  update();
  $('wizDims').onclick=()=>{openDimensions(d,q=>{if(q)d=syncDriverVolume(q);second()})};
  for(const key of ['edgeOuter','edgeInner'])$('wiz_'+key).onchange=e=>{d[key]=e.target.value};
  $('wizPort').onchange=e=>{goal.port=e.target.value;$('wizBevel').hidden=goal.port==='tube'};
  all('#wizForm [data-goal]').forEach(el=>el.oninput=()=>{goal[el.dataset.goal]=el.value?el.valueAsNumber:undefined});
  all('#wizForm [data-k]').forEach(el=>el.oninput=()=>{
   const k=el.dataset.k,v=el.valueAsNumber;
   if(!valid(k,v))return;
   const q={...d,[k]:v};
   if(k==='disp'&&!setInstalledVolume(q,v))return error('Проверьте вычет или задайте M-Vd в окне A–G.');
   try{d=editDriverGeometry(q,k);resolveEstimate9(d,k);update()}catch(e){error(e.message)}
  });
  const switchSeat=()=>{
   try{d=changeSeat(d,$('wiz_mount').value,$('wiz_isobaric').value);second()}catch(e){error(e.message)}
  };
  $('wiz_mount').onchange=$('wiz_isobaric').onchange=switchSeat
 }

 function candidate(kind,over={}){
  const fault=reason=>({kind,q:null,reason,score:Infinity});
  try{
   const spec={...goal,...over};
   const factor=temperatureFactor(d);
   const input={...d,re:d.re*factor,qes:motorQes(d,factor),thermal:'cold'};
   const a=(kind==='sealed'||kind==='vented'?designBox:designLine)(input,kind,spec);
   if(!a.q)return fault(a.reason);
   const q=validate({...a.q,bend:!!(a.q.vent&&a.q.floor&&spec.port==='elbow'),re:d.re,qes:d.qes,thermal:d.thermal}),r=evaluateCandidate(q),m=a.metrics;
   if(!r?.result)return fault('Расчёт АЧХ для этих размеров недоступен. Измените ограничения.');
   const hard=r.issues.filter(z=>z.level==='bad');
   if(hard.length)return fault(hard.map(z=>z.s).join(' '));
   const rows=r.result.rows.filter(z=>z.f>=Math.max(30,Math.min(80,d.fs))&&z.f<=120);
   const span=Math.max(...rows.map(z=>z.db))-Math.min(...rows.map(z=>z.db));
   const excess=(v,limit)=>limit>0?Math.max(0,v/limit-1):0;
   const stress=excess(m.exc,q.xmax)+excess(m.power,pairPe(q))+excess(m.air,q.airlimit);
   const litres=(m.width||q.w)*(m.height||q.h)*m.totalDepth/1e6;
   const score=(stress>0?100:0)+span+4*Math.log2((m.f3||240)/35)+1.2*Math.log2(1+litres/35)+18*stress;
   const warnings=[...new Set([...a.warnings,...r.issues.map(i=>i.s).filter(s=>!/^Узкая щель|^Укажите Xmax|^Превышен Xmax|^Пик в порте|^Расчётное рассеяние/.test(s))])];
   return {...a,kind,q,r:r.result,warnings,score,span,stress}
  }catch(e){return fault(e.message)}
 }
 function metric(a){
  const m=a.metrics;
  return a.kind==='sealed'?'Qtc '+fmt(m.qtc,3):a.kind==='vented'?'Fb '+fmt(m.fb)+' Гц':(a.kind==='horn'?'Срез ':'Пик линии ')+fmt(m.actual)+' Гц'
 }
 function ext(a){return [a.metrics.width||a.q.w,a.metrics.height||a.q.h,a.metrics.totalDepth].map(x=>fmt(x,1)).join(' × ')+' мм'}
 function describe(a){
  const q=a.q,m=a.metrics;
  if(q.vent)return (q.slot?(q.bend?'Г-порт ':q.floor?'Щель по дну ':'Щель ')+fmt(q.sw)+' × '+fmt(q.sh):'Труба '+Tube29.text(q,n=>fmt(n)))+' мм'+(q.slot&&(q.bevelOuter||q.bevelInner)?' · фасад '+edgeName(q,'Outer')+' · внутри '+edgeName(q,'Inner'):'')+' · длина '+fmt(q.pl)+' мм'+(q.bend?' · после поворота '+fmt(q.pl-Elbow29.frame(q).D)+' мм':'');
  if(q.horn)return 'S1 → S2   '+fmt(q.s1)+' → '+fmt(q.s2)+' см² · длина '+fmt(q.len)+' см';
  if(q.fold)return 'Путь '+fmt(m.lengthMm/1000,2)+' м · перегородок '+q.walls.length+' · ¼ волны '+fmt(m.quarter)+' Гц';
  return 'Резонанс Fc '+fmt(m.fc)+' Гц'
 }
 function compare(){
  const winner=list.find(a=>a.q);
  if(!list.some(a=>a.kind===selected&&a.q))selected=winner?.kind||'';
  const lo=fmt(Math.max(30,Math.min(80,d.fs)),0);
  const title=winner?(winner.stress?'При этом напряжении все доступные варианты превышают хотя бы один заданный предел. Снизьте сигнал на первом шаге. ':'')+'Первым стоит вариант с лучшим сочетанием ровности АЧХ в полосе '+lo+'–120 Гц, нижней границы F3, габаритов и запаса по нагрузке.':'Нет подходящего варианта. Вернитесь к монтажу и проверьте размеры и ограничения.';
  frame('<h3>'+esc(d.name)+(isPair(d)?' · изобарик':'')+' · '+fmt(d.volts,2)+' В · катушка '+fmt(d.coilTemp,1)+' °C</h3><p>'+title+'</p><div class="wizCards">'+list.map(a=>{
   const m=a.metrics;
   return '<button type="button" class="wizCard" data-kind="'+a.kind+'" id="pick_'+a.kind+'" aria-pressed="'+(a.kind===selected)+'" '+(!a.q?'disabled':'')+'><span><b>'+names[a.kind]+'</b>'+(a===winner?'<em>'+(a.stress?'Превышен предел':!a.q.xmax||!a.q.pe?'Уточните пределы':'Рекомендация')+'</em>':'')+'</span>'+
    (a.q?'<span><b>'+fmt(m.net)+' л · '+metric(a)+'</b>'+describe(a)+'</span><span><b>F3 '+fmt(m.f3)+' Гц · Δ '+fmt(a.span)+' дБ</b>'+ext(a)+'</span><span class="'+(a.stress?'warn':'')+'">Ход '+fmt(m.exc)+' мм<br>'+(a.kind==='sealed'?'На Re '+fmt(m.power)+' Вт':'Поток '+fmt(m.air)+' м/с')+'</span>':'<span class="wizFail">'+esc(a.reason)+'</span>')+'</button>'
  }).join('')+'</div><p>Δ — перепад АЧХ в указанной полосе. Показаны полные габариты с выступами. Прочерк означает, что пересечения −3 дБ в диапазоне нет. Оценка предварительная.</p>','К построению',!!selected);
  all('.wizCard').forEach(el=>el.onclick=()=>{
   selected=el.dataset.kind;
   all('.wizCard').forEach(b=>b.setAttribute('aria-pressed',String(b===el)))
  })
 }
 function preview(){
  const k=selected,opts=choices[k]||{},a=Object.keys(opts).length?candidate(k,opts):list.find(z=>z.kind===k);
  const line=k==='bh'||k==='qw';
  const targets=(line?'':opt('vb',k==='horn'?'Задняя камера':'Чистый объём','л',.01,30000,opts.vb))+
    (k==='sealed'?opt('qtc','Целевая Qtc','',.1,10,opts.qtc):opt('fb',k==='horn'?'Срез профиля':line?'Пик линии':'Настройка Fb','Гц',10,line||k==='horn'?200:400,opts.fb));
  const q=a.q,m=a.metrics;
  frame('<h3>'+names[k]+' · '+esc(d.name)+'</h3><div class="wizGoals">'+targets+
   '<button type="button" class="outline" id="wizRecalc">Пересчитать</button><button type="button" class="outline" id="wizAuto">Авто</button></div>'+
   (q?'<div class="wizPreview"><div><h4>АЧХ · дБ / Гц</h4>'+proposalChart(a.r)+'<div class="wizChartKey">F3 '+fmt(m.f3)+' Гц · '+metric(a)+' · '+fmt(d.volts,2)+' В RMS · '+fmt(d.coilTemp,1)+' °C</div></div><div class="wizSummary"><strong>'+fmt(m.net,2)+' л</strong> '+(line?'в канале и камере':'чистый объём')+
    '<p><b>Корпус</b> '+[q.w,q.h,q.d].map(n=>fmt(n)).join(' × ')+' мм<br><b>Габарит</b> '+ext(a)+'<br><b>Центр X / Y</b> '+fmt(q.x)+' / '+fmt(q.y)+' мм<br><b>Монтаж</b> '+offsetLabel(q.mount)+(isPair(q)?' · изобарик':'')+'<br>'+describe(a)+'</p><small>Пиковый ход '+fmt(m.exc)+' мм · '+fmt(m.power)+' Вт на Re'+(k==='sealed'?'':' · поток '+fmt(m.air)+' м/с')+'</small></div></div>'+
    note(esc(a.reason))+(a.warnings.length?'<ul class="wizWarnings">'+a.warnings.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+
    '<p>Короб, порт и перегородки будут построены заново. Предыдущий проект можно вернуть кнопкой отмены или Ctrl+Z.</p>':
    note(esc(a.reason),'warn')),'Построить короб',!!q);
  function recalc(){
   if(!$('wizForm').reportValidity())return;
   const v={};
   all('#wizForm [data-goal]').forEach(x=>{if(x.value)v[x.dataset.goal]=x.valueAsNumber});
   if(v.vb&&v.qtc)return error('Задайте одну цель для ЗЯ. Оставьте объём или Qtc пустым.');
   choices[k]=v;preview()
  }
  ChartR2.offer($('wizForm'));
  $('wizRecalc').onclick=recalc;$('wizAuto').onclick=()=>{delete choices[k];preview()};
  all('#wizForm [data-goal]').forEach(x=>x.oninput=()=>{$('wizNext').disabled=true;error('Пересчитайте короб с новой целью.')});
  $('wizForm').onsubmit=e=>{
   e.preventDefault();if(!q||$('wizNext').disabled)return;
   try{
    const proposal=ChartR2.fromWizard(validate({...VariantsR2.bare(q),project:(names[k]+' · '+(isPair(q)?'2 × ':'')+q.name).slice(0,200)}),$('dialog'));
    plainShape={...base};lastMaze={};sheet='model';tab='box';curve='db';page='report';view.selected=0;
    view.lid=false;view.cool=false;view.exploded=false;view.wire=false;xray=false;scene.xray(false);
    replace(proposal,true);activeScene().reset();if(isElbow(p))showElbow();setCurve('db');showPage('report');$('dialog').close();
    notify('Короб построен. Проверьте геометрию, АЧХ и нагрузку.')
   }catch(e){error(e.message)}
  }
 }
 async function advance(){
  if(step===1){
   if(motorPoint(d).reason)return error(motorPoint(d).reason);
   if(motorPoint(d).over)return error('Проверьте заданный предел температуры магнита.');
   if(!d.name.trim())return error('Введите модель динамика.');
   if(d.lp&&d.hp>=d.lp)return error('Укажите ФВЧ ниже ФНЧ или отключите фильтр нулём.');
   d.name=d.name.trim();return go(2)
  }
  if(step===2){
   for(const el of all('#wizForm [data-k]')){
    const k=el.dataset.k;if(el.valueAsNumber!==round(d[k])&&el.valueAsNumber!==d[k])return error('Проверьте поле «'+fields[k][0]+'».')
   }
   if(d.mount==='flush'&&d.flange>=d.t)return error('Для утопленного монтажа толщина фасада должна быть больше толщины фланца.');
   if(d.cut>=d.diam||d.sd>Math.PI*d.diam*d.diam/400)return error('Проверьте вырез, фланец и Sd. Вырез должен быть меньше фланца.');
   if(d.disp<0&&(d.refVolume<0||d.disp<seatDelta(d)-.000001))return error('Вычет не может быть меньше отрицательного объёма выреза. Уточните размеры и M-Vd.');
   try{syncDriverVolume(d)}catch(e){return error(e.message)}
   const token=++revision,res=[],form=$('wizForm');choices={};selected='';form.querySelector('.wizBody').inert=true;
   $('wizNext').disabled=true;
   for(const k of Object.keys(names)){
    if(token!==revision||!$('dialog').open||$('wizForm')!==form)return;
    $('wizNext').textContent='Расчёт '+(res.length+1)+' / 5';
    await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,1)));
    if(token!==revision||!$('dialog').open||$('wizForm')!==form)return;
    res.push(candidate(k))
   }
   list=res.sort((a,b)=>a.score-b.score);go(3);return
  }
  if(step===3&&selected)go(4)
 }
 go(1)
}
$('wizard').onclick=openWizard;


;// Edit physical dimensions from one immutable snapshot for the whole drag.
// Returning to the original point must restore the exact speaker and bracing.
let resizing=null;
// Keep each panel's layout rigid. A local y is Z on the lid but Y on
// the sides. The wall normal is not a coordinate on that panel.
function stretchDriverBank29(src,q,axis,negative,magnet){
 const points=Drivers29.coords(src),world=['w','h','d'].indexOf(axis);
 const delta=q[axis]-src[axis];
 for(const face of new Set(points.map(DW29.key))){
  const local=DW29.axes(face).indexOf(world);
  if(local!==0&&local!==1)continue;
  const k=local===0?'x':'y',group=points.filter(d=>DW29.key(d)===face);
  const values=group.map(d=>d[k]),mid=(Math.min(...values)+Math.max(...values))/2;
  const centered=x=>Math.abs(x-src[axis]/2)<.01;
  // A centred first driver or a symmetric row follows the centre.
  // Otherwise the stationary edge is the datum for the whole group.
  const follow=magnet&&(centered(values[0])||centered(mid));
  const shift=follow?delta/2:negative?delta:0;
  if(shift)for(const d of group)d[k]+=shift
 }
 return Drivers29.assign(q,points)
}
function stretchCabinet(src,axis,length,negative,magnet){
 if(!valid(axis,length))return null;
 if(length===src[axis])return src;
 let q={...src,[axis]:length};
 const t=q.t;
 const W=q.w-2*t,H=q.h-2*t,D=q.d-2*t;
 if(Math.min(W,H,D)<=0)return null;
 if(!q.contour29&&!DW29.on(q)&&(W<Math.min(src.w-2*t,q.diam)||H<Math.min(src.h-2*t,q.diam)))return null;
 if(!DW29.on(q)&&q.d<Math.min(src.d,q.depth+t+Math.max(1,q.ventMin||0,(q.ventDia||0)/4)))return null;
 const xFactor=W/(src.w-2*t),zFactor=D/(src.d-2*t);
 function slide(k,dim,margin,hi=q[dim]-margin){
  if(axis!==dim&&!(q.floor&&q.vent&&k==='y'))return;
  const centered=magnet&&Math.abs(src[k]-src[dim]/2)<.01;
  const offset=negative?q[dim]-src[dim]:0;
  q[k]=round(clamp(centered?q[dim]/2:src[k]+offset,margin,hi))
 }
 if(q.vent){
  // The slot spans the entire bottom. Its shelf, braces and clearances
  // follow the two side walls. A free port retains its actual section.
  if(q.bend){
   q.pl=round(src.pl+Elbow29.frame(q).D-Elbow29.frame(src).D);
   if(!fitElbow(q,false))return null
  }else if(Dock26.length(q)<Math.min(Dock26.length(src),q.pl+t+1))return null;
  if(q.slot&&q.side22){
   if(W<q.sw+t||H<5||q.rib&&q.ribDir==='h'&&H<=q.ribCount*q.ribT+.3)return null;
   q.sh=H;q.px=q.side22==='left'?t+q.sw/2:q.w-t-q.sw/2;q.py=q.h/2;
  }else if(Elbow29.on(q)){
   if(q.rib&&q.ribDir==='v'&&q.sw<=q.ribCount*q.ribT+.3)return null
  }else if(q.slot&&q.floor){
   if(H<q.sh+t||q.rib&&q.ribDir==='v'&&W<=q.ribCount*q.ribT+.3)return null;
   q.sw=W;q.px=q.w/2;q.py=q.h-t-q.sh/2;
  }else{
   const b=port(src);if(Dock26.width(q)-2*t<b.u||Dock26.height(q)-2*t<b.v)return null;
   if(multi20(q)){
     const moved=tubes20(src).map(a=>{
       const v={...a};
       for(const [k,dim] of [['px',duct28(src,a).side?'d':'w'],['py',duct28(src,a).flat?'d':'h']]){
        if(axis!==dim)continue;
        const m=Bell29.margin(a,t,k==='py');
        const center=magnet&&Math.abs(a[k]-src[dim]/2)<.01;
        v[k]=round(clamp(center?q[dim]/2:a[k]+(negative?q[dim]-src[dim]:0),m,q[dim]-m))
       }
       return v
     });
     Object.assign(q,moved[0],{ports20:moved.slice(1)})
    }else{
     slide('px',Dock26.side(q)?'d':'w',Tube29.oval(q)||Bell29.on(q)?Bell29.margin(q,t):t+b.u/2);
     slide('py',Dock26.flat(q)?'d':'h',Tube29.oval(q)||Bell29.on(q)?Bell29.margin(q,t,true):t+b.v/2)
    }
  }
  if(Elbow29.on(q)&&q.rib)Elbow29.follow(q,src);
  else if(q.slot&&q.rib){
   const old=portRibLayout(src),now=portRibLayout(q);
   const shift=x=>round(now.mid+(x-old.mid)*now.span/old.span);
   q.ribX=shift(src.ribX);if(old.n===2)q.ribX2=shift(src.ribX2);
   if(Math.abs(old.reach-src.ribH)<.01)q.ribH=now.reach;
   if(Math.abs(src.ribX-old.ribX)<.01&&(old.n===1||Math.abs(src.ribX2-old.ribX2)<.01))alignPortRibs(q)
  }
  if(!fitPort(q))return null
 }
 if(Drivers29.active(q)){
  q=stretchDriverBank29(src,q,axis,negative,magnet);
  // Reject the whole trial before committing. Never clamp just one centre.
  if(shape29.active(q)?twinProblem21(q):DW29.problem(q))return null
 }else{
  const [u29,v29]=DW29.on(q)?DW29.axes(q.driverWall29):[0,1];
  const [lm,tm,rm,bm]=q.contour29?Frame29.margins(q):Array(4).fill(t+q.diam/2);
  const width29=['w','h','d'][u29],height29=['w','h','d'][v29];
  if(q.contour29&&(q[width29]<Math.min(src[width29],lm+rm)||q[height29]<Math.min(src[height29],tm+bm)))return null;
  slide('x',width29,lm,q[width29]-rm);
  const bottom=q[height29]-bm-(q.vent&&q.floor&&!Elbow29.rotated(q)&&!DW29.on(q)?q.sh+t:0);
  if(q.vent&&q.floor&&bottom<tm-.001)return null;
  slide('y',height29,tm,bottom);
  if(q.contour29){
   const fixed=Frame29.place(q,q[width29],q[height29],q.x,q.y);
   if(fixed)Object.assign(q,fixed)
  }
  if(Isobaric29.review(q)&&Isobaric29.issue(q))return null;
  if(q.exitSide!=='front'&&DW29.on(q)&&DW29.problem(q))return null;
 }
 if(isElbow(q)&&elbowIssue29(q)&&!elbowIssue29(src))return null;
 if(q.vent&&clearance(q)<Math.min(0,clearance(src))-.01)return null;
 if(q.vent&&!q.slot&&(multi20(q)||Dock26.flat(q))&&portProblem20(q)&&!portProblem20(src))return null;
 if(q.fold){
  if(q.free){
   if(D<25||W<35)return null;
   if(src.exitSide==='front')return FrontUIR3.resize(src,q,true);
   const sx=x=>round(t+(x-t)*xFactor),sz=z=>round(t+(z-t)*zFactor);
   q.boards=src.boards.map(b=>({x1:sx(b.x1),x2:sx(b.x2),z1:sz(b.z1),z2:sz(b.z2)}));
   if(q.boards.some(b=>lenBoard(b)<10))return null;
   q.exitZ=sz(src.exitZ);q.exitW=round(src.exitW*zFactor);normFree(q)
  }else{
   q.walls=src.walls.map(b=>({z:round(t+(b.z-t)*zFactor),gap:round(b.gap*xFactor)}));
   try{Maze.structure(q)}catch{return null}
  }
 }
 if(src.stiffeners.length){
  q.stiffeners=src.stiffeners.map(r=>{
   const [w,h]=wallSize(src,r.face),[a,b,c]=wallSize(q,r.face);
   if(w===a&&h===b)return c>=r.h?r:null;
   const out={...r,x1:r.x1*a/w,x2:r.x2*a/w,y1:r.y1*b/h,y2:r.y2*b/h};
   return ribBounds(q,out)?out:fitRib(q,out)
  });
  if(q.stiffeners.some(r=>!r))return null
 }
 if(multi20(q)&&portProblem20(q)&&!portProblem20(src))return null;
 if((multi20(q)||Drivers29.active(q))&&q.stiffeners.some((_,i)=>braceConflict(q,i)&&!braceConflict(src,i)))return null;
 if(src.activePR25){q.pr25=stretchPR25(src,q,negative,magnet);if(PR25.fault(q)&&!PR25.fault(src))return null}
 if(shape29.invalidChange(q,src))return null;
 return q
}
function onBoxResize(axis,value,phase,negative=false){
 if(!['w','h','d'].includes(axis))return;
 if(phase==='start'){
  resizing={src:p,axis,negative,saved:false,limited:false};return p[axis]
 }
 const drag=resizing;
 if(!drag||drag.axis!==axis)return p[axis];
 if(phase==='end'||phase==='cancel'){
  resizing=null;
  if(phase==='cancel'){p=drag.src;if(drag.saved&&hist.at(-1)===JSON.stringify(p))hist.pop()}
  if(drag.saved){editor();render()}
  if(phase==='end'&&drag.limited)notify('Достигнут предел размера. Проверьте габариты динамика, порта и внутренних деталей.');
  return p[axis]
 }
 if(!Number.isFinite(value))return p[axis];
 const desired=clamp(Math.round(value*10)/10,fields[axis][2],fields[axis][3]);
 const trySize=v=>stretchCabinet(drag.src,axis,v,drag.negative,view.magnet);
 let q=trySize(desired);
 drag.limited=!q||Math.abs(desired-value)>.051;
 if(!q){
  let a=drag.src[axis],b=desired;
  q=drag.src;
  for(let i=0;i<16&&Math.abs(b-a)>.09;i++){
   const m=Math.round((a+b)*5)/10;if(m===a||m===b)break;
   const test=trySize(m);if(test){a=m;q=test}else b=m
  }
 }
 if(q[axis]!==p[axis]){
  if(!drag.saved){remember();drag.saved=true}
  p=q;
  for(const field of all('#editor input[data-k]')){
   const k=field.dataset.k;if(Number.isFinite(p[k]))field.value=round(p[k])
  }
  schedule()
 }
 return p[axis]
}
;// The dimensional convention is shared with import, drawings and simulation.
// The default transfer holds the board after the turn and the throat height.
// The optional fixed-length mode rejects a move if its return cannot fit.
function isElbow(q){return Elbow29.on(q)}
function fitElbow(q,resize){
 if(!Dock26.eligible(q))return false;
 const {W,H,D}=Elbow29.frame(q),limit=Math.min(2000,D-3*q.t-1,H-3*q.t-1);
 if(limit<5||W-2*q.t<5)return false;
 if(resize){
  q.sh=clamp(q.sh,5,limit);
  q.pl=round(clamp(q.pl,D+1,Math.min(5000,D+H-3*q.t-q.sh)))
 }
 if(!valid('pl',q.pl)||q.sh<5||q.sh>limit+1e-8)return false;
 Elbow29.sync(q);
 return portGeometry(q).fitBend
}
function showElbow(){
 sheet='model';view.resize=false;view.draw=false;view.exploded=false;view.wire=false;
 xray=true;scene.xray(true);display()
}
let lockLength29=false;
function elbowOptions29(list){
 return list.map(k=>'<option value="'+k+'">'+Dock26.names[k]+'</option>').join('')
}
// R18. A fixed second turn is a separate SI study. Never put its geometry
// into a one-turn v29 project or pass it to the one-turn panel exporter.
function rearStudy18(){
 const en=globalThis.irisLanguage?.english,tr=(ru,eng)=>en?eng:ru;
 const title=tr('Под крышкой → вниз → назад','Under lid → down → rear');
 const scope=tr('Нужен прямоугольный ФИ с одной круглой головкой на фасаде, без рёбер, накладок, скруглений, распорок и замеров нагрева по зазору.','Use a rectangular box with one round front driver, no dividers, linings, roundovers, braces or gap-based heating.');
 const history=[],future=[];
 let current=null,sheet='',source=null,drag=null,pending=0,dirty=false;
 const field19=(id,name)=>'<label style="display:grid;gap:3px;min-width:0;font-size:12px;font-weight:600">'+name+
   '<input type="number" id="'+id+'" style="padding:7px;border:1px solid #84999d;border-radius:6px;width:100%;min-width:0" step="any"></label>';
 modal(title,'<p class="note">'+tr('Отдельный расчёт. Перетащите вход под крышкой ↔ и выход сзади ↕ или задайте размеры в мм. Основной проект останется прежним.','Separate study. Drag the inlet under the lid ↔ and rear outlet ↕ or enter dimensions in mm. Main project unchanged.')+'</p>'+
  '<div style="display:grid;gap:8px;grid-template-columns:repeat(3,minmax(0,1fr))">'+
    field19('inlet19',tr('Вход Z от фасада','Inlet Z from front'))+field19('outlet19',tr('Выход Y от верха','Outlet Y from top'))+field19('midHeight18',tr('Высота щели','Slot height'))+'</div>'+
  '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"><button id="midApply18" class="primary">'+tr('Рассчитать','Calculate')+'</button>'+
  '<button id="center19" class="outline">'+tr('По центру','Centre')+'</button><button id="midUndo18">↶ '+tr('Отменить','Undo')+'</button><button id="midRedo18">'+tr('Повторить','Redo')+' ↷</button></div>'+
  '<div id="route19" style="user-select:none;background:#f3f7f9;border-radius:10px"></div>'+
  '<div role="status" id="midError18" class="warn"></div>'+
  '<div id="read19" style="margin:7px 0;font-variant-numeric:tabular-nums"></div>'+
  '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0"><button id="midLoad18">'+tr('Открыть SI','Open SI')+'</button><button id="midSave18">'+tr('Сохранить SI','Save SI')+'</button><button id="midSheet18">'+tr('Эскиз A4','A4 sketch')+'</button></div><input hidden type="file" accept=".json" id="midFile18">'+
  '<p class="note">'+tr('Проект этой схемы открывается здесь кнопкой «Открыть SI». Эскиз без экспорта на станок. Проверьте стыки в САПР.','Reopen this network with Open SI here. Sketch only, no machine export. Check joints in CAD.')+'</p><div id="midResult18"></div>');
 const field=$('midHeight18'),error=$('midError18'),route=$('route19'),z=$('inlet19'),y=$('outlet19');
 const fields=[z,y,field];
 function controls(){
  $('midUndo18').disabled=!history.length||!!drag;$('midRedo18').disabled=!future.length||!!drag;
  for(const id of ['midSave18','midSheet18'])$(id).disabled=!current||dirty||!!drag;
  for(const el of [...fields,$('midApply18'),$('center19')])el.disabled=!source||!!drag;
  $('midLoad18').disabled=!!drag;
  $('midResult18').hidden=dirty||!!drag
 }
 function present(r){
  const g=r.network.box.geometry,[W,H,D]=g.outer_m,t=g.wall_m,m=r.duct,sh=m.mouth.height_m;
  const mm=x=>fmt(x*1000,2),lit=x=>fmt(x*1000,3);
  const pt=m.path_m,legs=pt.slice(1).map((a,i)=>Math.hypot(...a.map((v,j)=>v-pt[i][j])));
  const boards=m.boards,bb=boards.map(v=>v.box_m);
  const driver=r.network.heads[0].mount,keep=r.network.ducts[0].port.keepouts[0];
  const line=(x,y,s,n=17)=>'<text x="'+x+'" y="'+y+'" font-family="sans-serif" font-size="'+n+'" fill="#17334a">'+s+'</text>';
  const list=boards.map((b,i)=>tr(['Полка','Стойка','Порог'][i],['Shelf','Riser','Sill'][i])+' '+mm(b.width_m)+' × '+mm(b.length_m));
  const rear=m.mouth.y_m,top=rear-sh/2,low=rear+sh/2;
  const section=[[0,0,0,W,t,D],[0,H-t,0,W,H,D],[0,t,D-t,W,top,D],
    [0,low,D-t,W,H-t,D],[0,t,0,W,driver.y_m-keep.cut_m/2,t],[0,driver.y_m+keep.cut_m/2,0,W,H-t,t],...bb];
  const fit=Math.min(690/D,352/H);
  const path=pt.slice().reverse().map(a=>[a[2],a[1]].join(',')).join(' ');
  const cross=section.map((b,i)=>'<rect x="'+b[2]+'" y="'+b[1]+'" width="'+(b[5]-b[2])+'" height="'+(b[4]-b[1])+'" fill="'+(i<6?'#b2c4c9':'#dc9653')+'"/>').join('');
  const poly=(pts,col)=>'<polygon points="'+pts.join(' ')+'" fill="'+col+'" stroke="#30495b" stroke-width="0.8"/>';
  // Oblique cutaway seen from the right/rear. X into the page.
  const scale=Math.min(680/(D+.52*W),298/(H+.29*W));
  const proj=([x,y,z])=>[50+scale*(z+.52*x),530+scale*(y+.29*x)].join(',');
  function prism([x,y,z,X,Y,Z]){
    const v=[[x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z],[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]].map(proj);
    return [[0,1,5,4],[1,2,6,5],[4,5,6,7]].map((a,i)=>poly(a.map(j=>v[j]),['#fcc77e','#ba7240','#8c542f'][i])).join('')
  }
  const wire=[0,W].map(x=>'<polyline fill="none" stroke="#a6b5bc" points="'+[[x,0,0],[x,0,D],[x,H,D],[x,H,0],[x,0,0]].map(proj).join(' ')+'"/>').join('');
  const face=[t,W-t];
  const hole=poly([[face[0],top,D],[face[0],low,D],[face[1],low,D],[face[1],top,D]].map(proj),'#09737e');
  const summary='Vb '+lit(r.volume.net_m3)+' L   ·   Fb '+fmt(r.alignment.fb_Hz,2)+' Hz   ·   L '+mm(m.length_m)+' mm';
  const caution=tr('Расчётный эскиз · не для раскроя','Study only · not for cutting');
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 800 1131" style="max-width:100%;height:auto;background:white">'+
   '<rect width="800" height="1131" fill="white"/>'+line(40,42,'IRIS   /   '+title,24)+line(40,78,summary,20)+
   line(40,111,tr('Разрез · проекция выреза слева, выход справа','Section · projected cut on left, outlet right'))+
   '<g transform="translate(50 130) scale('+fit+')">'+cross+'<polyline data-mid-path="1" points="'+path+'" stroke="#007e88" fill="none" stroke-width="'+(4/fit)+'"/></g>'+
   line(40,512,tr('Перегородки и заднее окно · 3D','Partitions and rear opening · 3D'))+wire+bb.slice().reverse().map(prism).join('')+hole+
   line(40,868,[W,H,D].map(mm).join(' × ')+' mm   ·   t '+mm(t)+' mm')+
   line(40,900,tr('Окно сзади','Rear window')+' '+mm(m.mouth.width_m)+' × '+mm(sh)+' mm   ·   X '+mm(m.mouth.x_m)+'   Y '+mm(m.mouth.y_m))+
   line(40,932,tr('Вход Z','Inlet Z')+' '+mm(pt[3][2])+' mm   ·   '+tr('Ось','Axis')+'   '+legs.slice().reverse().map(mm).join(' + ')+' mm')+
   list.map((s,i)=>line(40,964+i*29,s+' mm')).join('')+line(40,1083,caution,20)+'</svg>';
  const marker=(name,a,arrow,cursor,colour)=>'<g data-grip="'+name+'" transform="translate('+(ox+fit*a[2])+' '+(oy+fit*a[1])+')" style="cursor:'+cursor+';touch-action:none">'+
   '<circle r="34" fill="transparent"/><circle r="21" fill="'+colour+'" stroke="white" stroke-width="4"/>'+
   '<path d="'+arrow+'" fill="none" stroke="white" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/></g>';
  const ox=(800-D*fit)/2,oy=34;
  const diagram='<svg viewBox="0 0 800 420" style="display:block;width:100%">'+
   '<g data-route-section="1" transform="translate('+ox+' '+oy+') scale('+fit+')">'+cross+
   '<polyline points="'+path+'" stroke="#007e88" fill="none" stroke-width="'+(5/fit)+'"/></g>'+
   marker('z',pt[3],'M-11 0H11 M-5 -6L-11 0L-5 6 M5 -6L11 0L5 6','ew-resize','#02686f')+
   marker('y',pt[0],'M0 -11V11 M-6 -5L0 -11L6 -5 M-6 5L0 11L6 5','ns-resize','#9d4605')+'</svg>';
  const limit=r.applicability.ductLimit_Hz;
  const vals=r.rows.filter(a=>a.withinDuctLimit&&Number.isFinite(a.relative_dB));
  let chart='';
  if(vals.length>1){
   const db=vals.map(a=>a.relative_dB),lo=5*Math.floor(Math.min(...db)/5),hi=Math.max(lo+5,5*Math.ceil(Math.max(...db)/5));
   const f0=vals[0].frequency_Hz,f1=vals[vals.length-1].frequency_Hz;
   const pts=vals.map(a=>[98+664*(a.frequency_Hz-f0)/(f1-f0),12+82*(hi-a.relative_dB)/(hi-lo)].join(',')).join(' ');
   chart='<svg viewBox="0 0 800 140" style="display:block;width:100%;background:#f3f7f9;border-radius:8px">'+
    line(8,25,hi+' dB',20)+line(8,96,lo+' dB',20)+line(98,128,fmt(f0,1)+' Hz',20)+line(650,128,fmt(f1,1)+' Hz',20)+
    line(320,128,tr('АЧХ · модель','Response · model'),20)+
    '<path d="M98 12H762 M98 94H762" stroke="#9eb2bb"/><polyline fill="none" stroke="#006871" stroke-width="4" points="'+pts+'"/></svg>'
  }
  const info='<b>'+summary+'</b><div class="note">'+tr('Участки от входа','Runs from inlet')+' · '+legs.slice().reverse().map(mm).join(' + ')+
    ' mm · '+tr('Сечение','Area')+' '+fmt(m.area_m2*1e4,2)+' cm² · '+tr('Эфф. длина ','Effective length ')+mm(m.effectiveLength_m)+' mm</div>'+chart;
  return {svg,diagram,info,body:'<p><b>'+summary+'</b></p><p>'+tr('Воздух внутри','Air inside')+' '+lit(m.airInside_m3)+' L · '+tr('Доски','Boards')+' '+lit(m.solid_m3)+' L · '+tr('Вычет','Displacement')+' '+lit(m.displacement_m3)+' L</p>'+
    '<p>'+tr('Компактная модель до ','Compact model up to ')+fmt(limit,2)+' Hz. '+tr('Потери на поворотах и обтекание корпуса отдельно не моделируются. Натурных измерений нет.','Bend losses and cabinet diffraction are not modelled separately. No physical measurements.')+'</p>'+svg}
 }
 function params(r){return [r.duct.path_m[3][2],r.duct.mouth.y_m,r.duct.mouth.height_m]}
 function fill(a){
   fields.forEach((el,i)=>{
     const v=a[i]*1000,clean=Number(v.toFixed(8));
     el.value=String(clean/1000===a[i]?clean:v)
   })
 }
 function paint(r,preview=false){
   const view=present(r);
   route.innerHTML=view.diagram;$('read19').innerHTML=view.info;fill(params(r));
   error.textContent='';
   if(!preview){
     $('midResult18').innerHTML=view.body;sheet=view.svg;current=r;source=r.network;
     dirty=false;controls()
   }
 }
 function apply(input){
   if(!['rear-mid','rear-offset'].includes(input?.ducts?.[0]?.port?.route)||input.frequencies_Hz?.length>513||
      input.heads?.length!==1||input.ducts[0].port.sections?.length!==1)throw Error();
   const r=ArraySI.solve(input),prev=current;
   paint(r);
   if(prev&&JSON.stringify(prev.network)!==JSON.stringify(r.network)){
     history.push(prev.network);if(history.length>12)history.shift();
     future.length=0
   }
   controls()
 }
 function message(e){
   const reasons={
    DUCT_BASKET_COLLISION:tr('Канал или вход пересекает габарит динамика.','Duct or inlet overlaps the driver envelope.'),
    BAD_REAR_LEGS:tr('Не хватает места для двух поворотов.','Insufficient space for two turns.'),
    INLET_BOUNDS:tr('Входу нужен зазор от фасада не меньше высоты щели и место для полки до поворота.','Leave one slot height at the front and room for a shelf before the bend.'),
    OUTLET_BOUNDS:tr('Подвиньте выход от верхнего поворота или оставьте место снизу для порога.','Move the outlet clear of the upper bend and leave room for the sill.'),
    SLOT_HEIGHT:tr('Высота щели от 5 до 2000 мм.','Slot height must be 5 to 2000 mm.'),
    INVALID_NUMBER:tr('Укажите все три размера положительными числами.','Enter all three positive dimensions.')
   };
   return (reasons[e.code]||scope)+(e.code?' · '+e.code:'')
 }
 function reject(e){
   if(current)paint(current);
   error.textContent=message(e)+(current?tr(' Предыдущий расчёт сохранён.',' Previous result retained.'):'');controls()
 }
 function step(from,to){
   if(!from.length||drag)return;
   const prev=current.network;paint(ArraySI.solve(from[from.length-1]));from.pop();to.push(prev);controls()
 }
 function variant([Z,Y,h]){
   if(![Z,Y,h].every(v=>Number.isFinite(v)&&v>0))throw Object.assign(Error(),{code:'INVALID_NUMBER'});
   if(h<.005||h>2)throw Object.assign(Error(),{code:'SLOT_HEIGHT'});
   const [W,H,D]=source.box.geometry.outer_m;
   const fixed=source.ducts[0].port.route!=='rear-offset'&&Z===D/2&&Y===H/2;
   return RectDuctSI.rearVariant(source,h,fixed?undefined:{inletZ_m:Z,outletY_m:Y})
 }
 function commit(a){try{apply(variant(a))}catch(e){reject(e)}}
 function values(){
   const old=current&&params(current);
   return fields.map((el,i)=>old&&el.valueAsNumber===old[i]*1000?old[i]:el.valueAsNumber/1000)
 }
 $('midApply18').onclick=()=>commit(values());
 $('center19').onclick=()=>{const m=source.box.geometry.outer_m;commit([m[2]/2,m[1]/2,values()[2]])};
 for(const el of fields){
   el.oninput=()=>{dirty=true;controls();error.textContent=tr('Показан прошлый расчёт. Примените размеры.','Previous result shown. Apply dimensions.')};
   el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();commit(values())}}
 }
 // Capture on the persistent container, not on a marker replaced at redraw.
 // Temporary previews sample the original grid. Only a full solve can commit.
 function moved(e){
   const a=drag.start.slice(),pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(drag.inverse);
   const delta=drag.i===0?pt.x-drag.p.x:pt.y-drag.p.y;
   if(Math.abs(delta)>1e-10)a[drag.i]=Math.round((a[drag.i]+delta)*10000)/10000;
   return a
 }
 route.onpointerdown=e=>{
   const target=e.target.closest('[data-grip]');
   if(!current||dirty||drag||e.button!==0||!target)return;
   e.preventDefault();
   const inverse=route.querySelector('[data-route-section]').getScreenCTM().inverse();
   drag={id:e.pointerId,inverse,start:params(current),i:target.dataset.grip==='z'?0:1,p:new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse)};
   route.setPointerCapture(e.pointerId);controls()
 };
 route.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   drag.next=moved(e);
   if(!pending)pending=requestAnimationFrame(()=>{
     pending=0;if(!drag)return;
     try{
       const input=variant(drag.next),fs=input.frequencies_Hz,step=Math.ceil(fs.length/48);
       paint(ArraySI.solve({...input,frequencies_Hz:fs.filter((_,i)=>i%step===0||i===fs.length-1)}),true)
     }catch(err){error.textContent=message(err)}
   })
 };
 function stop(e,accept){
   if(!drag||e.pointerId!==drag.id)return;
   const a=accept&&moved(e);drag=null;cancelAnimationFrame(pending);pending=0;
   if(route.hasPointerCapture(e.pointerId))route.releasePointerCapture(e.pointerId);
   if(accept)commit(a);else paint(current)
 }
 route.onpointerup=e=>stop(e,true);
 route.onpointercancel=route.onlostpointercapture=e=>stop(e,false);
 $('dialog').oncancel=e=>{if(drag){e.preventDefault();stop({pointerId:drag.id},false)}};
 $('dialog').addEventListener('close',()=>{cancelAnimationFrame(pending);drag=null;$('dialog').oncancel=null},{once:true});
 $('midUndo18').onclick=()=>step(history,future);
 $('midRedo18').onclick=()=>step(future,history);
 $('midSave18').onclick=()=>download('IRIS-'+current.network.ducts[0].port.route+'.si.json',JSON.stringify(current.network,null,2),'application/json');
 $('midSheet18').onclick=()=>download('IRIS-rear-study.svg',sheet,'image/svg+xml');
 $('midLoad18').onclick=()=>$('midFile18').click();
 $('midFile18').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;
   e.target.value='';
   try{
    if(file.size>500000)throw Error();
    const data=JSON.parse(await file.text());
    if($('midError18')===error)apply(data)
   }catch(e){if($('midError18')===error)error.textContent=tr('Нужна допустимая сеть rear-mid или rear-offset SI.','A valid rear-mid or rear-offset SI network is required.')+(e.code?' · '+e.code:'')}
 };
 try{
   if(!isElbow(p)||!DuctProject.accepts(p)||p.thermal==='pair'||p.twin21||p.brace||DW29.on(p))throw Error();
   source=DuctProject.fromEffective(working(p));
   const m=source.box.geometry.outer_m;
   fill([m[2]/2,m[1]/2,p.sh/1000]);
   apply(RectDuctSI.rearVariant(source,p.sh/1000))
 }catch(e){reject(e)}
}

function elbowControls(q){
 if(!isElbow(q))return '';
 return '<div id="elbowPanel"><div id="slotRoute29" class="elbowGrid29">'+
  '<label class="field">Выход порта<select id="elbowWall29">'+elbowOptions29(Object.keys(Dock26.names))+'</select></label>'+
  '<label class="field">Вдоль стенки<select id="elbowEdge29"></select></label></div>'+
  '<p class="note" id="elbowPath18"></p><button type="button" class="outline full" id="rearStudy18">'+(globalThis.irisLanguage?.english?'Under lid → rear · edit route':'Под крышкой → назад · задать трассу')+'</button>'+
  '<label class="elbowLock29"><input type="checkbox" id="elbowLock29" '+(lockLength29?'checked':'')+'>Сохранять длину L при переносе</label>'+
  '<div class="bendLine"><button type="button" class="outline" id="elbowFocus29">К устью</button><button type="button" class="outline" id="viewElbow">Разрез</button></div>'+
  '<label class="field" id="return29">Доска после поворота<div class="entry"><input id="bendUp" type="number" step="any" min="1"><span>мм</span></div></label>'+
  '<input id="bendRange" aria-label="Длина доски после поворота" type="range" min="1" step="0.1"><div id="bendNote"></div></div>'
}
function elbowIssue29(q){
 const g=port(q);
 if(g.finError18)return g.finError18;
 if(!g.fitBend||!g.valid||g.gap13?.blocked||g.topGap<=1e-8)return 'Нет прохода после поворота. Укоротите канал или измените кромку.';
 if(Elbow29.gap(q)<-1e-6)return 'Г-порт пересекает динамик. Выберите другую кромку или переместите динамик.';
 if(q.stiffeners?.some((_,i)=>braceConflict(q,i)))return 'Г-порт пересекает ребро жёсткости. Переместите ребро или выберите другую кромку.';
 const cool=ventClearance(q);
 if(cool.minGap<=0||cool.minGap+1e-6<q.ventMin)return 'Проверьте зазор за магнитом.';
 const volume=(q.w-2*q.t)*(q.h-2*q.t)*(q.d-2*q.t)-g.dispMm3;
 let lining=0;
 if(q.foam20)try{lining=foamGeometry20(q)?.solid||0}catch(e){return e.message}
 const used=driverLitres21(q)+q.brace+ribLitres(q)+lining;
 if(!(volume>used*1e6))return 'Недостаточно чистого объёма для Г-порта.';
 return ''
}
function elbowCutIssue29(q){
 const issue=elbowIssue29(q);
 if(issue)return issue;
 if(q.contour29){
  const [w,h]=DW29.dim(q);
  return Frame29.mounted(q,w,h)||(hasTwin21(q)?twinProblem21(q):'')
 }
 if(!(q.cut>0&&q.cut<q.diam))return 'Проверьте диаметр выреза под динамик.';
 const m=q.t+q.cut/2;
 for(const d of Drivers29.all(q)){
  const [w,h]=PR25.dims(q,DW29.key(d));
  if(Math.min(d.x,w-d.x,d.y,h-d.y)<m-1e-6)return 'Вырез динамика пересекает стенку.'
 }
 if(hasTwin21(q))return twinProblem21(q)||'';
 return ''
}
function elbowTarget29(src,face,edges,initial=false){
 const old=Elbow29.frame(src);
 let reason='';
 for(const edge of edges){
  const q={...src,portWall26:face,portEdge29:edge};
  const f=Elbow29.frame(q);
  if(!initial&&!lockLength29)q.pl=round(f.D+old.up);
  if(!fitElbow(q,false)){
   reason ||= !initial&&lockLength29?'На этой стенке длина L не подходит. Снимите фиксацию длины или измените L.':'Г-порт не помещается. Измените длину второй доски или высоту щели.';
   continue
  }
  if(q.rib)Elbow29.follow(q,src);
  if(q.fins18?.length)try{q.fins18=q.fins18.map(a=>attachFin29(q,a));finGeom18(q)}catch(e){reason ||= e.message;continue}
  const ribT=q.ribT,ribH=q.ribH,lip=q.bevelInner;
  if(!fitPort(q)||q.rib&&(ribT!==q.ribT||ribH!==q.ribH)||q.bevelInner!==lip){
   reason ||= 'Проверьте рёбра и скругления Г-порта.';continue
  }
  const problem=elbowIssue29(q);
  if(!problem)return {q};
  reason ||= problem
 }
 return {reason:reason||Dock26.elbowWarning}
}
function elbowDock29(src,face,u,v){
 const [w,h]=PR25.dims(src,face),edges=Elbow29.edges(face);
 const [a,b]=DW29.axes(face),proximity=k=>{
  const dir=PR25.dirs[k];return dir[a]?(dir[a]<0?u:w-u):(dir[b]<0?v:h-v)
 };
 // Use the nearest buildable edge. Close to a corner, keep the current
 // channel until the pointer clearly moves onto the other edge.
 const rank=k=>proximity(k)-(face===Elbow29.face(p)&&k===Elbow29.edge(p)?8:0);
 edges.sort((a,b)=>rank(a)-rank(b));
 return elbowTarget29(src,face,edges)
}
function bindElbow(){
 if(!$('bendUp'))return;
 $('rearStudy18').onclick=rearStudy18;
 $('viewElbow').onclick=showElbow;
 $('elbowFocus29').onclick=()=>cameraPR25(Elbow29.face(p));
 $('elbowLock29').onchange=e=>{lockLength29=e.target.checked;syncElbow()};
 function change(face,edges){
  const {q,reason}=elbowTarget29(p,face,edges);
  if(!q){syncElbow();return notify(reason)}
  replace(q);cameraPR25(face)
  if(q.portEdge29!==edges[0])notify((globalThis.irisLanguage?.english?'First edge unavailable. Along ':'Первая кромка недоступна. Вдоль стенки · ')+Dock26.names[q.portEdge29])
 }
 $('elbowWall29').onchange=e=>{
  const face=e.target.value,edges=Elbow29.edges(face),s=Elbow29.edge(p);
  change(face,edges.includes(s)?[s,...edges.filter(k=>k!==s)]:edges)
 };
 $('elbowEdge29').onchange=e=>change(Elbow29.face(p),[e.target.value]);
 for(const el of [$('bendUp'),$('bendRange')]){
  el.onfocus=()=>{el.dataset.fresh='1'};
  el.onpointerdown=()=>el.dataset.fresh='1';
  el.oninput=()=>{
   const q={...p,pl:round(Elbow29.frame(p).D+el.valueAsNumber)};
   if(!Number.isFinite(q.pl)||!fitPort(q))return;
   const why=elbowIssue29(q);if(why){notify(why);return}
   if(el.dataset.fresh){remember();delete el.dataset.fresh}
   p=tidyPortFeatures(q);schedule()
  };
  el.onchange=()=>{el.value=round(port().up);el.dataset.fresh='1'}
 }
 syncElbow()
}
function syncElbow(){
 if(!$('bendUp')||!isElbow(p))return;
 const b=port(),f=Elbow29.frame(p);
 $('elbowWall29').value=f.face;
 const pt=f.path[0];
 $('elbowPath18').textContent=(globalThis.irisLanguage?.english?'Outlet XYZ, mm · ':'Выход XYZ, мм · ')+pt.map(x=>fmt(x,2)).join(' / ')+
  (globalThis.irisLanguage?.english?'. For a run along the rear, choose Top + Rear. For a rear outlet under the lid, choose Rear + Top.':
  '. Вдоль задней — выход на крышке, стенка задняя. Выход назад под крышкой — наоборот.');
 const edge=$('elbowEdge29');
 if(edge.dataset.face!==f.face){edge.innerHTML=elbowOptions29(Elbow29.edges(f.face));edge.dataset.face=f.face}
 edge.value=f.edge;
 const limit=Math.min(5000-f.D,f.H-3*p.t-p.sh);
 for(const el of [$('bendUp'),$('bendRange')]){
  el.max=round(limit);
  if(el.type==='range')el.step=Number.isInteger(10*Number(el.max))?'0.1':'0.00001';
  if(document.activeElement!==el)el.value=round(b.up)
 }
 const gap=b.gap13?.clearance??b.topGap;
 $('bendNote').innerHTML='Полка '+fmt(b.shelfLen)+' мм · зазор <b class="'+(gap<=0?'bad':gap<p.sh?'warn':'good')+'">'+fmt(gap,2)+' мм</b><br>Щель '+fmt(f.sw,1)+' × '+fmt(p.sh,1)+' мм · '+(b.fin18?'min ':'')+fmt((b.fin18?.minArea??b.a)/100,2)+' см²';
 if($('v_pl'))$('v_pl').min=round(f.D+1)
}
function elbowReport(q){
 if(!isElbow(q))return '';
 const b=portGeometry(q),f=Elbow29.frame(q);
 return '<h3>Г-образный порт · '+Dock26.names[f.face]+'</h3>'+
 '<p>Общая стенка · '+Dock26.names[f.edge]+'. Поворот у стенки · '+Dock26.names[Elbow29.opposite(f.face)]+'.</p>'+
 '<p>От устья до оси поворота '+fmt(f.D-q.t-q.sh/2)+' мм, от поворота до выхода '+fmt(q.t+q.sh/2+b.up)+' мм. Всего <b>'+fmt(q.pl)+' мм</b>. Зазор '+fmt(b.topGap)+' мм. Полка '+fmt(b.shelfLen)+' мм, вторая доска '+fmt(b.up)+' мм.</p>'+
 (q.rib?'<p>'+(b.ribUp?'Рёбра идут через поворот до выхода.':'Рёбра заканчиваются перед поворотом.')+' Сечение после поворота '+fmt(b.turnArea/100,2)+' см².</p>':'')+
 '<p>Длина поворота на 90° измеряется по средней линии. '+
 (b.gap13?.blocked?'Проход закрыт, резонанса ФИ нет. ':b.gap13?.active?'В настройке учтена дополнительная масса воздуха в зазоре. ':'')+
 'Порт и динамик суммируются с учётом фазы и пути до одной точки. Затенение корпусом, дифракция и отражения от пола здесь не учтены. '+
 'Вихри на повороте и срыв потока при большой мощности модель не оценивает. Проверьте настройку по импедансу готового короба.</p>'
}
function fillControls(q,pre=''){
 const values={none:'Классический · без поглощения'};
 for(let i=1;i<=4;i++){
  const t={...q,fill:String(i)},a=fillParameters(t);
  values[i]=fillChoice10(t)+' · Qa '+Number(a.qa.toFixed(3)).toString().replace('.',',')+' · ×'+fmt(a.gamma,3)
 }
 return '<div class="fillChoice">'+seatSelector(pre+'fillMode','Заполнение ЗЯ и ФИ',q.fill||'none',values)+'<small>Ориентиры BassBox или ваши коэффициенты. Материал и поглощение меняются в разделе «Короб» → «Заполнение».</small></div>'
}
function fillReport(q,r){
 if(!r||q.horn||q.fold||q.fill==='none')return '';
 return '<p>Физический объём '+fmt(r.net,3)+' л · акустический <b>'+fmt(r.netEq,3)+' л</b>. Множитель '+fmt(r.gamma,2)+' · Qa '+fmt(r.qa,0)+' · Ql '+fmt(q.ql,2)+'. Потери и объём для наполнителя оценочные.</p>'
}
// Enforce target net volume first. At any rise U the depth is known:
// (d-2t)*(A-out) = (net+otherDisplacements)*1e6 + U*out.
// Solve tuning along that curve; unequal subdivided ports need a nonlinear
// solve. Check the full bevel first and then the short, limited-bevel end.
function solveElbowDepth(q,net,frequency){
 // D is measured along the first leg. The variable dimension is
 // cabinet width for a side opening and height for a lid/base opening.
 const f=Elbow29.frame(q),dimension=['w','h','d'][f.z];
 const b=portGeometry(q),A=(f.W-2*q.t)*(f.H-2*q.t);
 const V=(net+driverLitres21(q)+q.brace+ribLitres(q))*1e6;
 function depth(u){
  const d0=2*q.t+(V+u*b.out)/(A-b.out);
  if(!q.foam20||!Number.isFinite(d0))return d0;
  // A wall liner may be cut by either leg. Recompute its solid volume
  // with the actual board positions rather than using its original area.
  let d=d0;
  for(let n=0;n<24;n++){
   const liner=foamGeometry20({...q,[dimension]:d,pl:d+u});
   const next=d0+(liner?.solid||0)*1e6/(A-b.out);
   if(Math.abs(next-d)<1e-6)return next;
   d=next
  }
  return NaN
 }
 // An exact zero is available in manual mode only. No finite tuning
 // exists there. Keep a positive gap after rounding the built dimensions.
 const max=f.H-3*q.t-q.sh-.0001, full=Math.min(max,1+(q.bevelInner||0));
 const goal=b.a/(net*fillParameters(q).gamma*(2*Math.PI*frequency/q.speed)**2);
 const diff=u=>{const d=depth(u);return portGeometry({...q,[dimension]:d,pl:d+u}).leff-goal};
 function root(l,h){
  let x=diff(l),y=diff(h);
  if(Math.abs(y)<1e-8)return h;
  if(Math.abs(x)<1e-8)return l;
  if(!(x*y<0))return NaN;
  for(let i=0;i<42;i++){
    const m=(l+h)/2,z=diff(m);
    if(x*z<=0)h=m;else{l=m;x=z}
  }
  return (l+h)/2
 }
 let u=NaN;
 if(A>b.out&&max>=1){
   u=root(full,max);
   if(full>1&&!Number.isFinite(u))for(let i=0;i<32&&!Number.isFinite(u);i++)u=root(full-(full-1)*(i+1)/32,full-(full-1)*i/32);
 }
 q[dimension]=round(depth(u));q.pl=round(q[dimension]+u);
 if(!Number.isFinite(q.pl)||!valid(dimension,q[dimension]))return NaN;
 Elbow29.sync(q);
 if(q.fins18?.length)q.fins18=q.fins18.map(a=>attachFin29(q,a));
 const solved=portGeometry(q);
 // A plate crossing an endpoint can create a discontinuity in a trial
 // geometry. Never accept a false root that missed the requested tuning.
 if(!solved.valid||Math.abs(solved.leff-goal)>Math.max(.0001,goal*1e-6))return NaN;
 return solved.dispMm3/1e6
}

// Acoustic alternatives only. The project, including its undo chain, stays untouched.
function compareHeight13(){
 const {H,D,up}=Elbow29.frame(p),limit=H-3*p.t-p.sh,step=Math.min(50,Math.round(limit/4));
 const values=[up,up-step,up+step,limit-p.sh,limit-10,limit-1,limit];
 const rows=[];
 for(const a of [...new Set(values.map(round))].sort((a,b)=>a-b)){
  const q=tidyPortFeatures({...p,pl:round(D+a)});
  if(a<1||a>limit+.00001||q.pl>5000)continue;
  const g=port(q),trial=evaluateCandidate(q),r=trial?.result;
  const current=Math.abs(a-up)<.00001;
  const base=[(current?'<b>Сейчас · '+fmt(a,1)+'</b>':fmt(a,1)),fmt(g.topGap,2)];
  if(!r||!g.fitBend){rows.push([...base,'—','—','Проверьте размеры']);continue}
  const bad=trial.issues.find(i=>i.level==='bad'&&!i.s.startsWith('Зазор у выхода Г-порта'));
  if(bad){rows.push([...base,'—','—','Есть пересечение или ошибка']);continue}
  if(r.gap13?.blocked){rows.push([...base,'Fc '+fmt(r.fc,1),'—','Перекрыт']);continue}
  const peak=(current?song13:Song13.analyze(working(q,trial.cooling),g,r))?.peak;
  const db=peak?((peak.db>0?'+':'')+fmt(peak.db,1)):'—';
  rows.push([...base,'Fb '+fmt(r.fb,1),peak?fmt(peak.f,0):'—',db]);
 }
 return '<p>Короб и фильтры остаются прежними. Меняются длина канала, свободное сечение у выхода и полезный объём. Сравнение не меняет проект.</p>'+
  '<div class="heightTable13">'+table(['Длина доски, мм','Зазор, мм','Настройка, Гц','Пик порта, Гц','Пик к опоре, дБ'],rows)+'</div>'+
  '<p>При изменении длины доски может усилиться другой резонанс. Удлинение канала само по себе не гарантирует снижения утечки. Оценку проверьте свипом у порта.</p>'
}

;/* Beginner view. Presentation and shortcuts only: the project, editor,
   scene and validation remain the application's original instances. */
function syncSimple(){syncDesk20()}
