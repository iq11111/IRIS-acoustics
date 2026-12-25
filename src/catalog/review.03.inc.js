 modal(fromText?'Параметры из текста':'Карточка динамика',
 '<section class="iris24" id="card24">'+(fromText?
 '<label>Вставьте значения T/S из паспорта одного динамика<textarea id="raw24" rows="4" maxlength="60000" placeholder="Fs 35 Гц&#10;Vas 60 л&#10;Qts 0,38"></textarea></label>'+
 '<button class="outline" type="button" id="read24">Заполнить из текста</button><p id="status24" role="status"></p><p class="warn" id="parseHints24"></p>':
