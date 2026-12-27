// Orthographic ordering in real units. No drawing library or DOM.
'use strict';
const assert=require('node:assert/strict');
const {backToFront}=require('../src/geometry/hardware-order.cjs');
const order=(q,e)=>backToFront(q,e).map(t=>t.name).join(' ');
const left={name:'L',start:[172,248,0],end:[172,248,142],radius:123};
const right={name:'R',start:[606,248,0],end:[606,248,142],radius:123};
const port={name:'P',start:[389,0,110],end:[389,416,110],radius:56};
const a=Object.freeze([left,right,port]),before=JSON.stringify(a);
for(const az of [1.2,1.42,Math.PI/2,1.85]){
  for(const el of [-.35,0,.35]){
    const x=Math.sin(az)*Math.cos(el),y=-Math.sin(el),z=-Math.cos(az)*Math.cos(el);
    for(const input of [a,[port,right,left],[right,port,left]]){
      assert.equal(order(input,[x,y,z]),'L P R');
      assert.equal(order(input,[-x,y,z]),'R P L');
    }
  }
}
assert.equal(JSON.stringify(a),before);
const side=(x,z)=>({name:String(x),start:[x,0,0],end:[x,0,z],radius:10});
const row=[side(-60,100),side(60,80),side(0,200)];
assert.equal(order(row,[1,0,0]),'-60 0 60');
assert.equal(order(row,[-1,0,0]),'60 0 -60');
const outlet={name:'outlet',start:[0,0,0],end:[100,0,200],radius:4};
const flat={name:'rim',start:[10,0,70],end:[10,0,70],radius:6};
// The midpoint of the tube is closer to the eye. At the rim the tube
// instead lies behind the rim. Reordering by midpoint alone fails here.
assert.equal(order([flat,outlet],[0,0,1]),'outlet rim');
assert.equal(order([flat,outlet],[0,0,-1]),'rim outlet');
for(let j=0;j<360;j++){
  const t=j*Math.PI/180,co=Math.cos(t),si=Math.sin(t);
  const rotate=([x,y,z])=>[x*co-y*si,x*si+y*co,z];
  const b=a.map(p=>({...p,start:rotate(p.start),end:rotate(p.end)}));
  for(const sign of [-1,1])assert.equal(order(b,rotate([sign,0,0])),sign>0?'L P R':'R P L');
}
console.log('PASS camera reversal, 360 panel rotations, edge-on, long axis and end-cap');
