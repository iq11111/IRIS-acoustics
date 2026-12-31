 $('tsEmpty').onclick=()=>{load({},'Мой динамик');$('ts_re').focus()};
 $('tsBack').onclick=()=>done?done(null):$('dialog').close();
 for(const node of all('#tsMeter [data-ts]')){node.oninput=update;node.onfocus=()=>node.select()}
 $('tsApply').onclick=()=>{
  update();
  if(!state){
   if(partial29&&!$('tsApply').disabled){
    const raw={};
    for(const k of Object.keys(defs)){
     const v=$('ts_'+k).value.trim();
     if(v)raw[k]=Number(v.replace(',','.'))
    }
    partial29(raw,getX29(),coil29,$('tsName').value.trim())
   }
   return
  }
  const q={...d,...state.params,tsData:state.record,name:$('tsName').value.trim().slice(0,150)||'Мой замер',source:'Замер T/S'};
  if(d.tsData?.fromZ9&&!d.tsData.inactive&&!newDriver&&JSON.stringify(state.record.raw)===JSON.stringify(d.tsData.raw)&&JSON.stringify(state.record.choices)===JSON.stringify(d.tsData.choices))q.tsData=d.tsData;
  if(newDriver){
   const de=Math.sqrt(q.sd*400/Math.PI);
   Object.assign(q,{...motorDefaults(),...resetExtra14(d),zTrace9:null,surround:'unknown',coneMaterial:'unknown',xmax:0,pe:0,diam:clamp(Math.ceil(de*1.22),20,1300),driverDepth:clamp(Math.ceil(de*.62),5,1000),
    cut:0,disp:0,refVolume:-1,flange:6,dims:null,thermal:'cold',measureTemp:20,coilTemp:20,hotRe:0,gapA:0,gapB:0,reA:0,reB:0,
    mount:'front',isobaric:'single',isoGap:40,ventDia:0,ventMin:0,est:'Габариты оценены по Sd. Укажите размеры, вытеснение, Xmax, Pe и температуру замера.'})
  }
  q.xmax=getX29();
  if(coil29&&coil29.appliedXmax!==q.xmax)delete coil29.appliedXmax;
  q.coil14=coil29;
  try{syncDriverVolume(q)}catch(e){$('tsFileError').textContent=e.message;return}
  if(done){done(q);return}
  const oldSize=q.nosov26;tab='speaker';sheet='model';replace(q);if(p!==q)return;
  $('dialog').close();if(oldSize===q.nosov26)notify('Замер применён. Проверьте монтаж и ограничения динамика.')
 };
 if(imported)load(imported,d.name||'Мой динамик',false);
 else load(d.tsData&&!d.tsData.inactive?d.tsData.raw:fromBase(),d.name,false);
 $('dialog').scrollTop=0
}

