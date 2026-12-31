// https://www.roomeqwizard.com/help/help_en-GB/html/thielesmall.html
// Output units: Ω, Hz, mH, cm, cm², dB (1 W/1 m), g, mm/N, kg/s, L, T·m, %.
function parseRewText(text) {
  if (typeof text !== 'string' || text.length > 200000 || text.includes('\0')) return null;
  const src = text.normalize('NFKC').toLowerCase().replace(/\r\n?/g, '\n')
    .replace(/[−–]/g, '-').replace(/["“”]/g, '').replace(/_/g, '')
    .replace(/\b([zf]) +min\b/g, '$1min').replace(/\bf +3\b/g, 'f3')
    .replace(/\ble\s*\(\s*f3\s*\)/g, 'lef3')
    .replace(/\blp\s*\(\s*1\s*w\s*\/\s*1\s*m\s*\)/g, 'lp')
    .replace(/\b([a-z]+)\s*\^\s*([23])\b/g, '$1$2');
  if (/\bhornresp\b|\b(?:s[1-9]|[lf]12|vrc|vtc|lrc|atc|eg|ang|rg|profile)\s*[:=]/.test(src)) return null;

  // REW exports include plain Le, Leb, RDC and added masses. None is a
  // replacement for Le(f3), Re, or Mms. Re itself is in the blocked model.
  const names = 're|zmin|fmin|f3|lef3|dd|sd|fs|qms|qes|qts|fts|lp|mms|cms|rms|vas|bl|eta|η0?|eff';
  const alias = {lef3:'le', f3:'f3z', eta:'eff', η:'eff', η0:'eff'};
  const header = new RegExp('^(?:' + names + ')(?=$|[ (\\[])');
  const fields = new RegExp('(?:^|[^a-z0-9η])(' + names + ')(?![a-z0-9η])', 'g');
  const rows = src.split('\n').map(s => s.trim()).filter(Boolean);
  const parts = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (/^(?:from measurement|added mass(?: \d+)? measurement|secondary measurement)\b/.test(row)) continue;
    // Also handle a header row followed by values pasted from a table.
    // Preserve unrecognised columns, including m1 and m2, for alignment.
    if (i + 1 < rows.length) {
      const sep = /[;\t|]/.test(row) ? /[;\t|]/ : row.includes(',') ? ',' : / +/;
      const labels = row.split(sep).map(s => s.trim());
      if (labels.filter(s => header.test(s)).length >= 2 &&
          !labels.some(s => /^[+\-.,\d]/.test(s) || /[:=]/.test(s))) {
        const values = rows[i + 1].split(sep).map(s => s.trim());
        if (labels.length === values.length && values.some(v => /^[+\-.,\d]/.test(v))) {
          labels.forEach((s,j) => { if (header.test(s) && values[j]) parts.push(s + ' ' + values[j]); });
          i++;
          continue;
        }
      }
    }
    parts.push(row);
  }
  const body = parts.join('\n').replace(/([a-zη)]|\b(?:le)?f3|η0),/g, '$1 ')
    // Thin spaces in localised frequency readouts become spaces after NFKC.
    .replace(/\b((?:f3|fmin|fts|fs)[ :=]*\d{1,3}) +(\d{3})(?=(?:[.,]\d+)? *(?:hz|гц))/g, '$1$2');
  const num = /^[\s:;=|]*(?:[([]([^\])\n]{1,24})[)\]][\s:;=|]*)?([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?)(?![\d]|[.,]\d)\s*[,;]?\s*([a-zа-яωμ%0-9/]+)?/;
  const out = {}, grouped = {};
  const scales = {
    le:{h:1000, uh:0.001, 'μh':0.001, 'мкгн':0.001}, dd:{mm:0.1, 'мм':0.1, m:100},
    sd:{mm2:0.01, 'мм2':0.01, m2:10000}, mms:{kg:1000, 'кг':1000, mg:0.001},
    cms:{'m/n':1000, 'μm/n':0.001}, vas:{m3:1000, cm3:0.001, ml:0.001}
  };
  for (const match of body.matchAll(fields)) {
    const key = alias[match[1]] || match[1];
    if (key in out) continue;
    const pos = match.index + match[0].length;
    const m = num.exec(body.slice(pos, pos + 100));
    if (!m) continue;
    const unit = (m[1] || m[3] || '').trim();
    const frequency = ['f3z','fmin','fs','fts'].includes(key);
    const scale = frequency && /^(?:khz|кгц)$/.test(unit) ? 1000 : scales[key]?.[unit] || 1;
    const value = Number(m[2].replace(',', '.')) * scale;
    if (Number.isFinite(value) && (value > 0 || (value === 0 && (key === 'eff' || key === 'le')))) {
      out[key] = value;
      if (frequency && scale === 1 && /^[1-9]\d?[.,]\d{3}$/.test(m[2])) grouped[key] = Number(m[2].replace(/[,.]/, ''));
    }
  }
  // The dialog may group whole Hz (e.g. 2,038). A decimal reading below
  // the preceding landmark would contradict Fs < fmin < f3.
  if (grouped.fmin && out.fmin < out.fs) out.fmin = grouped.fmin;
  if (grouped.f3z && out.f3z < (out.fmin || out.fs)) out.f3z = grouped.f3z;
  const identified = /\b(?:ts parameters file|room eq(?: wizard)?|rew)\b/.test(src);
  const characteristic = 'le' in out || (out.zmin && (out.fmin || out.f3z)) ||
    (out.fts && (out.fs || out.qts)) || (out.dd && out.sd && out.fs && out.qts && out.lp);
  return Object.keys(out).length >= 2 && (characteristic || identified) ? out : null;
}

if (typeof module !== 'undefined' && module.exports) module.exports = parseRewText;

;
// Volumes in litres, dimensions in millimetres. M-Vd is referenced to
// the underside of the flange. Effective displacement is relative to inner Vb.
function temperatureFactor(q){return SealedProject.temperatureFactor(q)}
function driverOffset(mount,t,f){return mount==='flush'?f:mount==='rear'?t+f:0}
function seatCorrection(mount,t,f,a,c){
 return Math.PI/4*(mount==='rear'?a*a*f:-c*c*(t-(mount==='flush'?f:0)))/1e6
}
function bbNeck(a){return a<152.4?25.4:a<304.8?50.8:76.2}
function coneEstimate(o){
 const neck=o.bbK||bbNeck(o.a);
 const motor=(o.square?1:Math.PI/4)*o.d*o.d*o.e/1e6;
 // Empirical reconstruction from example records. .2618 is intentional.
 const body=.2618*(o.g-o.e)*(o.c*o.c+o.c*neck+neck*neck)/1e6;
 return {motor,neck,body,mvd:motor+body}
}
// Ideal small-signal linkage of two identical drivers. Distances are from
// the outside face of the baffle. The chamber is outside the net cabinet.
function isoDimensions29(q){
 const back=q.isoLayout22==='back',tandem=q.isoLayout22==='tandem';
 const motors=back?2:tandem?1:0;
 const length=q.isoGap+motors*q.driverDepth;
 const extension=length+2*q.flange+(motors?0:q.driverDepth);
 const plane=length+2*q.flange;
 const aperture=q.contour29&&globalThis.Frame29?Frame29.area(q.contour29.cut):Math.PI*q.cut*q.cut/4;
 const relief=typeof Profile15!=='undefined'&&!q.contour29?Profile15.volume(Profile15.geometry(q)):null;
 // Signed volume in front of the cone is only available from a real
 // measured profile. Without one the reference is a flat diaphragm.
 const pocket=relief?.litres??0;
 const hole=aperture*q.t/1e6;
 const mvd=q.refVolume>=0?q.refVolume:q.disp>0?q.disp+hole:null;
 const shell=aperture>0?aperture*length/1e6:null;
 const air=shell==null||motors&&mvd==null?null:shell+(2-motors)*pocket-motors*mvd;
 const displacement=back?-(hole+pocket):q.disp;
 const rise=relief?Math.max(0,relief.protrusion,-q.profile15.h3||0):0;
 return {motors,length,extension,plane,aperture,hole,mvd,shell,air,displacement,
   relief:relief?pocket:null,rise,reverse:!tandem,margin:q.isoGap-(2-motors)*rise}
}
function isPair(q){return q.isobaric==='parallel'||q.isobaric==='series'}
function pairPe(q){return q.pe*(isPair(q)?2:Drivers29.count(q))}
function acousticPair(q){
 return ProjectInputs2.applyPair(q,isPair(q)&&q.isoLayout22==='back'?isoDimensions29(q).displacement:undefined)
}
function driverExtension(q){
 return isPair(q)?isoDimensions29(q).extension:Math.max(0,q.flange-driverOffset(q.mount,q.t,q.flange))
}
function offsetLabel(id){return ({front:'Снаружи',flush:'В потай',rear:'Изнутри'})[id]}
if(typeof module!=='undefined')module.exports={temperatureFactor,driverOffset,seatCorrection,bbNeck,coneEstimate,isPair,acousticPair,pairPe,driverExtension};

;
/*
 * Lowest mode of the 2-D air region, uniform height and inviscid fluid.
 * -Laplacian(p) = (2*pi*f/c)^2 p. Zero normal derivative on rigid faces
 * (including the driver) and prescribed p=0 at the inner outlet plane.
 * See COMSOL Acoustics Module User's Guide, pressure acoustics
 * https://doc.comsol.com/6.3/doc/com.comsol.help.aco/AcousticsModuleUsersGuide.pdf#page=294
 * Closed pockets are omitted. No radiation/end correction or structural modes.
 * Kept self-contained so a worker can run waveCheck.toString().
 */
