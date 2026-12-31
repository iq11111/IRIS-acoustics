 const cards=catalog.concat(extra24);
 const items=(key)=>[...new Set(cards.map(d=>d[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
 // Older local builds have a source selector but no readiness controls.
 if(!$('catKind'))$('src').insertAdjacentHTML('beforebegin','<select id="catKind" aria-label="Тип динамика"><option value="">Все типы</option></select><label><input id="catReady" type="checkbox"> Можно перейти к расчёту</label>');
 const kinds=items('category');
 for(const k of kinds)$('catKind').add(new Option(k,k));
 $('catKind').hidden=!kinds.length;
 for(const v of items('source'))$('src').add(new Option(v,v));
 let list=[], brand='';
 const makers=items('brand').filter(k=>cards.some(d=>d.brand===k&&isPassport29(d)));
 if(makers.length){
  const chips=makers.map(k=>'<button type="button" aria-pressed="false" data-factory="'+esc(k)+'">'+esc(k)+'</button>');
  $('src').closest('.icFilters').insertAdjacentHTML('afterend','<div id="icBrands" role="group" aria-label="Заводские паспорта"><span>Паспорта</span>'+chips.join('')+'</div>');
  $('icBrands').onclick=e=>{
   const b=e.target.closest('[data-factory]');if(!b)return;
   brand=brand===b.dataset.factory?'':b.dataset.factory;
   $('src').value=brand?'Заводской паспорт':'';
   search()
  }
 }
 function card(d,i){
  const validTS=core.every(k=>valid(k,d[k]));
  const params=validTS?['Fs '+fmt(d.fs)+' Гц','Qts '+fmt(1/(1/d.qms+1/d.qes),3),'Vas '+fmt(d.vas,2)+' л'].join(' · '):'Неполные данные';
  const notice=d.notice?'<small class="icWarn">'+esc(d.notice)+'</small>':'';
  const desc=(d.extra24?info24(d):params)+catalogStatus22(d);
  if(isPassport29(d)){
   const primary=esc(d.name)+'<small>'+esc(d.category)+' · '+fmtNumber29(d.rated21)+' Ом · Fs '+fmtNumber29(d.fs)+' Гц · Qts '+fmtNumber29(d.qtsSpec)+' · Vas '+fmtNumber29(d.vas)+' л</small>';
   return '<div class="icSheet"><button type="button" data-row="'+i+'"><div>'+primary+'</div></button>'+passportLink29(d)+'</div>'
  }
  return '<button type="button" data-row="'+i+'"><div>'+esc(d.name)+'<small>'+desc+'</small>'+notice+'</div><em>'+esc(d.category||d.source)+'</em></button>'
 }
 function search(){
  // Keep the impedance separate from digits in a model name, e.g. S2-1024.
  const text=$('query').value.toLowerCase().trim();
  const resistance=text.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:ом|ohms?|ω)(?=[)\s]|$)/);
  const words=(resistance?text.replace(resistance[0],' '):text).trim().split(/\s+/),src=$('src').value,kind=$('catKind').value;
  if(src!=='Заводской паспорт')brand='';
  for(const b of document.querySelectorAll('#icBrands button'))b.setAttribute('aria-pressed',String(brand===b.dataset.factory));
  list=cards.filter(d=>(!brand||d.brand===brand)&&(!src||d.source===src)&&(!kind||d.category===kind)&&
   (!$('catReady').checked||catalogReady(d))&&(!resistance||!isPassport29(d)||d.rated21===Number(resistance[1].replace(',','.')))&&
   match24(d,resistance&&!isPassport29(d)?text.split(/\s+/):words));
  $('found').textContent='Найдено '+list.length+' из '+cards.length;
  $('results').innerHTML=list.length?list.map(card).join(''):'<p>Совпадений нет. Измените запрос или сбросьте фильтры.</p><button type="button" id="catReset" class="outline">Сбросить фильтры</button>';
  $('results').scrollTop=0
 }
 $('results').onclick=e=>{
  if(e.target.closest('#catReset')){
   $('query').value=$('src').value=$('catKind').value='';$('catReady').checked=false;search();$('query').focus();return
  }
  const b=e.target.closest('button[data-row]');if(!b)return;
  const d=list[+b.dataset.row];if(!d)return;
  if(d.extra24)return review24(d,onPick);
  if(onPick){$('dialog').close();onPick({...d})}else loadDriver(d)
 };
 $('catKind').onchange=$('catReady').onchange=search;
 if(onPick)for(const id of ['manual','import','tsChoose'])$(id).hidden=true;
 $('src').onchange=()=>{brand='';search()};$('query').oninput=search;search();$('query').focus();
 $('import').onclick=()=>{$('dialog').close();$('file').click()};$('tsChoose').onclick=()=>openMeter(p,null,{});$('manual').onclick=()=>loadDriver({name:'Мой динамик',source:'Вручную'})
}
$('choose').onclick=choose;
// Links always come from a reviewed built-in record, including after project import.
function isPassport29(d){return d?.source==='Заводской паспорт'&&!!d.url}
function lookupPassport29(d){
 if(!d)return null;
 return catalog.find(r=>isPassport29(r)&&
  (isPassport29(d)?r.name===d.name&&r.url===d.url:
   (d.source||'').split(' · ').slice(0,2).join(' · ')===r.source+' · '+r.name))||null
}
function fmtNumber29(n){return String(n).replace('.',',')}
function passportLink29(d){
 return '<a class="icSource" href="'+esc(d.url)+'" target="_blank" rel="noopener noreferrer" aria-label="Паспорт '+esc(d.name)+'">Паспорт ↗︎</a>'
}
function passportInfo29(d){
 if(!d)return '';
 const n=fmtNumber29;
 const parts=[n(d.rated21)+' Ом. Qts в паспорте '+n(d.qtsSpec)+', по Qes и Qms ≈ '+fmt(d.qms*d.qes/(d.qms+d.qes),3)+'. Для расчёта взяты Qes и Qms.'];
 if(d.dia)parts.push('Sd ≈ '+n(d.sd)+' см² по эффективному диаметру '+n(d.dia)+' мм. Le при 1 кГц.');
 if(d.travelPP)parts.push('Xmax = ½ линейного размаха '+n(d.travelPP)+' мм. По IEC 268-5 длительная мощность '+n(d.longTerm)+' Вт.');
 if(!d.pe)parts.push('Pe не задана. Проверка мощности отключена.');
 if(d.note)parts.push(d.note);
 return ' '+passportLink29(d)+'<span class="icDetails">'+esc(parts.join(' '))+'</span>'
}
function loadDriver(d,asUpper29=false){
 const passport=lookupPassport29(d);
 d=importGeometry(d,asUpper29?18:p.t);
 if(d.name===base.name&&d.fs===base.fs)d={...d,diam:316,depth:192,cut:272,est:base.est};
 const m=core.filter(k=>!valid(k,d[k]));
 const req=['diam','depth','disp'].filter(k=>!valid(k,d[k]));
 const de=Math.sqrt((d.sd||0)*400/Math.PI);
 const guess={diam:Math.ceil(de*1.22)||null,depth:Math.ceil(de*.62)||null,disp:0};
 modal(asUpper29?'Верхний короб · другой динамик':'Динамик в текущем коробе','<div class="entry"><input id="driverTitle" maxlength="150" value="'+esc(d.name)+'"></div><p>'+esc(d.source)+passportInfo29(passport)+' · Проверьте данные перед расчётом. Ноль для Xmax и Pe отключает соответствующую проверку.</p>'+
 (d.notice?'<p class="warn">'+esc(d.notice)+'</p>':'')+
 (m.length?'<p class="bad">Нужны данные: '+m.map(k=>fields[k][0]).join(', ')+'</p>':'')+
 (req.length?'<p class="warn">Расчётная оценка по Sd или ноль вместо отсутствующих данных: '+req.map(k=>fields[k][0]).join(', ')+'. Уточните по чертежу.</p>':'')+
 (d.est?'<p class="warn">'+esc(d.est)+'</p>':'')+
 '<form id="review"><div class="grid tri">'+driverKeys.map(k=>field(k,valid(k,d[k])?d[k]:req.includes(k)?guess[k]:m.includes(k)?null:0,'a_')).join('')+'</div><p>Le = 0 означает расчёт без индуктивности. Если диаметр выреза неизвестен, оставьте 0.</p><button class="primary full">Установить в короб</button></form>');
 $('review').onsubmit=e=>{
 e.preventDefault();const q={...p,...motorDefaults(),...resetExtra14(p),tsData:null,zTrace9:null,coneMaterial:'unknown',surround:'unknown',dims:null,thermal:'cold',ventDia:0,ventMin:0,reA:0,reB:0,hotRe:0,measureTemp:20,coilTemp:20,name:$('driverTitle').value.trim()||'Мой динамик',source:passport?passport.source+' · '+passport.name:d.source,rated21:d.rated21||null,est:d.est||''};
 for(let k of driverKeys)q[k]=$('a_'+k).valueAsNumber;
 if($('a_sd').dataset?.deff15){q.profile15={deff:+$('a_sd').dataset.deff15};q.source+=' · оценка Sd по диаметру'}
 Object.assign(q,{mount:'front',driverDepth:q.depth,flange:base.flange,refVolume:-1,isobaric:'single'});
 restoreGeometry(q,d);applyCatalog22(q,d);
 const estimated=req.filter(k=>q[k]===guess[k]);if(estimated.length)q.est=(q.est?q.est+' ':'')+'Проверьте оценки: '+estimated.map(k=>fields[k==='depth'?'driverDepth':k][0]).join(', ')+'.';
 if(asUpper29){try{addDuo29(q)}catch(err){notify(err.message)}return}
 const old=q.nosov26;replace(q);if(p!==q)return;
 $('dialog').close();
 if(!q.ortho27||old===q.nosov26)notify(q.ortho27&&!noGeo26(q,q.nosov26).mounted?'Проверьте размеры динамика. Установка в этот корпус пока невозможна.':'Динамик заменён. Размеры короба сохранены.')
 }
}
function download(name,data,type){
 if(window.irisLanguage?.english&&typeof data==='string'&&/\.svg$/i.test(name))data=window.irisLanguage.svg(data);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name.replace(/[\\/:*?"<>|]/g,'-');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('save').onclick=()=>{
 if(pendingSignal21()){
  if(tab!=='signal')$('go20_signal').click();
  notify('Уточните сигнал или отмените ввод перед сохранением.');
  const field=all('#editor [aria-invalid=true]:not(:disabled)').find(x=>x.getClientRects().length);
  field?.focus();return
 }
 const project=Format20.project(p);
 const compact=JSON.stringify(project); if(new Blob([compact]).size>32000000)return notify('Проект больше 32 МБ. Упростите STL перед сохранением.');
 const text=compact.length>1000000?compact:JSON.stringify(project,null,2);
 download(p.project+'.json',text,'application/json')
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 return openProjectFile10(f)
};
async function openProjectFile10(f){
 try{
 const cap=/\.(txt|csv|zma|json)$/i.test(f.name)?32000000:5000000;
 if(f.size>cap)throw Error('Максимальный размер файла '+cap/1e6+' МБ');
 const bytes=await f.arrayBuffer();let s=new TextDecoder().decode(bytes);if(s.includes('�'))s=new TextDecoder('windows-1251').decode(bytes);
 if(/\.json$/i.test(f.name)){
 const data=JSON.parse(s);
 if(data?.schema===Tandem47.schema)return TandemView47.open(data);
 if(data?.schema===WallShellR29.schema||data?.schema===WallShellR29.ventSchema)return PanelDesign29.read(data);
 if(typeof data?.schema==='string'&&data.schema.startsWith('iris.wizard-draft/')){
   if(f.size>WizardDraftR8.maxBytes)throw Error('Черновик превышает 4 МБ.');
   openWelcome20(WizardDraftR8.read(data));return
 }
 if(data?.format===ModuleAPI3.format){
   const original=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
   modulePanel3a(original);return
 }
 let restored;try{restored=Format20.migrate(data)}catch(error){Edition10.recover(error,bytes,f.name);return}
 hiddenMarkers15.clear();lastMaze={};plainShape={...base};replace(restored,true);if(p!==restored)throw Error('Проверьте размеры и монтаж.');if(!restored.ortho27&&isElbow(restored))showElbow();window.loadedProject20?.();notify(mouthChanged31(data.params,restored)?mouthNotice31():'Проект открыт')
 }else if(/\.(txt|csv|zma)$/i.test(f.name)){
  const raw=/\.txt$/i.test(f.name)&&s.length<1000000?meterText169(s):null;
  if(raw)openMeter(p,null,raw);
  else if(/\.txt$/i.test(f.name)&&/^\s*S1\s*[=:]/mi.test(s))openHorn(parseHorn(s));
  else openCurve9(p,null,{pts:parseZ9(s),name:f.name})
 }else{loadDriver({...parseDriver(s,f.name),source:f.name.split('.').pop().toUpperCase()})}
 }catch(err){notify('Не удалось открыть. '+err.message)}
};
$('csv').onclick=()=>{
 if(!result)return;
 const cols=['f','db','spl','z','exc',p.activePR25?'prExc':'air','power','phase','gd',...(p.bp22?['zPhase','airF','splF','phaseF',...(p.bp22.order===6?['airR','splR','phaseR']:[])]:p.horn?['acoustic','throatAir','zPhase']:p.fold?['lineZ','zPhase']:p.vent?['zPhase','portR']:['zPhase'])];
 download(p.project+'.csv','\uFEFFЧастота Гц;АЧХ дБ;SPL дБ;Z Ом;Ход мм (Xpeak);'+(p.activePR25?'Ход ПИ мм (Xpeak)':p.horn||p.fold?'Устье м/с':'Порт м/с')+';Мощность на Re Вт;Фаза град;ГВЗ мс'+(p.bp22?';Фаза Z град;Перед м/с;Перед SPL дБ;Перед фаза град'+(p.bp22.order===6?';Тыл м/с;Тыл SPL дБ;Тыл фаза град':''):p.horn?';Излучение Вт;Горло м/с;Фаза Z град':p.fold?';Нагрузка кПа·с/м³;Фаза Z град':p.vent?';Фаза Z град;Rp Па·с/м³':';Фаза Z град')+'\r\n'+result.rows.map(r=>cols.map(k=>fmt(r[k],6)).join(';')).join('\r\n'),'text/csv;charset=utf-8')
};
function clearance(q=p){
 if(shape29.active(q)&&!shape29.surfaceMode(q))return shape29.separation(q);
 if(Elbow29.on(q)||q.slot&&(DW29.any(q)||DuctProject.accepts(q)))return Elbow29.gap(q);
 if(Drivers29.distributed(q))return Math.min(...tubes20(q).map(v=>driverGap28(q,v)));
 if((q.contour29||Bell29.any(q))&&!q.slot)return Math.min(...tubes20(q).map(v=>driverGap28(q,v)));
 if(DW29.on(q))return Math.min(...tubes20(q).map(v=>driverGap28(q,v)));
 if(multi20(q))return Math.min(...tubes20(q).map(a=>driverGap28(q,a)));
 if(Dock26.flat(q)||Tube29.oval(q))return driverGap28(q,q);
 if(Dock26.active(q))return Dock26.gap(q);
 const {u,v,wall22}=port(q),dx=Math.abs(q.x-(wall22?(wall22==='left'?q.t+u/2:q.w-q.t-u/2):q.px)),dy=Math.abs(q.y-q.py+(q.floor&&q.slot?q.t/2:0));
 
 if(q.contour29){
  const a=wall22?(wall22==='left'?q.t+u/2:q.w-q.t-u/2):q.px,b=q.py-(q.floor?q.t/2:0);
  const near=head=>Frame29.gap(q.contour29.frame,q.contour29.angle,a-head.x,b-head.y,Frame29.rect(u,v));
  return Drivers29.clearance(q,near)
 }
 return (q.slot?Math.hypot(Math.max(0,dx-u/2),Math.max(0,dy-v/2)):Math.hypot(dx,dy)-u/2)-q.diam/2
}
function move(x,y,isPort){

 if(isPort&&Elbow29.on(p))return;
 if(isPort&&Dock26.active(p)){
   const w=Dock26.width(p),hh=Dock26.height(p),rx=p.t+Dock26.u(p)/2,ry=p.t+Dock26.v(p)/2;
   const q={...p,px:clamp(magnetic(x,w),rx,w-rx),py:clamp(magnetic(y,hh),ry,hh-ry)};
   if(q.px===p.px&&q.py===p.py||clearance(q)<0&&clearance(q)<=clearance())return;
   if(!dragging)remember();dragging=true;p=q;schedule();return
 }
 if(isPort&&(p.floor||p.side22))return;
 const {u,v}=port(),r=p.diam/2,rx=isPort?u/2:r,ry=isPort?v/2:r;
 const pos=p.contour29&&!isPort?Frame29.place(p,p.w,p.h,magnetic(x,p.w),magnetic(y,p.h)):null;
 if(p.contour29&&!isPort?!pos:p.w<2*(p.t+rx)||p.h<2*(p.t+ry))return;
 const k=isPort?'px':'x',l=isPort?'py':'y';
 const q=pos?{...p,...pos}:{...p,[k]:clamp(magnetic(x,p.w),p.t+rx,p.w-p.t-rx),[l]:clamp(magnetic(y,p.h),p.t+ry,p.h-p.t-ry)};
 if(isPort&&p.rib){
  const shift=p.ribDir==='h'?q.py-p.py:q.px-p.px;
  q.ribX+=shift;q.ribX2=clamp(q.ribX2+shift,0,3000)
 }
 if(q.vent&&clearance(q)<1&&clearance(q)<=clearance())return;
 if(multi20(q)&&portProblem20(q)&&!portProblem20(p))return;
 if(hasTwin21(q)&&twinProblem21(q)&&!twinProblem21(p))return;
 if(p.activePR25&&PR25.fault(q)&&!PR25.fault(p))return;
 if(q[k]===p[k]&&q[l]===p[l]||shape29.invalidChange(q,p))return;
 if(!dragging)remember();dragging=true;p=q;
 if($('v_'+k)){$('v_'+k).value=p[k];$('v_'+l).value=p[l]}
 schedule()
}
$('model3d').risMove21=(x,y,index=1)=>{if(!hasTwin21(p)||index>=Drivers29.count(p))return;const r=Math.max(p.diam/2,p.t+p.cut/2),pos=p.contour29?Frame29.place(p,p.w,p.h,magnetic(x,p.w),magnetic(y,p.h)):{x:clamp(magnetic(x,p.w),r,p.w-r),y:clamp(magnetic(y,p.h),r,p.h-r)};
 if(!pos)return;
 const q=Drivers29.move(p,index,pos);if(twinProblem21(q)&&!twinProblem21(p)||shape29.invalidChange(q,p))return;if(!dragging)remember();dragging=true;p=q;schedule()};
const scene=makeScene($('model3d'),(x,y)=>move(x,y,false),(x,y)=>move(x,y,true),resizePort,onBoxResize,sceneProjection);

function plateNote29(q){
  if(!q.vent||!q.slot||q.rib||!q.fins18?.length)return '';
  const edge={left:'Слева',right:'Справа',front:'Вход',back:'Выход'};
  return '<h3>Перегородки щели</h3><p>Координаты по оси пластины, мм. X от начала щели, Z от внешнего устья вдоль канала. Высота '+fmt(q.sh,2)+' мм. Примерьте детали с учётом фасок.'+(q.bend?' Развёртка Г-порта. Стык на повороте уточните до резки.':'')+'</p>'+
   table(['№','X1','Z1','X2','Z2','Толщина','Привязка'],q.fins18.map((a,i)=>[i+1,...['x1','z1','x2','z2','t'].map(k=>fmt(a[k],2)),edge[a.link29]||'—']))
}
const plateEditor29=(()=>{
 const cv=$('model3d'),W=q=>isElbow(q)?Elbow29.frame(q).sw:q.floor?q.w-2*q.t:q.sw;
 let saved=null,moved=false,problem='';
 const allowed=()=>p.vent&&p.slot&&!p.fold&&!p.horn&&!p.bp22&&!p.rib&&(!Dock26.active(p)||isElbow(p));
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
 function facetSelection(q,portPart){
   const selected=shape29.mount(q,portPart)?.id;
   const frames=shape29.targets(q);
   if(frames.length<2||portPart&&(!q.vent||q.slot)||!portPart&&q.twin21)return '';
   const key=portPart?'shapePipe29':'shapeHead29';
   const label=portPart?'Стенка порта':'Стенка динамика';
   return '<label class="field">'+label+'<select id="'+key+'" class="full">'+
     frames.map(v=>'<option value="'+esc(v.id)+'" '+(v.id===selected?'selected':'')+'>'+esc(v.name)+'</option>').join('')+
     '</select></label>'+(shape29.curved(q)?'<p>Перенос на другую стенку создаёт площадку. Объём и АЧХ пересчитываются по сегментам.</p>':'')
 }
 function facetCommand29(id,part,at=null,seek=true,paired=false,issue){
   if(!shape29.active(p))return null;
   const target=shape29.model(p)?.byId.get(id);
   if(!target&&!shape29.curved(p))return null;
   const pos=target&&at&&at.map((v,k)=>{
     const x=round(v),mid=target.mid[k],width=target.bounds[k][1]-target.bounds[k][0];
     return view.magnet&&Math.abs(x-mid)<clamp(width*.018,4,14)?mid:x
   });
   return shape29.place(p,id,part,pos,seek,paired,issue)
 }
 function commitFacet29(id,part,at,seek=true,focus=false){
   const q=facetCommand29(id,part,at,seek);
   if(!q&&seek&&shape29.curved(p)&&p.vent&&shape29.mount(p,part)?.id!==id){
     const paired=facetCommand29(id,part,null,true,true);
     if(paired){
       // A cut can invalidate the existing assembly. Do not silently relocate
       // the other component just because a projected landing looks valid.
       if(focus)editor();
       const f=shape29.mount(paired,part),[x,y]=part?['x','y']:['px','py'];
       const distance=Math.hypot(paired[x]-p[x],paired[y]-p[y]);
       const word=part?'динамик':'трубу';
       const pos=q=>fmt(q[x],1)+' × '+fmt(q[y],1)+' мм';
       modal('Согласовать перенос','<p>'+esc(f.name)+' · на новой площадке недостаточно места при текущем расположении деталей.</p>'+
         '<p>Предлагаю сдвинуть '+word+' на '+fmt(distance,1)+' мм. Координаты центра на стенке '+
         pos(p)+' → '+pos(paired)+'.</p><p>Объём до вычетов '+fmt(shape29.calc(p).L,2)+' → '+
         fmt(shape29.calc(paired).L,2)+' л. Размеры деталей сохранятся.</p>'+
         '<div class="row"><button id="leaveFacet29" class="outline full">Отмена</button><button id="applyFacet29" class="primary full">Перенести оба</button></div>');
       $('leaveFacet29').onclick=()=>$('dialog').close();
       $('applyFacet29').onclick=()=>{$('dialog').close();landFacet29(paired,part,focus)};
       return false
     }
   }
   if(!q){
     const why=part&&seek?shape29.wallFailure17(p,id,document.documentElement.lang==='en'):'';
     notify(why||'Здесь недостаточно места. Проверьте габариты, глубину и зазоры между деталями.');
     if(focus)editor();return false
   }
   return landFacet29(q,part,focus)
 }
 function landFacet29(q,part,focus){
   const f=shape29.mount(q,part),changed=JSON.stringify(q.shape29.cuts29)!==JSON.stringify(p.shape29.cuts29);
   replace(q);
   if(part&&p===q&&!changed)$('toast').hidden=true;
   if(changed)notify((q.shape29.cuts29?'По сегментам':'Гладкая форма')+' · '+fmt(shape29.calc(q).L,2)+' л до вычетов');
   if(focus){
     const n=f.face.n,az=Math.atan2(n[0],-n[2]),el=Math.asin(Math.max(-1,Math.min(1,-n[1])));
     const old=scene.getCamera();
     scene.setCamera({...old,az:az+.10,el:clamp(el+.07,-1.43,1.43)})
   }
   return true
 }
 $('model3d').risFacet29=facetCommand29;
 $('model3d').risCommitFacet29=commitFacet29;
 $('model3d').risShapeBack=()=>commitFacet29(shape29.mount(p)?.id==='back'?'front':'back',false,null);
 function panelHead29(){
   if(shape29.active(p)){
    const why=shape29.fit({...p}),note=why?'<p class="warn">Эскиз без монтажа. '+esc(why)+'</p>':'';
    const label=p.shape29.pad?'Монтажная площадка · срез '+fmt(p.shape29.pad,1)+' %':'Создать монтажную площадку';
    const pad=shape29.supportsPad(p)?'<button type="button" class="outline full" id="padEdit29" style="margin:3px 0 8px">'+label+'</button>':'';
    return note+pad+facetSelection(p,false)
   }
  if(!DW29.eligible(p))return '';
  return '<label class="field">Стенка динамика<select id="driverWall29" class="full">'+Object.entries(PR25.names).filter(([f])=>!p.fold||['front','left','right'].includes(f)).map(([f,t])=>'<option value="'+f+'" '+(f===DW29.key(p)?'selected':'')+'>'+t+'</option>').join('')+'</select></label><button id="showHead29" class="outline full" type="button" style="margin:6px 0">К динамику</button>'
 }
 function headAxes29(q){
  if(DW29.sidePair(q))return document.documentElement.lang==='en'?'X = depth from front, Y from top (outer edges).':'X — глубина от фасада, Y сверху по внешним граням.';
  if(DW29.maze(q)&&DW29.eligible(q))return (DW29.side(q)?'Z от фасада, Y сверху. ':'X слева, Y сверху. ')+'Перетяните динамик через ребро на соседнюю стенку.';
  if(shape29.active(q)){
   const f=shape29.mount(q);
   if(!f)return '';
   const axes=f.elevation?'X слева при взгляде спереди, Y по вертикали сверху.':
    Math.abs(f.n[1])>.999?'X слева, Y от фасада по глубине.':Math.abs(f.n[0])>.999?'X от фасада, Y сверху.':'X и Y от краёв развёртки грани, мм.';
   return axes+(shape29.targets(q).length>1&&!q.twin21?' Потяните через ребро на соседнюю стенку.':'')
  }
  if(!DW29.eligible(q))return 'От левого верхнего угла фасада';
  const k=DW29.key(q),n=PR25.dirs[k];
  return (n[2]?'X слева при взгляде с фасада, Y сверху.':n[0]?'X от фасада, Y сверху.':'X слева, Y от фасада по глубине.')+' Координаты от внешних граней. Потяните головку через ребро на соседнюю стенку.'
 }
 let headDrag29=null,headWarning29='';
 function fitHead29(face,u,v,seek,quiet=false,index=0){
  const base=p.fold==='qw'&&!p.free&&face!=='front'?freeFrom(p):p;
  if(Drivers29.active(base)){
   if(!DW29.eligible(base)||!Object.hasOwn(PR25.names,face)||index<0||index>=Drivers29.count(base))return null;
   const [w,h]=PR25.dims(base,face),m=Math.max(base.diam/2,base.t+(base.cut||0)/2);
   const [l,t,e,b]=base.contour29?Frame29.margins(base):[m,m,m,m];
   const fit=(x,y)=>Drivers29.move(base,index,{x:clamp(x,l,w-e),y:clamp(y,t,h-b),driverWall29:face});
   const x=magnetic(round(u),w),y=magnetic(round(v),h),trial=fit(x,y);
   const why=DW29.problem(trial);
   if(!why){headWarning29='';return trial}
   if(seek&&w>=l+e&&h>=t+b){
    const choices=[];
    for(let i=0;i<=22;i++)for(let j=0;j<=22;j++){
      const a=l+(w-l-e)*i/22,z=t+(h-t-b)*j/22;
      choices.push([Math.hypot(a-x,z-y),a,z])
    }
    choices.sort((a,b)=>a[0]-b[0]);
    for(const [,a,b] of choices){
     const c=fit(round(a),round(b));
     if(!DW29.problem(c)){headWarning29='';return c}
    }
   }
   if(!quiet&&(why!==headWarning29||seek))notify(why);
   headWarning29=why;return null
  }
  const q={...base,driverWall29:face},[w,h]=DW29.dim(q),m=DW29.border(q);
  const [left,top,right,bottom]=q.contour29?Frame29.margins(q):[m,m,m,m];
  const x=clamp(magnetic(round(u),w),left,w-right),y=clamp(magnetic(round(v),h),top,h-bottom);
  q.x=x;q.y=y;
  const why=DW29.problem(q);
  if(!why){headWarning29='';return q}
  if(seek&&DW29.maze(q)&&w>=left+right&&h>=top+bottom){
   // Find the closest free centre on this wall. Never resize the cabinet.
   for(let dx=1;dx<=Math.ceil(w);dx++)for(const u of [x-dx,x+dx]){
    if(u<left-1||u>w-right+1)continue;
    const c={...q,x:clamp(u,left,w-right)};
    if(!DW29.problem(c)){headWarning29='';return c}
   }
  }
  if(seek&&q.vent&&w>=left+right&&h>=top+bottom){
   let best=null,dist=Infinity;
   for(let i=0;i<=18;i++)for(let j=0;j<=18;j++){
    const a=clamp(round(left+(w-left-right)*i/18),left,w-right),b=clamp(round(top+(h-top-bottom)*j/18),top,h-bottom),r=Math.hypot(x-a,y-b);
    if(r>=dist)continue;
    const c={...q,x:a,y:b};if(!DW29.problem(c)){dist=r;best=c}
   }
   if(best){headWarning29='';return best}
  }
  if(!quiet&&(why!==headWarning29||seek))notify(why);
  headWarning29=why;
  return null
 }
 $('model3d').risHead29=(face,u,v,mode,index=0)=>{
  if(mode){
   const initial=headDrag29;headDrag29=null;headWarning29='';
   if(initial){
    if(mode==='cancel'||JSON.stringify(Drivers29.coords(p))===JSON.stringify(Drivers29.coords(initial.from))){
     p=initial.from;hist=initial.undo;future22=initial.redo;lastProject22=JSON.stringify(p)
    }
    mark22=true;editor();render()
   }
   return
  }
  if(!DW29.eligible(p))return false;
  const q=fitHead29(face,u,v,false,false,index);if(!q)return false;
  if(!headDrag29){headDrag29={from:p,undo:hist.slice(),redo:future22.slice()};remember()}
  p=q;mark22=true;
  if($('driverWall29'))$('driverWall29').value=DW29.key(q);
  if($('v_x'))$('v_x').value=q.x;if($('v_y'))$('v_y').value=q.y;
  schedule();return true
 };
 // Preview the route live. All intermediate moves form one history entry.
 // A cancelled gesture restores both the project and the pre-existing redo.
 let slotDrag29=null;
 $('model3d').risElbow29=(face,u,v,phase)=>{
  if(phase==='start'){
   slotDrag29={from:p,undo:hist.slice(),redo:future22.slice(),reason:''};
   return
  }
  const state=slotDrag29;if(!state)return false;
  const src=state.from;
  if(phase!=='move'){
   slotDrag29=null;dragging=false;
   const revert=phase!=='end'||!state.changed||Elbow29.face(p)===Elbow29.face(src)&&Elbow29.edge(p)===Elbow29.edge(src);
   if(revert){
    p=src;hist=state.undo;future22=state.redo;lastProject22=JSON.stringify(src)
   }else notify('Г-порт · '+Dock26.names[Elbow29.face(p)]+' · '+Dock26.names[Elbow29.edge(p)]+' · L '+fmt(p.pl,1)+' мм');
   mark22=true;render();return
  }
  const {q,reason}=elbowDock29(src,face,u,v);
  if(!q){
   if(reason!==state.reason)notify(reason);
   state.reason=reason;return false
  }
  state.reason='';
  if(Elbow29.face(p)===face&&Elbow29.edge(p)===Elbow29.edge(q))return true;
  if(!state.changed){remember();state.changed=true}
  dragging=true;mark22=true;p=q;schedule();return true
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
  const radius=r=>Bell29.margin(r,t);
  const a=q.slot?t+Dock26.u(q)/2:radius(q),b=q.slot?t+Dock26.v(q)/2:Bell29.margin(q,t,true);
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
   const X=q.slot?a:radius(tube),Y=q.slot?b:Bell29.margin(tube,t,true);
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
 try{p={...p,...tube20(next),ports20:list};syncPort();render()}finally{historyBusy22=was}
};
$('front').onclick=()=>scene.front();$('resetCam').onclick=()=>scene.reset();
// Folded-line editor, drawing and scene controls. Inside the application closure.
const view={resize:false,magnet:true,cool:false,draw:false,snap:true,material:'ply',bg:'#a5bd9f',bgChoice:'auto',exploded:false,wire:false,dims:true,selected:0,lid:false,path:true};
let sheet='model',geometry=null,plainShape={...base},lastMaze={},wallChanging=false;
// A complete cross-edge gesture is a single undo step. Restore both
// stacks on pointer capture loss rather than recording partial moves.
let qwDrag29=null;
$('fold3d').risQWHead29=(face,u,v,phase,changing=false)=>{
 if(phase==='start'){
   qwDrag29={from:p,undo:hist.slice(),redo:future22.slice(),changed:false};
   headWarning29='';return
 }
 const a=qwDrag29;if(!a)return false;
 if(phase!=='move'){
   if(phase==='end'&&headWarning29)notify(headWarning29);
   qwDrag29=null;headWarning29='';
   if(!a.changed)return;
   dragging=false;
   if(phase!=='end'||DW29.key(a.from)===DW29.key(p)&&a.from.x===p.x&&a.from.y===p.y){
     p=a.from;hist=a.undo;future22=a.redo;lastProject22=JSON.stringify(p)
   }
   mark22=true;editor();render();return
 }
 if(!['left','right','front'].includes(face))return false;
 const q=fitHead29(face,Math.round(u*10)/10,Math.round(v*10)/10,changing,true);
 if(!q)return false;
 if(DW29.key(p)===face&&p.x===q.x&&p.y===q.y)return true;
 if(!a.changed){remember();a.changed=true}
 p=q;dragging=true;mark22=true;
 if($('driverWall29'))$('driverWall29').value=face;
 if($('v_x'))$('v_x').value=q.x;
 if($('v_y'))$('v_y').value=q.y;
 schedule();return true
};
const foldedScene=makeFoldScene($('fold3d'),(x,y)=>move(x,y,false),wallMove,customMove,onBoxResize);
