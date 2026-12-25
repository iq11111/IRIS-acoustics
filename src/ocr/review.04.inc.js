 const active=()=>host.isConnected&&dialog.open;
 let job=null,last=null;
 function stop(){
  if(!job)return;
  job.stop=true;clearTimeout(job.timer);job.worker?.terminate();job=null
 }
 function leave(){if(active())return;stop();dialog.removeEventListener('paste',paste);dialog.removeEventListener('close',leave)}
