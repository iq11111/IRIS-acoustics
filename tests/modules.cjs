// SPDX-License-Identifier: AGPL-3.0-only
// Node, no VM DOM stubs. Run after python3 tools/editions.py.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const crypto=require('node:crypto');
const kit=require('../src/modules/kit.cjs'),api=require('../src/modules/registry.cjs');
const sealed=require('../src/modules/box-sealed.cjs').builtIn();
const vented=require('../src/modules/box-vented.cjs').builtIn();
const room=require('../src/modules/axial.cjs').builtIn();
const view=require('../src/ui/curve3a.cjs');
const box=kit.rect(),full=kit.setup([box,sealed,vented,room]),compact=kit.setup([box,sealed,vented]);
const specs=[sealed,vented],registry=full.registry;
const clone=x=>JSON.parse(JSON.stringify(x));
const get=(d,x)=>d.modules.find(i=>i.id===x);
const on=(d,id,x)=>{const a=clone(d);get(a,id).enabled=x;return a};
const sample=full.start(),fi={...sample,active:'box.vented'};
const has=code=>err=>err.code===code;
function changed(mod,kv){
  return {...mod,meta:{...mod.meta,...kv}};
}
test('typed manifests, exact versions, deterministic DAG compiled without invoking any solver',()=>{
  const r=api.create([vented,sealed,room,box]);
  assert.deepEqual(r.list.map(m=>m.id),['geometry.rect','box.vented','box.sealed','environment.axial']);
  for(const m of r.list){
    assert.equal(m.api,'iris.ema/1');assert.equal(m.version,'1.0.0');
    for(const k of ['features','inputs','outputs','types','labels'])assert(m[k].length>0&&Object.isFrozen(m[k]));
  }
  assert.throws(()=>r.list[0].inputs[0]='changed',TypeError);
  const x={id:'geometry.rect',version:'1.0.0'},dep={...x,id:'box.sealed'};
  for(const [code,modules] of [
    ['EMPTY_REGISTRY',[]],['DUPLICATE_MODULE',[box,box]],['DEPENDENCY_VERSION',[sealed]],
    ['MODULE_ID',[changed(box,{id:'../script.js'})]],['MODULE_API',[changed(box,{api:'iris.ema/2'})]],
    ['VERSION',[changed(box,{version:'future'})]],['MANIFEST',[changed(box,{features:[]})]],
    ['DEPENDENCY_CYCLE',[changed(box,{requires:[dep]}),sealed]],
    ['DEPENDENCY_VERSION',[changed(box,{version:'1.0.1'}),sealed]],
    ['DUPLICATE_DEPENDENCY',[box,changed(vented,{requires:[x,x]})]],
    ['UPSTREAM_DEPENDENCY',[room,changed(sealed,{requires:[{...dep,id:'environment.axial'}]})]]
  ])assert.throws(()=>api.create(modules),has(code),code);
});
test('sealed and vented results are identical in all static profiles sharing that model, including every field & CSV',()=>{
  for(const spec of specs){
    const id=spec.meta.id;
    const run=registry.run({...sample,active:id});
    assert.deepEqual(run.executed,['geometry.rect',id]);
    const reference=run.result;
    assert.equal(reference.rows.length,513);assert.equal(reference.schema,spec.meta.outputs[0]);
    const descriptor=registry.list.find(x=>x.id===id);
    for(const variant of [compact,kit.setup([box,spec]),full]){
      const project=variant.start(spec.initial());
      const deployed=variant.registry.run(project);
      assert.deepEqual(deployed.result,reference);
      assert.equal(view.csv(deployed.result,descriptor),view.csv(reference,descriptor));
      assert.equal(view.csv(deployed.result).trim().split('\r\n').length,514);
      for(const row of view.csv(reference,descriptor).trim().split('\r\n').slice(1))assert(row.split(',').every(t=>t!==''&&Number.isFinite(+t)));
      assert(!project.modules.some(p=>p.id.startsWith('box.')&&p.id!==id),'no synthetic second model in snapshot');
    }
    const e=clone(spec.initial());e.geometry.kind='freeform';
    assert.throws(()=>full.start(e),/GEOMETRY_MISMATCH/);
    const r=clone(spec.initial());r.schema='unsupported';
    assert.throws(()=>full.start(r),/MODEL_UNAVAILABLE/);
  }
});
test('model disabled halts calculation, preserves settings incl. port, no work is sent to inactive modules',()=>{
  const calls=[];
  const observed=api.create([box,room,sealed,vented].map(x=>({...x,compute(...args){calls.push(x.meta.id);return x.compute(...args)}})));
  const disabled=on(fi,'box.vented',false);
  assert(!observed.run(disabled).result);
  assert(!observed.run(on(fi,'geometry.rect',false)).result);
  assert.deepEqual(calls,[]);
  const again=observed.open(observed.save({doc:disabled}));
  assert.deepEqual(get(again.doc,'box.vented').data,get(fi,'box.vented').data);
  const a=observed.run(on(again.doc,'box.vented',true));
  assert.deepEqual(calls,['geometry.rect','box.vented']);calls.length=0;
  const b=observed.run(on(fi,'box.sealed',false));
  assert.deepEqual(a.result,b.result);
  assert.deepEqual(calls,['geometry.rect','box.vented']);
  const z=clone(fi);get(z,'box.sealed').data.driver.count=0;
  assert.deepEqual(a.result,observed.run(z).result);
  assert.throws(()=>observed.run({...z,active:'box.sealed'}),has('TOPOLOGY'));
});
test('room on/off/on computes only the requested overlay. No SPL correction and no mutation of the base',()=>{
  for(const d of [fi,sample]){
    const x=on(d,'environment.axial',true),a=registry.run(x);
    assert.deepEqual(a.executed,['geometry.rect',d.active,'environment.axial']);
    const xHz=a.extras['environment.axial'].first_Hz;
    assert.equal(xHz.length,3);
    for(const [axis,exact] of [343/8,343/10,343/5.4].entries()){
      // c/2 * hypot(1/d,0,0) and c/(2*d) have different round-off.
      assert(Math.abs(xHz[axis]-exact)<=2*Number.EPSILON*exact);
    }
    const different=clone(x);get(different,'environment.axial').data.width_m=3;
    const b=registry.run(different);
    assert.notDeepEqual(a.extras,b.extras);assert.deepEqual(a.result,b.result);
    const y=registry.open(registry.save({doc:on(different,'environment.axial',false)})).doc;
    assert.deepEqual(registry.run(y).result,a.result);
    assert.deepEqual(registry.run(on(y,'environment.axial',true)).extras,b.extras);
  }
});
test('unknown, missing, incompatible, ambiguous project metadata: no implicit upgrade or approximate model',()=>{
  const absent=on(fi,'environment.axial',true);
  const unknown=clone(fi);
  unknown.modules.push({id:'lab.private',version:'17.0.0',enabled:true,data:{id:'token',body:'javascript:throw!"x"'}});
  for(const [r,x,code] of [
    [compact.registry,absent,'NOT_INSTALLED'],[registry,unknown,'NOT_INSTALLED'],
    [registry,{...sample,api:'2'},'API_MISMATCH'],
    [registry,{...sample,active:'z.new'},'MISSING_DATA'],
    [registry,{...sample,modules:sample.modules.slice(1)},'MISSING_DATA'],
    [registry,{...sample,modules:sample.modules.map(x=>x.id===sample.active?{...x,version:'1.0.1'}:x)},'VERSION_MISMATCH']
  ]){
    const s='\uFEFF\n'+JSON.stringify(x,null,3).replace('"token"','90071992547409931237')+' \r\n';
    const data=r.open(s);assert(data.locked);assert(!data.ok);assert(data.issues.some(i=>i.code===code));
    const a=r.run(data.doc);assert.equal(a.result,null);assert.deepEqual(a.executed,[]);
    assert.equal(s,r.save(data));assert.throws(()=>r.save({doc:data.doc}),has('READ_ONLY'));
  }
  const short=compact.registry.open(registry.save({doc:fi}));
  assert(short.locked&&short.ok);
  assert.deepEqual(compact.registry.run(short.doc).result,registry.run(fi).result);
  const restored=registry.open(compact.registry.save(short));
  assert(restored.ok&&!restored.locked);assert.deepEqual(restored.doc,fi);
  const revived=registry.open(compact.registry.save(compact.registry.open(registry.save({doc:absent}))));
  assert.deepEqual(registry.run(revived.doc).extras,registry.run(absent).extras);
  assert.throws(()=>registry.inspect({...fi,modules:[...fi.modules,fi.modules[0]]}),has('DUPLICATE_MODULE'));
  assert.throws(()=>registry.inspect({...fi,active:'environment.axial'}),has('NOT_A_MODEL'));
  assert.throws(()=>registry.inspect({...fi,src:'https://example.invalid'}),has('FORMAT'));
  assert.throws(()=>registry.inspect({...fi,schemaVersion:9}),has('PROJECT_VERSION'));
});
test('data-only interface rejects executable properties and prototype injection, no automatic code loading',()=>{
  let called=0;
  for(const x of [{run(){called++}},Object.defineProperty({},'x',{enumerable:true,get(){called++}}),
                 {v:undefined},{x:NaN},new Date(),Object.create({secret:3}),JSON.parse('{"__proto__":{"bad":true}}')]){
    assert.throws(()=>registry.inspect({...sample,extra:x}),has('DATA_ONLY'));
  }
  const json=JSON.stringify(sample);
  assert.throws(()=>registry.open(json.replace('"data":{','"data":{"constructor":1,')),has('DATA_ONLY'));
  const invalid=registry.open(json.replace('"data":{','"data":{"code":"throw 7",'));
  assert.throws(()=>registry.run(invalid.doc),has('UNKNOWN_FIELD'));
  assert.equal(called,0);
  assert.equal({}.bad,undefined);
  assert.throws(()=>registry.open(' '.repeat(8000001)),has('SIZE'));
  assert.throws(()=>registry.inspect({...sample,extra:Array.from({length:42}).reduce(a=>[a],1)}),has('DEPTH'));
  const protectedInput=clone(sample);
  const attacks=[
    (data,deps)=>{deps['geometry.rect'].outer_m[0]=0},
    (data,deps)=>{data.driver.count=2},
    (data,deps)=>{deps['geometry.rect']={}}
  ];
  for(const compute of attacks)assert.throws(()=>api.create([box,changed({...sealed,compute},{}),vented,room]).run(protectedInput),TypeError);
  assert.deepEqual(protectedInput,sample);
});
test('projections have no feedback into electrical, mechanical or acoustic rows',()=>{
  for(const d of [sample,fi]){
    const r=registry.run(d).result,str=JSON.stringify(r),model=registry.list.find(m=>m.id===d.active);
    for(const lang of [0,1])for(const [i,[name,unit]] of view.axes(lang,model).entries()){
      const z=view.series(r,i,lang,model);
      assert(z.step>0&&z.hi>z.lo&&z.lines[0].y.length===513&&name&&unit);
    }
    assert.equal(JSON.stringify(r),str);
    const empty=clone(d);get(empty,d.active).data.source.voltage_Vrms=0;
    assert.equal(view.series(registry.run(empty).result,1,0,model),null);
  }
});
test('shipping code is physically absent in unlinked editions, no network/third-party loader',()=>{
  const dist=path.resolve(__dirname,'../dist');
  const index=JSON.parse(fs.readFileSync(path.join(dist,'editions.json')));
  const profiles=require('../contracts/editions.json').profiles;
  assert.deepEqual(Object.keys(index),Object.keys(profiles));
  for(const [name,x] of Object.entries(index)){
    const bytes=fs.readFileSync(path.join(dist,x.file)),s=bytes.toString();
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),x.sha256);
    assert.deepEqual(x.modules,profiles[name]);
    for(const [id,body,solver] of [
      ['box.sealed','SealedModule3','const SealedSI='],['box.vented','VentedModule3','const VentedSI='],
      ['environment.axial','AxialModule3','const RoomFrequencySI=']
    ]){
      assert.equal(s.includes(body),x.modules.includes(id));assert.equal(s.includes(solver),x.modules.includes(id));
    }
    if(name!=='Full'){
      assert(!x.sources.some(a=>/catalog|ocr|room/.test(a)));
      assert(!/fetch\s*\(|localStorage|new Worker|new Function|<script\s+src|\beval\s*\(|\.wasm|<img\b/i.test(s));
      assert.equal(s.split('<script>').length,2);
      const code=s.split('<script>')[1].split('</script>')[0];
      assert(s.includes("'sha256-"+crypto.createHash('sha256').update(code).digest('base64')+"'"));
      assert(!s.includes('const Format20='));
      if(name==='Sealed')assert(!/vented\.rect|TubeSI|BoundarySI|box\.vented/.test(s));
      if(name==='Vented')assert(!/sealed\.rect|box\.sealed/.test(s));
    }
  }
});
test('headless command supports SI and versioned projects, blocks unavailable functions without output',()=>{
  const cli=path.resolve(__dirname,'../examples/solve.cjs');
  const run=obj=>require('node:child_process').spawnSync(process.execPath,[cli,'-'],
      {input:JSON.stringify(obj),encoding:'utf8',maxBuffer:6*1024*1024});
  const direct=require('../src/core/vented.cjs');
  const s=require('../examples/vented.json');
  assert.deepEqual(JSON.parse(run(s).stdout),clone(direct.solve(s)));
  for(const p of [fi,sample]){
    const x=run(p);
    assert.equal(x.status,0,x.stderr);
    const y=registry.run(p);
    assert.deepEqual(JSON.parse(x.stdout),clone({api:api.api,issues:y.issues,executed:y.executed,result:y.result,extras:y.extras}));
    const blocked=run({...p,active:'lab.missing'});
    assert.equal(blocked.status,1);
    assert.equal(blocked.stdout,'');assert.equal(JSON.parse(blocked.stderr).code,'PROJECT_BLOCKED');
  }
});
