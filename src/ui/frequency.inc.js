// Cursor preferences are kept apart from the geometry and all solvers.
// No rounding of calculated frequencies or quantisation by the range input.
const Analysis29=(()=>{
 const keys=['manual','qw','bh','bp6','ortho'];
 const defaults={manual:null,qw:'quarter',bh:null,bp6:null,ortho:null};
 const validHz=f=>Number.isFinite(f)&&f>=10&&f<=1000;
 const en=()=>document.documentElement.lang==='en';
 const say=(ru,eng)=>en()?eng:ru;
 function clean(a){
  if(a==null)return null;
  if(typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!keys.includes(k)))throw Error('Проверьте параметры частоты анализа.');
  const s={...defaults,...a};
  if((s.manual!==null&&!validHz(s.manual))||(s.ortho!==null&&!validHz(s.ortho))||
     !['quarter','line'].includes(s.qw)||![null,'quarter','line'].includes(s.bh)||
     ![null,'front','rear'].includes(s.bp6))throw Error('Проверьте режим и диапазон частоты анализа.');
  return keys.every(k=>s[k]===defaults[k])?null:s
 }
 function state(q,r){
  const cfg=q.analysis29||defaults;
  let key='',label='',options=[],hz=null;
  if(q.ortho27)return {manual:true,current:cfg.ortho??60,label:say('Вручную','Manual'),options};
  if(q.bp22?.order===6){
   key='bp6';
   options=[['front',say('Fb спереди','Front Fb'),r?.bp22?.front?.fb],['rear',say('Fb сзади','Rear Fb'),r?.bp22?.rear?.fb]]
  }else if(q.bp22){
   hz=r?.bp22?.front?.fb;label=say('Fb спереди','Front Fb')
  }else if(q.fold){
   key=q.fold==='qw'?'qw':'bh';
   options=[['quarter',say('¼ волны','¼ wave'),r?.quarter],['line',say('1-й пик Z','1st Z peak'),r?.lineHz]]
  }else if(q.horn){
   hz=r?.hornCutoff;label=say('Срез рупора','Horn cutoff')
  }else if(q.vent&&r?.gap13?.blocked){
   hz=r.fc;label=say('Fc · закрыт','Fc · blocked')
  }else if(q.vent||q.activePR25){
   hz=r?.fb;label='Fb'
  }else{
   hz=r?.fc;label='Fc'
  }
  const picked=key?cfg[key]:null;
  if(key){
   const o=options.find(a=>a[0]===picked);
   label=o?.[1]||'';hz=o?.[2]
  }
  const possible=validHz(hz),locked=possible&&cfg.manual==null;
  return {key,picked,label,hz,options,possible,locked,current:locked?hz:cfg.manual??40}
 }
 function expandRange(){
  if(freq>+$('band').value)$('band').value=freq>500?1000:500
 }
 function sync(){
  const s=state(p,result);
  freq=s.current;
  if(s.locked)probe29=null;
  expandRange()
 }
 // Only the locked Webster profile reads two digits. This is presentation
 // precision, independent of the manual slider increment and the SI value.
 const digits=()=>result?.taper?.engine==='horn.front/1'&&state(p,result).locked?2:1;
 function paint(){
  const s=state(p,result),button=$('analysisLock29'),sel=$('analysisTarget29'),field=$('freq'),slider=$('slider');
  const label=$('analysisLabel29'),tag=$('analysisTag29'),unit=say('Гц','Hz');
  const format=(f,n)=>f.toFixed(n).replace('.',en()?'.':',');
  const places=digits(),display=f=>format(f,places)+' '+unit;
  const choose=s.key==='bp6'?say('Камера','Chamber'):say('Настройка','Target');
  const why=!s.picked&&s.key?say('Выберите частоту в списке.','Select a target from the list.'):
   Number.isFinite(s.hz)?say('Частота вне диапазона 10–1000 Гц.','Target outside the 10–1000 Hz range.'):
   say('Нет определённой частоты настройки.','No defined target frequency.');
  const hint=s.possible?
   (s.locked?say('Отключить привязку','Stop tracking'):say('Привязать частоту','Track frequency'))+' · '+s.label+' · '+display(s.hz):
   say('Ручной режим. ','Manual mode. ')+why;
  const head=say('Частота анализа','Analysis frequency');
  label.textContent=s.key?say('Анализ','Analysis'):head;
  tag.hidden=!!s.key;
  tag.textContent=s.possible?s.label:say('Вручную','Manual');
  tag.title=hint;
  button.disabled=!s.possible;
  button.setAttribute('aria-pressed',String(!!s.locked));
  button.setAttribute('aria-label',hint);
  button.title=hint;
  sel.hidden=!s.key;
  if(s.key){
   const key=JSON.stringify([s.key,en(),s.options.map(a=>validHz(a[2]))]);
   if(sel.dataset.identity!==key){
    const blank=new Option(choose,'');blank.disabled=true;
    sel.replaceChildren(blank);
    for(const [id,title,hz] of s.options){
     const o=new Option(title,id);o.disabled=!validHz(hz);sel.add(o)
    }
    sel.dataset.identity=key
   }
   for(const [i,[,title,hz]] of s.options.entries())sel.options[i+1].title=title+(validHz(hz)?' · '+display(hz):' —');
   sel.value=s.picked||'';
   sel.title=s.options.map(([,title,hz])=>title+(validHz(hz)?' · '+display(hz):' —')).join(' / ');
   sel.setAttribute('aria-label',say('Опорная частота анализа','Analysis target'))
  }
  const precision=format(freq,6)+' '+unit;
  $('freqRead29').textContent=format(freq,places);
  slider.value=Math.log10(freq/10)*500;
  slider.style.setProperty('--pc',slider.value/10+'%');
  slider.setAttribute('aria-valuetext',display(freq)+' · '+(s.locked?s.label:say('вручную','manual')));
  slider.title=precision;
  field.title=precision+' · '+say('Ввод числа отключает привязку','Enter a value for manual mode');
  field.dataset.hz=String(freq);
  Bank29.paintNetwork();
  if(s.locked||document.activeElement!==field)field.value=+freq.toFixed(digits())
 }
 function change(patch,commit=true){
  const next=clean({...p.analysis29,...patch});
  if(JSON.stringify(next)!==JSON.stringify(p.analysis29??null)){
   // Pointer capture on the chart and input events form one undo entry per gesture.
   if(!mark22)remember();
   const active=document.activeElement;
   if(active?.matches('#slider,#freq,#o27_freq'))group22=active;
   p={...p,analysis29:next};
  }
  if(commit)finish()
 }
 function finish(){
  const changed=mark22;
  syncHistory22();
  if(group22?.matches?.('#freq,#slider,#o27_freq,#graph'))group22=null;
  if(changed)backup21.later()
 }
 function refresh(){
  probe29=null;sync();updateTone();
  if(riskOn17&&sheet==='model'&&!view.resize)display()
 }
 function manual(v,expand=true,commit=true){
  if(!Number.isFinite(v))return;
  const f=clamp(Math.round(v*10)/10,10,1000);
  change({manual:f},commit);
  probe29=null;freq=f;if(expand)expandRange();updateTone();
  if(riskOn17&&sheet==='model'&&!view.resize)display()
 }
 function init(){
  const slider=$('slider'),field=$('freq');
  $('analysisLock29').onclick=()=>{
   const s=state(p,result);if(!s.possible)return;
   change({manual:s.locked?freq:null});refresh()
  };
  $('analysisTarget29').onchange=e=>{
   const s=state(p,result),v=e.target.value,t=s.options.find(a=>a[0]===v);
   if(!t||!validHz(t[2]))return;
   change({[s.key]:v,manual:null});refresh()
  };
  field.oninput=e=>{const f=e.target.valueAsNumber;if(validHz(f))manual(f,true,false)};
  field.onchange=()=>{finish();field.value=+freq.toFixed(digits())};
  field.onblur=()=>{if(mark22)finish();field.value=+freq.toFixed(digits())};
  slider.oninput=e=>manual(10*10**(+e.target.value/500),true,false);
  slider.onchange=finish;
  const arrows=e=>{
   const dir={ArrowUp:1,ArrowRight:1,ArrowLeft:-1,ArrowDown:-1,PageUp:50,PageDown:-50}[e.key];
   if(e.target===field&&!['ArrowUp','ArrowDown'].includes(e.key))return;
   if(dir==null&&!['Home','End'].includes(e.key))return;
   e.preventDefault();
   const v=e.key==='Home'?10:e.key==='End'?1000:freq+dir*(e.shiftKey?1:.1);
   manual(v);field.value=+freq.toFixed(digits())
  };
  field.onkeydown=arrows;slider.onkeydown=arrows;
  $('band').onchange=()=>{
   probe29=null;
   if(ChartR2.changeEnd())return;
   if(state(p,result).locked)expandRange();
   draw()
  };
  new MutationObserver(()=>{if(!p.ortho27)paint()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
 }
 return {init,state,clean,sync,paint,change,finish,manual,digits}
})();
