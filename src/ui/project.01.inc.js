const Format20=(()=>{
 const key='iris.box-project', revision=1;
 function project(q){
  const params={...q};if(!params.overlays29)delete params.overlays29;if(!params.duo29)delete params.duo29;if(!params.stock22)delete params.stock22;if(params.isoLayout22==='face')delete params.isoLayout22;if(params.bp22==null)delete params.bp22;
  if(!params.ortho27)delete params.ortho27;if(!params.activePR25)delete params.activePR25;if(params.pr25==null)delete params.pr25;if(params.nosov26==null)delete params.nosov26;
  if(!params.ports20&&params.tubeId28===1)delete params.tubeId28;
  if(!params.portWall26||params.portWall26==='front')delete params.portWall26;
  for(const k of ['pr24','shape29','solid18','furniture18','flow18','fins18','lt18','horn18','qw19','side22','foam20','ports20','twin21','rated21'])if(params[k]==null)delete params[k];
  return {app:'IRIS',format:key,schemaVersion:revision,version:29,params}
 }
 function migrate(data){
  if(!data||typeof data!=='object'||!['IRIS','RIS BoxLab'].includes(data.app)||!data.params||Array.isArray(data.params)||typeof data.params!=='object')throw Error('Нужен проект IRIS или RIS BoxLab.');
  if(data.format!=null&&data.format!==key)throw Error('Другой формат проекта. Исходный файл сохранён без изменений.');
  const from=data.schemaVersion??0;
  if(!Number.isInteger(from)||from<0||from>revision)throw Error('Эта схема проекта пока не поддерживается. Откройте файл в более новой версии IRIS.');
  if(from===0&&Number(data.version)>29)throw Error('Для открытия этого файла нужна более новая версия IRIS.');
  if(from!==0&&data.format!==key)throw Error('В файле отсутствует обозначение формата проекта.');
  const q={...data.params};
  if(![.732,.85,.98,1].includes(q.end))throw Error('Проверьте параметр концевой поправки порта в исходном проекте.');
  if(from===0){q.ports20??=null;q.foam20??=null}
  if(from===revision){
   const unrecognized=Object.keys(q).filter(k=>!Object.hasOwn(base,k));
   if(unrecognized.length)throw Error('Проект содержит неподдерживаемые параметры. Чтобы сохранить их, откройте файл в соответствующей версии IRIS.');
  }
  return validate(q)
 }
 return {project,migrate};
})();

