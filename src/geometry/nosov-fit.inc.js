// IRIS 29.2. Outer dimensions and diverging clearances are in millimetres.
// noGeo26 remains the final authority. Never scale the driver to fit the picture.
const NosovFit29=(()=>{
 const up=v=>Math.ceil(v*10-1e-8)/10, down=v=>Math.floor(v*10+1e-8)/10;
 const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
 const radius=t=>(t.contour29?Frame29.inclined(t.contour29).motor:t.dims?.d||t.magnetDiam||t.diam*.51)*(t.dims?.square?Math.SQRT2:1)/2;
 const driverChanged=(a,b)=>['diam','cut','driverDepth','flange','magnetDiam'].some(k=>a[k]!==b[k])||
  JSON.stringify(a.contour29)!==JSON.stringify(b.contour29)||a.dims?.d!==b.dims?.d||!!a.dims?.square!==!!b.dims?.square;
 function bounds(t,a){
  const b=a.t,angle=a.angle*Math.PI/180,s=Math.sin(angle),k=Math.cos(angle);
  const D=t.diam,r=radius(t),depth=t.driverDepth,cut=t.cut||.85*D;
  // Strict edge checks get one editing increment. No manufacturing tolerance is implied.
  const head=t.contour29&&Frame29.inclined(t.contour29);
  const width=head?head.W:D,span=head?head.H:D;
  const hMin=Math.max(span/2,(head?head.low:cut/2)+b*s/k+.1,r+depth*s/k+.1);
  const B=a.w-2*b,G=a.g-b,I=(a.height??a.ratio*D)-2*b;
  const minWidth=up(2*b+Math.max(width,2*r+.1));
  const minDepth=up(b+Math.max(a.c*s+b*k,(a.h+r)*s+depth*k)+.1);
  const minHeight=up(2*b+Math.max(a.c*k,(a.h+span/2)*k+(t.flange||6)*s)+.1);
  return {b,s,k,D,r,depth,B,G,I,hMin,minWidth,minDepth,minHeight,span}
 }
 function legal(a){
  return Number.isFinite(a.height)&&a.height>=95&&a.height<=3000&&
   Object.entries(noFields26()).every(([k,[,l,h]])=>Number.isFinite(a[k])&&a[k]>=l&&a[k]<=h)
 }
 function fit(t,src){
  if(t.cut>=t.diam||!(t.diam>0&&t.driverDepth>0&&t.sd>0))return null;
  const a={...src,height:src.height??src.ratio*t.diam},x=noGeo26(t,a);
  if(x.mounted&&legal(a)&&x.issues.every(msg=>msg.startsWith('Диаметр вне диапазона')))return a;
  const {D,b,target}=x;
  const wider=x.B<x.horizontal||x.B<=radius(t)*2;
  const {minWidth}=bounds(t,a);
  const widths=[...new Set([Math.max(a.w,minWidth,wider?up(1.2*D):0),Math.max(a.w,minWidth,up(1.2*D)),Math.max(a.w,minWidth,up(1.5*D)),2000])];
  // For a given width and angle, m >= target/B fixes the minimum
  // roof gap, rear gap and lip normal. A longer screen keeps E < Y.
  function candidate(angle,w){
   const {s,k,r,hMin,depth,span}=bounds(t,{...a,w,angle});
   const B=w-2*b,gap=target/B,face=t.flange||6;
   const h=Math.max(a.h,up(hMin),a.h<hMin?up(.7*D):0);
   const E0=Math.max((Math.max(gap,face+.1)+b*k)/s,a.height-b-2000);
   const c=Math.max(a.c,wider?up(1.8*D):0,up(h+span/2),up((E0+b)/k),up(b*s/k+.1));
   const Y=c*k;
   const height=Math.max(a.height,wider?up(2.4*D):0,up(Y+gap+2*b),up(E0+b+Math.max(a.f,b+.1)),
    up((h+span/2)*k+face*s+2*b+.1));
   const f=Math.max(a.f,up(b+.1),up(height-Y),wider?Math.min(up(.9*D),down(height-b-E0)):0);
   const g=Math.max(a.g,wider?up(1.2*D):0,up(b+Math.max(c*s+b*k+gap,(h+r)*s+depth*k+.1)));
   const q={...a,w,g,height,h,c,f,angle};
   if(!legal(q))return null;
   const z=noGeo26(t,q);
   if(!z.mounted||z.issues.some(v=>!v.startsWith('Диаметр вне диапазона')))return null;
   return q
  }
  // Near-vertical panels can force very tall cabinets. Keep the angle
  // whenever it is compatible with the user's height or the 2.4 D envelope.
  // Search in 0.1° increments and report any change in the UI.
  const ceiling=Math.max(a.height,up(2.4*D));
  for(const w of widths){
   let best=candidate(a.angle,w);
   if(best&&best.height<=ceiling+.1)return best;
   for(let j=1;j<=250;j++)for(const di of [j,-j]){
    const angle=Math.round(a.angle*10+di)/10;
    if(angle<5||angle>30)continue;
    const q=candidate(angle,w);
    if(!q)continue;
    if(q.height<=ceiling+.1)return q;
    if(!best||q.height<best.height)best=q
   }
   if(best)return best
  }
  return null
 }
 // Leave unrelated values alone. Adjust only the screen and inclined
 // panel when an independent height change would close a passage.
 function linkedHeight(t,a){
  const {b,s,k,D,B,G,I,span}=bounds(t,a);
  if(B<=0||I<=0)return a;
  const target=Math.max(D*D/2,t.sd*100)/B;
  for(const gap of [target,.1]){
   const E0=(Math.max(gap,(t.flange||6)+.1)+b*k)/s;
   const lo=up(Math.max(50,a.h+span/2,(E0+.2)/k));
   const hi=down(Math.min(3000,(I-gap)/k,(G-b*k-gap)/s));
   if(hi<lo)continue;
   const c=clamp(a.c,lo,hi);
   const maxF=down(Math.min(2000,I+b-E0)),minF=up(Math.max(20,b+.1,I+b-c*k+.1));
   if(minF<=maxF)return {...a,c,f:clamp(a.f,minF,maxF)}
  }
  return a
 }
 function edit(t,src,change,link,limit){
  if(src.height===undefined)src={...src,height:src.ratio*t.diam};
  const build=d=>link&&'height'in d?linkedHeight(t,{...src,...d}):{...src,...d};
  const proposed=build(change);
  if(!limit||noGeo26(t,proposed).mounted||!noGeo26(t,src).mounted)return proposed;
  // A gesture moves from the original project, never from a previous
  // animation frame. Keep the last physically mountable 0.1 mm / 0.1° step.
  const key=Object.keys(change)[0],step=Math.sign(change[key]-src[key])*.1;
  let lo=0,hi=Math.round(Math.abs(change[key]-src[key])*10),result=src;
  while(lo<hi){
   const i=Math.ceil((lo+hi)/2),value=Math.round((src[key]+step*i)*10)/10;
   const a=build({[key]:value});
   if(noGeo26(t,a).mounted){lo=i;result=a}else hi=i-1
  }
  return result
 }
 function replacement(prev,q){
  if(!prev.ortho27||!q.ortho27||!q.nosov26||!driverChanged(prev,q))return false;
  const x=noGeo26(q,q.nosov26);
  if(x.mounted)return false;
  const adjusted=fit(q,q.nosov26);
  if(!adjusted)return false;
  q.nosov26=adjusted;return true
 }
 function notice(before,after){
  if(before&&after&&before.angle!==after.angle){
   const num=x=>String(x).replace('.',',');
   return 'Корпус подогнан. Наклон перегородки '+num(before.angle)+'° → '+num(after.angle)+'°. Отмена по Ctrl+Z.'
  }
  return 'Корпус Носова подогнан под динамик. Отмена по Ctrl+Z.'
 }
 return {bounds,fit,edit,replacement,notice}
})();
