 };
 $('zRead9').onclick=()=>$('zFile9').click();
 $('zFile9').onchange=e=>{const f=e.target.files[0];e.target.value='';fileRead(f)};
 root.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'};
 root.ondrop=e=>{e.preventDefault();fileRead(e.dataTransfer.files[0])};
 $('zBack9').onclick=()=>done?done(null):$('dialog').close();
 $('zFit9').onclick=run;
 $('zFree9').onclick=()=>{mode='free';refresh();if($('zAir9').checked)run()};
 if(box)$('zBox9').onclick=()=>{mode='box';$('zAir9').checked=false;refresh();if(demo)$('zApply9').disabled=true};
 $('zAir9').onchange=()=>{refresh();if($('zAir9').checked)run()};
 $('zLock9').onchange=$('zMass9').onchange=()=>{reset();if($('zAir9').checked)run()};
 for(const id of ['zLow9','zHigh9'])$(id).oninput=()=>{if(fit){reset();updateChart()}else job++};
 $('zAngle9').onclick=()=>{kind='phase';updateChart()};
 $('zOhm9').onclick=()=>{kind='ohm';updateChart()};
 plot.onpointermove=plot.onpointerdown=e=>{
  const x=e.clientX-plot.getBoundingClientRect().left;
  cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{selectX(x);paint()})
 };
 plot.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();
  point=active[clamp(active.indexOf(point)+(e.key==='ArrowRight'?1:-1),0,active.length-1)];paint()
 };
 const ro=new ResizeObserver(()=>{if(!alive())ro.disconnect();else paint()});ro.observe(plot);
 resetBounds(trace?.min,trace?.max);refresh();$('dialog').scrollTop=0
}

/*@iris:room*/;// Room model coordinates are metres. The driver centre is on the +Y face.
// All helpers called when restoring projects are function declarations so
// opening an older project before the editor is initialized is safe.
function validRoom9(v){
  if(v==null)return null;
  function expect(ok,what){
    if(!ok)throw new Error('Проверьте параметры комнаты. '+what+'.');
  }
  function record(o){expect(!!o&&typeof o==='object'&&!Array.isArray(o),'Нужен объект с параметрами')}
  function num(x,lo,hi,name){
    expect(Number.isFinite(x)&&x>=lo&&x<=hi,name+' должно быть от '+lo+' до '+hi);
    return x;
  }
  function flag(x){expect(typeof x==='boolean','Некорректное состояние переключателя');return x}
  record(v);
  const w=num(v.w,1,50,'Значение ширины'),d=num(v.d,1,50,'Значение глубины'),h=num(v.h,1,20,'Значение высоты');
  const xyz=o=>{
    record(o);
    return {x:num(o.x,0,w,'X'),y:num(o.y,0,d,'Y'),z:num(o.z,0,h,'Z')};
  };
  const listener=xyz(v.listener);
  expect(Array.isArray(v.sources)&&v.sources.length>=1&&v.sources.length<=8,'Допустимо от 1 до 8 источников');
  const sources=Array.from(v.sources,s=>({...xyz(s),gain:num(s.gain,-60,24,'Усиление'),
    delay:num(s.delay,0,500,'Время задержки'),invert:flag(s.invert),enabled:flag(s.enabled)}));
  expect(Array.isArray(v.alpha)&&v.alpha.length===6,'Нужны шесть коэффициентов поглощения');
  const alpha=Array.from(v.alpha,a=>num(a,0,1,'Поглощение'));
  const order=num(v.order,0,32,'Число отражений');
  expect(Number.isInteger(order),'Порядок отражений должен быть целым');
  const layout=v.layout===undefined?'custom':v.layout;
  expect(['single','pair','stacks','custom'].includes(layout),'Неизвестная расстановка');
  const field=v.field===undefined?{visible:true,frequency:50,follow:true,z:listener.z}:v.field;
  record(field);
  const z=num(field.z,0,h,'Высота среза'),follow=flag(field.follow);
  const camera={};
  if(field.orbit!=null){
    record(field.orbit);
    camera.orbit={angle:num(field.orbit.angle,-Math.PI,Math.PI,'Поворот'),tilt:num(field.orbit.tilt,.2,1.34,'Наклон')};
  }
  const extras={},speed=num(v.speed,300,380,'Значение скорости звука');
  if(v.rt60!=null){
    extras.rt60=num(v.rt60,.05,20,'RT60');
    expect(Array.isArray(v.manualAlpha)&&v.manualAlpha.length===6,'Сохраните шесть исходных коэффициентов поглощения');
    extras.manualAlpha=Array.from(v.manualAlpha,a=>num(a,0,1,'Поглощение'));
    alpha.fill(Modes11.alpha({w,d,h,speed},extras.rt60));
  }
  if(v.mode!=null){
    record(v.mode);
    const indices=['nx','ny','nz'].map(k=>num(v.mode[k],0,k==='nz'?40:100,'Индекс моды'));
    expect(indices.every(Number.isInteger)&&indices.some(n=>n>0),'Задайте целые индексы ненулевой моды');
    const [nx,ny,nz]=indices;
    extras.mode={nx,ny,nz,driven:flag(v.mode.driven)};
    expect(Modes11.frequency({w,d,h,speed},extras.mode)<=300+1e-8,'Частота моды выше 300 Гц');
  }
  return {w,d,h,listener,sources,alpha,order,layout,speed,...extras,
    field:{...camera,visible:flag(field.visible),frequency:Math.round(num(field.frequency,10,300,'Частота карты')*10)/10,follow,z:follow?listener.z:z,iso:field.iso===undefined?false:flag(field.iso)},
    reflections:flag(v.reflections),equalPower:flag(v.equalPower)};
}

// Coordinates refer to the acoustic source. Keep a separate physical envelope
// so an offset driver, projecting pair or horn still clears walls and stacks.
function roomBox9(q){
  if(q.ortho27){
    const x=noGeo26(q,q.nosov26),height=x.b+x.h*x.co;
    return {w:x.w/1000,d:x.g/1000,h:x.H/1000,left:x.w/2000,right:x.w/2000,bottom:height/1000,top:(x.H-height)/1000}
  }
  if(q.bp22)return {w:q.w/1000,d:q.d/1000,h:q.h/1000,left:q.w/2000,right:q.w/2000,bottom:q.h/2000,top:q.h/2000};
  const front=typeof driverExtension==='function'?driverExtension(q):0;
  // Match the master's horn envelope and the frustum used by scene.js.
  const radius=q.horn?Math.sqrt(q.s2/Math.PI)*10+q.t:0;
  let extension=Math.max(0,Number.isFinite(front)?front:0);
  if(q.horn){
    const r0=q.diam*.424,r1=10*Math.sqrt(q.s1/Math.PI);
    const adapter=q.vtc>0?3e6*q.vtc/(Math.PI*(r0*r0+r0*r1+r1*r1)):0;
    extension=q.len*10+adapter;
  }
  const left=Math.max(q.x,radius)/1000,right=Math.max(q.w-q.x,radius)/1000;
  const bottom=Math.max(q.h-q.y,radius)/1000,top=Math.max(q.y,radius)/1000;
  return {left,right,bottom,top,w:left+right,d:(q.d+extension)/1000,h:bottom+top};
}

