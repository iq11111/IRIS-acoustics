const profile31=q=>stock31[q?.panel31];
const stockName31=q=>profile31(q)?.[0]||'Свои параметры';
let skinRun31=0,skinTask31=null,skinUrl31='',skinTimer31=0,skinLayer31=null,skinStatus31='',skinEnabled31=true;
function displayMaterial31(){
 const mat=profile31(p);
 if(mat&&(p.density!==mat[1]||Math.abs(p.elastic-mat[2])>.000001||Math.abs(p.eta-mat[3])>.000001||p.nu!==.3))p.panel31='custom';
 view.material=view.darkFinish31?'dark':profile31(p)?.[4]||'ply';
 view.bg=view.bgChoice==='auto'?(isDark12()?'#223240':'#a5bd9f'):view.bgChoice;
 const b=$('viewOptions');b.title=stockName31(p)+' · '+fmt(p.elastic,2)+' ГПа · '+fmt(p.density,0)+' кг/м³';
 b.setAttribute('aria-label','Материал корпуса · '+stockName31(p));
 document.documentElement.style.setProperty('--stage31',view.bg);
}
function cancelSkin31(){
 clearTimeout(skinTimer31);skinTask31?.terminate();skinTask31=null;skinRun31++;
 skinLayer31=null;skinStatus31='';
}
function computeSkin31(){
 cancelSkin31();
 if(!skinEnabled31||!p.panel31||!result||p.ortho27)return;
 if(p.flare==='rogozhin-v1'||p.bp22||DW29.on(p)||p.activePR25||p.duo29||p.shape29||p.twin21||p.ports20?.length>1||p.vent&&port()?.gap13?.blocked){
  skinStatus31='Показана базовая АЧХ. Вклад панелей для этой конфигурации не рассчитан.';return
 }
 const id=skinRun31,source=result,name=stockName31(p),ticket=projectClock2.token();
 const current=()=>id===skinRun31&&source===result&&projectClock2.current(ticket);
 skinStatus31='Вычисляю вклад стенок…';
 skinTimer31=setTimeout(()=>{
   if(!current())return;
   const fail=t=>{if(!current())return;cancelSkin31();skinStatus31='Вклад стенок не рассчитан. '+t;draw()};
   try{
    if(!skinUrl31)skinUrl31=URL.createObjectURL(new Blob([$('flexCode13').textContent,'\nself.onmessage=(',solveAssembly18.toString(),');'],{type:'text/javascript'}));
    const job=workerJob2(VariantsR2.bare(p),projectLine(p),cooling);
    const task=skinTask31=new Worker(skinUrl31);
    task.onerror=e=>{e.preventDefault();if(skinTask31!==task)return;fail(e.message||'Проверьте параметры сборки.')};
    task.onmessage=e=>{
     if(!current()||skinTask31!==task){task.terminate();return}
     if(!projectClock2.accept(ticket,e.data?.ticket))return;
     const a=e.data;
     if(a.error)return fail(a.error);
     const max=Math.min(1000,a.limit||1000,source.limitHz||1000);
     const pts=a.rows.filter(d=>d.f>=10&&d.f<=max&&Number.isFinite(d.delta)&&Number.isFinite(d.spl));
     if(pts.length<2)return fail('Нет точек в расчётной полосе.');
     task.terminate();skinTask31=null;
     const err=Math.max(...pts.map(d=>Math.abs(valueAt(source,'spl',d.f)-d.baseline)));
     if(!Number.isFinite(err)||err>1)return fail('Сигнал в расчёте сборки отличается от основного.');
     skinLayer31={pts,name,max,source};skinStatus31='';
     if(ref?.r===source)ref.layer31=skinLayer31;
     draw()
    };
    task.postMessage({ticket,jobs:[job],hz:freq})
   }catch(e){fail(e.message)}
 },210)
}
function skinLines31(k,end){
 if(!skinEnabled31||!['db','spl'].includes(k))return [];
 const lines=[];
 for(const [a,old] of [[ref?.layer31,true],[skinLayer31,false]]){
  if(!a||a.source!==(old?ref?.r:result)||old&&a===skinLayer31)continue;
  const pts=[];
  for(const d of a.pts){
    const base=k==='spl'?d.baseline:valueAt(a.source,'db',d.f);
    pts.push({f:d.f,v:base+d.delta,delta:d.delta});if(d.f>=end)break
  }
  if(pts.length>1)lines.push({name:a.name,pts,max:a.max,old,color:old?(isDark12()?'#ffd373':'#956214'):(isDark12()?'#d7adff':'#7e42b5')})
 }
 return lines;
}
function skinInfo31(k,hz,lines){
 const el=$('panelState31');if(!el)return;
 el.hidden=!['db','spl'].includes(k)||(!lines.length&&!skinStatus31);
 if(el.hidden)return;
 const items=[];
 for(const a of lines){
  const pt=a.pts.findIndex(d=>d.f>=hz);
  let reading='до '+fmt(a.max,0)+' Гц';
  if(pt>=0){
    const d=a.pts[pt],e=a.pts[Math.max(pt-1,0)],t=(hz-e.f)/(d.f-e.f||1);
    const delta=e.delta+(d.delta-e.delta)*t;
    reading=fmt(e.v+(d.v-e.v)*t,2)+' дБ · Δ '+(delta>0?'+':'')+fmt(delta,3)+' дБ'
  }
  const span=document.createElement('span');span.style.color=a.color;if(a.old)span.className='pinned31';
  span.textContent=(a.old?'База · ':'')+a.name+' со стенками · '+reading;
  span.title='Сумма с излучением панелей до '+fmt(a.max,0)+' Гц. Δ относительно жёсткого короба. Базовые кривые и файлы замеров остаются прежними.';
  items.push(span)
 }
 if(skinStatus31)items.push(document.createTextNode(skinStatus31));
 el.replaceChildren(...items)
}

