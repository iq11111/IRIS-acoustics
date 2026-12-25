
;
// Symmetric definite pencil K v = lambda M v. Dense row-major input,
// lambda in rad^2/s^2. No dependencies or destructive changes to inputs.
const Eigen13=(()=>{
  'use strict';
  const F=Float64Array, eps=Number.EPSILON;

  // Diagonal equilibration separates the units of different coordinates
  // (e.g. rotations vs translations) before taking the Cholesky factor.
  // D M D = L L^T. The leading zero prefix in each lower row is also
  // zero in L, so block diagonal and banded masses need no special API.
  function reduceMass(K,M,n){
    const L=new F(n*n), A=new F(n*n), D=new F(n), first=new Int32Array(n);
    for(let i=0;i<n;i++){
      const ii=i*n+i;
      if(!(M[ii]>0))throw new RangeError('Mass matrix is not positive definite');
      D[i]=1/Math.sqrt(M[ii]);
      let start=0;
      while(start<i&&M[i*n+start]===0)start++;
      first[i]=start;
    }
    for(let i=0;i<n;i++){
      const row=i*n, di=D[i];
      for(let j=first[i];j<=i;j++){
        const col=j*n;
        // Compensate the dot product, particularly at small pivots.
        let sum=0,err=0;
        for(let k=Math.max(first[i],first[j]);k<j;k++){
          const term=L[row+k]*L[col+k]-err, next=sum+term;
          err=(next-sum)-term;
          sum=next;
        }
        const t=M[row+j]*di*D[j]-sum;
        if(i===j){
          if(!(t>0))throw new RangeError('Mass matrix is not positive definite');
          L[row+j]=Math.sqrt(t);
        }else L[row+j]=t/L[col+j];
      }
      for(let j=0;j<=i;j++)A[row+j]=A[j*n+i]=K[row+j]*di*D[j];
    }
    // A <- inv(L) (D K D) inv(L)^T. Only its upper triangle is needed.
    for(let i=0;i<n;i++){
      const row=i*n;
      for(let j=first[i];j<i;j++){
        const lij=L[row+j];
        if(lij===0)continue;
        const col=j*n;
        for(let k=0;k<n;k++)A[row+k]-=lij*A[col+k];
      }
      const inv=1/L[row+i];
      for(let k=0;k<n;k++)A[row+k]*=inv;
    }
    let peak=0;
    for(let i=0;i<n;i++){
      const row=i*n;
      // The forward solve needs the earlier entries of this row too.
      for(let j=0;j<n;j++){
        const col=j*n;
        let dot=0;
        for(let k=first[j];k<j;k++)dot+=L[col+k]*A[row+k];
        const t=(A[row+j]-dot)/L[col+j];
        A[row+j]=t;
        if(j>=i)peak=Math.max(peak,Math.abs(t));
      }
    }
    if(!Number.isFinite(peak))throw new RangeError('Non-finite reduced stiffness');
    // Keep squared norms in the safe range. Power-of-two scaling is exact.
    const scale=peak?2**Math.max(-1022,Math.min(1023,Math.floor(Math.log2(peak)))):1;
    if(scale!==1)for(let i=0;i<n;i++)for(let j=i;j<n;j++)A[i*n+j]/=scale;
    return {L,A,D,first,scale};
  }

  // Householder similarity. Store each reflector in the unused part of
  // the current row. A symmetric rank-two update touches only half of A.
  function tridiagonal(A,n){
    const d=new F(n),e=new F(n),w=new F(n);
    for(let k=0;k<n;k++){
      const row=k*n, s=k+1;
      d[k]=A[row+k];
      if(s>=n)break;
      const x=A[row+s];
      let tail=0;
      for(let i=s+1;i<n;i++)tail+=A[row+i]*A[row+i];
      if(!tail){
        e[k]=x;
        A[row+s]=0;
        continue;
      }
      const h=(x<0?1:-1)*Math.sqrt(x*x+tail);
      e[k]=h;
      const inv=1/Math.sqrt(2*h*(h-x));
      A[row+s]=x-h;
      for(let i=s;i<n;i++)A[row+i]*=inv;
      // H = I - 2 v v^T. w = 2(A v - v (v^T A v)).
      w.fill(0,s);
      let projection=0;
      for(let i=s;i<n;i++){
        const base=i*n, vi=A[row+i];
        let t=w[i]+A[base+i]*vi;
        for(let j=i+1;j<n;j++){
          const a=A[base+j];
          t+=a*A[row+j];
          w[j]+=a*vi;
        }
        w[i]=2*t;
        projection+=vi*w[i];
      }
      for(let i=s;i<n;i++)w[i]-=projection*A[row+i];
      for(let i=s;i<n;i++){
        const base=i*n,vi=A[row+i],wi=w[i];
        for(let j=i;j<n;j++)A[base+j]-=vi*w[j]+wi*A[row+j];
      }
    }
    return {d,e};
  }

  // Implicit shifted QL. Keep the Givens rotations in sweep order rather
  // than accumulating a dense eigenbasis during the iteration. Backward
  // replay then recovers just the columns requested by the caller.
  function ql(d,e,n){
    const sweeps=[];
    for(let left=0;left<n;left++){
      let attempts=0;
      for(;;){
        let right=left;
        while(right+1<n&&Math.abs(e[right])>eps*(Math.abs(d[right])+Math.abs(d[right+1])))right++;
        e[right]=0;
        if(right===left)break;
        if(++attempts>96)throw new RangeError('Symmetric QL iteration failed to converge');
        // Wilkinson shift, expressed without subtracting nearly equal roots.
        const delta=.5*(d[left+1]-d[left]);
        const off=e[left], denom=Math.abs(delta)+Math.hypot(delta,off);
        let g=(d[right]-d[left])+(delta<0?-off:off)*(off/denom);
        const cs=new F(2*(right-left));
        let c=1,s=1,change=0,split=false,first=left;
        for(let i=right-1;i>=left;i--){
          const f=s*e[i], b=c*e[i];
          const r=Math.hypot(f,g);
          e[i+1]=r;
          if(r===0){
            d[i+1]-=change;
            first=i+1;
            split=true;
            break;
          }
          c=g/r; s=f/r;
          const slot=2*(right-1-i);
          cs[slot]=c; cs[slot+1]=s;
          const y=d[i+1]-change;
          const mix=(d[i]-y)*s+2*c*b;
          change=s*mix;
          d[i+1]=y+change;
          g=c*mix-b;
        }
        if(!split){d[left]-=change; e[left]=g;}
        e[right]=0;
        sweeps.push({first,right,cs});
      }
    }
    return sweeps;
  }

  function recover({A,D,L,first},n,sweeps,indices){
    const count=indices.length;
    if(!count)return [];
    const V=new F(n*count), work=new F(count);
    for(let j=0;j<count;j++)V[indices[j]*count+j]=1;
    // Rotate rows. Modes are contiguous in memory to keep the inner
    // loops cache friendly even if the whole spectrum was requested.
    for(let t=sweeps.length-1;t>=0;t--){
      const {first:start,right,cs}=sweeps[t];
      for(let i=start;i<right;i++){
        const slot=2*(right-1-i), c=cs[slot], s=cs[slot+1];
        const a=i*count,b=a+count;
        for(let j=0;j<count;j++){
          const x=V[a+j],y=V[b+j];
          V[a+j]=c*x+s*y;
          V[b+j]=c*y-s*x;
        }
      }
    }
    for(let k=n-3;k>=0;k--){
      const row=k*n;
      if(!A[row+k+1])continue;
      work.fill(0);
      for(let i=k+1;i<n;i++){
        const vi=A[row+i],r=i*count;
        for(let j=0;j<count;j++)work[j]+=vi*V[r+j];
      }
      for(let i=k+1;i<n;i++){
        const vi=2*A[row+i],r=i*count;
        for(let j=0;j<count;j++)V[r+j]-=vi*work[j];
      }
    }
    // Back solve L^T Y = V. Accumulate ||V|| before overwriting it.
    work.fill(0);
    for(let i=0;i<n;i++)for(let j=0;j<count;j++)work[j]+=V[i*count+j]**2;
    for(let i=n-1;i>=0;i--){
      const row=i*n,base=i*count,inv=1/L[row+i];
      for(let j=0;j<count;j++)V[base+j]*=inv;
      for(let k=first[i];k<i;k++){
        const a=L[row+k];
        if(a===0)continue;
        const r=k*count;
        for(let j=0;j<count;j++)V[r+j]-=a*V[base+j];
      }
    }
    // Normalize v = D Y by ||L^T Y||, fixing the sign for stable display.
    const vectors=[];
    for(let j=0;j<count;j++){
      const v=new F(n), inv=1/Math.sqrt(work[j]);
      let largest=0;
      for(let i=0;i<n;i++){
        v[i]=D[i]*V[i*count+j]*inv;
        if(Math.abs(v[i])>Math.abs(largest))largest=v[i];
      }
      if(!(Math.abs(largest)>0&&Number.isFinite(largest)))throw new RangeError('Invalid eigenvector');
      if(largest<0)for(let i=0;i<n;i++)v[i]=-v[i];
      vectors.push(v);
    }
    return vectors;
  }

  // Low isolated eigenvalues can lose relative precision to roundoff
  // on the scale of the largest stiffness. Re-evaluate their Rayleigh
  // quotients on the original symmetric pencil with compensated sums.
  function quotient(v,K,M,n){
    let num=0,den=0,ne=0,de=0;
    for(let i=0;i<n;i++){
      const row=i*n,vi=v[i];
      for(let j=0;j<=i;j++){
        const w=(j===i?vi:2*vi)*v[j];
        const nk=K[row+j]*w-ne, nm=M[row+j]*w-de;
        const sn=num+nk,sd=den+nm;
        ne=(sn-num)-nk; de=(sd-den)-nm;
        num=sn; den=sd;
      }
    }
    return num/den;
  }

  function solve(K,M,maxHz=Infinity){
    const n=Math.sqrt(K?.length);
    const isF64=a=>ArrayBuffer.isView(a)&&Object.prototype.toString.call(a)==='[object Float64Array]';
    if(!(Number.isInteger(n)&&M?.length===n*n&&isF64(K)&&isF64(M)))
      throw new TypeError('Expected two square Float64Array matrices of equal size');
    if(!(typeof maxHz==='number'&&maxHz>=0))throw new RangeError('Expected nonnegative frequency limit');
    for(let i=0;i<K.length;i++)if(!Number.isFinite(K[i])||!Number.isFinite(M[i]))
      throw new RangeError('Invalid matrix entry');
    const pencil=reduceMass(K,M,n);
    const {d,e}=tridiagonal(pencil.A,n);
    const sweeps=ql(d,e,n);
    const limit=(2*Math.PI*maxHz)**2, indices=[];
    for(let i=0;i<n;i++){
      d[i]*=pencil.scale;
      if(!Number.isFinite(d[i]))throw new RangeError('Non-finite eigenvalue');
      if(d[i]<=limit+128*eps*pencil.scale)indices.push(i);
    }
    const candidate=recover(pencil,n,sweeps,indices);
    const order=[];
    for(let j=0;j<indices.length;j++){
      const i=indices[j];
      if(d[i]!==0&&Math.abs(d[i])<Math.sqrt(eps)*pencil.scale){
        const q=quotient(candidate[j],K,M,n);
        if(Number.isFinite(q)&&Math.abs(q-d[i])<=128*eps*pencil.scale)d[i]=q;
      }
      if(d[i]<=limit)order.push(j);
    }
    order.sort((i,j)=>d[indices[i]]-d[indices[j]]);
    const values=F.from(order,j=>d[indices[j]]);
    return {values,vectors:order.map(j=>candidate[j])};
  }
  return {solve};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Eigen13;
