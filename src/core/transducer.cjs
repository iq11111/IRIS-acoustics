// SPDX-License-Identifier: AGPL-3.0-only
// Primitives extracted from Wavecraft 29.2. Shared by the legacy dispatch
// and the isolated sealed model. Each call owns its frequency sweep.
const TransducerSI=(()=>{
  'use strict';
  const pi=Math.PI,tau=2*pi,sqrt2=Math.SQRT2;
  const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[1]*b[0]+a[0]*b[1]];
  const div=(x,y)=>{
    const a=x[0],b=x[1],u=y[0],v=y[1];
    const sq=u*u+v*v;
    return [(a*u+b*v)/sq,(b*u-a*v)/sq];
  };
  const sum=(x,y)=>[x[0]+y[0],x[1]+y[1]];
  const amp=x=>Math.hypot(x[0],x[1]);
  const arg=x=>Math.atan2(x[1],x[0]);
  function motor(fs,vas_m3,qms,qes,re,rho,c,S){
    const ws=tau*fs;
    const C=vas_m3/(rho*c*c*S*S),M=1/(ws*ws*C),R=ws*M/qms;
    const bl2=ws*M*re/qes,bl=Math.sqrt(bl2);
    return {C,M,R,bl2,bl,qts:1/(1/qms+1/qes)};
  }

  function alignment(fs,vas_m3,V,qes,qms,re,rs,losses,M,S,liner){
    const ratio=Math.sqrt(1+vas_m3/V),fc=fs*ratio;
    const Rbox=losses?tau*fc*M*losses:0;
    let qtc=ratio/(1/qms+re/(qes*(re+rs))+ratio*losses);
    if(liner){
      const [g,b]=liner(tau*fc);
      qtc=1/(1/qtc+S*S*g/((g*g+b*b)*tau*fc*M));
    }
    return {fc,qtc,Rbox};
  }

  // This is the original admittance of porous, rigidly backed layers.
  // Pore air is removed from the free-air compliance exactly once.
  function liningAir(slabs,free_m3,rho,c){
    const bulk=rho*c*c,free=free_m3/bulk;
    if(!(Number.isFinite(free)&&free>0)){
      const error=new RangeError('NONPOSITIVE_AIR_VOLUME (geometry.lining)');
      error.code='NONPOSITIVE_AIR_VOLUME';error.path='geometry.lining';throw error;
    }
    return omega=>{
      let real=0,imag=omega*free;
      for(const {area_m2:a,thickness_m:l,porosity:phi,resistivity_Pa_s_m2:sigma} of slabs){
        const b=omega*phi/bulk,r=-omega*omega/(c*c),u=sigma*b,m=Math.hypot(r,u);
        const v=Math.sqrt((m-r)*.5),x=u/(2*v),xx=2*l*x,vv=2*l*v;
        const den=Math.cosh(xx)+Math.cos(vv),tr=Math.sinh(xx)/den,ti=Math.sin(vv)/den;
        const fac=a*b/m;
        real+=fac*(v*tr-x*ti);
        imag+=fac*(x*tr+v*ti);
      }
      return [real,imag];
    };
  }
  // Finite piston quadrature. Common propagation delay is removed.
  function disk(area,b,axial,dist,c){
    const radius=Math.sqrt(area/pi);
    const nodes = [0.033765242898424,0.169395306766868,0.380690406958402,
                   0.619309593041598,0.830604693233132,0.966234757101576];
    const weights = [0.085662246189585,0.180380786524069,0.233956967286346,
                     0.233956967286346,0.180380786524069,0.085662246189585];
    const ranges=[],amps=[];
    function point(path,weight) {
      ranges.push((path-dist)/c);
      amps.push(weight/path);
    }
    {
      for (let i=0;i<6;i++) {
        const r = Math.sqrt(nodes[i])*radius;
        for (let j=0;j<12;j++) {
          const path = Math.sqrt(axial*axial+b*b+r*r-2*r*b*Math.cos(pi*(j+.5)/12));
          point(path,weights[i]/12);
        }
      }
    }
    return {
      r:Math.hypot(b,axial),
      response(omega) {
        let a=0, m=0;
        // On axis all twelve paths in a ring coincide. Keep the
        // original summation order bit-for-bit, including roundoff.
        if(b===0){
          for(let i=0;i<ranges.length;i+=12){
            const phase=omega*ranges[i],re=amps[i]*Math.cos(phase),im=amps[i]*Math.sin(phase);
            for(let j=0;j<12;j++){a+=re;m-=im}
          }
          return [a,m];
        }
        for (let i=0;i<ranges.length;i++) {
          const phase = omega*ranges[i];
          a += amps[i]*Math.cos(phase);
          m -= amps[i]*Math.sin(phase);
        }
        return [a,m];
      }
    };
  }

  // Analog Butterworth. f and cuts in Hz, RMS phasors exp(+j*omega*t).
  // Each pole pair has its own damping. Two identical BW2s would be LR4.
  function filterOrder(n){
    if(!Number.isInteger(n)||n<1||n>4)throw RangeError('BUTTERWORTH_ORDER');
    return n;
  }
  function filter(f,cut,high,n){
    const x=f/cut;
    // Preserve v29 binary64 operation order on the existing domain.
    if(n===2&&x<1e70)return div([high ? -x*x : 1,0],[1-x*x,sqrt2*x]);
    // Above cutoff divide numerator and denominator by (j*x)^order.
    const inv=x>1,u=inv?cut/f:x,sign=inv?-1:1;
    const pass=high===inv;
    let h=n%2?div(pass?[1,0]:[0,sign*u],[1,sign*u]):[1,0];
    for(let j=1;j<=Math.floor(n/2);j++){
      const damping=2*Math.sin((2*j-1)*pi/(2*n));
      h=mul(h,div(pass?[1,0]:[-u*u,0],[1-u*u,sign*damping*u]));
    }
    return h;
  }
  function stimulus(f,hp,lp,{hpOrder=2,lpOrder=2}={}){
    if(!Number.isFinite(f)||f<0||!Number.isFinite(hp)||hp<0||!Number.isFinite(lp)||lp<0)
      throw RangeError('FILTER_FREQUENCY_HZ');
    filterOrder(hpOrder);filterOrder(lpOrder);
    let input=[1,0];
    if(hp>0)input=mul(input,filter(f,hp,true,hpOrder));
    if(lp>0)input=mul(input,filter(f,lp,false,lpOrder));
    return input;
  }

  // Parallel RL sections beyond Re. Input inductances in H.
  function blocked(branches,omega){
    let real=0,imag=0;
    for(const {r_ohm:r,l_H:l} of branches){
      const k=omega*(l/r);
      if(Math.abs(k)<=1){
        const x=r*k/(1+k*k);
        real+=x*k;imag+=x;
      }else{
        const t=1/k,g=r/(1+t*t);
        real+=g;imag+=g*t;
      }
    }
    return [real,imag];
  }

  // Multiplication by the air admittance keeps the original conditioning.
  // This solves per unit RMS voltage before the series resistance.
  function electrical(omega,input,coil,Yb,R,Rbox,M,C,S,bl,bl2,rs,front=null){
    const Zm = [R+Rbox,omega*M-1/(omega*C)];
    // A front load reflects into the mechanical branch with area squared.
    // The v29 piston already includes the reference air loading in Mms.
    if(front){Zm[0]+=S*S*front[0];Zm[1]+=S*S*front[1]}
    const D = sum(mul(Zm,Yb),[S*S,0]);
    const Ze = sum(coil,div(mul([bl2,0],Yb),D));
    const current = div(input,[Ze[0]+rs,Ze[1]]);
    const forceOverD = div(mul([bl,0],current),D);
    const velocity = mul(forceOverD,Yb);
    const Ud = mul([S,0],velocity);
    const pressure = mul([S,0],forceOverD); // inward acoustic load
    return {Zm,D,Ze,current,forceOverD,velocity,Ud,pressure};
  }

// Optional small-signal ports for the vibration solver. Pressure is positive
// in compression. Volume flow u is positive INTO the rear air space. The
// speaker moves forward, so its contribution to u is -S*v. All phasors are
// SI RMS, exp(+j*w*t). The direct field omits the common listener delay r0/c.
function coupling(frequency,{S,M,C,R,bl,bl2,rs,volts}) {
  function sample({omega,coil,Zm,D,flow,pressure,forceOverD,current,velocity,pa,horn}) {
    // At fixed source voltage dI = -BL*dv/(Zcoil+Rs). D is the original
    // mechanical denominator including the rear load, before this feedback.
    // pressure / flow is that load. Zm excludes acoustic loads explicitly
    // supplied here. Keep a front horn's own transfer numerator separate.
    const Zem=div([bl2,0],[coil[0]+rs,coil[1]]);
    const inv=div([1,0],sum(D,mul(Zem,flow)));
    const mechanical=sum(Zm,Zem);
    const response=mul(mechanical,inv);
    const zin=horn?mul(horn.rear,mul(sum(mul(mechanical,flow),mul([S*S,0],horn.front)),inv))
                  :mul(pressure,response);
    const drive=mul([-S*volts,0],forceOverD);
    const dv=mul([S,0],mul(pressure,inv));
    const support=[R,-1/(omega*C)],reaction=sum(support,Zem);
    // The suspension pulls on the frame, the motor reacts against it.
    // Air and enclosure losses act on the diaphragm, not on the frame.
    const force=mul([volts,0],sum(mul(support,velocity),mul([-bl,0],current)));
    const source={pc:mul(pressure,drive),pa:mul(pa,[volts,0]),zin,
      v:mul(velocity,[volts,0]),mms:M,force,dv,dforce:mul(reaction,dv)};
    return {source,drive,response,inv,mechanical,reaction};
  }
  return {frequency,sample};
}

  function grid513(){
    return Array.from({length:513},(_,i)=>10*100**(i/512));
  }
  const halfPower=-10*Math.log10(2);
  // A shelf-referenced low edge needs evidence on the low side. If the
  // sweep starts inside a band, a later re-entry cannot recover that edge.
  // Rows here are the relative transfer, not absolute SPL or a room trace.
  function cutoffWarnings(rows,hz,limit=Infinity){
    if(rows.length<2)return [];
    if(rows[0].db>=halfPower)return ['F3_OPEN_LOW'];
    if(hz==null)return ['F3_NOT_REACHED'];
    const notes=[];
    let gap=false;
    for(const {f,db} of rows){
      if(f<=hz)continue;
      if(db<halfPower)gap=true;
      else if(gap){notes.push('F3_SPLIT');break}
    }
    if(Number.isFinite(limit)&&hz>limit)notes.push('F3_OUTSIDE_MODEL');
    return notes;
  }
  function sweep(grid,sample,rows,angles,timeFactor=1){
    const threshold=halfPower,intervals=grid.length-1;
    let f3=null;
    // A shallow local peak may just clear the threshold between grid points.
    // Search its two adjoining intervals only when the observed curvature
    // suggests a possible crossing. A quadratic peak could rise by at most
    // curvature / 8 above the largest sample; allow a fourfold margin.
    function hiddenF3(left,peak,right) {
      const curvature=(peak.db-left.db)+(peak.db-right.db);
      if(threshold-peak.db>curvature/2)return null;
      const k=(Math.sqrt(5)-1)/2;
      let lo=left.f,hi=right.f;
      let a=hi-k*(hi-lo),b=lo+k*(hi-lo),ya=sample(a),yb=sample(b);
      for(let n=0;n<20;n++){
        if(ya>threshold||yb>threshold){
          // A real above-threshold sample brackets the first rising crossing.
          lo=left.f;hi=ya>threshold?a:b;
          for(let j=0;j<24;j++){
            const mid=(lo+hi)/2;
            if(sample(mid)>=threshold)hi=mid;else lo=mid;
          }
          return (lo+hi)/2;
        }
        if(ya<yb){
          lo=a;a=b;ya=yb;b=lo+k*(hi-lo);yb=sample(b);
        }else{
          hi=b;b=a;yb=ya;a=hi-k*(hi-lo);ya=sample(a);
        }
      }
      return null;
    }
    for(let i=0;i<=intervals;i++){
      sample(grid[i],i);
      if(!i||f3!==null||rows[0].db>=threshold)continue;
      const prev=rows[i-1],{f,db}=rows[i];
      if(prev.db>=threshold)continue;
      if(db>=threshold){
        // A signed array can have an exact pressure zero (-Infinity dB).
        // Interpolation from that sample would be Infinity/Infinity.
        if(prev.db===-Infinity){
          let lo=prev.f,hi=f;
          for(let j=0;j<40;j++){
            const mid=lo+(hi-lo)/2;
            if(sample(mid)>=threshold)hi=mid;else lo=mid;
          }
          f3=hi;
          continue;
        }
        // Keep ordinary grid crossings exactly as in previous versions.
        f3 = prev.f*(f/prev.f)**((threshold-prev.db)/(db-prev.db));
      }else if(i>1&&Number.isFinite(prev.db)&&prev.db>=db&&prev.db>=rows[i-2].db){
        f3=hiddenF3(rows[i-2],prev,rows[i]);
      }
    }
    // -d(phi)/d(omega), central differences on an irregular frequency grid.
    for (let i=0;intervals>=2 && i<=intervals;i++) {
      const j = Math.max(1,Math.min(intervals-1,i));
      const a=rows[j].f-rows[j-1].f, b=rows[j+1].f-rows[j].f;
      const lo=(angles[j]-angles[j-1])/a, hi=(angles[j+1]-angles[j])/b;
      const slope=(lo*b+hi*a+2*(rows[i].f-rows[j].f)*(hi-lo))/(a+b);
      rows[i].gd = -slope*timeFactor/tau;
    }

    return f3;
  }
  return Object.freeze({mul,sum,div,arg,amp,motor,alignment,liningAir,disk,filterOrder,stimulus,blocked,electrical,coupling,grid513,sweep,cutoffWarnings});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=TransducerSI;
