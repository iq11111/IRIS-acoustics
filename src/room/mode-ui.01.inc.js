const ModeUI11=(()=>{
  'use strict';
  const names={axial:'Осевая',tangential:'Касательная',oblique:'Косая'};
  const keyOf=m=>[m.nx,m.ny,m.nz].join(',');
  const indices=m=>[m.nx,m.ny,m.nz].join(' · ');
  function panel(btn,check){
    return '<div class="r9Panel r11Panel"><div class="r9Line"><h3>Моды до 300 Гц</h3>'+
      '<select id="r9Kind" aria-label="Тип моды"><option value="all">Все типы</option><option value="axial">Осевые</option><option value="x">По ширине X</option><option value="y">По глубине Y</option><option value="z">По высоте Z</option><option value="tangential">Касательные</option><option value="oblique">Косые</option></select>'+
      '<span id="r9Count"></span>'+btn('OnPlot','На АЧХ →','Перейти на частоту выбранной моды')+'</div>'+
      '<div class="r11Content"><div class="r11Browser"><div class="r11Columns"><span>Гц</span><span>X · Y · Z</span></div>'+
      '<div id="r9Options" aria-label="Частоты и индексы мод"></div><div class="r11Page">'+btn('Prev','‹','Предыдущая страница')+'<span id="r9Page"></span>'+btn('Next','›','Следующая страница')+'</div></div>'+
      '<div class="r11Detail"><div class="r11Header"><b id="r9ModeHz"></b><span id="r9ModeID"></span></div>'+
      '<div id="r9Nodes" tabindex="0"></div>'+
      '<div class="r11Meters">'+[['Coupling','Возбуждение колонками','Все включённые короба с учётом фаз, задержек и полярности'],['Place','Форма моды у слушателя','Модуль формы моды на высоте ушей'],['Heard','Итоговая амплитуда','Возбуждение × коэффициент места слушателя']].map(([k,label,tip])=>'<div title="'+tip+'"><span>'+label+'</span><b id="r9'+k+'"></b><i><em></em></i></div>').join('')+'</div>'+
      '<div id="r9Factors"></div>'+
      check('Driven','Учитывать колонки в цвете',false,'Изменять насыщенность по возбуждению моды всеми включёнными колонками')+
      '<div class="r9Tip" id="r9ModalHint"></div><div class="r9Tip" id="r9RTInfo"></div></div></div></div>';
  }
  const help='<div>Вкладка «Моды 3D» показывает форму одной стоячей волны при жёстких стенах. X, Y, Z — число полуволн по ширине, глубине и высоте. Красный и синий обозначают противоположные фазы давления. Оба цвета могут быть громкими. На плане показана вся шкала с белыми узлами. В объёме показаны зоны от 60 % максимума и пунктирные узловые плоскости. Поверните комнату за фон. Кнопка «↺ Вид» вернёт исходный ракурс. Выберите «План» и задайте высоту, чтобы рассмотреть любой срез.</div>'+
    '<div>Уровень возбуждения нормирован на максимум при тех же уровнях колонок, если все они в пучностях и их вклады синфазны. «Форма моды у слушателя» — модуль формы в точке ушей. Произведение этих долей показывает относительную амплитуду одной моды. Числа рядом с коробами — значения формы со знаком в центре излучателя до учёта задержки и полярности. Уровень в дБ SPL смотрите на АЧХ. Там учтены все пути в пределах порядка отражений, без повторного прибавления мод.</div>'+
    '<div>RT60 — время спада на 60 дБ. Включите флажок и задайте секунды для оценки одинакового поглощения всех поверхностей по Эйрингу. Снимите флажок для возврата к шести прежним значениям. В ручном режиме показана оценка RT60 по площадям. Для поля и АЧХ нужны включённые отражения и порядок выше нуля. Конечный порядок обрезает поздний хвост спада.</div>'+
    '<div>На шкале 0–300 Гц выберите ближайшую моду мышью. Стрелки перебирают их по порядку, включая совпадающие частоты. Длина штрихов показывает плотность мод. Оранжевая полоса показывает оценку ширины выбранного резонанса.</div><div>Ширина резонанса около 2,2 / RT60 и частота Шрёдера около 2000 √(RT60 / V) ориентировочны. В реальной комнате затухание отдельных басовых мод может отличаться от общего RT60. В этой модели RT60 меняет потери на отражениях, частоты мод и их узлы задают геометрия и скорость звука.</div>';
  function mount({root,el,state:p,field,fmt9:fmt,sign,alphaChoice,schedule,redraw,switchView}){
    let last=p.mode,tag='',pageNo=0,rows=[],shorts=[],result,driven=p.mode?.driven??true;
    const size=256,kind=el('Kind'),options=el('Options'),rt=el('RT'),use=el('UseRT');
    const chosen=()=>p.mode!=null;
    const pct=v=>fmt(v*100,1)+' %';
    const display=(v,n=1)=>Number.isFinite(v)?fmt(v,n):'∞';
    const first=type=>Modes11.list(p,{type,limit:1}).modes[0];
    const valid=m=>m&&Modes11.frequency(p,m)<=300+1e-8;
    const set=m=>{const {nx,ny,nz}=m;last=p.mode={nx,ny,nz,driven}};
    const meter=(id,v)=>{
      const b=el(id);b.textContent=pct(v);
      b.nextElementSibling.firstChild.style.width=(v*100)+'%';
    };
    // The full index can contain 216,491 modes. Bin markers in screen pixels
    // and binary-search the sorted index instead of allocating DOM for all.
    const rail=el('Rail'),railText=el('RailLabel');
    const railTitle='Выбор моды по частоте · 0–300 Гц';
    let railBins=null,railKey='';
    function nearest(hz){
      const type=kind.value,n=Modes11.list(p,{type,max:hz,limit:0}).total;
      const pair=Modes11.list(p,{type,offset:Math.max(n-1,0),limit:2}).modes;
      return pair.sort((a,b)=>Math.abs(a.f-hz)-Math.abs(b.f-hz))[0];
    }
    function railDraw(a){
      const W=rail.clientWidth,H=rail.clientHeight;
      if(W<40||H<20)return;
      const type=kind.value,bins=Math.floor(W-8),key=tag+'|'+type+'|'+bins;
      if(railKey!==key){
        railKey=key;railBins=new Uint32Array(bins);
        for(let i=0;i<bins;i++)railBins[i]=Modes11.list(p,{type,min:300*i/bins,max:300*(i+1)/bins,limit:0}).total;
      }
      const dpr=Math.min(3,window.devicePixelRatio||1);
      const width=Math.round(W*dpr),height=Math.round(H*dpr);
      if(rail.width!==width||rail.height!==height){rail.width=width;rail.height=height}
      const ctx=rail.getContext('2d'),night=document.documentElement?.dataset?.theme==='dark';
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,W,H);
      const toX=f=>4+bins*f/300;
      const x=toX(a.f),B=result.bandwidth;
      if(B>0&&Number.isFinite(B)){
        ctx.fillStyle=(night?'#6e4430':'#ffddbd');
        ctx.fillRect(x-bins*B/600,0,bins*B/300,H-13);
      }
      ctx.fillStyle=(night?'#6dd9ce':'#4b8087');
      for(let i=0;i<bins;i++)if(railBins[i]){
        const v=Math.min(H-15,9+4*Math.log2(railBins[i]));
        ctx.fillRect(4+i,H-13-v,1,v);
      }
      ctx.fillStyle=(night?'#d1e4f6':'#38556b');ctx.font='10px "Segoe UI",sans-serif';
      for(let j=0;j<=300;j+=W<320?100:50){
        ctx.textAlign=j===0?'left':j===300?'right':'center';
        ctx.fillText(String(j),toX(j),H-2);
      }
      ctx.fillStyle=(night?'#ff9b67':'#cc491a');ctx.fillRect(x-1.25,1,2.5,H-13);
      rail.setAttribute('aria-valuenow',String(+Math.min(300,a.f).toFixed(3)));
      rail.setAttribute('aria-valuetext',fmt(a.f,2)+' Гц · '+indices(a));
      railText.textContent=railTitle;
    }
    function railPick(e){
      const r=rail.getBoundingClientRect();
      return nearest(Math.max(0,Math.min(300,(e.clientX-r.left-4)*300/(r.width-8))));
    }
    rail.onpointermove=e=>{
      const m=railPick(e);if(!m)return;
      railText.textContent=fmt(m.f,2)+' Гц · '+names[m.type]+' · '+indices(m);
    };
    rail.onpointerleave=()=>{railText.textContent=railTitle};
    rail.onclick=e=>{
      const m=railPick(e);
      if(m){set(m);locate();redraw()}
    };
    rail.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
      e.preventDefault();
      const f=Modes11.frequency(p,p.mode),type=kind.value,cur=Math.min(300,f);
      const same=Modes11.list(p,{type,min:cur,max:cur}).modes;
      const end=Modes11.list(p,{type,max:cur,limit:0}).total;
      const index=end-same.length+same.findIndex(m=>m.key===keyOf(p.mode));
      const total=Modes11.list(p,{type,limit:0}).total;
      const target=e.key==='Home'?0:e.key==='End'?total-1:index+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1);
      const m=Modes11.list(p,{type,offset:Math.min(Math.max(0,total-1),Math.max(0,target)),limit:1}).modes[0];
      if(m){set(m);locate();redraw()}
    };
    function syncRT(){
      const locked=p.rt60!=null;
      result=Modes11.room(p,p.rt60);
      rt.disabled=!locked;
      if(locked){
        p.alpha.fill(result.alpha);
        p.alpha.forEach((v,i)=>{el('A'+i).value=+v.toFixed(5)});
        el('Surface').value='rt';
      }else{
        const t=result.rt60;
        rt.value=Number.isFinite(t)&&t<=20&&t>=.05?+t.toFixed(3):'';
        rt.placeholder=display(t,2);
      }
      const decay=el('Decay');
      decay.textContent=(locked?'α ≈ '+fmt(result.alpha,3):'RT60 ≈ '+display(result.rt60,2)+' с')+
        (!p.reflections||p.order===0?' · без отражений':'');
      decay.title='Оценка по Эйрингу · '+fmt(result.volume,1)+' м³ · частота Шрёдера ≈ '+display(result.schroeder)+' Гц';
    }
    const option=document.createElement('option');
    option.value='rt';option.textContent='По RT60';option.disabled=true;
    el('Surface').appendChild(option);
    use.onchange=()=>{
      if(use.checked){
        p.manualAlpha=p.alpha.slice();
        p.rt60=rt.valueAsNumber>=.05&&rt.valueAsNumber<=20?rt.valueAsNumber:.35;
        rt.value=p.rt60;
      }else{
        p.alpha=p.manualAlpha.slice();delete p.rt60;delete p.manualAlpha;
        p.alpha.forEach((v,i)=>el('A'+i).value=v);alphaChoice();
      }
      schedule();
      if(use.checked){rt.focus();rt.select()}
    };
    rt.oninput=rt.onchange=e=>{
      if(rt.validity.valid&&use.checked)p.rt60=rt.valueAsNumber;
      schedule(e.type==='input');
    };
    function displayPage(focus=false){
      const type=kind.value,total=Modes11.list(p,{type,limit:0}).total;
      pageNo=Math.max(0,Math.min(pageNo,Math.ceil(total/size)-1));
      const offset=pageNo*size;
      rows=Modes11.list(p,{type,limit:size,offset}).modes;
      el('Count').textContent='Найдено '+total.toLocaleString('ru-RU');
      el('Prev').disabled=!pageNo;el('Next').disabled=offset+size>=total;
      el('Page').textContent=(pageNo+1)+' / '+Math.max(1,Math.ceil(total/size));
      el('Page').parentElement.hidden=total<=size;
      options.innerHTML=rows.map(m=>'<button type="button" class="r11Item" data-key="'+m.key+'" aria-pressed="false" title="'+names[m.type]+' · '+fmt(m.f,3)+' Гц"><b>'+fmt(m.f,2)+'</b><span>'+indices(m)+'</span></button>').join('')||'<p>В этом диапазоне нет таких мод.</p>';
      options.scrollTop=0;highlight(focus);
    }
    function highlight(focus){
      const current=options.querySelector('[aria-pressed=true]');
      const target=options.querySelector('[data-key="'+keyOf(p.mode)+'"]');
      if(current!==target){
        current?.setAttribute('aria-pressed','false');
        target?.setAttribute('aria-pressed','true');
      }
      if(target&&focus)options.scrollTop=Math.max(0,target.offsetTop-options.clientHeight*.35);
    }
    function locate(){
      const f=Modes11.frequency(p,p.mode),type=kind.value;
      const n=Modes11.list(p,{type,max:Math.min(300,f),limit:0}).total;
      const same=Modes11.list(p,{type,min:Math.min(300,f),max:Math.min(300,f)}).modes;
      const at=same.findIndex(m=>m.key===keyOf(p.mode));
      if(at<0&&type!=='all'){kind.value='all';locate();return}
      pageNo=Math.floor((n-same.length+Math.max(at,0))/size);displayPage(true);
    }
    function sync(){
      syncRT();
      const modal=chosen();
      root.classList.toggle('r11Viewing',modal);
      el('Explore').setAttribute('aria-pressed',String(modal));
      el('Response').setAttribute('aria-pressed',String(!modal));
      if(!modal){tag='';return}
      const geometry=[p.w,p.d,p.h,p.speed].join(',');
      if(tag!==geometry){
        tag=geometry;
        shorts=Modes11.list(p,{limit:5}).modes;
        if(!valid(p.mode))set(first(kind.value)||shorts[0]);
        el('Modes').innerHTML=shorts.map((m,i)=>'<button type="button" data-mode="'+i+'" title="Мода '+indices(m)+'">'+fmt(m.f)+'</button>').join('');
        locate();
      }
      el('Driven').checked=driven;
    }
    function show(m,reset=false){
      if(!m)return;
      set(m);
      if(reset){kind.value='all';locate()}else highlight(false);
      redraw();
    }
    kind.onchange=()=>{
      pageNo=0;displayPage();
      if(rows.length&&!rows.some(m=>m.key===keyOf(p.mode)))show(rows[0]);
    };
    options.onclick=e=>{const key=e.target.closest('button')?.dataset.key;if(key)show(rows.find(m=>m.key===key))};
    options.onkeydown=e=>{
      if(!['ArrowUp','ArrowDown'].includes(e.key))return;
      const i=rows.findIndex(m=>m.key===e.target.dataset.key);
      if(i<0)return;
      e.preventDefault();
      const step=e.key==='ArrowDown'?1:-1;
      let j=i+step;
      if(j<0||j>=rows.length){
        if(el(step<0?'Prev':'Next').disabled)return;
        pageNo+=step;displayPage();j=step<0?rows.length-1:0;
      }
      show(rows[j]);options.children[j].focus();
    };
    el('Prev').onclick=()=>{pageNo--;displayPage()};
    el('Next').onclick=()=>{pageNo++;displayPage()};
    el('Driven').onchange=e=>{driven=p.mode.driven=e.target.checked;redraw()};
    el('Explore').onclick=()=>{
      if(chosen())return;
      set(valid(last)?last:first('all'));switchView(true);
    };
    el('Response').onclick=()=>{if(chosen()){delete p.mode;switchView(false)}};
    el('OnPlot').onclick=()=>{
      if(!chosen())return;
      const f=Modes11.frequency(p,p.mode);
      delete p.mode;switchView(false,f);
    };
    function paint(ctx,P,iso,active,rotating){
      const a=Modes11.analyze(p,p.mode);
      railDraw(a);
      ModalView11.draw(ctx,P,{state:p,mode:a,iso,z:field.z,driven,excitation:a.fraction,rotating});
      el('ModeHz').textContent=fmt(a.f,2)+' Гц';
      el('ModeID').textContent=names[a.type]+'  ·  '+indices(a);
      el('OnPlot').disabled=a.f<10-1e-8||a.f>300+1e-8;
      el('OnPlot').title=el('OnPlot').disabled?'График начинается с 10 Гц':'Показать суммарную АЧХ вблизи '+fmt(a.f,2)+' Гц';
      const nodes=Object.entries(a.nodes).filter(([,arr])=>arr.length).map(([k,arr])=>k.toUpperCase()+' = '+arr.map(v=>fmt(v,2)).join(' / ')+' м').join('   ·   ');
      el('Nodes').textContent='Узлы   '+nodes;
      el('Nodes').title=nodes;
      meter('Coupling',a.fraction);meter('Place',Math.abs(a.listener));meter('Heard',a.relative);
      el('Factors').innerHTML=a.sources.map((s,i)=>'<span title="Значение формы моды в центре излучателя до учёта полярности и задержки" class="'+(i===active?'current':'')+'">№'+(i+1)+'  '+(s.weight?sign(s.shape,2):'выкл.')+'</span>').join('');
      const hint=!a.active?'Все короба выключены.':a.fraction<.005?
        (a.sources.every(s=>!s.weight||Math.abs(s.shape)<.005)?'Колонки в узлах. Переместите короб или отключите учёт колонок в цвете.':'Колонки гасят друг друга. Для просмотра формы отключите учёт колонок в цвете.'):
        Math.abs(a.listener)<.005?'Слушатель в узле. Переместите его с пунктирной линии.':
        'Тяните за номер, чтобы двигать короб. В 3D тяните за фон для поворота.';
      el('ModalHint').textContent=driven?hint:'Цвет показывает форму моды. Проценты учитывают расстановку.';
      el('RTInfo').textContent='RT60 '+display(result.rt60,2)+' с   ·   Ширина ≈ '+display(result.bandwidth)+' Гц   ·   Шрёдер ≈ '+display(result.schroeder)+' Гц';
      el('Cutoff').textContent=iso?'От 60 % пика':'Срез '+fmt(field.z,2)+' м';
    }
    function probe(x,y){
      const a=Modes11.analyze(p,p.mode);
      const s=Modes11.shape(p,a,{x,y,z:field.z});
      return 'Форма '+sign(s,2)+' · с колонками '+pct(Math.abs(s)*a.fraction);
    }
    return {sync,paint,probe,shortcut:i=>show(shorts[i],true)};
  }
  return {mount,panel,help};
})();

;
/* Two series-connected parallel RL sections for blocked voice-coil impedance.
 * Parameter definitions and circuit topology (REW, "Simplified Model"):
 * https://www.roomeqwizard.com/help/help_en-GB/html/thielesmall.html
 * This is a fit to four landmarks, not a reconstruction of a measured sweep.
 * Branch r is in ohms and l in mH. Frequencies are Hz except at() in rad/s.
 */
