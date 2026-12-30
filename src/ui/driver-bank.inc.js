// Identical drivers in a common chamber. Coordinates are physical millimetres.
// A trial layout never commits an enlargement. Only the inline button does.
const Bank29=(()=>{
 const T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const ok=q=>!(q.activePR25||q.bp22||q.horn||q.fold||q.ortho27||isPair(q));
 const positions=Drivers29.coords;
 let selected=-1,notice='',proposal=null;
 function spans(q){
   const r=Math.max(q.diam/2,q.t+(q.cut||0)/2);
   const [l,t,e,b]=q.contour29?Frame29.margins(q):[r,r,r,r];
   const [a,d]=q.contour29?Frame29.ext(q.contour29.frame,q.contour29.angle):[q.diam/2,q.diam/2];
   return {l,t,e,b,dx:2*a,dy:2*d}
 }
 function issue(q){
   if(!valid('w',q.w)||!valid('h',q.h))return T('Габариты вне диапазона.','Cabinet size out of range.');
   const error=twinProblem21(q);
   if(error)return error;
   if(q.activePR25){const pr=PR25.fault(q);if(pr)return pr}
   if(shape29.active(q)){const problem=shape29.fit(q,false);if(problem)return problem}
   for(let i=0;i<q.stiffeners?.length;i++){
     const why=braceConflict(q,i);
     if(why)return why
   }
   return ''
 }
 function axis(lo,hi,step,first,n){
   if(hi<lo-1e-6)return [];
   const values=[first,first+step+6,first-step-6,(lo+hi)/2,hi,lo,hi-5,lo+5];
   for(let i=1;i<=n;i++)values.push(first+i*step,first-i*step,lo+i*step,hi-i*step);
   // Try intermediate offsets around fixed ports. Exhaustive packing is
   // intentionally not claimed. A failed search leaves the project intact.
   for(let i=1;i<12;i++)values.push(lo+(hi-lo)*i/12);
   return [...new Set(values.filter(x=>x>=lo-.00001&&x<=hi+.00001).map(x=>Math.max(lo,Math.min(hi,round(x)))))]
 }
 function choice(q,n,keep=true,face=DW29.key(q)){
   const [w,h]=PR25.dims(q,face),{l,t,e,b,dx,dy}=spans(q),W=w-e-l,H=h-b-t;
   if(W<-.00001||H<-.00001)return;
   const cols=Math.floor((W+.00001)/dx)+1,rows=Math.floor((H+.00001)/dy)+1;
   const base=positions(q),X=axis(l,w-e,dx,q.x,n),Y=axis(t,h-b,dy,q.y,n);
   const add=(pts,x,y)=>{
     if(pts.some(v=>DW29.key(v)===face&&Math.abs(v.x-x)<.001&&Math.abs(v.y-y)<.001))return;
     const next={x,y,driverWall29:face},test=Drivers29.assign(q,[...pts,next]);
     if(!pts.length&&q.vent&&clearance(test)<0||issue(test))return;
     pts.push(next);
     if(pts.length===n)return test
   };
   // Prefer adding to the user's layout. No existing centre is disturbed.
   if(keep&&!issue(q)){
     const pts=base.slice();
     for(const y of Y)for(const x of X){
       const test=add(pts,x,y);if(test)return test
     }
   }
   if(base.some(d=>DW29.key(d)!==face))return;
   // Centred rows, then edge-anchored rows if a port blocks a cell.
   if(cols*rows>=n)for(let k=Math.min(n,cols);k>=1;k--){
     const r=Math.ceil(n/k);if(r>rows)break;
     const sx=dx+Math.max(0,Math.min(8,(W-dx*(k-1))/k));
     const sy=dy+Math.max(0,Math.min(8,(H-dy*(r-1))/r));
     for(const align of [.5,0,1]){
       const pts=[];
       for(let j=0;j<Math.min(rows,n);j++){
         const y=t+(H-(r-1)*sy)*align+j*sy;
         if(y>h-b+.00001)break;
         for(let i=0;i<k;i++){
           const x=l+(W-(k-1)*sx)*align+i*sx;
           const test=add(pts,x,y);if(test)return test
         }
       }
     }
   }
   // Staggering can fit more circles than an orthogonal grid.
   if(!q.contour29)for(const vertical of [false,true])for(const offset of [0,1]){
     const pts=[],step=dx*Math.sqrt(3)/2;
     for(let j=0;j<=Math.min(n,Math.floor(((vertical?W:H)+.00001)/step));j++){
       for(let i=0;i<n;i++){
         const a=(i+(j+offset)%2*.5)*dx,z=j*step;
         const x=l+(vertical?z:a),y=t+(vertical?a:z);
         if(x>w-e+.00001||y>h-b+.00001)break;
         const test=add(pts,x,y);if(test)return test
       }
     }
   }
 }
 function growth(q,n){
   if(shape29.active(q)||q.activePR25||DW29.any(q))return;
   const {l,t,e,b,dx,dy}=spans(q),plans=[];
   for(let k=1;k<=n;k++){
     const rows=Math.ceil(n/k),wx=l+e+(k-1)*(dx+8)+8,hy=t+b+(rows-1)*(dy+8)+8;
     const sw=q.slot&&q.side22?q.sw+q.t:0,sh=q.slot&&q.floor?q.sh+q.t:0;
     for(const [x,y] of [[0,0],[dx+10,0],[0,dy+10]]){
       const w=Math.max(q.w,Math.ceil(wx+x+sw)),h=Math.max(q.h,Math.ceil(hy+y+sh));
       if(w>3000||h>3000||w===q.w&&h===q.h||plans.some(g=>g.w===w&&g.h===h))continue;
       plans.push({w,h,cost:w*h*(1+.07*Math.abs(Math.log((w/h)/(q.w/q.h))))})
     }
   }
   plans.sort((a,b)=>a.cost-b.cost);
   for(const {w,h} of plans){
     const trial={...structuredClone(q),w,h};
     if(trial.vent&&!fitPort(trial,true))continue;
     const out=choice(trial,n);
     if(out&&!issue(out))return out
   }
 }
 function reset(){notice='';proposal=null}
 function host(){return $('heads29')}
 function redraw(){const el=host();if(el)sync(el.parentElement,true)}
 function problem(msg){reset();notice=msg;redraw()}
 function commit(q,at='driverCount29'){
   try{
     if(pendingSignal21())throw Error(T('Сначала завершите ввод сигнала.','Finish entering the signal first.'));
     const old=Drivers29.count(p),n=Drivers29.count(q);
     if(n>=old){
       const why=issue(q);if(why)throw Error(why)
     }
     const out=validate(wiredSignal21(q));
     if(n>old&&!evaluateCandidate(out)?.result)throw Error(T('Проверьте объём, зазоры и параметры короба.','Check volume, clearances and cabinet parameters.'));
     reset();selected=-1;
     replace(out);
     if(p!==out)throw Error(T('Проверьте установку порта.','Check port fit.'));
     $(at)?.focus({preventScroll:true})
   }catch(e){problem(e.message)}
 }
 function set(n){
   reset();selected=-1;
   const pts=positions(p);
   if(n===pts.length||!Number.isInteger(n)||n<1||n>10)return redraw();
   if(Drivers29.mixed(p))return chooseFirst();
   if(n<pts.length)return commit(Drivers29.assign(p,pts.slice(0,n)));
   if(!ok(p))return problem(T('Для группы нужен общий объём ЗЯ или ФИ.','Choose a common sealed or vented volume.'));
   try{
     const chosen=choice(structuredClone(p),n);
     if(chosen){
       const next=positions(chosen);
       if(pts.every((v,i)=>DW29.key(v)===DW29.key(next[i])&&v.x===next[i].x&&v.y===next[i].y))return commit(chosen);
       offer(chosen,n,T('Чтобы разместить группу, нужно передвинуть установленные головки.','Existing drivers must move to fit the group.'));
       return
     }
     // Keep a user-positioned head on its chosen baffle. If a centred
     // group cannot fit there, search other walls without moving it.
     if(DW29.any(p))for(const face of Object.keys(PR25.names)){
       if(face===DW29.key(p))continue;
       const next=choice(structuredClone(p),n,true,face);
       if(next)return offer(next,n,T('Дополнительная головка поместится на другой стенке.','An additional driver fits on another panel.'))
     }
     const bigger=growth(p,n);
     if(bigger){
       offer(bigger,n,T('Не удалось разместить на этом фасаде.','No fit found on this baffle.'))
     }else problem(T('Свободное место не найдено. Проверьте габариты, глубину, порт и рёбра.','No free space found. Check dimensions, depth, port and braces.'))
   }catch(e){problem(e.message)}
 }
 function offer(next,n,message){
   proposal={n,base:p,state:JSON.stringify(p),next};
   notice=message;redraw();$('growHeads29')?.focus({preventScroll:true})
 }
 function add(){
   if(!host()||host().hidden)$('go20_box')?.click();
   if(!ok(p)){
     if(isPair(p))return $('iso29')?.click();
     return notify(T('Для нескольких головок выберите ЗЯ или ФИ.','Choose a sealed or vented box.'))
   }
   set(Drivers29.count(p)+1)
 }
 function focus(){
   $('go20_box')?.click();
   selected=0;redraw();
   $('driverCount29')?.scrollIntoView({block:'nearest'});$('driverCount29')?.focus({preventScroll:true})
 }
 function seriesOptions(n,enabled){
   if(!enabled)return '';
   let str='';
   for(let k=2;k<n;k++){
     if(n%k)continue;
     const name=k+'S × '+n/k+'P';
     str+='<option value="sp'+k+'">'+name+'</option>';
   }
   return str;
 }
 function chooseFirst(){
   return problem(T('Выберите последовательное или параллельное соединение перед изменением числа головок.',
                    'Choose series or parallel wiring before changing the driver count.'))
 }
 const sharedBox=ArrayModule3B.setup();
 function point29(grid){
   if(!result||(!ArrayProject.supported(p)&&!DuctProject.accepts(p))||pendingSignal21())throw Error(T('Проверьте проект и сигнал.','Check the project and signal.'));
   const q=working(p,cooling);
   const input=(DuctProject.accepts(q)?DuctProject:ArrayProject).fromEffective(q,{grid,layout:q.foam20?foamGeometry20(q):null});
   return sharedBox.solve(input)
 }
 function modeText(duct){
   return duct?.mode==='legacy'?
      T('Прежняя модель порта · вне области 3В','Legacy port model · outside 3C scope'):
      duct?.mode==='compact'?(duct.blocked?T('3В · выход перекрыт, расход равен нулю','3C · outlet blocked, zero flow'):
        T('3В · инерционная модель до ','3C · lumped model to ')+fmt(duct.limit_Hz,1)+
        T(' Гц (kL ≤ 0,5). Выше — экстраполяция.',' Hz (kL ≤ 0.5). Higher frequencies are extrapolated.')):'';
 }
 function paintDuct(){
   const label=$('ductScope3c');
   if(!label)return;
   const message=modeText(result?.duct3c);
   label.hidden=!message;
   if(label.textContent!==message)label.textContent=message;
 }
 function paintNetwork(){
   paintDuct();
   const section=$('ema29');
   if(!section?.open)return;
   const table=$('emaValues29'),save=$('emaFile29');
   save.disabled=true;
   try{
     const reply=point29([freq]),r=reply.rows[0];
     const show=(x,n=3)=>fmt(x,n);
     const angle=x=>x===null?'—':show(x*180/Math.PI,1)+'°';
     const unit=T(' Гц',' Hz'),a=reply.wiring;
     table.innerHTML='<div class="emaLead29"><b>'+show(freq,2)+unit+'</b> · '+a.series+'S × '+a.parallel+'P</div>'+
       (a.series>1&&a.parallel>1?'<small>'+T('Последовательно в ветви','In series per branch')+' · '+a.series+
         '<br>'+T('Параллельных ветвей','Parallel branches')+' · '+a.parallel+'<br>'+
         reply.wiring.paths.map(ids=>ids.map(id=>'№'+Number(id.slice(1))).join(' + ')).join(' &nbsp; ‖ &nbsp; ')+'</small>':'')+
       r.heads.map((h,i)=>'<div class="emaUnit29" data-driver="'+(i+1)+'">'+
         '<b>№'+(i+1)+'</b><span>'+show(h.voltageRms_V)+' V · '+show(h.currentRms_A,4)+' A</span>'+
         '<span>Xpeak '+show(h.displacementPeak_m*1000)+T(' мм',' mm')+' · '+angle(h.displacementPhase_rad)+'</span>'+
         '<span>P '+show(h.terminalActive_W)+' W · I²Re '+show(h.coilReLoss_W)+' W</span>'+
         '<span>p '+show(h.pressureRms_Pa,5)+' Pa · '+angle(h.pressurePhase_rad)+'</span></div>').join('')+
       '<small>'+T('Действующие значения. Xpeak — амплитуда хода. P — активная мощность на клеммах, I²Re — потери на Re. Вклад головки в точке наблюдения показан без утечки и порта.',
          'RMS values. Xpeak is peak excursion. P is active terminal power. I²Re is loss at Re. Each pressure excludes leakage and port.')+
       '</small><small>'+T('Свободное поле 2π. Вычтена общая задержка. Индивидуальный нагрев и взаимное излучение не моделируются.',
          '2π field. Common delay removed. No individual thermal model or mutual radiation impedance.')+'</small>'+
       (!r.withinAxialLimit||r.withinDuctLimit===false?'<small class="bankWarn29">'+
        T('Выше расчётного предела модели.','Above the model frequency limit.')+'</small>':'');
     save.disabled=false
   }catch(e){
     table.textContent=T('Расчёт недоступен. ','Calculation unavailable. ')+(e.code||e.message)
   }
 }
 function attachNetwork(){
   const section=$('ema29');
   if(!section)return;
   section.ontoggle=paintNetwork;
   $('emaFile29').onclick=()=>{
     try{
       const response=point29(null);
       download('IRIS-3B-response.json',JSON.stringify(response),'application/json')
     }catch(e){notify(e.message)}
   };
   if(section.open)paintNetwork()
 }
 function sync(panel,force=false){
   paintDuct();
   const plus=panel.querySelector('[data-do="twin"]');
   if(!plus)return;
   const anchor=plus.closest('.i20item');
   let zone=panel.querySelector('#heads29');
   const n=Drivers29.count(p),enabled=ok(p)||n>1;
   anchor.hidden=!enabled;
   plus.disabled=n>=10||!ok(p);
   if(!enabled){if(zone)zone.remove();reset();selected=-1;return}
   if(!zone){zone=document.createElement('div');zone.id='heads29';anchor.after(zone)}
   if(proposal&&(proposal.base!==p||proposal.state!==JSON.stringify(p)))reset();
   const pts=positions(p),wire=p.twin21?.wire;
   if(selected>=n)selected=-1;
   const isSlot3c=DuctProject.accepts(p),duct=result?.duct3c;
   const hasNet=ArrayProject.supported(p)||isSlot3c,blockedWire=!hasNet&&Drivers29.mixed(p);
   const key=JSON.stringify([pts,wire,hasNet,isSlot3c,duct,DW29.eligible(p),p.rated21,p.sd,p.re,p.volts,p.disp,notice,selected,document.documentElement.lang]);
   if(!force&&zone.dataset.key===key)return;
   zone.dataset.key=key;
   const driver=T('Динамик','Driver'),mm=T('мм','mm'),ohm=T('Ом','Ω');
   const lines=pts.map((d,i)=>{
     const label=driver+' '+(i+1),open=selected===i,face=DW29.key(d);
     const [a,b]=DW29.axes(face).map(j=>'XYZ'[j]);
     const faces=T({front:'Фасад',back:'Тыл',top:'Крышка',bottom:'Дно',left:'Слева',right:'Справа'},
       {front:'Front',back:'Rear',top:'Top',bottom:'Bottom',left:'Left',right:'Right'});
     const select=DW29.eligible(p)?'<select class="headWall29" id="headWall29_'+i+'" data-head-wall="'+i+'" aria-label="'+label+' · '+T('Стенка','Wall')+'">'+
       Object.entries(faces).map(([id,name])=>'<option value="'+id+'" '+(face===id?'selected':'')+'>'+name+'</option>').join('')+'</select>':'';
     return '<div class="head29"><button type="button" class="headName29" data-pick-head="'+i+'" aria-expanded="'+open+'">'+label+'<small>'+a+' '+fmt(d.x,1)+' · '+b+' '+fmt(d.y,1)+' '+mm+'</small></button>'+select+
       '<button type="button" data-remove-head="'+i+'" title="'+T('Убрать','Remove')+' · '+label+'" aria-label="'+T('Убрать','Remove')+' · '+label+'">×</button></div>'+
       (open?'<form id="headPos29">'+['x','y'].map((k,j)=>'<label>'+[a,b][j]+', '+mm+'<input type="number" step="any" min="0" max="3000" name="'+k+'" value="'+d[k]+'" required></label>').join('')+'<button type="submit">'+T('Задать','Apply')+'</button></form>':'')
   }).join('');
   const load=p.rated21||p.re*Drivers29.factor(p);
   const openNet=zone.querySelector('#ema29')?.open;
   const report=hasNet?'<details id="ema29" translate="no"'+(openNet?' open':'')+'><summary>'+
      T('По головкам','Per driver')+(isSlot3c?' · 3C':' · 3B')+'</summary><div id="emaValues29"></div>'+
      '<button type="button" id="emaFile29" class="outline full" disabled>'+T('Скачать расчёт в СИ','Download SI response')+' · JSON</button></details>':'';

   const mode=modeText(duct);
   zone.innerHTML=(n>1?lines:'')+
     '<div class="bankOpts29"><label>'+T('Всего','Total')+'<select id="driverCount29">'+Array.from({length:10},(_,i)=>'<option '+(i+1===n?'selected':'')+'>'+(i+1)+'</option>').join('')+'</select></label>'+
     (n>1?'<label>'+T('Подключение','Wiring')+'<select id="driverWire29"><option value="parallel">'+T('Параллельно','Parallel')+'</option><option value="series">'+T('Последовательно','Series')+'</option>'+(blockedWire?'<option disabled value="'+esc(wire)+'">'+esc(Drivers29.description(p))+'</option>':seriesOptions(n,hasNet))+'</select></label>':'')+'</div>'+
     (n>1?'<small>'+T('Суммарно','Total')+' · Re '+fmt(p.re*Drivers29.factor(p),3)+' '+ohm+(p.rated21?' · Znom '+fmt(p.rated21,3)+' '+ohm:'')+' · Sd '+fmt(n*p.sd,1)+' '+T('см²','cm²')+'</small>'+
      (load<2?'<small class="bankWarn29">'+T('Низкое сопротивление. Проверьте допустимую нагрузку усилителя.','Low impedance. Check the amplifier load rating.')+'</small>':''):'')+
     (Drivers29.distributed(p)?'<small>'+T('У каждой головки своя стенка. Z отсчитывается от фасада. АЧХ учитывает разность путей. Экранирование и дифракция корпуса не рассчитаны.','Each driver has its own wall. Z runs from the front. Response includes path differences. No diffraction or cabinet shielding is modelled.')+'</small>':'')+
     (blockedWire?'<small class="bankWarn29">'+T('Смешанная схема доступна для прямоугольного ЗЯ и ФИ с одним поддерживаемым круглым, прямым щелевым или Г-портом. Верните это оформление или измените подключение.',
       'Mixed wiring requires a rectangular sealed box or one supported straight or L vent. Restore that enclosure or change wiring.')+'</small>':'')+
     (mode?'<small id="ductMode3c" translate="no">'+esc(mode)+'</small>':'')+
     report+'<div role="status" class="bankWarn29">'+esc(notice)+'</div>'+
     (proposal?'<button type="button" id="growHeads29">'+(proposal.next.w!==p.w||proposal.next.h!==p.h?T('Увеличить до ','Resize to ')+proposal.next.w+' × '+proposal.next.h+' '+mm+T(' и разместить ',' and fit '):T('Применить размещение · ','Apply layout · '))+proposal.n+'</button>':'');
   attachNetwork();
   $('driverCount29').onchange=e=>set(+e.target.value);
   if(wire){
     $('driverWire29').value=wire;
     $('driverWire29').onchange=e=>commit(Drivers29.assign(p,pts,e.target.value),'driverWire29')
   }
   for(const b of zone.querySelectorAll('[data-head-wall]'))b.onchange=()=>{
     const k=+b.dataset.headWall,f=b.value,[w,h]=PR25.dims(p,f);
     const goal=fitHead29(f,w/2,h/2,true,false,k);
     if(!goal){b.value=DW29.key(pts[k]);return problem(headWarning29||T('Проверьте размер панели и препятствия.','Check panel size and clearance.'))}
     commit(goal,b.id);
     if(DW29.key(Drivers29.all(p)[k])===f)cameraPR25(f)
   };
   for(const b of zone.querySelectorAll('[data-remove-head]'))b.onclick=()=>{
     if(Drivers29.mixed(p))return chooseFirst();
     const k=+b.dataset.removeHead;
     commit(Drivers29.assign(p,pts.filter((_,i)=>i!==k)))
   };
   for(const b of zone.querySelectorAll('[data-pick-head]'))b.onclick=()=>{
     const k=+b.dataset.pickHead;
     reset();selected=selected===k?-1:k;redraw();
     $('headPos29')?.elements.x.focus({preventScroll:true})
   };
   if($('headPos29'))$('headPos29').onsubmit=e=>{
     e.preventDefault();const inputs=e.target.elements;
     commit(Drivers29.move(p,selected,{x:inputs.x.valueAsNumber,y:inputs.y.valueAsNumber}))
   };
   if(proposal)$('growHeads29').onclick=()=>{if(proposal?.base===p&&proposal.state===JSON.stringify(p))commit(proposal.next);else{reset();redraw()}}
 }
 return {focus,sync,add,paintNetwork}
})();
