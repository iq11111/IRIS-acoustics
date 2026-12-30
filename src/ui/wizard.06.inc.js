   q('More').onclick=()=>{
    const draft=input(false);
    openMeter(draft,r=>{
     $('dialog').close();if(!r)return;
     state.qualityR8={};state.coreOnly=false;state.tsIssue='';state.coil14=r.coil14;state.v.xmax=r.xmax?String(r.xmax).replace('.',','):'';state.tsData=r.tsData;state.raw={...r.tsData.raw};state.origin='Ввод T/S · сверьте источник';state.v.name=r.name;if(!state.kindExplicit)state.kind='';state.v.qts=r.tsData.raw.qts!=null?String(r.tsData.raw.qts).replace('.',','):'';
     for(const k of TsBench.core)state.v[k]=String(r[k]).replace('.',',');go(0)
    },state.tsData?null:rawTS(),(raw,xmax,coil,name)=>{
     $('dialog').close();
     state.qualityR8={};state.tsData=null;state.raw=raw;state.v.name=name;if(!state.kindExplicit)state.kind='';state.tsIssue='';
     state.v.xmax=String(xmax).replace('.',',');state.coil14=coil;
     for(const k of tKeys)if(k in TsBench.fields)state.v[k]=String(raw[k]??'').replace('.',',');
     go(0);check29()
    })
   }
  }else if(step===1){
   allw('[data-kind]').forEach(b=>b.onclick=()=>{
    const key=b.dataset.kind;state.kindExplicit=true;if(key!=='pi25')delete state.piExample;
    if(key==='isobaric'){
     if(!paired())state.pair='face';
     if(!['sealed','vented'].includes(state.kind))state.kind='sealed'
    }else{state.kind=key;state.pair='single'}
    clearWarn();allw('[data-kind]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))
   })
  }else if(step===2){
   pairPanel();
   q('OmitProfile').onchange=()=>{
    state.omitProfileR10=q('OmitProfile').checked;clearWarn();figure()
   };
   figure();q('AG').disabled=physicsIssues().length>0;q('AG').onclick=()=>{
    try{
     const source=input(true,true);
     openDimensions(source,r=>{$('dialog').close();if(!r)return;measures(r);state.mountRef=r.refVolume;go(2)},state.profilePistonR10)
    }catch(e){warn([e.message])}
   }
  }else{
   if(q('Port'))q('Port').onchange=()=>{state.port=q('Port').value;calculate()};
   if(q('Auto'))q('Auto').onclick=()=>{for(const k of (state.kind==='vented'?Object.keys(ventGoals):[state.kind==='sealed'?'vb':'target']))delete state.v[k];go(3)};
   q('Calc').onclick=calculate;calculate()
  }
 }
 document.body.appendChild(dlg);dlg.addEventListener('keydown',e=>e.stopPropagation());
 dlg.addEventListener('click',e=>{
  if(!e.target.closest('#iwLang29'))return;
  if(step===0)signal();
  if(step===2){clearWarn();figure()}
  if(step===3&&hasProfile()&&!proposed&&!lock)calculate()
 });
