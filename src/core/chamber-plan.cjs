// SPDX-License-Identifier: AGPL-3.0-only
// Data-only admission. A topology conflict is an error, never a different enclosure.
const ChamberPlanSI=((math,net,base,shape,graph,snapshot,passive)=>{
  'use strict';
  const tau=2*Math.PI,schema='iris.chambers.si/1';
  const {record,number,nonnegative,pos,fields,fail}=base;
  const array=(a,n,k)=>{if(!Array.isArray(a)||a.length!==n)fail('CARDINALITY',k);return a};
  const equal=(v,expected,k)=>{if(v!==expected)fail('TOPOLOGY',k)};
  const validId=(id,k)=>{
    if(typeof id!=='string'||!/^[a-z][a-z0-9_-]{0,23}$/.test(id))fail('IDENTIFIER',k);
  };
  // Explicit support list. A different incidence never selects another model.
  function validate(s){
    const pr=s?.topology==='pr-single';
    record(s,'input',['schema','topology','air','source','listener','frequencies_Hz',
      'driver','connection','heads','geometry','chambers','ducts',...(pr?['radiator']:[])]);
    if(s.schema!==schema)fail('SCHEMA','schema');
    const iso=s.topology==='iso-sealed',series=s.topology==='bp6-series';
    if(!iso&&!series&&!pr&&!['bp4','bp6-parallel'].includes(s.topology))fail('TOPOLOGY','topology');
    const d=record(s.driver,'driver',['fs_Hz','vas_m3','sd_m2','re_ohm','le_H','qms','qes','blocked_RL','count']);
    equal(d.count,1,'driver.count');
    fields(d,'driver',['fs_Hz','vas_m3','sd_m2','re_ohm','qms','qes']);
    nonnegative(d.le_H,'driver.le_H');
    if(d.blocked_RL!==null){
      if(!Array.isArray(d.blocked_RL)||![1,2].includes(d.blocked_RL.length)||d.le_H!==0)fail('COIL_MODEL','driver');
      for(const r of d.blocked_RL)fields(record(r,'branch',['r_ohm','l_H']),'branch',['r_ohm','l_H']);
    }
    fields(record(s.air,'air',['rho_kg_m3','c_m_s']),'air',['rho_kg_m3','c_m_s']);
    const keys=['voltage_Vrms','rs_ohm','hp_Hz','lp_Hz'];
    fields(record(s.source,'source',base.sourceKeys(s.source,[...keys,'phase_rad'])),'source',keys,nonnegative);
    number(s.source.phase_rad,'source.phase_rad',-Math.PI,Math.PI);
    const l=record(s.listener,'listener',['distance_m','angle_rad']);
    pos(l.distance_m,'listener.distance_m');
    number(l.angle_rad,'listener.angle_rad',-Math.PI,Math.PI);
    const f=s.frequencies_Hz;
    if(!Array.isArray(f)||!f.length||f.length>20000)fail('GRID','frequencies_Hz');
    for(let i=0;i<f.length;i++)if(!(Number.isFinite(f[i])&&f[i]>(i?f[i-1]:0)))fail('GRID','frequencies_Hz.'+i);
    const g=s.geometry;
    let direction=[1];
    if(pr){
      // The single external motor is checked in the shared head loop.
      array(s.heads,1,'heads');
    }else if(iso){
      const v=['rearNet_m3','linkNet_m3','rearMax_m','linkMax_m'];
      fields(record(g,'geometry',['kind','layout',...v]),'geometry',v);
      equal(g.kind,'measured-pair','geometry.kind');
      if(!['face','back','tandem'].includes(g.layout))fail('PAIR_ORIENTATION','geometry.layout');
      if(g.rearNet_m3>g.rearMax_m**3||g.linkNet_m3>g.linkMax_m**3)fail('INCONSISTENT_SPAN','geometry');
      direction=g.layout==='face'?[1,-1]:g.layout==='back'?[-1,1]:[1,1];
      if(!['series','parallel'].includes(s.connection))fail('WIRING','connection');
    }else{
      const sizes=['wall_m','divider_m','rearWidth_m'];
      const projected=g!=null&&Object.hasOwn(g,'contour');
      const seat=projected?['contour']:['frame_m','cut_m'];
      const offsets=['rearDepth_m','frontDepth_m','rearObjects_m3','frontObjects_m3'];
      record(g,'geometry',['kind','outer_m',...sizes,...offsets,...seat,'rearDriver_m3','frontDriver_m3']);
      equal(g.kind,'split-rect','geometry.kind');
      for(const a of array(g.outer_m,3,'geometry.outer_m'))pos(a,'geometry.outer_m');
      fields(g,'geometry',sizes);fields(g,'geometry',offsets,nonnegative);
      // Measured dish corrections are signed and must be supplied explicitly.
      fields(g,'geometry',['rearDriver_m3','frontDriver_m3'],number);
      let area;
      if(projected){
        // A panel envelope bounds a centred mount, not an arbitrary bridge.
        if(series)fail('BRIDGE_REQUIRES_ROUND_FRAME','geometry.contour');
        const keys=['depth_m','height_m','cutArea_m2'];
        fields(record(g.contour,'geometry.contour',keys),'geometry.contour',keys);
        area=g.contour.cutArea_m2;
        if(area>g.contour.depth_m*g.contour.height_m)fail('IMPOSSIBLE_CUT','geometry.contour');
      }else{
        pos(g.frame_m,'geometry.frame_m');
        if(g.cut_m!==null)pos(g.cut_m,'geometry.cut_m');
        else if(series)fail('BRIDGE_REQUIRES_CUT','geometry.cut_m');
        // Null is an explicitly unknown legacy hole. Use the flange only
        // as an upper bound on a possible dish. Never assign a cut diameter.
        area=Math.PI*(g.cut_m??g.frame_m)**2/4;
      }
      if(g.frontDriver_m3< -area*(g.rearWidth_m+g.divider_m)||
         g.rearDriver_m3< -area*(g.outer_m[0]-2*g.wall_m-g.rearWidth_m))
        fail('IMPOSSIBLE_POCKET','geometry');
      equal(s.connection,'single','connection');
    }
    // Reserve all chamber names in the PR input, even if a name is not a live node.
    const ids=pr?['rear','outside','front','link']:['rear',iso?'link':'front','outside'];
    const own=(id,k)=>{validId(id,k);if(ids.includes(id))fail('DUPLICATE_ID',k);ids.push(id)};
    array(s.chambers,pr?1:2,'chambers');
    for(const [i,c] of s.chambers.entries()){
      record(c,'chamber',['id','gamma','ql','qa']);
      equal(c.id,ids[i],'chambers.'+i+'.id');
      number(c.gamma,'gamma',1,1.4);
      for(const k of ['ql','qa'])if(c[k]!==null)pos(c[k],k);
      if(c.gamma!==1&&c.qa===null)fail('FILL','gamma');
      if(iso&&c.id==='link'&&(c.gamma!==1||c.qa!==null||c.ql!==null))fail('PAIR_NOT_SEALED','link');
    }
    array(s.heads,direction.length,'heads');
    for(const [i,a] of s.heads.entries()){
      record(a,'head',['id','positive','negative','polarity',...(pr?['xmax_m']:[])]);own(a.id,'head.id');
      const sign=direction[i];
      equal(a.positive,ids[sign===1?i+1:i],'head.positive');
      equal(a.negative,ids[sign===1?i:i+1],'head.negative');
      if(![1,-1].includes(a.polarity))fail('POLARITY','head.polarity');
      if(iso&&i&&a.polarity*sign!==s.heads[0].polarity*direction[0])fail('PAIR_POLARITY','heads.1');
    }
    if(pr){passive.validate(s);own(s.radiator.id,'radiator.id')}
    array(s.ducts,iso||pr?0:s.topology==='bp4'?1:2,'ducts');
    const seats=[];
    for(const link of s.ducts){
      record(link,'duct',['id','from','to','geometry','loss']);own(link.id,'duct.id');
      const {from,to,geometry:p,loss}=link;
      graph.incidence(ids.slice(0,2),from,to);
      const through=from!=='outside'&&to!=='outside',seat=through?'divider':from==='outside'?to:from;
      if(!['front',series?'divider':'rear'].includes(seat)||seats.includes(seat)||
         s.topology==='bp4'&&seat!=='front')fail('DUCT_TOPOLOGY','ducts');
      seats.push(seat);
      if(p?.kind==='face-slot'){
        if(!['bp4','bp6-parallel'].includes(s.topology)||from!==seat||to!=='outside'||g.contour||g.frontObjects_m3||
           s.topology==='bp6-parallel'&&g.rearObjects_m3)
          fail('DUCT_TOPOLOGY','ducts');
        record(p,'duct.geometry',['kind','width_m','height_m','length_m','end_over_d']);
        fields(p,'duct',['width_m','height_m','length_m']);
      }else{
        const dims=through?['y_m','z_m','front_m','rear_m']:['length_m'];
        record(p,'duct.geometry',['kind','bore_m','wall_m','end_over_d',...dims]);
        equal(p.kind,through?'divider-round':'face-round','duct.geometry.kind');
        pos(p.bore_m,'duct.bore_m');nonnegative(p.wall_m,'duct.wall_m');
        fields(p,'duct',dims,nonnegative);
      }
      nonnegative(p.end_over_d,'duct.end_over_d');
      if(loss?.kind==='fixed-Q'&&!through){
        record(loss,'duct.loss',['kind','q']);pos(loss.q,'duct.loss.q');
      }else{
        record(loss,'duct.loss',['kind','resistance_Pa_s_m3']);
        equal(loss.kind,'specified','duct.loss.kind');
        nonnegative(loss.resistance_Pa_s_m3,'duct.loss.resistance');
      }
    }
    return iso;
  }
  // Shared between drafts and compilation. No second calculation of Fb in the UI.
  function measure(s){
    const {air:{rho_kg_m3:rho,c_m_s:c},geometry:g,listener:l}=s;
    const v=s.topology==='pr-single'?passive.measure(s):s.topology==='iso-sealed'?shape.pair(g):shape.split(g,s.ducts);
    const w=g.outer_m?.[0];
    for(const [i,a] of v.cells.entries()){
      a.gamma=s.chambers[i].gamma;
      a.compliance_m3_Pa=a.gamma*a.net_m3/(rho*c*c);
      a.isolated_Hz=null;
    }
    for(const [i,p] of v.routes.entries()){
      const a=v.cells.find(a=>a.id===p.seat);
      p.mass_kg_m4=rho*p.length_m/p.area_m2;
      p.added_kg_m4=rho*p.correction_m/p.area_m2;
      if(a){
        const dx=p.centre_m[0]-w/2;
        p.offset_m=dx;
        p.range_m=Math.hypot(l.distance_m*Math.cos(l.angle_rad),l.distance_m*Math.sin(l.angle_rad)-dx);
        if(a.net_m3>0)a.isolated_Hz=1/(tau*Math.sqrt((p.mass_kg_m4+p.added_kg_m4)*a.compliance_m3_Pa));
      }
      p.gapReference_m=p.slot?p.area_m2/p.perimeter_m:s.ducts[i].geometry.bore_m/4;
    }
    return v;
  }
  function compile(input){
    const s=snapshot.copy(input),iso=validate(s),g=s.geometry,v=measure(s);
    const {driver:d,air:{rho_kg_m3:rho,c_m_s:c}}=s;
    const diagnostics=[];
    const warn=(code,id)=>diagnostics.push({severity:'warning',code,id});
    const pr=s.topology==='pr-single'?passive.prepare(s,v,warn):null;
    if(iso){
      warn('MEASURED_NET_VOLUMES_REQUIRED','geometry');
      if(g.linkNet_m3>=g.rearNet_m3)warn('LINK_IS_NOT_SMALL','link');
    }else if(!pr){
      shape.check(g,v,fail);
      if(g.cut_m===null)warn('UNKNOWN_CUTOUT','geometry.cut_m');
      if(g.frontObjects_m3||g.rearObjects_m3)warn('CHECK_OBJECT_CLEARANCE_SEPARATELY','geometry');
      if(s.topology==='bp6-series')warn('ISOLATED_TUNING_IS_NOT_SYSTEM_POLE','front');
      if(s.listener.distance_m<Math.max(...g.outer_m))warn('CHECK_FAR_FIELD','listener');
    }
    const mechanics=math.motor(d.fs_Hz,d.vas_m3,d.qms,d.qes,d.re_ohm,rho,c,d.sd_m2);
    fields(mechanics,'motor',['R','C','M','bl','bl2','qts']);
    const cells=v.cells.map((a,i)=>{
      const {qa,ql}=s.chambers[i];
      const C=pos(a.compliance_m3_Pa,'cell.C');
      a.lossReference_Hz=pr?pr.info.fixedDriver_Hz:a.isolated_Hz??d.fs_Hz;
      const w=tau*a.lossReference_Hz;
      a.leak_m3_Pa_s=ql===null?0:w*C/ql;
      a.absorption_Pa_s_m3=qa===null?0:1/(qa*w*C);
      return {...a,load:net.chamber(C,null,a.leak_m3_Pa_s,a.absorption_Pa_s_m3)};
    });
    const links=v.routes.map((p,i)=>{
      const loss=s.ducts[i].loss;
      if(!p.internal)pos(p.range_m,'duct.range');
      if(p.clearances_m.some(x=>x<p.gapReference_m))warn('RESTRICTED_END_FIXED_TERMINATION',p.id);
      p.resistance_Pa_s_m3=loss.kind==='specified'?loss.resistance_Pa_s_m3:
        tau*cells.find(c=>c.id===p.seat).isolated_Hz*(p.mass_kg_m4+p.added_kg_m4)/loss.q;
      const load=net.series([{kind:'mass',kg_m4:p.mass_kg_m4},{kind:'mass',kg_m4:p.added_kg_m4},
        {kind:'resistance',Pa_s_m3:p.resistance_Pa_s_m3}]);
      return {...p,load};
    });
    const circuit=graph.compile({...s,mechanics,cells,links:pr?pr.links:links});
    // Exact reflection interchanges equal chambers. The antisymmetric piston
    // source makes the exterior pressures cancel at equal path lengths.
    // Compare constitutive coefficients at floating-point resolution, not dB.
    const same=(x,y)=>Math.abs(x-y)<=16*Number.EPSILON*Math.max(Math.abs(x),Math.abs(y));
    const mirrorNull=s.topology==='bp6-parallel'&&
      same(links[0].range_m,links[1].range_m)&&
      same(links[0].load.mass_kg_m4,links[1].load.mass_kg_m4)&&
      same(links[0].resistance_Pa_s_m3,links[1].resistance_Pa_s_m3)&&
      ['compliance_m3_Pa','leak_m3_Pa_s','absorption_Pa_s_m3'].every(k=>same(cells[0][k],cells[1][k]));
    if(mirrorNull)warn('SYMMETRIC_OUTPUT_NULL','listener');
    const mode=c/(2*Math.max(...cells.map(a=>a.maxSpan_m)));
    const axial=Math.min(mode,...links.map(p=>c/(4*p.effective_m)));
    const limit=Math.min(axial,...links.map(p=>c/(2*tau*p.length_m)));
    pos(limit,'compactLimit');
    if(s.frequencies_Hz.at(-1)>limit)warn('EXTRAPOLATION','frequencies_Hz');
    if(cells.some(a=>a.isolated_Hz>limit))warn('TUNING_OUTSIDE_COMPACT_SCREEN',pr?s.radiator.id:'ducts');
    const applicability={validatedByMeasurement:false,pressureReference_Pa:2e-5,
      radiation:'external-monopoles-2pi-referred-to-listener-distance',feedback:'no-radiation-resistance',
      endModel:iso?'none':'specified-total-end-over-d',lossModel:'shunt-G-series-Ra-fixed-port-R',
      firstAxial_Hz:mode,legacyWindow_Hz:axial,compact_Hz:limit,
      restrictedEnd:diagnostics.some(x=>x.code==='RESTRICTED_END_FIXED_TERMINATION')};
    if(links.some(p=>p.slot))applicability.endModel=links.every(p=>p.slot)?
      'v29-area-total-over-equal-area-diameter':'per-branch-bore-or-equal-area-diameter';
    if(pr){
      applicability.radiation='rigid-baffle-2pi-finite-disks-common-delay-removed';
      applicability.endModel='none';
      applicability.lossModel='shunt-G-series-Ra-fixed-mechanical-Rms';
      applicability.excitation='linear-small-signal';
    }
    return {s,v,cells,links:pr?pr.links:links,circuit,mechanics,diagnostics,applicability,mirrorNull,pr};
  }
  return Object.freeze({schema,compile,measure});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./network.cjs'):NetworkSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/chambers.cjs'):ChamberGeometrySI,
   typeof module!=='undefined'&&module.exports?require('./chamber-circuit.cjs'):ChamberCircuitSI,
   typeof module!=='undefined'&&module.exports?require('./ema-graph.cjs'):EMAGraphSI,
   typeof module!=='undefined'&&module.exports?require('./passive.cjs'):PassiveBranchSI);
if(typeof module!=='undefined'&&module.exports)module.exports=ChamberPlanSI;
