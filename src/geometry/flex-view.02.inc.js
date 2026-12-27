const FlexView13=(()=>{
  'use strict';
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const tau=Math.PI*2;
  const stops=['#142c58','#245acc','#08adca','#32d5a2','#f1dc50','#f7822f','#d72543'];
  function rgb(v){
    if(typeof makeWallView!=='undefined'&&typeof makeWallView.rgb==='function')return makeWallView.rgb(v);
    const x=clamp(Number(v)||0,0,1)*(stops.length-1),i=Math.min(stops.length-2,Math.floor(x)),f=x-i;
    return [1,3,5].map(k=>Math.round((1-f)*parseInt(stops[i].slice(k,k+2),16)+f*parseInt(stops[i+1].slice(k,k+2),16)));
  }
  const lut=new Uint8Array(1024*3);
  for(let i=0;i<1024;i++)lut.set(rgb(i/1023),3*i);
  const outward={front:[0,0,-1],back:[0,0,1],top:[0,-1,0],bottom:[0,1,0],left:[-1,0,0],right:[1,0,0]};
  // The peak of a general three-component harmonic is the long semi-axis
  // of its polarisation ellipse, not the norm of the six complex parts.
  function peakVector(re,im,ur,ui,vr,vi){
    const R=re*re+ur*ur+vr*vr,I=im*im+ui*ui+vi*vi,C=re*im+ur*ui+vr*vi;
    return Math.sqrt(.5*(R+I+Math.hypot(R-I,2*C)));
  }
  function sampler(p,field){
    const {cols=1,rows=1,map,re,im,ur,ui,vr,vi,rx,ix,ry,iy}=field||{};
    const read=(v,k)=>Number.isFinite(v?.[k])?v[k]:0;
    // Keep an empty opening out of the scale, but extrapolate through the
    // blank samples when interpolating at its lip to avoid a false blue ring.
    const magnitudes=Float64Array.from({length:cols*rows},(_,i)=>{
      const m=Math.abs(read(map,i));
      if(m)return m;
      const hidden=(p.holes||[]).some(h=>inHole(h,p.w*(i%cols)/Math.max(1,cols-1),p.h*Math.floor(i/cols)/Math.max(1,rows-1)));
      return !map||hidden?peakVector(read(re,i),read(im,i),read(ur,i),read(ui,i),read(vr,i),read(vi,i)):m;
    });
    return (u,v)=>{
      const x=clamp(u/p.w,0,1)*(cols-1),y=clamp(v/p.h,0,1)*(rows-1);
      const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j;
      const a=i+cols*j,b=i+1<cols?a+1:a,c=j+1<rows?a+cols:a,d=c+b-a;
      const bilinear=L=>L?((1-f)*read(L,a)+f*read(L,b))*(1-g)+((1-f)*read(L,c)+f*read(L,d))*g:0;
      return {re:bilinear(re),im:bilinear(im),map:bilinear(magnitudes),
        ur:bilinear(ur),ui:bilinear(ui),vr:bilinear(vr),vi:bilinear(vi),
        rx:bilinear(rx),ix:bilinear(ix),ry:bilinear(ry),iy:bilinear(iy)};
    };
  }
  const inHole=(h,u,v)=>h.outline?Frame29.within(h,u,v):h.r>0?((u-h.x)/h.r)**2+((v-h.y)/(h.ry??h.r))**2<1:
    Math.abs(u-h.x)<h.w*.5&&Math.abs(v-h.y)<h.h*.5;
  function geometry(p,index,field){
    const sample=sampler(p,field),nodes=[],cells=[],rims=[];
    let peak=0,excursion=0;
    const holes=(p.holes||[]).filter(h=>h&&(h.r>0||h.w>0&&h.h>0));
    const cols=clamp(field?.cols||17,3,65),rows=clamp(field?.rows||17,3,65);
    const du=p.w/(cols-1),dv=p.h/(rows-1);
    // Each node owns paired vertices on opposite sides of its mid-plane.
    function knot(u,v){
      const f=sample(u,v);
      // Kirchhoff plate kinematics at signed thickness z. Field derivatives
      // are in µm/m, just like the solver's joint displacement evaluation.
      const vertex=z=>({x:0,y:0,z:0,u,v,m:f.map,
        ur:f.ur-z*f.rx,ui:f.ui-z*f.ix,vr:f.vr-z*f.ry,vi:f.vi-z*f.iy});
      const a=vertex(p.t*.5),b=vertex(-p.t*.5);
      if(!holes.some(h=>inHole(h,u,v))){
        peak=Math.max(peak,f.map);
        excursion=Math.max(excursion,peakVector(f.re,f.im,a.ur,a.ui,a.vr,a.vi),peakVector(f.re,f.im,b.ur,b.ui,b.vr,b.vi));
      }
      const pair={a,b,u,v,re:f.re,im:f.im};
      nodes.push(pair);return pair;
    }
    const grid=Array.from({length:rows},(_,j)=>Array.from({length:cols},(_,i)=>knot(i*du,j*dv)));
    for(let j=1;j<rows;j++)for(let i=1;i<cols;i++){
      const a=grid[j-1][i-1],b=grid[j-1][i],c=grid[j][i],d=grid[j][i-1];
      let skip=false,mask=null;
      for(const h of holes){
        const x=h.r>0?h.r:h.w/2,y=h.r>0?h.ry??h.r:h.h/2;
        if(h.x+x<a.u||h.x-x>c.u||h.y+y<a.v||h.y-y>c.v)continue;
        if([a,b,c,d].every(k=>inHole(h,k.u,k.v))){skip=true;break}
        if(!mask)mask=[];
        mask.push(h);
      }
      if(!skip)cells.push({a,b,c,d,mask});
    }
    // Mesh the cut edges themselves. The face pass clips holes per pixel
    // in the original plate coordinates, independent of sample spacing.
    const addRim=(a,b,ignore)=>{
      const u=(a.u+b.u)*.5,v=(a.v+b.v)*.5;
      if(u<0||u>p.w||v<0||v>p.h||holes.some(h=>h!==ignore&&inHole(h,u,v)))return;
      if(ignore&&(u<1e-8||v<1e-8||u>p.w-1e-8||v>p.h-1e-8))return;
      const dx=b.u-a.u,dy=b.v-a.v,len=Math.hypot(dx,dy);
      if(len<1e-10)return;
      const ny=(dy*p.u[1]-dx*p.v[1])/len;
      rims.push({a,b,light:(ignore ? .65 : .94)*(.85-.25*ny)});
    };
    const rect=(x0,y0,x1,y1,hole)=>{
      const edges=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
      for(let k=0;k<4;k++){
        const [x,y]=edges[k],[X,Y]=edges[(k+1)%4];
        const n=2*Math.ceil(Math.max(Math.abs(X-x)/du,Math.abs(Y-y)/dv));
        let a=knot(x,y);
        for(let i=1;i<=n;i++){
          const b=knot(x+(X-x)*i/n,y+(Y-y)*i/n);
          addRim(a,b,hole);a=b;
        }
      }
    };
    rect(0,0,p.w,p.h);
    for(const h of holes){
      if(h.r>0){
        const n=clamp(Math.ceil(tau*Math.max(h.r,h.ry||0)/Math.min(du,dv)*2),72,192);
        let a=h.outline?knot(...Frame29.boundary(h,0)):knot(h.x+h.r,h.y);
        for(let i=1;i<=n;i++){
          const angle=tau*i/n,b=h.outline?knot(...Frame29.boundary(h,angle)):knot(h.x+h.r*Math.cos(angle),h.y+(h.ry??h.r)*Math.sin(angle));
          addRim(a,b,h);a=b;
        }
      }else rect(h.x-h.w/2,h.y-h.h/2,h.x+h.w/2,h.y+h.h/2,h);
    }
    return {p,index,cells,rims,nodes,sample,peak,excursion,frame:null,hidden:false};
  }

  function create(canvas,onSelect){
    const ctx=canvas.getContext('2d',{alpha:false});
    const listeners=[],previous={cursor:canvas.style.cursor,touchAction:canvas.style.touchAction,title:canvas.title};
    let width=0,height=0,ratio=1,image,background,depth,owner,backKey='';
    let az=.58,el=.37,zoom=1,panX=0,panY=0,drag=null,hover=-1;
    let lastMesh=null,lastFields=null,settings={},plates=[],seams=[],origin=[0,0,0],span=[1,1,1];
    let peak=0,excursion=0,range=1,amplitude=0,cosine=1,sine=0;
    let request=0,lastPaint=-Infinity,disposed=false,phase=0,stamp=null;
    const listen=(target,type,fn,opts)=>{
      target.addEventListener(type,fn,opts);
      listeners.push(()=>target.removeEventListener(type,fn,opts));
    };
    function fit(){
      const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
      peak=0;excursion=0;
      for(const plate of plates){
        const {p}=plate;
        for(let k=0;k<3;k++){
          const a=p.u[k]*p.w,b=p.v[k]*p.h,t=Math.abs(p.n[k]*p.t*.5);
          lo[k]=Math.min(lo[k],p.o[k]+Math.min(0,a)+Math.min(0,b)-t);
          hi[k]=Math.max(hi[k],p.o[k]+Math.max(0,a)+Math.max(0,b)+t);
        }
        peak=Math.max(peak,plate.peak);excursion=Math.max(excursion,plate.excursion);
      }
      if(plates.length){
        origin=lo.map((x,k)=>(x+hi[k])*.5);
        span=lo.map((x,k)=>Math.max(.0001,hi[k]-x));
      }
    }
    function buffers(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!(w>0&&h>0))return false;
      const moving=amplitude>0||drag;
      const target=moving?1.12:clamp(window.devicePixelRatio||1,1.65,2.4);
      ratio=Math.min(target,Math.sqrt((moving?390000:1250000)/(w*h)));
      const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio));
      if(W!==width||H!==height){
        canvas.width=width=W;canvas.height=height=H;
        image=ctx.createImageData(W,H);
        background=new Uint8ClampedArray(W*H*4);
        depth=new Float32Array(W*H);owner=new Uint16Array(W*H);
        backKey='';
      }
      return true;
    }
    function camera(){
      const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
      const right=[ca,0,sa],down=[se*sa,ce,-se*ca],eye=[sa*ce,-se,-ca*ce];
      const size=v=>Math.abs(v[0])*span[0]+Math.abs(v[1])*span[1]+Math.abs(v[2])*span[2];
      const sx=size(right),sy=size(down);
      const scale=.84*zoom*ratio*Math.min(canvas.clientWidth/Math.hypot(span[0],span[2]),
        canvas.clientHeight/Math.hypot(...span));
      const X=width/2+panX*ratio,Y=height/2+panY*ratio;
      const vector=v=>[dot(v,right)*scale,dot(v,down)*scale,dot(v,eye)*scale];
      const project=v=>{
        const q=vector(sub(v,origin));q[0]+=X;q[1]+=Y;return q;
      };
      return {right,down,eye,scale,X,Y,vector,project,sx:sx*scale,sy:sy*scale};
    }
    function backdrop(cam){
      const {X,Y,sx,sy}=cam,dark=!!settings.dark;
      const key=[X,Y,sx,sy,dark].join('|');
      if(backKey!==key){
        backKey=key;
        const base=dark?[28,42,55]:[238,243,247];
        const period=Math.max(10,Math.round(18*ratio)),wx=Math.max(1,.50*sx),wy=Math.max(2,.094*sy);
        const horizontal=new Float32Array(width);
        for(let x=0;x<width;x++)horizontal[x]=Math.exp(-2*((x-X)/wx)**2);
        for(let y=0;y<height;y++){
          const dy=(y-Y-.45*sy)/wy;
          const shadow=(dark?15:35)*Math.exp(-dy*dy*1.5);
          const light=4-8*y/height;
          for(let x=0,k=y*width*4;x<width;x++,k+=4){
            const grid=x%period===0&&y%period===0?(dark?21:-26):0;
            const tone=light+grid-horizontal[x]*shadow;
            background[k]=base[0]+tone;background[k+1]=base[1]+tone;background[k+2]=base[2]+tone; background[k+3]=255;
          }
        }
      }
      image.data.set(background);depth.fill(-Infinity);owner.fill(0);
    }
    // Linear barycentric coordinates are exact for the orthographic view.
    // Use the interpolated magnitude for the colour, never an RGB blend.
    function triangle(a,b,c,id,mask,light){
      const U=b.x-a.x,V=b.y-a.y,S=c.x-a.x,T=c.y-a.y;
      const det=U*T-S*V;
      if(Math.abs(det)<.00001)return;
      const x0=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))),x1=Math.min(width-1,Math.floor(Math.max(a.x,b.x,c.x)));
      const y0=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y))),y1=Math.min(height-1,Math.floor(Math.max(a.y,b.y,c.y)));
      if(x1<x0||y1<y0)return;
      const ux=T/det,uy=-S/det,vx=-V/det,vy=U/det;
      const z1=b.z-a.z,z2=c.z-a.z,edge=id&1;
      const m0=a.m/range,m1=(b.m-a.m)/range,m2=(c.m-a.m)/range;
      const data=image.data;
      // Subtle shading follows the true slope of the deformed surface.
      const dzx=z1*ux+z2*vx,dzy=z1*uy+z2*vy;
      const k=edge?light:light*(.975+(.06*dzy+.024*dzx)/Math.sqrt(1+dzx*dzx+dzy*dzy));
      const delta=Math.min(.042,ratio*.82*(Math.abs(m1*ux+m2*vx)+Math.abs(m1*uy+m2*vy)));
      for(let y=y0;y<=y1;y++){
        let u=(x0-a.x)*ux+(y-a.y)*uy,v=(x0-a.x)*vx+(y-a.y)*vy;
        for(let x=x0,i=y*width+x0;x<=x1;x++,i++,u+=ux,v+=vx){
          if(u<-.000001||v<-.000001||u+v>1.000001)continue;
          const z=a.z+z1*u+z2*v;
          if(z<=depth[i])continue;
          if(mask){
            const s=a.u+(b.u-a.u)*u+(c.u-a.u)*v,t=a.v+(b.v-a.v)*u+(c.v-a.v)*v;
            let voided=false;
            for(let j=0;j<mask.length;j++)if(inHole(mask[j],s,t)){voided=true;break}
            if(voided)continue;
          }
          depth[i]=z;owner[i]=id;
          const off=i*4;
          if(edge){
            data[off]=91*k;data[off+1]=119*k;data[off+2]=146*k;
          }else{
            const m=clamp(m0+m1*u+m2*v,0,1),idx=3*Math.round(m*1023);
            const band=Math.round(m*10),diff=Math.abs(m-band/10);
            const glint=band>0&&band<10&&diff<delta ? .19*(1-diff/delta):0;
            data[off]=lut[idx]*(k-glint)+255*glint;
            data[off+1]=lut[idx+1]*(k-glint)+255*glint;
            data[off+2]=lut[idx+2]*(k-glint)+255*glint;
          }
        }
      }
    }
    function place(plate,cam){
      const {p}=plate;
      const front=outward[p.face]||p.n;
      plate.hidden=!!(settings.cut&&p.kind==='outer'&&dot(front,cam.eye)>.0001&&settings.selected!==plate.index);
      const O=cam.project(p.o),U=cam.vector(p.u),V=cam.vector(p.v),N=cam.vector(p.n);
      plate.frame={O,U,V,N};
      plate.order=O[2]+(U[2]*p.w+V[2]*p.h)*.5;
      if(plate.hidden)return;
      const dx=N[0]*p.t*.5,dy=N[1]*p.t*.5,dz=N[2]*p.t*.5;
      const du=cosine*amplitude,dv=-sine*amplitude;
      const face=(q,x,y,z)=>{
        const u=q.ur*du+q.ui*dv,v=q.vr*du+q.vi*dv;
        q.x=x+u*U[0]+v*V[0];q.y=y+u*U[1]+v*V[1];q.z=z+u*U[2]+v*V[2];
      };
      for(const k of plate.nodes){
        const {u,v,a,b}=k,offset=k.re*du+k.im*dv;
        const x=O[0]+U[0]*u+V[0]*v+N[0]*offset;
        const y=O[1]+U[1]*u+V[1]*v+N[1]*offset;
        const z=O[2]+U[2]*u+V[2]*v+N[2]*offset;
        face(a,x+dx,y+dy,z+dz);face(b,x-dx,y-dy,z-dz);
      }
    }
    function drawPlate(plate,cam){
      const id=(plate.index+1)*2,N=plate.frame.N;
      const near=N[2]>=0?'a':'b',far=near==='a'?'b':'a';
      const light=.93+.065*Math.abs(N[2]/cam.scale)+(plate.index===hover ? .055:0);
      const skin=side=>{
        for(const {a,b,c,d,mask} of plate.cells){
          triangle(a[side],b[side],c[side],id,mask,light);
          triangle(a[side],c[side],d[side],id,mask,light);
        }
      };
      skin(near);
      for(const {a,b,light} of plate.rims){
        triangle(a.a,a.b,b.b,id+1,null,light);
        triangle(a.a,b.b,b.a,id+1,null,light);
      }
      // A folded profile can expose the far surface close to grazing angles.
      if(amplitude&&Math.abs(N[2])<cam.scale*.65)skin(far);
    }
    function outlines(){
      const pix=image.data,select=settings.selected;
      for(let y=1;y<height-1;y++)for(let x=1,i=y*width+1;x<width-1;x++,i++){
        const key=owner[i];
        if(!key)continue;
        const l=owner[i-1],r=owner[i+1],t=owner[i-width],b=owner[i+width];
        const id=(key>>1)-1;
        const active=id===select||id===hover;
        const outer=l!==key||r!==key||t!==key||b!==key;
        if(!outer&&!active)continue;
        const k=i*4;
        if(active){
          const step=Math.round(ratio*1.6);
          if(!outer&&owner[i-step]===key&&owner[i+step]===key&&owner[i-step*width]===key&&owner[i+step*width]===key)continue;
          pix[k]=id===select?255:125;pix[k+1]=249;pix[k+2]=255;
        }else if(t!==key||l!==key){
          for(let j=0;j<3;j++)pix[k+j]=pix[k+j]*.68+79;
        }else{
          for(let j=0;j<3;j++)pix[k+j]*=.62;
        }
      }
    }
    // Project the bond onto each adjacent moving skin. Only mark pixels
    // owned by that plate, so a hidden seam cannot shine through a wall.
    function jointLine(a,b,id,half,allow){
      const x0=Math.max(0,Math.floor(Math.min(a[0],b[0])-half-1));
      const y0=Math.max(0,Math.floor(Math.min(a[1],b[1])-half-1));
      const x1=Math.min(width-1,Math.ceil(Math.max(a[0],b[0])+half+1));
      const y1=Math.min(height-1,Math.ceil(Math.max(a[1],b[1])+half+1));
      const dx=b[0]-a[0],dy=b[1]-a[1],len2=Math.max(.000001,dx*dx+dy*dy);
      const pixels=image.data;
      for(let y=y0;y<=y1;y++)for(let x=x0,i=y*width+x0;x<=x1;x++,i++){
        if((owner[i]>>1)!==id+1)continue;
        const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/len2,0,1);
        const u=x-a[0]-dx*t,v=y-a[1]-dy*t,r2=u*u+v*v;
        if(r2>(half+1)*(half+1)||depth[i]>a[2]+(b[2]-a[2])*t+allow)continue;
        const k=i*4;
        if(r2<=half*half){
          pixels[k]=255;pixels[k+1]=195;pixels[k+2]=57;
        }else if(pixels[k]!==255){
          pixels[k]=100;pixels[k+1]=62;pixels[k+2]=17;
        }
      }
    }
    function joints(cam){
      for(const seam of seams){
        const {p,q}=seam;
        if(!p||!q)continue;
        const width=Math.max(0,seam.width||0);
        const across=seam.across?cam.vector(seam.across):[cam.scale,0];
        const half=clamp(width*Math.hypot(across[0],across[1])*.34,ratio*.8,ratio*1.95);
        for(const id of [seam.a,seam.b]){
          const plate=plates[id];if(!plate||plate.hidden)continue;
          const {O,U,V,N}=plate.frame,panel=plate.p;
          const local=world=>{
            const d=sub(world,panel.o);
            return [clamp(dot(d,panel.u),0,panel.w),clamp(dot(d,panel.v),0,panel.h)];
          };
          const a=local(p),b=local(q);
          const side=(N[2]<0?-.5:.5)*panel.t;
          const n=Math.max(2,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*cam.scale/12));
          let previous;
          for(let k=0;k<=n;k++){
            const t=k/n,u=a[0]+(b[0]-a[0])*t,v=a[1]+(b[1]-a[1])*t;
            let x=u,y=v,d=side;
            if(amplitude){
              const f=plate.sample(u,v);
              x+=amplitude*((f.ur-side*f.rx)*cosine-(f.ui-side*f.ix)*sine);
              y+=amplitude*((f.vr-side*f.ry)*cosine-(f.vi-side*f.iy)*sine);
              d+=amplitude*(f.re*cosine-f.im*sine);
            }
            const next=O.map((s,i)=>s+x*U[i]+y*V[i]+d*N[i]);
            if(previous)jointLine(previous,next,id,half,3*half+panel.t*cam.scale);
            previous=next;
          }
        }
      }
    }
    function overlay(cam){
      ctx.save();
      if(settings.cut){
        ctx.lineWidth=ratio;ctx.strokeStyle=settings.dark?'#bdddee63':'#38557455';
        ctx.setLineDash([4*ratio,4*ratio]);
        for(const plate of plates)if(plate.hidden){
          const {O,U,V}=plate.frame,{w,h}=plate.p;
          ctx.beginPath();ctx.moveTo(O[0],O[1]);
          for(const [u,v] of [[w,0],[w,h],[0,h]]){
            ctx.lineTo(O[0]+u*U[0]+v*V[0],O[1]+u*U[1]+v*V[1]);
          }
          ctx.closePath();ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      // A small fixed datum makes the front, back and up directions clear
      // when the near panels have been removed.
      if(width>330*ratio&&height>210*ratio){
        ctx.translate(36*ratio,height-35*ratio);ctx.scale(ratio,ratio);
        ctx.font='600 10px "Segoe UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.lineCap='round';ctx.lineWidth=1.6;
        const colors=settings.dark?['#ff9376','#76dcb6','#80caff']:['#bb462c','#007969','#1768b7'];
        for(let i=0;i<3;i++){
          const x=cam.right[i],y=cam.down[i];
          if(Math.hypot(x,y)<.2)continue;
          ctx.fillStyle=ctx.strokeStyle=colors[i];
          ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(20*x,20*y);ctx.stroke();
          ctx.fillText('XYZ'[i],28*x,28*y);
        }
      }
      ctx.restore();
    }
    function schedule(){
      if(!request&&!disposed)request=requestAnimationFrame(draw);
    }
    function draw(now){
      request=0;
      if(disposed||!buffers())return;
      const moving=settings.motion&&amplitude>0;
      if(moving&&now-lastPaint<30){schedule();return}
      if(moving){
        if(stamp!==null)phase=(phase+Math.min(90,now-stamp)*tau/2700)%tau;
        stamp=now;
      }else stamp=null;
      lastPaint=now;
      cosine=Math.cos(phase);sine=Math.sin(phase);
      const cam=camera();
      backdrop(cam);
      for(const plate of plates)place(plate,cam);
      const visible=plates.filter(p=>!p.hidden).sort((a,b)=>b.order-a.order);
      for(const plate of visible)drawPlate(plate,cam);
      outlines();
      if(settings.joints)joints(cam);
      ctx.putImageData(image,0,0);
      overlay(cam);
      if(moving)schedule();
    }
    function update(mesh,fields,opts={}){
      if(disposed)return;
      if(mesh!==lastMesh||fields!==lastFields){
        plates=(mesh?.plates||[]).map((p,i)=>geometry(p,i,fields?.[i]));
        seams=mesh?.seams||[];fit();
        lastMesh=mesh;lastFields=fields;
      }
      settings={selected:-1,...opts};
      range=Number.isFinite(opts.scale)&&opts.scale>0?opts.scale:Math.max(peak,1e-12);
      // One shared factor for every panel keeps phases and relative amplitudes
      // meaningful. Maximum excursion is limited to 5% of the shortest span.
      amplitude=settings.motion&&excursion>0 ? .05*Math.min(...span)/Math.max(excursion,range):0;
      if(!amplitude){phase=0;stamp=null}
      if(hover>=plates.length)hover=-1;
      lastPaint=-Infinity;schedule();
    }
    function pointer(e){
      const bounds=canvas.getBoundingClientRect();
      return [(e.clientX-bounds.left)*canvas.clientWidth/bounds.width,
              (e.clientY-bounds.top)*canvas.clientHeight/bounds.height];
    }
    function pick(q){
      if(!owner)return -1;
      const x=Math.floor(q[0]*width/canvas.clientWidth),y=Math.floor(q[1]*height/canvas.clientHeight);
      if(x<0||y<0||x>=width||y>=height)return -1;
      return (owner[x+y*width]>>1)-1;
    }
    function cursor(){
      canvas.style.cursor=drag?'grabbing':hover>=0?'pointer':'grab';
      canvas.title=drag?'':plates[hover]?.p.label||previous.title||'';
    }
    function motion(q){
      const x=q[0]-drag.start[0],y=q[1]-drag.start[1];
      if(drag.pan){panX=drag.panX+x;panY=drag.panY+y}
      else{
        if(!drag.rotated&&Math.hypot(x,y)<3)return;
        drag.rotated=true;
        az=drag.az-x*.009;el=clamp(drag.el+y*.008,-Math.PI/2,Math.PI/2);
      }
      schedule();
    }
    function finish(e){
      if(!drag||drag.id!==e.pointerId)return;
      const commit=e.type==='pointerup';
      if(commit)motion(pointer(e));
      const d=drag;drag=null;hover=-1;cursor();schedule();
      if(commit&&!d.rotated&&!d.pan&&d.hit>=0)onSelect?.(d.hit);
    }
    const blockMiddle=e=>{if(e.button===1)e.preventDefault()};
    listen(canvas,'mousedown',blockMiddle);
    listen(canvas,'auxclick',blockMiddle);
    listen(canvas,'pointerdown',e=>{
      if(drag||!plates.length||(e.button!==0&&e.button!==1))return;
      e.preventDefault();
      const start=pointer(e);
      drag={id:e.pointerId,start,pan:e.button===1,az,el,panX,panY,hit:pick(start)};
      canvas.setPointerCapture(e.pointerId);hover=-1;cursor();
    });
    listen(canvas,'pointermove',e=>{
      const q=pointer(e);
      if(drag){if(e.pointerId===drag.id)motion(q);return}
      const next=pick(q);
      if(next!==hover){hover=next;cursor();schedule()}
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,type,finish);
    listen(canvas,'pointerleave',()=>{if(!drag&&hover>=0){hover=-1;cursor();schedule()}});
    listen(canvas,'wheel',e=>{
      if(drag||e.ctrlKey||!width)return;
      e.preventDefault();
      const [x,y]=pointer(e),k=clamp(zoom*Math.exp(-.0014*e.deltaY*(e.deltaMode===1?16:1)),.5,5)/zoom;
      panX+=(1-k)*(x-canvas.clientWidth/2-panX);panY+=(1-k)*(y-canvas.clientHeight/2-panY);
      zoom*=k;schedule();
    },{passive:false});
    canvas.style.touchAction='none';cursor();
    const observer=new ResizeObserver(schedule);
    observer.observe(canvas);listen(window,'resize',schedule);
    function clearDrag(){
      if(drag&&canvas.hasPointerCapture?.(drag.id))canvas.releasePointerCapture(drag.id);
      drag=null;hover=-1;
    }
    return {
      update,
      get magnification(){return amplitude*1e6},
      reset(){
        if(disposed)return;
        clearDrag();az=.58;el=.37;zoom=1;panX=panY=0;cursor();schedule();
      },
      dispose(){
        if(disposed)return;
        disposed=true;
        if(request)cancelAnimationFrame(request);
        observer.disconnect();listeners.forEach(stop=>stop());clearDrag();
        canvas.style.cursor=previous.cursor;canvas.style.touchAction=previous.touchAction;
        canvas.title=previous.title||'';
        plates=[];seams=[];owner=depth=image=background=lastMesh=lastFields=null;
      }
    };
  }
  return {create,rgb,stops};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=FlexView13;
