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
   const heads=DriverGuides35.supported(p),tubes=PipeGuides38.supported(p);
   if(!heads&&!tubes){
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
   root.innerHTML='<button id="toggle35" type="button" style="border:0;border-radius:8px;color:white;margin:0 9px 5px 0;padding:6px 10px;min-height:34px"></button><strong>'+(heads?T('title'):PipeGuides38.T('pipe'))+' · '+faceName+' · '+mm(a.w)+' × '+mm(a.h)+' '+unit+'</strong>'+
     '<div>'+note+' '+(tubes?PipeGuides38.T('hint'):T('guide'))+'</div>'+
     '<svg style="display:block;margin:8px auto;width:100%;min-width:0;height:auto;max-height:36vh;user-select:none;touch-action:none" viewBox="-2 -2 '+(a.w+4)+' '+(a.h+4)+'">'+
     '<rect width="'+a.w+'" height="'+a.h+'" fill="#fff" stroke="#496175" vector-effect="non-scaling-stroke" stroke-width="2"/>'+
     pipes.map(v=>tubes?'<g data-tube38="'+v.id+'" style="touch-action:none;cursor:grab" transform="'+at(v.U,v.V)+'">'+
       ring(Bell29.rim(v),'fill="#fff3de" stroke="#914317" stroke-dasharray="5 3"')+
       ring(Bell29.bore(v)/2,'fill="#d48647"')+ring(v.pd/2,'fill="#80370c"')+label('P'+v.id,v.pd/3)+'</g>':'<g transform="'+at(v.U,v.V)+'">'+ring(Bell29.bore(v)/2,'fill="#964711"')+label('P',v.pd/2)+'</g>').join('')+
     holes.map(({x,y,n})=>'<g '+(heads?'data-head34="'+n+'" style="touch-action:none;cursor:grab"':'')+' transform="'+at(x,y)+'">'+
       ring(p.diam/2,'fill="#dbefee" stroke="#17746e" stroke-dasharray="5 3"')+
       ring(p.cut/2,'fill="#116a68"')+label(n,p.cut/2)+'</g>').join('')+
     '<path data-guide35="" style="pointer-events:none" stroke="#a41975" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/>'+
     '<g data-preview34="" style="pointer-events:none;display:none">'+
       '<path stroke="currentColor" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" fill="none"/>'+
       ring(p.diam/2,'fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-dasharray="5 3"')+
       ring(p.cut/2,'fill="none" stroke="currentColor" stroke-width="3"')+'</g></svg>'+
     '<div role="status" style="font-variant-numeric:tabular-nums;font-weight:600;min-height:2.9em"></div>';
   DriverGuides35.controls();
   const lines=root.querySelector('[data-guide35]');
   const svg=root.querySelector('svg'),status=root.lastElementChild,ghost=svg.lastElementChild;
   const marks=document.createElementNS(svg.namespaceURI,'g');
   marks.style.pointerEvents='none';marks.setAttribute('data-gaps36','');svg.append(marks);
   if(holes.length>1){
     const button=document.createElement('button');
     button.id='distribute37';button.type='button';button.textContent=Distribute37.label();
     button.style.cssText='border:1px solid #147779;border-radius:8px;background:white;color:#0b5559;font-weight:600;padding:6px 10px;margin:0 8px 5px 0;min-height:34px';
     button.onclick=()=>{if(!cancel)Distribute37.open(p,a,holes,svg)};
     root.querySelector('strong').before(button)
   }
   function paint(parts){
     const s=svg.getScreenCTM().a;
     if(!(s>0))return;
     for(const {segment:[x,y,X,Y],color,kind,text} of parts){
       const horizontal=y===Y,len=Math.hypot(X-x,Y-y)*s;
       const add=(tag,attrs)=>{
         const el=document.createElementNS(svg.namespaceURI,tag);
         for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
         marks.append(el);return el
       };
       const l=x-a.dx,t=y-a.dy,r=X-a.dx,b=Y-a.dy;
       const u=horizontal?0:5/s,v=horizontal?5/s:0;
       const d='M'+l+' '+t+'L'+r+' '+b+'M'+(l-u)+' '+(t-v)+'l'+2*u+' '+2*v+'M'+(r-u)+' '+(b-v)+'l'+2*u+' '+2*v;
       for(const w of [5,2.5])add('path',{d,stroke:w===5?'white':color,'stroke-width':w/s,fill:'none'});
       // Actual endpoints stay in panel mm. Narrow runs use the shared legend.
       if(len>=text.length*8+9){
         const cx=(l+r)/2,cy=(t+b)/2;
         add('text',{x:cx,y:cy-10/s,'text-anchor':'middle','font-size':12/s,'font-weight':700,
           transform:horizontal?'':'rotate(-90 '+cx+' '+cy+')',fill:color,stroke:'white','stroke-width':3/s,
           'paint-order':'stroke','data-interval36':kind}).textContent=text
       }
     }
   }
   const xy=(u,v)=>'X '+mm(u)+' · Y '+mm(v)+' '+unit;
   function show(n,x,y,msg,bad=false){
     status.textContent=(typeof n==='string'?n:'№'+n)+' · '+T('blank')+' '+xy(x,y)+(a.dx?' · '+T('box')+' '+xy(x+a.dx,y+a.dy):'')+(msg?' — '+msg:'');
     status.style.color=bad?'#982610':'#0c5357'
   }
   function idle(h,msg){show(h.n,h.x,h.y,msg)}
   function tubeName(t){
     return PipeGuides38.T('pipe')+' №'+t.tubeId28+' · Ø'+mm(t.pd)+' / '+PipeGuides38.T('bore')+' '+mm(Bell29.bore(t))+' / '+PipeGuides38.T('rim')+' '+mm(2*Bell29.rim(t))+' '+unit
   }
   if(!heads)show(tubeName(pipes[0]),pipes[0].U,pipes[0].V,'');
   else idle(holes[selected-1]||holes[0],T('hint'));
   svg.onpointerdown=e=>{
     const g=e.target.closest('[data-head34],[data-tube38]');
     if(!g||cancel||!e.isPrimary||e.button!==0)return;
     e.preventDefault();
     const tube=pipes.find(t=>t.id===Number(g.dataset.tube38));
     const h=tube?{x:tube.U,y:tube.V,n:tubeName(tube)}:holes[+g.dataset.head34-1];
     const source=p,original=tube?{x:tube.px,y:tube.py}:Drivers29.coords(p)[h.n-1];
     const session=tube?PipeGuides38.session(tube.id):DriverGuides35.session(h.n-1),id=e.pointerId;
     if(!session)return;
     const [rim,bore]=ghost.querySelectorAll('circle');
     rim.setAttribute('r',tube?Bell29.rim(tube):p.diam/2);
     bore.setAttribute('r',tube?Bell29.bore(tube)/2:p.cut/2);
     let last=null;
     if(!tube)selected=h.n;
     let refusal='';
     const point=v=>new DOMPoint(v.clientX,v.clientY).matrixTransform(svg.getScreenCTM().inverse());
     const start=point(e),scope40=GuideMotion40.begin(svg,id,abort);
     function preview(v,ctrl=v.ctrlKey){
       if(!scope40.check())return;
       last=v;
       marks.replaceChildren();lines.setAttribute('d','');
       if(!svg.isConnected||p!==source||sheet!=='drawing'||!svg.getScreenCTM()){idle(h,T('cancel'));return}
       const end=point(v);
       if(Math.hypot(v.clientX-e.clientX,v.clientY-e.clientY)<2){
         ghost.style.display='none';idle(h,tube?PipeGuides38.T('hint'):T('hint'));return
       }
       const out=session.read(original.x+end.x-start.x,original.y+end.y-start.y,svg.getScreenCTM(),ctrl);
       const {x,y,why}=out,u=x-a.dx,b=y-a.dy;
       lines.setAttribute('d',out.lines.map(([x0,y0,x1,y1])=>'M'+(x0-a.dx)+' '+(y0-a.dy)+'L'+(x1-a.dx)+' '+(y1-a.dy)).join(''));
       paint(out.measures);ghost.style.display='block';ghost.style.color=why?'#b02d20':'#086795';
       ghost.setAttribute('transform',at(u,b));
       ghost.firstElementChild.setAttribute('d','M'+(-u)+' 0H0V'+(-b));
       refusal=why&&!tube&&irisLanguage.english?T('invalid'):why;
       show(h.n,u,b,refusal||out.mode+' · '+out.clearance+' · '+T('ok'),!!why);
       return why?null:out
     }
     function stop(){
       scope40.done();cancel=null;svg.onpointermove=svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=null;
       window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);window.removeEventListener('blur',abort);
       if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);
       marks.replaceChildren();lines.setAttribute('d','');g.style.opacity='';ghost.style.display='none'
     }
     function abort(){stop();idle(h,T('cancel'))}
     function key(v){
       if(v.key==='Escape'){v.preventDefault();v.stopImmediatePropagation();abort()}
       else if(v.key==='Control'&&last&&!v.repeat)preview(last,v.ctrlKey)
     }
     svg.setPointerCapture(id);cancel=abort;g.style.opacity='.35';idle(h,tube?PipeGuides38.T('hint'):T('hint'));
     window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);window.addEventListener('blur',abort);
     svg.onpointercancel=svg.onlostpointercapture=v=>{if(v.pointerId===id)abort()};
     svg.onpointermove=v=>{if(v.pointerId===id)preview(v)};
     svg.onpointerup=v=>{
       if(v.pointerId!==id)return;
       if(!scope40.check())return;
       const q=preview(v);stop();
       if(q===null){show(h.n,h.x,h.y,T('cancel')+' · '+refusal,true);return}
       if(!q)return;
       try{session.commit(q)}catch(err){show(h.n,h.x,h.y,err.message,true)}
     }
   }
 }
 return {mount}
})();