function cutCentres29(q){
 if(!hasTwin21(q))return '';
 const en=document.documentElement.lang==='en';
 const names=en?{front:'Front',back:'Rear',top:'Top',bottom:'Bottom',left:'Left',right:'Right'}:PR25.names;
 // The project stores cabinet coordinates. Use the same stock offsets as
 // the SVG drill template, even if a panel is shortened by a slot.
 const rows=FrameSheets29.panels(q).flatMap(panel=>FrameSheets29.points(q,panel)
   .map(({n,x,y})=>[n,names[panel.face],fmt(x,2),fmt(y,2)])).sort((a,b)=>a[0]-b[0]);
 return '<h3>'+(en?'Driver centres on each blank':'Центры динамиков на заготовках')+'</h3>'+
   table(en?['No.','Panel','X, mm','Y, mm']:['№','Деталь','X, мм','Y, мм'],rows)
}
function parts(){
 if(Isobaric29.review(p))return '<p translate="no">'+Isobaric29.blocked()+'</p>';
 if(shape29.active(p))return shape29.panels(p,false);
 if(p.bp22)return bp22Parts(false);
 const cut=p.contour29?FrameSheets29.desc(p.contour29.cut)+' мм':p.cut?'Ø '+fmt(p.cut)+' мм':'по чертежу головки';
 const install=p.mount==='flush'?'Выборка под фланец '+(p.contour29?FrameSheets29.desc(p.contour29.frame):'Ø '+fmt(p.diam))+' мм на глубину '+fmt(p.flange)+' мм. Проверьте допуск и остаток материала.':p.mount==='rear'?'Крепление с тыльной стороны панели. Проверьте ход подвеса в вырезе.':'Крепление снаружи.';
 return basicParts()+(p.activePR25?'<h3>Пассивные излучатели · '+p.pr25.n+' шт.</h3><p>Вырез Ø '+fmt(p.pr25.cut)+' мм, фланец Ø '+fmt(p.pr25.diam)+' мм. Вытеснение на каждый '+fmt(p.pr25.disp,3)+' л. Груз на каждый '+fmt(p.pr25.add,2)+' г.</p>':'')+elbowReport(p)+'<h3>Монтаж · '+offsetLabel(p.mount)+'</h3><p>'+install+' Вырез '+cut+'. Вытеснение '+fmt(driverLitres21(p),3)+' л.'+(hasTwin21(p)?' Одинаковые вырезы × '+Drivers29.count(p)+'.':'')+'</p>'+cutCentres29(p)+
 (isPair(p)?'<p>Проставка изобарической пары · 1 шт. Толщина '+fmt(isoShell22(p))+' мм. '+isoLayoutName22(p)+'. Зазор '+fmt(p.isoGap)+' мм. Наружный контур '+(p.contour29?FrameSheets29.desc(p.contour29.frame):'Ø '+fmt(p.diam))+' мм, отверстие '+cut+'. Проверьте герметичность, зазор подвесов и размещение крепежа. Проставка не входит в площадь листа.</p>':'')+ribParts()
}
function basicParts(only=false){if(shape29.active(p))return shape29.panels(p,only);if(p.bp22)return bp22Parts(only);if(p.free&&p.fold)return newParts(only);
 const {w,h,d,t}=p,H=h-2*t,W=w-2*t,D=d-2*t,rows=[['Фасад и задняя',2,w,h],['Верх и дно',2,w,D]];
 if(p.fold){
 const side=p.walls.length%2?'Левая':'Правая';
 rows.push([side==='Левая'?'Правая':'Левая',1,D,H],[side+' · до устья',1,p.walls.at(-1).z-t/2,H]);
 p.walls.forEach((v,i)=>rows.push(['Перегородка '+(i+1),1,W-v.gap,H]));
 if(p.flare==='rogozhin-v1'){
   const a=Rogozhin3e.geometry(p).rog;
   rows.push([RogUI.cutName(a),2,a.span,H])
 }
 }else if(isElbow(p)){
   // An edge opening can shorten just one blank or leave a separate strip.
   const g=port();
   rows.length=0;
   for(const a of Elbow29.panels(p))rows.push([elbowBlankName29(a),1,a.w,a.h]);
   rows.push(['Полка порта',1,g.sw,g.shelfLen],
     [Elbow29.rotated(p)?'Доска после поворота':'Подъём Г-порта',1,g.sw,g.up])
 }else{
   rows.push(['Боковины',2,D,H]);
   if(p.vent&&p.slot&&p.pl>t){
     if(p.side22)rows.push(['Перегородка порта',1,H,p.pl-t]);
     else if(p.floor)rows.push(['Полка порта',1,p.sw,port().shelfLen]);
     else rows.push(['Верх и дно канала',2,p.sw+2*t,p.pl-t],['Стенки канала',2,p.sh,p.pl-t])
   }
 }
 if(p.vent&&p.slot&&!p.rib&&p.fins18?.length)for(const [i,r] of p.fins18.entries()){const c=Dock26.length(p)-p.t-p.sh/2,b=p.bend&&Math.min(r.z1,r.z2)<c&&Math.max(r.z1,r.z2)>c;rows.push(['Пластина '+(i+1)+' · '+fmt(r.t,1)+' мм'+(b?' · развёртка, уточнить стык':' '),1,p.sh,Math.hypot(r.z2-r.z1,r.x2-r.x1)])}
 if(p.rib&&p.vent&&p.slot)rows.push(['Ребро порта · '+fmt(p.ribT)+' мм · '+(p.ribDir==='h'?'гориз.':'верт.'),p.ribCount,p.ribH,port().ribLen]);
 if(isElbow(p)&&port().ribUp)rows.push(['Ребро подъёма · '+fmt(p.ribT)+' мм',p.ribCount,p.ribH,p.ribH+t+port().up]);
 if(only)return rows;
 return table(['Деталь · '+t+' мм','Размер, мм','Кол-во'],rows.map(([k,n,x,y])=>[k,fmt(x,1)+' × '+fmt(y,1),n]))+
 '<p>Материал без запаса '+fmt(rows.reduce((a,[k,n,x,y])=>a+n*x*y,0)/1e6,3)+' м². Стыки в торец. Проверьте пропил, крепёж и посадку.</p><p>Динамик · '+(DW29.on(p)||isElbow(p)?PR25.names[DW29.key(p)]+' · на детали X '+fmt(dw29Panel(p).x,2)+' · Y '+fmt(dw29Panel(p).y,2):'X '+fmt(p.x)+' · Y '+fmt(p.y))+' мм. '+(p.contour29?'Вырез '+FrameSheets29.desc(p.contour29.cut)+' мм.':p.cut?'Вырез Ø'+p.cut+' мм.':'Диаметр выреза не задан.')+(p.vent&&!isElbow(p)&&!multi20(p)&&!Dock26.active(p)&&!Bell29.any(p)?' Порт X '+p.px+' · Y '+p.py+' мм, '+(p.slot?p.sw+' × '+p.sh:'вырез '+Bell29.text(p,x=>fmt(x,2)))+' мм, длина '+p.pl+' мм.':'')+(p.horn?' Показан только задний корпус.':'')+'</p>'+
 (multi20(p)||Bell29.any(p)||Dock26.active(p)&&!p.slot?tubeCuts20(p):'')+
 (p.vent&&p.slot?portCutNotes(p,port()):'')+plateNote29(p)+
 (p.vent&&p.side22?'<p>Щель '+(p.side22==='left'?'слева':'справа')+' во всю внутреннюю высоту. Перегородка стоит между дном и крышкой на расстоянии '+fmt(p.sw,1)+' мм от внутренней грани боковины до ближней поверхности. Начало за фасадом.</p>':p.vent&&p.floor&&!isElbow(p)?'<p>Нижний канал использует дно и обе боковины корпуса. Вырежьте проём в фасаде по чертежу. Полка ставится встык изнутри.</p>':'')+
 (p.flare==='rogozhin-v1'?'<p translate="no">'+RogUI.cutNote(p)+'</p>':p.fold?'<p>Перегородки через одну от левой и правой стенки. Последняя входит в торец укороченной боковины. Боковое устье без дополнительной панели.</p>':'')
}
// Cabinet overlay shares complete grid solutions with the two-ended laboratory.
// The key includes physical inputs and mesh. No previous field during a drag.
const gridCache17=new Map();
function keepGrid17(k,g){
 if(gridCache17.size>=6&&!gridCache17.has(k))gridCache17.delete(gridCache17.keys().next().value);
 gridCache17.set(k,g)
}
function workerSource17(){
 return URL.createObjectURL(new Blob([jet17.toString(),'\nonmessage=e=>{try{postMessage(jet17(e.data))}catch(err){postMessage({error:err.message})}}'],{type:'text/javascript'}))
}
function gridOptions17(m,end,nodes){
 return {h:end.h/1000,r:end.r/1000,lip:end.lip,shape:end.shape,sign:end.sign,f:m.hz,peak:end.peak,nu:m.nu,nodes}
}
const layer17=(()=>{
 let tag='',ticker=0,timer=0,mode='swirl',jobs=[],url,values={},maps={},m,rev=0;
 const sides=['inner','outer'];
 const note=$('flowInfo17'),play=$('flowPlay17'),step=$('flowPhase17'),type=$('flowType17');
 let running=false;
 function halt(){
  rev++;clearTimeout(timer);clearInterval(ticker);
  jobs.forEach(w=>w.terminate());jobs=[];if(url){URL.revokeObjectURL(url);url=null}
  for(const s of sides)delete maps[s];
  tag='';values={};m=null
 }
 function paint(){
   const i=+step.value;
   if(!m)return;
   let cap=0;
   for(const g of Object.values(values))if(g.frames)for(const fr of g.frames)
      cap=Math.max(cap,mode==='swirl'?fr.maxSwirl:mode==='eddy'?fr.maxEddy/g.nu:fr.maxSpeed);
   const issues=[];
   for(const s of sides){
    const g=values[s];if(!g)continue;
    if(g.error){issues.push(g.error);continue}
    const {nx,ny,dx,x0,y0,solid}=g,frame=g.frames[(i+48+Math.round(12*m[s].phase/Math.PI))%24];
    const v=maps[s]?.canvas||document.createElement('canvas'),z=5;
    v.width=nx*z;v.height=ny*z;const c=v.getContext('2d');
    for(let j=0;j<ny;j++)for(let x=0;x<nx;x++){
      const k=j*nx+x;if(solid[k])continue;
      const val=mode==='swirl'?frame.swirl[k]*Math.sign(frame.w[k]):mode==='eddy'?frame.eddy[k]/g.nu:frame.u[k];
      const r=cap?Math.sqrt(Math.abs(val)/cap):0;
      const px=z*x,py=z*(ny-1-j);
      if(r>.055){
       c.globalAlpha=Math.min(.94,1.3*r);
       c.fillStyle=mode==='eddy'?'rgb('+(123+r*131)+','+(28+r*153)+','+(191-r*105)+')':val>=0?'#ff8b0e':'#007dda';
       c.fillRect(px,py,z,z)
      }
      if(frame.reverse[k]){
       c.globalAlpha=.55;c.fillStyle='#ff3037';c.fillRect(px,py,z,z);
       c.globalAlpha=1;c.strokeStyle='#c10021';c.lineWidth=1.6;
       const pts=[[px,py],[px+z,py],[px+z,py+z],[px,py+z]];
       [k+nx,k+1,k-nx,k-1].forEach((a,b)=>{if(!frame.reverse[a]){c.beginPath();c.moveTo(...pts[b]);c.lineTo(...pts[(b+1)%4]);c.stroke()}})
      }
    }
    const a=1000*(x0-dx*.5),b=1000*(y0-dx*.5);
    maps[s]={canvas:v,x0:a,x1:a+nx*dx*1000,y0:b,y1:b+ny*dx*1000,i:s==='inner'&&m.g.shared?0:m.i,peak:m[s].peak};
    issues.push(...g.warnings)
   }
   const ready=Object.keys(maps).length;
   note.textContent=ready?'Срез '+(m.g.split?'канала '+(m.i+1)+' ':'')+'· '+i*15+'° · '+(ready<2?'1 торец · ':'')+'красный контур — возврат'+(issues.length?' · есть ограничения':''):'Нет среза · см. «Вихри»';
   note.title=(mode==='eddy'?'Фиолетовый → жёлтый · растёт модельная вязкость. ':mode==='swirl'?'Синий и оранжевый · противоположное вращение. ':'Синий — в канал, оранжевый — наружу. ')+'Срезы показаны схематично. '+[...new Set(issues)].join(' ');
   play.disabled=step.disabled=!ready;
   scene.flowRepaint17()
 }
 function animate(){
   clearInterval(ticker);play.textContent=running?'Ⅱ':'▶';
   play.setAttribute('aria-label',running?'Приостановить':'Показать цикл потока');
   if(running&&Object.keys(maps).length)ticker=setInterval(()=>{
    if(document.hidden||document.querySelector('dialog[open]'))return;
    step.value=(+step.value+1)%24;paint()
   },140)
 }
 play.onclick=()=>{running=!running;animate()};
 step.oninput=()=>{running=false;animate();paint()};
 type.onchange=()=>{mode=type.value;paint()};
 function bind(cue){
  if(!cue){if(tag)halt();running=false;note.textContent='';play.disabled=step.disabled=true;animate();return null}
  const opts=sides.map(s=>gridOptions17(cue,cue[s])),id=JSON.stringify([opts,cue.i,cue.inner.phase,cue.g.shared,cue.g.split]);
  if(id===tag)return maps;
  halt();tag=id;m=cue;
  const n=rev;play.disabled=step.disabled=true;
  note.textContent='Расчёт срезов…';note.title='Отмечен риск по кромке. Поле пересчитывается.';
  timer=setTimeout(()=>{
   for(let j=0;j<2;j++){
    const s=sides[j],token=JSON.stringify(opts[j]);
    function done(g){
      if(n!==rev||values[s])return;
      values[s]=g;if(!g.error)keepGrid17(token,g);
      if(Object.keys(values).length===2){
       jobs.forEach(w=>w.terminate());jobs=[];
       if(url){URL.revokeObjectURL(url);url=null}
       paint();animate()
      }
    }
    if(gridCache17.has(token)){done(gridCache17.get(token));continue}
    try{
     if(!url)url=workerSource17();
     const w=new Worker(url);jobs.push(w);
     w.onmessage=e=>{w.terminate();done(e.data)};
     w.onerror=()=>done({error:'Браузер заблокировал расчёт.'});w.postMessage(opts[j])
    }catch(e){done({error:'Браузер заблокировал расчёт.'})}
   }
  },220);
  return maps
 }
 return bind
})();

