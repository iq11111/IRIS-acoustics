// Optional dimensional driver in local panel coordinates (mm, +x right,
// +y down, positive rotation clockwise). All parts share one axis and
// rotate together. No acoustic parameter, including Sd, is derived here.
const Frame29=(()=>{
 const RAD=Math.PI/180,TAU=2*Math.PI,EPS=1e-7;
 const round=s=>s.kind==='ellipse'||s.kind==='circle';
 const rect=(w,h,r=0)=>({kind:'rect',w,h,r});
 const ellipse=(w,h=w)=>({kind:'ellipse',w,h,r:0});
 const area=s=>round(s)?Math.PI*s.w*s.h/4:s.w*s.h-(4-Math.PI)*s.r*s.r;
 const rotate=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
 function support(s,x,y){
   const a=s.w/2,b=s.h/2,r=s.r;
   return round(s)?Math.hypot(a*x,b*y):(a-r)*Math.abs(x)+(b-r)*Math.abs(y)+r*Math.hypot(x,y)
 }
 // Support point of a convex ellipse or a rectangle dilated by a disk.
 function witness(s,x,y){
   if(round(s)){
     const a=s.w/2,b=s.h/2,h=Math.hypot(a*x,b*y);
     return h?[a*a*x/h,b*b*y/h]:[0,0]
   }
   return [(s.w/2-s.r)*Math.sign(x)+s.r*x,(s.h/2-s.r)*Math.sign(y)+s.r*y]
 }
 function ext(s,angle=0){
   const a=angle*RAD,x=Math.cos(a),y=Math.sin(a);
   return [support(s,x,-y),support(s,y,x)]
 }
 function point(s,x,y){
   const a=s.w/2,b=s.h/2;
   if(round(s))return (x/a)**2+(y/b)**2<=1+1e-12;
   const dx=Math.abs(x)-a+s.r,dy=Math.abs(y)-b+s.r;
   return Math.hypot(Math.max(0,dx),Math.max(0,dy))<=s.r+EPS
 }
 function hit(c,x,y,k='frame'){return point(c[k],...rotate(x,y,-c.angle*RAD))}
 function radial(s,x,y){
   const a=s.w/2,b=s.h/2,r=s.r;
   x=Math.abs(x);y=Math.abs(y);
   if(round(s))return 1/Math.hypot(x/a,y/b);
   const t=Math.min(a/x,b/y);
   if(!r||t*x<=a-r||t*y<=b-r)return t;
   const u=x*(a-r)+y*(b-r),v=x*(b-r)-y*(a-r);
   return u+Math.sqrt(Math.max(0,r*r-v*v))
 }
 // Signed separation between the rotated body and an axis-aligned
 // rounded rectangle or ellipse. A directional support plane certifies
 // each positive gap. The support points give an upper bound over each
 // subarc, including the normals at straight sides.
 function gap(s,angle,dx,dy,other=rect(0,0)){
   const a=angle*RAD,c=Math.cos(a),b=Math.sin(a);
   if(round(s)&&s.w===s.h&&round(other)&&other.w===other.h)
     return Math.hypot(dx,dy)-(s.w+other.w)/2;
   if(!round(s)&&!round(other)&&angle%90===0){
     const [w,h]=ext(s,angle),r=s.r+other.r;
     const u=Math.abs(dx)-w-other.w/2+r,v=Math.abs(dy)-h-other.h/2+r;
     return Math.hypot(Math.max(0,u),Math.max(0,v))+Math.min(0,Math.max(u,v))-r
   }
   let best=-Infinity,work=0;
   function probe(t,span){
     const x=Math.cos(t),y=Math.sin(t);
     const [u,v]=witness(s,c*x+b*y,c*y-b*x),[U,V]=witness(other,x,y);
     const k=dx-c*u+b*v-U,l=dy-b*u-c*v-V;
     const p=x*k+y*l,q=Math.abs(x*l-y*k);
     best=Math.max(best,p);
     if(span<1e-11||++work>1024)return;
     const ub=p>0&&q<=p*Math.tan(span)?Math.hypot(k,l):p*Math.cos(span)+q*Math.sin(span);
     if(ub>best+1e-7){
       const step=span/2,sign=x*l>y*k?1:-1;
       probe(t+sign*step,step);probe(t-sign*step,step)
     }
   }
   for(const t of [Math.atan2(dy,dx),a,a+TAU/4,a+TAU/2,a-TAU/4,0,TAU/4,TAU/2,-TAU/4])probe(t,0);
   for(let i=0;i<8;i++)probe((i+.5)*TAU/8,TAU/16);
   return best
 }
 // Bounds for concentric parts. Polygons are used only to bound the
 // containment margin, never for the area, cut curves or display radii.
 // Circumscribed inner vertices cost <= 0.0031 mm at diameter 1300 mm.
 function land(outer,inner){
   if(!round(inner)){
     const x=inner.w/2-inner.r,y=inner.h/2-inner.r;
     return -gap(outer,0,x,y)-inner.r
   }
   if(round(outer)&&outer.w===outer.h)return (outer.w-Math.max(inner.w,inner.h))/2;
   const n=1024,z=1/Math.cos(Math.PI/n);
   // Convexity: certifying all vertices of an outer bound on the inner
   // body also certifies their convex hull. Test the rounded rectangle
   // by an exact signed point distance. For two ellipses the support
   // difference has at most one stationary point in a quadrant.
   if(round(outer)){
     const a=outer.w**2/4,b=outer.h**2/4,d=inner.w**2/4,e=inner.h**2/4;
     const l=a-b,m=d-e,x=(m*m*b-l*l*e)/(l*m*(l-m));
     const axis=Math.min((outer.w-inner.w)/2,(outer.h-inner.h)/2);
     return x>0&&x<1&&l*m>0?Math.min(axis,Math.sqrt(b+l*x)-Math.sqrt(e+m*x)):axis
   }
   let g=Infinity;
   for(let i=0;i<n/4;i++){
     const t=(i+.5)*TAU/n;
     g=Math.min(g,-gap(outer,0,z*inner.w/2*Math.cos(t),z*inner.h/2*Math.sin(t)))
   }
   return g
 }
 function bolts(c,rotated=false){
   const b=c.bolts;
   const pair=(x,y)=>rotated?rotate(x,y,c.angle*RAD):[x,y];
   if(b.mode==='manual')return b.points.map(([x,y])=>pair(x,y));
   return Array.from({length:b.count},(_,i)=>{
     const t=TAU*i/b.count+b.start*RAD,x=Math.cos(t),y=Math.sin(t);
     if(b.mode==='mid'){
       const d=(radial(c.frame,x,y)+Math.max(radial(c.cut,x,y),radial(c.cone,x,y)))/2;
       return pair(d*x,d*y)
     }
     const z=b.mode==='rect'?Math.max(Math.abs(x),Math.abs(y)):1;
     return pair(b.x*x/(2*z),b.y*y/(2*z))
   })
 }
 const fail=m=>{throw Error(m)};
 function check(v,min,max){
   if(!Number.isFinite(v)||v<min||v>max)fail('Проверьте числовые размеры и угол динамика.');
   return v
 }
 function keys(v,names){
   if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!names.includes(k)))
     fail('Неизвестный формат геометрии динамика.');
 }
 function shape(s,k){
   keys(s,['kind','w','h','r']);
   const {kind,w,h,r}=s;
   if(!['ellipse','circle','rect','square'].includes(kind))fail('Неизвестный контур динамика.');
   check(w,k==='frame'?20:5,1300);check(h,k==='frame'?20:5,1300);
   check(r,0,round(s)?0:Math.min(w,h)/2);
   if(['circle','square'].includes(kind)&&w!==h)fail('У круга и квадрата обе оси должны совпадать.');
   return {kind,w,h,r}
 }
 function clean(c){
   if(c==null)return null;
   keys(c,['frame','cut','cone','angle','bolts','motor']);
   const frame=shape(c.frame,'frame'),cut=shape(c.cut),cone=shape(c.cone),angle=check(c.angle,-360,360);
   const b=c.bolts;
   keys(b,['mode','count','dia','start','x','y','points']);
   if(!['mid','ellipse','rect','manual'].includes(b.mode)||!Number.isInteger(b.count))fail('Проверьте схему крепежа.');
   const bolts={mode:b.mode,count:check(b.count,0,32),dia:check(b.dia,.5,40),start:check(b.start,-360,360),
     x:check(b.x,1,1300),y:check(b.y,1,1300)};
   if(b.mode==='manual'){
     if(!Array.isArray(b.points)||b.points.length!==b.count)fail('Проверьте список отверстий.');
     bolts.points=b.points.map(pt=>{
       if(!Array.isArray(pt)||pt.length!==2)fail('Укажите X и Y каждого отверстия.');
       return pt.map(n=>check(n,-650,650))
     })
   }else if(b.points!=null)fail('Проверьте схему крепежа.');
   let motor=null;
   if(c.motor!=null){
     keys(c.motor,['d','e']);
     motor={d:check(c.motor.d,1,1300),e:check(c.motor.e,1,1000)}
   }
   const out={frame,cut,cone,angle,bolts,motor};
   const issue=problem(out);
   if(issue)fail(issue);
   return out
 }
 function problem(c){
   if(land(c.frame,c.cut)<=EPS)return 'Монтажный вырез должен помещаться внутри фланца с запасом под посадку.';
   if(land(c.frame,c.cone)<-EPS)return 'Диффузор с подвесом выходит за фланец.';
   const holes=bolts(c),half=c.bolts.dia/2;
   for(let i=0;i<holes.length;i++){
     const [x,y]=holes[i];
     if(gap(c.frame,0,x,y)>-half+EPS||gap(c.cut,0,x,y)<half-EPS||gap(c.cone,0,x,y)<half-EPS)
       return 'Отверстие №'+(i+1)+' заходит на вырез, подвес или край фланца.';
     for(let j=0;j<i;j++)if(Math.hypot(x-holes[j][0],y-holes[j][1])<2*half-EPS)
       return 'Пересекаются отверстия №'+(j+1)+' и №'+(i+1)+'.'
   }
   return ''
 }
 function seat(q){
   const c=q.contour29;
   // M-Vd is the measured rear displacement, before the baffle and
   // rebate corrections. The same reference is reused after a remount.
   return (q.mount==='rear'?area(c.frame)*q.flange:-area(c.cut)*(q.t-(q.mount==='flush'?q.flange:0)))/1e6
 }
 function reference(q){
   const c=q.contour29;
   if(!c)return '';
   if(q.dims||q.profile15)return 'Контур и круглый профиль A–G нельзя применять одновременно.';
   if(q.refVolume<0)return 'Укажите вытеснение головки за плоскостью фланца в литрах.';
   if(q.sd>area(c.frame)/100+EPS)return 'Площадь Sd больше площади фланца. Проверьте единицы.';
   if(c.motor&&c.motor.e>q.driverDepth)return 'Магнит длиннее монтажной глубины.';
   if(c.motor&&q.mount!=='rear'&&c.motor.d>Math.min(c.cut.w,c.cut.h)+EPS)return 'Магнит не проходит через вырез. Уточните посадку.';
   if(q.mount==='rear'&&land(c.cut,c.cone)<-EPS)return 'При монтаже изнутри вырез перекрывает подвес.';
   if(q.isobaric!=='single'&&land(c.cut,c.cone)<-EPS)return 'Для пары проверьте зазор подвеса в проставке.';
   return ''
 }
 function margins(q){
   if(!q.contour29){
     const m=q.t+Math.max(q.diam,q.cut||0)/2;
     return [m,m,m,m]
   }
   const c=q.contour29,[w,h]=ext(c.frame,c.angle),[u,v]=ext(c.cut,c.angle),t=q.t;
   const z=q.mount==='front'?0:t;
   const face=q.driverWall29||'front',side=face==='left'||face==='right',flat=face==='top'||face==='bottom';
   const x=Math.max((side?t:z)+w,t+u),y=Math.max((side||flat?t:z)+h,t+v);
   const out=[x,y,x,y],b=t+c.bolts.dia/2;
   for(const [X,Y] of bolts(c,true)){
     out[0]=Math.max(out[0],b-X);out[1]=Math.max(out[1],b-Y);
     out[2]=Math.max(out[2],b+X);out[3]=Math.max(out[3],b+Y)
   }
   return out
 }
 function edge(q,w,h,d=q){
   const [l,t,r,b]=margins(q);
   return Math.min(d.x-l,d.y-t,w-d.x-r,h-d.y-b)
 }
 function place(q,w,h,x,y){
   const [l,t,r,b]=margins(q);
   if(w<l+r-EPS||h<t+b-EPS)return null;
   return {x:Math.max(l,Math.min(w-r,x)),y:Math.max(t,Math.min(h-b,y))}
 }
 function mounted(q,w,h,d=q){
   if(edge(q,w,h,d)>=-EPS)return '';
   return place(q,w,h,d.x,d.y)?'Сместите динамик. Вырез, фланец или крепёж пересекает кромку.':'Для контура и крепежа нужна панель большего размера.'
 }
 // Conservative solid housing. No attempt to route a pipe through
 // gaps in basket spokes. Extra axial spans cover the motor vent and
 // rear-mounted flange. x,y here are the panel axes, z points inside.
 function spans(q){
   const c=q.contour29,t=q.t;
   if(q.isobaric!=='single'&&q.isoLayout22==='back')return [];
   const list=[];
   if(q.mount==='rear')list.push([c.frame,t,t+q.flange,c.angle]);
   if(q.depth>t)list.push([c.cut,t,q.depth,c.angle]);
   if(c.motor&&c.motor.d>Math.min(c.cut.w,c.cut.h)&&q.depth>t)
     list.push([ellipse(c.motor.d),Math.max(t,q.depth-c.motor.e),q.depth,0]);
   if(q.ventMin>0&&q.ventDia>0)list.push([ellipse(q.ventDia),q.depth,q.depth+q.ventMin,0]);
   return list
 }
 function block(q,d,x,y,w,h,lo,hi){
   let g=Infinity;
   for(const [s,a,b,t] of spans(q)){
     const axial=Math.max(lo-b,a-hi),side=gap(s,t,x-d.x,y-d.y,rect(w,h));
     g=Math.min(g,axial>0&&side>0?Math.hypot(axial,side):Math.max(axial,side))
   }
   return g
 }
 function tube(q,d,p){
   const c=q.contour29;
   let best=p.face==='front'?gap(c.frame,c.angle,p.u-d.x,p.y-d.y,ellipse(2*p.flange,2*p.flangeY)):Infinity;
   for(const [s,a,b,t] of spans(q)){
     if(!p.side&&!p.flat){
       const axial=Math.max(p.lo-b,a-p.hi);
       best=Math.min(best,Math.max(axial,gap(s,t,p.u-d.x,p.y-d.y,ellipse(2*p.r,2*p.ry))));
       continue
     }
     // Project only the part of a perpendicular elliptical cylinder
     // that intersects the actual z interval of this housing component.
     const z=p.side?p.u:p.y,r=p.side?p.r:p.ry;
     const dz=Math.max(0,a-z,z-b);
     if(dz>=r){best=Math.min(best,dz-r);continue}
     const half=(p.side?p.ry:p.r)*Math.sqrt(1-(dz/r)**2),len=p.hi-p.lo,mid=(p.lo+p.hi)/2;
     const x=p.side?mid:p.u,y=p.side?p.y:mid;
     best=Math.min(best,gap(s,t,x-d.x,y-d.y,p.side?rect(len,2*half):rect(2*half,len)))
   }
   return best
 }
 // Exact SVG arc commands avoid chord error in drill sheets. Numbers
 // below are in mm before the caller's uniform scale/rotation transform.
 const num=v=>String(Math.round(v*1e6)/1e6);
 function path(s){
   const x=num(s.w/2),y=num(s.h/2),r=num(s.r),u=num(s.w/2-s.r),v=num(s.h/2-s.r);
   if(round(s))return 'M'+x+' 0A'+x+' '+y+' 0 1 1 -'+x+' 0A'+x+' '+y+' 0 1 1 '+x+' 0Z';
   if(!s.r)return 'M-'+x+' -'+y+'H'+x+'V'+y+'H-'+x+'Z';
   const arc='A'+r+' '+r+' 0 0 1 ';
   return 'M-'+u+' -'+y+'H'+u+arc+x+' -'+v+'V'+v+arc+u+' '+y+'H-'+u+arc+'-'+x+' '+v+'V-'+v+arc+'-'+u+' -'+y+'Z'
 }
 function marks(c,x,y,scale=1,pen=.25,opts={}){
   const col=opts.col||'#112f46',accent=opts.accent||'#087576',sw=num(pen/scale);
   return '<g data-driver29="mount" transform="translate('+num(x)+' '+num(y)+') rotate('+num(c.angle)+') scale('+num(scale)+')" fill="none" stroke="'+col+'" stroke-width="'+sw+'">'+
     (opts.frame?'<path data-driver29="frame" d="'+path(c.frame)+'" stroke="'+accent+'"'+(opts.rebate?'':' stroke-dasharray="4 2"')+'/>':'')+
     '<path data-driver29="cut" d="'+path(c.cut)+'" fill="'+(opts.fill||'none')+'"/>'+
     (opts.cone?'<path data-driver29="cone" d="'+path(c.cone)+'" stroke="'+accent+'" stroke-dasharray="2 1"/>':'')+
     bolts(c).map(([a,b],i)=>'<circle data-drill29="'+(i+1)+'" cx="'+num(a)+'" cy="'+num(b)+'" r="'+num(c.bolts.dia/2)+'"/>').join('')+
     '</g>'
 }
 // Exact section at constant X. Rounded rectangles are the union of
 // two straight inner strips and four corner disks. A vertical chord
 // need not be symmetric about the centre of a rotated outline.
 function slice(s,angle,X){
   const a=angle*RAD,c=Math.cos(a),b=Math.sin(a);
   const A=s.w/2,B=s.h/2;
   if(round(s)){
     const ex=Math.hypot(c*A,b*B);
     if(Math.abs(X)>ex+EPS)return null;
     const y=(A*A-B*B)*b*c*X/(ex*ex),d=A*B/ex*Math.sqrt(Math.max(0,1-(X/ex)**2));
     return [y-d,y+d]
   }
   let lo=Infinity,hi=-Infinity;
   const add=(x,y)=>{lo=Math.min(x,lo);hi=Math.max(y,hi)};
   const strip=(u,v)=>{
     if(!u||!v)return;
     let l=-Infinity,h=Infinity;
     for(const [k,w,m] of [[c*X,b,u],[-b*X,c,v]]){
       if(Math.abs(w)<1e-13){if(Math.abs(k)>m+EPS)return;continue}
       const i=(-m-k)/w,j=(m-k)/w;
       l=Math.max(l,Math.min(i,j));h=Math.min(h,Math.max(i,j))
     }
     if(h>=l)add(l,h)
   };
   const r=s.r;
   strip(A,B-r);
   if(r){
     strip(A-r,B);
     for(const i of [-1,1])for(const j of [-1,1]){
       const [x,y]=rotate(i*(A-r),j*(B-r),a),u=X-x;
       if(Math.abs(u)<=r){
         const d=Math.sqrt(Math.max(0,r*r-u*u));add(y-d,y+d)
       }
     }
   }
   return lo>hi?null:[lo,hi]
 }
 function opening(c,x,y){
   const [r,ry]=ext(c.cut,c.angle);
   return {x,y,r,ry,outline:c.cut,angle:c.angle,role:'driver'}
 }
 function knots(s,angle){
   const w=ext(s,angle)[0],out=[-w,w];
   if(!round(s)){
     for(const x of [-1,1])for(const y of [-1,1]){
       out.push(rotate(x*(s.w/2-s.r),y*s.h/2,angle*RAD)[0],rotate(x*s.w/2,y*(s.h/2-s.r),angle*RAD)[0])
     }
   }
   return out
 }
 // Intersect a wall brace (a rectangular prism with one axis normal
 // to a wall) with each driver depth interval before testing in XY.
 // For a side brace the two sloping edges are clipped in XZ or YZ.
 function prism(p,d,stock,depths=spans(p)){
   const {axis,c,half}=stock;
   const isFront=Math.abs(axis[2][2])>.999999;
   let min=Infinity;
   for(const [s,from,to,angle] of depths){
     if(isFront){
       if(c[2]+half[2]<=from+EPS||c[2]-half[2]>=to-EPS)continue;
       const t=Math.atan2(axis[0][1],axis[0][0]);
       const [x,y]=rotate(c[0]-d.x,c[1]-d.y,-t);
       min=Math.min(min,gap(s,angle-t/RAD,x,y,rect(2*half[0],2*half[1])));
       continue
     }
     // On a vertical side both local cross-section axes are in
     // XZ (or YZ). The third axis runs across its actual thickness.
     const j=Math.abs(axis[2][0])>.5?1:0;
     const v=axis[0],w=axis[1],points=[];
     for(const [U,V] of [[1,1],[-1,1],[-1,-1],[1,-1]])
       points.push([j,2].map(k=>c[k]+U*v[k]*half[0]+V*w[k]*half[1]));
     let lo=Infinity,hi=-Infinity;
     const mark=x=>{lo=Math.min(lo,x);hi=Math.max(hi,x)};
     const z=points.map(a=>a[1]);
     if(Math.max(...z)<=from+EPS||Math.min(...z)>=to-EPS)continue;
     for(let i=0;i<4;i++){
       const [x,a]=points[i],[y,b]=points[(i+1)%4];
       if(a>=from&&a<=to)mark(x);
       for(const k of [from,to])if((a<k)!==(b<k))mark(x+(y-x)*(k-a)/(b-a))
     }
     if(lo>hi)continue;
     const x=j?c[0]:(lo+hi)/2,y=j?(lo+hi)/2:c[1];
     min=Math.min(min,gap(s,angle,x-d.x,y-d.y,rect(j?2*half[2]:hi-lo,j?hi-lo:2*half[2])))
   }
   return min
 }
 function divider(p){
   if(!p.contour29||!p.fold)return '';
   if(typeof DW29!=='undefined'&&DW29.side(p))return divider(DW29.local(p));
   const boards=p.free?p.boards:p.walls.map((v,i)=>({x1:p.t+(i%2?v.gap:0),x2:p.w-p.t-(i%2?0:v.gap),z1:v.z,z2:v.z}));
   for(let i=0;i<boards.length;i++){
     const {x1,x2,z1,z2}=boards[i],len=Math.hypot(x2-x1,z2-z1);
     if(!len)continue;
     const u=(x2-x1)/len,v=(z2-z1)/len;
     const stock={axis:[[u,0,v],[-v,0,u],[0,1,0]],c:[(x1+x2)/2,p.h/2,(z1+z2)/2],half:[len/2,p.t/2,p.h/2-p.t]};
     if(prism(p,p,stock)<-EPS)return 'Проверьте глубину и положение динамика. Перегородка №'+(i+1)+' пересекает габарит корзины.'
   }
   return ''
 }
 function within(o,x,y){
   return point(o.outline,...rotate(x-o.x,y-o.y,-o.angle*RAD))
 }
 // Longitudinal span of a rotated opening intersecting a contact strip.
 function span(s,angle,lo,hi){
   const a=angle*RAD,[u,v]=ext(s,angle),xx=[],[x,y]=witness(s,Math.cos(a),-Math.sin(a));
   if(hi<=-v||lo>=v)return null;
   const peak=rotate(x,y,a)[1];
   for(const k of [-1,1])if(k*peak>=lo&&k*peak<=hi)xx.push(k*u);
   for(const b of [lo,hi]){
     const ys=slice(s,angle-90,b);
     if(ys)xx.push(-ys[0],-ys[1])
   }
   return xx.length?[Math.min(...xx),Math.max(...xx)]:null
 }
 function boundary(o,t){
   const a=t-o.angle*RAD,d=radial(o.outline,Math.cos(a),Math.sin(a));
   return [o.x+d*Math.cos(t),o.y+d*Math.sin(t)]
 }
 // The geometry of the frame is specified on the actual baffle, not in
 // a projected elevation. Use its true support in any oblique direction.
 function bearing(s,degrees,nx,ny){
   return support(s,...rotate(nx,ny,-degrees*RAD))
 }
 const outerRadius=s=>round(s)?Math.max(s.w,s.h)/2:Math.hypot(s.w/2-s.r,s.h/2-s.r)+s.r;
 // A drawing basis can include a mirror (right/left, top/bottom, rear).
 // Ellipses and rounded rectangles are symmetric about their local x-axis.
 // A manual drill pattern is NOT. Map its original order, not a new PCD.
 function remap(c,xx,yx,xy,yy){
   if(Math.max(Math.abs(xx*xx+yx*yx-1),Math.abs(xy*xy+yy*yy-1),Math.abs(xx*xy+yx*yy))>1e-5||
      ![xx,xy,yx,yy].every(Number.isFinite))fail('Оси разметки не совпадают с монтажной плоскостью.');
   const sign=xx*yy-yx*xy<0?-1:1;
   const angle=Math.atan2(yx,xx)/RAD+c.angle*sign;
   return {...c,angle:angle>360?angle-360:angle< -360?angle+360:angle,
     bolts:sign>0?c.bolts:{...c.bolts,mode:'manual',points:bolts(c).map(([x,y])=>[x,-y])}}
 }
 function inclined(c){
   const [a,b]=ext(c.frame,c.angle),[u,v]=ext(c.cut,c.angle);
   // h is measured from the *bottom*. The drill pattern, like every
   // other view, is defined with Y down from the top of the blank.
   const low=Math.max(v,...bolts(c,true).map(([,y])=>y+c.bolts.dia/2));
   const motor=c.motor?.d??.56*Math.min(c.cut.w,c.cut.h);
   return {W:2*a,H:2*b,X:2*u,Y:2*v,low,motor}
 }
 const sizes=(s,display=num)=>display(s.w)+' × '+display(s.h)+(s.r?' R'+display(s.r):'');
 const mountedMarks=(q,x,y,scale,pen,fill)=>marks(q.contour29,x,y,scale,pen,{fill,frame:true,rebate:q.mount==='flush'});
 return {area,round,rect,ellipse,ext,point,hit,radial,rotate,gap,land,bolts,clean,problem,seat,reference,margins,edge,place,mounted,spans,block,tube,num,path,marks,sizes,mountedMarks,slice,knots,opening,prism,divider,within,span,boundary,inclined,bearing,outerRadius,remap}
})();
globalThis.Frame29=Frame29;
