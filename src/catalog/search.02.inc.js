 function search(){
 const words=$('query').value.toLowerCase().trim().split(/\s+/),src=$('src').value;
  const list=catalog.concat(extra24).filter(d=>(!src||d.source===src)&&match24(d,words));
  $('found').textContent='Найдено '+list.length+' из '+(catalog.length+extra24.length)+' · разные источники одной модели показаны отдельно.';
 $('results').innerHTML=list.map((d,i)=>'<button data-row="'+i+'"><div>'+esc(d.name)+'<small>'+(d.extra24?info24(d):core.every(k=>valid(k,d[k]))?'Fs '+fmt(d.fs)+' Гц  ·  Qts '+fmt(1/(1/d.qms+1/d.qes),3)+'  ·  Vas '+fmt(d.vas)+' л':'Дополните параметры')+catalogStatus22(d)+'</small></div><em>'+esc(d.source)+'</em></button>').join('');
 $('results').scrollTop=0;all('[data-row]').forEach(b=>b.onclick=()=>{const d=list[+b.dataset.row];if(d.extra24)return review24(d,onPick);if(onPick){$('dialog').close();onPick({...d})}else loadDriver(d)})
 }
 if(onPick)for(const id of ['manual','import','tsChoose'])$(id).hidden=true;
 $('src').onchange=search;$('query').oninput=search;search();$('query').focus();
 $('import').onclick=()=>{$('dialog').close();$('file').click()};$('tsChoose').onclick=()=>openMeter(p,null,{});$('manual').onclick=()=>loadDriver({name:'Мой динамик',source:'Вручную'})
}
$('choose').onclick=choose;
function loadDriver(d,asUpper29=false){
 d=importGeometry(d,asUpper29?18:p.t);
 if(d.name===base.name&&d.fs===base.fs)d={...d,diam:316,depth:192,cut:272,est:base.est};
 const m=core.filter(k=>!valid(k,d[k]));
 const req=['diam','depth','disp'].filter(k=>!valid(k,d[k]));
 const de=Math.sqrt((d.sd||0)*400/Math.PI);
 const guess={diam:Math.ceil(de*1.22)||null,depth:Math.ceil(de*.62)||null,disp:0};
 modal(asUpper29?'Верхний короб · другой динамик':'Динамик в текущем коробе','<div class="entry"><input id="driverTitle" maxlength="150" value="'+esc(d.name)+'"></div><p>'+esc(d.source)+' · Проверьте данные перед расчётом. Ноль для Xmax и Pe отключает соответствующую проверку.</p>'+
 (m.length?'<p class="bad">Нужны данные: '+m.map(k=>fields[k][0]).join(', ')+'</p>':'')+
 (req.length?'<p class="warn">Расчётная оценка по Sd или ноль вместо отсутствующих данных: '+req.map(k=>fields[k][0]).join(', ')+'. Уточните по чертежу.</p>':'')+
 (d.est?'<p class="warn">'+esc(d.est)+'</p>':'')+
 '<form id="review"><div class="grid tri">'+driverKeys.map(k=>field(k,valid(k,d[k])?d[k]:req.includes(k)?guess[k]:m.includes(k)?null:0,'a_')).join('')+'</div><p>Le = 0 означает расчёт без индуктивности. Если диаметр выреза неизвестен, оставьте 0.</p><button class="primary full">Установить в короб</button></form>');
 $('review').onsubmit=e=>{
 e.preventDefault();const q={...p,...motorDefaults(),...resetExtra14(p),tsData:null,zTrace9:null,coneMaterial:'unknown',surround:'unknown',dims:null,thermal:'cold',ventDia:0,ventMin:0,reA:0,reB:0,hotRe:0,measureTemp:20,coilTemp:20,name:$('driverTitle').value.trim()||'Мой динамик',source:d.source,est:d.est||''};
 for(let k of driverKeys)q[k]=$('a_'+k).valueAsNumber;
 if($('a_sd').dataset?.deff15){q.profile15={deff:+$('a_sd').dataset.deff15};q.source+=' · оценка Sd по диаметру'}
 Object.assign(q,{mount:'front',driverDepth:q.depth,flange:base.flange,refVolume:-1,isobaric:'single'});
 restoreGeometry(q,d);applyCatalog22(q,d);
 const estimated=req.filter(k=>q[k]===guess[k]);if(estimated.length)q.est=(q.est?q.est+' ':'')+'Проверьте оценки: '+estimated.map(k=>fields[k==='depth'?'driverDepth':k][0]).join(', ')+'.';
 if(asUpper29){try{addDuo29(q)}catch(err){notify(err.message)}return}
 replace(q);$('dialog').close();notify('Динамик заменён. Размеры короба сохранены.')
 }
}
function download(name,data,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name.replace(/[\\/:*?"<>|]/g,'-');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('save').onclick=()=>{
 const project=Format20.project(p);
 const compact=JSON.stringify(project); if(new Blob([compact]).size>32000000)return notify('Проект больше 32 МБ. Упростите STL перед сохранением.');
 const text=compact.length>1000000?compact:JSON.stringify(project,null,2);
 download(p.project+'.json',text,'application/json')
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{
 const cap=/\.(txt|csv|zma|json)$/i.test(f.name)?32000000:5000000;
 if(f.size>cap)throw Error('Максимальный размер файла '+cap/1e6+' МБ');
 const bytes=await f.arrayBuffer();let s=new TextDecoder().decode(bytes);if(s.includes('�'))s=new TextDecoder('windows-1251').decode(bytes);
 if(/\.json$/i.test(f.name)){
 const data=JSON.parse(s);
 const restored=Format20.migrate(data);hiddenMarkers15.clear();lastMaze={};plainShape={...base};replace(restored);if(p!==restored)throw Error('Проверьте размеры и монтаж.');if(!restored.ortho27&&isElbow(restored))showElbow();window.loadedProject20?.();notify(mouthChanged31(data.params,restored)?mouthNotice31():'Проект открыт')
 }else if(/\.(txt|csv|zma)$/i.test(f.name)){
  const raw=/\.txt$/i.test(f.name)&&s.length<1000000?parseRewText(s):null;
  if(raw)openMeter(p,null,raw);
  else if(/\.txt$/i.test(f.name)&&/^\s*S1\s*[=:]/mi.test(s))openHorn(parseHorn(s));
  else openCurve9(p,null,{pts:parseZ9(s),name:f.name})
 }else{loadDriver({...parseDriver(s,f.name),source:f.name.split('.').pop().toUpperCase()})}
 }catch(err){notify('Не удалось открыть. '+err.message)}
};
$('csv').onclick=()=>{
 if(!result)return;
 const cols=['f','db','spl','z','exc',p.activePR25?'prExc':'air','power','phase','gd',...(p.bp22?['zPhase','airF','splF','phaseF',...(p.bp22.order===6?['airR','splR','phaseR']:[])]:p.horn?['acoustic','throatAir','zPhase']:p.fold?['lineZ','zPhase']:p.vent?['zPhase','portR']:['zPhase'])];
 download(p.project+'.csv','\uFEFFЧастота Гц;АЧХ дБ;SPL дБ;Z Ом;Ход мм;'+(p.activePR25?'Ход ПИ мм':p.horn||p.fold?'Устье м/с':'Порт м/с')+';Мощность Вт;Фаза град;ГВЗ мс'+(p.bp22?';Фаза Z град;Перед м/с;Перед SPL дБ;Перед фаза град'+(p.bp22.order===6?';Тыл м/с;Тыл SPL дБ;Тыл фаза град':''):p.horn?';Излучение Вт;Горло м/с;Фаза Z град':p.fold?';Нагрузка кПа·с/м³;Фаза Z град':p.vent?';Фаза Z град;Rp Па·с/м³':';Фаза Z град')+'\r\n'+result.rows.map(r=>cols.map(k=>fmt(r[k],6)).join(';')).join('\r\n'),'text/csv;charset=utf-8')
};
function clearance(q=p){
 if(DW29.on(q))return Math.min(...tubes20(q).map(v=>driverGap28(q,v)));
 if(multi20(q))return Math.min(...tubes20(q).map(a=>driverGap28(q,a)));
 if(Dock26.flat(q))return driverGap28(q,q);
 if(Dock26.active(q))return Dock26.gap(q);
 const {u,v,wall22}=port(q),dx=Math.abs(q.x-(wall22?(wall22==='left'?q.t+u/2:q.w-q.t-u/2):q.px)),dy=Math.abs(q.y-q.py+(q.floor&&q.slot?q.t/2:0));
 
 return (q.slot?Math.hypot(Math.max(0,dx-u/2),Math.max(0,dy-v/2)):Math.hypot(dx,dy)-u/2)-q.diam/2
}
function move(x,y,isPort){

 if(isPort&&Dock26.active(p)){
   const w=Dock26.width(p),hh=Dock26.height(p),rx=p.t+Dock26.u(p)/2,ry=p.t+Dock26.v(p)/2;
   const q={...p,px:clamp(magnetic(x,w),rx,w-rx),py:clamp(magnetic(y,hh),ry,hh-ry)};
   if(q.px===p.px&&q.py===p.py||clearance(q)<0&&clearance(q)<=clearance())return;
   if(!dragging)remember();dragging=true;p=q;schedule();return
 }
 if(isPort&&(p.floor||p.side22))return;
 const {u,v}=port(),r=p.diam/2,rx=isPort?u/2:r,ry=isPort?v/2:r;
 if(p.w<2*(p.t+rx)||p.h<2*(p.t+ry))return;
 const k=isPort?'px':'x',l=isPort?'py':'y';
 const q={...p,[k]:clamp(magnetic(x,p.w),p.t+rx,p.w-p.t-rx),[l]:clamp(magnetic(y,p.h),p.t+ry,p.h-p.t-ry)};
 if(isPort&&p.rib){
  const shift=p.ribDir==='h'?q.py-p.py:q.px-p.px;
  q.ribX+=shift;q.ribX2=clamp(q.ribX2+shift,0,3000)
 }
 if(q.vent&&clearance(q)<1&&clearance(q)<=clearance())return;
 if(multi20(q)&&portProblem20(q)&&!portProblem20(p))return;
 if(hasTwin21(q)&&twinProblem21(q)&&!twinProblem21(p))return;
 if(p.activePR25&&PR25.fault(q)&&!PR25.fault(p))return;
 if(q[k]===p[k]&&q[l]===p[l])return;
 if(!dragging)remember();dragging=true;p=q;
 if($('v_'+k)){$('v_'+k).value=p[k];$('v_'+l).value=p[l]}
 schedule()
}
$('model3d').risMove21=(x,y)=>{if(!hasTwin21(p))return;const r=Math.max(p.diam/2,p.t+p.cut/2),q={...p,twin21:{...p.twin21,x:clamp(magnetic(x,p.w),r,p.w-r),y:clamp(magnetic(y,p.h),r,p.h-r)}};if(twinProblem21(q)&&!twinProblem21(p))return;if(!dragging)remember();dragging=true;p=q;schedule()};
const scene=makeScene($('model3d'),(x,y)=>move(x,y,false),(x,y)=>move(x,y,true),resizePort,onBoxResize,sceneProjection);

function attachFin29(q,a){
  const k=a.link29;
  if(!k)return a;
  const [u,v]=[a.x2-a.x1,a.z2-a.z1],L=Math.hypot(u,v);
  if(!L)return a;
  const x=k==='left'||k==='right',axis=x?'x':'z',lo=k==='left'||k==='front';
  const half=.5*a.t*Math.abs(x?v:u)/L;
  const size=x?(q.floor?q.w-2*q.t:q.sw):q.pl;
  const b=a[axis+1],c=a[axis+2],delta=lo?half-Math.min(b,c):size-half-Math.max(b,c);
  if(Math.abs(delta)<1e-10)return a;
  return {...a,[axis+1]:b+delta,[axis+2]:c+delta}
}
function plateNote29(q){
  if(!q.vent||!q.slot||q.rib||!q.fins18?.length)return '';
  const edge={left:'Слева',right:'Справа',front:'Вход',back:'Выход'};
  return '<h3>Перегородки щели</h3><p>Координаты по оси пластины, мм. X от левой грани щели, Z от фасада вдоль канала. Высота '+fmt(q.sh,2)+' мм. Примерьте детали с учётом фасок.'+(q.bend?' Развёртка Г-порта. Стык на повороте уточните до резки.':'')+'</p>'+
   table(['№','X1','Z1','X2','Z2','Толщина','Привязка'],q.fins18.map((a,i)=>[i+1,...['x1','z1','x2','z2','t'].map(k=>fmt(a[k],2)),edge[a.link29]||'—']))
}
const plateEditor29=(()=>{
 const cv=$('model3d'),W=q=>q.floor?q.w-2*q.t:q.sw;
 let saved=null,moved=false,problem='';
 const allowed=()=>p.vent&&p.slot&&!p.fold&&!p.horn&&!p.bp22&&!p.rib&&!Dock26.active(p);
 const get=()=>p.fins18||[];
 const index=()=>Math.min(cv.finIndex29??0,Math.max(get().length-1,0));
 function select(i){
   cv.finIndex29=i;
   const box=$('platePick29');if(box)box.value=String(i);
   const pin=$('plateEdge29');if(pin)pin.value=get()[i]?.link29||''
 }
 function candidate(list){
   const q={...p,fins18:cleanFins18(list.map(a=>attachFin29(p,a)))};
   finGeom18(q);
   return q
 }
 function show(){
   sheet='model';view.resize=false;xray=true;scene.xray(true);display()
 }
 function commit(q,i){
   select(Math.max(0,i));replace(q);if(p===q)show()
 }
 function add(cross){
   if(!allowed()||get().length>=12)return;
   const w=W(p),l=p.pl,thick=Math.max(1,Math.min(p.t,w*.06,l*.09)),rnd=x=>+x.toFixed(2);
   for(const size of [.58,.34,.18])for(const offset of [.5,.25,.75,.125,.875,.375,.625])for(const f of [.5,.24,.76,.14,.86]){
    const x=(cross?f:offset)*w,z=(cross?offset:f)*l,u=cross?w*size/2:0,v=cross?0:l*size/2;
    const r={x1:rnd(x-u),x2:rnd(x+u),z1:rnd(z-v),z2:rnd(z+v),t:rnd(thick)};
    let q;
    try{q=candidate([...get(),r])}catch{continue}
    commit(q,q.fins18.length-1);return
   }
   notify('Свободное место не найдено. Измените перегородки на развёртке.')
 }
 function align(key){
   const i=index(),a=get()[i];if(!a)return;
   try{
    const item={...a,link29:key};
    commit(candidate(get().map((r,j)=>i===j?item:r)),i)
   }catch(e){select(i);notify(e.message)}
 }
 cv.risFin29=(phase,h,dx,dz)=>{
   if(phase==='start'){
    if(!allowed())return;
    saved=p;moved=false;problem='';select(h.index);return
   }
   if(!saved)return;
   if(phase==='end'||phase==='cancel'){
     if(moved&&phase==='cancel'){p=saved;mark22=true;render()}
     else if(problem)notify(problem);
     saved=null;moved=false;problem='';return
   }
   const a=saved.fins18[h.index],b={...a};
   if(!h.k&&view.magnet){
     const x=(a.x1+a.x2)/2;
     if(Math.abs(x+dx-W(p)/2)<3)dx=W(p)/2-x
   }
   for(const n of h.k?[h.k]:[1,2]){
    b['x'+n]=+(a['x'+n]+dx).toFixed(2);
    b['z'+n]=+(a['z'+n]+dz).toFixed(2)
   }
   try{
     if(!allowed())return;
     const q=candidate(saved.fins18.map((v,i)=>i===h.index?b:v));
     problem='';
     if(JSON.stringify(q.fins18)===JSON.stringify(p.fins18))return;
     if(!moved)remember();
     moved=true;p=q;schedule()
   }catch(e){problem=e.message}
 };
 function card(){
   if(!allowed())return '';
   const n=get().length,b=n>=12?' disabled':'',i=index(),r=get()[i];
   const button=(id,label,attributes='')=>'<button type="button" class="outline" id="'+id+'"'+attributes+'>'+label+'</button>';
   return '<div id="plates29" style="margin:10px 0;padding-top:10px;border-top:1px solid var(--line)"><strong>Перегородки щели · 3D</strong>'+
    '<div style="display:flex;flex-wrap:wrap;gap:5px;margin:8px 0">'+button('plateLong29','+ Вдоль',b)+button('plateCross29','+ Поперёк',b)+(n?'':button('plateEdit29','Развёртка'))+'</div>'+
    (r?'<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px"><select id="platePick29" aria-label="Выбрать перегородку">'+get().map((_,k)=>'<option value="'+k+'" '+(i===k?'selected':'')+'>№ '+(k+1)+'</option>').join('')+'</select><select id="plateEdge29" aria-label="Привязать к грани"><option value="">Без привязки</option><option value="left">К левой</option><option value="right">К правой</option><option value="front">К входу</option><option value="back">К выходу</option></select>'+button('plateDrop29','Удалить')+'</div><small>В разрезе тяните за номер или за концы. Пластина соединяет верх и низ щели. Привязка удерживает край при изменении размеров. Для перемещения вглубь наклоните вид.</small>':'')+'</div>'
 }
 function bind(){
   const root=$('plates29');if(!root)return;
   select(index());
   $('plateLong29').onclick=()=>add(false);$('plateCross29').onclick=()=>add(true);
   if($('plateEdit29'))$('plateEdit29').onclick=openFins18;
   if(!$('platePick29'))return;
   $('platePick29').onchange=e=>{select(+e.target.value);show();scene.flowRepaint17()};
   $('plateEdge29').onchange=e=>align(e.target.value);
   $('plateDrop29').onclick=()=>{
    try{const i=index();commit(candidate(get().filter((_,j)=>j!==i)),i-1)}catch(e){notify(e.message)}
   }
 }
 return {card,bind}
})();

 $('model3d').risPR25=movePR25;
 function panelHead29(){
  if(!DW29.eligible(p))return '';
  return '<label class="field">Стенка динамика<select id="driverWall29" class="full">'+Object.entries(PR25.names).map(([f,t])=>'<option value="'+f+'" '+(f===DW29.key(p)?'selected':'')+'>'+t+'</option>').join('')+'</select></label><button id="showHead29" class="outline full" type="button" style="margin:6px 0">К динамику</button>'
 }
 function headAxes29(q){
  if(!DW29.eligible(q))return 'От левого верхнего угла фасада';
  const k=DW29.key(q),n=PR25.dirs[k];
  return (n[2]?'X слева при взгляде с фасада, Y сверху.':n[0]?'X от фасада, Y сверху.':'X слева, Y от фасада по глубине.')+' Координаты от внешних граней. Потяните головку через ребро на соседнюю стенку.'
 }
 let headDrag29=null,headWarning29='';
 function fitHead29(face,u,v,seek){
  const q={...p,driverWall29:face},[w,h]=DW29.dim(q),m=DW29.border(q);
  const x=clamp(magnetic(round(u),w),m,w-m),y=clamp(magnetic(round(v),h),m,h-m);
  q.x=x;q.y=y;
  const why=DW29.problem(q);
  if(!why){headWarning29='';return q}
  if(seek&&q.vent&&w>=2*m&&h>=2*m){
   let best=null,dist=Infinity;
   for(let i=0;i<=18;i++)for(let j=0;j<=18;j++){
    const a=round(m+(w-2*m)*i/18),b=round(m+(h-2*m)*j/18),r=Math.hypot(x-a,y-b);
    if(r>=dist)continue;
    const c={...q,x:a,y:b};if(!DW29.problem(c)){dist=r;best=c}
   }
   if(best){headWarning29='';return best}
  }
  if(why!==headWarning29||seek){notify(why);headWarning29=why}
  return null
 }
 $('model3d').risHead29=(face,u,v,mode)=>{
  if(mode){
   const initial=headDrag29;headDrag29=null;headWarning29='';
   if(initial){
    if(mode==='cancel'){p=initial;if(hist.at(-1)===JSON.stringify(p))hist.pop()}
    mark22=true;editor();render()
   }
   return
  }
  if(!DW29.eligible(p))return false;
  const q=fitHead29(face,u,v,false);if(!q)return false;
  if(!headDrag29){headDrag29=p;remember()}
  p=q;mark22=true;
  if($('driverWall29'))$('driverWall29').value=face;
  if($('v_x'))$('v_x').value=q.x;if($('v_y'))$('v_y').value=q.y;
  schedule();return true
 };
 let dockStart27=null,dockMsg27='';
 $('model3d').risDock27=(face,u,v,phase)=>{
  if(phase){
   if(dockStart27){
    const from=dockStart27;
    if(phase==='cancel'){p=from;mark22=true;render()}
    else if(p.portWall26!==from.portWall26)notify((multi20(p)?'Труба №'+p.tubeId28+' · ':'Порт · ')+Dock26.names[p.portWall26]);
    dockStart27=null
   }
   dockMsg27='';dragging=false;return
  }
  if(!p.vent||!Number.isFinite(u+v)||!Dock26.eligible(p))return false;
  const wall=face!==p.portWall26,q={...p,portWall26:face},w=Dock26.width(q),D=Dock26.length(q),H=Dock26.height(q),t=q.t;
  const radius=r=>Math.max(t+r.pd/2+3,r.pd*.59);
  const a=q.slot?t+Dock26.u(q)/2:radius(q),b=q.slot?t+Dock26.v(q)/2:a;
  const warn=what=>{if(what!==dockMsg27){dockMsg27=what;notify(what)}return false};
  if(Dock26.flat(q)&&(q.shape29||q.slot))return warn('На крышку и дно можно перенести круглую трубу прямоугольного короба.');
  if(q.pl>=D-t)return warn('Канал упирается в противоположную стенку. Уменьшите длину или увеличьте корпус.');
  if(2*a>w||2*b>H)return warn('Для этого порта не хватает места на стенке.');
  const sx=clamp(magnetic(Math.round(u),w),a,w-a),sy=clamp(magnetic(Math.round(v),H),b,H-b);
  if(!wall&&p.px===sx&&p.py===sy)return true;
  const check=(r,left)=>{
   const test={...q,...r,ports20:null};
   if(q.slot)return clearance(test)>=1&&(!hasTwin21(test)||!twinProblem21(test));
   return !portProblem20(test,[r,...left])
  };
  const pick=(tube,x,y,left,search)=>{
   const X=q.slot?a:radius(tube),Y=q.slot?b:X;
   if(2*X>w||2*Y>H)return null;
   let best=null,dist=Infinity;
   function attempt(i,j){
    const px=clamp(Math.round(i*10)/10,X,w-X),py=clamp(Math.round(j*10)/10,Y,H-Y);
    const m=Math.hypot(px-x,py-y);if(m>=dist)return;
    const r={...tube,px,py};
    if(check(r,left)){best=r;dist=m}
   }
   attempt(x,y);
   if(search&&!best){
    for(let i=0;i<=18;i++)for(let j=0;j<=18;j++)attempt(X+(w-2*X)*i/18,Y+(H-2*Y)*j/18)
   }
   return best
  };
  const main=pick(tube20(q),sx,sy,multi20(q)?q.ports20:[],wall);
  if(!main)return warn('Не хватает зазора до динамика или другой трубы. Передвиньте выход дальше.');
  Object.assign(q,main);
  if(multi20(q)&&portProblem20(q))return warn(portProblem20(q));
  if(clearance(q)<0)return warn('Габарит динамика пересекается с каналом.');
  if(q.stiffeners?.length&&q.stiffeners.some((_,i)=>braceConflict(q,i)))return warn('Проверьте пересечение канала с ребром жёсткости.');
  dockMsg27='';
  if(!dockStart27){dockStart27=p;remember()}
  dragging=true;mark22=true;p=q;schedule();return true
 };
$('model3d').addEventListener('pointerdown',()=>dragging=false);
$('model3d').risTube20=i=>{
 if(!multi20(p)||!p.ports20[i])return;
 const list=p.ports20.slice(),next=list[i];list[i]=tube20(p);
 const was=historyBusy22;historyBusy22=true;
 try{p={...p,...next,ports20:list};syncPort();render()}finally{historyBusy22=was}
};
$('front').onclick=()=>scene.front();$('resetCam').onclick=()=>scene.reset();
// Folded-line editor, drawing and scene controls. Inside the application closure.
const view={resize:false,magnet:true,cool:false,draw:false,snap:true,material:'ply',bg:'#a5bd9f',bgChoice:'auto',exploded:false,wire:false,dims:true,selected:0,lid:false,path:true};
let sheet='model',geometry=null,plainShape={...base},lastMaze={},wallChanging=false;
const foldedScene=makeFoldScene($('fold3d'),(x,y)=>move(x,y,false),wallMove,customMove,onBoxResize);
