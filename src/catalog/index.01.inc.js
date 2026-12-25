
function irisCatalog24([main,books,noema,index,measures]){
 const rows=[],meta=(head,r)=>r.map((v,i)=>v!=null&&v!==''&&head[i]?head[i]+' '+v:'').filter(Boolean).join(' · ');
 function add(source,name,alias,ref,note,url,vals={},ref2=''){
   rows.push({...Object.fromEntries(Object.entries(vals).filter(([k,v])=>Number.isFinite(v))),source,name,alias,ref,note,url,ref2,extra24:true});
 }
 function neo(g){return meta(['','Тип','Zном, Ом','От, Гц','До, Гц','Чувств., дБ','Pш, Вт','Фасад, мм','Высота, мм','Масса, кг','Ø катушки, мм','Намотка, мм','Фланец, мм','Xmax, мм','Xмех, мм','Вытеснение, л','Панель, мм','Dia, мм','','Уточнение'],g)}
 for(const [name,type,alias,z,fs,qts,vas,re,qes,qms,dia,sd,xmax,xmech,bl,mms,cms,le,sens,ref,note,url,id] of main){
   const g=noema.find(r=>r[22]===id), est=dia&&!sd;
   add(g?'НОЭМА':'СССР · параметры',name,alias,id+' · '+ref,[note,g?neo(g):meta(['Тип','Zном, Ом','Чувств., дБ'],[type,z,sens]),est?'Оценка Sd по эффективному диаметру '+dia+' мм для круглого поршня. Проверьте её перед расчётом.':'',g?.[15]!=null?'Вытеснение указано для панели '+(g[16]??'неизвестной толщины')+(g[16]?' мм':'')+'. Сверьте с монтажом.':''].filter(Boolean).join(' '),url,{fs,qts,vas,re,qes,qms,sd:est?+(Math.PI*(dia/20)**2).toFixed(2):sd,xmax,bl,mms,cms,le,disp:g?.[15]},g?.[21]);
 }
 for(const g of noema)if(!main.some(r=>r[22]===g[22]))add('НОЭМА',g[0],g[1],g[22]+' · '+g[18],neo(g),g[20]||g[21],{xmax:g[13]},g[20]?g[21]:'');
 for(const r of measures){
   const [name,n,fs,qts,vas,re,qes,qms,sd,bl,mms,cms,rms,le,eff,l2,lp,met,note,url]=r;
   add('Замеры экземпляров',name+' · № '+n,'',met||'Измерение',[note,'Один экземпляр. У других головок параметры могут отличаться.',meta(['КПД, %','дБ / 2,83 В / м','дБ / 1 Вт / м'],[eff,l2,lp])].filter(Boolean).join(' '),url,{fs,qts,vas,re,qes,qms,sd,bl,mms,cms,rms,le});
 }
 for(const r of books)add('СССР · справочники',r[0],r[1],r[11],meta(['','','Тип','Zном, Ом','Fs, Гц','От, Гц','До, Гц','Неравн., дБ','Чувств., дБ','Габариты, мм','Масса, кг','','Уточнение'],r),r[13],{fs:r[4]});
 for(const r of index)add('Указатель',r[0],r[1],r[6],meta(['','','Тип','Zном, Ом','От, Гц','До, Гц','','Уточнение'],r),r[8]);
 return rows
}
