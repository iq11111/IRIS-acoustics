// One local PNG, composed from the actual renderers. No DOM screenshots,
// external images, camera moves, synthesis of missing curves or project edits.
const Photo29=(()=>{
 const T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const num=(v,n=1)=>Number.isFinite(v)?v.toLocaleString(T('ru-RU','en-US'),{maximumFractionDigits:n,useGrouping:false}):'—';
 const unit=(x,s,n)=>Number.isFinite(x)?num(x,n)+' '+s:'—';
 const line=(...s)=>s.filter(Boolean).join('   ·   ');
 function bounds(canvas){
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height,a=g.getImageData(0,0,w,h).data;
  let l=w,t=h,r=-1,b=-1;
  for(let y=0,i=3;y<h;y++)for(let x=0;x<w;x++,i+=4)if(a[i]>28){
   l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y)
  }
  if(r<=l||b<=t)throw Error(T('Не удалось отрисовать модель.','Unable to render the enclosure.'));
  return [l,t,r+1-l,b+1-t]
 }
 function facts(q,r,x){
  const hz=T('Гц','Hz'),mm=T('мм','mm'),L=T('л','L'),square=T('см²','cm²'),ohm=T('Ом','Ω');
  const f=v=>v>0?unit(v,hz):'—',vol=v=>v>0?unit(v,L,2):'—';
  const size=(...s)=>s.map(n=>num(n)).join(' × ')+' '+mm;
  const shape=!x&&q.shape29&&shape29.calc(q),a=q.nosov26;
  const dims=x?[x.w,x.H,x.g]:(shape?.bounds?.span||[q.w,q.h,q.d]);
  const t=x?a.t:q.t;
  const wire=!x&&isPair(q)?(q.isobaric==='series'?T('Последовательно','Series'):T('Параллельно','Parallel')):'';
  const Q=1/(1/q.qes+1/q.qms);
  const driver=[
   ['Fs   /   Qts',f(q.fs)+'   /   '+num(Q,3)],
   ['Qms   /   Qes',num(q.qms,3)+'   /   '+num(q.qes,3)],
   ['Vas   /   Sd',vol(q.vas)+'   /   '+unit(q.sd,square)],
   ['Re   /   Le',unit(q.re,ohm,2)+'   /   '+(q.le>0?unit(q.le,T('мГн','mH'),3):'—')],
   ['Xmax   /   Pe',(q.xmax>0?unit(q.xmax,mm):'—')+'   /   '+(q.pe>0?unit(q.pe,T('Вт','W')):'—')],
   [T('Фланец','Frame'),q.contour29?.frame?FrameEditor29.label(q.contour29.frame)+' '+size(q.contour29.frame.w,q.contour29.frame.h):'Ø '+unit(q.diam,mm)]
  ];
  const shell=[
   [T('Ш × В × Г','W × H × D'),size(...dims)],
   [T('Стенка','Panel'),line(unit(t,mm),T(stockName31(q),window.irisLanguage?.translate(stockName31(q))||stockName31(q)))]
  ];
  if(x){
   shell.push([T('Перегородка','Divider'),line(unit(a.c,mm),num(a.angle)+'°')],[T('Проход','Opening'),unit(x.area/100,square)],[T('Предел модели','Model limit'),f(oDesk27.curve?.limit)])
  }else if(q.bp22){
   for(const [k,title] of [['rear',T('Задняя','Rear')],['front',T('Передняя','Front')]]){
    const c=r?.bp22?.[k];shell.push([title,line(vol(c?.V),c?.fb>0?'Fb '+f(c.fb):c?T('Закрыта','Sealed'):'')])
   }
   shell.push([T('Полоса −3 дБ','−3 dB band'),r?.bp22&&!r.bp22.openPeak?f(r.f3)+' – '+f(r.bp22.fHi):'—'])
  }else if(q.fold){
   shell.push([T('Путь','Path'),unit(r?.lengthMm,mm)],[T('¼ волны','¼ wave'),f(r?.quarter)],[T('Первый пик Z','First Z peak'),f(r?.lineHz)])
  }else if(q.horn){
   shell.push([T('Длина','Length'),unit(q.len,T('см','cm'))],[T('Горло   /   устье','Throat   /   mouth'),unit(q.s1,square)+'   /   '+unit(q.s2,square)],[T('Срез рупора','Horn cutoff'),f(r?.hornCutoff)])
  }else{
   const vent=(q.vent||q.activePR25)&&!r?.gap13?.blocked;
   shell.push([T('Нетто Vb','Net Vb'),vol(r?.net)],[vent?'Fb':r?.gap13?.blocked?T('Fc · порт закрыт','Fc · blocked'):'Fc',f(vent?r?.fb:r?.fc)],['F3',f(r?.f3)])
  }
  if(wire)shell.push([wire,line('Vas '+vol(q.vas/2),'Re '+unit(acousticPair(q).re,ohm,2))]);
  shell.push([T('Сигнал','Drive'),line(unit(q.volts,T('В RMS','V RMS'),2),unit(x?1:q.dist,T('м','m'),2))]);
  let side=wire&&line(T(isoLayoutName22(q),({face:'Cone to cone',back:'Magnet to magnet',tandem:'Tandem'}[q.isoLayout22]||'Cone to cone')),T('Зазор ','Gap ')+unit(q.isoGap,mm));
  if(!x&&!side&&q.activePR25)side=line(T('ПИ','PR')+' × '+q.pr25.n,'+'+unit(q.pr25.add,T('г','g')));
  if(!side&&q.vent&&!x&&!q.bp22&&!q.fold&&!q.horn){
   side=q.slot?line(T('Щелевой порт','Slot'),size(q.sw,q.sh)):q.ports20?.length?T('Число труб','Port count')+' '+(q.ports20.length+1):line(q.ph29?size(q.pd,q.ph29):'Ø '+unit(q.pd,mm),'L '+unit(q.pl,mm))
  }
  return {driver,shell,side}
 }
 function draw(output){
  const q=JSON.parse(JSON.stringify(p)),x=q.ortho27?oDesk27?.x:null;
  if(q.ortho27&&(!x||oDesk27?.bad))throw Error(T('Проверьте размеры АС Носова.','Check the ORTHO dimensions.'));
  if(pendingSignal21())throw Error(T('Уточните сигнал или отмените ввод.','Complete or cancel the signal input.'));
  const r=x?null:result;
  const measured=x?oDesk27.rows?.map(z=>[z.f,z.db]):r?.rows?.map(z=>[z.f,z.spl]);
  const valid=(measured||[]).filter(([f,v])=>f>0&&Number.isFinite(f)&&Number.isFinite(v));
  const rows=valid.filter(([f])=>f<=500);
  // Clip the line drawn on a logarithmic axis at the requested 500 Hz
  // boundary. Do not extrapolate an ORTHO curve beyond its model limit.
  const stop=rows.at(-1),after=valid.find(([f])=>f>500);
  if(stop&&after&&stop[0]<500){
   const k=Math.log(500/stop[0])/Math.log(after[0]/stop[0]);
   rows.push([500,stop[1]+k*(after[1]-stop[1])])
  }
  const type=$('projectType20').textContent,brand=$('wavecraft').dataset;
  const still={size:1080,project:q,geometry,x,options:{bg:view.bg,material:view.material,dims:false,
    bp29:q.bp22?{g:bp22Layout(q),names:bp29Names}:null}};
  const off=document.createElement('canvas');
  off.getContext('2d',{willReadFrequently:true});
  const shoot=x?mountScene27(off,null,still):q.fold?makeFoldScene(off,null,null,null,null,still):makeScene(off,null,null,null,null,null,still);
  const g=output.getContext('2d');
  output.width=1680;output.height=2160;
  const paper='#f1f5f6',ink='#102837',mute='#445e70',hair='#cedde2',teal='#076e70',white='#ffffff',copper='#edac67';
  const bg=view.bg||'#a5bd9f',dark=irisStageDark29(bg);
  const fill=(x,y,w,h,c,r=0)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
  function text(v,x,y,sz,color=ink,weight=550,max=1500,align='left'){
   g.font=weight+' '+sz+'px system-ui, sans-serif';g.fillStyle=color;g.textAlign=align;
   let s=String(v??'').replace(/\s+/g,' ').trim(),short=s;
   while(g.measureText(short).width>max&&short.length>2)short=short.slice(0,-2)+'…';
   g.fillText(short,x,y,max)
  }
  const rev=brand.version+' Preview №'+brand.build;
  fill(0,0,1680,2160,paper);
  fill(0,0,1680,242,ink);
  const logo=$('wavecraft').querySelector('img');
  if(logo?.naturalWidth)g.drawImage(logo,55,32,55,55);
  text('IRIS  Wavecraft',120,70,34,white,700);
  text('By МИХАЛЫЧ',408,70,24,copper,600);
  text(rev,1620,70,26,'#b8d5df',550,550,'right');
  text(q.project||q.name,56,150,60,white,720,1550);
  text(type,60,207,33,'#8cddd8',560,1560);
  function viewAt(title,a,b,open,x,y,w,h){
   shoot(a,b,open);
   const [sx,sy,sw,sh]=bounds(off),k=Math.min((w-50)/sw,(h-96)/sh);
   fill(x,y,w,h,bg,22);
   const W=k*sw,H=k*sh,dx=x+(w-W)/2,dy=y+56+(h-67-H)/2;
   g.save();g.shadowColor='#0b223d37';g.shadowBlur=15;g.shadowOffsetY=7;
   g.drawImage(off,sx,sy,sw,sh,dx,dy,W,H);g.restore();
   text(title,x+24,y+42,25,dark?'#f7fafc':'#102431',650,w-40)
  }
  // ORTHO keeps the underlying enclosure for the return command. Its
  // dormant PR, duct and top-face flags must not leak onto this sheet.
  const topFaces=[q.driverWall29,q.shape29?.headFacet];
  if(q.vent)topFaces.push(q.portWall26,q.shape29?.portFacet,...(q.ports20||[]).map(t=>t.portWall26));
  if(q.activePR25)topFaces.push(...(q.pr25?.spots||[]).map(t=>t.face));
  const extra=!x&&!q.bp22&&!q.fold&&!q.horn&&topFaces.some(v=>['top','bottom'].includes(v));
  const half=Math.PI/2;
  viewAt(q.fold?T('Без крышки','Lid removed'):T('Разрез','Cutaway'),x?1.05:q.bp22?-.38:q.fold?.36:.68,q.fold?1.1:q.bp22?.57:.34,true,56,270,800,extra?554:824);
  if(extra){
   viewAt(T('Сверху','Top'),0,half-.0001,false,56,840,392,254);
   viewAt(T('Снизу','Bottom'),0,-half+.0001,false,464,840,392,254)
  }
  for(const [i,[label,a]] of [[T('Фасад','Front'),0],[T('Сзади','Rear'),Math.PI],[T('Слева','Left'),-half],[T('Справа','Right'),half]].entries()){
   viewAt(label,a,0,false,872+(i%2)*384,270+Math.floor(i/2)*420,368,404)
  }
  off.width=off.height=0;
  const {driver,shell,side}=facts(q,r,x);
  function block(l,heading,name,items){
   fill(l,1120,776,522,white,22);
   text(heading,l+30,1168,26,teal,700,720);
   text(name,l+30,1223,name.length>32?28:name.length>26?31:34,ink,700,720);
   for(const [i,[label,val]] of items.entries()){
    const y=1268+i*Math.min(61,Math.floor(322/Math.max(1,items.length-1)));
    fill(l+30,y-24,716,2,hair);
    text(label,l+30,y+16,25,mute,500,256);
    text(val,l+746,y+16,26,ink,620,454,'right')
   }
  }
  const pair=!x&&(isPair(q)||hasTwin21(q));
  block(56,pair?T('ДИНАМИК  /  ДАННЫЕ ОДНОЙ ГОЛОВКИ','DRIVER  /  PER UNIT'):T('ДИНАМИК','DRIVER'),(pair?(isPair(q)?2:Drivers29.count(q))+' × ':'')+q.name,driver);
  block(848,T('ОФОРМЛЕНИЕ','ENCLOSURE'),side||type,shell);
  fill(56,1668,1568,382,white,22);
  text(T('РАСЧЁТНЫЙ SPL','CALCULATED SPL'),86,1719,26,teal,700);
  text(T('дБ SPL   /   Гц','dB SPL   /   Hz'),1590,1719,24,mute,550,550,'right');
  if(rows.length>=2&&rows.at(-1)[0]>rows[0][0]){
   const min=rows[0][0],max=rows.at(-1)[0],db=rows.map(v=>v[1]),hi=5*Math.ceil(Math.max(...db)/5)+5;
   const gap=Math.max(5,Math.ceil((hi-Math.min(...db))/20)*5);
   const X=f=>166+1398*Math.log(f/min)/Math.log(max/min),Y=v=>1763+(hi-v)/gap*52;
   for(let i=0;i<=4;i++){
    fill(166,1763+i*52,1398,1.8,hair);text(num(hi-gap*i,0),146,1771+i*52,22,mute,500,80,'right')
   }
   let last=-1000;
   for(const f of [min,15,20,30,40,60,80,100,150,200,300,400,max]){
    if(f<min||f>max||X(f)-last<95||f!==max&&X(max)-X(f)<96)continue;
    last=X(f);fill(last,1763,1.5,208,hair);text(num(f,1),last,2010,22,mute,500,105,'center')
   }
   g.beginPath();g.lineWidth=5;g.strokeStyle=teal;g.lineJoin='round';
   for(const [i,[f,v]] of rows.entries())g[i?'lineTo':'moveTo'](X(f),Y(v));
   g.stroke()
  }else text(T('Нет расчёта для этой конфигурации','No result for this configuration'),94,1900,30,mute);
  text(T('Базовая модель НЧ. Иллюстрация без масштаба. Перед изготовлением сверьте размеры и допуски.','Low-frequency model. Views are not to scale. Check dimensions and tolerances before cutting.'),56,2115,24,mute,500,1560);
  output.setAttribute('aria-label',line(type,q.name,side,...shell.map(a=>a.join(' '))));
  return q.project||q.name||'IRIS'
 }
 function open(){
  if(document.getElementById('snapshot29'))return;
  const box=document.createElement('dialog');
  box.id='snapshot29';box.setAttribute('aria-labelledby','snapTitle29');
  box.innerHTML='<div class="snapBar29"><b id="snapTitle29">'+T('Снимок корпуса','Enclosure photo')+'</b><button id="snapSave29" class="primary" type="button" disabled>'+T('Скачать PNG','Save PNG')+'</button><button type="button" id="snapClose29" aria-label="'+T('Закрыть','Close')+'">×</button></div><div class="snapPaper29"><p role="status">'+T('Готовлю снимок…','Rendering…')+'</p><canvas hidden role="img"></canvas></div>';
  document.body.appendChild(box);
  const canvas=box.querySelector('canvas'),note=box.querySelector('p'),save=$('snapSave29');
  $('snapClose29').onclick=()=>box.close();
  box.onclose=()=>{box.remove();canvas.width=canvas.height=0;$('photo29').focus({preventScroll:true})};
  box.showModal();
  requestAnimationFrame(()=>{
   if(!box.open)return;
   try{
    const name=draw(canvas);
    note.hidden=true;canvas.hidden=false;save.disabled=false;
    save.onclick=()=>{
     save.disabled=true;
     canvas.toBlob(blob=>{
      save.disabled=false;
      if(blob)download('IRIS - '+name+'.png',blob,'image/png');
      else{note.textContent=T('Браузер не создал PNG.','PNG creation failed.');note.hidden=false}
     },'image/png')
    }
   }catch(e){
    note.textContent=e.message||T('Снимок недоступен.','Enclosure photo unavailable.')
   }
  })
 }
 return {open}
})();
$('photo29').onclick=Photo29.open;
