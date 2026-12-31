// SPDX-License-Identifier: AGPL-3.0-only
// Shared strict SI contract and response of a single circular piston in a rectangular enclosure.
const PistonSI=((circuit,network,geo)=>{
  'use strict';
  const pi=Math.PI,tau=2*pi,sqrt2=Math.SQRT2;
  const reference_Pa=2e-5;
  const {amp,arg,mul,sum,div}=circuit;
  const dB=x=>20*Math.log10(x);
  const scale=(x,k)=>[x[0]*k,x[1]*k];

  function fail(code,path){
    const err=new RangeError(code+' ('+path+')');
    err.code=code;err.path=path;
    throw err;
  }
  function record(x,path,keys){
    if(!x||typeof x!=='object'||Array.isArray(x))fail('EXPECTED_RECORD',path);
    for(const k of Object.keys(x))if(!keys.includes(k))fail('UNKNOWN_FIELD',path+'.'+k);
    for(const k of keys)if(!Object.hasOwn(x,k))fail('MISSING_FIELD',path+'.'+k);
    return x;
  }
  // Only voltage sources admit these optional, dimensionless orders.
  function sourceKeys(src,keys){
    for(const key of ['hpOrder','lpOrder'])if(src&&Object.hasOwn(src,key)){
      if(!Number.isInteger(src[key])||src[key]<1||src[key]>4)fail('BUTTERWORTH_ORDER','source.'+key);
      keys.push(key);
    }
    return keys;
  }
  function number(n,path,min=-Infinity,max=Infinity){
    if(!Number.isFinite(n)||n<min||n>max)fail('INVALID_NUMBER',path);
    return n;
  }
  const pos=(n,path)=>number(n,path,Number.MIN_VALUE);
  const fields=(x,path,keys,check=pos)=>{for(const k of keys)check(x[k],path+'.'+k)};
  const nonnegative=(n,path)=>number(n,path,0);

  // The domain deliberately accepts exactly one topology. Do not ignore a
  // second driver, a stale shape token or a quantity with an unknown suffix.
  function validate(s,schema,kind,extra=[]){
    record(s,'input',['schema','geometry','driver','air','losses','source','listener','frequencies_Hz','coupling',...extra]);
    if(s.schema!==schema)fail('SCHEMA','schema');
    const g=record(s.geometry,'geometry',['kind','outer_m','wall_m','driver_m3','brace_m3','ribs_m3','lining','face','x_m','y_m']);
    if(g.kind!==kind)fail('TOPOLOGY','geometry.kind');
    const d=record(s.driver,'driver',['count','fs_Hz','vas_m3','re_ohm','sd_m2','qes','qms','le_H','blocked_RL']);
    if(d.count!==1)fail('TOPOLOGY','driver.count');
    fields(d,'driver',['fs_Hz','vas_m3','re_ohm','sd_m2','qes','qms']);
    nonnegative(d.le_H,'driver.le_H');
    if(d.blocked_RL!==null){
      if(!Array.isArray(d.blocked_RL)||![1,2].includes(d.blocked_RL.length)||d.le_H!==0)fail('COIL_MODEL','driver.blocked_RL');
      for(const b of d.blocked_RL)fields(record(b,'blocked_RL',['r_ohm','l_H']),'blocked_RL',['r_ohm','l_H']);
    }
    fields(record(s.air,'air',['rho_kg_m3','c_m_s']),'air',['rho_kg_m3','c_m_s']);
    const l=record(s.losses,'losses',['gamma','ql','qa']);
    number(l.gamma,'losses.gamma',1,1.4);
    if(l.ql===null&&l.qa===null){
      if(l.gamma!==1)fail('INCONSISTENT_FILL','losses.gamma');
    }else if(extra.length){
      if(l.ql!==null)pos(l.ql,'losses.ql');
      if(l.qa!==null)pos(l.qa,'losses.qa');
      if(l.qa===null&&l.gamma!==1)fail('INCONSISTENT_FILL','losses.gamma');
    }else fields(l,'losses',['ql','qa']);
    const src=['voltage_Vrms','rs_ohm','hp_Hz','lp_Hz'];
    fields(record(s.source,'source',sourceKeys(s.source,[...src])),'source',src,nonnegative);
    record(s.listener,'listener',['distance_m','angle_rad']);
    pos(s.listener.distance_m,'listener.distance_m');
    number(s.listener.angle_rad,'listener.angle_rad',-pi,pi);
    if(!['none','mechanical','trace'].includes(s.coupling))fail('COUPLING','coupling');
    const f=s.frequencies_Hz;
    if(!Array.isArray(f)||!f.length||f.length>100000)fail('GRID','frequencies_Hz');
    for(let i=0;i<f.length;i++)if(!(Number.isFinite(f[i])&&f[i]>(i?f[i-1]:0)))fail('GRID','frequencies_Hz.'+i);
    if(!Array.isArray(g.outer_m)||g.outer_m.length!==3)fail('DIMENSIONS','geometry.outer_m');
    pos(g.wall_m,'geometry.wall_m');
    for(let i=0;i<3;i++)if(pos(g.outer_m[i],'geometry.outer_m.'+i)<=2*g.wall_m)fail('WALL','geometry.wall_m');
    fields(g,'geometry',['driver_m3','brace_m3','ribs_m3'],nonnegative);
    if(!['front','back','left','right','top','bottom'].includes(g.face))fail('MOUNT','geometry.face');
    fields(g,'geometry',['x_m','y_m'],nonnegative);
    const [w,h,depth]=g.outer_m;
    if(g.x_m>((g.face==='left'||g.face==='right')?depth:w)||
       g.y_m>((g.face==='top'||g.face==='bottom')?depth:h))fail('MOUNT_CENTRE_OUTSIDE','geometry');
    if(!Array.isArray(g.lining))fail('LINING','geometry.lining');
    for(const slab of g.lining){
      const keys=['area_m2','thickness_m','porosity','resistivity_Pa_s_m2'];
      fields(record(slab,'lining',keys),'lining',keys);
      if(slab.porosity>1)fail('POROSITY','lining.porosity');
    }
    return g;
  }

  // This is the v29 closed-chamber loss model. An occluded duct has no
  // external flow, but still displaces its own volume in the chamber.
  function closed(s,{V,M,S,liner}){
    const {fs_Hz:fs,vas_m3:vas,qes,qms,re_ohm:re}=s.driver;
    const {ql,qa}=s.losses;
    // The 3A duct can be plugged with either loss independently absent.
    const losses=(ql===null?0:1/ql)+(qa===null?0:1/qa);
    const {fc,qtc,Rbox}=circuit.alignment(fs,vas,V,qes,qms,re,s.source.rs_ohm,losses,M,S,liner);
    pos(fc,'fc_Hz');pos(qtc,'qtc');
    return {outlet:null,window2:null,alignment:{fc_Hz:fc,qtc},Rbox,G:0,Ra:0};
  }

  // This method owns no cache. No supplied object is mutated or retained.
  function piston(g,listener,S,c){
    const {b,normal}=geo.direction(g,listener);
    const disk=circuit.disk(S,b,normal,listener.distance_m,c);
    pos(disk.r,'listener.range_m');
    return disk;
  }

  // Shared pressure, complex quantities and coupling. The alignment supplies
  // a rear network and optional second radiator via an internal assembly.
  function calculate(s,full,volume,model,prefix,assembly,instruments=null){
    const {geometry:g,air:{rho_kg_m3:rho,c_m_s:c},listener,losses,frequencies_Hz:grid}=s;
    const {voltage_Vrms:volts,rs_ohm:rs}=s.source;
    const {fs_Hz:fs,vas_m3:vas,sd_m2:S,qms,qes,re_ohm:re,blocked_RL:branches}=s.driver;
    const diagnostics=[];
    const V=pos(volume.net_m3*losses.gamma,'effective_m3');
    const {C,M,R,bl2,bl,qts}=circuit.motor(fs,vas,qms,qes,re,rho,c,S);
    const liner=g.lining.length?circuit.liningAir(g.lining,V-volume.pores_m3,rho,c):null;
    const Cab=V/(rho*c*c),dist=listener.distance_m;
    const ref=rho*S*bl/(tau*dist*M*(re+rs));
    const disk=instruments?.aperture||piston(g,listener,S,c);
    const max_Hz=c/(2*(Math.max(...g.outer_m)-2*g.wall_m));
    fields({C,M,R,bl2,qts,Cab,ref,max_Hz},'derived',['C','M','R','bl2','qts','Cab','ref','max_Hz']);
    const warn=(code,detail={})=>diagnostics.push({severity:'warning',code,...detail});
    if(grid[grid.length-1]>max_Hz)warn('ABOVE_FIRST_AXIAL_MODE',{max_Hz});
    if(volts===0)warn('NO_EXCITATION');
    if(grid.length<3)warn('NO_DELAY_STENCIL');
    if(liner)warn('LINER_ALIGNMENT_APPROXIMATION');
    if(g.face!=='front')warn('NO_CABINET_SHADOW');
    if(branches)warn('BLOCKED_RL_LOSS_EXCLUDED_FROM_DC_HEATING');
    instruments?.warnings(warn);
    const config=assembly({V,Cab,liner,M,S,warn,instruments});
    const {outlet,window2,alignment,Rbox,G,Ra}=config;
    const rear=network.chamber(Cab,liner,G,Ra);
    const net=network.compile({driver:s.driver,source:s.source,mechanics:{C,M,R,bl,bl2},
      extraResistance:Rbox,front:null,rear,outlet});
    const src=s.coupling==='none'?null:circuit.coupling(undefined,{S,M,C,R,bl,bl2,rs,volts});
    const rows=[],sweep=[],angles=[];
    function sample(f,i=-1){
      const omega=tau*f;
      const step=net.at(f,omega,instruments);
      const {input,coil,a:{Zm,D,Ze,current,forceOverD,velocity,Ud,pressure},Yb,Yp,Up}=step;
      const kernel=disk.response(omega),k2=outlet?window2.response(omega):null;
      const leak=G?mul([-G,0],pressure):null;
      const flow=leak?sum(Ud,leak):Ud;
      const primary=instruments?instruments.mix(step.a,flow,leak,kernel):mul(kernel,flow),aux=outlet?mul(k2,Up):null;
      const pa=mul([0,rho*f],aux?sum(primary,aux):primary);
      const unit=amp(pa),relative_dB=dB(unit/ref);
      const silent=!!instruments&&unit===0;
      if(!silent&&!Number.isFinite(relative_dB))fail('NUMERIC_SINGULARITY','frequency_Hz.'+f);
      if(i<0)return relative_dB;
      const u=instruments?.rotation;
      const transfer=u?mul(pa,[u[0],-u[1]]):pa;
      const ph=silent?null:arg(transfer);
      angles.push(silent?null:i&&angles[i-1]!==null?ph+tau*Math.round((angles[i-1]-ph)/tau):ph);
      sweep.push({f,db:relative_dB,gd:null});
      const a=amp(current)*volts;
      const rms=amp(velocity)*volts/omega;
      // These are also the minimal SI observables needed by a curve view.
      // No legacy scaling or presentation parameters enter this module.
      const row={
        frequency_Hz:f,impedance_ohm:Ze,impedancePhase_rad:arg(Ze),
        transferPhase_rad:ph,relative_dB:silent?null:relative_dB,spl_dB:volts&&!silent?dB(unit*volts/reference_Pa):null,delay_s:null,
        rearPressure_Pa:scale(pressure,-volts),displacementPeak_m:sqrt2*rms,
        displacementTransferPhase_rad:arg(velocity)-pi/2,coilReLoss_W:a*a*re
      };
      if(!Number.isFinite(row.displacementPeak_m)||!Number.isFinite(row.coilReLoss_W)||
         !Number.isFinite(Ze[0])||!Number.isFinite(Ze[1])||
         !Number.isFinite(row.rearPressure_Pa[0])||!Number.isFinite(row.rearPressure_Pa[1])||
         (volts!==0&&!silent&&!Number.isFinite(row.spl_dB)))fail('NUMERIC_OVERFLOW','frequency_Hz.'+f);
      if(full){
        const ia=scale(current,volts),v=scale(velocity,volts),p=scale(pa,volts);
        const uSource=scale(input,volts),uDriver=mul(Ze,ia);
        row.withinAxialLimit=f<=max_Hz;
        row.pressure_Pa=p;row.pressurePhase_rad=volts&&!silent?arg(pa):null;row.pressurePerVolt_Pa_V=transfer;
        row.pressureRms_Pa=amp(p);
        row.velocity_m_s=v;row.volumeFlow_m3_s=scale(Ud,volts);
        row.displacement_m=[v[1]/omega,-v[0]/omega];row.displacementRms_m=rms;
        row.sourceVoltage_V=uSource;row.terminalVoltage_V=uDriver;row.current_A=ia;
        row.sourceActive_W=a*a*(Ze[0]+rs);row.terminalActive_W=a*a*Ze[0];
        row.terminalReactive_var=a*a*Ze[1];row.terminalApparent_VA=amp(uDriver)*a;row.seriesLoss_W=a*a*rs;
        if(![...p,...uDriver,row.sourceActive_W,row.terminalApparent_VA,...row.volumeFlow_m3_s,
             ...row.displacement_m,...uSource].every(Number.isFinite))fail('NUMERIC_OVERFLOW','frequency_Hz.'+f);
      }
      if(full){
        row.energy=network.balance(step,volts,row.sourceActive_W,row.seriesLoss_W,row.coilReLoss_W,re,R,Rbox,G,Ra,!!liner);
        if(!Object.values(row.energy).every(Number.isFinite))fail('NUMERIC_OVERFLOW','balance_W.'+i);
      }
      if(outlet){
        config.capture(row,{step,f,omega,volts,rho,primary,aux,leak,flow,kernel,k2,full});
      }
      if(full&&instruments){
        instruments.detail(row,{step,volts,omega,f,bl,R,Rbox});
        if(!amp(velocity))row.displacementTransferPhase_rad=null;
      }
      if(src){
        const {source,mechanical,reaction}=src.sample({omega,coil,Zm,D,flow:Yb,pressure:[1,0],forceOverD,current,velocity,pa});
        let c1=mul([S,0],source.dv);
        if(G)c1=sum(c1,mul([G,0],source.zin));
        const first=mul(kernel,c1);
        source.h=mul([0,rho*f],outlet?sum(first,mul(k2,mul(Yp,source.zin))):first);
        const relative=div([0,-omega*M],mechanical),gamma=sum([1,0],relative);
        source.frame13={gamma,force:mul(reaction,relative),pa:mul([0,rho*f],mul(kernel,mul([S,0],gamma)))};
        if(s.coupling==='trace'){
          source.outputs15=[{flow:scale(flow,volts),kernel,leak:leak?scale(leak,volts):[0,0]}];
          if(outlet){
            source.outputs15.push({flow:scale(Up,volts),kernel:k2});
            if(full||config.traceFlow)source.flow29=[Ud,Up,leak||[0,0],mul([G+Yp[0]-Yb[0],Yp[1]-Yb[1]],pressure)]
              .map(u=>scale(u,volts));
          }
        }
        row.coupling=source;
      }
      rows.push(row);
    }
    const f3_Hz=circuit.sweep(grid,sample,sweep,angles);
    const hasZero=angles.includes(null);
    if(hasZero)warn('ACOUSTIC_NULL');
    const ductLimit=outlet?config.extensions.duct.quarter_Hz:Infinity;
    for(const code of circuit.cutoffWarnings(sweep,f3_Hz,Math.min(max_Hz,ductLimit)))warn(code);
    for(let i=0;i<rows.length;i++){
      if(hasZero){
        const j=Math.max(1,Math.min(rows.length-2,i));
        if(angles.slice(j-1,j+2).includes(null))continue;
      }
      rows[i].delay_s=sweep[i].gd;
      if(grid.length>=3)number(rows[i].delay_s,'delay_s.'+i);
    }
    return {
      schema:prefix+(full?'.response/1':'.curve/1'),model,diagnostics,
      ...(full?{network:net.describe()}:{}),...config.extensions,
      applicability:{max_Hz,limit:'first-axial-mode',radiation:'rigid-baffle-2pi-equal-area-piston',
        excitation:'linear-small-signal',thermal:'I2Re-only',validation:'computational'},
      reference:{pressure_Pa:reference_Pa,pressurePerVolt_Pa_V:ref,spl_dB:volts?dB(ref*volts/reference_Pa):null,
        commonDelayRemoved_s:dist/c,distanceToPiston_m:disk.r,phasor:'RMS exp(+jwt)'},
      volume:{...volume,effective_m3:V},motor:{mms_kg:M,cms_m_N:C,rms_N_s_m:R,bl_N_A:bl,qts},
      alignment:{...alignment,f3_Hz},rows
    };
  }
  return Object.freeze({validate,sourceKeys,record,fail,fields,number,pos,nonnegative,piston,calculate,closed,grid513:circuit.grid513});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./network.cjs'):NetworkSI,
   typeof module!=='undefined'&&module.exports?require('../geometry/airbox.cjs'):AirBoxSI);
if(typeof module!=='undefined'&&module.exports)module.exports=PistonSI;
