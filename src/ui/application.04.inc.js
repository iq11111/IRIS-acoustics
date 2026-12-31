// Private resource builds replace the original base record. Keep the
// optional port routing key in the current schema in either edition.
base.driverWall29??='front';
base.portEdge29=null;
base.flare29=null;
base.basket29='stamped';
const fields={magTemp:['Магнит','°C',-80,350],magLimit:['Предел','°C',0,350],blBefore:['BL при замере','Тл·м',0,500],blAfter:['BL сейчас','Тл·м',0,500],blCoefficient:['Коэффициент BL','%/°C',-1,1],bevelOuter:['На фасаде','мм',0,89],bevelInner:['Внутри','мм',0,89],driverDepth:['Глубина G','мм',5,1000],flange:['Фланец F','мм',.01,650],isoGap:['Проставка','мм',1,500],refVolume:['M-Vd','л',-1,1500],ribX2:['Центр 2','мм',0,3000],ribCount:['Рёбра','шт.',1,2],density:['Плотность','кг/м³',50,12000],eta:['Потери η','',.001,.6],nu:['Коэфф. ν','',0,.49],exitZ:['Центр Z','мм',0,3000],exitW:['Ширина','мм',1,3000],ribT:['Толщина','мм',1,200],ribH:['Высота','мм',1,3000],ribX:['Центр X','мм',0,3000],elastic:['Модуль E','ГПа',.01,400],ventDia:['Ø вентиляции','мм',0,300],ventMin:['Мин. зазор','мм',0,500],measureTemp:['При замере','°C',-80,350],coilTemp:['Катушка сейчас','°C',-80,400],hotRe:['Горячее Re','Ом',0,500],gapA:['Зазор 1','мм',0,3000],gapB:['Зазор 2','мм',0,3000],reA:['Re 1','Ом',0,500],reB:['Re 2','Ом',0,500],goal:['Цель','Гц',10,200],ratio:['Сечение','× Sd',.1,6],loss:['Потери','дБ/м',0,10],
s1:['Горло S1','см²',1,20000],s2:['Устье S2','см²',1,100000],len:['Длина L12','см',1,650],vtc:['Камера Vtc','л',0,200],
sw:['Ширина','мм',5,3000],sh:['Высота','мм',5,3000],end:['Торцы','D',.5,1.2],speed:['Звук','м/с',300,380],airlimit:['Порог','м/с',1,150],
w:['Ширина','мм',100,3000],h:['Высота','мм',100,3000],d:['Глубина','мм',60,3000],t:['Стенка','мм',3,90],brace:['Распорки','л',0,500],pd:['Ø внутри','мм',10,600],ph29:['Высота внутри','мм',10,600],pl:['Длина','мм',3,5000],px:['Центр X','мм',0,3000],py:['Центр Y','мм',0,3000],x:['Центр X','мм',0,3000],y:['Центр Y','мм',0,3000],diam:['Ø фланца','мм',20,1300],depth:['Глубина','мм',5,1740],cut:['Ø выреза','мм',0,1300],disp:['Вытеснение','л',-600,600],fs:['Fs','Гц',1,2000],qes:['Qes','',.01,100],qms:['Qms','',.01,300],re:['Re','Ом',.01,500],vas:['Vas','л',.001,10000],le:['Le','мГн',0,100],sd:['Sd','см²',1,10000],xmax:['Xmax ±','мм',0,150],pe:['Pe','Вт',0,50000],volts:['Напряжение','В RMS',.01,500],rs:['Кабели + усил.','Ом',0,50],ql:['Утечки Ql','',.1,1000],hp:['Срез по низким','Гц',0,1000],lp:['Срез по высоким','Гц',0,1000],angle:['Угол','°',-80,80],dist:['Расстояние','м',.25,100]};
const curves={db:['АЧХ','дБ'],spl:['SPL','дБ'],exc:['Ход · пик','мм'],prExc:['Ход ПИ · пик','мм'],air:['Порт','м/с'],z:['Импеданс','Ом'],phase:['Фаза суммы','°'],gd:['Задержка','мс'],power:['Мощность','Вт'],lineZ:['Нагрузка линии','кПа·с/м³']};
const core=['fs','qes','qms','vas','re','sd'],driverKeys=[...core,'le','xmax','pe','diam','depth','disp','cut'];
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),fmt=(v,n=1)=>Number.isFinite(v)?v.toFixed(n).replace('.',','):'—',round=v=>+v.toFixed(5);

