// SPDX-License-Identifier: AGPL-3.0-only
// Supported guides use one common panel. Retain the original project record
// (especially the active tube and its ID) until a validated release.
const PipeGuides38=(()=>{
 const T=k=>irisLanguage.term('pipe.'+k);
 function supported(q){
   if(!q.vent||q.slot||q.twin21||!['front','left','right'].includes(DW29.key(q))||
      !BoxTurn25.supported({...q,ports20:null})||!(q.cut>0&&q.cut<=q.diam))return false;
   const list=tubes20(q);
   return list.length<=3&&new Set(list.map(t=>t.tubeId28)).size===list.length&&
     list.every(t=>t.portWall26===DW29.key(q)&&!Tube29.oval(t)&&!Bell29.on(t))&&!problem(q)
 }
 function problem(q){
   const why=DW29.problem(q);
   if(why)return irisLanguage.english?T('bad'):why;
   // Same normal. Check the overlapping axial runs of the real tube
   // against the basket, motor and vent envelopes used by DW29.
   for(const v of tubes20(q)){
     const tube=duct28(q,v);
     for(const part of DW29.envelopes(q,q)){
       if(Math.min(tube.hi,part.hi)<=Math.max(tube.lo,part.lo))continue;
       const dx=Math.abs(q.x-v.px),dy=Math.abs(q.y-v.py);
       const gap=part.square?Math.hypot(Math.max(0,dx-part.r),Math.max(0,dy-part.ry)):
         Math.hypot(dx,dy)-part.r;
       if(gap<tube.r-1e-6)return T('motor')
     }
   }
   return ''
 }
 function moved(q,i,px,py){
   if(!i)return {...q,px,py};
   const ports20=q.ports20.slice();
   ports20[i-1]={...ports20[i-1],px,py};
   return {...q,ports20}
 }
 function session(id){
   if(!supported(p))return null;
   const list=tubes20(p),idx=list.findIndex(t=>t.tubeId28===id);
   if(idx<0)return null;
   const t=list[idx],other=list.filter(v=>v!==t).map(v=>({x:v.px,y:v.py,n:v.tubeId28,r:Bell29.rim(v)}));
   other.push({x:p.x,y:p.y,n:0,r:p.diam/2});
   return {...DriverGuides35.session(idx,{t,other}),t,idx}
 }
 function check(q){
   if(!supported(q))throw Error(problem(q)||T('invalid'));
   const r=BoxTurn25.check(q);
   if(multi20(q)&&r.ports20?.length!==tubes20(q).length)throw Error(T('invalid'))
 }
 let arm=null;
 function disarm(){
   if(!arm)return;
   arm.button.setAttribute('aria-pressed','false');
   arm.button.textContent=T('transfer');
   arm=null
 }
 function route(root){
   disarm();
   const guide=document.createElement('div');
   guide.setAttribute('translate','no');
   guide.textContent=T('dock');
   const b=document.createElement('button');
   b.type='button';b.id='cross38';b.className='outline full';b.setAttribute('aria-pressed','false');
   b.textContent=T('transfer');
   b.onclick=()=>{
     const armed=b.getAttribute('aria-pressed')!=='true';
     arm=armed?{button:b,source:p}:null;
     b.setAttribute('aria-pressed',String(armed));b.textContent=armed?T('armed'):T('transfer')
   };
   guide.append(b);root.append(guide)
 }
 function attach(c){
   // Pick by stable ID, including inactive tubes. Selecting a secondary
   // tube here would reorder the project even on a later cancellation.
   c.risCanPipe38=()=>supported(p);
   c.risPipe38=(id,e)=>{
     const transfer=e.shiftKey||!!(arm&&arm.source===p&&arm.button===$('cross38')&&arm.button.getClientRects().length);
     disarm();
     const s=session(id);
     return s&&{...s,transfer}
   };
   c.risDisarm40=disarm
 }
 return {supported,problem,moved,session,check,route,attach,disarm,T}
})();
PipeGuides38.attach($('model3d'));
