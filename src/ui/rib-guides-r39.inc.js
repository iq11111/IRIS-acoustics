// SPDX-License-Identifier: AGPL-3.0-only
// Front-face mm. Use the same wall, centre and section as the actual slot.
// This is a gesture constraint only. Coordinates in the project remain absolute.
const RibGuides39=(()=>{
 const T=k=>irisLanguage.term('rib.'+k);
 const fmt39=x=>Number(x.toFixed(3)).toLocaleString(irisLanguage.english?'en-US':'ru-RU',{useGrouping:false});
 let linkedProject=null;
 function supported(q){
   if(!q.vent||!q.slot||!q.rib||q.bend||q.side22||q.fold||q.bp22||q.horn||
      q.ortho27||q.twin21||q.contour29||q.activePR25||q.isobaric!=='single'||DW29.key(q)!=='front'||
      shape29.active(q)||Dock26.active(q)||multi20(q)||q.fins18?.length||
      q.stiffeners?.length||q.bevelOuter||q.bevelInner||!(q.ribT>0)||
      q.ribH!==portRibLayout(q).reach)return false;
   const g=port(q);
   return g.valid&&g.split&&g.sw===q.sw&&g.sh===q.sh&&g.px===q.px&&g.py===q.py
 }
 function sync(){
   const root=$('guides39');
   if(!root){linkedProject=null;return}
   const ready=supported(p),pair=ready&&p.ribCount===2;
   if(!pair||linkedProject!==p)linkedProject=null;
   const mirror=linkedProject===p;
   const key=$('mirror39');
   key.hidden=!pair;
   key.style.display=pair?'':'none';
   key.textContent=T('mirror')+(mirror?' ✓':'');
   key.setAttribute('aria-pressed',String(mirror));
   key.classList.toggle('active',mirror);
   key.onclick=()=>{linkedProject=mirror?null:p;sync()};
   $('hint39').textContent=ready?T('hint'):T('limit');
   const g=ready&&port(p);
   $('flow39').textContent=ready?T('air')+' '+g.areas.map(a=>fmt39(a/100)).join(' / ')+' '+T('area')+
     ' · '+fmt39(g.a*g.ribLen/1e6)+' '+T('litre')+' · '+T('rib')+' '+[g.ribLen,g.ribH,g.ribT].map(fmt39).join(' × ')+' '+T('unit'):''
 }
 // An invalid raw movement cannot be rescued by a magnetic target.
 function candidate(source,key,raw,linked,enabled,scale,held){
   const a=portRibLayout(source),i=key==='ribX2'?1:0;
   const pair=linked&&a.n===2;
   function make(pos){
     const q={...source,[key]:pos};
     if(pair)q[i?'ribX':'ribX2']=2*a.mid-pos;
     const axes=[q.ribX,q.ribX2].slice(0,a.n),{clear}=portRibLayout(q);
     const valid=axes.every(v=>Number.isFinite(v)&&v>=0&&v<=3000)&&clear.every(v=>v>=.1-1e-8);
     return {q,axes,clear,valid,pair,locked:false}
   }
   const loose=make(raw);
   if(loose.valid&&enabled&&scale>0&&Math.abs(raw-a[key])*scale<=GuideMath35.threshold(held)){
     const snap=make(a[key]);
     if(snap.valid)return {...snap,locked:true}
   }
   return loose
 }
 function session(key){
   if(!supported(p))return null;
   const source=p,a=portRibLayout(source),h=a.horizontal,linked=linkedProject===source;
   const start=a.mid-a.span/2,base=(h?p.px:p.py)-a.reach/2;
   const point=(u,v)=>h?[v,u]:[u,v];
   const segment=(u,v,U,V)=>[...point(u,v),...point(U,V)];
   let held=false;
   function read(x,y,projection,ctrl){
     const scale=GuideMath35.scale(projection)[+h],enabled=view.magnet&&!ctrl;
     const raw=round(h?y:x);
     const {q,axes,clear,valid,pair,locked}=candidate(source,key,raw,linked,enabled,scale,held);
     held=locked;
     const g=valid&&port(q),half=q.ribT/2;
     const why=!valid?T('stop'):!g.valid||!g.split||g.areas.length!==a.n+1||
       !(q.pl>q.t&&g.topGap>0)||g.gap13?.blocked||
       (!q.floor&&(Math.min(q.px,q.w-q.px)<q.t+g.u/2-1e-8||
         Math.min(q.py,q.h-q.py)<q.t+g.v/2-1e-8))||
       (q.floor&&q.py-q.sh/2<2*q.t-1e-8)||!(clearance(q)>=0)||!Number.isFinite(g.leff)?T('bad'):'';
     const lines=[],measures=[],plates=[];
     for(const u of axes)plates.push([point(u-half,base),point(u+half,base),point(u+half,base+a.reach),point(u-half,base+a.reach)]);
     if(enabled||pair)lines.push(segment(a.mid,base-10,a.mid,base+a.reach+10));
     if(enabled&&a.n===2)for(const u of [a.ribX,a.ribX2])lines.push(segment(u,base-6,u,base+a.reach+6));
     if(!why)clear.forEach((size,i)=>{
       const u=i?axes[i-1]+half:start,v=base+a.reach*.68;
       measures.push({segment:segment(u,v,u+size,v),text:fmt39(size),color:'#005579'})
     });
     const [cx,cy]=point(q[key],base+a.reach/2);
     const mode=(pair?T('link'):T('rib')+(key==='ribX'? ' 1':' 2'))+(locked?' · '+T('snap'):ctrl?' · Ctrl':'');
     return {q,why,plates,x:cx,y:cy,lines,measures,
       caption:mode+' · '+(h?'Y ':'X ')+axes.map(fmt39).join(' / ')+' '+T('unit'),
       clearance:why||T('gap')+' '+clear.map(fmt39).join(' / ')+' '+T('unit')}
   }
   function finish(out){
     if(!out||source!==p)return;
     if(out.why)return notify(out.why);
     const q=out.q;
     if(q.ribX===p.ribX&&q.ribX2===p.ribX2)return;
     if(pendingSignal21())return notify(irisLanguage.term('wall.pending'));
     remember();p=q;linkedProject=linked?q:null;editor();render()
   }
   return {read,finish}
 }
 return {candidate,session,sync}
})();
$('model3d').risRib39=RibGuides39.session;
