// SPDX-License-Identifier: AGPL-3.0-only
// Cylindrical, sealed sleeve. Datum z=0 is the outside of the baffle.
// h2 is at the baffle; h1 is at the annular seat. Both face -Z.
const Tandem47=((shell,sealed,engine)=>{
 'use strict';
 const schema='iris.inner-tandem/1';
 const check=(ok,key='invalid')=>{if(!ok)throw new RangeError('tandem.'+key)};
 function base(q){
   const g=shell.geometry(q,{});
   check(!q.dims?.square&&!q.profile15?.d1&&Math.max(q.dims?.d||0,q.magnetDiam||0,q.ventDia||0,q.dims?.bore||0)<q.cut&&q.driverDepth===q.depth&&q.depth>q.t&&q.flange>0&&
     q.xmax>0&&q.sd>0&&q.sd*100<=Math.PI*(q.cut/2)**2&&
     !q.coil14&&!q.tsData&&q.thermal==='cold'&&q.blMode==='baseline'&&
     q.fill==='none'&&!q.flex13&&!q.roomState&&!q.environment15&&!q.space14,'scope');
   return g
 }
 function build(q,a){
   const g=base(q);
   check(a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).sort().join()===
     'bore_mm,clear_mm,length_mm,link_L,projection_mm,rear_L,wall_mm,wiring');
   const {bore_mm:B,clear_mm:C,length_mm:L,link_L:link,projection_mm:F,rear_L:rear,wall_mm:T,wiring}=a;
   check(['parallel','series'].includes(wiring),'wire');
   check([B,C,L,T,F].every(x=>Number.isFinite(x)&&x>0&&x<3000),'enter');
   const {w,h,d,t,x,y,diam,depth,cut,xmax}=q;
   const OD=B+2*T,z=t+L,back=z+T,tip=z+depth;
   check(T>=3&&T<=90&&T<depth&&B>diam&&F>=q.flange&&C>=Math.max(1,q.ventMin||0,Math.max(q.ventDia||0,q.dims?.bore||0)/4),'seat');
   check(Math.min(x,w-x,y,h-y)>t+OD/2,'edge');
   // Full cut cylinder, including its motor. The measured projection
   // includes the flange and the most forward point of the cone at rest.
   const rest=z-F-depth,run=rest-xmax,tail=d-t-tip;
   check(run>=C&&tail>=C,'space');
   const area=D=>Math.PI*D*D/4;
   // Rear reference = gross minus the sleeve and complete seat envelope.
   // The bore may return gas to the rear. The remaining protrusion cannot
   // occupy more than the cut cylinder. Neither measured net is subtracted again.
   const envelope=area(OD)*(L+T)/1e6;
   const sleeve=(area(OD)-area(B))*L/1e6,ring=(area(OD)-area(cut))*T/1e6;
   const gross=g.gross*1000;
   check([link,rear].every(n=>Number.isFinite(n)&&n>0),'measure');
   const delta=gross-envelope-rear;
   const rearEstimate=gross-envelope+area(cut)*(T-t)/1e6-q.disp;
   check(delta>=-area(cut)*T/1e6&&delta<=area(cut)*(depth-T)/1e6,'rear');
   // Air guaranteed outside bounding cylinders up to the two seats.
   // Upper bound allows a recessed cone as deep as the inner basket.
   const minLink=(area(B)*L-area(cut)*(depth-t)-area(diam)*F)/1e6;
   const maxLink=(area(B)*L+area(cut)*(t+depth)+area(diam)*F)/1e6;
   check(link>=minLink&&link<=maxLink&&link<rear&&link+rear+sleeve+ring<=gross+(area(cut)*t+area(diam)*F)/1e6,'link');
   const {driver,air}=sealed.fromProject(q);
   const geometry={kind:'measured-pair',layout:'tandem',rearNet_m3:rear/1000,linkNet_m3:link/1000,
     rearMax_m:Math.max(...g.inside),linkMax_m:Math.max(B,z+depth+F)/1000};
   const limit=air.c_m_s/(2*Math.max(geometry.rearMax_m,geometry.linkMax_m));
   const high=Math.min(200,.99*limit);
   check(high>10,'span');
   const input={schema:engine.schema,topology:'iso-sealed',geometry,driver,air,connection:wiring,
     chambers:[{id:'rear',gamma:1,ql:null,qa:null},{id:'link',gamma:1,ql:null,qa:null}],
     heads:[{id:'h1',positive:'link',negative:'rear',polarity:1},
            {id:'h2',positive:'outside',negative:'link',polarity:1}],ducts:[],
     source:{voltage_Vrms:1,phase_rad:0,rs_ohm:0,hp_Hz:0,lp_Hz:0},listener:{distance_m:1,angle_rad:0},
     frequencies_Hz:Array.from({length:129},(_,i)=>10*(high/10)**(i/128))};
   const result=engine.solve(input);
   check(result.rows.every(r=>r.withinCompactLimit),'span');
   const peak=Math.max(...result.rows.flatMap(r=>r.heads.map(h=>h.displacementPeak_m*1000)));
   check(peak<=xmax,'travel');
   return {z,back,tip,rest,run,tail,OD,sleeve,ring,envelope,gross,delta,rearEstimate,peak,result}
 }
 return Object.freeze({schema,base,build})
})(typeof module!=='undefined'&&module.exports?require('./panel-shell-r29.cjs'):WallShellR29,
   typeof module!=='undefined'&&module.exports?require('../core/sealed-project.cjs'):SealedProject,
   typeof module!=='undefined'&&module.exports?require('../core/chambers.cjs'):ChambersSI);
if(typeof module!=='undefined'&&module.exports)module.exports=Tandem47;
