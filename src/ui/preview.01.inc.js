const Preview15=(()=>{
 'use strict';
 const copy=q=>structuredClone(q);
 const fields=['x','y','px','py','pl','d','ribX','ribX2','lp'];
 const signed=(v,n=2)=>Math.abs(v)<.5*10**(-n)?fmt(0,n):(v>0?'+':'')+fmt(v,n);
 const hz=f=>String(+f.toFixed(1)).replace('.',',')+' Гц';
 function changes(a,b){
  const different=(...keys)=>keys.some(k=>a[k]!==b[k]);
  const driver=different('x','y'),outer=different('px','py','pd','ph29')||Bell29.outside(a)!==Bell29.outside(b),depth=different('d');
  const duct=outer||different('pl')||Bell29.inside(a)!==Bell29.inside(b)||depth&&b.bend;
  const ribs=!!(b.rib&&(duct||different('ribX','ribX2')));
  return driver||duct||ribs||depth?{driver,outer,inner:!!duct,duct:!!duct,ribs,depth}:null
 }
 function evaluate(q){
  try{
   const n=validate(copy(q));syncDriverVolume(n);
   if(!fitPort(n)||fields.some(k=>n[k]!==q[k]))return null;
   const e=evaluateCandidate(n);
   if(!e?.result||e.issues.some(i=>i.level==='bad'||!issues.some(a=>a.s===i.s)))return null;
   const input=working(n,e.cooling),g=port(n);
   return {song:Song13.analyze(input,g,e.result),result:e.result,input,g}
  }catch{return null}
 }
 // Keep all ordinary grid samples intact. Probe the old peak exactly, even
 // when it lies between two points or moves in the new design.
 function mainSeries(a,b){
  const f=a.song.peakHz;
  function trace(v){
   const at=simulate({...v.input,source13:true,sourceHz13:f}).rows[0];
   const points=v.result.rows.filter(t=>t.f!==f).map(t=>[t.f,t.spl]);
   points.push([f,at.spl]);points.sort((x,y)=>x[0]-y[0]);
   return {points,value:at.spl}
  }
  return {f,before:trace(a),after:trace(b),limit:Math.min(a.result.limitHz,b.result.limitHz),modal:false}
 }
 function modeSeries(a,b){
  const f=a.song.peakHz,low=Math.max(a.song.low,b.song.low);
  if(!(f>=low))return null;
  const grid=new Set([f,b.song.peakHz]);
  for(let k=low;k<=1000;k++)grid.add(k);
  for(const peak of [f,b.song.peakHz])for(let j=-16;j<=16;j++)grid.add(peak+j/8);
  const hzList=[...grid].filter(x=>x>=low&&x<=1000).sort((x,y)=>x-y);
  function trace(v){
   const samples=Song13.onAxis(v.input,v.g,v.result,v.song,hzList);
   // Project the common 1/r reference back to 1 m, on axis.
   const reference=v.result.refSpl+20*Math.log10(v.input.dist||1);
   const points=samples.map(t=>[t.f,t.sumDb+reference]);
   const i=hzList.indexOf(f),v0=samples[i];
   return {points,value:points[i][1],cone:v0.coneDb+reference,port:v0.db+reference,
    phase:Math.acos(Math.cos(v0.phaseDiff))*180/Math.PI}
  }
  return {f,before:trace(a),after:trace(b),limit:Math.min(a.song.cutoffHz,b.song.cutoffHz),modal:true}
 }
 function graph(pair){
  const {before,after,limit,f,modal}=pair;
  const freq=before.points[0][0],values=[...before.points,...after.points].map(t=>t[1]);
  if(!values.every(Number.isFinite))throw Error('Проверьте уровни сигнала и параметры динамика.');
  const low=Math.floor((Math.min(...values)-1)/5)*5;
  const step=Math.max(5,Math.ceil((Math.max(...values)+1-low)/20)*5),high=low+4*step;
  const pos=n=>+n.toFixed(2);
  const x=t=>pos(40+468*(modal?(t-freq)/(1000-freq):Math.log10(t/10)/2));
  const y=v=>pos(15+148*(high-v)/(high-low));
  const mark=x(f),shade=x(Math.max(freq,Math.min(limit,1000)));
  let svg='<svg viewBox="0 0 530 195" role="img" aria-label="Суммарные АЧХ до и после, дБ SPL от '+freq+' до 1000 Гц. Вертикальная метка на '+hz(f)+'">';
  if(shade<508)svg+='<rect x="'+shade+'" y="15" width="'+(508-shade)+'" height="148" fill="#de9321" opacity=".13"/>';
  for(let i=0;i<=4;i++){
   const v=low+i*step,h=y(v);
   svg+='<path d="M40 '+h+'H508" class="grid15"/><text x="33" y="'+(h+4)+'" text-anchor="end">'+v+'</text>';
  }
  const ticks=modal?Array.from({length:6},(_,i)=>Math.round(freq+(1000-freq)*i/5)):[10,20,50,100,200,500,1000];
  for(const t of ticks){
   svg+='<path d="M'+x(t)+' 15V163" class="grid15"/><text x="'+x(t)+'" y="183" text-anchor="middle">'+t+'</text>';
  }
  svg+='<path d="M'+mark+' 9V166" stroke="currentColor" stroke-dasharray="4 3"/>';
  // Both curves use the very same domain. Keep the dashed original on top
  // so even almost identical designs are visible independently.
  for(const key of ['after','before']){
   const line=pair[key].points.map(([t,v])=>x(t)+' '+y(v)).join('L');
   svg+='<path class="'+key+'15" fill="none" d="M'+line+'"/><circle class="'+key+'15" cx="'+mark+'" cy="'+y(pair[key].value)+'" r="'+(key==='after'?5:3)+'"/>';
  }
  return svg+'</svg>'
 }
 function plot(pair){
  const {f,modal,before,after,limit}=pair,delta=after.value-before.value;
  const band=limit<1000?'Жёлтая область от '+fmt(limit,0)+' Гц. '+(modal?'В канале возможны поперечные волны.':'Выше первой моды камеры основная АЧХ менее надёжна.'):'';
  const detail=v=>fmt(v.cone,1)+' / '+fmt(v.port,1)+' дБ SPL, '+fmt(v.phase,0)+'°';
  return '<div class="scale15"><span>Суммарная АЧХ · дБ SPL</span><span>Частота, Гц</span></div>'+graph(pair)+
   '<div class="read15" aria-live="polite"><b>'+hz(f)+'</b><span>До '+fmt(before.value,2)+'</span><span>После '+fmt(after.value,2)+'</span><b>Δ '+signed(delta)+' дБ</b></div>'+
   '<p>Сумма на исходной частоте пика порта.'+(Math.abs(delta)<.005?' Изменение меньше 0,005 дБ.':'')+'</p>'+
   (band?'<p class="'+(f>=limit?'warn':'')+'">'+band+'</p>':'')+
   (modal?'<p>Оценка на оси, дальнее поле с пересчётом к 1 м. Динамик / порт и угол между фазами на частоте метки. До '+detail(before)+'. После '+detail(after)+'.</p>':'')
 }
 function layout(options,base){
  const buttons=options.map((a,i)=>'<button type="button" data-choice15="'+i+'" aria-pressed="false"><span>'+esc(a.title)+'</span><strong>'+signed(a.deltaDb,1)+' дБ</strong></button>').join('');
  const q=base.input;
  return '<div id="preview15">'+
   '<div class="tools15"><p><b>Предпросмотр</b> · Проект пока не изменён</p><div><button type="button" id="apply15" class="primary" disabled>Применить вариант</button> <button type="button" id="cancel15" class="outline">Отмена</button></div></div>'+
   '<div class="select15"><b>Изменение пика самого порта</b><div id="choices15">'+buttons+'</div></div>'+
   '<div id="state15" aria-live="polite"></div>'+
   '<div class="pair15"><div><div class="head15"><b>Короб в 3D</b><div><button id="old15" type="button">До</button><button id="new15" type="button">После</button></div></div>'+
   '<div class="canvas15"><canvas id="previewModel15" aria-label="Модель короба. Перетаскивание вращает модель, колесо меняет масштаб"></canvas></div>'+
   '<p id="tip15"></p></div>'+
   '<div><div class="head15"><div><button id="main15" type="button">Основная АЧХ</button><button id="mode15" type="button">Оценка с модами</button></div></div><div id="plot15"></div></div></div>'+
   '<div id="stats15"></div>'+
   '<p>Расчётная модель · '+fmt(q.volts,2)+' В RMS до фильтров. Основная АЧХ в точке '+fmt(q.dist,2)+' м, '+fmt(q.angle,1)+'°. Измерение отсутствует. Перед изготовлением нужна проверка свипом при тех же условиях и отдельно у порта.</p>'+
   '<details><summary>Почему результаты отличаются и где границы расчёта</summary>'+
   '<p>Пик порта — максимум его собственного излучения от 2 × Fb до 1 кГц относительно опоры в поршневой полосе. При подборе допускается сдвиг Fb до 3 % и не более 2 Гц. Сравниваем максимумы, поэтому их частоты могут различаться.</p>'+
   '<p>Для суммы берём одну частоту. Динамик и выход порта могут усиливать или ослаблять друг друга. Сначала складываем комплексные давления, затем вычисляем 20 log₁₀(|p| / 20 мкПа). Уменьшение пика порта не всегда уменьшает сумму.</p>'+
   '<p>Основная АЧХ совпадает с расчётом после применения. Модель Тиля и Смолла считает давление в камере равномерным и учитывает пути до слушателя. Внутренний резонанс порта в эту модель не входит, поэтому кривые могут почти совпасть.</p>'+
   '<p>Дополнительная оценка использует моды прямоугольной камеры до 1 кГц и матрицу канала. Для дальнего поля на оси разность путей равна нулю. Расчёт ведётся в общей полосе двух вариантов от 2 × Fb. Учтено сглаживание мод на 1 Гц, реальные потери высших мод неизвестны. <a target="_blank" rel="noopener" href="https://doi.org/10.1016/j.jsv.2009.01.035">Venkatesham и др.</a> · <a target="_blank" rel="noopener" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9824304/">Матрица канала</a></p>'+
   '<p>Оба расчёта линейные, без комнаты, вихревого шума и изгиба диффузора. На жёлтом участке результат не подтверждён.</p></details></div>'
 }
 function stats(base,checked,a){
  const b=base.result,r=checked.result,peak=s=>hz(s.peakHz)+' ('+signed(s.peakDb,1)+' дБ)';
  const air=v=>fmt(Math.max(...v.rows.map(t=>t.air)),1);
  return '<div><b>Пик порта к опоре</b>'+peak(base.song)+' → '+peak(checked.song)+'</div>'+
   '<div><b>Настройка Fb</b>'+fmt(b.fb,2)+' → '+fmt(r.fb,2)+' Гц ('+signed(a.deltaFb)+' Гц)</div>'+
   '<div><b>Чистый объём</b>'+fmt(b.net,2)+' → '+fmt(r.net,2)+' л</div>'+
   '<div><b>Макс. скорость</b>'+air(b)+' → '+air(r)+' м/с</div>'
 }
 function open(){
  const start=copy(p),original=JSON.stringify(start),camera=scene.getCamera(),pose={...view,resize:false};
  const base={stock22:null,song:song13,result,input:working(start,cooling),g:port(start)};
  modal('Как уменьшить «пение» порта','<div id="preview14"><p role="status">Сравниваю варианты при том же напряжении…</p></div>');
  const host=$('preview14'),dialog=$('dialog');
  let viewer=null,closed=false,current=null,modalChart=false;
  // The tools menu closes and reopens the same dialog. Its queued close
  // event can arrive after the new modal has already been installed.
  function onClose(){if(!dialog.open)dispose()}
  function dispose(){
   closed=true;viewer?.dispose();viewer=null;
   dialog.removeEventListener('close',onClose);observer.disconnect()
  }
  // A second tool can replace modalContent without closing the dialog.
  const observer=new MutationObserver(()=>{if(!host.isConnected)dispose()});
  observer.observe($('modalContent'),{childList:true});
  dialog.addEventListener('close',onClose);
  const stale=()=>closed||!host.isConnected||!dialog.open||JSON.stringify(p)!==original;
  function showBox(old){
   const {a,highlight}=current;
   $('old15').setAttribute('aria-pressed',String(old));
   $('new15').setAttribute('aria-pressed',String(!old));
   viewer.update(copy(old?start:a.q),{...pose,portChanges:old?null:highlight});
   $('tip15').textContent=!highlight?'Только ФНЧ. Геометрия остаётся прежней.':old?'Исходная геометрия. Ракурс сохраняется.':'Изменённые части выделены. Вращайте короб мышью.'
  }
  function showPlot(modes){
   const c=current;
   if(modes&&!c.modes)c.modes=modeSeries(base,c.checked);
   modalChart=!!(modes&&c.modes);
   $('main15').setAttribute('aria-pressed',String(!modalChart));
   $('mode15').setAttribute('aria-pressed',String(modalChart));
   $('plot15').innerHTML=plot(modalChart?c.modes:c.main)
  }
  function error(){
   $('apply15').disabled=true;
   $('state15').textContent='Параметры изменились. Закройте окно и повторите подбор.'
  }
  function commit(){
   if(stale()||!current)return error();
   const {a,checked}=current,again=evaluate(a.q);
   if(!again||again.song.peakHz!==checked.song.peakHz||again.song.peakDb!==checked.song.peakDb||
      again.result.fb!==checked.result.fb||again.result.rows.length!==checked.result.rows.length||
      again.result.rows.some((r,i)=>r.spl!==checked.result.rows[i].spl))return error();
   dispose();dialog.close();replace(copy(a.q));showPage('port',true);
   notify('Применён один вариант. Ctrl+Z вернёт исходный проект.')
  }
  requestAnimationFrame(()=>setTimeout(()=>{
   if(stale())return;
   try{
    const options=PortAdvice14.suggest(start,evaluate);
    if(!options.length){
     host.innerHTML='<p class="warn">При заданных ограничениях не найдено снижения пика хотя бы на 1 дБ. Проверьте ошибки проекта, расположение входа порта и облицовку стенок.</p>';
     return
    }
    host.innerHTML=layout(options,base);
    const choices=[...host.querySelectorAll('[data-choice15]')];
    const cache=[];
    function select(i){
     if(stale())return error();
     const a=options[i];
     if(!cache[i]){
      const checked=evaluate(a.q);
      if(!checked||checked.song.peakDb!==a.peakDb)return error();
      cache[i]={a,checked,main:mainSeries(base,checked),highlight:changes(start,a.q)}
     }
     current=cache[i];
     choices.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
     $('state15').innerHTML='<b>'+esc(a.title)+'</b> · '+esc(a.description)+
      (a.kind==='geometry'?'':' <span class="warn">ФНЧ ослабит и полезный сигнал.</span>');
     $('stats15').innerHTML=stats(base,current.checked,a);
     showBox(false);showPlot(modalChart);
     $('apply15').disabled=false
    }
    viewer=makeScene($('previewModel15'));
    choices.forEach((b,i)=>b.onclick=()=>select(i));
    $('old15').onclick=()=>showBox(true);$('new15').onclick=()=>showBox(false);
    $('main15').onclick=()=>showPlot(false);$('mode15').onclick=()=>showPlot(true);
    $('cancel15').onclick=()=>{dispose();dialog.close()};$('apply15').onclick=commit;
    select(0);viewer.setCamera(camera)
   }catch(e){dispose();host.textContent='Не удалось сравнить варианты. '+e.message}
  },10))
 }
 return {open,changes,mainSeries,modeSeries,graph,plot};
})();

