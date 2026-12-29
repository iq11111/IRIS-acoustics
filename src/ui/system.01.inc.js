// A project contains one active module and one validated non-recursive peer.
// Source channels are independent. Delay and LR4 are applied only in the system graph.
function cleanDuo29(d){
 if(d==null)return null;
 const fail=()=>{throw Error('Проверьте параметры двухполосной системы.')};
 if(![0,1].includes(d.active)||!d.peer||Object.hasOwn(d.peer,'workspaceR2')||d.peer.duo29!=null||d.peer.ortho27||!Array.isArray(d.ways)||d.ways.length!==2)fail();
 const check=(v,l,h)=>{if(!Number.isFinite(v)||v<l||v>h)fail();return v};
 const ways=d.ways.map(c=>{
  let fr=null;
  if(c.fr!=null){
   if(!Array.isArray(c.fr)||c.fr.length<2||c.fr.length>16000)fail();
   fr=c.fr.map((r,j)=>{if(!Array.isArray(r)||r.length!==3||j&&r[0]<=c.fr[j-1][0])fail();return [check(r[0],10,20000),check(r[1],-240,240),check(r[2],-360000,360000)]})
  }
  return {gain:check(c.gain,-60,24),delay:check(c.delay,0,50),fx:check(c.fx,0,20000),mute:!!c.mute,flip:!!c.flip,fr}
 });
 return {active:d.active,ways,peer:validate({...d.peer,duo29:null}),mic:check(d.mic,.2,25),offset:check(d.offset,-5,5)}
}
function startPair29(){
 if(p.ortho27){notify('Вернитесь к выбору оформления, чтобы добавить модуль.');return}
 if(p.duo29)return showPair29();
 modal('Добавить другой динамик','<p>Нижний короб сохранит свои размеры и динамик. Для второй головки появится отдельный верхний короб. Начальное оформление сверху — ЗЯ, затем его можно изменить.</p><div class="grid"><button class="primary" id="duoCatalog">Из каталога</button><button class="outline" id="duoManual">Ввести параметры</button></div><p>После добавления проверьте монтажные размеры и настройте частоты раздела. Одинаковая пара в одном объёме остаётся в «Добавить динамик».</p>');
 $('duoCatalog').onclick=()=>openCatalog22(d=>loadDriver(d,true));
 $('duoManual').onclick=()=>loadDriver({name:'Верхний динамик',source:'Вручную'},true)
}
function addDuo29(q){
 const base29=structuredClone(base),W=clamp(Math.ceil(Math.max(q.diam+55,q.cut+60,154)),100,3000),D=clamp(Math.ceil(Math.max(q.driverDepth+72,W*.78)),100,3000);
 const upper={...base29,project:p.project,duo29:null,vent:false,fold:'',name:q.name,source:q.source||'Ввод',est:q.est||'',w:W,h:W,d:D,x:W/2,y:W/2,px:W*.7,py:W*.66,speed:p.speed,volts:p.volts,rs:p.rs,driverDepth:q.driverDepth,flange:q.flange,refVolume:q.refVolume,dims:q.dims,tsData:q.tsData};
 for(let k of driverKeys)upper[k]=q[k];
 upper.rated21=q.rated21||null;
 const init=()=>({fx:300,gain:0,delay:0,flip:false,mute:false,fr:null});
 const checked=validate(upper);
 if(!simulate(working(checked))?.net)throw Error('Проверьте объём верхнего короба.');
 if(p.workspaceR2)checked.workspaceR2=p.workspaceR2;
 checked.duo29={active:1,peer:{...VariantsR2.bare(p),duo29:null},ways:[init(),init()],mic:1,offset:0};
 tab='box';sheet='model';replace(checked);window.loadedProject20?.();$('dialog').close();setTimeout(()=>{if(p.duo29&&!$('dialog').open)showPair29()},0)
}
function pairData29(){
 const active={...VariantsR2.bare(p),duo29:null},peer={...p.duo29.peer,project:p.project};
 return p.duo29.active===0?[active,peer]:[peer,active]
}
function selectPair29(i){
 if(!p.duo29||i===p.duo29.active)return;
 const pair=pairData29(),n={...pair[i],...(p.workspaceR2?{workspaceR2:p.workspaceR2}:{}),duo29:{...p.duo29,active:i,peer:pair[1-i]}};
 if($('dialog').open)$('dialog').close();sheet='model';tab='box';measured=null;measure.classList.remove('on');probe29=null;
 replace(n);window.loadedProject20?.()
}
function syncDuo29(){
 let strip=$('pairStrip29');
 if(!strip){strip=document.createElement('div');strip.id='pairStrip29';document.querySelector('#top .scene').before(strip);
 strip.onclick=e=>{let b=e.target.closest('button');if(b){if(b.dataset.s!=null)selectPair29(+b.dataset.s);else showPair29()}}}
 strip.hidden=!p.duo29;if(strip.hidden)return;
 const a=pairData29();
 strip.innerHTML=a.map((t,i)=>'<button data-s="'+i+'" aria-pressed="'+(i===p.duo29.active)+'"><small>'+(i?'Верхний':'Нижний')+' · '+fmt(t.h,0)+' мм</small><b>'+esc(t.name)+'</b></button>').join('')+'<button id="bands29"><small>В сборе · '+fmt(a[0].h+a[1].h,0)+' мм</small><b>Две полосы</b></button>'
}
function pairTrace29(boxes,d){
 const line=boxes.map((q,i)=>{
  const mode=d.ways[i],f0=mode.fx,fr=mode.fr;
  const pos=(i?1:-1)*.001*(q.bp22||q.fold||q.horn?q.h/2:i?q.h-q.y:q.y);
  const x=.001*(q.bp22||q.horn||q.fold?0:q.x-q.w/2),path=Math.hypot(d.mic,d.offset-pos,x);
  let r;
  if(!fr&&!mode.mute){
   // Each module's IRIS solution omits the common axial flight time.
   const u={...q,dist:1,angle:0};
   r=solveModel(working(u),projectLine(u));
   if(!r?.rows?.length)throw Error('Проверьте геометрию модуля «'+q.name+'».')
  }
  let min=fr?.[0][0]??10,max=fr?.at(-1)[0]??Math.min(1000,r?.limitHz||1000,r?.rows?.at(-1)?.f||1000);
  const sample=f=>{
   if(mode.mute||f<min||f>max)return null;
   let db,deg;
   if(fr){
    let l=0,h=fr.length-1;
    while(h-l>1){let j=(l+h)>>1;if(fr[j][0]<=f)l=j;else h=j}
    let a=fr[l],b=fr[h],u=Math.log(f/a[0])/Math.log(b[0]/a[0]);
    db=a[1]+(b[1]-a[1])*u;deg=a[2]+(b[2]-a[2]-360*Math.round((b[2]-a[2])/360))*u
   }else{db=valueAt(r,'spl',f);deg=valueAt(r,'phase',f)}
   if(!Number.isFinite(db+deg))return null;
   const ratio=f0?f/f0:0,filter=f0?(i?ratio**4:1)/(1+ratio**4):1;
   let phase=(deg+(mode.flip?180:0))*Math.PI/180-2*Math.atan2(Math.SQRT2*ratio,1-ratio*ratio)-2*Math.PI*f*(mode.delay*.001+(path-1)/q.speed);
   const v=10**((db+mode.gain)/20)*filter/path;
   return [v*Math.cos(phase),v*Math.sin(phase)]
  };
  return {sample,min,max,path}
 });
 const db=z=>!z?null:20*Math.log10(Math.max(1e-8,Math.hypot(...z)));
 const point=f=>{
  let a=line[0].sample(f),b=line[1].sample(f),sum=null;
  if(a&&b)sum=[a[0]+b[0],a[1]+b[1]];
  else if(d.ways[0].mute)sum=b;else if(d.ways[1].mute)sum=a;
  const exact=sum&&Math.hypot(...sum)<1e-11*Math.max(1e-50,Math.hypot(...(a||[0])),Math.hypot(...(b||[0])));
  return {f,low:db(a),high:db(b),sum:exact?-Infinity:db(sum),phase:sum&&!exact?Math.atan2(sum[1],sum[0])*180/Math.PI:null}
 };
 return {line,point}
}
function showPair29(){
 if(!p.duo29)return;
 const a=pairData29(),d=structuredClone(p.duo29),H=a[0].h+a[1].h;
 const num=(id,label,v,min,max,step=1)=>'<label>'+label+'<input type="number" step="'+step+'" required id="d29'+id+'" min="'+min+'" max="'+max+'" value="'+v+'"></label>';
 modal('Два короба · согласование полос','<div id="pair29"><div class="two29"><section><canvas id="pairView29" aria-label="Сборка двух корпусов, потяните для поворота"></canvas><div class="height29">Общая высота '+fmt(H)+' мм · вращайте мышью или нажмите на корпус</div><div class="duoFields29">'+num('mic','До фасада, м',d.mic,.2,25,.1)+num('offset','От стыка по высоте, м',d.offset,-5,5,.01)+'</div><p>Габаритная схема. Передние плоскости совмещены. Посадку и вырезы проверяйте у каждого короба отдельно.</p></section><section>'+a.map((q,i)=>{
  const c=d.ways[i];
  return '<div class="way29"><div class="wayName29"><b>'+(i?'Верхний':'Нижний')+' · '+esc(q.name)+'</b><button class="outline" data-edit="'+i+'">К коробу</button></div><div class="duoFields29">'+num('fx'+i,i?'Срез по низким, Гц':'Срез по высоким, Гц',c.fx,0,20000,.1)+num('gain'+i,'Уровень, дБ',c.gain,-60,24,.1)+num('delay'+i,'Задержка, мс',c.delay,0,50,.01)+'</div><div class="row"><label><input id="d29mute'+i+'" type="checkbox" '+(c.mute?'checked':'')+'> Отключить</label><label><input id="d29flip'+i+'" type="checkbox" '+(c.flip?'checked':'')+'> Инверсия</label><button class="outline" data-fr="'+i+'"></button></div></div>'
 }).join('')+'<input id="loadFR29" type="file" accept=".frd,.txt,.dat" hidden></section></div><p id="pairNote29" role="status"></p><div id="pairGraph29"></div><div class="row" id="probePair29"><b>Проверить на частоте</b>'+num('hz','Гц',300,10,20000,'any')+'<span id="pairVal29"></span></div><details><summary>Как получить достоверную сумму</summary><p>Для полос задаются дополнительные фильтры LR4 (0 Гц отключает срез). Модель использует сигнал каждого модуля. Для измерения загрузите FRD с тремя столбцами — Гц, дБ SPL и фаза в градусах. Нужны кривые на оси на 1 м до LR4, с общей калибровкой, уровнем и временной привязкой. Кривая с замером заменяет отклик модуля до фильтра раздела. Чтобы получить сумму выше границы НЧ-модели, нужны данные обеих полос.</p><p>Суммируются комплексные давления с учётом разности пути, полярности, задержек и усиления. Точечное приближение, без взаимного рассеяния и направленности. Отсчёт высоты вверх от стыка, точка посередине ширины. Для сложных каналов принят центр корпуса. Проверьте согласование микрофоном. Настройки этого окна относятся к графику системы.</p></details><div class="row"><button id="removePair29" class="outline">Убрать верхний короб</button><div class="push"></div><button id="applyPair29" class="primary">Применить</button></div></div>');
 const root=$('pair29'),status=$('pairNote29'),get=k=>$('d29'+k),tint=['#3478cb','#078f81','#e77531'];
 $('modalContent').scrollTop=0;let model=null,fn=0;
 const read=f=>{if(!model)return;let r=model.point(f);
  $('pairVal29').innerHTML=['low','high','sum','phase'].map((k,i)=>'<span style="color:'+(tint[i]||'inherit')+'">'+['Низ','Верх','Сумма','Фаза'][i]+' <b>'+(r[k]==null?'—':r[k]===-Infinity?'−∞ дБ':fmt(r[k],1)+(i===3?'°':' дБ'))+'</b></span>').join(' · ')
 };
 function sync(){
  if(!root.isConnected)return false;
  model=null;$('pairGraph29').innerHTML='';$('pairVal29').textContent='';
  for(let n of root.querySelectorAll('input[type=number]'))if(!n.checkValidity()){status.textContent='Проверьте значение «'+n.parentNode.firstChild.textContent+'».';return false}
  for(let k of ['mic','offset'])d[k]=get(k).valueAsNumber;
  for(let i=0;i<2;i++){
   const way=d.ways[i];
   for(let k of ['fx','delay','gain'])way[k]=get(k+i).valueAsNumber;
   for(let k of ['mute','flip'])way[k]=get(k+i).checked;
   root.querySelector('[data-fr="'+i+'"]').textContent=way.fr?'Снять FRD · '+way.fr.length:'Загрузить FRD'
  }
  try{
   model=pairTrace29(a,d);
   const {point,line}=model,stop=Math.max(500,...line.map((l,i)=>d.ways[i].mute?10:l.max)),X=v=>48+825*Math.log(v/10)/Math.log(stop/10);
   const rows=Array.from({length:521},(_,i)=>point(10*(stop/10)**(i/520)));
   const hi=5*Math.ceil(Math.max(0,...rows.flatMap(r=>[r.low,r.high,r.sum].filter(Number.isFinite)))/5)+5,lo=hi-65,Y=v=>14+151*(hi-clamp(v,lo-300,hi+1))/65;
   let svg='<svg viewBox="0 0 904 198" width="100%" role="img" aria-label="Нижняя, верхняя полосы и их сумма в дБ SPL"><g font-size="12" fill="currentColor">';
   for(let v=hi;v>=lo;v-=10)svg+='<path d="M48 '+Y(v)+'H873" stroke="currentColor" opacity=".14"/><text x="7" y="'+(Y(v)+4)+'">'+v+'</text>';
   for(let f of [10,20,50,100,200,300,500,1000,2000,5000,10000,20000])if(f<=stop)svg+='<text x="'+X(f)+'" y="188" text-anchor="middle">'+(f>=1000?f/1000+'к':f)+'</text>';
   svg+='<defs><clipPath id="plotClip29"><rect x="47" y="12" width="828" height="154"/></clipPath></defs><g clip-path="url(#plotClip29)">';
   ['low','high','sum'].forEach((k,i)=>{let move=true,path='';for(let r of rows){if(r[k]==null){move=true;continue}path+=(move?'M':'L')+X(r.f).toFixed(2)+' '+Y(r[k]).toFixed(2);move=false}if(path)svg+='<path fill="none" stroke="'+tint[i]+'" stroke-width="'+(i===2?3:2)+'" d="'+path+'"/>'});
   $('pairGraph29').innerHTML=svg+'</g></g></svg>';
   $('pairGraph29').onpointerdown=e=>{let r=$('pairGraph29').getBoundingClientRect();const f=10*(stop/10)**clamp(((e.clientX-r.left)/r.width*904-48)/825,0,1);get('hz').value=f.toFixed(1);read(f)};
   status.textContent='Срез LR4 · 0 Гц выключает фильтр. '+line.map((r,i)=>(i?'Верх':'Низ')+' — '+(d.ways[i].mute?'выкл.':(d.ways[i].fr?'замер':'расчёт')+' до '+fmt(r.max,0)+' Гц')).join(' · ')+'. Сумма доступна в общей полосе.';
   read(+get('hz').value);return true
  }catch(e){status.textContent=e.message;return false}
 }
 root.oninput=e=>{if(e.target.type==='file')return;if(e.target===get('hz')){read(+e.target.value);return}cancelAnimationFrame(fn);fn=requestAnimationFrame(sync)};
 let way=0;
 root.querySelectorAll('[data-fr]').forEach(btn=>btn.onclick=()=>{way=+btn.dataset.fr;if(d.ways[way].fr){d.ways[way].fr=null;sync()}else $('loadFR29').click()});
 const picker=$('loadFR29');
 picker.onchange=async()=>{
  const f=picker.files[0];picker.value='';if(!f)return;
  try{
   if(f.size>3e6)throw Error('Файл FRD больше 3 МБ.');
   let pts=[];
   for(let s of (await f.text()).split(/\r?\n/)){
    if(!/^\s*[+.\d]/.test(s))continue;
    const [hz,db,deg]=s.trim().replace(/,/g,'.').split(/[\s;]+/).map(Number);
    if(!(hz>=10&&hz<=20000))continue;
    if(!isFinite(db)||!isFinite(deg))throw Error('Для сложения нужны Гц, дБ SPL и фаза в градусах.');
    pts.push([hz,db,deg])
   }
   pts.sort((a,b)=>a[0]-b[0]);const next=structuredClone(d);next.ways[way].fr=pts;cleanDuo29(next);d.ways[way].fr=pts;sync()
  }catch(e){status.textContent=e.message}
 };
 function save(next){
  if(!sync())return;
  $('dialog').close();if(JSON.stringify(p.duo29)!==JSON.stringify(d)){remember();p={...p,duo29:d};render()}
  if(next!=null)selectPair29(next)
 }
 root.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>save(+b.dataset.edit));
 $('applyPair29').onclick=()=>save();
 $('removePair29').onclick=()=>{if(!confirm('Снять верхний короб и оставить нижний? Действие можно отменить.'))return;$('dialog').close();tab='box';sheet='model';replace(VariantsR2.unpair({...a[0],...(p.workspaceR2?{workspaceR2:p.workspaceR2}:{})}));window.loadedProject20?.()};
 renderStack29($('pairView29'),a,save);sync()
}
function renderStack29(canvas,boxes,choose){
 const g=canvas.getContext('2d'),paint=RISCone9.create(document);
 let yaw=.43,pitch=.23,drag=null,faces=[];
 function draw(){
  if(!canvas.isConnected)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  canvas.width=w*2;canvas.height=h*2;g.setTransform(2,0,0,2,0,0);
  const c=Math.cos(yaw),s=Math.sin(yaw),l=Math.cos(pitch),m=Math.sin(pitch),H=boxes[0].h+boxes[1].h;
  const pts=boxes.map((q,i)=>{
   let top=i?0:boxes[1].h;
   return [[0,0],[q.w,0],[q.w,q.h],[0,q.h]].flatMap(([x,y])=>[[x-q.w/2,y+top,0],[x-q.w/2,y+top,q.d]])
  });
  const point=([x,y,z])=>[x*c+z*s,y*l+m*(x*s-z*c)];
  const flat=pts.flat().map(point),extent=j=>[Math.min(...flat.map(t=>t[j])),Math.max(...flat.map(t=>t[j]))];
  const [a,b]=extent(0),[u,v]=extent(1),k=Math.min((w-34)/(b-a),(h-34)/(v-u));
  const xy=t=>{let [x,y]=point(t);return [w/2+k*(x-(a+b)/2),h/2+k*(y-(u+v)/2)]};
  faces=[];for(let i of [0,1]){
   const q=boxes[i],corners=pts[i].map(xy);
   const face=(ids,col)=>{
    g.beginPath();ids.forEach((j,z)=>g[z?'lineTo':'moveTo'](...corners[j]));g.closePath();faces.push([i,ids.map(j=>corners[j])]);g.fillStyle=col;g.fill();g.strokeStyle='#483625';g.lineWidth=.85;g.stroke()
   };
   face(yaw>=0?[2,3,5,4]:[0,1,7,6],i?'#ad814e':'#a27548');face([0,2,3,1],'#efd4ad');face([0,2,4,6],i?'#e4bc88':'#d7aa77');
   g.save();g.transform(k*c,k*m*s,0,k*l,...corners[0]);g.beginPath();g.rect(0,0,q.w,q.h);g.clip();
   for(let y=2;y<q.h;y+=4){g.fillStyle='rgba(92,53,21,'+(.03+.04*Math.sin(y*.11)**2)+')';g.fillRect(0,y,q.w,1)}
   if(!q.bp22&&!q.horn){
    const drivers=Drivers29.onFace(q,'front');
    for(let o of drivers){g.save();g.translate(o.x,o.y);paint(g,{...q,mount:'flush'},q.diam/2,k,2,c,s,l,m,false);g.restore()}
    if(q.vent&&!q.slot){
     g.fillStyle='#19232c';for(let port of [q,...(q.ports20||[])]){if((port.portWall26||q.portWall26||'front')!=='front')continue;
      let x=port.px??port.x,y=port.py??port.y,r=(port.pd??port.d)/2;
      if(Number.isFinite(x+y+r)){g.beginPath();g.ellipse(x,y,r,(port.ph29??port.pd??port.d)/2,0,0,2*Math.PI);g.fill()}
     }
    }
   }else{g.fillStyle='#543f2d';g.font='bold '+Math.max(14,q.w/17)+'px sans-serif';g.textAlign='center';g.fillText(q.bp22?'БП-'+q.bp22.order:'Рупор',q.w/2,q.h/2)}
   g.restore();
  }
 }
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(drag){yaw=clamp(drag[2]+(e.clientX-drag[0])*.009,-1.45,1.45);pitch=clamp(drag[3]+(e.clientY-drag[1])*.009,.01,1.3);draw()}};
 canvas.onpointerup=e=>{
  if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){
   const {left,top}=canvas.getBoundingClientRect();
   for(let [i,pts] of faces.slice().reverse()){
    g.beginPath();pts.forEach((v,j)=>g[j?'lineTo':'moveTo'](...v));g.closePath();
    if(g.isPointInPath((e.clientX-left)*2,(e.clientY-top)*2)){choose(i);break}
   }
  }
  drag=null
 };
 canvas.onlostpointercapture=()=>drag=null;
 const ro=new ResizeObserver(draw);ro.observe(canvas);$('dialog').addEventListener('close',()=>ro.disconnect(),{once:true});draw()
}
function readOverlays29(v){
 if(v==null)return null;
 const out={};
 for(let k of ['db','spl','z'])if(v[k]!=null){
   const x=v[k],pts=x.pts;
   if(!Array.isArray(pts)||pts.length<2||pts.length>60000||pts.some((r,i)=>!Array.isArray(r)||r.length!==2||!r.every(Number.isFinite)||r[0]<10||r[0]>20000||Math.abs(r[1])>=1e6||k==='z'&&r[1]<0||i&&r[0]<pts[i-1][0]))throw Error('Проверьте замер. Допускается от 2 до 60 000 точек в полосе 10–20 000 Гц.');
   out[k]={k,pts,name:String(x.name||k).slice(0,320)}
 }
 return out
}
function syncOverlay29(){
 if(measured?.trace9)return;
 measured=p.overlays29?.[curve]||null;measure.classList.toggle('on',!!measured)
}

if(window.irisLanguage){
 window.irisLanguage.names=()=>[p?.project,p?.name,p?.duo29?.peer?.name].filter(x=>x&&x!=='Мой динамик'&&x!=='Новый проект');
 window.irisLanguage.redraw=()=>{d21LastKey=null;render()}
}
initTheme12();initDriver9();initNavigation14();initMarkers();initLab15();setupMusic19();/*@iris:car*/setupAgent19();/*@iris:end*/editor();setupDesk20();initHistory22();render();if(!p.ortho27){if(isElbow(p))showElbow();else focusWall26()}
Edition10.start();
})();
</script></body></html>
