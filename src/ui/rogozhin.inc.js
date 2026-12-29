// SPDX-License-Identifier: AGPL-3.0-only
// One opt-in layout. It never infers a preset from an old free or parallel plan.
const RogUI=(()=>{
 const en=()=>document.documentElement.lang==='en';
 const say=(ru,english)=>en()?english:ru;
 const num=(x,n=2)=>Number.isFinite(x)?en()?x.toFixed(n):fmt(x,n):'—';
 const mm=()=>say(' мм',' mm'),area=()=>say(' см²',' cm²'),lit=()=>say(' л',' L');
 const title=()=>say('Лабиринт Рогожина','Rogozhin labyrinth');
 const dim=(...values)=>values.map(x=>num(x)).join(' × ')+mm();
 function problem(e){
   const limit=e.limit;
   switch(e.code){
    case 'QW_ONLY':return say('Выберите ЧВ в прямоугольном корпусе.','Choose QW in a rectangular cabinet.');
    case 'FRONT_ONLY':return say('Нужна одна круглая головка на фасаде с наружным монтажом.','Use one circular driver mounted externally on the front baffle.');
    case 'BARE':return say('Уберите распорки, рёбра и облицовку. Их влияние на этот канал ещё не проверено.','Remove braces and lining. Their effect in this layout is unverified.');
    case 'DRIVER':return say('Проверьте Sd, объём, глубину и вырез. Вырез должен быть меньше фланца.','Check Sd, displacement, depth and cutout. The cutout must be smaller than the flange.');
    case 'HEIGHT':return say('Для фланца увеличьте высоту до ','Increase height to fit the flange. Minimum ')+num(limit)+mm()+'.';
    case 'POSITION':return Array.isArray(limit)&&limit[0]<=limit[1]?
      say('Центр на первом ходу должен быть в пределах ','The centre must be on the first run within ')+num(limit[0])+' … '+num(limit[1])+mm()+say(' от заглушки. Увеличьте длину или сдвиньте центр.',' from the closed end. Increase length or move the centre.'):
      say('Головка не помещается на первом ходу. Увеличьте длину и проверьте x.','The driver does not fit the first run. Increase length and check x.');
    case 'MITRE':return say('Не хватает места для двух скосов. Увеличьте сечение выше ','Insufficient space for both mitres. Increase the area above ')+num(limit)+area()+'.';
    case 'DEPTH':return say('Мало места за магнитом. Минимальное сечение при этой высоте ','Not enough space behind the magnet. Minimum area for this height ')+num(limit,3)+area()+'.';
    case 'LAYOUT':return say('Проверьте положение перегородки, скосов и левого устья.','Check the partition, mitres and left outlet.');
    case 'DISPLACEMENT':return say('Динамик вытесняет весь воздух первого участка.','The driver displaces all the air in the first section.');
    case 'SIZE':return say('Проверьте длину и сечение. Габариты до 3000 мм по каждой оси, стенка 3–90 мм.','Check length and section. Maximum 3000 mm per dimension, walls 3–90 mm.');
    case 'INPUT':return say('Заполните все поля. Длина и сечение должны быть положительными.','Complete all fields. Length and area must be positive.');
    default:return say('Проверьте проект и параметры головки. ','Check the project and driver parameters. ')+(e.code||'QW');
   }
 }
 function checked(q){
   const g=Rogozhin3e.geometry(q),why=WaveProject.exclusion(q,g);
   if(why){const e=RangeError(why);e.code=why;throw e}
   return g
 }
 function guard(q){
   try{checked(q);return q}catch(e){notify(problem(e));return null}
 }
 function fields(){
   return '<section class="group rog3e" translate="no" data-rog-size><h3 id="rogName"></h3><p id="rogBox"></p><button type="button" class="outline full" id="rogSize"></button></section>'+
    '<section class="group rog3e" translate="no"><h3 id="rogNameLine"></h3><p id="rogInfo"></p><button type="button" class="primary full" id="rogEdit"></button>'+
    '<p id="qwEngine3e"></p><div id="rogReference"></div><p id="rogNote"></p><button type="button" class="outline full" id="rogDetach"></button></section>'+
    group('Среда и потери',grid('loss speed'))
 }
 function box(q,g){
   return dim(q.w,q.h,q.d)+say(' снаружи. Стенка ',' outside. Wall ')+num(q.t)+mm()+
    say('. Центр от левого верхнего угла фасада ','. Centre from the upper left of the front baffle ')+dim(q.x,q.y)+
    say('. Зазор за магнитом ','. Magnet clearance ')+num(g.clear)+mm()+'.'
 }
 const chamber=(q,g)=>'L = '+num(g.length)+mm()+' · x = '+num(g.tap)+mm()+
    say(' от заглушки.',' from the closed end.')+' S = '+num(g.rog.area)+area()+' ('+num(g.rog.area/q.sd)+' Sd). '+
    say('Устье слева ','Left mouth ')+dim(g.rog.g,g.rog.H)+say('. Чистый объём ','. Net volume ')+num(g.net)+lit()+'.';
 function note(q,g){
   const s=g.segments[0].area;
   return say('Постоянное сечение по стенкам. ','Constant geometric bore. ')+(q.disp?
    say('Вытеснение головки ','Driver displacement ')+num(q.disp)+lit()+
      say(' учтено только на первом прямом участке. Его расчётное сечение ',' is spread over the first straight section only. Its effective area is ')+num(s)+area()+'. ':'')+
    say('Повороты по ломаной оси, без учёта местных потерь. Вклад стенок и скосов в вибрацию не рассчитан. Натурной проверки нет.',
    'Piecewise straight axis. Local bend losses and panel vibration including mitres are unmodelled. No physical validation.')
 }
 function reference(q,g){
   const modes=Rogozhin3e.reference(g,q.speed);
   if(!modes.length)return '';
   const cells=modes.map(m=>'<div><span>'+m.n+'F</span><strong>'+num(m.hz)+say(' Гц',' Hz')+'</strong><small>'+num(Math.abs(m.coupling)<0.0005?0:m.coupling,3)+'</small></div>').join('');
   return '<div translate="no" class="rogRef"><b>'+say('Ориентир для идеальной линии','Ideal guide reference')+'</b><div class="rogGrid">'+cells+
    '</div><p>'+say('Нижняя строка — коэффициент связи в точке x. Заглушка жёсткая, давление в устье нулевое, без потерь и вытеснения. При x = L/3 вторая мода не возбуждается. Суммарное давление может остаться ненулевым. Нелинейные искажения здесь не моделируются.',
    'Bottom row shows modal coupling at x. Rigid end, zero mouth pressure, no losses or displacement. At L/3 the second mode is not excited. Total SPL need not vanish. Distortion is not modelled.')+'</p></div>'
 }
 function sync(){
   if($('rogLaunch'))$('rogLaunch').textContent=title();
   if(!$('rogName')||!Rogozhin3e.has(p))return;
   $('rogName').textContent=$('rogNameLine').textContent=title();
   $('rogEdit').textContent=$('rogSize').textContent=say('Изменить размеры и точку ввода','Edit dimensions and driver position');
   $('rogDetach').textContent=say('Обычная ЧВ без скосов…','Standard QW without mitres…');
   if(geometry?.rog){
     $('rogBox').textContent=box(p,geometry);
     $('rogInfo').textContent=chamber(p,geometry);
     $('rogReference').innerHTML=reference(p,geometry);
     $('rogNote').textContent=note(p,geometry)
   }
 }
 function launch(){
   if(Rogozhin3e.has(p)){
     $('rogEdit').onclick=$('rogSize').onclick=open;
     $('rogDetach').onclick=()=>{
       modal(title(),'<p translate="no">'+say('Убрать оба скоса и перейти к обычной ЧВ с одной перегородкой? Изменятся ось и объём. Ctrl+Z вернёт пресет.',
        'Remove both mitres and switch to standard QW with a single divider? The axis and volume will change. Ctrl+Z restores the preset.')+
        '</p><button type="button" translate="no" id="rogLeave" class="full primary">'+say('Убрать скосы','Remove mitres')+'</button>');
       $('rogLeave').onclick=()=>{const q=validate({...p,flare:'flat'});$('dialog').close();replace(q)}
     }
   }else{
     $('pane10_line').insertAdjacentHTML('afterbegin','<div class="rog3e"><button type="button" class="full outline" id="rogLaunch" translate="no"></button></div>');
     $('rogLaunch').onclick=open
   }
   sync()
 }
 function open(){
   const existing=Rogozhin3e.has(p),source=p;
   let initial;
   try{
     if(existing){
       const g=checked(p);
       initial={L:g.length,S:g.rog.area,t:p.t,h:p.h,tap:g.tap}
     }else initial=Rogozhin3e.start(p)
   }catch(e){notify(problem(e));return}
   const field=(key,label,unit)=>'<label class="field">'+label+'<div class="entry"><input id="rog_'+key+'" type="number" step="any" required inputmode="decimal" value="'+Number(initial[key].toFixed(2))+'"><span>'+unit+'</span></div></label>';
   modal(title(),'<div class="rog3e rogForm" translate="no"><p>'+
     say('Два хода, одна перегородка и два скоса 45°. Устье слева. Длина L включает проход через боковую стенку.',
       'Two runs, one partition and two 45° mitres. Left outlet. Length L includes the side wall passage.')+'</p>'+
     '<div class="rogPair">'+field('L',say('Длина оси L','Axis length L'),mm())+
     field('S',say('Сечение S','Area S'),area())+field('h',say('Высота корпуса','Outer height'),mm())+
     field('t',say('Стенка','Wall thickness'),mm())+field('tap',say('От заглушки x','From closed end x'),mm())+
     '<label class="tick"><input id="rogThird" type="checkbox" '+(Math.abs(initial.tap-initial.L/3)<1e-9?'checked':'')+'> x = L/3</label></div>'+
     '<p>'+say('Ориентир для старта — Sd. Проверяем зазор за магнитом от 15 мм и требования головки. Ввод x снимает привязку к L/3.',
       'Start near Sd. Allow at least 15 mm behind the magnet and respect the driver clearance. Editing x unlinks L/3.')+'</p>'+
     '<p class="warn" role="alert" id="rogProblem" hidden></p><div aria-live="polite" id="rogReadout"></div>'+
     (existing?'':'<p>'+say('Применение заменит план ЧВ. Отмена по Ctrl+Z.','Applying replaces the current QW layout. Undo with Ctrl+Z.')+'</p>')+
     '<div class="rogActions"><button type="button" class="outline" id="rogCancel">'+say('Отмена','Cancel')+
     '</button><button type="button" class="primary" id="rogApply">'+say('Применить','Apply')+'</button></div></div>');
   const warn=$('rogProblem'),readout=$('rogReadout'),ok=$('rogApply'),third=$('rogThird'),input=$('rog_tap');
   const values={...initial};
   function preview(){
     try{
       if(third.checked){
         values.tap=values.L/3;
         input.value=Number.isFinite(values.tap)?String(Number(values.tap.toFixed(2))):''
       }
       if(!Object.values(values).every(Number.isFinite))throw Object.assign(new RangeError(),{code:'INPUT'});
       const q=Rogozhin3e.design(source,values);
       // Seat volume may change with t. Use the same cold v29 snapshot as JSON.
       const normalized=validate(q),g=checked(normalized);
       readout.innerHTML='<b>'+box(normalized,g)+'</b><p>'+chamber(normalized,g)+'</p>'+
         '<p>'+say('Два скоса. Заготовка каждого ','Two mitres. Each blank ')+dim(g.rog.span,g.rog.H)+
         say(', узкая сторона ',', short edge ')+num(g.rog.short)+mm()+'.</p>';
       warn.hidden=true;warn.textContent='';ok.disabled=false;
       return normalized
     }catch(e){
       ok.disabled=true;warn.textContent=problem(e);warn.hidden=false;readout.replaceChildren();
       return null
     }
   }
   for(const k of Object.keys(values))$('rog_'+k).oninput=e=>{
     if(k==='tap')third.checked=false;
     values[k]=e.target.valueAsNumber;preview()
   };
   third.onchange=preview;
   $('rogCancel').onclick=()=>$('dialog').close();
   ok.onclick=()=>{
     const q=preview();if(!q)return;
     try{
       if(source!==p)throw RangeError('stale');
       const g=projectLine(q),r=solveModel(working(q),g);
       if(r?.wave?.engine!=='waveguide.qw/1'||!r.rows.length||
          !r.rows.every(a=>[a.db,a.phase,a.z,a.exc,a.air].every(Number.isFinite)))
         throw RangeError('invalid solve')
     }catch(e){warn.hidden=false;warn.textContent=problem(e);return}
     $('dialog').close();
     view.selected=0;view.draw=false;view.resize=false;view.lid=false;view.path=true;view.exploded=false;
     sheet='model';boxTab10='line';
     replace(q);
     // Keep the orientation-independent fit. Overscaling to the horizontal
     // span alone clips a long cabinet as soon as the user orbits it.
     if(!existing)foldedScene.top();
     $('rogEdit')?.focus({preventScroll:true});
   };
   preview()
 }
 function report(q,g,r,key){
   if(key==='modes')return reference(q,g);
   if(key==='port'||key==='report'){
     const intro='<p translate="no"><b>'+title()+'</b> · '+chamber(q,g)+'</p>';
     const ledger='<p translate="no">'+say('Брутто ','Gross ')+num(g.gross,3)+lit()+
       say(' − панели ',' − panels ')+num(g.wood,3)+lit()+say(' − закрытые углы ',' − isolated corners ')+num(g.isolated,3)+lit()+
       say(' − головка ',' − driver ')+num(q.disp,3)+lit()+' = '+num(g.net,3)+lit()+'.</p>';
     const detail=key==='port'?table([say('Ход','Run'),'L'+mm(),'S'+area(),say('Эфф.','Eff.')+area()],
       g.segments.map((s,i)=>[s.name,num(s.len),num(g.segs[i].area),num(s.area)])):'';
     return intro+detail+ledger+'<p translate="no">'+note(q,g)+'</p><p translate="no">'+waveNote3e(r)+'</p>';
   }
   return ''
 }
 const cutName=a=>say('Скос 45° · '+num(a.short)+' мм по короткой стороне',
   '45° mitre · short edge '+num(a.short)+' mm');
 function cutNote(q){
   const a=Rogozhin3e.geometry(q).rog;
   return say('Оба скоса ставятся длинной стороной к воздуху. Запилы 45° с двух торцов. Длинная кромка ',
     'Fit both mitres with the long face toward the channel. Cut both ends at 45°. Long edge ')+num(a.span)+
     say(' мм, короткая ',' mm, short edge ')+num(a.short)+mm()+say('. От угла по стенке ','. Mark from the corner ')+num(a.leg)+mm()+'.'
 }
 const panelWarning=()=>notify(say('Для скосов 45° модель жёсткости ещё не проверена. Доступна АЧХ с жёсткими стенками.',
   'Mitre stiffness is unverified. The response assumes rigid walls.'));
 // Assembly view and stock detail consume the very same polygons as the 3D view.
 function page(q,g,{add,para,row,text,setY,section}){
   add(title());
   const {w,d,t,x,cut}=q,a=g.rog,ink='#213c51',wood='#a27749',steel='#425f70',teal='#057970',orange='#b95412';
   const k=Math.min(896/w,345/d),ox=(1040-k*w)/2,oz=173;
   const pt=(x,z)=>[ox+x*k,oz+z*k];
   const pair=v=>pt(v.x,v.z).join(',');
   const line=(X,Z,Y,W,s,c)=>'<line x1="'+pt(X,Z)[0]+'" y1="'+pt(X,Z)[1]+'" x2="'+pt(Y,W)[0]+'" y2="'+pt(Y,W)[1]+'" stroke-width="'+s*k+'" stroke="'+c+'"/>';
   const r=pt(x,g.tap29.z);
   row(text(44,113,say('Вид сверху · фасад наверху · размеры в мм','Top view · front baffle at top · dimensions in mm'),18,ink,600));
   row('<g data-rog-plan="1">'+line(0,t/2,x-cut/2,t/2,t,steel)+line(x+cut/2,t/2,w,t/2,t,steel)+
     line(0,d-t/2,w,d-t/2,t,steel)+line(t/2,t,t/2,d-t-a.g,t,steel)+line(w-t/2,t,w-t/2,d-t,t,steel)+
     line(t,d/2,a.tip,d/2,t,wood)+line(x,0,x,g.tap29.z,2/k,teal)+
     '<polyline data-rog-axis="1" points="'+g.path.map(pair).join(' ')+'" fill="none" stroke="'+orange+'" stroke-width="2.7" stroke-dasharray="9 4"/>'+
     a.mitres.map((m,i)=>'<polygon data-rog-cut="'+i+'" points="'+m.map(pair).join(' ')+'" fill="'+wood+'" stroke="'+ink+'"/>').join('')+
     '<circle cx="'+r[0]+'" cy="'+r[1]+'" r="6" fill="'+teal+'" stroke="#fff"/>'+
     '<circle cx="'+pt(t,0)[0]+'" cy="'+r[1]+'" r="4" fill="'+orange+'"/>'+
     text(r[0],oz-12,'x = '+num(g.tap),17,teal,700,'middle')+
     text(ox-5,pt(0,g.mouth.z)[1]+6,'←',23,orange,700,'end')+'</g>');
   setY(oz+k*d+22);
   para(box(q,g));para(chamber(q,g));
   para(say('Перегородка от внутренней грани левой стенки ','Divider from the inner left wall ')+dim(a.divider,a.H)+
     say('. Ось перегородки от фасада ','. Divider centre from baffle ')+num(d/2)+mm()+
     say('. Устье от фасада по Z ','. Outlet Z from baffle ')+num(d-t-a.g)+' … '+num(d-t)+mm()+'.');
   section(say('Узел поворота · 2 зеркальных скоса','Bend detail · two mirrored mitres'));
   para(cutNote(q));
   // Rotate the upper mitre into its stock frame. The inner hypotenuse
   // is the long face. The sloping ends each remove exactly one thickness.
   const scale=755/a.span,dy=scale*t,top=925,xx=(1040-755)/2;
   row('<g data-rog-bevel="45" transform="translate('+xx+' '+top+')">'+
     '<polygon points="0,0 755,0 '+(755-dy)+','+dy+' '+dy+','+dy+'" fill="#f6e0c4" stroke="'+ink+'" stroke-width="2"/>'+
     text(377.5,-13,say('К каналу · ','To air · ')+num(a.span)+mm(),18,ink,700,'middle')+
     text(377.5,dy+28,num(a.short)+mm(),18,ink,700,'middle')+
     text(-11,dy/2+5,'45°',18,teal,700,'end')+text(766,dy/2+5,'45°',18,teal,700)+'</g>');
   setY(top+dy+42);
   para(say('Размер заготовки ','Blank size ')+dim(a.span,a.H)+say('. От торца перегородки до скоса по нормали ',
      '. Perpendicular from divider corner to long face ')+num(a.g)+mm()+'.');
   para(say('Загерметизируйте стыки. Обе полости за скосами исключены из канала.','Seal all joints. Both pockets behind the mitres are excluded from the guide.'));
 }
 return {page,panelWarning,cutName,cutNote,fields,launch,sync,problem,checked,guard,report,title};
})();
