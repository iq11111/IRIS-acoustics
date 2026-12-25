const FloorUI14=(()=>{
 'use strict';
 const F=typeof Floor14!=='undefined'?Floor14:require('./floor14');
 const names=F.names,fmt=(n,k=2)=>Number.isFinite(n)?n.toFixed(k).replace('.',','):'—';
 const sign=(v,k)=>Number.isFinite(v)?(v>0?'+':'')+fmt(v,k):'—';
 const kind={slab:'Пол',wall:'Стены',ceiling:'Потолок'};
 const opts=(map,value)=>Object.entries(map).map(([v,n])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+n+'</option>').join('');
 const menu=(key,label,map,v)=>'<label class="f14wide">'+label+'<select data-f14="'+key+'">'+opts(map,v)+'</select></label>';
 const num=(key,label,n,lo,hi,step='any')=>'<label>'+label+'<input type="number" step="'+step+'" min="'+lo+'" max="'+hi+'" data-f14="'+key+'" value="'+n+'"></label>';
 function html(input){
  const c=F.settings(input),key=c.building,b=c[key],mount=c.mount,select=c[mount];
  const materials=Object.fromEntries(Object.entries(F.materials).map(([k,v])=>[k,v.name]));
  let s='<div class="floor14"><div class="f14grid">'+menu('building','Изменяемый дом',{panel:names.panel,brick:names.brick},key)+
   menu('mount','Опоры на карте пола',{direct:names.direct,rubber:names.rubber,spikes:names.spikes},mount)+'</div>';
  s+='<p>Комната и колонки одинаковые. Смените дом, чтобы отредактировать второй вариант. Исходно различаются стены.</p>';
  s+='<details data-group="feet" open><summary>Опоры · '+names[mount]+'</summary><div class="f14grid">'+
   num(mount+'.k','K всего, МН/м',select.k,.001,10000)+num(mount+'.zeta','Демпфирование ζ',select.zeta,.001,2)+
   num('mass','Масса АС, кг',c.mass,0,5000)+num('spacing','База, мм',c.spacing,0,3000)+
   num('bearing','Азимут, °',c.bearing,-180,180)+num('tilt','Наклон оси, °',c.tilt,-90,90)+
   num('lever','Высота оси, мм',c.lever,0,4000)+'</div>'+
   '<p>Значения K и ζ для сравнения условны. Подставьте сумму жёсткостей опор и долю критического демпфирования. Оценка K по прогибу δ в мм под всей колонкой равна 0,00981 × кг / δ.</p>'+
   '<p>Ноль для массы, базы или высоты берёт данные проекта. База между передними и задними опорами. Азимут 0° вдоль +Y, 90° вдоль +X. Наклон +90° вверх. Все колонки стоят на полу.</p></details>';
  s+='<label class="f14toggle"><input type="checkbox" data-f14="manual"'+(c.manual?' checked':'')+'> RT60 обоих домов по поглощению α</label>'+
   '<p>'+(c.manual?'Эйринг по площадям. Задайте α отделки отдельно для каждого дома. Для баса предпочтителен замер.':'Общий RT60 из комнаты. Плотность и жёсткость сами по себе не задают поглощение отделки.')+'</p>';
  for(const [k,v] of Object.entries(kind)){
   const a=b[k],z=key+'.'+k+'.',m=F.materials[a.material];
   const changed=['rho','E','nu','eta'].some(n=>m[n]!==a[n]);
   s+='<details data-group="'+k+'"><summary>'+v+' · '+(changed?'свои данные':m.name)+' · '+fmt(a.t,0)+' мм</summary><div class="f14grid">'+
    menu(z+'material','Основа',materials,a.material)+menu(z+'edge','Края плиты',{simple:'Шарнирное опирание',fixed:'Жёсткая заделка'},a.edge)+
    num(z+'t','Толщина, мм',a.t,20,900)+num(z+'rho','Плотность, кг/м³',a.rho,100,9000)+
    num(z+'E','Модуль E, ГПа',a.E,.05,300)+num(z+'nu','Пуассон ν',a.nu,0,.49)+
    num(z+'eta','Потери η',a.eta,.001,.5)+(c.manual?num(z+'alpha','Поглощение α',a.alpha,.001,.99):'')+'</div>'+