;// D1..D3, H1..H3 are independent measurements, never copied from A..G.
function profileDiagram15(g,old){
  const example=!g;
  g=g||{d1:250,d2:196,d3:80,h1:12,h2:70,h3:49,curve:0,outer:240,width:22,waves:1,rise:21};
  const W=480,H=254,c=226,zero=62;
  const maxD=Math.max(g.d1,old?.d1||0),depth=Math.max(g.h2,g.h3,old?.h2||0,old?.h3||0);
  const height=q=>q?.waves?Math.max(0,q.width/(2*q.waves)-q.h1):0;
  const z0=Math.max(height(g),height(old)),u=Math.min(334/maxD,127/Math.max(1,depth+z0));
  const X=r=>+(c+r*u).toFixed(2),Y=z=>+(zero+(z+z0)*u).toFixed(2);
  const s=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Осевой разрез диффузора и линии обмера"><rect width="480" height="254" rx="10" fill="#f3f8fb"/>'];
  const line=(x,y,x2,y2,stroke,w=1,dash='')=>s.push('<path fill="none" stroke="'+stroke+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'" d="M'+x+' '+y+' L'+x2+' '+y2+'"/>');
  const label=(x,y,name,color)=>{
    const w=name.length*8.2+5;
    s.push('<rect x="'+(x-w/2)+'" y="'+(y-12)+'" width="'+w+'" height="16" fill="#f3f8fb"/>',
      '<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+color+'" font-family="Segoe UI, Arial" font-weight="650" font-size="13">'+name+'</text>');
  };
  const ink='#185779',shade='#7391a3',tint='#c4e6ed',rust='#a64912';
  function points(q){
    const cuts=[0,q.d3/2,q.d2/2];
    if(q.waves)for(let i=1;i<=q.waves;i++)cuts.push(q.d2/2+q.width*i/q.waves);
    cuts.push(q.d1/2);
    const pts=[];
    for(let i=1;i<cuts.length;i++)for(let j=0;j<=32;j++){
      const r=cuts[i-1]+(cuts[i]-cuts[i-1])*(1-Math.cos(Math.PI*j/32))/2;
      pts.push([r,Y(Profile15.atRadius(q,r))]);
    }
    return pts.slice().reverse().map(([r,y])=>X(-r)+','+y).concat(pts.map(([r,y])=>X(r)+','+y)).join(' ');
  }
  const pts=points(g),L=X(-g.d1/2),R=X(g.d1/2);
  s.push('<polygon points="'+L+','+Y(0)+' '+pts+' '+R+','+Y(0)+'" fill="'+(example?'#e1e9ed':tint)+'"/>');
  if(old&&!example)s.push('<polyline points="'+points(old)+'" stroke="#987658" stroke-dasharray="4 3" fill="none" stroke-width="2.4"/>');
  s.push('<polyline points="'+pts+'" stroke="'+(example?shade:ink)+'" fill="none" stroke-width="2.7" stroke-linejoin="round"/>');
  line(15,Y(0),464,Y(0),shade,1,'5 3');
  line(c,54,c,199,shade,.9,'6 4');
  function diameter(d,z,y,key){
    const a=X(-d/2),b=X(d/2);
    for(const x of [a,b]){line(x,Y(z),x,y,shade,.8);line(x-3,y+3,x+3,y-3,ink,1.4)}
    line(a,y,b,y,ink);label(c,y+4,key,ink);
  }
  diameter(g.d1,0,16,'D1');diameter(g.d2,g.h1,40,'D2');diameter(g.d3,g.h2,210,'D3');
  for(const [x,r,z,key] of [[34,-g.d1/2,g.h1,'H1'],[415,g.d3/2,g.h2,'H2'],[453,0,g.h3,'H3']]){
    const a=Y(0),b=Y(z);
    line(X(r),b,x,b,rust,.8,'3 3');line(x,a,x,b,rust);
    for(const y of [a,b])line(x-3,y+3,x+3,y-3,rust,1.2);
    label(x,(a+b)/2+5,key,rust);
    s.push('<circle cx="'+X(r)+'" cy="'+b+'" r="3" fill="'+rust+'"/>');
  }
  label(240,239,example?'Схема обмера · без масштаба':old?'Пунктир — до · заливка — воздух после':'Заливка — воздух перед диффузором',ink);
  return s.join('')+'</svg>';
}
function openProfile15(airFirst=false){
  const before=p,prior=before.profile15,original=Profile15.geometry(before);
  let baseline=original;
  const horn=before.horn&&!before.fold&&!before.vent;
  const linked=horn&&prior?.total!=null&&Math.abs(prior.total-before.vtc)<1e-8;
  const get=k=>$('pf15_'+k);
  const num=(v,d=2)=>Number.isFinite(v)?String(+v.toFixed(d)).replace('.',','):'—';
  const dim=(k,title,unit='мм',min='0')=>'<label class="pv15field"><span>'+title+'</span><span><input type="number" step="any" min="'+min+'" id="pf15_'+k+'" inputmode="decimal" autocomplete="off"><small>'+unit+'</small></span></label>';
  const items={d1:'D1 · Внутри прокладки',h1:'H1 · Толщина прокладки',d2:'D2 · Внутри подвеса',h2:'H2 · Глубина края',d3:'D3 · Ø колпачка',h3:'H3 · Глубина центра',outer:'Ø подвеса снаружи'};
  const btn=(k,s,cls='outline')=>'<button type="button" class="'+cls+'" id="pf15_'+k+'">'+s+'</button>';
  modal('Диффузор и перемещение воздуха',[
    '<div id="pf15_box"><nav>',btn('shape','Профиль и объём'),btn('air','Sd и ход'),'</nav>',
    '<div id="pf15_shapePage"><div class="pv15split"><div><p>Введите размеры от передней плоскости прокладки. Для ширины подвеса нужен его наружный диаметр.</p><div class="pv15grid">',
    ...Object.entries(items).map(([k,t])=>dim(k,t)),dim('angle','Угол к фланцу','°'),dim('curve','Выгиб посередине','мм','-1300'),
    '<label class="pv15field">Волны подвеса<select id="pf15_surround"><option value="unknown">Не указано</option><option value="single">Одна</option><option value="double">Две</option></select></label></div>',
    '<div class="pv15row">',btn('sample','Пример'),btn('flip','Перевернуть колпачок'),btn('clear','Очистить'),'</div></div>',
    '<div><div id="pf15_image"></div><div id="pf15_stats"></div><div id="pf15_terms"></div></div></div>',
    '<div id="pf15_note"></div>',
    horn?'<div class="pv15chamber"><label><input id="pf15_use" type="checkbox"> Задать полный Vtc из двух частей</label>'+dim('rest','Остальная камера без полости','л')+'<span id="pf15_total"></span></div>':'<p>Объём спереди применяется только к камере переднего рупора. Вытеснение корзины и объём ящика сохраняются.</p>',
    '<details><summary>Как обмерить и сверить объём</summary>',
    '<p>D1 — внутренний диаметр прокладки. D2 и наружный Ø подвеса измеряйте по его краям. H2 и H3 отсчитываются перпендикулярно лицу прокладки до шва и центра колпачка. Сначала измерьте их в покое. Угол меняет H2 и H3 вместе, сохраняя подъём. Положительный выгиб уводит середину конуса вглубь.</p>',
    '<p>Расчётная модель вращает осевой профиль. V = 2π∫r·z(r)dr / 1000 в см³ при размерах в мм. Основа — цилиндр ØD1 высотой H1, затем усечённый конус от D2 до D3. Подъём h = H2 − H3. Вычитаем сферический сегмент πh·(3(D3/2)²+h²)/6 в мм³. Вогнутый колпачок даёт прибавку.</p>',
    '<p>Угол хорды к плоскости фланца равен arctg(2(H2−H1)/(D2−D3)). В точке u от шва до внешнего края конуса к глубине хорды прибавляется 4·выгиб·u·(1−u). Ширина подвеса равна (Ø снаружи − D2)/2. Модель волн — одна или две равные полуокружности. Смещение, гофры конуса и сжатие прокладки не учитываются.</p>',
    '<p>Обозначения сверены с <a target="_blank" rel="noopener" href="https://www.petoindominique.fr/pdf/hornresp_manual.pdf#page=78">Hornresp Driver Front Volume</a>. <a target="_blank" rel="noopener" href="https://www.diyaudio.com/community/threads/hornresp.119854/page-173#post-3473467">Автор о форме конуса</a>. Для сравнения задайте нулевой выгиб и одинаковые D1–D3, H1–H3. Численное совпадение для обоих колпачков не подтверждено. До изготовления проверьте сечение и объём по обмеру или CAD.</p></details></div>',
    '<div id="pf15_airPage"><p>Для одной головки. В паре обе движутся вместе, наружу работает одна поверхность.</p><div class="pv15split"><div><div class="pv15grid">',
    dim('hz','Частота сигнала','Гц',10),dim('deff','Эффективный Ø'),
    '</div><p id="pf15_drive"></p><input type="range" min="0" max="1000" id="pf15_slider" aria-label="Частота от 10 до 1000 Гц">',
    '<p id="pf15_sd"></p>',btn('mid','Взять середину подвеса'),'<p>Оценка Sd = πDэфф² / 400 в см² при диаметре в мм. Для узкого подвеса допустима середина его ширины. У широкого подвеса уточните Sd измерением.</p>',
    '</div><div><div id="pf15_flow"></div>',!before.xmax?btn('coil','Оценить Xmax по катушке'):'','</div></div>',
    '<details><summary>Что означает объём по ходу</summary><p>Vd = Sd × Xmax / 10 в см³ для хода в одну сторону. При частоте f используем пиковый X(f) расчётной модели с заданными напряжением и фильтрами. Это объём за отклонение от покоя. Размах от края до края вдвое больше. Расчёт относится к поршневому режиму без нелинейности подвеса и BL. При превышении Xmax прогноз требует проверки.</p>',
    '<p><a target="_blank" rel="noopener" href="https://www.klippel.de/know-how/measurements/sound-radiation-and-propagation/area-of-radiation.html">KLIPPEL · эффективная площадь</a> · <a target="_blank" rel="noopener" href="https://prodgsystems.com/public/pdf/8_IT%20112%20PA%20user%20manual.pdf#page=8">Pro DG · объём по ходу</a></p></details></div>',
    '<div id="pf15_error" role="status"></div><footer>',btn('restore','Вернуть исходное'),btn('cancel','Отмена'),btn('save','Применить','primary'),'</footer></div>'
  ].join(''));
  let draft=null,sample=false,current=null,returnTab=airFirst;
  const input=k=>get(k).value===''?null:get(k).valueAsNumber;
  const put=(k,n)=>{get(k).value=Number.isFinite(n)?String(n):''};
  const fieldKeys=[...Object.keys(items),'curve'];
  const positive=v=>v!=null&&v>=0;
  let cache=null;
  function movement(q,hz){
    let r=result;
    if(q&&q.vtc!==before.vtc){
      if(cache?.v!==q.vtc){
        try{cache={v:q.vtc,r:solveModel(working(q),projectLine(q))}}catch{cache={v:q.vtc,r:null}}
      }
      r=cache.r;
    }
    const x=r?.rows?.length===513&&hz>=10&&hz<=1000?valueAt(r,'exc',hz):null;
    return Profile15.movement(before.sd,before.xmax,x);
  }
  const oldHz=freq,oldX=movement(before,oldHz);
  const stat=(s,n)=>'<div>'+s+'<b>'+n+'</b></div>';
  function compare(a,b,name,unit,d=2){
    const limit=Math.max(Math.abs(a||0),Math.abs(b||0),1e-12);
    const line=(t,n)=>'<div><span>'+t+'</span><i><em style="width:'+Math.abs((n||0)/limit)*100+'%"></em></i><b>'+num(n,d)+'</b></div>';
    return '<div class="pv15pair"><strong>'+name+' · '+unit+'</strong>'+
      (Number.isFinite(a)&&Number.isFinite(b)?' <small>Δ '+(b>a?'+':'')+num(b-a,d)+'</small>':'')+line('До',a)+line('После',b)+'</div>';
  }
  function drawAir(){
    const hz=input('hz'),de=input('deff'),sd=Profile15.sdFromDiameter(de);
    get('mid').disabled=!current?.width;
    if(hz>=10&&hz<=1000)get('slider').value=Math.log10(hz/10)*500;
    get('drive').textContent='Синус · '+num(before.volts,3)+' В RMS · ФВЧ '+(before.hp?num(before.hp)+' Гц':'выкл.')+' · ФНЧ '+(before.lp?num(before.lp)+' Гц':'выкл.');
    get('sd').textContent='В проекте Sd '+num(before.sd)+' см². '+(String(before.source||'').includes('оценка Sd')?'Источник — оценка по диаметру. ':'')+(sd?'Оценка по Ø '+num(sd)+' см². ':'')+'Сохраняем исходную Sd.';
    const now=movement(draft,hz);
    const byD=Profile15.movement(sd,before.xmax,now.x);
    get('flow').innerHTML='<div class="pv15kpis">'+stat('Sd проекта',num(before.sd)+' см²')+stat('Xmax в одну сторону',before.xmax?'±'+num(before.xmax)+' мм':'не указан')+stat('Vd по Xmax',now.vd!=null?num(now.vd)+' см³':'нет Xmax')+'</div>'+
      '<p><b>Расчётная модель</b> · '+num(oldHz,1)+' → '+num(hz,1)+' Гц</p>'+
      compare(oldX.x,now.x,'Пиковый ход','мм')+compare(oldX.atFrequency,now.atFrequency,'Перемещаемый воздух','см³')+
      (now.x==null?'<p class="bad">Проверьте расчёт короба и частоту 10–1000 Гц.</p>':before.xmax&&now.x>before.xmax?'<p class="warn">Ход превысил Xmax. Линейный прогноз не подтверждён.</p>':'')+
      (sd?'<p>Для сравнения по Ø при том же ходе Vd '+num(byD.vd)+' см³, по X(f) '+num(byD.atFrequency)+' см³. Пересчёт T/S не выполнялся.</p>':'')+
      '<p>При одинаковой Sd вдвое больший ход перемещает вдвое больше воздуха. Измерение хода отсутствует.</p>';
  }
  function recalc(target=''){
    draft=null;current=null;
    const err=get('error'),use=get('use'),a=get('angle');
    err.textContent='';delete err.dataset.code;get('save').disabled=true;
    for(const field of get('box').querySelectorAll('[aria-describedby="pf15_error"]')){
      field.removeAttribute('aria-invalid');field.removeAttribute('aria-describedby');
    }
    if(use){get('rest').disabled=!use.checked;get('total').textContent='Текущий Vtc '+num(before.vtc,4)+' л. Без переноса он сохраняется.'}
    get('stats').innerHTML='';get('terms').innerHTML='';get('note').textContent='';
    try{
      const data={example:sample},surround=get('surround').value;
      for(const k of [...fieldKeys,'deff']){
        if(get(k).validity.badInput)throw Error('Проверьте числовой ввод.');
        if(input(k)!=null)data[k]=input(k);
      }
      if(target==='angle'){
        const {h1,h2,h3,d2,d3}=data,angle=input('angle');
        if(!(d2>d3&&positive(h1)&&positive(h2)&&positive(h3)))throw Error('Сначала задайте D2, D3 и все глубины.');
        if(!(positive(angle)&&angle<90))throw Error('Угол должен быть не меньше 0° и меньше 90°.');
        data.h2=h1+(d2-d3)*Math.tan(angle*Math.PI/180)/2;
        data.h3=data.h2-(h2-h3);
        put('h2',data.h2);put('h3',data.h3);
      }
      const piston=before.dims?.piston??before.profileSketchR10?.piston;
      const profile15=Profile15.forDriver(data,{diam:before.diam,dims:{piston}},{requireProfile:false}),q={...before,profile15,surround};
      const g=Profile15.geometry(q);
      if(g)delete q.profileSketchR10;
      if(profile15?.deff>before.diam)throw Error('Эффективный диаметр больше фланца.');
      current=g;
      if(target!=='angle')put('angle',g?+g.angle.toFixed(3):null);
      if(g){
        const v=Profile15.volume(g);
        if(!baseline)baseline=g;
        get('stats').innerHTML='<div class="pv15kpis">'+stat('Подъём',num(g.rise)+' мм')+stat('Угол хорды',num(g.angle,1)+'°')+stat('Ширина подвеса',g.width?num(g.width)+' мм':'нет Ø')+'</div>'+
         compare(Profile15.volume(baseline)?.cc,v.cc,'Воздух перед диффузором','см³',1);
        get('terms').innerHTML='<p>Вклад в см³ · прокладка '+num(v.gasket,1)+' · конус '+num(v.cone,1)+' · выгиб '+num(v.curve,1)+' · колпачок '+num(v.cap,1)+' · подвес '+num(v.roll,1)+'</p>';
        get('note').textContent=(sample?'Пример для проверки. ':'')+(!original?'«До» — первый полный профиль в этом окне. ':'')+'Оценка · расчётная модель. '+
          (g.rise<0?'Вогнутый колпачок увеличивает воздушную полость. ':g.rise>0?'Выпуклый колпачок занимает часть воздушной полости. ':'Колпачок плоский. ')+
          (g.waves?'':'Подвес учтён плоским кольцом, форма волны неизвестна. ')+
          (v.protrusion>0?'Выступ '+num(v.protrusion)+' мм. Указана разность объёмов относительно передней плоскости. ':'')+
          (g.h2>before.flange+before.driverDepth?'Уточните глубину, шов выходит за магнит. ':'')+'Измерения объёма нет.';
      }else if(before.profileSketchR10){
        get('note').textContent=document.documentElement.lang==='en'
          ?'The saved measurements are excluded. Open the wizard and choose “From project” to edit them.'
          :'Исходные размеры сохранены отдельно. Для их редактирования откройте мастер и нажмите «Из проекта».';
      }else get('note').textContent='Введите размеры или откройте пример. При пустых полях точный профиль в 3D отключён.';
      if(use?.checked){
        Object.assign(q,Profile15.chamber(q,input('rest')));
        get('total').textContent='Vtc '+num(before.vtc,4)+' → '+num(q.vtc,4)+' л = '+num(q.profile15.rest,4)+' + '+num(Profile15.volume(g).litres,4)+' л. Прежний итог заменится.';
      }
      if(!(input('hz')>=10&&input('hz')<=1000))throw Error('Укажите частоту от 10 до 1000 Гц на вкладке «Sd и ход».');
      draft=q;get('save').disabled=false;
    }catch(e){
      err.textContent=Profile15.message(e,document.documentElement.lang);
      if(e.code)err.dataset.code=e.code;
      for(const key of e.fields||[]){
        const field=get(key);
        if(field){field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby','pf15_error')}
      }
    }
    get('flip').disabled=!current||current.rise===0||current.h2+current.rise<0;
    get('image').innerHTML=profileDiagram15(current,baseline);
    drawAir();
  }
  function fill(o){
    for(const k of fieldKeys)put(k,o?.[k]??(k==='curve'?0:null));
    sample=!!o?.example;get('surround').value=before.surround||'unknown';
    if(horn){get('use').checked=!!(linked&&o===prior);put('rest',get('use').checked?prior.rest:null)}
    recalc();
  }
  function reset(){
    baseline=original;put('hz',oldHz);put('deff',prior?.deff);
    fill(prior);
  }
  function page(air){
    returnTab=air;get('airPage').hidden=!air;get('shapePage').hidden=air;
    get('shape').setAttribute('aria-pressed',String(!air));get('air').setAttribute('aria-pressed',String(air));
  }
  get('air').onclick=()=>page(true);get('shape').onclick=()=>page(false);
  get('box').oninput=e=>{
    const id=e.target.id.slice(5);
    if(id==='slider')put('hz',Math.round(100*10**(+get('slider').value/500))/10);
    recalc(id);
  };
  get('sample').onclick=()=>{
    baseline=original;const k=Math.min(1,before.diam/250);
    fill({d1:240*k,d2:190*k,d3:74*k,h1:10*k,h2:52*k,h3:35*k,outer:230*k,example:true});
    get('surround').value='single';baseline=original;recalc();
  };
  get('flip').onclick=()=>{if(current){put('h3',current.h2+current.rise);recalc()}};
  get('clear').onclick=()=>{baseline=original;fill(null)};get('restore').onclick=reset;
  get('mid').onclick=()=>{if(current?.width){put('deff',(current.d2+current.outer)/2);recalc()}};
  get('cancel').onclick=()=>$('dialog').close();
  if(get('coil'))get('coil').onclick=()=>{if(!draft||draft.surround!==before.surround||JSON.stringify(Profile15.clean(draft.profile15))!==JSON.stringify(Profile15.clean(before.profile15))){get('error').textContent='Сохраните изменения профиля или верните исходные размеры перед переходом к катушке.';return}openCoil14('size')};
  get('save').onclick=()=>{
    if(!draft)return;
    const f=input('hz');replace(draft);
    if(p===draft){$('dialog').close();if(f!==oldHz)selectFreq(f)}
  };
  page(returnTab);reset();
}

// Driver review and wizard both insist on a positive Sd before the
// driver can be installed. Offer the estimate only on an empty field.
function helpMissingSd15(){
  const target=$('a_sd')||$('wiz_sd');
  if(!target||$('pf15_missing'))return;
  if(!target.dataset.watchSd15){
    target.dataset.watchSd15='1';
    target.addEventListener('input',()=>{
      delete target.dataset.deff15;
      if(target.value==='')helpMissingSd15();
    });
  }
  if(target.value!=='')return;
  const container=target.closest('.grid,.wizGrid');
  if(!container)return;
  const h=document.createElement('details');h.id='pf15_missing';
  h.innerHTML='<summary>Неизвестна Sd · оценить по диаметру</summary><p>Для круглого поршня Sd = πDэфф² / 400. У узкого подвеса диаметр измеряют по середине его ширины. Это оценка для низких частот.</p><div class="pv15row"><label>Эффективный Ø, мм <input type="number" step="any" min="0" id="pf15_missingD"></label><button type="button" class="outline" id="pf15_take">Вставить в пустое поле</button></div><p id="pf15_area"></p>';
  container.after(h);
  const recalc=()=>{
    const s=Profile15.sdFromDiameter(h.querySelector('#pf15_missingD').valueAsNumber);
    if(!h.isConnected)return s;
    $('pf15_take').disabled=target.value!==''||!valid('sd',s);
    $('pf15_area').textContent=target.value!==''?'В поле уже есть Sd. Значение сохранено.':s?'Оценка Sd '+fmt(s,2)+' см².':'Введите диаметр в миллиметрах.';
    return s;
  };
  $('pf15_missingD').oninput=recalc;
  target.addEventListener('input',recalc);
  $('pf15_take').onclick=()=>{
    const s=recalc();
    if(target.value!==''||!valid('sd',s))return;
    const mm=$('pf15_missingD').valueAsNumber;
    target.value=String(+s.toFixed(5));target.dispatchEvent(new Event('input',{bubbles:true}));
    target.dataset.deff15=String(mm);
    $('pf15_area').textContent='Вставлена оценка Sd по Dэфф. Сверьте её с паспортом.';
  };
  recalc();
}
if(typeof MutationObserver!=='undefined'&&$('modalContent'))
  new MutationObserver(helpMissingSd15).observe($('modalContent'),{childList:true});

;// IR-17..21. A single immutable 2 pi / 1 m input feeds every environment.
// Same log-frequency interpolation and phase unwrapping as the room editor.
function environmentInput15(){
 const r=roomReference9(),input=r?.rows;
 if(!input?.length)throw Error('Сначала проверьте параметры короба и динамика.');
 // power sums I²Re across coils. working() already combines an isobaric
 // pair, but an array's Re still needs the series/parallel wiring ratio.
 const q=working(p,ventClearance(p));
 const re=Drivers29.active(q)?q.re*Drivers29.factor(q):q.re;
 function volts(a){return a.z*Math.sqrt(a.power/re)}
 let j=0;
 const rows=Array.from({length:2901},(_,i)=>{
  const f=10+i/10;
  while(j+2<input.length&&input[j+1].f<f)j++;
  const a=input[j],b=input[j+1],t=Math.log(f/a.f)/Math.log(b.f/a.f);
  const d=b.phase-a.phase;
  return {f,spl:a.spl+t*(b.spl-a.spl),phase:a.phase+t*(d-360*Math.round(d/360)),
   terminal:volts(a)+t*(volts(b)-volts(a))}
 });
 return {rows}
}
/*@iris:room*/function environmentRoom15(r,idx){
 const s=r.sources[idx]||r.sources.find(a=>a.enabled)||r.sources[0];
 return {w:r.w,d:r.d,h:r.h,speed:r.speed,alpha:[...r.alpha],order:r.reflections?r.order:0,
   source:{x:s.x,y:s.y,z:s.z},listener:{...r.listener},rt60:r.rt60??Modes11.room(r).rt60,
   decay:r.rt60!=null?'rt60':'alpha'}
}
function environmentSpace15(s,idx){
 const a=s.sources[idx]||s.sources.find(v=>v.enabled)||s.sources[0];
 return {...s,sources:[{...a,gain:0,delay:0,phase:0,invert:false,enabled:true}],listener:{...s.listener}}
}
/*@iris:end*/function openEnvironment15(){
 if(p.bp22)return bp22Blocked();
 const $e=k=>document.getElementById('env15'+k),root=document.createElement('dialog');
 if($('env15')?.open)return;
 const n=(x,d=1)=>Number.isFinite(x)?fmt(x,d):'—';
 const signed=x=>Number.isFinite(x)?(x>=.05?'+':'')+n(Math.abs(x)<.05?0:x):'—';
 const labels={outdoor:'Улица'/*@iris:room*/,room:'Комната'/*@iris:end*//*@iris:car*/,car:'Авто'/*@iris:end*/};
 const keys=Object.keys(labels),copy=x=>JSON.parse(JSON.stringify(x));
 const typ=p.fold?(p.fold==='qw'?'ЧВ':'Складной рупор'):p.horn?'Рупор':p.activePR25?'ПИ':p.vent?p.bend?'Г-порт':p.slot?'Щелевой порт':'Труба':'ЗЯ';
 // Keep a deterministic record of the acoustic setup with each measurement.
 // Exclude UI state, response samples and other environments. A nominally
 // identical driver with a changed position/duct or T/S is not the same test.
 const omit=new Set(['doorFit','project','est','source','zTrace9','environment15','phasor15','roomState','space14','dist','angle','airlimit','flex13']);
 const input=Object.fromEntries(Object.keys(p).filter(k=>!omit.has(k)).map(k=>[k,p[k]]));
 const signal=JSON.stringify(input,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
   Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 const initialProject=p;
 const read=raw=>Environment15.settings({...raw,signal,speed:p.speed});
 let state,base,output;
 try{
  base=environmentInput15();
  let init=p.environment15;
/*@iris:room*/  if(!init&&p.roomState)init={room:environmentRoom15(p.roomState)};
  if(!init&&p.space14)init={useSpace:true,space:environmentSpace15(p.space14)};
/*@iris:end*/  state=read(init||{});output=Environment15.solve(base,state)
 }catch(e){notify('Сравнение недоступно. '+e.message);return}
 const original=copy(state);
 let ref=copy(state),old=output,tab='outdoor',delta=false,engineer=false,index=clamp(Math.round((freq-10)*10),0,2900);
 let changed=false,clean=true,pending=0,coord=null,sequence=0,hold=false;
 const visible=Object.fromEntries([...keys,'base'].map(k=>[k,true]));
 const button=(key,text,cls='outline')=>'<button type="button" id="env15'+key+'" class="'+cls+'">'+text+'</button>';
 const pad=(k,text)=>'<button type="button" data-envtab="'+k+'">'+text+'</button>';
 const lineLabel=(k,name)=>'<label><input type="checkbox" checked data-line="'+k+'"><i class="e15dot '+k+'"></i>'+name+'</label>';
 root.id='env15';root.setAttribute('aria-label','Один короб в разных условиях');
 root.innerHTML='<header><div><h2>Один короб в разных условиях</h2><small>'+esc(p.name)+' · '+typ+' · '+n(p.volts,2)+' В RMS · ФВЧ '+(p.hp?n(p.hp,1)+' Гц':'выкл.')+' · ФНЧ '+(p.lp?n(p.lp,1)+' Гц':'выкл.')+'</small></div>'+
  '<div class="e15actions">'+button('Engineer','Инженерный режим')+button('Close','Закрыть')+button('Save','Сохранить в проект','primary')+'</div></header>'+
  '<main><section class="e15view"><div class="e15toolbar"><div class="e15seg">'+button('SPL','Уровень SPL','')+button('Gain','Δ к опоре','')+'</div>'+
  '<div class="e15legend">'+keys.map(k=>lineLabel(k,labels[k])).join('')+lineLabel('base','Опора')+'</div></div>'+
  '<div class="e15plot"><canvas id="env15Chart" role="img" aria-label="Совмещённые частотные характеристики от 10 до 300 Гц"></canvas></div>'+
  '<div class="e15cursor"><input type="range" min="0" max="2900" step="1" aria-label="Частота на графике" id="env15Range">'+
  '<label class="entry"><input type="number" min="10" max="300" step="0.1" aria-label="Частота в герцах" id="env15Hz"><span>Гц</span></label></div>'+
  '<div class="e15databox"><div id="env15Status"></div><div id="env15Table"></div><p id="env15Cause"></p>'+
  '<div class="e15actions e15ref">'+button('Pin','Запомнить «До»')+button('Restore','Вернуться к «До»')+button('Reset','Исходные условия')+'</div></div>'+
  '</section><section class="e15side"><nav class="e15seg">'+keys.map(k=>pad(k,labels[k])).join('')+'</nav>'+
  '<div class="e15scroll"><div id="env15Controls"></div><div id="env15Alert" role="alert"></div>'+
  '<div id="env15Notes"></div><div id="env15Method"></div></div></section></main>';
 document.body.append(root);root.showModal();
 const active=(el,b)=>el.setAttribute('aria-pressed',String(b));
 const canvas=$e('Chart');
 function at(obj,key){return key.split('.').reduce((v,k)=>v?.[k],obj)}
 function set(key,value){const ks=key.split('.'),last=ks.pop();ks.reduce((v,k)=>v[k],state)[last]=value}
 function field(key,name,unit='м',min=0,max=1000,step='any'){
  const v=at(state,key);
  return '<label class="field">'+name+'<span class="entry"><input id="env15_'+key+'" data-envkey="'+key+'" type="number" required min="'+min+'" max="'+max+'" step="'+step+'" value="'+(Number.isFinite(v)?Number(v.toFixed(8)):'')+'"><span>'+unit+'</span></span></label>'
 }
 function pick(key,label,options){
  return '<label class="field">'+label+'<select id="env15_'+key+'" data-envkey="'+key+'">'+Object.entries(options).map(([v,text])=>
   '<option value="'+v+'"'+(at(state,key)===v?' selected':'')+'>'+text+'</option>').join('')+'</select></label>'
 }
 const grid=(s,cols=2)=>'<div class="e15grid cols'+cols+'">'+s+'</div>';
 function outdoor(){
  return '<h3>Поле и расстояние</h3>'+pick('outdoor','Условия распространения',{ground:'2π · отражающая плоскость',free:'4π · свободное поле'})+
   field('distance','От акустического центра до микрофона','м',.1)+
   grid(field('sourceHeight','Высота источника','м',0,100)+field('micHeight','Высота микрофона','м',0,100))+
   '<p>Расстояние измеряется по прямой между точками. Оно не может быть меньше разницы высот.</p>'+
   '<div class="e15actions">'+button('OneMetre','2π на 1 м')+button('Double','Удвоить расстояние')+'</div>'+
   '<p>В свободном дальнем поле при удвоении расстояния уровень падает примерно на 6 дБ. Над твёрдой поверхностью отражение может усилить или ослабить звук.</p>'+
   '<div id="env15Paths"></div>'
 }
/*@iris:room*/ function room(){
  const rect=!state.useSpace,r=rect?state.room:state.space;
  const prefix=rect?'room.':'space.',source=rect?'source.':'sources.0.';
  const pos=(id,name)=>'<h4>'+name+'</h4>'+grid(['x','y','z'].map((axis,i)=>field(prefix+id+axis,['X','Y','Z'][i],'м',0,[r.w,r.d,rect?r.h:r.h+(r.rise??0)][i])).join(''),3);
  let options='<option value="">Загрузить копию…</option>';
  for(const [k,v,t] of [['rect',p.roomState,'Комната'],['space',p.space14,'Контур']])if(v)
   options+=v.sources.map((s,i)=>'<option value="'+k+i+'">'+t+' проекта · АС '+(i+1)+(s.enabled?'':' (выкл.)')+'</option>').join('');
  options+='<option value="default">Прямоугольный пример</option>';
  let s='<h3>'+(rect?'Прямоугольная комната':'Сохранённый контур')+'</h3>'+
   '<label class="field">Исходные условия<select id="env15Preset">'+options+'</select></label>'+
   '<p>Сравнивается одна АС с исходным напряжением, без задержки и дополнительного усиления. Изменения здесь не меняют расстановку в проекте.</p>';
  if(rect)s+=grid(['w','d','h'].map((k,i)=>field('room.'+k,['Ширина','Длина','Высота'][i],'м',1,i===2?20:50)).join(''),3);
  else s+='<p>Габариты '+[r.w,r.d,r.h].map(x=>n(x,2)).join(' × ')+' м. Контур и потолок заданы в лаборатории комнаты. Диапазон волновой модели 20–200 Гц.</p>';
  s+='<div id="env15Plan"></div><small>План сверху. Перетащите точку или задайте координаты в метрах. Начало осей слева внизу.</small>'+
   pos(source,'Короб · акустический центр')+pos('listener.','Микрофон · слушатель');
  if(rect){
   s+=pick('room.decay','Поглощение',{rt60:'Задать время RT60',alpha:'Коэффициенты поверхностей'});
   s+=r.decay==='rt60'?field('room.rt60','RT60','с',.05,20):grid(['Слева','Справа','Спереди','Сзади','Пол','Потолок'].map((t,i)=>field('room.alpha.'+i,t,'α',0,1)).join(''),3);
   if(engineer)s+=grid(field('room.speed','Скорость звука','м/с',300,380)+field('room.order','Порядок отражений','',0,32,1))
  }
  return s+'<div id="env15Modes"></div>'
 }
/*@iris:end*//*@iris:car*/ function car(){
  const mode=state.car;
  const upload=(key,name)=>{
   const data=state[key],info=data?esc(data.name)+' · '+n(data.min)+'–'+n(data.max)+' Гц':'Файл не выбран';
   return '<div class="e15file"><label>'+name+'<input type="file" data-file="'+key+'" id="env15File_'+key+'" accept=".txt,.csv,.frd,.dat,text/plain"></label><small>'+info+'</small>'+
    (data?button('Clear_'+key,'Убрать файл')+(data.conditions?button('Back_'+key,'Вернуть условия файла'):''):'')+'</div>'
  };
  const using=mode==='correction'||mode==='difference';
  return '<h3>Поправка салона</h3>'+pick('car','Метод',{off:'Выключена · опора 2π на 1 м',estimate:'Приблизительно · оценка',correction:'REW · готовая поправка в дБ',difference:'REW · два замера SPL'})+
   (mode==='estimate'?grid(field('carLength','Длина салона','м',1,12)+field('carVolume','Объём воздуха','м³',.5,50))+field('leakHz','Частота утечки · 0 для герметичного','Гц',0,100)+
    '<p>Оценка равномерного давления. Не учитывает стоячие волны, сиденья, изгиб панелей и ориентацию источника. Введите размеры своего салона.</p>':'')+
   '<h4>Условия в автомобиле</h4>'+grid(pick('install','Положение короба',{trunk:'Багажник',seat:'Сиденье',custom:'Другое'})+pick('orientation','Направление',{back:'Назад',front:'Вперёд',up:'Вверх',side:'Вбок'}))+
   grid(pick('mic','Микрофон',{driver:'У водителя',passenger:'У пассажира',rear:'Задний ряд',custom:'Другое'})+field('carDistance','До микрофона','м',.1,15))+
   '<label class="field">Автомобиль и условия замера<textarea data-envkey="notes" maxlength="240" id="env15_notes" rows="2" placeholder="Короб, микрофон, калибровка, двери и окна">'+esc(state.notes||'')+'</textarea></label>'+
   (using?'<p>Используйте один и тот же короб, сигнал, напряжение на клеммах и калибровку. Изменение условий потребует нового замера.</p>':'<p>Положение и ориентация сохраняются для сверки. На расчёт без измерений эти подписи не влияют.</p>')+
   (using?'<h4>Опорный замер</h4>'+grid(pick('refField','Поле',{ground:'2π · полупространство',free:'4π · свободное'})+field('refDistance','Расстояние','м',.1,1000)):'')+
   (mode==='difference'?upload('cabin','В салоне · дБ SPL')+upload('reference','Опорный замер · дБ SPL')+
    '<p>Из уровня в салоне вычитается опорный уровень на каждой частоте. Поправка приводится к 2π на 1 м. Вне пересечения диапазонов замера линия обрывается.</p>':'')+
   (mode==='correction'?'<p>Если разность уже приведена к 2π на 1 м, оставьте 2π и 1 м. Иначе укажите условия опорного замера. Заголовок TXT — <code>Freq(Hz) Correction(dB)</code>. Для обычной АЧХ SPL выберите два замера.</p>'+upload('correction','Поправка · дБ'):'')+
   '<div id="env15CarResult"></div>'
 }
/*@iris:end*/ function controls(){
  const host=$e('Controls');
  host.innerHTML=({outdoor/*@iris:room*/,room/*@iris:end*//*@iris:car*/,car/*@iris:end*/})[tab]();
  for(const b of root.querySelectorAll('[data-envtab]'))active(b,b.dataset.envtab===tab);
  for(const input of host.querySelectorAll('[data-envkey]')){
   const key=input.dataset.envkey;
   input.oninput=()=>{
    if(input.type==='number'&&!input.validity.valid){
     fail('Проверьте поле «'+input.closest('label').firstChild.textContent+'». Допустимо от '+input.min+' до '+input.max+'.');return
    }
/*@iris:car*/    if(key==='car'&&input.value==='correction'&&!state.correction){
     state.refField='ground';state.refDistance=1
    }
/*@iris:end*/    set(key,input.type==='number'?input.valueAsNumber:input.value);
    if(input.tagName==='SELECT'&&(key==='car'||key==='room.decay')){controls();update()}
    else if(input.tagName==='SELECT')update();
    else queue()
   };
   if(input.type==='number')input.onchange=update
  }
  if(tab==='outdoor'){
   $e('OneMetre').onclick=()=>{Object.assign(state,{outdoor:'ground',sourceHeight:0,micHeight:0,distance:1});controls();update()};
   $e('Double').onclick=()=>{if(state.distance>500){$e('Alert').textContent='Максимальное расстояние 1000 м.';return}state.distance*=2;controls();update()}
/*@iris:room*/  }else if(tab==='room'){
   $e('Preset').onchange=e=>{
    const v=e.target.value;if(!v)return;
    state.useSpace=v.startsWith('space');
    if(state.useSpace)state.space=environmentSpace15(p.space14,+v.slice(5));
    else state.room=v==='default'?Environment15.settings(null).room:environmentRoom15(p.roomState,+v.slice(4));
    controls();update()
   };
   plan()
/*@iris:end*//*@iris:car*/  }else{
   for(const input of host.querySelectorAll('[data-file]')){
    const k=input.dataset.file;
    input.onchange=async()=>{
     const file=input.files[0];if(!file)return;
     const token=++sequence,conditions=copy(state);
     try{
      if(file.size>4*1024*1024)throw Error('Файл больше 4 МБ. Сохраните только диапазон измерения.');
      const bytes=await file.arrayBuffer();
      let text;
      try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
      catch{text=new TextDecoder('windows-1251').decode(bytes)}
      if(sequence!==token||!root.open||!input.isConnected)return;
      state[k]=Environment15.parse(text,k,file.name,conditions);controls();update()
     }catch(e){
      if(sequence!==token||!root.open||!input.isConnected)return;
      input.value='';$e('Alert').textContent=e.message+' Файл не применён.';$e('Alert').scrollIntoView({block:'nearest'})
     }
    };
    const clear=$e('Clear_'+k),back=$e('Back_'+k);
    if(clear)clear.onclick=()=>{state[k]=null;controls();update()};
    if(back)back.onclick=()=>{
     const c=state[k].conditions;
     for(const name of ['mic','orientation','install','notes','carDistance','refDistance','refField'])if(c[name]!=null)state[name]=c[name];
     controls();update()
    }
   }
/*@iris:end*/  }
  details()
 }
/*@iris:room*/ function plan(){
  const node=$e('Plan');if(!node)return;
  const rect=!state.useSpace,r=rect?state.room:state.space;
  const s=rect?r.source:r.sources[0],m=r.listener;
  const scale=Math.min(275/r.w,122/r.d),W=r.w*scale,H=r.d*scale;
  const X=v=>150-W/2+v*scale,Y=v=>76+H/2-v*scale;
  const points=(rect?[[0,0],[r.w,0],[r.w,r.d],[0,r.d]]:r.poly).map(([x,y])=>X(x)+','+Y(y)).join(' ');
  const pin=(pt,txt,fill)=>'<circle cx="'+X(pt.x)+'" cy="'+Y(pt.y)+'" r="9" fill="'+fill+'"/><text x="'+X(pt.x)+'" y="'+(Y(pt.y)+4)+'" fill="#fff" text-anchor="middle" font-weight="700" font-size="11">'+txt+'</text>';
  node.innerHTML='<svg viewBox="0 0 300 152" role="img" aria-label="План комнаты. К — короб, М — микрофон"><polygon points="'+points+'" fill="var(--soft)" stroke="currentColor"/><path d="M'+X(s.x)+' '+Y(s.y)+'L'+X(m.x)+' '+Y(m.y)+'" stroke="currentColor" stroke-dasharray="5 4"/>'+pin(s,'К','#16765d')+pin(m,'М','#2868ba')+'</svg>';
  const pos=e=>{
   const b=node.querySelector('svg').getBoundingClientRect();
   return [(300*(e.clientX-b.left)/b.width-X(0))/scale,(Y(0)-152*(e.clientY-b.top)/b.height)/scale]
  };
  node.onpointerdown=e=>{
   const [x,y]=pos(e),dist=a=>Math.hypot(a.x-x,a.y-y)*scale;
   hold=dist(s)<dist(m)?'source':'listener';
   node.setPointerCapture(e.pointerId);node.onpointermove(e)
  };
  node.onpointermove=e=>{
   if(!hold)return;
   const [x,y]=pos(e),u=round(clamp(x,0,r.w)),v=round(clamp(y,0,r.d));
   const dest=hold==='source'?s:m;
   if(!rect&&(!RoomShape14.inside(r,u,v)||dest.z>RoomShape14.height(r,u)))return;
   dest.x=u;dest.y=v;
   const prefix=rect?'room.'+hold+'.':hold==='source'?'space.sources.0.':'space.listener.';
   for(const k of ['x','y'])$e('_'+prefix+k).value=dest[k];
   plan();queue()
  };
  node.onpointerup=node.onpointercancel=node.onlostpointercapture=()=>{if(hold){hold=false;update()}}
 }
/*@iris:end*/ function fail(message){
  clearTimeout(pending);clean=false;$e('Save').disabled=true;$e('Pin').disabled=true;
  $e('Alert').textContent=message+' Показан последний верный расчёт.';
  canvas.style.opacity='.5'
 }
 function queue(){
  clearTimeout(pending);pending=setTimeout(update,80)
 }
 function update(){
  clearTimeout(pending);
  const invalid=$e('Controls').querySelector('input:invalid');
  if(invalid){fail('Проверьте введённые значения.');return false}
  try{
   const cleanState=read(state);
   const next=Environment15.solve(base,cleanState);
   if(!hold)state=cleanState;
   output=next;clean=true;canvas.style.opacity='';
   const impossible=cleanState.distance+1e-12<Math.abs(cleanState.sourceHeight-cleanState.micHeight);
   $e('Alert').textContent=impossible?'Улица. Задайте расстояние не меньше разницы высот.':'';
   $e('Save').disabled=impossible;$e('Pin').disabled=impossible;
   changed=JSON.stringify(ref)!==JSON.stringify(state);
/*@iris:room*/   if(tab==='room'&&!hold){controlsForRoomBounds();plan()}
/*@iris:end*/   details();draw();return !impossible
  }catch(e){fail(e.message);return false}
 }
/*@iris:room*/ function controlsForRoomBounds(){
  if(state.useSpace)return;
  for(const part of ['source','listener'])for(const [i,k] of ['x','y','z'].entries()){
   const field=$e('_room.'+part+'.'+k);
   if(field)field.max=state.room[['w','d','h'][i]]
  }
 }
/*@iris:end*/ function details(){
  $e('Restore').disabled=!changed&&clean;
  active($e('Engineer'),engineer);active($e('SPL'),!delta);active($e('Gain'),delta);
  const g=output;
  const link=(url,title)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+title+'</a>';
  let method='';
  if(tab==='outdoor'){
   method='<p>Опора — короб в полупространстве на 1 м. В 4π амплитуда вдвое меньше. Считаем источник точечным. Модель не учитывает направленность, поглощение почвой и ветер.</p>'+
   (engineer?'<p>Δ₄π = −6,02 − 20 log₁₀(r / 1 м). При отражении r′ = √(r² + 4hₛhₘ), k = 2πf/c, H = (e⁻ⁱᵏʳ/r + e⁻ⁱᵏʳ′/r′) · 1 м / 2. Уровень меняется на 20 log₁₀|H|. Скорость звука '+n(state.speed,1)+' м/с.</p>':'')+
   link('https://doi.org/10.1121/1.382599','Метод мнимых источников')
/*@iris:room*/  }else if(tab==='room'){
   const list=state.useSpace?g.spacePeaks:g.modes;
   $e('Modes').innerHTML='<p><b>До микрофона '+n(g.roomDistance,2)+' м</b> · RT60 '+n(g.rt60,2)+' с</p>'+
    (list?.length?'<h4>'+(state.useSpace?'Локальные пики, Гц':'Первые моды, Гц')+'</h4><div class="e15actions">'+list.filter(m=>m.f>=10&&m.f<=300).slice(0,engineer?14:4).map(m=>
     '<button type="button" class="outline" data-modehz="'+m.f+'">'+(state.useSpace?'':engineer?'('+[m.nx,m.ny,m.nz].join(',')+') ':'')+n(m.f)+'</button>').join('')+'</div>':'');
   for(const b of $e('Modes').querySelectorAll('button'))b.onclick=()=>move(+b.dataset.modehz);
   method=state.useSpace?
    '<p>Волновая оценка · 20–200 Гц. Метод конечных объёмов для сохранённого контура. Затухание общее для комнаты. Мелкие детали и скаты ограничены разрешением сетки. Пики зависят от мест источника и слушателя.</p>'+
    link('https://www.brianhamilton.co/thesis/hamilton2016phdthesis.pdf','Метод конечных объёмов'):
    '<p>Комната рассчитывается тем же методом отражений, что в симуляторе IRIS. Поглощение задано для каждой поверхности или получено из RT60. Мебель, проёмы и направленность не моделируются.</p>'+
    (engineer?'<p>Амплитуды прямого и отражённых лучей складываются с фазой. Для каждой границы коэффициент отражения √(1 − α). Порядок '+g.roomOrder+'. Моды f = c/2 · √[(nₓ/W)²+(nᵧ/D)²+(n_z/H)²] служат ориентирами. Переходная частота Шрёдера ≈ '+n(g.schroeder,0)+' Гц.</p>':'')+
    link('https://doi.org/10.1121/1.382599','Allen и Berkley')+' · '+link('https://www.roomeqwizard.com/help/help_en-GB/html/modalsim.html','Симулятор REW')
/*@iris:end*//*@iris:car*/  }else{
   const range=g.measured;
   $e('CarResult').innerHTML=state.car==='estimate'?'<p><b>Оценка ниже '+n(g.carLimit)+' Гц</b>. Выше этой границы результат не подтверждён.</p>':
    range?'<p><b>Измерение · '+n(range.min)+'–'+n(range.max)+' Гц</b>. За границами замера прогноз для авто скрыт.</p>':'';
   method=(engineer?'<p>Оценка при f &lt; c/(2L). Δ = 20 log₁₀[c² · 1 м / (2πVf√(f² + fут²))]. L — длина салона, V — объём воздуха. Утечка сглаживает низкочастотный подъём.</p>'+
    '<p>Для пары замеров Δ = SPL в салоне − SPL опоры − 20 log₁₀(rоп / 1 м), дополнительно −6,02 дБ для 4π. При 90 и 84 дБ в 2π на 1 м разница +6 дБ. Интерполяция в дБ по логарифму частоты. Пресет к замеру не добавляется.</p>':'')+
    link('https://www.animations.physics.unsw.edu.au/jw/compliance-inertance-impedance.htm','Податливость воздуха')+' · '+
    link('https://saemobilus.sae.org/papers/design-automotive-audio-systems-using-acoustic-transfer-function-measurement-920389','Измерение в салоне')+' · '+
    link('https://www.roomeqwizard.com/REWhelp.pdf#page=122','REW A/B')
/*@iris:end*/  }
  const warnings=(g.warnings||[]).map(s=>'<p class="warn">'+esc(s)+'</p>').join('');
  $e('Notes').innerHTML=warnings;
  $e('Method').innerHTML='<h4>Расчётная модель · оценка</h4>'+method+
   '<p>Прогноз SPL'+(/*@iris:car*/g.measured?' использует измеренную поправку салона.':/*@iris:end*/' не сверялся с измерениями.')+' Для проверки нужен замер при том же сигнале, напряжении и положении микрофона.</p>'+
   (engineer?'<small>Опора 0 дБ SPL = 20 мкПа. Все кривые используют один сигнал и фильтры без выравнивания уровня. Шаг вывода 0,1 Гц с интерполяцией исходной АЧХ. Режим отображения не меняет исходный расчёт.</small>':'')
 }
 function paths(row){
  const node=$e('Paths');if(!node)return;
  if(state.outdoor!=='ground'||!engineer||row.ground==null){node.innerHTML='';return}
  const r=state.distance,d=Math.sqrt(r*r+4*state.sourceHeight*state.micHeight);
  const a=1e-5*10**(row.base/20)/r,b=a*r/d,angle=-2*Math.PI*row.f*(d-r)/state.speed;
  const x=a+b*Math.cos(angle),y=b*Math.sin(angle),z=Math.hypot(x,y);
  const line=(x1,y1,x2,y2,color)=>'<path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" stroke="'+color+'" stroke-width="2.7"/><circle cx="'+x2+'" cy="'+y2+'" r="3" fill="'+color+'"/>';
  const ratio=46/Math.max(a,1e-30);
  node.innerHTML='<h4>Сложение давлений · '+n(row.f)+' Гц</h4><div class="e15vectors"><svg viewBox="0 0 124 112">'+
   line(14,56,60,56,'#407fcf')+line(60,56,14+x*ratio,56-y*ratio,'#ec822b')+line(14,56,14+x*ratio,56-y*ratio,'#0b9f88')+
   '</svg><div>Прямой путь '+n(r,2)+' м · '+n(a*1000,1)+' мПа<br>Отражение '+n(d,2)+' м · '+n(b*1000,1)+' мПа<br>Δφ '+n(Math.atan2(Math.sin(angle),Math.cos(angle))*180/Math.PI,1)+'°<br>Сумма '+n(z*1000,1)+' мПа</div></div>'
 }
 function value(row,k){
  if(!delta)return row[k];
  return k==='base'?0:row[{outdoor:'gainOutdoor',room:'gainRoom',car:'gainCar'}[k]]
 }
 function move(f){
  if(!Number.isFinite(f))return;
  index=clamp(Math.round((f-10)*10),0,output.rows.length-1);
  draw()
 }
 function readout(){
  const row=output.rows[index],before=old.rows[index],Hz=$e('Hz');
  if(!row||!before)return;
  $e('Range').value=index;if(document.activeElement!==Hz)Hz.value=row.f;
  const unit=delta?'дБ к опоре':'дБ SPL';
  const places={outdoor:(state.outdoor==='free'?'4π':'2π')+' · '+n(state.distance,2)+' м',
    /*@iris:room*/room:n(output.roomDistance,2)+' м',/*@iris:end*//*@iris:car*/car:state.car==='off'?'без поправки':state.car==='estimate'?'оценка':output.measured?'по замеру':'нет данных'/*@iris:end*/};
  const sources={outdoor:state.outdoor==='free'?'Открытое поле':'Отражающая поверхность'/*@iris:room*/,room:state.useSpace?'Контур':'Комната'/*@iris:end*//*@iris:car*/,car:state.car==='off'?'Опора':'Микрофон в салоне'/*@iris:end*/};
  $e('Status').innerHTML='<b>Оценка · Опора 2π, 1 м · '+n(row.base)+' дБ SPL</b><span>На клеммах '+n(base.rows[index].terminal,2)+' В RMS · '+n(row.f)+' Гц</span>';
  $e('Table').innerHTML='<table><thead><tr><th>'+unit+'</th><th>До</th><th>После</th><th>Δ, дБ</th></tr></thead><tbody>'+
   keys.map(k=>{
    const v=value(row,k),u=value(before,k),diff=Number.isFinite(v)&&Number.isFinite(u)?v-u:null;
    return '<tr><td><i class="e15dot '+k+'"></i>'+labels[k]+' <small>'+places[k]+'</small></td><td>'+n(u)+'</td><td><b>'+n(v)+'</b></td><td>'+signed(diff)+'</td></tr>'
   }).join('')+'</tbody></table>';
  const gain=valueDelta(row,tab);
  const explanation=tab==='outdoor'?(state.outdoor==='ground'?'У микрофона прямая и отражённая волны могут усиливать или ослаблять друг друга.':'С расстоянием давление в свободном поле убывает обратно пропорционально расстоянию.'):
/*@iris:room*/   tab==='room'?'Отражения меняют давление в точке микрофона. Положение пиков зависит от размеров и расположения точек.':
/*@iris:end*/   /*@iris:car*/tab==='car'?(state.car==='off'?'Поправка отключена. Линия совпадает с опорой.':state.car==='estimate'?'Меньший объём воздуха даёт больший подъём давления на низких частотах.':'Прогноз использует измеренную разницу уровней один раз.'):/*@iris:end*/'';
  $e('Cause').textContent=sources[tab]+' · '+(Number.isFinite(gain)?signed(gain)+' дБ к опоре. '+explanation:'Нет данных на этой частоте. Проверьте диапазон и условия измерения.')+(changed?' Штриховая линия показывает «До».':'');
  paths(row)
 }
 function valueDelta(row,k){return row[{outdoor:'gainOutdoor',room:'gainRoom',car:'gainCar'}[k]]}
 function draw(){
  readout();
  const {width:W,height:H}=canvas.getBoundingClientRect();if(!(W>140&&H>90))return;
  const ratio=Math.min(devicePixelRatio||1,2),ctx=canvas.getContext('2d');
  if(canvas.width!==Math.round(W*ratio)||canvas.height!==Math.round(H*ratio)){
   canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio)
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,W,H);
  const theme=getComputedStyle(root),color=k=>theme.getPropertyValue('--env-'+k).trim();
  const left=45,top=31,w=W-left-16,h=H-top-30;
  const x=f=>left+w*Math.log(f/10)/Math.log(30);
  coord=px=>10*30**clamp((px-left)/w,0,1);
  let lo=Infinity,hi=-Infinity;
  const order=['base',...keys].filter(k=>visible[k]);
  for(const data of changed?[old,output]:[output])for(const row of data.rows)for(const k of order){
   const v=value(row,k);if(Number.isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  }
  if(!Number.isFinite(lo)){lo=-5;hi=5}
  const span=Math.max(12,hi-lo),mid=(hi+lo)/2;
  const step=[2,3,5,10,15,20,30,40,60,100].find(x=>span/x<=Math.max(4,h/34))||100;
  lo=Math.floor((mid-span*.535)/step)*step;hi=Math.ceil((mid+span*.535)/step)*step;
  const y=v=>top+h*(1-(v-lo)/(hi-lo));
  function line(a,b,c,d,col){
   ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.strokeStyle=col;ctx.stroke()
  }
  ctx.lineWidth=1;ctx.font='12px "Segoe UI", sans-serif';ctx.fillStyle=color('text');
  ctx.textAlign='right';ctx.textBaseline='middle';
  for(let level=lo;level<=hi;level+=step){
   line(left,y(level),left+w,y(level),level===0?color('base'):color('grid'));
   ctx.fillText(String(level),left-8,y(level))
  }
  ctx.textAlign='center';const ticks=W<500?[10,20,40,80,150,300]:[10,15,20,30,40,50,70,100,150,200,300];
  for(const f of ticks){line(x(f),top,x(f),top+h,color('grid'));ctx.fillText(String(f),x(f),top+h+16)}
  ctx.textAlign='left';ctx.fillText(delta?'Δ, дБ':'дБ SPL',5,13);
  ctx.textAlign='right';ctx.fillText('Гц',W-6,13);
  if(output.measured&&visible.car){
   ctx.strokeStyle=ctx.fillStyle=color('car');ctx.setLineDash([2,4]);
   for(const f of [output.measured.min,output.measured.max])if(f>=10&&f<=300)line(x(f),top,x(f),top+h,color('car'));
   ctx.setLineDash([])
  }
  function trace(data,k,ghost){
   ctx.beginPath();ctx.strokeStyle=color(k);ctx.lineWidth=ghost||k==='base'?1.5:2.25;
   ctx.setLineDash(ghost?[6,5]:k==='base'?[1.5,3]:[]);ctx.globalAlpha=ghost?.7:1;
   let up=true;
   for(const row of data.rows){
    const v=value(row,k);
    if(!Number.isFinite(v)){up=true;continue}
    if(up)ctx.moveTo(x(row.f),y(v));else ctx.lineTo(x(row.f),y(v));
    up=false
   }
   ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1
  }
  if(changed)for(const k of order)if(k!=='base')trace(old,k,true);
  for(const k of order)trace(output,k,false);
  const row=output.rows[index],X=x(row.f);
  ctx.lineWidth=1;line(X,top,X,top+h,color('text'));
  for(const k of order){
   const v=value(row,k);if(!Number.isFinite(v))continue;
   ctx.fillStyle=color(k);ctx.beginPath();ctx.arc(X,y(v),4,0,2*Math.PI);ctx.fill();
   ctx.strokeStyle=color('surface');ctx.lineWidth=1.5;ctx.stroke()
  }
  ctx.textAlign='center';ctx.fillStyle=color('text');ctx.font='600 13px "Segoe UI", sans-serif';
  ctx.fillText(n(row.f)+' Гц',clamp(X,86,W-66),13)
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);if(coord)move(coord(e.clientX-canvas.getBoundingClientRect().left))};
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)&&coord)move(coord(e.clientX-canvas.getBoundingClientRect().left))};
 $e('Range').oninput=e=>move(10+Number(e.target.value)/10);
 $e('Hz').oninput=e=>{if(e.target.validity.valid)move(e.target.valueAsNumber)};
 $e('Hz').onchange=e=>e.target.value=output.rows[index].f;
 for(const b of root.querySelectorAll('[data-envtab]'))b.onclick=()=>{
  if(!update())return;
  tab=b.dataset.envtab;controls();readout();root.querySelector('.e15scroll').scrollTop=0
 };
 for(const c of root.querySelectorAll('[data-line]'))c.onchange=()=>{
  if(!c.checked&&Object.values(visible).filter(Boolean).length===1){c.checked=true;return}
  visible[c.dataset.line]=c.checked;draw()
 };
 $e('SPL').onclick=()=>{delta=false;details();draw()};
 $e('Gain').onclick=()=>{delta=true;details();draw()};
 $e('Engineer').onclick=()=>{if(update()){engineer=!engineer;controls();draw()}};
 $e('Pin').onclick=()=>{if(update()){ref=copy(state);old=output;changed=false;details();draw()}};
 function restore(q){sequence++;state=copy(q);controls();update()}
 $e('Restore').onclick=()=>restore(ref);
 $e('Reset').onclick=()=>restore(original);
 $e('Close').onclick=()=>root.close();
 $e('Save').onclick=()=>{
  if(initialProject!==p){fail('Проект изменился. Откройте сравнение заново.');return}
  if(!update())return;
  if(JSON.stringify(p.environment15)!==JSON.stringify(state)){
   remember();p={...p,environment15:copy(state)};render()
  }
  root.close();notify('Условия сравнения сохранены. Для отмены нажмите Ctrl+Z.')
 };
 const observer=new ResizeObserver(draw);
 root.onclose=()=>{sequence++;clearTimeout(pending);observer.disconnect();root.remove()};
 controls();draw();observer.observe(canvas)
}

