// SPDX-License-Identifier: AGPL-3.0-only
// Explicit wall changes only. No automatic reorientation of the enclosure,
// no editing the live plan while the user tries dimensions in the dialog.
const FrontUIR3=(()=>{
 'use strict';
 const F=QwFrontR3;
 const T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const num=v=>T(fmt(v,2),v.toFixed(2));
 function problem(e){
   const issues={
    FRONT_QW_ONLY:['Для выхода на фасаде нужен прямоугольный ЧВ с прямым профилем в свободном плане.','Use a rectangular QW with a straight profile in the free layout.'],
    FRONT_DRIVER:['Нужна одна круглая головка с наружным монтажом спереди, слева или справа.','Use one round surface-mounted driver on the front, left or right.'],
    FRONT_BARE:['Фасадный возврат пока доступен без рёбер, вычета распорок и наполнителя.','Front returns require an unlined, unbraced enclosure without brace displacement.'],
    FRONT_DIMENSIONS:['Проверьте диаметр, вырез, глубину, зазор и вытеснение головки.','Check the driver diameter, cutout, depth, clearance and displacement.'],
    FRONT_SIZE:['Проверьте габариты корпуса и толщину стенок.','Check cabinet dimensions and wall thickness.'],
    FRONT_INPUT:['Укажите ширину устья и зазор на развороте от 20 мм.','Enter an outlet width and a turn gap of at least 20 mm each.'],
    FRONT_SPACE:['Не хватает места для двух ходов. Уменьшите ширину устья или зазор.','The two runs do not fit. Reduce the outlet width or turn gap.'],
    FRONT_INNER:['Внутренние ходы не помещаются или образуют сквозной проход. Уменьшите зазор или увеличьте глубину.','The inner folds do not fit or leave a shortcut. Reduce the gap or increase depth.'],
    FRONT_LAYOUT:['Положение выхода не соответствует перегородкам. Доступны только возврат к краю и возврат в центр.','The opening and dividers disagree. Only edge and centre returns are supported.'],
    FRONT_EDGE:['Головка выходит за рабочую часть стенки. Сместите центр от края.','The driver extends past the usable panel. Move it away from the edge.'],
    FRONT_OVERLAP:['Фланец перекрывает устье. Измените сторону, ширину или положение динамика.','The rim covers the outlet. Change the side, width or driver position.'],
    FRONT_DEPTH:['Недостаточно места за магнитом или его вентиляцией.','Not enough clearance behind the motor or vent.'],
    FRONT_BASKET:['Перегородка пересекает корзину или магнит. Измените центр, зазор или ширину устья.','A divider intersects the basket or magnet. Change the centre, gap or outlet width.'],
    FRONT_DISPLACEMENT:['Вытеснение превышает объём участка под динамиком.','Driver displacement exceeds the fed section volume.'],
    FRONT_VOLUME:['Объём канала не сходится с размерами деталей.','Channel volume disagrees with the stock dimensions.'],
    FRONT_STALE:['Пересчитайте путь для текущих размеров.','Recalculate the path for these dimensions.']
   };
   const pair=issues[e.code||/^QW \/ (FRONT_[A-Z_]+)$/.exec(e.message)?.[1]];
   return pair?T(...pair):e.message
 }
 function issue(q){
   try{F.geometry(q);return ''}catch(e){return problem(e)}
 }
 function guard(q){
   const why=issue(q);
   if(why){notify(why);return false}
   return true
 }
 function resize(source,q,quiet=false){
   try{
     const opt=F.read(source).opt;
     // Keep the actual opening width and turn clearance in millimetres.
     const trial=F.design(q,opt);
     F.geometry(trial);
     return trial
   }catch(e){if(!quiet)notify(problem(e));return null}
 }
 function reflectHead(q){
     if(DW29.side(q))q.driverWall29=DW29.key(q)==='left'?'right':'left';
     else q.x=mirrorQwX28(q.w,q.x)
 }
 function reflect(source,withHead){
   const opt=F.read(source).opt;
   const q=F.design(source,{...opt,flip:!opt.flip});
   if(withHead)reflectHead(q);
   return q
 }
 function sideReturn(source,side,width,gap){
   const {w,d,t}=source,D=d-2*t,W=w-2*t;
   if(![gap,width].every(Number.isFinite)||Math.min(gap,width,D-width-t,W-gap)<20)
     throw Error(T('Оставьте по 20 мм для каждого хода и разворота.','Allow at least 20 mm for each run and turn.'));
   const z=d-t-width-t/2;
   const q={...source,exitSide:side,exitZ:d-t-width/2,exitW:width,walls:[],
     boards:[{x1:side==='left'?t:t+gap,x2:side==='left'?w-t-gap:w-t,z1:z,z2:z}]};
   delete q.exitX;
   return q
 }
 function mini(q,g){
   const {w,d,t}=q;
   const line=(x,z,X,Z,color,size)=>'<line x1="'+x+'" y1="'+z+'" x2="'+X+'" y2="'+Z+'" stroke="'+color+'" stroke-width="'+size+'"/>';
   // Analytic straight and L-shaped paths have a tap distance only.
   let foot=g.tap29,arc=0;
   for(let i=0;!foot&&i<g.segments.length;i++){
     const len=g.segments[i].len,u=(g.tap-arc)/len,a=g.path[i],b=g.path[i+1];
     if(u>=0&&u<=1)foot={x:a.x+u*(b.x-a.x),z:a.z+u*(b.z-a.z)};
     arc+=len
   }
   const mouth=g.mouth,front=F.has(q),h=q.exitW/2,ink='currentColor',s=Math.min(w,d)/85;
   const face=DW29.key(q),u=face==='front'?q.x:face==='right'?w:0,v=face==='front'?0:q.x;
   const r=face==='front'?q.diam/2:0,b=face==='front'?0:q.diam/2;
   return '<svg aria-hidden="true" viewBox="'+[-t,-t,w+2*t,d+2*t].join(' ')+'">'+
    '<rect x="'+t/2+'" y="'+t/2+'" width="'+(w-t)+'" height="'+(d-t)+'" fill="none" stroke="'+ink+'" stroke-width="'+t+'"/>'+
    q.boards.map(a=>line(a.x1,a.z1,a.x2,a.z2,ink,t)).join('')+
    line(mouth.x-(front?h:0),mouth.z-(front?0:h),mouth.x+(front?h:0),mouth.z+(front?0:h),'#f18b35',2*t)+
    line(u-r,v-b,u+r,v+b,'#1ba897',2*t)+
    '<polyline fill="none" stroke="#2c99ce" stroke-width="'+s+'" points="'+g.path.map(a=>a.x+','+a.z).join(' ')+'"/>'+
    '<circle fill="#1ba897" cx="'+foot.x+'" cy="'+foot.z+'" r="'+s*2+'"/></svg>'
 }
 function open(side){
   const source=p,front=side==='front',existing=F.has(source);
   const initial=existing?F.read(source).opt:{
     nested:false,flip:!DW29.side(source)&&source.x>source.w/2,width:source.exitW,gap:source.exitW
   };
   const opt={...initial};
   const field=(id,label,n)=>'<label class="field">'+label+'<div class="entry"><input type="number" inputmode="decimal" id="'+id+'" required step="any" min="20" value="'+Number(n.toFixed(2))+'"><span>'+T('мм','mm')+'</span></div></label>';
   const name=front?T('Устье на фасаде','Front outlet'):side==='left'?T('Устье слева','Left outlet'):T('Устье справа','Right outlet');
   const pick=(id,ru,en)=>'<option value="'+id+'">'+T(ru,en)+'</option>';
   modal(name,'<div id="qwFormR3" class="rog3e rogForm" translate="no">'+
    '<p>'+T('Габариты и центр динамика сохранятся. Новая раскладка заменит перегородки. Отмена по Ctrl+Z.',
    'Cabinet dimensions and driver position stay fixed. Applying replaces the dividers. Undo with Ctrl+Z.')+'</p>'+
    (front?'<label class="field">'+T('План сверху · фасад сверху','Top view · front at the top')+'<select id="qwPlanR3" class="full">'+
     pick('right','Два хода · выход справа','Two runs · outlet on the right')+
     pick('left','Два хода · выход слева','Two runs · outlet on the left')+
     pick('centre','Четыре хода · выход по центру, начало справа','Four runs · centre outlet, starts on right')+
     pick('reflected','Четыре хода · выход по центру, начало слева','Four runs · centre outlet, starts on left')+
    '</select></label>':'')+
    '<div class="rogPair">'+field('qwWidthR3',T('Ширина устья','Outlet width'),opt.width)+
    field('qwGapR3',T('Зазор на развороте','Turn gap'),opt.gap)+'</div>'+
    '<div id="qwPreviewR3" aria-live="polite"></div><p class="warn" role="alert" id="qwWarnR3" hidden></p>'+
    '<p>'+T('Зелёным показаны динамик и ввод, оранжевым — устье. Длина включает стенку. Четверть волны служит ориентиром. Модель 1D не учитывает местные потери на поворотах.',
     'Green marks the driver and feed. Orange marks the outlet. The axis includes the wall. Quarter wave is a reference. The 1D model omits local bend losses.')+'</p>'+
    '<div class="rogActions"><button type="button" id="qwCancelR3" class="outline">'+T('Отмена','Cancel')+
    '</button><button type="button" id="qwApplyR3" class="primary">'+T('Применить','Apply')+'</button></div></div>');
   const undo=$('qwCancelR3'),ok=$('qwApplyR3'),select=$('qwPlanR3'),warn=$('qwWarnR3'),preview=$('qwPreviewR3');
   let candidate=null;
   function update(){
     try{
       if(select){
         opt.nested=['centre','reflected'].includes(select.value);
         opt.flip=['left','reflected'].includes(select.value)
       }
       const q=front?F.design(source,opt):sideReturn(source,side,opt.width,opt.gap);
       const why=DW29.problem(q);if(why)throw Error(why);
       const g=projectLine(q);
       if(g.error)throw Error(g.error);
       const check=WaveProject.exclusion(working(q),g);
       if(check||!g.tap29)throw Error(T('Проверьте применимость модели ЧВ.','Check the QW model limits.')+' '+(check||''));
       const mm=T(' мм',' mm');
       preview.innerHTML=mini(q,g)+'<p><b>'+T('Ось ','Axis ')+num(g.length)+mm+' · '+num(q.speed*250/g.length)+T(' Гц',' Hz')+
        '</b><br>'+T('Ввод ','Feed ')+num(g.tap)+mm+'<br>'+T('Нетто ','Net ')+num(g.net)+T(' л',' L')+
        '<br>'+T('Устье ','Outlet ')+(front?'X ':'Z ')+num(front?g.mouth.x:g.mouth.z)+mm+
        '<br>'+num(g.openWidth)+' × '+num(q.h-2*q.t)+mm+'</p>';
       candidate=q;warn.hidden=true;ok.disabled=false
     }catch(e){
       candidate=null;ok.disabled=true;preview.replaceChildren();warn.textContent=problem(e);warn.hidden=false
     }
   }
   if(select){select.value=opt.nested?opt.flip?'reflected':'centre':opt.flip?'left':'right';select.onchange=update}
   for(const [key,id] of [['width','qwWidthR3'],['gap','qwGapR3']])
     $(id).oninput=e=>{opt[key]=e.target.valueAsNumber;update()};
   undo.onclick=()=>$('dialog').close();
   ok.onclick=()=>{
     if(!candidate||source!==p)return;
     try{
       const q=validate(candidate),g=projectLine(q);
       if(g.error)throw Error(g.error);
       const r=solveModel(working(q),g);
       if(r.wave?.engine!=='waveguide.qw/1'||!r.rows.every(a=>[a.phase,a.db,a.z,a.air,a.exc].every(Number.isFinite)))
         throw Error(T('Не удалось проверить линию.','Could not verify the line.'));
       $('dialog').close();view.selected=0;view.draw=false;boxTab10='line';replace(q)
     }catch(e){warn.textContent=problem(e);warn.hidden=false;ok.disabled=true}
   };
   update()
 }
 function sync(){
   if(!$('qwMirrorR3'))return;
   const active=F.has(p);
   $('qwMirrorR3').hidden=!active;
   if($('frontNoteR3')){
     $('frontNoteR3').hidden=!active;
     if(active)$('frontNoteR3').textContent=T('Фасад · X слева. Меняйте ширину устья и зазор кнопкой «Фасад». Центр головки можно тянуть в 3D.',
       'Front · X from left. Choose Front to edit the opening and turn gap. Drag the driver in 3D.')
   }
   if(active&&$('mouthRead31'))$('mouthRead31').textContent=T('Устье на фасаде · X ','Front outlet · X ')+num(p.exitX)+T(' мм',' mm')+
     ' · '+num(p.exitW)+' × '+num(p.h-2*p.t)+T(' мм',' mm')
 }
 function cutNote(q){
   const m=F.aperture(q),mm=T(' мм',' mm');
   return '<p translate="no">'+T('Фасад · сквозной вырез устья. ','Front baffle · through-cut for the outlet. ')+
     'X '+num(m.lo)+' … '+num(m.hi)+mm+' · Y '+num(q.t)+' … '+num(q.h-q.t)+mm+
     T('. Отсчёт от верхнего левого угла целой детали.','. Measure from the top left of the full blank.')+'</p>'
 }
 function report(q,g,r,page,errors){
   const mm=T(' мм',' mm'),hz=T(' Гц',' Hz'),L=T(' л',' L');
   const led='<p translate="no">'+waveNote3e(r)+'</p>'+cutNote(q);
   if(page==='port')return led+table([T('Ход','Run'),'L, mm','S, cm²',T('В модели, см²','Effective, cm²')],g.segs.map((v,i)=>[
     i===g.segs.length-1?T('Устье','Outlet'):String(i+1),num(v.len),num(v.area),num(g.segments[i].area)]))+
     '<p translate="no">'+T('Вытеснение учтено в сечении участка с вводом. Проход через фасад входит в длину, но исключён из чистого объёма.',
      'Driver displacement reduces the effective area of the fed run. The wall passage counts towards length and is excluded from net volume.')+'</p>';
   return led+(errors||'')+'<div translate="no"><p>'+T('Ось ','Axis ')+num(g.length)+mm+' · c/(4L) '+num(r.quarter)+hz+
     T(' · первый пик нагрузки ',' · first load peak ')+num(r.lineHz)+hz+'</p><p>'+T('Полость ','Gross ')+num(g.gross)+L+
     T(' − перегородки ',' − dividers ')+num(g.wood)+L+T(' − головка ',' − driver ')+num(q.disp)+L+
     T(' · нетто ',' · net ')+num(g.net)+L+'</p><p>'+T('Зазор за магнитом ','Motor clearance ')+num(g.clear)+mm+
     T('. Модель плоской волны. Местные потери на поворотах и экранирование корпусом не учтены.',
       '. Plane wave estimate. Local bend losses and cabinet shadowing are omitted.')+'</p></div>'
 }
 return Object.freeze({open,problem,issue,guard,resize,reflect,reflectHead,mini,sync,cutNote,report})
})();

