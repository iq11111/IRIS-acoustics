  if(!btn||!(buttons.includes(btn.id)||btn.closest('#dock20')))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(btn.closest('#dock20')){d.area=btn.dataset.go;if(innerWidth<=820)side.scrollIntoView({block:'start'});side.parentNode.scrollTop=0}

  else if(btn.id==='wallsTab')d.area='walls';
  else if(btn.id==='modelTab')d.area='box';
  else d.scene.tool(btn.id);
  refreshOrtho29(d)
 }
 document.addEventListener('click',capture,true);
 d.unmount29=()=>{
  document.removeEventListener('click',capture,true);side.remove();d.chart.remove();
  for(let [b,h,pr,dis,c,html,title] of d.prev){b.hidden=h;b.disabled=dis;b.className=c;if(pr==null)b.removeAttribute('aria-pressed');else b.setAttribute('aria-pressed',pr);if(b.id==='xray')b.innerHTML=html;b.title=title}
  document.body.removeAttribute('data-ortho-section')
 };
 extra.onclick=e=>{
  const key=e.target.closest('button')?.dataset.enclosure27;
  if(key&&key!=='nosov26'){
   // The transition goes through the normal editor. Keep the intermediate
   // enclosure out of the undo stack and preserve the camera across auto-focus.
   const pose=d.scene.getCamera(),before=JSON.stringify(p);
   historyBusy22=true;
   try{$('leave27').click();$(key)?.click()}
   finally{
    historyBusy22=false;push22(hist,before);future22.length=0;syncHistory22();
    if(!p.bp22)activeScene().setCamera(pose)
   }
   return
  }
  const id=e.target.closest('button')?.dataset.o;if(!id)return;
  if((id==='finish'&&$('finish27').disabled)||(id==='csv'&&$('o27_csv').disabled)){
   d.area='box';refreshOrtho29(d);
   return notify(d.x?.issues?.[0]||(!p.cut?'Введите диаметр выреза динамика.':'Проверьте параметры для расчёта.'))
  }
  if(id==='shape')FrameEditor29.open();else if(id==='meter')openMeter(p);else if(id==='catalog')$('choose').click();else if(id==='music')openMusic19();else if(id==='leave')$('leave27').click();
  else if(id==='finish')$('finish27').click();/*@iris:room*/else if(id==='room')openRoom9();/*@iris:end*/
  else if(id==='compare')$('o27_pin').click();else if(id==='csv')$('o27_csv').click();
  else if(id==='home'){d.area='box';refreshOrtho29(d)}
 };
 refreshOrtho29(d)
}
function refreshOrtho29(d){
 if(!d.mounted29)return;
 const x=d.x,a=p.nosov26,body=document.body;
 body.classList.remove('bp22');body.dataset.view='model';body.dataset.orthoSection=d.area;
 const actions=d.scene.tool(null);
 for(let [id,val] of Object.entries(actions))$(id).setAttribute('aria-pressed',val);
 $('projectType20').textContent='Ортогональная АС Носова';
 for(let b of $('dock20').children)b.setAttribute('aria-pressed',b.dataset.go===(d.area==='walls'?'box':d.area));
 $('wallsTab').classList.toggle('active',d.area==='walls');$('modelTab').classList.toggle('active',d.area!=='walls');
 const btn=(k,t)=>'<button class="outline full" data-o="'+k+'">'+t+'</button>';
 const panels={
 box:enclosureNav29(true), signal:'',speaker:'<h3>Динамик</h3><p>'+esc(p.name)+' · '+(p.contour29?Frame29.sizes(p.contour29.frame,fmt):'Ø '+fmt(p.diam))+' мм</p>'+btn('shape','Форма динамика')+btn('catalog','Каталог')+btn('meter','Ввести все параметры'),
 space:'<h3>Среда</h3>'+btn('music','Прослушивание')/*@iris:room*/+btn('room','Карта комнаты')+'<p>В комнате каждая АС заменена точечным источником с откликом ORTHO на оси в свободном поле. Расчёт ограничен рабочей полосой модели. Направленность не учитывается.</p>'/*@iris:end*/,
 risk:'<h3>Риски и зазоры</h3>'+btn('home','К геометрии'),
 analysis:'<h3>Анализ</h3>'+btn('compare','Запомнить или снять АЧХ')+btn('csv','Скачать кривую CSV'),
 finish:'<h3>Финиш</h3>'+btn('finish','Чертёж и распил')+btn('csv','Скачать кривую CSV')
 };
 if(x&&d.area==='walls'){
  const E=p.elastic*1e9,rho=p.density,nu=p.nu,t=a.t*.001,D=E*t**3/(12*(1-nu**2));
  const rows=[['Боковины',x.H-2*a.t,x.g],['Крышка и дно',x.w,x.g],['Задняя стенка',x.H-2*a.t,x.w-2*a.t],['Экран',a.f-a.t,x.w-2*a.t],['Перегородка',a.c,x.w-2*a.t]];
  panels.walls='<h3>Жёсткость и рёбра</h3><p>Оценка первой изгибной моды сплошных прямоугольных панелей на шарнирных опорах.</p>'+rows.map(([t1,u,v])=>'<p class="oplate29">'+t1+'<b>'+(Math.min(u,v)>0?fmt(Math.PI/2*Math.sqrt(D/(rho*t))*(1e6/u**2+1e6/v**2),0)+' Гц':'—')+'</b></p>').join('')+'<p>'+stockName31(p)+' · E '+fmt(p.elastic,2)+' ГПа, ρ '+fmt(p.density,0)+' кг/м³, ν '+fmt(p.nu,2)+'.  Жёсткость пластины '+fmt(D,1)+' Н·м. Вырез, рёбра, крепления и масса головки не учтены. Для сравнения меняйте толщину стенок.</p>'+btn('home','Вернуться к 3D')
 }
 d.extra.innerHTML=panels[d.area]||'';
}

