// https://pure.tue.nl/ws/portalfiles/portal/2500663/716638.pdf#page=126
// Re(tau_wall/u)=mu/delta=sqrt(rho*mu*omega/2). With u=U/S, the
// dissipated power per rms volume flow squared is that factor times
// integral(P/S^2 dx). For a round tube this gives sqrt(2*rho*mu*omega)
// times L/(pi*r^3), cf. (12.26) in doi:10.1515/9781644698273-007.
// Requires delta << S/P and plane, small-signal flow. This is a resistance
// model only: no boundary-layer reactance, turbulent jet or turn penalties.
function portWallModel(p,g,rho,wb,Map) {
  'use strict';
  const enabled=!!p.vent && p.portFriction===true;
  const info={enabled,length:p.vent?p.pl:0,parts:[],deltaMm:null,minRadiusMm:null};
  if(!enabled)return {info};
  const mu=1.81e-5; // air at 20 C, Pa s
  info.deltaMm=1000*BoundarySI.thickness(rho,mu,wb);
  // Locally uniform flow through cuts, using the projected axial length.
  // Each cut opens a strip of area span*rise and two extra short edges.
  // Integrate the changed P/S^2 over the physical lip, not the end mass.
  function lip(A,P,B,span,count,edge){
    if(!B||!span)return 0;
    const round=edge==='radius', n=32, step=(round?Math.PI/2:1)/n;
    let sum=0;
    for(let i=0;i<=n;i++){
      const t=i*step, rise=B*(round?1-Math.cos(t):t);
      const dx=round?Math.cos(t):1;
      const value=(P+2*count*rise)/(A+span*rise)**2-P/(A*A);
      sum+=(i===0||i===n?1:i%2?4:2)*value*dx;
    }
    return B*step*sum/3;
  }
  function part(area,perimeter,length,mass,correction,shared){
    // Lengths in mm and areas in mm^2. The integral has units m^-2.
    const coeff=1e6*BoundarySI.wallCoefficient(rho,mu,perimeter,length,area,correction+(g.fin18?.loss||0));
    const segment={area,perimeter,length,shared,mass,r:coeff*Math.sqrt(wb)};
    info.parts.push(segment);
    return {mass,coeff};
  }
  const branches=g.areas.map((A,i)=>{
    const P=g.perimeters[i];
    const cut=g.bell29?g.bell29.friction:lip(A,P,g.bevelOuter,g.outerSpans[i],g.outerCuts[i],g.edgeOuter)+
              lip(A,P,g.bevelInner,g.innerSpans[i],g.innerCuts[i],g.edgeInner);
    return part(A,P,g.branchLength,1000*rho*(g.branchLength+g.corrections[i])/A,cut,false);
  });
  let common={mass:0,coeff:0};
  if(g.shared){
    const A=g.turnArea, P=2*(g.sw+g.sh), L=p.pl-g.ribLen;
    common=part(A,P,L,1000*rho*(L+g.turnShift)/A,
      lip(A,P,g.bevelInner,g.lipSpanInner,1,g.edgeInner),true);
  }
  info.minRadiusMm=Math.min(...info.parts.map(s=>s.area/s.perimeter));
  function impedance(omega){
    const scale=Math.sqrt(omega);
    if(!g.split)return {R:(branches[0].coeff+common.coeff)*scale,X:omega*Map};
    // Unequal full channels have different phase as well as amplitude.
    // Combine their admittances before adding the shared elbow in series.
    let a=0,b=0;
    const shares=branches.map(({mass,coeff})=>{
      const r=coeff*scale, x=omega*mass, inv=1/(r*r+x*x);
      a+=r*inv; b+=x*inv;
      return [r*inv,-x*inv];
    });
    const den=a*a+b*b, r=a/den, x=b/den;
    for(const z of shares){
      const yr=z[0],yi=z[1];
      z[0]=yr*r-yi*x; z[1]=yr*x+yi*r;
    }
    return {R:r+common.coeff*scale,X:x+common.mass*omega,shares};
  }
  return {info,impedance};
}

// Keep the vibration and assembly probe range of Preview 8.
function sourceModel13(p,parts){
  const f=p.sourceHz13;
  if(f!==undefined&&!(Number.isFinite(f)&&f>=10&&f<=1000))
    throw new RangeError('Для расчёта колебаний выберите частоту от 10 до 1000 Гц.');
  return TransducerSI.coupling(f,parts);
}

