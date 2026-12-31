// SPDX-License-Identifier: AGPL-3.0-only
// Independent study. Never put a finite link into the rigid pair project.
const TandemView47=(()=>{
 const T=k=>irisLanguage.term('tandem.'+k),n=(v,d=2)=>irisLanguage.number(v,d,true);
 const issue=e=>/^tandem\.(wire|enter|seat|edge|space|measure|rear|link|span|travel|scope)$/.test(e.message)?
   irisLanguage.term(e.message):T('invalid');
 function sheet(q,a,g){
   const {t,h,d,cut,diam,depth,y}=q,B=a.bore_mm,Tw=a.wall_mm,R=g.OD/2;
   const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
   const wood='#a07847',wall='#577188',ink='#183d52';
   let s=rect(0,0,d,h,wall)+rect(t,t,d-2*t,h-2*t,'#d7eafa')+
    rect(t,y-R,a.length_mm+Tw,2*R,wood)+rect(t,y-B/2,a.length_mm,B,'#8ae1cf')+
    rect(g.z,y-cut/2,Tw,cut,'#d7eafa')+rect(0,y-cut/2,t,cut,'#8ae1cf');
   // A conservative cylinder represents the unknown basket profile.
   for(const [x,id] of [[0,'h2'],[g.z,'h1']]){
     s+=rect(x,y-cut/2,depth,cut,'url(#motor47)');
     for(const k of [-1,1])s+=rect(x-q.flange,y+(k<0?-diam:cut)/2,q.flange,(diam-cut)/2,ink);
     s+='<path d="M'+x+' '+(y-cut/2)+' l'+(depth*.3)+' '+cut/2+' L'+x+' '+(y+cut/2)+'" fill="none" stroke="'+ink+'" stroke-width="3"/>'+
       rect(x+depth*.36,y-cut*.22,depth*.64,cut*.44,'#33576b')+
       '<text text-anchor="middle" x="'+(x+depth*.68)+'" y="'+(y+cut*.055)+'" fill="white" font-size="'+Math.min(depth*.21,cut*.16)+'">'+id+'</text>'
   }
   const lead=Math.max(54,d*.16);
   s+='<path stroke="#027769" stroke-width="4" fill="none" d="M0 '+y+'h-'+lead+'l14 -10m-14 10l14 10"/>';
   const font=Math.max(15,Math.max(h,d)*.045);
   const dim=(u,v,y)=>'<path d="M'+u+' '+(y-6)+'v12m0 -6H'+v+'m0 -6v12" stroke="'+ink+'" stroke-width="1.5"/>'+
    '<text text-anchor="middle" fill="'+ink+'" x="'+((u+v)/2)+'" y="'+(y-font*.43)+'" font-size="'+font+'">'+n(v-u)+'</text>';
   s+=dim(0,d,h+font*1.7)+dim(t,g.z,-font*.4);
   const svg='<svg id="section47" role="img" aria-label="'+T('view')+'" viewBox="'+(-lead-6)+' '+(-2*font)+' '+(d+lead+10)+' '+(h+4*font)+'">'+
     '<defs><pattern id="motor47" patternUnits="userSpaceOnUse" width="8" height="8"><path d="M0 8L8 0" stroke="#567886" opacity=".55"/></pattern></defs>'+s+'</svg>';
   const row=(k,values)=>'<div>'+T(k)+'<br><b>'+values.map(x=>n(x,3)).join(' / ')+'</b></div>';
   return '<b>'+T('view')+'</b>'+svg+'<small>'+T('legend')+'</small>'+
    '<details><summary>'+T('plan')+'</summary><svg id="front47" viewBox="-3 -3 '+(q.w+6)+' '+(h+6)+'">'+
    rect(0,0,q.w,h,'#e9f1f5')+rect(t,t,q.w-2*t,h-2*t,'white')+
    [R,B/2,diam/2,cut/2].map((r,i)=>'<circle cx="'+q.x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="'+(i<2?wood:ink)+'" stroke-dasharray="'+(i===3?'none':'6 4')+'" stroke-width="2"/>').join('')+
    '<path d="M'+(q.x-9)+' '+y+'h18m-9 -9v18" stroke="'+ink+'"/></svg></details>'+
    row('sizes',[g.OD,g.z,cut])+row('gaps',[g.rest,g.run,g.tail])+row('materials',[g.sleeve,g.ring])+
    '<div>'+T('ledger')+'<br><b>'+n(g.gross,4)+' − '+n(g.envelope,4)+' − ('+n(g.delta,4)+') = '+n(a.rear_L,4)+'</b></div><small>'+T('estimate')+' '+n(g.rearEstimate,4)+'. '+T('measured')+'</small>'
 }
 function chart(r){
   const rows=r.rows;
   function line(key,color,unit,top){
     const a=rows.map(x=>x[key]*(key==='spl_dB'?1:180/Math.PI));
     const lo=unit==='°'?-180:Math.floor(Math.min(...a)-1),hi=unit==='°'?180:Math.ceil(Math.max(...a)+1);
     const tick=(y,v)=>'<text x="1" y="'+y+'" fill="#284351" font-size="13">'+v+unit+'</text>';
     return tick(top+10,hi)+tick(top+70,lo)+'<rect x="64" y="'+top+'" width="424" height="70" fill="#ebf2f5"/>'+
       '<path d="'+a.map((v,i)=>(!i||unit==='°'&&Math.abs(v-a[i-1])>180?'M':'L')+(64+424*i/(a.length-1))+' '+(top+70*(hi-v)/(hi-lo))).join(' ')+'" stroke="'+color+'" stroke-width="2.2" fill="none"/>'
   }
   return '<b>'+T('plot')+'</b><svg viewBox="0 0 500 210" role="img" aria-label="'+T('plot')+'">'+
    line('spl_dB','#00736b',' dB',6)+line('pressurePhase_rad','#9b551a','°',94)+
    '<path id="mark47" stroke="#203844" stroke-dasharray="3 3" d="M0 4V165"/><g fill="#203844" font-size="14"><text x="64" y="188">10 Hz</text><text text-anchor="end" x="488" y="188">'+n(rows.at(-1).frequency_Hz)+' Hz</text></g></svg>'+
    '<label>'+T('frequency')+'<input id="point47" type="range" min="0" max="128" value="64"></label><div id="read47"></div>'
 }
 function launch(doc){
   if($('study47'))return;
   if(doc?.schema!==Tandem47.schema||doc.base?.format!=='iris.box-project'||Object.keys(doc).sort().join()!=='base,design,schema')throw Error();
   const q=Format20.migrate(doc.base);
   Tandem47.base(q);
   if(DW29.problem(q))throw Error();
   const inputs={length_mm:T('length'),bore_mm:T('bore'),wall_mm:T('wall'),projection_mm:T('projection'),
     clear_mm:T('clear'),link_L:T('small'),rear_L:T('main')};
   let design=doc.design,g=design?Tandem47.build(q,design):null,dirty=false,saved=JSON.stringify(design);
   const past=[],future=[],d=document.createElement('dialog');
   d.id='study47';d.setAttribute('translate','no');d.setAttribute('aria-labelledby','title47');
   const btn=(id,text)=>'<button type="button" id="'+id+'47">'+text+'</button>';
   d.innerHTML='<style>#study47{width:min(950px,96vw);max-width:96vw;max-height:94dvh;overflow:auto;border:0;border-radius:16px;background:#f4f8fb;color:#173549;padding:18px;font:14px/1.45 system-ui;box-sizing:border-box}'+
    '#study47::backdrop{background:#0a1a2ac4}#study47 .cols47{display:grid;grid-template-columns:1fr 1.25fr;gap:12px;margin:10px 0}'+
    '#study47 .card47{background:white;border-radius:12px;padding:12px;min-width:0}#study47 label,#study47 small{display:block;font:13px/1.4 system-ui;color:#365260;margin:6px 0}'+
    '#study47 input,#study47 select,#study47 button{box-sizing:border-box;min-height:34px;padding:6px 8px;border:1px solid #a3baca;border-radius:7px;color:#12384a;background:white;font:600 14px system-ui}'+
    '#study47 input,#study47 select{width:100%}#study47 button{cursor:pointer;margin:3px 4px 3px 0}#study47 button:disabled{opacity:.45}#study47 #apply47,#study47 #save47{background:#006e65;color:white}'+
    '#study47 svg{width:100%;display:block;max-height:285px}#error47{color:#a03513}#study47 [hidden]{display:none}@media(max-width:680px){#study47 .cols47{grid-template-columns:1fr}}</style>'+
    '<div style="display:flex;align-items:center;flex-wrap:wrap"><strong style="margin-right:auto;font-size:19px" id="title47">'+T('title')+'</strong>'+
    btn('undo',T('undo'))+btn('redo',T('redo'))+btn('exit',T('close'))+'</div>'+T('intro')+
    '<small>'+T('driver')+' · '+[q.w,q.h,q.d].map(v=>n(v)).join(' × ')+' · X '+n(q.x)+' / Y '+n(q.y)+' · Ø '+n(q.diam)+' · Xmax '+n(q.xmax)+' · t '+n(q.t)+' · G '+n(q.depth)+'</small>'+
    '<div class="cols47"><div class="card47"><small>'+T('hint')+'</small>'+
    Object.entries(inputs).map(([k,v])=>'<label>'+v+'<input type="text" inputmode="decimal" autocomplete="off" id="'+k+'47"></label>').join('')+
    '<label>'+T('wiring')+' · '+T('same')+'<select id="wire47"><option value="series">'+T('series')+'</option><option value="parallel">'+T('parallel')+'</option></select></label>'+
    btn('apply',T('apply'))+btn('reset',T('reset'))+'<div role="alert" id="error47"></div></div>'+
    '<div class="card47"><div id="drawing47"></div><div id="plot47"></div></div></div>'+
    btn('save',T('save'))+btn('response','SI · JSON')+'<small>'+T('conditions')+'<span id="limit47"></span></small>';
   document.body.append(d);
   const err=$('error47');
   function state(){
     $('undo47').disabled=dirty||!past.length;$('redo47').disabled=dirty||!future.length;
     $('save47').disabled=$('response47').disabled=dirty||!g;
     $('plot47').hidden=$('drawing47').hidden=dirty||!g;
     $('limit47').textContent=g&&!dirty?' · '+n(g.result.applicability.compact_Hz):''
   }
   function paint(){
     dirty=false;err.textContent='';
     for(const k in inputs)$(k+'47').value=design?String(design[k]):'';
     $('wire47').value=design?.wiring||'series';
     state();if(!g){err.textContent=T('measure');return}
     $('drawing47').innerHTML=sheet(q,design,g);
     $('plot47').innerHTML='<small>'+(design.wiring==='series'?'+ → h2+ / h2− → h1+ / h1− → −':'+ → h1+, h2+ / − → h1−, h2−')+'</small>'+chart(g.result);
     const point=$('point47');
     point.oninput=()=>{
       const i=point.valueAsNumber,r=g.result.rows[i],amp=a=>Math.hypot(...a);
       $('mark47').setAttribute('transform','translate('+(64+424*i/128)+' 0)');
       $('read47').innerHTML='<b>'+n(r.frequency_Hz)+' Hz · '+n(r.spl_dB)+' dB SPL · '+n(r.pressurePhase_rad*180/Math.PI)+'° · '+n(amp(r.impedance_ohm))+' Ω</b><br>'+
        T('motion')+' · '+r.heads.map(h=>h.id+' '+n(h.displacementPeak_m*1000,4)).join(' / ')+'<br>'+
        T('pressure')+' · '+r.chambers.map(c=>n(amp(c.pressure_Pa),4)).join(' / ')
     };
     point.oninput()
   }
   d.oninput=e=>{
     if(e.target.id==='point47')return;
     if(['length_mm47','bore_mm47','wall_mm47'].includes(e.target.id))
       $('link_L47').value=$('rear_L47').value='';
     dirty=true;state();err.textContent=T('pending')
   };
   $('apply47').onclick=()=>{
     const a={wiring:$('wire47').value};
     for(const k in inputs){
       const v=$(k+'47').value.trim().replace(',','.');
       a[k]=/^\d+(?:\.\d+)?$/.test(v)?Number(v):null
     }
     try{
       const next=Tandem47.build(q,a);
       if(JSON.stringify(a)!==JSON.stringify(design)){past.push(design);future.length=0}
       design=a;g=next;paint()
     }catch(e){err.textContent=issue(e)}
   };
   function move(from,to){
     if(!dirty&&from.length){to.push(design);design=from.pop();g=design?Tandem47.build(q,design):null;paint()}
   }
   $('undo47').onclick=()=>move(past,future);$('redo47').onclick=()=>move(future,past);
   $('reset47').onclick=paint;
   const send=(file,v)=>download('IRIS-tandem-'+file+'.json',JSON.stringify(v),'application/json');
   $('save47').onclick=()=>{send('study',{...doc,design});saved=JSON.stringify(design)};
   $('response47').onclick=()=>send('response',g.result);
   function close(){if(dirty||saved!==JSON.stringify(design)){if(!confirm(T('confirm')))return}d.close()}
   d.onkeydown=e=>e.stopPropagation();
   d.oncancel=e=>{e.preventDefault();close()};
   $('exit47').onclick=close;d.onclose=()=>d.remove();
   try{paint();d.showModal()}catch(e){d.remove();throw e}
 }
 function open(doc,fresh=false){
   try{if(!fresh&&!doc.design)throw Error();launch(doc)}catch(e){modal(T('title'),'<p translate="no" role="alert">'+(e.message==='wall.scope'?T('scope'):issue(e))+'</p>')}
 }
 function bind(){
   if(!SealedProject.accepts(p)||!$('pane10_size'))return;
   $('pane10_size').insertAdjacentHTML('beforeend','<button type="button" class="outline full" id="inner47" translate="no" aria-haspopup="dialog" data-term28="tandem.title">'+T('title')+'</button>');
   $('inner47').onclick=()=>open({schema:Tandem47.schema,base:Format20.project(structuredClone(p)),design:null},true)
 }
 return {open,bind}
})();
