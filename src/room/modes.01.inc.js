const Modes11=(()=>{
  'use strict';
  const pi=Math.PI,tau=2*pi,tol=1e-10;
  function range(a,lo,hi,name){
    if(!Number.isFinite(a)||a<lo||a>hi)throw new RangeError(name+' вне диапазона '+lo+' … '+hi);
    return a;
  }
  function integer(a,name){
    if(!Number.isSafeInteger(a)||a<0)throw new RangeError(name+' должно быть целым неотрицательным числом');
    return a;
  }
  function dimensions(p){
    return {w:range(p?.w,1,50,'Ширина'),d:range(p.d,1,50,'Длина'),
      h:range(p.h,1,20,'Высота'),c:range(p.speed??343,300,380,'Скорость звука')};
  }
  function indices(m){
    integer(m?.nx,'nx');integer(m.ny,'ny');integer(m.nz,'nz');
    if(!(m.nx||m.ny||m.nz))throw new RangeError('Тройка 0, 0, 0 означает постоянное давление без резонанса.');
  }
  function frequency(p,m){
    const {w,d,h,c}=dimensions(p);
    indices(m);
    const room=typeof module!=='undefined'&&module.exports?require('./frequency.cjs'):RoomFrequencySI;
    return room.frequency(w,d,h,c,m.nx,m.ny,m.nz);
  }
  const axes=['','x','y','xy','z','xz','yz','xyz'];
  const types=['','axial','axial','tangential','axial','tangential','tangential','oblique'];
  function mask(x,y,z){return (x?1:0)|(y?2:0)|(z?4:0)}
  function mode(nx,ny,nz,f){
    const i=mask(nx,ny,nz);
    return {nx,ny,nz,f,type:types[i],axis:axes[i],key:nx+','+ny+','+nz};
  }
  // At c>=300 and f<=300 the largest indices are 100,100,40. Index a
  // compact 3D array once per geometry. Subsequent frequency filters use
  // binary searches. Only a requested page is converted to JS objects.
  let saved=null;
  function table(p){
    const {w,d,h,c}=dimensions(p);
    const key=[w,d,h,c].join(',');
    if(saved?.key===key)return saved;
    const sx=1+Math.floor(600*w/c+tol),sy=1+Math.floor(600*d/c+tol),sz=1+Math.floor(600*h/c+tol);
    const count=sx*sy*sz,freq=new Float64Array(count),kind=new Uint8Array(count);
    const valid=new Uint32Array(count),sizes=new Uint32Array(8);
    let used=0;
    for(let x=0;x<sx;x++)for(let y=0;y<sy;y++){
      const xy=(x/w)**2+(y/d)**2;
      if(xy>(600/c)**2+tol)break;
      for(let z=0;z<sz;z++){
        if(!(x||y||z))continue;
        const f=c/2*Math.sqrt(xy+(z/h)**2);
        if(f>300+tol)break;
        const id=(x*sy+y)*sz+z;
        valid[used++]=id;freq[id]=Math.min(300,f);
        kind[id]=mask(x,y,z);sizes[kind[id]]++;
      }
    }
    const all=valid.subarray(0,used);
    all.sort((a,b)=>freq[a]-freq[b]||a-b);
    const groups={all,axial:new Uint32Array(sizes[1]+sizes[2]+sizes[4]),
      tangential:new Uint32Array(sizes[3]+sizes[5]+sizes[6]),oblique:new Uint32Array(sizes[7])};
    for(let i=1;i<7;i++)groups[axes[i]]=new Uint32Array(sizes[i]);
    groups.xyz=groups.oblique;
    const next=new Uint32Array(8);
    let a=0,t=0;
    for(const id of all){
      const k=kind[id];
      groups[axes[k]][next[k]++]=id;
      if(k===1||k===2||k===4)groups.axial[a++]=id;
      else if(k!==7)groups.tangential[t++]=id;
    }
    saved={key,sy,sz,freq,groups};
    return saved;
  }
  // Inclusive [min,max] in Hz. No default cap, no frequency deduplication.
  // counts precede the type filter. total is after filtering, before paging.
  function list(p,opt={}){
    const lo=range(opt.min??0,0,300,'Нижняя частота'),hi=range(opt.max??300,lo,300,'Верхняя частота');
    const type=opt.type??'all',offset=integer(opt.offset??0,'Смещение');
    const {sy,sz,freq,groups}=table(p);
    if(!Object.prototype.hasOwnProperty.call(groups,type))throw new RangeError('Неизвестный тип моды.');
    function lower(ids,f){
      let a=0,b=ids.length;
      while(a<b){
        const m=(a+b)>>>1;
        if(freq[ids[m]]<f)a=m+1;else b=m;
      }
      return a;
    }
    const size=ids=>lower(ids,hi+tol)-lower(ids,lo-tol);
    const counts={axial:size(groups.axial),tangential:size(groups.tangential),oblique:size(groups.oblique)};
    const ids=groups[type],start=lower(ids,lo-tol),total=lower(ids,hi+tol)-start;
    const limit=opt.limit==null||opt.limit===Infinity?total:integer(opt.limit,'Размер страницы');
    const modes=[];
    for(let i=offset;i<Math.min(total,offset+limit);i++){
      const id=ids[start+i],xy=Math.floor(id/sz);
      modes.push(mode(Math.floor(xy/sy),xy%sy,id%sz,freq[id]));
    }
    return {modes,total,counts,type,offset,limit,min:lo,max:hi};
  }
  function cosine(n,x,L){
    if(!n)return 1;
    const q=2*n*x/L,k=Math.round(q);
    // Exact nodes and antinodes, even for an analytically constructed
    // position on a high-order nodal plane.
    if(Math.abs(k-q)<=8*Number.EPSILON*Math.max(1,q))return k&1?0:k&2?-1:1;
    return Math.cos((q%4)*pi/2);
  }
  function shape(p,m,a){
    const {w,d,h}=dimensions(p);indices(m);
    const x=range(a?.x,0,w,'X'),y=range(a.y,0,d,'Y'),z=range(a.z,0,h,'Z');
    return cosine(m.nx,x,w)*cosine(m.ny,y,d)*cosine(m.nz,z,h)||0;
  }
  function nodes(p,m){
    const {w,d,h}=dimensions(p);indices(m);
    function planes(n,L){
      if(n>10000)throw new RangeError('Слишком много узловых плоскостей для вывода.');
      return Array.from({length:n},(_,i)=>(i+.5)*L/n);
    }
    return {x:planes(m.nx,w),y:planes(m.ny,d),z:planes(m.nz,h)};
  }
  const db=v=>v>0?20*Math.log10(v):-Infinity;
  function analyze(p,m){
    const f=frequency(p,m),listener=shape(p,m,p.listener);
    if(!Array.isArray(p.sources)||p.sources.length<1||p.sources.length>8)
      throw new RangeError('Требуется от 1 до 8 источников.');
    const sources=[];
    let power=0,active=0;
    for(const src of p.sources){
      const value=shape(p,m,src);
      const trim=10**(range(src.gain??0,-60,24,'Усиление')/20);
      const delay=range(src.delay??0,0,500,'Задержка')/1000;
      const weight=src.enabled===false?0:trim;
      power+=weight*weight;
      if(weight)active++;
      sources.push({shape:value,weight,phaseRad:-tau*f*delay,sign:src.invert?-1:1});
    }
    const norm=p.equalPower&&power?1/Math.sqrt(power):1;
    let re=0,im=0,maximum=0;
    for(const s of sources){
      s.weight*=norm;
      maximum+=s.weight;
      const amp=s.shape*s.weight*s.sign;
      s.re=amp*Math.cos(s.phaseRad)||0;
      s.im=amp*Math.sin(s.phaseRad)||0;
      re+=s.re;im+=s.im;
    }
    // Maximum = all enabled sources at antinodes, phases aligned and
    // drive levels unchanged. It is an upper bound if delays are fixed.
    // The listener's signed projection is applied only once, after summing.
    const eps=64*Number.EPSILON*maximum;
    if(Math.abs(re)<=eps)re=0;
    if(Math.abs(im)<=eps)im=0;
    const excitation=Math.min(maximum,Math.hypot(re,im)),fraction=maximum?excitation/maximum:0;
    const gain=excitation*Math.abs(listener),relative=fraction*Math.abs(listener);
    const sourcePhase=excitation?Math.atan2(im,re)*180/pi:0;
    const heardRe=re*listener||0,heardIm=im*listener||0;
    const phase=gain?Math.atan2(heardIm,heardRe)*180/pi:0;
    return {...mode(m.nx,m.ny,m.nz,f),nodes:nodes(p,m),listener,sources,active,
      re,im,sourcePhase,heardRe,heardIm,phase,maximum,excitation,fraction,gain,relative,
      excitationDb:db(excitation),fractionDb:db(fraction),gainDb:db(gain),relativeDb:db(relative)};
  }
  // Eyring assumes diffuse energy and neglects air attenuation. A spatially
  // averaged RT60 is not an individual bass mode's measured decay time.
  function geometry(p){
    const {w,d,h,c}=dimensions(p);
    const volume=w*d*h,area=2*(w*d+w*h+d*h);
    return {c,volume,area,walls:[d*h,d*h,w*h,w*h,w*d,w*d],
      time:24*Math.LN10*volume/(c*area)};
  }
  function average(g,a){
    if(typeof a==='number')return range(a,0,1,'Поглощение')||0;
    if(!Array.isArray(a)||a.length!==6)throw new RangeError('Требуются коэффициенты поглощения шести поверхностей.');
    let sum=0;
    for(let i=0;i<6;i++)sum+=g.walls[i]*range(a[i],0,1,'Поглощение');
    if(a.every(v=>v===a[0]))return a[0]||0;
    return Math.min(1,sum/g.area);
  }
  function decay(g,a){
    return a===0?Infinity:a===1?0:g.time/-Math.log1p(-a);
  }
  function uniform(g,t){
    if(t===Infinity)return 0;
    range(t,0,Number.MAX_VALUE,'RT60');
    return t===0?1:-Math.expm1(-g.time/t);
  }
  function alpha(p,t){return uniform(geometry(p),t)}
  function rt60(p,a=p.alpha??.2){
    const g=geometry(p);
    return decay(g,average(g,a));
  }
  function room(p,t){
    const g=geometry(p),{area,volume,c}=g;
    const a=t==null?average(g,p.alpha??.2):uniform(g,t);
    const time=t==null?decay(g,a):t||0;
    // Conventional Schroeder estimate (SI) and the unsimplified
    // three-bandwidth overlap criterion for the supplied sound speed.
    const schroeder=2000*Math.sqrt(time/volume);
    const schroeder3=Math.sqrt(c**3*time/(4*Math.LN10*volume));
    const bandwidth=3*Math.LN10/(pi*time);
    const roomConstant=t==null?area*a/(1-a):area*Math.expm1(g.time/time);
    const critical=Math.sqrt(roomConstant/(16*pi));
    return {volume,area,alpha:a,rt60:time,schroeder,schroeder3,bandwidth,critical,
      roomConstant,meanFreePath:4*volume/area};
  }
  return {list,frequency,shape,nodes,analyze,room,alpha,rt60};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Modes11;

;
/* Signed pressure modes of a rectangular rigid room. Coordinates in metres.
 * The 3D surfaces are the threshold of the eigenfunction, clipped to all six
 * walls. Top view is the actual horizontal slice, not a projection of peaks.
 */
