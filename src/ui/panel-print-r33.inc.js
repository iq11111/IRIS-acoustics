// SPDX-License-Identifier: AGPL-3.0-only
// R33. Read-only sheets for the applied variant. The offline A4 document
// contains only fixed markup, trusted labels, escaped text and numbers.
const PanelPrint33=(()=>{
 'use strict';
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const A=k=>esc(irisLanguage.term('sheet.'+k)),F=k=>esc(irisLanguage.term('wall.'+k));
 const N=(x,n=3)=>irisLanguage.number(x,n,true);
 const mm=x=>x>0&&x<.0000005?'&lt;'+N(.001):N(x*1000);
 const dims=a=>a.map(mm).join(' × ');
 const kg=x=>x==null?'—':(x>0&&x<.00005?'&lt;'+N(.0001,4):N(x,4))+' '+irisLanguage.term('plate.kg');
 const cell=(name,value)=>'<div class="line33"><span>'+name+'</span><b>'+value+'</b></div>';
 const css=`
 .sheet33{color:#17354b;background:white;font:14px/1.32 system-ui,sans-serif;font-variant-numeric:tabular-nums;padding:14px;border:1px solid #bdced6;border-radius:10px}
 .sheet33 *{box-sizing:border-box}
 .sheet33 .head33,.sheet33 .row33{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}
 .sheet33 .head33{border-bottom:2px solid #05746f;color:#086963;padding-bottom:6px;font-size:18px}
 .sheet33 .row33{margin:9px 0}
 .sheet33 .line33{padding:4px 0}
 .sheet33 .line33 span{display:block;font-size:13px;color:#436175}
 .sheet33 .line33 b{color:#102e43;font-size:15px}
 .sheet33 .grid33{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);align-items:center;gap:14px}
 .sheet33 .axis33{width:100%;height:auto;display:block}
 .sheet33 .notice33{padding:8px 0 0;margin-top:9px;border-top:1px solid #babfc1;color:#833e13;font-weight:600;font-size:13px}
 .sheet33 .legend33{font-size:13px;color:#40586a;margin:6px 0}
 .sheet33 .cut33{padding-left:9px;border-left:3px solid #138981;margin:7px 0}
 .sheet33 .list33{display:grid;grid-template-columns:1fr 2.3fr 1fr;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #c3d5dc}
 .sheet33 .list33>:last-child{text-align:right}
 .sheet33 .overview33{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px}
 @media screen and (max-width:700px){
 .sheet33 .grid33,.sheet33 .overview33{grid-template-columns:minmax(0,1fr)}
 .sheet33{font-size:13px;padding:9px;overflow-wrap:anywhere}
 .sheet33 .list33{grid-template-columns:1fr 1.5fr 1fr}
 }`;
 function seat(s){
   const fit=s.ring?cell(A('rings'),'Ø'+mm(2*s.bore)+' / Ø'+mm(2*s.rim)+' × '+mm(s.ring)+' · '+kg(s.ringKg)):
     s.rebate?cell(A('recess'),'Ø'+dims([2*s.rim,s.rebate])):cell(F('flush'),'Ø'+mm(2*s.rim));
   return fit+cell(A('centre'),mm(s.depth))+(s.ring?A('extra'):s.rebate?A('dash'):'')
 }
 function tube(p){
   return cell(A('tube')+' · '+F(p.face),'Ø'+mm(2*p.r)+' / Ø'+mm(2*p.R))+
     cell(A('stock'),mm(p.length)+' · '+F('reach')+' '+mm(p.reach)+' · '+kg(p.kg))+A('mount')
 }
 function overview(doc){
   const line=(a,b,c)=>'<div class="list33"><b>'+a+'</b><span>'+b+'</span><span>'+c+'</span></div>';
   return '<div class="row33"><b>'+F('outside')+' '+dims(doc.outer)+'</b><b>'+F('inside')+' '+dims(doc.inside)+'</b></div>'+
     line(A('order'),A('size'),A('mass'))+
     doc.parts.map(p=>line(F(p.face),dims([p.W,p.H,p.t]),kg(p.kg))).join('')+
     cell(A('total'),kg(doc.kg)+(doc.density?' · ρ '+N(doc.density)+' '+irisLanguage.term('plate.density'):''))+
     '<div class="overview33"><div>'+seat(doc.seat)+'</div><div>'+(doc.tube?tube(doc.tube):'')+'</div></div>'+
     (doc.kg==null||doc.tube&&doc.tube.kg==null?'<div class="legend33">— '+A('omit')+'</div>':'')
 }
 function drawing(p,s){
   const {W,H,edges,joints}=p,[l,r,t,b]=joints;
   const k=Math.min(376/W,252/H),w=W*k,h=H*k,x=(556-w)/2,y=(390-h)/2;
   const label=(x,y,str,rotate=0)=>'<text transform="translate('+x+' '+y+') rotate('+rotate+')" text-anchor="middle" font-size="15" fill="#153347">'+str+'</text>';
   const circle=(u,v,r,style)=>'<circle cx="'+u+'" cy="'+v+'" r="'+r+'" '+style+'/>';
   const cross=(x,y)=>'<path d="M'+(x-5)+' '+y+'h10M'+x+' '+(y-5)+'v10" stroke="#04544f" stroke-width="1.5"/>';
   // Uniform scaling preserves circles. Frame labels stay outside the panel.
   return '<svg class="axis33" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 556 390" role="img" aria-label="'+F(p.face)+'">'+
     '<g transform="translate('+x+' '+y+')">'+
     '<rect width="'+w+'" height="'+h+'" fill="#d6e6ed"/>'+
     '<rect x="'+l*k+'" y="'+t*k+'" width="'+(W-l-r)*k+'" height="'+(H-t-b)*k+'" fill="white"/>'+
     '<rect width="'+w+'" height="'+h+'" fill="none" stroke="#183951" stroke-width="1.6"/>'+
     p.holes.map(o=>{
       const a=o.u*k,b=o.v*k;
       return '<g data-hole="'+o.type+'">'+
         '<path d="M0 '+b+'H'+a+'V0" stroke="#7898a4" fill="none" stroke-dasharray="3 3"/>'+
         (o.type==='driver'&&s.rebate?circle(a,b,s.rim*k,'fill="none" stroke="#a74d0b" stroke-width="1.6" stroke-dasharray="6 3"'):'')+
         circle(a,b,o.r*k,'fill="#e3f6f3" stroke="#05736e" stroke-width="1.7"')+cross(a,b)+'</g>'
     }).join('')+
     '<path d="M0 -28V-38M0 -33H'+w+'M'+w+' -28v-10M-28 0h-10M-33 0V'+h+'M-28 '+h+'h-10" fill="none" stroke="#345a6e"/>'+
     label(w/2,-40,mm(W))+label(-40,h/2,mm(H),-90)+
     label(-10,h/2,F(edges[0]),-90)+label(w+19,h/2,F(edges[1]),90)+
     label(w/2,-10,F(edges[2]))+label(w/2,h+23,F(edges[3]))+
     circle(0,0,4,'fill="#b84a04"')+label(-18,-10,'0')+'</g></svg>'
 }
 function detail(p,doc){
   const face=p.face;
   return '<div class="row33"><b>'+A('sheet')+' · '+dims([p.W,p.H,p.t])+'</b><b>'+kg(p.kg)+'</b></div>'+
     '<div class="grid33"><div>'+drawing(p,doc.seat)+
     '<div class="legend33">'+A('key')+'</div>'+cell(A('joint')+' · '+A('edges'),p.joints.map(mm).join(' / '))+'</div><div>'+
     A('leg')+(p.holes.map(o=>'<div class="cut33">'+cell(A(o.type)+' · '+A('hole')+' Ø'+mm(2*o.r),'U '+mm(o.u)+' · V '+mm(o.v))+
       A('reverse')+' '+mm(o.oppositeU)+' / '+mm(o.oppositeV)+'</div>').join('')||cell(A('none'),'—'))+
     (face==='front'?seat(doc.seat):'')+(face===doc.tube?.face?tube(doc.tube):'')+
     '</div></div><div class="legend33">'+A('datum')+'</div>'
 }
 function page(doc,i,name){
   const p=doc.parts[i-1],title=p?F(p.face):A('title');
   return '<article class="sheet33" data-part="'+(p?.face||'list')+'">'+
     '<div class="head33"><b>'+title+'</b><span>IRIS · '+irisLanguage.term('unit.mm')+' · '+(i+1)+' / 7</span></div>'+
     '<div style="white-space:nowrap;text-overflow:ellipsis;overflow:hidden;max-width:100%;margin:5px 0">'+F('base')+' · '+esc(name)+'</div>'+
     (p?detail(p,doc):overview(doc))+'<div class="notice33">'+A('warning')+'</div></article>'
 }
 function file(doc,name){
   return '<!doctype html><html lang="'+(irisLanguage.english?'en':'ru')+'"><meta charset="utf-8">'+
     '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;">'+
     '<meta name="viewport" content="width=device-width,initial-scale=1"><title>IRIS · '+A('title')+'</title><style>'+css+
     'body{background:#dae6ec;margin:0}.sheet33{box-sizing:border-box;width:min(100%,272mm);margin:12px auto}'+
     '@page{size:A4 landscape;margin:10mm}@media print{body{background:white}.sheet33{margin:0;border:0;width:272mm;break-after:page;print-color-adjust:exact}.sheet33:last-child{break-after:auto}}</style><body>'+
     Array.from({length:7},(_,i)=>page(doc,i,name)).join('')+'</body></html>'
 }
 function bind(d,name,raw){
   const group=d.querySelector('#sheets33'),menu=group.querySelector('select'),area=group.querySelector('#paper33');
   const btn=group.querySelector('button');
   let doc=null;
   function render(){area.innerHTML=doc?page(doc,menu.selectedIndex,name):A('idle')}
   menu.onchange=render;
   btn.onclick=()=>{if(doc)download('IRIS-panels-A4.html',file(doc,name),'text/html;charset=utf-8')};
   return g=>{
     doc=g?PanelSheets33.collect(g,raw):null;
     if(!menu.options.length&&doc)menu.replaceChildren(new Option(A('title'),'list'),...doc.parts.map(p=>new Option(F(p.face),p.face)));
     menu.disabled=btn.disabled=!doc;render()
   }
 }
 function markup(){
   return '<style>'+css+'</style><details id="sheets33" style="margin:12px 0"><summary style="cursor:pointer;font-weight:bold;padding:10px 0;color:#096b69">'+A('title')+'</summary>'+
     '<div class="bar29"><select aria-label="'+A('title')+'" style="width:auto;max-width:100%"></select><button type="button" class="main29">'+A('get')+'</button></div>'+
     '<small>'+A('how')+'</small><div id="paper33" style="margin:8px 0"></div></details>'
 }
 return Object.freeze({markup,bind})
})();
