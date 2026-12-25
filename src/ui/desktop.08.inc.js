   local.innerHTML=tabs.map(t=>navButton(...t)).join('');
   for(const b of local.children)b.setAttribute('aria-pressed',String(b.dataset.do===sub));
   local.hidden=!tabs.length;
   panel.innerHTML=walls?'':area==='space'?rooms():area==='analysis'&&sub==='analysis'?detail():
    area==='box'&&sub==='fill'?line('rigidity','wall','Рёбра и распорки','Рёбра укрепляют стенки и уменьшают полезный объём.')+
     (p.fold?line('line','line','Перегородки канала'):p.vent&&p.slot?line('fins','parts','Перегородки в порту'):'')+
     (!p.fold&&!p.horn?line('brace','settings','Подбор ребра'):'')+
     (p.horn?note('Для рупора проверьте заполнение камеры отдельно.'):''):
    area==='box'&&sub==='port'?line('ports','port','Несколько труб','До четырёх выходов. Каждой трубе можно задать стенку, длину, диаметр и координаты.'):
    area==='speaker'&&sub==='speaker'?line('twin','speaker',hasTwin21(p)||isPair(p)?'Два динамика · настройка':'+ Добавить динамик','Настройте две одинаковые головки на фасаде или изобарическую пару.')+line('source','size','Профиль диффузора','Диффузор, подвес и колпачок задают геометрию передней полости.'):'';
   if(p.bp22&&((area==='box'&&sub==='fill')||(area==='speaker'&&sub==='speaker')))panel.innerHTML=area==='speaker'?line('source','size','Профиль диффузора'):note('Одинаковые материал и заполнение в обеих камерах.');
   if(area==='box'&&sub==='size'&&!p.activePR25&&!p.fold&&!p.horn&&!p.bp22)panel.innerHTML=line('solid','box','Выбор формы и импорт STL','Задайте нестандартную геометрию и оцените её внутренний объём.')+line('twin','speaker',hasTwin21(p)||isPair(p)?'Два динамика · настройка':'+ Добавить динамик');
   if(area==='analysis'&&sub==='analysis'&&!walls)panel.insertAdjacentHTML('beforeend',line('pr24','woofer22','ПИ · отдельное сравнение с ЗЯ','Независимый расчёт IRIS 24 со своим Vb. Настройки проекта находятся в разделе «Корпус».'));
  }
  if(area==='finish'&&!walls){const html=summary();if(panel.dataset.html!==html||!$('numbers20')){panel.dataset.html=html;panel.innerHTML=html}}
  if(area==='risk'&&!walls)paintRisk21();
  updateSignal21();
  if(area==='speaker'&&sub==='speaker'&&!walls&&!p.ortho27){
   let row=panel.querySelector('#otherDriver29');
   if(!row){row=document.createElement('button');row.id='otherDriver29';row.className='full';row.onclick=()=>p.duo29?showPair29():startPair29();
    const previous=panel.querySelector('[data-do="twin"]')?.closest('.i20item');
    if(previous)previous.after(row);else panel.prepend(row)
   }
   row.textContent=p.duo29?'Два короба · настроить полосы':'+ Добавить другой динамик';
  }
  panel.hidden=!panel.childElementCount;
 }
 title.onclick=onAction;
 syncDesk20=syncSections;
 syncTab20=(t,k)=>{
  if(locked)return;
  if(t==='speaker'||t==='measure'){area='speaker';sub=t}
  else if(t==='box'||t==='signal'){area=t==='signal'||k==='signal'?'signal':k==='analysis'?'analysis':'box';sub=t==='signal'?'signal':(k||boxTab10)}
  syncSections()
 };
 focusDetail20=()=>{body.classList.add('detail20')};
 document.querySelector('.analysis').prepend(newEl('button','hideDetail20','Закрыть раздел ×'));
 $('hideDetail20').onclick=()=>body.classList.remove('detail20');
 $('simpleToggle').onclick=actions.more;
 $('modelTab').addEventListener('click',()=>{syncSections()});
 for(const id of ['wallsTab','drawingTab','partsTab'])$(id).addEventListener('click',()=>{syncSections();if(id!=='wallsTab')uiScroll20()});
 function uiScroll20(){if(scenePanel.getBoundingClientRect().top<0||innerWidth<=820)scenePanel.scrollIntoView({block:'start',behavior:'smooth'})}
 window.loadedProject20=()=>{if(p.ortho27)return;if(!locked){go('box',isElbow(p)?'port':'size',false);focusWall26()}};
