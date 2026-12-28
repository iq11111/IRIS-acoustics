let updateMusic19=()=>{},openMusic19=()=>{};
let hearBridge27=null,hearState27=null;

// A decimated, overlap-discard complex transfer from normalized source samples
// to signed millimetres and m/s. No audio output or generated source material.
function physical29(){
 let cfg,N,H,L,D,h,rate,filters,out,events,last,peak;
 function fft(r,i,inverse){
  const n=r.length;
  for(let a=1,j=0;a<n;a++){
   let step=n>>1;for(;j&step;step>>=1)j^=step;j^=step;
   if(a<j){const u=r[a],v=i[a];r[a]=r[j];r[j]=u;i[a]=i[j];i[j]=v}
  }
  for(let len=2;len<=n;len*=2){
   const angle=(inverse?2:-2)*Math.PI/len,c=Math.cos(angle),s=Math.sin(angle);
   for(let p=0;p<n;p+=len){
    let u=1,v=0;
    for(let k=p;k<p+len/2;k++){
     const j=k+len/2,x=r[j]*u-i[j]*v,y=r[j]*v+i[j]*u;
     r[j]=r[k]-x;i[j]=i[k]-y;r[k]+=x;i[k]+=y;
     const t=u*c-v*s;v=u*s+v*c;u=t
    }
   }
  }
  if(inverse)for(let k=0;k<n;k++){r[k]/=n;i[k]/=n}
 }
 function table(ch){
  const r=new Float64Array(N),i=new Float64Array(N),a=cfg.rows;
  const ramp=t=>.5-.5*Math.cos(Math.PI*t);
  for(let k=1,j=0;k<N/2;k++){
   const f=k*rate/N;if(f<=cfg.lowEdge)continue;if(f>=cfg.hi||f>a.at(-1)[0])break;
   while(j+2<a.length&&a[j+1][0]<f)j++;
   const t=(f-a[j][0])/(a[j+1][0]-a[j][0]),at=q=>a[j][q]*(1-t)+a[j+1][q]*t;
   const g=cfg.ratio*(f<cfg.lo?ramp((f-cfg.lowEdge)/(cfg.lo-cfg.lowEdge)):f>cfg.start?ramp((cfg.hi-f)/(cfg.hi-cfg.start)):1);
   r[N-k]=r[k]=g*at(1+2*ch);
   i[k]=g*at(2+2*ch);i[N-k]=-i[k]
  }
  return {r,i}
 }
 function mark(k,idx,value,ch){
  const v=Math.abs(value);
  if(v>peak[k].v)peak[k]={v,idx,ch,value};
  const lim=k?cfg.air:cfg.xmax;
  if(!(lim>0&&v>lim))return;
  let e=last[k];
  if(!e||idx-e.b>Math.max(1,.08*rate)){
   e=last[k]={k,a:idx,b:idx,idx,v,ch,value};events.push(e)
  }else{
   e.b=idx;
   if(v>e.v)Object.assign(e,{idx,v,ch,value})
  }
 }
 function block({at,left,right}){
  const r=new Float64Array(N),i=new Float64Array(N);
  // Centred Blackman antialias FIR (same coefficients as AudioDSP19). The
  // calling code includes zero padding outside the source file on both ends.
  for(let k=0;k<N;k++){
   let v=0;
   for(let j=0,p=k*D;j<h.length;j++,p++)v+=h[j]*(right?.length?(left[p]+right[p])*.5:left[p]);
   r[k]=v
  }
  fft(r,i,false);
  const x=new Float64Array(N),y=new Float64Array(N);
  for(let ch=0;ch<filters.length;ch++){
   const z=filters[ch];
   for(let k=0;k<N;k++){x[k]=r[k]*z.r[k]-i[k]*z.i[k];y[k]=r[k]*z.i[k]+i[k]*z.r[k]}
   fft(x,y,true);
   const length=Math.min(H,L-at);out[ch].set(x.subarray(N/4,N/4+length),at)
  }
  const end=Math.min(L,at+H);
  for(let idx=at;idx<end;idx++){
   mark(0,idx,out[0][idx],0);
   for(let ch=1;ch<out.length;ch++)mark(1,idx,out[ch][idx],ch)
  }
  if(end<L)request(end);
  else postMessage({out,rate,events,peak,n:L},out.map(v=>v.buffer))
 }
 function request(at){postMessage({at,offset:(at-N/4)*D-(h.length-1)/2,count:(N-1)*D+h.length,n:L})}
 self.onmessage=({data})=>{
  try{
   if(data.rows){
    cfg=data;N=16384;H=N/2;D=cfg.D;h=cfg.h;rate=cfg.sr/D;L=Math.ceil(cfg.length/D);
    const count=(cfg.rows[0].length-1)/2;
    filters=Array.from({length:count},(_,i)=>table(i));out=filters.map(()=>new Float32Array(L));
    events=[];last=[null,null];peak=[{v:0,idx:0,ch:0},{v:0,idx:0,ch:1}];request(0)
   }else block(data)
  }catch(e){postMessage({error:e.message||String(e)})}
 }
}

