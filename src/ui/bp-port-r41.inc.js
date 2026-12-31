// SPDX-License-Identifier: AGPL-3.0-only
// BP4 and parallel BP6 changes are staged in the form. The SI adapter remains the only ledger.
const BPPort41=(()=>{
 const T=k=>irisLanguage.term('bp41.'+k);
 const fmt=(n,d)=>irisLanguage.number(n,d,false);
 const active=q=>!!(q.bp22?.slot41?.active||q.bp22?.frontSlot42?.active||q.bp22?.rearSlot42?.active);
 const title=()=>p.bp22.order===6?T('parallel'):T('title')+' · '+T('path');
 const seat=back=>back?T('left'):T('right');
 function scope(q){
   return q.bp22.order===6&&q.brace||q.contour29||q.stiffeners?.length||q.shape29||q.isobaric!=='single'?T('scope'):''
 }
 function fault(q,g){
   for(const a of [g.front,g.rear])if(a.slot){
     const prefix=g.order===6?seat(a===g.rear)+' · ':'';
     if(a.free<=1e-8||a.slot.height+2*q.t>=g.H-1e-8)return prefix+T('fit');
     if(a.L<=q.t+1e-8||a.gap+1e-8<a.slot.reference)return prefix+T('depth')
   }
   return ''
 }
 function info(q,g,a=g.front,separator=' · '){
   const r=g.rear,s=a.slot,mm=' '+T('mm'),pair=c=>fmt(c.gross,3)+' / '+fmt(c.V,3);
   return [T('ledger'),(g.order===6?seat(true):T('rear'))+' '+pair(r),(g.order===6?seat(false):T('front'))+' '+pair(g.front),
     ...(g.order===6?[seat(a===r),s?T('slot'):T('tube')]:[]),
     'Qp '+fmt(a.qp,3),T('solid')+' '+fmt(a.port,4),T('center')+' '+fmt(a.x,2)+' × '+fmt(a.y,2)+mm,
     (s?s.width+' × '+s.height:'Ø '+a.D)+mm+' · S '+fmt(a.area*1e4,3)+' '+T('area'),
     'L '+fmt(a.L,2)+' + ΔL '+fmt(a.leff-a.L,2)+' = '+fmt(a.leff,2)+mm,
     T('end')+' '+fmt(a.gap,2)+mm+(s?' ('+T('free')+' '+fmt(s.reference,2)+mm+')':''),
     'Fb '+fmt(a.fb,2)+' '+T('hz')+' · '+T('mode')].join(separator)
 }
 function panel(){
   return '<div class="group" translate="no" id="bpPort41"><h3>'+title()+'</h3>'+
     (p.bp22.order===6?'<div class="seg"><button type="button" id="bpFront42">'+seat(false)+'</button><button type="button" id="bpRear42">'+seat(true)+'</button></div>':'')+
     '<p id="bpNow41"></p><form id="bpForm41" novalidate><div class="seg">'+
     ['tube','slot'].map(k=>'<button type="button" id="bp41_'+k+'">'+(k==='slot'?T('slot'):T('tube'))+'</button>').join('')+
     '</div><div class="grid" id="bpFields41"></div><p id="bpHelp41"></p>'+
     '<p id="bpPreview41" role="status"></p><button class="primary full" id="bpApply41">'+T('apply')+'</button><button type="button" id="bpCancel42" class="outline full">'+T('cancel')+'</button></form></div>'
 }
 function bind(){
   const form=$('bpForm41');
   if(!form)return;
   const root=$('bpFields41'),submit=$('bpApply41'),note=$('bpPreview41');
   const both=p.bp22.order===6;
   let back=false,slot=false;
   const key=()=>both?(back?'rearSlot42':'frontSlot42'):'slot41';
   function mark(changed){
     $('bpCancel42').hidden=!changed;
     if(both)for(const [id,side] of [['bpFront42',false],['bpRear42',true]]){
       const btn=$(id);
       btn.textContent=seat(side);
       btn.setAttribute('aria-pressed',String(back===side));
       btn.classList.toggle('active',back===side);
       btn.disabled=changed&&back!==side
     }
   }
   const field=(key,label,v,unit=T('mm'))=>'<label class="field">'+label+'<div class="entry"><input type="number" step="any" required id="bp41_'+key+'" value="'+v+'"><span>'+unit+'</span></div></label>';
   function preview(){
     submit.disabled=true;mark(true);
     const val=k=>$('bp41_'+k).valueAsNumber;
     const length=val('length'),qp=val('qp'),end=val('end');
     const next={...p.bp22};
     const k=key();
     if(slot)next[k]={active:true,width:val('width'),height:val('height'),length,end,qp};
     else{
       if(back){
         Object.assign(next,{dr:val('diam'),lr:length,pr:qp});
         if(end!==next.end||next.rearEnd42!==undefined)next.rearEnd42=end
       }else{
         if(both&&end!==next.end)next.rearEnd42??=next.end;
         Object.assign(next,{df:val('diam'),lf:length,end,pf:qp})
       }
       if(next[k])next[k]={...next[k],active:false}
     }
     const q={...p,bp22:next};
     try{
       if(active(q)&&scope(q))throw Error(scope(q));
       try{bp22Clean(next)}catch{throw Error(T('invalid'))}
       const g=bp22Layout(q),why=bp22Fault(q,g)||bp29Conflict(q);
       if(why)throw Error(why);
       const changed=slot?Object.keys(next[k]).some(n=>next[k][n]!==p.bp22[k]?.[n]):
         JSON.stringify(next)!==JSON.stringify(p.bp22);
       note.style.whiteSpace='pre-line';
       note.textContent=(changed?T('pending')+'\n':'')+info(q,g,back?g.rear:g.front,'\n');
       submit.disabled=!changed;mark(changed);
       return changed?q:null
     }catch(e){note.textContent=e.message;return null}
   }
   function choose(on){
     slot=on;
     const b=p.bp22,g=bp22Layout(p),c=back?g.rear:g.front;
     const [diam,L,end,qp]=back?[b.dr,b.lr,b.rearEnd42??b.end,b.pr]:[b.df,b.lf,b.end,b.pf];
     const a=b[key()]||{width:Math.max(1,Math.min(diam,Math.floor(c.width-c.inset-2*p.t-2))),
       height:Math.max(1,Math.round(diam/2)),length:L,qp,end};
     $('bp41_tube').setAttribute('aria-pressed',String(!slot));
     $('bp41_tube').classList.toggle('active',!slot);
     $('bp41_slot').classList.toggle('active',slot);
     $('bp41_slot').setAttribute('aria-pressed',String(slot));
     root.innerHTML=(slot?field('width',T('width'),a.width)+field('height',T('height'),a.height):field('diam',T('diam'),diam))+
       field('length',T('length'),slot?a.length:L)+field('end',T('factor'),slot?a.end:end,'')+field('qp','Qp',slot?a.qp:qp,'');
     $('bpHelp41').textContent=slot?T('rule')+' '+T('wall')+' '+p.t+' '+T('mm')+'. '+T('blocked'):T('round');
     preview()
   }
   $('bp41_slot').onclick=()=>choose(true);
   $('bp41_tube').onclick=()=>choose(false);
   form.oninput=preview;
   form.onsubmit=e=>{
     e.preventDefault();
     const q=preview();
     if(!q)return;
     try{bp22Solve(working(q))}catch(err){note.textContent=err.message;return}
     remember();p=q;editor();render();
     if(back)$('bpForm41')?.resetPreview41?.(true)
   };
   let language=irisLanguage.code;
   form.syncPort41=()=>{
     if(language===irisLanguage.code)return;
     language=irisLanguage.code;
     $('bpPort41').querySelector('h3').textContent=title();
     $('bpCancel42').textContent=T('cancel');
     $('bp41_tube').textContent=T('tube');$('bp41_slot').textContent=T('slot');
     submit.textContent=T('apply');
     const values=[...root.querySelectorAll('input')].map(el=>[el.id,el.value]);
     choose(slot);
     for(const [id,value] of values)$(id).value=value;
     preview()
   };
   form.resetPreview41=(rear=back)=>{back=rear;choose(!!p.bp22[key()]?.active)};
   $('bpCancel42').onclick=()=>form.resetPreview41();
   if(both){
     $('bpFront42').onclick=()=>form.resetPreview41(false);
     $('bpRear42').onclick=()=>form.resetPreview41(true)
   }
   form.resetPreview41()
 }
 function sync(g,why){
   $('bpForm41')?.syncPort41?.();
   const summary=a=>(a.slot?T('slot'):T('tube'))+' · Fb '+fmt(a.fb,2)+' '+T('hz');
   if($('bpNow41'))$('bpNow41').textContent=T('active')+' · '+(why||(g.order===6?
     seat(false)+' '+summary(g.front)+' / '+seat(true)+' '+summary(g.rear):summary(g.front)))
 }
 return {active,seat,title,scope,fault,info,T,panel,bind,sync}
})();
