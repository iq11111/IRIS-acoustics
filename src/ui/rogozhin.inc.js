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
    '<button id="rogCompare48" type="button" class="outline full"></button><button id="rogBend50" type="button" class="outline full"></button><p id="qwEngine3e"></p><div id="rogReference"></div><p id="rogNote"></p><button type="button" class="outline full" id="rogDetach"></button></section>'+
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
   $('rogBend50').textContent=tr('bend');
   $('rogCompare48').textContent=tr('open');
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
     $('rogBend50').onclick=study50;
     $('rogCompare48').onclick=compareTaps;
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
 // D28-64/65. The project remains the sole owner of the applied tap.
 const tr=k=>irisLanguage.term('rog.'+k);
 // D28-66. Independent section study, dimensions in mm, L and cm².
 // Only called on a checked rogozhin-v1. R=0 selects the *original* mitres.
 function turn50(q,r,grid){
   const g=checked(q),{H,g:b,divider:a,area}=g.rog,{t,w,d,h,disp}=q;
   const input=WaveProject.fromEffective(q,g,grid.slice());
   const check=(ok,key)=>{if(!ok)throw Object.assign(RangeError(key),{bend:key})};
   check(Number.isFinite(r)&&r>=0&&2*r<=t,'radius');
   const before={L:g.length,net:g.net,wood:g.wood,isolated:g.isolated,first:g.segments[0].area};
   if(!r)return {r,b,H,area,...before,input};
   const straight=a-r,X=t+straight,bridge=t-2*r,ri=r,ro=r+b,rm=r+b/2;
   // Stay clear of the full projected rim and motor before either fillet.
   check(straight>=g.tap+q.diam/2,'rim');
   const z=t+b+r,arc=Math.PI*rm;
   const L=2*straight+t+bridge+arc;
   const sector=Math.PI*(ro**2-ri**2)*H/2e6;
   // Two solid outside corner fillers and two quarter-rounds removed
   // from the original rectangular divider tip. No captive air.
   const C=2-Math.PI/2,divider=(a*t-C*r*r)*H/1e6,fill=C*ro**2*H/1e6;
   const wood=divider+fill,net=g.gross-wood-disp;
   const first=area-disp*1e4/straight;
   check(first>0&&net>0&&Math.abs(net+disp-sector-(2*straight+bridge)*area/1e4)<1e-8,'ledger');
   // The solver uses endpoint distances, not curved CAD coordinates.
   // Encode each uniform quarter as equal-length-equivalent tangents plus
   // a diagonal: 2u+sqrt(2)(rm-u)=pi*rm/2. Internal knots are 1D only.
   // Keep real tangent endpoints, feed, mouth and final normal fixed.
   const u=rm*(Math.PI/2-Math.SQRT2)/(2-Math.SQRT2);
   const x=X+rm,z0=t+b/2;
   const nodes=[[X,z0],[X+u,z0],[x,z-u],[x,d-z+u],[X+u,d-z0],[X,d-z0],[0,d-z0]];
   const path=input.geometry;
   path.segments=nodes.map(([x,z],i)=>({end_m:[x/1000,h/2000,z/1000],
     section:{kind:'rect',width_m:i===0?first/(10*H):b/1000,height_m:H/1000}}));
   Object.assign(path.cabinet,{kind:'traced',partitions_m3:wood/1000,isolated_m3:0});
   return {r,b,H,area,L,net,wood,isolated:0,first,straight,bridge,ri,ro,rm,arc,sector,divider,fill,
     centres:[[X,z],[X,d-z]],input}
 }
 function study50(){
   const q=working(structuredClone(p)),g=checked(q),{w,h,d,t,x,cut}=q;
   const ceiling=500*q.speed/Math.max(g.rog.g,g.rog.H),F=250*q.speed/g.length;
   const top=Math.min(.98*ceiling,6*F);
   if(top<=F/2){notify(tr('error'));return}
   const grid=Array.from({length:101},(_,i)=>F/2+(top-F/2)*i/100);
   const modal=document.createElement('dialog');
   modal.id='bend50';modal.setAttribute('translate','no');modal.setAttribute('aria-labelledby','heading50');
   modal.innerHTML=`<style>
   #bend50{width:min(825px,95vw);max-height:94dvh;overflow:auto;box-sizing:border-box;border:0;border-radius:14px;padding:16px;background:#f5f8fb;color:#183649;font:14px/1.45 system-ui}
   #bend50::backdrop{background:#162536aa}
   #bend50 button,#bend50 input{width:auto;background:white;color:#174057;border:1px solid #a6bac4;font:600 14px system-ui;min-height:34px;border-radius:8px;padding:5px 9px;margin:3px}
   #bend50 button:disabled{opacity:.5}
   #bend50 button.primary{color:white;background:#006d66}
   #bend50 p{font:14px/1.45 system-ui;color:inherit;margin:6px 0}
   #bend50 svg{display:block;width:100%;max-height:216px}
   #bend50 table{background:white;width:100%;font:13px system-ui;color:#183649;font-variant-numeric:tabular-nums;white-space:nowrap}
   #bend50 td,#bend50 th{text-align:right;padding:5px}
   #bend50 #freq50{width:96%}#err50{color:#962c05}
   </style>
   <button id="close50" style="float:right">${tr('close')}</button><b id="heading50" style="font-size:18px">${tr('bend')}</b>
   <p>${tr('scope')}</p>
   <label>R (0 … ${num(t/2,3)} ${tr('unit')}) <input style="width:90px" id="r50" inputmode="decimal"></label>
   <button id="set50" class="primary">${tr('recalc')}</button>
   <button id="back50">${tr('undo')}</button><button id="next50">${tr('redo')}</button>
   <div id="err50" role="alert"></div><div id="view50"></div>
   <button id="save50">${tr('savebend')}</button><button id="open50">${tr('restore')}</button>
   <input hidden type="file" id="file50" accept=".json">
   <p>${tr('law')}</p>`;
   document.body.append(modal);
   modal.onclose=()=>modal.remove();
   $('close50').onclick=()=>modal.close();
   const field=$('r50'),err=$('err50'),view=$('view50'),history=[0];
   let pos=0,freq=25,active;
   const schema='iris.qw-bend-study/1';
   function run(r){
     const c=turn50(q,r,grid);
     c.result=WaveguideSI.solve(c.input);
     if(!c.result.rows.every(v=>v.planeWave&&v.response?.field))throw RangeError();
     return c
   }
   let base;
   try{base=run(0)}catch{modal.remove();notify(tr('error'));return}
   function section(c){
     const {b,r,rm}=c;
     const str=m=>m.map(v=>v.x+','+v.z).join(' ');
     const [X,Z]=r?c.centres[0]:[0,0];
     const axis=r?`M${t} ${t+b/2} H${X} A${rm} ${rm} 0 0 1 ${X+rm} ${Z} V${d-Z} A${rm} ${rm} 0 0 1 ${X} ${d-t-b/2} H0`:
       'M'+str(g.path);
     // Sweeping the actual width around the axis gives both concentric boundaries.
     return `<svg viewBox="0 0 ${w} ${d}" role="img" aria-label="${tr('scheme')}">
       <rect width="${w}" height="${d}" fill="#42596c"/>
       <rect x="${t}" y="${t}" width="${w-2*t}" height="${d-2*t}" fill="${r?'#bc9564':'#fff'}"/>
       ${r?'<path d="'+axis+'" fill="none" stroke="#fff" stroke-width="'+b+'"/>':
        '<rect y="'+(d-t-b)+'" width="'+t+'" height="'+b+'" fill="white"/><rect x="'+t+'" y="'+(t+b)+'" width="'+g.rog.divider+'" height="'+t+'" fill="#bc9564"/>'+
        g.rog.mitres.map(m=>'<polygon points="'+str(m)+'" fill="#bc9564"/>').join('')}
       <rect x="${x-cut/2}" width="${cut}" height="${t}" fill="#18ac9c"/>
       <path d="${axis}" stroke="#ba4916" stroke-width="${w/400}" stroke-dasharray="${w/90} ${w/180}" fill="none"/>
       <path d="M${x} 0V${t+b/2}" stroke="#006e69" stroke-width="${w/350}"/>
       <circle cx="${x}" cy="${t+b/2}" r="${w/145}" fill="#006e69"/>
       ${r?c.centres.map(([a,z],j)=>'<path d="M'+a+' '+(j?d-t:t)+' V'+z+' H'+(w-t)+'" stroke="#006e69" stroke-width="'+w/700+'" fill="none"/>').join(''):''}
       </svg>`
   }
   const list=(...v)=>v.map(n=>num(n,3)).join(' / ');
   function draw(c){
     const rows=c.r?[base,c]:[base],label=v=>v.r?'R '+num(v.r,3):tr('baseline');
     const table=(head,values)=>'<div style="overflow:auto"><table><tr>'+head.map(s=>'<th>'+s+'</th>').join('')+'</tr>'+
       rows.map(v=>'<tr><th>'+label(v)+'</th>'+values(v).map(n=>'<td>'+num(n,4)+'</td>').join('')+'</tr>').join('')+'</table></div>';
     view.innerHTML='<p>'+tr('unitstudy')+' · '+tr('scheme')+'</p>'+section(c)+
       '<p>W × H × D = '+dim(w,h,d)+' · x = '+num(g.tap)+' · S = '+dim(c.b,c.H)+' = '+num(c.area)+area()+'</p>'+
       (c.r?'<p>Rᵢ / Rₘ / Rₒ = '+list(c.ri,c.rm,c.ro)+' · t = '+num(t)+'<br>'+tr('lengths')+' = '+list(c.straight,c.arc,c.bridge,c.straight+t)+'<br>'+tr('volume')+' = '+list(c.sector,c.divider,c.fill)+'</p>':'')+
       table(['','L','Vnet',tr('wood'),tr('isolated'),tr('first')],v=>[v.L,v.net,v.wood,v.isolated,v.first])+
       '<input id="freq50" type="range" min="0" max="100" aria-label="'+tr('hz')+'"><div id="read50"></div>';
     const probe=$('freq50');
     probe.value=freq;
     probe.oninput=()=>{
       freq=probe.valueAsNumber;
       $('read50').innerHTML=table([num(grid[freq],3)+' '+tr('hz'),'SPL, dB','|Z|, Ω',tr('motion'),tr('angle')],v=>{
         const a=v.result.rows[freq].response;
         return [a.field.spl_dB,Math.hypot(...a.electrical.impedance_ohm),1000*a.cone.displacementPeak_m,
           a.field.pressurePhase_rad===null?null:a.field.pressurePhase_rad*180/Math.PI]
       })
     };
     probe.oninput()
   }
   function show(index,r){
     try{
       const c=r===0?base:run(r);
       draw(c);
       if(index===null&&history[pos]!==r){history.splice(pos+1,Infinity,r);pos++}
       if(index!==null)pos=index;
       active=c;err.textContent='';field.value=String(r).replace('.',en()?'.':',');
       $('back50').disabled=!pos;$('next50').disabled=pos===history.length-1;
       $('save50').disabled=false
     }catch(e){
       err.textContent=e.bend==='radius'?tr('radius'):e.bend==='rim'?tr('rim'):e.bend==='ledger'?tr('ledger'):tr('error');
       field.value=String(history[pos]);$('save50').disabled=false
     }
   }
   field.oninput=()=>{$('save50').disabled=true;err.textContent=''};
   $('set50').onclick=()=>{
     const s=field.value.trim().replace(',','.');
     show(null,/^\d+(?:\.\d+)?$/.test(s)?Number(s):NaN)
   };
   $('back50').onclick=()=>show(pos-1,history[pos-1]);
   $('next50').onclick=()=>show(pos+1,history[pos+1]);
   modal.onkeydown=e=>{
     e.stopPropagation();
     if(e.key==='Enter'&&e.target===field)$('set50').click();
     if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
       e.preventDefault();$(e.shiftKey?'next50':'back50').click()
     }
   };
   const source={w,h,d,t,x,cut,diam:q.diam,depth:q.depth,disp:q.disp,input:base.input};
   $('save50').onclick=()=>download('IRIS-bend-study.json',JSON.stringify({schema,source,
     note:'mm, L, cm2. R=0: original mitres. Positive R: exact circular CAD, auxiliary equal-length 1D knots only. No cutting data.',
     radius_mm:active.r,cases:active.r?[base,active]:[base]}),'application/json');
   $('open50').onclick=()=>$('file50').click();
   $('file50').onchange=async e=>{
     const f=e.target.files[0];e.target.value='';if(!f)return;
     try{
       if(f.size>8e6)throw RangeError();
       const doc=JSON.parse(await f.text());
       if(!modal.open)return;
       if(doc.schema!==schema||JSON.stringify(doc.source)!==JSON.stringify(source)||!Number.isFinite(doc.radius_mm))throw RangeError();
       show(null,doc.radius_mm)
     }catch{err.textContent=tr('wrong')}
   };
   show(0,0);modal.showModal()
 }

 function compareTaps(){
   const source=p,snapshot=JSON.stringify(source),g=checked(source);
   const L=g.length,lo=p.diam/2,hi=g.rog.divider-lo,F=250*p.speed/L;
   const ceiling=500*p.speed/Math.max(g.rog.g,g.rog.H);
   const modes=Rogozhin3e.reference(g,p.speed);
   const exact=modes.map(m=>m.hz),end=Math.min(5.75*F,.995*ceiling);
   if(!exact.length||end<=.5*F){notify(tr('error'));return}
   const grid=Array.from({length:129},(_,i)=>.5*F+(end-.5*F)*i/128)
     .filter(f=>exact.every(h=>Math.abs(f-h)>1e-8*h)).concat(exact).sort((a,b)=>a-b);
   const d=document.createElement('dialog'),colors=['#194773','#b24500','#097565','#823999'];
   d.id='taps48';d.setAttribute('translate','no');d.setAttribute('aria-labelledby','title48');
   const entry=(id,t)=>'<label>'+id+' · x <input id="tap48'+id+'" type="text" inputmode="decimal" value="'+String(Number((lo+t*(hi-lo)).toFixed(6)))+'"></label>';
   const metrics=['SPL, dB','|Z|, Ω',tr('motion'),tr('angle'),tr('head')+' SPL, dB',tr('mouth')+' SPL, dB'];
   d.innerHTML='<style>#taps48{box-sizing:border-box;width:min(872px,96vw);max-width:96vw;max-height:94dvh;overflow:auto;border:0;border-radius:14px;padding:16px;background:#f5f8fb;color:#183649;font:14px/1.45 system-ui}#taps48::backdrop{background:#162536aa}'+
    '#taps48 button,#taps48 input,#taps48 select{width:auto;background:white;color:#174057;border:1px solid #a6bac4;font:600 14px system-ui;min-height:34px;border-radius:8px;padding:5px 9px;margin:3px}#taps48 button{cursor:pointer}#taps48 button:disabled{opacity:.52;cursor:default}#taps48 input[type=text]{width:95px}#taps48 button.primary{color:white;background:#006d66}'+
    '#taps48 p{font:14px/1.45 system-ui;color:inherit;margin:6px 0}#taps48 .scroll48{overflow:auto;background:white;border-radius:10px;margin:8px 0}#taps48 table{width:100%;font:13px system-ui;font-variant-numeric:tabular-nums;color:inherit;white-space:nowrap}#taps48 td,#taps48 th{padding:5px;text-align:right}#taps48 td:first-child,#taps48 th:first-child{text-align:left}#taps48 svg{width:100%;display:block}#taps48 #probe48{width:100%;margin:0;padding:0}#warn48{color:#913707}</style>'+
    '<button id="close48" style="float:right">'+tr('close')+'</button><b id="title48" style="font-size:18px">'+tr('open')+'</b>'+
    '<p>'+tr('axis')+' '+num(L)+' '+tr('unit')+' · '+num(g.rog.area)+area()+' · '+num(p.speed)+' m/s · '+tr('limit')+' '+num(ceiling)+' '+tr('hz')+'</p>'+
    '<p>'+tr('range')+' · '+num(lo,3)+' … '+num(hi,3)+'</p>'+entry('A',.25)+entry('B',.75)+'<button class="primary" id="calc48">'+tr('calc')+'</button>'+
    '<div id="warn48" role="alert"></div><div id="results48"></div>';
   document.body.append(d);
   d.onclose=()=>d.remove();d.onkeydown=e=>e.stopPropagation();$('close48').onclick=()=>d.close();
   const warn=$('warn48'),out=$('results48');
   const fresh=()=>source===p&&JSON.stringify(p)===snapshot;
   function calculate(){
     out.replaceChildren();warn.textContent='';
     if(!fresh()){warn.textContent=tr('error');return}
     const read=id=>{
       const s=$('tap48'+id).value.trim().replace(',','.');
       return /^\d+(?:\.\d+)?$/.test(s)?Number(s):NaN
     };
     const cases=[],errors=[],names=[tr('current'),'L/3','A','B'];
     for(const [i,tap] of [g.tap,L/3,read('A'),read('B')].entries()){
       try{
         const q=structuredClone(source);
         if(i)q.x=q.t+tap;
         const shape=checked(q),input=WaveProject.fromEffective(working(q),shape,grid.slice());
         const result=WaveguideSI.solve(input);
         if(!result.rows.every(r=>r.planeWave&&r.response?.field))throw RangeError();
         // Keep project values. Report sensitivity near the projected piston rim separately.
         const refined=WaveguideSI.solve({...input,listener:{...input.listener,quadrature:'edge-refined-gl6'}});
         const delta=result.rows.map((r,k)=>{
           const x=r.response.field.spl_dB,y=refined.rows[k].response.field.spl_dB;
           return Number.isFinite(x)&&Number.isFinite(y)?Math.abs(x-y):NaN
         });
         const maxDelta_dB=delta.every(Number.isFinite)?Math.max(...delta):null;
         cases.push({maxDelta_dB,id:['current','third','A','B'][i],i,centre_mm:q.x,x_mm:shape.tap,reference:Rogozhin3e.reference(shape,q.speed),input,result})
       }catch(e){
         errors.push(names[i]+' · '+(e.code==='POSITION'?problem(e):tr('error')));
         if(!i)break
       }
     }
     warn.textContent=errors.join(' ');
     if(!cases.length)return;
     const label=c=>'<b style="color:'+colors[c.i]+'">'+names[c.i]+' · '+num(c.x_mm,3)+'</b>';
     const table=(headers,rows)=>'<div class="scroll48"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(cells=>'<tr>'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
     const duplicate=c=>Math.abs(c.x_mm-g.tap)<1e-8;
     out.innerHTML='<p>'+tr('coupling')+' · cos(nπx/2L)</p>'+
       table(['x, '+tr('unit'),...modes.map(m=>'<button data-hz="'+m.n+'">'+m.n+'F · '+num(m.hz)+' '+tr('hz')+'</button>'),''],
         cases.map(c=>[label(c),...c.reference.map(m=>num(Math.abs(m.coupling)<1e-12?0:m.coupling,4)),
           c.i===0?'':duplicate(c)?tr('same'):'<button data-apply="'+c.id+'">'+tr('apply')+' '+names[c.i]+'</button>']))+
       '<p>'+tr('note')+'</p><select id="metric48" aria-label="Y">'+metrics.map(x=>'<option>'+x+'</option>').join('')+'</select> <b id="hz48"></b>'+
       '<div id="chart48"></div><input type="range" aria-label="'+tr('hz')+'" id="probe48" min="0" max="'+(grid.length-1)+'" value="'+grid.indexOf(exact[1]??exact[0])+'">'+
       '<div id="data48"></div><p>'+num(cases[0].input.source.voltage_Vrms)+' V RMS · '+num(cases[0].input.listener.referenceDistance_m)+' m · '+tr('field')+'</p>'+
       '<details><summary>'+tr('sensitivity')+'</summary><p>'+tr('kernel')+'</p>'+
       cases.map(c=>label(c)+' · '+(c.maxDelta_dB===null?'—':c.maxDelta_dB.toExponential(2))+' dB').join('<br>')+'</details><button id="save48">'+tr('save')+'</button>';
     const probe=$('probe48'),metric=$('metric48');
     const values=r=>[r.field.spl_dB,Math.hypot(...r.electrical.impedance_ohm),1000*r.cone.displacementPeak_m,
       r.field.pressurePhase_rad===null?null:r.field.pressurePhase_rad*180/Math.PI,r.field.frontSPL_dB,r.field.mouthSPL_dB];
     function plot(){
       const j=metric.selectedIndex,k=probe.valueAsNumber;
       const curves=cases.map(c=>c.result.rows.map(row=>values(row.response)[j]));
       const finite=curves.flat().filter(Number.isFinite);
       const b=finite.length?Math.min(...finite):0,h=Math.max(b+1e-6,...finite);
       const X=f=>77+625*(f-grid[0])/(grid.at(-1)-grid[0]),Y=v=>15+146*(h-v)/(h-b);
       const tick=(x,y,s)=>'<text x="'+x+'" y="'+y+'" fill="#284760" font-size="14" text-anchor="end">'+s+'</text>';
       $('chart48').innerHTML='<svg viewBox="0 0 730 192" role="img" aria-label="'+metrics[j]+'"><rect x="77" y="15" width="625" height="146" fill="white"/>'+
         [b,(b+h)/2,h].map(v=>tick(72,Y(v)+5,num(v,2))).join('')+
         [0,.25,.5,.75,1].map(a=>{const f=grid[0]+a*(grid.at(-1)-grid[0]);return tick(X(f)+20,183,num(f,1))}).join('')+
         curves.map((row,i)=>'<path fill="none" stroke="'+colors[cases[i].i]+'" stroke-width="2.3" d="'+row.map((v,l)=>Number.isFinite(v)?
           ((!Number.isFinite(row[l-1])||j===3&&Math.abs(v-row[l-1])>180?'M':'L')+X(grid[l])+' '+Y(v)):'').join(' ')+'"/>').join('')+
         '<path stroke="#324c64" stroke-dasharray="4 3" d="M'+X(grid[k])+' 15v146"/></svg>';
       $('hz48').textContent=num(grid[k],3)+' '+tr('hz');
       let over=false;
       $('data48').innerHTML=table(['x, '+tr('unit'),...metrics],cases.map(c=>{
         const r=c.result.rows[k].response;
         if(r.cone.exceedsXmax)over=true;
         return [label(c),...values(r).map((v,l)=>num(v,l===2?4:2)+(l===2&&r.cone.exceedsXmax?' *':''))]
       }))+(over?tr('peak'):'')
     }
     probe.oninput=metric.onchange=plot;plot();
     for(const b of out.querySelectorAll('[data-hz]'))b.onclick=()=>{
       probe.value=grid.indexOf(modes.find(m=>m.n===Number(b.dataset.hz)).hz);plot()
     };
     for(const b of out.querySelectorAll('[data-apply]'))b.onclick=()=>{
       try{
         if(!fresh())throw RangeError();
         const c=cases.find(v=>v.id===b.dataset.apply),q=structuredClone(source);
         q.x=c.centre_mm;
         const shape=checked(q),r=WaveProject.project(working(q),shape);
         if(!r.rows.length||!r.rows.every(a=>[a.db,a.phase,a.z,a.exc,a.air].every(Number.isFinite)))throw RangeError();
         d.close();replace(q)
       }catch{warn.textContent=tr('error')}
     };
     $('save48').onclick=()=>download('IRIS-rogozhin-taps.json',JSON.stringify({schema:'iris.rogozhin-taps/1',length_mm:L,area_cm2:g.rog.area,net_L:g.net,cases}),'application/json')
   }
   for(const id of ['A','B'])$('tap48'+id).oninput=()=>{out.replaceChildren();warn.textContent=tr('pending')};
   $('calc48').onclick=calculate;
   d.showModal();calculate()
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