let prIndex25=0,prDrag25=null,gesture25=null,playPr25=()=>{};
function stretchPR25(old,q,negative,magnet){
 const a=old.pr25;
 return {...a,spots:a.spots.map(s=>{
  const [u,v]=PR25.dims(old,s.face),[U,V]=PR25.dims(q,s.face);
  const at=(x,w,W)=>magnet&&Math.abs(x-w/2)<.05?W/2:x+(negative?W-w:0);
  return PR25.clampPoint(q,a,{face:s.face,u:at(s.u,u,U),v:at(s.v,v,V)})
 })}
}
function focusWall26(){if(p.activePR25&&p.pr25)cameraPR25(p.pr25.spots[prIndex25]?.face||p.pr25.spots[0].face);else if(Dock26.active(p))cameraPR25(p.portWall26)}
function cameraPR25(k){
 const [az,el]=({front:[.13,.09],right:[1.23,.14],left:[-1.23,.14],back:[2.98,.14],top:[.28,1.26],bottom:[.28,-1.26]})[k];
 activeScene().setCamera({az,el,zoom:1,panX:0,panY:0})
}
function seekPr25(){
 $('go20_box')?.click();if(tab!=='box')changeTab('box');switchPanel10('size');
 if(!p.activePR25)switchType('',false,false,true);
 if(p.activePR25)$('pr25card')?.scrollIntoView({block:'nearest'})
}
function prPost25(){
 if(!p.activePR25)return;
 prIndex25=Math.min(prIndex25,p.pr25.n-1);
 const bad=PR25.fault(p);
 if(bad)notify(bad);else if(p.pr25.example||p.pr25.estimated)notify('Стартовые данные ПИ. Сверьте с паспортом, укажите габариты и вытеснение.');
 cameraPR25(p.pr25.spots[prIndex25].face)
}
function prChange25(a,rebuild=false){
 let b;try{b=PR25.clean(a)}catch(e){notify(e.message);return false}
 if(PR25.fault(p,b)&&!PR25.fault(p)){notify(PR25.fault(p,b));return false}
 const q={...p,pr25:b};
 if(PR25.buried(q,b)&&!PR25.buried(p)){
  notify(document.documentElement.lang==='en'?'The internal driver envelopes overlap. Choose another position or fewer radiators.':'Внутренние габариты головок пересекаются. Выберите другое положение или уменьшите число ПИ.');
  return false
 }
 if(rebuild){replace(q);return p===q}
 if(!gesture25?.saved){remember();if(gesture25)gesture25.saved=true}
 p=q;schedule();return true
}
function movePR25(i,s,step){
 if(!p.activePR25||!p.pr25?.spots[i])return;
 if(step==='start'){
  prIndex25=i;prDrag25={src:p,changed:false};syncPr25();return
 }
 const a=p.pr25;
 if(step==='end'||step==='cancel'){
  if(step==='cancel'&&prDrag25?.changed){p=prDrag25.src;if(hist.at(-1)===JSON.stringify(p))hist.pop()}
  prDrag25=null;if(frame)render();else{syncPr25();display()}return
 }
 if(!prDrag25)return;
 const [w,h]=PR25.dims(p,s.face);
 const spot=PR25.clampPoint(p,a,{face:s.face,u:magnetic(s.u,w),v:magnetic(s.v,h)});
 const old=a.spots[i];
 if((old.face===spot.face&&Math.abs(old.u-spot.u)<.001&&Math.abs(old.v-spot.v)<.001)||PR25.conflict(p,a,i,spot))return;
 if(!prDrag25.changed){remember();prDrag25.changed=true}
 const spots=a.spots.slice();spots[i]=spot;p={...p,pr25:{...a,spots}};schedule()
}
function placePR25(face,center=false){
 const a=p.pr25,i=prIndex25,spots=a.spots.slice(),[w,h]=PR25.dims(p,face);
 const spot=center?{face,u:w/2,v:h/2}:PR25.best(p,a,i,face);
 if(!spot||PR25.conflict(p,a,i,spot)){notify(spot?PR25.conflict(p,a,i,spot):'Нет свободного места для ПИ на выбранной стенке.');syncPr25(true);return}
 spots[i]=spot;const applied=prChange25({...a,spots});syncPr25(true);if(applied)cameraPR25(face)
}
function prInput25(id,label,u,v,lo,hi){
 return '<label class="field">'+label+'<div class="entry"><input type="number" step="any" id="pi25_'+id+'" min="'+lo+'" max="'+hi+'" value="'+v+'"><span>'+u+'</span></div></label>'
}
function massBar25(id){
 return '<input type="range" min="0" max="200" step="0.1" value="0" class="prSlider25" aria-label="Груз на каждый ПИ, г" id="'+id+'">'
}
function bindMass25(el){
 const start=()=>{gesture25={el,saved:false}};
 el.addEventListener('pointerdown',start);
 el.addEventListener('keydown',()=>{if(gesture25?.el!==el)start()});
 el.oninput=()=>{
  if(!p.activePR25)return;
  if(gesture25?.el!==el)start();
  const v=el.valueAsNumber;if(v===p.pr25.add)return;
  prChange25({...p.pr25,add:v});syncMass25()
 };
 const end=()=>{if(gesture25?.el===el){gesture25=null;if(frame)render();syncMass25()}};
 for(const ev of ['change','pointerup','pointercancel','blur','keyup'])el.addEventListener(ev,end)
}
function syncMass25(){
 if(!p.activePR25)return;
 const a=p.pr25;
 for(const id of ['pi25_range','pi25_player']){
  const el=$(id);if(!el)continue;
  if(gesture25?.el!==el){
   if(+el.max<a.add||!el.dataset.span25){el.max=Math.min(50000,Math.max(200,100*Math.ceil(Math.max(a.add*1.35,a.m*2)/100)));el.dataset.span25='1'}
   el.value=a.add
  }
  el.style.setProperty('--pc',100*el.valueAsNumber/(+el.max)+'%')
 }
 if($('pi25_add')&&document.activeElement!==$('pi25_add'))$('pi25_add').value=a.add;
 if($('pi25_weight'))$('pi25_weight').textContent=fmt(a.m+a.add,1)+' г';
 if($('pi25_audMass'))$('pi25_audMass').textContent='+'+fmt(a.add,1)+' г/шт.'
}
function syncPr25(force=false){
 const vis=!!(p.activePR25&&p.pr25);
 if($('pi25_playerBox'))$('pi25_playerBox').hidden=!vis;
 if(!vis)return;
 const a=p.pr25,bad=PR25.fault(p);prIndex25=clamp(prIndex25,0,a.n-1);
 const s=a.spots[prIndex25],r=result?.pr25?result:null;
 syncMass25();
 if($('pi25_audFb'))$('pi25_audFb').textContent='Fb '+fmt(r?.fb)+' Гц';
 if(!$('pr25card'))return;
 const [w,h]=PR25.dims(p,s.face);
 for(const [k,v] of Object.entries({face:s.face,id:prIndex25,n:a.n,u:s.u,v:s.v})){
  const e=$('pi25_'+k);if(e&&(force||e!==document.activeElement))e.value=v
 }
 $('pi25_origin').textContent=(PR25.axis(s.face)===0?'От фасада вглубь и сверху вниз':PR25.axis(s.face)===1?'Слева направо и от фасада вглубь':'Слева направо со стороны фасада и сверху вниз')+' · '+fmt(w,0)+' × '+fmt(h,0)+' мм.';
 $('pi25_fb').textContent=fmt(r?.fb)+' Гц';
 $('pi25_path').textContent=r?'Vb '+fmt(r.net,2)+' л · Путь ПИ '+(prIndex25+1)+' до слушателя '+fmt(r.pr25.paths[prIndex25],3)+' м':'Проверьте объём и параметры.';
 const en=document.documentElement.lang==='en',mode=$('pi25_engine');
 if(mode){
   const native=r?.pr25.engine==='chambers.pr/1';
   const reason=r?.pr25.reason;
   const detail={ARRAY:['несколько излучателей','multiple radiators'],POROUS_LAYER:['слой облицовки','liner'],
     SPECIAL_MOUNT:['монтаж','mount'],FLEX_PROBE:['вибрация','panel response'],OTHER_TOPOLOGY:['компоновка','layout']};
   mode.textContent=!r?'':native?(en?'3D-2 · one active driver and one PR · small signal':'3Г-2 · одна головка и один ПИ · малый сигнал'):
     (en?'Legacy model · ':'Прежняя модель · ')+(detail[reason]?.[+en]||reason);
 }
 $('pi25_err').textContent=bad||(!r?'Нет расчёта.':PR25.buried(p)?'Проверьте внутренний зазор до соседних деталей.':'');
 $('pi25_state').textContent=a.example?'Пример ПИ. Укажите паспортные параметры и размеры.':a.estimated?'Габариты ПИ оценочные. Проверьте перед изготовлением.':'';
 $('pi25_confirm').hidden=!(a.example||a.estimated);
 $('pi25_fit').disabled=!r;
 $('pi25_keep').textContent=ref?'Снять сравнение':'Запомнить АЧХ';
 $('pi25_zero').disabled=a.add===0
}
function panelPR25(){
 const a=p.pr25;prIndex25=clamp(prIndex25,0,a.n-1);const s=a.spots[prIndex25];
 const f=(k,t,u,l,h)=>prInput25(k,t,u,a[k],l,h),opts=(n,name,offset=0)=>Array.from({length:n},(_,i)=>'<option value="'+(i+offset)+'">'+name+(i+1)+'</option>').join('');
 $('pane10_size').insertAdjacentHTML('afterbegin','<section id="pr25card" class="group">'+
 '<div class="pi25head"><h3>Пассивный излучатель</h3><b id="pi25_fb"></b></div>'+
 '<div class="pi25mass">'+f('add','Груз на каждый','г',0,50000)+'<div>Масса с грузом<strong id="pi25_weight"></strong></div></div>'+
 massBar25('pi25_range')+'<div class="pi25links"><button id="pi25_zero">Без груза</button><button id="pi25_keep">Запомнить АЧХ</button><button id="pi25_hear">Слушать</button></div>'+
 '<p id="pi25_engine" translate="no"></p><p id="pi25_path"></p><p id="pi25_err" class="bad" role="status"></p>'+
 '<div class="pi25layout"><label class="field">Мембрана<select id="pi25_id">'+opts(a.n,'ПИ ')+'</select></label><label class="field">Стенка<select id="pi25_face">'+Object.entries(PR25.names).map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join('')+'</select></label></div>'+
 '<div class="grid">'+prInput25('u','Координата U','мм',s.u,0,3000)+prInput25('v','Координата V','мм',s.v,0,3000)+'</div><p id="pi25_origin"></p>'+
 '<div class="pi25links"><button id="pi25_center">В центр</button><button id="pi25_camera">Показать ПИ</button><button id="pi25_motion">Ход ПИ</button></div>'+
 '<details id="pi25_more"><summary>Параметры ПИ и настройка Fb</summary>'+
 '<label class="field">Одинаковых мембран<select id="pi25_n">'+opts(8,'',1)+'</select></label>'+
 '<div class="grid">'+f('sd','Площадь Sd','см²',1,10000)+f('m','Mms без грузов','г',.01,50000)+f('cms','Гибкость Cms','мм/Н',.0001,500)+f('q','Qms без грузов','',.01,1000)+f('x','Xmax ±','мм',0,250)+f('disp','Вытеснение','л',0,600)+f('diam','Ø фланца','мм',10,2700)+f('cut','Ø выреза','мм',1,2699)+f('depth','Глубина с грузом','мм',1,3000)+prInput25('target','Цель Fb','Гц',35,1,500)+'</div>'+
 '<p>Значения для одной мембраны. Глубина от наружной плоскости. Вытеснение в чистом объёме. В 3D по размерам заданы фланец, вырез и глубина. Форма диффузора, подвеса, корзины, шайбы и груза условная. Она не меняет заданное вытеснение. Xmax = 0 отключает проверку хода ПИ.</p>'+
 '<button id="pi25_fit" class="outline full">Подобрать груз под Fb</button><button id="pi25_confirm" class="full">Проверил паспорт и размеры</button></details>'+
 '<p class="warn" id="pi25_state"></p><details><summary>Как влияет масса и положение</summary><p>Груз снижает частоту настройки. Перенос ПИ меняет путь и фазу в точке прослушивания. Все мембраны связаны давлением общей камеры. Модель малого сигнала, единая опора 2π. На боковых и задней стенках это приближение для длинных волн. Экранирование, дифракция и взаимная нагрузка снаружи не учитываются.</p><p>Сравнивайте на одной громкости в режиме «Текущий короб». В комнате к сумме применяется общая поправка.</p></details></section>');
 const el=k=>$('pi25_'+k);
 bindMass25(el('range'));
 for(const k of ['sd','m','cms','q','x','diam','cut','depth','disp','add','u','v']){
  const e=el(k);e.onfocus=()=>{gesture25={el:e,saved:false}};
  e.oninput=()=>{
   if(!e.value||!e.validity.valid)return;
   const v=e.valueAsNumber,b=p.pr25;
   if(k==='u'||k==='v'){
    const spots=b.spots.slice();spots[prIndex25]={...spots[prIndex25],[k]:v};
    if(PR25.conflict(p,b,prIndex25,spots[prIndex25]))return;
    prChange25({...b,spots})
   }else{
    const next={...b,[k]:v};
    if(['diam','cut','sd','depth','x'].includes(k)){
     if(PR25.fault(p,next))return
    }
    prChange25(next)
   }
  };
  e.onblur=()=>{gesture25=null;const b=p.pr25;if(!b)return;const v=k==='u'||k==='v'?b.spots[prIndex25][k]:b[k];if(e.valueAsNumber!==v){e.value=v;notify('Значение не применено. Проверьте диапазон, размер фланца и свободное место.')}if(frame)render()}
 }
 el('id').onchange=()=>{prIndex25=+el('id').value;syncPr25(true);cameraPR25(p.pr25.spots[prIndex25].face);display()};
 el('n').onchange=()=>{
   const n=+el('n').value,b=PR25.layout(p,{...p.pr25,n});
   if(PR25.fault(p,b)){notify(PR25.fault(p,b));el('n').value=p.pr25.n;return}
   if(!prChange25(b,true)){el('n').value=p.pr25.n;return}
   prIndex25=n-1;syncPr25(true);$('pi25_more').open=true;cameraPR25(b.spots[n-1].face)
 };
 el('face').onchange=()=>placePR25(el('face').value);
 el('camera').onclick=()=>cameraPR25(p.pr25.spots[prIndex25].face);
 el('center').onclick=()=>placePR25(p.pr25.spots[prIndex25].face,true);
 el('zero').onclick=()=>prChange25({...p.pr25,add:0});
 el('keep').onclick=()=>{$('compare').click();syncPr25()};
 el('motion').onclick=()=>{setCurve('prExc');$('graph').scrollIntoView({block:'nearest'})};
 el('hear').onclick=()=>playPr25();
 el('confirm').onclick=()=>prChange25({...p.pr25,estimated:false,example:false});
 el('fit').onclick=()=>{
  const hz=el('target').valueAsNumber;if(!result?.pr25||!(hz>=1&&hz<=500))return notify('Укажите целевую частоту от 1 до 500 Гц.');
  const mass=result.pr25.engine==='chambers.pr/1'?PassiveProject.massForHz(p.pr25,result.pr25.Cab,hz):
   PR25.model(p.pr25,result.pr25.Cab).load(hz);
  if(mass<-.00001||mass>50000)return notify(mass<0?'Требуется более лёгкая мембрана или изменение объёма.':'Груз вне диапазона.');
  prChange25({...p.pr25,add:Math.max(0,+mass.toFixed(3))});notify('Уточните допустимую массу груза по паспорту ПИ.')
 };
 syncPr25(true)
}

