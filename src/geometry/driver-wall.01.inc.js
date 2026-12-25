
const DW29=(()=>{
 const key=q=>q.driverWall29||'front';
 const eligible=q=>!q.fold&&!q.horn&&!q.bp22&&!q.activePR25&&!q.ortho27&&!q.shape29&&!q.twin21&&(!q.isobaric||q.isobaric==='single')&&(!q.vent||!q.slot)&&!q.stiffeners?.length&&!q.foam20;
 const on=q=>!!q&&key(q)!=='front'&&eligible(q);
 const dim=q=>PR25.dims(q,on(q)?key(q):'front');
 const point=(q,z=0)=>PR25.pos(q,{face:key(q),u:q.x,v:q.y},-z);
 const axes=f=>PR25.dirs[f][0]?[2,1,0]:PR25.dirs[f][1]?[0,2,1]:[0,1,2];
 // Re-express a circular tube and the enclosure in coordinates of the driver panel.
 function local(q,v){
  const k=key(q),a=axes(k),[w,h,d]=dim(q);
  const convert=o=>{
   const face=o.portWall26||q.portWall26||'front',m=PR25.pos(q,{face,u:o.px,v:o.py});
   const i=a.indexOf(PR25.axis(face)),pt=a.map(j=>m[j]);
   if(PR25.dirs[k][a[2]]>0)pt[2]=d-pt[2];
   const f=[['left','right'],['top','bottom'],['front','back']][i][pt[i]>0?1:0];
   const [u,v]=axes(f);return {px:pt[u],py:pt[v],pd:o.pd,pl:o.pl,tubeId28:o.tubeId28,portWall26:f}
  };
  if(v)return convert(v);
  return {...q,w,h,d,driverWall29:'front',...(q.vent?convert(q):{}),ports20:q.ports20?.map(convert)||null}
 }
 const border=q=>q.t+Math.max(q.diam,q.cut||0)/2;
 function problem(q){
  const [w,h,d]=dim(q),r=border(q);
  if(w<2*r||h<2*r)return 'Головка не помещается на эту стенку. Увеличьте панель.';
  if(Math.min(q.x,q.y,w-q.x,h-q.y)<r-.01)return 'Сместите головку от кромки панели.';
  if(q.depth+q.t+Math.max(1,q.ventMin||0)>d)return 'Проверьте монтажную глубину и зазор за магнитом.';
  return q.vent?portProblem20(q):''
 }
 return {key,eligible,on,dim,local,point,axes,border,problem}
})();
