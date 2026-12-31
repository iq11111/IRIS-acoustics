const AirMix16=(()=>{
 const tau=2*Math.PI;
 function spectrum(lo,hi,step){
  if(![lo,hi,step].every(Number.isInteger)||lo<10||hi>1000||lo>=hi||step<1||step>hi-lo)
    throw Error('Нужны целые частоты от 10 до 1000 Гц. Шаг не больше ширины полосы.');
  const n=1+Math.floor((hi-lo)/step);
  if(n>64)throw Error('До 64 одновременных тонов. Для этой полосы задайте шаг не меньше '+Math.ceil((hi-lo)/64+.0000001)+' Гц.');
  return Array.from({length:n},(_,i)=>lo+i*step);
 }
 const gcd=(x,y)=>y?gcd(y,x%y):x;
 const period=fs=>1/(fs.length===1?fs[0]:fs.reduce(gcd));
 function grid(m,face,depth,channel){
  const [d,...ps]=m.apertures;
  const target=ps.filter(a=>a.channel===channel).sort((a,b)=>b.area-a.area)[0]||ps[0];
  const w=m.width,h=m.height;
  const L=target?Math.hypot(d.x-target.x,d.y-target.y):1;
  let ux=target?(d.x-target.x)/L:0,uy=target?(d.y-target.y)/L:1;
  const ext=(a)=>a.shape==='disk'?a.w/2:(Math.abs(a.w*ux)+Math.abs(a.h*uy))/2;
  const along=(x,y)=>(x-d.x)*ux+(y-d.y)*uy;
  const aa=m.apertures.map(a=>[along(a.x,a.y),ext(a)]);
  const low=Math.min(...aa.map(([u,r])=>u-r))-.045,high=Math.max(...aa.map(([u,r])=>u+r))+.045;
  const span=high-low;
  const nx=36,ny=27,points=[];
  const point=(u,v)=>face?{x:u*w,y:(1-v)*h,z:depth}:
    {x:d.x+ux*(high-v*span),y:d.y+uy*(high-v*span),z:.02+(depth-.02)*u};
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)points.push(point(i/(nx-1),j/(ny-1)));
  return {points,nx,ny,w,h,depth,ux,uy,along,low,high,span,face,point,d,target};
 }
 function prepare(model,field,kind){
  const N=field.length,K=field[0].cone.length,n=K/6;
  const rms=new Float64Array(n),data=[],portArea=model.apertures.slice(1).reduce((s,a)=>s+a.area,0);
  let mx=0,all=0;
  for(let i=0;i<N;i++){
   const {f,flows}=model.rows[i],{cone,port}=field[i],v=new Float64Array(K);
   for(let j=0;j<K;j++){
    v[j]=((kind!=='port'?cone[j]:0)+(kind!=='cone'?port[j]:0));
    rms[Math.floor(j/6)]+=v[j]*v[j]/N;
   }
   const vv=[0,0,0,0];
   for(let j=0;j<flows.length;j++)for(let b=0;b<2;b++)vv[(j?2:0)+b]+=flows[j][b]/(j?portArea:model.apertures[0].area);
   data.push({f,w:f*tau,phase:Math.PI*i*(i-1)/N,v,vv});
  }
  for(let t=0;t<n;t++){
    rms[t]=Math.sqrt(rms[t]);mx=Math.max(mx,rms[t]);
    let e=0;
    for(const z of field)for(let k=t*6;k<t*6+6;k++)e+=z.port[k]**2+z.cone[k]**2;
    all=Math.max(all,Math.sqrt(e/N));
  }
  const face=new Float64Array(model.apertures.length),value=new Float64Array(n*3),shift=new Float64Array(n*3);
  const surface=i=>Math.sqrt(data.reduce((s,r)=>s+r.vv[i]**2+r.vv[i+1]**2,0)/N);
  function at(t){
   value.fill(0);shift.fill(0);
   let vd=0,vp=0,disp=0;
   for(const z of data){
    const phi=t*z.w+z.phase,c=Math.cos(phi)*Math.sqrt(2/N),s=Math.sin(phi)*Math.sqrt(2/N);
    const a=s/z.w,b=c/z.w,u=z.vv;
    vd+=c*u[0]-s*u[1];vp+=c*u[2]-s*u[3];disp+=a*u[0]+b*u[1];
    const v=z.v;
    for(let i=0,j=0;i<K;i+=2,j++){
     value[j]+=c*v[i]-s*v[i+1];
     shift[j]+=a*v[i]+b*v[i+1];
    }
   }
   face.fill(0);
   for(let i=0;i<N;i++){
    const a=t*data[i].w+data[i].phase,c=Math.cos(a)*Math.sqrt(2/N),s=Math.sin(a)*Math.sqrt(2/N);
    const flows=model.rows[i].flows;
    for(let j=0;j<face.length;j++)face[j]+=(c*flows[j][0]-s*flows[j][1])/model.apertures[j].area;
   }
   return {value,shift,vd,vp,disp,face};
  }
  return {at,rms,mx,all,cone:surface(0),port:surface(2),data};
 }
 return {period,spectrum,grid,prepare};
})();