function orthoCreate27(){
 const el=document.createElement('section');el.id='ortho27';el.setAttribute('aria-label','Ортогональная акустическая система Носова');
 const d=oDesk27={root:el,frame:0,freeze:null,ref:null,mode:'relative',freq:p.analysis29?.ortho??60,floor:null,curve:null,rows:[],dragging:false};
 const field=(k,name,min,max,unit='мм',sig=false)=>'<label>'+name+'<span><input id="o27_'+k+'" type="number" step="any" min="'+min+'" max="'+max+'" required data-'+(sig?'signal':'size')+'="'+k+'"><i>'+unit+'</i></span></label>';
 const size=(k,name,unit)=>field(k,name,...noFields26()[k].slice(1),unit);
 const sig=(k,name)=>field(k,name,fields[k][2],fields[k][3],fields[k][1],true);
 el.innerHTML=`
 <div class="ob27">
  <button id="leave27" class="outline" title="Вернуться к выбору оформления. Размеры ORTHO сохранятся.">‹ &nbsp; Оформления</button>
  <h2>Ортогональная АС Носова</h2><span class="ot27">ORTHO</span>
  <span class="sp27"></span><button class="outline" id="load27">Открыть</button><button class="outline" id="store27">Сохранить проект</button><button id="finish27" class="primary">Чертёж и распил</button>
 </div>
 <div id="orthoAudio27" class="card"></div><div class="og27">
 <div class="ow27">
 <div class="card om27">
  <div class="ob27"><b>3D-модель</b><span id="o27_driver"></span><span class="sp27"></span><button class="outline" id="o27_cut" aria-pressed="true">Разрез</button><button class="outline" id="o27_reset" title="Сбросить ракурс и масштаб">Сбросить вид</button></div>
  <div class="ov27"><canvas id="orthoScene27" aria-label="Тяните за крышку, кромки, динамик или метки. Вращайте за фон."></canvas>
   <div id="o27_conflict" hidden><span>Динамик не установлен</span><button type="button" class="outline" id="o27_fix">Подогнать корпус</button></div>
  </div>
  <div class="od27" id="o27_stats"></div>
 </div>
 <div class="card och27">
  <div class="ob27"><nav id="o27_modes"><button class="active" data-m="relative">АЧХ</button><button data-m="db">SPL</button><button data-m="mm">Ход</button><button data-m="z">Импеданс</button><button data-m="phase">Фаза суммы</button><button data-m="gd" title="Групповая задержка">Задержка</button><button data-m="power">Мощность</button></nav>
  <button class="outline" id="o27_assembly" aria-expanded="false">Сборка и АЧХ</button><button class="outline" id="o27_pin" aria-pressed="false">Сравнить</button></div>
  <div id="o27_limits" hidden></div>
  <div class="ob27"><b id="o27_read"></b>
   <span id="o27_zoom"><button class="outline" id="o27_auto">Авто</button><button class="outline" id="o27_20">−20 дБ</button>
    <input type="range" min="-60" max="-5" value="-20" step="1" id="o27_db" aria-label="Нижняя граница АЧХ, дБ"></span>
   <select id="o27_band" aria-label="Частотный диапазон"><option value="0">Вся полоса</option></select>
   <button class="outline" id="o27_csv">CSV</button></div>
  <div id="o27_plot"></div>
  <input type="range" min="10" max="200" value="60" step="0.1" id="o27_freq" aria-label="Частота анализа">
  <p id="o27_range"></p>
 </div>
 </div>
 <div class="card os27">
  <div class="ob27"><h3>Корпус</h3><span class="sp27"></span><button type="button" id="o27_fit" class="outline" title="Сохранить толщину стенок и подогнать корпус под головку">Под динамик</button><button id="o27_default" class="outline" title="Восстановить пропорции автора">По Носову</button></div>
  <div class="on27">${size('w','Ширина')+field('height','Высота',95,3000)+size('g','Глубина')+size('t','Стенка')}</div>
  <div id="o27_placement">
   <label><input id="o27_link" type="checkbox" checked> Подгонять панель и экран по высоте</label>
   <p id="o27_fitInfo" aria-live="polite"></p>
  </div>
  <div class="ob27"><h3>Перегородка</h3><span class="sp27"></span><button id="o27_best" class="outline" title="Максимизировать наименьшее проходное сечение">Подобрать угол</button></div>
  <div class="on27">${size('angle','От вертикали','°')+size('c','Длина панели')+size('h','Центр по панели от низа')+size('f','Экран от верха')}</div>
  <input id="o27_ang" type="range" min="5" max="30" step=".1" aria-label="Наклон перегородки от вертикали">
  <p id="o27_gap"></p>
  <div id="o27_alert" role="status"></div>
  <h3>Сигнал</h3>
  <div class="on27">${sig('hp','Срез по низким')+sig('lp','Срез по высоким')+sig('volts','Напряжение')+sig('rs','Сопротивление')}</div>
  <h3>Фильтры Баттерворта</h3>
  <div class="on27">${slopeFieldsR11('o27_')}</div>
  <p>Нулевой срез отключает фильтр. Прослушивание передаёт изменение баса в расчётной полосе.</p>
  <details><summary>Динамик и монтаж</summary>
  <p id="o27_desc"></p><p>Одна головка с лицевой стороны наклонной панели. Выберите головку в разделе «Динамик».</p>
  </details>
  <details><summary>Модель и границы расчёта</summary>${helpOrtho27}</details>
 </div></div>
 `;
 document.body.classList.add('orthoOn27');document.querySelector('#top .scene').append(el);
 $('leave27').onclick=()=>{const pose=d.scene.getCamera();remember();p={...p,ortho27:false};sheet='model';tab='box';editor();render();window.loadedProject20?.();activeScene().setCamera(pose);window.scrollTo(0,0)};
 $('load27').onclick=()=>$('open').click();$('store27').onclick=()=>$('save').click();
 $('finish27').onclick=()=>{if(d.bad||!d.x)return;try{cut27(p,p.nosov26,d.x)}catch(e){notify(e.message)}};
 const set=(change,phase,signal=false)=>{
  if(!oDesk27)return;
  if(phase==='start'){
   d.dragging=false;d.last=null;d.limited=false;
   d.gesture={p,undo:hist.slice(),redo:future22.slice()};
   return
  }
  if(phase==='end'||phase==='cancel'){
   if(phase==='cancel'&&d.gesture&&d.dragging){
    cancelAnimationFrame(d.frame);
    p=d.gesture.p;hist=d.gesture.undo;future22=d.gesture.redo;lastProject22=JSON.stringify(p);
    syncHistory22();backup21.later();orthoRun27()
   }else if(d.limited)notify('Достигнут предел посадки. Проверьте зазоры динамика.');
   d.gesture=null;d.limited=false;d.dragging=false;d.last=null;return
  }
  if(phase==='input'&&d.last!==document.activeElement)d.beforeInput=p.nosov26;
  const from=phase==='input'?d.beforeInput:phase==='move'&&d.gesture?d.gesture.p.nosov26:p.nosov26;
  const patch={};
  if(!signal){for(const [k,v] of Object.entries(change)){
    const field=$('o27_'+k);if(!field||!Number.isFinite(v))return;
    const n=clamp(v,+field.min,+field.max);patch[k]=phase==='move'?Math.round(n*10)/10:round(n)
  }}
  const a=signal?null:NosovFit29.edit(p,from,patch,$('o27_link').checked,phase==='move'&&!!d.gesture);
  if(phase==='move'&&d.gesture){
   d.limited=Object.keys(patch).some(k=>a[k]!==patch[k]);
   if(Object.keys(a).every(k=>a[k]===p.nosov26[k]))return
  }
  const q=signal?{...p,...change}:{...p,nosov26:a};
  if(!(phase==='move'&&d.dragging||phase==='input'&&d.last===document.activeElement)){
   remember();d.last=phase==='input'?document.activeElement:null;d.dragging=phase==='move'
  }
  p=q;mark22=true;syncHistory22();backup21.later();cancelAnimationFrame(d.frame);
  if(phase==='move'||phase==='input')d.frame=requestAnimationFrame(()=>{if(oDesk27===d)orthoRun27(true)});
  else orthoRun27()
 };
 for(const k of ['hpOrder','lpOrder']){
  const select=$('o27_'+k);
  select.onchange=()=>set({[k]:TransducerSI.filterOrder(+select.value)},'order',true)
 }
 const inputs=Array.from(el.querySelectorAll('input[type=number]'));d.inputs=inputs;
 for(const f of inputs){
  f.oninput=()=>{
   if(!f.checkValidity()){d.bad=true;cancelAnimationFrame(d.frame);orthoFault27(d,'Проверьте поле «'+f.parentElement.parentElement.firstChild.textContent+'». Введите число от '+f.min+' до '+f.max+'.');return}
   set({[f.dataset.size||f.dataset.signal]:f.valueAsNumber},'input',!!f.dataset.signal)
  };
  f.onblur=()=>{d.last=null;if(!f.checkValidity()){f.value=f.dataset.size?p.nosov26[f.dataset.size]:p[f.dataset.signal];orthoRun27();notify('Возвращено последнее допустимое значение.')}}
 }
 $('o27_ang').oninput=e=>set({angle:e.target.valueAsNumber},'move');
 $('o27_ang').onchange=()=>set({},'end');
 $('o27_best').onclick=()=>{
  const a=p.nosov26;let best=null,max=-Infinity;
  for(let i=80;i<=300;i++){const x=noGeo26(p,{...a,angle:i/10});if(x.issues.some(v=>!v.startsWith('Малое сечение')))continue;if(x.m>max){best=i/10;max=x.m}}
  if(!best)return notify('Нет допустимого наклона. Проверьте ширину корпуса, глубину и экран.');
  set({angle:best},'button')
 };
 const applyBox=(a,reason)=>{
  if(!a)return notify('Нет подходящей посадки. Проверьте фланец, вырез и глубину.');
  if(JSON.stringify(a)===JSON.stringify(p.nosov26))return notify('Подгонка не требуется.');
  cancelAnimationFrame(d.frame);remember();p={...p,nosov26:a};render();notify(reason)
 };
 $('o27_default').onclick=()=>{
  const a=noDefault26(p,clamp(Math.floor(p.diam*.05),5,16));
  a.height=clamp(round(a.ratio*p.diam),95,3000);
  if(p.nosov26.stock27)a.stock27=p.nosov26.stock27;
  applyBox(a,'Восстановлены пропорции Носова. Проверьте зазоры.')
 };
 $('o27_fix').onclick=$('o27_fit').onclick=()=>{
  const a=NosovFit29.fit(p,p.nosov26);
  applyBox(a,NosovFit29.notice(p.nosov26,a))
 };
 $('o27_modes').onclick=e=>{if(!e.target.dataset.m)return;d.mode=e.target.dataset.m;for(const b of e.currentTarget.children)b.classList.toggle('active',b===e.target);orthoPlot27(d)};
 $('o27_freq').title='Частота анализа вручную. У панели нет единственной частоты настройки.';
 $('o27_freq').oninput=e=>{d.freq=e.target.valueAsNumber;Analysis29.change({ortho:d.freq},false);orthoPlot27(d)};
 $('o27_freq').onchange=Analysis29.finish;
 $('o27_pin').onclick=()=>{d.ref=d.ref?null:d.curve;$('o27_pin').textContent=d.ref?'Убрать сравнение':'Сравнить';$('o27_pin').setAttribute('aria-pressed',!!d.ref);orthoPlot27(d)};
 $('o27_assembly').onclick=()=>{const limits=$('o27_limits');limits.hidden=!limits.hidden;$('o27_assembly').setAttribute('aria-expanded',!limits.hidden)};
 $('o27_auto').onclick=()=>{d.floor=null;orthoPlot27(d)};
 $('o27_20').onclick=()=>{d.floor=-20;orthoPlot27(d)};
 $('o27_db').oninput=e=>{d.floor=e.target.valueAsNumber;orthoPlot27(d)};
 $('o27_band').onchange=()=>orthoPlot27(d);
 $('o27_plot').onclick=e=>{
  const svg=e.currentTarget.querySelector('svg');if(!svg||!d.curve)return;
  const r=svg.getBoundingClientRect(),u=clamp(((e.clientX-r.left)*760/r.width-78)/641,0,1);
  d.freq=10+u*(+$('o27_freq').max-10);Analysis29.change({ortho:d.freq});orthoPlot27(d)
 };
 $('o27_csv').onclick=()=>{if(d.rows.length)download('IRIS-29-ORTHO.csv','\ufeff'+(window.irisLanguage?.english?'Hz;SPL at 1 m dB;Peak excursion mm;Phase deg;Response dB;Impedance ohm;Power in Re W':'Гц;SPL 1 м дБ;Ход пик мм;Фаза град;АЧХ дБ;Импеданс Ом;Мощность на Re Вт')+'\r\n'+d.rows.map(r=>[r.f,r.db,r.mm,r.phase,r.relative,r.z,r.power].map(a=>a.toFixed(5).replace('.',',')).join(';')).join('\r\n'),'text/csv;charset=utf-8')};
 d.scene=mountScene27($('orthoScene27'),set);
 $('o27_cut').onclick=()=>$('o27_cut').setAttribute('aria-pressed',String(d.scene.cut()));
 $('o27_reset').onclick=()=>d.scene.reset();mountOrtho29(d);
 return d
}
// dφ/df is calculated locally so wrapped angles and filter phase are retained.
function delayOrtho29(curve,f){
 const h=Math.min(.01,f*1e-4),a=Math.max(10,f-h),b=Math.min(curve.limit,f+h);
 if(!(b>a))return NaN;
 const d=curve.sample(b).phase-curve.sample(a).phase;
 return -(d-360*Math.round(d/360))*1000/(360*(b-a))
}
function orthoPlot27(d){
 if(!d.curve)return;
 const m=d.mode,unit={db:'дБ SPL',relative:'дБ',phase:'°',gd:'мс',mm:'мм',z:'Ом',power:'Вт'}[m],ref=d.ref;
 const end=Math.min(d.curve.limit,+$('o27_band').value||d.curve.limit);
 const range=d.freq=clamp(p.analysis29?.ortho??60,10,end);
 $('o27_freq').max=end;$('o27_freq').value=range;
 const decorate=(c,r)=>m==='gd'?{...r,gd:delayOrtho29(c,r.f)}:r;
 const point=(c,f)=>decorate(c,c.sample(f));
 const now=point(d.curve,range),delta=ref&&range<=ref.limit?now[m]-point(ref,range)[m]:null;
 const diff=delta!==null&&m==='phase'?delta-360*Math.round(delta/360):delta;
 $('o27_read').textContent=fmt(range)+' Гц · '+fmt(now[m],2)+' '+unit+(diff!=null?'   Δ '+(diff>0?'+':'')+fmt(diff,2)+' '+unit:'');
 $('o27_zoom').hidden=m!=='relative';$('o27_auto').setAttribute('aria-pressed',d.floor==null);
 $('o27_db').value=d.floor??-20;
 const rows=d.rows.filter(r=>r.f<end).map(r=>decorate(d.curve,r));rows.push(point(d.curve,end));
 const prev=ref?rows.filter(r=>r.f<=ref.limit).map(r=>point(ref,r.f)):[];
 const vv=rows.concat(prev).map(r=>r[m]),mn=Math.min(...vv),mx=Math.max(...vv);
 const lo=m==='gd'?Math.min(0,Math.floor(mn*2)/2):m==='phase'?-180:m==='relative'?(d.floor??Math.min(-5,Math.floor(mn/5)*5)):m==='db'?Math.floor(mn/5)*5:0;
 const hi=m==='phase'?180:m==='relative'?Math.max(1,Math.ceil(mx)):m==='db'?Math.max(lo+10,Math.ceil(mx/5)*5):Math.max(.5,Math.ceil(mx*2)/2);
 const X=f=>78+(f-10)*641/(end-10),Y=y=>12+135*(hi-y)/(hi-lo);
 const path=(rows,color)=>'<path d="'+rows.map((r,j)=>(!j||m==='phase'&&Math.abs(rows[j-1][m]-r[m])>180?'M':'L')+X(r.f).toFixed(2)+' '+Y(r[m]).toFixed(2)).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2.25"/>';
 let svg='<svg viewBox="0 0 760 178" style="position:static;width:100%;height:auto;display:block;font:12px Segoe UI,sans-serif" fill="currentColor" role="img" aria-label="График ORTHO">';
 for(let i=0;i<5;i++){
  const y=lo+i*(hi-lo)/4,hz=10+i*(end-10)/4;
  svg+='<path d="M78 '+Y(y)+'H719 M'+X(hz)+' 12V147" opacity=".14" stroke="currentColor"/><text x="68" y="'+(Y(y)+4)+'" text-anchor="end">'+fmt(y,(hi-lo)<4?2:1)+'</text><text x="'+X(hz)+'" y="168" text-anchor="middle">'+fmt(hz,0)+'</text>'
 }
 $('o27_plot').innerHTML=svg+'<defs><clipPath id="o27_clip"><rect x="76" y="11" width="645" height="137"/></clipPath></defs><g clip-path="url(#o27_clip)">'+path(prev,'#528ce1')+path(rows,'#ef8639')+'<path d="M'+X(range)+' 12V147" stroke="currentColor" opacity=".56" stroke-dasharray="4 3"/><circle cx="'+X(range)+'" cy="'+Y(now[m])+'" r="4.3" fill="#ef8639"/></g></svg>';
 $('o27_range').textContent='Расчёт · '+unit+' / Гц · до '+fmt(end,1)+' Гц · '+(m==='relative'?'относительно массовой асимптоты в 2π. ':m==='gd'?'групповая задержка по фазе с фильтрами. ':m==='power'?'нагрев Re. ':'на оси, 1 м · свободное поле. ')+(ref?'Синяя линия — сохранённый отклик. ':'')+'Малый сигнал, без измерения.'
}
function orthoFault27(d,msg,geom=true){
 d.curve=null;d.rows=[];$('o27_limits').textContent='Сначала исправьте геометрию и проверьте параметры динамика.';
 $('o27_alert').textContent=msg;$('o27_read').textContent='';$('o27_range').textContent='';
 $('o27_plot').textContent='Проверьте параметры для расчёта.';
 $('o27_csv').disabled=$('o27_freq').disabled=$('o27_pin').disabled=true;
 if(geom)$('finish27').disabled=true;
 if(d.audio)hearRefresh27(p,p.nosov26,null)
}
function orthoRun27(local=false){displayMaterial31();
 const init=!oDesk27,d=oDesk27||orthoCreate27();
 if(!local)d.last=null;
 const a=p.nosov26,x=d.x=noGeo26(p,a);
 $('projectName').textContent=p.project;
 $('o27_driver').textContent=p.name+' · '+(p.contour29?Frame29.sizes(p.contour29.frame,fmt):'Ø '+fmt(p.diam,0))+' мм';
 $('o27_desc').textContent='Вырез '+(p.contour29?Frame29.sizes(p.contour29.cut,fmt)+' · '+fmt(p.contour29.angle)+'°':'Ø '+fmt(p.cut))+' мм · глубина '+fmt(p.driverDepth)+' мм · Fs '+fmt(p.fs)+' Гц · Vas '+fmt(p.vas)+' л · Sd '+fmt(p.sd)+' см². '+(p.est||'');
 for(const f of d.inputs)if(!local||document.activeElement!==f)f.value=f.dataset.size?(f.dataset.size==='height'?x.H:a[f.dataset.size]):p[f.dataset.signal];
 for(const k of ['hpOrder','lpOrder'])$('o27_'+k).value=String(p[k]??2);
 $('o27_ang').value=a.angle;d.scene.draw(p,a,x);refreshOrtho29(d);
 const limits=NosovFit29.bounds(p,a),info=$('o27_fitInfo');
 const missing=!x.mounted;
 $('o27_conflict').hidden=!missing;
 $('o27_fit').classList.toggle('primary',missing||x.area<x.target);
 info.classList.toggle('mountBad29',missing);
 info.textContent='Фланец '+(p.contour29?fmt(x.horizontal)+' × '+fmt(x.vertical):'Ø '+fmt(x.D))+' мм · между стенками '+fmt(x.B)+' мм.'+
  (x.B<x.horizontal?' Ширина корпуса от '+fmt(limits.minWidth)+' мм.':'')+
  (missing&&x.g<limits.minDepth?' Глубина от '+fmt(limits.minDepth)+' мм.':'')+
  (missing&&x.H<limits.minHeight?' Высота от '+fmt(limits.minHeight)+' мм.':'')+
  (missing&&x.h<limits.hMin?' Центр не ниже '+fmt(Math.ceil(limits.hMin*10)/10)+' мм.':'');
 $('o27_w').setAttribute('aria-invalid',String(x.B<x.horizontal));
 $('o27_h').setAttribute('aria-invalid',String(x.h<x.vertical/2||x.h+x.vertical/2>x.c||missing&&x.h<limits.hMin));
 $('o27_g').setAttribute('aria-invalid',String(missing&&x.g<limits.minDepth));
 $('o27_height').setAttribute('aria-invalid',String(x.mounted===false&&x.H<limits.minHeight));
 const rows=[['Корпус, мм',[x.w,x.H,x.g].map(n=>Number(n.toFixed(1)).toLocaleString('ru-RU')).join(' × ')],['Наклон',fmt(a.angle)+'°'],['Проход, см²',fmt(Math.max(0,x.area)/100)+' / '+fmt(x.target/100)],['Тракт ≈ л',x.v>0&&!x.issues.some(v=>!v.startsWith('Малое сечение'))?fmt(x.v):'—']];
 $('o27_stats').innerHTML=rows.map(([t,v])=>'<div>'+t+'<strong>'+v+'</strong></div>').join('');
 $('o27_gap').textContent='Зазоры до тыла, крышки и экрана, мм — '+x.gaps.map(n=>fmt(n)).join(' / ')+'. Тяните за крышку, кромки и метки. П — панель, Э — экран.';
 if(init){hearOpen27(p,a,x);d.audio=true}
 d.bad=d.inputs.some(i=>!i.checkValidity());
 if(d.bad){orthoFault27(d,'Проверьте выделенные значения.');return}
 const note=x.issues.slice();
 if(!p.dims?.d&&!p.contour29?.motor)note.push('Размер магнита оценочный. Сверьте зазор по реальной головке.');else if(x.tight)note.push('Проверьте габариты корзины и магнита по месту.');
 if(p.contour29&&x.mounted){
  const installed=p.refVolume-Frame29.area(p.contour29.cut)*a.t/1e6;
  note.push('Тракт без головки '+fmt(x.v,2)+' л, вычет '+fmt(installed,2)+' л, остаток '+fmt(x.v-installed,2)+' л. Волновой расчёт использует геометрию канала без поправки на корзину.')
 }
 if(!p.cut)note.push('Введите диаметр выреза динамика.');
 if(a.t<8||a.t>16||x.H/x.D<2-1e-5||x.H/x.D>2.40001)note.push('Высота или толщина вне рекомендаций автора.');
 if(p.twin21||p.isobaric!=='single'||p.mount!=='front')note.push('Здесь рассчитана одна головка с наружным монтажом.');
 $('finish27').disabled=!!x.issues.length||!p.cut;
 $('finish27').title=x.issues[0]||'Детали, карта раскроя, PDF A4 и CSV';
 try{
  const c=d.curve=hearCurve27(p,x);
  if(!c){if(p.hp&&p.lp&&p.hp>=p.lp)note.unshift('Нижняя частота среза должна быть меньше верхней.');orthoFault27(d,note.join(' ')||'Проверьте параметры динамика и полосу расчёта.',false);return}
  d.rows=Array.from({length:211},(_,i)=>c.sample(10+i*(c.limit-10)/210));
  const peak=Math.max(...d.rows.map(s=>s.mm));
  if(p.xmax&&peak>p.xmax)note.push('На синусе ход до '+fmt(peak)+' мм выше Xmax. Снизьте напряжение или поднимите нижний срез.');
  $('o27_alert').textContent=note.join(' ');
  $('o27_csv').disabled=$('o27_freq').disabled=$('o27_pin').disabled=false;
  const band=$('o27_band'),oldBand=+band.value;
  band.replaceChildren(new Option('10–'+fmt(c.limit,1)+' Гц','0'));
  for(const end of [40,80,120,160,200])if(end<c.limit)band.add(new Option('10–'+end+' Гц',String(end)));
  if(oldBand<c.limit)band.value=String(oldBand);
  const peakSPL=d.rows.reduce((a,b)=>a.db>b.db?a:b);
  $('o27_limits').textContent=stockName31(p)+' · '+fmt(a.t)+' мм · угол '+fmt(a.angle)+'° · проход '+fmt(x.area/100)+' см². Пик SPL '+fmt(peakSPL.db)+' дБ при '+fmt(peakSPL.f)+' Гц. Ход до '+fmt(peak)+' мм. Для сравнения нажмите «Сравнить» и измените геометрию. Модель предполагает жёсткие стенки. Вибрации панелей и податливость швов в АЧХ не учтены.';
  orthoPlot27(d);if(!init)hearRefresh27(p,a,x)
 }catch(e){orthoFault27(d,e.message,false)}
}

