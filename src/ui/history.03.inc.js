 if(vent)$('cor').value=String(p.end);
 function solve(silent=false){
 let q={...p,speed},net=$('target').valueAsNumber,litres=0;
 if(!(net>0))return;
 if(vent){
 const f=$('tf').valueAsNumber;if(!(f>0))return;
 q.end=+$('cor').value;if(q.end===.98)q.speed=Math.sqrt(23562.5*1.6*Math.PI);
 for(let k of p.slot?(p.floor?['sh']:p.side22?['sw']:['sw','sh']):Tube29.oval(p)?['pd','ph29']:['pd']){q[k]=$('t_'+k).valueAsNumber;if(!valid(k,q[k]))return}
 if(q.ph29===q.pd)q.ph29=null;
 if(q.side22){if(q.sw>q.w-3*q.t||!fitPort(q))return}
 if(elbowFrame){Elbow29.sync(q);Elbow29.follow(q,p)}
 else if(q.floor){q.py=q.h-q.t-q.sh/2;q.px=q.w/2}
 if(q.rib){const reach=q.ribDir==='h'?'sw':'sh';if(p.ribH===p[reach])q.ribH=q[reach];if(!fitPort(q))return}
 const {a,eq,out,valid:fit}=port(q);if(!fit)return;
 if(q.bend){
  try{litres=solveElbowDepth(q,net,f)}catch{return}
  if(!Number.isFinite(litres))q.pl=NaN
 }
 else{q.pl=round(portLength({...q,d:1e5},net,f));
   const section=(q.w-2*q.t)*(q.h-2*q.t);
   const depthAt=L=>2*q.t+(1e6*(net+driverLitres21(p)+p.brace+ribLitres(p))+out*(L-q.t))/section;
   const testLength=L=>portGeometry({...q,pl:L,d:depthAt(L)});
   const initial=testLength(q.pl);
   if(initial.topGap<=0||initial.gap13?.active){
    const target=a/(net*fillParameters(q).gamma*(2*Math.PI*f/q.speed)**2);
    let lo=q.t,hi=q.pl;
    for(let i=0;i<42;i++){
     const mid=(lo+hi)/2,trial=testLength(mid);
     if(trial.topGap<=0||trial.leff>target)hi=mid;else lo=mid
    }
    const trial=testLength(lo);
    q.pl=Math.abs(trial.leff-target)<=1e-4*target?round(lo):NaN
   }
   litres=out*Math.max(0,q.pl-q.t)/1e6}
 }
 if(!isElbow(q))q.d=round(2*q.t+1e6*(net+driverLitres21(p)+p.brace+ribLitres(p)+litres)/((q.w-2*q.t)*(q.h-2*q.t)));
 if(vent&&(!Number.isFinite(q.pl)||!Number.isFinite(q.d))){if(!silent)$('preview').innerHTML='<p class="bad">Порт с такой настройкой не помещается. Измените объём, высоту щели, скосы или частоту.</p>';return false}
 if(vent)tidyPortFeatures(q);
 const bad=!valid(dimension,q[dimension])||(elbowFrame?
   !valid('pl',q.pl)||DW29.problem(q)||elbowIssue29(q):
   q.d<q.depth+q.t||vent&&(q.pl<q.t||!valid('pl',q.pl)||q.pl>=q.d-q.t));
 if(silent)return bad?null:q;
 $('preview').innerHTML='<p class="note">'+label+' <b>'+fmt(q[dimension])+' мм</b>'+(vent?'<br>Длина порта <b>'+fmt(q.pl,2)+' мм</b> · вытеснение '+fmt(litres,2)+' л<br>Площадь '+fmt(port(q).a/100)+' см²'+(q.bend?' · после поворота '+fmt(port(q).up)+' мм · зазор ':' · зазор сзади ')+fmt(port(q).topGap)+' мм'+(q.slot&&(q.bevelOuter||q.bevelInner)?'<br>Фасад · '+edgeName(q,'Outer')+'<br>Внутри · '+edgeName(q,'Inner'):''):'')+'</p>'+
 (bad?'<p class="bad">Размеры несовместимы. Проверьте глубину динамика, длину порта и место для выхода. Измените объём'+(vent?', сечение или частоту настройки':'')+'.</p>':'');
 if(!bad){
 if(vent){
 const model=simulate(working(q)),peakAir=Math.max(...model.rows.map(a=>a.air));
 $('preview').innerHTML+='<p>Скорость звука '+fmt(q.speed,3)+' м/с · пик потока <b class="'+(peakAir>q.airlimit?'warn':'good')+'">'+fmt(peakAir,2)+' м/с</b> при '+fmt(q.volts,2)+' В.</p>'
 }
 return q
 }
 return false
 }
 function update(){const q=solve();$('apply').disabled=!q;if(q===undefined)$('preview').innerHTML='<p>Проверьте значения полей.</p>';else if(q)$('apply').onclick=()=>{replace(q);$('dialog').close();notify('Размеры применены. Проверьте зазоры.')}}
 if(vent){
 $('optimize').onclick=()=>{
 const el=$(p.slot?(p.floor?'t_sh':'t_sw'):'t_pd'),before=el.value;
 let best=null,low=Infinity;
 for(let size=p.slot?5:10;size<=Math.min((elbowFrame?elbowFrame.H:p.floor?p.h:p.w)-2*p.t,p.slot?2000:600);size++){
 el.value=size;
 const q=solve(true);if(!q)continue;
 const {u,v}=port(q);
 if((q.side22?q.sw+3*q.t>q.w:q.floor?q.sh+3*q.t>(elbowFrame?.H??q.h):Math.min(q.px-u/2,q.w-q.px-u/2,q.py-v/2,q.h-q.py-v/2)<q.t)||clearance(q)<1)continue;
 if(port(q).topGap<(p.slot?Math.min(size,q.sh):size))continue;
 const amax=Math.max(...simulate(working(q)).rows.map(r=>r.air));
 if(amax<low){best=size;low=amax}
 if(amax<=q.airlimit)break
 }
 el.value=best||before;update();
 $('optMessage').className=best&&low<=p.airlimit?'good':'warn';
 $('optMessage').textContent=!best?'Подходящий канал не помещается. Измените объём, настройку или координаты порта.':(low>p.airlimit?'Заданный порог '+p.airlimit+' м/с недостижим. Показан вариант с наименьшей скоростью. ':'Первое сечение с шагом 1 мм, удовлетворяющее порогу. ')+(p.floor?'Подбор по высоте. ':p.slot?'Подбор по ширине, высота сохранена. ':'')+(p.bend?'Зазор после поворота не меньше высоты щели.':'Минимальный зазор сзади равен '+(p.slot?'меньшей стороне щели.':'диаметру.'))
 };