function airPainter16(canvas){
 const ctx=canvas.getContext('2d'),texture=document.createElement('canvas'),tg=texture.getContext('2d');
 let pick=null,box=null,cache=null,layout='',samplePoints=[];
 const shade=(a,b,u)=>a.map((v,i)=>Math.round(v+(b[i]-v)*u));
 const palette=Array.from({length:511},(_,i)=>{
  const v=i-255,t=Math.abs(v)/255;
  const from=[12,30,49],mid=v>0?[161,75,31]:[12,90,132],top=v>0?[255,192,103]:[49,221,248];
  return t<.58?shade(from,mid,t/.58):shade(mid,top,(t-.58)/.42);
 });
 const pickNearest=(x,y)=>{
  let min=Infinity,id=-1;
  for(let i=0;i<samplePoints.length;i++){
    const [sx,sy]=samplePoints[i],d=(x-sx)**2+(y-sy)**2;
    if(d<min){min=d;id=i}
  }
  return id;
 };
 function setup(g,m,cfg,W,H,ratio){
  const {w,h,span,depth,face,low,high}=g,cut=cfg.view==='cut',body=cfg.view==='3d';
  const yw=cfg.yaw*Math.PI/180,pt=cfg.tilt*Math.PI/180;
  const c=Math.cos(yw),s=Math.sin(yw),t=Math.sin(pt),u=Math.cos(pt);
  // Orthographic world projection. The slice plane passes through the
  // centres of the actual driver and the chosen radiating window.
  const proj=face?(x,y,z)=>[x,-y]:cut?(x,y,z)=>[z,-g.along(x,y)]:
    (x,y,z)=>[c*x+s*z,-s*t*x-u*y+c*t*z];
  const pos=({x,y,z})=>proj(x,y,z),fc=[[0,0],[w,0],[w,h],[0,h]],deep=Math.min(+cfg.depthBox,w*.6,h*.8);
  const corners=[g.point(0,0),g.point(1,0),g.point(0,1),g.point(1,1)].map(pos);
  if(body)for(const [x,y] of fc)corners.push(proj(x,y,0),proj(x,y,-deep));
  if(cut)corners.push([-.045,-high]);
  const x=corners.map(v=>v[0]),y=corners.map(v=>v[1]),X=Math.min(...x),Y=Math.min(...y),a=Math.max(...x)-X,b=Math.max(...y)-Y;
  const scale=Math.min((W-42)/a,(H-55)/b),ox=(W-scale*a)/2-X*scale,oy=(H-scale*b)/2-Y*scale+2;
  const P=(x,y,z)=>{const a=proj(x,y,z);return [a[0]*scale+ox,a[1]*scale+oy]};
  const point=({x,y,z})=>P(x,y,z);
  samplePoints=g.points.map(point);
  cache=document.createElement('canvas');cache.width=canvas.width;cache.height=canvas.height;
  const bkg=cache.getContext('2d');bkg.scale(ratio,ratio);
  const bg=bkg.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#142d40');bg.addColorStop(.7,'#081827');bg.addColorStop(1,'#0e2233');
  bkg.fillStyle=bg;bkg.fillRect(0,0,W,H);
  bkg.fillStyle='#779aba33';for(let i=12;i<W;i+=18)for(let j=12;j<H;j+=18)bkg.fillRect(i,j,1,1);
  function polygon(ps,fill,stroke){
    bkg.beginPath();ps.forEach(([x,y],i)=>i?bkg.lineTo(x,y):bkg.moveTo(x,y));bkg.closePath();
    if(fill){bkg.fillStyle=fill;bkg.fill()}if(stroke){bkg.strokeStyle=stroke;bkg.stroke()}
  }
  if(!cut){
    if(body){
      for(const [a,b,color] of [[0,3,'#0c1826'],pt>0?[3,2,'#345063']:[0,1,'#24394a']]){
       const h=fc[a],j=fc[b];polygon([P(...h,0),P(...j,0),P(...j,-deep),P(...h,-deep)],color,'#517082');
      }
    }
    const zero=P(0,0,0),right=P(1,0,0),top=P(0,1,0);
    bkg.save();bkg.transform(right[0]-zero[0],right[1]-zero[1],top[0]-zero[0],top[1]-zero[1],...zero);
    bkg.lineWidth=1.2/scale;
    let grad=bkg.createLinearGradient(0,h,w,0);grad.addColorStop(0,'#345469');grad.addColorStop(1,'#152c40');
    bkg.fillStyle=grad;bkg.strokeStyle='#7690a1';bkg.fillRect(0,0,w,h);bkg.strokeRect(0,0,w,h);
    for(const a of m.apertures){
      bkg.save();bkg.translate(a.x,a.y);
      const r=a.w*.5,cone=a.kind==='cone',color=cone?'#7cdccc':'#ffb35f';
      function ring(f,ink,line){bkg.beginPath();bkg.arc(0,0,r*f,0,2*Math.PI);bkg.fillStyle=ink;bkg.fill();if(line){bkg.strokeStyle=line;bkg.stroke()}}
      if(cone){
       ring(1.11,'#081421','#52647a');ring(1.02,'#142c3c',color);
       let c=bkg.createRadialGradient(0,0,0,0,0,r);
       ['#0f2030','#263c4f','#0d1725','#192735','#465968','#14202e'].forEach((col,i)=>c.addColorStop([0,.31,.73,.77,.91,1][i],col));
       ring(1,c);
       c=bkg.createRadialGradient(-r*.14,r*.15,.01*r,0,0,r*.34);c.addColorStop(0,'#536675');c.addColorStop(1,'#040c16');ring(.34,c,'#415160');
      }else if(a.shape==='disk'){ring(1,'#030b16',color);ring(.88,'#08101b','#344154')}
      else{bkg.fillStyle='#050e1b';bkg.fillRect(-r,-a.h/2,a.w,a.h);bkg.strokeStyle=color;bkg.strokeRect(-r,-a.h/2,a.w,a.h)}
      bkg.restore();
    }
    bkg.restore();
  }else{
    // Functional section. The rigid piston and the mouth are in z=0.
    const bx=ox,top=oy-high*scale,bt=oy-low*scale;
    const bar=Math.min(18,scale*.025);
    bkg.fillStyle='#456176';bkg.fillRect(bx-bar,top,bar,bt-top);
    for(const a of m.apertures){
      const vx=a.x-g.d.x,vy=a.y-g.d.y;
      const o=vx*g.ux+vy*g.uy,lateral=vx*g.uy-vy*g.ux;
      let start,end;
      if(a.shape==='disk'){
        const l=Math.sqrt((a.w/2)**2-lateral*lateral);if(!Number.isFinite(l))continue;
        start=o-l;end=o+l;
      }else{
        const span1=(x,len,u)=>Math.abs(u)<1e-10?Math.abs(x)>len/2?[1,0]:[-Infinity,Infinity]:[(x-len/2)/u,(x+len/2)/u].sort((a,b)=>a-b);
        const A=span1(vx,a.w,g.ux),B=span1(vy,a.h,g.uy);
        start=Math.max(A[0],B[0]);end=Math.min(A[1],B[1]);if(end<=start)continue;
      }
      const top=oy-end*scale,bottom=oy-start*scale;
      const cone=a.kind==='cone';
      bkg.fillStyle='#071421';bkg.fillRect(bx-bar-1,top,bar+2,bottom-top);
      bkg.fillStyle=cone?'#6de0ca':'#ffb368';bkg.fillRect(bx-2,top,3,bottom-top);
      if(cone)polygon([[bx,top],[bx-1.42*bar,top+(bottom-top)*.39],[bx-1.42*bar,top+(bottom-top)*.61],[bx,bottom]],null,'#74bfb6');
    }
  }
  const A=point(g.point(0,0)),B=point(g.point(1,0)),C=point(g.point(0,1));
  const dx=[B[0]-A[0],B[1]-A[1]],dy=[C[0]-A[0],C[1]-A[1]];
  const pitch=Math.max(8,Math.min(Math.hypot(...dx)/(g.nx-1),Math.hypot(...dy)/(g.ny-1)));
  const line=face?'Вид спереди  ·  z = '+Math.round(depth*1000)+' мм':cut?'Разрез через центры  ·  +z →':'Срез поля  ·  перетащите для поворота';
  bkg.font='500 12px Segoe UI, sans-serif';bkg.fillStyle='#bbcede';bkg.fillText(line,13,18,W-26);
  const unit=Math.max(.001,[.001,.005,.01,.02,.05,.1,.2,.5,1,2].filter(v=>v*scale<Math.min(95,W*.2)).pop()||.001);
  bkg.strokeStyle='#9bbaca';bkg.lineWidth=1;bkg.beginPath();bkg.moveTo(14,H-16);bkg.lineTo(14,H-11);bkg.lineTo(14+unit*scale,H-11);bkg.lineTo(14+unit*scale,H-16);bkg.stroke();
  bkg.fillText(Math.round(unit*1000)+' мм',21+unit*scale,H-8);
  texture.width=g.nx;texture.height=g.ny;
  const im=tg.createImageData(g.nx,g.ny);
  return {scale,proj,im,body,face,A,dx,dy,pitch,P};
 }
 function render(g,m,cfg,scene){
  const W=canvas.clientWidth,H=canvas.clientHeight,ratio=Math.min(2,window.devicePixelRatio||1.0);
  if(!W||!H)return;
  const current=[W,H,ratio,cfg.view,cfg.yaw,cfg.tilt].join('/');
  if(!box||box.g!==g||layout!==current){
   canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);
   box=setup(g,m,cfg,W,H,ratio);box.g=g;layout=current;
  }
  const {scale,proj,im,body,face,A,dx,dy,pitch}=box;
  ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(cache,0,0);ctx.scale(ratio,ratio);
  const {value,shift}=scene,top=cfg.max;
  const norm=x=>Math.min(1,Math.asinh(12*Math.abs(x)/top)/3.17978544);
  for(let i=0;i<samplePoints.length;i++){
   const v=value[i*3+2],z=norm(v);
   const p=palette[Math.round(255+255*z*Math.sign(v))];
   const k=i*4;im.data[k]=p[0];im.data[k+1]=p[1];im.data[k+2]=p[2];im.data[k+3]=Math.round(face?30+z*168:body?80+z*160:215);
  }
  tg.putImageData(im,0,0);
  ctx.save();ctx.transform(...dx,...dy,...A);
  ctx.beginPath();ctx.rect(0,0,1,1);ctx.clip();
  ctx.drawImage(texture,-.5/(g.nx-1),-.5/(g.ny-1),g.nx/(g.nx-1),g.ny/(g.ny-1));ctx.restore();
  ctx.lineWidth=1.2;ctx.lineCap='round';
  for(let i=samplePoints.length-1;i>=0;i--){
    const k=3*i,[x,y]=samplePoints[i],vv=value[k+2],power=Math.hypot(value[k],value[k+1],vv),q=norm(power);
    const [vx,vy]=proj(value[k],value[k+1],vv),[sx,sy]=proj(shift[k],shift[k+1],shift[k+2]);
    const amt=scale*cfg.gain;
    if(cfg.dots){
     const x1=x+amt*sx,y1=y+amt*sy;
     ctx.fillStyle=vv>0?'#ffe2ac':'#afeef9';ctx.globalAlpha=.38+q*.62;
     const r=(.95+q*.95)*Math.min(1,pitch/8);
     ctx.beginPath();ctx.arc(x1,y1,r,0,Math.PI*2);ctx.fill();
    }
    const len=Math.hypot(vx,vy);
    if(!cfg.arrows||len<1e-12||i%g.nx%2||Math.floor(i/g.nx)%2||q<.018)continue;
    ctx.globalAlpha=Math.min(.99,.47+q);
    ctx.strokeStyle=vv>0?'#ffcd84':'#7eeaff';
    const l=q*pitch*1.9*(len/power),a=vx/len,b=vy/len;
    const X=x+l*a,Y=y+l*b,L=Math.min(4,l*.42);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.lineTo(X-a*L+b*.56*L,Y-b*L-a*.56*L);ctx.moveTo(X,Y);ctx.lineTo(X-a*L-b*.56*L,Y-b*L+a*.56*L);ctx.stroke();
  }
  ctx.globalAlpha=1;
  // At z=0 the normal boundary condition is u=Q/S. Show the sign of
  // the velocity at the mouth, also where the slice misses a channel.
  if(body&&cfg.arrows){
    const [ex,ey]=proj(0,0,1),len=Math.hypot(ex,ey),ax=ex/len,ay=ey/len;
    for(const [j,a] of m.apertures.entries()){
     if(cfg.src!=='both'&&cfg.src!==a.kind)continue;
     const v=scene.face[j],q=norm(v);if(q<.02)continue;
     const spacing=Math.max(16,scale*.042);
     const nx=Math.min(9,Math.max(1,Math.floor(a.w*scale/spacing))),ny=Math.min(8,Math.max(1,Math.floor(a.h*scale/spacing)));
     ctx.globalAlpha=.45+.55*q;
     for(let i=0;i<nx;i++)for(let r=0;r<ny;r++){
      const dx=((i+.5)/nx-.5)*a.w,dy=((r+.5)/ny-.5)*a.h;
      if(a.shape==='disk'&&Math.hypot(dx,dy)>a.w*.445)continue;
      const [x,y]=box.P(a.x+dx,a.y+dy,0);
      const L=q*(W>500?31:20)*len,h=Math.min(L*.41,4.2),b=Math.sign(v);
      const X=x+(v>0?ax*L:0),Y=y+(v>0?ay*L:0);
      ctx.beginPath();ctx.moveTo(X-b*ax*L,Y-b*ay*L);ctx.lineTo(X,Y);
      ctx.lineTo(X-b*ax*h+.60*ay*h,Y-b*ay*h-.60*ax*h);
      ctx.moveTo(X,Y);ctx.lineTo(X-b*ax*h-.60*ay*h,Y-b*ay*h+.60*ax*h);
      ctx.lineWidth=2.8;ctx.strokeStyle='#041420a0';ctx.stroke();ctx.lineWidth=1.5;
      ctx.strokeStyle=b>0?'#ffd18d':'#65eaff';ctx.stroke();
     }
    }
    ctx.globalAlpha=1;
  }
  if(samplePoints[cfg.probe]){
    const [x,y]=samplePoints[cfg.probe];ctx.strokeStyle='#031625';ctx.lineWidth=4;
    ctx.beginPath();ctx.arc(x,y,6,0,2*Math.PI);ctx.stroke();ctx.lineWidth=1.8;ctx.strokeStyle='#fff';ctx.stroke();
  }
  ctx.textAlign='right';ctx.fillStyle='#e3f0fa';ctx.font='500 11.5px Segoe UI, sans-serif';
  ctx.fillText('z  '+(face?Math.round(g.depth*1000):'20…'+Math.round(g.depth*1000))+' мм',W-12,H-8,W*.48);
 }
 return {render,pick:pickNearest};
}
// These local labs assume one cone and a supported mouth in a plane. Never show
// the response of the first cone as a map of a distributed array.
function limitedFlow29(title,reason){
 const d=lab18(title,'Границы модели','<p class="i18note" id="flowScope29"></p><div class="i18row" id="flowChoices29"></div>');
 d.id='limitedFlow29';
 d.querySelector('#flowScope29').textContent=reason;
 const bar=d.querySelector('#flowChoices29');
 for(const [key,caption] of [['spl','SPL'],['phase','Фаза'],...(p.vent?[['air','Скорость воздуха']]:[])]){
   const b=document.createElement('button');b.type='button';b.dataset.curve29=key;
   b.textContent=caption;b.onclick=()=>{d.close();setCurve(key);$('graph').scrollIntoView({block:'center'})};
   bar.append(b)
 }
}
function openAir16(example=false){
 if(!example&&!p.bp22&&!p.fold&&!p.horn&&!multi20(p)){
  const why=Tube29.has(p)?'Для овального устья карта перед фасадом ещё не проверена.':
    Drivers29.active(p)?'Карта перед фасадом рассчитана на одну головку. На графиках учтена вся группа.':
    p.driverWall29&&p.driverWall29!=='front'?'Карта требует динамик на фасаде. Для текущей стенки доступны графики.':'';
  if(why)return limitedFlow29('Движение воздуха',why)
 }
 if(!example&&Dock26.active(p))return notify('Поле перед фасадом рассчитано только для фронтального выхода. Для другого положения смотрите АЧХ, фазу и график скорости порта.');
 if(p.bp22)return bp22Blocked();
 if(!example&&multi20(p))return warnOneTube20();
 const dialog=document.createElement('dialog');
 dialog.id='air16';dialog.setAttribute('aria-label','Движение воздуха');
 document.body.appendChild(dialog);
 const $a=k=>dialog.querySelector('#af'+k),list=s=>Array.from(dialog.querySelectorAll(s));
 const put=(k,s)=>{$a(k).textContent=s},flip=(a,v)=>{a.dataset.on=String(v);a.setAttribute('aria-pressed',String(v))};
 const say=(k,s)=>{put(k,s);$a(k).hidden=!s},fmtA=(x,n=1)=>Number(x).toFixed(n).replace('.',',');
 const num=x=>Math.abs(x)<.000005?'0':Math.abs(x)<.001?x.toExponential(1).replace('.',','):fmtA(x,Math.abs(x)<.1?3:2);
 const speed=x=>num(x)+' м/с';
 const press=(k,cb)=>{$a(k).onclick=cb};
 const close=()=>dialog.close();
 let q,first;
 const sample=!!example;
 try{
  if(!sample&&(p.fold||p.horn))throw Error('Для ЧВ и рупоров нужна геометрия открытых выходов и их распределение скорости. Здесь доступны фазоинвертор и закрытый ящик.');
  if(!sample&&!result)throw Error('Исправьте параметры текущего проекта, чтобы вычислить расход воздуха.');
  q=sample?working({...base}):working(p,cooling);
  first=airSources16(q,[clamp(+freq,10,1000)]);
 }catch(e){
  dialog.innerHTML='<div class="afHead"><h2>Движение воздуха</h2><div class="afStretch"></div><button id="afClose" class="afClose" aria-label="Закрыть">×</button></div><div class="afEmpty"><b>'+esc(e.message)+'</b><p>Чтобы увидеть движение в своём коробе, выберите «Фазоинвертор» или «ЗЯ» в настройках. Учебный пример откроется отдельно, сохранив текущий проект.</p>'+(sample?'':'<button id="afExample" class="afSolid">Открыть пример ФИ</button>')+'</div>';
  if(!sample)press('Example',()=>{dialog.addEventListener('close',()=>openAir16(true),{once:true});close()});
  press('Close',close);dialog.onclose=()=>dialog.remove();dialog.showModal();return;
 }
 dialog.innerHTML="<div class=\"afHead\"><h2>Движение воздуха</h2><span class=\"afTag\" id=\"afKind\"></span><span class=\"afSubtitle\" id=\"afSub\"></span><div class=\"afStretch\"></div><button id=\"afPhase\">Фаза ↗</button><button class=\"afClose\" id=\"afClose\" aria-label=\"Закрыть\">×</button></div>\n<div class=\"afPad\">\n<div class=\"afGrid\">\n<div>\n <div class=\"afStrip\">\n  <div class=\"afTabs\" aria-label=\"Вклад в поле\" role=\"group\"><button data-src=\"port\">Порт</button><button data-src=\"cone\">Динамик</button><button data-src=\"both\">Вместе</button></div>\n  <div class=\"afTabs\" aria-label=\"Вид\" role=\"group\"><button data-view=\"3d\">3D</button><button data-view=\"cut\">Разрез</button><button data-view=\"face\">Перед фасадом</button></div>\n </div>\n <div class=\"afScreen\">\n  <div class=\"afStage\"><canvas id=\"afView\" tabindex=\"0\" aria-label=\"Поле скорости воздуха. Щёлкните для выбора точки или переместите её стрелками.\"></canvas><div id=\"afLoading\" role=\"status\">Расчёт поля…</div></div>\n  <div class=\"afScale\"><span>Внутрь</span><span class=\"afRamp\"></span><span>Наружу</span><span id=\"afUnits\"></span></div>\n </div>\n <div id=\"afPlayer\" class=\"afRow\"><button class=\"afSolid\" id=\"afPlay\">Пауза</button><input id=\"afTime\" type=\"range\" min=\"0\" max=\"2000\" step=\"1\" value=\"0\" aria-label=\"Момент периода\"><span class=\"afT\" id=\"afClock\"></span><select id=\"afRate\" aria-label=\"Темп анимации\"><option value=\"0.35\">×0,35</option><option value=\"1\" selected>×1</option><option value=\"2\">×2</option></select></div>\n <div class=\"afStats\" aria-live=\"off\">\n <div><small>Порт · устье</small><strong id=\"afVp\"></strong><small id=\"afVpR\"></small></div>\n <div><small>Диффузор</small><strong id=\"afVd\"></strong><small id=\"afVdR\"></small></div>\n <div><small>Точка · по оси Z</small><strong id=\"afVz\"></strong><small id=\"afVzR\"></small></div>\n </div>\n <div class=\"afRow\" id=\"afGridNote\"><span id=\"afWhere\" class=\"afNote\"></span><button id=\"afPin\">Запомнить</button></div>\n <div id=\"afMemo\"></div>\n <div class=\"afNote\" id=\"afHint\"></div>\n</div>\n<div class=\"afPanel\">\n <div class=\"afBlock\">\n <div class=\"afTabs\" role=\"group\" aria-label=\"Состав сигнала\"><button data-mode=\"one\">Одна частота</button><button data-mode=\"multi\">Все сразу</button></div>\n <div class=\"afBlock\" id=\"afOne\">\n <div class=\"afRow\"><label>Частота, Гц<input id=\"afHz\" type=\"number\" step=\"any\" min=\"10\" max=\"1000\"></label>\n <button id=\"afFb\" style=\"align-self:end\">На Fb</button></div>\n <input id=\"afFreq\" type=\"range\" min=\"0\" max=\"2000\" step=\"1\" aria-label=\"Частота тона\">\n </div>\n <div class=\"afBlock\" id=\"afMulti\" hidden>\n <div class=\"afRow\"><label>От, Гц<input type=\"number\" id=\"afLo\" min=\"10\" max=\"999\" value=\"20\"></label><label>До, Гц<input type=\"number\" id=\"afHi\" min=\"11\" max=\"1000\" value=\"120\"></label><label>Шаг, Гц<input type=\"number\" id=\"afStep\" min=\"1\" max=\"990\" value=\"5\"></label></div>\n <span class=\"afNote\">Мультитон · до 64 частот одновременно. Общее напряжение сохраняется.</span>\n </div>\n <div class=\"afRow\"><label>Сигнал, В RMS<input id=\"afVolts\" type=\"number\" min=\"0.01\" max=\"1000\" step=\"any\"></label><button id=\"afReset\" style=\"align-self:end\">Сбросить</button></div>\n <div class=\"afNote\" id=\"afSignal\"></div><div role=\"alert\" id=\"afErr\" hidden></div>\n </div>\n <div class=\"afControl\">\n <div class=\"afRow\"><b>Скорость · м/с RMS</b></div>\n <canvas id=\"afGraph\" aria-label=\"Спектр скорости устья и диффузора. Нажмите для выбора отдельного тона\"></canvas>\n <div class=\"afRow\"><small class=\"afKey\" id=\"afKP\" style=\"--af-key:#e68b36\">Устье</small><small class=\"afKey\" style=\"--af-key:#18ad9c\">Диффузор</small></div>\n <div class=\"afNote\" id=\"afGraphLabel\"></div>\n </div>\n <div class=\"afControl afBlock\">\n <label id=\"afChannelLab\">Срез через окно порта<select id=\"afChannel\"></select></label>\n <label id=\"afDepthTitle\" for=\"afDepth\">Глубина среза</label>\n <input id=\"afDepth\" type=\"range\" min=\"50\" max=\"1500\" step=\"10\" value=\"500\">\n <div class=\"afRow\"><label>Метки воздуха<select id=\"afGain\"><option value=\"0\">Скрыть</option><option value=\"1\">Сдвиг ×1</option><option value=\"5\" selected>Сдвиг ×5</option><option value=\"20\">Сдвиг ×20</option></select></label>\n <label>Шкала, м/с<select id=\"afRange\"><option value=\"0\">Авто</option><option>0.1</option><option>0.5</option><option>1</option><option>2</option><option>5</option><option>10</option><option>20</option><option>40</option></select></label></div>\n <div class=\"afRow\"><button id=\"afArrow\" aria-pressed=\"true\" data-on=\"true\">Стрелки</button><button id=\"afHome\">Вернуть вид</button></div>\n <div class=\"afNote\" id=\"afScaleInfo\"></div>\n </div>\n</div>\n</div>\n<div class=\"afHighlights\" id=\"afWhy\"></div>\n<div id=\"afRisk\" class=\"afMsg\" hidden></div>\n<div class=\"afNote\">Расчётная оценка малого сигнала · Воздух движется туда и обратно. Вихри, свист и срыв потока не рассчитываются. Измерений поля нет.</div>\n<details id=\"afDetail\"><summary>Инженерный режим · сигнал, модель и ограничения</summary>\n<p id=\"afInput\"></p><p id=\"afModel\"></p>\n<p>Диффузор заменён равномерным поршнем площади Sd. Каждый открытый участок порта излучает расход своего канала с учётом доли площади. Показание «Устье» — общий мгновенный расход, поделённый на суммарную площадь выходов. Это среднее по площади, локальные скорости могут отличаться. Во вкладках «Порт» и «Динамик» скрывается только вклад второго источника в поле. Акустическая нагрузка и движение обоих источников остаются прежними.</p>\n<p>На фасаде z = 0, положительное направление идёт наружу. При exp(+jωt) интегрируем по апертуре скорость u = ∫ vₙ (1 + jkr) exp(−jkr) r⃗ / (2πr³) dS. Здесь k = 2πf/c. В точке складываются три компоненты комплексной скорости от всех включённых выходов. RMS в точке — корень из суммы квадратов трёх компонент по всем тонам. На карточке сверху показана мгновенная компонента по Z.</p>\n<p>Для N тонов на каждый подаётся U/√N до фильтров. Начальные фазы πi(i−1)/N при i = 0…N−1 одинаковы для обоих источников одного тона. В кадре показана сумма √2 Re[B exp(jωt)] по тонам. В смещении меток B = u/(jω). Точки колеблются около положения равновесия. Это линейная оценка первого порядка. Включённый множитель увеличивает только видимый сдвиг меток.</p>\n<p>Экран жёсткий, бесконечный. Геометрия корпуса на рисунке схематична. Сечение поля проходит через динамик и центр крупнейшего открытого участка выбранного канала. Стрелки показывают проекцию вектора на экран. Цвет кодирует знаковую скорость по Z. Шкала цвета и длины стрелок сжата по asinh, крайние значения насыщаются. Цифры в м/с не масштабируются. Расчёт на сетке 36 × 27, цвет между узлами интерполирован. Точка привязана к ближайшему узлу.</p>\n<p>Нагрузка берётся из модели проекта с его потерями и фильтрами. Температура и свойства динамика зафиксированы. Огибание корпуса, стены помещения, неравномерный ход мембраны, аэродинамические потери при большом сигнале и струи за кромкой не моделируются. У реального короба перед изготовлением проверьте результат измерением при тех же напряжении и частотах.</p>\n<p><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://homepages.uc.edu/~masttd/papers/2005_jasa_piston.pdf\">Mast и Yu, JASA · интеграл Рэлея</a> · <a target=\"_blank\" rel=\"noopener noreferrer\" href=\"https://docs.klippel.de/db-lab/latest/frequencyresponse-distortion/mton/mton.html\">Klippel · многотоновый сигнал</a></p>\n</details></div>";
 const view=$a('View'),graph=$a('Graph'),painter=airPainter16(view),dark=isDark12();
 const ports=first.apertures.slice(1),has=ports.length>0,channels=Array.from(new Set(ports.map(a=>a.channel))).sort((a,b)=>a-b);
 const initHz=sample&&has?Math.round(first.fb*10)/10:clamp(+freq,10,1000);
 const startMode=has?'both':'cone';
 const cfg={src:startMode,mode:'one',view:'3d',depthBox:q.d/1000,arrows:true,gain:5,dots:true,max:1,yaw:53,tilt:22,probe:-1};
 const active=(name,v)=>list('[data-'+name+']').forEach(b=>flip(b,b.dataset[name]===v));
 put('Kind',sample?'Учебный ФИ':has?'ФИ проекта':q.vent?'Порт перекрыт':'ЗЯ проекта');
 put('Sub',q.name+' · '+q.w+' × '+q.h+' мм');
 $a('Phase').hidden=!has;
 if(has){
   const b=document.createElement('button');b.id='afVortex';b.textContent='Вихри ↗';b.title='Исследовать выбранный тон и его напряжение отдельно от остальных частот';
   b.onclick=()=>{if(!ready)return;const f=hz,u=m.volts/Math.sqrt(signal.length);dialog.addEventListener('close',()=>openVortex17(sample,f,u),{once:true});close()};
   $a('Phase').before(b)
 }
 $a('Fb').hidden=!has;
 $a('KP').hidden=!has;
 for(const b of list('[data-src]'))b.disabled=!has&&b.dataset.src!=='cone';
 for(const ch of channels)$a('Channel').add(new Option('Канал '+(ch+1),ch));
 $a('ChannelLab').hidden=channels.length<2;
 const d=first.apertures[0],target=ports[0];
 function home(){
  cfg.yaw=target&&Math.abs(d.y-target.y)<.45*Math.abs(d.x-target.x)?35:53;
  cfg.tilt=cfg.yaw===35?46:20;
  // Keep the plane visible where the cone and the outlet lie diagonally.
  if(target&&Math.abs(d.x-target.x)>.001&&Math.abs(d.y-target.y)>.01&&(d.x-target.x)*(d.y-target.y)<0)cfg.tilt=-38;
 }
 home();
 if(has){put('Fb','Fb · '+fmtA(first.fb)+' Гц');$a('Fb').disabled=first.fb<10||first.fb>1000}
 let hz=initHz,mode='one',pin=null,worker=null,workerURL='',serial=0,handle=0,timeout=0,play=!matchMedia('(prefers-reduced-motion: reduce)').matches,last=0;
 let m=null,g=null,field=null,mix=null,ts=0,T=0,maxHz=0,ready=false,curveSet=null,signal=[],graphHit=()=>{},probeInit=true;
 let needs=true,grab=null,oldStamp=0;
 const sourceCache=new Map(),sampleAt=(fs)=>{
  const missing=fs.filter(f=>!sourceCache.has(f));
  if(missing.length){
   const s=airSources16(q,missing);
   for(const r of s.rows)sourceCache.set(r.f,r);
  }
  return fs.map(f=>sourceCache.get(f));
 };
 const area=ports.reduce((s,a)=>s+a.area,0);
 function drive(volts,fs){
  const gain=volts/q.volts;
  return {...first,volts,rows:sampleAt(fs).map(r=>({...r,flows:r.flows.map(v=>v.map(x=>gain*x)),peakV:r.peakV*gain,peakX:r.peakX*gain}))};
 }
 const panelMode=()=>cfg.view==='face';
 const val=k=>$a(k).valueAsNumber;
 const set=(k,v)=>{$a(k).value=String(v)};
 function setHz(f){
  hz=clamp(f,10,1000);set('Hz',+hz.toFixed(5));set('Freq',Math.log10(hz/10)*1000);
 }
 function preset(){
  setHz(initHz);set('Volts',q.volts);set('Lo',20);set('Hi',120);set('Step',5);
  set('Depth',500);set('Range',0);set('Gain',5);set('Rate',1);
  cfg.gain=5;cfg.dots=true;cfg.arrows=true;cfg.src=startMode;cfg.view='3d';
  if(has)set('Channel',channels[0]);
  mode='one';ts=0;probeInit=true;
  flip($a('Arrow'),true);home();
 }
 function modeUI(){
  active('src',cfg.src);active('view',cfg.view);active('mode',mode);
  $a('Multi').hidden=mode==='one';$a('One').hidden=mode!=='one';
  $a('ChannelLab').hidden=channels.length<2||panelMode();
  $a('Depth').min=panelMode()?20:80;
  if(panelMode()&&val('Depth')>=500)set('Depth',50);
  put('DepthTitle',(panelMode()?'От фасада':'Глубина среза')+' · '+val('Depth')+' мм');
 }
 const amp=(arr,i)=>Math.hypot(...arr[i]);
 function speedRow(r){
  const c=amp(r.flows,0)/d.area;
  const u=r.flows.slice(1).reduce((a,v)=>[a[0]+v[0],a[1]+v[1]],[0,0]);
  return [r.f,c,has?Math.hypot(...u)/area:0];
 }
 function plot(){
  if(!ready)return;
  const W=graph.clientWidth,H=graph.clientHeight,ratio=Math.min(2,devicePixelRatio||1);
  if(W<=0||H<=0)return;
  graph.width=W*ratio;graph.height=H*ratio;
  const c=graph.getContext('2d');c.scale(ratio,ratio);
  const multi=mode==='multi',lo=multi?signal[0]:10,hi=multi?signal.at(-1):Math.max(200,2**Math.ceil(Math.log2(hz/200))*200);
  const end=Math.min(1000,hi);
  if(!multi&&curveSet?.end!==end){
    const fs=Array.from({length:101},(_,i)=>10*(end/10)**(i/100));
    fs[100]=end;curveSet={end,rows:sampleAt(fs).map(speedRow)};
  }
  const graphRows=multi?m.rows.map(r=>speedRow(r).map((u,i)=>i?u/Math.sqrt(signal.length):u)):
    curveSet.rows.map(([f,v,w])=>[f,v*m.volts/q.volts,w*m.volts/q.volts]);
  const top=Math.max(1e-8,...graphRows.map(r=>Math.max(r[1],r[2])));
  const x=f=>37+(W-52)*(multi?(f-lo)/(end-lo):Math.log(f/lo)/Math.log(end/lo));
  const y=v=>H-22-v*(H-39)/top;
  graphHit=ex=>{
    const f=clamp((ex-37)/(W-52),0,1);
    return multi?signal[Math.round(f*(signal.length-1))]:Math.round(lo*(end/lo)**f*10)/10;
  };
  c.font='11px Segoe UI,sans-serif';c.fillStyle=dark?'#bbcedd':'#586d7d';c.strokeStyle=dark?'#33495b':'#dfebee';
  for(let i=0;i<3;i++){
    const a=top*i/2;c.textAlign='right';c.fillText(num(a),32,y(a)+4,31);
    c.beginPath();c.moveTo(37,y(a));c.lineTo(W-15,y(a));c.stroke();
  }
  c.textAlign='center';
  for(const a of [lo,Math.round(multi?(lo+end)/2:Math.sqrt(lo*end)),end]){
    c.fillText(String(a),x(a),H-6);
  }
  c.strokeStyle=dark?'#dce7f1':'#4c6875';c.setLineDash([3,3]);c.beginPath();c.moveTo(x(hz),6);c.lineTo(x(hz),H-19);c.stroke();c.setLineDash([]);
  for(let i=1;i<=(has?2:1);i++){
   c.strokeStyle=i===1?'#18ad9c':'#e68b36';c.lineWidth=multi?Math.min(3,(W-52)/(signal.length*2)):2;
   c.beginPath();
   for(const r of graphRows){
    const a=x(r[0]),b=y(r[i]);
    if(multi){const s=(i-1.5)*c.lineWidth;c.moveTo(a+s,y(0));c.lineTo(a+s,b)}
    else c.lineTo(a,b);
   }c.stroke();
  }
  put('GraphLabel',multi?'Гц · выберите столбец для просмотра фазы':'Гц · нажмите на кривую, чтобы сменить тон');
 }
 function facts(){
  if(!ready)return;
  
  const multi=signal.length>1;
  const nc=signal.length,nm=nc%100>=11&&nc%100<=14?'тонов':nc%10===1?'тон':nc%10>=2&&nc%10<=4?'тона':'тонов';
  put('Signal',(multi?nc+' '+nm+' · '+signal[0]+'–'+signal.at(-1)+' Гц · по '+num(m.volts/Math.sqrt(signal.length))+' В':'Синус · '+fmtA(hz)+' Гц')+' до фильтров. '+(sample?'Учебный пример. ':'')+'Проект не изменяется.');
  put('Phase','Фаза · '+fmtA(hz)+' Гц ↗');
  put('Model',m.notes.join(' ')+' Скорость звука '+fmtA(m.speed,0)+' м/с. Площадь устья '+(has?fmtA(area*1e4)+' см².':'отсутствует.'));
  put('Input','Тоны, Гц — '+signal.map(x=>fmtA(x,2)).join(' · ')+'. Суммарно '+num(m.volts)+' В RMS. ФВЧ '+q.hp+' Гц, ФНЧ '+q.lp+' Гц. В разделе «Фаза» выбранный тон рассматривается отдельно при напряжении '+num(m.volts/Math.sqrt(signal.length))+' В RMS. Отсчёт фазы ведётся от сигнала этого тона.');
  const risk=[];
  if(q.vent&&!has)risk.push('Порт перекрыт. Излучает только динамик.');
  if(maxHz>=m.limit)risk.push('Первая мода корпуса около '+fmtA(m.limit,0)+' Гц. Выше неё модель с равномерным давлением ненадёжна.');
  const sx=m.rows.reduce((s,r)=>s+r.peakX,0)/Math.sqrt(signal.length),sv=m.rows.reduce((s,r)=>s+r.peakV,0)/Math.sqrt(signal.length);
  if(q.xmax&&sx>q.xmax)risk.push((multi?'Верхняя граница хода':'Ход')+' '+fmtA(sx)+' мм выше Xmax. Снизьте напряжение для оценки малого сигнала.');
  if(q.airlimit&&sv>q.airlimit)risk.push((multi?'Верхняя граница скорости':'Пиковая скорость')+' в канале '+speed(sv)+' выше заданного порога '+speed(q.airlimit)+'.');
  if(multi&&((q.xmax&&sx>q.xmax)||(q.airlimit&&sv>q.airlimit)))risk.push('Сумма пиков отдельных тонов даёт консервативную границу.');
  say('Risk',risk.join(' '));
  const v=has?(multi?(sv>q.airlimit?'':'Верхняя граница пика в канале '+speed(sv)+'. '):'Пик в канале '+speed(sv)+'. '):'';
  const why=!has?'Воздух у закрытого ящика возбуждается диффузором.':cfg.src==='both'?'Скорости в точке складываются с учётом фаз и пути от каждого отверстия.':cfg.src==='port'?'Показан вклад порта. Столб воздуха колеблется в обе стороны.':'Показан вклад диффузора. На обратном ходе воздух движется к нему.';
  put('Why',v+why+(multi?' На графике выберите один из тонов, чтобы разобрать его фазу.':''));
  put('VpR',has?speed(mix.port)+' RMS':'Нет выхода');put('VdR',speed(mix.cone)+' RMS');
  put('Hint','Выберите точку мышью или стрелками. Карточки выходов всегда показывают оба источника.');probeText();
 }
 function probeText(){
  if(!ready)return;
  const b=g.points[cfg.probe],r=mix.rms[cfg.probe];
  put('Where','X '+Math.round(b.x*1000)+' · Y '+Math.round(b.y*1000)+' · Z '+Math.round(b.z*1000)+' мм');
  put('VzR','|v| '+speed(r)+' RMS');
  if(pin){
    const same=Math.hypot(b.x-pin.b.x,b.y-pin.b.y,b.z-pin.b.z)<1e-7;
    put('Memo','До · '+pin.title+' · '+speed(pin.r)+' RMS. '+(same?'После · '+speed(r)+' RMS. Δ '+(r>=pin.r?'+':'')+speed(r-pin.r)+'.':'Точка изменилась. Для сравнения вернитесь к X '+Math.round(pin.b.x*1000)+', Y '+Math.round(pin.b.y*1000)+', Z '+Math.round(pin.b.z*1000)+' мм.'));
  }
 }

 function scaleUI(){
   if(!mix)return;
   cfg.max=+$a('Range').value||Math.max(.00001,mix.all*Math.SQRT2);
   put('Units','Z ±'+speed(cfg.max));
   put('ScaleInfo','Шкала '+(+$a('Range').value?'ручная':'общая для трёх вкладок')+'. '+(cfg.gain?'Сдвиг меток ×'+cfg.gain+'. ':'')+'Замедление ×'+fmtA(maxHz/(1.25*+$a('Rate').value),1)+'.');
   needs=true;
 }
 function drawFrame(){
  if(!ready)return;
  const state=mix.at(ts);
  painter.render(g,m,cfg,state);
  put('Vp',has?speed(state.vp):'—');put('Vd',speed(state.vd));put('Vz',speed(state.value[cfg.probe*3+2]));
  put('Clock',fmtA(ts*1000,2)+' мс');
  set('Time',ts*2000/T);needs=false;
 }
 function loop(stamp){
  if(!dialog.open)return;
  if(ready&&(play||needs)&&stamp-oldStamp>=25){
   if(last&&play)ts=(ts+Math.min(.06,(stamp-last)/1000)*1.25*+$a('Rate').value/maxHz)%T;
   last=stamp;oldStamp=stamp;drawFrame();
  }
  handle=requestAnimationFrame(loop);
 }
 function pause(b){
  play=!b;last=0;put('Play',play?'Пауза':'Пуск');needs=true;
 }
 function stopCalc(){
  serial++;clearTimeout(timeout);worker?.terminate();worker=null;ready=false;
 }
 function fail(e){
  stopCalc();
  say('Err',e.message||'Не удалось рассчитать поле.');say('Loading','Проверьте параметры сигнала.');
  for(const id of ['Vp','VpR','Vd','VdR','Vz','VzR','Where','Signal','Why','Risk','Memo','Input','Model','GraphLabel'])put(id,'—');
  $a('Risk').hidden=true;$a('Phase').disabled=true;$a('Pin').disabled=true;graph.width=graph.width;
 }
 function mixNow(){
  mix=AirMix16.prepare(m,field,cfg.src);
  if(probeInit){
   const want=cfg.src==='cone'||!has?d:g.target;
   let a=Infinity,b=0;
   for(let i=0;i<g.points.length;i++){const pt=g.points[i],delta=(pt.x-want.x)**2+(pt.y-want.y)**2+(pt.z-.07)**2;if(delta<a){a=delta;b=i}}
   cfg.probe=b;probeInit=false;
  }
  ready=true;$a('Pin').disabled=false;$a('Phase').disabled=false;
  say('Loading','');say('Err','');last=0;
  scaleUI();facts();plot();drawFrame();
 }
 function run(){
  try{
    const volts=val('Volts');if(!Number.isFinite(volts)||volts<.01||volts>1000)throw Error('Напряжение сигнала от 0,01 до 1000 В RMS.');
    signal=mode==='multi'?AirMix16.spectrum(val('Lo'),val('Hi'),val('Step')):[val('Hz')];
    if(!signal.every(f=>Number.isFinite(f)&&f>=10&&f<=1000))throw Error('Частота от 10 до 1000 Гц.');
    hz=signal.reduce((x,y)=>Math.abs(y-hz)<Math.abs(x-hz)?y:x);
    maxHz=signal.at(-1);T=AirMix16.period(signal);ts=ts%T;
    m=drive(volts,signal);
    g=AirMix16.grid(m,panelMode(),val('Depth')/1000,+$a('Channel').value);
    const stamp=serial;
    const complete=x=>{
     if(stamp!==serial||!dialog.open)return;
     worker?.terminate();worker=null;
     try{if(x.error)throw Error(x.error);field=x.data;mixNow()}catch(e){fail(e)}
    };
    const fallback=()=>{try{complete({data:airField16(m,g.points)})}catch(e){fail(e)}};
    try{
     if(!workerURL)workerURL=URL.createObjectURL(new Blob([airField16.toString(),'\nonmessage=e=>{try{const data=airField16(e.data.m,e.data.points);postMessage({data},data.flatMap(r=>[r.cone.buffer,r.port.buffer]))}catch(x){postMessage({error:x.message})}}'],{type:'text/javascript'}));
     worker=new Worker(workerURL);
     worker.onmessage=e=>complete(e.data);
     worker.onerror=e=>{e.preventDefault();if(stamp===serial&&dialog.open)fallback()};
     worker.postMessage({m,points:g.points});
    }catch{fallback()}
  }catch(e){fail(e)}
 }
 function scheduleCalc(delay=15){
  stopCalc();modeUI();$a('Phase').disabled=true;$a('Pin').disabled=true;
  say('Err','');say('Loading','Расчёт поля…');
  timeout=setTimeout(run,delay);
 }
 for(const b of list('[data-mode]'))b.onclick=()=>{
  if(mode===b.dataset.mode)return;
  mode=b.dataset.mode;if(mode==='one')setHz(hz);ts=0;scheduleCalc();
 };
 for(const b of list('[data-src]'))b.onclick=()=>{
  cfg.src=b.dataset.src;active('src',cfg.src);
  if(ready)mixNow();
 };
 for(const b of list('[data-view]'))b.onclick=()=>{
  const was=panelMode();cfg.view=b.dataset.view;modeUI();
  if(was!==panelMode()){probeInit=true;if(!panelMode())set('Depth',500);modeUI();scheduleCalc()}
  else needs=true;
 };
 for(const k of ['Lo','Hi','Step','Volts','Depth','Channel'])$a(k).oninput=()=>{if(k==='Channel')probeInit=true;scheduleCalc(85)};
 $a('Range').onchange=scaleUI;
 $a('Rate').onchange=scaleUI;
 $a('Gain').onchange=()=>{cfg.gain=+$a('Gain').value;cfg.dots=!!cfg.gain;scaleUI()};
 $a('Hz').oninput=()=>{if(val('Hz')>=10&&val('Hz')<=1000){hz=val('Hz');set('Freq',Math.log10(hz/10)*1000)}scheduleCalc(75)};
 $a('Freq').oninput=()=>{setHz(Math.round(100*10**(val('Freq')/1000))/10);scheduleCalc(42)};
 $a('Time').oninput=()=>{pause(true);if(ready){ts=val('Time')/2000*T;drawFrame()}};
 press('Play',()=>pause(play));
 press('Arrow',()=>{cfg.arrows=!cfg.arrows;flip($a('Arrow'),cfg.arrows);needs=true});
 press('Home',()=>{home();needs=true});
 press('Reset',()=>{preset();pin=null;put('Memo','');scheduleCalc()});
 press('Fb',()=>{setHz(first.fb);ts=0;scheduleCalc()});
 press('Phase',()=>{if(ready&&has){const f=hz;dialog.addEventListener('close',()=>openPhasor15(f,sample?q:null,m.volts/Math.sqrt(signal.length)),{once:true});close()}});
 press('Close',close);
 press('Pin',()=>{
  if(!ready)return;
  pin={b:g.points[cfg.probe],r:mix.rms[cfg.probe],title:({both:'вместе',cone:'динамик',port:'порт'})[cfg.src]+' · '+(mode==='multi'?signal[0]+'–'+signal.at(-1)+' Гц, '+signal.length+ ' част.':fmtA(hz)+' Гц')+' · '+num(m.volts)+' В'};
  probeText()
 });
 graph.onclick=e=>{
  if(!ready)return;
  hz=graphHit(e.clientX-graph.getBoundingClientRect().left);
  if(mode==='one'){setHz(hz);scheduleCalc()}else{facts();plot()}
 };
 view.onpointerdown=e=>{if(!ready)return;view.setPointerCapture(e.pointerId);grab={x:e.clientX,y:e.clientY,yaw:cfg.yaw,tilt:cfg.tilt}};
 view.onpointermove=e=>{
   if(!grab||cfg.view!=='3d')return;
   const ex=e.clientX-grab.x,ey=e.clientY-grab.y;
   cfg.yaw=clamp(grab.yaw+ex*.28,10,84);cfg.tilt=clamp(grab.tilt-ey*.25,-68,68);needs=true
 };
 view.onpointerup=e=>{
   if(grab&&ready&&(cfg.view!=='3d'||Math.hypot(grab.x-e.clientX,grab.y-e.clientY)<4)){
     const r=view.getBoundingClientRect();cfg.probe=painter.pick(e.clientX-r.left,e.clientY-r.top);
     if(cfg.probe<0)cfg.probe=0;probeText();needs=true;
   }
   grab=null
 };
 view.onpointercancel=()=>{grab=null};
 view.onkeydown=e=>{
  if(!ready)return;
  if(e.code==='Space'){e.preventDefault();pause(play);return}
  const dx={ArrowLeft:-1,ArrowRight:1,ArrowUp:-g.nx,ArrowDown:g.nx}[e.key];
  if(dx){e.preventDefault();cfg.probe=clamp(cfg.probe+dx,0,g.points.length-1);probeText();needs=true}
 };
 const obs=new ResizeObserver(()=>{needs=true;plot()});
 dialog.onclose=()=>{stopCalc();cancelAnimationFrame(handle);obs.disconnect();if(workerURL)URL.revokeObjectURL(workerURL);dialog.remove()};
 dialog.showModal();preset();pause(!play);modeUI();obs.observe(view);obs.observe(graph);
 scheduleCalc(0);handle=requestAnimationFrame(loop);
}


