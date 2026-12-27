// Optional quarter-round ends of straight circular and elliptical tubes.
// Dimensions in millimetres. Nominal length runs from outer to inner mouth.
// No execution on unprofiled ducts. See docs/PORT-ENDS.md for assumptions.
const Bell29=(()=>{
 const pi=Math.PI;
 const outside=q=>q?.slot?0:q?.flare29?.out||0;
 const inside=q=>q?.slot?0:q?.flare29?.in||0;
 const on=q=>!!(outside(q)||inside(q));
 const any=q=>!!q?.vent&&!q.slot&&(on(q)||q?.ports20?.some(on)===true);
 const extra=(q,h=false)=>2*(h?inside(q):outside(q));
 const dia=(q,y=false)=>y?Tube29.height(q):q.pd;
 const bore=(q,y=false)=>dia(q,y)+extra(q)+6;
 const width=(q,y=false)=>dia(q,y)+Math.max(extra(q),extra(q,true))+6;
 const rim=(q,y=false)=>Tube29.rim(dia(q,y)+extra(q));
 const margin=(q,t,y=false)=>Math.max(width(q,y)/2+t,rim(q,y));
 const diameters=(q,r)=>({pd:q.pd+2*r,ph29:Tube29.oval(q)?Tube29.height(q)+2*r:null});
 const mouth=(q,inner=false)=>{
   const r=inner?inside(q):outside(q);
   return r?{...q,...diameters(q,r),flare29:null}:q
 };
 const text=(q,format=String)=>Tube29.text(mouth(q),format,6);
 const minLength=(q,t=q.t)=>Math.max(t,outside(q))+inside(q);
 function clean(a){
   if(a==null)return null;
   if(typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!['out','in'].includes(k))||
     ![a.out,a.in].every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1500))
     throw Error('Укажите оба радиуса раструба в миллиметрах, от 0 до 1500.');
   return a.out||a.in?{out:a.out,in:a.in}:null
 }
 function problem(q,t=q.t){
   if(!on(q))return '';
   if(!(t>0&&q.pl+1e-8>=minLength(q,t)))return 'Раструбы перекрываются или заходят в панель. Увеличьте L до '+ +(minLength(q,t).toFixed(3))+' мм или уменьшите радиусы.';
   return ''
 }
 // Integrate in theta, using x=R sin(theta) measured from the throat
 // towards an end. The substitution removes the infinite slope at x=R.
 const nodes=[[.09501250983763744,.1894506104550685],[.2816035507792589,.1826034150449236],
  [.4580167776572274,.1691565193950025],[.6178762444026437,.1495959888165767],
  [.755404408355003,.1246289712555339],[.8656312023878318,.0951585116824928],
  [.9445750230732326,.06225352393864789],[.9894009349916499,.0271524594117541]];
 function section(q,R,length){
   const w=q.pd,h=Tube29.height(q),A=pi*w*h/4,plain=Tube29.shape(w,h),p0=plain.perimeter/A**2;
   let taper=0,friction=0,air=0;
   const at=Tube29.shape(w+2*R,h+2*R);
   if(R>0){
    // Split at the inner surface of the baffle for exact volume accounting.
    // The projected wall-friction and acoustic mass integrals cover all L.
    const stop=Math.asin(Math.min(1,Math.max(0,length/R)));
    const n=Math.max(1,Math.ceil(Math.sqrt(R/Math.min(w,h))));
    for(let i=0;i<n;i++){
     const a=pi*.5*i/n,b=pi*.5*(i+1)/n;
     const integrate=(lo,hi,internal)=>{
      if(!(hi>lo))return;
      for(const [u,weight] of nodes)for(const sign of [-1,1]){
       const t=(hi+lo+sign*u*(hi-lo))/2,c=Math.cos(t);
       const dx=R*c*weight*(hi-lo)/2,d=2*R*(1-c);
       const area=pi*(w+d)*(h+d)/4;
       taper+=dx*(A/area-1);
       friction+=dx*(Tube29.shape(w+d,h+d).perimeter/area**2-p0);
       if(internal)air+=dx*(area-A)
      }
     };
     integrate(a,Math.min(b,stop),true);integrate(Math.max(a,stop),b,false)
    }
   }
   return {R,area:pi*(w+2*R)*(h+2*R)/4,perimeter:at.perimeter,factor:at.factor,
    taper,friction,air,extra:pi*length*((w+2*R+6)*(h+2*R+6)-(w+6)*(h+6))/4}
 }
 function apply(q,g){
   const fault=problem(q);
   if(fault||!g.valid){g.flareError29=fault;g.valid=false;return}
   const ro=outside(q),ri=inside(q);
   const outer=section(q,ro,Math.max(0,ro-q.t)),inner=section(q,ri,ri);
   // Reuse the slot model: projected inertance and equal halves of the
   // chosen total end correction, each referred to the throat area.
   const end=e=>.5*(q.end??.732)*g.eq*e.factor*Math.sqrt(g.a/e.area);
   g.shift=end(outer)+end(inner)+outer.taper+inner.taper;
   g.leff=q.pl+g.shift;g.corrections[0]=g.shift;
   g.mouthOuter=outer.area;g.mouthInner=g.turnArea=inner.area;
   // Turning stock: each rounded region is cut from a cylindrical collar,
   // with a 3 mm radial land at the lip. Only stock beyond the baffle
   // displaces Vb. Never add sound-path air a second time.
   const added=outer.extra+inner.extra;
   g.dispMm3+=added;g.airMm3+=outer.air+inner.air;
   g.boardsMm3=g.dispMm3-g.airMm3;
   g.u=width(q);g.v=width(q,true);
   g.bell29={outer,inner,friction:outer.friction+inner.friction,added,
      straight:q.pl-ro-ri,boreX:bore(q),boreY:bore(q,true)}
 }
 function gap(q,g,engine){
   const v=mouth(q,true),e=g.bell29.inner;
   return engine?.geometry(v,{...g,u:v.pd+6,v:Tube29.height(v)+6,perimeters:[e.perimeter]})??null
 }
 return {outside,inside,extra,bore,width,rim,margin,on,any,clean,problem,minLength,mouth,text,section,apply,gap}
})();
