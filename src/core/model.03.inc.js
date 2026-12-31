 syncCooling();updateThermalDelta()
}
$('coolBtn').onclick=()=>{if(tab==='speaker'&&driverTab9==='cool'){view.cool=false;changeTab('box');display()}else toggleCooling()};
function newParts(only=false){
 const {w,h,d,t}=p,H=h-2*t,W=w-2*t,D=d-2*t;
 let rows=[];
 if(p.free&&p.fold){
 rows=QwFrontR3.has(p)?
 [['Фасад',1,w,h],['Задняя стенка',1,w,h],['Верх и дно',2,w,D],['Левая',1,D,H],['Правая',1,D,H]]:
 [['Фасад и задняя',2,w,h],['Верх и дно',2,w,D],[p.exitSide==='left'?'Правая':'Левая',1,D,H],['До выхода',1,p.exitZ-p.exitW/2-t,H],['После выхода',1,d-t-p.exitZ-p.exitW/2,H]];
 p.boards.forEach((v,i)=>rows.push(['Панель '+(i+1)+' · '+fmt(Math.atan2(v.z2-v.z1,v.x2-v.x1)*180/Math.PI)+'°',1,lenBoard(v),H]));
 if(only)return rows.filter(a=>a[2]>.01);
 const note=QwFrontR3.has(p)?FrontUIR3.cutNote(p):'';
 return note+table(['Деталь','Кол-во','Размер, мм'],rows.filter(a=>a[2]>.01).map(([k,n,x,y])=>[k,n,fmt(x)+' × '+fmt(y)]))+'<p>Длины по оси перегородок. Для наклонных стыков учитывайте скос торцов и припуск. Координаты отсчитаны от левого края и фасада.</p>'+table(['№','A · X / Z','B · X / Z'],p.boards.map((a,i)=>[i+1,fmt(a.x1)+' / '+fmt(a.z1),fmt(a.x2)+' / '+fmt(a.z2)]))
 }
 return ''
}
function customHelp(){
 modal('Свободный план','<p>Левая кнопка мыши на A или B перемещает соответствующий конец перегородки. За номер перемещается вся деталь. Для новой панели нажмите «Нарисовать», затем проведите отрезок на плане. Устье автоматически занимает ширину последнего хода. Панели идут на всю высоту корпуса.</p><p>Для быстрого графика вычисляется основной путь по свободным проходам. Расчёт разбивает сглаженную ось на отрезки с переменным сечением и суммирует комплексные давления устья и диффузора. При смене шаблона на свободный план меняется способ измерения поворотов. В тупиках и ветвящихся лабиринтах основной путь не описывает все резонансы.</p><p>Кнопка «2D» решает отдельную задачу для первой моды воздуха в реальной форме. Контур задаётся по сетке, мелкие щели могут теряться. Местные потери, шум и нелинейные эффекты поворотов в АЧХ не рассчитаны. <a target="_blank" rel="noopener" href="https://ris.utwente.nl/ws/portalfiles/portal/6611390/Dequand1.pdf">Исследование поворотов воздуховодов</a>.</p><button id="baseGuide" class="outline full">ЧВ и складной рупор</button><button id="genGuide" class="full">Общее управление</button>');
 $('baseGuide').onclick=explainFold;$('genGuide').onclick=()=>help(true)
}

;/* Driver dimensions A–G. Millimetres, volumes in litres.
   Deliberately independent of app initialisation (project load before UI).
   Keep M-Vd separate from the signed correction for mounting.
   The sample-based and parts-based methods are both estimates. */