/* IRIS · local two-dimensional oscillatory port mouth, SI units.
 * Staggered finite-volume momentum, projection onto divergence-free fields
 * by a direct sparse Cholesky solve, no-slip walls, explicit strain-dependent
 * Smagorinsky viscosity. The resolved shear and eddy viscosity are diagnostics,
 * NOT microphone readings, resolved turbulence statistics or 3D DNS.
 * Self-contained for serialisation to an offline Worker. */
function jet17({h,r=0,f,peak,sign=1,lip='both',shape='radius',nu=1.5e-5,
                nodes:requested,cycles=1,samples=24,Cs=.17}) {
  const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
  check([h,r,f,peak,sign,nu,Cs].every(Number.isFinite),'Проверьте параметры сечения и сигнала.');
  check(h>=.003&&r>=0&&r<=h,'Для среза нужна высота от 3 мм и радиус не больше высоты.');
  check(peak>=0&&peak<=60&&f>=10&&f<=1000&&Math.abs(sign)===1,'Нужен тон 10–1000 Гц с пиком до 60 м/с.');
  check(['top','bottom','both','upper','lower','none'].includes(lip)&&['radius','bevel'].includes(shape),'Неизвестный профиль кромки.');
  check(nu>=1e-6&&nu<=1e-4&&Cs>=0&&Cs<=.3,'Проверьте кинематическую вязкость и коэффициент модели.');
  check(Number.isInteger(samples)&&samples>=16&&samples<=32&&Number.isInteger(cycles)&&cycles>=1&&cycles<=4,
   'Проверьте число кадров и периодов.');
  const stroke=peak/(h*f);
  check(stroke<=60,'Слишком велик ход воздуха для локальной сетки. Уменьшите напряжение или повысьте частоту.');
  const nodes=requested??(stroke>16?8:stroke>8?10:stroke>3?12:16);
  check(Number.isInteger(nodes)&&nodes%2===0&&nodes>=8&&nodes<=28,'Нужно чётное число ячеек от 8 до 28.');
  const dx=h/nodes,dy=dx, mouth=1.5*nodes+Math.ceil(r/dx-1e-10);
  const nx=mouth+2.5*nodes,ny=4*nodes,x0=(.5-mouth)*dx,y0=(.5-ny/2)*dy;
  const solid=new Uint8Array(nx*ny),frames=[],warnings=[];
  const slope=x=>x<=-r?0:shape==='bevel'?x+r:r-Math.sqrt(Math.max(0,r*r-(r+x)**2));
  const top=!['bottom','lower','none'].includes(lip),bottom=['both','lower','bottom'].includes(lip);
  const P=nx+4,sz=(ny+4)*P;
  const cell=(i,j)=>(j+2)*P+i+2;
  const fluid=new Uint8Array(sz),id=new Int32Array(sz).fill(-1),cells=[],rect=[];
  let rounded=0;
  // y is up. lip=top represents the inner shelf above a continuous floor.
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
   const k=cell(i,j),b=i+j*nx,x=x0+i*dx,y=y0+j*dx;
   const ex=x<0?slope(x):0;
   if(x<0&&(y>h*.5+(top?ex:0)||-y>h*.5+(bottom?ex:0))||lip==='top'&&y<-.5*h||lip==='bottom'&&y>.5*h){
    solid[b]=1;continue;
   }
   if(x<0&&Math.abs(y)>.5*h)rounded++;
   fluid[k]=1;
  }
  if(r>0&&lip!=='none'&&!rounded)warnings.push('Для этого радиуса сетка слишком крупная. На карте кромка остаётся острой.');
  else if(r>0&&r<4*dx)warnings.push('На радиус приходится менее четырёх ячеек. Вблизи кромки возможна заметная ошибка.');
  if(stroke/Math.PI>2.5)warnings.push('Ход воздуха за полупериод выходит за локальную область. На вихри влияет открытая граница.');
  if(Math.sqrt(nu/(Math.PI*f))<dx)warnings.push('Вязкий слой тоньше ячейки. Точное положение отрыва и трение у стенки не определены.');
  if(peak>30||f*h>34)warnings.push('Влияние сжимаемости может быть существенно.');
  // Recursive planar separators keep the pressure factor sparse enough
  // for several hundred direct solves per oscillation on an offline PC.
  function order(i,j,w,l){
    if(w*l<=16){
      for(let x=i;x<i+w;x++)for(let y=j;y<j+l;y++){
        const k=cell(x,y);if(!fluid[k])continue;
        id[k]=cells.length;cells.push(k);rect.push(y*nx+x);
      }
    }else if(w>=l){
      const a=w>>1;order(i,j,a,l);order(i+a+1,j,w-a-1,l);order(i+a,j,1,l);
    }else{
      const a=l>>1;order(i,j,w,a);order(i,j+a+1,w,l-a-1);order(i,j+a,w,1);
    }
  }
  order(0,0,nx,ny);
  const N=cells.length,K=Int32Array.from(cells),index=Int32Array.from(rect);
  const A=()=>new Float64Array(sz);
  const un=[],vn=[],west=[],east=[],north=[],south=[];
  // West has prescribed volume flux, other open
  // boundaries are zero-pressure at the cell face (half-cell distance).
  const rhs=new Float64Array(N),pressure=A(),diag=new Float64Array(N);
  const rows=Array.from({length:N},()=>new Map());
  for(let n=0;n<N;n++){
   const k=K[n],j=Math.floor(index[n]/nx),i=index[n]-j*nx;
   if(i===0){west.push(k)}
   if(i===nx-1){east.push(k+1)}
   if(j===0){south.push(k)}
   if(j===ny-1){north.push(k+P)}
   if(fluid[k-1]){un.push(k)}
   if(fluid[k-P]){vn.push(k)}
   diag[n]=fluid[k-1]+fluid[k+1]+fluid[k-P]+fluid[k+P]+2*((i===nx-1)+(j===0)+(j===ny-1));
   for(const z of [k+1,k-1,k-P,k+P])if(id[z]>n)rows[n].set(id[z],-1);
  }
  // Upper triangular Cholesky of the positive pressure Laplacian.
  const row=new Int32Array(N+1),indices=[],weights=[];
  for(let n=0;n<N;n++){
    check(diag[n]>0,'Невозможно решить уравнение давления на этой сетке.');
    const d=diag[n]=1/Math.sqrt(diag[n]);
    const neighbors=Array.from(rows[n].keys()).sort((a,b)=>a-b);
    for(const i of neighbors){indices.push(i);weights.push(rows[n].get(i)*d)}
    rows[n]=null;
    const end=row[n+1]=indices.length;
    for(let i=row[n];i<end;i++){
      const a=indices[i],r=rows[a],v=weights[i];
      diag[a]-=v*v;
      for(let j=i+1;j<end;j++){
        const b=indices[j];r.set(b,(r.get(b)||0)-v*weights[j]);
      }
    }
  }
  const col=Int32Array.from(indices),L=Float64Array.from(weights);
  indices.length=weights.length=0;
  let u=A(),v=A(),U=A(),V=A();
  const cross=A(),sx=A(),sy=A(),mu=A(),rot=A(),eddy=A(),lambda=A();
  const fu=Int32Array.from(un),fv=Int32Array.from(vn);
  // Extend tangential velocities with odd reflection across solid walls.
  // Normal velocities on the wall are zero by construction.
  const corner=[];
  for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
    const k=cell(i,j);
    if(!fluid[k]&&!fluid[k-1]&&!fluid[k-P]&&!fluid[k-P-1])continue;
    const a=fluid[k]||fluid[k-1],b=fluid[k-P]||fluid[k-P-1];
    const c=fluid[k]||fluid[k-P],d=fluid[k-1]||fluid[k-1-P];
    const uk=a?k:k-P,vk=c?k:k-1;
    const al=a&&b?1:(j===0||j===ny?0:a?2:-2);
    const be=c&&d?1:(i===nx?0:c?2:-2);
    corner.push([k,uk,vk,al,be]);
  }
  // Compute strain, stress and diagnostics using physical velocity and
  // cell-coordinate derivatives. Divide derivatives by dx in SI outputs.
  const C=Cs*Cs;
  function stress(snapshot){
    for(let t=0;t<corner.length;t++){
     const at=corner[t],k=at[0],uk=at[1],vk=at[2],al=at[3],be=at[4];
     const uy=al===1?u[k]-u[k-P]:al*u[uk],vx=be===1?v[k]-v[k-1]:be*v[vk];
     cross[k]=uy+vx;if(snapshot)curl[k]=vx-uy;
    }
    let maxRate=1e-9;
    for(let n=0;n<N;n++){
     const k=K[n];
     const a=u[k+1]-u[k],d=v[k+P]-v[k];
     const bpc=(cross[k]+cross[k+1]+cross[k+P]+cross[k+P+1])*.25;
     const nuT=C*Math.sqrt(2*(a*a+d*d)+bpc*bpc);
     const m=nu/dx+nuT;
     mu[k]=m;sx[k]=2*m*a;sy[k]=2*m*d;
     if(snapshot){
      eddy[k]=nuT*dx;
      // Use consistent wall ghosts for rotation, not zero-padded velocities.
      const cd=.25*(curl[k]+curl[k+1]+curl[k+P]+curl[k+P+1]);
      rot[k]=cd/dx;
      lambda[k]=.5*Math.sqrt(Math.max(0,cd*cd-bpc*bpc-(a-d)*(a-d)))/dx;
     }
     maxRate=Math.max(maxRate,Math.max(Math.abs(u[k]),Math.abs(u[k+1]))+Math.max(Math.abs(v[k]),Math.abs(v[k+P]))+8*m);
    }
    for(let t=0;t<corner.length;t++){
     const k=corner[t][0];
     cross[k]*=(mu[k]+mu[k-1]+mu[k-P]+mu[k-P-1])/(fluid[k]+fluid[k-1]+fluid[k-P]+fluid[k-P-1]);
    }
    return maxRate;
  }
  const curl=A();
  // Momentum in flux form. A blended donor face flux reduces the
  // dispersive ringing of a centred explicit update on a coarse grid.
  function flux(speed,l,r){
   return .5*(speed*(l+r)-.55*Math.abs(speed)*(r-l));
  }
  function advance(dt,drive){
   // Extend the tangential component at open reservoir boundaries.
   for(const k of north)u[k]=u[k-P];
   for(const k of south)u[k-P]=u[k];
   for(const k of east)v[k]=v[k-1];
   for(let t=0;t<fu.length;t++){
    const k=fu[t],a=u[k],e=u[k+1],w=u[k-1];
    const adv=flux((a+e)*.5,a,e)-flux((a+w)*.5,w,a)+
     flux((v[k+P]+v[k+P-1])*.5,a,u[k+P])-flux((v[k]+v[k-1])*.5,u[k-P],a);
    U[k]=a+dt*(sx[k]-sx[k-1]+cross[k+P]-cross[k]-adv);
   }
   for(let t=0;t<fv.length;t++){
    const k=fv[t],a=v[k],e=v[k+P],w=v[k-P];
    const adv=flux((a+e)*.5,a,e)-flux((a+w)*.5,w,a)+
     flux((u[k+1]+u[k+1-P])*.5,a,v[k+1])-flux((u[k]+u[k-P])*.5,v[k-1],a);
    V[k]=a+dt*(sy[k]-sy[k-P]+cross[k+1]-cross[k]-adv);
   }
   for(const k of west)U[k]=drive;
   for(const k of east)U[k]=U[k-1];
   for(const k of north)V[k]=V[k-P];
   for(const k of south)V[k]=V[k+P];
   for(let n=0;n<N;n++){
    const k=K[n];rhs[n]=U[k]-U[k+1]+V[k]-V[k+P];
   }
   for(let n=0;n<N;n++){
    const a=rhs[n]*=diag[n];
    for(let b=row[n],z=row[n+1];b<z;b++)rhs[col[b]]-=L[b]*a;
   }
   for(let n=N-1;n>=0;n--){
    let a=rhs[n];
    for(let b=row[n],z=row[n+1];b<z;b++)a-=L[b]*rhs[col[b]];
    pressure[K[n]]=rhs[n]=a*diag[n];
   }
   for(let t=0;t<fu.length;t++){const k=fu[t];U[k]+=pressure[k-1]-pressure[k]}
   for(let t=0;t<fv.length;t++){const k=fv[t];V[k]+=pressure[k-P]-pressure[k]}
   for(const k of east)U[k]+=2*pressure[k-1];
   for(const k of south)V[k]-=2*pressure[k];
   for(const k of north)V[k]+=2*pressure[k-P];
   const a=u,b=v;u=U;v=V;U=a;V=b;
  }
  let steps=0,maxDiv=0,maxSpeed=0;
  function save(phase,drive){
   const f32=()=>new Float32Array(nx*ny);
   const out={phase,drive,u:f32(),v:f32(),w:f32(),swirl:f32(),eddy:f32(),reverse:new Uint8Array(nx*ny),reverseArea:0,maxSwirl:0,maxEddy:0,maxSpeed:0,flux:0};
   stress(true);
   const direction=Math.sign(drive);
   let count=0;
   for(let n=0;n<N;n++){
    const k=K[n],b=index[n],i=b%nx,j=Math.floor(b/nx),x=x0+i*dx,y=y0+j*dx;
    const a=out.u[b]=.5*(u[k]+u[k+1]),bvel=out.v[b]=.5*(v[k]+v[k+P]);
    out.w[b]=rot[k];out.swirl[b]=lambda[k];out.eddy[b]=eddy[k];
    out.maxSwirl=Math.max(out.maxSwirl,lambda[k]);
    out.maxEddy=Math.max(out.maxEddy,eddy[k]);out.maxSpeed=Math.max(out.maxSpeed,Math.sqrt(a*a+bvel*bvel));
    if(i===mouth)out.flux+=u[k]*dx;
    maxDiv=Math.max(maxDiv,Math.abs(u[k+1]-u[k]+v[k+P]-v[k])/dx);
    // Opposed axial flow in a bounded window near a lip. These thresholds
    // filter tiny numerical velocities, not an empirical separation law.
    if(peak>0&&Math.abs(drive)>=.2*peak&&direction*a<-.03*peak&&
      x>-(r+.5*h)&&x<.65*h&&Math.abs(y)>.25*h&&Math.abs(y)<1.1*h+r){
     out.reverse[b]=1;count++;
    }
   }
   out.reverseArea=count*dx*dx;
   maxSpeed=Math.max(maxSpeed,out.maxSpeed);
   frames.push(out);
  }
  const tau=Math.PI*2;
  // Start at zero flow and integrate to exactly the requested phases.
  let t=-cycles-.25;
  for(let n=0;n<=samples;n++){
   const to=n/samples;
   if(peak>0)while(t<to-1e-12){
    const rate=stress(false);
    check(Number.isFinite(rate)&&rate<50*peak+50*nu/dx,'Сетка не разрешает ускорение потока. Попробуйте меньший уровень.');
    const dt=Math.min(.025,to-t,.42*dx*f/Math.max(peak,rate));
    t+=dt;
    advance(dt/(dx*f),peak*Math.cos(t*tau));
    steps++;
    check(steps<6000,'Для заданного хода воздуха расчёт выходит за пределы локальной сетки.');
   }
   const phase=tau*n/samples;
   if(n<samples)save(phase,peak*Math.cos(phase));
  }
  // Check sensitivity to the start-up transient at equal phase. Normalise
  // the velocity drift by imposed peak, not by the small ambient velocities.
  let err=0;
  if(peak>0)for(let n=0;n<N;n++){
   const k=K[n],b=index[n];
   err+=(.5*(u[k]+u[k+1])-frames[0].u[b])**2+(.5*(v[k]+v[k+P])-frames[0].v[b])**2;
  }
  const cycleError=peak?Math.sqrt(err/N)/peak:0;
  if(cycleError>.05)warnings.push('Между периодами поле меняется. На карте виден также переходный процесс.');
  if(sign===-1){
   check(samples%2===0,'Для противофазы нужно чётное число кадров.');
   frames.push(...frames.splice(0,samples/2));
   frames.forEach((v,i)=>{v.phase=i*tau/samples;v.drive=-peak*Math.cos(v.phase)});
  }
  check(Number.isFinite(maxDiv+maxSpeed)&&maxDiv*dx<1e-8*Math.max(1,peak),'Не выполнен баланс расхода на сетке.');
  return {nx,ny,x0,y0,dx,dy,solid,frames,nodes,cycles,steps,maxDiv,maxSpeed,warnings,Cs,nu,cycleError};
}


