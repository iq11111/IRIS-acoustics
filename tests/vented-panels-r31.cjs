// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const wall=require('../src/geometry/panel-shell-r29.cjs');
const plate=require('../src/geometry/panel-response-r30.cjs');
const {solveProject}=require('../src/core/vented-project.cjs');
const fixture=require('./panel-shell-r29.json');
const q={...fixture.params,vent:true,portWall26:'back',px:425,py:136};
const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<2e-12*Math.max(1,Math.abs(b)),a+' vs '+b);
const vector=(v,a)=>a.forEach((x,i)=>near(v[i],x));
const model=(m={},p=q,rho=1400)=>wall.vented(p,m,solveProject,rho);
const pi=Math.PI,cut=pi*.038**2,air=pi*.035**2,gross=.474*.354*.374,net=gross-q.disp*.001-cut*.156;
test('each outward normal, shell partition, offset bore and mounting seat',()=>{
  const before=JSON.stringify(q);
  for(const f of wall.faces)for(const t of [10,18,24]){
    const g=model({[f]:t}),p=g.port;
    const dim=k=>(f===k?t:18)/1000;
    const [l,r,u,b,a,z]=wall.faces.map(dim);
    vector(g.lo,[-l,-u,-a]);vector(g.hi,[.474+r,.354+b,.374+z]);
    const W=.474+l+r,H=.354+u+b,D=.374+a+z;
    vector(g.outer,[W,H,D]);vector(g.inside,[.474,.354,.374]);
    vector(g.seat.center,[.194,.177,-.018]);near(g.seat.motorEnd,.124);
    vector(p.inner,[.407,.118,.218]);vector(p.mouth,[.407,.118,.374+z]);
    vector(p.local,[.407+l,.118+u]);near(p.edge,.029);near(p.length,.156+z);
    near(p.displaced,cut*.156);near(g.gross,gross);near(g.net,net);
    near(p.stock,(cut-air)*(.156+z));near(p.kg,p.stock*1400);
    const values=plate.evaluate(g,'back',q,{support:'SSSS',illustrate:true});
    assert.equal(values.reason,'port');assert.ok(!('f11_Hz' in values||'centre_m' in values));
    near(values.panel_kg,(W*H-cut)*z*720);
    const frontCut=pi*.115**2*.018+pi*.1375**2*(a-.018);
    near(values.shell_kg,(W*H*D-gross-frontCut-cut*z)*720);
    assert.equal(plate.evaluate(g,'front',q).reason,'front');
    if(t===18)for(const side of ['left','right','top','bottom'])
      assert.ok(plate.evaluate(g,side,q,{support:'SSSS',illustrate:true}).f11_Hz>0)
  }
  assert.equal(JSON.stringify(q),before)
});
test('WaveCore vs air compliance and inertance, actual end convention and constant displacement',()=>{
  const rho=1.204,C=net/(rho*343**2);
  const start=solveProject(q);
  near(start.alignment.fb_Hz,model().port.fb);
  for(const end of [0,.732,.9])for(const t of [10,18,24]){
    const p=model({left:10,bottom:24,front:10,back:t},{...q,end}).port;
    const L=(156+t)/1000+end*.07,M=rho*L/air;
    near(p.effective,L);near(p.fb,1/(2*pi*Math.sqrt(M*C)));
    near(p.fb,model({back:t},{...q,end,px:420,py:163}).port.fb);
    near(p.correction,end*.07)
  }
  assert.ok(model({back:10}).port.fb>model().port.fb&&model().port.fb>model({back:24}).port.fb)
});
test('unsupported faces, real overlap, marginal clearances, invalid density, adapter mismatch',()=>{
  const reject=(params,key)=>assert.throws(()=>model({},{...q,...params}),new RegExp('wall[.]'+key));
  for(const p of [{portWall26:'diagonal'},{pd:0},{ph29:82},{flare29:{in:1}},{fill:'2'},
      {slot:true},{ports20:[{}]},{pl:18},{flex13:{}}])reject(p,'tube');
  for(const p of [{shape29:{}},{twin21:{}},{rib:true}])reject(p,'scope');
  reject({px:212,py:195,pl:300},'overlap'); // z=.092 < motor end .124
  reject({px:454},'edge');reject({pl:323},'space');
  assert.ok(model({},{...q,px:453.99,pl:322}).port.fb>0);
  assert.throws(()=>model({front:25}),/wall.deep/);
  for(const v of [0,-1,NaN,Infinity,'1400'])assert.throws(()=>model({},q,v),/wall.density/);
  assert.equal(model({},q,null).port.kg,null);
  assert.throws(()=>wall.vented(q,{back:24},()=>solveProject(q)),/wall.alignment/)
});
test('strict schemas and no port migration on reopen',()=>{
  const doc={base:{...fixture,params:q},schema:wall.ventSchema,panels_mm:{left:10,back:24},tube_kg_m3:null};
  const read=(d,decode=b=>b.params)=>wall.read(d,decode,solveProject);
  assert.deepEqual(read(JSON.parse(JSON.stringify(doc))).mm,doc.panels_mm);
  assert.throws(()=>read(doc,b=>({...b.params,pl:240})),/wall.tube/);
  const {tube_kg_m3,...incomplete}=doc;
  for(const d of [incomplete,{...incomplete,schema:wall.schema},{...doc,extra:true},{...doc,base:fixture}])
    assert.throws(()=>read(d),/wall[.]/)
});

test('offset moves with panel origins only, no assumed tube density or mutated base',()=>{
  const input=Object.freeze({...q,px:413,py:287});
  const g=model({left:10,top:24,back:10,front:24},input,null);
  vector(g.port.local,[.405,.293]);
  vector(g.port.inner,[.395,.269,.218]);
  vector(g.port.mouth,[.395,.269,.384]);
  vector(g.seat.local,[.204,.201]);
  near(g.seat.rebate,.006);
  assert.equal(g.port.kg,null);
  near(g.port.fb,model({back:10}).port.fb)
});