let focusReturn17=null;
function leaveFocus17(){
 if(!focusReturn17)return;
 scene.setCamera({...focusReturn17,cut:xray});focusReturn17=null;
 $('flowAim17').textContent='К порту';
}
$('flowAim17').onclick=()=>{
 if(focusReturn17){leaveFocus17();display();return}
 focusReturn17=scene.getCamera();
 if(!xray&&!view.wire&&!view.exploded){riskOpenedCut17=true;xray=true;scene.xray(true)}
 const g=portGeometry(p),tall=p.slot&&!p.floor&&(!!p.side22||g.sh>g.sw);
 const f=g.bend?Elbow29.frame(p):null;
 const eye=f&&f.U.map((x,i)=>.938*x-.29*f.N[i]-.19*f.V[i]);
 const az=f?Math.atan2(eye[0],-eye[2]):tall?.92:1.28,el=f?-Math.asin(eye[1]):tall?1.14:.19;
 const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
 const canvas=$('model3d'),W=canvas.clientWidth,H=canvas.clientHeight;
 const pad=view.dims===false?16:W<400?26:34,sep=view.exploded?Math.min(p.w,p.h,p.d)*.38:0;
 const fit=RISSceneSolids.frame(p,sep,W,H,pad,RISSceneSolids.mounting(p)).base;
 const h=tall?g.sw:g.sh,depth=g.bend?f.D-p.t-g.sh/2:p.pl;
 const extent=depth+Math.min(2.5*h,depth)+Math.min(2.5*h,g.topGap);
 const zc=(depth+Math.min(2.5*h,g.topGap)-Math.min(2.5*h,depth))/2;
 const mid=f?f.point(f.px,f.py-g.up/2,zc-sep).map((x,i)=>x-[p.w,p.h,p.d][i]/2):
   [g.px-p.w/2,g.py-p.h/2,zc-p.d/2-sep];
 const span=axis=>Math.abs(axis[f.z])*extent+Math.abs(axis[f.v])*(4*h+g.up)+Math.abs(axis[f.u])*4*h;
 const want=f?Math.min(W*.78/span([ca,0,sa]),H*.72/span([se*sa,ce,-se*ca])):
   Math.min(W*.78/(extent*sa+4*h*ca),H*.72/(4*h+extent*ca*se));
 const zoom=clamp(want/fit,1.05,3),s=fit*zoom;
 if(Number.isFinite(s))scene.setCamera({az,el,zoom,panX:-s*(ca*mid[0]+sa*mid[2]),panY:-s*(ce*mid[1]+se*(sa*mid[0]-ca*mid[2]))});
 $('flowAim17').textContent='Весь короб';display()
};


let riskOn17=false,riskOpenedCut17=false;
$('riskToggle17').onclick=()=>{
  riskOn17=!riskOn17||view.resize;
  if(riskOn17){
    view.resize=false;
    riskOpenedCut17=riskOpenedCut17||(!xray&&!view.wire&&!view.exploded);
    if(riskOpenedCut17){xray=true;scene.xray(true)}
  }else if(riskOpenedCut17){
    riskOpenedCut17=false;xray=false;scene.xray(false)
  }
  display()
};
$('riskMore17').onclick=()=>openVortex17();
function syncVortexCabinet17(){
  const show=p.vent&&!p.horn&&!p.fold&&!multi20(p)&&!Dock26.active(p), button=$('riskToggle17'), strip=$('riskStrip17');
  if(!show||!riskOn17||view.resize||sheet!=='model')leaveFocus17();
  if(!show){if(riskOpenedCut17){xray=false;scene.xray(false)}riskOn17=false;riskOpenedCut17=false}
  button.hidden=!show;
  button.setAttribute('aria-pressed',String(riskOn17&&!view.resize));
  strip.hidden=!show||!riskOn17||view.resize||sheet!=='model';
  if(strip.hidden)return layer17(null);
  const cue=vortexCue17(), hz=$('riskHz17'), outer=$('riskOuter17'), inner=$('riskInner17');
  hz.textContent=cue?'Оценка риска · '+String(cue.hz).replace('.',',')+' Гц':'Нет расчёта для этого порта';
  hz.title='Цвет относится к кромке целиком. Точное место отрыва потока не вычисляется.';
  if(!cue){outer.textContent=inner.textContent='';return layer17(null)}
  const colors={risk:'#ff625a',sharp:'#ffb03f',soft:'#34e5c4',off:'#b7c5d4'};
  const description={risk:'Возможен срыв',sharp:'Кромка без плавного радиуса',soft:'Пониженный риск',off:'Нет оценки срыва'};
  const fmt=n=>String(Math.round(n*10)/10).replace('.',',');
  const label=(el,side,data)=>{
    const color=colors[data.level]||colors.off;
    el.style.setProperty('--lip17',color);
    const r=Number.isFinite(data.r)&&data.r>0&&Number.isFinite(data.st)?' · R '+fmt(data.r):'';
    const hint=el===inner&&!(xray||view.wire||view.exploded)?' · Разрез':'';
    const status=data.level==='risk'?' · возможен срыв':data.level==='soft'?' · риск ниже':'';
    el.textContent=side+r+' · '+data.text+status+hint;
    el.title=(description[data.level]||description.off)+(r?' · R '+fmt(data.r)+' мм':'')+
      (el===inner?' · Для внутренней кромки включите «Разрез».':' · Наружная кромка на фасаде.');
    return color
  };
  return {outer:label(outer,'Фасад',cue.outer),inner:label(inner,'Внутри',cue.inner),maps:layer17(cue)}
}
function display(){
 GuideMotion40.check();
 if(!p.ortho27)DriverGuides35.controls();
 displayMaterial31();if(p.ortho27)return;
 if($('builtSize29')){
   const span=shape29.calc(p)?.bounds?.span;
   $('builtSize29').textContent=span?'Габариты сборки '+span.map(x=>fmt(x,1)).join(' × ')+' мм':'Проверьте размеры заготовки.'
 }
 syncDriver21();
 if(p.bp22&&sheet!=='walls'&&sheet!=='model'&&(!result||bp22Fault(p))){sheet='model';notify('Проверьте геометрию обеих камер.')} 
 const riskCue17=syncVortexCabinet17();
 const fold=!!p.fold,model=sheet==='model';
 $('stage').hidden=$('ribbon').hidden=!model;
 $('model3d').hidden=fold;$('fold3d').hidden=!fold;$('path').hidden=!fold;
 const walls=sheet==='walls';$('wallStudio').hidden=$('wallPanel').hidden=!walls;$('editor').hidden=walls||tab==='measure';$('measurePanel14').hidden=walls||tab!=='measure';
 $('wallsTab').classList.toggle('active',walls);syncDesk20();
 $('blueprint').hidden=model||walls;
 for(let k of ['model','drawing','parts'])$(k+'Tab').classList.toggle('active',sheet===k);
 if(walls){refreshWalls();return}
 if(!model){d21Render();return}
 if(!!p.bp22!==bp29Visible){bp29Visible=!!p.bp22;xray=bp29Visible;scene.setCamera({cut:xray})}
 view.bg=view.bgChoice==='auto'?(isDark12()?'#223240':'#a5bd9f'):view.bgChoice;
 $('stage').style.background=view.bg;
 $('xray').innerHTML=fold?(view.lid?'Снять крышку':'Крышка'):'Разрез';
 $('xray').setAttribute('aria-pressed',fold?view.lid:xray);
 $('explode').setAttribute('aria-pressed',view.exploded);
 $('dims').setAttribute('aria-pressed',view.dims);
 $('path').setAttribute('aria-pressed',view.path);
 if(p.bp22){bp22Scene();return}
 if(fold)foldedScene.update(p,geometry,view);else scene.update({...p,indicate17:!!riskCue17,edgeEdit:!!(p.vent&&p.slot&&(xray||view.wire||view.exploded)&&(riskCue17||(tab==='box'&&boxTab10==='port'&&$('portFlares')?.open)))},{...view,prIndex25:prIndex25,riskCue17})
}
for(let k of ['model','drawing','parts'])$(k+'Tab').onclick=()=>{sheet=k==='parts'?'drawing':k;display();if(k==='parts')d21Jump('d21cuts')};
$('saveSvg').onclick=d21Save;