// The pre-packet interface for a lined sealed cavity passes its calculated
// lining and gross volume to a worker. A lining has cutouts on specific
// mounting planes. Keep those exact planes with the *returned* layout for
// this round trip. Never infer a plane from the driver's local coordinates.
// This compatibility record is neither a project field nor a new job format.
function liningKey29(q){
  return JSON.stringify([q.shape29,q.w,q.h,q.d,q.t,q.airShapeLitres29,
    q.x,q.y,q.diam,q.cut,q.depth,q.driverDepth,q.contour29,q.twin21,q.isobaric,q.isoLayout22,
    q.ventDia,q.ventMin,q.driverWall29,q.stiffeners,q.foam20]);
}
function legacyLayout29(p){
  const mount=p.liningAir29?.cutouts29;
  if(!mount||!p.foam20||p.vent||Object.hasOwn(p,'apertures29')||mount.forLayout!==liningKey29(p))return p;
  return {...p,apertures29:mount.frames}
}

function simulate(p) {
  'use strict';
  ProjectInputs2.checkPair(p);
  // A legacy page probe may supply an entire, unprepared non-rectangular
  // project. Only that case can ask the geometry layer to make a snapshot.
  // Prepared jobs and the SI solver never require a browser binding.
  const shaped=ProjectInputs2.shaped(p);
  const fromEditor=shaped&&!ProjectInputs2.hasShapeData(p);
  p=ProjectInputs2.withShape(p,!shaped?null:fromEditor?
    globalThis.irisShape29?.solverSnapshot?.(p):legacyLayout29(p));
  // This is the effective-input seam. Raw projects enter through working().
  if(DuctProject.accepts(p)){
    try{return DuctProject.legacy(p)}
    catch(e){
      // Keep the exact machine-readable cause through the host boundary.
      if(!e.code||!e.path)throw e;
      const overlap=['BASKET_OUTSIDE','MOUTH_OVERLAP','BASKET_OVERLAP','DUCT_BASKET_COLLISION','BASKET_COLLISION'].includes(e.code);
      const problem=overlap?'Проверьте габариты и зазор между корзиной, магнитом и портом. / Check basket, motor and port clearance.':
        'Проверьте размеры, стенку и длину щели. / Check slot dimensions, wall and length.';
      e.message=problem+' '+e.message;
      throw e;
    }
  }
  if(ArrayProject.multi(p))return ArrayProject.legacy(p,p.foam20?foamGeometry20(p):null);
  if(Drivers29.mixed(p))throw new RangeError('Смешанное соединение требует прямоугольного ЗЯ или ФИ с одной прямой трубой либо простой прямой или Г-образной щелью. / Mixed wiring requires a rectangular sealed box or one supported straight or L vent.');
  if(SealedProject.accepts(p))return SealedProject.legacy(p,p.foam20?foamGeometry20(p):null);
  if(VentedProject.accepts(p)){
    const r=VentedProject.legacy(p,p.foam20?foamGeometry20(p):null);
    Object.defineProperty(r,'engine3a',{value:VentedSI.model});
    return r;
  }
  const pr=p.activePR25&&!p.fold&&!p.vent&&!p.bp22&&!p.horn?PR25.clean(p.pr25):null;
  const prExclusion=pr?PassiveProject.exclusion(p,pr):null;
  if(pr&&!prExclusion){
    try{return PassiveProject.legacy(p,pr)}
    catch(e){
      if(e.code&&e.path)e.message='Проверьте параметры ПИ, объём и зазоры. / Check PR, volume and clearances. '+e.message;
      throw e;
    }
  }
  // Common piston velocity, uniform chamber pressure, matched heads and
  // equal drive polarity. Sd and Vas add. C_total=C/N, M_total=N*M.
  // BL follows from Qes and the equivalent winding. Excursion is per cone.
  const original21=p,count21=Drivers29.count(p),two21=count21>1;
  const reFac21=two21?Drivers29.factor(p):1;
  if(two21)p={...p,sd:count21*p.sd,vas:count21*p.vas,disp:count21*p.disp,pe:count21*p.pe,re:p.re*reFac21,le:p.le*reFac21};
  const pi = Math.PI, tau = 2*pi, c = p.speed ?? 343, rho = p.tsData?.bulk?p.tsData.bulk/(c*c):1.204, sqrt2 = Math.SQRT2;
  const {w,h,d,t,pd,pl,fs,qes,qms,vas,re} = p;
  const {rs=0,le=0,ql=7,dist=1,volts=2.83,angle=0,disp=0,brace=0} = p;
  const gross=shaped?p.airShapeLitres29:(w-2*t)*(h-2*t)*(d-2*t)/1e6;
  const slot = p.vent && p.slot === true, end=p.end??.732;
  const geo=portGeometry(p), {sw,sh,px,py}=geo, multi=geo.parallel20, gap13=multi?null:geo.gap13;
  if(geo.flareError29)throw new RangeError(geo.flareError29);
  if(geo.bend&&!Dock26.eligible(p))throw new RangeError(Dock26.elbowWarning);
  if(Dock26.active(p)&&(!Dock26.eligible(p)||!Dock26.bounds(p)||pl<t))throw new RangeError('Проверьте положение порта и выбранную стенку.');
  if(multi){const issue=portProblem20(p);if(issue)throw new RangeError(issue)}
  if(gap13?.invalid)throw new RangeError('Конец порта пересекает стенку короба.');
  // The blocked duct remains excluded from the working cabinet volume.
  const vent=p.vent&&!gap13?.blocked;
  // Fin and air occupy the same gross duct envelope. Count it once, and
  // exclude the baffle thickness already excluded from gross volume.
  if(geo.bend&&!geo.fitBend)throw new RangeError('Проверьте длину полки, высоту подъёма Г-порта и зазор над выходом.');
  const portLitres = geo.dispMm3/1e6;
  // Workers receive the same compact layer model as the interactive preview.
  const foamCalc20=p.foam20?(shaped?p.liningAir29:foamGeometry20(p)):null;
  const prLitres=pr?pr.n*pr.disp:0;
  const net = gross-disp-brace-prLitres-portLitres-(foamCalc20?.solid||0);
  const S = p.sd/1e4, Sp=vent?(geo.sumArea20||geo.a)/1e6:0;
  const eqD = multi ? Math.sqrt(4*geo.sumArea20/pi) : vent ? geo.eq : 0, leff=multi?geo.sumArea20/geo.inertance20:vent?geo.leff:0;
  const {active,gamma,qa}=fillParameters(p), netEq=net*gamma;
  const V = netEq/1000;
  if (!(V>0 && w>2*t && h>2*t && d>2*t && S>0 && fs>0 && re>0 &&
        qes>0 && qms>0 && vas>0 && dist>0 && re+rs>0 &&
        c>0 && (!(active||pr) || ql>0) && (!p.vent || (geo.valid && geo.a>0 && pl>0 && ql>0 && end>=0 && (slot ? sw>0 && sh>0 : pd>0))))) {
    throw new RangeError('Проверьте объём, размеры и параметры динамика');
  }
  // Recover the equivalent mass, compliance, motor strength and mechanical loss.
  const {C,M,R,bl2,bl,qts}=TransducerSI.motor(fs,vas/1000,qms,qes,re,rho,c,S);
  const Cab=V/(rho*c*c);
  const liner20=foamCalc20?.volume?foamAir20(foamCalc20,netEq,rho,c):null;
  const {fc,qtc,Rbox}=vent||pr?{fc:null,qtc:null,Rbox:0}:
    TransducerSI.alignment(fs,vas/1000,V,qes,qms,re,rs,active?1/ql+1/qa:0,M,S,liner20);
  const Map = vent ? rho*leff/1000/Sp : 0;
  const prModel=pr?PR25.model(pr,Cab):null;
  const wb = pr?prModel.wb:vent ? 1/Math.sqrt(Map*Cab) : 0;
  const fb = vent||pr ? wb/tau : null;
  // Nominal Fb uses inviscid mass. The full frequency-dependent slit
  // impedance replaces (never duplicates) that additional mass in the circuit.
  const baseMass=gap13?.active?rho*gap13.leff0/1000/Sp:Map;
  const {info:portLoss,impedance:wallZ}=multi?parallelPorts20(p,geo,rho,wb):portWallModel(gap13?.blocked?{...p,vent:false}:p,geo,rho,wb,baseMass);
  const gapModel=gap13?portGapEngine13():null;
  const portZ=gapModel?gapModel.circuit(gap13,rho,baseMass,wallZ):wallZ;
  const atFb=portZ?portZ(wb):null;
  const portR=atFb?atFb.R:0, portQ=portR>0?atFb.X/portR:null;
  if(gap13){
    gap13.fb0=c/tau*Math.sqrt(geo.a/(netEq*gap13.leff0));
    if(vent){
      const z=gapModel.impedance(gap13,rho,wb);
      gap13.loss=z.R;
      gap13.mass=Map-baseMass;
      gap13.dynamicMass=z.X/wb;
      gap13.q=z.R>0?atFb.X/z.R:null;
    }
  }
  const G = vent||pr ? wb*Cab/ql : 0;
  // Small (1973), eqs. 5 and 17: leakage is a shunt, absorption is
  // resistance R_AB in series with C_AB. Neither includes vent friction.
  const Rabs = (vent||pr) && active ? 1/(wb*Cab*qa) : 0;
  const limitHz = Math.min(c*500/(Math.max(w,h,d)-2*t),multi?c*250/Math.max(...multi.map(o=>o.ref.pl)):Infinity);
  // Ideal 2 pi mass-controlled passband, normalized to the baffle centre.
  const ref = rho*S*bl/(tau*dist*M*(re+rs)); // Pa RMS per V
  const dB = v => 20*Math.log10(Math.max(1e-12,v));
  const refSpl = dB(ref*volts/2e-5);

  // The driver and vent are uniform pistons in a rigid infinite baffle.
  // Rayleigh kernel <exp(-jk(r-dist))/r> over each aperture. Common propagation
  // delay dist/c is subtracted; off-centre path differences remain. Use six
  // Gauss-Legendre nodes in squared radius and 24 mirrored azimuth samples.
  const lateral = dist*Math.sin(angle*pi/180), axial = dist*Math.cos(angle*pi/180);
  // The microphone is fixed in world coordinates. Project it into the same
  // local frame as every rectangular radiation window, including split ducts.
  const slotMic=Elbow29.rotated(p)?Elbow29.frame(p).uvn([w/2+1000*lateral,h/2,-1000*axial]):null;
  function aperture(x,y,area,rect=false,channel=-1,axial=dist*Math.cos(angle*pi/180),offset26=0,localMic=null,ellipse=null) {
    const mic=localMic||rect&&slotMic;
    if(mic)axial=Math.abs(mic[2])/1000;
    const b=mic?Math.hypot(x-mic[0],y-mic[1])/1000:Math.hypot(lateral-(x-w/2)/1000-offset26,(y-h/2)/1000);
    if(!rect&&!(ellipse&&Tube29.oval(ellipse)))return TransducerSI.disk(area,b,axial,dist,c);
    const nodes = [0.033765242898424,0.169395306766868,0.380690406958402,
                   0.619309593041598,0.830604693233132,0.966234757101576];
    const weights = [0.085662246189585,0.180380786524069,0.233956967286346,
                     0.233956967286346,0.180380786524069,0.085662246189585];
    const ranges=[],amps=[];
    function point(path,weight) {
      ranges.push((path-dist)/c);
      amps.push(weight/path);
    }
    if (rect) {
      // Tensor-product quadrature over the actual rectangular mouth. Break
      // long sides into subintervals no wider than one wavelength at 1 kHz.
      function region(xc,yc,rw,rh,frac) {
        if (!(rw>0 && rh>0 && frac>0)) return;
        const dx=(xc-(mic?mic[0]:w/2))/1000-(mic?0:lateral-offset26);
        const dy=(yc-(mic?mic[1]:h/2))/1000;
        DuctLoadSI.quadrature(dx,dy,axial,rw/1000,rh/1000,c,(path,v)=>point(path,frac*v));
      }
      if (!geo.windows.length) region(x,y,sw,sh,1);
      else for(const window of geo.windows){
        if(channel>=0 && window.channel!==channel)continue;
        // A separate branch receives its own complex volume flow below.
        const frac=channel<0?window.fraction:window.fraction/geo.fracs[channel];
        region(window.x,window.y,window.w,window.h,frac);
      }
    } else if(ellipse&&Tube29.oval(ellipse)){
      // Preserve azimuth in the panel frame. The circular reduction to
      // |b| loses the azimuth of the listener for an elliptical radiator.
      const dx=(x-(mic?mic[0]:w/2))/1000-(mic?0:lateral-offset26);
      const dy=(y-(mic?mic[1]:h/2))/1000;
      const rx=ellipse.pd/2000,ry=ellipse.ph29/2000;
      for(let i=0;i<6;i++){
        const r=Math.sqrt(nodes[i]);
        for(let j=0;j<24;j++){
          const theta=(j+.5)*pi/12;
          point(Math.hypot(axial,dx+r*rx*Math.cos(theta),dy+r*ry*Math.sin(theta)),weights[i]/24)
        }
      }
    }
    return {
      r:Math.hypot(b,axial),
      response(omega) {
        let a=0, m=0;
        for (let i=0;i<ranges.length;i++) {
          const phase = omega*ranges[i];
          a += amps[i]*Math.cos(phase);
          m -= amps[i]*Math.sin(phase);
        }
        return [a,m];
      }
    };
  }
  // In a clamshell pair the back of the outer driver radiates. Its
  // reference piston is at the mounting plane, not at the magnet tip.
  const offset22=(p.isobaric==='parallel'||p.isobaric==='series')?
    ((p.isoLayout22==='back'?2:p.isoLayout22==='tandem'?1:0)*p.driverDepth+2*p.flange+p.isoGap)/1000:0;
  // One fixed listener in enclosure coordinates, resolved into each real
  // mounting plane. Preserve all path delays through complex summation.
  const plates=shaped?p.apertures29:null;
  const onPlate=(f,x,y,area,rect=false,index=-1,offset=0,ellipse=null)=>{
    const mic=[w/2+1000*lateral,h/2,-1000*axial];
    // Shape frames point INTO the cavity. The outer piston sits at
    // f.at - offset * f.n, with the listener fixed in the room.
    const v=f.at.map((s,i)=>mic[i]-s+1000*offset*f.n[i]);
    const project=a=>a[0]*v[0]+a[1]*v[1]+a[2]*v[2];
    return aperture(x,y,area,rect,index,axial,0,[x+project(f.u),y+project(f.v),project(f.n)],ellipse)
  };
  const mounted29=d=>{
    const mic=[w/2+1000*lateral,h/2,-1000*axial],axis=PR25.axis(DW29.key(d));
    const delta=DW29.point(Drivers29.local(p,d)).map((v,j)=>(v-mic[j])/1000);
    const offset=Math.hypot(...delta.filter((_,k)=>k!==axis));
    return aperture(w/2+1000*(lateral-offset),h/2,pistonArea,false,-1,Math.abs(delta[axis]))
  };
  const pistonArea=S/count21;
  const pairSide=DW29.sidePair(p)?DW29.pairFrame(p):null;
  if(pairSide&&!(pairSide.axial>0))throw Error('Слушатель за плоскостью пары / Listener behind pair plane');
  const primary21=pairSide?TransducerSI.disk(pistonArea,pairSide.lateral/1000,pairSide.axial/1000,dist,c):plates?.head?onPlate(plates.head,p.x,p.y,pistonArea,false,-1,offset22):
    DW29.on(p)?mounted29(p):aperture(p.x,p.y,pistonArea,false,-1,axial-offset22);
  const fields21=[primary21,...Drivers29.extra(p).map((d,i)=>{
    const {x,y}=d;
    if(DW29.key(d)!=='front')return mounted29(d);
    const plate=i===0?plates?.second:plates?.more?.[i-1];
    return plate?onPlate(plate,x,y,pistonArea):aperture(x,y,pistonArea)
  })];
  // Ud is the total volume velocity. Average the individual complex
  // transfer functions, preserving distance, directivity and phase.
  const driver=two21?{r:primary21.r,response(omega){
    let u=0,v=0;
    for(const source of fields21){const [a,b]=source.response(omega);u+=a;v+=b}
    return [u/count21,v/count21]
  }}:primary21;
  // One common microphone, each tube's own projection. Compact low-frequency
  // 2π reference: no diffraction, shielding, mutual radiation or polarity flip.
  const path28=(ref,area)=>{
    const {px:u,py:v,portWall26:face}=ref;
    if(face==='top'||face==='bottom'){
      // Plate coordinates (x,z), microphone [w/2+lateral,h/2,-axial].
      // Both vertical offsets are h/2 at the centre-height listening plane.
      return aperture(u,h/2+v+1000*axial,area,false,-1,h/2000,0,null,ref)
    }
    if(face==='back')return aperture(u,v,area,false,-1,axial+d/1000,0,null,ref);
    if(face==='left'||face==='right'){
      // Tangential offset is axial + u/1000; normal is microphone x - face x.
      return aperture(u,v,area,false,-1,Math.abs((face==='left'?-1:1)*w/2000-lateral),axial+w/2000+lateral,null,ref)
    }
    return aperture(u,v,area,false,-1,axial,0,null,ref)
  };
  const outlets=multi?multi.map(({ref,shape},i)=>plates?.pipes?
    onPlate(plates.pipes[i],ref.px,ref.py,shape.mouthOuter/1e6,false,-1,0,Bell29.mouth(ref)):
    path28(Bell29.mouth(ref),shape.mouthOuter/1e6)):wallZ&&geo.split?geo.areas.map((a,i)=>plates?.pipe?onPlate(plates.pipe,px,py,a/1e6,true,i):aperture(px,py,a/1e6,true,i)):null;
  
  // Back face has +d propagation along the normal. For the two sides the
  // local horizontal coordinate is world z (towards the rear), not world x.
  const outletRef=geo.bell29?Bell29.mouth(p):p,outletArea=geo.bell29?geo.mouthOuter/1e6:Sp;
  const exit26=()=>plates?.pipe?onPlate(plates.pipe,px,py,outletArea,slot,-1,0,outletRef):!slot?path28(outletRef,outletArea):geo.bend?aperture(px,py,Sp,true):Dock26.flat(p)?path28(p,Sp):!Dock26.active(p)?aperture(px,py,Sp,slot):Dock26.side(p)?
    aperture(px,py,Sp,slot,-1,Math.abs((p.portWall26==='left'?-1:1)*w/2000-lateral),axial+w/2000+lateral):
    aperture(px,py,Sp,slot,-1,axial+d/1000);
  const port = outlets?outlets[0]:vent ? exit26() : null;
  // Integrate each piston at its actual 3D location. Uniform, compact-source 2π reference.
  // No screen-shadow or polarity heuristic for rear-mounted radiators.
  const prOut=pr?pr.spots.map(s=>{
    const mic=[w/2+1000*lateral,h/2,-1000*axial],axis=PR25.axis(s.face);
    const delta=PR25.pos(p,s).map((v,j)=>(v-mic[j])/1000);
    const b=Math.hypot(...delta.filter((_,k)=>k!==axis));
    return aperture(w/2+1000*(lateral-b),h/2,prModel.A,false,-1,Math.abs(delta[axis]))
  }):null;
  // Optional IR-22 observation only. Even without wall friction, a full
  // divider leaves separate radiating windows with known flow fractions.
  const tracePorts15=p.source13&&p.phasorTrace15&&vent?
    (outlets||(geo.split?geo.areas.map((a,i)=>plates?.pipe?onPlate(plates.pipe,px,py,a/1e6,true,i):aperture(px,py,a/1e6,true,i)):[port])):null;
  // rms phasors [real, imaginary]
  const {mul,div,sum,amp}=TransducerSI;
  const src=p.source13?sourceModel13(p,{S,M,C,R,bl,bl2,rs,volts,mul,sum,div}):null;
  const ratios=geo.split?geo.fracs.map((u,i)=>geo.a*u/geo.areas[i]):[1];
  const rows=[], angles=[];
  // A probe without a grid index evaluates the same model without touching
  // the public rows, phase unwrapping or the group delay stencil.
  function sample(f,i=-1) {
    const omega = f*tau;
    const input=TransducerSI.stimulus(f,p.hp??0,p.lp??0,p);
    // Rport in series with vent mass. QL remains a separate shunt and
    // Qa acts only in the cavity compliance branch.
    let zp=portZ?portZ(omega):null;
    if(vent&&!multi&&p.source13&&f===p.sourceHz13&&Number.isFinite(p.probeR29)&&p.probeR29>(zp?.R||0))
     zp={...(zp||{}),R:p.probeR29,X:zp?.X??omega*Map};
    const Yp = pr?div([prModel.Y,0],[prModel.R,omega*prModel.m-1/(omega*prModel.c)]):zp?div([1,0],[zp.R,zp.X]):[0,vent ? -1/(omega*Map) : 0];
    const xb=omega*Cab, lossTangent=xb*Rabs;
    const susceptance=xb/(1+lossTangent*lossTangent);
    const Yb = [G+susceptance*lossTangent+Yp[0],susceptance+Yp[1]];
    if(liner20){const [a,b]=liner20(omega),r=1+a*Rabs,j=b*Rabs,d=r*r+j*j;
     Yb[0]=G+Yp[0]+(a*r+b*j)/d;Yb[1]=Yp[1]+b/d}
    // Multiply the mechanical equation by cavity admittance so a lossless
    // port tuned exactly to this sample (Yb = 0) stays well conditioned.
    const coil = p.tsData?.fit?(typeof TsBench!=='undefined'?TsBench:require('./ts-measure.js')).branch(original21,omega).map(v=>v*reFac21):[re,omega*le/1000];
    const {Zm,D,Ze,current,forceOverD,velocity,Ud,pressure}=
      TransducerSI.electrical(omega,input,coil,Yb,R,Rbox,M,C,S,bl,bl2,rs);
    const Up = mul([(pr||zp)?-Yp[0]:0,-Yp[1]],pressure);
    // Effective leakage is radiated at the driver. When both paths coincide
    // Utotal = Ud + Up - G*pressure = Ycavity*pressure (Small eq. 13).
    // RMS pressures at the microphone with the same filters and common
    // delay removed as in SPL. Exclude F3 probes and sensitivity derivatives.
    const waves28=(i>=0||i===-2)&&vent&&!slot?[]:null;
    function contribution28(part,rad,ref){
      const re=-rho*f*part[1]*volts,im=rho*f*part[0]*volts;
      waves28.push({id:ref?(ref.tubeId28||1):0,wall:ref?(multi?ref.portWall26:plates?.pipe?.id||ref.portWall26||'front'):(plates?.head?.id||(DW29.on(p)?p.driverWall29:'front')),r:rad.r,
        re,im,spl:dB(Math.hypot(re,im)/2e-5),phase:Math.atan2(im,re)*180/pi})
    }
    function listener(cone,inward,portFlow,capture=false) {
      let field = mul(driver.response(omega),pr?cone:sum(cone,mul([-G,0],inward)));
      if(capture)contribution28(field,driver,null);
      if(outlets){
        for(let j=0;j<outlets.length;j++){
          const part=mul(outlets[j].response(omega),mul(portFlow,zp.shares[j]));
          if(capture)contribution28(part,outlets[j],multi[j].ref);
          field=sum(field,part)
        }
      }else if (vent) {
        const part=mul(port.response(omega),portFlow);
        if(capture)contribution28(part,port,p);
        field=sum(field,part)
      }
      if(prOut)for(const rad of prOut)field=sum(field,mul(rad.response(omega),mul([1/pr.n,0],portFlow)));
      return mul([0,rho*f],field);
    }
    const pa = listener(Ud,pressure,Up,!!waves28);
    const db = dB(amp(pa)/ref);
    if(i===-2)return {f,db,waves28,spl:dB(amp(pa)*volts/2e-5),phase:Math.atan2(pa[1],pa[0])*180/pi};
    if(i<0)return db;
    const ph = Math.atan2(pa[1],pa[0]);
    angles.push(i ? ph+tau*Math.round((angles[i-1]-ph)/tau) : ph);
    const airMean=vent?sqrt2*volts*amp(Up)/Sp:0;
    const airTurn=geo.bend?airMean*geo.a/geo.turnArea:0;
    let airGap=vent&&gap13?.area>0?airMean*geo.a/gap13.area:0;
    const speeds=multi?zp.shares.map((u,j)=>geo.sumArea20*amp(u)/multi[j].shape.a):outlets?zp.shares.map((u,j)=>geo.a*amp(u)/geo.areas[j]):ratios;
    const airL=airMean*speeds[0], airR=airMean*speeds[speeds.length-1];
    const airMid=speeds.length===3?airMean*speeds[1]:0;
    const portPeaks=multi?speeds.map(v=>airMean*v):null;
    const gapPeaks=multi?multi.map(({shape},k)=>shape.gap13?.active?portPeaks[k]*shape.a/shape.gap13.area:0):null;
    if(multi)airGap=Math.max(...gapPeaks);
    rows.push({
      ...(pr?{prExc:sqrt2*volts*amp(Up)*1000/(omega*pr.n*prModel.A)}:{}),
      ...(waves28?{waves28}:{}),portR:zp?zp.R:0,
      f, db, wallPa:sqrt2*volts*amp(pressure), spl: dB(amp(pa)*volts/2e-5), z:amp(Ze),zPhase:Math.atan2(Ze[1],Ze[0])*180/pi,
      exc: sqrt2*volts*amp(velocity)*1000/omega,
      xArg29:Math.atan2(velocity[1],velocity[0])-pi/2,
      uArg29:vent?(multi?zp.shares.map(u=>Math.atan2(Up[1],Up[0])+Math.atan2(u[1],u[0])):[Math.atan2(Up[1],Up[0])]):[],
      ...(multi?{portPeaks,gapPeaks}:{}),air:multi?Math.max(airGap,...portPeaks):Math.max(airL,airMid,airR,airTurn,airGap,geo.fin18?airMean*geo.a/geo.fin18.minArea:0),airL,airMid,airR,airMean,airTurn,airGap,
      power: (amp(current)*volts)**2*re,
      phase: ph*180/pi, gd:0
    });
    if(src) {
      // Existing 'pressure' above is the NEGATIVE of physical rear pressure.
      const {source,mechanical,reaction}=src.sample({omega,coil,Zm,D,flow:Yb,pressure:[1,0],forceOverD,current,velocity,pa});
      source.h=listener(mul([S,0],source.dv),mul([-1,0],source.zin),mul(Yp,source.zin));
      // Positive frame velocity vf points outwards. Cone inertia depends on
      // absolute velocity. Back EMF, suspension and the sealed-box equivalent
      // damper depend on relative velocity, but Rbox is not a frame force.
      // uEff = uWall - S*gamma*vf, with uWall excluding the cone. Add these
      // direct terms per vf only once, on top of dv, dforce and h times uEff.
      const relative=div([0,-omega*M],mechanical);
      const gamma=sum([1,0],relative);
      source.frame13={gamma,force:mul(reaction,relative),pa:listener(mul([S,0],gamma),[0,0],[0,0])};
      if(p.phasorTrace15){
        // Same RMS flows and aperture kernel as listener(), positive jω.
        // A lumped leak co-located with the cone is not an extra opening.
        const part=(flow,radiator)=>({flow:mul(flow,[volts,0]),kernel:radiator.response(omega)});
        const leak=pr?[0,0]:mul([-G,0],pressure);
        source.outputs15=[{...part(sum(Ud,leak),driver),leak:mul(leak,[volts,0])}];
        if(!pr&&vent&&p.probeFlow29)source.flow29=[Ud,Up,leak,mul([G+Yp[0]-Yb[0],Yp[1]-Yb[1]],pressure)].map(u=>mul(u,[volts,0]));
        if(prOut)for(const rad of prOut)source.outputs15.push(part(mul(Up,[1/pr.n,0]),rad));
        if(tracePorts15)tracePorts15.forEach((radiator,j)=>{
          const share=outlets?zp.shares[j]:[geo.split?geo.fracs[j]:1,0];
          const output=part(mul(Up,share),radiator);
          if(multi)output.tubeId28=multi[j].ref.tubeId28;
          source.outputs15.push(output);
        });
      }
      rows[i].source13=source;
    }
  }
  const f3=TransducerSI.sweep(src?.frequency?[src.frequency]:TransducerSI.grid513(),sample,rows,angles,1000);
  const answer28={...(pr?{prLitres,pr25:{engine:'legacy',reason:prExclusion,fp:prModel.fp,paths:prOut.map(a=>a.r),R:prModel.R,Cab}}:{}),...(foamCalc20?{foamCalc20}:{}),gross,net,netEq,gamma,qa,portLitres,eqD,leff,fb,fc,qtc,qts,f3,rows,mms:M*1000,cms:C*1000,bl,
          ...(multi?{ports20:multi.map(({ref,shape},i)=>({...ref,r:outlets[i].r,area:shape.a,leff:shape.leff,litres:shape.dispMm3/1e6,gap:shape.topGap,
            share:Math.hypot(...atFb.shares[i]),peak:Math.max(...rows.map(z=>z.portPeaks[i])),gapPeak:Math.max(...rows.map(z=>z.gapPeaks[i]))}))}:{}),
          portR,portQ,portLoss,gap13,
          limitHz,rDriver:driver.r,rPort:port ? port.r : null,refSpl};
  if(multi&&!src)Object.defineProperty(answer28,'at28',{value:f=>sample(f,-2)});
  if(fromEditor&&foamCalc20&&!p.vent){
    answer28.foamCalc20={...foamCalc20,
      cutouts29:{forLayout:liningKey29(original21),frames:original21.apertures29}};
  }
  if(original21.vent)answer28.duct3c={mode:'legacy',reason:original21.slot?
    DuctProject.exclusion(original21):'OTHER_PORT'};
  return answer28;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports=simulate;
  module.exports.portGeometry=portGeometry;
  module.exports.portLength=portLength;
  module.exports.fillParameters=fillParameters;
  module.exports.sourceModel13=sourceModel13;
}