function waveCheck(p) {
  'use strict';
  const t=p.t, W=p.w-2*t, D=p.d-2*t, speed=p.speed??343, boards=p.boards||[];
  const left=p.exitSide==='left',front=p.exitSide==='front',width=p.exitW,zM=(front?p.exitX:p.exitZ)-t;
  if (![W,D,t,speed,width,zM].every(Number.isFinite) || !(W>0&&D>0&&t>0&&speed>0&&width>0) ||
      (!left&&!front&&p.exitSide!=='right') || !Array.isArray(boards))
    throw new RangeError('Для расчёта 2D проверьте размеры и положение выхода.');
  const warnings=[];
  const pitch=Math.max(Math.sqrt(W*D/11664),Math.max(W,D)/300);
  const cols=Math.max(6,Math.round(W/pitch)),rows=Math.max(6,Math.round(D/pitch));
  const dx=W/cols,dz=D/rows,n=cols*rows;
  if (boards.length&&t<Math.max(dx,dz)) warnings.push('Перегородка тоньше шага сетки. Расчёт сечения приближённый.');
  const pitchAlong=front?dx:dz;
  if (width<3*pitchAlong) warnings.push('Устье занимает менее трёх ячеек сетки.');
  const solid=new Uint8Array(n), rightBlocked=new Uint8Array(n), downBlocked=new Uint8Array(n);
  for (const {x1,z1,x2,z2} of boards) {
    const length=Math.hypot(x2-x1,z2-z1);
    if(!(length>0&&Number.isFinite(length))) throw new RangeError('Проверьте длину перегородок.');
    const ux=(x2-x1)/length,uz=(z2-z1)/length;
    const minX=Math.max(0,Math.floor((Math.min(x1,x2)-1.5*t)/dx)-1);
    const maxX=Math.min(cols-1,Math.ceil((Math.max(x1,x2)-.5*t)/dx)+1);
    const minZ=Math.max(0,Math.floor((Math.min(z1,z2)-1.5*t)/dz)-1);
    const maxZ=Math.min(rows-1,Math.ceil((Math.max(z1,z2)-.5*t)/dz)+1);
    for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++){
      const index=j*cols+i,x=t+dx*(i+.5)-x1,z=t+dz*(j+.5)-z1;
      const a=x*ux+z*uz,b=z*ux-x*uz;
      if(a>=-1e-8&&a<=length+1e-8&&Math.abs(b)<=.5*t+1e-8) solid[index]=1;
      // Preserve the topology even when a thin panel falls between cell centres.
      if(uz!==0){
        const r=b/uz,along=a+r*ux;
        if(r>=0&&r<=dx&&along>=0&&along<=length)rightBlocked[index]=1;
      }
      if(ux!==0){
        const r=-b/ux,along=a+r*uz;
        if(r>=0&&r<=dz&&along>=0&&along<=length)downBlocked[index]=1;
      }
    }
  }
  const open=new Float64Array(n),seen=new Uint8Array(n),queue=new Int32Array(n);
  let count=0,totalWidth=0;
  function enqueue(k){if(!solid[k]&&!seen[k]){queue[count++]=k;seen[k]=1}}
  for(let j=0;j<(front?cols:rows);j++){
    const k=front?j:j*cols+(left?0:cols-1);
    const span=Math.min(zM+width/2,(j+1)*pitchAlong)-Math.max(zM-width/2,j*pitchAlong);
    if(span>1e-8&&!solid[k]){open[k]=span/pitchAlong;totalWidth+=span;enqueue(k)}
  }
  if(!count)throw new RangeError('Устье перекрыто или не разрешается сеткой 2D.');
  if(totalWidth<width*.99)warnings.push('Часть выходного сечения перекрыта или вне корпуса.');
  for(let j=0;j<count;j++){
    const k=queue[j],i=k%cols;
    if(i>0&&!rightBlocked[k-1])enqueue(k-1);
    if(i+1<cols&&!rightBlocked[k])enqueue(k+1);
    if(k>=cols&&!downBlocked[k-cols])enqueue(k-cols);
    if(k+cols<n&&!downBlocked[k])enqueue(k+cols);
  }
  if(solid.reduce((s,a)=>s+a,0)+count<n)warnings.push('Замкнутые полости без связи с устьем исключены.');
  // Number active cells with the shorter direction first to bound matrix bandwidth.
  const band=Math.min(cols,rows),stride=band+1,id=new Int32Array(n),original=new Int32Array(count);
  let m=0;
  for(let j=0;j<n;j++){
    const k=cols<=rows?j:(j%rows)*cols+Math.floor(j/rows);
    if(seen[k]){id[k]=m;original[m++]=k}
  }
  const B=new Float64Array(count*stride), east=new Int32Array(count), south=new Int32Array(count);
  const kx=1/(dx*dx),kz=1/(dz*dz);
  function edge(a,b,k){
    B[a*stride]+=k;B[b*stride]+=k;B[a*stride+b-a]=-k;
  }
  for(let i=0;i<count;i++){
    const k=original[i];
    // The outlet plane lies half a pitch from a boundary cell centre.
    B[i*stride]+=2*open[k]*(front?kz:kx);
    if(k%cols<cols-1&&seen[k+1]&&!rightBlocked[k])edge(i,east[i]=id[k+1],kx);
    if(k+cols<n&&seen[k+cols]&&!downBlocked[k])edge(i,south[i]=id[k+cols],kz);
  }
  // Factor the symmetric positive definite band once (upper Cholesky).
  for(let i=0,r=0;i<count;i++,r+=stride){
    const len=Math.min(band,count-i-1);
    if(!(B[r]>0))throw new RangeError('Не удалось решить задачу 2D для текущего прохода.');
    const q=1/Math.sqrt(B[r]);B[r]=q;
    for(let a=1;a<=len;a++)B[r+a]*=q;
    for(let a=1;a<=len;a++){
      const u=B[r+a];if(u===0)continue;
      const dest=r+a*band;
      for(let b=a;b<=len;b++)B[dest+b]-=u*B[r+b];
    }
  }
  const v=new Float64Array(count),w=new Float64Array(count);v.fill(1);
  let eigen=0,iterations=0,residual=Infinity;
  for(let iter=1;iter<=22;iter++){
    iterations=iter;
    // Inverse iteration, starting with positive pressure to select the first mode.
    for(let i=0,r=0;i<count;i++,r+=stride){
      const u=v[i]*B[r];v[i]=u;
      const len=Math.min(band,count-1-i);
      for(let j=1;j<=len;j++)v[i+j]-=B[r+j]*u;
    }
    let peak=0;
    for(let i=count-1;i>=0;i--){
      const r=i*stride,len=Math.min(band,count-1-i);
      let u=v[i];for(let j=1;j<=len;j++)u-=B[r+j]*v[i+j];
      peak=Math.max(peak,v[i]=u*B[r]);
    }
    if(!Number.isFinite(peak)||peak<=0)throw new RangeError('Расчёт моды 2D не сошёлся.');
    for(let i=0;i<count;i++){v[i]/=peak;w[i]=2*open[original[i]]*kx*v[i]}
    let norm=0,dot=0;
    for(let i=0;i<count;i++){
      if(east[i]){const k=east[i],u=kx*(v[i]-v[k]);w[i]+=u;w[k]-=u}
      if(south[i]){const k=south[i],u=kz*(v[i]-v[k]);w[i]+=u;w[k]-=u}
      norm+=v[i]*v[i];dot+=v[i]*w[i];
    }
    eigen=dot/norm;
    let err=0;
    for(let i=0;i<count;i++)err+=(w[i]-eigen*v[i])**2;
    residual=Math.sqrt(err/norm)/eigen;
    if(residual<1e-5)break;
  }
  const converged=residual<1e-5;
  if(!converged)warnings.push('Итерации не достигли заданной точности. Проверьте разделение проходов.');
  const values=Array(n).fill(null);
  for(let i=0;i<count;i++)values[original[i]]=Math.max(0,v[i]);
  return {hz:speed*1000*Math.sqrt(eigen)/(2*Math.PI),cols,rows,dx,dz,values,iterations,residual,converged,warnings};
}
if(typeof module!=='undefined'&&module.exports)module.exports=waveCheck;

;
/* RIS BoxLab, free top-view maze. Full-height rectangular panels.
   Geometry only: no assumed loss coefficients for local turns.
   Use with line.js. The single-path approximation loses accuracy near
   abrupt flares, at branches, and above the first transverse mode.
   https://euphonics.org/4-2-3-the-webster-horn-equation/ */

