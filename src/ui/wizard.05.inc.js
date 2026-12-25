   '<nav aria-label="Шаги мастера">'+steps.map((s,i)=>'<button type="button" data-step20="'+i+'" '+(i===step?'aria-current="step"':i>step?'disabled':'')+'><span>0'+(i+1)+'</span>'+s+'</button>').join('')+'</nav>'+
   '<form novalidate><div class="iwBody">'+[first,second,third,suggest][step]()+'<div id="iwExplanation" hidden class="iwNote"></div></div>'+
   '<aside id="iwErr" role="alertdialog" aria-label="Проверка данных" hidden></aside>'+
   '<footer>'+btn('Skip','Пропустить','iwLink')+btn('Help','Нужна помощь?','iwLink')+'<span></span>'+(step?btn('Back','Назад'):'')+'<button id="iwNext" class="iwPrimary" type="submit">Далее</button></footer></form>';
  q('Close').onclick=()=>exit();
  q('Skip').onclick=()=>step===0||step===3?exit():go(step+1);
  if(step)q('Back').onclick=()=>go(step-1);
  allw('[data-step20]').forEach(b=>b.onclick=()=>go(+b.dataset.step20));
  dlg.querySelector('form').onsubmit=e=>{e.preventDefault();next()};
  const tip=document.createElement('div');tip.id='iwTip22';tip.hidden=true;tip.setAttribute('role','tooltip');dlg.append(tip);
  const dismiss=()=>{tip.hidden=true};
  for(const b of allw('[data-iw-tip]')){
   const show=e=>{
    if(e.target.closest('[data-iw-tip]')!==b)return;
    tip.textContent=b.dataset.iwTip;tip.hidden=false;
    const r=b.getBoundingClientRect(),width=tip.offsetWidth,height=tip.offsetHeight;
    tip.style.left=Math.max(8,Math.min(innerWidth-width-8,r.left))+'px';
    tip.style.top=Math.max(8,r.bottom+height+14<innerHeight?r.bottom+7:r.top-height-7)+'px'
   };
   b.onpointerover=b.onfocus=b.onclick=show;b.onpointerleave=b.onblur=dismiss
  }
  dlg.querySelector('.iwBody').onscroll=dismiss;
  dlg.onpointerdown=e=>{if(!e.target.closest('[data-iw-tip]'))dismiss()};
  q('Help').onclick=()=>{
   const pane=q('Explanation');if(!pane.hidden&&q('Share')){pane.hidden=true;return}
   const issues=step===0?ask(tKeys.concat('volts')):step===2?ask(mountKeys.concat(coneKeys)):step===3?[q('Preview').innerText]:[adviceData().msg];
   const message=['IRIS · '+steps[step],...issues,Object.entries(state.v).filter(([k,v])=>v&&k!=='name').map(([k,v])=>(defs[k]?.[0]||k)+' '+v).join(', ')].join('\n');
   pane.innerHTML='<b>Разберёмся вместе</b><p>'+['Смотрите Fs, Vas, Re и Sd в паспорте одной головки. Для Qts действует 1/Qts = 1/Qes + 1/Qms.','Наведите на шкалу или нажмите «?». Если подсказки расходятся, сравните расчёты ЗЯ и ФИ.','Начните с фланца и глубины. Для точного вытеснения откройте A–G. Профиль заполняйте целиком или пропустите.','Уберите ручную цель, попробуйте другой порт или вернитесь к размерам.'][step]+'</p><p>Для удалённой помощи скопируйте описание и отправьте его тому, кто помогает с расчётом. Ничего не отправляется автоматически.</p><textarea id="iwShare" readonly rows="3"></textarea>'+btn('Copy','Скопировать описание');
   q('Share').value=message;q('Copy').onclick=async()=>{try{await navigator.clipboard.writeText(message);q('Copy').textContent='Скопировано'}catch{q('Share').select();q('Copy').textContent='Нажмите Ctrl+C'}};
   pane.hidden=false;pane.scrollIntoView({block:'end'})
  };
  allw('[data-w]').forEach(x=>x.oninput=()=>{
   const k=x.dataset.w;state.v[k]=x.value;clearWarn();q('Explanation').hidden=true;
   if(step===0){
    showPower();
    if(!['volts','watts','rated21','name','xmax','pe'].includes(k)){
     state.kind='';if(state.tsData)state.raw={...state.tsData.raw};state.tsData=null;if(state.origin!=='Учебный пример'){state.origin='Вручную';q('Source').textContent='Ручной ввод · параметры одной головки.'}}
    signal()
   }
   if(step===2){
    if(mountKeys.includes(k)){state.dims=null;state.mount='front';state.mountRef=null}
    if(coneKeys.includes(k))state.profile=null;
    figure()
   }
   if(step===3){++epoch;lock=false;proposed=null;q('Next').disabled=false;q('Next').textContent='Пересчитать';q('Preview').textContent='Новая цель пока не применена.'}
  });
  if(!step){
   signal();
   q('Clear').onclick=()=>{state=blank();go(0)};
   q('Project').onclick=()=>loadDriver(p);
   showPower();q('Unit').onclick=switchPower;
   q('Sample').onclick=()=>openCatalog22(d=>{if(d)loadDriver(d)});
