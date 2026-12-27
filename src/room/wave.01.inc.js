const RoomWave14=(()=>{
  'use strict';
  // Both calls use the identical voxelizer, indexing and interpolation.
  function solve(room,frequencies,options){
    return compute(room,frequencies,options,false);
  }
  function modes(room,options){
    return compute(room,[1],options,true);
  }
  function compute(room,frequencies,options,modal){
    'use strict';
    options=options||{};
    const pi=Math.PI,tau=2*pi,warnings=[];
    const fail=msg=>{throw new RangeError(msg)};
    function num(n,lo,hi,name){
      if(!Number.isFinite(n)||n<lo||n>hi)fail(name+' вне диапазона '+lo+' … '+hi+'.');
      return n;
    }
    function integer(n,lo,hi,name){
      if(!Number.isInteger(n))fail(name+' должно быть целым числом.');
      return num(n,lo,hi,name);
    }
    const db=(x,y)=>20*Math.log10(Math.max(1e-12,Math.hypot(x,y)));
    const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
    const w=num(room?.w,1,50,'Ширина'),d=num(room.d,1,50,'Длина'),h=num(room.h,1,20,'Высота');
    const c=num(room.speed??343,300,380,'Скорость звука');
    const roof=room.roof??'flat';
    if(!['flat','shed','gable'].includes(roof))fail('Неизвестный тип крыши.');
    const rise=roof==='flat'?0:num(room.rise??0,.1-h,30-h,'Подъём');
    const ridge=roof==='gable'?num(room.ridge??.5,.001,.999,'Конёк'):.5;
    const H=h+Math.max(0,rise);
    function height(x,y){
      const u=x/w;
      return h+rise*(roof!=='gable'?u:u<=ridge?u/ridge:(1-u)/(1-ridge));
    }
    const contour=room.poly??room.points??[[0,0],[w,0],[w,d],[0,d]];
    if(!Array.isArray(contour)||contour.length<3||contour.length>128)fail('Нужно задать от 3 до 128 углов комнаты.');
    const poly=contour.map(v=>[num(v?.x??v?.[0],0,w,'X угла'),num(v?.y??v?.[1],0,d,'Y угла')]);
    if(poly[0][0]===poly.at(-1)[0]&&poly[0][1]===poly.at(-1)[1])poly.pop();
    const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
    const eps=1e-8,between=(a,b,x)=>x>=Math.min(a,b)-eps&&x<=Math.max(a,b)+eps;
    const on=(a,b,p)=>Math.abs(cross(a,b,p))<eps&&between(a[0],b[0],p[0])&&between(a[1],b[1],p[1]);
    let area=0;
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length];
      area+=(a[0]*b[1]-a[1]*b[0])/2;
      if(Math.hypot(a[0]-b[0],a[1]-b[1])<eps)fail('Две соседние вершины совпадают.');
      for(let j=i+2;j<poly.length;j++){
        if(i===0&&j===poly.length-1)continue;
        const u=poly[j],v=poly[(j+1)%poly.length];
        if((cross(a,b,u)*cross(a,b,v)<0&&cross(u,v,a)*cross(u,v,b)<0)||
           on(a,b,u)||on(a,b,v)||on(u,v,a)||on(u,v,b))fail('Контур комнаты пересекает сам себя.');
      }
    }
    area=Math.abs(area);
    if(area<eps)fail('У контура нет площади.');
    function inside(x,y){
      let yes=false;
      for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const a=poly[j],b=poly[i];
        if(between(a[0],b[0],x)&&between(a[1],b[1],y)&&
          Math.abs((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))<eps)return true;
        if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;
      }
      return yes;
    }
    function checkPoint(v,name){
      if(!v||!Number.isFinite(v.x)||!Number.isFinite(v.y)||!Number.isFinite(v.z)||
        !inside(v.x,v.y)||v.z<0||v.z>height(v.x,v.y)+eps)fail(name+' находится вне комнаты.');
      return v;
    }
    const listener=checkPoint(room.listener,'Слушатель');
    if(!Array.isArray(room.sources)||!room.sources.length||room.sources.length>8)
      fail('Требуется от 1 до 8 источников.');
    const weights=[],distances=[],sources=[];
    let power=0;
    for(const [index,s] of room.sources.entries()){
      weights.push(0);distances.push(null);
      if(s?.enabled===false)continue;
      checkPoint(s,'Источник '+(index+1));
      const trim=10**(num(s.gain??0,-60,24,'Усиление')/20);
      const delay=num(s.delay??0,0,500,'Задержка')/1000;
      const phase=num(s.phase??0,-3600,3600,'Фаза')*pi/180;
      distances[index]=Math.hypot(listener.x-s.x,listener.y-s.y,listener.z-s.z);
      const angle=(options.bpAngles?.[index]||0)*pi/180;
      for(const [port,{dx}] of (options.bpDrive?.[0]?.bpPorts||[{dx:0}]).entries()){
        const mouth=dx?{...s,x:s.x+dx*Math.cos(angle),y:s.y+dx*Math.sin(angle)}:s;
        if(dx)checkPoint(mouth,'Порт '+(port+1)+' АС '+(index+1));
        sources.push({index,s:mouth,port,phase,delay,trim,sign:s.invert?-1:1});
      }
      power+=trim*trim;
    }
    if(!sources.length&&!modal)fail('Включите хотя бы один источник.');
    for(const s of sources)weights[s.index]=s.trim/(room.equalPower?Math.sqrt(power):1);
    function drive(s,f){
      const a=s.phase-tau*f*s.delay,b=s.sign*weights[s.index];
      const x=b*Math.cos(a),y=b*Math.sin(a);
      if(!options.bpDrive)return [x,y];
      // Exact at each integer frequency. Interpolate complex pressure
      // for modal coupling only. No extrapolation beyond the source band.
      const j=f-20,i=Math.floor(j),t=j-i;
      const lo=options.bpDrive[i]?.bpPorts[s.port],hi=options.bpDrive[Math.ceil(j)]?.bpPorts[s.port];
      if(!lo||!hi){
        if(modal)return [0,0];
        fail('Нет данных портов для частоты '+f+' Гц.');
      }
      const re=lo.re*(1-t)+hi.re*t,im=lo.im*(1-t)+hi.im*t;
      return [x*re-y*im,x*im+y*re];
    }
    if(!frequencies||!(frequencies.length>=1&&frequencies.length<=4096))
      fail('Укажите от 1 до 4096 частот.');
    const freq=Array.from(frequencies,f=>num(f,1,1000,'Частота'));
    const quality=integer(options.quality??0,0,1,'Точность');
    const withMap=options.field!==false;
    const mapF=num(options.f??room.field?.frequency??freq[0],1,1000,'Частота карты');
    const z=num(options.z??listener.z,0,H,'Высота среза');
    const cols=integer(options.cols??(quality?91:55),2,301,'Ширина карты');
    const rowsN=integer(options.rows??(quality?73:43),2,301,'Высота карты');
    // Eyring fallback. Project the six directional energy absorption
    // coefficients on actual surfaces. Integrate both sides of the ridge.
    function decay(){
      if(room.rt60!=null)return num(room.rt60,.05,20,'RT60');
      const a=room.alpha??[.2,.2,.2,.2,.2,.2];
      if(!Array.isArray(a)||a.length!==6)fail('Нужно задать поглощение шести поверхностей.');
      for(const v of a)num(v,0,1,'Поглощение');
      const sign=Math.sign(poly.reduce((v,p,i)=>v+cross([0,0],p,poly[(i+1)%poly.length]),0));
      let surface=area,abs=area*a[4],volume=0,top=0;
      // Green's theorem: integrate x-primitive of height (or slope
      // factor) along dy. Height is piecewise linear, so Simpson is exact.
      const k=roof==='gable'?w*ridge:w;
      const left=rise/k,right=k<w?-rise/(w-k):0;
      function primitive(x){
        const l=Math.min(k,x),r=Math.max(x-k,0);
        return h*x+left*l*l/2+rise*r+right*r*r/2;
      }
      const topPrimitive=x=>Math.min(x,k)*Math.hypot(1,left)+Math.max(x-k,0)*Math.hypot(1,right);
      for(let i=0;i<poly.length;i++){
        const [x,y]=poly[i],[u,v]=poly[(i+1)%poly.length],X=u-x,Y=v-y,len=Math.hypot(X,Y);
        const split=(k-x)/X,stops=split>0&&split<1?[0,split,1]:[0,1];
        const alpha=(Y*Y*a[Y*sign<0?0:1]+X*X*a[X*sign>0?2:3])/(len*len);
        for(let j=1;j<stops.length;j++){
          const l=x+stops[j-1]*X,r=x+stops[j]*X,m=(l+r)/2,f=stops[j]-stops[j-1];
          const side=len*f*height(m);
          surface+=side;abs+=side*alpha;
          volume+=Y*f*(primitive(l)+4*primitive(m)+primitive(r))/6;
          top+=Y*f*topPrimitive(m);
        }
      }
      surface+=Math.abs(top);abs+=Math.abs(top)*a[5];
      const time=abs>0?24*Math.LN10*Math.abs(volume)/(c*surface*-Math.log1p(-Math.min(1,abs/surface))):Infinity;
      if(time<.05||time>20)warnings.push('Оценка RT60 по поглощению ограничена диапазоном 0,05–20 с.');
      return clamp(time,.05,20);
    }
    const rt60=modal?null:decay(),sigma=modal?0:3*Math.LN10/rt60;
    // Paired floor comparisons must use one grid despite different decays.
    const meshTime=modal?null:num(options.meshRT60??rt60,.05,20,'RT60 для сетки');
    const passes=withMap&&sources.length>1?2:1;
    const tolerance=quality?2e-9:1e-6;
    const budget=quality?110e6:20e6;
    // Complexity ~ V/h³ times c*sqrt(3)*log(1/tolerance)/(sigma*h).
    // Keep the grid unchanged when adding a source or toggling the map.
    const autoStep=modal ? Math.cbrt(w*d*H/(quality?5200:1400)) : Math.max(quality ? .105 : .16,
      (w*d*H*c*Math.sqrt(3)*Math.log(1/tolerance)*meshTime/(3*Math.LN10*budget))**.25,
      Math.cbrt(w*d*H/(quality?64000:20000)));
    const step=options.step==null?autoStep:num(options.step,.025,5,'Шаг сетки');
    const nx=Math.max(3,Math.ceil(w/step)),ny=Math.max(3,Math.ceil(d/step));
    const nz=Math.max(3,Math.ceil(H/step)),dx=w/nx,dy=d/ny,dz=H/nz;
    const sx=nx+2,sz=sx*(ny+2),size=sz*(nz+2);
    if(size>600000)fail('Сетка слишком велика. Увеличьте шаг.');
    const volume=dx*dy*dz;
    const limitHz=c/(10*Math.max(dx,dy,dz));
    const maxF=Math.max(withMap?mapF:0,...freq);
    if(!modal&&maxF>limitHz)warnings.push('Выше '+Math.floor(limitHz)+' Гц на длину волны приходится меньше 10 ячеек. Проверьте сходимость на более мелкой сетке.');
    if(Math.min(dx,dy,dz)<.5*Math.max(dx,dy,dz))warnings.push('Сильно различаются шаги сетки по осям.');
    const origin=1+sx+sz,mask=new Uint8Array(size);
    const at=(i,j,k)=>origin+i+j*sx+k*sz;
    let cells=0,first=-1;
