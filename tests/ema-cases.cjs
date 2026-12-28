// SPDX-License-Identifier: AGPL-3.0-only
// Synthetic, reproducible, no measurements or third-party catalog.
'use strict';
const api=require('../src/core/ema.cjs');
const vented=require('../examples/vented.json'),sealed=require('../examples/sealed.json');
const hz=[10,13.7,16,18,21.8,26,31,37,42,53,65,79,94,120,130,159,180,220,250];
function input(vent,n,k,mode='aligned'){
 const x=structuredClone(vent?vented:sealed);
 const g=x.geometry,d=x.driver;
 const cols=Math.ceil(n/2);
 g.outer_m=[cols*.28+.235,.65,.48];
 const coords=Array.from({length:n},(_,i)=>({face:'front',x_m:.16+.28*(i%cols),y_m:i<cols?.174:.476}));
 const p=x.port;
 if(p)Object.assign(p,{x_m:g.outer_m[0]-.124,y_m:.325});
 if(!vent)x.losses={gamma:1,ql:null,qa:null};
 let phase=0;
 let polarities=Array(n).fill(1);
 x.source.voltage_Vrms=2.83;
 x.listener={distance_m:2.2,angle_rad:0};
 x.frequencies_Hz=hz.slice();
 if(mode!=='aligned'){
   x.listener={distance_m:1.85,angle_rad:.348};
   x.source={voltage_Vrms:5.2,rs_ohm:.37,hp_Hz:13.2,lp_Hz:240};
   x.losses={gamma:1.07,ql:6.8,qa:13};
   if(p)p.wallFriction=true;
   if(['opposed','reverse'].includes(mode)){
     phase=-.43;
     polarities=polarities.map((_,i)=>mode==='reverse'||(i%3===0)?-1:1);
   }
   if(['complex','opposed'].includes(mode)){
     Object.assign(d,{fs_Hz:42,qms:3.6,qes:.58,sd_m2:.0208,vas_m3:.0314,re_ohm:5.4,le_H:0,
       blocked_RL:[{r_ohm:3,l_H:.00124},{r_ohm:6,l_H:.00048}]});
     g.driver_m3=.0014;g.brace_m3=.001;g.ribs_m3=.000762;
     g.lining=[{area_m2:.1,thickness_m:.016,porosity:.87,resistivity_Pa_s_m2:6400}];
     if(p)Object.assign(p,{length_m:g.outer_m[2]-g.wall_m-.009});
   }
   if(mode==='walls'){
     x.listener.angle_rad=-.61;
     for(let i=0;i<n;i++){
       const face=['front','left','right','back','top','bottom'][i%6];
       coords[i]={face,x_m:face==='left'||face==='right'?.24:i<6?.16:.47,
         y_m:['top','bottom'].includes(face)?.24:i<6?.174:.476};
     }
     if(p)Object.assign(p,{face:'back'});
   }
 }
 Object.assign(g,coords[0]);
 return api.build(x,coords,k,polarities,phase);
}
function* matrix(modes=['aligned','lossy','reverse','complex','opposed','walls']){
 for(const vent of [false,true])for(let n=1;n<=10;n++)for(let k=1;k<=n;k++)if(n%k===0){
   for(const mode of modes){
     const key=[vent?'vented':'sealed',n,k,mode].join('-');
     yield {key,g:input(vent,n,k,mode)};
   }
 }
}
if(require.main===module){
  for(const {key,g} of matrix(process.argv.length>2?process.argv.slice(2):undefined)){
    const result=api.solve(g);
    process.stdout.write(JSON.stringify({key,g,result})+'\n');
  }
}
module.exports={input,matrix};
