// SPDX-License-Identifier: AGPL-3.0-only
// Interior ledger, physical passage and actual intersections, all lengths in SI.
const ChamberGeometrySI=((tube,rect)=>{
  'use strict';
  const tau=2*Math.PI;
  // Split along X. The driver is centred on the divider. Both external
  // bores face Z=0. A bridge crosses the divider along X, never the facade.
  // Pure measurement is also available to the editor during invalid drafts.
  function split(g,ducts){
    const {outer_m:[w,h,d],wall_m:t,divider_m:b,rearWidth_m:r}=g;
    const H=h-2*t,D=d-2*t,cut=t+r;
    function cell(id,width,start,occupied,other,inset){
      return {id,width_m:width,left_m:start,height_m:H,depth_m:D,inset_m:inset,
        gross_m3:width*H*D,diaphragm_m3:occupied,other_m3:other,
        portAir_m3:0,portSolid_m3:0,displacedByDucts_m3:0,maxSpan_m:Math.max(H,D,width)};
    }
    const rear=cell('rear',r,t,g.rearDriver_m3,g.rearObjects_m3,g.rearDepth_m);
    const front=cell('front',w-2*t-b-r,cut+b,g.frontDriver_m3,g.frontObjects_m3,g.frontDepth_m);
    const cells=[rear,front];
    function occupy(a,l,sec){
      const air=sec.area*l,solid=(sec.outside-sec.area)*l;
      a.portAir_m3+=air;a.portSolid_m3+=solid;
      a.displacedByDucts_m3+=sec.outside*l;
      return {cell:a.id,length_m:l,air_m3:air,solid_m3:solid};
    }
    const routes=ducts.map(link=>{
      const p=link.geometry,through=p.kind==='divider-round';
      const sleeve=through?b:t;
      const length=through?b+p.front_m+p.rear_m:p.length_m;
      if(p.kind==='face-slot'){
        const a=link.from==='front'?front:rear;
        const x=a.left_m+(a.width_m+(a===front?1:-1)*a.inset_m)/2;
        const sec=rect.straightFront(x,h/2,t,length,p.width_m,p.height_m,p.end_over_d);
        const width=p.width_m+2*t,height=p.height_m+2*t;
        const inside=Math.max(0,length-t),occupied=occupy(a,inside,sec);
        return {id:link.id,from:link.from,to:link.to,internal:false,seat:a.id,centre_m:[x,h/2,0],
          length_m:length,area_m2:sec.area,perimeter_m:sec.perimeter,
          slot:{width_m:p.width_m,height_m:p.height_m,outerWidth_m:width,outerHeight_m:height,boards:sec.boards},
          correction_m:sec.correction,effective_m:length+sec.correction,
          throughPanelAir_m3:t*sec.area,air_m3:length*sec.area,solid_m3:occupied.solid_m3,
          throughPanelSolid_m3:0,freeWidth_m:a.width_m-a.inset_m-width,
          clearances_m:[d-t-length],occupancy:[occupied]};
      }
      const bore=p.bore_m,outer=bore+2*p.wall_m;
      const sec=tube.section(bore,p.wall_m,length,sleeve,p.end_over_d);
      const common={id:link.id,from:link.from,to:link.to,internal:through,
        length_m:length,area_m2:sec.area,outer_m:outer,perimeter_m:sec.perimeter,
        correction_m:sec.correction,effective_m:length+sec.correction,
        throughPanelAir_m3:sleeve*sec.area,air_m3:length*sec.area,
        throughPanelSolid_m3:sleeve*(sec.outside-sec.area),solid_m3:length*(sec.outside-sec.area)};
      if(through)return {...common,seat:'divider',centre_m:[cut+b/2,p.y_m,p.z_m],
        xRange_m:[cut-p.rear_m,cut+b+p.front_m],
        clearances_m:[r-p.rear_m,front.width_m-p.front_m],
        occupancy:[occupy(rear,p.rear_m,sec),occupy(front,p.front_m,sec)]};
      const a=(link.from==='front'||link.to==='front')?front:rear;
      const x=a.left_m+(a.width_m+(a===front?1:-1)*a.inset_m)/2;
      const mouth=[x,h/2,0];
      return {...common,seat:a.id,centre_m:mouth,clearances_m:[d-t-length],
        freeWidth_m:a.width_m-a.inset_m-outer,
        occupancy:[occupy(a,length-t,sec)]};
    });
    for(const a of cells)a.net_m3=a.gross_m3-a.diaphragm_m3-a.other_m3-a.displacedByDucts_m3;
    const internalGross_m3=(w-2*t)*H*D;
    return {cells,routes,internalGross_m3,dividerEnvelope_m3:H*D*b,dividerStart_m:cut,
      net_m3:rear.net_m3+front.net_m3,displacedByDucts_m3:rear.displacedByDucts_m3+front.displacedByDucts_m3};
  }
  // Called after checking all SI record types at the network boundary.
  function check(g,vol,fail){
    const [w,h,d]=g.outer_m,t=g.wall_m,e=1e-11;
    // The application supplies a centred projected envelope including flange,
    // actual cut and fasteners. A major axis is not the other axis of an oval.
    if(g.contour){
      if(g.contour.height_m>h-2*t+1e-10||g.contour.depth_m>d-2*t+1e-10)
        fail('PARTITION_MOUNT','geometry.contour');
    }else if(Math.min(h,d)-2*t+e<g.frame_m||g.cut_m!==null&&g.cut_m>g.frame_m+e){
      fail('PARTITION_MOUNT','geometry.frame_m');
    }
    for(const a of vol.cells){
      if(!(a.width_m>a.inset_m&&a.gross_m3>0&&a.net_m3>0&&Number.isFinite(a.net_m3)))
        fail('CHAMBER_VOLUME_OR_DEPTH','geometry.'+a.id);
    }
    const bridge=vol.routes.find(d=>d.internal);
    for(const a of vol.routes){
      if(!(a.area_m2>0&&a.effective_m>0&&Number.isFinite(a.effective_m)))
        fail('DUCT_DIMENSIONS',a.id);
      if(a.clearances_m.some(x=>x<=e))fail('PORT_END_INTERSECTION',a.id);
      if(a.slot){
        if(a.length_m<=t+e||a.freeWidth_m<=e||a.slot.outerHeight_m>=h-2*t-e)
          fail('MOUTH_OR_MOTOR_OVERLAP',a.id);
        if(a.clearances_m[0]+e<a.area_m2/a.perimeter_m)fail('RESTRICTED_SLOT_END',a.id);
        continue
      }
      const [x,y,z]=a.centre_m,r=a.outer_m/2;
      if(!a.internal){
        if(a.length_m<t||a.freeWidth_m< -e||2*r>h-2*t+e)fail('MOUTH_OR_MOTOR_OVERLAP',a.id);
      }else{
        if(Math.min(y,h-y,z,d-z)<t+r-e)fail('BRIDGE_OUTSIDE',a.id);
        if(Math.hypot(y-h/2,z-d/2)<g.frame_m/2+r-e)fail('DIVIDER_OVERLAP',a.id);
        for(const other of vol.routes){
          if(other.internal)continue;
          // Conservative separation between perpendicular centre segments.
          const [u,v]=other.centre_m,[lo,hi]=bridge.xRange_m;
          const distance=Math.hypot(Math.max(lo-u,u-hi,0),y-v,Math.max(0,z-other.length_m));
          if(distance<r+other.outer_m/2-e)fail('DUCT_INTERSECTION',a.id);
        }
      }
    }
    const ledger=vol.cells.reduce((v,a)=>v+a.net_m3+a.portSolid_m3+a.portAir_m3+a.other_m3+a.diaphragm_m3,vol.dividerEnvelope_m3);
    if(!Number.isFinite(w)||Math.abs(ledger-vol.internalGross_m3)>1e-12*Math.max(1,vol.internalGross_m3))
      fail('VOLUME_PARTITION','geometry');
  }
  function pair(g){
    const cells=[{id:'rear',net_m3:g.rearNet_m3,maxSpan_m:g.rearMax_m},
      {id:'link',net_m3:g.linkNet_m3,maxSpan_m:g.linkMax_m}];
    return {cells,routes:[],net_m3:g.rearNet_m3+g.linkNet_m3,netAlreadyMeasured:true};
  }
  return Object.freeze({split,check,pair});
})(typeof module!=='undefined'&&module.exports?require('./tube.cjs'):TubeSI,
   typeof module!=='undefined'&&module.exports?require('./rect-duct.cjs'):RectDuctSI);
if(typeof module!=='undefined'&&module.exports)module.exports=ChamberGeometrySI;
