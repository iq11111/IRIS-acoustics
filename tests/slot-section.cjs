// SPDX-License-Identifier: AGPL-3.0-only
// D28-83. Independent sight rays through known points, in real millimetres.
// This checks a view of the cabinet, not the acoustics of a 0.1 mm exit.
'use strict';
const assert=require('node:assert/strict');
const {solids}=require('../src/geometry/hardware-order.cjs');
const {frame}=require('../src/geometry/rect-duct.cjs');
const {params:q}=require('./slot-section.json');
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' vs '+y);
const mid=b=>b.slice(0,3).map((v,i)=>(v+b[i+3])/2);
const part=(name,...boxes)=>({name,center:mid(boxes[0]),boxes});
const view=(az,el)=>[Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)];
const faces=['left','right','top','bottom','front','back'];
// Find the nearer surface of each solid by intersecting a ray with each
// face separately. Exclude grazing edges where borders/antialiasing matter.
function distances(parts,p,e){
  const hits=[];
  for(const item of parts){
    let best=-Infinity;
    for(const b of item.boxes)for(let i=0;i<6;i++){
      const j=i%3;
      if(Math.abs(e[j])<1e-10)continue;
      const t=(b[i]-p[j])/e[j];
      if(p.every((x,k)=>k===j||(x+e[k]*t>b[k]+1e-7&&x+e[k]*t<b[k+3]-1e-7)))best=Math.max(best,t);
    }
    if(Number.isFinite(best))hits.push([best,item.name]);
  }
  return hits.sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
}
assert.deepEqual([q.w,q.h,q.d,q.t,q.sh,q.sw,q.pl,q.bevelOuter,q.bevelInner],[111,104.1,163,10,13,91,224,9,9]);
let count=0,orders=0,overlaps=0;
for(let i=0;i<6;i++)for(let j=0;j<6;j++){
  const n=i>>1,v=j>>1;
  if(n===v)continue;
  const u=3-v-n,m=[];
  m[u]=q.w;m[v]=q.h;m[n]=q.d;
  const f=frame(m,q.t,faces[i],faces[j],q.sh,q.pl);
  near(f.exit-q.t,.1);near(f.up,61);
  // Independent rotation or mirror of the reference solids and rays.
  const basis=([x,y,z])=>{const a=[];a[u]=x;a[v]=j%2?y:-y;a[n]=i%2?-z:z;return a};
  const point=a=>basis(a).map((x,k)=>x+((k===n&&i%2||k===v&&!(j%2))?m[k]:0));
  function bound(a,b){
    const x=point(a),y=point(b);
    return [...x.map((p,k)=>Math.min(p,y[k])),...x.map((p,k)=>Math.max(p,y[k]))];
  }
  f.shelf.forEach((x,k)=>near(x,bound([10,71.1,10],[101,81.1,140])[k]));
  f.riser.forEach((x,k)=>near(x,bound([10,10.1,130],[101,71.1,140])[k]));
  const parts=[
    part('motor',bound([32.5,17,0],[78.5,63,40]),bound([29.5,14,-3],[81.5,66,0])),
    part('shelf',f.shelf),part('riser',f.riser),
    part('floor',f.beam(0,94.1,10,111,10,143)),
    part('lip',f.beam(10,71.1,0,91,10,10)),part('bottom-lip',f.beam(10,94.1,0,91,10,10))
  ];
  const before=JSON.stringify(parts);
  const anchors=[[55.5,40,40],[40,49,140],[55,57,140],[47,40,40],[55.5,40,0]].map(point).concat(parts.map(p=>p.center));
  const directions=[view(2.44,.698),view(2.44,.825),view(2.44,-.699),view(-2.44,.698),view(1.64,.035),
    view(.507,.36),[0,0,1],[1,0,0],[0,1,0]];
  for(const [k,dir] of directions.entries())for(const sign of [1,-1]){
    const eye=basis(dir).map(x=>x*sign);
    const rays=anchors.map(a=>distances(parts,a,eye));
    if(sign===1){
      if(k===0){assert.equal(rays[0].at(-1),'motor');assert.ok(rays[0].includes('shelf'))}
      if(k<2){assert.equal(rays[1].at(-1),'riser');assert.ok(rays[1].includes('shelf'))}
      if(k===2)assert.ok(rays[0].indexOf('shelf')>rays[0].indexOf('motor'));
      if(k===6)assert.equal(rays[0].at(-1),'riser');
    }
    for(const input of [parts,parts.slice().reverse()]){
      const names=solids(input,eye).map(p=>p.name);
      assert.equal(new Set(names).size,parts.length);
      orders++;
      for(const hits of rays)if(hits.length>1){
        assert.deepEqual(names.filter(name=>hits.includes(name)),hits,faces[i]+'/'+faces[j]+' direction '+k+' sign '+sign);
        overlaps++;
      }
    }
  }
  assert.equal(JSON.stringify(parts),before);
  count++;
}
assert.equal(count,24);
console.log(JSON.stringify({ok:true,orientations:count,orders,overlaps}));
