   '<div class="c23values">'+records(a).map(([,label,x])=>'<span>'+label+' <b>'+F(x,5)+'</b></span>').join('')+'</div>';
  files();showJob();
  const programs=[...enabled].map(id=>{
   const source=data.rows.filter(r=>r.id===id&&['agent','curve'].includes(r.type)&&r.points?.length>1);
   const item=cache.get(live.finger)?.[id];
   const status=source.length?source.map(r=>r.type==='agent'?'Ответ агента':'Импорт файла').join(' / '):item?.agent?.status==='ok'?'Есть параметры, без АЧХ':'Нет исходной АЧХ';
   return {id,name:names[id],status,curves:source.map(r=>({type:r.type,notes:r.notes,stats:r.stats,points:r.points}))}
  });
  $c('coverage').innerHTML=programs.map(o=>'<p><b>'+esc(o.name)+'</b> · '+esc(o.status)+'</p>').join('')||'Выберите программы для сверки.';
  $c('package').onclick=()=>{
   const snapshot=c=>({kind:kinds[c.input.kind],speaker:c.input.name,inputs:records(c),limits:c.faults,reference:'Hz, dB, nominal passband, no peak normalization',points:c.points});
   download('IRIS-29-'+a.kind+'-compare.json',JSON.stringify({format:'iris.comparison',version:29,created:new Date().toISOString(),activeModule:live.q.duo29?.active??0,base:live.finger!==base.finger?snapshot(base):null,current:snapshot(live),programs},null,2),'application/json')
  };
  const max=data.rows.filter(o=>o.stats&&o.type==='model').sort((a,b)=>b.stats.rms-a.stats.rms)[0];
  const info=$c('explain');
  if(info)info.remove();
  if(max&&a.le>0&&(max.id==='win'||max.id==='jbl'||a.kind==='sealed')&&!live.q.tsData?.fit){
   const el=document.createElement('p');el.id='c23explain';el.className='c23muted';el.textContent=names[max.id]+' · в оценочной кривой Le выключена. Чтобы проверить вклад индуктивности, выберите «Le, мГн» и задайте 0. Условия программы смотрите в её карточке.';$c('table').after(el)
  }
 }
 function initialize(){
  editSeq++;txt('');$c('out').hidden=true;$c('base').textContent='';$c('edit').innerHTML='';base=live=null;
  try{
   const q=tab.value==='0'?copy(p):Format20.migrate(copy(examples[tab.value]));
   const solve=q=>solveModel(working(q),projectLine(q));
   base=live=context(q,tab.value==='0'?result:solve(q));
   const b=q.bp22,ports=b||q.vent&&!q.slot&&!multi20(q)&&!q.bend&&!q.fold&&!q.horn;
   const opts=[['d','Глубина, мм'],...(ports?[[b?'lf':'pl',b?'Длина спереди, мм':'Длина трубы, мм'],[b?'df':'pd',!b&&Tube29.oval(q)?'Ширина трубы, мм':'Диаметр, мм'],...(!b&&Tube29.oval(q)?[['ph29','Высота трубы, мм']]:[])]:[]),...(b?.order===6?[['lr','Длина сзади, мм'],['dr','Ø сзади, мм']]:[]),['rs','Rs, Ом'],...(!q.tsData?.fit?[['le','Le, мГн']]:[])];
   const val=k=>['df','dr','lf','lr'].includes(k)?b[k]:q[k];
   const box=$c('edit');
   box.innerHTML='<div class="c23bar"><span>Эксперимент</span><select id="c23var" aria-label="Какой параметр менять">'+opts.map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')+'</select><input id="c23range" aria-label="Изменить значение" type="range"><input id="c23value" type="number" aria-label="Значение параметра"><button id="c23reset">Вернуть исходное</button>'+(q.hp||q.lp?'<label><input type="checkbox" id="c23nof">Без фильтров</label>':'')+'</div><small id="c23delta"></small>';
   const sel=$c('var'),range=$c('range'),value=$c('value');
   function attempt(){
    txt('');const k=sel.value,n=value.valueAsNumber,from=val(k);
    const q1=copy(q);if($c('nof')?.checked)q1.hp=q1.lp=0;
    try{
     if(!fin(n)||n<+value.min||n>+value.max)throw Error('Допустимо от '+value.min+' до '+value.max+'.');
     if(k in q1&&k!=='df'&&k!=='dr'&&k!=='lf'&&k!=='lr')q1[k]=n;else q1.bp22[k]=n;
     if(q1.vent&&['d','pl'].includes(k)&&(n!==from)&&q1.pl>(q1.shape29?portGeometry(q1).localD:Dock26.length(q1))-q1.t&&!q1.bend)throw Error('Выход порта дошёл до задней стенки. Уменьшите длину или увеличьте глубину.');
     if(!b&&ports&&Tube29.oval(q)&&['ph29','pd','pl','d'].includes(k)){
       const reason=ovalIssue29(q1,q);if(reason)throw Error(reason)
     }
     if(Bell29.any(q1)){const problem=BellUI29.issue(q1);if(problem)throw Error(problem)}
     live=context(q1,solve(q1));
     const freq=b&&['dr','lr'].includes(k)?'fbRear':b||q.vent?'fb':'fc';
     const x=base.input[freq],y=live.input[freq],delta=y-x;
     $c('delta').textContent='Копия проекта · '+F(from,3)+' → '+F(n,3)+(fin(x)&&fin(y)?' · '+metrics[freq]+'  '+F(x)+' → '+F(y)+' ('+(delta>0?'+':'')+F(delta)+')':'')+(k==='le'?' · Чем выше частота, тем сильнее индуктивность препятствует току. Для сверки без Le задайте 0.':k==='rs'?' · Rs влияет на электрическое демпфирование.':k==='d'?' · Изменился чистый объём.': ' · Меняются воздушная масса и занимаемый трубой объём.');
     refresh()
    }catch(e){live=null;txt(e.message);$c('out').hidden=true;$c('delta').textContent='';$c('base').textContent='Проверьте пробное значение.'}
   }
   function reset(){
    const k=sel.value,v=val(k),rs=k==='rs'||k==='le';
    for(const el of [range,value]){el.min=rs?0:Math.min(v,Math.max(k==='d'?2*q.t+1:10,Math.floor(v*.42)));el.max=rs?Math.max(8,v):Math.max(v,Math.min(3000,Math.ceil(v*2)));el.step=rs?.01:.1;el.value=v}
   }
   reset();sel.onchange=()=>{reset();attempt()};range.oninput=()=>{value.value=range.value;attempt()};value.oninput=()=>{range.value=value.value;attempt()};if($c('nof'))$c('nof').onchange=attempt;
   $c('reset').onclick=initialize;
   $c('delta').textContent='Меняйте один параметр. Исходная кривая останется на графике, рабочий проект не изменится.';
   refresh()
  }catch(e){txt(e.message)}
 }
 tab.onchange=initialize;
 d.querySelectorAll('[data-use]').forEach(b=>b.onchange=()=>{if(b.checked)enabled.add(b.dataset.use);else enabled.delete(b.dataset.use);refresh()});
 $c('old').onclick=()=>{d.close();compareSources()};
 $c('model').onchange=e=>{state.models=e.target.checked;refresh()};
 $c('peak').onchange=e=>{state.peak=e.target.checked;plot()};
 $c('csv').onclick=()=>csv(live,data.rows);
 initialize();void poll()
}
return {open,context,sources,estimateBB,asCurve,transfer}
})();

