  const i=item.rib,r=p.stiffeners[i];
  let at=(id==='wall3d'||p.fold)?z.ribs?.[i]:null;
  if(!at&&r){
   const u=p.t+(r.x1+r.x2)/2,v=p.t+(r.y1+r.y2)/2,c=p.t+r.h/2;
   at=z.project(...({top:[u,c,v],bottom:[u,p.h-c,v],left:[c,v,u],right:[p.w-c,v,u],front:[u,v,c],back:[u,v,p.d-c]})[r.face])
  }
  return ['ribs','Ребро '+(i+1),at||box]
 }
 if(/^Магнит\.|зазор за керном|за керном|перекрыта ось|выхода воздуха|магнит не помещается|глубина динамика/i.test(t))
  return ['motor',/^Магнит\./.test(t)?'Магнит':'Зазор',z.motor||panel(p.x,p.y,p.depth)];
 if(/зазор над|зазор за портом|порт упирается|длина порта/i.test(t))return ['inside','Выход',z.inner||throat];
 if(/пересекается с портом/i.test(t)){
  const dx=throat[0]-nose[0],dy=throat[1]-nose[1],k=clamp(z.scale*p.diam/2/(Math.hypot(dx,dy)||1),0,1);
  return ['contact','Пересечение',[nose[0]+k*dx,nose[1]+k*dy]]
 }
 if(/щель|порт[еу]|канал пересекает|усть[ея]/i.test(t))return ['outer',/пик в порте/i.test(t)?'Скорость':/узкая щель/i.test(t)?'Узкая щель':p.fold?'Устье':'Порт',throat];
 if(p.fold&&/перегород|проход|полост|сужени|канал|сечение|поворот/i.test(t)){
   let at=z.boards?.[geometry?.invalid?.[0]??view.selected]||z.inner||box;
   if(p.free&&geometry?.invalid?.length>=2){
    const [a,b]=geometry.invalid.map(j=>p.boards[j]);
    if(a&&b){
     const u=a.x2-a.x1,v=a.z2-a.z1,w=b.x2-b.x1,r=b.z2-b.z1,D=u*r-v*w;
     if(Math.abs(D)>1e-8){
      const k=clamp(((b.x1-a.x1)*r-(b.z1-a.z1)*w)/D,0,1);
      at=z.project(a.x1+u*k,p.t,a.z1+v*k)
     }
    }
   }
   return ['boards','Перегородки',at]
 }
 if(/динамик|головк|фланец|вырез|Sd|Xmax|Re |изобарик|горло|сжатие|оценки/i.test(t))
  return ['driver',/превышен Xmax/i.test(t)?'Ход':/Pe|на Re/.test(t)?'Нагрузка':'Динамик',nose];
 return ['box',/ФВЧ/.test(t)?'Фильтры':/объём/.test(t)?'Объём':'Короб',box]
}
function openMarker(items){
 modal('Замечания на модели',items.map((item,i)=>'<div class="fixLine"><div><b class="'+(item.level==='bad'?'bad':'warn')+'">'+(item.level==='bad'?'Ошибка. ':'Внимание. ')+'</b>'+esc(item.s)+'</div><button class="outline" data-markfix="'+i+'">'+(item.song13?'Подробнее и как исправить':'Исправить')+'</button></div>').join('')+'<button id="allMarkers" class="outline full">Все проверки · '+issues.length+'</button>');
 all('#modalContent [data-markfix]').forEach(btn=>btn.onclick=()=>{$('dialog').close();applyCorrection(items[+btn.dataset.markfix])});
 $('allMarkers').onclick=()=>{$('dialog').close();showPage('report',true)}
}