function setupMusic19(){
 const el=k=>$('a19'+k),root=$('iris19'),toggle=$('listen19'),btn=el('play'),modes=all('[data-a19]');
 let engine=new AudioDSP19(),mode='live',clip=null,held={},blind=null,ready=false,loading=false,exporting=false,title='',sent=0,last=0,analysis=null,job=null,/*@iris:room*/room=null,tag='',/*@iris:end*/raf=0,peaks=[],tagged=null,warning='',rounds=0,wins=0;

 let trace29=null,workerLive29=null,url29=null,lastBuffer29=null,solved29=null,slowFrame29=0,timer29=0,userTrack29=false,active29=false,animated29=0;
 const deck29=$('motion29'),run29=$('run29'),slow29=$('slow29'),status29=$('summary29'),events29=$('events29'),cal29=$('cal29');
 const time29=t=>Math.floor(t/60)+':'+(t%60).toFixed(3).padStart(6,'0').replace('.',',');
 const level29=()=>/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(cal29.value.trim())?Number(cal29.value.trim().replace(',','.')):NaN;
 const allowed29=()=>!blind&&!loading&&mode==='live'&&engine.buffer&&userTrack29&&ready&&result?.rows?.length&&!hearState27&&!p.ortho27;
 function arrow29(g,o,d,v){
  if(!Number.isFinite(v)||Math.abs(v)<.025||!o?.every(Number.isFinite)||!d?.every(Number.isFinite))return;
  const x=d[0]-o[0],y=d[1]-o[1],h=Math.hypot(x,y),length=Math.max(9,Math.min(54,10+Math.abs(v)*1.6));
  const color=v>0?'#62f1d2':'#ffb862';
  g.save();g.translate(...o);
  g.lineJoin=g.lineCap='round';
  if(h<2){
   g.beginPath();g.arc(0,0,Math.min(15,length*.35),0,2*Math.PI);
   g.lineWidth=2;g.strokeStyle=color;g.stroke();g.font='bold 14px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.fillText(v>0?'•':'×',0,0)
  }else{
   g.rotate(Math.atan2(y,x));if(v<0){g.translate(length,0);g.rotate(Math.PI)}
   for(let j=-1;j<2;j++){
    const t=j*6,l=length-(j?3:0);
    g.beginPath();g.moveTo(0,t);g.lineTo(l,t);g.moveTo(l-4,t-2.7);g.lineTo(l,t);g.lineTo(l-4,t+2.7);
    g.strokeStyle='#092033bc';g.lineWidth=3.5;g.stroke();g.strokeStyle=color;g.lineWidth=1.7;g.stroke()
   }
  }
  g.restore()
 }
 function paint29(frame){
  if(!frame&&!window.irisMotion29)return;
  window.irisMotion29=frame;
  scene.flowRepaint17?.();foldedScene.flowRepaint29?.()
 }
 function pose29(){
  if(animated29)cancelAnimationFrame(animated29);animated29=0;
  if(!trace29||!deck29.open||el('panel').hidden||!allowed29()||solved29!==result){
   $('motionRead29').textContent='';paint29(null);return
  }
  const t=engine.position,at=Math.max(0,Math.min(trace29.n-1,t*trace29.rate)),i=Math.floor(at),j=Math.min(i+1,trace29.n-1),k=at-i;
  const [x,...air]=trace29.out.map(a=>a[i]+(a[j]-a[i])*k);
  const channel=air.reduce((a,v,b)=>Math.abs(v)>Math.abs(air[a])?b:a,0);
  $('motionRead29').textContent=time29(t)+' · '+fmt(x,2)+' мм'+(air.length?' · '+(air.length>1?'№ '+(channel+1)+' · ':'')+fmt(air[channel],2)+' м/с':'');
  paint29({x,air,arrow:arrow29});
  if(engine.playing) animated29=requestAnimationFrame(pose29)
 }
 function stopSlow29(){
  if(slowFrame29)cancelAnimationFrame(slowFrame29);
  slowFrame29=0;slow29.textContent='Замедлить ×20'
 }
 function clearWorker29(){
  if(workerLive29)workerLive29.terminate();
  if(url29)URL.revokeObjectURL(url29);
  workerLive29=url29=null;
  run29.textContent='Рассчитать'
 }
 function cancel29(){
  clearTimeout(timer29);timer29=0;stopSlow29();clearWorker29();trace29=null;solved29=null;
  slow29.disabled=true;events29.replaceChildren();$('motion29info').textContent='';pose29();wave()
 }
 function refreshMotion29(){
  const allowed=allowed29(),file=engine.buffer;
  $('mouth29').hidden=Bell29.any(p)||Tube29.has(p)||!p.vent||!!p.slot||!!p.bp22||!!p.fold||!!p.horn||!!multi20(p);
  deck29.hidden=!!blind||!!hearState27;
  if(file!==lastBuffer29){lastBuffer29=file;active29=false;cancel29()}
  if(!allowed){
   if(solved29||timer29)cancel29();
   run29.disabled=true;
   status29.textContent=!file||!userTrack29?'Откройте свою запись. Расчёт выполняется на устройстве.':mode!=='live'?'Выберите «Текущий короб».':p.ortho27?'Для АС Носова пока нет комплексного расчёта хода по записи.':'Дождитесь расчёта модели короба.';
   return
  }
  run29.disabled=false;
  if(solved29!==result){
   if(solved29)cancel29();
   status29.textContent='Укажите калибровку или примите напряжение из проекта за полный уровень. В проекте '+fmt(p.volts,2)+' В RMS.';
   if(active29&&deck29.open&&!el('panel').hidden&&!timer29){
    status29.textContent='Модель изменилась. Пересчитываю…';
    timer29=setTimeout(()=>{timer29=0;if(allowed29()&&active29)startMotion29()},580)
   }
  }
 }
 function eventsView29(){
  const {events,peak,n,rate,out}=trace29;
  const channel=k=>k===0?'Ход':p.bp22?(k===1?'Передняя':'Задняя'):out.length>2?'Порт '+k:p.fold||p.horn?'Устье':'Порт';
  const unit=k=>k?' м/с':' мм';
  const lines=['Пик хода '+fmt(peak[0].v,2)+' мм'+(p.xmax>0?' при Xmax '+fmt(p.xmax,2)+' мм':' · задайте Xmax для проверки')];
  if(out.length>1)lines.push('пик скорости '+fmt(peak[1].v,2)+' м/с при пороге '+fmt(p.airlimit,1)+' м/с');
  lines.push('участков риска '+events.length);
  status29.textContent=lines.join(' · ')+'.';
  let limit=0;events.sort((a,b)=>a.idx-b.idx);
  const move=idx=>{
   if(!trace29)return;
   stopSlow29();engine.pause();el('cycle').checked=false;engine.loop();engine.seek(idx/rate);transport();tick()
  };
  const page=()=>{
   const stop=Math.min(events.length,limit+80);
   for(;limit<stop;limit++){
    const e=events[limit],button=document.createElement('button');button.type='button';
    button.dataset.alert=e.k?'v':'x';button.textContent=time29(e.idx/rate)+' · '+channel(e.ch)+' '+fmt(e.value,2)+unit(e.k);
    button.title=(e.k?'Риск шума по скорости':'Превышение Xmax')+' · '+time29(e.a/rate)+' – '+time29(e.b/rate)+' · перейти к пику';
    button.onclick=()=>move(e.idx);events29.append(button)
   }
   if(limit<events.length){
    const more=document.createElement('button');more.type='button';more.textContent='Ещё метки';
    more.onclick=()=>{more.remove();page()};events29.append(more)
   }
  };
  page()
 }
 function rowsMotion29(current29=result){
  // exc and air are one-sided peak values at the project's sine RMS voltage.
  // Multiply by full-scale/project RMS exactly once. Displacement is v/(jω).
  const polar=(m,a)=>[m*Math.cos(a),m*Math.sin(a)];
  const rows=current29.rows.map(row=>{
   if(row.state22&&p.bp22){
    const phase=u=>Math.atan2(u[1],u[0]),b=row.state22;
    return [row.f,...polar(row.exc,phase(b.v)-Math.PI/2),...polar(row.airF,phase(b.Uf)),...(p.bp22.order===6?polar(row.airR,phase(b.Ur)):[])]
   }
   const a=[row.f,...polar(row.exc,row.xArg29)];
   for(const [j,ph] of (row.uArg29||[]).entries()){
    const peak=row.portPeaks?Math.max(row.portPeaks[j],row.gapPeaks?.[j]||0):row.air;
    a.push(...polar(peak,ph))
   }
   return a
  });
  if(rows.length<2||rows.some(a=>a.length!==rows[0].length||!a.every(Number.isFinite)))throw Error('Для этой модели пока нет фазовых данных о ходе и потоке.');
  return rows
 }
 function startMotion29(){
  if(!allowed29())return;
  const volts=level29();
  if(!(volts>=.01&&volts<=500)){status29.textContent='Укажите напряжение от 0,01 до 500 В RMS или выберите «Из сигнала».';cal29.focus();return}
  cancel29();active29=true;solved29=result;
  const file=engine.buffer;
  const failed=msg=>{active29=false;cancel29();status29.textContent=msg};
  try{
   const {D,h,lo,hi,start,lowEdge}=analysis;
   let measuredResult=result,scope='',flare=1;
   if(!$('mouth29').hidden){
    const readRadius=k=>{
     const v=$(k).value.trim();
     if(!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(v))throw Error('Введите радиусы в миллиметрах. Для прямой трубы укажите нули.');
     const n=Number(v.replace(',','.'));
     if(!(n>=0&&n<=Math.min(p.pd/2,p.pl/2)))throw Error('Радиус ограничен половиной диаметра и половиной длины трубы.');
     return n
    };
    const a=readRadius('inR29'),b=readRadius('outR29');
    if(a||b){
     const q=working(p,cooling),end=endRadius29(q,{bevelInner:a,bevelOuter:b});
     if(!(end>=0))throw Error('Для этой трубы модель раструбов вышла за пределы применимости. Уменьшите радиусы.');
     measuredResult=simulate({...q,end});flare=(p.pd/(p.pd+2*b))**2;
     scope='Проба раструба '+fmt(a,1)+' / '+fmt(b,1)+' мм · Fb '+fmt(measuredResult.fb,1)+' Гц. '
    }
   }
   const cfg={rows:rowsMotion29(measuredResult),ratio:volts/p.volts,sr:file.sampleRate,length:file.length,
    D,h,lo,hi,start,lowEdge,xmax:p.xmax||0,air:p.airlimit};
   if(!(D>0&&h?.length&&hi>lo&&cfg.ratio>0))throw Error('Недостаточно данных. Проверьте проект и напряжение.');
   let info='Калибровка '+fmt(volts,2)+' В RMS · расчётная полоса '+fmt(lowEdge,0)+'–'+fmt(hi,0)+' Гц, с плавным спадом на краях. Шаг оценки '+fmt(1000*D/file.sampleRate,3)+' мс. Показан расчёт исходного файла целиком, без повторного запуска на границе петли.';
   if(p.vent){
    const g=portGeometry(p);
    if(g.mouthOuter>0&&(p.slot||g.bell29&&!multi20(p)))flare=g.a/g.mouthOuter;
    if(Bell29.any(p))info+=' Использован профиль раструбов проекта.';
    info+=' Сравнивается локальная скорость с учётом сечения и зазора.'+
     (g.bend?' Учтён поворот.':'')+(g.ribCount||g.fin18?' Учтены перегородки.':'')+
     (g.bevelInner||g.bevelOuter?' Кромки учтены в акустической модели.':'')+
     ' Порог скорости задаётся в проекте. Изменение радиуса влияет на инерцию потока. Нелинейный срыв и уровень шума не моделируются.'
   }
   $('motion29info').textContent=info;
   url29=URL.createObjectURL(new Blob(['('+physical29.toString()+')()'],{type:'text/javascript'}));
   const w=workerLive29=new Worker(url29);
   status29.textContent='Рассчитываю ход и поток…';run29.textContent='Остановить';
   w.onerror=()=>{if(workerLive29===w)failed('Не удалось запустить расчёт. Проверьте доступность локальных обработчиков браузера.')};
   w.onmessage=({data})=>{
    if(w!==workerLive29)return;
    if(file!==engine.buffer||solved29!==result||!allowed29()){cancel29();refreshMotion29();return}
    if(data.error){failed(data.error);return}
    if(data.out){
     clearWorker29();trace29=data;eventsView29();
     if(scope)status29.textContent=scope+status29.textContent;
     if(flare<1&&data.out.length===2){
      const ratios=measuredResult.rows.filter(r=>r.air>1e-8).map(r=>(r.airMean||r.air)/r.air),meanRatio=Math.max(...ratios);
      if(meanRatio>0&&meanRatio-Math.min(...ratios)<.001)status29.textContent+=' На выходе около '+fmt(data.peak[1].v*meanRatio*flare,2)+' м/с по площади устья.'
     }
     slow29.disabled=false;tick();return
    }
    const {at,offset,count,n}=data;
    const piece=c=>{
     const src=file.getChannelData(c),a=new Float32Array(count);
     a.set(src.subarray(Math.max(0,offset),Math.min(src.length,offset+count)),Math.max(0,-offset));return a
    };
    const left=piece(0),right=file.numberOfChannels>1?piece(1):null;
    w.postMessage({at,left,right},right?[left.buffer,right.buffer]:[left.buffer]);
    status29.textContent='Рассчитываю ход и поток · '+Math.floor(at/n*100)+' %'
   };
   w.postMessage(cfg)
  }catch(e){failed(e.message)}
 }
 run29.onclick=()=>{if(workerLive29){active29=false;cancel29();status29.textContent='Расчёт остановлен.'}else startMotion29()};
 cal29.oninput=()=>{active29=false;cancel29();refreshMotion29()};
 $('inR29').oninput=$('outR29').oninput=cal29.oninput;
 $('projectU29').onclick=()=>{cal29.value=String(p.volts).replace('.',',');cal29.oninput()};
 deck29.ontoggle=()=>{stopSlow29();refreshMotion29();pose29();wave()};
 slow29.onclick=()=>{
  if(slowFrame29){stopSlow29();return}
  if(!trace29||!allowed29())return;
  engine.pause();el('cycle').checked=false;engine.loop();transport();
  const t=performance.now(),from=engine.position;
  slow29.textContent='Стоп ×20';
  const advance=now=>{
   if(!trace29||!allowed29()||engine.playing||!deck29.open){stopSlow29();return}
   const x=from+(now-t)/20000;engine.seek(x);tick();
   if(x>=engine.duration)stopSlow29();else slowFrame29=requestAnimationFrame(advance)
  };
  slowFrame29=requestAnimationFrame(advance)
 };

 bindMass25($('pi25_player'));
 playPr25=()=>{if(blind)return notify('Завершите слепой тест для перехода к текущему коробу.');mode='live';openMusic19()};
 $('pi25_return').onclick=()=>select('live');
 function syncLive25(){
  $('pi25_player').disabled=!!blind||mode!=='live'||loading||exporting;
  $('pi25_return').hidden=mode==='live'||!!blind;
  const option=el('space').querySelector('option[value=no]');if(option)option.textContent=p.activePR25?'Проект · '+fmt(p.dist,2)+' м · '+fmt(p.angle,0)+'°':'На оси · 1 м';
 }
 const nameOf=k=>k==='A'||k==='B'?held[k]?.title:modes.find(b=>b.dataset.a19===k)?.textContent;
 const note=(s='',warn=false)=>{el('info').textContent=s;el('info').classList.toggle('warning',warn)};
 const stamp=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0');
 function open(on=true){
  el('panel').hidden=!on;toggle.setAttribute('aria-expanded',on);root.classList.toggle('active19',on||!!engine.buffer);
  if(on){updateMusic19(true);wave()}else{stopSlow29();pose29()}
 }
 openMusic19=()=>{document.body.classList.add('listening20');open();root.scrollIntoView({block:'start',behavior:'smooth'})};
 toggle.onclick=()=>open(el('panel').hidden);
 el('settings').onclick=()=>{el('more').hidden=!el('more').hidden;el('settings').setAttribute('aria-pressed',!el('more').hidden)};
 root.addEventListener('keydown',e=>e.stopPropagation());
 function transport(){
  syncLive25();
  const have=!!engine.buffer;
  refreshMotion29();
  btn.textContent=engine.playing?'Ⅱ':'▶';btn.setAttribute('aria-label',engine.playing?'Пауза':'Воспроизвести');btn.disabled=loading||!have||(!ready&&!engine.playing);
  el('timeline').hidden=el('time').hidden=!have;el('raw').hidden=!have||!!blind;
  el('raw').textContent=mode==='dry'?'К коробу':'Оригинал';el('raw').disabled=loading;
  root.classList.toggle('loaded19',have);root.classList.toggle('active19',have||!el('panel').hidden);
  for(const k of ['cycle','lo','hi','from','to','remove'])el(k).disabled=!have||loading||exporting;