function orthoReference29(curve){
  if(!curve)throw new Error('Проверьте размеры и параметры АС Носова.');
  // Room9 and Field10 expect a 2π equivalent and convert back to 4π once.
  const n=Math.floor(10*(curve.limit-10));
  return {rows:Array.from({length:n+1},(_,i)=>{
    const {f,db,phase}=curve.sample(10+i/10);
    return {f,spl:db+20*Math.log10(2),phase}
  })}
}
function openRoom9(){
  let reference;
  try{
    if(p.ortho27)reference=orthoReference29(oDesk27?.curve);
    else if(p.bp22)reference=bp22Solve(working({...p,dist:1,angle:0}),Array.from({length:2901},(_,i)=>10+i/10));
    else{
    reference=roomReference9();
    // Interpolate the cabinet only. Evaluate propagation, reflections and
    // interference on the actual 0.1 Hz room control grid including 300 Hz.
    const input=reference?.rows;
    if(!input||input.length<2)throw new Error('Сначала проверьте параметры короба и расчёт АЧХ.');
    let j=0;
    reference={rows:Array.from({length:2901},(_,i)=>{
      const f=10+i/10;
      while(j+2<input.length&&input[j+1].f<f)j++;
      const a=input[j],b=input[j+1],t=Math.log(f/a.f)/Math.log(b.f/a.f);
      const d=b.phase-a.phase;
      return {f,spl:a.spl+t*(b.spl-a.spl),phase:a.phase+t*(d-360*Math.round(d/360))}
    })};
    }
    if(!reference?.rows?.length)throw new Error('Сначала проверьте параметры короба и расчёт АЧХ.');
  }catch(e){notify(e.message);return}
  const roomLimit=p.ortho27?reference.rows.at(-1).f:300;
  const night=isDark12(),box=roomBox9(p),dark=night?'#dbebf8':'#19364b',teal=night?'#58d8c8':'#007b75',orange=night?'#ff8b53':'#d65622';
  const colors=night?['#6faafa','#f5894c','#b597fb','#48b794','#f38cbd','#aabb58','#54c3de','#efa568']:['#3475ca','#df622e','#8461c8','#279379','#b25490','#657429','#267e98','#aa6735'];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),round=n=>+n.toFixed(5);
  const fmt9=(v,d=1)=>Number.isFinite(v)?v.toFixed(d).replace('.',','):'—';
  const sign=(v,d=1)=>Number.isFinite(v)?(v>0?'+':'')+fmt9(v,d):'—';
  const fresh=!p.roomState;
  const state=validRoom9(p.roomState)||{
    w:Math.min(50,Math.max(5.4,Math.ceil(2*box.w+1))),d:Math.min(50,Math.max(6.6,Math.ceil(box.d+3))),
    h:Math.min(20,Math.max(2.7,Math.ceil(box.h+.25))),speed:p.speed||343,
    listener:{x:0,y:0,z:1.15},sources:[],alpha:[.18,.18,.2,.26,.12,.16],
    equalPower:false,reflections:true,order:24,layout:'pair'
  };
  const field=state.field??={visible:true,frequency:50,follow:true,z:state.listener.z};
  field.frequency=Math.min(field.frequency,roomLimit);
  let active=0,iso=!!field.iso,data=null,held=null,focusHz=field.frequency,drag=null,project=null,hoverMap=null,hits=[];
  let raf=0,timer=0,preview=false,busy=false,closed=false,failure='',badSources=new Set();
  const presets=['single','pair','stacks'],byIndex=i=>i<0?state.listener:state.sources[i];
  const selected=()=>byIndex(active);
  const activeCount=()=>state.sources.filter(s=>s.enabled).length;
  function fitPoint(o,isListener=false){
    const fit=(n,lo,hi,max)=>clamp(round(lo<=hi?clamp(n,lo,hi):max/2),0,max);
    o.x=fit(o.x,isListener?0:box.left,state.w-(isListener?0:box.right),state.w);
    o.y=fit(o.y,isListener?0:box.d,state.d,state.d);
    o.z=fit(o.z,isListener?0:box.bottom,state.h-(isListener?0:box.top),state.h);
    return o;
  }
  function source(x,y,z=box.bottom){
    return fitPoint({x,y,z,enabled:true,gain:0,delay:0,invert:false});
  }
  function layout(name){
    const mid=state.w/2,sep=Math.max(box.w*.55,state.w*.255);
    const y=box.d+Math.min(.38,state.d*.06);
    state.layout=name;
    state.sources=name==='single'?[source(mid,y)]:[source(mid-sep,y),source(mid+sep,y)];
    if(name==='stacks')state.sources.push(source(mid-sep,y,box.bottom+box.h),source(mid+sep,y,box.bottom+box.h));
    active=0;
  }
  if(fresh){
    fitPoint(Object.assign(state.listener,{x:state.w/2,y:state.d*.63}),true);
    layout('pair');
  }

  const btn=(id,label,title='')=>'<button type="button" id="r9'+id+'" title="'+title+'">'+label+'</button>';
  const checkbox=(id,label,on=false,title='')=>'<label class="r9Check" title="'+title+'"><input type="checkbox" id="r9'+id+'"'+(on?' checked':'')+'>'+label+'</label>';
  const num=(id,label,value,min,max,unit='')=>'<label class="r9Num"><span>'+label+'</span><span><input id="r9'+id+'" type="number" step="'+(id==='Order'?1:'any')+'" min="'+min+'" max="'+max+'" required value="'+value+'" aria-label="'+label+' '+unit+'">'+(unit?'<small>'+unit+'</small>':'')+'</span></label>';
  const materials=['Левая','Правая','Передняя','Задняя','Пол','Потолок'];
  const panel=(name,body)=>'<div class="r9Panel '+name+'">'+body+'</div>';
  const inputNames=['X','Y','Z','Gain','Delay'];
  modal('Комната',
    '<form id="room9" autocomplete="off">'+
    '<div class="r9Controls"><div class="r9Sizes">'+num('W','Ширина X',state.w,1,50,'м')+num('D','Глубина Y',state.d,1,50,'м')+num('H','Высота Z',state.h,1,20,'м')+'</div>'+
    '<div class="r9Layouts"><div class="r9Caption">Расстановка</div><div class="r9Group">'+btn('Single','Один')+btn('Pair','Лево + право')+btn('Stacks','Стеки 2 + 2','Два короба друг на друге слева и справа')+'</div></div>'+
    '<div class="r11Tabs"><div class="r9Caption">Анализ</div><div class="r9Group">'+btn('Response','АЧХ и карта')+btn('Explore','Моды 3D','Выбрать отдельный резонанс комнаты')+'</div></div>'+
    '<div class="r9Totals"><strong id="r9Area"></strong><small id="r9Box"></small></div></div>'+
    '<div class="r9Grid">'+
    panel('r9PlanPanel','<div class="r9Line"><h3>Расстановка</h3><span id="r9Distance"></span>'+
      checkbox('Heat','Карта',field.visible,'Уровень звукового давления на горизонтальном срезе')+
      btn('ResetView','↺ Вид','Вернуть начальный ракурс 3D')+'<div class="r9Group">'+btn('Top','План')+btn('Iso','3D')+'</div></div>'+
      '<div class="r10Stage"><div class="r9Canvas"><canvas id="r9Plan" tabindex="0" aria-label="План комнаты. Стрелками перемещайте выбранный объект, Page Up и Page Down меняют высоту."></canvas>'+
      '<output id="r9Probe" hidden></output></div>'+
      '<div id="r9Scale" title="Автоматическая шкала. Красный — максимумы, синий — провалы."><b>дБ SPL</b><button type="button" id="r9LockScale" aria-pressed="false" title="Зафиксировать шкалу цветов для сравнения разных расстановок и частот">Авто</button>'+
      '<div class="r10LUT"><i id="r9LUT"></i><div id="r9Ticks"></div></div></div></div>'+
      '<div id="r9FieldBar">'+num('Frame','Частота карты',field.frequency,10,roomLimit,'Гц')+
      '<input type="range" id="r9Sweep" min="10" max="'+roomLimit+'"  step="0.1" value="'+field.frequency+'" aria-label="Частота карты, Гц">'+
      checkbox('Follow','Уровень ушей',field.follow,'Следовать высоте слушателя. Снимите отметку, чтобы задать свою высоту среза.')+
      num('Slice','Высота среза',field.z,0,state.h,'м')+btn('Refine','Уточнить','Пересчитать на более плотной сетке с выбранным порядком отражений')+'</div>'+
      '<div id="r9PhaseKey"><span><i>+</i><i>−</i> Пики в противофазе</span><span class="r11Dash">Узлы</span><span id="r9Cutoff"></span></div>'+
      '<div class="r9Tip" id="r9FieldState"></div>'+
      '<div class="r9Tip" id="r9Hint">Тяните короба и слушателя по плану. Высоту меняйте в поле Z.</div>')+
    panel('r9PlotPanel','<div class="r9Line"><h3>АЧХ у слушателя</h3><span id="r9Status"></span>'+btn('Hold','Зафиксировать','Сохранить текущую кривую для сравнения до закрытия окна')+'</div>'+
      '<div class="r9Readout"><b id="r9Freq"></b><strong id="r9Spl"></strong><span id="r9Delta"></span><span id="r9DirectValue"></span></div>'+
      '<div class="r9Canvas"><canvas id="r9Plot" tabindex="0" aria-label="Суммарный уровень в дБ SPL по частоте. Стрелки вправо и влево меняют частоту."></canvas></div>'+
      '<div class="r9Legend"><span class="r9Sum" id="r9Sum">Сумма</span>'+checkbox('Flat18','Ровная АЧХ',false,'Заменить отклик короба на 1 Па при 1 м в 2π, фаза 0°. Остаются помещение, позиции, уровни и задержки.')+checkbox('Direct','Без отражений',true)+checkbox('Individual','По коробам')+
      checkbox('Base','1 короб на 1 м',false,p.ortho27?'На оси в свободном поле, 4π. Для ровного источника 2π.':'Исходный расчёт короба в полупространстве')+'<span id="r9Frozen" hidden>Снимок</span></div>')+
    ModeUI11.panel(btn,checkbox)+
    panel('r9SourcePanel','<div class="r9Line"><div id="r9Sources"></div>'+btn('Listener','Слушатель')+btn('Add','+','Добавить короб')+btn('Remove','−','Убрать выбранный короб')+'</div>'+
      '<div class="r9Values">'+num('X','X слева',0,0,state.w,'м')+num('Y','Y от фронта',0,0,state.d,'м')+num('Z','Высота Z',0,0,state.h,'м')+
      num('Gain','Уровень',0,-60,24,'дБ')+num('Delay','Задержка',0,0,500,'мс')+'</div>'+
      '<div class="r9Switches">'+checkbox('Enabled','Включён')+checkbox('Invert','Обратить полярность')+checkbox('Equal','Общая мощность',state.equalPower,'Сохранять суммарную мощность одного короба, нормируя уровни включённых источников')+'</div>'+
      '<div class="r9Tip" id="r9Coord"></div>')+
    panel('r9AcousticPanel','<div class="r9Line">'+checkbox('Reflections','Отражения',state.reflections)+'<span id="r9Images"></span><span id="r9Decay"></span><span class="r9AlphaTitle">Поглощение α</span>'+
      '<select id="r9Surface" aria-label="Поглощение поверхностей"><option value="">Вручную</option><option value="0">Жёсткие</option><option value="1">Обычные</option><option value="2">Заглушённые</option><option value="3">Полное</option></select></div>'+
      '<div class="r9Alpha">'+materials.map((m,i)=>num('A'+i,m,state.alpha[i],0,1)).join('')+'</div>'+
      '<div class="r9AcousticBottom">'+num('Order','Порядок',state.order,0,32)+num('Speed','Звук',state.speed,300,380,'м/с')+
      '<div class="r11Time" title="Время спада на 60 дБ. Включите ввод RT60 для одинакового поглощения на всех поверхностях.">'+checkbox('UseRT','RT60',state.rt60!=null)+num('RT','RT60',state.rt60??.35,.05,20,'с')+'</div>'+
      '<div class="r9Modes"><span>Первые моды, Гц</span><div id="r9Modes"></div></div><div class="r11Rail"><span id="r9RailLabel"></span><canvas id="r9Rail" role="slider" aria-label="Выбор моды по частоте, Гц" aria-valuemin="0" aria-valuemax="300" tabindex="0" title="Выберите частоту или нажмите стрелку. Оранжевая полоса показывает оценку ширины резонанса."></canvas></div></div>')+
    '</div>'+
    '<div class="r9Foot"><div><div id="r9Warnings" role="status"></div><details id="r9Model"><summary>Точечные источники · прямоугольная комната · как читать график</summary>'+
      '<div>Все короба воспроизводят один сигнал. Сумма учитывает фазы, расстояния, задержки и полярность. «Общая мощность» распределяет мощность одного короба по включённым каналам с учётом их уровней.</div>'+
      (p.ortho27?'<div>Для АС Носова использован один ненаправленный источник с расчётным откликом на оси в свободном поле (4π). График и карта ограничены полосой расчёта АС. Собственные моды комнаты рассчитываются отдельно до 300 Гц.</div>':
      '<div>«1 короб на 1 м» показывает исходную АЧХ на оси в полупространстве (2π). Прямой звук в свободном пространстве (4π) на 1 м ниже на 6,02 дБ. Вклад отражений равен разнице уровней суммы и прямого звука. После фиксации показана разница со снимком.</div>')+
      '<div>На карте показан горизонтальный срез. Снимите отметку «Уровень ушей», чтобы задать другую высоту. Меняйте частоту на графике или ползунком и наводите курсор на карту для оценки уровня. Шкала подстраивается под срез. Нажмите «Авто» над шкалой для фиксации диапазона при сравнении, «Фикс.» для возврата к автоматической шкале. Точки между узлами сетки интерполированы, а график рассчитывается непосредственно для слушателя.</div>'+
      '<div>Во время движения карта рассчитывается на редкой сетке. После паузы она уточняется автоматически. Кнопка «Уточнить» запускает более плотную сетку с выбранным порядком отражений. На больших частотах и в крупных помещениях узкие провалы могут остаться между узлами.</div>'+
      '<div>Для каждой поверхности α задаёт долю поглощённой энергии. При 0 отражение полное, при 1 отражения нет. Профили поверхностей служат примерами. Порядок ограничивает число отражений вдоль пути. Моды даны для жёстких стен. Нажмите частоту, чтобы увидеть уровень на графике. Для просмотра отдельного резонанса выберите «Моды 3D».</div>'+
      ModeUI11.help+
      '<div>В режиме «Ровная АЧХ» опорный источник создаёт 1 Па на 1 м в полупространстве с фазой 0°. Для сравнения с мебелью откройте «Мебель и фаза». Этот расчёт не учитывает мебель, проёмы, направленность и зависимость поглощения от частоты. Габарит включает выступающую часть динамика. Для рупора габарит с горловой камерой и стенками устья оценён по внешнему контуру.</div></details></div>'+
      btn('Objects18','Мебель и фаза','Открыть волновую модель, сравнить комнату с мебелью и без неё')+btn('Cancel','Отмена')+'<button type="button" class="primary" id="r9Save">Сохранить в проект</button></div></form>');
  const root=$('room9'),el=id=>$('r9'+id),on=(id,fn)=>el(id).onclick=fn;
  const pressed=(id,b)=>el(id).setAttribute('aria-pressed',String(b));
  const fields=inputNames.map(el);
  const dialog=$('dialog'),plan=el('Plan'),plot=el('Plot');
  const enter=document.createElement('button');enter.type='button';enter.id='labEnter14';enter.textContent=p.space14?'Открыть сохранённый контур и пол':'Контур, потолок и опоры';$('modalTitle').append(enter);
  enter.onclick=()=>{if(root.reportValidity())openSpace14(state)};
  const title=el('Box');
  title.textContent='Габарит '+fmt9(box.w*1000,0)+' × '+fmt9(box.h*1000,0)+' × '+fmt9(box.d*1000,0)+' мм · '+p.name;
  title.title=title.textContent+' · Глубина корпуса '+fmt9(p.d,0)+' мм. Габарит учитывает выступающие части.';
  function setField(input,value){
    if(input!==document.activeElement||input.disabled)input.value=String(+value.toFixed(5));
  }
  function updateFields(){
    const o=selected();
    fields.forEach((f,i)=>{
      f.disabled=active<0&&i>=3;
      if(i<3)f.max=[state.w,state.d,state.h][i];
      if(f.disabled)f.value='';
      else setField(f,o[inputNames[i].toLowerCase()]);
    });
    for(const id of ['Enabled','Invert']){
      el(id).disabled=active<0;el(id).checked=!!o[id.toLowerCase()];
    }
    el('Add').disabled=state.sources.length>=8;
    el('Remove').disabled=active<0||state.sources.length<2;
    // Keep source targets alive across blur/change, especially between pointerdown and click.
    const sourceKey=state.sources.map(s=>+s.enabled).join('')+'|'+active;
    if(el('Sources').dataset.key!==sourceKey){
      el('Sources').dataset.key=sourceKey;
      el('Sources').innerHTML=state.sources.map((s,i)=>'<button type="button" class="r9Chip'+(s.enabled?'':' r9Muted')+'" style="--r9c:'+colors[i]+'" id="r9Source'+i+'" data-i="'+i+'" title="Короб '+(i+1)+(s.enabled?'':' · выключен')+'" aria-pressed="'+(active===i)+'">'+(i+1)+'</button>').join('');
    }
    pressed('Listener',active<0);
    presets.forEach((name,i)=>pressed(['Single','Pair','Stacks'][i],name===state.layout));
    pressed('Top',!iso);pressed('Iso',iso);
    const c=activeCount(),area=p.horn?p.s2:p.sd;
    el('Area').textContent=(p.horn?'Устья':'Σ Sd')+' · '+c+' × '+fmt9(area,1)+' = '+fmt9(c*area,1)+' см²';
    el('Coord').textContent=active<0?'Координаты ушей слушателя. Y растёт от передней стены к задней.':
      'Короб '+(active+1)+' · центр '+(p.bp22?'фасада':p.horn?'устья':'излучателя')+' · нижний край '+fmt9(o.z-box.bottom,2)+' м от пола';
    el('Distance').textContent=active<0?'Слушатель':'До слушателя '+fmt9(distance(o),2)+' м';
    el('Sum').textContent=state.reflections?'Сумма':'Сумма без отражений';
    el('Direct').disabled=!state.reflections;
    el('Order').disabled=!state.reflections;
    el('Surface').disabled=!state.reflections||state.rt60!=null;
    materials.forEach((_,i)=>el('A'+i).disabled=!state.reflections||state.rt60!=null);
    modesUI.sync();
    el('Save').disabled=!!root.querySelector('input:invalid')||!!failure;
    el('Hold').disabled=!held&&(!data?.rows.length||busy);
  }
  const distance=o=>Math.hypot(o.x-state.listener.x,o.y-state.listener.y,o.z-state.listener.z);
  function warnings(){
    const alerts=[],list=state.sources;
    badSources.clear();
    const eps=.00002;
    list.forEach((s,i)=>{
      if(s.x<box.left-eps||s.x+box.right>state.w+eps||s.y<box.d-eps||s.z<box.bottom-eps||s.z+box.top>state.h+eps){
        badSources.add(i);alerts.push('Короб '+(i+1)+' выходит за границы комнаты.');
      }
      for(let j=0;j<i;j++){
        const a=list[j];
        if(Math.abs(s.x-a.x)<box.w-eps&&Math.abs(s.y-a.y)<box.d-eps&&Math.abs(s.z-a.z)<box.h-eps){
          badSources.add(i);badSources.add(j);
          alerts.push('Короба '+(j+1)+' и '+(i+1)+' пересекаются.');
        }
      }
      const m=state.listener;
      if(m.x>s.x-box.left&&m.x<s.x+box.right&&m.y>s.y-box.d&&m.y<s.y&&m.z>s.z-box.bottom&&m.z<s.z+box.top){
        alerts.push('Слушатель находится внутри короба '+(i+1)+'.');
        badSources.add(i);
      }
    });
    if(failure)alerts.unshift(failure);
    const invalid=root.querySelector('input:invalid');
    if(invalid)alerts.unshift('Проверьте поле «'+invalid.getAttribute('aria-label').trim()+'». Допустимо от '+invalid.min+' до '+invalid.max+'.');
    if(data?.warnings)alerts.push(...data.warnings);
    if(p.bp22&&reference.limitHz<300)alerts.push('Выше '+Math.floor(reference.limitHz)+' Гц модель камер и портов приближённая.');
    const out=el('Warnings');
    out.classList.toggle('r9Warn',alerts.length>0);
    out.textContent=alerts.length?[...new Set(alerts)].join(' '):'Размеры и расстановка проверены';
    out.title=out.textContent;
    el('Save').disabled=!!invalid||!!failure;
  }
  function canvas(c){
    const W=c.clientWidth,H=c.clientHeight,dpr=Math.min(3,window.devicePixelRatio||1);
    const w=Math.round(W*dpr),h=Math.round(H*dpr);
    if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    const ctx=c.getContext('2d');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,W,H);
    ctx.lineJoin=ctx.lineCap='round';
    function line(pts,stroke,width=1,fill=null,dash=[]){
      ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
      if(stroke){ctx.setLineDash(dash);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();ctx.setLineDash([])}
    }
    function label(value,[x,y],size=11,color=(night?'#b0c3d8':'#516a7b'),align='center',weight=500){
      ctx.font=weight+' '+size+'px "Segoe UI",sans-serif';ctx.fillStyle=color;
      ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(value,x,y);
    }
    function circle([x,y],r,fill,stroke=null,width=1){
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
    }
    return {ctx,W,H,line,label,circle};
  }
  // A separate raster keeps the heatmap behind the draggable handles, both
  // on the top plan and in the horizontal slice of the isometric view.
  const heatCanvas=document.createElement('canvas'),heatCtx=heatCanvas.getContext('2d');
  const stops=[[28,49,121],[24,98,195],[35,164,203],[142,218,212],[251,235,153],[251,157,63],[230,79,44],[165,28,44]];
  const palette=Array.from({length:256},(_,i)=>{
    const u=i*(stops.length-1)/255,j=Math.min(stops.length-2,Math.floor(u));
    return stops[j].map((v,k)=>Math.round(v+(stops[j+1][k]-v)*(u-j)));
  });
  const scaleBar=el('LUT');
  scaleBar.style.background='linear-gradient(to top,'+stops.map(rgb=>'rgb('+rgb.join(',')+')').join(',')+')';
  let lockedScale=false,limits=null;
  el('LockScale').onclick=()=>{
    lockedScale=!lockedScale;pressed('LockScale',lockedScale);
    el('LockScale').textContent=lockedScale?'Фикс.':'Авто';
    el('LockScale').title=lockedScale?'Вернуть автоматическую шкалу':'Зафиксировать текущую шкалу цветов для сравнения';
    if(heat){paintField(heat);drawPlan()}
  };
  let heat=null,heatKey='',heatTask=null,heatTimer=0,heatSerial=0,heatFrame=0,heatOrigin=null;
  function sampleField(r,u,v){
    const x=clamp(u,0,1)*(r.cols-1),y=clamp(v,0,1)*(r.rows-1);
    const i=Math.min(r.cols-2,Math.floor(x)),j=Math.min(r.rows-2,Math.floor(y));
    const k=j*r.cols+i,m=k+r.cols,a=x-i,b=y-j,V=r.values;
    return (V[k]*(1-a)+V[k+1]*a)*(1-b)+(V[m]*(1-a)+V[m+1]*a)*b;
  }
  function paintField(result){
    if(result.empty||!Number.isFinite(result.min)){heat=null;return}
    heat=result;
    // Keep an isolated pressure null from washing out the rest of the map.
    // The end ticks explicitly indicate any values outside the colour scale.
    const vals=Array.from(result.values).filter(Number.isFinite).sort((a,b)=>a-b);
    const q=n=>vals[Math.floor((vals.length-1)*n)];
    if(!lockedScale||!limits)limits={step:clamp(Math.ceil((q(.985)-q(.025))/4),2,12),mid:Math.round((q(.985)+q(.025))/2)};
    const {step,mid}=limits,low=mid-2*step,high=mid+2*step;
    el('Ticks').innerHTML=Array.from({length:5},(_,i)=>{
      const sign=i===0&&result.max>high?'≥':i===4&&result.min<low?'≤':'';
      return '<span>'+sign+(high-i*step)+'</span>';
    }).join('');
    el('Scale').title='Диапазон по сетке '+fmt9(result.min)+' … '+fmt9(result.max)+' дБ SPL. '+(lockedScale?'Шкала зафиксирована.':'Шкала подбирается для каждого среза.');
    const W=heatCanvas.width=Math.min(384,result.cols*4),H=heatCanvas.height=Math.min(384,result.rows*4);
    const image=heatCtx.createImageData(W,H),pix=image.data;
    let idx=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const db=sampleField(result,(x+.5)/W,(y+.5)/H);
      const color=palette[clamp(Math.round(255*(db-low)/(high-low)),0,255)];
      pix[idx++]=color[0];pix[idx++]=color[1];pix[idx++]=color[2];pix[idx++]=255;
    }
    heatCtx.putImageData(image,0,0);
  }
  function drawField(ctx,P,line){
    heatOrigin=null;
    if(!field.visible||!heat)return;
    const z=heat.z,A=P(0,0,z),B=P(state.w,0,z),C=P(0,state.d,z),D=P(state.w,state.d,z);
    heatOrigin=A;
    ctx.save();
    ctx.transform(B[0]-A[0],B[1]-A[1],C[0]-A[0],C[1]-A[1],A[0],A[1]);
    ctx.globalAlpha=iso?.9:.97;ctx.imageSmoothingEnabled=true;
    ctx.drawImage(heatCanvas,0,0,1,1);
    ctx.restore();
    if(iso){
      line([A,B,D,C,A],'#203951b0',1.25);
      for(const [x,y] of [[state.w,0],[0,state.d],[state.w,state.d]])
        line([P(x,y),P(x,y,z)],(night?'#bad1e2':'#597386'),1.2,null,[3,3]);
    }
  }
  function probeField(x,y){
    const out=el('Probe');out.hidden=true;
    if(!heatOrigin||(!heat&&!state.mode)||!project||drag)return;
    const [u,v]=project(x-heatOrigin[0],y-heatOrigin[1]);
    if(u<0||u>state.w||v<0||v>state.d)return;
    out.textContent=state.mode?modesUI.probe(u,v):'≈ '+fmt9(sampleField(heat,u/state.w,v/state.d))+' дБ SPL';
    out.hidden=false;
    out.style.left=clamp(x+12,3,plan.clientWidth-out.offsetWidth-4)+'px';
    out.style.top=clamp(y-33,3,plan.clientHeight-out.offsetHeight-3)+'px';
  }
  function stopField(){
    ++heatSerial;
    clearTimeout(heatTimer);cancelAnimationFrame(heatFrame);
    heatTask?.cancel();heatTask=null;
    el('Probe').hidden=true;
    el('Refine').textContent='Уточнить';
  }
  function fieldControls(){
    field.z=field.follow?state.listener.z:Math.min(field.z,state.h);
    el('Slice').max=state.h;
    el('Slice').disabled=(state.mode?iso:!field.visible)||field.follow;
    el('Frame').disabled=el('Sweep').disabled=!!state.mode||!field.visible;
    setField(el('Slice'),field.z);setField(el('Frame'),+field.frequency.toFixed(2));
    el('Sweep').value=field.frequency;
    el('Sweep').style.setProperty('--pc',100*(field.frequency-10)/290+'%');
    el('FieldBar').hidden=state.mode?iso:!field.visible;
    el('FieldState').hidden=!!state.mode||!field.visible;
    el('Hint').hidden=!!state.mode||field.visible;
    el('Scale').hidden=!!state.mode||!field.visible||!heat;
    el('Refine').disabled=!data?.rows.length;
  }
  function mapStatus(message){
    el('FieldState').textContent=message;
  }
  function describeField(r,label){
    return label+' · '+fmt9(r.f)+' Гц · '+r.cols+'×'+r.rows+' · порядок '+r.order;
  }
  function refineField(f,manual){
    const id=heatSerial;
    const quality=manual?'Подробно':'Карта';
    const options=gridSize(manual?105:57);
    const done=result=>{
      if(closed||id!==heatSerial)return;
      heatTask=null;
      el('Refine').textContent='Уточнить';
      paintField(result);
      mapStatus(describeField(result,quality));
      fieldControls();drawPlan();
    };
    const error=e=>{
      if(closed||id!==heatSerial)return;
      heatTask=null;
      el('Refine').textContent='Уточнить';
      mapStatus('Ошибка карты. '+e.message);
    };
    const progress=r=>{
      if(closed||id!==heatSerial)return;
      const percent=Math.round(100*r.completedRows/r.rows);
      mapStatus('Уточнение '+percent+' % · '+(heat?describeField(heat,'на экране'):'расчёт'));
    };
    try{
      el('Refine').textContent=manual?'Стоп':'Уточнить';
      let finished=false;
      const task=Field10.start(reference,state,{f,z:field.z,...options,fast:false,
        onProgress:progress,onDone:r=>{finished=true;done(r)},onError:e=>{finished=true;error(e)}});
      if(!finished)heatTask=task;
    }catch(e){error(e)}
  }
  function gridSize(n){
    // Approximately square samples; both bounds include the walls.
    const step=(n-1)/Math.max(state.w,state.d);
    return {cols:Math.max(9,1+Math.round(state.w*step)),rows:Math.max(9,1+Math.round(state.d*step))};
  }
  function requestField(manual=false){
    fieldControls();
    if(state.mode){stopField();heat=null;heatKey='';return}
    if(!field.visible||!data?.rows.length||typeof Field10==='undefined'){
      stopField();heat=null;heatKey='';
      mapStatus(!data?.rows.length?'Включите хотя бы один короб.':'Карта недоступна.');
      fieldControls();return;
    }
    const f=focusHz;
    // XY motion of the listener changes the probe, not the sound field.
    const key=JSON.stringify([f,field.z,state.w,state.d,state.h,state.speed,state.sources,
      state.reflections,state.order,state.alpha,state.equalPower]);
    if(key===heatKey&&!manual)return;
    stopField();
    if(!manual){
      try{
        const order=Math.min(state.order,activeCount()>4?4:6);
        const result=Field10.compute(reference,{...state,order},{f,z:field.z,...gridSize(21),fast:true});
        paintField(result);heatKey=key;
        mapStatus(describeField(result,'Быстро'));
        fieldControls();
      }catch(e){
        heat=null;heatKey='';fieldControls();mapStatus('Ошибка карты. '+e.message);return;
      }
    }
    if(manual)refineField(f,true);
    else heatTimer=setTimeout(()=>{if(!closed)refineField(f,false)},240);
  }
  function setFrequency(f){
    focusHz=field.frequency=Math.round(clamp(f,10,roomLimit)*10)/10;
    drawPlot();fieldControls();
    if(!field.visible)return;
    cancelAnimationFrame(heatFrame);
    heatFrame=requestAnimationFrame(()=>{if(!closed){requestField();drawPlan()}});
  }
  function drawPlan(){
    const {ctx,W,H,line,label,circle}=canvas(plan);
    if(W<40||H<40)return;
    const {w,d,h,listener:m,sources:list}=state;
    const orbit=iso&&state.mode&&field.orbit;
    el('ResetView').hidden=!orbit;
    const angle=orbit?.angle||0,tilt=orbit?.tilt||.64;
    const co=Math.cos(angle),si=Math.sin(angle),k=Math.sin(tilt)/Math.sin(.64);
    const a=iso?.86*co-.70*si:1,b=iso?-.70*co-.86*si:0;
    const c=iso?(.43*co+.56*si)*k:0,e=iso?(.56*co-.43*si)*k:1,f=iso?.94*Math.cos(tilt)/Math.cos(.64):0;
    const Xn=b<=0?w:0,Yn=a>=0?d:0,Xf=w-Xn,Yf=d-Yn;
    const frontEdges=[ [Xf,Yn],[Xn,Yn],[Xn,Yf] ];
    const scale=Math.min((W-60)/(Math.abs(a)*w+Math.abs(b)*d),(H-58)/(Math.abs(c)*w+Math.abs(e)*d+f*h));
    const x0=W/2-(a*w+b*d)*scale/2,y0=H/2-(c*w+e*d-f*h)*scale/2;
    const P=(x,y,z=0)=>[x0+scale*(a*x+b*y),y0+scale*(c*x+e*y-f*z)];
    project=(dx,dy)=>[(e*dx-b*dy)/((a*e-b*c)*scale),(a*dy-c*dx)/((a*e-b*c)*scale)];
    const floor=[P(0,0),P(w,0),P(w,d),P(0,d)];
    hits=[];
    ctx.save();ctx.shadowColor='#24466620';ctx.shadowBlur=15;ctx.shadowOffsetY=4;
    line(floor,(night?'#6988a3':'#bacbd4'),2,(night?'#243343':'#fbfcfd'));ctx.restore();
    if(iso){
      line([P(Xf,0),P(Xf,d),P(Xf,d,h),P(Xf,0,h)],(night?'#607d95':'#b3c5cf'),1,(night?'#314659':'#dce7ed'));
      line([P(0,Yf),P(w,Yf),P(w,Yf,h),P(0,Yf,h)],(night?'#688398':'#bccbd4'),1,(night?'#394f61':'#e6eff3'));
      for(const [x,y] of frontEdges)line([P(x,y),P(x,y,h)],'#9fb9c6',1,null,[4,4]);
      line(frontEdges.map(([x,y])=>P(x,y,h)),'#b5c8d3',1,null,[4,4]);
    }
    const step=scale<12?5:scale<25?2:scale<45?1:.5;
    for(let i=step;i<w;i+=step)line([P(i,0),P(i,d)],Number.isInteger(i)?(night?'#3c5061':'#dce6eb'):(night?'#304456':'#edf1f4'));
    for(let i=step;i<d;i+=step)line([P(0,i),P(w,i)],Number.isInteger(i)?(night?'#3c5061':'#dce6eb'):(night?'#304456':'#edf1f4'));
    if(state.mode){
      heatOrigin=iso?null:P(0,0);
      modesUI.paint(ctx,P,iso,active,!!drag?.orbit);
    }else drawField(ctx,P,line);
    line(iso&&state.mode?frontEdges.map(([x,y])=>P(x,y)):[...floor,floor[0]],(night?'#7f9bb4':'#49606f'),iso?1.4:4);
    if(!iso){
      line([P(0,0),P(w,0)],'#258b88',4);
      label('ФРОНТ   ·   '+fmt9(w,2)+' м',[W/2,y0-14],11,teal,'center',700);
      ctx.save();ctx.translate(x0-17,H/2);ctx.rotate(-Math.PI/2);
      label(fmt9(d,2)+' м',[0,0],11,dark);ctx.restore();
      label('Тыл',[W/2,H-y0+14],11);
    }else{
      const dim=(x,y,z,t)=>{const [u,v]=P(x,y,z);label(t,[u,v+14],11,dark)};
      const pre=k=>state.mode?k+' · ':'';
      if(!orbit||Math.abs(a)*scale*w>48)dim(w/2,Yn,0,pre('X')+fmt9(w,2)+' м');
      if(!orbit||Math.abs(b)*scale*d>48)dim(Xn,d/2,0,pre('Y')+fmt9(d,2)+' м');
      const [u,v]=P(a<0?w:0,b<0?d:0,h/2);label(pre('Z')+fmt9(h,2)+' м',[u+7,v],10,dark,'left');
    }
    list.forEach((s,i)=>{
      if(!s.enabled)return;
      if(heat||state.mode)line([P(s.x,s.y,s.z),P(m.x,m.y,m.z)],'#ffffffc7',2.8,null,[5,4]);
      line([P(s.x,s.y,s.z),P(m.x,m.y,m.z)],colors[i]+(heat?'ce':'a8'),active===i?1.8:1.2,null,[5,4]);
    });
    const rgb=(i)=>badSources.has(i)?'#bc3926':list[i].enabled?colors[i]:'#86929d';
    const sorted=list.map((s,i)=>({s,i})).sort((l,r)=>a*(l.s.y-r.s.y)-b*(l.s.x-r.s.x)||l.s.z-r.s.z);
    const marks=[];
    for(const {s,i} of sorted){
      const x=s.x-box.left,y=s.y-box.d,z=s.z-box.bottom,X=x+box.w,Y=s.y,Z=z+box.h;
      const roof=[P(x,y,Z),P(X,y,Z),P(X,Y,Z),P(x,Y,Z)];
      const rim=rgb(i);
      ctx.save();
      const base=[P(x,y),P(X,y),P(X,Y),P(x,Y)];
      if(z>.01)line([...base,base[0]],'#81909a',1,null,[3,3]);
      ctx.shadowColor='#20364532';ctx.shadowBlur=6;ctx.shadowOffsetY=3;
      if(iso){
        const u=b<=0?X:x,v=a>=0?Y:y;
        const face=[P(x,v,z),P(X,v,z),P(X,v,Z),P(x,v,Z)];
        line(face,'#223246',1,'#273949');
        line([P(u,Y,z),P(u,y,z),P(u,y,Z),P(u,Y,Z)],'#182937',1,'#1c2a38');
        ctx.shadowBlur=0;ctx.shadowOffsetY=0;
        const r=Math.min(box.h*.46,box.w*.46,(p.horn?Math.sqrt(p.s2/Math.PI)*10:p.diam/2)/1000);
        const pt=P(s.x,s.y,s.z);
        if(a>.005){
        ctx.save();ctx.transform(a*scale,c*scale,0,-f*scale,pt[0],pt[1]);
        circle([0,0],r,'#15222d',rim,1.4/scale);circle([0,0],r*.7,'#405365');circle([0,0],r*.31,'#15222d');ctx.restore();
        }
      }
      line(roof,active===i?rim:'#263d50',active===i?2:1,iso?'#586b7a':'#2f4354');
      line([P(x,Y,Z),P(X,Y,Z)],rim,3);
      ctx.restore();
      const pos=P((x+X)/2,(y+Y)/2,Z);
      const overlaps=sorted.filter(({s:u})=>Math.hypot(s.x-u.x,s.y-u.y)*scale<24);
      const idx=overlaps.findIndex(v=>v.i===i);
      const offset=iso?0:(idx-(overlaps.length-1)/2)*25;
      const badge=[clamp(pos[0]+offset,13,W-13),clamp(pos[1],13,H-13)];
      marks.push({i,badge,pos,rim,footprint:roof});
    }
    const ear=P(m.x,m.y,m.z);
    if(iso){circle(P(m.x,m.y),5,'#adc7c4');line([P(m.x,m.y),ear],teal,1.3,null,[3,3])}
    marks.push({i:-1,badge:ear,pos:ear,rim:night?'#08756f':teal});
    marks.sort((l,r)=>Number(l.i===active)-Number(r.i===active));
    for(const {i,badge,pos,rim,footprint} of marks){
      hits.push({i,badge,footprint});
      if(Math.abs(pos[0]-badge[0])>7)line([pos,badge],rim,1);
      const [x,y]=badge;
      const r=i<0?14:10;
      circle(badge,r+2,'#fff');
      if(i===active)circle(badge,r+4,null,rim,1.6);
      circle(badge,r,rim);
      if(i<0){
        ctx.strokeStyle='#fff';ctx.lineWidth=1.8;ctx.beginPath();
        ctx.arc(x,y,7,Math.PI,2*Math.PI);ctx.stroke();
        line([[x-7,y],[x-7,y+4],[x-5,y+4],[x-5,y]],'#fff',1.8);
        line([[x+7,y],[x+7,y+4],[x+5,y+4],[x+5,y]],'#fff',1.8);
        if(y<H-39){
          if(heat||state.mode){ctx.fillStyle=night?'#0c182bf5':'#fffffff0';ctx.beginPath();ctx.roundRect(x-35,y+18,70,17,5);ctx.fill()}
          label('Слушатель',[x,y+26],11,night?'#52decc':teal,'center',650);
        }
      }else label(String(i+1),badge,11,'white','center',700);
    }
  }
  function drawPlot(){
    const {ctx,W,H,line,label,circle}=canvas(plot);
    if(W<100||H<70)return;
    const rows=data?.rows||[];
    el('Status').textContent=preview?'Предпросмотр':'10–'+String(roomLimit).replace('.',',')+' Гц';
    el('Images').textContent=data?.count?data.count.toLocaleString('ru-RU')+' путей':'';
    el('Frozen').hidden=!held;
    el('Hold').textContent=held?'Убрать снимок':'Зафиксировать';
    pressed('Hold',!!held);
    hoverMap=null;
    if(!rows.length){
      for(const id of ['Freq','Spl','Delta','DirectValue'])el(id).textContent='';
      label(failure?'Проверьте параметры комнаты':'Включите хотя бы один короб',[W/2,H/2],13,dark);
      return;
    }
    const l=41,r=W-17,t=12,b=H-24,log=Math.log(roomLimit/10);
    const x=f=>l+(r-l)*Math.log(f/10)/log;
    const curves=[];
    const curve=(fn,color,width,dash=[])=>curves.push({vals:rows.map(fn),color,width,dash});
    if(el('Base').checked)curve(v=>v.bpBase??(v.spl-v.db-(p.ortho27&&!el('Flat18').checked?20*Math.log10(2):0)),'#8796a2',1.45,[2,4]);
    if(el('Individual').checked)state.sources.forEach((s,i)=>{
      if(s.enabled)curve(v=>v.individual[i],colors[i],1.45);
    });
    if(state.reflections&&el('Direct').checked)curve(v=>v.direct,orange,1.8,[6,4]);
    if(held)curve(v=>held[Math.round((v.f-10)*10)], (night?'#c6a9ff':'#8059b5'),1.9,[7,3,2,3]);
    curve(v=>v.spl,teal,2.4);
    let hi=-Infinity,lo=Infinity;
    for(const g of curves)for(const y of g.vals)if(Number.isFinite(y)){hi=Math.max(hi,y);lo=Math.min(lo,y)}
    hi=Math.ceil((hi+3)/5)*5;lo=Math.floor(clamp(lo-3,hi-75,hi-35)/5)*5;
    const y=v=>b-(b-t)*(v-lo)/(hi-lo);
    const dy=(b-t)/(hi-lo)*5<24?10:5;
    for(let n=hi;n>=lo;n-=dy){
      line([[l,y(n)],[r,y(n)]],(night?'#344558':'#e1e9ed'));
      label(String(n),[l-8,y(n)],10.5,(night?'#b0c3d8':'#53697a'),'right');
    }
    for(const n of [10,15,20,25,30,40,50,60,70,80,90,100,125,150,175,200,250,300]){
      if(n>roomLimit)break;
      const major=[10,20,30,50,80,100,150,200,300].includes(n);
      line([[x(n),t],[x(n),b]],major?(night?'#3c5061':'#dce6eb'):(night?'#29394b':'#eef2f5'));
      if(major&&(W>=550||![80,150].includes(n)))label(String(n),[x(n),b+13],10.5);
    }
    ctx.save();ctx.beginPath();ctx.rect(l-1,t-1,r-l+2,b-t+2);ctx.clip();
    const points=rows.map(v=>[x(v.f),y(v.spl)]);
    const grad=ctx.createLinearGradient(0,t,0,b);grad.addColorStop(0,'#0c9d8b27');grad.addColorStop(1,'#0c9d8b03');
    line([[l,b],...points,[points[points.length-1][0],b]],null,0,grad);
    for(const g of curves)line(rows.map((v,i)=>[x(v.f),y(g.vals[i])]),g.color,g.width,null,g.dash);
    ctx.restore();
    const idx=rows.reduce((best,v,i)=>Math.abs(v.f-focusHz)<Math.abs(rows[best].f-focusHz)?i:best,0);
    const v=rows[idx],at=x(v.f);
    line([[at,t],[at,b]],(night?'#c1d9f3aa':'#46617090'),1.1,null,[3,3]);
    for(const g of curves){
      const py=y(g.vals[idx]);if(py>=t&&py<=b)circle([at,py],g.color===teal?4.7:3,g.color,'white',1.5);
    }
    if(v.spl<lo)label('↓',[at,b-5],14,teal);
    el('Freq').textContent=fmt9(v.f)+' Гц';
    el('Spl').textContent=fmt9(v.spl)+' дБ SPL';
    const delta=held?v.spl-held[Math.round((v.f-10)*10)]:v.spl-v.direct;
    el('Delta').textContent=(held?'К снимку ': 'Отражения ')+sign(delta)+' дБ';
    el('DirectValue').textContent='Прямой '+fmt9(v.direct)+' дБ';
    el('DirectValue').title=v.individual.map((db,i)=>'№ '+(i+1)+' · '+fmt9(db)+' дБ').join('  /  ');
    hoverMap={hz:px=>10*(roomLimit/10)**clamp((px-l)/(r-l),0,1),idx};
  }
  function calculate(fast=false){
    if(state.mode){
      data=null;busy=false;preview=false;failure='';
      el('Images').textContent='';
      warnings();requestField();drawPlan();return;
    }
    try{
      const selectedIndex=Math.round((focusHz-10)*10);
      const grid=fast?{rows:reference.rows.filter((_,i)=>!(i%5)||i===selectedIndex)}:reference;
      data=Room9.simulate(grid,state,fast);
      failure='';
    }catch(e){failure=e.message;data=null}
    preview=fast;
    const modes=data?.modes?.slice(0,5)||[];
    el('Modes').innerHTML=modes.map((m,i)=>'<button type="button" data-mode="'+i+'" title="Мода '+m.nx+' · '+m.ny+' · '+m.nz+'">'+fmt9(m.f)+'</button>').join('');
    busy=false;
    el('Hold').disabled=!held&&!data?.rows.length;
    warnings();drawPlot();requestField();drawPlan();
  }
  function schedule(fast=false){
    if(closed)return;
    busy=true;updateFields();warnings();
    clearTimeout(timer);cancelAnimationFrame(raf);
    raf=requestAnimationFrame(()=>{
      if(closed)return;
      calculate(fast);
      if(fast)timer=setTimeout(()=>{if(!closed)calculate(false)},150);
    });
  }
  function select(i){active=i;updateFields();drawPlan()}
  function positions(){
    state.layout='custom';
    schedule(true);
  }
  function coords(event,cv){
    const bounds=cv.getBoundingClientRect();
    return [event.clientX-bounds.left,event.clientY-bounds.top];
  }
  function hit(x,y){
    for(let j=hits.length-1;j>=0;j--){
      const {badge:[a,b],i}=hits[j];
      if(Math.hypot(x-a,y-b)<(i<0?18:14))return i;
    }
    for(let j=hits.length-1;j>=0;j--){
      const {footprint:v,i}=hits[j];if(!v)continue;
      let inside=false;
      for(let m=0,n=v.length-1;m<v.length;n=m++){
        const [u,a]=v[m],[w,b]=v[n];
        if((a>y)!==(b>y)&&x<(w-u)*(y-a)/(b-a)+u)inside=!inside;
      }
      if(inside)return i;
    }
    return null;
  }
  let rotateFrame=0;
  on('ResetView',()=>{delete field.orbit;drawPlan()});
  plan.onpointerdown=e=>{
    if(e.button!==0||drag||!project)return;
    const [x,y]=coords(e,plan),i=hit(x,y);
    if(i===null){
      if(!state.mode||!iso)return;
      drag={id:e.pointerId,x,y,orbit:true,angle:field.orbit?.angle??0,tilt:field.orbit?.tilt??.64};
    }else{
      select(i);el('Probe').hidden=true;
      const o=selected();
      drag={id:e.pointerId,x,y,ox:o.x,oy:o.y,project};
    }
    plan.setPointerCapture(e.pointerId);plan.style.cursor='grabbing';plan.focus({preventScroll:true});
  };
  plan.onpointermove=e=>{
    const [x,y]=coords(e,plan);
    if(!drag){
      const empty=hit(x,y)===null;
      plan.style.cursor=empty&&!(state.mode&&iso)?'default':'grab';
      if(empty)probeField(x,y);else el('Probe').hidden=true;
      return;
    }
    if(e.pointerId!==drag.id)return;
    if(drag.orbit){
      const theta=drag.angle-(x-drag.x)*Math.PI/Math.max(180,plan.clientWidth*.68);
      field.orbit={angle:Math.atan2(Math.sin(theta),Math.cos(theta)),tilt:clamp(drag.tilt+(y-drag.y)*.006,.2,1.34)};
      cancelAnimationFrame(rotateFrame);
      rotateFrame=requestAnimationFrame(()=>{if(!closed&&drag?.orbit)drawPlan()});
      return;
    }
    const [dx,dy]=drag.project(x-drag.x,y-drag.y),o=selected();
    o.x=drag.ox+dx;o.y=drag.oy+dy;
    fitPoint(o,active<0);
    if(active>=0)state.layout='custom';
    schedule(true);
  };
  plan.onpointerleave=()=>el('Probe').hidden=true;
  plan.onpointerup=plan.onpointercancel=plan.onlostpointercapture=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    drag=null;plan.style.cursor='grab';schedule();
  };
  plan.onkeydown=e=>{
    const keys={ArrowLeft:['x',-1],ArrowRight:['x',1],ArrowUp:['y',-1],ArrowDown:['y',1],PageUp:['z',1],PageDown:['z',-1]};
    if(!Object.hasOwn(keys,e.key))return;
    e.preventDefault();
    const [k,v]=keys[e.key],o=selected();
    o[k]+=v*(e.shiftKey?.1:.01);fitPoint(o,active<0);
    if(active>=0)state.layout='custom';
    schedule(true);
  };
  let pinHz=false;
  plot.onpointerleave=()=>pinHz=false;
  plot.onpointermove=plot.onpointerdown=e=>{
    if(!hoverMap)return;
    if(e.type==='pointerdown')pinHz=true;
    else if(pinHz&&!e.buttons)return;
    setFrequency(hoverMap.hz(coords(e,plot)[0]));
  };
  plot.onkeydown=e=>{
    if(!hoverMap||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const rows=data.rows;
    setFrequency(rows[clamp(hoverMap.idx+(e.key==='ArrowRight'?1:-1),0,rows.length-1)].f);
  };
  el('Modes').onclick=e=>{
    const i=e.target.dataset.mode;
    if(i===undefined)return;
    if(state.mode)modesUI.shortcut(+i);
    else if(data?.modes?.[i])setFrequency(data.modes[i].f);
  };
  el('Sources').onclick=e=>{if(e.target.dataset.i!==undefined)select(+e.target.dataset.i)};
  on('Listener',()=>select(-1));
  on('Top',()=>{iso=false;fieldControls();updateFields();drawPlan()});
  on('Iso',()=>{iso=true;fieldControls();updateFields();drawPlan()});
  ['Single','Pair','Stacks'].forEach((id,i)=>on(id,()=>{layout(presets[i]);schedule()}));
  on('Add',()=>{
    if(state.sources.length>=8)return;
    let pos=null;
    for(const y of [.12,.3,.5,.75,.9])for(const x of [.5,.12,.88,.36,.64]){
      const candidate=source(state.w*x,Math.max(box.d,state.d*y));
      if(!pos&&state.sources.every(s=>Math.abs(s.x-candidate.x)>=box.w||Math.abs(s.y-candidate.y)>=box.d))pos=candidate;
    }
    state.sources.push(pos||source(state.w/2,state.d*.4));
    active=state.sources.length-1;positions();
  });
  on('Remove',()=>{
    if(active<0||state.sources.length<2)return;
    state.sources.splice(active,1);active=Math.min(active,state.sources.length-1);positions();
  });
  el('Heat').onchange=e=>{
    field.visible=e.target.checked;requestField();warnings();drawPlan();
  };
  el('Follow').onchange=e=>{
    field.follow=e.target.checked;requestField();warnings();drawPlan();
  };
  el('Sweep').oninput=e=>{setFrequency(e.target.valueAsNumber);warnings()};
  el('Frame').onblur=()=>{el('Frame').value=focusHz;warnings()};
  el('Frame').oninput=e=>{
    if(e.target.validity.valid)setFrequency(e.target.valueAsNumber);
    warnings();
  };
  el('Slice').oninput=e=>{
    if(e.target.validity.valid){field.z=e.target.valueAsNumber;requestField();drawPlan()}
    warnings();
  };
  on('Refine',()=>{
    if((window.irisLanguage?.source(el('Refine'))??el('Refine').textContent)==='Стоп'){
      stopField();mapStatus(heat?describeField(heat,'Уточнение остановлено'):'Уточнение остановлено');
    }else if(root.reportValidity())requestField(true);
  });
  const absorptions=[[.04,.04,.04,.04,.03,.04],[.18,.18,.2,.26,.12,.16],[.52,.52,.52,.62,.35,.48],[1,1,1,1,1,1]];
  function alphaChoice(){
    const i=absorptions.findIndex(a=>a.every((v,j)=>v===state.alpha[j]));
    el('Surface').value=i<0?'':String(i);
  }
  el('Surface').onchange=e=>{
    if(e.target.value==='')return;
    state.alpha=absorptions[+e.target.value].slice();
    state.alpha.forEach((v,i)=>el('A'+i).value=v);schedule();
  };
  function bindNumber(id,fn){
    const input=el(id);
    const update=fast=>{
      if(!input.validity.valid){warnings();return}
      fn(input.valueAsNumber);schedule(fast);
    };
    input.oninput=()=>update(true);input.onchange=()=>update(false);
  }
  for(const id of ['W','D','H'])bindNumber(id,v=>{
    state[id.toLowerCase()]=v;
    fitPoint(state.listener,true);state.sources.forEach(o=>fitPoint(o));fieldControls();
  });
  inputNames.forEach((id,i)=>bindNumber(id,v=>{
    selected()[id.toLowerCase()]=v;
    if(i<3&&active>=0)state.layout='custom';
  }));
  materials.forEach((_,i)=>bindNumber('A'+i,v=>{state.alpha[i]=v;alphaChoice()}));
  bindNumber('Order',v=>state.order=v);bindNumber('Speed',v=>state.speed=v);
  for(const id of ['Enabled','Invert'])el(id).onchange=e=>{selected()[id.toLowerCase()]=e.target.checked;schedule()};
  el('Equal').onchange=e=>{state.equalPower=e.target.checked;schedule()};
  el('Reflections').onchange=e=>{state.reflections=e.target.checked;schedule()};
  for(const id of ['Direct','Individual','Base'])el(id).onchange=drawPlot;
  on('Hold',()=>{
    if(held)held=null;
    else{
      if(preview||busy)calculate(false);
      if(!data?.rows.length)return;
      held=data.rows.map(r=>r.spl);
    }
    drawPlot();
  });
  const source18=reference;
  el('Flat18').onchange=()=>{
   reference=el('Flat18').checked?{rows:source18.rows.map(({f})=>({f,spl:20*Math.log10(1/2e-5),phase:0}))}:source18;
   held=null;stopField();heat=null;heatKey='';schedule()
  };
  if(p.ortho27)el('Objects18').hidden=true;
  on('Objects18',()=>{if(root.reportValidity()&&!p.ortho27)openRoom18({rect:state,flat:el('Flat18').checked})});
  on('Cancel',()=>dialog.close());
  on('Save',()=>{
    if(!root.reportValidity())return;
    try{
      fieldControls();
      field.iso=iso;
      const roomState=validRoom9(state);
      replace({...p,roomState});
      if(p.roomState!==roomState)return;
      dialog.close();notify('Расстановка сохранена в проекте.');
    }catch(e){failure=e.message;warnings()}
  });
  root.onsubmit=e=>{e.preventDefault()};
  const observer=new ResizeObserver(()=>{if(!closed){drawPlan();drawPlot()}});
  observer.observe(plan);observer.observe(plot);
  dialog.addEventListener('close',()=>{
    closed=true;stopField();cancelAnimationFrame(rotateFrame);observer.disconnect();cancelAnimationFrame(raf);clearTimeout(timer);
  },{once:true});
  const modesUI=ModeUI11.mount({root,el,state,field,fmt9,sign,active:()=>active,alphaChoice,schedule,redraw:drawPlan,
    switchView:(initial,f)=>{
      if(initial)iso=true;
      if(f!=null)focusHz=field.frequency=Math.round(clamp(f,10,roomLimit)*10)/10;
      stopField();heat=null;heatKey='';hoverMap=null;pinHz=true;
      fieldControls();schedule();
    }});
  alphaChoice();updateFields();calculate();
}
/*@iris:end*/
;// Cabinet inspector. Keep input elements mounted for the geometry tools.
let boxTab10='', boxKind10='', fillExpanded10=false;
function materials10(){
 return [
 ['polyester','Синтепон • полиэфирное волокно'],
 ['polyfill','Синтетический пух'],
 ['felt','Войлок'],
 ['wool','Шерсть'],
 ['fibre','Минеральная вата'],
 ['foam','Открытоячеистый поролон'],
 ['generic','Другой материал']
 ]
}
function readFillProfiles10(v){
 if(v==null)return {};
 const bad=()=>{throw Error('Проверьте параметры заполнения короба.')};
 if(typeof v!=='object'||Array.isArray(v))bad();
 const out={};
 for(const [key,x] of Object.entries(v)){
  if(key!=='empty_1'&&!materials10().some(m=>['2','3','4'].some(n=>key===m[0]+'_'+n)))bad();
  if(!x||!Number.isFinite(x.gamma)||x.gamma<1||x.gamma>1.4||!Number.isFinite(x.qa)||x.qa<.1||x.qa>1e6)bad();
  out[key]={gamma:x.gamma,qa:x.qa}
 }
 return out
}
function fillKey10(q){return (Number(q.fill)>1?q.fillMaterial:'empty')+'_'+(Number(q.fill)||1)}
function fillChoice10(q){return ['Пусто','Пусто','Минимум','Обычно','Плотно'][Number(q.fill)||0]}
function fillDiagram10(level){
 const skin='stroke="#43657a" stroke-width="1.7" fill="none" stroke-linejoin="round"';
 const layer=['','M15 34H45V6','M15 6H45V34H15Z','M15 6H45V34H15Z'][level-1];
 let fibers='';
 for(let i=0;i<6;i++)fibers+='<path d="M16 '+(8+4.8*i)+'q4 -3 8 0t8 0t8 0t5 0" fill="none" stroke="#52aaa5" stroke-width="1"/>';
 return '<svg viewBox="0 0 54 41" width="54" height="41" aria-hidden="true"><rect x="11" y="2.5" width="38" height="35" rx="1" fill="#fafcfd"/>'+
 (level===4?'<rect x="15" y="6" width="31" height="28" fill="#bcdfda"/>'+fibers:
  layer?'<path d="'+layer+'" fill="none" stroke="#71c4b8" stroke-linecap="round" stroke-width="'+(level===3?5:3)+'"/>':'')+
 '<path d="M11 33V37.5H49V2.5H11V8M11 8V33" '+skin+'/>'+
 '<path d="M11 8L24 15V26L11 33Z" fill="#e1e9ee" stroke="#52758a" stroke-width="1.3"/><path d="M10 8L19 20.5L10 33" stroke="#1b3649" stroke-width="2" fill="#fff"/><path d="M18 18q-6 2 0 5" fill="#43657a"/><rect x="23" y="14" width="6" height="13" rx="1" fill="#1e3e52"/></svg>'
}
function cleanFoam20(v){
 if(v==null)return null;
 if(typeof v!=='object'||Array.isArray(v))throw Error('Проверьте данные оклейки.');
 const o={},ids=['left','right','back','front','top','bottom'];
 for(const [id,m] of Object.entries(v)){
  if(!ids.includes(id)||!m||!['sample','own'].includes(m.kind)||
    !['mm','phi','sigma'].every(k=>Number.isFinite(m[k]))||m.mm<1||m.mm>200||m.phi<5||m.phi>100||m.sigma<0||m.sigma>1e6)
   throw Error('Проверьте толщину, долю открытых пор и сопротивление продуванию.');
  if(m.kind==='sample'&&(m.phi!==99.5||m.sigma!==10500))throw Error('Параметры образца изменены. Выберите свой материал.');
  o[id]={kind:m.kind,mm:m.mm,phi:m.phi,sigma:m.sigma}
 }
 return Object.keys(o).length?o:null
}
function foamReveal20(){
 if(p.bp22)return;
 if(p.fold||p.horn)return;
 sheet='model';xray=true;scene.xray(true);display()
}
function openFoam20(){
 if(p.bp22)return bp22Blocked();
 if(p.fold||p.horn)return notify('Оклейка доступна для ЗЯ и фазоинвертора. Настройки остальных оформлений сохранены.');
 if($('foamDialog20'))return;
 const labels=wallNames(),keys=Object.keys(labels),profile=globalThis.irisShape29?.calc(p);
 const flat=profile&&(profile.sec||globalThis.irisShape29.planar29(p));
 const input=(key,title,start,end,step)=>'<label>'+title+'<input id="fm20'+key+'" type="number" step="'+step+'" min="'+start+'" max="'+end+'" required></label>';
 const dlg=lab18('Оклейка','Внутренние стенки',
 '<div class="i18grid"><section class="i18card"><h3>Выберите стенки</h3>'+
 '<div class="i18note">Нажмите на грань, чтобы добавить или убрать материал. Потяните модель, чтобы повернуть.</div>'+
 (profile?'<div class="i18note">'+(flat?'Учитываются наклон стенок, вырезы и листы полной толщины. Участки у острых углов могут остаться без оклейки.':'Оценка по сетке полости. Участки сгруппированы по направлению поверхности. Площадь эквивалентная, с учётом сужения слоя к центру. Для раскроя снимите шаблон.')+'</div>':'')+
 '<canvas id="fm20scene" width="840" height="508" aria-label="Выбор стенок, поворот мышью или пальцем"></canvas>'+
 '<div id="fm20walls">'+keys.map(k=>'<button data-foamwall="'+k+'">'+labels[k]+'</button>').join('')+'</div>'+
 '<div class="i18row"><button id="fm20all">Все стенки</button><button id="fm20clear">Снять всё</button></div>'+
 '<div id="fm20area" class="i18note"></div></section>'+
 '<section class="i18card"><h3 id="fm20now"></h3><div id="fm20fields">'+
 '<label>Материал<select id="fm20kind"><option value="sample">Меламиновый поролон · пример</option><option value="own">Свой пористый материал</option></select></label>'+
 input('mm','Толщина, мм',1,200,'any')+input('phi','Открытые поры, %',5,100,'any')+input('sigma','Сопротивление продуванию, Па·с/м²',0,1e6,'any')+
 '</div><div class="i18row"><button id="fm20copy">На все выбранные</button><button id="fm20off">Снять со стенки</button></div>'+
 '<div class="i18note" id="fm20note"></div><div id="fm20stat" aria-live="polite"></div>'+
 '<canvas id="fm20graph" width="820" height="266" aria-label="АЧХ без оклейки и с ней"></canvas>'+
 '<div class="i18note">Пунктир — без оклейки. Бирюзовая кривая — выбранные слои. При малой разнице линии могут совпасть.</div></section></div>'+
 '<details><summary>Как оценены потери и полезный объём</summary>'+
 '<p>Оценка для ЗЯ и ФИ при малом сигнале ниже первой осевой моды. Давление в камере однородно, каждая стенка жёсткая. При одинаковой площади и составе слоя перенос между свободными стенками даёт одинаковую АЧХ. Возбуждение пространственных мод не рассчитано.</p>'+
 '<p>Модель слоя на жёсткой подложке сочетает закон Дарси, инерцию воздуха и уравнение неразрывности. Для толщины L в м и площади A в м² открытая пористость φ равна доле доступного воздуху объёма. Вычет из Vb равен AL(1−φ). Воздух в порах учтён только в проводимости слоя Y = A·y·tanh(gL)/g, где g² = (σ + jωρ/φ)y, y = jωφ/(ρc²). Складываем проводимости всех участков и свободного воздуха. Обычное заполнение задаёт отдельные Qa и множитель объёма. Не учитывайте ту же пену дважды.</p>'+
 '<p>Каркас неподвижен, извилистость принята равной 1, модуль сжатия воздуха адиабатический. Теплообмен, частотная зависимость сопротивления, клей, сжатие и изгиб пены не учтены. Частоты Fb и Fc номинальные, рассчитаны по статическому объёму. Для ЗЯ Qtc приближённо учитывает сопротивление при Fc.</p>'+
 '<p>В углах первыми укладываются задняя стенка и фасад, затем крышка и дно. Вырезы по прямоугольным габаритам корзины, рёбер и канала. Оставлены просветы керна и свободная зона у устья длиной в диаметр или меньшую сторону щели. Дополнительные распорки, заданные только литрами, не имеют координат. Синтепон в разрезе показан условно.</p>'+
 '<p><a target="_blank" rel="noopener noreferrer" href="https://www.comsol.com/model/download/896991/models.aco.porous_absorber.pdf#page=2">COMSOL · Porous Absorber, таблица 1</a> — из образца № 31 взяты только φ и σ. Здесь применяется упрощённая модель. Для своей пены введите паспортные или измеренные значения. Перед изготовлением проверьте посадку и сравните импеданс до и после оклейки.</p></details>'+
 '<div class="i18row fm20actions"><button id="fm20cancel">Отмена</button><button id="fm20apply" class="i18primary">Применить и показать разрез</button></div>');
 dlg.id='foamDialog20';
 const el=k=>$('fm20'+k),a=el('scene'),ctx=a.getContext('2d'),faces=keys.map((id,i)=>({id,k:[2,2,0,0,1,1][i],end:i%2}));
 const layers=structuredClone(p.foam20||{}),sample={kind:'sample',mm:25,phi:99.5,sigma:10500};
 let active=Object.keys(layers)[0]||'back',draft={...(layers[active]||sample)},yaw=2.53,pitch=.38,drag=null,painted=[],current=null;
 const bare=()=>simulate(working({...p,foam20:null}));let uncoated;
 try{uncoated=bare()}catch{}
 function draw(){
  const c=Math.cos(yaw),s=Math.sin(yaw),e=Math.cos(pitch),v=Math.sin(pitch),len=profile?[p.w,p.h,p.d]:[p.w-2*p.t,p.h-2*p.t,p.d-2*p.t];
  const scale=Math.min(705/(Math.abs(c)*len[0]+Math.abs(s)*len[2]),426/(len[1]*e+Math.abs(v)*(Math.abs(s)*len[0]+Math.abs(c)*len[2])));
  const project=([x,y,z])=>[420+scale*(c*x+s*z),254+scale*(e*y+v*(s*x-c*z))];
  ctx.fillStyle='#132738';ctx.fillRect(0,0,840,508);painted=[];
  if(profile){
   // The picker and the cutaway share the same six directional regions.
   // Merge all front-facing triangles of a region before decorating it.
   const regions=new Map();
   for(const {wall:id,n,pts} of foamShape29.shell(profile,p)){
    const normal=n[0]*s*e-n[1]*v-n[2]*c*e;
    if(normal<=1e-6)continue;
    if(!regions.has(id))regions.set(id,{path:new Path2D(),x:0,y:0,a:0});
    const r=regions.get(id),corners=pts.map(([x,y,z])=>project([x-p.w/2,y-p.h/2,z-p.d/2]));
    const [X,Y]=corners[0];
    for(let i=2;i<corners.length;i++){
     const [a,b]=corners[i-1],[u,v]=corners[i],m=Math.abs((a-X)*(v-Y)-(b-Y)*(u-X));
     r.x+=m*(X+a+u)/3;r.y+=m*(Y+b+v)/3;r.a+=m
    }
    r.path.moveTo(X,Y);
    for(let i=1;i<corners.length;i++)r.path.lineTo(...corners[i]);
    r.path.closePath()
   }
   for(const {k,id} of faces){
    const r=regions.get(id);if(!r?.a)continue;
    decorate(k,id,r.path,r.x/r.a,r.y/r.a,r.a>10500)
   }
   return
  }
  for(const f of faces){
   const {k,id,end}=f,normal=[s*e,-v,-c*e][k]*(end?1:-1);if(normal<=.00001)continue;
   const corners=[[0,0],[1,0],[1,1],[0,1]].map(([u,w])=>{
    let x=[0,0,0];x[k]=end;x[(k+1)%3]=u;x[(k+2)%3]=w;return project(x.map((q,i)=>(q-.5)*len[i]))
   });
   const cx=(corners[0][0]+corners[2][0])/2,cy=(corners[0][1]+corners[2][1])/2;
   const path=new Path2D();for(const t of corners)path.lineTo(...t);path.closePath();
   decorate(k,id,path,cx,cy,normal>.23)
  }
  function decorate(k,id,path,cx,cy,show){
   ctx.fillStyle=layers[id]?['#178884','#159990','#12676f'][k]:['#586f84','#657e93','#3e546b'][k];ctx.fill(path);
   if(!profile||flat){ctx.lineWidth=active===id?6:2;ctx.strokeStyle=active===id?'#ffd090':'#96bbc5';ctx.stroke(path)}
   if(layers[id]){
    ctx.save();ctx.clip(path);ctx.fillStyle='#9bfde33e';
    for(let i=0;i<840;i+=13)for(let j=0;j<508;j+=13)ctx.fillRect(i,j,3,3);
    ctx.restore()
   }
   if(show){
    ctx.save();ctx.clip(path);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 25px Segoe UI, sans-serif';
    ctx.fillText(labels[id],cx,cy-(layers[id]?14:0));
    if(layers[id]){ctx.font='22px Segoe UI, sans-serif';ctx.fillText(n18(layers[id].mm)+' мм',cx,cy+18)}ctx.restore()
   }
   painted.push({path,id})
  }
 }
 function update(){
  draw();
  const on=!!layers[active],count=Object.keys(layers).length;
  el('now').textContent=labels[active]+(on?' · слой':' · без слоя');
  el('off').disabled=!on;el('copy').disabled=!count;
  el('note').textContent=draft.kind==='sample'?'Пример из справочного материала. Выберите свой материал для ввода свойств.':'Введите открытую пористость и удельное сопротивление материала по паспорту или замеру.';
  for(const b of dlg.querySelectorAll('[data-foamwall]')){
   const id=b.dataset.foamwall;b.setAttribute('aria-pressed',!!layers[id]);b.classList.toggle('picked',id===active);
   b.textContent=labels[id]+(layers[id]?' · '+n18(layers[id].mm)+' мм':'')
  }
  el('stat').className='i18note';el('apply').disabled=false;
  el('area').textContent='';el('graph').hidden=true;
  try{
   current=cleanFoam20(layers);
   if(!uncoated)throw Error('Сначала проверьте габариты короба и порта.');
   const x=current?simulate(working({...p,foam20:current})):uncoated,f=x.foamCalc20;
   const blocked=Object.keys(f?.faces||{}).filter(id=>!f.faces[id]);
   if(blocked.length){
    const note='Нет свободной площади. Пропущено — '+blocked.map(id=>labels[id]).join(', ')+'.';
    for(const id of blocked)delete layers[id];
    update();el('note').textContent=note;return
   }
   const fmtHz=r=>n18(r.fb||r.fc,2);
   el('area').textContent=count?(profile&&!flat?'Эквивалентная площадь с вырезами ':'Площадь с вырезами ')+n18(f.area,3)+' м². Слой занимает '+n18(f.volume,2)+' л, вытесняет '+n18(f.solid,3)+' л.':'Выберите одну или несколько стенок. Бирюзовым выделены оклеенные грани.';
   el('stat').textContent='Оценка · Vb '+n18(uncoated.net,3)+' → '+n18(x.net,3)+' л · '+(x.fb?'Fb':'Fc')+' '+fmtHz(uncoated)+' → '+fmtHz(x)+' Гц.';
   const canvas=el('graph'),g=canvas.getContext('2d'),hi=Math.min(250,x.limitHz),u=z=>86+710*Math.log(z/15)/Math.log(hi/15);
   if(!(hi>20))return;
   const rows=[uncoated,x].map(r=>r.rows.filter(z=>z.f>=15&&z.f<=hi));
   const peak=Math.ceil(Math.max(...rows.flatMap(rs=>rs.map(z=>z.spl)))/5)*5;
   el('graph').hidden=false;g.fillStyle='#132738';g.fillRect(0,0,820,266);
   const v=z=>24+(peak-z)*6.5;
   g.save();g.font='21px Segoe UI,sans-serif';g.fillStyle='#c1d9e8';
   for(let j=0;j<=30;j+=10){
    const y=v(peak-j);g.fillText(n18(peak-j),18,y+7);g.strokeStyle='#425565';g.beginPath();g.moveTo(86,y);g.lineTo(796,y);g.stroke()
   }
   for(const f of [20,30,50,80,120,200])if(f<hi)g.fillText(n18(f),u(f)-8,252);
   g.fillText('Гц',770,252);g.beginPath();g.rect(86,5,716,216);g.clip();
   for(const j of [1,0]){
    g.beginPath();g.strokeStyle=j?'#44e9ce':'#ffce94';g.lineWidth=j?5:3;g.setLineDash(j?[]:[12,10]);
    for(const z of rows[j])g.lineTo(u(z.f),v(z.spl));g.stroke()
   }
   g.restore();
  }catch(e){el('stat').textContent=e.message;el('stat').className='i18warn';el('apply').disabled=!!count}
 }
 function fields(){
  for(const key of ['mm','phi','sigma','kind'])el(key).value=draft[key];
  el('phi').disabled=el('sigma').disabled=draft.kind==='sample';update()
 }
 function toggle(id,edit=false){
  active=id;
  if(layers[id]){draft={...layers[id]};if(!edit)delete layers[id]}else layers[id]={...draft};
  fields()
 }
 for(const b of dlg.querySelectorAll('[data-foamwall]'))b.onclick=()=>toggle(b.dataset.foamwall,b.dataset.foamwall!==active);
 for(const key of ['mm','phi','sigma'])el(key).oninput=()=>{
  draft[key]=el(key).valueAsNumber;layers[active]={...draft};update()
 };
 el('kind').onchange=()=>{
  const kind=el('kind').value;
  draft=kind==='sample'?{...sample,mm:draft.mm}:{...draft,kind};layers[active]={...draft};fields()
 };
 el('copy').onclick=()=>{for(const id in layers)layers[id]={...draft};update()};
 el('all').onclick=()=>{for(const id of keys)layers[id]??={...draft};update()};
 el('clear').onclick=()=>{for(const id of keys)delete layers[id];draft={...sample};fields()};
 el('off').onclick=()=>{delete layers[active];update()};
 a.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,yaw,pitch,moved:false};a.setPointerCapture(e.pointerId)};
 a.onpointermove=e=>{if(!drag)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.abs(dx)+Math.abs(dy)<4&&!drag.moved)return;
  drag.moved=true;yaw=drag.yaw+dx/99;pitch=Math.max(-1.48,Math.min(1.48,drag.pitch+dy/99));draw()
 };
 a.onpointerup=e=>{
  if(drag&&!drag.moved){const r=a.getBoundingClientRect(),hit=painted.find(f=>ctx.isPointInPath(f.path,(e.clientX-r.left)*840/r.width,(e.clientY-r.top)*508/r.height));if(hit)toggle(hit.id)}
  drag=null
 };
 a.onpointercancel=()=>{drag=null};
 el('cancel').onclick=()=>dlg.close();
 el('apply').onclick=()=>{
  if(el('apply').disabled)return;
  const q={...p,foam20:current};replace(q);
  if(p===q){dlg.close();foamReveal20();notify(current?'Оклейка видна в разрезе. Оценка для открытых пор.':'Оклейка снята.')}
 };
 fields()
}

