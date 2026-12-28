// SPDX-License-Identifier: AGPL-3.0-only
// First-party module factories and a small explicit synthetic project.
const ModuleKit3=((api,circuit)=>{
  'use strict';
  const version='1.0.0',rectId='geometry.rect';
  function rect(){
    const meta={id:rectId,version,api:api.api,role:'geometry',requires:[],
      types:['geometry'],inputs:['rectangular-bounds-m','deductions-m3'],outputs:['rectangular-geometry-si/1'],
      features:['net-volume','six-faces'],labels:['Корпус','Enclosure']};
    function compute(g){
      // Identity projection only. The physical solver owns the air ledger,
      // including deductions that belong to the selected alignment.
      if(!Array.isArray(g.outer_m)||g.outer_m.length!==3||Object.hasOwn(g,'kind'))throw new RangeError('geometry.rect');
      return g;
    }
    return Object.freeze({meta,compute});
  }
  function model(solver,description){
    const {id,labels,kind,outputs,controls,features,initial}=description;
    const meta={id,version,api:api.api,role:'model',requires:[{id:rectId,version}],
      types:['small-signal','complex-frequency'],inputs:[solver.schema],outputs,features,labels,controls,traces:description.traces||[],summary:description.summary,
      limit:description.limit||null,messages:description.messages||{},axes:description.axes||[],csv:description.csv||[]};
    function compute(data,deps){
      if(Object.hasOwn(data,'geometry')||data.schema!==solver.schema)throw new RangeError('Incompatible '+id);
      return solver.solve({...data,geometry:{...deps[rectId],kind}});
    }
    return Object.freeze({meta,compute,initial});
  }
  function setup(linked){
    const registry=api.create(linked);
    const models=linked.filter(t=>t.meta.role==='model');
    function start(input=null){
      const chosen=input?models.find(m=>m.meta.inputs[0]===input.schema):models[0];
      if(!chosen)throw new RangeError('MODEL_UNAVAILABLE');
      const seed=input||chosen.initial();
      const g=seed.geometry;
      const {kind,...shape}=g;
      if(kind!==chosen.initial().geometry.kind)throw new RangeError('GEOMETRY_MISMATCH');
      const options={[rectId]:{enabled:true,data:shape}};
      for(const m of linked){
        const {id,role}=m.meta;
        if(role==='model'){
          // A real editor snapshot may only carry the measured/effective model
          // it actually contains. Never synthesize a missing alignment.
          if(input&&m!==chosen)continue;
          const {geometry:unused,...settings}=m===chosen?seed:m.initial();
          options[id]={enabled:true,data:settings};
        }else if(role==='environment')options[id]={enabled:false,data:m.initial()};
      }
      return registry.createDocument(chosen.meta.id,options);
    }
    return Object.freeze({registry,start});
  }
  // An explicit synthetic example. These values never repair an imported file.
  function sample(schema,kind,losses){
    return {schema,geometry:{kind,outer_m:[.49,.36,.374],wall_m:.018,face:'front',x_m:.158,y_m:.18,
      driver_m3:.0025,brace_m3:0,ribs_m3:0,lining:[]},
      driver:{count:1,fs_Hz:36,vas_m3:.0582,qms:5,qes:.46,re_ohm:3.4,sd_m2:.033,le_H:.0009,blocked_RL:null},
      air:{c_m_s:343,rho_kg_m3:1.204},source:{voltage_Vrms:1,rs_ohm:0,hp_Hz:0,lp_Hz:0},
      listener:{distance_m:1,angle_rad:0},losses,frequencies_Hz:circuit.grid513(),coupling:'none'};
  }
  return Object.freeze({rect,model,setup,sample});
})(typeof module!=='undefined'&&module.exports?require('./registry.cjs'):ModuleAPI3,
   typeof module!=='undefined'&&module.exports?require('../core/transducer.cjs'):TransducerSI);
if(typeof module!=='undefined'&&module.exports)module.exports=ModuleKit3;
