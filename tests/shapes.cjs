'use strict';
// node tests/shapes.cjs
// Check gross cavity volumes before driver, port, brace and fill corrections.
// Run only trusted local source. The UI file ends with the function prologue.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

function solidTools() {
  const read = file => fs.readFileSync(path.resolve(__dirname, '../src', file), 'utf8');
  const lead = read('ui/project.01.inc.js');
  const start = lead.lastIndexOf('function solidTools18(){');
  assert.ok(start >= 0, 'Missing solidTools18 prologue');
  const code = lead.slice(start) + '\n' + read('geometry/shapes.01.inc.js');
  return vm.runInNewContext(code + '\nsolidTools18()', {TextDecoder}, {
    timeout: 5000, contextCodeGeneration: {strings: false, wasm: false}
  });
}
const T = solidTools();
const pi = Math.PI;
const defaults = {vent:false, grid:0, plane:2, slice:50, sx:50, sy:43, sz:50, px:50, py:75, pz:50};
const fixtures = [
  {w:438, h:640, d:361, a:60, n:7},
  {w:201.5, h:384.25, d:437.5, a:5, n:3},
  {w:312.4, h:827.8, d:171.9, a:95, n:10},
  {w:550, h:550.5, d:240, a:42, n:12},
  {w:69, h:157, d:201, a:73.5, n:32}
];

// Unit circumradius. 'regular' uses circumdiameter, 'prism' fits an XZ rectangle.
// The extrema in X and Z depend on which axes intersect opposite vertices.
const polygonArea = n => n * Math.sin(pi / n) * Math.cos(pi / n);
function polygonFraction(n) {
  const x = n % 2 ? 1 + Math.cos(pi / n) : 2;
  const z = n % 2 ? 2 * Math.cos(pi / (2*n)) : n % 4 ? 2 * Math.cos(pi / n) : 2;
  return polygonArea(n) / (x * z);
}

// The egg and drop have a quartic cross-section area as a function of height.
// Boole's five-point rule integrates this polynomial exactly. Normalize at
// the stationary point inside [-1,1] to respect the specified maximum diameter.
function roundedFraction(t) {
  const area = x => (1 - x*x) * (1 - t*x)**2;
  const peak = (1 - Math.sqrt(1 + 8*t*t)) / (4*t);
  return (7*area(-1) + 32*area(-.5) + 12*area(0) + 32*area(.5) + 7*area(1)) /
    (90 * area(peak));
}

// Expected values in mm³. Linear slopes use the mean cross-section.
// Simpson's rule is exact for the quadratic sections of pyramidal frusta.
function reference({w,h,d,a,n}) {
  const k = a / 100, b = w*h*d, r = w/2, circle = pi*r*r, ball = 4*pi*r**3/3;
  const wedge = b*(1+k)/2;
  const frustum = (1 + 4*((1+k)/2)**2 + k*k)/6;
  return {
    box:b, cube:w**3, square:w*w*h, wedge, front:wedge, twin:wedge,
    half:(b+wedge)/2, tri:b/2, trap:wedge, corner:b/2,
    corner5:b - h*(w*(1-k))*(d*(1-k))/2,
    bevel:b - 4*h*(w*k/2)*(d*k/2)/2, slant:w*h*(d-d*k/2),
    tower:b/3, taper:b*frustum, tetra:b/6,
    prism:b*polygonFraction(n), hex:b*3/4, oct:b*Math.SQRT1_2,
    regular:polygonArea(n)*r*r*h,
    tube:circle*h, barrel:circle*d, oval:pi*w*d*h/4, semi:pi*(w/2)*d*h/2,
    cone:circle*h/3, frustum:circle*h*frustum,
    sphere:ball, ell:4*pi*(w/2)*(d/2)*(h/2)/3,
    drop:circle*h*roundedFraction(k), egg:circle*h*roundedFraction(.32),
    dome:ball/2, capsule:circle*(h-w)+ball, vaulted:circle*(h-r)+ball/2,
    angled:circle*(h+h*k)/2
  };
}

