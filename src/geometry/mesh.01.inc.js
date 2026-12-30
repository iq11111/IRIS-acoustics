const Mesh13=(()=>{
  'use strict';
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],eps=1e-7;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
  const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=v=>mul(v,1/Math.hypot(...v));
  const neg=a=>mul(a,-1);
  const metres=v=>mul(v,.001);
  const clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
  function bounds(points){
    const lo=points[0].slice(),hi=lo.slice();
    for(const v of points)for(let i=0;i<3;i++){if(v[i]<lo[i])lo[i]=v[i];if(v[i]>hi[i])hi[i]=v[i]}
    return {lo,hi};
  }
  function separated(a,b){
    for(let i=0;i<3;i++)if(a.lo[i]>b.hi[i]+eps||b.lo[i]>a.hi[i]+eps)return true;
    return false;
  }
  function solids(p,warnings){
    const {w,h,d,t}=p,W=w-2*t,H=h-2*t,D=d-2*t;
    if(![w,h,d,t].every(Number.isFinite)||!(t>0&&W>0&&H>0&&D>0))
      throw new RangeError('Проверьте толщину и габариты корпуса.');
    const plates=[];
    function plate(id,label,kind,role,o,u,v,n,width,height,thickness,extra={}){
      if(![...o,...u,...v,...n,width,height,thickness].every(Number.isFinite)||
        !(width>eps&&height>eps&&thickness>eps)){
        warnings.add('Проверьте размеры детали «'+label+'».');return null;
      }
      const a={id,label,kind,role,o,u,v,n,w:width,h:height,t:thickness,holes:[],mapOffset:[0,0],...extra};
      plates.push(a);return a;
    }
    const names={front:'Фасад',back:'Задняя стенка',left:'Левая стенка',right:'Правая стенка',top:'Крышка',bottom:'Дно'};
    const frames={
      front:[[t,t,t],X,Y,neg(Z)],back:[[t,t,d-t],X,Y,Z],
      left:[[t,t,t],Z,Y,neg(X)],right:[[w-t,t,t],Z,Y,X],
      top:[[t,t,t],X,Z,neg(Y)],bottom:[[t,h-t,t],X,Z,Y]
    };
    function outer(face,du,dv,width,height,part=0){
      const [a,u,v,n]=frames[face];
      const o=add(add(add(a,n,t/2),u,-du),v,-dv);
      return plate(face+(part?'After':''),names[face]+(part?' · за устьем':''),'outer','face',
        o,u,v,n,width,height,t,{face,mapOffset:[du,dv]});
    }
    const front=outer('front',t,t,w,h);
    outer('back',t,t,w,h);
    const folded=!!p.fold,free=folded&&(!!p.free||Array.isArray(p.fold));
    const boards=!folded?[]:Array.isArray(p.fold)?p.fold:free?p.boards||[]:p.walls||[];
    const side=folded?(free?p.exitSide:boards.length%2?'left':'right'):null;
    if(side==='front'){
      const {x,y,w,h}=QwFrontR3.aperture(p);
      front.holes.push({x,y,w,h,role:'port'})
    }
    for(const face of ['left','right']){
      if(side!==face){outer(face,0,0,D,H);continue}
      const lo=clamp(free?p.exitZ-p.exitW/2:boards.length?boards.at(-1).z+t/2:t,t,d-t);
      const hi=clamp(free?p.exitZ+p.exitW/2:d-t,t,d-t);
      if(!Number.isFinite(lo+hi)||hi<=lo+eps){outer(face,0,0,D,H);warnings.add('Проверьте боковое устье.');continue}
      // A full-height opening disconnects the two strips physically.
      // No basis functions, mass or glued surfaces bridge the opening.
      const first=lo-t>eps,second=d-t-hi>eps;
      if(first)outer(face,0,0,lo-t,H);
      if(second)outer(face,t-hi,0,d-t-hi,H,first?1:0);
      if(!first&&!second)warnings.add('Боковина полностью открыта.');
    }
    outer('top',t,0,w,D);outer('bottom',t,0,w,D);
    if(p.cut>0&&Number.isFinite(p.x)&&Number.isFinite(p.y)){
      for(const driver of folded?[p]:Drivers29.all(p)){
      const wall=DW29.key(driver)!=='front'?plates.find(a=>a.face===DW29.key(driver)&&driver.x-t+a.mapOffset[0]>=-eps&&driver.x-t+a.mapOffset[0]<=a.w+eps):front;
      if(!wall)throw RangeError('На месте динамика находится устье. Переместите динамик.');
      const [du,dv]=wall.mapOffset;
      wall.holes.push(p.contour29?Frame29.opening(p.contour29,driver.x-t+du,driver.y-t+dv):{x:driver.x-t+du,y:driver.y-t+dv,r:p.cut/2,role:'driver'})
      }
    }
    if(folded){
      boards.forEach((b,i)=>{
        const x1=free?b.x1:i%2?t+b.gap:t,x2=free?b.x2:i%2?w-t:w-t-b.gap;
        const z1=free?b.z1:b.z,z2=free?b.z2:b.z,dx=x2-x1,dz=z2-z1;
        const L=Math.hypot(dx,dz),u=[dx/L,0,dz/L];
        plate('partition'+(i+1),'Перегородка №'+(i+1),'partition','partition',
          [x1,t,z1],u,Y,cross(u,Y),L,H,t,{sourceIndex:i});
      });

    }else if(p.vent&&!p.slot){
      for(const tube of [p,...(p.ports20||[])]){
        const face=tube.portWall26||p.portWall26||'front',wall=plates.find(v=>v.face===face);
        if(!wall||!(tube.pd>0)||![tube.px,tube.py].every(Number.isFinite))continue;
        const [du,dv]=wall.mapOffset;
        wall.holes.push({x:tube.px-t+du,y:tube.py-t+dv,r:Bell29.bore(tube)/2,ry:Bell29.bore(tube,true)/2,role:'port'});
      }
      warnings.add('Для круглых труб учтены вырезы в панелях. Изгиб самих труб не моделируется.');
    }else if(Elbow29.on(p)){
      const f=Elbow29.frame(p),{face:k,sw,up,top,end,exit,U,V,N,point:at}=f;
      // The material at a full-span opening can be two disjoint pieces.
      // Keep those plates separate so there is no fictitious bonded bridge.
      const blanks=Elbow29.panels(p).filter(a=>a.face===k);
      const wall=plates.find(a=>a.face===k);
      if(blanks.some(a=>a.opening)){
        const c=f.cut;
        wall.holes.push({x:c.x,y:c.y,w:c.w,h:c.h,role:'port'})
      }else{
        plates.splice(plates.indexOf(wall),1);
        for(const a of blanks){
          const piece=outer(k,t-a.dx,t-a.dy,a.w,a.h,a.strip?1:0);
          piece.holes=wall.holes.filter(h=>h.role==='driver'&&!a.strip).map(h=>
           ({...h,x:h.x+t-wall.mapOffset[0]-a.dx,y:h.y+t-wall.mapOffset[1]-a.dy}));
        }
      }
      plate('shelf','Полка порта','port','shelf',at(t,top+t/2,t),U,N,V,sw,end-t,t);
      plate('riser','Доска после поворота','port','riser',at(t,top,end-t/2),U,neg(V),N,sw,up,t);
      if(p.rib&&p.ribT>0&&p.ribH>0){
        const horiz=p.ribDir==='h',count=p.ribCount===2?2:1,depth=p.ribH;
        for(let i=0;i<count;i++){
          const a=(i?p.ribX2:p.ribX)??((horiz?top+t:t)+(i+1)*(horiz?p.sh:sw)/(count+1));
          const o=horiz?at(t,a,0):at(a,top+t,0);
          plate('fin'+(i+1),'Ребро порта №'+(i+1),'rib','fin',o,N,horiz?U:V,horiz?V:U,
            end,depth,p.ribT,{sourceIndex:i});
          if(!horiz&&p.ribUp)
            plate('return'+(i+1),'Ребро подъёма №'+(i+1),'rib','return',at(a,exit,end),
              N,V,U,depth,up+t+depth,p.ribT,{sourceIndex:i});
        }
      }
    }else if(Dock26.active(p)){
      const f=p.portWall26,off=Dock26.side(p)?t:0,wall=plates.find(v=>v.face===f);
      wall.holes.push({x:p.px-off,y:p.py-off,w:p.sw,h:p.sh,role:'port'});
      if(p.pl>t+eps){
       const U=frames[f][1],Zp=neg(frames[f][3]),X0=p.px-p.sw/2,Y0=p.py-p.sh/2,L=p.pl-t;
       const at=(u,v)=>Dock26.pos(p,t,u,v);
       plate('shelf','Полка порта','port','shelf',at(X0-t,Y0-t/2),U,Zp,Y,p.sw+2*t,L,t);
       plate('ductBottom','Нижняя доска порта','port','ductBottom',at(X0-t,Y0+p.sh+t/2),U,Zp,neg(Y),p.sw+2*t,L,t);
       plate('ductLeft','Левая доска порта','port','ductLeft',at(X0-t/2,Y0),Zp,Y,U,L,p.sh,t);
       plate('ductRight','Правая доска порта','port','ductRight',at(X0+p.sw+t/2,Y0),Zp,Y,neg(U),L,p.sh,t)
      }
    }else if(p.vent&&p.slot){
      const floor=!!p.floor,sw=floor?W:p.sw,sh=p.sh;
      const x0=floor?t:p.px-sw/2,top=floor?h-t-sh:p.py-sh/2;
      const end=p.pl,L=end-t;
      if(![x0,top,sw,sh,L].every(Number.isFinite)||!(sw>0&&sh>0))
        throw new RangeError('Проверьте щель порта.');
      front.holes.push({x:x0+sw/2,y:top+sh/2,w:sw,h:sh,role:'port'});
      const pad=floor?0:t;
      if(L>eps){
        // Internal port plate normals point from the cabinet air to the duct.
        if(!p.side22)plate('shelf','Полка порта','port','shelf',[x0-pad,top-t/2,t],X,Z,Y,sw+2*pad,L,t);
        if(!floor){
          if(!p.side22)plate('ductBottom','Нижняя доска порта','port','ductBottom',[x0-t,top+sh+t/2,t],X,Z,neg(Y),sw+2*t,L,t);
          if(p.side22!=='left')plate('ductLeft','Левая доска порта','port','ductLeft',[x0-t/2,top,t],Z,Y,X,L,sh,t);
          if(p.side22!=='right')plate('ductRight','Правая доска порта','port','ductRight',[x0+sw+t/2,top,t],Z,Y,neg(X),L,sh,t);
        }
      }
      if(p.rib&&end>eps&&p.ribT>0&&p.ribH>0){
        const horiz=p.ribDir==='h',count=p.ribCount===2?2:1,depth=p.ribH;
        const start=horiz?top:x0,span=horiz?sh:sw;
        for(let i=0;i<count;i++){
          const a=(i?p.ribX2:p.ribX)??(start+(i+1)*span/(count+1));
          const o=horiz?[x0,a,0]:[a,top,0];
          plate('fin'+(i+1),'Ребро порта №'+(i+1),'rib','fin',o,Z,horiz?X:Y,horiz?Y:X,
            end,depth,p.ribT,{sourceIndex:i});
        }
      }
    }
    (p.stiffeners||[]).forEach((b,i)=>{
      const frame=frames[b.face];
      if(!frame){warnings.add('Неизвестная стенка у ребра №'+(i+1)+'.');return}
      const [start,U,V,out]=frame,o=add(add(start,U,b.x1),V,b.y1);
      const r=add(mul(U,b.x2-b.x1),V,b.y2-b.y1),L=Math.hypot(...r);
      const u=unit(r),v=neg(out);
      plate('brace'+(i+1),'Ребро стенки №'+(i+1),'rib','brace',o,u,v,cross(u,v),
        L,b.h,b.b,{sourceIndex:i,owner:b.face});
    });
    return plates;
  }

  // In the free layout the board centre line may meet a wall or run
  // into a divider. Fit the end cut to the first actual mating surface.
  // Never extrapolate the centre line across a positive air gap.
  function partitionFaces(P,parts,p,face,warnings){
    const cuts=[];
    for(const s of [-1,1]){
      const e=s<0?P.o:add(P.o,P.u,P.w),dir=mul(P.u,s);
      let offset=0,axis=dir;
      for(const [j,N,D] of [[0,X,p.w],[2,Z,p.d]]){
        if(((Math.abs(e[j]-p.t)<eps&&dir[j]<-eps)||
            (Math.abs(e[j]-D+p.t)<eps&&dir[j]>eps))&&(axis===dir||Math.abs(dir[j])>Math.abs(dot(dir,axis))))
          axis=N;
      }
      for(const Q of parts){
        if(Q===P||Q.kind!=='partition')continue;
        // For equal-thickness boards whose ends share one centre point,
        // cut both ends on the common angle bisector.
        const other=sub(e,Q.o),alongQ=dot(other,Q.u);
        if(Math.abs(dot(other,Q.n))<eps&&(Math.abs(alongQ)<eps||Math.abs(alongQ-Q.w)<eps)){
          const m=sub(dir,mul(Q.u,alongQ<Q.w/2?-1:1));
          if(Math.hypot(...m)>eps){axis=unit(m);break}
        }
        const c=dot(dir,Q.n);
        if(Math.abs(c)<eps)continue;
        const x=(-Math.sign(c)*Q.t/2-dot(sub(e,Q.o),Q.n))/c;
        if(x>eps||x<-Q.t/Math.abs(c)-eps||x<=-P.w+eps)continue;
        const along=dot(sub(add(e,dir,x),Q.o),Q.u);
        if(along<=eps||along>=Q.w-eps)continue;
        axis=Q.n;offset=x;break;
      }
      const dx=-dot(P.n,axis)/dot(dir,axis);
      cuts.push([-1,1].map(k=>add(add(e,P.n,k*P.t/2),dir,offset+k*P.t*dx/2)));
    }
    // A very shallow angle combined with a short board can make the
    // requested bevel longer than the stock. Do not invent such a joint.
    if(cuts[0].some((a,i)=>dot(sub(cuts[1][i],a),P.u)<eps)){
      warnings.add('Проверьте углы подрезки детали «'+P.label+'».');
      for(const i of [0,1])cuts[i]=[-1,1].map(s=>add(add(P.o,P.u,i*P.w),P.n,s*P.t/2));
    }
    const a=[cuts[0][0],cuts[1][0],cuts[1][1],cuts[0][1]],b=a.map(q=>add(q,Y,P.h));
    // A projecting tip cut back to meet a board face shortens the
    // effective centre line. Keep the two tilted flank offsets symmetric.
    const start=mul(add(a[0],a[3]),.5),end=mul(add(a[1],a[2]),.5);
    P.trim={o:start,w:dot(sub(end,start),P.u)};
    face(a,neg(Y));face(b,Y);
    const mid=mul(add(add(a[0],a[1]),add(a[2],a[3])),.25);
    for(let i=0;i<4;i++){
      const j=(i+1)%4,v=sub(a[j],a[i]);
      if(Math.hypot(...v)<eps)continue;
      let n=unit(cross(v,Y));if(dot(sub(a[i],mid),n)<0)n=neg(n);
      face([a[i],a[j],b[j],b[i]],n);
    }
  }
  function surface(P,parts,p,warnings){
    const faces=[];
    const face=(points,n,cut=null)=>faces.push({points,n,cut,...bounds(points)});
    const rect=(a,r,s,n,cut=null)=>face([a,add(a,r),add(add(a,r),s),add(a,s)],n,cut);
    const {o,u,v,n,w,h,t}=P,U=mul(u,w),V=mul(v,h),N=mul(n,t),B=add(o,n,-t/2);
    if(P.kind==='partition')partitionFaces(P,parts,p,face,warnings);
    else{
      for(const s of [-1,1]){
        const a=add(o,n,s*t/2),C=s<0?B:add(add(B,U),V);
        rect(a,U,V,mul(n,s),P.holes.length?{a,u,v,holes:P.holes}:null);
        rect(C,mul(V,-s),N,mul(u,s));
        rect(C,mul(U,-s),N,mul(v,s));
      }
      // A port divider may start at the outer surface of the baffle.
      // Its longitudinal edge bonds to the cut face, not to the void.
      for(const k of P.holes)if(k.w&&k.h){
        const corner=add(add(B,u,k.x-k.w/2),v,k.y-k.h/2);
        const A=mul(u,k.w),D=mul(v,k.h);
        rect(corner,A,N,v);rect(add(corner,D),A,N,neg(v));
        rect(corner,D,N,u);rect(add(corner,A),D,N,neg(u));
      }
    }
    return {faces,...bounds(faces.flatMap(f=>f.points))};
  }
  // Polygon intersections in an orthonormal chart of each contact plane.
  const area2=a=>{
    let s=0;for(let i=0,j=a.length-1;i<a.length;j=i++)s+=a[j][0]*a[i][1]-a[j][1]*a[i][0];
    return s*.5;
  };
  const significant=a=>a.length>=3&&Math.abs(area2(a))>1e-8;
  function half(poly,line,side=1){
    const result=[];
    if(!poly.length)return result;
    const dist=q=>{
      const s=(q[0]*line[0]+q[1]*line[1]-line[2])*side;
      return Math.abs(s)<eps?0:s;
    };
    let a=poly.at(-1),d=dist(a);
    for(const b of poly){
      const e=dist(b);
      if(d*e<0){const t=d/(d-e);result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
      if(e>=0)result.push(b);
      a=b;d=e;
    }
    return result;
  }
  function lines(poly){
    const s=Math.sign(area2(poly));
    return poly.map(([x,y],i)=>{
      const [a,b]=poly[(i+1)%poly.length],r=s/Math.hypot(x-a,y-b);
      const u=(y-b)*r,v=(a-x)*r;
      return [u,v,u*x+v*y];
    });
  }
  function intersect(a,ls){
    for(const l of ls){a=half(a,l);if(a.length<3)return []}
    return a;
  }
  function direction(a){
    let best=0,u,v;
    for(let i=0;i<a.length;i++){
      const p=a[i],q=a[(i+1)%a.length],x=q[0]-p[0],y=q[1]-p[1],l=x*x+y*y;
      if(l>best){best=l;u=x;v=y}
    }
    best=Math.sqrt(best);return [u/best,v/best];
  }
  function span(a,u,v){
    let lo=Infinity,hi=-Infinity;
    for(const p of a){const s=p[0]*u+p[1]*v;if(s<lo)lo=s;if(s>hi)hi=s}
    return [lo,hi];
  }
  function removeHole(poly,cut,k,project,warnings){
    const a=add(add(cut.a,cut.u,k.x),cut.v,k.y);
    if(k.outline){
      const [u,v]=direction(poly),[x,y]=project(a),cx=u*x+v*y,cy=-v*x+u*y;
      const [lo,hi]=span(poly,-v,u),[l,r]=span(poly,u,v);
      const [i,j]=project(add(a,cut.u,1)),[m,n]=project(add(a,cut.v,1)),theta=k.angle*Math.PI/180;
      const dx=(i-x)*Math.cos(theta)+(m-x)*Math.sin(theta),dy=(j-y)*Math.cos(theta)+(n-y)*Math.sin(theta);
      const angle=Math.atan2(u*dy-v*dx,u*dx+v*dy)*180/Math.PI;
      const region=Frame29.span(k.outline,angle,lo-cy,hi-cy);
      if(!region||r<=cx+region[0]+eps||l>=cx+region[1]-eps)return [poly];
      warnings.add('Контакт пересекает вырез. Оставлены только участки полной ширины.');
      return [half(poly,[u,v,cx+region[0]],-1),half(poly,[u,v,cx+region[1]],1)].filter(significant)
    }
    if(k.r){
      // Support of the part of the cutout inside the contact strip.
      // Express the ellipse in the local longitudinal/transverse axes.
      const [u,v]=direction(poly),[x,y]=project(a),cx=u*x+v*y,cy=-v*x+u*y;
      const [lo,hi]=span(poly,-v,u),[l,r]=span(poly,u,v);
      const [i,j]=project(add(a,cut.u,k.r)),[m,n]=project(add(a,cut.v,k.ry??k.r));
      const p=u*(i-x)+v*(j-y),q=u*(m-x)+v*(n-y);
      const s=-v*(i-x)+u*(j-y),t=-v*(m-x)+u*(n-y);
      const X=Math.hypot(p,q),Y=Math.hypot(s,t),kxy=p*s+q*t;
      if(!(X>eps&&Y>eps)||lo>=cy+Y-eps||hi<=cy-Y+eps)return [poly];
      const support=sign=>{
        const z=Math.min(hi-cy,Math.max(lo-cy,sign*kxy/X));
        return cx+kxy*z/(Y*Y)+sign*Math.abs(p*t-q*s)/Y*Math.sqrt(Math.max(0,1-(z/Y)**2))
      };
      const a0=support(-1),a1=support(1);
      if(r<=a0+eps||l>=a1-eps)return [poly];
      warnings.add('Контакт пересекает вырез. Оставлены только участки полной ширины.');
      return [half(poly,[u,v,a0],-1),half(poly,[u,v,a1])].filter(significant);
    }
    const box=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
      project(add(add(a,cut.u,k.w*i/2),cut.v,k.h*j/2)));
    const ls=lines(box);
    if(!significant(intersect(poly,ls)))return [poly];
    const out=[];
    for(const l of ls){
      const exterior=half(poly,l,-1);if(significant(exterior))out.push(exterior);
      poly=half(poly,l);
    }
    return out;
  }
  function contact(A,B,i,j,seams,warnings){
    if(separated(A,B)||dot(A.n,B.n)>-1+1e-11)return;
    const O=A.points[0],N=A.n;
    if(B.points.some(b=>Math.abs(dot(sub(b,O),N))>eps))return;
    const U=unit(sub(A.points[1],O)),V=cross(N,U);
    const project=p=>{const z=sub(p,O);return [dot(z,U),dot(z,V)]};
    const poly=intersect(A.points.map(project),lines(B.points.map(project)));
    if(!significant(poly))return;
    let patches=[poly];
    for(const cut of [A.cut,B.cut])if(cut)for(const k of cut.holes)
      patches=patches.flatMap(a=>removeHole(a,cut,k,project,warnings));
    for(const patch of patches){
      let [u,v]=direction(patch);
      const axis=add(mul(U,u),V,v);
      if(axis.find(x=>Math.abs(x)>eps)<0){u=-u;v=-v}
      // Integrate an oblique/trapezoidal pad as a centred chord of the
      // same area. Its endpoints stay on the actual contact footprint.
      const [lo,hi]=span(patch,-v,u),cy=(lo+hi)*.5;
      if(hi-lo<eps)continue;
      let left=Infinity,right=-Infinity;
      for(let k=0;k<patch.length;k++){
        const a=patch[k],b=patch[(k+1)%patch.length];
        const d=-a[0]*v+a[1]*u-cy,e=-b[0]*v+b[1]*u-cy;
        if(d*e>0||d===e)continue;
        const t=d/(d-e),x=(a[0]+(b[0]-a[0])*t)*u+(a[1]+(b[1]-a[1])*t)*v;
        left=Math.min(left,x);right=Math.max(right,x);
      }
      const L=right-left;if(!(L>eps))continue;
      const point=x=>metres(add(add(O,U,x*u-cy*v),V,x*v+cy*u));
      const area=Math.abs(area2(patch));
      seams.push({a:i,b:j,p:point(left),q:point(right),width:.001*area/L,
        normal:N,across:add(mul(U,-v),V,u),area:area*1e-6});
    }
  }
  function build(p){
    const warnings=new Set(),plates=solids(p,warnings),seams=[];
    const surfaces=plates.map(P=>surface(P,plates,p,warnings));
    for(let i=0;i<plates.length;i++)for(let j=i+1;j<plates.length;j++){
      const A=surfaces[i],B=surfaces[j];
      if(separated(A,B))continue;
      for(const a of A.faces)for(const b of B.faces)contact(a,b,i,j,seams,warnings);
    }
    const connected=new Set([0]);
    for(let size=-1;size!==connected.size;){
      size=connected.size;
      for(const {a,b} of seams)if(connected.has(a)||connected.has(b)){connected.add(a);connected.add(b)}
    }
    plates.forEach((a,i)=>{
      if(!connected.has(i))warnings.add('Нет связи с корпусом у детали «'+a.label+'».');
      if(a.trim){a.o=a.trim.o;a.w=a.trim.w;delete a.trim}
      a.o=metres(a.o);a.mapOffset=a.mapOffset.map(x=>x*.001);
      a.w*=.001;a.h*=.001;a.t*=.001;
      for(const k of a.holes){
        for(const f of ['x','y','w','h','r','ry'])if(k[f]!=null)k[f]*=.001;
        if(k.outline){
          const s=k.outline;
          k.outline={...s,w:s.w*.001,h:s.h*.001,r:s.r*.001}
        }
      }
    });
    return {plates,seams,warnings:[...warnings]};
  }
  return {build};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Mesh13;
