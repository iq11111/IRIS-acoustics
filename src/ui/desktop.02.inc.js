 woofer22:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0', speaker:'M5 2h14v20H5z M16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0M13.5 6a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 box:'M12 2 2.8 7.3v10L12 22l9.2-4.7v-10L12 2Zm-9 5.3L12 12l9-4.7M12 12v10',
 risk:'M12 3 2 21h20ZM12 9v5m0 3v.3', space:'M3 19V5l6-2 6 2 6-2v14l-6 3-6-3-6 2ZM9 3v14m6-12v15',
 finish:'M5 22V3m0 1c5-4 9 3 15 0v11c-6 3-10-4-15 0M10 5v8m5-7v8M6 9c5-3 9 3 14 0',
 size:'M3 4h18v16H3z M7 4v5m5-5v3m5-3v5M3 15h4',
 port:'M4 20V4h16v16zM4 15h11V8h5M10 15v5',
 fill:'M3 7l9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5',
 line:'M3 20V4h18v16H9V9h6v5',
 signal:'M3 12h3l3-9 5 18 3-9h4',
 analysis:'M3 3v18h18M6 15l4-7 4 5 6-8',
 play:'M4 15V9a8 8 0 0 1 16 0v6M4 12h4v8H6a2 2 0 0 1-2-2zm16 0h-4v8h2a2 2 0 0 0 2-2z',
 file:'M3 6h7l2 3h9v11H3V6z',arrow:'m9 6 6 6-6 6',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
 waves:'M3 8h13a3 3 0 1 0-3-3M2 12h18a2 2 0 1 1-2 2M4 16h8a3 3 0 1 1-3 3',
 wall:'M3 3h18v18H3zM6 13h3l2-6 3 10 2-4h2',
 parts:'M3 3h18v18H3zM11 3v18M11 12h10M3 9h8',
 car:'M3 13l3-7h12l3 7v6H3zm0 0h18M6 16h2m8 0h2M4 20v1m16-1v1',
 settings:'M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11M9 4h4v4H9zM15 10h4v4h-4zM6 16h4v4H6z',
 download:'M4 16v5h16v-5M12 2v13m-5-5 5 5 5-5',chart:'M2 20h20M3 16c5 0 6-7 8-10s3 12 5 9 3-10 5-12',
 material:'M5 2v6m4-6v6m4-6v6m4-6v6M3 8h16v5H3zM9 13v8h4v-8',
 };
 const ico=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[k]||paths.settings)+'"/></svg>';
 const newEl=(tag,id,html='')=>{let e=document.createElement(tag);e.id=id;e.innerHTML=html;return e};
 const sections={speaker:['Динамик','Введите параметры динамика, чтобы рассчитать его поведение в коробе.'],box:['Короб','Выберите оформление и укажите размеры корпуса.'],signal:['Сигнал','Задайте напряжение или мощность, сопротивление и фильтры.'],analysis:['Анализ','Сравните расчёты и проверьте работу корпуса.'],risk:['Риски','Проверьте геометрию, нагрузку и движение воздуха.'],space:['Среда','Сравните звучание в разных условиях.'],finish:['Финиш','Проверьте объём, параметры и детали перед раскроем.']};
 const names={speaker:'Динамик',box:'Короб',signal:'Сигнал',analysis:'Анализ',risk:'Риски',space:'Среда',finish:'Финиш'};
 const help=(what)=>'<button type="button" class="i20q" aria-label="'+esc(what)+'" data-why="'+esc(what)+'">?</button>';
 const dock=newEl('nav','dock20',Object.keys(names).map(k=>'<button data-go="'+k+'" id="go20_'+k+'" aria-label="'+names[k]+'" title="'+sections[k][1]+'">'+ico(k)+'<span>'+names[k]+'</span></button>').join(''));
 dock.setAttribute('aria-label','Разделы проекта');main.insertBefore(dock,rail);
 const title=newEl('div','heading20');rail.prepend(title);
 const local=newEl('nav','local20');title.after(local);
 const panel=newEl('div','active20');local.after(panel);
 const stageTitle=newEl('div','stageTitle20');scenePanel.prepend(stageTitle);
 const stageInfo=newEl('span','projectType20');stageTitle.append(stageInfo);
 const left=scenePanel.querySelector('.sheetNav');$('magnet').querySelector('span').textContent='Центрирование';
 const row=newEl('div','sceneTop20');stageTitle.append(row);
 for(const id of ['magnet','coolBtn','saveSvg'])row.append($(id));
 for(const [id,key,label] of [['modelTab','box','3D-модель'],['wallsTab','wall','Жёсткость и рёбра']]){
  const b=$(id);b.title=label;b.setAttribute('aria-label',label);
  b.innerHTML=key==='box'?'<strong>3D</strong>':ico(key)
 }
 const player=$('iris19');scenePanel.after(player);
 const ph=document.querySelector('.plotHead'),head29=newEl('div','head29');
 ph.before(head29);head29.append($('curves'),$('flex13'),$('compare'));
 ph.querySelector('h2')?.remove();ph.querySelector('.push')?.remove();
 const tools=newEl('div','band29');tools.append($('measure'),$('band'));const legend=document.querySelector('.legend');head29.after(legend);
 const z=newEl('div','scale31','<button class="outline" type="button" id="zAuto31" title="Показать весь график" aria-pressed="true">Авто</button><button type="button" class="outline" id="z20_31" title="Приблизить АЧХ до нижней границы −20 дБ">−20 дБ</button>');
 const slider=document.createElement('input');slider.type='range';slider.id='zDb31';slider.min=-60;slider.max=-5;slider.step=1;slider.value=-20;slider.setAttribute('aria-label','Нижняя граница АЧХ в децибелах');
 const ch=graph.parentNode;ch.prepend(slider);ch.classList.add('chart31');
 z.setAttribute('role','group');z.setAttribute('aria-label','Масштаб АЧХ');
 const status=newEl('div','panelState31');status.hidden=true;legend.after(status);
 legend.append(z,tools);ChartR2.install(head29,tools);
 $('zAuto31').onclick=()=>ChartR2.floor(null);
 $('z20_31').onclick=()=>ChartR2.floor(-20);
 slider.oninput=()=>ChartR2.floor(+slider.value);
 slider.ondblclick=()=>ChartR2.floor(null);
 $('band').setAttribute('aria-label','Частотный диапазон');
 $('measure').textContent='Замер';$('band').title='Показать полосу частот';
 
