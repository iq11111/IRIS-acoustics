 push22(hist,JSON.stringify(p));mark22=true
}
function syncHistory22(){
 const now=JSON.stringify(p),focus=document.activeElement,changed=lastProject22!==null&&lastProject22!==now;
 if(!historyBusy22&&lastProject22!==null&&lastProject22!==now){
   // Capture paths that do not use replace() (imports, direct manipulation).
   if(!mark22&&!group22)push22(hist,lastProject22);
   future22.length=0;
   if(focus?.matches('input,textarea')&&!focus.closest('dialog'))group22=focus
 }
 mark22=false;lastProject22=now;
 if(changed)backup21.commit();
 const can=a=>a.length>1||!!a.length&&a.at(-1)!==now;
 $('undo').disabled=!can(hist);
 if($('back22')){$('back22').disabled=!can(hist);$('next22').disabled=!can(future22)}
}
function undo(redo=false){
 if(historyBusy22)return; dragging=false;wallChanging=false;
 if(tab==='signal'&&redo!==true&&pendingSignal21()){
  if(document.activeElement?.matches('input'))document.activeElement.blur();
  discardSignal21();return
 }
 const from=redo===true?future22:hist,to=redo===true?hist:future22,cur=JSON.stringify(p);
 while(from.length&&from.at(-1)===cur)from.pop();
 if(!from.length)return;
 const q=JSON.parse(from.pop());push22(to,cur);
 historyBusy22=true;mark22=false;group22=null;
 try{
  if(document.activeElement?.matches('input,textarea'))document.activeElement.blur();p=q;view.draw=false;
  editor();render();syncHistory22()
 }finally{historyBusy22=false}
}
function initHistory22(){
 const bar=document.createElement('span');bar.id='history22';
 const make=(id,name,keys,rev)=>{
  const b=document.createElement('button');b.type='button';b.id=id;
  b.title=name+' · '+keys;b.setAttribute('aria-label',b.title);b.setAttribute('aria-keyshortcuts',keys.replace('Ctrl','Control'));
  b.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path '+(rev?'transform="translate(24 0) scale(-1 1)"':'')+' d="M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v2"/></svg>';
  b.onclick=()=>undo(rev);bar.append(b)
 };
 make('back22','Отменить действие','Ctrl+Z',false);make('next22','Вернуть действие','Ctrl+Shift+Z',true);
 ($('backup21')||$('title')).after(bar);
 document.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.altKey||!(e.code==='KeyZ'||e.key?.toLowerCase()==='z')||document.querySelector('dialog[open]')||e.target.isContentEditable)return;
  e.preventDefault();e.stopImmediatePropagation();undo(!!e.shiftKey)
 },true);
 document.addEventListener('focusout',e=>{if(group22===e.target)group22=null},true);
 document.addEventListener('pointerdown',e=>{if(e.target.matches('canvas'))group22=e.target},true);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,()=>{if(group22?.tagName==='CANVAS')setTimeout(()=>{if(group22?.tagName==='CANVAS')group22=null},60)},true)
}
function replace(q,newProject=false,setupView=null){if(q.activePR25&&(q.vent||q.horn||q.bp22||q.fold))q.activePR25=false;try{syncDriverVolume(q);if(Isobaric29.review(q)){const why=Isobaric29.issue(q);if(why)throw Error(why)}}catch(e){notify(e.message);return}if(DW29.any(q)&&(!DW29.any(p)||Drivers29.distributed(q)&&!DW29.problem(p))&&DW29.problem(q))return notify(DW29.problem(q));if(q.vent&&!fitPort(q))return notify('Щель не помещается');
 // A stored R2 variant retains its own opening. Never carry a QW-only
 // aperture over to an unrelated alignment created from these parameters.
 if(q.exitSide==='front'&&q.fold!=='qw'&&p.exitSide==='front'&&!newProject){
   q.exitSide=base.exitSide;q.exitZ=base.exitZ;q.exitW=base.exitW
 }
 if(q.exitSide!=='front')delete q.exitX;
 else if(!FrontUIR3.guard(q))return;
 if(q.flare==='rogozhin-v1'&&!RogUI.guard(q))return;
 const initial=q.nosov26,fitted=!newProject&&NosovFit29.replacement(p,q);
 try{SwitchR2.transfer(q,newProject)}catch(error){notify(error.message);return}
 remember();if(newProject)signalDraft21=null;p=q;view.draw=false;if(setupView)setupView();editor();render();
 if(fitted)notify(NosovFit29.notice(initial,q.nosov26))
}

