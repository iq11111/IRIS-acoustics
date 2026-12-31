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
 function sketch(q,edit=false){
  const ro=Bell29.outside(q),ri=Bell29.inside(q),d=q.pd/2,L=q.pl,co=Math.max(q.t,ro),H=d+Math.max(ro,ri)+3;
  const k=Math.max(L/230,H/32),m=(edit?27:6)*k,h=H+(edit?16:6)*k;
  // The air boundary uses the quarter circles of Bell29. The outside
  // is exactly the same cubic as the rendered rings. Keep the original
  // blank distinct from the illustrative turned surface.
  let path='M0 '+(d+ro)+(ro?' A'+ro+' '+ro+' 0 0 1 '+ro+' '+d:'')+
   ' H'+(L-ri)+(ri?' A'+ri+' '+ri+' 0 0 1 '+L+' '+(d+ri):'')+' V'+(d+ri+3);
  for(const {a,b,u,v} of TubeSkin15.profile(q).reverse()){
    const dx=(b-a)/3;
    path+=u===v?' H'+a:' C'+[b-dx,d+v+3,a+dx,d+u+3,a,d+u+3].join(' ')
  }
  const blank='M0 '+(d+ro+3)+' H'+co+' V'+(d+3)+' H'+(L-ri)+' V'+(d+ri+3)+' H'+L;
  const wall='<path data-shell15="" d="'+path+' Z" stroke="currentColor" stroke-width="'+(.65*k)+'" fill="#159c95" fill-opacity=".76"/>'+
    '<path data-stock15="" d="'+blank+'" fill="none" stroke="currentColor" stroke-width="'+k+'" stroke-dasharray="'+(3*k)+' '+(2*k)+'" opacity=".75"/>';
  const grip=(key,x,r,side)=>{
    const title=key==='out'?T('Радиус снаружи','Outside radius'):T('Радиус внутри','Inside radius');
    return '<g transform="translate('+(x+side*13*k)+' '+(-d-r)+') scale('+k+')" data-radius15="'+key+'" tabindex="0" role="slider" aria-label="'+title+'" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="1500" aria-valuenow="'+r+'">'+
     '<title>'+title+' · '+r+' '+T('мм','mm')+'</title><path d="M0 0H'+(-side*13)+'" stroke="currentColor"/>'+
     '<circle r="13" fill="transparent"/><circle r="9.8" fill="'+(side<0?'#00685f':'#155983')+'" stroke="#fff" stroke-width="1.2"/>'+
     '<path d="M-3.5 -2L0 -5.5L3.5 -2 M-3.5 2L0 5.5L3.5 2" stroke="white" fill="none" stroke-width="1.8" stroke-linejoin="round"/></g>'
  };
  return '<svg viewBox="'+[-m,-h,L+2*m,2*h].join(' ')+'" role="'+(edit?'group':'img')+'" aria-label="'+
   T('Продольный разрез по ширине. Слева наружный конец.','Axial section across width. Outside is on the left.')+'">'+
   '<path d="M0 '+(-h)+'v'+(h-d-ro-3)+'h'+q.t+'V'+(-h)+'Z M0 '+h+'v'+(-h+d+ro+3)+'h'+q.t+'V'+h+'Z" fill="#c38a55"/>'+
   '<path d="M0 0 H'+L+'" fill="none" stroke="currentColor" opacity=".45" stroke-width="'+k+'" stroke-dasharray="'+(5*k)+' '+(3*k)+'"/>'+
   wall+'<g transform="scale(1 -1)">'+wall+'</g>'+(edit?grip('out',0,ro,-1)+grip('in',L,ri,1):'')+'</svg>'
 }
 function diagram(q){
   if(!(q.pd>0&&q.pl>0&&q.t>0)||![q.flare29?.out??0,q.flare29?.in??0].every(x=>Number.isFinite(x)&&x>=0&&x<=1500)||Bell29.problem(q))return '';
   return sketch(q,true)+'<small>'+T('Тяните вверх или вниз. Слева — наружный R, справа — внутренний.','Drag up or down. Left adjusts outside R, right adjusts inside R.')+'</small>'
 }
 // Capture on the stable host. Repainting the section replaces the SVG.
 // During a gesture only the two field previews and section change.
 function controls(host,get,put,commit,reset){
   let drag=null;
   function start(e){
     const target=e.target.closest('[data-radius15]');
     if(!target||drag||e.button!==0||!e.isPrimary)return;
     e.preventDefault();
     const q=get(),key=target.dataset.radius15;
     drag={id:e.pointerId,key,start:e.clientY,q,initial:q.flare29?.[key]||0};
     host.setPointerCapture(e.pointerId);host.dataset.edit15='1';
     host.tabIndex=-1;host.focus({preventScroll:true})
   }
   function move(e){
     if(!drag||e.pointerId!==drag.id)return;
     const {key,initial,start,q}=drag;
     const dy=start-e.clientY;
     const r=dy===0?initial:Math.round((initial+dy*(e.shiftKey ? .1 : 1))*10)/10;
     const a={out:0,in:0,...q.flare29,[key]:r};
     drag.value=a;
     put(key,r);
     const base={...q,t:q.t??p.t},next={...base,flare29:a};
     const why=r<0||r>1500?T('Радиус от 0 до 1500 мм.','Radius must be 0 to 1500 mm.'):Bell29.problem(next);
     host.innerHTML=sketch(why?base:next,true)+'<small>'+T('Отпустите для проверки','Release to validate')+' · R '+r+' '+T('мм','mm')+'</small>';
     if(why)host.lastElementChild.textContent=why
   }
   function end(e,accept=false){
     if(!drag||e.pointerId!==drag.id)return;
     const d=drag;
     if(accept)move(e);
     drag=null;delete host.dataset.edit15;
     if(host.hasPointerCapture(d.id))host.releasePointerCapture(d.id);
     if(accept&&d.value&&d.value[d.key]!==d.initial&&get()===d.q)commit(d.value);
     else reset()
   }
   host.onpointerdown=start;host.onpointermove=move;
   host.onpointerup=e=>end(e,true);
   host.onpointercancel=host.onlostpointercapture=e=>end(e);
   host.onkeydown=e=>{
     if(drag&&e.key==='Escape'){e.stopPropagation();end({pointerId:drag.id});return}
     const k=e.target.dataset.radius15;
     if(!k||drag||!['ArrowUp','ArrowRight','ArrowDown','ArrowLeft','Home'].includes(e.key))return;
     e.preventDefault();e.stopPropagation();
     const a={out:0,in:0,...get().flare29};
     a[k]=e.key==='Home'?0:+(a[k]+(/Up|Right/.test(e.key)?1:-1)*(e.shiftKey ? .1 : 1)).toFixed(10);
     commit(a);
     host.querySelector('[data-radius15="'+k+'"]')?.focus({preventScroll:true})
   }
 }
 function sync(){
  if(!$('bell29')||p.slot||!p.vent||$('bellProfile29').dataset.edit15)return;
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
  const active=el.contains(document.activeElement)&&document.activeElement.dataset.radius15;
  el.innerHTML=!a?(Bell29.on(p)?Bell29.problem(p):diagram(p)+T('0 мм оставляет прямой торец.','0 mm keeps a straight end.')):diagram(p)+'<span>'+T('Устья снаружи и внутри','Outside and inside openings')+' · '+
    [false,true].map(inner=>Tube29.text(Bell29.mouth(p,inner),n=>fmt(n,1))).join(' / ')+mm+'<br>'+
    T('Прямой участок','Straight section')+' '+fmt(a.straight,1)+mm+' · '+T('вырез','cut')+' '+Bell29.text(p,n=>fmt(n,1))+mm+
    '<br>'+T('Вычет по заготовке','Stock displacement')+' '+fmt(b.dispMm3/1e6,3)+' '+T('л','L')+
    ' · '+T('Lэфф','Leff')+' '+fmt(b.leff,1)+mm+'</span>'+
    '<small>'+T('По плавной оболочке ≈ ','Smooth envelope ≈ ')+fmt(TubeSkin15.shellMm3(p)/1e6,3)+T(' л. Пунктир — сплошная заготовка для вычета и проверки зазоров. Кромка 3 мм по осям. Шум проверяйте измерением.',
    ' L. Dashed stock sets displacement and clearance. 3 mm lip on both axes. Measure noise separately.')+'</small>'
  if(active)el.querySelector('[data-radius15="'+active+'"]')?.focus({preventScroll:true})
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
  controls($('bellProfile29'),()=>p,(k,r)=>$(k==='out'?'flareOut29':'flareIn29').value=r,apply,sync);
  $('bellPreset29').onclick=()=>apply({out:12,in:12});
  $('bellClear29').onclick=()=>apply(null);
  sync()
 }
 return {pane,bind,sync,issue:bellIssue29,sketch,controls,diagram}
})();
