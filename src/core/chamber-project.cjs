// SPDX-License-Identifier: AGPL-3.0-only
// Existing BP4 and direct dual-vent BP6 bridge. No reinterpretation of pairs or measured chambers.
const ChamberProject=((math,basis,circuit,builder,engine)=>{
  'use strict';
  const {amp,arg,mul}=math,{scale,sub}=circuit;
  const tau=2*Math.PI,deg=360/tau;
  const db=x=>20*Math.log10(Math.max(1e-12,x));
  // These are the two historical front-firing designs in v29. Explicit
  // construction here cannot turn a series bandpass into a parallel one.
  function legacyTopology(b){
    if(!b||Array.isArray(b)||![4,6].includes(b.order))return null;
    // The editor format has no routing fields. Never silently discard a
    // bridge, alternate diaphragm, loss model or future module setting.
    const keys=['order','rear','df','dr','lf','lr','qf','qr','pf','pr','end','extra'];
    for(const key of b.order===4?['slot41']:['frontSlot42','rearSlot42']){
      if(!Object.hasOwn(b,key))continue;
      const s=b[key];
      if(!s||Array.isArray(s)||typeof s.active!=='boolean'||
         Object.keys(s).length!==6||![['width',1,3000],['height',1,3000],['length',3,3000],
         ['end',.1,2],['qp',.2,1000]].every(([k,l,h])=>Object.hasOwn(s,k)&&Number.isFinite(s[k])&&s[k]>=l&&s[k]<=h))return null;
      keys.push(key)
    }
    if(b.order===6&&Object.hasOwn(b,'rearEnd42')){
      if(!Number.isFinite(b.rearEnd42)||b.rearEnd42<.1||b.rearEnd42>2)return null;
      keys.push('rearEnd42')
    }
    if(Object.keys(b).some(k=>!keys.includes(k)))return null;
    return b.order===4?'bp4':'bp6-parallel';
  }
  function parts(q,extras){
    const {rearInset_mm,frontInset_mm,rearRibs_L,frontRibs_L}=extras;
    const {bp22:b,t}=q,{gamma,qa}=basis.fillParameters(q);
    const topology=legacyTopology(b);
    if(!topology)basis.bad('bp22','TOPOLOGY');
    if(!!q.contour29!==!!extras.contour)basis.bad('bp22.contour','MISSING_GEOMETRY');
    const seat=q.contour29?{contour:extras.contour}:{frame_m:q.diam/1000,cut_m:q.cut===0?null:q.cut/1000};
    const geometry={kind:'split-rect',outer_m:[q.w/1000,q.h/1000,q.d/1000],wall_m:t/1000,divider_m:t/1000,
      rearWidth_m:b.rear/1000,...seat,
      rearDriver_m3:q.disp/1000,frontDriver_m3:b.extra/1000,rearObjects_m3:(q.brace+rearRibs_L)/1000,
      frontObjects_m3:frontRibs_L/1000,frontDepth_m:frontInset_mm/1000,rearDepth_m:rearInset_mm/1000};
    function port(id,from,D,L,Q,end,a){
      if(!a?.active)return {id,from,to:'outside',geometry:{
        kind:'face-round',length_m:L/1000,bore_m:D/1000,wall_m:.003,end_over_d:end},loss:{kind:'fixed-Q',q:Q}};
      if(q.contour29||q.stiffeners?.length||frontRibs_L||rearRibs_L||b.order===6&&q.brace)
        basis.bad('bp22.'+from,'TOPOLOGY');
      return {id,from,to:'outside',geometry:{kind:'face-slot',
        width_m:a.width/1000,height_m:a.height/1000,length_m:a.length/1000,end_over_d:a.end},
        loss:{kind:'fixed-Q',q:a.qp}}
    }
    const ducts=[port('fp','front',b.df,b.lf,b.pf,b.end,b.slot41??b.frontSlot42)];
    if(b.order===6)ducts.push(port('rp','rear',b.dr,b.lr,b.pr,b.rearEnd42??b.end,b.rearSlot42));
    return {topology,geometry,ducts,
      chambers:[{id:'rear',gamma,qa,ql:b.qr},{id:'front',gamma,qa,ql:b.qf}],
      connection:'single',heads:[{id:'h1',negative:'rear',positive:'front',polarity:1}]};
  }
  function fromEffective(q,extras,grid=math.grid513()){
    if(q.isobaric&&q.isobaric!=='single'||q.vent||q.horn||q.fold||q.activePR25||
       q.foam20||q.ports20||q.twin21||q.shape29||q.slot||q.bend)basis.bad('bp22','TOPOLOGY');
    const {driver,air,source,listener}=basis.toSI(q,builder.schema,'split-rect',{grid});
    return {schema:builder.schema,...parts(q,extras),driver,air,listener,frequencies_Hz:grid,
      source:{...source,phase_rad:0}};
  }
  // The view uses the same geometry ledger, including valid dimension
  // previews while dragging. Invalid previews never authorize a solve.
  function layout(q,extras){
    const b=q.bp22,{gamma,qa}=basis.fillParameters(q);
    const spec=parts(q,extras),v=builder.measure({...spec,air:{c_m_s:q.speed,rho_kg_m3:q.tsData?.bulk==null?1.204:q.tsData.bulk/(q.speed*q.speed)},
      listener:{distance_m:q.dist,angle_rad:q.angle*Math.PI/180}});
    function view(index){
      const a=v.cells[index],front=index===1,port=v.routes.find(p=>p.seat===a.id);
      const inset=a.inset_m*1000,width=a.width_m*1000;
      const x=port?port.centre_m[0]*1000:q.t+(width-inset)/2;
      const slot=port?.slot?(front?b.slot41??b.frontSlot42:b.rearSlot42):null;
      return {...(slot?{slot:{...slot,boards:port.slot.boards.map(a=>a.box_m.map(v=>v*1000)),
        correction:port.correction_m*1000,reference:port.gapReference_m*1000}}:{}),
        D:slot?0:port?(front?b.df:b.dr):0,L:slot?slot.length:port?(front?b.lf:b.lr):0,width,gross:a.gross_m3*1000,
        port:a.displacedByDucts_m3*1000,ribs:front?extras.frontRibs_L:extras.rearRibs_L,
        V:a.net_m3*1000,leff:port?port.effective_m*1000:0,fb:a.isolated_Hz??0,
        area:port?.area_m2??0,x,y:q.h/2,path:port?.range_m??null,inset,
        gap:port?port.clearances_m[0]*1000:q.d-q.t,free:port?port.freeWidth_m*1000:width-inset,
        ql:front?b.qf:b.qr,qp:slot?slot.qp:front?b.pf:b.pr};
    }
    return {front:view(1),rear:view(0),H:q.h-2*q.t,Z:q.d-2*q.t,cut:q.t+b.rear,
      panel:v.dividerEnvelope_m3*1000,gross:v.internalGross_m3*1000,qa,gamma,order:b.order};
  }
  function solve(q,extras,g,roomHz){
    const s=fromEffective(q,extras,roomHz??math.grid513()),plan=builder.compile(s);
    const {R,M,C,bl,qts}=plan.mechanics,ref=engine.reference(plan);
    const {rear,front,gross,gamma,qa}=g;
    const {volts,dist}=q,peak=Math.SQRT2*volts,rho=s.air.rho_kg_m3;
    const limitHz=plan.applicability.legacyWindow_Hz;
    const points=s.frequencies_Hz.map(f=>engine.point(plan,f));
    if(roomHz){
      const rows=points.map(({f,velocity,current,transfer,out})=>{
        const ports=out.map(o=>({dx:o.offset_m,p:mul([0,f*rho*volts],o.flow)}));
        const norm=Math.max(1e-12,...ports.map(v=>amp(v.p)));
        const bpPorts=ports.map(({dx,p:[x,y]})=>({dx,re:x/norm,im:y/norm}));
        const v=velocity[0],w=tau*f;
        const force=scale(sub(mul([R,-1/(w*C)],v),scale(current,bl)),volts);
        return {f,bpPorts,bpBase:db(amp(transfer)*volts/2e-5),spl:db(norm/2e-5),
          phase:0,sourcePhase:0,exc:peak*amp(v)*1000/w,force};
      });
      return {rows,limitHz};
    }
    for(const [j,a] of [rear,front].entries()){
      const cell=plan.cells[j],link=plan.links.find(l=>l.seat===cell.id);
      Object.assign(a,{Cb:cell.compliance_m3_Pa,Mp:link?.load.mass_kg_m4??0,
        Rp:link?.resistance_Pa_s_m3??0,G:cell.leak_m3_Pa_s,Ra:cell.absorption_Pa_s_m3});
    }
    const delays=engine.delays(points);
    const rows=points.map(({f,raw,ports,out,velocity,current:I,pressures,transfer,filter:U},i)=>{
      const [Pr,Pf]=pressures,[Uf,Ur=[0,0]]=ports,v=velocity[0],Z=raw.impedance;
      const pf=out[0].pressure,pr=out[1]?.pressure??[0,0];
      const airF=peak*amp(Uf)/front.area,airR=rear.area?peak*amp(Ur)/rear.area:0;
      const air=Math.max(airF,airR);
      if(!Z)basis.bad('impedance','UNDEFINED_IMPEDANCE');
      return {f,db:db(amp(transfer)/ref),spl:db(amp(transfer)*volts/2e-5),z:amp(Z),zPhase:arg(Z)*deg,
        power:(amp(I)*volts)**2*q.re,exc:peak*amp(v)*1000/(tau*f),air,airF,airR,airMean:air,
        phase:arg(transfer)*deg,gd:(delays[i]??0)*1000,bp29delta:peak*amp(sub(Pf,Pr)),
        wallPa:peak*Math.max(amp(Pf),amp(Pr)),phaseF:arg(pf)*deg,phaseR:rear.area?arg(pr)*deg:null,
        splF:db(amp(pf)*volts/2e-5),splR:rear.area?db(amp(pr)*volts/2e-5):null,
        state22:{I,v,Uf,Ur,Pf,Pr,pf,pr,U}};
    });
    // A legacy curve has a drawing floor of -240 dB. Do not infer a
    // physical peak, delay or passband from a round-off residue.
    const b=plan.mirrorNull?{lower_Hz:null,upper_Hz:null,gridPeak_Hz:null,peak_dB:-240,
      threshold_dB:null,edgePeak:false,split:false}:engine.band(plan,points,limitHz,true);
    if(!b)basis.bad('bp22','NO_RESOLVED_BAND');
    Object.assign(g,{fHi:b.upper_Hz,peakHz:b.gridPeak_Hz,peakDb:b.peak_dB,
      threshold:b.threshold_dB,openPeak:b.edgePeak,split:b.split,cancelled:plan.mirrorNull});
    const net=front.V+rear.V;
    return {bp22:g,gross,net,netEq:net*gamma,gamma,qa,portLitres:front.port+rear.port,eqD:front.slot?Math.sqrt(4*front.area/Math.PI)*1000:front.D,
      leff:front.leff,fb:front.fb,fc:null,qtc:null,qts,f3:b.lower_Hz,rows,mms:M*1000,cms:C*1000,bl,
      portR:front.Rp,portQ:front.qp,limitHz,rDriver:dist,rPort:front.path,refSpl:db(volts*ref/2e-5),
      chambers3d:{topology:s.topology,model:'chambers.compact/1',...plan.applicability,diagnostics:plan.diagnostics}};
  }
  return Object.freeze({legacyTopology,parts,layout,fromEffective,solve});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./project-basis.cjs'):ProjectBasisSI,
   typeof module!=='undefined'&&module.exports?require('./chamber-circuit.cjs'):ChamberCircuitSI,
   typeof module!=='undefined'&&module.exports?require('./chamber-plan.cjs'):ChamberPlanSI,
   typeof module!=='undefined'&&module.exports?require('./chambers.cjs'):ChambersSI);
if(typeof module!=='undefined'&&module.exports)module.exports=ChamberProject;
