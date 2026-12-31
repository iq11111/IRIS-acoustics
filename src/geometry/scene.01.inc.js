</script><script>/* RIS BoxLab. Perspective insert anchored to the cabinet's mounting plane.
 * Local x/y on the flange, positive z towards the motor, units of flange
 * radius. The optics and finishes here do not modify any acoustic parameters.
 */
const RISCone9=(()=>{
  'use strict';
  const pi=Math.PI,tau=2*pi;
  const clamp=(a,b,x)=>Math.min(b,Math.max(a,x));
  const palettes=['paper','poly','metal','carbon'];
  const coneFinish=p=>p.coneMaterial==='heavy'?8:Math.max(0,palettes.indexOf(p.coneMaterial));
  const capFinishFor=m=>m===0?6:m===2?7:m===8?9:m;
  // Rows: base colour, diffuse contrast, specular intensity, texture strength.
  const paint=[
    [56,59,64,.91,12,1],       // paper
    [39,57,72,.94,69,.20],     // polymer
    [171,181,192,.87,94,.32],  // metal
    [45,51,59,1.08,60,1],     // woven fibre
    [37,40,45,.84,36,.25],     // rubber
    [17,20,25,.75,18,.24],     // adhesive / grooves
    [41,45,51,.93,33,.52],     // fabric cap
    [167,174,183,.93,91,.16],  // spun alloy cap
    [39,38,44,1.02,82,1.24],  // textured subwoofer cone
    [34,33,40,.98,61,.96]     // fine fabric dust cap
  ];
  // A confirmed profile uses the *front* of the flange as z=0. All input
  // dimensions are in mm. Profile15 owns the admission checks and preset
  // status. The renderer must never turn an incomplete preset into a shape.
  function geometry15(p){
    if(!p.profile15||!(p.diam>0))return null;
    const api=typeof Profile15!=='undefined'?Profile15:
      typeof module!=='undefined'&&module.exports&&typeof require==='function'?require('./profile15.js'):null;
    const m=api?.geometry(p);
    if(!m)return null;
    const {d1,d2,d3,h1,h2,h3,curve,rise,outer}=m;
    if(![d1,d2,d3,h1,h2,h3,curve,rise].every(Number.isFinite)||
      !(d1<=p.diam&&d1>d2&&d2>d3&&d3>0&&h2>=h1&&Math.abs(rise)<=d3/2+1e-7))return null;
    if(outer!=null&&(!Number.isFinite(outer)||outer<d2||outer>d1))return null;
    return m;
  }
  function key15(q){
    return q?[q.d1,q.d2,q.d3,q.h1,q.h2,q.h3,q.curve,q.outer].join(','):'';
  }
  function profile15(p,q){
    const D=p.dims||{},r=p.diam/2,material=coneFinish(p);
    const bolt=clamp(.001,.99999,(D.b||p.diam*.936)/p.diam),holes=clamp(0,48,Math.round(D.holes??8));
    const cone=q.d2/2,cap=q.d3/2,rim=q.d1/2,outer=(q.outer??q.d2)/2;
    const nodes=[],width=cone-cap;
    const nCap=48,nCone=64,nRoll=56;
    const add=(x,z,nr,nz,finish,ao,part)=>nodes.push({radius:x/r,z:z/r,nr,nz,finish,ao,part,ortho:true});
    // Spherical sagitta, either sign. Angular sampling handles a hemisphere
    // without the infinite dz/dr of a vertical tangent at its glue line.
    const sag=Math.abs(q.rise),sgn=Math.sign(q.rise);
    const arc=2*Math.atan2(sag,cap),radius=sag?(cap*cap+sag*sag)/(2*sag):0;
    const finish=capFinishFor(material);
    for(let j=0;j<=nCap;j++){
      const f=j/nCap,a=f*arc;
      const x=j===nCap?cap:sag?radius*Math.sin(a):cap*f;
      const z=j===nCap?q.h2:q.h3+sgn*2*radius*Math.sin(a*.5)**2;
      add(x,z,sgn*Math.sin(a),Math.cos(a),finish,1-.35*f**12,'cap');
    }
    for(let j=0;j<=nCone;j++){
      const u=j/nCone,z=q.h2+(q.h1-q.h2)*u+4*q.curve*u*(1-u);
      const slope=(q.h1-q.h2+4*q.curve*(1-2*u))/width;
      const norm=Math.hypot(slope,1);
      add(cap+width*u,z,slope/norm,1/norm,material,1-.39*(1-u)**12-.28*u**12,'cone');
    }
    // Missing outer diameter gives no surround. With a known span but
    // unspecified roll count use only the common H1 plane.
    const waves=q.waves;
    if(outer>cone&&!waves){
      add(cone,q.h1,0,1,4,.65,'land');add(outer,q.h1,0,1,4,.65,'land');
    }
    if(waves){
      const roll=(outer-cone)/(2*waves);
      for(let n=0;n<waves;n++)for(let j=0;j<=nRoll;j++){
        const t=j*pi/nRoll,c=Math.cos(t),s=Math.sin(t);
        add(cone+roll*(2*n+1-c),q.h1-roll*s,-c,s,4,.64+.36*Math.min(1,4*s),'roll');
      }
    }
    return {nodes,material,rim:rim/r,outer:outer/r,cone:cone/r,cap:cap/r,holes,bolt,
      waves,height:(q.h2-q.h1)/r,F:(p.flange??D.f??0)/r,geometry15:q};
  }
  function profile(p,measured=geometry15(p)){
    if(measured)return profile15(p,measured);
    const D=p.dims||{},r=p.diam/2;
    const clamp01=x=>clamp(0,1,x);
    const bolt=clamp(.001,.99999,(D.b||p.diam*.936)/p.diam);
    const cut=clamp(.59,.913,(D.c||p.cut||p.diam*.874)/p.diam);
    const holes=clamp(0,48,Math.round(D.holes??8));
    const rim=Math.max(.31,Math.min(cut+.003,holes?bolt-.051:.92));
    const outer=rim-.022;
    const cone=clamp(.2,outer-.055,(D.coneDia||.744*p.diam*cut)/p.diam);
    const F=clamp(0,.15,(p.flange??D.f??0)/r);
    const G=(p.driverDepth||D.g||Math.max(1,p.depth||r))/r;
    const travel=Math.max(.02,G-(D.e?D.e/r:G*.4));
    const height=clamp(.01,Math.min(1.3,travel),(D.coneDepth||r*Math.min(.39,travel*.65))/r);
    const neck=clamp(.07,cone*.9,(D.neck||p.diam*.204)/p.diam);
    const cap=Math.min(cone*.82,neck+Math.min(.077,.19*(cone-neck)));
    const dome=D.piston==='dome',flat=D.piston==='flat'||dome&&D.coneDepth===0;
    const waves=p.surround==='double'?2:1,material=coneFinish(p);
    const nodes=[];
    // The scan converter expects the lathe section from the centre out.
    function sample(radius,z,slope,finish,ao=1){
      const inv=1/Math.sqrt(1+slope*slope);
      nodes.push({radius,z,nr:slope*inv,nz:inv,finish,ao});
    }
    const bead=Math.min(.018,cone*.035);
    const inner=cone-bead;
    if(!dome&&!flat){
      // A dustcap overlaps the neck. Its glue line is on the cone, and
      // its centre stands proud of that line rather than sinking into it.
      const slope=-height/(cone-neck),seat=F+(cone-cap)*-slope;
      const rise=Math.min(.52*cap,.74*(seat-F));
      const capFinish=capFinishFor(material);
      for(let j=0;j<=10;j++){
        const v=j/10;
        sample(cap*v,seat-rise*(1-v*v),2*rise*v/cap,capFinish,1-.34*v**8);
      }
      const seam=Math.min(.016,.14*(inner-cap));
      sample(cap,seat,.45,5,.9);
      sample(cap+seam*.5,seat+slope*seam*.5-.004,0,5,1.25);
      sample(cap+seam,seat+slope*seam,slope,5,.85);
      const start=cap+seam;
      for(let j=0;j<=18;j++){
        const v=j/18,x=start+(inner-start)*v;
        // Very slight curvilinear taper; the measured neck still fixes depth.
        const k=.054*height,curve=4*v*(1-v);
        sample(x,F+slope*(x-cone)+k*curve,slope+4*k*(1-2*v)/(inner-start),material,
          .63+.44*clamp01(v*3)-.32*(v**8));
      }
    }else{
      const h=flat?0:Math.min(height,inner);
      for(let j=0;j<=24;j++){
        const v=j/24;
        sample(inner*v,F-h*(1-v*v),2*h*v/inner,material,1-.32*v**8);
      }
    }
    const binding=nodes[nodes.length-1].z;
    sample(inner,binding,0,5,.85);
    sample(inner+bead*.5,F-.005,-.1,5,1.5);
    sample(cone,F,.1,5,.82);
    // Each roll is a raised continuous arc. The valley between two rolls
    // returns to the suspension's base, including its own contact shadow.
    const pitch=(outer-cone)/waves;
    for(let i=0;i<waves;i++){
      const n=waves===1?20:14;
      for(let j=0;j<=n;j++){
        const u=j/n,v=(i+u)/waves,t=j===n?0:Math.sin(pi*u);
        const rise=.476*pitch;
        sample(cone+v*(outer-cone),F*(1-v)-rise*t,-F/(outer-cone)-pi*.476*Math.cos(pi*u),4,
          .58+.44*Math.min(1,3.8*t));
      }
    }
    return {nodes,material,outer,cone,cap,rim,holes,bolt,neck,height,F,waves};
  }

  // A small deterministic material map in object coordinates. Its phase
  // stays on the piston when the cabinet is dragged, resized or rotated.
  const textures=[];
  function texture(kind){
    if(textures[kind])return textures[kind];
    const tile=new Int8Array(256*256);
    let seed=45921;
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      seed=(Math.imul(seed,1664525)+1013904223)|0;
      const noise=(seed>>>24)/255-.5;
      let v=noise*27;
      if(kind===3){
        // Two-over, two-under twill, with a different sheen on each tow.
        const u=x,w=y,warp=((Math.floor(u/8)-Math.floor(w/8))&3)<2;
        const s=warp?u:w,t=warp?w:u;
        v=(warp?21:12)*Math.sin(pi*((s&7)+.5)/8)-12+(warp?6:-4)
          +3*(s&1)+2.5*Math.cos(t*pi/8)+noise*8;
      }else if(kind===8||kind===9)v=Chassis29.emboss(x,y,kind===9,noise);
      else if(kind===2)v=noise*16+4*Math.sin(y*4);
      else if(kind===0)v+=5*Math.sin(.82*x+.63*y+noise*5);
      tile[x+256*y]=Math.round(v);
    }
    return textures[kind]=tile;
  }
  // Pin-hole projection through the flange, preserving its exact ellipse:
  // (s,t) = ((a*e+z*k), b)/(1+z/f), where a is towards the viewer's
  // projection onto the baffle, b perpendicular, e=cos(theta), k=sin(theta).
  // Keep the eye far enough away for steep, user-entered dome profiles.
  function project(nodes,e,k){
    // The cabinet camera is orthographic. Preserve the absolute radius
    // and projected axial offset for calibrated surfaces at any azimuth.
    if(nodes[0]?.ortho)return nodes.map(q=>({...q,m:1,rad:q.radius,offset:q.z*k}));
    let focal=5.8;
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i];
      if(b.radius>a.radius)focal=Math.max(focal,(b.z-a.z)*b.radius/(b.radius-a.radius)-b.z+.15);
    }
    return nodes.map(q=>{
      const m=1/(1+q.z/focal);
      return {...q,m,rad:q.radius*m,offset:q.z*k*m};
    });
  }
  function view(ca,sa,ce,se){
    const e=ca*ce,k=Math.hypot(sa,se*ca);
    return {e,k,ax:k?sa*ce/k:1,ay:k?-se/k:0,sx:k?sa/k:1,sy:k?-se*ca/k:0};
  }
  // Rasterise projected rings in scanlines perpendicular to the sight line.
  // Visiting the near half first gives exact self-occlusion without sorting
  // thousands of triangles, including where the roll hides the cone at a tilt.
  function render(model,eye,buf,n){
    const {e,k,ax,ay,sx,sy}=eye;
    const rings=project(model.nodes,e,k);
    const last=rings.length-1,tex=texture(model.material),grain=texture(0);
    const half=n/2,units=half/Math.max(.94,model.outer+.11);
    const freq=model.material===3?276:model.material===8?344:467;
    const lightS=-.456*sx-.71*sy,lightT=.456*sy-.71*sx;
    const sheen=Math.min(1,units*.008);
    let s0,u0,v0,r0,g0,b0,limit,t,y;
    buf.fill(0);
    function vertex(q,a,sign){
      const s=half+units*(a*e+q.offset);
      const inv=q.rad>1e-8?1/q.rad:0,along=a*inv,across=t*inv;
      const u=(ax*a-ay*t)/q.m,v=(ay*a+ax*t)/q.m;
      const ns=q.nr*along*e-q.nz*k,nt=q.nr*across,nw=q.nr*along*k+q.nz*e;
      const light=ns*lightS+nt*lightT+nw*.537;
      const nl=Math.max(0,light);
      const hs=Math.max(0,(light+nw)*.5703);
      const h2=hs*hs,h4=h2*h2,h8=h4*h4,h16=h8*h8;
      const edge=1-clamp(0,1,nw),fresnel=edge*edge*edge;
      const finish=q.finish,col=paint[finish];
      let brightness=.38+col[3]*(nl*.82+.10*light);
      let spec=col[4]*(.28*h8+.72*h16*h16)+fresnel*(finish===4?15:13);
      if(finish===7){
        brightness=.24+nl*.91;spec+=15*h8;
      }else if(finish===2){
        const band=ns*.57-nt*.82;
        brightness=.38+nl*.61+.14*Math.cos(10*band);
        spec+=37*h8+fresnel*33;
      }else if(finish===3)spec+=17*nl;
      else if(finish===4)spec+=14*h8;
      else if(finish===8||finish===9){
        const ridge=.71*ns-.42*nt;
        spec+=nl*(finish===8?12:6)+h8*(finish===8?17:9)+6*ridge*ridge
      }
      const occlusion=q.ao;
      const red=(col[0]*brightness+spec)*occlusion;
      const green=(col[1]*brightness+spec*1.03)*occlusion;
      const blue=(col[2]*brightness+spec*1.085)*occlusion;
      if(sign&&s<limit&&s<s0){
        const end=Math.min(n,Math.ceil(limit-.5));
        const first=Math.max(0,Math.ceil(s-.5)),den=1/(s0-s);
        const tile=finish===model.material?tex:finish===9?texture(9):grain;
        const f=finish===model.material?freq:finish===9?414:520;
        const gain=col[5]*occlusion*sheen*(.55+.45*nl);
        for(let x=first,j=(y*n+x)*4;x<end;x++,j+=4){
          const l=(x+.5-s)*den;
          const uu=u+(u0-u)*l,vv=v+(v0-v)*l;
          const pattern=tile[(Math.floor(uu*f)&255)+((Math.floor(vv*f)&255)<<8)]*gain;
          buf[j]=red+(r0-red)*l+pattern;
          buf[j+1]=green+(g0-green)*l+pattern;
          buf[j+2]=blue+(b0-blue)*l+pattern;
          buf[j+3]=255;
        }
        limit=s;
      }
      s0=s;u0=u;v0=v;r0=red;g0=green;b0=blue;
    }
    const root={};
    for(y=0;y<n;y++){
      t=(y+.5-half)/units;
      const abs=Math.abs(t);
      if(abs>=rings[last].rad)continue;
      let j=last;
      for(;j>=0&&rings[j].rad>=abs;j--){
        const q=rings[j],a=Math.sqrt(q.rad*q.rad-t*t);
        if(j===last){
          const rim=model.geometry15?Math.sqrt(Math.max(0,model.rim**2-t*t)):0;
          limit=half+units*(model.geometry15?Math.min(e*a+q.offset,e*rim):e*a+q.offset);
        }
        vertex(q,a,j!==last);
      }
      // The exact tangent at the middle of this row prevents a gap or
      // polygonal-looking silhouette between adjacent rings.
      if(j>=0){
        const a=rings[j],b=rings[j+1],m=(abs-a.rad)/(b.rad-a.rad);
        root.rad=abs;root.m=a.m+m*(b.m-a.m);root.offset=a.offset+m*(b.offset-a.offset);
        root.nr=a.nr+m*(b.nr-a.nr);root.nz=a.nz+m*(b.nz-a.nz);
        root.finish=b.finish;root.ao=a.ao+m*(b.ao-a.ao);
        vertex(root,0,true);
      }
      for(j++;j<=last;j++){
        const q=rings[j];
        vertex(q,-Math.sqrt(q.rad*q.rad-t*t),true);
      }
    }
    return half/units;
  }
  // One bounded, reusable canvas per scene. Translation, hover, other port
  // edits and repeated acoustic updates cost a single cached image blit.
  function create(document){
    const c=document.createElement('canvas'),ctx=c.getContext('2d');
    let cache='',extent=0,map,model,shape='';
    return function draw(g,p,r,scale,ratio,ca,sa,ce,se,hot){
      if(!ctx||ctx===g||!g.drawImage||ca*ce<=.0005)return false;
      const d=p.dims||{},measured=geometry15(p);
      const geometry=[p.diam,p.flange,p.cut,p.driverDepth,p.depth,p.coneMaterial,p.surround,
        d.b,d.c,d.e,d.f,d.g,d.neck,d.coneDia,d.coneDepth,d.piston,d.holes,key15(measured)].join('|');
      if(geometry!==shape){model=profile(p,measured);shape=geometry}
      const eye=view(ca,sa,ce,se);
      // Quantise only raster resolution, not the camera or model dimensions.
      const motion=typeof window!=='undefined'&&['model3d','fold3d','bp22canvas','bp22Canvas','bp29canvas','bp29Canvas'].includes(g.canvas?.id)?window.irisMotion29:null;
      const dx=motion?Math.max(-r*.25,Math.min(r*.25,motion.x)):0;
      const n=clamp(128,motion?288:768,Math.ceil(r*scale*ratio*2.96/32)*32);
      const key=[shape,n,ca,sa,ce,se,dx].join('|');
      if(cache!==key){
        if(!map||c.width!==n){
          c.width=c.height=n;map=ctx.createImageData(n,n);
        }
        const moving=dx?{...model,nodes:model.nodes.map(a=>{
          const t=a.radius<=model.cone?1:Math.max(0,Math.min(1,(model.outer-a.radius)/Math.max(.0001,model.outer-model.cone)));
          return {...a,z:a.z-dx*t/r}
        })}:model;
        extent=render(moving,eye,map.data,n);
        ctx.putImageData(map,0,0);cache=key;
      }
      const {ax,ay,e}=eye;
      const {rim,outer,holes,bolt}=model;
      const gradient=(x,y,u,v,...colors)=>{
        const grad=g.createLinearGradient(x,y,u,v);
        colors.forEach((s,i)=>grad.addColorStop(i/(colors.length-1),s));return grad;
      };
      function disk(radius,fill,edge,width=.003){
        g.beginPath();g.arc(0,0,radius,0,tau);
        if(fill){g.fillStyle=fill;g.fill()}
        if(edge){g.lineWidth=width;g.strokeStyle=edge;g.stroke()}
      }
      g.save();g.scale(r,r);
      if(p.mount!=='rear'&&p.mount!=='flush'){
        const shadow=g.createRadialGradient(0,0,.84,0,0,1.083);
        shadow.addColorStop(0,'#000b');shadow.addColorStop(.7,'#0005');shadow.addColorStop(1,'#0000');
        g.save();g.translate(.018,.034);disk(1.083,shadow);g.restore();
      }
      const bevel=gradient(-.55,-1,.4,1,'#c7cfd4','#555b62','#161a20','#0b0e13','#8f969b');
      disk(1,bevel,'#080a0d',.01);
      disk(.985,gradient(-.6,-1,.4,.7,'#424852','#202328','#111419'),'#101318',.004);
      disk(.971,null,'#ffffff14',.003);
      disk(measured?Math.min(1,rim+.016):rim+.016,'#121518','#07090b',.006);
      disk(rim,'#080a0c',gradient(-.75,-.7,.6,.87,'#ffb97a','#88431d','#f58742','#823117'),.012);
      if(!measured)disk(outer+.005,null,'#434951',.004);
      const sr=Math.min(.033,(1-bolt)*.84);
      for(let j=0;j<holes;j++){
        const angle=tau*(j+.5)/holes;
        g.save();g.translate(bolt*Math.cos(angle),bolt*Math.sin(angle));g.scale(sr,sr);
        disk(1.03,'#06080a',bevel,.11);
        disk(.79,gradient(-.4,-.78,.4,.8,'#c4cbd0','#495057','#252931','#717982'),'#08090c',.09);
        disk(.61,'#3b4149','#c9ced055',.054);
        g.rotate(angle*.87);
        g.beginPath();
        for(let l=0;l<6;l++){
          const a=l*tau/6,x=.421*Math.cos(a),y=.421*Math.sin(a);
          if(!l)g.moveTo(x,y);else g.lineTo(x,y);
        }
        g.closePath();g.fillStyle='#070a0e';g.fill();
        g.strokeStyle='#e7e8ee5c';g.lineWidth=.066;g.stroke();
        g.restore();
      }
      g.save();
      // The parent applies the projected flange axes. Undo only the local
      // compression along the camera azimuth, already present in the image.
      g.transform(ax/e,ay/e,-ay,ax,0,0);
      g.imageSmoothingEnabled=true;
      g.drawImage(c,-extent,-extent,2*extent,2*extent);
      g.restore();
      if(hot)disk(.99,null,'#ff8b38',.024);
      g.restore();
      return true;
    };
  }
  // Datum at the front surface of the pole plate. The two heights are
  // centred at rest. The geometric allowance is not a BL or excursion model.
  function coilData14(o){
    const read=(n,max=1000)=>Number.isFinite(n)&&n>=.01&&n<=max?n:null;
    const diameter=read(o?.diameter,1500),winding=read(o?.winding),plate=read(o?.plate);
    const offset=winding&&plate?(winding-plate)/2:null;
    const start=offset===null?null:0-offset,end=offset===null?null:plate+offset;
    return {diameter,winding,plate,start,end,
      overlap:offset===null?null:Math.min(winding,plate),
      margin:offset===null?null:Math.abs(offset),al:o?.material==='al'};
  }
  // Schematic for the editor. Both heights use one axial scale. Radial
  // clearances and wire build are deliberately enlarged for legibility.
  function coilSvg(o){
    const {diameter:D,winding:W,plate:H,overlap,margin,al}=coilData14(o);
    const num=v=>v==null?'—':Number(v.toFixed(3)).toString().replace('.',',');
    const ink='#283e53',wire=al?'#778da6':'#c9611c',aqua='#008579',steel='#47657f';
    const h=H||.48*(W||26),w=W||h*1.9,u=54/Math.max(h,w);
    const r=D&&W&&H?clamp(25,44,D*u/2):38,x=88,y=78;
    const top=y-w*u/2,low=y+w*u/2,t=y-h*u/2,b=y+h*u/2;
    const a=Math.max(t,top),e=Math.min(b,low);
    const path=(d,c,l=1,attr='')=>`<path d="${d}" stroke="${c}" stroke-width="${l}" fill="none" ${attr}/>`;
    const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
    const line=(x,y,text,c,anchor='start')=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="${anchor}">${text}</text>`;
    const label=(title,val,c,y)=>rect(180,y-10,6,11,c)+line(192,y,title,ink)+line(340,y,num(val),c,'end');
    let body=rect(9,118,158,13,'#9bafc1')+rect(x-r+7,49,2*r-14,70,'#9bafc1');
    body+=path(`M${x} 39V137`,'#4d667c',1,'stroke-dasharray="6 3 2 3"');
    for(const dir of [-1,1]){
      const arm=x+r*dir;
      const box=(l,t,width,height,c)=>rect(dir>0?arm+l:arm-l-width,t,width,height,c);
      body+=box(11,b,68-r,118-b,'#2d4053')+box(11,t,68-r,b-t,steel);
      body+=box(-3,36,3,low-34,'#bc8b47')+box(0,top,7,low-top,wire);
      const n=Math.max(1,Math.floor((low-top)/3));
      for(let j=1;j<n;j++)body+=box(0,top+(low-top)*j/n,7,.9,al?'#c2d1e0':'#ffb35f');
      if(overlap!==null)body+=box(7,a,4,e-a,aqua);
      body+=path(`M${arm} 36V17m0 9l${-5*dir} -3m${5*dir} 3l${-5*dir} 3`,ink,1.1);
    }
    body+=path(`M${x-r} 26h${2*r}`,ink,1.1)+line(x,16,'Ø '+num(D)+' мм',ink,'middle');
    // Dimension ticks for the winding, the plate and one side of the
    // centred rest allowance. Known and unknown heights never share a value.
    function dimension(x,t,b,color){
      return path(`M${x} ${t}V${b}m-3 0h6M${x-3} ${t}h6`,color,1.45);
    }
    body+=dimension(x+r-11,top,low,wire)+dimension(163,t,b,'#d7e6f4');
    if(margin>0)body+=dimension(x-r-9,Math.min(top,t),a,aqua);
    body+=label('Намотка',W,wire,30)+label('Фланец',H,steel,55);
    body+=path('M180 69H340','#cbd8e2')+label('Перекрытие',overlap,aqua,91)
      +label('Запас ±',margin,aqua,116);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 350 145" role="img" aria-label="Осевой разрез катушки в покое. Наружный диаметр каркаса ${num(D)}, намотка ${num(W)}, фланец ${num(H)}, перекрытие ${num(overlap)}, запас ${num(margin)} мм"><rect width="350" height="145" rx="9" fill="#f3f7fa"/><g font-family="Arial, sans-serif" font-weight="600" font-size="13">${body}</g></svg>`;
  }
  // Back of the moving assembly in the basket. Distances are local to the
  // end of the rim, axial positive towards the front plate of the motor.
  // Use measured winding overhang and former OD when present. Remaining
  // details are illustrative and do not enter the displacement or solver.
  const backFinish=p=>p.coneMaterial==='metal'?1:p.coneMaterial==='poly'?2:0;
  function voiceSection(p,L,R,M){
    const d=p.dims||{},r=p.diam/2;
    const rim=Math.max(0,d.rim||0),depth=L+rim;
    const piston=d.piston==='flat'||d.piston==='dome';
    const measured15=geometry15(p),flange=p.flange??d.f??0;
    const coneDepth=piston?0:d.coneDepth||(measured15?Math.max(0,measured15.h2-flange):Math.min(.39*r,.65*depth));
    const neckZ=clamp(0,L,coneDepth-rim);
    const q=coilData14(p.coil14);
    const fitted=q.diameter&&q.diameter<1.9*Math.min(M,R)&&q.diameter>(d.bore||0);
    const neck=clamp(.015*M,.91*Math.min(M,R),(d.neck||d.k||(fitted?q.diameter:.204*p.diam))/2);
    const cone=clamp(neck,R,(d.coneDia||1.488*R)/2);
    const rearRadius=coneDepth>0?neck+(cone-neck)*neckZ/coneDepth:cone;
    const span=L-neckZ,former=fitted?q.diameter/2:.978*neck;
    const wire=fitted?former:neck;
    const copper=Math.min(.966*M,wire+Math.min(1.75,wire*.067));
    const measured=q.start!==null&&(!d.e||Math.max(q.plate,q.end)<d.e)&&q.start>-span;
    const windZ=measured?L+Math.min(0,q.start)
      :L-Math.min(.48*span,Math.max(neck*.33,(d.e||0)*.155,p.xmax||0));
    const land=Math.min(2.4,.115*span),spiderZ=L-land;
    const envelope=z=>R+(M-R)*z/L;
    const size=Math.max(R,M),parts=[];
    // Piecewise linear sections in the radius/axis plane. Each surface normal
    // pair (axial, radial) comes from each segment's physical slope.
    function skin(material,z,r,z1,r1){
      const dz=z1-z,dr=r1-r,dist=Math.hypot(dz,dr);
      if(dist<1e-7)return;
      parts.push({material,z,r,z1,r1,ax:-dr/dist,rad:dz/dist});
    }
    function tube(material,z,z1,r){
      if(z1>z)skin(material,z,r,z1,r);
    }
    const coneSkin=backFinish(p);
    const band=Math.min(1.8,.055*span);
    if(measured15){
      // Both sides use the same revolved membrane. The voice renderer's
      // origin is the rear of the basket rim (not the gasket face). Clip
      // against the open part of the basket without stretching the cone.
      const points=profile15(p,measured15).nodes;
      const offset=flange+rim;
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        const x=a.radius*r,y=b.radius*r,z=a.z*r-offset,w=b.z*r-offset;
        if(!(y>x)||x>R||Math.max(z,w)<0||Math.min(z,w)>L)continue;
        let u=0,v=Math.min(1,(R-x)/(y-x));
        if(w!==z){
          const start=-z/(w-z),end=(L-z)/(w-z);
          u=Math.max(0,Math.min(start,end));v=Math.min(v,Math.max(start,end));
        }
        if(!(v>u))continue;
        const surface=b.part==='cap'?4:b.part==='cone'?coneSkin:0;
        skin(surface,z+(w-z)*v,x+(y-x)*v,z+(w-z)*u,x+(y-x)*u);
      }
    }else if(neckZ>0){
      const n=16;
      let z0=0,r0=rearRadius;
      for(let j=1;j<=n;j++){
        const s=j/n,z=neckZ*s,rad=rearRadius+(neck-rearRadius)*(s-.08*s*(1-s));
        skin(coneSkin,z0,r0,z,rad);z0=z;r0=rad;
      }
    }
    // Matte neck sleeve and bond. The winding remains inside the motor.
    tube(0,neckZ,spiderZ,former);
    tube(4,neckZ,neckZ+band,Math.max(neck,former)*1.043);
    skin(4,neckZ,neck,neckZ+band,former);
    const outer=.968*Math.min(M,envelope(spiderZ-land),envelope(spiderZ));
    const inner=former*1.022,edge=outer-Math.min(.055*outer,.18*Math.max(0,outer-inner));
    if(edge>inner&&span>1e-5){
      const waves=clamp(2,5,Math.round((edge-inner)/Math.max(3,.105*r)));
      const height=Math.min(.87*land,(edge-inner)/waves*.135);
      let z0=spiderZ,r0=inner;
      for(let j=1;j<=waves*8;j++){
        const f=j/(waves*8),radius=inner+f*(edge-inner);
        const z=spiderZ+height*Math.sin(tau*waves*f);
        skin(8,z0,r0,z,radius);z0=z;r0=radius;
      }
      tube(4,spiderZ-land,spiderZ+land,inner);
      skin(4,spiderZ,edge,spiderZ,outer);
      tube(0,spiderZ-land,L,outer);
    }
    return {parts,L,size,neck,neckZ,spiderZ,former,copper,windZ,measured,al:q.al};
  }
  // Diffuse RGB, specular strength. Material 8 is the fabric suspension.
  const insidePaint=[
    [42,46,54,9],[139,151,163,58],[38,54,66,21],[172,117,64,78],
    [36,29,25,24],[226,98,36,118],[12,14,18,3],[94,105,114,52],[182,120,42,18]
  ];
  function rasterVoice(section,img,depth,eye,unit,origin,up,across){
    const {parts}=section;
    const {data,width:W,height:H}=img;
    const side=Math.sqrt(Math.max(0,1-eye*eye));
    data.fill(0);depth.fill(-Infinity);
    // Each scanline intersects both sides of each turned surface. Compare
    // depth along the actual viewing ray, so the former and individual
    // suspension folds occlude one another correctly in either orientation.
    for(let row=0;row<H;row++){
      const v=(row+.5-H/2)/unit,t=Math.abs(v),base=row*W;
      for(const q of parts){
        let {r,r1,z,z1,material,ax,rad}=q;
        if(t>=r&&t>=r1)continue;
        if(r<t){z+=(z1-z)*(t-r)/(r1-r);r=t}
        if(r1<t){z1+=(z-z1)*(t-r1)/(r-r1);r1=t}
        const a=Math.sqrt(Math.max(0,r*r-v*v)),b=Math.sqrt(Math.max(0,r1*r1-v*v));
        const col=insidePaint[material];
        for(let face=1;face>=-1;face-=2){
          const u0=origin+unit*(side*z+eye*a*face);
          const u1=origin+unit*(side*z1+eye*b*face);
          const start=Math.max(0,Math.ceil(Math.min(u0,u1)-.5)),stop=Math.min(W,Math.ceil(Math.max(u0,u1)-.5));
          if(stop<=start)continue;
          const inv=1/(u1-u0),d0=side*a*face-eye*z,dd=side*(b-a)*face-eye*(z1-z);
          const radial=face*(a+b)/(r+r1),vertical=2*v/(r+r1);
          const along=ax*side+rad*radial*eye;
          const toward=-ax*eye+rad*radial*side;
          const facing=toward<0?-1:1;
          const light=facing*(up*along+across*rad*vertical+.54*toward);
          const lit=Math.max(0,light);
          const gloss=Math.max(0,Math.min(1,(light+Math.abs(toward))*.569));
          const g2=gloss*gloss,g4=g2*g2,g8=g4*g4;
          const spec=col[3]*(.18*g8+.82*g8*g8*g8);
          const diffuse=(material===0?.45:.36)+.74*lit;
          const red=diffuse*col[0]+spec,green=diffuse*col[1]+.94*spec,blue=diffuse*col[2]+.81*spec;
          for(let x=start;x<stop;x++){
            const l=(x+.5-u0)*inv,dist=d0+dd*l,index=base+x;
            if(dist<depth[index])continue;
            depth[index]=dist;
            const n=index*4;
            data[n]=red;data[n+1]=green;
            data[n+2]=blue;data[n+3]=255;
          }
        }
      }
    }
  }
  const voiceCache=new WeakMap();
  function voice(g,p,P,z0,z1,r0,r1,ca,sa,ce,se){
    const L=Math.abs(z1-z0),dir=z1<z0?-1:1;
    if(!(L>1e-5&&r0>0&&r1>0&&p.diam>0))return;
    const center=P(p.x,p.y,z0),end=P(p.x,p.y,z1);
    const dx=end[0]-center[0],dy=end[1]-center[1],dist=Math.hypot(dx,dy);
    const eye=clamp(-1,1,dir*ca*ce),side=Math.hypot(sa,ca*se);
    // Front-on, the baffle and piston completely hide the rear assembly.
    if(eye>0&&side<1e-7)return;
    const ux=dist>1e-6?dx/dist:1,uy=dist>1e-6?dy/dist:0;
    const scale=dist>1e-6?dist/(side*L):Math.abs(P(p.x+1,p.y,z0)[0]-center[0]);
    if(!(scale>0&&Number.isFinite(scale)))return;
    let group=voiceCache.get(g);
    if(!group){group={};voiceCache.set(g,group)}
    let entry=group[dir];
    if(!entry){
      const doc=g.canvas?.ownerDocument||(typeof document!=='undefined'?document:null);
      const canvas=doc?.createElement('canvas')||(typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(1,1):null);
      const ctx=canvas?.getContext('2d');
      if(!ctx||ctx===g)return;
      entry=group[dir]={canvas,ctx};
    }
    const {canvas,ctx}=entry,d=p.dims||{};
    const radius=Math.max(r0,r1);
    const length=L*side+2*radius*Math.abs(eye);
    const ratio=clamp(1,3,Math.abs(g.getTransform?.()?.a)||1);
    const unit=Math.min(scale*ratio*1.72,600/Math.max(2*radius,length));
    const pixels=n=>16*Math.ceil((unit*n+2)/16);
    const W=pixels(length),H=pixels(2*radius);
    const origin=(W-L*side*unit)/2;
    const key=[L,r0,r1,p.diam,p.xmax,backFinish(p),d.rim,d.coneDepth,d.coneDia,d.neck,d.k,d.e,d.piston,d.bore,
      p.coil14?.diameter,p.coil14?.winding,p.coil14?.plate,p.coil14?.material,
      p.flange,d.f,p.surround,key15(geometry15(p)),
      eye,Math.round(ux*1e5),Math.round(uy*1e5),W,H,Math.round(unit*1e5)].join(':');
    if(entry.key!==key){
      if(!entry.image||entry.image.width!==W||entry.image.height!==H){
        if(canvas.width!==W)canvas.width=W;
        if(canvas.height!==H)canvas.height=H;
        entry.image=ctx.createImageData(W,H);entry.depth=new Float32Array(W*H);
      }
      rasterVoice(voiceSection(p,L,r0,r1),entry.image,entry.depth,eye,unit,origin,
        -.46*ux-.705*uy,.46*uy-.705*ux);
      ctx.putImageData(entry.image,0,0);entry.key=key;
    }
    g.save();
    g.transform(ux,uy,-uy,ux,center[0],center[1]);
    g.imageSmoothingEnabled=true;
    const px=scale/unit;
    g.drawImage(canvas,-origin*px,-H*.5*px,W*px,H*px);
    g.restore();
  }
  // Axial cut through the centre of the motor. The same millimetre basis
  // as the basket is used, including the reversed driver of an isobaric pair.
  // Wire build, pole diameter and magnetic return path remain schematic.
  function section14(g,p,P,origin,sign,ca,sa,ce,se){
    const q=coilData14(p.coil14),d=p.dims;
    if(q.start===null||!d||!(d.g>d.e&&d.e>0&&d.d>0&&d.c>0))return false;
    const side=Math.hypot(sa,ca*se);
    if(!(side>.35))return false;
    const E=d.e,front=d.g-E,M=d.d/2,L=front-(d.rim||0);
    if(!(L>0))return false;
    const v=voiceSection(p,L,d.c/2,M*.92);
    const r=v.former,wire=v.copper,bore=Math.max(0,d.bore||0)/2;
    if(!v.measured||q.diameter&&Math.abs(q.diameter/2-r)>1e-6||bore>=r||wire>=M)return false;
    const at=z=>P(p.x,p.y,origin+sign*(front+z)),a=at(0),b=at(E);
    const dx=(b[0]-a[0])/E,dy=(b[1]-a[1])/E,unit=Math.hypot(dx,dy)/side;
    if(!Number.isFinite(unit)||unit*E*side<3)return false;
    const plate=q.plate,start=q.start,end=q.end,fit=Math.max(plate,end);
    const back=Math.max(.85*E,(fit+E)*.5);
    const wall=Math.min(.92,r*.035,(r-bore)*.28);
    const pole=r-wall-Math.min(1.6,.049*r,(r-bore)*.34);
    const lip=wire+Math.min(1.4,.046*r,.15*(M-wire));
    const edge=lip+.75*(M-lip),well=lip+.31*(edge-lip);
    const lead=Math.max(v.neckZ-L,Math.min(0,start)-3);
    const trail=end+Math.min(.86,(back-end)*.38);
    const px=1/unit;
    g.save();
    g.transform(dx,dy,-dy/side,dx/side,a[0],a[1]);
    function slab(z,z1,y,y1,c){
      if(z1>z&&y1>y){g.fillStyle=c;g.fillRect(z,y,z1-z,y1-y)}
    }
    function metal(z,z1,y,y1,base,light){
      slab(z,z1,y,y1,base);
      slab(z,z1,y,y+Math.min((y1-y)*.18,px),light);
      slab(z,Math.min(z+.7*px,z1),y,y1,light);
      // The fine diagonal cut marks are clipped to each block in local mm.
      const pitch=Math.max(4,5*px);
      g.beginPath();
      for(let j=z-y1+pitch;j<z1-y;j+=pitch){
        const lo=Math.max(y,z-j),hi=Math.min(y1,z1-j);
        if(hi>lo){g.moveTo(j+lo,lo);g.lineTo(j+hi,hi)}
      }
      g.strokeStyle='#101e325c';g.lineWidth=.85*px;g.stroke();
    }
    slab(0,E,-edge,edge,'#0e1720');
    slab(Math.min(0,start),0,-wire,wire,'#25313a');
    for(let i=0;i<2;i++){
      g.save();if(i)g.scale(1,-1);
      const steel='#7b909f',shine='#c5d5e0';
      metal(back,E,bore,edge,steel,shine);
      metal(0,back,bore,pole,'#657c8e',shine);
      metal(plate,back,well,edge,'#34414e','#697d8b');
      metal(0,plate,lip,edge,steel,shine);
      slab(lead,trail,r-wall,r,'#e5af67');
      const turns=clamp(1,72,Math.round(q.winding*Math.min(1.6,unit*side*.4)));
      const step=q.winding/turns;
      slab(start,end,r,wire,q.al?'#9eb1c8':'#e27931');
      for(let k=0;k<turns;k++){
        const z=start+k*step;
        slab(z,z+step*.18,r,wire,q.al?'#607385':'#833e19');
        slab(z+step*.2,z+step*.4,r,wire,q.al?'#eff4ff':'#ffce87');
      }
      // Teal marks only the common axial interval. A thinner extension
      // indicates the extra winding (overhung) or extra gap (underhung).
      const mid=(wire+lip)/2,s=Math.min(1.3*px,lip-wire);
      slab(Math.min(start,0),fit,mid-s*.21,mid+s*.21,'#74b9b8');
      slab(Math.max(start,0),Math.min(end,plate),wire,lip,'#4ef3de');
      g.restore();
    }
    g.restore();
    return true;
  }
  // A meridian in the axial plane that contains the screen-normal radius.
  // This is the same plane as the motor cut. The line weights are screen
  // overlays, not assumed material thicknesses. No line closes a missing
  // surround or suggests a measured junction under the dust cap.
  function section15(g,p,P,origin,sign,ca,sa,ce,se){
    const m=geometry15(p),side=Math.hypot(sa,ca*se);
    if(!m||side<=.35)return false;
    const q=profile15(p,m),r=p.diam/2,front=origin-sign*q.F*r;
    const a=P(p.x,p.y,front),b=P(p.x,p.y,front+sign*r);
    const dx=(b[0]-a[0])/r,dy=(b[1]-a[1])/r,unit=Math.hypot(dx,dy)/side;
    if(!(unit>0&&Number.isFinite(unit)))return false;
    const sections={cap:[],cone:[],roll:[],land:[]};
    for(const k of q.nodes)sections[k.part].push([k.z*r,k.radius*r]);
    const stroke=(pts,color,width)=>{
      if(!pts.length)return;
      g.beginPath();g.moveTo(...pts[0]);
      for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);
      g.strokeStyle=color;g.lineWidth=width/unit;g.stroke();
    };
    g.save();
    g.transform(dx,dy,-dy/side,dx/side,a[0],a[1]);
    g.lineJoin=g.lineCap='round';
    const colors={cap:'#ffe0a0',cone:'#68f2dc',roll:'#ffad63',land:'#bbcbd4'};
    for(let i=0;i<2;i++){
      g.save();if(i)g.scale(1,-1);
      for(const part of Object.values(sections))stroke(part,'#101d2acc',4.5);
      for(const [id,pts] of Object.entries(sections))stroke(pts,colors[id],2);
      const tick=Math.min(m.d1/16,3/unit);
      const datums=[[0,m.d1/2],[m.h1,m.d2/2],[m.h2,m.d3/2]];
      if(!i)datums.push([m.h3,0]);
      if(m.outer)datums.push([m.h1,m.outer/2]);
      for(const [z,y] of datums){
        const points=[[z,y-tick],[z,y+tick]];
        stroke(points,'#101d2ad9',3.5);stroke(points,'#fff9e9',1.4);
      }
      g.restore();
    }
    g.restore();
    return true;
  }
  const skins=[];
  function weave(g,cap,r){
    const kind=cap?9:8;
    let c=skins[kind];
    if(!c){
      c=skins[kind]=document.createElement('canvas');c.width=c.height=256;
      const ctx=c.getContext('2d'),im=ctx.createImageData(256,256),grain=texture(kind);
      for(let j=0;j<grain.length;j++){
        const d=grain[j],v=d>0?255:0;
        im.data.set([v,v,v,Math.min(160,Math.abs(d)*(d>0?1.36:6))],4*j)
      }
      ctx.putImageData(im,0,0)
    }
    const p=g.createPattern(c,'repeat'),m=r/(cap?414:344);
    p.setTransform(new DOMMatrix().scale(m));return p
  }
  return {create,profile,project,view,render,voice,voiceSection,coilData14,coilSvg,section14,section15,weave};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=RISCone9;

