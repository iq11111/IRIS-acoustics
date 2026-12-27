// Adapter for the wall inspector. All surface coordinates come from the
// same model that owns the 3-D mounts and cut drawings. Only a genuinely
// rectangular inner support polygon is eligible for the existing plate solver.
const Surface29=(()=>{
 const T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const names=solidTools18().catalog;
 const title=q=>names[q.shape29.kind]||T('Профиль','Profile');
 const abs=Math.abs,eps=1e-5;
 function describe(q,frame,at){
   const {face,sx,sy}=frame;
   const uv=v=>{const [u,w]=frame.uv(v);return [u/sx,w/sy]};
   const points=(face.under||face.pts).map(uv);
   const bounds=[0,1].map(k=>[Math.min(...points.map(p=>p[k])),Math.max(...points.map(p=>p[k]))]);
   const [[x0,x1],[y0,y1]]=bounds,width=x1-x0,height=y1-y0;
   const point=(u,v)=>frame.point((u+x0)*sx,(v+y0)*sy);
   const holes=[];
   const push=(u,v,r,ry=r,c=null)=>{
     const x=u/sx-x0,y=v/sy-y0;
     holes.push(c?Frame29.opening(c,x,y):{x,y,r,ry})
   };
   const head=frame===shape29.mount(q);
   if(head)for(const d of Drivers29.all(q))push(d.x,d.y,q.cut/2,q.cut/2,q.contour29);
   if(q.vent&&frame===shape29.mount(q,true))push(q.px,q.py,Bell29.bore(q)/2,Bell29.bore(q,true)/2);
   const rectangular=points.length===4&&width>eps&&height>eps&&
     points.every(([u,v],i)=>{
       const [x,y]=points[(i+1)%4];
       return Math.min(abs(u-x0),abs(u-x1))<eps&&Math.min(abs(v-y0),abs(v-y1))<eps&&
         (abs(x-u)<eps&&abs(abs(y-v)-height)<eps||abs(y-v)<eps&&abs(abs(x-u)-width)<eps)
     })&&new Set(points.map(([u,v])=>Number(abs(u-x0)<eps)*2+Number(abs(v-y0)<eps))).size===4;
   const area=abs(points.reduce((sum,[x,y],i)=>{const [u,v]=points[(i+1)%points.length];return sum+x*v-y*u},0))/2;
   const supported=rectangular&&(!head||q.cut>0||q.contour29)&&holes.every(h=>h.x>=h.r-eps&&h.y>=h.ry-eps&&h.x+h.r<=width+eps&&h.y+h.ry<=height+eps);
   const response=supported?wallResponse(width,height,q.t,q,[],at,holes):null;
   return {id:frame.id,name:frame.name,face,width,height,point,holes,area,response,rectangular,pts:face.cover||face.pts}
 }
 function inspect(q,at){
   const a=shape29.calc(q),m=shape29.model(q);
   if(!a||!m)return null;
   const panels=m.frames.map(f=>describe(q,f,at));
   const byFace=new Map(panels.map(f=>[f.face,f]));
   const mapped=panels.filter(f=>f.response);
   const mesh=!a.cells&&(a.m.pad||!m.faces.length||['barrel','semi'].includes(a.kind));
   return {q,at,a,m,mesh,byFace,panels,mapped,scale:Math.max(1e-14,...mapped.map(x=>x.response.peak))}
 }
 function draw(info,g,P,eye,scale,heat,poly,id){
   const {a,m,q,mesh,byFace}=info;
   const hits=[];
   if(mesh){
     const pts=m.verts.map(v=>[...P(...v),dot(v,eye)*scale]);
     shape29.raster(g,pts,a.m.f,true,true,'dark',m.verts)
   }
   for(const side of m.faces){
     const facing=dot(side.n,eye);
     if(facing<=1e-6)continue;
     const f=byFace.get(side),pts=(side.cover||side.pts).map(v=>P(...v));
     const c=Math.round(62+facing*34);
     if(!mesh||f)poly(pts,'rgb('+c+','+(c+19)+','+(c+31)+')','#a9c2ce',.9);
     if(!f)continue;
     const {width:w,height:h}=f;
     const O=P(...f.point(0,0)),U=sub(P(...f.point(1,0)),O),V=sub(P(...f.point(0,1)),O);
     hits.push({f,corners:pts,facing});
     g.save();g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();g.clip();
     g.transform(...U,...V,...O);
     const tex=heat(f);if(tex)g.drawImage(tex,0,0,w,h);
     for(const hole of f.holes){
       if(!hole.outline&&!(hole.r>0))continue;
       g.save();g.translate(hole.x,hole.y);g.rotate((hole.angle||0)*Math.PI/180);
       const path=new Path2D(Frame29.path(hole.outline||Frame29.ellipse(2*hole.r,2*hole.ry)));
       g.fillStyle='#101e2a';g.fill(path);g.lineWidth=1.3/scale;g.strokeStyle='#c9e6ef';g.stroke(path);g.restore()
     }
     g.restore();
     poly(pts,null,id===f.id?'#ffb548':'#a9c2ce',id===f.id?2.3:.8);
   }
   return hits
 }
 function pick(hits,[x,y]){
   for(const m of hits){
     let yes=false;
     for(let i=0,j=m.corners.length-1;i<m.corners.length;j=i++){
       const [a,b]=m.corners[i],[c,d]=m.corners[j];
       if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes
     }
     if(yes)return {m,inside:true}
   }
   return null
 }
 let cache=null,selected='',lastKind='';
 function select(id){selected=id;refreshWalls()}
 const hint=()=>T('Цветом показана оценка прогиба отдельных прямоугольных панелей по их внутреннему контуру с вырезами. Нагрузка равномерная, края шарнирные. Серые грани и оболочки требуют отдельного расчёта. Рёбра прямоугольного ящика здесь не применяются.','Colour shows estimated deflection of rectangular panels using their inside spans and cutouts. Uniform load, simply supported edges. Grey faces and shells need a separate model. Box ribs do not apply here.');
 function switchUI(use){
   for(const id of ['wallBare','wallFlex13'])$(id).hidden=use;
   $('wallStudio').classList.toggle('surface29',use);
   $('wall3d').setAttribute('aria-label',use?T('Грани текущей формы. Вращайте корпус или выберите панель.','Actual cabinet faces. Rotate or select a panel.'):T('Карта пикового прогиба стенок. Выберите стенку, затем проведите линию ребра','Peak wall deflection. Pick a wall to add a rib.'));
   const sections=Array.from($('wallPanel').children).filter(el=>el.classList.contains('wallSection'));
   for(const el of sections.slice(0,2))el.hidden=use;
   if(!use){
     $('surfaceList29')?.remove();$('wallFace').disabled=false;
     $('wall3d').removeAttribute('data-profile');$('wall3d').removeAttribute('data-facets');
     cache=null;selected='';lastKind=''
   }
 }
 function update(){
   switchUI(true);
   const st=wallState;
   if(cache?.q!==p||cache?.at!==freq)cache=inspect(p,freq);
   if(!cache)return;
   const {panels,mapped,scale,m}=cache;
   if(lastKind!==p.shape29.kind){lastKind=p.shape29.kind;selected=''}
   const current=panels.find(x=>x.id===selected)||panels.find(f=>f.id==='front')||mapped[0]||panels[0];
   selected=current?.id||'';
   st.draw=false;st.selected=-1;
   const auto=result&&Number.isFinite(result.rows[0]?.wallPa);
   const pa=auto&&st.auto?valueAt(result,'wallPa'):st.pa;
   $('wallAuto').disabled=!auto;$('wallAuto').checked=!!auto&&st.auto;$('wallPa').disabled=$('wallAuto').checked;
   const set=(id,v)=>{if(document.activeElement!==$(id))$(id).value=v};
   set('wallPa',+pa.toFixed(3));for(const k of ['elastic','density','eta','nu'])set('wm_'+k,p[k]);
   $('wallCaution').textContent=hint();
   const label=title(p),none=T('Без расчёта','Not solved');
   $('wall3d').dataset.profile=p.shape29.kind;
   $('wall3d').dataset.facets=String(m.faces.length);
   $('wallFace').disabled=!current;
   let list=$('surfaceList29');
   if(!list){list=document.createElement('section');list.id='surfaceList29';$('wallPanel').prepend(list)}
   const unit=T(' мкм',' µm'),hz=T(' Гц',' Hz');
   const name=f=>document.documentElement.lang==='en'?({front:'Front',back:'Rear',left:'Left',right:'Right',top:'Top',bottom:'Bottom'})[f.id]||'Face '+(panels.indexOf(f)+1):f.name;
   const text=f=>f.response?displayAmp(f.response.peak*pa)+unit+' · '+fmt(f.response.hz)+' '+hz:none;
   const size=f=>f.rectangular?fmt(f.width,1)+' × '+fmt(f.height,1)+T(' мм',' mm'):fmt(f.area/100,1)+T(' см²',' cm²');
   const focus=list.querySelector(':focus')?.dataset.sf;
   list.innerHTML='<h3>'+esc(label)+'</h3><p>'+T('Расчёт отдельных панелей','Single-panel estimates')+' · '+fmt(freq,1)+hz+'</p>'+
      panels.map((f,i)=>'<button type="button" class="sf29" data-sf="'+i+'" aria-pressed="'+(f===current)+'"><span><b>'+esc(name(f))+'</b><small>'+size(f)+'</small></span><span>'+text(f)+'</span></button>').join('')+
      '<p>'+T('Прямоугольные панели с оценкой','Rectangular panels solved')+' · '+mapped.length+'. '+T('Серый цвет означает, что прогиб неизвестен.','Grey means deflection is unknown.')+'</p>';
   for(const el of list.querySelectorAll('button'))el.onclick=()=>{
     select(panels[+el.dataset.sf].id);focusPanel()
   };
   if(focus!=null)list.querySelector('[data-sf="'+focus+'"]')?.focus({preventScroll:true});
   const fit=shape29.calc(p).bounds?.span||[p.w,p.h,p.d];
   $('wallOverlay').innerHTML='<small>'+esc(label)+' · '+fmt(pa,1)+T(' Па',' Pa')+'</small><b>'+fit.map(x=>fmt(x,1)).join(' × ')+T(' мм',' mm')+'</b>';
   $('wallLegend').innerHTML=mapped.length?'<span>0</span><i></i><span>'+displayAmp(scale*pa)+unit+'</span>':'<span>'+T('Оболочка · только геометрия','Shell · geometry only')+'</span>';
   $('wallFoot').textContent=current?[name(current),size(current),text(current)].join(' · '):T('Нет плоских панелей для расчёта','No planar panels to solve');
   wallView.update(p,[],{surface:{draw,pick,cache},bg:isDark12()?'#223240':'#eaf0ee',scale,face:selected,showRibs:false})
 }
 function focusPanel(){
   const f=cache?.panels.find(x=>x.id===selected);
   if(f)wallView.normal(f.face.n)
 }
 return {update,switchUI,focusPanel,select,hint,inspect}
})();
