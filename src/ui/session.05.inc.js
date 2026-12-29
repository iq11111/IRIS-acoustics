 '<div class="i18grid c19layout"><section class="i18card"><h3>Условия установки</h3><div id="c19Form"></div><div class="i18row"><button id="c19Search" class="i18primary">Подобрать варианты</button><button id="c19Stop" hidden>Остановить</button><button id="c19Input">Условия JSON</button></div></section>'+
 '<section><div id="c19Status" role="status" class="i18note"></div><div id="c19Choices"></div><div id="c19Result" hidden>'+
 '<div id="c19Map"></div><div id="c19Numbers" class="i18kv"></div><div class="i18row"><button class="i18primary" id="c19Apply">Открыть в 3D</button><button id="c19JSON">Проект JSON</button><button id="c19CSV">Детали CSV</button><button id="c19SVG">Чертёж SVG</button></div>'+
 '<p id="c19Stamp" class="i18warn"></p><details class="i18card"><summary>Ведомость деталей</summary><div id="c19Parts"></div></details>'+
 '<details class="i18card"><summary>Акустическая сверка выбранного варианта</summary><p>Укажите первый максимум входного акустического импеданса линии для этой геометрии, диапазон допуска и источник. Пик электрического импеданса динамика может находиться на другой частоте.</p>'+
 '<div class="i18ctrl"><label>Частота, Гц<input id="c19Val" type="number" step=".1"></label><label>Допуск, Гц<input id="c19Tol" type="number" step=".1"></label><label>Источник<input type="text" id="c19Origin" maxlength="700"></label><button id="c19Check">Сверить</button></div></details>'+
 '<div id="c19Why" class="i18note"></div></div></section></div>'+
 '<details class="i18card"><summary>Как выбрать вариант и что проверить при установке</summary><p>Подбор сравнивает прямоугольные ЧВ с параллельными перегородками по наименьшему расчётному уровню в полосе в 1 м на оси. На первом месте варианты с первым максимумом входного импеданса линии в пределах ±10 % цели. Ориентир c/4L может отличаться от резонанса модели. Вход ограничивается заданными напряжением, Xmax, Pe и скоростью в устье. Это лучший найденный вариант из испытанной сетки размеров.</p><p>Салон автомобиля меняет АЧХ. Здесь габариты задают ограничения для установки. Для прогноза в салоне используйте «Среда» и замер поправки. Проверьте проход через дверь, наклон спинки, крепление, доступ к запаске и свободное место перед диффузором. Размеры деталей чистовые. Задайте пропил при раскладке на листе.</p></details></div>');
 const e=id=>d.querySelector('#c19'+id),reply=(s,w=false)=>{e('Status').className=w?'i18warn':'i18note';e('Status').textContent=s};
 const copy=o=>JSON.parse(JSON.stringify(o));
 let worker=null,url=null,data=null,items=[],selected=-1,params=null,report=null,source='',total=0,localRev=L.latest?.revision??-1,peerBusy=false,draftRev=-1;
 const labels={name:'Модель',fs:'Fs, Гц',qes:'Qes',qms:'Qms',vas:'Vas, л',re:'Re, Ом',sd:'Sd, см²',le:'Le, мГн',xmax:'Xmax, мм',pe:'Pe, Вт',diam:'Фланец Ø, мм',cut:'Вырез Ø, мм',flange:'Фланец, мм',depth:'Глубина, мм',disp:'Вытеснение, л',ventDia:'Керн Ø, мм',ventMin:'Зазор керна, мм',width:'Между арками',height:'Высота',accessDepth:'До крышки',sideGap:'Сбоку',topGap:'Сверху',frontGap:'Перед фасадом',rearGap:'Сзади',mouthGap:'У устья',source:'Источник данных',verified:'Сверил по своим замерам',t:'Стенка, мм',kerf:'Пропил, мм',goal:'Цель, Гц',low:'От, Гц',high:'До, Гц',volts:'Вход, В RMS',airlimit:'Устье, м/с',loss:'Потери, дБ/м',hp:'ФВЧ, Гц',lp:'ФНЧ, Гц',rs:'Цепь, Ом',speed:'Звук, м/с'};
 function fields(scope,defs){
  return '<div class="c19fields">'+Object.entries(defs.properties).filter(([k,s])=>s.type!=='object').map(([k,s])=>{
   const type=s.type==='number'?'number':s.type==='boolean'?'checkbox':'text';
   let title=labels[k]||s.description;if(scope==='vehicle'&&k==='depth')title='Глубина пола';if(k==='flange')title='Толщина, мм';
   const field='<input id="c19_'+scope+'_'+k+'" data-qscope="'+scope+'" data-qfield="'+k+'" type="'+type+'" '+(type==='number'?'step="any" min="'+s.minimum+'" max="'+s.maximum+'"':type==='text'?'maxlength="'+s.maxLength+'"':'')+'>';
   return '<label title="'+esc(s.description)+'" class="'+(type==='number'?'':'wide')+'">'+(type==='checkbox'?field+title:title+field)+'</label>'
  }).join('')+'</div>'
 }
 e('Form').innerHTML='<div class="i18note">Багажник в мм. «До крышки» — глубина, свободная при полном открытии подпола, с учётом траектории.</div>'+fields('vehicle',schema.properties.vehicle)+
 '<details><summary id="c19Head">Динамик</summary>'+fields('driver',schema.properties.driver)+'</details><details open><summary>Конструкция и сигнал</summary>'+fields('main',schema)+'</details>';
 const controls=[...e('Form').querySelectorAll('input')];
 function fill(input){
  for(const c of controls){
   const {qscope:s,qfield:k}=c.dataset,v=(s==='main'?input:input[s])?.[k];
   if(c.type==='checkbox')c.checked=v===true;else c.value=v??(s==='main'?schema:schema.properties[s]).properties[k].default??''
  }
  e('Head').textContent='Динамик · '+(input.driver?.name||'укажите параметры');
 }
 function gather(){
  const o={driver:{},vehicle:{}};
  for(const c of controls){
   const {qscope:s,qfield:k}=c.dataset;
   if(c.validity.badInput||!c.validity.valid){if(c.closest('details'))c.closest('details').open=true;c.reportValidity();throw Error('Проверьте поле «'+labels[k]+'».')}
   if(c.type!=='checkbox'&&!c.value.trim())continue;
   (s==='main'?o:o[s])[k]=c.type==='checkbox'?c.checked:c.type==='number'?c.valueAsNumber:c.value.trim()
  }
  return QW19.clean(o)
 }
 function clear(){
  worker?.terminate();worker=null;e('Stop').hidden=true;e('Search').disabled=false;
  items=[];params=null;report=null;selected=-1;
  e('Choices').replaceChildren();e('Result').hidden=true;e('Send').disabled=true
 }
 function changed(c){
  if(c?.type!=='checkbox'&&c?.dataset?.qscope&&c.dataset.qscope!=='main')e('_'+c.dataset.qscope+'_verified').checked=false;
  clear();reply('Условия изменены. Повторите подбор.');qwDraft19=null
 }
 e('Form').oninput=v=>changed(v.target);
 function check(q,input){
  const rep=QW19.report(input,q);
  if(!rep.ok)throw Error(rep.issues.join(' '));
  return rep
 }
 function map(v,q,f){
  const w=v.width,h=v.depth,k=Math.min(470/w,195/h),ox=(540-k*w)/2,oy=28;
  function rect(x,y,a,b,col,l){return '<rect x="'+(ox+k*x)+'" y="'+(oy+k*y)+'" width="'+(k*a)+'" height="'+(k*b)+'" rx="3" fill="'+col+'" stroke="'+l+'"/>'}
  const text=(x,y,s)=>'<text text-anchor="middle" x="'+x+'" y="'+y+'">'+esc(s)+'</text>';
  const y=v.rearGap??10,m=ox+k*(f.left+q.w/2);
  return '<svg viewBox="0 0 540 252" role="img" aria-label="Установка между арками, вид сверху">'+rect(0,0,w,h,'#233d4d','#52707f')+
   rect(0,v.accessDepth,w,Math.max(0,h-v.accessDepth),'#875324','#ffc079')+rect(f.left,y,q.w,q.d,'#126868','#68d6c6')+
   text(270,17,'Между арками '+n18(w)+' мм')+text(m,oy+k*(y+q.d/2),n18(q.w)+' × '+n18(q.d)+' мм')+
   text(270,242,'Запас до зоны подпола '+n18(f.access)+' мм')+
   '<path d="M'+ox+' '+(oy+k*v.accessDepth)+'h'+w*k+'" stroke="#ffc476" stroke-dasharray="4 3"/></svg>'
 }
 function show(q,input,index,origin){
  const rep=check(q,input),m=rep.metrics,f=rep.fit,v=input.vehicle;
  data=copy(input);selected=index;source=origin;params={...q,qw19:{input:data}};report=rep;
  for(const b of e('Choices').querySelectorAll('button'))b.setAttribute('aria-pressed',+b.dataset.index===index);
  e('Result').hidden=false;e('Send').disabled=!active||index<0||origin!=='search';
  e('Map').innerHTML=map(v,q,f);
  e('Numbers').innerHTML=[
   ['Внешние размеры, мм',[q.w,q.h,q.d].map(x=>n18(x)).join(' × ')],['Чистый объём',n18(m.net)+' л'],['Канал · '+m.lanes+' ход.',n18(m.lengthMm/1000,3)+' м'],['Пик линии / ¼ волны',n18(m.lineHz)+' / '+n18(m.quarter)+' Гц'],['Полоса · мин / макс',n18(m.minSpl)+' / '+n18(m.maxSpl)+' дБ'],['Ограничение · '+m.limiter,n18(m.volts)+' В RMS'],['Ход и скорость',n18(m.exc)+' мм · '+n18(m.air)+' м/с'],['Мощность на клеммах',n18(m.power)+' Вт'],['До керна',n18(f.pole)+' мм'],['Устье '+(f.mouthSide==='right'?'справа':'слева'),n18(f.mouthGap)+' мм'],['Слева и справа',n18(f.left)+' / '+n18(f.right)+' мм'],['Запас сверху',n18(f.top)+' мм']
  ].map(([k,v])=>'<div>'+esc(k)+'<b>'+esc(v)+'</b></div>').join('');
  e('Stamp').textContent=[rep.stamp,...rep.blocked].join(' ');
  e('Why').textContent=rep.warnings.join(' ');e('Parts').innerHTML='<table><tr><th>Деталь</th><th>мм</th><th>шт.</th></tr>'+rep.parts.map(a=>'<tr><td>'+esc(a.name)+'</td><td>'+n18(a.a)+' × '+n18(a.b)+'</td><td>'+n18(a.qty)+'</td></tr>').join('')+'</table>';
  for(const [id,k] of [['Val','lineHz'],['Tol','toleranceHz'],['Origin','source']])e(id).value=data.validation?.[k]??'';
  reply((origin==='search'?'Проверено вариантов · '+total+' · выбор '+(index+1)+' из '+items.length:origin==='agent'?'Черновик от агента':'Проверка геометрии редактора')+' · '+data.driver.name+' · '+(v.name||'ваш багажник'));
  qwDraft19={data,params,index,origin,total,items,rev:origin==='agent'?draftRev:-1}
 }
 function choices(){
  e('Choices').innerHTML=items.map((x,j)=>'<button data-index="'+j+'"><b>'+(j+1)+'</b><span>'+n18(x.params.w)+' × '+n18(x.params.h)+' × '+n18(x.params.d)+' мм</span><span>'+n18(x.metrics.lineHz)+' Гц</span><strong>'+n18(x.metrics.minSpl)+' дБ</strong></button>').join('');
  for(const b of e('Choices').querySelectorAll('button'))b.onclick=()=>{
   const i=+b.dataset.index;try{show(items[i].params,items[i].params.qw19.input,i,'search')}catch(err){reply(err.message,true)}
  }
 }
 function search(example){
  clear();let input;
  try{
   if(example)fill(sample);
   input=gather();reply('Строим каналы и сравниваем отклики…');e('Search').disabled=true;e('Stop').hidden=false;
   if(!url)url=URL.createObjectURL(new Blob([$('qwWorker19').textContent],{type:'text/javascript'}));
   const run=worker=new Worker(url);
   run.onerror=err=>{if(worker===run){clear();reply(err.message||'Не удалось запустить подбор.',true)}};
   run.onmessage=ev=>{
    if(worker!==run||!d.open)return;
    const r=ev.data.result;clear();
    try{
     if(ev.data.error||!r?.ok||!r.candidates?.length)throw Error(ev.data.error||r?.issues?.join(' ')||'Нет подходящих вариантов.');
     items=r.candidates;total=r.tested;choices();show(items[0].params,input,0,'search')
    }catch(err){reply(err.message,true)}
   };
   run.postMessage({type:'search',input})
  }catch(err){clear();reply(err.message,true)}
 }
 function recheck(){
  clear();
  try{if(p.fold!=='qw'||p.free)throw Error('Для этой проверки откройте ЧВ с параллельными перегородками из раздела «ЧВ для авто».');
   let input=gather();const prior=p.qw19?.input;
   if(prior?.validation){const {validation,...other}=prior;if(JSON.stringify(QW19.clean(other))===JSON.stringify(input))input=QW19.clean(prior)}
   show(p,input,-1,'editor')
  }catch(err){reply(err.message,true)}
 }
 e('Demo').onclick=()=>search(true);e('Search').onclick=()=>search(false);e('Stop').onclick=()=>{clear();reply('Поиск остановлен.')};
 e('Blank').onclick=()=>{fill({});changed();e('Form').querySelector('details').open=true};
 e('Recheck').onclick=recheck;
 e('Current').onclick=()=>{
  if(isPair(p))return reply('Для этой схемы используйте одиночную головку.',true);
  const a={name:p.name,source:p.source||'Данные открытого проекта',verified:false};
  for(const k of Object.keys(schema.properties.driver.properties))if(typeof p[k]==='number')a[k]=p[k];
  for(const field of controls)if(field.dataset.qscope==='driver'){
   if(field.type==='checkbox')field.checked=false;else field.value=a[field.dataset.qfield]??''
  }
  e('Head').textContent='Динамик · '+a.name;e('Form').querySelector('details').open=true;changed();
  reply('Параметры взяты из проекта. Проверьте монтаж, схему включения и размеры багажника.')
 };
 e('Check').onclick=()=>{
  try{
   const validation={key:report.key,source:e('Origin').value,lineHz:e('Val').valueAsNumber,toleranceHz:e('Tol').valueAsNumber};
   const input=QW19.clean({...data,validation});
   show(params,input,selected,source);
   if(Number.isFinite(report.discrepancy))reply('Отклонение от эталона '+n18(report.discrepancy,2)+' Гц. '+report.stamp)
  }catch(err){reply(err.message,true)}
 };
 e('Apply').onclick=()=>{
  try{
   const restored=validate(copy(params));check(restored,data);
   hiddenMarkers15.clear();lastMaze={};plainShape={...base};view.selected=0;view.lid=false;view.wire=false;view.exploded=false;
   sheet='model';tab='box';xray=false;page='report';replace(restored,true);if(p!==restored)throw Error('Не удалось применить вариант.');
   appliedRev19=source==='agent'?draftRev:source==='editor'?appliedRev19:-1;
   activeScene().reset();showPage('report');d.close();notify('ЧВ открыт. После правок нажмите «ЧВ для авто → Проверить открытый ЧВ».')
  }catch(err){reply(err.message,true)}
 };
 e('Input').onclick=()=>{try{download('IRIS-26-input.json',JSON.stringify(gather(),null,2),'application/json')}catch(err){reply(err.message,true)}};
 e('JSON').onclick=()=>download('IRIS-26-QW.json',JSON.stringify(Format20.project(params),null,2),'application/json');
 e('CSV').onclick=()=>download('IRIS-26-QW-'+(report.cutReady?'checked':'draft')+'.csv',report.csv,'text/csv;charset=utf-8');
 e('SVG').onclick=()=>download('IRIS-26-QW-'+(report.cutReady?'checked':'draft')+'.svg',report.svg,'image/svg+xml;charset=utf-8');
 function task(){
  return e('Text').value.trim()+'\n\nИспользуй сервер IRIS MCP. Начни с iris_plan_request. Проверь модификацию динамика, подключение катушек и год автомобиля. Источники укажи явно. Не подменяй замеры размеров между арками и хода крышки общими габаритами. При недостающих данных перечисли, что измерить. Учебный пример используй только по запросу и пометь его. Вызови iris_qw_search, сравни варианты, затем iris_open_editor. После согласования подготовь JSON, SVG и CSV через iris_export. Не меняй файлы вне рабочей папки и не отправляй заказ на производство.'
 }
 e('Text').value=L.latest?.request||exampleRequest19;
 e('Copy').onclick=async()=>{try{await navigator.clipboard.writeText(task());e('Message').textContent='Задание скопировано. Вставьте его в свой MCP-клиент.'}catch{e('Text').select();e('Message').textContent='Буфер недоступен. Скопируйте выделенный запрос вручную или скачайте TXT.'}};
 e('Download').onclick=()=>download('IRIS-26-task.txt',task(),'text/plain;charset=utf-8');
 e('Prompt').onclick=()=>{e('Task').open=!e('Task').open;if(e('Task').open)e('Text').focus()};
 e('Request').hidden=!active;e('Bridge').hidden=!active;
 function peer(s,error){
  if(!active)return;
  const has=!!s?.project;
  e('Peer').textContent=error||(s?'MCP · версия '+s.revision+' · '+(has?'доступен проект '+s.input.driver.name:'ожидаем проект')+(s.revision>localRev?' · есть обновление':''):'Получаем состояние…');
  for(const k of ['Read','Push','Export'])e(k).disabled=peerBusy||!has||!!error;
  e('Send').disabled=peerBusy||!s||!!error||!report||selected<0||source!=='search';
  e('Request').disabled=peerBusy||!s||!!error;
  if(s?.request&&!e('Text').dataset.custom)e('Text').value=s.request
 }
 e('Text').oninput=()=>{e('Text').dataset.custom='1'};
 function readAgent(){
  const v=L.latest;if(!v?.project)return;
  try{
   const q=validate(copy(v.project.params)),input=QW19.clean(v.input);
   check(q,input);clear();fill(input);draftRev=v.revision;show(q,input,-1,'agent');
   localRev=v.revision;$('mcp19').classList.remove('new19');peer(v,L.error);
   e('Receipt').textContent='Версия '+v.revision+' проверена. Откройте её в 3D или скачайте документ.'
  }catch(err){e('Receipt').textContent=err.message}
 }
 async function post(route,body){
  if(!L.latest||peerBusy)return;
  if(localRev<0)localRev=L.latest.revision;
  if(localRev!==L.latest.revision&&route!=='request'){e('Receipt').textContent='У агента новая версия. Сначала получите черновик, чтобы сверить правки.';return}
  peerBusy=true;peer(L.latest,L.error);
  try{
   const r=await L.api(route,{revision:route==='request'?L.latest.revision:localRev,...body});
   if(route==='export'){e('Receipt').textContent='Выгрузка версии '+r.revision+' · '+r.files.join(', ');return}
   if(route==='request'){e('Message').textContent='Текст доступен в сеансе. Попросите агента прочитать iris_get_project и выполнить запрос.';if(!r.project||localRev===r.revision-1)localRev=r.revision;
    if(appliedRev19===r.revision-1)appliedRev19=r.revision;
    if(draftRev===r.revision-1){draftRev=r.revision;if(qwDraft19?.origin==='agent')qwDraft19.rev=draftRev}
    return}
   if(body.patch)appliedRev19=r.revision;
   localRev=r.revision;readAgent()
  }catch(err){e('Receipt').textContent='Связь с MCP · '+err.message;L.poll(true)}
  finally{peerBusy=false;peer(L.latest,L.error)}
 }
 e('Read').onclick=readAgent;e('Refresh').onclick=()=>L.poll(true);
 e('Request').onclick=()=>post('request',{request:e('Text').value.trim()});
 e('Export').onclick=()=>post('export',{});
 e('Send').onclick=()=>post('edit',{input:data,index:selected});
 e('Push').onclick=()=>{
  try{
   if(appliedRev19!==L.latest?.revision)throw Error('У агента новая версия или модель ещё не открыта. Получите черновик, затем откройте его в 3D перед отправкой правок.');
   const input=L.latest.input;
   if(!input||!p.qw19||JSON.stringify(QW19.clean(p.qw19.input))!==JSON.stringify(QW19.clean(input)))throw Error('Сначала получите этот проект и откройте в 3D.');
   check(p,input);
   const patch=Object.fromEntries(['w','h','d','x','y','volts','hp','lp','loss'].map(k=>[k,p[k]]));
   patch.walls=p.walls.map(({z,gap})=>({z,gap}));post('edit',{patch})
  }catch(err){e('Receipt').textContent=err.message}
 };
 const unsubscribe=L.subscribe(peer);
 d.addEventListener('close',()=>{unsubscribe();worker?.terminate();if(url)URL.revokeObjectURL(url)});
 if(active){peer(L.latest,L.error);if(!L.latest)localRev=-1}
 if(p.qw19?.input&&p.fold==='qw'){
  fill(p.qw19.input);
  try{show(p,p.qw19.input,-1,'editor')}catch(err){reply(err.message,true)}
 }else if(qwDraft19){
  const v=qwDraft19;draftRev=v.rev??-1;fill(v.data);items=v.items;total=v.total;choices();
  try{show(v.params,v.data,v.index,v.origin)}catch(err){reply(err.message,true)}
 }else{
  fill({});reply('Нажмите «Проверить на примере» для тестового динамика 15″ и условного багажника. Для своего автомобиля заполните форму или откройте «Задание для агента».',false)
 }
 if(active&&!L.latest?.project){
  const late=L.subscribe((s,error)=>{if(!s||error)return;late();if(localRev<0)localRev=s.revision;if(s.project&&!worker&&!data)readAgent()});
  d.addEventListener('close',late)
 }else if(active&&L.latest?.project&&!p.qw19&&!qwDraft19)readAgent()
}


// File schema versions are independent from application releases. Keep the
// legacy envelope readable and migrate the envelope before validating params.
