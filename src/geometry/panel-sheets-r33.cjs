// SPDX-License-Identifier: AGPL-3.0-only
// One outward view per actual slab. Right cross down points into the box.
// Signs describe increasing drawing coordinates, never camera state.
const PanelSheets33=((response)=>{
 'use strict';
 function collect(g,raw){
   const dirs=[['left','right'],['top','bottom'],['front','back']];
   function sheet(face,i,si,j,sj,k){
     const board=g.boards[face],{size,min,max}=board;
     const W=size[i],H=size[j],t=size[k];
     function coord(axis,sign,p){return sign>0?p[axis]-min[axis]:max[axis]-p[axis]}
     const edges=[],joints=[];
     for(const [axis,sign] of [[i,si],[j,sj]]){
       for(const high of [sign<0,sign>0]){
         const id=dirs[axis][Number(high)];
         const inset=high?max[axis]-g.inside[axis]:-min[axis];
         if(Math.abs(inset)>1e-12&&Math.abs(inset-g.wall[id])>1e-12)throw RangeError('wall.invalid');
         edges.push(id);joints.push(Math.max(0,inset))
       }
     }
     const holes=[];
     function cut(type,point,r){
       const u=coord(i,si,point),v=coord(j,sj,point);
       if(Math.min(u,W-u,v,H-v)<r-1e-12)throw RangeError('wall.invalid');
       holes.push({type,u,v,r,oppositeU:W-u,oppositeV:H-v})
     }
     const s=g.seat;
     if(face==='front')cut('driver',s.center,s.bore);
     if(g.port?.face===face)cut('port',g.port.mouth,g.port.R);
     const removed=holes.reduce((sum,h)=>sum+Math.PI*h.r*h.r*t,0)+
       (face==='front'?Math.PI*(s.rim**2-s.bore**2)*s.rebate:0);
     if(!(t>0&&W>0&&H>0&&Math.abs(t-g.wall[face])<1e-12&&
         Math.abs(board.solid_m3-(W*H*t-removed))<1e-12))throw RangeError('wall.invalid');
     const mass=response.evaluate(g,face,raw);
     return {face,W,H,t,edges,joints,holes,kg:mass.panel_kg??null}
   }
   const parts=[
     sheet('front',0,1,1,1,2),sheet('back',0,-1,1,1,2),
     sheet('left',2,-1,1,1,0),sheet('right',2,1,1,1,0),
     sheet('top',0,1,2,-1,1),sheet('bottom',0,1,2,1,1)
   ];
   const mass=response.evaluate(g,'front',raw),s=g.seat,p=g.port;
   return {parts,inside:g.inside.slice(),outer:g.outer.slice(),kg:mass.shell_kg??null,
     density:mass.rho_kg_m3??null,
     seat:{ring:s.ring,rebate:s.rebate,depth:s.depth,bore:s.bore,rim:s.rim,
       ringKg:mass.ring_kg??null,removedKg:mass.rebateRemoved_kg??null},
     tube:p?{face:p.face,r:p.r,R:p.R,length:p.length,reach:p.reach,kg:p.kg}:null}
 }
 return Object.freeze({collect})
})(typeof module!=='undefined'&&module.exports?require('./panel-response-r30.cjs'):PanelResponseR30);
if(typeof module!=='undefined'&&module.exports)module.exports=PanelSheets33;
