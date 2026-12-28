  if(!blind)note(msg,!!(a.limited||response.fix));
  el('meta').textContent='Оценка · '+(spec?'модель без дополнительного спада '+n18(a.lo,0)+'–'+n18(a.start,0)+' Гц, плавное затухание к '+n18(a.lowEdge,0)+' и '+n18(a.hi,0)+' Гц · уровень баса '+n18(a.bassDb)+' → '+n18(a.bassOutDb)+' дБ · ':'')+'задержка фильтра '+n18(a.delay*1000,0)+' мс · WAV с текущей громкостью до 10 минут · до 220 МБ и 20 минут на входе.';
  transport()
 }
 function recompute(){
  last=0;
  if(blind||loading)return;
  try{
   if(held[mode]||mode==='dry'){stopJob();apply(held[mode]||listenSource19('dry'));return}
   if(hearState27&&mode==='live'){stopJob();apply(hearSource27());return}
   const env=el('space').value;
   if(env==='no'){stopJob();apply(listenSource19(mode));return}
/*@iris:room*/   const x=listenRoom19(env);
   if(x.key===tag&&room){stopJob();apply(listenSource19(mode,room));return}
   if(job?.key===x.key)return;
   stopJob();const rev=sent;
   const url=URL.createObjectURL(new Blob([$('waveCode14').textContent],{type:'text/javascript'})),worker=new Worker(url);job={url,worker,key:x.key};
   warning='Считаем комнату…';note('Считаем отклик комнаты. Пока звучит предыдущий вариант.');ready=false;transport();if(engine.playing)btn.disabled=false;
   worker.onerror=e=>{if(rev===sent){stopJob();fail(Error(e.message||'Ошибка решателя комнаты'))}};
   worker.onmessage=e=>{
    if(rev!==sent)return;stopJob();
    if(e.data.error)return fail(Error(e.data.error));
    try{
     const y=e.data.furnished;
     if(!y?.rows?.length)throw Error('Не получен расчёт комнаты.');
     tag=x.key;room={rows:y.rows,limitHz:y.limitHz,caption:x.caption,align:x.align};recompute()
    }catch(err){fail(err)}
   };
   worker.postMessage(x.job)
/*@iris:end*/  }catch(e){stopJob();fail(e)}
 }
 let recent=0;
 updateMusic19=immediate=>{
  syncLive25();
  const exp=root.querySelector('[data-a19="hr"]');exp.hidden=!p.horn18;
  if(blind||loading||(!engine.buffer&&el('panel').hidden))return;
  if(!immediate&&(held[mode]||mode==='dry'))return;
  if(mode==='hr'&&!p.horn18)mode='live';
  if(immediate){clearTimeout(last);recompute();return}
  if(!last)last=setTimeout(()=>{recent=performance.now();recompute()},Math.max(0,(hearState27?65:p.activePR25?60:95)-(performance.now()-recent)))
 };
 
 let previous27=null;
 hearBridge27={
  root,
  start(host){
   stopJob();
   const anchor=document.createComment('IRIS player');
   root.before(anchor);
   previous27={anchor,mode,blind,space:el('space').value,match:el('match').checked,panel:!el('panel').hidden,more:!el('more').hidden};
   if(blind)engine.pause();
   blind=null;mode='live';el('space').value='no';el('match').checked=false;
   el('more').hidden=true;el('settings').setAttribute('aria-pressed','false');
   host.append(root);open(true)
  },
  refresh(){
   if(mode==='live')updateMusic19(!hearState27.x)
  },
  stop(){
   engine.pause();stopJob();
   const old=previous27;previous27=null;
   old.anchor.replaceWith(root);
   mode=held[old.mode]||!['A','B'].includes(old.mode)?old.mode:'live';
   el('space').value=old.space;el('match').checked=old.match;
   el('more').hidden=!old.more;el('settings').setAttribute('aria-pressed',String(old.more));
   open(old.panel);
   if(!old.panel)updateMusic19(true);
   if(old.blind&&held.A&&held.B&&engine.buffer){blind=old.blind;audition(blind.playing)}
   transport()
  }
 };
 function select(k){if(blind)return;mode=k;updateMusic19(true)}
 for(const b of modes)b.onclick=()=>select(b.dataset.a19);
 el('match').onchange=()=>updateMusic19(true);
 el('space').onchange=()=>{if(held[mode]&&el('space').value!==held[mode].where)mode='live';updateMusic19(true)};
 /*@iris:room*/el('room').onclick=()=>openRoom18();/*@iris:end*/el('lt').onclick=openLT18;el('hr').onclick=openHorn18;
 el('raw').onclick=()=>select(mode==='dry'?'live':'dry');
 function capture(k){
  if(!ready||!clip||blind)return;
  held[k]={...clip,where:held[mode]?.where??el('space').value};rounds=0;wins=0;transport();note(k+' сохранён · '+clip.title+'. Выберите другой вариант или измените проект.')
 }
 function audition(k){
  if(!blind)return;
  blind.playing=k;
  try{
   const h=held[k==='X'?blind.x:k];engine.set(h.spec?{...h.spec,match:blind.match}:null);
   for(const v of ['A','B','X'])el('ref'+v).setAttribute('aria-pressed',k===v);
   note('Сейчас звучит '+k+'. При ответе учитывайте весь фрагмент.');transport()
  }catch(e){endTest();fail(e)}
 }
 function trial(){
  blind={x:(crypto.getRandomValues(new Uint8Array(1))[0]&1)?'A':'B',match:el('match').checked,playing:'X'};
  audition('X')
 }
 function endTest(){blind=null;select('live')}
 function answer(k){
  if(!blind)return;
  const x=blind.x;rounds++;if(x===k)wins++;
  el('score').textContent='Был '+x+' · верно '+wins+' из '+rounds;trial()
 }
 el('abx').onclick=()=>{
  if(!held.A||!held.B)return;
  if(JSON.stringify(held.A.spec)===JSON.stringify(held.B.spec))return note('В A и B одинаковые характеристики. Перезапишите один вариант.',true);
  rounds=0;wins=0;el('score').textContent='0 из 0';trial()
 };
 el('stoptest').onclick=endTest;
 for(const k of ['A','B','X'])el('ref'+k).onclick=()=>audition(k);
 for(const k of ['A','B'])el('is'+k).onclick=()=>answer(k);
 function wire(){engine.volume(+el('vol').value/100);engine.onended=()=>{transport();tick()} }
 wire();
 el('vol').oninput=e=>{engine.volume(+e.target.value/100);el('vol').title=e.target.value+' %'};
 btn.onclick=async()=>{stopSlow29();try{if(engine.playing)engine.pause();else await engine.play();transport();tick()}catch(e){note('Не удалось воспроизвести. '+e.message,true)}};
 el('pos').oninput=e=>{stopSlow29();engine.seek(+e.target.value);tick()};
 el('lo').onclick=()=>{el('from').value=engine.position.toFixed(3);loop()};
 el('hi').onclick=()=>{el('to').value=Math.min(engine.position,engine.duration).toFixed(4);loop()};
 function loop(){
  try{if(el('cycle').checked)engine.loop(+el('from').value,+el('to').value);else engine.loop();tick()}
  catch(e){el('cycle').checked=false;engine.loop();note(e.message,true)}
 }
 for(const k of ['from','to','cycle'])el(k).onchange=loop;
 async function load(file,name){
  if(!file||loading||blind||exporting)return;
  stopJob();engine.pause();loading=true;open(true);transport();note('Декодирование на устройстве…');
  try{
   const data=await engine.load(file);userTrack29=!name;scan(data);title=name||file.name;
   el('cycle').checked=false;el('from').value=0;el('to').value=engine.duration;el('pos').max=engine.duration;
   loading=false;updateMusic19(true);tick()
  }catch(e){loading=false;transport();note(e.message,true)}
 }
 el('file').onchange=e=>{const f=e.target.files[0];e.target.value='';load(f)};
