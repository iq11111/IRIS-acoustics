  for(const k of ['wav','full'])el(k).disabled=!have||!ready||loading||exporting||!!blind;
  for(const k of ['a','b'])el(k).disabled=!ready||loading||!!blind;
  el('name').textContent=title||'Сравните звучание коробов';
  el('blind').hidden=!blind;el('abx').disabled=!!blind||!have||!held.A||!held.B||!ready;
  el('match').disabled=el('space').disabled=!!blind;
  for(const b of modes){b.setAttribute('aria-pressed',mode===b.dataset.a19&&!blind);b.disabled=!!blind}
  for(const k of ['a','b']){
   const b=el(k);b.textContent=held[k.toUpperCase()]?'Слушать '+k.toUpperCase():'Запомнить '+k.toUpperCase();
   b.title=held[k.toUpperCase()]?.title||'Зафиксировать текущий отклик';b.setAttribute('aria-pressed',!blind&&mode===k.toUpperCase());
   el('set'+k).hidden=!held[k.toUpperCase()]||!!blind;el('set'+k).disabled=!ready
  }
  if(blind){el('meta').textContent='Варианты зафиксированы до окончания теста.';el('state').textContent='Слепой тест · '+blind.playing}
  else el('state').textContent=loading?'Читаем файл…':!ready?warning||'Расчёт…':clip?.title||'Музыка с устройства';
  if(!engine.playing)tick()
 }
 for(const k of ['a','b']){
  const b=document.createElement('button');b.id='a19set'+k;b.textContent='↻ '+k.toUpperCase();b.title='Перезаписать '+k.toUpperCase()+' текущим звучанием';b.hidden=true;
  el(k).after(b);b.onclick=()=>capture(k.toUpperCase());
  el(k).onclick=()=>held[k.toUpperCase()]?select(k.toUpperCase()):capture(k.toUpperCase())
 }
 function wave(){
  const c=el('wave'),w=c.clientWidth,h=c.clientHeight;if(!w||!engine.buffer)return;
  const px=Math.min(2,window.devicePixelRatio||1);if(c.width!==Math.round(w*px)||c.height!==Math.round(h*px)){c.width=w*px;c.height=h*px}
  const a=c.getContext('2d');a.setTransform(px,0,0,px,0,0);a.clearRect(0,0,w,h);
  const x=engine.position/engine.duration*w;
  if(el('cycle').checked){a.fillStyle='#387aa65c';a.fillRect(+el('from').value*w/engine.duration,0,(+el('to').value-+el('from').value)*w/engine.duration,h)}
  for(let i=0;i<w;i+=3){const v=peaks[Math.floor(i/w*peaks.length)]||.06;a.fillStyle=i<x?'#85ebce':'#59788c';a.fillRect(i,h/2-h*v*.46,2,Math.max(1.7,h*v*.92))}
  if(trace29&&$('motion29').open&&!blind){
   for(const e of trace29.events){
    a.fillStyle=e.k?'#efaf3d':'#f86767';
    a.fillRect(w*e.a/trace29.n,e.k?h-5:0,Math.max(2,w*(e.b-e.a+1)/trace29.n),5)
   }
   a.fillStyle='#fff';a.fillRect(x-1,0,2,h)
  }
  a.fillStyle='#f7e298';a.fillRect(Math.min(x,w-2),0,2,h)
 }
 function scan(song){
  const n=1250,v=song.getChannelData(0),b=song.length/n,skip=Math.max(1,Math.floor(b/300));let max=.04;
  peaks=Array.from({length:n},(_,i)=>{let a=0;for(let j=Math.floor(i*b);j<Math.min(song.length,(i+1)*b);j+=skip)a=Math.max(a,Math.abs(v[j]));max=Math.max(max,a);return a});
  peaks=peaks.map(a=>a/max)
 }
 function tick(){
  if(!engine.buffer)return;
  el('pos').value=engine.position;
  el('time').textContent=stamp(engine.position)+' / '+stamp(engine.duration);
  wave();
  pose29();
  if(engine.playing&&!raf)raf=setTimeout(()=>{raf=0;tick()},55);
  if(!blind&&ready&&analysis&&engine.reductionDb>.05){
   el('state').textContent=(clip?.title||'')+' · защита −'+n18(engine.reductionDb)+' дБ'
  }
 }
 new ResizeObserver(wave).observe(el('timeline'));
 function stopJob(){sent++;clearTimeout(last);last=0;if(job){job.worker.terminate();URL.revokeObjectURL(job.url);job=null}}
 function fail(e){
  warning=e?.message||String(e);ready=false;analysis=null;engine.pause();note(warning,true);transport()
 }
 function apply(response){
  const spec=response.spec?{...response.spec,match:el('match').checked}:null;
  const a=engine.set(spec);clip=response;analysis=a;warning='';ready=true;
  const cutoff=f=>f?n18(f,1)+' Гц':'выкл.';
  const detail=spec?' · ФВЧ '+cutoff(spec.hp)+' · ФНЧ '+cutoff(spec.lp)+' · '+(spec.match?'подравнивание '+n18(a.matchDb)+' дБ':a.guardDb<-.001?'защита '+n18(a.guardDb)+' дБ':'равное напряжение')+(a.limited?' · ограничено':''):' · с общей задержкой';
  let msg=(mode==='A'||mode==='B'?mode+' · ':'')+response.title+detail;
  if(spec&&(spec.hp>=a.start||spec.lp>a.start))msg+=' · Верхняя граница модели '+n18(a.hi,0)+' Гц, у края есть спад.';
  if(response.fix)msg+=' · '+response.fix;
