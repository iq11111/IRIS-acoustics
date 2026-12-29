// SPDX-License-Identifier: AGPL-3.0-only
// Only an explicit alignment switch can populate the inactive bank. Loading a
// project, undo, the wizard and applying a history record replace it atomically.
const SwitchR2=(()=>{
 'use strict';
 const V=VariantsR2;
 const T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const inputs={sealed:'sealed',vented:'vented',qw:'qw',bh:'bh',horn:'horn',pr:'passive25',bp4:'bp422',bp6:'bp622',ortho:'nosov26'};
 let requested=null;
 function checkSize(q){
  if(new Blob([JSON.stringify(Format20.project(q))]).size>32000000||
     JSON.stringify(q).length>32000000)throw RangeError(T('С вариантами проект превысит 32 МБ. Сохраните проекты отдельно.','Variants would exceed 32 MB. Save the projects separately.'));
  return q
 }
 function stage(next){
  return checkSize(V.switchTo(p,next,Format20.project,Format20.migrate))
 }
 function transfer(q,newProject){
  if(!requested&&newProject){ChartR2.newDocument();return}
  if(V.key(q)===V.key(p)||p.duo29?.active!==q.duo29?.active)return;
  if(requested&&V.kind(q)!==requested)throw Error(T('Проверьте тип оформления.','Check the alignment.'));
  // A shape editor may commit a new box after the selection dialog has
  // closed. Never overwrite a parked destination without an explicit choice.
  if(!requested&&V.stored(p,V.kind(q))&&!confirm(T('Новое оформление заменит сохранённый вариант этого типа. Продолжить?','Replace the saved setup for this alignment?')))throw Error(T('Вариант сохранён.','Stored setup kept.'));
  q.workspaceR2=stage(q).workspaceR2
 }
 function firstBox(q){
  // Rebuild the initial geometry from the current document only. Legacy
  // audio-preview scratch buffers can outlive an Undo or a history change.
  const v=V.state(q),keys=Object.keys(v.stored).reverse();
  for(const id of keys)if(['sealed','vented','isoSealed','isoVented'].some(s=>V.key(q,s)===id)){
   return V.decode(v.stored[id],Format20.migrate)
  }
  return base
 }
 function restore(k){
  const saved=V.restore(p,k,Format20.migrate);
  if(!saved)return false;
  if(k==='ortho'){
   const next=stage(saved);remember();p=next;render();window.scrollTo(0,0);return true
  }
  const camera=activeScene().getCamera();
  Object.assign(view,{selected:0,lid:false,exploded:false,wire:false,resize:false,cool:false});
  boxTab10='size';sheet='model';page='report';xray=isPair(saved);
  scene.xray(xray);showPage('report');
  // Use the normal validated opening route. No re-optimisation of the
  // destination with the dimensions or driver from the departing enclosure.
  replace(saved,true);
  if(p!==saved)return true;
  if(saved.activePR25){prIndex25=0;prPost25()}
  if(camera&&!saved.bp22)activeScene().setCamera({...camera,cut:xray});
  return true
 }
 function choose(k,build){
  if(pendingSignal21())return notify(T('Уточните сигнал или отмените ввод.','Complete or cancel the signal input.'));
  if(V.kind(p)===k)return;
  requested=k;
  try{
   if(!restore(k))build()
  }catch(error){notify(error.message)}
  finally{requested=null}
 }
 // ORTHO is a separate desk over a normal project. Its original Leave button
 // clears the overlay flag just before editor(), inside a single undo action.
 function resume(q){
  const back=q.workspaceR2?.back;
  if(q.ortho27||!back||!oDesk27)return q;
  const active={...q,ortho27:true};
  const next=V.restore(active,back.replace(/^upper\./,''),Format20.migrate);
  return checkSize(V.switchTo(active,next,Format20.project,Format20.migrate))
 }
 function mark(q){
  const group=$('enclosure');
  if(!group)return;
  const note=T('Вернуть сохранённый вариант','Restore saved setup');
  const list={...inputs,[!q.fold&&!q.horn&&!q.bp22&&!q.activePR25&&q.vent?'isoVented':'isoSealed']:'iso29'};
  for(const [k,id] of Object.entries(list)){
   const b=$(id);
   if(b&&V.stored(q,k)){b.dataset.savedR2='';b.title=note+' · '+b.title;b.setAttribute('aria-label',b.textContent+' · '+note)}
  }
 }
 return Object.freeze({choose,transfer,stage,resume,checkSize,mark,firstBox})
})();
