// SPDX-License-Identifier: AGPL-3.0-only
// Reduced electro-mechano-acoustic network. One gyrator and an ideal
// two-face piston transformer. RMS with exp(+jwt), passive sign convention.
const NetworkSI=((math)=>{
  'use strict';
  const api='iris.ema/1';
  const {sum,div,mul,amp}=math;
  function bad(path){
    const e=new RangeError('INVALID_ELEMENT ('+path+')');
    e.code='INVALID_ELEMENT';e.path=path;throw e;
  }
  function passive(x,name){if(!(Number.isFinite(x)&&x>=0))bad(name);return x}
  // A power port couples one effort and its conjugate flow. Choose units
  // by domain; never accept arbitrary labels or a mapping from a project.
  function node(id,domain){
    if(typeof id!=='string'||!/^[a-z][a-z0-9._-]{0,63}$/.test(id))bad('node.id');
    if(domain==='electrical')return Object.freeze({id,domain,effort:'V',flow:'A'});
    if(domain==='mechanical')return Object.freeze({id,domain,effort:'N',flow:'m/s'});
    if(domain==='acoustic')return Object.freeze({id,domain,effort:'Pa',flow:'m3/s'});
    bad('node.domain');
  }
  function check(n,domain){
    if(n?.domain!==domain)bad('link.'+domain);
    const ref=node(n.id,n.domain);
    if(ref.effort!==n.effort||ref.flow!==n.flow)bad('node.units');
  }
  function gyrator(e,m,bl){
    check(e,'electrical');check(m,'mechanical');
    if(e.id===m.id||!passive(bl,'Bl'))bad('gyrator');
    return Object.freeze({kind:'gyrator',from:e.id,to:m.id,bl_N_A:bl});
  }
  function piston(m,a,signedArea){
    check(m,'mechanical');check(a,'acoustic');
    if(m.id===a.id||!Number.isFinite(signedArea)||!signedArea)bad('piston');
    return Object.freeze({from:m.id,to:a.id,kind:'piston',ratio_m2:signedArea});
  }
  // One driver template. The same typed incidence is used by the
  // reduction and its audit trail. This is not a general graph interpreter.
  function driverPorts(bl,sd){
    const amp=node('amp','electrical'),e=node('coil','electrical');
    const m=node('moving','mechanical'),a=node('front','acoustic'),b=node('rear','acoustic');
    passive(sd,'Sd');
    return {nodes:[amp,e,m,a,b],motor:gyrator(e,m,bl),forward:piston(m,a,sd),back:piston(m,b,-sd)};
  }
  // A serial acoustic branch. Its load is evaluated only when connected.
  // Separation of physical mass from termination makes the latter explicit.
  function series(elements){
    if(!Array.isArray(elements)||!elements.length)bad('series');
    let m=0,r=0,k=0;const marks=[];
    for(const e of elements){
      if(!e||Object.keys(e).length!==2)bad('series.element');
      switch(e.kind){
        case 'resistance':r+=passive(e.Pa_s_m3,e.kind);break;
        case 'mass':case 'radiationMass':m+=passive(e.kg_m4,e.kind);break;
        case 'compliance':k+=1/(passive(e.m3_Pa,e.kind)||bad(e.kind));break;
        default:bad('series.kind');
      }
      marks.push(Object.freeze({...e}));
    }
    passive(m+r+k,'series.total');
    return Object.freeze({elements:Object.freeze(marks),
      impedance:w=>{if(!(Number.isFinite(w)&&w>0))bad('omega');return [r,w*m-k/w]},
      mass_kg_m4:m,resistance_Pa_s_m3:r});
  }
  // Compliance and Ra in series, leak in parallel. The optional porous
  // admittance replaces the whole compliance. It never adds a second Cab.
  function chamber(Cab,liner,G,Ra){
    if(!passive(Cab,'Cab'))bad('Cab');
    passive(G,'G');passive(Ra,'Ra');
    const air=liner||((w)=>[0,w*Cab]);
    if(!Ra&&!G)return Object.freeze({Cab,G,Ra,admittance:air});
    function admittance(w){
      if(!liner){
        const x=w*Cab,loss=x*Ra,b=x/(1+loss*loss);
        return [G+b*loss,b];
      }
      const [a,b]=air(w),r=1+a*Ra,j=b*Ra,d=r*r+j*j;
      return [G+(a*r+b*j)/d,b/d];
    }
    return Object.freeze({Cab,G,Ra,admittance});
  }
  // Fixed incidence for one motor, two diaphragm faces and two radiation
  // terminals. The passive networks are reduced before the gyrator solve.
  // A network is built only by trusted adapters, never by serialized code.
  function compile({driver,source,mechanics,extraResistance,front,rear,outlet}){
    const {re_ohm:re,le_H:le,sd_m2}=driver;
    const rl=driver.blocked_RL===null?null:driver.blocked_RL?.map(branch=>{
      if(!passive(branch.r_ohm,'RL.R')||!passive(branch.l_H,'RL.L'))bad('RL');
      return {r_ohm:branch.r_ohm,l_H:branch.l_H};
    });
    if(!Array.isArray(rl)&&rl!==null||rl&&(!rl.length||le!==0))bad('RL');
    const {rs_ohm:rs,hp_Hz:hp,lp_Hz:lp}=source;
    const orders={hpOrder:math.filterOrder(source.hpOrder===undefined?2:source.hpOrder),
      lpOrder:math.filterOrder(source.lpOrder===undefined?2:source.lpOrder)};
    const {R,M,C,bl2}=mechanics;
    const ports=driverPorts(mechanics.bl,sd_m2);
    const S=ports.forward.ratio_m2,bl=ports.motor.bl_N_A;
    if(Math.abs(bl2-bl*bl)>4*Number.EPSILON*bl2||!Number.isFinite(bl*bl))bad('Bl.squared');
    for(const a of [le,rs,hp,lp])passive(a,'circuit');
    passive(extraResistance,'Rbox');
    for(const v of [re,S,M,C,R,bl,bl2])if(!passive(v,'motor'))bad('motor');
    if(!rear||!rear.admittance)bad('rear');
    if(front!==null&&!front?.impedance)bad('front');
    if(outlet!==null&&!outlet?.impedance)bad('shunt');
    // pRear is physical compression. v > 0 increases rear cavity volume.
    // Motor sees Sd*(pFront - pRear), with pFront=Zfront*Sd*v.
    // Keep Yb rather than invert it. At a lossless antiresonance Yb can vanish.
    function at(f,w=2*Math.PI*f,instruments=null){
      if(!(f>0&&w>0&&Number.isFinite(w)&&Math.abs(w-2*Math.PI*f)<=3*Number.EPSILON*w))bad('frequency');
      const drive=math.stimulus(f,hp,lp,orders);
      const input=instruments?.rotation?mul(drive,instruments.rotation):drive;
      const coil=rl?sum([re,0],math.blocked(rl,w)):[re,w*le];
      const zf=front?front.impedance(w):null;
      if(front&&(!zf||!Number.isFinite(zf[0])||!Number.isFinite(zf[1])||zf[0]<0))bad('front.impedance');
      const back=rear.admittance(w);
      let Yb=back,Yp=null,z=null;
      if(outlet){
        z=outlet.impedance(w);
        if(!Number.isFinite(z[0]+z[1])||z[0]<0||(z[0]===0&&z[1]===0))bad('shunt.impedance');
        Yp=div([1,0],z);Yb=sum(back,Yp);
      }
      const a=(instruments?.solve||math.electrical)(w,input,coil,Yb,R,extraResistance,M,C,S,bl,bl2,rs,zf);
      const Up=outlet?mul([-Yp[0],-Yp[1]],a.pressure):null;
      return {a,coil,input,Yb,Yp,z,zf,Up,back};
    }
    function describe(){
      const nodes=ports.nodes.slice();
      const links=[
        {from:'amp',to:'coil',kind:'series',resistance_ohm:rs},
        {...ports.motor,re_ohm:re,le_H:le,
         blocked_RL:rl?rl.map(x=>({...x})):null},
        {from:'moving',kind:'suspension',R_N_s_m:R,M_kg:M,C_m_N:C,extra_N_s_m:extraResistance},
        ports.forward,ports.back,
        {from:'front',kind:'termination',elements:front?front.elements:[],loading:front?'explicit':'reference-in-Mms'},
        {from:'rear',kind:'chamber',m3_Pa:rear.Cab,series_Pa_s_m3:rear.Ra},
        {from:'rear',kind:'leak',m3_Pa_s:rear.G}];
      if(outlet)links.push({from:'rear',kind:'shunt',elements:outlet.elements});
      return {api,nodes,links};
    }
    return Object.freeze({at,describe});
  }
  // Real power absorbed at each dissipative branch. Radiation at the
  // observation point is not an extra loss when the fitted driver includes it.
  function balance(step,volts,sourceW,seriesW,coilW,re,R,Rbox,G,Ra,lined){
    const {a,coil,z,zf,Up,back}=step;
    const sq=z=>z[0]*z[0]+z[1]*z[1];
    const scale=volts*volts;
    const pm=sq(a.pressure)*scale,vs=sq(a.velocity)*scale;
    const blocked_W=(coil[0]-re)*sq(a.current)*scale;
    const suspension_W=R*vs,additional_W=Rbox*vs;
    const front_W=zf?zf[0]*sq(a.Ud)*scale:0;
    const shunt_W=z?z[0]*sq(Up)*scale:0;
    const leak_W=pm*G;
    const chamber_W=(back[0]-G)*pm;
    const absorption_W=Ra*pm*((back[0]-G)**2+back[1]**2);
    // Do not attribute subtraction roundoff to nonexistent material.
    const liner_W=lined?chamber_W-absorption_W:0;
    const residual_W=sourceW-(seriesW+coilW+blocked_W+suspension_W+additional_W+front_W+shunt_W+leak_W+absorption_W+liner_W);
    return {blocked_W,suspension_W,additional_W,front_W,shunt_W,leak_W,absorption_W,liner_W,residual_W};
  }
  return Object.freeze({api,node,gyrator,piston,series,chamber,compile,balance});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI);
if(typeof module!=='undefined'&&module.exports)module.exports=NetworkSI;