;// IR-22. The two scenarios never overwrite the project listener or the T/S.
function openWaves28(startHz,drive){
 if($('w28'))return;
 const q=working(p,cooling);
 if(Number.isFinite(drive)&&drive>0)q.volts=drive;
 let r;
 try{r=simulate(q)}catch(e){return notify(e.message)}
 if(!r.at28)return notify('Для фазового расчёта выберите несколько круглых труб фазоинвертора.');
 const c=q.speed??343,ids=[0,...tubes20(q).map(t=>t.tubeId28).sort((a,b)=>a-b)],twin=hasTwin21(q);
 const total='#f5fbff',colour=id=>id<0?total:palette28[id];
 const sorted=a=>[...a.waves28].sort((a,b)=>a.id-b.id);
 const label=a=>a.id?'№'+a.id+' · '+tubeNames28[a.wall]:twin?'Динамики × '+Drivers29.count(q):'Динамик';
 const d=lab18('Сложение фаз','Фазоинвертор · расчёт в точке прослушивания',
  '<div class="w28head"><div><strong id="w28sum"></strong><small>Сумма · '+n18(q.dist,2)+' м от центра фасада · угол '+n18(q.angle)+'° · '+n18(q.volts,2)+' В RMS</small></div>'+
  '<label><input id="w28num" type="number" step="any" min="10" max="1000" aria-label="Частота, Гц"> Гц</label></div>'+
  '<input id="w28hz" type="range" min="0" max="2000" step="1" aria-label="Частота анализа от 10 до 1000 Гц">'+
  '<div class="w28plot"><div class="vector28"><svg id="w28vectors" viewBox="0 0 260 250" role="img" aria-label="Векторы давления в одной шкале"></svg><button type="button" id="w28stack">От начала координат</button></div>'+
  '<svg id="w28curve" viewBox="0 0 570 250" role="img" aria-label="АЧХ выходов и суммы. Нажмите на кривую для выбора частоты"></svg></div>'+
  '<div id="w28read"></div><div class="i18note" id="w28note"></div>'+
  '<div class="i18row"><label>Сравнить с <select id="w28ref">'+sorted(r.rows[0]).map(a=>'<option value="'+a.id+'">'+label(a)+'</option>').join('')+'</select></label>'+
  '<button type="button" id="w28fb">К настройке Fb</button><button type="button" id="w28csv">Скачать CSV</button><button type="button" id="w28more">Эксперименты с фазой</button></div>'+
  '<details><summary>Как читать графики и где границы расчёта</summary><p>Стрелки по умолчанию отложены одна за другой. Длина стрелки пропорциональна звуковому давлению, угол показывает фазу. Сонаправленные вклады усиливают друг друга, противоположные частично или полностью гасятся. Белая линия и белая стрелка показывают сумму. Δφ — разность фаз относительно выбранного источника.</p>'+
  '<p>В каждой ветви учтены сечение, эффективная длина, потери и зазор до противоположной стенки. Все трубы работают на общую камеру. Применены фильтры сигнала. Вклад утечек отнесён к динамику.'+(twin?' Показана сумма всех головок, путь указан до центра первой.':'')+'</p>'+
  '<p>В таблице дан прямой путь до центра каждого излучателя. В интеграле Рэлея учтены пути от разных участков отверстия. pΣ = Σpᵢ, SPL = 20 lg(|pΣ| / 20 мкПа). Фаза отсчитана от входа с вычетом общей задержки '+n18(1000*q.dist/c,2)+' мс. Перенос на тыл сам по себе не разворачивает фазу на 180°.</p>'+
  '<p>Малый сигнал, единое давление в камере, излучение в 2π. Оценка для длинных волн. Геометрический путь не описывает огибание корпуса. Дифракция, затенение, взаимная нагрузка устьев, комната и нелинейный шум исключены. На графике область выше '+n18(r.limitHz,0)+' Гц затемнена. Перед изготовлением проверьте прототип измерением.</p></details>');
 d.id='w28';
 const el=id=>d.querySelector('#w28'+id),num=el('num'),slider=el('hz'),cur=el('curve'),cap=a=>Math.min(1000,Math.max(10,a)),wrap=x=>((x+540)%360)-180;
 const points=r.rows.map(a=>[a.spl,...sorted(a).map(v=>v.spl)]);
 const ymax=Math.ceil((Math.max(...points.flat())+2)/10)*10,ymin=ymax-70;
 const xx=f=>44+255*Math.log10(f/10),yy=s=>18+196*(ymax-clamp(s,ymin-1,ymax))/70;
 const txt=(x,y,t,anch='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anch+'" font-size="12" fill="#b8cbda">'+t+'</text>';
 const path=(s,stroke,width=1,attr='')=>'<path d="'+s+'" stroke="'+stroke+'" stroke-width="'+width+'" fill="none" '+attr+'/>';
 let grid='<defs><clipPath id="w28clip"><rect x="44" y="18" width="510" height="196"/></clipPath></defs>';
 for(let a=ymin;a<=ymax;a+=10)grid+=path('M44 '+yy(a)+'h510','#30465a')+txt(37,yy(a)+4,a,'end');
 for(const f of [10,20,50,100,200,500,1000])grid+=path('M'+xx(f)+' 18v196','#30465a')+txt(xx(f),232,f);
 grid+=txt(4,10,'дБ','start')+txt(296,245,'Гц');
 grid+='<g clip-path="url(#w28clip)">';
 for(const [j,id] of [...ids,-1].entries()){
  const index=id<0?0:j+1;
  grid+=path(points.map((x,k)=>(k?'L':'M')+xx(r.rows[k].f).toFixed(2)+' '+yy(x[index]).toFixed(2)).join(''),colour(id),id<0?2.8:1.75)
 }
 grid+='<rect x="'+xx(cap(r.limitHz))+'" y="18" width="'+(554-xx(cap(r.limitHz)))+'" height="196" fill="#07101b" opacity=".58"/></g><g id="w28cursor"></g>';
 cur.innerHTML=grid;
 let chain=true;
 const vectors=values=>{
  let sx=0,sy=0;
  const arrows=values.map(v=>{
   const dx=v.id<0||!chain?0:sx,dy=v.id<0||!chain?0:sy;
   sx=dx+v.re;sy=dy+v.im;return {...v,dx,dy}
  });
  const max=Math.max(1e-20,...arrows.map(v=>Math.hypot(v.re+v.dx,v.im+v.dy))),scale=93/max;
  let s='<g stroke="#3a5469" fill="none"><circle cx="130" cy="123" r="95"/><circle cx="130" cy="123" r="47.5"/><path d="M30 123H230 M130 23V223"/></g>'+txt(241,127,'0°')+txt(130,16,'90°')+txt(16,127,'180°')+txt(130,239,'−90°');
  for(const a of arrows){
   const x=a.re*scale,y=-a.im*scale,L=Math.hypot(x,y),z=colour(a.id);
   s+='<g transform="translate('+(130+a.dx*scale)+' '+(123-a.dy*scale)+') rotate('+(Math.atan2(y,x)*180/Math.PI)+')"><title>'+(a.id<0?'Сумма':label(a))+'</title>'+path('M0 0H'+L,z,a.id<0?2:3,a.id<0?'stroke-dasharray="4,3"':'')+
    (L>6?'<path d="M'+L+' 0l-6 -3.4v6.8Z" fill="'+z+'"/>':'<circle cx="'+L+'" r="2" fill="'+z+'"/>')+'</g>'
  }
  el('vectors').innerHTML=s
 };
 let f=cap(Number.isFinite(startHz)?startHz:+freq||40);
 function refresh(){
  const z=r.at28(f),all=sorted(z),ref=all.find(a=>a.id===+el('ref').value);
  if(document.activeElement!==num)num.value=+f.toFixed(2);
  slider.value=Math.log10(f/10)*1000;
  const sum=all.reduce((a,b)=>({id:-1,re:a.re+b.re,im:a.im+b.im}),{re:0,im:0});
  vectors([...all,sum]);
  el('sum').textContent=n18(z.spl,2)+' дБ SPL  ·  '+n18(z.phase,1)+'°';
  el('cursor').innerHTML=path('M'+xx(f)+' 18v196','#afc6db',1,'stroke-dasharray="4,4"')+[...all,{id:-1,spl:z.spl}].filter(a=>a.spl>ymin).map(a=>'<circle cx="'+xx(f)+'" cy="'+yy(a.spl)+'" r="4" fill="'+colour(a.id)+'" stroke="#101c29"/>').join('');
  el('read').innerHTML=table(['Выход','Путь, м','SPL, дБ','Фаза','Δφ'],all.map(a=>[tag28(a.id)+' '+(a.id?tubeNames28[a.wall]:label(a)),n18(a.r,3),n18(a.spl,2),n18(a.phase,1)+'°',a===ref?'Опора':n18(wrap(a.phase-ref.phase),1)+'°']));
  el('read').querySelectorAll('tbody tr').forEach((row,i)=>{
   row.dataset.s28=all[i].id;row.classList.toggle('highlight',all[i]===ref);
   row.onclick=()=>{el('ref').value=all[i].id;refresh()}
  });
  const note=el('note'),ratio=Math.hypot(sum.re,sum.im)/Math.max(1e-30,...all.map(a=>Math.hypot(a.re,a.im)));
  note.className=f>=r.limitHz?'i18warn':'i18note';
  note.textContent=(f>=r.limitHz?'Выше границы модели ('+n18(r.limitHz,0)+' Гц). ':'')+(ratio>1.001?'Сумма выше':ratio<.999?'Сумма ниже':'Сумма близка к уровню')+(Math.abs(1-ratio)>.001?' самого сильного вклада на '+n18(Math.abs(20*Math.log10(Math.max(1e-12,ratio))),2)+' дБ. ':' самого сильного вклада. ')+'Оценка для длинных волн без отражений, дифракции и затенения коробом.'
 }
 slider.oninput=()=>{f=cap(+((10*10**(+slider.value/1000)).toFixed(2)));refresh()};
 num.oninput=()=>{if(num.valueAsNumber>=10&&num.valueAsNumber<=1000){f=num.valueAsNumber;refresh()}};
 num.onblur=()=>{num.value=+f.toFixed(2)};
 el('stack').onclick=()=>{chain=!chain;el('stack').textContent=chain?'От начала координат':'Сложить по очереди';refresh()};
 el('ref').onchange=refresh;
 el('fb').onclick=()=>{f=cap(r.fb);refresh()};
 cur.onclick=e=>{const m=cur.getScreenCTM();if(!m)return;const x=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()).x;f=cap(+(10*10**((x-44)/255)).toFixed(2));refresh()};
 el('csv').onclick=()=>{
  const vals=['Частота Гц;Выход;Путь м;SPL дБ;Фаза град;Re Па;Im Па;Диапазон'];
  for(const z of r.rows){
   const all=sorted(z);
   for(const a of [...all,{id:-1,re:all.reduce((a,b)=>a+b.re,0),im:all.reduce((a,b)=>a+b.im,0),spl:z.spl,phase:z.phase}])
   vals.push([z.f,a.id<0?'Сумма':label(a),a.r??'',a.spl,a.phase,a.re,a.im,z.f<r.limitHz?'Оценка':'Экстраполяция'].map(v=>typeof v==='number'?String(+v.toPrecision(10)).replace('.',','):v).join(';'))
  }
  download(p.project+' · фазы.csv','\uFEFF'+vals.join('\r\n'),'text/csv;charset=utf-8')
 };
 el('more').onclick=()=>{d.close();openPhasor15(f,null,drive,true)};
 refresh()
}

