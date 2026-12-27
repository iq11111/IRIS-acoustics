'use strict';
// node tests/platforms.cjs
// Independent reference calculations for the flat front cut on curved cabinets.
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
  const source = [lead.slice(start), read('geometry/shapes.01.inc.js'),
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

// Only eggs and drops require quadrature. Split at the widest latitude so
// even the shallowest cut cannot be missed by the initial Simpson samples.
function integral(f, a, b, tol=1e-12, depth=26) {
  const m = (a+b)/2, h = (b-a)/6;
  const coarse = h*(f(a)+4*f(m)+f(b));
  const fine = h/2*(f(a)+4*f((a+m)/2)+2*f(m)+4*f((m+b)/2)+f(b));
  if (Math.abs(fine-coarse) <= 15*tol || !depth) return fine+(fine-coarse)/15;
  return integral(f,a,m,tol/2,depth-1) + integral(f,m,b,tol/2,depth-1);
}

function reference({kind,w,h,d,pad=0,a}) {
  const p = pad/100, k = a/100, r = w/2;
  const D = kind==='oval'||kind==='ell' ? d : w;
  const H = kind==='sphere' ? w : kind==='dome' ? r :
    kind==='angled' ? h*(1-(1-k)*p) : h;
  // Project the cut onto a unit disk with z in [-1,1]. Keep z >= -c.
  const c = 1-2*p, chord = Math.sqrt(1-c*c);
  const area = pi-Math.acos(c)+c*chord;
  const cylinder = r*(D/2)*area;
  // A spherical cap of relative depth p occupies p²(3-2p) of a ball.
  const ball = 4*pi*r**3/3*(1-p*p*(3-2*p));
  function volume() {
    switch (kind) {
      case 'tube': case 'oval': return h*cylinder;
      case 'sphere': return ball;
      case 'ell': return ball*h*d/(w*w);
      case 'dome': return ball/2;
      case 'capsule': return ball+(h-w)*cylinder;
      case 'vaulted': return ball/2+(h-r)*cylinder;
      case 'angled': {
        // The roof is lower at the rear. Its linear term uses the first
        // moment of the retained disk about the original centre.
        const firstMoment = 2*chord**3/3;
        return h*r*r*((1+k)*area-(1-k)*firstMoment)/2;
      }
      case 'cone': case 'frustum': {
        const top = kind==='cone' ? 0 : k;
        // Antiderivative of the removed circular segment with respect to
        // section radius. The radius is linear in height on a frustum.
        const cut = x => x<=c+Number.EPSILON ? 0 : (x**3*Math.acos(c/x) -
          2*c*x*Math.sqrt(x*x-c*c) + c**3*Math.acosh(x/c))/3;
        return h*r*r*(pi*(1+top+top*top)/3 - (cut(1)-cut(top))/(1-top));
      }
      case 'egg': case 'drop': {
        const t = kind==='egg' ? .32 : k;
        const peak = (1-Math.sqrt(1+8*t*t))/(4*t);
        const profile = x => (1-x*x)*(1-t*x)**2;
        const section = x => {
          const u = profile(x)/profile(peak);
          const cut = u<=c*c ? 0 : u*Math.acos(c/Math.sqrt(u))-c*Math.sqrt(u-c*c);
          return pi*u-cut;
        };
        return h*r*r/2*(integral(section,-1,peak)+integral(section,peak,1));
      }
      default: assert.fail('No reference for '+kind);
    }
  }
  return {span:[w,H,D*(1-p)], L:volume()/1e6};
}

// Check the mesh itself, independently of its reported analytical volume.
// Each undirected edge must occur twice, with opposite traversal directions.
function inspect({v,f}, expected, label) {
  const edges = new Map(), used = new Set(), min = [Infinity,Infinity,Infinity];
  const max = [-Infinity,-Infinity,-Infinity];
  let flux = 0, faceArea = 0;
  for (const point of v) for (let i=0; i<3; i++) {
    min[i]=Math.min(min[i],point[i]);
    max[i]=Math.max(max[i],point[i]);
  }
  expected.forEach((value,i) => {
    assert.ok(Math.abs(min[i])<1e-7 && Math.abs(max[i]-value)<1e-6,
      label+' mesh extent '+i+' '+[min[i],max[i]]+' expected 0,'+value);
  });
  for (const tri of f) {
    assert.equal(tri.length,3,label);
    for (let i=0; i<3; i++) {
      const a=tri[i], b=tri[(i+1)%3];
      assert.ok(Number.isInteger(a) && a>=0 && a<v.length && a!==b,label+' index');
      used.add(a);
      const key = Math.min(a,b)*v.length+Math.max(a,b);
      const direction = a<b ? 1 : -1;
      if (!edges.has(key)) edges.set(key,direction);
      else {
        assert.equal(edges.get(key),-direction,label+' edge winding or duplicate');
        edges.set(key,0);
      }
    }
    const [[x,y,z],[X,Y,Z],[u,V,W]] = tri.map(i=>v[i]);
    const nx = (Y-y)*(W-z)-(V-y)*(Z-z), ny = (Z-z)*(u-x)-(W-z)*(X-x);
    const nz = (X-x)*(V-y)-(u-x)*(Y-y);
    assert.ok(Math.hypot(nx,ny,nz)>1e-10,label+' degenerate facet');
    // Signed first moment over projections onto XY.
    flux += nz*(z+Z+W)/6;
    if (Math.max(z,Z,W)<1e-8) {
      // A folded triangle fan can have paired edges but no physical face.
      assert.ok(faceArea*nz>=0,label+' overturned front triangle');
      faceArea += nz/2;
    }
  }
  for (const winding of edges.values()) assert.equal(winding,0,label+' open edge');
  assert.equal(used.size-edges.size+f.length,2,label+' Euler characteristic');
  assert.ok(Math.abs(faceArea)>1e-6,label+' missing flat face');
  assert.ok(faceArea*flux<0,label+' inconsistent front orientation');
  return Math.abs(flux)/1e6;
}

let count=0, worst=0, worstMesh=0;
function check(s, expected, label) {
  const mesh = T.shape(s);
  for (let i=0; i<3; i++) assert.ok(Math.abs(mesh.span[i]-expected.span[i])<1e-6,
    label+' span '+i+' expected '+expected.span[i]+', got '+mesh.span[i]);
  const err = relative(mesh.L,expected.L);
  assert.ok(err<=exactTolerance,label+' expected '+expected.L+' L, got '+mesh.L);
  const surface = inspect(mesh,expected.span,label);
  const meshErr = relative(surface,expected.L);
  assert.ok(meshErr<=meshTolerance,label+' mesh volume error '+meshErr*100+'%');
  worst=Math.max(worst,err);
  worstMesh=Math.max(worstMesh,meshErr);
  count++;
  return mesh.L;
}
function reopen(s, expected) {
  const t = 18, scale = [1.13,.91,1.24];
  const [W,H,D] = expected.span.map((x,i)=>x*scale[i]);
  const q = {shape29:s, w:W+2*t, h:H+2*t, d:D+2*t, t, vent:s.vent};
  const L = expected.L*scale[0]*scale[1]*scale[2];
  const label = s.kind+' resized';
  assert.ok(relative(editor.calc(q).L,L)<=exactTolerance,label+' editor volume');
  // Exercise the real resize -> reopen -> save path twice to detect double clipping.
  for (let pass=1; pass<=2; pass++) {
    q.shape29 = saved(editor.start(q));
    assert.equal(q.shape29.pad,s.pad,label+' lost cut');
    check(q.shape29,{span:[W,H,D],L},label+' pass '+pass);
  }
}
for (const kind of kinds) {
  const original = {...base,kind};
  let previous = T.shape(saved(original)).L;
  assert.ok(relative(previous,reference(original).L)<exactTolerance,kind+' original');
  for (const pad of [1,10,25,40,49]) {
    const input = {...original,pad}, s = saved(input);
    const label = kind+' '+pad+'%';
    assert.equal(s.pad,pad,label+' lost cut');
    const expected = reference(input), L = check(s,expected,label);
    assert.ok(L<previous,label+' volume must decrease');
    previous=L;
    if (pad===25) reopen(s,expected);
  }
}
// Tangency to existing ring vertices, a steep roof, and a narrow drop
// with an opening near the central plane.
for (const sample of [
  {kind:'frustum',a:42,pad:29},
  {kind:'frustum',a:93,pad:3.5},
  {kind:'angled',a:5,pad:49},
  {kind:'drop',a:95,pad:49}
]) {
  const input = {...base,...sample};
  check(saved(input),reference(input),sample.kind+' a='+sample.a+' cut='+sample.pad+'%');
}
// At these tapers the widest latitude coincides with an existing mesh ring.
// Inserting that ring again used to generate a band of zero-area triangles.
for (let i=1; i<=6; i++) {
  const u = Math.sin(i*pi/40), a = 100*u/(1-2*u*u);
  const input = {...base,kind:'drop',a,pad:25};
  check(saved(input),reference(input),'drop latitude '+i);
}
console.log('PASS',kinds.length,'curved shapes,',count,
  'closed meshes and reference volumes including repeated saves, max relative errors',
  worst.toExponential(3),'volume,',worstMesh.toExponential(3),'mesh');