let p=freeFrom(Maze.preset({...base,fold:'qw'},3)),result,tab='box',page='report',curve='db',freq=40,ref=null,issues=[],hist=[],xray=false,frame=0,timer,dragging=false,saveTimer;
function notify(msg){
 if(typeof msg==='string'&&msg.startsWith('QW / FRONT_'))msg=FrontUIR3.problem({message:msg});
 $('toast').hidden=false;$('toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4200)}
function modal(title,body){$('modalContent').oninput=null;$('modalTitle').textContent=title;$('modalContent').innerHTML=body;if(!$('dialog').open)$('dialog').showModal()}
$('close').onclick=()=>$('dialog').close();
$('dialog').onclick=e=>{const box=$('dialog').getBoundingClientRect();if(e.target===$('dialog')&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))$('dialog').close()};
function valid(k,v){return Number.isFinite(v)&&v>=fields[k][2]&&v<=fields[k][3]}
function validate(data){
  Edition10.checkParams(data);
  const q={};
  // Missing orders mean BW2; keep absent fields absent on a legacy round trip.
  for(const k of ['hpOrder','lpOrder'])if(Object.hasOwn(data,k)){
    if(!Number.isInteger(data[k])||data[k]<1||data[k]>4)
      throw Error('Порядок фильтра должен быть целым от 1 до 4. / Filter order must be an integer from 1 to 4.');
    q[k]=data[k]
  }
  if(data.profileSketchR10!=null){
   if(data.profile15?.d1)throw Error('Измеренный профиль и отложенный эскиз заданы одновременно. / Both an applied profile and a deferred sketch are present.');
   WizardDraftR8.checkProfileUse(data,VariantsR2.kind(data));
   q.profileSketchR10=WizardDraftR8.profileSketch(data.profileSketchR10)
  }
  if(data.qualityR8!=null){
   const stored=WizardQualityR8.read(data.qualityR8,data,(k,v)=>k==='qts'?Number.isFinite(v)&&v>=.001&&v<=100:valid(k,v));
   if(stored)q.qualityR8=WizardQualityR8.record(k=>stored.values[k],stored.calculated)
  }
  /*@iris:car*/if(data.doorFit!=null)q.doorFit=DoorFit10.validate(data.doorFit);/*@iris:end*/
  for(let k in base){
    let v=data[k];
    if(k==='overlays29'){q[k]=readOverlays29(v);continue}if(k==='duo29'){q[k]=cleanDuo29(v);continue}
    if(k==='basket29'){
      if(v!=null&&!['stamped','cast'].includes(v))throw Error('Проверьте тип корзины.');
      q[k]=v??'stamped';continue
    }
    if(k==='contour29'){q[k]=Frame29.clean(v);continue}
    if(k==='analysis29'){q[k]=Analysis29.clean(v);continue}
    if(k==='flare29'){q[k]=Bell29.clean(v);continue}
    if(k==='ph29'){
      if(v!=null&&!valid(k,v))throw Error('Высота трубы должна быть от 10 до 600 мм.');
      q[k]=v==null||v===data.pd?null:v;continue
    }
    if(k==='tubeId28'){if(v!=null&&![1,2,3,4].includes(v))throw Error('Номер трубы должен быть от 1 до 4.');q[k]=v??1;continue}
    if(k==='panel31'){q[k]=['ply','birch','mdf','chip','custom'].includes(v)?v:null;continue}
    if(k==='driverWall29'){if(v!=null&&!Object.hasOwn(PR25.names,v))throw Error('Неизвестная стенка динамика.');q[k]=v??'front';continue}
    if(k==='portEdge29'){if(v!=null&&(typeof v!=='string'||!Object.hasOwn(Dock26.names,v)))throw Error('Неизвестная кромка Г-порта.');q[k]=v??null;continue}
    if(k==='portWall26'){if(v!=null&&(typeof v!=='string'||!Object.hasOwn(Dock26.names,v)))throw Error('Неизвестная стенка порта.');q[k]=v??'front';continue}
    if(k==='ortho27'){if(v!=null&&typeof v!=='boolean')throw Error('Оформление ORTHO');q[k]=v===true;continue}
    if(k==='nosov26'){q[k]=v==null?null:noClean26(v);continue}
    if(k==='pr25'){q[k]=v==null?null:PR25.clean(v);continue}
    if(k==='activePR25'){if(v!=null&&typeof v!=='boolean')throw Error('Проверьте режим ПИ.');q[k]=v===true;continue}
    if(k==='pr24'){q[k]=v==null?null:cleanPr24(v);continue}
    if(k==='stock22'){if(v!=null&&(!['w','h'].every(j=>Number.isFinite(v[j])&&v[j]>=100&&v[j]<=12500)||!Number.isFinite(v.kerf)||v.kerf<0||v.kerf>30||typeof v.rotate!=='boolean'))throw Error('Проверьте размер листа и пропил.');q[k]=v?{w:v.w,h:v.h,kerf:v.kerf,rotate:v.rotate}:null;continue}
    if(k==='rated21'){if(v!=null&&(!Number.isFinite(v)||v<.1||v>200))throw Error('Проверьте номинал нагрузки.');q[k]=v??null;continue}
    if(k==='bp22'){q[k]=bp22Clean(v);continue}
    if(k==='twin21'){q[k]=Drivers29.clean(v);continue}
    if(k==='ports20'){q[k]=v==null?null:cleanPorts20(v,q.portWall26,q.tubeId28);continue}
    if(k==='side22'){if(v!=null&&v!=='left'&&v!=='right')throw Error('Проверьте сторону щели.');q[k]=v??null;continue}
    if(k==='foam20'){q[k]=v==null?null:cleanFoam20(v);continue}
  if(k==='qw19'){q[k]=null;/*@iris:car*/if(v!=null)q[k]={input:QW19.clean(v.input)};/*@iris:end*/continue}
    if(k==='shape29'){q[k]=v==null?null:cleanSolid18(v);continue}
    if(k==='solid18'){q[k]=v==null?null:cleanSolid18(v);continue}
  if(k==='furniture18'){q[k]=null;/*@iris:room*/if(v!=null)q[k]=cleanFurniture18(v);/*@iris:end*/continue}
    if(k==='flow18'){q[k]=v==null?null:cleanFlow18(v);continue}
    if(k==='fins18'){q[k]=v==null?null:cleanFins18(v);continue}
    if(k==='lt18'){q[k]=v==null?null:cleanLt18(v);continue}
    if(k==='horn18'){q[k]=v==null?null:cleanHorn18(v);continue}
    if(k==='profile15'){q.profile15=v==null?null:Profile15.clean(v);continue}
    if(k==='environment15'){q.environment15=v==null?null:Environment15.settings(v);continue}
    if(k==='phasor15'){q.phasor15=v==null?null:Phasor15.validate(v);continue}
    if(k==='coil14'){q.coil14=v==null?null:Coil14.settings(v);continue}
  if(k==='space14'){q[k]=null;/*@iris:room*/if(v!=null)q[k]=validateSpace14(v);/*@iris:end*/continue}
    if(k==='flex13'){q.flex13=v==null?null:Flex13.settings(v);continue}
    if(k==='fillProfiles'){q.fillProfiles=readFillProfiles10(v);continue}
    if(k==='fillMaterial'&&v===undefined)v=Number(data.fill)>1?'generic':'polyester';
    if(k==='fillMaterial'&&v!==undefined&&!materials10().some(m=>m[0]===v))throw Error('Неизвестный материал наполнителя.');
    if(k==='portFriction'&&v===undefined)v=true;
  if(k==='roomState'){q[k]=null;/*@iris:room*/if(v!=null)q[k]=validRoom9(v);/*@iris:end*/continue}
    if(k==='zTrace9'){q.zTrace9=validTrace9(v);continue}
    if(k==='isoLayout22'){if(v!=null&&!['face','back','tandem'].includes(v))throw Error('Проверьте ориентацию пары.');q.isoLayout22=v??'face';continue}
    if(k==='tsData'){q.tsData=TsBench.restore(v,data);continue}
    if(v===undefined&&(k==='edgeOuter'||k==='edgeInner'))v='chamfer';
    if(v===undefined&&['magMaterial','blMode','magTemp','magLimit','blBefore','blAfter','blCoefficient'].includes(k))v=k==='magTemp'?(data.measureTemp??20):base[k];
    if(v===undefined&&['bend','bevelOuter','bevelInner','ribUp'].includes(k))v=base[k];
    if(k==='driverDepth'&&v===undefined)v=data.depth;
    if(k==='fill'&&v===undefined)v='none';
    if(k==='measureTemp'&&v===undefined)v=20;
    if(k==='coilTemp'&&v===undefined)v=(data.measureTemp??20)+(data.thermal==='rise'&&Number.isFinite(data.rise)?data.rise:0);
    if(v===undefined&&['refVolume','flange','isoGap'].includes(k))v=base[k];
    if(k==='dims'){q.dims=v==null?null:validateDimensions(v);if(v!=null&&!q.dims)throw Error('Проверьте размеры динамика.');continue}
    if(k==='stiffeners'){q.stiffeners=readRibs(v);continue}
    if(v===undefined&&['ribCount','ribX2','density','eta','nu'].includes(k))v=base[k];
    if(k==='boards'){
      if(v===undefined){q.boards=[];continue}
      if(!Array.isArray(v)||v.length>16||v.some(x=>!x||['x1','z1','x2','z2'].some(j=>!Number.isFinite(x[j])||x[j]<0||x[j]>3000)))throw Error('Ошибочные координаты');
      q.boards=v.map(({x1,z1,x2,z2})=>({x1,z1,x2,z2}));continue
    }
    if(v===undefined&&['free','floor','rib','exitW','exitZ','ribX','ribT','ribH','elastic','ventDia','ventMin','hotRe','gapA','gapB','reA','reB'].includes(k))v=base[k];
    if(k==='walls'){
     if(!Array.isArray(v)){q.walls=[];continue}
     if(v.length>7||v.some(x=>!x||!Number.isFinite(x.z)||!Number.isFinite(x.gap)))throw Error('Неверные перегородки');
     q.walls=v.map(({z,gap})=>({z,gap}));continue
    }
    if(v===undefined&&['goal','ratio','loss'].includes(k))v=base[k];
    if(typeof base[k]==='string')q[k]=typeof v==='string'?v.slice(0,250):base[k];
    else if((typeof base[k]==='boolean')&&typeof v==='boolean'||fields[k]&&valid(k,v))q[k]=v;
    else throw Error('Некорректное поле '+k);
  }
  if(!['','bh','qw'].includes(q.fold)||!['flat','wide','narrow','rogozhin-v1'].includes(q.flare)||q.fold&&(q.horn||q.vent))throw Error('Не поддерживается тип канала');
  if(q.exitSide==='front'){
    if(!Number.isFinite(data.exitX)||data.exitZ!==0||!Number.isFinite(data.exitW)||!Array.isArray(data.walls)||!Array.isArray(data.boards))
      throw Error(FrontUIR3.problem({code:'FRONT_LAYOUT'}));
    q.exitX=data.exitX
  }
  if(!['left','right','front'].includes(q.exitSide)||!['cold','hot','rise','pair'].includes(q.thermal)||q.free&&!q.fold||q.floor&&!q.slot||q.rib&&!q.slot)throw Error('Проверьте параметры проекта');
  if(!['radius','chamfer'].includes(q.edgeOuter)||!['radius','chamfer'].includes(q.edgeInner)||!checkMotor(q))throw Error('Проверьте профиль порта и магнитную систему.');
  if(q.thermal==='cold')q.coilTemp=q.measureTemp;
  if(!['none','1','2','3','4'].includes(q.fill)||q.bend&&(!q.slot||!q.floor))throw Error('Проверьте заполнение и форму порта.');
  if(!['h','v'].includes(q.ribDir)||![1,2].includes(q.ribCount))throw Error('Проверьте рёбра порта.');
  if(!['front','flush','rear'].includes(q.mount)||!['single','series','parallel'].includes(q.isobaric)||isPair(q)&&(q.mount!=='front'||q.horn))throw Error('Проверьте монтаж и схему подключения.');
  if(!['unknown','paper','carbon','metal','poly','heavy'].includes(q.coneMaterial)||!['unknown','single','double'].includes(q.surround))throw Error('Неизвестный материал диффузора или профиль подвеса.');
  if(q.twin21?.more?.length&&(q.horn||q.fold))throw Error('Для этого оформления оставьте один динамик.');
  if(q.twin21&&isPair(q))throw Error('Проверьте схему подключения. Изобарик и группа на фасаде несовместимы.');
  if(q.bp22&&(q.fold||q.vent||q.horn||q.twin21||isPair(q)))throw Error('Бандпасс несовместим с выбранным оформлением.');
  if(q.activePR25&&(!q.pr25||q.bp22||q.fold||q.vent||q.horn))throw Error('ПИ требует отдельного оформления и параметров мембраны.');
  syncDriverVolume(q);migrateEstimate9(q,data);
  if(q.flare==='rogozhin-v1'){
    try{RogUI.checked(q)}catch(e){throw Error(RogUI.problem(e))}
  }else if(q.fold&&!q.free)Maze.structure(q);
  if(q.free){if(q.boards.some(b=>lenBoard(b)<9.99||Math.min(b.x1,b.x2,b.z1,b.z2)<q.t-.01||Math.max(b.x1,b.x2)>q.w-q.t+.01||Math.max(b.z1,b.z2)>q.d-q.t+.01))throw Error('Панель вне короба');normFree(q)}
  if(q.exitSide==='front'){
    const why=FrontUIR3.issue(q);
    if(why)throw Error(why)
  }
  if(q.bend&&!Elbow29.valid(q)||Elbow29.on(q)&&!Dock26.eligible(q))throw Error(Dock26.elbowWarning);
  if(!q.bend)q.portEdge29=null;
  if(!q.slot||q.floor)q.side22=null;
  if(Drivers29.mixed(q)&&!ArrayProject.supported(q)&&!DuctProject.accepts(q))throw Error('Для смешанной схемы выберите прямоугольный ЗЯ или ФИ с одним поддерживаемым круглым, прямым щелевым или Г-портом. / Select a rectangular sealed box or one supported straight or L vent for mixed wiring.');
  if(q.twin21&&[q.twin21,...(q.twin21.more||[])].some(d=>DW29.key(d)!=='front')&&(!Drivers29.active(q)||!DW29.eligible(q)))throw Error('Для головок на разных панелях нужен прямоугольный ЗЯ или ФИ без распорок.');
  if(Isobaric29.review(q)){const why=Isobaric29.issue(q);if(why)throw Error(why)}
  else if(DW29.key(q)!=='front'&&!DW29.eligible(q.ortho27?{...q,ortho27:false}:q))throw Error('Сначала верните динамик на фасад.');
  if(q.ortho27&&!q.nosov26)throw Error('Нет размеров ORTHO.');if(q.vent&&q.bend&&!portGeometry(q).fitBend)throw Error('Проверьте длину и зазор над Г-портом.');
  if(q.vent&&q.slot&&q.fins18?.length){q.fins18=q.fins18.map(a=>attachFin29(q,a));if(q.rib)throw Error('Выберите один режим перегородок.');finGeom18(q)}
  if(Dock26.active(q)&&!Dock26.eligible(q))throw Error(Dock26.warning);
  if(q.vent&&Bell29.any(q)){
   for(const v of tubes20(q)){const problem=Bell29.problem(v,q.t);if(problem)throw Error(problem)}
  }
  if(q.vent&&q.slot&&!fitPort(q))throw Error('Щель не помещается');
  if(!['exp','con'].includes(q.profile)||q.horn&&q.vent)throw Error('Проверьте тип оформления');
  if(Math.min(q.w,q.h,q.d)<=2*q.t)throw Error('Стенки толще короба');
  if(q.shape29&&shape29.active(q)&&!shape29.calc(q))throw Error('При этой толщине стенок у профиля нет внутреннего объёма.');
  if(shape29.active(q)&&multi20(q)){
   const why=shape29.fit({...q});if(why)throw Error(why)
  }else if(Bell29.any(q)){const why=bellIssue29(q);if(why)throw Error(why)}
  if(BPPort41.active(q)){
    const why=BPPort41.scope(q)||bp22Fault(q);if(why)throw Error(why)
  }
  if(Object.hasOwn(data,'workspaceR2'))q.workspaceR2=VariantsR2.read(data.workspaceR2,Format20.migrate);
  return q
}
