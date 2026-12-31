const BraceGeometry = (()=>{
  'use strict';
  const EPS=1e-7;
  const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const delta=(x,a,b)=>Math.max(a-x,0,x-b);
  function prism(u,v,k,lo,hi,x1,y1,x2,y2,b){
    const len=Math.hypot(x2-x1,y2-y1);
    if(!(len>EPS&&hi>lo&&b>EPS)||![len,b,lo,hi].every(Number.isFinite))return null;
    const c=[0,0,0],dir=[0,0,0],normal=[0,0,0];
    c[u]=(x1+x2)/2;c[v]=(y1+y2)/2;c[k]=(lo+hi)/2;
    dir[u]=(x2-x1)/len;dir[v]=(y2-y1)/len;
    normal[u]=-dir[v];normal[v]=dir[u];
    const axis=[dir,normal,[X,Y,Z][k]],half=[len/2,b/2,(hi-lo)/2];
    return {c,axis,half,k,lo,hi};
  }
  function stock(p,s){
    if(!s)return null;
    const {w,h,d,t}=p,{face,x1,y1,x2,y2,b}=s;
    const planes={front:[0,1,2,t,t+s.h],back:[0,1,2,d-t-s.h,d-t],
      left:[2,1,0,t,t+s.h],right:[2,1,0,w-t-s.h,w-t],
      top:[0,2,1,t,t+s.h],bottom:[0,2,1,h-t-s.h,h-t]};
    const plane=planes[face];
    if(!Array.isArray(plane))return null;
    return prism(...plane,x1+t,y1+t,x2+t,y2+t,b);
  }
  function box(x0,y0,z0,x1,y1,z1){
    return {c:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],axis:[X,Y,Z],
      half:[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2]};
  }
  // Exact oriented-box separating-axis test with all 3+3+9 axes.
  function overlap(a,b){
    if(!a||!b)return false;
    const d=a.c.map((x,i)=>x-b.c[i]);
    function separates(n){
      const size=Math.hypot(...n);if(size<1e-10)return false;
      let margin=0;
      for(let j=0;j<3;j++)margin+=Math.abs(dot(a.axis[j],n))*a.half[j]+Math.abs(dot(b.axis[j],n))*b.half[j];
      return Math.abs(dot(d,n))>=margin-EPS*size
    }
    for(const n of a.axis)if(separates(n))return false;
    for(const n of b.axis)if(separates(n))return false;
    for(const n of a.axis)for(const m of b.axis)if(separates(cross(n,m)))return false;
    return true
  }
  // A side brace is an oriented rectangle in x,z or y,z extruded along
  // the remaining axis. Project the cylinder onto that rectangle by first
  // resolving the perpendicular offset, then clipping to the projected strip.
  function clip(poly,k,bound,sign){
    const out=[];
    let a=poly.at(-1);
    for(const b of poly){
      const da=(a[k]-bound)*sign,db=(b[k]-bound)*sign;
      if((da<0)!==(db<0)){
        const q=da/(da-db);
        out.push([a[0]+q*(b[0]-a[0]),a[1]+q*(b[1]-a[1])])
      }
      if(db>=0)out.push(b);
      a=b;
    }
    return out;
  }
  function footprint(a){
    const u=1-a.k;
    return [[1,1],[1,-1],[-1,-1],[-1,1]].map(([m,n])=>[u,2].map(j=>
      a.c[j]+m*a.axis[0][j]*a.half[0]+n*a.axis[1][j]*a.half[1]))
  }
  function span(a,x,y,r,ry=r){
    if(!a||!(r>=0))return null;
    if(a.k===2){
      const d=[x-a.c[0],y-a.c[1],0];
      const du=Math.max(Math.abs(dot(d,a.axis[0]))-a.half[0],0);
      const dv=Math.max(Math.abs(dot(d,a.axis[1]))-a.half[1],0);
      if(r===ry)return Math.hypot(du,dv)<=r+EPS*.01?[a.lo,a.hi]:null;
      // Normalize both axes. Test the unit circle against every edge of
      // the transformed stock, including a centre inside the rectangle.
      if(du===0&&dv===0)return [a.lo,a.hi];
      const p=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([m,n])=>[0,1].map(j=>
        (-d[j]+m*a.axis[0][j]*a.half[0]+n*a.axis[1][j]*a.half[1])/(j?ry:r)));
      let [u,v]=p.at(-1);
      for(const [w,h] of p){
        const i=w-u,j=h-v,t=Math.max(0,Math.min(1,-(u*i+v*j)/(i*i+j*j||1)));
        if((u+t*i)**2+(v+t*j)**2<=1+1e-10)return [a.lo,a.hi];
        u=w;v=h
      }
      return null;
    }
    const other=a.k===0?x:y, pos=a.k===0?y:x;
    const off=delta(other,a.lo,a.hi);
    const across=a.k===0?r:ry,along=a.k===0?ry:r;
    if(off>across)return null;
    const half=along*Math.sqrt(Math.max(0,1-(off/across)**2));
    const f=clip(clip(footprint(a),0,pos-half,1),0,pos+half,-1);
    if(!f.length)return null;
    const bounds=f.map(v=>v[1]);return [Math.min(...bounds),Math.max(...bounds)];
  }
  function cylinder(a,x,y,r,z0,z1,ry=r){
    if(!(r>EPS&&z1-z0>EPS))return false;
    const range=span(a,x,y,r-EPS,ry-EPS);
    return !!range&&range[1]>z0+EPS&&range[0]<z1-EPS;
  }
  function driver(a,p){
    if(p.contour29){
      if(Frame29.prism(p,p,a)<-EPS)return 'габарит корзины динамика';
      return ''
    }
    const {x,y,t,depth}=p;
    const r=(p.diam||p.cut||0)/2;
    const front=p.cut>0?p.cut/2:r*.884;
    const dims=p.dims||{},md=dims.d>0?dims.d:p.magnetDiam,ml=dims.e>0?dims.e:p.magnetDepth;
    const rMotor=md>0?md/2:.476*r;
    const zMotor=Math.max(t,ml>0?depth-ml:depth*.65);
    const shell=(radius,zStart,zEnd)=>radius>EPS&&zEnd-zStart>EPS&&(dims.square?
      overlap(a,box(x-radius,y-radius,zStart,x+radius,y+radius,zEnd)):
      cylinder(a,x,y,radius,zStart,zEnd));
    if(shell(rMotor,zMotor,depth))return 'магнит динамика';
    if(shell(front,t,.075*depth))return 'вырез динамика';
    // Conservative stepped envelope of the illustrative basket, not CAD.
    const z0=Math.max(t,.07*depth),z1=Math.min(zMotor,.615*depth);
    if(shell(front,t,Math.min(t+1,zMotor)))return 'вырез динамика';
    for(let i=0;i<12&&z1>z0;i++){
      const radius=front+(.422*r-front)*(i/12);
      if(shell(radius,z0+(z1-z0)*i/12,z0+(z1-z0)*(i+1)/12))return 'корзина динамика'
    }
    if(shell(.436*r,z1,zMotor))return 'основание корзины динамика';
    return '';
  }
  function conflict(p,index){
    const legs=p.stiffeners||[],s=legs[index],a=stock(p,s);
    if(!a)return 'Проверьте размеры ребра';
    for(let i=0;i<index;i++)
      if(overlap(a,stock(p,legs[i])))return 'Пересечение с ребром №'+(i+1);
    if(p.bp22?.slot41?.active||p.bp22?.frontSlot42?.active||p.bp22?.rearSlot42?.active)
      return 'Для щели БП уберите рёбра';
    if(p.bp22){
      const {t,w,h,d,bp22:b}=p,x=t+b.rear;
      if(overlap(a,box(x,t,t,x+t,h-t,d-t)))return 'Пересечение с перегородкой БП';
      const center=x+t;
      const rot=([x,y,z])=>[z,y,-x], turn=o=>({...o,k:2-o.k,c:[o.c[2],o.c[1],center-o.c[0]],axis:o.axis.map(rot),lo:o.k?o.lo:center-o.hi,hi:o.k?o.hi:center-o.lo});
      const head=turn(a),hit=driver(head,{...p,x:d/2,y:h/2});
      const reach=-Math.max(p.flange||0,p.xmax||0);
      const flange=p.contour29?Frame29.prism(p,{x:d/2,y:h/2},head,[[p.contour29.frame,reach,0,p.contour29.angle]])<-EPS:cylinder(head,d/2,h/2,p.diam/2,reach,0);
      if(hit||flange)return 'Пересечение с динамиком';
      for(const front of (b.order===4?[true]:[false,true])){
        const width=front?w-3*t-b.rear:b.rear;
        const inset=front?driverExtension(p)+(p.xmax||0):Math.max(0,p.depth-t)+p.ventMin;
        const cx=front?w-t-(width-inset)/2:t+(width-inset)/2;
        if(cylinder(a,cx,h/2,(front?b.df:b.dr)/2+3,t,front?b.lf:b.lr))return 'Пересечение с трубой БП';
      }
      return ''
    }
    for(const head of Drivers29.all(p)){
      const hit=driver(a,Drivers29.local(p,head));
      if(hit)return 'Занятая область — '+hit
    }
    const {w,d,h,t,pl}=p;
    if(p.vent&&!p.slot){
      for(const v of [p,...(p.ports20||[])]){
        const face=v.portWall26||p.portWall26,side=face==='left'||face==='right';
        const flat=face==='top'||face==='bottom';
        const swap=flat?([x,y,z])=>[x,z,y]:([x,y,z])=>[z,y,x];
        const b=side||flat?{...a,k:flat?[0,2,1][a.k]:2-a.k,c:swap(a.c),axis:a.axis.map(swap)}:a;
        const L=flat?h:side?w:d,rev=face==='right'||face==='back'||face==='bottom';
        const a0=Math.max(t,Bell29.outside(v)),a1=v.pl-Bell29.inside(v);
        for(const [lo,hi,r] of [[t,a0,Bell29.outside(v)],[a0,a1,0],[a1,v.pl,Bell29.inside(v)]]){
          if(hi>lo&&cylinder(b,v.px,v.py,v.pd/2+3+r,rev?L-hi:lo,rev?L-lo:hi,Tube29.height(v)/2+3+r))return 'Пересечение с трубой №'+(v.tubeId28||1);
        }
      }
    }else if(Elbow29.on(p)){
      const f=Elbow29.frame(p);
      if(f.blocks().some(b=>overlap(a,box(...b))))return 'Пересечение с Г-образным портом';
      if(overlap(a,box(...f.box(t,f.exit-1e-4,f.end,f.W-t,f.exit,f.D-t))))
        return 'Ребро перекрывает внутреннее устье Г-образного порта';
    }else if(p.vent&&pl>t){
      if(p.slot){
        const duct=p.floor?box(t,h-2*t-p.sh,t,w-t,h-t,pl):
          box(p.px-p.sw/2-t,p.py-p.sh/2-t,t,p.px+p.sw/2+t,p.py+p.sh/2+t,pl);
        if(overlap(a,duct))return 'Пересечение со щелевым портом';
      }
    }
    if(p.fold){
      if(p.exitSide==='front')return 'Фасадный возврат пока доступен без рёбер.';
      const free=p.free||Array.isArray(p.fold);
      const walls=Array.isArray(p.fold)?p.fold:free?p.boards||[]:p.walls||[];
      for(let i=0;i<walls.length;i++){
        const b=walls[i],x1=free?b.x1:i%2?t+b.gap:t,x2=free?b.x2:i%2?w-t:w-t-b.gap;
        const board=prism(0,2,1,t,h-t,x1,free?b.z1:b.z,x2,free?b.z2:b.z,t);
        if(overlap(a,board))return 'Пересечение с перегородкой №'+(i+1);
      }
      const side=free?p.exitSide:walls.length%2?'left':'right';
      const z0=free?p.exitZ-p.exitW/2:(walls.length?walls.at(-1).z+t/2:t);
      const z1=free?p.exitZ+p.exitW/2:d-t;
      // No substrate on the wall over the open mouth. A perpendicular
      // stiffener can also protrude right up to the opening from another face.
      const slab=side==='left'?box(t,t,z0,t+1e-4,h-t,z1):box(w-t-1e-4,t,z0,w-t,h-t,z1);
      if(z1>z0&&overlap(a,slab))return 'Ребро перекрывает боковое устье';
    }
    return '';
  }
  function ventGap(p,index,radius){
    const a=stock(p,(p.stiffeners||[])[index]),s=span(a,p.x,p.y,radius);
    return !s||s[1]<p.depth?Infinity:Math.max(0,s[0]-p.depth);
  }
  function mask(p,index,spec){
    const a=stock(p,(p.stiffeners||[])[index]),z0=p.depth,z1=z0+spec;
    if(!a||!(spec>0))return ()=>false;
    if(a.k===2){
      if(a.lo>=z1||a.hi<z0)return ()=>false;
      return (x,y)=>{
        const dx=x-a.c[0],dy=y-a.c[1];
        return Math.abs(dx*a.axis[0][0]+dy*a.axis[0][1])<=a.half[0]&&
               Math.abs(dx*a.axis[1][0]+dy*a.axis[1][1])<=a.half[1];
      }
    }
    const f=clip(clip(footprint(a),1,z0,1),1,z1,-1);
    if(!f.length||f.every(v=>v[1]>=z1))return ()=>false;
    const coords=f.map(v=>v[0]),low=Math.min(...coords),high=Math.max(...coords);
    return a.k===0?(x,y)=>x>=a.lo&&x<=a.hi&&y>=low&&y<=high:
      (x,y)=>x>=low&&x<=high&&y>=a.lo&&y<=a.hi;
  }
  // Actual glued rectangles in local wall coordinates. Contacts are derived
  // from the solid stock, never from the duct's bounding box (mostly air).
  // An edge or a corner merely grazing a panel has no bonded area.
  function contacts(p,solids){
    const {w,d,h,t}=p,W=w-2*t,H=h-2*t,D=d-2*t;
    const faces={front:[],back:[],left:[],right:[],top:[],bottom:[]};
    if(!(W>0&&H>0&&D>0))return faces;
    // Internal chamfers or roundovers remove mass from the downstream
    // board only. The external cut is entirely within the baffle.
    let cut=0;
    if(p.vent&&p.slot&&p.bevelInner>0){
      const shape=typeof portGeometry==='function'?portGeometry:
        typeof module==='object'&&module.exports&&typeof require==='function'?require('./physics.js').portGeometry:null;
      if(shape)cut=shape(p).innerCutMm3||0;
    }
    const cutAt=p.floor?(p.bend?'riser':'shelf'):p.sh>p.sw?'sides':'shelves';
    const size=[W,H,D],planes=[
      ['front',0,1,2,-1],['back',0,1,2,1],['left',2,1,0,-1],
      ['right',2,1,0,1],['top',0,2,1,-1],['bottom',0,2,1,1]
    ];
    const flush=(a,b)=>Math.abs(a-b)<=1e-6;
    function project(a,kind,label,owner,extra){
      if(!a||!a.half.every(x=>Number.isFinite(x)&&x>EPS))return;
      // Capture the same physical boards that produce the line supports.
      // No reconstruction from a face's bounding rectangle or a glue line.
      if(solids)solids.push({stock:a,kind,label,owner});
      const patches=[];
      for(const [face,u,v,k,sign] of planes){
        const normal=a.axis.findIndex(n=>Math.abs(n[k])>1-1e-13);
        if(normal<0||!flush(a.c[k]+sign*a.half[normal],t+(sign>0?size[k]:0)))continue;
        // A fin continues through the aperture, not onto the front panel.
        if(face==='front'&&kind==='rib')continue;
        const axes=[0,1,2].filter(j=>j!==normal);
        const thickness=kind==='partition'&&p.bp22?0:kind==='riser'?2:kind==='ductLeft'||kind==='ductRight'||kind==='return'?0:
          kind==='rib'&&p.ribDir!=='h'?0:1;
        if(axes[0]===thickness||(normal===thickness&&a.half[axes[0]]<a.half[axes[1]]))axes.reverse();
        const [i,j]=axes,x=a.c[u]-t,y=a.c[v]-t;
        let dx=a.axis[i][u]*a.half[i],dy=a.axis[i][v]*a.half[i];
        if(dx<0||(!dx&&dy<0)){dx=-dx;dy=-dy}
        const b=2*a.half[j],depth=2*a.half[normal];
        if(![x,y,dx,dy].every(Number.isFinite))continue;
        const ex=Math.abs(dx)+Math.abs(a.axis[j][u])*b/2;
        const ey=Math.abs(dy)+Math.abs(a.axis[j][v])*b/2;
        if(x<ex-1e-6||x+ex>size[u]+1e-6||y<ey-1e-6||y+ey>size[v]+1e-6)continue;
        const rib={face,x1:x-dx,y1:y-dy,x2:x+dx,y2:y+dy,b,h:depth,kind,label,contact:true};
        const length=2*a.half[i];
        // A through-web is loaded axially. The opposite plate's local
        // compliance limits its contribution. Short fins have no such tie.
        if(flush(depth,size[k])){
          const across=Math.abs(dy)>Math.abs(dx);
          rib.tie={span:across?size[u]:size[v],at:across?x:y,length,depth};
        }
        if(extra)extra(rib,length);
        patches.push({rib,area:b*length});
      }
      // Partition the actual wood between its glued faces. Equal effective
      // projection depth conserves volume, including a return touching
      // both the floor and rear. A user rib already has its entire mass on
      // the owner panel. On other faces it contributes stiffness only.
      const area=patches.reduce((s,v)=>s+v.area,0);
      if(!area)return;
      const loss=kind===cutAt?cut:
        (cutAt==='shelves'&&(kind==='shelf'||kind==='ductBottom'))||
        (cutAt==='sides'&&(kind==='ductLeft'||kind==='ductRight'))?cut/2:0;
      const effectiveH=(8*a.half[0]*a.half[1]*a.half[2]-loss)/area;
      for(const {rib} of patches){
        if(rib.face===owner)continue;
        rib.effectiveH=effectiveH;
        rib.massH=owner?0:effectiveH;
        faces[rib.face].push(rib);
      }
    }
    if(p.bp22){
      const x=t+p.bp22.rear;
      project(box(x,t,t,x+t,h-t,d-t),'partition','Перегородка БП · X '+(+x.toFixed(2))+' мм');
      const aperture=p.contour29?Frame29.area(p.contour29.cut):Math.PI*Math.pow((p.cut||p.diam*.88)/2,2);
      for(const rows of Object.values(faces))for(const item of rows)if(item.kind==='partition')item.massH*=Math.max(0,1-aperture/(D*H));
    }
    const manual=p.stiffeners||[];
    manual.forEach((s,i)=>project(stock(p,s),'brace','Ребро стенки №'+(i+1),s.face));
    if(p.fold){
      const free=p.free||Array.isArray(p.fold);
      const boards=Array.isArray(p.fold)?p.fold:free?p.boards||[]:p.walls||[];
      boards.forEach((b,i)=>{
        const x1=free?b.x1:i%2?t+b.gap:t,x2=free?b.x2:i%2?w-t:w-t-b.gap;
        const a=prism(0,2,1,t,h-t,x1,free?b.z1:b.z,x2,free?b.z2:b.z,t);
        project(a,'partition','Перегородка №'+(i+1));
      });
      return faces;
    }
    if(!(p.vent&&p.slot&&p.pl>t))return faces;
    if(Elbow29.on(p)){
      const f=Elbow29.frame(p),{sw,end,exit,top,up,edge}=f;
      project(box(...f.shelf),'shelf','Полка порта');
      project(box(...f.riser),'riser','Доска после поворота');
      if(!p.rib||!(p.ribT>0&&p.ribH>0))return faces;
      const horizontal=p.ribDir==='h',reach=horizontal?sw:p.sh,depth=p.ribH;
      const full=flush(depth,reach),count=p.ribCount===2?2:1;
      for(let i=0;i<count;i++){
        const a=i?p.ribX2:p.ribX;
        if(!Number.isFinite(a))continue;
        const lo=a-p.ribT/2,hi=a+p.ribT/2;
        const low=horizontal?f.box(t,lo,t,t+depth,hi,end):f.box(lo,top+t,t,hi,top+t+depth,end);
        project(box(...low),'rib','Ребро порта №'+(i+1),null,(rib,length)=>{
          if(full&&!horizontal&&rib.face===edge)rib.tie={span:sw,at:a-t,length,depth}
        });
        if(!horizontal&&p.ribUp){
          project(box(...f.box(lo,exit,end,hi,top+t+depth,end+depth)),'return','Ребро подъёма №'+(i+1),null,rib=>{
            if(full&&rib.face===Elbow29.opposite(f.face))rib.tie={span:sw,at:a-t,length:up,depth}
          })
        }
      }
      return faces
    }
    const floor=!!p.floor,sw=floor?W:p.sw,sh=p.sh;
    const x0=floor?t:p.px-sw/2,top=floor?h-t-sh:p.py-sh/2;
    const end=p.pl;
    if(!(sw>0&&sh>0&&end>t&&end<=d-t+1e-6&&x0>=t-EPS&&x0+sw<=w-t+EPS&&
         top>=(p.side22?t:2*t)-EPS&&top+sh<=h-t+EPS))return faces;
    const pad=floor?0:t;
    if(!p.side22)project(box(x0-pad,top-t,t,x0+sw+pad,top,end),'shelf','Полка порта');
    if(!floor){
      if(!p.side22)project(box(x0-t,top+sh,t,x0+sw+t,top+sh+t,end),'ductBottom','Нижняя доска порта');
      if(p.side22!=='left')project(box(x0-t,top,t,x0,top+sh,end),'ductLeft','Левая доска порта');
      if(p.side22!=='right')project(box(x0+sw,top,t,x0+sw+t,top+sh,end),'ductRight','Правая доска порта');
    }
    if(!p.rib||!(p.ribT>0&&p.ribH>0))return faces;
    const horizontal=p.ribDir==='h',reach=horizontal?sw:sh;
    const count=p.ribCount===2?2:1,land=p.ribT/2,depth=p.ribH;
    const from=horizontal?top:x0,span=horizontal?sh:sw;
    if(depth>reach+EPS)return faces;
    const positions=[p.ribX??(from+span/(count+1)),p.ribX2??(from+span*2/3)];
    for(let i=0;i<count;i++){
      const centre=positions[i];
      if(!(centre>=from+land-EPS&&centre<=from+span-land+EPS)||
         (i&&Math.abs(centre-positions[0])<2*land-EPS))continue;
      const lo=centre-land,hi=centre+land,full=flush(depth,reach);
      const low=horizontal?box(x0,lo,t,x0+depth,hi,end):box(lo,top,t,hi,top+depth,end);
      project(low,'rib','Ребро порта №'+(i+1),null,(rib,length)=>{
        if(floor&&full&&!horizontal&&rib.face==='bottom')
          rib.tie={span:sw,at:centre-x0,length,depth};
      });
    }
    return faces;
  }
  return {conflict,ventGap,mask,contacts};
})();
function braceContacts(p,solids){return BraceGeometry.contacts(p,solids)}
function braceConflict(p,index){return BraceGeometry.conflict(p,index)}
function braceVentGap(p,index,radius=0){return BraceGeometry.ventGap(p,index,radius)}
function braceVentMask(p,index,spec){return BraceGeometry.mask(p,index,spec)}
if(typeof module!=='undefined'&&module.exports)module.exports={braceConflict,braceVentGap,braceVentMask,braceContacts};

