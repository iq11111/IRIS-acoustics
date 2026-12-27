const PR25=(()=>{
 const dirs={front:[0,0,-1],back:[0,0,1],right:[1,0,0],left:[-1,0,0],top:[0,-1,0],bottom:[0,1,0]};
 const names={front:'Фасад',back:'Задняя стенка',right:'Правая стенка',left:'Левая стенка',top:'Крышка',bottom:'Дно'};
 const lim=(v,a,b)=>Math.max(a,Math.min(v,b)),rnd=x=>Math.round(x*10)/10;
 function dims(p,k){
  const n=dirs[k];
  return n[2]?[p.w,p.h,p.d]:n[0]?[p.d,p.h,p.w]:[p.w,p.d,p.h]
 }
 function pos(p,{face:k,u,v},z=0){
  const n=dirs[k],xyz=n[2]?[u,v,n[2]>0?p.d:0]:n[0]?[n[0]>0?p.w:0,v,u]:[u,n[1]>0?p.h:0,v];
  return xyz.map((x,j)=>x+n[j]*z)
 }
 const axis=k=>dirs[k].findIndex(x=>x!==0);
 function border(p,a,k){
  const r=Math.max(a.diam/2,p.t+a.cut/2),j=p.t+a.diam/2;
  return dirs[k][2]?[r,r]:dirs[k][0]?[j,j]:[r,j]
 }
 function clampPoint(p,a,s){
  const [w,h]=dims(p,s.face),[x,y]=border(p,a,s.face);
  return {face:s.face,u:w>=2*x?lim(rnd(s.u),x,w-x):w/2,v:h>=2*y?lim(rnd(s.v),y,h-y):h/2}
 }
 function drivers(p){
  return Drivers29.all(p).map(head=>({face:'front',u:head.x,v:head.y}))
 }
 function conflict(p,a,i,s=a.spots[i]){
  const [w,h,d]=dims(p,s.face),[x,y]=border(p,a,s.face);
  if(w+1e-6<2*x||h+1e-6<2*y)return 'ПИ не помещается на этой стенке. Увеличьте панель или выберите другую стенку.';
  if(Math.min(s.u-x,w-x-s.u,s.v-y,h-y-s.v)<-1e-5)return 'Край ПИ выходит за границу панели или заходит на стык.';
  if(a.depth+a.x>d-p.t)return 'Недостаточно места по глубине для ПИ с грузом и ходом.';
  for(const z of drivers(p))if(s.face===z.face&&(p.contour29?Frame29.gap(p.contour29.frame,p.contour29.angle,s.u-z.u,s.v-z.v,Frame29.ellipse(a.diam))<1:Math.hypot(s.u-z.u,s.v-z.v)<(p.diam+a.diam)/2+1))return 'Фланец ПИ пересекает динамик.';
  for(const [j,z] of a.spots.entries())if(j!==i&&s.face===z.face&&Math.hypot(s.u-z.u,s.v-z.v)<a.diam+1)return 'ПИ пересекает соседнюю мембрану.';
  return ''
 }
 function fault(p,a=p.pr25){
  if(!a)return 'Задайте параметры пассивного излучателя.';
  if(a.diam<=a.cut)return 'Вырез ПИ должен быть меньше фланца.';
  if(a.sd>Math.PI*a.diam*a.diam/400)return 'Площадь Sd ПИ больше площади фланца.';
  for(let i=0;i<a.n;i++){const m=conflict(p,a,i);if(m)return 'ПИ '+(i+1)+'. '+m}
  return ''
 }
 function buried(p,a=p.pr25){
  const heads=drivers(p);
  const parts=[...heads.map(s=>[s,p.cut||p.diam,(p.depth||p.t)+(p.xmax||0)]),...a.spots.map(s=>[s,a.cut,a.depth+a.x])];
  for(let i=heads.length;i<parts.length;i++){
   const [s,r,d]=parts[i],o=pos(p,s,-d/2),n=axis(s.face);
   for(let j=0;j<i;j++){
    const [t,R,D]=parts[j],q=pos(p,t,-D/2),m=axis(t.face);
    if(s.face===t.face)continue;
    if(j<heads.length&&p.contour29){
     // Project the passive unit, including its travel, through the
     // occupied depth interval of each part of the active driver.
     const ref={face:s.face,u:s.u,y:s.v,flat:n===1,side:n===0,r:r/2,ry:r/2,
       lo:o[n]-d/2,hi:o[n]+d/2,flange:a.diam/2,flangeY:a.diam/2};
     if(Frame29.tube({...p,depth:D},{x:t.u,y:t.v},ref)<-1e-6)return true;
     continue
    }
    if(n===m){
     if(Math.abs(o[n]-q[n])<(d+D)/2&&Math.hypot(...o.map((v,k)=>n===k?0:v-q[k]))<(r+R)/2)return true
    }else if(o.every((v,k)=>Math.abs(v-q[k])<((k===n?d:r)+(k===m?D:R))/2))return true
   }
  }return false
 }
 function best(p,a,i,only){
  let fallback;
  for(const face of only?[only]:['right','left','back','front','top','bottom']){
   const [w,h]=dims(p,face),[x,y]=border(p,a,face);
   for(const [u,v] of [[w/2,h/2],[w-x,h/2],[x,h/2],[w/2,h-y],[w/2,y],[x,y],[w-x,y],[x,h-y],[w-x,h-y]]){
    const s=clampPoint(p,a,{face,u,v});
    if(conflict(p,a,i,s))continue;
    if(!fallback)fallback=s;
    const temp=a.spots.slice();temp[i]=s;
    if(!buried(p,{...a,spots:temp}))return s
   }
  }
  return fallback
 }
 function layout(p,a,reset=false){
  const b={...a,spots:[]};
  for(let i=0;i<a.n;i++){
   const old=!reset&&a.spots[i],s=old&&clampPoint(p,a,old);
   b.spots.push(s&&!conflict(p,b,i,s)?s:best(p,b,i)||s||{face:'right',u:p.d/2,v:p.h/2})
  }return b
 }
 function preset(p){
  if(p.pr25)return layout(p,p.pr25);
  const a=p.pr24;
  const maxD=Math.max(Math.min(p.w,p.h),Math.min(p.d,p.h),Math.min(p.w,p.d))-2*p.t-6;
  const dia=a?Math.ceil(Math.sqrt(a.sd*400/Math.PI)*1.17):Math.max(45,Math.min(300,Math.floor(maxD),Math.max(70,Math.round(p.diam*.95))));
  return layout(p,{n:a?.n||1,sd:a?.sd??Math.round(500*(dia/300)**2),m:a?.m??80,cms:a?.cms??1,add:a?.add??20,q:a?.q??4,x:a?.x??0,disp:0,depth:Math.max(18,Math.round(dia*.19)),diam:dia,cut:Math.round(dia*.91),spots:[],example:!a,estimated:true})
 }
 function clean(a){
  const b={example:!!a?.example,estimated:!!a?.estimated};
  for(const [key,min,max] of [['sd',1,10000],['m',.01,50000],['add',0,50000],['q',.01,1000],['cms',.0001,500],['n',1,8],['x',0,250],['diam',10,2700],['cut',1,2699],['depth',1,3000],['disp',0,600]]){
   const v=a?.[key];if(!Number.isFinite(v)||v<min||v>max)throw RangeError('Проверьте параметр ПИ — '+key+'.');b[key]=v
  }
  if(!Number.isInteger(b.n)||!Array.isArray(a.spots)||a.spots.length!==b.n)throw RangeError('Проверьте число ПИ.');
  b.spots=a.spots.map(s=>{if(!s||!Object.hasOwn(dirs,s.face)||![s.u,s.v].every(v=>Number.isFinite(v)&&v>=0&&v<=3000))throw RangeError('Проверьте расположение ПИ.');return {face:s.face,u:s.u,v:s.v}});
  return b
 }
 function model(a,Cab){
  const A=a.sd/1e4,m=(a.m+a.add)*.001,c=a.cms*.001,R=Math.sqrt(a.m*.001/c)/a.q,Y=a.n*A*A,K=1/c+Y/Cab;
  return {A,m,c,R,Y,wb:Math.sqrt(K/m),fp:1/(2*Math.PI*Math.sqrt(m*c)),load:f=>K*1000/(2*Math.PI*f)**2-a.m}
 }
 function project(p,face,P,sep){
  const zero=pos(p,{face,u:0,v:0},sep),o=P(...zero),ex=P(...pos(p,{face,u:1,v:0},sep)),ey=P(...pos(p,{face,u:0,v:1},sep));
  const a=ex[0]-o[0],b=ex[1]-o[1],c=ey[0]-o[0],d=ey[1]-o[1],det=a*d-b*c;
  return {o,a,b,c,d,det,uv:([x,y])=>[(d*(x-o[0])-c*(y-o[1]))/det,(a*(y-o[1])-b*(x-o[0]))/det]}
 }
 return {dirs,names,axis,dims,pos,border,conflict,clampPoint,fault,buried,layout,best,preset,clean,model,project}
})();
