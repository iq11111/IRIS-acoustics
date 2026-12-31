// SPDX-License-Identifier: AGPL-3.0-only
// Blank coordinates (mm), X right, Y down. Return points in wiring order.
// The anchor selects the transverse axis, never an offset of the equal grid.
function planRow37(holes,w,h,d,vertical,anchor){
 const n=holes.length,k=vertical?'y':'x',j=vertical?'x':'y';
 const fixed=holes.find(h=>h.n===anchor),same=(a,b)=>Math.abs(a-b)<1e-9;
 if(n<2||n>10||![w,h,d].every(v=>Number.isFinite(v)&&v>0)||
    (anchor!==0&&!fixed)||holes.some((p,i)=>p.n!==i+1||![p.x,p.y].every(Number.isFinite)))
   return {error:'invalid'};
 const g=((vertical?h:w)-n*d)/(n+1);
 if(g<0||d>(vertical?w:h))return {error:'fit'};
 const cross=fixed?fixed[j]:holes.every(p=>p[j]===holes[0][j])?holes[0][j]:(vertical?w:h)/2;
 const points=[],order=holes.slice().sort((a,b)=>a[k]-b[k]||a[j]-b[j]||a.n-b.n);
 for(const [i,hole] of order.entries()){
   const u=d/2+g+i*(d+g);
   // Preserve an already placed centre bit-for-bit on a floating-point tie.
   points[hole.n-1]={n:hole.n,[k]:same(hole[k],u)?hole[k]:u,[j]:cross}
 }
 const error=fixed&&points[anchor-1][k]!==fixed[k]?'anchor':'';
 const changed=holes.some((p,i)=>p.x!==points[i].x||p.y!==points[i].y);
 return {points,g,error,changed,k,order:order.map(p=>p.n)}
}