/* IRIS 17. Peak sinusoidal speed, not RMS. Independent local mouth sections.
 * Branch flows are RMS phasors in m³/s from the current electroacoustic model. */
function fmtJet17(n,k=1){
 if(!Number.isFinite(n))return '—';
 return (Math.abs(n)>0&&Math.abs(n)<Math.pow(10,-k)*.5?n.toExponential(1):String(+n.toFixed(k))).replace('.',',')
}
function endRadius29(q,edges){
   const D=q.pd;
   const shift=R=>{
     let reduction=0;
     for(let k=0;k<64;k++){
       const t=(k+.5)/64,d=D+2*R*(1-Math.sqrt(1-t*t));
       reduction+=((D/d)**2-1)*R/64;
     }
     return reduction+.5*q.end*D*D/(D+2*R)
   };
   return (shift(edges.bevelInner)+shift(edges.bevelOuter))/D;
}
function section17(q,f,volts,edges,channel=-1){
 if(!q.vent||q.horn||q.fold)throw Error('Для расчёта кромок нужен фазоинвертор.');
 if(!(f>=10&&f<=1000&&volts>0&&volts<=1000))throw Error('Проверьте частоту и напряжение.');
 const slot=q.slot===true, floor=slot&&!!q.floor, cfg={...q,volts,source13:true,phasorTrace15:true,sourceHz13:f};
 if(slot)Object.assign(cfg,edges);
 else if(edges&&Bell29.on(q)){
   // A saved collar replaces the one-off end-coefficient experiment.
   cfg.flare29=Bell29.clean({in:edges.bevelInner,out:edges.bevelOuter});
   const why=BellUI29.issue(cfg);
   if(why)throw Error(why)
 }
 else if(edges){
   // Trial circular flare. Average inertance integral for a quarter-circle
   // area law. Divide original end correction equally, then scale by D/Dmouth.
   cfg.end=endRadius29(q,edges);
   if(!(cfg.end>=0))throw Error('Радиусы выходят за пределы модели круглого порта. Уменьшите их.');
 }
 const g=portGeometry(cfg);
 if(!g.valid||!g.fitBend||!(g.a>0)||g.gap13?.blocked||g.topGap<=0||!(g.leff>0))throw Error('Проверьте сечение, длину и зазор за портом. Выход должен быть открыт.');
 const resp=simulate(cfg),t=resp.rows[0],fl=t?.source13?.outputs15?.slice(1).map(a=>a.flow);
 if(!fl||fl.length!==g.areas.length||!fl.flat().every(Number.isFinite)||!(resp.fb>0))throw Error('Не удалось получить расход по каналам. Проверьте проект.');
 const U=fl.map((a,i)=>Math.SQRT2*1e6*Math.hypot(...a)/g.areas[i]);
 const i=channel>=0&&channel<fl.length?channel:U.indexOf(Math.max(...U));
 const vel=U[i],omega=2*Math.PI*f,c=q.speed||343,rho=q.tsData?.bulk?q.tsData.bulk/(c*c):1.204;
 const nu=1.81e-5/rho,delta=Math.sqrt(2*nu/omega),dh=4*g.areas[i]/g.perimeters[i];
 const alongY=floor||(!g.wall22&&g.sw>=g.sh), parallel=slot&&g.split&&alongY===(q.ribDir==='h');
 function end(key){
  const inner=key==='Inner',shared=inner&&g.shared;
  const h=parallel&&!shared?g.areas[i]/(alongY?g.sw:g.sh):alongY?g.sh:g.sw;
  const A=shared?g.turnArea:g.areas[i];
  const pair=shared?fl.reduce((s,a)=>[s[0]+a[0],s[1]+a[1]],[0,0]):fl[i];
  const peak=Math.SQRT2*1e6*Math.hypot(...pair)/A;
  const phase=shared?Math.atan2(pair[1],pair[0])-Math.atan2(fl[i][1],fl[i][0]):0;
  let lip=inner&&floor?'top':'both';
  if(parallel&&!shared)lip=i===0?'upper':i===fl.length-1?(inner&&floor?'top':'lower'):'none';
  const size=slot?g['bevel'+key]:(edges?.['bevel'+key]??(inner?Bell29.inside(q):Bell29.outside(q)));
  if(inner&&g.wall22){
   if(g.wall22==='left'&&(!parallel||i===0))lip='bottom';
   if(g.wall22==='right'&&(!parallel||i===fl.length-1))lip='top';
  }
  const r=lip==='none'||parallel&&!shared&&inner&&(floor&&i!==0||g.wall22&&!g.innerSpans[i])?0:size;
  const shape=!slot||g['edge'+key]==='radius'?'radius':'bevel';
  const span=shared?g.lipSpanInner:(inner?g.innerSpans:g.outerSpans)[i];
  const mouth=peak*(slot?A/(A+r*span):(q.pd/(q.pd+2*r))**2);
  const xi=peak*1000/omega,st=peak>1e-8&&r&&shape==='radius'?r/xi:null;
  const level=peak<=1e-8?'off':st===null?'sharp':st<1?'risk':'soft';
  const text=level==='off'?'Нет потока':!r?'Острая':shape==='bevel'?'Скос':'St '+fmtJet17(st,2);
  return {r,size,shape,lip,h,peak,mouth,xi,st,text,level,phase,red:peak*delta/nu,sign:inner?-1:1};
 }
 const mode=c*500/g.leff,n=Math.max(1,Math.round(mode/f));
 return {g,hz:f,volts,i,peak:vel,dh,nu,delta,gap:t.airGap,exc:t.exc,fb:resp.fb,limit:resp.limitHz,inner:end('Inner'),outer:end('Outer'),mode,n,diff:n*f-mode};
}
function vortexCue17(){
 if(!result||!p.vent||p.horn||p.fold)return null;
 try{return section17(working(p,cooling),+freq,p.volts)}catch(e){return null}
}

