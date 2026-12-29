// SPDX-License-Identifier: AGPL-3.0-only
// Signed path built from real vertices. Acoustic sections are supplied, never
// inferred from a requested tuning or from the straight-line end distance.
const WavePathSI=((base)=>{
  'use strict';
  const {record,fail,number}=base;
  const close=(x,y)=>Math.abs(x-y)<=2e-12*Math.max(1,Math.abs(x),Math.abs(y));
  const diff=(a,b)=>a.map((v,i)=>v-b[i]);
  const offset=(a,dir,dist)=>a.map((v,i)=>v+dir[i]*dist);
  function vector(v,path){
    if(!Array.isArray(v)||v.length!==3)fail('VECTOR3',path);
    return v.map((x,i)=>number(x,path+'.'+i,-1e4,1e4));
  }
  function size(s,k,c){
    // First higher-order mode of a rigid rectangular or circular guide.
    if(s?.kind==='rect'){
      record(s,k,['kind','width_m','height_m']);
      const w=number(s.width_m,k+'.width_m',1e-5,100);
      const h=number(s.height_m,k+'.height_m',1e-5,100);
      return {area_m2:w*h,perimeter_m:2*(w+h),cutoff_Hz:c/(2*Math.max(w,h))};
    }
    if(s?.kind==='circle'){
      record(s,k,['kind','diameter_m']);
      const d=number(s.diameter_m,k+'.diameter_m',1e-5,100);
      return {area_m2:Math.PI*d*d/4,perimeter_m:Math.PI*d,cutoff_Hz:1.8411837813406593*c/(Math.PI*d)};
    }
    fail('UNSUPPORTED_SECTION',k);
  }
  function cabinet(q,length,tap,parts){
    if(q===null)return null;
    const fields=['gross_m3','partitions_m3','isolated_m3','occupied_m3','wall_m'];
    record(q,'cabinet',['kind',...fields]);
    if(!['axis','traced','lanes'].includes(q.kind))fail('CABINET','cabinet.kind');
    for(const k of fields)number(q[k],'cabinet.'+k,0,1e4);
    const net=q.gross_m3-q.partitions_m3-q.isolated_m3-q.occupied_m3;
    if(!(net>0&&q.wall_m>0&&q.wall_m<length&&tap<=length-q.wall_m+1e-10))fail('CABINET','cabinet.volume');
    const last=parts.at(-1);
    if(last.length_m+1e-10<q.wall_m)fail('OUTLET','cabinet.wall_m');
    // The outlet penetrates the wall. It belongs to the acoustic path, never
    // to Vnet. A bent centreline need not integrate to the CAD air volume.
    const internal=parts.reduce((s,p)=>s+p.area_m2*p.length_m,0)-last.area_m2*q.wall_m;
    if(q.kind==='traced'&&Math.abs(internal-net)>1e-9*Math.max(net,1e-4))fail('VOLUME_LEDGER','cabinet.net_m3');
    return {...q,net_m3:net,integratedInside_m3:internal};
  }
  function build(g,rho,c,extension){
    record(g,'geometry',['origin_m','segments','tap_m','cabinet']);
    const origin=vector(g.origin_m,'geometry.origin_m'),parts=[];
    if(!Array.isArray(g.segments)||!g.segments.length||g.segments.length>1024)fail('SEGMENT_COUNT','geometry.segments');
    let start=origin,length=0,volume=0,cutoff=Infinity;
    for(const [i,s] of g.segments.entries()){
      const key='geometry.segments.'+i;
      record(s,key,['end_m','section']);
      const end=vector(s.end_m,key+'.end_m'),delta=diff(end,start);
      const l=number(Math.hypot(...delta),key+'.length_m',1e-8,500);
      const dims=size(s.section,key+'.section',c);
      const normal=delta.map(x=>x/l);
      // Backtracking would count the same air column twice.
      if(i&&Math.hypot(...normal.map((v,j)=>v+parts[i-1].direction[j]))<1e-10)fail('BACKTRACK',key);
      parts.push({index:i,start_m:start,end_m:end,direction:normal,section:s.section,s_m:length,
        length_m:l,...dims,Zc_Pa_s_m3:rho*c/dims.area_m2});
      volume+=l*dims.area_m2;
      cutoff=Math.min(cutoff,dims.cutoff_Hz);
      length+=l;start=end;
    }
    number(length,'geometry.length_m',1e-8,500);
    const tap=number(g.tap_m,'geometry.tap_m',0,length);
    if(tap>=length)fail('TAP_AT_TERMINUS','geometry.tap_m');
    const box=cabinet(g.cabinet,length,tap,parts),out=parts.at(-1);
    const left=[],right=[];
    let foot=origin;
    // Direction for a physical volume velocity is always closed -> open.
    // Transfer matrices are evaluated inwards from the two endpoints.
    for(const p of parts){
      const l=p.length_m,s=p.s_m;
      const before=close(tap,s)?0:close(tap,s+l)?l:Math.min(l,Math.max(0,tap-s));
      if(before>0){
        left.push([before,p.Zc_Pa_s_m3,p.index,s]);
        foot=offset(p.start_m,p.direction,before);
      }
      if(before<l)right.push([l-before,p.Zc_Pa_s_m3,p.index,s+before]);
    }
    if(!right.length)fail('TAP_AT_TERMINUS','geometry.tap_m');
    // An ideal end extension is an extra air column with no physical volume
    // or wall friction. A radiation impedance and extension are exclusive.
    if(extension)right.push([extension,out.Zc_Pa_s_m3,-1,length]);
    right.reverse();
    const report={origin_m:origin,segments:parts,tap_m:tap,sourceOnAxis_m:foot,
      mouth_m:out.end_m,outward:out.direction,length_m:length,extension_m:extension,
      effective_m:length+extension,airOnAxis_m3:volume,cutoff_Hz:cutoff,cabinet:box};
    return {report,left,right,out};
  }
  return Object.freeze({vector,build});
})(typeof module!=='undefined'&&module.exports?require('../core/piston.cjs'):PistonSI);
if(typeof module!=='undefined'&&module.exports)module.exports=WavePathSI;
