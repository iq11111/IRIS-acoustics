// SPDX-License-Identifier: AGPL-3.0-only
// The on-screen blank uses the drill sheet datum. Only the ghost moves until release.
const DrawingDrag34=(()=>{
 const T=k=>irisLanguage.term('drag.'+k),mm=v=>irisLanguage.number(v,2,true);
 let cancel=null,selected=1; // UI index only, never project coordinates
 function mount(bp){
   cancel?.();
   const root=document.createElement('section');
   root.id='move34';root.setAttribute('translate','no');
   root.style.cssText='max-width:210mm;margin:10px auto;padding:10px;background:#f2f7fa;color:#17364a;border-radius:10px;line-height:1.45;font-size:13px';
   bp.prepend(root);
   const face=DW29.key(p);
   if(!BoxTurn25.supported(p)||!['front','left','right'].includes(face)||
      Drivers29.all(p).some(d=>Drivers29.face(d)!==face)||!(p.cut>0&&p.cut<=p.diam)||DW29.problem(p)){
     root.textContent=T('scope');return
   }
   const a=FrameSheets29.panel(p),holes=FrameSheets29.points(p,a);
   const unit=irisLanguage.term('unit.mm'),faceName=irisLanguage.term('wall.'+face);
   const note=face==='front'?T('front'):face==='left'?T('left'):T('right');
   const size=Math.max(a.w,a.h)*.04;
   const pipes=p.vent?cutTubes28(p).filter(v=>v.face===face):[];
   const ring=(r,style)=>'<circle vector-effect="non-scaling-stroke" r="'+r+'" '+style+'/>';
   const at=(x,y)=>'translate('+x+' '+y+')';
   const label=(id,r)=>'<text text-anchor="middle" dominant-baseline="central" font-size="'+Math.min(size,r)+'" fill="white">'+id+'</text>';
   root.innerHTML='<strong>'+T('title')+' · '+faceName+' · '+mm(a.w)+' × '+mm(a.h)+' '+unit+'</strong>'+
     '<div>'+note+' '+T('guide')+'</div>'+
     '<svg style="display:block;margin:8px auto;width:100%;min-width:0;height:auto;max-height:36vh;user-select:none;touch-action:none" viewBox="-2 -2 '+(a.w+4)+' '+(a.h+4)+'">'+
     '<rect width="'+a.w+'" height="'+a.h+'" fill="#fff" stroke="#496175" vector-effect="non-scaling-stroke" stroke-width="2"/>'+
     pipes.map(v=>'<g transform="'+at(v.U,v.V)+'">'+ring(Bell29.bore(v)/2,'fill="#964711"')+label('P',v.pd/2)+'</g>').join('')+
     holes.map(({x,y,n})=>'<g data-head34="'+n+'" transform="'+at(x,y)+'" style="touch-action:none;cursor:grab">'+
       ring(p.diam/2,'fill="#dbefee" stroke="#17746e" stroke-dasharray="5 3"')+
       ring(p.cut/2,'fill="#116a68"')+label(n,p.cut/2)+'</g>').join('')+
     '<g data-preview34="" style="pointer-events:none;display:none">'+
       '<path stroke="currentColor" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" fill="none"/>'+
       ring(p.diam/2,'fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-dasharray="5 3"')+
       ring(p.cut/2,'fill="none" stroke="currentColor" stroke-width="3"')+'</g></svg>'+
     '<div role="status" style="font-variant-numeric:tabular-nums;font-weight:600;min-height:2.9em"></div>';
   const svg=root.querySelector('svg'),status=root.lastElementChild,ghost=svg.lastElementChild;
   const xy=(u,v)=>'X '+mm(u)+' · Y '+mm(v)+' '+unit;
   function show(n,x,y,msg,bad=false){
     status.textContent='№'+n+' · '+T('blank')+' '+xy(x,y)+(a.dx?' · '+T('box')+' '+xy(x+a.dx,y+a.dy):'')+' — '+msg;
     status.style.color=bad?'#982610':'#0c5357'
   }
   function idle(h,msg){show(h.n,h.x,h.y,msg)}
   idle(holes[selected-1]||holes[0],T('hint'));
   svg.onpointerdown=e=>{
     const g=e.target.closest('[data-head34]');
     if(!g||cancel||!e.isPrimary||e.button!==0)return;
     e.preventDefault();
     const h=holes[+g.dataset.head34-1],idx=h.n-1,source=p,original=Drivers29.coords(p)[idx];
     const [w,height]=DW29.dim(p),id=e.pointerId;
     selected=h.n;
     let refusal='';
     const point=v=>new DOMPoint(v.clientX,v.clientY).matrixTransform(svg.getScreenCTM().inverse());
     const start=point(e);
     const snap=(v,delta,span)=>Math.abs(delta)<1e-7?v:magnetic(round(v+delta),span);
     function preview(v){
       if(!svg.isConnected||p!==source||sheet!=='drawing'||!svg.getScreenCTM()){idle(h,T('cancel'));return}
       const end=point(v),x=snap(original.x,end.x-start.x,w),y=snap(original.y,end.y-start.y,height);
       if(Math.hypot(v.clientX-e.clientX,v.clientY-e.clientY)<2||x===original.x&&y===original.y){
         ghost.style.display='none';idle(h,T('hint'));return
       }
       const q=Drivers29.move(source,idx,{x,y});
       // Same mounting and basket/port checks as the 3D tool. No clamping or search.
       const why=DW29.problem(q),u=x-a.dx,b=y-a.dy;
       ghost.style.display='block';ghost.style.color=why?'#b02d20':'#086795';
       ghost.setAttribute('transform',at(u,b));
       ghost.firstElementChild.setAttribute('d','M'+(-u)+' 0H0V'+(-b));
       refusal=why&&irisLanguage.english?T('invalid'):why;
       show(h.n,u,b,refusal||T('ok'),!!why);
       return why?null:q
     }
     function stop(){
       cancel=null;svg.onpointermove=svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=null;
       window.removeEventListener('keydown',key,true);window.removeEventListener('blur',abort);
       if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);
       g.style.opacity='';ghost.style.display='none'
     }
     function abort(){stop();idle(h,T('cancel'))}
     function key(v){if(v.key==='Escape'){v.preventDefault();v.stopImmediatePropagation();abort()}}
     svg.setPointerCapture(id);cancel=abort;g.style.opacity='.35';idle(h,T('hint'));
     window.addEventListener('keydown',key,true);window.addEventListener('blur',abort);
     svg.onpointercancel=svg.onlostpointercapture=v=>{if(v.pointerId===id)abort()};
     svg.onpointermove=v=>{if(v.pointerId===id)preview(v)};
     svg.onpointerup=v=>{
       if(v.pointerId!==id)return;
       const q=preview(v);stop();
       if(q===null){show(h.n,h.x,h.y,T('cancel')+' · '+refusal,true);return}
       if(!q)return;
       try{
         if(pendingSignal21())throw Error(irisLanguage.term('wall.pending'));
         BoxTurn25.check(q)
       }catch(err){show(h.n,h.x,h.y,err.message,true);return}
       remember();p=q;editor();render()
     }
   }
 }
 return {mount}
})();