function dimensionKeys(){
  return ['a','b','c','d','e','f','g','arms','width','metal','rim','bore','coneDepth','coneDia','neck','holes'];
}
function dimensionError(o){
  if(!o || typeof o!=='object' || Array.isArray(o))return 'Нет размеров динамика.';
  if(!['cone','flat','dome'].includes(o.piston)||!['cast','stamped'].includes(o.basket)||typeof o.square!=='boolean')return 'Проверьте форму динамика.';
  for(const key of dimensionKeys()){
    const n=o[key];
    if(!Number.isFinite(n)||n<0||n>1300||(!n&&!['rim','bore','coneDepth'].includes(key)))return 'Проверьте поля размеров. Пустое поле и отрицательные значения недопустимы.';
  }
  if(o.a<20||o.g<5||o.g>1000)return 'Фланец A от 20 до 1300 мм, глубина G от 5 до 1000 мм.';
  if(!(o.a>o.b&&o.b>o.c))return 'Окружность крепежа B должна быть между вырезом C и фланцем A.';
  if(o.d*(o.square?Math.SQRT2:1)>o.c)return o.square?'Диагональ квадратного магнита больше выреза C. Уменьшите сторону D или уточните размер выреза.':'Диаметр магнита превышает вырез C.';
  if(o.e>=o.g)return 'Толщина магнита E должна быть меньше глубины G.';
  if(o.f>o.a/2)return 'Уточните толщину фланца F.';
  if(o.rim>=o.g-o.e)return 'Высота обода должна быть меньше G − E. Проверьте раздел «Детали».';
  if(o.bore>=o.d)return 'Вентиляционное отверстие должно быть уже магнита.';
  if(!Number.isInteger(o.arms)||o.arms<2||o.arms>48||!Number.isInteger(o.holes)||o.holes<2||o.holes>48)return 'Укажите целое число спиц и крепёжных отверстий от 2 до 48.';
  if(o.metal*2>=o.d||o.arms*o.width>=Math.PI*(o.d-o.metal))return 'Спицы перекрываются на стыке с магнитом. Уточните ширину, толщину и число спиц в разделе «Детали».';
  if(o.coneDia>o.c-2*o.metal||o.neck>o.coneDia||o.neck>o.d-2*o.metal)return 'Проверьте диаметр диффузора и горловины в разделе «Детали».';
  if(o.piston==='cone'){
    if(o.coneDepth<=0||o.coneDepth>=o.g-o.e)return 'Глубина конуса должна быть больше нуля и меньше G − E. Проверьте раздел «Детали».';
    if(o.coneDepth>o.rim && o.neck>o.c-2*o.metal+(o.d-o.c)*(o.coneDepth-o.rim)/(o.g-o.e-o.rim))return 'Диффузор задевает спицы. Уточните размеры.';
  }
  if(o.piston==='dome'&&o.coneDepth>o.coneDia/2)return 'Высота купола превышает радиус диффузора.';
  return '';
}
function validateDimensions(obj){
  if(dimensionError(obj))return null;
  const out={square:obj.square,basket:obj.basket,piston:obj.piston};
  for(const k of dimensionKeys())out[k]=obj[k];
  out.method=['box','geo','old'].includes(obj.method)?obj.method:'old';
  if(Number.isFinite(obj.bbK)&&obj.bbK>=1&&obj.bbK<=500)out.bbK=obj.bbK;
  if(Number.isFinite(obj.override)&&obj.override>=0&&obj.override<=600)out.override=obj.override;
  if(Number.isFinite(obj.measured)&&obj.measured>=0&&obj.measured<=300)out.measured=obj.measured;
  return out;
}
function dimensionParts(o,t){
  const area=d=>Math.PI*d*d/4;
  const motorStart=o.g-o.e, span=motorStart-o.rim;
  const motor=((o.square?o.d*o.d:area(o.d))-area(o.bore))*Math.max(0,o.g-Math.max(t,motorStart));
  const ring=(area(o.c)-area(o.c-2*o.metal))*Math.max(0,o.rim-t);
  const legs=o.arms*o.width*o.metal*Math.hypot((o.c-o.d)/2,span)*Math.max(0,motorStart-Math.max(t,o.rim))/span;
  const frame=ring+legs;
  // Front surface of an inward cone bounds air unavailable to the cabinet.
  // Clip its frustum at the inner baffle face. Open gaps between spokes are air.
  const h=o.piston==='cone'?Math.max(0,o.coneDepth-t):0;
  let cone=0;
  if(h>0){
    const small=o.neck,large=small+(o.coneDia-small)*h/o.coneDepth;
    cone=Math.PI*h*(large*large+large*small+small*small)/12;
  }
  return {motor:motor/1e6,frame:frame/1e6,cone:cone/1e6,disp:(motor+frame+cone)/1e6};
}
function estimateDimensions(obj,t,mount='front'){
  const o=validateDimensions(obj);
  if(!o||!Number.isFinite(t)||t<0)return null;
  const ref=seatCorrection(mount,t,o.f,o.a,o.c);
  const old=dimensionParts(o,t).disp-seatCorrection('front',t,o.f,o.a,o.c);
  const mvd=o.override??(o.measured!=null?o.measured-seatCorrection('front',t,o.f,o.a,o.c):o.method==='old'?old:o.method==='box'&&o.piston==='cone'?coneEstimate(o).mvd:dimensionParts(o,0).disp);
  const disp=mvd+ref;
  if(!Number.isFinite(disp)||Math.abs(disp)>600)return null;
  return {diam:o.a,cut:o.c,driverDepth:o.g,flange:o.f,depth:o.g+driverOffset(mount,t,o.f),disp,refVolume:mvd};
}
function dimensionDefaults(q){
  const a=q.diam>0?q.diam:165,c=q.cut>0&&q.cut<a?q.cut:Math.round(.88*a),g=q.driverDepth||q.depth||62;
  const main={a,b:+((a+c)/2).toFixed(2),c,d:+(.56*c).toFixed(1),e:+(.36*g).toFixed(1),
    f:q.flange||+Math.max(1,.02*a).toFixed(1),g,square:false,basket:q.basket29||'stamped',piston:'cone'};
  return {...main,...dimensionDetails(main)};
}
function dimensionDetails(o){
  // Starting dimensions are editable examples, never inferred material data.
  const n=x=>Math.round(x*100)/100, span=o.g-o.e;
  return {arms:6,holes:8,width:n(.09*o.d),metal:n(Math.min(.025*o.d,3)),
    rim:n(.16*span),bore:0,coneDia:n(.85*o.c),neck:n(.43*o.d),
    coneDepth:n(Math.min(.65*span,.3*o.c))};
}
function dimensionFigure(o,t,seat='front'){
  const s=[], Q=x=>+x.toFixed(2), ink='#193552',blue='#116aa7',orange='#c04e22',soft='#c4e3f6';
  const line=(x,y,u,v,col=ink,w=1,dash='none')=>s.push('<path d="M'+Q(x)+' '+Q(y)+'L'+Q(u)+' '+Q(v)+'" stroke="'+col+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>');
  const box=(x,y,w,h,fill,col=ink)=>s.push('<rect x="'+Q(x)+'" y="'+Q(y)+'" width="'+Q(w)+'" height="'+Q(h)+'" fill="'+fill+'" stroke="'+col+'"/>');
  const circle=(x,y,r,fill,col=ink,dash='none')=>s.push('<circle cx="'+Q(x)+'" cy="'+Q(y)+'" r="'+Q(r)+'" fill="'+fill+'" stroke="'+col+'" stroke-dasharray="'+dash+'"/>');
  const text=(x,y,v,color=ink,size=12)=>s.push('<text x="'+Q(x)+'" y="'+Q(y)+'" text-anchor="middle" fill="'+color+'" font-size="'+size+'" font-weight="600" stroke="white" stroke-width="3" paint-order="stroke">'+v+'</text>');
  const poly=(points,fill,col=ink)=>s.push('<polygon points="'+points.map(([a,b])=>Q(a)+','+Q(b)).join(' ')+'" fill="'+fill+'" stroke="'+col+'"/>');
  const dim=(a,b,base,off,key,vertical=false)=>{
    const segment=(i,j,k,l,col=blue,w=1)=>vertical?line(j,i,l,k,col,w):line(i,j,k,l,col,w);
    const sign=off>base?1:-1;
    for(const z of [a,b]){
      segment(z,base,z,off+4*sign,'#92aac2',.8);
      segment(z-2.6,off+3,z+2.6,off-3,blue,1.3);
    }
    segment(a-3,off,b+3,off);
    if(vertical)text(off+9*sign,(a+b)/2+4,key,blue,13);
    else text((a+b)/2,off+4,key,blue,13);
  };
  const X=132,Y=149,k=Math.min(199/o.a,142/Math.max(t,o.g),47/Math.max(seat==='rear'?t+o.f:o.f,o.piston==='dome'?o.coneDepth:0));
  const A=o.a*k/2,B=o.b*k/2,C=o.c*k/2,D=o.d*k/2,P=o.coneDia*k/2,H=o.neck*k/2;
  const mount=352, end=mount+o.g*k,motor=end-o.e*k,front=mount-o.f*k,inner=mount+(t-driverOffset(seat,t,o.f))*k,rim=mount+o.rim*k;
  const cone=mount+o.coneDepth*k,metal=o.metal*k;
  s.push('<svg viewBox="0 0 550 307" role="img" aria-label="Динамик спереди и в разрезе. Размеры A–G и расчётная горловина K" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Arial" stroke-linejoin="round">');
  circle(X,Y,A,soft);
  circle(X,Y,B,'none',blue,'4 3');
  for(let i=0;i<o.holes;i++){
    const a=2*Math.PI*(i+.5)/o.holes;
    circle(X+Math.cos(a)*B,Y+Math.sin(a)*B,Math.max(.7,Math.min(3,A-B,B-C)),'white');
  }
  circle(X,Y,C,'#f5faff');
  circle(X,Y,P,'#7dbce6');
  if(o.piston!=='flat')circle(X,Y,o.piston==='cone'?H:P*.85,'#d7efff');
  if(o.square)box(X-D,Y-D,2*D,2*D,'none','#527c9b');
  else circle(X,Y,D,'none','#527c9b','3 3');
  line(X-A-7,Y,X+A+7,Y,blue,.7,'9 3 2 3');line(X,Y-A-7,X,Y+A+7,blue,.7,'9 3 2 3');
  dim(X-A,X+A,Y,22,'A');dim(X-B,X+B,Y,269,'B');
  // Side elevation, load boundary shown dashed. The flange sits outside the panel.
  const left=seat==='flush'?mount:inner-t*k;
  box(left,Y-A-6,Math.max(0,inner-left),A+6-C,'#e1e6ed','#9aabba');
  box(left,Y+C,Math.max(0,inner-left),A+6-C,'#e1e6ed','#9aabba');
  if(seat==='flush')for(const z of [Y-A-6,Y+A])box(front,z,o.f*k,6,'#e1e6ed','#9aabba');
  for(const q of [-1,1]){
    const cy=Y+q*C,my=Y+q*D;
    poly([[front,Y+q*A],[mount,Y+q*A],[mount,cy],[rim,cy],[rim,cy-q*metal],[front,cy-q*metal]],soft);
    poly([[rim,cy],[motor,my],[motor,my-q*metal],[rim,cy-q*metal]],'#84bde2');
    if(o.piston==='cone')line(mount,Y+q*P,cone,Y+q*H,blue,2.4);
    line(mount,Y+q*P,mount,cy-q*metal,blue,2);
  }
  if(o.piston==='cone'){
    poly([[mount,Y-P],[cone,Y-H],[cone,Y+H],[mount,Y+P]],'#e3f3ff','none');
    for(const q of [-1,1])line(mount,Y+q*P,cone,Y+q*H,blue,2);
    line(cone,Y-H,cone,Y+H,blue,2);
  } else if(o.piston==='flat'||!o.coneDepth)line(mount,Y-P,mount,Y+P,blue,2.6);
  else s.push('<path d="M'+mount+' '+Q(Y-P)+'Q'+Q(mount-2*k*o.coneDepth)+' '+Y+' '+mount+' '+Q(Y+P)+'" fill="#e1f3ff" stroke="'+blue+'" stroke-width="2"/>');
  box(motor,Y-D,end-motor,2*D,'#6a9ec5');
  for(const z of [motor,end-(end-motor)*.14])box(z,Y-D,(end-motor)*.14,2*D,'#accbe3');
  if(o.bore)box(motor,Y-k*o.bore/2,end-motor,o.bore*k,'#fff');
  line(front-7,Y,end+6,Y,blue,.65,'9 3 2 3');
  line(inner,Y-A-10,inner,Y+A+10,orange,1.35,'5 3');

  if(o.piston==='cone'&&o.method==='box'){
    const K=coneEstimate(o).neck*k/2,m='#ae410b',x=Math.max(mount+4,motor-15);
    s.push('<g id="dm_Kguide"><title>K · узкий диаметр модели, '+fmt(coneEstimate(o).neck,1)+' мм</title>');
    for(const sign of [-1,1]){
      const at=Y+sign*K;
      line(mount,Y+sign*C,motor,at,m,1.35,'4 3');
      line(motor+3,at,x-5,at,m,1);
      line(x-2.5,at+2.5,x+2.5,at-2.5,m,1.4);
      circle(motor,at,2.4,m,'white');
    }
    line(x,Y-K,x,Y+K,m,1.45);
    text(x-10,Y+4,'K',m,14);
    s.push('</g>');
  }
  dim(mount,end,Y-D,22,'G');dim(motor,end,Y+D,269,'E');
  dim(Y-C,Y+C,mount,287,'C',true);dim(Y-D,Y+D,end,523,'D',true);
  line(front,Y-A,front,38,blue);line(mount,Y-A,mount,38,blue);line(front-15,42,mount+5,42,blue);
  text(front-22,46,'F',blue,13);
  text(132,298,'Фасад');text(395,298,'Разрез   ·   панель '+t+' мм',orange);
  s.push('</svg>');
  return s.join('');
}
function dimensionFitNote(box){
  if(box.depth<=box.t)return 'Динамик не выступает за панель. ';
  if(box.depth>=box.d-box.t)return 'До задней стенки нет зазора. Установочная глубина '+fmt(box.depth)+' мм, доступно '+fmt(box.d-box.t)+' мм. ';
  if(box.diam>Math.min(box.w,box.h))return 'Фланец шире доступного места на фасаде. ';
  const c=ventClearance(box);
  if(c.minGap<=0)return 'Нет зазора при выбранном монтаже. Преграда — '+c.obstacle+'. ';
  if(box.ventMin>0&&c.minGap<box.ventMin)
    return 'Зазор до преграды «'+c.obstacle+'» '+fmt(c.minGap)+' мм, требуется '+fmt(box.ventMin)+' мм. ';
  if(c.ratio!==null&&c.ratio<1)return 'Для указанного отверстия керна недостаточно места за магнитом. ';
  return '';
}
function openDimensions(source=p,callback=null,knownPiston=source?.profileSketchR10?.piston){
  if(source!==p&&!callback)source=p;
  if(source.contour29&&!callback)return FrameEditor29.open();
  const initial=validateDimensions(source.dims),start=initial||dimensionDefaults(source),t=source.t;
  if(!initial&&['flat','dome'].includes(knownPiston))start.piston=knownPiston;
  const labels={a:'Фланец, Ø',b:'Крепёж, Ø окружности',c:'Вырез, Ø',d:'Магнит, Ø или сторона',e:'Толщина магнита',f:'Толщина фланца',g:'Монтажная глубина',
    arms:'Спиц в корзине',holes:'Отверстий крепежа',width:'Ширина спицы',metal:'Толщина металла',rim:'Высота обода',bore:'Канал магнита, Ø',coneDia:'Диффузор, Ø',neck:'Горловина, Ø',coneDepth:'Глубина конуса'};
  const ids=dimensionKeys(),letters=ids.slice(0,7),details=ids.slice(7);
  const el=k=>$('dm_'+k);
  function numberField(key){
    const count=key==='arms'||key==='holes';
    const mark=letters.includes(key)?'<strong>'+key.toUpperCase()+'</strong>':'';
    return '<label class="dm-number">'+mark+'<span id="dm_tag_'+key+'">'+labels[key]+'</span><span class="dm-input"><input inputmode="'+(count?'numeric':'decimal')+'" type="text" maxlength="12" autocomplete="off" id="dm_'+key+'" aria-labelledby="dm_tag_'+key+'" required><small>'+(count?'шт.':'мм')+'</small></span></label>';
  }
  modal('Размеры динамика',[
    '<form id="dm_form" novalidate><div class="dm-selects">',
    '<label>Монтаж<select id="dm_mount"><option value="front">Снаружи</option><option value="flush">В потай</option><option value="rear">Изнутри</option></select></label>',
    '<label>Материал диффузора<select id="dm_coneMaterial"><option value="unknown">Не указан</option><option value="paper">Целлюлоза</option><option value="heavy">Плотный · сабвуфер</option><option value="poly">Полипропилен</option><option value="metal">Металл</option><option value="carbon">Карбон</option></select></label>',
    '<label>Корзина<select id="dm_basket"><option value="stamped">Штампованная</option><option value="cast">Литая</option></select></label>',
    '<label>Форма диффузора<select id="dm_piston"><option value="cone">Конус</option><option value="flat">Плоский</option><option value="dome">Купол наружу</option></select></label>',
    '<label>Магнит<select id="dm_magMaterial"><option value="unknown">Не указан</option><option value="ferrite">Феррит</option><option value="neo">Неодим · NdFeB</option><option value="other">Другой</option></select></label></div>',
    '<div class="dm-main"><div class="dm-primary">',letters.map(key=>numberField(key)+(key==='d'?'<label class="dm-shape31"><input type="checkbox" id="dm_square"><span>Квадратный магнит</span><i aria-hidden="true"></i></label>':'')).join(''),
    '<button type="button" class="outline" id="dm_example">Пример на 165 мм</button></div>',
    '<div class="dm-preview"><div id="dm_figure"></div>',
    '<div id="dm_result" aria-live="polite"></div></div></div>',
    '<div class="dm-summary" id="dm_message" role="status"></div>',
    '<div class="dm-settings"><label>Оценка<select id="dm_method"><option value="box">Как в BassBox</option><option value="geo">По деталям</option>'+(initial?.method==='old'?'<option value="old">Ранее сохранённая</option>':'')+'</select></label><label>Горловина K, мм<input aria-describedby="dm_khelp" id="dm_k" type="number" step="any" min="1" max="500" placeholder="Авто"></label><label>Свой M-Vd, л<input id="dm_actual" type="number" step="any" min="0" max="600" placeholder="Авто"></label></div><p id="dm_calculation"></p>',
    '<p id="dm_khelp"><b>Где измерить K?</b> На разрезе оранжевый пунктир показывает расчётную форму от выреза C до магнита. K — диаметр её узкого конца. Для приближения измерьте штангенциркулем диаметр стыка конуса с каркасом катушки поперёк оси. Если стык скрыт, возьмите размер с чертежа или оставьте поле пустым. Тогда K оценивается по A. Диаметр колпачка для этого не подходит.</p>',
    '<details id="dm_detail"><summary>Детали корзины, магнита и диффузора</summary>',
    '<p>Здесь указаны примерные размеры, пока вы не введёте свои. Толщина обода принимается равной толщине спиц. Для профильной спицы укажите толщину, равную площади сечения металла, делённой на ширину.</p>',
    '<div class="dm-details">',details.map(numberField).join(''),'</div>',
    '<div class="dm-tools"><button type="button" class="outline" id="dm_defaults">Заново оценить детали по A–G</button><span>Заменит только значения в этом разделе</span></div></details>',
    '<details><summary>Как считается объём и что меняется на АЧХ</summary>',
    '<p>G отсчитывается от тыльной поверхности фланца. M-Vd в литрах оценивает объём до поправки на монтаж. На рисунке пунктиром показана внутренняя плоскость фасада.</p>',
    '<p>Оценка по образцам BassBox для конического диффузора в мм³ равна объёму магнита плюс 0,2618 · (G−E) · (C² + CK + K²). Круглый магнит — πD²E/4, квадратный — D²E. Подбор K по наружному диаметру является приближением и допускает ручную замену. Вариант «По деталям» использует геометрию спиц и конуса.</p>',
    '<p>Для наружного монтажа из M-Vd вычитается цилиндр выреза Ø C на толщину стенки. При монтаже в потай остаётся толщина t−F. Изнутри прибавляется оценка полного диска фланца Ø A толщиной F. Сверьте её с реальным профилем. При отрицательном вычете к ящику добавляется воздух из выреза. Если известен M-Vd, укажите его в одноимённом поле. Для прямого вычета используйте поле «Вытеснение» вне окна.</p>',
    '<p>Магнит — цилиндр или квадратная призма за вычетом сквозного канала. Основание корзины — кольцо, спицы — наклонные бруски с заданным сечением. Промежутки между спицами остаются свободными. Для конуса вычитается недоступный ящику объём усечённого конуса. Высота конуса отсчитывается от плоскости прилегания до горловины. Плоская мембрана и наружный купол не заходят за панель.</p>',
    '<p>Это оценка без катушки, шайбы, колпачка и клемм. Размеры A и B задают крепление. Диаметр C задаёт начало обода. Вытеснение не равно объёму хода Sd × Xmax. Если производитель приводит объём для вашей установки, используйте его в поле «Вытеснение».</p>',
    '<p>Изменения геометрии влияют на АЧХ через чистый объём короба. Для одинаковых размеров штамповка и литьё дают одинаковое вытеснение. На механические резонансы также влияют жёсткость и крепление. Их нельзя надёжно оценить по одной технологии изготовления. Для сравнения используйте измеренную АЧХ.</p>',
    '<p class="dm-links"><a target="_blank" rel="noopener noreferrer" href="https://www.ground-zero-audio.com/wp-content/uploads/gzbasicsenclosures.pdf#page=4">Ground Zero · объём</a><a target="_blank" rel="noopener noreferrer" href="https://www.linkwitzlab.com/frontiers_2.htm">Linkwitz Lab · крепление</a></p></details>',
    '<div class="dm-actions"><span id="dm_status"></span><button type="button" class="outline" id="dm_cancel">Отмена</button><button type="submit" class="primary" id="dm_apply">Применить</button></div></form>'
  ].join(''));
  const fmtL=n=>n.toFixed(3).replace('.',',')+' л';
  const touched=new Set(initial?details:[]);
  let example=false,solution=null;
  function read(){
    const out={square:el('square').checked,piston:el('piston').value,basket:el('basket').value};
    for(const key of ids){
      const str=el(key).value.trim().replace(',','.');
      out[key]=/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(str)?Number(str):NaN;
    }
    return out;
  }
  function fill(o){
    for(const key of ids)el(key).value=String(o[key]).replace('.',',');
    el('square').checked=!!o.square;
    el('piston').value=o.piston;el('basket').value=o.basket;
  }
  function refreshDetails(){
    const q=read();
    if(!(q.c>0&&q.d>0&&q.g>q.e))return;
    const values=dimensionDetails(q);
    for(const key of details)if(!touched.has(key))el(key).value=String(values[key]).replace('.',',');
  }
  function draw(){
    const q=read(),mount=el('mount').value;
    q.method=el('method').value;
    if(el('actual').value!=='')q.override=el('actual').valueAsNumber;
    if(el('k').value!=='')q.bbK=el('k').valueAsNumber;
    el('k').placeholder=String(bbNeck(q.a));el('k').disabled=q.method!=='box'||q.piston!=='cone';el('khelp').hidden=el('k').disabled;
    el('k').setAttribute('aria-invalid',String(q.bbK!=null&&!el('k').disabled&&q.bbK>q.c));
    const err=!el('k').disabled&&q.bbK>q.c?'Горловина K превышает диаметр C. Проверьте размер в мм.':mount==='flush'&&q.f>=t?'Выборка под фланец должна быть меньше толщины фасада.':!el('k').validity.valid||!el('actual').validity.valid?'Проверьте значения K и M-Vd.':'';
    const res=!err&&estimateDimensions(q,t,mount);
    solution=null;
    el('tag_d').textContent=q.square?'Сторона магнита':'Диаметр магнита';
    el('tag_coneDepth').textContent=q.piston==='dome'?'Высота купола':'Глубина конуса';
    el('neck').disabled=q.piston!=='cone';
    el('coneDepth').disabled=q.piston==='flat';
    el('apply').disabled=!res;
    el('message').classList.toggle('dm-invalid',!res);
    for(const key of ids){
      const invalid=!Number.isFinite(q[key])||q[key]>1300||
        (key==='b'&&!(q.a>q.b&&q.b>q.c))||
        (key==='f'&&(q.f<=0||q.f>q.a/2||mount==='flush'&&q.f>=t))||
        (key==='d'&&(q.d<=0||q.d*(q.square?Math.SQRT2:1)>q.c));
      el(key).setAttribute('aria-invalid',String(invalid));
      if(invalid&&details.includes(key))el('detail').open=true;
    }
    if(!res){
      el('calculation').textContent='';el('message').textContent=err||dimensionError(q)||'Проверьте размеры.';
      el('figure').innerHTML='<div class="dm-empty">Проверьте размеры для построения схемы</div>';
      el('result').textContent='Расчёт недоступен';
      el('status').textContent='Параметры не применены';
      return;
    }
    solution={dims:q,mount,coneMaterial:el('coneMaterial').value,magMaterial:el('magMaterial').value,...res};
    el('figure').innerHTML=dimensionFigure(q,t,mount);
    const v=coneEstimate(q),bb=q.method==='box'&&q.piston==='cone',geo=dimensionParts(q,0);
    el('calculation').textContent=(q.override!=null?'Использовано поле «Свой M-Vd». ':bb?('K '+fmt(v.neck,1)+' мм · '+(q.bbK?'введено вручную':'оценка по A')+'. '):q.method==='old'?'Оценка из версии 4. ':'Расчёт по деталям. ')+offsetLabel(mount)+' · '+fmt(res.refVolume,3)+(res.disp>=res.refVolume?' + ':' − ')+fmt(Math.abs(res.disp-res.refVolume),3)+' ≈ '+fmt(res.disp,3)+' л.';
    el('result').innerHTML=[['Магнит',bb?v.motor:geo.motor],[bb?'Конус':'Рама и конус',bb?v.body:geo.cone+geo.frame],['M-Vd',res.refVolume],['Вычет из Vb',res.disp]].map(([label,n])=>'<div>'+label+'<b>'+fmtL(n)+'</b></div>').join('');
    const intro=example?'Пример для проверки. При применении он заменит размеры текущего динамика. ':touched.size<details.length?'Часть размеров в «Деталях» подобрана приблизительно. Проверьте их перед применением. ':'Проверьте параметры в «Деталях» перед применением. ';
    // The setup wizard has not sized its new box yet. Do not compare the
    // proposed driver to a previous project's baffle or partitions there.
    const note=callback?'':dimensionFitNote(installed());
    el('message').textContent=note+intro+'Тип корзины сам по себе не меняет АЧХ.';
    el('status').textContent='Вытеснение   '+fmtL(source.disp||0)+' → '+fmtL(res.disp);
  }
  el('form').oninput=e=>{
    const key=e.target.id.slice(3);
    if(details.includes(key))touched.add(key);
    if(letters.includes(key))refreshDetails();
    draw();
  };
  el('example').onclick=()=>{
    const sample={a:165,b:158,c:145,d:80,e:30,f:4,g:62,square:true,basket:'stamped',piston:'cone'};
    el('actual').value='';el('method').value='box';el('k').value='';touched.clear();example=true;fill({...sample,...dimensionDetails(sample)});draw();
  };
  el('defaults').onclick=()=>{touched.clear();refreshDetails();draw()};
  el('cancel').onclick=()=>callback?callback(null):$('dialog').close();
  function installed(){
    const candidate={...source,...solution};
    if(candidate.dims?.bore||source.dims?.bore)candidate.ventDia=candidate.dims.bore;
    return candidate
  }
  el('form').onsubmit=e=>{
    e.preventDefault();draw();
    if(!solution)return;
    const candidate=installed();
    if(callback)return callback(candidate);
    replace(candidate);
    if(p===candidate||p.dims===candidate.dims)$('dialog').close();
    else el('message').textContent='Размеры не применены. Проверьте свободное место для динамика и порта.';
  };
  el('method').value=initial?.method||'box';el('k').value=initial?.bbK||'';
  el('actual').value=initial?.override??(initial?.measured!=null?source.refVolume:'');
  el('mount').value=source.mount||'front';el('mount').disabled=isPair(source);
  el('coneMaterial').value=source.coneMaterial||'unknown';el('magMaterial').value=source.magMaterial||'unknown';
  fill(start);draw();
}
// BassBox stores an unmounted M-Vd for the driver. Import it independently
// of the example enclosure and apply this project's baffle geometry.
function importGeometry(row,t){
 if(!(row.mvd>0&&row.mvd<=600&&row.cut>0&&row.diam>row.cut))return row;
 const out={...row,disp:row.mvd+seatCorrection('front',t,row.flange,row.diam,row.cut)};
 out.est='Из BB6 получен M-Vd '+fmt(row.mvd,4)+' л. Вычет рассчитан для наружной установки на текущем фасаде. Уточните форму магнита и спицы.';
 if(Array.isArray(row.shape)){
  const [a,b,c,d,e,f,g]=row.shape;
  const main={a,b,c,d,e,f,g,square:false,basket:'stamped',piston:'cone'};
  out.imported=validateDimensions({...main,...dimensionDetails(main),method:'box',override:row.mvd})
 }
 return out
}
function restoreGeometry(q,row){
 if(!row.mvd||!row.est||!(row.cut>0))return;
 q.flange=valid('flange',row.flange)?row.flange:base.flange;
 q.refVolume=Math.abs(q.disp-row.disp)<.00001?row.mvd:Math.max(0,q.disp-seatDelta(q));
 if(row.imported&&q.diam===row.diam&&q.cut===row.cut&&q.driverDepth===row.depth&&q.refVolume<=600)
  q.dims={...row.imported,override:q.refVolume};
 syncDriverVolume(q)
}


;// Dimensional model v4. All in-plane coordinates start at the interior corner.
function wallNames(){return {front:'Фасад',back:'Задняя',left:'Левая',right:'Правая',top:'Крышка',bottom:'Дно'}}
function wallSize(q,id){
 const W=q.w-2*q.t,H=q.h-2*q.t,D=q.d-2*q.t;
 if(id==='left'||id==='right')return [D,H,W];
 if(id==='top'||id==='bottom')return [W,D,H];
 return [W,H,D]
}
function readRibs(a){
 if(a===undefined)return [];
 if(!Array.isArray(a)||a.length>48)throw Error('Допустимо до 48 рёбер.');
 return a.map(r=>{
  if(!r||!Object.hasOwn(wallNames(),r.face)||!['x1','y1','x2','y2','b','h'].every(k=>Number.isFinite(r[k])&&r[k]>=0&&r[k]<=3000)||r.b<1||r.h<1||ribSize(r)<1)throw Error('Проверьте размеры ребра.');
  const {face,x1,y1,x2,y2,b,h}=r;return {face,x1,y1,x2,y2,b,h}
 })
}
function ribSize(r){return SealedProject.ribSize(r)}
function ribLitres(q){return SealedProject.ribLitres(q)}
function seatDelta(q){return q.contour29?Frame29.seat(q):seatCorrection(q.mount,q.t,q.flange,q.diam,q.cut)}
function syncDriverVolume(q){
 if(q.contour29){
  const c=q.contour29,issue=Frame29.reference(q);
  if(issue)throw Error(issue);
  // Conservative major axes only for legacy readers. Never derive Sd.
  q.diam=Math.max(c.frame.w,c.frame.h);q.cut=Math.max(c.cut.w,c.cut.h)
 }
 if(q.dims){
  const d=estimateDimensions(q.dims,q.t,q.mount);
  if(!d)throw Error('Проверьте размеры A–G.');
  Object.assign(q,d);
  q.est=q.dims.measured!=null||q.dims.override!=null?'Объём задан вручную. Размеры A–G сохранены.':q.dims.method==='old'?'Сохранён расчёт версии 4. Для новой оценки выберите метод в окне A–G.':'Вычет по A–G с поправкой на монтаж.'
 }else{
  q.depth=q.driverDepth+driverOffset(q.mount,q.t,q.flange);
  if(q.refVolume>=0)q.disp=q.refVolume+seatDelta(q)
 }
 if(!['diam','cut','depth','disp','driverDepth','flange','refVolume'].every(k=>valid(k,q[k])))throw Error('Размеры не согласованы с толщиной фасада.');
 return q
}
function changeSeat(src,mount,isobaric){
 if(src.bp22&&isobaric!=='single')throw Error('Для бандпасса доступна одна головка.');
 const q={...src,mount:isobaric==='single'?mount:'front',isobaric};if(isobaric!=='single')q.twin21=null;if(isobaric!==src.isobaric)q.rated21=null;
 if(q.mount!==src.mount&&src.refVolume<0&&!q.dims)q.refVolume=Math.max(0,src.disp-seatDelta(src));
 return syncDriverVolume(q)
}
function setInstalledVolume(q,v){
 const m=v-seatDelta(q);
 if(q.contour29&&(m<0||m>1500))return false;
 if(q.dims){
  if(m<0||m>600)return false;
  q.dims={...q.dims,override:m};delete q.dims.measured
 }else q.refVolume=m>=0&&m<=1500?m:-1;
 q.disp=v;return true
}
function editDriverGeometry(q,k){
 const key=({diam:'a',cut:'c',driverDepth:'g',flange:'f'})[k];
 if(key&&q.dims){
  const o={...q.dims,[key]:q[k]};
  if(!dimensionError(o))q.dims=o;
  else{q.dims=null;q.est='Размеры изменены вручную. Пересчёт по A–G отключён. Проверьте объём.'}
 }
 return syncDriverVolume(q)
}
function updateDriverBadge(){
 if(!$('driverVolume'))return;
 $('driverVolume').innerHTML=volumeLabel(p);
 if($('v_disp')&&document.activeElement!==$('v_disp'))$('v_disp').value=round(p.disp)
}
// Project small solid displacements onto adjoining segments of the 1-D duct.
function projectLine(q){
 if(!q.fold)return null;
 if(isPair(q)&&q.isoLayout22==='back')q={...q,disp:driverLitres21(q),depth:q.t};
 const g=q.free?traceMaze(q):Maze.structure(q);
 if(g.error||!q.stiffeners.length)return g;
 const n=g.segs.length-(q.free?1:0),skip=g.segs.length-g.segments.length;
 const occupied=Array(n).fill(0);
 for(const r of q.stiffeners){
  const count=clamp(Math.ceil(ribSize(r)/8),6,240),v=ribSize(r)*r.b*r.h/1e6/count;
  for(let j=0;j<count;j++){
   const k=(j+.5)/count,u=r.x1+(r.x2-r.x1)*k+q.t,w=r.y1+(r.y2-r.y1)*k+q.t;
   const near=q.t+r.h/2;
   const x=r.face==='left'?near:r.face==='right'?q.w-near:u;
   const z=r.face==='front'?near:r.face==='back'?q.d-near:r.face==='left'||r.face==='right'?u:w;
   let best=Infinity,at=0;
   for(let i=0;i<n;i++){
    const a=g.path[i],b=g.path[i+1],dx=b.x-a.x,dz=b.z-a.z;
    const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const dist=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;if(dist<best){best=dist;at=i}
   }
   occupied[at]+=v
  }
 }
 g.net-=ribLitres(q);
 for(let i=0;i<n;i++)if(occupied[i]){
  if(i<skip)g.chamber-=occupied[i];
  else {const s=g.segments[i-skip];s.area-=occupied[i]*1e4/s.len}
 }
 if(g.net<=0||g.chamber<0||g.segments.some(s=>s.area<=0))g.error='Проверьте сечение канала и размеры рёбер.';
 return g
}
function ribBounds(q,r){
 const [w,h,d]=wallSize(q,r.face),l=ribSize(r);
 const dx=Math.abs(r.y2-r.y1)*r.b/(2*l),dy=Math.abs(r.x2-r.x1)*r.b/(2*l);
 return l>=1&&r.b>=1&&r.h>=1&&r.h<=d+.001&&Math.min(r.x1,r.x2)>=dx-.001&&Math.min(r.y1,r.y2)>=dy-.001&&Math.max(r.x1,r.x2)<=w-dx+.001&&Math.max(r.y1,r.y2)<=h-dy+.001
}
function ribProblem(q,i){
 return ribBounds(q,q.stiffeners[i])?braceConflict(q,i):'Ребро выходит за края стенки'
}
function addRibWarnings(list,q){
 for(let i=0;i<q.stiffeners.length;i++){
  const err=ribProblem(q,i);
  if(err)list.push({level:'bad',rib:i,s:'Ребро №'+(i+1)+' · '+wallNames()[q.stiffeners[i].face]+'. '+err+'.'})
 }
}
function ribParts(){
 if(!p.stiffeners.length)return '';
 return '<h3>Рёбра стенок · '+fmt(ribLitres(p),3)+' л</h3>'+table(['№ · стенка','Длина × ширина × высота, мм','A, мм','B, мм'],p.stiffeners.map((r,i)=>[(i+1)+' · '+wallNames()[r.face],[ribSize(r),r.b,r.h].map(x=>fmt(x)).join(' × '),fmt(r.x1)+' / '+fmt(r.y1),fmt(r.x2)+' / '+fmt(r.y2)]))+'<p>Координаты по оси ребра от внутренней кромки. Фасад и задняя стенка — X/Y, боковины — Z/Y, крышка и дно — X/Z. X направлена вправо, Y вниз, Z от фасада назад.</p>'
}
function evaluateCandidate(q){
 const old={p,geometry,cooling,result};
 try{
  p=validate(q);geometry=projectLine(p);cooling=ventClearance(p);
  try{result=solveModel(working(p,cooling),geometry)}catch{result=null}
  return {issues:inspect(),result,geometry,cooling}
 }catch{return null}finally{({p,geometry,cooling,result}=old)}
}
function applyCorrection(item){
 if(item?.pi25){$('hideDetail20')?.click();seekPr25();if($('pi25_more'))$('pi25_more').open=true;return}
 if(item?.bp22){$('hideDetail20')?.click();changeTab(item.bp22);if(item.bp22==='box')switchPanel10('size');return}
 if(!item)return;
 if(item.twin21)return Bank29.focus();
 if(item.rib!=null)return repairRib(item.rib);
 if(item.s.includes('сечение канала и размеры рёбер')&&p.stiffeners.length)return repairRib(p.stiffeners.length-1,true);
 if(sheet==='walls')sheet='model';
 try{fixIssue(item)}catch(e){notify('Не удалось подобрать безопасную правку. '+e.message)}
 display()
}
const wallState={face:'back',selected:-1,draw:false,bare:false,auto:true,pa:100,b:18,h:40,cache:null};
function fitRib(q,r){
 const [w,h,d]=wallSize(q,r.face);if(Math.min(w,h,d)<1||ribSize(r)<1)return null;
 r={...r,b:clamp(r.b,1,Math.min(w,h)),h:clamp(r.h,1,d)};
 const l=ribSize(r),nx=(r.x2-r.x1)/l,ny=(r.y2-r.y1)/l;
 const ex=Math.abs(ny)*r.b/2,ey=Math.abs(nx)*r.b/2;
 const length=Math.min(l,(w-2*ex)/(Math.abs(nx)||1e-10),(h-2*ey)/(Math.abs(ny)||1e-10));
 if(length<1)return null;
 const a=nx*length/2,b=ny*length/2;
 const x=clamp((r.x1+r.x2)/2,ex+Math.abs(a),w-ex-Math.abs(a)),y=clamp((r.y1+r.y2)/2,ey+Math.abs(b),h-ey-Math.abs(b));
 return {...r,x1:round(x-a),x2:round(x+a),y1:round(y-b),y2:round(y+b)}
}
function ribCandidate(r,i,reduce=false,clearance=0){
 const list=p.stiffeners.slice(),[w,h]=wallSize(p,r.face),center=[(r.x1+r.x2)/2,(r.y1+r.y2)/2];
 const offsets=[];
 for(let a=0;a<=12;a++)for(let b=0;b<=12;b++){
  const x=w*a/12,y=h*b/12;offsets.push([x,y,(x-center[0])**2+(y-center[1])**2])
 }
 offsets.sort((a,b)=>a[2]-b[2]);offsets.unshift(center);
 const initialErrors=list.map((v,k)=>k===i?true:!!ribProblem(p,k));
 const q={...p,stiffeners:list};
 for(let ratio of (reduce?[.7,.45,.25,.1]:[1,.8,.55,.3,.15]))for(const [x,y] of offsets){
  const dx=(r.x2-r.x1)*ratio/2,dy=(r.y2-r.y1)*ratio/2;
  const candidate=fitRib(p,{...r,x1:x-dx,x2:x+dx,y1:y-dy,y2:y+dy,h:Math.max(1,ratio<.5?r.h*.5:r.h)});
  if(!candidate||ribSize(candidate)<Math.max(5,candidate.b))continue;
  list[i]=candidate;
  if(ribProblem(q,i)||list.some((_,k)=>k>i&&!initialErrors[k]&&ribProblem(q,k)))continue;
  if(clearance&&braceVentGap(q,i,(q.ventDia||0)/2)<clearance)continue;
  if(reduce&&projectLine(q)?.error)continue;
  return candidate
 }
 return null
}
function repairRib(i,reduce=false){
 const r=p.stiffeners[i],cand=ribCandidate(r,i,reduce);
 if(!cand){enterWalls(r.face,i);wallView.focus(r.face);notify('Свободное место на этой стенке не найдено. Выберите другую стенку или уменьшите сечение.');return}
 const stiffeners=p.stiffeners.slice();stiffeners[i]=cand;replace({...p,stiffeners});
 notify('Ребро №'+(i+1)+' помещено на стенку. Длина '+fmt(ribSize(cand))+' мм, высота '+fmt(cand.h)+' мм. Ctrl+Z — отменить.')
}

function wallHoles(id){
 const t=p.t,holes=[];
 if(p.bp22){
  const g=bp22Layout(p);
  if(g.front.slot&&id==='front'){
    const {x,y,slot}=g.front;return [{x:x-t,y:y-t,w:slot.width,h:slot.height}]
  }
  return id==='front'?[g.rear,g.front].filter(a=>a.D).map(a=>({x:a.x-t,y:a.y-t,r:a.D/2+3})):[]
 }
 if(p.vent&&!p.slot)for(const a of tubes20(p)){
  if((a.portWall26||'front')===id)holes.push({x:a.px-t,y:a.py-t,r:Bell29.bore(a)/2,ry:Bell29.bore(a,true)/2})
 }
 if(p.vent&&p.slot&&id===(p.portWall26||'front')){
  const m=isElbow(p)?Elbow29.frame(p).mouth:{u:p.px,v:p.py,w:p.sw,h:p.sh};
  holes.push({x:m.u-t,y:m.v-t,w:m.w,h:m.h})
 }
 if(p.activePR25)for(const s of p.pr25.spots)if(s.face===id)holes.push({x:s.u-t,y:s.v-t,r:p.pr25.cut/2});
 if(p.cut)for(const head of Drivers29.onFace(p,id))
    holes.push(p.contour29?Frame29.opening(p.contour29,head.x-t,head.y-t):{x:head.x-t,y:head.y-t,r:p.cut/2});
 if(p.fold&&id===(p.free?p.exitSide:p.walls.length%2?'left':'right')){
  const w=p.free?p.exitW:p.d-1.5*t-p.walls.at(-1).z;
  holes.push({x:p.free?(id==='front'?p.exitX:p.exitZ)-t:p.d-2*t-w/2,y:p.h/2-t,w,h:p.h-2*t})
 }
 return holes
}
function wallModes(){
 const st=wallState;
 if(st.cache?.q===p&&st.cache.freq===freq)return st.cache;
 const solids=[],supports=braceContacts(p,solids);
 const faces=Object.keys(wallNames()).map(id=>{
  const [width,height]=wallSize(p,id),holes=wallHoles(id),ribs=p.stiffeners.map((r,index)=>({...r,index})).filter(r=>r.face===id);
  const contacts=supports[id]||[],active=ribs.concat(contacts);
  const missing=!p.bp22&&!p.cut&&Drivers29.onFace(p,id).length>0;
  const a=missing?null:wallResponse(width,height,p.t,p,[],freq,holes);
  const b=a&&active.length?wallResponse(width,height,p.t,p,active,freq,holes):a;
  return {id,width,height,ribs,contacts,holes,a,b,missing}
 });
 const scale=Math.max(1e-14,...faces.flatMap(o=>[o.a?.peak||0,o.b?.peak||0]));
 return st.cache={faces,scale,solids,q:p,freq}
}
function displayAmp(a){
 if(!Number.isFinite(a))return '—';
 if(a>0&&a<.00005)return a.toExponential(1).replace('.',',');
 return fmt(a,a>=100?1:a>=1?2:4)
}
function updateWallPanel(){
 const st=wallState;
 const entry=(id,text)=>'<label class="field">'+text+'<div class="entry"><input type="number" step="any" min="0" max="3000" id="wr_'+id+'"> мм</div></label>';
 $('wallPanel').innerHTML='<div class="wallSection"><div class="row"><h3>Вибрации стенок</h3><div class="push"></div><b id="wallHz"></b></div><div class="wallRow heads"><span>Стенка</span><span>Было</span><span>Сейчас</span><span>1-я мода</span></div>'+
 Object.entries(wallNames()).map(([k,label])=>'<button class="wallRow" data-wall="'+k+'"><span>'+label+'</span><span></span><span></span><span></span></button>').join('')+
 '<p>Быстрая оценка отдельных стенок при одном давлении. Общий расчёт со швами откройте кнопкой «Сборка и АЧХ».</p><div id="wallContacts12" hidden></div></div>'+
 '<div class="wallSection"><div class="row"><h3 id="wallTitle"></h3><div class="push"></div><small id="wallSize"></small></div><div class="row wallActions"><button class="primary" id="wallDraw">Нарисовать</button><button class="outline" id="wallAdd">+ По центру</button></div><div id="ribIndex"></div>'+
 '<div class="grid">'+entry('b','Ширина ребра')+entry('h','Выступ внутрь')+'</div>'+
 '<div id="endInputs"><div class="grid">'+entry('x1','A · U')+entry('y1','A · V')+entry('x2','B · U')+entry('y2','B · V')+'</div>'+
 '<div class="row wallActions"><button class="outline" id="wallCenter">По центру</button><button class="outline" id="wallRotate">↻ 90°</button><button class="outline" id="wallDelete">Убрать</button></div><button id="wallEven" class="outline full" style="margin-top:7px">Равные просветы</button></div>'+
 '<p id="wallNumbers"></p><p id="wallError" class="bad"></p></div>'+
 '<div class="wallSection"><h3>Материал и нагрузка</h3><div class="grid">'+['elastic','density','eta','nu'].map(k=>field(k,p[k],'wm_')).join('')+'</div>'+
 '<label class="tick"><input type="checkbox" id="wallAuto">Давление по сигналу</label><label class="field">Пиковое давление<div class="entry"><input id="wallPa" min="0" max="100000" type="number" step="any"> Па</div></label><p id="wallCaution"></p></div>';
 all('[data-wall]').forEach(el=>el.onclick=()=>{
  const id=el.dataset.wall;st.draw=false;st.face=id;st.selected=p.stiffeners.findIndex(a=>a.face===id);refreshWalls();wallView.focus(id)
 });
 $('wallDraw').onclick=()=>{st.draw=!st.draw;st.bare=false;st.selected=-1;refreshWalls();if(st.draw)wallView.focus(st.face)};
 $('wallAdd').onclick=()=>{
  const [w,h]=wallSize(p,st.face),vertical=w>h;
  const r={face:st.face,b:st.b,h:st.h,x1:vertical?w/2:0,x2:vertical?w/2:w,y1:vertical?0:h/2,y2:vertical?h:h/2};
  let next=fitRib(p,r);if(!next)return;
  if(ribProblem({...p,stiffeners:[...p.stiffeners,next]},p.stiffeners.length)){
   const alt=ribCandidate(next,p.stiffeners.length);
   if(alt){next=alt;notify('Центр занят. Показано ближайшее свободное место.')}
  }
  wallChange(st.face,-1,next,'end',true);wallView.focus(st.face)
 };
 $('wallEven').onclick=()=>spaceWallRibs(true);
 $('wallDelete').onclick=()=>{const stiffeners=p.stiffeners.filter((r,i)=>i!==st.selected);st.selected=-1;replace({...p,stiffeners})};
 $('wallCenter').onclick=()=>centerWallRib(false);$('wallRotate').onclick=()=>centerWallRib(true);
 for(const k of ['x1','x2','y1','y2','b','h']){
  const el=$('wr_'+k);
  el.onfocus=()=>{el.select();el.dataset.first='1'};
  el.oninput=()=>{
   const v=el.valueAsNumber;if(!Number.isFinite(v)||v>3000||v<(['b','h'].includes(k)?1:0))return;
   if(['b','h'].includes(k))st[k]=v;
   const i=st.selected,r=p.stiffeners[i];if(!r)return;
   const next=fitRib(p,{...r,[k]:v});if(!next)return;
   if(p.bp22){const list=p.stiffeners.slice();list[i]=next;const fault=bp29Conflict({...p,stiffeners:list});if(fault){$('wallError').textContent=fault;return}}
   if(el.dataset.first){remember();delete el.dataset.first}
   const stiffeners=p.stiffeners.slice();stiffeners[i]=next;p={...p,stiffeners};st.bare=false;schedule()
  };
  el.onblur=()=>requestAnimationFrame(()=>refreshWalls())
 }
 for(const k of ['elastic','density','eta','nu']){
  const el=$('wm_'+k);el.onfocus=()=>{el.select();el.dataset.first='1'};
  el.oninput=()=>{const v=el.valueAsNumber;if(!valid(k,v))return;if(el.dataset.first){remember();delete el.dataset.first}p={...p,[k]:v,panel31:'custom'};schedule()};
  el.onblur=()=>el.value=p[k]
 }
 $('wallAuto').onchange=e=>{st.auto=e.target.checked;refreshWalls()};
 $('wallPa').oninput=e=>{if(e.target.validity.valid&&e.target.valueAsNumber>=0){st.pa=e.target.valueAsNumber;refreshWalls()}};
 $('wallPa').onblur=()=>refreshWalls()
}
function centerWallRib(rotate){
 const i=wallState.selected,r=p.stiffeners[i];if(!r)return;
 const [w,h]=wallSize(p,r.face),x=rotate?(r.x1+r.x2)/2:w/2,y=rotate?(r.y1+r.y2)/2:h/2;
 const a=(r.x2-r.x1)/2,b=(r.y2-r.y1)/2,dx=rotate?-b:a,dy=rotate?a:b;
 const cand=fitRib(p,{...r,x1:x-dx,x2:x+dx,y1:y-dy,y2:y+dy});
 if(cand)wallChange(r.face,i,cand,'end',true)
}
function wallChange(face,i,coords,phase,exact=false){
 if(DW29.any(p)||shape29.active(p))return;
 const st=wallState,newRib=i<0;
 if(newRib&&p.stiffeners.length>=48)return notify('В проекте уже 48 рёбер.');
 if(phase==='start'){st.dragFrom=p.stiffeners[i];st.dragSaved=false;return}
 const src=newRib?{b:st.b,h:st.h}:p.stiffeners[i];if(!src)return;
 const r={...src,...coords,face},[w,h]=wallSize(p,face);
 if(view.magnet&&!exact){
  const even=!newRib&&spaceWallRibs(false);
  if(even&&even[i]){
   for(const k of ['x','y']){
    const d=(even[i][k+'1']+even[i][k+'2']-r[k+'1']-r[k+'2'])/2;
    if(Math.abs(d)<6&&(k==='x'?Math.abs(r.x1-r.x2):Math.abs(r.y1-r.y2))<.2){r[k+'1']+=d;r[k+'2']+=d}
   }
  }
  for(const [k,max] of [['x',w],['y',h]]){
   const a=k+'1',b=k+'2',mid=(r[a]+r[b])/2,target=magnetic(mid,max);
   if(mid!==target){r[a]+=target-mid;r[b]+=target-mid}
   else if(newRib||!st.dragFrom||Math.abs((r[b]-r[a])-(st.dragFrom[b]-st.dragFrom[a]))>.1){
    r[a]=magnetic(r[a],max);r[b]=magnetic(r[b],max)
   }
  }
 }
 const next=fitRib(p,r);if(!next||ribSize(next)<2)return;
 if(p.bp22){
   const list=p.stiffeners.slice();list[newRib?list.length:i]=next;
   const q={...p,stiffeners:list},why=bp29Conflict(q);
   if(why){if(phase==='end')notify(why);return}
 }
 if(newRib||exact||!st.dragSaved){remember();st.dragSaved=true}
 const stiffeners=p.stiffeners.slice();st.selected=newRib?stiffeners.length:i;stiffeners[st.selected]=next;
 st.face=face;st.bare=false;st.draw=false;p={...p,stiffeners};schedule()
