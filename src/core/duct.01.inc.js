const Song13=(()=>{
  'use strict';
  const pi=Math.PI,tau=2*pi,upper=1000,threshold=-20;
  const plus=([a,b],[x,y])=>[a+x,b+y];
  const times=([a,b],[x,y])=>[a*x-b*y,a*y+b*x];
  const mult=([a,b],n)=>[a*n,b*n];
  function over([a,b],[x,y]){
    const q=x*x+y*y;
    return [(a*x+b*y)/q,(b*x-a*y)/q];
  }
  const abs=z=>Math.hypot(z[0],z[1]);
  const db=v=>20*Math.log10(Math.max(1e-10,Math.abs(v)));
  const clamp=(lo,x,hi)=>Math.max(lo,Math.min(x,hi));
  const sinc=x=>Math.abs(x)<1e-8?1:Math.sin(x)/x;
  // Circular-aperture mean of a plane wave, 2 J1(x) / x. Use the
  // asymptotic expansion for large x, avoiding series cancellation.
  function jinc(x){
    x=Math.abs(x);
    if(x>16){
      const a=x-3*pi/4,u=1/(8*x);
      return 2*Math.sqrt(2/(pi*x))/x*((1+7.5*u*u)*Math.cos(a)-(3*u-52.5*u**3)*Math.sin(a));
    }
    let sum=1,v=1;
    for(let i=1;i<=52;i++){
      v*=-.25*x*x/(i*(i+1));sum+=v;
      if(Math.abs(v)<1e-15)break;
    }
    return sum;
  }
  function geometry(p,g){
    const c=p.speed||343,t=p.t,W=p.w-2*t,H=p.h-2*t,D=p.d-2*t;
    const r=Math.sqrt(100*p.sd/pi),x=p.x-t,y=p.y-t;
    const frame=g.bend?Elbow29.frame(p):null;
    const px=g.px-t,py=g.bend?g.topGap:g.py-t,pz=g.bend?frame.D-2*t-g.sh/2:p.pl-t;
    const head=DW29.on(p)?DW29.point(p,t).map(x=>x-t):[x,y,0];
    const axis=DW29.on(p)?PR25.axis(p.driverWall29):2;
    const inner=frame?frame.path[2].map(x=>x-t):[px,py,pz];
    // The internal outlet points away from the shared wall. Its
    // full span averages out the nonconstant modes along U.
    // Fraction of the piston in the mouth's open half-space: geometric
    // information only. No optical-shadow penalty is applied to pressure.
    const delta=frame?clamp(-1,(inner[frame.v]-head[frame.v])*frame.V[frame.v]/
      (axis===frame.v?1e-12:r),1):0;
    const exposed=g.bend?(Math.acos(-delta)+delta*Math.sqrt(1-delta*delta))/pi:0;
    const cut=p.slot?500*c/Math.max(g.split&&!g.shared?
      Math.max(p.ribDir==='h'?g.sw:g.sh,...g.areas.map(a=>a/(p.ribDir==='h'?g.sw:g.sh))):
      Math.max(g.sw,g.sh),1e-8):1.841183781*c*1000/(pi*Math.max(p.pd,p.ph29??p.pd));
    function mean(kx,ky,kz){
      if(frame){
        // Evaluate cos(k·x) factors using the inward mouth, not the
        // exterior cut. A reflection changes the sign of odd modes.
        const modes=[kx,ky,kz];
        function rectangle(a,n,w,h){
          const pt=frame.point(a,frame.exit,n);
          return w*h*sinc(modes[frame.u]*w/2)*sinc(modes[frame.z]*h/2)*
            modes.reduce((z,k,i)=>z*Math.cos(k*(pt[i]-t)),1)
        }
        let sum=rectangle(frame.px,frame.end+g.sh/2,g.sw,g.sh),area=g.sw*g.sh;
        if(g.ribUp)for(const x of [g.ribX,g.ribX2].slice(0,g.ribCount)){
          sum-=rectangle(x,frame.end+g.ribH/2,g.ribT,g.ribH);
          area-=g.ribT*g.ribH
        }
        return sum/area
      }
      const k=ky,v=py,normal=Math.cos(kz*pz);
      if(!p.slot)return normal*Math.cos(kx*px)*Math.cos(ky*py)*jinc(p.ph29==null?Math.hypot(kx,ky)*p.pd/2:Math.hypot(kx*p.pd,ky*p.ph29)/2);
      function rect(u,v,w,h){
        return w*h*Math.cos(kx*u)*sinc(kx*w/2)*Math.cos(k*v)*sinc(k*h/2);
      }
      let sum=rect(px,v,g.sw,g.sh),area=g.sw*g.sh;
      if(g.ribCount){
        const horizontal=p.ribDir==='h';
        for(const z of [g.ribX,g.ribX2].slice(0,g.ribCount)){
          sum-=horizontal?rect(px-g.sw/2+g.ribH/2,z-t,g.ribH,g.ribT)
            :rect(z-t,v-g.sh/2+g.ribH/2,g.ribT,g.ribH);
          area-=g.ribH*g.ribT;
        }
      }
      return normal*sum/area;
    }
    const modes=[];
    const fx=500*c/W,fy=500*c/H,fz=500*c/D;
    // Only retain eigenfrequencies in the displayed band. The uniform
    // term uses the actual net volume, with Ql and the specified fill.
    for(let i=0;i*fx<=upper;i++)for(let j=0;j*fy<=upper;j++){
      const xy=(i*fx)**2+(j*fy)**2;
      if(xy>upper**2)break;
      for(let k=i+j?0:1;xy+(k*fz)**2<=upper**2;k++){
        const f=Math.sqrt(xy+(k*fz)**2),kx=pi*i/W,ky=pi*j/H,kz=pi*k/D;
        const basis=[kx,ky,kz];
        const driver=basis.reduce((s,k,a)=>s*Math.cos(k*head[a]),1)*jinc(r*Math.hypot(...basis.filter((_,a)=>a!==axis)));
        const mouth=mean(kx,ky,kz),mult=(i?2:1)*(j?2:1)*(k?2:1);
        modes.push({i,j,k,f,driver,mouth,weight:mult,dd:mult*driver**2,pp:mult*mouth**2,dp:mult*driver*mouth});
      }
    }
    modes.sort((a,b)=>a.f-b.f);
    return {modes,cut,exposed,px:inner[0],py:inner[1],pz:inner[2],distance:Math.hypot(...inner.map((x,i)=>x-head[i])),volume:W*H*D/1e9};
  }

  // Propagate [pressure,volume velocity] from the radiating end to the
  // chamber. Use physical lengths for phase and the existing LF end
  // corrections as series mass. Each complete divider gets a separate
  // line; at its upstream junction add volume velocities, not pressures.
  function line(p,g,r,rho){
    const c=p.speed||343,parts=r.portLoss?.parts||[];
    const lines=g.areas.map((a,i)=>{
      const area=a*1e-6,z0=rho*c/area,rad=Math.sqrt(area/pi);
      return {z0,rad,mass:rho*g.corrections[i]/(2000*area),wall:parts[i]?.r||0};
    });
    const tail=g.shared?p.pl-g.branchLength:0;
    const turn=rho*c*1e6/g.turnArea;
    const innerMass=g.shared?rho*1000*g.turnShift/g.turnArea:0;
    const gap=g.gap13;
    const gapModel=gap?.active?(typeof PortGap13!=='undefined'?PortGap13:
      typeof require==='function'?require('./port-gap13.js'):null):null;
    return f=>{
      const w=tau*f,k=w/c,lossScale=Math.sqrt(f/r.fb);
      const ct=Math.cos(k*g.branchLength/1000),st=Math.sin(k*g.branchLength/1000);
      let pressure=[1,0],flow=[0,0],out=[0,0];
      for(const b of lines){
        // Equivalent baffled disk for a slot. Reactive radiation is
        // represented by the end mass already chosen for this project.
        const end=[b.z0*(1-jinc(2*k*b.rad)),w*b.mass];
        const u=[ct-st*end[1]/b.z0,st*end[0]/b.z0];
        const pr=plus([ct*end[0],ct*end[1]+st*b.z0],times(u,[b.wall*lossScale,w*b.mass]));
        if(lines.length===1){pressure=pr;flow=u;out=[1,0]}
        else{flow=plus(flow,over(u,pr));out=plus(out,over([1,0],pr))}
      }
      if(tail>0){
        const co=Math.cos(k*tail/1000),si=Math.sin(k*tail/1000);
        const old=pressure;
        pressure=plus(mult(old,co),times(flow,[0,si*turn]));
        flow=plus(mult(flow,co),times(old,[0,si/turn]));
      }
      const narrow=gapModel?gapModel.impedance(gap,rho,w):
        {R:r.gap13?.loss||0,X:w*rho*1000*(gap?.extra||0)/g.a};
      const loss=narrow.R+(tail>0?(parts[lines.length]?.r||0)*lossScale:0);
      pressure=plus(pressure,times(flow,[loss,w*innerMass+narrow.X]));
      return {pressure,flow,out};
    };
  }
  function model(p,g,r,geo){
    const c=p.speed||343,rho=p.tsData?.bulk?p.tsData.bulk/(c*c):1.204;
    const V=(r.netEq||r.net)/1000,Cab=V/(rho*c*c),wb=tau*r.fb;
    const leak=wb*Cab/(p.ql||7),ra=r.qa>0?1/(wb*Cab*r.qa):0;
    const S=p.sd/1e4,M=r.mms/1000,C=r.cms/1000,bl=r.bl;
    const loss=tau*p.fs*M/p.qms,rs=p.rs||0;
    const A=rho*c*c/(tau*geo.volume),duct=line(p,g,r,rho);
    const fit=p.tsData?.fit?(typeof TsBench!=='undefined'?TsBench:
      typeof require==='function'?require('./ts-measure.js'):null):null;
    function evaluate(f,combined=false){
      const w=tau*f,ac=w*Cab,delta=ac*ra;
      const shunt=over([1,0],[leak+ac*delta/(1+delta*delta),ac/(1+delta*delta)]);
      let ar=shunt[0],ai=shunt[1],br=ar,bi=ai,cr=ar,ci=ai;
      // Rigid-box Green matrix. A 1 Hz full-width spectral regularisation
      // (s/2pi = 0.5 + jf) for nonuniform poles avoids infinite samples.
      // It is a display resolution, NOT a measured damping coefficient.
      for(const m of geo.modes){
        const u=m.f*m.f+.25-f*f,a=A/(u*u+f*f);
        const x=a*(.5*u+f*f),y=a*f*(u-.5);
        ar+=x*m.dd;ai+=y*m.dd;br+=x*m.dp;bi+=y*m.dp;cr+=x*m.pp;ci+=y*m.pp;
      }
      const {pressure,flow,out}=duct(f),mutual=[br,bi];
      // Uniform volume velocity Ud into the box. Ui enters the duct and
      // Uo radiates. pp = Zpd Ud - Zpp Ui, pd = Zdd Ud - Zdp Ui.
      const drive=over(mutual,plus(pressure,times([cr,ci],flow)));
      const load=plus([ar,ai],mult(times(mutual,times(flow,drive)),-1));
      const zm=plus([loss,w*M-1/(w*C)],mult(load,S*S));
      const ze=fit?fit.branch(p,w):[p.re,w*(p.le||0)/1000];
      const den=plus(times([ze[0]+rs,ze[1]],zm),[bl*bl,0]);
      // Same mass-controlled passband reference as simulate(), on axis
      // in the far field. Voltage and 1/r cancel in both traces.
      const outlet=times(out,drive),piston=w*M*(p.re+rs)/abs(den),ratio=abs(outlet);
      const filter=1/Math.sqrt((1+(p.hp>0?(p.hp/f)**(2*(p.hpOrder??2)):0))*(1+(p.lp>0?(f/p.lp)**(2*(p.lpOrder??2)):0)));
      const raw=db(piston*ratio),filterDb=db(filter);
      const row={f,db:raw+filterDb,raw,filterDb,ratioDb:db(ratio)};
      if(combined){
        // Unit inward cone flow. The external cone and mouth have opposite
        // signs. Only the uniform pressure drives the QL leakage branch.
        // In the on-axis far field all apertures share a propagation factor.
        const uniform=times(shunt,plus([1,0],mult(times(flow,drive),-1)));
        const cone=plus([1,0],mult(uniform,-leak));
        const total=plus(cone,mult(outlet,-1));
        row.sumDb=db(piston*abs(total))+filterDb;
        row.coneDb=db(piston*abs(cone))+filterDb;
        row.phaseDiff=Math.atan2(-outlet[1],-outlet[0])-Math.atan2(cone[1],cone[0]);
      }
      return row;
    }
    return evaluate;
  }
  const whole=x=>String(Math.round(x));
  const decimal=x=>String(Math.round(x*10)/10).replace('.',',');
  const signed=x=>(x>0?'+':'')+decimal(x);
  function analyze(p,g,r){
    const empty={message:'',peakHz:null,peakDb:null,pipeHz:null,cutoffHz:null,rows:[]};
    if(!p?.vent||p.horn||p.fold||!g||!r)return empty;
    if(g.gap13?.blocked===true||g.topGap<=0||!g.valid||!g.fitBend)
      return {...empty,note:'Проверьте свободный выход порта. При перекрытом или неверно заданном канале расчёт утечки недоступен.'};
    const c=p.speed||343;
    if(![c,p.w-2*p.t,p.h-2*p.t,p.d-2*p.t,p.pl,g.a,g.leff,r.net,r.fb,r.mms,r.cms,r.bl,p.sd,p.re,p.qms,p.fs]
      .every(v=>v>0&&Number.isFinite(v))||c<200||Math.max(p.w,p.h,p.d)>3000)return empty;
    const low=Math.max(10,Math.ceil(2*r.fb));
    if(low>=upper-1)return {...empty,note:'Выше октавы от настройки до 1 кГц не остаётся полосы для проверки.'};
    const geo=geometry(p,g),evaluate=model(p,g,r,geo),rows=[];
    const pipeHz=c*500/g.leff;
    for(let f=low;f<=upper;f++){
      const row=evaluate(f);
      if(!Number.isFinite(row.db))return {...empty,note:'Проверьте параметры динамика, канала и полезный объём.'};
      rows.push(row);
    }
    const candidates=[];
    for(let i=1;i<rows.length-1;i++){
      const q=rows[i];
      if(q.db>rows[i-1].db&&q.db>=rows[i+1].db)candidates.push(q);
    }
    candidates.sort((a,b)=>b.db-a.db);
    // Resolve narrow peaks between adjacent grid samples.
    let peak=null;
    for(const q of candidates.slice(0,8)){
      for(let j=-7;j<=7;j++){
        const a=j?evaluate(q.f+j/8):q;
        if(!peak||peak.db<a.db)peak=a;
      }
    }
    const above=peak&&peak.f>=geo.cut;
    const at=peak?whole(peak.f)+' Гц':'';
    const message=peak&&peak.db>=threshold?
      'Порт может «петь» около '+at+'. '+(above?'В этой полосе возможны поперечные моды. ':
      'Пик утечки '+signed(peak.db)+' дБ к опоре. ')+
      'Проверьте устье микрофоном'+(p.lp>0?' и частоту среза ФНЧ.':'. Если это сабвуфер, задайте ФНЧ.'):'';
    return {rows,peak,peakHz:peak?.f??null,peakDb:peak?.db??null,pipeHz,cutoffHz:geo.cut,
      message,low,geo,lp:p.lp||0,hp:p.hp||0,...(p.lpOrder?{lpOrder:p.lpOrder}:{}),bend:g.bend,split:g.split,slot:!!p.slot,up:g.up,
      netVolume:r.net,fb:r.fb,above:!!above};
  }
  function graph(a){
    const {rows,peak,low,cutoffHz}=a,filtered=a.hp>0||a.lp>0;
    const min=-60,max=20*Math.max(1,Math.ceil(rows.reduce((v,r)=>Math.max(v,r.raw),peak?.db||0)/20));
    const x=f=>+(31+299*(f-low)/(upper-low)).toFixed(2);
    const y=db=>+(10+100*(max-clamp(min,db,max))/(max-min)).toFixed(2);
    const shade=x(clamp(low,cutoffHz,upper));
    let svg='<svg class="song13-chart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 344 136" role="img" aria-label="Излучение порта с фильтрами, от '+low+' до 1000 Гц, в децибелах относительно опоры">'+
      '<title>Порт с заданным сигналом. Пунктир по горизонтали соответствует 10 % опорного давления.</title>';
    if(shade<330)svg+='<rect x="'+shade+'" y="10" width="'+(330-shade)+'" height="100" fill="#ce8423" opacity=".12"/>';
    for(let d=min;d<=max;d+=max>40?40:20){
      const h=y(d);
      svg+='<path d="M31 '+h+'H330" stroke="currentColor" opacity=".2"/><text x="26" text-anchor="end" y="'+(h+3)+'">'+d+'</text>';
    }
    for(let i=0;i<5;i++){
      const f=low+(upper-low)*i/4,u=x(f);
      svg+='<path d="M'+u+' 10V110" stroke="currentColor" opacity=".13"/><text x="'+u+'" text-anchor="middle" y="126">'+whole(f)+'</text>';
    }
    svg+='<path d="M31 '+y(threshold)+'H330" stroke="#dc7d24" stroke-dasharray="4 3"/>';
    // Preserve narrow maxima when reducing to the SVG's display density.
    function curve(key,color,width){
      let pts='',bucket=null;
      function emit(){
        if(!bucket)return;
        const {hi,lo}=bucket,pair=hi===lo?[hi]:hi.f<lo.f?[hi,lo]:[lo,hi];
        for(const row of pair)pts+=(pts?'L':'M')+x(row.f)+' '+y(row[key]);
      }
      for(const row of rows){
        const bin=Math.floor(x(row.f));
        if(bucket?.bin!==bin){emit();bucket={bin,hi:row,lo:row}}
        else{
          if(row[key]>bucket.hi[key])bucket.hi=row;
          if(row[key]<bucket.lo[key])bucket.lo=row;
        }
      }
      emit();
      return '<path d="'+pts+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linejoin="round"/>';
    }
    if(filtered)svg+=curve('raw','#8598aa',1.25);
    svg+=curve('db','#07958d',1.9);
    if(peak&&peak.db>=min)svg+='<circle cx="'+x(peak.f)+'" cy="'+y(peak.db)+'" r="3.5" stroke="#fff" stroke-width="1.3" fill="'+(a.message?'#e65320':'#087b75')+'"/>';
    return svg+'</svg>';
  }
  function html(a){
    if(!a?.rows?.length)return a?.note?'<p class="warn">'+a.note+'</p>':'';
    const peak=a.peak,filtered=a.hp>0||a.lp>0,uncertain=a.cutoffHz<upper;
    const at=peak?whole(peak.f)+' Гц':'Без пика';
    const level=peak?signed(peak.db)+' дБ':'';
    const {exposed,modes}=a.geo;
    const facing=exposed<1e-8?'Внутреннее устье обращено от диффузора.':
      exposed>.999999?'Внутреннее устье обращено к диффузору.':
      'Со стороны открытого торца находится '+whole(100*exposed)+' % площади диффузора.';
    const filter=peak&&filtered?' Фильтры ослабляют сигнал здесь на '+decimal(-peak.filterDb)+' дБ.':'';
    const text=peak?(a.message?'Пик утечки выше порога проверки −20 дБ. Уровни даны относительно опорного давления динамика.':'Пик ниже порога проверки −20 дБ относительно опорного давления динамика.')+filter:
      'Между '+a.low+' и 1000 Гц локальный максимум не найден.';
    const lead=peak&&modes.reduce((best,m)=>{
      const strength=m.weight*Math.abs(m.dp)/Math.hypot(m.f*m.f-peak.f*peak.f+.25,peak.f);
      return strength>(best?.strength||1e-16)?{...m,strength}:best;
    },null);
    const mode=lead?'<p>На пике сильнее всего связана с портом мода камеры ('+
      [lead.i,lead.j,lead.k].join(', ')+') около '+whole(lead.f)+' Гц. Связь диффузора с ней '+
      whole(100*Math.abs(lead.driver))+' %, устья '+whole(100*Math.abs(lead.mouth))+' % от пучности. Попробуйте сдвинуть динамик или устье к узлу.</p>':'';
    return '<section class="song13"><div class="song13-title"><b>«Поющий» порт</b><strong class="'+(a.message?'warn':'')+'">'+at+(level?' · '+level:'')+'</strong></div>'+
      '<p>'+text+'</p>'+graph(a)+
      '<div class="song13-key"><span>Порт, дБ</span>'+(filtered?'<span>Без фильтров</span>':'')+'<span>−20 дБ</span><em>Гц</em></div>'+
      (uncertain?'<p class="warn">На жёлтом участке от '+whole(a.cutoffHz)+' Гц возможны поперечные волны. Уровни здесь особенно неточны.</p>':'')+
      '<p>Первая полуволна канала ≈ '+whole(a.pipeHz)+' Гц.'+(a.bend?' Подъём '+decimal(a.up)+' мм.':'')+
      ' '+facing+'</p>'+
      '<p>Проверьте свипом у выхода на малой громкости. Шум потока при высокой скорости оценивайте отдельно.</p>'+
      '<details><summary>Как читать график</summary>'+
      '<p>Показан только порт на оси в дальнем поле. 0 дБ соответствует опорному давлению динамика на основной АЧХ. −20 дБ означает 10 % этого давления. Это ориентир для проверки. Слышимость зависит от записи и маскировки.</p>'+
      '<p>Расчёт начинается октавой выше настройки Fb. На входе синус с постоянным напряжением до фильтров. Если в записи нет энергии на частоте пика, линейная мода не возбуждается.</p>'+
      mode+'<p>Расстояние от центра поршня в плоскости панели до центра устья '+whole(a.geo.distance)+' мм. Положение и площадь входят в связь с модами. Экранирование учтено только геометрически. За кромкой остаются дифракция и отражения, поэтому ослабление в дБ за изгиб не назначается.</p>'+
      '<p>Прямоугольная камера с жёсткими стенками, связь T/S с каналом через матрицу передачи. Учтены моды до 1 кГц, сглаживание полюсов камеры 1 Гц. Потери заполнения и утечек заданы для равномерного давления. Форма реальной полости, поглощение высших мод и изгибные колебания диффузора могут сильно изменить пики.</p>'+
      '<p>Канал рассчитан по оси. Торцевые добавки заменены массами, выход щели — равновеликим круглым поршнем.'+
      (a.split?' Секции разделённого порта соединены параллельно при общем давлении.':'')+
      ' Результат не добавляется к основной АЧХ.</p></details></section>';
  }
  // Diagnostic only. Never overwrite the listener's LF transfer function.
  function onAxis(p,g,r,a,frequencies){
    if(!a?.geo||!frequencies.every(f=>f>=a.low&&f<=upper))return [];
    const evaluate=model(p,g,r,a.geo);
    return frequencies.map(f=>evaluate(f,true));
  }
  return {analyze,html,threshold,onAxis};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Song13;

;
/* IRIS · assembly vibration viewer. SI geometry, peak displacement in µm.
 * Orthographic software Z buffer. The visible surface, cursor hit test and
 * joint overlays share the same deformed geometry and pixel coordinates.
 */
