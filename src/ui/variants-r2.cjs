// SPDX-License-Identifier: AGPL-3.0-only
// The optional workspace belongs to the editor. A leaf is an ordinary v29
// envelope for ONE module, never a workspace, chart image, or cached solution.
const VariantsR2=(()=>{
 'use strict';
 const own=(o,k)=>Object.hasOwn(o,k),record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const keys=(x,names)=>record(x)&&Object.keys(x).every(k=>names.includes(k));
 const types=['sealed','vented','qw','bh','horn','pr','bp4','bp6','isoSealed','isoVented','ortho'];
 const kinds=new Set([...types,...types.map(k=>'upper.'+k)]);
 const units=Object.freeze({db:'dB',spl:'dB SPL',exc:'mm',prExc:'mm',air:'m/s',z:'Ω',gd:'ms',power:'W',lineZ:'kPa·s/m³'});
 const ids=Object.freeze(['A','B','C']);
 const empty=Object.freeze({version:1,stored:Object.freeze({}),slots:Object.freeze([]),axes:Object.freeze({})});
 const state=q=>q.workspaceR2??empty;
 const bad=()=>{throw RangeError('Проверьте сохранённые варианты и шкалы. / Invalid saved variants or axes.')};
 const ends=Object.freeze([200,500,1000,20000]);
 const rangeOK=(k,v)=>own(units,k)&&Array.isArray(v)&&(v.length===2||v.length===3&&ends.includes(v[2]))&&v.every(t=>Number.isFinite(t)&&Math.abs(t)<=1e9)
     &&v[1]-v[0]>=1e-6&&(!['exc','prExc','air','z','power','lineZ'].includes(k)||v[0]>=0);
 function kind(q){
  if(q.ortho27)return 'ortho';
  if(q.bp22)return 'bp'+q.bp22.order;
  if(q.activePR25)return 'pr';
  if(q.fold)return q.fold;
  if(q.horn)return 'horn';
  if(q.isobaric==='parallel'||q.isobaric==='series')return q.vent?'isoVented':'isoSealed';
  return q.vent?'vented':'sealed'
 }
 const key=(q,k=kind(q))=>(q.duo29?.active===1?'upper.':'')+k;
 const stored=(q,k)=>state(q).stored[key(q,k)];
 function bare(q){
  if(!own(q,'workspaceR2'))return q;
  const {workspaceR2,...flat}=q;return flat
 }
 function attach(q,w){
  const flat=bare(q);
  return !Object.keys(w.stored).length&&!w.slots.length&&!Object.keys(w.axes).length&&!w.back?
    {...flat}:{...flat,workspaceR2:w}
 }
 function freeze(o){
  if(o&&typeof o==='object'&&!Object.isFrozen(o)){
   Object.freeze(o);for(const child of Object.values(o))freeze(child)
  }
  return o
 }
 // Serialization also detaches nested driver, port, DSP and geometry records.
 function leaf(q,project){
  return freeze(structuredClone(project({...bare(q),duo29:null})))
 }
 function decode(doc,migrate){
  if(!keys(doc,['app','format','version','schemaVersion','params','moduleVersions','qualityR8'])||
    !record(doc.params)||own(doc.params,'workspaceR2')||doc.params.duo29!=null)bad();
  return migrate(structuredClone(doc))
 }
 function read(w,migrate){
  if(!keys(w,['version','stored','slots','axes','back'])||w.version!==1||!record(w.stored)||
     !Array.isArray(w.slots)||w.slots.length>ids.length||!record(w.axes))bad();
  if(own(w,'back')&&(!kinds.has(w.back)||!own(w.stored,w.back)||w.back.endsWith('ortho')))bad();
  for(const [k,doc] of Object.entries(w.stored)){
   if(!kinds.has(k)||kind(decode(doc,migrate))!==k.replace(/^upper\./,''))bad()
  }
  const used=new Set();
  for(const slot of w.slots){
   if(!keys(slot,['id','title','project'])||!ids.includes(slot.id)||used.has(slot.id)||
      typeof slot.title!=='string'||!slot.title.trim()||slot.title.length>80||/[\x00-\x1f]/.test(slot.title))bad();
   used.add(slot.id);
   if(kind(decode(slot.project,migrate))==='ortho')bad()
  }
  for(const [k,limits] of Object.entries(w.axes))if(!rangeOK(k,limits))bad();
  return freeze(structuredClone(w))
 }
 // Title, analysis cursor, two-way routing and the shared comparison board
 // stay with the project. Physical settings are local to each alignment.
 function restore(q,k,migrate){
  const doc=stored(q,k);
  if(!doc)return null;
  const out=decode(doc,migrate);
  if(kind(out)!==k)bad();
  return {...out,project:q.project,analysis29:q.analysis29??null,duo29:q.duo29??null}
 }
 function switchTo(q,next,project,migrate){
  const from=key(q),to=key(next),w=state(q);
  if(!kinds.has(from)||!kinds.has(to))bad();
  if(from===to)return attach(next,w);
  const doc=leaf(q,project);
  if(kind(decode(doc,migrate))!==kind(q))bad();
  const saved={...w.stored,[from]:doc};delete saved[to];
  const out={...w,stored:saved};
  if(kind(next)==='ortho')out.back=from;else delete out.back;
  return attach(next,freeze(out))
 }
 function carry(q,source){
  const {slots,axes}=state(source);
  return attach(q,freeze({...empty,slots:structuredClone(slots),axes:structuredClone(axes)}))
 }
 function unpair(q){
  const w=state(q);
  return attach(q,freeze({...w,stored:Object.fromEntries(Object.entries(w.stored).filter(([k])=>!k.startsWith('upper.')))}))
 }
 function add(q,target,title,project){
  const w=state(q),id=ids.find(k=>!w.slots.some(s=>s.id===k));
  if(!id||kind(target)==='ortho'||typeof title!=='string'||!title.trim()||title.length>80||/[\x00-\x1f]/.test(title))bad();
  const slot={id,title:title.trim(),project:leaf(target,project)};
  return attach(q,freeze({...w,slots:[...w.slots,slot].sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id))}))
 }
 function remove(q,id){
  const w=state(q);if(!w.slots.some(s=>s.id===id))bad();
  return attach(q,freeze({...w,slots:w.slots.filter(s=>s.id!==id)}))
 }
 function range(q,k,limits){
  if(!own(units,k)||limits!==null&&!rangeOK(k,limits))bad();
  const w=state(q),axes={...w.axes};
  if(limits===null)delete axes[k];else axes[k]=limits.slice();
  return attach(q,freeze({...w,axes}))
 }
 function supports(q,k,r){
  if(q.ortho27||k==='air'&&r?.gap13?.blocked)return false;
  if(k==='prExc')return !!q.activePR25;
  if(k==='lineZ')return !!q.fold;
  if(k==='air')return !!(q.vent||q.horn||q.fold||q.bp22);
  return k==='phase'||own(units,k)
 }
 return Object.freeze({state,kind,key,stored,bare,decode,read,restore,switchTo,add,remove,range,rangeOK,supports,units,ends,ids,unpair,carry})
})();
if(typeof module!=='undefined'&&module.exports)module.exports=VariantsR2;
