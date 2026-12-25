 '<div class="i24grid">'+keys24.map(k=>{const [label,u]=spec24(k);return '<label>'+esc(label)+(u?', '+esc(u):'')+'<input autocomplete="off" type="text" inputmode="decimal" id="v24_'+k+'" data-field="'+k+'"></label>'}).join('')+'</div>'+
 '<p id="missing24"></p><p id="warnings24" class="warn"></p><p>Проверьте единицы. Введите Re постоянного тока отдельно от номинального сопротивления. Без Le расчёт идёт без индуктивности. Без Pe или Xmax соответствующий предел не проверяется.</p>'+
 '<footer><button type="button" id="other24">Каталог</button><button type="button" class="primary" id="take24">'+(onPick?'Передать в мастер':'Перейти к установке')+'</button></footer></section>');
 const host=$('card24'),dialog=$('dialog'),take=$('take24'),input=k=>$('v24_'+k);
