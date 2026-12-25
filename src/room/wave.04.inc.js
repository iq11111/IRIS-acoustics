    }
    return {rows,field,peaks,grid,warnings,rt60,limitHz,speed:c,weights,distances,
      powerRatio:room.equalPower?1:power,volume:grid.volume};
  }
  // Block polynomial subspace iteration (CheFSI) keeps whole degenerate
  // eigenspaces. It does not infer a mode by picking a driven SPL maximum.
  // https://s2.smu.edu/yzhou/publications/CheFSI.pdf
  function eigen(g){
    const {w,d,c,z,quality,cols,rowsN,limitHz,warnings,nx,ny,nz,dx,dy,dz,size,sx,sz,
      cells:n,A,cx,cy,cz,mask,inside,height,position,listenerPoint,sources,drive,weights}=g;
    if(n<15||n>35000)throw new RangeError('Для расчёта мод нужно от 15 до 35 000 воздушных ячеек. Измените шаг.');
    const m=Math.min(18,n-1),volume=n*dx*dy*dz;
    const compact=new Int32Array(size).fill(-1);
    let count=0;
    for(let i=0;i<size;i++)if(mask[i])compact[i]=count++;
    const link=step=>{
      const a=new Int32Array(n);
      for(let i=0;i<size;i++)if(mask[i])a[compact[i]]=mask[i+step]?compact[i+step]:compact[i];
      return a;
    };
    const x0=link(-1),x1=link(1),y0=link(-sx),y1=link(sx),z0=link(-sz),z1=link(sz);
    // M = L/(2A) = I - N/2, spectrum in [0,2]. Evaluate
    // out = alpha*q + beta*N*q + gamma*out on packed air cells only.
    function stencil(out,q,alpha,beta,gamma){
      for(let j=0;j<n;j++)
        out[j]=alpha*q[j]+beta*(cx*(q[x0[j]]+q[x1[j]])+
          cy*(q[y0[j]]+q[y1[j]])+cz*(q[z0[j]]+q[z1[j]]))+gamma*out[j];
    }
    const block=len=>Array.from({length:m},()=>new Float64Array(len));
    const Q=block(n),MQ=block(n),small=block(m),V=block(m);
    let seed=1831565813;
    for(const q of Q)for(let i=0;i<n;i++){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      q[i]=seed/2147483648;
    }
    function dot(a,b){
      let sum=0;
      for(let i=0;i<n;i++)sum+=a[i]*b[i];
      return sum;
    }
    // Exclude the zero-frequency constant. Two sweeps of modified
    // Gram-Schmidt reduce loss of orthogonality in tight clusters.
    function orthogonalize(){
      for(let j=0;j<m;j++){
        const a=Q[j];
        for(let pass=0;pass<2;pass++){
          let mean=0;
          for(let i=0;i<n;i++)mean+=a[i];
          mean/=n;
          for(let i=0;i<n;i++)a[i]-=mean;
          for(let k=0;k<j;k++){
            const b=Q[k],r=dot(a,b);
            for(let i=0;i<n;i++)a[i]-=r*b[i];
          }
        }
        const norm=Math.sqrt(dot(a,a));
        if(!(norm>1e-14))throw new RangeError('Потеря независимости мод. Измените шаг сетки.');
        for(let i=0;i<n;i++)a[i]/=norm;
      }
    }
    // Orthogonal Jacobi rotations on the small real symmetric Ritz matrix.
    function ritz(){
      for(let i=0;i<m;i++){
        stencil(MQ[i],Q[i],1,-.5,0);
        V[i].fill(0);V[i][i]=1;
        for(let j=0;j<=i;j++)small[j][i]=small[i][j]=dot(Q[j],MQ[i]);
      }
      for(let sweep=0;sweep<28;sweep++){
        let changed=false;
        for(let i=0;i<m;i++)for(let j=i+1;j<m;j++){
          const a=small[i],b=small[j],e=a[j];
          if(Math.abs(e)<1e-15)continue;
          changed=true;
          const y=(b[j]-a[i])/(2*e),t=(y<0?-1:1)/(Math.abs(y)+Math.hypot(1,y));
          const co=1/Math.sqrt(1+t*t),si=t*co;
          a[i]-=t*e;b[j]+=t*e;a[j]=b[i]=0;
          for(let k=0;k<m;k++){
            if(k!==i&&k!==j){
              const p=a[k],q=b[k];
              small[k][i]=a[k]=co*p-si*q;
              small[k][j]=b[k]=si*p+co*q;
            }
            const p=V[i][k],q=V[j][k];
            V[i][k]=co*p-si*q;V[j][k]=si*p+co*q;
          }
        }
        if(!changed)break;
      }
      return Array.from({length:m},(_,i)=>i).sort((a,b)=>small[a][a]-small[b][b]);
    }
    // Initial cutoff from the leading volume term in the eigenvalue count.
    // Adapt it to the largest Ritz value after each sweep. Map the unwanted
    // interval [cut,2] to [-1,1] and amplify low frequencies.
    let cut=Math.min(1,(6*Math.PI**2*m/volume)**(2/3)/(2*A));
    const trials=Array.from({length:11},()=>new Float64Array(n));
    const tolerance=quality?2e-8:2e-7;
    let iteration=0,state=[];
    for(;iteration<22;iteration++){
      const degree=Math.max(2,Math.min(96,Math.ceil(7/Math.acosh((2+cut)/(2-cut)))));
      for(let j=0;j<m;j++){
        let a=Q[j],b=MQ[j];
        stencil(b,a,cut/(2-cut),1/(2-cut),0);
        for(let k=2;k<=degree;k++){
          stencil(a,b,2*cut/(2-cut),2/(2-cut),-1);
          const tmp=a;a=b;b=tmp;
        }
        Q[j]=b;MQ[j]=a;
      }
      orthogonalize();
      const order=ritz(),last=order[m-1];
      cut=Math.min(1.35,Math.max(1e-6,small[last][last]));
      state=trials.map((q,r)=>{
        const id=order[r],lambda=small[id][id],v=V[id];
        q.fill(0);
        for(let j=0;j<m;j++){
          const a=v[j],b=Q[j];
          for(let i=0;i<n;i++)q[i]+=a*b[i];
        }
        // Independent, fresh application of M. Measure ||Mq-lambda*q||/lambda.
        const tmp=MQ[0];
        stencil(tmp,q,1-lambda,-.5,0);
        const residual=lambda>0?Math.sqrt(dot(tmp,tmp))/lambda:Infinity;
        return {q,lambda,residual};
      });
      if(state.every(a=>a.residual<=tolerance))break;
    }
    const grid={nx,ny,nz,dx,dy,dz,step:Math.max(dx,dy,dz),cells:n,volume,
      iterations:Math.min(22,iteration+1)};
    const matches=(a,b)=>Math.abs(a.lambda-b.lambda)<=2e-6*Math.max(a.lambda,b.lambda);
    let end=0;
    while(end<8){
      let j=end+1;
      while(j<state.length&&matches(state[end],state[j]))j++;
      if(j>=state.length||!state.slice(end,j+1).every(a=>a.residual<=tolerance)){
        warnings.push('Часть мод пропущена. Не удалось отделить группу частот или получить малую невязку.');
        break;
      }
      for(let i=end;i<j;i++)state[i].multiplicity=j-end;
      end=j;
    }
    if(!end)throw new RangeError('Не удалось выделить собственные моды. Измените шаг сетки.');
    const pixels=new Array(cols*rowsN);
    for(let j=0;j<rowsN;j++)for(let i=0;i<cols;i++){
      const x=w*i/(cols-1),y=d*j/(rowsN-1);
      if(inside(x,y)&&z<=height(x,y)+1e-9)pixels[j*cols+i]=position({x,y,z});
    }
    const modes=state.slice(0,end).map(({q,lambda,residual,multiplicity})=>{
      const f=c*Math.sqrt(lambda*2*A)/(2*Math.PI);
      let ref=0;
      for(const value of q)if(Math.abs(value)>Math.abs(ref))ref=value;
      function read(point){
        let s=0;
        for(let i=0;i<point.ix.length;i++)s+=point.wt[i]*q[compact[point.ix[i]]];
        return s/ref;
      }
      const listenerSigned=read(listenerPoint),listener=Math.abs(listenerSigned);
      let re=0,im=0,weight=0;
      for(const src of sources){
        const [x,y]=drive(src,f),v=read(src.point);
        re+=v*x;im+=v*y;weight+=weights[src.index];
      }
      const coupling=weight?Math.min(1,Math.hypot(re,im)/weight):0;
      const values=new Float64Array(pixels.length).fill(NaN),signed=values.slice();
      let min=Infinity,max=-Infinity;
      for(let i=0;i<pixels.length;i++)if(pixels[i]){
        signed[i]=read(pixels[i]);
        values[i]=20*Math.log10(Math.max(1e-12,Math.abs(signed[i])));
        min=Math.min(min,values[i]);max=Math.max(max,values[i]);
      }
      if(!Number.isFinite(min))min=max=null;
      const field={cols,rows:rowsN,nx:cols,ny:rowsN,f,z,values,signed,min,max,unit:'дБ'};
      return {f,field,coupling,listener,listenerSigned,residual,multiplicity};
    });
    if(modes.some(m=>m.multiplicity>1))warnings.push('У кратной частоты возможны разные сочетания собственных форм. Связь каждой формы с источником зависит от базиса.');
    if(modes.some(m=>m.f>limitHz))warnings.push('Часть мод выше предела сетки. Проверьте их на более мелкой сетке.');
    if(!sources.length)warnings.push('Все источники выключены. Показаны свободные моды комнаты.');
    return {modes,grid,limitHz,warnings,volume};
  }
  return {solve,modes};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=RoomWave14;
