// Drafts contain wizard inputs only. Opening one never replaces or calculates the active project.
const WizardDraftR8=(()=>{
 const schema='iris.wizard-draft/1',maxBytes=4000000;
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const formats={kind:['','sealed','vented','pi25','qw','horn','bh','bp4','bp6'],pair:['single','face','back','tandem'],wire:['series','parallel'],port:['tube','floor','elbow','slot']};
 const profileKeys=Object.freeze(['d1','d2','d3','h1','h2','h3','outer','curve']);
 // A sketch only preserves the entered text. No solver consumes this record.
 function profileSketch(raw){
  if(!record(raw)||!profileKeys.some(k=>Object.hasOwn(raw,k))||Object.entries(raw).some(([k,v])=>
   k==='piston'?!['flat','dome'].includes(v):!profileKeys.includes(k)||typeof v!=='string'||!v.trim()||v.length>500))
   throw Error('Некорректные записи эскиза профиля. / Invalid profile sketch measurements.');
  return {...raw}
 }
 function checkProfileUse(q,kind){
  if(!q.profileSketchR10)return;
  // The displayed alignment alone can hide an isobaric pair inside a folded line.
  if(q.horn||q.isobaric==='parallel'||q.isobaric==='series'||['horn','isoSealed','isoVented'].includes(kind))
   throw Error('Сначала задайте применимый профиль головки. Сохранённый эскиз нельзя использовать для объёма камеры рупора или пары.')
 }
 function read(doc){
  const invalid=()=>{throw Error('Неверный формат черновика мастера.')};
  if(doc?.schema!==schema||!Number.isInteger(doc.step)||doc.step<0||doc.step>3)invalid();
  if(Object.keys(doc).some(k=>!['schema','step','state'].includes(k)))invalid();
  const s=doc.state;
  if(!record(s)||!record(s.v)||typeof s.origin!=='string'||typeof s.watts!=='boolean')invalid();
  for(const [k,allowed] of Object.entries(formats))if(!allowed.includes(s[k]))invalid();
  const known=['v',...Object.keys(formats),'origin','watts','raw','tsData','dims','profile','coil14','passport','qualityR8',
   'signalEdited','kindExplicit','planOnly','piExample','omitProfileR10','profilePistonR10','mount','mountEst','mountRef','surround','coneMaterial','magMaterial','coreOnly','tsIssue'];
  if(Object.keys(s).some(k=>!known.includes(k)))invalid();
  for(const value of Object.values(s.v))if(typeof value!=='string'||value.length>500)invalid();
  for(const k of ['signalEdited','kindExplicit','planOnly','piExample','omitProfileR10','coreOnly'])if(k in s&&typeof s[k]!=='boolean')invalid();
  for(const k of ['mount','mountEst','surround','coneMaterial','magMaterial','tsIssue'])if(s[k]!=null&&typeof s[k]!=='string')invalid();
  for(const k of ['raw','tsData','dims','profile','coil14','passport','qualityR8'])if(s[k]!=null&&!record(s[k]))invalid();
  if(s.qualityR8&&Object.entries(s.qualityR8).some(([k,v])=>!['qts','qes','qms'].includes(k)||typeof v!=='boolean'))invalid();
  if(s.profilePistonR10!=null&&!['flat','dome'].includes(s.profilePistonR10))invalid();
  if(s.mount!=null&&!['front','rear','flush'].includes(s.mount))invalid();
  if(s.mountRef!=null&&!Number.isFinite(s.mountRef))invalid();
  let remaining=50000;
  function inspect(value,depth){
   if(--remaining<0||depth>24||typeof value==='number'&&!Number.isFinite(value))invalid();
   if(typeof value==='string'&&value.length>65536)invalid();
   if(value&&typeof value==='object')for(const [k,v] of Object.entries(value)){
    if(['__proto__','constructor','prototype'].includes(k))invalid();
    inspect(v,depth+1)
   }
  }
  inspect(s,0);
  return {step:doc.step,state:structuredClone(s)}
 }
 return Object.freeze({schema,maxBytes,read,profileKeys,profileSketch,checkProfileUse})
})();
if(typeof module==='object'&&module.exports)module.exports=WizardDraftR8;
