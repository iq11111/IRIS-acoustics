}
$('help').onclick=help;

// Sketch only, using the exact same unrounded rows as the existing parts list.
let stock20={w:2440,h:1220,kerf:3,rotate:true};
function layoutSheets20(rows,stock){
 const {w,h,kerf,rotate}=stock,pieces=[],sheets=[],excluded=[];
 for(const [name,n,x,y,t] of rows){
  if(![x,y,n,t].every(a=>a>0&&Number.isFinite(a))||!Number.isInteger(n)||n>100){excluded.push(name);continue}
  for(let i=0;i<n;i++)pieces.push({name,x,y,t,idx:pieces.length+1})
 }
 const seq=[...pieces].sort((a,b)=>Math.max(b.x,b.y)-Math.max(a.x,a.y)||b.x*b.y-a.x*a.y);
 for(const raw of seq){
  const variants=[[raw.x,raw.y],...(rotate?[[raw.y,raw.x]]:[])];
  if(!variants.some(([a,b])=>a<=w&&b<=h)){excluded.push('№ '+raw.idx+' '+raw.name);continue}
  let choice=null;
  for(let i=0;i<=sheets.length;i++){
   if(i===sheets.length&&choice)break;
   const page=sheets[i]||{free:[{a:0,b:0,w,h}],used:[],t:raw.t};
   if(page.t!==raw.t)continue;
   for(const [a,b] of variants)for(const r of page.free){
    if(a>r.w+1e-8||b>r.h+1e-8)continue;
    const score=r.w*r.h-a*b+Math.min(r.w-a,r.h-b)*.00001;
    if(!choice||score<choice.score)choice={a,b,r,page,score};
   }
  }
  const {a,b,r,page}=choice;
  if(!sheets.includes(page))sheets.push(page);
  raw.w=a;raw.h=b;raw.left=r.a;raw.top=r.b;raw.sheet=sheets.indexOf(page)+1;
  page.used.push(raw);page.free.splice(page.free.indexOf(r),1);
  // A through cut, then across the remainder. No assumed kerf on the edge.
  const vertical=r.w-a>r.h-b;
  const right={a:r.a+a+kerf,b:r.b,w:r.w-a-kerf,h:vertical?r.h:b};
  const below={a:r.a,b:r.b+b+kerf,w:vertical?a:r.w,h:r.h-b-kerf};
  for(const s of [right,below])if(s.w>0&&s.h>0)page.free.push(s)
 }
 return {sheets,pieces,excluded}
}
// IRIS 29.1 · the project drawing is a local snapshot. Canvas is used only
// to rasterise the vector pages for PDF, PNG and JPEG.
function d21Twin(q){return q.twin21&&!q.horn&&!q.fold&&q.isobaric==='single'?q.twin21:null}
function d21Text(x,y,value,size=16,ink='#233948',weight=400,anchor='start'){
 return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+ink+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+esc(String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,''))+'</text>'
}

function sheetPR25(p){
 const a=p.pr25,ids=[...new Set(a.spots.map(s=>s.face))];
 return ids.map(face=>{
  const [u,v]=PR25.dims(p,face),axis=PR25.axis(face);
  const x=axis===0?p.t:0,y=axis!==2?p.t:0;
  return {face,w:u-2*x,h:v-2*y,origin:axis===0?'U от переднего торца, V от верхнего':axis===1?'U от левого края, V от переднего торца':'U от левого края со стороны фасада, V от верха',holes:a.spots.flatMap((s,i)=>s.face!==face?[]:[{u:s.u-x,v:s.v-y,n:i+1}])}
 })
}

