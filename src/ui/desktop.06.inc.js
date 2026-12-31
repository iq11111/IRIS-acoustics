  $('stockForm31').onsubmit=e=>{
   e.preventDefault();const inputs=Object.fromEntries(Array.from(new FormData(e.target),([k,v])=>[k,Number(v)]));
   if(Object.entries(inputs).every(([k,v])=>valid(k,v)))select31('custom',inputs)
  }
 };
 function select31(id,params){
  close();view.darkFinish31=false;
  replace({...p,...params,panel31:id});

 }
 menuBox.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const {mat31,bg31,cam31,look31}=b.dataset;
  if(mat31){
   const [,density,elastic,eta]=stock31[mat31];select31(mat31,{density,elastic,eta,nu:.3});return
  }
  if(!bg31&&!cam31&&!look31)return;
  close();
  if(bg31)return stage31(bg31)
  if(cam31!=null){$('oview29')?.querySelector('[data-cam="'+cam31+'"]')?.click();return}
  if(look31==='panels'){skinEnabled31=!skinEnabled31;if(skinEnabled31&&!p.panel31){replace({...p,panel31:'custom'});return}computeSkin31();draw();return}
 });
 try{
  const bg=localStorage.getItem('iris.stage31'),pick=localStorage.getItem('iris.customStage31');
  if(validColor31(pick))personal31=pick.toLowerCase();
  if(bg==='auto'||validColor31(bg))view.bgChoice=bg.toLowerCase()
 }catch{}

 menu.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const i=+b.dataset.menu,was=menuId;close();if(i===3){actions.tools();return}if(i===was)return;if(i===4)return popupView31();
  menuId=i;b.setAttribute('aria-expanded','true');
  menuBox.innerHTML=menus()[i].map(([key,label,yes])=>'<button type="button" data-do="'+key+'">'+label+'<small>'+(yes?'✓':'')+'</small></button>').join('');
  const r=b.getBoundingClientRect();menuBox.hidden=false;
  menuBox.style.cssText='top:'+(r.bottom+5)+'px;left:'+Math.max(6,Math.min(innerWidth-menuBox.offsetWidth-8,r.left))+'px'
 };
 document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!menuBox.contains(e.target)&&!matButton31.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){close();qaTip.hidden=true}});
 window.addEventListener('scroll',()=>{if(menuId===31||menuId!==null&&menu.getBoundingClientRect().bottom<=0)close();qaTip.hidden=true},{passive:true});
 window.addEventListener('resize',()=>{close();qaTip.hidden=true});
 function onAction(e){const btn=e.target.closest('[data-do]');if(!btn)return;close();actions[btn.dataset.do]?.()}
 for(const root of [menuBox,local,panel])root.addEventListener('click',onAction);
 dock.onclick=e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)};
 function tooltip(el){
  if(!el)return;
  qaTip.textContent=el.dataset.why;qaTip.hidden=false;
  const r=el.getBoundingClientRect(),w=qaTip.offsetWidth,h=qaTip.offsetHeight;
  qaTip.style.cssText='top:'+(r.bottom+h+14>innerHeight?Math.max(6,r.top-h-7):r.bottom+7)+'px;left:'+Math.max(8,Math.min(innerWidth-w-9,r.right-w))+'px'
 }
 for(const evt of ['pointerover','focusin','click'])document.addEventListener(evt,e=>{const el=e.target.closest('[data-why]');if(el&&!el.closest('dialog')&&!document.querySelector('dialog[open]'))tooltip(el);else qaTip.hidden=true});
 for(const evt of ['pointerout','focusout'])document.addEventListener(evt,e=>{if(e.target.closest('[data-why]'))qaTip.hidden=true});
 function go(k,item,scroll=true){
  if(locked)return;locked=true;
  area=k==='box'&&['signal','analysis'].includes(item)?item:k;sub=item||(k==='box'?'size':k==='speaker'?'speaker':k);
  try{
   if(sheet!=='model')$('modelTab').click();
   if(area!=='risk'&&riskOn17&&!view.resize)$('riskToggle17').click();
   if(area==='speaker'){if(sub==='measure')changeTab('measure');else openDriver9('ts')}
   if(['box','analysis','signal'].includes(area)){
    if(sub==='signal')changeTab('signal');
    else{if(tab!=='box')changeTab('box');if(sub!=='analysis')switchPanel10(sub)}
   }
   if(area==='finish'||area==='space'||area==='risk'){if(tab!=='box')changeTab('box')}
   cache='';syncDesk20();
   if(scroll&&innerWidth<=820)rail.scrollIntoView({block:'start',behavior:'smooth'});
   rail.scrollTop=0
  }finally{locked=false}
 }
 function summary(){
  const r=result,g=geometry,l=v=>Number.isFinite(v)?n18(v,2)+' л':'—',hz=v=>Number.isFinite(v)?n18(v,1)+' Гц':'—';
  const lines=[['Корпус',p.w+' × '+p.h+' × '+p.d+' мм'],['Внутри',l(r?.gross??g?.gross)],[hasTwin21(p)?'Динамики × '+Drivers29.count(p):isPair(p)&&p.isoLayout22==='back'?'Вырез фасада, прибавка':'Динамик',isPair(p)&&p.isoLayout22==='back'?'+'+l(-driverLitres21(p)):l(driverLitres21(p))],['Распорки и рёбра',l(p.brace+(p.fold?0:ribLitres(p)))]];
  const edges=shape29.wedgeEdges(p);
  if(edges){
   lines[0][1]=[p.w,p.h,p.d].map(x=>n18(x,2)).join(' × ')+' мм';
   lines.splice(1,0,[window.irisLanguage?.english?'Top / bottom':'Верх / низ',
     [edges.top,edges.bottom].map(e=>n18(e.length,2)).join(' / ')+' мм'])
  }
  if(p.bp22)lines.push(['Перегородка',l(r?.bp22?.panel)],[BPPort41.active(p)?'Порт':'Трубы',l(r?.portLitres)],['Передняя поправка',l(p.bp22.extra)],['Задняя камера',l(r?.bp22?.rear.V)],['Передняя камера',l(r?.bp22?.front.V)]);
  if(p.activePR25)lines.push(['ПИ × '+p.pr25.n,l(p.pr25.n*p.pr25.disp)],['Груз на каждый',fmt(p.pr25.add)+' г'],...p.pr25.spots.map((s,i)=>['ПИ '+(i+1)+' · '+PR25.names[s.face],'U '+fmt(s.u)+' / V '+fmt(s.v)+' мм']));
  if(p.fold)lines.push(['Перегородки',l(g?.wood)]);
  if(p.vent){
   if(multi20(p))for(const t of tubes20(p).sort((a,b)=>a.tubeId28-b.tubeId28)){
     const v=r?.rows?.[0]?.waves28?.find(a=>a.id===t.tubeId28);
     lines.push(['№'+t.tubeId28+' · '+Dock26.names[t.portWall26],v?fmt(v.r,3)+' м до слушателя':'—'])
   }else if(Dock26.active(p))lines.push(['Выход порта',Dock26.names[p.portWall26]],['Длина пути до слушателя',fmt(r?.rPort,3)+' м']);
   const b=portGeometry(p);
   lines.push([multi20(p)?'Порты целиком':'Порт целиком',l(r?.portLitres)],['↳ Воздух в канале',l(b.airMm3/1e6)],[p.slot?'↳ Доски порта':'↳ Стенки труб',l(b.boardsMm3/1e6)]);
   if(b.ribsMm3>0)lines.push(['↳ Перегородки порта',l(b.ribsMm3/1e6)]);
  }
  if(r?.foamCalc20)lines.push(['Каркас поролона',l(r.foamCalc20.solid)]);
  if(p.horn)lines.push(['Канал рупора',l(r?.hornLitres)]);
  lines.push([p.horn?'Задняя камера':'Полезный объём',l(r?.net??g?.net)]);
  if(p.bp22)lines.push(['Fb спереди',hz(r?.fb)],...(p.bp22.order===6?[['Fb сзади',hz(r?.bp22?.rear.fb)]]:[]),['Верх −3 дБ',hz(r?.bp22?.fHi)]);else if(p.vent||p.activePR25)lines.push(['Настройка Fb',hz(r?.fb)]);
  else if(p.fold)lines.push(['Четверть волны',hz(r?.quarter)]);
  else if(!p.horn)lines.push(['Резонанс Fc',hz(r?.fc)]);
  if(!p.fold&&!p.horn)lines.push([p.bp22?'Низ −3 дБ':'Срез F3',hz(r?.f3)]);
  const n=issues?.length||0;
  return label('Информация')+'<dl id="numbers20">'+lines.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+
    note((r?'Расчётная модель. Сверьте габариты, зазоры и настройку перед распилом.':'Нет расчёта. Проверьте проект.')+(p.vent?' Объём порта учитывает место канала внутри корпуса.':''))+
    
    label('Сравнение')+line('cross23','chart','Сравнить расчёты','Сопоставить АЧХ и параметры с BassBox, WinISD и JBL SpeakerShop.')+
    (p.nosov26?label('Другие оформления')+line('nosov26','box','Ортогональная АС Носова','Перейти к сохранённому оформлению ORTHO. Чертёж ниже относится к текущему коробу.'):'')+label('Документы')+line('draw','size','Чертёж','Проекции, объёмный вид, карта распила, список деталей и печать.')+line('svg','download','Скачать чертёж','PDF, PNG, JPEG или SVG.')+line('save','file','Сохранить проект')
 }
 function detail(){
  if(p.bp22)return label('Анализаторы')+line('report','info','Обе камеры')+line('power','signal','Ход и мощность')+line('aircurve','chart','Скорость по частоте')+line('bpTheory','analysis','Модель и ограничения')+line('risk','risk','Риски');
  return label('Анализаторы')+line('walls','wall','Стенки и резонансы','Оцените совместные колебания стенок и влияние клеевых швов.')+
   line('modes','chart','Моды корпуса','Оцените частоты внутренних стоячих волн.')+line('power','signal','Ход и мощность','Проверьте ограничения по сигналу и ходу диффузора.')+
   line('phase','chart','Сложение фаз','Сравните вклады динамика и выхода канала в точке прослушивания.')+
   line('risk','risk','Риски и движение воздуха','Скорость, вихри и замечания по проекту.')+
   line('space','space','Влияние среды')+label('Ещё')+line('lt','signal','Корректор Линквица')+line('lab','settings','Все эксперименты')
 }
 function paintRisk21(){
  let ducts=p.vent&&!multi20(p),block=label('Замечания · '+issues.length);
  block+=issues.map((o,i)=>'<div class="notice21 '+(o.level==='bad'?'err21':'')+'">'+esc(o.s)+'<button data-issue21="'+i+'" type="button">'+(o.twin21?'Настроить динамики':o.song13?'Посмотреть варианты':'Исправить')+' →</button></div>').join('')||note(result?'При текущем сигнале замечаний по проверенным параметрам нет.':'Для проверки завершите расчёт.');
  block+=line('report','info','Подробный отчёт')+line('power','signal','Ход и мощность');
  if(p.bp22||p.vent||p.horn||p.fold){
   block+=label('Воздух')+line('aircurve','chart','Скорость по частоте','Нажмите на график и сравните скорость с порогом. Порог указывает на риск шума.');
   if(result?.rows?.length){
    const pt=(p.bp22?result.rows.filter(x=>x.f<=result.limitHz):result.rows).reduce((a,b)=>a.air>b.air?a:b);
    if(Number.isFinite(pt.air))block+=note('Пик скорости '+n18(pt.air,1)+' м/с при '+n18(pt.f,1)+' Гц. Проверочный сигнал '+n18(p.volts,2)+' В RMS.')
   }
  }
  block+=p.bp22?note('Бандпасс. Скорость по выходам раздельно, без прогноза вихрей.'):multi20(p)?line('ports','port','Проверить все трубы')+note('Для нескольких труб доступна оценка скорости и зазоров. Срыв и вихри рассчитаны только для одного канала.'):line('air','waves','Поток воздуха');
  if(ducts)block+=line('riskShow','risk',riskOn17&&!view.resize?'Скрыть срыв на модели':'Срыв на модели','Покажите на 3D-модели оценку риска отрыва потока у кромок.')+line('vortex','waves','Вихри и шум','Сравните кромки, скорость и риск шума порта.')+line('flow','waves','Течение в 3D')+note('Расчётная оценка. Фактический свист проверяйте измерением при рабочем уровне.');
  if(panel.dataset.key21!==block||!panel.hasChildNodes()){
   panel.dataset.key21=block;panel.innerHTML=block;
   for(const b of panel.querySelectorAll('[data-issue21]'))b.onclick=()=>{const v=issues[+b.dataset.issue21];if(v?.twin21)Bank29.focus();else applyCorrection(v)}
  }
 }

 function rooms(){
  let block=line('music','play','Прослушивание','Загрузите трек и сравните бас. Действуют фильтры из раздела «Сигнал».');
  if(!p.bp22)block+=line('space','space',Edition10.environmentTitle(),'Сравните звучание колонки в разных условиях.');
  /*@iris:room*/block+=label('Помещение')+line('room','box','Колонки и моды')+line('furniture','parts','Мебель и карта баса')+
   line('contour','size','Контур и потолок')+line('floor','wall','Пол и опоры')+
   note('Координаты АС задают центр фасада. У каждого порта своя позиция и фаза. Расчёт приближённый, без дифракции корпуса. Ровная АЧХ заменяет короб одним источником.');;/*@iris:end*/
  /*@iris:car*/if(!p.bp22)block+=label('Автомобиль')+line('door','car','Дверь автомобиля · установка')+
    line('car','car','ЧВ для авто и MCP')+note('В симуляторе салона можно загрузить свою передаточную функцию. Пресет даёт приблизительный результат.');/*@iris:end*/
  return block
 }
 function syncSections(){
  body.classList.toggle('bp22',!!p.bp22);
  if(p.ortho27&&oDesk27?.mounted29){refreshOrtho29(oDesk27);return}
  const walls=sheet==='walls';
  const context=walls?'bracing':area;
  if(!locked&&area==='box'&&tab==='box'&&sub!=='analysis'&&!walls&&!(sub==='fill'&&!$('pane10_fill')))sub=boxTab10;
  body.dataset.area=context;
  body.dataset.tool=walls?'bracing':sub;
  body.dataset.view=sheet;
  for(const b of dock.children)b.setAttribute('aria-pressed',String(b.dataset.go===(walls?'box':area)));
  const text=Isobaric29.active(p)?(p.vent?'Изобарик · ФИ':'Изобарик · ЗЯ'):p.activePR25?'Пассивный излучатель':p.bp22?bp22Name(p):p.fold==='bh'?'Складной рупор':p.fold?'Четверть волны':p.horn?'Рупор':p.vent?'Фазоинвертор':'Закрытый ящик';
  stageInfo.textContent=({walls:shape29.active(p)?'Жёсткость по граням':'Жёсткость корпуса',drawing:'Чертёж · А4',parts:'Карта распила'})[sheet]||(shape29.active(p)?text+' · '+shape29.calc(p)?.name:text);
  const key=[context,sub,text,p.shape29?.kind,p.slot,p.ports20?.length,tab,p.name,p.isobaric,Drivers29.count(p)].join('|');
  if(key!==cache){
   cache=key;
   const [labelText,tip]=walls?['Жёсткость','Выберите стенку и установите ребро, чтобы сравнить прогиб.']:sections[area];
   const toolTips={size:'Выберите оформление. Габариты и толщина стенок задают внутренний объём.',fill:'Рёбра вытесняют часть воздуха. Оклейка и наполнитель влияют на потери.',port:'Размеры порта и свободный объём определяют настройку. Для нескольких труб задайте каждую отдельно.',line:'Длина канала и проходные сечения определяют его резонансы.',signal:'Выберите напряжение и фильтры. Они влияют и на прослушивание.',analysis:'Изучите ход динамика, вибрации стенок и поток воздуха.',measure:'Сопоставьте измерения и расчёт, чтобы уточнить параметры динамика.'};
   title.innerHTML='<h2>'+labelText+'</h2>'+((area==='box'||area==='speaker')&&!walls?'':help(walls?(shape29.active(p)?Surface29.hint():tip):toolTips[sub]||tip))+'<span></span>';
