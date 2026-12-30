   '<nav aria-label="Шаги мастера">'+steps.map((s,i)=>'<button type="button" data-step20="'+i+'" '+(i===step?'aria-current="step"':i>step?'disabled':'')+'><span>0'+(i+1)+'</span>'+s+'</button>').join('')+'</nav>'+
   '<div id="iwFlow" role="group" aria-labelledby="iwTitle"><div class="iwBody">'+[first,second,third,suggest][step]()+'<div id="iwExplanation" hidden class="iwNote"></div><div class="iwLine">'+btn('SaveDraft','Сохранить черновик JSON','iwLink')+
   (!step?btn('OpenDraft','Открыть черновик','iwLink')+'<input type="file" id="iwDraftFile" accept=".json,application/json" hidden>':'')+
   '</div><p id="iwDraftStatus" role="status"></p></div>'+
   '<aside id="iwErr" role="alertdialog" aria-label="Проверка данных" hidden></aside>'+
   '<footer>'+(step===0?btn('Later','Заполнить позже','iwLink'):btn('Skip',step===2?'Пропустить размеры':step===1?'Далее с выбранным оформлением':'Закрыть мастер','iwLink'))+btn('Help','Нужна помощь?','iwLink')+'<span></span>'+(step?btn('Back','Назад'):'')+btn('Next','Далее','iwPrimary')+'</footer></div>';
  if(step===3)ChartR2.offer(q('Preview'));
  q('Close').onclick=()=>exit();
  q('SaveDraft').onclick=()=>{
   const text=JSON.stringify({schema:WizardDraftR8.schema,step,state},null,2);
   if(new Blob([text]).size>WizardDraftR8.maxBytes){q('DraftStatus').textContent='Черновик превышает 4 МБ.';return}
   download('IRIS-wizard-draft.json',text,'application/json');
   q('DraftStatus').textContent='Черновик сохранён. Продолжите через «Открыть черновик».'
  };
  if(!step){
   q('Later').onclick=()=>{state.planOnly=physicsIssues().length>0;go(1)};
   q('OpenDraft').onclick=()=>q('DraftFile').click();
   q('DraftFile').onchange=async e=>{
    const f=e.target.files[0],stamp=epoch;e.target.value='';if(!f)return;
    try{
     if(f.size>WizardDraftR8.maxBytes)throw Error('Черновик превышает 4 МБ.');
     const loaded=WizardDraftR8.read(JSON.parse(await f.text()));
     if(epoch!==stamp)return;
     state=loaded.state;go(loaded.step)
    }catch(err){if(epoch===stamp)q('DraftStatus').textContent=err.message}
   }
  }else q('Skip').onclick=()=>{
   if(step===3)return exit();
   if(!signalValid21()&&!state.planOnly)return next();
   go(step+1)
  };
  if(step)q('Back').onclick=()=>go(step-1);
  allw('[data-step20]').forEach(b=>b.onclick=()=>go(+b.dataset.step20));
  // Step changes are local. Embedded viewers can disable form submission.
  const forward=q('Next');
  forward.onclick=next;
  q('Flow').onkeydown=e=>{
   if(e.key!=='Enter'||e.isComposing||e.defaultPrevented||!e.target.matches('input[data-w]'))return;
   e.preventDefault();
   if(!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey)forward.click()
  };
