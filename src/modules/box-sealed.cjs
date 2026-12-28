// SPDX-License-Identifier: AGPL-3.0-only
const SealedModule3=((kit,solver)=>{
  'use strict';
  function builtIn(){
    const kind='rectangular-sealed';
    return kit.model(solver,{id:'box.sealed',kind,labels:['Закрытый ящик','Sealed box'],
      outputs:['iris.sealed.response/1'],features:['piston','fc','qtc'],controls:[],summary:['fc_Hz','Fc'],
      initial:()=>kit.sample(solver.schema,kind,{gamma:1,qa:null,ql:null})});
  }
  return Object.freeze({builtIn});
})(typeof module!=='undefined'&&module.exports?require('./kit.cjs'):ModuleKit3,
   typeof module!=='undefined'&&module.exports?require('../core/sealed.cjs'):SealedSI);
if(typeof module!=='undefined'&&module.exports)module.exports=SealedModule3;