// Reverse the actual air path across the centre plane, preserving A/B
// in manually drawn boards. Source coordinates are deliberately separate.
// Neither the serial-layout detector nor the renderer may flip only a flag.
function mirrorQwX28(w,v){
 // Remove roundoff on millimetre fields so a second reflection restores
 // the original decimal. Preserve higher-precision arbitrary endpoints.
 const x=w-v,snap=Math.round(x*1e6)/1e6;
 return Math.abs(x-snap)<1e-10?snap:x
}
function reflectQwDuct28(q){
 const x=v=>mirrorQwX28(q.w,v);
 return {...q,exitSide:q.exitSide==='right'?'left':'right',
   boards:q.boards.map(a=>({...a,x1:x(a.x1),x2:x(a.x2)}))}
}
function qwLayout26(q){
 if(q.fold!=='qw'||q.exitSide==='front')return null;
 const {t,d,w,boards:b}=q,W=w-2*t,D=d-2*t;
 if(!q.free){const lanes=Maze.structure(q).lanes;return {n:lanes.length,first:lanes[0].width,step:lanes.at(-1).width}}
 const eq=(x,y)=>Math.abs(x-y)<.02;
 if(!b.length&&eq(q.exitW,D)&&eq(q.exitZ,d/2))return {n:1,first:D};
 if(!eq(q.exitW/2+q.exitZ,d-t))return null;
 const R=q.exitSide==='right',z=d-t-q.exitW;
 if(b.length===2){
  const [a,c]=b,shift=R?1:-1,end=R?w-t:t;
  const span=(R?a.x1-t:w-t-a.x1)-t/2;
  if(eq(a.x1,a.x2)&&eq(a.z1,t)&&eq(a.z2,z)&&eq(c.x1,a.x1+shift*t/2)&&eq(c.x2,end)&&eq(c.z1,z-t/2)&&eq(c.z1,c.z2)&&span>10&&W-span-t>=10&&z>2*t+10&&
     ((R?q.x-t:w-t-q.x)<span||['left','right'].includes(q.driverWall29)))return {n:2,L:true,span,first:z-2*t,step:q.exitW}
 }
 // A serial meander is defined by alternating full-depth seals, not
 // by which end of a board was drawn first or the order of user edits.
 if(!b.length)return null;
 const rows=b.slice().sort((a,b)=>a.z1-b.z1);
 if(!eq(rows.at(-1).z1+t/2,z))return null;
 const mirrored=R!==(rows.length%2===0);
 let prev=t,prevGap=0;
 const lanes=[],gaps=[];
 for(const [i,a] of rows.entries()){
  const lo=Math.min(a.x1,a.x2),hi=Math.max(a.x1,a.x2);
  const attachRight=!!(i%2)!==mirrored;
  const gap=attachRight?lo-t:w-t-hi,width=a.z1-prev-t/2;
  if(!eq(a.z1,a.z2)||!eq(attachRight?hi:lo,attachRight?w-t:t)||width<9.99||gap<9.99||gap+prevGap>W-4.99)return null;
  lanes.push(width);gaps.push(gap);prev=a.z1+t/2;prevGap=gap
 }
 lanes.push(q.exitW);
 return {n:b.length+1,first:lanes[0],step:q.exitW,lanes,gaps,mirrored}
}
// Exact centre-line for a full-width straight tube and a right-angle pair
// of rectangular channels. The outlet extension occupies wall thickness.
// The right-angle turn is a plane-wave junction without an added bend loss.
function qwAxis26(q){
 if(!q.free||q.fold!=='qw')return null;
 const a=qwLayout26(q);if(!a||a.n!==1&&!a.L)return null;
 const {t,w,h,d,exitZ,exitW,boards}=q,W=w-2*t,H=h-2*t,D=d-2*t;
 const R=q.exitSide==='right',A=R?t:w-t,B=R?w-t:t,F=R?w:0;
 const x=a.L?A+(R?1:-1)*a.span/2:A,y=h/2,mouth={x:F,y,z:exitZ};
 const path=[...(a.L?[{x,z:t}]:[]),{x,z:exitZ},{x:B,z:exitZ},{x:F,z:exitZ}];
 const gross=W*D*H/1e6,wood=boards.reduce((v,r)=>v+Math.hypot(r.x2-r.x1,r.z2-r.z1)*t*H/1e6,0);
 const isolated=a.L?(W-a.span-t)*a.first*H/1e6:0;
 const occ=(q.disp||0)+(q.brace||0),net=gross-wood-isolated-occ;
 const segs=path.slice(1).map((b,i)=>{
  const len=Math.hypot(b.x-path[i].x,b.z-path[i].z);
  return {len,area:(a.L&&!i?a.span:exitW)*H/100,turnDeg:a.L&&i===1?90:0,name:i===path.length-2?'Устье':'Ход '+(i+1)}
 });
 const warnings=[];
 if(a.L){
  warnings.push('Г-образный ход. Замкнутый угол за перегородками исключён из объёма. Поворот описан стыком двух сечений без местных потерь. Динамик принят у закрытого конца.');
  if((R?q.x-t:w-t-q.x)+Math.max(q.cut/2||0,q.diam/2)>a.span)warnings.push('Проверьте зазор корзины и выреза до продольной перегородки.');
 }
 if(W<2*Math.max(D,H)&&!a.L)warnings.push('Короткий широкий канал. Проверьте применимость одномерной модели.');
 const first=segs[0];
 first.area-=occ*1e4/first.len;
 const length=segs.reduce((s,v)=>s+v.len,0),tap=a.L?0:Math.abs(q.x-A);
 return {axis26:true,gross,wood,net,isolated,tap,mouth,length,total:length,clear:d-t-q.depth,chamber:0,openWidth:exitW,minWidth:Math.min(exitW,a.span||Infinity),bendDeg:a.L?90:0,path,segs,segments:segs.slice(),invalid:[],warnings,error:net>0&&first.area>0&&tap<=W?'':'Проверьте вытеснение в первом ходе и положение динамика.'}
}

// A folded duct does not get shorter when the driver passes the end
// of a partition. Trace the full run from its closed side before finding
// the tap. Projection is restricted to unobstructed paths (no crossing
// a divider to find a geometrically close segment on the next run).
function traceMaze(p){
 if(p.exitSide==='front'){
   try{return QwFrontR3.geometry(p)}
   catch(e){
     return {error:e.message,invalid:[],warnings:[],path:[],segments:[],segs:[]}
   }
 }
 const isSide=p.fold==='qw'&&p.free&&['left','right'].includes(p.driverWall29);
 if(p.fold!=='qw'||!p.free||!Array.isArray(p.boards))return traceMazeBase29(p);
 const {t,w,h,d}=p;
 const front={...p,driverWall29:'front'};
 const layout=qwLayout26(p);
 if(isSide){
   const fault=DW29.problem(p);
   if(fault)return {error:fault,invalid:[],warnings:[],path:[],segments:[],segs:[]}
 }
 // Preserve the straight and L-shaped project conventions for a front
 // driver. For a custom path, the raster tracer uses the actual inlet normal.
 if(!layout||(!isSide&&(layout.n===1||layout.L)))return traceMazeBase29(p);
 let x;
 if(layout.L)x=p.exitSide==='right'?t+layout.span/2:w-t-layout.span/2;
 else if(layout.n===1)x=w/2;
 else x=t+(w-2*t-layout.gaps[0])/2;
 // Trace both handednesses on the same raster. Otherwise tie-breaking
 // in path search depends on the grid orientation. Return to the physical
 // frame BEFORE the visibility test, source projection and volume debit.
 const canonical=layout.mirrored?reflectQwDuct28(front):front;
 const g=traceMazeBase29({...canonical,x,disp:0,brace:0});
 if(layout.mirrored){
   g.path=g.path.map(a=>({...a,x:w-a.x}));
   g.mouth={...g.mouth,x:w-g.mouth.x}
 }
 if(g.error||!g.segs?.length)return g;
 const fail=error=>({...g,error,segments:[]});
 const [X,,Z]=isSide?DW29.point(p,t):[p.x,p.y,t],foot={};
 const index=lineIndex13(p,g,X,Z,foot);
 if(index<0)return fail('Нет свободного пути от динамика к оси канала. Проверьте перегородки.');
 const segs=g.segs,start=g.path[index],arc=segs.slice(0,index).reduce((a,b)=>a+b.len,0);
 const tap=arc+Math.min(segs[index].len,Math.hypot(foot.x-start.x,foot.z-start.z));
 const total=g.net,occ=(p.disp||0)+(p.brace||0);
 if(!(total>occ))return fail('Вытеснение превышает доступный объём линии.');
 // Local, volume-conserving 1-D estimate. Distribute the solid around
 // the tap, never in the acoustic outlet extension through the wall.
 const radius=Math.max(t,p.contour29?Frame29.ext(p.contour29.cut,p.contour29.angle)[0]:(p.cut||p.diam)/2);
 const inside=segs.slice(0,-1);
 let length=0,weighted=0;
 const weights=inside.map(s=>{
   const cover=Math.max(0,Math.min(length+s.len,tap+radius)-Math.max(length,tap-radius));
   weighted+=cover*s.area/1e4;length+=s.len;
   return cover/s.len
 });
 if(Math.abs(occ)>0){
   if(weighted<=Math.max(0,occ)*1.1){
     inside.forEach(s=>s.area*=1-occ/total);
     g.warnings.push('Вытеснение распределено по всей длине канала.')
   }else inside.forEach((s,i)=>s.area*=1-occ*weights[i]/weighted)
 }
 g.segments=segs.slice();g.tap=tap;g.net=total-occ;
 g.tap29=foot;g.clear=ventClearance(p).gap;
 // Geometry-only witness for the feed projection. Never written to a v29 project.
 g.feed3e={face:isSide?p.driverWall29:'front',u_mm:p.x};
 if(layout.L&&isSide)g.warnings=g.warnings.map(s=>s.replace(' Динамик принят у закрытого конца.',''));
 return g
}

