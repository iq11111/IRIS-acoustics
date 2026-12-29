// SPDX-License-Identifier: AGPL-3.0-only
// v29 adapter for the existing slot controls. Stepped bores are native SI only.
const DuctProject=((basis,ported,array,graph,flow,solver,duct,rect)=>{
  'use strict';
  const {finite,bad}=basis;
  // Selection is by topology. A broken dimension does not change the solver.
  function exclusion(q){
    if(!q||q.vent!==true||q.slot!==true)return 'NOT_SLOT';
    if(q.activePR25||q.fold||q.horn||q.bp22||q.ortho27||q.shape29||q.isobaric!=='single')
      return 'OTHER_ALIGNMENT';
    if(q.ports20?.length||q.rib||q.fins18?.length)return 'MULTIPLE_OR_DIVIDED';
    if(q.bevelInner||q.bevelOuter||q.flare29?.in||q.flare29?.out)return 'LIP_PROFILE';
    if(q.contour29||q.stiffeners?.length||q.foam20)return 'OTHER_SOLIDS';
    return null;
  }
  function accepts(q){return exclusion(q)===null}
  function specification(q,heads){
    const face=q.portWall26??'front',elbow=!!q.bend;
    const flat=face==='top'||face==='bottom';
    if(elbow&&!q.floor||q.floor&&q.side22||q.side22&&!['left','right'].includes(q.side22))
      bad('port.edge','CONFLICTING_ANCHOR');
    if(!elbow&&(flat||face!=='front'&&(q.floor||q.side22)))
      bad('port.face','UNSUPPORTED_WALL');
    const edge=elbow?q.portEdge29??(flat?'back':'bottom'):q.floor?'bottom':q.side22||null;
    const f=edge?rect.frame([q.w,q.h,q.d],q.t,face,edge,q.side22?q.sw:q.sh,q.pl):null;
    if(elbow&&(f.up<1-1e-8||f.end-2*q.t<1-1e-8))bad('pl','BAD_ELBOW_LEGS');
    const dim=(key,constant)=>finite(constant??q[key],key)/1000;
    const keep={frame_m:dim('diam'),cut_m:dim('cut'),depth_m:dim('depth',q.depth??q.driverDepth),
      motor_m:dim('magnetDiam',q.dims?.d??q.magnetDiam??0),
      vent_m:dim('ventMin',q.ventMin??0),ventBore_m:dim('ventDia',q.ventDia??0)};
    return {schema:rect.schema,kind:'rect-duct',route:elbow?'elbow':'straight',
      face,edge,x_m:f?null:dim('px'),y_m:f?null:dim('py'),
      sections:[{length_m:dim('pl'),width_m:dim('sw',f?.mouth.w),height_m:dim('sh',f?.mouth.h)}],
      end:{kind:'v29-area',factor:finite(q.end,'end')},wallFriction:q.portFriction,
      dynamicViscosity_Pa_s:1.81e-5,closure:'open',keepouts:heads.map(()=>({...keep}))};
  }
  function mounting(q,heads){
    const p=specification(q,heads);
    const g={outer_m:[q.w/1000,q.h/1000,q.d/1000],wall_m:q.t/1000};
    return {p,g,t:rect.measure(g,p)};
  }
  function clearance(q){
    if(!accepts(q))bad('topology','UNSUPPORTED_PROJECT');
    const heads=[q,...array.placements(q.twin21)];
    const {g,t,p}=mounting(q,heads);
    return 1000*Math.min(...heads.map((h,i)=>rect.separation(g,t,{face:h.driverWall29??'front',
      x_m:finite(h.x,'x')/1000,y_m:finite(h.y,'y')/1000},p.keepouts[i]).minimum_m));
  }
  function geometry(q){
    if(!accepts(q))bad('topology','UNSUPPORTED_PROJECT');
    return mounting(q,[q,...array.placements(q.twin21)]).t;
  }
  function network(q,ctx){
    if(!accepts(q))bad('topology','UNSUPPORTED_PROJECT');
    const heads=[q,...array.placements(q.twin21)];
    const series=array.wiring(heads.length,q.twin21?.wire).series;
    const t=basis.toSI(q,'iris.vented.si/1','rectangular-vented',ctx);
    t.losses.ql=finite(q.ql,'ql');
    t.port=specification(q,heads);
    const positions=heads.map((d,i)=>({face:d.driverWall29??'front',
      x_m:finite(d.x,'head.'+i+'.x')/1000,y_m:finite(d.y,'head.'+i+'.y')/1000}));
    // The old no-fill setting disables both sealed losses when a wall closes the vent.
    if(t.losses.qa===null&&rect.measure(t.geometry,t.port).gap.blocked)t.losses.ql=null;
    return {input:graph.build({...t,coupling:'none'},positions,series),coupling:t.coupling};
  }
  function fromEffective(q,context={}){return network(q,context).input}
  function fromProject(q,context={}){
    if(!accepts(q))bad('topology','UNSUPPORTED_PROJECT');
    return fromEffective(basis.prepare(q,context),context);
  }
  function solveProject(q,context={}){
    const r=solver.solve(fromProject(q,context));
    r.diagnostics.push(...basis.diagnostics(q),
      {severity:'info',code:'V29_RECT_DUCT',dynamicViscosity_Pa_s:1.81e-5});
    return r;
  }
  function legacy(q){
    const {input,coupling}=network(q,{});
    const plan=graph.inspect(input),emit=flow.instruments(plan),eq={...plan.eq,coupling};
    const probe={omega:q.source13&&Number.isFinite(q.sourceHz13)?2*Math.PI*q.sourceHz13:null,
      resistance:Number.isFinite(q.probeR29)?q.probeR29:0,traceFlow:!!q.probeFlow29};
    const r=duct.run(eq,false,probe,emit,plan.channel);
    const result=ported.toLegacy(r,eq,null,q.tubeId28||1,probe.traceFlow);
    if(!r.duct.blocked)result.limitHz=Math.min(result.limitHz,r.applicability.ductLimit_Hz);
    result.duct3c={mode:'compact',model:duct.model,blocked:r.duct.blocked,
      limit_Hz:r.applicability.ductLimit_Hz,warnings:r.diagnostics.map(x=>x.code)};
    Object.defineProperty(result,'engine3b',{value:duct.model});
    return result;
  }
  return Object.freeze({exclusion,accepts,clearance,geometry,fromEffective,fromProject,solveProject,legacy});
})(typeof module!=='undefined'&&module.exports?require('./project-basis.cjs'):ProjectBasisSI,
   typeof module!=='undefined'&&module.exports?require('./vented-project.cjs'):VentedProject,
   typeof module!=='undefined'&&module.exports?require('./ema-project.cjs'):ArrayProject,
   typeof module!=='undefined'&&module.exports?require('./ema-graph.cjs'):EMAGraphSI,
   typeof module!=='undefined'&&module.exports?require('./ema-flow.cjs'):EMAFlowSI,
   typeof module!=='undefined'&&module.exports?require('./ema.cjs'):ArraySI,
   typeof module!=='undefined'&&module.exports?require('./duct-load.cjs'):DuctLoadSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/rect-duct.cjs'):RectDuctSI);
if(typeof module!=='undefined'&&module.exports)module.exports=DuctProject;
