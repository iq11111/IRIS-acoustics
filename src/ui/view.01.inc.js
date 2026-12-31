const activeScene=()=>p.fold?foldedScene:scene;
const foldTitle=q=>q.fold==='bh'?'Складной рупор':'ЧВ';
const shapeKeys=['shape29','driverWall29','w','h','d','t','x','y','walls','free','boards','exitSide','exitZ','exitW','goal','ratio','flare','loss','brace','stiffeners'];
function switchType(fold,vent=false,horn=false,pi=false,mode='single',wire=null){
 const k=fold||(horn?'horn':pi?'pr':mode==='single'?(vent?'vented':'sealed'):vent?'isoVented':'isoSealed');
 return SwitchR2.choose(k,()=>firstTypeR2(fold,vent,horn,pi,mode,wire))
}
function firstTypeR2(fold,vent,horn,pi,mode,wire){
 const before=p,introducing=mode==='pair',leaving=mode==='single'&&isPair(before);
 const t=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 if(mode==='keep'&&vent!==before.vent&&DW29.sidePair(before))return notify(t('Для смены корпуса сначала верните пару на фасад.','Return the pair to the front before changing enclosures.'));
 if(hasTwin21(before)&&(fold||horn||introducing||pi))return notify(t('Для этой схемы сначала выберите одну головку. Проект группы сохранён.','Select a single driver for this alignment first. The group is unchanged.'));
 if(mode==='keep'&&Isobaric29.wedge(before)&&vent)return notify(t('Пара на клине доступна только в ЗЯ.','Wedge pair requires a sealed box.'));
 if(introducing&&shape29.active(before)&&before.mount!=='front')return notify(t('Сначала выберите наружный монтаж.','Select outside mounting first.'));
 if(!introducing&&!leaving&&!!before.activePR25===pi&&!before.bp22&&fold===before.fold&&vent===before.vent&&horn===before.horn)return;
 if(fold&&before.stiffeners.length&&!confirm(t('Создать канал без рёбер исходного корпуса? Рёбра сохранятся в его варианте.','Create the new line without the original braces? Its previous alignment will retain them.')))return;
 if(shape29.active(before)&&(fold||horn||pi)&&!confirm(t('Создать прямоугольный вариант? Текущая форма сохранится в своём оформлении.','Create a rectangular variant? The current shape will be stored with its alignment.')))return;
 const source=leaving?Isobaric29.single(before):before;
 // Work on detached data. Placement and port fitting may change nested parts.
 let q={...structuredClone(source),flare:source.flare==='rogozhin-v1'?'flat':source.flare,activePR25:pi,fold,vent,horn,free:false,bp22:null};
 if(!fold&&before.exitSide==='front'){
  q.exitSide=base.exitSide;q.exitZ=base.exitZ;q.exitW=base.exitW;delete q.exitX
 }
 if(fold||horn||pi)q.shape29=null;
 if(before.bp22&&!fold){q.x=q.w*.45;q.y=q.h/2;q.py=q.h*.71;q.px=Dock26.width(q)*.82;q.pl=Math.min(Dock26.length(q)-q.t-10,q.pl);if(Dock26.active(q))fitPort(q,true)}
 else if(fold){
  q.stiffeners=[];q=freeFrom(Maze.preset({...q,driverWall29:'front',goal:38,ratio:1.5,flare:'flat'},3))
 }
 const moved=SwitchR2.prepareMount(before,q,introducing);
 if(introducing)q=Isobaric29.convert(q,wire||(isPair(q)?q.isobaric:'parallel'),q.isoLayout22||'face',q.isoGap??40);
 if(shape29.active(q)){
  q.shape29={...q.shape29,vent:!!vent};
  if(shape29.fit(q)&&shape29.active(before))return openSolid18({alignment:!!vent})
 }
 if(pi&&!q.pr25)q.pr25=PR25.preset(q);
 if(isElbow(q)&&!fitElbow(q,true))return notify(t('Увеличьте высоту или глубину для Г-порта.','Increase the height or depth for the L-port.'));
 if(DW29.key(before)!=='front'||introducing||pi||(vent&&!before.vent&&!shape29.active(q))){
  const issue=SwitchR2.mountingIssue(q);
  if(issue)return notify(t('Проверьте посадку перед сменой оформления. ','Check the mounting position before switching. ')+issue)
 }
 // Verify round-trip compatibility before changing the live project or view.
 q=validate(q);
 const camera=activeScene().getCamera();
 replace(q,false,()=>{
  if(before.fold)lastMaze[before.fold]=before;else if(!before.bp22)plainShape=before;
  if(pi){prIndex25=0;view.resize=false;view.cool=false;boxTab10='size';curve='db'}
  Object.assign(view,{selected:0,lid:false,exploded:false,wire:false});
  xray=introducing||mode==='keep'&&xray;scene.xray(xray);sheet='model';page='report'
 });
 if(p!==q)return;
 showPage('report');
 if(pi)prPost25();
 if(camera&&!p.bp22)activeScene().setCamera({...camera,cut:xray});
 if(moved){
  const en=document.documentElement.lang==='en';
  const mm=value=>en?value.toFixed(2)+' mm':fmt(value,2)+' мм';
  notify(t('Динамик перенесён на фасад.','Driver moved to the front panel.')+' X = '+mm(q.x)+', Y = '+mm(q.y)+'.')
 }
}
function adjust(q){
 if(q.flare==='rogozhin-v1')return RogUI.guard(q);
 if(!q.fold)return fitPort(q);if(q.free)return freeAdjust(q);
 const a=(q.d-2*q.t)/(p.d-2*p.t),b=(q.w-2*q.t)/(p.w-2*p.t);
 q.walls=p.walls.map(w=>({z:round(q.t+(w.z-p.t)*a),gap:round(w.gap*b)}));
 try{Maze.structure(q);return q}catch{return null}
}
function wallMove(i,z,gap){
 if(!p.fold||!p.walls[i])return;
 if(view.selected!==i){view.selected=i;if(tab==='box')wallFields()}
 const l=Maze.bounds(p,i);
 if(!Number.isFinite(z)||!Number.isFinite(gap)){schedule();return}
 const a={z:round(clamp(z,l.min,l.max)),gap:round(clamp(gap,10,l.gap))};
 if(a.gap!==p.walls[i].gap||a.z!==p.walls[i].z){
 if(!wallChanging)remember();wallChanging=true;
 const walls=p.walls.slice();walls[i]=a;p={...p,walls}
 }
 syncWalls();schedule()
}
$('fold3d').addEventListener('pointerdown',()=>{wallChanging=false;dragging=false},true);
function syncWalls(){
 if(!$('boardZ')||!p.fold)return;
 const i=view.selected,w=p.walls[i];if(!w)return;
 if(document.activeElement!==$('boardZ'))$('boardZ').value=round(w.z);
 if(document.activeElement!==$('boardGap'))$('boardGap').value=round(w.gap);
 $('boardSize').textContent='Деталь '+(i+1)+' · '+fmt(p.w-2*p.t-w.gap,1)+' × '+fmt(p.h-2*p.t,1)+' мм';
 all('#wallList button').forEach((el,j)=>el.classList.toggle('active',j===i))
}
function wallFields(){
 if(!$('wallEditor')||!p.fold)return;
 view.selected=clamp(view.selected,0,p.walls.length-1);
 $('wallEditor').innerHTML='<div class="row"><h3>Перегородки</h3><div class="push"></div><button id="minusWall" title="Убрать выбранную панель" class="outline" '+(p.walls.length<=1?'disabled':'')+'>−</button><button id="addWall" title="Добавить панель" class="outline" '+(p.walls.length>=7?'disabled':'')+'>+ Добавить</button></div><nav id="wallList" class="seg">'+p.walls.map((_,i)=>'<button data-idx="'+i+'">'+(i+1)+'</button>').join('')+'</nav><div class="grid"><label class="field">Ось от фасада<div class="entry"><input type="number" step="any" id="boardZ">мм</div></label><label class="field">Зазор у торца<div class="entry"><input type="number" step="any" id="boardGap">мм</div></label></div><p id="boardSize"></p>';
 syncWalls();
 all('#wallList button').forEach((el,i)=>el.onclick=()=>{view.selected=i;syncWalls();schedule()});
 for(let id of ['boardZ','boardGap']){
 const el=$(id);
 el.onfocus=()=>{wallChanging=false;el.select()};
 el.oninput=()=>{
 const v=el.valueAsNumber,i=view.selected,b=Maze.bounds(p,i),w=p.walls[i];
 if(!Number.isFinite(v))return;
 if(id==='boardZ'&&v>=b.min&&v<=b.max)wallMove(i,v,w.gap);
 if(id==='boardGap'&&v>=10&&v<=b.gap)wallMove(i,w.z,v)
 };
 el.onblur=()=>{let before=el.valueAsNumber;syncWalls();if(before!==el.valueAsNumber)notify('Значение вне границ. Оставлена последняя допустимая позиция.')}
 }
 $('minusWall').onclick=()=>{
 const walls=p.walls.filter((_,i)=>i!==view.selected).map(a=>({...a}));
 for(let i=1;i<walls.length;i++)walls[i].gap=Math.min(walls[i].gap,p.w-2*p.t-walls[i-1].gap-5);
 view.selected=Math.max(view.selected-1,0);replace({...p,walls})
 };
 $('addWall').onclick=()=>{
 const g=Maze.structure(p);
 let i=g.lanes.length-1;
 if(g.lanes[i].width<p.t+40)i=g.lanes.reduce((j,v,k)=>v.width>g.lanes[j].width?k:j,0);
 const lane=g.lanes[i],W=p.w-2*p.t;
 if(lane.width<p.t+20)return notify('Увеличьте глубину для новой перегородки.');
 const gap=Math.min((lane.width-p.t)/2,W/3,W-5-(p.walls[i-1]?.gap||0),W-5-(p.walls[i]?.gap||0));
 if(gap<10)return notify('Уменьшите соседний зазор.');
 const walls=p.walls.slice();walls.splice(i,0,{z:round(lane.mid),gap:round(gap)});view.selected=i;replace({...p,walls})
 }
}


