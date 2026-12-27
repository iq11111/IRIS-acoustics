const Room9=(()=>{
  'use strict';
  const tau=2*Math.PI,step=1000,terms=18,modeLimit=2048;
  const toDb=a=>20*Math.log10(Math.max(1e-12,a));
  function range(value,lo,hi,name){
    if(!Number.isFinite(value)||value<lo||value>hi)
      throw new RangeError(name+' вне диапазона '+lo+' … '+hi+'.');
    return value;
  }
  function position(q,w,d,h){
    return [range(q?.x,0,w,'X'),range(q?.y,0,d,'Y'),range(q?.z,0,h,'Z')];
  }
  // Directions of the first reflection alternate in the unfolded lattice.
  // Cell -1 mirrors in the near wall, cell +1 in the far wall. Even cells
  // repeat the unmirrored source. The direct cell has coefficient one.
  function axis(N,L,s,r,a,b){
    const dist2=new Float64Array(2*N+1),gain=new Float64Array(2*N+1);
    const near=Math.sqrt(1-a),far=Math.sqrt(1-b);
    for(let n=-N;n<=N;n++){
      const odd=n&1, pairs=Math.abs(n)>>1;
      const delta=n*L+(odd?L-s:s)-r;
      dist2[n+N]=delta*delta;
      gain[n+N]=(near*far)**pairs*(odd?(n<0?near:far):1);
    }
    return {dist2,gain};
  }
  // Multiple reflections often have nearly identical arrival times.
  // Group by nearest millisecond but keep the first 18 moments of the
  // exact fractional delay in each bin. For f<=300 Hz the complex Taylor
  // remainder is <= (0.3*pi)^18 / 18! < 6e-17 per unit path amplitude.
  // This evaluates the finite path sum at arbitrary frequencies without
  // rounding path delays to samples or interpolating a sparse FFT.
  const fact=new Float64Array(terms);
  fact[0]=1;
  for(let i=1;i<terms;i++)fact[i]=fact[i-1]/i;
  function channel(N,dims,listener,xyz,alpha,c,freq){
    const X=axis(N,dims[0],xyz[0],listener[0],alpha[0],alpha[1]);
    const Y=axis(N,dims[1],xyz[1],listener[1],alpha[2],alpha[3]);
    const Z=axis(N,dims[2],xyz[2],listener[2],alpha[4],alpha[5]);
    const limit=N*Math.max(...dims)+Math.hypot(...dims);
    const moments=new Float64Array(terms*(Math.ceil(step*limit/c)+2));
    const distance=Math.sqrt(X.dist2[N]+Y.dist2[N]+Z.dist2[N]);
    let bins=0,count=0,energy=0,edgeEnergy=0,order=0;
    for(let i=0;i<=2*N;i++){
      if(!X.gain[i])continue;
      const rem=N-Math.abs(i-N);
      for(let j=N-rem;j<=N+rem;j++){
        const amp=X.gain[i]*Y.gain[j];
        if(!amp)continue;
        const xy=X.dist2[i]+Y.dist2[j],last=rem-Math.abs(j-N);
        for(let l=N-last;l<=N+last;l++){
          if(!Z.gain[l])continue;
          const depth=N-last+Math.abs(l-N);
          const length=Math.max(.1,Math.sqrt(xy+Z.dist2[l]));
          const weight=amp*Z.gain[l]/length;
          const t=length*step/c,m=Math.round(t),u=t-m,start=m*terms;
          let v=weight;
          for(let k=0;k<terms;k++){moments[start+k]+=v;v*=u}
          if(m>bins)bins=m;
          energy+=weight*weight;
          if(depth>0&&depth>N-3)edgeEnergy+=weight*weight;
          if(depth>order)order=depth;
          count++;
        }
      }
    }
    for(let k=0;k<=bins*terms;k+=terms)
      for(let m=2;m<terms;m++)moments[k+m]*=fact[m];
    const re=new Float64Array(freq.length),im=new Float64Array(freq.length);
    for(let i=0;i<freq.length;i++){
      const w=tau*freq[i]/step,x=-w*w,a=Math.cos(w),b=-Math.sin(w);
      // Horner evaluation first in the intra-bin angle and then in
      // exp(-j*w). Positive delay gives negative phase.
      let real=0,imag=0;
      for(let k=bins*terms;k>=0;k-=terms){
        let e=moments[k+16],o=moments[k+17];
        for(let m=14;m>=0;m-=2){
          e=e*x+moments[k+m];
          o=o*x+moments[k+m+1];
        }
        const t=real*a-imag*b+e;
        imag=real*b+imag*a-w*o;
        real=t;
      }
      re[i]=real;im[i]=imag;
    }
    return {re,im,distance,count,order,edge:edgeEnergy/energy};
  }
  // Invalidate only the acoustic path that changed. Enclosure response,
  // amplifier trims, polarity and electronic delays are applied afterwards.
  const paths=new Map();
  function cached(prefix,N,dims,listener,xyz,alpha,c,freq){
    const key=prefix+'|'+xyz.join(',');
    let value=paths.get(key);
    if(value)paths.delete(key);
    else value=channel(N,dims,listener,xyz,alpha,c,freq);
    paths.set(key,value);
    if(paths.size>24)paths.delete(paths.keys().next().value);
    return value;
  }
  // Neumann modes: f=c/2 * norm([nx/w,ny/d,nz/h]). All axial markers
  // are kept. Cap the displayed non-axial markers for large halls only.
  let modeKey='',modeData;
  function modalGuide(w,d,h,c){
    const key=[w,d,h,c].join(',');
    if(key===modeKey)return modeData;
    const axial=[],other=[],compare=(u,v)=>u.f-v.f;
    const dx=c/(2*w),dy=c/(2*d),dz=c/(2*h);
    let cutoff=300,total=0;
    for(let nx=0;nx*dx<=300;nx++)for(let ny=0;ny*dy<=300;ny++){
      const xy=(nx*dx)**2+(ny*dy)**2;
      if(xy>90000)break;
      const lo=Math.ceil(Math.sqrt(Math.max(0,100-xy))/dz-1e-12)||0;
      const hi=Math.floor(Math.sqrt(90000-xy)/dz+1e-12);
      if(hi<lo)continue;
      total+=hi-lo+1;
      for(let nz=lo;nz<=hi;nz++){
        const f=Math.sqrt(xy+(nz*dz)**2);
        if((nx>0)+(ny>0)+(nz>0)===1)axial.push({f,nx,ny,nz});
        else if(f<=cutoff)other.push({f,nx,ny,nz});
        else break;
      }
      if(other.length>=modeLimit*2){
        other.sort(compare);other.length=modeLimit;cutoff=other[modeLimit-1].f;
      }
    }
    const modes=axial.concat(other.sort(compare).slice(0,modeLimit-axial.length)).sort(compare);
    modeKey=key;modeData={modes,total};return modeData;
  }
  function simulate(r,p,fast=false){
    const w=range(p?.w,1,50,'Ширина'),d=range(p?.d,1,50,'Длина'),h=range(p?.h,1,20,'Высота');
    const c=range(p.speed??343,300,380,'Скорость звука'),dims=[w,d,h];
    const listener=position(p.listener,w,d,h),sources=p.sources;
    if(!Array.isArray(sources)||sources.length<1||sources.length>8)
      throw new RangeError('Требуется от 1 до 8 источников.');
    const alpha=p.alpha??[.2,.2,.2,.2,.2,.2];
    if(!Array.isArray(alpha)||alpha.length!==6)throw new RangeError('Нужно задать поглощение шести поверхностей.');
    for(const a of alpha)range(a,0,1,'Коэффициент поглощения');
    const requested=range(p.order??12,0,32,'Порядок отражений');
    if(!Number.isInteger(requested))throw new RangeError('Порядок отражений должен быть целым.');
    const N=p.reflections===false?0:fast?Math.min(requested,8):requested;
    if(!Array.isArray(r?.rows))throw new RangeError('Нет частотного отклика короба.');
    const input=r.rows.filter(row=>row&&row.f>=10&&row.f<=300);
    if(!input.length||input.length>4096||input.some(row=>!Number.isFinite(row.f)||
        !Number.isFinite(row.spl)||!Number.isFinite(row.phase)))
      throw new RangeError('Требуется от 1 до 4096 точек SPL и фазы в полосе 10–300 Гц.');
    const freq=input.map(row=>row.f),prefix=[N,c,...dims,...listener,...alpha,...freq].join(',');
    const {modes,total}=modalGuide(w,d,h,c);
    const rows=[],warnings=[],active=[];
    const result={rows,order:0,count:0,requestedOrder:requested,modeCount:total,
      modes:modes.map(m=>({...m})),warnings,distances:[],weights:[],powerRatio:0,edgeFraction:0};
    let power=0;
    for(let i=0;i<sources.length;i++){
      const s=sources[i],xyz=position(s,w,d,h);
      const trim=10**(range(s.gain??0,-60,24,'Усиление')/20);
      const delay=range(s.delay??0,0,500,'Задержка')/1000;
      result.weights.push(0);result.distances.push(null);
      if(s.enabled===false)continue;
      const paths=(input[0].bpPorts||[{dx:0}]).map(({dx})=>{
      const pivot=dx?position({...s,x:s.x+dx},w,d,h):xyz;
      const a=cached(prefix,N,dims,listener,pivot,alpha,c,freq);
      result.order=Math.max(result.order,a.order);
      result.count+=a.count;
      result.edgeFraction=Math.max(result.edgeFraction,a.edge);
      return a;
      });
      const a={distance:Math.min(...paths.map(v=>v.distance))};
      result.distances[i]=a.distance;
      if(a.distance<.1)warnings.push('Источник '+(i+1)+' ближе 10 см. Для расчёта принято 10 см.');
      else if(a.distance<.5)warnings.push('Источник '+(i+1)+' ближе 50 см. Модель точечного источника здесь приближённая.');
      power+=trim*trim;
      active.push({i,paths,trim,delay,sign:s.invert?-1:1});
    }
    if(!active.length){warnings.push('Включите хотя бы один источник.');return result}
    // Normalize total electrical drive AFTER gain trims. Identical units
    // are assumed, with no change in input impedance due to the room.
    const norm=p.equalPower?1/Math.sqrt(power):1;
    for(const s of active)result.weights[s.i]=s.trim*norm;
    result.powerRatio=p.equalPower?1:power;
    if(N&&fast&&N<requested)warnings.push('Предпросмотр до '+N+' отражений. После перемещения порядок восстановится.');
    // Energy in the final 3 orders is only a truncation diagnostic.
    // It is not a bound on pressure error near interference nulls.
    if(N&&alpha.every(a=>a===0))warnings.push('Без поглощения нет затухания. Пики зависят от порядка отражений.');
    else if(N&&result.edgeFraction>.05)warnings.push('Поздние отражения ещё заметны. Проверьте кривую при другом порядке.');
    if(total>modes.length)warnings.push('Маркеры АЧХ ограничены. Полный список до 300 Гц доступен в «Моды 3D».');
    // Baseline is a half-space radiator with the same volume velocity.
    // 4π point pressure is half of 2π before adding images. A monopole
    // on one rigid plane plus its image gives exactly the 2π response.
    const scale=.5;
    for(let k=0;k<input.length;k++){
      const {f,spl,phase}=input[k],omega=tau*f,individual=Array(sources.length).fill(null);
      let re=0,im=0,dre=0,dim=0;
      for(const src of active){
        const {i,paths,delay,sign}=src,A=result.weights[i]*sign*scale;
        const u=omega*delay,ar=A*Math.cos(u),ai=-A*Math.sin(u);
        let x=0,y=0;
        for(let j=0;j<paths.length;j++){
          const a=paths[j],port=input[k].bpPorts?.[j],pr=port?.re??1,pi=port?.im??0;
          const vr=ar*pr-ai*pi,vi=ai*pr+ar*pi;
          x+=vr*a.re[k]-vi*a.im[k];y+=vr*a.im[k]+vi*a.re[k];
          const R=Math.max(.1,a.distance),angle=omega*(delay+R/c);
          const ca=Math.cos(angle),sa=Math.sin(angle);
          dre+=A*(pr*ca+pi*sa)/R;dim+=A*(pi*ca-pr*sa)/R;
        }
        re+=x;im+=y;
        individual[i]=spl+toDb(Math.hypot(x,y));
      }
      const mag=Math.hypot(re,im),db=toDb(mag);
      const deg=phase+Math.atan2(im,re)*180/Math.PI;
      rows.push({f,...(input[k].bpPorts?{bpBase:input[k].bpBase}:{}),spl:spl+db,db,phase:mag<1e-12?0:deg-360*Math.floor((deg+180)/360),
        direct:spl+toDb(Math.hypot(dre,dim)),individual});
    }
    return result;
  }
  return {simulate};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Room9;

;
/* RIS BoxLab. Horizontal SPL map for a coherent array at one sampled
   frequency. The reference is Room9.simulate at each grid node. No DOM
   dependencies. Image method: https://doi.org/10.1121/1.382599
   Field10.compute(r,p,{f,z,cols,rows,fast}) returns a completed map.
   Field10.start(r,p,{...,onProgress,onDone,onError}) returns {cancel()}.
   Rows increase from front to back. Columns increase from left to right.
   Values at i*w/(cols-1), j*d/(rows-1), z are values[j*cols+i] in dB SPL.
   These are point samples, not integrated cell levels. The map uses the
   nearest available enclosure frequency in the same 10–300 Hz passband.
*/
