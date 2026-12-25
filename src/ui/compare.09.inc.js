 const out=$('checkOut'),menu=$('checkSource'),upload=$('checkUpload');
 const rows=(data,src='Файл',dst='IRIS')=>'<div class="crossScroll">'+table(['Величина',src,dst,'Разница'],data.map(([label,ref,v,precision=3])=>{
   const ok=Number.isFinite(ref)&&Number.isFinite(v),delta=ok&&ref?(v/ref-1)*100:null;
   const str=!ok?'—':!ref?v===ref?'0 %':'—':Math.abs(delta)<.005?'≈ 0 %':(delta>0?'+':'')+fmt(delta,2)+' %';
   return [label,fmt(ref,precision),fmt(v,precision),'<strong class="'+(ok&&(!ref?v!==ref:Math.abs(delta)>=.005)?'ccDifferent':'')+'">'+str+'</strong>'];
  }))+'</div>';
 function driverComparison(driver,expanded=false){
   const data=['fs','vas','qes','qms','re','le','sd','xmax','pe','disp'].filter(k=>k in driver).map(k=>[fields[k][0]+(fields[k][1]?', '+fields[k][1]:''),driver[k],p[k],k[0]==='q'?5:3]);
   return '<details '+(expanded?'open':'')+'><summary>Динамик из файла и ваш динамик</summary><p>В файле — '+esc(driver.name)+'. В проекте — '+esc(p.name)+'. Сравниваем исходные данные одной головки при температуре замера.</p>'+rows(data,'Файл','Проект')+'<p>Прочерк означает, что процент не определён. Вытеснение учитывает монтаж в текущем коробе.</p></details>';
 }