function traceMazeBase29(p){
 'use strict';
 const {w,h,d,t,boards,exitZ,exitW}=p, right=p.exitSide==='right',bh=p.fold==='bh';
 const W=w-2*t,H=h-2*t,D=d-2*t,X=w-t,Z=d-t,T=t/2;
 const mouth={x:right?w:0,y:h/2,z:exitZ},gross=W*H*D/1e6;
 const g={gross,wood:0,net:gross,clear:0,tap:0,chamber:0,length:0,bendDeg:0,
          segments:[],segs:[],path:[],mouth,error:'',invalid:[],warnings:[]};
 const err=(error,...bad)=>({...g,error,invalid:bad,path:[],segments:[]});
 const pt=(x,z)=>({x,z}),clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 if(!(W>0&&H>0&&D>0&&t>0&&Number.isFinite(exitZ)&&exitW>=20&&exitZ-exitW/2>=t-.01&&exitZ+exitW/2<=Z+.01))
  return err('Устье должно находиться внутри боковины. Оставьте у последней перегородки проход от 20 мм.');
 if(!Array.isArray(boards)||boards.length>16)return err('Допускается до 16 перегородок.');
 const simple26=qwAxis26(p);if(simple26)return simple26;
 const boxes=[];
 function separation(a,b){
  // Signed interval gap on four separating axes. A negative value means overlap.
  let gap=-Infinity;
  for(const u of [a,b])for(const axis of [0,1]){
   const x=axis?-u.v:u.u,z=axis?u.u:u.v;
   const projected=o=>Math.abs(x*o.u+z*o.v)*o.l+Math.abs(z*o.u-x*o.v)*T;
   gap=Math.max(gap,Math.abs((b.x-a.x)*x+(b.z-a.z)*z)-projected(a)-projected(b))
  }
  return gap
 }
 function local(a,x,z){return [(x-a.x)*a.u+(z-a.z)*a.v,(z-a.z)*a.u-(x-a.x)*a.v]}
 function insideEnd(a,b){
  // A cut-to-fit joint where an end meets an edge is allowed.
  for(const point of a.ends){
   const [u,v]=local(b,point.x,point.z);
   if(Math.abs(u)<=b.l+.25&&Math.abs(v)<=T+.25){
    const [far]=a.ends.filter(q=>q!==point);
    const [,side]=local(b,far.x,far.z);
    if(Math.abs(v)<.25||v*side>=0)return true
   }
  }
  return false
 }
 let bypass=false,joint=false;
 for(let i=0;i<boards.length;i++){
  const {x1,z1,x2,z2}=boards[i];
  const dx=x2-x1,dz=z2-z1,L=Math.hypot(dx,dz);
  if(!(L>=9.999&&Math.min(x1,x2,z1,z2)>=t-.01&&Math.max(x1,x2)<=X+.01&&Math.max(z1,z2)<=Z+.01))
   return err('Проверьте длину и границы перегородки '+(i+1)+'.',i);
  const a={x:(x1+x2)/2,z:(z1+z2)/2,u:dx/L,v:dz/L,l:L/2,
           ends:[pt(x1,z1),pt(x2,z2)],attached:Math.min(x1-t,x2-t,X-x1,X-x2,z1-t,z2-t,Z-z1,Z-z2)<.25};
  for(let j=0;j<i;j++){
   const b=boxes[j],gap=separation(a,b);
   if(gap<-.25){
    if(Math.abs(a.u*b.v-a.v*b.u)<.03||!(insideEnd(a,b)||insideEnd(b,a)))
      return err('Пересечение перегородок '+(j+1)+' и '+(i+1)+'.',j,i);
    joint=true
   }
   if(gap<=.25)b.attached=a.attached=true
  }
  g.wood+=L*t*H/1e6;
  boxes.push(a)
 }
 if(joint)g.warnings.push('Объём досок оценён до подрезки торцов в местах стыков.');
 bypass=boxes.some(b=>!b.attached);
 if(bypass)g.warnings.push('Есть свободная перегородка. Рассчитан один основной путь, ответвления и параллельные пути не суммируются.');
 if(!boxes.length)g.warnings.push('Нет перегородок. Для открытой полости осевой путь — только ориентир.');
 g.net=gross-g.wood-(p.disp||0)-(p.brace||0);
 if(!(g.net>0))return err('Не осталось свободного объёма.');
 // Distance to the first actual rectangular edge in an arbitrary direction.
 function ray(x,z,u,v){
  let limit=Math.min(u>0?(X-x)/u:u<0?(t-x)/u:1e9,v>0?(Z-z)/v:v<0?(t-z)/v:1e9);
  for(const b of boxes){
   const U=u*b.u+v*b.v,V=v*b.u-u*b.v;
   const dx=x-b.x,dz=z-b.z,A=dx*b.u+dz*b.v,B=dz*b.u-dx*b.v;
   let enter=0,out=limit;
   if(Math.abs(U)<1e-10){if(Math.abs(A)>b.l)continue}
   else{
    const a=(-b.l-A)/U,c=(b.l-A)/U;enter=Math.max(enter,Math.min(a,c));out=Math.min(out,Math.max(a,c))
   }
   if(enter>out)continue;
   if(Math.abs(V)<1e-10){if(Math.abs(B)>T)continue}
   else{
    const a=(-T-B)/V,c=(T-B)/V;enter=Math.max(enter,Math.min(a,c));out=Math.min(out,Math.max(a,c))
   }
   if(enter<=out&&out>=0)limit=enter
  }
  return Math.max(0,limit)
 }
 function sees(a,b){
  const L=dist(a,b);return L<1e-7||ray(a.x,a.z,(b.x-a.x)/L,(b.z-a.z)/L)+1e-5>=L
 }
 function space(x,z){
  const side=Math.min(x-t,X-x,z-t,Z-z);if(side<=0)return 0;
  let m=side*side;
  for(const b of boxes){
   const dx=x-b.x,dz=z-b.z;
   const U=Math.max(0,Math.abs(dx*b.u+dz*b.v)-b.l),V=Math.max(0,Math.abs(dz*b.u-dx*b.v)-T);
   m=Math.min(m,U*U+V*V)
  }
  return Math.sqrt(m)
 }
 const side=DW29.side(p),inward=side&&p.driverWall29==='right'?-1:1;
 const sx=clamp(p.x,t+.1,(side?Z:X)-.1),wall=inward===1?t:X;
 const localRay=(u,v,a,b)=>side?ray(wall+inward*(v-t),u,inward*b,a):ray(u,v,a,b);
 const depth=localRay(sx,t,0,1);
 g.clear=depth+t-(p.depth||0);
 if(depth<2)return err('На оси динамика нет свободного прохода.');
 const l0=localRay(sx,t+.1,-1,0),r0=localRay(sx,t+.1,1,0);
 const axial=l0+r0<.96*(side?D:W)&&depth>1.3*(l0+r0);
 const U=axial?sx+(r0-l0)/2:sx,V=axial?0:depth/2;
 const source=side?pt(wall+inward*V,U):pt(U,t+V),exit=pt(right?X:t,exitZ);
 if(!axial&&space(source.x,source.z)<.2)return err('Перегородка перекрывает точку подключения динамика.');
 if(ray(exit.x,exit.z,right?-1:1,0)<.1)return err('Перегородка перекрывает центр устья.');
 const probe=exit.x+(right?-.01:.01);
 const openWidth=Math.min(exitW/2,ray(probe,exitZ,0,1))+Math.min(exitW/2,ray(probe,exitZ,0,-1));
 if(openWidth<.1)return err('Центр устья перекрыт.');
 if(openWidth<exitW-.1)g.warnings.push('Часть устья закрыта. Использована ширина прохода вокруг его центра.');
 g.openWidth=openWidth;
 const typical=Math.min(W,D,openWidth,depth);
 // Rasterize signed clearance, then minimize integrated length with a
 // soft clearance penalty. A second finer search handles narrow passages.
 function search(step){
  const nx=Math.max(3,Math.ceil(W/step)),nz=Math.max(3,Math.ceil(D/step)),dx=W/nx,dz=D/nz,N=nx*nz;
  const x=i=>t+(i%nx+.5)*dx,z=i=>t+((i/nx|0)+.5)*dz;
  const cost=new Float32Array(N),pred=new Int32Array(N).fill(-1),distances=new Float64Array(N).fill(Infinity);
  let start=-1,end=-1,ds=Infinity,de=Infinity;
  for(let i=0;i<N;i++){
   const X=x(i),Z=z(i),r=space(X,Z);
   if(r<Math.min(dx,dz)*.12)continue;
   cost[i]=1+(.5*typical/r)**3;
   const a=(X-source.x)**2+(Z-source.z)**2,b=(X-exit.x)**2+(Z-exit.z)**2;
   if(a<ds&&a<step*step*6&&sees(source,pt(X,Z))){start=i;ds=a}
   if(b<de&&b<step*step*6&&sees(exit,pt(X,Z))){end=i;de=b}
  }
  if(start<0||end<0)return null;
  const open=new Int32Array(N+1),indices=new Int32Array(N),scores=new Float64Array(N);
  let count=0;
  const place=(id,k)=>{open[k]=id;indices[id]=k};
  function insert(id){
   let k=indices[id]||++count;
   while(k>1&&scores[open[k>>1]]>scores[id]){place(open[k>>1],k);k>>=1}
   place(id,k)
  }
  function next(){
   const min=open[1],root=open[count--];indices[min]=-1;
   if(count){
    let k=1;
    while(2*k<=count){
     const left=2*k,j=left<count&&scores[open[left+1]]<scores[open[left]]?left+1:left;
     if(scores[root]<=scores[open[j]])break;
     place(open[j],k);k=j
    }
    place(root,k)
   }
   return min
  }
  distances[start]=0;insert(start);
  const diag=Math.hypot(dx,dz);
  while(count){
   const i=next();if(i===end)break;
   const col=i%nx;
   for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){
    if(col+a<0||col+a>=nx)continue;
    const j=i+b*nx+a;
    if(j<0||j>=N||indices[j]<0||!cost[j])continue;
    const length=a&&b?diag:a?dx:dz,D=distances[i]+.5*(cost[i]+cost[j])*length;
    if(D>=distances[j])continue;
    if(length>=t*.99&&ray(x(i),z(i),a*dx/length,b*dz/length)<length)continue;
    distances[j]=D;pred[j]=i;scores[j]=D+Math.sqrt((x(j)-x(end))**2+(z(j)-z(end))**2);insert(j)
   }
  }
  if(!Number.isFinite(distances[end]))return null;
  const path=[exit];
  for(let i=end;i!==-1;i=pred[i])path.push(pt(x(i),z(i)));
  path.push(source);path.reverse();
  // Remove grid steps. Smooth only where the replacement edges are visible.
  for(let pass=0;pass<4;pass++){
   const reach=2+pass;
   for(let k=1;k+1<path.length;k++){
    const i=pass%2?path.length-k-1:k;
    const n=Math.max(1,Math.min(reach,Math.floor(space(path[i].x,path[i].z)/(1.65*step)),i,path.length-1-i));
    const a=path[i-n],b=path[i+n],c=path[i],mid=pt((a.x+b.x+2*c.x)/4,(a.z+b.z+2*c.z)/4);
    if(space(mid.x,mid.z)>.4&&sees(path[i-1],mid)&&sees(mid,path[i+1]))path[i]=mid
   }
  }
  const out=[source],spacing=Math.max(step,Math.min(typical*.14,Math.max(W,D)/30));
  for(let i=2;i<path.length;i++){
   const c=path[i-1],a=out.at(-1),r=space(c.x,c.z);
   if(dist(a,c)>=Math.max(step,Math.min(spacing,r*.48))||!sees(a,path[i]))out.push(c)
  }
  if(out.length>1&&dist(out.at(-1),exit)<spacing*.6&&sees(out.at(-2),exit))out.pop();
  if(dist(out.at(-1),exit)>.0001)out.push(exit);
  for(let i=1;i<out.length;i++)if(!sees(out[i-1],out[i]))return null;
  // Detect sealed pockets. Their volume cannot serve as acoustic compliance.
  // Flood the same grid, retaining the exact panel-based volume if connected.
  const seen=new Uint8Array(N);
  let head=0,tail=1;seen[start]=1;open[0]=start;
  while(head<tail){
   const i=open[head++],col=i%nx;
   for(let j=0;j<4;j++){
    const a=j<2?2*j-1:0,b=j>=2?2*j-5:0;
    if(col+a<0||col+a>=nx)continue;
    const k=i+a+b*nx;if(k<0||k>=N||!cost[k]||seen[k])continue;
    if((a?dx:dz)>=t*.99&&ray(x(i),z(i),a,b)<(a?dx:dz))continue;
    seen[k]=1;open[tail++]=k
   }
  }
  let total=0;for(let i=0;i<N;i++)if(cost[i])total++;
  g.isolated=total-tail>Math.max(4,total*.003)?(gross-g.wood)*(total-tail)/total:0;
  if(g.isolated>0){
   g.net-=g.isolated;
   g.warnings.push('Изолированные полости исключены из расчёта (≈ '+g.isolated.toFixed(2).replace('.',',')+' л).')
  }
  return out
 }
 const step=Math.max(2.6,Math.max(W,D)/104);
 let main=search(step);
 if(!main)main=search(step*.45);
 if(!main||main.length<2)return err('Не найден сквозной проход к устью. Проверьте стыки, зазоры и выход.');
 // The point source is in the first clear span behind the driver.
 // Continue back from the tap to approximate the closed stub. Start with
 // a horizontal run in front when the main route is predominantly lateral.
 const look=main.find(q=>dist(q,source)>Math.min(typical*.58,70))||exit;
 const r=dist(look,source)||1;
 const u=!axial&&Math.abs(look.x-source.x)>.7*r?Math.sign(look.x-source.x):0;
 const v=u?0:Math.sign(look.z-source.z)||1;
 const stub=axial?0:ray(source.x,source.z,-u,-v);
 const path=stub>.05?[pt(source.x-stub*u,source.z-stub*v),...main]:main.slice();
 const tap=stub>.05?stub:0;
 if(side)g.warnings.push('Боковая установка в свободном плане. Положение акустического центра и заглушённого участка оценено по видимому пути.');
 else if(!u&&!axial)g.warnings.push('Подвод у динамика идёт по глубине. Проверьте положение начала канала на плане.');
 const lengths=[],angles=[];
 let arc=0;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],L=dist(a,b);
  lengths.push(L);angles.push(Math.atan2(b.z-a.z,b.x-a.x));arc+=L
 }
 const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))*180/Math.PI;
 // Section normals use a small local tangent window to remove raster jitter.
 const tangent=angles.map((a,i)=>{
  let x=0,z=0;
  for(let n=Math.max(tap?1:0,i-1);n<=Math.min(angles.length-1,i+1);n++){
   x+=Math.cos(angles[n])*(n===i?2:1);z+=Math.sin(angles[n])*(n===i?2:1)
  }
  return !i&&tap?a:Math.atan2(z,x)
 });
 const startAngle=tangent[tap?1:0],alphaEnd=right?0:Math.PI;
 let chamberEnd=-1,smallest=openWidth;
 const segs=[];
 for(let i=0;i<lengths.length;i++){
  const a=path[i],b=path[i+1],len=lengths[i];
  const turnDeg=i?turn(tangent[i-1],tangent[i]):0;
  g.bendDeg+=turnDeg;
  if(chamberEnd===-1&&i>(tap?1:0)&&turn(tangent[i],startAngle)>=45)chamberEnd=i;
  const nx=-Math.sin(tangent[i]),nz=Math.cos(tangent[i]);
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
  const left=ray(x,z,nx,nz),rightEdge=ray(x,z,-nx,-nz);
  // A normal near an inside corner may look down a whole side passage.
  // Limit such spurious excursions by the local hydraulic clearance.
  const width=Math.max(.1,Math.min(left+rightEdge,2.3*Math.min(left,rightEdge),Math.max(depth,exitW)*3));
  smallest=Math.min(width,smallest);
  segs.push({len,area:width*H/100,turnDeg,name:'Участок '+(i+1)})
 }
 if(smallest<20)g.warnings.push('Возможное сужение менее 20 мм. Проверьте зазор и скорость потока.');
 if(chamberEnd<0)chamberEnd=tap?1:0;
 if(bh&&!chamberEnd)return err('Для камеры обратного рупора нужен первый участок до горла.');
 // Keep the integrated section volumes compatible with the measured net.
 // This is a one-path reduction of a 2-D workspace, not a branch solver.
 const volume=s=>s.len*s.area/1e4;
 const integrated=segs.reduce((a,s)=>a+volume(s),0);
 if(!(integrated>0))return err('Не удалось определить проходное сечение.');
 if(g.net<=0)return err('Уменьшите вытеснение в доступной части корпуса.');
 const scale=(gross-g.wood-g.isolated)/integrated;
 if(Math.abs(scale-1)>.25)g.warnings.push('Сложная полость. Одномерный расчёт ориентировочный, проверьте основной путь.');
 for(const s of segs)s.area*=scale;
 const occupied=(p.disp||0)+(p.brace||0);
 let nearVolume=0;
 for(let i=0;i<chamberEnd;i++)nearVolume+=volume(segs[i]);
 if(bh){
  g.chamber=nearVolume-occupied;
  if(g.chamber<=0)return err('Вытеснение превышает объём первой камеры. Проверьте положение перегородки.');
 }else{
  g.tap=tap;
  if(occupied&&nearVolume>occupied*1.1){
   for(let i=0;i<chamberEnd;i++)segs[i].area*=1-occupied/nearVolume;
  }else if(occupied){
   for(const s of segs)s.area*=g.net/(gross-g.wood-g.isolated);
   g.warnings.push('Вытеснение распределено по всей длине канала.')
  }
 }
 const finalTurn=turn(tangent.at(-1),alphaEnd);
 g.bendDeg+=finalTurn;
 segs.push({len:t,area:openWidth*H/100,turnDeg:finalTurn,name:'Устье'});
 path.push(pt(mouth.x,mouth.z));
 g.path=path;g.segs=segs;g.segments=segs.slice(bh?chamberEnd:0);
 g.length=g.segments.reduce((s,a)=>s+a.len,0);
 g.total=arc+t;g.minWidth=smallest;
 return g
}
if(typeof module!=='undefined')module.exports=traceMaze;


