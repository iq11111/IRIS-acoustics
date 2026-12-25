function norm24(s){return String(s||'').toLowerCase().replace(/ё/g,'е').replace(/noema/g,'ноэма').replace(/gdn/g,'гдн').replace(/gdsh/g,'гдш').replace(/gds/g,'гдс').replace(/gdv/g,'гдв').replace(/gd/g,'гд').replace(/[\s_.,–—‑−/\\-]/g,'')}
function match24(d,words){const txt=norm24([d.name,d.alias,d.ref,d.source].join(' '));return words.every(w=>txt.includes(norm24(w)))}
function info24(d){return [d.alias,d.ref,d.fs?'Fs '+d.fs+' Гц':'',d.qts?'Qts '+d.qts:'',d.vas?'Vas '+d.vas+' л':'',!d.fs?'Справочная карточка':!core.every(k=>valid(k,d[k]))?'Дополните T/S':'',/^(N002|N013|S021)/.test(d.ref)?'Сверьте расхождения':''].filter(Boolean).map(esc).join(' · ')}


const keys24=['fs','qts','vas','qes','qms','re','sd','le','xmax','pe','bl','mms','cms','rms','diam','cut','depth','disp'];
const spec24=k=>fields[k]||[TsBench.fields[k][0],TsBench.fields[k][1],TsBench.fields[k][3],TsBench.fields[k][4]];
function parse24(source){
 const data={},seen={},skip=new Set(),hints=[],unit={
  fs:{hz:1,гц:1,khz:1000,кгц:1000},vas:{l:1,л:1,ltr:1,liters:1,litres:1,литров:1,dm3:1,дм3:1,см3:.001,cm3:.001,m3:1000,м3:1000,ft3:28.3168466,cuft:28.3168466},
  sd:{cm2:1,см2:1,mm2:.01,мм2:.01,m2:1e4,м2:1e4,in2:6.4516},mms:{g:1,gr:1,г:1,гр:1,kg:1e3,кг:1e3,mg:.001,мг:.001},
  cms:{'mm/n':1,'мм/н':1,'m/n':1000,'м/н':1000,'um/n':.001,'µm/n':.001,'μm/n':.001,'мкм/н':.001,'mm/h':1},
  re:{ohm:1,ohms:1,ω:1,ом:1},le:{mh:1,мгн:1,h:1000,гн:1000,uh:.001,'μh':.001,'µh':.001,мкгн:.001},
  xmax:{mm:1,мм:1,cm:10,см:10,m:1000,м:1000,in:25.4},pe:{w:1,вт:1,kw:1000,квт:1000,watts:1},
  bl:{tm:1,'t*m':1,'t·m':1,'n/a':1,'н/а':1,'тлм':1,'тл·м':1,'тл*м':1},rms:{'kg/s':1,'кг/с':1,'n*s/m':1,'n·s/m':1,'н·с/м':1}
 };
 unit.diam=unit.cut=unit.depth=unit.xmax;unit.disp=unit.vas;
 const norm=s=>s.toLowerCase().replace(/²/g,'2').replace(/³/g,'3').replace(/[⁄∕]/g,'/').replace(/[\s^]/g,'').replace(/⋅/g,'·');
 function give(k,v,u=''){
  let t=norm(u),mult=t?unit[k]?.[t]:1;
  if(!Number.isFinite(mult)){skip.add(k);hints.push(k+' — проверьте единицы «'+u+'»');return}
  v=+(Number(v.replace(',','.'))*mult).toPrecision(10);
  const a=spec24(k);
  if(!Number.isFinite(v)||v<a[2]||v>a[3]){skip.add(k);hints.push(a[0]+' вне диапазона');return}
  if(k in seen&&seen[k]!==v){skip.add(k);hints.push(a[0]+' встречается с разными значениями');return}
  if(u&&mult!==1)hints.push(a[0]+' переведено в '+a[1]);
  seen[k]=v
 }

 const tok=/(?<![\p{L}\d])(?:[fғ][sѕс]|[qоo][tт][sѕс]|q[eе][sѕс]|q[mм][sѕс]|v[aа][sѕс]|r[eе](?:dc)?|dcr|[sѕс]d|l[eе]|[xх][ -]?m[aа][xх]|[pр][eе]|[bв][·* ]?[lℓ]|[mм][mм][sѕс]|[cс][mм][sѕс]|r[mм][sѕс]|diam|cut|depth|disp)(?!\p{L})/giu;
 const key=s=>norm(s).replace(/[оo]/g,'q').replace(/[ѕс]/g,'s').replace(/т/g,'t').replace(/е/g,'e').replace(/м/g,'m').replace(/а/g,'a').replace(/р/g,'p').replace(/х/g,'x').replace(/в/g,'b').replace(/ℓ/g,'l').replace(/[·*-]/g,'').replace(/^sms$/,'cms').replace(/^pe$/,'pe').replace(/^(dcr|redc)$/,'re');
 const lines=String(source).slice(0,60000).replace(/\r/g,'\n').replace(/[\u00A0\u202F]/g,' ').replace(/(\d)\s*([.,])\s*(?=\d)/g,'$1$2').replace(/([cсmм][mм])\s*\^?\s*([²³])/gi,'$1$2').split(/\n+/).map(s=>s.trim()).filter(Boolean);
 for(let i=0;i<lines.length;i++){
  let line=lines[i].replace(/резонансная частота|resonance frequency/gi,'Fs').replace(/полная добротность/gi,'Qts').replace(/электрическая добротность/gi,'Qes').replace(/механическая добротность/gi,'Qms').replace(/эквивалентный объ[её]м/gi,'Vas').replace(/площадь диффузора/gi,'Sd').replace(/диаметр выреза/gi,'cut').replace(/монтажная глубина/gi,'depth').replace(/диаметр фланца/gi,'diam').replace(/сопротивление постоянному току/gi,'Re').replace(/эффективная подвижная масса/gi,'Mms').replace(/силовой фактор/gi,'Bl').replace(/(?:[Цц]ена|[Нн]оминальное сопротивление)/g,'|').replace(/\b([VRQSM])[_ ](as|es|ts|ms|d|e)\b/gi,'$1$2').replace(/\bRе\b/g,'Re');
  const chunks=[...line.matchAll(tok)].map(m=>({k:key(m[0]),start:m.index,end:m.index+m[0].length}));
  if(!chunks.length)continue;
  const unitOnly=/^[\s,.:=()[\]{}|–—-]*([\p{L}µμΩω·*/]+(?:\^?[²³23])?)?[\s,.:=()[\]{}|–—-]*$/u;
  const pieces=chunks.map((m,j)=>line.slice(m.end,chunks[j+1]?.start));
  if(chunks.length>=2&&pieces.every(v=>unitOnly.test(v))&&lines[i+1]){
   const vals=lines[i+1].split(/[;\s|]+/);
   if(vals.length===chunks.length&&vals.every(v=>/^\d*[,\.]?\d+$/.test(v))){
    if(lines[i+2]&&/^\d/.test(lines[i+2])&&lines[i+2].split(/[;\s|]+/).length===chunks.length){hints.push('В таблице несколько строк. Оставьте одну модель.');continue}
    chunks.forEach((m,j)=>{if(keys24.includes(m.k))give(m.k,vals[j],pieces[j].match(unitOnly)[1])});i++;continue
   }
  }
  for(const [j,m] of chunks.entries()){
   const k=m.k;if(!keys24.includes(k))continue;
   if(k==='rms'&&/(?:watts?|вт|\d\s*w)\s*$/i.test(line.slice(0,m.start)))continue;
   let tail=pieces[j].replace(/(^|[:=\s])[,](?=\d)/g,'$10.').replace(/\bcu\s+ft\b/ig,'cuft').replace(/\bt[ .]+m\b/ig,'Tm').replace(/тл[ .]+м/ig,'Тлм').replace(/\b(?:nom|typ|avg)\b/ig,'').replace(/([a-zа-я])\s*([·*/])\s*([a-zа-я])/ig,'$1$2$3').replace(/([cсmм][mм])\^([23])/gi,'$1$2');
   if(unitOnly.test(tail)&&chunks.length===1&&/^[\d.,]/.test(lines[i+1]||''))tail+=' '+lines[++i];
   let num=tail.match(/^[\s.:=,|()[\]–—]*?([\p{L}µμΩω·*/]+(?:[²³23])?)?[\s:=,|()[\]–—]*(?:±|\+\/-|\+)?\s*((?:\d+[.,]\d+|\d+|[.,]\d+)(?:[Ee][+-]?\d+)?)(?:\s*([\p{L}µμΩω·*/]+(?:[²³23])?))?/u);
   if(!num)continue;
   let [,before,v,after]=num;
   if(/^\s*(?:[|:;/×x–—-]\s*)?\d/.test(tail.slice(num[0].length))||/^\s*(?:±|\+\/-)\s*[\d.,]+/.test(tail.slice(num[0].length))){skip.add(k);hints.push(k+' — несколько чисел или допуск');continue}
   if(before&&after&&norm(before)!==norm(after)){skip.add(k);hints.push(k+' — уточните единицы');continue}
   give(k,v,after||before)
  }
 }
 for(const k in seen)if(!skip.has(k))data[k]=seen[k];
 return {data,hints:[...new Set(hints)]}
}
function finish24(data){
 const q={...data},hints=[];
 const {qts:t,qes:e,qms:m}=q;
 if(t&&e&&!m&&e>t)q.qms=t*e/(e-t);
 if(t&&m&&!e&&m>t)q.qes=t*m/(m-t);
 if(!t&&e&&m)q.qts=e*m/(e+m);
 if(t&&e&&m&&Math.abs((e*m/(e+m))/t-1)>.02)hints.push('Проверьте Qts. Из Qes и Qms получается '+fmt(e*m/(e+m),3)+'.');
 if(t&&((e&&t>=e)||(m&&t>=m)))hints.push(e&&m?'Возможна ошибка или округление Qts. Для расчёта используются Qes и Qms.':'Qts должна быть меньше Qes и Qms.');
 const derived=['qes','qms','qts'].find(k=>q[k]&&!data[k]);
 if(derived)hints.push(spec24(derived)[0]+' = '+fmt(q[derived],4)+' по двум другим добротностям.');
 if(q.fs&&q.mms&&q.re&&q.bl&&q.qes){
  const qe=2*Math.PI*q.fs*q.mms/1000*q.re/q.bl**2;
  if(Math.abs(qe/q.qes-1)>.1)hints.push('По Fs, Mms, Re и BL получается Qes ≈ '+fmt(qe,3)+'. Проверьте согласованность источника.')
 }
 return {q,derived,hints}
}


