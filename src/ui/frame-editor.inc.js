// Driver contour editor. Work on a draft, commit a single undoable
// change. The speaker data and its measured Sd are never a shape preset.
const FrameEditor29=(()=>{
 const F=Frame29,T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const n=v=>String(Math.round(v*1e6)/1e6),ui=v=>n(v).replace('.',T(',','.'));
 const label=s=>({ellipse:T('Овал','Oval'),rect:T('Прямоугольник','Rectangle'),square:T('Квадрат','Square'),circle:T('Круг','Circle')})[s.kind];
 const sizes=s=>F.sizes(s,ui);
 const preset=(k,q,nominal)=>{
  // Automotive labels are nominal. Only this editable starting envelope
  // is converted from inches. No Sd, motor, stroke or compliance inference.
  const d=Math.round(q.diam),square=k==='square';
  const [w,h]=nominal?nominal.map(inch=>Math.round(inch*254)/10):square?[d,d]:[Math.min(1300,Math.ceil(d*1.13)),Math.max(20,Math.round(d*.9))];
  const shape=z=>({kind:k,w:z===1?w:Math.round(w*z),h:z===1?h:Math.round(h*z),r:square?Math.round(h*(.16-(1-z)/2)):0});
  return {frame:shape(1),cut:shape(.89),cone:shape(.834),angle:0,
    bolts:{mode:'mid',count:8,dia:Math.max(1,Math.min(5,Math.floor(h*.029))),start:square?22.5:0,x:Math.round(.945*w),y:Math.round(.945*h)},
    motor:q.dims?.d&&q.dims.e&&!q.dims.square?{d:q.dims.d,e:q.dims.e}:null}
 };
 function template(q){
  const c=q.contour29,[x,y]=F.ext(c.frame,c.angle),w=Math.max(220,Math.ceil(2*x+30)),h=Math.ceil(2*y+73),cx=w/2,cy=32+y;
  const text=(x,y,m,size=4.3)=>'<text x="'+x+'" y="'+y+'" fill="#15334a" font-family="sans-serif" font-size="'+size+'">'+esc(m)+'</text>';
  const mm=T('мм','mm'),caption=label(c.frame)+' '+sizes(c.frame)+' · '+ui(c.angle)+'°';
  const drill=T('Вырез ','Cutout ')+sizes(c.cut)+' '+mm+'   ·   '+T('Крепёж ','Bolts ')+c.bolts.count+' × Ø'+ui(c.bolts.dia)+' '+mm;
  return '<svg width="'+w+'mm" height="'+h+'mm" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'"><title>IRIS · 1:1</title>'+
    text(10,10,'IRIS    /    1:1    '+caption,5)+text(10,18,drill)+
    '<path d="M7 '+cy+'H'+(w-7)+'M'+cx+' 24V'+(h-34)+'" fill="none" stroke="#92a5ab" stroke-width=".15" stroke-dasharray="3 2"/>'+
    F.marks(c,cx,cy,1,.2,{frame:true,rebate:q.mount==='flush'})+
    text(10,h-24,q.mount==='flush'?T('Зелёный контур — выборка на ','Green outline — recess ')+ui(q.flange)+' '+mm:T('Пунктир — фланец, не вырезать.','Dashed frame outline for reference only.'))+
    text(10,h-17,T('Печать 100% · вид по осям панели X вправо, Y вниз.','Print at 100% · panel X right, Y down.'))+
    '<path d="M10 '+(h-8)+' h100 m-100 -2 v4 m100 -4 v4" stroke="#112f46" fill="none" stroke-width=".2"/>'+text(114,h-6.5,'100 '+mm)+'</svg>'
 }
 function open(){
  if($('shapeDriver29'))return;
  const q=p,was=document.activeElement,dlg=document.createElement('dialog');
  dlg.id='shapeDriver29';dlg.setAttribute('aria-labelledby','frameTitle29');
  const field=(k,s,note='')=>'<label><span>'+s+'</span><input id="fr_'+k+'" inputmode="decimal" type="text" maxlength="26" autocomplete="off"'+(note?' placeholder="'+note+'"':'')+'></label>';
  const sel=(k,s,items)=>'<label><span>'+s+'</span><select id="fr_'+k+'">'+items.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select></label>';
  const shape=(k,desc)=>'<div class="frRow29">'+sel(k,desc,['ellipse','square','rect','circle'].map(kind=>[kind,label({kind})]))+field(k+'W','X')+field(k+'H','Y')+field(k+'R','R')+'</div>';
  const btn=(k,s,cls='outline')=>'<button type="button" class="'+cls+'" id="fr_'+k+'">'+s+'</button>';
  const hint=s=>'<p class="frHint29">'+s+'</p>';
  dlg.innerHTML='<header><b id="frameTitle29">'+T('Форма динамика','Driver shape')+'</b><span>'+T('Размеры в мм','Dimensions in mm')+'</span>'+btn('close',T('Закрыть','Close'))+'</header>'+
   '<div class="frBody29"><div class="frSettings29"><div class="frPreset29">'+T('Шаблон','Preset')+btn('oval',T('Овал','Oval'))+btn('square',T('Квадрат','Square'))+(q.contour29?btn('round',T('Вернуть круг','Use round driver')):'')+'</div>'+
   '<div id="frSizes29" class="frPreset29" role="group" aria-label="'+T('Размер овала','Oval size')+'"><b>'+T('Размер','Size')+'</b>'+btn('57','5 × 7″')+btn('69','6 × 9″')+btn('custom',T('Свой размер','Custom'))+'</div>'+
   hint(T('Дюймы обозначают типоразмер. Сверьте фланец, вырез и крепёж с чертежом. Sd, глубину и вытеснение укажите по паспорту.','Inch sizes are nominal. Check the rim, cutout and screws against the drawing. Enter Sd, depth and displacement from the datasheet.'))+
   '<details id="frAdvanced29" open><summary>'+T('Дополнительные настройки','Advanced settings')+'</summary>'+
   shape('frame',T('Корзина · фланец','Basket · frame'))+shape('cone',T('Диффузор с подвесом','Cone incl. surround'))+shape('cut',T('Монтажный вырез','Baffle cutout'))+
   '<div class="frGroup29">'+field('angle',T('Поворот, °','Rotation, °'))+btn('rotate','+90°')+field('g',T('Глубина G','Depth G'))+field('f',T('Фланец F','Flange F'))+'</div>'+
   '<div class="frStyle29">'+sel('basket',T('Корзина','Basket'),[['stamped',T('Штампованная','Stamped')],['cast',T('Литая','Cast')]])+
     sel('material',T('Материал диффузора','Cone material'),[['unknown',T('Не указан','Unspecified')],['paper',T('Целлюлоза','Paper')],['heavy',T('Плотный · сабвуфер','Heavy · subwoofer')],['poly',T('Полипропилен','Polypropylene')],['carbon',T('Карбон','Carbon')],['metal',T('Металл','Metal')]])+
     sel('magnet',T('Магнит','Magnet'),[['unknown',T('Не указан','Unspecified')],['ferrite',T('Феррит','Ferrite')],['neo',T('Неодим · NdFeB','Neodymium · NdFeB')],['other',T('Другой','Other')]])+'</div>'+
   '<details id="frMotor29"><summary>'+T('Магнит · по чертежу','Motor · from drawing')+'</summary><div class="frGroup29">'+field('d',T('Диаметр','Diameter'))+field('e',T('Толщина','Thickness'))+'</div>'+hint(T('Оставьте оба поля пустыми для условного изображения.','Leave both fields empty for a schematic motor.'))+'</details>'+
   '<h4>'+T('Крепёж','Mounting holes')+'</h4><div class="frRow29">'+sel('mode',T('Разметка','Pattern'),[['mid',T('По середине обода','Mid-rim')],['ellipse',T('По эллипсу','Ellipse')],['rect',T('По периметру','Rectangle')],['manual',T('Координаты','Coordinates')]])+field('count',T('Шт.','Count'))+field('dia','Ø')+field('start',T('Старт, °','Start, °'))+'</div>'+
   '<div id="frPitch29" class="frGroup29">'+field('pitchX',T('Шаг по X · полный','Full pitch X'))+field('pitchY',T('Шаг по Y · полный','Full pitch Y'))+'</div>'+
   '<label id="frPoints29"><span>'+T('X Y от центра до поворота, одна пара на строку','X Y relative to centre before rotation, one pair per line')+'</span><textarea id="fr_points" rows="5" maxlength="1800" spellcheck="false"></textarea></label>'+
   '<h4>'+T('Вытеснение одной головки','Displacement per driver')+'</h4><div class="frVol29">'+sel('ref',T('Известный объём','Known volume'),[['rear',T('M-Vd за фланцем','M-Vd behind flange')],['installed',T('Вычет после установки','Installed volume')]])+field('disp',T('Литры','Litres'))+'</div>'+
   hint(T('Объём вводится по паспорту или замеру. При смене посадки и толщины меняется поправка к M-Vd.','Use a measured or published value. Mount and panel thickness change the M-Vd correction.'))+
   (q.dims||q.profile15?hint(T('Применение заменит размеры A–G и круглый профиль. Доступна отмена.','Applying replaces the A–G model and circular profile. Undo is available.')):'')+'</details></div>'+
   '<aside><b id="frName29"></b><div id="frDrawing29"></div><div id="frReadout29"></div>'+
   hint(T('Положение задано по осям панели. X вправо, Y вниз, угол по часовой стрелке.','Panel coordinates. X right, Y down. Angle clockwise.'))+
   hint(T('Sd берётся из T/S. Для низких частот используется эквивалентный поршень. Направленность по форме диффузора не рассчитывается.','Sd comes from T/S. The LF model uses an equivalent piston without shape-specific directivity.'))+'</aside></div>'+
   '<footer><div role="status" aria-live="polite" id="frStatus29"></div>'+btn('svg',T('Шаблон SVG 1:1','SVG template 1:1'))+btn('apply',T('Применить','Apply'),'primary')+'</footer>';
  document.body.appendChild(dlg);
  const get=k=>$('fr_'+k),val=k=>get(k).value;
  $('frName29').textContent=q.name;
  const value=k=>{
    const v=val(k).trim().replace(',','.');
    if(!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v)){get(k).setAttribute('aria-invalid','true');throw Error(T('Введите число в выделенном поле.','Enter a number in the highlighted field.'))}
    return Number(v)
  };
  const set=(k,v)=>get(k).value=typeof v==='number'?ui(v):v;
  const setPts=b=>set('points',b.map(([x,y])=>ui(x)+' '+ui(y)).join('\n'));
  let draft=null,previous=null;
  function fill(c){
   for(const k of ['frame','cut','cone']){
    set(k,c[k].kind);for(const key of ['w','h','r'])set(k+key.toUpperCase(),c[k][key])
   }
   set('angle',c.angle);
   for(const k of ['mode','count','dia','start'])set(k,c.bolts[k]);
   set('pitchX',c.bolts.x);set('pitchY',c.bolts.y);setPts(F.bolts(c));
   set('d',c.motor?.d??'');set('e',c.motor?.e??'');
   refresh()
  }
  function readShape(k){
   const kind=val(k),lock=['square','circle'].includes(kind),noR=['ellipse','circle'].includes(kind);
   get(k+'H').disabled=lock;get(k+'R').disabled=noR;
   if(lock)set(k+'H',val(k+'W'));
   if(noR)set(k+'R',0);
   return {kind,w:value(k+'W'),h:value(k+'H'),r:value(k+'R')}
  }
  function fasteners(){
   const mode=val('mode'),direct=mode==='manual',hasPitch=['rect','ellipse'].includes(mode);
   $('frPitch29').hidden=!hasPitch;$('frPoints29').hidden=!direct;
   get('start').disabled=get('count').disabled=direct;
   const points=direct?val('points').trim().split(/\r?\n/).filter(s=>s.trim()).map(r=>r.trim().split(/\s+/).map(v=>Number(v.replace(',','.')))):null;
   if(direct)set('count',points.length);
   return {mode,count:value('count'),dia:value('dia'),start:direct?0:value('start'),x:hasPitch?value('pitchX'):Math.min(1300,Math.max(1,parseFloat(val('pitchX').replace(',','.'))||1)),y:hasPitch?value('pitchY'):Math.min(1300,Math.max(1,parseFloat(val('pitchY').replace(',','.'))||1)),...(direct?{points}:{})}
  }
  function paint(a){
   const c=a.contour29,[x,y]=F.ext(c.frame,c.angle),s=Math.max(x,y)*1.15,pen=Math.max(.2,s/130);
   $('frDrawing29').innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[-s,-s,s*2,s*2].join(' ')+'" role="img" aria-label="'+T('Контуры и крепёж','Contours and mounting holes')+'">'+
    '<g transform="rotate('+F.num(c.angle)+')"><path d="'+F.path(c.frame)+'" fill="#bfd8dc"/><path d="'+F.path(c.cut)+'" fill="#f7fbff"/><path d="'+F.path(c.cone)+'" fill="#368d9030"/></g>'+
    '<path d="M-'+s+' 0H'+s+'M0 -'+s+'V'+s+'" stroke="#859ca8" stroke-width="'+pen*.55+'" stroke-dasharray="'+(pen*4)+' '+(pen*4)+'"/>'+
    F.marks(c,0,0,1,pen,{frame:true,cone:true,rebate:true,col:'#183951',accent:'#0e7376'})+
    F.bolts(c,true).map(([x,y],i)=>'<text x="'+x*.79+'" y="'+(y*.79+pen*3)+'" font-size="'+pen*10+'" text-anchor="middle" fill="#235066">'+(i+1)+'</text>').join('')+
    '</svg>';
   const mm=T(' мм',' mm'),l=T(' л',' L');
   const f=v=>ui(Math.round(v*1000)/1000);
   const rows=[
    [T('Габариты с поворотом','Rotated span'),f(x*2)+' × '+f(y*2)+mm],
    [T('Вырез','Cutout'),sizes(c.cut)+mm],
    ['Sd',ui(a.sd)+T(' см²',' cm²')],
    ['M-Vd',f(a.refVolume)+l],
    [T('Поправка','Correction'),(F.seat(a)>0?'+':'')+f(F.seat(a))+l],
    [T('Вычет в коробе','Installed'),f(a.disp)+l]
   ];
   $('frReadout29').innerHTML=rows.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('')
  }
  function status(text,error=false){
   $('frStatus29').textContent=document.documentElement.lang==='en'?(window.irisLanguage?.translate(text)||text):text;
   $('frStatus29').classList.toggle('frInvalid29',error)
  }
  const seat=q=>q.ortho27&&q.nosov26?{...q,t:q.nosov26.t}:q;
  const oldVolume=q.refVolume>=0?q.refVolume:q.disp;
  function refresh(){
   const oval=val('frame')==='ellipse';
   $('frSizes29').hidden=!oval;
   for(const [key,w,h] of [['57',177.8,127],['69',228.6,152.4],['custom',0,0]]){
    const same=(x,y)=>Number(val('frameW').replace(',','.'))===x&&Number(val('frameH').replace(',','.'))===y;
    get(key).setAttribute('aria-pressed',oval&&(w?same(w,h):!same(177.8,127)&&!same(228.6,152.4)))
   }
   for(const [key,kind] of [['oval','ellipse'],['square','square']])get(key).setAttribute('aria-pressed',val('frame')===kind);
   draft=null;get('apply').disabled=get('svg').disabled=true;
   for(const el of dlg.querySelectorAll('[aria-invalid]'))el.removeAttribute('aria-invalid');
   try{
    const bolts=fasteners(),c=F.clean({frame:readShape('frame'),cone:readShape('cone'),cut:readShape('cut'),angle:value('angle'),bolts,
     motor:val('d').trim()||val('e').trim()?{d:value('d'),e:value('e')}:null});
    const a={...q,contour29:c,basket29:val('basket'),coneMaterial:val('material'),magMaterial:val('magnet'),driverDepth:value('g'),flange:value('f'),profile15:null,dims:null,est:''};
    let v=value('disp');if(v===Number(n(oldVolume)))v=oldVolume;
    a.refVolume=v-(val('ref')==='installed'?F.seat(seat(a)):0);
    if(a.sd>F.area(c.frame)/100+1e-6){
     const mm2=ui(Math.round(F.area(c.frame)/10)/10);
     throw Error(T('Sd '+ui(a.sd)+' см² больше фланца ('+mm2+' см²). Выберите больший размер или проверьте Sd в параметрах динамика.','Sd '+ui(a.sd)+' cm² exceeds the frame area ('+mm2+' cm²). Use a larger size or check the driver Sd.'))
    }
    syncDriverVolume(a);
    if(!valid('driverDepth',a.driverDepth)||!valid('flange',a.flange))throw Error(T('Проверьте глубину G и фланец F.','Check depth G and flange F.'));
    if(a.mount==='flush'&&a.flange>=a.t)throw Error(T('Фланец толще доступной выборки.','Flange is too thick for the rebate.'));
    paint({...a,t:seat(a).t,disp:a.refVolume+F.seat(seat(a))});
    const msg=a.ortho27&&a.nosov26?noGeo26(a,a.nosov26).issues[0]:shape29.active(a)?shape29.fit({...a}):F.mounted(a,...DW29.dim(a).slice(0,2))||(a.vent&&clearance(a)<-1e-6?T('Порт пересекает динамик. Проверьте положение.','The vent touches the driver. Adjust placement.'):'');
    status(msg||T('Проверьте размеры и объём перед применением.','Confirm the dimensions and displacement before applying.'),!!msg);
    previous=c;draft=a;get('apply').disabled=get('svg').disabled=false
   }catch(e){
    $('frReadout29').textContent='';
    $('frDrawing29').textContent=T('Проверьте размеры','Check the dimensions');
    $('frReadout29').textContent='';status(e.message,true)
   }
  }
  function commit(a){
   if(!a)return;
   if(p!==q)return status(T('Проект изменился. Откройте окно снова.','Project changed. Reopen the editor.'),true);
   replace(a);if(p===a)dlg.close()
  }
  dlg.addEventListener('keydown',e=>e.stopPropagation());
  dlg.oninput=e=>{
   if(e.target===get('mode')&&val('mode')==='manual'&&previous)setPts(F.bolts(previous));
   if(e.target===get('ref')&&draft)set('disp',val('ref')==='installed'?draft.refVolume+F.seat(seat(draft)):draft.refVolume);
   refresh()
  };
  dlg.onchange=e=>{if(e.target.tagName==='SELECT')refresh()};
  get('close').onclick=()=>dlg.close();
  dlg.onclose=()=>{dlg.remove();if(was?.isConnected)was.focus({preventScroll:true})};
  function choose(kind,size){
   const keep=q.contour29?.frame.kind===kind&&!size?q.contour29:preset(kind,q,size);
   // Keep the measured motor dimensions even if the new bore is too small.
   const motor=val('d')||val('e')?[val('d'),val('e')]:null;
   fill({...keep,motor:motor?{d:motor[0],e:motor[1]}:null});
   $('frAdvanced29').open=!size||!draft;
   if(!draft&&(val('d')||val('e')))$('frMotor29').open=true
  }
  get('oval').onclick=()=>choose('ellipse');
  get('square').onclick=()=>choose('square');
  get('57').onclick=()=>choose('ellipse',[7,5]);
  get('69').onclick=()=>choose('ellipse',[9,6]);
  get('custom').onclick=()=>{$('frAdvanced29').open=true;get('frameW').focus();get('frameW').select()};
  get('rotate').onclick=()=>{try{set('angle',((value('angle')+450)%360));refresh()}catch(e){status(e.message,true)}};
  get('svg').onclick=()=>{if(draft)download('IRIS - driver 1-1.svg',template(draft),'image/svg+xml;charset=utf-8')};
  get('apply').onclick=()=>commit(draft);
  if(get('round'))get('round').onclick=()=>{
   try{commit(syncDriverVolume({...q,contour29:null,est:T('Круг по большей оси. Сверьте диаметр и вырез.','Round using the longer axis. Check the rim and bore.')}))}
   catch(e){status(e.message,true)}
  };
  set('basket',q.dims?.basket||q.basket29||'stamped');set('material',q.coneMaterial||'unknown');set('magnet',q.magMaterial||'unknown');
  set('g',q.driverDepth);set('f',q.flange);
  set('ref',q.refVolume>=0?'rear':'installed');set('disp',oldVolume);
  fill(q.contour29||preset('ellipse',q));
  dlg.showModal()
 }
 return {open,template,label,sizes}
})();
