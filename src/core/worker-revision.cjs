// SPDX-License-Identifier: AGPL-3.0-only
// Worker replies must match both tokens. A -> B -> A never reuses a token.
// Each application instance owns a clock. No application state in the solver.
const WorkerRevision2=(()=>{
 'use strict';
 function valid(t){
   return !!t&&Number.isSafeInteger(t.projectRevision)&&t.projectRevision>=0&&
     Number.isSafeInteger(t.requestId)&&t.requestId>0;
 }
 function same(a,b){
   return valid(a)&&valid(b)&&a.projectRevision===b.projectRevision&&a.requestId===b.requestId;
 }
 function create(){
   let revision=0,request=0;
   return Object.freeze({
     advance(){revision++;return revision},
     token(){return Object.freeze({projectRevision:revision,requestId:++request})},
     current(t){return valid(t)&&t.projectRevision===revision},
     accept(ticket,answer){return same(ticket,answer)&&ticket.projectRevision===revision}
   });
 }
 return Object.freeze({create,valid,same});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=WorkerRevision2;
