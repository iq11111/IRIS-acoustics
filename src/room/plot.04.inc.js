const RoomPlot14=(()=>{
  'use strict';
  const mounts=['direct','rubber','spikes'];
  const names={base:'Без пола',direct:'На полу',rubber:'Резина',spikes:'Шипы',other:'Другой дом'};
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const fmt=(n,d=1)=>Number.isFinite(n)?Number(n.toFixed(d)).toString().replace('.',','):'—';
  function colors(dark=false){
    return dark?
      {base:'#4ed4bd',direct:'#72afff',rubber:'#ffa358',spikes:'#c4a0ff',other:'#ff82ac'}:
      {base:'#00796e',direct:'#2465c4',rubber:'#c75915',spikes:'#7744c4',other:'#bd3166'};
  }
  function nearest(rows,f){
    let lo=0,hi=rows.length-1;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(rows[mid].f<f)lo=mid+1;else hi=mid;
    }
    return lo&&rows[lo].f-f>f-rows[lo-1].f?lo-1:lo;
  }
  function series(rows,opts){
    const mount=mounts.includes(opts.mount)?opts.mount:'direct';
    const acc=opts.mode==='vibration'&&opts.compare!==false;
    const c=colors(opts.dark);
    const available=key=>rows.some(row=>Number.isFinite(row[key]));
    const lines=[];
    function add(id,key=id){
      if(available(key))lines.push({id,key,color:c[id],name:opts.names?.[id]||names[id]});
    }
    if(opts.compare!==false){
      for(const id of [...mounts,'other']){
        add(id,acc?'acc'+id[0].toUpperCase()+id.slice(1):id);
      }
    }
    const vibration=acc&&lines.length>0;
    if(!vibration)add('base');
    const active=lines.find(g=>g.id===mount)||lines.find(g=>g.id==='base')||lines[0];
    const ordered=['base',...mounts,'other'].map(id=>lines.find(g=>g.id===id)).filter(Boolean);
    return {lines:ordered,active,vibration,unit:vibration?'дБ от 1 мкм/с²':'дБ SPL'};
  }
  function domain(rows,lines,H){
    let min=Infinity,max=-Infinity;
    for(const g of lines)for(const r of rows){
      const v=r[g.key];
      if(Number.isFinite(v)){min=Math.min(min,v);max=Math.max(max,v)}
    }
    const middle=(min+max)*.5,half=Math.max(3.2,(max-min)*.54);
    const desired=2*half/clamp(Math.floor(H/23),3,9);
    const step=[1,2,2.5,5,10,15,20,25,30,40,50,60,80,100].find(d=>d>=desired)||Math.ceil(desired/10)*10;
    const low=Math.floor((middle-half)/step),high=Math.ceil((middle+half)/step);
    return {low:low*step,high:high*step,step,count:high-low};
  }
  function frequencyTicks(lo,hi,x){
    const ticks=[lo,hi],preferred=[50,100,30,150,70,40,25,60,80,125,175,90,35];
    for(const f of preferred){
      if(f<=lo||f>=hi)continue;
      if(ticks.every(n=>Math.abs(x(n)-x(f))>=(n>=100||f>=100?33:26)))ticks.push(f);
    }
    return ticks.sort((a,b)=>a-b);
  }
  const light={bg:'#ffffff',ink:'#294458',muted:'#506b7e',axis:'#aec2cd',grid:'#dce7ed',minor:'#edf2f6',
    wash:'#f5f9fb',card:'#fffffffa',edge:'#c5d6e0',shadow:'#14324d26'};
  const night={bg:'#1b2a39',ink:'#e3eff7',muted:'#afc8dc',axis:'#69849b',grid:'#35495b',minor:'#293e50',
    wash:'#203344',card:'#1c2b3bfa',edge:'#4c6982',shadow:'#030b158c'};

  function create(canvas,onPick){
    const ctx=canvas.getContext('2d',{alpha:false});
    const listeners=[],attrs=new Map();
    const original={touch:canvas.style.touchAction,cursor:canvas.style.cursor};
    const attribute=(name,value)=>{
      if(!canvas.setAttribute)return;
      if(!attrs.has(name))attrs.set(name,canvas.getAttribute(name));
      canvas.setAttribute(name,String(value));
    };
    attribute('role','slider');attribute('tabindex','0');
    attribute('aria-orientation','horizontal');
    if(!canvas.getAttribute?.('aria-label'))attribute('aria-label','Частота на графике, Гц');
    canvas.style.touchAction='pan-y';
    let rows=[],opts={},info=series([],{}),hover=-1,selected=0,drag=null,chart=null,request=0,dead=false;
    const listen=(target,type,fn)=>{
      target.addEventListener(type,fn);
      listeners.push(()=>target.removeEventListener(type,fn));
    };
    function announce(){
      const row=rows[selected];
      if(!row||!info.active){attribute('aria-disabled','true');return}
      const level=row[info.active.key];
      attribute('aria-disabled','false');attribute('aria-valuenow',row.f);
      attribute('aria-valuetext',fmt(row.f)+' Гц, '+info.active.name+', '+fmt(level)+' '+info.unit);
    }
    function schedule(){if(!dead&&!request)request=requestAnimationFrame(draw)}
    function update(input,settings={}){
      if(dead)return;
      const prev=rows[selected]?.f;
      rows=(input||[]).filter(r=>r&&Number.isFinite(r.f)&&r.f>0);
      opts=settings;info=series(rows,settings);
      selected=rows.length?nearest(rows,drag?.hz??settings.f??prev??rows[0].f):0;
      if(!rows.length||hover>=rows.length)hover=-1;
      if(rows.length){
        attribute('aria-valuemin',rows[0].f);
        attribute('aria-valuemax',rows[rows.length-1].f);
      }
      canvas.style.cursor=info.active?'crosshair':'default';
      announce();schedule();
    }
    function label(value,x,y,fill,size=10.5,align='center',weight=500){
      ctx.fillStyle=fill;ctx.font=weight+' '+size+'px "Segoe UI",sans-serif';
      ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(value,x,y);
    }
    function segment(x,y,X,Y,color,width=1,dash=[]){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
    }
    function dot(x,y,color,r,border){
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
      if(border){ctx.lineWidth=1.4;ctx.strokeStyle=border;ctx.stroke()}
    }
    function box(x,y,w,h,r,fill,edge){
      ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
      if(edge){ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.stroke()}
    }
    function grid(){
      const {x,y,l,r,t,b,lo,hi,levels,theme,small}=chart;
      ctx.save();ctx.translate(10,(t+b)/2);ctx.rotate(-Math.PI/2);
      label(info.unit,0,0,theme.muted,10.5,'center',600);ctx.restore();
      const ticks=frequencyTicks(lo,hi,x);
      for(let f=20;f<=200;f+=5){
        if(f<=lo||f>=hi||ticks.includes(f))continue;
        if(!small&&(f<=70||!(f%10)))segment(x(f),t,x(f),b,theme.minor);
      }
      const spacing=(b-t)/levels.count;
      for(let j=0;j<=levels.count;j++){
        const level=levels.low+j*levels.step,Y=y(level);
        if(spacing>=42&&j<levels.count)segment(l,Y-spacing/2,r,Y-spacing/2,theme.minor);
        segment(l,Y,r,Y,j?theme.grid:theme.axis);
        label(fmt(level),l-7,Y,theme.muted,10.5,'right');
      }
      for(const f of ticks){
        segment(x(f),t,x(f),b,theme.grid);
        label(fmt(f),x(f),b+13,theme.muted);
      }
      label('Гц',r+25,b+13,theme.muted,10,'center',650);
    }
    function curve(g,fill=false){
      const {x,y,l,r,t,b}=chart;
      const active=g===info.active,other=g.id==='other',base=g.id==='base';
      ctx.save();
      ctx.beginPath();ctx.rect(l-1,t-1,r-l+2,b-t+2);ctx.clip();
      ctx.beginPath();
      let first=null,last=null;
      function close(){
        if(first!==null&&fill){ctx.lineTo(last,b);ctx.lineTo(first,b);ctx.closePath()}
        first=last=null;
      }
      for(const row of rows){
        const value=row[g.key];
        if(!Number.isFinite(value)){close();continue}
        const X=x(row.f),Y=y(value);
        if(first===null){ctx.moveTo(X,Y);first=X}else ctx.lineTo(X,Y);
        last=X;
      }
      close();
      if(fill){
        const gradient=ctx.createLinearGradient(0,t,0,b);
        gradient.addColorStop(0,g.color+'24');gradient.addColorStop(1,g.color+'02');
        ctx.fillStyle=gradient;ctx.fill();
      }else{
        ctx.strokeStyle=g.color;ctx.lineWidth=active?2.45:other?1.8:1.55;
        ctx.setLineDash(other?[6,4]:base&&!active?[3,3]:[]);
        ctx.stroke();
      }
      ctx.restore();
    }
    function marker(i,pinned){
      const {l,r,x,y,t,b,theme}=chart,row=rows[i];
      if(!row)return;
      const X=x(row.f),color=pinned?theme.ink:theme.muted;
      segment(X,t,X,b,color+'a0',1.2,pinned?[4,3]:[2,3]);
      for(const g of [...info.lines.filter(h=>h!==info.active),info.active]){
        const v=row[g.key];if(!Number.isFinite(v))continue;
        dot(X,y(v),g.color,g===info.active?4.1:2.9,theme.bg);
      }
      if(pinned){
        const title=fmt(row.f)+' Гц',w=Math.max(42,title.length*6.6+10);
        const mid=clamp(X,l+w/2-7,r-w/2+7);
        box(mid-w/2,2,w,17,5,theme.ink);
        label(title,mid,10.5,theme.bg,10.5,'center',650);
      }
    }
    function tooltip(i){
      const {W,H,t,b,x,theme}=chart,row=rows[i];
      if(!row)return;
      const X=x(row.f),lines=info.lines;
      const lineH=clamp(Math.floor((b-t-26)/lines.length),13,18);
      const h=27+lineH*lines.length,w=Math.min(146,Math.floor(W/2)-11);
      const left=X>W/2?X-12-w:X+12,top=clamp(t+6,3,Math.max(3,H-h-3));
      ctx.save();ctx.shadowColor=theme.shadow;ctx.shadowBlur=10;ctx.shadowOffsetY=3;
      box(left,top,w,h,7,theme.card,theme.edge);ctx.restore();
      label(fmt(row.f)+' Гц',left+9,top+12,theme.ink,11,'left',700);
      label(info.vibration?'дБ ускор.':'дБ SPL',left+w-9,top+12,theme.muted,10,'right');
      for(const [j,g] of lines.entries()){
        const y=top+23+lineH*(j+.5),active=g===info.active;
        const val=row[g.key],str=Number.isFinite(val)?val.toFixed(1).replace('.',','):'—';
        const name=g.name.length>12?g.name.slice(0,11)+'…':g.name;
        dot(left+11,y,g.color,active?3.7:3);
        label(name,left+20,y,theme.ink,10.5,'left',active?700:500);
        label(str,left+w-9,y,theme.ink,11,'right',active?700:550);
      }
    }
    function draw(){
      request=0;
      const W=canvas.clientWidth,H=canvas.clientHeight;
      if(dead||W<100||H<70){chart=null;return}
      const dpr=clamp(window.devicePixelRatio||1,1,3);
      const width=Math.round(W*dpr),height=Math.round(H*dpr);
      if(width!==canvas.width||height!==canvas.height){canvas.width=width;canvas.height=height}
      ctx.setTransform(width/W,0,0,height/H,0,0);
      ctx.lineCap=ctx.lineJoin='round';
      const theme=opts.dark?night:light,small=W<450;
      ctx.fillStyle=theme.bg;ctx.fillRect(0,0,W,H);
      if(!info.active){
        chart=null;label('Нет данных для графика',W/2,H/2,theme.muted,12);return;
      }
      const t=24,b=H-24,l=small?49:55,r=W-35;
      const levels=domain(rows,info.lines,b-t);
      let lo=rows[0].f,hi=rows[rows.length-1].f;
      if(hi<=lo){lo*=.9;hi*=1.1}
      const span=Math.log(hi/lo);
      const x=f=>l+(r-l)*Math.log(f/lo)/span;
      const y=v=>b-(b-t)*(v-levels.low)/(levels.high-levels.low);
      const hz=X=>lo*Math.exp(span*clamp((X-l)/(r-l),0,1));
      chart={W,H,t,b,l,r,x,y,hz,lo,hi,levels,theme,small};
      grid();curve(info.active,true);
      // The reference and second house use different dash patterns. They
      // remain visible even if the responses coincide over an entire band.
      for(const g of info.lines)if(g!==info.active&&g.id!=='other'&&g.id!=='base')curve(g);
      curve(info.active);
      for(const g of info.lines)if(g!==info.active&&(g.id==='other'||g.id==='base'))curve(g);
      marker(selected,true);
      if(hover>=0&&rows[hover]){
        if(hover!==selected)marker(hover,false);
        if(W>=270&&H>=140)tooltip(hover);
      }
    }
    function indexAt(e,snap=false){
      if(!chart||!rows.length||!info.active)return -1;
      const bounds=canvas.getBoundingClientRect();
      const X=(e.clientX-bounds.left)*chart.W/bounds.width;
      const Y=(e.clientY-bounds.top)*chart.H/bounds.height;
      if(!snap&&(X<chart.l-7||X>chart.r+7||Y<chart.t-9||Y>chart.b+18))return -1;
      return nearest(rows,chart.hz(X));
    }
    function choose(i,done){
      if(!rows[i])return;
      selected=i;
      const hz=rows[i].f;
      if(drag)drag.hz=hz;
      announce();schedule();onPick?.(hz,done);
    }
    listen(canvas,'pointerdown',e=>{
      if(drag||e.button!==0)return;
      const i=indexAt(e);if(i<0)return;
      e.preventDefault();canvas.focus?.({preventScroll:true});
      canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId};
      hover=i;choose(i,false);
    });
    listen(canvas,'pointermove',e=>{
      if(drag&&drag.id!==e.pointerId)return;
      const i=indexAt(e,!!drag);
      if(hover!==i){hover=i;schedule()}
      if(drag&&i>=0&&i!==selected)choose(i,false);
    });
    function finish(e){
      if(!drag||drag.id!==e.pointerId)return;
      const pick=e.type==='pointerup'?indexAt(e,true):selected;
      drag=null;hover=-1;
      choose(pick>=0?pick:selected,true);
    }
    for(const k of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,k,finish);
    listen(canvas,'pointerleave',()=>{if(!drag&&hover>=0){hover=-1;schedule()}});
    listen(canvas,'keydown',e=>{
      if(drag||!info.active||e.altKey||e.ctrlKey||e.metaKey)return;
      const n=e.shiftKey?10:1;
      let i=selected;
      switch(e.key){
        case 'ArrowRight':case 'ArrowUp':i+=n;break;
        case 'ArrowLeft':case 'ArrowDown':i-=n;break;
        case 'Home':i=0;break;
        case 'End':i=rows.length-1;break;
        default:return;
      }
      e.preventDefault();e.stopPropagation?.();
      hover=-1;choose(clamp(i,0,rows.length-1),true);
    });
    const observer=new ResizeObserver(schedule);
    observer.observe(canvas);listen(window,'resize',schedule);
    function dispose(){
      if(dead)return;
      dead=true;observer.disconnect();listeners.forEach(stop=>stop());
      if(request)cancelAnimationFrame(request);
      if(drag&&canvas.hasPointerCapture?.(drag.id))canvas.releasePointerCapture(drag.id);
      for(const [name,value] of attrs){
        if(value==null)canvas.removeAttribute(name);else canvas.setAttribute(name,value);
      }
      canvas.style.cursor=original.cursor;canvas.style.touchAction=original.touch;
      rows=[];chart=opts=drag=info=null;
    }
    return {update,dispose};
  }
  return {create,colors};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=RoomPlot14;
