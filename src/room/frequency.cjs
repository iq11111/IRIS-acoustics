// SPDX-License-Identifier: AGPL-3.0-only
// Rigid rectangular boundaries, dimensions in metres and c in m/s.
const RoomFrequencySI=(()=>{
  'use strict';
  function frequency(w,d,h,c,nx,ny,nz){
    return c/2*Math.hypot(nx/w,ny/d,nz/h);
  }
  return Object.freeze({frequency});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=RoomFrequencySI;
