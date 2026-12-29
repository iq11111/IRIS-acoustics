// The wall viewport and the selector refer to the same physical planes.
const Surface29=(()=>{
 const T=(ru,en)=>document.documentElement.lang==='en'?en:ru;
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const names=solidTools18().catalog;
 const title=q=>names[q.shape29.kind]||T('Профиль','Profile');
 const inspect=PanelDomain29.inspect;
 function draw(info,g,P,eye,scale,heat,poly,id){
   const {a,m,mesh,panels}=info;
   const hits=[];
   if(mesh){
     const pts=m.verts.map(v=>[...P(...v),dot(v,eye)*scale]);
     shape29.raster(g,pts,a.m.f,true,true,'dark',m.verts)
   }
   for(const f of panels){
     const facing=dot(f.face.n,eye);
     if(facing<=1e-6)continue;
     const pts=f.pts.map(v=>P(...v)),c=Math.round(62+facing*34);
     poly(pts,'rgb('+c+','+(c+19)+','+(c+31)+')','#a9c2ce',.9);
     hits.push({f,corners:pts,facing});
     if(f.polygon){
       const {width:w,height:h}=f;
       const O=P(...f.point(0,0)),U=sub(P(...f.point(1,0)),O),V=sub(P(...f.point(0,1)),O);
       g.save();g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();g.clip();
       g.transform(...U,...V,...O);
       // The texture grid spans a bounding box, but the field belongs only
       // to the meshed material between the supports and the free cut edges.
       const rim=new Path2D();
       for(const [x,y] of f.polygon)rim.lineTo(x,y);
       rim.closePath();
       const openings=[];
       for(const hole of f.holes){
         const shape=PanelDomain29.path(hole);
         if(!(shape.w>0&&shape.h>0))continue;
         const path=new Path2D(Frame29.path(shape));
         const matrix=new DOMMatrix().translate(hole.x,hole.y).rotate(hole.angle||0);
         const site=new Path2D();site.addPath(path,matrix);
         openings.push(site)
       }
       const tex=heat(f);
       if(tex){
         g.save();g.clip(rim);
         const area=new Path2D(rim);
         for(const path of openings)area.addPath(path);
         g.clip(area,'evenodd');g.drawImage(tex,0,0,w,h);
         g.restore();
         g.strokeStyle='#96c2d180';g.lineWidth=.7/scale;g.stroke(rim)
       }
       for(const path of openings){
         g.fillStyle='#101e2a';g.fill(path);g.lineWidth=1.3/scale;g.strokeStyle='#c9e6ef';g.stroke(path)
       }
       g.restore()
     }
     poly(pts,null,id===f.id?'#ffb548':'#a9c2ce',id===f.id?2.3:.8)
   }
   return hits
 }
 function pick(hits,[x,y]){
   for(let k=hits.length-1;k>=0;k--){
     const m=hits[k];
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
 function hint(){
   return T('Оценка пикового прогиба при равномерном пиковом давлении. Шарнирные края, свободные вырезы. Прямоугольники рассчитаны методом Ритца, другие плоские детали — треугольными элементами DKT. Масса и реакция корзины, стыки, рёбра и изгиб оболочки не учтены. Проверяйте тонкие участки и пики резонанса измерением.',
     'Estimated peak deflection under uniform peak pressure. Simply supported perimeter and free cutouts. Ritz on rectangles, triangular DKT elements on other flat plates. Driver mass, basket reaction, joints, ribs and shell bending are excluded. Verify narrow ligaments and resonant peaks by measurement.')
 }
 const detail=why=>{
   if(why==='mount')return T('Не найдена стенка установки. Проверьте положение головки и порта.','Mounting panel missing. Check the driver and port position.');
   if(why==='sliver')return T('Пролёт не превышает толщину. Модель тонкой пластины неприменима.','Span does not exceed thickness. Thin-plate theory is inapplicable.');
   if(why==='cutout')return T('Проверьте размеры, зазор и положение выреза.','Check cutout dimensions, clearance and position.');
   if(why==='ribs')return T('Для рёбер этой формы нет модели.','No rib model for this shape.');
   if(why==='outline')return T('Не удалось определить плоскую опору.','A planar support could not be identified.');
   if(why==='material')return T('Проверьте толщину и свойства материала.','Check thickness and material properties.');
   if(why==='complexity')return T('Слишком сложная сетка.','Mesh exceeds the solver limits.');
   return T('Нет устойчивого решения. Проверьте контур, частоту и потери.','No stable solution. Check the contour, frequency and losses.')
 };
 function switchUI(use){
   for(const id of ['wallBare','wallFlex13'])$(id).hidden=use;
   $('wallStudio').classList.toggle('surface29',use);
   $('wall3d').setAttribute('aria-label',use?T('Грани текущей формы. Вращайте корпус или выберите панель.','Actual cabinet faces. Rotate or select a panel.'):T('Карта пикового прогиба стенок. Выберите стенку, затем проведите линию ребра','Peak wall deflection. Pick a wall to add a rib.'));
   const sections=Array.from($('wallPanel').children).filter(el=>el.classList.contains('wallSection'));
   for(const el of sections.slice(0,2))el.hidden=use;
   if(!use){
     $('surfaceList29')?.remove();$('wallFace').disabled=false;
     $('wall3d').removeAttribute('data-profile');$('wall3d').removeAttribute('data-facets');
     for(const key of ['panels','solved','shells','pending','current'])delete $('wall3d').dataset[key];
     cache=null;selected='';lastKind=''
   }
 }
 function schedulePanels(data){
   if(data.busy||!data.pending)return;
   data.busy=true;
   requestAnimationFrame(()=>{
     data.busy=false;
     if(cache!==data||p!==data.q||freq!==data.at||sheet!=='walls'||!shape29.active(p))return;
     const start=performance.now();
     while(data.pending&&performance.now()-start<30){
       const chosen=data.panels.find(f=>f.pending&&f.id===selected)||data.panels.find(f=>f.pending);
       PanelDomain29.solve(chosen,data.q,data.at);
       chosen.pending=false;data.pending--
     }
     if(!data.pending||performance.now()-data.progress>220){
       data.progress=performance.now();
       cache=PanelDomain29.finish(data);update()
     }else schedulePanels(data)
   })
 }
 function update(){
   switchUI(true);
   const st=wallState;
   if(cache?.q!==p||cache?.at!==freq){
     cache=inspect(p,freq,false);
     if(cache){
       const bulk=cache.panels.length>14;
       cache.pending=0;cache.progress=performance.now();
       for(const f of cache.panels){
         if(bulk&&!f.rectangular&&!f.reason){f.pending=true;cache.pending++}
         else PanelDomain29.solve(f,p,freq)
       }
       cache=PanelDomain29.finish(cache)
     }
   }
   const canvas=$('wall3d');
   if(!cache){
     $('surfaceList29')?.remove();
     delete canvas.dataset.profile;
     for(const key of ['panels','solved','shells','pending','current','facets'])delete canvas.dataset[key];
     $('wallFoot').textContent=T('Проверьте геометрию корпуса.','Check cabinet geometry.');
     for(const id of ['wallOverlay','wallLegend','wallCaution'])$(id).textContent='';
     $('wallFace').disabled=true;
     wallView.update(p,[],{showRibs:false,bg:'#223240'});return
   }
   schedulePanels(cache);
   const {panels,mapped,scale,m,pending,mesh}=cache;
   if(lastKind!==p.shape29.kind){lastKind=p.shape29.kind;selected=''}
   const current=panels.find(x=>x.id===selected)||panels.find(f=>f.id==='front')||mapped[0]||panels[0];
   selected=current?.id||'';
   st.draw=false;st.selected=-1;
   const signal=result&&Number.isFinite(result.rows[0]?.wallPa)?valueAt(result,'wallPa'):null;
   const auto=Number.isFinite(signal)&&signal>=0,pa=auto&&st.auto?signal:st.pa;
   $('wallAuto').disabled=!auto;$('wallAuto').checked=auto&&st.auto;$('wallPa').disabled=$('wallAuto').checked;
   const set=(id,v)=>{if(document.activeElement!==$(id))$(id).value=v};
   set('wallPa',+pa.toFixed(3));for(const k of ['elastic','density','eta','nu'])set('wm_'+k,p[k]);
   $('wallCaution').textContent=hint();
   const label=title(p),none=T('Без расчёта','Not solved');
   Object.assign(canvas.dataset,{profile:p.shape29.kind,facets:m.faces.length,panels:panels.length,
     solved:mapped.length,shells:+mesh,pending,current:selected});
   $('wallFace').disabled=!current;
   let list=$('surfaceList29');
   if(!list){list=document.createElement('section');list.id='surfaceList29';$('wallPanel').prepend(list)}
   const unit=T(' мкм',' µm'),hz=T(' Гц',' Hz');
   const name=f=>document.documentElement.lang==='en'?({front:'Front',back:'Rear',left:'Left',right:'Right',top:'Top',bottom:'Bottom'})[f.id]||'Face '+(panels.indexOf(f)+1):f.name;
   const text=f=>f.pending?T('Расчёт…','Solving…'):f.response?displayAmp(f.response.peak*pa)+unit+' · '+fmt(f.response.hz)+hz:none;
   const size=f=>!f.area?'—':f.rectangular?fmt(f.width,1)+' × '+fmt(f.height,1)+T(' мм',' mm'):fmt(f.area/100,1)+T(' см²',' cm²');
   const method=f=>f.pending?'pending':!f.response?'unsupported':f.rectangular?'Ritz':'DKT';
   const warning=f=>f.thick&&f.response?
     T(' · Оценка без сдвига, пролёт ',' · Shear neglected, span ')+fmt(f.span/p.t,1)+T(' толщ.',' × thickness'):'';
   const note=f=>f.response?method(f)+(f.response.triangles?' · '+f.response.triangles+T(' треуг.',' triangles'):'')+
     T(' · Вырезы ',' · Cutouts ')+f.holes.length+warning(f):f.reason?detail(f.reason):text(f);
   const focus=list.querySelector(':focus')?.dataset.sf;
   list.innerHTML='<h3>'+esc(label)+'</h3><p>'+T('Пиковый прогиб','Peak deflection')+' · '+fmt(freq,1)+hz+
     T(' · Первая мода',' · First mode')+'</p>'+
      '<p>'+T('Плоские панели','Flat plates')+' · '+mapped.length+' / '+panels.length+
      (pending?T(' · расчёт…',' · solving…'):'')+'</p>'+
      (mapped.some(f=>f.thick)?'<p class="slender29">'+T('† Пролёт меньше 15 толщин. Поперечный сдвиг может влиять на прогиб и частоту.','† Span below 15 thicknesses. Transverse shear can affect deflection and frequency.')+'</p>':'')+
      (mesh?'<p class="shell29">'+T('Оболочка · без расчёта изгиба. Карты доступны на плоских деталях.','Shell · bending not solved. Maps apply to flat parts.')+'</p>':'')+
      (mapped.length+pending<panels.length?'<p>'+T('Серая панель · прогиб неизвестен. Выберите её для пояснения.','Grey panel · unknown deflection. Select it for details.')+'</p>':'')+
      panels.map((f,i)=>'<button type="button" class="sf29" data-sf="'+i+'" data-panel="'+esc(f.id)+'" data-status="'+method(f)+'" title="'+esc(note(f))+'" aria-pressed="'+(f===current)+'"><span><b>'+esc(name(f))+(f.thick&&f.response?' †':'')+'</b><small>'+size(f)+'</small></span><span>'+text(f)+'</span></button>').join('');
   for(const el of list.querySelectorAll('button'))el.onclick=()=>{
     select(panels[+el.dataset.sf].id);focusPanel()
   };
   if(focus!=null)list.querySelector('[data-sf="'+focus+'"]')?.focus({preventScroll:true});
   const fit=shape29.calc(p).bounds?.span||[p.w,p.h,p.d];
   $('wallOverlay').innerHTML='<small>'+esc(label)+' · '+fmt(pa,pa<1?3:1)+T(' Па',' Pa')+'</small><b>'+fit.map(x=>fmt(x,1)).join(' × ')+T(' мм',' mm')+'</b>';
   $('wallLegend').innerHTML=pending?'<span>'+T('Расчёт панелей','Solving plates')+' · '+(panels.length-pending)+' / '+panels.length+'</span>':
     !mapped.length?'<span>'+none+'</span>':!pa?'<span>'+T('Нагрузка 0 Па','Zero pressure')+'</span>':
     '<span>0</span><i></i><span>'+displayAmp(scale*pa)+unit+'</span>';
   $('wallFoot').textContent=current?[name(current),size(current),text(current),...current.pending?[]:[note(current)]].join(' · '):T('Нет плоских панелей для расчёта','No planar panels to solve');
   wallView.update(p,[],{surface:{draw,pick,cache},bg:isDark12()?'#223240':'#eaf0ee',scale,zero:!pa,face:selected,showRibs:false})
 }
 function focusPanel(){
   const f=cache?.panels.find(x=>x.id===selected);
   if(f)wallView.normal(f.face.n)
 }
 return {update,switchUI,focusPanel,select,hint,inspect}
})();
