 }
 $('modalContent').oninput=()=>{if(vent)$('optMessage').textContent='';update()};update()
}
function catalogReady(d){
 if(!core.every(k=>valid(k,d[k])))return false;
 const qt=d.qes*d.qms/(d.qes+d.qms);
 return (!d.qts || Math.abs(d.qts-qt)<=Math.max(.0015,qt*.01));
}
function catalogStatus22(d){
 if(d.source==='Замеры IRIS')return d.derived22?' · '+esc(d.derived22.replace('q','Q'))+' по двум добротностям':'';
 if(d.source!=='Мои замеры')return '';
 return (d.check22?' · '+esc(d.check22)+' · только базовые T/S':'')+(d.derived22?' · '+d.derived22.replace('q','Q')+' по двум добротностям':'')+
 (d.skipped22?' · проверьте '+esc(d.skipped22.join(', ')):'')+(!d.pe||!d.xmax?' · уточните '+[!d.xmax?'Xmax':'',!d.pe?'Pe':''].filter(Boolean).join(' и '):'')
}
function applyCatalog22(q,d){
 if((!d.extra24&&d.source!=='Мои замеры'&&d.source!=='Замеры IRIS')||!TsBench.core.every(k=>q[k]===d[k]))return;
 const raw=Object.fromEntries(Object.keys(TsBench.fields).filter(k=>Number.isFinite(d[k])).map(k=>[k,d[k]]));
 if(d.derived22)delete raw[d.derived22];
 try{
  const a=TsBench.solve(raw,{},q.speed);
  if(TsBench.core.every(k=>Math.abs(a.params[k]-q[k])<.00001)){
   Object.assign(q,a.params);q.tsData=a.record
  }
 }catch{q.est+=' Проверьте согласованность полного замера. Расчёт по базовым T/S.'}
 if(d.skipped22)q.est+=' В исходной таблице за пределами диапазона '+d.skipped22.join(', ')+'.'
 if(d.derived22)q.est+=' '+d.derived22.replace('q','Q')+' рассчитана по двум добротностям.'
}
function choose(){openCatalog22()}
function openCatalog22(onPick){