const storage='iris.boxlab.v29';
let restoreFailed15=false;
// IRIS 29.1. Logical snapshots of committed project parameters only, not UI, track or bridge state.
function flushProject11(){backup21.flush()}
function openBackup21(){backup21.open()}
const backup21=(()=>{
 const key='iris.boxlab.v29',stampKey=key+'.point',dbName=key+'.history.'+location.pathname;
 const limit=12,cap=64000000;
 let db,booting=false,bootText='',protect=false,ready=false,dbOK=false,lsOK=false,clockId=0;
 let current=null,lastText='',error='',loading=false,ticks=0,lastAt=0,dialog=null,signal=null;
 let disk=null,diskDue=0,queued=null,saving=false,failDisk=false,lastDisk=0,stampDisk=0,serial=0;
 let work=Promise.resolve(),revision=0,dbDenied=false;
 const time=at=>new Date(at).toLocaleString('ru-RU',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const unique=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>x.toString(16).padStart(2,'0')).join('');
 function fromRaw(raw){
  if(typeof raw!=='string'||raw.length>32000000)throw Error('Проверьте размер резервного проекта.');
  const q=validate(JSON.parse(raw));
  // Match ordinary project import. Never restore an incomplete or unsupported project.
  return Format20.migrate(Format20.project(q))
 }
 function content(raw){
  const text=JSON.stringify(Format20.project(fromRaw(raw)));
  if(new Blob([text]).size>32000000)throw Error('Проект больше 32 МБ. Упростите STL перед сохранением.');
  return text
 }
 const meta=({id,at,name,caption,size})=>({id,at,name,caption,size});
 function make(raw,q,at=Math.max(Date.now(),lastAt+1),id){
  return {raw,at,id:id||String(at).padStart(15,'0')+'-'+unique(),size:raw.length,
    name:q.project||'Проект',caption:[q.fold==='bh'?'Складной рупор':q.fold?'ЧВ':q.horn?'Рупор':q.activePR25?'ПИ':q.vent?'ФИ':'ЗЯ',
    [q.w,q.h,q.d].map(n=>n18(n,2)).join(' × ')+' мм',q.name].join(' · ')}
 }
 function openDB(){
  return new Promise((ok,no)=>{
   const req=indexedDB.open(dbName,1);
   req.onupgradeneeded=()=>{for(const k of ['data','index'])req.result.createObjectStore(k)};
   req.onsuccess=()=>{const d=req.result;d.onversionchange=()=>{d.close();dbOK=false;dbDenied=true;paint()};ok(d)};
   req.onblocked=req.onerror=()=>no(Error('История браузера недоступна.'))
  })
 }
 function read(store,id){
  return new Promise((ok,no)=>{
   const s=db.transaction(store,'readonly').objectStore(store),r=id==null?s.getAll():s.get(id);
   r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)
  })
 }
 async function entries(){return (await read('index')).filter(i=>i&&Number.isFinite(i.at)&&typeof i.id==='string').sort((a,b)=>b.at-a.at)}
 function store(snap){
  return new Promise((ok,no)=>{
   let tx;
   try{tx=db.transaction(['data','index'],'readwrite',{durability:'strict'})}catch{tx=db.transaction(['data','index'],'readwrite')}
   tx.oncomplete=ok;tx.onabort=()=>no(tx.error||Error('Не удалось записать историю.'));
   const data=tx.objectStore('data'),idx=tx.objectStore('index');
   data.put(snap.raw,snap.id);idx.put(meta(snap),snap.id);
   const request=idx.getAll();
   request.onsuccess=()=>{
    let n=0,total=0;
    for(const entry of request.result.sort((a,b)=>b.at-a.at)){
     total+=entry.size;
     if(++n>limit||total>cap){idx.delete(entry.id);data.delete(entry.id)}
    }
   }
  })
 }
 function local(snap){
  try{
   // localStorage replaces a single item atomically. Keep the v20 key untouched.
   localStorage.setItem(key,snap.raw);lsOK=true;
   try{localStorage.setItem(stampKey,JSON.stringify(meta(snap)))}catch{}
  }catch{lsOK=false}
 }
 function write(snap){
  lastAt=snap.at;current=snap;local(snap);dbOK=false;
  if(db){
   loading=true;
   work=work.catch(()=>{}).then(()=>store(snap)).then(()=>{
    if(current===snap){dbOK=true;dbDenied=false}
   },()=>{if(current===snap)dbDenied=true}).finally(()=>{
    if(current===snap){loading=false;paint();drawHistory()}
   })
  }
  if(disk)scheduleDisk(snap);
  paint()
 }
 function capture(force=false){
  if(bridge19.enabled||booting||!ready)return false;
  try{
   const text=JSON.stringify(p);
   if(protect&&text===bootText&&!force)return false;
   if(!force&&lastText===text){if(error){error='';paint()}return true}
   const q=fromRaw(text),raw=JSON.stringify(q);
   if(raw.length>32000000||new Blob([raw]).size>32000000)throw Error('Слишком большой проект. Сохраните упрощённую копию.');
   if(!force&&raw===current?.raw){lastText=text;error='';paint();return true}
   const snap=make(raw,q);
   if(protect){protect=false;restoreFailed15=false}
   error='';lastText=text;write(snap);return true
  }catch(e){error='Новая копия не записана. '+e.message;paint();return false}
 }
 function flush(){
  if(bridge19.enabled)return;
  clearTimeout(saveTimer);saveTimer=0;clearTimeout(clockId);clockId=0;
  capture()
 }
 function later(){
  if(bridge19.enabled)return;
  clearTimeout(saveTimer);saveTimer=setTimeout(flush,320);
  if(!clockId)clockId=setTimeout(flush,1500)
 }
 function warning(){
  if(error)return error;
  if(booting)return 'Читаю последнюю копию…';
  if(protect)return 'Последнюю запись не удалось прочитать. Она не будет заменена до следующего изменения.';
  if(!current)return 'Копий пока нет.';
  if(!lsOK&&!dbOK&&!loading)return 'Автосохранение недоступно. Сохраните проект вручную в JSON.';
  if(!lsOK&&loading)return 'Записываю в историю браузера…';
  const base=(lsOK&&dbOK?'Сохранено в браузере':dbOK?'Сохранено в истории браузера':'Сохранена быстрая копия')+' · '+time(current.at);
  return base+(dbDenied&&!dbOK?' · История недоступна. Скачайте проект или выберите папку.':'')
 }
 function diskText(){
  if(!disk)return 'Резервная папка не выбрана.';
  if(failDisk)return 'Нет записи в папку «'+disk.name+'». Проверьте права и свободное место. Скачайте JSON вручную.';
  return 'Папка «'+disk.name+'»'+(lastDisk?' · запись '+time(lastDisk):'')+(saving?' · идёт запись…':queued?' · есть изменения':'')
 }
 function paint(){
  const issue=!!(error||protect||failDisk||dbDenied||(!lsOK&&!dbOK&&!loading&&!booting&&current));
  if(signal){
   signal.title='Автосохранение и восстановление. '+warning()+(disk?' '+diskText():'');
   signal.setAttribute('aria-label',signal.title);
   signal.dataset.state=issue?'bad':booting||loading?'pending':'ok'
  }
  if(dialog?.open){
   $('b21msg').textContent=warning();$('b21diskInfo').textContent=diskText();
   $('b21msg').classList.toggle('b21warn',issue);$('b21diskInfo').classList.toggle('b21warn',failDisk);
   $('b21stop').hidden=!disk;$('b21dir').textContent=disk?'Сменить папку':'Выбрать папку';
   $('b21now').disabled=booting||saving
  }
 }
 function restore(q){
  const prev=p;
  try{
   replace(q);
   if(p!==q)throw Error('Не удалось открыть. Проверьте размеры и монтаж.');
   hiddenMarkers15.clear();lastMaze={};plainShape={...base};
   if(isElbow(q))showElbow();
   window.loadedProject20?.()
  }catch(e){
   if(p!==prev){p=prev;editor();render()}
   throw e
  }
 }
 async function init(){
  if(bridge19.enabled)return;
  booting=true;protect=restoreFailed15;bootText=JSON.stringify(p);
  signal=document.createElement('button');signal.id='backup21';signal.type='button';
  signal.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2.4 7M3 5v6h6M12 7v5l3 2"/></svg><i></i>';
  signal.onclick=openBackup21;$('title').after(signal);paint();
  document.addEventListener('visibilitychange',()=>{if(document.hidden){flush();if(queued)void drain()}});
  window.addEventListener('pagehide',flush);
  let onDisk=null,stored=null;
  try{
   const raw=localStorage.getItem(key);if(raw){
    const value=fromRaw(raw);
    let point=null;try{point=JSON.parse(localStorage.getItem(stampKey))}catch{}
    const at=Number.isFinite(point?.at)&&point?.size===raw.length?point.at:0;
    stored=make(raw,value,at,at?point.id:null);
    lsOK=true;lastAt=at
   }
  }catch{protect=true}
  try{
   db=await openDB();const ls=await entries();
   for(const row of ls){
    try{
     const raw=await read('data',row.id);const q=fromRaw(raw);
     onDisk={...row,raw,q};break
    }catch{}
   }
  }catch{dbDenied=true}
  // Do not replace any input made while the browser was opening the journal.
  const unedited=JSON.stringify(p)===bootText;
  if(unedited&&onDisk&&(!stored||(stored.at&&onDisk.at>stored.at))){
   try{
    if(onDisk.raw!==stored?.raw)restore(onDisk.q);
    const {q,...snap}=onDisk;current=snap;lastAt=snap.at;dbOK=true;local(snap);
    protect=restoreFailed15=false;lastText=JSON.stringify(p);
    notify('Открыта последняя проверенная копия · '+time(snap.at))
   }catch{protect=true}
  }else if(unedited&&stored){
   current=stored;dbOK=onDisk?.raw===stored.raw;
   if(dbOK||!db)lastText=JSON.stringify(p);
   else current=null
  }
  booting=false;ready=true;paint();flush();drawHistory()
 }
 // A directory handle lives only in this tab, and only after explicit user selection.
 // New unique snapshots, never rotate or delete files in a user-selected directory.
 function scheduleDisk(snap,now=false){
  if(!disk)return;
  queued=snap;clearTimeout(diskDue);
  const wait=now?0:Math.max(0,stampDisk+30000-Date.now());
  diskDue=setTimeout(drain,wait);paint()
 }
 async function drain(){
  if(!disk||!queued||saving)return;
  clearTimeout(diskDue);
  const folder=disk,snap=queued;
  queued=null;saving=true;failDisk=false;paint();
  try{
   const json=content(snap.raw),date=new Date(snap.at).toISOString().replaceAll(':','-');
   const name='IRIS29_'+date+'_'+unique()+'.json';
   try{await folder.getFileHandle(name);throw Error('Имя уже занято.')}catch(e){if(e.name!=='NotFoundError')throw e}
   if(folder!==disk)return;
   const file=await folder.getFileHandle(name,{create:true});
   if((await file.getFile()).size!==0)throw Error('Файл уже содержит данные.');
   const stream=await file.createWritable();
   try{await stream.write(json);await stream.close()}catch(e){try{await stream.abort()}catch{}throw e}
   if(await(await file.getFile()).text()!==json)throw Error('Данные записались не полностью.');
   if(folder===disk)lastDisk=stampDisk=Date.now();
  }catch{if(folder===disk){failDisk=true;stampDisk=Date.now()}}
  finally{
   saving=false;if(queued&&disk)scheduleDisk(queued);paint()
  }
 }
 async function selectDisk(){
  if(bridge19.enabled||typeof window.showDirectoryPicker!=='function')return;
  try{
   const next=await window.showDirectoryPicker({mode:'readwrite',id:'iris-projects-21'});
   if(!next)return;
   if(next.requestPermission&&await next.requestPermission({mode:'readwrite'})!=='granted')throw Error('Нет доступа к папке.');
   clearTimeout(diskDue);disk=next;failDisk=false;queued=null;lastDisk=stampDisk=0;
   if(capture()&&current)scheduleDisk(current,true);
   paint()
  }catch(e){if(e.name!=='AbortError'&&dialog?.open)$('b21diskInfo').textContent='Не удалось выбрать папку. Проверьте права браузера или сохраните JSON вручную.'}
 }
 async function drawHistory(){
  if(!dialog?.open)return;
  const tag=++revision,d=dialog;
  let points=[];
  if(db)try{points=await entries()}catch{}
  if(tag!==revision||!d.open)return;
  if(current&&lsOK&&!points.some(m=>m.id===current.id))points.unshift(meta(current));
  const box=$('b21list');
  box.replaceChildren();
  if(!points.length){box.textContent=booting?'Читаю записи…':'История пока пуста.';return}
  for(const s of points){
   const here=s.id===current?.id;
   const item=document.createElement('div');item.className='b21item';
   const title=document.createElement('div');
   const name=document.createElement('b'),info=document.createElement('small'),date=document.createElement('span');
   name.textContent=s.name;info.textContent=s.caption;
   date.textContent=(s.at?time(s.at):'Последняя запись')+(here?' · открыто':'');
   title.append(date,name,info);
   const get=async()=>{
    const raw=current?.id===s.id?current.raw:await read('data',s.id);
    if(typeof raw!=='string')throw Error('Запись уже обновилась.');
    return raw
   };
   const button=(label,fn)=>{const a=document.createElement('button');a.type='button';a.className='outline';a.textContent=label;
    a.onclick=async()=>{try{await fn()}catch(e){if(d.open)$('b21note').textContent='Эту копию прочитать не удалось. Выберите другую. '+e.message}};
    return a};
   const take=button('Восстановить',async()=>{
    const q=fromRaw(await get());
    if(!d.open)return;
    const prompt=$('b21ask');prompt.hidden=false;
    $('b21selection').textContent='Открыть «'+s.name+'» от '+time(s.at)+'? Текущий проект можно будет вернуть через «Отменить действие».';
    $('b21cancel').onclick=()=>prompt.hidden=true;
    $('b21confirm').onclick=()=>{
     try{
      flush();restore(q);flush();
      d.close();notify('Открыта копия от '+time(s.at))
     }catch(e){prompt.hidden=true;$('b21note').textContent=e.message}
    };
    prompt.scrollIntoView({block:'nearest'});$('b21cancel').focus()
   });
   take.disabled=!!here;
   const out=button('JSON',async()=>download('IRIS-26-копия-'+s.at+'.json',content(await get()),'application/json'));
   out.title='Скачать эту копию проекта';
   item.append(title,take,out);box.append(item)
  }
 }
 function open(){
  if(bridge19.enabled){notify('В сеансе агента история отключена. Сохраните проект вручную через «Файл».');return}
  if(dialog?.open)return;
  flush();
  const can=typeof window.showDirectoryPicker==='function';
  const d=dialog=lab18('Автосохранение и восстановление','IRIS 29.1',
   '<div id="b21msg" role="status"></div><p>Сохраняются применённые изменения проекта. Черновики окон и музыка в копию не входят. Откройте этот же HTML в том же браузере и профиле, чтобы вернуться к работе.</p>'+
   '<div class="b21row"><button id="b21now" type="button" class="i18primary">Сохранить сейчас</button><button id="b21json" type="button" class="outline">Скачать JSON</button></div>'+
   '<h3>Резервная папка</h3><div id="b21diskInfo"></div>'+
   (can?'<p>После выбора папки проект сразу запишется в новый JSON. Пока вкладка открыта, при изменениях добавляется до одной копии в 30 секунд. Старые файлы остаются в папке. В следующем сеансе выберите папку заново.</p>':'<p>В этом браузере нет доступа к папке. Скачивайте JSON вручную или откройте файл в настольном Edge или Chrome.</p>')+
   '<div class="b21row"><button class="outline" type="button" id="b21dir" '+(!can?'hidden':'')+'>Выбрать папку</button><button type="button" class="outline" id="b21stop" hidden>Отключить папку</button></div>'+
   '<h3>История в браузере</h3><p>До 12 последних состояний. Для крупных проектов записей может быть меньше. Браузер может очистить историю. При резком отключении питания последние правки могут не успеть записаться.</p>'+
   '<div id="b21note" class="b21warn" role="status"></div><div id="b21ask" hidden><p id="b21selection"></p><div class="b21row"><button id="b21cancel" type="button" class="outline">Отмена</button><button type="button" class="i18primary" id="b21confirm">Открыть копию</button></div></div><div id="b21list"></div>');
  d.id='backupDialog21';
  $('b21now').onclick=()=>{
   if(protect&&JSON.stringify(p)===bootText){$('b21note').textContent='Сначала сохраните текущий проект через «Скачать JSON». Исходная запись защищена до внесения изменений.';return}
   if(capture(true)&&disk)scheduleDisk(current,true)
  };
  $('b21json').onclick=()=>$('save').click();
  $('b21dir').onclick=selectDisk;
  $('b21stop').onclick=()=>{clearTimeout(diskDue);disk=queued=null;failDisk=false;lastDisk=0;paint()};
  d.addEventListener('close',()=>{if(dialog===d)dialog=null},{once:true});
  paint();drawHistory()
 }
 return {init,flush,later,open}
})();

