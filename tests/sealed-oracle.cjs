// SPDX-License-Identifier: AGPL-3.0-only
// An independent on-axis oracle. No calls to the DSP or T/S helpers under test.
'use strict';
const assert=require('node:assert/strict');
const rules=require('./sealed-acceptance.json');
const c=rules.caseSI;
const tau=2*Math.PI;
function fixture(Le=c.ideal_le_H){
  const [w,h]=c.outer_m;
  return {schema:'iris.sealed.si/1',
    geometry:{kind:'rectangular-sealed',outer_m:c.outer_m.slice(),wall_m:c.panel_m,face:'front',
      x_m:w/2,y_m:h/2,driver_m3:c.driver_m3,brace_m3:0,ribs_m3:0,lining:[]},
    driver:{count:1,fs_Hz:c.fs_Hz,vas_m3:c.vas_m3,qms:c.qms,qes:c.qes,re_ohm:c.re_ohm,sd_m2:c.sd_m2,le_H:Le,blocked_RL:null},
    air:{c_m_s:c.c_m_s,rho_kg_m3:c.rho_kg_m3},
    losses:{gamma:1,ql:null,qa:null},listener:{distance_m:c.distance_m,angle_rad:c.angle_rad},
    source:{voltage_Vrms:c.voltage_Vrms,rs_ohm:c.rs_ohm,hp_Hz:0,lp_Hz:0},
    frequencies_Hz:Array.from({length:513},(_,i)=>10*100**(i/512)),coupling:'none'};
}

const phase=z=>Math.atan2(z[1],z[0]),mag=z=>Math.hypot(...z);
const product=([a,b],[x,y])=>[a*x-b*y,a*y+b*x];
const times=(k,[a,b])=>[k*a,k*b];
const inverse=([a,b])=>[a/(a*a+b*b),-b/(a*a+b*b)];
const db=x=>20*Math.log10(x);
const S=c.sd_m2,r=c.distance_m,rho=c.rho_kg_m3,ws=tau*c.fs_Hz;
const V=c.outer_m.reduce((v,n)=>v*(n-2*c.panel_m),1)-c.driver_m3;
const wc=ws*Math.sqrt(1+c.vas_m3/V);
const Qtc=wc/ws/(1/c.qes+1/c.qms);
const M=rho*(c.c_m_s*S/ws)**2/c.vas_m3,BL=Math.sqrt(M*ws*c.re_ohm/c.qes);
const ref=rho*S*BL/(tau*r*M*c.re_ohm);

// Integral of exp(-jk(R-r))/R over the disk. In polar coordinates R dR
// replaces radius d(radius). The removable small-k limit is taken analytically.
function disk(f){
  const aa=S/Math.PI,dr=aa/(Math.sqrt(r*r+aa)+r),half=Math.PI*f*dr/c.c_m_s;
  return times(2*dr/aa*Math.sin(half)/half,[Math.cos(half),-Math.sin(half)]);
}
function observer(f,flow){
  return product([0,f*rho],product(flow,disk(f)));
}
function oracle(f){
  const w=tau*f,Re=c.re_ohm;
  // Closed-form second-order solution for a voltage source, Le=Rs=0.
  const den=[wc*wc-w*w,w*wc/Qtc];
  const x=times(BL*c.voltage_Vrms/(Re*M),inverse(den));
  const flow=product([0,S*w],x);
  const mech=[M*ws/c.qms,M*(w*w-wc*wc)/w];
  const motional=times(BL*BL,inverse(mech));
  const z=[Re+motional[0],motional[1]];
  const h=times(-w*w*r,product(inverse(den),disk(f)));
  return {z,x,flow,p:times(ref*c.voltage_Vrms,h),response:db(mag(h)),
    i:times(c.voltage_Vrms,inverse(z))};
}

function report(tolerances){
  const maxima={},peak={},samples={};
  let count=0;
  function check(name,unit,x,y,f){
    if(Array.isArray(y)){
      assert.equal(x.length,y.length,name);
      for(let j=0;j<y.length;j++)check(name,unit,x[j],y[j],f);
      return;
    }
    const [absolute,relative]=tolerances[unit]||tolerances.default;
    const err=Math.abs(x-y),limit=absolute+relative*Math.max(Math.abs(x),Math.abs(y));
    assert.ok(Number.isFinite(err)&&err<=limit,JSON.stringify({name,unit,x,y,err,limit,f}));
    if(!(name in maxima)||maxima[name]<err){maxima[name]=err;peak[name]=f??null}
    samples[name]=(samples[name]||0)+1;
    count++;
  }
  return {check,summary:()=>({count,maxima,peak,samples})};
}

function analytical(result){
  const rec=report(rules.theory),test=rec.check;
  test('Fc_Hz','fc_Hz',result.alignment.fc_Hz,wc/tau);
  test('Qtc','qtc',result.alignment.qtc,Qtc);
  test('net_m3','default',result.volume.net_m3,V);
  test('Mms_kg','default',result.motor.mms_kg,M);
  test('BL_N_A','default',result.motor.bl_N_A,BL);
  test('Pa_V','Pa',result.reference.pressurePerVolt_Pa_V,ref);
  assert.equal(result.reference.pressure_Pa,c.p_ref_Pa);
  assert.equal(result.rows.length,513);
  for(const [i,t] of result.rows.entries()){
    const f=10*100**(i/512),a=oracle(f);
    assert.equal(t.frequency_Hz,f);
    test('Z_ohm','ohm',t.impedance_ohm,a.z,f);
    test('Z_phase_rad','rad',t.impedancePhase_rad,phase(a.z),f);
    test('Pa','Pa',t.pressure_Pa,a.p,f);
    test('p_phase_rad','rad',t.pressurePhase_rad,phase(a.p),f);
    test('H_dB','dB',t.relative_dB,a.response,f);
    test('SPL_dB','dB',t.spl_dB,db(mag(a.p)/c.p_ref_Pa),f);
    test('X_m','m',t.displacement_m,a.x,f);
    test('Xrms_m','m',t.displacementRms_m,mag(a.x),f);
    test('Xpeak_m','m',t.displacementPeak_m,mag(a.x)*Math.SQRT2,f);
    test('I_A','default',t.current_A,a.i,f);
    test('flow_m3_s','default',t.volumeFlow_m3_s,a.flow,f);
    test('terminal_W','W',t.terminalActive_W,c.voltage_Vrms*a.i[0],f);
    test('coil_W','W',t.coilReLoss_W,c.re_ohm*mag(a.i)**2,f);
  }
  return rec.summary();
}

module.exports={fixture,analytical,observer,report,phase,mag,db,ref,wc,Qtc,oracle};