function dw29Panel(q){
 const face=DW29.key(q),n=PR25.dirs[face],[w,h]=DW29.dim(q),t=q.t;
 const dx=n[0]?t:0,dy=n[2]?0:t;
 return {face,w:w-2*dx,h:h-2*dy,x:q.x-dx,y:q.y-dy,dx,dy,
   note:n[2]?'Вид изнутри. X от левой стенки при взгляде с фасада, Y сверху.':n[0]?'X от переднего торца детали без фасада, Y от верхней кромки детали.':'Вид сверху. X от левой кромки, Y от переднего торца детали без фасада.'}
}
function dw29Sheet(q){
 const a=dw29Panel(q),s=Math.min(840/a.w,455/a.h),left=(960-a.w*s)/2,top=112;
 const label=(y,text,size=18)=>d21Text(38,y,text,size,'#19384b',600);
 const px=left+a.x*s,py=top+a.y*s;
 const circle=(x,y,r,dashed=false)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="'+(dashed?'#819aa5':'#10635f')+'" stroke-width="1.7" '+(dashed?'stroke-dasharray="6 4"':'')+'/>';
 const collision=DW29.problem(q);
 let out='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 740" data-head29="'+a.face+'">'+label(30,'Динамик · '+PR25.names[a.face]+' · '+fmt(a.w,1)+' × '+fmt(a.h,1)+' мм',24)+label(60,a.note,16);
 out+=label(88,'Корпус · '+[q.w,q.h,q.d].map(v=>fmt(v,1)).join(' × ')+' мм · толщина '+fmt(q.t,1)+' мм');
 out+='<rect x="'+left+'" y="'+top+'" width="'+a.w*s+'" height="'+a.h*s+'" fill="#f3f8fa" stroke="#1b4359" stroke-width="1.7"/>';
 out+=circle(px,py,q.diam*s/2,true)+circle(px,py,q.cut*s/2);
 out+='<path d="M'+left+' '+py+'H'+px+'V'+top+'" stroke="#45677a" fill="none" stroke-dasharray="5 3"/>';
 if(q.vent)for(const v of cutTubes28(q))if(v.face===a.face)out+=circle(left+v.U*s,top+v.V*s,(v.pd+6)*s/2);
 out+=label(607,'Центр на детали     X '+fmt(a.x,2)+' мм     Y '+fmt(a.y,2)+' мм     Вырез Ø '+fmt(q.cut,1)+' мм');
 out+=label(640,'Фланец Ø '+fmt(q.diam,1)+' мм · '+offsetLabel(q.mount)+' · Глубина от внешней плоскости '+fmt(q.depth,1)+' мм',17);
 out+=label(681,collision||'Пунктиром показан фланец. Перед пилением проверьте шаблон и посадку по фактической головке.',16);
 return out+'</svg>'
}
function d21Axon(q){
 if(q.bp22)return bp22Svg(q,.58,.44,false,true);
 // True orthogonal projection with a 33° yaw and 21° elevation.
 const {w,h,d,t}=q,s=Math.sin(33*Math.PI/180),c=Math.cos(33*Math.PI/180),e=Math.sin(21*Math.PI/180),v=Math.cos(21*Math.PI/180);
 const k=Math.min(488/(c*w+s*d),304/(e*(s*w+c*d)+v*h));
 const x0=288-k*(w*c+d*s)/2,y0=206-k*(e*(s*w+c*d)+v*h)/2+k*d*c*e;
 const project=(x,y,z)=>[x0+(x*c+z*s)*k,y0+(x*s*e+y*v-z*c*e)*k];
 const paths=[],push=a=>paths.push(a),ink='#234358',blue='#087170',wood='#f1d8b7',panel='#c59963',graphite='#263f51',ex='#ebf4f4';
 const polygon=(points,fill,stroke=ink,weight=1.35)=>push('<polygon points="'+points.map(a=>project(...a).map(n=>n.toFixed(2)).join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+weight+'"/>');
 const matrix=(x,y,z,a,b,g,l)=>'<g transform="matrix('+[a*k,b*k,g*k,l*k,...project(x,y,z)].join(' ')+')">';
 const rect=(x,y,w,h,fill,stroke=ink,b=1)=>'<rect x="'+x+'" y="'+y+'" width="'+Math.max(0,w)+'" height="'+Math.max(0,h)+'" stroke="'+stroke+'" stroke-width="'+b+'" fill="'+fill+'"/>';
 const circle=(x,y,r,fill,stroke=ink,b=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+Math.max(0,r)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+b+'"/>';
 const left=q.fold&&(q.free?q.exitSide==='left':q.walls.length%2===1);
 const mouth=q.fold&&!left?(q.free?[q.exitZ-q.exitW/2,q.exitW]:[q.walls.at(-1)?.z+t/2||d-t,d-t-(q.walls.at(-1)?.z+t/2||d-t)]):null;
 polygon([[0,0,0],[w,0,0],[w,0,d],[0,0,d]],'#fff0d9');
 polygon([[w,0,0],[w,0,d],[w,h,d],[w,h,0]],panel);
 polygon([[0,0,0],[w,0,0],[w,h,0],[0,h,0]],wood);
 push(matrix(w,0,0,s,-c*e,0,v));
 push(rect(t,t,d-2*t,h-2*t,'none','#896642',1/k));
 if(mouth)push(rect(mouth[0],t,mouth[1],h-2*t,'#324757'));
 push('</g>'+matrix(0,0,0,c,s*e,0,v));
 // Show the mounting flange and cutout. The hidden isobaric unit stays
 // in the dimensioned section rather than overlapping the face.
 for(const a of (DW29.on(q)?[]:[q,d21Twin(q)].filter(Boolean))){
  if(q.diam>0)push(circle(a.x,a.y,q.diam/2,'#b1c6cd',ink,1.35/k));
  if(q.cut>0)push(circle(a.x,a.y,q.cut/2,graphite,ink,1.2/k));
  if(q.dims?.b&&q.dims?.holes){
   const count=Math.min(48,q.dims.holes);
   for(let i=0;i<count;i++){
    const angle=(i+.5)*2*Math.PI/count;
    push(circle(a.x+q.dims.b/2*Math.cos(angle),a.y+q.dims.b/2*Math.sin(angle),1.6/k,'#f3fcff',ink,.65/k))
   }
  }
 }
 if(q.vent&&!q.slot)for(const a of tubes20(q).filter(t=>(t.portWall26||'front')==='front')){
  push(circle(a.px,a.py,a.pd/2+3,'#f7b76c',ink,1/k)+circle(a.px,a.py,a.pd/2,'#143139',ink,.75/k))
 }
 if(q.vent&&!Dock26.active(q)&&q.slot){
  const sw=q.floor?w-2*t:q.sw,sh=q.sh,xx=q.floor?t:q.px-sw/2,yy=q.floor?h-t-sh:q.py-sh/2;
  push(rect(xx,yy,sw,sh,graphite,ink,1.35/k));
  if(q.rib)for(const u of q.ribCount===2?[q.ribX,q.ribX2]:[q.ribX]){
    push(q.ribDir==='h'?rect(xx,u-q.ribT/2,q.ribH,q.ribT,wood):rect(u-q.ribT/2,yy,q.ribT,q.ribH,wood))
  }
 }
 push('</g>');
 if(q.activePR25)for(const a of q.pr25.spots){
  if(!['front','right','top'].includes(a.face))continue;
  const m=a.face==='front'?matrix(0,0,0,c,s*e,0,v):a.face==='right'?matrix(w,0,0,s,-c*e,0,v):matrix(0,0,0,c,s*e,s,-c*e);
  push(m+circle(a.u,a.v,q.pr25.diam/2,'#83c8c0',blue,1.3/k)+circle(a.u,a.v,q.pr25.cut/2,'#224350',ink,.8/k)+circle(a.u,a.v,q.pr25.cut*.1,'#58afa8',ink,1/k)+'</g>')
 }
 const sk=Math.min(272/d,251/h),u=770-d*sk/2,b=210-h*sk/2;
 push(rect(u,b,d*sk,h*sk,'#f3f7f9',ink,1.45));
 push(rect(u+t*sk,b+t*sk,(d-2*t)*sk,(h-2*t)*sk,ex,ink,1.1));
 if(mouth)push(rect(u+mouth[0]*sk,b+t*sk,mouth[1]*sk,(h-2*t)*sk,graphite,ink,1));

 if(DW29.on(q)){
  const f=q.driverWall29,port=(x,y,r,bore)=>circle(x,y,r,'#b1c6cd',ink,.8/k)+circle(x,y,bore,'#263f51',ink,.8/k);
  if(f==='top'||f==='right')push((f==='top'?matrix(0,0,0,c,s*e,s,-c*e):matrix(w,0,0,s,-c*e,0,v))+port(q.x,q.y,q.diam/2,q.cut/2)+'</g>');
  if(f==='right')push(port(u+q.x*sk,b+q.y*sk,q.diam*sk/2,q.cut*sk/2))
 }
 if(q.vent&&!q.slot)for(const a of tubes20(q).filter(t=>t.portWall26==='top')){
  push(matrix(0,0,0,c,s*e,s,-c*e)+circle(a.px,a.py,a.pd/2+3,'#f7b76c',ink,1/k)+circle(a.px,a.py,a.pd/2,'#143139',ink,.75/k)+'</g>')
 }
 if(q.vent&&!q.slot)for(const a of tubes20(q).filter(t=>t.portWall26==='right')){
   const R=a.pd/2+3;
   push(matrix(w,0,0,s,-c*e,0,v)+circle(a.px,a.py,R,'#f7b76c',ink,1/k)+circle(a.px,a.py,a.pd/2,'#143139',ink,.75/k)+'</g>');
   push(circle(u+a.px*sk,b+a.py*sk,R*sk,'#172838',blue,1.25))
 }
 if(q.slot&&Dock26.active(q)&&q.portWall26==='right'){
   const hole=(x,y,j)=>rect(x-q.sw*j/2,y-q.sh*j/2,q.sw*j,q.sh*j,'#172838',blue,1.25/j);
   push(matrix(w,0,0,s,-c*e,0,v)+hole(q.px,q.py,1)+'</g>'+hole(u+q.px*sk,b+q.py*sk,sk));
 }
 if(q.activePR25)for(const a of q.pr25.spots)if(a.face==='right')push(circle(u+a.u*sk,b+a.v*sk,q.pr25.cut*sk/2,'#ffffff',blue,1.4));
 const text=d21Text;
 push(text(770,b-12,n18(d)+' мм',14,blue,700,'middle'));
 push('<g transform="translate('+(u+d*sk+22)+' 210) rotate(-90)">'+text(0,0,n18(h)+' мм',14,blue,700,'middle')+'</g>');
 push(text(770,368,'Фасад слева  ·  t '+n18(t,2)+' мм',14,'#5d7285',500,'middle'));
 push(text(288,387,(q.horn?'Камера  ·  ':'')+[w,h,d].map(a=>n18(a)).join(' × ')+' мм',15,blue,700,'middle'));
 return '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="404" viewBox="0 0 960 404" font-family="Arial, Helvetica, sans-serif" stroke-linejoin="round" role="img" aria-label="Аксонометрия короба и правая стенка">'+
 rect(5,5,950,394,'white','#a9bccb')+rect(6,6,948,37,'#eaf3f3','none')+rect(571,5,.9,394,'#b1c9d0','none')+
 text(22,31,'Аксонометрия  ·  вид с ребра',16,ink,700)+text(590,31,'Правая стенка  ·  снаружи',16,ink,700)+paths.join('')+'</svg>'
}
let d21LastKey='',d21Output=null;
function d21Jump(key){
 const el=$(key),bp=$('blueprint');if(!el||!bp)return;
 const extra=$('d21tools')?.offsetHeight||0;
 bp.scrollTop+=el.getBoundingClientRect().top-bp.getBoundingClientRect().top-extra-5;
 if(bp.getBoundingClientRect().top<0||bp.getBoundingClientRect().top>innerHeight*.42)bp.closest('.scene').scrollIntoView({block:'start'})
}
function d21Note(){
 if(DW29.on(p))return 'Разметка головки дана на выбранной детали. Размеры в миллиметрах. Допуски и пропил не заложены.';
 if(shape29.active(p))return shape29.cuttingError(p)||'Две профильные боковины закрывают торцы панелей. Разметка приведена на наружной стороне деталей, все размеры в мм.';
 return (p.solid18?'Импортированная геометрия может отличаться от прямоугольного корпуса. ':'')+
 (multi20(p)?'Отверстия размечены по стенкам. ':Dock26.active(p)?'Порт и его разметка вынесены на отдельный лист. ':'')+
 (p.activePR25?'Пассивные излучатели и центры отверстий показаны на отдельном листе. ':'')+
 (p.horn?'На чертеже показана камера. Наружный рупор в раскрой не входит. ':'')+
 'Эскиз в миллиметрах. Работа по размерам, без печатного масштаба. Проверьте зазоры, посадку и настройку по замеру.'
}
function d21Render(){
 const bp=$('blueprint'),key=JSON.stringify([p,issues?.length]);
 if(key===d21LastKey&&$('d21view'))return;
 const y=bp.scrollTop;
 displayCuts20();
 const s=document.createElement('section');s.id='d21cuts';s.innerHTML='<h2>Карта распила</h2>';
 while(bp.firstChild)s.append(bp.firstChild);
 const ax=shape29.active(p)?shape29.axon(p):d21Axon(p),base21=shape29.active(p)?shape29.sheet(p):p.bp22?bp22Plan(p):DW29.on(p)?dw29Sheet(p):boxDrawing(p,geometry);
 bp.innerHTML='<section id="sheets22"></section><div hidden id="d21view"></div><section hidden id="d21list">'+parts()+'</section>';
 bp.append(s);
 $('map20').hidden=true;
 $('stock20').addEventListener('input',()=>preview22());$('stock20').addEventListener('submit',()=>preview22());
 d21Output={base:base21,axon:ax};
 d21LastKey=key;preview22();bp.scrollTop=y
}
function preview22(){
 const dest=$('sheets22');if(!dest)return;
 try{const fragments=d21Pages(), form=$('d21cuts');if(dest.contains(form))dest.after(form);dest.innerHTML=fragments.join('');
 const cut=[...dest.children].find(el=>el.textContent.includes('Карта распила'));
 if(cut)cut.before(form);else dest.append(form);
 }catch(err){dest.textContent=err.message;d21LastKey=null}
}
function d21Check(){
 if(DW29.on(p)&&(DW29.problem(p)||!result||!p.cut)){notify(DW29.problem(p)||'Проверьте размеры и диаметр выреза динамика.');return false}
 if(shape29.active(p)&&shape29.cuttingError(p)){notify(shape29.cuttingError(p));return false}
 if(multi20(p)){
  const issue=portProblem20(p);
  if(issue||!result||clearance()<0){notify(issue||'Проверьте положение и длину труб перед изготовлением.');return false}
 }else if(Dock26.active(p)&&(!result||clearance()<0||!Dock26.bounds(p)||port().topGap<=0)){notify('Проверьте устье, длину и зазор до корзины перед изготовлением.');return false}
 if(p.activePR25&&(!result||PR25.fault(p))){notify(PR25.fault(p)||'Проверьте параметры ПИ.');return false}
 if(p.bp22&&(!result||bp22Fault(p))){notify('Проверьте геометрию обеих камер.');return false}
 if(!$('map20')?.querySelector('table')){
  d21Jump('d21cuts');notify('Проверьте размер листа и нажмите «Разложить».');$('stock20')?.reportValidity();return false
 }
 return true
}
function d21Pages(){
 // Compose the same A4 sheets for printing and every download. No HTML
 // foreignObject or remote resources are used in the vector document.
 const pages=[],width=1040,height=1040*297/210,ink='#233948',muted='#526779',teal='#086965',line='#ccdce2';
 const text=d21Text,ctx=document.createElement('canvas').getContext('2d');
 function rect(x,y,w,h,fill){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>'}
 function wrap(value,w,size,bold=false){
  ctx.font=(bold?'bold ':'')+size+'px Arial';
  const lines=[];let q='';
  for(const a of String(value).trim().split(/\s+/)){
   const next=q?q+' '+a:a;
   if(ctx.measureText(next).width<=w)q=next;
   else{
    if(q)lines.push(q);q='';
    for(const c of a){
     if(ctx.measureText(q+c).width>w){lines.push(q);q=''}
     q+=c
    }
   }
  }
  if(q||!lines.length)lines.push(q);
  return lines
 }
 const stockTitle=String(p.project||'Проект').replace(/[\r\n]/g,' '),name=wrap(stockTitle,526,17,true);
 let page,y;
 function add(title){
  page={title,body:''};pages.push(page);y=94;
 }
 function row(s){page.body+=s}
 function section(lab){
  if(y+88>1388)add(page.title);
  row(text(40,y+23,lab,20,teal,700));y+=39
 }
 function para(value,color=muted){
  const words=wrap(value,941,16);if(y+Math.min(words.length,3)*23+12>1388)add(page.title);
  for(const l of words){if(y+23>1388)add(page.title);row(text(44,y+18,l,16,color));y+=23}y+=12
 }
 function tableFromDOM(tableNode){
  const data=[...tableNode.rows].map(tr=>[...tr.cells].map(a=>a.textContent.trim()));
  const head=data.shift();if(!head)return;
  ctx.font='bold 16px Arial';
  const raw=head.map((a,i)=>Math.min(450,Math.max(58,ctx.measureText(a).width+29,...data.map(r=>ctx.measureText(r[i]||'').width+26))));
  const sum=raw.reduce((a,b)=>a+b,0),ws=raw.map(a=>a*960/sum);
  function paint(cells,isHead,alt){
   const lines=cells.map((c,i)=>wrap(c,Math.max(28,ws[i]-21),16,isHead));
   const hh=16+Math.max(1,...lines.map(s=>s.length))*21;
   if(y+hh+(isHead&&data.length?50:0)>1388){
    add(tableNode.closest('#map20')?'Карта распила':page.title);
    if(!isHead)paint(head,true)
   }
   if(isHead||alt)row(rect(40,y,960,hh,isHead?'#e4f1ef':'#f3f7f8'));
   let xx=40;
   lines.forEach((ls,i)=>{
    for(let n=0;n<ls.length;n++)row(text(xx+10,y+23+21*n,ls[n],16,isHead?teal:ink,isHead?700:400));
    xx+=ws[i]
   });
   y+=hh;row(rect(40,y,960,.8,line))
  }
  paint(head,true);data.forEach((cells,i)=>paint(cells,false,i%2));y+=18
 }
 function content(node){
  for(const el of node.children){
   if(el.tagName==='TABLE')tableFromDOM(el);
   else if(el.tagName==='P')para(el.textContent,el.classList.contains('cuts20warn')?'#8a4016':muted);
   else if(el.tagName==='H3')section(el.textContent);
   else if(el.classList.contains('page20')){
    const chart=el.querySelector('svg'),vb=chart.viewBox.baseVal;
    const h=Math.min(536,954*vb.height/vb.width);
    if(y+60+h>1388)add('Карта распила');
    section(el.querySelector('h3').textContent);
    row('<svg x="40" y="'+y+'" width="960" height="'+h+'" viewBox="0 0 '+vb.width+' '+vb.height+'" preserveAspectRatio="xMidYMid meet">'+chart.innerHTML.replaceAll('&nbsp;','&#160;')+'</svg>');
    y+=h+18
   }
  }
 }
function prPages25(){
 const a=p.pr25;
 add('Пассивные излучатели');
 para('Координаты центров от краёв самих деталей после раскроя. Оси указаны для собранного короба при взгляде со стороны фасада. Перед сверлением проверьте ориентацию левой и задней стенок.');
 para('Фланец Ø '+fmt(a.diam)+' мм. Вырез Ø '+fmt(a.cut)+' мм. Глубина с грузом '+fmt(a.depth)+' мм. Груз на каждый ПИ '+fmt(a.add,2)+' г. Пунктир показывает фланец.');
 if(a.estimated||a.example||PR25.fault(p))para('Эскиз. '+(PR25.fault(p)||'Данные ПИ требуют проверки по фактической детали.'),'#a44916');
 for(const face of sheetPR25(p)){
  if(y+365+face.holes.length*23>1390)add('Пассивные излучатели');
  section(PR25.names[face.face]+'  ·  '+fmt(face.w)+' × '+fmt(face.h)+' мм');
  const k=Math.min(426/face.w,249/face.h),X=46,Y=y+7;
  row('<rect x="'+X+'" y="'+Y+'" width="'+face.w*k+'" height="'+face.h*k+'" fill="#eef5f5" stroke="#214356" stroke-width="1.5"/>');
  if(face.face==='front')for(const s of [p,d21Twin(p)].filter(Boolean))row('<circle cx="'+(X+s.x*k)+'" cy="'+(Y+s.y*k)+'" r="'+(p.diam*k/2)+'" fill="#cbd5da" stroke="#9eb1b9"/>');
  row(text(492,Y+18,face.origin,14,muted,500));
  for(const [j,h] of face.holes.entries()){
   const x=X+h.u*k,v=Y+h.v*k;
   row('<circle cx="'+x+'" cy="'+v+'" r="'+a.diam*k/2+'" fill="none" stroke="#086965" stroke-width="1.3" stroke-dasharray="4 4"/><circle cx="'+x+'" cy="'+v+'" r="'+a.cut*k/2+'" fill="white" stroke="#193849" stroke-width="1.6"/><path stroke="#086965" d="M'+(x-6)+' '+v+'h12M'+x+' '+(v-6)+'v12"/>');
   row(text(x,v-10,h.n,13,teal,700,'middle'));
   row(text(492,Y+50+23*j,'ПИ '+h.n+'     U '+fmt(h.u,2)+' мм     V '+fmt(h.v,2)+' мм',16,ink,600))
  }
  y+=Math.max(264,68+face.holes.length*23)
 }
}

 const {base:source,axon}=d21Output;
 const total=Number(source.match(/viewBox="0 0 960 ([\d.]+)"/)?.[1]);
 if(!Number.isFinite(total))throw Error('Не удалось определить высоту проекций.');
 const first=total>823?735:total;
 function crop(top,size,index){
  const inner=source.slice(source.indexOf('>')+1,source.lastIndexOf('</svg>')).replaceAll('risPanelHatch','h21'+index);
  row('<svg x="40" y="'+y+'" width="960" height="'+size+'" overflow="hidden" viewBox="0 '+top+' 960 '+size+'" stroke-linejoin="round">'+inner+'</svg>');y+=size+12
 }
 add('Корпус и монтаж');
 row(axon.replace('<svg ','<svg x="40" y="'+y+'" '));y+=412;
 crop(0,first,1);
 if(first<total){add('Узлы и монтаж');crop(first,total-first,2)}
 para(d21Note(),muted);
 if(y>1020)add('Детали и монтаж');
 section('Детали и монтаж');content($('d21list'));
 if(p.activePR25)prPages25();

 if(multi20(p)||Dock26.active(p)&&!p.slot||DW29.on(p)&&p.vent){
  const tubes=cutTubes28(p);
  for(const face of ['front','back','left','right','top','bottom']){
   const list=tubes.filter(v=>v.face===face);
   if(!list.length)continue;
   const {w,h,side}=list[0],k=Math.min(860/w,700/h),X=520-w*k/2;
   add('Разметка труб · '+Dock26.names[face]);
   para('Деталь '+fmt(w,2)+' × '+fmt(h,2)+' мм. '+(list[0].flat?'U от левой стенки. V от передней кромки детали без фасада. Вид сверху.':side?
    (face==='left'?'Вид изнутри. ':'Вид снаружи. ')+'Слева передний торец боковины.':
    (face==='back'?'Вид изнутри. Слева тот же край, что и на фасаде.':'Вид снаружи.')),teal);
   const Y=y+42;
   row('<g data-tube-panel28="'+face+'"><rect x="'+X+'" y="'+Y+'" width="'+(w*k)+'" height="'+(h*k)+'" fill="#ecf3f6" stroke="#1b4058" stroke-width="1.7"/>');
   row(text(X,Y-14,'0',16,ink,700,'middle')+text(520,Y-14,'U → '+fmt(w,2)+' мм',16,teal,700,'middle'));
   row('<g transform="translate('+(X-20)+' '+(Y+h*k/2)+') rotate(90)">'+text(0,0,'V → '+fmt(h,2)+' мм',16,teal,700,'middle')+'</g>');
   if(!DW29.on(p)&&face==='front'&&p.cut>0)for(const driver of [p,d21Twin(p)].filter(Boolean)){
    row('<circle cx="'+(X+driver.x*k)+'" cy="'+(Y+driver.y*k)+'" r="'+(p.cut*k/2)+'" fill="#cedce3" stroke="#52778a" stroke-dasharray="6 4"/>')
   }
   for(const a of list){
    const A=X+k*a.U,B=Y+k*a.V,R=(a.pd/2+3)*k;
    row('<circle data-tube-cut28="'+a.id+'" cx="'+A+'" cy="'+B+'" r="'+R+'" fill="#235668" stroke="#163d50" stroke-width="1.1"/>');
    row('<path d="M'+(A-R-6)+' '+B+'h'+(2*R+12)+' M'+A+' '+(B-R-6)+'v'+(2*R+12)+'" stroke="#dc9850" stroke-width="1.25" stroke-dasharray="5 3"/>');
    row(text(A,B+5,String(a.id),Math.max(11,Math.min(18,R)), '#ffffff',700,'middle'))
   }
   row('</g>');y=Y+h*k+26;
   para('Координаты центров от краёв этой детали. U вправо, V вниз.'+(side?' Отступ на толщину панелей уже учтён.':''));
   for(const a of list)para('Труба №'+a.id+'   ·   U '+fmt(a.U,2)+'   ·   V '+fmt(a.V,2)+'   ·   Ø выреза '+fmt(a.pd+6,2)+'   ·   Ø внутри '+fmt(a.pd,2)+'   ·   L '+fmt(a.pl,2)+' мм',ink);
   para('L включает толщину панели. Размер выреза рассчитан для трубы со стенкой 3 мм. Сверьте наружный диаметр и монтажный зазор.');
  }
 }else if(Dock26.active(p)){
   add('Порт · '+Dock26.names[p.portWall26]);
   const off=Dock26.side(p)?p.t:0,w=Dock26.width(p)-2*off,h=p.h-2*off,U=p.px-off,V=p.py-off;
   const k=Math.min(900/w,740/h),X=62,Y=y+12,A=X+k*U,B=Y+k*V;
   row(rect(X,Y,w*k,h*k,'#ecf3f6')+'<rect x="'+X+'" y="'+Y+'" width="'+w*k+'" height="'+h*k+'" fill="none" stroke="#1b4058" stroke-width="1.7"/>');
   const hole=p.slot?rect(A-p.sw*k/2,B-p.sh*k/2,p.sw*k,p.sh*k,'#2c5868'):'<circle cx="'+A+'" cy="'+B+'" r="'+(p.pd/2+3)*k+'" fill="#2c5868"/>';
   row(hole+'<path d="M'+(A-16)+' '+B+'h32 M'+A+' '+(B-16)+'v32" stroke="#ca7949" stroke-width="2"/>');
   y+=h*k+42;
   para('Размер детали '+fmt(w)+' × '+fmt(h)+' мм. Координаты центра на самой детали, не от края корпуса.');
   para('U = '+fmt(U,2)+' мм '+(off?'от переднего торца вглубь':'от левого края при взгляде с фасада')+', V = '+fmt(V,2)+' мм от верхнего края. Проверьте ориентацию при переносе на деталь.');
   para('Вырез '+(p.slot?fmt(p.sw)+' × '+fmt(p.sh):'Ø '+fmt(p.pd+6)+' для трубы Ø '+fmt(p.pd)+' со стенкой 3')+' мм. Длина '+fmt(p.pl)+' мм от наружной поверхности. Уточните фактический посадочный размер и обработку кромки перед резкой.');
 }
 add('Карта распила');
 content($('map20'));
 return pages.map((pg,i)=>{
  const mark='Лист '+(i+1)+' / '+pages.length;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="'+esc(pg.title+' · '+mark)+'">'+
   rect(0,0,width,height,'#fff')+rect(40,37,8,31,teal)+text(60,61,'IRIS',25,ink,700)+text(133,60,pg.title,20,teal,700)+text(998,60,name[0]+(name.length>1?'…':''),17,ink,700,'end')+rect(40,81,960,1.2,line)+pg.body+