function cleanPorts20(v,wall='front',primary=1){
 if(v==null)return null;
 if(!Array.isArray(v)||v.length>3||v.some(x=>!x||!['pd','pl','px','py'].every(k=>Number.isFinite(x[k])&&x[k]>=0&&x[k]<=5000)||x.pd<10||x.pd>600||x.pl<3||x.px>3000||x.py>3000))throw Error('Проверьте набор круглых труб. Поддерживаются до четырёх труб в общей камере.');
 if(!v.length)return null;
 const used=new Set([primary]);
 return v.map(t=>{
   const portWall26=t.portWall26??wall,tubeId28=t.tubeId28??[1,2,3,4].find(n=>!used.has(n));
   if(typeof portWall26!=='string'||!Object.hasOwn(Dock26.names,portWall26))throw Error('Неизвестная стенка трубы.');
   if(![1,2,3,4].includes(tubeId28)||used.has(tubeId28))throw Error('Проверьте номера труб. Нужны разные номера от 1 до 4.');
   used.add(tubeId28);return tube20({...t,tubeId28,portWall26})
 })
}
function portsReport20(q,r){
 if(!r?.ports20)return '';
 const b=[...r.ports20].sort((a,b)=>a.tubeId28-b.tubeId28);
 return '<p><b>Труб · '+b.length+' &nbsp; Общая Fb '+fmt(r.fb)+' Гц</b> · полезный объём '+fmt(r.net,2)+' л · сечение '+fmt(b.reduce((a,t)=>a+t.area,0)/100,1)+' см²</p>'+
 table(['Стенка','Ø / L, мм','Зазор, мм','Объём, л','Пик, м/с'],b.map(t=>['№'+t.tubeId28+' · '+tubeNames28[t.portWall26],fmt(t.pd)+' / '+fmt(t.pl),fmt(t.gap),fmt(t.litres,3),fmt(Math.max(t.peak,t.gapPeak))]))+
 '<p>Пик за 10–1000 Гц при '+fmt(q.volts,2)+' В RMS с учётом зазора до противоположной стенки. Рабочая оценка ниже '+fmt(r.limitHz,0)+' Гц. Выше показана экстраполяция.</p>'
}
function cutTubes28(q){
 return tubes20(q).map((a,i)=>{
  const face=a.portWall26||'front',side=face==='left'||face==='right',flat=face==='top'||face==='bottom',off=side?q.t:0,vOff=flat?q.t:off;
  return {...a,face,side,flat,id:a.tubeId28||i+1,U:a.px-off,V:a.py-vOff,w:(side?q.d:q.w)-2*off,h:(flat?q.d:q.h)-2*vOff}
 }).sort((a,b)=>a.id-b.id)
}
function tubeCuts20(q){
 return '<h3>Трубы · разметка на деталях</h3>'+table(['№','Стенка','Ø выреза, мм','U / V, мм','L, мм'],cutTubes28(q).map(v=>[v.id,Dock26.names[v.face],fmt(v.pd+6,2),fmt(v.U,2)+' / '+fmt(v.V,2),fmt(v.pl,2)]))+
 '<p>U на фасаде и задней стенке от левого края при взгляде со стороны фасада, на боковинах от переднего торца детали. V от верхнего края детали. На крышке и дне U от левого края, V от переднего торца детали без фасада. L от наружной поверхности. Толщина стенки трубы принята 3 мм. Сверьте посадку перед вырезанием.</p>'
}
function warnOneTube20(){
 return notify('Этот анализ рассчитан для одного канала. Для нескольких труб откройте «Порт» и сравните их скорости в общей камере.')
}
const tubeNames28={front:'Фасад',back:'Тыл',right:'Справа',left:'Слева',top:'Крышка',bottom:'Дно'};
const palette28=['#62c4fa','#f6a54a','#4cddbe','#c8a9ff','#ff839a'];
function tag28(k){return '<b class="id28" style="background:'+palette28[k]+'">'+(k||'Д')+'</b>'}
function openPorts20(){
 if(!p.vent||p.horn||p.fold||p.bp22)return notify('Для нескольких труб выберите фазоинвертор.');
 if(document.getElementById('tubes20'))return;
 const initial=JSON.stringify(p),before=result;
 let list=tubes20(p).sort((a,b)=>a.tubeId28-b.tubeId28),pending=null;
 const d=lab18('Круглые порты','Общая камера · до четырёх труб',
  '<div id="mp20Top" class="i18note">'+(p.slot?'После применения щель заменят круглые трубы. ':'')+
  'Выберите стенку каждой трубы или перетащите её в 3D через ребро корпуса. Остальные трубы останутся на месте.</div>'+
  '<div class="mpGrid"><div id="mp20Face"></div><div><div id="mp20Fields"></div>'+
  '<div class="i18row"><button id="mp20Add" type="button">＋ Добавить трубу</button><button id="mp20Fit" type="button" title="Перераспределить центры на выбранных стенках">Расставить</button></div>'+
  '<p>Все размеры в мм. Ø внутри, L вместе с панелью. Стенка трубы 3 мм. На крышке и дне X от левой стенки, Z от фасада. На остальных стенках Y от верха. X на боковинах от фасада, на обеих торцевых стенках слева при взгляде спереди.</p></div></div>'+
  '<div id="mp20Preview" aria-live="polite"></div><div id="mp20Report"></div>'+
  '<details><summary>Как получена оценка</summary><p>Малый сигнал, единое давление в жёсткой камере. Модель Гельмгольца, эквивалентная электрическая схема по Р. Смоллу, Vented-Box Loudspeaker Systems, Part I (JAES, 1973). Для каждой трубы Mᵢ = ρLэфф,ᵢ/Sᵢ. Fb = c/(2π)·√[Σ(Sᵢ/Lэфф,ᵢ)/Vэкв] в СИ. Трубы внутри ящика вычитаются из объёма камеры вместе с воздухом в них.</p>'+
  '<p>Проводимости складываются как Σ(1/Zᵢ). Торцевая поправка k = '+n18(p.end,3)+' на каждый диаметр. Учтены зазор до противоположной стенки и '+(p.portFriction?'трение стенок':'отключённое трение стенок')+'. В точке прослушивания складываются комплексные давления. Дифракция, экранирование коробом, взаимная нагрузка устьев, местное перекрытие потока и продольные моды каналов не моделируются.</p>'+
  '<p>Расчётная оценка. Перед распилом проверьте реальные габариты, зазоры и допуски. Сверьте настройку по импедансу, скорости и шум с замером.</p></details>'+
  '<div class="i18row mpFooter"><button id="mp20Cancel" type="button">Отмена</button><button class="i18primary" id="mp20Apply" type="button">Применить</button></div>');
 d.id='tubes20';
 const el=k=>d.querySelector('#mp20'+k),faces=Object.keys(tubeNames28).filter(k=>!p.shape29||!PR25.dirs[k][1]);
 const valid=t=>['px','py','pl','pd'].every(k=>Number.isFinite(t[k]));
 const draft=items=>{
  const first=items.find(a=>a.tubeId28===p.tubeId28)||items[0];
  return {...p,...first,ports20:cleanPorts20(items.filter(a=>a!==first),first.portWall26,first.tubeId28),slot:false,floor:false,bend:false,rib:false,ribUp:false,bevelInner:0,bevelOuter:0,fins18:null,side22:null}
 };
 function findSpot(existing,tube){
  const a=duct28(p,tube),w=a.width,m=Math.ceil(Math.max(p.t+a.r,a.flange));
  if(!valid(tube)||w<2*m||a.height<2*m||tube.pl>=a.length-p.t)return null;
  let best=null,high=-Infinity;
  const near=existing.filter(v=>v.portWall26===a.face);
  for(let i=0;i<=30;i++)for(let j=0;j<=30;j++){
   const x=Math.round(m+(w-2*m)*i/30),y=Math.round(m+(a.height-2*m)*j/30);
   const v={...tube,px:x,py:y};
   if(portProblem20(p,[v,...existing]))continue;
   const gap=Math.min(driverGap28(p,v),...near.map(o=>Math.hypot(x-o.px,y-o.py)-o.pd*.59-a.flange));
   const score=gap*.12+Math.min(gap,x-m,y-m,w-m-x,a.height-m-y);
   if(score<=high)continue;
   if(p.stiffeners.length){
    const q=draft([v,...existing]);if(q.stiffeners.some((_,k)=>braceConflict(q,k)))continue
   }
   high=score;best=v
  }
  return best
 }
 if(p.slot){
  const a=duct28(p,list[0]),first={...list[0],pl:Math.max(p.t,Math.min(p.pl,a.length-p.t-25)),pd:Math.max(10,Math.min(p.pd,Math.floor(Math.min(a.width,p.h)/5)))};
  list=[findSpot([],first)||first]
 }
 function arrange(){
  if(!list.every(valid))return message('Сначала укажите размеры труб.');
  const used=[];
  for(const tube of list){
   const next=findSpot(used,tube);
   if(!next)return message('Не удалось разместить трубу №'+tube.tubeId28+'. Проверьте длину и диаметр или введите координаты вручную.');
   used.push(next)
  }
  list=used;paint()
 }
 function paint(){
  el('Fields').innerHTML=list.map((t,i)=>{
   const a=duct28(p,t),defs=[['pd','Ø',10,600],['pl','L',p.t,a.length-p.t],['px','X',0,a.width],['py',a.flat?'Z':'Y',0,a.height]];
   return '<div class="mpTube">'+tag28(t.tubeId28)+'<label>Стенка<select data-wall28="'+i+'" aria-label="Стенка трубы №'+t.tubeId28+'">'+faces.map(k=>'<option value="'+k+'" '+(a.face===k?'selected':'')+'>'+tubeNames28[k]+'</option>').join('')+'</select></label>'+
    defs.map(([k,label,lo,hi])=>'<label>'+label+'<input type="number" step="any" min="'+lo+'" max="'+hi+'" data-k="'+k+'" data-j="'+i+'" aria-label="Труба '+t.tubeId28+' · '+label+'" value="'+(Number.isFinite(t[k])?t[k]:'')+'"></label>').join('')+
    '<button type="button" aria-label="Убрать трубу №'+t.tubeId28+'" data-out="'+i+'" '+(list.length===1?'disabled':'')+'>×</button></div>'
  }).join('');
  el('Add').disabled=list.length>=4;refresh()
 }
 function message(s){el('Preview').textContent=s;el('Preview').className='i18warn'}
 function preview(face){
  const [w,h]=PR25.dims(p,face);
  return '<figure><svg role="img" aria-label="'+Dock26.names[face]+'" viewBox="0 0 '+w+' '+h+'"><rect width="100%" height="100%" fill="#132632"/><rect x="'+p.t+'" y="'+p.t+'" width="'+Math.max(1,w-2*p.t)+'" height="'+Math.max(1,h-2*p.t)+'" fill="#284350" stroke="#7193a5" stroke-width="3"/>'+
  (face===(DW29.on(p)?p.driverWall29:'front')?[p,...(hasTwin21(p)?[p.twin21]:[])].map(c=>'<circle fill="#0c1a21" stroke="#93adbb" stroke-width="5" cx="'+c.x+'" cy="'+c.y+'" r="'+p.diam/2+'"/>').join(''):'')+
  list.filter(t=>valid(t)&&t.portWall26===face).map(t=>'<circle cx="'+t.px+'" cy="'+t.py+'" r="'+Math.max(0,t.pd/2+3)+'" fill="'+palette28[t.tubeId28]+'"/><text x="'+t.px+'" y="'+t.py+'" dy=".34em" text-anchor="middle" fill="#142334" font-size="'+Math.min(Math.max(0,t.pd*.68),Math.max(w,h)*.11)+'" font-weight="800">'+t.tubeId28+'</text>').join('')+'</svg><figcaption>'+tubeNames28[face]+'</figcaption></figure>'
 }
 function refresh(){
  pending=null;el('Apply').disabled=true;el('Report').replaceChildren();el('Face').innerHTML=faces.map(preview).join('');
  try{
   if(!list.every(valid))throw Error('Задайте все размеры и координаты труб.');
   const issue=portProblem20(p,list);if(issue)throw Error(issue);
   const q=draft(list);
   for(let i=0;i<q.stiffeners.length;i++){const c=braceConflict(q,i);if(c)throw Error('Ребро '+(i+1)+' · '+c)}
   const r=simulate(working(q));
   const peaks=r.ports20?.map(v=>Math.max(v.peak,v.gapPeak))||[Math.max(...r.rows.map(z=>z.air))];
   const notes=[];
   if(Math.max(...peaks)>q.airlimit)notes.push('Поток выше порога '+n18(q.airlimit)+' м/с. Проверьте шум.');
   if(list.some(v=>duct28(p,v).length-q.t-v.pl<v.pd))notes.push('До стенки меньше диаметра. Проверьте выход.');
   if(closeMouths28(q))notes.push('Устья сближены. Взаимное влияние может изменить настройку.');
   if(r.fb>=r.limitHz)notes.push('Настройка вне рабочей полосы модели.');
   el('Preview').className=notes.length?'i18warn':'i18note';
   el('Preview').textContent='Расчёт · Fb '+n18(before?.fb)+' → '+n18(r.fb)+' Гц · объём '+n18(before?.net,2)+' → '+n18(r.net,2)+' л · пик '+n18(Math.max(...peaks))+' м/с. '+notes.join(' ');
   el('Report').innerHTML=portsReport20(q,r);
   pending=q;el('Apply').disabled=false
  }catch(e){message(e.message)}
 }
 el('Fields').oninput=e=>{const t=e.target;if(t.tagName==='INPUT'){list[+t.dataset.j][t.dataset.k]=t.valueAsNumber;refresh()}};
 el('Fields').onchange=e=>{
  const t=e.target;if(t.tagName!=='SELECT')return;
  const i=+t.dataset.wall28,v={...list[i],portWall26:t.value};
  const others=list.filter((_,k)=>k!==i);
  list[i]=portProblem20(p,[v,...others])?(findSpot(others,v)||v):v;
  paint()
 };
 el('Fields').onclick=e=>{const k=e.target.dataset.out;if(k!=null&&list.length>1){list.splice(+k,1);paint()}};
 el('Add').onclick=()=>{
  if(list.length===4)return;
  if(!list.every(valid))return message('Заполните строку перед добавлением трубы.');
  const tubeId28=[1,2,3,4].find(n=>!list.some(t=>t.tubeId28===n)),last={...list.at(-1),tubeId28};
  const order=[...faces.filter(k=>list.every(t=>t.portWall26!==k)),...faces.filter(k=>list.some(t=>t.portWall26===k))];
  let t;for(const portWall26 of order){t=findSpot(list,{...last,portWall26});if(t)break}
  list.push(t||{...last,portWall26:order[0]});list.sort((a,b)=>a.tubeId28-b.tubeId28);paint()
 };
 el('Fit').onclick=arrange;
 el('Cancel').onclick=()=>d.close();
 el('Apply').onclick=()=>{
  if(JSON.stringify(p)!==initial)return message('Проект изменился. Откройте настройки заново.');
  if(!pending)return;
  d.close();replace(pending);showPage('port',false)
 };
 paint()
}
function closeMouths28(q){
 const list=tubes20(q);
 return list.some((v,i)=>list.slice(i+1).some(u=>{
  const distance=depth=>{const a=Dock26.pos({...q,...v},depth?v.pl:0),b=Dock26.pos({...q,...u},depth?u.pl:0);return Math.hypot(...a.map((x,j)=>x-b[j]))};
  return Math.min(distance(false),distance(true))<v.pd+u.pd
 }))
}

