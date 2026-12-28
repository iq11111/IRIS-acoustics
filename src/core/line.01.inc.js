function simulateLine(p,g) {
  'use strict';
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
  function piston(A2,lateral,z) {
    const a=Math.sqrt(A2/pi), range0=Math.hypot(lateral,z);
    // Composite Gauss-Legendre on [0,1] for the radiation integrals only.
    const nodes=[.033765242898424,.169395306766868,.380690406958402,
                 .619309593041598,.830604693233132,.966234757101576];
    const weights=[.085662246189585,.180380786524069,.233956967286346,
                   .233956967286346,.180380786524069,.085662246189585];
    const panels=Math.min(96,4+Math.ceil(1000*a/c));
    const rad=[], fieldPts=[];
    for(let j=0;j<panels;j++) for(let i=0;i<6;i++) {
      const theta=pi*(j+nodes[i])/panels;
      const weight=weights[i]/panels;
      // R+jX = 1-J1(2ka)/ka + j H1(2ka)/ka via integral forms.
      rad.push([2*a*Math.sin(theta/2),2*weight*Math.cos(theta/2)**2]);
      // Rayleigh kernel over circular rings centred on the microphone's
      // projection onto the mouth. Each ring subtends angle 2*alpha.
      if(lateral>0) {
        const alpha=Math.atan2(a*Math.sin(theta),lateral-a*Math.cos(theta));
        const range=Math.sqrt(range0*range0+a*a-2*lateral*a*Math.cos(theta));
        fieldPts.push([range-dist,2*weight*alpha*lateral*Math.sin(theta)/(a*range)]);
      }
    }
    const inner=Math.max(a-lateral,0), axial=Math.abs(z);
    const span=inner>0?inner*inner/(Math.hypot(axial,inner)+axial):0;
    function radiation(k) {
      let rr=0,xx=0;
      for(let n=0;n<rad.length;n++) {
        const phase=k*rad[n][0];
        rr+=rad[n][1]*2*Math.sin(phase/2)**2;
        xx+=rad[n][1]*Math.sin(phase);
      }
      return [rho*c*rr/A2,rho*c*xx/A2];
    }
    function pressureKernel(k) {
      // All rings inside the aperture, including the on-axis case: analytic.
      const u=k*span/2, level=2*span/(a*a)*(u?Math.sin(u)/u:1);
      const phase=k*(axial-dist)+u;
      let x=level*Math.cos(phase), y=-level*Math.sin(phase);
      for(let n=0;n<fieldPts.length;n++) {
        const phase=k*fieldPts[n][0];
        x+=fieldPts[n][1]*Math.cos(phase);
        y-=fieldPts[n][1]*Math.sin(phase);
      }
      return [x,y];
    }
  
    return {radiation,pressureKernel,r:range0};
  }
  const side=p.fold==='qw'&&p.free&&(p.driverWall29==='right'||p.driverWall29==='left');
  const front=side?piston(S,Math.hypot(mz-p.x/1000,my-p.y/1000),mx-(p.driverWall29==='right'?w/1000:0)):
    piston(S,Math.hypot(mx-p.x/1000,my-p.y/1000),mz);
  const out=piston(A2,Math.hypot(mz-mouth.z/1000,my-mouth.y/1000),mx-mouth.x/1000);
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
  // [P,U] at a segment input = [cosh, Z sinh; sinh/Z, cosh] [P,U]out.
  // Loss is a user-specified empirical one-way attenuation; no dispersion.
  function propagate(list,P,U,alpha,k,means) {
    for(let i=0;i<list.length;i++) {
      const [l,Z]=list[i], ch=Math.cosh(alpha*l), sh=Math.sinh(alpha*l);
      const co=Math.cos(k*l), si=Math.sin(k*l);
      const A=[ch*co,sh*si], B=[sh*co,ch*si];
      if(means) {
        // Exact mean of p(s)=P*cosh(λs)+Z*U*sinh(λs). Integrate each side
        // of a split segment separately; its weight is its length fraction.
        const j=list[i][2], q=[alpha*l,k*l], meanA=div(B,q);
        const meanB=Math.abs(q[0])+Math.abs(q[1])<1e-5?
          mul([.5,0],q):div([A[0]-1,A[1]],q);
        const avg=sum(mul(meanA,P),mul(mul([Z,0],meanB),U));
        means.push([j,mul([1000*l/segments[j].len,0],avg)]);
      }
      const next=sum(mul(A,P),mul([Z*B[0],Z*B[1]],U));
      U=sum(mul(A,U),mul([B[0]/Z,B[1]/Z],P));
      P=next;
    }
    return [P,U];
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
    let input = [1,0];
    if (p.hp>0) input = mul(input,filter(f,p.hp,true));
    if (p.lp>0) input = mul(input,filter(f,p.lp,false));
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
  return {gross,net,portLitres:0,eqD:2000*Math.sqrt(A2/pi),leff:lengthMm,fb:null,fc:null,
          qtc:null,qts,f3,rows,mms:M*1000,cms:C*1000,bl,
          limitHz,rDriver:front.r,rPort:out.r,refSpl,lineHz,quarter,lengthMm};
}

