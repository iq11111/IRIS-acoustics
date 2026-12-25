 function thumb27(on){
  const button=$('thumb27'),wrap=$('preview24');
  button.hidden=!wrap.firstElementChild;
  wrap.hidden=button.hidden||!on;
  button.setAttribute('aria-expanded',String(!wrap.hidden));
  button.textContent=wrap.hidden?'Показать миниатюру':'Скрыть миниатюру'
 }
 function clearThumb27(){$('litres27')?.remove();$('preview24').replaceChildren();thumb27(false)}
 async function start(file){
   stop();$('raw24').value='';clearThumb27();$('parseHints24').textContent='';
   const j=job={preview:$('preview24'),show27:()=>{if(active()&&job===j)thumb27(true)},say:t=>{if(active()&&job===j)$('status24').textContent=t}};
   check();j.say('Открываю снимок…');
   try{
    const res=await Promise.race([recognize24(file,j),new Promise((_,no)=>{j.fail=no;j.timer=setTimeout(()=>no(Error('Истекло время ожидания. Попробуйте ещё раз или вставьте текст.')),100000)})]);
    if(j!==job||!active())return;
    stop();$('raw24').value=(res?.text||'').slice(0,60000);read($('raw24').value,res?.confidence,res?.note)
   }catch(e){if(j===job&&active()){
    const a=j.partial;stop();
    const why=e instanceof Error&&e.name==='Error'?e.message:'Сбой при чтении изображения или загрузке модуля.';
    if(a?.n){$('raw24').value=a.text;read(a.text,a.confidence,[a.note,'Сохранены данные первого чтения.',why].filter(Boolean).join(' '))}
    else{$('status24').textContent=why+' Повторите попытку, вставьте текст или введите данные вручную.';$('rawBox24').open=true;check()}
   }}
 }
 function paste(e){
   if(!active()||!scan)return;
   const f=Array.from(e.clipboardData?.files||[]).find(x=>x.type.startsWith('image/'));
   if(f){e.preventDefault();start(f);return}
   if(e.target.closest?.('input,textarea'))return;
   const t=e.clipboardData?.getData('text/plain');if(t){e.preventDefault();stop();clearThumb27();$('raw24').value=t.slice(0,60000);read(t)}
 }
 dialog.addEventListener('close',leave);
 if(scan){
  const drop=$('drop24'),picker=$('pic24');dialog.addEventListener('paste',paste);$('thumb27').onclick=()=>thumb27($('preview24').hidden);
  host.ondragover=e=>{e.preventDefault();drop.classList.add('over24')};
  host.ondragleave=()=>drop.classList.remove('over24');
  host.ondrop=e=>{e.preventDefault();drop.classList.remove('over24');const f=e.dataTransfer.files[0];if(f)start(f)};
  drop.onclick=()=>picker.click();picker.onchange=()=>{const f=picker.files[0];if(f)start(f);picker.value=''};
  $('read24').onclick=()=>{stop();read($('raw24').value)};drop.focus()
