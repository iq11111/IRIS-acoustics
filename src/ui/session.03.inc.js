let qwDraft19=null,appliedRev19=-1;
function setupAgent19(){
 const b=$('mcp19');b.onclick=openAgent19;
 if(bridge19.enabled){
  b.querySelector('span').textContent='Редактор агента';
  bridge19.subscribe((s,error)=>{
   b.classList.add('new19');
   b.querySelector('b').textContent=error?'MCP · нет связи':'MCP · '+(s?.revision??0);
   b.title=error||'Получено обновление. Проверьте проект перед загрузкой.'
  });
  bridge19.start();setTimeout(()=>{if(bridge19.latest?.request||bridge19.latest?.project)openAgent19()},250)
 }
}
function openAgent19(){
 if($('car19'))return;
 const L=bridge19,active=L.enabled,sample=QW19.sample,schema=QW19.schema;
 const d=lab18('ЧВ для автомобиля',active?'Локальный редактор MCP':'Подбор по размерам багажника · малый сигнал',
 '<div id="car19"><div class="i18row c19nav"><button id="c19Demo">Проверить на примере</button><button id="c19Current">Взять динамик проекта</button><button id="c19Blank">Чистая форма</button><button id="c19Recheck">Проверить открытый ЧВ</button><button id="c19Prompt">Задание для агента</button></div>'+
 '<section class="i18card" id="c19Bridge" hidden><div id="c19Peer"></div><div class="i18row"><button id="c19Read">Получить черновик</button><button id="c19Send">Передать выбранный вариант</button><button id="c19Push">Отправить правки из 3D</button><button id="c19Export">Выгрузить версию агента</button><button id="c19Refresh">Обновить</button></div><div id="c19Receipt" class="i18note"></div></section>'+
 '<details class="i18card" id="c19Task"><summary>Подключение MCP и запрос на естественном языке</summary><p>Текст понимает внешний агент с доступом к интернету и клиентом MCP. Локальная IRIS считает варианты. Веб-поиск остаётся в выбранном клиенте. Можно запустить расчёт вручную в форме ниже.</p>'+
 '<textarea id="c19Text" aria-label="Текст задания агенту" rows="4" maxlength="2000"></textarea>'+
 '<div class="i18row"><button id="c19Copy">Копировать запрос для агента</button><button id="c19Request" hidden>Передать текст в сеанс</button><button id="c19Download">Скачать задание TXT</button></div><div id="c19Message" class="i18note"></div>'+
 '<p>Распакуйте комплект IRIS 19. В клиенте с поддержкой MCP по stdio выберите команду <code>node</code> и единственный аргумент с полным путём к <code>iris-mcp.cjs</code>. Требуется Node.js 20 или новее. Пример конфигурации лежит в архиве. Спросите агента, затем откройте его локальную ссылку из <code>iris_open_editor</code>. Не сообщайте её другим. При перезагрузке нужна новая ссылка.</p>'+
