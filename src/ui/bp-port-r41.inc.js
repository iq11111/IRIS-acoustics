// SPDX-License-Identifier: AGPL-3.0-only
// BP4 changes are staged in the form. The SI adapter remains the only ledger.
const BPPort41=(()=>{
 const T=k=>irisLanguage.term('bp41.'+k);
 const fmt=(n,d)=>irisLanguage.number(n,d,false);
 const active=q=>!!q.bp22?.slot41?.active;
 function scope(q){
   return q.bp22.order!==4||q.contour29||q.stiffeners?.length||q.shape29||q.isobaric!=='single'?T('scope'):''
 }
 function fault(q,g){
   const a=g.front;
   if(a.slot){
     if(a.free<=1e-8||a.slot.height+2*q.t>=g.H-1e-8)return T('fit');
     if(a.L<=q.t+1e-8||a.gap+1e-8<a.slot.reference)return T('depth')
   }
   return ''
 }
 function info(q,g){
   const a=g.front,r=g.rear,s=a.slot,mm=' '+T('mm'),pair=c=>fmt(c.gross,3)+' / '+fmt(c.V,3);
   return [T('ledger'),T('rear')+' '+pair(r),T('front')+' '+pair(a),
     T('solid')+' '+fmt(a.port,4),T('center')+' '+fmt(a.x,2)+' × '+fmt(a.y,2)+mm,
     (s?s.width+' × '+s.height:'Ø '+a.D)+mm+' · S '+fmt(a.area*1e4,3)+' '+T('area'),
     'L '+fmt(a.L,2)+' + ΔL '+fmt(a.leff-a.L,2)+' = '+fmt(a.leff,2)+mm,
     T('end')+' '+fmt(a.gap,2)+mm+(s?' ('+T('free')+' '+fmt(s.reference,2)+mm+')':''),
     'Fb '+fmt(a.fb,2)+' '+T('hz')+' · '+T('mode')].join(' · ')
 }
 function panel(){
   return '<div class="group" translate="no" id="bpPort41"><h3>'+T('title')+' · '+T('path')+'</h3>'+
     '<p id="bpNow41"></p><form id="bpForm41" novalidate><div class="seg">'+
     ['tube','slot'].map(k=>'<button type="button" id="bp41_'+k+'">'+(k==='slot'?T('slot'):T('tube'))+'</button>').join('')+
     '</div><div class="grid" id="bpFields41"></div><p id="bpHelp41"></p>'+
     '<p id="bpPreview41" role="status"></p><button class="primary full" id="bpApply41">'+T('apply')+'</button></form></div>'
 }
 function bind(){
   const form=$('bpForm41');
   if(!form)return;
   const root=$('bpFields41'),submit=$('bpApply41'),note=$('bpPreview41');
   let slot=active(p);
   const field=(key,label,v,unit=T('mm'))=>'<label class="field">'+label+'<div class="entry"><input type="number" step="any" required id="bp41_'+key+'" value="'+v+'"><span>'+unit+'</span></div></label>';
   function preview(){
     submit.disabled=true;
     const val=k=>$('bp41_'+k).valueAsNumber;
     const length=val('length'),qp=val('qp'),end=val('end');
     const next={...p.bp22};
     if(slot)next.slot41={active:true,width:val('width'),height:val('height'),length,end,qp};
     else{
       Object.assign(next,{df:val('diam'),lf:length,end,pf:qp});
       if(next.slot41)next.slot41={...next.slot41,active:false}
     }
     const q={...p,bp22:next};
     try{
       if(slot&&scope(q))throw Error(scope(q));
       try{bp22Clean(next)}catch{throw Error(T('invalid'))}
       const g=bp22Layout(q),why=bp22Fault(q,g)||bp29Conflict(q);
       if(why)throw Error(why);
       const changed=JSON.stringify(next)!==JSON.stringify(p.bp22);
       note.style.whiteSpace='pre-line';
       note.textContent=(changed?T('pending')+'\n':'')+info(q,g).split(' · ').join('\n');
       submit.disabled=!changed;
       return changed?q:null
     }catch(e){note.textContent=e.message;return null}
   }
   function choose(on){
     slot=on;
     const b=p.bp22,g=bp22Layout(p),a=b.slot41||{width:Math.max(1,Math.min(b.df,Math.floor(g.front.width-g.front.inset-2*p.t-2))),
       height:Math.max(1,Math.round(b.df/2)),length:b.lf,qp:b.pf,end:b.end};
     $('bp41_tube').setAttribute('aria-pressed',String(!slot));
     $('bp41_tube').classList.toggle('active',!slot);
     $('bp41_slot').classList.toggle('active',slot);
     $('bp41_slot').setAttribute('aria-pressed',String(slot));
     root.innerHTML=(slot?field('width',T('width'),a.width)+field('height',T('height'),a.height):field('diam',T('diam'),b.df))+
       field('length',T('length'),slot?a.length:b.lf)+field('end',T('factor'),slot?a.end:b.end,'')+field('qp','Qp',slot?a.qp:b.pf,'');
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
     remember();p=q;editor();render()
   };
   let language=irisLanguage.code;
   form.syncPort41=()=>{
     if(language===irisLanguage.code)return;
     language=irisLanguage.code;
     $('bpPort41').querySelector('h3').textContent=T('title')+' · '+T('path');
     $('bp41_tube').textContent=T('tube');$('bp41_slot').textContent=T('slot');
     submit.textContent=T('apply');
     const values=[...root.querySelectorAll('input')].map(el=>[el.id,el.value]);
     choose(slot);
     for(const [id,value] of values)$(id).value=value;
     preview()
   };
   form.resetPreview41=()=>choose(active(p));
   choose(slot)
 }
 function sync(g,why){
   $('bpForm41')?.syncPort41?.();
   if($('bpNow41'))$('bpNow41').textContent=T('active')+' · '+T(active(p)?'slot':'tube')+' · '+(why||'Fb '+fmt(g.front.fb,2)+' '+T('hz'))
 }
 return {active,scope,fault,info,T,panel,bind,sync}
})();
