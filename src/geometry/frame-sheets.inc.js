// A single panel basis is shared by the stock plan, centre table and
// detail sheets. Lay out the unrotated panel first. A possible 90° stock
// rotation then acts on the whole part, including all pilot holes.
const FrameSheets29=(()=>{
 const F=Frame29,T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const names={front:'Фасад',back:'Задняя стенка',left:'Левая боковина',right:'Правая боковина',top:'Крышка',bottom:'Дно',bp:'Перегородка БП'};
 const desc=s=>FrameEditor29.label(s)+' '+FrameEditor29.sizes(s);
 function panel(q){
   if(q.bp22){
     const {Z,H}=bp22Layout(q);
     return {face:'bp',x:Z/2,y:H/2,w:Z,h:H,note:T('Со стороны диффузора. X от переднего края, Y сверху.','From the cone side. X from the front edge, Y from the top.')}
   }
   return dw29Panel(q)
 }
 function panels(q){
   if(!Drivers29.distributed(q))return [panel(q)];
   return [...new Set(Drivers29.all(q).map(Drivers29.face))].map(f=>dw29Panel(Drivers29.local(q,Drivers29.onFace(q,f)[0])))
 }
 function points(q,a){
   if(q.bp22||q.fold)return [{x:a.x,y:a.y,n:1}];
   return Drivers29.all(q).flatMap((d,i)=>DW29.key(d)===a.face?[{x:d.x-a.dx,y:d.y-a.dy,n:i+1}]:[])
 }
 function rows(q,raw,marked=false){
   if(!q.contour29&&!hasTwin21(q)&&!DW29.any(q)&&!Bell29.any(q)&&!marked||isElbow(q)||q.bp22||shape29.active(q))return raw;
   const split={'Фасад и задняя':['front','back'],'Верх и дно':['top','bottom'],'Боковины':['left','right']};
   return raw.flatMap(row=>row[1]===2&&split[row[0]]?split[row[0]].map(key=>[names[key],1,...row.slice(2)]):[row])
 }
 const marks=F.mountedMarks;
 function stock(q,a,sw,fill,marked=false){
   const mouth=QwFrontR3.has(q)&&a.name===names.front?QwFrontR3.aperture(q):null;
   if(!mouth&&!q.contour29&&!hasTwin21(q)&&!DW29.any(q)&&!Bell29.any(q)&&!marked||isElbow(q)||shape29.active(q))return '';
   // A tube or passive unit can be on a different blank from the
   // driven unit. Match its own board and keep its local datum when
   // the sheet optimiser turns that board by a quarter turn.
   const mounts=panels(q),driver=mounts.find(v=>(DW29.side(q)?v.name:names[v.face])===a.name);
   const aperture=q.vent&&q.slot&&!q.fold&&!q.horn&&!q.bp22?
     dw29Panel({...q,twin21:null,driverWall29:q.portWall26||'front',x:q.px,y:q.py}):null;
   const pipes=q.vent&&!q.slot&&!q.fold&&!q.horn&&!q.bp22?cutTubes28(q):[];
   const passive=q.activePR25?sheetPR25(q):[];
   const u=driver||[...pipes,...passive,aperture].find(v=>v&&names[v.face]===a.name)||
     (mouth?{face:'front',w:q.w,h:q.h}:null);
   if(!u)return '';
   if(Math.abs(u.w-a.x)>.001||Math.abs(u.h-a.y)>.001)return '';
   const r=Math.abs(a.w-a.x)>1e-7,pen=sw/1450,size=Math.min(sw/31,Math.min(a.x,a.y)*.54);
   const key=u===driver?'data-frame-stock':'data-bore-stock29';
   let svg='<g '+key+'="'+u.face+'" transform="translate('+a.left+' '+a.top+')'+(r?' translate('+a.w+' 0) rotate(90)':'')+'">'+
     '<title>№ '+a.idx+' · '+esc(a.name)+' · '+n18(u.w,2)+' × '+n18(u.h,2)+' мм</title>'+
     '<rect width="'+a.x+'" height="'+a.y+'" stroke="#eef8fa" stroke-width="'+pen+'" fill="'+fill+'"/>';
   if(mouth)svg+='<rect data-qw-mouth-stock="front" x="'+mouth.lo+'" y="'+q.t+'" width="'+mouth.w+'" height="'+mouth.h+'" stroke="#193745" stroke-width="'+pen+'" fill="#e1e9ed"/>';
   if(u===driver)for(const [i,d] of points(q,u).entries()){
     if(q.contour29)svg+=marks(q,d.x,d.y,1,Math.min(1.6,pen),'#e1e9ed');
     else if(q.cut>0)svg+='<circle data-head-stock29="'+d.n+'" cx="'+d.x+'" cy="'+d.y+'" r="'+(q.cut/2)+'" fill="#e1e9ed" stroke="#154456" stroke-width="'+pen+'"/>';
   }
   for(const z of pipes)if(z.face===u.face)
    svg+='<ellipse data-pipe-stock29="'+z.id+'" cx="'+z.U+'" cy="'+z.V+'" rx="'+(Bell29.bore(z)/2)+'" ry="'+(Bell29.bore(z,true)/2)+'" stroke="#193745" stroke-width="'+pen+'" fill="#e1e9ed"/>';
   for(const plate of passive)if(plate.face===u.face)for(const h of plate.holes)
    svg+='<circle data-radiator-stock29="'+h.n+'" cx="'+h.u+'" cy="'+h.v+'" r="'+(q.pr25.cut/2)+'" stroke="#193745" stroke-width="'+pen+'" fill="#c4e0e0"/>';
   if(aperture&&u.face===aperture.face){
     svg+='<rect data-slot-stock29="'+u.face+'" x="'+(aperture.x-q.sw/2)+'" y="'+(aperture.y-q.sh/2)+'" width="'+q.sw+'" height="'+q.sh+'" stroke="#193745" stroke-width="'+pen+'" fill="#c4e0e0"/>'
   }
   return svg+'<text fill="white" stroke="#193745" paint-order="stroke" stroke-width="'+size*.08+'" text-anchor="middle" dominant-baseline="middle" x="'+a.x/2+'" y="'+a.y/2+'" font-size="'+size+'">'+a.idx+'</text></g>'
 }
 function issue(q){
   if(!q.contour29)return '';
   if(DW29.side(q)&&DW29.problem(q))return DW29.problem(q);
   const e=Frame29.reference(q)||Frame29.problem(q.contour29);
   if(e)return e;
   if(q.mount==='flush'&&q.flange>=q.t)return T('Выборка проходит насквозь.','Recess breaches the baffle.');
   for(let i=0;i<q.stiffeners.length;i++){
     const msg=ribProblem(q,i);if(msg)return T('Ребро №','Brace #')+(i+1)+' · '+msg
   }
   if(q.bp22)return bp22Fault(q);
   const board=F.divider(q);if(board)return board;
   if(shape29.active(q))return shape29.cuttingError(q);
   const [w,h,d]=DW29.dim(q);
   if(!isPair(q)||q.isoLayout22!=='back'){
    if(q.depth+Math.max(0,q.ventMin||0)>=d-q.t)return T('Недостаточно глубины за магнитом.','Insufficient clearance behind the motor.')
   }
   for(const u of panels(q))for(const a of points(q,u)){
    const [w,h]=PR25.dims(q,u.face);
    if(F.edge(q,w,h,{x:a.x+u.dx,y:a.y+u.dy})<-.00001)return T('Контур или крепёж пересекает кромку.','The frame or bolts cross a panel edge.');
    const [x,y]=F.ext(q.contour29.frame,q.contour29.angle);
    if(Math.min(a.x-x,u.w-a.x-x,a.y-y,u.h-a.y-y)<-.00001)return T('Фланец выходит за пределы детали.','The frame overhangs the part.')
   }
   if(isPair(q)&&Isobaric29.issue(q))return Isobaric29.issue(q);
   if(q.activePR25&&PR25.fault(q))return PR25.fault(q);
   if(q.activePR25&&PR25.buried(q))return T('Внутри пересекаются зоны динамика и пассивных излучателей.','The driver or passive radiator clearance envelopes intersect inside the box.');
   if(hasTwin21(q)&&twinProblem21(q))return twinProblem21(q);
   if(q.vent&&!q.slot&&portProblem20(q))return portProblem20(q);
   if(q.vent&&clearance(q)<-1e-6)return T('Динамик пересекает порт.','Driver and port intersect.');
   return ''
 }
 function facetPanel(q){
   if(shape29.cuttingError(q))return null;
   if(shape29.segmented29(q)){
     const f=shape29.segmentPlan(q).parts.find(f=>f.holes.some(h=>h.shape));
     if(!f)return null;
     const holes=f.holes.filter(h=>h.shape);
     return {name:f.name+' · № '+f.id,w:f.w,h:f.hgt,outline:f.outer.map(e=>[e.x,e.y]),
       coords:holes.map(g=>({x:g.x,y:g.y})),shape:holes[0].shape,
       note:T('Как на шаблоне детали. X вправо и Y вниз от левого верхнего угла заготовки.','Same as the part template. X right and Y down from the top left of the blank.')}
   }
   const sec=shape29.calc(q)?.sec;if(!sec)return null;
   const {faces}=shape29.cutGeometry29(q,sec);
   const f=[...faces.values()].find(f=>f.holes.some(g=>g.shape));if(!f)return null;
   const holes=f.holes.filter(g=>g.shape);
   return {name:f.name,w:f.w,h:f.h,outline:f.profile,coords:holes.map(g=>({x:g.u,y:g.v})),shape:holes[0].shape,
     note:T('Как на чертеже, U вправо и V вниз. Направление осей указано в ведомости деталей.','As on the panel drawing, U right and V down. See the cut list for axes.')}
 }
 function page(q,tools){
   if(!q.contour29)return;
   if(shape29.active(q))return detail(q,tools,facetPanel(q));
   for(const a of panels(q))detail(q,tools,a)
 }
 function detail(q,{add,para,section,row,text,setY},a){
   const shaped=shape29.active(q);
   if(!a)return;
   const c=a.shape||q.contour29,coords=a.coords||points(q,a);
   const scale=Math.min(872/a.w,475/a.h),left=(1040-a.w*scale)/2,top=142;
   const tip=T('Пунктир — контур фланца, не вырезать.','Dashed frame for reference only.');
   add(T('Сверление и вырез динамика','Driver cutout and drilling'));
   row(text(44,118,(a.name||names[a.face])+'    '+fmt(a.w,2)+' × '+fmt(a.h,2)+' '+T('мм','mm'),18,'#086965',700));
   if(a.outline)row('<g data-frame-panel="profile"><polygon points="'+a.outline.map(([x,y])=>(left+x*scale)+','+(top+y*scale)).join(' ')+'" stroke="#203f51" stroke-width="1.35" fill="#f2f6f8"/>');
   else row('<g data-frame-panel="'+a.face+'"><rect x="'+left+'" y="'+top+'" width="'+(a.w*scale)+'" height="'+(a.h*scale)+'" stroke="#203f51" stroke-width="1.35" fill="#f2f6f8"/>');
   for(const d of coords){
    const x=left+d.x*scale,y=top+d.y*scale;
    row(marks({...q,contour29:c},x,y,scale,Math.min(1.3,.8*scale),'#fff'));
    row('<path d="M'+left+' '+y+'H'+x+'V'+top+'" fill="none" stroke="#8296a0" stroke-dasharray="5 3"/>')
   }
   row('</g>');setY(top+a.h*scale+15);
   const err=issue(q);
   if(err)para(T('Стоп. ','Stop. ')+err,'#ad1f18');
   para(a.note+' '+T('Только разметка динамика. Сверьте остальные отверстия по видам. Все размеры в мм.','Driver only. Refer to the other views for additional holes. All dimensions in mm.'));
   para(T('Вырез · ','Bore · ')+desc(c.cut)+'      '+T('Фланец · ','Frame · ')+desc(c.frame)+'      '+T('Поворот · ','Rotation · ')+fmt(c.angle,3)+'°','#086965');
   para(q.mount==='flush'?T('Зелёный контур — выборка на ','Green outline — recess ')+fmt(q.flange,2)+' '+T('мм.','mm.'):tip);
   const holes=F.bolts(c,true);
   for(const [i,d] of coords.entries()){
    section(T('Центр ','Centre ')+(d.n??i+1)+'    X '+fmt(d.x,2)+'    Y '+fmt(d.y,2)+'      '+T('Крепёж ','Bolts ')+c.bolts.count+' × Ø'+fmt(c.bolts.dia,2));
    for(let j=0;j<holes.length;j+=3)para(holes.slice(j,j+3).map(([x,y],k)=>'№ '+(j+k+1)+'     X '+fmt(d.x+x,2)+'     Y '+fmt(d.y+y,2)).join('        /        '))
   }
   if(shaped)return para(T('Ориентируйте шаблон по чертежу этой детали. Для зеркальной грани сверяйте координаты каждого отверстия.','Align the template to its panel drawing. For a mirrored face verify each drill position.'));
   para(T('Координаты от угла детали с учётом поворота динамика. Печатайте отдельный SVG 1:1 из окна «Форма динамика». Проверьте контрольные 100 мм, допуск посадки и крепёж.','Coordinates from the panel corner include rotation. Print the separate 1:1 SVG from Driver shape. Check the 100 mm rule, seating tolerance and fasteners.'))
 }
 return {desc,panel,panels,points,rows,stock,marks,issue,page}
})();
