// SPDX-License-Identifier: AGPL-3.0-only
// Orthographic cutaway. Compare components along the *world* eye direction,
// not the screen Y coordinate or the normals in two different panel frames.
const HardwareOrder29=(()=>{
  'use strict';
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const diff=(a,b)=>a.map((v,i)=>v-b[i]);
  const offset=(a,d,t)=>a.map((v,i)=>v+t*d[i]);
  const clamp=x=>Math.min(1,Math.max(0,x));
  const projection=(v,eye)=>offset(v,eye,-dot(v,eye));
  function project(part,eye){
    const u=diff(part.end,part.start);
    return {part,u,flat:projection(u,eye),center:dot(offset(part.start,u,.5),eye)};
  }
  // Sample the nearest projected points on the two finite axes. With a
  // long duct the centre can be on the wrong side of a driver even when
  // the two surfaces cannot intersect. Include endpoints and parallel axes.
  function relation(a,b,eye){
    const r=diff(a.part.start,b.part.start);
    const u=a.flat,v=b.flat,p=projection(r,eye);
    const U=dot(u,u),V=dot(v,v),uv=dot(u,v),ur=dot(u,p),vr=dot(v,p);
    const det=U*V-uv*uv;
    let x=det>1e-12*U*V?clamp((uv*vr-V*ur)/det):.5;
    const y=V>1e-12?clamp((uv*x+vr)/V):.5;
    x=U>1e-12?clamp((uv*y-ur)/U):.5;
    const dist=offset(offset(p,u,x),v,-y);
    if(dot(dist,dist)>(a.part.radius+b.part.radius)**2)return 0;
    const delta=dot(offset(offset(r,a.u,x),b.u,-y),eye);
    return Math.abs(delta)>1e-7?delta:a.center-b.center;
  }
  // Keep the relative order of every overlapping pair. Disjoint parts are
  // unconstrained. A tie or a cyclic overlap uses a stable midpoint fallback.
  function backToFront(parts,eye){
    if(parts.length<2)return parts.slice();
    const nodes=parts.map(part=>project(part,eye));
    const pred=nodes.map(()=>new Set());
    for(let i=0;i<nodes.length;i++)for(let j=0;j<i;j++){
      const delta=relation(nodes[i],nodes[j],eye);
      if(delta>0)pred[i].add(j);
      if(delta<0)pred[j].add(i);
    }
    const rest=nodes.map((_,i)=>i).sort((a,b)=>nodes[a].center-nodes[b].center);
    const order=[];
    while(rest.length){
      const k=rest.findIndex(i=>!pred[i].size);
      const [next]=rest.splice(k<0?0:k,1);
      order.push(nodes[next].part);
      for(const i of rest)pred[i].delete(next);
    }
    return order;
  }
  return Object.freeze({backToFront});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=HardwareOrder29;
