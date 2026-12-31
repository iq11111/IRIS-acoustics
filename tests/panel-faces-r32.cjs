// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const shell=require('../src/geometry/panel-shell-r29.cjs');
const plate=require('../src/geometry/panel-response-r30.cjs');
const {solveProject}=require('../src/core/vented-project.cjs');
const base=require('./panel-shell-r29.json');
const pi=Math.PI, S=pi*.035**2, cut=pi*.038**2;
const net=.474*.354*.374-base.params.disp/1000-cut*.156;
const near=(v,t)=>assert.ok(Math.abs(v-t)<2e-12*Math.max(1,Math.abs(t)),v+' vs '+t);
function mm(v,expected){assert.equal(v.length,expected.length);v.forEach((x,i)=>near(x,expected[i]/1000))}
// Independent points, mm relative to the inner front/top/left corner.
// A transverse panel is also changed, keeping its inside face fixed.
const rows=[
 ['front',425,136,'left',[407,118,156],t=>[407,118,-t],[417,136],[417,136],218],
 ['back',425,136,'left',[407,118,218],t=>[407,118,374+t],[417,136],[417,136],218],
 ['left',273,136,'front',[156,118,255],t=>[-t,118,255],[255,118],[265,136],318],
 ['right',273,136,'front',[318,118,255],t=>[474+t,118,255],[255,118],[265,136],318],
 ['top',198,283,'left',[180,156,265],t=>[180,-t,265],[190,265],[190,283],198],
 ['bottom',198,283,'left',[180,198,265],t=>[180,354+t,265],[190,265],[190,283],198]
];
const make=(portWall26,px,py)=>({...base.params,vent:true,portWall26,px,py});
for(const [face,x,y,perp,inner,out,local,outer,gap] of rows)test(face+' fixed end, cut, material and M/C',()=>{
  const q=Object.freeze(make(face,x,y));
  for(const t of [10,18,24]){
    const thickness={[perp]:10,[face]:t};
    const g=shell.vented(q,thickness,solveProject,1400),v=g.port;
    mm(v.inner,inner);mm(v.mouth,out(t));mm(v.local,local);mm(v.outer,outer);
    mm(g.seat.center,[194,177,-18]);near(g.net,net);near(v.clearance,gap/1000);
    const length=(156+t)/1000;
    near(Math.hypot(...v.inner.map((a,i)=>v.mouth[i]-a)),length);
    near(v.length,length);near(v.reach,.156);near(v.displaced,.156*cut);
    near(v.kg,1400*length*(cut-S));
    const M=1.204*(length+.732*.07)/S,C=net/(1.204*343**2);
    near(v.fb,1/(2*pi*Math.sqrt(M*C)));
    if(t===18)near(v.fb,solveProject(q).alignment.fb_Hz);
    const closed=shell.geometry({...q,vent:false},thickness);
    for(const f of shell.faces){
      near(g.boards[f].solid_m3,closed.boards[f].solid_m3-(f===face?cut*t/1000:0));
      const p=plate.evaluate(g,f,q,{support:'SSSS',illustrate:true});
      near(p.panel_kg,g.boards[f].solid_m3*720);
      if(f===face||f==='front')assert.ok(!('D_Nm' in p||'f11_Hz' in p||'centre_m' in p))
    }
    if(face==='front'){
      near(g.seat.ring,Math.max(18-t,0)/1000);near(g.seat.rebate,Math.max(t-18,0)/1000);
      const actual=g.boards.front.solid_m3+g.seat.ring_m3;
      near(actual,(.502*.390-cut)*t/1000-pi*(.115**2*.018+.1375**2*(t-18)/1000))
    }
  }
});
test('retain explicit face and omitted v29 front, no relocation',()=>{
  const q=make('front',425,136);delete q.portWall26;
  const record={schema:shell.ventSchema,base:{...base,params:q},panels_mm:{front:10},tube_kg_m3:null};
  const read=k=>shell.read(record,b=>({...b.params,portWall26:k}),solveProject);
  assert.equal(read('front').q.portWall26,'front');
  assert.throws(()=>read('back'),/wall.tube/);
  const copy=structuredClone(record);copy.base.params.portWall26='back';
  assert.deepEqual(shell.read(copy,b=>b.params,solveProject).mm,record.panels_mm)
});
test('reject flange/seat, motor clearance, board seam and opposite wall violations atomically',()=>{
  function reject(q,m,why){
    const before=JSON.stringify([q,m]);
    assert.throws(()=>shell.vented(q,m,solveProject),new RegExp('wall[.]'+why));
    assert.equal(JSON.stringify([q,m]),before)
  }
  for(const front of [10,24])reject(make('front',376,195),{front},'overlap');
  reject({...make('left',92,195),pl:310},{left:10},'overlap');
  reject({...make('top',212,126),pl:220},{top:24},'overlap');
  reject({...make('right',222,195),ventMin:50},{right:18},'overlap');
  reject(make('bottom',212,56),{front:10},'edge');
  reject({...make('right',273,136),pl:423},{right:10},'space');
  reject({...make('top',198,283),pl:303},{top:24},'space');
  reject(make('front',425,136),{front:25},'deep')
});
