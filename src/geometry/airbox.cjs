// SPDX-License-Identifier: AGPL-3.0-only
// SI geometry only. A rear element displaces a physical volume, never an effective length.
const AirBoxSI=(()=>{
  'use strict';
  function box(g,deduction_m3=0){
    const [w,h,d]=g.outer_m.map(x=>x-2*g.wall_m);
    const gross_m3=w*h*d;
    let solid_m3=0,pores_m3=0;
    for(const s of g.lining){
      const v=s.area_m2*s.thickness_m;
      solid_m3+=v*(1-s.porosity);pores_m3+=v*s.porosity;
    }
    const net_m3=gross_m3-g.driver_m3-(g.brace_m3+g.ribs_m3)-solid_m3-deduction_m3;
    if(!Number.isFinite(net_m3)||net_m3<=pores_m3){
      const err=new RangeError('NONPOSITIVE_AIR_VOLUME (geometry)');
      err.code='NONPOSITIVE_AIR_VOLUME';err.path='geometry';throw err;
    }
    return {gross_m3,net_m3,pores_m3,solid_m3};
  }

  function direction(g,listener){
    const [w,h,d]=g.outer_m,{face:f,x_m:x,y_m:y}=g;
    const {distance_m:dist,angle_rad:a}=listener;
    const lat=dist*Math.sin(a),ax=dist*Math.cos(a);
    const side=f==='left'||f==='right',horizontal=f==='top'||f==='bottom';
    const b=side?Math.hypot(y-h/2,x+ax):Math.hypot(lat-(x-w/2),horizontal?y+ax:y-h/2);
    const normal=side?Math.abs((f==='left'?-1:1)*w/2-lat):horizontal?h/2:f==='back'?d+ax:ax;
    return {b,normal};
  }

  return Object.freeze({box,direction});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=AirBoxSI;
