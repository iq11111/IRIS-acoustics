// Pairs share the regular sealed/vented enclosures and the original project schema.
// All edits use the same single-driver parameters and wiring transaction.
const Isobaric29=(()=>{
 const en=()=>document.documentElement.lang==='en';
 const t=(ru,us)=>en()?us:ru;
 const options=(key,table)=>Object.entries(table).map(([val,name])=>'<option value="'+val+'" '+(val===key?'selected':'')+'>'+name+'</option>').join('');
 const active=q=>isPair(q)&&!q.bp22&&!q.fold&&!q.horn&&!q.activePR25&&!q.ortho27;
 // The front tube and the side assembly are perpendicular. Keep the
 // clearance sweep separate from the solid used for volume and inertia.
 function ventIssue(q){
  if(q.slot||q.bend||multi20(q)||Tube29.oval(q)||Bell29.on(q)||(q.portWall26||'front')!=='front')
   return t('Для боковой пары нужна одна прямая круглая труба на фасаде без раструбов.','A side pair needs one straight round front tube without flares.');
  const pipe=duct28(q,q),end=q.d-q.t-q.pl;
  if(!(q.pl>q.t&&end>=q.pd))
   return t('Труба должна войти в полость. Оставьте за устьем минимум один внутренний диаметр.','Tube must enter the cavity. Leave one bore diameter beyond its inner end.');
  if(!(Math.min(q.px,q.w-q.px,q.py,q.h-q.py)>q.t+pipe.r))
   return t('Наружный контур трубы касается стенки.','The outside of the tube touches a wall.');
  // A full cutout cylinder bounds the inner chassis, including its motor.
  // Continue the vent by the required axial clearance. With no reported
  // bore, reserve the whole footprint for a specified rear clearance.
  if(q.ventDia>=(q.dims?.d||q.magnetDiam||q.cut))
   return t('Вентиляционное отверстие не помещается в габарит мотора.','Vent bore does not fit the motor envelope.');
  const body=DW29.envelopes(q,q)[0];
  if(!body)return t('Проверьте глубину корзины за стенкой.','Check basket depth inside the box.');
  const right=DW29.key(q)==='right',reserve=Math.max(1,q.ventMin||0,(q.ventDia||0)/4);
  const lo=right?body.lo-reserve:body.hi;
  const radius=(q.ventDia||q.cut)/2;
  const vent={...body,lo,hi:lo+reserve,r:radius,ry:radius};
  // Reject tangency too. One micrometre skin is a numeric guard, not a
  // manufacturing allowance. An extra bore of clear run is a scope limit.
  const hit=(a,b)=>crossed28({...a,r:a.r+.001,ry:a.ry+.001,lo:a.lo-.001,hi:a.hi+.001},b);
  if(hit(pipe,body))return t('Труба пересекает габарит корзины или магнита.','Tube intersects the basket or motor envelope.');
  if(hit(pipe,vent))return t('Труба перекрывает зазор вентиляции мотора.','Tube obstructs motor ventilation clearance.');
  const outlet={...pipe,lo:pipe.hi,hi:pipe.hi+q.pd};
  if(hit(outlet,body)||hit(outlet,vent))return t('Перед внутренним концом трубы нет свободного прохода длиной в один диаметр.','Less than one diameter of free passage at the inner tube end.');
  const why=portProblem20(q);
  if(why)return en()?'Check front tube dimensions and clearance.':why;
  const g=portGeometry(q);
  if(!g.valid||g.gap13?.active||g.gap13?.blocked||!(g.leff>0))
   return t('Проверьте сечение и свободный конец трубы.','Check tube section and inner end clearance.');
  if(!((q.w-2*q.t)*(q.h-2*q.t)*(q.d-2*q.t)>q.disp*1e6+g.dispMm3))
   return t('После вычета головки и трубы нет свободного объёма.','No volume remains after driver and tube displacement.');
  if(!(q.dist*Math.cos(q.angle*Math.PI/180)>0))
   return t('Слушатель за фасадом.','Listener behind the front panel.');
  return ''
 }
 function portPath(q){
  if(!q.vent)return '';
  const a=q.angle*Math.PI/180,r=1000*q.dist;
  const path=Math.hypot(q.w/2+r*Math.sin(a)-q.px,q.h/2-q.py,r*Math.cos(a));
  return t(' · путь от порта ',' · port path ')+fmt(path,2)+t(' мм',' mm')
 }
 function frontPlan(q){
  if(!q.vent)return '';
  const mm=v=>fmt(v,2)+t(' мм',' mm'),r=duct28(q,q).r;
  return '<h3>'+t('Фасад снаружи · труба','Front from outside · tube')+'</h3>'+
   '<svg id="isoPort44" style="display:block;width:100%;max-height:22vh" viewBox="-4 -4 '+(q.w+8)+' '+(q.h+8)+'" fill="none" stroke="currentColor" stroke-width="2">'+
   '<rect width="'+q.w+'" height="'+q.h+'"/><g transform="translate('+q.px+' '+q.py+')">'+
   '<circle r="'+r+'"/><circle r="'+q.pd/2+'" stroke-dasharray="5 4"/><path d="M-6 0h12M0 -6v12"/></g></svg>'+
   '<p>'+mm(q.w)+' × '+mm(q.h)+' × '+mm(q.t)+' · '+t('От левого верхнего угла','From top left')+' X '+mm(q.px)+' / Y '+mm(q.py)+
   ' · '+t('Вырез Ø','Cutout Ø')+mm(2*r)+' · '+t('Проход Ø','Bore Ø')+mm(q.pd)+' · L '+mm(q.pl)+
   ' · '+t('Внутри ','Inside ')+mm(q.pl-q.t)+' · '+t('До тыла ','To rear ')+mm(q.d-q.t-q.pl)+'</p>'
 }
 // R45. One normal-offset cavity supplies both seating and the solver.
 const wedge=q=>!!q?.shape29&&isPair(q);
 const review=q=>DW29.sidePair(q)||wedge(q);
 function wedgeIssue(q){
  const s=q.shape29;
  if(s.kind!=='wedge'||s.rear||s.headFacet&&s.headFacet!=='front'||!!s.vent!==!!q.vent||q.mount!=='front'||
     DW29.key(q)!=='front'||!shape29.active(q)||q.twin21||q.contour29||(q.isoLayout22||'face')!=='face'||
     q.stiffeners?.length||q.foam20||q.brace||q.boards?.length||q.dims?.square)
   return t('Для пары на клине нужен ЗЯ или ФИ со скосом сзади без рёбер и облицовки. Две круглые головки на фасаде, диффузор к диффузору.','Use a sealed or vented rear wedge without braces or lining. Mount two round drivers cone to cone on the front.');
  const a=shape29.calc(q);
  if(!a?.sec||!(q.disp>0&&a.L>q.disp))return t('Проверьте объём клина и вычет одной головки.','Check wedge volume and one driver displacement.');
  const m=RISSceneSolids.mounting(q),v=isoDimensions29(q);
  if(!(q.diam>q.cut&&q.cut>2*m.m&&m.m>0&&q.flange>0&&q.driverDepth===q.depth&&q.depth>q.t&&
       m.dims.c===q.cut&&m.dims.e>0&&m.dims.e<=q.depth&&(q.ventDia||0)<2*m.m))
   return t('Проверьте вырез, глубину, фланец, магнит и вентиляцию.','Check cutout, depth, flange, motor and vent.');
  if(q.profile15?.d1&&(!Number.isFinite(v.relief)||q.profile15.d1>q.cut||Math.max(q.profile15.h2,q.profile15.h3)>=q.depth))
   return t('Проверьте профиль относительно прохода проставки и глубины головки.','Check profile against spacer bore and driver depth.');
  if(!(q.xmax>0&&v.margin>2*q.xmax))return t('Свободный зазор между профилями должен превышать 2 × Xmax.','Free space between profiles must exceed 2 × Xmax.');
  if(!(Math.min(q.x,q.w-q.x,q.y,q.h-q.y)-q.t>=m.r))
   return t('Фланец или проставка заходит на стык фасада.','Flange or spacer crosses a baffle joint.');
  const f=shape29.mount(q),limit=r=>shape29.depthLimit(q,f,q.x,q.y,r);
  // The basket is bounded by the cutout cylinder up to the motor.
  // Without measured dimensions protect the full bore to the motor tip.
  const R=q.dims?.d>0&&q.dims?.e>0?m.m:m.cut;
  if(!(limit(m.cut)>Math.max(q.t,q.depth-m.dims.e)&&limit(R)>q.depth))
   return t('Корзина или магнит не проходит под скосом. Увеличьте глубину или опустите центр.','Basket or motor reaches the slope. Increase depth or lower the centre.');
  if(!(limit(R)-q.depth>=Math.max(1,q.ventMin||0,(q.ventDia||0)/4)))
   return t('Мало места для вентиляции у скоса. Проверьте глубину и высоту центра.','Insufficient vent clearance at the slope. Check depth and centre height.');
  if(!(q.dist*1000*Math.cos(q.angle*Math.PI/180)>v.plane))
   return t('Слушатель за плоскостью наружной головки.','Listener behind the outer driver plane.');
  if(!q.vent)return '';
  if(q.slot||q.bend||multi20(q)||Tube29.oval(q)||Bell29.on(q)||(q.portWall26||'front')!=='front'||(s.portFacet||'front')!=='front')
   return t('Для пары в клине нужна одна круглая труба на фасаде без раструбов.','Use one straight round front tube without flares in the wedge.');
  const pipe=duct28(q,q),radius=Math.max(pipe.r,pipe.flange);
  // Parallel axes. The flange disk bounds the spacer, basket, motor
  // and vent reserve throughout their depth, including the outer mate.
  if(!(Math.hypot(q.px-q.x,q.py-q.y)>m.r+radius))
   return t('Труба заходит на габарит проставки или головки. Разнесите центры.','Tube reaches the spacer or driver envelope. Move the centres apart.');
  if(!(Math.min(q.px,q.w-q.px,q.py,q.h-q.py)>q.t+radius))
   return t('Контур трубы касается стыка фасада.','Tube touches a front panel joint.');
  const why=portProblem20(q);
  if(why||!(q.pl>q.t))return !en()&&why||t('Проверьте размеры трубы за фасадом.','Check tube dimensions behind the baffle.');
  const gap=wedgeGap(q,pipe.r);
  if(!(gap>=q.pd))return t('До скоса по краю трубы ','Clearance at tube rim ')+fmt(gap,2)+t(' мм. Укоротите или опустите трубу. Нужен запас не меньше Ø прохода.',' mm. Shorten or lower the tube. Allow at least one bore diameter.');
  const g=portGeometry(q);
  if(!g.valid||g.gap13?.active||g.gap13?.blocked||!(g.leff>0))
   return t('Проверьте сечение и свободный конец трубы.','Check tube section and inner end clearance.');
  if(!(a.L>q.disp+g.dispMm3/1e6))return t('Нет объёма после вычета головки и трубы.','No volume remains after driver and tube displacement.');
  return ''
 }
 function wedgeGap(q,r){
  return shape29.depthLimit(q,shape29.mount(q,true),q.px,q.py,r)-q.pl
 }
 function wedgeNote(q){
  const a=shape29.calc(q),m=RISSceneSolids.mounting(q),v=isoDimensions29(q);
  const r=q.dims?.d>0&&q.dims?.e>0?m.m:m.cut;
  const mm=x=>(en()?x.toFixed(2):fmt(x,2))+t(' мм',' mm');
  return '<p id="isoWedge45" translate="no">'+(q.vent?t('ФИ · клин сзади · фасад','Vented rear wedge · front'):t('ЗЯ · клин сзади · фасад','Sealed rear wedge · front'))+' · '+(en()?a.L.toFixed(3):fmt(a.L,3))+t(' л до вычетов',' L gross')+
    ' · '+t('плоскость излучения +','radiating plane +')+mm(v.plane)+
    ' · '+t('запас по оси у скоса','axial clearance to slope')+' '+mm(shape29.depthLimit(q,shape29.mount(q),q.x,q.y,r)-q.depth)+
    ' (Ø '+mm(2*r)+'). '+t('Без размеров мотора проверяем полный диаметр выреза.','Without motor dimensions the entire cutout diameter is checked.')+
    (q.vent?'<br>'+t('Труба · запас до скоса по оси / по наружному краю ','Tube clearance to slope, axis / outer rim ')+mm(wedgeGap(q,0))+' / '+mm(wedgeGap(q,duct28(q,q).r))+portPath(q):'')+'</p>'
 }
 function wedgeDrawing(q){
  const a=shape29.calc(q),{faces,front}=shape29.cutGeometry29(q,a.sec),stock=faces.get(front),hole=stock.holes[0];
  return '<section id="isoReview45" translate="no"><h2>'+t('Клин сзади · проверка посадки','Rear wedge · mounting review')+'</h2><p>'+blocked(q)+'</p>'+
   '<p>'+t('Фасад снаружи, от левого верхнего угла детали','Outside front, from upper left of panel')+' · '+fmt(stock.w,2)+' × '+fmt(stock.h,2)+' · X '+fmt(hole.u,2)+' / Y '+fmt(hole.v,2)+' · Ø '+fmt(hole.diam,2)+t(' мм',' mm')+'</p>'+
   (q.vent?'<p>'+t('Труба от того же угла детали','Tube from same panel corner')+' · X '+fmt(stock.holes[1].u,2)+' / Y '+fmt(stock.holes[1].v,2)+' · Ø '+fmt(stock.holes[1].diam,2)+' · L '+fmt(q.pl,2)+t(' мм, за фасадом ',' mm, behind baffle ')+fmt(q.pl-q.t,2)+t(' мм',' mm')+'</p>':'')+
   shape29.sheet(q)+wedgeNote(q)+'<p>'+t('Проставка','Spacer')+' '+fmt(q.isoGap,2)+' · '+t('Наружный выступ','External projection')+' '+fmt(isoDimensions29(q).extension,2)+t(' мм',' mm')+'</p>'+'</section>'
 }
 function sideIssue(q){
  if(q.fold||q.horn||q.bp22||q.activePR25||q.ortho27||q.shape29||q.twin21||q.contour29||
     q.mount!=='front'||(q.isoLayout22||'face')!=='face'||q.stiffeners?.length||q.foam20||q.brace||q.rib||q.boards?.length)
   return t('Боковая пара — только круглая, диффузор к диффузору, на прямоугольном ЗЯ или ФИ без распорок и облицовки.','Side pair requires round cone-to-cone drivers on an unbraced, unlined rectangular sealed or vented box.');
  const f=DW29.pairFrame(q),v=isoDimensions29(q);
  if(![q.x,q.y,q.w,q.h,q.d,q.t].every(Number.isFinite))return t('Проверьте размеры и центр.','Check dimensions and centre.');
  if(!(q.cut>0&&q.diam>q.cut&&q.flange>0&&q.depth===q.driverDepth&&q.depth>0)||
     (q.dims?.d||q.magnetDiam||0)*(q.dims?.square?Math.SQRT2:1)>=q.cut)
   return t('Проверьте глубину, фланец, вырез и проход магнита.','Check depth, flange, cutout and motor fit.');
  if(Math.min(f.u,f.v,f.width-f.u,f.height-f.v)<q.diam/2)
   return t('Фланец пересекает край боковой детали. Измените координаты.','Flange crosses a side panel edge. Adjust the centre.');
  if(q.w-q.t-q.depth<Math.max(1,q.ventMin||0,(q.ventDia||0)/4))
   return t('Не хватает глубины для мотора и вентиляции.','Insufficient depth for the motor and vent.');
  if(!(q.xmax>0&&v.margin>2*q.xmax))
   return t('Нужны Xmax и свободный зазор больше 2 × Xmax с учётом выступов.','Enter Xmax and allow more than 2 × Xmax clear of protrusions.');
  if(!(q.disp>0&&f.width*f.height*(q.w-2*q.t)>q.disp*1e6))
   return t('Проверьте вычет внутренней головки и объём ЗЯ.','Check inner driver displacement and sealed volume.');
  if(!(f.axial>0))return t('Слушатель за плоскостью пары. Задайте угол в сторону выбранной стенки или увеличьте расстояние.','Listener behind pair plane. Aim towards the chosen wall or increase distance.');
  return q.vent?ventIssue(q):''
 }
 const faces=()=>({front:t('Фасад','Front'),left:t('Левая','Left'),right:t('Правая','Right')});
 const blocked=(q=p)=>wedge(q)?t('Пара в клине · схема для сверки. Раскрой и производственный экспорт недоступны.','Wedge pair · review only. No cut list or manufacturing export.'):t('Боковая пара · схема для сверки. Раскрой и производственный экспорт недоступны.','Side pair · review only. No cut list or manufacturing export.');
 function pathNote(q){
  if(wedge(q))return wedgeNote(q);
  if(!DW29.sidePair(q))return '';
  const f=DW29.pairFrame(q);
  return '<p translate="no" id="isoPath43">'+faces()[DW29.key(q)]+' · Z '+fmt(q.x,2)+' / Y '+fmt(q.y,2)+
    ' · '+t('плоскость +','plane +')+fmt(f.plane,2)+t(' мм · путь ',' mm · path ')+fmt(f.path,2)+t(' мм',' mm')+portPath(q)+
    '. '+t('Без затенения мотором и дифракции. Проверьте габариты магнита и свободное место снаружи.','No motor shading or diffraction. Verify motor dimensions and external clearance.')+'</p>'
 }
 function drawing(q){
  if(wedge(q))return wedgeDrawing(q);
  const f=DW29.pairFrame(q),v=isoDimensions29(q),mm=n=>fmt(n,2)+t(' мм',' mm');
  return '<section id="isoReview43" translate="no"><h2>'+faces()[q.driverWall29]+' · '+mm(f.width)+' × '+mm(f.height)+' × '+mm(q.t)+'</h2>'+
   '<p>'+blocked()+'</p><svg style="display:block;width:100%;max-height:'+(q.vent?24:36)+'vh" viewBox="-4 -4 '+(f.width+8)+' '+(f.height+8)+'" fill="none" stroke="currentColor">'+
   '<rect width="'+f.width+'" height="'+f.height+'"/><g transform="translate('+f.u+' '+f.v+')">'+
   '<circle r="'+q.diam/2+'" stroke-dasharray="4 3"/><circle r="'+q.cut/2+'" stroke-width="2"/><path d="M-6 0h12M0 -6v12"/></g></svg>'+
   '<p>'+(f.sign<0?t('Вид изнутри. ','Inside view. '):t('Вид снаружи. ','Outside view. '))+t('На детали от переднего края вправо и от верха вниз','On stock from front edge to right and top down')+' · Z '+mm(f.u)+' / Y '+mm(f.v)+
   ' · '+t('Вырез и проход Ø','Cutout and bore Ø')+mm(q.cut)+' · '+t('Фланец пунктиром Ø','Dashed flange Ø')+mm(q.diam)+'</p>'+
   '<p>'+t('Проставка','Spacer')+' '+mm(v.length)+' · '+t('Наружный выступ','Outer extension')+' '+mm(f.tip)+' · '+t('От мотора до стенки','Motor to wall')+' '+mm(q.w-q.t-q.depth)+'</p>'+frontPlan(q)+isoSketch22(q)+pathNote(q)+'</section>'
 }
 function move(){
  const field=(id,label,value)=>'<label>'+label+'<input class="full" type="number" step="any" id="'+id+'" value="'+value+'"></label>';
  const wall=DW29.key(p);
  modal(t('Стенка пары','Pair wall'),'<div id="pairMove43" translate="no"><label>'+t('Стенка','Wall')+
   '<select class="full" id="isoFace43">'+options(wall,faces())+'</select></label>'+
   field('isoU43','<span id="isoAxis43"></span>',p.x)+field('isoY43',t('Y сверху, мм','Y from top, mm'),p.y)+
   field('isoAngle43',t('Угол слушателя от фасада, °','Listener angle from front, °'),p.angle)+
   '<p>'+t('При переносе проверьте предложенный угол. Применение меняет и точку прослушивания.','Review the suggested angle. Applying also updates the listener position.')+
   ' '+p.angle+'° · '+fmt(p.dist,2)+t(' м',' m')+'</p><div id="isoPreview43" aria-live="polite"></div>'+
   '<button type="button" id="isoCancel43" class="outline">'+t('Отмена','Cancel')+'</button> <button type="button" id="isoApply43">'+t('Применить','Apply')+'</button></div>');
  const face=$('isoFace43'),apply=$('isoApply43'),angle=$('isoAngle43'),u=$('isoU43'),y=$('isoY43');
  function preview(){
   const side=face.value!=='front',info=$('isoPreview43');
   $('isoAxis43').textContent=side?t('Z от фасада, мм','Z from front, mm'):t('X слева, мм','X from left, mm');
   apply.disabled=true;
   try{
    if(![angle,u,y].every(el=>Number.isFinite(el.valueAsNumber)))throw Error(t('Заполните числа.','Complete all values.'));
    const q={...p,driverWall29:face.value,x:u.valueAsNumber,y:y.valueAsNumber,angle:angle.valueAsNumber};
    validate(q);
    const why=issue(q)||DW29.problem(q);
    if(why)throw Error(why);
    info.innerHTML=pathNote(q)||faces().front;
    apply.disabled=wall===face.value&&p.x===q.x&&p.y===q.y&&p.angle===q.angle;
    return q
   }catch(e){info.textContent=e.message}
  }
  face.onchange=()=>{
   const side=face.value!=='front',sign=face.value==='left'?-1:1;
   u.value=wall===face.value?p.x:(side?p.d:p.w)/2;
   angle.value=wall===face.value?p.angle:side?sign*Math.max(45,Math.abs(p.angle)):0;
   preview()
  };
  for(const el of [u,y,angle])el.oninput=preview;
  $('isoCancel43').onclick=()=>$('dialog').close();
  apply.onclick=()=>{
   const q=preview();if(!q||apply.disabled)return;
   $('dialog').close();replace(q);cameraPR25(q.driverWall29)
  };
  preview()
 }
 function issue(q){
  if(!isPair(q))return '';
  const v=isoDimensions29(q);
  if(!Number.isFinite(q.isoGap)||q.isoGap<1||q.isoGap>500)return t('Зазор от 1 до 500 мм.','Enter a gap from 1 to 500 mm.');
  if(v.margin<=0)return t('Измеренные выступы пересекаются. Увеличьте зазор.','The measured surfaces overlap. Increase the gap.');
  if(v.motors&&q.cut&&q.dims?.d&&(q.dims.square?Math.SQRT2:1)*q.dims.d>=q.cut)return t('Магнит не проходит в проставку. Проверьте вырез и размеры магнита.','The magnet does not fit in the spacer. Check the cutout and motor size.');
  if(v.air!=null&&!(v.air>0))return t('В камере связи не осталось воздуха. Проверьте вырез, вытеснение и зазор.','No air space remains in the coupling chamber. Check the opening, displacement and gap.');
  if(wedge(q))return wedgeIssue(q);
  if(DW29.sidePair(q))return sideIssue(q);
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
  return '<p class="isoPolarity29">'+polarity+'</p>'+pathNote(q)+terminals(q,v.reverse)+'<small>'+t('A у короба, B снаружи','A at baffle, B outside')+'</small>'+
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
    (wedge(q)?'':'<button id="isoWall43" type="button" class="outline full" translate="no">'+t('Стенка пары','Pair wall')+' · '+faces()[DW29.key(q)]+'</button>')+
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
   if(DW29.key(out)!=='front'&&!DW29.sidePair(out))throw Error(t('Сначала верните динамик на фасад.','Return the driver to the front panel first.'));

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
  if($('isoWall43'))$('isoWall43').onclick=move;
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
 return {review,wedge,drawing,blocked,active,issue,warnings,note,panel,bind,convert,single,sync}
})();
