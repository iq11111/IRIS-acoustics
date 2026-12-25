   changes.replaceChildren();
   const kept=[];
   for(const [k,v] of Object.entries(data)){
    const el=input(k),old=el.value.trim(),nv=String(v).replace('.',',');
    if(old&&Number(old.replace(',','.'))!==v){
     const choice=document.createElement('button');choice.type='button';choice.className='outline';
     choice.textContent=spec24(k)[0]+' · '+old+' → '+nv;
     choice.onclick=()=>{el.value=nv;el.classList.add('has24');choice.remove();if(!changes.querySelector('button'))changes.replaceChildren();check()};
     kept.push(choice)
    }else if(!old){el.value=nv;el.classList.add('has24')}
   }
   if(kept.length){
    const why=document.createElement('p');why.textContent='Уже заполненные значения сохранены. Нажмите на нужную замену, чтобы принять её.';
    changes.append(why,...kept)
   }
   check();
