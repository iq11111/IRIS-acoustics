const CurveFit9=(()=>{
  'use strict';
  const pi=Math.PI,tau=2*pi,deg=180/pi,dB=20/Math.LN10;
  const pos=x=>Number.isFinite(x)&&x>0;
  const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
  const wrap=v=>v-tau*Math.round(v/tau);
  const fail=text=>{throw new Error(text)};
  function quantile(a,p=.5){
    if(!a.length)return 0;
    const b=a.slice().sort((x,y)=>x-y),k=(b.length-1)*p,i=Math.floor(k);
    return b[i]+(b[Math.ceil(k)]-b[i])*(k-i);
  }
  function predict(p,fit,f){
    if(!pos(f)||!p||![p.fs,p.qes,p.qms,p.re].every(pos))fail('Проверьте частоту и параметры динамика.');
    const w=tau*f,ratio=f/p.fs,u=p.qms*(ratio-1/ratio),m=p.re*p.qms/p.qes/(1+u*u);
    let r=p.re+m,x=-m*u;
    if(fit){
      if(!Array.isArray(fit.branches)||!fit.branches.length||fit.branches.length>2)
        fail('Неверные данные звеньев катушки.');
      for(const b of fit.branches){
        if(!b||!pos(b.r)||!pos(b.l))fail('Сопротивления и индуктивности звеньев должны быть положительными.');
        const k=w*.001*b.l/b.r,bx=b.r*k/(1+k*k);
        r+=bx*k;x+=bx;
      }
    }else{
      const le=p.le??0;
      if(!Number.isFinite(le)||le<0)fail('Проверьте индуктивность катушки.');
      x+=w*.001*le;
    }
    return [Math.hypot(r,x),Math.atan2(x,r)*deg];
  }
  function prepare(pts,opts,warnings){
    if(!Array.isArray(pts)||pts.length>300000)fail('Нужен массив до 300 000 точек импеданса.');
    const lo=opts.min??0,hi=opts.max??Infinity;
    if(!Number.isFinite(lo)||lo<0||(opts.max!=null&&!Number.isFinite(opts.max))||hi<=lo)
      fail('Проверьте границы частот. Верхняя должна быть выше нижней.');
    const rows=[];
    for(const a of pts){
      if(!Array.isArray(a)||!pos(a[0])||!pos(a[1])||a[1]>1e7||a[0]>1e7||
          (a[2]!=null&&(!Number.isFinite(a[2])||Math.abs(a[2])>1e8)))
        fail('Проверьте данные. Нужны положительные Гц, Ом и, если есть, фаза в градусах.');
      if(a[0]>=lo&&a[0]<=hi)rows.push([a[0],Math.log(a[1]),a[2]==null?null:wrap(a[2]/deg),1]);
    }
    rows.sort((a,b)=>a[0]-b[0]);
    const q=[];
    for(let i=0;i<rows.length;){
      const a=rows[i];let j=i+1;
      while(j<rows.length&&rows[j][0]===a[0])j++;
      if(j>i){
        const same=rows.slice(i,j),phase=same.filter(x=>x[2]!=null).map(x=>x[2]);
        a[1]=quantile(same.map(x=>x[1]));a[2]=phase.length?quantile(phase):null;
      }
      q.push(a);i=j;
    }
    if(q.length<24)fail('Для подгонки нужно не менее 24 различных частот в выбранном диапазоне.');
    const usePhase=q.some(a=>a[2]!=null&&Math.abs(a[2])>1e-6);
    if(!usePhase&&q.some(a=>a[2]!=null)){
      for(const a of q)a[2]=null;
      warnings.push('Нулевая колонка фазы пропущена.');
    }
    // Integrate over log frequency. Cap weights across gaps in a sweep.
    for(let i=0;i<q.length;i++)
      q[i][3]=Math.min(1,36*Math.log(q[Math.min(i+1,q.length-1)][0]/q[Math.max(0,i-1)][0]));
    return q;
  }
  // Compact only for seeding and initial iterations. Final optimization
  // and reported errors use every unique frequency in the selected span.
  function compact(q){
    if(q.length<=1200)return q;
    const out=[];
    for(let i=0;i<q.length;){
      let j=i+1,weight=q[i][3];
      while(j<q.length&&q[j][0]<q[i][0]*1.009){weight+=q[j][3];j++}
      const a=q[(i+j-1)>>1].slice();a[3]=weight;out.push(a);i=j;
    }
    return out;
  }
  function detect(q,lockRe){
    const n=q.length,z=q.map((a,i)=>i===0||i===n-1?a[1]:quantile([q[i-1][1],a[1],q[i+1][1]]));
    const peaks=[];
    let low=0,high=0,up=false;
    for(let i=1;i<n;i++){
      if(!up){
        if(z[i]<z[low])low=i;
        if(z[i]-z[low]>.21){up=true;high=i}
      }else if(z[i]>z[high])high=i;
      else if(z[high]-z[i]>.21){peaks.push(high);low=i;up=false}
    }
    if(!peaks.length)fail('Не виден одиночный резонансный пик. Измерьте головку в свободном воздухе ниже и выше Fs.');
    const peak=peaks[0],hz=q[peak][0];
    if(peaks.some(i=>i>peak&&q[i][0]<hz*6))
      fail('Видно несколько резонансных пиков. Возможен замер в коробе. Нужна отдельная головка в свободном воздухе.');
    if(peak<5||peak>n-7||q[0][0]>hz*(lockRe?.82:.70)||q[n-1][0]<hz*1.65)
      fail('Недостаточно данных с обеих сторон резонанса. Расширьте диапазон ниже и выше Fs.');
    const floor=Math.exp(quantile(z.slice(0,peak),.08));
    const height=Math.exp(z[peak]),half=Math.log(Math.hypot(height,floor)/Math.SQRT2);
    let i=peak,j=peak;
    while(i>0&&z[i]>half)i--;
    while(j<n-1&&z[j]>half)j++;
    if(i===0||j===n-1||j-i<3)fail('Пик разрешён недостаточно. Увеличьте число точек вблизи Fs.');
    const width=q[j][0]-q[i][0];
    for(let k=i+1;k<=j;k++)if(q[k][0]-q[k-1][0]>width*.52)
      fail('На резонансном пике большой пропуск данных. Повторите замер с большей плотностью точек.');
    const qms=hz/width;
    let valley=j;
    for(let k=j+1;k<n;k++)if(z[k]<z[valley])valley=k;
    const zlow=Math.exp(z[valley]),re=Math.min(zlow,floor)*.98;
    let rise=valley;
    while(rise<n&&z[rise]<z[valley]+Math.LN2/2)rise++;
    const full=rise<n-1||(z[n-1]-z[valley]>.335&&z[n-2]-z[valley]>.28);
    return {hz,qms,height,re,zlow,full,f3:full?q[Math.min(rise,n-1)][0]:null};
  }
  // Coordinates: log Fs, Qms, motional peak resistance, Re, then
  // log (R, pole frequency) twice. A simple fit has log Le instead.
  function decode(x){
    const a=x.map(Math.exp),[fs,qms,peak,re]=a;
    const params={fs,qms,re,qes:re*qms/peak,le:a.length===5?a[4]:0};
    const fit=a.length===5?null:{branches:[4,6].map(i=>({r:a[i],l:a[i]*1000/(tau*a[i+1])})).sort((u,v)=>v.r/v.l-u.r/u.l)};
    return {params,fit};
  }
  // Jacobian of log Z. Real part is d log |Z| and imaginary part is
  // d phase in radians. A bounded influence function suppresses dropouts.
  function evaluate(rows,x,soft,jacobian=true){
    const n=x.length,values=x.map(Math.exp),[fs,qms,peak,re]=values;
    const G=new Float64Array(n*n),h=new Float64Array(n);
    const dr=new Float64Array(n),dx=new Float64Array(n);
    let loss=0;
    for(let i=0;i<rows.length;i++){
      const a=rows[i],f=a[0],ratio=f/fs,u=qms*(ratio-1/ratio),t=1/(1+u*u);
      const m=peak*t;
      let r=re+m,xv=-u*m;
      if(jacobian){
        const du=-qms*(ratio+1/ratio),mr=-2*m*u*t,mx=m*(1-2*t);
        dr[0]=mr*du;dx[0]=mx*du;
        dr[1]=mr*u;dx[1]=mx*u;
        dr[2]=m;dx[2]=xv;dr[3]=re;dx[3]=0;
      }
      if(n===5){
        dr[4]=0;dx[4]=tau*.001*f*values[4];xv+=dx[4];
      }else for(let k=4;k<n;k+=2){
        const s=f/values[k+1],w=1/(1+s*s),imag=values[k]*s*w,real=imag*s;
        r+=real;xv+=imag;
        if(jacobian){
          dr[k]=real;dx[k]=imag;
          dr[k+1]=-2*real*w;dx[k+1]=imag*(1-2*w);
        }
      }
      const sq=r*r+xv*xv,ez=.5*Math.log(sq)-a[1],phase=a[2]!=null;
      const ep=phase?wrap(Math.atan2(xv,r)-a[2]):0;
      const err=ez*ez+ep*ep,den=Math.sqrt(1+err/(soft*soft));
      loss+=a[3]*2*err/(den+1);
      if(!jacobian)continue;
      const weight=a[3]/den;
      for(let j=0;j<n;j++){
        const re0=dr[j],im0=dx[j];
        const dz=dr[j]=(r*re0+xv*im0)/sq;
        const dp=dx[j]=phase?(r*im0-xv*re0)/sq:0;
        h[j]-=weight*(ez*dz+ep*dp);
        for(let k=0;k<=j;k++)G[j*n+k]+=weight*(dr[k]*dz+dx[k]*dp);
      }
    }
    return {loss,G,h};
  }
  // Positive-definite damped normal equations via Cholesky.
  function step(G,h,lambda,locked){
    const n=h.length,L=G.slice(),d=h.slice();
    for(let i=0;i<n;i++){
      if(locked[i])d[i]=0;
      for(let j=0;j<=i;j++){
        let s=G[i*n+j];
        if(i===j)s+=lambda*(s+1e-8);
        if(locked[i]||locked[j])s=i===j?1:0;
        for(let k=0;k<j;k++)s-=L[i*n+k]*L[j*n+k];
        if(i===j&&!(s>0))return null;
        L[i*n+j]=i===j?Math.sqrt(s):s/L[j*n+j];
      }
    }
    for(let i=0;i<n;i++){
      for(let k=0;k<i;k++)d[i]-=L[i*n+k]*d[k];
      d[i]/=L[i*n+i];
    }
    for(let i=n-1;i>=0;i--){
      for(let k=i+1;k<n;k++)d[i]-=L[k*n+i]*d[k];
      d[i]/=L[i*n+i];
    }
    return d;
  }
  function optimize(rows,start,limits,locked,soft,iterations){
    const bound=(v,i)=>clamp(v,limits[i][0],limits[i][1]);
    let x=start.map(bound),lambda=.003;
    let cur=evaluate(rows,x,soft);
    for(let it=0;it<iterations;it++){
      const delta=step(cur.G,cur.h,lambda,locked);
      if(!delta){lambda*=10;continue}
      const span=Math.max(...delta.map(Math.abs));
      if(span<1e-9)break;
      const next=x.map((v,i)=>bound(v+delta[i]/Math.max(1,span/1.35),i));
      const loss=evaluate(rows,next,soft,false).loss;
      if(loss<cur.loss){
        x=next;
        if(cur.loss-loss<1e-15||loss<1e-22)break;
        cur=evaluate(rows,x,soft);lambda=Math.max(1e-10,lambda*.3);
      }else if((lambda*=6)>1e8)break;
    }
    return x;
  }
  function search(all,rows,res,seed,locked,full,fixLe=false){
    const {hz,qms,height,f3}=res,last=rows[rows.length-1][0],re=locked[3]?seed.re:res.re;
    const peak=Math.max(re*.25,height-re),zmax=Math.exp(quantile(rows.slice(-Math.max(3,Math.floor(rows.length/30))).map(a=>a[1])));
    const leGuess=pos(seed.le)?seed.le:1000*re/(tau*(f3||last*2));
    const base=[hz,qms,peak,re];
    const starts=[];
    const limits=[[hz*.65,hz*1.55],[.15,300],[peak*.14,peak*20],[res.re*.35,res.re*1.12]];
    if(full){
      const f0=Math.max(f3,1.3*f3*Math.sqrt(Math.max(.3,(zmax*zmax-re*re)/(2*res.zlow**2-re**2)-1)));
      const r0=Math.max(.1*re,Math.hypot(re,Math.sqrt(Math.max(0,zmax*zmax-re*re)*(1+(f0/last)**2)))-re);
      const seedBS=seed.tsData?.fit?.branches;
      if(Array.isArray(seedBS)&&seedBS.length===2&&seedBS.every(b=>pos(b?.l)&&pos(b?.r)))
        starts.push([...base,...seedBS.flatMap(b=>[b.r,1000*b.r/(tau*b.l)])]);
      starts.push([...base,r0,f0,.075*re,hz],
        [...base,.7*r0,.85*f3,.9*r0,last*1.1],
        [...base,.5*r0,.6*f0,.65*r0,2.4*f0],
        [...base,.03*re,hz*.45,r0,f0*1.3]);
      for(let i=0;i<2;i++)limits.push([re*1e-6,zmax*400],[rows[0][0]/3,last*50]);
    }else{
      starts.push([...base,leGuess]);
      if(!fixLe)starts.push([...base,1000*re/(tau*(f3||last*3))]);
      limits.push([1e-7,100]);
    }
    const bounds=limits.map(v=>v.map(Math.log));
    let best=null,score=Infinity;
    for(const start of starts){
      let x=optimize(rows,start.map(Math.log),bounds,locked,.20,22);
      x=optimize(rows,x,bounds,locked,.035,28);
      const cost=evaluate(rows,x,.035,false).loss;
      if(cost<score){best=x;score=cost}
      if(score<1e-17)break;
    }
    if(!best)fail('Не удалось подобрать положительные параметры. Проверьте кривую импеданса.');
    return optimize(all,best,bounds,locked,.035,all.length>6000?5:12);
  }
  function landmarks(params,fit,max){
    const mag=f=>predict(params,fit,f)[0];
    let a=params.fs,b=a*1.025,za=mag(a),zb=mag(b);
    for(let i=0;i<700&&b<max;i++){
      const c=b*1.025,zc=mag(c);
      if(zb<za&&zb<=zc){
        let l=a,h=c;
        for(let j=0;j<52;j++){
          const step=(h-l)/3;
          if(mag(l+step)<mag(h-step))h-=step;else l+=step;
        }
        const fmin=(l+h)*.5,zmin=mag(fmin),threshold=Math.SQRT2*zmin;
        l=fmin;h=l*1.035;
        while(h<max*1.2&&mag(h)<threshold){l=h;h*=1.035}
        if(mag(h)<threshold)return false;
        for(let j=0;j<46;j++){
          const mid=(h+l)*.5;
          if(mag(mid)<threshold)l=mid;else h=mid;
        }
        const f3z=(h+l)/2;
        const le=fit.branches.reduce((sum,b)=>sum+b.l/(1+(tau*.001*f3z*b.l/b.r)**2),0);
        Object.assign(fit,{zmin,fmin,f3z,le});params.le=le;return true;
      }
      a=b;b=c;za=zb;zb=zc;
    }
    return false;
  }

  function errors(rows,params,fit){
    let zsum=0,psum=0,count=0;
    const all=[],local=[],ph=[];
    for(const [f,logZ,phase] of rows){
      const [m,deg0]=predict(params,fit,f),e=Math.abs(Math.log(m)-logZ);
      zsum+=e*e;all.push(e);
      if(f>=.55*params.fs&&f<=params.fs*2.15)local.push(e);
      if(phase!=null){
        const err=Math.abs(wrap(deg0/deg-phase));
        count++;psum+=err*err;ph.push(err);
      }
    }
    const p90=quantile(all,.9),peak90=quantile(local,.9),phase90=quantile(ph,.9);
    return {rmsDb:dB*Math.sqrt(zsum/all.length),phaseCount:count,rmsPhase:count?deg*Math.sqrt(psum/count):null,
      p90,peak90,phase90,sigma:Math.max(.002,1.4826*quantile(all),1.4826*quantile(ph))};
  }
  // Local one-sigma sensitivity in original units, not a calibration
  // certificate. Include the correlations between Re, Qms and peak height.
  function uncertainty(rows,x,locked,params,fit,sigma){
    const {G}=evaluate(rows,x,.035),n=x.length;
    const sd=gradient=>{
      const g=new Float64Array(n);gradient.forEach((v,i)=>{g[i]=locked[i]?0:v});
      const v=step(G,g,1e-10,locked);
      return v?sigma*Math.sqrt(Math.max(0,v.reduce((s,z,i)=>s+z*g[i],0))):Infinity;
    };
    const relative=[sd([1]),sd([0,1]),sd([0,1,-1,1]),sd([0,0,0,1])];
    const le=[0,0,0,0];
    if(fit)for(const i of [4,6]){
      const r=Math.exp(x[i]),fc=Math.exp(x[i+1]),k=fit.f3z/fc;
      const weight=1000*r/(tau*fc*(1+k*k)*params.le);
      le.push(weight,weight*(1-2/(1+k*k)));
    }else le.push(1);
    const branch=fit&&[4,5,6,7].some(i=>sd(x.map((_,j)=>i===j?1:0))>.5);
    return {fs:relative[0]*params.fs,qms:relative[1]*params.qms,qes:relative[2]*params.qes,
      re:relative[3]*params.re,le:sd(le)*params.le,branch};
  }
  function fit(pts,seed={},opts={}){
    seed=seed||{};opts=opts||{};
    const warnings=[],all=prepare(pts,opts,warnings),rows=compact(all);
    const min=all[0][0],max=all[all.length-1][0],lock=!!opts.lockRe;
    const res=detect(rows,lock);
    if(lock&&(!pos(seed.re)||seed.re>res.re*1.10||seed.re<Math.max(.01,res.re*.35)))
      fail('Проверьте фиксированное Re. Оно должно быть положительным и не превышать нижний уровень импеданса.');
    const locked=[false,false,false,lock];
    function run(full,fixLe=false){
      locked[4]=fixLe;
      // When the high-frequency crossing is absent, give the resonant
      // region priority over the upper tail that a fixed L cannot follow.
      const taper=q=>!res.full&&!full?q.map(a=>[a[0],a[1],a[2],a[3]/(1+(a[0]/(2*res.hz))**4)]):q;
      const used=taper(all);
      const x=search(used,rows===all?used:taper(rows),res,seed,locked,full,fixLe);
      const {params,fit}=decode(x);
      if(lock)params.re=seed.re;
      if(fit&&!landmarks(params,fit,max))return null;
      const stats=errors(all,params,fit);
      const u=uncertainty(used,x,locked,params,fit,stats.sigma);
      return {params,fit,stats,u,cost:evaluate(rows,x,.035,false).loss};
    }
    const simple=run(false);
    let out=res.full&&simple.cost>1e-14?run(true):null;
    // Do not turn constant-Le data into two unobservable RL branches.
    if(out&&simple.cost<=out.cost*1.025)out=null;
    let leSource=out?'curve':'constant';
    if(!out){
      out=simple;
      if(out.u.le>.35*out.params.le||out.params.le<1e-5){
        if(!pos(seed.le)||seed.le>100)fail('Верхняя граница измерения слишком низкая для определения Le. Расширьте диапазон или задайте Le отдельно.');
        out=run(false,true);out.params.le=seed.le;out.u.le=null;
        leSource='seed';
        warnings.push('Кривая не определяет Le. Сохранено значение из карточки динамика.');
      }else warnings.push(res.full?'Два звена потерь не дают устойчивого выигрыша. Подобрана постоянная Le.':
        'Подъём импеданса измерен не полностью. Подобрана постоянная Le без частотно-зависимых потерь.');
    }
    const {params,fit,stats,u}=out;
    const {qes,qms,fs,re,le}=params;
    if(![qes,qms,fs,re,le].every(pos)||qes<.01||qes>100||qms>300||fs<1||fs>2000||re>500||re<.01||le>100)
      fail('Результат вне диапазона параметров головки. Проверьте единицы, диапазон и условия измерения.');
    if(stats.phaseCount&&(stats.phase90>.28||stats.rmsPhase>22))
      fail('Фаза не согласуется с модулем импеданса. Проверьте полярность, задержку измерительного тракта и градусы.');
    if(stats.peak90>.13||stats.p90>.22||stats.rmsDb>2.5)
      fail('Кривая плохо совпадает с моделью одиночной головки. Проверьте шум, калибровку и отсутствие короба.');
    // A branch below the measured band can mimic arbitrary missing DC
    // resistance, biasing Qes even when the magnitude residual is small.
    if(fit?.branches.some(b=>1000*b.r/(tau*b.l)<min*.34&&b.r>.05*re))
      fail('Потери катушки неотличимы от дополнительного Re. Проверьте Re и расширьте измерение вниз по частоте.');
    if(fit?.branches.some(b=>1000*b.r/(tau*b.l)<min&&b.r>.02*re))
      warnings.push('Часть потерь описана ниже полосы замера. Проверьте Re отдельным измерением.');
    if(u.fs>.035*fs||u.qms>.24*qms||u.qes>.20*qes||u.re>.10*re||u.le>.30*le)
      fail('Параметры неоднозначны. Нужен более широкий и плотный замер по обе стороны пика. Можно зафиксировать измеренное Re.');
    if(pos(seed.tsData?.raw?.fs)&&fs>1.3*seed.tsData.raw.fs)
      warnings.push('Fs заметно выше прежнего замера. Проверьте, что головка не установлена в закрытый корпус.');
    if(u.branch)warnings.push('Потери катушки описаны эквивалентной схемой. Сопротивления и индуктивности отдельных звеньев определены слабо.');
    if(!stats.phaseCount)warnings.push('Подгонка по модулю. Измеренная фаза помогла бы проверить электрическую модель.');
    if(stats.rmsDb>.65||stats.rmsPhase>7)warnings.push('Заметны отклонения от модели. Проверьте остатки на графике и диапазон частот.');
    if(fit?.f3z>max)warnings.push('Частота f3 импеданса немного выше верхней границы измерения.');
    const {branch,...uncertaintyValues}=u;
    return {params,fit,count:all.length,phaseCount:stats.phaseCount,min,max,peakHz:res.hz,
      rmsDb:stats.rmsDb,rmsPhase:stats.rmsPhase,uncertainty:uncertaintyValues,warnings,leSource};
  }
  return {fit,predict};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CurveFit9;

;
// Enclosure geometry is never estimated from a free-air impedance scan.
