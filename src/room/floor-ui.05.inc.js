 }
 function bind(root,input,onChange){
  const host=root.matches?.('.floor14')?root:root.querySelector('.floor14');
  if(!host)return;
  let c=F.settings(input);
  host.onchange=e=>{
   const el=e.target,key=el.dataset.f14;
   if(!key)return;
   const path=key.split('.'),n=path.pop(),a=path.reduce((b,k)=>b[k],c);
   if(el.type==='number'){
    const v=el.valueAsNumber;
    if(!Number.isFinite(v)||v<+el.min||v>+el.max){
     el.reportValidity();el.value=a[n];return;
    }
    a[n]=v;
   }else if(el.type==='checkbox')a[n]=el.checked;
   else if(n==='material'){
    const m=F.materials[el.value];
    Object.assign(a,{material:el.value,E:m.E,nu:m.nu,rho:m.rho,eta:m.eta});
   }else a[n]=el.value;
   c=F.settings(c);
   const expanded=[...host.querySelectorAll('details[open]')].map(v=>v.dataset.group);
   const temp=host.ownerDocument.createElement('div');temp.innerHTML=html(c);
   if(el.type==='number'){
    const original=host.querySelectorAll('summary'),updated=temp.querySelectorAll('summary');
    original.forEach((v,i)=>{if(updated[i])v.textContent=updated[i].textContent});
    const note=el.closest('details')?.querySelector('p');
    if(note&&path.length>1)note.innerHTML=temp.querySelector('[data-group="'+path[1]+'"] p').innerHTML;
   }else host.innerHTML=temp.firstElementChild.innerHTML;
   onChange(F.settings(c));
   const next=host.isConnected?host:root.querySelector('.floor14');
   if(!next)return;
   for(const v of next.querySelectorAll('details'))v.open=expanded.includes(v.dataset.group);
  };
 }
 function summary(sol){
  if(!sol?.selected)return '';
  const i=sol.info,s=sol.selected,a=i.controls[i.mount],b=i.building,other=i.other;
  const acc=k=>'acc'+k[0].toUpperCase()+k.slice(1);
  function detail(r){
   let s='<table><thead><tr><th>Опора</th><th>SPL, дБ</th><th>a, дБ</th><th>Δ SPL</th><th>Δ a</th></tr></thead><tbody>';
   for(const k of F.mounts)s+='<tr'+(k===i.mount?' class="f14active"':'')+'><th>'+names[k]+'</th><td>'+fmt(r[k],2)+'</td><td>'+fmt(r[acc(k)],1)+'</td><td>'+sign(r[k]-r.direct,3)+'</td><td>'+sign(r[acc(k)]-r.accDirect,1)+'</td></tr>';
   return s+'</tbody></table>';
  }
  const sixty=sol.at60,peak=i.peak,namesHz=k=>i[k].slice(0,3).map(v=>fmt(v.f,1)).join(' · ');
  const txt='<div class="floor14 f14out"><strong>'+names[b]+' · '+fmt(s.f,1)+' Гц</strong>'+detail(s)+
    '<p>Вертикальное ускорение пола под слушателем, дБ от 1 мкм/с² RMS. Разницы относительно установки на пол. Положительные значения означают усиление.</p>'+
    '<p>'+names[i.mount]+' · '+fmt(s.acceleration*1000,3)+' мм/с². Только от давления '+fmt(s.accAir,1)+' дБ, от отдачи '+fmt(s.accContact,1)+' дБ. Вклады складываются с учётом фаз.</p>'+
    '<p>Без излучения панелей '+fmt(s.base,2)+' дБ SPL. Только излучение пола '+fmt(s.floorSPL,2)+' дБ SPL.</p>'+
    '<table><thead><tr><th>Дом</th><th>RT60, с</th><th>SPL, дБ</th><th>a, дБ</th></tr></thead><tbody>'+
    '<tr><th>'+names[b]+'</th><td>'+fmt(i.rt60)+'</td><td>'+fmt(s[i.mount],2)+'</td><td>'+fmt(s[acc(i.mount)],1)+'</td></tr>'+
    '<tr><th>'+names[other]+'</th><td>'+fmt(i.otherRT60)+'</td><td>'+fmt(s.other,2)+'</td><td>'+fmt(s.accOther,1)+'</td></tr></tbody></table>'+
    '<p>Собственные частоты пола без нагрузки, Гц<br>'+names[b]+' · '+namesHz('modes')+'<br>'+names[other]+' · '+namesHz('otherModes')+'</p>'+
    '<p>При массе '+fmt(i.mass,1)+' кг на неподвижном основании вертикальный резонанс '+fmt(a.vertical,1)+' Гц, качание '+fmt(a.rock,1)+' Гц.</p>'+
    (peak?'<p>Максимум ускорения на сетке 40–90 Гц для «'+names[i.mount]+'» при '+fmt(peak.f,1)+' Гц. Узкие пики могут лежать между отсчётами.</p>':'')+
