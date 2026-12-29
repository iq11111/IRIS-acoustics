</script><script>/* Orthographic mounting sheet. Coordinates in mm from outside left/top/front.
   All text is fixed, or formatted after numeric validation. No external SVG assets. */
function boxDrawing(p,g) {
  const num=v=>typeof v==='number' && Number.isFinite(v) ? Math.min(1e6,Math.max(0,v)) : 0;
  const f=v=>String(Math.round(num(v)*10)/10).replace('.',',');
  const r=v=>Math.round(v*100)/100;
  const [w,h,d,t,x,y,diam,cut,depth,px0,py0,pl,pd,sw0,sh]=
    'w h d t x y diam cut depth px py pl pd sw sh'.split(' ').map(k=>num(p[k]));
  const folded=p.fold==='qw'||p.fold==='bh',horn=!!p.horn&&!folded,vent=!!p.vent&&!multi20(p)&&!Bell29.any(p)&&!Dock26.active(p)&&!horn&&!folded,slot=vent&&!!p.slot;
  const pipes28=(multi20(p)||Bell29.any(p)||Dock26.active(p)&&!p.slot)?tubes20(p).slice().sort((a,b)=>a.tubeId28-b.tubeId28):[];
  const free=folded&&!!p.free, floor=slot&&!!p.floor, rib=slot&&!!p.rib;
  const px=floor?w/2:px0,py=floor?h-t-sh/2:py0,sw=floor?Math.max(0,w-2*t):sw0;
  // In a floor elbow, pl measures the centre line rather than the shelf.
  // The straight duct runs to z = d-t-sh (outer front included). The vertical
  // wall starts on top of the shelf, so its physical length is pl-d.
  const bend=floor&&!!p.bend,run=bend?d-t-sh:pl,rise=bend?pl-d:0,shelf=run-t;
  const outletTop=h-2*t-sh-rise;
  const invalidBend=bend&&(rise<=0||shelf<=t||outletTop<=t||!sh);
  const ribT=num(p.ribT),ribH=num(p.ribH),horizontal=rib&&p.ribDir==='h';
  const model=slot&&typeof portGeometry==='function'?portGeometry(p):null;
  const ribAxes=!rib?[]:p.ribCount===2?[num(p.ribX??model?.positions?.[0]),num(p.ribX2??model?.positions?.[1])]:[num(p.ribX??model?.positions?.[0])];
  // Rectangular ribs do not follow the edge profile in the timber. The
  // second strip butts against the end of the first strip, without overlap.
  const ribUp=bend&&!invalidBend&&rib&&!horizontal&&!!(model?.ribUp??p.ribUp);
  const upwardLen=ribH+t+rise,sideEdges=slot&&!floor&&(!!p.side22||sh>sw);
  const bevelOuter=slot?num(model?.bevelOuter??p.bevelOuter):0;
  const bevelInner=slot?num(model?.bevelInner??p.bevelInner):0;
  const outerRound=p.edgeOuter==='radius',innerRound=p.edgeInner==='radius';
  const blocked=ribAxes.length*ribT*ribH;
  // Axes are absolute; the machining schedule uses distances along the clear
  // opening, from its left edge (X) or its top edge (Y) for a tall free slot.
  const span=sideEdges?sh:sw,origin=(sideEdges?py:px)-span/2;
  const across=blocked>0&&sideEdges===horizontal;
  function edgeRuns(inner){
    const cuts=[],lands=[];
    const axes=across&&(!inner||!bend||ribUp)?ribAxes.slice().sort((a,b)=>a-b):[];
    let cur=0;
    for(const axis of axes){
      const a=Math.max(0,axis-origin-ribT/2),b=Math.min(span,axis-origin+ribT/2);
      if(b<=a)continue;
      if(a>cur)cuts.push([cur,a]);
      if(lands.length&&a<=cur)lands[lands.length-1][1]=Math.max(cur,b);
      else lands.push([a,b]);
      cur=Math.max(cur,b);
    }
    if(cur<span)cuts.push([cur,span]);
    return {cuts,lands,length:cuts.reduce((n,[a,b])=>n+b-a,0)};
  }
  const outside=edgeRuns(false),inside=edgeRuns(true);
  const mouthArea=(a,fallback)=>Math.max(0,Number.isFinite(a)?a:fallback)/100;
  const outerArea=mouthArea(model?.mouthOuter,sw*sh+2*outside.length*bevelOuter-blocked);
  const innerArea=mouthArea(model?.mouthInner,sw*sh+(floor||p.side22?1:2)*inside.length*bevelInner-(bend&&!ribUp?0:blocked));
  const showEdges=!!(bevelInner||bevelOuter);
  const portExtra=showEdges?330:ribUp?213:0;
  const fin='#007665',finFill='#c4f1e8';
  // A second section showing wall stock keeps the duct layout legible.
  const surfaces=[
    ['front','Фасад','X','Y',w-2*t,h-2*t],
    ['back','Задняя стенка','X','Y',w-2*t,h-2*t],
    ['left','Левая стенка','Z','Y',d-2*t,h-2*t],
    ['right','Правая стенка','Z','Y',d-2*t,h-2*t],
    ['top','Крышка','X','Z',w-2*t,d-2*t],
    ['bottom','Дно','X','Z',w-2*t,d-2*t]
  ];
  const stock=Array.isArray(p.stiffeners)?p.stiffeners.slice(0,48).map((a,i)=>({
    id:i+1,face:a?.face,x1:num(a?.x1),y1:num(a?.y1),x2:num(a?.x2),y2:num(a?.y2),b:num(a?.b),h:num(a?.h)
  })).filter(a=>a.b>0&&a.h>0&&(a.x1!==a.x2||a.y1!==a.y2)):[];
  const shown=surfaces.filter(a=>a[4]>0&&a[5]>0&&stock.some(b=>b.face===a[0]));
  // Depth coordinates refer to the outside of the baffle (z = 0).
  // The drawing never changes acoustic parameters or guesses a cutout for machining.
  const pair=p.isobaric==='parallel'||p.isobaric==='series';
  const flush=p.mount==='flush',rear=p.mount==='rear';
  const others21=Drivers29.extra(p),second21=others21[0];
  const mounted=pair||flush||rear||p.mount==='front'||num(p.driverDepth)>0;
  const F=num(p.flange)||num(p.dims?.f),driverG=num(p.driverDepth)||Math.max(0,depth-(rear?t+F:flush?F:0));
  const contact=depth-driverG,frontFace=contact-F,gap=pair?num(p.isoGap):0;
  const back22=pair&&p.isoLayout22==='back',front22=back22||pair&&p.isoLayout22==='tandem';
  const sleeve22=gap+driverG*(back22?2:front22?1:0);
  const contact2=frontFace-sleeve22-(front22?0:F);
  const beyond=mounted?Math.max(0,pair?(front22?F:driverG)-contact2:-frontFace):0;
  const contour=p.contour29;
  const frameSpan=contour?Frame29.ext(contour.frame,contour.angle):[diam/2,diam/2];
  const cutSpan=contour?Frame29.ext(contour.cut,contour.angle):[cut/2,cut/2];
  const channel=contour?cutSpan[0]*2:cut||diam*.85,mag=contour?.motor?.d||num(p.dims?.d)||num(p.magnetDiam)||(contour?Math.min(contour.cut.w,contour.cut.h)*.56:channel*.58);
  const magLength=Math.min(driverG,contour?.motor?.e||num(p.dims?.e)||num(p.magnetDepth)||driverG*.36);
  const diaphragm=Math.min(channel*.96,num(p.dims?.coneDia)||channel*.84);
  const coneH=Math.min(driverG-magLength,num(p.dims?.coneDepth)||driverG*.37);
  const mouthD=Math.min(diaphragm,num(p.dims?.neck)||mag*.38);
  const screwCircle=num(p.dims?.b),holes=Math.min(48,Math.floor(num(p.dims?.holes)));
  const wallExtra=shown.length?42+Math.ceil(shown.length/3)*205:0;
  const mountHeight=mounted?272:0,extra=wallExtra+mountHeight+portExtra;
  const boards=free&&Array.isArray(p.boards)?p.boards.slice(0,100).map(b=>{
    const x1=num(b?.x1),z1=num(b?.z1),x2=num(b?.x2),z2=num(b?.z2);
    const len=Math.hypot(x2-x1,z2-z1);
    // Offsets from the board centre line to one of the long edges.
    const nx=len?(z1-z2)*t/(2*len):0,nz=len?(x2-x1)*t/(2*len):0;
    return {x1,z1,x2,z2,nx,nz,len};
  }):[];
  const walls=folded&&!free&&Array.isArray(p.walls)?p.walls.slice(0,100).map(a=>({z:num(a?.z),gap:num(a?.gap)})):[];
  const left=free?p.exitSide==='left':walls.length%2===1;
  const mouth=free?num(p.exitZ)-num(p.exitW)/2:walls.length?walls[walls.length-1].z+t/2:d-t;
  const mouthEnd=free?num(p.exitZ)+num(p.exitW)/2:d-t;
  const hasPath=folded&&Array.isArray(g?.path)&&g.path.length>1;
  const pw=slot?sw:pd, ph=slot?sh:Tube29.height(p),pt=slot?t:3;
  const ink='#1c344b',gray='#5c7185',pale='#dbe4eb',blue='#11699e',red='#b4491c',wht='#fff';
  const page=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 '+(516+extra)+'" width="100%" role="img" aria-label="Монтажный чертёж корпуса" style="display:block;height:auto;background:white" font-family="Arial, Helvetica, sans-serif" stroke-linejoin="round"><defs><pattern id="risPanelHatch" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#eaf0f5"/><path d="M-1 1L1 -1M0 5L5 0M4 6L6 4" stroke="#9ab0c2" stroke-width=".75"/></pattern></defs>'];
  const draw=s=>page.push(s);
  function rect(X,Y,W,H,fill='none',stroke=ink,weight=1,dash=''){
    if(W>0&&H>0)draw('<rect x="'+r(X)+'" y="'+r(Y)+'" width="'+r(W)+'" height="'+r(H)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+weight+'" stroke-dasharray="'+(dash||'none')+'"/>');
  }
  function line(X,Y,U,V,color=ink,weight=1,dash=''){
    draw('<path d="M'+r(X)+' '+r(Y)+'L'+r(U)+' '+r(V)+'" stroke="'+color+'" stroke-width="'+weight+'" stroke-dasharray="'+(dash||'none')+'"/>');
  }
  function circle(X,Y,R,fill,stroke,weight=1,dash='',RY=R){
    if(RY!==R)return draw('<ellipse cx="'+r(X)+'" cy="'+r(Y)+'" rx="'+r(R)+'" ry="'+r(RY)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+weight+'" stroke-dasharray="'+(dash||'none')+'"/>');
    draw('<circle cx="'+r(X)+'" cy="'+r(Y)+'" r="'+r(R)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+weight+'" stroke-dasharray="'+(dash||'none')+'"/>');
  }
  function text(X,Y,s,size=12,color=ink,weight=400,anchor='middle',angle=0,halo=false) {
    draw('<text transform="translate('+r(X)+' '+r(Y)+') rotate('+angle+')" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'"'+(halo?' stroke="#fff" stroke-width="3.5" paint-order="stroke"':'')+'>'+s+'</text>');
  }
  function cross(X,Y,a,b){
    line(X-a-5,Y,X+a+5,Y,blue,.8,'9 3 2 3');line(X,Y-b-5,X,Y+b+5,blue,.8,'9 3 2 3');
    circle(X,Y,2,blue,'none');
  }
  function dim(a,b,base,off,label,vertical=false,color=blue) {
    if(b-a<.4)return;
    const k=off>base?1:-1;
    const seg=(u,v,U,V,th=.8,c=color)=>vertical?line(v,u,V,U,c,th):line(u,v,U,V,c,th);
    for(const n of [a,b]) {
      seg(n,base,n,off+k*4,.65,'#8fa6b6');
      seg(n-2.7,off+3,n+2.7,off-3,1.35);
    }
    seg(a-3,off,b+3,off);
    const mid=(b+a)/2;
    if(vertical)text(off-4,mid,label,11.5,color,600,'middle',-90,true);
    else text(mid,off-5,label,11.5,color,600,'middle',0,true);
  }
  const panel=(X,Y,W,H)=>rect(X,Y,W,H,'url(#risPanelHatch)',ink,.95);
  const edgeCol='#b64711',edgeFill='#ffd3aa';
  // Tangent quarter circle. The centre is (X+U,Y+V), not the old corner.
  // U and V have equal magnitude and their signs mirror both tangent points.
  function roundPath(X,Y,U,V){
    const radius=r(Math.abs(U));
    return 'M'+r(X+U)+' '+r(Y)+' A'+radius+' '+radius+' 0 0 '+(U*V<0?1:0)+' '+r(X)+' '+r(Y+V);
  }
  function finishCut(X,Y,U,V,part){
    if(!U||!V)return;
    if(part==='inner'?innerRound:outerRound){
      const arc=roundPath(X,Y,U,V);
      draw('<path d="'+arc+' L'+r(X)+' '+r(Y)+' Z" fill="'+wht+'"/>');
      draw('<path data-round="'+part+'" d="'+arc+'" fill="none" stroke="'+edgeCol+'" stroke-width="1.8"/>');
    }else{
      const points=[[X,Y],[X+U,Y],[X,Y+V]].map(([x,y])=>r(x)+','+r(y)).join(' ');
      draw('<polygon data-cut="'+part+'" points="'+points+'" fill="'+wht+'" stroke="none"/>');
      line(X+U,Y,X,Y+V,edgeCol,1.8);
    }
  }
  rect(0,0,960,516+extra,wht,'none');
  rect(5,5,950,506+extra,'none','#a9bccb');
  rect(6,6,948,41,'#f1f5f8','none');
  line(5,47,955,47,pale);line(5,373,955,373,pale);line(5,463,955,463,'#a9bccb');
  for(const a of [333,665])line(a,5,a,463,pale);
  function title(X,id,s){text(X,32,id,13,blue,700,'start');text(X+32,32,s,15,ink,700,'start')}
  title(21,'01','Фасад');title(349,'02','Сверху · без крышки');title(681,'03',bend?'Г-образный порт · разрез':showEdges?'Разрез вдоль порта':rib?(horizontal?'Разрез вдоль порта':ribAxes.length===2?'Разрез по ребру 1':'Разрез по ребру'):left?'Левая стенка':'Правая стенка');
  // Keep the three views at equal scale for comparison.
  const k=Math.min(251/Math.max(1,w),213/Math.max(1,d+beyond),238/Math.max(1,h,d+beyond));
  const W=w*k,H=h*k,D=d*k,T=t*k;
  const L=170-W/2,U=211-H/2,B=U+H,R=L+W,C=L+x*k,E=U+y*k;
  const diameter=frameSpan[0]*2*k,A=cutSpan[0]*k;
  rect(L,U,W,H,'#f5f8fa',ink,1.65);
  rect(L+T,U+T,W-2*T,H-2*T,'none','#8da3b6',.8,'4 3');
  if(contour)draw(Frame29.mountedMarks(p,C,E,k,1.13,wht));
  else{
  circle(C,E,diameter/2,flush?'#e1eff8':'none',flush?blue:gray,flush?1.5:1.15,flush?'':'5 3');
  circle(C,E,A,wht,ink,1.6);
  }
  if(p.activePR25)for(const a of p.pr25.spots)if(a.face==='front'){circle(L+a.u*k,U+a.v*k,p.pr25.diam*k/2,'none',blue,1,'4 3');circle(L+a.u*k,U+a.v*k,p.pr25.cut*k/2,wht,blue,1.3)}
  if(mounted&&screwCircle>0&&holes>0){
    const R=screwCircle*k/2;
    circle(C,E,R,'none',gray,.7,'4 3');
    for(let i=0;i<holes;i++){
      const a=2*Math.PI*(i+.5)/holes;
      circle(C+R*Math.cos(a),E+R*Math.sin(a),1.25,gray,'none');
    }
  }
  if(pair&&!front22&&!contour){
    const legs=Math.min(48,Math.floor(num(p.dims?.arms)||6)),motorR=mag*k/2;
    for(let i=0;i<legs;i++){
      const a=2*Math.PI*i/legs;
      line(C,E,C+Math.cos(a)*A,E+Math.sin(a)*A,'#8ba6ba',Math.max(1.2,k*(num(p.dims?.width)||channel*.045)));
    }
    if(p.dims?.square)rect(C-motorR,E-motorR,2*motorR,2*motorR,'#b1cada',ink,1.1);
    else circle(C,E,motorR,'#b1cada',ink,1.1);
    if(num(p.dims?.bore))circle(C,E,num(p.dims.bore)*k/2,wht,gray);
  }
  cross(C,E,diameter/2,frameSpan[1]*k);
  for(const [index,second21] of others21.entries()){
   const q=L+second21.x*k,z=U+second21.y*k;
   draw('<g data-part="second-driver" data-head-index="'+(index+2)+'">');
   if(contour)draw(Frame29.mountedMarks(p,q,z,k,1.13,wht));
   else{
   circle(q,z,diameter/2,flush?'#e1eff8':'none',flush?blue:gray,flush?1.5:1.15,flush?'':'5 3');
   circle(q,z,A,wht,ink,1.6);
   }
   if(mounted&&screwCircle>0&&holes>0){
    const R=screwCircle*k/2;
    circle(q,z,R,'none',gray,.7,'4 3');
    for(let i=0;i<holes;i++){
     const a=2*Math.PI*(i+.5)/holes;
     circle(q+R*Math.cos(a),z+R*Math.sin(a),1.25,gray,'none');
    }
   }
   cross(q,z,diameter/2,frameSpan[1]*k);
   if(!contour&&A>21)text(q,z-9,'Ø '+f(cut),12.5,ink,700,'middle',0,true);
   draw('</g>');
  }
  if(!contour&&A>21)text(C,E-9,pair?'2 шт.':'Ø '+f(cut),12.5,ink,700,'middle',0,true);
  function tubeGroup28(a,view,paint){
    draw('<g data-tube28="'+a.tubeId28+'" data-wall28="'+a.portWall26+'" data-view28="'+view+'">');
    paint();draw('</g>')
  }
  function profile28(a,height,xy){
    // Section through either principal axis, in panel coordinates. Plot
    // both quarter-circles and the actual stepped blank in every view.
    const d=(height?Tube29.height(a):a.pd)/2,L=a.pl,ro=Bell29.outside(a),ri=Bell29.inside(a),co=Math.max(t,ro);
    const curve=(R,end)=>{
      const points=[];
      for(let j=0;j<=32;j++){
       const theta=(end?j:32-j)*Math.PI/64;
       const z=R*Math.sin(theta);
       points.push([end?L-R+z:ro-z,d+R*(1-Math.cos(theta))])
      }
      return points
    };
    const contour=[...curve(ro,false),...curve(ri,true),[L,d+ri+3],[L-ri,d+ri+3],
      [L-ri,d+3],[co,d+3],[co,d+ro+3],[0,d+ro+3]];
    for(const dir of [-1,1]){
      const points=contour.map(([z,radius])=>xy(z,dir*radius).map(r).join(',')).join(' ');
      draw('<polygon data-profile29="'+a.tubeId28+'" points="'+points+'" fill="#f3e1d3" stroke="'+red+'" stroke-width=".92"/>')
    }
  }
  function opening28(X,Y,a){
    const R=(a.pd/2+Bell29.outside(a))*k,V=(Tube29.height(a)/2+Bell29.outside(a))*k;
    circle(X,Y,R+3*k,'none',red,.85,'4 2',V+3*k);circle(X,Y,R,wht,red,1.45,'',V);cross(X,Y,R,V)
  }
  for(const a of pipes28)if(a.portWall26==='front')tubeGroup28(a,'front',()=>opening28(L+a.px*k,U+a.py*k,a));
  if(vent){
    const P=L+px*k,Q=U+py*k,a=pw*k/2,b=ph*k/2,m=pt*k;
    if(slot){
      if(p.side22)rect(p.side22==='left'?P+a:P-a-m,Q-b,m,2*b,'#f8e6de',red,1,'4 2');
      else if(floor)rect(P-a,Q-b-m,2*a,m,'#f8e6de',red,1,'4 2');
      else rect(P-a-m,Q-b-m,2*(a+m),2*(b+m),'none',red,1,'4 2');
      rect(P-a,Q-b,2*a,2*b,wht,red,1.4);
      if(bevelOuter){
        const c=bevelOuter*k;
        draw('<g data-part="bevel-front">');
        // Both external lips share the same untouched strips, even where
        // a partial rib projects only partway across the duct.
        for(const [lo,hi] of outside.cuts){
          if(sideEdges){
            rect(P-a-c,Q-b+lo*k,c,(hi-lo)*k,edgeFill,edgeCol,.8);
            rect(P+a,Q-b+lo*k,c,(hi-lo)*k,edgeFill,edgeCol,.8);
          }else{
            rect(P-a+lo*k,Q-b-c,(hi-lo)*k,c,edgeFill,edgeCol,.8);
            rect(P-a+lo*k,Q+b,(hi-lo)*k,c,edgeFill,edgeCol,.8);
          }
        }
        draw('</g>');
      }
    }
    else {circle(P,Q,a+m,'none',red,.85,'4 2',b+m);circle(P,Q,a,wht,red,1.45,'',b)}
    cross(P,Q,a,b);
    for(const axis of ribAxes){
      if(horizontal)rect(P-a,U+(axis-ribT/2)*k,ribH*k,ribT*k,finFill,fin,1.25);
      else rect(L+(axis-ribT/2)*k,Q-b,ribT*k,ribH*k,finFill,fin,1.25);
    }
  }
  dim(L,R,U,U-24,f(w));dim(U,B,L,L-21,f(h),true);
  dim(L,C,E,B+25,'X '+f(x));dim(U,E,C,R+26,'Y '+f(y),true);
  // Project rear envelope of driver and port into both interior views.
  function envelope(a,b,to,half,flip=false,side=false){
    const points=[[-half,0],[-half,.18],[-half*.58,.64],[-half*.58,1],[half*.58,1],[half*.58,.64],[half,.18],[half,0]];
    const coords=points.map(([q,v])=>side?[a+(flip?-1:1)*v*to,b+q]:[a+q,b+v*to]);
    draw('<polygon points="'+coords.map(([X,Y])=>r(X)+','+r(Y)).join(' ')+'" fill="#d0dfec" fill-opacity=".4" stroke="'+gray+'" stroke-width="1" stroke-dasharray="4 3"/>');
    if(side)line(a,b,a+(flip?-1:1)*to,b,gray,.6,'7 3 2 3');
    else line(a,b,a,b+to,gray,.6,'7 3 2 3');
  }
  // Reuse a single physical (z,r) cross section in plan, elevation and detail.
  function profile(map,detail=false,axis=0){
    const poly=(points,fill,stroke,width=1,dash='none')=>{
      const list=points.map(([z,q])=>map(z,q).map(r).join(',')).join(' ');
      draw('<polygon points="'+list+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/>');
    };
    const strip=(a,b,u,v,fill,col=ink)=>{
      if(a!==b&&u!==v)poly([[a,u],[b,u],[b,v],[a,v]],fill,col,.8);
    };
    const half=frameSpan[axis],R=contour?cutSpan[axis]:channel/2;
    function unit(start,dir){
      const zz=z=>start+z*dir,j=driverG-magLength,neck=mag/2;
      const body=[[0,-R],[.16*j,-R],[j,-neck],[j,neck],[.16*j,R],[0,R]];
      poly(body.map(([z,q])=>[zz(z),q]),detail?'#f0f7fc':'#e3edf4',gray,1,detail?'none':'4 3');
      strip(zz(j),zz(driverG),-neck,neck,detail?'#7897af':'#b1cada');
      if(detail){
        for(const z of [j,driverG-.13*magLength])strip(zz(z),zz(z+.13*magLength),-neck,neck,'#c9dbe8');
        const bore=num(p.dims?.bore)/2;
        if(bore>0)strip(zz(j),zz(driverG),-bore,bore,wht,gray);
      }
      for(const sign of [-1,1]){
        strip(zz(-F),zz(0),sign*half,sign*R,'#699fc8',ink);
        if(detail){
          const width=Math.min(R/5,num(p.dims?.metal)||Math.max(1,diam*.015));
          poly([[0,R],[j,neck],[j,neck-width],[0,R-width]].map(([z,q])=>[zz(z),sign*q]),'#96b7cc',ink,.8);
          const edge=diaphragm/2;
          const inward=p.dims?.piston==='flat'?0:p.dims?.piston==='dome'?-coneH:coneH;
          const a=map(zz(0),sign*edge),b=map(zz(inward),sign*mouthD/2);
          line(...a,...b,blue,1.5);
          line(...b,...map(zz(inward),0),blue,1.5);
          line(...a,...map(zz(0),sign*R),blue,1.5);
        }
      }
    }
    if(pair){
      strip(frontFace-sleeve22,frontFace,-R,R,'#e1f3eb',fin);
      for(const side of [-1,1])strip(frontFace-sleeve22,frontFace,side*R,side*half,'#9bdbcc',fin);
      unit(contact2,front22?1:-1);
    }
    if(back22)unit(frontFace,-1);else unit(contact,1);
    if(detail)line(...map(-beyond,0),...map(depth,0),gray,.8,'8 3 2 3');
  }
  const M=499-W/2,N=211-D/2+beyond*k/2,J=N+D;
  const z=v=>N+v*k,xx=v=>M+v*k;
  rect(M,N,W,D,'#f7fafc','none');
  panel(M,N,W,T);panel(M,J-T,W,T);
  for(const onLeft of [true,false]){
    const a=onLeft?M:M+W-T;
    if(folded&&left===onLeft){
      panel(a,N+T,T,(mouth-t)*k);
      panel(a,z(mouthEnd),T,(d-t-mouthEnd)*k);
    } else panel(a,N+T,T,(d-2*t)*k);
  }
  rect(xx(x)-A,N,2*A,T,wht,'none');
  if(mounted){
    if(flush)rect(xx(x)-diameter/2,N,diameter,F*k,wht,'none');
    profile((a,b)=>[xx(x+b),z(a)]);
    for(const second21 of others21)if(second21.x!==x){
     const xc=xx(second21.x);rect(xc-A,N,2*A,T,wht,'none');
     if(flush)rect(xc-diameter/2,N,diameter,F*k,wht,'none');
     profile((a,b)=>[xc+b*k,z(a)]);
    }
  } else envelope(xx(x),N,k*depth,A);
  for(const a of pipes28)tubeGroup28(a,'plan',()=>{
    const wall=a.portWall26,side=wall==='left'||wall==='right';
    if(wall==='top'||wall==='bottom'){opening28(xx(a.px),z(a.py),a);return}
    if(Bell29.on(a))return profile28(a,false,side?
      (n,s)=>[xx(wall==='left'?n:w-n),z(a.px+s)]:(n,s)=>[xx(a.px+s),z(wall==='back'?d-n:n)]);
    for(const rim of [3,0]){
      const R=a.pd/2+rim;
      const X=side?(wall==='left'?0:w-a.pl):a.px-R;
      const Z=side?a.px-R:(wall==='back'?d-a.pl:0);
      rect(xx(X),z(Z),k*(side?a.pl:2*R),k*(side?2*R:a.pl),'none',red,rim?.9:.7,rim?'3 2':'')
    }
  });
  if(vent){
    const u=xx(px-pw/2),wide=pw*k;
    rect(u,N,wide,run*k,'none',red,1);
    rect(u,N,wide,T,wht,'none');
    if(!floor)for(const a of (p.side22?[p.side22==='left'?u+wide:u-pt*k]:[u-pt*k,u+wide]))rect(a,N+T,pt*k,shelf*k,'#f8e6de',red,.8);
    else line(u,z(run),u+wide,z(run),red,1.6);
    if(sideEdges){
      // A tall free slot is bevelled on its left and right sides.
      for(const sign of [-1,1]){
        const edge=sign<0?u:u+wide;
        finishCut(edge,N,sign*bevelOuter*k,bevelOuter*k,'outer');
        if(!p.side22||sign===(p.side22==='left'?1:-1))finishCut(edge,z(run),sign*bevelInner*k,-bevelInner*k,'inner');
      }
    }
    // Horizontal ribs share an X/Z projection even when their Y positions differ.
    for(const axis of (horizontal?ribAxes.slice(0,1):ribAxes)){
      const a=horizontal?u:xx(axis-ribT/2),span=k*(horizontal?ribH:ribT);
      rect(a,N,span,T,finFill,fin,1.1);
      rect(a,N+T,span,k*shelf,'none',fin,1.15,'4 2');
    }
    if(bend&&!invalidBend){
      draw('<g data-part="port-plan">');
      rect(u,z(run-t),wide,T,'#f8e6de',red,1.05);
      rect(u,z(run),wide,sh*k,'#fff6ee',red,1);
      if(bevelInner)for(const [lo,hi] of inside.cuts)rect(u+lo*k,z(run-bevelInner),(hi-lo)*k,bevelInner*k,edgeFill,edgeCol,.8);
      if(ribUp){
        draw('<g data-part="rib-up-plan">');
        for(const axis of ribAxes)rect(xx(axis-ribT/2),z(run),ribT*k,ribH*k,finFill,fin,1.15);
        draw('</g>');
      }
      const mid=u+wide/2,exitZ=z(run+sh/2);
      if(sh*k>=15&&wide>=95&&!ribUp)text(mid,exitZ+3.6,'Выход вверх',11.4,red,600);
      else if(sh*k>=8&&wide>10){
        const edges=ribUp?[u,...ribAxes.flatMap(a=>[xx(a-ribT/2),xx(a+ribT/2)]),u+wide]:[u,u+wide];
        let cx=mid,best=0;
        for(let i=1;i<edges.length;i+=2)if(edges[i]-edges[i-1]>best){best=edges[i]-edges[i-1];cx=(edges[i]+edges[i-1])/2}
        if(best>8){circle(cx,exitZ,3.8,wht,red,1);circle(cx,exitZ,1.5,red,'none')}
      }
      draw('</g>');
    }
  }
  if(folded) {
    if(hasPath){
      const path=g.path.slice(0,2000).filter(a=>Number.isFinite(a?.x)&&Number.isFinite(a?.z))
        .map(a=>r(xx(Math.min(w+12,Math.max(-12,a.x))))+','+r(z(num(a.z))));
      if(path.length>1)draw('<polyline points="'+path.join(' ')+'" fill="none" stroke="'+red+'" stroke-width="1.85" stroke-dasharray="7 3"/>');
    }
    if(g?.rog){
      for(const points of g.rog.mitres){
        draw('<polygon data-rog-mitre="45" points="'+points.map(v=>r(xx(v.x))+','+r(z(v.z))).join(' ')+'" fill="url(#risPanelHatch)" stroke="'+ink+'" stroke-width=".95"/>');
      }
      const tap=g.tap29;
      line(xx(tap.x),z(t),xx(tap.x),z(tap.z),blue,1.25,'4 2');
      circle(xx(tap.x),z(tap.z),3.8,blue,wht,.9)
    }
    walls.forEach(({z:Z,gap},i)=>{
      const start=i%2?t+gap:t, end=i%2?w-t:w-t-gap;
      panel(xx(start),z(Z)-T/2,k*(end-start),T);
      const u=xx(i%2?end-0.18*(end-start):start+0.18*(end-start));
      circle(u,z(Z),7.4,ink,wht,.9);text(u,z(Z)+3.3,String(i+1),9.5,wht,700);
    });
    boards.forEach(({x1,z1,x2,z2,nx,nz,len},i)=>{
      if(!len)return;
      const corners=[[x1+nx,z1+nz],[x2+nx,z2+nz],[x2-nx,z2-nz],[x1-nx,z1-nz]];
      draw('<polygon points="'+corners.map(([a,b])=>r(xx(a))+','+r(z(b))).join(' ')+'" fill="url(#risPanelHatch)" stroke="'+ink+'" stroke-width=".95"/>');
      const u=xx((x1+x2)/2),v=z((z1+z2)/2);
      circle(u,v,7.4,ink,wht,.9);text(u,v+3.3,String(i+1),9.5,wht,700);
    });
    const m=z((mouth+mouthEnd)/2),u=left?M:M+W,s=left?-1:1;
    line(u-4*s,m,u+13*s,m,red,2);
    for(const v of [-1,1])line(u+8*s,m+v*4,u+13*s,m,red,2);
  }
  dim(M,M+W,N,N-24-beyond*k,f(w));dim(N,J,M,M-25,f(d),true);
  dim(M+T,M+W-T,J,J+25,'Внутри '+f(w-2*t));
  dim(N,N+T,M+W,M+W+24,'t '+f(t),true);
  // A left elevation has the front at right, a right elevation at left.
  const S=810-D/2+(left?-1:1)*beyond*k/2,G=S+D,face=left?G:S,zx=v=>face+(left?-1:1)*v*k;
  rect(S,U,D,H,'#f5f8fa',ink,1.5);
  rect(S+T,U+T,D-2*T,H-2*T,'none',gray,.9,'4 3');
  if(mounted)profile((a,b)=>[zx(a),E+b*k],false,1);
  else envelope(face,E,k*depth,A,left,true);
  for(const second21 of others21)if(second21.y!==y)profile((a,b)=>[zx(a),U+(second21.y+b)*k],false,1);
  for(const a of pipes28){
    const wall=a.portWall26;
    if(wall==='top'||wall==='bottom')tubeGroup28(a,'profile',()=>{
      if(Bell29.on(a))return profile28(a,true,(n,s)=>[zx(a.py+s),U+(wall==='bottom'?h-n:n)*k]);
      const y0=wall==='bottom'?h-a.pl:0;
      for(const rim of [3,0]){
        const R=Tube29.height(a)/2+rim;
        rect(Math.min(zx(a.py-R),zx(a.py+R)),U+y0*k,2*R*k,a.pl*k,'none',red,rim?.9:.7,rim?'3 2':'')
      }
    });
    if(wall==='front'||wall==='back')tubeGroup28(a,'profile',()=>{
      if(Bell29.on(a))return profile28(a,true,(n,s)=>[zx(wall==='back'?d-n:n),U+(a.py+s)*k]);
      const Z=wall==='back'?d-a.pl:0;
      for(const rim of [3,0]){
        const R=Tube29.height(a)/2+rim;
        rect(Math.min(zx(Z),zx(Z+a.pl)),U+(a.py-R)*k,a.pl*k,2*R*k,'none',red,rim?.9:.7,rim?'3 2':'')
      }
    })
  }
  for(const a of pipes28)if(a.portWall26===(left?'left':'right'))tubeGroup28(a,'side',()=>opening28(zx(a.px),U+a.py*k,a));
  if(vent){
    const Y=U+(py-ph/2)*k;
    if(bend&&!invalidBend){
      const turn=zx(run),top=U+outletTop*k;
      draw('<g data-part="port-elbow">');
      // The clear opening is sh high on entry, sh deep at the top exit.
      draw('<polygon fill="#fff5ec" stroke="none" points="'+[[S,Y],[turn,Y],[turn,top],[G-T,top],[G-T,B-T],[S,B-T]].map(([x,y])=>r(x)+','+r(y)).join(' ')+'"/>');
      rect(S+T,Y-T,shelf*k,T,'#f8e6de',red,1.05);
      rect(turn-T,top,T,rise*k,'#f8e6de',red,1.05);
      line(turn,top,G-T,top,red,1.1,'4 3');
      draw('</g>');
    } else {
      rect(S,Y,k*run,k*ph,'none',red,1.1,'4 2');
      if(!p.side22)for(const v of (floor?[Y-pt*k]:[Y-pt*k,Y+ph*k]))rect(S+T,v,shelf*k,pt*k,'#f8e6de',red,.8);
    }
    if(floor)panel(S,B-T,D,T);
    if(slot&&!sideEdges){
      // Outer cut is in the baffle. In an elbow, the inner cut is the
      // rear corner of the top of the upstand, next to the rising stream.
      if(bevelOuter){
        rect(S,Y-T,T,T,'url(#risPanelHatch)',ink,.8);
        if(!floor)rect(S,Y+ph*k,T,T,'url(#risPanelHatch)',ink,.8);
        finishCut(S,Y,bevelOuter*k,-bevelOuter*k,'outer');
        finishCut(S,Y+ph*k,bevelOuter*k,bevelOuter*k,floor?'outer-bottom':'outer');
      }
      if(bend&&!invalidBend)finishCut(zx(run),U+outletTop*k,-bevelInner*k,bevelInner*k,'inner');
      else if(!bend){
        finishCut(zx(run),Y,-bevelInner*k,-bevelInner*k,'inner');
        if(!floor)finishCut(zx(run),Y+ph*k,-bevelInner*k,bevelInner*k,'inner');
      }
    }
    if(horizontal){
      for(const axis of ribAxes)rect(S,U+(axis-ribT/2)*k,k*run,k*ribT,finFill,fin,1.25);
    } else if(rib){
      rect(S,Y,k*run,k*ribH,finFill,fin,1.25);
      if(ribUp){
        draw('<g data-part="rib-up-section">');
        rect(zx(run),U+outletTop*k,ribH*k,upwardLen*k,finFill,fin,1.25);
        draw('</g>');
      }
      if(!bend&&k*ribH>15&&k*run>60)text(S+k*run/2,Y+k*ribH/2+3.5,ribAxes.length===2?'Ребро 1':'Ребро',10.5,fin,700);
    } else if(!bend)line(S,Y+ph*k/2,S+run*k,Y+ph*k/2,red,.7,'7 3 2 3');
    if(bend&&!invalidBend){
      const turn=zx(run),exitX=zx(run+sh/2),top=U+outletTop*k,mid=Y+ph*k/2;
      dim(top,Y-T,turn-T,turn-T-14,f(rise),true,red);
      // The two orthogonal centre-line sections sum exactly to pl.
      draw('<g data-part="port-centreline">');
      line(S,mid,exitX,mid,red,1.45,'6 3');
      line(exitX,mid,exitX,top,red,1.45,'6 3');
      line(exitX,top,exitX,top-8,red,1.65);
      for(const dir of [-1,1])line(exitX+dir*3.2,top-3,exitX,top-8,red,1.65);
      draw('</g>');
      if((G-T-turn)>23&&top-U>45)dim(turn,G-T,top,top-17,f(sh),false,red);
    }
  }
  if(folded){
    if(g?.rog)for(const a of [t,d-t-g.rog.leg]){
      const u=zx(a),v=zx(a+g.rog.leg);
      rect(Math.min(u,v),U+T,Math.abs(u-v),H-2*T,'none',gray,.9,'4 3')
    }
    for(const {z:Z} of walls)rect(zx(Z)-T/2,U+T,T,H-2*T,'none',gray,.9,'4 3');
    for(const {z1,z2,nz,len} of boards){
      if(!len)continue;
      const near=Math.min(z1,z2)-Math.abs(nz),far=Math.max(z1,z2)+Math.abs(nz);
      rect(Math.min(zx(near),zx(far)),U+T,(far-near)*k,H-2*T,'none','#8da3b6',.8,'4 3');
    }
    const a=zx(mouth),b=zx(mouthEnd);
    rect(Math.min(a,b),U+T,Math.abs(b-a),H-2*T,'#fff6ee',red,1.5);
    if(Math.abs(b-a)>18&&H-2*T>65)text((a+b)/2+4,U+H/2,'Выход',11.5,red,600,'middle',-90);
    dim(Math.min(a,b),Math.max(a,b),B,B+25,f(mouthEnd-mouth),false,red);
  } else {
    if(bend)dim(S+T,zx(run),B,B+25,'Полка '+f(shelf),false,red);
    else if(back22&&!vent)dim(zx(-beyond),S,B,B+25,'Выступ '+f(beyond),false,blue);else dim(S,zx(vent?pl:depth),B,B+25,(vent?'L ':'Монтаж ')+f(vent?pl:depth),false,vent?red:blue);
  }
  dim(S,G,U,U-24,f(d));dim(U,B,G,G+26+(left?beyond*k:0),f(h),true);
  dim(U+T,B-T,S,S-21-(left?0:beyond*k),f(h-2*t),true);
  function note(a,i,s,strong=false,col=gray) {text(a,397+23*i,s,12.4,strong?ink:col,strong?700:400,'start')}
  note(21,0,contour?'Вырез '+Frame29.sizes(contour.cut)+' · '+Frame29.num(contour.angle)+'°':(cut?'Вырез Ø '+f(cut):'Вырез не задан')+'   ·   Фланец Ø '+f(diam),true);
  note(21,1,others21.length>1?'Центры всех '+(others21.length+1)+' головок см. в сводке монтажа':second21?'Центры X/Y    '+f(x)+' / '+f(y)+'   и   '+f(second21.x)+' / '+f(second21.y):'Центр динамика   X '+f(x)+'   Y '+f(y));
  if(!rib)note(21,2,'X от левого края, Y от верхнего');
  if(folded){
    note(349,0,'Перегородки   '+(free?boards:walls).length+' шт.   ·   t '+f(t),true);
    note(349,1,g?.rog?'2 × 45° · L '+f(g.length)+' · x '+f(g.tap):free?'Номера соответствуют списку деталей':'Нумерация от фасада к задней стенке');
    note(349,2,hasPath?'Пунктирная линия — ось канала':'Ось канала не задана',false,red);
    note(681,0,'Выход '+(left?'слева':'справа')+'   '+f(mouthEnd-mouth)+' × '+f(h-2*t),true);
    note(681,1,free?'Центр от фасада   Z '+f(num(p.exitZ)):'Начало от фасада   Z '+f(mouth));
  } else if(pipes28.length){
    for(const [i,a] of pipes28.entries())note(i<2?349:681,i%2,'№'+a.tubeId28+'   '+Dock26.names[a.portWall26]+'   '+Bell29.text(a,f)+'   L'+f(a.pl),true);
    note(349,2,'Ø выреза · L от наружной поверхности');
  } else if(Dock26.active(p)){
    note(349,0,'Щель · '+Dock26.names[p.portWall26],true);
    note(349,1,f(sw)+' × '+f(sh)+'   L '+f(pl));
    note(349,2,'Разметка на отдельном листе');
  } else if(vent){
    note(349,0,'Порт   '+(slot?f(sw)+' × '+f(sh):Tube29.text(p,f))+'   ·   стенка '+f(pt),true);
    note(349,1,'Центр порта   X '+f(px)+'   Y '+f(py));
    note(349,2,invalidBend?'Проверьте длину и сечение порта':bend?'Полка '+f(shelf)+'   ·   подъём '+f(rise)+'   ·   выход вверх':p.side22?(p.side22==='left'?'Щель слева':'Щель справа')+'   ·   одна перегородка':floor?'Дно и бока общие с корпусом':'Указано внутреннее сечение',false,red);
    note(681,0,bend?'Длина по оси   L '+f(pl):'Порт с фасадом   L '+f(pl),true);
    if(rib){
      const coord=horizontal?'Y':'X',direction=horizontal?'от левой стенки':'от потолка порта';
      const count=ribAxes.length;
      note(681,1,(count===2?'Два ребра   ':'Ребро   ')+coord+' '+ribAxes.map(f).join(' и '),false,fin);
      note(681,2,ribUp?'Через поворот   ·   сечение '+f(ribT)+' × '+f(ribH):bend?f(ribT)+' × '+f(ribH)+' × '+f(run)+'   ·   '+(horizontal?'слева':'сверху'):'Сечение '+f(ribT)+' × '+f(ribH)+'   ·   '+direction,false,fin);
    }
    else note(681,1,bend?'От фасада до поворота   Z '+f(run):p.side22?'Длина перегородки   '+f(shelf):floor?'Длина полки   '+f(shelf):'Длина включает толщину фасада');
  } else {
    note(349,0,horn?'Задняя камера':'Закрытый корпус',true);
    note(349,1,horn?'Внешний рупор на схеме не показан':'На плане фасад расположен сверху');
    note(349,2,'Толщина панелей   '+f(t));
    note(681,0,'Внутри   '+f(w-2*t)+' × '+f(h-2*t)+' × '+f(d-2*t),true);
    note(681,1,'Ширина × высота × глубина');
  }
  if(back22&&!rib)note(681,2,'Оба магнита снаружи · выступ '+f(beyond));else if(!rib)note(681,2,(mounted?'От фасада до магнита   ':'Глубина динамика   ')+f(depth));
  else note(21,2,'Глубина '+f(depth)+'   ·   X слева, Y сверху');
  if(mounted){
    const mountName=flush?'Заподлицо':rear?'Изнутри':'Снаружи';
    const arrangement=second21?'Динамики × '+Drivers29.count(p)+' · '+Drivers29.description(p):pair?'Изобарическая пара · '+(p.isobaric==='parallel'?'параллельно':'последовательно'):'Один динамик';
    rect(6,464,948,40,'#f1f5f8','none');
    text(21,489,'04',13,blue,700,'start');
    text(53,489,'Монтаж динамика   ·   '+mountName,15,ink,700,'start');
    text(939,489,arrangement,13,blue,700,'end');
    line(468,504,468,735,pale);
    const outer=frameSpan[0],R=channel/2,Y=615;
    const sc=Math.min(358/Math.max(1,beyond+Math.max(depth,t)),134/Math.max(1,2*outer,mag));
    const axis=238-(Math.max(depth,t)-beyond)*sc/2;
    const zz=v=>axis+v*sc,yy=v=>Y+v*sc;
    // Draw the two edges of the baffle, including the flange counterbore.
    const edge=outer+9/sc;
    for(const sign of [-1,1]){
      const rim=flush?[[0,edge],[t,edge],[t,R],[F,R],[F,outer],[0,outer]]:[[0,edge],[t,edge],[t,R],[0,R]];
      draw('<polygon points="'+rim.map(([z,q])=>r(zz(z))+','+r(yy(q*sign))).join(' ')+'" fill="url(#risPanelHatch)" stroke="'+ink+'" stroke-width=".95"/>');
    }
    profile((a,b)=>[zz(a),yy(b)],true);
    line(axis,525,axis,703,red,.85,'6 4');
    const low=yy(edge),top=yy(-edge);
    if(pair){
      dim(zz(-beyond),axis,top,526,'Выступ '+f(beyond),false,fin);
      if(!back22)dim(axis,zz(depth),top,526,'Внутрь '+f(depth));
      dim(zz(-beyond),zz(back22?0:depth),low,721,'Габарит '+f((back22?0:depth)+beyond));
    }else{
      dim(zz(contact),zz(depth),top,526,'G '+f(driverG));
      dim(axis,zz(depth),low,721,'От фасада '+f(depth));
    }
    dim(yy(-outer),yy(outer),axis,45,contour?'X '+f(2*outer):'Ø '+f(diam),true);
    const label=(index,s,color=gray,bold=false)=>text(485,526+index*20,s,12.3,color,bold?700:400,'start');
    label(0,'Посадка в панели   ·   t '+f(t)+'   ·   F '+f(F)+'   ·   G '+f(driverG),ink,true);
    label(1,contour?'Вырез '+Frame29.sizes(contour.cut)+' · '+Frame29.num(contour.angle)+'°':cut?'Сквозной вырез Ø '+f(cut)+'   ·   X '+f(x)+'   Y '+f(y):'До раскроя задайте диаметр сквозного выреза.',cut?gray:red);
    if(flush){
      label(2,'Выборка снаружи '+(contour?Frame29.sizes(contour.frame):'Ø '+f(diam))+' на глубину '+f(F)+'.',blue,true);
      label(3,F>=t?'Выборка сквозная. Измените толщину панели.':'Под фланцем остаётся '+f(t-F)+' мм. Проверьте посадочный зазор.',F>=t?red:gray);
    }else if(rear){
      label(2,'Фланец за панелью. Проверьте доступ к крепежу.',blue,true);
      label(3,'Проверьте зазор от подвеса до кромки при полном ходе.');
    }else{
      label(2,'Фланец снаружи, без выборки. Уплотните стык с панелью.',blue,true);
      label(3,'Плоскость фасада отмечена оранжевым пунктиром.');
    }
    label(4,contour?'Крепёж '+contour.bolts.count+' × Ø'+f(contour.bolts.dia)+' · см. лист сверления.':screwCircle&&holes?'Крепёж   '+holes+' шт. по Ø '+f(screwCircle)+'. Сверьте отверстия по шаблону.':'Разметьте крепёж по шаблону динамика до сверления.');
    if(back22)label(5,'Оба магнита снаружи. Проверьте зазор и вентиляцию.');else label(5,depth>d-t?'Магнит выходит за заднюю стенку. Проверьте глубину.':'До задней панели по Z   '+f(d-t-depth)+' мм без учёта перегородок.',depth>d-t?red:gray);
    line(485,639,936,639,pale);
    if(pair){
      label(6.7,'Герметичная проставка между фланцами   '+f(sleeve22)+' мм',fin,true);
      label(7.7,back22?'Магниты друг к другу. Зазор '+f(gap)+' мм.':front22?'Тандем. Зазор от магнита до фланца '+f(gap)+' мм.':'Диффузоры друг к другу.');
      label(8.7,front22?'Сверьте внутренний диаметр кожуха и доступ к крепежу.':'Проверьте зазор между подвесами и колпачками при ходе.');
      label(9.7,front22&&!back22?'Сохраните одинаковую полярность обеих головок.':'У наружного динамика поменяйте полярность.',ink,true);
    }else{
      label(6.7,'Перед раскроем',ink,true);
      label(7.7,'Сверьте размеры фланца и выреза с реальным динамиком.');
      label(8.7,'Оставьте место для клемм и вентиляции магнита.');
      label(9.7,'F — толщина фланца. G — глубина от опорной плоскости.');
    }
    line(5,735,955,735,'#a9bccb');
  }
  if(portExtra){
    draw('<g data-part="port-machining" transform="translate(0 '+(463+mountHeight)+')">');
    rect(6,1,948,39,'#f1f5f8','none');
    text(21,26,mounted?'05':'04',13,blue,700,'start');
    text(53,26,'Обработка щели',15,ink,700,'start');
    text(939,26,'Сечение до обработки   '+f(sw)+' × '+f(sh)+' мм   ·   кромки увеличены',12,gray,400,'end');
    for(const a of [276,547])line(a,40,a,213,pale);
    // Enlarged sections are taken between ribs, through a machined span.
    function lip(X,inner){
      const size=inner?bevelInner:bevelOuter;
      const round=inner?innerRound:outerRound;
      const edge=sideEdges?'Левая и правая кромки':!floor||!inner?'Верхняя и нижняя кромки':bend?'Верх доски со стороны щели':'Дальний край полки';
      const upright=inner&&bend,scale=45/Math.max(1,t,size),q=size*scale;
      const u=X+(upright?18:inner?57:-57),v=upright?92:143;
      const dx=inner?-1:1,dy=upright?1:-1;
      const L=upright?45:114,H=upright?62:45;
      text(X,63,inner?'Внутри короба':'Снаружи короба',13,ink,700);
      if(size){
        const cut=round?roundPath(u,v,dx*q,dy*q):'M'+r(u+dx*q)+' '+r(v)+' L'+r(u)+' '+r(v+dy*q);
        const outline=cut+' L'+u+' '+(v+dy*H)+' L'+(u+dx*L)+' '+(v+dy*H)+' L'+(u+dx*L)+' '+v+' Z';
        draw('<path d="'+outline+'" fill="url(#risPanelHatch)" stroke="'+ink+'" stroke-width="1"/>');
        line(u,v,u+dx*q,v,gray,.9,'3 2');line(u,v,u,v+dy*q,gray,.9,'3 2');
        draw('<path data-detail="'+(inner?'inner':'outer')+'" d="'+cut+'" fill="none" stroke="'+edgeCol+'" stroke-width="2.2"/>');
        const offset=q*(round?1-Math.SQRT1_2:.5),midX=u+dx*offset,midY=v+dy*offset;
        line(midX,midY,midX-dx*20,midY,edgeCol);
        text(midX-dx*(round?43:38),midY+4,round?'R '+f(size):'45°',12,edgeCol,700);
        if(!round){
          if(upright)dim(u-q,u,v,80,f(size),false,edgeCol);
          else dim(Math.min(u,u+q*dx),Math.max(u,u+q*dx),v,165,f(size),false,edgeCol);
        }else{
          const cx=u+dx*q,cy=v+dy*q;
          line(cx,cy,midX,midY,blue,.8,'3 2');circle(cx,cy,1.8,blue,'none');
        }
      }else{
        rect(X-48,103,96,44,'url(#risPanelHatch)',ink,.9);
        text(X,126,'90°',12,ink,700,'middle',0,true);
      }
      text(X,184,size?edge:'Без обработки',12,size?edgeCol:gray,600);
      text(X,202,'Проход   '+f(inner?innerArea:outerArea)+' см²',12,gray);
    }
    lip(141,false);lip(411,true);
    const msg=(row,v,col=gray,bold=false)=>text(566,63+row*21,v,12.3,col,bold?700:400,'start');
    if(ribUp){
      msg(0,'Ребро через поворот   ·   '+ribAxes.length+' шт.',fin,true);
      msg(1,'На каждое ребро нужны две полосы сечением '+f(ribT)+' × '+f(ribH)+'.');
      msg(2,'Вдоль дна   '+f(run)+' мм, включая фасад.',ink,true);
      msg(3,'Вертикально   '+f(upwardLen)+' мм, включая угол.',ink,true);
      msg(4,'Стыкуйте полосы торцом к плоскости без нахлёста.');
      msg(5,'Вылет от полки вниз и от доски назад   '+f(ribH)+' мм.');
      msg(6,ribH===sh?'Ребро делит канал до самого выхода.':'Ребро проходит по передней стороне подъёма.');
    }else{
      msg(0,'Разметка кромок',ink,true);
      msg(1,floor?'Снаружи показаны верхняя и нижняя губы щели.':'Обработка вдоль двух длинных сторон щели.');
      msg(2,floor?(bend?'Внутри показан только верх доски подъёма.':'Внутри показан только свободный край полки.'):'Профили торцов выбираются отдельно.');
      const hasArc=bevelOuter&&outerRound||bevelInner&&innerRound;
      const hasFlat=bevelOuter&&!outerRound||bevelInner&&!innerRound;
      if(hasArc)msg(3,'R — радиус скругления по четверти окружности.');
      if(hasFlat)msg(hasArc?4:3,'Для фаски 45° отложите размер по обеим граням.');
      if(rib)msg(5,bend?'Рёбра заканчиваются до поворота.':'Рёбра идут по всей длине канала.',fin,true);
    }
    if(rib&&showEdges)msg(6.8,across?'Напротив рёбер оставьте кромки прямыми.':'Рёбра параллельны кромкам. Обработка без разрывов.',fin,true);
    if(showEdges){
      line(5,214,955,214,pale);
      text(21,235,sideEdges?'Развёртка от верха щели по Y':'Развёртка от левого края щели по X',12,ink,700,'start');
      text(325,235,'Длина кромки   '+f(span)+' мм',12,gray,600,'start');
      rect(652,226,14,9,ink,ink);
      text(674,235,'Не обрабатывать, мм',12,ink,700,'start');
      function strip(inner,base){
        const {cuts,lands}=inner?inside:outside;
        const size=inner?bevelInner:bevelOuter,round=inner?innerRound:outerRound;
        const n=inner&&floor?1:2,scale=375/Math.max(1,span);
        const label=(inner?'Внутри':'Снаружи')+'   ·   '+(!size?'без обработки':round?'R '+f(size):'фаска '+f(size)+' × 45°');
        text(21,base+4,label,12,ink,600,'start');
        draw('<g data-part="edge-'+(inner?'inner':'outer')+'">');
        const X=241;
        for(let i=0;i<n;i++){
          const y=base+(i-(n-1)/2)*10-3.5;
          if(!size)rect(X,y,span*scale,7,'#e4e9ef',gray,.65);
          else{
            for(const [a,b] of cuts)rect(X+a*scale,y,(b-a)*scale,7,edgeFill,edgeCol,.65);
            for(const [a,b] of lands)rect(X+a*scale,y,(b-a)*scale,7,ink,ink,.65);
          }
        }
        draw('</g>');
        const lim=a=>String(Math.round(a*1000)/1000).replace('.',',');
        const marks=!size?'Вся кромка':lands.length?lands.map(([a,b])=>lim(a)+'–'+lim(b)).join('   /   '):'Нет пропусков';
        text(652,base+4,marks,12,ink,600,'start');
      }
      strip(false,255);strip(true,285);
      const note=across?'Ровная полоса по ширине ребра '+f(ribT)+' мм сохраняется даже при неполном вылете.':'Полосы показывают обработку по всей длине каждой кромки.';
      text(21,317,note,11.7,gray,400,'start');
      if(across&&bend&&!ribUp)text(940,317,'Внутри рёбра не доходят до выхода.',11.7,gray,600,'end');
    }
    line(5,portExtra,955,portExtra,'#a9bccb');
    draw('</g>');
  }
  if(wallExtra){
    draw('<g transform="translate(0 '+(mountHeight+portExtra)+')">');
    rect(6,464,948,40,'#f1f5f8','none');
    text(21,489,'0'+(4+(mounted?1:0)+(portExtra?1:0)),13,blue,700,'start');text(53,489,'Рёбра стенок',15,ink,700,'start');
    text(939,489,'Оси от внутренней кромки   ·   X вправо, Y вниз, Z от фасада   ·   номера по списку деталей',12,gray,400,'end');
    shown.forEach(([id,label,axisU,axisV,ww,hh],i)=>{
      const row=Math.floor(i/3),n=Math.min(3,shown.length-row*3),cw=948/n;
      const l=6+(i%3)*cw,top=505+row*205,middle=l+cw/2;
      if(i%3)line(l,top,l,top+205,pale);
      if(row)line(l,top,l+cw,top,pale);
      text(middle,top+18,label+'   ·   '+axisU+' '+f(ww)+' × '+axisV+' '+f(hh),12,ink,700);
      const scale=Math.min((cw-65)/ww,140/hh),ox=middle-ww*scale/2,oy=top+110-hh*scale/2;
      const ax=x=>ox+x*scale,ay=y=>oy+y*scale;
      rect(ox,oy,ww*scale,hh*scale,'#f5f8fa',ink,1.1);
      circle(ox,oy,2.1,blue,'none');text(ox-6,oy-5,'0',10,blue,700);
      text(ax(ww)+11,oy+4,axisU,11,blue,700);text(ox,ay(hh)+14,axisV,11,blue,700);
      const entries=stock.filter(a=>a.face===id),badges=[];
      for(const a of entries){
        const {x1,y1,x2,y2,b}=a,dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);
        const nx=-dy*b/(2*len),ny=dx*b/(2*len);
        const polygon=[[x1+nx,y1+ny],[x2+nx,y2+ny],[x2-nx,y2-ny],[x1-nx,y1-ny]];
        draw('<polygon points="'+polygon.map(([x,y])=>r(ax(x))+','+r(ay(y))).join(' ')+'" fill="'+finFill+'" stroke="'+fin+'" stroke-width="1"><title>№ '+a.id+' · '+f(len)+' × '+f(b)+' × '+f(a.h)+' мм</title></polygon>');
        line(ax(x1),ay(y1),ax(x2),ay(y2),fin,.7,'4 3');
        const choices=[.5,.3,.7,.15,.85].map(ratio=>[ax(x1+dx*ratio),ay(y1+dy*ratio)]);
        const pos=choices.find(([u,v])=>badges.every(([a,b])=>Math.hypot(u-a,v-b)>16))||choices[0];
        badges.push([...pos,a.id]);
      }
      for(const [a,b,n] of badges){
        circle(a,b,7.3,fin,wht,.9);text(a,b+3.4,String(n),9.2,wht,700);
      }
    });
    line(5,463+wallExtra,955,463+wallExtra,'#a9bccb');
    draw('</g>');
  }
  text(21,492+extra,'IRIS',16,ink,700,'start');
