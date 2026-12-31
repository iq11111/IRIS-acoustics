// SPDX-License-Identifier: AGPL-3.0-only
// Detached straight QW. Project T/S and signal, ideal exterior motor with
// flush membrane. No enclosure or mount is converted into another type.
const LinearStudy51=(()=>{
 'use strict';
 const schema='iris.straight-qw-study/1',keys=['L','x','D','A','B'];
 const check=(b,k)=>{if(!b)throw Object.assign(RangeError(k),{reason:k})};
 const T=k=>irisLanguage.term('linear.'+k);
 function drive(q){
   check(q.fold==='qw'&&!q.horn&&!q.vent&&!q.bp22&&!q.twin21&&!q.shape29&&!q.activePR25&&!q.ortho27&&
     !q.source13&&!q.contour29&&q.isobaric==='single'&&q.mount==='front'&&!q.foam20&&
     ['1','none','0'].includes(String(q.fill))&&q.diam>q.cut&&q.cut>0&&q.sd>0&&q.loss>=0&&
     q.volts>0&&q.dist>0&&q.diam>=Math.sqrt(400*q.sd/Math.PI),'scope');
   const s=ProjectBasisSI.toSI(q,WaveguideSI.schema,'guide');
   const alpha=q.loss*Math.log(10)/20;
   return {air:s.air,diam_mm:q.diam,distance_m:q.dist,
     driver:{...s.driver,polarity:1,massConvention:'Mms-2piston',normal:[0,0,-1],xmax_m:q.xmax>0?q.xmax/1000:null},
     loss:alpha?{kind:'one-way-sqrt',alpha100_Np_m:alpha}:{kind:'lossless'},
     source:{kind:'voltage',...s.source,phase_rad:0}}
 }
 function model(s,v){
   check(v&&Object.keys(v).length===5&&keys.every(k=>Number.isFinite(v[k])),'invalid');
   const {L,x,D,A,B}=v,H0=100*A/D,H1=100*B/D;
   check(A>0&&B>0&&Math.max(A,B)<=3*Math.min(A,B),'area');
   check(L>=1200&&L<=2400&&D>=80&&D<=250&&Math.min(H0,H1)>=60&&
     Math.max(H0,H1)<=550&&Math.abs(H1-H0)<=.24*L,'size');
   // Both sloping boundaries are straight lines in the baffle plane.
   const slope=(H1-H0)/(2*L),half=H0/2+x*slope,r=s.diam_mm/2;
   check(Math.min(x,L-x,half/Math.hypot(1,slope),(H0+H1)/4)>=r+5,'seat');
   const c=s.air.c_m_s,F=250*c/L,cutoff=500*c/Math.max(D,H0,H1);
   check(3.5*F<.8*cutoff,'band');
   return {H0,H1,volume_L:L*(A+B)/20000,cutoff,F,
     grid:Array.from({length:73},(_,i)=>F*(12+i)/24)}
 }
 function input(s,v,n){
   const {L,x,D,A,B}=v,{H0,H1,grid}=model(s,v);
   check(Number.isInteger(n)&&n>=0&&n<=1023&&n%24===0&&(n>0||A===B),'invalid');
   // Trapezoidal quadrature in x. End cells have half a step. Exact S(0),
   // S(L) and volume for a linear area law. No synthetic mouth extension.
   const z=D/2000,l=L/1000,dx=s.distance_m/Math.SQRT2;
   // Refine either side separately so the source is always a sample
   // station. The two half cells at the tap share its section and merge.
   const split=n/24*Math.max(1,Math.min(23,Math.round(24*x/L)));
   const station=j=>!n?0:j<=split?x*j/split:x+(L-x)*(j-split)/(n-split);
   const segments=Array.from({length:n+1},(_,j)=>{
     const u=station(j),h=j===n?H1:H0+(H1-H0)*u/L;
     return {end_m:[j===n?l:(u+station(j+1))/2000,0,z],
       section:{kind:'rect',height_m:h/1000,width_m:D/1000}}
   });
   return {schema:WaveguideSI.schema,model:WaveguideSI.model,closed:'rigid',
     air:s.air,source:s.source,loss:s.loss,profile:false,
     driver:{...s.driver,centre_m:[x/1000,0,0]},
     geometry:{origin_m:[0,0,z],segments,tap_m:x/1000,cabinet:null},
     end:{kind:'baffled-disk'},listener:{position_m:[l+dx,0,-dx],referenceDistance_m:s.distance_m,
       quadrature:'edge-refined-gl6'},frequencies_Hz:grid}
 }
 const values=a=>[a.field.spl_dB,Math.hypot(...a.electrical.impedance_ohm),
   a.cone.displacementPeak_m*1000,a.field.pressurePhase_rad===null?NaN:a.field.pressurePhase_rad*180/Math.PI];
 function compare(s,v){
   const profile=model(s,v),avg=(v.A+v.B)/2;
   function run(v,n){
     const i=input(s,v,n),result=WaveguideSI.solve(i);
     check(result.rows.every(r=>r.status==='ok'&&r.planeWave&&r.response&&values(r.response).every(Number.isFinite)),'band');
     check(Math.abs(result.geometry.airOnAxis_m3*1000-profile.volume_L)<1e-8,'invalid');
     return {input:i,result}
   }
   const uniform=run({...v,A:avg,B:avg},0),linear=v.A===v.B?uniform:run(v,384);
   const coarse=v.A===v.B?uniform:run(v,192);
   const delta=linear.result.rows.reduce((m,row,j)=>{
     const a=values(row.response),b=values(coarse.result.rows[j].response);
     return Math.max(m,Math.abs(a[0]-b[0]))
   },0);
   check(delta<=.02,'mesh');
   return {schema,drive:s,params:v,profile,uniform,linear,meshDelta_dB:delta}
 }
 function open(){
   let s;
   try{s=drive(working(structuredClone(p)))}catch{notify(T('scope'));return}
   const en=document.documentElement.lang==='en',fmt=(x,n=2)=>x.toFixed(n).replace('.',en?'.':',');
   const R=k=>irisLanguage.term('rog.'+k),units=['SPL, dB','|Z|, Ω',R('motion'),R('angle')];
   const d=document.createElement('dialog');
   d.id='study51';d.setAttribute('translate','no');d.setAttribute('aria-labelledby','title51');
   const labels=['L','x','D','S₀','S₁'];
   d.innerHTML=`<style>
    #study51{box-sizing:border-box;width:min(840px,96vw);max-height:94dvh;overflow:auto;background:#f5f9fc;color:#1b394b;border:none;border-radius:14px;padding:15px;font:14px/1.4 system-ui}
    #study51::backdrop{background:#172938aa}
    #study51 p{font:14px/1.4 system-ui;margin:6px 0;color:inherit}
    #study51 input,#study51 button,#study51 select{background:white;color:#204459;font:600 14px system-ui;border:1px solid #b3c6d2;border-radius:7px;min-height:32px;margin:3px;padding:4px 8px;width:auto}
    #study51 input[type=text]{width:80px}#study51 .primary{color:white;background:#05736e}
    #study51 button:disabled{opacity:.48}#study51 svg{display:block;width:100%;background:white}
    #study51 #probe51{width:98%}#plot51{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    #err51{color:#962e08}#read51{font-variant-numeric:tabular-nums}
    @media(max-width:650px){#plot51{display:block}}
   </style>
   <button id="close51" style="float:right">${R('close')}</button><strong id="title51" style="font-size:18px">${T('open')}</strong>
   <p>${T('source')}</p><p>${T('dims')}</p>
   ${keys.map((k,i)=>'<label>'+labels[i]+'<input type="text" inputmode="decimal" id="line51'+k+'"></label>').join('')}
   <div><button id="calc51" class="primary">${T('calc')}</button><button id="swap51">${T('swap')}</button>
   <button id="undo51">${R('undo')}</button><button id="redo51">${R('redo')}</button></div>
   <div role="alert" id="err51"></div><div id="out51" hidden>
   <div id="dim51"></div><div id="shape51"></div>
   <select id="metric51" aria-label="Y">${units.map(u=>'<option>'+u+'</option>').join('')}</select> <b id="hz51"></b>
   <div id="graph51"></div><input id="probe51" type="range" min="0" max="72" value="12" aria-label="${R('hz')}">
   <div id="plot51"><div id="flat51"></div><div id="vary51"></div></div><p id="limit51"></p></div>
   <button id="save51" disabled>${T('save')}</button><button id="open51">${T('load')}</button><input type="file" accept=".json" id="file51" hidden>
   <p>${T('note')}</p>`;
   document.body.append(d);
   const by=k=>d.querySelector('#'+k+'51'),field=k=>d.querySelector('#line51'+k);
   const history=[],probe=by('probe'),metric=by('metric'),warn=by('err');
   let pos=-1,active;
   const colors=['#21518b','#ac4313'];
   function graph(){
     const {profile:{grid},uniform,linear}=active;
     const j=metric.selectedIndex,i=probe.valueAsNumber;
     const series=[uniform,linear].map(c=>c.result.rows.map(r=>values(r.response)));
     const all=series.flat().map(a=>a[j]),lo=Math.min(...all),hi=Math.max(lo+1e-6,...all);
     const X=k=>76+622*k/72,Y=v=>12+115*(hi-v)/(hi-lo);
     const text=(x,y,v)=>'<text fill="#214158" font-size="14" text-anchor="end" x="'+x+'" y="'+y+'">'+fmt(v)+'</text>';
     by('graph').innerHTML='<svg viewBox="0 0 740 157">'+[lo,(lo+hi)/2,hi].map(v=>text(70,Y(v)+4,v)).join('')+
       [0,12,24,36,48,60,72].map(k=>text(X(k)+22,150,grid[k])).join('')+
       series.map((a,n)=>'<path stroke="'+colors[n]+'" stroke-width="2.2" fill="none" d="'+a.map((v,k)=>
         (!k||j===3&&Math.abs(v[j]-a[k-1][j])>180?'M':'L')+X(k)+' '+Y(v[j])).join('')+'"/>').join('')+
       '<path stroke="#344e60" stroke-dasharray="3 3" d="M'+X(i)+' 8v124"/></svg>';
     by('hz').textContent=fmt(grid[i],3)+' '+R('hz');
     [T('flat'),T('vary')].forEach((name,n)=>{
       by(n?'vary':'flat').innerHTML='<b style="color:'+colors[n]+'">'+name+'</b><br>'+units.map((u,k)=>u+' '+fmt(series[n][i][k],3)).join(' · ')
     })
   }
   function render(){
     const {params:{L,x,A,B,D},profile:{H0,H1,volume_L,F},meshDelta_dB}=active;
     const h=Math.max(H0,H1),avg=(H0+H1)/2;
     const peak=Math.max(...[active.uniform,active.linear].flatMap(c=>c.result.rows.map(a=>a.response.cone.displacementPeak_m)));
     const limit=s.driver.xmax_m;
     const travel=limit&&peak>limit?'<b style="color:#963307">'+T('travel')+' '+fmt(1000*peak)+' / '+fmt(1000*limit)+' '+R('unit')+'</b>':'';
     by('dim').innerHTML='<p>H₀ → H₁ = '+fmt(H0)+' → '+fmt(H1)+' '+R('unit')+' · Smin = '+fmt(Math.min(A,B))+
       ' / S̄ = '+fmt((A+B)/2)+(en?' cm²':' см²')+' · V = '+fmt(volume_L,3)+(en?' L':' л')+
       ' · ¼ / ¾ = '+fmt(F)+' / '+fmt(3*F)+' '+R('hz')+' · '+fmt(s.distance_m)+(en?' m':' м')+' · '+fmt(s.source.voltage_Vrms)+' V RMS</p>'+travel;
     by('shape').innerHTML=`<svg style="max-height:155px" viewBox="-10 ${-h/2-10} ${L+20} ${h+20}" role="img" aria-label="${T('dims')}">
       <path d="M${L} ${-H1/2}L0 ${-H0/2}V${H0/2}L${L} ${H1/2}" stroke="${colors[1]}" stroke-width="5" fill="#fff2e9"/>
       <path d="M0 ${-avg/2}H${L}M0 ${avg/2}H${L}" stroke="${colors[0]}" stroke-width="5" stroke-dasharray="17 9"/>
       <circle cx="${x}" cy="0" r="${s.diam_mm/2}" fill="#cae6e2" stroke="#07635e" stroke-width="4"/>
       <path d="M0 0H${L}m-25 -15l25 15 -25 15M${x} -16v32" fill="none" stroke="#07635e" stroke-width="4"/></svg>`;
     by('limit').textContent=A===B?T('same'):T('approx')+' · '+fmt(meshDelta_dB,6)+' dB';
     graph()
   }
   function controls(){
     by('undo').disabled=active?pos<=0:pos<0;by('redo').disabled=pos>=history.length-1;
     by('save').disabled=!active;by('out').hidden=!active
   }
   function show(v,index=null){
     try{
       const next=compare(s,v);
       active=next;
       if(index!==null)pos=index;
       else if(!history[pos]||keys.some(k=>history[pos][k]!==v[k])){history.splice(pos+1,Infinity,v);pos++}
       for(const k of keys)field(k).value=String(v[k]).replace('.',en?'.':',');
       warn.textContent='';render()
     }catch(e){
       active=null;
       warn.textContent=({area:T('area'),size:T('size'),seat:T('seat'),band:T('band'),mesh:T('mesh')})[e.reason]||T('invalid')
     }
     controls()
   }
   function read(){
     return Object.fromEntries(keys.map(k=>{
       const v=field(k).value.trim().replace(',','.');
       return [k,/^-?\d+(?:\.\d+)?$/.test(v)?Number(v):NaN]
     }))
   }
   for(const k of keys)field(k).oninput=()=>{active=null;warn.textContent='';controls()};
   by('calc').onclick=()=>show(read());
   by('swap').onclick=()=>{
     const v=read();[field('A').value,field('B').value]=[field('B').value,field('A').value];
     show({...v,A:v.B,B:v.A})
   };
   by('undo').onclick=()=>{const j=active?pos-1:pos;show(history[j],j)};
   by('redo').onclick=()=>show(history[pos+1],pos+1);
   metric.onchange=probe.oninput=graph;
   by('save').onclick=()=>download('IRIS-linear-qw.json',JSON.stringify(active),'application/json');
   by('open').onclick=()=>by('file').click();
   by('file').onchange=async e=>{
     const f=e.target.files[0];e.target.value='';if(!f)return;
     try{
       if(f.size>4e6)throw RangeError();
       const data=JSON.parse(await f.text());
       if(!d.open)return;
       if(data.schema!==schema||JSON.stringify(data.drive)!==JSON.stringify(s))throw RangeError();
       model(s,data.params);show(data.params)
     }catch{warn.textContent=T('wrong')}
   };
   d.onkeydown=e=>{
     e.stopPropagation();
     if(e.key==='Enter'&&e.target.type==='text')by('calc').click();
     if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
       e.preventDefault();by(e.shiftKey?'redo':'undo').click()
     }
   };
   by('close').onclick=()=>d.close();d.onclose=()=>d.remove();
   const start={L:1715,x:570,D:180,A:648,B:972};
   for(const k of keys)field(k).value=start[k];
   show(start);d.showModal()
 }
 function sync(){if($('linear51'))$('linear51').textContent=T('open')}
 function bind(){
   $('pane10_line').insertAdjacentHTML('beforeend','<button id="linear51" type="button" class="outline full" translate="no"></button>');
   $('linear51').onclick=open;sync()
 }
 return {bind,sync,drive,input,model,compare}
})();
