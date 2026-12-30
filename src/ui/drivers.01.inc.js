 try{seen=!!localStorage.getItem(Edition10.welcome)||!!localStorage.getItem(storage)||Edition10.id==='Full'&&!!localStorage.getItem('iris.boxlab.v19')}catch{}
 go('box','size',false);
 if(!bridge19.enabled&&!seen&&!p.ortho27){
  setTimeout(()=>{if(!document.querySelector('dialog[open]')){openWelcome20();try{localStorage.setItem(Edition10.welcome,'1')}catch{}}},80)
 }
}
// An incomplete draft never changes the open project. Only a checked proposal reaches replace().
let welcomeDraft20=null;
// Driver viewer uses the cabinet's solids, axial profiles and orthographic basis.
// It owns its camera. Project coordinates and the cabinet model remain unchanged.
function syncDriver21(){
 if(syncDriver21.queue){syncDriver21.queue();return}
 const host=$('stage')?.closest('.scene');
 if(!host||!document.body.classList.contains('app20'))return;
 const root=document.createElement('section');
 root.id='driverScene21';root.setAttribute('aria-label','Отдельная модель динамика');
 root.innerHTML='<div class="d21Head"><h3 id="d21Name" tabindex="0" role="button"></h3><button type="button" class="outline" id="d21Frame">Форма динамика</button><button type="button" class="outline" id="d21Dims">Детальная настройка</button><button type="button" id="d21Reset" title="Вернуть исходный ракурс" aria-label="Вернуть исходный ракурс"><svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path d="M5 8a8 8 0 1 1-1 7M5 3v6h6"/></svg></button></div>'+
 '<div class="d21Field"><canvas id="d21Canvas" tabindex="0" aria-label="Поверните динамик мышью или стрелками. Home возвращает исходный ракурс."></canvas></div>'+
 '<div id="d21Measures" role="group" aria-label="Выберите размер, чтобы выделить его на модели"></div><p id="d21Note"></p>';
 host.insertBefore(root,$('stage'));
 const back=document.createElement('button');back.id='d21Back';back.textContent='Вернуться к динамику';back.type='button';
 host.insertBefore(back,$('stage'));
 const canvas=$('d21Canvas'),g=canvas.getContext('2d'),paint=RISCone9.create(document),body=document.body;
 let az=.98,el=.23,pending=0,drag=null,mode='a',gap=false,previous='',lastData='',lastPaint='';
 const keys=[['a','A','Ø фланца'],['b','B','Ø окружности крепёжных отверстий'],['c','C','Ø выреза'],['d','D','Размер магнита'],['e','E','Толщина магнита'],['f','F','Толщина фланца'],['g','G','Монтажная глубина']];
 const cap=x=>Math.min(1.33,Math.max(-1.33,x));
 const precision=x=>String(+x.toFixed(2)).replace('.',',');
 const queue=()=>{if(!pending)pending=requestAnimationFrame(draw)};
 const update=()=>{lastPaint='';queue()};
 function reset(){az=.98;el=.23;mode='a';update()}
 function renderSize(row){
  const [k,l,t]=row;const b=document.createElement('button');b.type='button';b.dataset.dim=k;b.title=t;
  b.setAttribute('aria-pressed','false');
  b.innerHTML='<span>'+l+'</span><b></b>';
  b.onclick=()=>{mode=k;if(k==='b'){az=.08;el=.03}else if(k==='f'){az=1.48;el=.03}else if(k==='g'||k==='e'){az=1.28;el=.1}else if(k==='d'){az=2.19;el=.21}else {az=.76;el=.13}update()};
  $('d21Measures').append(b)
 }
 keys.forEach(renderSize);
 function showGap(yes){gap=yes;body.classList.toggle('d21Gap',yes);update()}
 back.onclick=()=>{showGap(false);if(driverTab9==='cool')view.cool=false;display()};
 document.addEventListener('click',e=>{
  if(e.target.closest('#gapView')){showGap(true);return}
  if(gap&&e.target.closest('#driverNav9,#local20,#dock20,#bar20'))showGap(false)
 },true);
 $('d21Name').onclick=()=>rename('name');
 $('d21Name').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();rename('name')}};
 $('d21Frame').onclick=FrameEditor29.open;
 $('d21Reset').onclick=reset;$('d21Dims').onclick=()=>openDimensions();
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,az,el};canvas.classList.add('d21Drag')
 });
 canvas.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;az=drag.az-(e.clientX-drag.x)*.011;el=cap(drag.el+(e.clientY-drag.y)*.009);queue()
 });
 const stop=e=>{if(drag?.id===e.pointerId){drag=null;canvas.classList.remove('d21Drag')}};
 for(const k of ['pointerup','lostpointercapture','pointercancel'])canvas.addEventListener(k,stop);
 canvas.addEventListener('keydown',e=>{
  if(!['Home','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
  e.stopPropagation();e.preventDefault();
  if(e.key==='Home')reset();else if(e.key==='ArrowLeft')az-=.15;else if(e.key==='ArrowRight')az+=.15;else el=cap(el+(e.key==='ArrowUp'?.12:-.12));
  queue()
 });
 const obs=new MutationObserver(queue);
 obs.observe(body,{attributes:true,attributeFilter:['data-area','data-view','data-tool']});
 obs.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 new ResizeObserver(queue).observe(canvas);
 function draw(){
  pending=0;
  if(body.dataset.area!=='speaker'||body.dataset.view!=='model'){
   previous='';if(gap)showGap(false);return
  }
  if(gap&&driverTab9!=='cool'){showGap(false);return}
  if(gap)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const dim=p.dims,angle=[az,el].join('|'),dark=isDark12(),res=Math.min(2,window.devicePixelRatio||1);
  const props=JSON.stringify([p.name,p.contour29,p.diam,p.driverDepth,p.cut,p.flange,p.ventDia,p.coneMaterial,p.magMaterial,p.basket29,p.surround,dim,p.profile15,p.profileSketchR10,p.coil14,p.isobaric,p.xmax,p.est,p.source]);
  const tick=[props,angle,mode,w,h,res,dark].join('|');
  if(tick===lastPaint&&previous==='driver')return;
  previous='driver';lastPaint=tick;
  const q={...p,x:0,y:0,isobaric:'single',mount:'front',depth:p.driverDepth};
  const a=RISSceneSolids.mounting(q),D=a.dims;
  q.dims=D;
  const diameter=k=>['a','b','c'].includes(k)||k==='d'&&!D.square;
  const approximate=k=>(!dim&&['b','d','e'].includes(k))||k==='c'&&!p.cut||p.est?.includes('Оценка мастера')&&['a','g'].includes(k);
  if(props!==lastData){
   $('d21Name').textContent=q.name||'Мой динамик';
   $('d21Name').title='Переименовать · '+$('d21Name').textContent;
   const source=p.dims?'Размеры A–G из проекта.':'Оценка · для точной модели заполните A–G.';
   const cone=Profile15.geometry(p);
   const detail=p.profileSketchR10?'Измерения профиля сохранены как эскиз. Для правки откройте мастер и выберите «Из проекта».':cone&&!p.profile15?.example?'Профиль D1–D3, H1–H3 из проекта.':'Профиль мембраны показан схематично.';
   $('d21Note').textContent=(isPair(p)?'Показана одна головка пары. ':'')+source+' '+detail+' Декоративные детали условны. Потяните модель, чтобы повернуть.';
   for(const b of $('d21Measures').children){
    const k=b.dataset.dim,n=D[k],label=k==='d'?(D.square?'Сторона квадратного магнита':'Ø магнита'):keys.find(v=>v[0]===k)[2];
    const estimated=approximate(k);
    const v=(estimated?'≈ ':'')+(diameter(k)?'Ø ':k==='d'?'□ ':'')+precision(n)+' мм';
    b.querySelector('b').textContent=v;b.title=label+' · '+v;b.setAttribute('aria-label',k.toUpperCase()+' · '+b.title)
   }
   $('d21Dims').hidden=!!p.contour29;
   if(p.contour29){
    const c=p.contour29,T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
    const unit=T(' мм',' mm'),len=s=>precision(s.w)+' × '+precision(s.h);
    $('d21Note').textContent=(isPair(p)?T('Показана одна головка пары. ','Showing one driver. '):'')+
      FrameEditor29.label(c.frame)+' · '+precision(c.angle)+'° · '+T('Размеры X × Y до поворота. Профиль и спицы условны.','X × Y before rotation. Section and spokes are schematic.');
    const info={a:[T('Фланец','Frame'),len(c.frame)],b:[T('Крепёж','Bolts'),c.bolts.count+' × Ø'+precision(c.bolts.dia)],
     c:[T('Вырез','Bore'),len(c.cut)],d:[T('Диффузор','Cone'),len(c.cone)],e:[T('Магнит','Motor'),(c.motor?'':'≈ ')+'Ø'+precision(D.d)+' × '+precision(D.e)],f:[T('Фланец F','Flange F'),precision(D.f)],g:[T('Глубина G','Depth G'),precision(D.g)]};
    for(const b of $('d21Measures').children){
     const [name,value]=info[b.dataset.dim];
     b.querySelector('span').textContent=name;b.querySelector('b').textContent=value;
     b.title=name+' · '+value+unit;b.setAttribute('aria-label',b.title)
    }
   }else for(const b of $('d21Measures').children)b.querySelector('span').textContent=b.dataset.dim.toUpperCase();
   lastData=props
  }
  for(const b of $('d21Measures').children)b.setAttribute('aria-pressed',String(b.dataset.dim===mode));
  canvas.width=Math.round(w*res);canvas.height=Math.round(h*res);g.setTransform(res,0,0,res,0,0);
  const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el),m=D.d/2,r=q.diam/2;
  const front=-a.F,G=a.G,C=D.c/2,U=G-D.e,mag=D.square?Math.SQRT2*m:m;
  const radY=Math.hypot(ce,se*sa),rings=[[front,r],[0,r],[D.rim||0,C],[U,mag],[G,mag]];
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const [z,b] of rings){
   const x=sa*z,y=-se*ca*z;
   left=Math.min(left,x-Math.abs(ca)*b);right=Math.max(right,x+Math.abs(ca)*b);
   top=Math.min(top,y-radY*b);bottom=Math.max(bottom,y+radY*b);
  }
  if(q.contour29){
   const c=q.contour29;
   for(const [s,z] of [[c.frame,front],[c.frame,0],[c.cut,D.rim]]){
    const [l,t,r,b]=FrameRender29.limits(c,s,z,ca,sa,ce,se);
    left=Math.min(left,l);right=Math.max(right,r);top=Math.min(top,t);bottom=Math.max(bottom,b)
   }
  }
  const pad=w<520?42:66,scale=Math.max(.001,Math.min((w-2*pad)/Math.max(1,right-left),(h-68)/Math.max(1,bottom-top)));
  const X=w/2-(right+left)*scale/2,Y=h/2-(bottom+top)*scale/2-9;
  const P=(x,y,z)=>[X+scale*(ca*x+sa*z),Y+scale*(ce*y+se*(sa*x-ca*z))];
  const A=[scale*ca,scale*se*sa],B=[0,scale*ce],base=P(0,0,0);
  const R=Math.max(2,(right-left)*scale*.60),shadow=g.createRadialGradient(0,0,0,0,0,1);
  shadow.addColorStop(0,dark?'#020a1166':'#182f4233');shadow.addColorStop(1,'#0c182900');
  g.save();g.translate(w/2,Y+bottom*scale+7);g.scale(R,16);g.fillStyle=shadow;g.fillRect(-1,-1,2,2);g.restore();
  const driver=RISSceneSolids.assembly(q,a,g,P,A,B,ca,sa,ce,se,0,false,false);
  // Back-facing hardware has to cover the flange, never the reverse.
  if(q.contour29&&ca<0)driver.outside();
  driver.inside();
  if(q.contour29){
   if(ca>=0)driver.outside();
   const c=q.contour29,z=mode==='c'?0:front;
   g.save();
   if(['a','b','c','d'].includes(mode)){
    g.transform(...A,...B,...P(0,0,z));g.rotate(c.angle*Math.PI/180);
    g.lineWidth=1.5/scale;g.strokeStyle=dark?'#80f9e5':'#00716a';g.setLineDash([4/scale,4/scale]);
    if(mode==='b'){
     g.setLineDash([]);g.strokeStyle='#f9903a';
     for(const [x,y] of Frame29.bolts(c)){g.beginPath();g.arc(x,y,c.bolts.dia/2+2/scale,0,2*Math.PI);g.stroke()}
    }else g.stroke(new Path2D(Frame29.path(mode==='a'?c.frame:mode==='d'?c.cone:c.cut)))
   }else{
    const [u,v]=mode==='e'?[U,G]:mode==='f'?[front,0]:[0,G],s=P(0,0,u),e=P(0,0,v);
    const y=h-20;
    g.strokeStyle=dark?'#80f9e5':'#00716a';g.lineWidth=1.2;
    g.beginPath();g.moveTo(s[0],y);g.lineTo(e[0],y);for(const x of [s[0],e[0]]){g.moveTo(x,y-6);g.lineTo(x,y+6)}g.stroke()
   }
   g.restore();return
  }
  if(ca*ce>.0005){g.save();g.transform(...A,...B,...P(0,0,front));paint(g,{...q,mount:'flush'},r,scale,res,ca,sa,ce,se,false);g.restore()}
  const accent=dark?'#8aeee3':'#006e71',neutral=dark?'#bbd2e8':'#3e5b72',bg=dark?'#172b39':'#fbfdff';
  function line(a,b,color,weight=1){
   g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=color;g.lineWidth=weight;g.stroke()
  }
  function tag(x,y,label,hot){
   g.font='600 '+(w<470?11:12)+'px Segoe UI, sans-serif';g.textAlign='center';g.textBaseline='middle';
   const wide=g.measureText(label).width+14;
   x=Math.min(w-wide/2-4,Math.max(wide/2+4,x));y=Math.min(h-13,Math.max(13,y));
   g.beginPath();g.roundRect(x-wide/2,y-10,wide,20,6);g.fillStyle=hot?'#086d70':bg;g.fill();g.strokeStyle=hot?'#086d70':neutral+'55';g.stroke();
   g.fillStyle=hot?'#fff':neutral;g.fillText(label,x,y)
  }
  function guide(start,end,a,b,label,hot,raise=0){
   const color=hot?accent:neutral,dist=Math.hypot(b[0]-a[0],b[1]-a[1]);if(dist<20)return;
   g.save();g.setLineDash([3,3]);line(start,a,color+'99');line(end,b,color+'99');g.restore();
   line(a,b,color,1.15);
   const u=(b[0]-a[0])/dist,v=(b[1]-a[1])/dist;
   for(const [x,y] of [a,b])line([x+3*(u-v),y+3*(v+u)],[x-3*(u-v),y-3*(v+u)],color,1.3);
   tag((a[0]+b[0])/2,(a[1]+b[1])/2+raise,label,hot)
  }
  const radial=['b','c','d'].includes(mode)?mode:'a',z=radial==='d'?G:radial==='c'?0:front;
  const ra=D[radial]/2,side=(sa<0?-1:1)*(radial==='d'?1:-1);
  const midX=X+scale*(side>0?right:left)+side*(w<520?19:35);
  const start=P(0,-ra,z),end=P(0,ra,z);
  const hint=k=>(approximate(k)?'≈ ':'')+precision(D[k]);
  if(mode==='b'){
   // Project the same mounting circle as the model, including user-entered hole count.
   g.save();g.strokeStyle=accent;g.lineWidth=1.5;g.setLineDash([6,4]);g.beginPath();
   for(let i=0;i<=120;i++){
    const angle=i*Math.PI/60,pt=P(ra*Math.cos(angle),ra*Math.sin(angle),front);
    if(i)g.lineTo(...pt);else g.moveTo(...pt)
   }
   g.stroke();g.setLineDash([]);g.fillStyle=accent;
   const holes=D.holes??8;
   for(let i=0;i<holes;i++){
    const angle=2*Math.PI*(i+.5)/holes;
    g.beginPath();g.arc(...P(ra*Math.cos(angle),ra*Math.sin(angle),front),2.6,0,Math.PI*2);g.fill()
   }
   g.restore();
  }
  guide(start,end,[midX,start[1]],[midX,end[1]],radial.toUpperCase()+' '+hint(radial),mode===radial);
  const k=['e','f'].includes(mode)?mode:'g',z0=k==='f'?front:k==='e'?U:0,z1=k==='f'?0:G;
  const s=P(0,0,z0),e=P(0,0,z1),aX=e[0]-s[0],aY=e[1]-s[1];
  const st=P(0,k==='e'?m:r,z0),ed=P(0,k==='f'?r:m,z1);
  const label=k.toUpperCase()+' '+hint(k);
  if(k===mode&&(Math.abs(aX)<40||Math.abs(aX)<=Math.abs(aY))){
   // Preserve the actual projected width, even for a flange thinner than a label.
   const y=h-21,center=(s[0]+e[0])/2,dir=center>w/2?-1:1;
   g.save();g.setLineDash([3,3]);line(st,[s[0],y],accent);line(ed,[e[0],y],accent);g.restore();
   for(const x of [s[0],e[0]])line([x,y-6],[x,y+6],accent,1.5);
   line([Math.min(s[0],e[0])-12,y],[Math.max(s[0],e[0])+12,y],accent,1.2);
   tag(center+dir*(Math.abs(aX)/2+46),y,label,true)
  }else if(Math.abs(aX)>31&&Math.abs(aX)>Math.abs(aY)){
   const shift=Y+bottom*scale+14-Math.min(s[1],e[1]);
   const yA=s[1]+shift,yB=e[1]+shift;
   if(Math.max(yA,yB)<h-2)guide(st,ed,[s[0],yA],[e[0],yB],label,mode===k);
   else if(mode===k)tag(w/2,h-15,label+' мм',true)
  }
 }
 syncDriver21.queue=queue;queue()
}