for(let [id,key] of [['dims','dims'],['explode','exploded'],['path','path']])$(id).onclick=()=>{view[key]=!view[key];if(view.exploded)view.resize=false;display()};
$('topCam').onclick=()=>activeScene().top();
$('front').onclick=()=>activeScene().front();
$('resetCam').onclick=()=>activeScene().reset();
$('xray').onclick=()=>{riskOpenedCut17=false;if(p.fold)view.lid=!view.lid;else{xray=!xray;scene.xray(xray)}display()};
function waveNote3e(r){
 const en=document.documentElement.lang==='en';
 const w=r?.wave;
 if(!w)return '';
 if(w.engine==='legacy'){
  const reason={UNPROVEN_PATH:['произвольный путь','custom path'],OTHER_TOPOLOGY:['другая схема','other topology'],
   ARRAY:['несколько головок','multiple drivers'],OTHER_WALL:['установка','mount'],SPECIAL_MOUNT:['установка','mount'],
   EXCESS_ATTENUATION:['сильное затухание','excess attenuation'],POROUS_LAYER:['облицовка','lining'],MISSING_AXIS:['нет оси','missing axis'],TAP_APPROXIMATION:['позиция у края','end position']};
  return (en?'Legacy model · ':'Прежняя модель · ')+(reason[w.reason]?.[+en]||w.reason);
 }
 const axis=w.mouth_m?.[2]===0?(en?' · front return':' · фасадный возврат'):w.axis==='traced'?(en?' · sampled path':' · ось по сетке'):'';
 const value=n=>en?n.toFixed(2):fmt(n,2);
 const cut=value(r.limitHz),tap=value(1000*w.tap_m);
 return en?'3E-1 · 1D line'+axis+'. Driver at '+tap+' mm from the closed end. Extrapolation from '+cut+' Hz.':
  '3Д-1 · одномерный канал'+axis+'. Динамик в '+tap+' мм от закрытого конца. От '+cut+' Гц — экстраполяция.';
}
function foldPage(errors){
 const r=result,g=geometry,bh=p.fold==='bh',a=Maze.target(p);
 if(g?.rog&&r&&['report','port','modes'].includes(page))return RogUI.report(p,g,r,page);
 if(page==='layout')return parts()+'<button id="print" class="outline full">Печать проекта и раскроя</button>';
 if(!g||!r)return errors||'<p>Проверьте параметры линии.</p>';
 if(g.frontR3&&['report','port'].includes(page))return FrontUIR3.report(p,g,r,page,errors);
 if(page==='report')return '<p translate="no">'+waveNote3e(r)+'</p>'+(g.axis26?'<p>По оси прямых участков · поворот '+fmt(g.bendDeg,0)+'° · изолировано '+fmt(g.isolated,2)+' л. Оценка по одномерной модели с нагрузкой устья. Местные потери в повороте не заданы.</p>':p.free?'<p>Трассировка основного прохода · сумма углов '+fmt(g.bendDeg,1)+'° · изолировано '+fmt(g.isolated,2)+' л. Путь сглажен, поэтому расчёт может отличаться от прямоугольной оси шаблона.</p>':'')+(errors||'<p class="good">Проверки геометрии и заданных пределов пройдены.</p>')+
 '<p>Внутренний объём '+fmt(g.gross,2)+' л. Перегородки занимают '+fmt(g.wood,2)+' л, динамик и распорки '+fmt(p.disp+p.brace,2)+' л. Осталось <b>'+fmt(g.net,2)+' л</b>. Зазор за магнитом '+fmt(cooling.minGap)+' мм.</p><p>Длина канала '+fmt(g.length/1000,3)+' м · c/4L = '+fmt(r.quarter,2)+' Гц · первый пик акустического импеданса '+fmt(r.lineHz,2)+' Гц. Последнее значение рассчитано с нагрузкой устья и сечениями ходов.</p>';
 if(page==='layout')return parts()+'<button id="print" class="outline full">Печать проекта и раскроя</button>';
 if(page==='port')return (g.axis26?'<p>Сечения и длины по прямолинейным участкам. Внутренний объём угловой полости из расчёта исключён. Длина линии ':p.free?'<p>Углы по сглаженной оси. Трасса с наибольшим свободным проходом. Местные потери в поворотах не оценены.</p>':'<p>Цель '+fmt(p.goal)+' Гц · стартовая длина '+fmt(a.length/1000,3)+' м · фактически ')+fmt(g.length/1000,3)+' м. '+(bh?'Камера '+fmt(g.chamber,2)+' л.':'Точка подключения '+fmt(g.tap)+' мм от глухого конца.')+'</p>'+
 table(['Участок','Длина, мм','Сечение, см²',p.free?'Угол, °':'Доля Sd'],g.segments.map((v,i)=>[v.name,fmt(v.len),fmt(v.area),p.free?fmt(v.turnDeg,1):fmt(v.area/p.sd,2)]))+
 '<p>Длины по оси канала. '+(g.tap29?'Точка подключения в '+fmt(g.tap,1)+' мм от закрытого конца. Вытеснение учитывается в эффективных сечениях. ':'Вытеснение учитывается в сечении канала. ')+'Устье открыто '+((p.free?p.exitSide==='left':p.walls.length%2)?'слева':'справа')+'.</p>';
 if(page==='technical')return (DW29.side(p)?'<p>Боковой динамик. В сумме учитывается разность путей. Затенение корпусом, дифракция и поперечные моды не учтены.</p>':'')+'<p>Путь до диффузора '+fmt(r.rDriver,3)+' м · до устья '+fmt(r.rPort,3)+' м. Верхняя оценочная граница одномерного расчёта '+fmt(r.limitHz,0)+' Гц. Опорная полка '+fmt(r.refSpl,2)+' дБ SPL.</p><p>Qts '+fmt(r.qts,3)+' · Mms '+fmt(r.mms)+' г · BL '+fmt(r.bl,2)+' Тл·м. Скорость звука '+fmt(p.speed,2)+' м/с.</p><button class="outline full" id="foldHelp">Как работает расчёт</button>';
 if(page==='modes')return '<p>Нечётные гармоники прямой однородной линии длиной '+fmt(g.length/1000,3)+' м. Реальные резонансы ищите на кривой «Нагрузка линии».</p>'+table(['Порядок','Частота, Гц'],[1,3,5,7,9].map(n=>[n,fmt(n*r.quarter,2)]));
 return ''
}
function explainFold(){
 modal('ЧВ и складной рупор','<p>Переключите модель на «Сверху» для точной расстановки. Тяните номер перегородки по глубине и перетащите её свободный торец для изменения длины. Панели идут поперёк корпуса и опираются по очереди на левую и правую стенки. Можно поставить от 1 до 7 панелей.</p><p>Частота и множитель Sd задают цель. «Построить по цели» заменяет ручную раскладку после просмотра новых размеров. Для размеров ЧВ использован ориентир <a target="_blank" rel="noopener" href="https://doctorbass.ru/znaniya/calculators/kalkulyator-chv/">Doctor BASS</a> — c/(4f) и множители 0,85 или 1,15 для переменного сечения. Поправки относятся только к начальному подбору.</p><p>В ЧВ динамик подключён к первому ходу по координате X. У обратного рупора первый ход образует камеру, за которой идёт ступенчатый канал. Его начальная длина по четверти волны — ориентир. При перетаскивании пересчитываются матрицы участков, акустическая нагрузка, ход динамика и комплексная сумма излучения динамика и устья. <a target="_blank" rel="noopener" href="https://www.quarter-wave.com/Horns/TL_and_BLH_Physics.pdf">Модель линии и обратного рупора</a>.</p><p>Первый пик нагрузки, четверть волны и максимум SPL могут не совпадать. Используются прямоугольные повороты по средней линии и круглое устье равной площади для излучения. Не учитываются отражения от комнаты, преграда корпуса, местные потери в поворотах, высшие моды и нелинейные искажения. Проверяйте настройку измерениями.</p><p>Для сравнения с <a target="_blank" rel="noopener" href="https://subbox.pro/ru/design/">SubBox</a> выберите вариант 0,98 D в подборе круглого порта. Это воспроизведение открытых результатов. Толщина трубы и вытеснение в IRIS рассчитываются отдельно.</p><button class="full" id="commonHelp">Общее управление</button>');
 $('commonHelp').onclick=()=>help(true)
}

