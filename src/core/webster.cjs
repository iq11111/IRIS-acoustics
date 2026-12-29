// SPDX-License-Identifier: AGPL-3.0-only
// Exact 1D Webster propagator for a straight circular segment. The acoustic
// state is [p,U], positive U to the mouth. M takes the right state to the left.
// z=(alpha+j*k)*L. The regular solutions are entire functions of w^2, not
// of |w|. This matters below and at the exponential propagation threshold.
const WebsterSI=((math,base,ops,path)=>{
  'use strict';
  const {mul,sum,div,amp}=math,{scale,sub}=ops,{number,fail}=base;
  const one=()=>[1,0];
  function functions(w2){
    if(amp(w2)<=1){
      // F=sinh(w)/w, G=(cosh(w)-F)/w^2, C=cosh(w). No 0/0 at w=0.
      let F=one(),G=[1/3,0],t=one();
      for(let n=1;n<=11;n++){
        t=scale(mul(t,w2),1/(2*n*(2*n+1)));
        F=sum(F,t);
        G=sum(G,scale(t,1/(2*n+3)));
      }
      const d=mul(w2,G);
      return {C:sum(F,d),F,G,d};
    }
    // Re(sqrt(w2)) computed on the well-scaled branch; k,alpha >= 0.
    const [x,y]=w2,r=amp(w2);
    const u=x>=0?Math.sqrt((r+x)/2):y/(2*Math.sqrt((r-x)/2));
    const v=x>=0?y/(2*u):Math.sqrt((r-x)/2);
    const ch=Math.cosh(u),sh=Math.sinh(u),co=Math.cos(v),si=Math.sin(v);
    const C=[ch*co,sh*si],F=div([sh*co,ch*si],[u,v]),d=sub(C,F);
    return {C,F,G:div(d,w2),d};
  }
  function matrix(profile,S0,S1,L,rhoC,k,alpha=0){
    if(profile!=='cone'&&profile!=='exponential')fail('UNSUPPORTED_PROFILE','profile');
    number(S0,'S0',1e-10,1e4);number(S1,'S1',1e-10,1e4);
    if(Math.max(S0,S1)/Math.min(S0,S1)>1e6)fail('AREA_CONTRAST','geometry');
    number(L,'length_m',0,500);number(rhoC,'rhoC',1,1e5);
    number(k,'k',0,2000);number(alpha,'alpha',0,150);
    if(alpha*L>12)fail('EXCESS_ATTENUATION','loss');
    const e=profile==='exponential',u=path.logRadius(S0,S1),r=Math.sqrt(S1/S0);
    const z=[alpha*L,k*L],w2=mul(z,z);
    if(e)w2[0]+=u*u;
    const {C,F,G,d}=functions(w2);
    const Z=rhoC/Math.sqrt(S0*S1);
    const B=scale(mul(z,F),Z);
    // For a cone, g0*L=r-1 and g1*L=1-1/r with g=d(log r(x))/dx.
    // Combining the terms before division gives H proportional to z.
    const h=(r-1)**2/r;
    const H=scale(mul(z,e?F:sum(F,scale(G,h))),1/Z);
    let A,D;
    if(e){
      A=scale(sub(C,scale(F,u)),r);
      D=scale(sum(C,scale(F,u)),1/r);
      // Avoid cancellation of nearly equal cosh and sinh for high contrast.
      // Both identities follow from the unit Wronskian of the p,U system.
      if(u>1&&amp(D)>.25)A=div(sum(one(),mul(B,H)),D);
      if(u< -1&&amp(A)>.25)D=div(sum(one(),mul(B,H)),A);
    }else{
      A=sum(C,scale(d,r-1));D=sum(C,scale(d,1/r-1));
    }
    if(!amp(z)){A=one();D=one()}
    // Real-k derivatives at fixed attenuation for a removable source node.
    // dF/d(w²)=G/2, dC/d(w²)=F/2. At an ordinary pole these derivatives
    // must not be used to manufacture a finite solution.
    const dD=scale(mul([-z[1],z[0]],sum(F,scale(G,e?u:r-1))),L/r);
    const dB=mul([0,L*Z],sum(F,mul(mul(z,z),G)));
    return {A,B,H,D,dD,dB};
  }
  function span(g,x,y,rhoC,k,alpha){
    const S0=path.section(g,x).area_m2,S1=path.section(g,y).area_m2;
    return matrix(g.profile,S0,S1,y-x,rhoC,k,alpha);
  }
  function apply(M,p,u){
    return [sum(mul(M.A,p),mul(M.B,u)),sum(mul(M.H,p),mul(M.D,u))];
  }
  return Object.freeze({matrix,span,apply});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./acoustic-ops.cjs'):AcousticOpsSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/taper.cjs'):TaperGeometrySI);
if(typeof module!=='undefined'&&module.exports)module.exports=WebsterSI;