$('undo').onclick=undo;
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||e.target.tagName==='INPUT')return;if(e.ctrlKey&&e.key==='s'){e.preventDefault();$('save').click()}});
function group(title,body){return '<div class="group"><h3>'+title+'</h3>'+body+'</div>'}
function field(k,v=p[k],id='v_'){
 const [label,unit,min,max]=fields[k];return '<label class="field">'+label+'<div class="entry"><input type="number" step="any" required min="'+min+'" max="'+max+'" id="'+id+k+'" data-k="'+k+'" value="'+(v===null?'':round(v))+'"><span>'+unit+'</span></div></label>'
}
const grid=(keys,tri=false)=>'<div class="grid '+(tri?'tri':'')+'">'+keys.split(' ').map(k=>field(k)).join('')+'</div>';
function slopeFieldsR11(prefix){
 return ['hp','lp'].map(c=>{
  const k=c+'Order',label=c==='hp'?'Крутизна ФВЧ':'Крутизна ФНЧ';
  return '<label class="field">'+label+'<select style="min-height:36px;width:100%;min-width:0" id="'+prefix+k+'">'+
   [1,2,3,4].map(n=>'<option value="'+n+'"'+(n===(p[k]??2)?' selected':'')+'>'+6*n+' дБ/окт</option>').join('')+'</select></label>'
 }).join('')
}
function changeTab(k){if(sheet==='walls')sheet='model';if(k==='cool'){driverTab9='cool';k='speaker'}tab=k;view.draw=false;view.cool=k==='speaker'&&driverTab9==='cool';editor();display();syncTab20(tab)}
function headReset29(){
 if(DW29.sidePair(p)||p.ortho27||DW29.key(p)==='front'||DW29.eligible(p))return;
 p={...p,driverWall29:'front',x:p.w/2,y:p.h/2};
 notify('Для выбранной конструкции динамик возвращён на фасад. Проверьте посадку.')
}
// Same IDs, handlers and pressed states. Expanding never selects a model.
function waveTerm52(k){
 return '<span translate="no" data-term28="wave.'+k+'">'+irisLanguage.term('wave.'+k)+'</span>'
}
function waveGroup52(wizard,current,button){
 const names={qw:wizard?waveTerm52('qw'):waveTerm52('short'),bh:waveTerm52('bh'),horn:waveTerm52('horn')};
 const info={qw:waveTerm52('guide'),bh:waveTerm52('rear'),horn:waveTerm52('front')};
 const ids=Object.keys(names);
 const badges=ids.map(id=>'<small class="chosen52 '+id+'">'+names[id]+'</small>').join('');
 return '<details class="wave52"'+(!wizard||ids.includes(current)?' open':'')+'><summary>'+
   waveTerm52('title')+(wizard?'<small class="hint52">'+waveTerm52('types')+'</small>':'')+badges+'</summary>'+
   '<div class="waveOptions52">'+ids.map(id=>button(id,names[id]+(wizard?'<small>'+info[id]+'</small>':''))).join('')+'</div>'+
   (wizard||current==='qw'?'<div class="waveStudy52">'+waveTerm52('study')+'</div>':'')+'</details>'
}
function enclosureNav29(ortho){
 const titles={sealed:'ЗЯ',vented:'Фазоинвертор',horn:'Рупор',qw:'ЧВ',bh:'Складной рупор',bp422:'Бандпасс 4',bp622:'Бандпасс 6',passive25:'Пассивный излучатель',iso29:'Изобарик',nosov26:'Ортогональная АС Носова <span>· ORTHO'+(p.nosov26?' ✓':'')+'</span>'};
 const hints={sealed:'Закрытый ящик',passive25:'Короб с пассивным излучателем',nosov26:'Открыть оформление, 3D, прослушивание и раскрой'};
 const selected=ortho?'nosov26':Isobaric29.active(p)?'iso29':p.bp22?'bp'+p.bp22.order+'22':p.fold|| (p.activePR25?'passive25':p.vent?'vented':p.horn?'horn':'sealed');
 const button=(id,title)=>'<button type="button" '+(ortho?'data-enclosure27':'id')+'="'+id+'" class="'+(id===selected?'active':'')+'" aria-pressed="'+(id===selected)+'"'+(hints[id]?' title="'+hints[id]+'"':'')+'>'+title+'</button>';
 const buttons=ortho?Object.entries(titles).map(([id,title])=>button(id,title)):
  ['sealed','vented','bp422','bp622','passive25','iso29'].map(id=>button(id,titles[id]))
    .concat(waveGroup52(false,selected,button),button('nosov26',titles.nosov26));
 return group('Оформление','<nav id="'+(ortho?'o27_types':'enclosure')+'" class="seg">'+buttons.join('')+'</nav>'+(ortho?'':Isobaric29.panel(p)))
}
function editor(){
 GuideMotion40.cancel();
 p=SwitchR2.resume(p);
 headReset29();
 if(p.fold)view.selected=clamp(view.selected,0,Math.max(0,(p.free?p.boards:p.walls).length-1));
 all('#tabs button').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-pressed',String(b.dataset.tab===tab));b.onclick=()=>changeTab(b.dataset.tab)});
 let html='';
 if(tab==='box'){
 html=enclosureNav29(false)+
 (p.bp22?bp22Editor():p.fold?(p.free?freeFields():mazeFields()):
 (p.horn?group('Передний рупор · 1 секция','<nav class="seg" style="margin-bottom:10px"><button id="con" class="'+(p.profile==='con'?'active':'')+'">Конус</button><button id="exp" class="'+(p.profile==='exp'?'active':'')+'">Экспонента</button></nav>'+grid('s1 s2 len vtc')+'<p id="hornEngine3e" role="status" translate="no"></p><p>Задняя камера закрыта. Vtc задаётся в литрах. Сечения круглые.</p><button id="hornRead" class="outline full">Параметры Hornresp</button>'):'')+
 group(p.horn?'Задняя камера · снаружи':shape29.planar29(p)?'Полость плюс две толщины':p.shape29?.cuts29?'Заготовка до дополнительных срезов':'Внешние размеры',grid('w h d',true)+
   (p.shape29?.cuts29||shape29.planar29(p)?'<p id="builtSize29"></p>':'')+'<div style="height:10px"></div>'+grid('t brace')+''+(p.activePR25?'':'<button id="tune" class="outline full">Подобрать размеры</button>')+'')+
 group('Положение динамика',panelHead29()+grid('x y')+'<p>'+headAxes29(p)+'</p>')+
 (p.vent?slotControls():''));
 }else if(tab==='speaker'){
 html=driverPane9();
 }else if(tab==='measure'){updateMeasures14()}else{
 html=group('Усилитель',grid('volts rs')+'<p>Синусоидальное напряжение до фильтров. Сопротивление цепи добавляется к Re.</p>')+
 group('Фильтры Баттерворта',grid('hp lp')+'<div class="grid">'+slopeFieldsR11('v_')+'</div><p>0 Гц отключает соответствующий фильтр. На срезе каждый фильтр даёт −3,01 дБ.</p>')+
 group('Точка прослушивания',grid('dist angle')+'<p>От центра фасада или устья рупора, на его высоте. Положительный угол — вправо. Для оценки смещения попробуйте 45° и 0,5 м.</p>');
 }
 $('editor').innerHTML=html;
 for(const k of ['hpOrder','lpOrder']){
   const select=$('v_'+k);
   if(select)select.onchange=()=>{
     const n=TransducerSI.filterOrder(+select.value);
     if(n===(p[k]??2))return;
     remember();p={...p,[k]:n};schedule()
   }
 }
 if(tab==='box'){buildBoxPanel10();if(p.activePR25)panelPR25();else if(!p.bp22)quick18()}
 if(tab==='box'){$('nosov26').onclick=openNosov26;SwitchR2.mark(p)}
 if(tab==='box')$('passive25').onclick=()=>switchType('',false,false,true);
 if(tab==='box'&&$('v_x')){
  const host=$('v_x').closest('.group');
  if($('padEdit29'))$('padEdit29').onclick=()=>openSolid18(true);
  for(const name of ['shapeHead29','shapePipe29'])if($(name))$(name).onchange=e=>commitFacet29(e.target.value,name==='shapePipe29',null,true,true);
  if($('driverWall29')){
   $('driverWall29').onchange=e=>{
    const f=e.target.value,[w,h]=PR25.dims(p,f);
    const q=fitHead29(f,w/2,h/2,true);
    if(!q){e.target.value=DW29.key(p);return}
    replace(q);cameraPR25(f)
   };
   $('showHead29').onclick=()=>cameraPR25(DW29.key(p))
  }
  const compact40=!p.vent&&!p.twin21&&DriverGuides35.supported(p);
  const target40=compact40?document.createElement('details'):host;
  if(compact40){
    const label=document.createElement('summary');
    label.id='precision40';label.style.cursor='pointer';
    label.setAttribute('translate','no');
    label.textContent=irisLanguage.term('guide.precise');
    target40.append(label);host.append(target40)
  }
  target40.insertAdjacentHTML('beforeend','<div class="driverCenter row"><button id="driverCenter" class="outline">По центру</button><button class="outline" id="centerX">'+((DW29.side(p)||DW29.sidePair(p))?'По Z':'По X')+'</button><button class="outline" id="centerY">По Y</button></div>');
  $('driverCenter').onclick=()=>centerDriver('xy');$('centerX').onclick=()=>centerDriver('x');$('centerY').onclick=()=>centerDriver('y')
 }
 if(tab==='box'&&p.fold==='bh')$('enclosure').insertAdjacentHTML('afterend','<p id="bhNote29">Свёрнутый тыловой рупор. Как у ЧВ, сверху видны повороты канала. За динамиком расположена задняя камера, дальше идут горло и канал к устью. В исходной схеме сечение ступенчато растёт. При ручной перестройке проверьте сечения.</p>');
 if(tab==='box'){Isobaric29.bind();$('sealed').onclick=()=>switchType('');$('bp422').onclick=()=>SwitchR2.choose('bp4',()=>bp22Switch(4));$('bp622').onclick=()=>SwitchR2.choose('bp6',()=>bp22Switch(6));if(p.bp22)bp22Bind();$('vented').onclick=()=>switchType('',true);$('horn').onclick=()=>switchType('',false,true);
 $('qw').onclick=()=>switchType('qw');$('bh').onclick=()=>switchType('bh');
 if(p.fold==='qw')qwBind26();
 if(p.fold&&p.free){bindFree()}else if(p.fold&&!Rogozhin3e.has(p)){
 $('freePlan').onclick=()=>startFree(false);if($('myPlan'))$('myPlan').onclick=()=>startFree(true);
 wallFields();$('design').onclick=proposal;$('peakFit').onclick=tuneLinePeak;
 if($('flare')){$('flare').value=p.flare;$('flare').onchange=e=>replace({...p,flare:e.target.value})}
 }
 
 if(p.horn){$('con').onclick=()=>replace({...p,profile:'con'});$('exp').onclick=()=>replace({...p,profile:'exp'});$('hornRead').onclick=hornHelp}
 if($('tune'))$('tune').onclick=tune;if(p.vent)bindPorts();bindBoxPanel10()}
 bindMotor();if(tab==='speaker')bindCooling();
 if(tab==='speaker'){bindPane9();bindMount();$('tsOpen').onclick=()=>openMeter(p);tsBadge(p);$('driverDims').onclick=()=>openDimensions();derived()}
 all('#editor input[data-k]').forEach(el=>{
  const k=el.dataset.k;
  let bankEdit=null;
  el.onfocus=()=>{bankEdit=null;el.dataset.initial=JSON.stringify(p);el.select()};
  el.oninput=()=>{
    const v=el.valueAsNumber,q={...p,[k]:v}; if(!valid(k,v)||Math.min(q.w,q.h,q.d)<=2*q.t)return;
    if(k==='ph29'||k==='pd'){
      if(q.ph29===q.pd)q.ph29=null;
      if(k==='ph29'||Tube29.oval(q)||Tube29.oval(p)){
        const why=ovalIssue29(q,p);
        if(why){el.setCustomValidity(why);return}
      }
    }
    if(k==='measureTemp'&&p.blMode==='baseline')q.magTemp=v;
    if(driverKeys.includes(k))q.source='Вручную';
    if(k==='xmax'&&v!==p.xmax&&p.coil14?.appliedXmax!=null){q.coil14={...p.coil14};delete q.coil14.appliedXmax}
    if(p.tsData&&TsBench.core.includes(k)&&v!==p[k])q.tsData=TsBench.inactive(p.tsData);
    if(k==='measureTemp'&&p.thermal==='cold'){
     q.coilTemp=v;if($('v_coilTemp'))$('v_coilTemp').value=v
    }
    if(k==='coilTemp'&&['cold','rise'].includes(p.thermal))q.thermal=q.coilTemp===q.measureTemp?'cold':'rise';
    if(k==='measureTemp'&&p.thermal==='rise'&&q.coilTemp===v)q.thermal='cold';
    const bankSize=Drivers29.active(p)&&['w','h','d'].includes(k);
    if(!bankSize&&isElbow(p)&&['w','h','d'].includes(k))q.pl=round(p.pl+Elbow29.frame(q).D-Elbow29.frame(p).D);
    if(k==='disp'&&!setInstalledVolume(q,v))return;
    if(['diam','cut','driverDepth','disp'].includes(k))resolveEstimate9(q,k);
    if(['diam','cut','driverDepth','flange','t','disp'].includes(k)){
      try{editDriverGeometry(q,k)}catch{return}
    }
    if(!bankSize&&q.slot&&q.rib){
     const axis=q.ribDir==='h'?'py':'px',reach=q.ribDir==='h'?'sw':'sh';
     if(isElbow(q)&&['w','h','d','t','sh','ribT'].includes(k)){
      Elbow29.sync(q);Elbow29.follow(q,p);
      const a=portRibLayout(q);
      if(a.span<a.n*q.ribT+(a.n+1)*.1-1e-8){el.setCustomValidity('Рёбра перекрывают щель. Увеличьте сечение или уменьшите толщину.');return}
     }
     if(k===axis){q.ribX+=q[axis]-p[axis];q.ribX2=clamp(q.ribX2+q[axis]-p[axis],0,3000)}
     if(k===reach&&p.ribH===p[reach])q.ribH=q[reach];
     if(view.magnet&&['w','h','d','t','sh','sw','ribT'].includes(k)&&p.vent){
      const old=portRibLayout(p);
      if(Math.abs(old.ribX-p.ribX)<.01&&(p.ribCount===1||Math.abs(old.ribX2-p.ribX2)<.01)){fitPort(q);alignPortRibs(q)}
     }
    }
    // Typing a dimension moves the positive face. Reuse the drag rules
    // and one original layout across successive digits and spinner steps.
    const origin=bankEdit?.last===p?bankEdit.start:p;
    const adjusted=bankSize?stretchCabinet(origin,k,v,false,view.magnet):adjust(q);
    if(bankSize&&!adjusted){
     el.setCustomValidity(document.documentElement.lang==='en'?
      'Insufficient space. Check driver positions, ports and braces.':
      'Недостаточно места. Проверьте положение динамиков, порт и рёбра.');
     return
    }
    if(!adjusted||shape29.active(adjusted)&&!shape29.calc(adjusted))return;
    if(shape29.active(adjusted)&&['x','y','px','py','w','h','d','t','pd','ph29','pl','sw','sh','diam','depth','cut'].includes(k)
       &&shape29.invalidChange(adjusted,p)){const why=shape29.fit({...adjusted});el.setCustomValidity(why);if(Isobaric29.wedge(adjusted))notify(why);return}
    el.setCustomValidity('');
    if(adjusted.vent&&Bell29.any(adjusted)&&['x','y','px','py','w','h','d','t','pd','ph29','pl','diam','depth','cut'].includes(k)){
     const why=BellUI29.issue(adjusted);
     if(why){el.setCustomValidity(why);return}
    }
    if(Isobaric29.review(adjusted)){
     const why=Isobaric29.issue(adjusted);
     if(why){el.setCustomValidity(why);notify(why);return}
    }
    if(DW29.any(adjusted)&&DW29.problem(adjusted)&&!DW29.problem(p)){
     const reason=DW29.problem(adjusted);el.setCustomValidity(reason);notify(reason);return
    }
    if(isElbow(adjusted)&&['w','h','d','t','sh','pl','ribT','ribH','x','y'].includes(k)){
     const why=elbowIssue29(adjusted);
     if(why&&!elbowIssue29(p)){notify(why);return}
    }
    if(p.activePR25&&['w','h','d','t'].includes(k))adjusted.pr25=stretchPR25(p,adjusted,false,view.magnet);
    if(el.dataset.initial){remember();delete el.dataset.initial}
    if(bankSize)bankEdit={start:origin,last:adjusted};
    p=adjusted;schedule()
  };
  el.onchange=()=>{
    if(k==='ph29'||k==='pd'){
      const value=k==='pd'?p.pd:+Tube29.height(p).toFixed(2);
      if(el.valueAsNumber!==value&&el.valueAsNumber!==round(value)){
        notify(el.validationMessage||'Проверьте размеры трубы.');el.value=round(value)
      }
      el.setCustomValidity('');return
    }
    const reason=el.validity.customError?el.validationMessage:'';el.setCustomValidity('');if(el.valueAsNumber!==p[k]&&el.valueAsNumber!==round(p[k])){el.value=round(p[k]);notify(reason||'Проверьте диапазон поля и толщину стенок')}}
 })
}
function derived(){tsBadge(p);paintEstimates9();if($('derived'))$('derived').innerHTML='<span tabindex="0" data-drvhint="qts">Qts '+fmt(1/(1/p.qms+1/p.qes),3)+'</span> · <span tabindex="0" data-drvhint="ebp">EBP '+fmt(p.fs/p.qes,1)+' Гц</span>'}
function rename(k){modal(k==='name'?'Название динамика':'Название проекта','<div class="entry"><input id="newName" maxlength="100" value="'+esc(p[k])+'"></div><button id="accept" class="primary full">Применить</button>');$('newName').select();$('newName').onkeydown=e=>{if(e.key==='Enter')$('accept').click()};$('accept').onclick=()=>{if(!$('newName').value.trim())return;replace({...p,[k]:$('newName').value.trim()});$('dialog').close()}}
$('title').onclick=()=>rename('project');
function port(q=p){return portGeometry(q)}
function portOptions(){
 const b=port();
 modal('Расчёт порта','<p>Длина и сечение задаются в разделе «Короб» → «Порт». Здесь можно выбрать способ расчёта настройки и допустимую скорость потока.</p><form id="portForm"><div class="grid"><label class="field">Поправка торцов<select id="factor" style="width:100%;margin-top:4px;height:36px"><option value="0.732">0,732 D</option><option value="0.85">0,85 D · BassPort</option><option value="0.98">0,98 D · SubBox</option><option value="1">1,00 D · BassBox / JBL</option></select></label>'+field('speed',p.speed,'c_')+field('airlimit',p.airlimit,'c_')+field('ql',p.ql,'c_')+'</div><button type="button" class="outline full" id="bp">Из BassPort · 344 м/с и 0,85 D</button><p class="note" id="portInfo"></p><p>Вариант SubBox для трубы использует 344,148 м/с и 0,98 D. Подобран по трём открытым результатам при Ø136 мм, 35 Гц. Вариант BassPort по BassPort.ini и Metod.doc. Для щели поправка приблизительная. Порог скорости задаётся вручную.</p><button class="primary full">Применить и показать расчёт</button></form>');
 $('factor').value=String(p.end);$('factor').oninput=()=>{if(+$('factor').value===.98)$('c_speed').value=344.1482864120279};
 function info(){
 const q={...p,end:+$('factor').value,speed:$('c_speed').valueAsNumber,airlimit:$('c_airlimit').valueAsNumber,ql:$('c_ql').valueAsNumber};
 if(!result||!$('portForm').checkValidity()){$('portInfo').textContent='Проверьте объём и параметры.';return}
 const a=simulate(working(q));
 if(a.ports20){$('portInfo').textContent='Fb '+fmt(a.fb,2)+' Гц · трубы '+a.ports20.length+' · пик '+fmt(Math.max(...a.rows.map(z=>z.air)))+' м/с';return q}
 $('portInfo').textContent='Fb '+fmt(a.fb,2)+' Гц · проход min '+fmt((b.fin18?.minArea??b.a)/100,2)+' см² · пик '+fmt(Math.max(...a.rows.map(v=>v.air)))+' м/с · резонанс ≈ '+fmt(q.speed*500/port(q).leff)+' Гц';return q
 }
 $('bp').onclick=()=>{$('factor').value='0.85';$('c_speed').value=344;info()};
 $('portForm').oninput=info;info();$('portForm').onsubmit=e=>{e.preventDefault();const q=info();if(q){replace(q);$('dialog').close();showPage('port',true)}}
}
function tune(){
 const elbowFrame=isElbow(p)?Elbow29.frame(p):null;
 if(!elbowFrame&&DW29.on(p))return notify('Выберите размеры корпуса вручную или верните динамик на фасад.');
 if(!elbowFrame&&Dock26.active(p))return notify('Автоподбор для фасада. Укажите размеры и длину в параметрах бокового или тылового порта.');
 const dimension=elbowFrame?['w','h','d'][elbowFrame.z]:'d';
 const label=fields[dimension][0];
 const b=port(),vent=p.vent;let speed=p.speed;
 if(multi20(p))return openPorts20();
 modal('Подбор размеров', (elbowFrame?'<p>Задайте чистый объём и настройку Fb. Изменяемый размер · <b>'+label+'</b>. Длина порта подбирается для выбранной стенки. Положение динамика сохраняется.</p>':'<p>Задайте полезный объём'+(vent?' и частоту настройки. Изменятся глубина короба и длина порта':'. Изменится глубина короба')+'. Ширина, высота и положение динамика сохранятся.</p>')+'<div class="grid"><label class="field">Чистый объём<div class="entry"><input id="target" type="number" step="any" value="'+(result?result.net.toFixed(2):50)+'"> л</div></label>'+