// Orthographic projection of an extruded wall section. Local x increases towards
// the adjoining volume on BOTH ends. Only the near section carries a 2D solution.
function cutaway17(c,v,a,grid,frame,field,scale,showRev,vectors,angle,depth,handle,probe){
 const W=v.clientWidth,H=v.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);
 if(!W||!H)return;
 if(v.width!==Math.round(W*dpr)||v.height!==Math.round(H*dpr)){v.width=Math.round(W*dpr);v.height=Math.round(H*dpr)}
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
 const R=a.r/a.h,th=depth?angle:0,dx=depth?Math.sin(th)*Math.min(96,W*.19):0,dy=depth?-H*.103:0;
 const sy=Math.min(H/3.82,(W-20)/5.25),sx=sy*Math.cos(th*.59);
 const ox=W*.48-dx*.28,oy=H*.516-dy*.27;
 const p=(x,y,z=0)=>[ox+sx*x+dx*z,oy-sy*y+dy*z];
 function path(points,fill,line,width=1,cl=true){
   c.beginPath();for(const [x,y] of points)c.lineTo(x,y);if(cl)c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
 }
 function txt(x,y,text,color='#b5ccdc',align='left'){
   c.font='600 11px system-ui';c.fillStyle=color;c.textAlign=align;c.fillText(text,x,y)
 }
 const shade=c.createRadialGradient(ox,oy,5,ox,oy,W*.5);shade.addColorStop(0,'#1c4051');shade.addColorStop(1,'#0b1c2b');c.fillStyle=shade;c.fillRect(0,0,W,H);
 for(let i=-6;i<=6;i++)for(let j=-4;j<=4;j++){const [x,y]=p(i*.5,j*.5);c.fillStyle='#87aac744';c.fillRect(x,y,1.3,1.3)}
 const walls=[];
 for(const sign of [1,-1]){
   const floor=sign<0&&a.lip==='top'||sign>0&&a.lip==='bottom',round=sign===1?!['bottom','lower','none'].includes(a.lip):['both','lower','bottom'].includes(a.lip),r=round?R:0;
   const line=[[-(1.5+R),sign*.5]];
   if(floor)line.push([2.5,sign*.5]);
   else{
     line.push([-r,sign*.5]);
     if(r>0)for(let k=1;k<=20;k++){
       const t=k*Math.PI/40;
       line.push([-r+r*Math.sin(t),sign*(.5+r*(a.shape==='radius'?1-Math.cos(t):Math.sin(t)))])
     }
   }
   const edge=Math.max(.99,.67+r),outline=[...line,[floor?2.5:0,sign*edge],[-1.5-R,sign*edge]];
   const pts=outline.map(([x,y])=>p(x,y)),back=outline.map(([x,y])=>p(x,y,1));
   if(depth){
    path(back,'#2d4d62','#93b3c55c');
    for(let i=1;i<outline.length;i++){
     const inner=i<line.length;
     if(inner&&sign>0)continue;
     path([pts[i-1],pts[i],back[i],back[i-1]],inner?'#3f657a':'#385069',inner?'#4f7183':'#547082',.65);
    }
    for(let k=1;k<=4;k++)path(line.map(([x,y])=>p(x,y,k/4)),null,'#b4d2e044',.7,false);
   }
   walls.push({pts,line,sign})
 }
 const color=({risk:'#ff786c',sharp:'#ffbb50',soft:'#3df0ca',off:'#c4d2dc'})[a.level];
 function arrow(x,y,u,w,n){
   const len=Math.hypot(u,w);if(len<.002)return;
   const px=u/len,py=-w/len,r=Math.min(1,len)*n,d=Math.min(r*.55,3.8);
   const ex=x+.6*px*r,ey=y+.6*py*r;
   path([[x-.4*px*r,y-.4*py*r],[ex,ey],[ex-d*px-.58*d*py,ey-d*py+.58*d*px],[ex,ey],[ex-d*px+.58*d*py,ey-d*py-.58*d*px]],null,'#e1faffdd',1.08,false)
 }
 const drive=frame?.drive??a.sign*a.peak*Math.cos((handle.step*Math.PI/12)+a.phase);
 if(frame&&grid){
  const {nx,ny,x0,y0,dx:step,solid}=grid,D=step*1000/a.h,xmin=(x0-.5*step)*1000/a.h,ymin=(y0-.5*step)*1000/a.h;
  const layer=handle.layer||(handle.layer=document.createElement('canvas'));
  if(layer.width!==nx||layer.height!==ny){layer.width=nx;layer.height=ny}
  const lc=layer.getContext('2d'),im=lc.createImageData(nx,ny);
  const val=k=>field==='swirl'?frame.swirl[k]*Math.sign(frame.w[k]):field==='eddy'?frame.eddy[k]/grid.nu:frame.u[k];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const k=j*nx+i;if(solid[k])continue;
    const value=val(k),ratio=Math.min(1,Math.abs(value)/scale);
    const col=field==='eddy'?[210+43*ratio,86+129*ratio,210-125*ratio]:value>=0?[255,149+52*ratio,54]:[32,209,255];
    const b=((ny-1-j)*nx+i)*4;
    im.data[b]=col[0];im.data[b+1]=col[1];im.data[b+2]=col[2];im.data[b+3]=240*Math.sqrt(ratio)
  }
  lc.putImageData(im,0,0);
  c.imageSmoothingEnabled=true;
  c.drawImage(layer,...p(xmin,ymin+ny*D),nx*D*sx,ny*D*sy);
  const skip=Math.max(1,Math.round(15/(D*sy)));
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=i+j*nx;if(solid[k])continue;
   const xx=xmin+i*D,yy=ymin+j*D;
   if(vectors&&i%skip===0&&j%skip===0&&a.peak>0){
    arrow(...p(xx+D/2,yy+D/2),frame.u[k]/a.peak,frame.v[k]/a.peak,13)
   }
   if(showRev&&frame.reverse[k]){
    const quad=[p(xx,yy),p(xx+D,yy),p(xx+D,yy+D),p(xx,yy+D)];
    path(quad,'#f632284c');
    [k-nx,k+1,k+nx,k-1].forEach((o,j)=>{if(!frame.reverse[o])path([quad[j],quad[(j+1)%4]],null,'#ff665d',1.85,false)})
   }
  }
  if(probe){
   const i=Math.floor(((probe[0]-ox)/sx-xmin)/D),j=Math.floor(((oy-probe[1])/sy-ymin)/D),k=j*nx+i;
   if(i>=0&&i<nx&&j>=0&&j<ny&&!solid[k]){
     const [x,y]=p(xmin+(i+.5)*D,ymin+(j+.5)*D);
     c.strokeStyle='white';c.lineWidth=1;c.strokeRect(x-D*sx/2,y-D*sy/2,sx*D,sy*D);
     const s=fmtJet17(val(k),field==='u'?2:1)+(field==='swirl'?' с⁻¹':field==='eddy'?' νₜ/ν':' м/с');
     c.font='600 11px system-ui';const ww=c.measureText(s).width+14,left=Math.min(W-ww-3,x+8),top=Math.max(y-25,2);
     c.fillStyle='#051320ec';c.fillRect(left,top,ww,21);txt(left+7,top+14,s,'#fff')
   }
  }
 }else if(vectors&&a.peak>0){
  for(let i=-1.42-R;i<-.04-R;i+=.4)for(let j=-.28;j<.3;j+=.28)arrow(...p(i,j),drive/a.peak,0,17);
 }
 for(const {pts,line,sign} of walls){
   const coat=c.createLinearGradient(0,oy-sign*.45*sy,0,oy-sign*1.6*sy);coat.addColorStop(0,'#627e92');coat.addColorStop(1,'#233c52');
   path(pts,coat,'#b4d1e4',.9);
   const smooth=sign>0?!['bottom','lower','none'].includes(a.lip):['both','lower','bottom'].includes(a.lip);
   if(smooth){
    let curve=line.slice(1).map(([x,y])=>p(x,y));
    if(R===0)curve=[p(-.22,sign*.5),p(0,sign*.5),p(0,sign*.72)];
    path(curve,null,color,3,false)
   }
 }
 const markSign=a.lip==='lower'||a.lip==='bottom'?-1:1;
 const [cx,cy]=p(0,markSign*(.5+R));
 const hx=Math.min(W-37,cx+Math.max(28,sx*.67)),hy=clamp(cy-13*markSign,15,H-15);
 handle.x=hx;handle.y=hy;
 if(handle.active){
  path([[cx,cy],[hx,hy]],null,'#ffe0ab',1.4,false);
  c.beginPath();c.arc(hx,hy,10,0,2*Math.PI);c.fillStyle='#ff9f3d';c.fill();c.lineWidth=1.6;c.strokeStyle='#fff9ee';c.stroke();
  for(const z of [-1,1])path([[hx-3,hy+z*2],[hx,hy+z*5],[hx+3,hy+z*2]],null,'#30231b',1.65,false)
 }
 const bar=Math.pow(10,Math.floor(Math.log10(a.h))),mm=bar*(a.h/bar>=4?2:1),length=sx*mm/a.h;
 path([[12,H-15],[12,H-10],[12+length,H-10],[12+length,H-15]],null,'#b3d1db',1,false);
 txt(17+length,H-7,fmtJet17(mm)+' мм');
 txt(W-10,H-7,grid?grid.nodes+' яч. на сечение':'Профиль кромки','#a8c8d8','right');
 return drive
}