function cutPlan27(t,a,x,s){
 const {w,g,H,G,E,I,Y,Z,B,h,si,co,b,f,c,D}=x;
 const {angle}=a,shift=b*si/co,flat=b/co;
 const cut=t.cut,depth=t.driverDepth,mag=x.motorSpan;
 const rows=[['Крышка',1,w,g,b],['Дно',1,w,g,b],['Левая стенка',1,I,g,b],['Правая стенка',1,I,g,b],['Тыл',1,I,B,b],['Экран',1,f-b,B,b],['Панель',1,c,B,b]];
 if(x.issues?.length)throw Error(x.issues.join(' '));
 if(x.mounted===false)throw Error('Проверьте посадку динамика на перегородке.');
 if(![D,w,g,H,b,G,E,I,Y,Z,B,h,si,co,f,c,angle,depth].every(n=>Number.isFinite(n)&&n>0)||angle>=90||c<=shift||f<=b||Z+b*co>=G||Y>=I||E>=Y||E*si<=b*co)throw Error('Проверьте габариты, угол наклона и проход за экраном.');
 if(!Number.isFinite(cut)||cut<=0||cut>=D)throw Error('Укажите реальный диаметр выреза, меньший диаметра фланца.');
 if(x.horizontal>B||h<x.vertical/2||h+x.vertical/2>c||h-x.low<=shift)throw Error('Вырез или фланец заходит на кромку панели. Переместите центр или увеличьте панель.');
 if(mag&&(!Number.isFinite(mag)||mag<0))throw Error('Проверьте диаметр магнита.');
 if(h*si+depth*co>=G||h*co-depth*si<=0||mag&&(mag>=B||(h+mag/2)*si+depth*co>=G||(h-mag/2)*co-depth*si<=0))throw Error('Проверьте зазор от магнита до дна, стенок и тыла.');
 if(![s.w,s.h,s.trim,s.kerf].every(Number.isFinite)||s.trim<0||s.kerf<0||2*s.trim>=Math.min(s.w,s.h))throw Error('Проверьте поля и размер листа.');
 const sw=s.w-2*s.trim,sh=s.h-2*s.trim;
 const {pieces,sheets,excluded}=layoutSheets20(rows,{...s,w:sw,h:sh});
 if(excluded.length)throw Error('На листе не помещаются '+excluded.join(', ')+'. Увеличьте лист или разрешите поворот.');
 for(const [i,p] of pieces.entries()){
  p.left+=s.trim;p.top+=s.trim;p.turn=p.w!==p.x;
  if(p.left+p.w>s.w-s.trim+1e-6||p.top+p.h>s.h-s.trim+1e-6||!p.sheet)throw Error('Заготовка выходит за границы листа.');
  for(let j=0;j<i;j++){
   const q=pieces[j];
   if(q.sheet===p.sheet&&Math.max(q.left-p.left-p.w,p.left-q.left-q.w,q.top-p.top-p.h,p.top-q.top-q.h)<s.kerf-1e-6)throw Error('Недостаточно места для пропила.');
  }
 }
 const bolt=Number.isInteger(t.dims?.holes)&&t.dims?.b>cut&&t.dims.b<D&&t.dims.holes>0?t.dims.b:null;
 return {rows,pieces,sheets,t,a,x,s,shift,flat,cut,depth,mag,bolt}
}
function cutPages27(plan){
 const {pieces,sheets,t,a,x,s,shift,flat,cut,mag,bolt}=plan;
 const {w,g,H,G,E,I,Y,Z,B,h,si,co,b,f,c,D}=x;
 const ink='#143348',teal='#006d69',shade='#e6f4f3',sand='#f3dfbf',grey='#466275',pale='#edf3f7',white='#fff',hair='#bacdd6';
 const mm=v=>String(+v.toFixed(2)).replace('.',','),size=(a,b)=>mm(a)+' × '+mm(b);
 const pages=[];let out='';
 const shape=t.contour29,drilled=shape&&Frame29.bolts(shape,true);
 const title29=v=>({ellipse:'Овал',circle:'Круг',square:'Квадрат',rect:'Прямоугольник'})[v.kind];
 const text=(x,y,v,sz=20,col=ink,bold=400,align='start')=>{out+='<text x="'+x+'" y="'+y+'" font-size="'+sz+'" fill="'+col+'" font-weight="'+bold+'" text-anchor="'+align+'">'+esc(String(v))+'</text>'};
 const rect=(x,y,w,h,fill=sand,stroke=ink,sw=1.6)=>{out+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'};
 const line=(x,y,u,v,col=ink,style='',sw=1.6)=>{out+='<path d="M'+x+' '+y+' L'+u+' '+v+'" stroke="'+col+'" stroke-width="'+sw+'" stroke-dasharray="'+(style||'none')+'"/>'};
 const poly=(ps,fill=sand,stroke=ink)=>{out+='<polygon points="'+ps.map(p=>p.join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.8"/>'};
 const oval=(x,y,r,d,col,dash='none')=>{out+='<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+d+'" stroke="'+col+'" fill="none" stroke-width="2" stroke-dasharray="'+dash+'"/>'};
 const mark=(x,y,r=17)=>{line(x-r,y,x+r,y);line(x,y-r,x,y+r)};
 const dim=(x,y,w,v,vert=false)=>{
   out+='<g transform="translate('+x+' '+y+')'+(vert?' rotate(-90)':'')+'">';
   line(0,0,w,0,teal);for(const xx of [0,w])line(xx-5,6,xx+5,-6,teal);
   text(w/2,-8,mm(v),18,teal,600,'middle');out+='</g>'
 };
 const head=(title,second)=>{
  out='<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="1470" viewBox="0 0 1040 1470" font-family="Arial,sans-serif">';
  rect(0,0,1040,1470,white,'none');rect(45,50,8,41,teal,'none');
  text(69,81,'IRIS   /   ORTHO',31,teal,700);text(991,81,title,26,ink,700,'end');
  text(47,126,String(t.name||'').slice(0,38),19);text(990,126,second,19,grey,400,'end');line(45,149,995,149,hair);
 };
 const end=()=>{
  line(45,1387,995,1387,hair);text(46,1421,'Ортогональная АС Носова   /   Размеры в мм   /   Не снимать размеры с картинки',17,grey);
  text(991,1421,'A4   •   '+(pages.length+1)+' / '+(sheets.length+2+(shape?1:0)),18,teal,700,'end');
  pages.push(out+'</svg>')
 };
 const sub=(l,y,n)=>{text(l,y,n,22,teal,700)};
 const item=(l,y,k,v,span=395)=>{text(l,y,k,19);text(l+span,y,v,19,teal,600,'end')};
 head('01    Сборка и детали','Габариты   '+size(w,H)+' × '+mm(g)+'    ·    Лист '+mm(b));
 sub(50,191,'Фасад');sub(540,191,'Разрез по оси динамика');
 const k=Math.min(380/w,380/g,476/H),T=252,F=274-k*w/2,L=772-k*g/2,base=T+(H-b)*k,top=T+b*k;
 const box=(x,y,m,n)=>rect(x,y,m*k,n*k);
 rect(F,T,k*w,k*H,pale);box(F,T,w,b);box(F,base,w,b);
 for(const u of [0,w-b])box(F+u*k,top,b,I);
 const px=F+w*k/2,py=base-h*co*k;
 if(shape)out+='<g transform="translate('+px+' '+py+') scale(1 '+co+')">'+Frame29.marks(shape,0,0,k,1.4,{frame:true})+'</g>';
 else {oval(px,py,k*D/2,k*D*co/2,grey);oval(px,py,k*cut/2,k*cut*co/2,teal)}
 mark(px,py);box(F+b*k,top,B,f-b);
 dim(F,T-10,w*k,w);dim(F-12,T+H*k,k*H,H,true);
 box(L,T,g,b);box(L,base,g,b);box(L+G*k,top,b,I);box(L,top,b,f-b);
 const P=(u,r=0)=>[L+(u*si+r*co)*k,base-(u*co-r*si)*k];
 // Intersect the actual outline with the centre plane, not its bounding rectangle.
 const at=shape?shape.angle*Math.PI/180:0,rv=shape?Frame29.radial(shape.cut,Math.sin(at),Math.cos(at)):cut/2;
 const A=h-rv,C=h+rv;
 poly([P(0),P(A),P(A,b),[L+flat*k,base]]);poly([P(C),P(c),P(c,b),P(C,b)]);
 line(...P(A),...P(C),teal,'8 5');line(...P(h),...P(h,t.driverDepth),grey,'8 5');mark(...P(h));
 dim(L,T-10,g*k,g);dim(L-10,T+f*k,f*k,f,true);
 sub(48,785,'Ведомость   /   7 заготовок');
 rect(45,806,950,44,ink,'none');
 const cols=[62,132,420,568,723],tableRow=(y,arr,isHead=false)=>{
  arr.forEach((v,i)=>text(cols[i],y,v,19,isHead?white:ink,isHead?700:400));
 };
 tableRow(835,['№','Деталь','A, мм','B, мм','Обработка'],true);
 pieces.forEach((p,i)=>{
  if(i%2===0)rect(45,850+i*44,950,44,pale,'none');
  tableRow(879+i*44,[p.idx,p.name,mm(p.x),mm(p.y),i===6?'Скос и вырез → лист 2':'Прямые торцы'])
 });
 text(48,1209,'Крышка и дно перекрывают боковины. Тыл и экран ставятся между боковинами.',20);
 text(48,1247,'Экран примыкает к низу крышки. От её наружной поверхности до края экрана '+mm(f)+' мм.',19);
 text(48,1285,'Панель опирается на дно. Лицевая нижняя кромка вровень с фасадом.',20);
 text(48,1345,'До раскроя сверьте толщину материала, габариты головки и зазоры на образце.',19,teal,600);
 end();
 head('02    Панель № 7','Заготовка   '+size(c,B)+'    ·    Толщина '+mm(b));
 sub(47,198,'Лицевая сторона');sub(540,198,'Разметка');
 const r=Math.min(356/B,640/c),M=272-r*B/2,N=273,Q=N+r*c;
 rect(M,N,B*r,c*r,pale);dim(M,N-12,B*r,B);dim(M-16,Q,c*r,c,true);
 const cx=M+r*B/2,cy=Q-r*h;
 if(shape)out+=Frame29.marks(shape,cx,cy,r,1.4,{frame:true});
 else {oval(cx,cy,r*D/2,r*D/2,grey,'7 5');oval(cx,cy,r*cut/2,r*cut/2,teal)}
 mark(cx,cy);
 line(M,cy,cx-17,cy,grey,'5 4');line(cx,Q,cx,cy+17,grey,'5 4');line(M,Q,M+r*B,Q,teal,'',4);
 text(cx,Q+32,'Низ   ·   лицевая кромка',17,teal,600,'middle');
 const note=(y,k,v)=>item(538,y,k,v,445);
 note(253,'Вырез насквозь',shape?Frame29.sizes(shape.cut,mm):'Ø '+mm(cut));note(291,'Фланец по пунктиру',shape?Frame29.sizes(shape.frame,mm):'Ø '+mm(D));note(329,'Центр от левого края',mm(B/2));note(367,'От низа по лицу',mm(h));
 if(shape)note(405,'Поворот по часовой',mm(shape.angle)+'° · крепёж на листе 3');
 else note(405,'Крепёж по окружности',bolt?'Ø '+mm(bolt)+' / '+t.dims.holes+' шт.':'по образцу');
 line(538,440,990,440,hair);sub(538,488,'Нижний торец   /   вид сбоку');
 const dz=121*si/co;
 poly([[610,550],[610,725],[731,725-dz],[731,550]]);
 line(610,725,731,725,grey,'6 4');line(731,725-dz,731,725,grey,'6 4');
 line(610,725,731,725-dz,teal,'',4);text(592,627,'Лицо',18,ink,500,'end');text(754,601,'Изнанка',18);
 text(754,722,'Снять '+mm(shift)+' мм',19,teal,700);
 text(754,673,'Скос '+mm(a.angle)+'°',19,teal,700);
 note(803,'Длина по лицу',mm(c));note(845,'Длина по изнанке',mm(c-shift));
 note(887,'Опора на дне',mm(flat));note(929,'Наклон от вертикали',mm(a.angle)+'°');
 line(45,998,995,998,hair);
 sub(47,1048,'Сборка и контроль');
 text(47,1096,'1    Скосить низ на '+mm(a.angle)+'° от прямого реза по всей ширине. Сохранить длину лица.',20);
 text(47,1137,'2    Верх оставить прямым. Отступ верхней кромки лица от фасада '+mm(Z)+' мм.',20);
 text(47,1178,'3    Высота верхней кромки от внутреннего дна '+mm(Y)+' мм. Головка крепится с лица.',20);
 text(47,1219,'4    Перенести отверстия крепежа с фланца. Сверить вырез и ход мембраны до сборки.',19);
 rect(45,1260,950,94,shade,'none');
 text(60,1299,t.dims?.d||shape?.motor?'Сверьте форму магнита и корзины, место под клеммы и вентиляцию.':'Диаметр магнита не задан. Проверьте зазор по реальному динамику.',19,teal,700);
 text(60,1330,'Подтвердите посадку на образце. Допуски и клеевой шов не добавлены.',19,teal);
 end();
 if(shape){
  head('Панель   /   Разметка','Вид с лица до сборки, без поворота на листе');
  sub(50,200,'Вырез и крепёж на наклонной панели');
  item(50,255,'Вырез насквозь',title29(shape.cut)+'   '+Frame29.sizes(shape.cut,mm),425);
  item(50,305,'Фланец',title29(shape.frame)+'   '+Frame29.sizes(shape.frame,mm),425);
  item(532,255,'Поворот по часовой',mm(shape.angle)+'°',445);
  item(532,305,'Сверление',drilled.length?drilled.length+' × Ø '+mm(shape.bolts.dia):'по образцу',445);
  text(50,368,'X вправо от левого края, Y вниз от верхней кромки по лицу детали, мм.',20);
  text(50,409,'Центр выреза   X '+mm(B/2)+'     Y '+mm(c-h)+'     /     Оси контуров указаны до поворота.',19,teal,600);
  for(let col=0;col<(drilled.length>16?2:1);col++){
   const dx=48+col*482;
   rect(dx,455,450,43,ink,'none');
   const row=(y,v,header=false)=>v.forEach((val,i)=>text(dx+[24,124,282][i],y,val,19,header?white:ink,header?700:400));
   row(484,['№','X, мм','Y, мм'],true);
   drilled.slice(col*16,col*16+16).forEach(([du,dv],j)=>{
    const y=533+j*46;
    row(y,[j+1+col*16,mm(B/2+du),mm(c-h+dv)]);line(dx,y+10,dx+450,y+10,hair)
   })
  }
  text(48,1304,'Проверьте расположение отверстий по реальной корзине до сверления.',20,teal,600);
  text(48,1343,'Скос выполняется со стороны изнанки вдоль нижней кромки.',19);
  end()
 }
 for(const [j,sheet] of sheets.entries()){
  const pct=sheet.used.reduce((n,p)=>n+p.w*p.h,0)*100/(s.w*s.h);
  head('Раскрой   /   лист '+(j+1)+' из '+sheets.length,size(s.w,s.h)+'    ·    Толщина '+mm(b)+'    ·    Занято '+mm(pct)+' %');
  text(47,197,'Пропил '+mm(s.kerf)+' мм     /     Поле с каждой стороны '+mm(s.trim)+' мм     /     Поворот '+(s.rotate?'разрешён':'запрещён'),20);
  const K=Math.min(940/s.w,528/s.h),sx=520-K*s.w/2,sy=498-K*s.h/2;
  rect(sx,sy,s.w*K,s.h*K,pale);
  if(s.trim>0)rect(sx+K*s.trim,sy+K*s.trim,K*(s.w-2*s.trim),K*(s.h-2*s.trim),white,hair);
  for(const p of sheet.used){
   const X=sx+K*p.left,V=sy+K*p.top,u=K*p.w,v=K*p.h;
   rect(X,V,u,v,p.idx===7?teal:p.idx%2?'#365873':'#537289',white,1);
   if(shape&&p.idx===7){
    // B × c on the detail, c × B on the unturned nesting rectangle.
    const theta=p.turn?180:90;
    out+='<g data-ortho-panel29="true" transform="translate('+X+' '+V+') '+(p.turn?'translate('+u+' '+v+')':'translate('+u+' 0)')+' rotate('+theta+')">'+
     Frame29.marks(shape,K*B/2,K*(c-h),K,.95,{frame:true,col:white,accent:'#9dded9'})+'</g>'
   }
   const fs=Math.min(29,u*.68,v*.68);
   if(shape&&p.idx===7)text(X+1,V+fs*.57,p.idx,fs*.55,white,700,'start');
   else text(X+u/2,V+v/2+.34*fs,p.idx,fs,white,700,'middle')
  }
  sub(46,828,'Координаты от левого верхнего угла листа');
  const row=(y,arr,isHead=false)=>arr.forEach((v,i)=>text([62,123,340,468,605,808][i],y,v,18,isHead?white:ink,isHead?700:400));
  rect(45,857,950,42,ink,'none');row(885,['№','Деталь','X →','Y ↓','По X × по Y','Поворот'],true);
  [...sheet.used].sort((a,b)=>a.idx-b.idx).forEach((p,i)=>{
   if(i%2===0)rect(45,899+44*i,950,44,pale,'none');
   row(928+44*i,[p.idx,p.name,mm(p.left),mm(p.top),size(p.w,p.h),p.turn?'90°':'0°'])
  });
  text(47,1267,'Пропил учтён между заготовками. Размеры деталей указаны в чистоте.',19);
  text(47,1304,'При повороте на 90° размер A направлен вдоль Y. Панель № 7 обработать по листу 2.',19);
  text(47,1342,'Поля оставлены под подрезку. Направление волокон и дефекты материала проверьте отдельно.',18,grey);
  end()
 }
 return pages
}
function cutCsv27(plan){
 const {pieces,t,a,x,s,shift,cut}=plan;
 const cells=[['№','Деталь','Кол-во','A мм','B мм','Толщина мм','Лист','X слева мм','Y сверху мм','Поворот °','По X мм','По Y мм','Длина листа мм','Ширина листа мм','Пропил мм','Поле мм','Обработка','Скос от 90°','Отступ с изнанки мм','Вырез Ø мм','Центр от левого края мм','Центр по панели от низа по лицу мм']];
 for(const p of pieces)cells.push([p.idx,p.name,1,p.x,p.y,p.t,p.sheet,p.left,p.top,p.turn?90:0,p.w,p.h,s.w,s.h,s.kerf,s.trim,...(p.idx===7?['Скос снизу по ширине B. Сохранить лицо A. Сверить вырез по головке.',a.angle,shift,cut,x.B/2,x.h]:['Прямые торцы','','','','',''])]);
 if(t.contour29){
  const q=t.contour29,holes=Frame29.bolts(q,true),N=v=>String(+v.toFixed(5)).replace('.',',');
  cells[0][19]='Вырез X до поворота мм';
  cells[0].push('Вырез Y мм','Форма выреза','R выреза мм','По часовой на лицевой стороне °','Крепёж Ø мм','Крепёж X Y от верхнего левого угла детали мм');
  for(const row of cells.slice(1)){
   if(row[0]===7){
    row[19]=q.cut.w;
    row.push(q.cut.h,q.cut.kind,q.cut.r,q.angle,holes.length?q.bolts.dia:'',holes.map(([u,v])=>N(x.B/2+u)+' '+N(x.c-x.h+v)).join(' | '))
   }else row.push('','','','','','')
  }
 }
 return '\ufeff'+cells.map(row=>row.map(v=>typeof v==='number'?String(+v.toFixed(5)).replace('.',','):v).join(';')).join('\r\n')+'\r\n'
}
function cut27(t,a,x){
 const ini=a.stock27||t.stock22||{w:2440,h:1220,kerf:3,rotate:true},el=k=>$('c27_'+k);
 const field=(k,name,v,min,max)=>'<label>'+name+'<input type="number" step="any" id="c27_'+k+'" min="'+min+'" max="'+max+'" required value="'+v+'"></label>';
 const kinds=['pdf','svg','png','jpeg','csv'];
 modal('ORTHO · чертёж и раскрой',
 '<style>#dialog:has(#c27){width:min(904px,96vw)}#c27_opts{display:flex;flex-wrap:wrap;gap:12px;align-items:end}#c27_opts label{display:grid;gap:5px;font-size:12px;flex:1;min-width:105px}#c27_opts input[type=number]{width:100%;min-width:0;min-height:36px;border:1px solid var(--line);border-radius:7px;padding:7px 9px;background:var(--soft);color:var(--ink)}#c27_opts input:invalid{outline:2px solid #ca703a}#c27_opts input[type=number]:focus{outline:2px solid #17ac9b}#c27_opts input[type=checkbox]{width:18px;height:18px;cursor:pointer;margin:9px 0;accent-color:#147d72}#c27_pages svg{position:static;display:block;width:100%;height:auto;margin:10px 0;border-radius:4px}#c27_out{display:flex;gap:5px;flex-wrap:wrap;margin:15px 0 8px}#c27_msg{padding:8px 0;line-height:1.55}#c27_msg[role=alert]{color:#ce7133;font-weight:600}</style>'+
 '<section id="c27"><div id="c27_opts">'+field('w','Лист X, мм',ini.w,100,12500)+field('h','Лист Y, мм',ini.h,100,12500)+field('kerf','Пропил, мм',ini.kerf,0,30)+field('trim','Поле, мм',ini.trim||0,0,500)+'<label>Поворот 90°<input id="c27_rot" type="checkbox" '+(ini.rotate?'checked':'')+'></label></div>'+
 '<div id="c27_out">'+kinds.map(k=>'<button type="button" class="'+(k==='pdf'?'primary':'outline')+'" data-c27="'+k+'">'+(({pdf:'Скачать PDF · A4',csv:'Детали · CSV'})[k]||k.toUpperCase())+'</button>').join('')+'</div>'+
 '<div id="c27_msg" role="status" aria-live="polite"></div><div id="c27_pages"></div></section>');
 const msg=el('msg'),root=el('pages'),buttons=Array.from(el('out').querySelectorAll('button')),inputs=Array.from(el('opts').querySelectorAll('input'));
 const disable=flag=>buttons.forEach(btn=>btn.disabled=flag);
 let plan,pages;
 function refresh(){
  disable(true);plan=pages=null;root.replaceChildren();
  try{
   if(inputs.some(it=>!it.validity.valid))throw Error('Проверьте размер листа, пропил и поля.');
   const stock={w:el('w').valueAsNumber,h:el('h').valueAsNumber,kerf:el('kerf').valueAsNumber,trim:el('trim').valueAsNumber,rotate:el('rot').checked};
   plan=cutPlan27(t,a,x,stock);pages=cutPages27(plan);root.innerHTML=pages.join('');
   msg.setAttribute('role','status');msg.textContent='7 деталей · листов материала '+plan.sheets.length+' · '+pages.length+' стр. A4. Сверьте вырез, скос и зазоры по образцу.'+(!t.dims?.d?' Диаметр магнита не указан.':'')+' Настройки раскроя сохраняются в проекте.';
   disable(false)
  }catch(e){msg.setAttribute('role','alert');msg.textContent=e.message}
 }
 el('opts').oninput=()=>{refresh();if(!plan||!p.ortho27)return;
  const r=plan.s;if(JSON.stringify(r)===JSON.stringify(p.nosov26.stock27))return;
  if(!group22||group22!==document.activeElement)remember();
  p={...p,nosov26:{...p.nosov26,stock27:{...r}}};mark22=true;syncHistory22();backup21.later()
 };
 for(const btn of buttons)btn.onclick=async()=>{
  if(!plan||!pages)return;
  const kind=btn.dataset.c27,before=msg.textContent;
  disable(true);inputs.forEach(i=>i.disabled=true);
  try{
   const blob=kind==='csv'?new Blob([cutCsv27(plan)],{type:'text/csv;charset=utf-8'}):await d21File(kind,pages,i=>msg.textContent='Подготовка листа '+(i+1)+' из '+pages.length+'…');
   if(!$('dialog').open||!root.isConnected)return;
   download('IRIS-ORTHO-'+(kind==='csv'?'parts':'A4')+'.'+kind,blob,blob.type);msg.textContent=before
  }catch(e){msg.textContent=e.message}
  finally{disable(false);inputs.forEach(i=>i.disabled=false)}
 };
 refresh();$('modalContent').scrollTop=0;$('dialog').scrollTop=0
}
function mountScene27(canvas,onEdit,still){
 const ctx=canvas.getContext('2d'),tex=document.createElement('canvas'),s=tex.getContext('2d');
 const tau=2*Math.PI,cl=(a,l,h)=>Math.max(l,Math.min(h,a));
 let show29=true,spread29=false,snap29=true,az=.88,el=.19,zoom=1,section=true,t,a,x,hot='',drag,handles=[],surfaces=[],driverHit=null,dead=false,id=0,buf,depth,scale,proj,W,H;
 const initial=activeScene().getCamera();
 let {panX=0,panY=0}=initial;
 az=initial.az;el=initial.el;zoom=initial.zoom;
 let seed=781,grain=new Int8Array(256*256);
 for(let j=0;j<256;j++)for(let i=0;i<256;i++){
  seed=Math.imul(seed,1664525)+1013904223|0;
  let y=j+2.7*Math.sin(i*tau/256)+Math.cos(i*tau/128+j*tau/64);
  grain[j*256+i]=(seed>>>28)-8+6*Math.sin(y*tau/32)-11*Math.pow(.5+.5*Math.sin(y*tau/12.8+Math.sin(y*tau/128)),5)
 }
 function render(){
  id=0;if(!x||dead)return;
  W=still?.size||canvas.clientWidth;H=still?.size||canvas.clientHeight;if(!W||!H)return;
  const {w,g,b,h,D,c,si,co,Y,Z,B,G,I,f}=x,L=x.H;
  const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el),right=sa>=0,front=ca>=0;
  const q=still?1:Math.min(2,Math.max(1.35,window.devicePixelRatio||1),Math.sqrt(1500000/(W*H))),iw=Math.round(W*q),ih=Math.round(H*q);
  if(!buf||tex.width!==iw||tex.height!==ih){
   tex.width=canvas.width=iw;tex.height=canvas.height=ih;buf=s.createImageData(iw,ih);depth=new Float32Array(iw*ih)
  }
  ctx.setTransform(iw/W,0,0,ih/H,0,0);ctx.clearRect(0,0,W,H);
  let u=w*Math.abs(ca)+g*Math.abs(sa),v=L*ce+(w*Math.abs(sa)+g*Math.abs(ca))*Math.abs(se);
  const fit=Math.max(.01,Math.min(Math.max(100,W-144)/Math.hypot(w,g),Math.max(100,H-111)/Math.hypot(w,g,L)));
  scale=drag?.scale||fit*zoom*(spread29?.73:1);const k=scale;
  proj=([X,V,z])=>{
   X-=w/2;z-=g/2;V-=L/2;
   if(drag?.sign){
    const offset=drag.sign*((drag.key==='height'?L:a[drag.key])-drag.val)/2;
    if(drag.key==='w')X+=offset;else if(drag.key==='g')z+=offset;else if(drag.key==='height')V+=offset
   }
   let d=X*sa-z*ca;
   return [W/2+panX+k*(X*ca+z*sa),H/2-1+panY+k*(d*se-V*ce),d*ce+V*se]
  };
  if(canvas.risProject){
   const project=(px,py,pz=0)=>proj([px,L-py,pz]).slice(0,2);
   canvas.risProject({width:W,height:H,scale,project,ribs:[],boards:[]});
  }
  const rgba=buf.data;rgba.fill(0);depth.fill(-Infinity);
  function tri(A,J,C,col,lum,oak){
   let [X,V,d,U,R]=A,du=J[0]-X,dv=J[1]-V,eu=C[0]-X,ev=C[1]-V,det=du*ev-dv*eu;
   if(Math.abs(det)<.001)return;
   let xl=Math.max(0,Math.ceil(Math.min(X,J[0],C[0]))),xr=Math.min(iw-1,Math.max(X,J[0],C[0])|0);
   let yl=Math.max(0,Math.ceil(Math.min(V,J[1],C[1]))),yr=Math.min(ih-1,Math.max(V,J[1],C[1])|0);
   const r=(col>>16)*lum,gr=((col>>8)&255)*lum,bl=(col&255)*lum;
   const pa=ev/det,pb=-dv/det,qa=-eu/det,qb=du/det;
   const jd=J[2]-d,cd=C[2]-d;
   for(let j=yl;j<=yr;j++){
    let aa=(xl-X)*pa+(j-V)*qa,bb=(xl-X)*pb+(j-V)*qb;
    for(let i=xl,p=j*iw+xl;i<=xr;i++,p++,aa+=pa,bb+=pb){
     if(aa<-.00001||bb<-.00001||aa+bb>1.00001)continue;
     let z=d+aa*jd+bb*cd;if(z<depth[p])continue;depth[p]=z;
     let li=0;
     if(oak){
      let m=U+aa*(J[3]-U)+bb*(C[3]-U),n=R+aa*(J[4]-R)+bb*(C[4]-R);
      li=grain[((m|0)&255)+(((n|0)&255)<<8)]+(oak===2?12*Math.sin(n*2.7):0);
      if(Math.min(aa,bb,1-aa-bb)<.02&&oak===2)li-=4;
     }
     let ix=p*4;rgba[ix]=r+li;rgba[ix+1]=gr+li;rgba[ix+2]=bl+li;rgba[ix+3]=255
    }
   }
  }
  function poly(points,col,lum=1,oak=0){
   if(oak&&view.material==='mdf'){col=0xb89062;oak=0}
   const ps=points.map(pt=>{let [a,b,c]=proj(pt);return [a*q,b*q,c,pt[0]+pt[2],pt[1]+.5*pt[2]]});
   tri(ps[0],ps[1],ps[2],col,lum,oak);if(ps.length===4)tri(ps[2],ps[3],ps[0],col,lum,oak)
  }
  const lines=[];
  function plank(l,r,lo,hi,z,m,col=0xe6be87){
   if(spread29){const gap=Math.min(w,g,L)*.2;
    if(hi-lo<=b+.01){const a=lo?-1:1;lo-=gap*a;hi-=gap*a}
    else if(r-l<=b+.01){const a=l?1:-1;l+=gap*a;r+=gap*a}
    else {const a=z?1:-1;z+=gap*a;m+=gap*a}
   }
   let A=[l,lo,z],B=[r,lo,z],C=[r,hi,z],D=[l,hi,z],E=[l,lo,m],F=[r,lo,m],J=[r,hi,m],K=[l,hi,m];
   const edge=(p,f,v)=>{poly(p,col,f,v?2:1);lines.push(p)};
   edge(front?[A,B,C,D]:[E,F,J,K],front?.99:.76,hi-lo<=b+.01||r-l<=b+.01);
   edge(right?[B,F,J,C]:[A,E,K,D],.8,m-z<=b+.01||hi-lo<=b+.01);
   edge(se>=0?[D,C,J,K]:[A,B,F,E],se>=0?1.13:.64,m-z<=b+.01||r-l<=b+.01)
  }
  plank(0,w,0,b,0,g);plank(0,w,L-b,L,0,g);
  if(spread29||!section||right)plank(0,b,b,L-b,0,g);
  if(spread29||!section||!right)plank(w-b,w,b,L-b,0,g);
  plank(b,w-b,b,L-b,G,g,0xbf966d);plank(b,w-b,L-f,L-b,0,b);
  const face=(l,z,U=w/2)=>[U,b+l*co-z*si,l*si+z*co],near=right?w-b:b;
  const shape=t.contour29,theta=shape?shape.angle*Math.PI/180:0;
  const R=D/2,d=t.dims||{},r0=Math.min((t.cut||.85*D)/2,R*.99),M=t.driverDepth||D*.48,rm=(shape?x.motorSpan:(d.d||t.magnetDiam||.51*D))/2,F=t.flange||6,motorE=shape?.motor?.e||d.e,mb=M-(motorE>0&&motorE<M?motorE:M*.34);
  // +h runs UP the baffle. V on the drawing and positive clockwise angles run down.
  const skin=(s,phi)=>Frame29.radial(s,Math.cos(phi+theta),Math.sin(phi+theta));
  // Cutout in both panel surfaces. Split the four surrounding trapezoids into ring sectors.
  const circle=(r,z,phi,outline=shape?.cut)=>{
   if(outline)r*=skin(outline,phi)/r0;
   return face(h+r*Math.sin(phi),z,w/2+r*Math.cos(phi))
  };
  const n=shape?128:80;
  // Rays start at the actual bore centre. Include every corner of both
  // surfaces so an off-centre cutout never folds a face or clips a corner.
  const ring=x.mounted?[...Array.from({length:n},(_,i)=>i*tau/n),
   ...[0,b*si/co,c].flatMap(level=>[-B/2,B/2].map(dx=>(Math.atan2(level-h,dx)+tau)%tau))
  ].sort((a,b)=>a-b):[];
  if(!x.mounted){
   // An incompatible imported assembly is editable, but has no drilled hole
   // and no imaginary smaller driver. Keep the saved dimensions untouched.
   for(const z of [0,b]){
    const low=z*si/co;
    poly([face(low,z,b),face(c,z,b),face(c,z,w-b),face(low,z,w-b)],z?0xac7852:0xe9b275,1,1)
   }
  }else for(let i=0;i<ring.length;i++){
   const p=ring[i],r=ring[i+1]??tau;
   if(r-p<1e-10)continue;
   for(let z of [0,b]){
    const low=z*si/co;
    function edge(phi){
     const cs=Math.cos(phi),sn=Math.sin(phi);
     const f=Math.min(B/2/Math.abs(cs),(sn>0?c-h:h-low)/Math.abs(sn));
     return face(h+sn*f,z,w/2+cs*f)
    }
    poly([edge(p),edge(r),circle(r0,z,r),circle(r0,z,p)],z?0xac7852:0xe9b275,1,1)
   }
   poly([circle(r0,0,p),circle(r0,b,p),circle(r0,b,r),circle(r0,0,r)],0x5f4430)
  }
  for(let U of [b,w-b]){
   let pts=[face(0,0,U),face(c,0,U),face(c,b,U),face(b*si/co,b,U)];
   poly(pts,0xe29d5b,1,2);lines.push(pts)
  }
  poly([face(c,0,b),face(c,0,w-b),face(c,b,w-b),face(c,b,b)],0xffdb9c,1,2);
  // Revolved driver, cast basket, gasket, cone and motor.
  if(x.mounted){
  const nr=Math.min((d.neck||rm*1.2)/2,R*.386,shape?.cone?Math.min(shape.cone.w,shape.cone.h)*.23:Infinity),cone=(d.piston==='flat'?0:(d.piston==='dome'?-1:1))*Math.min(mb*.85,d.coneDepth||M*.37);
  function revolve(seq,N=n,offset=[0,0]){
   for(let i=0;i<N;i++){
    let p=tau*i/N,r=tau*(i+1)/N;
    const P=([radius,z,color,kind],phi)=>{
     if(shape&&kind)radius*=skin(shape[kind],phi)/(kind==='frame'?R:kind==='cut'?r0:R*.88);
     return face(h+offset[1]+radius*Math.sin(phi),z,w/2+offset[0]+radius*Math.cos(phi))
    };
    for(let j=1;j<seq.length;j++){
     let a=seq[j-1],e=seq[j];
     let ds=e[0]-a[0],dz=e[1]-a[1],norm=Math.hypot(ds,dz)||1;
     let bright=(-dz*Math.sin((p+r)/2-.51)-ds*.48)/norm;
     poly([P(a,p),P(a,r),P(e,r),P(e,p)],e[2],.80+.45*bright+.17*bright**8)
    }
   }
  }
  revolve([[R,0,null,'frame'],[R,-F,0x293342,'frame'],[R*.985,-F-1.6,0x96a3b2,'frame'],[R*.88,-F-1.6,0x252b34,'cone'],[R*.86,-F,0x4f5665,'cone'],[R*.81,-F-R*.055,0x202932,'cone'],[R*.765,-F-R*.062,0x303743,'cone'],[R*.71,-F-R*.035,0x141d2a,'cone'],[R*.68,-F,0x283241,'cone'],[nr,cone,0x354151],[nr*.80,cone-R*.09,0x192331],[nr*.43,cone-R*.145,0x2e3946],[0,cone-R*.165,0x25313c]]);
  const boltMap=shape&&Frame29.bolts(shape,true);
  const screws=shape?boltMap.length:cl(d.holes??8,0,48);
  for(let i=0;i<screws;i++){
   let p=tau*(i+.5)/screws,rr=d.b?d.b/2:R*.932;
   const sr=shape?shape.bolts.dia/2:.032*R;
   revolve([[sr,-F-2],[.625*sr,-F-4,0xb5c2c8],[0,-F-4,0x13181c]],10,shape?[boltMap[i][0],-boltMap[i][1]]:[rr*Math.cos(p),rr*Math.sin(p)])
  }
  revolve([[r0*.98,0,null,'cut'],[r0*.98,b+4,0x293744,'cut'],[r0*.9,b+4,0x424e5c,'cut'],[r0*.85,0,0x121921,'cut']]);
  const arms=cl(d.arms||8,3,20);
  for(let i=0;i<arms;i++){
   let p=tau*i/arms;
   let pts=(r,z,s)=>[circle(r,z,p-.115,s),circle(r,z,p+.115,s),circle(Math.max(.1,r-6),z,p+.115,s),circle(Math.max(.1,r-6),z,p-.115,s)],A=pts(.95*r0,b+2,shape?.cut),J=pts(rm*.96,mb,null);
   for(let j=0;j<4;j++)poly([A[j],J[j],J[(j+1)%4],A[(j+1)%4]],j?0x101923:0x344452,1+.32*Math.sin(p))
  }
  if(d.square){
   const slab=(a,z,col)=>{
    const corners=depth=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>face(h+v*rm,depth,w/2+u*rm));
    const near=corners(a),far=corners(z);
    poly(near,col,.89);poly(far,col,1.16);
    for(let i=0;i<4;i++){const j=(i+1)%4;poly([near[i],near[j],far[j],far[i]],col,[.77,1.03,1.22,.92][i])}
   };
   const front=mb+(M-mb)*.13,rear=M-(M-mb)*.15;
   slab(mb,front,0xb77242);slab(front,rear,0x303743);slab(rear,M,0x566373);
   if(d.bore>0)revolve([[d.bore/2,M+.1],[0,M+.1,0x0d1522]])
  }else revolve([[0,mb],[rm,mb,0x242931],[rm,mb+(M-mb)*.1,0x8e9ba8],[rm*.97,mb+(M-mb)*.13,0x323845],[rm*.97,M-5,0x3e4650],[rm,M-4,0x72808b],[rm,M,0x55616f],[rm*.73,M,0x293643],[rm*.67,M,0x9a6547],[rm*.2,M,0x394550],[0,M,0x0d1522]]);
  }
  let fall=ctx.createRadialGradient(0,0,0,0,0,1);fall.addColorStop(0,'rgba(4,12,22,.30)');fall.addColorStop(1,'rgba(7,20,30,0)');
  if(!still){ctx.save();ctx.translate(W/2,H/2+k*(L*ce/2+.03*g));ctx.scale(k*u*.72,k*(.12*g+u*.14*Math.abs(se)));ctx.fillStyle=fall;ctx.fillRect(-1,-1,2,2);ctx.restore()}
  s.putImageData(buf,0,0);ctx.drawImage(tex,0,0,W,H);
  // Depth-tested outlines keep hidden edges hidden at any angle.
  ctx.strokeStyle='#4b2f2070';ctx.lineWidth=.85;ctx.beginPath();
  for(let pts of lines)for(let i=0;i<4;i++){
   let l=proj(pts[i]),r=proj(pts[(i+1)%4]),n=Math.max(2,Math.ceil(Math.hypot(l[0]-r[0],l[1]-r[1])/2)),active=false;
   for(let j=0;j<=n;j++){
    let u=l[0]+(r[0]-l[0])*j/n,v=l[1]+(r[1]-l[1])*j/n,d=l[2]+(r[2]-l[2])*j/n;
    if(u<0||u>=W||v<0||v>=H||depth[Math.round(v*q)*iw+Math.round(u*q)]>d+3/k){active=false;continue}
    if(active)ctx.lineTo(u,v);else ctx.moveTo(u,v);active=true
   }
  }
  ctx.stroke();
  const line=(l,r,col,width=1)=>{ctx.beginPath();ctx.moveTo(l[0],l[1]);ctx.lineTo(r[0],r[1]);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()};
  const dot=(u,v,r,col)=>{ctx.beginPath();ctx.arc(u,v,r,0,tau);ctx.fillStyle=col;ctx.fill()};
  handles=[];surfaces=[];driverHit=null;if(!show29||spread29)return;
  const compact=W<500||H<370;
  const fmt=v=>Math.round(v*10)/10;
  const size=compact?11:12;
  // Do not put an editable label under the floating view controls or fit action.
  const cr=canvas.getBoundingClientRect();
  const overlays=[$('modelTab')?.closest('.sheetNav'),$('o27_conflict')].filter(n=>n&&!n.hidden)
   .map(n=>n.getBoundingClientRect()).filter(r=>r.width&&r.height&&r.right>cr.left&&r.bottom>cr.top);
  function handle(key,label,pt,center,dir,tint='#154650',anchor=true,tip=''){
   const sel=(drag?drag.key:hot)===key;
   let [u,v]=center;
   ctx.font='600 '+size+'px system-ui, sans-serif';
   let len=Math.ceil(ctx.measureText(label).width+18),h=compact?24:27;
   function avoid(){
    u=cl(u,len/2+4,W-len/2-4);v=cl(v,h/2+4,H-h/2-4);
    for(const r of overlays){
     if(cr.top+v+h/2+3<=r.top||cr.top+v-h/2-3>=r.bottom||
        cr.left+u+len/2+3<=r.left||cr.left+u-len/2-3>=r.right)continue;
     if(r.width<W/3)u=cl(r.right-cr.left+len/2+4,len/2+4,W-len/2-4);
     else v=cl(r.bottom-cr.top+h/2+4,h/2+4,H-h/2-4)
    }
    return handles.some(m=>Math.abs(u-m.u)<(len+m.len)/2+4&&Math.abs(v-m.v)<h+4)
   }
   for(let n=0;n<6&&avoid();n++)v+=center[1]>H/2?-h-5:h+5;
   avoid();
   handles.push({key,u,v,len,h,pt,dir,tip});
   if(anchor){
    line(pt,[u,v],'#0c22387a',3);line(pt,[u,v],sel?'#ff8b38':'#dcf6f7',1.25);
    dot(pt[0],pt[1],sel?6:5,'#fff');dot(pt[0],pt[1],sel?4:3,sel?'#ef6628':tint)
   }
   ctx.save();ctx.beginPath();ctx.roundRect(u-len/2,v-h/2,len,h,7);ctx.shadowColor='#081f3470';ctx.shadowBlur=6;ctx.shadowOffsetY=2;ctx.fillStyle=sel?'#d85c20':tint;ctx.fill();ctx.restore();ctx.strokeStyle=sel?'#ffecce':'#c3edf58a';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,u,v+.3)
  }
  const points=[[0,0,0],[w,0,0],[0,0,g],[w,0,g]].map(proj);
  const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2];
  const dim=(key,title,val,l,r,dir)=>{
   let p=mid(l,r),shift=24+(compact?0:4);
   const p1=[l[0],l[1]+shift],p2=[r[0],r[1]+shift],col='#7297a9';
   line(l,[l[0],p1[1]+4],col);line(r,[r[0],p2[1]+4],col);line(p1,p2,col);
   const span=Math.abs(l[0]-r[0]);let tx=p[0];
   if((key==='w'?Math.abs(ca):Math.abs(sa))<.32||u*k<(compact?150:208))tx=W/2+(key==='w'?-1:1)*(sa*ca<0?-1:1)*Math.max((compact?41:55),Math.abs(p[0]-W/2));
   handle(key,title+' '+String(fmt(val)).replace('.',',')+(compact?'':' мм'),p,[tx,p[1]+shift],dir,'#10585d',span<62||Math.abs(tx-p[0])>20,key==='w'?'Ширина':'Глубина')
  };
  const corners=points.slice().sort((a,b)=>a[0]-b[0]), left=corners[0],rightPoint=corners[3];
  const upper=[left[0],left[1]-L*k*ce],yl=left[0]-(compact?48:62);
  line(left,[yl-4,left[1]],'#7297a9');line(upper,[yl-4,upper[1]],'#7297a9');line([yl,left[1]],[yl,upper[1]],'#7297a9');
  handle('height','↕ '+String(fmt(L)).replace('.',',')+(compact?'':' мм'),upper,[yl,mid(left,upper)[1]],[0,-k*Math.max(.35,ce)],'#10585d',false,'Высота');
  const zside=front?0:2,ix=right?1:0;
  dim('w',window.irisLanguage?.english?'W':'Ш',w,points[zside],points[zside+1],Math.abs(ca)<.22?[k,0]:[ca*k,sa*se*k]);
  dim('g',window.irisLanguage?.english?'D':'Г',g,points[ix],points[ix+2],Math.abs(sa)<.22?[k,0]:[sa*k,-ca*se*k]);
  const far=right?b:w-b;
  let p=proj(face(c,0,near)),p0=proj(face(0,0,near));
  if(section){
   line(p,p0,'#3b1a08aa',3);line(p,p0,'#ffb054',1.6);
   const panel=mid(p,p0);
   if(hot==='angle'||drag?.key==='angle'){
    ctx.save();ctx.setLineDash([4,3]);line(p0,proj([near,b+c,0]),'#fff9e0',1.8);ctx.restore();
    const rad=c*.80;
    for(let i=0;i<30;i++){
     let end=j=>proj([near,b+rad*Math.cos(j*a.angle*tau/10800),rad*Math.sin(j*a.angle*tau/10800)]);
     line(end(i),end(i+1),'#ffb054',2.4)
    }
   }
   const av=[sa*co*k,(-ca*se*co+ce*si)*k].map(e=>e*c*tau/360);
   const labelX=(sa*ca<0?-1:1);
   handle('angle','∠ '+String(fmt(a.angle)).replace('.',',')+'°',p,[p[0]+labelX*(compact?46:68),p[1]-20],Math.hypot(...av)<.7?[2,0]:av,'#a84416',true,'Наклон от вертикали');
   const lp=proj([far,L-f,0]);
   handle('f',(window.irisLanguage?.english?'S ':'Э ')+String(fmt(f)).replace('.',','),lp,[lp[0]-35,lp[1]-33],[0,k*ce],'#254456',true,'Экран, мм');
   handle('c',(window.irisLanguage?.english?'P ':'П ')+String(fmt(c)).replace('.',','),panel,[panel[0]+labelX*(compact?49:66),panel[1]+5],[k*sa*si,-k*(co*ce+ca*si*se)],'#254456',true,'Длина панели, мм')
  }
  // Face handles are tied to the same orthographic projection as the boards.
  // Keep the opposite plane fixed under the pointer until the gesture ends.
  const bodyHit=(key,sign,pt,vector,tip,edge,quad,whole=false)=>{
   const [dx,dy]=vector;
   const dir=Math.hypot(dx,dy)<k*.22?(key==='height'?[0,-sign*k]:[sign*k,0]):vector;
   const m={key,sign,pt,dir,tip,edge,quad,whole};
   surfaces.push(m);
   const accent=(drag?drag.key:hot)===key;
   if(accent&&edge)line(...edge,'#038c8f',3);
   if(!pt)return;
   const [px,py]=pt,r=compact?8:9;
   if(handles.some(h=>Math.abs(h.u-px)<h.len/2+r&&Math.abs(h.v-py)<h.h/2+r)){m.pt=null;return}
   ctx.save();ctx.translate(px,py);
   ctx.rotate(Math.atan2(dir[1],dir[0]));
   dot(0,0,r+1.5,'white');dot(0,0,r,accent?'#cb5619':'#086e70');
   ctx.lineCap='round';ctx.lineJoin='round';
   line([-5,0],[5,0],'#fff',1.45);
   for(const i of [-1,1])for(const j of [-1,1])line([5*i,0],[2*i,3*j],'#fff',1.45);
   ctx.restore()
  };
  const topL=points.map(([u,v,z])=>[u,v-L*k*ce,z+L*se]);
  const top=se>=0?topL:points,bottom=se>=0?points:topL;
  const nearZ=front?0:2,nearX=right?1:0,farX=1-nearX,farZ=2-nearZ;
  const A=nearZ+farX,J=nearZ+nearX,K=farZ+nearX;
  const projectMid=pts=>mid(pts[A],pts[K]);
  const capPoint=Math.abs(se)>.115?projectMid(top):mid(top[A],top[J]);
  const wide=Math.abs(ca)>=Math.abs(sa);
  const baseEdge=wide?[bottom[A],bottom[J]]:[bottom[J],bottom[K]];
  const roofEdge=wide?[top[A],top[J]]:[top[J],top[K]];
  const topDir=se>=0?1:-1;
  bodyHit('height',topDir,capPoint,[0,-topDir*k*ce],'Высота',roofEdge,[top[A],top[J],top[K],top[farZ+farX]],true);
  bodyHit('height',-topDir,mid(...baseEdge),[0,topDir*k*ce],'Высота',baseEdge);
  // Upper and lower rims remain targetable at grazing angles.
  for(const [ps,side] of [[top,topDir],[bottom,-topDir]]){
   bodyHit('height',side,null,[0,-side*k*ce],'Высота',wide?[ps[J],ps[K]]:[ps[A],ps[J]])
  }
  const posX=right?1:-1,posZ=front?-1:1;
  const axisW=[ca*k,sa*se*k],axisG=[sa*k,-ca*se*k];
  const side=(key,sign,i,axis,other,tip,allow)=>{
   const edge=[points[i],topL[i]];
   bodyHit(key,sign,mid(...edge),axis.map(f=>sign*f),tip,edge,
    [points[i],points[other],topL[other],topL[i]],allow)
  };
  // At a head-on view the far plane is hidden. Use both outer vertical edges
  // for the dimension that is visible, and the labelled handle for the third.
  if(Math.abs(sa)<.22){
   side('w',-posX,A,axisW,J,'Ширина',false);side('w',posX,J,axisW,A,'Ширина',false)
  }else if(Math.abs(ca)<.22){
   side('g',posZ,J,axisG,K,'Глубина',false);side('g',-posZ,K,axisG,J,'Глубина',false)
  }else{
   side('w',-posX,A,axisW,J,'Ширина',false);
   side('g',-posZ,K,axisG,J,'Глубина',false);
   bodyHit('w',posX,null,axisW.map(v=>posX*v),'Ширина',null,[points[J],points[K],topL[K],topL[J]],true);
   bodyHit('g',posZ,null,axisG.map(v=>posZ*v),'Глубина',null,[points[A],points[J],topL[J],topL[A]],true)
  }
  if(x.mounted&&front){
   const center=proj(face(h,0));
   const along=[sa*si*k,-k*(co*ce+ca*si*se)];
   if(Math.hypot(...along)>k*.12){
    const R0=R*.78;
    // Invert the projected plane of the cone, so a click beside an
    // almost edge-on driver cannot pick up a much larger circular hit area.
    const delta=axisW[0]*along[1]-axisW[1]*along[0];
    if(Math.abs(delta)>k*k*.12)driverHit=([u,v])=>{
     const dx=u-center[0],dy=v-center[1];
     if(shape?Frame29.hit(shape,(dx*along[1]-dy*along[0])/delta,(dx*axisW[1]-dy*axisW[0])/delta):
       Math.hypot(dx*along[1]-dy*along[0],dy*axisW[0]-dx*axisW[1])<=R0*Math.abs(delta))
      return {key:'h',dir:along,tip:'Центр по панели от низа'}
    }
   }
  }

 }
 function update(){
  if(!id&&!dead)id=requestAnimationFrame(render)
 }
 const xy=e=>{let r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
 function hit([u,v],touch=false){
  const dist=p=>Math.hypot(p[0]-u,p[1]-v);
  const edgeDistance=([l,r])=>{
   const dx=r[0]-l[0],dy=r[1]-l[1],pos=cl(((u-l[0])*dx+(v-l[1])*dy)/(dx*dx+dy*dy||1),0,1);
   return dist([l[0]+pos*dx,l[1]+pos*dy])
  };
  const inside=q=>{
   let pos=false,neg=false;
   for(let j=0;j<4;j++){
    const a=q[j],b=q[(j+1)%4],z=(u-a[0])*(b[1]-a[1])-(v-a[1])*(b[0]-a[0]);
    if(z>1e-5)pos=true;else if(z<-1e-5)neg=true
   }
   return pos!==neg
  };
  const boxes=handles.find(m=>Math.abs(m.u-u)<=m.len/2+3&&Math.abs(m.v-v)<=m.h/2+3);
  if(boxes)return boxes;
  const nearPoint=surfaces.filter(m=>m.pt&&dist(m.pt)<(touch?20:12)).sort((a,b)=>dist(a.pt)-dist(b.pt))[0];
  const guide=handles.find(m=>!['height','w','g'].includes(m.key)&&dist(m.pt)<(touch?13:9));
  if(nearPoint||guide)return nearPoint||guide;
  const rim=surfaces.filter(m=>m.edge&&edgeDistance(m.edge)<(touch?12:7)).sort((a,b)=>edgeDistance(a.edge)-edgeDistance(b.edge))[0];
  if(rim)return rim;
  const cap=surfaces.find(m=>m.key==='height'&&m.quad&&inside(m.quad));
  if(cap)return cap;
  const cone=driverHit?.([u,v]);if(cone)return cone;
  return surfaces.find(m=>m.whole&&m.quad&&inside(m.quad))
 }
 const cursor=h=>!h?'grab':Math.abs(h.dir[0])>Math.abs(h.dir[1])?'ew-resize':'ns-resize';
 function down(e){
  if(e.button!==0||drag||!a)return;
  const [u,v]=xy(e),m=hit([u,v],e.pointerType==='touch');canvas.setPointerCapture(e.pointerId);e.preventDefault();
  drag={u:e.clientX,v:e.clientY,id:e.pointerId,az,el,key:m?.key,dir:m?.dir,sign:m?.sign,scale:m?scale:0};
  canvas.style.cursor=m?cursor(m):'grabbing';
  if(m){
   drag.val=m.key==='height'?x.H:a[m.key];drag.last=drag.val;
   onEdit({[m.key]:drag.val},'start')
  }
  update()
 }
 const bounds={height:[95,3000],...Object.fromEntries(Object.entries(noFields26()).map(([k,row])=>[k,row.slice(1)]))};
 function move(e){
  let [u,v]=xy(e);
  if(!drag){
   const m=hit([u,v]);if((m?.key||'')!==hot){hot=m?.key||'';canvas.title=m?m.tip+' · тяните для изменения':'Вращение мышью · масштаб колесом';canvas.style.cursor=cursor(m);update()}return
  }
  if(e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.u,dy=e.clientY-drag.v,j=drag.key;
  if(j){
   if(dx===0&&dy===0&&drag.last===drag.val)return;
   const [sx,sy]=drag.dir,speed=e.shiftKey?.2:1,step=j==='angle'||e.shiftKey?10:1;
   let val=cl(Math.round((drag.val+Math.round(speed*(dx*sx+dy*sy)/Math.max(sx*sx+sy*sy,1e-10)*step)/step)*10)/10,...bounds[j]);
   if(snap29&&!e.shiftKey){
    const target=j==='c'?x.H/2:j==='f'?x.H/2:j==='w'?x.g:j==='g'?x.w:j==='angle'?Math.round(val/5)*5:null;
    if(target&&Math.abs(val-target)<(j==='angle'?.32:4))val=+target.toFixed(1)
   }
   if(drag.last!==val){drag.last=val;onEdit({[j]:val},'move')}
  }else{
   az=drag.az+dx*.009;el=cl(drag.el+dy*.008,-1.23,1.23)
  }
  update()
 }
 function end(e){
  if(!drag||drag.id!==e.pointerId)return;
  const d=drag;drag=null;hot='';canvas.style.cursor='grab';
  if(d.key)onEdit({[d.key]:d.last},e.type==='pointerup'?'end':'cancel');
  update()
 }
 function wheel(e){
  if(drag)return;
  e.preventDefault();zoom=cl(zoom*Math.exp(-e.deltaY*.0012),.46,3.8);update()
 }
 const cancel=e=>{
  if(!drag||e.key!=='Escape')return;
  const pointerId=drag.id;end({type:'cancel',pointerId});
  if(canvas.hasPointerCapture(pointerId))canvas.releasePointerCapture(pointerId);
  e.preventDefault()
 };
 if(still){
  t=still.project;a=t.nosov26;x=still.x;
  zoom=1;panX=panY=0;show29=false;
  return (u,v,open)=>{az=u;el=v;section=open;render()}
 }
 document.addEventListener('keydown',cancel);
 const events={pointerdown:down,pointermove:move,pointerup:end,pointercancel:end,lostpointercapture:end,wheel,pointerleave:()=>{if(!drag){hot='';update()}}};
 for(let [k,f] of Object.entries(events))canvas.addEventListener(k,f,{passive:false});
 const ro=new ResizeObserver(update);ro.observe(canvas);canvas.style.cursor='grab';
 return {getCamera(){return {az,el,zoom,panX,panY}},tool(k){
  if(k==='dims'){show29=!show29;spread29=false}
  if(k==='magnet')snap29=!snap29;
  if(k==='explode')spread29=!spread29;
  if(k==='xray'){section=!section;spread29=false}
  if(k==='resetCam'){az=.88;el=.19;zoom=1;panX=panY=0}
  if(Array.isArray(k)){[az,el]=k;zoom=1;panX=panY=0}
  update();return {dims:show29&&!spread29,explode:spread29,xray:section,magnet:snap29}
 },draw(T,A,X){t=T;a=A;x=X;update()},cut(){section=!section;update();return section},get section(){return section},reset(){az=.88;el=.19;zoom=1;panX=panY=0;update()},destroy(){dead=true;cancelAnimationFrame(id);ro.disconnect();document.removeEventListener('keydown',cancel);for(let [k,f] of Object.entries(events))canvas.removeEventListener(k,f)}}
}

function hearCurve27(t,x){
 if(!t||!x||x.mounted===false||!Array.isArray(x.issues)||!(x.area>0))return null;
 const blocked=x.issues.filter(msg=>!msg.startsWith('Малое сечение.'));
 if(blocked.length)return null;
 const hi=t.hp||0,lo=t.lp||0,orders={hpOrder:t.hpOrder??2,lpOrder:t.lpOrder??2};
 if(!Number.isFinite(hi+lo)||hi<0||lo<0||(lo>0&&hi>=lo))return null;
 // Keep snapshots independent of later edits to project fields.
 const wave=noWave26({...t},{...x,issues:blocked},TsBench.air(t),32);
 if(!wave)return null;
 function sample(f){
  const z=wave.sample(f);
  let mag=1,phi=z.phase*Math.PI/180;
  if(orders.hpOrder!==2||orders.lpOrder!==2){
   const h=TransducerSI.stimulus(f,hi,lo,orders);
   mag=TransducerSI.amp(h);phi+=TransducerSI.arg(h)
  }else{
  if(hi>0){
   const u=f/hi;
   mag/=Math.hypot(1,1/(u*u));
   phi+=Math.PI-Math.atan2(Math.SQRT2*u,1-u*u)
  }
  if(lo>0){
   const u=f/lo;
   mag/=Math.hypot(1,u*u);
   phi-=Math.atan2(Math.SQRT2*u,1-u*u)
  }
  }
  const phase=Math.atan2(Math.sin(phi),Math.cos(phi))*180/Math.PI;
  const gain=20*Math.log10(Math.max(1e-14,mag));
  return {f,db:z.db+gain,relative:z.relative+gain,z:z.z,power:z.power*mag*mag,mm:z.mm*mag,phase}
 }
 return {limit:wave.limit,sample}
}
function hearSource27(){
 const {t,a,x}=hearState27;
 if(t?.lp>0&&t.hp>=t.lp)throw Error('Проверьте срезы в настройках сигнала.');
 const curve=hearCurve27(t,x);
 if(!curve)throw Error(x?.issues?.[0]||'Проверьте размеры и параметры динамика.');
 const maxHz=curve.limit;
 if(maxHz<35)throw Error('Полоса расчёта слишком узкая для прослушивания.');
 const n=Math.max(150,Math.ceil((maxHz-10)*2));
 let excursion=0;
 const rows=Array.from({length:n+1},(_,i)=>{
  const {f,db,mm,phase}=curve.sample(10+(maxHz-10)*i/n);
  excursion=Math.max(excursion,mm);
  return {f,spl:db,phase}
 });
 const notes=[];
 if(x.area<x.target-1e-6)notes.push('Проход меньше ориентира Носова. Только оценка малого сигнала.');
 if(t.xmax>0&&excursion>t.xmax)notes.push('Расчётный синус при '+fmt(t.volts,2)+' В выходит за Xmax.');
 return {
  title:'Носов · '+fmt(a.angle,1)+'° · до '+fmt(maxHz,0)+' Гц',
  fix:notes.join(' '),
  spec:{rows,refDb:90+20*Math.log10(t.volts/2.83),maxHz,hp:t.hp||0,lp:t.lp||0}
 }
}
function hearOpen27(t=p,a=t.nosov26,x=a&&noGeo26(t,a)){
 const host=$('orthoAudio27');
 if(!host||!hearBridge27)return;
 if(hearState27){
  if(!host.contains(hearBridge27.root))host.append(hearBridge27.root);
  hearRefresh27(t,a,x);return
 }
 hearState27={t:{...t},a:{...a},x};hearBridge27.start(host)
}
function hearRefresh27(t,a,x){
 if(!hearState27)return;
 Object.assign(hearState27,{t:{...t},a:{...a},x});
 hearBridge27.refresh()
}
function hearStop27(){
 if(!hearState27)return;
 hearState27=null;hearBridge27.stop()
}
function openPr24(){
 const ds=prFields24(),saved=p.pr24,net=!p.horn&&!p.bp22&&!p.fold&&!p.vent&&result?.net>0?+result.net.toFixed(3):null;
 const initial=saved||{n:1,vb:net??40,sd:500,m:80,cms:1,q:4,add:20,x:0,ql:p.ql,u:p.volts,r:p.dist};
 const el=k=>$('rad24_'+k);
 const inp=(k,[t,unit,lo,hi],v)=>'<label>'+esc(t)+(unit?', '+unit:'')+'<input autocomplete="off" type="number" step="'+(k==='n'?'1':'any')+'" min="'+lo+'" max="'+hi+'" id="rad24_'+k+'" value="'+v+'"></label>';
 modal('Пассивный излучатель · сравнение с ЗЯ',
 '<section class="iris24" id="prLab24"><b>'+esc(p.name)+' · одна активная головка</b>'+
 '<p>Самостоятельный расчёт по T/S из проекта. '+(saved?'Открыты сохранённые настройки.':'Параметры ПИ приведены для примера. Замените их паспортными.')+' Укажите объём воздуха после вычета всех деталей, включая ПИ. Расчёт не меняет 3D, раскрой, прослушивание и основную АЧХ.</p>'+
 '<div class="i24grid">'+Object.entries(ds).map(([k,a])=>inp(k,a,initial[k])).join('')+'</div>'+
 '<div class="i24row">'+inp('target',['Цель Fb','Гц',1,500],35)+'<button class="outline" type="button" id="rad24_mass">Подобрать груз</button>'+(net?'<button class="outline" type="button" id="rad24_box">Vb из ЗЯ</button>':'')+'<span id="rad24_help" role="status"></span></div>'+
 '<p class="bad" role="alert" id="rad24_err"></p>'+
 '<div id="rad24_results"><div class="i24row"><strong id="rad24_summary"></strong><select id="rad24_chart" aria-label="График"><option value="db">АЧХ · дБ SPL</option><option value="xd">Ход · мм, пик</option><option value="z">Импеданс · Ом</option></select></div>'+
 '<div id="rad24_graph"></div><div class="i24row" id="rad24_legend"></div>'+
 '<label class="i24row"><b id="rad24_at"></b><input type="range" min="0" max="480" step="1" value="266" id="rad24_freq"></label><p id="rad24_read"></p><p id="rad24_limit"></p></div>'+
 '<details><summary>Как читать результат и что не учитывается</summary>'+
 '<p>Цветная кривая показывает сумму комплексных давлений динамика и одинаковых ПИ с равными путями до слушателя. Пунктир показывает тот же Vb с заглушёнными ПИ при том же напряжении и проводимости утечки. Ход дан для каждой мембраны от центра до пика. Нулевой Xmax отключает проверку.</p>'+
 '<p>Чем тяжелее груз, тем ниже Fb. Учитывается упругость подвеса ПИ, поэтому ниже рабочего диапазона возможен глубокий провал около собственного резонанса ПИ. Fb — частота системы ПИ и воздуха при неподвижной активной головке. Это не обязательно максимум SPL.</p>'+
 '<p>Модель малого сигнала в полупространстве, точечные источники, дальнее поле. График 5–200 Гц применим там, где размеры корпуса и мембран малы относительно длины волны. Параметры из проекта — Fs, Qes, Qms, Re, постоянная Le, Vas, Sd, Rs и скорость звука. Используется одна головка без нагрева, фильтров, эквализации, комнаты, наполнителя и нелинейностей. Внешнее излучение утечки не учитывается. Для большого хода результат ориентировочный.</p>'+
 '<p>Cab = Vb/(ρc²). M = Mms + груз, Rms = √(Mms/Cms)/Qms без груза. Fb = √((1/Cms + N·Sd²/Cab)/M)/(2π). G = 2π·Fb·Cab/Ql. В формулах используются единицы СИ. Mms включает присоединённый воздух. Сверьте результат с импедансом и ходом реального образца.</p>'+
 '<a target="_blank" rel="noopener noreferrer" href="https://aes2.org/publications/elibrary-page/?id=2739">R. H. Small · Passive-Radiator Loudspeaker Systems ↗</a></details>'+
 '<footer><button id="rad24_csv" class="outline">Скачать CSV</button><button class="primary" id="rad24_save">Сохранить в проект</button></footer></section>');
 const read=()=>cleanPr24(Object.fromEntries(Object.keys(ds).map(k=>[k,el(k).valueAsNumber])));
 const xAt=i=>5*40**(i/480);
 const lab=a=>radiator24(p,a,TsBench.air(p));
 let data,pr,model;
 const col=['#0aa89d','#eb8938','#7996bf'];
 function inspect(){
   if(!data)return;
   const i=+el('freq').value,row=data[i],q=row.cur;
   el('at').textContent=fmt(q.f,1)+' Гц';
   el('cursor').setAttribute('x1',50+640*i/480);el('cursor').setAttribute('x2',50+640*i/480);
   el('read').textContent=fmt(q.db)+' дБ SPL · ЗЯ '+fmt(row.old.db)+' дБ · Δ '+fmt(q.db-row.old.db)+' дБ · Динамик '+fmt(q.xd,2)+' мм · ПИ '+fmt(q.xp,2)+' мм · |Z| '+fmt(q.z,2)+' Ом · Фаза '+fmt(q.phase,0)+'°'
 }
 function draw(){
  data=null;el('results').hidden=true;el('save').disabled=el('csv').disabled=true;el('err').textContent='';
  try{
   pr=read();model=lab(pr);
   data=Array.from({length:481},(_,i)=>({cur:model.point(xAt(i)),old:model.point(xAt(i),0)}));
   const key=el('chart').value,move=key==='xd';
   const curves=move?[['Динамик',0,r=>r.cur.xd],['Каждый ПИ',1,r=>r.cur.xp],['Динамик в ЗЯ',2,r=>r.old.xd]]:[['С ПИ',0,r=>r.cur[key]],['ЗЯ',2,r=>r.old[key]]];
   const vals=curves.flatMap(c=>data.map(c[2])),top=Math.max(...vals),lo=key==='db'?Math.floor(Math.min(...vals)/5)*5:0,hi=Math.max(lo+.01,key==='db'?Math.ceil(top/5)*5:top*1.08);
   if(!Number.isFinite(top))throw Error('Проверьте параметры динамика и ПИ.');
   const x=f=>50+640*Math.log(f/5)/Math.log(40),y=v=>185-166*(v-lo)/(hi-lo);
   let g='<svg role="img" aria-label="Частотные кривые ПИ и закрытого ящика" viewBox="0 0 720 215" fill="currentColor" style="width:100%;display:block;font-size:12px;touch-action:pan-y">';
   for(let j=0;j<=4;j++){const v=lo+j*(hi-lo)/4;g+='<path d="M50 '+y(v)+'h640" stroke="currentColor" opacity=".17"/><text x="44" y="'+(y(v)+4)+'" text-anchor="end">'+fmt(v,hi-lo>10?0:2)+'</text>'}
   for(const f of [5,10,20,30,40,60,80,100,150,200])g+='<path d="M'+x(f)+' 19v166" stroke="currentColor" opacity=".12"/><text x="'+x(f)+'" y="204" text-anchor="middle">'+f+'</text>';
   for(const [,j,fn] of curves.slice().reverse())g+='<polyline stroke="'+col[j]+'" stroke-width="2.5" '+(j===2?'stroke-dasharray="6 4"':'')+' fill="none" points="'+data.map(r=>x(r.cur.f).toFixed(2)+','+y(fn(r)).toFixed(2)).join(' ')+'"/>';
   if(model.fb>=5&&model.fb<=200)g+='<path stroke="#0aa89d" stroke-dasharray="2 3" d="M'+x(model.fb)+' 18v167"/><text x="'+x(model.fb)+'" y="13" text-anchor="middle">Fb</text>';
   el('graph').innerHTML=g+'<line id="rad24_cursor" y1="18" y2="185" stroke="currentColor" opacity=".6"/></svg>';
   el('legend').innerHTML=curves.map(([name,j])=>'<span><b style="color:'+col[j]+'">'+(j===2?'┄┄':'━━')+'</b> '+name+'</span>').join('')+'<span>Гц →</span>';
   el('summary').textContent='Настройка Fb '+fmt(model.fb)+' Гц · ПИ на воздухе '+fmt(model.fp)+' Гц';
   let warning=false;
   const note=(k,limit,label)=>{const a=data.reduce((a,b)=>a.cur[k]>b.cur[k]?a:b).cur;if(limit>0&&a[k]>limit)warning=true;return label+' '+fmt(a[k],2)+' мм при '+fmt(a.f,1)+' Гц'+(!limit?' (нет Xmax)':a[k]>limit?' — выше Xmax '+fmt(limit)+' мм':'')};
   el('limit').textContent='Максимум на сетке 5–200 Гц. '+note('xd',p.xmax,'Динамик')+'. '+note('xp',pr.x,'ПИ')+'.';
   el('limit').className=warning?'bad':'';
   el('results').hidden=false;el('csv').disabled=el('save').disabled=false;inspect()
  }catch(e){data=null;el('err').textContent=e.message}
 }
 for(const k of Object.keys(ds))el(k).oninput=()=>{el('help').textContent='';draw()};
 el('chart').onchange=draw;el('freq').oninput=inspect;
 el('graph').onpointermove=el('graph').onpointerdown=e=>{
  const b=el('graph').getBoundingClientRect();el('freq').value=Math.round(480*((e.clientX-b.left)/b.width*720-50)/640);inspect()
 };
 el('mass').onclick=()=>{try{
   const a=read(),t=el('target').valueAsNumber;
   if(!Number.isFinite(t)||t<1||t>500)throw Error('Укажите цель от 1 до 500 Гц.');
   const g=lab(a).addFor(t);
   if(g<-.00001)throw Error('Нужен более лёгкий ПИ или другой объём. Снятия всех грузов недостаточно.');
   if(g>50000)throw Error('Требуемый груз вне диапазона.');
   el('add').value=+Math.max(0,g).toFixed(3);draw();el('help').textContent='На каждый ПИ '+fmt(Math.max(0,g),2)+' г. Уточните допустимую массу.'
  }catch(e){el('help').textContent=e.message}};
 if(net)el('box').onclick=()=>{el('vb').value=net;el('help').textContent='Вычтите дополнительно объём ПИ.';draw()};
 el('csv').onclick=()=>{if(data)download('IRIS-24-PI.csv','\ufeffHz;SPL_PR_dB;SPL_closed_dB;Xdriver_peak_mm;Xpr_each_peak_mm;Xclosed_peak_mm;Z_ohm;Zclosed_ohm;phase_deg;power_W\r\n'+data.map(({cur:a,old:b})=>[a.f,a.db,b.db,a.xd,a.xp,b.xd,a.z,b.z,a.phase,a.watt].map(x=>x.toFixed(5).replace('.',',')).join(';')).join('\r\n'),'text/csv;charset=utf-8')};
 el('save').onclick=()=>{if(!data)return;const a=read();remember();p={...p,pr24:a};render();$('dialog').close();notify('Настройки ПИ сохранены в проекте. Откройте расчёт ПИ для просмотра АЧХ.')};
 draw()
}