function lab18(title,sub,html){
 const d=document.createElement('dialog');d.className='i18';d.setAttribute('aria-label',title);
 d.innerHTML='<div class="i18top"><h2>'+esc(title)+'</h2><span>'+esc(sub)+'</span><button type="button" aria-label="Закрыть">×</button></div><div class="i18body">'+html+'</div>';
 d.querySelector('.i18top button').onclick=()=>d.close();
 d.addEventListener('keydown',e=>e.stopPropagation());
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.appendChild(d);d.showModal();return d
}
function n18(x,k=1){return Number.isFinite(x)?Number(x.toFixed(k)).toLocaleString('ru-RU',{maximumFractionDigits:k}):'—'}
function record18(obj,defs){const o={};for(const [k,[a,b,d]] of Object.entries(defs)){
 const v=obj?.[k]??d;
 if(Array.isArray(a)){if(!a.includes(v))throw Error('Неверный выбор · '+k)}
 else if(!Number.isFinite(v)||v<a||v>b)throw Error('Проверьте параметр '+k+' ('+a+'…'+b+').');
 o[k]=v
}return o}
function edit18(defs,values,labels){
 return Object.entries(labels).map(([id,label])=>{
 const [a,b]=defs[id],v=values[id];return '<label>'+label+(Array.isArray(a)?'<select data-n18="'+id+'">'+a.map((k,i)=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+b[i]+'</option>').join('')+'</select>':'<input type="number" step="any" min="'+a+'" max="'+b+'" data-n18="'+id+'" value="'+v+'">')+'</label>'
 }).join('')
}
function gather18(d,defs,orig){
 const x={...orig};for(const el of d.querySelectorAll('[data-n18]'))x[el.dataset.n18]=el.tagName==='SELECT'?el.value:el.valueAsNumber;
 return record18(x,defs)
}
function graph18(d,el,info){
 let series=[],mode='spl',unit='дБ',hi=200,probe=clamp(freq,10,hi),ceiling=null,bound=null;
 const c=el.getContext('2d'),colors=['#5989d9','#10a990','#ed752a','#b476d9'];
 const legend=el.nextElementSibling;
 const closest=(rows,x)=>rows.reduce((a,b)=>Math.abs(a.f-x)<Math.abs(b.f-x)?a:b);
 function draw(){
  if(!series.length||!el.clientWidth)return;
  const w=el.clientWidth,h=el.clientHeight,k=Math.min(2,devicePixelRatio||1),dark=isDark12();
  el.width=w*k;el.height=h*k;c.scale(k,k);
  const a=49,b=w-14,u=27,l=h-28;
  const vals=series.flatMap(o=>o.rows.filter(r=>r.f<=hi).map(r=>r[mode])).filter(Number.isFinite);
  if(!vals.length)return;
  if(Number.isFinite(ceiling))vals.push(ceiling);
  const mn=Math.min(...vals),mx=Math.max(...vals),span=Math.max(1,mx-mn);
  const base=10**Math.floor(Math.log10(span/5)),tick=base*[1,2,2.5,5,10].find(v=>v*base>=span/6);
  const min=Math.floor((mn-.025*span)/tick)*tick,max=Math.ceil((mx+.03*span)/tick)*tick;
  const X=f=>a+(b-a)*Math.log(f/10)/Math.log(hi/10),Y=y=>l-(y-min)*(l-u)/(max-min||1);
  c.fillStyle=dark?'#122131':'#f6f9fc';c.fillRect(0,0,w,h);
  const ink=dark?'#d7e6fb':'#456176',grid=dark?'#2a4052':'#dfE7ee';
  function line(x,y,i,j,color){c.beginPath();c.moveTo(x,y);c.lineTo(i,j);c.lineWidth=1;c.strokeStyle=color;c.stroke()}
  c.font='11px Segoe UI, sans-serif';c.textAlign='right';c.fillStyle=ink;
  for(let y=min;y<=max+tick*.01;y+=tick){line(a,Y(y),b,Y(y),grid);c.fillText(n18(y,3),a-6,Y(y)+3)}
  c.textAlign='center';let prev=-50;
  for(const x of [10,15,20,25,30,40,50,60,80,100,150,200,300,400,500,700,1000])if(x<=hi&&X(x)-prev>36){line(X(x),u,X(x),l,grid);c.fillText(x,X(x),l+16);prev=X(x)}
  c.textAlign='left';c.fillText(unit,7,16);c.fillText('Гц',7,l+16);
  if(bound>10&&bound<hi){c.fillStyle='#ff9f3126';c.fillRect(X(bound),u,b-X(bound),l-u)}
  if(Number.isFinite(ceiling)){c.setLineDash([6,3]);line(a,Y(ceiling),b,Y(ceiling),'#d54440');c.setLineDash([])}
  c.save();c.beginPath();c.rect(a,u,b-a,l-u);c.clip();
  series.forEach(({rows},j)=>{c.strokeStyle=colors[j];c.lineWidth=2.3;c.beginPath();let gap=true;for(const r of rows){if(r.f>hi*1.03)break;if(!Number.isFinite(r[mode])){gap=true;continue}c[gap?'moveTo':'lineTo'](X(r.f),Y(r[mode]));gap=false}c.stroke()});c.restore();
  probe=clamp(probe,10,hi);const pts=series.map(x=>closest(x.rows,probe)),hz=pts[0].f;
  line(X(hz),u,X(hz),l,ink);c.fillStyle=ink;c.fillText(n18(hz)+' Гц',clamp(X(hz)-15,a,w-66),16);
  legend.innerHTML=series.map((o,i)=>{
   const y=pts[i][mode];c.beginPath();c.fillStyle=colors[i];c.arc(X(pts[i].f),Y(y),4,0,Math.PI*2);c.fill();
   return '<span style="--curve:'+colors[i]+'">'+esc(o.name)+' <b>'+n18(y,2)+' '+unit+'</b></span>'
  }).join('');info?.(pts,hz)
 }
 const move=e=>{const t=el.getBoundingClientRect();probe=10*(hi/10)**clamp((e.clientX-t.left-49)/(t.width-63),0,1);draw()};
 el.onpointermove=el.onpointerdown=move;
 const ob=new ResizeObserver(draw);ob.observe(el);d.addEventListener('close',()=>ob.disconnect());
 return (list,key='spl',units='дБ SPL',end=200,limit=null,bnd=null)=>{series=list;mode=key;unit=units;hi=end;ceiling=limit;bound=bnd;draw()}
}
function overview18(){
 if(p.bp22)return bp22Blocked();
 const a=[
 ['shapes','Формы и волны','Выберите корпус или откройте STL. Посмотрите отражения внутри.',openSolid18,'M12 19 39 7 61 19 34 31Z M12 19v27l22 13 27-13V19M34 31v28M77 36a22 22 0 1 0 44 0 22 22 0 1 0-44 0M78 36q22 14 42 0M99 14q-21 22 0 44M99 14q21 22 0 44'],
 ['ribs','Куда поставить ребро','Сравните вибрацию стенок и зазоры у порта. Проверьте вариант до установки.',openBrace18,'M22 14h72v42H22Z M22 14l16-9h72l-16 9M94 56l16-9V5M35 21v28m21-28v28m21-28v28M28 34h60'],
 ['air','Поток в 3D','Проследите за воздухом по длине канала, у поворота и рёбер.',openFlow18,'M17 9v43h100M54 9v15h63M25 5v27q0 12 13 12h74M35 5v20q0 11 15 11h64M66 31q-9-9-13 0t13 0'],
 ['fins','Перегородки порта','Двигайте концы перегородок. Сравните сечение и настройку.',openFins18,'M14 11h102v44H14Z M38 12l12 29M90 55 77 25M27 50q11-24 0-34M61 49V16M99 50V16'],
 ['horn','Рупор и экспо','Передняя камера со шторками или выход из задней камеры. Сравните профили.',openHorn18,'M12 12h27v42H12ZM39 25q46 0 73-20v56Q85 41 39 41ZM31 17l-13 15L31 49M60 25v17M84 21v23'],
 ['lt','ЗЯ с корректором и ФИ','Сопоставьте АЧХ, ход диффузора, напряжение и мощность.',openLT18,'M12 9v46h106M15 49C41 49 34 19 71 19h45M15 53C44 53 53 19 75 19M17 40 56 10M47 10h9v10'],
 ['chairs','Мебель и звук','Соберите свою комнату. Сравните расстановки с ровной АЧХ источника.',openRoom18,'M21 57V28h88v29M21 33h88M60 28v-6M42 6h37v16H42ZM27 17h8v10h-8ZM95 17h8v10h-8M48 59V39h24v20M48 51h24'],
 ['steps','Как проверить расчёт','Отделите влияние короба от комнаты и сравните результат с замером.',practice18,'M28 10H100V56H28ZM38 24l4 4 9-10M38 43l4 4 9-10M60 24h29M60 43h29']];
 const d=lab18('Лаборатория IRIS 29.1',p.name,'<div class="i18home">'+a.map(([id,n,t,fn,svg])=>'<button id="to18'+id+'"><svg viewBox="0 0 130 66" aria-hidden="true"><path d="'+svg+'" fill="none" stroke="#76e0d3" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><b>'+n+'</b><span>'+t+'</span></button>').join('')+'</div><p class="i18note">Модели предназначены для сравнения вариантов. Перед изготовлением проверьте расчёт на макете. Сохраните проект в JSON для повторного открытия.</p>');
 a.forEach(([id,n,t,fn])=>d.querySelector('#to18'+id).onclick=()=>{d.close();fn()})
}
function practice18(){
 const d=lab18('Как проверить расчёт','Модель и эксперимент',
 '<div class="i18grid">'+
 ['Короб и порт|Сначала измерьте импеданс в свободном воздухе и в корпусе. У ФИ минимум между двумя пиками даёт первое приближение настройки. Уточните его по минимуму движения диффузора и ближнему полю порта. Сравните с Fb при той же температуре и наполнении.',
 'Перегородки и шум|В «Перегородках» двигайте один конец, наблюдая за Fb. Сохраните вариант, сравните поток с исходным и повторите на другой сетке. Запишите спектр у порта при двух напряжениях. Наличие вихря не позволяет узнать точный уровень свиста.',
 'Рёбра и стенки|Сравните ускорение в одной точке при одинаковом напряжении до и после пробной распорки. Уменьшение прогиба одной панели не гарантирует такого же изменения звукового давления.',
 'Формы и рупоры|Проверьте единицы, внутренний объём и замкнутость STL. Полость с жёсткими стенками служит для анализа отражений. Для рупора измерьте сечения и длину вдоль оси, укажите, откуда и куда выходит звук. Проверьте сумму по амплитуде и фазе.',
 'Комната и мебель|Сначала включите ровный источник. Если провал остаётся, измените положение колонки или приёмника. Измерьте АЧХ и фазу в REW с общей временной опорой. Меняйте по одному предмету и фиксируйте размеры. Сильные отличия возможны у проёмов, гибких дверей и резонансов пола.',
 'Корректор и усилитель|Выберите ЗЯ + LT, задайте измеренный предел напряжения и сверьте Xmax и Pe. Начните с малой громкости. Не проверяйте максимальную мощность непрерывным синусом. Перенос в DSP требует проверки формата коэффициентов и усиления.'
 ].map((v,i)=>{const [a,b]=v.split('|');return '<section class="i18card"><h3>'+(i+1)+' · '+a+'</h3>'+b+'</section>'}).join('')+
 '</div><div class="i18footer"><button id="pad18">Вернуться в лабораторию</button></div>');
 d.querySelector('#pad18').onclick=()=>{d.close();overview18()}
}