// Same terminology in the wizard, the sidebar and the full REW data table.
(function driverHints21(){
 const tips={
  ebp:'EBP = Fs / Qes. Один из ориентиров для выбора между закрытым ящиком и фазоинвертором. Для решения сравните расчётные АЧХ.',
  zLow9:'Нижняя граница полосы подгонки по измеренному импедансу.',zHigh9:'Верхняя граница полосы подгонки. Включите резонансный пик и проверьте качество исходной кривой.',
  name:'Укажите название и вариант подключения катушек. Это поможет различать похожие головки.',
  fs:'Fs — частота основного резонанса динамика в свободном воздухе. В корпусе резонанс меняется.',
  vas:'Vas — объём воздуха с такой же упругостью, как у подвеса динамика. Размер ящика подбирают отдельно.',
  qes:'Qes — электрическая добротность. Чем она ниже, тем сильнее мотор сдерживает колебания около резонанса.',
  qms:'Qms — механическая добротность. Чем она ниже, тем больше энергии теряется в подвижной системе.',
  qts:'Qts — полная добротность головки. Учитывает механические и электрические потери. 1/Qts = 1/Qes + 1/Qms.',
  re:'Re — сопротивление катушки постоянному току при температуре замера. Измерьте с учётом сопротивления щупов.',
  le:'Le — индуктивность катушки. С ростом частоты она увеличивает сопротивление переменному току. Для данных REW укажите Le на f3.',
  sd:'Sd — эффективная площадь излучения. При одинаковом ходе большая площадь перемещает больше воздуха.',
  dd:'Dd — эффективный диаметр излучения. С ним связана площадь Sd = π Dd² / 4. Для Dd в сантиметрах площадь получится в см².',
  zmin:'Zmin — минимальный модуль полного сопротивления после резонансного пика. Прочитайте его на кривой импеданса.',
  fmin:'fmin — частота минимума импеданса Zmin после резонанса.',
  f3z:'f3 для импеданса — частота после минимума, где модуль импеданса вырос до √2 × Zmin. Частота среза АЧХ определяется отдельно.',
  fts:'Fts = Fs / Qts. Для показателя EBP в знаменатель подставляют Qes.',
  lp:'Lp — расчётное звуковое давление в полупространстве на расстоянии 1 м при мощности 1 Вт.',
  mms:'Mms — масса подвижной системы вместе с присоединённым воздухом. Полная масса динамика указывается отдельно.',
  cms:'Cms — податливость подвеса. Показывает, на сколько миллиметров подвижная система смещается под действием силы 1 Н.',
  rms:'Rms — механическое сопротивление движению. Потери энергии в подвесе уменьшают механическую добротность.',
  bl:'Bℓ — силовой фактор мотора. При малом ходе произведение Bℓ на ток катушки даёт силу в ньютонах.',
  eff:'Eta — опорный КПД. Какая доля подводимой электрической мощности превращается в акустическую.',
  xmax:'Xmax — предельный линейный ход от положения покоя в одну сторону. Если он неизвестен, оцените его по размерам катушки и зазора.',
  pe:'Pe — допустимая мощность одной головки по паспорту. Сверьте метод испытания и длительность. При нуле проверка этого предела отключена.',
  diam:'A — наружный диаметр фланца. Измерьте через центр от внешней кромки до противоположной.',
  cut:'C — диаметр монтажного выреза в фасаде. Уточните по чертежу изготовителя и проверьте посадку корзины.',
  driverDepth:'G — расстояние от опорной поверхности фланца до самой задней точки динамика. Учитывайте зазор для вентиляции отдельно.',
  flange:'F — толщина фланца между его лицевой и опорной поверхностями. Нужна для установки в потай.',
  disp:'Вытеснение — объём, который занимает головка за вычетом монтажных поправок. Измеренное значение помогает точнее определить объём воздуха в камере.',
  isoGap:'Толщина герметичной проставки между двумя динамиками. Оставьте запас для движения подвесов.',
  ventDia:'Диаметр осевого отверстия в керне. Он нужен для проверки свободного прохода воздуха за магнитом.',
  ventMin:'Минимальное расстояние от вентиляционного отверстия до препятствия. Используйте данные изготовителя. Ноль означает, что зазор неизвестен.',
  measureTemp:'Температура катушки при исходном измерении Re и параметров Тиля — Смолла. Например, после остывания в комнате это может быть 20 °C.',
  coilTemp:'Температура работающей катушки. При нагреве проводника увеличивается сопротивление и может снижаться отдача.',
  hotRe:'Сопротивление постоянному току при нагреве, без кабелей. Используйте измеренное значение.',
  gapA:'Первое проверенное расстояние от керна до препятствия.',gapB:'Второе расстояние при том же напряжении и времени работы.',
  reA:'Измеренное сопротивление при первом зазоре.',reB:'Измеренное сопротивление при втором зазоре.',
  cone9:'Материал диффузора меняет его отображение. Для влияния на звук нужны параметры или замеры готовой головки.',
  surround9:'Профиль подвеса определяет форму волны в 3D. Упругость подвеса уже входит в параметры Тиля — Смолла.',
  magMaterial:'Материал магнита. Исходные параметры головки уже учитывают магнитную систему. Дополнительная поправка требует данных о нагреве или Bℓ.',
  blMode:'Выберите источник поправки силы мотора. Предпочтительны замеры Bℓ при известных температурах.',
  magTemp:'Рабочая температура магнита может отличаться от температуры катушки.',
  magLimit:'Допустимая температура магнита по паспорту. Ноль отключает проверку предела.',
  blCoefficient:'Как меняется Bℓ на один градус нагрева в процентах. Для снижения укажите отрицательное число.',
  blBefore:'Силовой фактор одной головки во время замера T/S.',blAfter:'Силовой фактор той же головки при рабочей температуре.',
  mount:'Положение фланца относительно фасада влияет на монтажную глубину и вытеснение.',isobaric:'В изобарической паре головки работают через небольшую общую камеру. Проверьте соединение катушек и полярность.',
  t:'Толщина материала стенки. Влияет на внутренний объём и глубину установки.',
  iwGap22:'Свободный зазор между головками. При расположении моторов внутри проставки к зазору добавляется одна или две монтажных глубины.',rated21:'Паспортное номинальное сопротивление одной головки с учётом подключения катушек. Для пары IRIS рассчитает общий номинал.',watts:'Суммарная мощность на номинальной нагрузке до фильтров. Это эквивалент напряжения усилителя.',
  d1:'D1 — внутренний диаметр передней прокладки. Измерьте просвет по центру.',d2:'D2 — диаметр диффузора у внутренней границы подвеса.',
  d3:'D3 — диаметр по линии приклейки пылезащитного колпачка.',outer:'Наружный диаметр подвижной части подвеса. Разность диаметров с D2, делённая на два, даёт ширину подвеса.',
  h1:'H1 — расстояние от лицевой плоскости прокладки до кромки конуса у подвеса.',h2:'H2 — глубина края колпачка от той же плоскости прокладки.',
  h3:'H3 — глубина центра колпачка от плоскости прокладки. При H3 меньше H2 колпачок выступает вперёд.',
  curve:'Выгиб образующей конуса относительно прямой в середине пролёта. Ноль задаёт прямой профиль.',
  deff:'Эквивалентный диаметр излучающей поверхности. Его площадь сравнивается с паспортным Sd.',rest:'Часть передней камеры без уже посчитанной полости диффузора.',
  volts:'Действующее напряжение сигнала до фильтров. Сравнивайте головки при одинаковых условиях.',hz:'Частота проверочного синусоидального сигнала.',
  fb:'Желаемая частота настройки фазоинвертора. Оставьте поле пустым для автоматического подбора.',vb:'Желаемый чистый объём короба после вычета деталей и канала.',
