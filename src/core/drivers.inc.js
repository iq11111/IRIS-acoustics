// Identical radiators sharing a chamber. Dimensions and T/S on the
// project are always per head. The older two-unit record stays readable.
const Drivers29=(()=>{
 const active=q=>!!(q.twin21&&!q.horn&&!q.fold&&!q.bp22&&q.isobaric==='single');
 const count=q=>active(q)?2+(q.twin21.more?.length||0):1;
 // A missing face in legacy extra records means front, never the first head's face.
 const face=a=>a.driverWall29||'front';
 const xy=({x,y,driverWall29:f})=>({x,y,...(f&&f!=='front'?{driverWall29:f}:{})});
 const extra=q=>active(q)?[xy(q.twin21),...(q.twin21.more||[])]:[];
 const all=q=>[q,...extra(q)];
 const coords=q=>all(q).map(xy);
 const onFace=(q,f)=>all(q).filter(d=>face(d)===f);
 const distributed=q=>active(q)&&all(q).some(d=>face(d)!=='front');
 function clean(a){
   if(a==null)return null;
   const good=d=>d&&(d.driverWall29==null||['front','back','left','right','top','bottom'].includes(d.driverWall29))&&[d.x,d.y].every(v=>Number.isFinite(v)&&v>=0&&v<=3000);
   if(!good(a))throw Error('Проверьте положение динамиков и схему подключения.');
   const more=a.more===undefined?[]:a.more;
   if(!Array.isArray(more)||more.length>8||!more.every(good))throw Error('Проверьте координаты и количество динамиков (до 10).');
   try{ArrayProject.placements(a)}
   catch(e){
     if(e.code==='UNKNOWN_HEAD_FIELD')throw Error('Поддерживаются только одинаковые головки. / Only identical drivers are supported.');
     throw Error('Проверьте число одинаковых головок в каждой ветви. / Check the number of identical drivers per branch.')
   }
   return {...xy(a),wire:a.wire,...(more.length?{more:more.map(xy)}:{})}
 }
 function assign(q,pts,wire=q.twin21?.wire||'parallel'){
   if(!pts.length||pts.length>10)throw RangeError('Допустимо от 1 до 10 динамиков.');
   const more=pts.slice(2).map(xy);
   return {...q,...xy(pts[0]),driverWall29:face(pts[0]),twin21:pts.length===1?null:{...xy(pts[1]),wire,...(more.length?{more}:{})}}
 }
 function move(q,index,pos){
   const pts=coords(q);
   if(index<0||index>=pts.length)return q;
   pts[index]=xy({...pts[index],...pos});
   return assign(q,pts)
 }
 // Nominal load uses the same ratio as Re. This is not a power
 // calculation on the frequency-dependent motional impedance.
 function factor(q){
   if(active(q))return ArrayProject.wiring(count(q),q.twin21.wire).factor_ohm_ratio;
   return q.isobaric==='series'?2:q.isobaric==='parallel'?.5:1
 }
 function local(q,pos){return {...q,x:pos.x,y:pos.y,driverWall29:face(pos),twin21:null}}
 function clearance(q,fn){return Math.min(...all(q).map(h=>fn(h)))}
 const mixed=q=>typeof q?.twin21?.wire==='string'&&q.twin21.wire.startsWith('sp');
 function description(q){
   if(!mixed(q))return q.twin21.wire==='series'?'последовательно':'параллельно';
   const w=ArrayProject.wiring(count(q),q.twin21.wire);
   return w.series+'S × '+w.parallel+'P'
 }
 return {active,count,extra,mixed,description,all,face,onFace,distributed,coords,assign,move,clean,factor,local,clearance}
})();