function filling10(){
 const code=Number(p.fill)||1,a=fillParameters({...p,fill:String(code)}),f=fillKey10(p);
 const profiles=p.fillProfiles||{},legacy=p.fill==='none';
 const guide=['Короб без звукопоглотителя.','Тонкий слой на трёх стенках, по одной из каждой противоположной пары. Начните со стенки за динамиком.','Облицовка внутренних стенок. Ориентир толщины 25–40 мм.','Рыхлое заполнение всей полости. Оставьте место для хода диффузора и вентиляции магнита.'][code-1];
 const levels=['Пусто','Минимум','Обычно','Плотно'];
 const num=(id,label,v,lo,hi)=>'<label class="field">'+label+'<div class="entry"><input type="number" step="any" id="'+id+'" value="'+v+'" min="'+lo+'" max="'+hi+'" required></div></label>';
 return '<div class="filling10"><h3>Заполнение короба</h3><div id="fillMode" role="group" aria-label="Количество наполнителя">'+levels.map((s,i)=>'<button type="button" aria-pressed="'+(code===i+1)+'" id="amount10_'+(i+1)+'" data-amount="'+(i+1)+'">'+fillDiagram10(i+1)+s+'</button>').join('')+'</div>'+
 '<p>'+guide+'</p><button class="outline full" id="fm20open">Оклейка'+(p.foam20?' · '+Object.keys(p.foam20).length+' из 6':'')+'</button><button class="outline full" id="fm20show">Показать в разрезе</button><p>Наполнитель в разрезе показан условно. Оклейка рассчитывается отдельно. Не учитывайте один слой дважды.</p>'+
 (code>1?'<label class="field">Материал<select id="fillMaterial10">'+materials10().map(([k,s])=>'<option value="'+k+'" '+(k===p.fillMaterial?'selected':'')+'>'+s+'</option>').join('')+'</select></label>':'')+
 (p.vent&&code>1?'<p class="hint10">Оставьте свободными вход и канал порта.'+(code===4?' Для первого сравнения попробуйте тонкую облицовку.':'')+'</p>':'')+
 '<div class="out10" id="fillLive10" aria-live="polite"></div>'+
 (code>1?'<button class="outline full" id="fillCompare10">Сравнить с пустым коробом</button>':'')+
 (code===1?'<label class="tick10"><input type="checkbox" id="classic10" '+(legacy?'checked':'')+'> Классический расчёт без поглощения</label>':'')+
 (p.bp22?'<p>Желаемые потери QL для каждой камеры задаются в разделе «Корпус». Настройки Qa общие. Оставьте оба входа труб свободными.</p>':legacy?'<p>Сохранён исходный режим без Qa. Снимите отметку для расчёта пустого короба по BassBox.'+(p.vent||p.activePR25?' Утечки Ql учтены.':' В ЗЯ отключены и утечки Ql.')+'</p>':
 '<p>'+(profiles[f]?'Свои коэффициенты для этого варианта.':'Коэффициенты по количеству, как в BassBox. Для разных материалов можно задать свои значения.')+'</p>')+
 '<details id="fillExtra10" '+(fillExpanded10?'open':'')+'><summary>Поглощение и утечки</summary>'+
 ((!legacy||p.vent||p.activePR25)&&!p.bp22?grid('ql')+'<p>Ql характеризует утечки корпуса. Больше Ql — меньше утечки.</p>':'')+
 (legacy?'': '<div class="grid">'+num('fillQa10','Поглощение Qa',a.qa,.1,1e6)+num('fillGain10','Объём ×',a.gamma,1,1.4)+'</div><p>Меньше Qa — больше поглощение. Множитель объёма задаёт отношение акустического объёма к чистому. Пара значений сохраняется для выбранного материала и количества в проекте.</p>'+
 '<div class="row"><button id="fillReset10" class="outline">По умолчанию</button><button id="fillApply10" class="primary">Применить</button></div>'+
 (code>1?'<button id="fillMeasure10" class="outline full">Оценить объём по двум замерам</button>':''))+
 '</details></div>'
}
function portResistance10(){
 return '<div class="loss10"><label class="tick10"><input type="checkbox" id="portFriction10" '+(p.portFriction?'checked':'')+'>Трение воздуха о стенки</label><div class="out10" id="portLive10"></div><button class="outline full" id="compareFriction10">Сравнить с каналом без трения</button><p>Rp — акустическое сопротивление порта. Показаны потери в тонком слое у стенок при малом сигнале. Шум и срыв потока на большой мощности требуют отдельной проверки.</p></div>'
}
// Velocity is the peak of the harmonic, averaged over the stated section.
// Keep the original air envelope for alarms, old exports and comparisons.
function speedLabel29(r){
 const en=document.documentElement.lang==='en';
 if(r?.gap13?.blocked)return en?'Outlet blocked':'Выход закрыт';
 if(r?.ports20)return en?'Peak · all paths':'Пик по каналам';
 const u=r&&valueAt(r,'air');
 if(r?.gap13?.active&&u>0&&valueAt(r,'airGap')>=u-1e-10)return en?'Peak · wall gap':'Пик в зазоре';
 if(p.slot)return en?'Peak · duct':'Пик по каналу';
 return en?'Peak · tube':'Пик в трубе'
}
function portGap13(r,detail=false){
 const en=document.documentElement.lang==='en',T=(ru,eng)=>en?eng:ru;
 // editor() can run just before render() on open, undo and a change of duct.
 // Do not mix the previous sweep with a new set of physical outlets.
 if(r&&!!r.ports20!==multi20(p))return '';
 if(r?.ports20){
   const b=port(),parts=[];
   if(b.parallel20?.length!==r.ports20.length||b.parallel20.some(({ref:v},i)=>{
     const u=r.ports20[i];
     return ['tubeId28','pd','ph29','pl','portWall26','px','py'].some(k=>v[k]!==u[k])||
       Bell29.inside(v)!==Bell29.inside(u)||Bell29.outside(v)!==Bell29.outside(u)
   }))return '';
   for(const [j,z] of b.parallel20.entries()){
     const tube=z.ref,G=z.shape.gap13;
     if(!G||G.invalid||G.blocked)continue;
     const u=clamp(Math.log10(freq/10)*256,0,512),i=Math.min(511,Math.floor(u));
     const speed=r.rows[i].portPeaks[j]+(r.rows[i+1].portPeaks[j]-r.rows[i].portPeaks[j])*(u-i);
     const units=T(' м/с',' m/s'),label='№'+tube.tubeId28+' · ';
     parts.push([label+T('в трубе','tube'),fmt(speed,2)+units]);
     if(Bell29.inside(tube))parts.push([label+T('у внутренней кромки','inner mouth'),fmt(speed*z.shape.a/G.outlet,2)+units]);
     if(Bell29.outside(tube))parts.push([label+T('снаружи','outer mouth'),fmt(speed*z.shape.a/z.shape.mouthOuter,2)+units]);
     if(G.active||G.clearance<Tube29.major(Bell29.mouth(tube,true)))
       parts.push([label+T('зазор ','gap ')+fmt(G.clearance,1)+T(' мм',' mm'),fmt(speed*z.shape.a/G.area,2)+units])
   }
   const caption=T('Пики по сечениям · ','Peaks by section · ')+fmt(freq,2)+T(' Гц',' Hz');
   return detail?table([caption,T('Скорость','Speed')],parts):'<strong>'+caption+'</strong>'+parts.map(([k,a])=>'<div><span>'+k+'</span><b>'+a+'</b></div>').join('')
 }
 const g=r?.gap13??port().gap13;
 if(!g)return '';
 const near=p.slot?(p.floor?p.sh:Math.min(p.sw,p.sh)):Tube29.major(Bell29.mouth(p,true));
 if(!Bell29.on(p)&&!detail&&!g.invalid&&!g.blocked&&!g.active&&g.ratio>=1&&g.clearance>=near)return '';
 const dim=(x,n,u)=>Number.isFinite(x)?fmt(x,n)+' '+u:'—';
 const mm=x=>dim(x,x!==0&&Math.abs(x)<.01?5:2,'мм'), area=x=>dim(x/100,2,'см²');
 const hz=x=>dim(x,2,'Гц'),speed=x=>dim(x,2,'м/с');
 const gapName=g.kind==='elbow'?T('Зазор за поворотом','After the bend'):T('Зазор до стенки','Wall clearance');
 const rows=[[gapName,mm(g.clearance)]];
 let note='';
 if(g.invalid){
  note='<strong class="bad">Порт пересекает стенку. Уменьшите длину.</strong>';
 }else{
  rows.push([T('Сечение канала','Throat area'),area(port().a)],[T('Проход у стенки','Wall passage'),area(g.area)]);
  if(detail)rows.push(['Доступная часть периметра',mm(g.perimeter)],['Зазор при равных площадях',mm(g.reference)],['Минимальное сечение',area(g.throat)]);
  if(g.blocked){
   note='<strong class="bad">Выход перекрыт. Расчёт как для ЗЯ.</strong>';
   rows.push(['Скорость в зазоре',speed(0)],['Резонанс Fc',hz(r?.fc)]);
  }else if(r){
   const peak=r.rows.reduce((a,b)=>a.airGap>=b.airGap?a:b);
   if(g.ratio<1)note='<strong class="warn">Зазор сужает выход порта.</strong>';
   if(detail)rows.push(['Доля площади выхода',dim(100*g.ratio,1,'%')],['Добавка к длине',mm(g.extra)]);
   const flow=valueAt(r,'airMean'),local=valueAt(r,'airGap');
   rows.push([T('Пик в ','Peak in ')+(p.slot?T('канале','duct'):T('трубе','tube'))+' · '+hz(freq),speed(flow)],
             [T('Пик в зазоре','Gap peak')+' · '+hz(freq),speed(local)]);
   if(Bell29.on(p)){
    const b=port();
    if(Bell29.outside(p))rows.push([T('Наружное устье','Outside opening')+' · '+area(b.mouthOuter),speed(flow*b.a/b.mouthOuter)]);
    if(Bell29.inside(p))rows.push([T('Внутреннее устье','Inside opening')+' · '+area(g.outlet),speed(flow*b.a/g.outlet)]);
   }
   if(g.active||detail)rows.push([T('Зазор / канал','Gap / duct'),'× '+fmt(port().a/g.area,2)]);
   rows.push([T('Макс. в зазоре · ','Max. gap · ')+hz(peak.f),speed(peak.airGap)]);
   if(detail){
    rows.push(['Fb без влияния стенки',hz(g.fb0)],['Fb с учётом зазора',hz(r.fb)]);
    if(g.active&&Number.isFinite(g.mass))rows.push(['Добавочная масса',dim(g.mass,3,'кг/м⁴')]);
    if(g.active&&g.loss>0)rows.push(['Сопротивление зазора при Fb',dim(g.loss,2,'Па·с/м³')],['Добротность зазора',dim(g.q,2,'')]);
   }else rows.push([g.active?'Fb с поправкой':'Настройка Fb',Number.isFinite(g.fb0)&&g.active?fmt(g.fb0,2)+' → '+hz(r.fb):hz(r.fb)]);
  }
 }
 const why=T('Пики синуса, усреднённые по сечению. В узком зазоре поток ускоряется локально. Меняются нагрузка и настройка. Прибавка SPL не гарантирована.','Sine peaks averaged over each section. A narrow gap accelerates flow locally and changes loading and tuning. No guaranteed SPL gain.');
 if(detail)return '<h3>Внутренний выход порта</h3>'+note+table(['Проход у стенки','Значение'],rows)+
  (g.invalid||g.blocked?'':'<p>Площадь прохода равна доступному периметру, умноженному на зазор. Показана наибольшая скорость в зазоре на частотах 10–1000 Гц. Влияние стенки на настройку оценочное. '+why+'</p>');
 return note+rows.map(([name,value])=>'<div><span>'+name+'</span><b>'+value+'</b></div>').join('')+(g.active?'<p>'+why+'</p>':'')
}
function portNote10(r){
 const gap=portGap13(r,true);
 if(r?.gap13?.blocked||r?.gap13?.invalid)return gap;
 if(!r?.portLoss?.enabled)return gap+'<p>Трение вдоль канала отключено. Потери в зазоре, утечки корпуса и поглощение рассчитываются отдельно.</p>';
 const a=r.portLoss;
 return gap+'<p><b>Сопротивление порта</b> · Rp '+fmt(r.portR,2)+' Па·с/м³ при Fb '+fmt(r.fb,2)+' Гц · Qp '+fmt(r.portQ,1)+'.'+(r.gap13?.active?' Rp включает потери в зазоре.':'')+'</p>'+
 '<p>Длина трения '+fmt(a.length,1)+' мм, без поправок торцов. Толщина вязкого слоя при Fb '+fmt(a.deltaMm,3)+' мм.'+(a.deltaMm>.1*a.minRadiusMm?' Слой велик относительно сечения, оценка приближённая.':'')+'</p>'+
 table(['Участок','L, мм','S, см²','Периметр, мм'],a.parts.map((x,i)=>[x.shared?'Общий':String(i+1),fmt(x.length),fmt(x.area/100,2),fmt(x.perimeter)]))+
 '<p>Для прямого участка Rp ≈ (L · P / S²) √(π f ρ μ). В расчёте используются метры, площадь прохода S и периметр контакта P. Потери корпуса Ql и поглощение Qa считаются отдельно.</p>'
}
function buildBoxPanel10(){
 const editor=$('editor'),els=[...editor.children].slice(1);
 const kind=p.bp22?'bp'+p.bp22.order:p.activePR25?'pi':p.fold?'line':p.horn?'horn':p.vent?'vent':'closed';
 const items=[['size','Внешние размеры','M3 4H21V20H3ZM7 4V9M12 4V7M17 4V9M3 14H7']];
 if(p.vent||p.bp22)items.push(['port','Порт','M3 4H21V20H3ZM3 14H15V8H21M9 14V20']);
 if(!p.horn&&!p.fold)items.push(['fill','Заполнение','M4 4H20V20H4ZM4 9L9 4M4 15L15 4M5 20L20 5M11 20L20 11M17 20L20 17']);
 if(p.fold||p.horn)items.push(['line',p.fold?'Канал':'Рупор',p.fold?'M3 3H21V21H3ZM3 9H15M21 15H9':'M3 9H8L21 3V21L8 15H3ZM8 9V15']);
 if(boxKind10!==kind||!items.some(([k])=>k===boxTab10))boxTab10='size';
 boxKind10=kind;
 editor.insertAdjacentHTML('beforeend','<div id="panels10"><nav id="boxNav10" aria-label="Разделы короба">'+items.map(([k,label,d])=>
 '<button id="box10_'+k+'" type="button" data-section="'+k+'" aria-controls="pane10_'+k+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>'+label+'</button>').join('')+'</nav>'+
 items.map(([k])=>'<section data-box="'+k+'" id="pane10_'+k+'"></section>').join('')+'</div>');
 for(const el of els){
  const key=el.hasAttribute('data-rog-size')||el.querySelector('#v_w,#v_x')?'size':el.id==='bpPort41'||el.querySelector('#tube')?'port':'line';
  $('pane10_'+key).append(el)
 }
 if(p.vent){
  const root=$('pane10_port'),g=root.querySelector('.portGrid');
  // Keep port length beside the elbow, then show the opening, ribs and losses.
  if(g){
   const types=root.querySelector('.portTypes');
   types.after(g);g.insertAdjacentHTML('afterend','<div class="out10" id="portGap13" hidden></div><button id="songPulse13" class="outline full" type="button" hidden></button>');
   const group=types.closest('.group'),desc=group.querySelector(':scope > p'),button=$('portOpts');
   if(desc)g.after(desc);
   const after=$('portGap13');
   if($('elbowPanel'))after.before($('elbowPanel'));
   after.after($('portVolume'));
   if($('ribCard'))$('ribCard').insertAdjacentHTML('beforebegin','<h4 class="part14">Рёбра в порту</h4>');
   button.insertAdjacentHTML('beforebegin','<h4 class="part14">Потери и настройка</h4>'+portResistance10());
  }
 }
 BoxTurn25.bind();PanelDesign29.bind();TandemView47.bind();
 if($('pane10_fill'))$('pane10_fill').innerHTML=filling10();
 for(const b of all('#boxNav10 button'))b.onclick=()=>switchPanel10(b.dataset.section);
 switchPanel10(boxTab10,false)
}

function switchPanel10(key,refresh=true){
 if(!$('pane10_'+key))return;
 if(boxTab10!==key)GuideMotion40.cancel();
 if(boxTab10!==key&&key==='port')$('bpForm41')?.resetPreview41?.();
 boxTab10=key;
 for(const el of all('#panels10>section'))el.hidden=el.dataset.box!==key;
 for(const b of all('#boxNav10 button'))b.setAttribute('aria-pressed',String(b.dataset.section===key));
 if(refresh){
  if(view.draw&&key!=='line'){view.draw=false;syncFree()}
  syncBoxStats10();display();syncTab20("box",key)
 }
}
function revealBox10(el){
 const k=el.closest('[data-box]')?.dataset.box;
 if(k)switchPanel10(k)
}


function fillCalibration10(){
 const vent=p.vent&&!result?.gap13?.blocked,key=vent?'Fb':'Fc',unit=vent?'настройку порта Fb':'резонанс головки в ЗЯ Fc';
 const field=(id,name)=>'<label class="field">'+name+'<div class="entry"><input type="number" step="any" min="0.01" required id="'+id+'"><span>Гц</span></div></label>';
 modal('Измерение заполнения','<p>Измерьте '+unit+' у одного короба до и после заполнения. Сохраните тот же динамик, монтаж, температуру'+(vent?' и размеры порта. Оставьте вход свободным.':' и уровень сигнала.')+'</p>'+
 '<div class="grid">'+field('emptyHz10',key+' без материала')+field('loadedHz10',key+' с материалом')+'</div><p>'+(vent?'Коэффициент объёма ≈ (Fb₀ / Fb₁)², если масса воздуха в порте не изменилась.':'Fs в воздухе '+fmt(p.fs,2)+' Гц. Коэффициент ≈ (Fc₀² − Fs²) / (Fc₁² − Fs²), если не изменилась подвижная масса.')+' У пустого короба предполагается коэффициент 1. Потери и присоединённая масса могут смещать оценку. Qa определяйте отдельно.</p>'+
 '<p class="note" id="gain10"></p><button class="primary full" id="acceptGain10">Подставить в поле объёма</button>');
 function preview(){
  const m=vent?0:p.fs,a=$('emptyHz10').valueAsNumber,b=$('loadedHz10').valueAsNumber;
  const g=(a*a-m*m)/(b*b-m*m);
  const ok=Number.isFinite(g)&&g>=1&&g<=1.4&&a>m&&b>m;
  $('gain10').textContent=ok?'Множитель ×'+fmt(g,4)+(result?' · ожидаемый объём '+fmt(result.net*g,2)+' л':''):'Введите обе частоты'+(vent?'':' выше Fs')+'. Для этой модели подходит множитель от 1 до 1,4.';
  $('acceptGain10').disabled=!ok;
  if(ok)$('acceptGain10').onclick=()=>{$('dialog').close();$('fillGain10').value=round(g);$('fillGain10').focus();notify('Проверьте Qa и нажмите «Применить».')}
 }
 $('emptyHz10').oninput=$('loadedHz10').oninput=preview;preview()
