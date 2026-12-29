// SPDX-License-Identifier: AGPL-3.0-only
// Reciprocal motor, acoustic nodes and incidence. Complex RMS, exp(+jwt).
const ChamberCircuitSI=((math,net,base,ops)=>{
  'use strict';
  const {sum,mul,div,amp}=math, {fail,number,pos,nonnegative,record}=base;
  const tau=2*Math.PI;
  const {scale,sub,power,delays}=ops;
  const vector=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const dot=(v,p)=>v.reduce((s,y,i)=>sum(s,scale(p[i],y)),[0,0]);
  const check=(v,path)=>{number(v[0],path);number(v[1],path);return v};
  // Row equilibration precedes partial pivoting. A singularity is an
  // explicit diagnostic. It must not be regularised with an artificial R.
  function solve(a){
    const n=a.length;
    for(let i=0;i<n;i++){
      const norm=Math.max(...a[i].slice(0,n).map(amp));
      if(!Number.isFinite(norm)||norm===0)fail('DEGENERATE_NETWORK','matrix.'+i);
      a[i]=a[i].map(z=>scale(z,1/norm));
    }
    for(let i=0;i<n;i++){
      let pivot=i;
      for(let j=i+1;j<n;j++)if(amp(a[j][i])>amp(a[pivot][i]))pivot=j;
      if(!(amp(a[pivot][i])>1e-15))fail('SINGULAR_NETWORK','matrix.'+i);
      if(i!==pivot){const r=a[i];a[i]=a[pivot];a[pivot]=r}
      for(let j=i+1;j<n;j++){
        const f=div(a[j][i],a[i][i]);
        for(let k=i+1;k<=n;k++)a[j][k]=sub(a[j][k],mul(f,a[i][k]));
      }
    }
    const x=[];
    for(let i=n-1;i>=0;i--){
      let y=a[i][n];
      for(let j=i+1;j<n;j++)y=sub(y,mul(a[i][j],x[j]));
      x[i]=check(div(y,a[i][i]),'solution.'+i);
    }
    return x;
  }
  function incidence(names,from,to){
    if(from===to||![from,to].every(k=>k==='outside'||names.includes(k)))
      fail('BAD_ENDPOINT','link');
    return names.map(k=>Number(k===from)-Number(k===to));
  }
  // Signed passive diaphragm, both faces have the same effective Sd.
  // mass_kg includes the attached weight exactly once.
  function membrane(data){
    const keys=['sd_m2','mass_kg','compliance_m_N','resistance_Ns_m'];
    record(data,'membrane',keys);
    const s2=pos(data.sd_m2,'membrane.sd_m2')**2;
    return net.series([
      {kind:'mass',kg_m4:pos(data.mass_kg,'membrane.mass_kg')/s2},
      {kind:'resistance',Pa_s_m3:nonnegative(data.resistance_Ns_m,'membrane.resistance_Ns_m')/s2},
      {kind:'compliance',m3_Pa:pos(data.compliance_m_N,'membrane.compliance_m_N')*s2}
    ]);
  }
  // Lossless two-node spectral fixture. Only physical area and length,
  // no voice coils, radiation masses or fitted parameters.
  function modes(s){
    record(s,'modes',['air','chambers','links']);
    const air=record(s.air,'air',['rho_kg_m3','c_m_s']);
    const rho=pos(air.rho_kg_m3,'rho'),c=pos(air.c_m_s,'speed');
    if(!Array.isArray(s.chambers)||s.chambers.length!==2||!Array.isArray(s.links)||
        s.links.length>2||!s.links.length)fail('CARDINALITY','modes');
    const names=s.chambers.map(a=>net.node(record(a,'chamber',['id','net_m3']).id,'acoustic').id);
    if(names.includes('outside')||names[0]===names[1])fail('DUPLICATE_NODE','chambers');
    const C=s.chambers.map(a=>pos(a.net_m3,'net_m3')/(rho*c*c));
    let x=0,y=0,z=0,internal=false;
    const masses=s.links.map(l=>{
      record(l,'link',['from','to','length_m','area_m2']);
      const [a,b]=incidence(names,l.from,l.to);
      if(a*b)internal=true;
      const mass=pos(rho*pos(l.length_m,'length_m')/pos(l.area_m2,'area_m2'),'mass');
      x+=a*a/(mass*C[0]);y+=b*b/(mass*C[1]);z+=a*b/(mass*Math.sqrt(C[0]*C[1]));
      return mass;
    });
    if(!internal)fail('DISCONNECTED_CHAMBERS','links');
    const high=pos((x+y+Math.hypot(x-y,2*z))/2,'eigenvalue');
    const sealed=s.links.every(l=>l.from!=='outside'&&l.to!=='outside');
    const low=sealed?0:pos(1/(masses[0]*masses[1]*C[0]*C[1]*high),'eigenvalue');
    return {compliance_m3_Pa:C,mass_kg_m4:masses,staticMode:sealed,
      modes_Hz:[Math.sqrt(low)/tau,Math.sqrt(high)/tau]};
  }
  // Trusted compilation boundary. Each load is an actual NetworkSI element.
  // Unknowns are node pressures followed by local cone velocities. Positive
  // velocity injects Sd*v into the positive face and removes it at the other.
  function compile({cells,links,heads,driver,mechanics,source,connection}){
    const names=cells.map(c=>c.id),n=names.length,h=heads.length;
    // A mass/spring link can have exactly zero impedance. Retain its
    // signed volume flow as an unknown instead of dividing by Z or adding
    // a fictitious resistance. Old duct branches retain their reduction.
    let N=n+h;
    const flows=links.map(l=>l.kind==='membrane'?N++:-1);
    if(!n||n>2||!h||h>2||names.includes('outside')||names.some((id,i)=>names.indexOf(id)!==i))
      fail('NETWORK_TOPOLOGY','nodes');
    const nodes=names.map(id=>net.node(id,'acoustic'));
    const ambient=net.node('outside','acoustic');
    const find=id=>id==='outside'?ambient:nodes[names.indexOf(id)];
    const {R,M,C,bl}=mechanics,{rs_ohm:rs}=source,{sd_m2:S,re_ohm:re}=driver;
    const traces=heads.map(({id,positive,negative,polarity})=>{
      if(![1,-1].includes(polarity))fail('POLARITY','heads');
      const m=net.node('moving.'+id,'mechanical'),e=net.node('coil.'+id,'electrical');
      const ratio=incidence(names,positive,negative);
      return {id,polarity,coil:e,motion:m,motor:net.gyrator(e,m,bl),
        plus:net.piston(m,find(positive),S),minus:net.piston(m,find(negative),-S),
        injection_m2:ratio.map(y=>y*S)};
    });
    if(h===1?connection!=='single':!['series','parallel'].includes(connection))fail('WIRING','connection');
    const k=connection==='series'?h:1,b=h/k;
    const branch=heads.map((_,i)=>Math.floor(i/k));
    const force=traces.map(a=>a.polarity*a.motor.bl_N_A);
    const D=traces.map(a=>a.injection_m2);
    const B=links.map(d=>incidence(names,d.from,d.to));
    const graph={nodes:[...nodes,ambient],heads:traces,connection,links:links.map((d,i)=>({
      id:d.id,from:d.from,to:d.to,incidence:B[i],elements:d.load.elements,
      ...(flows[i]>=0?{kind:'membrane',sd_m2:d.sd_m2}:{})}))};
    // Terminal drive of 1 Vrms BEFORE Rs. Use the resulting transfer even
    // at zero stimulus. I_branch = 1/(k*Ze + b*Rs) - A*(Bl*v)_branch.
    function at(f){
      const one=[1,0],zero=[0,0];
      const w=tau*pos(f,'frequency_Hz');
      const coil=driver.blocked_RL===null?[re,w*driver.le_H]:sum([re,0],math.blocked(driver.blocked_RL,w));
      const mech=[R,w*M-1/(w*C)],string=scale(coil,k);
      const baseI=div(one,sum(string,[b*rs,0]));
      const Z=links.map(l=>check(l.load.impedance(w),'link.impedance'));
      const Y=cells.map(c=>check(c.load.admittance(w),'chamber.admittance'));
      const a=vector(N,()=>vector(N+1,()=>zero));
      for(let i=0;i<n;i++)a[i][i]=Y[i];
      for(const [q,col] of B.entries()){
        const slot=flows[q];
        if(slot>=0){
          for(let i=0;i<n;i++){
            a[i][slot]=[col[i],0];
            a[slot][i]=[col[i],0];
          }
          a[slot][slot]=scale(Z[q],-1);
          continue;
        }
        if(!(amp(Z[q])>0))fail('ZERO_BRANCH_IMPEDANCE','links.'+q);
        const y=div(one,Z[q]);
        for(let i=0;i<n;i++)for(let j=0;j<n;j++)a[i][j]=sum(a[i][j],scale(y,col[i]*col[j]));
      }
      function mutual(i,j){
        if(b===1)return baseI;
        return div(sub(branch[i]===branch[j]?one:zero,scale(baseI,rs)),string);
      }
      for(let i=0;i<h;i++){
        for(let j=0;j<n;j++){
          a[j][n+i]=[-D[i][j],0];
          a[n+i][j]=[D[i][j],0];
        }
        for(let j=0;j<h;j++){
          const z=scale(mutual(i,j),force[i]*force[j]);
          a[n+i][n+j]=i===j?sum(mech,z):z;
        }
        a[n+i][N]=scale(baseI,force[i]);
      }
      const sol=solve(a),p=sol.slice(0,n),v=sol.slice(n,n+h);
      const linkFlow=B.map((col,i)=>flows[i]>=0?sol[flows[i]]:div(dot(col,p),Z[i]));
      const currents=vector(b,q=>{
        let value=baseI;
        for(let j=0;j<h;j++)value=sub(value,scale(mul(mutual(q*k,j),v[j]),force[j]));
        return value;
      });
      const total=currents.reduce(sum,zero),term=sub(one,scale(total,rs));
      const impedance=amp(total)===0?null:check(div(term,total),'impedance');
      const back=traces.map((d,i)=>scale(currents[branch[i]],d.polarity));
      const u=traces.map((d,i)=>sum(mul(coil,back[i]),scale(v[i],bl)));
      const storage=p.map((value,j)=>mul(value,Y[j]));
      const residual=storage.map((a,j)=>sub(sum(a,dot(B.map(col=>col[j]),linkFlow)),dot(D.map(col=>col[j]),v)));
      return {p,v,Z,coil,mech,linkFlow,storage,currents,terminal:term,current:total,impedance,
        headCurrents:back,headVoltages:u,continuity:residual};
    }
    return Object.freeze({at,graph});
  }
  return Object.freeze({compile,modes,membrane,incidence,scale,sub,power,delays});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./network.cjs'):NetworkSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./acoustic-ops.cjs'):AcousticOpsSI);
if(typeof module!=='undefined'&&module.exports)module.exports=ChamberCircuitSI;
