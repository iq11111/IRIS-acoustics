// SPDX-License-Identifier: AGPL-3.0-only
// Extend the existing Compare trace and chart. A pin owns its inputs. Its
// solution and any live panel overlay exist only in this page, never in JSON.
const ChartR2=(()=>{
 'use strict';
 const V=VariantsR2, cache=new WeakMap();
 const english=()=>document.documentElement.lang==='en';
 const T=(ru,en)=>english()?en:ru;
 const num=(v,d=2)=>Number.isFinite(v)?String(+v.toFixed(d)).replace('.',english()?'.':','):'—';
 const metric=k=>english()?({db:'Response',spl:'SPL',exc:'Excursion · peak',prExc:'PR excursion · peak',air:'Air speed',z:'Impedance',phase:'Phase',gd:'Group delay',power:'Coil loss',lineZ:'Line load'})[k]:curves[k][0];
 const unit=k=>english()?V.units[k]||'°':curves[k][1];
 const slots=()=>V.state(p).slots;
 const special=()=>!!ref&&!ref.r2;
 const name=q=>{
  const names={sealed:['ЗЯ','Sealed'],vented:['ФИ','Vented'],bp4:['БП-4','BP4'],bp6:['БП-6','BP6'],pr:['ПИ','PR'],
   horn:['Рупор','Horn'],qw:['ЧВ','QW'],bh:['Складной рупор','Folded horn'],isoSealed:['Изобарик ЗЯ','Iso sealed'],isoVented:['Изобарик ФИ','Iso vented']};
  return names[V.kind(q)]?.[english()?1:0]||'—'
 };
 function style(id){
  const dark=isDark12();
  return ({A:[dark?'#81b5ff':'#345ea8',[7,4]],B:[dark?'#5ee7c9':'#007266',[2,3]],C:[dark?'#d8a4ff':'#933ba3',[10,3,2,3]]})[id]||
   [dark?'#ff814a':'#ef5724',[]]
 }
 function compute(slot){
  if(cache.has(slot))return cache.get(slot);
  const q=V.decode(slot.project,Format20.migrate);
  let r=null;
  try{
   const g=projectLine(q);
   r=solveModel(working(q,ventClearance(q)),g)
  }catch(e){if(!(e instanceof RangeError))throw e}
  const item={p:q,r:r?.rows?.length?r:null,id:slot.id,title:slot.title,r2:true};
  cache.set(slot,item);return item
 }
 function items(){return special()?[]:slots().map(compute)}
 function current(){return {p,r:result,id:'',title:T('Сейчас','Current')}}
 const usable=(a,k)=>!!a?.r&&V.supports(a.p,k,a.r)&&Number.isFinite(a.r.rows?.[0]?.[k]);
 function available(k){
  return (result?usable(current(),k):V.supports(p,k))||(special()?usable(ref,k):items().some(a=>usable(a,k)))
 }
 function lines(k){
  return (special()?[{...ref,id:'A'}]:items()).filter(a=>usable(a,k))
 }
 function caption(a){
  const q=a.p,r=a.r,heads=isPair(q)?2:Drivers29.count(q);
  const alignment=name(q)+(heads>1?' × '+heads:'');
  const size=!r?'':q.fold?' · '+num(r.lengthMm/1000,3)+T(' м',' m'):q.horn?' · '+num(q.len)+T(' см',' cm'):' · '+num(r.net,1)+T(' л',' L');
  return alignment+size+' · '+num(q.volts,5)+T(' В',' V')
 }
 function detail(a){
  const q=a.p,r=a.r;
  const pieces=[caption(a)+' RMS',num(q.dist,4)+T(' м',' m')+' / '+num(q.angle,3)+'°',
   'Rs '+num(q.rs,4)+' Ω',num(q.speed,2)+T(' м/с',' m/s')];
  if(r?.gap13?.blocked)pieces.push(T('Порт перекрыт','Outlet blocked'));
  if(q.hp)pieces.push(T('ФВЧ ','HP ')+num(q.hp)+T(' Гц',' Hz')+' · BW '+6*(q.hpOrder??2)+T(' дБ/окт',' dB/oct'));
  if(q.lp)pieces.push(T('ФНЧ ','LP ')+num(q.lp)+T(' Гц',' Hz')+' · BW '+6*(q.lpOrder??2)+T(' дБ/окт',' dB/oct'));
  if(q.thermal!=='cold')pieces.push(T('Нагрев','Heating')+' ('+q.thermal+')');
  if(Number.isFinite(r?.refSpl)&&q.volts>0)pieces.push('0 dB = '+num(r.refSpl)+' dB SPL');
  else pieces.push(T('Своя опора АЧХ','Own response reference'));
  if(r?.limitHz)pieces.push(T('Оценка до ','Estimate to ')+num(r.limitHz)+T(' Гц',' Hz'));
  return pieces.join(' · ')
 }
 // Distinct electrical or observation conditions: still overlay, no implied
 // level matching. Relative response uses each model's own reference level.
 function comparable(a,b,k){
  return ['volts','dist','angle','speed','hp','lp','rs','thermal','coilTemp','measureTemp','hotRe'].every(key=>a.p[key]===b.p[key])
   &&['hp','lp'].every(c=>!a.p[c]||(a.p[c+'Order']??2)===(b.p[c+'Order']??2))
   &&(k!=='db'||a.r?.refSpl===b.r?.refSpl)
 }
 function text(el,s){if(el.textContent!==s)el.textContent=s}
 function sync(){
  const b=$('compare'),m=$('manageR2'),old=$('keyOld');
  if(!m)return;
  const saved=slots(),first=saved[0];
  const temp=special();
  if(!temp){
   const firstItem=first?compute(first):null;
   ref=firstItem?.r?firstItem:null;
   old.hidden=!firstItem;
   old.classList.toggle('r2-pin',!!firstItem);
   if(!firstItem){text(old,'');old.removeAttribute('title')}
  }else old.classList.remove('r2-pin');
  m.title=T('Снимки и сравнение проектов','Snapshots and project comparison');
  m.setAttribute('aria-label',m.title);
  text(m,'A/B'+(saved.length?' · '+saved.length:''));
  text(b,temp?T('Снять сравнение','End comparison'):first?T('Снять ','Remove ')+first.id:T('Сравнить','Compare'));
  b.title=temp?T('Вернуться к снимкам','Resume snapshots'):first?T('Убрать снимок ','Remove snapshot ')+first.id:T('Зафиксировать текущую кривую','Pin current curve');
  b.classList.toggle('on',!!(temp||first));
  m.classList.toggle('on',!!saved.length)
 }
 function refresh(q){
  SwitchR2.checkSize(q);
  if(JSON.stringify(p)===JSON.stringify(q))return;
  remember();p=q;syncHistory22();backup21.later();sync();updateThermalDelta();
  setCurve(available(curve)?curve:'db')
 }
 function endSpecial(){
  ref=null;sync();updateThermalDelta();setCurve(available(curve)?curve:'db')
 }
 function add(q,title){
  if(pendingSignal21())throw Error(T('Завершите ввод сигнала.','Complete the signal input.'));
  if(q.ortho27||special())throw Error(T('Используйте отдельное сравнение этого режима.','Use this mode’s separate comparison.'));
  if(slots().length>=V.ids.length)throw Error(T('Снимите один из трёх снимков.','Remove one of the three snapshots.'));
  const out=V.add(p,q,title.trim()||defaultTitle(q),Format20.project);
  const slot=V.state(out).slots.find(s=>!slots().some(a=>a.id===s.id));
  const item=compute(slot);
  if(!item.r)throw Error(T('Нет расчёта для снимка. Проверьте проект.','No result to pin. Check the project.'));
  if(q===p&&skinLayer31?.source===result)item.layer31={...skinLayer31,source:item.r,pts:structuredClone(skinLayer31.pts)};
  refresh(out)
 }
 function defaultTitle(q){
  return (q.project||q.name||name(q)).replace(/[\x00-\x1f]/g,' ').trim().slice(0,80)||name(q)
 }
 function newDocument(){
  ref=null;zoom31=null
 }
 function offer(anchor){
  if(!anchor||!slots().length)return;
  const wrap=node('label','',''),box=node('input','keepR2');
  box.type='checkbox';box.checked=true;
  wrap.className='r2-keep';wrap.append(box,document.createTextNode(T('Оставить снимки и шкалы для сравнения','Keep snapshots and scales for comparison')));
  anchor.after(wrap)
 }
 function fromWizard(q,dialog){
  return dialog.querySelector('#keepR2')?.checked?SwitchR2.checkSize(V.carry(q,p)):q
 }
 function quick(){
  try{
   if(special())return endSpecial();
   if(slots().length)return refresh(V.remove(p,slots()[0].id));
   if(!result)return notify(T('Сначала проверьте расчёт.','Check the calculation first.'));
   add(p,'');notify(T('Снимок A сохранён. Добавьте другие через A/B.','Snapshot A saved. Add others with A/B.'))
  }catch(e){notify(e.message)}
 }
 function mark(a,el,k,frequency,limit){
  const valid=usable(a,k),v=valid&&frequency<=limit(a.r)?valueAt(a.r,k,frequency):null;
  const reading=!a.r?T('нет расчёта','no calculation'):!valid?T('нет величины','unavailable'):
   Number.isFinite(v)?num(v,2)+' '+unit(k):T('вне полосы','out of band');
  el.style.setProperty('--curve-r2',style(a.id)[0]);
  el.dataset.pin=a.id;
  const desc=a.id+' · '+a.title+' · '+caption(a)+' · '+reading;
  text(el,desc);el.title=desc+' · '+a.p.name+' · '+detail(a)
 }
 function legend(k,hz,limit){
  const pins=items(),rows=$('morePinsR2'),note=$('conditionsR2');
  if(!rows)return;
  const left=Math.max(0,pins.length-1);
  while(rows.childElementCount>left)rows.lastChild.remove();
  while(rows.childElementCount<left){const e=document.createElement('span');e.className='r2-pin';rows.append(e)}
  rows.hidden=!left;
  pins.forEach((a,i)=>mark(a,i?rows.children[i-1]:$('keyOld'),k,hz,limit));
  note.hidden=!slots().length;
  if(note.hidden)return;
  const msg=pins.some(a=>!comparable(current(),a,k))?T('Условия или опоры различаются','Different conditions or references'):T('Без выравнивания','No level matching');
  text(note,special()?T('Снимки на паузе · завершите специальное сравнение','Snapshots paused · finish the live comparison'):
   T('Сейчас ','Current ')+num(p.volts,5)+' V RMS · '+num(p.dist,3)+' m · '+num(p.angle)+'° · '+msg+' · A/B')
 }
 function node(tag,id='',label=''){
  const el=document.createElement(tag);if(id)el.id=id;
  el.setAttribute('translate','no');if(label)el.textContent=label;
  return el
 }
 function button(id,label,action){
  const b=node('button',id,label);b.type='button';b.className='outline';b.onclick=action;return b
 }
 function pop(title){
  const d=node('dialog','deskR2'),bar=node('div'),body=node('div','bodyR2'),warning=node('div','warningR2');
  bar.className='r2-head';bar.append(node('h2','titleR2',title),button('closeR2',T('Закрыть','Close'),()=>d.close()));
  warning.setAttribute('role','alert');d.setAttribute('aria-labelledby','titleR2');
  d.append(bar,warning,body);d.onclose=()=>d.remove();
  d.addEventListener('keydown',e=>e.stopPropagation());
  document.body.append(d);
  return {d,body,warn:e=>text(warning,e?.message||'')}
 }
 function manage(){
  const {d,body,warn}=pop(T('Сравнение проектов','Compare projects'));
  function paint(){
   body.replaceChildren();
   const list=node('div','pinsR2');
   for(const a of [current(),...slots().map(compute)]){
    const row=node('div');row.className='r2-row';row.style.setProperty('--curve-r2',style(a.id)[0]);
    const head=node('div');head.className='r2-head';
    head.append(node('strong','',a.id?a.id+' · '+a.title:a.title+' · '+a.p.project));
    if(a.id)head.append(button('removeR2'+a.id,T('Убрать ','Remove ')+a.id,()=>{
     try{refresh(V.remove(p,a.id));warn();paint();$('closeR2').focus()}catch(e){warn(e)}
    }));
    row.append(head,node('div','',a.p.name+' · '+name(a.p)),node('small','',detail(a)));
    if(!usable(a,curve))row.append(node('strong','',!a.r?T('Расчёт недоступен','No calculation'):metric(curve)+T(' недоступно',' unavailable')));
    list.append(row)
   }
   body.append(list);
   if(special()){
    body.append(button('resumeR2',T('Завершить специальное сравнение','End live comparison'),()=>{endSpecial();paint()}))
   }else if(slots().length<V.ids.length){
    const title=node('input','labelR2'),label=node('label','',T('Название снимка','Snapshot name'));
    title.type='text';title.maxLength=80;title.placeholder=defaultTitle(p);label.append(title);
    const actions=node('div');actions.className='r2-actions';
    function capture(q){
     try{add(q,title.value);warn();paint();$('closeR2').focus()}catch(e){warn(e)}
    }
    const pin=button('pinR2',T('Запомнить текущий','Pin current'),()=>capture(p));
    pin.disabled=!result;pin.className='primary';
    const file=node('input','fileR2');file.type='file';file.accept='.json,application/json';file.hidden=true;
    const pick=button('importR2',T('Добавить из JSON','Add from JSON'),()=>file.click());
    file.onchange=async()=>{
     const f=file.files[0],initial=p;if(!f)return;file.value='';
     try{
      if(f.size>32000000)throw Error(T('Файл больше 32 МБ.','File exceeds 32 MB.'));
      const s=await f.text();
      if(!d.open||!file.isConnected||p!==initial)return;
      if(s.includes('�'))throw Error(T('Нужен JSON в UTF-8.','Use a UTF-8 JSON file.'));
      const q=Format20.migrate(JSON.parse(s));capture(q)
     }catch(e){warn(e)}
    };
    actions.append(pin,pick,file);body.append(label,actions)
   }else body.append(node('p','',T('Сохранено три снимка. Чтобы добавить другой, уберите один.','Three snapshots saved. Remove one to add another.')));
   const fine=node('details','rulesR2');
   fine.append(node('summary','',T('Условия и сохранение','Conditions and saving')));
   fine.append(node('p','',T(
    'Снимок хранит входные данные активного короба. Из JSON берётся только текущий короб. При открытии расчёт повторяется. CSV относится к текущему варианту.',
    'Snapshots store the active enclosure inputs. JSON adds only its current enclosure. Curves are recalculated on open. CSV exports the current setup.')),
    node('p','',T(
    'У каждого варианта своё напряжение RMS до фильтров и своя опора АЧХ. SPL от 20 мкПа RMS. Сравниваются основные кривые без салона, комнаты, замеров и вклада панелей. Пороги относятся к текущему коробу.',
    'Each setup keeps its RMS voltage before filters and its response reference. SPL re 20 µPa RMS. Base curves exclude cabin, room, measured and panel overlays. Thresholds refer to the current enclosure.')),
    node('p','',T(
    'Точка у оформления означает сохранённый вариант. Размеры, динамики, порты и сигнал раздельные. Название проекта, частота анализа, снимки и шкалы общие. Прежние версии откроют только активный короб.',
    'A dot marks a saved alignment. Dimensions, drivers, ports and signal are separate. Project title, analysis cursor, pins and scales are shared. Earlier versions open only the active enclosure.')));
   body.append(fine)
  }
  paint();d.showModal()
 }
 let bounds=null,sharedEnd=null;
 // A fixed frequency window only affects the viewport. A tuning lock or
 // slider may place the unchanged analysis cursor outside that window.
 function axisEnd(k){
  const band=$('band'),end=V.state(p).axes[k]?.[2];
  if(end){
   if(sharedEnd===null)sharedEnd=band.value;
   if(+band.value!==end)band.value=String(end)
  }else if(sharedEnd!==null){
   band.value=sharedEnd;sharedEnd=null
  }
  return +band.value
 }
 function changeEnd(){
  const fixed=V.state(p).axes[curve];
  if(!fixed?.[2])return false;
  try{setScale(curve,[fixed[0],fixed[1],+$('band').value])}
  catch(error){axisEnd(curve);notify(error.message)}
  return true
 }
 function noResult(){
  bounds=null;axisEnd(curve);
  const lock=$('limitR2');if(!lock)return;
  lock.disabled=true;
  for(const id of ['outsideR2','conditionsR2','keyOld','morePinsR2','wideNote29'])if($(id))$(id).hidden=true;
  graph.removeAttribute('aria-valuenow');graph.removeAttribute('aria-valuetext')
 }
 function scale(k,lo,hi,low,high,beyond){
  const el=$('limitR2'),warning=$('outsideR2'),fixed=V.state(p).axes[k];
  bounds={k,lo,hi};
  if(!el)return;
  el.disabled=!result||!Object.hasOwn(V.units,k);
  const label=k==='phase'?T('Фаза от −180° до 180°','Phase from −180° to 180°'):metric(k)+' · '+(fixed?T('Изменить закреплённую шкалу','Edit locked axis'):T('Настроить шкалы','Set axes'));
  el.title=label;el.setAttribute('aria-label',label);el.setAttribute('aria-pressed',String(!!fixed));
  const mode=fixed?.[2]?'xy':String(!!fixed);
  if(el.dataset.mode!==mode){
   el.dataset.mode=mode;
   el.innerHTML='<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="'+(fixed?'M8 10V7a4 4 0 0 1 8 0v3':'M8 10V7a4 4 0 0 1 8 0')+'M12 14v3"/></svg> '+(fixed?.[2]?'XY':'Y')
  }
  const clipped=(fixed||(k==='db'&&zoom31!=null))&&((low<lo?'↓':'')+(high>hi?'↑':''));
  warning.hidden=!clipped&&!beyond;
  if(!warning.hidden)text(warning,(clipped||'')+(beyond?'→':'')+T(' Вне шкалы',' Outside scale'));
  if(el.dataset.low!==String(lo))el.dataset.low=String(lo);
  if(el.dataset.high!==String(hi))el.dataset.high=String(hi)
 }
 function setScale(k,limits){
  if(k==='db')zoom31=null;
  refresh(V.range(p,k,limits));draw()
 }
 function rangeDialog(){
  if(!bounds||curve!==bounds.k||!result)return;
  const {k,lo,hi}=bounds,{d,body,warn}=pop(metric(k)+' · '+unit(k));
  const form=node('form'),fields=node('div'),controls=node('div');
  fields.className='r2-inputs';controls.className='r2-actions';
  const input=(id,s,v)=>{
   const label=node('label','',s),i=node('input',id);
   i.inputMode='decimal';i.type='text';i.required=true;i.maxLength=28;
   i.value=english()?String(v):String(v).replace('.',',');label.append(i);fields.append(label);return i
  };
  const min=input('minR2',T('Минимум','Minimum'),lo),max=input('maxR2',T('Максимум','Maximum'),hi);
  const value=i=>{
   const s=i.value.trim().replace(',','.');
   return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)?Number(s):NaN
  };
  const save=button('applyR2',T('Закрепить','Lock'),null);save.type='submit';save.className='primary';
  controls.append(save,button('autoR2',T('Авто','Auto'),()=>{setScale(k,null);d.close()}));
  const band=node('label','',T('Полоса частот','Frequency range')),end=node('select','endR2');
  const choices=[[0,T('Общая для графиков','Shared by all graphs')],...V.ends.map(f=>[f,'10 – '+f+T(' Гц',' Hz')])];
  for(const [v,s] of choices)end.add(new Option(s,String(v)));
  end.value=String(V.state(p).axes[k]?.[2]||0);band.append(end);
  form.append(fields,band,controls);
  form.onsubmit=e=>{
   e.preventDefault();
   try{
    const limits=[value(min),value(max)];
    if(+end.value)limits.push(+end.value);
    if(!V.rangeOK(k,limits)){
     warn(Error(T('Проверьте границы. Максимум должен быть больше минимума.','Check limits. Maximum must exceed minimum.')));
     min.focus();return
    }
    setScale(k,limits);d.close()
   }catch(error){warn(error)}
  };
  body.append(form,node('p','',T('Границы сохраняются для этого графика. Выберите свою полосу или оставьте общую. Шкала не меняет частоту анализа.','Limits are saved per graph. Pick a frequency range or use the shared one. The analysis frequency is unchanged.')));
  d.showModal();min.focus();min.select()
 }
 function floor(value){
  zoom31=value;
  if(V.state(p).axes.db)refresh(V.range(p,'db',null));
  draw()
 }
 function install(head,band){
  const manageButton=button('manageR2','A/B',manage),lock=button('limitR2','Y',rangeDialog);
  for(const b of [manageButton,lock])b.setAttribute('aria-haspopup','dialog');
  head.append(manageButton);band.prepend(lock);
  const other=node('span','morePinsR2'),note=button('conditionsR2','',manage),warning=node('small','outsideR2');
  note.hidden=other.hidden=warning.hidden=true;warning.setAttribute('role','status');
  $('compare').setAttribute('translate','no');$('keyOld').setAttribute('translate','no');
  $('keyOld').after(other,note,warning);sync()
 }
 return Object.freeze({install,quick,newDocument,offer,fromWizard,available,lines,sync,comparable,current,legend,style,scale,floor,usable,unit,axisEnd,changeEnd,noResult})
})();
