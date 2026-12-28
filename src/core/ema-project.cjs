// SPDX-License-Identifier: AGPL-3.0-only
// Explicit v29 -> netlist bridge. This is the only array API that reads
// project fields. No application state is read from its environment.
const ArrayProject=((basis,closed,ported,graph,flow,solver,sealed,vented)=>{
  'use strict';
  const {finite,bad}=basis;
  function seriesCount(n,wire){
    if(n===1&&wire==null)return 1;
    if(wire==='series')return n;
    if(wire==='parallel')return 1;
    const k=typeof wire==='string'&&/^sp[2-5]$/.test(wire)?Number(wire.slice(2)):0;
    if(!k||k>=n||n%k)bad('twin21.wire','UNBALANCED_STRINGS');
    return k;
  }
  function wiring(n,wire){return graph.divisor(n,seriesCount(n,wire))}
  function supported(q){
    if(!q||q.isobaric!=='single'||typeof q.vent!=='boolean')return false;
    const t={...q,twin21:null};
    return t.vent?ported.accepts(t):closed.accepts(t);
  }
  function multi(q){return !!q?.twin21&&supported(q)}
  // The extra v29 records describe placement only. An embedded second
  // motor, a sign or a different local wiring cannot silently disappear.
  function placements(t){
    if(t==null)return [];
    if(t.more!==undefined&&!Array.isArray(t.more))bad('twin21.more');
    const more=t.more||[];
    if(more.length>8)bad('twin21.more','HEAD_COUNT');
    const list=[t,...more];
    for(const [i,h] of list.entries()){
      if(!h||typeof h!=='object'||Array.isArray(h))bad('twin21.'+i);
      for(const field of Object.keys(h)){
        if(['x','y','driverWall29'].includes(field)||!i&&['wire','more'].includes(field))continue;
        bad('twin21.'+i+'.'+field,'UNKNOWN_HEAD_FIELD');
      }
    }
    wiring(1+list.length,t.wire);
    return list;
  }
  function network(q,ctx){
    if(!supported(q))bad('topology','UNSUPPORTED_PROJECT');
    const t=q.twin21;
    const list=[q,...placements(t)];
    const count=list.length,k=wiring(count,t?.wire).series;
    const template=(q.vent?ported:closed).fromEffective({...q,twin21:null},ctx);
    const coupling=template.coupling;
    const positions=list.map((d,i)=>({face:d?.driverWall29??'front',
      x_m:finite(d?.x,'head.'+i+'.x')/1000,y_m:finite(d?.y,'head.'+i+'.y')/1000}));
    return {input:graph.build({...template,coupling:'none'},positions,k),coupling};
  }
  function fromEffective(q,context={}){return network(q,context).input}
  function fromProject(q,context={}){
    if(!supported(q))bad('topology','UNSUPPORTED_PROJECT');
    return fromEffective(basis.prepare(q,context),context);
  }
  function solveProject(q,context={}){
    const r=solver.solve(fromProject(q,context));
    r.diagnostics.push(...basis.diagnostics(q));
    if(q.vent)r.diagnostics.push({severity:'info',code:'V29_TUBE_STOCK',wall_m:.003,dynamicViscosity_Pa_s:1.81e-5});
    return r;
  }
  function legacy(q,layout=null){
    const {input,coupling}=network(q,{layout});
    const plan=graph.inspect(input);
    const emit=flow.instruments(plan);
    const eq={...plan.eq,coupling};
    const probe={omega:q.source13&&Number.isFinite(q.sourceHz13)?2*Math.PI*q.sourceHz13:null,
      resistance:Number.isFinite(q.probeR29)?q.probeR29:0,traceFlow:!!q.probeFlow29};
    const r=(q.vent?vented:sealed).run(eq,false,probe,emit);
    const result=(q.vent?ported:closed).toLegacy(r,eq,layout,q.tubeId28||1,probe.traceFlow);
    Object.defineProperty(result,'engine3b',{value:solver.model});
    return result;
  }
  return Object.freeze({supported,multi,wiring,placements,fromEffective,fromProject,solveProject,legacy});
})(typeof module!=='undefined'&&module.exports?require('./project-basis.cjs'):ProjectBasisSI,
   typeof module!=='undefined'&&module.exports?require('./sealed-project.cjs'):SealedProject,
   typeof module!=='undefined'&&module.exports?require('./vented-project.cjs'):VentedProject,
   typeof module!=='undefined'&&module.exports?require('./ema-graph.cjs'):EMAGraphSI,
   typeof module!=='undefined'&&module.exports?require('./ema-flow.cjs'):EMAFlowSI,
   typeof module!=='undefined'&&module.exports?require('./ema.cjs'):ArraySI,
   typeof module!=='undefined'&&module.exports?require('./sealed.cjs'):SealedSI,
   typeof module!=='undefined'&&module.exports?require('./vented.cjs'):VentedSI);
if(typeof module!=='undefined'&&module.exports)module.exports=ArrayProject;
