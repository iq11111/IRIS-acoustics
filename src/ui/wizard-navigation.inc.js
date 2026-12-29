   '<nav aria-label="Шаги мастера">'+steps.map((s,i)=>'<button type="button" data-step20="'+i+'" '+(i===step?'aria-current="step"':i>step?'disabled':'')+'><span>0'+(i+1)+'</span>'+s+'</button>').join('')+'</nav>'+
   '<div id="iwFlow" role="group" aria-labelledby="iwTitle"><div class="iwBody">'+[first,second,third,suggest][step]()+'<div id="iwExplanation" hidden class="iwNote"></div></div>'+
   '<aside id="iwErr" role="alertdialog" aria-label="Проверка данных" hidden></aside>'+
   '<footer>'+btn('Skip','Пропустить','iwLink')+btn('Help','Нужна помощь?','iwLink')+'<span></span>'+(step?btn('Back','Назад'):'')+btn('Next','Далее','iwPrimary')+'</footer></div>';
  if(step===3)ChartR2.offer(q('Preview'));
  q('Close').onclick=()=>exit();
  q('Skip').onclick=()=>{
   if(step===0||step===3)return exit();
   if((step===1||step===2)&&!signalValid21())return next();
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
