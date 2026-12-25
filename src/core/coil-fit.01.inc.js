const CoilFit=(()=>{
  'use strict';
  const tau=2*Math.PI;
  const positive=x=>Number.isFinite(x)&&x>0;

  // Return only the additional electrical impedance. Neither the DC
  // resistance nor motional impedance is included in this hot path.
  function at(model,omega){
    const bs=model?.branches;
    if(!Number.isFinite(omega)||omega===0||!Array.isArray(bs)||!bs.length||bs.length>2)return [0,0];
    let real=0,imag=0;
    for(let i=0;i<bs.length;i++){
      const b=bs[i];
      if(!b||!positive(b.r)||!positive(b.l))return [0,0];
      const k=omega*(b.l*.001/b.r);
      if(Math.abs(k)<=1){
        const x=b.r*k/(1+k*k);
        real+=x*k;imag+=x;
      }else{
        const t=1/k,r=b.r/(1+t*t);
        real+=r;imag+=r*t;
      }
    }
    return Number.isFinite(real)&&Number.isFinite(imag)?[real,imag]:[0,0];
  }

  // Free-air equivalent circuit and d|Z|/d(log f). For a parallel RL
  // section with k=f/fc, Z=R*(k²+jk)/(1+k²).
  function sample(p,bs,f){
    const ratio=f/p.fs,u=p.qms*(ratio-1/ratio),du=p.qms*(ratio+1/ratio);
    const m=p.re*p.qms/p.qes/(1+u*u);
    let r=p.re+m,x=-m*u,dr=-2*m*u*du/(1+u*u),dx=-dr*u-m*du,le=0;
    for(const b of bs){
      const k=tau*f*.001*b.l/b.r,a=1/(1+k*k);
      const bx=b.r*k*a,br=bx*k;
      r+=br;x+=bx;
      dr+=2*br*a;dx+=bx*(2*a-1);
      le+=b.l*a;
    }
    const z=Math.hypot(r,x);
    return {z,slope:(r*dr+x*dx)/z,le,r,x};
  }

  // Damped Gauss-Newton in logarithmic component values preserves passivity.
  // Solve the 4x4 normal equations with a positive diagonal and pivoting.
  function step(J,y,lambda){
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
    const A=J.map((a,i)=>{
      const row=J.map(b=>dot(a,b));
      row[i]+=lambda*(row[i]+1e-8);
      row.push(-dot(a,y));
      return row;
    });
    for(let i=0;i<4;i++){
      let k=i;
      for(let j=i+1;j<4;j++)if(Math.abs(A[j][i])>Math.abs(A[k][i]))k=j;
      [A[i],A[k]]=[A[k],A[i]];
      const pivot=A[i][i];
      if(!Number.isFinite(pivot)||Math.abs(pivot)<1e-25)return null;
      for(let j=i;j<5;j++)A[i][j]/=pivot;
      for(let r=0;r<4;r++)if(r!==i){
        const m=A[r][i];
        for(let j=i;j<5;j++)A[r][j]-=m*A[i][j];
      }
    }
    return A.map(row=>row[4]);
  }

  function solve(p,initial){
    // A pole far below the sweep becomes indistinguishable from extra Re.
    // Far above it, the section behaves like a plain series inductance.
    // Bound these unidentifiable limits instead of returning gigantic parts.
    const lo=[Math.log(p.re*1e-6),Math.log(p.fs/20)];
    const hi=[Math.log(p.zmin*500),Math.log(p.f3z*50)];
    const clamp=(v,i)=>Math.min(hi[i%2],Math.max(lo[i%2],v));
    const decode=q=>[0,2].map(i=>{
      const r=Math.exp(q[i]),fc=Math.exp(q[i+1]);
      return {r,l:r*1000/(tau*fc)};
    });
    function residual(q){
      const bs=decode(q),a=sample(p,bs,p.fmin),b=sample(p,bs,p.f3z);
      return [a.z/p.zmin-1,a.slope/p.zmin,b.z/(p.zmin*Math.SQRT2)-1,b.le/p.le-1];
    }
    const norm=v=>v.reduce((sum,z)=>sum+z*z,0);
    let q=initial.map(Math.log).map(clamp),y=residual(q),score=norm(y),lambda=1e-3;
    for(let it=0;it<55&&score>1e-25;it++){
      const J=q.map((v,i)=>{
        const plus=q.slice(),minus=q.slice();
        plus[i]+=1e-5;minus[i]-=1e-5;
        const a=residual(plus),b=residual(minus);
        return a.map((n,k)=>(n-b[k])/2e-5);
      });
      const change=step(J,y,lambda);
      if(!change||norm(change)<1e-24)break;
      const limit=Math.max(1,...change.map(v=>Math.abs(v)/1.5));
      const next=q.map((v,i)=>clamp(v+change[i]/limit,i));
      const r=residual(next),s=norm(r);
      if(s<score){
        q=next;y=r;score=s;lambda=Math.max(1e-13,lambda*.25);
      }else if((lambda*=8)>1e10)break;
    }
    if(!Number.isFinite(score))return null;
    return decode(q).sort((a,b)=>b.r/b.l-a.r/a.l);
  }

  function root(fn,lo,hi){
    for(let i=0;i<48;i++){
      const mid=(lo+hi)*.5;
      if(fn(mid)<0)lo=mid;else hi=mid;
    }
    return (lo+hi)*.5;
  }

  // Re-measure the solved circuit. Look for an actual peak followed by
  // the first minimum and then the first upward crossing on that branch.
  function measure(p,bs){
    const calc=f=>sample(p,bs,f);
    let prev=p.fs/2,s=calc(prev),rising=s.slope>0,peak=false,fmin=0;
    const k=2**(1/32);
    for(let i=-31;i<1024;i++){
      const f=p.fs*2**(i/32);
      if(f>2*p.f3z)break;
      const a=calc(f);
      if(!Number.isFinite(a.slope))return null;
      if(rising&&s.slope>0&&a.slope<=0)peak=true;
      if(peak&&s.slope<0&&a.slope>=0){
        fmin=root(g=>calc(g).slope,prev,f);break;
      }
      if(a.slope>0)rising=true;
      prev=f;s=a;
    }
    if(!(fmin>p.fs))return null;
    const zmin=calc(fmin).z,target=Math.SQRT2*zmin;
    for(let f=fmin;f<=2*p.f3z;f*=k){
      const high=calc(f*k);
      if(!(high.slope>0))return null;
      if(high.z>=target){
        const f3z=root(g=>calc(g).z-target,f,f*k),le=calc(f3z).le;
        return {branches:bs,zmin,fmin,f3z,le};
      }
    }
    return null;
  }

  function fit(p){
    if(!p||typeof p!=='object')return null;
    const {re,fs,qes,qms,le,zmin,fmin,f3z}=p;
    const data=[re,fs,qes,qms,le,zmin,fmin,f3z];
    if(!data.every(x=>positive(x)&&x>=1e-8&&x<=1e8)||
       !(fs<fmin&&fmin<f3z&&re<zmin)||f3z/fs>1e7)return null;

    // At f3 each RL section has Radd/Xadd = k. Its share of the
    // blocked reactance is a weight. Matching their weighted mean gives
    // starting values already satisfying both high-frequency constraints.
    const unloaded=sample(p,[],f3z),X=tau*f3z*le*.001;
    const real2=2*zmin*zmin-(X+unloaded.x)**2;
    const loss=Math.sqrt(Math.max(0,real2))-unloaded.r;
    const mean=Math.max(1e-4,loss/X>0?loss/X:.15);
    const section=(k,w)=>{
      const l=le*w*(1+k*k);
      return [tau*f3z*.001*l/k,f3z/k];
    };
    let best=null,bestScore=Infinity;
    for(const [a,b] of [[.9,f3z/fs],[.45,3*mean],[.1,1.4*mean],[.8,5*mean],
                         [.02,f3z/fmin],[.97,4*f3z/fs],[.6,1.35*mean],[.2,12*mean]]){
      const k0=a*mean,k1=Math.max(1.05*mean,b),w=(mean-k0)/(k1-k0);
      const bs=solve(p,[...section(k0,1-w),...section(k1,w)]);
      if(!bs||!bs.every(b=>positive(b.r)&&positive(b.l)))continue;
      const result=measure(p,bs);
      if(!result)continue;
      let score=0,worst=0;
      const residuals={};
      for(const field of ['zmin','fmin','f3z','le']){
        residuals[field]=result[field]-p[field];
        const error=Math.abs(residuals[field]/p[field]);
        score+=error*error;
        worst=Math.max(worst,error);
      }
      // Same per-landmark acceptance criterion as the project editor.
      if(worst<=.05&&score<bestScore){
        best={...result,residuals};bestScore=score;
        if(score<1e-21)break;
      }
    }
    return best;
  }
  return {fit,at};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CoilFit;

;
// Individual small-signal driver. SI internally, conventional REW units at the interface.
