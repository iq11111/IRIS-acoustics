'use strict';
// node tests/segments.cjs
// Independent reference calculations for faceted cabinets.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function geometry() {
  const read = name => fs.readFileSync(path.resolve(__dirname, '../src', name), 'utf8');
  const lead = read('ui/project.01.inc.js');
  const start = lead.lastIndexOf('function solidTools18(){');
  const editor = read('geometry/shape-editor.01.inc.js');
  const end = editor.indexOf('window.irisShape29');
  assert.ok(start >= 0 && end > 0, 'Missing geometry module boundaries');
  const source = [read('core/drivers.inc.js'), lead.slice(start), read('geometry/shapes.01.inc.js'),
    editor.slice(0, end), '({T:solidTools18(), editor:shape29})'].join('\n');
  return vm.runInNewContext(source, {TextDecoder}, {
    timeout:5000, contextCodeGeneration:{strings:false, wasm:false}
  });
}
const {T, editor} = geometry();
const kinds = ['tube','oval','cone','frustum','sphere','ell','dome','egg','drop',
  'capsule','angled','vaulted'];
const base = {w:412.5, h:645, d:306, a:42, n:7, vent:false, grid:0, plane:2,
  slice:50, sx:50, sy:43, sz:50, px:50, py:75, pz:50};
const pi = Math.PI;
const exactTolerance = 1e-8, meshTolerance = .006;
const relative = (x, ref) => Math.abs(x/ref - 1);
const saved = s => T.clean(JSON.parse(JSON.stringify(s)));

// Independent references for circumscribed cylinders. Reconstruct the inner
// volume by signed tetrahedra and check every joint in both 3D surfaces.
const vsub=(a,b)=>a.map((x,i)=>x-b[i]);
const norm=a=>Math.hypot(...a);
const scalar=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const vector=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
function close(value,ref,tol=1e-5){
  assert.ok(Math.abs(value-ref)<=tol, value+' vs '+ref);
}
function surfacePoint(f,p,d){
  return f.origin.map((o,i)=>o+p.x*f.u[i]+p.y*f.v[i]-d*f.n[i]);
}
let checks=0,joints=0;
function plan(kind,N,pad,a=base.a,stretch){
  const shape29=saved({...base,w:400,h:560,d:345,kind,pad,segments:N,a,stretch});
  const pyramid=['tower','taper','tetra'].includes(kind);
  if(!pyramid)assert.equal(shape29.segments,N);
  const t=18, air=T.shape(shape29), [w,h,d]=air.span.map(s=>s+2*t);
  const q={shape29,t,w,h,d,x:w/2,y:h/2,diam:90,cut:77};
  const z=editor.segmentPlan(q);
  const original=editor.calc(q).L;
  assert.ok(z.volume>=original-1e-7 && z.parts.length>=(kind==='tetra'?4:5));
  if(pyramid){
    const [u,v,y]=air.span,r=a/100;
    const ideal=u*v*y*(kind==='tetra'?1/6:kind==='tower'?1/3:(1+r+r*r)/3)/1e6;
    close(z.volume,ideal,1e-7);
    assert.equal(z.parts.length,{tower:5,taper:6,tetra:4}[kind]);
    const b=editor.calc(q);
    b.bounds.span.forEach((e,i)=>close(e,z.span[i]));
    for(const f of z.parts)for(const edge of f.inner){
      const v=surfacePoint(f,edge,t);close(scalar(f.n,v),f.h);
      close(scalar(f.n,surfacePoint(f,edge,0))-scalar(f.n,v),t);
    }
  }
  assert.equal(editor.segmentPlan(q),z);
  let mm3=0;
  for(const f of z.parts){
    assert.ok(f.w>0 && f.hgt>0);
    for(const side of ['outer','inner']){
      const delta=side==='outer'?0:t,edges=f[side];
      const points=edges.map(e=>surfacePoint(f,e,delta));
      if(delta)for(let i=1;i<points.length-1;i++)
        mm3-=scalar(points[0],vector(points[i],points[i+1]))/6;
      edges.forEach((e,i)=>{
        const g=z.parts[e.to-1],peer=g[side].findIndex(x=>x.to===f.id);
        const start=points[i],end=points[(i+1)%points.length];
        assert.ok(peer>=0);
        close(norm(vsub(start,surfacePoint(g,g[side][(peer+1)%g[side].length],delta))),0);
        close(norm(vsub(end,surfacePoint(g,g[side][peer],delta))),0);
        close(e.length,norm(vsub(start,end)));
        close(e.angle,g[side][peer].angle);
        close(Math.cos(e.angle*pi/90),scalar(f.n,g.n));
        assert.ok(e.angle>0 && e.angle<90 && e.length>0);
        assert.ok(e.x>=-1e-6&&e.y>=-1e-6&&e.x<=f.w+1e-6&&e.y<=f.hgt+1e-6);
        if(delta){
          // A point on the extrapolated outer edge must be further from
          // this projected inner vertex by t*tan(bevel).
          const out=f.outer.find(a=>a.to===e.to);
          if(out){
            const next=f.outer[(f.outer.indexOf(out)+1)%f.outer.length];
            const gap=((e.x-out.x)*(out.y-next.y)+(e.y-out.y)*(next.x-out.x))/out.length;
            close(gap,t*Math.tan(e.angle*pi/180));
          }
        }
        joints++;
      });
    }
  }
  close(mm3/1e6,z.volume,1e-7);
  if(pyramid)close(original,z.smooth,1e-7);else assert.equal(original,z.smooth);
  if(pad){
    const f=z.parts[0],v=surfacePoint(f,f.holes[0],0);
    [q.x-t,q.y-t,-t].forEach((x,i)=>close(v[i],x));
  }
  checks++;
  return z;
}
for(const n of [8,12,16,20,24]){
  for(const k of ['tube','barrel','semi']){
    const z=plan(k,n), r=200, h=k==='barrel'?345:560;
    const factor=k==='semi'?345/400:1;
    close(z.volume,n*r*r*Math.tan(pi/n)*h*factor/1e6,1e-7);
    if(k!=='semi'){
      assert.equal(z.parts.length,n+2);
      const f=z.parts[2];
      for(const e of f.outer) close(e.angle,e.to<=2?45:180/n);
      const chord=2*(r+18)*Math.tan(pi/n);
      const dims=[f.w,f.hgt].sort((a,b)=>a-b);
      // A barrel may use rotated stock axes, so verify actual edge lengths.
      for(const e of f.outer)close(e.length,e.to<=2?chord:h+36);
      if(k==='tube')close(dims[0],chord);
    }
  }
}
for(const k of kinds)for(const cut of [1,25,49]){
  plan(k,12,cut);
  plan(k,16,cut,k==='drop'?95:58,[1.08,.94,1.15]);
}
for(const k of ['tower','taper','tetra'])for(const a of [25,60,93]){
  plan(k,undefined,undefined,a);
  plan(k,undefined,undefined,a,[1.1,.78,1.25]);
}
assert.throws(()=>saved({...base,kind:'tube',segments:9}));
assert.ok(!('segments' in saved({...base,kind:'tube'})));
console.log('PASS',checks,'segmented plans,',joints,'edge checks, nominal tolerance 1e-5 mm, volume 1e-7 L');
