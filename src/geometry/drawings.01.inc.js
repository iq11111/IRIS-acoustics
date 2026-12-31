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

function elbowBlankName29(a){
 return Dock26.names[a.face]+(a.strip?' · полоса':a.opening?' · проём':'')
}
function elbowCutNotes29(q,b){
 const f=Elbow29.frame(q),c=f.cut,panels=Elbow29.panels(q).filter(a=>a.face===f.face);
 const kind=panels.some(a=>a.opening)?'Разметьте проём на заготовке.':
  panels.length>1?'Соберите стенку из двух деталей. Промежуток между ними образует щель.':
   'Размер панели в раскрое уже уменьшен на щель. Повторный вырез не нужен.';
 const pos=f.z===0?'U от фасада, V сверху.':f.z===1?'U слева, V от фасада.':'U слева при взгляде с фасада, V сверху.';
 const local=b.ribCount?'<p>Положение рёбер дано на местном разрезе. '+
  (q.ribDir==='h'?'Отсчёт поперёк щели от плоскости полки':'Отсчёт вдоль щели от торца проёма')+' · '+
  [b.ribX,b.ribX2].slice(0,b.ribCount).map(x=>fmt(x-(q.ribDir==='h'?f.py-q.sh/2:q.t),2)).join(' / ')+' мм. '+
  (b.ribUp?'На повороте состыкуйте рёбра в торец.':'Рёбра заканчиваются до поворота.')+'</p>':'';
 const lip=(b.bevelOuter||b.bevelInner)?'<p>'+
  (b.bevelOuter?'Обе длинные кромки устья · '+edgeName(q,'Outer')+'. ':'')+
  (b.bevelInner?'Свободный торец второй доски со стороны канала · '+edgeName(q,'Inner')+'. ':'')+
  (b.ribCount?'В местах примыкания рёбер оставьте прямые участки.':'')+'</p>':'';
 return '<h3>Щель · '+Dock26.names[f.face]+'</h3><p>'+kind+'</p>'+
 '<p>Проём в собранной стенке '+fmt(c.w,2)+' × '+fmt(c.h,2)+' мм. Центр от внешних граней короба U '+fmt(c.u,2)+' мм, V '+fmt(c.v,2)+' мм. '+pos+'</p>'+
 local+lip
}
function elbowCutPage29(q,{add,para,row,text,section,setY}){
 const f=Elbow29.frame(q),c=f.cut,b=port(q),{t,sh}=q;
 const ink='#203e51',teal='#087470',wood='#f2d4ab',pale='#def2f1',dark='#295569';
 const dims=(...ns)=>ns.map(x=>fmt(x,2)).join(' × ')+' мм';
 const rect=(x,y,w,h,fill,meta='')=>'<rect '+meta+' x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="1.25" vector-effect="non-scaling-stroke"/>';
 add('Г-образный порт · '+Dock26.names[f.face]);
 const pieces=Elbow29.panels(q).filter(a=>a.face===f.face);
 const X=c.x-c.w/2,Y=c.y-c.h/2;
 const note=f.z===0?'U от переднего торца, V сверху.':f.z===1?'U слева, V от переднего торца.':'U слева при взгляде с фасада, V сверху.';
 const scale=Math.min(840/c.pw,328/c.ph),left=520-c.pw*scale/2;
 row(text(44,118,'01   '+Dock26.names[f.face]+'   ·   '+dims(c.pw,c.ph)+'   ·   '+note,16,ink,700));
 row('<g data-elbow-panel="'+f.face+'" data-elbow-edge="'+f.edge+'" transform="translate('+left+' 145) scale('+scale+')">');
 for(const a of pieces)row(rect(a.dx-c.du,a.dy-c.dv,a.w,a.h,wood,'data-blank="'+a.face+'"'));
 row(rect(X,Y,c.w,c.h,dark,'data-elbow-hole="'+f.face+'"'));
 if(q.cut>0)for(const d of Drivers29.onFace(q,f.face)){
  if(q.contour29)row(FrameSheets29.marks(q,d.x-c.du,d.y-c.dv,1,1.2/scale,'white'));
  else row('<circle cx="'+(d.x-c.du)+'" cy="'+(d.y-c.dv)+'" r="'+q.cut/2+'" fill="white" stroke="'+ink+'" stroke-width="'+1.2/scale+'"/>')
 }
 row('</g>');
 setY(491);
 para('Проём '+dims(c.w,c.h)+' · начало U '+fmt(X,2)+' мм, V '+fmt(Y,2)+' мм. Отсчёт от края панели в сборе, с учётом стыков. Тёмным показан свободный проход.',ink);
 para(pieces.map(a=>elbowBlankName29(a)+' · '+dims(a.w,a.h)).join('     /     '),teal);
 row(text(44,634,'02   Разрез вдоль канала   ·   '+Dock26.names[f.face]+' → '+Dock26.names[Elbow29.opposite(f.face)],17,ink,700));
 const k=Math.min(803/f.D,364/f.H),x=520-f.D*k/2;
 row('<g data-part="port-elbow" transform="translate('+x+' 655) scale('+k+')">');
 row(rect(0,0,f.D,f.H,'#f5f8fa'));
 row(rect(t,t,f.D-2*t,f.H-2*t,'white'));
 row('<path d="M0 '+(f.H-t-sh)+' H'+f.end+' V'+f.exit+' H'+(f.D-t)+' V'+(f.H-t)+' H0 Z" fill="'+pale+'"/>');
 row(rect(t,f.top,b.shelfLen,t,wood,'data-elbow-board="shelf"'));
 row(rect(f.end-t,f.exit,t,b.up,wood,'data-elbow-board="return"'));
 const mid=f.end+sh/2;
 row('<path d="M0 '+f.py+' H'+mid+' V'+f.exit+'" fill="none" stroke="'+teal+'" stroke-width="2.2" stroke-dasharray="7 4" vector-effect="non-scaling-stroke"/>');
 row('<path d="M'+(mid-sh*.22)+' '+(f.exit+sh*.28)+' L'+mid+' '+f.exit+' l'+(sh*.22)+' '+(sh*.28)+'" fill="none" stroke="'+teal+'" stroke-width="2" vector-effect="non-scaling-stroke"/></g>');
 setY(1038);
 para('Вход слева. Внизу на разрезе · '+Dock26.names[f.edge]+'. Зазор до противоположной стенки · '+fmt(b.topGap,2)+' мм. Толщина материала · '+fmt(t,2)+' мм.');
 para('Полка порта · '+dims(f.sw,b.shelfLen)+'     /     Доска после поворота · '+dims(f.sw,b.up),teal);
 para('Установите вторую доску на полку встык. Чистый зазор до стенки на обоих участках · '+fmt(sh,2)+' мм. Просвет по ширине · '+fmt(f.sw,2)+' мм.');
 para('Длина по оси · '+fmt(mid,2)+' + '+fmt(f.py-f.exit,2)+' = '+fmt(q.pl,2)+' мм с учётом толщины входной панели.',ink);
 para('Пунктир показывает ось канала. Размеры указаны в миллиметрах. Допуски сборки и радиусы инструмента уточните перед резкой.')
}
function elbowMark29(q,a,stockWidth,fill){
 const blank=Elbow29.panels(q).find(v=>elbowBlankName29(v)===a.name);
 if(!blank)return '';
 const {w,h,dx,dy}=blank,r=Math.abs(a.w-a.x)>1e-7;
 const scale=Math.min(stockWidth/31,Math.min(w,h)*.54),stroke=stockWidth/1000;
 let svg='<g data-elbow-stock="'+blank.face+'" transform="translate('+a.left+' '+a.top+')'+(r?' translate('+a.w+' 0) rotate(90)':'')+'">'+
  '<title>№ '+a.idx+' · '+esc(a.name)+' · '+n18(w,2)+' × '+n18(h,2)+' мм</title>'+
  '<rect width="'+w+'" height="'+h+'" stroke="#eef8fa" stroke-width="'+stroke+'" fill="'+fill+'"/>';
 if(blank.opening){
  const c=Elbow29.frame(q).cut;
  svg+='<rect data-slot-opening="'+blank.face+'" x="'+(c.x-c.w/2)+'" y="'+(c.y-c.h/2)+'" width="'+c.w+'" height="'+c.h+'" fill="#d2e7e7" stroke="#154456" stroke-width="'+stroke+'"/>'
 }
 if(!blank.strip&&q.cut>0){
  for(const d of Drivers29.onFace(q,blank.face))svg+=q.contour29?FrameSheets29.marks(q,d.x-dx,d.y-dy,1,Math.min(1.6,stroke),'#e1e9ed'):'<circle data-driver-cut="'+blank.face+'" cx="'+(d.x-dx)+'" cy="'+(d.y-dy)+'" r="'+q.cut/2+'" fill="#e1e9ed" stroke="#154456" stroke-width="'+stroke+'"/>'
 }
 return svg+'<text fill="white" stroke="#193745" paint-order="stroke" stroke-width="'+scale*.075+'" text-anchor="middle" dominant-baseline="middle" x="'+w/2+'" y="'+h/2+'" font-size="'+scale+'">'+a.idx+'</text></g>'
}
function dw29Panel(q){
 if(DW29.side(q)){
   const a=DW29.qwBlank(q);
   // Assembly views are outside views. The drill sheet keeps positive Z
   // pointing right on both blanks, so the left panel is marked from inside.
   const view=a.face==='left'?'Разметка изнутри. ':'Разметка снаружи. ';
   const tag=q.exitSide===a.face?' · '+a.name:'';
   return {...a,tag,note:view+'X вдоль Z, Y вниз. Начало детали на корпусе Z '+fmt(a.dx,2)+' мм, Y '+fmt(a.dy,2)+' мм.'}
 }
 const face=DW29.key(q),n=PR25.dirs[face],[w,h]=DW29.dim(q),t=q.t;
 const blank=isElbow(q)&&Elbow29.panels(q).find(a=>a.face===face&&!a.strip);
 const dx=blank?blank.dx:n[0]?t:0,dy=blank?blank.dy:n[2]?0:t;
 return {face,w:blank?blank.w:w-2*dx,h:blank?blank.h:h-2*dy,x:q.x-dx,y:q.y-dy,dx,dy,
   note:n[2]?(face==='front'?'Вид снаружи. ':'Вид изнутри. ')+'X от левой стенки при взгляде с фасада, Y сверху.':n[0]?'X от переднего торца детали без фасада, Y от верхней кромки детали.':'X от левой кромки при взгляде с фасада, Y от переднего торца детали без фасада.'}
}
function dw29Sheet(q,a=dw29Panel(q)){
 const s=Math.min(840/a.w,455/a.h),left=(960-a.w*s)/2,top=112;
 const label=(y,text,size=18)=>d21Text(38,y,text,size,'#19384b',600);
 const px=left+a.x*s,py=top+a.y*s;
 const circle=(x,y,r,dashed=false,ry=r)=>(ry===r?'<circle r="'+r+'"':'<ellipse rx="'+r+'" ry="'+ry+'"')+' cx="'+x+'" cy="'+y+'" fill="none" stroke="'+(dashed?'#819aa5':'#10635f')+'" stroke-width="1.7" '+(dashed?'stroke-dasharray="6 4"':'')+'/>';
 const collision=DW29.problem(q);
 let out='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 740" data-head29="'+a.face+'">'+label(30,'Динамик · '+PR25.names[a.face]+(a.tag||'')+' · '+fmt(a.w,1)+' × '+fmt(a.h,1)+' мм',24)+label(60,a.note,16);
 out+=label(88,'Корпус · '+[q.w,q.h,q.d].map(v=>fmt(v,1)).join(' × ')+' мм · толщина '+fmt(q.t,1)+' мм');
 out+='<rect x="'+left+'" y="'+top+'" width="'+a.w*s+'" height="'+a.h*s+'" fill="#f3f8fa" stroke="#1b4359" stroke-width="1.7"/>';
 out+=q.contour29?FrameSheets29.marks(q,px,py,s,1.25,'#fff'):circle(px,py,q.diam*s/2,true)+circle(px,py,q.cut*s/2);
 out+='<path d="M'+left+' '+py+'H'+px+'V'+top+'" stroke="#45677a" fill="none" stroke-dasharray="5 3"/>';
 if(QwFrontR3.has(q)&&a.face==='front'){
  const m=QwFrontR3.aperture(q);
  out+='<rect data-qw-front-sheet="1" x="'+(left+m.lo*s)+'" y="'+(top+q.t*s)+'" width="'+m.w*s+'" height="'+m.h*s+'" fill="#204357"/>';
  out+=label(711,'Устье · X '+fmt(m.lo,2)+' … '+fmt(m.hi,2)+' мм · Y '+fmt(q.t,2)+' … '+fmt(q.h-q.t,2)+' мм',16)
 }else if(isElbow(q)){
  const f=Elbow29.frame(q),c=f.cut;
  if(f.face===a.face&&Elbow29.panels(q).some(v=>v.face===a.face&&v.opening))
    out+='<rect x="'+(left+(c.x-c.w/2)*s)+'" y="'+(top+(c.y-c.h/2)*s)+'" width="'+(c.w*s)+'" height="'+(c.h*s)+'" fill="#204357"/>';
 }else if(q.vent&&!q.slot){
  for(const v of cutTubes28(q))if(v.face===a.face)out+=circle(left+v.U*s,top+v.V*s,Bell29.bore(v)*s/2,false,Bell29.bore(v,true)*s/2);
 }else if(q.vent&&q.slot&&(q.portWall26||'front')===a.face){
  out+='<rect data-slot29="'+a.face+'" x="'+(left+(q.px-a.dx-q.sw/2)*s)+'" y="'+(top+(q.py-a.dy-q.sh/2)*s)+'" width="'+q.sw*s+'" height="'+q.sh*s+'" fill="#204357"/>'
 }
 for(const second of FrameSheets29.points(q,a).slice(1)){
   const x=left+second.x*s,y=top+second.y*s;
   out+=q.contour29?FrameSheets29.marks(q,x,y,s,1.25,'#fff'):circle(x,y,q.diam*s/2,true)+circle(x,y,q.cut*s/2)
 }
 const first=FrameSheets29.points(q,a)[0];
 out+=label(607,'Центр '+(hasTwin21(q)&&first?'№'+first.n+' ':'')+'на детали     X '+fmt(a.x,2)+' мм     Y '+fmt(a.y,2)+' мм     Вырез '+(q.contour29?FrameSheets29.desc(q.contour29.cut):'Ø '+fmt(q.cut,1))+' мм');
 out+=label(640,'Фланец '+(q.contour29?FrameSheets29.desc(q.contour29.frame):'Ø '+fmt(q.diam,1))+' мм · '+offsetLabel(q.mount)+' · Глубина от внешней плоскости '+fmt(q.depth,1)+' мм',17);
 out+=label(681,collision||'Пунктиром показан фланец. Перед пилением проверьте шаблон и посадку по фактической головке.',16);
 return out+'</svg>'
}
function linePlan29(q,line,{add,para,row,text,setY}){
 const aperture=QwFrontR3.has(q)?QwFrontR3.aperture(q):null;
 if(!DW29.side(q)&&!aperture)return;
 const a=dw29Panel(q),s=Math.min(850/q.w,770/q.d),x=(1040-q.w*s)/2,y=160;
 const pt=(X,Z)=>[x+X*s,y+Z*s],seg=(X,Z,U,V,color,w)=>'<line x1="'+(x+X*s)+'" y1="'+(y+Z*s)+'" x2="'+(x+U*s)+'" y2="'+(y+V*s)+'" stroke="'+color+'" stroke-width="'+w*s+'"/>';
 const {t,w,h,d,exitSide,exitZ,exitW}=q,T=t/2,lo=aperture?.lo??exitZ-exitW/2,hi=aperture?.hi??exitZ+exitW/2;
 const stock='#37566a',board='#8a6443',ink='#15394a',teal='#087d74';
 add('ЧВ · план и монтаж');
 row(text(48,117,'Вид сверху. Фасад сверху листа. Размеры в миллиметрах.',18,ink,600));
 let out='<g data-line-plan29="'+a.face+'">'+(aperture?
   seg(0,T,lo,T,stock,t)+seg(hi,T,w,T,stock,t):seg(0,T,w,T,stock,t))+seg(0,d-T,w,d-T,stock,t);
 for(const face of ['left','right']){
   const X=face==='left'?T:w-T;
   if(exitSide!==face)out+=seg(X,t,X,d-t,stock,t);
   else out+=seg(X,t,X,lo,stock,t)+seg(X,hi,X,d-t,stock,t)
 }
 for(const [i,b] of q.boards.entries()){
   out+=seg(b.x1,b.z1,b.x2,b.z2,board,t);
   const [u,v]=pt((b.x1+b.x2)/2,(b.z1+b.z2)/2);
   out+='<circle cx="'+u+'" cy="'+v+'" r="13" fill="'+board+'"/>'+text(u,v+5,i+1,15,'#fff',700,'middle')
 }
 const side=a.face==='right'?w:0,sg=side?-1:1;
 const r=q.contour29?Frame29.ext(q.contour29.cut,q.contour29.angle)[0]:q.cut/2;
 if(a.face==='front'){
   out+=seg(q.x-r,T,q.x+r,T,'#d7f0ed',t);
   out+=seg(q.x,0,q.x,q.depth,teal,3/s);
   out+=seg(q.x-r/2,q.depth,q.x+r/2,q.depth,teal,4/s)
 }else{
   out+=seg(side+sg*T,q.x-r,side+sg*T,q.x+r,'#d7f0ed',t);
   out+=seg(side,q.x,side+sg*q.depth,q.x,teal,3/s);
   out+=seg(side+sg*q.depth,q.x-r/2,side+sg*q.depth,q.x+r/2,teal,4/s)
 }
 if(line?.path?.length){
   out+='<polyline fill="none" stroke="#b86022" stroke-width="2" stroke-dasharray="6 4" points="'+line.path.map(a=>pt(a.x,a.z).join(',')).join(' ')+'"/>';
   if(line.tap29){
     const [a,b]=pt(line.tap29.x,line.tap29.z);
     out+='<circle cx="'+a+'" cy="'+b+'" r="6" fill="'+teal+'"/>'
   }
 }
 row(out+'</g>');setY(y+d*s+34);
 para(PR25.names[a.face]+(a.tag||'')+'. Центр на корпусе '+(a.face==='front'?'X ':'Z ')+fmt(q.x,2)+' мм, Y '+fmt(q.y,2)+' мм. Глубина от наружной плоскости '+fmt(q.depth,2)+' мм.',ink);
 para('На заготовке '+fmt(a.w,2)+' × '+fmt(a.h,2)+' мм центр X '+fmt(a.x,2)+' мм, Y '+fmt(a.y,2)+' мм. '+a.note);
 para('Ось магнита показана условно. Для резки используйте размеры на чертеже детали.');
 para('Устье · '+PR25.names[exitSide]+(aperture?' · X от ':' · Z от ')+fmt(lo,2)+' до '+fmt(hi,2)+' мм, высота '+fmt(h-2*t,2)+' мм.');
 if(aperture)para('Сквозной вырез на целом фасаде '+fmt(w,2)+' × '+fmt(h,2)+' мм. Отсчёт от левого верхнего угла. Y от '+fmt(t,2)+' до '+fmt(h-t,2)+' мм.');
 if(line?.tap>=0)para('Подключение по оси канала в '+fmt(line.tap,2)+' мм от закрытого конца. Полная длина '+fmt(line.length,2)+' мм.')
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
 const circle=(x,y,r,fill,stroke=ink,b=1,ry=r)=>(ry===r?'<circle r="'+Math.max(0,r)+'"':'<ellipse rx="'+r+'" ry="'+ry+'"')+' cx="'+x+'" cy="'+y+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+b+'"/>';
 const left=q.fold&&(q.free?q.exitSide==='left':q.walls.length%2===1);
 const side29=DW29.side(q),lookLeft=side29&&q.driverWall29==='left';
 const wall29=lookLeft?'left':'right';
 const frontQw=QwFrontR3.has(q)?QwFrontR3.aperture(q):null;
 const mouth=q.fold&&!frontQw&&left===lookLeft?(q.free?[q.exitZ-q.exitW/2,q.exitW]:[q.walls.at(-1)?.z+t/2||d-t,d-t-(q.walls.at(-1)?.z+t/2||d-t)]):null;
 if(side29)push('<g data-qw-axon29="'+wall29+'"'+(lookLeft?' transform="translate(576 0) scale(-1 1)"':'')+'>');
 polygon([[0,0,0],[w,0,0],[w,0,d],[0,0,d]],'#fff0d9');
 polygon([[w,0,0],[w,0,d],[w,h,d],[w,h,0]],panel);
 polygon([[0,0,0],[w,0,0],[w,h,0],[0,h,0]],wood);
 push(matrix(w,0,0,s,-c*e,0,v));
 push(rect(t,t,d-2*t,h-2*t,'none','#896642',1/k));
 if(mouth)push(rect(mouth[0],t,mouth[1],h-2*t,'#324757'));
 push('</g>'+matrix(0,0,0,c,s*e,0,v));
 if(frontQw)push('<g data-qw-front-view="1">'+rect(lookLeft?w-frontQw.hi:frontQw.lo,t,frontQw.w,frontQw.h,graphite,ink,1.35/k)+'</g>');
 // Show the mounting flange and cutout. The hidden isobaric unit stays
 // in the dimensioned section rather than overlapping the face.
 for(const a of Drivers29.onFace(q,'front')){
  if(q.contour29){push(FrameSheets29.marks(q,a.x,a.y,1,1.1/k,graphite));continue}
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
  push(circle(a.px,a.py,Bell29.bore(a)/2,'#f7b76c',ink,1/k,Bell29.bore(a,true)/2)+circle(a.px,a.py,a.pd/2+Bell29.outside(a),'#143139',ink,.75/k,Tube29.height(a)/2+Bell29.outside(a)))
 }
 if(q.vent&&!Dock26.active(q)&&q.slot&&!isElbow(q)){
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
 // Reflect the assembled left wall around the view centre. Do not
 // reflect the numerical panel datum, labels or stock-sheet coordinates.
 const sideHead29=(x,y,j,pen=1.1)=>q.contour29?FrameSheets29.marks(q,x,y,j,pen,graphite):
   circle(x,y,q.diam*j/2,'#b1c6cd',ink,pen)+circle(x,y,q.cut*j/2,graphite,ink,pen);
 if(side29){
   push(matrix(w,0,0,s,-c*e,0,v)+sideHead29(q.x,q.y,1,1/k)+'</g></g>');
   push('<g data-qw-elevation29="'+wall29+'"'+(lookLeft?' transform="translate(1540 0) scale(-1 1)"':'')+'>')
 }
 const sk=Math.min(272/d,251/h),u=770-d*sk/2,b=210-h*sk/2;
 push(rect(u,b,d*sk,h*sk,'#f3f7f9',ink,1.45));
 push(rect(u+t*sk,b+t*sk,(d-2*t)*sk,(h-2*t)*sk,ex,ink,1.1));
 if(mouth)push(rect(u+mouth[0]*sk,b+t*sk,mouth[1]*sk,(h-2*t)*sk,graphite,ink,1));
 if(side29)push(sideHead29(u+q.x*sk,b+q.y*sk,sk)+'</g>');

 if(DW29.any(q)&&!side29)for(const d of Drivers29.all(q)){
  const f=DW29.key(d),port=(x,y,r,bore)=>circle(x,y,r,'#b1c6cd',ink,.8/k)+circle(x,y,bore,'#263f51',ink,.8/k);
  if(f==='top'||f==='right')push((f==='top'?matrix(0,0,0,c,s*e,s,-c*e):matrix(w,0,0,s,-c*e,0,v))+(q.contour29?FrameSheets29.marks(q,d.x,d.y,1,1/k,graphite):port(d.x,d.y,q.diam/2,q.cut/2))+'</g>');
  if(f==='right')push(q.contour29?FrameSheets29.marks(q,u+d.x*sk,b+d.y*sk,sk,1.2,graphite):port(u+d.x*sk,b+d.y*sk,q.diam*sk/2,q.cut*sk/2))
 }
 if(q.vent&&!q.slot)for(const a of tubes20(q).filter(t=>t.portWall26==='top')){
  push(matrix(0,0,0,c,s*e,s,-c*e)+circle(a.px,a.py,Bell29.bore(a)/2,'#f7b76c',ink,1/k,Bell29.bore(a,true)/2)+circle(a.px,a.py,a.pd/2+Bell29.outside(a),'#143139',ink,.75/k,Tube29.height(a)/2+Bell29.outside(a))+'</g>')
 }
 if(q.vent&&!q.slot)for(const a of tubes20(q).filter(t=>t.portWall26==='right')){
   const R=Bell29.bore(a)/2;
   push(matrix(w,0,0,s,-c*e,0,v)+circle(a.px,a.py,R,'#f7b76c',ink,1/k,Bell29.bore(a,true)/2)+circle(a.px,a.py,a.pd/2+Bell29.outside(a),'#143139',ink,.75/k,Tube29.height(a)/2+Bell29.outside(a))+'</g>');
   push(circle(u+a.px*sk,b+a.py*sk,R*sk,'#172838',blue,1.25,(Bell29.bore(a,true)/2)*sk))
 }
 if(isElbow(q)){
   const f=Elbow29.frame(q),m=f.mouth;
   if(['front','top','right'].includes(f.face)){
    const mat=f.face==='front'?matrix(0,0,0,c,s*e,0,v):f.face==='top'?matrix(0,0,0,c,s*e,s,-c*e):matrix(w,0,0,s,-c*e,0,v);
    push(mat+rect(m.u-m.w/2,m.v-m.h/2,m.w,m.h,graphite,ink,1.35/k));
    if(q.rib)for(const r of [q.ribX,q.ribX2].slice(0,q.ribCount)){
     const hor=q.ribDir==='h',u0=hor?t:r-q.ribT/2,v0=hor?r-q.ribT/2:f.py-q.sh/2;
     const a=f.point(u0,v0),z=f.point(u0+(hor?q.ribH:q.ribT),v0+(hor?q.ribT:q.ribH)),[i,j]=DW29.axes(f.face);
     push(rect(Math.min(a[i],z[i]),Math.min(a[j],z[j]),Math.abs(z[i]-a[i]),Math.abs(z[j]-a[j]),wood))
    }
    push('</g>')
   }
   if(f.face==='right')push(rect(u+(m.u-m.w/2)*sk,b+(m.v-m.h/2)*sk,m.w*sk,m.h*sk,graphite,blue,1.25));
 }else if(q.slot&&Dock26.active(q)&&q.portWall26==='right'){
   const hole=(x,y,j)=>rect(x-q.sw*j/2,y-q.sh*j/2,q.sw*j,q.sh*j,'#172838',blue,1.25/j);
   push(matrix(w,0,0,s,-c*e,0,v)+hole(q.px,q.py,1)+'</g>'+hole(u+q.px*sk,b+q.py*sk,sk));
 }
 if(q.activePR25)for(const a of q.pr25.spots)if(a.face==='right')push(circle(u+a.u*sk,b+a.v*sk,q.pr25.cut*sk/2,'#ffffff',blue,1.4));
 const text=d21Text;
 push(text(770,b-12,n18(d)+' мм',14,blue,700,'middle'));
 push('<g transform="translate('+(u+d*sk+22)+' 210) rotate(-90)">'+text(0,0,n18(h)+' мм',14,blue,700,'middle')+'</g>');
 push(text(770,368,(lookLeft?'Фасад справа':'Фасад слева')+'  ·  t '+n18(t,2)+' мм',14,'#5d7285',500,'middle'));
 push(text(288,387,(q.horn?'Камера  ·  ':'')+[w,h,d].map(a=>n18(a)).join(' × ')+' мм',15,blue,700,'middle'));
 return '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="404" viewBox="0 0 960 404" font-family="Arial, Helvetica, sans-serif" stroke-linejoin="round" role="img" aria-label="Аксонометрия короба и '+(lookLeft?'левая':'правая')+' стенка">'+
 rect(5,5,950,394,'white','#a9bccb')+rect(6,6,948,37,'#eaf3f3','none')+rect(571,5,.9,394,'#b1c9d0','none')+
 text(22,31,'Аксонометрия  ·  вид с ребра',16,ink,700)+text(590,31,PR25.names[wall29]+'  ·  снаружи',16,ink,700)+paths.join('')+'</svg>'
}
let d21LastKey='',d21Output=null;
function d21Jump(key){
 const el=$(key),bp=$('blueprint');if(!el||!bp)return;
 const extra=$('d21tools')?.offsetHeight||0;
 bp.scrollTop+=el.getBoundingClientRect().top-bp.getBoundingClientRect().top-extra-5;
 if(bp.getBoundingClientRect().top<0||bp.getBoundingClientRect().top>innerHeight*.42)bp.closest('.scene').scrollIntoView({block:'start'})
}
function d21Note(){
 if(DW29.any(p))return 'Разметка головки дана на выбранной детали. Размеры в миллиметрах. Допуски и пропил не заложены.';
 if(shape29.segmented29(p))return shape29.cuttingError(p)||'Оболочка из плоских сегментов. Пунктиром показан внутренний контур. Проверьте угол пилы, припуски и посадку до распила.';
 if(shape29.active(p))return shape29.cuttingError(p)||'Две профильные детали закрывают торцы панелей. Разметка приведена на наружной стороне деталей, все размеры в мм.';
 return (p.solid18?'Импортированная геометрия может отличаться от прямоугольного корпуса. ':'')+
 (multi20(p)?'Отверстия размечены по стенкам. ':Dock26.active(p)?'Порт и его разметка вынесены на отдельный лист. ':'')+
 (p.activePR25?'Пассивные излучатели и центры отверстий показаны на отдельном листе. ':'')+
 (p.horn?'На чертеже показана камера. Наружный рупор в раскрой не входит. ':'')+
 'Эскиз в миллиметрах. Работа по размерам, без печатного масштаба. Проверьте зазоры, посадку и настройку по замеру.'
}
function d21Render(){
 const bp=$('blueprint'),key=JSON.stringify([p,issues?.length]);
 if(Isobaric29.review(p)){d21LastKey='';d21Output=null;bp.innerHTML=Isobaric29.drawing(p);return}
 if(BPPort41.active(p)){
   d21LastKey='';d21Output=null;
   bp.innerHTML='<section id="bpReview41"><h2 translate="no">'+BPPort41.T('blocked')+'</h2>'+
     window.irisLanguage.svg(bp22Plan(p))+bp22Parts(false)+'</section>';
   return
 }
 if(key===d21LastKey&&$('d21view'))return;
 const y=bp.scrollTop;
 displayCuts20();
 const s=document.createElement('section');s.id='d21cuts';s.innerHTML='<h2>Карта распила</h2>';
 while(bp.firstChild)s.append(bp.firstChild);
 const ax=shape29.active(p)?shape29.axon(p):d21Axon(p),base21=shape29.active(p)?shape29.sheet(p):p.bp22?bp22Plan(p):DW29.any(p)||QwFrontR3.has(p)||Elbow29.rotated(p)?dw29Sheet(p):boxDrawing(p,geometry);
 bp.innerHTML='<section id="sheets22"></section><div hidden id="d21view"></div><section hidden id="d21list">'+parts()+'</section>';
 bp.append(s);
 $('map20').hidden=true;
 $('stock20').addEventListener('input',()=>preview22());$('stock20').addEventListener('submit',()=>preview22());
 d21Output={base:base21,axon:ax};
 shape29.segmentUI(bp,p);
 DrawingDrag34.mount(bp);
 d21LastKey=key;preview22();bp.scrollTop=y
}
function preview22(){
 const dest=$('sheets22');if(!dest)return;
 try{const fragments=d21Pages(), form=$('d21cuts');if(dest.contains(form))dest.after(form);dest.innerHTML=fragments.join('');
 const cut=[...dest.children].find(el=>el.textContent.includes('Карта распила')||el.textContent.includes('Cutting layout'));
 if(cut)cut.before(form);else dest.append(form);
 }catch(err){dest.textContent=err.message;d21LastKey=null}
}
function d21Check(){
 if(Isobaric29.review(p)){notify(Isobaric29.blocked());return false}
 if(BPPort41.active(p)){notify(BPPort41.T('blocked'));return false}
  const drill=shape29.drillIssue(p);
  if(drill){notify(drill);return false}
 if(Bell29.any(p)){
  const issue=BellUI29.issue(p);
  if(!result||issue){notify(issue||'Проверьте порт и настройку перед распилом.');return false}
 }
 if(hasTwin21(p)){
  const issue=twinProblem21(p)||p.stiffeners.map((_,i)=>braceConflict(p,i)).find(Boolean);
  if(!result||issue||!p.cut&&!p.contour29){notify(issue||'Проверьте вырезы и положение группы динамиков.');return false}
 }
 if(p.contour29){
  const msg=FrameSheets29.issue(p);
  if(msg||!result){notify(msg||'Проверьте посадку динамика.');return false}
 }
 if(isElbow(p)){const why=elbowCutIssue29(p);if(!result||why){notify(why||'Проверьте Г-порт и вырез динамика перед изготовлением.');return false}}
 if((DW29.any(p)||QwFrontR3.has(p))&&(DW29.problem(p)||!result||!p.cut&&!p.contour29)){notify(DW29.problem(p)||'Проверьте размеры и диаметр выреза динамика.');return false}
 if(shape29.active(p)&&shape29.cuttingError(p)){notify(shape29.cuttingError(p));return false}
 if(multi20(p)){
  const issue=portProblem20(p);
  if(issue||!result||clearance()<0){notify(issue||'Проверьте положение и длину труб перед изготовлением.');return false}
 }else if(Dock26.active(p)&&(!result||clearance()<0||!Dock26.bounds(p)||port().topGap<=0)){notify('Проверьте устье, длину и зазор до корзины перед изготовлением.');return false}
 if(p.activePR25&&(!result||PR25.fault(p))){notify(PR25.fault(p)||'Проверьте параметры ПИ.');return false}
 if(p.bp22&&(!result||bp22Fault(p))){notify('Проверьте геометрию обеих камер.');return false}
 if($('map20')?.querySelector('.cuts20warn')){
  d21Jump('d21cuts');notify('Не все детали помещаются. Измените лист или разрешите поворот и нажмите «Разложить».');return false
 }
 if(!$('map20')?.querySelector('table')||!$('map20')?.querySelector('.page20')){
  d21Jump('d21cuts');notify('Проверьте размер листа и нажмите «Разложить».');$('stock20')?.reportValidity();return false
 }
 return true
}
function d21Pages(){return buildD21Pages().map(s=>window.irisLanguage?.svg(s)||s)}
function buildD21Pages(){
 // Compose the same A4 sheets for printing and every download. No HTML
 // foreignObject or remote resources are used in the vector document.
 const pages=[],width=1040,height=1040*297/210,ink='#233948',muted='#526779',teal='#086965',line='#ccdce2';
 const text=d21Text,ctx=document.createElement('canvas').getContext('2d');
 function rect(x,y,w,h,fill){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>'}
 function wrap(value,w,size,bold=false){
  ctx.font=(bold?'bold ':'')+size+'px Arial';
  const lines=[];let q='';
  for(const a of (window.irisLanguage?.english?window.irisLanguage.translate(String(value)):String(value)).trim().split(/\s+/)){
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
  if(face.face==='front')for(const s of Drivers29.all(p))row(p.contour29?FrameSheets29.marks(p,X+s.x*k,Y+s.y*k,k,1,'#cbd5da'):'<circle cx="'+(X+s.x*k)+'" cy="'+(Y+s.y*k)+'" r="'+(p.diam*k/2)+'" fill="#cbd5da" stroke="#9eb1b9"/>');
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
 if(Drivers29.distributed(p)){
  const group=FrameSheets29.panels(p);
  for(const a of group.slice(1)){
   add('Монтаж · '+PR25.names[a.face]);
   row(dw29Sheet(p,a).replace('<svg ','<svg x="40" y="'+y+'" width="960" height="740" '));y+=758
  }
  const face=p.portWall26||'front';
  if(p.vent&&p.slot&&!isElbow(p)&&face==='front'&&!group.some(a=>a.face===face)){
    const k=Math.min(860/p.w,600/p.h),x=520-p.w*k/2;
    add('Разметка щели · фасад');
    row('<rect x="'+x+'" y="'+y+'" width="'+p.w*k+'" height="'+p.h*k+'" fill="#ecf3f6" stroke="#1b4058"/>');
    row('<rect data-slot29="front" x="'+(x+(p.px-p.sw/2)*k)+'" y="'+(y+(p.py-p.sh/2)*k)+'" width="'+p.sw*k+'" height="'+p.sh*k+'" fill="#204357"/>');
    y+=p.h*k+25;
    para('Центр от левого верхнего угла фасада. X '+fmt(p.px,2)+' мм, Y '+fmt(p.py,2)+' мм. Щель '+fmt(p.sw,2)+' × '+fmt(p.sh,2)+' мм.')
  }
 }
 if(p.activePR25)prPages25();
 if(geometry?.rog&&p.flare==='rogozhin-v1')RogUI.page(p,geometry,{add,para,row,text,section,setY:v=>{y=v}});
 if(DW29.side(p)||QwFrontR3.has(p))linePlan29(p,geometry,{add,para,row,text,setY:v=>{y=v}});

 if(isElbow(p)){
  elbowCutPage29(p,{add,para,row,text,section,setY:value=>{y=value}})
 }else if((multi20(p)||Bell29.any(p))&&!shape29.active(p)||!p.slot&&(Dock26.active(p)||DW29.any(p)&&p.vent)){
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
   const panel=FrameSheets29.panels(p).find(a=>a.face===face);
   if(panel)for(const d of FrameSheets29.points(p,panel)){
    if(p.contour29)row(FrameSheets29.marks(p,X+d.x*k,Y+d.y*k,k,1.1,'#cedce3'));
    else if(p.cut>0)row('<circle cx="'+(X+d.x*k)+'" cy="'+(Y+d.y*k)+'" r="'+(p.cut*k/2)+'" fill="#cedce3" stroke="#52778a" stroke-dasharray="6 4"/>')
   }
   for(const a of list){
    const A=X+k*a.U,B=Y+k*a.V,R=(Bell29.bore(a)/2)*k,T=(Bell29.bore(a,true)/2)*k;
    row((R===T?'<circle r="'+R+'"':'<ellipse rx="'+R+'" ry="'+T+'"')+' data-tube-cut28="'+a.id+'" cx="'+A+'" cy="'+B+'" fill="#235668" stroke="#163d50" stroke-width="1.1"/>');
    row('<path d="M'+(A-R-6)+' '+B+'h'+(2*R+12)+' M'+A+' '+(B-T-6)+'v'+(2*T+12)+'" stroke="#dc9850" stroke-width="1.25" stroke-dasharray="5 3"/>');
    row(text(A,B+5,String(a.id),Math.max(11,Math.min(18,R)), '#ffffff',700,'middle'))
   }
   row('</g>');y=Y+h*k+26;
   para('Координаты центров от краёв этой детали. U вправо, V вниз.'+(side?' Отступ на толщину панелей уже учтён.':''));
   for(const a of list)para('Труба №'+a.id+'   ·   U '+fmt(a.U,2)+'   ·   V '+fmt(a.V,2)+'   ·   вырез '+Bell29.text(a,x=>fmt(x,2))+'   ·   внутри '+Tube29.text(a,x=>fmt(x,2))+'   ·   L '+fmt(a.pl,2)+' мм',ink);
   para('L включает толщину панели. Вырез проходит по наружной втулке с кромкой 3 мм на осях. Сверьте оси выреза и монтажный зазор.');
  }
 }else if(Dock26.active(p)){
   add('Порт · '+Dock26.names[p.portWall26]);
   const off=Dock26.side(p)?p.t:0,w=Dock26.width(p)-2*off,h=p.h-2*off,U=p.px-off,V=p.py-off;
   const k=Math.min(900/w,740/h),X=62,Y=y+12,A=X+k*U,B=Y+k*V;
   row(rect(X,Y,w*k,h*k,'#ecf3f6')+'<rect x="'+X+'" y="'+Y+'" width="'+w*k+'" height="'+h*k+'" fill="none" stroke="#1b4058" stroke-width="1.7"/>');
   const hole=p.slot?rect(A-p.sw*k/2,B-p.sh*k/2,p.sw*k,p.sh*k,'#2c5868'):(Tube29.oval(p)?'<ellipse rx="'+Bell29.bore(p)/2*k+'" ry="'+Bell29.bore(p,true)/2*k+'"':'<circle r="'+Bell29.bore(p)/2*k+'"')+' cx="'+A+'" cy="'+B+'" fill="#2c5868"/>';
   row(hole+'<path d="M'+(A-16)+' '+B+'h32 M'+A+' '+(B-16)+'v32" stroke="#ca7949" stroke-width="2"/>');
   y+=h*k+42;
   para('Размер детали '+fmt(w)+' × '+fmt(h)+' мм. Координаты центра на самой детали, не от края корпуса.');
   para('U = '+fmt(U,2)+' мм '+(off?'от переднего торца вглубь':'от левого края при взгляде с фасада')+', V = '+fmt(V,2)+' мм от верхнего края. Проверьте ориентацию при переносе на деталь.');
   para('Вырез '+(p.slot?fmt(p.sw)+' × '+fmt(p.sh):Bell29.text(p,x=>fmt(x,2))+' для трубы '+Tube29.text(p,x=>fmt(x,2))+' со стенкой 3')+' мм. Длина '+fmt(p.pl)+' мм от наружной поверхности. Уточните фактический посадочный размер и обработку кромки перед резкой.');
 }
 if(Bell29.any(p))for(const a of cutTubes28(p).filter(Bell29.on)){
   const q={...a,t:p.t},ro=Bell29.outside(q),ri=Bell29.inside(q),f=v=>fmt(v,2);
   const stock=(t,r)=>Tube29.text(t,f,2*r+6);
   add('Раструбы · труба №'+a.id);
   para('Размеры в мм. Продольный разрез по ширине горла. Слева наружный конец. Справа полость корпуса.',teal);
   row(BellUI29.sketch(q).replace('<svg ','<svg x="68" y="'+y+'" width="904" height="300" color="#273f52" data-bell29="'+a.id+'" '));
   y+=325;
   section('Проход и профиль');
   para('L '+f(q.pl)+' от наружной плоскости панели. Прямой участок '+f(q.pl-ro-ri)+'. Полная длина уже включает оба раструба.',ink);
   para('Горло '+Tube29.text(q,f)+'. Наружное устье '+Tube29.text(Bell29.mouth(q),f)+' при R '+f(ro)+'. Внутреннее устье '+Tube29.text(Bell29.mouth(q,true),f)+' при R '+f(ri)+'.',ink);
   para('Четверть окружности касательна к горлу и плоскости устья. От горла к торцу на расстоянии x в пределах R каждая полуось возрастает на R − √(R² − x²). При R = 0 торец прямой.');
   section('Заготовки и посадка');
   para('Монтажный вырез '+Bell29.text(q,f)+' по наружной втулке без припуска. Толщина панели '+f(q.t)+'. Внешние оси прямой части '+stock(q,0)+'.',ink);
   if(ro)para('Наружная втулка '+stock(q,ro)+' длиной '+f(Math.max(ro,p.t))+'. Расточка со стороны фасада втулки на глубину '+f(ro)+'.');
   if(ri)para('Внутренняя втулка '+stock(q,ri)+' длиной '+f(ri)+'. Установите со стороны полости до окончательной сборки короба.');
   para('Кромка 3 мм на осях. Пунктир — заготовка для расчёта вычета и зазоров. Плавный наружный контур условный. Сверьте посадку и вычет по реальной детали.');
   para('Для сверления используйте размеры разметки на панели. Для окончательной проверки настройки измерьте импеданс готового корпуса.',teal)
 }
 if(hasTwin21(p)&&!p.contour29&&!shape29.active(p)){
   for(const blank of FrameSheets29.panels(p)){
   section('Центры динамиков · '+(blank.face==='front'?'фасад':PR25.names[blank.face]));
   para(blank.note);
   para('X от левой кромки детали, Y от верхней. Вырез Ø '+fmt(p.cut,2)+' мм. Фланец Ø '+fmt(p.diam,2)+' мм.');
   const centres=FrameSheets29.points(p,blank);
   for(let j=0;j<centres.length;j+=2)para(centres.slice(j,j+2).map((u,k)=>'№ '+u.n+'   X '+fmt(u.x,2)+' мм   Y '+fmt(u.y,2)+' мм').join('          /          '));
   }
 }
 FrameSheets29.page(p,{add,para,row,text,section,setY:v=>{y=v}});
 add('Карта распила');
 content($('map20'));
 return pages.map((pg,i)=>{
  const mark='Лист '+(i+1)+' / '+pages.length;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="'+esc(pg.title+' · '+mark)+'">'+
   rect(0,0,width,height,'#fff')+rect(40,37,8,31,teal)+text(60,61,'IRIS',25,ink,700)+text(133,60,pg.title,20,teal,700)+text(998,60,name[0]+(name.length>1?'…':''),17,ink,700,'end')+rect(40,81,960,1.2,line)+pg.body+
