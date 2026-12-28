// SPDX-License-Identifier: AGPL-3.0-only
// Stage 2 public entry point and units. See contracts/sealed-si.schema.json.
const SealedSI=((base,geo)=>{
  'use strict';
  const schema='iris.sealed.si/1',model='sealed.rect.single/1';
  function validate(s){return geo.box(base.validate(s,schema,'rectangular-sealed'))}
  function calculate(s,full,probe=null,instruments=null){
    return base.calculate(s,full,validate(s),model,'iris.sealed',context=>base.closed(s,context),instruments);
  }
  const solve=s=>calculate(s,true);
  const curve=s=>calculate(s,false);
  return Object.freeze({schema,model,solve,curve,run:calculate,validate,grid513:base.grid513});
})(typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/airbox.cjs'):AirBoxSI);
if(typeof module!=='undefined'&&module.exports)module.exports=SealedSI;
