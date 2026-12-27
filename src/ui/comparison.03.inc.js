const cache=new Map(),enabled=new Set(Object.keys(names));
const state={f:46.97,peak:false,models:true,job:null};
function memo(c){
 if(!cache.has(c.finger)){if(cache.size>=12)cache.delete(cache.keys().next().value);cache.set(c.finger,{})}else{const entry=cache.get(c.finger);cache.delete(c.finger);cache.set(c.finger,entry)}
 return cache.get(c.finger)
}
function sources(c,base){
 const a=c.input,bag=cache.get(c.finger)||{};
 let rows=[{id:'iris',title:'IRIS @IRIS_VERSION@ · расчёт',short:'IRIS',values:a,points:c.points,notes:[],type:'iris'}];
 if(base&&c.finger!==base.finger)rows.push({id:'past',title:'IRIS · до правки',short:'До',type:'before',values:base.input,points:base.points,notes:[]});
 const actions={};
 for(const id of enabled){
  const adapter=adapters[id],name=names[id],act=actions[id]={notes:[]},saved=bag[id]||{};
  function add(type,label,values,points,notes){
   const series={id,title:name+' · '+label,short:name+(type==='model'?' ≈':type==='cursor'?' · точки':''),values:flat(values),notes:notes||[],type,points};
   if(points?.length)series.stats=stats(c,points);
   rows.push(series)
  }
  if(a.simple)try{act.file=adapter.write(a);if(act.file?.notes)act.notes.push(...act.file.notes)}catch(e){act.notes.push(e.message)}
