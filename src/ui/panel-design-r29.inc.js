// SPDX-License-Identifier: AGPL-3.0-only
// A self-contained design document. Nothing in the single-thickness CAD
// pipeline can consume it or silently export the original panels as this design.
const PanelDesign29=(()=>{
 'use strict';
 const S=WallShellR29,L=k=>irisLanguage.term('wall.'+k);
 const N=(n,d=2)=>irisLanguage.number(n,d,true),mm=x=>N(x*1000);
 const message=e=>/^wall\.(invalid|range|scope|fit|deep|tube|density|edge|space|overlap|alignment|pending)$/.test(e.message)?irisLanguage.term(e.message):L('invalid');
 const tint=['#6197ae','#6197ae','#90c2ca','#90c2ca','#25878b','#25878b'];
 function view(g,selected,flip){
   const right=flip?-1:1, up=flip?-1:1;
   const project=([x,y,z])=>[right*(.866*x+.5*z),.94*y+up*right*(.171*x-.296*z)];
   const point=a=>project(a).map(v=>v*1000).join(',');
   const corners=[...Array(8)].map((_,i)=>project(g.lo.map((v,j)=>i&(1<<j)?g.hi[j]:v)));
   // Include the actual flange extremities in the viewport too.
   if(!flip){
     const [x,y,z]=g.seat.center;
     for(const dx of [-1,1])for(const dy of [-1,1])
       corners.push(project([x+dx*g.seat.rim,y+dy*g.seat.rim,z-g.seat.flange]))
   }
   const bounds=[0,1].map(i=>corners.map(p=>p[i]*1000));
   const box=[...bounds.map(a=>Math.min(...a)-8),...bounds.map(a=>Math.max(...a)-Math.min(...a)+16)];
   let body='';
   // Partition each visible external plane by actual slab ownership.
   for(const [axis,high] of [[0,!flip],[1,flip],[2,flip]]){
     for(const [i,f] of S.faces.entries()){
       const {min,max}=g.boards[f];
       if((high?max:min)[axis]!== (high?g.hi:g.lo)[axis])continue;
       const corners=[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>{
         const v=min.slice();v[axis]=(high?max:min)[axis];
         if(a)v[(axis+1)%3]=max[(axis+1)%3];
         if(b)v[(axis+2)%3]=max[(axis+2)%3];
         return point(v)
       });
       body+='<polygon data-face="'+f+'" points="'+corners.join(' ')+'" fill="'+(selected===f?'#e69737':tint[i])+'"><title>'+L(f)+'</title></polygon>'
     }
   }
   if(g.port&&flip===['left','bottom','back'].includes(g.port.face)){
     const {mouth,r,R,axes,face}=g.port;
     const basis=axes.flatMap(i=>project([0,1,2].map(j=>Number(j===i))));
     body+='<g data-face="'+face+'" data-outlet="true" transform="matrix('+basis.join(' ')+' '+point(mouth)+')">'+
       '<circle r="'+1000*R+'" fill="#e9e8de"/><circle r="'+1000*r+'" fill="#142433"/></g>'
   }
   if(!flip){
     const {center:[x,y,z],bore,rim}=g.seat;
     // Extrude the ring and flange toward the viewer. The orthographic
     // silhouette of a cylindrical side is the sweep of its visible arc.
     function sleeve(from,to,fill){
       if(from-to<1e-12)return '';
       const edge=(a,h)=>point([x+rim*Math.cos(a),y+rim*Math.sin(a),h]);
       const a0=Math.atan2(-.342,.47)-Math.PI/2;
       const arc=Array.from({length:49},(_,i)=>a0+Math.PI*i/48);
       return '<polygon data-face="front" points="'+[...arc.map(a=>edge(a,from)),...arc.reverse().map(a=>edge(a,to))].join(' ')+'" fill="'+fill+'" stroke="none"/>'
     }
     body+=sleeve(-g.wall.front,z,'#8863b0')+sleeve(Math.min(-g.wall.front,z),z-g.seat.flange,'#12202d');
     // The dashed line is the bore on the seat datum, not the flange edge.
     body+='<g data-face="front" transform="matrix(.866 .171 0 .94 '+point([x,y,z-g.seat.flange])+')">'+
       '<circle r="'+rim*1000+'" fill="#163447"/><circle r="'+bore*1000+'" fill="#35576b" stroke="white" stroke-dasharray="4 3"/>'+
       '<circle r="'+bore*340+'" fill="#193544"/></g>'
   }
   return '<svg viewBox="'+box.join(' ')+'" style="display:block;width:100%;height:210px;cursor:pointer" stroke="#172e42" stroke-width="1.5">'+body+'</svg>'
 }
 function section(g,f){
   // Cut through the tube axis. Depth runs right, X (plan) or Y (elevation)
   // runs down. For a sealed design retain the section through the driver.
   const p=g.port,k=p?.axis===1?1:0;
   const {center,rim,bore,ring,rebate,flange}=g.seat;
   const x=center[k],z=center[2],offset=p?p.inner[1-k]-center[1-k]:0;
   const chord=r=>offset===0?r:Math.sqrt(Math.max(0,r*r-offset*offset));
   const R=chord(rim),r=chord(bore),left=Math.min(z-flange,g.lo[2]);
   const rect=(a,b,c,d,fill)=>c>a&&d>b?'<rect x="'+a*1000+'" y="'+b*1000+'" width="'+(c-a)*1000+'" height="'+(d-b)*1000+'" fill="'+fill+'"/>':'';
   // Split the actual hosting board around the through hole. On the front
   // the same split applies to the material remaining outside the flange.
   function card(id,a,b,c,d){
     const color=id===f?'#e69737':tint[S.faces.indexOf(id)];
     if(p?.face!==id)return rect(a,b,c,d,color);
     if(p.axis===2)return rect(a,b,c,Math.min(d,p.inner[k]-p.R),color)+
       rect(a,Math.max(b,p.inner[k]+p.R),c,d,color);
     return rect(a,b,p.inner[2]-p.R,d,color)+rect(p.inner[2]+p.R,b,c,d,color)
   }
   let body='';
   for(const id of [S.faces[2*k],S.faces[2*k+1],'back']){
     const {min,max}=g.boards[id];body+=card(id,min[2],min[k],max[2],max[k])
   }
   const start=-g.wall.front;
   body+=card('front',start,g.lo[k],0,x-R)+card('front',start,x+R,0,g.hi[k]);
   for(const [a,b] of [[x-R,x-r],[x+r,x+R]]){
     body+=card('front',start+rebate,a,0,b)+rect(z,a,z+ring,b,'#8863b0')+rect(z-flange,a,z,b,'#18344b')
   }
   if(p){
     const from=Math.min(p.inner[p.axis],p.mouth[p.axis]),to=from+p.length;
     const mid=p.inner[p.axis===2?k:2];
     body+='<g data-sleeve="'+p.face+'">';
     for(const [a,b] of [[mid-p.R,mid-p.r],[mid+p.r,mid+p.R]])
       body+=p.axis===2?rect(from,a,to,b,'#50b6b0'):rect(a,from,b,to,'#50b6b0');
     body+='</g>'
   }
   const axis=p&&p.axis!==2?'M'+p.inner[2]*1000+' '+g.lo[k]*1000+'V'+g.hi[k]*1000:
     'M'+left*1000+' '+(p?p.inner[k]:x)*1000+'H'+g.hi[2]*1000;
   return '<svg style="width:100%;height:142px;display:block" stroke="#173042" stroke-width=".9" viewBox="'+
     [left*1000-4,g.lo[k]*1000-4,(g.hi[2]-left)*1000+8,g.outer[k]*1000+8].join(' ')+'">'+body+
     '<path d="'+axis+'" stroke="#8095ab" stroke-dasharray="6 5"/></svg>'
 }
 // Geometry, mass and the plate reference are derived only on refresh.
 function response30(g,face,raw,illustrate){
   const T=k=>irisLanguage.term('plate.'+k);
   const r=PanelResponseR30.evaluate(g,face,raw,{support:'SSSS',illustrate});
   const unit=irisLanguage.term('unit.mm'),kg=T('kg');
   const value=(x,d=3)=>x>0&&x<10**(-d)?N(x/10**Math.floor(Math.log10(x)),3)+'e'+Math.floor(Math.log10(x)):N(x,d);
   const cell=(k,x,u,ref)=>'<div><small>'+T(k)+'</small><b data-result30="'+k+'">'+value(x)+' '+u+'</b>'+
     (ref>0&&x!==ref?' <span>×'+value(x/ref,4)+'</span>':'')+'</div>';
   const title='<b>'+T('heading')+' · '+L(face)+'</b>';
   let html=title;
   if(r.rho_kg_m3>0){
     html+=' <small>ρ '+N(r.rho_kg_m3,5)+' '+T('density')+
       (r.E_Pa?' · E '+N(r.E_Pa/1e9,6)+' '+T('gpa')+' · ν '+N(r.nu,6):'')+'</small>'+
       '<div class="cells30">'+cell('plate',r.panel_kg,kg)+cell('shell',r.shell_kg,kg)+
       (r.ring_kg>0?cell('ring',r.ring_kg,kg):r.rebateRemoved_kg>0?cell('rebate',r.rebateRemoved_kg,kg):'')+
       '</div><small>'+T('massNote')+'</small>'+(g.port?'<small>'+L('stocknote')+'</small>':'')
   }
   if(r.E_Pa){
     html+='<div class="span30">'+T('span')+' '+mm(r.a_m)+' × '+mm(r.b_m)+' '+unit+' · t '+mm(r.t_m)+' '+unit+'</div>';
     if(r.conditional)html+='<small>'+T('conditional')+'</small><button type="button" id="assume30" aria-pressed="'+illustrate+'">'+
       (illustrate?T('stop'):T('assume'))+'</button>';
     if(r.D_Nm){
       const ref=r.reference;
       html+='<div class="cells30">'+cell('d',r.D_Nm,T('nm'),ref?.D_Nm)+
         (r.f11_Hz?cell('f',r.f11_Hz,irisLanguage.term('unit.hz'),ref?.f11_Hz):'')+
         (r.centre_m?cell('w',r.centre_m*1e9,T('nano'),ref?.centre_m*1e9):'')+'</div>';
       if(ref&&r.t_m!==raw.t/1000)html+='<small>'+T('versus')+' '+N(raw.t)+' '+unit+'</small>'
     }
     html+='<small>'+T('basis')+'</small>'
   }
   if(r.reason&&r.reason!=='confirm')html+='<div class="reason30">'+T(r.reason)+'</div>';
   return html
 }
 const css=`
 #shell29{box-sizing:border-box;width:min(820px,96vw);max-width:96vw;max-height:94dvh;overflow:auto;background:#f6fafc;color:#163348;padding:18px;border:0;border-radius:16px;font:14px/1.4 system-ui}
 #shell29::backdrop{background:#081827bd}
 #shell29 *{box-sizing:border-box}
 #shell29 header,#shell29 footer,#shell29 .bar29{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:8px 0;background:none;padding:0;position:static;height:auto;color:inherit}
 #shell29 .panes29{display:grid;grid-template-columns:1fr 1fr;gap:14px}
 #shell29 .tile29{border:1px solid #cbdae2;padding:12px;border-radius:12px;min-width:0;background:white}
 #shell29 button,#shell29 input,#shell29 select{padding:7px 9px;min-height:34px;border:1px solid #93acb8;background:#fff;color:#153549;font:600 13px system-ui;border-radius:8px;width:auto}
 #shell29 select,#shell29 input{width:100%;margin:4px 0}
 #shell29 button{cursor:pointer}
 #shell29 button:disabled{opacity:.45;cursor:default}
 #shell29 button.main29{color:white;background:#086f70;border-color:#086f70}
 #shell29 small,#shell29 label{font:13px/1.45 system-ui;color:#395668;display:block}
 #shell29 .stats29{line-height:1.65;font-variant-numeric:tabular-nums}
 #shell29 [role=alert]{color:#9a380e;font-weight:600}
 #shell29 svg *{vector-effect:non-scaling-stroke}
 #shell29 #response30{margin-bottom:10px;padding:12px;background:#eaf4f6;border:1px solid #bed8dd;border-radius:10px}
 #shell29 #response30 .cells30{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:5px;margin:6px 0;font-variant-numeric:tabular-nums}
 #shell29 #response30 .cells30>div{background:white;border-radius:6px;padding:5px 8px}
 #shell29 #response30 .cells30 span{color:#006b67;font-size:13px;white-space:nowrap}
 #shell29 #response30 .span30{border-top:1px solid #bed8dd;margin:7px 0 3px;padding-top:6px;font-weight:600}
 #shell29 #response30 .reason30{color:#864011;margin-top:5px}
 #shell29 #assume30{margin:5px 0;color:#006763}
 #shell29 [hidden]{display:none}
 @media(max-width:620px){#shell29{padding:10px}#shell29 .panes29{grid-template-columns:1fr}#shell29 #plan29{display:none}#shell29 #preview29 svg{height:135px!important}}
 `;
 function launch(doc,initial){
   if($('shell29'))return;
   const {base}=doc,port=doc.schema===S.ventSchema;
   const {q,mm:initialMM}=S.read(doc,Format20.migrate,VentedProject.solveProject);
   if(initial==null)initial=q.portWall26??'front';
   if(!BoxTurn25.supported(q))throw Error('wall.scope');
   if(DW29.problem(q))throw Error('wall.fit');
   const result=port?null:solveModel(working(VariantsR2.bare(q)));
   let rho=doc.tube_kg_m3;
   function model(m,density=rho){
     if(port)return S.vented(q,m,VentedProject.solveProject,density);
     const g=S.geometry(q,m);
     if(!(result?.fc>0&&Math.abs(result.gross-g.gross*1000)<1e-7&&Math.abs(result.net-g.net*1000)<1e-7))
       throw Error('wall.fit');
     return g
   }
   model(initialMM);
   let overrides=initialMM,face=initial,flip=['left','bottom','back'].includes(face);
   const past=[],future=[];
   const signature=()=>JSON.stringify([overrides,rho]);
   let saved=signature(),pending=false;
   const d=document.createElement('dialog');d.id='shell29';d.setAttribute('translate','no');
   d.setAttribute('aria-labelledby','wallTitle29');
   const btn=(id,key,main=false)=>'<button type="button" id="wall'+id+'29" class="'+(main?'main29':'')+'">'+L(key)+'</button>';
   const cancel=id=>'<button type="button" id="wall'+id+'29">'+irisLanguage.term('action.cancel')+'</button>';
   d.innerHTML='<style>'+css+'</style><header><strong id="wallTitle29" style="font-size:19px;margin-right:auto">'+L('title')+'</strong>'+
     btn('Undo','undo')+btn('Redo','redo')+'</header><small>'+ (port?L('portnote'):L('note'))+'</small>'+
     '<small id="designName29"></small><div class="panes29" style="margin:12px 0"><div class="tile29"><small>'+L('demo')+'</small>'+
     '<div id="preview29"></div><div class="bar29">'+btn('Flip','flip')+'</div>'+
     '<div id="plan29"><small>'+ (port?L('ventsection'):L('section'))+'</small><div id="section29"></div></div></div>'+
     '<div class="tile29"><label>'+L('selector')+'<select id="wallFace29"></select></label>'+
     '<small id="inherit29"></small><label>'+L('thick')+'<input type="text" inputmode="decimal" autocomplete="off" id="wallValue29"></label>'+
     (port?'<label>'+L('material')+'<input id="density31" type="text" inputmode="decimal"></label>':'')+
     '<div class="bar29">'+btn('Apply','apply',true)+btn('Reset','reset')+cancel('Cancel')+'</div>'+
     '<div id="wallError29" role="alert"></div><div id="wallStats29" aria-live="polite" class="stats29"></div></div></div>'+
     '<div id="response30" aria-live="polite"></div>'+
     PanelPrint33.markup()+'<small>'+L('limit')+'</small><footer>'+btn('Save','save',true)+btn('Exit','return')+'</footer>'+
     '<div hidden id="wallConfirm29"><b>'+L('changed')+'</b><div class="bar29">'+btn('Discard','leave')+cancel('Stay')+'</div></div>';
   document.body.append(d);
   $('designName29').textContent=L('base')+' · '+q.project;
   const err=$('wallError29'),input=$('wallValue29'),menu=$('wallFace29');
   const sheets=PanelPrint33.bind(d,q.project,base.params);
   let illustrate=false;
   function showPlate(g){
     $('response30').innerHTML=response30(g,face,base.params,illustrate);
     const b=$('assume30');
     if(b)b.onclick=()=>{
       illustrate=!illustrate;showPlate(g);
       $('assume30').focus({preventScroll:true})
     }
   }
   function refresh(){
     pending=false;err.textContent='';$('wallConfirm29').hidden=true;
     const g=model(overrides),s=g.seat;
     const unit=' '+irisLanguage.term('unit.mm'),litre=' '+irisLanguage.term('unit.l');
     const dims=v=>v.map(mm).join(' × ')+unit;
     $('preview29').innerHTML=view(g,face,flip);
     $('section29').innerHTML=section(g,face);
     menu.replaceChildren(...S.faces.map(id=>new Option(L(id)+' · '+mm(g.wall[id])+unit+(Object.hasOwn(overrides,id)?' *':''),id)));
     if(port)$('density31').value=rho==null?'':String(rho).replace('.',N(.5).includes(',')?',':'.');
     menu.value=face;input.value=String(overrides[face]??q.t).replace('.',N(.5).includes(',')?',':'.');
     $('inherit29').textContent=L('common')+' '+N(q.t)+unit+' · '+L(Object.hasOwn(overrides,face)?'custom':'inherited');
     $('wallUndo29').disabled=!past.length;$('wallRedo29').disabled=!future.length;
     $('wallReset29').disabled=!Object.hasOwn(overrides,face);
     showPlate(g);sheets(g);
     const stats=$('wallStats29');
     const seat=s.ring?L('ring')+' '+mm(s.ring)+unit:s.rebate?L('rebate')+' '+mm(s.rebate)+unit:L('flush');
     stats.innerHTML='<b>'+L('outside')+'</b><br>'+dims(g.outer)+'<br>'+L('inside')+' · '+dims(g.inside)+
       '<br>'+L(face)+' · '+dims(g.boards[face].size)+'<br>'+L('drill')+'<br>Ø'+mm(2*s.bore)+' · '+dims(s.local)+
       '<br>'+seat+' · Ø'+mm(2*s.rim)+unit+'<br>'+L('projection')+' '+mm(s.depth+s.flange-g.wall.front)+unit+'<br>'+L('gap')+' '+mm(s.gap)+unit+
       '<hr>'+L('cavity')+' '+N(g.gross*1000,4)+litre+' · '+L('net')+' '+N(g.net*1000,4)+litre+
       (port?ventStats(g.port,unit,litre,dims):'<br><small>'+L('acoustic')+'</small>Fc '+N(result.fc)+' '+irisLanguage.term('unit.hz')+' · Qtc '+N(result.qtc,3));
   }
   function ventStats(v,unit,litre,dims){
     return '<div id="vent31"><b>Fb '+N(v.fb)+' '+irisLanguage.term('unit.hz')+'</b> · '+L('bore')+' '+mm(2*v.r)+unit+
       '<br><b>'+L(v.face)+' · '+v.axes.map(i=>'XYZ'[i]).join('/')+'</b> · Ø'+mm(2*v.R)+unit+
       '<br>'+L('portcut')+' · '+dims(v.local)+
       '<br>'+L('extcoords')+' · '+dims(v.outer)+'<small>'+L('axes')+'</small>'+
       '<br>'+L('reach')+' '+mm(v.reach)+unit+' · '+L('clearance')+' '+mm(v.clearance)+unit+
       '<br>'+L('length')+' '+mm(v.length)+unit+' · L_eff '+mm(v.effective)+unit+' (+'+mm(v.correction)+')'+
       '<br>'+L('occupied')+' '+N(v.displaced*1000,5)+litre+
       '<br>'+L('unitstock')+' · '+N(v.stock*1e6,3)+(v.kg==null?'':' · '+N(v.kg,4)+' '+irisLanguage.term('plate.kg'))+
       '<small>'+L('portmount')+' '+L('tuning')+'</small></div>'
   }
   function choose(f){
     if(pending){err.textContent=L('pending');menu.value=face;return}
     face=f;flip=['left','bottom','back'].includes(f);refresh()
   }
   menu.onchange=()=>choose(menu.value);
   function hit(e){
     const f=e.target.closest('[data-face]')?.dataset.face;
     if(f){e.preventDefault();choose(f);input.focus();input.select()}
   }
   $('preview29').onclick=hit;$('preview29').oncontextmenu=hit;
   $('wallFlip29').onclick=()=>choose(S.faces[S.faces.indexOf(face)^1]);
   function snapshot(){return {overrides,face,rho}}
   function change(reset){
     try{
       if(port&&reset&&pending)throw Error('wall.pending');
       const next={...overrides};
       if(reset)delete next[face];
       else{
         const v=input.value.trim().replace(',','.');
         if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(v))throw Error('wall.range');
         next[face]=Number(v)
       }
       const str=port?$('density31').value.trim().replace(',','.'):'';
       if(str&&!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(str))throw Error('wall.density');
       const nextRho=port?(str?Number(str):null):undefined;
       model(next,nextRho);
       if(JSON.stringify(next)!==JSON.stringify(overrides)||rho!==nextRho){
         past.push(snapshot());future.length=0;overrides=next;rho=nextRho
       }
       refresh()
     }catch(e){err.textContent=message(e)+(e.message==='wall.deep'?' ('+N(q.t+q.flange)+' '+irisLanguage.term('unit.mm')+')':'')}
   }
   function move(from,to){
     if(pending){err.textContent=L('pending');return}
     if(!from.length)return;
     to.push(snapshot());const state=from.pop();overrides=state.overrides;rho=state.rho;choose(state.face)
   }
   input.oninput=()=>{pending=true;sheets(null);err.textContent='';$('wallConfirm29').hidden=true};
   if(port)$('density31').oninput=input.oninput;
   $('wallApply29').onclick=()=>change(false);
   $('wallReset29').onclick=()=>change(true);
   $('wallCancel29').onclick=refresh;
   $('wallUndo29').onclick=()=>move(past,future);
   $('wallRedo29').onclick=()=>move(future,past);
   function save(){
     if(pending){err.textContent=L('pending');return}
     const text=JSON.stringify({...doc,panels_mm:overrides,...(port?{tube_kg_m3:rho}:{})});
     if(new Blob([text]).size>32000000){err.textContent=L('invalid');return}
     download(q.project+'-panels.json',text,'application/json');saved=signature();
     $('wallConfirm29').hidden=true
   }
   function leave(){
     if(pending){err.textContent=L('pending');return}
     if(signature()===saved){d.close();return}
     $('wallConfirm29').hidden=false;$('wallStay29').focus()
   }
   $('wallSave29').onclick=save;$('wallExit29').onclick=leave;
   $('wallDiscard29').onclick=()=>d.close();
   $('wallStay29').onclick=()=>{$('wallConfirm29').hidden=true};
   d.onclose=()=>d.remove();
   d.oncancel=e=>{e.preventDefault();if(pending)refresh();else leave()};
   d.onkeydown=e=>{
     e.stopPropagation();
     if(e.key==='Enter'&&(e.target===input||port&&e.target===$('density31'))){e.preventDefault();change(false)}
     if(e.ctrlKey||e.metaKey){
       const key=e.code;
       if(key==='KeyS'){e.preventDefault();save()}
       if(!pending&&(key==='KeyZ'||key==='KeyY')){
         e.preventDefault();if(e.shiftKey||key==='KeyY')move(future,past);else move(past,future)
       }
     }
   };
   try{refresh();d.showModal()}catch(e){d.remove();throw e}
 }
 function issue(e){
   modal(L('title'),'<p translate="no" role="alert">'+message(e)+'</p>')
 }
 function open(face){
   try{
     if(pendingSignal21())throw Error('wall.pending');
     launch({schema:p.vent?S.ventSchema:S.schema,base:Format20.project(structuredClone(p)),panels_mm:{},
       ...(p.vent?{tube_kg_m3:null}:{})},face)
   }catch(e){issue(e)}
 }
 function read(doc){
   try{
     launch(doc,doc.schema===S.ventSchema?(doc.base?.params?.portWall26??'front'):'front')
   }catch(e){issue(e)}
 }
 let projection;
 function bind(){
   if(!(SealedProject.accepts(p)||VentedProject.accepts(p))||!$('pane10_size'))return;
   $('pane10_size').insertAdjacentHTML('beforeend','<button id="wallOpen29" class="outline full" type="button" translate="no" aria-haspopup="dialog" data-term28="wall.title"></button>');
   $('wallOpen29').onclick=()=>open(p.vent?null:'front')
 }
 function context(e){
   const z=projection,c=e.currentTarget;
   if(!(SealedProject.accepts(p)||VentedProject.accepts(p))||!z||z.separation||z.section29||c.hidden)return;
   const r=c.getBoundingClientRect();
   const f=S.pick(p,z.project,(e.clientX-r.left)*z.width/r.width,(e.clientY-r.top)*z.height/r.height);
   if(!f)return;
   e.preventDefault();
   const menu=document.createElement('dialog');
   menu.id='wallMenu29';menu.setAttribute('translate','no');
   menu.style.cssText='position:fixed;inset:auto;max-width:min(330px,90vw);width:max-content;margin:0;padding:12px;border-radius:12px';
   menu.innerHTML='<b>'+L(f)+' · '+N(p.t)+' '+irisLanguage.term('unit.mm')+'</b>'+
     '<button type="button" class="outline full" id="wallEdit29" style="display:block;margin:8px 0">'+L('title')+'</button>'+
     '<button type="button" class="outline" id="wallDismiss29">'+irisLanguage.term('action.cancel')+'</button>';
   document.body.append(menu);menu.showModal();
   menu.style.left=Math.max(4,Math.min(innerWidth-menu.offsetWidth-8,e.clientX))+'px';
   menu.style.top=Math.max(4,Math.min(innerHeight-menu.offsetHeight-8,e.clientY))+'px';
   menu.onclose=()=>menu.remove();
   $('wallDismiss29').onclick=()=>menu.close();
   $('wallEdit29').onclick=()=>{menu.close();open(f)}
 }
 $('model3d').addEventListener('contextmenu',context);
 return {bind,read,project:z=>{projection=z}}
})();
