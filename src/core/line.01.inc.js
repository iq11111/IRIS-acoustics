function simulateLine(p,g) {
  'use strict';
  // The car trunk optimizer is a separate historical worker. It does not
  // receive the prepared v29 project or the main solver graph.
  const reason=typeof qwTrunkOnly3e!=='undefined'&&qwTrunkOnly3e?'TRUNK_SEARCH':WaveProject.exclusion(p,g);
  if(!reason)return WaveProject.project(p,g);
  if(p.exitSide==='front'||g?.frontR3){
    // Flex requests distributed internal pressure from the historical
    // probe, not a replacement response for the user's project.
    if(reason!=='FLEX_PROBE')throw RangeError('QW / '+reason);
    QwFrontR3.verify(p,g)
  }
  const pi = Math.PI, tau = 2*pi, c = p.speed ?? 343, rho = p.tsData?.bulk?p.tsData.bulk/(c*c):1.204, sqrt2 = Math.SQRT2;
  const {w,h,fs,qes,qms,vas,re,loss=0} = p;
  const {rs=0,le=0,dist=1,volts=2.83,angle=0} = p;
  const {gross,net,segments,mouth}=g;
  const S=p.sd/1e4, bh=p.fold==='bh', chamber=bh?g.chamber:0, tap=bh?0:g.tap;
  const lengthMm=segments.reduce((n,s)=>n+s.len,0);
  if (!(net>0 && S>0 && fs>0 && re>0 && c>0 && qes>0 && qms>0 && vas>0 &&
        dist>0 && re+rs>0 && loss>=0 && chamber>=0 && lengthMm>0 &&
        tap>=0 && tap<=lengthMm && segments.every(s=>s.area>0 && s.len>0))) {
    throw new RangeError('Проверьте параметры линии и динамика');
  }
  const ws=tau*fs, C=vas/1000/(rho*c*c*S*S), M=1/(ws*ws*C), R=ws*M/qms;
  const bl2=ws*M*re/qes, bl=Math.sqrt(bl2);
  // Replace both free-air loads with front radiation + rear line impedance.
  const airM=2*8*rho*Math.pow(S/pi,1.5)/3;
  if (!(M>airM)) throw new RangeError('Проверьте Mms и Sd — расчётная масса воздуха превышает Mms');
  const qts=1/(1/qms+1/qes), Ct=chamber/1000/(rho*c*c);
  const A2=segments[segments.length-1].area/1e4;
  const quarter=c*250/lengthMm;
  const maxArea=Math.max(...segments.map(s=>s.area))/1e4;
  // Approximate transverse cutoff; exact aspect ratios not supplied.
  const limitHz=1.84118*c/(tau*Math.sqrt(maxArea/pi));
  const stub=[], path=[];
  let x=0;
  for(let j=0;j<segments.length;j++) {
    const s=segments[j];
    const left=Math.max(0,Math.min(s.len,tap-x)), Z=rho*c*1e4/s.area;
    if(left>0) stub.push([left/1000,Z,j]);
    if(s.len>left) path.push([(s.len-left)/1000,Z,j]);
    x+=s.len;
  }
  path.reverse();
  const ref = rho*S*bl/(tau*dist*M*(re+rs));
  const dB = v => 20*Math.log10(Math.max(1e-12,v));
  const refSpl = dB(ref*volts/2e-5);
  // Microphone based at the baffle centre. Equivalent-area flat radiator
  // on the side; mirror its pattern to both sides, without cabinet shadowing.
  const mx=w/2000+dist*Math.sin(angle*pi/180), my=h/2000;
  const mz=-dist*Math.cos(angle*pi/180);
  const piston=(a,b,z)=>WaveCellSI.piston(a,b,z,dist,rho,c);
  const side=p.fold==='qw'&&p.free&&(p.driverWall29==='right'||p.driverWall29==='left');
  const front=side?piston(S,Math.hypot(mz-p.x/1000,my-p.y/1000),mx-(p.driverWall29==='right'?w/1000:0)):
    piston(S,Math.hypot(mx-p.x/1000,my-p.y/1000),mz);
  const out=p.exitSide==='front'?piston(A2,Math.hypot(mx-mouth.x/1000,my-mouth.y/1000),mz):
    piston(A2,Math.hypot(mz-mouth.z/1000,my-mouth.y/1000),mx-mouth.x/1000);
  // rms phasors [real, imaginary]
  const mul = ([a,b],[u,v]) => [a*u-b*v,b*u+a*v];
  const div = ([a,b],[u,v]) => {
    const sq = u*u+v*v;
    return [(a*u+b*v)/sq,(b*u-a*v)/sq];
  };
  const sum = ([a,b],[u,v]) => [a+u,b+v];
  const amp = ([a,b]) => Math.hypot(a,b);
  function filter(f,cut,high) {
    const x = f/cut;
    return div([high ? -x*x : 1,0],[1-x*x,sqrt2*x]);
  }
  function propagate(list,P,U,alpha,k,means) {
    return WaveCellSI.propagate(list,P,U,alpha,k,{mul,div,sum},null,means?{segments,means}:null);
  }
  function load(f,record=false) {
    const k=tau*f/c, alpha=loss*Math.log(10)/20*Math.sqrt(f/100);
    const Zr=out.radiation(k);
    const main=record?[]:null,closed=record?[]:null;
    const [P,U]=propagate(path,Zr,[1,0],alpha,k,main);
    // Closed end has zero volume flow. Cross-multiplication handles the
    // pressure node of the stub without division by zero.
    const [Ps,Us]=propagate(stub,[1,0],[0,0],alpha,k,closed);
    const pressure=mul(P,Ps);
    const flow=sum(sum(mul(U,Ps),mul(Us,P)),mul([0,tau*f*Ct],pressure));
    const lineZ=amp(pressure)/Math.max(1e-24,amp(flow));
    let profile;
    if(record) {
      // The rear-loaded horn's first spans are one lumped pressure chamber.
      // The remaining indices follow g.path, including the outlet extension.
      const skip=bh?Math.max(0,(g.segs?.length??segments.length)-segments.length):0;
      profile=Array.from({length:skip+segments.length},(_,j)=>j<skip?pressure:[0,0]);
      for(const [j,m] of main) profile[skip+j]=mul(m,Ps);
      for(const [j,m] of closed) profile[skip+j]=sum(profile[skip+j],mul(m,P));
    }
    return {pressure,flow,Ps,Zr,lineZ,profile};
  }
  const src=p.source13?(typeof sourceModel13==='function'?sourceModel13:require('./physics.js').sourceModel13)
    (p,{S,M,C,R,bl,bl2,rs,volts,mul,sum,div}):null;
  const rows=[], angles=[];
  const intervals = src?.frequency ? 0 : 512;
  let f3 = null;
  const threshold = -10*Math.log10(2);
  for (let i=0;i<=intervals;i++) {
    const f = src?.frequency??10*100**(i/intervals), omega = f*tau;
    let input;
    if(reason==='TRUNK_SEARCH'){
      if((p.hpOrder??2)!==2||(p.lpOrder??2)!==2)throw RangeError('TRUNK_FILTER_ORDER');
      input=[1,0];
      if(p.hp>0)input=mul(input,filter(f,p.hp,true));
      if(p.lp>0)input=mul(input,filter(f,p.lp,false));
    }else input=TransducerSI.stimulus(f,p.hp??0,p.lp??0,p);
    const k=omega/c, Zf=front.radiation(k);
    const {pressure,flow,Ps,Zr,lineZ,profile}=load(f,!!src);
    const Zm=sum([R,omega*(M-airM)-1/(omega*C)],mul([S*S,0],Zf));
    const D=sum(mul(Zm,flow),mul([S*S,0],pressure));
    const coil=p.tsData?.fit?(typeof TsBench!=='undefined'?TsBench:require('./ts-measure.js')).branch(p,omega):[re,omega*le/1000];
    const Ze=sum(coil,div(mul([bl2,0],flow),D));
    const current=div(input,[Ze[0]+rs,Ze[1]]);
    const forceOverD=div(mul([bl,0],current),D);
    const velocity=mul(forceOverD,flow);
    // Positive cone velocity points out of the box: rear volume velocity
    // has opposite polarity. Relative propagation delay remains in phase.
    const Uf=mul([S,0],velocity), output=mul([-S,0],mul(forceOverD,Ps));
    const kFront=front.pressureKernel(k), kRear=out.pressureKernel(k);
    const direct=mul(Uf,kFront), rear=mul(output,kRear);
    const pa=mul([0,rho*f],sum(direct,rear));
    const db = dB(amp(pa)/ref);
    const ph = Math.atan2(pa[1],pa[0]);
    const prev = rows[i-1];
    if (prev && f3===null && rows[0].db<threshold && prev.db<threshold && db>=threshold) {
      f3 = prev.f*(f/prev.f)**((threshold-prev.db)/(db-prev.db));
    }
    angles.push(i ? ph+tau*Math.round((angles[i-1]-ph)/tau) : ph);
    rows.push({
      f, db, spl: dB(amp(pa)*volts/2e-5), z:amp(Ze),zPhase:Math.atan2(Ze[1],Ze[0])*180/pi,
      exc: sqrt2*volts*amp(velocity)*1000/omega,
      xArg29:Math.atan2(velocity[1],velocity[0])-Math.PI/2,uArg29:[Math.atan2(output[1],output[0])],
      air:sqrt2*volts*amp(output)/A2, lineZ,
      acoustic:(amp(output)*volts)**2*Zr[0]+(amp(Uf)*volts)**2*Zf[0],
      zPhase: Math.atan2(Ze[1],Ze[0])*180/pi,
      power: (amp(current)*volts)**2*re,
      phase: ph*180/pi, gd:0
    });
    if(src) {
      // One extra flow at the driver tap, not an array of independent
      // distributed sources. Do not divide by tap pressure near a stub node.
      const {source,drive,response}=src.sample({omega,coil,Zm,D,flow,pressure,forceOverD,current,velocity,pa});
      const frontFlow=mul([S,0],source.dv),rearFlow=mul(Ps,response);
      source.h=mul([0,rho*f],sum(mul(frontFlow,kFront),mul(rearFlow,kRear)));
      source.seg=profile.map(m=>mul(m,drive));
      source.zseg=profile.map(m=>mul(m,response));
      rows[i].source13=source;
    }
  }
  // -d(phi)/d(omega), central differences on an irregular frequency grid.
  for (let i=0;intervals && i<=intervals;i++) {
    const j = Math.max(1,Math.min(intervals-1,i));
    const a=rows[j].f-rows[j-1].f, b=rows[j+1].f-rows[j].f;
    const lo=(angles[j]-angles[j-1])/a, hi=(angles[j+1]-angles[j])/b;
    const slope=(lo*b+hi*a+2*(rows[i].f-rows[j].f)*(hi-lo))/(a+b);
    rows[i].gd = -slope*1000/tau;
  }
  // First input-impedance maximum resolvable by the frequency grid.
  let lineHz=null;
  for(let i=1;i<intervals;i++) {
    if(rows[i].lineZ>rows[i-1].lineZ && rows[i].lineZ>=rows[i+1].lineZ) {
      let lo=rows[i-1].f, hi=rows[i+1].f;
      for(let j=0;j<20;j++) {
        const a=(2*lo+hi)/3, b=(lo+2*hi)/3;
        if(load(a).lineZ>load(b).lineZ) hi=b; else lo=a;
      }
      lineHz=(lo+hi)/2;
      break;
    }
  }
  return {wave:{engine:'legacy',reason},gross,net,portLitres:0,eqD:2000*Math.sqrt(A2/pi),leff:lengthMm,fb:null,fc:null,
          qtc:null,qts,f3,rows,mms:M*1000,cms:C*1000,bl,
          limitHz,rDriver:front.r,rPort:out.r,refSpl,lineHz,quarter,lengthMm};
}