// D28-01. The local horizontal coordinate of a side-mounted driver is Z.
// A free plan stores physical endpoints. Templates have no handedness bit.
const QwMirror23=(()=>{
 'use strict';
 const T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const fail=(ru,en)=>{throw Error(T(ru,en))};
 function reflected(q,vertical=false,ductOnly=false){
   if(q.fold!=='qw'||q.horn||q.vent||q.bp22||q.activePR25||q.shape29||q.ortho27||q.solid18)
     fail('Нужен прямоугольный ЧВ.','A rectangular QW is required.');
   if(!q.free||q.flare==='rogozhin-v1')
     fail(vertical?'Поддерживается только свободный план ЧВ.':'У шаблона нет зеркальной ориентации. Выберите свободный план и проверьте его отдельно.',
       vertical?'Only free QW layouts are supported.':'Templates have no mirror orientation. Choose a free layout and check it separately.');
   if(!DW29.eligible(q)||q.duo29||q.contour29||q.foam20||q.brace||q.mount!=='front')
     fail('Нужна одна круглая головка с наружным монтажом, без распорок и облицовки.',
       'Use a single round surface-mounted driver without braces or lining.');
   const front=q.exitSide==='front';
   if(!Array.isArray(q.boards)||!front&&(!['left','right'].includes(q.exitSide)||!qwLayout26(q)))
     fail('Поддерживаются прямой ход, Г-канал, змейка и проверенный фасадный возврат.',
       'Use a straight, L-shaped, serial or supported front-return path.');
   // Preserve endpoint order, inactive variants and the listener. Never
   // call normFree here: resizing or moving an opening is not a reflection.
   // D28-02. The entire duct is extruded from t to H-t. Its mid-plane,
   // XZ path and full-height mouth are invariant. The circular cut and
   // the acoustic source both derive from the same wall-local centre.
   if(vertical){
     if(![q.y,q.h,q.diam,q.cut,q.t].every(Number.isFinite)||q.cut<=0||q.diam<q.cut||
        Math.min(q.y,q.h-q.y)<q.t+q.diam/2-1e-9)
       fail('Проверьте вырез и отступы фланца от крышки и дна.',
         'Check the cutout and rim clearances at the lid and base.');
     return {...q,y:mirrorQwX28(q.h,q.y)}
   }
   const next=reflectQwDuct28(q);
   if(front){
     next.exitSide='front';
     next.exitX=mirrorQwX28(q.w,q.exitX)
   }
   if(!ductOnly)FrontUIR3.reflectHead(next);
   return next
 }
 function verify(q,g,h,vertical=false,fixed=null){
   const close=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<1e-6;
   const point=(a,b)=>(vertical?close(a.x,b.x):close(a.x+b.x,q.w))&&close(a.z,b.z);
   // D28-04. Only the physical path mirrors. With a fixed piston the
   // feed can switch runs. WaveCore debits displacement on the NEW run,
   // so comparing the adjusted segment areas or requiring equal taps
   // would reject valid geometry. Check the free section separately.
   if(fixed){
     if(vertical||DW29.key(q)!==DW29.key(fixed)||!['x','y','w','h','d','t','exitW'].every(k=>q[k]===fixed[k])||
        !close(QwSection22.read(q,g).min?.area,QwSection22.read(fixed,h).min?.area)||
        ![g,h].every(v=>v.tap>=0&&v.tap<v.length&&v.segments.every(s=>Number.isFinite(s.area)&&s.area>0)))
       fail('Не подтверждены неподвижная головка, ввод или проход.','Fixed driver, tap or clear section not verified.')
   }
   if(!point(g.mouth,h.mouth)||!close(g.openWidth,h.openWidth)||!close(h.openWidth,q.exitW)||
      !['net','gross','length'].every(k=>close(g[k],h[k]))||(!fixed&&!close(g.tap,h.tap))||
      g.path.length!==h.path.length||!g.path.every((a,i)=>point(a,h.path[i]))||
      g.segments.length!==h.segments.length||!g.segments.every((a,i)=>
        close(a.len,h.segments[i].len)&&(fixed||close(a.area,h.segments[i].area))))
     fail('После отражения изменился путь, проход или точка подключения. Проект сохранён без изменений.',
       'The path, opening or driver tap would change. The project is unchanged.')
 }
 function checked(q){
   const why=DW29.problem(q);
   if(why)throw Error(T(why,'Check the driver fit, rim, divider and motor clearances.'));
   const g=projectLine(q);
   if(g.error||!g.segments.length||WaveProject.exclusion(q,g))
     fail('Проверьте проход и точку подключения. Трасса не подтверждена.',
       'Check the passage and driver tap. This path is not verified.');
   return g
 }
 function elevation(q){
   const side=DW29.side(q),w=side?q.d:q.w,h=q.h,t=q.t;
   const mouth=DW29.key(q)===q.exitSide,exit=side?q.exitZ:q.exitX;
   return '<svg viewBox="-8 -8 '+(w+16)+' '+(h+16)+'" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3">'+
     '<rect width="'+w+'" height="'+h+'"/>'+
     '<path opacity=".5" d="M0 '+t+'H'+w+' M0 '+(h-t)+'H'+w+' M0 '+h/2+'H'+w+'" stroke-dasharray="9 5"/>'+
     (mouth?'<rect x="'+(exit-q.exitW/2)+'" y="'+t+'" width="'+q.exitW+'" height="'+(h-2*t)+'" fill="#ef9d35" opacity=".65"/>':'')+
     '<g transform="translate('+q.x+' '+q.y+')"><circle r="'+q.diam/2+'" stroke-dasharray="7 4"/>'+
     '<circle r="'+q.cut/2+'" fill="#0caaa0" fill-opacity=".5"/><path d="M-12 0H12 M0 -12V12"/></g></svg>'
 }
 function solve(q,g){
   const r=solveModel(working(q),g);
   if(r?.wave?.engine!=='waveguide.qw/1'||!r.rows?.length||
      !r.rows.every(v=>[v.db,v.phase,v.z,v.air,v.exc].every(Number.isFinite)))
     fail('Не удалось проверить расчёт ЧВ.','The QW result could not be verified.');
   return r
 }
 function pathInfo(q,g){
   const r=solve(q,g),v=QwPanel21.values(q,g,r),s=QwSection22.read(q,g);
   const format=x=>T(fmt(x,2),x.toFixed(2));
   const freq=x=>x?format(x)+T(' Гц',' Hz'):'—';
   const mm=T(' мм',' mm');
   return '<br>'+T('Ввод ','Tap ')+format(g.tap)+mm+
     '<br>'+T('Путь ','Path ')+format(v.length)+mm+
     '<br>Smin '+format(s.min.area)+T(' см²',' cm²')+
     '<br>Vb '+format(g.net)+T(' л',' L')+
     '<br>¼ ≈ '+freq(v.quarter)+'<br>'+T('Пик Z ','Z peak ')+freq(v.peak)
 }
 function open(vertical=false,ductOnly=false){
   const source=p;
   try{
     const next=reflected(source,vertical,ductOnly),a=checked(source),b=checked(next);
     verify(source,a,b,vertical,ductOnly?next:null);
     if(!ductOnly)solve(next,b);
     const mm=T(' мм',' mm'),num=x=>T(fmt(x,2),x.toFixed(2))+mm;
     const face=k=>k==='front'?T('фасад','front'):k==='left'?T('слева','left'):T('справа','right');
     const card=(title,q,g)=>{
       if(vertical)return '<div><b>'+title+'</b>'+elevation(q)+'<p>'+face(DW29.key(q))+' · Y '+num(q.y)+
         '<br>'+T('Сверху / снизу ','Top / bottom ')+num(q.y-q.diam/2)+' / '+num(q.h-q.y-q.diam/2)+'</p></div>';
       const head=face(DW29.key(q))+(DW29.side(q)?' · Z ':' · X ')+num(q.x);
       const end=face(q.exitSide)+(q.exitSide==='front'?' · X '+num(q.exitX):' · Z '+num(q.exitZ));
       return '<div><b>'+title+'</b>'+FrontUIR3.mini(q,g)+'<p>'+T('Динамик','Driver')+' · '+head+
         '<br>'+T('Устье','Mouth')+' · '+end+(ductOnly?pathInfo(q,g):'')+'</p></div>'
     };
     const same=vertical&&source.y===next.y;
     const caption=ductOnly?T('Только тракт · лево ↔ право','Path only · left ↔ right'):vertical?T('Отразить сверху вниз','Mirror top to bottom'):T('Отразить слева направо','Mirror left to right');
     const explanation=vertical?T('Стенка динамика. Y от верха корпуса. Зазоры от пунктирного края фланца до наружного верха и низа.',
       'Driver wall. Y from the cabinet top. Gaps from the dashed rim to the outer top and bottom.')+
       (DW29.side(source)?T(' Z от фасада вправо.',' Z increases rightward from the front.'):''):T('Вид сверху, фасад вверху. Бирюзовый — динамик, оранжевый — устье.',
         'Top view, front at the top. Teal marks the driver, orange the mouth.');
     modal(caption,'<div id="mirrorPreview23" class="rog3e" translate="no">'+
       '<p>'+explanation+'</p>'+
       '<div class="rogPair">'+card(T('Сейчас','Current'),source,a)+card(T('После отражения','Mirrored'),next,b)+'</div>'+
       '<p>'+(ductOnly?T('Короб, динамик и слушатель остаются на месте. Ввод отсчитывается от закрытого конца. ¼ — ориентир, пик Z — первый пик акустической нагрузки. Отклик может измениться.',
         'Box, driver and listener stay fixed. Tap is measured from the closed end. ¼ is a reference, Z peak is the first acoustic load peak. Response may change.'):vertical?T('Динамик и вырез отражаются по высоте. Перегородки и устье занимают всю внутреннюю высоту, план XZ сохраняется. Слушатель остаётся на месте.',
         'Driver and cutout mirror vertically. Dividers and mouth span the full inside height, so the XZ plan stays unchanged. The listener stays fixed.'):
         T('Весь ЧВ, включая перегородки и вырезы. Длина по оси ','Entire QW including dividers and openings. Path ')+num(a.length)+
       T('. Слушатель остаётся на месте. Вне оси АЧХ может измениться.','. The listener stays fixed. Off-axis response may change.'))+'</p>'+
       (same?'<p>'+T('Динамик посередине высоты. Изменений нет.','Driver at mid-height. No change.')+'</p>':'')+
       '<div class="rogPair"><button id="mirrorCancel23" class="outline">'+T('Отмена','Cancel')+'</button>'+
       '<button id="mirrorApply23" class="primary"'+(same?' disabled':'')+'>'+T('Отразить','Mirror')+'</button></div></div>');
     $('mirrorCancel23').onclick=()=>$('dialog').close();
     $('mirrorApply23').onclick=()=>{
       if(same||p!==source||!$('dialog').open)return;
       $('dialog').close();boxTab10='line';replace(next)
     }
   }catch(e){
     modal(T('Отражение недоступно','Mirror unavailable'),'<p id="mirrorIssue23" role="alert" translate="no"></p>');
     $('mirrorIssue23').textContent=FrontUIR3.problem(e)
   }
 }
 function bind(){
   $('pane10_line').insertAdjacentHTML('afterbegin','<details class="group" id="transforms23" translate="no">'+
     '<summary><span lang="ru">Трансформации ЧВ</span><span lang="en">QW transforms</span></summary>'+
     '<button id="mirror23" type="button" aria-haspopup="dialog" class="full outline"><span lang="ru">Отразить слева направо</span>'+
     '<span lang="en">Mirror left to right</span></button>'+
     '<button id="ductOnly26" type="button" aria-haspopup="dialog" class="full outline"><span lang="ru">Только тракт · лево ↔ право</span>'+
     '<span lang="en">Path only · left ↔ right</span></button>'+
     '<button id="mirror24" type="button" aria-haspopup="dialog" class="full outline"><span lang="ru">Отразить сверху вниз</span>'+
     '<span lang="en">Mirror top to bottom</span></button></details>');
   $('mirror23').onclick=()=>open();
   $('ductOnly26').onclick=()=>open(false,true);
   $('mirror24').onclick=()=>open(true)
 }
 return Object.freeze({reflected,verify,bind})
})();
