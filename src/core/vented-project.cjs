// SPDX-License-Identifier: AGPL-3.0-only
// v29 is an adapter only. Tube wall and dynamic viscosity are explicit v29 conventions.
const VentedProject=((SI,basis,tube)=>{
  'use strict';
  const {bad,finite}=basis;
  const deg=180/Math.PI;
  // This predicate only selects topology. Invalid physical values must
  // be reported, not silently switched to an alternative alignment.
  function accepts(q){
    return !!q&&q.vent===true&&!q.activePR25&&!q.fold&&!q.horn&&!q.bp22&&!q.ortho27&&!q.shape29
      &&!q.twin21&&(!q.isobaric||q.isobaric==='single')&&!q.ports20?.length
      &&!q.slot&&!q.bend&&!q.floor&&!q.rib&&!q.fins18?.length
      &&(q.ph29==null||q.ph29===q.pd)&&!q.flare29?.out&&!q.flare29?.in;
  }
  function fromEffective(q,context={}){
    if(!accepts(q))bad('topology','UNSUPPORTED_PROJECT');
    const input=basis.toSI(q,SI.schema,'rectangular-vented',context);
    input.losses.ql=finite(q.ql,'ql');
    input.port={kind:'straight-round',face:q.portWall26??'front',x_m:finite(q.px,'px')/1000,
      y_m:finite(q.py,'py')/1000,bore_m:finite(q.pd,'pd')/1000,length_m:finite(q.pl,'pl')/1000,
      wall_m:0.003,end_over_d:finite(q.end,'end'),dynamicViscosity_Pa_s:1.81e-5,
      wallFriction:q.portFriction,closure:'open'};
    const evaluated=SI.validate(input);
    // In v29, a blocked vent uses the sealed project's loss selector.
    // "none" disables both losses in that alignment. An open vent still
    // uses Ql. This historical convention never applies to native SI data.
    if(evaluated.tube.gap.blocked&&input.losses.qa===null)input.losses.ql=null;
    return input;
  }
  function fromProject(q,context={}){
    if(!accepts(q)||q.isobaric!=='single'||q.slot!==false)bad('topology','UNSUPPORTED_PROJECT');
    return fromEffective(basis.prepare(q,context),context);
  }
  function solveProject(q,context={}){
    const r=SI.solve(fromProject(q,context));
    r.diagnostics.push(...basis.diagnostics(q),
      {severity:'info',code:'V29_TUBE_STOCK',wall_m:.003,dynamicViscosity_Pa_s:1.81e-5});
    if(r.duct.blocked&&basis.fillParameters(q).qa===null)
      r.diagnostics.push({severity:'info',code:'V29_CLOSED_LOSSES_DISABLED'});
    return r;
  }
  function wave(p,id,wall,r){
    const re=p[0],im=p[1];
    return {id,wall,r,re,im,spl:20*Math.log10(Math.max(1e-12,Math.hypot(re,im)/2e-5)),
      phase:Math.atan2(im,re)*180/Math.PI};
  }
  function gapMM(a){
    return {...a,clearance:a.clearance*1000,area:a.area*1e6,perimeter:a.perimeter*1000,
      reference:a.reference*1000,throat:a.throat*1e6,outlet:a.outlet*1e6,land:a.land*1000,
      extra:a.extra===null?null:a.extra*1000,leff0:a.leff0*1000};
  }
  function toLegacy(result,input,layout=null,id=1,trace=false){
    const {duct:d,portLoss:z,reference,alignment:{fb_Hz:fb}}=result;
    const {geometry:g,port:p}=input;
    function project(row,t){
      if(d.blocked)return;
      row.portR=t.portResistance_Pa_s_m3;
      row.waves28=[wave(t.primaryPressure_Pa,0,g.face,reference.distanceToPiston_m),
        wave(t.portPressure_Pa,id,p.face,d.distance_m)];
      row.uArg29=[t.portFlowTransferPhase_rad??0];
      row.airMean=row.airL=row.airR=t.portVelocityPeak_m_s;
      if(p.route==='elbow')row.airTurn=row.airMean;
      row.airGap=t.gapVelocityPeak_m_s;row.air=Math.max(row.airMean,row.airGap);
      if(!trace&&row.source13?.flow29){
        const {flow29,...rest}=row.source13;
        row.source13=rest;
      }
    }
    const r=basis.project(result,input,layout,project);
    const gap={...gapMM(d.gap||tube.measure(g,p).gap),fb0:d.fbFree_Hz};
    if(!d.blocked){
      gap.loss=z.slit_Pa_s_m3;gap.mass=d.restricted?d.nominalMass_kg_m4-d.baseMass_kg_m4:0;
      gap.dynamicMass=z.slitReactive_Pa_s_m3/(fb*2*Math.PI);gap.q=z.gapQ;
      r.eqD=(p.kind==='rect-duct'?Math.sqrt(4*d.area_m2/Math.PI):p.bore_m)*1000;r.leff=d.effectiveLength_m*1000;r.fb=fb;
      r.rPort=d.distance_m;r.portQ=z.q;r.portR=z.resistance_Pa_s_m3;
      r.portLoss.length=(d.length_m??p.length_m)*1000;
      if(p.wallFriction){
        r.portLoss={enabled:true,length:(d.length_m??p.length_m)*1000,
          parts:[{area:d.area_m2*1e6,perimeter:d.perimeter_m*1000,length:(d.length_m??p.length_m)*1000,
             shared:false,mass:d.baseMass_kg_m4,r:z.wall_Pa_s_m3}],
          deltaMm:z.skinDepth_m*1000,minRadiusMm:d.area_m2*1000/d.perimeter_m};
      }
    }
    r.gap13=gap;r.portLitres=d.displacement_m3*1000;
    return r;
  }
  function legacy(q,layout=null){
    const input=fromEffective(q,{layout});
    const probe={omega:q.source13&&Number.isFinite(q.sourceHz13)?2*Math.PI*q.sourceHz13:null,
      resistance:Number.isFinite(q.probeR29)?q.probeR29:0,traceFlow:!!q.probeFlow29};
    return toLegacy(SI.curve(input,probe),input,layout,q.tubeId28||1,probe.traceFlow);
  }
  return Object.freeze({gapMM,accepts,fromEffective,fromProject,solveProject,toLegacy,legacy});
})(typeof module!=='undefined'&&module.exports?require('./vented.cjs'):VentedSI,
   typeof module!=='undefined'&&module.exports?require('./project-basis.cjs'):ProjectBasisSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/tube.cjs'):TubeSI);
if(typeof module!=='undefined'&&module.exports)module.exports=VentedProject;
