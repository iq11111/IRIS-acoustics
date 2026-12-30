</script><script>/* RIS Box · Folded labyrinth editor. Millimetres, front-left-top origin.
 * Camera projects the exact partition coordinates used by the acoustic model.
 */
function makeFoldScene(canvas,onMove,onWall,onEdit,onBoxResize,still){
  'use strict';
  if(typeof onEdit!=='function')onEdit=()=>{};
  const g=canvas.getContext('2d'),tau=2*Math.PI;
  const initial=[-.897,.818];
  let [az,el]=initial,zoom=1,panX=0,panY=0,raf=0,P,current,geometry={},view={};
  let ca,sa,ce,se,scale,X,Y,W,H,A,B,C,offset,handles=[],drag=null,hover='',driver,lidRight,lidRise;
  let boxHud=null,orbit;
  const canSize=()=>!geometry.rog&&typeof onBoxResize==='function'&&typeof RISSceneSolids!=='undefined'&&typeof RISSceneSolids.boxHandles==='function';
  const grain=document.createElement('canvas');
  grain.width=grain.height=144;
  const context=grain.getContext('2d'), pixels=context.createImageData(144,144);
  let seed=35;
  for(let i=0;i<pixels.data.length;i+=4){
    seed=Math.imul(seed,1664525)+1013904223|0;
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=seed<0?255:0;
    pixels.data[i+3]=(seed>>>24)&15;
  }
  context.putImageData(pixels,0,0);
  const texture=g.createPattern(grain,'repeat');
  const stops=(grad,colors)=>{
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
    return grad;
  };
  const linear=(x,y,a,b,...colors)=>stops(g.createLinearGradient(x,y,a,b),colors);
  const radial=(r,...colors)=>stops(g.createRadialGradient(0,0,0,0,0,r),colors);
  function circle(x,y,r,fill,edge,n=1){
    if(!(r>0))return;
    g.beginPath();g.arc(x,y,r,0,tau);
    if(fill){g.fillStyle=fill;g.fill()}
    if(edge){g.lineWidth=n;g.strokeStyle=edge;g.stroke()}
  }
  function poly(points,fill,edge,n=1,close=true){
    g.beginPath();
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    if(close)g.closePath();
    if(fill){g.fillStyle=fill;g.fill()}
    if(edge){g.lineWidth=n;g.strokeStyle=edge;g.stroke()}
  }
  function line(a,b,color,n=1){poly([a,b],null,color,n,false)}
  function face(x,y,z,axis1,axis2,draw){
    const a=P(x,y,z),b=axis1,c=axis2;
    if(Math.abs(b[0]*c[1]-b[1]*c[0])<.0005*scale*scale)return;
    g.save();
    g.transform(b[0],b[1],c[0],c[1],a[0],a[1]);
    draw();g.restore();
  }
  const paintPiston=(typeof RISCone9!=='undefined'?RISCone9:
    typeof require==='function'?require('./cone9.js'):null)?.create(document);
  function speaker(r,cos=ca,sin=sa){
    if(paintPiston?.(g,current,r,scale,Math.min(3,window.devicePixelRatio||1),
      cos,sin,ce,se,(drag?drag.key:hover)==='driver'))return;
    // Keep the legacy standalone canvas renderer when no insert was loaded.
    g.save();g.scale(r,r);
    // Outer flange, lip, countersunk mounting holes and rolled surround.
    circle(.025,.038,1.08,stops(g.createRadialGradient(.025,.038,.82,.025,.038,1.08),['#000b','#0008','#0000']));
    circle(0,0,1,linear(-.5,-1,.4,1,'#b7bfc6','#373c44','#0b0d12','#4e5357'),'#030407',.011);
    circle(0,0,.982,linear(-.6,-1,.4,.7,'#393e47','#16191e','#0f1115'));
    circle(0,0,.976,texture);
    const hot=(drag?drag.key:hover)==='driver';
    circle(0,0,.883,'#04050a',hot?'#ff8b38':linear(-1,-.4,.62,1,'#f3a366','#ba581f','#f98739','#8b3516'),hot?.024:.012);
    const holes=Math.max(0,Math.min(32,Math.round(current.dims?.holes??8)));
    const bolt=current.dims?.b>0?current.dims.b/(2*r):.936;
    for(let i=0;i<holes;i++){
      const a=tau*(i+.5)/holes,x=bolt*Math.cos(a),y=bolt*Math.sin(a);
      circle(x,y,.031,'#06070a','#666b70',.003);
      circle(x,y,.022,linear(x,y-.025,x,y+.02,'#959ba1','#252930','#555a63'));
      g.save();g.translate(x,y);g.rotate(a);
      poly(Array.from({length:6},(_,k)=>[.012*Math.cos(k*tau/6),.012*Math.sin(k*tau/6)]),'#0a0c11');
      g.restore();
    }
    circle(0,0,.855,stops(g.createRadialGradient(0,0,.646,0,0,.855),['#07080c','#16191e','#282b32','#383d45','#252930','#15181d','#05070a']));
    circle(0,0,.844,linear(-.28,-.85,.33,.79,'#dae9fa54','#bac7db0c','#05061055','#05060b90'));
    circle(0,0,.666,'#06070a','#0d0f11',.008);
    // Cone lighting is reversed relative to the convex dust cap.
    circle(0,0,.636,linear(-.25,-.58,.2,.6,'#090a0d','#191d23','#3d424b','#525861'),'#292d33',.009);
    circle(0,0,.629,radial(.63,'#020407ff','#090b0fff','#090b0fd9','#090a0d33','#10131844'));
    g.save();g.scale(.007,.007);circle(0,0,.622/.007,texture);g.restore();
    for(let r=.49;r<.637;r+=.021)circle(0,0,r,null,'#00000022',.005);
    circle(.016,.022,.347,stops(g.createRadialGradient(0,0,.25,.016,.022,.347),['#000d','#0000']));
    circle(0,0,.297,'#090b0e','#13161b',.01);
    circle(0,0,.278,stops(g.createRadialGradient(-.101,-.149,.003,0,0,.286),['#555c67','#383e47','#21252a','#101217','#090a0e']),'#444950',.004);
    g.restore();
  }
  function driverBasket(){
    if(driver)return driver.inside();
    const {x,y,diam,depth}=current,r=diam/2;
    if(!(depth>0))return;
    function shell(x,y,z0,z1,r0,r1,material,cutouts=false){
      const ring=(z,r,a)=>P(x+r*Math.cos(a),y+r*Math.sin(a),z-offset);
      const arms=Math.max(2,Math.min(24,Math.round(current.dims?.arms||8)));
      const parts=[],N=cutouts?arms*10:80;
      for(let i=0;i<N;i++){
        const bars=current.dims?.width>0?Math.max(1,Math.min(9,Math.round(current.dims.width*N/(Math.PI*(r0+r1))))):4;
        if(cutouts&&i%10>=bars)continue;
        const a=tau*i/N,b=a+tau/N;
        const u=Math.cos(.5*(a+b)),v=Math.sin(.5*(a+b)),light=.5-.25*u-.4*v;
        const [h,s,l,span]=material;
        parts.push([u*sa*ce-v*se,[ring(z0,r0,a),ring(z0,r0,b),ring(z1,r1,b),ring(z1,r1,a)],'hsl('+h+','+s+'%,'+(l+span*light)+'%)']);
      }
      const cap=(z,r)=>{
        face(x,y,z-offset,A,B,()=>{
          circle(0,0,r,linear(0,-r,0,r,'#535d65','#212932'),'#252933',1);
          if(current.dims?.d>0){
            if(current.dims.bore>0&&z===current.dims.g)circle(0,0,current.dims.bore/2,'#0b1115','#c1ccce',1);
          }else circle(0,0,r*.32,'#101318','#7b828a',1);
        });
      };
      cap(ca>=0?z1:z0,ca>=0?r1:r0);
      parts.sort((a,b)=>a[0]-b[0]).forEach(([,p,f])=>poly(p,f,f,.68));
      if(!cutouts||ca<0)cap(ca>=0?z0:z1,ca>=0?r0:r1);
    }
    const motor=()=>{
      if(typeof RISSceneSolids!=='undefined'&&RISSceneSolids.motor(current,ca,sa,se,shell,(...args)=>
        RISSceneSolids.square(g,P,face,A,B,ca,sa,se,offset,current,...args)))return;
      let layers=[
        ()=>shell(x,y,0,.075*depth,r,r,[213,9,10,40]),
        ()=>shell(x,y,.07*depth,.615*depth,.884*r,.422*r,[210,12,10,44],true),
        ()=>shell(x,y,.566*depth,.652*depth,.436*r,.436*r,[23,70,26,38]),
        ()=>shell(x,y,.65*depth,.919*depth,.476*r,.476*r,[215,10,5,27]),
        ()=>shell(x,y,.92*depth,depth,.433*r,.433*r,[210,12,16,46])
      ];
      if(ca>=0)layers.reverse();
      layers.forEach(f=>f());
    };
    motor();
  }
  function dimension(a,b,mm,prefix=""){
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    if(length<43)return;
    const sign=(dy*((a[0]+b[0])/2-X)-dx*((a[1]+b[1])/2-Y))<0?-1:1;
    const nx=dy/length*sign,ny=-dx/length*sign;
    const shift=(p,h)=>[p[0]+nx*h,p[1]+ny*h],tint=irisStageDark29(view.bg)?'#9fb5c7':'#728292';
    const offset=W<400?18:22;
    const p=shift(a,offset),q=shift(b,offset);
    g.save();
    g.lineCap='round';
    for(const point of [a,b])line(shift(point,5),shift(point,offset+5),'#8694a3aa',.9);
    g.translate((p[0]+q[0])/2,(p[1]+q[1])/2);
    let angle=Math.atan2(dy,dx);
    if(angle>Math.PI/2-.0001)angle-=Math.PI;
    if(angle<-Math.PI/2-.0001)angle+=Math.PI;
    g.rotate(angle);
    const label=prefix+Number(mm.toFixed(1))+(length>88?' мм':'');
    g.font='500 '+(W<400?10:12)+'px "Segoe UI", Arial, sans-serif';
    g.textAlign='center';g.textBaseline='middle';
    let half=(g.measureText(label).width+11)/2;
    for(const sign of [-1,1]){
      const x=sign*length/2;
      if(length/2>half)line([x,0],[sign*half,0],tint,.94);
      poly([[x,0],[x-sign*5,-1.7],[x-sign*5,1.7]],tint);
    }
    g.fillStyle=irisStageDark29(view.bg)?'#d9e7f2':'#455667';g.fillText(label,0,-.7);
    g.restore();
  }
  // A repeatable procedural timber veneer and alternating ply layers.
  const tile=document.createElement('canvas');
  tile.width=512;tile.height=192;
  {
    const c=tile.getContext('2d'),img=c.createImageData(512,192);
    for(let i=0;i<512;i++)for(let j=0;j<192;j++){
      const phase=tau*i/512,theta=tau*j/192;
      const a=j+.95*Math.sin(phase+2*Math.cos(theta))+.65*Math.sin(phase*2+theta);
      const ray=Math.cos(.36*a+Math.sin(phase)*.55),fibres=Math.sin(2.4*a+ray);
      seed=Math.imul(seed,1664525)+1013904223|0;
      const f=ray*6+5*fibres+3*Math.sin(a*1.52+ray)+8*(seed/2147483648);
      const k=(j*512+i)*4;
      img.data[k]=img.data[k+1]=img.data[k+2]=f>0?255:37;
      img.data[k+3]=Math.abs(f)*1.8;
    }
    c.putImageData(img,0,0);
  }
  const veneer=g.createPattern(tile,'repeat');
  function board(x,y,z,w,h,d,thin,inside=false,selected=false,ux=1,uz=0){
    if(!(w>0&&h>0&&d>0))return;
    const dark=view.material==='dark',ply=!dark&&view.material!=='mdf';
    const end=dark?'#101722':ply?'#694321':'#664a31';
    function surface(p,u,v,a,b,normal,horizontal,vertical){
      const edge=thin!==normal, stripe=thin===horizontal;
      const top=normal==='y';
      const colors=dark?(top?['#68717e','#464f5c']:['#47515d','#232c36']):
        ply?(top?['#ffebc5','#e9c48e']:['#f5d6a1','#d4a36a']):
        (top?['#e1bd8c','#c89f6d']:['#d5af7e','#b08456']);
      face(...p,u,v,()=>{
        g.save();
        if(view.wire)g.globalAlpha*=.2;
        g.fillStyle=linear(0,0,a*.33,b,...colors);g.fillRect(0,0,a,b);
        if(ply&&edge){
          const n=Math.max(3,Math.min(15,Math.round((stripe?a:b)/2.6)));
          const delta=(stripe?a:b)/n;
          for(let i=0;i<n;i++){
            const start=i*delta;
            g.fillStyle=i%2?'#9b5b268f':'#fff4d953';
            if(stripe)g.fillRect(start,0,delta,b);else g.fillRect(0,start,a,delta);
            g.fillStyle='#77441f65';
            if(stripe)g.fillRect(start,0,.53,b);else g.fillRect(0,start,a,.53);
          }
        }
        g.fillStyle=ply?veneer:texture;g.fillRect(0,0,a,b);
        if(inside){
          g.fillStyle=top?linear(0,0,0,b,'#4925115a','#49251130','#4925116e'):
            linear(0,0,0,b,'#200f040a','#23150766','#100905b5');
          g.fillRect(0,0,a,b);
        }
        if(normal==='x'){g.fillStyle='#190f0c2e';g.fillRect(0,0,a,b)}
        if(selected){
          g.fillStyle=selected==='error'?(top?'#db393cd6':'#fa24262b'):(top?'#fd8429bd':'#f574161f');g.fillRect(0,0,a,b);
        }
        g.restore();
        g.strokeStyle=selected==='error'?'#ad242a':selected&&top?'#e4650c':view.wire?(irisStageDark29(view.bg)?'#cfdeebd0':'#5c6878be'):end+'c5';
        g.lineWidth=(selected&&top?1.4:.85)/scale;
        g.strokeRect(0,0,a,b);
        if(!view.wire){
          g.lineWidth=.74/scale;g.strokeStyle='#fff5e39e';
          g.strokeRect(1.05,1.05,Math.max(0,a-2.1),Math.max(0,b-2.1));
        }
      });
    }
    // The local axes are the board tangent and its perpendicular in XZ.
    const U=[A[0]*ux+C[0]*uz,A[1]*ux+C[1]*uz];
    const V=[C[0]*ux-A[0]*uz,C[1]*ux-A[1]*uz];
    const along=sa*ux-ca*uz>0?w:0,across=ca*ux+sa*uz>0?0:d;
    surface([x+along*ux,y,z+along*uz],V,B,d,h,'x','z','y');
    surface([x-across*uz,y,z+across*ux],U,B,w,h,'z','x','y');
    surface([x,y,z],U,V,w,d,'y','x','z');
  }
  // Trapezoidal footprint, long edge on the air side. Project the exact
  // sawn ends into every view including the still export, not an XZ decal.
  function mitre(corners,y,height){
    const below=corners.map(({x,z})=>P(x,y+height,z));
    const above=corners.map(({x,z})=>P(x,y,z));
    const sign=Math.sign(corners.reduce((s,a,i)=>{
      const b=corners[(i+1)%4];return s+a.x*b.z-b.x*a.z
    },0));
    const dark=view.material==='dark',edge=dark?'#11181e':'#765235';
    g.save();
    if(view.wire)g.globalAlpha*=.32;
    const skin=dark?['#576571','#273341']:view.material==='mdf'?['#ceaa8a','#966649']:['#eed2a6','#ae805d'];
    const fill=linear(...above[0],...below[0],...skin);
    for(let i=0;i<4;i++){
      const j=(i+1)%4,a=corners[i],b=corners[j];
      if(sign*((b.z-a.z)*sa+(b.x-a.x)*ca)<=0)continue;
      const face=[above[i],above[j],below[j],below[i]];
      poly(face,fill,edge,.9);poly(face,veneer)
    }
    const cap=se>=0?above:below;
    poly(cap,dark?'#79838e':view.material==='mdf'?'#dab897':'#f9daa4',edge,1);
    poly(cap,veneer);
    g.restore();
  }
  function airPath(y){
    const points=geometry.path;
    if(!view.path||!Array.isArray(points)||points.length<2)return;
    const path=points.map(({x,z})=>P(x,y,z));
    const mark='#f96707';
    g.save();g.lineCap='round';g.lineJoin='round';
    g.beginPath();g.moveTo(...path[0]);
    for(let j=1;j<path.length-1;j++){
      const [x,y]=path[j],next=path[j+1],before=path[j-1];
      const dist=([a,b])=>Math.hypot(x-a,y-b);
      const radius=Math.min(13,.3*dist(next),.3*dist(before));
      if(geometry.rog||geometry.frontR3)g.lineTo(x,y);else g.arcTo(x,y,...next,radius);
    }
    g.lineTo(...path[path.length-1]);
    g.strokeStyle='#fff7e7b0';g.lineWidth=4.5;g.stroke();
    g.setLineDash([6,5]);g.strokeStyle=mark;g.lineWidth=2.65;g.stroke();g.setLineDash([]);
    circle(...path[0],3.7,mark,'#fff9ef',1.25);
    if(geometry.tap29){
      const tap=P(geometry.tap29.x,y,geometry.tap29.z);
      const head=DW29.point(current,current.t);
      g.setLineDash([3,3]);line(P(head[0],y,head[2]),tap,'#096d6f',2);g.setLineDash([]);
      circle(...tap,4.7,'#087a79','#fff',1.6)
    }
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i],[a,b]=path[i-1],len=Math.hypot(x-a,y-b);
      const last=i===path.length-1;
      if(len<2||(!last&&len<96))continue;
      g.save();g.translate(last?x:(x+a)/2,last?y:(y+b)/2);
      g.rotate(Math.atan2(y-b,x-a));
      poly([[5,0],[-6,-5],[-3,0],[-6,5]],mark,'#fffae8',.8);
      g.restore();
    }
    g.restore();
  }
  function controls(y){
    const {w,t,walls}=current;
    const compact=W<480||walls.length>5;
    const size=compact?9.5:12.4;
    const space=walls.slice(1).reduce((a,b,i)=>Math.min(a,(b.z-walls[i].z)*Math.hypot(...C)),Infinity);
    const radius=Math.max(6,Math.min(size,space*.43));
    for(let i=0;i<walls.length;i++){
      const {z,gap}=walls[i],tip=i%2?t+gap:w-t-gap;
      const mid=(tip+(i%2?w-t:t))/2;
      for(const type of ['wall','tip']){
        const point=P(type==='tip'?tip:mid,y,z),key=type+i;
        const selected=view.selected===i;
        const active=key===(drag?drag.key:hover),accent=selected||active;
        const color=accent?'#ee701a':'#263646',r=active?radius+1.6:radius;
        const anchor=i%2?w-t:t;
        handles.push({key,type,i,point,r:r+3,from:P(anchor,y,z),to:P(tip,y,z)});
        g.save();g.translate(...point);
        g.shadowColor='#17232f54';g.shadowBlur=4;g.shadowOffsetY=1;
        if(type==='wall'){
          circle(0,0,r,color,'#fff',1.7);
          g.shadowColor='transparent';
          g.font='bold '+Math.min(radius+1,12)+'px Segoe UI, sans-serif';
          g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';
          g.fillText(String(i+1),0,-.5);
        }else{
          const a=Math.atan2(A[1],A[0]);
          circle(0,0,r*.82,'#fff',color,1.6);
          g.rotate(a);g.shadowColor='transparent';g.lineCap='round';g.lineJoin='round';
          const u=r*.43;
          line([-u,0],[u,0],color,1.55);
          for(const j of [1,-1])poly([[j*.38*u,-.53*u],[j*u,0],[j*.38*u,.53*u]],null,color,1.5,false);
        }
        g.restore();
      }
    }
  }
  function issue(i){return Array.isArray(geometry.invalid)&&geometry.invalid.includes(i)}
  function planks(y){
    const {boards,t,h}=current;
    const queue=boards.map(({x1,z1,x2,z2},i)=>{
      const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),u=dx/len,v=dz/len;
      return {
        depth:ca*(z1+z2)/2-sa*(x1+x2)/2,
        a:ca*x1+sa*z1,b:ca*x2+sa*z2,
        da:ca*z1-sa*x1,db:ca*z2-sa*x2,
        paint(){
          if(len>.01)board(x1+v*t/2,y,z1-u*t/2,len,h-2*t,t,'z',true,
            issue(i)?'error':view.selected===i,u,v);
        }
      };
    });
    const [tx,,tz]=DW29.side(current)?DW29.point(current,current.depth*.45-offset):[current.x,current.y,current.depth*.45-offset];
    queue.push({depth:ca*tz-sa*tx,paint:driverBasket});
    // Compare depths on the same sight line, even for long angled boards.
    const atRay=(p,u)=>Math.abs(p.b-p.a)<1e-6?p.depth:p.da+(p.db-p.da)*(u-p.a)/(p.b-p.a);
    for(const a of queue)a.behind=[];
    for(let i=0;i<boards.length;i++)for(let j=i+1;j<boards.length;j++){
      const a=queue[i],b=queue[j];
      const lo=Math.max(Math.min(a.a,a.b),Math.min(b.a,b.b));
      const hi=Math.min(Math.max(a.a,a.b),Math.max(b.a,b.b));
      if(hi-lo<.001)continue;
      const ray=(lo+hi)/2;
      if(atRay(a,ray)<atRay(b,ray))a.behind.push(b);else b.behind.push(a);
    }
    const paint=item=>{
      if(item.drawn)return;
      item.drawn=true;item.behind.forEach(paint);item.paint();
    };
    queue.sort((a,b)=>b.depth-a.depth).forEach(paint);
  }
  function freeHandles(y){
    const {boards,t}=current;
    const active=drag?drag.key:hover,small=W<480||boards.length>6;
    const indices=boards.map((_,i)=>i).sort((a,b)=>(a===view.selected)-(b===view.selected));
    g.save();g.lineCap='round';g.lineJoin='round';
    const renderHandle=(type,i,point,r,ink,from,to)=>{
      const key=type+i;
      const hot=active===key;
      if(hot)r+=1.2;
      if(!view.draw)handles.push({free:true,key,type,i,point,r:Math.max(r+3,10),from,to});
      g.save();g.translate(...point);
      g.shadowColor='#17232f56';g.shadowBlur=3;g.shadowOffsetY=1;
      if(type==='move'){
        circle(0,0,r,ink,'#fff',1.65);
        g.shadowColor='transparent';
        g.font='bold '+(small?10:12)+'px Segoe UI, sans-serif';
        g.textAlign='center';g.textBaseline='middle';g.fillStyle='white';
        g.fillText(String(i+1),0,-.35);
      }else{
        circle(0,0,r,'#fff',ink,2);
        g.shadowColor='transparent';
        circle(0,0,r*(hot?.61:.38),ink);
      }
      g.restore();
    };
    if(view.draw)g.globalAlpha=.48;
    for(const i of indices){
      const {x1,z1,x2,z2}=boards[i];
      const a=P(x1,y,z1),b=P(x2,y,z2),c=P((x1+x2)/2,y,(z1+z2)/2);
      const selected=view.selected===i,hot=active==='move'+i;
      const ink=issue(i)?'#c83337':selected||hot?'#ed6718':'#253748';
      const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(selected||hot||issue(i)){
        line(a,b,'#ffffffb0',4.6);line(a,b,ink,2.4);
      }
      const centerR=small?9.5:11.4,edgeR=(selected?6.6:5.1)*(small?.9:1);
      const button=[...c];
      if(len<2*(centerR+edgeR+3)){
        const rad=Math.atan2(b[1]-a[1],b[0]-a[0]);
        button[0]+=Math.sin(rad)*21;button[1]-=Math.cos(rad)*21;
        line(c,button,ink,1.3);
      }
      if(selected&&issue(i))circle(...button,centerR+3,'#ea7115','#fff',1.3);
      renderHandle('a',i,a,edgeR,ink);
      renderHandle('b',i,b,edgeR,ink);
      renderHandle('move',i,button,centerR,ink,a,b);
    }
    g.restore();
    if(drag&&drag.type==='new'){
      const {x1,z1,x2,z2}=drag.preview;
      const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz);
      const a=P(x1,y,z1),b=P(x2,y,z2);
      if(len>.01){
        const half=t*.5/len,ux=dz*half,uz=-dx*half;
        const quad=[[x1+ux,z1+uz],[x2+ux,z2+uz],[x2-ux,z2-uz],[x1-ux,z1-uz]];
        g.save();
        poly(quad.map(([x,z])=>P(x,y,z)),'#128b9888','#086d7b',1.5);
        g.setLineDash([5,4]);line(a,b,'#fff',1.5);g.restore();
        const label=Math.round(len)+' мм';
        g.save();g.font='600 12px Segoe UI, sans-serif';
        const width=g.measureText(label).width+14;
        const left=Math.max(2,Math.min(W-width-2,b[0]+12)),top=Math.max(2,Math.min(H-27,b[1]-32));
        g.fillStyle='#094f5d';g.fillRect(left,top,width,23);
        g.textBaseline='middle';g.textAlign='center';g.fillStyle='white';
        g.fillText(label,left+width/2,top+11);g.restore();
      }
      circle(...a,4,'#086d7b','#fff',1.6);circle(...b,5,'#086d7b','#fff',1.6);
    }
  }
  function editPlane([x,y]){
    // Invert the projected top plane, including zoom and exploded displacement.
    const [a,b]=P(0,current.t-offset*.64,0);
    const u=(x-a)/scale,v=(y-b)/(scale*se);
    return [ca*u+sa*v,sa*u-ca*v];
  }
  function editable(){return (!view.lid||view.wire||view.exploded)&&se>.14}
  function editPoint(q){return editPlane(q).map(Math.round)}
  function freeMove(q){
    const {type,i,base,anchor}=drag;
    const [x,z]=editPlane(q);
    const dx=Math.round(x-anchor[0]),dz=Math.round(z-anchor[1]);
    if(type==='new'){
      drag.preview.x2=Math.round(x);drag.preview.z2=Math.round(z);
      return;
    }
    const board={...base};
    if(type!=='b'){board.x1+=dx;board.z1+=dz}
    if(type!=='a'){board.x2+=dx;board.z2+=dz}
    onEdit(i,board,type);
  }
  // Overlay in assembled coordinates. Drawing it never registers a pick target.
  function ventilation(span,apertureOnly=false){
    if(view.cool!==true||!Number.isFinite(view.coolGap)||view.coolGap<0)return;
    const {x,y,depth,ventDia}=current,gap=view.coolGap;
    const beam=DW29.side(current)?[A[0]*(current.driverWall29==='right'?-1:1),A[1]*(current.driverWall29==='right'?-1:1)]:C;
    const a=projectHead29(x,y,depth),b=projectHead29(x,y,depth+gap),ink=view.coolWarn?'#bd2d32':'#046e71';
    const u=(a[0]+b[0])/2,v=(a[1]+b[1])/2,length=Math.hypot(...beam);
    const nx=length>1e-5?-beam[1]/length:1,ny=length>1e-5?beam[0]/length:0;
    g.save();g.lineCap='round';g.lineJoin='round';
    const tick=(pt,r)=>[[pt[0]-nx*r,pt[1]-ny*r],[pt[0]+nx*r,pt[1]+ny*r]];
    const stroke=(pts,width=1.6,dashes=[])=>{
      poly(pts,null,'#ffffffcd',width+2,false);
      g.setLineDash(dashes);poly(pts,null,ink,width,false);g.setLineDash([]);
    };
    if(offset&&!apertureOnly)stroke([projectHead29(x,y,depth-offset),a],1,[2,4]);
    if(apertureOnly){
      if(ventDia>0){
        const ring=Array.from({length:65},(_,i)=>projectHead29(x+ventDia*.5*Math.cos(tau*i/64),
          y+ventDia*.5*Math.sin(tau*i/64),depth));
        poly(ring,ink+'55','#fff',3.3);
        poly(ring,null,ink,1.8);
      }else circle(...a,3.1,ink,'white',1.3);
      g.restore();return;
    }
    stroke([a,b],2,[4,3]);
    if(length>1e-5)stroke(tick(b,5),1.7);
    const text=(offset?'В сборе · ':'Зазор ')+Number(gap.toFixed(1)).toLocaleString('ru-RU')+' мм';
    g.font='600 12px Segoe UI, sans-serif';
    const width=Math.ceil(g.measureText(text).width)+19,height=25;
    const left=u<X,sgn=left?-1:1;
    const outer=X+sgn*(span/2+(view.dims?36:12));
    const boxX=Math.min(W-width-5,Math.max(5,left?outer-width:outer));
    const boxY=Math.max(6,Math.min(H-height-6,v-height*.5+(Math.abs(u-(boxX+width/2))<width?42:0)));
    const end=[left?boxX+width:boxX,boxY+height*.5];
    if(length>1e-5&&Math.abs(nx)>.68&&length*gap<28){
      // A displaced dimension remains readable even beside a partition handle.
      const k=sgn*Math.min(36,Math.abs(end[0]-u)*.5)*Math.sign(nx);
      const shift=p=>[p[0]+k*nx,p[1]+k*ny];
      const c=shift(a),d=shift(b);
      stroke([a,c],1,[3,3]);stroke([b,d],1,[3,3]);
      stroke([c,d],2);stroke(tick(c,3),1.4);stroke(tick(d,3),1.4);
      stroke([shift([u,v]),end],1.2,[4,3]);
    }else stroke([[u,v],end],1.2,[4,3]);
    g.beginPath();
    if(g.roundRect)g.roundRect(boxX,boxY,width,height,6);
    else g.rect(boxX,boxY,width,height);
    g.strokeStyle='white';g.lineWidth=2.5;g.stroke();g.fillStyle=ink;g.fill();
    g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';
    g.fillText(text,boxX+width/2,boxY+height/2-.4);
    g.restore();
  }

  function draw(){
    raf=0;handles=[];boxHud=null;
    W=still?.size||canvas.clientWidth;H=still?.size||canvas.clientHeight;
    if(!current||!W||!H)return;
    const ratio=still?1:Math.min(3,window.devicePixelRatio||1);
    const bw=Math.round(W*ratio),bh=Math.round(H*ratio);
    if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}
    g.setTransform(ratio,0,0,ratio,0,0);
    if(still)g.clearRect(0,0,W,H);
    else{
    g.fillStyle=view.bg||'#e5eee7';g.fillRect(0,0,W,H);
    g.fillStyle=irisStageDark29(view.bg)?'#98c4da38':'#637b842d';
    for(let b=H/2%20;b<H;b+=20)for(let a=W/2%20;a<W;a+=20){
      g.beginPath();g.arc(a,b,.72,0,tau);g.fill();
    }
    }
    const {w,h,d,t,x,y,diam,walls}=current;
    if(!(w>0&&h>0&&d>0&&t>0&&diam>0))return;
    ca=Math.cos(az);sa=Math.sin(az);ce=Math.cos(el);se=Math.sin(el);
    const resizing=drag?.type==='box',showSize=canSize()&&(view.resize===true||resizing);
    offset=resizing?drag.offset:view.exploded?Math.min(w,h,d)*.18:0;
    const detached=view.lid&&view.exploded;
    const lidWidth=detached?Math.abs(w*ca)+Math.abs(d*sa):0;
    const gutter=detached?Math.min(52,W*.065):0;
    const extra=offset*2;
    const spanX=Math.abs((w+extra)*ca)+Math.abs((d+extra)*sa);
    const spanY=(h+extra)*ce+Math.abs((w+extra)*sa*se)+Math.abs((d+extra)*ca*se);
    const pad=showSize?(W<430||H<280?34:42):view.dims?(W<400?25:32):14;
    const mount=RISSceneSolids.mounting(current);
    orbit=RISSceneSolids.frame(current,offset,W,H,pad,mount,null,detached);
    ({X,Y,scale}=RISSceneSolids.place(orbit,W,H,zoom,ca,sa,ce,se));
    lidRight=spanX/2;lidRise=0;
    if(mount.paired){
      for(const [z,r] of mount.bounds)
        lidRight=Math.max(lidRight,ca*(x-w/2)+sa*(z-offset-d/2)+Math.abs(ca)*r);
      lidRise=(H/2-Y)/scale;
      if(drag?.frozen)({X,Y,scale,lidRight,lidRise}=drag.frozen);
    }
    // The projected centre follows half the signed change. This keeps
    // the opposite face in place even during a live model redraw.
    if(resizing){
      ({X,Y,scale}=RISSceneSolids.boxFrame(drag,current));
      ({lidRight,lidRise}=drag.frozen);
    }
    // A frozen frame already includes pan at the start of the drag.
    if(!resizing&&!(mount?.paired&&drag?.frozen)){X+=panX;Y+=panY}
    A=[scale*ca,scale*se*sa];B=[0,scale*ce];C=[scale*sa,-scale*se*ca];
    // Capture this frame's projected basis. The overlay may retain project
    // through the next camera movement or while a new frame is queued.
    const [ax,ay]=A,[,by]=B,[cx,cy]=C,ox=X,oy=Y;
    P=(a,b,c=0)=>[ox+ax*(a-w/2)+cx*(c-d/2),oy+ay*(a-w/2)+by*(b-h/2)+cy*(c-d/2)];
    const lateral=DW29.side(current),wall=DW29.key(current),cos=lateral?(wall==='right'?sa:-sa):ca,sin=lateral?-ca:sa;
    driver=mount?RISSceneSolids.assembly(current,mount,g,projectHead29,lateral?C:A,B,cos,sin,ce,se,offset,(drag?drag.key:hover)==='driver',!view.lid||!!view.wire):null;
    const cone=()=>speaker(diam/2,cos,sin);
    const long=spanX*scale, tall=spanY*scale;
    if(!still){
    g.save();
    g.translate(X,Y+tall*.37);g.scale(long*.61,Math.max(14,tall*.195));
    circle(0,0,1,radial(1,'#0c17264f','#14233538','#24354916','#24354900'));g.restore();
    }
    // Floor, then the far walls. At height t the openings align with the lid.
    if(cos<=.001&&driver)driver.outside(cone);
    board(0,h-t+offset,0,w,t,d,'y',true);
    const {free,boards,exitZ,exitW}=current;
    const fascia=free&&QwFrontR3.has(current)?QwFrontR3.aperture(current):null;
    const leftExit=free?current.exitSide==='left':walls.length%2===1;
    const outletStart=free?Math.max(t,Math.min(d-t,exitZ-exitW/2)):walls.length?walls[walls.length-1].z+t/2:t;
    const outletEnd=free?Math.max(t,Math.min(d-t,exitZ+exitW/2)):d-t;
    const frontRuns=fascia?[[0,fascia.lo],[fascia.hi,w]]:[[0,w]];
    const sideRuns=left=>!fascia&&left===leftExit?[[t,outletStart],[outletEnd,d-t]]:[[t,d-t]];
    // Ambient occlusion on the base, extending only along actual wood joints.
    if(!view.wire&&!view.exploded){
      face(0,h-t,0,A,C,()=>{
        g.beginPath();g.rect(0,0,w,d);g.clip();
        const radius=Math.min(w/8,d/8,t*3.1);
        function shade(x,z,size,horiz,sign){
          const a=horiz?0:radius*sign,b=horiz?radius*sign:0;
          g.fillStyle=linear(x,z,x+a,z+b,'#1d1008b3','#3d241345','#43201000');
          g.fillRect(x,z,horiz?size:a,horiz?b:size);
        }
        for(const [a,b] of frontRuns)shade(a,t,b-a,true,1);
        shade(0,d-t,w,true,-1);
        for(const left of [true,false])for(const [a,b] of sideRuns(left)){
          if(b>a)shade(left?t:w-t,a,b-a,false,left?1:-1);
        }
        if(free)boards.forEach(({x1,z1,x2,z2})=>{
          const len=Math.hypot(x2-x1,z2-z1);
          if(len<.01)return;
          g.save();g.translate(x1,z1);g.rotate(Math.atan2(z2-z1,x2-x1));
          for(let dir of [-1,1])shade(0,dir*t/2,len,true,dir);
          g.restore();
        });
        else walls.forEach(({z,gap},i)=>{
          for(let dir of [-1,1])shade(i%2?t+gap:t,z+dir*t/2,w-2*t-gap,true,dir);
        });
      });
    }
    const ribs=current.stiffeners?.length&&typeof RISSceneSolids!=='undefined'?
      RISSceneSolids.braces(current,offset,[sa*ce,-se,-ca*ce],P,g,view):[];
    const showRibs=near=>{
      for(const rib of ribs)if(rib.near===near&&rib.face!=='top')rib.paint();
    };
    const side=left=>{
      for(const [a,b] of sideRuns(left)){
        board(left?-offset:w-t+offset,t,a,t,h-2*t,b-a,'x',left===(sa>=0));
      }
      if(lateral&&left===(wall==='left')&&cos>.001)driver?.outside(cone);
    };
    const front=()=>{
      for(const [a,b] of frontRuns)board(a,t,-offset,b-a,h-2*t,t,'z',ca<0);
      if(!lateral&&ca>.001){
        if(driver)driver.outside(cone);
        else face(x,y,-offset,A,B,cone);
      }
    };
    const rear=()=>board(0,t,d-t+offset,w,h-2*t,t,'z',ca>0);
    const partitionY=t-offset*.64;
    const partitions=()=>{
      for(let j=0;j<walls.length;j++){
        const i=ca>=0?walls.length-j-1:j;
        const {z,gap}=walls[i];
        board(i%2?t+gap:t,partitionY,z-t/2,w-2*t-gap,h-2*t,t,'z',true,!geometry.rog&&view.selected===i);
      }
    };
    if(ca>=0)rear();else front();
    side(sa>=0);
    showRibs(false);
    if(geometry.rog){
      const bevel=i=>mitre(geometry.rog.mitres[i],partitionY,h-2*t);
      const frontParts=()=>{if(sa<0)bevel(0);driverBasket();if(sa>=0)bevel(0)};
      if(ca>=0){bevel(1);partitions();frontParts()}else{frontParts();partitions();bevel(1)}
    }else if(free)planks(partitionY);
    else if(ca>=0){partitions();driverBasket()}else{driverBasket();partitions()}
    showRibs(true);
    side(sa<0);
    if(ca>=0)front();else rear();
    if(view.wire&&!view.lid)for(const rib of ribs)if(rib.face==='top')rib.paint();
    const lidX=detached?(lidRight+lidWidth/2)*scale+gutter:0;
    const lidY=detached?(ce*(h-t)/2+lidRise)*scale:0;
    if(view.lid){
      g.save();
      if(detached){
        g.translate(lidX,lidY);
        g.save();
        g.translate(X,Y+h*-ce*scale/2+(tall-h*ce*scale)*.37);
        g.scale(Math.max(8,lidWidth*scale*.53),Math.max(9,tall*.09));
        circle(0,0,1,radial(1,'#0c17264a','#14233530','#24354916','#24354900'));g.restore();
      }
      if(ribs.length){
        // The extracted lid is translated horizontally in screen space.
        g.save();g.translate(0,offset*B[1]);
        for(const rib of ribs)if(rib.face==='top')rib.paint();
        g.restore();
      }
      board(0,0,0,w,t,d,'y');
      g.restore();
    }
    if(still)return;
    if(editable())airPath(partitionY);
    if(!showSize&&view.dims&&mount?.paired)RISSceneSolids.pairDims(current,offset,ca,sa,se,P,dimension);
    else if(!showSize&&view.dims){
      const zn=ca>=0?-offset:d+offset,xn=sa>=0?w+offset:-offset;
      if(Math.abs(ca)>.13||se>.75)dimension(P(0,h+offset,zn),P(w,h+offset,zn),w);
      if(Math.abs(sa)>.13||se>.75)dimension(P(xn,h+offset,0),P(xn,h+offset,d),d);
      const leftx=ca>=0?-offset:w+offset,leftz=sa>=0?-offset:d+offset;
      dimension(P(leftx,0,leftz),P(leftx,h,leftz),h);
    }
    if(!showSize){
      ventilation(long);
      if(editable()&&!geometry.rog&&!fascia){if(free)freeHandles(partitionY);else controls(partitionY)}
      ventilation(long,true);
    }
    if(drag&&drag.key==='driver'){
      g.save();g.setLineDash([4,4]);
      const width=lateral?d:w,mx=view.magnet&&x===width/2,my=view.magnet&&y===h/2;
      line(projectHead29(x,0,-offset),projectHead29(x,h,-offset),mx?'#00ebe0':'#ffc590',mx?2:1);
      line(projectHead29(0,y,-offset),projectHead29(width,y,-offset),my?'#00ebe0':'#ffc590',my?2:1);
      g.restore();circle(...projectHead29(x,y,-offset),4,'#fb802e','#fff',1.4);
    }
    if(canSize()&&(showSize||!view.draw)){
      boxHud=RISSceneSolids.boxHandles(current,P,g,scale,offset,W,H,drag?drag.key:hover,view.resize===true);
    }
    if(window.irisMotion29&&canvas.id==='fold3d'&&fascia){
      if(ca>0||view.wire)window.irisMotion29.arrow(g,P(fascia.x,h/2,-offset),P(fascia.x,h/2,-offset-60),window.irisMotion29.air[0])
    }else if(window.irisMotion29&&canvas.id==='fold3d'&&Number.isFinite(outletStart+outletEnd)&&outletEnd>outletStart){
      const o=leftExit?-offset:w+offset,z=(outletStart+outletEnd)/2;
      if((leftExit?sa<0:sa>0)||view.wire)window.irisMotion29.arrow(g,P(o,h/2,z),P(o+(leftExit?-60:60),h/2,z),window.irisMotion29.air[0])
    }
    const onProject=canvas.risProject;
    if(typeof onProject==='function'){
      const data={width:W,height:H,scale,project:P,ribs:[],boards:[]};
      if(Number.isFinite(x)&&Number.isFinite(y)){
        data.headWall29=wall;data.separation=offset;
        data.driver=projectHead29(x,y,(mount?.paired?mount.mate:mount?.front??0)-offset);
        if(Number.isFinite(current.depth))data.motor=projectHead29(x,y,current.depth-offset);
      }
      if(fascia){
        data.outer=P(fascia.x,fascia.y,-offset);
        data.frontRunsR3=frontRuns.map(([a,b])=>[P(a,t,-offset),P(b,t,-offset)]);
        data.axisR3=geometry.path.map(a=>P(a.x,partitionY,a.z))
      }else if(Number.isFinite(outletStart+outletEnd)&&outletEnd>outletStart)
        data.outer=P(leftExit?-offset:w+offset,h/2,(outletStart+outletEnd)/2);
      // The inlet is the line tap, or the throat at the end of the
      // first chamber in a back-loaded horn. Align it with the drawn path.
      const path=geometry.path;
      if(path?.length>=2){
        if(current.fold==='bh'){
          const i=(geometry.segs?.length||0)-(geometry.segments?.length||0);
          if(path[i])data.inner=P(path[i].x,partitionY,path[i].z);
        }else{
          const [a,b]=path,dx=b.x-a.x,dz=b.z-a.z;
          const u=Math.min(1,Math.max(0,(geometry.tap||0)/(Math.hypot(dx,dz)||1)));
          data.inner=geometry.tap29?P(geometry.tap29.x,partitionY,geometry.tap29.z):P(a.x+dx*u,partitionY,a.z+dz*u);
        }
      }
      if(geometry.rog){
        data.rogMitres=geometry.rog.mitres.map(c=>c.map(v=>P(v.x,partitionY,v.z)));
        data.rogPath=path.map(v=>P(v.x,partitionY,v.z));
      }
      if(free)boards.forEach(({x1,x2,z1,z2},i)=>{
        data.boards[i]=P((x1+x2)/2,partitionY,(z1+z2)/2);
      });
      else walls.forEach(({z,gap},i)=>{
        data.boards[i]=P((w+(i%2?gap:-gap))/2,partitionY,z);
      });
      // Brace meshes are depth-sorted for painting. Use the original
      // project order for warnings and the same exploded face transforms.
      if(ribs.length)current.stiffeners.forEach((r,i)=>{
        if(!r||!(r.h>0&&r.b>0&&Math.hypot(r.x2-r.x1,r.y2-r.y1)>.01))return;
        const u=t+(r.x1+r.x2)/2,v=t+(r.y1+r.y2)/2,z=t+r.h/2-offset;
        switch(r.face){
          case 'front':data.ribs[i]=P(u,v,z);break;
          case 'back':data.ribs[i]=P(u,v,d-z);break;
          case 'left':data.ribs[i]=P(z,v,u);break;
          case 'right':data.ribs[i]=P(w-z,v,u);break;
          case 'bottom':data.ribs[i]=P(u,h-z,v);break;
          case 'top':{
            if(view.lid){
              const a=P(u,z+offset,v);
              data.ribs[i]=[a[0]+lidX,a[1]+lidY];
            }else if(view.wire)data.ribs[i]=P(u,z,v);
          }
        }
      });
      onProject(data);
    }
  }
  function render(){if(!raf)raf=requestAnimationFrame(draw)}
  function at(e){
    const bounds=canvas.getBoundingClientRect();
    return [(e.clientX-bounds.left)*W/bounds.width,(e.clientY-bounds.top)*H/bounds.height];
  }
  function projectHead29(u,v,n=0){
    return DW29.side(current)?P(...PR25.pos(current,{face:current.driverWall29,u,v},-n)):P(u,v,n)
  }
  function facing29(f){return (f==='front'?ca:f==='right'?sa:-sa)*ce}
  function moveHead29(q){
    // Visible vertical faces meet along a single projected edge. Resolve
    // the cursor in panel axes, allowing a few px of tolerance at the seam.
    if(!drag||!drag.moved)return;
    const faces=['front','right','left'];
    let pick=null,best=Infinity;
    for(const f of faces){
      if(facing29(f)<.045)continue;
      const [u,v]=PR25.project(current,f,P,offset).uv(q),[w,h]=PR25.dims(current,f);
      const error=Math.hypot(Math.max(-u,0,u-w),Math.max(-v,0,v-h));
      if(error<best){best=error;pick={f,u,v}}
    }
    if(!pick||best*scale>Math.max(28,current.diam*scale*.42))return;
    const {f,u,v}=pick,change=f!==drag.wall;
    if(canvas.risQWHead29(f,u-(change?0:drag.dx),v-(change?0:drag.dy),'move',change)&&change){
      drag.wall=f;drag.dx=drag.dy=0
    }
  }
  function baffle([x,y],z=0){
    if(DW29.side(current))return PR25.project(current,DW29.key(current),P,offset-z).uv([x,y]);
    const [a,b]=P(0,0,z-offset);
    const u=(x-a)/(scale*ca);
    return [u,((y-b)/scale-se*sa*u)/ce];
  }
  function pick(q){
    if(!P||!current||geometry.rog)return null;
    if(view.resize===true&&canSize())return boxHud?.pick(q)||null;
    if(current.free&&editable()&&view.draw){
      const [x,z]=editPlane(q);
      if(x>=0&&x<=current.w&&z>=0&&z<=current.d)return {key:'new',free:true,type:'new',i:-1};
    }
    let closest=null,best=Infinity;
    for(const item of handles){
      const n=Math.hypot(q[0]-item.point[0],q[1]-item.point[1]);
      if(n<=item.r&&n<=best){best=n;closest=item}
    }
    if(closest)return closest;
    // The full edge is draggable, even when the pointer misses a numbered knob.
    for(const item of handles){
      if(item.type!=='wall'&&item.type!=='move')continue;
      const [x,y]=item.from,u=item.to[0]-x,v=item.to[1]-y;
      const a=((q[0]-x)*u+(q[1]-y)*v)/(u*u+v*v);
      if(a>=0&&a<=1&&Math.hypot(q[0]-x-a*u,q[1]-y-a*v)<5)return item;
    }
    if(facing29(DW29.side(current)?DW29.key(current):'front')>.045){
      const [x,y]=baffle(q);
      if(driver?RISSceneSolids.hit(current,z=>baffle(q,z)):Math.hypot(x-current.x,y-current.y)<=current.diam*.5)return {key:'driver'};
    }
    const hit=boxHud?.pick(q);
    const frontHole=current.free&&QwFrontR3.has(current)?QwFrontR3.aperture(current):null;
    if(current.free&&(frontHole?hit?.axis==='d'&&hit.negative:hit?.axis==='w'&&hit.negative===(current.exitSide==='left'))){
      const {t,w,exitZ,exitW}=current;
      const a=frontHole?P(frontHole.lo,t,0):P(hit.negative?0:w,t,exitZ-exitW/2);
      const b=frontHole?P(frontHole.hi,t,0):P(hit.negative?0:w,t,exitZ+exitW/2);
      const dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy;
      const r=((q[0]-a[0])*dx+(q[1]-a[1])*dy)/(l2||1);
      if(r>0&&r<1&&Math.hypot(q[0]-a[0]-r*dx,q[1]-a[1]-r*dy)<5+t*scale)return null
    }
    return hit||null;
  }
  function cursor(item){
    if(!item||!item.key)return drag?'grabbing':'grab';
    if(item.type==='box')return item.cursor;
    if(item.type==='new')return 'crosshair';
    if(item.key==='driver'||item.free&&item.i>=0)return 'move';
    const [a,b]=item.type==='tip'?A:C;
    if(Math.abs(b)<Math.abs(a)*.5)return 'ew-resize';
    if(Math.abs(a)<Math.abs(b)*.5)return 'ns-resize';
    return a*b>0?'nwse-resize':'nesw-resize';
  }
  function resizeBy(dx,dy){
    const active=drag;
    const value=RISSceneSolids.boxValue(active,dx,dy);
    if(!Number.isFinite(value)||value===active.requested)return;
    active.requested=value;
    const applied=onBoxResize(active.axis,value,'move',active.negative);
    active.last=Number.isFinite(applied)?applied:current[active.axis];
  }
  function finishSize(){
    if(drag?.type!=='box')return;
    const {axis,last,negative}=drag;
    drag=null;
    onBoxResize(axis,last,'end',negative);
  }
  canvas.style.touchAction='none';canvas.style.cursor='grab';
  function pan(q){
    panX=drag.panX+q[0]-drag.q[0];panY=drag.panY+q[1]-drag.q[1];
  }
  if(still){
    const p=still.project;
    current={...p,walls:p.walls||[],boards:p.boards||[]};geometry=still.geometry||{};
    view={...still.options,path:false};
    return (a,b,cut)=>{az=a;el=b;view.lid=!cut;draw()}
  }
  for(const name of ['mousedown','auxclick'])canvas.addEventListener(name,e=>{if(e.button===1)e.preventDefault()});
  canvas.addEventListener('pointerdown',e=>{
    if(drag||!P||e.button!==0&&e.button!==1)return;
    if(e.button===1){
      e.preventDefault();hover='';
      drag={type:'pan',id:e.pointerId,q:at(e),panX,panY};
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor='grabbing';render();return;
    }
    e.preventDefault();
    const q=at(e),hit=pick(q);
    drag={id:e.pointerId,az,el,q,...hit};
    if(hit?.type==='box'){
      drag.frozen={X,Y,scale,lidRight,lidRise};
      drag.offset=offset;drag.last=drag.requested=hit.size;
      onBoxResize(hit.axis,hit.size,'start',hit.negative);
    }else if(hit&&hit.free){
      drag.anchor=editPlane(q);
      if(hit.type==='new'){
        const [u,v]=editPoint(q);
        drag.preview={x1:u,z1:v,x2:u,z2:v};
      }else{
        drag.base={...current.boards[hit.i]};
        onEdit(hit.i,{...drag.base},hit.type);
      }
    }else if(hit&&hit.key==='driver'){
      const [u,v]=baffle(q);
      drag.frozen={X,Y,scale,lidRight,lidRise};
      drag.dx=u-current.x;drag.dy=v-current.y;
      if(canvas.risQWHead29&&current.fold==='qw'&&DW29.eligible(current)){
        drag.wall=DW29.key(current);
        canvas.risQWHead29(null,0,0,'start')
      }
      drag.cx=e.clientX;drag.cy=e.clientY;
    }else if(hit){
      const {z,gap}=current.walls[hit.i];
      Object.assign(drag,{z,gap,axis:hit.type==='tip'?A:C});
      onWall(hit.i,z,gap);
    }
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor=cursor(hit);render();
  });
  canvas.addEventListener('pointermove',e=>{
    if(!P)return;
    const q=at(e);
    if(!drag){
      const hit=pick(q),key=hit?hit.key:'';
      if(key!==hover){hover=key;render()}
      canvas.style.cursor=cursor(hit);return;
    }
    if(e.pointerId!==drag.id)return;
    if(drag.key==='driver'&&!drag.moved){
      if(Math.hypot(e.clientX-drag.cx,e.clientY-drag.cy)>=4)drag.moved=true;
      else if(canvas.risDriverClick)return;
    }
    const dx=q[0]-drag.q[0],dy=q[1]-drag.q[1];
    if(drag.type==='pan')pan(q);
    else if(drag.type==='box')resizeBy(dx,dy);
    else if(drag.free){freeMove(q)}else if(drag.wall){moveHead29(q)}else if(drag.key==='driver'){
      const [u,v]=baffle(q);
      onMove(Math.round(u-drag.dx),Math.round(v-drag.dy));
    }else if(drag.key){
      const {i,z,gap,type,axis:[u,v]}=drag,dist=(dx*u+dy*v)/(u*u+v*v);
      if(type==='tip')onWall(i,z,Math.round(gap+(i%2?dist:-dist)));
      else onWall(i,Math.round(z+dist),gap);
    }else{
      az=drag.az-dx*.009;
      el=Math.min(Math.PI*.5,Math.max(0,drag.el+dy*.0075));
    }
    render();
  });
  const end=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(drag.type==='pan'&&e.type==='pointerup')pan(at(e));
    const driverClick=e.type==='pointerup'&&drag.key==='driver'&&!drag.moved&&
      Math.hypot(e.clientX-drag.cx,e.clientY-drag.cy)<4;
    if(drag.type==='box'){
      if(e.type==='pointerup'){
        const q=at(e);
        resizeBy(q[0]-drag.q[0],q[1]-drag.q[1]);
      }
      finishSize();
      hover='';canvas.style.cursor='grab';render();return;
    }
    if(drag.wall){
      if(e.type==='pointerup')moveHead29(at(e));
      canvas.risQWHead29(null,0,0,e.type==='pointerup'?'end':'cancel')
    }
    if(drag.type==='new'&&e.type==='pointerup'){
      const q=at(e);
      if(Math.hypot(q[0]-drag.q[0],q[1]-drag.q[1])>=3){
        freeMove(q);
        const board={...drag.preview};drag=null;
        onEdit(-1,board,'new');
      }
    }
    drag=null;
    const hit=e.pointerType==='mouse'?pick(at(e)):null;
    hover=hit?hit.key:'';
    canvas.style.cursor=cursor(hit);render();
    if(driverClick)canvas.risDriverClick?.();
  };
  canvas.addEventListener('pointerup',end);
  canvas.addEventListener('pointercancel',end);
  canvas.addEventListener('lostpointercapture',end);
  canvas.addEventListener('pointerleave',()=>{if(!drag&&hover){hover='';render()}});
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||drag)return;
    e.preventDefault();
    zoom=Math.min(3,Math.max(.5,zoom*Math.exp(-.0014*e.deltaY*(e.deltaMode===1?16:1))));
    render();
  },{passive:false});
  new ResizeObserver(render).observe(canvas);
  window.addEventListener('resize',render);
  function pose(a,b){finishSize();az=a;el=b;zoom=1;panX=panY=0;hover='';drag=null;canvas.style.cursor='grab';render()}
  return {
    flowRepaint29(){render()},
    update(p,g,v){
      if(!!view.resize!==!!v?.resize){
        finishSize();hover='';drag=null;boxHud=null;canvas.style.cursor='grab';
      }
      if(drag&&drag.free&&(!p.free||(drag.type==='new'&&!v?.draw)))drag=null;
      current={...p,walls:Array.isArray(p.walls)?p.walls:[],boards:Array.isArray(p.boards)?p.boards:[]};
      geometry=g||{};view={material:'ply',dims:true,path:true,...v};render();
    },
    getCamera(){return {az,el,zoom,panX,panY,orbit}},
    setCamera(camera){
      if(!camera||drag)return;
      if(Number.isFinite(camera.az))az=camera.az;
      if(Number.isFinite(camera.el))el=Math.min(Math.PI/2,Math.max(-Math.PI/2,camera.el));
      if(Number.isFinite(camera.zoom))zoom=Math.min(3,Math.max(.5,camera.zoom));
      if(Number.isFinite(camera.panX))panX=camera.panX;
      if(Number.isFinite(camera.panY))panY=camera.panY;
      hover='';render()
    },
    reset(){pose(...initial)},
    front(){pose(0,0)},
    top(){pose(0,Math.PI*.5)}
  };
}
