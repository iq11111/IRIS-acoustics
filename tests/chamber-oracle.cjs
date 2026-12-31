// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Independent unreduced equations. Do not import an IRIS solver or geometry here.
// Unknowns include terminal V, all coil currents, velocities, chamber pressures,
// branch flows and compliance flows. Real Gauss-Jordan eliminates both quadratures.
const assert=require('node:assert/strict');
const eps=require('./chamber-acceptance.json').comparison;
const T=2*Math.PI,one=[1,0],zero=[0,0],j=[0,1];
const plus=([r,i],[a,b])=>[r+a,i+b],scale=([x,y],a)=>[a*x,a*y];
const minus=(x,y)=>plus(x,scale(y,-1)),times=([a,b],[r,i])=>[a*r-b*i,a*i+b*r];
const abs=([x,y])=>Math.hypot(x,y),conj=([x,y])=>[x,-y],angle=x=>Math.atan2(x[1],x[0]);
const ratio=(x,y)=>scale(times(x,conj(y)),1/(y[0]**2+y[1]**2));
const phase=x=>abs(x)>0?angle(x):null,polar=(x,s=1)=>[s*Math.cos(x),s*Math.sin(x)];
const pow=(v,i)=>times(v,conj(i))[0],db=x=>x===0?null:20*Math.log10(x);
function system(n){
  const m=n*2,tab=[];
  function eq(list,rhs=zero){
    const a=new Float64Array(m+1),b=new Float64Array(m+1);
    for(const [k,t] of list){
      assert(k>=0&&k<n);
      const [r,i]=typeof t==='number'?[t,0]:t;
      a[k]+=r;a[n+k]-=i;b[k]+=i;b[n+k]+=r;
    }
    a[m]=rhs[0];b[m]=rhs[1];tab.push(a,b);
  }
  function run(){
    assert.equal(tab.length,m);
    for(let k=0;k<m;k++){
      let best=k;
      for(let i=k+1;i<m;i++)if(Math.abs(tab[i][k])>Math.abs(tab[best][k]))best=i;
      [tab[best],tab[k]]=[tab[k],tab[best]];
      const lead=tab[k][k];
      assert.ok(Math.abs(lead)>1e-24,'unresolved reference system');
      for(let p=k;p<=m;p++)tab[k][p]/=lead;
      for(let i=0;i<m;i++)if(i!==k){
        const q=tab[i][k];
        for(let p=k;p<=m;p++)tab[i][p]-=q*tab[k][p];
      }
    }
    return k=>[tab[k][m],tab[k+n][m]];
  }
  return {eq,run};
}
function model(q){
  const {driver:d,geometry:g,air:{rho_kg_m3:rho,c_m_s:c},listener:l}=q;
  const n=q.heads.length,bulk=rho*c*c,w=T*d.fs_Hz,sd=d.sd_m2;
  const mass=bulk*sd*sd/(d.vas_m3*w*w),spring=mass*w*w;
  const drag=mass*w/d.qms,Bl=Math.sqrt(d.re_ohm/d.qes*mass*w);
  const iso=n===2;
  const sides=iso?['rear','link']:['rear','front'];
  const volumes=iso?[g.rearNet_m3,g.linkNet_m3]:[];
  const arms=[];
  if(!iso){
    const [W,H,D]=g.outer_m,t=g.wall_m,b=g.divider_m,r=g.rearWidth_m,s=W-2*t-r-b;
    const wallArea=(H-2*t)*(D-2*t);
    volumes.push(wallArea*r-g.rearDriver_m3-g.rearObjects_m3,wallArea*s-g.frontDriver_m3-g.frontObjects_m3);
    for(const a of q.ducts){
      const z=a.geometry,inner=z.kind==='divider-round';
      const port=inner?-1:[a.from,a.to].includes('front')?1:0;
      const slot=z.kind==='face-slot';
      const bore=slot?z.height_m*z.width_m:Math.PI*(z.bore_m/2)**2;
      const outer=slot?bore+2*t*(z.height_m+z.width_m)+4*t*t:Math.PI*(z.bore_m/2+z.wall_m)**2;
      const tails=inner?[z.rear_m,z.front_m]:[0,0];
      if(!inner)tails[port]=z.length_m-t;
      const L=tails[0]+tails[1]+(inner?b:t);
      const length=L+z.end_over_d*(slot?Math.sqrt(4*bore/Math.PI):z.bore_m);
      volumes[0]-=tails[0]*outer;volumes[1]-=tails[1]*outer;
      const offset=inner?null:(port?s/2-g.frontDepth_m/2:-r/2+g.rearDepth_m/2);
      const dx=inner?null:(port?W/2-t:-W/2+t)-offset;
      const distance=inner?null:Math.sqrt(l.distance_m**2+dx**2-2*l.distance_m*dx*Math.sin(l.angle_rad));
      arms.push({inner,port,bore,L,length,dx,distance,M:rho*length/bore,tails,
        solid:(outer-bore)*(L-(inner?b:t)),air:bore*(L-(inner?b:t))});
    }
  }
  const cells=q.chambers.map((h,i)=>{
    const V=volumes[i],C=V*h.gamma/bulk,ext=arms.find(o=>o.port===i);
    const w0=ext?c*Math.sqrt(ext.bore/(V*h.gamma*ext.length)):w;
    return {id:h.id,V,C,w0,isolated:ext?w0/T:null,G:h.ql?w0*C/h.ql:0,Ra:h.qa?1/(h.qa*w0*C):0};
  });
  arms.forEach((o,i)=>{
    const a=q.ducts[i],loss=a.loss;
    o.R=loss.kind==='specified'?loss.resistance_Pa_s_m3:Math.sqrt(o.M/cells[o.port].C)/loss.q;
    o.from=a.from;o.to=a.to;o.id=a.id;
  });
  const k=q.connection==='series'?n:1;
  return {n,iso,sides,volumes,arms,cells,mass,spring,drag,Bl,sd,rho,c,
    ref:rho*sd*Bl/(T*l.distance_m*mass*(k*d.re_ohm+n*q.source.rs_ohm/k))};
}
function row(q,m,f){
  const {n,iso,arms,cells,sides,mass,spring,drag,Bl,sd,rho,c}=m;
  const {driver:d,heads,source:src,listener:{distance_m:range}}=q;
  const w=T*f,r=src.rs_ohm,series=q.connection==='series';
  // CP currents 1..n, mechanical velocities n+1..2n, then pressures,
  // compliance flows and port flows. Index 0 is V at the driver terminals.
  const I=i=>1+i,V=i=>n+1+i,P=i=>2*n+1+i,F=i=>P(i)+2,U=i=>P(i)+4;
  const {eq,run}=system(U(arms.length));
  const motor=[drag,mass*w-spring/w];
  let coil=[d.re_ohm,w*d.le_H];
  for(const {l_H:L,r_ohm:R} of d.blocked_RL||[]){
    const y=plus([1/R,0],[0,-1/(w*L)]);
    coil=plus(coil,ratio(one,y));
  }
  const orient=(h,c)=>h.positive===c?1:h.negative===c?-1:0;
  const driver=(a,i)=>[[I(i),scale(coil,a.polarity)],[V(i),a.polarity*Bl]];
  const seriesList=series?heads.slice(0,1):heads;
  eq([[0,1],...seriesList.map((a,i)=>[I(i),r*a.polarity])],one);
  if(series){
    eq([[0,-1],...heads.flatMap(driver)]);
    eq([[I(0),heads[0].polarity],[I(1),-heads[1].polarity]]);
  }else heads.forEach((a,i)=>eq([[0,-1],...driver(a,i)]));
  heads.forEach((a,i)=>eq([[V(i),motor],[I(i),-Bl],...sides.map((s,k)=>[P(k),sd*orient(a,s)])]));
  cells.forEach(({G,C,id,Ra},k)=>{
    eq([[P(k),-1],[F(k),[Ra,-1/(w*C)]]]);
    eq([[P(k),G],[F(k),1],...heads.map((a,i)=>[V(i),-sd*orient(a,id)]),
      ...arms.map((a,i)=>[U(i),a.from===id?1:a.to===id?-1:0])]);
  });
  arms.forEach((a,i)=>{
    const law=[[U(i),[a.R,w*a.M]]];
    if(a.from!=='outside')law.push([P(sides.indexOf(a.from)),-1]);
    if(a.to!=='outside')law.push([P(sides.indexOf(a.to)),1]);
    eq(law);
  });
  const x=run(),i0=seriesList.reduce((s,a,j)=>plus(s,scale(x(I(j)),a.polarity)),zero);
  const Z=ratio(x(0),i0);
  let filter=one;
  for(const [fc,high] of [[src.hp_Hz,true],[src.lp_Hz,false]])if(fc>0){
    const s=[0,f/fc],sq=times(s,s);
    filter=times(filter,ratio(high?sq:one,plus(plus(one,sq),scale(s,Math.SQRT2))));
  }
  const boundary=polar(src.phase_rad,src.voltage_Vrms);
  const drive=times(boundary,filter),act=z=>times(z,drive);
  const voltage=act(x(0)),current=act(i0);
  const parts=heads.map((head,i)=>{
    const vel=act(x(V(i))),u=act(x(I(i))),v=plus(times(u,coil),scale(vel,Bl));
    const shift=ratio(vel,[0,w]);
    return {i:u,v,vel,shift,cone:scale(vel,sd),real:pow(v,u),heat:d.re_ohm*abs(u)**2,
      mech:drag*abs(vel)**2,block:(coil[0]-d.re_ohm)*abs(u)**2,
      force:scale(u,Bl),load:minus(scale(u,Bl),times(motor,vel))};
  });
  const chamber=cells.map((a,k)=>{
    const p=act(x(P(k))),b=act(x(F(k))),leak=scale(p,a.G);
    return {p,leak,storage:plus(leak,b),leakW:pow(p,leak),absorbW:pow(p,b)};
  });
  const links=arms.map((a,i)=>{
    const u=act(x(U(i))),impedance=[a.R,w*a.M],drop=times(impedance,u);
    return {u,impedance,drop,loss:pow(drop,u),speed:Math.SQRT2*abs(u)/a.bore};
  });
  const radiation=[];
  function outlet(id,Q,distance){
    const z=times(filter,Q);
    const sensitivity=times([0,rho*f/distance],polar(w*(range-distance)/c));
    const transfer=times(z,sensitivity);
    radiation.push({id,flow:times(z,boundary),pressure:times(boundary,transfer),transfer});
  }
  arms.forEach((a,i)=>{
    if(!a.inner)outlet(a.id,scale(x(U(i)),a.from==='outside'?-1:1),a.distance);
  });
  if(iso)outlet(heads[1].id,scale(x(V(1)),sd*orient(heads[1],'outside')),range);
  const H=radiation.reduce((a,b)=>plus(a,b.transfer),zero);
  const pressure=times(boundary,H);
  return {f,Z,drive,current,voltage,chamber,links,parts,radiation,H,pressure,rel:db(abs(H)/m.ref),
    spl:db(abs(pressure)/2e-5),active:pow(voltage,current),reactive:times(voltage,conj(current))[1],
    source:pow(drive,current),seriesLoss:r*abs(current)**2};
}
function reference(q){
  const m=model(q),rows=q.frequencies_Hz.map(f=>row(q,m,f));
  // Differentiate a local quadratic in rad/s. Use absolute local
  // pairwise unwrapping before differentiating on a nonuniform grid.
  const phases=[];
  for(const [i,r] of rows.entries()){
    if(!i)phases.push(angle(r.H));
    else phases.push(phases[i-1]+angle(times(r.H,conj(rows[i-1].H))));
  }
  rows.forEach((r,i)=>{
    const start=Math.max(0,Math.min(rows.length-3,i-1)),a=rows.slice(start,start+3);
    r.delay=a.length!==3||a.some(x=>abs(x.H)===0)?null:-a.reduce((sum,t,k)=>{
      const x=a[(k+1)%3].f,y=a[(k+2)%3].f;
      return sum+(phases[start+k]-phases[i])*(2*r.f-x-y)/((t.f-x)*(t.f-y));
    },0)/T;
  });
  return {...m,rows};
}
function counters(){
  return {cases:0,points:0,heads:0,checks:0,explicitNulls:0,maxError:{},maxFraction:0,worst:'',maxContinuity:0,maxPowerResidual:0};
}
function check(id,q,result,stats=counters()){
  const m=reference(q);
  assert.equal(result.schema,'iris.chambers.response/1');
  assert.equal(result.model,'chambers.compact/1');
  assert.equal(result.topology,q.topology);
  assert.deepEqual(result.network,q);
  assert.equal(result.applicability.validatedByMeasurement,false);
  assert.equal(result.rows.length,m.rows.length);
  let here=id;
  function near(key,name,a,b){
    const label=here+' '+name;
    if(b===null){assert.equal(a,null,label);stats.explicitNulls++;return}
    const complex=Array.isArray(b);
    assert.ok(complex?Array.isArray(a)&&a.length===2&&a.every(Number.isFinite):Number.isFinite(a),label);
    const [at,rt]=eps.units[key];
    const diff=complex?abs(minus(a,b)):key==='rad'?Math.abs(angle(polar(a-b))):Math.abs(a-b);
    const norm=complex?abs:Math.abs,tol=at+rt*Math.max(norm(a),norm(b));
    assert.ok(Number.isFinite(diff)&&diff<=tol,label+' '+key+' got '+a+' want '+b+' difference '+diff+' > '+tol);
    stats.maxError[key]=Math.max(stats.maxError[key]||0,diff);
    if(diff/tol>stats.maxFraction){stats.maxFraction=diff/tol;stats.worst=label}
    stats.checks++;
  }
  const set=tuples=>tuples.forEach(args=>near(...args));
  near('m3','net',result.volume.net_m3,m.volumes[0]+m.volumes[1]);
  near('Pa','relative sensitivity',result.reference.relative_Pa_V,m.ref);
  assert.equal(result.volume.routes.length,m.arms.length);
  assert.equal(result.volume.cells.length,2);
  for(const [i,c] of m.cells.entries()){
    const a=result.volume.cells[i];assert.equal(a.id,c.id);
    set([['m3','net '+i,a.net_m3,c.V],['m3_Pa','Cab',a.compliance_m3_Pa,c.C],
      ['Hz','isolated',a.isolated_Hz,c.isolated]]);
  }
  for(const [i,a] of m.arms.entries()){
    const p=result.volume.routes[i];
    const sum=k=>p.occupancy.reduce((s,u)=>s+u[k],0);
    assert.equal(a.id,p.id);assert.equal(p.internal,a.inner);
    set([['m','length',p.length_m,a.L],['m','effective',p.effective_m,a.length],
      ['m3','air',sum('air_m3'),a.air],['m3','material',sum('solid_m3'),a.solid],
      ['kg_m4','M',p.mass_kg_m4+p.added_kg_m4,a.M],['Pa_s_m3','R',p.resistance_Pa_s_m3,a.R]]);
    if(!a.inner)set([['m','offset',p.offset_m,a.dx],['m','path',p.range_m,a.distance]]);
    else assert(!Object.hasOwn(p,'range_m'));
  }
  for(const [i,a] of m.rows.entries()){
    const r=result.rows[i];
    here=id+' @ '+a.f;
    assert.equal(r.frequency_Hz,a.f);
    assert.equal(r.withinCompactLimit,r.frequency_Hz<=result.applicability.compact_Hz);
    assert(r.impedance_ohm[0]>=0);
    set([['ohm','Z',r.impedance_ohm,a.Z],['rad','phase Z',r.impedancePhase_rad,phase(a.Z)],
      ['A','I',r.current_A,a.current],['V','terminal',r.terminalVoltage_V,a.voltage],
      ['V','source',r.sourceVoltage_V,a.drive],['W','terminal W',r.terminalActive_W,a.active],
      ['W','terminal var',r.terminalReactive_var,a.reactive],['W','source W',r.sourceActive_W,a.source],
      ['Pa','p',r.pressure_Pa,a.pressure],['Pa','p rms',r.pressureRms_Pa,abs(a.pressure)],
      ['rad','p angle',r.pressurePhase_rad,phase(a.pressure)],['Pa','H',r.pressurePerVolt_Pa_V,a.H],
      ['rad','H angle',r.transferPhase_rad,phase(a.H)],['dB','spl',r.spl_dB,a.spl],
      ['dB','relative',r.relative_dB,a.rel],['s','delay',r.delay_s,a.delay]]);
    assert.equal(r.heads.length,m.n);
    assert.equal(r.chambers.length,2);
    assert.equal(r.ducts.length,a.links.length);
    assert.equal(r.radiation.length,a.radiation.length);
    for(const [k,d] of a.parts.entries()){
      const h=r.heads[k];
      assert.equal(h.id,q.heads[k].id);
      for(const key of ['positive','negative','polarity'])assert.equal(h[key],q.heads[k][key]);
      set([['A','coil',h.current_A,d.i],['V','coil',h.voltage_V,d.v],['m_s','v',h.velocity_m_s,d.vel],
        ['rad','v phase',h.velocityPhase_rad,phase(d.vel)],['m','x',h.displacement_m,d.shift],
        ['m','x rms',h.displacementRms_m,abs(d.shift)],['m','x peak',h.displacementPeak_m,Math.SQRT2*abs(d.shift)],
        ['m3_s','cone',h.coneFlow_m3_s,d.cone],['W','Re',h.coilReLoss_W,d.heat],
        ['W','RL',h.blockedLoss_W,d.block],['W','mech',h.mechanicalLoss_W,d.mech],
        ['W','driver input',h.terminalActive_W,d.real],['N','force',h.driveForce_N,d.force],
        ['N','load',h.acousticLoad_N,d.load]]);
      stats.heads++;
    }
    for(const [k,t] of a.chamber.entries()){
      const c=r.chambers[k];
      assert.equal(c.id,m.sides[k]);
      set([['Pa','node',c.pressure_Pa,t.p],['rad','node phase',c.phase_rad,phase(t.p)],
        ['m3_s','admittance',c.volumeFlow_m3_s,t.storage],['m3_s','leak',c.leak_m3_s,t.leak],
        ['W','shunt',c.leak_W,t.leakW],['W','Qa',c.absorption_W,t.absorbW]]);
      assert.ok(abs(c.continuity_m3_s)<=eps.continuity_m3_s);
      stats.maxContinuity=Math.max(stats.maxContinuity,abs(c.continuity_m3_s));
    }
    for(const [k,y] of a.links.entries()){
      const link=r.ducts[k];
      for(const key of ['id','from','to'])assert.equal(link[key],m.arms[k][key]);
      assert.equal(link.internal,m.arms[k].inner);
      set([['m3_s','U',link.flow_m3_s,y.u],['rad','phase U',link.phase_rad,phase(y.u)],
        ['Pa','drop',link.pressureDrop_Pa,y.drop],['Pa_s_m3','Z duct',link.impedance_Pa_s_m3,y.impedance],
        ['m_s','speed',link.velocityPeak_m_s,y.speed],['W','port W',link.loss_W,y.loss]]);
    }
    for(const [k,o] of a.radiation.entries()){
      const z=r.radiation[k];assert.equal(z.id,o.id);
      set([['Pa','out',z.pressure_Pa,o.pressure],['m3_s','outflow',z.flowOut_m3_s,o.flow],
        ['rad','out phase',z.phase_rad,phase(o.pressure)],['dB','out SPL',z.spl_dB,db(abs(o.pressure)/2e-5)]]);
    }
    const total=(items,k)=>items.reduce((z,x)=>z+x[k],0);
    const shares={sourceLoss_W:a.seriesLoss,coilRe_W:total(a.parts,'heat'),
      blocked_W:total(a.parts,'block'),mechanical_W:total(a.parts,'mech'),
      leaks_W:total(a.chamber,'leakW'),absorption_W:total(a.chamber,'absorbW'),ducts_W:total(a.links,'loss')};
    for(const [key,v] of Object.entries(shares)){
      assert(r.energy[key]>=-1e-12);
      near('W',key,r.energy[key],v);
    }
    assert(Math.abs(a.source-Object.values(shares).reduce((u,v)=>u+v,0))<=eps.energy_W,here);
    assert(Math.abs(r.energy.residual_W)<=eps.energy_W,here);
    stats.maxPowerResidual=Math.max(stats.maxPowerResidual,Math.abs(r.energy.residual_W));
    stats.points++;
  }
  const g=q.geometry;
  const span=m.iso?Math.max(g.linkMax_m,g.rearMax_m):Math.max(g.rearWidth_m,g.outer_m[1]-2*g.wall_m,
    g.outer_m[2]-2*g.wall_m,g.outer_m[0]-g.rearWidth_m-2*g.wall_m-g.divider_m);
  const first=m.c/(2*span),legacy=Math.min(first,...m.arms.map(p=>m.c/(4*p.length)));
  const maxF=Math.min(legacy,...m.arms.map(p=>m.c/(4*Math.PI*p.L)));
  set([['Hz','axial',result.applicability.firstAxial_Hz,first],
    ['Hz','historical search',result.applicability.legacyWindow_Hz,legacy],
    ['Hz','kL',result.applicability.compact_Hz,maxF]]);
  const low=m.rows.filter(v=>v.f<=maxF);
  const pass=result.passband;
  if(m.iso||low.length<2)assert.equal(pass,null);
  else{
    // Validate each reported crossing by direct solution at that frequency,
    // without using production bisection or fitting an alignment.
    const gain=Math.max(...low.map(r=>r.rel));
    const ix=low.findIndex(r=>r.rel===gain);
    const half=gain-10*Math.log10(2);
    assert.equal(pass.gridPeak_Hz,low[ix].f);
    assert.equal(pass.edgePeak,ix===0||ix===low.length-1);
    near('dB','band maximum',pass.peak_dB,gain);
    near('dB','band threshold',pass.threshold_dB,half);
    for(const [key,stride] of [['lower_Hz',-1],['upper_Hz',1]]){
      let at=ix;
      while(low[at]&&low[at].rel>=half)at+=stride;
      if(!low[at])assert.equal(pass[key],null);
      else{
        const [x,y]=[low[at].f,low[at-stride].f];
        assert(pass[key]>=Math.min(x,y)&&pass[key]<=Math.max(x,y),key+' not bracketed');
        near('dB',key+' direct',row(q,m,pass[key]).rel,half);
      }
    }
    assert.equal(pass.split,low.some(a=>a.rel>=half&&
      ((pass.lower_Hz!==null&&a.f<pass.lower_Hz)||(pass.upper_Hz!==null&&a.f>pass.upper_Hz))));
  }
  stats.cases++;
  return stats;
}
module.exports={model,row,reference,check,counters,system};
