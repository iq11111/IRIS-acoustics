// Tube mouths are defined in the mounting panel's own orthogonal axes.
// pd and ph29 are full clear widths and heights, in mm. null means a circle.
// For an oval the nominal 3 mm stock is specified at both vertices.
// The cutout is an ellipse with both axes enlarged by 6 mm.
const Tube29=(()=>{
 const height=t=>t.ph29??t.pd;
 const oval=t=>!!t&&!t.slot&&t.ph29!=null&&t.ph29!==t.pd;
 const has=p=>!!p?.vent&&!p.slot&&(oval(p)||p.ports20?.some(oval)===true);
 const major=t=>Math.max(t.pd,height(t));
 const minor=t=>Math.min(t.pd,height(t));
 const rim=w=>Math.max(w*.59,w/2+3);
 const margin=(w,t)=>Math.max(w/2+3+t,rim(w));
 const contains=(x,y,w,h)=>(x/w)**2+(y/h)**2<=1+1e-12;
 const hit=(t,x,y)=>contains(x,y,Bell29.rim(t),Bell29.rim(t,true));
 const text=(t,show=String,extra=0)=>oval(t)?
   show(t.pd+extra)+' × '+show(height(t)+extra):'Ø '+show(t.pd+extra);
 // AGM of the full axes. The K integral of the inverse directional
 // scale gives the low-ka Rayleigh end-mass ratio sqrt(w*h)/AGM(w,h).
 // Normalise to the existing circular factor. Its use for a free end
 // and a close wall remains an estimate, not a flanged measurement.
 // E via the same iteration gives the ellipse perimeter (DLMF 19.8).
 function shape(w,h){
   if(!(w>0&&h>0&&Number.isFinite(w+h)))return {perimeter:NaN,factor:NaN};
   if(w===h)return {perimeter:Math.PI*w,factor:1};
   const a=Math.max(w,h);
   let x=1,y=Math.min(w,h)/a,e=(1+y*y)/2,p=1;
   for(let i=0;i<16&&x-y>2e-16;i++){
     const c=(x-y)/2;
     e-=p*c*c;p*=2;
     [x,y]=[(x+y)/2,Math.sqrt(x*y)]
   }
   const agm=(x+y)/2;
   return {perimeter:Math.PI*a*e/agm,factor:Math.sqrt(w*h)/(a*agm)}
 }
 // Signed distance to a centred ellipse outside it. Inside, only the
 // sign is used. A single monotone Lagrange multiplier determines the
 // closest point. All axes below are radii, not diameters.
 function distance(x,y,a,b){
   x=Math.abs(x);y=Math.abs(y);
   if(a===b)return Math.hypot(x,y)-a;
   if(!x)return y-b;
   if(!y)return x-a;
   const r=(x/a)**2+(y/b)**2;
   if(r<=1)return (Math.sqrt(r)-1)*Math.min(a,b);
   const aa=a*a,bb=b*b,ax=a*x,by=b*y;
   let lo=0,hi=Math.hypot(ax,by);
   for(let i=0;i<47;i++){
     const t=(lo+hi)/2;
     if((ax/(aa+t))**2+(by/(bb+t))**2>1)lo=t;else hi=t
   }
   return Math.hypot(x*hi/(aa+hi),y*hi/(bb+hi))
 }
 // Coplanar axes. Find where the boundary of the Minkowski sum
 // crosses the centre line by bisecting the common normal. Use only
 // the sign of this radial clearance for the two-ellipse case.
 function gap(dx,dy,a,b,c,d){
   if(c===d)return distance(dx,dy,a,b)-c;
   if(a===b)return distance(dx,dy,c,d)-a;
   const x=Math.abs(dx),y=Math.abs(dy);
   if(!x)return y-b-d;
   if(!y)return x-a-c;
   let lo=0,hi=Math.PI/2,u,v;
   for(let k=0;k<45;k++){
     const z=(lo+hi)/2,n=Math.cos(z),m=Math.sin(z);
     const r=Math.hypot(a*n,b*m),s=Math.hypot(c*n,d*m);
     u=n*(a*a/r+c*c/s);v=m*(b*b/r+d*d/s);
     if(u*y>v*x)lo=z;else hi=z
   }
   return Math.hypot(x,y)-Math.hypot(u,v)
 }
 function fit(t,w,h){
   if(Bell29.on(t)){
    const extra=Math.max(Bell29.extra(t),Bell29.extra(t,true));w-=extra;h-=extra
   }
   if(w<10||h<10)return null;
   if(!oval(t)){t.pd=Math.max(10,Math.min(w,h,600,t.pd));t.ph29=null}
   else{
     const s=Math.min(1,w/t.pd,h/t.ph29,600/major(t));
     if(s*minor(t)<10-1e-7)return null;
     t.pd=Math.max(10,t.pd*s);t.ph29=Math.max(10,t.ph29*s)
   }
   return t
 }
 return {height,oval,has,major,minor,rim,margin,hit,contains,text,shape,distance,gap,fit}
})();
