const Field10=(()=>{
  'use strict';
  function number(a,lo,hi,name){
    if(!Number.isFinite(a)||a<lo||a>hi)throw new RangeError(name+' вне диапазона '+lo+' … '+hi);
    return a;
  }
  function integer(a,lo,hi,name){
    if(!Number.isInteger(a))throw new RangeError(name+' должно быть целым');
    return number(a,lo,hi,name);
  }
  // Snapshot numeric data only. Subsequent UI changes cannot affect this job.
  function request(r,p,o){
    const w=number(p?.w,1,50,'Ширина'),d=number(p?.d,1,50,'Длина'),h=number(p?.h,1,20,'Высота');
    const speed=number(p.speed??343,300,380,'Скорость звука');
    const fast=!!o.fast,cols=integer(o.cols??(fast?25:61),2,256,'Число столбцов');
    const rows=integer(o.rows??(fast?19:45),2,256,'Число строк');
    const z=number(o.z??p.listener?.z,0,h,'Высота среза');
    const freq=number(o.f??50,10,300,'Частота');
    let best=null,delta=Infinity;
    if(Array.isArray(r?.rows))for(const v of r.rows){
      if(!Number.isFinite(v?.f)||v.f<10||v.f>300)continue;
      if(Math.abs(v.f-freq)<delta){best=v;delta=Math.abs(v.f-freq)}
    }
    if(!best||!Number.isFinite(best.spl)||!Number.isFinite(best.phase))
      throw new RangeError('Нет данных короба в диапазоне 10–300 Гц');
    const order=integer(p.order??12,0,32,'Порядок отражений');
    const N=p.reflections===false?0:fast?Math.min(order,8):order;
    const alpha=p.alpha??[.2,.2,.2,.2,.2,.2];
    if(!Array.isArray(alpha)||alpha.length!==6)throw new RangeError('Нужно задать поглощение шести поверхностей');
    const beta=Array.from(alpha,a=>Math.sqrt(1-number(a,0,1,'Поглощение')));
    if(!Array.isArray(p.sources)||p.sources.length<1||p.sources.length>8)
      throw new RangeError('Требуется от 1 до 8 источников');
    const sources=[];
    let power=0;
    for(const s of p.sources){
      const x=number(s?.x,0,w,'X'),y=number(s.y,0,d,'Y'),z=number(s.z,0,h,'Z');
      const delay=number(s.delay??0,0,500,'Задержка')/1000;
      const trim=10**(number(s.gain??0,-60,24,'Усиление')/20);
      if(s.enabled===false)continue;
      power+=trim*trim;
      sources.push({x,y,z,delay,trim,sign:s.invert?-1:1});
    }
    // Same conversion from the enclosure's 2π reference to 4π as Room9.
    // The common source phase cancels upon taking the magnitude.
    const norm=p.equalPower?1/Math.sqrt(power||1):1;
    for(const s of sources){
      const A=s.trim*norm*s.sign*.5,a=2*Math.PI*best.f*s.delay;
      s.re=A*Math.cos(a);s.im=-A*Math.sin(a);
    }
    const mouths=best.bpPorts?sources.flatMap(s=>best.bpPorts.map(({dx,re,im})=>({
      ...s,x:number(s.x+dx,0,w,'X порта'),re:s.re*re-s.im*im,im:s.re*im+s.im*re
    }))):sources;
    return {w,d,h,speed,z,cols,rows,f:best.f,spl:best.spl,N,beta,sources:mouths,fast};
  }

  // This factory is serialized into the optional dedicated worker. It is
  // intentionally independent of all enclosing lexical bindings.
  function factory(){
    'use strict';
    const dt=Math.PI/512,table=new Float64Array(2048);
    for(let i=0;i<1024;i++){table[i*2]=Math.cos(i*dt);table[i*2+1]=Math.sin(i*dt)}
    function axis(N,L,s,lo,hi){
      const pos=new Float64Array(2*N+1),gain=new Float64Array(2*N+1);
      for(let n=-N;n<=N;n++){
        const odd=n&1;
        pos[N+n]=n*L+(odd?L-s:s);
        gain[N+n]=(lo*hi)**(Math.abs(n)>>1)*(odd?(n<0?lo:hi):1);
      }
      return {pos,gain};
    }
    // Twelve Gauss-Chebyshev nodes, mapped to [-1,1]. Each column of T
    // converts a sample to the monomial coefficients of its cardinal
    // polynomial. Conversion is done once, not once per map node.
    const terms=12,nodes=new Float64Array(terms),T=new Float64Array(terms*terms);
    for(let i=0;i<terms;i++)nodes[i]=Math.cos(Math.PI*(i+.5)/terms);
    for(let i=0;i<terms;i++){
      const b=new Float64Array(terms);b[0]=1;
      let degree=0;
      for(let j=0;j<terms;j++)if(i!==j){
        const scale=1/(nodes[i]-nodes[j]);
        for(let l=++degree;l>=0;l--)b[l]=((l?b[l-1]:0)-b[l]*nodes[j])*scale;
      }
      for(let l=0;l<terms;l++)T[terms*l+i]=b[l];
    }
    function create(q){
      const {w,d,h,z,f,speed,beta,N,cols,rows,sources}=q;
      const values=new Float64Array(cols*rows);values.fill(NaN);
      const result={w,d,z,f,cols,rows,values,min:null,max:null,order:0,completedRows:0,
        fast:q.fast,empty:!sources.length};
      const k=2*Math.PI*f/speed,scale=k/dt;
      // The 2D image (i,j) has exactly N-|i|-|j| possible vertical
      // reflection orders left. Their sum depends only on that number
      // and the horizontal range R, not azimuth. Tabulate that smooth
      // complex Green function in R, using every vertical reflection.
      // Keep direct summation for R<3 m and for small jobs. For R>=3,
      // interval width <=0.5 m and k*width<=0.8. No spatial interpolation
      // across grid nodes, order truncation beyond N or random jitter.
      const width=Math.min(.5,.8/k),inv=1/width,cut=3;
      const bins=Math.ceil(((N+1)*Math.max(w,d)+Math.min(w,d)-cut)*inv)+1;
      const radial=N>=10&&bins>0&&bins*(N+1)*sources.length<=440000&&
        rows*cols*N*N>bins*180&&beta[4]*beta[5]>0;
      let next=0,sourceIndex=0,buildBin=0,order=0;
      const groups=[];
      function init(src){
        const X=axis(N,w,src.x,beta[0],beta[1]),Y=axis(N,d,src.y,beta[2],beta[3]);
        const Z=axis(N,h,src.z,beta[4],beta[5]);
        for(let i=0;i<Z.pos.length;i++)Z.pos[i]=(Z.pos[i]-z)**2;
        const x2=new Float64Array(cols*(2*N+1)),y2=new Float64Array(rows*(2*N+1));
        for(let i=0;i<=2*N;i++){
          for(let x=0;x<cols;x++)x2[i*cols+x]=(X.pos[i]-x*w/(cols-1))**2;
          for(let y=0;y<rows;y++)y2[i*rows+y]=(Y.pos[i]-y*d/(rows-1))**2;
        }
        const size=2*N*(N+1)+1,I=new Int32Array(size),J=new Int32Array(size);
        const limit=new Int32Array(size),A=new Float64Array(size);
        let count=0;
        for(let i=0;i<=2*N;i++){
          if(!X.gain[i])continue;
          const rem=N-Math.abs(i-N);
          for(let j=N-rem;j<=N+rem;j++){
            if(!Y.gain[j])continue;
            const l=rem-Math.abs(j-N);
            I[count]=i*cols;J[count]=j*rows;A[count]=X.gain[i]*Y.gain[j];
            limit[count++]=l;
            let highest=l;
            while(highest&&!(Z.gain[N-highest]||Z.gain[N+highest]))highest--;
            order=Math.max(order,N-l+highest);
          }
        }
        return {src,x2,y2,Z,I,J,limit,A,count,
          polynomial:radial?new Float64Array(bins*(N+1)*terms*2):null};
      }
      const samples=new Float64Array((N+1)*terms*2);
      function build(g,bin){
        const a=g.Z.gain,z2=g.Z.pos;
        for(let i=0;i<terms;i++){
          const r=cut+(bin+.5+nodes[i]*.5)*width,R2=r*r;
          let u=0,v=0;
          for(let b=0;b<=N;b++){
            for(let j=N-b;j<=N+b;j+=2*b||1){
              const d=Math.sqrt(R2+z2[j]),angle=k*d,amp=a[j]/d;
              u+=amp*Math.cos(angle);v-=amp*Math.sin(angle);
            }
            const m=(b*terms+i)*2;
            samples[m]=u;samples[m+1]=v;
          }
        }
        const out=g.polynomial;
        for(let b=0;b<=N;b++)for(let m=0;m<terms;m++){
          let x=0,y=0;
          for(let i=0;i<terms;i++){
            const t=T[m*terms+i],id=2*(b*terms+i);
            x+=t*samples[id];y+=t*samples[id+1];
          }
          const ix=2*((b*bins+bin)*terms+m);
          out[ix]=x;out[ix+1]=y;
        }
      }
      let du=0,dv=0;
      function direct(R2,a,z2,last){
        let u=0,v=0;
        for(let l=N-last;l<=N+last;l++){
          if(!a[l])continue;
          const d=Math.sqrt(Math.max(.01,R2+z2[l])),amp=a[l]/d,angle=d*scale;
          // Reduce the angle to the nearest 1/1024 turn. The residual
          // magnitude is <=pi/1024; fifth/fourth-degree sin/cos have
          // absolute truncation error below 2e-18 over that interval.
          const n=(angle+.5)|0,t=(angle-n)*dt,j=(n&1023)*2,t2=t*t;
          const s=t*(1+t2*(-1/6+t2/120)),c=1+t2*(-.5+t2/24);
          u+=amp*(table[j]*c-table[j+1]*s);
          v-=amp*(table[j+1]*c+table[j]*s);
        }
        du=u;dv=v;
      }
      function value(x,y){
        let re=0,im=0;
        for(let a=0;a<groups.length;a++){
          const {src,x2,y2,Z,I,J,limit,A,count,polynomial:P}=groups[a];
          let u=0,v=0;
          for(let l=0;l<count;l++){
            const R2=x2[I[l]+x]+y2[J[l]+y],b=limit[l];
            if(P&&R2>=cut*cut&&b>1){
              const index=(Math.sqrt(R2)-cut)*inv,m=index|0,t=2*(index-m)-1;
              const j=2*terms*(b*bins+m);
              let r=P[j+22],s=P[j+23];
              for(let k=20;k>=0;k-=2){r=t*r+P[j+k];s=t*s+P[j+k+1]}
              u+=A[l]*r;v+=A[l]*s;
            }else{
              direct(R2,Z.gain,Z.pos,b);
              u+=A[l]*du;v+=A[l]*dv;
            }
          }
          re+=src.re*u-src.im*v;
          im+=src.re*v+src.im*u;
        }
        return q.spl+20*Math.log10(Math.max(1e-12,Math.hypot(re,im)));
      }
      // The fallback scheduler checks the time within each row as well
      // as between sources, so a difficult 8-source run stays interruptible.
      function advance(deadline){
        if(!sources.length)return true;
        while(sourceIndex<sources.length){
          if(!buildBin)groups.push(init(sources[sourceIndex]));
          if(radial)while(buildBin<bins){
            build(groups[sourceIndex],buildBin++);
            if(buildBin%4===0&&performance.now()>=deadline)return false;
          }
          sourceIndex++;buildBin=0;
          if(performance.now()>=deadline)return false;
        }
        result.order=order;
        const batch=radial?8:N>20?1:16;
        while(next<values.length){
          const y=Math.floor(next/cols),v=value(next-y*cols,y);
          values[next++]=v;
          if(result.min===null||v<result.min)result.min=v;
          if(result.max===null||v>result.max)result.max=v;
          if(next%cols===0)result.completedRows++;
          if(next%batch===0&&performance.now()>=deadline)break;
        }
        return next===values.length;
      }
      return {advance,result};
    }
    return create;
  }
  const create=factory();
  function compute(r,p,o={}){
    const job=create(request(r,p,o));
    job.advance(Infinity);
    return job.result;
  }
  // Common scheduling for a worker or a UI-thread fallback. Even partial
  // results have their own storage: a later chunk cannot change earlier maps.
  function schedule(create,q,budget,send,fail){
    let canceled=false,timer,job,reported=0,last=0;
    // Message ports avoid accumulating the browser's nested timer delay.
    const queue=typeof MessageChannel==='function'?new MessageChannel():null;
    function later(){if(queue)queue.port2.postMessage(0);else timer=setTimeout(tick,0)}
    function close(){
      canceled=true;job=null;
      if(queue){queue.port1.close();queue.port2.close()}else clearTimeout(timer);
    }
    function tick(){
      if(canceled)return;
      let done,out;
      try{
        if(!job)job=create(q);
        done=job.advance(performance.now()+budget);
        const a=job.result;
        if(done)out=a;
        else if(a.completedRows>reported&&(!reported||performance.now()-last>=60)){
          const end=a.completedRows*a.cols,values=a.values.slice();
          values.fill(NaN,end);
          let min=Infinity,max=-Infinity;
          for(let i=0;i<end;i++){min=Math.min(min,values[i]);max=Math.max(max,values[i])}
          out={...a,min,max,values};reported=a.completedRows;last=performance.now();
        }
      }catch(e){close();fail(e);return}
      if(!done)later();
      else close();
      if(out)send(out,done);
    }
    if(queue)queue.port1.onmessage=tick;
    later();
    return close;
  }
  function workerLoop(create,schedule){
    const tasks=new Map();
    self.onmessage=({data})=>{
      const {id,q}=data;
      if(!q){tasks.get(id)?.();tasks.delete(id);return}
      const stop=schedule(create,q,12,(result,done)=>{
        if(done)tasks.delete(id);
        self.postMessage({id,result,done},[result.values.buffer]);
      },e=>{
        tasks.delete(id);
        self.postMessage({id,error:String(e.message||e)});
      });
      tasks.set(id,stop);
    };
  }
  // One reusable local worker. It receives only dimensions, one SPL
  // sample and source settings, not the project, UI state or callbacks.
  let worker=null,unsupported=false,sequence=0;
  const pending=new Map();
  function unavailable(){
    unsupported=true;
    if(worker)worker.terminate();
    worker=null;
    const jobs=Array.from(pending.values());pending.clear();
    for(const job of jobs)job.fallback();
  }
  function getWorker(){
    if(worker||unsupported||typeof Worker==='undefined'||typeof Blob==='undefined')return worker;
    try{
      const code="'use strict';("+workerLoop.toString()+")(("+factory.toString()+")(),"+schedule.toString()+");";
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
      worker.onmessage=({data})=>{
        const job=pending.get(data.id);
        if(!job)return;
        if(data.error)job.fail(new Error(data.error));
        else job.send(data.result,data.done);
      };
      worker.onerror=e=>{e.preventDefault?.();unavailable()};
      worker.onmessageerror=unavailable;
    }catch{unavailable()}
    return worker;
  }
  function start(r,p,o={}){
    const id=++sequence;
    let stopped=false,stop=null,q;
    function cancel(){
      if(stopped)return;
      stopped=true;
      if(pending.delete(id)&&worker)worker.postMessage({id});
      if(stop)stop();
    }
    function send(data,done){
      if(stopped)return;
      if(done){stopped=true;pending.delete(id);o.onDone?.(data)}
      else o.onProgress?.(data);
    }
    function fail(error){
      if(stopped)return;
      stopped=true;pending.delete(id);
      if(o.onError)o.onError(error);
      else console.error(error);
    }
    function fallback(){
      if(!stopped)stop=schedule(create,q,4,send,fail);
    }
    try{q=request(r,p,o)}
    catch(e){
      if(!o.onError)throw e;
      const timer=setTimeout(()=>fail(e),0);
      stop=()=>clearTimeout(timer);
      return {cancel};
    }
    const thread=getWorker();
    if(thread){
      pending.set(id,{send,fail,fallback});
      try{thread.postMessage({id,q})}catch{unavailable()}
    }else fallback();
    return {cancel};
  }
  return {compute,start};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Field10;

;
/* RIS BoxLab. Rectangular rigid-room eigenmodes and diffuse-field estimates.
   Coordinates in metres as in Room9 (left/front/floor origin). Positive
   jωt phasors. Shapes have unit peak pressure, NOT unit volume norm.
   Modal coupling factors are dimensionless. They are not absolute SPL,
   a lossy Green function, or extra paths to add to the image model.

   Rigid-wall modes and source/receiver projection:
   https://symphony.arch.rpi.edu/~xiangn/Teach/AAAessentialMethodsModes.pdf
   https://www.comsol.com/blogs/modeling-room-acoustics-using-a-hybrid-approach/
   Eyring, area weighting and critical distance (Q=1):
   https://github.com/python-acoustics/python-acoustics/blob/master/acoustics/room.py
   https://scholar.tecnico.ulisboa.pt/api/records/77d1afd5-df31-4978-bd19-e1406abc7d66/file/d750cb675a1e54a81eff7867f0c9bb71e5b6406284df9795d21baf288fa80e13.pdf
   Bandwidth and Schroeder estimates:
   https://downloads.bbc.co.uk/rd/pubs/reports/1992-08.pdf
   https://link.springer.com/chapter/10.1007/978-3-030-44787-8_13
*/
