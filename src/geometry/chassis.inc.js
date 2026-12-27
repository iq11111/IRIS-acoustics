// Schematic hardware in the same local coordinates as the measured frame.
// The drawing is deliberately separate from displacement, BL and electrical data.
const Chassis29=(()=>{
 const tau=2*Math.PI;
 const clamp=x=>Math.min(1,Math.max(0,x));
 // Nickel-like protective finish on the sides of the magnet. The two
 // end plates remain steel. Highlight direction follows the viewing angle.
 function surface(style,u,v,x,y,plain){
  if(style[4]!=='nickel')return plain;
  const a=Math.atan2(v,u)-Math.atan2(y,x);
  const lobes=.43*Math.cos(a*4+.66)+.22*Math.cos(a*9-.35)+.13*Math.sin(a*18);
  const k=clamp(.48+.15*(-u-v)+lobes),b=Math.round(89+151*k);
  return 'rgb('+Math.max(0,b-10)+','+b+','+Math.min(255,b+11)+')'
 }
 // Two profiles. Rolled lips and wide flared stampings, or thick cast
 // webs with a raised spine. If widths/counts were supplied, keep them.
 function spokes(g,D,point,outer,neck,z0,z1,X,Y,insert){
  const cast=D.basket==='cast',n=Math.max(2,Math.min(24,Math.round(D.arms||(cast?8:6))));
  const taper=cast?[1.24,1,.93,1.08,1.28]:[1.52,1.18,.95,1.16,1.58];
  const ts=[0,.12,.55,.88,1];
  // Width fractions, relative web height and a cross-section light curve.
  const profile=cast?[[-1,-1.9],[-1,-.38],[-.81,0],[-.3,0],[-.15,1],[.15,1],[.3,0],[.81,0],[1,-.38],[1,-1.9]]:
                     [[-1,-1.15],[-1,0],[-.84,.17],[-.67,-.39],[0,-.55],[.67,-.39],[.84,.17],[1,0],[1,-1.15]];
  const shades=cast?[.34,1.12,.85,1.35,1.06,.42,.72,.44,.28]:[.42,1.38,1.02,.76,.9,1.14,.55,.3];
  const spans=[];
  for(let i=0;i<n;i++){
   const a=tau*(i+.5)/n,u=Math.cos(a),v=Math.sin(a);
   const R=outer(u,v),pitch=tau/n;
   const width=D.width>0?D.width:pitch*(R+neck)*.5*(cast?.245:.405);
   const thick=Math.min(width*.24,neck*.16,(D.metal||width*.082)*(cast?1.5:1));
   const rows=ts.map((t,j)=>{
    const z=z0+t*(z1-z0),m=R*(1-t)+neck*t;
    const half=Math.min(pitch*.45,.5*width*taper[j]/Math.max(m,1));
    return profile.map(([fraction,rise])=>{
     const angle=a+fraction*half,co=Math.cos(angle),si=Math.sin(angle);
     const r=outer(co,si)*(1-t)+neck*t+thick*(rise*(.42+.58*Math.sin(Math.PI*t))-.24);
     return point(co*r,si*r,z)
    })
   });
   const bias=X*u+Y*v;
   const light=clamp(.52-.24*u-.31*v+.1*bias);
   spans.push({bias,rows,light})
  }
  spans.sort((a,b)=>a.bias-b.bias);
  const poly=(a,b,c,d,fill)=>{
   g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineTo(...c);g.lineTo(...d);g.closePath();
   g.fillStyle=g.strokeStyle=fill;g.lineWidth=.63;g.fill();g.stroke()
  };
  g.save();g.lineJoin='round';
  for(const {bias,rows,light} of spans){
   if(bias>=0&&insert){g.restore();insert();insert=null;g.save();g.lineJoin='round'}
   for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j],L=(cast?19+26*light:13+45*light)*[0,.64,1,.94,.58][j];
    const tone=m=>'hsl('+(cast?212:215)+','+(cast?9:13)+'%,'+Math.min(77,L*m)+'%)';
    if(bias<=0)poly(a[0],a.at(-1),b.at(-1),b[0],tone(.55));
    for(let i=1;i<a.length;i++){
     poly(a[i-1],a[i],b[i],b[i-1],tone(shades[i-1]))
    }
   }
  }
  g.restore();if(insert)insert()
 }
 // A fine square impression, slightly warped by forming and with a
 // local clearcoat highlight. The dust cap has a denser, regular grain.
 function emboss(x,y,cap,noise){
  const s=tau/256;
  const u=x+y+(cap?0:1.75*Math.sin((x-y)*s*3)+.85*Math.sin(y*s*9));
  const v=x-y+(cap?0:1.21*Math.sin((x+y)*s*4)+.94*Math.cos(x*s*7));
  const f=s*(cap?32:22),a=Math.cos(u*f),b=Math.sin(v*f);
  const facet=(1+a)*(1+b)/4;
  return (facet-.25)*(cap?58:64)+7*a-3*b+noise*(cap?7:16)+
    (cap?0:3*Math.sin(s*(13*x+5*y))+4*Math.sin(s*(x+3*y)))
 }
 return {surface,spokes,emboss}
})();
