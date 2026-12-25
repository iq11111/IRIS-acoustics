   const area=$('rawBox24');area.querySelector('#litres27')?.remove();
   $('litres27')?.remove();
   const uncertain=[...String(raw).matchAll(/(?:^|\s)vas[ \t:=-]*(?:\r?\n[ \t]*)?(\d+(?:[.,]\d+)?)[ \t]*[nп](?=\s|$)/giu)];
   if(uncertain.length===1&&!input('vas').value.trim()&&data.vas==null&&valid('vas',Number(uncertain[0][1].replace(',','.')))){
    const unit=document.createElement('button');unit.type='button';unit.id='litres27';unit.className='outline';
    const value=uncertain[0][1].replace('.',',');unit.textContent='Подтвердить по снимку · Vas '+value+' л';
    area.before(unit);unit.onclick=()=>{input('vas').value=value;input('vas').classList.add('has24');check();unit.remove();$('parseHints24').textContent=hints.filter(x=>!x.startsWith('vas —')).join(' ');$('status24').textContent='Литры подтверждены вручную. Сверьте остальные поля.'};
    input('vas').addEventListener('input',()=>unit.remove(),{once:true})
   }
