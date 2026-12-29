// SPDX-License-Identifier: AGPL-3.0-only
// v29 layout in mm, cm² and litres. Only WaveProject converts it to SI.
// The checked channel law doubles as the discriminator: older v29 readers
// reject unknown flare laws instead of silently dropping the two mitres.
const Rogozhin3e=(()=>{
  'use strict';
  const id='rogozhin-v1';
  const sqrt2=Math.SQRT2,K=sqrt2-1;
  const has=q=>q?.flare===id;
  const same=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-8;
  function requireFit(ok,code,limit){
    if(ok)return;
    const error=new RangeError('Rogozhin / '+code);
    error.code=code;error.limit=limit;throw error;
  }
  const clearance=q=>Math.max(15,q.ventMin,q.ventDia/4);
  const usable=(dim,t)=>Number.isFinite(dim)&&dim>2*t&&dim<=3000;
  function compatible(q){
    requireFit(q.fold==='qw'&&!q.vent&&!q.horn&&!q.bp22&&!q.activePR25&&!q.ortho27&&!q.shape29,'QW_ONLY');
    requireFit(q.isobaric==='single'&&!q.twin21&&!q.contour29&&!q.source13&&q.mount==='front'&&
      (!q.driverWall29||q.driverWall29==='front'),'FRONT_ONLY');
    requireFit(['none','1'].includes(String(q.fill))&&!q.foam20&&Array.isArray(q.stiffeners)&&!q.stiffeners.length&&q.brace===0,'BARE');
    requireFit([q.diam,q.cut,q.depth,q.disp,q.sd,q.ventMin,q.ventDia].every(Number.isFinite)&&
      q.diam>q.cut&&q.cut>0&&q.depth>0&&q.sd>0&&q.disp>=0&&q.ventMin>=0&&q.ventDia>=0,'DRIVER');
  }
  function start(q){
    compatible(q);
    const t=q.t,h=Math.max(q.h,2*t+q.diam+12),H=h-2*t;
    // Article pp. 10–11. Start from Sd where possible. The exact lower
    // bound is presented *before* applying. Never enlarge a user's input.
    const min=Math.max(q.depth+clearance(q)-t,(2*t+1)/(2*K),20);
    return {L:3000,S:Math.max(q.sd,min*H/100),t,h,tap:1000};
  }
  function design(q,{L,S,h,t,tap}){
    compatible(q);
    requireFit(Number.isFinite(t)&&t>=3&&t<=90&&usable(h,t)&&h>=100,'SIZE');
    requireFit(Number.isFinite(L)&&L>0&&Number.isFinite(S)&&S>0,'INPUT');
    requireFit(Number.isFinite(tap)&&tap>=0&&tap<L,'POSITION');
    const H=h-2*t,g=S*100/H;
    const a=(L-2*t-4*K*g)/2;
    const w=a+g+2*t,d=2*g+3*t;
    const out={...q,flare:id,w,h,d,t,x:t+tap,y:h/2,free:false,boards:[],
      walls:[{z:d/2,gap:g}],exitSide:'left',exitZ:d-t-g/2,exitW:g};
    // 'goal' and 'ratio' are inputs for the *other* auto-designer only.
    // The v1 dimensions, never these hints, determine the actual guide.
    const g0=geometry(out);
    requireFit(same(g0.length,L)&&same(g0.rog.area,S)&&same(g0.tap,tap),'LEDGER');
    return out;
  }
  function geometry(q){
    compatible(q);
    const {w,h,d,t,x,y}=q,H=h-2*t,W=w-2*t,D=d-2*t;
    const g=(D-t)/2, a=W-g, tip=t+a, R=w-t;
    requireFit(has(q)&&q.free===false&&Array.isArray(q.boards)&&!q.boards.length&&
      Array.isArray(q.walls)&&q.walls.length===1,'LAYOUT');
    requireFit(t>=3&&t<=90&&[t,x,y].every(Number.isFinite)&&[w,h,d].every(v=>usable(v,t))&&
      h>=100&&w>=100&&d>=60&&a>=10,'SIZE');
    const z0=t+g/2,z1=d-t-g/2,area=H*g/100,clear=t+g-q.depth;
    requireFit(same(q.walls[0]?.z,d/2)&&same(q.walls[0]?.gap,g)&&q.exitSide==='left'&&
      same(q.exitW,g)&&same(q.exitZ,z1),'LAYOUT');
    const leg=(2-sqrt2)*g,backLeg=leg-sqrt2*t,span=2*K*g;
    requireFit(g>=20&&span>2*t,'MITRE',Math.max(20,t/K)*H/100);
    requireFit(clear+1e-9>=clearance(q),'DEPTH',(q.depth+clearance(q)-t)*H/100);
    // Reserve the whole projected rim, including over the end of the partition.
    const radius=q.diam/2;
    requireFit(same(y,h/2)&&H>=q.diam,'HEIGHT',q.diam+2*t);
    requireFit(x>=t+radius&&x<=tip-radius,'POSITION',[radius,a-radius]);
    // Straight, 45° trapezoidal stock. The perpendicular from the end of
    // the partition to its air-facing surface equals g on each turn.
    const bevel=[{x:R-leg,z:t},{x:R,z:t+leg},{x:R,z:t+backLeg},{x:R-backLeg,z:t}];
    const mitres=[bevel,bevel.map(v=>({x:v.x,z:d-v.z}))];
    const k=K*g/2, X=tip+g/2;
    const path=[{x:t,z:z0},{x:tip+k,z:z0},{x:X,z:t+g-k},
      {x:X,z:d-t-g+k},{x:tip+k,z:z1},{x:0,z:z1}];
    const segs=path.slice(1).map((end,i)=>({
      len:Math.hypot(end.x-path[i].x,end.z-path[i].z),area,name:['I','45°','90°','135°','II'][i]
    }));
    const length=segs.reduce((v,p)=>v+p.len,0),tap=x-t;
    const wood=H*t*(a+2*(span-t))/1e6,isolated=H*backLeg**2/1e6;
    const gross=H*W*D/1e6,net=gross-wood-isolated-q.disp;
    // Same effective-area convention as the v29 two-lane adapter. Only
    // the straight fed leg carries driver displacement. The nominal bore
    // remains constant and the physical radiating area is never reduced.
    const segments=segs.map(s=>({...s}));
    segments[0].area-=q.disp*1e4/segments[0].len;
    requireFit(segments[0].area>0&&net>0,'DISPLACEMENT');
    const integrated=segments.reduce((v,p)=>v+p.area*p.len,0)/1e4-area*t/1e4;
    requireFit(same(integrated,net)&&same(length,2*a+2*t+4*K*g),'LEDGER');
    const lane=mid=>({mid,width:g,area});
    const rog={id,area,g,H,tip,divider:a,span,short:span-2*t,leg,mitres,integrated};
    return {gross,wood,isolated,net,length,path,segs,segments,lanes:[lane(z0),lane(z1)],
      chamber:0,clear,tap,mouth:{...path.at(-1),y:h/2},tap29:{x,z:z0},feed3e:{face:'front',u_mm:x},rog};
  }
  // Reference only: the ideal, unloaded and unlined uniform guide. Actual
  // SPL, impedance, wall effects and radiation are NOT inferred from modes.
  function reference(g,c){
    requireFit(g?.rog?.id===id&&Number.isFinite(c)&&c>0,'INPUT');
    const cutoff=500*c/Math.max(g.rog.g,g.rog.H);
    return [1,3,5].map(n=>({n,hz:n*250*c/g.length,
      coupling:Math.cos(n*Math.PI*g.tap/(2*g.length))})).filter(v=>v.hz<cutoff);
  }
  return Object.freeze({id,has,start,design,geometry,reference});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Rogozhin3e;
