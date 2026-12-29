// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// An independent reference for the supplied *synthetic* fixtures. No imports
// from src. Solve simultaneous equations rather than reducing the branch.
// The one-edge slit reference uses the analytic tanh of complex argument.
const assert=require('node:assert/strict');
const limits=require('./ema-acceptance.json').comparison.SI;
const eps=require('./duct-acceptance.json').tolerances;
const pi=Math.PI,T=2*pi,J=[0,1],one=[1,0],zero=[0,0];
const plus=([a,b],[c,d])=>[a+c,b+d],times=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
const abs=z=>Math.hypot(...z),scale=([a,b],s)=>[a*s,b*s],arg=z=>Math.atan2(z[1],z[0]);
const conjugate=([a,b])=>[a,-b],sub=(a,b)=>plus(a,scale(b,-1));
const div=(a,b)=>scale(times(a,conjugate(b)),1/(b[0]*b[0]+b[1]*b[1]));
const cis=(x,a=1)=>[a*Math.cos(x),a*Math.sin(x)];
const zdb=x=>20*Math.log10(x);
function solve(a){
  // Four complex unknowns per frequency, partial pivoting.
  for(let i=0;i<4;i++){
    let u=i;
    for(let j=i+1;j<4;j++)if(abs(a[j][i])>abs(a[u][i]))u=j;
    assert.ok(abs(a[u][i])>0);
    [a[i],a[u]]=[a[u],a[i]];
    const d=a[i][i];
    a[i]=a[i].map(v=>div(v,d));
    for(let j=0;j<4;j++)if(j!==i){
      const factor=a[j][i];
      a[j]=a[j].map((v,k)=>sub(v,times(factor,a[i][k])));
    }
  }
  return a.map(row=>row[4]);
}
const faces={front:[0,1,2,0],back:[0,1,2,1],left:[2,1,0,0],right:[2,1,0,1],
  top:[0,2,1,0],bottom:[0,2,1,1]};