// Local uncompressed WAV, first channel. No AudioContext, resampling, upload or persistent storage.
function whistle17(root){
  function spectrum(buf){
    const v=new DataView(buf), n=v.byteLength, u16=i=>v.getUint16(i,true), u32=i=>v.getUint32(i,true);
    const bad=()=>{throw Error('Проверьте файл. Нужен целый WAV в формате RIFF.')};
    if(n<44||u32(0)!==0x46464952||u32(8)!==0x45564157||8+u32(4)>n)bad();
    let codec,bits,rate,channels,frame,data,size;
    for(let i=12,limit=8+u32(4);i+8<=limit;){
      const code=u32(i),len=u32(i+4),p=i+8;
      if(p+len>limit)bad();
      if(code===0x20746d66){
        if(len<16)bad();
        codec=u16(p);channels=u16(p+2);rate=u32(p+4);frame=u16(p+12);bits=u16(p+14);
        if(codec===65534&&len>=40)codec=u32(p+24);
      }else if(code===0x61746164&&!data){data=p;size=len}
      i=p+len+(len%2);
    }
    const pcm=codec===1;
    if(!((pcm&&[16,24,32].includes(bits))||(codec===3&&bits===32))||channels<1||channels>2||rate<8000||rate>192000)
      throw Error('Поддерживается моно или стерео WAV, PCM 16/24/32 бит или float32, 8–192 кГц.');
    if(!size||frame!==channels*(bits/8)||size%frame)bad();
    const total=size/frame;
    if(total<rate*.5)throw Error('Запись короче 0,5 с. Запишите 3–5 с устойчивого тона.');
    // Welch PSD with peak-tone normalization. Half-overlapping frames in the middle.
    const N=2**Math.floor(Math.log2(Math.min(65536,rate,total/1.5)));
    const hop=N/2, windows=Math.min(5,1+Math.floor((total-N)/hop));
    const count=N+(windows-1)*hop, start=data+Math.floor((total-count)/2)*frame;
    const x=new Float64Array(count),power=new Float64Array(hop+1);
    let clip=false;
    for(let i=0,p=start;i<count;i++,p+=frame){
      const a=!pcm?v.getFloat32(p,true):bits===16?v.getInt16(p,true)/32768:
        bits===24?(v.getInt8(p+2)*65536+u16(p))/8388608:v.getInt32(p,true)/2147483648;
      if(!Number.isFinite(a))bad();
      if(Math.abs(a)>=.999)clip=true;
      x[i]=a;
    }
    const re=new Float64Array(N),im=new Float64Array(N);
    for(let w=0;w<windows;w++){
      let mean=0;
      for(let i=0;i<N;i++)mean+=x[w*hop+i]/N;
      for(let i=0;i<N;i++)re[i]=(x[w*hop+i]-mean)*(.5-.5*Math.cos(2*Math.PI*i/N));
      im.fill(0);
      for(let i=1,j=0;i<N;i++){
        let bit=N>>1;
        while(j&bit){j^=bit;bit>>=1}
        j^=bit;
        if(i<j){const t=re[i];re[i]=re[j];re[j]=t}
      }
      for(let m=2;m<=N;m*=2){
        const c=Math.cos(-2*Math.PI/m),s=Math.sin(-2*Math.PI/m);
        for(let i=0;i<N;i+=m){
          let a=1,b=0;
          for(let j=i;j<i+m/2;j++){
            const k=j+m/2,r=a*re[k]-b*im[k],t=a*im[k]+b*re[k];
            re[k]=re[j]-r;im[k]=im[j]-t;re[j]+=r;im[j]+=t;
            const q=a*c-b*s;b=b*c+a*s;a=q;
          }
        }
      }
      for(let i=1;i<hop;i++)power[i]+=(re[i]**2+im[i]**2)*16/(N*N*windows);
    }
    const db=power.map(p=>10*Math.log10(Math.max(1e-20,p))),df=rate/N;
    let top=-200;
    for(let i=1;i<hop;i++)if(db[i]>top)top=db[i];
    if(top<=-120)throw Error('В середине записи слишком тихо. Проверьте первый канал и усиление микрофона.');
    const peaks=[];
    for(let i=5;i<hop-4;i++){
      const level=db[i];
      if(level<Math.max(-120,top-85)||level<=db[i-1]||level<db[i+1]||Math.max(db[i-3],db[i+3])>level-6)continue;
      const bg=[];
      for(let j=Math.max(1,i-24);j<=Math.min(hop-1,i+24);j++)if(Math.abs(i-j)>3)bg.push(db[j]);
      bg.sort((a,b)=>a-b);
      const noise=(bg[(bg.length-1)>>1]+bg[bg.length>>1])/2;
      if(level-noise>=12)peaks.push({hz:i*df,level,noise});
    }
    peaks.sort((a,b)=>b.level-a.level);
    return {db,df,peaks,clip,rate,channels,duration:count/rate,windows,top};
  }
  root.innerHTML=`<style>
#v17 .wh17{font:13px/1.45 'Segoe UI',system-ui,sans-serif;min-width:0;padding:8px 0 0;overflow-wrap:anywhere;--whaccent:#086b78;--whwarn:#98450a}
html[data-theme=dark] #v17 .wh17{--whaccent:#6fe6dd;--whwarn:#ffc27a}
#v17 .wh17 [hidden]{display:none!important}
#v17 .wh17 .whbar{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:8px 0}
#v17 .wh17 .whbar span{flex:1 1 100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
#v17 .wh17 button{font:600 13px/1.4 'Segoe UI',system-ui,sans-serif;min-height:32px;padding:5px 10px;cursor:pointer;border:1px solid var(--line,#6e8599);border-radius:8px;color:inherit;background:transparent}
#v17 .wh17 .whpick{background:#096974;border-color:#096974;color:white}
#v17 .wh17 canvas{width:100%;height:160px;display:block;margin:7px 0;border-radius:9px;background:#0b1c2b}
#v17 .wh17 .whout{font-weight:600;color:var(--whaccent);font-variant-numeric:tabular-nums}
#v17 .wh17 .whwarn{color:var(--whwarn);font-weight:600}
#v17 .wh17 small{display:block;color:inherit;font-size:12px;opacity:.88;margin:5px 0}
</style><div class="wh17">
Запишите у устья 3–5 с ровного синуса. Частота в IRIS должна совпадать с тоном записи.
<div class="whbar"><input type="file" accept=".wav,audio/wav,audio/x-wav" hidden>
<button type="button" class="whpick">Выбрать WAV</button><span>Локально · до 64 МБ</span><button type="button" class="whclear" hidden>Убрать</button></div>
<div class="whbar"><button type="button" class="whkeep29" disabled>Зафиксировать A</button><button type="button" class="whdrop29" hidden>Снять A</button></div>
<div class="whref29" role="status"></div><small class="whdelta29"></small><div class="whinfo" role="status"></div><div class="whwarn"></div>
<canvas hidden role="img" aria-label="Спектр записи вблизи расчётной моды"></canvas>
<div class="whout"></div><div class="whdiff"></div>
<small class="whmethod" hidden>Ищем самый сильный узкий пик в полосе ±20% от моды, минимум ±16 шагов БПФ. Разница — частота пика минус частота сравнения. Исключаем ±4 шага у тестового тона. Ориентир отбора — от 12 дБ над медианой фона в 4–24 шагах от пика и спад от 6 дБ за 3 шага с обеих сторон. Ниже −120 дБFS или 85 дБ под максимумом пики пропускаем. Это критерии поиска.</small>
<small>Пик сам по себе не доказывает свист. Повторите запись при разных уровнях сигнала с тем же положением и усилением микрофона, без клиппинга. Шкала дБFS относится к цифровой записи. Калибровки дБ SPL нет. Файл остаётся на устройстве.</small>
</div>`;
  const sel=s=>root.querySelector(s), file=sel('input'), name=sel('span'), info=sel('.whinfo'), warn=sel('.whwarn'),
    plot=sel('canvas'),out=sel('.whout'),diff=sel('.whdiff'),clear=sel('.whclear'),method=sel('.whmethod');
  const num=(v,d=0)=>v.toFixed(d).replace('.',','),delta=v=>(Math.round(v)>0?'+':'')+num(Math.round(v));
  let reference29=null;
  const keep29=sel('.whkeep29'),drop29=sel('.whdrop29'),note29=sel('.whref29'),gap29=sel('.whdelta29');
  keep29.onclick=()=>{if(!analysis)return;reference29={...analysis,f,mode};drop29.hidden=false;
   note29.textContent='A · '+name.textContent+' · '+num(f,1)+' Гц. Загрузите B при том же усилении и положении микрофона.';schedule()};
  drop29.onclick=()=>{reference29=null;drop29.hidden=true;note29.textContent=gap29.textContent='';schedule()};
  let analysis=null, f=0,mode=0, generation=0, disposed=false, raf=0;
  function paint(){
    raf=0;
    if(!analysis||disposed)return;
    const {db,df,peaks,clip,rate,top}=analysis;
    const alerts=[];
    if(clip)alerts.push('Уровень близок к цифровому пределу. Возможен клиппинг. Повторите запись с меньшим усилением.');
    const driveOK=f>0&&f<rate/2;
    const idx=Math.round(f/df);
    if(!driveOK||Math.max(...db.slice(Math.max(1,idx-1),idx+2))<top-25||idx<1)
      alerts.push('Проверьте частоту тона. На выбранной частоте нет выраженного сигнала.');
    warn.textContent=alerts.join(' ');
    if(!(mode>0&&mode<rate/2)){
      out.textContent='Расчётная мода недоступна или выше полосы записи.';
      plot.hidden=true;diff.textContent='';return;
    }
    const half=Math.max(16*df,mode*.2),lo=Math.max(0,mode-half),hi=Math.min(rate/2,mode+half);
    const p=peaks.find(k=>k.hz>=lo&&k.hz<=hi&&(!driveOK||Math.abs(k.hz-f)>4*df));
    const k=p&&driveOK?Math.max(1,Math.round(p.hz/f)):0, harmonic=k*f;
    const gap=p?p.level-p.noise:0;
    out.textContent=p?'Пик ≈ '+num(p.hz)+' Гц · '+num(p.level)+' дБFS · '+(gap>90?'>90': '+'+num(gap))+' дБ над фоном':'Выраженного узкого пика в полосе поиска нет.';
    diff.textContent='Мода ≈ '+num(mode)+' Гц'+(p?' (разница '+delta(p.hz-mode)+' Гц)':'')+
      (k?' · '+k+' × '+num(f,1)+' ≈ '+num(harmonic)+' Гц (разница '+delta(p.hz-harmonic)+' Гц)':'')+
      (k&&Math.abs(p.hz-harmonic)<=df?' · Совпадает с гармоникой в пределах шага БПФ.':'');
    plot.hidden=false;
    const w=plot.clientWidth,h=plot.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2,window.devicePixelRatio||1);
    plot.width=Math.round(w*ratio);plot.height=Math.round(h*ratio);
    const g=plot.getContext('2d');g.scale(ratio,ratio);
    const left=34,right=w-12,base=h-23,topY=29,X=hz=>left+(hz-lo)*(right-left)/(hi-lo);
    const bandMax29=q=>Math.max(...q.db.subarray(Math.floor(lo/q.df),Math.ceil(hi/q.df)+1));
    const high=Math.max(-120,Math.min(0,Math.ceil(Math.max(reference29?bandMax29(reference29):-200,...db.subarray(Math.floor(lo/df),Math.ceil(hi/df)+1))/10)*10+10));
    const Y=v=>topY+(high-Math.max(high-90,Math.min(v,high)))*(base-topY)/90;
    g.font='11px system-ui';g.fillStyle='#b9ccdc';g.textAlign='right';
    function line(x1,y1,x2,y2,c){g.strokeStyle=c;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()}
    for(let i=0;i<4;i++){const val=high-30*i,y=Y(val);line(left,y,right,y,'#2b4357');g.fillText(val,left-5,y+4)}
    g.fillText(num(hi)+' Гц',right,h-6);g.textAlign='left';g.fillText(num(lo),left,h-6);
    g.fillText('дБFS',6,16);g.fillStyle='#ffbf77';g.fillText('┆ мода',49,16);
    if(p){g.fillStyle='#67eadd';g.fillText('● пик',106,16)}
    g.setLineDash([4,3]);line(X(mode),topY,X(mode),base,'#ffbf77');g.setLineDash([]);
    if(reference29){
     const ref=reference29,dfA=ref.df,pa=ref.peaks.find(v=>v.hz>=lo&&v.hz<=hi&&Math.abs(v.hz-ref.f)>4*dfA);
     g.beginPath();g.strokeStyle='#f0a462';g.lineWidth=1.25;
     for(let i=Math.ceil(lo/dfA);i<=Math.min(ref.db.length-1,Math.floor(hi/dfA));i++)g.lineTo(X(i*dfA),Y(ref.db[i]));
     g.stroke();
     const driveDiff=Math.abs(ref.f-f)>Math.max(df,dfA);
     gap29.textContent='A — янтарный, B — голубой. '+(ref.db===db?'Ожидаю вторую запись.':driveDiff?'Тоны различаются. Сравните записи на одной частоте.':hi>ref.rate/2?'У A недостаточная полоса.':ref.clip||analysis.clip?'Возможно ограничение уровня. Перезапишите с запасом.':pa&&p?'Сильнейшие пики в одной полосе. A '+num(pa.hz,1)+' Гц, B '+num(p.hz,1)+' Гц. B − A = '+num(p.hz-pa.hz,1)+' Гц, '+num(p.level-pa.level,1)+' дБ. Шаг БПФ '+num(dfA,2)+' / '+num(df,2)+' Гц.':'Узкого пика хотя бы в одной записи нет. Это не исключает широкополосный шум.');
    }
    g.beginPath();g.strokeStyle='#87bfff';g.lineWidth=1.35;
    for(let i=Math.ceil(lo/df);i<=Math.floor(hi/df);i++)g.lineTo(X(i*df),Y(db[i]));
    g.stroke();
    if(p){g.beginPath();g.arc(X(p.hz),Y(p.level),4,0,Math.PI*2);g.fillStyle='#67eadd';g.fill()}
  }
  function schedule(){if(!disposed&&analysis&&!raf)raf=requestAnimationFrame(paint)}
  function reset(){
    generation++;analysis=null;file.value='';keep29.disabled=true;gap29.textContent='';
    name.textContent='Локально · до 64 МБ';info.textContent=warn.textContent=out.textContent=diff.textContent='';
    clear.hidden=plot.hidden=method.hidden=true;plot.width=1;
  }
  file.onchange=async()=>{
    const chosen=file.files[0];if(!chosen)return;
    reset();const token=generation;
    name.textContent=chosen.name;clear.hidden=false;info.textContent='Расчёт спектра…';
    try{
      if(chosen.size>64*1024*1024)throw Error('Файл больше 64 МБ. Оставьте 3–5 с устойчивого тона.');
      const buffer=await chosen.arrayBuffer();if(disposed||generation!==token)return;
      analysis=spectrum(buffer);keep29.disabled=false;
      const {rate,channels,duration,windows,df}=analysis;
      info.textContent=rate+' Гц · '+(channels===2?'левый канал':'моно')+' · '+num(duration,2)+' с из середины · окно Ханна × '+windows+' · шаг '+num(df,2)+' Гц';
      method.hidden=false;schedule();
    }catch(error){if(!disposed&&generation===token){warn.textContent=error.message;info.textContent=''}}
  };
  sel('.whpick').onclick=()=>file.click();clear.onclick=reset;
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
  if(observer)observer.observe(plot);
  return {
    update(next){
      const a=Number(next.f)||0,b=Number(next.mode)||0;
      if(f===a&&mode===b)return;
      f=a;mode=b;schedule();
    },
    dispose(){disposed=true;generation++;analysis=null;cancelAnimationFrame(raf);if(observer)observer.disconnect();root.replaceChildren()}
  };
}


