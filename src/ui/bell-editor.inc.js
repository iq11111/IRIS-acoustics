// Validation also runs on the first read of browser storage, including
// saved variants and comparison slots, before the editor is initialised.
function bellIssue29(q){
 if(!Bell29.any(q))return '';
 const problem=Bell29.problem(q);
 if(problem)return problem;
 const why=shape29.active(q)?shape29.fit({...q}):portProblem20(q);
 if(why)return why;
 if(q.stiffeners?.some((_,i)=>braceConflict(q,i)))
   return document.documentElement.lang==='en'?'The tube intersects a brace.':'Труба пересекает ребро жёсткости.';
 return ''
}

// Tube-end controls. Keep the two radii local to the selected duct.
// Commit a valid edit as one action, never a partial number while typing.
const BellUI29=(()=>{
 const T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const fields=[['flareOut29','out'],['flareIn29','in']];
 // A page refresh can skip native change. Finalise only the focused
 // radius in capture phase, before the journal's pagehide flush.
 window.addEventListener('pagehide',()=>{
  const el=document.activeElement;
  if(fields.some(([id])=>el?.id===id))el.blur()
 },true);
 function pane(){
  return '<section id="bell29" aria-labelledby="bellTitle29"><div><b id="bellTitle29">'+T('Раструбы трубы','Tube flares')+'</b>'+
    '<button type="button" class="outline" id="bellPreset29">'+T('Оба R12','Both R12')+'</button>'+
    '<button type="button" class="outline" id="bellClear29">'+T('Убрать','Clear')+'</button></div><div>'+
    fields.map(([id,k])=>'<label for="'+id+'">'+(k==='out'?T('Снаружи','Outside'):T('Внутри','Inside'))+
     ' · R, '+T('мм','mm')+'<input type="number" step="any" min="0" max="1500" id="'+id+'" aria-describedby="bellWhy29" value="'+(p.flare29?.[k]||0)+'"></label>').join('')+
    '</div><div id="bellWhy29" role="status"></div><div id="bellProfile29"></div></section>'
 }
 function sketch(q){
  const ro=Bell29.outside(q),ri=Bell29.inside(q),d=q.pd/2,L=q.pl,co=Math.max(q.t,ro),H=d+Math.max(ro,ri)+3;
  const path='M0 '+(d+ro)+(ro?' A'+ro+' '+ro+' 0 0 1 '+ro+' '+d:'')+
   ' H'+(L-ri)+(ri?' A'+ri+' '+ri+' 0 0 1 '+L+' '+(d+ri):'')+
   ' V'+(d+ri+3)+' H'+(L-ri)+' V'+(d+3)+' H'+co+' V'+(d+ro+3)+' H0 Z';
  const k=Math.max(L/280,H/37),m=5*k;
  const wall='<path d="'+path+'" stroke="currentColor" stroke-width="'+(.82*k)+'" fill="#24a299" fill-opacity=".72"/>';
  return '<svg viewBox="'+[-m,-H-m,L+2*m,2*(H+m)].join(' ')+'" role="img" aria-label="'+
   T('Продольный разрез по ширине. Слева наружный конец.','Axial section across width. Outside is on the left.')+'">'+
   '<path d="M0 '+(-H-m)+'v'+(H+m-d-ro-3)+'h'+q.t+'V'+(-H-m)+'Z M0 '+(H+m)+'v'+(-H-m+d+ro+3)+'h'+q.t+'V'+(H+m)+'Z" fill="#c38a55"/>'+
   '<path d="M0 0 H'+L+'" fill="none" stroke="currentColor" opacity=".45" stroke-width="'+k+'" stroke-dasharray="'+(5*k)+' '+(3*k)+'"/>'+
   wall+'<g transform="scale(1 -1)">'+wall+'</g></svg>'
 }
 function sync(){
  if(!$('bell29')||p.slot||!p.vent)return;
  // A language switch redraws the plot without replacing the active editor.
  for(const [id,v] of [['bellTitle29',T('Раструбы трубы','Tube flares')],['bellPreset29',T('Оба R12','Both R12')],['bellClear29',T('Убрать','Clear')]]){
    const button=$(id);
    if(button.textContent!==v)button.textContent=v
  }
  for(const [id,k] of fields){
    const input=$(id),label=input.parentElement.firstChild;
    const caption=(k==='out'?T('Снаружи','Outside'):T('Внутри','Inside'))+' · R, '+T('мм','mm');
    if(label.data!==caption)label.data=caption;
    if(document.activeElement!==input)input.value=p.flare29?.[k]||0
  }
  $('bellClear29').disabled=!Bell29.on(p);
  const el=$('bellProfile29'),b=port({...p,ports20:null}),a=b.bell29;
  const mm=' '+T('мм','mm');
  if(!a){el.innerHTML=Bell29.on(p)?Bell29.problem(p):T('0 мм оставляет прямой торец.','0 mm keeps a straight end.');return}
  el.innerHTML=sketch(p)+'<span>'+T('Устья снаружи и внутри','Outside and inside openings')+' · '+
    [false,true].map(inner=>Tube29.text(Bell29.mouth(p,inner),n=>fmt(n,1))).join(' / ')+mm+'<br>'+
    T('Прямой участок','Straight section')+' '+fmt(a.straight,1)+mm+' · '+T('вырез','cut')+' '+Bell29.text(p,n=>fmt(n,1))+mm+
    '<br>'+T('Занимает в коробе','Inside displacement')+' '+fmt(b.dispMm3/1e6,3)+' '+T('л','L')+
    ' · '+T('Lэфф','Leff')+' '+fmt(b.leff,1)+mm+'</span>'+
    '<small>'+T('Четверть окружности на осях. Утолщённые втулки с кромкой 3 мм. Fb — оценка для малого сигнала. Шум проверяйте измерением.',
    'Quarter-round on both axes. Solid collars with a 3 mm lip. Fb is a small-signal estimate. Measure noise separately.')+'</small>'
 }
 function bind(){
  if(!$('bell29'))return;
  const error=$('bellWhy29');
  const apply=a=>{
   try{
    const flare29=Bell29.clean(a),q={...p,flare29},reason=bellIssue29(q);
    if(reason)throw Error(reason);
    if(flare29){
      const r=simulate(working(structuredClone(q)));
      if(!(r.net>0&&r.fb>0))throw Error(T('Не хватает чистого объёма.','Insufficient net volume.'))
    }
    error.textContent='';
    if(Bell29.outside(p)!==Bell29.outside(q)||Bell29.inside(p)!==Bell29.inside(q)){remember();p=q;schedule()}
   }catch(e){error.textContent=e.message}
   for(const [id,k] of fields)$(id).value=p.flare29?.[k]||0;
   sync()
  };
  for(const [id,k] of fields){
    const el=$(id);
    el.onfocus=()=>el.select();
    el.onchange=()=>apply({out:0,in:0,...p.flare29,[k]:el.valueAsNumber});
    el.onkeydown=e=>{
     if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&(e.code==='KeyS'||e.key?.toLowerCase()==='s')){
      e.preventDefault();
      if(e.repeat||e.isComposing)return;
      // Save only if this value was accepted. An earlier error can
      // still be displayed when the unchanged valid value has focus.
      const value=el.valueAsNumber;
      el.blur();
      if(value===(p.flare29?.[k]??0)){error.textContent='';$('save').click()}
      return
     }
     if(e.key==='Escape'){e.preventDefault();el.value=p.flare29?.[k]||0;el.blur()}
     if(e.key==='Enter'){e.preventDefault();el.blur()}
    }
  }
  $('bellPreset29').onclick=()=>apply({out:12,in:12});
  $('bellClear29').onclick=()=>apply(null);
  sync()
 }
 return {pane,bind,sync,issue:bellIssue29,sketch}
})();
