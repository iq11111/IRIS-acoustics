// SPDX-License-Identifier: AGPL-3.0-only
// Conditional, independent Kirchhoff-Love panel benchmark. No cabinet
// response, damping or drive signal. All lengths in the shell are in m.
const PanelResponseR30=(()=>{
 'use strict';
 const pi=Math.PI;
 const within=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
 // Levy sine series across the shorter span. Solve the other coordinate
 // analytically with w = w'' = 0 at both ends. Unit static pressure, Pa.
 function centre(a,b,D){
   const l=Math.min(a,b),ratio=Math.max(a,b)/l;
   let sum=0;
   for(let m=255;m>=1;m-=2){
     const u=m*pi*ratio/2,r=Math.exp(-u),r2=r*r;
     const sech=2*r/(1+r2),tanh=(1-r2)/(1+r2);
     sum+=(m%4===1?1:-1)*(1-sech*(1+u*tanh/2))/m**5
   }
   return 4*l**4*sum/(pi**5*D)
 }
 function plate({a_m:a,b_m:b,t_m:t,E_Pa:E,nu,rho_kg_m3:rho,support}){
   if(support!=='SSSS')return {reason:'support'};
   if(!within(E,1e7,4e11)||!within(nu,0,.49)||!within(rho,50,12000))return {reason:'missing'};
   if(!within(a,1e-6,3)||!within(b,1e-6,3)||!within(t,.003,.09))throw RangeError('plate dimensions');
   const D_Nm=E*t**3/(12*(1-nu**2));
   // D is a material/section property. Withhold the thin-plate solution
   // below the existing panel-domain span criterion, even at low loads.
   if(Math.min(a,b)+1e-14<15*t)return {reason:'thick',D_Nm};
   const f11_Hz=pi/2*Math.sqrt(D_Nm/(rho*t))*(1/a**2+1/b**2);
   const centre_m=centre(a,b,D_Nm);
   if(centre_m>t/10)return {reason:'large',D_Nm,f11_Hz};
   return {D_Nm,f11_Hz,centre_m}
 }
 // Read the original serialized material, before v29 fills missing properties.
 // "custom" and unnamed data have no claim of isotropy. Consent is view-only.
 function evaluate(g,face,raw,{support,illustrate}={}){
   if(!g?.boards||!Object.hasOwn(g.boards,face))throw RangeError('panel');
   const [w,h,d]=g.inside;
   const [a_m,b_m]=face==='top'||face==='bottom'?[w,d]:
     face==='left'||face==='right'?[d,h]:[w,h];
   const t_m=g.wall[face],row={face,a_m,b_m,t_m};
   const rho=raw?.density,E=raw?.elastic,nu=raw?.nu,tag=raw?.panel31;
   if(!within(rho,50,12000))return {...row,reason:'missing'};
   const solid=Object.values(g.boards).reduce((v,p)=>v+p.solid_m3,0);
   const seat=g.seat;
   const rebate=Math.PI*(seat.rim**2-seat.bore**2)*seat.rebate;
   Object.assign(row,{rho_kg_m3:rho,panel_kg:rho*g.boards[face].solid_m3,
     ring_kg:rho*seat.ring_m3,rebateRemoved_kg:rho*rebate,shell_kg:rho*(solid+seat.ring_m3)});
   if(g.port?.face===face)return {...row,reason:'port'};
   if(face==='front')return {...row,reason:'front'};
   if(tag==='ply'||tag==='birch')return {...row,reason:'ply'};
   if(tag!=null&&!['mdf','chip','custom'].includes(tag))return {...row,reason:'missing'};
   if(!within(E,.01,400)||!within(nu,0,.49))return {...row,reason:'missing'};
   if(support!=='SSSS'||raw.flex13!=null)return {...row,reason:'support'};
   Object.assign(row,{E_Pa:E*1e9,nu,conditional:tag==null||tag==='custom'});
   if(row.conditional&&illustrate!==true)return {...row,reason:'confirm'};
   const spec={a_m,b_m,t_m,E_Pa:row.E_Pa,nu,rho_kg_m3:rho,support};
   const actual=plate(spec);
   // Compare the same unsupported rectangle, also screening the reference.
   if(within(raw.t,3,90))row.reference=plate({...spec,t_m:raw.t/1000});
   return {...row,...actual}
 }
 return Object.freeze({plate,evaluate})
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PanelResponseR30;
