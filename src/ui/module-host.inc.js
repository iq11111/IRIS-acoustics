// SPDX-License-Identifier: AGPL-3.0-only
// Only the host knows how to prepare a v29 project. A snapshot is one-way.
let moduleDesk3=null;
function modulePanel3a(text=null,example=false){
  if(moduleDesk3){
    const {dialog,desk}=moduleDesk3;
    if(!dialog.open)dialog.showModal();
    if(text!=null)desk.load(text);
    desk.refresh();return;
  }
  function read(){
    if(/*@iris:car*/p.qw19||qwDraft19||/*@iris:end*/p.duo29?.enabled)throw new RangeError('UNSUPPORTED_PROJECT');
    const q=working(p);
    const bridge=SealedProject.accepts(q)?SealedProject:VentedProject.accepts(q)?VentedProject:null;
    if(!bridge)throw new RangeError('UNSUPPORTED_PROJECT');
    return bridge.fromEffective(q,{layout:q.foam20?foamGeometry20(q):null});
  }
  const dialog=document.createElement('dialog');
  dialog.id='module3a';dialog.setAttribute('translate','no');
  dialog.setAttribute('aria-label','IRIS · 3A');
  const area=document.createElement('div');dialog.append(area);document.body.append(dialog);
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('pointerdown',e=>e.stopPropagation());
  dialog.showModal();
  const linked=[ModuleKit3.rect(),SealedModule3.builtIn(),VentedModule3.builtIn()/*@iris:room*/,AxialModule3.builtIn()/*@iris:end*/];
  // Desktop project history and the optional independent 3A snapshot must
  // never overwrite one another, even on the same origin.
  const slot=Edition10.storage+'.modules.3a';
  const store=bridge19.enabled?{}:{
    recall(){try{return localStorage.getItem(slot)}catch{return null}},
    persist(raw){try{localStorage.setItem(slot,raw);return true}catch{return false}}
  };
  function portable(doc){
    for(const source of linked){
      if(source.meta.role!=='environment')continue;
      const part=doc.modules.find(x=>x.id===source.meta.id);
      if(part&&(part.enabled||JSON.stringify(part.data)!==JSON.stringify(source.initial())))return null
    }
    return {...doc,modules:doc.modules.filter(x=>linked.find(m=>m.meta.id===x.id)?.meta.role!=='environment')}
  }
  const desk=Workbench3A.mount(area,linked,{...store,english:!!window.irisLanguage?.english,
    portable,edition:['@IRIS_PRODUCT@',({Car:'Car Audio',Home:'Home Acoustics',Full:'IRIS Full'})[Edition10.id]],read,raw:text,example,close:()=>dialog.close()});
  moduleDesk3={dialog,desk};
}