;// Driver controls. Keep the four panels in the same form so dependent controls stay in sync.
let driverTab9='ts';
function initDriver9(){
 $('openDriver9').onclick=()=>openDriver9('ts');
 for(const id of ['model3d','fold3d'])$(id).risDriverClick=()=>openDriver9('ts');
/*@iris:room*/ $('roomBtn9').onclick=()=>{
  if(!result&&!p.ortho27)return notify('Проверьте геометрию короба перед расчётом комнаты.');
  try{openRoom9()}catch(e){notify(e.message)}
 };
/*@iris:end*/ const fitBtn=document.createElement('button');fitBtn.id='zGraph9';fitBtn.className='outline';fitBtn.textContent='Кривая REW';fitBtn.title='Загрузить полную кривую импеданса или проверить параметры';
 $('measure').after(fitBtn);fitBtn.onclick=()=>openCurve9(p);
}
function roomReference9(){
 if(DW29.sidePair(p))throw Error('Для боковой пары недоступен фронтальный эталон среды / Front room reference unavailable for a side pair.');
 const q={...p,dist:1,angle:0};
 return solveModel(working(q,ventClearance(q)),projectLine(q))
}
function openDriver9(section){
 driverTab9=section;changeTab('speaker');syncSimple();
 $('tabs').scrollIntoView({block:'nearest'})
}
function getEstimates9(q){
 const labels=String(q.est||'').match(/^Проверьте оценки:?\s*(.+?)\.?$/)?.[1];
 if(!labels)return [];
 return labels.split(/,\s*/).map(s=>s===fields.depth[0]?fields.driverDepth[0]:s)
}
function resolveEstimate9(q,key){
 const pending=getEstimates9(q);if(!pending.length)return;
 const left=pending.filter(s=>s!==fields[key][0]);
 if(left.length!==pending.length)q.est=left.length?'Проверьте оценки: '+left.join(', ')+'.':'Размеры уточнены вручную.'
}
function migrateEstimate9(q,data){
 // v8 stored "Глубина" for a generated G but only removed "Глубина G" on edit.
 // Only expire an old hint when the generator no longer matches an edited value.
 if(!/^Проверьте оценки:? /.test(q.est))return;
 const pending=getEstimates9(q);
 if(!pending.length)return;
 const old=/Глубина(?=,|\.|$)/.test(q.est)&&data.surround===undefined;
 q.est='Проверьте оценки: '+pending.join(', ')+'.';
 if(old&&q.source==='Вручную'&&q.driverDepth!==Math.ceil(Math.sqrt(q.sd*400/Math.PI)*.62))resolveEstimate9(q,'driverDepth')
}
function paintEstimates9(){
 if($('xmaxSource14'))$('xmaxSource14').textContent=p.xmax>0&&p.xmax===p.coil14?.appliedXmax?'Сейчас указан геометрический запас. Уточните по измерению.':'';
 if(!$('est9'))return;
 const host=$('est9'),est=getEstimates9(p);
 const key=JSON.stringify([p.est,p.driverDepth,p.diam,p.cut,p.disp]);
 if(host.dataset.eq===key)return;
 host.dataset.eq=key;
 host.innerHTML=est.length?'<div class="warn">Уточните размеры, рассчитанные по умолчанию. Измените значение или подтвердите его.</div>'+['driverDepth','diam','disp','cut'].filter(k=>est.includes(fields[k][0])).map(k=>'<button class="outline full" data-confirm9="'+k+'">'+fields[k][0]+' '+fmt(p[k],k==='disp'?3:1)+' '+fields[k][1]+' · Подтвердить</button>').join(''):'<p>'+esc(p.est)+'</p>';
 for(const b of host.querySelectorAll('button'))b.onclick=()=>{
  const q={...p};resolveEstimate9(q,b.dataset.confirm9);replace(q)
 }
}
function section9(k){
 driverTab9=k;
 for(const el of all('#driverNav9 button')){const active=el.dataset.mode===k;el.classList.toggle('isOn',active);el.setAttribute('aria-pressed',active)}
 for(const el of all('#driverPanels9>section'))el.hidden=el.dataset.pane!==k;
 if(k==='size')updateDriverBadge()
}
function driverPane9(){
 const modes=[['ts','Тиля — Смолла','M3 19V5m0 14h18M6 14l3-6 4 7 3-5 5-4'],['size','Размеры','M3 16L16 3l5 5L8 21zM7 12l2 2m1-5 3 3m0-6 2 2'],['materials','Материалы','M3 5v8a9 9 0 0 0 18 0V5h-5v8a4 4 0 0 1-8 0V5zM3 9h5m8 0h5'],['cool','Охлаждение','M10 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M13 17v-6m6-5h3m-3 5h3']];
 const nav=modes.map(([k,label,d])=>'<button id="s9_'+k+'" data-mode="'+k+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'+label+'</button>').join('');
 const panel=(k,s)=>'<section hidden data-pane="'+k+'">'+s+'</section>';
 return '<div id="driverPanels9"><nav id="driverNav9" aria-label="Динамик">'+nav+'</nav>'+
 panel('ts',group('Параметры Тиля — Смолла',grid('fs vas qes qms re le sd xmax pe')+'<p id="derived"></p><div id="tsStatus"></div><button id="tsOpen" class="outline full">Ввести все параметры</button><button class="outline full" id="xmax14">Рассчитать Xmax</button><small id="xmaxSource14"></small><p>Данные одной головки. Нулевые Xmax и Pe отключают проверку пределов.</p>'))+
 panel('size','<button type="button" id="frameButton29" class="outline full">Форма динамика</button><button id="driverDims" class="primary full">Размеры и вытеснение · A–G</button><div id="driverVolume"></div><button class="outline full" id="profileOpen15">Профиль диффузора и объём</button><button class="outline full" id="airOpen15">Sd, ход и перемещение воздуха</button><button class="outline full" id="size14">Катушка и фланец</button><button class="outline full" id="mass14">Масса и крепление</button>'+group('Установка',mountControls(p,'')+grid((p.contour29?'driverDepth disp flange':'diam driverDepth cut disp flange')+(isPair(p)?' isoGap':''))+'<p>Глубина G измеряется от опорной поверхности фланца до задней точки магнита.</p><div id="est9"></div>'))+
 panel('materials',group('Диффузор и подвес','<div class="motor8">'+seatSelector('cone9','Материал диффузора',p.coneMaterial,{unknown:'Не указан',paper:'Целлюлоза',heavy:'Плотный · сабвуфер',poly:'Полипропилен',metal:'Металл',carbon:'Карбон'})+seatSelector('basket29','Корзина',p.dims?.basket||p.basket29||'stamped',{stamped:'Штампованная',cast:'Литая'})+seatSelector('surround9','Профиль подвеса',p.surround,{unknown:'Не указан',single:'Одноволновой',double:'Двухволновой'})+'</div><p id="heavyCone29" '+(p.coneMaterial==='heavy'?'':'hidden')+'>Рельефное покрытие и мелкое плетение колпачка. Фактура меняет только вид. Состав и толщину уточните по паспорту.</p><p>Форма и цвет меняются в 3D. Влияние собранного подвеса уже входит в измеренные T/S.</p><button class="outline full" id="compareCms9">Сравнить подвесы по Cms</button>')+group('Магнитная система',motorControls(p)))+
 panel('cool','<button id="heat14" class="outline full">Нагрев и остывание во времени</button>'+coolingEditor())+'</div>'
}
function bindPane9(){
 for(const b of all('#driverNav9 button'))b.onclick=()=>{section9(b.dataset.mode);view.cool=b.dataset.mode==='cool';display()};
 $('basket29').onchange=e=>{
  const basket=e.target.value;
  replace(p.dims?{...p,dims:{...p.dims,basket}}:{...p,basket29:basket})
 };
 $('cone9').onchange=e=>replace({...p,coneMaterial:e.target.value});
 $('surround9').onchange=e=>replace({...p,surround:e.target.value});
 $('xmax14').onclick=$('size14').onclick=()=>openCoil14('size');
 $('mass14').onclick=()=>openFlex13('mass');
 $('frameButton29').onclick=FrameEditor29.open;
 if(p.contour29){
  $('frameButton29').textContent=FrameEditor29.label(p.contour29.frame)+' · '+FrameEditor29.sizes(p.contour29.frame)+' · '+fmt(p.contour29.angle,1)+'°';
  $('driverDims').hidden=$('profileOpen15').hidden=$('airOpen15').hidden=true
 }
 $('profileOpen15').onclick=()=>openProfile15(false);
 $('airOpen15').onclick=()=>openProfile15(true);
 $('heat14').onclick=()=>openCoil14('heat');

 $('compareCms9').onclick=compareCms9;
 paintEstimates9();section9(driverTab9)
}
function compareCms9(){
 if(!result)return notify('Для сравнения нужен действующий расчёт короба.');
 const C=1000*(p.vas/1000)/(TsBench.air(p)*p.speed**2*(p.sd/1e4)**2);
 modal('Как подвес меняет АЧХ','<p>Число волн влияет на деформацию подвеса. Для расчёта в малом сигнале важна измеренная податливость всей подвижной системы, включая центрирующую шайбу.</p><div class="grid"><label class="field">Исходная Cms<div class="entry"><input disabled value="'+fmt(C,5)+'"><span>мм/Н</span></div></label><label class="field">Другая Cms<div class="entry"><input type="number" step="any" min="0.000001" id="cmsNext9" value="'+Number(C.toPrecision(8))+'"><span>мм/Н</span></div></label></div><div class="motorReadout" id="cmsResult9"></div><p>Здесь меняется только гибкость. Сохраняются масса, Rms, Bℓ, Sd и сопротивление. При замене всего диффузора используйте новый замер. Нелинейность жёсткости на большом ходе требует Kms(x).</p><p><a target="_blank" rel="noopener" href="https://www.klippel.de/fileadmin/klippel/Files/News/Klippel_Tutorial_Hot_and_Nonlinear_2011.pdf#page=31">KLIPPEL · геометрия подвеса и жёсткость</a></p><button id="cmsOverlay9" class="primary full">Сравнить на графике SPL</button>');
 function recalc(){
  const k=$('cmsNext9').valueAsNumber/C,a=Math.sqrt(k);
  const q={...p,vas:p.vas*k,fs:p.fs/a,qes:p.qes/a,qms:p.qms/a};
  const ok=['fs','qes','qms','vas'].every(k=>valid(k,q[k]))&&k>0;
  $('cmsOverlay9').disabled=!ok;
  $('cmsResult9').innerHTML=ok?['fs','vas','qes','qms'].map(k=>'<div>'+fields[k][0]+' <b>'+fmt(p[k],3)+' → '+fmt(q[k],3)+'</b></div>').join(''):'Проверьте податливость.';
  if(ok)$('cmsOverlay9').onclick=()=>{
   let r;try{r=solveModel(working(q),projectLine(q))}catch{}
   if(!r)return notify('Проверьте данные подвеса.');
   ref={p:q,r};$('compare').textContent='Снять сравнение';$('compare').classList.add('on');$('keyOld').hidden=false;
   $('keyOld').textContent='Другая Cms · '+fmt(k*C,5)+' мм/Н';$('keyOld').title='Сравнение податливости';
   $('dialog').close();updateThermalDelta();setCurve('spl');$('graph').scrollIntoView({block:'center'})
  }
 }
 $('cmsNext9').oninput=recalc;recalc()
}

;// Raw, full-resolution traces are used for estimation and CSV. Only a plot cache
// is carried in the project JSON so drag history and local storage stay bounded.
function validTrace9(v){return CurveRecord9.valid(v)}
const zFiles9=new WeakMap();
function openCurve9(d,done=null,imported=null){
 const box=!done&&d===p&&result?.rows;
 const memo=d.zTrace9,trace=imported||(memo&&zFiles9.get(memo))||memo;
 let pts=trace?.pts||[],name=trace?.name||'',total=trace?.total||pts.length,mode=box&&trace?.mode==='box'?'box':'free';
 let fit=null,proposed=null,active=[],point=null,kind='ohm',frame=0,job=0,ready=false;
 const fmtN=(n,i=2)=>Number.isFinite(n)?fmt(n,i):'—';
 const modeBtn=(id,label)=>'<button type="button" id="'+id+'">'+label+'</button>';
 modal('Кривая импеданса · REW','<div id="zLab9">'+
 '<div class="zTools"><button class="primary" id="zRead9">Открыть TXT, CSV или ZMA</button><input id="zFile9" type="file" accept=".txt,.zma,.csv,.dat" hidden><span id="zName9"></span><nav class="seg">'+modeBtn('zFree9','В воздухе')+(box?modeBtn('zBox9','В коробе'):'')+'</nav></div>'+
 '<div id="zEmpty9"><b>Перетащите файл замера сюда</b><p>В REW выберите одну кривую импеданса. Откройте File → Export → Export measurement as text. Укажите полный диапазон, исходное разрешение, без сглаживания. Удобный разделитель — Tab.</p><p>Столбцы идут в порядке Гц, Ом и, если измеряли, фаза в градусах. При отсутствии заголовков IRIS предполагает те же единицы. Таблицу параметров T/S открывайте через «Все 19 параметров».</p><button id="zDemo9" class="outline">Попробовать на расчётной кривой</button></div>'+
 '<div class="zBody9" id="zBody9" hidden><div class="zPlotCol9"><div class="zLegend9"><span>Замер</span><span id="zBefore9">Расчёт</span><span id="zAfter9">Подгонка</span><nav class="seg">'+modeBtn('zOhm9','Ом')+modeBtn('zAngle9','Фаза')+'</nav></div>'+
 '<div class="zCanvas9"><canvas id="zPlot9" tabindex="0" aria-label="Сравнение импеданса и расхождение. Стрелки выбирают частоту"></canvas></div><div id="zProbe9"></div><div id="zStats9"></div><p id="zTip9"></p></div>'+
 '<div class="zSide9"><strong id="zWho9"></strong><p id="zMode9"></p><div id="zConfig9"><label class="zChoice9"><input type="checkbox" id="zAir9"> Одна головка в воздухе, без добавочной массы</label>'+
 '<div class="grid"><label class="field">От, Гц<div class="entry"><input type="number" step="any" id="zLow9"></div></label><label class="field">До, Гц<div class="entry"><input type="number" step="any" id="zHigh9"></div></label></div>'+
 '<label class="zChoice9"><input type="checkbox" id="zLock9"> Зафиксировать Re '+fmt(d.re,3)+' Ом</label>'+
 '<select aria-label="Опора подвижной системы" id="zMass9"><option value="vas">Сохранить Vas и Sd</option><option value="mms">Сохранить Mms и Sd</option></select>'+
 '<button id="zFit9" class="outline full">Уточнить параметры</button></div><div id="zSummary9"></div></div></div>'+
 '<div id="zError9" role="alert"></div><footer><button id="zBack9">Назад</button><button id="zExport9" class="outline">Отклонения CSV</button><div class="push"></div><button id="zApply9" class="primary">Применить к динамику</button></footer></div>');
 const root=$('zLab9'),plot=$('zPlot9');
 const alive=()=>$('zLab9')===root&&$('dialog').open;
 const code=(el,s)=>$(el).textContent=s;
 if(d.tsData?.bulk&&!d.tsData.inactive)$('zMass9').value='mms';
 let demo=false;
 function resetBounds(min,max){
  if(!pts.length)return;
  $('zLow9').value=min??pts[0][0];$('zHigh9').value=max??pts.at(-1)[0]
 }
 function reset(){
  job++;fit=proposed=null;ready=false;
  $('zApply9').disabled=true;$('zFit9').disabled=!$('zAir9').checked||!pts.length;
  code('zError9','');code('zSummary9','');
  $('zAfter9').hidden=true;code('zBefore9','Расчёт');
 }
 function newTrace(a,fileName,isDemo=false){
  if(!alive())return;
  pts=a;total=pts.length;name=fileName;point=null;demo=isDemo;
  if(demo)mode='free';
  $('zAir9').checked=demo;
  resetBounds();refresh();if(demo)run()
 }
 async function fileRead(file){
  if(!file)return;
  try{
   if(file.size>32000000)throw Error('Максимальный размер файла 32 МБ.');
   const bytes=await file.arrayBuffer();let txt=new TextDecoder().decode(bytes);
   if(txt.includes('�'))txt=new TextDecoder('windows-1251').decode(bytes);
   newTrace(parseZ9(txt),file.name)
  }catch(e){if(alive()){reset();pts=[];name='';total=0;refresh();code('zError9',e.message)}}
 }
 function compute(){
  const arr=[];const useAngle=kind==='phase';
  const baseFit=d.tsData?.fit||null,baseParams={...d,le:d.le||0};
  const beforeOK=['re','fs','qes','qms'].every(k=>Number.isFinite(d[k])&&d[k]>0);
  for(const [f,z,angle] of pts){
   if(useAngle&&angle==null)continue;
   const before=mode==='box'?CurveRecord9.boxAt(box,f):beforeOK?CurveFit9.predict(baseParams,baseFit,f):null;
   if(!before&&(!fit||mode==='box'))continue;
   const after=fit?CurveFit9.predict(fit.params,fit.fit,f):before;
   const val=useAngle?CurveRecord9.wrap(angle):z;
   const pred=after[useAngle?1:0],old=before?.[useAngle?1:0];
   const diff=useAngle?CurveRecord9.wrap(pred-val):pred-val;
   if(Number.isFinite(diff))arr.push({f,val,old,pred,diff})
  }
  active=arr;
  if(!arr.length){
   code('zStats9','Нет общих частот.');code('zProbe9','');code('zTip9','');$('zExport9').disabled=true;point=null;paint();return
  }
  const low=fit?fit.min:arr[0].f,high=fit?fit.max:arr.at(-1).f;
  let peak=null,sq=0,n=0;
  for(const a of arr)if(a.f>=low&&a.f<=high){
   if(!peak||Math.abs(a.diff)>Math.abs(peak.diff))peak=a;
   sq+=a.diff**2;n++
  }
  const unit=useAngle?'°':' Ом';
  $('zExport9').disabled=false;
  const worst=peak||arr[0];
  $('zStats9').innerHTML=n?'<span>Среднекв. ошибка <b>'+fmtN(Math.sqrt(sq/n),3)+unit+'</b></span><button id="zWorst9">Максимум |Δ| <b>'+fmtN(Math.abs(peak.diff),3)+unit+' · '+fmt(peak.f,1)+' Гц</b></button>':'Нет фазы в выбранной полосе.';
  if($('zWorst9'))$('zWorst9').onclick=()=>{point=worst;paint()};
  point=worst;
  code('zTip9',(fit?'Статистика в полосе подгонки. ':'')+'Δ = расчёт − замер. '+(mode==='box'?'В коробе показан импеданс на клеммах в общей полосе 10–1000 Гц. ':'')+(pts.length<total?'В проекте сохранено '+pts.length+' точек из '+total+'. Для новой подгонки исходной кривой загрузите файл повторно.':pts.length>3000?'В JSON сохранятся до 3000 точек для просмотра. Исходный файл нужен для повторной подгонки.':''));
  paint()
 }
 // Cache first / last and both extremes in every screen column for each trace.
 // Keep the full set for picking, fitting, statistics and export.
 let selectX=()=>{},paintCache=null;
 function chartData(rows,W,X,A){
  if(paintCache?.rows===rows&&paintCache.w===W)return paintCache;
  const data={rows,w:W,mx:A?90:1,dm:.001,lines:{}};
  for(const row of rows){
   data.mx=Math.max(data.mx,Math.abs(row.val),Math.abs(row.pred),Math.abs(row.old||0));
   data.dm=Math.max(data.dm,Math.abs(row.diff))
  }
  if(rows.length>W*5){
   for(const k of ['val','pred','old','diff']){
    const line=data.lines[k]=[];
    let column=-1,first,low,high,last;
    function emit(){
     if(!first)return;
     line.push(first);
     for(const pt of low.f<high.f?[low,high]:[high,low])if(pt!==first&&pt!==last&&pt!==line.at(-1))line.push(pt);
     if(last!==first)line.push(last)
    }
    for(const row of rows){
     if(!Number.isFinite(row[k]))continue;
     const x=Math.floor(X(row.f));
     if(x!==column){emit();first=low=high=row;column=x}
     if(row[k]<low[k])low=row;
     if(row[k]>high[k])high=row;
     last=row
    }
    emit()
   }
  }
  return paintCache=data
 }
 function paint(){
  if(!alive()||$('zBody9').hidden)return;
  const W=plot.clientWidth,H=plot.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);
  if(W<100||H<100)return;
  plot.width=W*dpr;plot.height=H*dpr;
  if(!active.length)return;
  const c=plot.getContext('2d'),night=isDark12();c.scale(dpr,dpr);
  const a=active,lo=a[0].f,hi=Math.max(a.at(-1).f,lo*1.001),log=Math.log(hi/lo),X=f=>45+(W-62)*Math.log(f/lo)/log;
  const A=kind==='phase',u=A?'°':' Ом',t=22,b=H*.56,t2=b+36,b2=H-24;
  const {mx,dm,lines}=chartData(a,W,X,A);
  const range=Math.ceil(mx*1.07),Y=v=>A?(t+b)/2-v*(b-t)/2/range:b-v*(b-t)/range;
  const D=v=>(t2+b2)/2-v*(b2-t2)/2/dm*.93;
  const line=(x,y,x2,y2,stroke=(night?'#344558':'#dee6ed'))=>{c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=stroke;c.stroke()};
  const label=(s,x,y,align='left',col=(night?'#b0c3d8':'#52677c'))=>{c.fillStyle=col;c.textAlign=align;c.fillText(s,x,y)};
  c.font='11px Segoe UI, sans-serif';c.lineWidth=1;
  label(A?'Фаза, °':'|Z|, Ом',2,12);label('Δ'+u,2,t2-9);
  if(fit){c.fillStyle='#849ab321';for(const [x,w] of [[45,X(fit.min)-45],[X(fit.max),W-17-X(fit.max)]])if(w>0)for(const [y,h] of [[t,b-t],[t2,b2-t2]])c.fillRect(x,y,w,h)}
  for(let i=0;i<5;i++){
   const v=(A?i/2-1:i/4)*range;
   line(45,Y(v),W-17,Y(v));label(fmt(v,range>16?0:1),39,Y(v)+4,'right')
  }
  for(const j of [-1,0,1]){const v=j*dm;
   line(45,D(v),W-17,D(v),j?(night?'#344558':'#e4e9ef'):'#8ba2b0');label(fmt(v,dm>=10?1:dm>=.1?2:3),39,D(v)+3,'right')
  }
  let lx=-100;
  for(let i=Math.floor(Math.log10(lo));i<=Math.ceil(Math.log10(hi));i++)for(const j of [1,2,3,5,7]){
   const f=j*10**i;if(f<lo||f>hi)continue;const x=X(f);if(x-lx<35||x>W-34)continue;
   lx=x;line(x,t,x,b2,(night?'#344558':'#dce4ec'));label(f>=1e3?+(f/1e3).toFixed(2)+'k':Number(f.toPrecision(3)),x,H-8,'center')
  }
  label('Гц',W-2,H-8,'right');
  function path(k,y,color,dash,width=1.6){
   c.beginPath();c.lineWidth=width;c.setLineDash(dash);c.strokeStyle=color;
   let prev=null;for(const row of lines[k]||a){
    const val=row[k];if(!Number.isFinite(val))continue;
    if(prev===null||(A&&Math.abs(prev-val)>180))c.moveTo(X(row.f),y(val));else c.lineTo(X(row.f),y(val));prev=val
   }
   c.stroke();c.setLineDash([])
  }
  if(fit)path('old',Y,'#869bb3',[4,4]);
  path('val',Y,(night?'#58d8c8':'#007d74'),[],2.8);path('pred',Y,(night?'#ff8b53':'#ec5a20'),[6,3],1.7);
  path('diff',D,(night?'#cda5ff':'#8253ad'),[],1.65);
  if(point){
   const {f,val,pred,diff}=point,x=X(f);
   c.lineWidth=1;line(x,t,x,b2,(night?'#90a9c1':'#506c80'));
   for(const [y,col] of [[Y(val),(night?'#58d8c8':'#007d74')],[Y(pred),(night?'#ff8b53':'#ec5a20')],[D(diff),(night?'#cda5ff':'#8253ad')]]){
    c.beginPath();c.arc(x,y,3.8,0,2*Math.PI);c.fillStyle=col;c.fill();c.strokeStyle='#fff';c.stroke()
   }
   $('zProbe9').innerHTML='<b>'+fmt(f,2)+' Гц</b><span>Замер '+fmtN(val,3)+u+'</span><span>Расчёт '+fmtN(pred,3)+u+'</span><b>Δ '+(diff>0?'+':'')+fmtN(diff,3)+u+'</b>'
  }
  selectX=x=>{
   const f=lo*Math.exp((x-45)*log/(W-62));
   let i=0,j=a.length-1;while(j-i>1){let m=(i+j)>>1;if(a[m].f<f)i=m;else j=m}
   point=f-a[i].f<a[j].f-f?a[i]:a[j]
  }
 }
 function updateChart(){
  $('zOhm9').classList.toggle('active',kind==='ohm');$('zAngle9').classList.toggle('active',kind==='phase');
  $('zAfter9').hidden=!fit;code('zBefore9',fit?'До':'Расчёт');
  compute()
 }
 function refresh(){
  reset();
  $('zFree9').classList.toggle('active',mode==='free');$('zBox9')?.classList.toggle('active',mode==='box');
  $('zConfig9').hidden=mode!=='free';$('zEmpty9').hidden=!!pts.length;
  $('zBody9').hidden=!pts.length;$('zExport9').disabled=!pts.length;
  code('zWho9',d.name);code('zMode9',mode==='free'?'Уточняются Fs, Qms, Qes, Re и индуктивность. Sd и опорные Vas или Mms берутся из текущей карточки.':'Сравнение готового короба. Параметры динамика останутся прежними.');
  code('zApply9',mode==='free'?(done?'Передать в мастер':'Применить к динамику'):'Наложить на график');
  code('zName9',pts.length?name+' · '+total+' точек':'Один замер · Гц / Ом / °');
  if(!pts.length)return;
  const phase=pts.some(row=>row[2]!=null&&Math.abs(row[2])>.000001);
  $('zAngle9').hidden=!phase;
  if(!phase)kind='ohm';
  updateChart();if(mode==='box')$('zApply9').disabled=!active.length
 }
 function run(){
  if(!pts.length||mode==='box'||!$('zAir9').checked)return;
  reset();
  const token=++job,min=$('zLow9').valueAsNumber,max=$('zHigh9').valueAsNumber;
  code('zSummary9','Идёт расчёт…');
  requestAnimationFrame(()=>setTimeout(()=>{
   if(!alive()||token!==job)return;
   try{
    if(!(min>0&&max>min))throw Error('Проверьте границы диапазона.');
    const a=CurveFit9.fit(pts,d,{min,max,lockRe:$('zLock9').checked});
    if(!(d.vas>0&&d.sd>0&&d.fs>0))throw Error('Сначала введите Fs, Vas и Sd текущей головки.');
    const proposal=CurveRecord9.make(d,a,$('zMass9').value==='mms');
    const before={...d,qts:1/(1/d.qes+1/d.qms)},list=['fs','qes','qms','qts','re','le','vas','mms','bl'];
    const bl=motorPoint(d).baseBl;
    before.bl=bl;before.mms=1000*TsBench.air(d)*d.speed**2*(d.sd/1e4)**2/((2*Math.PI*d.fs)**2*(d.vas/1000));
    const cells=list.map(k=>{
     const [label,unit]=TsBench.fields[k],digits=k==='qes'||k==='qts'?4:3;
     return '<span>'+(k==='le'&&!a.fit?'Le':label)+(unit?' · '+unit:'')+'</span><span>'+fmtN(before[k],digits)+'</span><b>'+fmtN(proposal.values[k],digits)+'</b>'
    }).join('');
    fit=a;proposed=proposal;ready=true;
    $('zSummary9').innerHTML='<div class="zTable9"><strong>Поле</strong><strong>Было</strong><strong>Стало</strong>'+cells+'</div><p>'+a.count+' точек · ошибка модуля '+fmt(a.rmsDb,3)+' дБ'+(a.rmsPhase!=null?' · фазы '+fmt(a.rmsPhase,2)+'°':'')+'</p>'+
    a.warnings.map(x=>'<p class="warn">'+esc(x)+'</p>').join('')+
    (demo?'<p class="warn">Это демонстрация на искусственных данных. Для применения загрузите собственное измерение.</p>':d.tsData?'<p>Применение заменит текущую таблицу T/S. Сохраните исходный проект, если нужны обе версии.</p>':'');
    $('zApply9').disabled=demo;updateChart()
   }catch(e){reset();code('zError9',e.message);updateChart()}
  },0))
 }
 function traceForProject(){
  const trace=validTrace9({mode,pts:CurveRecord9.compact(pts),name,total,min:$('zLow9').valueAsNumber,max:$('zHigh9').valueAsNumber});
  zFiles9.set(trace,{...trace,pts});return trace
 }
 $('zApply9').onclick=()=>{
  if(!pts.length||demo)return;
  try{
   if(mode==='free'){
    if(!ready||!proposed||!$('zAir9').checked)return;
    const q={...d,...proposed.params,tsData:proposed.record,zTrace9:traceForProject(),source:'REW · кривая Z'};
    if(done){done(q);return}
    const auto=validate(q);zFiles9.set(auto.zTrace9,{...auto.zTrace9,pts});
    tab='speaker';driverTab9='ts';sheet='model';replace(auto);
    $('dialog').close();notify('Уточнены параметры одной головки. Для отмены нажмите Ctrl+Z.')
   }else{
    const points=pts.filter(row=>row[0]>=10&&row[0]<=1000);
    if(points.length<2)throw Error('Для наложения нужны минимум две частоты внутри диапазона 10–1000 Гц.');
    const trace=traceForProject();replace({...p,zTrace9:trace});
    measured={pts:points,k:'z',name,trace9:trace};measure.classList.add('on');
    $('band').value=points.at(-1)[0]>500?'1000':points.at(-1)[0]>200?'500':'200';
    $('dialog').close();setCurve('z');selectFreq(clamp(point?.f||freq,points[0][0],points.at(-1)[0]));$('graph').scrollIntoView({block:'center'})
   }
  }catch(e){code('zError9',e.message)}
 };
 $('zExport9').onclick=()=>{
  const vals=['Hz;Measured_Ohm;Before_Ohm;Model_Ohm;Delta_Ohm;Measured_deg;Model_deg;Delta_deg'];
  for(const [f,z,angle] of pts){
   const b=mode==='box'?CurveRecord9.boxAt(box,f):CurveFit9.predict(d,d.tsData?.fit,f);
   if(!b)continue;
   const a=fit?CurveFit9.predict(fit.params,fit.fit,f):b;
   vals.push([f,z,b[0],a[0],a[0]-z,angle,a[1],angle==null?null:CurveRecord9.wrap(a[1]-angle)].map(v=>v==null?'':String(+v.toPrecision(10))).join(';'))
  }
  download('IRIS-Z-'+(mode==='box'?'box':'free')+'.csv','\uFEFF'+vals.join('\r\n'),'text/csv;charset=utf-8')
 };
 $('zDemo9').onclick=()=>{
  const t=TsBench.solve(TsBench.example);
  const a=Array.from({length:601},(_,i)=>{const f=6*2400**(i/600),[v,ph]=CurveFit9.predict(t.params,t.record.fit,f);
   return [f,v*(1+.004*Math.sin(2*i)),ph+.16*Math.cos(i)]});
