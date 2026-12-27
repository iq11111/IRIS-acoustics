  if(saved.project){
   const v=saved.project,chk=checkInputs(a,v);
   act.check=chk;act.notes.push(...v.notes||[]);
   if(!chk.changes.length&&a.simple)add('file','из файла',v,null,['Файл '+saved.filename+'. Проверьте неполные условия.']);
   else act.notes.push('Показатели файла оставлены в карточке. Сравнение как одного проекта отключено.')
  }
  if(saved.curve)add('curve','импорт',{},saved.curve,['АЧХ из '+saved.curvename+'. Условия указаны пользователем, проверить соответствие по двум столбцам нельзя.']);
  if(saved.agent){
   if(saved.agent.status==='ok')add('agent','ответ агента',saved.agent.metrics,saved.agent.points?.map(z=>[z.f,z.db]),[saved.agent.source]);
   else act.notes.push('Агент · '+saved.agent.source)
  }
  if(!a.simple)act.notes.push(...c.faults);
  if(a.simple&&state.models)try{
   const v=id==='bass'?estimateBB(c):adapter.estimate(a);if(!v&&id==='win')act.notes.push('Для оценки и WPR требуется пустой короб с γ = 1 и допустимыми параметрами камер и труб.');
   if(v){
    const pts=v.db?c.points.map(([f])=>[f,v.db(f)]).filter(z=>fin(z[1])):null;
    const m=flat(v),ok=Object.keys(metrics).some(k=>fin(m[k]))||pts?.length;
    if(ok)add('model','оценка',v,pts,v.notes);
    else act.notes.push(...v.notes||[])
   }
  }catch(e){act.notes.push(e.message)}
  if(!rows.some(z=>z.id===id))add('empty','нет данных',{},null,[])
 }
 return {rows,actions}
}
function valuesTable(rows,c){
 const m=Object.keys(metrics).filter(k=>rows.some(o=>fin(o.values[k])));
 const delta=x=>(x>0?'+':'')+F(x);
 function cell(o,k){
  const v=o.values[k],base=rows[0].values[k],n=k==='qtc'?3:2;
  if(!fin(v))return '<td>—</td>';
  const d=fin(base)&&o.id!=='iris'?v-base:null;
  return '<td>'+F(v,n)+(d==null?'':'<small>'+delta(d)+'</small>')+'</td>'
 }
 return '<div class="c23scroll"><table><thead><tr><th>Источник</th>'+m.map(k=>'<th>'+(k==='fb'&&c.q.bp22?'Fb спереди, Гц':metrics[k])+'</th>').join('')+'<th>СКО, дБ</th><th>Макс. |Δ|</th></tr></thead><tbody>'+rows.map(o=>{
  const st=o.stats,w=st?.worst;
  return '<tr class="t23'+o.type+'"><td><span style="border-color:'+sourceColors[o.id]+'">'+esc(o.title)+'</span></td>'+m.map(k=>cell(o,k)).join('')+'<td>'+(st?F(st.rms)+'<small>'+st.n+' точек</small>':'—')+'</td><td>'+(st?F(Math.abs(w[2]-w[1]))+' дБ<small>'+F(w[0],1)+' Гц</small>':'—')+'</td></tr>'
 }).join('')+'</tbody></table></div>'
}
function csv(c,rows){
 const fs=[...new Set(rows.flatMap(o=>o.points?.map(r=>r[0])||[]))].filter(f=>f>=10&&f<=c.hi).sort((a,b)=>a-b);
 const vals=rows.filter(o=>o.points?.length);
 const line=r=>r.join(';'),num=x=>fin(x)?x.toFixed(5).replace('.',','):'';
 const s=[line(['Гц',...vals.map(o=>o.title+' (дБ)')]),...fs.map(f=>line([num(f),...vals.map(o=>num(['curve','cursor','agent'].includes(o.type)?o.points.find(v=>v[0]===f)?.[1]:sample(o.points,f)))]))];
 download('IRIS-26-сравнение.csv','\uFEFF'+s.join('\r\n'),'text/csv;charset=utf-8')
}


