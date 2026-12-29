const Maze=(()=>{
 const rd=n=>Math.round(n*100)/100, bound=(x,a,b)=>Math.max(a,Math.min(x,b));
 function target(p){
  const bh=p.fold==='bh',a=p.sd*p.ratio,ratio=bh?1:p.flare==='narrow'?.85:p.flare==='wide'?1.15:1;
  return {length:p.speed*250/p.goal*ratio,inlet:bh?a*.5:p.flare==='narrow'?a*2:a,outlet:bh?a*2:p.flare==='wide'?2*a:a}
 }
 function structure(p){
  if(p.flare==='rogozhin-v1'){
    if(typeof Rogozhin3e==='undefined')throw RangeError('QW / missing rogozhin-v1 geometry');
    return Rogozhin3e.geometry(p)
  }
  const {w,h,d,t,walls}=p,W=w-2*t,H=h-2*t,D=d-2*t,n=walls.length;
  if(!n||n>7||W<=0||H<=0||D<=0)throw RangeError('Размеры не позволяют построить канал');
  const gaps=walls.map(a=>a.gap);
  if(walls.some(a=>!Number.isFinite(a.z)||!Number.isFinite(a.gap)||a.gap<10||a.gap>W-10))throw RangeError('Зазор выходит за пределы корпуса');
  if(walls.some((a,i)=>i>0&&a.gap+gaps[i-1]>W-5))throw RangeError('Соседние перегородки не перекрываются');
  let z=t;
  const lanes=Array.from({length:n+1},(_,i)=>{
   const end=i===n?d-t:walls[i].z-t/2;
   const width=end-z;
   if(width<9.999)throw RangeError('Нужно не менее 10 мм между панелями');
   const mid=(end+z)/2;z=end+t;
   return {width,mid,area:H*width/100}
  });
  const path=[{x:t,z:lanes[0].mid}],segs=[];
  function go(x,z,area,name){
   const prev=path.at(-1),len=Math.hypot(x-prev.x,z-prev.z);
   segs.push({len,area,name});path.push({x,z})
  }
  for(let i=0;i<n;i++){
   const x=i%2?t+gaps[i]/2:w-t-gaps[i]/2;
   go(x,lanes[i].mid,lanes[i].area,'Ход '+(i+1));
   go(x,lanes[i+1].mid,gaps[i]*H/100,'Поворот '+(i+1))
  }
  go(n%2?0:w,lanes[n].mid,lanes[n].area,'Выход');
  const gross=W*H*D/1e6,wood=walls.reduce((v,a)=>v+(W-a.gap)*H*t/1e6,0);
  const net=gross-wood-p.disp-p.brace;
  const segments=segs.map(s=>({...s})),first=segments[0],chamber=first.area*first.len/10000-p.disp-p.brace;
  if(p.fold==='bh')segments.shift();
  else first.area=chamber*10000/first.len;
  // Include side-panel outlet extension in path length only, not inside net volume.
  const length=segments.reduce((s,v)=>s+v.len,0);
  const tap=bound(p.x-t,.01,segs[0].len-.01);
  // The axis can pass through an end gap. In that case the first obstacle
  // is a later partition or the rear wall, not necessarily lane zero.
  const stop=walls.find((a,i)=>p.x>=(i%2?t+a.gap:t)&&p.x<=(i%2?w-t:w-t-a.gap));
  const clear=(stop?stop.z-t/2:d-t)-p.depth;
  return {net,gross,wood,chamber:p.fold==='bh'?chamber:0,segments,segs,length,path,lanes,mouth:{...path.at(-1),y:h/2},tap,clear};
 }
 function preset(p,count=3){
  const q={...p,vent:false,horn:false,walls:[]},bh=q.fold==='bh',t=q.t;
  q.h=rd(Math.max(q.h,2*t+q.diam+12));
  const H=q.h-2*t,{length,inlet,outlet}=target(q);
  const a=inlet*100/H,b=outlet*100/H;
  const widths=Array.from({length:count+1},(_,i)=>bh?(i===0?Math.max(q.depth-t+20,80):a*(b/a)**(i/count)):a+(b-a)*i/count);
  // Reserve the requested clearance and the area of the pole vent in
  // freshly generated layouts. Never silently stretch an existing project.
  const gap=Math.max(15,q.ventMin||0,(q.ventDia||0)/4);
  widths[0]=Math.max(Math.ceil((q.depth+gap+t/2)*100)/100-1.5*t,widths[0]);
  let z=t;
  for(let i=0;i<count;i++){
   z+=widths[i];
   q.walls.push({z:rd(z+t/2),gap:rd(bh?a*(b/a)**(i/count):(widths[i]+widths[i+1])/2)});
   z+=t
  }
  q.d=rd(z+widths[count]+t);
  q.w=rd(Math.max(q.diam+2*t+18,2*t+2*Math.max(...q.walls.map(a=>a.gap))+10,500));
  if(q.d>3000||q.w>3000||Math.min(...widths)<10)throw RangeError('Измените коэффициент сечения или высоту короба');
  const g=structure(q);
  q.w=rd(Math.max(q.w,q.w+(length-g.length)/(bh?count:count+1)));
  if(q.w>3000)throw RangeError('Увеличьте число перегородок или частоту');
  q.x=rd(bound(p.x,t+q.diam/2+4,q.w-t-q.diam/2-4));q.y=rd(q.h/2);
  return q
 }
 function bounds(p,i){
  const {walls:w,t}=p,W=p.w-2*t;
  return {min:i===0?t*1.5+10:w[i-1].z+t+10,max:i===w.length-1?p.d-t*1.5-10:w[i+1].z-t-10,gap:W-Math.max(10,(w[i-1]?.gap||0)+5,(w[i+1]?.gap||0)+5)}
 }
 return {target,structure,preset,bounds}
})();
