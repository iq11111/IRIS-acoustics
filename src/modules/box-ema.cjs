// SPDX-License-Identifier: AGPL-3.0-only
// Native 3B descriptor. No dependency from the network onto the project registry.
const ArrayModule3B=((api,kit,solver)=>{
  'use strict';
  const id='box.ema',version='1.0.0',rectId='geometry.rect';
  function builtIn(){
    const meta={id,version,api:api.api,role:'model',requires:[{id:rectId,version}],
      types:['small-signal','complex-frequency'],inputs:[solver.schema],
      outputs:['iris.ema.response/1'],labels:['Общая камера','Shared chamber'],
      features:['identical-1-10','balanced-strings','signed-heads','sealed','straight-round','per-head-pressure',
        'rect-duct-v1','single-elbow','stepped-sleeve','compact-inertance']};
    function compute(data,deps){
      const {box}=data;
      if(!box||Object.hasOwn(box,'geometry')||Object.keys(box).some(k=>!['node','kind','losses'].includes(k)))
        throw new RangeError('box.ema geometry must be supplied once');
      const geometry={kind:box.kind,...deps[rectId]};
      return solver.solve({...data,box:{node:box.node,geometry,losses:box.losses}});
    }
    return Object.freeze({meta,compute});
  }
  function setup(){
    const registry=api.create([kit.rect(),builtIn()]);
    function start(input){
      const review=solver.diagnose(input);
      if(!review.ok)throw Object.assign(new RangeError(review.code),review);
      const {node,geometry:{kind,...shape},losses}=input.box;
      return registry.createDocument(id,{
        [rectId]:{enabled:true,data:shape},
        [id]:{enabled:true,data:{...input,box:{node,kind,losses}}}
      });
    }
    function solve(input){
      const response=registry.run(start(input));
      if(!response.ok)throw new RangeError('Inactive box.ema');
      return response.result;
    }
    return Object.freeze({registry,start,solve});
  }
  return Object.freeze({builtIn,setup});
})(typeof module!=='undefined'&&module.exports?require('./registry.cjs'):ModuleAPI3,
   typeof module!=='undefined'&&module.exports?require('./kit.cjs'):ModuleKit3,
   typeof module!=='undefined'&&module.exports?require('../core/ema.cjs'):ArraySI);
if(typeof module!=='undefined'&&module.exports)module.exports=ArrayModule3B;
