// SPDX-License-Identifier: AGPL-3.0-only
// The legacy desktop can hold an enclosure and several independent studies.
// Check their original envelopes *before* defaults, imports or auto-resume.
const bridge19=/*@iris:car*/vehicleBridge19||/*@iris:end*/Object.freeze({enabled:false});
const Edition10=(()=>{
 'use strict';
 const id='@IRIS_EDITION@',site='https://iq11111.github.io/IRIS-acoustics/';
 const web=location.protocol==='https:'||location.protocol==='http:';
 const available=new Set(['network',/*@iris:car*/'car',/*@iris:end*//*@iris:room*/'room',/*@iris:end*/]);
 const storage='iris.boxlab.v29'+(id==='Full'?'':'.'+id);
 const welcome='iris.welcome20'+(id==='Full'?'':'.'+id);
 const handoff='iris.transfer.10';
 const tr=(ru,en)=>window.irisLanguage?.english?en:ru;
 const domain={'box.ema':'network','room.legacy':'room','cabin.legacy':'car','trunk.legacy':'car','door.fit':'car'};
 const back=()=>web?'./':site;
 function canLeave(){
  if(moduleDesk3&&!moduleDesk3.desk.canLeave())return false;
  flushProject11();return true
 }
 function leave(){
  if(!canLeave())return;
  location.assign(back())
 }
 function historyPath(){
  if(!web||id!=='Full'||!location.pathname.endsWith('/@IRIS_FILENAME@'))return location.pathname;
  const base=location.pathname.slice(0,location.pathname.lastIndexOf('/')+1);
  return base+(new URL(location.href).searchParams.get('from')==='index'?'index.html':'')
 }
 function environmentTitle(){
  return id==='Car'?'Улица и салон автомобиля':id==='Home'?'Улица и комната':'Улица, комната и машина'
 }
 function unavailable(module,version=1){
  const error=new RangeError(tr('Нужен модуль ','Required module ')+module+' · v'+version);
  error.edition=true;error.canTransfer=version===1&&Object.hasOwn(domain,module);throw error
 }
 function dependencies(q){
  const out=Environment15.dependencies(q.environment15);
  if(Drivers29.mixed(q))out['box.ema']=1;
  if(q.roomState!=null||q.space14!=null||q.furniture18!=null)out['room.legacy']=1;
  if(q.qw19!=null)out['trunk.legacy']=1;
  if(q.doorFit!=null)out['door.fit']=1;
  return out
 }
 function versions(q){
  const moduleVersions=dependencies(q);
  return Object.keys(moduleVersions).length?{moduleVersions}:{}
 }
 function verify(manifest){
  if(!manifest||typeof manifest!=='object'||Array.isArray(manifest))unavailable('moduleVersions','?');
  for(const [key,v] of Object.entries(manifest)){
   if(!Object.hasOwn(domain,key)||v!==1||!available.has(domain[key]))unavailable(key,v)
  }
 }
 function checkParams(q){
  if(!q||typeof q!=='object')throw Error('Проверьте параметры проекта.');
  if(q.doorFit!=null&&q.doorFit.version!==1)unavailable('door.fit',q.doorFit?.version??'?');
  verify(dependencies(q))
 }
 function check(data){
  if(Object.hasOwn(data,'modules'))unavailable('modules','?');
  if(Object.hasOwn(data,'moduleVersions')){
   verify(data.moduleVersions);
   const expected=dependencies(data.params);
   for(const k of Object.keys(data.moduleVersions))if(!Object.hasOwn(expected,k))unavailable(k,'?')
  }
  if(Drivers29.mixed(data.params)&&data.moduleVersions?.['box.ema']!==1)unavailable('box.ema','?');
  checkParams(data.params)
 }
 function sheet(title,message){
  const d=document.createElement('dialog');
  d.id='editionNotice10';d.setAttribute('translate','no');d.setAttribute('aria-labelledby','editionTitle10');
  d.style.cssText='box-sizing:border-box;width:min(460px,94vw);max-height:90dvh;overflow:auto;border:1px solid var(--line);border-radius:16px;background:var(--card,#fff);color:var(--ink,#183245);padding:22px';
  const h=document.createElement('h2');h.id='editionTitle10';h.textContent=title;
  h.style.cssText='font-size:19px;line-height:1.3;margin:0 0 12px;overflow-wrap:anywhere';
  const para=document.createElement('p');para.textContent=message;
  para.style.cssText='white-space:pre-line;font-size:14px;line-height:1.55;margin:0 0 16px;overflow-wrap:anywhere';
  const buttons=document.createElement('div');buttons.style.cssText='display:flex;flex-wrap:wrap;gap:8px';
  function add(action,name,fn,primary=false){
   const b=document.createElement('button');b.type='button';b.id=action;b.className=primary?'primary':'outline';
   b.textContent=name;b.onclick=fn;buttons.append(b)
  }
  add('dismiss10',tr('Закрыть','Close'),()=>d.close());
  d.append(h,para,buttons);d.addEventListener('keydown',e=>e.stopPropagation());
  d.onclose=()=>d.remove();document.body.append(d);d.showModal();
  return {d,para,add}
 }
 function recover(error,bytes,name){
  if(!error.edition)throw error;
  const {add,para}=sheet(error.message,tr(
   'Файл не применён. Расчёт этого проекта приостановлен. За окном остаётся прежний проект. Оригинал можно сохранить без изменений и открыть в совместимой редакции.',
   'File not applied. Calculation paused for this file. The previous project remains open behind this dialog. Save the unchanged original and open it in a compatible edition.'));
  add('original10',tr('Сохранить оригинал','Save original'),()=>download(name,bytes,'application/json'));
  if(id!=='Full'&&error.canTransfer){
   if(web)add('transfer10',tr('Передать в Full','Send to Full'),()=>{
    if(!canLeave())return;
    try{
     const text=new TextDecoder('utf-8',{ignoreBOM:true,fatal:true}).decode(bytes);
     sessionStorage.setItem(handoff,text);
     location.assign('./IRIS-@IRIS_VERSION@.html#transfer10')
    }catch{
     para.textContent=tr('Передача недоступна. Сохраните оригинал и откройте его в IRIS Full.','Transfer unavailable. Save the original and open it in IRIS Full.')
    }
   },true);
   else add('editions10',tr('Все редакции','All editions'),leave)
  }
 }
 function start(){
  const brand=$('wavecraft'),img=brand.querySelector('img'),a=document.createElement('a');
  brand.dataset.edition=id;a.id='chooseEdition10';a.title='Все редакции';a.setAttribute('aria-label',a.title);
  a.href=back();a.style.cssText='display:flex;align-items:center;color:#b8e9e4;gap:3px;font-size:20px;line-height:1;text-decoration:none';
  img.before(a);a.append(img);document.addEventListener('click',e=>{
   if(!e.defaultPrevented&&e.target.closest?.('#chooseEdition10,#iwEditions10')&&!canLeave())e.preventDefault()
  });
  if(!web||id!=='Full'||location.hash!=='#transfer10')return;
  let raw;
  try{
   raw=sessionStorage.getItem(handoff);sessionStorage.removeItem(handoff);
   history.replaceState(null,'',location.pathname+location.search);
  }catch{}
  if(raw==null)return;
  const {d,add}=sheet('IRIS Full',tr('Открыть переданный проект в этой вкладке? Текущий проект можно оставить открытым, закрыв это окно.',
   'Open the transferred project in this tab? Close this dialog to keep your current project open.'));
  add('acceptTransfer10',tr('Открыть проект','Open project'),()=>{
   flushProject11();d.close();
   openProjectFile10(new File([raw],'IRIS.json',{type:'application/json'}))
  },true)
 }
 return Object.freeze({id,welcome,storage,historyPath,environmentTitle,back,leave,start,
  check,checkParams,versions,recover})
})();
