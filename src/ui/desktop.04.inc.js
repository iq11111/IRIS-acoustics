  modules3:()=>modulePanel3a(),
  editions:()=>Edition10.leave(),
  cross23:()=>Compare23.open(),
  backup:()=>openBackup21(),bpTheory:()=>showPage('technical',true),twin:()=>Bank29.add(),risk:()=>go('risk'),riskShow:()=>{$('riskToggle17').click();uiScroll20()},
  new:()=>openWelcome20(),legacy:click('wizard'),open:click('open'),save:click('save'),rename:click('title'),csv:click('csv'),svg:click('saveSvg'),
  undo:click('undo'),redo:()=>undo(true),compare:click('compare'),tools:click('findTools14'),
  layers:click('viewOptions'),cut:click('xray'),dims:click('dims'),explode:click('explode'),magnet:click('magnet'),front:click('front'),top:click('topCam'),home:click('resetCam'),
  model:click('modelTab'),rigidity:click('wallsTab'),draw:click('drawingTab'),pieces:click('partsTab'),
  report:()=>showPage('report',true),layout:()=>showPage('layout',true),modes:()=>showPage('modes',true),power:()=>showPage('limits',true),
  air:()=>openAir16(),vortex:()=>openVortex17(),flow:()=>openFlow18(),walls:()=>openFlex13(),phase:()=>openPhasor15(),lt:()=>openLT18(),lab:()=>overview18(),
  space:()=>openEnvironment15(),music:listening,
  /*@iris:room*/room:click('roomBtn9'),furniture:()=>openRoom18(),contour:()=>openSpace14(),floor:()=>openSpace14(null,'floor'),/*@iris:end*/
  /*@iris:car*/car:()=>openAgent19(),door:()=>DoorFit10.open(),/*@iris:end*/
  ports:()=>openPorts20(),liner:()=>openFoam20(),solid:()=>openSolid18(),fins:()=>openFins18(),brace:()=>openBrace18(),curve:()=>{setCurve('spl');$('graph').scrollIntoView({block:'center'})},
  aircurve:()=>{setCurve('air');$('graph').scrollIntoView({block:'center'})},
  size:()=>go('box','size'),line:()=>go('box','line'),port:()=>go('box','port'),fill:()=>go('box','fill'),signal:()=>go('box','signal'),measure:()=>go('speaker','measure'),analysis:()=>go('box','analysis'),tuning:()=>go('box','size'),driver:()=>go('speaker'),speaker:()=>go('speaker'),pick:click('choose'),source:()=>openProfile15(),coil:()=>openCoil14('size'),rew:()=>openMeter(p),about:()=>helpProgram(),env:()=>go('space'),
  how:()=>openAdvice14()
 };
 function helpProgram(){$('help').click()}
 function menus(){
  if(p.ortho27)return [
   [['editions','Все редакции'],['new','Новый проект с Ирис'],['modules3','Модули 3A'],['open','Открыть проект'],['save','Сохранить проект'],['rename','Переименовать'],['oExport27','НЧ · экспорт CSV'],['oStock27','Чертёж и распил'],['backup','Автосохранение и история']],
   [['undo','Отменить действие · Ctrl+Z'],['redo','Вернуть действие · Ctrl+Shift+Z'],['oCompare27',oDesk27.ref?'Убрать сравнение':'Запомнить АЧХ'],['oHome27','Сменить оформление']],
   [['oCut27','Разрез',oDesk27.scene.section],['oView27','Сбросить вид']]
  ];
  const m=[
   [['editions','Все редакции'],['new','Новый проект с Ирис'],['modules3','Модули 3A'],['open','Открыть проект или импортировать'],['save','Сохранить проект'],['rename','Переименовать'],['csv','Экспорт графика · CSV'],['svg','Скачать чертёж'],['backup','Автосохранение и история']/*@iris:car*/,['car','ЧВ для авто и MCP']/*@iris:end*/],
   [['undo','Отменить действие · Ctrl+Z'],['redo','Вернуть действие · Ctrl+Shift+Z'],['compare',ref?'Снять сравнение':'Запомнить для сравнения'],['measure','Импорт замеров'],['legacy','Расширенный подбор'],['about','Справка']],
   [['model','3D-модель'],['rigidity','Жёсткость'],['dims','Размеры',view.dims],['cut','Разрез или крышка',p.fold?view.lid:xray],['explode','Разнести детали',view.exploded],['magnet','Центрирование',$('magnet').getAttribute('aria-pressed')==='true'],['layers','Материал корпуса'],['home','Сбросить камеру']]
  ];
  
  return m
 }
 function close(){menuBox.hidden=true;menuId=null;delete menuBox.dataset.pop31;$('viewOptions').setAttribute('aria-expanded','false');for(const b of menu.children)b.setAttribute('aria-expanded','false')}
 const pop31=(anchor,i,html)=>{
  menuId=i;menuBox.hidden=false;menuBox.dataset.pop31=i;
  anchor.setAttribute('aria-expanded','true');
  menuBox.innerHTML=html;
  let r=anchor.getBoundingClientRect();
  const top=r.bottom+6,ph=menuBox.offsetHeight;
  menuBox.style.cssText='top:'+(top+ph+6<innerHeight?top:Math.max(6,Math.min(innerHeight-ph-6,r.top-ph-5)))+'px;left:'+Math.max(6,Math.min(innerWidth-menuBox.offsetWidth-8,r.left))+'px'
 };
 const item31=(kind,key,name,on=false,small='')=>'<button type="button" data-'+kind+'="'+key+'" aria-pressed="'+on+'"><span>'+name+(small?'<em>'+small+'</em>':'')+'</span><small>'+(on?'✓':'')+'</small></button>';
 const swatches31={auto:'По теме','#223240':'Тёмный','#a5bd9f':'Зелёный','#eef1f4':'Серый'};
 const validColor31=k=>typeof k==='string'&&/^#[0-9a-f]{6}$/i.test(k);
 let personal31='';
 function stage31(color,personal=false){
  if(color!=='auto'&&!validColor31(color))return;
  view.bgChoice=color.toLowerCase();
  if(personal)personal31=view.bgChoice;
  try{
   localStorage.setItem('iris.stage31',view.bgChoice);
   if(personal)localStorage.setItem('iris.customStage31',personal31)
  }catch{}
  displayMaterial31();
  if(!p.ortho27)display()
 }
 function popupView31(){
  const custom=!Object.hasOwn(swatches31,view.bgChoice);
  const color=custom?view.bgChoice:personal31||view.bg;
  pop31(menu.querySelector('[data-menu="4"]'),4,
   '<h4>Фон модели</h4>'+Object.entries(swatches31).map(([v,n])=>item31('bg31',v,'<i style="background:'+(v==='auto'?'linear-gradient(115deg,#eef1f4 50%,#223240 50%)':v)+'"></i>'+n,view.bgChoice===v)).join('')+
   '<form id="customStage31"><label for="stagePick31">Свой цвет</label><div><input id="stagePick31" type="color" value="'+color+'" title="Выбрать цвет фона"><input id="stageHex31" type="text" value="'+color+'" maxlength="7" pattern="#?[0-9a-fA-F]{6}" required aria-label="Код цвета HEX" spellcheck="false"><button class="outline" type="submit">Применить</button></div></form>'+
   (p.ortho27?'<h4>Ракурс</h4>'+['Объёмный вид','Фасад','Сзади','Слева','Справа','Сверху'].map((v,i)=>item31('cam31',i,v)).join(''):''));
  const pick=$('stagePick31'),text=$('stageHex31');
  const value=()=>text.value.replace(/^#?/,'#').toLowerCase();
  pick.oninput=()=>{text.value=pick.value;stage31(pick.value,true)};
  text.oninput=()=>{if(validColor31(value()))pick.value=value()};
  $('customStage31').onsubmit=e=>{
   e.preventDefault();
   if(validColor31(value())){stage31(value(),true);close();menu.querySelector('[data-menu="4"]').focus()}
  }
 }
 const matButton31=$('viewOptions');matButton31.setAttribute('aria-haspopup','true');matButton31.setAttribute('aria-expanded','false');
 matButton31.onclick=()=>{
  const was=menuId;close();if(was===31)return;
  pop31(matButton31,31,'<h4>Материал корпуса</h4>'+Object.entries(stock31).map(([key,[name,rho,E,eta]])=>item31('mat31',key,name,p.panel31===key,fmt(rho,0)+' кг/м³ · '+fmt(E,2)+' ГПа · η '+fmt(eta,3))).join('')+
 '<details id="manual31"'+(p.panel31==='custom'?' open':'')+'><summary>Свои параметры</summary><form id="stockForm31">'+
 ['elastic','density','eta','nu'].map(k=>'<label>'+fields[k][0]+' '+fields[k][1]+'<input type="number" step="any" name="'+k+'" min="'+fields[k][2]+'" max="'+fields[k][3]+'" value="'+p[k]+'" required></label>').join('')+'<button type="submit" class="outline">Применить</button></form></details>'+
 (p.ortho27?'<p>Материал учитывается в оценке жёсткости. Вклад панелей в АЧХ этой схемы не рассчитан.</p>':
 item31('look31','panels','Вклад стенок в АЧХ',skinEnabled31,'Дополнительная кривая для доступных схем'))+
