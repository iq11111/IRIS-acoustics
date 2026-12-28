// SPDX-License-Identifier: AGPL-3.0-only
// Single-driver installation worksheet. Millimetres measured normal to the
// door skin. Does not approximate the door by a sealed acoustic enclosure.
const DoorFit10=(()=>{
 'use strict';
 const fields={
  up:['До стекла / механизма · поднято','Glass / mechanism · window up'],
  down:['До стекла / механизма · опущено','Glass / mechanism · window down'],
  spacer:['Толщина проставки','Spacer thickness'],
  front:['Выступ вперёд с учётом хода','Forward reach including travel'],
  trim:['До обшивки / решётки','Trim / grille distance'],
  margin:['Минимальный запас с каждой стороны','Minimum clearance on each side']
 };
 const keys=Object.keys(fields);
 function validate(value){
  if(!value||value.version!==1||Object.keys(value).some(k=>k!=='version'&&!keys.includes(k))||
   keys.some(k=>!Number.isFinite(value[k])||value[k]<0||value[k]>1500))throw Error('Проверьте размеры установки в двери, мм.');
  return Object.fromEntries(['version',...keys].map(k=>[k,value[k]]))
 }
 function open(){
  const en=!!window.irisLanguage?.english,t=(r,e)=>en?e:r;
  const q=p,g=q.driverDepth;
  const d=document.createElement('dialog');d.id='doorFit10';d.setAttribute('translate','no');
  d.setAttribute('aria-labelledby','doorCaption10');
  d.innerHTML='<style>'+
   '#doorFit10{width:min(690px,95vw);max-width:95vw;max-height:92dvh;margin:auto;box-sizing:border-box;overflow:auto;padding:0;color:var(--ink);background:var(--bg);border:0;border-radius:16px;font:14px/1.48 system-ui}'+
   '#doorFit10::backdrop{background:#0c1b2b99}#doorFit10 form{display:grid;gap:12px;padding:clamp(14px,3vw,24px)}'+
   '#doorFit10 h2{font-size:20px;margin:0}#doorFit10 p{margin:0}#doorFit10 .pairs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 16px}'+
   '#doorFit10 label{display:grid;align-content:end;gap:5px;font-size:13px}#doorFit10 input{box-sizing:border-box;width:100%;min-width:0;padding:9px;height:38px}'+
   '#doorFit10 output{background:var(--soft);padding:12px;border-radius:9px;white-space:pre-line;font-weight:600}'+
   '#doorFit10 output.bad{background:#ffac601f;color:inherit;border:1px solid #dd893c}#doorFit10 .end{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}'+
   '#doorFit10 .hint{font-size:12px}#doorFit10 svg{display:block;width:100%;border-radius:10px;margin-top:8px}'+
   '@media(max-width:480px){#doorFit10 .pairs{grid-template-columns:1fr}}'+
   '</style><form><h2 id="doorCaption10">'+t('Дверь автомобиля · монтажные зазоры','Car door · mounting clearances')+'</h2>'+
   '<p id="driver10"></p><p>'+t('Одна головка снаружи металла. Все расстояния в мм по нормали от металла двери. Передний выступ измеряйте от опорной плоскости фланца.',
    'One driver on the outside of the metal skin. Measure normal distances from the metal in mm. Measure forward reach from the mounting face.')+'</p>'+
   '<div class="pairs"></div><output aria-live="polite"></output>'+
   '<p class="hint">'+t('Сверьте глубину G с чертежом. Проверьте весь ход стекла, вентиляцию, крепёж и вырез на месте. Оставьте штатный дренаж открытым. Проверка зазоров не меняет объём и АЧХ короба. Акустическая модель двери в разработке.',
   'Verify depth G against the drawing. Check all window positions, ventilation, mounting and the cutout on the vehicle. Keep factory drains open. Clearance checks leave box volume and response unchanged. The acoustic door model is in development.')+'</p>'+
   '<div class="end"><button type="button" class="outline" id="deleteDoor10">'+t('Убрать из проекта','Remove from project')+'</button>'+
   '<button type="button" class="outline" id="closeDoor10">'+t('Закрыть','Close')+'</button>'+
   '<button type="submit" class="primary" id="saveDoor10">'+t('Сохранить в проект','Save to project')+'</button></div></form>';
  d.querySelector('#driver10').textContent=q.name+' · G = '+g+t(' мм',' mm');
  const form=d.querySelector('form'),out=form.querySelector('output'),pair=form.querySelector('.pairs');
  const inputs={};
  for(const k of keys){
   const label=document.createElement('label'),input=document.createElement('input');
   input.type='number';input.id='door10-'+k;input.min='0';input.max='1500';input.step='any';input.required=true;
   input.inputMode='decimal';input.value=q.doorFit?.[k]??'';input.placeholder=t('мм','mm');
   label.append(t(...fields[k]),input);pair.append(label);inputs[k]=input
  }
  const read=()=>validate({version:1,...Object.fromEntries(keys.map(k=>[k,inputs[k].valueAsNumber]))});
  const mm=x=>Number(x.toFixed(3)).toLocaleString(en?'en-US':'ru-RU',{maximumFractionDigits:3})+t(' мм',' mm');
  function refresh(){
   out.classList.remove('bad');
   if(!(Number.isFinite(g)&&g>0)||!form.matches(':valid')){
    out.textContent=t('Укажите размеры и требуемый запас. При отсутствии проставки укажите 0.','Enter dimensions and clearance. Use 0 if there is no spacer.');return
   }
   const {up,down,spacer,front,trim,margin}=read();
   const a=up+spacer-g,b=down+spacer-g,c=trim-spacer-front;
   const low=Math.max(0,g+margin-Math.min(up,down)),high=trim-margin-front;
   const ok=Math.min(a,b,c)>=margin;
   out.classList.toggle('bad',!ok);
   out.textContent=t('Зазор при поднятом стекле','Window up')+'  '+mm(a)+'\n'+
    t('При опущенном','Window down')+'  '+mm(b)+'\n'+t('Перед обшивкой','At trim')+'  '+mm(c)+'\n'+
    (ok?t('По указанным размерам запас соблюдён.','Entered clearances meet the specified margin.'):
    t('Недостаточный запас.','Insufficient clearance.'))+' '+
    (low>high?t('Одной проставкой это не решить.','A spacer alone cannot resolve this.'):
      t('Диапазон толщины проставки ','Spacer range ')+mm(low)+' – '+mm(high));
   // Positive axis towards the interior. Draw the rear obstacle nearest to the basket.
   const rear=-Math.min(up,down),min=Math.min(rear,spacer-g,0),max=Math.max(trim,spacer+front);
   const x=n=>35+430*(n-min)/(max-min);
   const wall=(pos,colour)=>'<path d="M'+x(pos)+' 22v60" stroke="'+colour+'" stroke-width="3"/>';
   const range=(l,r,y,fill)=>'<rect x="'+x(l)+'" y="'+y+'" width="'+(x(r)-x(l))+'" height="20" rx="3" fill="'+fill+'"/>';
   out.insertAdjacentHTML('beforeend','<svg role="img" aria-label="'+t('Сечение по оси динамика','Axial section')+'" viewBox="0 0 500 103">'+
    '<rect width="500" height="103" fill="#172938"/>'+wall(0,'#a1afbc')+wall(rear,'#efb07a')+wall(trim,'#efb07a')+
    range(0,spacer,25,'#e4c19a')+range(spacer-g,spacer+front,50,ok?'#50cabc':'#ef9373')+
    '<path d="M'+x(spacer)+' 44v31" stroke="white" stroke-width="2"/>'+
    '<g font-family="system-ui" font-size="12" fill="#eaf6fb"><text x="13" y="16">'+t('Стекло / механизм','Glass / mechanism')+'</text>'+
    '<text x="250" y="16" text-anchor="middle">'+t('Проставка','Spacer')+'</text><text x="487" y="16" text-anchor="end">'+t('Обшивка','Trim')+'</text>'+
    '<text x="250" y="95" text-anchor="middle">'+t('Габарит головки · белая черта — фланец','Driver envelope · white line marks flange')+'</text></g></svg>')
  }
  function commit(fit){
   if(p!==q){out.textContent=t('Проект изменился. Откройте заново.','Project changed. Open this tool again.');return}
   if(JSON.stringify(q.doorFit)!==JSON.stringify(fit)){
    remember();p={...q};if(fit)p.doorFit=fit;else delete p.doorFit;render()
   }
   d.close()
  }
  form.oninput=refresh;form.onsubmit=e=>{e.preventDefault();if(g>0&&form.reportValidity())commit(read())};
  d.querySelector('#deleteDoor10').hidden=!q.doorFit;d.querySelector('#deleteDoor10').onclick=()=>commit();
  d.querySelector('#closeDoor10').onclick=()=>d.close();d.onclose=()=>d.remove();
  d.addEventListener('keydown',e=>e.stopPropagation());document.body.append(d);d.showModal();refresh()
 }
 return Object.freeze({validate,open})
})();
