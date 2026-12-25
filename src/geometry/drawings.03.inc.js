 })
}
function d21Prepare(){
 if(sheet!=='drawing')return;
 if(!d21Check())throw Error('Проверьте параметры раскладки.');
 let root=$('d21printable');if(!root){root=document.createElement('section');root.id='d21printable';document.body.append(root)}
 root.innerHTML=d21Pages().join('');
 document.body.classList.add('d21printing')
}
window.addEventListener('beforeprint',()=>{if(sheet==='drawing')try{d21Prepare()}catch(err){notify(err.message)}});
window.addEventListener('afterprint',()=>{document.body.classList.remove('d21printing');$('d21printable')?.remove()});
async function d21Bitmap(svg,canvas,dx,dy,w,h){
 const image=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
 try{
  await new Promise((ok,fail)=>{image.onload=ok;image.onerror=()=>fail(Error('Не удалось отрисовать страницу. Попробуйте SVG.'));image.src=url});
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Недостаточно памяти. Выберите SVG.');
  ctx.drawImage(image,dx,dy,w,h)
 }finally{URL.revokeObjectURL(url)}
}
const d21Blob=(c,m)=>new Promise((ok,fail)=>c.toBlob(blob=>blob?ok(blob):fail(Error('Не удалось создать файл. Попробуйте SVG.')),m,.959));
async function d21Pdf(pages,status){
 // Each A4 page has one opaque RGB JPEG. This keeps local font rendering
 // intact and bounds canvas use to just one page at a time.
 const enc=new TextEncoder(),items=[],off=[0],kids=[];
 let size=0;
 function put(content){const a=typeof content==='string'?enc.encode(content):content;size+=a.byteLength;items.push(a)}
 function begin(i){off[i]=size;put(i+' 0 obj\n')}
 function object(i,content){begin(i);put(content+'\nendobj\n')}
 put('%PDF-1.4\n%');put(new Uint8Array([0xe2,0xe3,0xcf,0xd3,10]));
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 for(let i=0;i<pages.length;i++)kids.push((3+i*3)+' 0 R');
 object(2,'<< /Type /Pages /Kids [ '+kids.join(' ')+' ] /Count '+pages.length+' >>');
 const canvas=document.createElement('canvas'),w=2080,h=2940;canvas.width=w;canvas.height=h;
 try{
  for(const [i,svg] of pages.entries()){
   status(i);
   await d21Bitmap(svg,canvas,0,0,w,h);
   const data=new Uint8Array(await(await d21Blob(canvas,'image/jpeg')).arrayBuffer());
   const ix=3+i*3,cmd='q\n595.276 0 0 841.890 0 0 cm\n/Im Do\nQ\n';
   object(ix,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.276 841.89] /Resources << /XObject << /Im '+(ix+2)+' 0 R >> >> /Contents '+(ix+1)+' 0 R >>');
   object(ix+1,'<< /Length '+cmd.length+' >>\nstream\n'+cmd+'endstream');
   begin(ix+2);put('<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+data.length+' >>\nstream\n');
   put(data);put('\nendstream\nendobj\n')
  }
 }finally{canvas.width=canvas.height=1}
 const xref=size;
 put('xref\n0 '+off.length+'\n0000000000 65535 f \n');
 for(let i=1;i<off.length;i++)put(String(off[i]).padStart(10,'0')+' 00000 n \n');
 put('trailer\n<< /Size '+off.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(items,{type:'application/pdf'})
}
async function d21File(kind,pages,status){
 if(kind==='pdf')return d21Pdf(pages,status);
 if(kind==='svg'){
  const h=1040*297/210*pages.length,out='<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="'+(297*pages.length)+'mm" viewBox="0 0 1040 '+h+'">'+pages.map((s,i)=>s.replace('<svg ','<svg y="'+i*(1040*297/210)+'" ')).join('')+'</svg>';
  return new Blob([out],{type:'image/svg+xml;charset=utf-8'})
 }
 const ratio=Math.min(2,30900/(1470*pages.length),Math.sqrt(32768000/(1040*1470*pages.length)));
 if(ratio<.75)throw Error('Слишком много листов для одного изображения. Выберите PDF или SVG.');
 const canvas=document.createElement('canvas'),w=Math.floor(1040*ratio),h=Math.round(w*297/210);
 canvas.width=w;canvas.height=h*pages.length;
 try{
  for(let i=0;i<pages.length;i++){status(i);await d21Bitmap(pages[i],canvas,0,h*i,w,h)}
  return await d21Blob(canvas,'image/'+kind)
 }finally{canvas.width=canvas.height=1}
}
function d21Save(){
 if($('d21choices')?.open)return;
 if(sheet!=='drawing')$('drawingTab').click();
 d21Render();if(!d21Check())return;
 const dialog=document.createElement('dialog');dialog.id='d21choices';dialog.setAttribute('aria-label','Скачать чертёж');
 const list=[['pdf','Листы A4 для печати · растровые'],['svg','Векторный чертёж · все листы'],['png','Одно изображение без потерь'],['jpeg','Одно изображение сжатого размера']];
 dialog.innerHTML='<div><h2>Скачать чертёж<button aria-label="Закрыть">×</button></h2><p>Проекции, аксонометрия, монтаж, детали и карта распила. Сверьте размеры перед работой.</p>'+
 list.map(([k,a])=>'<button data-kind="'+k+'"><b>'+k.toUpperCase()+'</b><span>'+a+'</span></button>').join('')+'<p role="status"></p></div>';
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 dialog.onclick=async event=>{
  const b=event.target.closest('button');if(!b)return;
  const kind=b.dataset.kind;if(!kind){dialog.close();return}
  const out=dialog.querySelector('[role=status]'),buttons=dialog.querySelectorAll('button[data-kind]');
  for(const a of buttons)a.disabled=true;
  try{
   const pages=d21Pages(),filename=p.project+' — чертёж.'+kind;
   const blob=await d21File(kind,pages,i=>out.textContent='Подготовка листа '+(i+1)+' из '+pages.length+'…');
   if(!dialog.open)return;
   download(filename,blob,blob.type);dialog.close()
  }catch(err){
   out.textContent=err.message;
   for(const a of buttons)a.disabled=false
  }
 };
 document.body.append(dialog);dialog.showModal()
}

function displayCuts20(){stock20=p.stock22||{w:2440,h:1220,kerf:3,rotate:true};
 const bp=$('blueprint');
 const rows=basicParts(true).map(([k,n,x,y])=>[k,n,x,y,
   k.startsWith('Ребро ')?p.ribT:k.startsWith('Пластина ')?p.fins18?.[Number(k.match(/\d+/)?.[0])-1]?.t:p.t]);
 if(!p.fold&&!shape29.active(p))for(const [i,r] of p.stiffeners.entries())rows.push(['Ребро стенки '+(i+1),1,ribSize(r),r.h,r.b]);
 const label=(title,k,a,b)=>'<label>'+title+'<input id="sheet20_'+k+'" type="number" step="any" min="'+a+'" max="'+b+'" value="'+stock20[k]+'" required></label>';
 bp.innerHTML='<form id="stock20">'+label('Длина, мм','w',100,12500)+label('Ширина, мм','h',100,12500)+label('Пропил, мм','kerf',0,30)+'<label><span><input id="rot20" type="checkbox" '+(stock20.rotate?'checked':'')+'> Поворот 90°</span></label><button class="outline" type="submit">Разложить</button></form><section id="map20"></section>';
 function refresh(){
  if(shape29.active(p)&&shape29.cuttingError(p)){$('map20').innerHTML='<p class="cuts20warn">'+esc(shape29.cuttingError(p))+'</p>';return}
  const {w,h,kerf}=stock20,{sheets,pieces,excluded}=layoutSheets20(rows,stock20);
  let html='<p><b>Эскиз · листов '+sheets.length+'</b> · '+n18(w,1)+' × '+n18(h,1)+' мм. Пропил '+n18(kerf,2)+' мм. Поля листа и скосы не заложены. Проверьте угол стыков и припуски. Раскладка может быть компактнее.</p>';
  if(shape29.active(p))html='<p>Серым отмечен припуск под профиль. Контур боковин и торцевые скосы размечайте по листу деталей. Размеры полос по наружной стороне.</p>'+html.replace('Поля листа и скосы не заложены.', 'Поля листа не заложены.');
  if(excluded.length)html+='<p class="cuts20warn">Не размещены · '+esc(excluded.join(', '))+'. Проверьте размеры заготовок, листа и разрешение поворота.</p>';
  if(p.horn||p.solid18||p.brace>0||isPair(p)||p.fins18?.length)html+='<p>Только прямоугольные заготовки по ведомости. Наружный рупор, отдельная проставка, произвольная геометрия STL и ручной вычет объёма без размеров в раскладку не входят. Для пластин на повороте проверьте стык.</p>';
  const colors=['#247780','#365977','#875028','#3a7260','#544c76'];
  for(const [i,s] of sheets.entries()){
   const fill=s.used.reduce((n,a)=>n+a.w*a.h,0)/(w*h);
   html+='<div class="page20"><h3>Лист '+(i+1)+' · '+n18(s.t,2)+' мм · занято '+n18(fill*100,1)+' %</h3><svg role="img" aria-label="Расположение деталей на листе '+(i+1)+'" viewBox="0 0 '+w+' '+h+'"><rect width="'+w+'" height="'+h+'" fill="#e1e9ed"/>';
   for(const a of s.used){
    if(shape29.active(p)){
      const mark29=shape29.cutMark(p,a,w,colors[(a.idx-1)%5]);
      if(mark29){html+=mark29;continue}
    }
    const size=Math.min(w/31,Math.min(a.w,a.h)*.54);
    html+='<g><title>№ '+a.idx+' · '+esc(a.name)+' · '+n18(a.w,2)+' × '+n18(a.h,2)+' мм</title><rect x="'+a.left+'" y="'+a.top+'" width="'+a.w+'" height="'+a.h+'" stroke="#eef8fa" stroke-width="'+(w/1000)+'" fill="'+colors[(a.idx-1)%5]+'"/><text fill="white" text-anchor="middle" dominant-baseline="middle" x="'+(a.left+a.w/2)+'" y="'+(a.top+a.h/2)+'" font-size="'+size+'">'+a.idx+'</text></g>'
   }
   html+='</svg></div>'
  }
  html+=table(['№','Деталь','На листе, мм','Лист'],pieces.map(a=>[a.idx,esc(a.name),a.sheet?n18(a.w,2)+' × '+n18(a.h,2):'—',a.sheet||'—']));
  $('map20').innerHTML=html
 }
 $('stock20').onsubmit=e=>{e.preventDefault();stock20={w:$('sheet20_w').valueAsNumber,h:$('sheet20_h').valueAsNumber,kerf:$('sheet20_kerf').valueAsNumber,rotate:$('rot20').checked};refresh();if(JSON.stringify(p.stock22)!==JSON.stringify(stock20)){remember();p={...p,stock22:{...stock20}};d21LastKey=JSON.stringify([p,issues?.length]);render()}};
 $('stock20').oninput=()=>{$('map20').innerHTML='<p>Размеры изменены. Нажмите «Разложить», чтобы обновить карту.</p>'};refresh()
}

const hasTwin21=q=>!!(q.twin21&&!q.fold&&!q.horn&&q.isobaric==='single');
const driverLitres21=q=>isPair(q)&&q.isoLayout22==='back'?-Math.PI*q.cut*q.cut*q.t/4e6:q.disp*(hasTwin21(q)?2:1);
function cleanTwin21(a){
 if(a==null)return null;
 if(!['series','parallel'].includes(a.wire)||![a.x,a.y].every(v=>Number.isFinite(v)&&v>=0&&v<=3000))throw Error('Проверьте положение и включение второй головки.');
 return {x:a.x,y:a.y,wire:a.wire}
}
function twinProblem21(q){
 if(!hasTwin21(q))return '';
 const {x,y,w,h,t,diam,cut}=q,{x:u,y:v}=q.twin21;
 const r=diam/2,R=Math.max(r,(cut||0)/2+t);
 if(Math.min(u,v,w-u,h-v,x,y,w-x,h-y)<R-.001)return 'Для двух головок недостаточно места у края фасада. Увеличьте панель или сдвиньте центры.';
 if(Math.hypot(u-x,v-y)<diam-.001)return 'Фланцы пересекаются. Раздвиньте центры минимум на '+n18(diam,1)+' мм.';
 if(q.vent)for(const d of [q,{...q,x:u,y:v}]){
  if(clearance(d)<-.001)return 'Головка пересекает порт. Сместите центр или перенесите порт.';
 }
 if(q.depth>=q.d-q.t)return 'Увеличьте глубину короба для двух магнитов.';
 return ''
}
function isoLayoutName22(q){
 return {back:'Магнит к магниту',tandem:'Тандем',face:'Диффузор к диффузору'}[q.isoLayout22]||'Диффузор к диффузору'
}
function isoShell22(q){
 return q.isoGap+q.driverDepth*(q.isoLayout22==='back'?2:q.isoLayout22==='tandem'?1:0)
}
function isoAdvice22(q){
 const b=q.isoLayout22==='back',t=q.isoLayout22==='tandem';
 return isoLayoutName22(q)+'. '+(t?'Одинаковая полярность.':'Инвертируйте полярность одной головки.')+
 (b?' Оба мотора снаружи. Внутренний вычет учитывает только отверстие фасада. Рельеф диффузора не учтён.':t?' Внешний мотор в герметичной проставке.':' Проверьте зазор между подвесами на полном ходу.')+
 ' Низкочастотная оценка для одинаковых головок при жёсткой связи через воздух. Податливость соединительной камеры, утечки и дополнительные резонансы не учтены.'
}
function isoSketch22(q){
 const back=q.isoLayout22==='back',t=q.isoLayout22==='tandem';
 const centre=184,x1=centre+(back?87:12),x2=centre-87;
 const head=(x,dir,color)=>'<g transform="translate('+x+' 0) scale('+dir+' 1)" stroke-width="2" stroke-linejoin="round"><path fill="#426077" stroke="#698396" d="M37 53h29v42H37z"/><path fill="#5b7d8f" fill-opacity=".26" stroke="#95b1bd" d="M0 19L37 53v42L0 129z"/><path fill="none" stroke="'+color+'" stroke-width="4" d="M0 13v13l22 41q-8 8 0 16l-22 41v13"/><path stroke="#b3c9d5" stroke-width="5" d="M4 13v19m0 85v20"/></g>';
 const baffle=back?x1:x1+5,L=t||back?x2:centre-12;
 return '<svg viewBox="0 0 350 174" role="img" aria-label="'+isoLayoutName22(q)+'"><rect width="350" height="174" rx="10" fill="#152635"/><path fill="#203e4a" d="M'+baffle+' 0H350V150H'+baffle+'Z"/><rect x="'+L+'" y="12" width="'+(x1-L)+'" height="126" fill="#49d6bd" fill-opacity=".08" stroke="#549a92" stroke-dasharray="4 3"/><path stroke-width="9" stroke="#b58a57" d="M'+baffle+' 0v30m0 90v30"/><path stroke-width="6" stroke="#d8ae75" d="M'+L+' 15H'+x1+'M'+L+' 135H'+x1+'"/>'+head(x1,back?-1:1,'#58dbc7')+head(L,t||back?1:-1,'#f8a755')+'<g font-family="Arial" font-size="12" fill="#dbeaf2"><text x="12" y="165">Снаружи</text><text x="175" y="165" text-anchor="middle">Схема пары</text><text x="336" y="165" text-anchor="end">Короб</text></g></svg>'
}
function openTwin21(){
 if(DW29.on(p))return notify('Сначала верните динамик на фасад.');
 if(p.bp22)return bp22Blocked();
 const paired=isPair(p),orig=hasTwin21(p),enabled=!p.horn&&!p.fold;
 const d=lab18('Добавить динамик','Одна или две одинаковые головки',
 '<div class="ti21grid"><div><label>Расположение<select id="tMode21"><option value="one">Один динамик</option><option value="two" '+(!enabled?'disabled':'')+'>Два на фасаде</option><option value="iso" '+(p.horn?'disabled':'')+'>Изобарическая пара</option></select></label><p></p><label id="tConn21">Подключение<select id="tWire21"><option value="parallel">Параллельное</option><option value="series">Последовательное</option></select></label><p></p><div id="tPos21"><div class="ti21pos">'+[['x','Первый X'],['y','Первый Y'],['u','Второй X'],['v','Второй Y']].map(([key,title])=>'<label>'+title+', мм<input id="tp21'+key+'" step="any" type="number" min="0" max="3000"></label>').join('')+'</div><button id="tFit21" class="outline full">Расставить симметрично</button><button id="tGrow21" class="outline full">Увеличить фасад и расставить</button></div><div id="tGap21"><label>Ориентация<select id="tLayout22"><option value="face">Диффузор к диффузору</option><option value="back">Магнит к магниту</option><option value="tandem">Тандем</option></select></label><p></p><label><span id="isoGapTitle22">Зазор, мм</span><input id="tSpacer21" step="any" type="number" min="1" value="'+p.isoGap+'"></label></div></div><div><div id="tSketch21"></div><p id="tData21"></p></div></div><p id="tHint21"></p><p id="tErr21" class="danger21" role="status"></p><div class="ti21bar"><button id="tOne21">Оставить один</button><button id="tBack21" class="outline">Отмена</button><button class="i18primary" id="tOK21">Применить</button></div>');
 d.id='twin21';
 let w=p.w,h=p.h,last=null;
 const mode=$('tMode21'),wire=$('tWire21'),layout=$('tLayout22');layout.value=p.isoLayout22||'face';layout.onchange=preview;
