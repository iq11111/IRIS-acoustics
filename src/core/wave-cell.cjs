// SPDX-License-Identifier: AGPL-3.0-only
// The same stepped-line propagation and piston quadrature as the original
// simulateLine. Independent of project/UI data, also embedded in trunk search.
const WaveCellSI=(()=>{
  'use strict';
  const pi=Math.PI;
  function piston(A2,lateral,z,dist,rho,c,quadrature) {
    const a=Math.sqrt(A2/pi), range0=Math.hypot(lateral,z);
    // Composite Gauss-Legendre on [0,1] for the radiation integrals only.
    const nodes=[.033765242898424,.169395306766868,.380690406958402,
                 .619309593041598,.830604693233132,.966234757101576];
    const weights=[.085662246189585,.180380786524069,.233956967286346,
                   .233956967286346,.180380786524069,.085662246189585];
    // The v29 adapter keeps its established quadrature and order. The SI
    // profile resolves the angular boundary layer at a grazing projection
    // by dyadic refinement on the geometric distance to the rim.
    const refined=quadrature==='edge-refined-gl6';
    function sample(panels){
      const rad=[],fieldPts=[];
      function ring(theta,weight){
        if(lateral===0)return;
        const tail=2*Math.sin(theta/2)**2;
        const offset=refined?(lateral-a)+a*tail:lateral-a*Math.cos(theta);
        const alpha=Math.atan2(a*Math.sin(theta),offset);
        const range=refined?Math.hypot(z,lateral-a,Math.sqrt(2*lateral*a*tail)):
          Math.sqrt(range0*range0+a*a-2*lateral*a*Math.cos(theta));
        fieldPts.push([range-dist,2*weight*alpha*lateral*Math.sin(theta)/(a*range)]);
      }
      for(let j=0;j<panels;j++)for(let i=0;i<6;i++){
        const theta=pi*(j+nodes[i])/panels,weight=weights[i]/panels;
        // R+jX = 1-J1(2ka)/ka + j H1(2ka)/ka via integral forms.
        rad.push([2*a*Math.sin(theta/2),2*weight*Math.cos(theta/2)**2]);
        if(!refined||j>0)ring(theta,weight);
      }
      if(refined&&lateral>0){
        let hi=1/panels;
        const edge=Math.max(Math.abs(lateral-a)/a,Number.EPSILON)/(2*pi);
        while(hi>0){
          const lo=hi<=edge?0:hi/2;
          for(let i=0;i<6;i++)ring(pi*(lo+nodes[i]*(hi-lo)),weights[i]*(hi-lo));
          hi=lo;
        }
      }
      return {rad,fieldPts};
    }
    let count=refined?16:Math.min(96,4+Math.ceil(1000*a/c)),samples=sample(count);
    function at(k){
      // Local to this piston; no frequency-grid-dependent accuracy.
      if(refined){
        const n=Math.max(16,Math.ceil(2*k*a));
        if(n!==count){count=n;samples=sample(count)}
      }
      return samples;
    }
    const inner=Math.max(a-lateral,0), axial=Math.abs(z);
    const span=inner>0?inner*inner/(Math.hypot(axial,inner)+axial):0;
    function radiation(k) {
      const {rad}=at(k);
      let rr=0,xx=0;
      for(let n=0;n<rad.length;n++) {
        const phase=k*rad[n][0];
        rr+=rad[n][1]*2*Math.sin(phase/2)**2;
        xx+=rad[n][1]*Math.sin(phase);
      }
      return [rho*c*rr/A2,rho*c*xx/A2];
    }
    function pressureKernel(k) {
      // All rings inside the aperture, including the on-axis case: analytic.
      const {fieldPts}=at(k);
      const u=k*span/2, level=2*span/(a*a)*(u?Math.sin(u)/u:1);
      const phase=k*(axial-dist)+u;
      let x=level*Math.cos(phase), y=-level*Math.sin(phase);
      for(let n=0;n<fieldPts.length;n++) {
        const phase=k*fieldPts[n][0];
        x+=fieldPts[n][1]*Math.cos(phase);
        y-=fieldPts[n][1]*Math.sin(phase);
      }
      return [x,y];
    }
    return {radiation,pressureKernel,r:range0};
  }
  // [P,U] at a segment input = [cosh, Z sinh; sinh/Z, cosh] [P,U]out.
  // Loss is a user-specified empirical one-way attenuation; no dispersion.
  function propagate(list,P,U,alpha,k,ops,trace=null,weights=null,derive=false) {
    const {sum,mul,div}=ops;
    let dP=[0,0],dU=[0,0];
    for(let i=0;i<list.length;i++) {
      const [l,Z]=list[i],loss=list[i][2]===-1?0:alpha;
      const ch=Math.cosh(loss*l), sh=Math.sinh(loss*l);
      const co=Math.cos(k*l), si=Math.sin(k*l);
      const A=[ch*co,sh*si], B=[sh*co,ch*si];
      if(derive){
        // Analytic k derivative for a lossless removable 0/0. It cannot
        // regularise an excited pole, which has no finite forced solution.
        const dA=[-l*B[1],l*B[0]],dB=[-l*A[1],l*A[0]];
        const v=sum(mul(dB,U),mul(B,dU)),w=sum(mul(dB,P),mul(B,dP));
        dP=sum(sum(mul(dA,P),mul(A,dP)),[Z*v[0],Z*v[1]]);
        dU=sum(sum(mul(dA,U),mul(A,dU)),[w[0]/Z,w[1]/Z]);
      }
      if(weights) {
        const {means,segments}=weights;
        // Exact mean of p(s)=P*cosh(λs)+Z*U*sinh(λs). Integrate each side
        // of a split segment separately; its weight is its length fraction.
        const j=list[i][2], q=[loss*l,k*l], meanA=div(B,q);
        const meanB=Math.abs(q[0])+Math.abs(q[1])<1e-5?
          mul([.5,0],q):div([A[0]-1,A[1]],q);
        const avg=sum(mul(meanA,P),mul(mul([Z,0],meanB),U));
        means.push([j,mul([1000*l/segments[j].len,0],avg)]);
      }
      const next=sum(mul(A,P),mul([Z*B[0],Z*B[1]],U));
      const nextU=sum(mul(A,U),mul([B[0]/Z,B[1]/Z],P));
      if(trace)trace.push({part:list[i],P,U,next,nextU});
      P=next;U=nextU;
    }
    return derive?[P,U,dP,dU]:[P,U];
  }

  return Object.freeze({piston,propagate});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=WaveCellSI;