function openVortex17(example=false,startHz=null,startVolts=null){
 if(p.bp22)return bp22Blocked();
 if(!example&&multi20(p))return warnOneTube20();
 if(document.getElementById('v17'))return;
 const dlg=document.createElement('dialog');dlg.id='v17';dlg.setAttribute('aria-label','Вихри и шум порта');
 document.body.append(dlg);dlg.innerHTML="<div class=\"v17bar v17head\"><h2>Вихри и шум порта</h2><span id=\"vLabel\"></span><button id=\"vClose\" aria-label=\"Закрыть\">×</button></div>\n<div class=\"v17body\">\n<div id=\"vIntro\"></div>\n<div class=\"v17bar v17_controls\">\n<label>Частота, Гц <input type=\"number\" step=\"0.1\" min=\"10\" max=\"1000\" id=\"vHz\"></label>\n<input aria-label=\"Частота тестового тона\" type=\"range\" min=\"0\" max=\"1000\" step=\"1\" id=\"vSweep\">\n<button id=\"vFb\" title=\"Проверить на текущей настройке порта\">На Fb</button>\n<label>Сигнал, В RMS <input type=\"number\" id=\"vDrive\" min=\".001\" max=\"1000\" step=\".1\"></label>\n<select id=\"vBranch\" aria-label=\"Выбор канала\"><option value=\"-1\">Быстрый канал</option></select>\n<select id=\"vRes\" aria-label=\"Шаг сетки\"><option value=\"0\">Сетка · авто</option><option value=\"12\">Сетка · 12</option><option value=\"16\">Сетка · 16</option><option value=\"22\">Сетка · 22</option></select>\n</div>\n<div id=\"vError\" class=\"v17notice\" role=\"alert\" hidden></div>\n<div class=\"v17bar v17modes\"><div class=\"v17bar\">\n<button data-field17=\"swirl\" aria-pressed=\"true\">Вихри</button><button data-field17=\"eddy\" aria-pressed=\"false\">Турбулентность</button><button data-field17=\"u\" aria-pressed=\"false\">Скорость</button></div>\n<label><input id=\"vBack\" type=\"checkbox\" checked> Обратный поток</label>\n<label><input id=\"vVec\" type=\"checkbox\" checked> Стрелки</label>\n<button id=\"vDepth\" aria-pressed=\"true\">3D</button>\n</div>\n<div class=\"v17grid\" id=\"vFaces\"></div>\n<div class=\"v17dark\">\n<div class=\"v17bar v17key\"><i id=\"vRamp\"></i><span id=\"vUnits\"></span><span id=\"vRevText\">Красный контур · воздух идёт против потока</span></div>\n<div class=\"v17bar\"><button id=\"vPlay\">Пауза</button><input id=\"vStep\" aria-label=\"Фаза потока\" type=\"range\" min=\"0\" max=\"23\" step=\"1\" value=\"0\"><b id=\"vTime\"></b><span id=\"vStatus\" aria-live=\"polite\"></span></div>\n</div>\n<div class=\"v17sub\">Потяните оранжевую ручку вверх для увеличения радиуса. Поверните срез мышью за фон. Оба конца порта работают попеременно на вход и выход.</div>\n<div class=\"v17grid v17readout\">\n<div><h3>Режим течения</h3><div id=\"vTurb\"></div></div>\n<div><h3>Где искать свист</h3><div id=\"vSong\"></div></div>\n</div>\n<div id=\"vExplain\"></div>\n<div id=\"vWarn\" class=\"v17notice\" hidden></div>\n<details id=\"vWavBox\"><summary>Проверить свист по записи WAV</summary><div id=\"vWav\"></div></details>\n<details><summary>Как устроен расчёт и где его границы</summary>\n<div id=\"vGridInfo\"></div>\n<p><b>Кромки.</b> U — амплитуда средней по сечению скорости в прямой части, √2 |Q| / S. Q — комплексный RMS-расход модели IRIS. При наличии раструба площадь устья больше, его скорость приведена отдельно. Для общего выхода после поворота расходы каналов складываются комплексно. У входа в короб знак потока развёрнут. Ноль фазы соответствует пику излучения воздуха из порта на фасаде. Для общего выхода фаза округлена до ближайшего кадра.</p>\n<p>Амплитуда смещения воздуха ξ = U / (2πf). Для гладкого радиуса St = R / ξ. При St ниже единицы ход воздуха превышает радиус. Это ориентир повышенного риска отрыва по опытам с круглыми трубами, см. <a href=\"https://doi.org/10.1121/1.423762\" target=\"_blank\" rel=\"noopener noreferrer\">Roozen и др., 1998, ур. 14</a>. Для щели, несимметричных кромок и скосов нет универсального порога. Цвет относится к обработанной кромке. Острая кромка или прямой скос не имеют плавного R.</p>\n<p><b>Канал.</b> Толщина слоя Стокса δ = √(ν / πf), Reδ = Uδ / ν. Динамическая вязкость воздуха взята 1,81·10⁻⁵ Па·с при 20 °C. Dг = 4S / P, где P — смоченный периметр. Область Reδ порядка 500–550 — ориентир по опытам с колебательным течением в гладкой трубе. Переход зависит от геометрии, шероховатости, частоты и возмущений. См. <a href=\"https://doi.org/10.1017/S0022112076000177\" target=\"_blank\" rel=\"noopener noreferrer\">Hino и др.</a> и <a href=\"https://doi.org/10.1017/S0022112091002100\" target=\"_blank\" rel=\"noopener noreferrer\">Akhavan и др.</a></p>\n<p><b>Цветной срез.</b> Нестационарные уравнения Навье — Стокса для несжимаемого воздуха в продольной плоскости. На входе из канала задана синусоидальная скорость, на стенках прилипание. Локальная сетка со ступенчатой границей, проекция скорости на бездивергентное поле. Два конца решаются раздельно. Экструзия среза даёт объёмный вид. Поперечные структуры, соседние стенки короба, конечная толщина полки, взаимное влияние вихрей у разных выходов, сжимаемость и обратное влияние потерь на АЧХ не рассчитаны. Для круглого порта срез плоский, осесимметрия струи не воспроизводится. Для нижней щели внутри показана опорная стенка. Рёбра учтены в расходах и доступных площадях, вихри на их торцах не рассчитаны.</p>\n<p>«Вихри» показывают λci со знаком завихренности. λci — модуль мнимой части собственного значения градиента скорости. В слое чистого сдвига он равен нулю. «Турбулентность» показывает отношение вихревой вязкости модели Смагоринского к молекулярной νₜ / ν, где νₜ = (0,17 Δ)² |S|. Это зависящая от сетки оценка перемешивания. Она не измеряет интенсивность турбулентности. «Скорость» показывает осевую компоненту. Красным обведены ячейки вблизи кромки, где обратная скорость больше 3 % амплитуды при текущем расходе от 20 % пикового. Возврат может сопровождать отрыв, но точка отрыва на стенке такой сеткой не определяется. Для сравнения выберите одинаковую сетку и фазу, повторите с меньшей ячейкой.</p>\n<p><b>Шум.</b> Срыв может возбуждать резонансы канала. Ориентир первой продольной моды f₁ ≈ c / (2Lэфф) использует низкочастотную концевую поправку. Сопоставление с гармоникой сигнала помогает искать призвук, но не определяет наличие, тон или громкость самовозбуждённого свиста. См. <a href=\"https://doi.org/10.1121/1.423760\" target=\"_blank\" rel=\"noopener noreferrer\">Roozen и др., вихри и резонансы</a>. Для проверки сравните записи до и после у порта и диффузора при одном напряжении и неизменной позиции микрофона. Избегайте попадания струи на мембрану микрофона. При отсутствии сильной нелинейности U пропорциональна входному напряжению. Напряжение при St = 1 получено умножением заданного напряжения на St. Это численный ориентир, за пределами Xmax и тепловых ограничений экстраполяция ненадёжна. Перед изготовлением проверьте результат на макете.</p>\n</details>\n</div>\n<div class=\"v17bar v17foot\"><span id=\"vCompare\"></span><button id=\"vReset\">Вернуть исходное</button><button id=\"vApply\">Применить кромки</button></div>";
 const E=id=>dlg.querySelector('#v'+id),put=(id,val)=>{E(id).textContent=val},F=fmtJet17;
 const label=(id,msg)=>{put(id,msg);E(id).hidden=!msg};
 const titles={Inner:'Внутри короба',Outer:'Снаружи'},ends=Object.keys(titles);
 const sample=!!example,slotExample=sample&&example!==true;
 const trial=slotExample?{...base,slot:true,bevelInner:10,bevelOuter:16,volts:3.2,d:440}:base;
 let q,G;
 try{
  if(!sample&&(!result||!p.vent||p.horn||p.fold))throw Error('Для расчёта кромок нужен проект с открытым фазоинвертором. В ЧВ, рупоре и закрытом ящике выходы устроены иначе.');
  q=sample?working({...trial}):working(p,cooling);
  if(Tube29.has(q))throw Error('Для овального сечения расчёт вихрей у кромок пока не проверен. Скорость в канале и АЧХ доступны на основных графиках.');
  if(Bell29.on(q)&&Math.max(Bell29.outside(q),Bell29.inside(q))>Math.floor(Math.min(q.pd/2,(q.pl-1)/2)))
     throw Error('Для такого радиуса сетка плоского среза не проверена. Оценку скорости по сечениям смотрите в проекте.');
  G=section17(q,40,q.volts);
 }catch(e){
  dlg.querySelector('.v17body').innerHTML='<p id="vWhy"></p><button id="vStudy">Открыть учебный ФИ со щелью</button>';
  put('Why',e.message);dlg.querySelector('.v17foot').remove();E('Close').onclick=()=>dlg.close();
  E('Study').onclick=()=>{dlg.addEventListener('close',()=>openVortex17('slot'),{once:true});dlg.close()};
  dlg.onclose=()=>dlg.remove();dlg.showModal();return
 }
 const slot=q.slot,baseline={edgeInner:slot?G.g.edgeInner:'radius',edgeOuter:slot?G.g.edgeOuter:'radius',bevelInner:slot?G.g.bevelInner:Bell29.inside(q),bevelOuter:slot?G.g.bevelOuter:Bell29.outside(q)};
 let edits={...baseline},m=null,field='swirl',depth=true,angle=.72,run=!matchMedia('(prefers-reduced-motion: reduce)').matches,idx=0,stamp=0,raf=0,timer=0,seq=0,url=null;
 const sections={},jobs={},maps={},problems={},cache=gridCache17;
 const mic=whistle17(E('Wav'));
 const initialF=startHz??(sample?G.fb:+freq),initialV=startVolts??q.volts;
 const setHz=hz=>{E('Hz').value=+clamp(hz,10,1000).toFixed(1);E('Sweep').value=500*Math.log10(E('Hz').value/10)};
 setHz(initialF);E('Drive').value=+initialV.toPrecision(6);
 put('Label',(sample?'Учебный пример':'Проект')+' · '+q.name+' · '+(slot?'щель '+G.g.sw+' × '+G.g.sh:'труба Ø'+q.pd)+' мм');
 put('Intro',(sample?'Учебный ФИ. Проект не меняется. ':'')+(slot?'Один тон. Модель двух продольных срезов. Пробные частота и напряжение не сохраняются.':Bell29.on(q)?'Торцы проекта. Проба на плоском срезе. Для изменения профиля откройте «Короб» → «Порт».':'Проба на плоском срезе без изменения проекта. Для изготовления задайте оба радиуса в разделе «Порт».')+(startHz!==null?' Взят выделенный тон из раздела «Воздух».':''));
 if(!slot&&!Bell29.on(q))E('Intro').title='Сравнение с круглой трубой без раструбов. Акустическая масса пересчитывается по площади вдоль скругления. Объём короба и трение фиксированы.';
 E('Apply').hidden=sample||!slot;
 G.g.areas.forEach((v,i)=>E('Branch').add(new Option('Канал '+(i+1)+' · '+F(v/100)+' см²',i)));
 E('Branch').hidden=G.g.areas.length<2;
 const value=id=>E(id).valueAsNumber;
 for(const key of ends){
   const b='bevel'+key,s='edge'+key,max=slot?G.g['bevelMax'+key]:Math.floor(Math.min(q.pd/2,(q.pl-1)/2));
   const panel=document.createElement('div');panel.className='v17panel';
   panel.innerHTML='<div class="v17bar"><b>'+titles[key]+'</b><span class="v17badge"></span><span class="v17flow"></span></div>'+
     '<canvas role="img" aria-label="'+titles[key]+'. Срез порта, тяните за оранжевую ручку" id="vCanvas'+key+'"></canvas>'+
     '<div class="v17bar"><select id="vShape'+key+'" aria-label="Обработка · '+titles[key]+'"><option value="radius">Радиус</option><option value="chamfer">Скос</option></select>'+
     '<input type="range" id="vRange'+key+'" min="0" max="'+max+'" step=".1" aria-label="Размер кромки · '+titles[key]+'">'+
     '<label><input id="vSize'+key+'" type="number" step=".1" min="0" max="'+max+'" aria-label="Миллиметры · '+titles[key]+'"> мм</label></div><div class="v17cap"></div>';
   E('Faces').append(panel);
   const v=E('Canvas'+key),size=E('Size'+key),slider=E('Range'+key),kind=E('Shape'+key),handle={active:max>0};
   const a=sections[key]={v,handle,draw:v.getContext('2d'),size,slider,kind,max,flow:panel.querySelector('.v17flow'),bad:panel.querySelector('.v17badge'),cap:panel.querySelector('.v17cap')};
   size.value=slider.value=edits[b];kind.value=edits[s];
   size.disabled=slider.disabled=!max;kind.disabled=!slot||!max;
   slider.oninput=()=>{edits[b]=+slider.value;size.value=slider.value;change()};
   size.oninput=()=>{if(size.value!==''&&+size.value>=0&&+size.value<=max){edits[b]=+size.value;slider.value=size.value}change()};
   kind.onchange=()=>{edits[s]=kind.value;change()};
   let drag;
   const pos=e=>{const box=v.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]};
   const near=e=>{const [x,y]=pos(e);return handle.active&&Math.hypot(x-handle.x,y-handle.y)<=24};
   v.onpointerdown=e=>{
    if(e.button!==0||!m)return;
    const knob=near(e);
    drag={knob,y:e.clientY,x:e.clientX,r:edits[b],theta:angle};v.setPointerCapture(e.pointerId);a.probe=null;
    v.style.cursor=knob?'ns-resize':'grabbing';
   };
   v.onpointermove=e=>{
    if(!drag){v.style.cursor=near(e)?'ns-resize':'grab';a.probe=near(e)?null:pos(e);if(!run)paint();return}
    if(drag.knob){
     const u=Math.round(clamp(drag.r+(drag.y-e.clientY)*max/100,0,max)*10)/10;
     if(edits[b]!==u){edits[b]=u;size.value=slider.value=u;change(true)}
    }else if(depth){angle=clamp(drag.theta+(e.clientX-drag.x)*.009,-1.23,1.23);paint()}
   };
   v.onpointerleave=()=>{a.probe=null;if(!run)paint()};
   v.onlostpointercapture=()=>{const knob=drag?.knob;drag=null;v.style.cursor='grab';if(knob&&m)queue(10)};
 }
 function stop(){
  clearTimeout(timer);seq++;
  for(const key of ends){jobs[key]?.terminate();delete jobs[key];delete problems[key];delete maps[key]}
 }
 function queue(delay){
   clearTimeout(timer);const tag=seq;
   timer=setTimeout(()=>{
     if(!m||tag!==seq)return;
     for(const key of ends){
       const end=m[key.toLowerCase()];
       const opts=gridOptions17(m,end,+E('Res').value||undefined);
       const token=JSON.stringify(opts);
       function done(data){
         if(tag!==seq)return;
         jobs[key]?.terminate();delete jobs[key];
         if(data.error)problems[key]=data.error;
         else{
           keepGrid17(token,data);maps[key]=data;
         }
         status();paint()
       }
       if(cache.has(token)){done(cache.get(token));continue}
       try{
         if(!url)url=workerSource17();
         const job=jobs[key]=new Worker(url);
         job.onmessage=e=>done(e.data);job.onerror=()=>done({error:'Фоновый расчёт недоступен. Откройте скачанный HTML в Chrome или Edge.'});job.postMessage(opts)
       }catch(e){done({error:'Браузер заблокировал фоновый расчёт. Показан только профиль.'})}
     }
   },delay)
 }
 function status(){
   const solved=Object.values(maps),count=solved.length+Object.keys(problems).length;
   put('Status',count<2?'Расчёт срезов · '+count+' из 2':solved.length===2?'Расчёт · 2D-срезы · 24 кадра':'Расчёт неполный');
   const cautions=[];
   for(const key of ends){
     if(problems[key])cautions.push(titles[key]+' · '+problems[key]);
     const grid=maps[key];if(!grid)continue;
     for(const w of grid.warnings){const txt=w.includes('радиус')||w.includes('Радиус')?titles[key]+' · '+w:w;if(!cautions.includes(txt))cautions.push(txt)}
   }
   if(m.exc>q.xmax&&q.xmax>0)cautions.unshift('Ход '+F(m.exc)+' мм превышает Xmax '+F(q.xmax)+' мм. Линейный прогноз ненадёжен.');
   if(m.hz>m.limit)cautions.unshift('Выше границы модели короба ('+F(m.limit,0)+' Гц). Проверьте расход измерением.');
   if(m.g.gap13?.active||m.g.topGap<2.5*m.inner.h)cautions.push('Внутренний выход близок к стенке. Срез не учитывает удар струи о неё.');
   if(m.g.bend)cautions.push('На внутреннем конце после поворота взят равномерный профиль. Вихри самого поворота не рассчитаны.');
   if(slot&&q.rib)cautions.push('Ребро влияет на сечение. Локальный отрыв на самом ребре не рассчитан.');
   label('Warn',cautions.join(' '));
   put('GridInfo',ends.map(key=>{const g=maps[key];return titles[key]+' · '+(g?g.nx+' × '+g.ny+' ячеек, шаг '+F(g.dx*1000,2)+' мм, '+g.steps+' шагов, дрейф за период '+F(100*g.cycleError)+' % пика':'поле не рассчитано')}).join('. ')+'. Разгон 1¼ периода, показан следующий период. Пиковые значения у острых кромок зависят от сетки. '+(!slot?'У трубы сопоставлены площадь круглого сечения и инерция участков скругления с пересчётом концевой поправки по D/Dустья. Объём и трение зафиксированы.':''))
 }
 function paint(){
  if(!m)return;
  const scales={swirl:0,eddy:0,u:0};
  for(const g of Object.values(maps))for(const t of g.frames){
   scales.swirl=Math.max(scales.swirl,t.maxSwirl);
   scales.eddy=Math.max(scales.eddy,t.maxEddy/g.nu);
   scales.u=Math.max(scales.u,t.maxSpeed);
  }
  const cap=scales[field],scale=cap||1,has=Object.keys(maps).length>0;
  E('Ramp').style.background=field==='eddy'?'linear-gradient(90deg,#172e42,#aa509b,#fbd74f)':'linear-gradient(90deg,#20d1ff,#142b40,#ffc936)';
  const maximum=F(cap,field==='u'?2:0);
  put('Units',has?(field==='eddy'?'0 … '+maximum+' · νₜ / ν, модель перемешивания':field==='swirl'?'±'+maximum+' с⁻¹ · вращение в разные стороны':'±'+maximum+' м/с · вдоль канала'):'Пока видны геометрия и направление потока');
  E('RevText').hidden=!E('Back').checked||!has;
  E('Step').value=idx;put('Time',idx*15+'°');
  for(const key of ends){
   const a=m[key.toLowerCase()],s=sections[key],g=maps[key],offset=Math.round(12*a.phase/Math.PI),frame=g?.frames[(idx+48+offset)%24];
   s.handle.step=idx;
   const val=cutaway17(s.draw,s.v,a,g,frame,field,scale,E('Back').checked,E('Vec').checked,angle,depth,s.handle,s.probe);
   if(val!==undefined)s.flow.textContent=(Math.abs(val)<1e-6?'Смена направления':(val>0?'Выход → ':'← Вход ')+F(Math.abs(val))+' м/с');
  }
 }
 function change(drag=false){
  stop();
  try{
   for(const k of ends){const s=sections[k];if(!Number.isFinite(s.size.valueAsNumber)||s.size.valueAsNumber<0||s.size.valueAsNumber>s.max)throw Error(titles[k]+' · укажите размер от 0 до '+F(s.max)+' мм.')}
   const f=value('Hz'),volts=value('Drive');
   m=section17(q,f,volts,edits,+E('Branch').value);
   const ref=section17(q,f,volts,baseline,m.i);
   label('Error','');E('Apply').disabled=ends.every(k=>baseline['bevel'+k]===edits['bevel'+k]&&baseline['edge'+k]===edits['edge'+k]);E('Fb').disabled=false;
   put('Fb','Fb '+F(m.fb)+' Гц');
   const pair=(x,y,n=1)=>F(x,n)+' → '+F(y,n);
   for(const key of ends){
    const s=sections[key],e=m[key.toLowerCase()],old=ref[key.toLowerCase()];
    s.bad.textContent=e.text;s.bad.style.color=({risk:'#ff9481',sharp:'#ffcb72',soft:'#70f6d2',off:'#c4d2dc'})[e.level];
    s.cap.textContent=(m.g.shared&&key==='Inner'?'Общий выход · ':'')+'На устье '+pair(old.mouth,e.mouth,2)+' м/с · ξ '+F(e.xi)+' мм'+(e.st&&Number.isFinite(e.st*m.volts)?' · St = 1 при '+F(e.st*m.volts,2)+' В':'')+(e.lip==='none'?' · без обработки в этом канале':'');
   }
   const re=Math.max(m.outer.red,m.inner.red),w=m.hz;
   E('Turb').innerHTML='<b>Reδ '+(m.g.shared?'внутри '+F(m.inner.red,0)+' / снаружи '+F(m.outer.red,0):F(re,0))+'</b> · '+(m.g.split?'канал '+(m.i+1)+' · ':'')+'Dг '+F(m.dh)+' мм · δ '+F(1000*m.delta,2)+' мм<br>'+(re<500?'Ниже ориентира перехода в гладкой трубе. Вихри у кромки всё равно возможны.':re<550?'Вблизи ориентира перехода в гладкой трубе. Проверьте шум на разных уровнях.':'Выше ориентира перехода в гладкой трубе. Возможны турбулентные участки цикла.');
   E('Song').innerHTML='<b>Первая мода ≈ '+F(m.mode,0)+' Гц</b> · '+m.n+' × '+F(w)+' = '+F(m.n*w)+' Гц · Δ '+(m.diff>0?'+':'')+F(m.diff)+' Гц<br>Это ориентир для проверки по WAV. Наличие и громкость свиста требуют замера.';
   const risks=ends.filter(k=>m[k.toLowerCase()].level==='risk').map(k=>titles[k].toLowerCase());
   const sharp=ends.filter(k=>m[k.toLowerCase()].level==='sharp').map(k=>titles[k].toLowerCase());
   const why=[];
   if(risks.length)why.push('Ход воздуха больше радиуса '+risks.join(' и ')+'. Возможен отрыв. Попробуйте увеличить радиус или площадь прохода.');
   if(sharp.length)why.push('Без скругления '+sharp.join(' и ')+'. У острой кромки поток поворачивает резко, St для неё не определён.');
   if(!why.length)why.push(m.peak<1e-8?'На этой частоте почти нет потока.':'Ход не превышает радиус. Это снижает риск отрыва по критерию St, но свист возможен и при большом радиусе.');
   why.push('При том же расходе расширение устья снижает среднюю скорость.');if(m.outer.st||m.inner.st)why.push('При St = 1 ход воздуха равен радиусу. Порог слышимого свиста можно установить только по замеру.');
   if(m.g.gap13?.active&&Number.isFinite(m.gap))why.push('В зазоре пик '+F(m.gap)+' м/с. На карте виден свободный выход.');
   put('Explain',why.join(' '));
   put('Compare','Исходное → проба · Fb '+pair(ref.fb,m.fb,2)+' Гц · пик в канале '+pair(ref.peak,m.peak,2)+' м/с');
   mic.update({f:w,mode:m.mode});E('WavBox').hidden=false;
   status();paint();if(!drag)queue(160)
  }catch(err){
   m=null;E('Apply').disabled=true;E('Fb').disabled=true;E('WavBox').hidden=true;
   for(const key of ends){const a=sections[key];a.v.width=a.v.width;a.flow.textContent=a.bad.textContent=a.cap.textContent=''}
   for(const id of ['Explain','Compare','Turb','Song','GridInfo','Units','Status'])put(id,'');
   label('Warn','');label('Error',err.message);put('Fb','На Fb');E('RevText').hidden=true
  }
 }
 function refresh(){if(run&&!raf)raf=requestAnimationFrame(tick);put('Play',run?'Пауза':'Пуск')}
 function tick(now){raf=0;if(!run||!dlg.open)return;if(now-stamp>=100){idx=(idx+1)%24;stamp=now;paint()}raf=requestAnimationFrame(tick)}
 E('Step').oninput=()=>{run=false;idx=+E('Step').value;refresh();paint()};
 E('Play').onclick=()=>{run=!run;refresh()};
 E('Hz').oninput=()=>{if(value('Hz')>=10&&value('Hz')<=1000)E('Sweep').value=500*Math.log10(value('Hz')/10);change()};
 E('Sweep').oninput=()=>{setHz(10*10**(+E('Sweep').value/500));change()};
 E('Fb').onclick=()=>{if(m){setHz(m.fb);change()}};
 E('Drive').oninput=E('Branch').onchange=E('Res').onchange=()=>change();
 E('Vec').onchange=E('Back').onchange=()=>paint();
 E('Depth').onclick=()=>{depth=!depth;E('Depth').setAttribute('aria-pressed',String(depth));paint()};
 for(const b of dlg.querySelectorAll('[data-field17]'))b.onclick=()=>{
  field=b.dataset.field17;for(const x of dlg.querySelectorAll('[data-field17]'))x.setAttribute('aria-pressed',String(x===b));paint()
 };
 E('Reset').onclick=()=>{
  edits={...baseline};setHz(initialF);E('Drive').value=+initialV.toPrecision(6);E('Branch').value=-1;
  for(const k of ends){const a=sections[k];a.kind.value=edits['edge'+k];a.size.value=a.slider.value=edits['bevel'+k]}
  change()
 };
 E('Close').onclick=()=>dlg.close();
 E('Apply').onclick=()=>{if(!sample&&slot&&m){const trial={...p,...edits};if(!fitPort({...trial}))return label('Error','Кромки не помещаются. Проверьте размеры щели.');dlg.close();replace(trial)}};
 dlg.addEventListener('keydown',e=>e.stopPropagation());
 const resize=new ResizeObserver(()=>paint());resize.observe(E('Faces'));
 dlg.onclose=()=>{stop();run=false;cancelAnimationFrame(raf);resize.disconnect();mic.dispose();if(url)URL.revokeObjectURL(url);dlg.remove()};
 dlg.showModal();change();refresh()
}

