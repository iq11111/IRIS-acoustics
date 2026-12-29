// SPDX-License-Identifier: AGPL-3.0-only
// IRIS 29.2 front horn. All conversions out of v29 units live here. The
// Vtc drawing is an equal-volume spacer; the acoustic Vtc is one compliance.
const TaperProject=((math,basis,path,line,plan,engine)=>{
  'use strict';
  const tau=2*Math.PI,deg=180/Math.PI;
  const {amp,arg}=math;
  const db=x=>20*Math.log10(Math.max(1e-12,x));
  function exclusion(q){
    if(!q.horn||q.vent||q.fold||q.bp22||q.activePR25||q.ortho27||q.shape29)return 'OTHER_TOPOLOGY';
    if(q.source13)return 'FLEX_PROBE';
    if(q.centres18!=null)return 'RECTANGULAR_LAB';
    if(q.twin21||q.isobaric&&q.isobaric!=='single')return 'ARRAY';
    if(q.contour29||q.driverWall29&&q.driverWall29!=='front'||q.mount&&q.mount!=='front')
      return 'SPECIAL_MOUNT';
    if(q.foam20||Number(q.fill)>1)return 'LINING';
    if(Math.abs(q.angle)>90)return 'BEHIND_APERTURE';
    if(!(q.diam>0))return 'NO_DRAWING';
    return null;
  }
  function dimensions(q){
    const kind=q.profile==='exp'?'exponential':q.profile==='con'?'cone':null;
    const S0=q.s1/1e4,S1=q.s2/1e4,L=q.len/100,V=q.vtc/1000,r0=q.diam*.424/1000;
    const h=path.front(kind,S0,S1,L,V,r0);
    return {profile:kind,inlet_m2:S0,outlet_m2:S1,length_m:L,vtc_m3:V,spacing_m:h.spacing_m,
      baseRadius_m:r0,radius_m:h.radius_m};
  }
  function fromEffective(q,grid=math.grid513(),stations=[]){
    const reason=exclusion(q);if(reason)basis.bad('horn',reason);
    for(const k of ['s1','s2','len','vtc','diam'])basis.finite(q[k],k);
    if(!(q.t>0&&Math.min(q.w,q.h,q.d)>2*q.t))basis.bad('rear','DIMENSIONS');
    const t=basis.toSI(q,plan.schema,'horn',{grid}),g=t.geometry;
    const h=dimensions(q),x=g.x_m,y=g.y_m,z=-h.spacing_m;
    const centre=[x,y,0],mouth=[x,y,z-h.length_m];
    const rear={inside_m:g.outer_m.map(a=>a-2*g.wall_m),
      driver_m3:g.driver_m3,braces_m3:g.brace_m3,ribs_m3:g.ribs_m3};
    const {distance_m:r,angle_rad:a}=t.listener;
    return {schema:plan.schema,model:'horn.front/1',air:t.air,
      geometry:{origin_m:[x,y,z],mouth_m:mouth,profile:h.profile,
        inlet_m2:h.inlet_m2,outlet_m2:h.outlet_m2,tap_m:0},
      boundary:{kind:'closed-rear',rear,vtc_m3:h.vtc_m3},end:{kind:'baffled-disk'},
      loss:{kind:'lossless'},source:{kind:'voltage',...t.source,phase_rad:0},
      driver:{...t.driver,polarity:1,centre_m:centre,normal:[0,0,-1],massConvention:'Mms-2piston',
        xmax_m:q.xmax==null||q.xmax===0?null:q.xmax/1000},
      listener:{position_m:[x+r*Math.sin(a),y,mouth[2]-r*Math.cos(a)],referenceDistance_m:r,
        quadrature:'v29-gl6'},frequencies_Hz:grid,stations_m:stations};
  }
  function project(q){
    const a=plan.prepare(fromEffective(q)),{m,ref,airMass,throat}=a.drive;
    const {s,c,rho}=a,{rear}=throat,g=a.duct.report,d=s.driver,v=s.source.voltage_Vrms;
    const S=d.sd_m2,root=Math.sqrt(1+d.vas_m3/rear.net_m3);
    const rows=[],angles=[];
    const sample=(f,i)=>{
      const b=engine.load(a,f),t=line.motorPoint(a,b,f),level=db(amp(t.transfer)/ref);
      if(i===undefined)return level;
      const ph=arg(t.transfer),peak=Math.SQRT2*amp(t.um);
      angles.push(i?ph+tau*Math.round((angles[i-1]-ph)/tau):ph);
      rows.push({f,db:level,spl:db(amp(t.transfer)*v/2e-5),z:amp(t.ze),zPhase:arg(t.ze)*deg,
        exc:1000*t.cone.displacementPeak_m,xArg29:arg(t.velocity)-Math.PI/2,uArg29:[arg(t.Um)],
        wallPa:Math.SQRT2*v*amp(t.velocity)*S*rho*c*c/(tau*f*rear.net_m3),
        air:peak/g.outlet_m2,throatAir:peak*amp(b.ur)/g.inlet_m2,acoustic:t.watts.mouth_W,
        power:t.watts.coilRe_W,phase:ph*deg,gd:0});
      return level;
    };
    const f3=math.sweep(s.frequencies_Hz,sample,rows,angles,1000);
    // Keep v29's displayed cutoff constant and reference pole definitions.
    const limitHz=Math.min(rear.cutoff_Hz,1.84118*c/(tau*g.end.radius_m));
    return {gross:rear.gross_m3*1000,net:rear.net_m3*1000,portLitres:0,eqD:0,leff:0,fb:null,
      fc:d.fs_Hz*root,qtc:root/(1/d.qms+d.re_ohm/(d.qes*(d.re_ohm+s.source.rs_ohm))),
      qts:m.qts,f3,rows,mms:m.M*1000,cms:m.C*1000,bl:m.bl,limitHz,rDriver:q.dist,rPort:null,
      refSpl:db(ref*v/2e-5),hornLitres:1000*g.airOnAxis_m3,compression:S/g.inlet_m2,
      hornCutoff:g.transition_Hz,throatDiam:2000*g.start.radius_m,mouthDiam:2000*g.end.radius_m,
      frontMass:1000*airMass,taper:{engine:s.model,profile:g.profile,spacing_m:throat.spacing_m,
        axis_m:g.length_m,mouth_m:g.mouth_m,diagnostics:engine.describe(a).diagnostics}};
  }
  return Object.freeze({exclusion,dimensions,fromEffective,project});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./project-basis.cjs'):ProjectBasisSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/taper.cjs'):TaperGeometrySI,
   typeof module!=='undefined'&&module.exports?require('./waveguide.cjs'):WaveguideSI,
   typeof module!=='undefined'&&module.exports?require('./taper-plan.cjs'):TaperPlanSI,
   typeof module!=='undefined'&&module.exports?require('./taper.cjs'):TaperSI);
if(typeof module!=='undefined'&&module.exports)module.exports=TaperProject;
