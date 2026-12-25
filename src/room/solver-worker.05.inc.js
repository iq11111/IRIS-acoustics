// Executed in a dedicated local worker. One computation per snapshot.
self.onmessage=({data})=>{
 try{
  const {room,options,meta,source,compare,modal}=data;
  if(data.furniture18){
    const freq=Array.from({length:181},(_,i)=>20+i);
    const air=RoomWave14.solve(room,freq,options);
    const after=data.afterRT??room.rt60;
    const furnished=data.solids.length||after!==room.rt60?RoomWave14.solve({...room,rt60:after},freq,{...options,solids18:data.solids}):air;
    self.postMessage({air,furnished});return;
  }
  if(modal){
   self.postMessage({modal:RoomWave14.modes(room,options)});return;
  }
  const time=Floor14.rt(room,room.floor);
  const F=source.map(s=>s.f);
  const r={...room,rt60:time.rt60};
  const sampling={...options,meshRT60:compare&&time.manual?Math.max(time.rt60,time.otherRT60):time.rt60};
  const wave=RoomWave14.solve(r,F,sampling);
  const ref=source.find(s=>s.f===options.f),field=wave.field;
  let convergence=null;
  if(options.quality===1){
   try{
    const coarse=RoomWave14.solve(r,[options.f],{...sampling,quality:0,field:false});
    const fine=wave.rows.find(s=>s.f===options.f);
    convergence={coarse:coarse.rows[0].db+ref.spl,fine:fine.db+ref.spl,step:coarse.grid.step,diff:fine.db-coarse.rows[0].db};
   }catch(e){wave.warnings.push('Сравнение с грубой сеткой недоступно. '+e.message)}
  }
  for(let i=0;i<field.values.length;i++)field.values[i]+=ref.spl;
  if(field.max!=null){field.min+=ref.spl;field.max+=ref.spl}
  field.unit='дБ SPL';
  const other=compare&&time.manual&&Math.abs(time.rt60-time.otherRT60)>1e-8?
   RoomWave14.solve({...room,rt60:time.otherRT60},F,{...sampling,field:false}):wave;
  const rows=wave.rows.map((v,i)=>({...v,...source[i],base:v.db+source[i].spl,otherRe:other.rows[i].re,otherIm:other.rows[i].im}));
  let floor=null;
  if(compare)floor=Floor14.solve(room,room.floor,rows,options.f,meta);
  const {peaks,grid,limitHz,warnings,rt60}=wave;
  self.postMessage({field,convergence,rows:floor?.rows||rows,peaks,grid,limitHz,warnings,rt60,floor,time})
 }catch(e){self.postMessage({error:e.message||String(e)})}
};
</script>
