// SPDX-License-Identifier: AGPL-3.0-only
// Panel coordinates in mm. Distance to a projected line (CSS px/mm)
// is projected area divided by the length of its tangent, also under shear.
const GuideMath35=(()=>{
 function scale({a,b,c,d}){
   const det=Math.abs(a*d-b*c);
   return [det/Math.hypot(c,d),det/Math.hypot(a,b)]
 }
 function choose({raw,span,margin,diam,others,projection,held,enabled},valid){
   const px=scale(projection);
   const axes=raw.map((v,i)=>{
     const options=[],s=span[i];
     function add(value,kind,n=0,offset=0){
       const distance=Math.abs(value-v)*px[i],id=kind+':'+n+':'+offset,keep=held?.[i]===id;
       if(value<margin||value>s-margin||!(distance<=(keep?8:5)))return;
       options.push({value,id,kind,n,offset,keep,distance})
     }
     if(enabled&&px[i]>0&&Number.isFinite(px[i])){
       add(s/2,'center');
       add(margin,'edge',0,-1);add(s-margin,'edge',0,1);
       for(const h of others){
         const u=i?h.y:h.x;
         add(u,'axis',h.n);
         // Opposite rim extrema coincide on this axis. This is not a
         // claim of tangency in 2D. Report the radial gap separately.
         for(const side of [-1,1])add(u+side*diam,'rim',h.n,side)
       }
     }
     return [...options,null]
   });
   const pairs=[];
   for(const x of axes[0])for(const y of axes[1]){
     const guides=[x,y],active=guides.filter(Boolean);
     pairs.push({guides,locks:active.filter(g=>g.keep).length,count:active.length,
       distance:Math.hypot(x?.distance||0,y?.distance||0)})
   }
   // Stable ties: centre, limits, then panel order. Never dislodge a
   // valid retained axis for a newly closer alignment.
   pairs.sort((a,b)=>b.locks-a.locks||b.count-a.count||a.distance-b.distance);
   for(const {guides,count} of pairs){
     const point=guides.map((g,i)=>g?g.value:raw[i]);
     if(!count||valid(...point))return {point,guides,held:guides.map(g=>g?.id)}
   }
 }
 return {scale,choose}
})();
const DriverGuides35=(()=>{
 const T=k=>irisLanguage.term('guide.'+k),num=v=>irisLanguage.number(v,2,true);
 function supported(q){
   const f=DW29.key(q);
   return BoxTurn25.supported(q)&&['front','left','right'].includes(f)&&
     Drivers29.all(q).every(h=>Drivers29.face(h)===f)&&q.cut>0&&q.cut<=q.diam&&!DW29.problem(q)
 }
 function controls(){
   const key=$('magnet'),b=$('toggle35');
   if(!key)return;
   if(!key.dataset.original35)key.dataset.original35=key.title;
   key.title=supported(p)?T('hint'):key.dataset.original35;
   key.setAttribute('aria-label',key.title);
   if(!b)return;
   b.setAttribute('aria-pressed',String(view.magnet));
   b.textContent=view.magnet?T('on'):T('off');
   b.title=key.title;
   b.style.background=view.magnet?'#0b6564':'#425364';
   b.onclick=()=>key.click()
 }
 function session(idx){
   const source=p,a=FrameSheets29.panel(source),span=DW29.dim(source).slice(0,2);
   const others=Drivers29.coords(source).map((h,i)=>({...h,n:i+1})).filter(h=>h.n!==idx+1);
   const diam=source.diam,margin=source.twin21?DW29.groupBorder(source):DW29.border(source);
   let held;
   function read(u,v,projection,ctrl){
     const enabled=view.magnet&&!ctrl;
     const at=(x,y)=>Drivers29.move(source,idx,{x,y});
     const pick=GuideMath35.choose({raw:[round(u),round(v)],span,margin,diam,others,projection,held,enabled},
       (x,y)=>!DW29.problem(at(x,y)));
     held=pick.held;
     const [x,y]=pick.point,q=at(x,y),why=DW29.problem(q);
     const lines=[],labels=[];
     for(const [i,g] of pick.guides.entries()){
       if(!g)continue;
       const t=g.value-(g.kind==='rim'?g.offset*diam/2:0);
       lines.push(i?[a.dx,t,a.dx+a.w,t]:[t,a.dy,t,a.dy+a.h]);
       const what=g.kind==='center'?T('center'):g.kind==='edge'?T('edge'):
         (g.kind==='rim'?T('rim'):T('axis'))+' №'+g.n;
       labels.push((i?'Y ':'X ')+what)
     }
     const gaps=others.map(h=>({n:h.n,gap:Math.hypot(x-h.x,y-h.y)-diam})).sort((a,b)=>a.gap-b.gap);
     const edge=Math.min(x-a.dx,y-a.dy,a.w+a.dx-x,a.h+a.dy-y)-diam/2;
     const unit=irisLanguage.term('unit.mm');
     const clearance=T('gap')+' '+num(edge)+(gaps.length?' · №'+gaps[0].n+' '+num(gaps[0].gap):'')+' '+unit;
     const mode=labels.join(' · ')||(ctrl?'Ctrl':T('free'));
     return {q,x,y,lines,why,mode,clearance,index:idx,r:diam/2,cut:q.cut/2,
       caption:'№'+(idx+1)+' · '+(why?T('blocked'):mode)+' · '+num(x)+' × '+num(y)+' '+unit}
   }
   function commit(out){
     if(!out||p!==source||out.why)return;
     const d=Drivers29.coords(source)[idx];
     if(out.x===d.x&&out.y===d.y)return;
     if(pendingSignal21())throw Error(irisLanguage.term('wall.pending'));
     BoxTurn25.check(out.q);
     remember();p=out.q;editor();render()
   }
   function finish(out){
     if(out?.why)return notify(irisLanguage.english?irisLanguage.term('drag.invalid'):out.why);
     try{commit(out)}catch(e){notify(e.message)}
   }
   return {read,commit,finish}
 }
 return {supported,session,controls}
})();
$('model3d').risGuides35=index=>DriverGuides35.supported(p)?DriverGuides35.session(index):null;
