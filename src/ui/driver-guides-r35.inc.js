// SPDX-License-Identifier: AGPL-3.0-only
// Panel coordinates in mm. Distance to a projected line (CSS px/mm)
// is projected area divided by the length of its tangent, also under shear.
const GuideMath35=(()=>{
 function scale({a,b,c,d}){
   const det=Math.abs(a*d-b*c);
   return [det/Math.hypot(c,d),det/Math.hypot(a,b)]
 }
 // Ordered on a physical row, never on driver IDs. Allow different circular
 // flanges. All positions (including actual blank ends) are in box mm.
 const same=(a,b)=>Math.abs(a-b)<=1e-7;
 function rowAt(others,i,cross,diam){
   return others.filter(d=>same(i?d.x:d.y,cross)).map(d=>({u:i?d.y:d.x,r:d.r??diam/2})).sort((a,b)=>a.u-b.u)
 }
 function measures(i,pos,cross,others,diam,bounds){
   const row=rowAt(others,i,cross,diam);
   if(!row.length)return null;
   const [lo,hi]=bounds[i],r=diam/2;
   const moving={u:pos,r};row.push(moving);row.sort((a,b)=>a.u-b.u);
   const n=row.length,j=row.indexOf(moving);
   const spans=[];
   for(let k=0;k<=n;k++){
     const a=k?row[k-1].u+row[k-1].r:lo,b=k<n?row[k].u-row[k].r:hi;
     if(b<a-1e-7)return null;
     // A non-row flange can obstruct the measured line. Never draw
     // through it, or use its projected centre as a spacing reference.
     const clear=others.every(d=>{
       const u=i?d.y:d.x,v=i?d.x:d.y;
       return same(v,cross)||Math.hypot(v-cross,Math.max(a-u,0,u-b))>=(d.r??r)-1e-7
     });
     spans.push({a,b,len:Math.max(0,b-a),clear})
   }
   const match=(k,l)=>spans[k].clear&&spans[l].clear&&same(spans[k].len,spans[l].len);
   const fields=match(0,n);
   // A comparison has to involve the moved flange. Only expand a
   // consecutive run; equal *unrelated* intervals are not a uniform row.
   let best=null;
   for(const k of [j,j+1]){
     let left=k,right=k;
     while(left>0&&match(k,left-1))left--;
     while(right<n&&match(k,right+1))right++;
     if(right>left&&(!best||right-left+1>best.count)){
       const kind=left===0&&right===n?'all':left===0||right===n?'mixed':'gaps';
       best={kind,len:spans[k].len,count:right-left+1,parts:spans.slice(left,right+1)}
     }
   }
   const groups=best?[best]:[];
   if(fields&&(!best||best.kind==='gaps')&&(best||j===0||j===n-1))
     groups.push({kind:'fields',len:spans[0].len,count:2,parts:[spans[0],spans[n]]});
   if(!groups.length)return null;
   return {i,cross,groups}
 }
 function targets(i,others,diam,bounds,offer){
   const [lo,hi]=bounds[i],r=diam/2;
   const anchors=[...new Set(others.map(d=>i?d.x:d.y))].sort((a,b)=>a-b);
   for(const v of anchors){
     const row=rowAt(others,i,v,diam),n=row.length;
     for(let k=0;k<=n;k++){
       const L=k?row[k-1].u+row[k-1].r:lo,R=k<n?row[k].u-row[k].r:hi;
       const emit=x=>{
         if(x>=L+r-1e-7&&x<=R-r+1e-7)offer(x,v)
       };
       // Bisect the open interval, extend an adjacent pair at its
       // clear gap, or match the two outside fields.
       emit((L+R)/2);
       if(k>=2)emit(L+r+(row[k-1].u-row[k-1].r-row[k-2].u-row[k-2].r));
       if(k+1<n)emit(R-r-(row[k+1].u-row[k+1].r-row[k].u-row[k].r));
       if(!k)emit(lo+r+(hi-row[n-1].u-row[n-1].r));
       if(k===n)emit(hi-r-(row[0].u-row[0].r-lo))
     }
   }
 }
 const threshold=held=>held?8:5;
 function choose({raw,span,margin,diam,others,projection,held,enabled,bounds=span.map(s=>[0,s])},valid){
   // Reject an inadmissible pointer position before offering any snap.
   if(enabled&&!valid(...raw))return {point:raw,guides:[null,null],held:[]};
   const px=scale(projection);
   const axes=raw.map((v,i)=>{
     const options=[],s=span[i];
     function add(value,kind,n=0,offset=0,cross){
       const distance=Math.abs(value-v)*px[i],id=kind+':'+n+':'+offset,keep=held?.[i]===id;
       if(value<margin||value>s-margin||!(distance<=threshold(keep)))return;
       options.push({value,id,kind,n,offset,keep,distance,cross})
     }
     if(enabled&&px[i]>0&&Number.isFinite(px[i])){
       add(s/2,'center');
       add(margin,'edge',0,-1);add(s-margin,'edge',0,1);
       for(const h of others){
         const u=i?h.y:h.x;
         add(u,'axis',h.n);
         // Opposite rim extrema coincide on this axis. This is not a
         // claim of tangency in 2D. Report the radial gap separately.
         for(const side of [-1,1])add(u+side*(diam/2+(h.r??diam/2)),'rim',h.n,side)
       }
       targets(i,others,diam,bounds,(u,cross)=>{
         if(Math.abs(cross-raw[1-i])*px[1-i]<=threshold(true))add(u,'spacing',u,cross,cross)
       })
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
     const matches=[];
     let skip=false;
     for(let i=0;i<2;i++){
       const g=guides[i];
       if(!g)continue;
       if(g.kind==='spacing'&&(!guides[1-i]||!same(point[1-i],g.cross))){skip=true;break}
       const m=measures(i,point[i],point[1-i],others,diam,bounds);
       if(m)matches.push(m);
       else if(g.kind==='spacing'){skip=true;break}
     }
     if(skip)continue;
     if(!count||valid(...point)){
       // At a grid intersection show one true comparison, with preference
       // for the axis which supplied a new spacing target.
       const match=matches.find(m=>guides[m.i].kind==='spacing')||matches[0];
       return {point,guides,held:guides.map(g=>g?.id),match}
     }
   }
 }
 return {scale,choose,measures,threshold}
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
   if($('precision40'))$('precision40').textContent=T('precise');
   if(!key)return;
   if(!key.dataset.original35)key.dataset.original35=key.title;
   key.title=PipeGuides38.supported(p)?PipeGuides38.T('magnet'):supported(p)?T('hint'):key.dataset.original35;
   key.setAttribute('aria-label',key.title);
   if(!b)return;
   b.setAttribute('aria-pressed',String(view.magnet));
   b.textContent=view.magnet?T('on'):T('off');
   b.title=key.title;
   b.style.background=view.magnet?'#0b6564':'#425364';
   b.onclick=()=>key.click()
 }
 function session(idx,pipe=null){
   const source=p,a=FrameSheets29.panel(source),span=DW29.dim(source).slice(0,2);
   const others=pipe?.other||Drivers29.coords(source).map((h,i)=>({...h,n:i+1})).filter(h=>h.n!==idx+1);
   const diam=pipe?2*Bell29.rim(pipe.t):source.diam;
   const margin=pipe?Bell29.margin(pipe.t,source.t):source.twin21?DW29.groupBorder(source):DW29.border(source);
   const bounds=[[a.dx,a.dx+a.w],[a.dy,a.dy+a.h]];
   let held;
   function read(u,v,projection,ctrl){
     const enabled=view.magnet&&!ctrl;
     const problem=pipe?PipeGuides38.problem:DW29.problem;
     const at=(x,y)=>pipe?PipeGuides38.moved(source,idx,x,y):Drivers29.move(source,idx,{x,y});
     const pick=GuideMath35.choose({raw:[round(u),round(v)],span,margin,diam,others,projection,held,enabled,bounds},
       (x,y)=>!problem(at(x,y)));
     held=pick.held;
     const [x,y]=pick.point,q=at(x,y),why=problem(q);
     const lines=[],labels=[];
     for(const [i,g] of pick.guides.entries()){
       if(!g)continue;
       const t=g.value-(g.kind==='rim'?g.offset*diam/2:0);
       lines.push(i?[a.dx,t,a.dx+a.w,t]:[t,a.dy,t,a.dy+a.h]);
       const what=g.kind==='spacing'?T('equal'):g.kind==='center'?T('center'):g.kind==='edge'?T('edge'):
         (g.kind==='rim'?T('rim'):T('axis'))+(pipe&&!g.n?' '+PipeGuides38.T('head'):' №'+g.n);
       labels.push((i?'Y ':'X ')+what)
     }
     const gaps=others.map(h=>({n:h.n,gap:Math.hypot(x-h.x,y-h.y)-(h.r??diam/2)-diam/2})).sort((a,b)=>a.gap-b.gap);
     const edge=Math.min(x-a.dx,y-a.dy,a.w+a.dx-x,a.h+a.dy-y)-diam/2;
     const unit=irisLanguage.term('unit.mm');
     let clearance=T('gap')+' '+num(edge)+(gaps.length?' · №'+gaps[0].n+' '+num(gaps[0].gap):'')+' '+unit;
     const name=pipe?PipeGuides38.T('pipe')+' №'+pipe.t.tubeId28:'№'+(idx+1);
     if(pipe){
       const ref=g=>g.n?'№'+g.n:PipeGuides38.T('head');
       clearance=PipeGuides38.T('edge')+' '+num(edge)+gaps.map(g=>' · '+ref(g)+' '+num(g.gap)).join('')+' '+unit
     }
     const measures=[];
     if(pick.match&&!why){
       const {i,cross,groups}=pick.match;
       labels.length=0;
       labels.push((i?'Y ':'X ')+T('equal'));
       clearance=groups.map(({kind,count,len,parts})=>{
         const color=kind==='fields'?'#ad4509':'#00695e';
         const label=kind==='fields'?T('fields'):kind==='all'?T('all'):
           kind==='mixed'?T('mixed'):T('gaps');
         for(const {a,b} of parts)measures.push({color,kind,text:num(len),
           segment:i?[cross,a,cross,b]:[a,cross,b,cross]});
         return label+' '+count+' × '+num(len)
       }).join(' · ')+' '+unit
     }
     const mode=labels.join(' · ')||(ctrl?'Ctrl':T('free'));
     return {q,x,y,name,lines,measures,why,mode,clearance,index:idx,r:diam/2,cut:pipe?pipe.t.pd/2:q.cut/2,
       caption:name+' · '+(why?T('blocked'):mode)+' · '+num(x)+' × '+num(y)+' '+unit}
   }
   // Stage a transfer on the destination face only. No in-flight writes
   // to project or history, no automatic search for another landing point.
   function across(face,u,v){
     held=undefined;
     const x=round(u),y=round(v);
     let q;
     if(pipe){
       q=PipeGuides38.moved(source,idx,x,y);
       (idx?q.ports20[idx-1]:q).portWall26=face
     }else q=Drivers29.move(source,idx,{x,y,driverWall29:face});
     const error=DW29.problem(q);
     const why=error&&irisLanguage.english?irisLanguage.term('drag.invalid'):error;
     const name=pipe?PipeGuides38.T('pipe')+' №'+pipe.t.tubeId28:'№'+(idx+1);
     return {q,x,y,face40:face,why,r:diam/2,cut:pipe?pipe.t.pd/2:q.cut/2,lines:[],measures:[],
       caption:name+' · '+irisLanguage.term('wall.'+face)+' · '+num(x)+' × '+num(y)+' '+irisLanguage.term('unit.mm'),
       clearance:why?T('blocked'):irisLanguage.term('drag.ok')}
   }
   function commit(out){
     if(!out||p!==source||out.why)return;
     const d=pipe?{x:pipe.t.px,y:pipe.t.py}:Drivers29.coords(source)[idx];
     if(!out.face40&&out.x===d.x&&out.y===d.y)return;
     if(pendingSignal21())throw Error(irisLanguage.term('wall.pending'));
     if(pipe&&!out.face40)PipeGuides38.check(out.q);
     else{
       const result=BoxTurn25.check(out.q);
       if(pipe&&multi20(out.q)&&result.ports20?.length!==tubes20(out.q).length)throw Error(PipeGuides38.T('invalid'))
     }
     remember();p=out.q;editor();render()
   }
   function finish(out){
     if(out?.why)return notify(!pipe&&irisLanguage.english?irisLanguage.term('drag.invalid'):out.why);
     try{commit(out)}catch(e){notify(e.message)}
   }
   return {read,commit,finish,across}
 }
 return {supported,session,controls}
})();
$('model3d').risGuides35=index=>DriverGuides35.supported(p)?DriverGuides35.session(index):null;

// One owner from press to release. A screen-space drag is invalid once its
// project, panel, drawing transform or viewport no longer matches the press.
const GuideMotion40=(()=>{
 let active=null;
 function cancel(){active?.abort();PipeGuides38.disarm()}
 function begin(el,id,abort){
   active?.abort();
   const source=p,mode=sheet,pane=tab,section=boxTab10;
   const box=()=>{const {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height]};
   const origin=box();
   function valid(){
     return active===token&&el.isConnected&&source===p&&mode===sheet&&pane===tab&&
       section===boxTab10&&box().every((v,i)=>Math.abs(v-origin[i])<.01)
   }
   function check(){
     if(valid())return true;
     if(active===token)abort();
     return false
   }
   const observer=new ResizeObserver(check);
   const token={abort,check,done(){
     observer.disconnect();
     if(active===token)active=null
   }};
   active=token;observer.observe(el);
   return token
 }
 window.addEventListener('resize',cancel);
 window.addEventListener('blur',cancel);
 window.addEventListener('wheel',cancel,{capture:true,passive:true});
 window.addEventListener('keydown',e=>{if(e.key==='Escape')PipeGuides38.disarm()},true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
 window.addEventListener('pointerdown',e=>{
   if(e.target!==$('model3d')&&e.target!==$('cross38'))PipeGuides38.disarm()
 },true);
 $('model3d').risBegin40=begin;
 return {begin,cancel,check:()=>active?.check()}
})();