;// Measurement editor. Edits are transactional, and the original sheet is retained.
function tsBadge(q,id='tsStatus'){
 const host=$(id);if(!host)return;
 const t=q.tsData;
 host.className=t?.inactive?'warn':'';
 host.textContent=!t?'':t.inactive?'T/S изменены вручную. Исходный замер сохранён, его поправки отключены.':
   (t.fromZ9?'Подгонка REW':'')+(t.fromZ9?' · ':'')+(t.fit?'Катушка с потерями':q.le?'Постоянная Le':'Без индуктивности')+' · '+Object.keys(t.raw).length+' из 19 полей'+(t.bulk?' · Mms '+fmt(1000*t.bulk*(q.sd/1e4)**2/((2*Math.PI*q.fs)**2*(q.vas/1000)),2)+' г':'')
}
function meterPlot(a){
 const z=a.record.raw,q={...a.params,tsData:a.record},top=Math.max(q.fs*5,Math.min(200000,(z.f3z||800)*1.6)),low=Math.min(20,q.fs/2);
 const x=f=>32+394*Math.log(f/low)/Math.log(top/low),pt=Array.from({length:251},(_,i)=>low*(top/low)**(i/250));
 const values=pt.map(f=>TsBench.free(q,f)),hi=Math.max(...values,z.zmin*Math.SQRT2||0,q.re*2)*1.15;
 const lo=q.re*.75,y=v=>108-94*Math.log(v/lo)/Math.log(hi/lo);
 const points=v=>pt.map((f,i)=>x(f).toFixed(2)+','+y(v[i]).toFixed(2)).join(' ');
 const grid=[q.re,Math.sqrt(q.re*hi),hi].map(v=>'<text x="26" text-anchor="end" y="'+(y(v)+4)+'">'+fmt(v,v>=10?0:1)+'</text><path d="M32 '+y(v)+'h394"/>').join('');
 const ticks=[10,20,50,100,200,500,1000,2000,5000,10000,20000,50000,100000].filter(f=>f>=low&&f<=top&&x(f)<411);
 return '<svg viewBox="0 0 442 134" role="img" aria-label="Импеданс одной головки в свободном воздухе, Ом и Гц"><g class="tsAxes">'+grid+ticks.map((f,i)=>i&&x(f)-x(ticks[i-1])<21&&i%2?'':'<text x="'+x(f)+'" y="126" text-anchor="middle">'+(f>=1000?f/1000+'k':f)+'</text><path d="M'+x(f)+' 14v94"/>').join('')+'</g>'+
 (a.record.fit?'<polyline stroke="#8394a3" stroke-width="1.5" stroke-dasharray="4 3" points="'+points(pt.map(f=>TsBench.free(a.params,f)))+'"/>':'')+
 '<polyline stroke="#007b76" stroke-width="2.1" points="'+points(values)+'"/>'+
 [[z.fmin,z.zmin],[z.f3z,z.zmin*Math.SQRT2]].filter(([f,v])=>v>=lo&&f>=low&&f<=top).map(([f,v])=>'<circle r="3.9" fill="#ec6425" stroke="white" cx="'+x(f)+'" cy="'+y(v)+'"><title>'+fmt(f,1)+' Гц · '+fmt(v,3)+' Ом</title></circle>').join('')+'</svg>'
}
function xDialog29(coil,old,onApply){
 const popup=document.createElement('dialog');popup.id='xmax29';popup.setAttribute('aria-labelledby','xTitle29');
 popup.innerHTML='<form novalidate><h2 id="xTitle29">Расчёт Xmax</h2><p>Для центрированной катушки. Измерьте оба размера вдоль оси хода.</p>'+
  '<div data-sketch></div><label>Высота намотки катушки, мм<input id="xWinding29" autocomplete="off" inputmode="decimal" placeholder="—"></label>'+
  '<label>Толщина верхнего фланца магнита, мм<input id="xPlate29" autocomplete="off" inputmode="decimal" placeholder="—"></label>'+
  '<output aria-live="polite"></output><p>Оценка хода в одну сторону по геометрии. Она не учитывает BL(x) и Cms(x) и не определяет линейный предел.</p>'+
  '<div class="actions29"><button type="button" class="outline">Закрыть</button><button type="submit" class="primary"'+(old?' disabled':'')+'>'+(old?'Xmax уже задан':'Применить')+'</button></div></form>';
 document.body.appendChild(popup);
 const form=popup.querySelector('form'),w=$('xWinding29'),p=$('xPlate29'),result=form.querySelector('output'),ok=form.querySelector('[type=submit]');
 const number=el=>/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(el.value.trim())?Number(el.value.trim().replace(',','.')):NaN;
 const format=v=>String(v??'').replace('.',',');
 w.value=format(coil?.winding);p.value=format(coil?.plate);
 function refresh(){
  ok.disabled=true;
  const winding=number(w),plate=number(p),s={...coil,winding,plate};
  popup.querySelector('[data-sketch]').innerHTML=RISCone9.coilSvg({...s,winding:winding>0&&winding<=1000?winding:null,plate:plate>0&&plate<=1000?plate:null});
  if(!w.value.trim()||!p.value.trim()){result.textContent='Xgeo = |намотка − фланец| / 2';return}
  try{
   const value=Number(Coil14.xmax(s).toPrecision(12));
   if(!(value>0&&valid('xmax',value)))throw Error(value===0?'При одинаковой высоте запас хода равен нулю.':'Проверьте размеры. Xmax превышает 150 мм.');
   result.textContent='Xgeo = |'+format(winding)+' − '+format(plate)+'| / 2 = '+format(value)+' мм'+(old?' · сейчас '+old.replace(/[^0-9.,]/g,'')+' мм':'');
   // A passport or measured value must survive implicit submission with Enter.
   if(old){result.textContent+=' · '+ 'Для переноса оценки сначала очистите поле Xmax.';return}
   ok.disabled=false;
   return [value,Coil14.settings({...s,appliedXmax:value})]
  }catch{result.textContent=winding===plate?'При одинаковой высоте запас хода равен нулю.':'Укажите оба размера от 0,01 до 1000 мм. Оценка Xmax должна быть в пределах 150 мм.'}
 }
 form.oninput=refresh;form.onsubmit=e=>{e.preventDefault();const pair=refresh();if(pair){popup.close();onApply(...pair)}};
 popup.querySelector('button').onclick=()=>popup.close();
 popup.addEventListener('keydown',e=>e.stopPropagation());
 popup.addEventListener('close',()=>popup.remove(),{once:true});
 refresh();popup.showModal();w.focus();w.select()
}
// IR-169 • Validate text units at both T/S import boundaries (paste and TXT).
// No solver, direct manual input or saved project is changed by this guard.
function meterText169(text){
 const raw=parseRewText(text);
 if(!raw?.vas)return raw;
 const reject=()=>{throw Error(document.documentElement.lang==='en'
  ?'Vas was not imported. Check the unit and enter one volume, for example Vas = 58.2 L.'
  :'Vas не перенесён. Проверьте единицу и задайте один объём, например Vas = 58,2 л.')};
 const scales=new Map();
 for(const [factor,labels] of [
  [1,['l','л','liter','liters','litre','litres','литр','литра','литров','dm3','дм3']],
  [1000,['м3','m3']], [.001,['cm3','см3','cc','ml','мл']], [1e-6,['mm3','мм3']],
  [28.316846592,['ft3','cuft']], [.016387064,['in3','cuin']]
 ])for(const k of labels)scales.set(k,factor);
 const lines=text.normalize('NFKC').toLowerCase().replace(/["“”_]/g,'').replace(/[−–]/g,'-')
   .split(/\r\n?|\n/).map(s=>s.trim()).filter(s=>s&&!/^(?:from measurement|added mass(?: \d+)? measurement|secondary measurement)\b/.test(s));
 const next=/^(?:re|z\s*min|f\s*min|f\s*3|le|lef3|dd|sd|fs|qms|qes|qts|fts|lp|mms|cms|rms|bl|eta|η0?|eff|xmax|pe)\b/;
 const field=/(?:^|[^a-z0-9η])vas(?![a-z0-9η])/g;
 const hits=lines.flatMap((s,i)=>Array.from(s.matchAll(field),m=>({i,pos:m.index+m[0].length})));
 if(hits.length!==1)reject();
 const {i,pos}=hits[0],line=lines[i];
 let item=line.slice(pos);
 // Read a label/value pair from the same column for pasted two-row tables.
 if(lines[i+1]){
  const sep=/[;\t|]/.test(line)?/[;\t|]/:line.includes(',')?',':/ +/;
  const labels=line.split(sep).map(s=>s.trim());
  const j=labels.findIndex(k=>/^vas($|[ (\[])/.test(k));
  if(j>=0&&labels.length>1&&!labels.some(k=>/^[+\-.,\d]|[:=]/.test(k))&&labels.some(k=>next.test(k))){
   const values=lines[i+1].split(sep);
   if(labels.length!==values.length)reject();
   item=labels[j].slice(3)+' '+values[j]
  }
 }
 const m=/^[\s:;,=|]*(?:[([]([^\])\r\n]{1,24})[)\]][\s:;=|]*)?([+\-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+\-]?\d+)?)/.exec(item);
 if(!m)reject();
 let tail=item.slice(m[0].length).trimStart(),after='';
 // A delimited unit column, as in Vas;0,0582;м³, is still explicit.
 if(/^[,;|]\s*[a-zа-яёμ(\[]/.test(tail))tail=tail.slice(1).trimStart();
 if(tail&&!next.test(tail)&&!/^([,;|]|$)/.test(tail)){
  const u=/^(?:[([]([^\])]{1,24})[)\]]|(cu\s*(?:ft|in)|[a-zа-яё]+(?:\s*\^?\s*\d+)?))/.exec(tail);
  if(!u)reject();
  after=u[1]||u[2];
  tail=tail.slice(u[0].length).trimStart();
  if(tail&&!next.test(tail)&&!/^([,;|]|$)/.test(tail))reject()
 }
 const factors=[m[1],after].filter(Boolean).map(s=>scales.get(s.replace(/[\s^]/g,'')));
 if(factors.some(k=>!k||k!==factors[0]))reject();
 if(!factors.length)return raw; // Existing unlabelled Vas field is in litres.
 const value=Number(m[2].replace(',','.'))*factors[0];
 if(!(value>0&&Number.isFinite(value)))reject();
 return {...raw,vas:value}
}
function openMeter(d,done=null,imported=null,partial29=null){
 const {fields:defs,core:keys}=TsBench;
 const fromBase=()=>Object.fromEntries(keys.filter(k=>Number.isFinite(d[k])).map(k=>[k,d[k]]));
 const groups=[['Импеданс и диффузор','re zmin fmin f3z le dd sd'],['Резонанс и отдача','fs qms qes qts fts lp'],['Механика и мотор','mms cms rms vas bl eff']];
 let newDriver=false;
 const format=(k,v)=>fmt(v,defs[k][2]);
 const line=k=>{
  const [label,unit,,,,title]=defs[k];
  return '<div class="tsLine" id="tsLine_'+k+'"><label for="ts_'+k+'" title="'+title+'">'+label+'</label><input id="ts_'+k+'" data-ts="'+k+'" type="text" inputmode="decimal" autocomplete="off" placeholder="—" aria-label="'+label+' '+unit+'"><small>'+unit+'</small><output title="'+title+'" id="tsOut_'+k+'">—</output></div>'
 };
 const card=([name,k])=>'<section><h3>'+name+'</h3><div class="tsLine tsCap"><span></span><span>Замер</span><span></span><span>Расчёт</span></div>'+k.split(' ').map(line).join('')+(k.includes('mms')?'<div class="tsLine" id="tsLine_xmax"><label for="ts_xmax">Xmax</label><input id="ts_xmax" type="text" inputmode="decimal" placeholder="—" autocomplete="off" aria-label="Xmax, мм"><small>мм</small><button type="button" class="outline" id="tsXCalc29">Рассчитать</button></div>':'')+'</section>';
 modal('Чем больше я буду знать параметров, тем точнее мы сможем рассчитать оформление.','<div id="tsMeter">'+