// Separate the estimated 1/4 wave cut length from a fit to the first impedance peak.
function tuneLinePeak(){
 const {t,diam,x,goal,walls}=p;
 const minW=Math.ceil(Math.max(100,2*t+diam+8,x+diam/2+t,2*t+Math.max(...walls.map((b,i)=>Math.max(b.gap+10,b.gap+(walls[i-1]?.gap||0)+6))),x+t+walls[0].gap/2+2));
 let best=null,lo=minW,hi=3000;
 function sample(w){
  try{
   const q={...p,w:Math.round(w*10)/10},g=projectLine(q),r=simulateLine(working(q),g);
   if(!Number.isFinite(r.lineHz))return null;
   const diff=r.lineHz-goal;
   if(!best||Math.abs(diff)<Math.abs(best.diff))best={q,g,r,diff};
   return diff
  }catch{return null}
 }
 if(minW<=hi){
 sample(p.w>=minW?p.w:minW);
 let prev=null,prevW=lo;
 for(let j=0;j<=16;j++){
  const w=minW*Math.pow(3000/minW,j/16),diff=sample(w);
  if(diff!==null&&prev!==null&&prev*diff<=0){
   lo=prevW;hi=w;
   for(let n=0;n<14&&hi-lo>.08;n++){
    const mid=(lo+hi)/2,dm=sample(mid);if(dm===null)break;
    if(dm*prev>0)lo=mid;else hi=mid
   }
   if(best&&Math.abs(best.diff)<.02)break
  }
  prev=diff;prevW=w
 }
 }
 if(!best||Math.abs(best.diff)>.12){notify('Не удалось получить пик '+fmt(goal)+' Гц при этих зазорах. Попробуйте другую раскладку.');return}
 const {q,g,r}=best;
 modal('Подстройка по нагрузке','<p>Меняется ширина корпуса и длина перегородок. Позиции по глубине и торцевые зазоры сохраняются.</p>'+table(['Параметр','Было','Будет'],[['Ширина, мм',fmt(p.w),fmt(q.w)],['Длина по оси, м',fmt(geometry.length/1000,3),fmt(g.length/1000,3)],['Четверть волны, Гц',fmt(result?.quarter,2),fmt(r.quarter,2)],['Пик нагрузки, Гц',fmt(result?.lineHz,2),fmt(r.lineHz,2)],['Объём, л',fmt(geometry.net),fmt(g.net)]])+'<p>Цель — первый максимум акустической нагрузки, а не максимум громкости. Проверьте АЧХ и ход перед изготовлением.</p><button id="acceptPeak" class="primary full">Применить ширину</button>');
 $('acceptPeak').onclick=()=>{replace(q);$('dialog').close()}
}
// Interactive free-layout mode, dimensional and acoustic feedback
function freeFrom(q){
 const g=Maze.structure(q),last=g.lanes.at(-1);
 return normFree({...q,free:true,boards:q.walls.map(({z,gap},i)=>({x1:q.t+(i%2?gap:0),z1:z,x2:q.w-q.t-(i%2?0:gap),z2:z})),
 exitSide:q.walls.length%2?'left':'right',exitZ:round(last.mid),exitW:round(last.width)})
}
function lenBoard(a){return Math.hypot(a.x2-a.x1,a.z2-a.z1)}
// The opening is part of the last lane, not another adjustable constriction.
// Use the actual intersection of the panel and the inside face of the side.
// Templates and the L-shaped pair can change the outlet side automatically.
// For arbitrary free drawings retain the selected side / connected interval.
function normFree(q){
 if(!q.free||!q.fold||q.exitSide==='front')return q;
 delete q.exitX;
 const {t,d,w,boards}=q,back=d-t,D=back-t;
 if(!(D>0&&w>2*t))return q;
 const blocks={left:[],right:[]},anchors=[];
 for(const a of boards){
  const dx=a.x2-a.x1,dz=a.z2-a.z1,len=Math.hypot(dx,dz);
  if(len<.001)continue;
  const u=dx/len,v=dz/len;
  const polygon=[[a.x1,a.z1,1],[a.x2,a.z2,1],[a.x2,a.z2,-1],[a.x1,a.z1,-1]]
    .map(([x,z,k])=>[x-v*k*t/2,z+u*k*t/2]);
  for(const name of ['left','right']){
   const x0=name==='left'?t:w-t,hits=[];
   for(let i=0;i<4;i++){
    const [x,z]=polygon[i],[X,Z]=polygon[(i+1)%4];
    // Tolerance covers the 0.01 mm coordinates of a rescaled drawing.
    if(Math.abs(x-x0)<.011)hits.push(z);
    if((x-x0)*(X-x0)<0)hits.push(z+(Z-z)*(x0-x)/(X-x))
   }
   if(!hits.length)continue;
   const lo=Math.max(t,Math.min(...hits)),hi=Math.min(back,Math.max(...hits));
   if(hi-lo<.001)continue;
   blocks[name].push([lo,hi]);
   if(Math.abs(dx)>t*.5&&hi<back-.01)anchors.push({name,lo,hi})
  }
 }
 anchors.sort((a,b)=>a.hi-b.hi);
 const last=anchors.at(-1),first=boards[0];
 const corner=boards.length===2&&anchors.length===1&&Math.abs(first.x2-first.x1)<.02&&Math.abs(first.z1-t)<.02;
 const serial=corner||anchors.length===boards.length&&anchors.every((a,i)=>!i||a.name!==anchors[i-1].name&&a.lo>anchors[i-1].hi);
 const side=serial&&last?last.name:q.exitSide;
 // In custom / branched paths keep the opening on the same connected span.
 const slots=[];
 let start=t;
 for(const [lo,hi] of blocks[side].sort((a,b)=>a[0]-b[0])){
  if(lo-start>.01)slots.push([start,lo]);
  start=Math.max(start,hi)
 }
 if(back-start>.01)slots.push([start,back]);
 const z=q.exitZ;
 const slot=serial?slots.at(-1):slots.sort((a,b)=>Math.max(0,a[0]-z,z-a[1])-Math.max(0,b[0]-z,z-b[1]))[0];
 const [lo,hi]=slot||[t,t];
 q.exitSide=side;
 q.exitW=Math.max(1,hi-lo);
 q.exitZ=lo+q.exitW/2;
 return q
}
function mouthChanged31(before,after){
 return after?.free&&after.fold&&(before?.exitSide!==after.exitSide||
  after.exitSide==='front'&&Math.abs(before.exitX-after.exitX)>.02||
  Math.abs(before.exitW-after.exitW)>.02||Math.abs(before.exitZ-after.exitZ)>.02)
}
function mouthNotice31(){
 return 'Устье открыто на всю ширину хода. АЧХ и раскрой пересчитаны. Проверьте проект перед изготовлением.'
}
function freeAdjust(q){
 if(p.exitSide==='front')return FrontUIR3.resize(p,q);
 const ax=(q.w-2*q.t)/(p.w-2*p.t),az=(q.d-2*q.t)/(p.d-2*p.t);
 if(q.d-2*q.t<25||q.w-2*q.t<35)return null;
 if(q.t===p.t&&ax===1&&az===1)return normFree(q);
 const tx=x=>round(q.t+(x-p.t)*ax),tz=z=>round(q.t+(z-p.t)*az);
 q.boards=p.boards.map(b=>({x1:tx(b.x1),x2:tx(b.x2),z1:tz(b.z1),z2:tz(b.z2)}));
 q.exitZ=tz(p.exitZ);q.exitW=round(p.exitW*az);
 return normFree(q)
}
// Reject a newly obstructed driver before changing either the undo stack
// or the last calculable project. An already invalid imported plan must
// remain editable while its owner repairs it.
function qwPlanEdit28(boards,clear=false){
 if(p.exitSide==='front'){notify('Для изменения перегородок используйте кнопку «Фасад».');return null}
 const q=normFree({...p,boards});
 if(DW29.maze(q)&&DW29.eligible(q)){
   const fault=DW29.problem(q);
   if(fault&&!DW29.problem(p)){
     const message=clear&&DW29.side(q)&&q.exitSide===q.driverWall29?
       'Очистка убрала бы стенку под динамиком. Сначала верните его на фасад или на противоположную сторону.':fault;
     qwShowError28(message);
     notify(message);return null
   }
 }
 return q
}
function customMove(i,b,part){
 if(!p.fold||!p.free)return;
 if(p.exitSide==='front'){notify('Для изменения перегородок используйте кнопку «Фасад».');return}
 const newBoard=i===-1;if(newBoard&&p.boards.length>=16){notify('В проекте уже 16 панелей');return}
 if(!newBoard&&!p.boards[i])return;
 if(!newBoard&&i!==view.selected){view.selected=i;syncFree();schedule()}
 const snap=(v,max)=>{
  v=clamp(v,p.t,max-p.t);
  if(view.snap&&v-p.t<9)return p.t;
  if(view.snap&&max-p.t-v<9)return max-p.t;
  return Math.round(v*10)/10
 };
 let a={...b};
 if(part==='move'){
  const w=p.boards[i];
  const dx=clamp(b.x1-w.x1,p.t-Math.min(w.x1,w.x2),p.w-p.t-Math.max(w.x1,w.x2));
  const dz=clamp(b.z1-w.z1,p.t-Math.min(w.z1,w.z2),p.d-p.t-Math.max(w.z1,w.z2));
  a={x1:round(w.x1+dx),x2:round(w.x2+dx),z1:round(w.z1+dz),z2:round(w.z2+dz)}
 }else if(part!=='typed'){
  for(const n of [1,2]){
   if(part==='a'&&n===2||part==='b'&&n===1)continue;
   a['x'+n]=snap(a['x'+n],p.w);a['z'+n]=snap(a['z'+n],p.d)
  }
 }
 if(!['x1','z1','x2','z2'].every(k=>Number.isFinite(a[k])&&a[k]>=p.t-.001&&a[k]<=(k[0]==='x'?p.w:p.d)-p.t+.001)||lenBoard(a)<10){if(newBoard)notify('Проведите линию длиной от 10 мм');return}
 const boards=p.boards.slice();
 if(newBoard){
  boards.push(a);const q=qwPlanEdit28(boards);if(!q)return;
  view.selected=boards.length-1;view.draw=false;replace(q);return
 }
 if(['x1','z1','x2','z2'].every(k=>Math.abs(a[k]-boards[i][k])<1e-5))return;
 boards[i]=a;const q=qwPlanEdit28(boards);if(!q)return;
 if(!wallChanging)remember();wallChanging=true;p=q;schedule()
}
function freeFields(){
 const point=(k,title)=>'<label class="field">'+title+'<div class="entry"><input type="number" step="any" id="fp_'+k+'">мм</div></label>';
 return '<div class="group"><div class="row"><h3 style="margin:0">Лабиринт</h3><div class="push"></div><button id="template" class="outline">К шаблону</button></div><div class="row editbar"><button id="drawPanel" class="primary">＋ Нарисовать</button><button id="delPanel" class="outline">Убрать</button><button id="clearPanels" title="Убрать все панели" class="outline">Все −</button></div>'+
 '<label class="tick"><input id="snap" type="checkbox" '+(view.snap?'checked':'')+'> Привязка к стенкам</label><h3 id="qwBoards26" style="margin-top:12px">Выбрать перегородку</h3><div id="boardPicker"></div><div id="xy" class="grid">'+point('x1','A · X')+point('z1','A · Z')+point('x2','B · X')+point('z2','B · Z')+'</div><p id="actualSize"></p><p id="mouthRead31"></p><div id="pathStatus"></div><button id="waveBtn" class="full outline">2D · проверить резонанс</button></div>'+
 group('Внешние размеры',grid('w h d',true)+'<div style="height:8px"></div>'+grid('t brace'))+group('Положение динамика',panelHead29()+(DW29.side(p)?grid('x y').replace('Центр X','Центр Z'):grid('x y'))+'<p>'+headAxes29(p)+'</p>')+group('Параметры линии',grid('loss speed')+'<p>Затухание в дБ/м при 100 Гц. X от левой грани, Z от фасада. Повороты учитываются через путь и сечения.</p>')
}
function syncFree(){
 if(p.fold==='qw'&&tab==='box')qwSync26();
 if(!$('boardPicker')||!p.free)return;
 const i=view.selected,w=p.boards[i];
 if($('boardPicker').childElementCount!==p.boards.length){
 $('boardPicker').innerHTML=p.boards.map((a,j)=>'<button data-idx="'+j+'">№ '+(j+1)+'</button>').join('');
 all('#boardPicker button').forEach((el,j)=>el.onclick=()=>{view.selected=j;view.draw=false;syncFree();display()})
 }
 all('#boardPicker button').forEach((el,j)=>el.classList.toggle('on',j===i));
 $('delPanel').disabled=!w||QwFrontR3.has(p);$('clearPanels').disabled=!p.boards.length||QwFrontR3.has(p);$('xy').hidden=!w;
 $('drawPanel').textContent=view.draw?'Отмена':'＋ Нарисовать';
 if(w)for(let k of ['x1','x2','z1','z2'])if(document.activeElement!==$('fp_'+k))$('fp_'+k).value=round(w[k]);
 $('actualSize').textContent=w?'№ '+(i+1)+' · '+fmt(lenBoard(w))+' мм · '+fmt(Math.atan2(w.z2-w.z1,w.x2-w.x1)*180/Math.PI)+'° к X':'Нажмите «Нарисовать» и проведите линию внутри короба.';
 if(p.exitSide==='front')FrontUIR3.sync();
 else $('mouthRead31').textContent='Устье '+(p.exitSide==='left'?'слева':'справа')+' · '+fmt(p.exitW,1)+' × '+fmt(p.h-2*p.t,1)+' мм';
 const g=geometry;
 $('pathStatus').textContent=g?.error||(!g?'':g.bendDeg!=null?'Сумма поворотов '+fmt(g.bendDeg,0)+'° · '+fmt(g.length/1000,3)+' м':'');
 $('pathStatus').className=g?.error?'bad':'small'
}
function bindFree(){
 if(p.exitSide==='front'){
   $('template').hidden=true;
   $('drawPanel').closest('.editbar').hidden=true;
   $('snap').closest('label').hidden=true;
   for(const field of all('#xy input'))field.readOnly=true
 }
 $('drawPanel').onclick=()=>{
  view.draw=!view.draw;
  if(view.draw){view.resize=false;sheet='model';view.lid=false;view.exploded=false;foldedScene.top()}
  syncFree();display()
 };
 $('delPanel').onclick=()=>{
  const q=qwPlanEdit28(p.boards.filter((_,i)=>i!==view.selected));
  if(q){view.selected=Math.max(0,view.selected-1);replace(q)}
 };
 $('clearPanels').onclick=()=>{
  const q=qwPlanEdit28([],true);if(!q)return;
  view.selected=0;replace(q);notify('Перегородки убраны. Для возврата нажмите отмену.')
 };
 $('snap').onchange=e=>view.snap=e.target.checked;
 $('template').onclick=()=>{
  if(DW29.side(p))return notify('Сначала верните динамик на фасад. Боковая установка работает в свободном плане ЧВ.');
  let q={...p,free:false};
  try{Maze.structure(q)}catch{try{q=Maze.preset(q,3)}catch(e){notify(e.message);return}}
  view.draw=false;view.selected=0;replace(q);notify('Возвращён шаблон. Свободный чертёж доступен по кнопке «Мой план».')
 };
 $('waveBtn').onclick=checkWave;
 all('#xy input').forEach(el=>{
  el.onfocus=()=>{wallChanging=false;el.select()};
  el.oninput=()=>customMove(view.selected,{...p.boards[view.selected],[el.id.slice(3)]:el.valueAsNumber},'typed');
  el.onblur=()=>syncFree()
 });
 syncFree()
}
function startFree(restore){
 try{
 const q=restore?validate({...p,free:true}):freeFrom(p);
 view.selected=0;view.lid=false;view.exploded=false;view.draw=false;sheet='model';replace(q);foldedScene.top();
 notify('Путь пересчитан по сглаженной оси. Тяните за точки A и B.')
 }catch(err){notify(err.message)}
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&view.draw){view.draw=false;syncFree();display()}});
let waveWorker;
function checkWave(){
 if(geometry?.error)return notify(geometry.error);
 const q=structuredClone(p);
 modal('Проверка формы канала · 2D','<p>Расчёт первой собственной моды воздуха по сетке…</p>');
 if(waveWorker)waveWorker.terminate();
 const src='const f=('+waveCheck.toString()+');onmessage=e=>{try{postMessage(f(e.data))}catch(err){postMessage({error:err.message})}}';
 const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
 const worker=waveWorker=new Worker(url);URL.revokeObjectURL(url);
 const done=a=>{
 worker.terminate();if(waveWorker!==worker||!$('dialog').open||!(window.irisLanguage?.source($('modalTitle'))??$('modalTitle').textContent).includes('формы канала'))return;
 if(a.error){$('modalContent').textContent=a.error;return}
 $('modalContent').innerHTML='<p><b>'+fmt(a.hz,2)+' Гц</b> · первая мода воздуха · сетка '+a.cols+' × '+a.rows+'</p><canvas id="waveMap" width="'+a.cols+'" height="'+a.rows+'"></canvas><p class="row"><span>Низкое давление</span><span class="push gradient"></span><span>Высокое</span></p><p>План сверху, фасад внизу. Показана относительная амплитуда давления. Учтены наклон, повороты и разветвления. Стенки и диффузор жёсткие. На внутренней границе выхода давление равно нулю.</p><p>Это проверка геометрии, отдельная от АЧХ с динамиком. Без нагрузки устья, потерь и вертикальных мод.</p><p class="warn">'+esc([...(a.warnings||[]),...(a.converged?[]:['Решение не сошлось, ориентировочная оценка.'])].join(' '))+'</p>';
 const c=$('waveMap').getContext('2d');
 for(let i=0;i<a.values.length;i++){
 const v=a.values[i];c.fillStyle=v==null?'#142231':'hsl('+(211-190*v)+' 79% '+(38+22*v)+'%)';c.fillRect(i%a.cols,a.rows-1-Math.floor(i/a.cols),1,1)
 }
 };
 worker.onmessage=e=>done(e.data);worker.onerror=()=>done({error:'Не удалось запустить расчёт сетки.'});worker.postMessage(q)
}

