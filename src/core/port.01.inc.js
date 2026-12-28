   Small signals, rigid parallel walls, no mean flow. The jet, separation,
   amplitude-dependent losses and higher modes are outside this model.
   The exit / turn geometry below is an energy estimate, not a measured
   universal end coefficient. The following references supply its ingredients:
     U = A*u, inertance rho*L/A for a compact duct
     https://animations.physics.unsw.edu.au/jw/compliance-inertance-impedance.htm
     Stinson slit dynamic density, equations (5a)-(5c), conjugated for +iwt
     https://www.mdpi.com/1996-1944/18/1/54
     Long wavelength and locally parallel wall assumptions
     https://doc.comsol.com/6.4/doc/com.comsol.help.aco/aco_ug_pressure.05.186.html
*/
const PortGap13=(()=>{
  'use strict';
  const pi=Math.PI, mu=1.81e-5, eps=1e-8;

  // Uniform normal inflow over the mouth, leaving via its exposed edges.
  // At distance x inward, the fraction still crossing a contour is the
  // remaining area / full area. Kinetic energy gives a dimensionless
  // J = integral (U(x)/U)^2 dx / perimeter(x), hence M = rho*J/gap.
  // For one edge it is H/(3W). For a disk U(r)/U=r²/R² gives 1/(8 pi).
  // For a freestanding rectangle the equal-normal-speed contour is an
  // approximation. Apply 8-point Gauss quadrature to the eroded rectangle.
  function turn(w,h,nx,ny){
    if(!nx)return h/(3*w*ny*ny);
    if(!ny)return w/(3*h*nx*nx);
    const full=w*h, half=.5*Math.min(w/nx,h/ny);
    let sum=0;
    for(const [u,weight] of [[.1834346424956498,.362683783378362],
      [.525532409916329,.3137066458778873],[.7966664774136267,.2223810344533745],
      [.9602898564975363,.1012285362903763]]){
      for(const sign of [-1,1]){
        const x=half*(1+sign*u), a=w-nx*x, b=h-ny*x;
        sum+=weight*(a*b/full)**2/(nx*b+ny*a);
      }
    }
    return half*sum;
  }

  // All lengths are mm, areas mm². The throat is total geometric area,
  // not a turbulent vena contracta. A fin ending level with a lip takes
  // up duct area but does not protrude across the free space above it.
  function geometry(p,g){
    if(!p.vent || !Number.isFinite(g.topGap) || !(g.a>0&&g.turnArea>0))return null;
    const slot=p.slot===true, floor=slot&&!!p.floor;
    const kind=g.bend?'elbow':floor?'floor':slot?'slot':'tube';
    const clearance=Math.abs(g.topGap)<=eps?0:g.topGap;
    let perimeter,land,turnJ,landJ,edges;
    if(!slot){
      perimeter=g.perimeters?.[0]??pi*p.pd;
      ({land,turnJ,landJ}=TubeSI.mouth(p.pd,g.u,perimeter,p.ph29??p.pd));
      edges=1;
    }else{
      // One long edge for a shelf. A separate rectangular duct can release
      // on up to four sides. A flush cabinet wall removes the matching edge.
      const count=(c,L,B)=>!Number.isFinite(c+L)?2:
        +(c-B/2>p.t+eps)+ +(c+B/2<L-p.t-eps);
      const nx=floor?0:g.wall22?1:count(g.px,p.w,g.u), ny=floor?1:g.wall22?0:count(g.py,p.h,g.v);
      edges=nx+ny;
      const acrossY=floor||(!g.wall22&&g.sw>=g.sh), lip=g.bevelInner;
      const w=g.sw+(acrossY?0:(g.wall22?1:2)*lip), h=g.sh+(acrossY?(floor?1:2)*lip:0);
      perimeter=nx*h+ny*w;
      // Approximate open slots as a uniform sheet. Long-side bevels are
      // already in the duct mass. Only the remaining flat rim forms a slit.
      const lipFraction=perimeter?(acrossY?ny*w:nx*h)/perimeter:0;
      land=p.t-lip*lipFraction;
      turnJ=perimeter?turn(w,h,nx,ny):0;
      // Offset contours extend each outer corner by a quarter circle.
      const growth=nx*ny*pi/2;
      landJ=!perimeter?0:growth?Math.log1p(growth*land/perimeter)/growth:land/perimeter;
    }
    return TubeSI.gap(kind,clearance,perimeter,g.turnArea,g.a,land,turnJ,landJ,edges,g.leff);
  }
  function impedance(gap,rho,omega){
    return BoundarySI.impedance(gap?.active?{...gap,clearance:gap.clearance*.001,reference:gap.reference*.001}:null,rho,omega,mu);
  }
  function circuit(gap,rho,baseMass,wallZ){
    if(!gap?.active)return wallZ;
    return omega=>{
      const z=wallZ?wallZ(omega):{R:0,X:omega*baseMass};
      const gapZ=impedance(gap,rho,omega);
      // A single outlet in series AFTER all parallel paths. Preserve
      // complex branch shares computed by the duct wall model.
      z.R+=gapZ.R;z.X+=gapZ.X;
      return z;
    };
  }

  // Inverse at fixed cabinet depth and prescribed net volume. Normal
  // lengths keep the existing analytical solution. For an obstructed
  // target, use the actual gap at each trial, not the current edit value.
  function solve(p,b,L,nominal,portGeometry){
    const gap=b.gap13;
    if(!gap)return nominal;
    if(!gap.perimeter||!(L>0&&Number.isFinite(L)))return NaN;
    const end=b.bend?b.localD+b.localH-3*p.t-p.sh:b.localD-p.t;
    const base=b.bend?b.localD+1:b.bell29?Bell29.minLength(p):p.t;
    if(!(end>base))return nominal;
    if(Number.isFinite(nominal)){
      const test=portGeometry({...p,pl:nominal}).gap13;
      if(!test||(!test.active&&!test.blocked&&!test.invalid))return nominal;
    }
    if(gap.active&&Math.abs(b.leff-L)<1e-12*L)return p.pl;
    const residual=pl=>{
      const g=portGeometry({...p,pl});
      return g.gap13?.blocked?Infinity:g.leff-L;
    };
    // The inner bevel may be length-limited at the shortest lengths.
    // Prefer the longest root (a full-profile outlet where possible).
    let hi=end,lo=Math.min(end,base+(b.bevelMaxOuter||0));
    if(lo===hi||residual(lo)>0){
      const step=(lo-base)/48;
      hi=lo;
      for(let i=1;i<=48;i++){
        lo=i===48?base:hi-step;
        if(residual(lo)<=0)break;
        hi=lo;
      }
      if(residual(lo)>0)return NaN;
    }
    for(let i=0;i<55;i++){
      const mid=(lo+hi)/2;
      if(residual(mid)>0)hi=mid;else lo=mid;
    }
    const x=(lo+hi)/2;
    return Math.abs(residual(x))<=1e-7*L?x:NaN;
  }
  return {geometry,impedance,circuit,solve};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PortGap13;

;
/* RIS Box — linear small-signal model. SI internally, positive j*w convention.
