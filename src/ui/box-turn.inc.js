// SPDX-License-Identifier: AGPL-3.0-only
// D28-03. The model uses mm from the front/top/left corner. +Y points
// down. Rotate a centre and its outward normal, then recover local U,V
// in the NEW face basis. The listener and the camera are not attached.
const BoxTurn25=(()=>{
 'use strict';
 const T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const fail=(ru,en)=>{throw Error(T(ru,en))};
 function supported(q){
   return !q.fold&&!q.horn&&!q.bp22&&!q.activePR25&&!q.ortho27&&!q.shape29&&!q.solid18&&
     !q.duo29&&!q.contour29&&!q.foam20&&!q.brace&&!q.stiffeners?.length&&
     !q.nosov26&&!q.free&&!q.source13&&q.mount==='front'&&DW29.eligible(q)&&
     (q.twin21?ArrayProject.multi(q):q.vent?VentedProject.accepts(q):SealedProject.accepts(q))
 }
 function turn(q,right){
   if(!supported(q)){
     if(q.fold==='qw')fail('После поворота канал ЧВ вышел бы из плоскости XZ. Вертикальный тракт не поддерживается.',
       'The QW path would leave the XZ plane. Vertical routing is unsupported.');
     fail('Доступно для прямоугольного ЗЯ или ФИ с одной прямой круглой трубой без раструбов. Нужны 1–10 одинаковых круглых головок наружного монтажа без распорок и облицовки.',
       'Use a rectangular sealed box or a single straight round unflared vent, 1–10 identical surface-mounted round drivers, no braces or lining.')
   }
   let n={...q,w:q.h,h:q.w};
   function mount(face,u,v){
     const [x,y,z]=PR25.pos(q,{face,u,v}),[i,j,k]=PR25.dirs[face];
     const normal=right?[-j,i,k]:[j,-i,k];
     const xyz=right?[mirrorQwX28(q.h,y),x,z]:[y,mirrorQwX28(q.w,x),z];
     const wall=Object.keys(PR25.dirs).find(f=>normal.every((c,m)=>PR25.dirs[f][m]===c));
     const [a,b]=DW29.axes(wall);
     return [wall,xyz[a],xyz[b]]
   }
   if(q.twin21){
     // Validate the raw record first. coords deliberately strips non-placement
     // fields and a missing face means front independently for each driver.
     Drivers29.clean(q.twin21);
     const pts=Drivers29.coords(q).map(d=>{
       const [driverWall29,x,y]=mount(Drivers29.face(d),d.x,d.y);
       return {driverWall29,x,y}
     });
     n=Drivers29.assign(n,pts);
     Drivers29.clean(n.twin21)
   }else [n.driverWall29,n.x,n.y]=mount(DW29.key(q),q.x,q.y);
   if(q.vent)[n.portWall26,n.px,n.py]=mount(q.portWall26||'front',q.px,q.py);
   return n
 }
 function check(q){
   if(!(q.cut>0&&q.cut<=q.diam&&[q.x,q.y,q.diam,q.t].every(Number.isFinite)))
     fail('Проверьте размеры выреза, фланца и центр динамика.','Check the cutout, rim and driver centre.');
   const why=DW29.problem(q);
   if(why)throw Error(T(why,'Check the cutout, rim, motor and tube clearances.'));
   if(q.vent){
     const copy={...q};
     if(!fitPort(copy)||['px','py','pd','pl','portWall26'].some(k=>copy[k]!==q[k]))
       fail('Труба не помещается без изменения параметров.','Tube would require resizing or relocation.')
   }
   const r=solveModel(working(q));
   if(q.twin21&&r.engine3b!==ArraySI.model)
     fail('Не подтверждён расчёт массива.','Driver array calculation unavailable.');
   if(!(r.net>0&&r.rows?.length&&(q.vent?r.fb:r.fc)>0))
     fail('Проверьте объём и настройку.','Check net volume and tuning.');
   return r
 }
 function compare(q,b){
   const a=check(q),r=check(b);
   for(const key of ['gross','net','portLitres','leff','eqD',q.vent?'fb':'fc'])
     if(!Number.isFinite(r[key])||Math.abs(a[key]-r[key])>1e-7||!Number.isFinite(a[key]))
       fail('После поворота изменились параметры короба. Проект оставлен без изменений.',
         'Enclosure parameters would change. Project unchanged.')
 }
 const face=f=>T(PR25.names[f],f);
 const num=x=>T(fmt(x,2),x.toFixed(2));
 // Separate wall views keep coincident front projections distinguishable.
 function groupCard(q,title){
   const heads=Drivers29.coords(q).map((d,i)=>({wall:Drivers29.face(d),u:d.x,v:d.y,r:q.cut/2,id:i+1}));
   if(q.vent)heads.push({wall:q.portWall26||'front',u:q.px,v:q.py,r:Bell29.bore(q)/2,id:0});
   const views=[...new Set(heads.map(d=>d.wall))].map(f=>{
     const [w,h]=PR25.dims(q,f),items=heads.filter(d=>d.wall===f);
     const size=Math.max(w,h)*.05;
     return '<b>'+face(f)+'</b><svg aria-hidden="true" data-wall27="'+f+'" viewBox="0 0 '+w+' '+h+'" style="height:auto;max-height:155px">'+
       '<rect width="'+w+'" height="'+h+'" fill="none" stroke="currentColor" stroke-width="'+size*.35+'"/>'+
       items.map(({id,u,v,r})=>'<circle data-mount27="'+id+'" cx="'+u+'" cy="'+v+'" r="'+r+'" fill="'+(id?'#08766f':'#a65300')+'"/>'+
         '<text x="'+u+'" y="'+v+'" text-anchor="middle" dominant-baseline="central" font-size="'+Math.min(size*1.5,r)+'" fill="white">'+(id||'P')+'</text>').join('')+
       '</svg><p>'+items.map(d=>(d.id?'№'+d.id:T('Труба','Tube'))+' · '+num(d.u)+' × '+num(d.v)).join('<br>')+'</p>'
   });
   return '<div><b>'+title+'</b><p>'+[q.w,q.h,q.d].map(num).join(' × ')+'</p>'+views.join('')+'</div>'
 }
 function card(q,title){
   if(q.twin21)return groupCard(q,title);
   const pad=Math.max(q.w,q.h)*.055;
   const item=(f,u,v,r,col)=>{
     const [x,y]=PR25.pos(q,{face:f,u,v});
     return '<circle cx="'+x+'" cy="'+y+'" r="'+(PR25.dirs[f][2]?r:pad*.66)+'" fill="'+col+
       '" fill-opacity=".68" stroke="'+col+'" '+(f==='back'?'stroke-dasharray="'+pad*.45+'"':'')+'/>'
   };
   const spec=(name,f,u,v)=>'<br>'+name+' · '+face(f)+'<br>'+num(u)+' × '+num(v);
   const h=DW29.key(q),p=q.portWall26||'front';
   return '<div><b>'+title+'</b><svg aria-hidden="true" viewBox="'+[-pad,-pad,q.w+2*pad,q.h+2*pad].join(' ')+
     '" stroke-width="'+pad*.12+'"><rect width="'+q.w+'" height="'+q.h+'" fill="none" stroke="currentColor"/>'+
     item(h,q.x,q.y,q.cut/2,'#099991')+(q.vent?item(p,q.px,q.py,q.pd/2,'#df8427'):'')+
     '</svg><p><b>'+[q.w,q.h,q.d].map(num).join(' × ')+'</b>'+
     spec(T('Динамик','Driver'),h,q.x,q.y)+(q.vent?spec(T('Труба','Tube'),p,q.px,q.py):'')+'</p></div>'
 }
 function open(right){
   const q=p;
   try{
     const b=turn(q,right);
     compare(q,b);
     const bottom=right?'right':'left',top=right?'left':'right';
     modal(right?T('Положить направо','Lay on right side'):T('Положить налево','Lay on left side'),
       '<div class="rog3e" id="turnPreview25" translate="no"><b>'+T('Новый низ — ','New bottom — ')+face(bottom)+
       T(' · верх — ',' · top — ')+face(top)+'</b><p>'+
       (q.twin21?T('Центры на стенках от краёв корпуса, мм. Фасад и тыл X/Y, боковины Z/Y, крышка и дно X/Z. Номера и подключение сохраняются.',
         'Centres from box edges in mm. Front and rear X/Y, sides Z/Y, lid and base X/Z. Driver order and wiring stay fixed.'):
       T('Вид спереди. Бирюзовый — динамик, оранжевый — труба. На кромках отмечены центры. Ш × В × Г и координаты на стенке, мм.',
         'Front view. Teal driver, orange tube. Edge dots mark centres. W × H × D and wall coordinates in mm.'))+
       '</p><div class="rogPair">'+card(q,T('Сейчас','Current'))+card(b,T('После поворота','Rotated'))+'</div><p>'+
       T('Крышка и дно перекрывают боковины. Размеры заготовок пересчитаны по этой схеме. Слушатель остаётся на месте, АЧХ может измениться.',
         'Lid and base cap the sides. Blanks are resized for these joints. The listener stays fixed. Response may change.')+
       '</p><div class="rogPair"><button class="outline" id="turnCancel25">'+T('Отмена','Cancel')+
       '</button><button class="primary" id="turnApply25">'+T('Повернуть','Rotate')+'</button></div></div>');
     $('turnCancel25').onclick=()=>$('dialog').close();
     $('turnApply25').onclick=()=>{
       if(p!==q||!$('dialog').open)return;
       $('dialog').close();replace(b)
     }
   }catch(e){
     modal(T('Поворот недоступен','Rotation unavailable'),'<p id="turnIssue25" role="alert" translate="no"></p>');
     $('turnIssue25').textContent=e.message
   }
 }
 function bind(){
   if(p.fold||p.horn||p.bp22||p.activePR25||!$('pane10_size'))return;
   $('pane10_size').insertAdjacentHTML('beforeend','<details class="group" id="turnBox25" translate="no">'+
     '<summary><span lang="ru">Поворот корпуса на 90°</span><span lang="en">Rotate box 90°</span></summary>'+
     '<div class="rogPair"><button type="button" class="outline" id="turnLeft25" aria-haspopup="dialog">'+
     '<span lang="ru">Положить налево</span><span lang="en">Lay on left side</span></button>'+
     '<button type="button" class="outline" id="turnRight25" aria-haspopup="dialog">'+
     '<span lang="ru">Положить направо</span><span lang="en">Lay on right side</span></button></div></details>');
   $('turnLeft25').onclick=()=>open(false);
   $('turnRight25').onclick=()=>open(true)
 }
 return Object.freeze({turn,bind,supported})
})();