const Distribute37=(()=>{
 const T=k=>irisLanguage.term('row.'+k),mm=v=>irisLanguage.number(v,2,true);
 function open(source,a,holes,svg){
   const dlg=document.createElement('dialog'),unit=irisLanguage.term('unit.mm');
   dlg.id='row37';dlg.setAttribute('translate','no');dlg.setAttribute('aria-labelledby','title37');
   dlg.style.cssText='box-sizing:border-box;margin:auto;width:min(630px,96vw);max-height:92dvh;overflow:auto;padding:16px;border:none;border-radius:14px;color:#18384b;background:#f2f7fa;font:14px/1.4 system-ui;box-shadow:0 10px 48px #0005';
   dlg.innerHTML='<strong id="title37" style="font-size:18px">'+T('title')+' · Ø'+mm(source.diam)+' '+unit+'</strong>'+
     '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0">'+
     '<label>'+T('axis')+' <select id="axis37"><option value="x">'+T('h')+'</option><option value="y">'+T('v')+'</option></select></label>'+
     '<label>'+T('lock')+' <select id="anchor37"><option value="0">'+T('none')+'</option>'+
     holes.map(h=>'<option value="'+h.n+'">№'+h.n+'</option>').join('')+'</select></label></div>'+
     '<div style="font-size:13px">'+T('line')+' '+T('order')+'</div>'+
     '<div data-stage></div><div style="font-size:12px">'+T('before')+' X × Y, '+unit+'</div>'+
     '<div data-coords style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0;font-variant-numeric:tabular-nums"></div>'+
     '<div role="status" style="font-weight:650"></div>'+
     '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px"><button type="button">'+T('cancel')+'</button>'+
     '<button type="button" style="color:white;background:#006660" disabled>'+T('apply')+'</button></div>';
   const [axis,anchor]=dlg.querySelectorAll('select'),[cancel,apply]=dlg.querySelectorAll('button');
   for(const el of [axis,anchor,cancel,apply])el.style.cssText+=';min-height:38px;padding:6px 10px;border:1px solid #78939f;border-radius:7px;font:inherit;cursor:pointer';
   const status=dlg.querySelector('[role=status]'),coords=dlg.querySelector('[data-coords]'),stage=dlg.querySelector('[data-stage]');
   if(a.h>a.w)axis.value='y';
   const spread=(holes,axis)=>Math.max(...holes.map(p=>p[axis]))-Math.min(...holes.map(p=>p[axis]));
   if(spread(holes,'x')!==spread(holes,'y'))axis.value=spread(holes,'x')>spread(holes,'y')?'x':'y';
   const original=Drivers29.coords(source);
   function draw(plan,failed){
     const pic=svg.cloneNode(true);
     pic.style.cssText='display:block;margin:10px auto;width:100%;height:auto;max-height:30vh;pointer-events:none';
     for(const el of pic.querySelectorAll('[data-guide35],[data-preview34],[data-gaps36]'))el.remove();
     const color=failed?'#9a3026':'#116a68';
     for(const head of pic.querySelectorAll('[data-head34]')){
       const n=Number(head.dataset.head34),next=plan.points?.[n-1];
       head.removeAttribute('data-head34');
       if(!next)continue;
       const old=head.firstElementChild.cloneNode();
       old.setAttribute('transform',head.getAttribute('transform'));
       old.setAttribute('fill','none');old.setAttribute('stroke','#526777');pic.insertBefore(old,head);
       head.setAttribute('transform','translate('+next.x+' '+next.y+')');
       const rings=head.querySelectorAll('circle');
       rings[0].setAttribute('fill','none');rings[0].setAttribute('stroke',color);rings[0].removeAttribute('stroke-dasharray');
       rings[1].setAttribute('fill',color);
     }
     stage.replaceChildren(pic);
     coords.innerHTML=(plan.order||[]).map(n=>{
       const {x,y}=plan.points[n-1];
       return '<span style="border-radius:5px;background:#deebf0;padding:3px 7px">№'+n+' · '+mm(x)+' × '+mm(y)+'</span>'
     }).join('')
   }
   function refresh(){
     const id=+anchor.value,plan=planRow37(holes,a.w,a.h,source.diam,axis.value==='y',id);
     let error='',q;
     if(source!==p||!svg.isConnected||sheet!=='drawing')error=T('stale');
     else if(plan.error==='anchor'){
       const k=plan.k;
       error=T('fixed')+' №'+id+' · '+k.toUpperCase()+' '+mm(holes[id-1][k])+' '+unit+'. '+T('req')+' '+mm(plan.points[id-1][k])+' '+unit
     }else if(plan.error)error=T('fail');
     else try{
       const pts=plan.points.map(({x,y},i)=>({...original[i],
         x:x===holes[i].x?original[i].x:x+a.dx,y:y===holes[i].y?original[i].y:y+a.dy}));
       const margin=DW29.groupBorder(source),[w,h]=DW29.dim(source);
       if(pts.some(({x,y})=>Math.min(x,w-x,y,h-y)<margin-1e-9))error=T('fail');
       else{
         q=Drivers29.assign(source,pts);
         Drivers29.clean(q.twin21);
         BoxTurn25.check(q)
       }
     }catch(e){error=irisLanguage.english?T('bad'):e.message}
     draw(plan,!!error);
     apply.disabled=!!error||!plan.changed;
     apply.style.opacity=apply.disabled?'.45':'1';
     status.style.color=error?'#9a3026':'#0a585b';
     status.textContent=error?T('unfit')+' · '+error:!plan.changed?T('same'):
       T('gap')+' · '+mm(plan.g)+' '+unit+' × '+(holes.length+1);
     return apply.disabled?null:q
   }
   axis.onchange=anchor.onchange=refresh;
   dlg.onkeydown=e=>e.stopPropagation();
   dlg.onclose=()=>dlg.remove();
   cancel.onclick=()=>dlg.close();
   apply.onclick=()=>{
     const q=refresh();
     if(!q)return;
     if(pendingSignal21()){status.textContent=irisLanguage.term('wall.pending');return}
     dlg.close();remember();p=q;editor();render()
   };
   document.body.append(dlg);dlg.showModal();refresh()
 }
 return {open,label:()=>T('open')}
})();