;
function ltDefs18(){return {ft:[5,300,30],qt:[.2,3,.707],lr:[['none','lp','hp'],['Без LR4','ФНЧ LR4','ФВЧ LR4'],'none'],fx:[5,500,80],amp:[0,500,0],voltage:[.01,500,Math.max(.01,Math.min(500,p.volts))],endHz:[30,500,200]}}
function cleanLt18(v){return record18(v,ltDefs18())}
function filterLT18(f,fc,qtc,o,lt=true){
 const a=fc*fc-f*f,b=f*fc/qtc,c=o.ft*o.ft-f*f,d=f*o.ft/o.qt;
 const r=f/o.fx,theta=Math.atan2(Math.SQRT2*r,1-r*r);
 const g=lt?Math.hypot(a,b)/Math.hypot(c,d):1;
 const lr=o.lr==='none'?1:(o.lr==='hp'?r**4:1)/(1+r**4);
 return {boost:g,g:g*lr,phase:(lt?Math.atan2(b,a)-Math.atan2(d,c):0)-(o.lr==='none'?0:2*theta)}
}
function ltBiquad18(fc,qtc,o,sr=48000){
 // Bilinear transform. Common K = 2*sr keeps high-frequency gain exactly 1.
 const a=Math.PI*fc/sr,b=Math.PI*o.ft/sr,k=1+b/o.qt+b*b;
 return [1+a/qtc+a*a,2*(a*a-1),1-a/qtc+a*a,2*(b*b-1),1-b/o.qt+b*b].map(v=>v/k)
}
function ltStudy18(project,o){
 const cfg={...project,horn:false,fold:'',free:false,volts:o.voltage};
 const sealed=working({...cfg,vent:false}),closed=simulate(sealed);
 const {fc,qtc}=closed;
 if(!(fc>0&&qtc>0))throw Error('Нужны параметры ЗЯ.');
 function curve(name,source,q,lt=false){
  const rows=source.rows.map(s=>{
   const h=filterLT18(s.f,fc,qtc,o,lt),g=h.g,I=Math.sqrt(s.power/q.re)*g;
   const zr=s.z*Math.cos(s.zPhase*Math.PI/180),zi=s.z*Math.sin(s.zPhase*Math.PI/180);
   const phi=s.phase+h.phase*180/Math.PI;
   return {...s,exc:s.exc*g,spl:s.spl+20*Math.log10(g),amp:I*Math.hypot(zr+q.rs,zi),current:I,watts:I*I*zr,heat:s.power*g*g,air:s.air*g,gain:20*Math.log10(h.boost),phase:phi-360*Math.floor((phi+180)/360)}
  });
  const seg=rows.filter(s=>s.f<=o.endHz*(1+1e-10)),max=k=>Math.max(...seg.map(r=>r[k]));
  return {name,rows,max,source,q}
 }
 let series=[curve('ЗЯ',closed,sealed),curve('ЗЯ + LT',closed,sealed,true)],warning='';
 try{
  const q=working({...cfg,vent:true}),geo=portGeometry(q);
  if(!q.slot&&q.pl<q.t||geo.gap13?.blocked||!geo.valid||geo.finError18)throw Error('Проверьте длину порта, проход и зазоры.');
  const X22=geo.px+(geo.wall22?(geo.wall22==='left'?q.t/2:-q.t/2):0),w=Math.abs(q.x-X22),h=Math.abs(q.y-geo.py+(q.slot&&q.floor?q.t/2:0)),center=geo.py-(q.slot&&q.floor?q.t/2:0);
  if((q.slot?Math.hypot(Math.max(0,w-geo.u/2),Math.max(0,h-geo.v/2))<q.diam/2:Math.hypot(w,h)<(q.diam+geo.u)/2)||X22-geo.u/2<q.t-.01||X22+geo.u/2>q.w-q.t+.01||center-geo.v/2<q.t-.01||center+geo.v/2>q.h-q.t+.01)warning='Есть риск пересечения с динамиком или стенками. ФИ показан как акустический пример, проверьте сборку в редакторе.';
  series.push(curve('ФИ',simulate(q),q))
 }catch(err){warning='ФИ недоступен. '+err.message+' Откройте ФИ и настройте порт в редакторе.'}
 return {series,closed,warning}
}
function openLT18(){
 if(p.bp22)return bp22Blocked();
 let o=cleanLt18(p.lt18),res;
 const d=lab18('Корректор Линквица','Закрытый ящик и фазоинвертор',
 '<div class="i18card"><div class="i18ctrl">'+edit18(ltDefs18(),o,{ft:'Цель Ft, Гц',qt:'Цель Qt',voltage:'Сигнал, В RMS',amp:'Предел усилителя, В RMS¹',lr:'Общий фильтр',fx:'Срез, Гц',endHz:'Сравнить до, Гц'})+'</div><div class="i18note">¹ Укажите измеренный предел. Ноль означает, что он неизвестен. Фильтр LR4 действует на все три варианта.</div></div>'+
 '<div id="ltError18" class="i18warn" hidden></div><div id="ltBody18"><div class="i18kv" id="ltBasic18"></div>'+
 '<div class="i18card"><div class="i18row"><strong>Сравнение</strong><select id="ltMode18" aria-label="График"><option value="spl">АЧХ</option><option value="exc">Ход, пик</option><option value="watts">Мощность на клеммах</option><option value="amp">Напряжение усилителя</option><option value="current">Ток</option><option value="heat">Нагрев I²Re</option><option value="phase">Фаза</option><option value="gain">Усиление LT</option></select><span id="ltProbe18"></span></div>'+
 '<canvas class="i18plot"></canvas><div class="i18legend"></div></div><div id="ltWarn18"></div><div id="ltSummary18"></div>'+
 '<details class="i18card"><summary>Почему растёт мощность и как это считается</summary><p>Чтобы опустить резонанс ЗЯ, корректор усиливает низкие частоты. При удвоении напряжения на той же нагрузке ток и ход удваиваются, мощность возрастает вчетверо. При половинной целевой частоте на пределе f → 0 это ×4 В и ×16 Вт до фильтрации. У разных корпусов импеданс различается.</p>'+
 '<p>H(s) = (s² + ωc s / Qtc + ωc²) / (s² + ωt s / Qt + ωt²), ω = 2πf. Корректор меняет полюса идеального ЗЯ второго порядка. Цель Ft не обязательно равна F₋₃. Здесь H умножает комплексный отклик полного линейного расчёта IRIS, включая Le. <a href="https://www.linkwitzlab.com/filters.htm" rel="noopener" target="_blank">S. Linkwitz, Active Filters, раздел 9</a>.</p>'+
 '<p>Линквиц — Райли 4-го порядка (LR4) служит для разделения полос. Два каскада Баттерворта дают −6 дБ на срезе. У вас сохраняются также ФВЧ и ФНЧ основного проекта. Кнопка экспорта даёт только LT при 48 кГц, билинейное преобразование без предыскажения. Для реального DSP проверьте коэффициенты, запас усилителя и лимитер.</p>'+
 '<p>Оценка в малом сигнале. Напряжение до фильтров, синус RMS, мощность на клеммах I² Re{Z} без кабеля, потери в меди I²Re. Pe служит ориентиром для проверки входной мощности. Нагрев во времени, клиппинг, ограничение по току и компрессия здесь не моделируются. Выделенная частотная область выходит за ориентировочный предел модели.</p></details></div>'+
 '<div class="i18footer"><button id="ltCsv18">Кривые CSV</button><button id="ltBq18">LT · biquad 48 кГц</button><button class="i18primary" id="ltSave18">Запомнить эксперимент</button></div><p class="i18note">Настройки сравнения сохраняются в проекте. Сигнал основного редактора остаётся прежним.</p>');
 const el=id=>d.querySelector('#lt'+id+'18'),graph=graph18(d,d.querySelector('canvas'),(rows,f)=>{
  el('Probe').textContent='ЗЯ + LT при '+n18(f)+' Гц · '+n18(rows[1].gain)+' дБ · '+n18(rows[1].amp)+' В · '+n18(rows[1].watts)+' Вт · '+n18(rows[1].exc,2)+' мм'
 });
 function paint(){
  const {series,closed,warning}=res,{fc,qtc}=closed,mode=el('Mode').value,units={spl:'дБ SPL',amp:'В RMS',current:'А RMS',exc:'мм',watts:'Вт',heat:'Вт',phase:'°',gain:'дБ'};
  const hi=Math.min(...series.map(a=>a.source.limitHz||1000)),q=series[0].q;
  graph(series,mode,units[mode],o.endHz,({amp:o.amp||null,exc:q.xmax||null,watts:q.pe||null})[mode]??null,hi);
  const c=series[1],gain=(fc/o.ft)**2,b=series[2]?.source;
  el('Basic').innerHTML=[['ЗЯ · чистый объём',n18(closed.net)+' л'],['Fc / Qtc',n18(fc)+' Гц / '+n18(qtc,3)],['Подъём LT у 0 Гц',n18(20*Math.log10(gain))+' дБ'],['ФИ · объём и Fb',b?n18(b.net)+' л · '+n18(b.fb)+' Гц':'—']].map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('');
  const port=p.slot?'щель '+n18(p.floor?p.w-2*p.t:p.sw)+' × '+n18(p.sh):'Ø '+n18(p.pd);
  el('Warn').innerHTML='<p class="i18note">Тот же комплект динамиков, внешние размеры '+[p.w,p.h,p.d].map(x=>n18(x)).join(' × ')+' мм, '+n18(q.dist,2)+' м. '+(b?'ФИ · '+port+' мм, длина '+n18(p.pl)+' мм. ':'')+(p.fold||p.horn?'Сравниваем два обычных ящика тех же габаритов без рупора и лабиринта. ':'')+'ФВЧ / ФНЧ проекта · '+n18(q.hp)+' / '+n18(q.lp)+' Гц. Ноль означает «выкл».</p>'+(warning?'<p class="i18warn">'+esc(warning)+'</p>':'');
  let s='<div class="i18row" style="align-items:stretch">';
  for(const a of series){
   const flags=[],factors=[];
   for(const [key,limit,label] of [['exc',q.xmax,'Xmax'],['amp',o.amp,'напряжение'],['watts',q.pe,'Pe']]){
    if(!(limit>0))continue;
    if(a.max(key)>limit)flags.push(label);
    factors.push((limit/Math.max(1e-12,a.max(key)))**(key==='watts'?.5:1))
   }
   if(a.max('air')>p.airlimit)flags.push('скорость порта');
   const m=a.max;
   s+='<div class="i18card" style="flex:1 1 190px"><strong>'+a.name+'</strong> · '+n18(m('watts'))+' Вт<br>'+n18(m('amp'))+' В RMS · '+n18(m('current'))+' А · '+n18(m('exc'))+' мм'+(m('air')?' · '+n18(m('air'))+' м/с':'')+'<p class="'+(flags.length?'i18warn':'i18note')+'">'+(flags.length?'Превышено · '+flags.join(', '):'Заданные пороги не превышены')+'</p>'+(factors.length?'По известным Xmax, Pe и U сигнал до '+n18(o.voltage*Math.min(...factors),2)+' В':'')+'</div>'
  }
  el('Summary').innerHTML=s+'</div><p class="i18note">Максимумы по отдельным синусам от 10 до '+n18(o.endHz)+' Гц могут приходиться на разные частоты. Xmax '+(q.xmax?n18(q.xmax)+' мм':'неизвестен')+', Pe '+(q.pe?n18(q.pe)+' Вт':'неизвестна')+', предел U '+(o.amp?n18(o.amp)+' В':'неизвестен')+'. Оценка для проверки, без гарантии безопасности.</p>';
 }
 function refresh(){
  try{o=gather18(d,ltDefs18(),o);res=ltStudy18(p,o);el('Body').hidden=false;el('Error').hidden=true;paint()}
  catch(e){res=null;el('Error').textContent=e.message;el('Error').hidden=false;el('Body').hidden=true}
  for(const k of ['Csv','Bq','Save'])el(k).disabled=!res
 }
 d.querySelector('.i18ctrl').oninput=refresh;el('Mode').onchange=paint;
 el('Save').onclick=()=>{replace({...p,lt18:o});d.close();notify('Эксперимент LT сохранён в проекте')};
 el('Bq').onclick=()=>{const {fc,qtc}=res.closed;download('IRIS-LT-48000.txt','Linkwitz Transform only, Fs=48000 Hz, H(z)=(b0+b1/z+b2/z²)/(1+a1/z+a2/z²)\nFc='+fc+' Qtc='+qtc+' Ft='+o.ft+' Qt='+o.qt+'\nb0 b1 b2 a1 a2\n'+ltBiquad18(fc,qtc,o).join(' ')+'\n','text/plain')};
 el('Csv').onclick=()=>download('IRIS-LT.csv','\ufeffmodel;Hz;dBSPL;deg;mm_peak;V_rms;A_rms;W_load;W_cu;gain_LT_dB\n'+res.series.flatMap(a=>a.rows.filter(x=>x.f<=o.endHz).map(x=>[a.name,x.f,x.spl,x.phase,x.exc,x.amp,x.current,x.watts,x.heat,x.gain].join(';'))).join('\n'),'text/csv');
 refresh()
}

;

// IRIS 18. The shape and its acoustic experiment are stored independently
// of the cutting layout. No geometry from a surrogate box is sent to CAD.
function cleanSolid18(v){return solidTools18().clean(v)}
function solidTools18(){
 const pi=Math.PI, maxFaces=30000;