;
/* RIS Box · Wall vibration viewer and rib editor.
 * World coordinates and rib endpoints use millimetres. Plate values use μm.
 * The same affine projection drives rendering and hit testing on all six sides.
 */
function makeWallView(canvas,onChange,onSelect,onCamera){
  'use strict';
  const g=canvas.getContext('2d'),tau=2*Math.PI;
  const home=[.58,.37],poses={front:[0,0],back:[Math.PI,0],left:[-Math.PI/2,0],
    right:[Math.PI/2,0],top:[0,Math.PI/2],bottom:[0,-Math.PI/2]};
  let [az,el]=home,zoom=1,panX=0,panY=0,W=0,H=0,scale=1,frame=0,orbit=null;
  const share=()=>onCamera?.({az,el,zoom,panX,panY});
  let p=null,faces=[],opts={},visible=[],drag=null,hover=null,focused='',range=1;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const len=([x,y])=>Math.hypot(x,y);
  const delta=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const distance=(a,b)=>len(delta(a,b));
  const along=(a,d,k)=>[a[0]+d[0]*k,a[1]+d[1]*k];
  const mix=(a,b,u)=>a+(b-a)*u;
  const lut=Array.from({length:1024},(_,i)=>makeWallView.rgb(i/1023));
  const images=new Map();
  function linear(x,y,a,b,...colors){
    const fill=g.createLinearGradient(x,y,a,b);
    colors.forEach((v,i)=>fill.addColorStop(i/(colors.length-1),v));
    return fill;
  }
  function poly(points,fill,edge,width=1,close=true){
    g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    if(close)g.closePath();
    if(fill){g.fillStyle=fill;g.fill()}
    if(edge){g.lineWidth=width;g.strokeStyle=edge;g.stroke()}
  }
  const line=(a,b,color,width)=>poly([a,b],null,color,width,false);
  function circle(x,y,r,fill,edge,width=1){
    if(!(r>0))return;
    g.beginPath();g.arc(x,y,r,0,tau);
    if(fill){g.fillStyle=fill;g.fill()}
    if(edge){g.lineWidth=width;g.strokeStyle=edge;g.stroke()}
  }
  // Rasterize the scalar field before mapping it to colour. Interpolating
  // coloured pixels directly would lose intermediate values between nodes.
  function heat(f){
    if(images.has(f.id))return images.get(f.id);
    const {cols,rows,map}=f.response||{};
    let mask=f.response?.mask;
    if(!(map&&cols>=1&&rows>=1))return null;
    const c=document.createElement('canvas'),aspect=f.width/f.height;
    c.dataset.plate=f.id;
    // Cap texture memory on a cut shell. This only changes the canvas
    // oversampling, never the element mesh or the 81 x 81 displacement data.
    const count=opts.surface?.cache.panels.length||1;
    const side=clamp(Math.floor(Math.sqrt(24*1024*1024/(4*count))),96,336);
    const width=c.width=Math.round(clamp(side*aspect,96,side));
    const height=c.height=Math.round(clamp(side/aspect,96,side));
    const ctx=c.getContext('2d'),img=ctx.createImageData(width,height);
    const nodes=new Float32Array(cols*rows);
    const nested=Array.isArray(map[0])||ArrayBuffer.isView(map[0]);
    for(let i=0;i<nodes.length;i++){
      const n=nested?map[Math.floor(i/cols)]?.[i%cols]:map[i];
      nodes[i]=!opts.zero&&Number.isFinite(n)?Math.abs(n)/range:0;
    }
    if(!mask&&f.holes?.length){
      // The rectangular solver stores zero at cutout nodes for legacy
      // callers. Do not interpolate those placeholders into the material.
      mask=new Uint8Array(nodes.length);
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const x=f.width*i/(cols-1),y=f.height*j/(rows-1);
        const hole=f.holes.some(q=>q.outline?Frame29.within(q,x,y):q.r?
          ((x-q.x)/q.r)**2+((y-q.y)/(q.ry??q.r))**2<=1+1e-12:
          Math.abs(x-q.x)<=q.w/2&&Math.abs(y-q.y)<=q.h/2);
        if(hole)nodes[j*cols+i]=0;
        else mask[j*cols+i]=1
      }
    }
    const xStep=(cols-1)/(width-1),yStep=(rows-1)/(height-1);
    for(let y=0;y<height;y++){
      const vy=y*(rows-1)/(height-1),j=Math.floor(vy),v=vy-j;
      const rowA=j*cols,rowB=Math.min(j+1,rows-1)*cols;
      for(let x=0;x<width;x++){
        const ux=x*(cols-1)/(width-1),i=Math.floor(ux),u=ux-i,i2=Math.min(i+1,cols-1);
        const a=mix(nodes[rowA+i],nodes[rowA+i2],u);
        const b=mix(nodes[rowB+i],nodes[rowB+i2],u);
        // At a free hole edge a missing neighbour is not zero displacement.
        const z=mask?mix(mix(mask[rowA+i],mask[rowA+i2],u),mix(mask[rowB+i],mask[rowB+i2],u),v):1;
        const value=z>1e-10?Math.min(1,mix(a,b,v)/z):0,level=Math.round(value*10);
        const color=lut[Math.round(1023*value)];
        // Antialias isolines using the local bilinear gradient.
        const du=mix(nodes[rowA+i2]-nodes[rowA+i],nodes[rowB+i2]-nodes[rowB+i],v)*xStep;
        const dv=(b-a)*yStep,diff=value-level*.1;
        const grad2=du*du+dv*dv;
        const strength=level>0&&level<10&&grad2>1e-16 ? .18*Math.max(0,1-diff*diff/grad2) : 0;
        const k=4*(y*width+x);
        for(let n=0;n<3;n++)img.data[k+n]=mix(color[n],255,strength);
        img.data[k+3]=255;
      }
    }
    ctx.putImageData(img,0,0);images.set(f.id,c);return c;
  }
  function geometry(){
    const {w,h,d}=p;
    const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
    const sx=Math.abs(w*ca)+Math.abs(d*sa);
    const sy=h*ce+Math.abs(w*sa*se)+Math.abs(d*ca*se);
    const margin=Math.min(38,Math.min(W,H)*.1);
    // The two canvases can have different heights. Transfer the actual
    // CSS px/mm and pivot until a resize, not just the zoom multiplier.
    if(orbit&&(orbit.w!==W||orbit.h!==H))orbit=null;
    const fit=orbit||RISSceneSolids.frame(p,0,W,H,margin);
    const placed=RISSceneSolids.place(fit,W,H,zoom,ca,sa,ce,se);
    scale=placed.scale;
    const X=placed.X+panX,Y=placed.Y+panY;
    // Keep callbacks from previous frames independent of subsequent zooms.
    const unit=scale;
    const P=(x,y,z=0)=>[X+unit*(ca*(x-w/2)+sa*(z-d/2)),
      Y+unit*(ce*(y-h/2)+se*(sa*(x-w/2)-ca*(z-d/2)))];
    const A=[scale*ca,scale*se*sa],B=[0,scale*ce],C=[scale*sa,-scale*se*ca];
    const planes={
      front:[ca*ce,P(0,0,0),A,B,w,h],back:[-ca*ce,P(0,0,d),A,B,w,h],
      left:[-sa*ce,P(0,0,0),C,B,d,h],right:[sa*ce,P(w,0,0),C,B,d,h],
      top:[se,P(0,0,0),A,C,w,d],bottom:[-se,P(0,h,0),A,C,w,d]
    };
    visible=[];
    for(const f of faces){
      if(!planes[f.id]||!(f.width>0&&f.height>0))continue;
      const [facing,corner,U,V,ow,oh]=planes[f.id];
      if(facing<.001)continue;
      const tx=(ow-f.width)/2,ty=(oh-f.height)/2;
      const O=along(along(corner,U,tx),V,ty);
      const project=(x,y)=>along(along(O,U,x),V,y);
      const det=U[0]*V[1]-U[1]*V[0];
      const inverse=q=>{
        const [x,y]=delta(q,O);
        return [(x*V[1]-y*V[0])/det,(y*U[0]-x*U[1])/det];
      };
      const corners=[O,project(f.width,0),project(f.width,f.height),project(0,f.height)];
      visible.push({f,facing,U,V,O,ow,oh,tx,ty,project,inverse,corners});
    }
    return {X,Y,sx:sx*scale,sy:sy*scale,project:P};
  }
  function holes(f){
    for(const q of f.holes||[]){
      const {x,y,r,w,h}=q;
      const dy=r>0?q.ry??r:h/2;
      if(!(dy>0))continue;
      const edge=linear(x,y-dy,x,y+dy,'#0e2032','#425363','#dae1e0');
      const inside=linear(x,y-dy,x,y+dy,'#060d18','#142133','#233044');
      const thick=clamp(2/scale,1,dy*.16);
      if(q.outline){
        const profile=new Path2D(Frame29.path(q.outline));
        g.save();g.translate(x,y);g.rotate(q.angle*Math.PI/180);
        g.fillStyle=inside;g.strokeStyle=edge;g.lineWidth=thick;
        g.fill(profile);g.stroke(profile);g.restore()
      }else if(r>0){
        g.save();g.translate(x,y);g.scale(1,dy/r);
        circle(0,0,r,inside,edge,thick);
        circle(0,0,r*.94,null,'#03071199',thick*.48);g.restore();
      }else if(w>0){
        g.fillStyle=inside;g.fillRect(x-w/2,y-h/2,w,h);
        g.strokeStyle=edge;g.lineWidth=thick;g.strokeRect(x-w/2,y-h/2,w,h);
      }
    }
  }
  function panel(m){
    const {f,U,V,O,ow,oh,tx,ty,corners}=m;
    const active=f.id===opts.face;
    g.save();g.transform(...U,...V,...O);
    const x=-tx,y=-ty,w=f.width,h=f.height;
    g.fillStyle=linear(x,y,ow*.54,oh,'#68778a','#374758','#1b2837');
    g.fillRect(x,y,ow,oh);
    g.strokeStyle='#111e2a';g.lineWidth=1.6/scale;g.strokeRect(x,y,ow,oh);
    g.strokeStyle='#ffffff60';g.lineWidth=.85/scale;
    g.strokeRect(x+2/scale,y+2/scale,Math.max(1,ow-4/scale),Math.max(1,oh-4/scale));
    const img=heat(f);
    if(img)g.drawImage(img,0,0,w,h);
    else {g.fillStyle='#28384b';g.fillRect(0,0,w,h)}
    // Faint metric lines remain aligned with the plate coordinates.
    const spacing=[10,20,25,50,100,200,500,1000,2000,5000].find(n=>n*scale>24)||10000;
    for(let u=spacing;u<w;u+=spacing)line([u,0],[u,h],'#f4fcff19',.84/scale);
    for(let v=spacing;v<h;v+=spacing)line([0,v],[w,v],'#f4fcff19',.84/scale);
    g.save();g.beginPath();g.rect(0,0,w,h);g.clip();
    // Actual rectangular glue prints. A round cap invents half a board width
    // of overlap and draws a bright disk where two boards meet.
    g.lineCap='butt';g.lineJoin='miter';
    if(opts.showRibs!==false)for(const r of f.contacts||[]){
      const a=[r.x1,r.y1],b=[r.x2,r.y2],d=delta(b,a),n=len(d);
      if(!(n>1e-6&&r.b>0))continue;
      const normal=[-d[1]/n,d[0]/n],half=r.b/2;
      const shape=[along(a,normal,half),along(b,normal,half),along(b,normal,-half),along(a,normal,-half)];
      poly(shape,'#d7fafe54','#102e46ba',.75/scale);
      g.setLineDash([6/scale,4/scale]);
      line(a,b,'#102e46d9',Math.min(r.b*.7,3/scale));
      line(a,b,'#e1ffff',Math.min(r.b*.42,1.35/scale));
      g.setLineDash([]);
    }
    holes(f);g.restore();
    g.restore();
    poly(corners,null,active?'#e7f6ffbc':'#ccdeef63',active?1.15:.8);
    if(active){
      for(let i=0;i<4;i++){
        const c=corners[i],u=delta(corners[(i+1)%4],c),v=delta(corners[(i+3)%4],c);
        poly([along(c,u,Math.min(.2,12/len(u))),c,along(c,v,Math.min(.2,12/len(v)))],null,'#fefefa',2.2,false);
      }
    }
    const r=f.response;
    const cutout=r&&(f.holes||[]).some(q=>q.outline?Frame29.within(q,r.x,r.y):q.r>0?((r.x-q.x)/q.r)**2+((r.y-q.y)/(q.ry??q.r))**2<1:
      Math.abs(r.x-q.x)<q.w*.5&&Math.abs(r.y-q.y)<q.h*.5);
    if(!opts.zero&&!cutout&&r?.peak>0&&Number.isFinite(r.x)&&Number.isFinite(r.y)&&m.facing>.12){
      const [x,y]=m.project(r.x,r.y);
      circle(x,y,5.1,'#00132642','#07172591',2.6);
      circle(x,y,5.1,null,'#fff',1.25);
      circle(x,y,1.55,'white');
    }
  }
  function supports3D(project){
    if(!opts.showRibs||!opts.solids?.length||focused||drag?.kind==='rib'||drag?.kind==='new')return;
    const eye=[Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)];
    const dot=v=>v.reduce((sum,c,i)=>sum+c*eye[i],0),visibleFaces=[];
    // Normal view of a single wall shows only its contact rectangles.
    if(Math.max(...eye.map(Math.abs))>.9998)return;
    for(const {stock:{c,axis,half},kind} of opts.solids){
      if(kind==='partition')continue; // a port or driver cutout may interrupt this plate
      const vector=(k,sign)=>axis[k].map(n=>n*half[k]*sign);
      for(let k=0;k<3;k++){
        const d=dot(axis[k]);if(Math.abs(d)<1e-6)continue;
        const u=(k+1)%3,v=(k+2)%3,n=vector(k,Math.sign(d)),center=n.map((x,i)=>x+c[i]);
        const path=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
          const a=vector(u,i),b=vector(v,j);
          return project(...center.map((value,h)=>value+a[h]+b[h]))
        });
        visibleFaces.push({path,z:dot(center),rib:['brace','rib','return'].includes(kind),edge:half[k]>Math.min(...half)+.001})
      }
    }
    g.save();g.lineCap='butt';g.lineJoin='bevel';
    for(const {path,rib,edge} of visibleFaces.sort((a,b)=>a.z-b.z)){
      poly(path,rib?(edge?'#ffe9b791':'#ffc46948'):(edge?'#e7f8ff55':'#b8e4ff18'),
        rib?'#fff0c1db':'#d6f1ff9c',rib?1.35:1)
    }
    g.restore()
  }
  function endpoints(m,r){
    return [m.project(r.x1,r.y1),m.project(r.x2,r.y2)];
  }
  function ribWidth(m,r){
    const dx=r.x2-r.x1,dy=r.y2-r.y1,n=Math.hypot(dx,dy)||1;
    const [a,b]=endpoints(m,r);
    return clamp((r.b||18)*m.facing*scale*scale*n/Math.max(.01,distance(a,b)),3.7,100);
  }
  function rib(m,r,preview=false){
    const [a,b]=endpoints(m,r),length=distance(a,b);
    const selected=preview||r.index===opts.selected||(drag?.kind==='rib'&&drag.index===r.index);
    const hot=hover?.rib?.index===r.index&&hover?.m?.f.id===m.f.id;
    const width=ribWidth(m,r),half=width/2;
    const [dx,dy]=delta(b,a);
    const side=length?[-dy/length,dx/length]:[0,1];
    const spread=(q,k)=>along(q,side,half*k);
    const fill=selected||hot
      ?linear(...spread(a,-1),...spread(a,1),'#fff4d2','#ffae45','#e46414')
      :linear(...spread(a,-1),...spread(a,1),'#ffffff','#e1e9ee','#97acbf');
    if(length>.1){
      g.save();poly(m.corners);g.clip();
      g.shadowColor='#081421a8';g.shadowBlur=3;
      g.shadowOffsetY=clamp((r.h||25)*scale*.2,1.3,5);
      const beam=[spread(a,-1),spread(b,-1),spread(b,1),spread(a,1)];
      if(preview)g.globalAlpha=.87;
      poly(beam,fill,selected?'#943712':'#1a283e',1.45);
      g.shadowColor='transparent';
      line(spread(a,-.68),spread(b,-.68),'#ffffffb5',.9);
      if(preview){g.setLineDash([6,4]);line(a,b,'#803415',1.35)}
      g.restore();
    }
    const showHandles=selected||hot||m.f.id===opts.face;
    if(!showHandles||m.facing<.055)return;
    const handle=selected||hot?6:4.7;
    const ink=selected||hot?'#e4681f':'#21334b';
    for(const pt of [a,b]){
      circle(...pt,handle+1,'#0e1e2bb8');
      circle(...pt,handle,ink,'#fff',1.6);
      if(selected||hot)circle(...pt,1.85,'#fff');
    }
    if(!preview&&length>38){
      const [x,y]=mid(a,b);
      circle(x,y,10.6,ink,'#fff',1.6);
      g.fillStyle='white';g.font='600 11px Segoe UI, sans-serif';
      g.textBaseline='middle';g.textAlign='center';g.fillText(String(r.index+1),x,y-.5);
    }
    if(preview||(drag?.kind==='rib'&&r.index===drag.index)){
      const [x,y]=drag?.part==='a'?a:b;
      const label=Math.round(Math.hypot(r.x2-r.x1,r.y2-r.y1))+' мм';
      g.font='600 12px Segoe UI, sans-serif';
      const w=g.measureText(label).width+18,left=clamp(x+12,4,W-w-4),top=clamp(y-33,4,H-27);
      g.beginPath();
      if(g.roundRect)g.roundRect(left,top,w,23,5);else g.rect(left,top,w,23);
      g.fillStyle='#192b40';g.fill();g.fillStyle='white';
      g.textAlign='center';g.textBaseline='middle';g.fillText(label,left+w/2,top+10.9);
    }
  }
  function dimension(a,b,value,center){
    const [dx,dy]=delta(b,a),n=distance(a,b);
    if(n<67)return;
    const [x,y]=mid(a,b),sign=((x-center.X)*dy-(y-center.Y)*dx)>0?1:-1;
    const axis=[dy/n*sign,-dx/n*sign];
    const offset=Math.min(21,Math.min(W,H)*.055);
    const ink=opts.bg==='#223240'?'#bad0de':'#5d7081';
    for(const q of [a,b])line(along(q,axis,3),along(q,axis,offset+4),'#69809597',.9);
    g.save();g.translate(...along([x,y],axis,offset));
    g.rotate(Math.atan2(dy,dx)+(dx<-.01||Math.abs(dx)<.01&&dy>0?Math.PI:0));
    const text=Number(value.toFixed(1))+' мм';
    g.font='500 11.5px Segoe UI, sans-serif';g.textAlign='center';g.textBaseline='middle';
    const pad=g.measureText(text).width/2+6;
    for(const i of [-1,1]){
      const pos=i*n*.5;
      if(pad<n*.5)line([pos,0],[pad*i,0],ink,.85);
      poly([[pos,0],[pos-5*i,1.6],[pos-5*i,-1.6]],ink);
    }
    g.fillStyle=opts.bg==='#223240'?'#e1eaf2':'#3e5466';g.fillText(text,0,-.55);g.restore();
  }
  function draw(){
    frame=0;W=canvas.clientWidth;H=canvas.clientHeight;
    if(!p||!W||!H||!(p.w>0&&p.h>0&&p.d>0))return;
    const ratio=clamp(window.devicePixelRatio||1,1,3);
    const bw=Math.round(W*ratio),bh=Math.round(H*ratio);
    if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}
    g.setTransform(ratio,0,0,ratio,0,0);
    g.fillStyle=opts.bg||'#eaf0ee';g.fillRect(0,0,W,H);
    for(let i=W*.5%20;i<W;i+=20)for(let j=H*.5%20;j<H;j+=20)circle(i,j,.75,'#657c932a');
    const rect=geometry();
    g.lineJoin='round';g.lineCap='round';
    g.save();
    g.translate(rect.X,rect.Y+rect.sy*(focused ? .47 : .42));
    g.scale(rect.sx*.6,Math.max(14,rect.sy*.155));
    const shade=g.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'#12253a67');shade.addColorStop(.58,'#12253a27');shade.addColorStop(1,'#12253a00');
    circle(0,0,1,shade);g.restore();
    if(opts.surface){
      const eye=[Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)];
      visible=opts.surface.draw(opts.surface.cache,g,rect.project,eye,scale,heat,poly,opts.face);
      canvas.risProject?.(null);
      return
    }
    for(const m of visible)panel(m);
    supports3D(rect.project);
    if(focused&&visible.length===1){
      const m=visible[0],{f,project,tx,ty}=m;
      const bottom=m.V[1]>=0?f.height+ty:-ty,left=m.U[0]>0?-tx:f.width+tx;
      dimension(project(0,bottom),project(f.width,bottom),f.width,rect);
      dimension(project(left,0),project(left,f.height),f.height,rect);
    }
    const onProject=canvas.risProject,anchors=typeof onProject==='function'?[]:null;
    if(opts.showRibs!==false){
      for(const m of visible){
        if(opts.magnet&&drag?.m?.f.id===m.f.id&&['rib','new'].includes(drag.kind)){
          const {width:w,height:h}=m.f;
          g.save();g.setLineDash([4,4]);
          line(m.project(w/2,0),m.project(w/2,h),'#ffffffcd',1.5);
          line(m.project(0,h/2),m.project(w,h/2),'#ffffffcd',1.5);g.restore()
        }
        const ribs=(m.f.ribs||[]).slice().sort((a,b)=>(a.index===opts.selected)-(b.index===opts.selected));
        for(const r of ribs){
          const editing=drag?.kind==='rib'&&drag.index===r.index&&drag.m.f.id===m.f.id;
          const item=editing&&!opts.magnet?{...r,...drag.points}:r;
          rib(m,item);
          // Use the rendered plane, not the physical depth of the brace.
          // Keep the project-wide index even when its neighbours are hidden.
          if(anchors&&Number.isInteger(r.index)&&r.index>=0){
            anchors[r.index]=m.project((item.x1+item.x2)/2,(item.y1+item.y2)/2);
          }
        }
      }
    }
    if(drag?.kind==='new'){
      const m=visible.find(v=>v.f.id===drag.m.f.id);
      if(m)rib(m,{index:-1,b:opts.b||18,h:opts.h||30,...drag.points},true);
    }
    if(anchors){
      const {project}=rect;
      const data={width:W,height:H,scale,project,ribs:anchors,boards:[]};
      const front=visible.some(m=>m.f.id==='front');
      if(front){
        if(Number.isFinite(p.x)&&Number.isFinite(p.y))data.driver=project(p.x,p.y);
        if(p.vent&&!Elbow29.on(p)){
          const floor=p.slot&&p.floor;
          const x=floor?p.w/2:p.px,y=floor?p.h-p.t-p.sh/2:p.py;
          if(Number.isFinite(x)&&Number.isFinite(y))data.outer=project(x,y);
        }
      }
      if(Elbow29.on(p)){
        const f=Elbow29.frame(p);
        if(visible.some(m=>m.f.id===f.face))data.outer=project(...f.path[0]);
        if(DW29.on(p))data.driver=project(...DW29.point(p))
      }
      if(p.fold){
        const side=p.free?p.exitSide:p.walls?.length%2?'left':'right';
        const last=p.walls?.at(-1);
        const z=p.free?p.exitZ:(last?.z+p.t/2+p.d-p.t)/2;
        if(Number.isFinite(z)&&visible.some(m=>m.f.id===side)){
          data.outer=project(side==='front'?p.exitX:side==='left'?0:p.w,p.h/2,z);
        }
      }
      onProject(data);
    }
  }
  function render(){if(!frame)frame=requestAnimationFrame(draw)}
  function position(e){
    const bounds=canvas.getBoundingClientRect();
    return [(e.clientX-bounds.left)*W/bounds.width,(e.clientY-bounds.top)*H/bounds.height];
  }
  function segment(q,a,b){
    const [u,v]=delta(b,a),[x,y]=delta(q,a);
    const t=clamp((x*u+y*v)/(u*u+v*v||1),0,1);
    return distance(q,along(a,[u,v],t));
  }
  function pick(q){
    if(opts.surface)return opts.surface.pick(visible,q);
    let face=null,hit=null,best=Infinity;
    for(const m of visible){
      if(m.facing<.055)continue;
      const {f}=m,[x,y]=m.inverse(q);
      const inside=x>=0&&y>=0&&x<=f.width&&y<=f.height;
      if(inside)face={m,inside:true};
      else if(!face&&x>=-m.tx&&x<=f.width+m.tx&&y>=-m.ty&&y<=f.height+m.ty)face={m,inside:false};
      if(opts.showRibs===false||opts.draw)continue;
      for(const rib of f.ribs||[]){
        const [a,b]=endpoints(m,rib),da=distance(q,a),db=distance(q,b);
        const point=Math.min(da,db),body=segment(q,a,b);
        const part=point<11?(da<=db?'a':'b'):'move';
        if(part==='move'&&body>Math.max(7,ribWidth(m,rib)*.5+2)&&distance(mid(a,b),q)>11)continue;
        const score=(part==='move'?12+body:point)-(rib.index===opts.selected?1:0);
        if(score<best){best=score;hit={m,rib,part}}
      }
    }
    return hit||face;
  }
  function cursor(){
    if(drag)canvas.style.cursor=drag.kind==='new'?'crosshair':drag.kind==='rib'?'move':'grabbing';
    else canvas.style.cursor=opts.draw&&hover?.inside?'crosshair':hover?.rib?'move':'grab';
  }
  function local(m,q){
    const [x,y]=m.inverse(q);
    return [clamp(Math.round(x),0,m.f.width),clamp(Math.round(y),0,m.f.height)];
  }
  function motion(q){
    const {m,kind,base,start,part}=drag;
    const [du,dv]=delta(q,start);
    drag.last=q;
    if(kind==='pan'){panX=drag.panX+du;panY=drag.panY+dv}
    else if(kind==='orbit'){
      if(!drag.rotated&&distance(q,start)<3)return;
      focused='';drag.rotated=true;
      az=drag.az-du*.009;
      el=clamp(drag.el+dv*.008,p.fold?Math.min(0,drag.el):-1.51,p.fold?Math.PI/2:1.51);
    }else if(kind==='new'){
      [drag.points.x2,drag.points.y2]=local(m,q);
    }else if(kind==='rib'){
      const d=delta(m.inverse(q),m.inverse(start));
      const points={...base};
      for(let i=0;i<2;i++){
        const key=i?'y':'x',extent=i?m.f.height:m.f.width;
        const indices=part==='a'?[1]:part==='b'?[2]:[1,2];
        const src=indices.map(k=>base[key+k]);
        const amt=clamp(Math.round(d[i]),-Math.min(...src),extent-Math.max(...src));
        for(const k of indices)points[key+k]+=amt;
      }
      drag.points=points;
      onChange(m.f.id,drag.index,{...points},'move');
    }
    if(kind==='orbit'||kind==='pan')share();
    render();
  }
  canvas.style.touchAction='none';cursor();
  canvas.addEventListener('pointerdown',e=>{
    if(drag||!visible.length&&!opts.surface||e.button>1)return;
    e.preventDefault();
    const q=position(e),hit=pick(q),m=hit?.m;
    const kind=e.button===1||e.shiftKey?'pan':hit?.rib?'rib':opts.draw&&hit?.inside?'new':'orbit';
    drag={kind,id:e.pointerId,start:q,last:q,m,az,el,panX,panY};
    canvas.setPointerCapture(e.pointerId);
    if(kind==='new'){
      const [x,y]=local(m,q);
      drag.points={x1:x,y1:y,x2:x,y2:y};
      onSelect(m.f.id,-1);
    }else if(kind==='rib'){
      const {x1,y1,x2,y2,index}=hit.rib,base={x1,y1,x2,y2};
      Object.assign(drag,{base,index,points:{...base},part:hit.part});
      onSelect(m.f.id,index);
      onChange(m.f.id,index,{...base},'start');
    }
    cursor();render();
  });
  canvas.addEventListener('pointermove',e=>{
    if(!visible.length&&!opts.surface)return;
    const q=position(e);
    if(!drag){
      const next=pick(q);
      if(next?.m.f.id!==hover?.m.f.id||next?.rib?.index!==hover?.rib?.index)render();
      hover=next;cursor();
    }else if(drag.id===e.pointerId)motion(q);
  });
  const finish=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const commit=e.type==='pointerup',q=commit?position(e):drag.last;
    if(commit&&distance(q,drag.last)>.1)motion(q);
    if(!drag)return;
    const {kind,start,points,m,index,base,rotated}=drag;
    drag=null;
    if(kind==='rib')onChange(m.f.id,index,{...(commit?points:base)},'end');
    else if(commit&&kind==='new'&&distance(q,start)>=3&&Math.hypot(points.x2-points.x1,points.y2-points.y1)>0){
      onChange(m.f.id,-1,{...points},'end');
    }else if(commit&&kind==='orbit'&&m&&!rotated)onSelect(m.f.id,-1);
    hover=commit&&e.pointerType==='mouse'?pick(q):null;
    cursor();render();
  };
  canvas.addEventListener('pointerup',finish);
  canvas.addEventListener('pointercancel',finish);
  canvas.addEventListener('lostpointercapture',finish);
  canvas.addEventListener('pointerleave',()=>{if(!drag){hover=null;cursor();render()}});
  canvas.addEventListener('wheel',e=>{
    if(drag||e.ctrlKey||!W||!H)return;
    e.preventDefault();
    const [x,y]=position(e),k=clamp(zoom*Math.exp(-.0014*e.deltaY*(e.deltaMode===1?16:1)),.5,3)/zoom;
    panX+=(1-k)*(x-W/2-panX);panY+=(1-k)*(y-H/2-panY);
    zoom*=k;share();render();
  },{passive:false});
  new ResizeObserver(render).observe(canvas);
  window.addEventListener('resize',render);
  function pose(id){
    if(drag?.kind==='rib'){
      const d=drag;drag=null;onChange(d.m.f.id,d.index,{...d.points},'end');
    }
    drag=null;hover=null;focused=poses[id]?id:'';
    [az,el]=poses[id]||home;panX=panY=0;zoom=1;share();cursor();render();
  }
  return {
    update(box,panels,settings){
      const keep=opts.surface&&settings.surface&&opts.surface.cache.panels===settings.surface.cache.panels&&
        opts.scale===settings.scale&&opts.zero===settings.zero;
      p=box;faces=panels||[];opts={showRibs:true,selected:-1,...settings};
      range=opts.scale>0?opts.scale:Math.max(1e-12,...faces.map(f=>f.response?.peak||0));
      if(!keep)images.clear();cursor();render();
    },
    setCamera(camera){
      if(drag||!camera)return;
      ({az,el,zoom,panX,panY}=camera);
      orbit=camera.orbit?{...camera.orbit,w:canvas.clientWidth,h:canvas.clientHeight}:null;
      focused='';hover=null;cursor();render();
    },
    normal([x,y,z]){
      if(drag)return;
      focused='';hover=null;
      az=Math.atan2(x,-z);el=Math.atan2(-y,Math.hypot(x,z));panX=panY=0;zoom=1;share();render()
    },
    focus(id){pose(id)},
    reset(){pose('')},
    resize:render
  };
}
makeWallView.stops=['#142c58','#245acc','#08adca','#32d5a2','#f1dc50','#f7822f','#d72543'];
makeWallView.rgb=function(u){
  const stops=makeWallView.stops;
  const x=Math.min(1,Math.max(0,Number(u)||0))*(stops.length-1);
  const a=Math.min(stops.length-2,Math.floor(x)),t=x-a;
  return [1,3,5].map(i=>Math.round((1-t)*parseInt(stops[a].slice(i,i+2),16)+t*parseInt(stops[a+1].slice(i,i+2),16)));
};
makeWallView.color=function(u){return 'rgb('+makeWallView.rgb(u).join(',')+')'};

;
/* Independent small-signal midrange check for a bass reflex port.
 * SI acoustics, e^(jwt). Not summed into the LF plot, tuning or box model.
 * Venkatesham et al., JSV 323 (2009), doi:10.1016/j.jsv.2009.01.035
 * (cavity eigenfunctions, distributed inlet and outlet pistons).
 * Uniform duct matrix: https://pmc.ncbi.nlm.nih.gov/articles/PMC9824304/
 * Baffled piston R: https://www.comsol.com/model/baffled-piston-radiation-10137
 * Vortex noise, a separate nonlinear mechanism: AES 147, paper 10311.
 */
