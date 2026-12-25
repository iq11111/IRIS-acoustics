const ModalView11=(()=>{
  'use strict';
  const pi=Math.PI,threshold=.60,positive='#e24c3d',negative='#2068ce',zero='#f8fafc';
  const caches=new WeakMap();
  const clamp=(a,b,x)=>Math.max(a,Math.min(b,x));
  const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const length=v=>Math.hypot(v[0],v[1]);
  const frequency=(m)=>[m.nx,m.ny,m.nz];
  const shape=(m,x,y,z)=>Math.cos(pi*m.nx*x)*Math.cos(pi*m.ny*y)*Math.cos(pi*m.nz*z);
  const decimal=x=>String(Math.round(1000*x)/1000).replace('.',',');
  // A bounded step in phase, not in metres. Table lookup is confined to the
  // coarse search; the final intersections and normals use the cosine model.
  const table=new Float32Array(16384);
  for(let i=0;i<table.length;i++)table[i]=Math.cos(i*pi/8192);
  function frame(P,state){
    const L=[state.w,state.d,state.h],o=P(0,0,0);
    const T=[sub(P(L[0],0,0),o),sub(P(0,L[1],0),o),sub(P(0,0,L[2]),o)];
    const left=T.reduce((v,a)=>v+Math.min(0,a[0]),0);
    const top=T.reduce((v,a)=>v+Math.min(0,a[1]),0);
    const width=T.reduce((v,a)=>v+Math.abs(a[0]),0);
    const height=T.reduce((v,a)=>v+Math.abs(a[1]),0);
    return {L,T,left,top,width,height,o};
  }
  function volume(box,mode,image,signs){
    const {L,T,left,top,width,height}=box;
    const {width:W,height:H,data}=image;
    // The null vector of the screen projection is the viewing ray. Solve
    // using the best conditioned pair, even for near-grazing elevations.
    const ray=[cross(T[1],T[2]),cross(T[2],T[0]),cross(T[0],T[1])];
    let k=0;
    for(let i=1;i<3;i++)if(Math.abs(ray[i])>Math.abs(ray[k]))k=i;
    const i=(k+1)%3,j=(k+2)%3,A=T[i],B=T[j],det=ray[k];
    if(Math.abs(det)<1e-8)return;
    const dz=det>0?-1:1,z0=det>0?1:0;
    const dx=ray[i]*dz/det,dy=ray[j]*dz/det;
    const orders=frequency(mode),nx=orders[i],ny=orders[j],nz=orders[k];
    const ax=nx*pi,ay=ny*pi,az=nz*pi;
    const gx=ax/L[i],gy=ay/L[j],gz=az/L[k];
    const du=dx*nx,dv=dy*ny,dw=dz*nz;
    const sx=nx*8192,sy=ny*8192,sz=nz*8192;
    const step=1/Math.max(1,10*Math.hypot(du,dv,dw));
    const distance=Math.hypot(dx*L[i],dy*L[j],dz*L[k]);
    const ex=-dx*L[i]/distance,ey=-dy*L[j]/distance,ez=-dz*L[k]/distance;
    const light=[-.36,.48,.8],lx=light[i],ly=light[j],lz=light[k];
    const pixelX=width/W,pixelY=height/H;
    const epsilon=1e-9;
    for(let y=0;y<H;y++){
      const v=top+(y+.5)*pixelY;
      for(let x=0;x<W;x++){
        const u=left+(x+.5)*pixelX;
        const x0=(u*B[1]-v*B[0])/det+z0*dx*dz;
        const y0=(v*A[0]-u*A[1])/det+z0*dy*dz;
        let lo=0,hi=1,wall=2;
        if(Math.abs(dx)>epsilon){
          const a=-x0/dx,b=a+1/dx,c=Math.min(a,b);
          if(c>lo){lo=c;wall=0}
          hi=Math.min(hi,Math.max(a,b));
        }else if(x0<0||x0>1)continue;
        if(lo>=hi)continue;
        if(Math.abs(dy)>epsilon){
          const a=-y0/dy,b=a+1/dy,c=Math.min(a,b);
          if(c>lo){lo=c;wall=1}
          hi=Math.min(hi,Math.max(a,b));
        }else if(y0<0||y0>1)continue;
        if(lo>=hi)continue;
        let r=0,g=0,b=0,alpha=0,last=0,prev=lo;
        const index=y*W+x;
        for(let t=lo;;t=Math.min(hi,t+step)){
          const value=table[(((x0+dx*t)*sx+.5)|0)&16383]*
            table[(((y0+dy*t)*sy+.5)|0)&16383]*table[(((z0+dz*t)*sz+.5)|0)&16383];
          let mag=Math.abs(value);
          if(Math.abs(mag-threshold)<.001)
            mag=Math.abs(Math.cos(ax*(x0+dx*t))*Math.cos(ay*(y0+dy*t))*Math.cos(az*(z0+dz*t)));
          let entry=t,intensity=mag;
          // A ray grazing a curved lobe can enter and leave it between
          // two samples. log|phi| is strictly concave between zeroes.
          // Refine a potential maximum before rejecting a near miss.
          if(mag<threshold&&last<threshold&&Math.max(mag,last)>.57&&Math.min(mag,last)>.465){
            const mid=(prev+t)*.5;
            const a=du*Math.tan(ax*(x0+dx*mid)),b=dv*Math.tan(ay*(y0+dy*mid)),c=dw*Math.tan(az*(z0+dz*mid));
            const peak=mid-(a+b+c)/(pi*(du*du+dv*dv+dw*dw+a*a+b*b+c*c));
            if(peak>prev&&peak<t){
              entry=peak;
              intensity=Math.abs(Math.cos(ax*(x0+dx*peak))*Math.cos(ay*(y0+dy*peak))*Math.cos(az*(z0+dz*peak)));
            }
          }
          if(intensity>=threshold&&last<threshold){
            const polarity=value>=0?1:-1;
            const onWall=t===lo;
            let a=0,c=0,d=0;
            if(onWall){
              if(wall===0)a=dx>0?-1:1;
              else if(wall===1)c=dy>0?-1:1;
              else d=dz>0?-1:1;
            }else{
              // Refine each entry into the lobe; use its analytic outward
              // normal -sign(phi)*grad(phi) in physical room dimensions.
              let s=prev+(entry-prev)*(threshold-last)/(intensity-last);
              let u=ax*(x0+dx*s),v=ay*(y0+dy*s),w=az*(z0+dz*s);
              let X=Math.cos(u),Y=Math.cos(v),Z=Math.cos(w);
              const deriv=-pi*(du*Math.sin(u)*Y*Z+dv*Math.sin(v)*X*Z+dw*Math.sin(w)*X*Y);
              if(Math.abs(deriv)>1e-8)s=clamp(prev,entry,s-(X*Y*Z-polarity*threshold)/deriv);
              u=ax*(x0+dx*s);v=ay*(y0+dy*s);w=az*(z0+dz*s);
              X=Math.cos(u);Y=Math.cos(v);Z=Math.cos(w);
              a=gx*Math.sin(u)*Y*Z;c=gy*Math.sin(v)*X*Z;d=gz*Math.sin(w)*X*Y;
              const inv=polarity/Math.sqrt(a*a+c*c+d*d+1e-24);
              a*=inv;c*=inv;d*=inv;
            }
            const diffuse=a*lx+c*ly+d*lz;
            const facing=Math.max(0,a*ex+c*ey+d*ez);
            const spec=Math.max(0,.554*(diffuse+facing));
            const rim=1-facing;
            const strength=onWall?.78+.22*mag:1;
            const gain=(.785+.29*diffuse)*strength;
            const gloss=onWall?5+365*(1-mag)**2:8+37*rim*rim+55*spec**16;
            const opacity=onWall?.68+.22*mag:.79;
            const mix=(1-alpha)*opacity;
            r+=mix*((polarity>0?226:32)*gain+gloss);
            g+=mix*((polarity>0?76:104)*gain+gloss);
            b+=mix*((polarity>0?61:206)*gain+gloss);
            if(!alpha)signs[index]=polarity;
            alpha+=mix;
            if(alpha>.946)break;
          }
          if(t>=hi)break;
          last=mag;prev=t;
        }
        if(alpha>0){
          const q=4*index;
          data[q]=r/alpha;data[q+1]=g/alpha;data[q+2]=b/alpha;data[q+3]=255*alpha;
        }
      }
    }
  }
  function slice(m,image){
    const {width:W,height:H,data}=image;
    const column=new Float64Array(W);
    for(let i=0;i<W;i++)column[i]=Math.cos(pi*m.nx*(i+.5)/W);
    for(let j=0,t=0;j<H;j++){
      const row=Math.cos(pi*m.ny*(j+.5)/H);
      for(let i=0;i<W;i++,t+=4){
        const value=column[i]*row;
        // White at zero, opposite signs exchanged exactly when the slice
        // crosses a Z node. Store only colour here; magnitude along Z is
        // a single factor and can be changed without resampling the plan.
        data[t]=value>=0?226:32;data[t+1]=value>=0?76:104;data[t+2]=value>=0?61:206;
        data[t+3]=255*Math.abs(value);
      }
    }
  }
  function bitmap(ctx,box,mode,iso,flip,rotating){
    const {width,height,T,L}=box;
    const density=ctx.getTransform?.()?.a||1;
    const complexity=mode.nx+mode.ny+mode.nz;
    const budget=rotating?(complexity<=10?48000:18000):iso?(complexity<=10?230000:complexity<=25?145000:88000):220000;
    const scale=Math.min(iso?1.46:1.75,Math.max(1.18,density),Math.sqrt(budget/(width*height)));
    const W=Math.max(2,Math.min(1200,Math.ceil(width*scale)));
    const H=Math.max(2,Math.min(1200,Math.ceil(height*scale)));
    const key=[W,H,...L,...frequency(mode),...T.flat().map(x=>Math.round(x*1e4))].join(':');
    let cache=caches.get(ctx);
    if(!cache){cache={};caches.set(ctx,cache)}
    const slot=iso?'volume':'plan';
    let entry=cache[slot];
    if(!entry||entry.key!==key){
      const canvas=ctx.canvas?.ownerDocument?.createElement('canvas')||
        (typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(W,H));
      canvas.width=W;canvas.height=H;
      const paint=canvas.getContext('2d'),image=paint.createImageData(W,H);
      const signs=iso?new Int8Array(W*H):null;
      if(iso)volume(box,mode,image,signs);
      else slice(mode,image);
      paint.putImageData(image,0,0);
      cache[slot]=entry={key,canvas,paint,image,signs,flip:false};
    }
    if(!iso&&entry.flip!==flip){
      const pixels=entry.image.data;
      for(let i=0;i<pixels.length;i+=4){
        pixels[i]=258-pixels[i];pixels[i+1]=180-pixels[i+1];pixels[i+2]=267-pixels[i+2];
      }
      entry.flip=flip;entry.paint.putImageData(entry.image,0,0);
    }
    return entry;
  }
  function draw(ctx,P,{state,mode,iso=false,z=state.listener?.z??0,driven=false,excitation=1,rotating=false}){
    if(!mode||!frequency(mode).every(n=>Number.isInteger(n)&&n>=0&&n<=512))return;
    const box=frame(P,state),{width,height,left,top,o,L,T}=box;
    if(!(width>=2&&height>=2)||!L.every(a=>a>0))return;
    const [w,d,h]=L;
    const strength=driven?clamp(0,1,Number(excitation)||0):1;
    const zUnit=clamp(0,1,z/h),phase=iso?1:Math.cos(pi*mode.nz*zUnit);
    const intensity=strength*Math.abs(phase),nodeSlice=Math.abs(phase)<1e-8;
    const screen=(u,v,t)=>P(u*w,v*d,t*h);
    const orders=frequency(mode);
    const bitmapData=bitmap(ctx,box,mode,iso,phase<0,rotating);
    const {canvas,signs}=bitmapData;
    ctx.save();
    ctx.save();
    ctx.imageSmoothingEnabled=true;
    if(iso){
      ctx.globalAlpha=strength;
      ctx.drawImage(canvas,o[0]+left,o[1]+top,width,height);
    }else{
      const a=T[0],b=T[1];
      ctx.transform(a[0],a[1],b[0],b[1],o[0],o[1]);
      ctx.fillStyle=zero;ctx.fillRect(0,0,1,1);
      ctx.globalAlpha=nodeSlice?0:intensity;
      ctx.drawImage(canvas,0,0,1,1);
    }
    ctx.restore();

    const marks=[];
    function block(q,r){marks.push([q[0],q[1],r])}
    function free([u,v],r){
      return !marks.some(([x,y,a])=>(x-u)**2+(y-v)**2<(a+r)**2);
    }
    const listener=state.listener;
    if(listener){
      const q=P(listener.x,listener.y,listener.z);block(q,19);block([q[0],q[1]+26],24);
    }
    for(const s of state.sources||[])if(s.enabled!==false)block(P(s.x,s.y,s.z),19);
    function path(points){
      ctx.beginPath();
      points.forEach(([u,v],n)=>n?ctx.lineTo(u,v):ctx.moveTo(u,v));
      ctx.setLineDash([4,3]);ctx.lineWidth=2.2;
      ctx.strokeStyle='#ffffffaa';ctx.stroke();
      ctx.lineWidth=1;ctx.strokeStyle='#243f56cb';ctx.stroke();
      ctx.setLineDash([]);
    }
    function label(q,str,size,color,outline=zero){
      ctx.font='bold '+size+'px "Segoe UI",sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.lineJoin='round';ctx.lineWidth=2.8;
      ctx.strokeStyle=outline;ctx.strokeText?.(str,q[0],q[1]);
      ctx.fillStyle=color;ctx.fillText(str,q[0],q[1]);
    }
    // A nodal plane is a property of the shape, independent of drive.
    // Dense lattices need only the boundary traces to stay legible.
    const zeros=[];
    const total=mode.nx+mode.ny+mode.nz;
    if(!nodeSlice)for(let axis=0;axis<(iso?3:2);axis++){
      const n=orders[axis],gap=length(T[axis])/n;
      if(!n||gap<8)continue;
      for(let j=0;j<n;j++){
        const s=(j+.5)/n;
        if(!iso){
          const pts=axis===0?[screen(s,0,zUnit),screen(s,1,zUnit)]:[screen(0,s,zUnit),screen(1,s,zUnit)];
          path(pts);
          if(gap>44&&n<6)zeros.push(axis===0?screen(s,.08,zUnit):screen(.07,s,zUnit));
        }else{
          const at=(u,v)=>axis===0?screen(s,u,v):axis===1?screen(u,s,v):screen(u,v,s);
          const corners=[at(1,0),at(0,0),at(0,1),at(1,1)];
          if(total<=4)corners.push(corners[0]);
          path(total<=4?corners:axis===2?[at(1,0),at(0,0),at(0,1)]:[at(1,0),at(1,.075)]);
          if(total<=3&&gap>30)zeros.push(axis===2?at(.14,1):at(.88,0));
        }
      }
    }
    if(nodeSlice||strength<1e-8){
      if(width>140&&height>50){
        const msg=nodeSlice?'Узел по Z  ·  '+decimal(zUnit*h)+' м':'Нет возбуждения';
        for(const v of [.28,.7,.5,.12,.87]){
          const q=screen(.5,v,iso?.5:zUnit);
          if(free(q,28)){label(q,msg,12,'#3b5972');break}
        }
      }
      ctx.restore();return;
    }
    // Position signs inside the actual lobe, skipping occluded/overlapping
    // antinodes. At a wall move the glyph just inwards from the maximum.
    const count=iso?orders:[mode.nx,mode.ny,0],num=count.reduce((p,n)=>p*(n+1),1);
    const small=width<240||height<160;
    const visible=(q,polarity)=>{
      if(!signs)return true;
      const u=Math.floor((q[0]-o[0]-left)*canvas.width/width);
      const v=Math.floor((q[1]-o[1]-top)*canvas.height/height);
      if(u<0||u>=canvas.width||v<0||v>=canvas.height)return false;
      const index=v*canvas.width+u;
      return signs[index]===polarity;
    };
    if(intensity>.015&&num<=200){
      const size=small||num>18?15:19;
      const positions=axis=>{
        const n=count[axis];
        if(!n)return [iso?.59:.5];
        return Array.from({length:n+1},(_,i)=>(i===0?.139:i===n?n-.139:i)/n);
      };
      const X=positions(0),Y=positions(1),Z=iso?positions(2):[zUnit];
      let labeled=0;
      for(const t of Z)for(const v of Y)for(const u of X){
        if(labeled>=(small?11:24))break;
        const sign=Math.sign(shape(mode,u,v,t));
        const alternatives=[[u,v,t]];
        for(let i=0;i<(iso?3:2);i++)if(!orders[i]){
          for(const s of [.29,.78]){
            const a=[u,v,t];a[i]=s;alternatives.push(a);
          }
        }
        for(const candidate of alternatives){
          const q=screen(...candidate);
          if(!visible(q,sign)||!free(q,size*.7))continue;
          const dark=sign>0?'#802f25':'#0e407e';
          const bright=intensity>.56;
          label(q,sign>0?'+':'\u2212',size,bright?'#fff':dark,bright?dark+'b3':'#fff');
          block(q,size*.72);labeled++;break;
        }
      }
    }
    for(const q of zeros)if(free(q,9)){
      label(q,'0',10,'#304b60');block(q,9);
    }
    ctx.restore();
  }
  return {draw,positive,negative,zero,threshold};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ModalView11;

;
// Separate the normalized rigid-room eigenfunction from the SPL image sum.
