const Dock26=(()=>{
 const names={front:'Фасад',back:'Задняя стенка',left:'Левая стенка',right:'Правая стенка',top:'Крышка',bottom:'Дно'};
 const active=q=>!!(q.vent&&!q.fold&&!q.horn&&!q.bp22&&q.portWall26&&q.portWall26!=='front');
 const side=q=>active(q)&&(q.portWall26==='left'||q.portWall26==='right');
 const flat=q=>active(q)&&(q.portWall26==='top'||q.portWall26==='bottom');
 const width=q=>side(q)?q.d:q.w,height=q=>flat(q)?q.d:q.h,length=q=>flat(q)?q.h:side(q)?q.w:q.d;
 const eligible=q=>Elbow29.on(q)?!q.shape29&&!q.fold&&!q.horn&&!q.bp22&&Elbow29.valid(q):flat(q)?!q.slot&&!q.shape29:q.slot?!q.floor&&!q.bend&&!q.side22&&!q.rib&&!q.fins18?.length:true;
 const elbowWarning='Для Г-порта нужен прямоугольный корпус и две соседние стенки.';
 const warning='Для переноса через ребро выберите Г-порт, трубу или свободную щель без перегородок.';
 const u=q=>q.slot?q.sw+2*q.t:Bell29.width(q), v=q=>q.slot?q.sh+2*q.t:Bell29.width(q,true);
 const pos=(q,z=0,x=q.px,y=q.py)=>PR25.pos(q,{face:q.portWall26||'front',u:x,v:y},-z);
 function box(q,extra=0){
  const a=pos(q,q.t,q.px-u(q)/2,q.py-v(q)/2),b=pos(q,q.pl+extra,q.px+u(q)/2,q.py+v(q)/2);
  return [...a.map((x,i)=>Math.min(x,b[i])),...a.map((x,i)=>Math.max(x,b[i]))]
 }
 function gap(q){
  if(!q.slot&&(q.contour29||Tube29.oval(q)||Bell29.on(q)))return driverGap28(q,q);
  const [x0,y0,z0,x1,y1,z1]=box(q);
  const gapOne=d=>{
   if(q.contour29)return Frame29.block(q,d,(x0+x1)/2,(y0+y1)/2,x1-x0,y1-y0,z0,z1);
   const dx=Math.max(x0-d.x,0,d.x-x1),dy=Math.max(y0-d.y,0,d.y-y1);
   const r=(q.cut||q.diam)/2;
   const dr=q.slot||side(q)?Math.hypot(dx,dy)-r:Math.hypot(q.px-d.x,q.py-d.y)-u(q)/2-r;
   const dz=z0-q.depth;
   return dr>0&&dz>0?Math.hypot(dr,dz):Math.max(dr,dz)
  };
  return Drivers29.clearance(q,gapOne)
 }
 const clamp=(a,b,c)=>Math.min(c,Math.max(a,b));
 function fit(q,resize){
  if(!eligible(q))return null;
  const w=width(q),h=height(q),t=q.t,D=length(q);
  if(resize){
   if(q.slot){q.sw=clamp(q.sw,5,Math.min(w-4*t,2000));q.sh=clamp(q.sh,5,Math.min(h-4*t,2000));if(Math.min(q.sh,q.sw)<5)return null}
   else if(!Tube29.fit(q,w-2*t-6,h-2*t-6))return null;
   q.pl=clamp(q.pl,t,D-t);
  }
  const x=q.slot?t+u(q)/2:Bell29.margin(q,t),y=q.slot?t+v(q)/2:Bell29.margin(q,t,true);
  if(w<2*x||h<2*y)return null;
  if(resize){q.px=clamp(q.px,x,w-x);q.py=clamp(q.py,y,h-y)}
  return q
 }
 function bounds(q){if(Elbow29.on(q))return Elbow29.valid(q)&&Elbow29.frame(q).sw>=5;if(Tube29.oval(q)||Bell29.on(q))return Math.min(q.px,width(q)-q.px)>=Bell29.margin(q,q.t)-1e-6&&Math.min(q.py,height(q)-q.py)>=Bell29.margin(q,q.t,true)-1e-6;return Math.min(q.px,width(q)-q.px)-u(q)/2>=q.t-1e-6&&Math.min(q.py,height(q)-q.py)-v(q)/2>=q.t-1e-6}
 return {names,active,side,flat,width,height,length,eligible,warning,elbowWarning,pos,box,gap,u,v,fit,bounds}
})();