function openPhasor15(startHz,example=null,drive16=null,classic28=false){
 if(!example&&!classic28&&multi20(p))return openWaves28(startHz,drive16);
 if(p.bp22)return bp22Blocked();
 const P=Phasor15,D=$('dialog'),el=k=>$('ph'+k),dark=isDark12(),copy=o=>JSON.parse(JSON.stringify(o));
 const canBox=!example&&!!(result&&(p.vent||p.activePR25)&&!p.fold&&!p.horn&&result.fb>0);
 const initial16=example||(canBox?working(p,cooling):working({...base}));
 const changed16=Number.isFinite(drive16)&&drive16>0&&drive16!==initial16.volts;
 const project=changed16?{...initial16,volts:drive16}:initial16;
 const original=P.defaults(project,+freq);
 let s=!example&&p.phasor15?P.validate(p.phasor15):{...copy(original),mode:canBox||example?'box':'demo'};
 const sample=()=>!!example||(!canBox&&s.mode==='box');
 if(!canBox){s.angle=original.angle;s.dist=original.dist}
 if(Number.isFinite(startHz)&&startHz>=10&&startHz<=1000){
  s.hz=startHz;
  if(canBox||example){s.mode='box';s.dist=original.dist;s.angle=original.angle}
 }
 if(!canBox&&!example&&s.mode!=='measure')s.mode='demo';
 const measured=()=>s.mode==='measure',draft29=[];
 const box=()=>s.mode==='box',saved={},colors=dark?['#63d9c6','#ffb572','#bf9fff','#f892ab','#c1dc72','#7ab6ff']:['#008678','#c75a0c','#8752c8','#ce426d','#628912','#3980cb'];
 const ink=dark?'#f2f7ff':'#19364c',blue=dark?'#8dbfff':'#2057ce',muted=dark?'#bdccda':'#607386',line=dark?'#3b4d63':'#d7e1eb';
 let i=measured()?0:1,model,before,t,b,frame=0,valid=false,good=copy(s);
 const btn=(k,name,c='')=>'<button type="button" id="ph'+k+'" class="'+c+'">'+name+'</button>';
 const num=(k,v,a,z)=>'<input type="number" step="any" required min="'+a+'" max="'+z+'" id="ph'+k+'" value="'+v+'">';
 const signed=(x,n)=>(x>0?'+':'')+fmt(x,n);
 const ang=x=>x==null?'не определена':fmt(P.wrap(x),1)+'°';
 const db=x=>x==null?'−∞':fmt(x,2);
 const pa=x=>x===0?'0':Math.abs(x)<.001?x.toExponential(2).replace('.',','):fmt(x,Math.abs(x)<.1?4:Math.abs(x)<10?3:2);
 const level=r=>pa(r.amp)+' Па · '+db(r.db)+' дБ';
 const legend=(c,x)=>'<span class="phKey" style="--key:'+c+'">'+x+'</span>';
 const label=(txt,key,v,a,h)=>'<label>'+txt+num(key,v,a,h)+'</label>';
 const letter=j=>String.fromCharCode(65+j);
 D.classList.add('phDialog15');
 modal('Фаза · сложение давлений',
 '<div id="phApp"><div class="phRow phTop"><div class="phTabs">'+btn('Box',canBox?project.activePR25?'Динамик и ПИ':'Динамик и порт':'Учебный ФИ')+btn('Demo','Отдельные источники')+btn('Planar29','Планар · замеры')+'</div>'+
 '<label class="phRow" for="phHz">Частота, Гц '+num('Hz',s.hz,10,1000)+'</label><input id="phSlider" type="range" min="0" max="2000" step="1" aria-label="Частота от 10 до 1000 Гц">'+btn('Fb','На частоту Fb')+'</div>'+
 '<div id="phStatus" role="status"></div>'+
 '<div class="phGrid"><section class="phCard phPlot"><div class="phRow"><strong>Давление в точке</strong><small>Па RMS · векторы</small></div>'+
 '<div class="phMain"><div id="phDial"></div><div class="phSummary"><div id="phVerdict" aria-live="polite"></div><div id="phParts"></div></div></div></section>'+
 '<section id="phControls" class="phCard"></section>'+
 '<section class="phCard phChart"><div class="phRow"><strong>Уровень и фаза</strong><small>10–1000 Гц · нажмите на кривую, чтобы выбрать частоту</small></div>'+
 '<div class="phRow" id="phLines" role="group" aria-label="Видимость кривых. Выбор не меняет расчёт суммы"></div>'+
 '<canvas id="phGraph" aria-label="Уровень звукового давления в дБ и фаза в градусах. Выберите частоту щелчком."></canvas></section>'+
 '<section class="phCard phExplain"><div class="phRow"><strong>Сравнение</strong>'+btn('Pin','Взять за «До»')+btn('Restore','Вернуть «До»')+'</div>'+
 '<div id="phCompare"></div><div id="phWhy"></div><div id="phChanges"></div></section></div>'+
 '<div class="phFooter"><details><summary>Инженерный режим · составляющие фазы, формулы и ограничения</summary><div id="phMath"></div></details>'+btn('Save','Сохранить в проект','primary')+'</div></div>');
 const app=el('App'),graph=el('Graph'),ctx=graph.getContext('2d');
 const sampleNote='Учебный пример · отдельно от проекта. Сохранение отключено. ';
 const tool='Расчётная модель · Оценка. Измерение отсутствует.';
 const axes=(key,q)=>['x','y','z'].map(k=>label(k.toUpperCase()+', м',key+k,q[k],-100,100)).join('');
 function controls(){
  el('App').classList.toggle('planar29',measured());el('Box').setAttribute('aria-pressed',box());
  el('Save').disabled=sample()||changed16;
  el('Save').textContent=sample()?'Пример · без сохранения':changed16?'Пробный сигнал · без сохранения':'Сохранить в проект';
  el('Demo').setAttribute('aria-pressed',s.mode==='demo');el('Planar29').setAttribute('aria-pressed',measured());
  el('Fb').hidden=!box();
  const u=s.src[i];
  const body=el('Controls');
  body.innerHTML=box()?
    '<div class="phRow"><strong>Точка у короба</strong>'+btn('Project',sample()?'Вернуть точку':'Из проекта')+'</div>'+
    '<h3>'+esc(project.name)+'</h3><div class="phForm phTwo">'+label('Радиус, м','Dist',s.dist,.25,100)+label('Угол, °','Angle',s.angle,-80,80)+'</div>'+
    '<p>В горизонтальной плоскости через центр фасада. Положительный угол направлен вправо. Точка меняется только в этом окне.</p>'+
    (project.activePR25?'<div id="phBoxNote"></div><p>Суммируются давления динамика и ПИ. Отдельное излучение утечки принято равным нулю.</p>':'<div id="phBoxNote"></div><p>Короб излучает через порт. Фаза зависит от всей акустической нагрузки и пути до слушателя. В сумме также учтена расчётная утечка в точке диффузора.</p>'):
    '<div class="phRow"><strong>Источники</strong>'+btn('Add','Добавить')+btn('Remove','Убрать')+'</div>'+
    '<div class="phRow phPick">'+s.src.map((v,j)=>'<button type="button" data-j="'+j+'" aria-pressed="'+(j===i)+'">'+legend(colors[j],letter(j))+'</button>').join('')+'</div>'+
    '<div class="phForm">'+label('Па на 1 м','Amp',u.a,0,1000)+label('Фаза, °','Phi',u.phi,-360,360)+label('Задержка, мс','Ms',u.ms,0,100)+axes('S',u)+'</div>'+
    '<label class="phInvert"><input type="checkbox" id="phInv" '+(u.inv?'checked':'')+'> Сменить полярность '+letter(i)+'</label>'+
    '<div class="phRow"><strong>Слушатель</strong>'+label('Скорость, м/с ','Speed',s.speed,300,380)+'</div><div class="phForm">'+axes('L',s.point)+'</div>'+
    '<div class="phRow phQuick">'+btn('Same','B = 0°')+btn('Opp','B = 180°')+btn('Equal','B = A, Па')+btn('Example','Пример 1 + 0,8 Па')+'</div>';
  if(box()){
   el('Project').onclick=()=>{s.dist=project.dist;s.angle=project.angle;refresh()};
  }else{

   if(measured()){
    const trace=u.curve29;
    for(const node of [...body.children].slice(2))node.remove();
    body.querySelector('strong').textContent='Выходы';
    for(const pick of body.querySelectorAll('[data-j]')){
     const q=s.src[+pick.dataset.j];
     const pos=s.src.slice(0,+pick.dataset.j).filter(v=>v.curve29&&v.active29!==false).length;
     pick.querySelector('.phKey').style.setProperty('--key',q.curve29&&q.active29!==false?colors[pos]:muted);
     pick.append(q.curve29?q.active29===false?' выкл.':' ✓':'');
    }
    body.insertAdjacentHTML('beforeend',
     '<div class="phRow"><strong>'+letter(i)+' · '+(trace?trace.length+' точек':'Гц · дБ SPL · °')+'</strong>'+btn('File29','Из файла')+btn('Apply29','Принять','primary')+'</div>'+
     '<input type="file" id="phRead29" accept=".frd,.txt,.csv,.tsv" hidden>'+
     '<textarea id="phText29" aria-label="Замер выхода '+letter(i)+'" rows="3" style="width:100%;margin-top:5px;resize:vertical" placeholder="Вставьте три столбца из REW или таблицы"></textarea>'+
     '<small id="phError29" role="status" style="color:var(--warn)"></small>'+
     '<div class="phForm phTwo">'+label('Замер, м','Ref29',u.ref29??1,.01,100)+label('До слушателя, м','To29',u.to29??1,.01,100)+
     label('Доп. задержка, мс','Ms',u.ms,0,100)+label('Скорость, м/с','Speed',s.speed,300,380)+'</div>'+
     '<div class="phRow"><label class="phInvert"><input type="checkbox" id="phActive29" '+(trace&&u.active29!==false?'checked':'')+(trace?'':' disabled')+'> Открыт</label>'+
     '<label class="phInvert"><input type="checkbox" id="phInv" '+(u.inv?'checked':'')+'> Инверсия</label></div>'+
     '<p>Загрузите каждый выход отдельно, например A — диффузор, B — устье. Нужны общий уровень и единая временная привязка. Фаза канала уже в замере. Исключите закрытые выходы.</p>');
    const ta=el('Text29'),file=el('Read29'),err=el('Error29');
    ta.value=draft29[i]??(trace?trace.map(row=>row.join('\t')).join('\n'):'');
    ta.oninput=()=>{draft29[i]=ta.value;err.textContent='Нажмите «Принять», чтобы обновить кривую.'};
    el('File29').onclick=()=>file.click();
    file.onchange=async()=>{
     try{const f=file.files[0];if(!f)return;if(f.size>3000000)throw RangeError('Максимум 3 МБ.');
      const raw=await f.text();if(!file.isConnected)return;ta.value=raw;ta.oninput();
     }catch(e){err.textContent=e.message}
    };
    if(draft29[i]!=null)err.textContent='Нажмите «Принять», чтобы обновить кривую.';
    el('Apply29').onclick=()=>{
     try{
      const curve29=P.parse29(ta.value);
      if(body.querySelector('input:invalid'))throw RangeError('Проверьте расстояния, задержку и скорость.');
      const proposal={...s,src:s.src.map((v,j)=>j===i?{...u,curve29,active29:true}:v)};
      P.solve(proposal,project,true);
      draft29[i]=undefined;s=proposal;refresh();
     }catch(e){err.textContent=e.message+' Кривая не изменена.'}
    };
   }
   el('Add').disabled=s.src.length>=6;el('Remove').disabled=s.src.length<=2;
   for(const pick of body.querySelectorAll('[data-j]'))pick.onclick=()=>{i=+pick.dataset.j;controls()};
   el('Add').onclick=()=>{i=s.src.length;s.src.push({...s.src[i-1],curve29:null,...(measured()?{inv:false,ms:0,to29:1,ref29:1}:{}),x:Math.min(100,s.src[i-1].x+.3)});refresh()};
   el('Remove').onclick=()=>{draft29.splice(i,1);s.src.splice(i,1);i=Math.min(i,s.src.length-1);refresh()};
   if(!measured()){
   const editB=fn=>()=>{i=1;fn(s.src[1]);refresh()};
   el('Same').onclick=editB(v=>v.phi=0);el('Opp').onclick=editB(v=>v.phi=180);
   el('Equal').onclick=editB(v=>v.a=s.src[0].a);
   el('Example').onclick=()=>{s={...s,...P.defaults(project,s.hz),dist:s.dist,angle:s.angle};i=1;refresh()};
   }
  }
  body.oninput=e=>{
   const a=e.target,k=a.id.slice(2);if(k==='Text29'||k==='Read29')return;
   if(!a.validity.valid)return fail('Проверьте поле «'+a.parentNode.firstChild.textContent.trim()+'» и допустимые значения.');
   const v=a.valueAsNumber;
   if(k==='Dist')s.dist=v;else if(k==='Angle')s.angle=v;else if(k==='Speed')s.speed=v;
   else if(k==='Inv')u.inv=a.checked;
   else if(k==='Ref29')u.ref29=v;else if(k==='To29')u.to29=v;
   else if(k==='Active29'){u.active29=a.checked;refresh();return}
   else if(k==='Phi')u.phi=v;else if(k==='Ms')u.ms=v;else if(k==='Amp')u.a=v;
   else if(k[0]==='L')s.point[k[1]]=v;else if(k[0]==='S')u[k[1]]=v;
   if(body.querySelector('input:invalid'))return fail('Проверьте выделенные поля.');
   calculate()
  };
 }
 function refresh(){controls();calculate()}
 function fail(msg){
  valid=false;el('Status').textContent=msg;el('Status').className='bad';
  app.classList.add('phStale');el('Pin').disabled=el('Save').disabled=true;
 }
 function calculate(){
  try{
   const next=P.solve(s,project,true);
   if(next.range29)s.hz=clamp(s.hz,...next.range29);
   if(!saved[s.mode]||String(next.range29)!==String(saved[s.mode].model.range29))saved[s.mode]={state:copy(s),model:next};
   before=saved[s.mode];model=next;good=copy(s);
   valid=true;app.classList.remove('phStale');el('Pin').disabled=false;el('Save').disabled=sample()||changed16;
   read()
  }catch(e){fail(e.message)}
 }
 function read(){
  if(!valid)return;
  try{
   t=model.probe(s.hz);b=model===before.model?t:before.model.probe(s.hz);
   const over=box()&&s.hz>model.limit;
   el('Status').className=over?'warn':'';
   el('Status').textContent=(sample()?sampleNote:'')+(changed16&&box()?'Отдельный тон из раздела «Воздух», отсчёт от его входного сигнала. ':'')+tool+(box()?(over?' Выше '+fmt(model.limit,0)+' Гц результат не подтверждён.':' Предел модели '+fmt(model.limit,0)+' Гц.'):' Прямой звук без отражений.'+(!canBox&&!example?' В проекте нет открытого ФИ. Выберите «Учебный ФИ» для примера.':''));
   if(box()){
    el('Fb').textContent='Fb · '+fmt(model.fb,1)+' Гц';el('Fb').disabled=model.fb<10||model.fb>1000;
    el('BoxNote').textContent=fmt(project.volts,2)+' В RMS · '+fmt(project.speed,1)+' м/с · ФВЧ '+(project.hp||'выкл.')+' · ФНЧ '+(project.lp||'выкл.')+' · фильтры в Гц';
   }
   if(model.range29)el('Status').textContent='По замерам · открыты '+t.parts.map(r=>r.name).join(', ')+' · общая полоса '+model.range29.join('–')+' Гц. Перенос в другую точку приближённый.';
   if(document.activeElement!==el('Hz'))el('Hz').value=+s.hz.toFixed(4);
   const slide=1000*Math.log10(s.hz/10);
   el('Slider').value=slide;el('Slider').style.setProperty('--pc',slide/20+'%');
   el('Verdict').innerHTML='<small>Сумма · '+fmt(s.hz,2)+' Гц</small><strong>'+pa(t.amp)+' Па</strong>'+db(t.db)+' дБ · фаза '+ang(t.phase);
   el('Parts').innerHTML='<div class="phCells"><small>Выход</small><small>Па / дБ</small><small>Фаза</small><small>Δ к 1</small>'+
    t.parts.map((a,j)=>legend(colors[j],(box()?(j+1)+' · ':'')+a.name)+'<span>'+pa(a.amp)+'<small>'+db(a.db)+'</small></span><span>'+(a.phase==null?'—':ang(a.phase))+'</span><span>'+(j&&a.delta!=null?ang(a.delta):'—')+'</span>').join('')+'</div>';
   legendLines();compare();dial();math();paint();
  }catch(e){fail(e.message)}
 }
 function compare(){
  const row=(name,r)=>'<div><small>'+name+'</small><b>'+level(r)+'</b>'+ang(r.phase)+'</div>';
  const dd=t.db==null||b.db==null?'':(' · '+signed(t.db-b.db,2)+' дБ');
  el('Compare').innerHTML='<div class="phPair">'+row('До',b)+row('После',t)+'</div><strong>Δ '+signed(t.amp-b.amp,3)+' Па'+dd+'</strong>';
  const sum=t.parts.reduce((v,u)=>v+u.amp,0),cy=t.parts.length===2?Math.abs(t.parts[1].delta):0;
  let why=!sum?'Все вклады равны нулю.':!t.amp?'Векторы полностью компенсируют друг друга. При нуле давления фаза не определена.':
   Math.abs(t.amp-sum)<1e-9*sum?'Вклады направлены одинаково или звучит один источник.':
   Math.abs(cy-180)<.01?'Одна волна повышает давление, другая его понижает. Амплитуды разные, поэтому остаётся их разность.':
   'Из-за разности фаз вклады частично компенсируются. При совпадении фаз получилось бы '+pa(sum)+' Па.';
  if(t.gain!=null)why+=' Относительно первого выхода '+signed(t.gain,2)+' дБ.';
  if(box()){
   const [cone,port,leak]=t.parts,pair=P.sum([cone.v,port.v]),delta=port.delta;
   let reason;
   if(delta==null)reason='Один из двух вкладов равен нулю. Разность фаз не определена.';
   else if(!pair.amp)reason=project.activePR25?'Диффузор и ПИ гасят друг друга.':'Диффузор и порт полностью гасят друг друга.';
   else{
    const rel=Math.cos(delta*Math.PI/180);
    reason=(project.activePR25?'ПИ':'Порт')+' относительно диффузора · '+ang(delta)+'. '+(Math.abs(rel)<1e-7?'При 90° складываются квадраты амплитуд.':rel>0?'Вклады усиливают друг друга.':'Вклады частично гасят друг друга.');
   }
   why=project.activePR25?reason+' Суммарное давление '+pa(t.amp)+' Па.':reason+' Вместе без утечки '+pa(pair.amp)+' Па. С учётом утечки '+pa(t.amp)+' Па.';
   if(t.gain!=null)why+=' К диффузору '+signed(t.gain,2)+' дБ.';
  }
  el('Why').textContent=why;
  const a=before.state,changes=[];
  const change=(x,y,k)=>{if(x!==y)changes.push(k+' '+String(x).replace('.',',')+' → '+String(y).replace('.',','))};
  if(box()){change(a.dist,s.dist,'Радиус, м');change(a.angle,s.angle,'Угол, °')}
  else{
   change(a.speed,s.speed,'Скорость, м/с');change(a.src.length,s.src.length,'Источников');
   for(const k of ['x','y','z'])change(a.point[k],s.point[k],'Точка '+k+', м');
   s.src.forEach((v,j)=>{const u=a.src[j];if(!u)return;
    for(const [k,label] of Object.entries({a:'Па',phi:'°',ms:'мс',x:'x, м',y:'y, м',z:'z, м'}))change(u[k],v[k],letter(j)+' · '+label);
    if(measured()){
     change(u.ref29??1,v.ref29??1,letter(j)+' · замер, м');change(u.to29??1,v.to29??1,letter(j)+' · путь, м');
     change(u.curve29&&u.active29!==false?'вкл.':'выкл.',v.curve29&&v.active29!==false?'вкл.':'выкл.',letter(j));
     if(JSON.stringify(u.curve29)!==JSON.stringify(v.curve29))changes.push(letter(j)+' · изменён замер');
    }
    change(u.inv?'−':'+',v.inv?'−':'+',letter(j)+' · полярность')
   });
  }
  el('Changes').textContent=changes.join(' · ')||'Измените один параметр. Частота общая для обеих кривых.';
 }
 function dial(){
  const path=[[0,0]];
  for(const {v} of t.parts){const a=path.at(-1);path.push([a[0]+v[0],a[1]+v[1]])}
  const max=Math.max(b.amp,t.amp,...b.parts.map(r=>r.amp),...t.parts.map(r=>r.amp),...path.map(v=>Math.hypot(...v)))||1;
  const k=115/max,xy=v=>[150+v[0]*k,150-v[1]*k];
  let g='<svg viewBox="0 0 300 300" role="img" aria-label="Фазовые стрелки источников и их векторная сумма">'+
   '<g fill="none" stroke="'+line+'">'+[.25,.5,.75,1].map(x=>'<circle cx="150" cy="150" r="'+x*115+'"/>').join('')+
   '<path d="M26 150H274M150 26V274M69 69L231 231M69 231L231 69"/></g>'+
   '<g fill="'+muted+'" font-size="12" text-anchor="middle"><text x="150" y="17">+90°</text><text x="150" y="293">−90°</text><text x="286" y="154">0°</text><text x="16" y="154">180°</text></g>';
  const names=[],shafts=[];
  function arrow(p0,p1,c,w,ghost,title){
   const [x,y]=xy(p0),[a,b]=xy(p1),r=Math.hypot(a-x,b-y);
   if(r<.25)return;
   if(!ghost)shafts.push([x,y,a-x,b-y,r*r]);
   const theta=Math.atan2(b-y,a-x)*180/Math.PI,size=Math.min(r*.5,6+w);
   g+='<g transform="translate('+x+' '+y+') rotate('+theta+')" opacity="'+(ghost?.72:1)+'"><title>'+esc(title)+'</title>'+
    '<path d="M0 0 H'+(r-.6*size)+'" stroke="'+c+'" stroke-width="'+w+'" '+(ghost?'stroke-dasharray="4 4"':'')+'/>'+
    '<path d="M'+r+' 0 l-'+size+' '+(-size*.49)+' v'+(.98*size)+' Z" fill="'+c+'"/></g>';
  }
  arrow([0,0],b.v,muted,5,true,'До');
  for(let j=1;j<t.parts.length;j++)arrow(path[j],path[j+1],colors[j],2,true,'Сложение');
  arrow([0,0],t.v,blue,6,false,'Сумма');
  t.parts.map((r,j)=>({...r,j})).sort((u,v)=>v.amp-u.amp).forEach((a,j,all)=>{
   if(!a.amp)return;
   const coincident=all.slice(j+1).filter(v=>Math.hypot(v.v[0]-a.v[0],v.v[1]-a.v[1])*k<2).length;
   arrow([0,0],a.v,colors[a.j],2.8+coincident*2.6,false,a.name);
   const [x,y]=xy(a.v);
   g+='<circle cx="'+x+'" cy="'+y+'" r="'+(3.7+coincident*1.7)+'" fill="'+colors[a.j]+'"/>';
   names.push({x,y,key:box()?String(a.j+1):a.name,color:colors[a.j]});
  });
  if(t.amp){
   const [x,y]=xy(t.v);
   g+='<circle cx="'+x+'" cy="'+y+'" r="6" fill="none" stroke="'+blue+'" stroke-width="2"/>';
   names.unshift({x,y,key:'Σ',color:blue})
  }
  const placed=[];
  for(const tag of names){
   let best=-Infinity,tx=tag.x,ty=tag.y;
   for(const radius of [15,22,30])for(let n=0;n<16;n++){
    const angle=n*Math.PI/8,xx=tag.x+radius*Math.sin(angle),yy=tag.y+radius*Math.cos(angle);
    if(xx<32||xx>268||yy<28||yy>272)continue;
    let room=Math.min(16,Math.hypot(xx-150,yy-150));
    for(const [x,y] of placed)room=Math.min(room,Math.hypot(xx-x,yy-y)-5);
    for(const [x,y,dx,dy,len] of shafts){
     const u=Math.min(1,Math.max(0,((xx-x)*dx+(yy-y)*dy)/len));
     room=Math.min(room,Math.hypot(xx-x-u*dx,yy-y-u*dy));
    }
    const score=room-.26*radius-.001*n;
    if(score>best){best=score;tx=xx;ty=yy}
   }
   placed.push([tx,ty]);
   g+='<text x="'+tx+'" y="'+(ty+4)+'" fill="'+tag.color+'" style="stroke:var(--phPaper);stroke-width:3px;paint-order:stroke" text-anchor="middle" font-size="13" font-weight="700">'+tag.key+'</text>'
  }
  el('Dial').innerHTML=g+'<circle cx="150" cy="150" r="3.5" fill="'+ink+'"/></svg><small>'+legend(blue,'Σ')+' · круг '+pa(max)+' Па</small>';
 }
 // Visibility affects only painting. All active acoustic contributions
 // remain in the complex sum, numeric table and vector diagram.
 const mutedLines={box:new Set(),demo:new Set(),measure:new Set()};
 function lines(){
  return [
   {id:'old',label:'Σ до',color:muted,dash:[5,4],data:before.model,width:2.6},
   ...t.parts.map((a,j)=>({id:String(j),label:a.name,color:colors[j],dash:box()&&j===2?[2,3]:[],data:model,index:j,width:1.55,probe:a})),
   {id:'sum',label:'Σ сейчас',color:blue,dash:[],data:model,width:2.35,probe:t}
  ]
 }
 function legendLines(){
  const root=el('Lines'),hidden=mutedLines[s.mode],items=lines();
  if(items.every(a=>hidden.has(a.id)))hidden.delete('sum');
  const stamp=s.mode+'-'+items.map(a=>a.label).join('|');
  if(root.dataset.list===stamp)return;
  root.dataset.list=stamp;
  root.innerHTML=items.map(a=>'<button type="button" aria-pressed="'+(!hidden.has(a.id))+'" data-curve="'+a.id+'" title="Показать или скрыть кривую. Сумма сохранится">'+legend(a.color,a.label)+'</button>').join('');
  root.onclick=e=>{
   const button=e.target.closest('button[data-curve]');if(!button)return;
   const key=button.dataset.curve;
   if(hidden.has(key))hidden.delete(key);
   else{
    if(items.filter(a=>!hidden.has(a.id)).length===1)return;
    hidden.add(key)
   }
   button.setAttribute('aria-pressed',String(!hidden.has(key)));paint()
  };
 }
 function paint(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
 function draw(){
  const W=graph.clientWidth,H=graph.clientHeight,dpr=Math.min(2,devicePixelRatio||1);
  if(!(W&&H&&model&&t))return;
  graph.width=W*dpr;graph.height=H*dpr;ctx.scale(dpr,dpr);
  const x0=42,x1=W-18,X=f=>x0+(x1-x0)*Math.log10(f/10)/2;
  const y0=14,y1=Math.round(H*.5),z0=y1+22,z1=H-24;
  const levels=[];
  const curves=lines().filter(a=>!mutedLines[s.mode].has(a.id));
  const select=(a,r)=>a.index==null?r:r.traces[a.index];
  for(const a of curves)for(const r of a.data.rows){
   const value=select(a,r).db;
   if(value!=null)levels.push(value)
  }
  const hi=levels.length?Math.ceil((Math.max(...levels)+2)/5)*5:100;
  const low=levels.length?Math.min(...levels):hi-20,span=Math.max(20,Math.min(120,Math.ceil((hi-low+2)/20)*20));
  const Y=d=>y0+(hi-d)*(y1-y0)/span,Z=d=>z0+(180-d)*(z1-z0)/360;
  function stroke(x,y,u,v,c){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=c;ctx.lineWidth=1;ctx.stroke()}
  ctx.font='11px "Segoe UI", sans-serif';ctx.fillStyle=muted;ctx.textAlign='right';ctx.textBaseline='middle';
  if(box()&&model.limit<1000){
   ctx.fillStyle=dark?'#ffad5f12':'#ee842318';
   const a=X(Math.max(10,model.limit));ctx.fillRect(a,y0,x1-a,z1-y0);ctx.fillStyle=muted;
  }
  for(let i=0;i<=4;i++){
   const d=hi-i*span/4,y=Y(d);
   stroke(x0,y,x1,y,line);ctx.fillText(d+(i?'':' дБ'),x0-5,y,36);
  }
  for(const d of [-180,0,180]){
   stroke(x0,Z(d),x1,Z(d),line);ctx.fillText(d+'°',x0-5,Z(d));
  }
  ctx.textAlign='center';
  for(const f of W<430?[10,30,100,300,1000]:[10,20,30,50,100,200,300,500,1000]){
   const x=X(f);stroke(x,y0,x,y1,line);stroke(x,z0,x,z1,line);ctx.fillText(f,x,H-10)
  }
  for(const [key,fn,top,btm] of [['db',Y,y0,y1],['phase',Z,z0,z1]]){
   ctx.save();ctx.beginPath();ctx.rect(x0,top-2,x1-x0,btm-top+4);ctx.clip();
   for(const series of curves){
    ctx.strokeStyle=series.color;ctx.lineWidth=series.width;ctx.setLineDash(series.dash);ctx.beginPath();
    let last=null;
    for(const a of series.data.rows){
     const v=select(series,a)[key];if(v==null){last=null;continue}
     if(last==null||key==='phase'&&Math.abs(v-last)>180)ctx.moveTo(X(a.f),fn(v));
     else ctx.lineTo(X(a.f),fn(v));last=v
    }
    ctx.stroke()
   }
   ctx.restore();
   stroke(X(s.hz),top,X(s.hz),btm,muted);
   for(const series of curves){
    const value=(series.probe||b)[key];if(value==null)continue;
    const pos=fn(value);if(pos>btm||pos<top)continue;
    ctx.beginPath();ctx.arc(X(s.hz),pos,series.id==='sum'?4:3,0,Math.PI*2);
    ctx.fillStyle=series.color;ctx.fill()
   }
   if(t[key]==null&&!mutedLines[s.mode].has('sum')){
    ctx.fillStyle=muted;ctx.fillText(key==='db'?'Нулевое давление · −∞ дБ':'Фаза не определена',(x0+x1)/2,(top+btm)/2-9);
   }
  }
  ctx.fillStyle=muted;ctx.fillText("Гц",x1,z0-10);
 }
 function math(){
  const z=v=>pa(v[0])+' '+(v[1]<0?'−':'+')+' j'+pa(Math.abs(v[1]));
  let out='<div class="phScroll"><table><thead><tr><th>Выход</th><th>У источника</th><th>Задержка</th><th>Полярность</th><th>Внешний путь</th><th>В точке</th><th>Давление, Па</th></tr></thead><tbody>';
  for(const a of (t.raw||t.parts))out+='<tr><td>'+a.name+'</td><td>'+ang(a.origin)+'</td><td>'+ang(a.delay)+'</td><td>'+(a.pol?'− (180°)':'+ (0°)')+'</td><td>'+ang(a.path)+(a.r?' · '+fmt(a.r,3)+' м':'')+'</td><td>'+ang(a.phase)+'</td><td>'+z(a.v)+'</td></tr>';
  out+='</tbody></table></div><p>Фазы по модулю 360°, отсчёт против часовой стрелки, exp(+jωt). Пунктир на круге показывает исходную сумму и перенос векторов. Δ к 1 — фаза выхода минус фаза первого. Сумма '+z(t.v)+' Па. L = 20 log₁₀(|Σpᵢ| / 20 мкПа). При точной компенсации уровень −∞ дБ. На графике область ниже нижней границы обрезана. Разрывы фазы при переходе через ±180° естественны.</p>';
  if(measured()){
   el('Math').innerHTML=out+'<p>Для замера SPL на расстоянии r₀: p = 20 мкПа × 10^(SPL/20) × r₀/r. К измеренной фазе добавляются только внешний путь −360° f (r−r₀)/c, дополнительная задержка и полярность. Если вклад уже измерен у слушателя, задайте одинаковые расстояния. Для другого расстояния применено приближение точечного источника в свободном поле, неприменимое в ближнем поле и при отражениях.</p><p>Между точками интерполируются дБ по логарифму частоты и фаза по кратчайшей дуге линейно по частоте. Шаг замера должен обеспечивать изменение фазы менее 180° между точками. Используются общая полоса и единый уровень возбуждения. Реальный провал ограничен погрешностью измерений.</p>';return
  }
  if(box()){
   const a=t.raw[0];
   out+=project.activePR25?'<p>Сумма давлений мембран учитывает фазу механической нагрузки и задержку от каждой точки монтажа. Нулевая компонента утечки означает, что она влияет только на нагрузку. Для боковых и тыльных ПИ принята общая опора 2π без дифракции. Оценка на длинных волнах в пределах '+fmt(model.limit,0)+' Гц. Для ПИ pᵢ = jρf Uᵢ ⟨exp(−jk(r−R))/r⟩. R отсчитывается от центра фасада. У источника учтены механическая нагрузка, фильтры сигнала и фаза перехода от объёмной скорости к давлению.</p>':'<p>В таблице выше приведены отдельные выходы. Для графиков и стрелок мы складываем комплексные давления всех окон порта в одной точке и отделяем от диффузора эквивалентную утечку. Скрытие кривой не меняет сумму.</p>'+
    '<p>'+(sample()?'Учебный ФИ, ':'ФИ проекта, ')+fmt(s.dist,2)+' м, '+fmt(s.angle,1)+'°. Давление pᵢ = jρf Uᵢ ⟨exp(−jk(r−R))/r⟩, где k = 2πf/c, R — радиус до слушателя от центра фасада, скобки означают среднее по площади выхода. Общая задержка R/c вычтена как на основной АЧХ. Фаза у источника включает оформление, фильтры и переход от объёмной скорости U к давлению. Знак порта следует из его потока. Отдельной инверсии или задержки нет.</p>'+
    '<p>* На позиции диффузора его собственный вклад '+z(a.cone)+' Па и сосредоточенная утечка '+z(a.leak)+' Па. Утечка отдельного отверстия не образует. Приняты малый сигнал, жёсткий бесконечный экран и равномерные скорости по окнам. Выше '+fmt(model.limit,0)+' Гц оценка не подтверждена. Для длинного канала продольные моды могут ограничить диапазон раньше.</p>'+
    '<p><a target="_blank" rel="noopener noreferrer" href="https://www.renatogiussani.it/pdf/Vented-Box-Loudspeaker-Systems-Part-1-Small-Signal-Analysis.pdf">R. H. Small, 1973 · ФИ</a> · <a target="_blank" rel="noopener noreferrer" href="https://www.comsol.com/model/baffled-piston-radiation-10137">COMSOL · излучение поршня</a></p>';
  }else out+='<p>Для идеальных когерентных точечных источников pᵢ = ±Aᵢ (1 м / rᵢ) exp[j(φᵢ − 2πf(τᵢ + (rᵢ − 1 м)/c))]. A и φ задают давление на 1 м до отдельной задержки τ и смены полярности. Эти исходные амплитуды и фазы постоянны на всей полосе. Расстояние r вычисляется по координатам в метрах. Скорость звука задаётся отдельно. Частота и точка общие для всех выходов одного расчёта.</p>';
  el('Math').innerHTML=out+'<p>Отражения, вибрация корпуса и нелинейности не учтены. Для конкретного планара нужны схема камер, размеры, сечения и потери каналов, T/S, положение головки и открытых наружу устьев либо синхронные комплексные отклики каждого выхода. Пример с точечными источниками не предсказывает АЧХ планара.</p>'+
   '<p>Для проверки микрофоном зафиксируйте точку, ориентацию короба, сигнал, напряжение, фильтры и общую временную привязку. Сверки с замером нет. <a target="_blank" rel="noopener noreferrer" href="https://musicweb.ucsd.edu/~trsmyth/funAudio/funAudio.pdf#page=15">UC San Diego · сложение волн</a></p>';
 }
 function at(f){
  if(!Number.isFinite(f)||f<10||f>1000)return fail('Частота от 10 до 1000 Гц.');
  if(measured()&&model?.range29&&(f<model.range29[0]||f>model.range29[1])){
   if(document.activeElement===el('Hz'))return fail('Введите частоту в общей полосе '+model.range29.join('–')+' Гц.');
   f=clamp(f,...model.range29);
  }
  s.hz=f;
  if(!valid&&!el('Controls').querySelector('input:invalid'))calculate();else read()
 }
 el('Hz').oninput=e=>at(e.target.valueAsNumber);
 el('Slider').oninput=e=>at(+(10*10**(e.target.valueAsNumber/1000)).toFixed(2));
 el('Fb').onclick=()=>model&&at(model.fb);
 function pick(e){
  const rect=graph.getBoundingClientRect(),x=clamp((e.clientX-rect.left-42)/(rect.width-60),0,1);
  at(+(10*100**x).toFixed(2))
 }
 graph.onpointerdown=e=>{graph.setPointerCapture(e.pointerId);pick(e)};
 graph.onpointermove=e=>{if(graph.hasPointerCapture(e.pointerId))pick(e)};
 function mode(next){
  if(!valid&&!measured()){s={...copy(good),hz:s.hz};i=Math.min(i,s.src.length-1)}
  s.mode=next;refresh()
 }
 el('Box').onclick=()=>mode('box');
 el('Demo').onclick=()=>mode('demo');
 el('Planar29').onclick=()=>{i=0;mode('measure')};
 el('Pin').onclick=()=>{if(valid){before=saved[s.mode]={state:copy(s),model};read()}};
 el('Restore').onclick=()=>{
  const q=saved[s.mode]?.state||original;
  if(box()){s.angle=q.angle;s.dist=q.dist}
  else{draft29.length=0;s.point=copy(q.point);s.src=copy(q.src);s.speed=q.speed;i=Math.min(i,s.src.length-1)}
  refresh()
 };
 el('Save').onclick=()=>{
  if(!valid||sample()||changed16)return;
  const data=P.validate(!canBox?{...s,dist:p.phasor15?.dist??p.dist,angle:p.phasor15?.angle??p.angle}:s);remember();p={...p,phasor15:data};D.close();render();notify('Параметры сложения фаз сохранены в проекте.')
 };
 const observer=new ResizeObserver(paint);observer.observe(graph);
 D.addEventListener('close',()=>{observer.disconnect();cancelAnimationFrame(frame);D.classList.remove('phDialog15')},{once:true});
 refresh()
}

const peak=k=>result.rows.reduce((a,b)=>a[k]>=b[k]?a:b);
function inspect(song13=null){
 if(p.bp22)return bp22Issues();
 const list=[],add=(s,level='bad')=>list.push({s,level}),{u,v,eq}=port(),m=Math.min(p.x,p.y,DW29.dim(p)[0]-p.x,DW29.dim(p)[1]-p.y)-p.diam/2;
 if(DW29.on(p)&&DW29.problem(p))add(DW29.problem(p));
 shape29.issues(p,add);
 const realShape29=shape29.active(p);
 if(p.activePR25){const a=p.pr25,why=PR25.fault(p),pi=(s,level='warn')=>list.push({s,level,pi25:true});if(why)pi(why,'bad');if(PR25.buried(p))pi('Проверьте внутренний зазор ПИ. Габаритные объёмы с запасом на ход пересекаются.');if(!a.disp)pi('Не задано вытеснение ПИ. Сейчас принято 0 л.');if(a.example||a.estimated)pi('Проверьте паспорт и размеры ПИ. В проекте есть стартовые значения.');if(!a.x)pi('Не задан Xmax ПИ. Ход рассчитан без проверки предела.');else if(result?.pr25){const b=peak('prExc');if(b.prExc>a.x)pi('Ход одного ПИ '+fmt(b.prExc,1)+' мм при '+fmt(b.f)+' Гц превышает Xmax. Снизьте напряжение или настройте срез по низким.')}}
 if(hasTwin21(p)){const issue=twinProblem21(p);if(issue)list.push({s:issue,level:'bad',twin21:true});for(const [i,d] of Drivers29.extra(p).entries()){const v=ventClearance(Drivers29.local(p,d));if(v.minGap<=0||v.minGap<p.ventMin)list.push({s:'Недостаточный зазор у динамика '+(i+2)+'. Проверьте глубину и препятствия.',level:'bad',twin21:true})}}
 if(p.mount==='flush'&&p.flange>=p.t)add('Выборка под фланец проходит насквозь. Увеличьте толщину фасада или выберите наружный монтаж.');
 if(isPair(p)){
  const error=Isobaric29.issue(p);
  if(error)add(error);
  for(const warning of Isobaric29.warnings(p))add(warning,'warn')
 }
 if(p.contour29){
  const msg=Frame29.reference(p)||(!realShape29&&!p.bp22&&Frame29.mounted(p,...DW29.dim(p).slice(0,2)))||Frame29.divider(p);
  if(msg)add(msg)
 }else if(!realShape29&&m<0)add('Динамик выходит за границу фасада. Увеличьте панель или сдвиньте центр.');
 else if(!realShape29&&m<p.t)add('Фланец заходит на область боковых стенок. Проверьте вырез и крепёж.','warn');
 if(!p.contour29&&p.cut>=p.diam)add('Монтажный вырез должен быть меньше фланца.');
 if(!p.contour29&&!realShape29&&p.cut&&m+(p.diam-p.cut)/2<p.t)add('Вырез динамика пересекает стенку.');
 if(!realShape29&&!(isPair(p)&&p.isoLayout22==='back')&&p.depth>=DW29.dim(p)[2]-p.t)add('Магнит не помещается по глубине.');
 if(!p.contour29&&p.sd>Math.PI*p.diam*p.diam/400)add('Площадь Sd больше площади фланца. Проверьте единицы.');
 if(p.vent){
 if(!realShape29&&(p.side22?p.sw+3*p.t>p.w||p.h-2*p.t<5:p.floor?p.sh+3*p.t>(p.bend?Elbow29.frame(p).H:p.h):Math.min(p.px-u/2,Dock26.width(p)-p.px-u/2,p.py-v/2,Dock26.height(p)-p.py-v/2)<p.t-.001))add('Канал пересекает стенку. Проверьте сечение и координаты порта.');
 if(clearance()<0)add(Dock26.active(p)?'Проверьте зазор. Расчётный габарит корзины пересекается с портом.':'Динамик пересекается с портом.');
 if(p.pl<p.t)add('Длина порта меньше толщины фасада.');
 if(p.bend){
  if(port().gap13?.blocked)add('Зазор у выхода Г-порта равен нулю. Выход перекрыт, расчёт как для закрытого ящика.');
  else if(port().topGap<p.sh)add('Зазор у выхода Г-порта '+fmt(port().topGap,2)+' мм. Свободный выход сужен. Увеличьте зазор после поворота.','warn')
 }else if(port().gap13?.blocked)add('Порт упирается в противоположную стенку. Выход перекрыт, расчёт как для закрытого ящика.');
 else if(port().topGap<0)add('Порт упирается в противоположную стенку. Увеличьте габарит или измените сечение.');
 else if(!multi20(p)&&port().topGap<(p.slot?Math.min(p.sw,p.sh):eq))add('Зазор за портом '+fmt(port().topGap,2)+' мм. '+(port().gap13?.active?'Сужение учтено в АЧХ.':'Устье у стенки может изменить настройку.'),'warn');
 if(p.slot&&Math.max(p.sw/p.sh,p.sh/p.sw)>6)add('Узкая щель. Поправка по равновеликому диаметру может быть неточной.','warn');
 }
 if(cooling.minGap<=0){if(p.depth<p.d-p.t||cooling.obstacle!=='Задняя стенка')add('Перекрыта ось керна или есть пересечение. Преграда — '+cooling.obstacle+'.')}
 else if(p.ventMin>0&&cooling.minGap<p.ventMin)add('Зазор за керном '+fmt(cooling.minGap)+' мм, требуется '+fmt(p.ventMin)+' мм.','warn');
 if(cooling.minGap>0&&cooling.ratio!==null&&cooling.ratio<1)add('Площадь бокового выхода воздуха по осевому зазору меньше отверстия керна.','warn');
 if(p.fold&&p.free){
 if(geometry.error)add(geometry.error);
 for(let warning of geometry.warnings||[])add(warning,'warn')
 }else if(p.fold&&geometry){
 if(geometry.clear<0&&cooling.minGap>0)add('Глубина динамика превышает расстояние до первой перегородки. Сдвиньте её от фасада.');
 if(p.fold==='qw'&&p.x-p.t>=geometry.segs[0].len)add('Динамик попал на поворот. Расчёт ограничен концом первого хода.','warn');
 if(geometry.segments.some(s=>s.area<p.sd*.2))add('Узкое сечение менее 0,2 Sd. Проверьте зазор и скорость потока.','warn')
 }
