// SPDX-License-Identifier: AGPL-3.0-only
// R20. Derive outer vertices independently by intersecting offset support
// lines / triples of support planes. No app hull, offset or projection helpers.
'use strict';
const assert=require('node:assert/strict');
const {kit,shape}=require('./panel-geometry.cjs');
const W=524,H=540,D=446,t=18,a=.60,tol=1e-6;
const sub=(p,q)=>p.map((x,i)=>x-q[i]),dot=(p,q)=>p.reduce((s,x,i)=>s+x*q[i],0);
const dist=(p,q)=>Math.hypot(...sub(p,q));
const unit=p=>p.map(x=>x/Math.hypot(...p));
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const axis=(p,q)=>sub(p,q).findIndex((_,i,d)=>d.every((v,k)=>k===i||Math.abs(v)<tol));
const bounds=points=>points[0].map((_,i)=>Math.min(...points.map(p=>p[i])));
const maxes=points=>points[0].map((_,i)=>Math.max(...points.map(p=>p[i])));
const tested=new Set();
let lines=0,cases=0;
function check(kind,verts,edges,dims,n=7){
  const [w,h,d]=dims;
  const shape29=kit.clean({kind,w:W,h:H,d:D,a:a*100,n,vent:false,grid:0,plane:2,slice:50,
      sx:50,sy:43,sz:50,px:50,py:75,pz:50});
  const q={w,h,d,t,shape29},prior=JSON.stringify(q),m=shape.edgeDimensions(q);
  assert.equal(JSON.stringify(q),prior);
  assert(m,kind);
  const groups=m.groups.filter(g=>!g.span);
  const actual=groups.flatMap(g=>g.lines.map(l=>({...l,g})));
  const same=(p,q)=>dist(p,q)<tol;
  for(const {from,to,g} of actual){
    assert.equal(g.axis,axis(from,to));
    assert(g.mm>0&&Math.abs(dist(from,to)-g.mm)<tol);
    assert(edges.some(([u,v])=>same(from,u)&&same(to,v)||same(from,v)&&same(to,u)),kind+' phantom '+[from,to]);
    assert.equal(groups.filter(r=>g.axis===r.axis&&Math.abs(g.mm-r.mm)<tol).length,1);
  }
  for(const [u,v] of edges){
    assert(actual.some(({from,to})=>same(from,u)&&same(to,v)||same(from,v)&&same(to,u)),kind+' absent '+[u,v]);
    lines++;
  }
  const spans=sub(maxes(verts),bounds(verts));
  spans.forEach((x,i)=>{
    const need=!edges.some(([u,v])=>axis(u,v)===i&&Math.abs(dist(u,v)-x)<tol);
    assert.equal(m.groups.filter(g=>g.span&&g.axis===i&&Math.abs(g.mm-x)<tol).length,+need)
  });
  tested.add(kind);cases++;
  console.log(kind,n,edges.length,'edges',groups.map(g=>+g.mm.toFixed(5)).join(' '));
}
function prism(kind,profile,plan=true,n=7){
  const lines=profile.map((p,i)=>{
    const [x,y]=sub(profile[(i+1)%profile.length],p),v=unit([y,-x]);
    return [...v,dot(v,p)+t];
  });
  const outer=lines.map(([a,b,c],i)=>{
    const [d,e,f]=lines[(i+1)%lines.length],det=a*e-b*d;
    return [(c*e-b*f)/det,(a*f-c*d)/det]
  });
  const lo=bounds(outer),M=(plan?H:W)+2*t;
  const ring=k=>outer.map(p=>{const [u,v]=sub(p,lo);return plan?[u,k,v]:[k,v,u]});
  const A=ring(0),B=ring(M),verts=A.concat(B),edges=[];
  for(const r of [A,B])r.forEach((p,i)=>edges.push([p,r[(i+1)%r.length]]));
  A.forEach((p,i)=>edges.push([p,B[i]]));
  check(kind,verts,edges,maxes(verts),n);
}
prism('half',[[0,0],[a*D,0],[D,H/2],[D,H],[0,H]],false);
prism('tri',[[0,0],[D,H],[0,H]],false);
prism('slant',[[D*a/2,0],[D,0],[D*(1-a/2),H],[0,H]],false);
prism('trap',[[0,0],[W,0],[W*(1+a)/2,D],[W*(1-a)/2,D]]);
prism('corner',[[0,0],[W,0],[0,D]]);
prism('corner5',[[0,0],[W,0],[W,D*a],[W*a,D],[0,D]]);
const x=W*a/2,z=D*a/2;
prism('bevel',[[x,0],[W-x,0],[W,z],[W,D-z],[W-x,D],[x,D],[0,D-z],[0,z]]);
for(const [kind,n] of [['prism',7],['prism',32],['hex',6],['oct',8],['regular',7]]){
  const r=Array.from({length:n},(_,i)=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)]);
  const low=bounds(r),span=sub(maxes(r),low);
  prism(kind,r.map(p=>sub(p,low).map((x,i)=>x*(kind==='regular'?W/2:(i?D:W)/span[i]))),true,n);
}
// All supporting planes point outwards in assembly coordinates. Intersections
// outside another plane are discarded. Retain a ridge if the apex splits.
for(const kind of ['tower','taper','tetra']){
  const bottom=[[0,H,0],[W,H,0],[W,H,D],[0,H,D]];
  if(kind==='tetra')bottom.splice(2,2,[W/2,H,D]);
  const f=kind==='taper'?a:0,top=bottom.map(([x,,z])=>[W/2+(x-W/2)*f,0,kind==='tetra'?D/3:D/2+(z-D/2)*f]);
  const planes=bottom.map((p,i)=>{
    const n=unit(cross(sub(p,bottom[(i+1)%bottom.length]),sub(top[i],p)));
    if(dot(n,sub([W/2,H*.8,D/2],p))>0)n.forEach((v,k)=>n[k]=-v);
    return [n,dot(n,p)+t]
  });
  planes.push([[0,1,0],H+t]);
  if(f)planes.push([[0,-1,0],t]);
  const pts=[];
  for(let i=0;i<planes.length;i++)for(let j=0;j<i;j++)for(let k=0;k<j;k++){
    const [u,A]=planes[i],[v,B]=planes[j],[w,C]=planes[k],det=dot(u,cross(v,w));
    if(Math.abs(det)<1e-9)continue;
    const p=cross(v,w).map((x,h)=>(A*x+B*cross(w,u)[h]+C*cross(u,v)[h])/det);
    if(planes.every(([n,d])=>dot(n,p)<d+tol)&&!pts.some(q=>dist(p,q)<tol))pts.push(p)
  }
  const translate=p=>p.map(x=>x+t),edges=[];
  for(const p of pts)for(const q of pts.slice(0,pts.indexOf(p))){
    if(planes.filter(([n,d])=>[p,q].every(v=>Math.abs(dot(n,v)-d)<tol)).length===2)
      edges.push([translate(p),translate(q)]);
  }
  check(kind,pts.map(translate),edges,[W+2*t,H+2*t,D+2*t]);
}
assert.equal(shape.edgeDimensions({shape29:null}),null);
for(const kind of Object.keys(kit.catalog).filter(k=>k!=='cad'&&!tested.has(k))){
  const shape29=kit.clean({kind,w:W,h:H,d:D,a:60,n:7,vent:false,grid:0,plane:2,slice:50,
    sx:50,sy:43,sz:50,px:50,py:75,pz:50});
  assert.equal(shape.edgeDimensions({w:560,h:576,d:482,t,shape29}),null,kind);
}
console.log('PASS',tested.size,'profiles,',cases,'cases,',lines,'exterior edges');