/*@iris:car*/ if(bridge19.enabled){head.append($('mcp19'));body.classList.add('peer20')}
/*@iris:end*/ const hidePlayer=newEl('button','hidePlay20','×');hidePlayer.title='Скрыть панель воспроизведения';hidePlayer.setAttribute('aria-label',hidePlayer.title);
 player.querySelector('.i19line').append(hidePlayer);
 hidePlayer.onclick=()=>{if(!$('a19panel').hidden)$('listen19').click();if($('a19play').textContent==='Ⅱ')$('a19play').click();body.classList.remove('listening20')};
 const menu=newEl('nav','bar20',['Файл','Редактирование','Слои','Вид','Поиск'].map((k,i)=>'<button data-menu="'+[0,1,2,4,3][i]+'" type="button" aria-expanded="false">'+k+'</button>').join(''));
 head.querySelector('.brand').after(menu);menu.lastElementChild.removeAttribute('aria-expanded');menu.lastElementChild.title='Поиск инструментов · Ctrl+K'
 const menuBox=newEl('div','menu20');menuBox.hidden=true;body.append(menuBox);
 const qaTip=newEl('div','tip20');qaTip.hidden=true;qaTip.setAttribute('role','tooltip');body.append(qaTip);
 const click=id=>()=>$(id)?.click();
 let area='box',sub='size',locked=false,cache='',menuId=null;
 const navButton=(id,key,name,why)=>'<button type="button" data-do="'+id+'" title="'+esc(why||name)+'">'+ico(key)+'<span>'+name+'</span></button>';
 const line=(id,key,name,why)=>'<div class="i20item">'+navButton(id,key,name,why)+(why?help(why):'')+'</div>';
 const label=t=>'<h3 class="i20label">'+t+'</h3>';
 const note=t=>'<p class="i20note">'+t+'</p>';
 function listening(){
  body.classList.add('listening20');openMusic19()
 }
 const actions={
  oHome27:()=>document.getElementById('leave27')?.click(),oCompare27:()=>document.getElementById('o27_pin')?.click(),oExport27:()=>document.getElementById('o27_csv')?.click(),oCut27:()=>document.getElementById('o27_cut')?.click(),oView27:()=>document.getElementById('o27_reset')?.click(),oStock27:()=>document.getElementById('finish27')?.click(),
