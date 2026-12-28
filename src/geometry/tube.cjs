// SPDX-License-Identifier: AGPL-3.0-only
// Single straight tube. The annular rim and its end correction are separate.
// Internal units of measure() are exclusively SI.
const TubeSI=(()=>{
  'use strict';
  const pi=Math.PI;
  // Homogeneous quantities. Used with metres in the SI solver and millimetres
  // on the v29 geometry boundary. Area and length must use the same unit.
  function gap(kind,clearance,perimeter,turnArea,a,land,turnJ,landJ,edges,leff){
    const rawArea=Math.max(0,clearance)*perimeter;
    // Decimal editor coordinates may introduce cancellation error when
    // subtracting two large depths at the equal-area crossover.
    const area=Math.abs(rawArea-turnArea)<1e-12*turnArea?turnArea:rawArea;
    const ratio=area/turnArea, reference=perimeter?turnArea/perimeter:null;
    const invalid=clearance<0, blocked=!invalid&&area===0;
    const active=!blocked&&!invalid&&ratio<1;
    // The existing end correction already includes the free outlet's
    // entrained air. Add only the *increase* from equal-area clearance g0.
    // The crossover at P*g0=A is a geometric matching assumption.
    const extra=invalid||blocked?null:active?
      a*(turnJ+landJ)*(1/clearance-1/reference):0;
    return {kind,clearance,area,perimeter,edges,reference,ratio,active,blocked,invalid,
      throat:Math.min(a,turnArea,area),outlet:turnArea,land,turnJ,landJ,
      extra,leff0:leff,loss:null,mass:null,q:null};
  }


  function mouth(d,u,perimeter=pi*d,minor=d){
    const land=(u-d)/2;
    const turnJ=minor!==d?d*minor/(4*pi*(d**2+minor**2)):1/(8*pi);
    const landJ=Math.log1p(minor!==d?2*pi*land/perimeter:2*land/d)/(2*pi);
    return {land,turnJ,landJ};
  }
  function section(d,wall,length,baffle,end){
    const outer=d+2*wall;
    return {area:pi*d*d/4,outside:pi*outer*outer/4,perimeter:pi*d,
      correction:end*d,displaced:pi*outer*outer/4*Math.max(0,length-baffle)};
  }
  // Opposite-wall distance uses the port's own mounting face. No DOM data.
  function measure(g,p){
    const [w,h,d]=g.outer_m, t=g.wall_m;
    const {face:f,x_m:x,y_m:y,length_m:L,bore_m:D,wall_m:b,end_over_d:k}=p;
    const side=f==='left'||f==='right',flat=f==='top'||f==='bottom';
    const W=side?d:w,H=flat?d:h,depth=flat?h:side?w:d;
    const inside=Math.min(x,W-x,y,H-y)-D/2-b-t;
    const sec=section(D,b,L,t,k);
    const {land,turnJ,landJ}=mouth(D,D+2*b);
    const free=L+sec.correction,clearance=depth-t-L;
    const a=gap('tube',Math.abs(clearance)<=1e-11?0:clearance,sec.perimeter,sec.area,sec.area,
      land,turnJ,landJ,1,free);
    return {area_m2:sec.area,perimeter_m:sec.perimeter,displacement_m3:sec.displaced,
      edgeClearance_m:inside,effectiveFree_m:free,endCorrection_m:sec.correction,
      effective_m:free+(a.extra||0),gap:a};
  }
  return Object.freeze({measure,section,mouth,gap});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=TubeSI;