function open(){
 const d=lab18('Сравнение расчётов','IRIS @IRIS_VERSION@ · без изменений проекта',
 '<div class="c23bar"><select id="c23case" aria-label="Исходный проект"><option value="0">Текущий проект</option><option value="4">Контроль БП‑4</option><option value="6">Контроль БП‑6</option></select>'+
 Object.entries(names).map(([k,n])=>'<label><input type="checkbox" data-use="'+k+'" '+(enabled.has(k)?'checked':'')+'>'+n+'</label>').join('')+
 '<label><input type="checkbox" id="c23model" '+(state.models?'checked':'')+'>Оценки IRIS</label><button id="c23old">Примеры и файлы</button></div>'+
 '<div id="c23base"></div><div id="c23edit"></div><div id="c23error" role="status"></div><section id="c23out">'+
 '<div id="c23fault"></div><div class="c23bar"><b>Нормированная АЧХ</b><label><input type="checkbox" id="c23peak" '+(state.peak?'checked':'')+'>Совместить пики</label><button id="c23csv">Скачать CSV</button></div>'+
 '<div id="c23graph"></div><div id="c23table"></div><p class="c23muted">Δ = выбранный источник минус IRIS. В таблице и CSV уровни исходные. Штриховые линии программ рассчитаны в IRIS. СКО и максимум даны для общих частот. Прочерк означает отсутствие данных.</p>'+
 '<div id="c23agent"></div><details id="c23protocol"><summary>Протокол сверки · исходные АЧХ</summary>  <p>Проверяйте сначала БП‑6, затем БП‑4, ЗЯ и ФИ. Сверьте входные данные и единицы, измените один параметр, повторите импорт для нового варианта. Для остальных оформлений используйте собственные кривые при одинаковой схеме.</p>  <div id="c23coverage"></div><div class="c23bar"><button id="c23package">Скачать протокол JSON</button></div>  <p class="c23muted">В файл войдут настройки сравнения и доступные кривые. Оценочные модели и старые отсчёты курсора исключены. Открытие файла программы само по себе не подтверждает её запуск.</p></details><div id="c23files"></div><details id="c23math"><summary>Условия, источники и ограничения</summary><div id="c23method"></div></details></section>');
 d.id='c23';const $c=k=>d.querySelector('#c23'+k),tab=$c('case'),err=$c('error');
 let base=null,live=null,data=null,req=0,editSeq=0;
 const num=x=>F(x,3),txt=msg=>{err.textContent=msg||'';err.hidden=!msg};
 const on=(selector,fn)=>d.querySelectorAll(selector).forEach(b=>b.onclick=()=>fn(b));
 const notes=list=>list.filter(Boolean).map(s=>'<p>'+esc(String(s))+'</p>').join('');
 function files(){
  const target=$c('files'),a=live.input,bag=cache.get(live.finger)||{},ext={bass:'bb6',jbl:'bds',win:'wpr'},opened=Array.from(target.querySelectorAll('details[open]')).map(v=>v.dataset.id);
  target.innerHTML=[...enabled].map(id=>{
   const act=data.actions[id],v=bag[id]?.project,m=flat(v),has=bag[id]?.project||bag[id]?.curve;
   const fn=act.file?.name||'',suffix=fn.split('.').at(-1).toLowerCase();
   const label=suffix==='wpr'?'Проект WPR':suffix==='bb6'?'Проект BB6':'Параметры TXT';
   const watch=watchers[id],chk=act.check,mode=chk?.changes?.length?'Разные входы':v?'Файл загружен':bag[id]?.curve?'Своя кривая':'';
   const info=v?'<b>'+esc(bag[id].filename)+'</b>'+notes([kinds[v.kind]+' · '+Object.entries(metrics).filter(([k])=>fin(m[k])).map(([k,n])=>n+' = '+num(m[k])).join(' · '),chk.changes.length?'IRIS → файл. '+chk.changes.join(' • '):'Считанные входные параметры совпали в пределах округления.',chk.missing.length?'В файле не сверены '+chk.missing.join(', '):'']):'';
   return '<details data-id="'+id+'" '+(opened.includes(id)?'open':'')+'><summary>'+names[id]+(mode?' · '+mode:'')+'</summary><div class="c23bar">'+
    (a.simple?'<button data-out="'+id+'">'+label+'</button>':'')+'<button data-load="'+id+'">Читать .'+ext[id]+'</button>'+(typeof window.showOpenFilePicker==='function'?'<button data-watch="'+id+'">'+(watch?'Отключить связь':'Связать файл')+'</button>':'')+'<button data-curve="'+id+'">Читать АЧХ</button>'+(has?'<button data-remove="'+id+'">Убрать импорт</button>':'')+'</div>'+
    (watch?'<p>'+esc('Связь · '+watch.handle.name+' · обновляется при сохранении в программе.')+'</p>':'')+info+notes([...new Set(act.notes)])+notes([...new Set(data.rows.filter(r=>r.id===id).flatMap(r=>r.notes))].filter(x=>!act.notes.includes(x)))+
    '<p class="c23muted">Для «Читать АЧХ» выберите CSV, TXT или FRD с двумя столбцами в Гц и нормированных дБ. Используйте тот же проект. Колонки разделите табуляцией, пробелом или точкой с запятой. Абсолютный SPL и фазу не подмешивайте. В Edge и Chrome кнопка «Связать файл» читает выбранный проект при его изменении, пока окно сравнения открыто. Записи в файл нет. В памяти остаются данные 12 последних вариантов до перезагрузки.</p></details>'
  }).join('');
  on('[data-out]',b=>{
   const id=b.dataset.out,file=data.actions[id].file;
   if(file)download(file.name,file.text,'application/octet-stream');
   else download('IRIS-'+id+'-'+a.kind+'.txt','\uFEFF'+card(a,id),'text/plain;charset=utf-8');
  });
  on('[data-watch]',async b=>{
   const id=b.dataset.watch;
   if(watchers[id]){delete watchers[id];refresh();return}
   try{
    const [handle]=await window.showOpenFilePicker({multiple:false,excludeAcceptAllOption:true,types:[{description:names[id],accept:{'application/octet-stream':['.'+ext[id]]}}]});
    if(!d.open)return;
    if(!handle.name.toLowerCase().endsWith('.'+ext[id]))throw Error('Проверьте расширение проекта.');
    watchers[id]={handle,tag:'',busy:false};await syncFiles()
   }catch(e){if(e.name!=='AbortError')txt(e.message)}
  });
  on('[data-remove]',b=>{delete watchers[b.dataset.remove];const x=bag[b.dataset.remove];delete x.curve;delete x.project;delete x.curvename;delete x.filename;txt('');refresh()});
  on('[data-load],[data-curve]',b=>{
   const curve=!!b.dataset.curve,id=b.dataset.curve||b.dataset.load,which=live,el=document.createElement('input');
   el.type='file';el.accept=curve?'.txt,.csv,.frd':'.'+ext[id];
   el.onchange=async()=>{
    const f=el.files[0];if(!f)return;
    try{
     if(!curve&&!f.name.toLowerCase().endsWith('.'+ext[id]))throw Error('Для этой программы нужен файл .'+ext[id]);
     if(f.size>4000000||!f.size)throw Error('Нужен непустой файл до 4 МБ.');
     const bytes=await f.arrayBuffer();if(which!==live||!d.open)return;
     let s=new TextDecoder().decode(bytes);if(s.includes('�'))s=new TextDecoder('windows-1251').decode(bytes);
     const patch=curve?{curve:asCurve(s),curvename:f.name}:{project:adapters[id].read(s),filename:f.name};
     if(curve&&!patch.curve.some(([f])=>f>=10&&f<=live.hi))throw Error('В таблице нет точек в расчётной полосе.');
     if(!curve)delete watchers[id];const prev=bag[id]||{};
     if(curve&&prev.project&&checkInputs(a,prev.project).changes.length)throw Error('Файл программы отличается. Уберите его перед загрузкой подтверждённой АЧХ.');
     if(!curve&&checkInputs(a,patch.project).changes.length){delete prev.curve;delete prev.curvename}
     memo(which)[id]={...prev,...patch};txt('');refresh()
    }catch(e){txt(e.message);err.scrollIntoView({block:'nearest'})}
   };el.click()
  })
 }
 const watchers={};
 async function syncFiles(){
  for(const [id,w] of Object.entries(watchers)){
   if(!live||w.busy||!enabled.has(id)||!d.open||document.hidden)continue;
   w.busy=true;
   try{
    const f=await w.handle.getFile(),tag=f.lastModified+'.'+f.size;
    if(!f.size||f.size>4000000)throw Error('Нужен непустой файл проекта до 4 МБ.');
    if(tag===w.tag)continue;
    const bytes=await f.arrayBuffer();
    let s=new TextDecoder().decode(bytes);if(s.includes('�'))s=new TextDecoder('windows-1251').decode(bytes);
    if(w!==watchers[id]||!live||!d.open)continue;
    const project=adapters[id].read(s);
    for(const bag of cache.values())if(bag[id]?.linked){delete bag[id].project;delete bag[id].linked}
    w.tag=tag;w.parsed=project;
    txt('');refresh()
   }catch(e){
    if(w!==watchers[id])continue;
    delete watchers[id];
    for(const bag of cache.values())if(bag[id]?.linked){delete bag[id].project;delete bag[id].linked}
    txt('Связь с '+names[id]+' прервана. '+e.message);refresh()
   }finally{w.busy=false}
  }
 }
 const watchTimer=setInterval(syncFiles,2200);d.addEventListener('close',()=>clearInterval(watchTimer),{once:true});
 function showJob(){
  const box=$c('agent'),j=state.job;
  const peer=bridge19.enabled;
  const same=j&&live?.finger===j.finger;
  const pending=j?j.programs.filter(k=>!j.seen.includes(k)):[];
  box.innerHTML='<div class="c23bar"><b>Пересчёт в программах</b>'+
   (peer?'<button id="c23send" '+(live?.input.simple&&enabled.size&&!j?'':'disabled')+'>Передать агенту</button>'+(j?'<button id="c23stop">Снять задание</button>':''):'<span>Локальный HTML · без агента</span>')+'</div>'+
   (j?'<p>'+(same?'':'Задание относится к другому варианту. Результаты отделены. ')+(pending.length?'Ожидается ответ · '+pending.map(k=>names[k]).join(', '):'Ответы получены. Откройте карточки источников для подробностей.')+'</p>':'')+
   '<p>'+(peer?'Агенту передаются только численные параметры и выбранные программы. Запросите у подключённого агента выполнение задания через iris_compare_next. Ответы добавятся автоматически.':'Для запуска нужен комплект MCP, подключённый агент с управлением Windows и установленные программы. Откройте IRIS через iris_open_editor. В автономном файле доступны оценки, перенос параметров и чтение результатов.')+'</p>';
  if($c('send'))$c('send').onclick=async e=>{
   e.currentTarget.disabled=true;const c=live,programs=[...enabled];
   try{const x=await bridge19.api('compare',{programs,input:transfer(c.input)});
    state.job={id:x.job,programs,finger:c.finger,seen:[]};
    for(const k of programs)if(memo(c)[k])delete memo(c)[k].agent;
    if(d.open){txt('');refresh();showJob()}
   }catch(e){txt(e.message);showJob()}
  };
  if($c('stop'))$c('stop').onclick=async()=>{
   try{await bridge19.api('compare/cancel',{job:j.id});if(state.job===j)state.job=null;showJob()}catch(e){txt(e.message)}
  }
 }
 async function poll(){
  const j=state.job;
  if(!j||req||!d.open||j.seen.length===j.programs.length)return;req++;
  try{
   const r=await bridge19.api('compare');if(state.job!==j||!d.open)return;
   if(r.job!==j.id){state.job=null;showJob();txt('Задание заменено или снято в другом окне.');return}
   let dirty=false;
   for(const k of j.programs)if(r.reports?.[k]&&!j.seen.includes(k)){
    const bag=memo(j);bag[k]={...bag[k],agent:r.reports[k]};j.seen.push(k);dirty=true
   }
   if(dirty)refresh()
  }catch(e){txt('MCP · '+e.message)}finally{req--}
 }
 const loop=bridge19.enabled?setInterval(poll,2300):null;d.addEventListener('close',()=>{clearInterval(loop);editSeq++},{once:true});
 function plot(){graph($c('graph'),data.rows,state.peak,state)}
 function refresh(){
  if(!live||!d.open)return;
  const a=live.input;
  for(const [id,w] of Object.entries(watchers)){
   if(!w.parsed)continue;
   const bag=memo(live),obj=bag[id]??={};
   if(w.parsed!==obj.project){delete obj.curve;delete obj.curvename}
   Object.assign(obj,{project:w.parsed,filename:w.handle.name,linked:true})
  }
  data=sources(live,base);$c('out').hidden=false;
  $c('base').innerHTML='<b>'+esc(kinds[a.kind])+'</b> · '+esc(a.name)+' · '+(a.front?'Перед '+num(a.front.net)+' л · Тыл '+num(a.rear.net)+' л':'Vb '+num(a.net)+' л')+' · Rs '+num(a.rs)+' Ом'+(tab.value!=='0'?' · Контрольный пример':'');
  $c('fault').innerHTML=notes(live.faults);
  plot();$c('table').innerHTML=valuesTable(data.rows,live);
