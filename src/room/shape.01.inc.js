const RoomShape14=(()=>{
  'use strict';
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const eps=1e-8,tau=Math.PI*2;
  const fixed=(n,k=2)=>Number.isFinite(n)?Number(n.toFixed(k)).toString().replace('.',','):'—';
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const edges=poly=>poly.map((a,i)=>[a,poly[(i+1)%poly.length]]);
  function inside(poly,x,y){
    let yes=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const a=poly[j],b=poly[i],dx=b[0]-a[0],dy=b[1]-a[1];
      if(Math.abs((x-a[0])*dy-(y-a[1])*dx)<eps&&
        x>=Math.min(a[0],b[0])-eps&&x<=Math.max(a[0],b[0])+eps&&
        y>=Math.min(a[1],b[1])-eps&&y<=Math.max(a[1],b[1])+eps)return true;
      if((a[1]>y)!==(b[1]>y)&&x<a[0]+dx*(y-a[1])/dy)yes=!yes;
    }
    return yes;
  }
  // The infinite ridge/slice can cross a concave room many times. Keep all
  // disjoint chords, rather than joining the first and last intersections.
  function chords(poly,x){
    const Y=[];
    for(const [a,b] of edges(poly)){
      if(Math.abs(a[0]-x)<eps)Y.push(a[1]);
      if((a[0]<x)!==(b[0]<x))Y.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));
    }
    Y.sort((a,b)=>a-b);
    const lines=[];
    for(let i=1;i<Y.length;i++){
      const y=Y[i-1],v=Y[i];
      if(v-y>eps&&inside(poly,x,(y+v)*.5))lines.push([[x,y],[x,v]]);
    }
    return lines;
  }
  function split(poly,ridge){
    const result=[];
    for(const [a,b] of edges(poly)){
      if(Number.isFinite(ridge)&&(a[0]-ridge)*(b[0]-ridge)<-eps*eps){
        const p=mix(a,b,(ridge-a[0])/(b[0]-a[0]));
        result.push([a,p],[p,b]);
      }else result.push([a,b]);
    }
    return result;
  }
  function band(poly,lo,hi){
    let out=poly;
    for(const [x,sign] of [[lo,1],[hi,-1]]){
      const cut=[];
      for(const [a,b] of edges(out)){
        const A=(a[0]-x)*sign>=0,B=(b[0]-x)*sign>=0;
        if(A)cut.push(a);
        if(A!==B)cut.push(mix(a,b,(x-a[0])/(b[0]-a[0])));
      }
      out=cut;
    }
    return out;
  }
  function contour(room){
    return room.poly??[[0,0],[room.w,0],[room.w,room.d],[0,room.d]];
  }
  function valid(room){
    if(!room||!Number.isFinite(room.w)||!Number.isFinite(room.d)||room.w<=0||room.d<=0)return false;
    const poly=contour(room);
    if(!Array.isArray(poly)||poly.length<3||!poly.every(p=>Array.isArray(p)&&
      Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[0]>=0&&p[0]<=room.w&&p[1]>=0&&p[1]<=room.d))return false;
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const separated=(a,b,c,d)=>Math.min(a,b)>Math.max(c,d)+eps||Math.min(c,d)>Math.max(a,b)+eps;
    const same=(a,b)=>a>eps&&b>eps||a< -eps&&b< -eps;
    let area=0;
    for(let i=0,n=poly.length;i<n;i++){
      const a=poly[i],b=poly[(i+1)%n],v=poly[(i+n-1)%n];
      if(dist(a,b)<1e-5)return false;
      if(Math.abs(cross(v,a,b))<=eps&&
        (v[0]-a[0])*(b[0]-a[0])+(v[1]-a[1])*(b[1]-a[1])>0)return false;
      area+=a[0]*b[1]-a[1]*b[0];
      for(let j=i+2;j<n;j++){
        if(!i&&j===n-1)continue;
        const c=poly[j],d=poly[(j+1)%n];
        if(separated(a[0],b[0],c[0],d[0])||separated(a[1],b[1],c[1],d[1]))continue;
        if(!same(cross(a,b,c),cross(a,b,d))&&!same(cross(c,d,a),cross(c,d,b)))return false;
      }
    }
    return Math.abs(area)>eps;
  }
  function closest(poly,x,y){
    let best=null,dd=Infinity;
    for(const [a,b] of edges(poly)){
      const dx=b[0]-a[0],dy=b[1]-a[1];
      const p=mix(a,b,clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy),0,1));
      const d=Math.hypot(p[0]-x,p[1]-y);
      if(d<dd){best=p;dd=d}
    }
    return best;
  }
  function scaleFor(room,field,limits){
    const {cols,rows,values,z}=field;
    const roof=roofModel(room),poly=contour(room);
    let lo=Infinity,hi=-Infinity;
    for(let j=0,k=0;j<rows;j++)for(let i=0;i<cols;i++,k++){
      if(!Number.isFinite(values[k]))continue;
      const x=room.w*i/(cols-1),y=room.d*j/(rows-1);
      if(roof.height(x)<z-eps||!inside(poly,x,y)){values[k]=NaN;continue}
      lo=Math.min(lo,values[k]);hi=Math.max(hi,values[k]);
    }
    if(!Number.isFinite(lo))return null;
    if(limits?.length===2&&Number.isFinite(limits[0]+limits[1])&&limits[0]<limits[1]){
      return {min:lo,max:hi,lo:limits[0],hi:limits[1]};
    }
    const step=Math.max(1,Math.ceil((hi-lo)/4)),mid=Math.round((hi+lo)/2);
    return {min:lo,max:hi,lo:Math.min(Math.floor(lo),mid-2*step),hi:Math.max(Math.ceil(hi),mid+2*step)};
  }
  function legend(view){
    const {ctx,pen,theme,unit,floor,limits,width:W,height:H}=view;
    const {lo,hi,min,max}=limits;
    const w=clamp(W*.56,140,298),left=(W-w)*.5,top=H-24;
    const grad=ctx.createLinearGradient(left,0,left+w,0);
    const stops=floor?floorMotion:pressure;
    stops.forEach((v,i)=>grad.addColorStop(i/(stops.length-1),css(v)));
    ctx.fillStyle=grad;ctx.beginPath();ctx.roundRect(left,top,w,7,3);ctx.fill();
    for(let i=0;i<=4;i++){
      const prefix=i===0&&min<lo?'≤':i===4&&max>hi?'≥':'';
      pen.text(prefix+fixed(lo+i*(hi-lo)/4,1),left+i*w/4,top+15,10,theme.ink,600);
    }
    pen.text(unit,W/2,top-10,11,theme.ink,650);
  }
  function outlines(view){
    const {cam,poly,roof,room,iso,theme,pen}=view,{P}=cam;
    const top=([x,y])=>P(x,y,roof.height(x));
    if(iso){
      for(const [a,b] of split(poly,roof.ridge))pen.line([top(a),top(b)],theme.roofLine,1.3);
      if(roof.ridge!==null)for(const [a,b] of chords(poly,roof.ridge))pen.line([top(a),top(b)],theme.accent,2);
      const points=split(poly,roof.ridge).map(([v])=>v);
      const hi=points.reduce((a,b)=>top(a)[1]<top(b)[1]?a:b);
      const [x,y]=top(hi);
      pen.text('Z '+fixed(roof.height(hi[0]))+' м',clamp(x,32,cam.W-32),Math.max(9,y-12),10,theme.ink);
    }else{
      const [left,Y]=P(0,0),[right,bottom]=P(room.w,room.d);
      pen.text('X · '+fixed(room.w)+' м',cam.X,Y-14,11,theme.ink);
      view.ctx.save();view.ctx.translate(left-15,cam.Y);view.ctx.rotate(-Math.PI/2);
      pen.text('Y · '+fixed(room.d)+' м',0,0,11,theme.ink);view.ctx.restore();
      if(roof.ridge!==null)for(const [a,b] of chords(poly,roof.ridge))pen.line([P(...a),P(...b)],theme.ridge,1,[5,5]);
      for(const [a,b] of edges(poly))if(Math.abs(a[1])+Math.abs(b[1])<eps)pen.line([P(...a),P(...b)],theme.accent,3.8);
      if(!view.field&&bottom<cam.H-12)pen.text('Фронт сверху',.5*(left+right),bottom+13,10,theme.soft);
    }
  }
  function camera(W,H,w,d,h,angle,tilt,zoom,panX,panY){
    const c=Math.cos(angle),s=Math.sin(angle),v=Math.sin(tilt),u=Math.cos(tilt);
    const sx=Math.abs(c)*w+Math.abs(s)*d,sy=v*(Math.abs(s)*w+Math.abs(c)*d)+u*h;
    const k=zoom*Math.max(1,Math.min((W-50)/sx,(H-51)/sy));
    const X=W/2+panX,Y=H/2+panY;
    function P(x,y,z=0){
      const a=x-w/2,b=y-d/2;
      return [X+k*(a*c-b*s),Y+k*((a*s+b*c)*v-(z-h/2)*u)];
    }
    function inverse(Xp,Yp,z=0){
      const x=(Xp-X)/k,y=((Yp-Y)/k+u*(z-h/2))/v;
      return [w/2+c*x+s*y,d/2-s*x+c*y];
    }
    const depth=(x,y,z=0)=>u*(x*s+y*c)+v*z;
    return {P,inverse,k,c,s,u,v,depth,X,Y,W,H};
  }
  function tools(ctx){
    function path(pts,close=true){
      ctx.beginPath();
      for(let i=0;i<pts.length;i++){
        const [x,y]=pts[i];
        if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      if(close)ctx.closePath();
    }
    function stroke(color,width,dash){
      if(!color)return;
      if(dash)ctx.setLineDash(dash);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
      if(dash)ctx.setLineDash([]);
    }
    function line(pts,color,width=1,dash=null){
      path(pts,false);stroke(color,width,dash);
    }
    function shape(pts,fill,color,width=1){
      if(pts.length<3)return;
      path(pts);
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      stroke(color,width);
    }
    function circle([x,y],r,fill,color,width=1){
      ctx.beginPath();ctx.arc(x,y,r,0,tau);
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      stroke(color,width);
    }
    function text(t,x,y,size,fill,weight=600,align='center'){
      ctx.font=weight+' '+size+'px "Segoe UI",sans-serif';
      ctx.textBaseline='middle';ctx.fillStyle=fill;ctx.textAlign=align;
      ctx.fillText(t,x,y);
    }
    function tag(t,x,y,fill,color,size=11){
      ctx.font='600 '+size+'px "Segoe UI",sans-serif';
      const w=ctx.measureText(t).width+14,h=size+8;
      ctx.beginPath();ctx.roundRect(x-w*.5,y-h*.5,w,h,4);
      ctx.fillStyle=fill;ctx.fill();text(t,x,y,size,color);
    }
    return {line,shape,circle,path,text,tag};
  }
  const pressure=[[28,49,121],[24,98,195],[35,164,203],[142,218,212],[251,235,153],[251,157,63],[230,79,44],[165,28,44]];
  const floorMotion=[[20,44,88],[36,90,204],[8,173,202],[50,213,162],[241,220,80],[247,130,47],[215,37,67]];
  const css=c=>'rgb('+c.join(',')+')';
  function palette(stops){
    return Array.from({length:512},(_,i)=>{
      const x=i*(stops.length-1)/511,k=Math.min(stops.length-2,Math.floor(x));
      return stops[k].map((c,j)=>Math.round(c+(stops[k+1][j]-c)*(x-k)));
    });
  }
  const heatPalette=palette(pressure),floorPalette=palette(floorMotion);
  // Missing neighbours carry no weight. A masked cell must not be interpreted
  // as zero dB or glued floor, especially beside a wall or sloping roof.
  function sample(field,u,v){
    const {cols,rows,values}=field;
    const x=clamp(u,0,1)*(cols-1),y=clamp(v,0,1)*(rows-1);
    const i=Math.floor(x),j=Math.floor(y),p=x-i,q=y-j;
    const a=i+cols*j,b=i+1<cols?a+1:a,c=j+1<rows?a+cols:a,d=c+b-a;
    const A=values[a],B=values[b],C=values[c],D=values[d];
    if(Number.isFinite(A+B+C+D))return ((1-p)*A+p*B)*(1-q)+((1-p)*C+p*D)*q;
    let sum=0,n=0;
    if(Number.isFinite(A)){sum+=A*(1-p)*(1-q);n+=(1-p)*(1-q)}
    if(Number.isFinite(B)){sum+=B*p*(1-q);n+=p*(1-q)}
    if(Number.isFinite(C)){sum+=C*(1-p)*q;n+=(1-p)*q}
    if(Number.isFinite(D)){sum+=D*p*q;n+=p*q}
    return n>0?sum/n:NaN;
  }
  function raster(ctx,field,lo,hi,floor){
    const W=ctx.canvas.width=clamp(5*field.cols,160,530);
    const H=ctx.canvas.height=clamp(5*field.rows,160,530);
    const image=ctx.createImageData(W,H),pix=image.data;
    const LUT=floor?floorPalette:heatPalette,scale=511/(hi-lo);
    for(let j=0,k=0;j<H;j++)for(let i=0;i<W;i++,k+=4){
      const m=sample(field,(i+.5)/W,(j+.5)/H);
      if(!Number.isFinite(m))continue;
      const col=LUT[clamp(Math.round((m-lo)*scale),0,511)];
      pix[k]=col[0];pix[k+1]=col[1];pix[k+2]=col[2];pix[k+3]=255;
    }
    ctx.putImageData(image,0,0);
  }
  function roofModel(state){
    const {w,h,roof='flat'}=state,rise=roof==='flat'?0:(Number(state.rise)||0);
    const ridge=roof==='gable'?w*clamp(state.ridge??.5,.001,.999):null;
    const height=x=>h+rise*(ridge===null?x/w:Math.min(x/ridge,(w-x)/(w-ridge)));
    const parts=ridge===null?[[0,w]]:[[0,ridge],[ridge,w]];
    function sections(z){
      const ranges=[];
      if(z<0)return ranges;
      for(let [a,b] of parts){
        const A=height(a)-z,B=height(b)-z;
        if(A< -eps&&B< -eps)continue;
        if(A< -eps)a+=(b-a)*A/(A-B);
        else if(B< -eps)b=a+(b-a)*A/(A-B);
        if(b-a<eps)continue;
        const prev=ranges.at(-1);
        if(prev&&prev[1]>=a-eps)prev[1]=b;else ranges.push([a,b]);
      }
      return ranges;
    }
    return {height,ridge,sections,parts,max:Math.max(h,h+rise)};
  }
  function floorAndWalls(view){
    const {ctx,poly,roof,cam,iso,theme}=view;
    const {w,d}=view.room,{P,k,s,c}=cam;
    const {path,shape,line}=view.pen;
    const floor=poly.map(([x,y])=>P(x,y));
    const top=([x,y])=>P(x,y,roof.height(x));
    const walls=split(poly,roof.ridge);
    const winding=Math.sign(edges(poly).reduce((area,[a,b])=>area+a[0]*b[1]-a[1]*b[0],0));
    ctx.save();ctx.shadowColor='#12253930';ctx.shadowBlur=15;ctx.shadowOffsetY=5;
    shape(floor,theme.floor,theme.edge,1.3);ctx.restore();
    if(iso){
      // A wall that faces the viewer is shown as a cutaway. Project both
      // halves separately where the gable truncates a wall at the ridge.
      const far=walls.filter(([a,b])=>winding*((b[1]-a[1])*s-(b[0]-a[0])*c)<0);
      far.sort(([a,b],[x,y])=>cam.depth(...a)+cam.depth(...b)-cam.depth(...x)-cam.depth(...y));
      ctx.save();
      ctx.beginPath();ctx.rect(-2,-2,cam.W+4,cam.H+4);
      floor.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
      ctx.clip('evenodd');
      for(const [a,b] of far){
        const isX=Math.abs(b[0]-a[0])>Math.abs(b[1]-a[1]);
        shape([P(...a),P(...b),top(b),top(a)],isX?theme.wall:theme.wall2,theme.frame);
      }
      ctx.restore();
      for(const [a,b] of roof.parts){
        const panel=band(poly,a,b);
        shape(panel.map(top),a===0?theme.roof1:theme.roof2);
      }
    }
    ctx.save();
    path(floor);ctx.clip();
    const step=k>80 ? .25 : k>38 ? .5:k>18?1:k>9?2:5;
    for(let i=step;i<w;i+=step)line([P(i,0),P(i,d)],Number.isInteger(i)?theme.grid:theme.minor);
    for(let i=step;i<d;i+=step)line([P(0,i),P(w,i)],Number.isInteger(i)?theme.grid:theme.minor);
    ctx.restore();
    if(iso)for(const a of poly)line([P(...a),top(a)],theme.frame,1.1,[4,3]);
    line([...floor,floor[0]],theme.edge,iso?1.5:3);
  }
  function fieldLayer(view){
    const {ctx,poly,roof,cam,field,iso,pen,heat}=view;
    const {w,d}=view.room,{P}=cam,z=field.z;
    const ranges=roof.sections(z);
    const orig=P(0,0,z),X=P(w,0,z),Y=P(0,d,z);
    const at=([x,y])=>P(x,y,z);
    ctx.save();pen.path(poly.map(at));ctx.clip();
    ctx.transform(X[0]-orig[0],X[1]-orig[1],Y[0]-orig[0],Y[1]-orig[1],orig[0],orig[1]);
    ctx.beginPath();
    for(const [a,b] of ranges)ctx.rect(a/w,0,(b-a)/w,1);
    ctx.clip();ctx.imageSmoothingEnabled=true;ctx.drawImage(heat,0,0,1,1);
    ctx.restore();
    for(const [lo,hi] of ranges){
      for(const [a,b] of edges(poly)){
        const dx=b[0]-a[0],from=dx<0?hi:lo,to=dx<0?lo:hi;
        if(Math.max(a[0],b[0])<lo||Math.min(a[0],b[0])>hi)continue;
        const u=Math.abs(dx)<eps?a:mix(a,b,clamp((from-a[0])/dx,0,1));
        const v=Math.abs(dx)<eps?b:mix(a,b,clamp((to-a[0])/dx,0,1));
        pen.line([at(u),at(v)],iso?'#213f57cf':view.theme.edge,iso?1.4:2.8);
      }
      for(const x of [lo,hi])if(x>eps&&x<w-eps){
        for(const [a,b] of chords(poly,x)){
          pen.line([at(a),at(b)],'#162940ae',2.4);
          pen.line([at(a),at(b)],'#fcfcf8e6',1.25,[5,3]);
        }
      }
    }
  }
  function markers(view){
    const {cam,room,iso,theme,pen,ctx,opts,marks,poly}=view,{P,c,s,k,depth}=cam;
    const {line,shape,circle,text}=pen,box=opts.box;
    const points=[];
    for(const [index,a] of (room.sources||[]).entries()){
      if(!a)continue;
      points.push({kind:'source',index,a,color:a.enabled===false?'#8092a1':['#2867cb','#d65d24','#7749c6','#008768','#c42982','#8c6535','#147eab','#61539a'][index%8]});
    }
    const listener=room.listener;
    if(listener)points.push({kind:'listener',index:-1,a:listener,color:'#007569'});
    points.sort((a,b)=>depth(a.a.x,a.a.y,a.a.z)-depth(b.a.x,b.a.y,b.a.z));
    for(const pin of points){
      const {x,y,z}=pin.a,ear=P(x,y,z),base=P(x,y);
      pin.pos=ear;
      if(iso&&z>.03){
        circle(base,3,'#ffffffc0',theme.edge,1);
        line([base,ear],'#203750bd',2.4,[4,3]);line([base,ear],'#fff',1,[4,3]);
      }
      if(pin.index<0||!box)continue;
      const X=x-box.left,U=X+box.w,Y=y-box.d;
      const Z=z-box.bottom,T=Z+box.h;
      const top=[P(X,Y,T),P(U,Y,T),P(U,y,T),P(X,y,T)];
      if(iso){
        const edge=s>0?U:X,baffle=c>0?y:Y;
        shape([P(edge,Y,Z),P(edge,y,Z),P(edge,y,T),P(edge,Y,T)],'#243648','#132a3c');
        shape([P(X,baffle,Z),P(U,baffle,Z),P(U,baffle,T),P(X,baffle,T)],'#34495e','#172937');
        if(c>.02){
          const radius=Math.min(.44*box.h,.44*box.w,box.left,box.w-box.left,box.bottom,box.h-box.bottom);
          if(radius>0){
            ctx.save();ctx.transform(c*k,cam.v*s*k,0,-cam.u*k,ear[0],ear[1]);
            circle([0,0],radius,'#0e1e2b',pin.color,1/k);
            circle([0,0],radius*.71,'#455c72');circle([0,0],radius*.34,'#0b1a25');ctx.restore();
          }
        }
      }
      shape(top,iso?'#607385':'#314254','#172739',1);
      line([P(X,y,T),P(U,y,T)],pin.color,2.4);
      pin.foot=top;
    }
    if(opts.edit&&!iso)poly.forEach(([x,y],index)=>{
      points.push({kind:'point',index,a:{x,y,z:0},pos:P(x,y),color:theme.accent});
    });
    const occupied=[];
    const selected=a=>a.kind==='point'?opts.selected===a.index:opts.active===a.index;
    const match=m=>view.hover?.kind===m.kind&&view.hover?.index===m.index;
    // Keep stacked channels separately draggable while retaining an exact
    // anchor at the acoustic centre. Vertex anchors never move.
    points.sort((a,b)=>Number(b.kind==='point')-Number(a.kind==='point'));
    for(const a of points){
      const node=a.kind==='point',ear=a.kind==='listener',r=node?7:ear?12:10;
      let [x,y]=a.pos;
      if(!node){
        const overlap=(x,y)=>occupied.some(o=>Math.hypot(o.x-x,o.y-y)<o.r+r+3);
        if(overlap(x,y)){
          for(let n=0;n<28;n++){
            const t=n*Math.PI/4,d=25+Math.floor(n/8)*23;
            const X=x+Math.cos(t)*d,Y=y+Math.sin(t)*d;
            if(X>r+2&&Y>r+2&&X<cam.W-r-2&&Y<cam.H-r-2&&!overlap(X,Y)){
              x=X;y=Y;break;
            }
          }
        }
      }
      occupied.push({x,y,r});
      Object.assign(a,{x,y,r});
    }
    points.sort((a,b)=>Number(selected(a))-Number(selected(b)));
    for(const a of points){
      const {x,y,r,index,color,pos}=a,pt=[x,y],node=a.kind==='point';
      if(dist(pos,pt)>1){line([pos,pt],'#ffffffdc',3);line([pos,pt],color,1.3);circle(pos,2.6,color,'#fff',1)}
      if(selected(a)||match(a)){
        circle(pt,r+5,'#ffffff8c',color,2);
      }
      ctx.save();ctx.shadowColor='#172b4480';ctx.shadowBlur=4;ctx.shadowOffsetY=1.5;
      circle(pt,r+1.5,'white');ctx.restore();
      circle(pt,r,node&&!selected(a)?theme.node:color,node?theme.accent:null,1.6);
      if(a.kind==='listener'){
        ctx.strokeStyle='#fff';ctx.lineWidth=1.8;ctx.beginPath();
        ctx.arc(x,y,6,Math.PI,tau);ctx.stroke();
        line([[x-6,y],[x-6,y+4],[x-4,y+4],[x-4,y]],'#fff',1.8);
        line([[x+6,y],[x+6,y+4],[x+4,y+4],[x+4,y]],'#fff',1.8);
      }else text(String(index+1),x,y+.2,node?9:11,node&&!selected(a)?theme.accent:'#fff',700);
      marks.push(a);
    }
  }
  const light={background:'#eef3f6',floor:'#fbfcfd',edge:'#415e71',wall:'#cbdbe6',wall2:'#dae7ee',frame:'#7793a9',
    roof1:'#9cbed32c',roof2:'#76a8c231',roofLine:'#456887b8',grid:'#d9e3eb',minor:'#e9eff4',soft:'#4d697c',
    ink:'#223f54',accent:'#027a76',node:'#fff',ridge:'#1a455e82',tip:'#163146f3'};
  const night={background:'#192a39',floor:'#243746',edge:'#aac6d7',wall:'#355065',wall2:'#2d4356',frame:'#87a8c0',
    roof1:'#95c7ea20',roof2:'#8dbcdd2a',roofLine:'#b5dbf1ab',grid:'#40596c',minor:'#324858',soft:'#95b3c9',
    ink:'#d2e7f5',accent:'#11a79f',node:'#f4ffff',ridge:'#d0edff89',tip:'#0b1726f8'};
  function create(canvas,onEdit){
    const ctx=canvas.getContext('2d',{alpha:false}),pen=tools(ctx);
    const heat=document.createElement('canvas'),heatCtx=heat.getContext('2d');
    const before={cursor:canvas.style.cursor,touch:canvas.style.touchAction};
    const listeners=[];
    let room=null,opts={},view=null,cache=null,drag=null,hover=null,probe=null,frame=0,dead=false;
    let angle=.57,tilt=.67,zoom=1,panX=0,panY=0;
    function listen(obj,event,f,settings){
      obj.addEventListener(event,f,settings);
      listeners.push(()=>obj.removeEventListener(event,f,settings));
    }
    function schedule(){if(!dead&&!frame)frame=requestAnimationFrame(draw)}
    function depthOf(field){return opts.floor?0:opts.z??field?.z??room.listener?.z??0}
    function update(state,settings={}){
      if(dead)return;
      if(opts.plan!==settings.plan){panX=panY=0;zoom=1;hover=probe=null}
      room=state;opts=settings;
      cache=null;
      const f=opts.field;
      if(f&&valid(room)&&f.values&&f.cols>=2&&f.rows>=2&&f.values.length===f.cols*f.rows){
        // A floor grid may describe its whole rectangular support. Mask an
        // owned copy first, so exterior values never bleed under a sloping cut.
        const field={...f,values:Float64Array.from(f.values),z:depthOf(f)};
        const limits=scaleFor(room,field,opts.limits);
        if(limits){
          raster(heatCtx,field,limits.lo,limits.hi,opts.floor);
          cache={field,limits};
        }
      }
      schedule();
    }
    function draw(){
      frame=0;
      const W=canvas.clientWidth,H=canvas.clientHeight;
      if(!room||dead||W<20||H<20){view=null;return}
      const dpr=clamp(window.devicePixelRatio||1,1,2.4),width=Math.round(W*dpr),height=Math.round(H*dpr);
      if(width!==canvas.width||height!==canvas.height){canvas.width=width;canvas.height=height}
      ctx.setTransform(width/W,0,0,height/H,0,0);
      ctx.lineCap=ctx.lineJoin='round';
      const theme=opts.dark?night:light,iso=!opts.plan;
      ctx.fillStyle=theme.background;ctx.fillRect(0,0,W,H);
      if(!valid(room)){view=null;return}
      const roof=roofModel(room),poly=contour(room);
      const H0=H-(cache||opts.field?45:0);
      const cam=camera(W,H0,room.w,room.d,roof.max,iso?angle:0,iso?tilt:Math.PI*.5,zoom,panX,panY);
      const unit=opts.unit||opts.field?.unit||(opts.floor?'дБ ускор.':'дБ SPL');
      view={ctx,cam,theme,pen,iso,width:W,height:H,poly,roof,room,opts,...cache,heat,hover,marks:[],unit,floor:opts.floor};
      ctx.save();ctx.beginPath();ctx.rect(0,0,W,H0);ctx.clip();
      floorAndWalls(view);
      if(cache)fieldLayer(view);
      outlines(view);markers(view);
      if(probe){
        let label='';
        const mark=drag?.hit||hover;
        if(mark){
          const n=mark.index,name=mark.kind==='point'?'Узел '+(n+1):mark.kind==='source'?'АС '+(n+1):'Слушатель';
          const xy=mark.kind==='point'?poly[n]:mark.kind==='source'?room.sources?.[n]:room.listener;
          if(xy)label=name+' · '+fixed(xy.x??xy[0])+' × '+fixed(xy.y??xy[1])+' м';
        }else if(cache&&!drag){
          const field=cache.field,[x,y]=cam.inverse(...probe,field.z);
          if(inside(poly,x,y)&&field.z<=roof.height(x)+eps){
            const level=sample(field,x/room.w,y/room.d);
            if(Number.isFinite(level))label='≈ '+fixed(level,1)+' '+unit;
          }
        }
        if(label){
          const x=clamp(probe[0],Math.min(90,W/2),Math.max(W/2,W-90));
          pen.tag(label,x,probe[1]<40?probe[1]+28:probe[1]-26,theme.tip,'#fff');
        }
      }
      ctx.restore();
      if(cache)legend(view);
      else if(opts.field)pen.text('Нет данных на этом срезе',W/2,H-22,11,theme.soft);
    }
    function pointer(e){
      const b=canvas.getBoundingClientRect();
      return [(e.clientX-b.left)*canvas.clientWidth/b.width,(e.clientY-b.top)*canvas.clientHeight/b.height];
    }
    function hit(q){
      if(!view||q[1]>view.cam.H)return null;
      let m=null,best=Infinity;
      for(let i=view.marks.length-1;i>=0;i--){
        const a=view.marks[i],d=Math.hypot(q[0]-a.x,q[1]-a.y);
        if(d<=a.r+6&&d<best){best=d;m=a}
      }
      return m||view.marks.slice().reverse().find(a=>a.foot&&inside(a.foot,...q));
    }
    function cursor(){
      canvas.style.cursor=drag?'grabbing':hover?'move':opts.plan?(cache?'crosshair':'default'):'grab';
    }
    function change(q,done){
      const {hit:m,cam,start,base}=drag;
      const a=cam.inverse(...q),b=cam.inverse(...start);
      const {kind,index}=m;
      let x=clamp(base[0]+a[0]-b[0],0,room.w),y=clamp(base[1]+a[1]-b[1],0,room.d);
      const poly=contour(room);
      if(dist(start,q)<2&&!drag.moved)[x,y]=base;
      else{
        drag.moved=true;
        const snap=kind==='point' ? .01:.001;
        if(x>eps&&x<room.w-eps)x=clamp(+(Math.round(x/snap)*snap).toFixed(4),0,room.w);
        if(y>eps&&y<room.d-eps)y=clamp(+(Math.round(y/snap)*snap).toFixed(4),0,room.d);
      }
      if(kind==='point'){
        if(!valid({...room,poly:poly.map((p,i)=>i===index?[x,y]:p)}))[x,y]=drag.last;
      }else if(!inside(poly,x,y))[x,y]=closest(poly,x,y);
      drag.last=[x,y];
      onEdit?.({kind,index,x,y,done});
    }
    function move(q,done){
      const x=q[0]-drag.start[0],y=q[1]-drag.start[1];
      if(drag.hit)change(q,done);
      else if(drag.pan){panX=drag.panX+x;panY=drag.panY+y}
      else{
        angle=drag.angle-x*.009;
        tilt=clamp(drag.tilt+y*.008,.22,1.49);
      }
      schedule();
    }
    function finish(e){
      if(!drag||drag.id!==e.pointerId)return;
      if(e.type==='pointerup')move(pointer(e),true);
      else if(drag.hit){
        const {kind,index}=drag.hit;
        onEdit?.({kind,index,x:drag.last[0],y:drag.last[1],done:true});
      }
      drag=hover=probe=null;cursor();schedule();
    }
    listen(canvas,'pointerdown',e=>{
      if(!view||drag||e.button!==0&&e.button!==1)return;
      const q=pointer(e),target=e.button===1?null:hit(q);
      if(q[1]>view.cam.H||!target&&opts.plan&&e.button===0)return;
      e.preventDefault();canvas.setPointerCapture(e.pointerId);
      const base=target?[target.a.x,target.a.y]:null;
      drag={id:e.pointerId,hit:target,cam:view.cam,start:q,base,last:base,pan:e.button===1,panX,panY,angle,tilt};
      hover=target;probe=q;cursor();
      if(target)change(q,false);schedule();
    });
    listen(canvas,'pointermove',e=>{
      const q=pointer(e);
      if(drag){
        if(drag.id===e.pointerId){probe=q;move(q,false)}
        return;
      }
      hover=hit(q);probe=view&&q[1]<view.cam.H?q:null;cursor();schedule();
    });
    listen(canvas,'pointerleave',()=>{if(!drag){probe=hover=null;cursor();schedule()}});
    for(const k of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,k,finish);
    for(const k of ['mousedown','auxclick'])listen(canvas,k,e=>{if(e.button===1)e.preventDefault()});
    listen(canvas,'wheel',e=>{
      if(e.ctrlKey||drag||!view)return;
      const [x,y]=pointer(e);if(y>view.cam.H)return;
      e.preventDefault();
      const f=clamp(zoom*Math.exp(-e.deltaY*.00125*(e.deltaMode===1?16:1)),.6,5)/zoom;
      zoom*=f;panX+=(1-f)*(x-view.cam.X);panY+=(1-f)*(y-view.cam.Y);
      hover=probe=null;cursor();schedule();
    },{passive:false});
    canvas.style.touchAction='none';cursor();
    const observer=new ResizeObserver(schedule);
    observer.observe(canvas);listen(window,'resize',schedule);
    function reset(){
      if(dead)return;
      angle=.57;tilt=.67;zoom=1;panX=panY=0;probe=hover=null;
      cursor();schedule();
    }
    function dispose(){
      if(dead)return;
      dead=true;observer.disconnect();listeners.forEach(stop=>stop());
      if(frame)cancelAnimationFrame(frame);
      if(drag&&canvas.hasPointerCapture?.(drag.id))canvas.releasePointerCapture(drag.id);
      canvas.style.cursor=before.cursor;canvas.style.touchAction=before.touch;
      heat.width=heat.height=1;
      drag=room=view=opts=cache=hover=probe=null;
    }
    return {update,reset,dispose};
  }
  return {create,height:(room,x)=>roofModel(room).height(x),inside:(room,x,y)=>inside(contour(room),x,y),
    valid,sections:(room,z)=>roofModel(room).sections(z),sample,chords};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=RoomShape14;

;
/* IRIS · logarithmic room response and support comparison. Input levels are
   already in dB. The plot always samples a measured/calculated row, never
   an interpolated peak between two response samples. */
