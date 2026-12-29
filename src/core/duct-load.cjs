// SPDX-License-Identifier: AGPL-3.0-only
// A single constitutive branch of the 3B network, not a second motor or chamber solver.
const DuctLoadSI=((base,net,math,box,rect,wall)=>{
 'use strict';
 const model='ema.rect.shared.duct/1',tau=2*Math.PI;
 const {amp,mul,arg}=math;
 const scale=(x,k)=>[x[0]*k,x[1]*k];
 const phase=x=>x[0]===0&&x[1]===0?null:arg(x);
 const compactLimit=(length,c)=>c/(2*tau*length);
 function validate(s,mounts){
   const g=base.validate(s,'iris.vented.si/1','rectangular-vented',['port']);
   const t=rect.measure(g,s.port);
   rect.checkMounts(g,s.port,t,mounts);
   const v=box.box(g,t.displacement_m3);
   return {t,volume:{...v,duct_m3:t.displacement_m3}};
 }
 // Tensor Gauss-Legendre integration at the real rectangular opening.
 // Distances are measured to the same observer as the individual heads.
 function quadrature(x,y,z,w,h,c,visit){
   const nodes=[.033765242898424,.169395306766868,.380690406958402,
                .619309593041598,.830604693233132,.966234757101576];
   const weights=[.085662246189585,.180380786524069,.233956967286346,
                  .233956967286346,.180380786524069,.085662246189585];
   const nx=Math.min(24,Math.ceil(w*1000/c)),ny=Math.min(24,Math.ceil(h*1000/c));
   for(let u=0;u<nx;u++)for(let v=0;v<ny;v++)for(let i=0;i<6;i++)for(let j=0;j<6;j++){
     const dx=x+w*((nodes[i]+u)/nx-.5),dy=y+h*((nodes[j]+v)/ny-.5);
     visit(Math.hypot(z,dx,dy),weights[i]*weights[j]/(nx*ny));
   }
 }
 function aperture(g,mouth,listener,c){
   const {face,x_m,y_m,width_m:w,height_m:h}=mouth;
   const m=g.outer_m,{distance_m:r,angle_rad:a}=listener;
   const obs=[m[0]/2+r*Math.sin(a),m[1]/2,-r*Math.cos(a)];
   const [x,y,z]=rect.axes(face).map(i=>rect.point(m,face,x_m,y_m)[i]-obs[i]);
   if(Math.abs(z)<1e-12&&Math.abs(x)<=w/2&&Math.abs(y)<=h/2)
     base.fail('LISTENER_IN_APERTURE','listener');
   const points=[];
   quadrature(x,y,z,w,h,c,(d,v)=>points.push([(d-r)/c,v/d]));
   return {r:base.pos(Math.hypot(x,y,z),'mouth.distance'),response(omega){
     let re=0,im=0;
     for(const [delay,a] of points){re+=a*Math.cos(omega*delay);im-=a*Math.sin(omega*delay)}
     return [re,im];
   }};
 }
 // Material and air are geometric properties. Added inertance never removes volume.
 function branch(t,rho,mu,friction){
   const A=t.area_m2,g=t.gap;
   const masses=t.parts.map(q=>({kind:'mass',kg_m4:rho*q.length_m/q.area_m2}));
   masses.push({kind:'radiationMass',kg_m4:rho*t.endCorrection_m/A});
   const baseMass=net.series(masses);
   const nominal=base.pos(rho*t.effective_m/A,'port.nominalMass');
   const coeff=t.parts.map(q=>friction?wall.wallCoefficient(rho,mu,q.perimeter_m,q.length_m,q.area_m2,0):0);
   const sum=coeff.reduce((a,b)=>a+b,0);
   return {nominal,baseMass,coeff,channel:{
     elements:[...baseMass.elements,{kind:'wallFriction',enabled:friction},{kind:'dynamicSlit',enabled:g.active}],
     impedance(omega){
       const z=baseMass.impedance(omega);
       if(friction)z[0]+=sum*Math.sqrt(omega);
       // Only the uncorrected path enters the series branch. The nominal
       // inviscid gap term used for Fb is replaced here, never added again.
       if(g.active){const extra=wall.impedance(g,rho,omega,mu);z[0]+=extra.R;z[1]+=extra.X}
       return z;
     }
   }};
 }
 function run(s,full,probe,instruments,prepared){
   const {t,volume}=prepared,{air:{c_m_s:c,rho_kg_m3:rho},port:p,losses:l}=s;
   const {dynamicViscosity_Pa_s:mu}=p;
   const g=t.gap,A=t.area_m2,blocked=g.blocked||p.closure==='plugged';
   const cap=compactLimit(t.length_m,c),quarter=c/(4*t.length_m);
   const transverse=c/(2*Math.max(...t.parts.map(x=>Math.max(x.width_m,x.height_m))));
   const geo={...t,clearance_m:g.clearance,clearArea_m2:g.area,equalArea_m:g.reference,
     areaRatio:g.ratio,freeLength_m:t.effectiveFree_m,effectiveLength_m:blocked?null:t.effective_m,
     gapCorrection_m:blocked?null:g.extra,restricted:!blocked&&g.active,blocked,
     quarter_Hz:quarter,compactLimit_Hz:cap,transverse_Hz:transverse,velocityConvention:'peak',
     order:'exterior-to-chamber',positiveFlow:'chamber-to-exterior',referenceArea_m2:A};
   function assembly(ctx){
     const {Cab,V,warn}=ctx;
     const fbFree=c/tau*Math.sqrt(A/(V*t.effectiveFree_m));
     if(blocked){
       warn(g.blocked?'PORT_TOUCHES_WALL':'PORT_PLUGGED');
       const a=base.closed(s,ctx);
       return {...a,alignment:{...a.alignment,fb_Hz:null},
         extensions:{duct:{...geo,fbFree_Hz:fbFree},portLoss:null}};
     }
     const b=branch(t,rho,mu,p.wallFriction);
     const wb=base.pos(1/Math.sqrt(b.nominal*Cab),'duct.omega');
     const G=l.ql===null?0:wb*Cab/l.ql,Ra=l.qa===null?0:1/(wb*Cab*l.qa);
     const gap=wall.impedance(g,rho,wb,mu),at=b.channel.impedance(wb);
     const delta=wall.thickness(rho,mu,wb);
     const window2=aperture(s.geometry,t.mouth,s.listener,c);
     const guard=Math.min(cap,transverse);
     if(t.end.kind==='v29-area')warn('V29_AREA_END_ESTIMATE');
     if(p.route==='elbow')warn('NO_BEND_OR_SEPARATION_LOSS');
     if(t.parts.length>1)warn('NO_STEP_EVANESCENT_OR_SEPARATION_TERMS');
     if(g.active)warn('PARALLEL_SLIT_ESTIMATE');
     if(p.wallFriction&&delta>0.1*t.minimum_m)warn('CHECK_THIN_LAYER_AT_FB');
     if(p.face!=='front'&&s.geometry.face==='front')warn('NO_CABINET_SHADOW');
     if(s.frequencies_Hz[s.frequencies_Hz.length-1]>guard)warn('OUTSIDE_COMPACT_SCREEN',{guard_Hz:guard});
     if(wb/tau>guard)warn('FB_OUTSIDE_COMPACT_SCREEN',{guard_Hz:guard});
     const extensions={
       duct:{...geo,fbFree_Hz:fbFree,distance_m:window2.r,nominalMass_kg_m4:b.nominal,
         baseMass_kg_m4:b.baseMass.mass_kg_m4},
       portLoss:{resistance_Pa_s_m3:at[0],wall_Pa_s_m3:at[0]-gap.R,slit_Pa_s_m3:gap.R,
         slitReactive_Pa_s_m3:gap.X,skinDepth_m:delta,q:at[0]>0?at[1]/at[0]:null,
         gapQ:gap.R>0?at[1]/gap.R:null,leak_m3_Pa_s:G,absorption_Pa_s_m3:Ra,
         parts_Pa_s_m3:b.coeff.map(k=>k*Math.sqrt(wb))}};
     function capture(row,{step,f,volts,primary,aux,leak,kernel}){
       const {Up,z,a:{Ud}}=step;
       const toPressure=x=>[-rho*f*x[1]*volts,rho*f*x[0]*volts];
       const Q=Math.SQRT2*volts*amp(Up);
       row.portResistance_Pa_s_m3=z[0];row.portFlowTransferPhase_rad=phase(Up);
       row.portVelocityPeak_m_s=Q/A;row.gapVelocityPeak_m_s=Q/g.area;
       row.primaryPressure_Pa=toPressure(primary);row.portPressure_Pa=toPressure(aux);
       if(!Number.isFinite(row.portVelocityPeak_m_s+row.gapVelocityPeak_m_s))
         base.fail('NUMERIC_OVERFLOW','port.'+f);
       if(full){
         row.portImpedance_Pa_s_m3=z;row.portFlow_m3_s=scale(Up,volts);
         row.portFlowPhase_rad=phase(row.portFlow_m3_s);
         row.leakFlow_m3_s=leak?scale(leak,volts):[0,0];
         row.portVelocityRms_m_s=row.portVelocityPeak_m_s/Math.SQRT2;
         row.sectionVelocityPeak_m_s=t.parts.map(q=>Q/q.area_m2);
         row.conePressure_Pa=toPressure(mul(kernel,Ud));
         row.leakPressure_Pa=leak?toPressure(mul(kernel,leak)):[0,0];
         for(const kind of ['cone','port','leak']){
           const field=row[kind+'Pressure_Pa'];
           row[kind+'PressureRms_Pa']=amp(field);row[kind+'PressurePhase_rad']=phase(field);
         }
         row.primaryPressurePhase_rad=phase(row.primaryPressure_Pa);
         row.withinDuctLimit=f<=guard;
         row.thinLayerAtFrequency=!p.wallFriction?null:wall.thickness(rho,mu,tau*f)<=.1*t.minimum_m;
       }
     }
     // Retain the explicit single-frequency mechanical probe of the desktop host.
     const outlet=probe?.resistance>0?{...b.channel,impedance(w){
       const z=b.channel.impedance(w);if(w===probe.omega)z[0]=Math.max(z[0],probe.resistance);return z;
     }}:b.channel;
     return {outlet,window2,alignment:{fc_Hz:null,qtc:null,fb_Hz:wb/tau},Rbox:0,G,Ra,capture,
       extensions,traceFlow:!!probe?.traceFlow};
   }
   const result=base.calculate(s,full,volume,model,'iris.ema',assembly,instruments);
   const {applicability:a,alignment}=result;
   if(s.geometry.brace_m3||s.geometry.ribs_m3||s.geometry.lining.length)
     result.diagnostics.push({code:'ADDITIONAL_SOLIDS_VOLUME_ONLY_CHECK_CLEARANCE',severity:'warning'});
   a.radiation='uniform-rectangular-slot-and-pistons-2pi';
   a.duct='compact-inertance/1';a.ductScreen='kL<=0.5 and no higher than first transverse mode';
   a.ductLimit_Hz=blocked?null:Math.min(cap,transverse);
   a.ductLoss=blocked?'inactive':p.wallFriction?'thin-wall-resistance-only':'none';
   a.ductGap=g.active&&!blocked?'parallel-slit-estimate':'inactive';
   a.validatedByMeasurement=false;
   if(!blocked&&alignment.f3_Hz>Math.min(a.max_Hz,a.ductLimit_Hz))
     result.diagnostics.push({code:'F3_OUTSIDE_COMPACT_SCREEN',severity:'warning'});
   if(blocked){
     a.radiation='pistons-2pi-blocked-port';
     a.duct='blocked-no-flow';
   }
   if(blocked&&full)for(const row of result.rows){
     row.portFlow_m3_s=[0,0];row.portPressure_Pa=[0,0];row.portPressureRms_Pa=0;
     row.portFlowTransferPhase_rad=row.portFlowPhase_rad=row.portPressurePhase_rad=null;
     row.portVelocityPeak_m_s=row.portVelocityRms_m_s=row.gapVelocityPeak_m_s=0;
     row.sectionVelocityPeak_m_s=t.parts.map(()=>0);
     row.portResistance_Pa_s_m3=row.portImpedance_Pa_s_m3=null;
     row.withinDuctLimit=row.thinLayerAtFrequency=null;
   }
   return result;
 }
 // Unloaded cavity, pressure-release exterior, no terminal masses or losses.
 function ideal(sections,V,rho,c){
   const I=rect.integrals(sections);
   const C=base.pos(V,'volume_m3')/(base.pos(rho,'rho_kg_m3')*base.pos(c,'c_m_s')**2);
   const M=net.series(I.parts.map(q=>({kind:'mass',kg_m4:rho*q.length_m/q.area_m2}))).mass_kg_m4;
   return {mass_kg_m4:M,compliance_m3_Pa:C,channel_m3:I.air_m3,
     fb_Hz:base.pos(1/(tau*Math.sqrt(M*C)),'fb_Hz'),compactLimit_Hz:compactLimit(I.length_m,c)};
 }
 return Object.freeze({model,validate,quadrature,run,ideal});
})(typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./network.cjs'):NetworkSI,
   typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/airbox.cjs'):AirBoxSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/rect-duct.cjs'):RectDuctSI,
   typeof module!=='undefined'&&module.exports?require('./boundary.cjs'):BoundarySI);
if(typeof module!=='undefined'&&module.exports)module.exports=DuctLoadSI;