function initLab15(){
 $('lab18Btn').onclick=overview18;
 $('vortex17').onclick=()=>openVortex17();
 $('airLab16').onclick=()=>openAir16();
 $('environment15').onclick=()=>openEnvironment15();
 $('phasor15').onclick=()=>openPhasor15();
 void backup21.init()
}
function warnStorage15(restore=false){
 const warning=document.createElement('div');
 warning.className='storage15';warning.setAttribute('role','alert');
 warning.textContent=(restore?'Не удалось прочитать автосохранение. Исходная запись защищена. ':'Для автосохранения недостаточно места или нет доступа. ')+'В этой вкладке используйте «Сохранить» для записи проекта в JSON.';
 document.querySelector('header').after(warning)
}
function labSummary15(){
 const node=$('labNote15');
 if(!node)return;
 const basis=p.activePR25?'пассивный излучатель':p.bp22?bp22Name(p):p.fold?'одномерная линия':p.horn?'рупор и задняя камера':p.vent?'фазоинвертор':'закрытый ящик';
 const span=curve==='z'||curve==='power'||curve==='prExc'||curve==='exc'||curve==='air'||curve==='lineZ'?'':(' · '+fmt(p.dist,2)+' м · '+fmt(p.angle,0)+'°');
 $('labBasis15').textContent=(result?'Расчётная модель · '+basis+' · '+fmt(p.volts,2)+' В RMS'+span:'Нет расчёта')+(measured?.k===curve?'  /  Измерение · '+measured.name:'');
 $('labLimits15').textContent=(p.activePR25?'ПИ и динамик в общей камере. Излучение в опоре 2π с учётом путей. Затенение и дифракция корпуса не учтены.':p.bp22?'Две полости модели Тиля — Смолла. Пунктир −3 дБ относительно пика. Затенённая область вне оценки.':p.fold?'Модель учитывает эффективные участки канала и потери. Сложное поле в поворотах и поперечные моды требуют отдельной проверки.':p.horn?'В расчёте используется одномерная модель рупора. Проверьте размеры, объём камеры и условия излучения.':'Расчёт малого сигнала по параметрам Тиля — Смолла. Модель не предсказывает все нелинейные искажения и шум воздуха в порту.')+
 ' Основная кривая не включает автомобиль и комнату. Перед изготовлением сравните с замером или проверенным эталоном при одинаковой установке и напряжении. В «Замерах» можно наложить SPL или импеданс, Δ равна расчёту минус замер.';
 const why=$('labWhy15');why.hidden=!ref||!result;
 if(why.hidden)return;
 const old=ref.p,changed=(...ks)=>ks.some(k=>old[k]!==p[k]);
 if(old.bp22||p.bp22){why.textContent='Изменение камер и труб сдвигает резонансы. В БП‑6 сигналы выходов могут усиливать и ослаблять друг друга.';return}
 const parts=[];
 if(p.activePR25&&old.activePR25){if(old.pr25.add!==p.pr25.add)parts.push('Груз на каждый ПИ изменился с '+fmt(old.pr25.add)+' до '+fmt(p.pr25.add)+' г. Рост подвижной массы снижает Fb при неизменных объёме и подвесе.');if(JSON.stringify(old.pr25.spots)!==JSON.stringify(p.pr25.spots))parts.push('Смена положения ПИ меняет длину пути и фазу, но не жёсткость воздуха в камере.')}
 if(changed('activePR25','vent','horn','fold','isobaric'))parts.push('Изменилось оформление или включение головок. Сравните резонансы и ход диффузора.');
 if(changed('name','fs','qes','qms','sd','vas','re','le'))parts.push('Параметры динамика задают механическую и электрическую нагрузку и частоту резонанса.');
 if(changed('volts'))parts.push('В линейном режиме увеличение напряжения вдвое даёт вдвое больше давления и хода при прочих равных. Относительная АЧХ может не измениться. Сравните SPL.');
 if(changed('hp','lp','hpOrder','lpOrder'))parts.push('Фильтр меняет напряжение на динамике в зависимости от частоты. Сравните SPL и ход на частоте среза.');
 if(changed('dist','angle','x','y','px','py','driverWall29','portWall26','portEdge29'))parts.push('Положение меняет путь звука до слушателя. Для нескольких выходов важна и разность фаз. Проверьте её в разделе «Фаза».');
 if(changed('coilTemp','measureTemp','hotRe','thermal'))parts.push('При нагреве обмотки меняются сопротивление и ток, а вместе с ними электрическое демпфирование.');
 if(p.vent&&old.vent&&(JSON.stringify(p.flare29)!==JSON.stringify(old.flare29)||changed('pl','sh','sw','pd','ph29','rib','ribUp','bevelInner','bevelOuter','bend','ribT','slot','ribCount','end')))parts.push('Геометрия порта определяет массу колеблющегося воздуха и потери. При неизменных сечении и объёме удлинение канала снижает настройку.');
 if(result.net&&ref.r.net&&Math.abs(result.net-ref.r.net)>.001)parts.push('Чистый объём изменился с '+fmt(ref.r.net,2)+' до '+fmt(result.net,2)+' л. В меньшем объёме воздух сильнее сопротивляется сжатию.');
 if(changed('fill','fillMaterial'))parts.push('Заполнение меняет потери и эффективный объём камеры.');
 const seen=parts.length?parts.slice(0,2).join(' '):'Измените один параметр и сравните кривые при одинаковом сигнале. Пунктир показывает исходное состояние.';
 why.textContent=seen+(parts.length>1?' Изменилось несколько условий. Для проверки причины повторите опыт по одному изменению.':'');
}

;// Port advice uses a private project copy, a private camera and the same
// working driver + listener solve as render(). Only commit() calls replace().
