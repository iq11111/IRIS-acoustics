   Lossless 1-D Webster equation, analytic propagator for both flare laws:
   https://pmc.ncbi.nlm.nih.gov/articles/PMC3316681/
   Baffled flat mouth radiation and Rayleigh pressure integral:
   https://www.comsol.com/model/baffled-piston-radiation-10137
   Plane wave range (first nonplanar circular duct eigenvalue):
   https://www3.nd.edu/~atassi/Teaching/ame60612/Notes/Acoustic_circular_duct1.pdf
*/
function simulateHorn(p) {
  'use strict';
  const reason=TaperProject.exclusion(p);
  if(!reason)return TaperProject.project(p);
  // Flex's old differential probe and the separate lab keep their own
  // load/geometry contracts. Never retry failed SI inputs with this path.
  const pi = Math.PI, tau = 2*pi, c = p.speed ?? 343, rho = p.tsData?.bulk?p.tsData.bulk/(c*c):1.204, sqrt2 = Math.SQRT2;
  const {w,h,d,t,fs,qes,qms,vas,re,vtc=0,profile='con'} = p;
  const {rs=0,le=0,dist=1,volts=2.83,angle=0,disp=0,brace=0} = p;
  const gross = (w-2*t)*(h-2*t)*(d-2*t)/1e6;
  const net = gross-disp-brace;
  const S=p.sd/1e4, A1=p.s1/1e4, A2=p.s2/1e4, L=p.len/100;
  const a=Math.sqrt(A2/pi), b=Math.sqrt(A1/pi);
  if (!(w>2*t && h>2*t && d>2*t && net>0 && S>0 && fs>0 && re>0 && c>0 &&
        qes>0 && qms>0 && vas>0 && dist>0 && re+rs>0 && vtc>=0 &&
        A2>=A1 && A1>0 && L>0 && (profile==='exp'||profile==='con'))) {
    throw new RangeError('Проверьте параметры рупора, камеры и динамика');
  }
  const ws=tau*fs, C=vas/1000/(rho*c*c*S*S), M=1/(ws*ws*C), R=ws*M/qms;
  const bl2=ws*M*re/qes, bl=Math.sqrt(bl2);
  // Estimate one side's low-frequency air mass in Mms from lim Im(Zrad)/w.
  // Keep the rear air load; the front will be replaced by the horn.
  const airM=8*rho*Math.pow(S/pi,1.5)/3;
  if (!(M>airM)) throw new RangeError('Масса Mms меньше воздушной нагрузки передней стороны');
  const qts=1/(1/qms+1/qes), ratio=Math.sqrt(1+vas/net);
  const fc=fs*ratio, qtc=ratio/(1/qms+re/(qes*(re+rs)));
  const K=ratio*ratio/C, Ct=vtc/1000/(rho*c*c);
  const exp=profile==='exp';
  const slope=Math.log(a/b)/L;
  const g1=exp?slope:(a-b)/(L*b), g2=exp?slope:(a-b)/(L*a);
  const hornCutoff=exp?slope*c/tau:null;
  const hornLitres=1000*TaperGeometrySI.volume(exp?'exponential':'cone',A1,A2,L);
  const limitHz=Math.min(c*500/(Math.max(w,h,d)-2*t),1.84118*c/(tau*a));
  const ref = rho*S*bl/(tau*dist*M*(re+rs));
  const dB = v => 20*Math.log10(Math.max(1e-12,v));
  const refSpl = dB(ref*volts/2e-5);
  // Composite Gauss-Legendre on [0,1] for the radiation integrals only.
  const nodes=[.033765242898424,.169395306766868,.380690406958402,
               .619309593041598,.830604693233132,.966234757101576];
  const weights=[.085662246189585,.180380786524069,.233956967286346,
                 .233956967286346,.180380786524069,.085662246189585];
  const panels=Math.min(96,4+Math.ceil(1000*a/c));
  const rad=[], fieldPts=[];
  const lateral=dist*Math.abs(Math.sin(angle*pi/180));
  const z=dist*Math.cos(angle*pi/180);
  for(let j=0;j<panels;j++) for(let i=0;i<6;i++) {
    const theta=pi*(j+nodes[i])/panels;
    const weight=weights[i]/panels;
    // R+jX = 1-J1(2ka)/ka + j H1(2ka)/ka via integral forms.
    rad.push([2*a*Math.sin(theta/2),2*weight*Math.cos(theta/2)**2]);
    // Rayleigh kernel over circular rings centred on the microphone's
    // projection onto the mouth. Each ring subtends angle 2*alpha.
    if(lateral>0) {
      const alpha=Math.atan2(a*Math.sin(theta),lateral-a*Math.cos(theta));
      const range=Math.sqrt(dist*dist+a*a-2*lateral*a*Math.cos(theta));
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
    // With psi=sqrt(A)*pressure, Webster gives psi''+kappa^2 psi=0.
    // Back-propagate [p2,U2]=[Zrad,1] without dividing by the throat flow.
    const k=omega/c, kappa2=k*k-(exp?slope*slope:0), q=Math.sqrt(Math.abs(kappa2));
    const co=kappa2<0?Math.cosh(q*L):Math.cos(q*L);
    const si=q===0 ? L : (kappa2<0?Math.sinh(q*L):Math.sin(q*L))/q;
    const Zr=radiation(k);
    const A=a/b*(co-g2*si), B=omega*rho*si/(pi*a*b);
    const H=pi*a*b*((g1*g2+kappa2)*si-(g1-g2)*co)/(omega*rho);
    const J=b/a*(co+g1*si);
    const pressure=[A*Zr[0],A*Zr[1]+B];
    const throat=[J-H*Zr[1],H*Zr[0]];
    const flow=sum(throat,mul([0,omega*Ct],pressure));
    const Zm=[R,omega*(M-airM)-K/omega];
    const D=sum(mul(Zm,flow),mul([S*S,0],pressure));
    const coil=p.tsData?.fit?(typeof TsBench!=='undefined'?TsBench:require('./ts-measure.js')).branch(p,omega):[re,omega*le/1000];
    const Ze=sum(coil,div(mul([bl2,0],flow),D));
    const current=div(input,[Ze[0]+rs,Ze[1]]);
    const forceOverD=div(mul([bl,0],current),D);
    const velocity=mul(forceOverD,flow);
    const output=mul([S,0],forceOverD);
    const kernel=pressureKernel(k);
    const pa=mul([0,rho*f],mul(output,kernel));
    const db = dB(amp(pa)/ref);
    const ph = Math.atan2(pa[1],pa[0]);
    const prev = rows[i-1];
    if (prev && f3===null && rows[0].db<threshold && prev.db<threshold && db>=threshold) {
      f3 = prev.f*(f/prev.f)**((threshold-prev.db)/(db-prev.db));
    }
    angles.push(i ? ph+tau*Math.round((angles[i-1]-ph)/tau) : ph);
    rows.push({
      f, db, wallPa:sqrt2*volts*amp(velocity)*S*rho*c*c/(omega*net/1000), spl: dB(amp(pa)*volts/2e-5), z:amp(Ze),zPhase:Math.atan2(Ze[1],Ze[0])*180/pi,
      exc: sqrt2*volts*amp(velocity)*1000/omega,
      xArg29:Math.atan2(velocity[1],velocity[0])-Math.PI/2,uArg29:[Math.atan2(output[1],output[0])],
      air: sqrt2*volts*amp(output)/A2, acoustic:(amp(output)*volts)**2*Zr[0],
      throatAir:sqrt2*volts*amp(output)*amp(throat)/A1, zPhase: Math.atan2(Ze[1],Ze[0])*180/pi,
      power: (amp(current)*volts)**2*re,
      phase: ph*180/pi, gd:0
    });
    if(src) {
      // D already includes the rear chamber spring in K and the front horn
      // load. Use flow-scaled coefficients so a throat antiresonance is safe.
      const rear=[0,-rho*c*c/(omega*net/1000)];
      const hornFree=[R,omega*(M-airM)-1/(omega*C)];
      const {source,inv}=src.sample({omega,coil,Zm:hornFree,D,flow,horn:{rear,front:pressure},
        pressure:mul(rear,flow),forceOverD,current,velocity,pa});
      const dOut=mul([S*S,0],mul(rear,inv));
      source.h=mul([0,rho*f],mul(dOut,kernel));
      source.throat=mul([volts,0],mul(output,pressure));
      source.dthroat=mul(dOut,pressure);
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
  return {taper:{engine:'legacy',reason},gross,net,portLitres:0,eqD:0,leff:0,fb:null,fc,qtc,qts,f3,rows,mms:M*1000,cms:C*1000,bl,
          limitHz,rDriver:dist,rPort:null,refSpl,hornLitres,compression:S/A1,hornCutoff,
          throatDiam:2000*b,mouthDiam:2000*a,frontMass:airM*1000};
}
if(typeof module!=='undefined' && module.exports) module.exports=simulateHorn;

