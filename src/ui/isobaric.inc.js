// Pairs share the regular sealed/vented enclosures and the original project schema.
// All edits use the same single-driver parameters and wiring transaction.
const Isobaric29=(()=>{
 const en=()=>document.documentElement.lang==='en';
 const t=(ru,us)=>en()?us:ru;
 const options=(key,table)=>Object.entries(table).map(([val,name])=>'<option value="'+val+'" '+(val===key?'selected':'')+'>'+name+'</option>').join('');
 const active=q=>isPair(q)&&!q.bp22&&!q.fold&&!q.horn&&!q.activePR25&&!q.ortho27;
 function issue(q){
  if(!isPair(q))return '';
  const v=isoDimensions29(q);
  if(!Number.isFinite(q.isoGap)||q.isoGap<1||q.isoGap>500)return t('Зазор от 1 до 500 мм.','Enter a gap from 1 to 500 mm.');
  if(v.margin<=0)return t('Измеренные выступы пересекаются. Увеличьте зазор.','The measured surfaces overlap. Increase the gap.');
  if(v.motors&&q.cut&&q.dims?.d&&(q.dims.square?Math.SQRT2:1)*q.dims.d>=q.cut)return t('Магнит не проходит в проставку. Проверьте вырез и размеры магнита.','The magnet does not fit in the spacer. Check the cutout and motor size.');
  if(v.air!=null&&!(v.air>0))return t('В камере связи не осталось воздуха. Проверьте вырез, вытеснение и зазор.','No air space remains in the coupling chamber. Check the opening, displacement and gap.');
  if(!q.fold&&q.dist*1000*Math.cos(q.angle*Math.PI/180)<=v.plane)return t('Слушатель за излучающей плоскостью пары. Увеличьте расстояние.','Listener behind the radiating plane. Increase the distance.');
  return ''
 }
 function warnings(q){
  const v=isoDimensions29(q),items=[];
  if(!q.cut)items.push(t('Укажите вырез для расчёта камеры.','Enter the cutout for the chamber estimate.'));
  if(v.motors&&v.mvd==null)items.push(t('Для расчёта воздуха в проставке нужен объём корзины с мотором.','Enter the basket and motor displacement to estimate the air volume.'));
  if(v.motors<2&&v.relief==null)items.push(t('Профиль не задан. Для объёма принята плоская мембрана.','No cone profile. The air volume assumes a flat diaphragm.'));
  if(v.motors&&q.isoGap<Math.max(q.ventMin||0,(q.ventDia||0)/4))items.push(t('Проверьте вентиляцию керна у наружного магнита.','Check the outer motor vent clearance.'));
  const reserve=(2-v.motors)*(q.xmax||0);
  if(reserve>0&&v.margin<=reserve)items.push(t('Мал запас на ход подвесов. Сверьте зазор в крайних положениях.','Limited travel clearance. Check both travel extremes.'));
  if(v.air>0&&v.air>=q.vas/2)items.push(t('Камера сравнима с Vas пары. Нужна проверка связи измерением.','The chamber approaches the pair Vas. Measure the coupling.'));
  return items
 }
 // Use actual terminal names. A missing arrow glyph can hide the jumper.
 function terminals(q,reverse){
  const bPlus=reverse?'B-':'B+',bMinus=reverse?'B+':'B-';
  const series=q.isobaric==='series',join=t(' и ',' and ');
  const row=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>';
  const amp=t('Усилитель','Amplifier');
  return '<dl class="isoConnection29">'+
    row(amp+' (+)',series?'A+':'A+'+join+bPlus)+
    row(amp+' (-)',series?bMinus:'A-'+join+bMinus)+
    (series?row(t('Перемычка','Jumper'),'A-'+join+bPlus):'')+'</dl>'
 }
 function note(q){
  const v=isoDimensions29(q),a=acousticPair(q),lit=n=>n==null?'—':fmt(n,3)+t(' л',' L');
  const mm=n=>fmt(n,1)+t(' мм',' mm');
  const items=[
   [t('Проставка','Spacer'),mm(v.length)],[t('Выступ','Extension'),mm(v.extension)],
   [t('Воздух между головками','Air between drivers'),v.air>0?'≈ '+lit(v.air):'—'],
   [v.displacement<0?t('Прибавка к Vb','Added to Vb'):t('Вычет из Vb','Vb deduction'),lit(Math.abs(v.displacement))],
   [t('Пара · Re','Pair · Re'),fmt(a.re,3)+t(' Ом',' Ω')],['Vas',lit(a.vas)],
   ['Sd',fmt(a.sd,1)+t(' см²',' cm²')],['Le',a.le?fmt(a.le,3)+t(' мГн',' mH'):'—']
  ];
  const polarity=v.reverse?t('Разверните полярность наружной головки.','Reverse the outer driver polarity.'):t('Одинаковая полярность обеих головок.','Use matching polarities.');
  return '<p class="isoPolarity29">'+polarity+'</p>'+terminals(q,v.reverse)+'<small>'+t('A у короба, B снаружи','A at baffle, B outside')+'</small>'+
   '<div class="isoValues29">'+items.map(([k,n])=>'<div><span>'+k+'</span><b>'+n+'</b></div>').join('')+'</div>'+
   '<p>'+t('НЧ-оценка для жёсткой связи. Проход проставки равен вырезу. Камера снаружи, её воздух в Vb не входит. Утечки и собственные резонансы камеры не рассчитаны.','Low-frequency rigid coupling. The spacer bore follows the cutout. Its air is outside Vb. Leakage and chamber resonances are not modelled.')+'</p>'+
   [issue(q),...warnings(q)].filter(Boolean).map(m=>'<p class="isoWarn29">'+esc(m)+'</p>').join('')
 }
 function gap(q){return q.isoLayout22==='tandem'?t('Магнит — фланец, мм','Motor to flange, mm'):q.isoLayout22==='back'?t('Между магнитами, мм','Between motors, mm'):t('Между фланцами, мм','Between flanges, mm')}
 function panel(q){
  if(!active(q))return '';
  const select=(id,label,value,map)=>'<label>'+label+'<select id="'+id+'">'+options(value,map)+'</select></label>';
  return '<section id="isoPanel29" aria-label="'+t('Изобарик','Isobaric')+'">'+
    select('isoBox29',t('Основной корпус','Enclosure'),q.vent?'vented':'sealed',{sealed:t('Закрытый ящик','Sealed'),vented:t('Фазоинвертор','Bass reflex')})+
    select('isoLayout29',t('Расположение','Orientation'),q.isoLayout22,{face:t('Диффузор к диффузору','Cone to cone'),back:t('Магнит к магниту','Magnet to magnet'),tandem:t('Тандем','Tandem')})+
    select('isoWire29',t('Соединение','Wiring'),q.isobaric,{parallel:t('Параллельное','Parallel'),series:t('Последовательное','Series')})+
    '<label><span id="isoGapLabel29">'+gap(q)+'</span><input id="isoGap29" type="number" required min="1" max="500" step="any" value="'+q.isoGap+'"></label>'+
    '<div id="isoIssue29" role="alert"></div><div id="isoScheme29">'+isoSketch22(q)+'</div><div id="isoFacts29">'+note(q)+'</div></section>'
 }
 function sync(){
  if(!$('isoFacts29')||!active(p))return;
  $('isoFacts29').innerHTML=note(p);
  $('isoScheme29').innerHTML=isoSketch22(p)
 }
 function convert(q,wire,layout,spacing){
  if(pendingSignal21())throw Error(t('Завершите ввод сигнала.','Complete the signal input.'));
  let out=changeSeat({...q,twin21:null,isoLayout22:layout,isoGap:spacing},q.mount,wire);
  wiredSignal21(out);
  if(isPair(out)){
   if(DW29.on(out))throw Error(t('Сначала верните динамик на фасад.','Return the driver to the front panel first.'));
   if(out.shape29)throw Error(t('Для пары сначала выберите прямоугольный корпус.','Select a rectangular enclosure before pairing.'));
   const fault=issue(out);if(fault)throw Error(fault)
  }
  return validate(out)
 }
 // Release a pair against the still-complete source project. A destination
 // may need a fresh chamber or radiator before it can be validated.
 function single(q){
  return isPair(q)?convert(q,'single',q.isoLayout22||'face',q.isoGap??40):q
 }
 function bind(){
  const card=$('isoPanel29');
  const entry=$('iso29');
  entry.onclick=()=>{
   if(card){$('isoLayout29').focus();return}
   const preserve=!p.horn&&!p.bp22&&!p.fold&&!p.activePR25;
   switchType('',preserve&&p.vent,false,false,'pair')
  };
  if(!card)return;
  $('isoBox29').onchange=e=>{switchType('',e.target.value==='vented',false,false,'keep');if($('isoBox29')){$('isoBox29').value=p.vent?'vented':'sealed';$('isoBox29').focus({preventScroll:true})}};
  function commit(e){
   const target=e.target.id;
   try{
    const q=convert(p,$('isoWire29').value,$('isoLayout29').value,$('isoGap29').valueAsNumber);
    if(q.isoLayout22===p.isoLayout22&&q.isoGap===p.isoGap&&q.isobaric===p.isobaric)return;
    replace(q);
    $(target)?.focus({preventScroll:true})
   }catch(err){
    $('isoIssue29').textContent=err.message;
    $('isoWire29').value=p.isobaric;$('isoLayout29').value=p.isoLayout22;$('isoGap29').value=p.isoGap;
    $(target)?.focus({preventScroll:true})
   }
  }
  for(const id of ['isoWire29','isoLayout29','isoGap29'])$(id).onchange=commit;
  $('isoGap29').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}if(e.key==='Escape'){e.target.value=p.isoGap;$('isoIssue29').textContent=''}}
 }
 return {active,issue,warnings,note,panel,bind,convert,single,sync}
})();
