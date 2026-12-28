// SPDX-License-Identifier: AGPL-3.0-only
// Stable stage 2 public projection of v29 sealed projects.
const SealedProject=((SI,basis)=>{
  'use strict';
 function accepts(q){
   return !!q&&!q.vent&&!q.activePR25&&!q.fold&&!q.horn&&!q.bp22&&!q.ortho27&&!q.shape29
     &&!q.twin21&&(!q.isobaric||q.isobaric==='single');
 }
 function fromEffective(q,context={}){
   if(!accepts(q))basis.bad('topology','UNSUPPORTED_PROJECT');
   const input=basis.toSI(q,SI.schema,'rectangular-sealed',context);
   SI.validate(input);
   return input;
 }
 function fromProject(q,context={}){
   if(!accepts(q)||q.vent!==false||q.isobaric!=='single')basis.bad('topology','UNSUPPORTED_PROJECT');
   return fromEffective(basis.prepare(q,context),context);
 }
 function solveProject(q,context={}){
   const r=SI.solve(fromProject(q,context));
   r.diagnostics.push(...basis.diagnostics(q));
   return r;
 }
 function toLegacy(result,input,layout=null){return basis.project(result,input,layout,null)}
 function legacy(q,layout=null){
   const input=fromEffective(q,{layout});
   return toLegacy(SI.curve(input),input,layout);
 }
 const {diagnostics,volumeSI,litreFactor,slabsSI,fillParameters,temperatureFactor,motorPoint,ribSize,ribLitres,effective}=basis;
 return Object.freeze({accepts,fromProject,fromEffective,solveProject,toLegacy,legacy,diagnostics,
   volumeSI,litreFactor,slabsSI,fillParameters,temperatureFactor,motorPoint,ribSize,ribLitres,effective});
})(typeof module!=='undefined'&&module.exports?require('./sealed.cjs'):SealedSI,
   typeof module!=='undefined'&&module.exports?require('./project-basis.cjs'):ProjectBasisSI);
if(typeof module!=='undefined'&&module.exports)module.exports=SealedProject;