;
/* RIS Box · All coordinates are millimetres from the upper left of the front panel.
 * Orthographic camera: the same basis is inverted for direct manipulation.
 */
// Shared by the regular enclosure and folded-line views. World coordinates
// are x right, y down, z away from the baffle. Each brace is a rectangular
// prism swept along the supplied centreline, in its panel's inner plane.
const RISSceneSolids=(()=>{
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const add=(a,b,k)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  function braces(p,sep,eye,P,c,view){
    if(!Array.isArray(p.stiffeners)||!p.stiffeners.length)return [];
    const {w,h,d,t}=p;
    const frames={
      front:[[t,t,t-sep],X,Y,Z],
      back:[[t,t,d-t+sep],X,Y,[0,0,-1]],
      left:[[t-sep,t,t],Z,Y,X],
      right:[[w-t+sep,t,t],Z,Y,[-1,0,0]],
      top:[[t,t-sep,t],X,Z,Y],
      bottom:[[t,h-t+sep,t],X,Z,[0,-1,0]]
    };
    const pieces=[];
    for(const rib of p.stiffeners){
      if(!rib||!Object.hasOwn(frames,rib.face))continue;
      const {x1,y1,x2,y2,b,h:rise}=rib;
      const len=Math.hypot(x2-x1,y2-y1);
      if(!(len>.01&&b>0&&rise>0)||![x1,y1,x2,y2,b,rise].every(Number.isFinite))continue;
      const [o,u,v,n]=frames[rib.face],cx=(x2-x1)/len,cy=(y2-y1)/len;
      const U=u.map((q,i)=>cx*q+cy*v[i]),V=u.map((q,i)=>-cy*q+cx*v[i]);
      const origin=add(add(add(o,u,x1),v,y1),V,-b/2);
      const center=add(add(add(origin,U,len/2),V,b/2),n,rise/2);
      const axes=[U,V,n],sizes=[len,b,rise];
      const paint=()=>{
        // Only the three camera-facing sides can be visible on a convex rib.
        for(let i=0;i<3;i++){
          const cosine=dot(axes[i],eye);
          if(Math.abs(cosine)<.0008)continue;
          const sign=cosine>0?1:-1;
          const Q=sign>0?add(origin,axes[i],sizes[i]):origin;
          const j=i===0?1:0,k=i===2?1:2;
          const a=sizes[j],b=sizes[k];
          const O=P(...Q),B=P(...add(Q,axes[j],a)),C=P(...add(Q,axes[k],b));
          const bx=B[0]-O[0],by=B[1]-O[1],cx=C[0]-O[0],cy=C[1]-O[1];
          const light=Math.max(0,Math.min(1,.48+sign*dot(axes[i],[-.16,-.48,-.27])));
          const tint=1-(.24+.32*(1-light));
          const dark=view.material==='dark',mdf=view.material==='mdf';
          const color=(k)=>'rgb('+(dark?[140,161,173]:mdf?[221,164,101]:[255,191,110])
            .map(x=>Math.round(x*k)).join(',')+')';
          c.save();
          c.transform(bx/a,by/a,cx/b,cy/b,O[0],O[1]);
          const grad=c.createLinearGradient(0,0,.1*a,b);
          grad.addColorStop(0,color(tint+.2));grad.addColorStop(.8,color(tint+.04));
          grad.addColorStop(1,color(tint+.11));
          c.fillStyle=grad;c.fillRect(0,0,a,b);
          if(!mdf&&!dark){
            if(i===1){
              c.fillStyle='#88542524';
              for(let s=1;s<6;s++)c.fillRect(0,b*s/6,a,.55);
            }
            if(i!==1){
              c.fillStyle='#75391870';
              const edge=i===2?b:a,count=Math.min(9,Math.max(3,Math.floor(edge/2)));
              for(let s=1;s<count;s+=2){
                if(i===2)c.fillRect(0,edge*s/count,a,.78);else c.fillRect(edge*s/count,0,.78,b);
              }
            }
          }
          c.restore();
          c.beginPath();c.moveTo(...O);c.lineTo(...B);
          c.lineTo(B[0]+cx,B[1]+cy);c.lineTo(...C);c.closePath();
          c.strokeStyle=dark?'#182738':'#783f1a';c.lineWidth=.85;c.stroke();
          if(i===2){
            c.beginPath();c.moveTo(...O);c.lineTo(...B);
            c.strokeStyle=dark?'#e4f3fcab':'#fff4cabc';c.lineWidth=.7;c.stroke();
          }
        }
      };
      pieces.push({face:rib.face,depth:dot(center,eye),near:dot(n,eye)<0,paint});
    }
    return pieces.sort((a,b)=>a.depth-b.depth);
  }
  // Motor stack between the measured back surface G and G-E. The axial
  // proportions of the back plates and the basket hub remain schematic.
  function motor(p,ca,sa,se,shell,block){
    const D=p.dims;
    if(!D||!(D.d>0&&D.e>0&&D.g>0))return false;
    const {x,y}=p,rad=D.d/2,r=(D.a||p.diam)/2,depth=D.g;
    const start=Math.max(0,depth-D.e),cut=(D.c>0?D.c/2:r*.86);
    const rim=Math.max(0,Math.min(start,D.rim||0)),flange=Math.max(0,D.f||0);
    const ring=(a,b,ra,rb,color,open=false)=>()=>{
      if(b-a>.001)shell(x,y,a,b,ra,rb,color,open);
    };
    const steel=[211,10,14,39],magnet=p.magMaterial==='neo'?[208,13,39,55,'nickel']:[215,10,6,26];
    const stack=[
      ring(-flange,0,r,r,steel),
      ring(0,rim,cut,cut,[210,11,12,38]),
      ring(rim,start,cut,rad*.92,[210,12,10,44],true)
    ];
    const plate=(a,b,material)=>D.square?()=>block(x,y,a,b,rad,material):ring(a,b,rad,rad,material);
    const hp=p.coil14?.plate;
    const join=start+(hp>0&&hp<depth-start?hp:(depth-start)*.13);
    // Leave room for the centred winding when estimating the back iron.
    const bottom=start+(hp+p.coil14?.winding)/2;
    const inset=hp>0&&bottom>join&&bottom<depth?bottom:join;
    const back=Math.max(start+(depth-start)*.85,inset+(depth-inset)*.5);
    stack.push(plate(start,join,[23,68,25,42]),plate(join,back,magnet),plate(back,depth,steel));
    if(ca>=0)stack.reverse();
    stack.forEach(f=>f());
    return true;
  }
  function square(c,P,face,A,B,ca,sa,se,offset,p,x,y,z0,z1,r,m){
    const fill=l=>'hsl('+m[0]+','+m[1]+'%,'+(m[2]+l*m[3])+'%)';
    const point=(u,v,z)=>P(x+u,y+v,z-offset);
    const side=sa>=0?r:-r,top=se>=0?-r:r;
    const quad=(v,color)=>{
      c.beginPath();c.moveTo(...v[0]);
      for(let i=1;i<4;i++)c.lineTo(...v[i]);
      c.closePath();c.fillStyle=color;c.fill();c.strokeStyle='#1b2025';c.lineWidth=.75;c.stroke();
    };
    const plated=m[4]==='nickel';
    const finish=(l,sx,sy)=>{
      if(!plated)return fill(l);
      const a=point(sx,sy,z0),b=point(sx,sy,z1);
      const g=c.createLinearGradient(...a,...b);
      ['#647381','#d7e1eb','#f5fbff','#7a8995','#bcc8d0'].forEach((col,i)=>g.addColorStop(i/4,col));
      return g
    };
    quad([point(side,-r,z0),point(side,r,z0),point(side,r,z1),point(side,-r,z1)],finish(.45,side,0));
    quad([point(-r,top,z0),point(r,top,z0),point(r,top,z1),point(-r,top,z1)],finish(se>=0?.9:.2,0,top));
    face(x,y,(ca>=0?z0:z1)-offset,A,B,()=>{
      c.fillStyle=fill(.55);c.fillRect(-r,-r,2*r,2*r);
      c.strokeStyle='#20272a';c.lineWidth=1;c.strokeRect(-r,-r,2*r,2*r);
      if(p.dims.bore>0){
        c.beginPath();c.arc(0,0,p.dims.bore/2,0,Math.PI*2);c.fillStyle='#0c1317';c.fill();
        c.strokeStyle='#96a9b5';c.stroke();
      }
    });
  }
  // Depth increases into the cabinet. A driver's own z=0 is the underside
  // of its flange; its face is at -F. Mirror in the middle of the spacer.
  function mounting(p){
    const D=p.dims||{},r=p.diam/2;
    const F=Math.max(0,p.flange??D.f??0);
    const shift=p.mount==='rear'?p.t+F:p.mount==='flush'?F:0;
    const G=p.driverDepth>0?p.driverDepth:(p.depth>shift?p.depth-shift:D.g||0);
    const base=p.depth>0&&G>0?p.depth-G:shift,front=base-F;
    const paired=p.isobaric==='parallel'||p.isobaric==='series';
    const forward=paired&&['tandem','back'].includes(p.isoLayout22);
    const gap=Math.max(0,p.isoGap||0)+(forward?(p.isoLayout22==='back'?2:1)*G:0);
    const mate=front-gap-(forward?0:F),tip=mate-(forward?F:G);
    const cut=Math.min(r,(D.c||p.cut||Math.round(.88*p.diam))/2);
    const dims={...D,a:p.diam,b:D.b||+((p.diam+2*cut)/2).toFixed(2),c:2*cut,f:F,g:G,d:D.d||+(.56*2*cut).toFixed(1),e:D.e||+(.36*G).toFixed(1),
      rim:D.rim??G*.075,bore:D.bore??p.ventDia??0};
    dims.basket=D.basket||p.basket29||'stamped';
    if(p.contour29){
      const c=p.contour29;
      dims.square=false;dims.d=c.motor?.d??.56*Math.min(c.cut.w,c.cut.h);
      dims.e=c.motor?.e??.36*G;dims.holes=c.bolts.count
    }
    const m=dims.d/2,neck=mate-Math.max(0,G-dims.e);
    const bounds=[[0,r],[front,r]];
    if(forward)bounds.push([mate,r],[tip,r]);else if(paired)bounds.push([mate,r],[mate-Math.min(dims.rim,mate-neck),cut],[neck,m,dims.square],[tip,m,dims.square]);
    return {base,front,mate,tip,gap,paired,F,G,r,cut,m,dims,bounds};
  }
  // Orthographic orbit about a fixed 3D pivot. Fit once per envelope and
  // viewport, independent of rotation. Horizontal projection is bounded by
  // the XZ diagonal and vertical projection by the full spatial diagonal.
  function frame(p,sep,W,H,pad,assembly,horn,lid=false){
    let lo=[-sep,-sep,-sep],hi=[p.w+sep,p.h+sep,p.d+sep];
    const include=(z,r)=>{
      lo[0]=Math.min(lo[0],p.x-r);hi[0]=Math.max(hi[0],p.x+r);
      lo[1]=Math.min(lo[1],p.y-r);hi[1]=Math.max(hi[1],p.y+r);
      lo[2]=Math.min(lo[2],z);hi[2]=Math.max(hi[2],z);
    };
    if(horn){
      include(0,horn.r0);include(-horn.chamber,horn.r1);include(horn.end-sep,horn.r2*1.04);
    }else if(assembly?.paired){
      for(const [z,r] of assembly.bounds){
        if(!DW29.sidePair(p)){include(z-sep,r);continue}
        const x=DW29.key(p)==='left'?z-sep:p.w-z+sep;
        lo[0]=Math.min(lo[0],x);hi[0]=Math.max(hi[0],x);
        lo[1]=Math.min(lo[1],p.y-r);hi[1]=Math.max(hi[1],p.y+r);
        lo[2]=Math.min(lo[2],p.x-r);hi[2]=Math.max(hi[2],p.x+r)
      }
    }
    const u=Math.hypot(hi[0]-lo[0],hi[2]-lo[2]),v=Math.hypot(u,hi[1]-lo[1]);
    const gutter=lid?Math.min(52,W*.065):0,reserve=lid?Math.hypot(p.w,p.d):0;
    const base=Math.max(.001,Math.min((W-pad*2-gutter)/(u+reserve),(H-pad*1.78)/v));
    return {base,x:(lo[0]+hi[0]-p.w)/2,y:(lo[1]+hi[1]-p.h)/2,
      z:(lo[2]+hi[2]-p.d)/2,reserve,gutter};
  }
  function place(f,W,H,zoom,ca,sa,ce,se){
    const {x,y,z,reserve,gutter}=f,scale=zoom*f.base;
    return {scale,X:(W-gutter-reserve*scale)/2-scale*(ca*x+sa*z),
      Y:H/2-scale*(ce*y+se*(sa*x-ca*z))};
  }
  // Put the measurements on the silhouette opposite the external motor.
  function pairDims(p,sep,ca,sa,se,P,dimension){
    const {w,h,d}=p,x=sa*ca>=0?w:0,y=se*ca>=0?h:0,z=d+sep;
    if(Math.abs(ca)>.13)dimension(P(0,h-y,z),P(w,h-y,z),w);
    if(Math.abs(sa)>.13||Math.abs(se)>.75)
      dimension(P(x?x+sep:-sep,y,0),P(x?x+sep:-sep,y,d),d);
    dimension(P(x,0,z),P(x,h,z),h);
  }
  function hit(p,at){
    const a=mounting(p),inside=(z,r,square=false)=>{
      const [x,y]=at(z),u=x-p.x,v=y-p.y;
      if(p.contour29&&r===a.r)return Frame29.hit(p.contour29,u,v);
      return (square?Math.max(Math.abs(u),Math.abs(v)):Math.hypot(u,v))<=r;
    };
    if(inside(0,a.r)||inside(a.front,a.r))return true;
    if(!a.paired)return false;
    if(p.isoLayout22==="back"||p.isoLayout22==="tandem")return inside(a.tip,a.r)||inside(a.mate,a.r);
    const start=Math.max(0,a.G-a.dims.e);
    for(let i=0;i<=12;i++){
      const d=a.G*i/12;
      if(d<start){
        if(inside(a.mate-d,a.r+(a.m-a.r)*d/start))return true;
      }else if(inside(a.mate-d,a.m,a.dims.square))return true;
    }
    return false;
  }
  function assembly(p,a,g,P,A,B,ca,sa,ce,se,sep,hot,cut14=false){
    if(p.contour29)return FrameRender29.assembly(p,a,g,P,A,B,ca,sa,ce,se,sep,hot,cut14,motor);
    const {x,y}=p,{base,front,mate,tip,gap,paired,F,G,r,cut,dims:D}=a;
    const model={...p,dims:D},tau=2*Math.PI;
    const project=(x,y,z)=>P(x,y,z-sep);
    function face(x,y,z,A,B,fn){
      if(Math.abs(ca*ce)<.0005)return;
      g.save();g.transform(...A,...B,...project(x,y,z));fn();g.restore();
    }
    function disk(r,fill,edge,width=1){
      g.beginPath();g.arc(0,0,r,0,tau);
      if(fill){g.fillStyle=fill;g.fill()}
      if(edge){g.lineWidth=width;g.strokeStyle=edge;g.stroke()}
    }
    function shell(x,y,z0,z1,r0,r1,material,open=false){
      if(Math.abs(z0-z1)<1e-5)return;
      const ring=(z,r,b)=>project(x+r*Math.cos(b),y+r*Math.sin(b),z);
      const n=80,segments=[];
      const [h,s,l,span]=material;
      const reverse=ca*(z1-z0)<0;
      const cap=(z,radius)=>{
        face(x,y,z,A,B,()=>{
          const grad=g.createLinearGradient(0,-radius,0,radius);
          grad.addColorStop(0,'#556169');grad.addColorStop(1,'#1c222a');
          disk(radius,grad,'#15191f');
          if(z===base+G||paired&&z===tip){
            disk(radius*.88,null,'#8e9ba255',1.8);
            disk(radius*.66,null,'#10151a66',1.4);
            if(D.bore>0)disk(D.bore/2,'#090d10','#adb9c2',1.8);
          }
          if(paired&&z===mate){
            const holes=Math.max(0,Math.min(48,Math.round(D.holes??8)));
            for(let i=0;i<holes;i++){
              const b=tau*(i+.5)/holes,bolt=D.b>0?D.b/2:r*.935;
              g.save();g.translate(bolt*Math.cos(b),bolt*Math.sin(b));disk(r*.023,'#15191e','#939ca5');g.restore();
            }
          }
        });
      };
      if(open){
        return Chassis29.spokes(g,D,(u,v,z)=>project(x+u,y+v,z),()=>r0,r1,z0,z1,sa*ce,-se,
          ()=>RISCone9.voice(g,model,project,z0,z1,r0,r1,ca,sa,ce,se))
      }
      cap(reverse?z0:z1,reverse?r0:r1);
      for(let i=0;i<n;i++){
        const b=tau*i/n,c=b+tau/n,u=Math.cos((b+c)/2),v=Math.sin((b+c)/2);
        const lum=l+span*(.5-.25*u-.4*v);
        const color=Chassis29.surface(material,u,v,sa*ce,-se,'hsl('+h+','+s+'%,'+lum+'%)');
        segments.push([u*sa*ce-v*se,[ring(z0,r0,b),ring(z0,r0,c),ring(z1,r1,c),ring(z1,r1,b)],color]);
      }
      segments.sort((a,b)=>a[0]-b[0]);
      for(const [,pts,color] of segments){
        g.beginPath();g.moveTo(...pts[0]);
        for(let i=1;i<4;i++)g.lineTo(...pts[i]);
        g.closePath();g.fillStyle=g.strokeStyle=color;g.lineWidth=.72;g.fill();g.stroke();
      }
      cap(reverse?z1:z0,reverse?r1:r0);
    }
    function basket(origin,sign){
      const z=local=>origin+sign*local;
      const layer=(u,v,a,b,...args)=>shell(u,v,z(a),z(b),...args);
      const block=(u,v,a,b,r,m)=>{
        const rear=ca*sign<0&&b===G;
        const material=m[0]===23?[23,55,18,35]:m;
        square(g,project,face,A,B,ca*sign,sa,se,0,rear?model:{dims:{}},u,v,z(a),z(b),r,material);
      };
      motor(model,ca*sign,sa,se,layer,block);
      if(cut14&&typeof RISCone9!=='undefined'&&model.profile15)
        RISCone9.section15?.(g,model,project,origin,sign,ca,sa,ce,se);
    }
    const inside=()=>{if(!paired||p.isoLayout22!=='back')basket(base,1)};
    const outside=paint=>{
      const flange=()=>shell(x,y,front,Math.min(base,0),r,r,[210,12,9,38]);
      if(paired){
        if(p.isoLayout22==='tandem'||p.isoLayout22==='back'){
          const forward=()=>{shell(x,y,tip,mate,r,r,[210,12,9,38]);if(ca>0)face(x,y,tip,A,B,paint)};
          const housing=()=>{
           if(cut14){
            if(p.isoLayout22==='back')basket(front,-1);
            basket(mate,1);
            g.save();g.globalAlpha*=.18;
           }
           shell(x,y,mate,front,r,r,[32,65,28,47]);
           if(cut14)g.restore()
          };
          if(ca>=0){flange();housing();forward()}else{forward();housing();flange()}
          if(hot)face(x,y,tip,A,B,()=>disk(r,null,'#ff8b38',3.3));
          return
        }
        const spacer=()=>{
          if(gap>0)shell(x,y,front-gap,front,r,r,[32,65,28,47]);
        };
        if(ca>=0){if(front<0)flange();spacer();basket(mate,-1)}
        else{basket(mate,-1);spacer();if(front<0)flange()}
        if(hot)face(x,y,mate,A,B,()=>disk(r,null,'#ff8b38',3.3));
      }else if(front>.001){
        // A rear-mounted driver sits behind the full baffle thickness.
        if(ca<=0)return;
        g.save();
        face(x,y,0,A,B,()=>disk(cut,'#201915','#594636',2.2));
        if(ca*ce>.0005){
          g.beginPath();
          for(let i=0;i<96;i++){
            const angle=tau*i/96,q=project(x+cut*Math.cos(angle),y+cut*Math.sin(angle),0);
            i?g.lineTo(...q):g.moveTo(...q);
          }
          g.closePath();g.clip();
          face(x,y,front,A,B,()=>{disk(cut,'#171b1e');g.clip();paint()});
        }
        g.restore();
        face(x,y,0,A,B,()=>disk(cut,null,hot?'#ff8b38':'#a17c50',hot?3.5:1.6));
      }else{
        if(front<0)flange();
        if(ca>0)face(x,y,front,A,B,paint);
      }
    };
    return {inside,outside};
  }
  // Pixel deltas are projected on the outward normal of the picked face.
  // Keep the opposite face stationary, even when the model clamps a size.
  function boxValue(item,dx,dy){
    const [u,v]=item.vector,mm=(dx*u+dy*v)/(u*u+v*v);
    return Math.abs(mm)<.5?item.size:Math.round(item.size+mm);
  }
  function boxFrame(item,p){
    const {X,Y,scale}=item.frozen,[u,v]=item.vector;
    const delta=(p[item.axis]-item.size)/2;
    return {X:X+u*delta,Y:Y+v*delta,scale};
  }
  function boxHandles(p,P,g,scale,sep,W,H,active,show){
    const axes=['w','h','d'],names=['Ширина','Высота','Глубина'];
    const lengths=axes.map(k=>p[k]),middle=lengths.map(n=>n/2);
    const handles=[],normals=[];
    const shape=globalThis.irisShape29,profile=shape?.active(p)?shape.outline(p,P):[];
    const center=profile.length>2?[0,1].map(k=>profile.reduce((s,v)=>s+v[k],0)/profile.length):P(...middle);
    const datum=P(...middle);
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
    const add=(a,b,n)=>[a[0]+b[0]*n,a[1]+b[1]*n];
    const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    const vectors=axes.map((_,i)=>{
      const q=middle.slice();q[i]+=lengths[i];
      return sub(P(...q),datum).map(n=>n/lengths[i]);
    });
    // The projected silhouette is bounded by the pairs of lines parallel
    // to the three projected axes. Intersect each handle ray with that hull.
    if(profile.length>2)for(let i=0;i<profile.length;i++){
      const a=profile[i],[x,y]=sub(profile[(i+1)%profile.length],a);
      const l=Math.hypot(x,y);if(l<1e-7)continue;
      const n=[y/l,-x/l];normals.push({n,extent:dot(sub(a,center),n)})
    }else for(const [x,y] of vectors){
      const size=Math.hypot(x,y);
      if(size<1e-6)continue;
      const n=[-y/size,x/size];
      const extent=vectors.reduce((r,v,j)=>r+Math.abs(dot(v,n))*(middle[j]+sep),0);
      normals.push({n,extent});
    }
    const compact=W<430||H<280,radius=compact?10:12;
    for(let i=0;i<3;i++)for(const negative of [true,false]){
      const axis=axes[i],sign=negative?-1:1,vector=vectors[i].map(v=>sign*v);
      const norm=Math.hypot(...vector);
      if(norm<scale*.13)continue; // view normal to the panel
      const unit=vector.map(v=>v/norm),perp=[-unit[1],unit[0]];
      let distance=Infinity;
      for(const {n,extent} of normals){
        const d=profile.length?dot(unit,n):Math.abs(dot(unit,n));
        if(d>1e-6)distance=Math.min(distance,extent/d);
      }
      const root=profile.length?add(center,unit,distance):add(center,vector,middle[i]+sep);
      const edge=add(center,unit,distance);
      const bound=([x,y])=>[clamp(x,radius+3,W-radius-3),clamp(y,radius+3,H-radius-3)];
      const raw=add(edge,unit,compact?17:21);
      let point=bound(raw);
      const clashes=q=>handles.some(h=>Math.hypot(...sub(h.point,q))<2*radius+6);
      if(clashes(point))for(const d of [1,-1,2,-2,3,-3]){
        point=bound(add(raw,perp,d*(radius*2+8)));
        if(!clashes(point))break;
      }
      const corners=profile.length?profile:[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>{
        const q=middle.slice();q[i]=negative?-sep:lengths[i]+sep;
        q[(i+1)%3]=lengths[(i+1)%3]*u;q[(i+2)%3]=lengths[(i+2)%3]*v;
        return P(...q);
      });
      const angle=Math.atan2(unit[1],unit[0]);
      const cursor=['ew','nwse','ns','nesw'][(Math.round(angle*4/Math.PI)+4)%4]+'-resize';
      handles.push({key:'box:'+axis+(negative?'-':'+'),type:'box',axis,negative,point,cursor,
        vector,unit,size:lengths[i],name:names[i],angle,root,edge,corners});
    }
    const hot=handles.find(h=>h.key===active);
    function pick(q){
      let nearest=null,best=radius+6;
      for(const h of handles){
        if(!show&&h!==hot)continue;
        const dist=Math.hypot(...sub(q,h.point));
        if(dist<best){best=dist;nearest=h}
      }
      if(nearest)return nearest;
      if(!show&&sep>0)return null;
      const local=sub(q,center),threshold=show?8:4;
      let gap=Infinity,normal;
      for(const {n,extent} of normals){
        const d=dot(local,n),t=extent-(profile.length?d:Math.abs(d));
        if(t < -threshold)return null;
        if(t<gap){gap=t;normal=profile.length||d>=0?n:n.map(v=>-v)}
      }
      if(gap>threshold)return null;
      let score=0;
      for(const h of handles){
        const s=dot(h.vector,normal);
        if(s>score){score=s;nearest=h}
      }
      return nearest;
    }
    if(!show&&!hot)return {pick,handles};
    g.save();
    g.lineJoin='round';g.lineCap='round';
    const line=(points,color,width,closed=false)=>{
      g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
      if(closed)g.closePath();
      g.lineWidth=width;g.strokeStyle=color;g.stroke();
    };
    if(hot){
      line(hot.corners,'#f57829',2.4,true);
      if(!profile.length){g.fillStyle='#ff82282e';g.fill()}
      g.setLineDash([4,4]);
      line([hot.root,hot.point],'#de5713',2);g.setLineDash([]);
    }
    for(const h of handles){
      if(!show&&h!==hot)continue;
      const color=h===hot?'#c9490b':'#096e74';
      line([h.edge,h.point],'#ffffffe6',4);
      line([h.edge,h.point],color,2);
      g.save();g.translate(...h.point);g.rotate(h.angle);
      g.beginPath();g.arc(0,0,radius+(h===hot?1.5:0),0,Math.PI*2);
      g.fillStyle=color;g.fill();g.strokeStyle='#fff';g.lineWidth=1.8;g.stroke();
      const a=radius*.53,b=radius*.27;
      line([[-a,0],[a,0]],'#fff',1.65);
      for(const s of [-1,1])line([[s*(a-b),-b],[s*a,0],[s*(a-b),b]],'#fff',1.65);
      g.restore();
    }
    if(hot){
      const label=hot.name+'  '+Number(hot.size.toFixed(2)).toLocaleString('ru-RU')+' мм';
      g.font='600 12px "Segoe UI", Arial, sans-serif';
      g.textBaseline='middle';g.textAlign='center';
      const w=Math.min(W-8,Math.ceil(g.measureText(label).width)+22);
      const [x,y]=hot.point,cx=clamp(x,w/2+4,W-w/2-4),cy=clamp(y<54?y+34:y-34,17,H-17);
      g.beginPath();g.roundRect(cx-w/2,cy-13,w,26,6);
      g.fillStyle='#142d39f5';g.fill();g.strokeStyle='#ffffffcf';g.lineWidth=1;g.stroke();
      g.fillStyle='#fff';g.fillText(label,cx,cy,w-8);
    }
    g.restore();
    return {pick,handles};
  }
  // A floor port shares three cabinet walls. In a bent port the shelf
  // ends one clear duct height before the inner rear wall. The return
  // stands on that shelf. Centreline runs sum to d + up, including fascia.
  function elbow(p){
    if(!(p.vent&&p.slot&&p.floor&&p.bend))return null;
    const {w,h,d,t,sh,pl}=p,end=d-t-sh,up=Math.max(0,pl-d);
    if(!(w>2*t&&h>2*t+sh&&end>t&&sh>0&&Number.isFinite(up)))return null;
    const top=h-2*t-sh,exit=top-up,axis=d-t-sh/2;
    const shelf=[t,top,t,w-2*t,t,end-t],upright=[t,exit,end-t,w-2*t,up,t];
    return {end,up,exit,shelf,upright,anchor:[w/2,exit,end-t/2],
      path:[[w/2,h-t-sh/2,0],[w/2,h-t-sh/2,axis],[w/2,exit,axis]]};
  }
  // A bevel is a clipped rectangular board extruded along one long edge.
  // Local u points into the wood, v from the mouth into the channel.
  function portDetail(p,bend,b){
    if(!p.vent||!p.slot)return null;
    const {w,h,t,pl,floor,sh}=p,sw=floor?w-2*t:p.sw;
    const left=floor?t:p.px-sw/2,top=floor?h-t-sh:p.py-sh/2;
    const tall=!floor&&(!!p.side22||sh>sw),length=tall?sh:sw;
    const outer=Math.max(0,Math.min(t-1,b?.bevelOuter??p.bevelOuter??0));
    const inner=Math.max(0,Math.min(t-1,(bend?bend.up:pl-t)-1,b?.bevelInner??p.bevelInner??0));
    const ribUp=!!(bend&&p.rib&&p.ribDir!=='h'&&(b?.ribUp??p.ribUp));
    const lips=[],xs=b?.ribCount&&Number.isFinite(b.ribX)?[b.ribX,b.ribX2]:[p.ribX,p.ribX2];
    const cross=p.rib&&p.ribH>0&&p.ribT>0&&tall===(p.ribDir==='h');
    // Keep an uncut land on both lips across the full width of every
    // transverse rib, even if its tip stops short of the opposite wall.
    const segments=inside=>{
      const cuts=[];
      let s=0;
      const provided=inside?b?.lipSegmentsInner:b?.lipSegmentsOuter;
      if(Array.isArray(provided)&&b.valid){
        const start=tall?top:left;
        for(const {from,to} of provided){
          const lo=Math.max(s,from-start),hi=Math.min(length,to-start);
          if(hi<=lo)continue;
          if(lo-s>1e-8)cuts.push({lo:s,hi:lo,flat:true});
          cuts.push({lo,hi,flat:false});s=hi;
        }
        if(length-s>1e-8)cuts.push({lo:s,hi:length,flat:true});
        return cuts;
      }
      if(cross&&(!inside||!bend||ribUp)){
        const start=tall?top:left;
        for(const x of xs.slice(0,p.ribCount===2?2:1).filter(Number.isFinite).sort((a,b)=>a-b)){
          const from=Math.max(s,x-start-p.ribT/2),to=Math.min(length,x-start+p.ribT/2);
          if(to<=from)continue;
          if(from>s)cuts.push({lo:s,hi:from,flat:false});
          cuts.push({lo:from,hi:to,flat:true});s=to;
        }
      }
      if(s<length)cuts.push({lo:s,hi:length,flat:false});
      return cuts;
    };
    for(const inside of [false,true]){
      const upright=inside&&!!bend;
      const run=inside?(upright?bend.up:pl-t):t;
      const size=Math.min(run,inside?inner:outer);
      if(!(size>0)&&!p.edgeEdit&&!p.indicate17)continue;
      const spans=segments(inside),radius=(inside?p.edgeInner:p.edgeOuter)==='radius';
      const curve=a=>radius?[size*(1-Math.sin(a)),size*(1-Math.cos(a))]:
        [size*(1-2*a/Math.PI),size*2*a/Math.PI];
      for(const far of floor&&inside?[false]:p.side22&&inside?[p.side22==='left']:[false,true]){
        const sign=far?1:-1,z=inside?pl:0;
        const origin=upright?[left,bend.exit,bend.end]:tall?[left+(far?sw:0),top,z]:[left,top+(far?sh:0),z];
        const along=tall?[0,1,0]:[1,0,0];
        const u=upright?[0,0,-1]:tall?[sign,0,0]:[0,sign,0];
        const v=upright?[0,1,0]:[0,0,inside?-1:1];
        const point=(s,a,r)=>origin.map((n,k)=>n+s*along[k]+a*u[k]+r*v[k]);
        const profile=[[size,0],[t,0],[t,run],[0,run],[0,size]];
        const key=inside?'bevelInner':'bevelOuter';
        const area=inside?b?.mouthInner:b?.mouthOuter;
        lips.push({key,inside,upright,far,origin,along,u,v,size,length,run,point,profile,area,spans,radius,curve});
      }
    }
    const returns=[];
    if(ribUp&&p.ribH>0&&p.ribT>0){
      const H=Math.min(sh,p.ribH),T=p.ribT;
      for(const x of xs.slice(0,p.ribCount===2?2:1)){
        if(Number.isFinite(x))returns.push([x-T/2,bend.exit,bend.end,T,bend.up+t+H,H]);
      }
    }
    return {outer,inner,tall,lips,returns,ribUp};
  }
  return {braces,motor,square,mounting,frame,place,assembly,hit,pairDims,boxHandles,boxValue,boxFrame,elbow,portDetail};
})();
// The shaped enclosure has its own air boundary. A vertical section is
// indexed by [Z,Y], a plan by [X,Z]. Rounded models use the same inner mesh
// as the volume / wave solver, including the flat mounting cut.
const foamShape29=(()=>{
 const sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
 const walls=[['left','right'],['top','bottom'],['front','back']];
 function region(n){
  const k=[0,1,2].reduce((i,j)=>Math.abs(n[i])>Math.abs(n[j])?i:j);
  return walls[k][+(n[k]>0)]
 }
 function shell(a,q){
  if(a.liningShell)return a.liningShell;
  const {t,w,h}=q,{m,sec,W,H,D}=a,faces=[];
  const add=(pts,n,wall=region(n))=>faces.push({pts,n,wall});
  if(a.cells){
   for(const f of a.cells){
    // The six lining regions are independent of the cut-list identifiers.
    // A tetrahedron has two oblique flanks meeting along its rear edge.
    const side=f.key?.startsWith('face-')||a.kind==='tetra'&&f.key==='back';
    const id=side&&Math.abs(f.n[0])>1e-8?(f.n[0]<0?'left':'right'):order.includes(f.key)?f.key:region(f.n);
    add(f.under,f.n,id)
   }
  }else if(sec){
   const {plan,inner,front,rear,norm}=sec,M=plan?h:w;
   const at=plan?((x,[u,v])=>[u,x,v]):((x,[u,v])=>[x,v,u]);
   const lo=inner.map(v=>at(t,v)),hi=inner.map(v=>at(M-t,v));
   add(lo,plan?[0,-1,0]:[-1,0,0]);add(hi,plan?[0,1,0]:[1,0,0]);
   norm.forEach(([u,v],i)=>{
    const j=(i+1)%inner.length,n=plan?[u,0,v]:[0,v,u];
    const id=i===front?'front':i===rear||(!plan&&u>1e-8)?'back':region(n);
    add([lo[i],hi[i],hi[j],lo[j]],n,id)
   })
  }else{
   const [sx,sy,sz]=m.span;
   const verts=m.v.map(([x,y,z])=>[t+W*x/sx,t+H*(1-y/sy),t+D*z/sz]);
   let signed=0;
   for(const [i,j,k] of m.f){
    const u=verts[i],v=verts[j],w=verts[k],n=cross(sub(v,u),sub(w,u)),mag=Math.hypot(...n);
    if(mag<1e-9)continue;
    signed+=dot(u,n);
    add([u,v,w],n.map(x=>x/mag))
   }
   for(const f of faces){
    if(signed<0)f.n=f.n.map(x=>-x);
    const [x,y,z]=f.n;
    // On a cut shell the front is the actual flat board.
    f.wall=region(m.pad&&z<0&&!f.pts.every(p=>Math.abs(p[2]-t)<1e-6)?[x,y,0]:f.n)
   }
  }
  return a.liningShell=faces
 }
 // The clearance boxes are defined along the actual mounting axes. Transform
 // their six half spaces, not their axis-aligned bounding boxes.
 function obstacles(q){
  const api=globalThis.irisShape29,driver=api.mount(q),pipe=api.mount(q,true);
  const number=(q.ventDia>0?2:1)*Drivers29.count(q);
  return foamCuts20(q).map((b,j)=>{
   const mount=j<number?driver:j===number&&q.vent?pipe:null;
   const basis=mount?[mount.u,mount.v,mount.n]:[[1,0,0],[0,1,0],[0,0,1]];
   const ctr=b.slice(0,3).map((x,i)=>(x+b[i+3])/2),p=mount?mount.point(...ctr):ctr;
   return basis.flatMap((v,i)=>{
    const r=(b[i+3]-b[i])/2,c=dot(v,p);
    return [[v,c+r],[v.map(x=>-x),r-c]]
   })
  })
 }
 function split(pts,n,h){
  const pos=[],neg=[];
  let a=pts.at(-1),s=dot(n,a)-h;
  for(const b of pts){
   const t=dot(n,b)-h;
   if(s*t<0){
    const c=a.map((x,i)=>x+(b[i]-x)*s/(s-t));
    pos.push(c);neg.push(c)
   }
   (t>0?pos:neg).push(b);a=b;s=t
  }
  return [pos,neg]
 }
 function outside(pts,planes){
  if(planes.some(([n,h])=>pts.every(v=>dot(n,v)>h+1e-7)))return [pts];
  const out=[];
  for(const [n,h] of planes){
   const [p,r]=split(pts,n,h+1e-7);
   if(p.length>=3)out.push(p);
   if(r.length<3)break;
   pts=r
  }
  return out
 }
 const order=['back','front','top','bottom','left','right'];
 function area(pts){
  let sum=0;
  for(let i=2;i<pts.length;i++)sum+=Math.hypot(...cross(sub(pts[i-1],pts[0]),sub(pts[i],pts[0])));
  return sum/2e6
 }
 function prepare(q,a,cloud=false){
  const layers=q.foam20||{},cuts=obstacles(q),level=cloud?+q.fill:0;
  const key=JSON.stringify([cuts,layers,level,q.shape29.rear]),slot=cloud?'looseProfile':'liningProfile';
  if(a[slot]?.key===key)return a[slot];
  const base=shell(a,q),faces={},slabs=[],parts=[];
  const flat=!!a.sec||globalThis.irisShape29.planar29(q);
  const span=[a.W,a.H,a.D];
  for(let i=0;i<3;i++){
   const [lo,hi]=walls[i];
   if((layers[lo]?.mm||0)+(layers[hi]?.mm||0)>=span[i])throw Error('Оклейка перекрывает короб. Уменьшите толщину слоя.')
  }
  const minimum=[q.shape29.rear?'front':'back','left','top'];
  const depth=Math.min(level===2?14:30,Math.min(...span)/4);
  const placed=new Map();
  if(cloud)for(const f of base)if(layers[f.wall])placed.set(f,layers[f.wall].mm);
  let volume=0,solid=0,pores=0,total=0;
  for(const wall of order){
   const coating=layers[wall],mm=coating?.mm||(level===3||level===2&&minimum.includes(wall)?depth:0);
   if(!mm&&level!==4)continue;
   let A=0;
   for(const f of base){
    if(f.wall!==wall)continue;
    const {n}=f;
    let pts=f.pts;
    if(flat&&mm){
     // Both edges of the sheet must remain inside every other plane.
     // Keep only full thickness pieces, in the same order as the straight box.
     for(const g of base){
      if(f===g)continue;
      const prior=coating?(order.indexOf(g.wall)<order.indexOf(wall)?layers[g.wall]?.mm:0):placed.get(g);
      const limit=dot(g.pts[0],g.n)-(prior||0)+Math.min(0,dot(n,g.n)*mm);
      pts=split(pts,g.n,limit+1e-8)[1];
      if(pts.length<3)break
     }
     if(pts.length<3)continue;
     placed.set(f,mm)
    }
    let pieces=[pts];
    for(const cut of cuts){
     const through=mm?cut.map(([v,h])=>[v,h+Math.max(0,dot(v,n)*mm)]):cut;
     pieces=pieces.flatMap(p=>outside(p,through))
    }
    for(const piece of pieces){
     const add=pts=>parts.push({pts,n,wall,foam:!!coating});
     add(piece);
     if(flat&&mm){
      const offset=piece.map(p=>p.map((x,i)=>x-mm*n[i]));
      add(offset);
      for(let i=0;i<piece.length;i++){
       const j=(i+1)%piece.length;
       add([piece[i],piece[j],offset[j],offset[i]])
      }
     }
     if(!coating)continue;
     let value=area(piece);
     if(!flat){
      // A triangle and the cavity centre define a pyramid. Integrate its
      // taper over the layer; the equivalent area is volume / thickness.
      const centre=span.map(x=>q.t+x/2),h=dot(n,sub(piece[0],centre));
      if(h>0){
       const r=Math.min(1,mm/h);
       value*=Math.min(1,h/mm)*(1-r+r*r/3)
      }
     }
     A+=value
    }
   }
   if(!coating)continue;
   const phi=coating.phi/100,V=A*mm;
   faces[wall]=A;total+=A;volume+=V;solid+=V*(1-phi);pores+=V*phi;
   if(A>0)slabs.push({a:A,l:mm*.001,phi,sigma:coating.sigma})
  }
  if(volume>=a.L)throw Error('Оклейка перекрывает внутреннюю полость.');
  // Only compact acoustic quantities cross the worker boundary.
  return a[slot]={key,parts,layout:{faces,slabs,solid,area:total,volume,pores}}
 }
 function layout(q){
  const a=globalThis.irisShape29.calc(q);
  if(!a)throw Error('Проверьте габариты полости.');
  return prepare(q,a).layout
 }
 // One path per material and orientation. Merging neighbouring triangles
 // before applying transparency avoids white lines on a round surface.
 function paint(q,g,P,view,pat){
  const a=globalThis.irisShape29.calc(q);if(!a)return;
  const level=+q.fill,groups=new Map();
  let pieces;
  try{pieces=prepare(q,a,true).parts}catch{return}
  for(const {pts,n,wall,foam} of pieces){
   const near=dot(n,view)>0,side=wall==='left'||wall==='right'?2:wall==='back'||wall==='front'?1:0;
   const key=6*near+3*foam+side;
   if(!groups.has(key))groups.set(key,{near,side,foam,path:new Path2D()});
   const {path}=groups.get(key),v=pts.map(p=>P(...p));
   if(v.reduce((sum,[x,y],i)=>{const [w,h]=v[(i+1)%v.length];return sum+x*h-y*w},0)<0)v.reverse();
   path.moveTo(...v[0]);
   for(let j=1;j<v.length;j++)path.lineTo(...v[j]);
   path.closePath()
  }
  g.save();
  if(a.cells){
   // Only convex intersections of planes reach this branch. Faces in the
   // assembled solid no longer share indices with the original smooth mesh.
   const mask=new Path2D(),points=a.cells.flatMap(f=>f.under.map(pt=>P(...pt)));
   for(const v of globalThis.irisShape29.hull(points))mask.lineTo(...v);
   mask.closePath();
   g.clip(mask)
  }else if(!a.sec){
   // The preview scales the outer mesh independently on the three axes.
   // Protect sharp tips and shallow flares even at extreme aspect ratios.
   const mask=new Path2D(),v=globalThis.irisShape29.model(q).verts.map(p=>P(...p));
   for(const [i,j,k] of a.m.f){
    const [x,y]=v[i],[u,r]=v[j],[w,h]=v[k];
    if((u-x)*(h-y)<=(w-x)*(r-y))continue;
    mask.moveTo(x,y);mask.lineTo(u,r);mask.lineTo(w,h);mask.closePath()
   }
   g.clip(mask)
  }
  for(const [,group] of [...groups].sort(([x],[y])=>x-y)){
   const {near,side,foam,path}=group;
   g.globalAlpha=foam?(near?.50:.89):level===4?(near?.56:.66):level===3?(near?.3:.56):(near?.26:.48);
   g.fillStyle=pat[+foam];g.fill(path);
   g.globalAlpha*=[.06,.17,.34][side];g.fillStyle=foam?'#0f3f53':'#325975';g.fill(path)
  }
  g.restore()
 }
 return {paint,layout,shell}
})();
function foamTiles20(g){
 if(!foamPaint20.tiles){
  const make=foam=>{
   const c=document.createElement('canvas');c.width=c.height=120;
   const a=c.getContext('2d');let seed=1752;
   function rnd(){return ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)/16777216}
   a.fillStyle=foam?'#388e94':'#ccdeeb';a.fillRect(0,0,120,120);
   if(foam)for(let i=0;i<980;i++){
    a.fillStyle=i%2?'#0c4c58ad':'#87d8caba';a.beginPath();a.arc(120*rnd(),120*rnd(),.35+rnd()*1.27,0,Math.PI*2);a.fill()
   }else for(let i=0;i<930;i++){
    const x=rnd()*150-15,y=rnd()*150-15;
    a.strokeStyle=i%3?'#ffffffba':'#769ab37d';a.beginPath();a.moveTo(x,y);
    a.bezierCurveTo(x-15+rnd()*32,y-17+rnd()*36,x+rnd()*29-14,y+rnd()*31-17,x+rnd()*30-14,y+rnd()*29-16);
    a.lineWidth=.25+rnd()*1.2;a.stroke()
   }
   return c
  };
  foamPaint20.tiles=[make(false),make(true)]
 }
 return foamPaint20.tiles.map(v=>g.createPattern(v,'repeat'));
}
// Orthographic cross-section. Clip against actual material pads and keep
// the channel, basket, cooling path and structural members free of fibres.
function foamPaint20(q,g,P,scale,sa,se,ca,ce,sep){
 if(q.fold||q.horn||(!q.foam20&&!(+q.fill>1)))return;
 if(globalThis.irisShape29?.active(q))return foamShape29.paint(q,g,P,[sa*ce,-se,-ca*ce],foamTiles20(g));
 const {t,w,h,d}=q;
 let mat;
 try{mat=foamGeometry20(q)}catch{return}
 const level=+q.fill,paints=[],norm={front:[0,0,-1],back:[0,0,1],left:[-1,0,0],right:[1,0,0],top:[0,-1,0],bottom:[0,1,0]};
 const view=[sa*ce,-se,-ca*ce],dot=x=>x[0]*view[0]+x[1]*view[1]+x[2]*view[2];
 function slab(box,wall,foam){
  const n=norm[wall],shift=n.map(a=>a*sep),p=box.slice(0,3).map((lo,i)=>(lo+box[i+3])/2+shift[i]);
  paints.push({z:dot(p),box,n,shift,foam})
 }
 for(const v of mat?.parts||[])slab(v.box,v.wall,true);
 if(level>1){
  const cuts=(mat?.parts||[]).map(v=>v.box);
  if(level===4){
   let cells=[[t,t,t,w-t,h-t,d-t]];
   for(const c of [...foamCuts20(q),...cuts]){
    if(c[3]<=c[0]||c[4]<=c[1]||c[5]<=c[2])continue;
    cells=cells.flatMap(a=>foamDiff20(a,c));if(cells.length>2400)break
   }
   for(const box of cells)slab(box,'back',false)
  }else{
   const layer={mm:Math.min(level===2?14:30,(Math.min(w,h,d)-2*t)/4),phi:99,sigma:10000};
   if(!(layer.mm>0))return;
   const targets=level===2?['back','left','top']:Object.keys(norm);
   try{const cloud=foamGeometry20(q,Object.fromEntries(targets.map(id=>[id,layer])),cuts);
   for(const v of cloud.parts)slab(v.box,v.wall,false)}catch{}
  }
 }
 if(!paints.length)return;
 const pat=foamTiles20(g);
 g.save();g.lineWidth=.65;g.lineJoin='round';
 for(const {box,n,shift,foam} of paints.sort((a,b)=>a.z-b.z)){
  for(let k=0;k<3;k++){
   if(Math.abs(view[k])<.001)continue;
   const i=(k+1)%3,j=(k+2)%3;
   const coords=(u,v)=>{
    const l=box.slice(0,3);
    l[k]=box[k+(view[k]>0?3:0)];l[i]=box[i+u*3];l[j]=box[j+v*3];
    return P(...l.map((b,d)=>b+shift[d]))
   };
   const pts=[coords(0,0),coords(1,0),coords(1,1),coords(0,1)];
   g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();
   g.globalAlpha=foam?(dot(n)>0?.58:.93):level===4?.65:level===3?.64:.52;g.fillStyle=pat[+foam];g.fill();
   g.globalAlpha*=k===0?.34:k===1?.06:.17;g.fillStyle=foam?'#0f3f53':'#325975';g.fill();
   if(foam){g.globalAlpha=.72;g.strokeStyle='#7ed6d2';g.stroke()}
  }
 }
 g.restore()
}

