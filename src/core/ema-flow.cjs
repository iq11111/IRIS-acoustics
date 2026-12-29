// SPDX-License-Identifier: AGPL-3.0-only
// Per-call reduction of a verified, balanced electromechanical graph.
// Magnitudes are RMS. Currents point from the source to the return rail.
const EMAFlowSI=((m,base)=>{
  'use strict';
  const {mul,div,amp,arg,sum}=m;
  const scale=(a,k)=>[a[0]*k,a[1]*k];
  const phase=a=>a[0]===0&&a[1]===0?null:arg(a);
  const work=(u,i)=>u[0]*i[0]+u[1]*i[1];
  const square=a=>work(a,a);
  // Unequal polarities excite differential motion. Eliminate each free
  // velocity first, then solve the one shared chamber pressure. No step
  // divides by chamber admittance, even at exact Helmholtz tuning.
  function differential(plan,signs){
    const {paths,pathOf,wiring}=plan;
    const n=signs.length,k=wiring.series;
    const counts=paths.map(path=>path.reduce((a,i)=>a+signs[i],0));
    const total=counts.reduce((a,b)=>a+b,0),squares=counts.reduce((a,b)=>a+b*b,0);
    return (w,input,coil,Y,R,extra,M,C,S,bl,bl2,rs)=>{
      const B=bl/k,area=S/n,Zm=[(R+extra)/n,(w*M-1/(w*C))/n];
      const branch=scale(sum(scale(coil,1/wiring.factor_ohm_ratio),div([B*B,0],Zm)),k);
      const h=div([area*B,0],Zm);
      const D=sum(mul(Zm,Y),[n*area*area,0]);
      const det=sum(mul(branch,D),scale(h,-area*B*squares));
      if(!(amp(det)>0))base.fail('SINGULAR_NETWORK','chamber');
      // Trial terminal voltage 1 V. "pressure" here is -p_rear.
      const load=div([area*B*total,0],det);
      const adm=counts.map(t=>div(sum([1,0],scale(mul(h,load),t)),branch));
      const Ze=div([1,0],adm.reduce(sum,[0,0]));
      const current=div(input,sum(Ze,[rs,0])),u=mul(Ze,current);
      const pressure=mul(load,u),branchI=adm.map(y=>mul(u,y));
      const motions=signs.map((s,i)=>div(sum(scale(branchI[pathOf[i]],s*B),scale(pressure,-area)),Zm));
      const Ud=mul(pressure,Y);
      return {Ze,current,pressure,velocity:scale(Ud,1/S),Ud,branchI,motions};
    };
  }
  // Observe at one microphone. Losses are already in the network, so this
  // radiation integral cannot add a second mechanical or acoustic load.
  function instruments(plan){
    const {s,single,paths,pathOf,wiring}=plan;
    const {air:{c_m_s:c,rho_kg_m3:rho},listener}=single;
    const {sd_m2:area,re_ohm:re}=single.driver;
    const {series:k,parallel:b,factor_ohm_ratio:ratio}=wiring;
    const n=s.heads.length,signs=s.heads.map(x=>x.polarity);
    const different=signs.some(x=>x!==signs[0]);
    const phi=s.source.phase_rad;
    const rotation=phi===0?null:Math.abs(phi)===Math.PI?[-1,0]:[Math.cos(phi),Math.sin(phi)];
    const windows=s.heads.map(h=>base.piston({...single.geometry,...h.mount},listener,area,c));
    // Keep each transfer for the contributions at this frequency.
    let spatial=[];
    function response(w){
      spatial=windows.map(d=>d.response(w));
      if(n===1)return spatial[0];
      const [a,b]=spatial.reduce(sum,[0,0]);
      return [a/n,b/n];
    }
    function mix(a,flow,leak,mean){
      if(!a.motions)return mul(mean,flow);
      const field=spatial.reduce((p,g,i)=>sum(p,mul(g,scale(a.motions[i],area))),[0,0]);
      const bound=spatial.reduce((v,g,i)=>v+area*amp(g)*amp(a.motions[i]),0);
      const z=leak?sum(field,mul(mean,leak)):field;
      return amp(z)<=16*Number.EPSILON*bound?[0,0]:z;
    }
    function electrical(...params){
      const a=m.electrical(...params);
      if(signs[0]===1)return a;
      a.velocity=scale(a.velocity,-1);a.Ud=scale(a.Ud,-1);
      a.pressure=scale(a.pressure,-1);a.forceOverD=scale(a.forceOverD,-1);
      return a;
    }
    const solve=different?differential(plan,signs):electrical;
    function detail(row,{step,volts,omega,f,bl,R,Rbox}){
      const {coil,a}=step,e=row.energy;
      const zcoil=scale(coil,1/ratio),source=row.sourceVoltage_V;
      const perHead=[],sourceCurrent=row.current_A;
      row.sourceVoltagePhase_rad=phase(source);
      row.terminalVoltagePhase_rad=phase(row.terminalVoltage_V);
      row.currentPhase_rad=phase(sourceCurrent);
      row.rearPressurePhase_rad=phase(row.rearPressure_Pa);
      if(rotation){
        // The drive phase changes physical phasors, not the transfer function.
        const undo=[rotation[0],-rotation[1]];
        const v=mul(a.velocity,undo);
        row.displacementTransferPhase_rad=arg(v)-Math.PI/2;
        if(step.Up)row.portFlowTransferPhase_rad=phase(mul(step.Up,undo));
      }
      let dc=0,suspension=0,extra=0,blocked=0;
      const pressureKernel=[0,rho*f];
      const branchI=paths.map((_,j)=>a.branchI?scale(a.branchI[j],volts):scale(sourceCurrent,1/b));
      for(const [i,h] of s.heads.entries()){
        const I=branchI[pathOf[i]].slice();
        const velocity=a.motions?scale(a.motions[i],volts):row.velocity_m_s.slice();
        // In a balanced branch each terminal voltage is U/K. A reversed
        // coil in a mixed string has its own voltage and can return power.
        const B=bl/k*signs[i];
        const V=a.motions?sum(mul(zcoil,I),scale(velocity,B)):scale(row.terminalVoltage_V,1/k);
        const x=[velocity[1]/omega,-velocity[0]/omega],rms=amp(x);
        const flow=scale(velocity,area);
        const p=mul(pressureKernel,mul(spatial[i],flow));
        const watts=work(V,I),heat=n===1?row.coilReLoss_W:square(I)*re,loss=square(I)*(zcoil[0]-re);
        const mechanical=square(velocity)*R/n,box=square(velocity)*Rbox/n;
        dc+=heat;blocked+=loss;suspension+=mechanical;extra+=box;
        const hrow={id:h.id,voltage_V:V,current_A:I,force_N:scale(I,B),
          voltageRms_V:amp(V),currentRms_A:amp(I),currentPhase_rad:phase(I),voltagePhase_rad:phase(V),
          terminalActive_W:watts,terminalReactive_var:V[1]*I[0]-V[0]*I[1],
          terminalApparent_VA:amp(V)*amp(I),coilReLoss_W:heat,blocked_W:loss,
          suspension_W:mechanical,additional_W:box,velocity_m_s:velocity,
          displacement_m:x,displacementRms_m:rms,displacementPeak_m:rms*Math.SQRT2,
          displacementPhase_rad:phase(x),volumeFlow_m3_s:flow,pressure_Pa:p,
          pressurePhase_rad:phase(p),pressureRms_Pa:amp(p)};
        perHead.push(hrow);
      }
      const cone=perHead.reduce((a,h)=>sum(a,h.pressure_Pa),[0,0]);
      const leak=row.leakPressure_Pa||[0,0];
      row.conePressure_Pa=cone;row.conePressureRms_Pa=amp(cone);row.conePressurePhase_rad=phase(cone);
      if(!row.leakPressure_Pa){
        row.leakPressure_Pa=[0,0];row.leakFlow_m3_s=[0,0];row.leakPressurePhase_rad=null;row.leakPressureRms_Pa=0;
        row.primaryPressure_Pa=cone.slice();row.primaryPressurePhase_rad=phase(cone);
      }
      row.heads=perHead;
      row.currentRms_A=amp(sourceCurrent);
      row.sourceVoltageRms_V=amp(source);row.terminalVoltageRms_V=amp(row.terminalVoltage_V);
      row.strings=paths.map((path,i)=>({id:i+1,current_A:branchI[i],voltage_V:path.reduce((a,j)=>sum(a,perHead[j].voltage_V),[0,0])}));
      row.peakMax_m=Math.max(...perHead.map(t=>t.displacementPeak_m));
      row.sourceApparent_VA=amp(source)*amp(sourceCurrent);
      row.sourceReactive_var=source[1]*sourceCurrent[0]-source[0]*sourceCurrent[1];
      row.coilReLoss_W=dc;
      e.blocked_W=blocked;e.suspension_W=suspension;e.additional_W=extra;
      const dissipated=row.seriesLoss_W+dc+blocked+suspension+extra+e.front_W+e.shunt_W+e.leak_W+e.absorption_W+e.liner_W;
      e.residual_W=row.sourceActive_W-dissipated;
      const bound=1e-10*Math.max(1,row.sourceActive_W,dissipated);
      if(row.terminalActive_W < -bound||Math.abs(e.residual_W)>bound||
         Object.values(e).some(x=>x < -bound))base.fail('NON_PASSIVE_OR_UNBALANCED','frequency_Hz.'+f);
      const error=amp(sum(sum(cone,leak),sum(row.portPressure_Pa||[0,0],scale(row.pressure_Pa,-1))));
      const size=perHead.reduce((v,h)=>v+h.pressureRms_Pa,amp(leak)+(row.portPressureRms_Pa||0));
      if(error>1e-10*Math.max(1,size))base.fail('PRESSURE_SUM','frequency_Hz.'+f);
    }
    function warnings(warn){
      if(different)warn('DIFFERENTIAL_MOTION');
      if(s.heads.some(x=>x.mount.face!=='front')&&s.heads[0].mount.face==='front'&&(!single.port||single.port.face==='front'))
        warn('NO_CABINET_SHADOW');
      for(const [i,h] of s.heads.entries()){
        const a=h.mount,r=Math.sqrt(area/Math.PI);
        for(let j=0;j<i;j++){
          const b=s.heads[j].mount;
          if(a.face===b.face&&Math.hypot(a.x_m-b.x_m,a.y_m-b.y_m)<2*r)
            warn('CHECK_EQUIVALENT_DISKS',{ids:[h.id,s.heads[j].id]});
        }
        const p=single.port;
        if(p?.kind==='straight-round'&&p.face===a.face&&Math.hypot(a.x_m-p.x_m,a.y_m-p.y_m)<r+p.bore_m/2+p.wall_m)
          warn('CHECK_APERTURE_OVERLAP',{id:h.id});
      }
    }
    return {different,solve,detail,mix,warnings,rotation,
      aperture:{r:windows[0].r,response},distances:windows.map(d=>d.r),area};
  }
  return Object.freeze({instruments});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI);
if(typeof module!=='undefined'&&module.exports)module.exports=EMAFlowSI;