function qwSet26(q,n){
 if(q.fold!=='qw'||!Number.isInteger(n)||n<1||n>6)throw Error('Выберите от одного до шести ходов ЧВ.');
 const {w,t,h}=q,W=w-2*t,H=h-2*t,old=qwLayout26(q);
 if(W<40||H<20)throw Error('Увеличьте высоту и ширину корпуса.');
 const target=Maze.target(q),step=round(old?.step||Math.max(20,target.outlet*100/H));
 const safe=(q.depth||0)-t+Math.max(15,q.ventMin||0,(q.ventDia||0)/4);
 const first=round(Math.max(safe,old?.first||target.inlet*100/H,20));
 const o={...q,free:true,boards:[],walls:[],exitSide:'right',exitW:n===1?first:step};
 if(n===1){o.d=round(first+2*t);o.exitZ=o.d/2}
 else if(n===2){
  // L shaped line in a rectangular enclosure. A full-height sealed corner
  // is intentional; both panels finish flush, with no overlapping wood.
  const R=q.x<=w/2,margin=(q.diam||0)/2+4,span=round((R?q.x-t:w-t-q.x)+margin);
  if(W-span-t<12||span<20)throw Error('Для Г-образного хода сдвиньте динамик к краю или увеличьте ширину короба.');
  const x=R?t+span+t/2:w-t-span-t/2,z=first+2*t;
  o.boards=[{x1:x,z1:t,x2:x,z2:z},{x1:x+(R?1:-1)*t/2,z1:z-t/2,x2:R?w-t:t,z2:z-t/2}];
  o.exitSide=R?'right':'left';o.exitZ=z+step/2;o.d=round(z+step+t)
 }else{
  let z=t;
  for(let i=0;i<n-1;i++){
   const depth=i===0?first:old?.lanes?.[i]??step,next=old?.lanes?.[i+1]??step;
   const gap=round(old?.gaps?.[i]??(depth+next)/2);
   if(gap<10||gap>W-10||i&&gap+o.walls[i-1].gap>W-5)throw Error('Увеличьте ширину короба, чтобы соседние перегородки перекрывались.');
   z+=depth;
   const mid=round(z+t/2);
   o.walls.push({z:mid,gap});
   o.boards.push({x1:round(t+(i%2?gap:0)),z1:mid,x2:round(w-t-(i%2?0:gap)),z2:mid});
   z+=t
  }
  o.exitW=old?.lanes?.[n-1]??step;
  o.d=round(z+o.exitW+t);o.exitZ=round(z+o.exitW/2);o.exitSide=n%2?'right':'left'
 }
 if(o.d>3000||o.d<60||o.exitW<20)throw Error('Проверьте глубину до 3000 мм и ширину выхода от 20 мм.');
 return o
}
// The two sides of the opening are physical outlet planes. Reflect the
// partitions first. A button must never override exitSide on an unchanged
// meander or silently move a driver to another location.
function qwOutletControls28(){
 return '<section id="qwOutlet28" class="group"><h3>Стенка устья ЧВ</h3>'+
   '<div class="qwPair28" role="group" aria-label="Стенка устья ЧВ">'+
   '<button type="button" data-qw-exit="front">Фасад</button><button type="button" data-qw-exit="left">Слева</button><button type="button" data-qw-exit="right">Справа</button></div>'+
   '<label class="tick"><input type="checkbox" id="qwWithHead28"> Отразить и динамик</label>'+
   '<button type="button" class="full" id="qwMirrorR3" hidden>Отразить план</button>'+
   '<p id="frontNoteR3" translate="no" hidden></p>'+
   '<p id="qwEngine3e" translate="no"></p><p id="qwState28"></p><div class="qwPair28" id="qwZones28" role="group" aria-label="Положение относительно устья" hidden>'+
   '<button type="button" data-qw-zone="before">До устья</button><button type="button" data-qw-zone="after">После устья</button></div>'+
   '<p role="alert" id="qwError28" class="warn" hidden></p>'+
   '<details><summary>Как сменить сторону</summary>'+
   '<p>При смене стороны отражаются перегородки и устье. По умолчанию динамик остаётся на месте. Флажок отражает и его центр. Слушатель остаётся на месте.</p>'+
   '<p>Выберите стенку динамика в «Корпусе». На боковинах Z отсчитывается от фасада, на фасаде X отсчитывается слева. Для фасадного выхода примерьте возврат к краю или в центр. Устье и динамик можно разместить на одной стенке.</p></details></section>'
}
// Only on mounting and after solve. Updating from syncFree() on blur
// moved the board picker between pointerdown and click.
function qwFeedback3e(){
 RogUI.sync();FrontUIR3.sync();
 const badge=$('qwEngine3e');
 if(!badge||p.fold!=='qw')return;
 const text=waveNote3e(result)||(document.documentElement.lang==='en'?
  'No QW result. Check the path and inputs.':'Нет расчёта ЧВ. Проверьте путь и параметры.');
 if(badge.textContent!==text)badge.textContent=text
}
function qwOutletSync28(){
 if(!$('qwOutlet28'))return;
 const side=p.free?p.exitSide:p.walls.length%2?'left':'right';
 const available=p.free&&DW29.eligible(p);
 for(const btn of all('[data-qw-exit]')){
   btn.setAttribute('aria-pressed',String(btn.dataset.qwExit===side));btn.disabled=!available
 }
 $('qwWithHead28').disabled=!available;
 const front=side==='front',centre=front?p.exitX:p.exitZ;
 const same=side===DW29.key(p),before=p.x<=centre;
 const width=p.contour29?2*Frame29.ext(p.contour29.frame,p.contour29.angle)[0]:p.diam;
 const split=Math.min(centre,(front?p.w:p.d)-centre)-p.exitW/2-p.t-(front?p.t:0)>=width-.001;
 $('qwZones28').hidden=!(same&&available&&split);
 for(const btn of all('[data-qw-zone]'))btn.setAttribute('aria-pressed',String(before===(btn.dataset.qwZone==='before')));
 $('qwState28').textContent=!p.free?'Для смены стороны откройте свободный план.':
   !available?'Смена стороны доступна для одной головки без дополнительных рёбер.':
   same?(before?'Динамик на той же стенке до устья.':'Динамик на той же стенке после устья.'):
   front?'Зеркальный план меняет сторону перегородок и выхода.':'При смене стороны перегородки отразятся вместе с устьем.';
 FrontUIR3.sync();
 const error=$('qwError28');
 if(error.plan28!==p)error.hidden=true
}
function qwShowError28(text){
 const error=$('qwError28');
 if(error){
   error.plan28=p;error.textContent=FrontUIR3.problem({message:text});error.hidden=false
 }
}
function qwOutletApply28(build){
 try{
   if(!p.free||p.fold!=='qw'||!DW29.eligible(p))return;
   const q=build();
   if(!q)return;
   const why=DW29.problem(q);
   if(why)throw Error(why);
   const before=qwLayout26(p),after=qwLayout26(q);
   if(before&&(!after||before.n!==after.n||!!before.L!==!!after.L))
     throw Error("Эта сторона разрывает путь от динамика к устью. Отразите и динамик или измените перегородки.");
   const g=projectLine(q);
   if(g.error)throw Error(g.error);
   if(Math.abs(g.openWidth-q.exitW)>.1||!g.segments.length)
     throw Error('Устье частично перекрыто. Проверьте торцы перегородок.');
   const r=solveModel(working(q),g);
   if(!r?.rows?.length||!r.rows.every(a=>[a.db,a.phase,a.z,a.exc,a.air].every(Number.isFinite)))
     throw Error('Не удалось посчитать выбранную линию.');
   boxTab10='line';
   replace(q)
 }catch(e){
   qwShowError28(e.message)
 }
}
function qwOutletBind28(){
 $('qwMirrorR3').onclick=()=>qwOutletApply28(()=>FrontUIR3.reflect(p,$('qwWithHead28').checked));
 for(const b of all('[data-qw-exit]'))b.onclick=()=>{
   const side=b.dataset.qwExit;
   if(side==='front'||p.exitSide==='front')return FrontUIR3.open(side);
   qwOutletApply28(()=>{
   if(side===p.exitSide)return null;
   const q=normFree(reflectQwDuct28(p));
   if(q.exitSide!==side||Math.abs(q.exitW-p.exitW)>.02||Math.abs(q.exitZ-p.exitZ)>.02)
     throw Error('Нельзя отразить устье без изменения сечения. Проверьте примыкания.');
   if($('qwWithHead28').checked)FrontUIR3.reflectHead(q);
   return q
   })
 };
 for(const b of all('[data-qw-zone]'))b.onclick=()=>qwOutletApply28(()=>{
   const before=b.dataset.qwZone==='before';
   const front=p.exitSide==='front',u=front?p.exitX:p.exitZ;
   if(DW29.key(p)!==p.exitSide||before===(p.x<=u))return null;
   // In a centre return both sides of the mouth have a full-height divider.
   const half=p.exitW/2+(front?p.t:0);
   const start=before?p.t:u+half,end=before?u-half:(front?p.w:p.d)-p.t;
   const q=fitHead29(p.exitSide,(start+end)/2,p.y,true,true);
   if(!q||q.x<start||q.x>end)throw Error('В этом участке нет безопасного места для динамика.');
   return q
 })
}
function qwSync26(){
 if(!$('qwRuns26')||p.fold!=='qw')return;
 qwOutletSync28();
 const a=qwLayout26(p);
 all('#qwRuns26 button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.runs===a?.n&&(a.n!==2||!!a.L))));
 const label=!a?'Свой план':a.L?'Г-образный ход':a.n===1?'Прямой канал':a.n+' ход'+(a.n>=5?'ов':a.n===2?'а · возврат':'а');
 const en=document.documentElement.lang==='en';
 const name=!a?'Custom path':a.L?'L-shaped path':a.n===1?'Straight duct':a.n+' runs'+(a.n===2?' · return':'');
 $('qwInfo26').textContent=p.exitSide==='front'?(en?'Front return':'Фасадный возврат')+' · '+(p.boards.length===4?4:2):en?name+' · depth '+p.d.toFixed(1)+' mm':label+' · глубина '+fmt(p.d,1)+' мм';
 if($('qwBoards26'))$('qwBoards26').hidden=!p.boards.length
}
function qwPick26(n){
 if(p.exitSide==='front')return notify('Выберите боковое устье перед сменой шаблона.');
 const old=qwLayout26(p);
 if(old?.n===n&&(n!==2||old.L))return;
 if(DW29.side(p)&&n===2)return notify('Для нового Г-образного хода сначала верните динамик на фасад.');
 try{
  const q=validate(qwSet26(p,n));
  for(let k=0;k<q.stiffeners.length;k++)if(ribProblem(q,k))throw Error('Ребро '+(k+1)+' мешает новой раскладке. Проверьте раздел «Наполнение».');
  const g=projectLine(q);
  if(g.error)throw Error(g.error);
  const r=solveModel(working(q),g);
  if(!r?.rows?.length)throw Error('Не удалось посчитать выбранную линию.');
  const apply=()=>{
   view.selected=0;view.draw=false;view.resize=false;view.lid=false;view.exploded=false;
   sheet='model';boxTab10='line';replace(q);foldedScene.top();
   notify((document.documentElement.lang==='en'?'Depth '+q.d.toFixed(1)+' mm':'Глубина '+fmt(q.d,1)+' мм')+' · '+QwPanel21.summary(QwPanel21.values(q,g,r))+(document.documentElement.lang==='en'?' · Ctrl+Z to undo':' · Ctrl+Z — отмена'))
  };
  if(!old||!p.free&&p.boards.length){
   modal('Изменить раскладку ЧВ','<p>Ручные перегородки и выход заменятся новой раскладкой. Глубина составит '+fmt(q.d,1)+' мм. Ctrl+Z вернёт предыдущий план.</p><button class="full primary" id="qwConfirm26">Построить</button>');
   $('qwConfirm26').onclick=()=>{$('dialog').close();apply()}
  }else apply()
 }catch(e){notify(e.message)}
}
function qwBind26(){
 if(p.fold!=='qw'||!$('pane10_line'))return;
 QwMirror23.bind();
 if(Rogozhin3e.has(p)){RogUI.launch();return}
 $('pane10_line').insertAdjacentHTML('afterbegin','<section class="group" id="qwBox26"><h3>Число ходов ЧВ</h3>'+
 '<div id="qwRuns26" role="group" aria-label="Число ходов">'+[1,2,3,4,5,6].map(n=>'<button type="button" data-runs="'+n+'" title="'+(n===1?'Прямой канал':n===2?'Г-образный канал':'Змейка, перегородок '+(n-1))+'">'+n+'</button>').join('')+'</div>'+
 '<p id="qwInfo26" translate="no"></p><details><summary>Как меняется канал</summary><p>1 — прямой канал. 2 — Г-образный с закрытым углом за двумя панелями. С 3 — змейка. Ширина и высота корпуса сохраняются. Меняются глубина, путь, объём и АЧХ. Ориентир c/(4L) не всегда совпадает с пиком.</p>'+
 '<p>Устье занимает весь выход последнего хода. При смещении перегородки его ширина меняется автоматически.</p></details></section>'+qwOutletControls28());
 if(p.exitSide!=='front')RogUI.launch();
 else $('qwBox26').hidden=true;
 qwOutletBind28();qwFeedback3e();
 all('#qwRuns26 button').forEach(b=>b.onclick=()=>qwPick26(+b.dataset.runs));
 qwSync26()
}

function mazeFields(){
 if(Rogozhin3e.has(p))return RogUI.fields();
 return '<div class="row"><button id="freePlan" class="full primary">Свободный план</button>'+(p.boards.length?'<button id="myPlan" class="full outline">Мой план</button>':'')+'</div><div class="group" id="wallEditor"></div>'+group('Расчёт канала',grid('goal ratio')+
 (p.fold==='qw'?'<select id="flare" class="full"><option value="flat">Прямой · постоянное сечение</option><option value="wide">Расширение · 1 → 2</option><option value="narrow">Сужение · 2 → 1</option></select>':'<p>Задняя камера и ступенчатое раскрытие от ½ до 2 базовых сечений.</p>')+
 '<p id="estimate"></p><button class="outline full" id="design">Построить по цели</button><button class="full" id="peakFit">Подстроить пик по ширине</button>')+
 group('Внешние размеры',grid('w h d',true)+'<div style="height:10px"></div>'+grid('t brace'))+
 group('Положение динамика',panelHead29()+grid('x y'))+group('Среда и потери',grid('loss speed')+'<p>Затухание в дБ/м на 100 Гц. Масштабируется по квадратному корню из частоты.</p>')
}
function proposal(){
 try{
 const q=Maze.preset(p,p.walls.length),g=projectLine(q),r=simulateLine(working(q),g);
 modal('Новая раскладка','<p>Раскладка заменит ручные позиции и размеры. Число перегородок останется прежним. Изменения можно отменить.</p>'+table(['Параметр','Расчёт'],[['Короб, мм',[q.w,q.h,q.d].join(' × ')],['Длина по оси',fmt(g.length/1000,3)+' м'],['Четверть волны',fmt(r.quarter,2)+' Гц'],...(q.fold==='qw'?[['≈ ¾ λ',fmt(QwPanel21.values(q,g,r)?.three,2)+' Гц']]:[]),['Первый пик нагрузки',fmt(r.lineHz,2)+' Гц'],['Чистый объём',fmt(r.net)+' л']])+'<p>Целевая частота задаёт исходную длину. Сечение, повороты и нагрузка устья сдвигают резонанс. Размеры ограничены местом для динамика и поворотов.</p><button id="buildMaze" class="primary full">Применить раскладку</button>');
 $('buildMaze').onclick=()=>{replace(q);$('dialog').close();foldedScene.reset()}
 }catch(e){notify(e.message)}
}