// Slot geometry is kept in one place for the 3D view, chart, report and cut list.
function fitPort(q,resize=false,edited=''){
 if(Dock26.active(q)&&!isElbow(q)){if(!Dock26.fit(q,resize))return null;return tidyPortFeatures(q)}
 if(!q.vent)return q;
 const W=q.w-2*q.t,H=q.h-2*q.t;
 if(!q.slot||q.floor)q.side22=null;
 if(q.side22){
  if(H<5||W<q.t+5)return null;
  q.sw=clamp(q.sw,5,W-q.t);q.sh=H;q.px=q.side22==='left'?q.t+q.sw/2:q.w-q.t-q.sw/2;q.py=q.h/2;
 }else if(q.floor&&q.slot){
  if(q.bend){if(!fitElbow(q,resize))return null}
  else{
   if(W<5||H-q.t<5)return null;
   q.sw=round(W);q.sh=clamp(q.sh,5,Math.min(2000,H-q.t));q.px=q.w/2;q.py=q.h-q.t-q.sh/2
  }
 }else if(resize){
  if(q.slot){
   if(W<2*q.t+5||H<2*q.t+5)return null;
   q.sw=clamp(q.sw,5,Math.min(2000,W-2*q.t));q.sh=clamp(q.sh,5,Math.min(2000,H-2*q.t));
  }else if(!Tube29.fit(q,W-6,H-6))return null;
  const {u,v}=port(q);
  if(u>W+.01||v>H+.01)return null;
  q.px=clamp(q.px,q.t+u/2,q.w-q.t-u/2);q.py=clamp(q.py,q.t+v/2,q.h-q.t-v/2)
 }
 if(q.slot&&q.rib){
  const {span,reach,mid,n}=portRibLayout(q);
  if(span<n+(n+1)*.1||reach<1)return null;
  if(isElbow(q)&&span<n*q.ribT+(n+1)*.1-1e-8)return null;
  q.ribT=clamp(q.ribT,1,Math.min(200,(span-(n+1)*.1)/n));
  q.ribH=clamp(q.ribH,1,reach);
  const a=mid-(span-q.ribT)/2+.1,b=mid+(span-q.ribT)/2-.1,step=q.ribT+.1;
  if(n===1)q.ribX=clamp(q.ribX,a,b);
  else{
   if(!Number.isFinite(q.ribX2))alignPortRibs(q);
   const movingFirst=edited==='ribX'||(!edited&&q.ribX!==p.ribX&&q.ribX2===p.ribX2);
   if(movingFirst){
    q.ribX2=clamp(q.ribX2,a+step,b);
    q.ribX=clamp(q.ribX,a,q.ribX2-step)
   }else{
    q.ribX=clamp(q.ribX,a,b-step);
    q.ribX2=clamp(q.ribX2,q.ribX+step,b)
   }
  }
 }
 if(resize&&!q.bend&&!shape29.active(q))q.pl=clamp(q.pl,q.t,Math.max(q.t,q.d-q.t));
 if(q.slot&&q.fins18?.length&&!q.rib)try{q.fins18=q.fins18.map(a=>attachFin29(q,a));finGeom18(q)}catch(e){notify(e.message);return null}
 return tidyPortFeatures(q)
}
function portRibLayout(q){
 const horizontal=q.ribDir==='h',n=q.ribCount===2?2:1;
 const span=horizontal?q.sh:q.sw,reach=horizontal?q.sw:q.sh,mid=horizontal?q.py:q.px;
 const gap=(span-n*q.ribT)/(n+1),off=n===2?(gap+q.ribT)/2:0;
 const edges=n===2?[q.ribX,q.ribX2]:[q.ribX];
 const clear=edges.map((x,i)=>i?x-edges[i-1]-q.ribT:x-mid+(span-q.ribT)/2);
 clear.push(mid+(span-q.ribT)/2-edges.at(-1));
 return {horizontal,n,span,reach,mid,ribX:mid-off,ribX2:mid+off,gap,clear}
}
function alignPortRibs(q){
 const a=portRibLayout(q);
 q.ribX=a.ribX;if(a.n===2)q.ribX2=a.ribX2;
 return q
}
function resizePort(patch){
 if(Isobaric29.review(p))return;
 if(isElbow(p)&&patch&&'ribH' in patch)return;
 if(!p.vent||!patch||!Object.values(patch).every(Number.isFinite))return;
 let q={...p,...patch};
 const key='ribX2' in patch?'ribX2':'ribX' in patch?'ribX':'';
 if(q.slot&&q.rib){
  const a=portRibLayout(p);
  if(key&&view.magnet&&Math.abs(q[key]-a[key])<=Math.max(4,a.span*.02))q[key]=a[key];
  if(!key&&('sw'in patch||'sh'in patch||'px'in patch||'py'in patch)){
   // First constrain the new aperture. Preserve the mounting coordinates
   // relative to its centre, including an anchored bottom slot.
   const aperture=fitPort({...q,rib:false},true);if(!aperture)return;
   const next=portRibLayout(aperture);
   if(isElbow(p))Elbow29.follow(q,p,aperture);
   else{
    q.ribX+=next.mid-a.mid;if(a.n===2)q.ribX2+=next.mid-a.mid;
    if(p.ribH===a.reach)q.ribH=next.reach
   }
   if(view.magnet&&Math.abs(p.ribX-a.ribX)<.01&&(a.n===1||Math.abs(p.ribX2-a.ribX2)<.01)){
    q.ribX=next.ribX;if(a.n===2)q.ribX2=next.ribX2
   }
  }
 }
 if(!q.slot&&'ph29' in patch){
   if(q.ph29===q.pd)q.ph29=null;
   // A change of section must not shorten the duct or move a different
   // element, including on an inclined, top or side panel.
   if(!fitPort(q)||ovalIssue29(q,p))return
 }else{
   q=fitPort(q,true,key);if(!q||shape29.invalidChange(q,p))return
 }
 if(isElbow(q)){const why=elbowIssue29(q);if(why&&!elbowIssue29(p)){notify(why);return}}
 if(multi20(q)&&q.stiffeners?.some((_,i)=>braceConflict(q,i)&&!braceConflict(p,i)))return;
 if(BellUI29.issue(q))return;
 if(multi20(q)&&portProblem20(q)&&!portProblem20(p))return;
 if(clearance(q)<0&&clearance(p)>=0)notify('Пересечение с динамиком. Измените размер или положение.');
 if(!dragging)remember();dragging=true;p=q;schedule()
}
function sectionFields29(){
 return '<div class="grid">'+field('pd').replace('Ø внутри','Ø / ширина')+
   field('ph29',+Tube29.height(p).toFixed(2))+field('pl')+
   '<button type="button" class="outline" id="round29" title="Сделать высоту равной ширине">Круг по ширине</button>'+
   field('px')+field('py')+'</div><p id="ovaSection29"></p>'+BellUI29.pane()
}
function ovalIssue29(q,old){
 if(!q.vent||q.slot)return '';
 if(shape29.active(q)){
   if(shape29.invalidChange(q,old))return shape29.fit({...q})||'Проверьте размеры площадки.'
 }else{
   const why=portProblem20(q);
   if(why&&!portProblem20(old))return why
 }
 if(q.stiffeners?.some((_,i)=>braceConflict(q,i)&&!braceConflict(old,i)))return 'Труба пересекает ребро жёсткости.';
 return ''
}
function slotControls(){
 if(Isobaric29.review(p)){
  const hint=Isobaric29.wedge(p)?(document.documentElement.lang==='en'?
    'Straight front tube. X from left, Y from top of cabinet. Leave one bore diameter clear to slope at outer rim.':
    'Прямая труба на фасаде. X слева, Y сверху от краёв корпуса. До скоса от наружного края оставьте минимум один диаметр прохода.'):
   document.documentElement.lang==='en'?'One front tube. X from left, Y from top. Keep one bore diameter clear inside. Return the pair to the front to change the port type.':
   'Одна труба на фасаде. X слева, Y сверху. Оставьте за устьем один диаметр. Для смены типа порта верните пару на фасад.';
  return group('Порт фазоинвертора','<p id="tube" translate="no">'+hint+'</p>'+grid('pd pl px py airlimit')+portResistance10())
 }
 const a=portRibLayout(p),two=a.n===2,hor=a.horizontal;
 const btn=(id,label,active)=>'<button type="button" id="'+id+'" class="'+(active?'active':'')+'" aria-pressed="'+active+'">'+label+'</button>';
 const mode='<nav class="seg portKinds" aria-label="Количество рёбер">'+btn('ribOne','Одно ребро',!two)+btn('ribTwo','Два ребра',two)+'</nav>'+
 '<nav class="seg portKinds" aria-label="Поворот рёбер на 90°">'+btn('ribVertical','Вертикально',!hor)+btn('ribHorizontal','Горизонтально',hor)+'</nav>';
 const axis=hor?'Y':'X';
 const fieldsRib=()=>{
  const keys=['ribT',...(p.bend?[]:['ribH']),'ribX',...(two?['ribX2']:[]),'elastic'];
  const labels={ribX:'Центр '+axis+(two?'₁':''),ribX2:'Центр '+axis+'₂',ribH:'Вылет'};
  return '<div class="grid">'+keys.map(k=>labels[k]?field(k).replace('>'+fields[k][0]+'<','>'+labels[k]+'<'):field(k)).join('')+'</div>'
 };
 return group('Порт фазоинвертора',(shape29.active(p)?facetSelection(p,true):'')+'<nav class="seg portKinds portTypes" aria-label="Расположение порта" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));row-gap:2px"><button id="tube" class="'+(!p.slot?'active':'')+'">Труба</button><button id="slot" class="'+(p.slot&&!p.floor&&!p.side22?'active':'')+'">Щель</button><button id="floor" class="'+(p.floor&&!p.bend?'active':'')+'">По дну</button><button id="elbow" class="'+(p.bend?'active':'')+'" title="Канал с поворотом на 90°">Г-порт</button>'+btn('sideLeft22',p.bend?'Прямая слева':'Слева',p.side22==='left')+btn('sideRight22',p.bend?'Прямая справа':'Справа',p.side22==='right')+'</nav><p id="ductScope3c" translate="no" hidden></p>'+(p.side22?'<p>Вертикальная щель вдоль '+(p.side22==='left'?'левой':'правой')+' стенки. Канал прямой. Для канала с поворотом выберите Г-порт.</p>':'')+elbowControls(p)+volumeButton()+(p.slot?bevelControls():'')+
 (p.slot?'<div id="ribCard"></div>'+plateEditor29.card()+'<div class="row"><button id="ribBtn" class="full '+(p.rib?'on':'outline')+'">'+(p.rib?(two?'− Убрать рёбра':'− Убрать ребро'):'+ Ребро жёсткости')+'</button><button class="full outline" id="stiffBtn">Прогиб</button></div>'+
 (p.rib?'<div class="ribBox">'+mode+upChoice()+fieldsRib()+
 '<div id="guides39" translate="no"><button type="button" id="mirror39" class="full" hidden></button><small id="hint39"></small><p id="flow39"></p></div>'+'<button class="full outline" id="centerRib">'+(two?'Равные просветы':'По центру')+'</button>'+
 (p.bend?'<p id="ribFit29" aria-live="polite"></p>':'')+
 (!p.bend||p.ribH!==a.reach?'<button class="full" id="joinRib"></button>':'')+
 (p.bend?'<p>Бирюзовая точка двигает ребро поперёк прохода. Размер меняется вместе со щелью.</p></div>':
 '<p>'+axis+' от '+(hor?'верхнего':'левого')+' края фасада. Бирюзовая ручка на ребре меняет положение, на конце — '+(two?'общий ':'')+'вылет '+(hor?'от левой стенки вправо.':'от полки вниз.')+' Для привязки включите магнит.</p></div>'): ''):'')+
 '<div class="portGrid">'+(p.slot?grid(p.floor?'sh pl':p.side22?'sw pl airlimit':'sw sh pl airlimit px py'):sectionFields29())+'</div><p>'+(!p.slot?'В 3D боковая точка меняет ширину, верхняя — высоту, диагональная — обе оси пропорционально. Для переноса тяните за центр.':p.bend?'Тяните устье к кромке видимой стенки. Ширину задаёт стенка. В разрезе потяните за конец второй доски.':Dock26.active(p)?'L отсчитывается от наружной плоскости отверстия.':p.floor?'Дно и боковины общие. Сверху одна полка. Высота меняется за верхнюю кромку.':p.side22?'Высоту задают крышка и дно. Для изменения ширины потяните за оранжевую точку на перегородке.':'Тяните за угол для изменения сечения. Канал имеет четыре собственные стенки.')+' Длина L включает стенку.</p><button class="outline full" id="portOpts">Расчёт порта · BassPort</button>')
}