// Prefer the label colour with the larger contrast ratio against the model stage.
function irisStageDark29(hex){
 if(!/^#[a-f0-9]{6}$/i.test(hex))return false;
 const channel=i=>{const x=parseInt(hex.slice(i,i+2),16)/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4};
 return .2126*channel(1)+.7152*channel(3)+.0722*channel(5)<.21
}
// R15. Optional finished outline in mm, inside the existing Bell29 solid
// blank. The air passage, stock debit, bore and clearance use Bell29.
// Keep 3 mm radially on each axis at both lips and along the barrel.
// Leave a short lip land, then join with zero slope at both ends.
const TubeSkin15=(()=>{
 function profile(q){
   const L=q.pl,ro=Bell29.outside(q),ri=Bell29.inside(q);
   const spans=[];
   function add(a,b,u,v){if(b>a)spans.push({a,b,u,v})}
   const land=R=>Math.min(3,R/2),lo=land(ro),li=land(ri);
   add(0,lo,ro,ro);add(lo,ro,ro,0);
   add(ro,L-ri,0,0);
   add(L-ri,L-li,0,ri);add(L-li,L,ri,ri);
   return spans
 }
 const rise=({u,v},t)=>u+(v-u)*t*t*(3-2*t);
 function rings(q,n=20){
   const rows=[[0,Bell29.outside(q),0]];
   for(const s of profile(q)){
     const N=s.u===s.v?1:n;
     for(let j=1;j<=N;j++){
       const t=j/N;
       rows.push([j===N?s.b:s.a+(s.b-s.a)*t,rise(s,t),6*t*(1-t)*(s.v-s.u)/(s.b-s.a)])
     }
   }
   return rows
 }
 // Illustration only. Four-point Gauss integration is exact for the
 // degree-six ellipse area. Exclude all stock within the panel.
 function shellMm3(q){
   let volume=0;
   for(const s of profile(q)){
     const start=Math.max(q.t,s.a),h=(s.b-start)/2;
     if(h<=0)continue;
     for(const [x,w] of [[.3399810435848563,.6521451548625461],[.8611363115940526,.34785484513745385]])
       for(const sign of [-1,1]){
         const t=(start-s.a+h*(1+sign*x))/(s.b-s.a),r=rise(s,t)+3;
         volume+=Math.PI*w*h*(q.pd/2+r)*(Tube29.height(q)/2+r)
       }
   }
   return volume
 }
 return {profile,rings,shellMm3}
})();
function makeScene(canvas,onMove,onPortMove,onResize,onBoxResize,onProject,still){
  'use strict';
  const g=canvas.getContext('2d'),tau=2*Math.PI;
  const initial=[.49,.212];
  let [az,el]=initial, zoom=1,panX=0,panY=0,cut=false,current,P,drag=null,hover=false,raf=0;
  let ca,sa,ce,se,scale,X,Y,W,H,activeHorn,framing,orbit;
  let view={},separation=0,wood,boxHUD,bend,detail,pipes28=null;
  let shaped=false,headFace=null,pipeFace=null,otherFace=null,mountFault='',inLocal=false;
  // Existing speaker and duct painters use local millimetres. Rotate their
  // camera and projection together. Leave the cabinet and its axes untouched.
  function onPanel(frame,cy,fn,cx){
    const old=[P,ca,sa,ce,se,inLocal];
    try{
      P=frame.around(cy,frame===pipeFace?current.px:cx??current.x);({ca,sa,ce,se}=frame);inLocal=true;
      return fn()
    }finally{[P,ca,sa,ce,se,inLocal]=old}
  }
  function shapedHardware(stage){
    if(mountFault||!headFace)return;
    const inside=stage==='inside',target=drag?.target||hover;
    const driver=(v,hot)=>onPanel(headFace,v.y,()=>{
      const a=RISSceneSolids.assembly(v,RISSceneSolids.mounting(v),g,P,headFace.A,headFace.B,ca,sa,ce,se,separation,hot,cut||!!view.wire);
      if(inside)a.inside();
      else if(v.isobaric==='parallel'||v.isobaric==='series'){
        // From behind, the housing can still project past the silhouette.
        if((stage==='behind')===(headFace.cos<=0))a.outside(()=>{})
      }else if(headFace.cos>.0005||Math.abs(headFace.cos)<.04)a.outside(()=>speaker(current.diam/2,false))
    },v.x);
    const port=()=>onPanel(pipeFace,current.py,()=>{
      g.save();g.translate(...pipeFace.C.map(k=>-k*separation));
      if(inside)internals(pipeFace.A,pipeFace.B,()=>{});
      else if(pipeFace.cos>.0005){
        if(current.slot)slotEnd(pipeFace.A,pipeFace.B,false,false);
        else face(current.px,current.py,0,pipeFace.A,pipeFace.B,()=>tubeMouth29(current))
      }
      g.restore()
    });
    for(const part of shapedParts(inside)){
      if(part.tube){
        const old=current,prior=pipeFace;
        try{
          current=part.tube;
          pipeFace=globalThis.irisShape29.projection(current,P,[sa*ce,-se,-ca*ce],true);
          port()
        }finally{current=old;pipeFace=prior}
      }else if(part.pipe)port();
      else driver(part.q,part.index?target==='driver21'&&pickedHead29===part.index:target==='driver')
    }
  }
  // Panel coordinates are in different local bases. Compare the projected
  // spans in one cabinet frame before onPanel temporarily rotates the eye.
  function shapedParts(inside){
    const shape=globalThis.irisShape29,eye=[sa*ce,-se,-ca*ce];
    const head=shape.mount(current),m=RISSceneSolids.mounting(current);
    const axis=(panel,x,y,lo,hi,radius)=>({
      start:panel.point(x,y,lo-separation),end:panel.point(x,y,hi-separation),radius
    });
    const radius=current.contour29?Math.hypot(...Frame29.ext(current.contour29.frame,current.contour29.angle)):
      Math.max(current.diam/2,m.m);
    const parts=Drivers29.all(current).map((d,index)=>({
      index,q:index?{...current,...d}:current,
      ...axis(head,d.x,d.y,inside?m.base:m.front,inside?m.base+m.G:m.paired?m.tip:0,radius)
    }));
    if(current.vent&&pipeFace&&multi20(current)){
      for(const t of tubes20(current)){
        const tube=shape.tubeOn(current,t),frame=shape.mount(tube,true);
        parts.push({tube,...axis(frame,t.px,t.py,0,inside?t.pl:0,Math.max(Bell29.rim(t),Bell29.width(t)/2))})
      }
    }else if(current.vent&&pipeFace){
      const r=current.slot?Math.hypot(current.sw,current.sh)/2:
        Math.max(Bell29.rim(current),Bell29.rim(current,true));
      parts.push({pipe:true,...axis(shape.mount(current,true),current.px,current.py,0,inside?current.pl:0,r)});
    }
    return HardwareOrder29.backToFront(parts,eye)
  }
  function shapeCursor(e,z,kind){
    const f=kind==='port'?pipeFace:headFace;
    return f?f.inverse(position(e),z-separation):[0,0]
  }
  let pickedHead29=1;
  function pickShaped(e){
    if(mountFault||!headFace)return false;
    const handle=hitHandle(e);if(handle)return handle;
    const [u,v]=position(e);
    // Edge-on, leave a small real grip along the rim, not an infinite plane.
    const head=(q)=>{
      if(headFace.cos<-.025&&!cut&&!view.wire)return false;
      const local=headFace.around(q.y,q.x);
      if(Math.abs(headFace.cos)<.12){
        const r=q.diam/2;
        for(let i=0;i<120;i++){
          const t=i*tau/120,angle=t-(q.contour29?.angle||0)*Math.PI/180;
          const R=q.contour29?Frame29.radial(q.contour29.frame,Math.cos(angle),Math.sin(angle)):r;
          const [a,b]=local(q.x+R*Math.cos(t),q.y+R*Math.sin(t),-separation);
          if(Math.hypot(u-a,v-b)<8)return true
        }
        return false
      }
      return RISSceneSolids.hit(q,z=>{
        const pt=local(q.x,q.y,z-separation),dv=headFace.delta([u-pt[0],v-pt[1]]);
        return [q.x+dv[0],q.y+dv[1]]
      })
    };
    // Visible rims have priority over rear hits when projections overlap.
    for(const part of shapedParts(false).reverse()){
      if(!part.pipe){
        if(!head(part.q))continue;
        if(!part.index)return 'driver';
        pickedHead29=part.index;return 'driver21'
      }
      if(pipeFace.cos<=.08||typeof onPortMove!=='function')continue;
      const c=pipeFace.panel(current.px,current.py,-separation);
      const [x,y]=pipeFace.delta([u-c[0],v-c[1]]);
      const hit=current.slot?Math.abs(x)<=current.sw/2+3&&Math.abs(y)<=current.sh/2+3:Tube29.hit(current,x,y);
      if(hit)return current.slot&&current.floor?'height':current.slot&&current.side22?'sideWidth22':'port'
    }
    return false
  }
  function switchedSide(e){
    if(!otherFace||!headFace||!canvas.risShapeBack||current.twin21||separation||Math.abs(ca)>.38)return false;
    const {x,y}=drag.snapshot,c=headFace.panel(x,y),r=otherFace.panel(x,y);
    const v=[r[0]-c[0],r[1]-c[1]],l=Math.hypot(...v);
    if(l<35)return false;
    const amount=((e.clientX-drag.cx)*v[0]+(e.clientY-drag.cy)*v[1])/l;
    return amount>l*.55
  }
  // The model preview is local to this canvas until pointerup. A rejected
  // transfer and pointercancel never enter autosave or the undo stack.
  function moveFacet29(e){
    const t=drag,pt=position(e),api=globalThis.irisShape29,part=t.target==='port';
    if(!t.moved&&Math.hypot(pt[0]-t.origin[0],pt[1]-t.origin[1])<3)return;
    t.moved=true;
    const eye=[sa*ce,-se,-ca*ce],q=t.snapshot;
    let hit=api.identify(q,P,eye,pt,part);
    const back=!part&&t.legacy&&t.opposite&&Math.abs(ca)<.25;
    if(back){
      const end=t.opposite.panel(q.x,q.y),start=t.primary.panel(q.x,q.y);
      const dx=end[0]-start[0],dy=end[1]-start[1],nn=dx*dx+dy*dy;
      if(nn>1225&&((pt[0]-t.origin[0])*dx+(pt[1]-t.origin[1])*dy)>.55*nn)
        hit={id:t.opposite.id,at:null,name:api.model(q).byId.get(t.opposite.id).name}
    }
    t.hit=hit;t.valid=false;
    if(hit){
      const change=hit.id!==t.primary.id;
      const at=hit.at&&hit.at.map((x,i)=>x-(change?0:t.offset[i]));
      const issue={};
      const next=canvas.risFacet29(hit.id,part,at,change,false,issue);
      t.reason=issue.text||api.portMessage(issue,globalThis.irisLanguage?.english);
      if(next){
        t.commit=[hit.id,part,at,change];t.valid=true;
        current={...q,shape29:next.shape29,x:next.x,y:next.y,px:next.px,py:next.py};
        if(next.shape29.cuts29)hit.name+=' · '+api.calc(next).L.toFixed(1)+' л'
      }
    }
    if(!t.valid)current=q;
    canvas.style.cursor=t.valid?'grabbing':'not-allowed';render()
  }
  function markFacet29(){
    const t=drag,h=t?.hit;if(!h)return;
    const color=t.valid?'#047d74':'#b33325';
    g.save();
    if(h.poly){g.beginPath();for(const [x,y] of h.poly)g.lineTo(x,y);g.closePath();
     g.fillStyle=color+'17';g.fill();g.lineWidth=1.6;g.strokeStyle=color;g.stroke()}
    const label=t.valid?h.name:t.reason||'Нет места на этой стенке';
    g.font='600 12px system-ui';g.textAlign='center';g.textBaseline='middle';
    const size=Math.min(W-24,g.measureText(label).width+18);
    g.fillStyle=color;g.beginPath();g.roundRect((W-size)/2,H-60,size,25,7);g.fill();
    g.fillStyle='#fff';g.fillText(label,W/2,H-47,size-12);g.restore()
  }
  const darkStage=()=>irisStageDark29(view.bg);
  const canResize=typeof onBoxResize==='function';
  const boxMode=()=>canResize&&view.resize===true;
  function grainPattern(){
    if(wood)return wood;
    const c=document.createElement('canvas');
    const w=c.width=800,h=c.height=300;
    const u=c.getContext('2d'),map=u.createImageData(w,h);
    const sin=Math.sin,cos=Math.cos;
    for(let i=0;i<w;i++){
      const a=i/w*tau,bend=7*sin(a)+3*cos(3*a)+.7*sin(a*8);
      for(let j=0;j<h;j++){
        const b=j/h*tau,r=j+bend*(.6+.5*sin(b))+.23*sin(22*a+b*2);
        const t=tau*r/h;
        const rings=sin(30*t+sin(7*t)+.4*sin(73*t)+sin(4*t+2*a));
        const veins=Math.pow(.5+.5*rings,9);
        seed=Math.imul(seed,1664525)+1013904223|0;
        const fleck=(seed>>>24)/255;
        const value=sin(5*t)+sin(11*t+sin(5*t+a))*.4+sin(85*t+a*2)*.3-2.7*veins;
        const k=4*(j*w+i);
        const rgb=value>0?[255,235,194]:[106,55,18];
        map.data[k]=rgb[0];map.data[k+1]=rgb[1];map.data[k+2]=rgb[2];
        map.data[k+3]=Math.min(72,Math.abs(value)*10+fleck*5);
      }
    }
    u.putImageData(map,0,0);
    wood=g.createPattern(c,'repeat');return wood;
  }
  const grain=document.createElement('canvas');
  grain.width=grain.height=144;
  const context=grain.getContext('2d'), pixels=context.createImageData(144,144);
  let seed=35;
  for(let i=0;i<pixels.data.length;i+=4){
    seed=Math.imul(seed,1664525)+1013904223|0;
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=seed<0?255:0;
    pixels.data[i+3]=(seed>>>24)&15;
  }
  context.putImageData(pixels,0,0);
  const texture=g.createPattern(grain,'repeat');
  const stops=(grad,colors)=>{
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
    return grad;
  };
  const linear=(x,y,a,b,...colors)=>stops(g.createLinearGradient(x,y,a,b),colors);
  const radial=(r,...colors)=>stops(g.createRadialGradient(0,0,0,0,0,r),colors);
  function circle(x,y,r,fill,edge,n=1){
    if(!(r>0))return;
    g.beginPath();g.arc(x,y,r,0,tau);
    if(fill){g.fillStyle=fill;g.fill()}
    if(edge){g.lineWidth=n;g.strokeStyle=edge;g.stroke()}
  }
  function poly(points,fill,edge,n=1,close=true){
    g.beginPath();
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    if(close)g.closePath();
    if(fill){g.fillStyle=fill;g.fill()}
    if(edge){g.lineWidth=n;g.strokeStyle=edge;g.stroke()}
  }
  function line(a,b,color,n=1){poly([a,b],null,color,n,false)}
  function face(x,y,z,axis1,axis2,draw){
    const a=P(x,y,z),b=axis1,c=axis2;
    if(Math.abs(b[0]*c[1]-b[1]*c[0])<.0005*scale*scale)return;
    g.save();
    g.transform(b[0],b[1],c[0],c[1],a[0],a[1]);
    draw();g.restore();
  }
  function panel(w,h,colors,side,plane='front',edge=false){
    const timber=view.material==='ply',mdf=view.material==='mdf';
    if(timber||mdf){
      const palette=current.panel31==='birch'?
        {front:['#fff4d8','#f4e0bb','#e6c490'],side:['#e8c68b','#ceac7e','#a3784b'],top:['#fff9e6','#faedce','#efdbb4'],bottom:['#bb925e','#966537']}:
        current.panel31==='chip'?
        {front:['#dfc792','#c9a675','#b8925d'],side:['#aa8054','#976c45'],top:['#ecd6a5','#dab584'],bottom:['#956337','#714e2b']}:
        timber?
        {front:['#f4daae','#e8c794','#d7ae77'],side:['#cfaa75','#b88e5b','#94653d'],top:['#fff1d2','#f7dfb4','#edcc9a'],bottom:['#ac8354','#8f623b']}:
        {front:['#d4b28b','#bd976f','#af875f'],side:['#9e7a54','#8b6647'],top:['#ebcba3','#d2ad85'],bottom:['#916744','#755335']};
      g.fillStyle=linear(0,0,w*.5,h,...palette[plane]);
      g.fillRect(0,0,w,h);
      if(timber){g.fillStyle=grainPattern();g.fillRect(0,0,w,h)}
      if(current.panel31==='chip'){
        g.save();g.fillStyle=texture;g.scale(2.6,1.8);g.fillRect(0,0,w/2.6,h/1.8);g.restore()
      }
      g.fillStyle=texture;g.fillRect(0,0,w,h);
      const slice=(x,y,u,v)=>{
        if(timber){
          for(let i=1;i<9;i++){
            const light=i%2?'#7044236e':'#ffedd582';
            if(u<v)line([x+u*i/9,y],[x+u*i/9,y+v],light,.85);
            else line([x,y+v*i/9],[x+u,y+v*i/9],light,.85);
          }
        }
        g.strokeStyle='#654324a6';g.lineWidth=.85;g.strokeRect(x,y,u,v);
      };
      if(edge)slice(0,0,w,h);
      else if(side){
        const t=Math.max(0,Math.min(w/2,current.t||16));
        for(const x of [0,w-t])slice(x,0,t,h);
      }
      g.strokeStyle='#593516ab';g.lineWidth=1.5;g.strokeRect(0,0,w,h);
      if(w>3&&h>3){g.strokeStyle='#fff8e667';g.lineWidth=1.05;g.strokeRect(1,1,w-2,h-2)}
      return;
    }
    const a=Math.min(3,w/10,h/10);
    g.fillStyle=linear(0,0,w*.5,h,...colors);
    g.fillRect(0,0,w,h);
    g.fillStyle=texture;g.fillRect(0,0,w,h);
    g.strokeStyle='#0a0e14';g.lineWidth=1.6;g.strokeRect(0,0,w,h);
    g.strokeStyle='rgba(228,238,249,.35)';g.lineWidth=1.3;
    g.strokeRect(a,a,w-a*2,h-a*2);
    if(side){
      const t=Math.max(0,Math.min(w/2,current.t||16));
      for(const x of [t,w-t]){
        line([x,0],[x,h],'#0b0f14',2.2);
        line([x+1.6,0],[x+1.6,h],'#ffffff40',1);
      }
    }
  }
  const paintPiston=(typeof RISCone9!=='undefined'?RISCone9:
    typeof require==='function'?require('./cone9.js'):null)?.create(document);
  // Project along the duct, not the viewer. In the plane of a mouth the
  // next circular/elliptical cross-section shifts by depth * (du,dv).
  function tubeAxes29(t,local=false){
    const proj=local?(z,x=t.px,y=t.py)=>P(x,y,z):(z,x,y)=>point28(t,z,x,y);
    const o=proj(0),diff=v=>v.map((a,i)=>a-o[i]);
    const a=diff(proj(0,t.px+1,t.py)),b=diff(proj(0,t.px,t.py+1)),c=diff(proj(1));
    const det=a[0]*b[1]-a[1]*b[0];
    const du=(c[0]*b[1]-c[1]*b[0])/det,dv=(a[0]*c[1]-a[1]*c[0])/det;
    return {proj,a,b,c,det,du,dv}
  }
  function tubeMouth29(t,hot,inner=false,m=tubeAxes29(t,inLocal)){
    if(Math.abs(m.det)<.0005*scale*scale)return;
    const rx=t.pd/2,ry=Tube29.height(t)/2;
    const R=inner?Bell29.inside(t):Bell29.outside(t),w=rx+R,h=ry+R;
    const u=(inner?-1:1)*m.du,v=(inner?-1:1)*m.dv;
    const X=inner?w+3:Bell29.rim(t),Y=inner?h+3:Bell29.rim(t,true);
    const oval=(x,y,r,s,fill,line,width)=>{
      g.beginPath();g.ellipse(x,y,r,s,0,0,tau);
      if(fill){g.fillStyle=fill;g.fill()}
      if(line){g.strokeStyle=line;g.lineWidth=width;g.stroke()}
    };
    g.save();
    // Rolled graphite mounting flange and the narrow land at the open end.
    if(!inner)oval(.014*X,.026*Y,1.025*X,1.025*Y,'#10151f64');
    oval(0,0,X,Y,linear(-.4*X,-Y,.35*X,Y,'#e1e3df','#747f87','#3c4350','#11151e','#464d50'),'#10131c',.75);
    const inset=Math.min(.028*X,.028*Y,(X-w)*.48,(Y-h)*.48);
    oval(0,0,X-inset,Y-inset,linear(-X,-Y,X,Y,'#67737d','#343d46','#161c24','#303740','#4f5963'));
    oval(0,0,X-inset,Y-inset,texture);
    if((hot??(drag?.target==='port'||hover==='port')))oval(0,0,X,Y,null,'#ff8737',Math.max(1.7,.035*Math.min(w,h)));
    oval(0,0,w,h,linear(-.45*w,-h,.5*w,h,'#101720','#34404b','#a1b0bd'),'#0c1018',.8);
    g.clip();
    // Each new aperture is clipped to the opening that is visible from
    // this particular angle. This also handles edge-on and tilted baffles.
    if(R>0){
      const n=Math.max(7,Math.min(32,Math.ceil(R*scale*.72)));
      for(let i=1;i<=n;i++){
        const a=i*Math.PI/(2*n),d=R*(1-Math.cos(a)),r=R*(1-Math.sin(a));
        const hi=Math.round(28+31*Math.cos(a)+19*Math.sin(2*a)),lo=Math.round(8+14*Math.cos(a));
        const shade=linear(-w*.42,-h,w*.42,h,'hsl(211 16% '+lo+'%)','#202b37','#414e5a',
          'hsl(211 13% '+hi+'%)','hsl(210 15% '+Math.round(hi*.66)+'%)');
        oval(d*u,d*v,rx+r,ry+r,shade);g.clip()
      }
    }
    const dx=u*R,dy=v*R,straight=Math.max(0,t.pl-Bell29.outside(t)-Bell29.inside(t));
    g.translate(dx,dy);g.scale(rx,ry);
    // Falloff and reflected light along the straight throat. The far
    // opening has a finite location and can disappear behind the wall.
    const tx=straight*u/rx,ty=straight*v/ry,b=Math.hypot(tx,ty),dir=Math.atan2(ty,tx);
    g.rotate(dir);
    circle(0,0,1,linear(-1,0,1,0,'#55636e','#2f3b48','#121b27','#070e16','#020407'));
    circle(0,0,1,radial(1,'#020407aa','#04090ea8','#0412213c','#a0b0bb24'));
    circle(0,0,1,linear(0,-1,0,1,'#00050c90','#05060b30','#64758020','#111b26a0'));
    if(b<2)circle(b,0,1,radial(1,'#030508','#06090f','#0a1018','#0f1720','#1b252f'));
    circle(0,0,1,radial(1,'#03050839','#080b1144','#0c10172e','#bcc7d510'));
    g.restore()
  }
  function speaker(r){
    if(paintPiston?.(g,current,r,scale,Math.min(3,window.devicePixelRatio||1),
      ca,sa,ce,se,(drag?drag.target:hover)==='driver'))return;
    // Keep the legacy standalone canvas renderer when no insert was loaded.
    g.save();g.scale(r,r);
    // Outer flange, lip, countersunk mounting holes and rolled surround.
    circle(.025,.038,1.08,stops(g.createRadialGradient(.025,.038,.82,.025,.038,1.08),['#000b','#0008','#0000']));
    circle(0,0,1,linear(-.5,-1,.4,1,'#b7bfc6','#373c44','#0b0d12','#4e5357'),'#030407',.011);
    circle(0,0,.982,linear(-.6,-1,.4,.7,'#393e47','#16191e','#0f1115'));
    circle(0,0,.976,texture);
    const target=drag?drag.target:hover;
    const hot=target==='driver';
    circle(0,0,.883,'#04050a',hot?'#ff8b38':linear(-1,-.4,.62,1,'#f3a366','#ba581f','#f98739','#8b3516'),hot?.024:.012);
    const holes=Math.max(0,Math.min(32,Math.round(current.dims?.holes??8)));
    const bolt=current.dims?.b>0?current.dims.b/(2*r):.936;
    for(let i=0;i<holes;i++){
      const a=tau*(i+.5)/holes,x=bolt*Math.cos(a),y=bolt*Math.sin(a);
      circle(x,y,.031,'#06070a','#666b70',.003);
      circle(x,y,.022,linear(x,y-.025,x,y+.02,'#959ba1','#252930','#555a63'));
      g.save();g.translate(x,y);g.rotate(a);
      poly(Array.from({length:6},(_,k)=>[.012*Math.cos(k*tau/6),.012*Math.sin(k*tau/6)]),'#0a0c11');
      g.restore();
    }
    circle(0,0,.855,stops(g.createRadialGradient(0,0,.646,0,0,.855),['#07080c','#16191e','#282b32','#383d45','#252930','#15181d','#05070a']));
    circle(0,0,.844,linear(-.28,-.85,.33,.79,'#dae9fa54','#bac7db0c','#05061055','#05060b90'));
    circle(0,0,.666,'#06070a','#0d0f11',.008);
    // Cone lighting is reversed relative to the convex dust cap.
    circle(0,0,.636,linear(-.25,-.58,.2,.6,'#090a0d','#191d23','#3d424b','#525861'),'#292d33',.009);
    circle(0,0,.629,radial(.63,'#020407ff','#090b0fff','#090b0fd9','#090a0d33','#10131844'));
    g.save();g.scale(.007,.007);circle(0,0,.622/.007,texture);g.restore();
    for(let r=.49;r<.637;r+=.021)circle(0,0,r,null,'#00000022',.005);
    circle(.016,.022,.347,stops(g.createRadialGradient(0,0,.25,.016,.022,.347),['#000d','#0000']));
    circle(0,0,.297,'#090b0e','#13161b',.01);
    circle(0,0,.278,stops(g.createRadialGradient(-.101,-.149,.003,0,0,.286),['#555c67','#383e47','#21252a','#101217','#090a0e']),'#444950',.004);
    g.restore();
  }
  // A straight four-wall duct, centred on the same datum as the round vent.
  // sw/sh are the clear opening; t is added outside on every side.
  function hasRib(){
    return current.slot&&current.rib&&current.ribH>0&&current.ribT>0&&Number.isFinite(current.ribX);
  }
  // Geometry, hit tests and drag handles use the same local datum. X is
  // transverse to vertical fins. Horizontal fins use Y as that transverse
  // coordinate and project along X from the left wall of the opening.
  function fins(){
    if(!hasRib())return [];
    const {ribDir,ribX,ribX2,ribCount,ribT,ribH,px,py,sw,sh}=current;
    const horizontal=ribDir==='h',left=px-sw/2,top=py-sh/2;
    const reach=Math.min(horizontal?sw:sh,ribH);
    const centers=ribCount===2&&Number.isFinite(ribX2)?[ribX,ribX2]:[ribX];
    return centers.map((center,i)=>{
      const x=horizontal?left:center,y=horizontal?center:top;
      return {x,y,horizontal,center,reach,b:ribT,key:i?'ribX2':'ribX',tip:i?'ribH2':'ribH',
        point:t=>horizontal?[x+t*reach,y]:[x,y+t*reach]};
    });
  }
  function facet(points,hot=false,hidden=false){
    const [a,b,c,d]=points;
    // The front bevel's brightness must vary across its section only.
    // Using the diagonal projection of its depth would skew the highlight
    // across the entire slot as the azimuth changes sign.
    const span=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(span<.001)return;
    const nx=(a[1]-b[1])/span,ny=(b[0]-a[0])/span;
    const width=(d[0]-a[0])*nx+(d[1]-a[1])*ny;
    if(Math.abs(width)<.001)return;
    const shade=linear(...a,a[0]+nx*width,a[1]+ny*width,'#dfba84','#c79b61','#986d47');
    g.save();
    if(hidden){g.globalAlpha*=.72;g.setLineDash([4,3])}
    poly(points,hot?'#ff8b38':shade,hot?'#cf440d':'#87471d',hot?1.7:1);
    line(a,b,hot?'#fff':'#ffe6ac',1.25);
    line(c,d,hot?'#a43308':'#76451c',1);
    g.restore();
  }
  // A true circular arc in the profile plane projects to an ellipse. Keep
  // the path in that plane and transform it once, including at a rib joint.
  function roundPath(at,s,r,start,end){
    const o=at(s,0,0),u=at(s,1,0).map((n,i)=>n-o[i]),v=at(s,0,1).map((n,i)=>n-o[i]);
    if(Math.abs(u[0]*v[1]-u[1]*v[0])<1e-8){
      // A perfectly edge-on profile projects to a line.
      g.lineTo(...at(s,r*(1-Math.sin(end)),r*(1-Math.cos(end))));return;
    }
    g.save();g.transform(...u,...v,...o);
    g.arc(r,r,r,1.5*Math.PI-start,1.5*Math.PI-end,end>start);
    g.restore();
  }
  function lipSurface(lip,at,front=false){
    const {size:r,spans,radius,curve,u,v,key}=lip;
    if(!(r>0))return;
    const eye=[sa*ce,-se,-ca*ce],dot=a=>a.reduce((s,n,i)=>s+n*eye[i],0);
    const du=dot(u),dv=dot(v),side=dot(lip.along);
    const hot=(drag?drag.target:hover)===key;
    let first=0,last=Math.PI/2;
    const hidden=radius?du>=0&&dv>=0:du+dv>=0;
    if(front&&hidden)return;
    if(radius&&!hidden){
      // Stop at the silhouette, where the normal meets the eye at 90°.
      const tangent=Math.atan2(Math.abs(dv),Math.abs(du));
      if(du>0)last=tangent;
      if(dv>0)first=tangent;
    }
    for(const {lo,hi,flat} of spans){
      if(flat){
        // The baffle is untouched there. In section show its square end.
        if(!front){
          if(dv<0)poly([at(lo,r,0),at(hi,r,0),at(hi,0,0),at(lo,0,0)],'#e4bd8a');
          if(du<0)poly([at(lo,0,r),at(hi,0,r),at(hi,0,0),at(lo,0,0)],'#b5895b');
        }
        continue;
      }
      const a=at(lo,...curve(first)),b=at(hi,...curve(first));
      const c=at(hi,...curve(last)),d=at(lo,...curve(last));
      if(!radius){facet([a,b,c,d],hot,hidden);continue}
      const span=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(span<.001)continue;
      // The visible cylindrical surface has a one-dimensional light field
      // along the projected normal to its generators, not along screen Y.
      const nx=(a[1]-b[1])/span,ny=(b[0]-a[0])/span;
      const normal=q=>(q[0]-a[0])*nx+(q[1]-a[1])*ny;
      const width=normal(d);
      if(Math.abs(width)<.001)continue;
      const shade=g.createLinearGradient(...a,a[0]+width*nx,a[1]+width*ny);
      const dark=front&&view.material!=='ply'&&view.material!=='mdf';
      const finish=dark?[60,67,77]:front&&view.material==='mdf'?[190,152,112]:[232,199,148];
      const light=[-.28,-.73,-.62];
      const diffuse=axis=>axis.reduce((s,n,i)=>s-n*light[i],0);
      const base=diffuse(v),tip=diffuse(u);
      for(let j=0;j<=32;j++){
        const angle=first+(last-first)*j/32;
        const n=Math.sin(angle),m=Math.cos(angle);
        const t=Math.max(0,Math.min(1,normal(at(lo,...curve(angle)))/width));
        const reflection=Math.pow(Math.max(0,Math.cos(angle-.46)),18);
        const l=(1+.28*(m*base+n*tip-base))*(1-.45*Math.pow(1-m,1.1));
        const gloss=(dark?52:24)*reflection*Math.min(1,n*5);
        const inside=front?Math.pow(1-m,1.25):0;
        const rgb=finish.map((col,i)=>Math.min(255,Math.round(
          (col*l+gloss*(1-i*.1))*(1-inside)+[156,112,71][i]*inside)));
        shade.addColorStop(t,'rgb('+rgb.join(',')+')');
      }
      g.save();
      if(hidden)g.globalAlpha*=.68;
      g.beginPath();g.moveTo(...a);g.lineTo(...b);
      roundPath(at,hi,r,first,last);g.lineTo(...d);
      roundPath(at,lo,r,last,first);g.closePath();
      g.fillStyle=shade;g.fill();
      if(front){
        g.save();g.clip();g.translate(current.px*-1+current.sw/2,current.py*-1+current.sh/2);
        if(view.material==='ply'){
          g.fillStyle=grainPattern();g.fillRect(0,0,current.w,current.h);
        }
        g.fillStyle=texture;g.fillRect(0,0,current.w,current.h);
        g.restore();
      }
      if(hot)line(a,b,'#ff9348',2);
      if(hidden)g.setLineDash([3,3]);
      if(!front||hot)line(c,d,hot?'#be4806':'#754829ac',1);
      g.restore();
    }
    // Small square shoulders between adjacent routed runs. Their side
    // faces close the gap between a flat strip and the curved surface.
    for(const {lo,hi,flat} of spans)if(flat){
      const s=side>0?hi:lo;
      if(s<=0||s>=lip.length||Math.abs(side)<1e-5)continue;
      g.beginPath();g.moveTo(...at(s,0,0));g.lineTo(...at(s,r,0));
      if(radius)roundPath(at,s,r,0,Math.PI/2);else g.lineTo(...at(s,0,r));
      g.closePath();g.fillStyle=front?'#795734':'#a4784b';g.fill();
    }
  }
  function lipBoard(lip,opacity){
    const {profile,point,length,u,v,along}=lip;
    const eye=[sa*ce,-se,-ca*ce],dot=a=>a.reduce((s,n,i)=>s+n*eye[i],0);
    const at=(s,a,b)=>P(...point(s,a,b));
    g.save();g.globalAlpha*=opacity;
    const near=dot(along)>0?length:0;
    g.beginPath();
    for(let i=0;i<profile.length;i++){
      const q=at(near,...profile[i]);i?g.lineTo(...q):g.moveTo(...q);
    }
    const edge=lip.spans[near===0?0:lip.spans.length-1];
    if(edge?.flat)g.lineTo(...at(near,0,0));
    else if(lip.radius&&lip.size>0)roundPath(at,near,lip.size,Math.PI/2,0);
    g.closePath();g.fillStyle='#bd8b52';g.fill();
    g.lineWidth=1.1;g.strokeStyle='#72451f';g.stroke();
    for(let i=0;i<4;i++){
      const [a,b]=profile[i],[c,d]=profile[i+1];
      if(dot(u)*(d-b)-dot(v)*(c-a)<=0)continue;
      const front=at(0,a,b),back=at(0,c,d);
      const colors=i%2?['#fee7bb','#cca067']:['#efa954','#e0b981','#a97638'];
      poly([front,at(length,a,b),at(length,c,d),back],linear(...front,...back,...colors),'#714a28',1.1);
      const axis=at(1,a,b).map((n,j)=>n-front[j]);
      const run=Math.hypot(c-a,d-b);
      if(run>.001)face(...point(0,a,b),axis,back.map((n,j)=>(n-front[j])/run),()=>{
        g.fillStyle=grainPattern();g.fillRect(0,0,length,run);
        if(i%2===0)for(let k=1;k<run;k+=3)line([0,k],[length,k],'#86532b78',.72);
      });
    }
    g.restore();
    lipSurface(lip,at);
  }
  // Paint an extruded inside wall in its own (edge, depth) coordinates.
  // Mapping the grain and falloff through the SAME transform as the board
  // keeps a given depth equally lit on opposite sides of a divider.
  function ductWall(x,y,alongX,length,depth,sx,sy,channel){
    const across=alongX?sy:sx;
    if(length<=0||depth<=0||Math.abs(across)*depth<.01)return;
    g.save();
    g.transform(alongX?1:0,alongX?0:1,sx,sy,x,y);
    const reach=Math.max(42,Math.min(480,2.4*channel));
    const shade=g.createLinearGradient(0,0,0,reach);
    shade.addColorStop(0,'#ae8054');
    shade.addColorStop(.12,'#94683f');
    shade.addColorStop(.45,'#755035');
    shade.addColorStop(1,'#4c3526');
    g.fillStyle=shade;g.fillRect(0,0,length,depth);
    // Let the fibres run down the channel. The clipped aperture prevents
    // them from touching the baffle, roundovers, or a full-height fin.
    g.transform(0,1,1,0,0,0);
    g.globalAlpha*=view.material==='mdf'?.22:.48;
    g.fillStyle=grainPattern();g.fillRect(0,0,depth,length);
    g.restore();
  }
  function slotEnd(A,B,back,exposed){
    const {sw:w,sh:h,px,py,t}=current,pl=bend?.end??current.pl;
    if(!(w>0&&h>0&&pl>0))return;
    face(px-w/2,py-h/2,back?pl:0,A,B,()=>{
      if(exposed&&!current.floor&&!current.side22){
        g.fillStyle=linear(0,-t,w,h+t,'#667381','#3a454f','#282f37');
        g.fillRect(-t,-t,w+2*t,h+2*t);
        g.fillStyle=texture;g.fillRect(-t,-t,w+2*t,h+2*t);
        g.strokeStyle='#1f2c37';g.lineWidth=1.5;g.strokeRect(-t,-t,w+2*t,h+2*t);
      }
      const active=!back&&(drag?drag.target:hover)==='port';
      const outer=back?0:detail?.outer||0;
      const ribs=fins().map(({horizontal,b,center,reach})=>({
        horizontal,b,reach,left:center-(horizontal?py-h/2:px-w/2)-b/2
      }));
      g.save();
      g.strokeStyle=active?'#ff8b38':linear(0,0,0,h,'#68482e','#906442','#563a26');
      g.lineWidth=active?6:2.5;
      g.beginPath();g.rect(0,0,w,h);
      if(outer>0)for(const lip of detail.lips){
        if(lip.inside)continue;
        for(const {lo,hi,flat} of lip.spans)if(!flat){
          if(detail.tall)g.rect(lip.far?w:-outer,lo,outer,hi-lo);
          else g.rect(lo,lip.far?h:-outer,hi-lo,outer);
        }
      }
      for(const {horizontal,b,left,reach} of ribs){
        if(horizontal)g.rect(reach,left,-reach,b);
        else g.rect(left+b,0,-b,reach);
      }
      if(!outer||active)g.stroke();
      g.clip();
      // A bend ends at the rear wall, not at the shelf edge. A straight
      // port opens into the cavity. Neither is a flat, pure-black cutout.
      const channel=Math.min(w,h);
      const vertical=(current.side22||h>w)&&!current.floor;
      const fill=vertical?[w,0]:[0,h];
      g.fillStyle=linear(0,0,...fill,...(bend?
        ['#2b211b','#4e3727','#36261e']:['#241e1b','#392c23','#241d19']));
      g.fillRect(-outer,-outer,w+2*outer,h+2*outer);
      g.save();g.globalAlpha*=bend?.5:.23;
      g.fillStyle=grainPattern();g.fillRect(-outer,-outer,w+2*outer,h+2*outer);g.restore();

      // The projection of one millimetre of depth in the front plane.
      const dir=back?-1:1,sx=dir*sa/ca,sy=-dir*se/(ce*ca);
      const depth=bend?current.d-t:pl;
      // Do not project enormous offscreen quads at near-edge-on views.
      const limit=Math.min(depth,(w+2*outer)/(Math.abs(sx)||1e-12),
        (h+2*outer)/(Math.abs(sy)||1e-12));
      const ordered=ribs.sort((a,b)=>(a.horizontal?sy:sx)*(a.left-b.left));
      // Stop each side face at the next complete divider. Partial fins
      // leave an open strip, so draw them far to near in projection.
      const run=(alongX,start,len)=>{
        const shift=alongX?sy:sx,bound=alongX?h:w;
        let z=Math.min(limit,len);
        for(const r of ordered){
          if(r.horizontal!==alongX||r.reach<(alongX?w:h)-1e-8)continue;
          const gap=shift>0?r.left-start:start-r.left-r.b;
          if(gap>=-1e-8&&Math.abs(shift)>1e-8)z=Math.min(z,Math.max(0,gap)/Math.abs(shift));
        }
        const remaining=shift>0?bound-start:start;
        return Math.min(z,remaining/(Math.abs(shift)||1e-12));
      };
      const side=sx>0?0:w,base=sy>0?0:h;
      ductWall(side,0,false,h,run(false,side,depth),sx,sy,channel);
      ductWall(0,base,true,w,run(true,base,base===0?pl:depth),sx,sy,channel);
      for(const {horizontal,b,left,reach} of ordered){
        const du=horizontal?sy:sx,dv=horizontal?sx:sy;
        const edge=left+(du>0?b:0);
        const length=Math.min(limit,pl+(detail?.ribUp&&!horizontal?reach:0));
        ductWall(horizontal?0:edge,horizontal?edge:0,horizontal,reach,
          run(horizontal,edge,length),sx,sy,channel);
        if(dv>0&&reach<(horizontal?w:h)-1e-8)
          ductWall(horizontal?reach:left,horizontal?left:reach,!horizontal,b,length,sx,sy,channel);
      }
      // Occlusion is strongest at the inside corners. Use the same short
      // falloff on both edges of a fin, including the front-on view.
      const border=Math.min(22,channel*.28),shadow=(x,y,n,sign,horizontal)=>{
        if(n<=0||border<=0)return;
        g.save();
        if(horizontal)g.transform(0,1,1,0,0,0);
        const v=border*sign;
        g.fillStyle=linear(x,0,x+v,0,'#1c100987','#27191037','#23181100');
        g.fillRect(x,y,v,n);g.restore();
      };
      for(const s of [-1,1]){
        shadow(s===1?0:w,0,h,s,false);shadow(s===1?0:h,0,w,s,true);
        for(const r of ribs)shadow(r.left+(s===1?r.b:0),0,r.reach,s,r.horizontal);
      }
      // Project the curved lip last. It hides the start of the straight
      // boards, including any fins visible through the widened mouth.
      if(outer>0)for(const lip of detail.lips){
        if(lip.inside)continue;
        lipSurface(lip,(s,a,b)=>{
          const [x,y,z]=lip.point(s,a,b);
          return [x-px+w/2+z*sx,y-py+h/2+z*sy];
        },true);
      }
      g.restore();
      // The end grain is a real board face, even with a graphite baffle.
      for(const {horizontal,b,left,reach} of ribs){
        g.save();
        if(horizontal)g.transform(0,1,1,0,0,0);
        g.translate(left,0);
        g.fillStyle=linear(0,0,b,0,'#987049','#c59b6c','#b48757','#805838');
        g.fillRect(0,0,b,reach);
        g.fillStyle=grainPattern();g.fillRect(0,0,b,reach);
        if(view.material!=='mdf')for(let a=1.6;a<b;a+=3.2)
          line([a,0],[a,reach],'#754c2860',.7);
        g.strokeStyle='#65472f';g.lineWidth=.85;g.strokeRect(0,0,b,reach);
        g.restore();
      }
    });
  }
  // Cutaway boards are solids. The full-width bottom duct uses the enclosure
  // floor and sides directly. A bent duct adds a vertical return at the rear.
  function timberDuct(A,B,stack){
    const {w,h,d,t,px,py,sw,sh,floor}=current,pl=bend?.end??current.pl;
    const C=inLocal?ductAxes29()[2]:[scale*sa,-scale*se*ca],left=px-sw/2,top=py-sh/2;
    const paintBoard=(x,y,z,u,v,f,sheet,alpha=1)=>{
      g.save();g.globalAlpha*=alpha;
      const paint=(a,b,side,isEdge)=>{
        const palette=side==='top'?['#e1ba86','#b88e5b']:side==='side'?['#b7895e','#92603a']:['#dbab75','#b38251'];
        g.fillStyle=linear(0,0,a*.6,b,...palette);g.fillRect(0,0,a,b);
        g.fillStyle=grainPattern();g.fillRect(0,0,a,b);
        if(isEdge){
          const n=Math.max(2,Math.min(11,Math.floor(Math.min(a,b)/2)));
          for(let i=1;i<n;i+=2){
            const r=i/n;
            if(a<b)line([a*r,0],[a*r,b],'#89572db3',.9);
            else line([0,b*r],[a,b*r],'#89572db3',.9);
          }
        }
        g.strokeStyle='#714a28';g.lineWidth=1.1;g.strokeRect(0,0,a,b);
      };
      face(x+(sa>=0?u:0),y,z,C,B,()=>paint(f,v,'side',sheet!=='vertical'));
      face(x,y+(se>=0?0:v),z,A,C,()=>paint(u,f,'top',sheet!=='horizontal'));
      face(x,y,z+(ca>=0?0:f),A,B,()=>paint(u,v,'front',sheet!=='upright'));
      g.restore();
    };
    // Keep the usual board/lip painters, including their grain, radii and
    // opacity. Only the assembled L-slot needs to interleave these solids
    // with the motors. Return to world coordinates before painting a motor.
    const part=(box,paint)=>{
      const center=box.slice(0,3).map((v,i)=>(v+box[i+3])/2);
      stack.push({boxes:[box],center,draw:()=>localDuct29(paint)});
    };
    const board=(x,y,z,u,v,f,...style)=>{
      if(!(u>0&&v>0&&f>0))return;
      const draw=()=>paintBoard(x,y,z,u,v,f,...style);
      if(stack)part(duct29.beam(x,y,z,u,v,f),draw);
      else draw();
    };
    const paintLip=(edge,alpha)=>{
      if(!stack)return lipBoard(edge,alpha);
      const opposite=edge.point(edge.length,t,edge.run);
      part(duct29.box(...edge.origin,...opposite),()=>lipBoard(edge,alpha));
    };
    const x0=left-(floor?0:t),width=sw+(floor?0:2*t);
    const inner=far=>detail?.lips.find(l=>l.inside&&l.far===far);
    const horizontalCut=!!(!bend&&!detail?.tall&&inner(false));
    const lips=()=>{for(const lip of detail?.lips||[])if(!lip.inside)paintLip(lip,.92)};
    const bottom=()=>{
      if(current.side22||shaped&&floor)return;
      if(floor)board(0,h-t,t,w,t,d-2*t,'horizontal',.48);
      else if(horizontalCut)paintLip(inner(true),.86);
      else board(x0,top+sh,t,width,t,pl-t,'horizontal',.86);
    };
    const shelf=()=>{
      if(current.side22)return;
      const opacity=hasRib()?(current.ribDir==='h'?.28:.65):.98;
      if(horizontalCut)return paintLip(inner(false),opacity);
      const dims=bend?bend.shelf:[x0,top-t,t,width,t,pl-t];
      board(...dims,'horizontal',opacity);
    };
    const upright=()=>{
      const opacity=detail?.returns.length ? .96-.5*Math.min(1,Math.max(0,ca/.32)) : .96;
      if(inner(false))paintLip(inner(false),opacity);
      else board(...bend.upright,'upright',opacity);
    };
    const side=right=>{
      if(shaped&&(floor||current.side22===(right?'right':'left')))return;
      if(current.side22===(right?'right':'left'))return board(right?w-t:0,t,t,t,h-2*t,d-2*t,'vertical',.19);
      if(detail?.tall&&inner(right))return paintLip(inner(right),.84);
      const corner=!floor&&horizontalCut?t:0;
      board(right?left+sw:left-t,top-corner,t,t,sh+2*corner,(floor?d-t:pl)-t,'vertical',floor?.25:.84);
    };
    if(ca<0)lips();
    if(bend&&ca<0)upright();
    if(se>=0)bottom();else shelf();
    side(sa<0);
    const finsInView=fins();
    if(current.ribDir==='h'?se>=0:sa<0)finsInView.reverse();
    for(const {x,y,b,reach,horizontal} of finsInView){
      const ext=detail?.returns.find(a=>Math.abs(a[0]+b/2-x)<.001);
      if(ext&&ca>=0)board(...ext,'vertical',.97);
      if(horizontal)board(x,y-b/2,0,reach,b,pl,'horizontal',.91);
      else board(x-b/2,y,0,b,reach,pl,'vertical',.97);
      if(ext&&ca<0)board(...ext,'vertical',.97);
    }
    if(se>=0)shelf();else bottom();
    if(bend&&ca>=0)upright();
    if(!floor){g.save();if(hasRib())g.globalAlpha*=.25;side(sa>=0);g.restore()}
    if(ca>=0)lips();
    if(!hasRib())return;
    const guides=()=>{
      const q=(x,y,z)=>P(x,y,z);
      g.save();g.setLineDash([5,4]);
      for(const {x,y} of finsInView)line(q(x,y,0),q(x,y,pl),'#b04b13',1.45);
      for(const [x,y,z,b,r,f] of detail?.returns||[]){
        const u=x+b/2;
        line(q(u,y,z),q(u,y+r-f,z),'#a3420c',1.65);
        line(q(u,y,z+f),q(u,y+r,z+f),'#a3420c',1.4);
      }
      g.setLineDash([]);
      for(const [x,y,z,b,r,f] of detail?.returns||[]){
        poly([q(x,y,z),q(x+b,y,z),q(x+b,y,z+f),q(x,y,z+f)],'#f4b65b','#793e14',1.1);
      }
      g.restore();
    };
    if(stack)return guides;
    guides();
  }
  function slotBody(A,B){
    const {sw,sh,t,px,py,pl}=current;
    if(!(sw>0&&sh>0&&pl>0))return;
    if(current.floor||current.side22||hasRib()||detail?.lips.length){timberDuct(A,B);return}
    const a=sw/2+t,b=sh/2+t,sx=sa>=0?a:-a,sy=se>=0?-b:b;
    const v=(x,y,z)=>P(px+x,py+y,z);
    const side=[v(sx,-b,0),v(sx,b,0),v(sx,b,pl),v(sx,-b,pl)];
    const top=[v(-a,sy,0),v(a,sy,0),v(a,sy,pl),v(-a,sy,pl)];
    poly(side,linear(...side[0],...side[2],'#44515e','#202a34'),'#16212a',1);
    poly(top,linear(...top[0],...top[2],se>=0?'#909eaa':'#34414e','#455362'),'#1f2a34',1);
    line(v(sx,sy,0),v(sx,sy,pl),'#b2c1cd',.85);
    slotEnd(A,B,ca<0,true);
  }
  function skeleton(w,h,d,back){
    const edges=(x,y,z,u,v,f)=>{
      const points=[[x,y,z],[x+u,y,z],[x+u,y+v,z],[x,y+v,z]].map(q=>P(...q));
      poly(points,null,f,1.12);
      return points;
    };
    const f=darkStage()?(back?'#9dbacb96':'#d6ecf9e0'):(back?'#66758275':'#486176aa');
    const t=Math.min(current.t,w*.49,h*.49,d*.49);
    const a=edges(0,0,0,w,h,f),b=edges(0,0,d,w,h,f);
    for(let i=0;i<4;i++)line(a[i],b[i],f,1.12);
    if(back){
      g.setLineDash([3,3]);
      const tint=darkStage()?'#abc7d987':'#687b905e';
      const c=edges(t,t,t,w-t*2,h-t*2,tint),e=edges(t,t,d-t,w-t*2,h-t*2,tint);
      for(let i=0;i<4;i++)line(c[i],e[i],tint);
      g.setLineDash([]);
    }
  }
  // Paint only the duct in its own coordinates. P is the exact projection
  // of the three permuted axes, so a rotated or mirrored panel needs no
  // approximation by a second, independently fitted camera.
  let duct29=null;
  function localDuct29(fn){
    if(!duct29||inLocal)return fn();
    const old=[P,ca,sa,ce,se,inLocal,current],world=P,f=duct29;
    const eye=[sa*ce,-se,-ca*ce],dot=a=>a.reduce((n,x,i)=>n+x*eye[i],0);
    try{
      P=(x,y,n=0)=>world(...f.point(x,y,n));
      current=f.local();inLocal=true;
      const x=dot(f.U),n=-dot(f.N);
      ce=Math.hypot(x,n)||1e-10;ca=n/ce;sa=x/ce;se=-dot(f.V);
      return fn()
    }finally{[P,ca,sa,ce,se,inLocal,current]=old}
  }
  function ductAxes29(){
    const o=P(0,0,0),sub=a=>a.map((x,j)=>x-o[j]);
    return [sub(P(1,0,0)),sub(P(0,1,0)),sub(P(0,0,1))]
  }
  function slotPoint29(u,v,n=0){
    return P(...duct29.point(u,v,n-separation))
  }
  function ductMouth29(){
    if(!duct29||facing25(duct29.face)<.008)return;
    const f=duct29;
    localDuct29(()=>{
      const [A,B,C]=ductAxes29();
      g.save();g.translate(-C[0]*separation,-C[1]*separation);
      if(cut||view.wire)g.globalAlpha*=.78;
      slotEnd(A,B,false,false);g.restore()
    })
  }
  function slotHandle29(){
    if(!duct29||!canvas.risElbow29||!P||boxMode())return;
    const f=duct29,active=drag?.type==='slot29',hot=active||hover==='slotMove29';
    if(facing25(f.face)<.04&&!active)return;
    if(active&&drag.wall){
      const k=drag.wall,[u,v]=PR25.dims(current,k);
      const points=[[0,0],[u,0],[u,v],[0,v]].map(([u,v])=>P(...PR25.pos(current,{face:k,u,v},separation)));
      poly(points,drag.valid?'#00a59521':'#f6553a2a',drag.valid?'#008575':'#a43815',1.8);
    }
    const [x,y]=slotPoint29(f.px,f.py);
    g.save();
    const rim=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>slotPoint29(f.px+a*f.sw/2,f.py+b*current.sh/2));
    poly(rim,hot?'#29c8c545':null,hot?'#00e7d4':'#07726f',hot?2.3:1.15);
    if(drag?.grip29){g.restore();return}
    circle(x,y,hot?12:10,hot?'#005450':'#007670','#fff',1.7);
    g.translate(x,y);
    for(let i=0;i<4;i++){
      line([0,0],[0,6],'#fff',1.35);
      poly([[-2.2,3.8],[0,6],[2.2,3.8]],null,'#fff',1.35,false);g.rotate(Math.PI/2)
    }
    g.restore();
    if(hot)portText26([x,y],(active&&drag.wall&&!drag.valid?'× ':'')+
      Dock26.names[active&&drag.wall||f.face]+' · '+Dock26.names[f.edge]+' · L '+Math.round(current.pl)+' мм',active&&!drag.valid)
  }
  function onSlotButton29(e){
    if(!duct29||!canvas.risElbow29||facing25(duct29.face)<.04)return false;
    const point=position(e),[x,y]=slotPoint29(duct29.px,duct29.py);
    return Math.hypot(x-point[0],y-point[1])<=(e.pointerType==='touch'?16:10);
  }
  function hitSlot29(e){
    if(!duct29||!canvas.risElbow29||facing25(duct29.face)<.04)return false;
    const point=position(e),f=duct29;
    const [u,v]=PR25.project(current,f.face,P,separation).uv(point),m=f.mouth;
    return Math.abs(u-m.u)<=m.w/2+2&&Math.abs(v-m.v)<=m.h/2+2?'slotMove29':false
  }
  function moveSlot29(e){
    const pt=position(e);
    if(!drag.moved&&Math.hypot(pt[0]-drag.origin[0],pt[1]-drag.origin[1])<3)return;
    drag.moved=true;
    const visible=Object.keys(PR25.dirs).filter(k=>facing25(k)>.04);
    let target=null;
    for(const k of visible){
      const [w,h]=PR25.dims(current,k),[u,v]=PR25.project(current,k,P,separation).uv(pt);
      if(u>=0&&u<=w&&v>=0&&v<=h){target={k,u,v};break}
    }
    drag.wall=target?.k;
    drag.valid=!!target&&canvas.risElbow29(target.k,target.u,target.v,'move');
    render()
  }
  // Bounds of the two parts of the same driver. A wide external flange
  // must not make the narrower internal basket intersect a nearby shelf.
  function motorBoxes(q,mount){
    const [u,v]=DW29.axes(DW29.key(q));
    const bounds=(start,end,span)=>{
      const a=DW29.point(q,start),b=DW29.point(q,end);
      a[u]-=span[0];b[u]+=span[0];a[v]-=span[1];b[v]+=span[1];
      return [...a.map((x,i)=>Math.min(x,b[i])),...a.map((x,i)=>Math.max(x,b[i]))];
    };
    const c=q.contour29;
    const ext=(s,r)=>c?Frame29.ext(c[s],c.angle):[r,r];
    const span=ext('cut',mount.cut).map(r=>Math.max(r,mount.m));
    const boxes=[bounds(mount.base,mount.base+mount.G,span)];
    if(mount.F>0)boxes.push(bounds(mount.front,mount.base,ext('frame',mount.r)));
    return boxes;
  }
  function internals(A,B,motor){
    // Draw the internal hardware in camera order before the visible
    // flanges. A side port used to be painted over the completed baffle.
    const ordered=channels=>{
      const depth=([x,y,z])=>sa*ce*x-se*y-ca*ce*z;
      const parts=motor.items||[{center:[current.x,current.y,current.depth/2],draw:motor}];
      [...parts,...channels].sort((a,b)=>depth(a.center)-depth(b.center)).forEach(o=>o.draw())
    };
    if(duct29&&bend&&!separation&&motor.items){
      const parts=motor.items.slice();
      const guides=localDuct29(()=>{
        const [u,v]=ductAxes29();
        return timberDuct(u,v,parts);
      });
      for(const part of HardwareOrder29.solids(parts,[sa*ce,-se,-ca*ce]))part.draw();
      // Divider guides, like the centreline and grips, are annotations.
      if(guides)localDuct29(guides);
      return
    }
    if(duct29){
      // Cabinet separation is applied to individual faces, in world space.
      const body=()=>localDuct29(()=>{
        const [u,v,n]=ductAxes29();
        g.save();g.translate((Pdelta[0]-n[0])*separation,(Pdelta[1]-n[1])*separation);
        timberDuct(u,v);g.restore()
      });
      const Pdelta=ductAxes29()[2],f=duct29,center=f.point(f.px,f.py,f.D/2);
      ordered([{center,draw:body}]);
      return
    }
    const {x,y,depth,pd,pl,px,py,vent}=current;
    const tube=()=>current.slot?slotBody(A,B):body28(current,true);
    if(pipes28||current.exit26){
      if(separation){motor();return}
      const list=pipes28||[current];
      ordered(list.map(t=>({center:world28(t,t.pl/2),draw:()=>t.slot?mouthSingle27(false,true):body28(t)})));
      return
    }
    if(!vent)ordered([]);
    else ordered([{center:[px,py,(bend?.end??pl)/2],draw:tube}])
  }
  // Rotationally symmetric horn. Inputs are cm², cm and litres.
  // The throat chamber is shown as a frustum of equal acoustic volume.
  function profile(){
    const {horn,s1,s2,len,diam,vtc,profile}=current;
    if(!horn||!(s1>0&&s2>0&&len>0))return null;
    if(!(diam>0&&vtc>=0&&s2>=s1&&['con','exp'].includes(profile)))return null;
    const g=TaperProject.dimensions(current),radius=u=>1000*g.radius_m(u);
    const chamber=1000*g.spacing_m,length=1000*g.length_m;
    return {r0:1000*g.baseRadius_m,r1:radius(0),r2:radius(1),chamber,length,end:-chamber-length,radius};
  }
  function drawHorn(horn){
    const {x,y}=current,{r0,r1,r2,chamber,length,end,radius}=horn;
    // Use the surface normal to split every frustum at its two tangents.
    // Azimuth q=0 faces the viewer. The cutaway removes the near half.
    const k=Math.hypot(sa*ce,se),axis=Math.atan2(-se,sa*ce);
    const sn=Math.sin(axis);
    const section=cut&&k>.12;
    const ring=(z,r,q)=>P(x+r*Math.cos(axis+q),y+r*Math.sin(axis+q),z);
    const grey=n=>{
      const v=Math.max(0,Math.round(n));
      return 'rgb('+v+','+Math.round(v*1.1)+','+Math.round(v*1.23)+')';
    };
    const bands=[];
    const add=(a,b,ra,rb,u,mode)=>bands.push({a,b,ra,rb,u,mode});
    if(chamber>0)add(0,-chamber,r0,r1,0,'adapter');
    const count=38;
    for(let i=0;i<count;i++){
      const u=i/count,v=(i+1)/count;
      add(-chamber-u*length,-chamber-v*length,radius(u),radius(v),v,'bell');
    }
    const hot=(drag?drag.target:hover)==='horn';
    const lip=Math.min(r2*.075,Math.max(3,r2*.032));
    const lipLength=Math.min(lip*1.6,length*.025);
    add(end+lipLength,end,radius(1-lipLength/length),r2+lip,1,'lip');
    function surface({a,b,ra,rb,u,mode}){
      const offset=ca*ce*(rb-ra)/Math.max(.00001,a-b);
      const beta=Math.acos(Math.max(-1,Math.min(1,offset/Math.max(1e-8,k))));
      const z=(a+b)*.5,r=Math.max(ra,rb);
      const color=(...values)=>linear(...ring(z,r,Math.PI*1.5),...ring(z,r,Math.PI*.5),...values);
      function strip(l,h,outer){
        if(h-l<1e-6)return;
        const n=Math.max(2,Math.ceil((h-l)*19));
        const first=[],last=[];
        for(let i=0;i<=n;i++){
          const q=l+(h-l)*i/n;
          first.push(ring(a,ra,q));last.push(ring(b,rb,q));
        }
        let material;
        if(mode==='lip'){
          material=hot?'#ff8b38':color('#803413','#ed873c','#8c3818','#d97028','#ffae62');
        }else if(outer){
          const shades=[40,91,67,48,38,31,24,18,14,24];
          if(sn*sa>0||sa<0)shades.reverse();
          material=color(...shades.map(v=>grey(v*(mode==='adapter'?.69:1))));
        }else{
          const bright=.21+.79*Math.pow(u,1.55);
          const shades=[21,16,19,25,32,49,61,44];
          if(sa<0)shades.reverse();
          material=color(...shades.map(v=>grey(v*bright)));
        }
        poly(first.concat(last.reverse()),material,material,.96);
      }
      const half=Math.PI*.5;
      if(section){
        const edge=Math.max(beta,half);
        strip(edge,tau-edge,false);
        strip(half,beta,true);strip(tau-beta,tau-half,true);
      }else{
        strip(beta,tau-beta,false);strip(-beta,beta,true);
      }
    }
    const flange=(z,r,s)=>{
      const points=[];
      const lo=section?Math.PI/2:0,span=section?Math.PI:tau;
      for(let i=0;i<=128;i++)points.push(ring(z,r,lo+span*i/128));
      poly(points,null,s,Math.max(1,scale*r*.008),false);
    };
    function rim(z,inner,outer,color){
      const pts=[],lo=section?Math.PI/2:0,span=section?Math.PI:tau;
      for(let i=0;i<=128;i++)pts.push(ring(z,outer,lo+span*i/128));
      for(let i=128;i>=0;i--)pts.push(ring(z,inner,lo+span*i/128));
      poly(pts,color,color,.5);
    }
    const metal=linear(...ring(end,r2,Math.PI*1.5),...ring(end,r2,Math.PI*.5),
      '#873c1a','#faad66','#b85b1e','#f59643','#9b4515');
    if(ca<0)rim(end,r2,r2+lip,metal);
    if(ca>=0&&!section){
      if(!chamber)rim(0,Math.min(r0,r1),Math.max(r0,r1),'#151921');
      const points=Array.from({length:112},(_,i)=>ring(-chamber,r1,tau*i/112));
      poly(points,'#05080cdc','#16191e',1);
    }
    if(ca<0)bands.reverse();
    bands.forEach(surface);
    if(section){
      for(const q of [Math.PI/2,Math.PI*1.5]){
        const outline=[ring(0,r0,q),...bands.filter(b=>b.mode!=='lip')
          .sort((a,b)=>b.b-a.b).map(b=>ring(b.b,b.rb,q))];
        poly(outline,null,'#ee853b',1.65,false);
      }
      flange(-chamber,r1,'#ffb46e');
      poly([P(x,y,-chamber),P(x,y,end)],null,'#f3a7619e',.9,false);
    }
    if(ca>=0)rim(end,r2,r2+lip,hot?"#ff8b38":metal);
    if(ca>0||section){
      flange(end,r2+lip,'#54260f');
      flange(end,r2+lip*.5,hot?'#ff9e54':'#f18a42');
      flange(end,r2,'#19191d');
    }
  }
  const wedgeLabels=[];
  // Only attach dimension arrows to silhouette segments. A foreshortened
  // or hidden edge still has its true length in the compact reference list.
  function outlineSizes({groups,lo,hi,plan}){
    const en=globalThis.irisLanguage?.english,unit=en?' mm':' мм';
    const value=mm=>String(Number(mm.toFixed(2))).replace('.',en?'.':',');
    const number=({strip})=>strip==null?'':(en?' #':' №')+(strip+1);
    function title(row){
      const {axis,span,lines}=row;
      if(span)return (en?'Overall ':'Габарит ')+'XYZ'[axis];
      if(axis===-1)return (en?'Slope':'Скос')+number(row);
      const v=lines[0].from;
      if(row.strip==null&&plan!==undefined)
        return (en?['Width','Height','Depth']:['Ширина','Высота','Глубина'])[axis];
      const pairs=en?[['Left','Right'],['Top','Bottom'],['Front','Rear']]:
        [['Слева','Справа'],['Верх','Низ'],['Фасад','Сзади']];
      const k=plan?(axis===0?2:0):axis===1?2:1;
      const name=Math.abs(v[k]-lo[k])<1e-6?pairs[k][0]:Math.abs(v[k]-hi[k])<1e-6?pairs[k][1]:(en?'Edge':'Ребро');
      return name+' · '+'XYZ'[axis]
    }
    const pts=groups.flatMap(row=>row.lines.map(l=>P(...l.from)));
    const busy=(x,y,rx,ry)=>x-rx<4||x+rx>W-4||y-ry<4||y+ry>H-4||
      (y-ry<50&&x+rx>W-240)||(x-rx<54&&y-ry<116)||
      wedgeLabels.some(l=>Math.abs(l.x-x)<l.rx+rx+5&&Math.abs(l.y-y)<l.ry+ry+4);
    g.save();
    g.font='600 '+(W<400?10:12)+'px "Segoe UI", Arial, sans-serif';
    g.textAlign='center';g.textBaseline='middle';
    const dark=darkStage(),ink=dark?'#eaf7ff':'#253d4a',stroke=dark?'#bbd4df':'#4c6472';
    function tag(x,y,angle,half,text,row,ref){
      g.save();g.translate(x,y);g.rotate(angle);
      g.fillStyle=dark?'#162b39ef':'#f9fcfbed';
      g.beginPath();g.roundRect(-half,-9,2*half,18,4);g.fill();
      g.fillStyle=ink;g.fillText(text,0,-.5);g.restore();
      const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
      wedgeLabels.push({x,y,rx:c*half+s*9,ry:s*half+c*9,mm:row.mm,text,ref,span:!!row.span})
    }
    // Equal lengths may belong to different directions (regular prisms).
    // Prefer the visible candidate, retaining the correct axis for its label.
    const unique=items=>items.filter((r,i)=>!items.slice(0,i).some(b=>Math.abs(b.mm-r.mm)<1e-6));
    const pending=[],placed=[];
    for(const row of groups){
      if(placed.some(g=>Math.abs(g.mm-row.mm)<1e-6))continue;
      const label=(row.axis<0?(en?'Slope ':'Скос '):'')+value(row.mm)+unit;
      const half=(g.measureText(label).width+10)/2;
      let best=null;
      for(const l of row.lines){
        const a=P(...l.from),b=P(...l.to),dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
        if(len<2*half+18||best&&len<=best.len)continue;
        const c=dx/len,s=dy/len;
        let min=0,max=0;
        for(const p of pts){
          const d=(p[0]-a[0])*s-(p[1]-a[1])*c;
          min=Math.min(min,d);max=Math.max(max,d);
          if(min<-.01&&max>.01)break
        }
        if(min<-.01&&max>.01)continue;
        const side=max>.01?-1:1,nx=s*side,ny=-c*side;
        const move=(p,r)=>[p[0]+nx*r,p[1]+ny*r];
        const u=move(a,22),v=move(b,22),x=(u[0]+v[0])/2,y=(u[1]+v[1])/2;
        if(busy(x,y,Math.abs(c)*half+Math.abs(s)*9,Math.abs(s)*half+Math.abs(c)*9))continue;
        if([u,v].some(([x,y])=>x<2||x>W-2||y<2||y>H-2))continue;
        best={a,b,move,u,v,x,y,len,angle:Math.atan2(dy,dx)}
      }
      if(!best){pending.push(row);continue}
      const {a,b,move,u,v,x,y,angle,len}=best;
      for(const p of [a,b])line(move(p,4),move(p,26),stroke,.85);
      line(u,v,stroke,.9);
      g.save();g.translate(x,y);g.rotate(angle);
      for(const k of [-1,1]){
        const t=k*len/2;
        poly([[t,0],[t-k*5,-1.9],[t-k*5,1.9]],stroke)
      }
      g.restore();
      placed.push(row);
      tag(x,y,Math.abs(angle)>Math.PI/2?angle-Math.PI:angle,half,label,row,false)
    }
    for(const row of unique(pending)){
      if(placed.some(g=>Math.abs(g.mm-row.mm)<1e-6))continue;
      const text=title(row)+'   '+value(row.mm)+unit,half=(g.measureText(text).width+12)/2;
      columns:for(const x of [W-half-12,half+12])for(let y=66;y<H-16;y+=24){
        if(!busy(x,y,half,9)){tag(x,y,0,half,text,row,true);break columns}
      }
    }
    g.restore()
  }

  function dimension(a,b,mm,prefix="",edge=false){
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    if(length<43)return;
    const sign=(dy*((a[0]+b[0])/2-X)-dx*((a[1]+b[1])/2-Y))<0?-1:1;
    const nx=dy/length*sign,ny=-dx/length*sign;
    const shift=(p,h)=>[p[0]+nx*h,p[1]+ny*h],tint=darkStage()?'#c2d6e5':'#728292';
    const offset=W<400?18:22;
    const p=shift(a,offset),q=shift(b,offset);
    g.save();
    g.lineCap='round';
    for(const point of [a,b])line(shift(point,5),shift(point,offset+5),darkStage()?'#b2ccddd0':'#8694a3aa',.9);
    g.translate((p[0]+q[0])/2,(p[1]+q[1])/2);
    let angle=Math.atan2(dy,dx);
    if(angle>Math.PI/2-.0001)angle-=Math.PI;
    if(angle<-Math.PI/2-.0001)angle+=Math.PI;
    g.rotate(angle);
    const label=edge?String(Number(mm.toFixed(2))).replace('.',globalThis.irisLanguage?.english?'.':',')+
      (length>88?(globalThis.irisLanguage?.english?' mm':' мм'):''):prefix+Number(mm.toFixed(1))+(length>88?' мм':'');
    g.font='500 '+(W<400?10:12)+'px "Segoe UI", Arial, sans-serif';
    g.textAlign='center';g.textBaseline='middle';
    let half=(g.measureText(label).width+11)/2;
    if(edge){
      const rx=(Math.abs(dx)*half+Math.abs(dy)*9)/length,ry=(Math.abs(dy)*half+Math.abs(dx)*9)/length;
      wedgeLabels.push({x:(p[0]+q[0])/2,y:(p[1]+q[1])/2,rx,ry,mm})
    }
    for(const sign of [-1,1]){
      const x=sign*length/2;
      if(length/2>half)line([x,0],[sign*half,0],tint,.94);
      poly([[x,0],[x-sign*5,-1.7],[x-sign*5,1.7]],tint);
    }
    g.fillStyle=darkStage()?'#e4f2fb':'#455667';g.fillText(label,0,-.7);
    g.restore();
  }


  
  // The BP camera uses the same canvas, local panel textures and driver assembly.
  let bpPins29={},bpZones29=[];
  function pickBP29([x,y]){
    // Projected hit areas can overlap. Prefer the closest grip, then paint order.
    let nearest=null,limit=13;
    for(const k of Object.keys(bpPins29).reverse()){
      const [u,v]=bpPins29[k].pt,distance=Math.hypot(u-x,v-y);
      if(distance<limit){nearest=k;limit=distance}
    }
    if(nearest!==null)return nearest;
    for(const z of bpZones29){
      if(z.path&&g.isPointInPath(z.path,x*canvas.width/W,y*canvas.height/H))return z.key;
      if(z.seg){
        const [[u,v],[a,b]]=z.seg,dx=a-u,dy=b-v;
        const t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
        if(Math.hypot(x-u-t*dx,y-v-t*dy)<=z.r)return z.key
      }
    }
    return false
  }
  function slideBP29(e){
    const t=drag,[x,y]=position(e),dx=x-t.q[0],dy=y-t.q[1];
    if(!t.moved&&Math.hypot(dx,dy)<3)return;
    const [u,v]=t.vec;t.moved=true;t.on(t,'move',(dx*u+dy*v)/(u*u+v*v));render()
  }
  function paintBP29(A,B,C){
    const {w,h,d,t,diam}=current,{g:geo,names}=view.bp29,{cut:x,front,rear}=geo;
    const open=cut||view.wire||!!separation,s=separation;
    const hot=drag?.type==='bp29'?drag.key:hover;
    bpPins29={};bpZones29=[];boxHUD=null;
    const hit=(key,pts)=>{
      const path=new Path2D();pts.forEach(([u,v],i)=>i?path.lineTo(u,v):path.moveTo(u,v));path.closePath();
      bpZones29.unshift({key,path})
    };
    const add=(key,pt,vector,value,cap='')=>{
      const vec=Math.hypot(...vector)<.25*scale?(key==='d'||key==='lf'||key==='lr'||key==='h'?[0,-scale]:[key==='left'?-scale:scale,0]):vector;
      bpPins29[key]={vec,pt,value,cap}
    };
    const board=(u,v,z,a,b,c,axis,key,alpha=1)=>{
      const i=u+(sa>0?a:0),j=v+(se>0?0:b),k=z+(ca>0?0:c);
      const points=[[i,v,z],[i,v+b,z],[i,v+b,z+c],[i,v,z+c]].map(q=>P(...q));
      const top=[[u,j,z],[u+a,j,z],[u+a,j,z+c],[u,j,z+c]].map(q=>P(...q));
      const side=[[u,v,k],[u+a,v,k],[u+a,v+b,k],[u,v+b,k]].map(q=>P(...q));
      g.save();
      const colors=[['#444b55','#22272f','#15181d'],['#737b84','#646b73','#525860'],['#505862','#414852','#303640']];
      function surface(n,pt,E,F,U,V,loop){
        if(view.wire){
          poly(loop,null,darkStage()?'#d4ecffaa':'#2638488c',.9);
          return
        }
        g.globalAlpha=alpha;
        face(...pt,E,F,()=>{
          if((front.slot||rear.slot)&&axis===2&&!key&&n===2){
            g.beginPath();g.rect(0,0,U,V);
            for(const a of [front,rear])if(a.slot){
              const {width,height}=a.slot;
              g.rect(a.x-width/2,a.y-height/2,width,height)
            }
            g.clip('evenodd')
          }
          if(key==='divider'&&!n){
            g.beginPath();g.rect(0,0,U,V);g.arc(U/2,V/2,Math.max(1,current.cut||diam*.88)/2,0,tau);g.clip('evenodd');
          }
          panel(U,V,colors[n],false,n===1?(se>0?'top':'bottom'):n===0?'side':'front',n!==axis)
        });
        if(key===hot){g.globalAlpha=.23;poly(loop,'#07e9dd','#075858',1.65)}
      }
      surface(0,[i,v,z],C,B,c,b,points);
      surface(1,[u,j,z],A,C,a,c,top);
      surface(2,[u,v,k],A,B,a,b,side);
      g.restore();
      if(key){
        if(axis===0){hit(key,side);hit(key,points)}
        if(axis===1&&(!open||view.resize))hit(key,top);
        if(axis===2&&view.resize)hit(key,side);
      }
    };
    const left=[-s,t,t,t,h-2*t,d-2*t,0,'left'],right=[w-t+s,t,t,t,h-2*t,d-2*t,0,'right'];
    const cap=[0,-s,t,w,t,d-2*t,1,'h'],floor=[0,h-t+s,t,w,t,d-2*t,1,''];
    const back=[0,0,d-t+s,w,h,t,2,'d'],faceplate=[0,0,-s,w,h,t,2,''];
    const far=[sa>=0?left:right,se>=0?floor:cap,ca>=0?back:faceplate],near=[sa>=0?right:left,se>=0?cap:floor,ca>=0?faceplate:back];
    far.forEach(a=>board(...a));
    const ribs=RISSceneSolids.braces(current,s,[sa*ce,-se,-ca*ce],P,g,view);
    const tubes=[rear,front].filter(o=>o.D).map(o=>({px:o.x,py:o.y,pd:o.D,pl:o.L,portWall26:'front',key:o===front?'lf':'lr'}));
    const mouth=a=>face(a.px,a.py,-s,A,B,()=>tubeMouth29(a,hot===a.key));
    function body(a){
      body28(a);
      const u=point28(a,0),v=point28(a,a.pl);
      const o=a.key==='lf'?front:rear;
      bpZones29.unshift({key:a.key,seg:[u,v],r:Math.max(9,(a.pd/2+3)*scale)});
      add(a.key,v,C,a.pl,' · Ø '+a.pd+' · '+o.fb.toFixed(1).replace('.',',')+' Гц')
    }
    function slotBody(a){
      if(!a.slot)return;
      const depth=([X,Y,Z,U,V,K])=>(X+U)*sa*ce-(Y+V)*se-(Z+K)*ca*ce;
      const boards=[...a.slot.boards].sort((a,b)=>depth(a)-depth(b));
      for(const box of boards){
        const [X,Y,Z,U,V,K]=box;
        if(K>Z)board(X,Y,Z,U-X,V-Y,K-Z,U-X>t?1:0,'')
      }
    }
    if(open){
      ribs.filter(m=>!m.near).forEach(m=>m.paint());
      if(ca<0)tubes.forEach(body);
      slotBody(sa<0?front:rear);
      const mount=RISSceneSolids.mounting(current);
      const driver=RISSceneSolids.assembly({...current,x:d/2,y:h/2},mount,g,(u,v,Z)=>P(x+t-Z,v,u),C,B,sa,-ca,ce,se,0,hot==='divider',true);
      const cone=()=>driver.outside(()=>{
        if(!paintPiston?.(g,current,diam/2,scale,Math.min(3,window.devicePixelRatio||1),sa,-ca,ce,se,hot==='divider'))speaker(diam/2,false)
      });
      if(sa>=0)driver.inside();else cone();
      board(x,t,t,t,h-2*t,d-2*t,0,'divider',view.wire?.2:.94);
      if(sa>=0)cone();else driver.inside();
      bpZones29.unshift({key:'divider',seg:[P(x+t,h/2,d/2),P(x+t-current.depth,h/2,d/2)],r:Math.max(12,diam*scale*.21)});
      slotBody(sa>=0?front:rear);
      if(ca>=0)tubes.forEach(body);
      ribs.filter(m=>m.near).forEach(m=>m.paint());
    }
    near.forEach(a=>board(...a,open?(s?.38:.085):1));
    if(ca>0)tubes.forEach(mouth);
    if(ca>0)for(const a of [front,rear])if(a.slot)face(a.x,a.y,-s,A,B,()=>{
      const {width,height}=a.slot;
      g.save();g.beginPath();g.rect(-width/2,-height/2,width,height);
      g.fillStyle='#082530';g.globalAlpha=open?.48:1;g.fill();
      g.strokeStyle='#0bd9ca';g.lineWidth=1.7/scale;g.stroke();g.restore()
    });
    if(open)for(const a of tubes){
      const o=point28(a,0),e=point28(a,a.pl);
      bpZones29.unshift({key:a.key,seg:[o,e],r:Math.max(9,(a.pd/2+3)*scale)});
      if(hot===a.key)plane28(a,a.pl,()=>circle(0,0,a.pd/2+3,'#27ddc45a','#00736f',3));
    }
    if(!open&&ca>0)for(const a of tubes){
      const v=point28(a,0);bpZones29.unshift({key:a.key,seg:[v,v],r:Math.max(9,a.pd*.55*scale)});
      add(a.key,v,C,a.pl,' · Ø '+a.pd)
    }
    const z=ca>=0?-s:d+s,opposite=ca>=0?d+s:-s;
    const u=sa>=0?w+s:-s,Y0=se>=0?h+s:-s;
    if(view.dims||view.resize){
      dimension(P(-s,Y0,z),P(w+s,Y0,z),w);
      const sideZ=ca>0?d+s:-s;dimension(P(u,-s,sideZ),P(u,h+s,sideZ),h);
      dimension(P(u,Y0,opposite),P(u,Y0,z),d);
    }
    add('left',P(-s,h*.58,z),A.map(a=>-a),rear.width,' · '+rear.V.toFixed(2).replace('.',',')+' л');
    add('right',P(w+s,h*.58,z),A,front.width,' · '+front.V.toFixed(2).replace('.',',')+' л');
    add('h',P(w*.42,-s,z),B.map(v=>-v),h);
    add('d',P(u,h*.3,d+s),C,d);
    add('w',P(w*.5,h+s,z),A,w);
    if(open)add('divider',P(x+t/2,h*.105,ca>=0?t:d-t),A,x,' · '+rear.V.toFixed(1).replace('.',',')+' / '+front.V.toFixed(1).replace('.',',')+' л');
    if(still)return;
    canvas.bp29Anchors=bpPins29;
    window.bpRepaint29=()=>{if(current?.bp22)render()};
    const movement=window.irisMotion29;
    if(movement?.arrow&&movement.air&&(open||ca>0))for(const a of tubes){
      movement.arrow(g,point28(a,0),point28(a,-12),movement.air[a.key==='lf'?0:1],scale)
    }
    for(const [key,item] of Object.entries(bpPins29)){
      if(!(view.dims||view.resize||key===hot))continue;
      const {pt,vec}=item,selected=key===hot;
      g.save();g.translate(...pt);g.rotate(Math.atan2(vec[1],vec[0]));
      const r=selected?11:view.resize?10:8;
      circle(0,0,r,selected?'#c75411':'#075354e5','#fff',1.2);
      line([-5,0],[5,0],'#fff',1.2);
      for(const sign of [-1,1])poly([[sign*2.7,-2.5],[sign*5,0],[sign*2.7,2.5]],null,'#fff',1.3,false);
      g.restore()
    }
    const info=bpPins29[hot];
    if(info){
      const [u,v]=info.pt;
      g.save();g.font='600 12px "Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';
      const text=names[hot]+' · '+(+info.value.toFixed(2)).toLocaleString('ru-RU')+' мм'+info.cap;
      const ww=Math.min(W-12,g.measureText(text).width+24),cx=Math.max(ww/2+6,Math.min(W-ww/2-6,u)),cy=v>46?v-29:v+29;
      g.fillStyle=drag?.warning?'#923d14':'#102b38f6';g.beginPath();g.roundRect(cx-ww/2,cy-13,ww,26,6);g.fill();
      g.fillStyle='#fff';g.fillText(text,cx,cy,ww-14);g.restore()
    }
  }
  function exitPoint26(z=0,u=current.px,v=current.py){
   return P(...Dock26.pos(current,z-separation,u,v))
  }
  const wall28=t=>t.portWall26||'front';
  const world28=(t,z=0,u=t.px,v=t.py)=>PR25.pos(current,{face:wall28(t),u,v},separation-z);
  const point28=(...args)=>P(...world28(...args));
  function plane28(t,z,draw){
    const m=PR25.project(current,wall28(t),P,separation);
    if(Math.abs(m.det)<1e-8)return;
    const o=point28(t,z);
    g.save();g.transform(m.a,m.b,m.c,m.d,...o);draw();g.restore()
  }
  // Orthographic projection of elliptic rings. Cull with the local
  // surface normal, then paint from far to near, including on a sloping
  // baffle. Only the facing mouth closes the shell.
  function flaredBody15(t,m,front){
    const {a,b,c,proj}=m,rx=t.pd/2+3,ry=Tube29.height(t)/2+3;
    const det=(x,y)=>x[0]*y[1]-x[1]*y[0];
    const eye=[det(b,c),det(c,a),det(a,b)],norm=Math.hypot(...eye);
    if(!(norm>0))return;
    // z increases into the cabinet. A visible outside mouth therefore
    // puts the camera at negative z in the local tube basis.
    const dir=(front?-1:1)*(eye[2]<0?-1:1)/norm;
    const [ex,ey,ez]=eye.map(v=>v*dir);
    const N=Math.max(40,Math.min(96,Math.ceil(1.4*Math.max(rx,ry)*scale)));
    const M=Math.max(10,Math.min(32,Math.ceil(Math.max(Bell29.inside(t),Bell29.outside(t))*scale*.7)));
    const circle=Array.from({length:N},(_,j)=>[Math.cos(tau*j/N),Math.sin(tau*j/N)]);
    const faces=[];
    let last,prev;
    for(const [z,r,slope] of TubeSkin15.rings(t,M)){
      const [x,y]=proj(z);
      const pts=circle.map(([u,v])=>[x+(rx+r)*u*a[0]+(ry+r)*v*b[0],y+(rx+r)*u*a[1]+(ry+r)*v*b[1]]);
      if(last){
        const Z=(z+prev[0])/2,X=rx+(r+prev[1])/2,Y=ry+(r+prev[1])/2;
        const dr=(r-prev[1])/(z-prev[0]);
        for(let i=0;i<N;i++){
          const j=(i+1)%N,u=(circle[i][0]+circle[j][0])/2,v=(circle[i][1]+circle[j][1])/2;
          const nx=u/X,ny=v/Y,nz=-dr*(u*nx+v*ny);
          const dot=nx*ex+ny*ey+nz*ez;
          if(dot<0)continue;
          const len=Math.hypot(nx,ny,nz);
          const light=(dot*.68-(nx*a[1]+ny*b[1]+nz*c[1])*.65/scale)/len;
          const grey=Math.round(29+109*Math.max(0,light)+56*Math.max(0,light)**12);
          faces.push([ex*X*u+ey*Y*v+ez*Z,[last[i],last[j],pts[j],pts[i]],'rgb('+grey+','+(grey+10)+','+(grey+19)+')'])
        }
      }
      last=pts;prev=[z,r,slope]
    }
    faces.sort((a,b)=>a[0]-b[0]);
    g.save();g.lineJoin='round';
    for(const [,pts,col] of faces)poly(pts,col,col,.86);
    if(Math.abs(m.det)>.0005*scale*scale){
      g.transform(...a,...b,...proj(front?0:t.pl));
      tubeMouth29(t,false,!front,m)
    }
    g.restore()
  }
  function body28(t,local=false){
    const m=tubeAxes29(t,local),{a,b,c,proj}=m;
    const front=local?ca*ce>0:facing25(wall28(t))>0;
    if(Bell29.on(t)&&!Bell29.problem(t,current.t))return flaredBody15(t,m,front);
    const ro=Bell29.outside(t),ri=Bell29.inside(t),co=ro?Math.max(current.t,ro):0;
    const layers=[[0,co,ro],[co,t.pl-ri,0],[t.pl-ri,t.pl,ri]].filter(([u,v])=>v-u>1e-8);
    if(front)layers.reverse();
    const length=Math.hypot(...c);
    // Tangency, rather than a fixed tessellation colour order, sets the
    // silhouette of an oval duct at every azimuth. Include both collars.
    for(const [z0,z1,r] of layers){
      const rx=t.pd/2+3+r,ry=Tube29.height(t)/2+3+r;
      const end=proj(front?z0:z1);
      if(length>1e-8){
        const normal=[-c[1]/length,c[0]/length];
        if(normal[1]<0)normal.forEach((v,i)=>normal[i]=-v);
        const dot=(u,v)=>u[0]*v[0]+u[1]*v[1];
        const A=rx*dot(normal,a),B=ry*dot(normal,b),wide=Math.hypot(A,B),phi=Math.atan2(B,A);
        const offset=u=>a.map((v,i)=>rx*v*Math.cos(u)+ry*b[i]*Math.sin(u));
        const grad=linear(...end.map((v,i)=>v-wide*normal[i]),...end.map((v,i)=>v+wide*normal[i]),
          '#35404a','#8695a3','#bac4cb','#818e9a','#576371','#354150','#212c39','#111a26','#2e3946');
        const sign=dot(offset(phi+Math.PI/2),c)>0?1:-1,hull=[];
        for(const [z,j] of [[z1,0],[z0,1]]){
          const center=proj(z);
          for(let i=0;i<=36;i++){
            const off=offset(phi+sign*Math.PI*(i/36+j));
            hull.push(center.map((v,k)=>v+off[k]))
          }
        }
        poly(hull,grad,'#25313d',.72)
      }
      if(Math.abs(m.det)>.0005*scale*scale){
        g.save();g.transform(...a,...b,...end);
        if(front?z0===0:z1===t.pl)tubeMouth29(t,false,!front,m);
        else{
          g.beginPath();g.ellipse(0,0,rx,ry,0,0,tau);
          g.fillStyle=linear(-rx,-ry,rx,ry,'#84909e','#364352','#1b2735');
          g.fill();g.strokeStyle='#202e3b';g.lineWidth=.85;g.stroke()
        }
        g.restore()
      }
    }
  }
  function flange28(t){
    if(facing25(wall28(t))<=.008)return;
    const active=t===pipes28[0],target=drag?drag.target:hover;
    const hot=active?(target==='port'||target==='mouth26'):target==='tube28:'+t.tubeId28;
    plane28(t,0,()=>tubeMouth29(t,hot));
    if(active&&drag?.type==='dock27'){
      const [w,h]=PR25.dims(current,wall28(t));
      g.save();g.setLineDash([5,4]);
      line(point28(t,0,0),point28(t,0,w),'#88ead7',1.25);
      line(point28(t,0,t.px,0),point28(t,0,t.px,h),'#88ead7',1.25);g.restore()
    }
  }
  function marks28(){
    g.save();g.font='600 11px system-ui';g.textAlign='center';g.textBaseline='middle';
    for(let i=pipes28.length-1;i>=0;i--){
      const t=pipes28[i];
      if(facing25(wall28(t))<=.05)continue;
      const [x,y]=point28(t),over=hover==='tube28:'+t.tubeId28&&!drag;
      const colour=['','#f6a54a','#4cddbe','#c8a9ff','#ff839a'][t.tubeId28]||'#b6e4fb';
      circle(x,y,10,colour,!i||over?'#fff':'#102231',!i?2:1.3);
      g.fillStyle='#132230';g.fillText(String(t.tubeId28??i+1),x,y);
      if(i&&over){
        const label='№'+t.tubeId28+' · '+Tube29.text(t,Math.round)+' мм';
        const width=Math.ceil(g.measureText(label).width+18),left=Math.max(6,Math.min(W-width-6,x-width/2));
        const dy=Math.max(30,.58*Tube29.height(t)*scale+19),top=Math.max(6,Math.min(H-30,y+(y-dy<50?dy:-dy)-12));
        g.fillStyle='#15343ff5';g.beginPath();g.roundRect(left,top,width,24,6);g.fill();
        g.fillStyle='white';g.fillText(label,left+width/2,top+12)
      }
    }
    g.restore()
  }
  function pickPipe28(e){
    if(!canvas.risDock27&&typeof onPortMove!=='function')return false;
    const p=position(e),[x,y]=p;
    let index=-1,best=Infinity;
    for(const [i,t] of pipes28.entries()){
      const k=wall28(t);
      if(facing25(k)<=.05)continue;
      const [cx,cy]=point28(t),dist=Math.hypot(x-cx,y-cy);
      const [u,v]=PR25.project(current,k,P,separation).uv(p);
      if((dist<=10||Tube29.hit(t,u-t.px,v-t.py))&&dist<best){best=dist;index=i}
    }
    if(index<0)return false;
    if(index===0&&best>10){
      const h=hitHandle(e);if(h)return h
    }
    const t=pipes28[index],k=wall28(t);
    if(index>0){
      if(!canvas.risTube20)return false;
      if(e.type!=='pointerdown'||canvas.risCanPipe38?.(e))return 'tube28:'+t.tubeId28;
      canvas.risTube20(index-1);
      if(!pipes28||pipes28[0].tubeId28!==t.tubeId28)return false
    }
    return k==='front'?'port':'mouth26'
  }
  function mouth26(){
   if(pipes28){pipes28.forEach(flange28);return}
   if(!current?.exit26)return;
   const actual=current;
   try{
    if(!actual.slot)for(const tube of actual.ports20||[]){
     current={...actual,...tube,ports20:null};mouthSingle27(true)
    }
   }finally{current=actual}
   mouthSingle27(false)
  }
  function mouthSingle27(extra,onlyBody=false){
   const q=current,k=q.portWall26,front=facing25(k)>.008;
   const exposed=cut||view.wire||separation;
   if(!front&&!onlyBody&&!separation)return;
   if(!q.slot){
     if(separation)body28(q);
     if(front)plane28(q,0,()=>tubeMouth29(q,!extra&&(drag?.target||hover)==='mouth26'));
     return
   }
   const uv=PR25.project(q,k,P,separation),hot=!extra&&(drag?.target||hover)==='mouth26';
   const shell=(z,inner,fill,edge)=>{
    const a=inner?(q.slot?q.sw:q.pd):Dock26.u(q),b=inner?(q.slot?q.sh:Tube29.height(q)):Dock26.v(q);
    const o=exitPoint26(z);g.save();g.transform(uv.a,uv.b,uv.c,uv.d,o[0],o[1]);
    g.beginPath();if(q.slot)g.rect(-a/2,-b/2,a,b);else g.ellipse(0,0,a/2,b/2,0,0,tau);
    g.fillStyle=fill;g.fill();g.strokeStyle=edge;g.lineWidth=Math.max(.6,1.3/scale);g.stroke();g.restore()
   };
   const end=z=>{shell(z,false,'#617488',hot?'#ffbf6a':'#a0b7c8');shell(z,true,'#101c24','#142532')};
   g.save();
   if(onlyBody||separation){
    const n=q.slot?4:32,a=Dock26.u(q)/2,b=Dock26.v(q)/2;
    const corner=(i,z)=>exitPoint26(z,q.px+a*(q.slot?(i===0||i===3?-1:1):Math.cos(i*tau/n)),q.py+b*(q.slot?(i<2?-1:1):Math.sin(i*tau/n)));
    const ring=Array.from({length:n},(_,i)=>[corner(i,0),corner((i+1)%n,0),corner((i+1)%n,q.pl),corner(i,q.pl)]);
    end(front?q.pl:0);g.globalAlpha=.72;
    ring.forEach((v,i)=>poly(v,'hsl(208 28% '+(34+9*Math.sin(i*tau/n))+ '%)',q.slot?'#274862':'#35546c',.4));g.globalAlpha=1
   }
   end(front?0:q.pl);
   if(!onlyBody&&hot&&front){
    g.setLineDash([5,4]);line(exitPoint26(0,0),exitPoint26(0,Dock26.width(q)),'#88ead7',1.25);
    line(exitPoint26(0,q.px,0),exitPoint26(0,q.px,Dock26.height(q)),'#88ead7',1.25);g.setLineDash([])
   }
   g.restore()
  }
  function pickExit26(e){
   if(current?.exit26&&typeof onResize==='function'){
    if(!current.slot){const h=hitHandle(e);if(h)return h}
    const a=exitLength26(),[u,v]=position(e);
    if(a&&Math.hypot(u-a.tip[0],v-a.tip[1])<10)return 'length';
   }
   if(pipes28)return pickPipe28(e);
   if(!current?.exit26)return false;
   const [x,y]=position(e);
   if(facing25(current.portWall26)<.08)return false;
   const [u,v]=PR25.project(current,current.portWall26,P,separation).uv([x,y]);
    const dx=u-current.px,dy=v-current.py;
   return (current.slot?Math.abs(dx)<current.sw/2+3&&Math.abs(dy)<current.sh/2+3:Tube29.hit(current,dx,dy))?'mouth26':false
  }
  function exitLength26(){
   if(!(cut||view.wire||separation))return null;
   const q=current,v=q.py-(q.slot?q.sh:Tube29.height(q)+Bell29.extra(q,true))/2;
   const origin=exitPoint26(0,q.px,v),tip=exitPoint26(q.pl,q.px,v);
   const vec=tip.map((x,i)=>(x-origin[i])/q.pl);
   if(Math.hypot(...vec)<.16*scale)return null;
   return {origin,tip,vec}
  }
  function labelExit26(){
   const a=exitLength26(),active=drag?.target||hover;
   if(a){
    if(active==='mouth26'||active==='length'){
     g.save();g.setLineDash([5,4]);line(a.origin,a.tip,'#bb510f',2);g.restore()
    }
    circle(...a.tip,active==='length'?8:6.5,'#c45413','#fff',1.8);
    circle(...a.tip,2,'#fff')
   }
   if(!current.slot&&facing25(current.portWall26)>.13){
     const hot=active==='mouth26'||typeof active==='string'&&active.startsWith('diam');
     if(hot&&!diameterDrag16())portText26(exitPoint26(),Tube29.text(current,Math.round)+' мм',false);
     for(const [k,x,y] of resizeAnchors())if(k.startsWith('diam'))drawPin29(k,x,y,hot,active===k)
   }
  }
  function portText26([u,v],text,accent){
   g.save();g.textAlign='center';g.textBaseline='middle';g.font='600 12px system-ui';
   const w=Math.min(W-8,Math.ceil(g.measureText(text).width)+16);
   const x=Math.max(w/2+4,Math.min(W-w/2-4,u)),y=Math.max(16,Math.min(H-16,v<46?v+30:v-30));
   g.fillStyle=accent?'#b34310':'#152b36f2';g.beginPath();g.roundRect(x-w/2,y-13,w,26,6);g.fill();
   g.fillStyle='#fff';g.fillText(text,x,y,w-10);g.restore()
  }

  function facing25(k){
   const n=PR25.dirs[k];return n[0]*sa*ce-n[1]*se-n[2]*ca*ce
  }
  function passive25(back=false,wall=''){
   if(!current.activePR25||!current.pr25||current.vent||current.fold||current.bp22||current.horn)return;
   const a=current.pr25,r=a.diam/2;
   a.spots.forEach((s,i)=>{
    const facing=facing25(s.face),rear=facing<0;
    if(wall?wall!==s.face:rear!==back)return;
    const o=P(...PR25.pos(current,s,separation)),b=PR25.project(current,s.face,P,separation);
    const hot=(drag?.target||hover)==='pr25:'+i;
    const selected=view.prIndex25===i;
    g.save();
    const D=a.depth,R=Math.min(a.cut/2,r*.993),fl=Math.min(9,r*.052);
    const exposed=cut||view.wire||separation||rear;
    const eye=[sa*ce,-se,-ca*ce],axis=PR25.axis(s.face);
    const eu=axis===0?eye[2]:eye[0],ev=axis===1?eye[2]:eye[1],ez=-facing;
    const t=P(...PR25.pos(current,s,separation-1)),zx=t[0]-o[0],zy=t[1]-o[1];
    const light=(x,y,n)=>(-.45*x-.69*y)/scale+.565*n;
    const lu=light(b.a,b.b,eu),lv=light(b.c,b.d,ev),lz=light(zx,zy,ez);
    const fine=scale*r>65&&a.n<5,N=fine?72:40,parts=[];
    const ring=(radius,z,j)=>{
     const h=tau*j/N,u=radius*Math.cos(h),v=radius*Math.sin(h);
     return [o[0]+b.a*u+b.c*v+zx*z,o[1]+b.b*u+b.d*v+zy*z,u*eu+v*ev+z*ez]
    };
    const bands=(profile,hue,sat,amb,diff,spec=0,spokes=false)=>{
     const pts=profile.map(([rad,z])=>Array.from({length:N},(_,j)=>ring(rad,z,j)));
     for(let k=1;k<profile.length;k++){
      const dr=profile[k][0]-profile[k-1][0],dz=profile[k][1]-profile[k-1][1],q=Math.hypot(dr,dz);
      if(q<1e-5)continue;
      for(let j=0;j<N;j++){
       if(spokes&&j%(N/8)>=Math.round(N/8*.27))continue;
       const next=(j+1)%N,ang=tau*(j+.5)/N,U=Math.cos(ang),V=Math.sin(ang);
       const ne=((U*eu+V*ev)*dz-ez*dr)/q,nl=((U*lu+V*lv)*dz-lz*dr)/q;
       const lam=nl*(ne<0?-1:1),gloss=Math.max(0,2*ne*nl-.565)**12;
       const edge=spokes&&j%(N/8)===0?7:0;
       const l=Math.max(3,Math.min(89,amb+diff*(.13+.87*Math.max(-.12,lam))+gloss*spec+edge));
       const p0=pts[k-1][j],p1=pts[k-1][next],p2=pts[k][next],p3=pts[k][j];
       parts.push([(p0[2]+p1[2]+p2[2]+p3[2])*.25,p0,p1,p2,p3,'hsl('+hue+','+sat+'%,'+l.toFixed(1)+'%)'])
      }
     }
    };
    function paintPI(){
     parts.sort((p,q)=>p[0]-q[0]);g.lineJoin='round';g.lineWidth=.68;
     for(const [,p0,p1,p2,p3,col] of parts){
      g.beginPath();g.moveTo(p0[0],p0[1]);g.lineTo(p1[0],p1[1]);g.lineTo(p2[0],p2[1]);g.lineTo(p3[0],p3[1]);g.closePath();
      g.fillStyle=g.strokeStyle=col;g.fill();g.stroke()
     }
     parts.length=0
    }
    const disc=(z,fn)=>{
     if(Math.abs(facing)<.004)return;
     g.save();g.transform(b.a,b.b,b.c,b.d,o[0]+zx*z,o[1]+zy*z);fn();g.restore()
    };
    const lip=Math.min(R*.99,r*.912),sr=Math.sqrt(a.sd*100/Math.PI);
    const membrane=Math.max(lip*.58,Math.min(lip*.828,2*sr-lip)),hub=membrane*.30;
    if(!exposed){
     // The front face of the cabinet hides anything projecting outside the aperture.
     g.save();
     g.beginPath();for(let j=0;j<N;j++){let v=ring(lip,0,j);if(j)g.lineTo(v[0],v[1]);else g.moveTo(v[0],v[1])}
     g.closePath();g.clip();g.fillStyle='#0a0e13';g.fill()
    }else{
     // Open basket ribs, two mounting rings, corrugated centering spider and central ballast.
     bands([[R*.995,0],[R*.979,D*.09],[R*.97,D*.17],[R*.924,D*.19]],210,15,12,24,16);
     bands([[R*.972,D*.13],[R*.89,D*.28],[R*.735,D*.50],[R*.565,D*.724],[R*.515,D*.804]],211,14,14,29,25,true);
     bands([[R*.557,D*.742],[R*.56,D*.84],[R*.52,D*.855],[R*.48,D*.855],[R*.46,D*.79]],210,14,10,26,13);
     const spider=Array.from({length:fine?17:9},(_,j)=>j);
     bands(spider.map(j=>[hub*.86+(R*.482-hub*.86)*j/(spider.length-1),D*(.796-.030*Math.cos(tau*4*j/(spider.length-1)))]),30,52,21,35,10);
     bands([[hub*1.04,D*.51],[hub*.91,D*.59],[hub*.86,D*.78],[hub*.86,D*.84]],209,16,10,22,10);
     const load=hub*(.87+.37*Math.min(1,Math.sqrt(a.add/Math.max(a.m,1))));
     if(a.add>0){
      bands([[hub*.87,D*.82],[load*.96,D*.825],[load,D*.85],[load,D*.939],[load*.95,D*.97],[0,D*.97]],34,49,32,36,38);
      bands([[load*1.008,D*.89],[load*1.008,D*.91]],32,39,13,16);
     }else bands([[hub*.86,D*.82],[hub*.79,D*.962],[0,D*.962]],208,12,13,25,15);
     bands([[hub*.44,D*.96],[hub*.39,D*.997],[hub*.20,D],[hub*.14,D*.985],[0,D*.985]],208,18,16,48,20)
    }
    // Curved paper diaphragm and rounded dust cap. Its actual edge and hub occupy different planes.
    const cone=Array.from({length:fine?12:7},(_,k)=>{
     const u=k/(fine?11:6);return [membrane-(membrane-hub)*u,D*(.045*u+.475*u**1.25)]
    });
    bands(cone,211,15,7,28,5);
    bands([[hub*1.057,D*.489],[hub*1.036,D*.475],[hub*.992,D*.478]],206,20,5,8,2);
    bands(Array.from({length:8},(_,k)=>[hub*Math.cos(k*Math.PI/14),D*(.478-.271*Math.sin(k*Math.PI/14))]),208,13,4,26,17);
    if(!exposed){
     paintPI();
     if(facing>.2&&fine){
      g.beginPath();
      for(let j=0;j<N;j++){
       const v=ring(membrane,0,j);
       if(j)g.lineTo(v[0],v[1]);else g.moveTo(v[0],v[1])
      }
      g.closePath();g.clip();g.globalAlpha=.83;
      disc(0,()=>circle(0,0,membrane,texture))
     }
     g.restore()
    }
    // Chamfered metal flange, bead and half-roll raised above the face.
    bands([[r*.982,0],[r,-fl*.2],[r,-fl*.71],[r*.986,-fl],[r*.946,-fl],[Math.min(r*.931,lip*1.025),-fl],[lip,-fl*.73]],210,14,8,23,19);
    bands([[lip*1.016,-fl*.87],[lip,-fl*1.07],[lip*.98,-fl*.97]],173,54,24,31,16);
    const roll=(lip*.985-membrane)*.5;
    bands(Array.from({length:fine?15:9},(_,k)=>{
     const h=Math.PI*k/(fine?14:8);
     return [membrane+roll*(1+Math.cos(h)),-fl*.48*(1+Math.cos(h))-roll*.84*Math.sin(h)]
    }),213,9,5,19,12);
    paintPI();
    if(facing>.004){
     disc(-fl,()=>{
      circle(0,0,r*.986,null,hot?'#ffb25d':selected?'#42d9c6':'#a0b0ba80',Math.max(1.05,r*.01));
      const radius=.953*r;
      for(let n=0;n<8;n++){
       const z=tau*(n+.5)/8,x=radius*Math.cos(z),y=radius*Math.sin(z);
       circle(x,y,.021*r,'#10151b','#76828c',r*.004);
       circle(x,y,.016*r,linear(x,y-r*.015,x,y+r*.015,'#9ba6af','#313b45','#7a848c'));
       line([x-.01*r,y],[x+.01*r,y],'#17222a',r*.005)
      }
     });
     if(hot||drag?.target==='pr25:'+i){
      const [u,v]=PR25.dims(current,s.face),pt=(x,y)=>P(...PR25.pos(current,{...s,u:x,v:y},separation));
      g.save();g.setLineDash([5,4]);line(pt(0,s.v),pt(u,s.v),'#89fff2',1.5);line(pt(s.u,0),pt(s.u,v),'#89fff2',1.5);g.restore()
     }
     if(!boxMode()&&scale*r>22&&facing>.1){
      const txt='ПИ '+(i+1)+(hot?'  ·  '+a.add+' г':'');
      g.font='600 11px system-ui';g.textAlign='center';g.textBaseline='middle';
      const width=g.measureText(txt).width+14;
      g.fillStyle=hot?'#974218':'#103d42';g.beginPath();g.roundRect(o[0]-width/2,o[1]-10,width,20,6);g.fill();
      g.fillStyle='#edfffb';g.fillText(txt,o[0],o[1]+.5)
     }
    }
    g.restore()
   })
  }
  function pickPr25(e){
   if(!canvas.risPR25||!current.activePR25||!current.pr25)return false;
   const q=position(e),a=current.pr25;
   for(let i=0;i<a.n;i++){
    const s=a.spots[i];if(facing25(s.face)<.07)continue;
    const [x,y]=PR25.project(current,s.face,P,separation).uv(q);
    if(Math.hypot(x-s.u,y-s.v)<=a.diam/2)return 'pr25:'+i
   }
   return false
  }
  function movePr25(e){
   const a=current?.pr25;if(!a||!current.activePR25||drag.pi>=a.n)return;
   const pt=position(e);
   const get=k=>{
    const [w,h]=PR25.dims(current,k),[u,v]=PR25.project(current,k,P,separation).uv(pt);
    return {face:k,u,v,inside:u>=0&&u<=w&&v>=0&&v<=h}
   };
   let to=get(drag.wall25);
   if(!to.inside&&!separation){
    const alt=Object.keys(PR25.dirs).filter(k=>k!==drag.wall25&&facing25(k)>.1).map(get).find(s=>s.inside);
    if(alt){to=alt;drag.wall25=alt.face;drag.du=drag.dv=0}
   }
   canvas.risPR25(drag.pi,{face:to.face,u:to.u-drag.du,v:to.v-drag.dv},'move')
  }

  function draw(){
    wedgeLabels.length=0;
    raf=0;
    W=still?.size||canvas.clientWidth;H=still?.size||canvas.clientHeight;
    if(!current||!W||!H)return;
    const ratio=still?1:Math.min(3,window.devicePixelRatio||1);
    const bw=Math.round(W*ratio),bh=Math.round(H*ratio);
    if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}
    g.setTransform(ratio,0,0,ratio,0,0);
    if(still)g.clearRect(0,0,W,H);
    else{
    g.fillStyle=view.bg||'#f2f4f7';g.fillRect(0,0,W,H);
    g.fillStyle=darkStage()?'#bed5e328':view.bg?'#1e2c3919':'#d4dae1';
    for(let b=H/2%19;b<H;b+=19)for(let a=W/2%19;a<W;a+=19){
      g.beginPath();g.arc(a,b,.8,0,tau);g.fill();
    }
    }
    const {w,h,d,x,y,diam,pd,px,py,vent}=current;
    if(!(w>0&&h>0&&d>0&&diam>0))return;
    activeHorn=profile();
    ca=Math.cos(az);sa=Math.sin(az);ce=Math.cos(el);se=Math.sin(el);
    separation=drag?.type==='box'?drag.offset:view.exploded?Math.min(w,h,d)*.38:0;
    const sw=w+2*separation,sh=h+2*separation,sd=d+2*separation;
    const spanX=Math.abs(sw*ca)+Math.abs(sd*sa);
    const spanY=sh*ce+Math.abs(sw*sa*se)+Math.abs(sd*ca*se);
    const pad=boxMode()?(W<430||H<280?34:42):view.dims===false?16:W<400?26:34;
    const mount=RISSceneSolids.mounting(current);
    orbit=RISSceneSolids.frame(current,separation,W,H,pad,mount,activeHorn);
    ({X,Y,scale}=RISSceneSolids.place(orbit,W,H,zoom,ca,sa,ce,se));
    // Frozen frames already include the pan in CSS pixels. Apply it only
    // to newly fitted views, before projecting geometry or hit targets.
    if(drag?.type==='bp29'){
      ({X,Y,scale}=drag.frozen);
      const ox=(w-drag.origin.w)*(drag.key==='left'?-.5:.5),oy=-(h-drag.origin.h)/2,oz=(d-drag.origin.d)/2;
      X+=scale*(ca*ox+sa*oz);Y+=scale*(ce*oy+se*(sa*ox-ca*oz));
    }else if(drag?.type==='box')({X,Y,scale}=RISSceneSolids.boxFrame(drag,current));
    else if(drag?.target&&drag.frozen&&(activeHorn||mount.paired))({X,Y,scale}=drag.frozen);
    else {X+=panX;Y+=panY}
    framing={X,Y,scale};
    // Hold the world basis fixed while a port or driver painter uses its
    // own viewing angles for surface ordering.
    const Cx=ca,Sx=sa,Cy=ce,Sy=se;
    P=(a,b,c)=>[X+scale*(Cx*(a-w/2)+Sx*(c-d/2)),Y+scale*(Cy*(b-h/2)+Sy*(Sx*(a-w/2)-Cx*(c-d/2)))];
    const A=[scale*ca,scale*se*sa],B=[0,scale*ce],C=[scale*sa,-scale*se*ca];
    const zn=ca>=0?0:d,yn=se>=0?h:0,xn=sa>=0?w:0;
    const long=spanX*scale, tall=spanY*scale;
    // Ground contact and a soft studio shadow, kept in screen space.
    if(!still&&el>=0){
      g.save();g.translate(X+long*.018,Y+tall*.445);
      g.scale(long*.61,Math.max(14,tall*.145));
      circle(0,0,1,radial(1,'#0c17264f','#14233538','#24354916','#24354900'));
      g.restore();
    }
    if(current.bp22&&view.bp29){paintBP29(A,B,C);return}
    shaped=!!globalThis.irisShape29?.active(current);
    headFace=pipeFace=otherFace=null;mountFault='';
    if(shaped){
      const shape=globalThis.irisShape29,eye=[sa*ce,-se,-ca*ce];
      mountFault=shape.fit({...current});
      headFace=shape.projection(current,P,eye);pipeFace=shape.projection(current,P,eye,true);
      otherFace=shape.projection(current,P,eye,false,true)
    }
    const sideDriver=DW29.on(current),pivots29=[];
    // Use the physical panel basis for every voice coil. The common
    // front separation translation is undone once for a non-front mount.
    const buildHead=(d,index)=>{
      const q=index===0?current:Drivers29.local(current,d),f=DW29.key(q);
      const target=drag?.target||hover,hot=index===0?target==='driver':target==='driver21'&&pickedHead29===index;
      if(f==='front'||!DW29.on(q))return RISSceneSolids.assembly(q,mount,g,P,A,B,ca,sa,ce,se,0,hot,cut||!!view.wire);
      const [u,v,n]=DW29.axes(f);
      const eye=[sa*ce,-se,-ca*ce],tz=eye[n]*PR25.dirs[f][n],tu=eye[u],tv=eye[v],co=Math.hypot(tz,tu)||1e-8;
      const axes=[A,B,C],local=(x,y,z)=>P(...PR25.pos(current,{face:f,u:x,v:y},separation-z));
      const m=RISSceneSolids.assembly(q,mount,g,local,axes[u],axes[v],tz/co,tu/co,co,-tv,0,hot,cut||!!view.wire);
      const pivot={behind(){if(mount.paired&&tz<=.0001)m.outside(()=>{})},inside(){g.save();g.translate(...C.map(z=>z*separation));m.inside();g.restore()},outside(){},paint(){
        if(tz<=.0001)return;
        m.outside(()=>{if(!paintPiston?.(g,q,diam/2,scale,Math.min(3,window.devicePixelRatio||1),tz/co,tu/co,co,-tv,hot))speaker(diam/2,false)})
      }};
      pivots29.push(pivot);return pivot
    };
    const cone=()=>speaker(diam/2,false);
    const heads29=Drivers29.all(current),[driver,...others21]=heads29.map(buildHead);
    const inside21=()=>{driver.inside();for(const d of others21)d.inside()};
    inside21.items=heads29.map((d,i)=>{
      const head=Drivers29.local(current,d);
      const part={center:DW29.point(head,current.depth/2),draw:()=>[driver,...others21][i].inside()};
      if(duct29&&bend&&!separation)part.boxes=motorBoxes(head,mount);
      return part;
    });
    const baffle=(exposed=false)=>{
      if(duct29){/* Mouth drawn on the mounted panel below. */}
      else if(vent&&current.slot){
        if((!cut||exposed)&&(!(cut||view.wire)||!(current.floor||current.side22||hasRib()||detail?.lips.length)))slotEnd(A,B,false,false);
      }else if(!pipes28&&vent&&pd>0)face(px,py,0,A,B,()=>tubeMouth29(current));

      if(!mount.paired)driver.outside(cone);for(const d of others21)d.outside(cone);
    };
    const translated=fn=>{
      g.save();g.translate(-C[0]*separation,-C[1]*separation);fn();g.restore();
    };
    function panelFaces(x,y,z,u,v,f,axis){
      face(x+(sa>=0?u:0),y,z,C,B,()=>panel(f,v,['#343b45','#22272f','#15181d'],false,'side',axis!==0));
      face(x,y+(se>=0?0:v),z,A,C,()=>panel(u,f,['#737b84','#646b73','#525860'],false,se>=0?'top':'bottom',axis!==1));
      face(x,y,z+(ca>=0?0:f),A,B,()=>panel(u,v,['#505862','#414852','#303640'],false,'front',axis!==2));
    }
    const wire=!!view.wire;
    const ribs=(cut||wire||separation)&&current.stiffeners?.length?
      RISSceneSolids.braces(current,separation,[sa*ce,-se,-ca*ce],P,g,view):[];
    function showRibs(near){
      for(const rib of ribs)if(rib.near===near)rib.paint();
    }
    if(mount.paired)pivots29.forEach(m=>m.behind());
    if(!shaped&&!activeHorn&&ca<=.001)translated(()=>{driver.outside(cone);for(const d of others21)d.outside(cone)});
    if(activeHorn&&ca<=0)translated(()=>drawHorn(activeHorn));
    if(globalThis.irisShape29?.active(current)){
      globalThis.irisShape29.draw(current,{g,P,ca,sa,ce,se,scale,separation,cut,wire,view,poly,face,panel,showRibs,
       hardware:shapedHardware,foam:()=>foamPaint20(current,g,P,scale,sa,se,ca,ce,separation)});
    }else if(separation){
      const t=Math.min(current.t,w*.49,h*.49,d*.49),s=separation;
      const boards=[
        [0,0,-s,w,h,t,2,true],[0,0,d-t+s,w,h,t,2],
        [0,-s,t,w,t,d-2*t,1],[0,h-t+s,t,w,t,d-2*t,1],
        [-s,t,t,t,h-2*t,d-2*t,0],[w-t+s,t,t,t,h-2*t,d-2*t,0]
      ];
      const depth=([x,y,z,u,v,f])=>((x+u/2-w/2)*sa-(z+f/2-d/2)*ca)*ce-(y+v/2-h/2)*se;
      boards.sort((a,b)=>depth(a)-depth(b));
      const board=([x,y,z,u,v,f,axis,front])=>{
        g.save();
        if(wire||cut){
          const rect=k=>[P(x,y,k),P(x+u,y,k),P(x+u,y+v,k),P(x,y+v,k)];
          const near=rect(z),far=rect(z+f);
          const edge=darkStage()?(wire?'#d4ecffcc':'#b7d1e6ba'):(wire?'#263848bb':'#435969a0');
          poly(near,null,edge);poly(far,null,edge);
          for(let i=0;i<4;i++)line(near[i],far[i],edge);
          if(cut&&!wire)g.globalAlpha=.13;
        }
        if(!wire){
          panelFaces(x,y,z,u,v,f,axis);
        }
        g.restore();
        if(front&&ca>.001)translated(()=>baffle(true));
        const wall=axis===2?(front?'front':'back'):axis===1?(y<0?'top':'bottom'):x<0?'left':'right';
        if(pipes28){
          for(const tube of pipes28)if(wall28(tube)===wall){body28(tube);flange28(tube)}
        }else if(current.exit26&&current.portWall26===wall)mouth26();
        if(current.activePR25)passive25(false,axis===2?(front?'front':'back'):axis===1?(y<0?'top':'bottom'):x<0?'left':'right');
      };
      for(let i=0;i<3;i++)board(boards[i]);
      foamPaint20(current.exit26?{...current,vent:true}:current,g,P,scale,sa,se,ca,ce,separation);
      showRibs(false);
      translated(()=>internals(A,B,inside21));
      showRibs(true);
      for(let i=3;i<6;i++)board(boards[i]);
    }else if(cut||wire){
      if(still&&!wire){
        // Keep the far three boards in the cutaway photograph. This
        // retains the material, joint positions and actual panel depth.
        const t=Math.min(current.t,w*.49,h*.49,d*.49);
        panelFaces(0,0,ca>=0?d-t:0,w,h,t,2);
        panelFaces(0,se>=0?h-t:0,t,w,t,d-2*t,1);
        panelFaces(sa>=0?0:w-t,t,t,t,h-2*t,d-2*t,0)
      }else skeleton(w,h,d,true);
      passive25(true);
      foamPaint20(current.exit26?{...current,vent:true}:current,g,P,scale,sa,se,ca,ce,separation);
      showRibs(false);
      internals(A,B,inside21);
      showRibs(true);
      if(ca>.001){g.save();g.globalAlpha=wire?.95:1;baffle(true);g.restore()}
      g.save();g.globalAlpha=.52;skeleton(w,h,d,false);g.restore();
    }else{
      face(xn,0,0,C,B,()=>panel(d,h,['#343b45','#22272f','#15181d'],true,'side'));
      face(0,yn===h?0:h,0,A,C,()=>{
        panel(w,d,el>=0?['#737b84','#646b73','#525860']:['#1f262c','#12151a'],false,el>=0?'top':'bottom');
        for(let z of [current.t,d-current.t]){
          line([0,z],[w,z],'#101317b0',1.7);
          line([0,z+1.6],[w,z+1.6],'#ffffff40',1);
        }
      });
      face(0,0,zn,A,B,()=>panel(w,h,['#505862','#414852','#303640','#282e37']));
      if(ca>.001)baffle();
    }
    if(!shaped&&!separation){passive25(false);mouth26()}
    ductMouth29();
    pivots29.forEach(m=>m.paint());
    if(!shaped&&mount.paired&&ca>.001)translated(()=>driver.outside(cone));
    if(activeHorn&&ca>0)translated(()=>drawHorn(activeHorn));
    if(drag&&drag.target==='horn'&&activeHorn&&ca>.001){
      const a=P(x,y,-separation),b=P(x,y,activeHorn.end-separation);
      g.save();g.setLineDash([4,4]);line(a,b,'#ffc590',1);g.restore();
      circle(...b,4,'#fb802e','#fff',1.4);
    }else if(shaped&&drag?.target==='driver'&&otherFace&&drag.swap){
      const [x,y]=otherFace.panel(current.x,current.y);
      circle(x,y,9,'#08766d','#fff',1.8);
      g.save();g.font='600 13px system-ui';g.fillStyle='#153948';g.fillText(current.shape29.rear?'На фасад':'На заднюю стенку',Math.min(W-150,x+10),Math.max(20,y-12));g.restore()
    }else if(!shaped&&drag&&!drag.session35&&['driver','port'].includes(drag.target)&&ca>.001&&(!sideDriver||drag.target!=='driver')){
      const [cx,cy]=drag.target==='port'?[px,py]:[x,y];
      const o=P(cx,cy,-separation);
      g.save();g.setLineDash([4,4]);
      const mx=view.magnet&&cx===w/2,my=view.magnet&&cy===h/2;
      line(P(cx,0,-separation),P(cx,h,-separation),mx?'#00ebe0':'#ffc590',mx?2:1);line(P(0,cy,-separation),P(w,cy,-separation),my?'#00ebe0':'#ffc590',my?2:1);
      g.restore();circle(...o,4,'#fb802e','#fff',1.4);
    }
    if(drag?.type==='facet29')markFacet29();
    if(shaped&&mountFault){
      g.save();g.font='600 12px system-ui';g.textAlign='left';
      const text='Эскиз · монтаж не проверен',w=Math.min(W-24,g.measureText(text).width+18);
      g.fillStyle='#503721';g.beginPath();g.roundRect(12,H-35,w,24,6);g.fill();g.fillStyle='#fff';g.fillText(text,21,H-19,w-18);g.restore()
    }
    if(view.portChanges&&!shaped)changes15(view.portChanges);
    // Dimension the edges forming the silhouette at this camera angle.
    if(view.dims===false||boxMode()||drag?.type==='box')return;
    if(shaped&&!separation){
      const profile=globalThis.irisShape29.edgeDimensions(current);
      if(profile)return outlineSizes(profile)
    }
    if(shaped&&(current.shape29?.cuts29||globalThis.irisShape29.planar29(current))){
      const size=globalThis.irisShape29.calc(current)?.bounds;
      if(size){
        const {low:[x0,y0,z0],high:[x1,y1,z1],span:[ww,hh,dd]}=size;
        const x=sa>=0?x1:x0,y=el>=0?y1:y0,z=ca>=0?z0:z1;
        if(Math.abs(ca)>.15)dimension(P(x0,y,z),P(x1,y,z),ww);
        if(Math.abs(sa)>.15)dimension(P(x,y,z0),P(x,y,z1),dd);
        dimension(P(x0+x1-x,y0,z),P(x0+x1-x,y1,z),hh)
      }
      return
    }
    if(!shaped&&mount.paired&&!activeHorn)return RISSceneSolids.pairDims(current,separation,ca,sa,se,P,dimension);
    if(separation){
      const z=ca>=0?-separation:d+separation;
      const farX=X+(ca>=0?1:-1)*long/2;
      if(Math.abs(ca)>.4)dimension(P(0,el>=0?h+separation:h,z),P(w,el>=0?h+separation:h,z),w);
      else dimension(P(sa>=0?w:0,h+separation,current.t),P(sa>=0?w:0,h+separation,d-current.t),d-2*current.t);
      if(ce>.2)dimension([farX,Y-h*scale*ce/2],[farX,Y+h*scale*ce/2],h);
      return;
    }
    const wedge=shaped&&globalThis.irisShape29.wedgeEdges(current);
    if(wedge){
      const {top,bottom}=wedge;
      const at=(xx,[z,y])=>P(xx,y,z);
      if(Math.abs(ca)>.15){
        const end=el>=0?bottom:top,pt=ca>=0?(end===bottom?end.to:end.from):(end===bottom?end.from:end.to);
        dimension(at(0,pt),at(w,pt),w,'',true)
      }
      if(Math.abs(sa)>.15){
        const x=el>=0?xn:w-xn;
        dimension(at(x,bottom.from),at(x,bottom.to),bottom.length,'',true);
        if(Math.abs(top.length-bottom.length)>1e-6)
          dimension(at(w-x,top.from),at(w-x,top.to),top.length,'',true)
      }
      // Height is an overall vertical span, not the sloping board length.
      const x=ca>=0?0:w,z=sa>=0?bottom.to[0]:bottom.from[0];
      dimension(P(x,0,z),P(x,h,z),h,'',true);
      return
    }
    const bottom=h;
    const leftx=ca>=0?0:w,leftz=sa>=0?0:d;
    if(activeHorn){
      const {r1,r2,chamber,end,length}=activeHorn;
      const m=P(x,y,end),t=P(x,y,-chamber);
      const vertical=Math.hypot(ce,se*sa)*scale;
      const baseline=Math.max(Y+tall*.5,m[1]+vertical*r2*1.04,t[1]+vertical*r1);
      const mouthHalfWidth=Math.abs(ca)*r2*scale;
      if(ca>.82){
        dimension([m[0]-mouthHalfWidth,baseline],[m[0]+mouthHalfWidth,baseline],2*r2,'Ø ');
      }else if(ca<-.82){
        dimension(P(0,h,d),P(w,h,d),w);
        dimension(P(leftx,0,leftz),P(leftx,h,leftz),h);
      }else{
        const side=sa*ca>=0?w:0;
        dimension(P(side,0,d),P(side,h,d),h);
        // Keep dimensions away from the adjacent mouth and out of the cabinet.
        const first=P(side,bottom,0),last=P(side,bottom,d);
        const dir=sa>=0?1:-1;
        const stop=t[0]+dir*4;
        if((stop-m[0])*dir>=58)dimension([m[0],baseline],[t[0],baseline],length);
        const start=(first[0]-stop)*dir>=4?first[0]:stop+dir*6;
        if((last[0]-start)*dir>=48){
          if(Math.abs(start-first[0])<1)dimension([first[0],baseline],[last[0],baseline],d);
          else if(last[1]<baseline-38)dimension(first,last,d);
        }
      }
      return;
    }
    if(Math.abs(ca)>.15)dimension(P(0,bottom,el>=0?zn:d-zn),P(w,bottom,el>=0?zn:d-zn),w);
    if(Math.abs(sa)>.15)dimension(P(el>=0?xn:w-xn,bottom,0),P(el>=0?xn:w-xn,bottom,d),d);
    dimension(P(leftx,0,leftz),P(leftx,h,leftz),h);
  }
  // Comparison mode only. Outline the physical cross-sections in the same
  // projection as the working model. Blue-green dashes mark internal edges
  // hidden by the casing. These overlays are never registered as handles.
  function changes15(ch){
    const {w,h,d,t,px,py,pd,pl,slot,sw,sh}=current;
    const at=(x,y,z)=>P(x,y,z-separation);
    const exposed=cut||view.wire||separation>0,hidden=!exposed;
    const frontHidden=ca<0&&!exposed;
    const trace=(points,closed=true,behind=false,fill=false)=>{
      if(points.length<2)return;
      g.setLineDash(behind?[5,4]:[]);
      poly(points,null,behind?'#042b3a96':'#002538d9',behind?3.25:4.4,closed);
      poly(points,fill?'#16f6c229':null,behind?'#73eadb':'#27ffe1',behind?1.6:2.35,closed);
      g.setLineDash([]);
    };
    const ring=(x,y,z,r)=>Array.from({length:96},(_,i)=>{
      const a=tau*i/96;return at(x+r*Math.cos(a),y+r*Math.sin(a),z);
    });
    const box=(x,y,z,a,b)=>[at(x,y,z),at(x+a,y,z),at(x+a,y+b,z),at(x,y+b,z)];
    g.save();g.lineJoin='round';g.lineCap='round';
    if(ch.depth){
      const z=d+separation;
      const depthFace=[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>P(x,y,z));
      trace(depthFace,true,!exposed&&ca>0);
      const x=sa<0?0:w,y=se<0?h:0;
      trace([P(x,y,0),P(x,y,d)],false);
    }
    if(ch.driver){
      const m=RISSceneSolids.mounting(current);
      for(const h of Drivers29.all(current)){
        const wall=DW29.key(h);
        if(wall==='front')trace(ring(h.x,h.y,m.paired?m.mate:m.front,m.r),true,frontHidden);
        else trace(Array.from({length:72},(_,i)=>P(...PR25.pos(current,{face:wall,u:h.x+m.r*Math.cos(i*tau/72),v:h.y+m.r*Math.sin(i*tau/72)},separation-m.front))),true,!exposed&&facing25(wall)<=0)
      }
    }
    const outlineTube=(t,wall)=>{
      const pos=wall?(x,y,z)=>point28(t,z,x,y):at;
      const edge=(z,x,y)=>Array.from({length:72},(_,i)=>pos(t.px+x*Math.cos(i*tau/72),t.py+y*Math.sin(i*tau/72),z));
      const ro=Bell29.outside(t),ri=Bell29.inside(t);
      const rx=t.pd/2+3,ry=Tube29.height(t)/2+3;
      if(ch.outer)trace(edge(0,Bell29.rim(t),Bell29.rim(t,true)),true,wall?hidden&&facing25(wall28(t))<0:frontHidden,true);
      if(ch.inner||ch.duct)trace(edge(t.pl,rx+ri,ry+ri),true,hidden,true);
      if(!ch.duct)return;
      const m=tubeAxes29(t,!wall),n=[-m.c[1],m.c[0]];
      if(Math.hypot(...n)<.001*scale)return;
      const dot=v=>n[0]*v[0]+n[1]*v[1];
      const rings=TubeSkin15.rings(t);
      for(const sign of [-1,1]){
        trace(rings.map(([z,r])=>{
          const phi=Math.atan2(dot(m.b)*(ry+r),dot(m.a)*(rx+r));
          return pos(t.px+sign*(rx+r)*Math.cos(phi),t.py+sign*(ry+r)*Math.sin(phi),z)
        }),false,hidden)
      }
    };
    if(pipes28){
      for(const t of pipes28)outlineTube(t,true)
    }else if(current.vent&&pl>0||current.exit26&&!slot&&pl>0){
      if(!slot&&pd>0){
        outlineTube(current,!!current.exit26)
      }else if(slot&&sw>0&&sh>0){
        const x0=px-sw/2,x1=x0+sw,y0=py-sh/2,y1=y0+sh;
        const mouth=inner=>{
          const lips=detail?.lips.filter(a=>a.inside===inner)||[];
          const edge=far=>{
            const lip=lips.find(l=>l.far===far);
            if(lip&&lip.size){
              // Ribs interrupt a radius or chamfer. Follow the actual land
              // instead of treating its full length as a clear opening.
              return lip.spans.flatMap(s=>[s.lo,s.hi].map(x=>at(...lip.point(x,s.flat?0:lip.size,0))));
            }
            if(inner&&bend){
              const z=far?d-t:bend.end;return [at(x0,bend.exit,z),at(x1,bend.exit,z)];
            }
            const z=inner?pl:0;
            if(detail?.tall){
              const x=far?x1:x0;return [at(x,y0,z),at(x,y1,z)];
            }
            const y=far?y1:y0;return [at(x0,y,z),at(x1,y,z)];
          };
          return [...edge(false),...edge(true).reverse()];
        };
        if(ch.duct)for(const x of [x0,x1])for(const y of [y0,y1]){
          const end=bend?(y===y0?bend.end:d-t):pl;
          const pts=[at(x,y,0),at(x,y,end)];
          if(bend)pts.push(at(x,bend.exit,end));
          trace(pts,false,hidden);
        }
        if(ch.inner||ch.duct)trace(mouth(true),true,hidden,true);
        if(ch.outer)trace(mouth(false),true,frontHidden,true);
        if(ch.ribs){
          for(const {x,y,reach,b,horizontal} of fins()){
            const X=horizontal?x:x-b/2,Y=horizontal?y-b/2:y;
            const foot=z=>box(X,Y,z,horizontal?reach:b,horizontal?b:reach);
            const a=foot(0),beyond=foot(bend?.end??pl);
            const tip=horizontal?1:3;
            trace([a[0],beyond[0],beyond[tip],a[tip]],false,hidden);
            trace(a,true,frontHidden,true);
          }
          for(const [x,y,z,b,length,depth] of detail?.returns||[]){
            const u=x+b/2;
            trace([at(u,y,z),at(u,y+length-depth,z)],false,hidden);
            trace([at(x,y,z),at(x+b,y,z),at(x+b,y,z+depth),at(x,y,z+depth)],true,hidden,true);
          }
        }
      }
    }
    g.restore();
  }
  // Overlay projected from the physical motor axis. Measurements remain
  // assembly dimensions even when the panels have been separated.
  function coolingGuide(){
    const {x,y,depth,ventDia}=current;
    const gap=view.coolGap;
    if(!Number.isFinite(gap)||gap<0||!(depth>0))return;
    const color=view.coolWarn?'#c33028':'#086e69';
    const z=depth-separation;
    const a=P(x,y,z),b=P(x,y,z+gap),m=P(x,y,z+gap/2);
    const vector=[sa,-se*ca],norm=Math.hypot(...vector);
    const ax=norm>.001?vector[0]/norm:1,ay=norm>.001?vector[1]/norm:0;
    const dash=(width,shade)=>{
      g.setLineDash([6,4]);line(a,b,shade,width);g.setLineDash([]);
    };
    g.save();
    g.lineJoin='round';
    g.lineCap='round';
    if(ventDia>0){
      const bore=Array.from({length:64},(_,i)=>P(x+ventDia*.5*Math.cos(tau*i/64),y+ventDia*.5*Math.sin(tau*i/64),z));
      poly(bore,'#142124a6','#ffffffe0',3.3);
      poly(bore,null,color,1.8);
    }
    dash(4,'#ffffffe6');dash(2,color);
    circle(...a,3.2,color,'#fff',1.25);
    const tick=(d)=>[b[0]+ay*d,b[1]-ax*d];
    line(tick(-6),tick(6),'#fff',4);line(tick(-6),tick(6),color,2);
    const label='Зазор '+Number(gap.toFixed(1)).toString().replace('.',',')+' мм';
    g.font='600 12px "Segoe UI", Arial, sans-serif';
    const half=g.measureText(label).width/2+10;
    const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
    const dx=Math.abs(ay)>.66?(m[0]<W/2?1:-1)*(half+18):0;
    const cx=clamp(m[0]+dx,half+5,W-half-5);
    const cy=clamp(m[1]+(m[1]>77?-42:42),17,H-17);
    const tail=[clamp(m[0],cx-half+7,cx+half-7),cy+(cy<m[1]?12:-12)];
    line(m,tail,'#ffffffdd',3);line(m,tail,color,1.35);
    g.beginPath();g.roundRect(cx-half,cy-12,2*half,24,6);
    g.fillStyle=color;g.fill();g.lineWidth=1;g.strokeStyle='#ffffffdb';g.stroke();
    g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';
    g.fillText(label,cx,cy);
    g.restore();
  }
  function elbowVisible(){
    return bend&&(cut||view.wire||view.exploded);
  }
  // A central fin can occupy the axis. In that case illustrate the flow
  // inside the widest open channel, keeping the turn and outlet in the gap.
  function elbowPath(){
    const items=fins(),path=bend.path;
    if(!items.length)return path;
    const {w,t,sw,sh,py}=current;
    const horizontal=items[0].horizontal,axis=horizontal?1:0;
    const mid=path[0][axis],reach=items[0].reach;
    if(reach<(horizontal?sw:sh)/2||!items.some(f=>Math.abs(mid-f.center)<=f.b/2))return path;
    if(horizontal&&reach<sw)return path.map(([,y,z])=>[w/2+reach/2,y,z]);
    let first=horizontal?py-sh/2:t,position=mid,width=0;
    for(const f of [...items,{center:horizontal?py+sh/2:w-t,b:0}]){
      const size=f.center-f.b/2-first;
      if(size>width){position=first+size/2;width=size}
      first=f.center+f.b/2;
    }
    return path.map(([x,y,z],i)=>horizontal?[x,i===2?y:position,z]:[position,y,z]);
  }
  function elbowFlow(){
    const {w,t,d}=current,{exit,end}=bend,path=elbowPath();
    const project=(x,y,z)=>P(x,y,z-separation);
    const points=path.map(q=>project(...q));
    const active=(drag?drag.target:hover)==='elbow';
    const color=active?'#ba450f':'#00787d';
    g.save();
    g.lineJoin='round';g.lineCap='round';
    // The outlet is open. Only outline its clear cross-section.
    const outletZ=end-(detail?.lips.find(l=>l.upright)?.size||0);
    const outlet=[[t,outletZ],[w-t,outletZ],[w-t,d-t],[t,d-t]].map(([x,z])=>project(x,exit,z));
    g.setLineDash([5,4]);
    poly(outlet,active?'#ff8b3829':'#17babe20',color,1.3);
    g.setLineDash([]);
    poly(points,null,'#ffffffcd',4.2,false);
    g.setLineDash([8,5]);
    poly(points,null,color,2.1,false);
    g.setLineDash([]);
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[u,v]=points[i];
      const length=Math.hypot(u-x,v-y);
      if(length<11)continue;
      const dx=(u-x)/length,dy=(v-y)/length;
      const size=Math.min(9,length*.32);
      for(const f of length>175?[.38,.8]:[.67]){
        const a=x+(u-x)*f,b=y+(v-y)*f;
        poly([[a+dx*size*.6,b+dy*size*.6],
          [a-dx*size*.7-dy*size*.65,b-dy*size*.7+dx*size*.65],
          [a-dx*size*.7+dy*size*.65,b-dy*size*.7-dx*size*.65]],color,'#fff',1.05);
      }
    }
    if(active)line(project(t,exit,end-t/2),project(w-t,exit,end-t/2),'#fb7226',2.4);
    g.restore();
  }
  // Overlay clients receive a snapshot of the projection in CSS pixels.
  // project() uses the cabinet datum, named points include panel separation.
  // Only a captured diameter gesture. Never present a rejected pointer
  // request, the stock width or the flare opening as the internal bore.
  function diameterDrag16(){
    return typeof onProject==='function'&&/^diam[012]$/.test(drag?.target)&&!current.slot
  }
  function projectInfo(){
    if(shaped&&mountFault){onProject(null);return}
    const {x,y,depth,px,py,pl,vent}=current;
    const o=P(0,0,0),vec=q=>P(...q).map((v,i)=>v-o[i]);
    const A=vec([1,0,0]),B=vec([0,1,0]),C=vec([0,0,1]),sep=separation;
    const project=(x,y,z=0)=>[0,1].map(i=>o[i]+A[i]*x+B[i]*y+C[i]*z);
    const panel=(x,y,z=0)=>(pipeFace?.panel||project)(x,y,z-sep);
    const head=(x,y,z=0)=>(headFace?.panel||project)(x,y,z-sep);
    const handles={};
    for(const a of plateTargets29)handles['fin29-'+a.index+'-'+a.k]=a.o;
    if(!boxMode())for(const [key,a,b] of resizeAnchors())handles[key]=[a,b];
    else for(const h of boxHUD?.handles||[])handles[h.key]=h.point;
    const mount=RISSceneSolids.mounting(current);
    if(duct29&&!boxMode())handles.slotMove29=slotPoint29(px,py);
    const end=bend?.path[2]||[px,py,pl];
    let diameter16=null;
    if(diameterDrag16()){
      const at=current.exit26?(u,v)=>exitPoint26(0,u,v):panel;
      const w=current.pd,h=Tube29.height(current),o=at(px,py);
      const axis=(u,v)=>at(u,v).map((x,i)=>x-o[i]);
      diameter16={key:drag.target,tube:(pipes28||multi20(current))?(current.tubeId28??1):null,
        w,h,o,a:axis(px+w/2+Bell29.outside(current),py),b:axis(px,py+h/2+Bell29.outside(current))}
    }
    onProject({width:W,height:H,scale,project,panel,section29:cut,diameter16,separation:sep,wedgeLabels:wedgeLabels.slice(),
      facets29:shaped?globalThis.irisShape29.projected(current,P,[sa*ce,-se,-ca*ce]).map(({id,poly})=>({id,poly})):null,
      driver:DW29.on(current)?P(...DW29.point(current,mount.front-sep)):head(x,y,mount.front),motor:DW29.on(current)?P(...DW29.point(current,depth-sep)):head(x,y,depth),
      tubes28:shaped&&multi20(current)?tubes20(current).map(t=>{
        const f=globalThis.irisShape29.model(current).byId.get(t.portWall26);
        const at=z=>P(...f.point(t.px,t.py,z-sep));
        return {id:t.tubeId28,wall:t.portWall26,outer:at(0),inner:at(t.pl),visible:f.n[0]*sa*ce-f.n[1]*se-f.n[2]*ca*ce<-.05}
      }):(pipes28||[]).map((t,i)=>({id:t.tubeId28??i+1,wall:wall28(t),outer:point28(t),inner:point28(t,t.pl),visible:facing25(wall28(t))>.05})),
      outer:duct29?slotPoint29(px,py):current.exit26?exitPoint26():vent?panel(px,py):null,
      inner:duct29?slotPoint29(...end):current.exit26?exitPoint26(pl):vent?panel(...end):null,
      slot29:duct29?{wall:duct29.face,edge:duct29.edge,tag:slotPoint29(px+.28*current.sw,py)}:null,
      ribs:vent?fins().map(f=>(duct29?slotPoint29:panel)(...f.point(.5))):[],handles});
  }
  function render(){if(!disposed&&!raf)raf=requestAnimationFrame(()=>{
    if(disposed)return;
    draw();
    if(elbowVisible()&&P&&W&&H)localDuct29(elbowFlow);
    if(!shaped&&view.riskCue17&&current?.vent&&P&&W&&H&&!boxMode()){
      localDuct29(()=>{if(view.riskCue17.maps)projectSections17(view.riskCue17.maps);traceLip17()})
    }
    if(!shaped&&view.cool===true&&current&&P&&W&&H)coolingGuide();
    if(pipes28&&P&&W&&H&&!boxMode())marks28();
    const m29=window.irisMotion29;
    if(!mountFault&&m29&&canvas.id==='model3d'&&P&&W&&H&&current&&!boxMode()){
     if(pipes28)pipes28.forEach((t,i)=>{
       if(facing25(wall28(t))>0||cut||view.wire)m29.arrow(g,point28(t),point28(t,-60),m29.air[i])
     });
     else if(duct29){
       const {face,px,py}=duct29;
       if(facing25(face)>0||cut||view.wire)m29.arrow(g,slotPoint29(px,py),slotPoint29(px,py,-60),m29.air[0])
     }
     else if(current.exit26){
       if(facing25(current.portWall26)>0||cut||view.wire)m29.arrow(g,exitPoint26(),exitPoint26(-60),m29.air[0])
     }else if(current.vent&&(pipeFace?pipeFace.cos>0:ca>0)){
       const a=current,b=sectionGeometry17,x=b?.px??a.px,y=b?.py??a.py;
       const point=pipeFace?.panel||P;m29.arrow(g,point(x,y,-separation),point(x,y,-60-separation),m29.air[0])
     }else if(current.horn&&ca>0){
       m29.arrow(g,P(current.x,current.y,-separation),P(current.x,current.y,-60-separation),m29.air[0])
     }
    }
    if(current?.exit26&&P&&W&&H&&!boxMode()&&typeof onResize==='function')labelExit26();
    if(!mountFault&&current?.vent&&typeof onResize==='function'&&P&&W&&H&&!boxMode()&&drag?.type!=='box'){
      if(pipeFace)onPanel(pipeFace,current.py,portHandles);else localDuct29(portHandles)
    }
    boxHUD=canResize&&current&&P&&W&&H?
      RISSceneSolids.boxHandles(current,P,g,scale,separation,W,H,drag?drag.target:hover,boxMode()):null;
    if(!shaped)localDuct29(plates29);else plateTargets29=[];
    slotHandle29();
    if(drag?.lengthPoint&&(current.vent||current.exit26))
      portText26(drag.lengthPoint,(pipes28?'№'+current.tubeId28+' · ':'')+'L '+Math.round(current.pl)+' мм',true);
    if(drag?.preview35&&P&&W&&H)paintHead35(drag.preview35);
    if(typeof onProject==='function'&&current&&P&&W&&H)projectInfo();
  })}
  function at(e,z=0){
    const bounds=canvas.getBoundingClientRect();
    const [a,b]=P(0,0,z-separation);
    const x=((e.clientX-bounds.left)*W/bounds.width-a)/(scale*ca);
    const y=(((e.clientY-bounds.top)*H/bounds.height-b)/scale-se*sa*x)/ce;
    return [x,y];
  }
  function position(e){
    const b=canvas.getBoundingClientRect();
    return [(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height];
  }

  let plateTargets29=[];
  function plates29(){
    plateTargets29=[];
    if(current?.bp22||!current?.vent||!current.slot||!current.fins18?.length||current.rib||!P||!W||!H||boxMode()||!(cut||view.wire||view.exploded))return;
    const q=current,h=q.sh,ox=q.floor?q.t:q.px-q.sw/2,oy=q.floor?q.h-q.t-h/2:q.py;
    const c=bend?q.d-q.t-h/2:Infinity;
    const point=(x,z,r=0)=>z>c?P(ox+x,oy-(z-c),c-r-separation):P(ox+x,oy-r,z-separation);
    const diff=(a,b)=>a.map((v,k)=>v-b[k]);
    // Each half of a folded slit is planar. Pick a half from the grab point
    // and invert its projected basis. An edge-on view permits transverse motion.
    function handle(index,k,x,z){
      const o=point(x,z),dx=diff(point(x+1,z),o),dz=z>c?diff(point(x,z+1),o):diff(o,point(x,z-1));
      const det=dx[0]*dz[1]-dx[1]*dz[0],n=dx[0]**2+dx[1]**2;
      const inverse=(u,v)=>{
       if(Math.abs(det)>scale*scale*.075)return [(u*dz[1]-v*dz[0])/det,(v*dx[0]-u*dx[1])/det];
       const m=dz[0]**2+dz[1]**2;
       return n>=m?[(u*dx[0]+v*dx[1])/Math.max(n,1e-8),0]:[0,(u*dz[0]+v*dz[1])/Math.max(m,1e-8)];
      };
      plateTargets29.push({index,k,o,inverse})
    }
    function clip(poly,sign){
      const out=[];
      poly.forEach((v,i)=>{
       const a=poly[(i+poly.length-1)%poly.length],from=sign*(a[1]-c)>=0,to=sign*(v[1]-c)>=0;
       if(from!==to)out.push([a[0]+(v[0]-a[0])*(c-a[1])/(v[1]-a[1]),c]);
       if(to)out.push(v)
      });
      return out
    }
    function solid(outline,selected){
      if(outline.length<3)return;
      // Use the common miter at the bend. The shelf (r>0) has the shorter path.
      const surface=r=>outline.map(([x,z])=>{
        if(!bend)return point(x,z,r);
        const yy=z>c?z-c+r:r,zz=z>c?c-r:z-r*z/c;
        return P(ox+x,oy-yy,zz-separation)
      });
      const top=surface(h/2),bottom=surface(-h/2);
      for(let j=0;j<top.length;j++){
        const k=(j+1)%top.length;
        poly([top[j],top[k],bottom[k],bottom[j]],selected?'#ca6426b5':'#138b94ac','#274953',.85)
      }
      poly(se>0?top:bottom,selected?'#ffc475':'#74ece1','#263b42',1)
    }
    g.save();g.lineWidth=1.2;g.lineJoin='round';
    const selected=canvas.finIndex29??0;
    for(const [i,a] of q.fins18.entries()){
      const {x1,x2,z1,z2,t}=a,u=x2-x1,v=z2-z1,len=Math.hypot(u,v),ax=t*v/(2*len),az=-t*u/(2*len);
      const outline=[[x1+ax,z1+az],[x1-ax,z1-az],[x2-ax,z2-az],[x2+ax,z2+az]];
      if(bend){solid(clip(outline,-1),i===selected);solid(clip(outline,1),i===selected)}
      else solid(outline,i===selected);
      if(!canvas.risFin29)continue;
      if(i===selected){handle(i,1,x1,z1);handle(i,2,x2,z2)}
      handle(i,0,(x1+x2)/2,(z1+z2)/2);
    }
    for(const {o:[x,y],k,index} of plateTargets29){
      const on=index===selected;
      g.beginPath();g.arc(x,y,k?6.5:on?10:8,0,Math.PI*2);
      g.fillStyle=k?'#eb7525':on?'#073942':'#116267';g.fill();
      g.strokeStyle='#fff';g.lineWidth=1.6;g.stroke();
      if(!k){
       g.textAlign='center';g.textBaseline='middle';g.font='bold 11px Segoe UI, sans-serif';g.fillStyle='white';g.fillText(String(index+1),x,y)
      }
    }
    g.restore()
  }
  function hitPlate29(e){
    if(!plateTargets29.length||!canvas.risFin29||onSlotButton29(e))return null;
    const [x,y]=position(e);let hit=null,dist=e.pointerType==='touch'?19:12;
    for(const h of plateTargets29){const d=Math.hypot(x-h.o[0],y-h.o[1]);if(d<dist){dist=d;hit=h}}
    return hit
  }
  function shiftPlate29(e){
    const [x,y]=position(e),u=x-drag.q[0],v=y-drag.q[1];
    if(Math.hypot(u,v)<1&&!drag.moved)return;
    drag.moved=true;
    const [dx,dz]=drag.fin.inverse(u,v);
    canvas.risFin29('move',drag.fin,dx,dz)
  }

  // Keep the four-way handle at the real mouth centre. A centred divider
  // projects onto that point at every zoom, and a nearby second divider can
  // also steal the click. Separate screen pins only, never the physical ribs.
  function spaceSlotPins29(anchors){
    if(!duct29||!canvas.risElbow29||ca*ce<.04)return null;
    const centre=P(current.px,current.py,-separation),taken=[centre];
    const [U,V]=ductAxes29();
    const fits=([x,y])=>x>=10&&y>=10&&x<=W-10&&y<=H-10&&
      taken.every(([u,v])=>Math.hypot(u-x,v-y)>=26);
    // Keep length and aperture handles on their edges whenever possible.
    for(const a of [...anchors].sort((a,b)=>+a[0].startsWith('rib')-+b[0].startsWith('rib'))){
      const [key,x,y]=a,root=[x,y],fixed=drag?.target===key&&drag.grip29;
      if(fixed){
        a[1]+=fixed[0];a[2]+=fixed[1];
      }else if(!fits(root)){
        // Try the projected line of the divider first. In a compact view
        // a thin leader connects the displaced grip to its physical datum.
        const axis=key.startsWith('rib')&&current.ribDir==='h'?U:V;
        const theta=Math.atan2(axis[1],axis[0])+(key==='ribX2'?Math.PI:0);
        search: for(const d of [28,42,58,78])for(const step of [0,4,1,-1,3,-3,2,-2]){
          const angle=theta+step*Math.PI/4;
          const trial=[x+d*Math.cos(angle),y+d*Math.sin(angle)];
          if(fits(trial)){a[1]=trial[0];a[2]=trial[1];break search}
        }
      }
      if(a[1]!==x||a[2]!==y)a[4]=root;
      taken.push([a[1],a[2]]);
    }
    return centre
  }
  function bevelHandles(anchors,centre){
    if(!detail?.lips.length)return;
    const project=q=>P(q[0],q[1],q[2]-separation);
    const exposed=cut||view.wire||view.exploded,edit=!!current.edgeEdit;
    const crowded=(x,y)=>x<12||x>W-12||y<12||y>H-12||(x>W-126&&y<48)||
      (centre&&Math.hypot(x-centre[0],y-centre[1])<26)||
      anchors.some(([,u,v])=>Math.hypot(x-u,y-v)<24);
    for(const inside of [false,true]){
      if((inside||ca<.13)&&!exposed&&!edit)continue;
      const key=inside?'bevelInner':'bevelOuter';
      const fixed=drag?.facet&&drag.target===key?drag.facet:null;
      const choices=[];
      for(const lip of detail.lips){
        if(lip.key!==key||(fixed&&fixed.far!==lip.far))continue;
        const {point,size,length,area,radius,spans}=lip;
        const a=project(point(0,0,0)),b=project(point(length,0,0));
        let axis=project(point(0,1,0)).map((n,i)=>n-a[i]);
        const run=Math.hypot(b[0]-a[0],b[1]-a[1]);
        if(run<62&&!edit)continue;
        if(Math.hypot(...axis)<scale*.2){
          if(!edit)continue;
          axis=project(point(0,0,1)).map((n,i)=>n-a[i]);
        }
        const clear=spans.filter(s=>!s.flat);
        const proposals=[.8,.63,.4,.52,.18,.89,.31,.94,.06].map(r=>r*length);
        for(const {lo,hi} of clear)proposals.push((lo+hi)/2);
        for(const s of fixed?[fixed.s]:proposals){
          if(!clear.some(({lo,hi})=>s>=lo&&s<=hi&&(edit||Math.min(s-lo,hi-s)*run/length>8)))continue;
          const root=project(point(s,size,0));
          const cursor=['ew','nwse','ns','nesw'][(Math.round(Math.atan2(axis[1],axis[0])*4/Math.PI)+4)%4]+'-resize';
          choices.push({root,axis,cursor,size,inside,area,radius,s,far:lip.far});
        }
      }
      // Try both lips and every open span before moving a grip off its
      // physical edge. In compact views retain a short leader to that edge.
      const place=(candidate,shift)=>{
        const [x,y]=candidate.root.map((v,i)=>v+shift[i]);
        if(!fixed&&crowded(x,y))return false;
        anchors.push([key,x,y,{...candidate,shift}]);return true;
      };
      if(choices.some(c=>place(c,fixed?.shift||[0,0])))continue;
      if(edit&&!fixed){
        outer: for(const dist of [27,42,60,90])for(const c of choices){
          const a=Math.atan2(c.axis[1],c.axis[0]);
          for(const j of [0,1,-1,2,-2,3,-3,4]){
            const angle=a+j*Math.PI/4;
            if(place(c,[dist*Math.cos(angle),dist*Math.sin(angle)]))break outer;
          }
        }
      }
    }
  }
  // Width (right), height (above), and an aspect-locked diagonal.
  // Leave the centre available for relocation even at low zoom.
  function tubePins29(project){
    const t=current,x=Bell29.rim(t),y=Bell29.rim(t,true);
    const o=project(t.px,t.py),s=Math.SQRT1_2;
    return [['diam1',0,-y],['diam2',-s*x,s*y],['diam0',x,0]].map(([k,dx,dy])=>{
      const end=project(t.px+dx,t.py+dy),d=end.map((p,i)=>p-o[i]);
      const mult=Math.max(1,16/Math.max(1e-8,Math.hypot(...d)));
      return [k,...d.map((v,i)=>o[i]+mult*v)]
    })
  }
  function drawPin29(key,x,y,hot,active){
    const r=active?8:hot?6.6:4.7;
    circle(x,y,r,active?'#ba450f':key==='diam2'?'#087579':'#ea692b','#fff',1.6);
    if(!hot)return;
    const dx=key==='diam1'?0:key==='diam2'?2.6:3.3,dy=key==='diam0'?0:key==='diam2'?-2.6:3.3;
    line([x-dx,y-dy],[x+dx,y+dy],'#fff',1.65)
  }
  function resizeAnchors(){
    if(duct29&&!inLocal)return localDuct29(resizeAnchors);
    if(mountFault)return [];
    if(pipeFace&&!inLocal)return onPanel(pipeFace,current.py,resizeAnchors);
    if(current?.exit26&&!current.slot&&P&&typeof onResize==='function'){
      const pins=facing25(current.portWall26)>.13?tubePins29((x,y)=>exitPoint26(0,x,y)):[];
      const length=exitLength26();
      if(length)pins.push(['length',...length.tip]);
      return pins
    }
    if(!current?.vent||typeof onResize!=='function'||!P)return [];
    const {px,py,pl,sw,sh,slot,pd,floor}=current;
    const anchors=[],add=(name,x,y,z=0)=>anchors.push([name,...P(x,y,z-separation)]);
    if(ca>.13&&ce>.1){
      if(slot){
        for(const fin of fins()){
          if(!current.bend)add(fin.tip,...fin.point(1));
          add(fin.key,...fin.point(current.bend ? .5 : .4));
        }
        if(current.side22)add('sideWidth22',px+(current.side22==='left'?sw/2:-sw/2),py-sh*.24);
        else if(floor)add('height',px-sw*.24,py-sh/2);
        else{
          for(const [a,b] of [[1,-1],[1,1],[-1,-1],[-1,1]]){
            add('corner'+(a>0?'R':'L')+(b>0?'B':'T'),px+a*sw/2,py+b*sh/2);
          }
        }
      }else{
        anchors.push(...tubePins29((x,y)=>P(x,y,-separation)));
      }
    }
    const side=ca<.3||ce<.35;
    if(bend){
      if(elbowVisible()&&ce>.13)add('elbow',...bend.anchor);
    }else if((view.wire||view.exploded||cut||side)&&Math.hypot(sa,ca*se)>.16){
      if(current.side22&&slot)add('length',px+(current.side22==='left'?1:-1)*(sw+current.t)/2,py,pl);
      else add('length',px,py-(slot?sh/2+current.t/2:Tube29.height(current)/2+Bell29.inside(current)),pl);
    }
    const centre=spaceSlotPins29(anchors);
    bevelHandles(anchors,centre);
    return anchors;
  }
  const editing=target=>target&&target!=='driver'&&target!=='driver21'&&target!=='horn';
  function hitHandle(e){
    if(!(current.vent||current.exit26)||typeof onResize!=='function')return false;
    if(onSlotButton29(e))return 'slotMove29';
    const [u,v]=position(e);
    let best=false,dist=9;
    for(const [key,x,y] of resizeAnchors()){
      const d=Math.hypot(u-x,v-y);
      if(d<dist||(key==='elbow'&&!best&&d<13)){best=key;dist=d}
    }
    if(best)return best;
    if(duct29)return hitSlot29(e);
    if(ca>.13&&ce>.1&&current.slot){
      const [x,y]=at(e),{px,py,sw,sh,floor}=current;
      const yy=y-(py-sh/2);
      for(const fin of fins()){
        const delta=fin.horizontal?y-fin.y:x-fin.x,along=fin.horizontal?x-fin.x:y-fin.y;
        const vel=scale*(fin.horizontal?ce:ca);
        if(Math.abs(delta)<Math.max(4/vel,fin.b/2)&&along>=0&&along<=fin.reach)return fin.key;
      }
      if(floor&&Math.abs(x-px)<=sw/2&&Math.abs(yy)*scale*ce<=7)return 'height';
    }
    return false;
  }
  // Same projection and rib interruptions as the editable solid. Do not mark the rib itself.
  let sectionGeometry17=null;
  function projectSections17(maps){
    const {w,h,d,t,pl,slot,floor,px,py}=current;
    const geo=sectionGeometry17,exposed=cut||view.wire||view.exploded;
    if(slot&&!geo?.valid)return;
    const alongY=!slot||floor||(!current.side22&&geo.sw>=geo.sh);
    const ends=!!(maps.inner?.canvas&&maps.outer?.canvas);
    for(const inner of [true,false]){
      const m=inner?maps.inner:maps.outer;
      if(!m?.canvas?.width||!m.canvas.height||(!exposed&&(inner||ca<.13)))continue;
      const {canvas,x0,x1,y0,y1,i=0}=m;
      if(![x0,x1,y0,y1].every(Number.isFinite)||x1<=x0||y1<=y0)continue;
      // The first windows are the actual free rectangular ducts. Additional windows belong to flares.
      const independent=geo?.split&&!(inner&&geo.shared);
      const branch=independent?geo.windows[i]:null;
      if(independent&&(!branch||i<0||i>=geo.areas.length))continue;
      const cx=branch?.x??px,cy=branch?.y??py;
      const up=inner&&bend,axis=up?bend.path[2][2]:0;
      // Positive x leaves the port. The top of the shelf continues on the front side of the return.
      const project=up?(x,y)=>P(cx,bend.exit-x,axis-y-separation):
        (x,y)=>P(cx-(alongY?0:y),cy-(alongY?y:0),(inner?pl+x:-x)-separation);
      // Crop in physical units. Never stretch a solved texture to fit a smaller cavity.
      // Straight cuts meet at mid-length if both textures would cover the same region.
      const run=bend?(up?bend.up:bend.end):(ends?pl/2:pl);
      const L=Math.max(x0,exposed?-run:0),R=inner?Math.min(x1,up?bend.exit-t:d-t-pl):x1;
      const center=up?axis:alongY?cy:cx,span=up?d:alongY?h:w;
      const B=inner?Math.max(y0,center-span+t):y0,T=inner?Math.min(y1,center-t):y1;
      if(!(R>L&&T>B))continue;
      const a=project(L,T),b=project(R,T),c=project(L,B);
      const ax=(b[0]-a[0])/(R-L),ay=(b[1]-a[1])/(R-L);
      const bx=(c[0]-a[0])/(T-B),by=(c[1]-a[1])/(T-B);
      if(!(Math.abs(ax*by-ay*bx)>1e-7))continue;
      const sx=canvas.width/(x1-x0),sy=canvas.height/(y1-y0);
      g.save();
      g.transform(ax,ay,bx,by,a[0],a[1]);
      // Keep the solver's per-pixel transparency and return-flow contours together.
      g.globalAlpha*=.92;
      g.imageSmoothingEnabled=true;
      g.drawImage(canvas,(L-x0)*sx,(y1-T)*sy,(R-L)*sx,(T-B)*sy,0,0,R-L,T-B);
      g.restore();
    }
  }
  function traceLip17(){
    const colors=view.riskCue17,exposed=cut||view.wire||view.exploded;
    const project=q=>P(q[0],q[1],q[2]-separation);
    const trace=(pts,inside,closed)=>{
      g.setLineDash(inside?[6,4]:[]);
      poly(pts,null,'#102233e6',5.5,closed);
      poly(pts,null,colors[inside?'inner':'outer'],3,closed)
    };
    g.save();g.lineCap='butt';g.lineJoin='round';
    if(current.slot){
      for(const lip of detail?.lips||[]){
        if((lip.inside||ca<.13)&&!exposed)continue;
        for(const {lo,hi,flat} of lip.spans){
          if(flat||hi<=lo)continue;
          const face=(s)=>project(lip.point(s,lip.size,0));
          trace([face(lo),face(hi)],lip.inside,false)
        }
      }
    }else{
      const {px,py,pl,pd}=current;
      for(const inside of [false,true]){
        if((inside||ca<.13)&&!exposed)continue;
        trace(Array.from({length:80},(_,i)=>{
          const a=tau*i/80;
          return project([px+.5*pd*Math.cos(a),py+.5*pd*Math.sin(a),inside?pl:0])
        }),inside,true)
      }
    }
    g.restore()
  }
  function portHandles(){
    if(DW29.sidePair(current)||current.shape29&&['parallel','series'].includes(current.isobaric))return;
    const {px,py,pl,pd,sw,sh,slot,ribH}=current;
    const target=drag?drag.target:hover,hot=editing(target)&&!target.startsWith('tube28:'),front=ca>.13&&ce>.1;
    g.save();
    g.font='600 12px "Segoe UI", Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';
    function badge(x,y,w,label,active){
      g.fillStyle=active?'#ba450f':'#152b36f2';
      g.beginPath();g.roundRect(x-w/2,y-13,w,26,6);g.fill();
      g.lineWidth=1;g.strokeStyle='#ffffffaa';g.stroke();
      g.fillStyle='#fff';g.fillText(label,x,y,w-10);
    }
    const fp=(x,y)=>P(x,y,-separation);
    if(hot&&front&&drag?.type!=='rib39'&&!diameterDrag16()&&target!=='slotMove29'&&target!=='length'&&target!=='elbow'&&!target.startsWith('bevel')){
      const [u,v]=fp(px,py-(slot?sh:Tube29.height(current)+Bell29.extra(current))*.5);
      const rib=fins().find(f=>target===f.key||target===f.tip);
      if(rib&&view.magnet&&drag){
        const {ribT,ribCount}=current,hor=rib.horizontal,span=hor?sh:sw,axis=hor?py:px;
        const off=ribCount===2?(span+ribT)/6:0;
        g.save();g.setLineDash([4,3]);
        for(let ref of (off?[axis-off,axis+off]:[axis])){
         const locked=Math.abs(rib.center-ref)<.001;
         line(hor?fp(px-sw/2-14,ref):fp(ref,py-sh/2-14),hor?fp(px+sw/2+14,ref):fp(ref,py+sh/2+14),locked?'#03e6db':'#456588',locked?2:1)
        }
        g.restore()
      }
      const text=rib?(rib.horizontal?'Y ':'X ')+Number(rib.center.toFixed(2)).toLocaleString('ru-RU')+(rib.horizontal?'  ·  W ':'  ·  H ')+Number(ribH.toFixed(2)).toLocaleString('ru-RU')+' мм':
        (slot?Math.round(sw)+' × '+Math.round(sh):Tube29.text(current,Math.round))+' мм';
      const yy=v<51?v+Math.max(52,(slot?sh:Tube29.height(current))*ce*scale+29):v-27;
      const width=Math.min(W-8,Math.ceil(g.measureText(text).width)+16);
      badge(Math.max(width/2+4,Math.min(W-width/2-4,u)),Math.max(16,Math.min(H-16,yy)),width,text,false);
    }
    const pins=resizeAnchors();
    for(const [key,x,y,,root] of pins){
      if(!root)continue;
      line(root,[x,y],'#ffffffdc',3);
      line(root,[x,y],key===target?'#ba450f':'#163f54',1.45);
      circle(...root,2.4,'#163f54','#fff',1);
    }
    for(const [key,x,y,bevel] of pins){
      const active=target===key;
      const fin=key.startsWith('rib'),length=key==='length';
      if(bevel){
        if(bevel.shift.some(v=>Math.abs(v)>1)){
          line(bevel.root,[x,y],'#ffffffdc',3);
          line(bevel.root,[x,y],active?'#ba450f':'#163f54',1.45);
          circle(...bevel.root,2.4,'#163f54','#fff',1);
        }
        if(active){
          const area=bevel.area>0?' · '+Number((bevel.area/100).toFixed(1)).toLocaleString('ru-RU')+' см²':'';
          const label=(bevel.inside?'Выход':'Вход')+' · '+(bevel.radius?'R ':'45° ')+Number(bevel.size.toFixed(1))+' мм'+area;
          const width=Math.min(W-10,Math.ceil(g.measureText(label).width)+19);
          const cx=Math.max(width/2+4,Math.min(W-width/2-4,x));
          const cy=y<55||(cx>W-115-width/2&&y<85)?y+32:y-32;
          badge(cx,Math.min(H-16,cy),width,label,true);
        }
        const r=active?10:current.edgeEdit?9:7;
        if(bevel.radius){
          circle(x,y,r,active?'#ba450f':bevel.inside?'#235480':'#075c65','#fff',1.6);
          g.save();g.font='700 '+(r+1)+'px "Segoe UI", Arial, sans-serif';
          g.fillStyle='#fff';g.fillText('R',x,y+.2);g.restore();
        }else{
          poly([[x,y-r],[x+r,y],[x,y+r],[x-r,y]],active?'#ba450f':'#163f54','#fff',1.5);
          line([x-2.6,y+2.6],[x+2.6,y-2.6],'#ffd28c',1.8);
        }
      }else if(key==='elbow'){
        if(active&&!drag){
          const yy=y<64?y+33:y-33;
          badge(Math.max(69,Math.min(W-69,x)),Math.max(16,Math.min(H-16,yy)),134,
            'Доска '+Math.round(bend.up)+' мм',true);
        }
        circle(x,y,active?12:10,active?'#bf430c':'#d75919','#fff',1.9);
        g.save();
        if(duct29){
          const [a,b]=ductAxes29()[1];g.translate(x,y);g.rotate(Math.atan2(b,a)-Math.PI/2);g.translate(-x,-y)
        }
        line([x,y-5.3],[x,y+5.3],'#fff',1.8);
        for(const s of [-1,1])poly([[x-3,y+2.25*s],[x,y+5.3*s],[x+3,y+2.25*s]],null,'#fff',1.75,false);
        g.restore();
      }else if(length){
        const [u,v]=current.side22&&slot?fp(px+(current.side22==='left'?1:-1)*(sw+current.t)/2,py):fp(px,py-(slot?sh/2+current.t/2:Tube29.height(current)/2+Bell29.outside(current)));
        g.save();g.setLineDash([5,4]);line([u,v],[x,y],'#bb510f',2);g.restore();
        circle(x,y,active?8:6.5,'#c45413','#fff',1.8);
        circle(x,y,2,'#fff');
      }else{
        if(key.startsWith('diam')){drawPin29(key,x,y,hot,active);continue}
        if(!hot&&key.startsWith('corner')&&key!=='cornerRT'&&key!=='cornerLB')continue;
        const radius=active?8:hot?5.4:4.7;
        circle(x,y,radius,active?'#d94610':fin?'#087579':'#ea692b','#fff',1.6);
        if(fin){
          const horizontal=mouseStyle(key)==='ew-resize';
          const a=horizontal?radius*.54:0,b=horizontal?0:radius*.54;
          line([x-a,y-b],[x+a,y+b],'#fff',1.7);
        }else if(hot)circle(x,y,1.55,'#fff');
      }
    }
    g.restore();
  }
  function mouseStyle(t){
    if(current?.bp22)return t?(t==='h'?'ns-resize':t==='lf'||t==='lr'||t==='d'?'move':'ew-resize'):'grab';
    if(!t)return 'grab';
    if(t.startsWith('bevel'))return (drag?.facet??resizeAnchors().find(a=>a[0]===t)?.[3])?.cursor||'move';
    if(t.startsWith('box:'))return boxHUD?.handles.find(h=>h.key===t)?.cursor||'grab';
    if(t.startsWith('rib'))return t.startsWith('ribH')===(current.ribDir==='h')?'ew-resize':'ns-resize';
    if(t==='diam2')return 'nesw-resize';
    if(['diam0','sideWidth22'].includes(t))return 'ew-resize';
    if(['height','diam1','elbow'].includes(t))return 'ns-resize';
    if(t==='cornerLT'||t==='cornerRB')return 'nwse-resize';
    if(t==='cornerRT'||t==='cornerLB')return 'nesw-resize';
    return 'move';
  }
  function resizePort(e){
    const {target:k,snapshot:q}=drag;
    const bounds=canvas.getBoundingClientRect();
    const dx=(e.clientX-drag.cx)*W/bounds.width,dy=(e.clientY-drag.cy)*H/bounds.height;
    const put=(name,v)=>onResize({[name]:Math.round(v)});
    if(drag.facet){
      const {axis:[a,b],size}=drag.facet;
      return put(k,Math.max(0,Math.min(q.t,size+(dx*a+dy*b)/(a*a+b*b))));
    }
    // The upright changes along Y only. X/Z remain fixed as the camera turns.
    if(k==='length'||k==='elbow'){drag.lengthPoint=position(e);render()}
    if(duct29){
      // Drag along the projected board axis even when it is horizontal.
      const [u,v]=localDuct29(ductAxes29);
      const along=([a,b])=>(dx*a+dy*b)/(a*a+b*b);
      if(k==='elbow')return put('pl',q.pl-along(v));
      if(k==='height')return put('sh',q.sh-along(v));
      if(k.startsWith('rib')){
        const height=k.startsWith('ribH'),name=height?'ribH':k;
        return put(name,q[name]+along((q.ribDir==='h')===height?u:v))
      }
    }
    if(k==='elbow')return put('pl',q.pl-dy/(drag.frozen.scale*ce));
    const wallDelta=()=>{
      const f=PR25.project(current,current.portWall26,P,separation);
      const start=f.uv([0,0]),end=f.uv([dx,dy]);
      return end.map((v,i)=>v-start[i])
    };
    const [ux,uy]=current.exit26?wallDelta():pipeFace?pipeFace.delta([dx,dy]):[dx/(scale*ca),(dy/scale-se*sa*dx/(scale*ca))/ce];
    if(k==='length'){
      const [vx,vy]=current.exit26?exitLength26()?.vec||[0,0]:pipeFace?pipeFace.C:[scale*sa,-scale*se*ca];
      if(vx*vx+vy*vy<1e-8)return;
      return put('pl',q.pl+(dx*vx+dy*vy)/(vx*vx+vy*vy));
    }
    if(k==='ribX'||k==='ribX2')return put(k,q[k]+(q.ribDir==='h'?uy:ux));
    if(k==='ribH'||k==='ribH2')return put('ribH',q.ribH+(q.ribDir==='h'?ux:uy));
    if(k==='sideWidth22')return put('sw',q.sw+(q.side22==='left'?ux:-ux));
    if(k==='height')return put('sh',q.sh-uy);
    if(k.startsWith('diam')){
      if(!Number.isFinite(ux+uy))return;
      const w=q.pd,h=Tube29.height(q),rx=Bell29.rim(q),ry=Bell29.rim(q,true);
      const edit=(r,d)=>Math.min(600,Math.max(10,Math.round(Math.min((r+d)/.59,2*(r+d-3))-Bell29.extra(q))));
      if(k==='diam0')return onResize({pd:edit(rx,ux),ph29:h});
      if(k==='diam1')return onResize({pd:w,ph29:edit(ry,-uy)});
      const factor=1+Math.SQRT2*(ry*uy-rx*ux)/(rx*rx+ry*ry);
      const max=Math.max(w,h),s=Math.min(600/max,Math.max(10/Math.min(w,h),Math.round(factor*max)/max));
      return onResize({pd:w*s,ph29:h*s})
    }
    if(k.startsWith('corner')){
      const sx=k[6]==='R'?1:-1,sy=k[7]==='B'?1:-1;
      const sw=Math.max(1,Math.round(q.sw+ux*sx)),sh=Math.max(1,Math.round(q.sh+uy*sy));
      return onResize({sw,sh,px:q.px+(sw-q.sw)*sx/2,py:q.py+(sh-q.sh)*sy/2});
    }
  }
  function pick(e){
    if(!P||!current)return false;
    if(current.bp22&&view.bp29)return pickBP29(position(e));
    const edge=()=>boxHUD?.pick(position(e))?.key||false;
    if(boxMode())return edge();
    return pickObject(e)||edge();
  }
  function pickObject(e){
    if(DW29.sidePair(current)||shaped&&['parallel','series'].includes(current.isobaric))return false;
    if(shaped)return pickShaped(e);
    const wallHit=pickExit26(e);if(wallHit)return wallHit;
    const piHit=pickPr25(e);if(piHit)return piHit;
    const handle=hitHandle(e);
    if(handle)return handle;
    if(DW29.any(current))for(const [i,d] of Drivers29.all(current).entries()){
      const f=DW29.key(d);if(facing25(f)<=.05)continue;
      const [u,v]=PR25.project(current,f,P,separation).uv(position(e));
      if(current.contour29?Frame29.hit(current.contour29,u-d.x,v-d.y):Math.hypot(u-d.x,v-d.y)<=current.diam/2){
        if(!i)return 'driver';
        pickedHead29=i;return 'driver21'
      }
    }
    if(ca<.12||ce<.1)return false;
    const [x,y]=at(e);
    if(activeHorn&&typeof onMove==='function'){
      const [mx,my]=at(e,activeHorn.end);
      if(Math.hypot(mx-current.x,my-current.y)<=activeHorn.r2*1.05)return 'horn';
    }
    if(!DW29.on(current)&&(typeof onMove==='function'||canvas.risDriverClick)&&RISSceneSolids.hit(current,z=>at(e,z)))return 'driver';
    if(canvas.risMove21)for(const [i,d] of Drivers29.extra(current).entries())if(DW29.key(d)==='front'&&RISSceneSolids.hit({...current,...d},z=>at(e,z))){pickedHead29=i+1;return 'driver21'}
    if(duct29||!current.vent||typeof onPortMove!=='function')return false;
    if(pipes28)return false;
    const dx=x-current.px,dy=y-current.py,pad=cut?current.t:3;
    const hit=current.slot
      ? Math.abs(dx)<=current.sw/2+pad&&Math.abs(dy)<=current.sh/2+pad
      : Tube29.hit(current,dx,dy);
    return hit?(current.side22&&current.slot&&typeof onResize==='function'?'sideWidth22':current.floor&&current.slot&&typeof onResize==='function'?'height':'port'):false;
  }
  const subscriptions=[],savedStyle={cursor:canvas.style.cursor,touchAction:canvas.style.touchAction};
  let disposed=false;
  function sceneData(p,options){
      if(canResize&&!!view.resize!==!!options?.resize){
        cancelGuide40();finishBox();boxHUD=null;drag=null;hover=false;canvas.style.cursor='grab';
      }
      if(!p.bp22&&canvas.bp29PreviousTitle){canvas.setAttribute('aria-label',canvas.bp29PreviousTitle);delete canvas.bp29PreviousTitle;delete canvas.bp29Anchors}
      view=options?{...options}:{};current={...p};
      pipes28=multi20(p)&&!p.bp22&&!p.shape29?[p,...p.ports20]:null;
      if(p.horn)current.vent=false;
      duct29=Elbow29.on(p)?Elbow29.frame(p):null;
      if(duct29)Elbow29.sync(current);
      else if(Dock26.active(p)){current.exit26=true;current.vent=false}
      if(!duct29&&p.vent&&p.slot&&p.floor){current.sw=p.w-2*p.t;current.px=p.w/2;current.py=p.h-p.t-p.sh/2}
      bend=RISSceneSolids.elbow(duct29?duct29.local():current);
      const geometry=current.vent&&current.slot&&typeof portGeometry==='function'?portGeometry(current):null;
      if(geometry?.ribCount){
        current.ribX=geometry.ribX;current.ribX2=geometry.ribX2;
      }
      sectionGeometry17=geometry;
      detail=RISSceneSolids.portDetail(duct29?duct29.local():current,bend,geometry);
  }
  if(still){
    sceneData(still.project,still.options);
    return (a,b,section)=>{az=a;el=b;cut=section;draw()}
  }
  function listen(target,key,fn,options){
    target.addEventListener(key,fn,options);
    subscriptions.push(()=>target.removeEventListener?.(key,fn,options));
  }
  canvas.style.touchAction='none';
  canvas.style.cursor='grab';
  function pan(e){
    const [x,y]=position(e);
    panX=drag.panX+x-drag.q[0];panY=drag.panY+y-drag.q[1];
  }
  // R35. Project the same in-plane construction used by the drill sheet.
  // Keep the committed solid in place and draw only a movable preview.
  function cancelGuide40(){
    if(!drag?.session35)return;
    const {id,scope40}=drag;
    drag=null;hover=false;canvas.style.cursor='grab';
    scope40?.done();
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    render()
  }
  function captureGuide40(){
    if(drag.session35)drag.scope40=canvas.risBegin40(canvas,drag.id,cancelGuide40);
    canvas.setPointerCapture(drag.id)
  }
  function previewHead35(e,ctrl=e.ctrlKey){
    const m=PR25.project(current,drag.wall,P,separation),rect=canvas.getBoundingClientRect();
    if(!Number.isFinite(m.det)||Math.abs(m.det)<1e-9){drag.preview35=null;return}
    const [u,v]=m.uv(position(e));
    drag.last35=e;
    const [w,h]=PR25.dims(current,drag.wall);
    // An intentional release on a different visible panel is the only
    // hand-off. Moving back onto the original panel drops that proposal.
    if((drag.type==='head29'||drag.session35.transfer)&&!separation&&
        (u<0||u>w||v<0||v>h)){
      for(const k of Object.keys(PR25.dirs)){
        if(k===drag.wall||facing25(k)<=.05)continue;
        const [U,V]=PR25.project(current,k,P,separation).uv(position(e));
        const [width,height]=PR25.dims(current,k);
        if(U>=0&&V>=0&&U<=width&&V<=height){
          drag.preview35=drag.session35.across(k,U,V);return
        }
      }
    }
    if(drag.session35.transfer){drag.preview35=null;return}
    drag.preview35=drag.session35.read(u-drag.du,v-drag.dv,
      {a:m.a*rect.width/W,b:m.b*rect.height/H,c:m.c*rect.width/W,d:m.d*rect.height/H},ctrl)
  }
  function paintHead35(out){
    const {x,y,r,cut,why,lines,caption,clearance}=out;
    const {o,a,b,c,d}=PR25.project(current,out.face40||drag.wall,P,separation);
    const at=(u,v)=>[o[0]+a*u+c*v,o[1]+b*u+d*v];
    const center=at(x,y);
    g.save();
    if(out.plates){
      for(const plate of out.plates){
        g.beginPath();
        for(const pt of plate)g.lineTo(...at(...pt));
        g.closePath();g.fillStyle=why?'#e82b22bb':'#00a8b8cc';g.fill();
        g.strokeStyle='#fff';g.lineWidth=4;g.stroke();
        g.strokeStyle=why?'#b52b13':'#005579';g.lineWidth=2;g.stroke()
      }
    }else for(const rad of [r,cut]){
      g.beginPath();
      for(let j=0;j<=80;j++){
        const t=tau*j/80,z=at(x+rad*Math.cos(t),y+rad*Math.sin(t));
        if(j)g.lineTo(...z);else g.moveTo(...z)
      }
      g.setLineDash(rad===r?[6,3]:[]);
      g.fillStyle=why?'#e82b2244':'#008ab644';g.fill();
      g.strokeStyle='#fff';g.lineWidth=4;g.stroke();
      g.strokeStyle=why?'#b52b13':'#005579';g.lineWidth=2;g.stroke()
    }
    g.setLineDash([]);
    for(const [u,v,U,V] of lines){
      line(at(u,v),at(U,V),'white',4);
      line(at(u,v),at(U,V),'#b20c78',2)
    }
    for(const {color,text,segment:[x,y,X,Y]} of out.measures){
      const A=at(x,y),B=at(X,Y),len=Math.hypot(A[0]-B[0],A[1]-B[1]);
      const theta=Math.atan2(B[1]-A[1],B[0]-A[0]);
      g.save();g.translate(...A);g.rotate(theta);
      g.beginPath();g.moveTo(0,0);g.lineTo(len,0);
      for(const u of [0,len]){g.moveTo(u,-5);g.lineTo(u,5)}
      g.strokeStyle='#fff';g.lineWidth=5;g.stroke();g.strokeStyle=color;g.lineWidth=2.5;g.stroke();
      g.font='bold 12px system-ui';g.textAlign='center';
      if(len>=g.measureText(text).width+9){
        g.translate(len/2,0);if(Math.abs(theta)>Math.PI/2)g.rotate(Math.PI);
        g.strokeStyle='#fff';g.lineWidth=3;g.strokeText(text,0,-9);g.fillStyle=color;g.fillText(text,0,-9)
      }
      g.restore()
    }
    g.restore();
    const tx=Math.max(0,Math.min(W,center[0]));
    const ty=out.measures.length?(center[1]<H/2?H-50:21):Math.min(H-33,Math.max(31,center[1]<92?center[1]+62:center[1]-53));
    for(const [i,msg] of [caption,clearance].entries()){
      const y0=ty+27*i;
      portText26([tx,y0+30],msg,!!why)
    }
  }
  function keyHead35(e){
    if(!drag?.session35||!drag.scope40.check())return;
    if(e.key==='Escape'||e.type==='blur'){
      if(e.key){e.preventDefault();e.stopImmediatePropagation()}
      cancelGuide40()
    }else if(e.key==='Control'&&drag.last35&&!e.repeat){
      previewHead35(drag.last35,e.ctrlKey);render()
    }
  }
  listen(window,'keydown',keyHead35,true);
  listen(window,'keyup',keyHead35,true);
  listen(window,'blur',keyHead35);
  const suppressMiddle=e=>{if(e.button===1)e.preventDefault()};
  listen(canvas,'mousedown',suppressMiddle);
  listen(canvas,'auxclick',suppressMiddle);
  listen(canvas,'pointerdown',e=>{
    if(drag||!P||(e.button!==0&&e.button!==1))return;
    e.preventDefault();
    if(e.button===1){
      drag={type:'pan',id:e.pointerId,q:position(e),panX,panY};
      hover=false;canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor='grabbing';render();return;
    }
    const fin=hitPlate29(e);
    if(fin){
     drag={type:'plate29',fin,q:position(e),id:e.pointerId};
     canvas.setPointerCapture(e.pointerId);canvas.style.cursor='move';canvas.risFin29('start',fin);render();return
    }
    const target=pick(e),box=!current.bp22&&boxHUD?.handles.find(h=>h.key===target);
    if(current.bp22&&target&&view.bp29){
      drag={type:'bp29',key:target,id:e.pointerId,q:position(e),frozen:framing,vec:bpPins29[target].vec,on:view.bp29.on};
      drag.on(drag,'start');canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';render();return
    }
    if(box){
      drag={...box,id:e.pointerId,target,q:position(e),frozen:framing,offset:separation,applied:box.size,requested:box.size};
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor=box.cursor;
      onBoxResize(box.axis,box.size,'start',box.negative);
      render();return;
    }

    if(target!=='port'&&target!=='mouth26'&&!String(target).startsWith('tube28:'))canvas.risDisarm40?.();
    if(target==='ribX'||target==='ribX2'){
      const session35=canvas.risRib39?.(target);
      if(session35){
        const wall='front',origin=position(e);
        const [u,v]=PR25.project(current,wall,P,separation).uv(origin);
        drag={type:'rib39',target,id:e.pointerId,wall,origin,session35,
          du:u-current[target],dv:v-current[target]};
        captureGuide40();canvas.style.cursor=mouseStyle(target);render();return
      }
    }
    if(target==='slotMove29'){
      drag={type:'slot29',target,id:e.pointerId,origin:position(e),wall:duct29.face,valid:true};
      canvas.risElbow29(null,null,null,'start');
      canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';render();return
    }
    if(shaped&&!separation&&canvas.risFacet29&&!mountFault&&
       (target==='driver'&&!current.twin21||target==='port'&&!current.slot)){
      const part=target==='port',o=position(e),f=part?pipeFace:headFace;
      const [x,y]=f.inverse(o);
      const offset=[x-(part?current.px:current.x),y-(part?current.py:current.y)];
      drag={type:'facet29',id:e.pointerId,target,origin:o,snapshot:current,primary:f,opposite:otherFace,
        legacy:f.id==='front'||f.id==='back',offset,moved:false};
      canvas.setPointerCapture(e.pointerId);canvas.style.cursor='move';hover=target;render();return
    }
    if((target==='driver'||target==='driver21')&&canvas.risHead29&&DW29.eligible(current)){
      const index=target==='driver21'?pickedHead29:0,head=Drivers29.all(current)[index];
      const wall=DW29.key(head),o=position(e),[u,v]=PR25.project(current,wall,P,separation).uv(o);
      drag={type:'head29',target,index,id:e.pointerId,session35:canvas.risGuides35?.(index),wall,du:u-head.x,dv:v-head.y,origin:o};
      captureGuide40();canvas.style.cursor='move';hover=target;render();return
    }
    if(!shaped&&(target==='port'||target==='mouth26'||String(target).startsWith('tube28:'))&&canvas.risPipe38){
      const id=String(target).startsWith('tube28:')?Number(target.slice(7)):current.tubeId28??1;
      const session35=canvas.risPipe38(id,e);
      if(session35){
        const {t}=session35,wall=t.portWall26,origin=position(e);
        const [u,v]=PR25.project(current,wall,P,separation).uv(origin);
        drag={type:'pipe38',target,id:e.pointerId,session35,wall,du:u-t.px,dv:v-t.py,origin};
        captureGuide40();canvas.style.cursor='move';hover=target;render();return
      }
    }
    if(!shaped&&(target==='mouth26'||target==='port'&&Dock26.eligible(current))&&canvas.risDock27){
     const wall=current.portWall26||'front';
     const [u,v]=PR25.project(current,wall,P,separation).uv(position(e));
     drag={type:'dock27',target,id:e.pointerId,wall,du:u-current.px,dv:v-current.py,snapshot:current,origin:position(e)};
     canvas.setPointerCapture(e.pointerId);canvas.style.cursor='move';hover=target;render();return
    }
    if(target==='mouth26'){
     const [u,v]=PR25.project(current,current.portWall26,P,separation).uv(position(e));
     drag={type:'mouth26',id:e.pointerId,target,du:u-current.px,dv:v-current.py};
     canvas.setPointerCapture(e.pointerId);canvas.style.cursor='move';hover=target;render();return
    }
    if(target&&target.startsWith('pr25:')){
     const pi=+target.slice(5),s=current.pr25.spots[pi],q=position(e),[u,v]=PR25.project(current,s.face,P,separation).uv(q);
     drag={type:'pr25',target,id:e.pointerId,pi,wall25:s.face,du:u-s.u,dv:v-s.v};hover=target;canvas.setPointerCapture(e.pointerId);canvas.style.cursor='move';
     canvas.risPR25(pi,s,'start');render();return
    }
    const z=target==='horn'?activeHorn.end:0,[x,y]=shaped?shapeCursor(e,z,target):at(e,z),port=target==='port';
    const pos29=target==='driver21'?Drivers29.all(current)[pickedHead29]:current;
    drag={id:e.pointerId,target,snapshot:{...current},az,el,z,frozen:framing,cx:e.clientX,cy:e.clientY,driverIndex:pickedHead29,
      dx:x-(port?current.px:pos29.x),dy:y-(port?current.py:pos29.y)};
    if(target&&target.startsWith('bevel'))drag.facet=resizeAnchors().find(a=>a[0]===target)?.[3];
    if(duct29&&target&&(target.startsWith('rib')||target==='height'||target==='elbow')){
      const pin=resizeAnchors().find(a=>a[0]===target),root=pin?.[4];
      drag.grip29=root?[pin[1]-root[0],pin[2]-root[1]]:[0,0]
    }
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor=target?mouseStyle(target):'grabbing';
    render();
  });
  listen(canvas,'pointermove',e=>{
    if(!drag){
      if(hitPlate29(e)){canvas.style.cursor='move';return}
      const hit=pick(e);
      if(hit!==hover){hover=hit;render()}
      canvas.style.cursor=mouseStyle(hit);
      return;
    }
    if(e.pointerId!==drag.id)return;

    if(drag.type==='facet29'){moveFacet29(e);return}
    if(drag.type==='slot29'){moveSlot29(e);return}
    if(drag.scope40&&!drag.scope40.check())return;
    if(drag.type==='rib39'){
      if(!drag.moved&&position(e).every((v,i)=>Math.abs(v-drag.origin[i])<1))return;
      drag.moved=true;previewHead35(e);render();return
    }
    if(drag.type==='head29'){
      const pt=position(e);
      if(!drag.moved&&Math.hypot(pt[0]-drag.origin[0],pt[1]-drag.origin[1])<3)return;
      drag.moved=true;
      if(drag.session35){previewHead35(e);render();return}
      const project=k=>{
        const [u,v]=PR25.project(current,k,P,separation).uv(pt),[w,h]=PR25.dims(current,k);
        return {k,u,v,inside:u>=0&&u<=w&&v>=0&&v<=h}
      };
      let o=project(drag.wall);
      if(!o.inside&&!separation)o=Object.keys(PR25.dirs).filter(k=>k!==drag.wall&&facing25(k)>.05).map(project).find(q=>q.inside)||o;
      const changed=o.k!==drag.wall;
      if(canvas.risHead29(o.k,o.u-(changed?0:drag.du),o.v-(changed?0:drag.dv),null,drag.index)&&changed){
        drag.wall=o.k;drag.du=drag.dv=0
      }
      render();return
    }
    if(drag.type==='bp29'){slideBP29(e);return}
    if(drag.type==='plate29'){shiftPlate29(e);return}
    if(drag.type==='pipe38'){
      const pt=position(e);
      if(!drag.moved&&Math.hypot(pt[0]-drag.origin[0],pt[1]-drag.origin[1])<2)return;
      drag.moved=true;previewHead35(e);render();return
    }
    if(drag.type==='dock27'){
     const pt=position(e);
     if(!drag.dockMoved&&Math.hypot(pt[0]-drag.origin[0],pt[1]-drag.origin[1])<2)return;
     drag.dockMoved=true;
     function get(k){
      const [w,h]=PR25.dims(current,k),[u,v]=PR25.project(current,k,P,separation).uv(pt);
      return {k,u,v,inside:u>=0&&u<=w&&v>=0&&v<=h}
     }
     let t=get(drag.wall);
     if(!t.inside&&!separation){
      const other=Object.keys(Dock26.names).filter(k=>k!==drag.wall&&facing25(k)>.05&&(!(current.slot||current.shape29)||!PR25.dirs[k][1])).map(get).find(v=>v.inside);
      if(other)t=other
     }
     const change=t.k!==drag.wall;
     const ok=canvas.risDock27(t.k,t.u-(change?0:drag.du),t.v-(change?0:drag.dv));
     if(ok&&change){
      drag.wall=t.k;drag.du=drag.dv=0;drag.target=hover=t.k==='front'?'port':'mouth26'
     }
     render();return
    }
    if(drag.type==='mouth26'){
     const [u,v]=PR25.project(current,current.portWall26,P,separation).uv(position(e));
     onPortMove?.(Math.round(u-drag.du),Math.round(v-drag.dv));render();return
    }
    if(drag.type==='pr25'){movePr25(e);render();return}
    if((drag.target==='driver'||drag.target==='driver21')&&!drag.moved){
      if(Math.hypot(e.clientX-drag.cx,e.clientY-drag.cy)>=4)drag.moved=true;
      else if(canvas.risDriverClick)return;
    }
    if(drag.type==='pan'){
      pan(e);
    }else if(drag.type==='box'){
      changeBox(e);
    }else if(editing(drag.target)&&drag.target!=='port'){
      resizePort(e);
    }else if(drag.target){
      if(shaped&&drag.target==='driver'){
        drag.swap=switchedSide(e);
        if(drag.swap||Math.abs(headFace.cos)<.12||otherFace&&Math.abs(ca)<=.38&&Math.abs(e.clientX-drag.cx)>Math.abs(e.clientY-drag.cy)){render();return}
      }
      const [x,y]=shaped?shapeCursor(e,drag.z,drag.target):at(e,drag.z);
      const move=drag.target==='port'?onPortMove:drag.target==='driver21'?canvas.risMove21:onMove;
      if(drag.target==='driver21')move?.(Math.round(x-drag.dx),Math.round(y-drag.dy),drag.driverIndex);
      else move?.(Math.round(x-drag.dx),Math.round(y-drag.dy));
    }else{
      az=drag.az-(e.clientX-drag.cx)*.009;
      el=Math.min(1.51,Math.max(-1.51,drag.el+(e.clientY-drag.cy)*.0075));
    }
    render();
  });
  function changeBox(e){
    const [x,y]=position(e),item=drag;
    const requested=RISSceneSolids.boxValue(item,x-item.q[0],y-item.q[1]);
    if(!Number.isFinite(requested)||requested===item.requested)return;
    item.requested=requested;
    const applied=onBoxResize(item.axis,requested,'move',item.negative);
    item.applied=Number.isFinite(applied)?applied:current[item.axis];
  }
  function finishBox(){
    if(drag?.type!=='box')return;
    const {axis,applied,negative}=drag;
    drag=null;
    onBoxResize(axis,applied,'end',negative);
  }
  const end=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(drag.scope40){
      if(!drag.scope40.check())return;
      if(e.type!=='pointerup'){cancelGuide40();return}
      drag.scope40.done()
    }
    if(drag.type==='facet29'){
      if(e.type==='pointerup')moveFacet29(e);
      const t=drag;current=t.snapshot;drag=null;hover=false;canvas.style.cursor='grab';
      if(e.type==='pointerup'){
        if(t.moved&&t.valid)canvas.risCommitFacet29(...t.commit);
        else if(t.moved&&t.hit&&t.hit.id!==t.primary.id&&globalThis.irisShape29.curved(t.snapshot))
          canvas.risCommitFacet29(t.hit.id,t.target==='port',t.hit.at,true);
        else if(!t.moved&&t.target==='driver')canvas.risDriverClick?.()
      }
      render();return
    }
    if(drag.type==='slot29'){
      if(e.type==='pointerup')moveSlot29(e);
      const commit=e.type==='pointerup'&&drag.valid&&drag.moved;
      drag=null;hover=false;canvas.style.cursor='grab';
      canvas.risElbow29(null,null,null,commit?'end':'cancel');render();return
    }
    if(drag.type==='pipe38'||drag.type==='rib39'){
      const d=drag;
      if(d.moved&&e.type==='pointerup')previewHead35(e);
      drag=null;hover=false;canvas.style.cursor='grab';
      if(e.type==='pointerup'){
        if(d.moved)d.session35.finish(d.preview35);
        else if(d.session35.idx)canvas.risTube20(d.session35.idx-1)
      }
      render();return
    }
    if(drag.type==='head29'){
      if(drag.session35&&drag.moved&&e.type==='pointerup')previewHead35(e);
      const d=drag;drag=null;hover=false;canvas.style.cursor='grab';
      if(d.session35&&d.moved){
        if(e.type==='pointerup')d.session35.finish(d.preview35)
      }else if(d.moved)canvas.risHead29(null,0,0,e.type==='pointerup'?'end':'cancel');
      else if(e.type==='pointerup')canvas.risDriverClick?.();
      render();return
    }
    if(drag.type==='bp29'){
      if(e.type==='pointerup')slideBP29(e);
      const t=drag;drag=null;hover=false;canvas.style.cursor='grab';
      t.on(t,e.type==='pointerup'?(t.moved?'end':'click'):'cancel');render();return
    }
    if(drag.type==='plate29'){
     if(e.type==='pointerup')shiftPlate29(e);
     canvas.risFin29(e.type==='pointercancel'?'cancel':'end',drag.fin)
    }
    if(drag.type==='dock27'&&drag.dockMoved)canvas.risDock27(null,null,null,e.type==='pointercancel'?'cancel':'end');
    if(drag.type==='pr25'){if(e.type==='pointerup')movePr25(e);canvas.risPR25(drag.pi,null,e.type==='pointercancel'?'cancel':'end')}
    if(shaped&&drag.target==='driver'&&e.type==='pointerup'&&switchedSide(e)){
      drag=null;hover=false;canvas.style.cursor='grab';canvas.risShapeBack();render();return
    }
    const driverClick=e.type==='pointerup'&&(drag.target==='driver'||drag.target==='driver21')&&!drag.moved&&
      Math.hypot(e.clientX-drag.cx,e.clientY-drag.cy)<4;
    const box=drag.type==='box';
    if(drag.type==='pan'&&e.type==='pointerup')pan(e);
    if(box&&e.type==='pointerup')changeBox(e);
    finishBox();
    drag=null;hover=!box&&e.pointerType==='mouse'&&pick(e);
    canvas.style.cursor=mouseStyle(hover);
    render();
    if(driverClick)canvas.risDriverClick?.();
  };
  listen(canvas,'pointerup',end);
  listen(canvas,'pointercancel',end);
  listen(canvas,'lostpointercapture',end);
  listen(canvas,'pointerleave',()=>{if(!drag&&hover){hover=false;render()}});
  listen(canvas,'wheel',e=>{
    if(e.ctrlKey||drag)return;
    e.preventDefault();
    zoom=Math.min(3,Math.max(.5,zoom*Math.exp(-.0014*e.deltaY*(e.deltaMode===1?16:1))));
    if(Math.abs(zoom-1)<.01)zoom=1;
    render();
  },{passive:false});
  const observer=new ResizeObserver(render);
  observer.observe(canvas);
  listen(window,'resize',render);
  function pose(a,b){
    if(disposed)return;
    cancelGuide40();finishBox();az=a;el=b;zoom=1;panX=panY=0;hover=false;drag=null;
    canvas.style.cursor='grab';render();
  }
  return {
    getCamera(){return {az,el,zoom,panX,panY,cut,orbit}},
    setCamera(camera){
      if(disposed||drag||!camera)return;
      if(Number.isFinite(camera.az))az=camera.az;
      if(Number.isFinite(camera.el))el=Math.min(1.51,Math.max(-1.51,camera.el));
      if(Number.isFinite(camera.zoom))zoom=Math.min(3,Math.max(.5,camera.zoom));
      if(Number.isFinite(camera.panX))panX=camera.panX;
      if(Number.isFinite(camera.panY))panY=camera.panY;
      if(typeof camera.cut==='boolean')cut=camera.cut;
      hover=false;render();
    },
    dispose(){
      if(disposed)return;
      cancelGuide40();disposed=true;
      const id=drag?.id;
      finishBox();
      subscriptions.forEach(remove=>remove());
      observer.disconnect?.();
      if(raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf);
      if(id!=null&&canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);
      canvas.style.cursor=savedStyle.cursor;canvas.style.touchAction=savedStyle.touchAction;
      drag=current=P=boxHUD=detail=bend=duct29=null;
    },
    top(){pose(0,Math.PI*.48)},
    flowRepaint17(){render()},
    update(p,options){
      if(disposed)return;
      sceneData(p,options);
      render()
    },
    reset(){if(current?.bp22)pose(-.49,.44);else if(current?.horn)pose(.96,initial[1]);else pose(...initial)},
    front(){pose(0,0)},
    xray(v){
      if(disposed)return;
      if(!!v!==cut){cancelGuide40();finishBox()}
      cut=Boolean(v);render();
    }
  };
}
</script>
