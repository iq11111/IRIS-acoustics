// Shared, panel-local orthographic driver for the cabinet, driver view,
// sections and PNG sheets. Mechanical dimensions use mm. Cone depth,
// basket spokes, dust cap and finishes are visual conventions only.
const FrameRender29=(()=>{
 const F=Frame29,tau=Math.PI*2;
 function assembly(q,a,g,P,A,B,ca,sa,ce,se,sep,hot,section,motor){
   const c=q.contour29,{frame,cut,cone}=c,ang=c.angle*Math.PI/180,co=Math.cos(ang),si=Math.sin(ang);
   const {base,front,mate,tip,paired,G}=a,D=a.dims;
   const C=[A[0]*co+B[0]*si,A[1]*co+B[1]*si],E=[B[0]*co-A[0]*si,B[1]*co-A[1]*si];
   const determinant=C[0]*E[1]-C[1]*E[0];
   const pt=(x,y,z)=>P(q.x+x*co-y*si,q.y+x*si+y*co,z-sep);
   const center=z=>P(q.x,q.y,z-sep);
   const X=sa*ce*co-se*si,Y=-sa*ce*si-se*co;
   const facePaths=new Map(),mesh=new Map();
   const path=s=>{
     if(!facePaths.has(s))facePaths.set(s,new Path2D(F.path(s)));
     return facePaths.get(s)
   };
   function plane(z,fn){
     if(Math.abs(determinant)<1e-7)return;
     g.save();g.transform(...C,...E,...center(z));fn();g.restore()
   }
   function circle(x,y,r,fill,stroke,w=.6){
     if(r<=0)return;
     g.beginPath();g.arc(x,y,r,0,tau);
     if(fill){g.fillStyle=fill;g.fill()}
     if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke()}
   }
   function grad(x,y,colours){
     const grad=g.createLinearGradient(-x*.37,-y,x*.24,y);
     colours.forEach((v,i)=>grad.addColorStop(i/(colours.length-1),v));return grad
   }
   function fill(s,color,line,w=1,scale=1,x=0,y=0){
     g.save();g.translate(x,y);g.scale(scale,scale);
     const outline=path(s);
     if(color){g.fillStyle=color;g.fill(outline)}
     if(line){g.strokeStyle=line;g.lineWidth=w/scale;g.stroke(outline)}
     g.restore()
   }
   function screws(){
     const r=c.bolts.dia/2;
     for(const [x,y] of F.bolts(c)){
       circle(x,y,r+.45,'#0a1219','#70808b',.55);
       circle(x,y,r*.84,'#435060','#12171b',.48);
       circle(x,y,r*.54,'#10151d','#73838d',.32)
     }
   }
   function bezel(){
     fill(frame,grad(frame.w/2,frame.h/2,['#52616d','#1c242e','#2e3843','#11171c']),hot?'#fa853b':'#101920',hot?2.4:1.2);
     fill(frame,null,'#b0c4d44a',.85,.987);
     screws()
   }
   function face(z,sign){
     if(ca*sign<=.0003)return;
     // Project the centre cap back into the flange plane at its own
     // depth. The rim clips the cone at grazing angles.
     const u=center(z),v=center(z+sign*Math.min(.2*Math.min(cone.w,cone.h),G*.42));
     const dx=((v[0]-u[0])*E[1]-(v[1]-u[1])*E[0])/determinant;
     const dy=((v[1]-u[1])*C[0]-(v[0]-u[0])*C[1])/determinant;
     plane(z,()=>{
       bezel();
       const w=cone.w/2,h=cone.h/2,R=Math.min(w,h);
       fill(cone,'#0b1219','#0d141c',1.6);
       fill(cone,grad(w,h,['#45515c','#171d24','#0a0d13','#26303c']),'#737e88',.4,.981);
       fill(cone,grad(w,h,['#4d5b69','#232c37','#0a0f14']),'#0d141c',.85,.924);
       fill(cone,'#0f141c',hot?'#ffa05f':'#cc884b',.75,.855);
       fill(cone,'#090f15','#11151b',.6,.826);
       g.save();g.scale(.806,.806);g.clip(path(cone));g.scale(1/.806,1/.806);
       const heavy=q.coneMaterial==='heavy';
       const paper=heavy?['#676778','#33313b','#15141a','#2e2e37','#494956']:q.coneMaterial==='metal'?['#8f9da6','#414a56','#c8ced5']:['#29323c','#121920','#424f60'];
       fill(cone,grad(w,h,paper));
       // Smooth cone profile. Nested cross-sections at increasing depth
       // are clipped by the actual non-circular surround.
       for(let i=0;i<15;i++){
         const k=i/15;
         fill(cone,i<5?'#05090e19':'#0609110a',i%2?'#fff1':null,.22,.802-.57*k,dx*k,dy*k)
       }
       if(heavy){
         const spot=g.createRadialGradient(-w*.54,-h*.23,0,-w*.54,-h*.23,R*.7);
         spot.addColorStop(0,'#e7eaff45');spot.addColorStop(1,'#a2b3cd00');
         fill(cone,spot);fill(cone,RISCone9.weave(g,false,R))
       }
       const r=R*.275,d=g.createRadialGradient(dx-r*.29,dy-r*.38,.2*r,dx,dy,r);
       d.addColorStop(0,'#3b4757');d.addColorStop(.58,'#1c242d');d.addColorStop(1,'#0b1018');
       circle(dx,dy,r*1.086,'#11161b','#0c1116',1);circle(dx,dy,r,d,'#475267',.61);
       if(heavy){
         d.addColorStop(.21,'#45434f');d.addColorStop(.83,'#131318');
         circle(dx,dy,r,d,'#14151a',.54);
         circle(dx,dy,r,RISCone9.weave(g,true,R))
       }
       g.restore()
     })
   }
   function ring(s){
     if(mesh.has(s))return mesh.get(s);
     const out=[];
     for(let i=0;i<=96;i++){
       const t=tau*i/96,x=Math.cos(t),y=Math.sin(t),d=F.radial(s,x,y);
       out.push([d*x,d*y])
     }
     mesh.set(s,out);return out
   }
   // Connect two full profiles at their physical z. Draw far spokes
   // first, then the suspension and finally the near spokes.
   function loft(s,e,z0,z1,style,cap=true){
     if(Math.abs(z1-z0)<1e-6)return;
     const r0=ring(s),r1=ring(e),faces=[];
     const [h,sat,lum,range]=style;
     const up=ca*(z1-z0)>0;
     const end=(obj,z)=>{
       plane(z,()=>{
         fill(obj,grad(obj.w/2,obj.h/2,['#57626a','#252e3b','#141920']),'#171c22',.71);
         if(obj===frame)screws();
         if(z===base+G||paired&&z===tip&&obj!==frame){
           fill(obj,null,'#b2c5ce70',1.2,.88);fill(obj,null,'#09121d88',1.1,.66);
           if(D.bore>0)circle(0,0,D.bore/2,'#080f16','#74818e',.93)
         }
       })
     };
     const one=r0.map(([x,y])=>pt(x,y,z0)),two=r1.map(([x,y])=>pt(x,y,z1));
     for(let i=0;i<96;i++){
       const [x,y]=r0[i],[xx,yy]=r0[i+1],len=Math.max(.0001,Math.hypot(xx-x,yy-y));
       const nx=(yy-y)/len,ny=(x-xx)/len;
       const bias=nx*X+ny*Y,light=.48-.26*nx-.33*ny+.15*Math.max(0,bias)**2;
       const l=Math.max(2,lum+range*light);
       faces.push([bias,[one[i],one[i+1],two[i+1],two[i]],Chassis29.surface(style,nx,ny,X,Y,'hsl('+h+','+sat+'%,'+l+'%)')])
     }
     if(cap)up?end(e,z1):end(s,z0);
     faces.sort((a,b)=>a[0]-b[0]);
     for(const [,pts,color] of faces){
       g.beginPath();g.moveTo(...pts[0]);for(let j=1;j<4;j++)g.lineTo(...pts[j]);g.closePath();
       g.fillStyle=color;g.fill();g.strokeStyle=color;g.lineWidth=.7;g.stroke()
     }
     if(cap)up?end(s,z0):end(e,z1)
   }
   function basket(origin,sign){
     const z=u=>origin+sign*u;
     function layer(x,y,a,b,r0,r1,material,open){
       if(a<0)return loft(frame,frame,z(a),z(b),material);
       if(open){
         const neck=F.ellipse(2*r1);
         const insert=()=>{
           const t=b-a,small=F.ellipse(1.2*r1);
           const parts=[
            ()=>loft(cone,small,z(a),z(a+.67*t),[219,14,6,17]),
            ()=>loft(small,small,z(a+.67*t),z(b),[24,59,18,51]),
            ()=>loft(F.ellipse(1.7*r1),neck,z(a+.81*t),z(a+.87*t),[36,61,26,53])
           ];
           if(ca*sign>=0)parts.reverse();
           for(const fn of parts)fn()
         };
         return Chassis29.spokes(g,D,pt,(x,y)=>F.radial(cut,x,y),r1,z(a),z(b),X,Y,insert)
       }
       const s=a===0&&b===Math.min(G-D.e,D.rim)?cut:F.ellipse(2*r0);
       loft(s,s,z(a),z(b),material)
     }
     motor({...q,dims:D},ca*sign,sa,se,layer)
   }
   const inside=()=>{
     if(!paired||q.isoLayout22!=='back')basket(base,1);
     else face(base,-1)
   };
   function sleeve(u,v){
     g.save();if(section)g.globalAlpha*=.24;
     loft(frame,frame,u,v,[33,61,32,44],!section);g.restore()
   }
   function outside(){
     const flange=()=>loft(frame,frame,front,Math.min(0,base),[210,12,11,35]);
     if(paired){
       if(q.isoLayout22==='tandem'||q.isoLayout22==='back'){
         const lid=()=>{loft(frame,frame,tip,mate,[210,12,11,35]);face(tip,1)};
         const housing=()=>{
           if(section){
             if(q.isoLayout22==='back')basket(front,-1);
             basket(mate,1)
           }
           sleeve(mate,front)
         };
         if(ca>=0){flange();housing();lid()}else{lid();housing();flange()}
       }else{
         if(ca>=0){flange();sleeve(front-a.gap,front);basket(mate,-1)}
         else{basket(mate,-1);sleeve(front-a.gap,front);flange()}
       }
       if(hot)plane(mate,()=>fill(frame,null,'#fa853b',2.1));
       return
     }
     if(front>.001){
       if(ca<=0)return;
       g.save();
       const prev=g.getTransform();g.transform(...C,...E,...center(0));
       fill(cut,'#1d1817',hot?'#fa853b':'#543f28',1.4);screws();
       g.clip(path(cut));g.setTransform(prev);
       face(front,1);g.restore()
     }else{if(front<0)flange();face(front,1)}
   }
   return {inside,outside}
 }
 // A true projected envelope is also used for fitting the separate
 // driver view. Avoid circular margins for portrait and square frames.
 function limits(c,s,z,ca,sa,ce,se){
   const r=c.angle*Math.PI/180,t=Math.sin(r),k=Math.cos(r);
   const u=ce*k-se*sa*t,v=ce*t+se*sa*k;
   const x=F.ext(s,c.angle)[0]*Math.abs(ca);
   const y=F.ext(s,Math.atan2(u,v)*180/Math.PI)[0]*Math.hypot(u,v);
   return [sa*z-x,-se*ca*z-y,sa*z+x,-se*ca*z+y]
 }
 return {assembly,limits}
})();