let volumeChecks=0, meshChecks=0, maxError=0, maxMeshError=0;
// Integrate x over signed projections onto YZ. This checks the actual surface
// separately because smooth solids use their analytical volume for acoustics.
function meshLitres({v,f}) {
  let total=0;
  for (const [ia,ib,ic] of f) {
    const [x,y,z]=v[ia], [X,Y,Z]=v[ib], [u,V,W]=v[ic];
    const projectedArea=((Y-y)*(W-z)-(V-y)*(Z-z))/2;
    total+=projectedArea*(x+X+u)/3;
  }
  return Math.abs(total)/1e6;
}
const curved = new Set(['tube','barrel','oval','semi','cone','frustum','sphere','ell',
  'drop','egg','dome','capsule','angled','vaulted']);
function check(input, mm3) {
  const {kind} = input;
  const mesh = T.shape(T.clean({...defaults, ...input}));
  const expected = mm3/1e6;
  const relative = Math.abs(mesh.L/expected - 1);
  const surfaceError = Math.abs(meshLitres(mesh)/expected - 1);
  const label = kind + ' ' + input.a + '% n=' + input.n;
  assert.ok(relative <= 1e-10, label + ' volume expected ' + expected + ' L, got ' + mesh.L);
  // Polygonal approximation of curved surfaces can underfill the exact solid.
  assert.ok(surfaceError <= (curved.has(kind) ? .005 : 1e-10),
    label + ' triangulated volume differs by ' + (surfaceError*100) + '%');
  maxError = Math.max(maxError,relative);
  maxMeshError = Math.max(maxMeshError,surfaceError);
  volumeChecks++;
  meshChecks++;
}

const kinds = Object.keys(T.catalog).sort();
assert.deepEqual(kinds,[...Object.keys(reference(fixtures[0])),'cad'].sort());
for (const fixture of fixtures) {
  for (const [kind,mm3] of Object.entries(reference(fixture))) check({...fixture,kind},mm3);
}

// A translated right tetrahedron with intercepts 12, 25 and 40, in source units.
// No precomputed triangle meshes, measurements or external STL files are needed.
function tetra(scale=1, shift=0) {
  const vertices = [[0,0,0],[12,0,0],[0,25,0],[0,0,40]].map(p =>
    p.map((x,i) => x*scale + [410,-800,350][i] + shift));
  return [[0,2,1],[0,1,3],[0,3,2],[1,2,3]].map(face => face.map(i => vertices[i]));
}
function ascii(tris) {
  const faces = tris.map(tri => 'facet normal 0 0 0\nouter loop\n' +
    tri.map(p => 'vertex ' + p.join(' ')).join('\n') + '\nendloop\nendfacet');
  return new TextEncoder().encode('solid test\n'+faces.join('\n')+'\nendsolid test\n').buffer;
}
function binary(tris) {
  const buf = new ArrayBuffer(84 + tris.length*50), view = new DataView(buf);
  view.setUint32(80,tris.length,true);
  tris.forEach((face,i) => face.flat().forEach((value,k) =>
    view.setFloat32(96+50*i+4*k,value,true)));
  return buf;
}
const tetraVolume = 12*25*40/6;
for (const encode of [ascii,binary]) {
  for (const unit of [1,10,25.4,1000]) {
    // Keep every edge inside the importer's size limits, including metres.
    const scale = unit === 1000 ? 1/8 : 1;
    const cad = T.readSTL(encode(tetra(scale)),unit,false);
    check({...fixtures[0],kind:'cad',cad}, tetraVolume * (scale*unit)**3);
  }
  // With two nested shells the selected air volume is just the inner solid.
  const nested = encode([...tetra(2), ...tetra(1,1)]);
  const cad = T.readSTL(nested,10,true);
  check({...fixtures[0],kind:'cad',cad}, 2e6);
  assert.throws(() => T.readSTL(nested,10,false), /оболочк/);
  const open = tetra();
  open[0][0] = open[0][0].map(x => x+1);
  assert.throws(() => T.readSTL(encode(open),10,false), /край|щель/);
}
console.log('PASS', kinds.length, 'shapes including ASCII/binary STL,', volumeChecks,
  'gross volumes and', meshChecks, 'mesh volumes. Max relative errors',
  maxError.toExponential(3), 'and', maxMeshError.toExponential(3));
