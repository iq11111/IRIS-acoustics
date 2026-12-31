const PortAdvice14=(()=>{
  'use strict';
  const maxEvaluations=48,minDrop=1,eps=1e-6;
  const bounded=(a,x,b)=>Math.max(a,Math.min(x,b));
  const fields=['x','y','px','py','pl','d','ribX','ribX2','lp'];
  const key=q=>fields.map(k=>q[k]).join('|');
  const equal=(a,b)=>a===b||Math.abs(a-b)<eps;
  const changed=(a,b,k)=>!equal(a[k],b[k]);
  const fmt=n=>String(Math.round(n*100)/100).replace('.',',');
  function footprint(q){
    const floor=q.slot&&q.floor;
    if(q.slot&&q.side22)return {w:q.sw+q.t,h:q.h-2*q.t,x:q.side22==='left'?q.t+(q.sw+q.t)/2:q.w-q.t-(q.sw+q.t)/2,y:q.h/2};
    const w=floor?q.w-2*q.t:q.slot?q.sw+2*q.t:Bell29.width(q);
    const h=q.slot?q.sh+(floor?1:2)*q.t:Bell29.width(q,true);
    return {w,h,x:floor?q.w/2:q.px,y:floor?q.h-q.t-h/2:q.py};
  }
  function clearance(q){
    const a=footprint(q),dx=Math.abs(a.x-q.x),dy=Math.abs(a.y-q.y);
    if(q.contour29)return q.slot?Frame29.gap(q.contour29.frame,q.contour29.angle,a.x-q.x,a.y-q.y,Frame29.rect(a.w,a.h)):driverGap28(q,q);
    return (q.slot?Math.hypot(Math.max(0,dx-a.w/2),Math.max(0,dy-a.h/2)):Tube29.distance(dx,dy,a.w/2,a.h/2))-q.diam/2;
  }
  const exit=q=>q.bend?Elbow29.frame(q).exit-q.t:q.d-q.t-q.pl;
  // No changes in aperture dimensions, timber thickness, driver or power.
  function fits(p,q){
    if(q.lp>0&&q.lp<=(q.hp||0))return false;
    if(q.d>3000||q.d<60||Math.abs(q.d-p.d)>.10*p.d+eps)return false;
    if(Elbow29.on(q)){
      const f=Elbow29.frame(q);
      if(q.pl>5000||f.up<1+(q.bevelInner||0)||f.D-3*q.t-q.sh<1)return false;
      if(exit(q)<Math.min(exit(p),q.sh)-eps||exit(q)<=0)return false;
      if(q.d!==p.d&&(p.stiffeners?.length||Elbow29.rotated(p)||DW29.any(p)))return false;
      return !DW29.problem(q)&&Elbow29.gap(q)>=Math.min(2,Math.max(0,Elbow29.gap(p)))-eps;
    }
    if(q.d<=q.depth+q.t)return false;
    if(q.d!==p.d&&p.stiffeners?.length)return false;
    const {w,h,x,y}=footprint(q),r=q.diam/2;
    if(q.contour29?Frame29.edge(q,q.w,q.h)<-eps:Math.min(q.x,q.w-q.x,q.y,q.h-q.y)<q.t+r-eps)return false;
    if(Math.min(x-w/2,q.w-x-w/2,y-h/2,q.h-y-h/2)<q.t-eps)return false;
    if(clearance(q)<Math.min(2,Math.max(0,clearance(p)))-eps)return false;
    const gap=q.slot?(q.floor?q.sh:Math.min(q.sw,q.sh)):Tube29.major(q);
    if(exit(q)<Math.min(exit(p),gap)-eps||exit(q)<=0)return false;
    if(q.pl<q.t||q.pl>5000||Bell29.on(q)&&portProblem20(q))return false;
    if(q.slot&&q.bevelInner>0&&q.pl-q.t<q.bevelInner+1)return false;
    return true;
  }
  function classify(p,q){
    const driver=changed(p,q,'x')||changed(p,q,'y');
    const mouth=changed(p,q,'px')||changed(p,q,'py');
    const rib=!mouth&&changed(p,q,'ribX');
    const line=changed(p,q,'pl')||changed(p,q,'d');
    const filter=changed(p,q,'lp');
    const assembly=driver||mouth||rib||line;
    return {driver,mouth,rib,line,filter,kind:filter?(assembly?'both':'filter'):'geometry'};
  }
  function describe(p,item){
    const {q,peakHz,peakDb,fb}=item;
    const {driver,mouth,rib,line,filter,kind}=classify(p,q);
    const title=kind==='filter'?'ФНЧ для сабвуфера':kind==='both'?'Геометрия и ФНЧ':
      rib?(line?'Разделитель и длина канала':'Сместить разделитель'):
      line?(driver?'Динамик и длина канала':mouth?'Положение и длина порта':
      p.bend?'Изменить длину Г-порта':'Изменить длину порта'):
      driver&&mouth?'Перенести динамик и порт':driver?'Сместить динамик':'Перенести порт';
    const edits=[];
    const mm=(label,a,b)=>{if(!equal(a,b))edits.push(label+' '+fmt(a)+' → '+fmt(b)+' мм')};
    if(driver){mm('Динамик X',p.x,q.x);mm('Динамик Y',p.y,q.y)}
    if(mouth){mm('Порт X',p.px,q.px);mm('Порт Y',p.py,q.py)}
    if(rib)mm('Ось разделителя '+(q.ribDir==='h'?'Y':'X'),p.ribX,q.ribX);
    if(line){
      mm('Длина по оси',p.pl,q.pl);
      mm('Глубина короба',p.d,q.d);
      if(q.bend)mm('После поворота',Elbow29.frame(p).up,Elbow29.frame(q).up);
    }
    if(filter)edits.push('ФНЧ '+(p.lp>0?fmt(p.lp)+' Гц':'выкл.')+' → '+fmt(q.lp)+' Гц, '+6*(q.lpOrder??2)+' дБ/окт.');
    let description=edits.join(' · ');
    if(!description.endsWith('.'))description+='.';
    if(mouth&&q.rib&&changed(p,q,'ribX'))description+=' Рёбра перемещаются вместе с портом.';
    if(filter)description+=' Проверьте согласование с основной акустикой.';
    if(item.above)description+=' Выше границы плоской волны нужен замер.';
    return {kind,title,description,q,peakHz,peakDb,fb,deltaDb:item.deltaDb,deltaFb:item.deltaFb};
  }
  function summarize(v){
    const s=v?.song,r=v?.result;
    if(!Number.isFinite(s?.peakDb)||!(s.peakHz>0&&s.peakHz<=1000)||!(r?.fb>0&&Number.isFinite(r.fb)))return null;
    return {peakDb:s.peakDb,peakHz:s.peakHz,fb:r.fb,low:s.low??Math.ceil(2*r.fb),
      above:!!s.above||s.peakHz>=s.cutoffHz};
  }
  // Compare the entire original analysis band, not just the old peak.
  // Samples at either endpoint guard against sliding a peak off the plot.
  function band(song,low,lp=0){
    let maximum=-Infinity,tail=-Infinity;
    for(const a of song.rows||[]){
      if(a.f<low||a.f>1000)continue;
      const d=lp>0?a.db+10*Math.log10((1+(song.lp>0?(a.f/song.lp)**(2*(song.lpOrder??2)):0))/(1+(a.f/lp)**(2*(song.lpOrder??2)))):a.db;
      if(a.f===1000)tail=d;
      if(d>maximum)maximum=d;
    }
    return {maximum,tail};
  }
  function overload(p,r){
    let air=0,exc=0,power=0;
    for(const row of r.rows||[]){
      if(row.air>air)air=row.air;
      if(row.exc>exc)exc=row.exc;
      if(row.power>power)power=row.power;
    }
    const pe=p.pe*(p.isobaric==='parallel'||p.isobaric==='series'?2:1);
    return [p.airlimit>0?Math.max(0,air-p.airlimit):0,p.xmax>0?Math.max(0,exc-p.xmax):0,pe>0?Math.max(0,power-pe):0];
  }
  function shift(q,px,py){
    const n={...q,px,py};
    if(q.rib){
      const offset=q.ribDir==='h'?py-q.py:px-q.px;
      n.ribX=q.ribX+offset;
      if(Number.isFinite(q.ribX2))n.ribX2=bounded(0,q.ribX2+offset,3000);
    }
    return n;
  }
  // Candidate centres include modal nodes, practical front-panel margins
  // and both sides of the available range. The full solve decides the winner.
  function moves(p,modes,port){
    if(port&&(p.floor||p.side22)||!port&&DW29.any(p))return [];
    const size=footprint(p),cx=port?p.px:p.x,cy=port?p.py:p.y;
    const grid=[];
    for(const [axis,L,a,c,n] of [['x',p.w,port?size.w/2:p.diam/2,cx,'i'],
                                 ['y',p.h,port?size.h/2:p.diam/2,cy,'j']]){
      const min=Math.ceil(p.t+a+1);
      const max=Math.floor(!port&&p.floor&&!Elbow29.rotated(p)&&axis==='y'?p.h-2*p.t-p.sh-a-2:L-p.t-a-1);
      const positions=[];
      if(max>=min){
        const add=x=>{
          x=bounded(min,Math.round(x),max);
          if(Math.abs(x-c)>=2&&!positions.includes(x))positions.push(x);
        };
        for(const m of modes.slice(0,5))if(m[n]){
          const idx=bounded(0,Math.round((c-p.t)*m[n]/(L-2*p.t)-.5),m[n]-1);
          add(p.t+(idx+.5)*(L-2*p.t)/m[n]);
        }
        add(L/2);add(min);add(max);add((min+c)/2);add((max+c)/2);
        add(min+.25*(max-min));add(min+.75*(max-min));
      }
      grid.push(positions);
    }
    const list=[];
    function add(x,y){
      const q=port?shift(p,x,y):{...p,x,y};
      if(fits(p,q))list.push(q);
    }
    const [xs,ys]=grid;
    if(port){
      const side=size.w/2+p.t+1,edge=size.h/2+p.t+1;
      for(const x of [side,p.w-side])add(x,p.y);
      for(const y of [edge,p.h-edge])add(p.x,y);
    }
    for(let i=0;i<Math.max(xs.length,ys.length);i++){
      if(ys[i]!=null)add(cx,ys[i]);
      if(xs[i]!=null)add(xs[i],cy);
    }
    for(const x of xs.slice(0,4))for(const y of ys.slice(0,4))add(x,y);
    return list;
  }
  // These are optional subwoofer crossovers, not a way to turn off the
  // source. Keep a useful band above tuning/HP and limit existing LP cuts.
  function cuts(p,fb){
    const lo=Math.max(80,1.2*fb,Math.SQRT2*(p.hp||0),p.fs||0);
    if(p.lp>0&&p.lp<=lo)return [];
    const lower=Math.max(lo,p.lp>0&&p.lp<=160?p.lp*.75:0);
    const upper=p.lp>0?Math.min(160,.94*p.lp):Math.max(120,Math.ceil(lo/10)*10);
    if(lower>160)return [];
    const list=[160,150,140,130,120,110,100,90,80].filter(f=>f>=lower&&f<=upper);
    return [...new Set([list[0],list[Math.floor(list.length/2)],list.at(-1)].filter(Boolean))];
  }
  function suggest(p,evaluate){
    if(!p?.vent||p.fold||p.horn||typeof evaluate!=='function')return [];
    const baseline=evaluate(p),base=summarize(baseline);
    if(!base||!baseline.song.message||base.peakDb<-20)return [];
    const {song,result:r}=baseline;
    const limits=overload(p,r),reference=band(song,base.low);
    const maxShift=Math.min(2,.03*base.fb);
    const canSize=!p.stiffeners?.length&&!Elbow29.rotated(p)&&!DW29.any(p)&&r.net>0&&r.leff>0;
    const seen=new Set([key(p)]),geometry=[],filters=[],both=[],valid=[];
    let calls=1;
    const modes=(song.geo?.modes||[]).slice().sort((a,b)=>{
      const leverage=m=>Math.abs(m.dp*m.weight)/Math.hypot(m.f*m.f-base.peakHz**2,base.peakHz);
      return leverage(b)-leverage(a);
    });
    let selectedLP=null;
    function trial(q){
      if(!q||calls>=maxEvaluations||seen.has(key(q)))return null;
      const changes=classify(p,q);
      if(changes.kind!=='filter'&&!fits(p,q))return null;
      seen.add(key(q));calls++;
      const v=evaluate(q),stats=summarize(v);
      if(!stats)return null;
      const deltaFb=stats.fb-base.fb,deltaDb=stats.peakDb-base.peakDb;
      // Do not gain a better score by increasing Song13's 2*Fb floor.
      // An ineligible trial may still supply a volume for retuning below.
      if(stats.low>base.low||Math.abs(deltaFb)>maxShift+eps)return v;
      const {gap13}=v.result,prev=r.gap13;
      if(gap13?.blocked||gap13?.invalid||gap13?.throat<prev?.throat-eps||
         gap13?.active&&!prev?.active||stats.above&&!base.above)return v;
      if(overload(q,v.result).some((z,i)=>z>limits[i]+eps))return v;
      const measured=band(v.song,base.low);
      if(measured.maximum>Math.max(base.peakDb,reference.maximum)+.05||
         measured.tail>Math.max(reference.tail,stats.peakDb)+eps)return v;
      const item={q,...stats,deltaFb,deltaDb,changes};
      if(changes.kind==='geometry'){
        // Retain a few sub-decibel moves as seeds, never as final advice.
        item.filtered=selectedLP?band(v.song,base.low,selectedLP.q.lp).maximum:Infinity;
        valid.push(item);
      }
      if(deltaDb<=-minDrop+eps){
        if(changes.kind==='filter')filters.push(item);
        else if(changes.kind==='both')both.push(item);
        else geometry.push(item);
      }
      return v;
    }
    // Treat tenths of a decibel as ties and favour smaller physical edits.
    const movement=q=>fields.slice(0,-1).reduce((n,k)=>n+(Math.abs(q[k]-p[k])||0),0);
    const better=(a,b)=>Math.round(a.peakDb*10)-Math.round(b.peakDb*10)||
      Math.abs(a.deltaFb)-Math.abs(b.deltaFb)||movement(a.q)-movement(b.q)||a.peakDb-b.peakDb;
    for(const lp of cuts(p,base.fb))trial({...p,lp});
    // Retain the highest cutoff that clears the check. If none clears
    // it, keep the most effective useful crossover and show its real peak.
    selectedLP=filters.find(v=>v.peakDb<-20)||filters.sort(better)[0]||null;
    const movable=!(p.slot&&(p.floor||p.side22));
    const driver=moves(p,modes,false),mouth=moves(p,modes,true);
    for(const q of driver.slice(0,movable?6:8))trial(q);
    for(const q of mouth.slice(0,9))trial(q);

    // Duct displacement changes by the OUTER section times the length
    // change. Use Fb proportional to 1/sqrt(V*Leff) to seed the new depth.
    // The full evaluator still checks net volume, end gaps and the sweep.
    const floorArea=(p.w-2*p.t)*(p.h-2*p.t);
    const currentLength=p.pl-(p.bend?2:1)*p.t;
    const outer=currentLength>0?r.portLitres*1e6/currentLength:0;
    const rate=p.bend&&p.rib&&!p.ribUp?
      1-(p.ribCount||1)*p.ribT*p.ribH/(p.sw*p.sh):1;
    function tuned(pl){
      if(!canSize||!(outer>0))return {...p,pl};
      const l=r.leff+(pl-p.pl)*rate;
      if(!(l>0))return null;
      const change=(r.net*1e6*(r.leff/l-1)+outer*(pl-p.pl))/floorArea;
      return {...p,pl,d:Math.ceil(p.d+change-eps)};
    }
    function retune(q,v){
      if(!v||!canSize||!(v.result.net>0))return;
      const change=v.result.net*1e6*((v.result.fb/base.fb)**2-1)/floorArea;
      const d=Math.ceil(q.d+change-eps);
      if(Number.isFinite(d)&&d!==q.d)trial({...q,d});
    }
    const lengths=[];
    const add=n=>{
      const pl=Math.round(n);
      if(Math.abs(pl-p.pl)>=2&&Math.abs(pl-p.pl)<=.28*p.pl&&!lengths.includes(pl))lengths.push(pl);
    };
    for(const u of [.94,1.04,.88,1.08,.97,.82])add(p.pl*u);
    const f=p.bend?Elbow29.frame(p):null;
    const axis=f?['i','j','k'][f.v]:'k',L=(f?f.H:p.d)-2*p.t;
    for(const m of modes.slice(0,5))if(m[axis]>0){
      const center=p.bend?exit(p):p.pl-p.t;
      const i=bounded(0,Math.round(center*m[axis]/L-.5),m[axis]-1);
      const node=L*(i+.5)/m[axis];
      add(f?f.D+f.H-3*p.t-p.sh-node:p.t+node);
    }
    for(const pl of lengths.slice(0,8)){
      const q=tuned(pl),v=trial(q);
      if(q&&calls<25&&v?.song?.low>base.low)retune(q,v);
      if(pl>p.pl||!q||!v)trial({...p,pl});
    }
    if(canSize&&p.bend){
      for(const ratio of [1.01,1.025])trial({...p,d:Math.round(p.d*ratio)});
    }
    // A continuous divider can place two longitudinal resonances apart.
    // Keep total clear section and at least one short-side width per lane.
    if(p.slot&&p.rib&&p.ribCount===1&&(!p.bend||p.ribUp)){
      const horizontal=p.ribDir==='h',sw=p.sw;
      const span=horizontal?p.sh:sw,short=horizontal?sw:p.sh;
      const center=horizontal?p.py:p.px,free=span-p.ribT;
      if(equal(p.ribH,short)&&free>2*short+4){
        for(const portion of [.25,.34]){
          const lane=Math.max(short,Math.ceil(free*portion));
          const sign=p.ribX>center?1:-1;
          const ribX=center+sign*(free/2-lane);
          if(Math.abs(ribX-p.ribX)<2)continue;
          for(const ratio of [1,.88,.94]){
            const q={...p,ribX,pl:Math.round(p.pl*ratio)};
            // Measure the changed branch end masses before tuning.
            const v=trial(q);
            if(v&&Math.abs(v.result.fb-base.fb)>.04)retune(q,v);
          }
        }
      }
    }
    // Combine promising independent edits and check each combination
    // physically. Do not infer the combined gain by summing dB changes.
    valid.sort(better);
    const fixed=valid.filter(a=>a.changes.line&&!a.changes.rib).slice(0,2);
    const moved=valid.filter(a=>!a.changes.line&&!a.changes.rib).slice(0,3);
    const seeds=moved.map(v=>v.q);
    if(p.floor&&!Elbow29.rotated(p)&&!DW29.any(p)){
      const maxY=p.h-2*p.t-p.sh-p.diam/2-2;
      seeds.unshift({...p,y:Math.round((3*p.y+maxY)/4)});
      seeds.push({...p,y:Math.round((p.y+maxY)/2)});
    }
    const keep=selectedLP?5:0;
    for(const a of fixed)for(const q of seeds){
      if(calls>=maxEvaluations-keep)break;
      trial({...q,d:a.q.d,pl:a.q.pl});
    }
    if(movable){
      const d=valid.filter(a=>a.changes.driver&&!a.changes.line).sort(better);
      const m=valid.filter(a=>a.changes.mouth&&!a.changes.line).sort(better);
      for(const a of d.slice(0,2))for(const b of m.slice(0,2)){
        if(calls>=maxEvaluations-keep)break;
        trial({...b.q,x:a.q.x,y:a.q.y});
      }
    }
    if(selectedLP){
      const candidates=valid.filter(a=>a.deltaDb<=eps).sort((a,b)=>a.filtered-b.filtered||better(a,b));
      for(const a of candidates.slice(0,5))trial({...a.q,lp:selectedLP.q.lp});
    }
    // Offer distinct construction choices, not a row of near-identical cuts.
    const family=({changes:c})=>c.rib?'divider':c.line?(c.driver||c.mouth?'combined':'length'):
      c.driver&&c.mouth?'centres':c.driver?'driver':'mouth';
    const chosen=[];
    for(const a of geometry.sort(better)){
      if(chosen.length>=3)break;
      if(!chosen.some(b=>family(a)===family(b)))chosen.push(a);
    }
    if(selectedLP){
      chosen.push(selectedLP);
      const best=both.sort(better)[0];
      if(best&&best.peakDb<=selectedLP.peakDb-minDrop+eps)chosen.push(best);
    }
    return chosen.map(a=>describe(p,a));
  }
  return {suggest,maxEvaluations};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PortAdvice14;

;
// Voice-coil estimate for one driver, including one member of an isobaric pair.
// Klippel PWT S6, change in T from Re and nominal material coefficients:
// https://www.klippel.de/fileadmin/klippel/Bilder/Our_Products/R-D_System/PDF/S6_PWT.pdf#page=17
// https://www.klippel.de/resources/measurements/power-handling-heat-dissipation/thermal-parameter-measurements/
// Approximate metal heat capacities in J/(g K), near room temperature:
// https://www.hyperphysics.phy-astr.gsu.edu/hbase/Tables/sphtt.html