;
/* Kirchhoff-Love small-deflection panel. Rayleigh-Ritz energy, SI units.
 * Steele & Mallett, Theory of Plates and Shells, Rayleigh quotient.
 * Trial functions sin(n pi x / W) * (z/L)^m; simply supported sides,
 * root edge built in, end free. Longitudinal beam contribution via
 * parallel-axis theorem; each full-depth bonded rib is a line spring.
 * Static comparison under an imposed differential pressure, no SPL coupling.
 */
function panelRigidity(p,N=9,M=4){
 if(Elbow29.rotated(p))return panelRigidity(Elbow29.frame(p).local(),N,M);
 // The first plate starts at the back of the baffle. Its map runs rearward.
 const floor=p.vent&&p.slot&&p.floor;
 if(floor&&p.sw!=null&&!(p.sw>0))return null;
 const length=floor&&p.bend?p.d-2*p.t-p.sh:p.pl-p.t;
 const q=floor?{...p,sw:p.w-2*p.t,px:p.w/2,py:p.h-p.t-p.sh/2}:p;
 const a=portPlateRigidity(q,length,N,M);
 if(!a)return null;
 const opposite=p.side22?(a.horizontal?(p.side22==='right'?'right':'ductRight'):'bottom'):floor?(a.horizontal?'right':'bottom'):(a.horizontal?'ductRight':'ductBottom');
 return {...a,opposite,supported:a.split}
}

// Upward leg of a full-width L-slot. Compare the same riser with and
// without continuing the shelf ribs. Do not change the active design.
// The shelf is assumed rigid at this joint, with the outlet edge free.
// Corner stock (ribH + t) is below the root and does not lengthen this
// plate. Chamfers, glue compliance and coupled bend motion are omitted.
function riserRigidity(p,N=9,M=4){
 if(Elbow29.rotated(p))return riserRigidity(Elbow29.frame(p).local(),N,M);
 if(!(p.vent&&p.slot&&p.floor&&p.bend))return null;
 const length=p.pl-p.d,span=p.w-2*p.t;
 if(!(length>0&&length<=p.h-3*p.t-p.sh+1e-6&&p.d>2*p.t+p.sh&&span>0))return null;
 const available=!!p.rib&&p.ribDir!=='h',enabled=available&&p.ribUp===true;
 // x runs from the inner left wall to the right. Row zero lies on the
 // shelf, row 24 at the upward opening. The rib projects towards the back.
 const plate=portPlateRigidity({...p,sw:span,px:p.w/2,ribDir:'v',rib:available},length,N,M);
 if(!plate)return null;
 return {...plate,available,enabled,current:enabled?plate.braced:plate.bare,
         activeRatio:enabled?plate.ratio:1,opposite:'back',supported:enabled&&plate.split}
}

