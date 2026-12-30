// SPDX-License-Identifier: AGPL-3.0-only
// Bridge for existing v29 QW data. Require an actual path, mouth and
// projection. Never build a straight line from a nominal tuning frequency.
const WaveProject=((math,basis,engine,plan,returns)=>{
  'use strict';
  const tau=2*Math.PI,deg=180/Math.PI;
  const db=x=>20*Math.log10(Math.max(1e-12,x));
  const {amp,arg}=math;
  function exclusion(q,g){
    if(q.fold!=='qw')return 'OTHER_TOPOLOGY';
    if(q.source13)return 'FLEX_PROBE';
    if(q.isobaric&&q.isobaric!=='single'||q.twin21)return 'ARRAY';
    if(q.vent||q.horn||q.bp22||q.ortho27||q.shape29||q.activePR25||g?.chamber)return 'OTHER_TOPOLOGY';
    if(q.foam20)return 'POROUS_LAYER';
    if(q.contour29||q.mount&&q.mount!=='front'||q.disp<0)return 'SPECIAL_MOUNT';
    if(q.driverWall29&&q.driverWall29!=='front'&&(!q.free||!['left','right'].includes(q.driverWall29)))return 'OTHER_WALL';
    if(q.free&&!g?.axis26&&!g?.tap29)return 'UNPROVEN_PATH';
    if(!g?.path||!g?.mouth||!g?.segments?.length||!Number.isFinite(g.tap))return 'MISSING_AXIS';
    if(q.loss*Math.log(10)/20*Math.sqrt(10)*g.length/1000>50)return 'EXCESS_ATTENUATION';
    if(!q.free&&(q.x-q.t<0||q.x-q.t>g.segments[0].len||
      Math.abs(g.tap-(q.x-q.t))>.000001))return 'TAP_APPROXIMATION';
    return null;
  }
  function fromEffective(q,g,grid=math.grid513(),profile=false){
    const why=exclusion(q,g);if(why)basis.bad('qw',why);
    const verify=(yes,name)=>{if(!yes)basis.bad(name,'INCONSISTENT_PATH')};
    const same=(x,y,path)=>verify(Math.abs(x-y)<=1e-6,path);
    if(returns.has(q))returns.verify(q,g);
    else verify(!g.frontR3&&(!q.free||['left','right'].includes(q.exitSide)),'exit.side');
    const s=basis.toSI(q,plan.schema,'guide',{grid});
    const h=q.h-2*q.t;
    verify(h>0&&q.t>0&&q.w>2*q.t&&q.d>2*q.t&&!g.error&&g.net>0,'geometry');
    verify(g.path.length===g.segments.length+1,'path.count');
    const pt=v=>[v.x/1000,q.h/2000,v.z/1000];
    let length=0,foot=null;
    const segments=g.segments.map((a,i)=>{
      const b=g.path[i],e=g.path[i+1];
      const len=Math.hypot(e.x-b.x,e.z-b.z);
      same(len,a.len,'path.length');
      if(!foot&&g.tap>=length-1e-9&&g.tap<=length+len+1e-9){
        const t=(g.tap-length)/len;foot={x:b.x+t*(e.x-b.x),z:b.z+t*(e.z-b.z)};
      }
      length+=len;
      return {end_m:pt(e),section:{kind:'rect',width_m:a.area/(10*h),height_m:h/1000}};
    });
    verify(foot&&g.tap>=0&&g.tap<length,'tap');
    same(length,g.length,'path.total');
    if(g.tap29){
      verify(g.feed3e?.face===(q.driverWall29||'front'),'tap.face');
      same(g.feed3e.u_mm,q.x,'tap.driver');
      same(foot.x,g.tap29.x,'tap.x');same(foot.z,g.tap29.z,'tap.z');
    }
    if(g.axis26&&!g.tap29){
      const expected=g.bendDeg===90?0:Math.abs(q.x-g.path[0].x);
      same(g.tap,expected,'tap.driver');
    }
    const end=g.path.at(-1),before=g.path.at(-2);
    same(end.x,g.mouth.x,'mouth.x');same(end.z,g.mouth.z,'mouth.z');same(q.h/2,g.mouth.y,'mouth.y');
    if(returns.has(q)){
      same(end.x,before.x,'mouth.direction');
      same(end.x,q.exitX,'exit.x');same(before.z,q.t,'exit.baffle');
      verify(end.z===0&&q.exitZ===0,'mouth.wall');
    }else{
      same(end.z,before.z,'mouth.direction');
      verify((end.x===0&&before.x>0)||(end.x===q.w&&before.x<q.w),'mouth.wall');
      if(q.free){
        same(end.x,q.exitSide==='right'?q.w:0,'exit.side');
        same(end.z,q.exitZ,'exit.z');
      }
    }
    if(q.free){
      same(g.segments.at(-1).len,q.t,'exit.wall');
      same(g.segments.at(-1).area,h*(g.openWidth??q.exitW)/100,'exit.area');
    }
    const occupied=q.disp+q.brace+basis.ribLitres(q),isolated=g.isolated??0;
    same(g.gross,(q.w-2*q.t)*h*(q.d-2*q.t)/1e6,'gross');
    same(g.gross-g.wood-isolated-occupied,g.net,'net');
    const cabinet={kind:!q.free?'lanes':g.axis26?'axis':'traced',gross_m3:g.gross/1000,
      partitions_m3:g.wood/1000,isolated_m3:isolated/1000,occupied_m3:occupied/1000,wall_m:q.t/1000};
    const side=q.driverWall29==='right'?1:q.driverWall29==='left'?-1:0;
    const centre_m=side?[side>0?q.w/1000:0,q.y/1000,q.x/1000]:[q.x/1000,q.y/1000,0];
    const {angle_rad:a,distance_m:r}=s.listener;
    const position_m=[q.w/2000+r*Math.sin(a),q.h/2000,-r*Math.cos(a)];
    const alpha=basis.finite(q.loss,'loss')*Math.log(10)/20;
    return {schema:plan.schema,model:plan.model,air:s.air,closed:'rigid',
      geometry:{origin_m:pt(g.path[0]),segments,tap_m:g.tap/1000,cabinet},
      source:{kind:'voltage',...s.source,phase_rad:0},end:{kind:'baffled-disk'},
      driver:{...s.driver,polarity:1,massConvention:'Mms-2piston',centre_m,
        normal:side?[side,0,0]:[0,0,-1],xmax_m:q.xmax==null||q.xmax===0?null:q.xmax/1000},
      loss:alpha?{kind:'one-way-sqrt',alpha100_Np_m:alpha}:{kind:'lossless'},
      // New apertures may project near the equivalent piston rim. Use the
      // existing refined quadrature here only. Keep the legacy v29 sums exact.
      listener:{position_m,referenceDistance_m:r,quadrature:returns.has(q)?'edge-refined-gl6':'v29-gl6'},frequencies_Hz:grid,profile};
  }
  // The v29 adapters alone express distances in mm, dB floors, degrees,
  // milliseconds, thermal I^2 Re, and the historical half-power crossing.
  function project(q,g){
    const a=plan.prepare(fromEffective(q,g)),v=a.s.source.voltage_Vrms;
    const {m,front,mouth,ref}=a.drive,geo=a.duct.report,A=a.duct.out.area_m2;
    const threshold=-10*Math.log10(2),rows=[],angles=[],impedances=[];
    let f3=null;
    for(const f of a.s.frequencies_Hz){
      const b=engine.load(a,f),p=engine.motorPoint(a,b,f);
      const z=amp(b.Zin),ph=arg(p.transfer),i=rows.length,prev=rows.at(-1);
      const level=db(amp(p.transfer)/ref);
      if(prev&&f3===null&&rows[0].db<threshold&&prev.db<threshold&&level>=threshold)
        f3=prev.f*(f/prev.f)**((threshold-prev.db)/(level-prev.db));
      impedances.push({f,z});
      angles.push(i?ph+tau*Math.round((angles[i-1]-ph)/tau):ph);
      rows.push({f,db:level,spl:db(amp(p.transfer)*v/2e-5),z:amp(p.ze),zPhase:arg(p.ze)*deg,
        exc:p.cone.displacementPeak_m*1000,xArg29:arg(p.velocity)-Math.PI/2,uArg29:[arg(p.Um)],
        air:Math.SQRT2*amp(p.um)/A,lineZ:z,acoustic:p.watts.selfRadiation_W,
        power:p.watts.coilRe_W,phase:ph*deg,gd:0});
    }
    for(let i=0;i<rows.length;i++){
      const j=Math.max(1,Math.min(rows.length-2,i));
      const lo=rows[j].f-rows[j-1].f,hi=rows[j+1].f-rows[j].f;
      const d1=(angles[j]-angles[j-1])/lo,d2=(angles[j+1]-angles[j])/hi;
      rows[i].gd=-(d1*hi+d2*lo+2*(rows[i].f-rows[j].f)*(d2-d1))*1000/(tau*(lo+hi));
    }
    return {gross:g.gross,net:g.net,portLitres:0,eqD:2000*Math.sqrt(A/Math.PI),
      leff:geo.effective_m*1000,fb:null,fc:null,qtc:null,qts:m.qts,f3,rows,mms:m.M*1000,
      cms:m.C*1000,bl:m.bl,limitHz:geo.cutoff_Hz,rDriver:front.r,rPort:mouth.r,refSpl:db(ref*v/2e-5),
      lineHz:engine.peak(a,impedances),quarter:a.c/(4*geo.length_m),lengthMm:geo.length_m*1000,
      wave:{engine:plan.model,quadrature:a.s.listener.quadrature,axis:geo.cabinet.kind,tap_m:geo.tap_m,mouth_m:geo.mouth_m,
        diagnostics:engine.describe(a).diagnostics}};
  }
  return Object.freeze({exclusion,fromEffective,project});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./project-basis.cjs'):ProjectBasisSI,
   typeof module!=='undefined'&&module.exports?require('./waveguide.cjs'):WaveguideSI,
   typeof module!=='undefined'&&module.exports?require('./wave-plan.cjs'):WavePlanSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/qw-front.cjs'):QwFrontR3);
if(typeof module!=='undefined'&&module.exports)module.exports=WaveProject;
