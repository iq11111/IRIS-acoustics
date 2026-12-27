 '<div id="tsVasHint8" hidden>Vas без единицы считается в литрах. Можно указывать л, L, м³ или m³.</div><div id="tsPaste" hidden><textarea rows="4" id="tsRaw" placeholder="Скопируйте результаты T/S из REW и вставьте сюда" aria-label="Текст параметров"></textarea><button id="tsParse" class="outline">Разобрать текст</button></div><div id="tsFileError" class="bad" role="alert"></div>'+
 '<div class="tsColumns">'+groups.map(card).join('')+'</div>'+
 '<div class="tsKeys"><span>Опора расчёта</span><span>Сверка</span><span>Расхождение</span><span>Пустые поля считаются по формулам, если хватает данных.</span></div>'+
 '<div class="tsResult"><section><h3>Свободный воздух · Ом / Гц</h3><div id="tsPlot"></div></section><section id="tsNotes" aria-live="polite"></section></div>'+
 '<details><summary>Как Ирис выбирает параметры для расчёта</summary>'+
 '<p>Использую первое доступное значение в каждой группе. Для площади приоритет у Sd, затем Dd. Для массы проверяю Mms, Cms и Vas по порядку, для механических потерь — Qms и Rms. Для электрического демпфирования беру Qes, Bℓ, Qts, Fts, КПД или Lp. Если нет Qms и Rms, нужны независимая оценка Qes и полная добротность. Потери катушки подбираю по Zmin, fmin, f3 и Le(f3), когда заданы все четыре.</p>'+
 '<p>Зелёные подписи показывают исходные поля, остальные значения служат для сверки. Оранжевый цвет означает отклонение больше 2 % или 0,5 дБ. Это порог подсветки в IRIS, точность прибора может отличаться.</p>'+
 '<p>Формулы приведены в СИ. Sd = π Dd² / 4. При ωs = 2π Fs имеем Cms = 1 / (ωs² Mms), Rms = ωs Mms / Qms и Bℓ² = ωs Mms Re / Qes. Полная добротность следует из 1/Qts = 1/Qes + 1/Qms. Fts = Fs / Qts. Для EBP используется Fs / Qes.</p>'+
 '<p>Vas = ρ c² Sd² Cms. Если заданы и Vas, и Mms или Cms, программа согласует их через эффективную плотность воздуха. Это оценка по измерениям. Если Mms и Cms неизвестны, расчёт по Vas использует стандартную плотность воздуха 1,204 кг/м³. η₀ = 4π² Fs³ Vas / (c³ Qes). Lp = 10 lg[η₀ ρ c / (2π p₀²)], p₀ = 20 мкПа. Чувствительность относится к 1 Вт на Re в полупространстве на 1 м. Это опорный уровень, а не измеренный SPL на каждой частоте.</p>'+
 '<p>f3 здесь относится к импедансу после резонанса. При наличии Zmin, fmin, f3 и Le(f3) IRIS подбирает две параллельные цепи R–L, соединённые последовательно. Вклад движения диффузора в импеданс Bℓ²/Zм рассчитывается отдельно. Одинаковые опорные точки ещё не гарантируют совпадения всей кривой или фазы. Потери в этих цепях влияют на ток, но не прибавляются к тепловой мощности на Re.</p>'+
 '<p>Значение Mms уже учитывает результат измерения. Добавочную массу оставьте в отчёте REW. Dd — эффективный диаметр излучения. Размеры фланца, выреза и магнита введите отдельно. Значение Re в REW может отличаться от показания омметра.</p>'+
 '<p><a target="_blank" rel="noopener" href="https://www.roomeqwizard.com/help/help_en-GB/html/thielesmall.html">REW · параметры и модель катушки</a> · <a target="_blank" rel="noopener" href="https://www.artalabs.hr/download/LIMP-user-manual.pdf#page=32">LIMP · формулы T/S</a></p></details>'+
 '<footer><span aria-hidden="true"></span><button id="tsBack">Назад</button><button id="tsApply" class="primary">'+(done?'В мастер':'Применить к коробу')+'</button></footer></div>');
 let fileRev169=0,state=null,coil29=structuredClone(d.coil14||null);
 const xmax29=$('ts_xmax'),getX29=()=>xmax29.value.trim()===''?0:/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(xmax29.value.trim())?Number(xmax29.value.trim().replace(',','.')):NaN;
 xmax29.oninput=update;
 $('tsXCalc29').onclick=()=>xDialog29(coil29,xmax29.value.trim(),(v,c)=>{
  coil29=c;xmax29.value=String(v).replace('.',',');update();xmax29.focus()
 });
 const avatar=document.querySelector('#iw20 .iwHead img,.brand img,#start20 img');
 if(avatar){
  const icon=avatar.cloneNode(false);icon.removeAttribute('id');icon.alt='Ирис';icon.className='tsAvatar22';
  $('modalTitle').prepend(icon)
 }
 function update(){
  fileRev169++;
  state=null;$('tsApply').disabled=true;
  if(partial29)$('tsApply').textContent='В мастер';
  const xOk=valid('xmax',getX29());
  xmax29.setAttribute('aria-invalid',String(!xOk));
  const raw={},opt={lossy:true};
  for(const k in defs){
   const el=$('ts_'+k),s=el.value.trim().replace(',','.');
   if(s)raw[k]=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)?Number(s):NaN;
   $('tsLine_'+k).className='tsLine';$('tsOut_'+k).textContent='—';
   el.setAttribute('aria-invalid',String(!!s&&!(raw[k]>=defs[k][3]&&raw[k]<=defs[k][4])))
  }
  if(!xOk){$('tsNotes').innerHTML='<p class="bad">Проверьте Xmax. Введите ход в одну сторону от 0 до 150 мм или оставьте поле пустым.</p>';$('tsPlot').replaceChildren();return}
  let a;
  try{a=TsBench.solve(raw,opt,d.speed)}catch(e){
   if(partial29&&xOk&&getX29()&&!$('tsMeter').querySelector('[aria-invalid=true]')){
    $('tsApply').textContent='В черновик мастера';$('tsApply').disabled=false
   }
   $('tsPlot').innerHTML='<p>Заполните Re, Sd или Dd, Fs, Qms, Qes и Vas. Можно использовать равнозначные измерения.</p>';
   $('tsNotes').innerHTML='<h3>Проверьте ввод</h3><p class="bad">'+esc(e.message)+'</p><p>Дробные числа можно вводить с запятой или точкой.</p>';return
  }
  const {record:t,values:v,params:r}=a;
  for(const k in defs){
   const out=$('tsOut_'+k),delta=v[k]-raw[k];
   out.textContent=format(k,v[k]);
   out.title=defs[k][5]+(Number.isFinite(delta)?' · Δ '+(delta>0?'+':'')+fmt(delta,defs[k][2]+1)+' '+defs[k][1]:'');
   if(a.used.has(k))$('tsLine_'+k).classList.add('tsUsed');
   if(a.mismatch.includes(k))$('tsLine_'+k).classList.add('tsMismatch')
  }
  $('tsPlot').innerHTML=meterPlot(a)+'<small>Модель'+(t.fit?' · пунктиром постоянная Le':' с постоянной Le')+(raw.fmin&&raw.zmin?' · точки замера':'')+'</small>';
  let note=t.fit?'Потери катушки учтены':r.le===0?'Без индуктивности':'Постоянная Le';
  const info=t.fit?'При '+fmt(raw.f3z,1)+' Гц ожидается '+fmt(Math.SQRT2*raw.zmin,3)+' Ом, модель даёт '+fmt(TsBench.free({...r,tsData:t},raw.f3z),3)+' Ом.':(opt.lossy&&!a.complete?'Для учёта потерь нужны Zmin, fmin, f3 и Le(f3).':'');
  $('tsNotes').innerHTML='<h3>'+note+' · '+Object.keys(raw).length+' из 19 полей</h3>'+
   '<p>'+info+' f3 импеданса и срез F3 короба рассчитываются отдельно.</p>'+
   '<p>'+(t.bulk&&raw.vas?'Эффективная плотность по Vas и податливости ':'Плотность воздуха ')+fmt(a.rho,4)+' кг/м³ при '+fmt(d.speed,2)+' м/с.</p>'+
   '<p>1 Вт / 1 м · <b>'+fmt(v.lp,2)+' дБ</b> &nbsp; 2,83 В / 1 м · <b>'+fmt(v.lp+20*Math.log10(2.83/Math.sqrt(r.re)),2)+' дБ</b></p>'+
   (t.warning?'<p class="warn">'+esc(t.warning)+'</p>':'');
  state=a;$('tsApply').disabled=false
 }
 function load(raw,name,isNew=true){
  if(isNew)coil29=null;
  xmax29.value=String(raw.xmax??(!isNew&&d.xmax||'')).replace('.',',');
  $('tsName').value=name;newDriver=isNew;$('tsFileError').textContent='';
  for(const k in defs)$('ts_'+k).value=raw[k]!=null?String(raw[k]).replace('.',','):'';
  $('tsPaste').hidden=true;$('tsVasHint8').hidden=true;$('tsRaw').value='';update()
 }
 // Never apply a previous reading while new input is pending or rejected.
 const pending169=()=>{
  state=null;$('tsApply').disabled=true;
  return ++fileRev169
 };
 $('tsRaw').oninput=()=>{
  if($('tsRaw').value.trim())pending169();
  else if(!$('tsFileError').textContent)update()
 };
 const parse=(s,name)=>{
  pending169();
  let raw;
  try{raw=meterText169(s)}catch(e){
   state=null;$('tsApply').disabled=true;$('tsFileError').textContent=e.message;return
  }
  if(!raw){state=null;$('tsApply').disabled=true;$('tsFileError').textContent='Не распознаны параметры T/S. Нужен отчёт REW с подписями полей.';return}
  load(raw,name)
 };
 $('tsText').onclick=()=>{$('tsVasHint8').hidden=$('tsPaste').hidden=!$('tsPaste').hidden;if(!$('tsPaste').hidden)$('tsRaw').focus()};
 $('tsParse').onclick=()=>parse($('tsRaw').value,'Мой замер · REW');
 $('tsFile').onclick=()=>$('tsRead').click();
 $('tsRead').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const id=pending169(),meter=$('tsMeter');
  const current=()=>id===fileRev169&&meter===$('tsMeter')&&meter.isConnected&&$('dialog').open;
  if(file.size>2e6){$('tsFileError').textContent='Выберите отчёт до 2 МБ.';return}
  try{
   const bytes=await file.arrayBuffer();let s=new TextDecoder().decode(bytes);
   if(s.includes('�'))s=new TextDecoder('windows-1251').decode(bytes);
   if(current())parse(s,file.name.replace(/\.[^.]+$/,'').slice(0,150))
  }catch{if(current())$('tsFileError').textContent='Не удалось прочитать файл.'}
 };