function portPlateRigidity(p,length,N,M){
 // Local x runs across the plate. For a rib projecting from the left
 // wall, x instead increases down that wall.
 const horizontal=p.ribDir==='h',span=horizontal?p.sh:p.sw,reach=horizontal?p.sw:p.sh;
 const mid=horizontal?(p.py??(p.floor?p.h-p.t-p.sh/2:NaN)):(p.px??(p.floor?p.w/2:NaN));
 const W=span/1000,L=length/1000,t=p.t/1000,E=p.elastic*1e9,nu=p.nu??.30;
 if(!(Number.isFinite(nu)&&nu>-.99&&nu<.5))return null;
 const count=p.rib?(p.ribCount??1):0;
 const b=count?p.ribT/1000:0,h=count?p.ribH/1000:0;
 if(![W,L,t,E,reach,b,h].every(Number.isFinite)||!(W>0&&L>0&&E>0&&t>0&&reach>0&&W>count*b))return null;
 if(p.rib&&(!(count===1||count===2)||!(b>0&&h>0&&p.ribH<=reach)))return null;
 const positions=[p.ribX,p.ribX2].slice(0,count).map(v=>v-mid+span/2);
 if(positions.some((x,i)=>!Number.isFinite(x)||x<p.ribT/2-1e-5||x>span-p.ribT/2+1e-5||
   (i&&x-positions[i-1]<p.ribT-1e-5)))return null;
 const D=E*t*t*t/(12*(1-nu*nu)), I0=W*t**3/12;
 // All ribs are identical and parallel. Each line receives a share of the
 // exact added second moment about the common centroid. Using the full
 // flange for each rib independently would allocate the plate more than once.
 const perRib=b*h**3/12+W*t*b*h/(W*t+count*b*h)*((t+h)/2)**2;
 const extra=count*perRib;
 // An open gap has no axial tie, even though its fin adds bending
 // stiffness. At full depth the receiving plate is not rigid. Model
 // its local compliance by a simply supported unit strip beneath
 // the tie. For horizontal fins, the opposite cabinet side extends
 // above the duct. The bare support model is kept for compatibility.
 // https://web.mst.edu/jthomas/classes/2210/formulas/formula_sheet.pdf
 const spring=count&&Math.abs(h-reach/1000)<1e-9?E*b/h:0;
 const flexible=p.flexSupports===true;
 const side=horizontal&&p.floor||!horizontal&&p.side22;
 const supportSpan=side?((horizontal?p.h:p.w)-2*p.t)/1000:W;
 const springs=positions.map((pos,i)=>{
   if(!spring||!flexible)return spring;
   const at=side?([p.ribX,p.ribX2][i]-p.t)/1000:pos/1000;
   if(!(supportSpan>0&&at>=0&&at<=supportSpan))return 0;
   return 1/(1/spring+at**2*(supportSpan-at)**2/(3*D*supportSpan));
 });
 const modes=[];
 for(let n=1;n<=N;n++)for(let m=2;m<M+2;m++){
  const k=Math.PI*n/W;
  modes.push({n,m,k,phi:positions.map(x=>Math.sin(k*x/1000)),a:m*(m-1)/L**2,load:(n%2?2/k:0)*L/(m+1)})
 }
 const d=modes.length,pressure=100;
 const F=modes.map(i=>pressure*i.load);
 function solve(rib){
  const A=Array.from({length:d},()=>new Float64Array(d)),y=new Float64Array(d);
  for(let i=0;i<d;i++){
   const u=modes[i];
   for(let j=0;j<=i;j++){
    const v=modes[j],s=u.m+v.m;
    const c=u.a*v.a*L/(s-3);
    let K=u.n===v.n?D*W/2*(L*u.k**4/(s+1)+c-nu*u.k**2*(u.a+v.a)*L/(s-1)+2*(1-nu)*u.k**2*u.m*v.m/(L*(s-1))):0;
    if(rib){
      // Independent distributed axial supports at the actual rib locations.
      // No cross-terms: each beam sees its own local plate curvature.
      for(let r=0;r<count;r++)
        K+=u.phi[r]*v.phi[r]*(E*perRib*c+springs[r]*L/(s+1));
    }
    for(let k=0;k<j;k++)K-=A[i][k]*A[j][k];
    A[i][j]=j===i?Math.sqrt(K):K/A[j][j];
   }
   let rhs=F[i];for(let j=0;j<i;j++)rhs-=A[i][j]*y[j];y[i]=rhs/A[i][i]
  }
  for(let i=d-1;i>=0;i--){
   let rhs=y[i];for(let j=i+1;j<d;j++)rhs-=A[j][i]*y[j];y[i]=rhs/A[i][i]
  }
  const avg=F.reduce((s,f,i)=>s+y[i]*f,0)/(pressure*W*L);
  const a=Array.from({length:51},(_,j)=>modes.map(u=>Math.sin(Math.PI*u.n*j/50)));
  let peak=0;const map=[];
  for(let z=0;z<=24;z++){
   const cz=modes.map((u,i)=>y[i]*(z/24)**u.m);
   for(let j=0;j<=50;j++){
    const v=Math.abs(a[j].reduce((s,phi,i)=>s+phi*cz[i],0))*1e6;
    map.push(v);peak=Math.max(peak,v)
   }
  }
  return {avg:avg*1e6,peak,map,stiff:pressure*W*L/avg}
 }
 const bare=solve(false),braced=p.rib?solve(true):bare;
 if(!Number.isFinite(braced.peak)||!(braced.avg>0))return null;
 return {bare,braced,ratio:bare.avg/braced.avg,pressure,D,EI:E*(I0+extra),EIbase:E*I0,nu,spring,springs,flexible,split:spring>0,horizontal,span,reach,count,positions,length}
}
if(typeof module!=='undefined'){
 module.exports=panelRigidity;
 module.exports.riserRigidity=riserRigidity;
}

;
/* RIS Box — geometric clearance at the pole vent (mm, mm²).
   Gap is measured parallel to the driver's axis, from z = depth.
   No thermal or acoustic prediction is inferred from this geometry. */
function ventClearance(p) {
  if(globalThis.irisShape29?.active(p)&&!p.fold&&!p.horn&&(!isPair(p)||p.shape29.kind==='wedge'&&(p.isoLayout22||'face')==='face')){
    const c=globalThis.irisShape29.motorClearance(p);
    if(c)return c
  }
  if(DW29.on(p)){
    const c=ventClearance(DW29.local(p));
    for(const k of ['obstacle','centerObstacle'])if(c[k]==='Задняя стенка')c[k]='Противоположная стенка';
    return c
  }
  if((p.isobaric==='series'||p.isobaric==='parallel')&&p.isoLayout22==='back'){
   const v=p.ventDia||0,gap=p.isoGap,ratio=v?4*gap/v:null,ventArea=v?Math.PI*v*v/4:null,obstacle='Второй магнит · без учёта связи отверстий';
   return {gap,minGap:gap,ratio,coverage:+(gap<p.ventMin),obstacle,centerObstacle:obstacle,ventArea,area:v?ventArea*Math.min(1,ratio):null,samples:0}
  }
  'use strict';
  if(p.bp22)return ventClearance({...p,bp22:null,w:p.d,d:p.bp22.rear+2*p.t,x:p.d/2,y:p.h/2,vent:false});
  const {w,h,t,d,x,y,depth}=p;
  const dia=Math.max(0,+p.ventDia||0), radius=dia/2;
  const spec=Math.max(0,+p.ventMin||0);
  // Only for detecting an intersection, use the same estimated rear
  // magnet envelope as the 3D assembly unless an axial length is supplied.
  const magnetLength=p.dims?.e||p.magnetDepth;
  const magnetRadius=(p.dims?.d||p.magnetDiam||0)/2;
  const motorFront=Math.max(t,magnetLength>0 ? depth-magnetLength : .65*depth);
  const rear=d-t-depth;
  let gap=rear, minGap=rear, obstacle='Задняя стенка', centerObstacle=obstacle;
  const masks=[];
  const sq=x=>x*x;
  const delta=(a,l,r)=>Math.max(l-a,0,a-r);
  function centre(z,name) {
    if(z-depth<gap){gap=z-depth;centerObstacle=name;}
  }
  function closest(z,name) {
    if(z-depth<minGap){minGap=z-depth;obstacle=name;}
  }
  // Clip a convex board footprint in x,z. At an oblique face the extreme
  // clearance can be attained by a rim contact or a finite end corner.
  function clip(poly,key,bound,sign) {
    const out=[];
    for(let i=0;i<poly.length;i++) {
      const a=poly[i], b=poly[(i+1)%poly.length];
      const da=sign*(a[key]-bound), db=sign*(b[key]-bound);
      if(da>=0) out.push(a);
      if((da<0)!==(db<0)) {
        const f=da/(da-db);
        out.push({x:a.x+f*(b.x-a.x),z:a.z+f*(b.z-a.z)});
      }
    }
    return out;
  }
  function span(poly,x0,x1) {
    const a=clip(clip(poly,'x',x0,1),'x',x1,-1);
    return Math.min(...a.map(v=>v.z));
  }
  const inHeight=delta(y,t,h-t);
  function board(q,index) {
    if (inHeight>Math.max(radius,magnetRadius)) return;
    const {x1,z1,x2,z2}=q;
    const l=Math.hypot(x2-x1,z2-z1);
    if(!(l>0)) return;
    const dx=(z1-z2)*t/(2*l), dz=(x2-x1)*t/(2*l);
    const quad=[{x:x1+dx,z:z1+dz},{x:x2+dx,z:z2+dz},
                {x:x2-dx,z:z2-dz},{x:x1-dx,z:z1-dz}];
    // Trace the centre and the vent rim starting at the baffle. A board
    // crossing the basket before the motor is still an obstruction. Starting
    // at the motor used to skip it entirely for deep-mounted drivers.
    const poly=clip(quad,'z',t,1);
    if (!poly.length) return;
    const name='Перегородка №'+(index+1);
    // A supplied magnet footprint can hit the end of a board without
    // occluding the pole vent. Only check actual overlap with the solid;
    // do not impose the vent's specified clearance on the entire motor.
    if(magnetLength>0&&magnetRadius>inHeight){
      const motor=clip(poly,'z',motorFront,1);
      const r=p.dims?.square?magnetRadius:Math.sqrt(sq(magnetRadius)-sq(inHeight));
      const contact=span(motor,x-r,x+r);
      if(contact<depth)closest(contact,name)
    }
    if(inHeight>radius)return;
    const half=Math.sqrt(Math.max(0,sq(radius)-sq(inHeight)));
    const nearest=span(poly,x-half,x+half);
    if(!Number.isFinite(nearest)) return;
    closest(nearest,name);
    if(inHeight===0) centre(span(poly,x,x),name);
    // For axial rays the projection of the clipped convex panel is an
    // interval. Project only material closer than the user-specified gap.
    if(spec>0 && nearest-depth<spec) {
      const near=clip(poly,'z',depth+spec,-1);
      const lo=Math.min(...near.map(v=>v.x)), hi=Math.max(...near.map(v=>v.x));
      masks.push((a,b)=>a>=lo&&a<=hi&&b>=t&&b<=h-t);
    }
  }
  if(p.fold) {
    if(p.free || Array.isArray(p.fold)) {
      const boards=Array.isArray(p.fold)?p.fold:(p.boards||p.walls||[]);
      boards.forEach(board);
    } else {
      (p.walls||[]).forEach(({z,gap},i)=>{
        board({x1:i%2?t+gap:t,x2:i%2?w-t:w-t-gap,z1:z,z2:z},i);
      });
    }
  }
  // Reserve the entire duct envelope, including its air column. For a
  // folded floor slot, pl is the acoustic length, not a Z coordinate.
  function slot(x0,y0,z0,x1,y1,z1,name) {
    if(z1<motorFront||z1<=z0||y1<=y0||x1<=x0)return;
    if(sq(delta(x,x0,x1))+sq(delta(y,y0,y1))>sq(radius))return;
    const z=Math.max(motorFront,z0);
    const hit=(a,b)=>a>=x0&&a<=x1&&b>=y0&&b<=y1;
    closest(z,name);
    if(hit(x,y))centre(z,name);
    if(spec>0&&z-depth<spec)masks.push(hit);
  }
  if(p.ductBoxes29){
    for(const box of p.ductBoxes29)slot(...box,'Щелевой порт')
  }else if(Elbow29.on(p)){
    const [a,b]=Elbow29.frame(p).blocks();
    slot(...a,'Полка Г-образного порта');
    slot(...b,Elbow29.rotated(p)?'Второй участок Г-образного порта':'Вертикальная стенка Г-образного порта')
  }else if(Dock26.active(p)||p.vent&&!p.slot&&p.ports20?.length){slot(...Dock26.box(p),'Порт · '+Dock26.names[p.portWall26]);if(!p.slot)for(const v of p.ports20||[])slot(...Dock26.box({...p,...v}),'Труба')}else if(p.vent && p.pl>=motorFront) {
    if(p.slot) {
      const floor=!!p.floor;
      const x0=floor?t:p.px-p.sw/2-t, x1=floor?w-t:p.px+p.sw/2+t;
      const y0=floor?h-t-p.sh-t:p.py-p.sh/2-t, y1=floor?h-t:p.py+p.sh/2+t;
      slot(x0,y0,t,x1,y1,p.pl,'Щелевой порт');
    } else {
      const r=Bell29.width(p)/2,b=Bell29.width(p,true)/2;
      if(Tube29.distance(x-p.px,y-p.py,r,b)<=radius){
        const hit=(a,y)=>Tube29.contains(a-p.px,y-p.py,r,b);
        const name=Tube29.oval(p)?'Овальный порт':'Круглый порт';
        closest(motorFront,name);
        if(hit(x,y))centre(motorFront,name);
        if(spec>0&&motorFront-depth<spec)masks.push(hit);
      }
    }
  }
  for(let i=0;i<(p.stiffeners||[]).length;i++){
    const name='Ребро №'+(i+1), axial=braceVentGap(p,i,0), edge=radius?braceVentGap(p,i,radius):axial;
    centre(depth+axial,name);closest(depth+edge,name);
    if(spec>0&&edge<spec&&typeof braceVentMask==='function')masks.push(braceVentMask(p,i,spec));
  }
  // Equal-area antipodal pairs. Coverage counts the union, even if a
  // projected ray crosses multiple boards. Gap extrema above are geometric,
  // independent of sampling density and of the presence of a clearance spec.
  let coverage=0,samples=0;
  if(spec>0) {
    if(gap<spec && (!dia || rear<spec)) coverage=1;
    else if(dia && masks.length) {
      const pairs=1024, step=Math.PI*(Math.sqrt(5)-1)/2;
      let hits=0;
      samples=2*pairs;
      for(let i=0;i<pairs;i++) {
        const r=radius*Math.sqrt((i+.5)/pairs), a=(i+.5)*step;
        const dx=r*Math.cos(a),dy=r*Math.sin(a);
        for(let side=-1;side<=1;side+=2) {
          const u=x+side*dx,v=y+side*dy;
          for(const isNear of masks) if(isNear(u,v)) {hits++;break;}
        }
      }
      coverage=hits/samples;
    }
  }
  // Ideal cylindrical curtain perpendicular to a flat circular vent.
  // This is a geometric reference, not a pressure-drop or airflow model.
  const ventArea=dia ? Math.PI*sq(radius) : null;
  const ratio=dia ? Math.max(0,gap)*4/dia : null;
  const area=dia ? Math.min(1,ratio)*ventArea : null;
  return {gap,minGap,obstacle,centerObstacle,ratio,coverage,area,ventArea,samples};
}
if(typeof module!=='undefined' && module.exports) module.exports=ventClearance;