function bindExit26(){
 const root=$('pane10_port');if(!root||!Dock26.eligible(p)||isElbow(p))return;
 const pos=root.querySelector('.portGrid');
 if(pos)pos.insertAdjacentHTML('beforebegin','<div id="route26"></div>');
 else root.insertAdjacentHTML('beforeend','<div id="route26"></div>');
 syncRoute26()
}
// The side buttons change the duct topology, not the wall of the L-port.
// Show a candidate without touching the stored project or its history.
function compareStraightSlot(q,apply){
 const trial=evaluateCandidate(structuredClone(q)),after=trial?.result;
 const why=trial?.issues.find(i=>i.level==='bad'&&(i.rib!=null||i.twin21||!issues.some(j=>j.s===i.s)));
 if(!trial||!after||why||clearance(q)<0||trial.cooling.minGap<=0||port(q).topGap<=0)
  return notify(why?.s||'Щель не помещается. Проверьте сечение, длину и зазоры.');
 const cells=(a,b,n)=>[a,b].map(v=>Number.isFinite(v)?fmt(v,n):'—');
 const xy=v=>fmt(v.x,1)+' / '+fmt(v.y,1);
 const rows=[
  ['Длина по оси, мм',...cells(p.pl,q.pl,1)],
  ['Проход, см²',...cells(port().a/100,port(q).a/100,2)],
  ['Чистый объём, л',...cells(result?.net,after.net,3)],
  ['Настройка Fb, Гц',...cells(result?.fb||null,after.fb||null,2)],
  ['Центр динамика X / Y, мм',xy(p),xy(q)]
 ];
 const side=q.side22==='left'?'Выход будет на фасаде. Вертикальная щель пройдёт вдоль левой стенки без поворота.':'Выход будет на фасаде. Вертикальная щель пройдёт вдоль правой стенки без поворота.';
 modal('Заменить Г-порт прямой щелью?','<p>'+side+'</p><div id="slotCompare29">'+table(['Параметр','Г-порт','Прямая щель'],rows)+'</div>'+
  '<p>Расчётная оценка. После сборки проверьте настройку по импедансу.</p>'+
  '<div class="row" style="flex-wrap:wrap"><button type="button" id="keepElbow29" class="outline">Оставить Г-порт</button><button type="button" id="replaceElbow29">Применить прямую щель</button></div>');
 $('keepElbow29').onclick=()=>$('dialog').close();
 $('replaceElbow29').onclick=()=>{$('dialog').close();apply()};
 $('keepElbow29').focus()
}
function bindPorts(){
 if(Isobaric29.review(p))return;
 bindExit26();BellUI29.bind();
 if($('round29'))$('round29').onclick=()=>{
   if(!Tube29.oval(p))return;
   const q={...p,ph29:null},why=ovalIssue29(q,p);
   if(why)return notify(why);
   replace(q)
 };
 // Cap an active length edit at contact. Leave overlong imported ducts
 // unchanged until explicitly edited so their geometry warning survives.
 const length=$('v_pl');
 if(length)length.addEventListener('input',()=>{
  if(length.max&&length.valueAsNumber>Number(length.max))length.value=length.max
 },true);
 function mode(k){
  const en=document.documentElement.lang==='en';
  if(k!=='tube'&&multi20(p))return notify(en?'A single slot cannot preserve several tube positions. Remove the extra tubes explicitly first.':'Одна щель не сохраняет позиции нескольких труб. Сначала явно удалите дополнительные трубы.');
  if(k==='tube'&&!p.slot||k==='slot'&&p.slot&&!p.floor&&!p.side22)return;
  const lower=k==='elbow'||k==='floor',side22=['left','right'].includes(k)?k:null;
  const reason17=shape29.slotMode17(p,k,en);
  if(reason17)return notify(reason17);
  if(k==='elbow'&&p.shape29)return notify(Dock26.elbowWarning);
  if(Dock26.flat(p)&&k!=='tube'&&k!=='elbow'&&!(side22&&isElbow(p)))return notify('Сначала переместите трубу с крышки или дна на фасад.');
  if(Dock26.active(p)&&k!=='elbow'&&(lower||side22)&&!(side22&&isElbow(p)))return notify(Dock26.warning);
  if(side22&&side22===p.side22)return;
  if(lower&&p.floor&&p.bend===(k==='elbow')){if(p.bend)showElbow();return}
  let q={...p,side22,bend:k==='elbow',floor:lower,slot:k!=='tube',rib:k!=='tube'&&p.rib,portEdge29:null};
  if(q.slot)q.ph29=null;
  if(side22&&isElbow(p))q.portWall26='front';
  if(q.bend&&(DW29.any(q)||Dock26.active(q))){
   const {D,H}=Elbow29.frame(q);
   q.sh=clamp(q.sh,5,Math.min(34,D-3*q.t-1,H-3*q.t-2));
   q.pl=D+Math.min(140,Math.max(1,H-3*q.t-2*q.sh));Elbow29.sync(q);
   const target=elbowTarget29(q,Elbow29.face(q),Elbow29.edges(Elbow29.face(q)),true);
   if(!target.q)return notify(target.reason);
   sheet='model';replace(target.q);showElbow();return
  }
  if(side22){
   const H=q.h-2*q.t,r=q.diam/2,free=q.w-3*q.t-q.diam-4;
   if(H<5||q.w<3*q.t+5)return notify('Увеличьте высоту или ширину корпуса.');
   const oldArea=p.slot?p.sh*p.sw:Math.PI*p.pd*Tube29.height(p)/4;
   if(!p.side22)q.sw=clamp(Math.round(oldArea*10/H)/10,5,Math.max(5,Math.min(free,H-1)));
   q.sh=H;q.px=side22==='left'?q.t+q.sw/2:q.w-q.t-q.sw/2;q.py=q.h/2;
   const min=q.t+r+1+(side22==='left'?q.sw+q.t:0),max=q.w-r-q.t-1-(side22==='right'?q.sw+q.t:0);
   if(min<=max&&!shape29.active(q)){if(!DW29.on(q))q.x=clamp(q.x,min,max);if(hasTwin21(q))q.twin21=Drivers29.assign(q,Drivers29.coords(q).map(d=>DW29.key(d)==='front'?{...d,x:clamp(d.x,min,max)}:d)).twin21}
   if(!q.rib)q.ribDir='h';else if(p.floor)q.ribDir=p.ribDir==='h'?'v':'h';
  }else if(p.side22&&(!q.rib||lower))q.ribDir=q.rib&&p.ribDir==='v'?'h':'v';
  if(lower&&!p.floor){
   const available=p.h-3*p.t-p.diam-6;
   q.sh=clamp(available,8,Math.min(p.sh,65));
   if(!shape29.active(q)&&!DW29.on(q))q.y=Math.min(p.y,Math.max(p.t+p.diam/2+2,p.h-2*p.t-q.sh-p.diam/2-2));
  }else if(!lower&&!side22&&(p.floor||p.side22)){
   q.sw=Math.min(90,p.w/4);q.sh=Math.min(105,p.h/3);q.px=p.w-p.t-(q.slot?q.sw/2+p.t:Bell29.width(q)/2)-8;q.py=p.h*.65
  }
  if(q.bend){q.pl=p.pl>q.d+1?p.pl:q.d+Math.min(140,Math.max(1,(q.h-3*q.t-q.sh)*.55))}
  else if(p.bend)q.pl=Math.min(Dock26.length(q)-p.t-p.sh,Dock26.length(q)*.7);
  if(q.rib&&(q.floor!==p.floor||q.side22!==p.side22)){
   if(q.floor){q.sw=q.w-2*q.t;q.px=q.w/2;q.py=q.h-q.t-q.sh/2}
   const a=portRibLayout(q);
   if(a.gap<1){q.ribT=Math.max(1,Math.floor(a.span/(a.n+2)));notify('Просвет слишком мал. Толщина рёбер изменена до '+fmt(q.ribT,1)+' мм.')}
  }
  q=fitPort(q,true);if(!q)return notify('Увеличьте размеры короба.');
  if(q.rib&&isElbow(q)&&!isElbow(p))q.ribH=portRibLayout(q).reach;
  if(q.rib&&(q.floor!==p.floor||q.side22!==p.side22)){
   if(p.ribH===portRibLayout(p).reach)q.ribH=portRibLayout(q).reach;
   alignPortRibs(q)
  }
  if(k==='tube'&&(isElbow(p)||DW29.any(p)||Bell29.any(q))&&!shape29.active(q)){
   // The old tube centre is only a starting point. On a new wall or
   // beside an offset driver it can fall directly on the basket.
   const problem=portProblem20(q);
   if(problem||q.stiffeners?.some((_,i)=>braceConflict(q,i))){
    const [first,...rest]=tubes20(q);
    const spot=tubeSpot28(q,rest,first,items=>({...q,...items[0]}));
    if(!spot)return notify(problem||'Переместите ребро жёсткости или выберите другое положение трубы.');
    Object.assign(q,spot)
   }
  }
  if(isElbow(q)&&elbowIssue29(q)){
   const target=elbowTarget29(q,Elbow29.face(q),Elbow29.edges(Elbow29.face(q)),true);
   if(!target.q)return notify(target.reason);
   q=target.q
  }
  if(DW29.any(q)&&DW29.problem(q))return notify(DW29.problem(q));
  if(BellUI29.issue(q))return notify(BellUI29.issue(q));
  const conflict=shape29.active(q)?shape29.fit({...q}):
    (hasTwin21(q)?twinProblem21(q):'')||(q.slot?'':portProblem20(q))||
    (clearance(q)<0?(en?'Driver and port overlap.':'Порт пересекает динамик.'):'');
  if(conflict)return notify(conflict);
  const apply=()=>{
   sheet='model';replace(q);
   if(p===q&&shape29.active(q)){
     if(q.slot)notify((en?'Front slot · ':'Щель на фасаде · ')+round(q.sw)+' × '+round(q.sh)+' · L '+round(q.pl)+(en?' mm. Cutting requires CAD.':' мм. Раскрой в САПР.'));
     else $('toast').hidden=true
   }
   if(q.bend)showElbow();else if(k==='floor'||side22){xray=true;scene.xray(true);display()}
  };
  if(side22&&isElbow(p))return compareStraightSlot(q,apply);
  apply()
 }
 $('sideLeft22').onclick=()=>mode('left');$('sideRight22').onclick=()=>mode('right');
 $('elbow').onclick=()=>mode('elbow');bindElbow();bindPortTools();
 $('tube').onclick=()=>mode('tube');$('slot').onclick=()=>mode('slot');$('floor').onclick=()=>mode('floor');$('portOpts').onclick=portOptions;
 if(!p.slot){syncPort();return}
 plateEditor29.bind();
 $('ribBtn').onclick=()=>{
 if(Dock26.active(p)&&!isElbow(p))return notify(Dock26.warning);
 const a=portRibLayout(p);
 if(p.fins18?.length){openFins18();return}
 const q=fitPort({...p,rib:!p.rib,ribH:isElbow(p)?a.reach:Math.max(1,Math.round(a.reach*.6)),ribT:Math.min(p.t,a.span/(a.n+2))});
 if(!q)return notify('Слишком узкая щель');
 replace(q.rib?alignPortRibs(q):q);if(q.rib){sheet='model';xray=true;scene.xray(true);display()}
 };
 if(p.rib){
  function configure(change){
   let q={...p,...change};
   if(q.ribCount===p.ribCount&&q.ribDir===p.ribDir)return;
   const a=portRibLayout(q);
   if(isElbow(q)||p.ribH===portRibLayout(p).reach)q.ribH=a.reach;
   if(a.gap<1)q.ribT=Math.max(1,Math.floor(a.span/(a.n+2)));
   q=fitPort(q);if(!q)return notify('Увеличьте сечение щели.');
   const oldT=p.ribT;replace(alignPortRibs(q));
   if(q.ribT!==oldT)notify('Толщина уменьшена до '+fmt(q.ribT,1)+' мм, чтобы оставить просвет.')
  }
  $('ribOne').onclick=()=>configure({ribCount:1});$('ribTwo').onclick=()=>configure({ribCount:2});
  $('ribHorizontal').onclick=()=>configure({ribDir:'h'});$('ribVertical').onclick=()=>configure({ribDir:'v'});
  $('centerRib').onclick=()=>replace(alignPortRibs({...p}));
  if($('joinRib'))$('joinRib').onclick=()=>{
   const reach=portRibLayout(p).reach;
   replace({...p,ribH:!isElbow(p)&&p.ribH===reach?Math.max(1,Math.round(reach*.6)):reach})
  }
 }
 $('stiffBtn').onclick=()=>showPage('stiff',true);
 syncPort()
}
let rigidity=null;
function syncRoute26(){
 RibGuides39.sync();
 const root=$('route26');if(!root)return;
 if(shape29.active(p)){
  root.dataset.value='';
  root.textContent=multi20(p)?tubes20(p).map(t=>'№'+t.tubeId28+' · '+tubeNames28[t.portWall26]).join(' / '):'Порт · '+(shape29.mount(p,true)?.name||'—');
  return
 }
 const guide38=PipeGuides38.supported(p),m=multi20(p),key=[m,guide38,p.portWall26,p.tubeId28,...(m?p.ports20.map(t=>t.tubeId28+t.portWall26):[])].join('|');
 if(root.dataset.value===key)return;
 root.dataset.value=key;
 if(!m){
  if(guide38){root.textContent=Dock26.names[p.portWall26||'front']+' · ';PipeGuides38.route(root);return}
  root.textContent='Порт · '+Dock26.names[p.portWall26||'front']+'. Тяните за устье через ребро на соседнюю видимую стенку.'+(Dock26.active(p)?(Dock26.flat(p)?' X от левой стенки, Y от фасада по глубине.':Dock26.side(p)?' X от фасада.':' X слева при взгляде с фасада.')+' Длинные волны, без дифракции.' : '');
  return
 }
 const list=tubes20(p).sort((a,b)=>a.tubeId28-b.tubeId28);
 root.innerHTML='<div class="select28">'+list.map(t=>'<button type="button" data-pipe28="'+t.tubeId28+'" aria-pressed="'+(p.tubeId28===t.tubeId28)+'" title="Показать трубу №'+t.tubeId28+' · '+Dock26.names[t.portWall26]+'">'+tag28(t.tubeId28)+tubeNames28[t.portWall26]+'</button>').join('')+'</div>'+
 '<button class="full outline" type="button" id="phase28">Фазы и АЧХ всех выходов<small id="live28"></small></button>'+
 '<div>Труба №'+p.tubeId28+' · '+Dock26.names[p.portWall26]+'. Тяните устье через ребро. '+(Dock26.flat(p)?'X от левой стенки, Y от фасада по глубине.':Dock26.side(p)?'X от фасада.':'X слева при взгляде спереди.')+'</div>';
 if(guide38){root.lastElementChild.remove();PipeGuides38.route(root)}
 livePhase28();
 root.onclick=e=>{
  if(e.target.closest('#phase28'))return openPhasor15();
