// SPDX-License-Identifier: AGPL-3.0-only
// One normalization path for a cold, complete v29 record and explicit
// geometry inputs. The project is never replaced with an effective driver.
const ProjectInputs2=((bridge)=>{
  'use strict';
  const schema='iris.project-inputs/2';
  // This in-memory brand never enters a project or a worker message.
  // The receiving side must prepare its own copy from the original record.
  const paired=Symbol('effective pair');
  const pair=q=>q.isobaric==='parallel'||q.isobaric==='series';
  const shaped=q=>!!(q?.shape29&&!q.bp22&&!q.horn&&!q.fold&&!q.activePR25&&!q.ortho27);
  function invalid(field){
    const err=new RangeError('Требуется подготовка параметров проекта ('+field+').');
    err.code='MISSING_PREPARATION';err.path=field;throw err;
  }
  function applyPair(q,backDisp_L){
    if(!pair(q))return q;
    if(q[paired])invalid('pair already applied');
    const a=q.isobaric==='parallel'?.5:2,back=q.isoLayout22==='back';
    // Signed correction for the measured front pocket in a back-to-back pair.
    if(back&&!Number.isFinite(backDisp_L))invalid('backDisp_L');
    return {...q,...(back?{disp:backDisp_L}:{}),vas:q.vas/2,re:q.re*a,le:q.le*a,pe:2*q.pe,[paired]:true};
  }
  function frame(a){
    if(!a||!['at','u','v','n'].every(k=>Array.isArray(a[k])&&a[k].length===3&&
        [0,1,2].every(i=>Number.isFinite(a[k][i]))))return false;
    // The editor snaps almost horizontal facets to the XZ plane within
    // |ny| > .99999999. Leave room for that tilt but reject collapsed axes.
    const {u,v,n}=a;
    const perp=(x,y)=>Math.abs(x[0]*y[0]+x[1]*y[1]+x[2]*y[2])<.001;
    return [u,v,n].every(x=>Math.abs(Math.hypot(...x)-1)<.001)&&perp(u,v)&&perp(v,n)&&perp(n,u);
  }
  function hasShapeData(p){
    return p.airShapeLitres29!=null||p.apertures29!=null||p.liningAir29!=null||p.portReach29!=null;
  }
  // An air volume without a complete mounting frame is not a valid job.
  // Never reuse a front-baffle transfer for one missing driver or duct.
  function withShape(raw,shape){
    if(!shaped(raw)){
      if(shape||!raw.shape29&&hasShapeData(raw))invalid('shape29');
      return raw;
    }
    if(typeof raw.shape29.kind!=='string'||!raw.shape29.kind)invalid('shape29.kind');
    if(!shape||!(Number.isFinite(shape.airShapeLitres29)&&shape.airShapeLitres29>0))invalid('airShapeLitres29');
    const a=shape.apertures29;
    if(!frame(a?.head)||raw.vent&&!frame(a.pipe)||raw.twin21&&!frame(a.second)||
        raw.twin21?.more?.some((_,i)=>!frame(a.more?.[i])))invalid('apertures29');
    if(raw.vent&&raw.ports20?.length&&!a.pipeIssue){
      const rows=[raw,...raw.ports20];
      if(!Array.isArray(a.pipes)||a.pipes.length!==rows.length||rows.some((r,i)=>{
        const f=a.pipes[i];
        return !frame(f)||f.id!==(i?r.portWall26:raw.shape29.portFacet||'front')||
          f.tubeId28!==r.tubeId28||!Number.isFinite(f.reach)||f.reach<=r.pl
      }))invalid('apertures29.pipes');
    }
    if(raw.foam20){
      const l=shape.liningAir29;
      if(!Array.isArray(l?.slabs)||!(Number.isFinite(l.solid)&&l.solid>=0)||
         !(Number.isFinite(l.pores)&&l.pores>=0))invalid('liningAir29');
    }
    if(raw.vent&&(!Object.hasOwn(shape,'portReach29')||
         !(raw.bend||raw.slot&&(raw.floor||raw.side22))&&
         !(Number.isFinite(shape.portReach29)&&shape.portReach29>0)))invalid('portReach29');
    return raw===shape?raw:{...raw,airShapeLitres29:shape.airShapeLitres29,apertures29:shape.apertures29,
      portReach29:shape.portReach29,liningAir29:shape.liningAir29};
  }
  function prepare(raw,geometry={}){
    if(!raw||typeof raw!=='object'||!geometry||typeof geometry!=='object')invalid('params');
    const q=withShape(raw,geometry.shape);
    return applyPair(bridge.effective(q,geometry),geometry.backDisp_L);
  }
  function packet(params,inputs,g){
    if(params[paired])invalid('cold project required');
    return {schema,params,inputs,g};
  }
  function read(job){
    if(job?.schema!==schema||!job.inputs||!job.params)invalid('job');
    const q=prepare(job.params,job.inputs);
    if(q.fold&&!job.g)invalid('path');
    return {q,g:job.g};
  }
  function checkPair(q){
    if(pair(q)&&!q[paired])invalid('isobaric');
  }
  return Object.freeze({schema,prepare,applyPair,checkPair,packet,read,shaped,withShape,hasShapeData});
})(typeof module!=='undefined'&&module.exports?require('./sealed-project.cjs'):SealedProject);
if(typeof module!=='undefined'&&module.exports)module.exports=ProjectInputs2;
