// Worker dedicated to one dialog. Replaced on every change in material.
let state=null;
function compare14(metrics,ref){
 metrics.massRef=ref.spl;metrics.skinRef=ref.skin;metrics.deltaRef=ref.delta;
}
function computeAt(hz){
 const {model,solve,reference}=state,row=solve(hz).rows[0],s=row.source13;
 const a=Flex13.response(model,hz,s,true);
 const fields=Flex13.fields(model,a);
 const {Qr,Qi,U,V,total,shell,adjusted,...metrics}=a;
 const face=model.mesh.plates.findIndex(a=>a.face==='front');
 metrics.frontUm=fields[face].peak;
 if(reference){
  const ref=Flex13.response(reference,hz,s,true);
  compare14(metrics,ref);
  metrics.frontRef=Flex13.fields(reference,ref)[face].peak;
 }
 let largest=0,index=0;fields.forEach((v,i)=>{if(v.peak>largest){largest=v.peak;index=i}});
 postMessage({type:'point',metrics,fields,index,largest});
}
self.onmessage=e=>{
 try{
  const {p,g,options,hz,compare}=e.data;
  if(p){
   const solve=sourceHz13=>{
    const a={...p,source13:true,sourceHz13};
    return a.fold?simulateLine(a,g):a.horn?simulateHorn(a):simulate(a);
   };
   const model=Flex13.prepare(p,g,options),run=solve();
   const mass=model.info.mass14;
   let reference=null;
   if(compare==='free29'&&model.info.footK>0||mass.known&&(compare==='bare'||(compare==='rigid'&&mass.mountK))){
    const ref=compare==='free29'?{...options,footK:0}:compare==='bare'?Flex13.resetDriver14(options):
     {...options,mountK:0,driverMass:0,totalKg:mass.total/mass.count};
    reference=Flex13.prepare(p,g,ref);
    model.info.reference={kind:compare,first:reference.shapes[0].f};
   }
   function evaluate(t){
    const r=Flex13.response(model,t.f,t.source13);
    if(reference)compare14(r,Flex13.response(reference,t.f,t.source13));
    return r;
   }
   const sweep=run.rows.map(evaluate);
   const modes=reference?model.info.modes.concat(reference.info.modes):model.info.modes;
   for(const m of modes){
    if(m.f<10||m.f>1000)continue;
    for(const scale of [-.5,0,.5]){
     const f=m.f*(1+scale*m.loss);if(f<10||f>1000)continue;
     sweep.push(evaluate(solve(f).rows[0]));
    }
   }
   sweep.sort((a,b)=>a.f-b.f);
   state={model,solve,reference};
   postMessage({type:'sweep',mesh:model.mesh,info:model.info,sweep,limit:run.limitHz});
  }
  computeAt(hz);
 }catch(e){postMessage({type:'error',message:String(e.message||e)})}
};
</script>
