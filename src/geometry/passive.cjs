// SPDX-License-Identifier: AGPL-3.0-only
// One air volume. A flange, cutout and effective piston area have different roles.
const PassiveGeometrySI=((air)=>{
  'use strict';
  const tiny=1e-10;
  function measure(g,s,fail){
    const faces={front:[2,-1],back:[2,1],right:[0,1],left:[0,-1],top:[1,-1],bottom:[1,1]};
    const {outer_m:size,wall_m:t,active,passive}=g;
    const [w,h,d]=size;
    const inner=size.map(a=>a-2*t);
    if(inner.some(x=>!(x>0)))fail('WALL','geometry.outer_m');
    const range=s.listener.distance_m,angle=s.listener.angle_rad;
    const receiver_m=[w/2+range*Math.sin(angle),h/2,-range*Math.cos(angle)];
    if(receiver_m.every((x,j)=>x>=0&&x<=size[j]))fail('RECEIVER_INSIDE','listener');
    function seat(a,key,sd,xmax){
      const {face,u_m:u,v_m:v,cut_m:cut,frame_m:frame}=a;
      if(typeof face!=='string'||!Object.hasOwn(faces,face))fail('FACE',key+'.face');
      const [k,sign]=faces[face];
      const [U,V]=k===0?[d,h]:k===1?[w,d]:[w,h];
      const centre_m=k===0?[0,v,u]:k===1?[u,0,v]:[u,v,0];
      centre_m[k]=sign===1?size[k]:0;
      const normal=centre_m.map((_,j)=>j===k?sign:0);
      const radius=cut/2,edge=Math.min(u,v,U-u,V-v);
      if(cut>=frame||sd>Math.PI*frame**2/4+tiny)fail('IMPOSSIBLE_APERTURE',key);
      if(edge+tiny<Math.max(frame/2,t+radius))fail('APERTURE_OUTSIDE',key);
      // Envelope reaches are measured from the OUTER mounting plane.
      const reach=a.depth_m+(xmax??0);
      if(reach>size[k]-t+tiny)fail('DEPTH_CLEARANCE',key);
      const mid=centre_m.map((x,j)=>x-normal[j]*reach/2);
      const half=mid.map((_,j)=>j===k?reach/2:radius);
      const direction=air.direction({outer_m:size,face,x_m:u,y_m:v},s.listener);
      const path=Math.hypot(direction.b,direction.normal);
      if(!Number.isFinite(path)||path<=0)fail('RECEIVER_RANGE',key);
      return {centre_m,normal,face,axis:k,mid,half,radius,range_m:path,
        transverse_m:direction.b,axial_m:Math.abs(direction.normal),offset_m:centre_m[0]-w/2};
    }
    const a=seat(active,'geometry.active',s.driver.sd_m2,s.heads[0].xmax_m);
    const b=seat(passive,'geometry.passive',s.radiator.sd_m2,s.radiator.state==='locked'?0:s.radiator.xmax_m);
    if(a.axis===b.axis){
      const separation=Math.hypot(...a.centre_m.map((x,j)=>j===a.axis?0:x-b.centre_m[j]));
      if(a.face===b.face&&separation+tiny<(active.frame_m+passive.frame_m)/2)fail('FLANGE_OVERLAP','geometry.passive');
      if(separation+tiny<a.radius+b.radius&&Math.abs(a.mid[a.axis]-b.mid[a.axis])+tiny<a.half[a.axis]+b.half[a.axis])
        fail('MOUNT_INTERSECTION','geometry.passive');
    }else if(a.mid.every((x,j)=>Math.abs(x-b.mid[j])+tiny<a.half[j]+b.half[j])){
      // The rectangular envelope is deliberately conservative for orthogonal baskets.
      fail('MOUNT_INTERSECTION','geometry.passive');
    }
    const {gross_m3,net_m3}=air.box({...g,driver_m3:active.displaced_m3,lining:[]},passive.displaced_m3);
    const occupied={active_m3:active.displaced_m3,passive_m3:passive.displaced_m3,
      braces_m3:g.brace_m3,ribs_m3:g.ribs_m3};
    const ledger=Object.values(occupied).reduce((x,y)=>x+y,net_m3);
    if(Math.abs(ledger-gross_m3)>1e-12*gross_m3)fail('VOLUME_PARTITION','geometry');
    const expose=({face,centre_m,normal,range_m,transverse_m,axial_m,offset_m})=>
      ({face,centre_m,normal,range_m,transverse_m,axial_m,offset_m});
    return {cells:[{id:'rear',maxSpan_m:Math.max(...inner),gross_m3,net_m3,occupied}],
      mounts:{active:expose(a),passive:expose(b)},receiver_m,routes:[],net_m3,internalGross_m3:gross_m3};
  }
  return Object.freeze({measure});
})(typeof module!=='undefined'&&module.exports?require('./airbox.cjs'):AirBoxSI);
if(typeof module!=='undefined'&&module.exports)module.exports=PassiveGeometrySI;