;
/* RIS Box — simply supported, isotropic Kirchhoff-Love panel, SI internally.
   Rayleigh-Ritz with sin(m pi x / a) sin(n pi y / b), 1 Pa peak load.
   https://solidmechanics.org/Text/Chapter10_7/Chapter10_7.html
   https://users.math.msu.edu/users/weig/paper/p116.pdf
   Complex stiffness: COMSOL Structural Mechanics, Loss Factor Damping.
   Same-material ribs bonded to the plate mid-surface kinematics, line
   bending + translational mass. No torsion, in-plane relaxation, driver
   mass, fluid loading or coupled panel resonances. Automatic wall
   contacts add shear-compliant edge beams and elastic line supports.
*/
function wallResponse(width,height,t,props,ribs,frequency,holes=[]) {

  const {elastic,density,nu=.3,eta=.04}=props||{};
  if(![width,height,t,elastic,density,nu,eta,frequency].every(Number.isFinite) ||
     !(width>0&&height>0&&t>0&&elastic>0&&density>0&&nu>-.99&&nu<.5&&eta>=0&&frequency>=0)) return null;
  ribs=ribs||[];holes=holes||[];
  const N=6,n=N*N, cols=33,rows=25, P=2*N+1,pi=Math.PI;
  const a=width/1000,b=height/1000,T=t/1000,E=elastic*1e9;
  const D=E*T*T*T/(12*(1-nu*nu)), omega=2*pi*frequency;
  const vec=m=>new Float64Array(m);
  const key=JSON.stringify([width,height,t,elastic,density,nu,ribs,holes]);
  const cache=wallResponse.models||(wallResponse.models=new Map());
  function make() {
    const K=vec(n*n), M=vec(n*n), F=vec(n), area=vec(n*n);
    const cos=vec(P*P), kx=vec(n),ky=vec(n), mask=new Uint8Array(cols*rows);
    cos[0]=a*b;
    for(let i=0;i<n;i++) {
      const m=1+Math.floor(i/N), l=1+i%N;
      kx[i]=pi*m/a;ky[i]=pi*l/b;
      F[i]=(m%2&&l%2)?4/(kx[i]*ky[i]):0;
    }
    const nodes=[.033765242898424,.169395306766868,.380690406958402,.619309593041598,.830604693233132,.966234757101576];
    const weights=[.085662246189585,.180380786524069,.233956967286346,.233956967286346,.180380786524069,.085662246189585];
    // Integrate over the union of holes, clipped to the panel. Cosine
    // moments give exact products of the Ritz basis up to quadrature error.
    if(holes.length) {
      const cuts=[0,a];
      for(const h of holes) {
        const r=h.r>0?h.r:h.w/2;
        if(![h.x,h.y,r].every(Number.isFinite)||!(r>0&&(h.r>0||h.h>0)))return null;
        const xs=h.outline?Frame29.knots(h.outline,h.angle):[-r,r];
        for(const u of xs){const x=(h.x+u)/1000;if(x>0&&x<a)cuts.push(x)}
      }
      cuts.sort((u,v)=>u-v);
      function intervals(x) {
        const ys=[];
        for(const h of holes) {
          if(h.outline){
            const cut=Frame29.slice(h.outline,h.angle,1000*x-h.x);if(!cut)continue;
            const lo=Math.max(0,(h.y+cut[0])/1000),hi=Math.min(b,(h.y+cut[1])/1000);
            if(hi>lo)ys.push([lo,hi]);continue
          }
          const X=Math.abs(1000*x-h.x);
          if(X>(h.r>0?h.r:h.w/2))continue;
          const d=h.r>0?Math.sqrt(Math.max(0,h.r*h.r-X*X))*((h.ry??h.r)/h.r):h.h/2;
          const lo=Math.max(0,(h.y-d)/1000), hi=Math.min(b,(h.y+d)/1000);
          if(hi>lo)ys.push([lo,hi]);
        }
        ys.sort((u,v)=>u[0]-v[0]);
        const out=[];
        for(const y of ys){
          const last=out[out.length-1];
          if(last&&last[1]>=y[0])last[1]=Math.max(last[1],y[1]);else out.push(y);
        }
        return out;
      }
      for(let x=0;x<cols;x++)for(const [lo,hi] of intervals(a*x/(cols-1))){
        for(let y=0;y<rows;y++){
          const v=b*y/(rows-1);if(v>=lo&&v<=hi)mask[y*cols+x]=1;
        }
      }
      const Y=vec(P), S=vec(N);
      for(let j=1;j<cuts.length;j++){
        const mid=(cuts[j-1]+cuts[j])/2, r=(cuts[j]-cuts[j-1])/2;
        if(r===0||!intervals(mid).length)continue;
        // Smooth square-root endpoints of circular cutouts via x(theta).
        for(let l=0;l<12;l++)for(let q=0;q<6;q++){
          const th=pi*(l+nodes[q])/12, x=mid-r*Math.cos(th);
          const wt=r*pi*Math.sin(th)*weights[q]/12;
          S.fill(0);Y.fill(0);
          for(const [lo,hi] of intervals(x)){
            Y[0]+=hi-lo;
            for(let u=1;u<P;u++) {
              const k=pi*u/b;
              Y[u]+=(Math.sin(k*hi)-Math.sin(k*lo))/k;
              if(u<=N)S[u-1]+=(Math.cos(k*lo)-Math.cos(k*hi))/k;
            }
          }
          for(let u=0;u<P;u++){
            const cx=wt*Math.cos(pi*u*x/a);
            for(let v=0;v<P;v++)cos[u*P+v]-=cx*Y[v];
            if(u>0&&u<=N){
              const sx=wt*Math.sin(pi*u*x/a);
              for(let v=0;v<N;v++)F[(u-1)*N+v]-=sx*S[v];
            }
          }
        }
      }
    }
    if(cos[0]<1e-8*a*b)return null;
    for(let i=0;i<n;i++)for(let j=0;j<=i;j++) {
      const m=Math.floor(i/N), u=Math.floor(j/N), l=i%N,v=j%N;
      const diff=Math.abs(m-u)*P, sum=(m+u+2)*P, dy=Math.abs(l-v), sy=l+v+2;
      const same=cos[diff+dy]+cos[sum+sy], other=cos[sum+dy]+cos[diff+sy];
      const ss=(same-other)/4, cc=(same+other)/4;
      const x=kx[i]*kx[j], y=ky[i]*ky[j], z=kx[i]*ky[j], w=ky[i]*kx[j];
      area[i*n+j]=ss;
      K[i*n+j]=D*((x*x+y*y+nu*(z*z+w*w))*ss+2*(1-nu)*x*y*cc);
      M[i*n+j]=density*T*ss;
    }
    let mass=cos[0]*density*T;
    const shape=vec(n),bend=vec(n);
    for(const rib of ribs){
      const dx=(rib.x2-rib.x1)/1000,dy=(rib.y2-rib.y1)/1000,L=Math.hypot(dx,dy);
      const H=(rib.contact?rib.effectiveH:rib.h)/1000,B=rib.b/1000;
      if(!(L>0&&H>0&&B>0))continue;
      const I0=B*H*(H*H/12+(T+H)**2/4);
      // Long or deep partitions cannot be treated as infinitely stiff webs.
      // For the leading half wave of an automatic contact, condense shear
      // rotation: 1/EIeff = 1/EI + k²/(κGA), k=pi/L, κ=5/6.
      // https://websites.umich.edu/kikuchi/GMcontents/beam2.pdf
      const I=rib.contact?I0/(1+I0*(pi/L)**2*2*(1+nu)/(5/6*H*B)):I0;
      const mx=density*B*(rib.contact?rib.massH/1000:H);
      mass+=L*mx;
      // Optional axial tie. In series with the web E*B/depth, include
      // the static flexibility of a simply supported strip on the other
      // side, delta/F = x²(W-x)²/(3DW). No fixed ground at the contact.
      // https://web.mst.edu/jthomas/classes/2210/formulas/formula_sheet.pdf
      const tie=rib.tie;
      if(tie&&tie.length>0&&tie.depth>0&&tie.at>=0&&tie.at<=tie.span&&tie.span>0){
        const W=tie.span/1000,X=tie.at/1000,depth=tie.depth/1000;
        const stiffness=1/(depth/(E*B)+X*X*(W-X)**2/(3*D*W));
        const fraction=Math.min(1,tie.length/1000/L);
        const count=Math.max(1,Math.ceil(fraction*N*(Math.abs(dx)/a+Math.abs(dy)/b)));
        if(count>100)return null;
        for(let k=0;k<count;k++)for(let q=0;q<6;q++){
          const z=fraction*(k+nodes[q])/count,ds=weights[q]*L*fraction/count;
          const x=rib.x1/1000+z*dx,y=rib.y1/1000+z*dy;
          for(let i=0;i<n;i++){
            shape[i]=Math.sin(kx[i]*x)*Math.sin(ky[i]*y);
            const term=stiffness*ds*shape[i];
            for(let j=0;j<=i;j++)K[i*n+j]+=term*shape[j];
          }
        }
      }
      // Directional curvature of each basis function along the finite beam.
      const blocks=Math.max(1,Math.ceil(N*(Math.abs(dx)/a+Math.abs(dy)/b)));
      if(blocks>100)return null;
      for(let k=0;k<blocks;k++)for(let q=0;q<6;q++){
        const z=(k+nodes[q])/blocks, ds=weights[q]*L/blocks;
        const x=rib.x1/1000+z*dx,y=rib.y1/1000+z*dy;
        for(let i=0;i<n;i++){
          const u=kx[i]*dx/L,v=ky[i]*dy/L;
          const A=kx[i]*x,B=ky[i]*y;
          shape[i]=Math.sin(A)*Math.sin(B);
          bend[i]=2*u*v*Math.cos(A)*Math.cos(B)-(u*u+v*v)*shape[i];
        }
        for(let i=0;i<n;i++){
          const m=shape[i]*mx*ds,k=bend[i]*E*I*ds;
          for(let j=0;j<=i;j++){
            K[i*n+j]+=k*bend[j];M[i*n+j]+=m*shape[j];
          }
        }
      }
    }
    for(let i=0;i<n;i++)for(let j=0;j<i;j++){
      K[j*n+i]=K[i*n+j];M[j*n+i]=M[i*n+j];
    }
    // Fundamental generalized eigenpair by inverse iteration, Cholesky K.
    const C=K.slice(),u=vec(n),z=vec(n);
    // Seed both symmetric and antisymmetric subspaces. A stiff centre
    // beam can make an antisymmetric mode the lowest-frequency mode.
    for(let i=0;i<n;i++)u[i]=i?Math.sin(7*i)*.05:1;
    const init=Math.hypot(...u);
    for(let i=0;i<n;i++)u[i]/=init;
    for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
      let k=C[i*n+j];
      for(let l=0;l<j;l++)k-=C[i*n+l]*C[j*n+l];
      if(i===j&&!(k>0))return null;
      C[i*n+j]=i===j?Math.sqrt(k):k/C[j*n+j];
    }
    for(let iter=0;iter<48;iter++){
      for(let i=0;i<n;i++){
        let s=0;
        for(let j=0;j<n;j++)s+=M[i*n+j]*u[j];
        for(let j=0;j<i;j++)s-=C[i*n+j]*z[j];
        z[i]=s/C[i*n+i];
      }
      let dot=0,sq=0;
      for(let i=n-1;i>=0;i--){
        let s=z[i];for(let j=i+1;j<n;j++)s-=C[j*n+i]*z[j];
        z[i]=s/C[i*n+i];dot+=z[i]*u[i];sq+=z[i]*z[i];
      }
      if(sq-dot*dot<=1e-16*sq)break;
      const inv=1/Math.sqrt(sq);
      for(let i=0;i<n;i++)u[i]=z[i]*inv;
    }
    let ke=0,me=0;
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      ke+=u[i]*u[j]*K[i*n+j];me+=u[i]*u[j]*M[i*n+j];
    }
    return {K,M,F,area,mask,hz:Math.sqrt(ke/me)/(2*pi),surface:cos[0],mass};
  }
  let m=cache.get(key);
  if(!m){
    m=make();if(!m)return null;
    if(cache.size>=64)cache.delete(cache.keys().next().value);
    cache.set(key,m);
  }
  // Complex dynamic stiffness K(1+j eta) - omega² M. Partial pivoting.
  const A=vec(n*n),B=vec(n*n),U=m.F.slice(),V=vec(n);
  for(let i=0;i<n*n;i++){
    A[i]=m.K[i]-omega*omega*m.M[i];B[i]=m.K[i]*eta;
  }
  for(let i=0;i<n;i++){
    let best=i,max=0;
    for(let j=i;j<n;j++){
      const l=j*n+i,mag=A[l]*A[l]+B[l]*B[l];
      if(mag>max){best=j;max=mag;}
    }
    if(!max)return null;
    if(best!==i){
      for(let l=i;l<n;l++){
        const a=i*n+l,b=best*n+l;
        let s=A[a];A[a]=A[b];A[b]=s;s=B[a];B[a]=B[b];B[b]=s;
      }
      [U[i],U[best]]=[U[best],U[i]];[V[i],V[best]]=[V[best],V[i]];
    }
    const q=i*n+i,ar=A[q]/max,ai=-B[q]/max;
    for(let j=i+1;j<n;j++){
      const b=j*n+i, r=A[b]*ar-B[b]*ai,s=A[b]*ai+B[b]*ar;
      if(!r&&!s)continue;
      for(let k=i+1;k<n;k++){
        const a=i*n+k,b=j*n+k;
        A[b]-=r*A[a]-s*B[a];B[b]-=s*A[a]+r*B[a];
      }
      U[j]-=r*U[i]-s*V[i];V[j]-=s*U[i]+r*V[i];
    }
  }
  for(let i=n-1;i>=0;i--){
    let r=U[i],s=V[i];
    for(let j=i+1;j<n;j++){
      const l=i*n+j;
      r-=A[l]*U[j]-B[l]*V[j];s-=B[l]*U[j]+A[l]*V[j];
    }
    const l=i*n+i,d=A[l]*A[l]+B[l]*B[l];
    U[i]=(A[l]*r+B[l]*s)/d;V[i]=(A[l]*s-B[l]*r)/d;
  }
  let rms=0;
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++)
    rms+=(i===j?1:2)*m.area[i*n+j]*(U[i]*U[j]+V[i]*V[j]);
  const avg=1e6*Math.sqrt(Math.max(0,rms/m.surface));
  const map=new Array(rows*cols).fill(0),re=vec(N),im=vec(N),X=vec(cols*N);
  let peak=0,x=0,y=0;
  for(let i=1;i<cols-1;i++)for(let k=0;k<N;k++)X[i*N+k]=Math.sin(pi*i*(k+1)/(cols-1));
  for(let j=1;j<rows-1;j++){
    re.fill(0);im.fill(0);
    for(let l=0;l<N;l++){
      const s=Math.sin(pi*j*(l+1)/(rows-1));
      for(let k=0;k<N;k++){re[k]+=s*U[k*N+l];im[k]+=s*V[k*N+l];}
    }
    for(let i=1;i<cols-1;i++){
      if(m.mask[j*cols+i])continue;
      let u=0,v=0;
      for(let k=0;k<N;k++){u+=re[k]*X[i*N+k];v+=im[k]*X[i*N+k];}
      const level=1e6*Math.hypot(u,v);
      map[j*cols+i]=level;
      if(level>peak){peak=level;x=i*width/(cols-1);y=j*height/(rows-1);}
    }
  }
  if(!Number.isFinite(avg+peak+m.hz))return null;
  return {map,cols,rows,peak,avg,hz:m.hz,x,y,surface:m.surface,mass:m.mass};
}
if(typeof module!=='undefined'&&module.exports)module.exports=wallResponse;

;
/* RIS BoxLab — internal braces. World X,Y,Z increase right/down/back.
 * Stock is a rectangular prism. Face X,Y coordinates increase in world
 * directions and start at the inside corner, even on back/right/bottom.
 * All geometry in mm. Flush joints are allowed; positive overlap is not.
 */
