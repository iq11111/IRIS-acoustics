// SPDX-License-Identifier: AGPL-3.0-only
// Thin Stokes layer, no jet, turbulence, bend or amplitude-dependent model.
// Dynamic density of a slit in the positive-j convention. Inputs in SI.
// See docs/PORT-ENDS.md and https://www.mdpi.com/1996-1944/18/1/54.
const BoundarySI=(()=>{
  'use strict';
  function wallCoefficient(rho,mu,perimeter,length,area,extra){
    return Math.sqrt(rho*mu/2)*(perimeter*length/(area*area)+extra);
  }
  function thickness(rho,mu,omega){return Math.sqrt(2*mu/(rho*omega))}
  // Fully developed oscillatory slit flow, exp(+i omega t). With half
  // gap b, z=(1+i)b/delta, density ratio = 1/(1-tanh(z)/z).
  // Return [real, -imaginary]. Series avoids cancellation as b tends to 0.
  function density(x){
    if(x<.01)return [1.2-8*x**4/7875,1.5/(x*x)+2*x*x/175];
    let re=1,im=0;
    if(x<20){
      const d=Math.cosh(2*x)+Math.cos(2*x);
      re=Math.sinh(2*x)/d;im=Math.sin(2*x)/d;
    }
    const a=1-(re+im)/(2*x), b=(re-im)/(2*x), den=a*a+b*b;
    return [a/den,b/den];
  }
  // SI volume-flow impedance in Pa s/m³. The flat land has two stationary
  // faces. Over the mouth only one side is solid, so use a symmetry plane
  // at the inlet (twice the full gap for the slit solution). This remains
  // an approximation where inflow turns and velocity is nonuniform.
  function impedance(gap,rho,omega,mu){
    if(!gap?.active)return {R:0,X:0};
    const d=gap.clearance, d0=gap.reference;
    const delta=thickness(rho,mu,omega);
    let R=0,X=0;
    function accumulate(J,n){
      const [a,b]=density(d/(n*delta)),[a0,b0]=density(d0/(n*delta));
      R+=rho*omega*J*(b/d-b0/d0);
      X+=rho*omega*J*(a/d-a0/d0);
    }
    accumulate(gap.landJ,2);
    accumulate(gap.turnJ,1);
    return {R:Math.max(0,R),X:Math.max(0,X)};
  }
  return Object.freeze({wallCoefficient,thickness,impedance});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=BoundarySI;
