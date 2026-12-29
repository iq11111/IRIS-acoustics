// SPDX-License-Identifier: AGPL-3.0-only
// Public data-only network API. Geometry + listener + SI loads, no project units.
const ArraySI=((graph,m,base,flow,sealed,vented,duct)=>{
  'use strict';
  const schema=graph.schema;
  const model='ema.rect.shared/1';
  // Build diagnostic paths only on a fault. No side state between solves.
  function assertFinite(value){
    if(typeof value==='number'){
      if(!Number.isFinite(value))base.fail('NUMERIC_OVERFLOW','response');
      return;
    }
    if(value===null||typeof value==='string'||typeof value==='boolean')return;
    if(typeof value!=='object')base.fail('OUTPUT_TYPE','response');
    let key;
    try{
      if(Array.isArray(value)){
        for(key=0;key<value.length;key++)assertFinite(value[key]);
      }else{
        for(key of Object.keys(value))assertFinite(value[key]);
      }
    }catch(e){
      if(e.code&&e.path)base.fail(e.code,'response.'+key+e.path.slice(8));
      throw e;
    }
  }
  function solve(input){
    const plan=graph.inspect(input),{s,eq,wiring,single,paths}=plan;
    const emit=flow.instruments(plan);
    const r=plan.channel?duct.run(eq,true,null,emit,plan.channel):
      (plan.opened?vented:sealed).run(eq,true,null,emit);
    const {fs_Hz,vas_m3,qms,qes,re_ohm,sd_m2}=single.driver;
    const d=m.motor(fs_Hz,vas_m3,qms,qes,re_ohm,s.air.rho_kg_m3,s.air.c_m_s,sd_m2);
    const {network:reduction,motor:equivalent,...result}=r;
    result.schema='iris.ema.response/1';result.model=plan.channel?duct.model:model;
    result.wiring={...wiring,paths:paths.map(ids=>ids.map(i=>s.heads[i].id))};
    result.motors=s.heads.map((h,i)=>({id:h.id,model:h.model,polarity:h.polarity,
      bl_N_A:d.bl,mms_kg:d.M,cms_m_N:d.C,rms_N_s_m:d.R,qts:d.qts,sd_m2,
      distance_m:emit.distances[i]}));
    result.network=s;
    // The collective parameters are an exact reduction only in common mode.
    result.collective=emit.different?null:{motor:equivalent,circuit:reduction};
    result.reference.normalization='coherent-all-forward-mass-shelf';
    result.reference.pressurePhase='source-time-origin-minus-common-delay';
    result.reference.transfer='relative-to-input-before-hp-lp';
    result.reference.distanceConvention='first-piston-only-see-motors';
    result.loads={
      chamber:reduction.links.filter(x=>x.from==='rear').map(x=>({...x,from:s.box.node})),
      extraResistancePerHead_N_s_m:reduction.links.find(x=>x.kind==='suspension').extra_N_s_m/s.heads.length,
      driverDisplacementTotal_m3:s.heads.length*s.box.geometry.driver_m3
    };
    result.applicability.displacement='mean-signed-motion-plus-individual';
    result.applicability.radiationLoading='reference-air-in-mms-no-mutual-load';
    result.applicability.sharedAir='uniform-pressure';
    result.applicability.polarity=emit.different?'individual':'uniform';
    if(emit.different){
      result.commonModeEstimate={fc_Hz:r.alignment.fc_Hz,qtc:r.alignment.qtc};
      result.alignment={...result.alignment,fc_Hz:null,qtc:null};
    }
    assertFinite(result);
    return result;
  }
  function diagnose(input){
    try{const {wiring}=graph.inspect(input);return {ok:true,wiring}}
    catch(e){if(e.code&&e.path)return {ok:false,code:e.code,path:e.path};throw e}
  }
  return Object.freeze({schema,model,build:graph.build,solve,diagnose});
})(typeof module!=='undefined'&&module.exports?require('./ema-graph.cjs'):EMAGraphSI,
   typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./ema-flow.cjs'):EMAFlowSI,
   typeof module!=='undefined'&&module.exports?require('./sealed.cjs'):SealedSI,
   typeof module!=='undefined'&&module.exports?require('./vented.cjs'):VentedSI,
   typeof module!=='undefined'&&module.exports?require('./duct-load.cjs'):DuctLoadSI);
if(typeof module!=='undefined'&&module.exports)module.exports=ArraySI;