function operator(q){
  const p=q.ducts[0].port,t=q.box.geometry.wall_m;
  assert.equal(p.kind,'rect-duct');
  assert.equal(p.closure,'open');
  const dim=q.box.geometry.outer_m;
  const [a,b,z]=faces[p.face],D=dim[z],W=dim[a],H=dim[b];
  const {width_m:w,height_m:h}=p.sections[0],last=p.sections.at(-1);
  const A=w*h,B=last.width_m*last.height_m;
  const L=p.sections.reduce((v,s)=>v+s.length_m,0);
  const air=p.sections.reduce((v,s)=>v+s.width_m*s.height_m*s.length_m,0)-t*A;
  let material,clearance,ref=null,slot,span,x=p.x_m,y=p.y_m;
  if(p.edge){
    const [,,v,hi]=faces[p.edge];
    assert(v!==z&&p.sections.length===1);
    const across=v===b;
    slot=across?h:w;span=across?w:h;
    x=across?W/2:hi?W-t-w/2:t+w/2;
    y=across?hi?H-t-h/2:t+h/2:H/2;
    const height=dim[v];
    if(p.route==='elbow'){
      const rise=L-D;
      material=span*t*((D-2*t-slot)+rise);
      clearance=height-3*t-slot-rise;
    }else{
      material=span*t*(L-t);
      clearance=D-t-L;
    }
    ref=slot;
  }else{
    const width=Math.max(...p.sections.map(s=>s.width_m));
    const height=Math.max(...p.sections.map(s=>s.height_m));
    // Integrate solid area along the sleeve, excluding the baffle plane.
    material=p.sections.reduce((v,s,i)=>v+(s.length_m-(i?0:t))*
      ((width+2*t)*(height+2*t)-s.width_m*s.height_m),0);
    clearance=D-t-L;
    ref=B/(2*(last.width_m+last.height_m));
    assert(clearance>=ref,'oracle covers unimpeded free mouths');
  }
  assert(clearance>0);
  const {rho_kg_m3:rho}=q.air,mu=p.dynamicViscosity_Pa_s;
  const M=p.sections.reduce((v,s)=>v+rho*s.length_m/(s.width_m*s.height_m),0);
  const end=p.end.kind==='specified'?rho*(p.end.inside_m/B+p.end.outside_m/A):
    2*p.end.factor*rho/Math.sqrt(A*pi);
  const active=clearance<ref;
  const geom=active?[[slot/(3*span),1],[t/span,2]]:[];
  const nominal=M+end+rho*(1/clearance-1/ref)*geom.reduce((v,[j])=>v+j,0);
  function pipe(omega){
    const delta=Math.sqrt(2*mu/(rho*omega));
    let pressure=[0,omega*(M+end)];
    if(p.wallFriction)for(const s of p.sections){
      const ww=s.width_m,hh=s.height_m;
      pressure[0]+=2*mu*(ww+hh)*s.length_m/(delta*(ww*hh)**2);
    }
    for(const [factor,faces] of geom){
      function slit(gap){
        const z=[gap/(delta*faces),gap/(delta*faces)];
        const e=cis(-2*z[1],Math.exp(-2*z[0]));
        const tanh=div(sub(one,e),plus(one,e));
        return div(scale(J,omega*rho*factor),scale(sub(one,div(tanh,z)),gap));
      }
      pressure=plus(pressure,sub(slit(clearance),slit(ref)));
    }
    return pressure;
  }
  return {x_m:x,y_m:y,face:p.face,air,material,clearance,area:A,span:w,height:h,
    gapArea:B*clearance/ref,nominal,pipe,base:M+end,eff:nominal*A/rho,length:L};
}
// Independent radiation integral. Integrate over radius and angle for a
// piston and use a single higher-order rule per axis over the rectangular mouth.
function gauss(n){
  const points=[];
  for(let j=1;j<=n;j++){
    let x=Math.cos(pi*(j-.25)/(n+.5)),d;
    for(let k=0;k<20;k++){
      let a=0,b=1;
      for(let r=1;r<=n;r++)[a,b]=[b,((2*r-1)*x*b-(r-1)*a)/r];
      d=n*(x*b-a)/(x*x-1);
      x-=b/d;
      if(Math.abs(b/d)<1e-15)break;
    }
    points.push([(x+1)/2,1/((1-x*x)*d*d)]);
  }
  return points;
}
const nodes=gauss(14);
function radiation(q,site,sd){
  const {angle_rad:a,distance_m:r}=q.listener,m=q.box.geometry.outer_m;
  const observer=[m[0]/2+r*Math.sin(a),m[1]/2,-r*Math.cos(a)];
  const [i,j,k,hi]=faces[site.face],values=[];
  function include(u,v,p){
    const d=Math.hypot(site.x_m+u-observer[i],site.y_m+v-observer[j],hi*m[k]-observer[k]);
    values.push([(r-d)*T/q.air.c_m_s,p/d]);
  }
  for(const [s,w] of nodes){
    if(sd){
      const radius=s*Math.sqrt(sd/pi);
      for(let j=0;j<48;j++){
        const phi=T*j/48;
        include(radius*Math.cos(phi),radius*Math.sin(phi),w*s/24);
      }
    }else for(const [t,v] of nodes)include((s-.5)*site.span,(t-.5)*site.height,w*v);
  }
  return f=>{
    let x=0,y=0;
    for(const [angle,w] of values){x+=w*Math.cos(angle*f);y+=w*Math.sin(angle*f)}
    return [x,y];
  };
}
function reference(g){
  const n=g.heads.length,port=operator(g),q=g.box.geometry,loss=g.box.losses;
  const ts=g.models[0].ts,{rho_kg_m3:rho,c_m_s:c}=g.air;
  const b=g.heads.filter(h=>h.positive===g.source.positive).length,k=n/b;
  assert(Number.isInteger(k)&&g.heads.every(h=>h.polarity===1));
  assert(ts.blocked_RL===null&&!q.lining.length&&!g.source.hp_Hz&&!g.source.lp_Hz);
  const gas=q.outer_m.reduce((v,y)=>v*(y-2*q.wall_m),1)-q.brace_m3-q.ribs_m3-
    n*q.driver_m3-port.air-port.material;
  const S=ts.sd_m2,ws=T*ts.fs_Hz,K=rho*c*c;
  const Cms=ts.vas_m3/(K*S*S),Mms=1/(Cms*ws*ws),Rms=ws*Mms/ts.qms;
  const R=ts.re_ohm,Bl=Math.sqrt(Mms*R*ws/ts.qes);
  const Cab=gas*loss.gamma/K,wb=1/Math.sqrt(Cab*port.nominal);
  const G=loss.ql?wb*Cab/loss.ql:0,Ra=loss.qa?1/(wb*Cab*loss.qa):0;
  const {phase_rad,voltage_Vrms:U,rs_ohm:rs}=g.source,drive=cis(phase_rad,U);
  const radiators=g.heads.map(h=>radiation(g,h.mount,S)),mouth=radiation(g,port);
  const href=rho*S*k*Bl/(T*Mms*g.listener.distance_m*(k*R/b+rs));
  const rows=g.frequencies_Hz.map(f=>{
    const w=T*f,Zm=[Rms,w*Mms-1/(w*Cms)],coil=[R,w*ts.le_H],zp=port.pipe(w);
    const Y=plus([G,0],div(one,[Ra,-1/(w*Cab)]));
    const [I,V,P,Q]=solve([
      [plus(scale(coil,k),[rs*b,0]),[k*Bl,0],zero,zero,drive],
      [[-Bl,0],Zm,[-S,0],zero,zero],
      [zero,[n*S,0],Y,one,zero],
      [zero,zero,one,scale(zp,-1),zero]
    ]);
    const current=scale(I,b),terminal=sub(drive,scale(current,rs));
    const green=radiators.map(at=>scale(times(J,at(f)),rho*f));
    const cones=green.map(h=>scale(times(h,V),S));
    const leak=scale(times(green.reduce(plus,zero),P),G/n);
    const pp=scale(times(J,times(mouth(f),Q)),rho*f);
    const total=cones.reduce(plus,plus(pp,leak)),ratio=div(total,drive);
    const power=(v,i)=>times(v,conjugate(i))[0];
    const peak=Math.SQRT2*abs(Q);
    return {f,Z:div(terminal,current),P,Q,zp,current,terminal,I,V,peak,
      perVolt:ratio,total,pp,cones,leak,displacement:div(V,[0,w]),
      source:power(drive,current),load:power(terminal,current),heat:n*R*abs(I)**2,
      shunt:power(P,Q),leakW:G*abs(P)**2,absorption:Ra*abs(sub(scale(P,-G),plus(Q,scale(V,n*S))))**2,
      relative_dB:zdb(abs(ratio)/href),spl_dB:zdb(abs(total)/2e-5)};
  });
  // Derivative of the local quadratic (nonuniform frequency spacing).
  for(const [i,row] of rows.entries()){
    const ns=rows.slice(Math.max(0,Math.min(rows.length-3,i-1))).slice(0,3);
    row.delay=ns.reduce((sum,r,j)=>{
      const a=ns[(j+1)%3],b=ns[(j+2)%3];
      // At an end point the two intervals together can cross a full half turn.
      // Unwrap adjacent pairs before forming this three-point derivative.
      let phase=0;
      const here=ns.indexOf(row);
      for(let k=Math.min(here,j);k<Math.max(here,j);k++){
        phase+=Math.sign(j-here)*arg(times(ns[k+1].perVolt,conjugate(ns[k].perVolt)));
      }
      return sum-phase*(2*row.f-a.f-b.f)/(T*(r.f-a.f)*(r.f-b.f));
    },0);
  }
  return {gas,fb:wb/T,port,rows,k,b};
}
function counters(){
  return {cases:0,frequencies:0,headSamples:0,quantities:0,maxFraction:0,worst:null,maxError:{}};
}
function check(id,g,r,stats){
  const o=reference(g),p=o.port,sections=g.ducts[0].port.sections;
  let name=id;
  function near(unit,what,x,y){
    const complex=Array.isArray(y);
    const norm=a=>complex?abs(a):Math.abs(a);
    assert.ok(complex?Array.isArray(x)&&x.length===2&&x.every(Number.isFinite):Number.isFinite(x),name+' '+what);
    const d=complex?abs(sub(x,y)):unit==='rad'?Math.abs(arg(cis(x-y))):Math.abs(x-y);
    const [at,rt]=limits[unit]??{kg_m4:[1e-10,1e-10],Pa_s_m3:[1e-9,1e-10],area:[1e-13,1e-10]}[unit];
    const limit=at+rt*Math.max(norm(x),norm(y));
    assert.ok(Number.isFinite(d)&&d<=limit,name+' '+what+' '+unit+' error '+d+' > '+limit+' (got '+x+', expected '+y+')');
    stats.quantities++;
    stats.maxError[unit]=Math.max(stats.maxError[unit]||0,d);
    if(d/limit>stats.maxFraction){stats.maxFraction=d/limit;stats.worst=name+' '+what}
  }
  assert.equal(r.schema,'iris.ema.response/1');
  assert.equal(r.model,'ema.rect.shared.duct/1');
  assert.equal(r.wiring.series,o.k);assert.equal(r.wiring.parallel,o.b);
  assert.equal(r.rows.length,g.frequencies_Hz.length);assert.deepEqual(r.network,g);
  near('m3','net',r.volume.net_m3,o.gas);
  near('Hz','fb',r.alignment.fb_Hz,o.fb);
  near('m','physical',r.duct.length_m,p.length);
  near('m','effective',r.duct.effectiveLength_m,p.eff);
  near('kg_m4','nominal',r.duct.nominalMass_kg_m4,p.nominal);
  near('kg_m4','bare',r.duct.baseMass_kg_m4,p.base);
  near('m3','solid',r.duct.solid_m3,p.material);
  near('m3','air',r.duct.airInside_m3,p.air);
  near('m3','displacement',r.duct.displacement_m3,p.material+p.air);
  near('m','clearance',r.duct.clearance_m,p.clearance);
  near('area','gap',r.duct.clearArea_m2,p.gapArea);
  near('m','mouth-x',r.duct.mouth.x_m,p.x_m);near('m','mouth-y',r.duct.mouth.y_m,p.y_m);
  near('Hz','kL screen',r.duct.compactLimit_Hz,g.air.c_m_s/(2*T*p.length));
  for(const [i,s] of o.rows.entries()){
    name=id+' @ '+s.f;const row=r.rows[i];
    assert.equal(row.frequency_Hz,s.f);assert.equal(row.heads.length,g.heads.length);
    assert.equal(row.withinDuctLimit,s.f<=r.applicability.ductLimit_Hz);
    assert(row.energy.shunt_W>=-1e-11&&row.portResistance_Pa_s_m3>=0);
    for(const [u,field,want] of [
      ['A','current_A',s.current],['V','terminalVoltage_V',s.terminal],['ohm','impedance_ohm',s.Z],
      ['rad','impedancePhase_rad',arg(s.Z)],['Pa','rearPressure_Pa',s.P],['m3_s','portFlow_m3_s',s.Q],
      ['rad','portFlowPhase_rad',arg(s.Q)],['Pa_s_m3','portImpedance_Pa_s_m3',s.zp],
      ['Pa','pressure_Pa',s.total],['rad','pressurePhase_rad',arg(s.total)],
      ['Pa','portPressure_Pa',s.pp],['rad','portPressurePhase_rad',arg(s.pp)],
      ['Pa','conePressure_Pa',s.cones.reduce(plus,zero)],['Pa','leakPressure_Pa',s.leak],
      ['rad','transferPhase_rad',arg(s.perVolt)],['dB','relative_dB',s.relative_dB],['dB','spl_dB',s.spl_dB],
      ['m_s','portVelocityPeak_m_s',s.peak/p.area],['m_s','gapVelocityPeak_m_s',s.peak/p.gapArea],
      ['s','delay_s',s.delay],['W','sourceActive_W',s.source],['W','terminalActive_W',s.load],
      ['W','coilReLoss_W',s.heat],['m','peakMax_m',abs(s.displacement)*Math.SQRT2]
    ])near(u,field,row[field],want);
    for(const [key,v] of Object.entries({shunt_W:s.shunt,leak_W:s.leakW,absorption_W:s.absorption,residual_W:0}))
      near('W',key,row.energy[key],v);
    assert(Math.abs(row.energy.residual_W)<=eps.powerResidual_W);
    assert.equal(row.sectionVelocityPeak_m_s.length,sections.length);
    sections.forEach((part,j)=>near('m_s','section'+j,row.sectionVelocityPeak_m_s[j],s.peak/(part.width_m*part.height_m)));
    for(const [j,h] of row.heads.entries()){
      assert.equal(h.id,g.heads[j].id);
      near('A','head'+j,h.current_A,s.I);near('V','head'+j,h.voltage_V,scale(s.terminal,1/o.k));
      near('m','head'+j,h.displacement_m,s.displacement);
      near('Pa','head'+j,h.pressure_Pa,s.cones[j]);stats.headSamples++;
    }
    stats.frequencies++;
  }
  stats.cases++;
}
module.exports={operator,reference,counters,check};
