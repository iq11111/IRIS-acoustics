const CurveRecord9=(()=>{
 const bench=()=>typeof TsBench==='undefined'?require('./ts-measure'):TsBench;
 const fail=()=>{throw Error('Повреждены данные кривой импеданса.')};
 function fitCopy(x){
  if(x==null)return null;
  if(!Array.isArray(x.branches)||x.branches.length!==2)fail();
  const fit={branches:x.branches.map(b=>{
   if(!b||![b.r,b.l].every(v=>Number.isFinite(v)&&v>1e-12&&v<1e10))fail();
   return {r:b.r,l:b.l}
  })};
  for(const k of ['zmin','fmin','f3z','le']){
   if(!(Number.isFinite(x[k])&&x[k]>0&&x[k]<1e7))fail();
   fit[k]=x[k]
  }
  return fit
 }
 function make(d,out,holdMass){
  const T=bench(),cold=T.air(d)*d.speed*d.speed;
  const raw={...out.params,sd:d.sd,vas:d.vas*(holdMass?(d.fs/out.params.fs)**2:1)};
  if(holdMass||d.tsData?.bulk)raw.mms=1000*cold*(raw.sd/1e4)**2/((2*Math.PI*raw.fs)**2*(raw.vas/1000));
  const a=T.solve(raw,{},d.speed);
  a.record.fromZ9=true;
  a.record.fit=fitCopy(out.fit);
  if(out.fit)for(const k of ['zmin','fmin','f3z'])if(out.fit[k]>=T.fields[k][3]&&out.fit[k]<=T.fields[k][4]){
   a.record.raw[k]=out.fit[k];a.values[k]=out.fit[k]
  }
  // Serialize the same field order the table editor uses.
  a.record.raw=Object.fromEntries(Object.keys(T.fields).filter(k=>k in a.record.raw).map(k=>[k,a.record.raw[k]]));
  return a
 }
 function restore(record,p){
  const T=bench(),src=record.raw;
  const fit=fitCopy(record.inactive?record.savedFit9:record.fit),raw={};
  for(const k of [...T.core,'mms'])if(k in src)raw[k]=src[k];
  const a=T.solve(raw,{},record.speed);
  if(fit&&(!raw.le||Math.abs(raw.le-fit.le)>1e-7||fit.fmin<=raw.fs||fit.f3z<=fit.fmin))fail();
  for(const k of ['zmin','fmin','f3z'])if(fit&&src[k]===fit[k])a.record.raw[k]=fit[k];
  a.record.raw=Object.fromEntries(Object.keys(T.fields).filter(k=>k in a.record.raw).map(k=>[k,a.record.raw[k]]));
  Object.assign(a.record,{fromZ9:true,fit});
  if(record.inactive||T.core.some(k=>Math.abs(p[k]-a.params[k])>1e-8*Math.max(1,p[k])))return T.inactive(a.record);
  return a.record
 }
 // Retain narrow peaks as well as endpoints. Full input feeds the initial fit and CSV.
 function compact(pts,limit=3000){
  if(pts.length<=limit)return pts;
  const n=Math.floor((limit-2)/2),lo=Math.log(pts[0][0]),step=n/(Math.log(pts.at(-1)[0])-lo);
  let group=-1,min,max;const dest=[pts[0]];
  function flush(){if(!min)return;if(min===max)dest.push(min);else dest.push(...(min[0]<max[0]?[min,max]:[max,min]))}
  for(let i=1;i<pts.length-1;i++){
   const a=pts[i],j=Math.min(n-1,Math.floor((Math.log(a[0])-lo)*step));
   if(j!==group){flush();group=j;min=max=a}
   if(a[1]<min[1])min=a;
   if(a[1]>max[1])max=a
  }
  flush();dest.push(pts.at(-1));return dest
 }
 function valid(v){
  if(v==null)return null;
  if(!Array.isArray(v.pts)||v.pts.length<5||v.pts.length>3000||!['box','free'].includes(v.mode)||!Number.isInteger(v.total)||v.total<v.pts.length||v.total>250000||typeof v.name!=='string')fail();
  let prev=0;
  const pts=v.pts.map(a=>{
   if(!Array.isArray(a)||a.length!==3||!Number.isFinite(a[0])||a[0]<=prev||a[0]>1e8||!Number.isFinite(a[1])||a[1]<=0||a[1]>1e9||(a[2]!==null&&(!Number.isFinite(a[2])||Math.abs(a[2])>1e8)))fail();
   prev=a[0];return [...a]
  });
  const result={name:v.name.slice(0,180),pts,total:v.total,mode:v.mode};
  if(Number.isFinite(v.min)&&v.min>=0&&Number.isFinite(v.max)&&v.max>v.min)Object.assign(result,{min:v.min,max:v.max});
  return result
 }
 function wrap(x){return x-360*Math.round(x/360)}
 function boxAt(rows,f){
  if(!rows||!rows.length||f<rows[0].f-1e-8||f>rows.at(-1).f+1e-8)return null;
  let lo=0,hi=rows.length-1;
  while(hi-lo>1){let i=(hi+lo)>>1;if(rows[i].f<f)lo=i;else hi=i}
  const a=rows[lo],b=rows[hi],t=Math.log(f/a.f)/Math.log(b.f/a.f);
  return [a.z+(b.z-a.z)*t,a.zPhase+wrap(b.zPhase-a.zPhase)*t]
 }
 return {make,restore,valid,compact,boxAt,wrap}
})();
if(typeof module!=='undefined')module.exports=CurveRecord9;

;
/* RIS BoxLab · coherent bass in a rectangular room, 10–300 Hz.
   Pressure image method, Allen & Berkley (1979), especially Eqs. 1–9:
   https://doi.org/10.1121/1.382599
   Shoebox geometry, order and absorption conventions:
   https://pyroomacoustics.readthedocs.io/en/stable/pyroomacoustics.room.html
   Modal guide and point-source assumptions:
   https://www.roomeqwizard.com/help/help_en-GB/html/modalsim.html

   Room9.simulate(r, p, fast). Supply the actual enclosure at 1 m on axis
   in 2π (its reference propagation delay has already been removed).
   Coordinates in metres from the left/front/floor corner. Order counts
   specular bounces, not images per axis. The six energy absorptions are
   [left,right,front,rear,floor,ceiling]. Reflection is real, positive,
   independent of angle and frequency. No scattering, phase-changing wall
   impedance, openings, furniture, source directivity or mutual loading.
   Rigid-wall modes are markers only. They are NOT added to the image sum.
*/
