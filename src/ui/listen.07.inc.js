 root.ondragover=e=>{e.preventDefault();e.stopPropagation()};
 root.ondrop=e=>{e.preventDefault();e.stopPropagation();load(e.dataTransfer?.files?.[0])};
 el('remove').onclick=()=>{stopJob();engine.destroy();engine=new AudioDSP19();wire();title='';held={};mode='live';blind=null;updateMusic19(true);transport()};
 async function save(full){
  if(exporting||blind||!ready)return;
  const label=clip.title,original=engine;exporting=true;transport();note('Обрабатываем '+label+'…');
  try{
   const a=full?0:+el('from').value,b=full?engine.duration:+el('to').value,blob=await original.wav(a,b);
   download('IRIS @IRIS_VERSION@ · '+label+'.wav',blob,'audio/wav');
   note('WAV · '+label+' · '+n18(b-a,2)+' с. Снижение пиков защитой до '+n18(original.exportReductionDb)+' дБ.')
  }catch(e){note(e.message,true)}finally{exporting=false;transport()}
 }
 el('wav').onclick=()=>save(false);el('full').onclick=()=>save(true);
 window.addEventListener('pagehide',e=>{cancel29();stopJob();if(e.persisted)engine.pause();else engine.destroy()});transport()
}

// An MCP editor tab is explicitly opened by iris_open_editor. A file://
// session never discovers, scans for or connects to an agent.
