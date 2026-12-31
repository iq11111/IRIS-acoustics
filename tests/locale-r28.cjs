// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const create=vm.runInNewContext(read('src/ui/locale28.inc.js')+'\ncreateLocales28');
const raw=read('src/ui/locale28.json'), data=JSON.parse(raw), r=create(raw);
test('shipped languages, coverage and read-only metadata',()=>{
 assert.equal(r.schema,'iris.locale/1');
 assert.deepEqual(Array.from(r.languages,x=>x.name),['Русский','English']);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.keys)&&Object.isFrozen(r.languages)&&r.languages.every(Object.isFrozen));
 assert.equal(r.keys.length,385);
 for(const {id} of r.languages){
   assert.equal(r.report(id).missing.length,0);
   assert.equal(r.report(id).unknown.length,0);
 }
 const files=['locale28.inc.js','language.inc.html','wizard.01.inc.js','workbench3a.inc.js',
   'plot.01.inc.js','qw-front.inc.js','box-turn.inc.js'].map(n=>'src/ui/'+n).concat('tools/chooser.html');
 const keys=new Set();
 for(const f of files){
   const src=read(f);
   for(const m of src.matchAll(/(?:data-term28="|\.term\('|Locales28\.text\([^,]+,'|term\(')([a-z]+\.[a-zA-Z0-9]+)/g))keys.add(m[1]);
   if(f==='tools/chooser.html')for(const m of src.matchAll(/'(action\.[a-z]+)'/g))keys.add(m[1]);
 }
 for(const m of read('src/ui/drawing-drag-r34.inc.js').matchAll(/(?<!\.)\bT\('([a-z]+)'/g))keys.add('drag.'+m[1]);
 for(const m of read('src/ui/driver-guides-r35.inc.js').matchAll(/(?<!\.)\bT\('([a-z]+)'/g))keys.add('guide.'+m[1]);
 for(const m of read('src/ui/driver-row-r37.inc.js').matchAll(/(?<!\.)\bT\('([a-z]+)'/g))keys.add('row.'+m[1]);
 for(const m of (read('src/ui/driver-guides-r35.inc.js')+read('src/ui/drawing-drag-r34.inc.js')).matchAll(/PipeGuides38\.T\('([a-z]+)'/g))keys.add('pipe.'+m[1]);
 for(const m of read('src/ui/pipe-guides-r38.inc.js').matchAll(/(?<!\.)\bT\('([a-z]+)'/g))keys.add('pipe.'+m[1]);
 for(const m of read('src/ui/rib-guides-r39.inc.js').matchAll(/(?<!\.)\bT\('([a-z]+)'/g))keys.add('rib.'+m[1]);
 const bp=read('src/ui/bp-port-r41.inc.js')+read('src/core/bandpass.01.inc.js')+read('src/ui/comparison.01.inc.js');
 for(const m of bp.matchAll(/\bT\('([a-z]+)'/g))keys.add('bp41.'+m[1]);
 const panel=read('src/ui/panel-design-r29.inc.js');
 const sheets=read('src/ui/panel-print-r33.inc.js');
 for(const m of sheets.matchAll(/\bA\('([a-z]+)'/g))keys.add('sheet.'+m[1]);
 for(const name of ['driver','port'])keys.add('sheet.'+name);
 const geometry=require('../src/geometry/panel-shell-r29.cjs');
 for(const f of [...geometry.faces,'ring','rebate','flush','custom','inherited','range','scope','invalid','fit','deep','pending','tube','density','space','edge','overlap','alignment'])keys.add('wall.'+f);
 for(const m of panel.matchAll(/(?:\bL\('|btn\('[A-Za-z]+',')([a-z]+)'/g))keys.add('wall.'+m[1]);
 for(const m of panel.matchAll(/(?:\bT\('|\bcell\(')([a-zA-Z]+)'/g))keys.add('plate.'+m[1]);
 for(const reason of ['front','port','ply','support','missing','large','thick'])keys.add('plate.'+reason);
 for(const m of read('src/ui/rogozhin.inc.js').matchAll(/\btr\('([a-z]+)'/g))keys.add('rog.'+m[1]);
 for(const m of read('src/ui/linear-study-r51.inc.js').matchAll(/\bT\('([a-z]+)'/g))keys.add('linear.'+m[1]);
 for(const m of read('src/ui/history.01.inc.js').matchAll(/\bwaveTerm52\('([a-z]+)'/g))keys.add('wave.'+m[1]);
 const tandem=read('src/ui/inner-tandem-r47.inc.js');
 for(const m of tandem.matchAll(/\b(?:T|row)\('([a-z]+)'/g))keys.add('tandem.'+m[1]);
 for(const m of read('src/geometry/inner-tandem-r47.cjs').matchAll(/,'(wire|enter|seat|edge|space|measure|rear|link|span|travel|scope)'\)/g))keys.add('tandem.'+m[1]);
 assert.deepEqual([...keys].sort(),[...r.keys].sort());
});
test('selection and formatting are presentation only',()=>{
 assert.equal(r.resolve('en','#ru'),'ru');
 assert.equal(r.resolve('ru','#en'),'en');
 assert.equal(r.resolve('en','#obsolete'),'en');
 assert.equal(r.resolve('obsolete',''),'ru');
 assert.equal(r.locale('en'),'en-US');
 assert.equal(r.locale('ru'),'ru-RU');
 assert.equal(r.text('en','unit.cm2'),'cm²');
 assert.equal(r.text('ru','unit.cm2'),'см²');
 assert.equal(r.number('ru',1234.6314,3),'1234,631');
 assert.equal(r.number('en',1234.6314,3),'1234.631');
 assert.equal(r.number('en',0),'0.00');
 assert.equal(r.number('ru',2,3,true),'2');
 for(const v of [NaN,Infinity,null,'2'])assert.throws(()=>r.number('en',v),/INVALID_NUMBER/);
 assert.throws(()=>r.number('en',1,-1),/INVALID_NUMBER/);
 assert.throws(()=>r.locale('zz'),/UNKNOWN_LANGUAGE/);
});
test('test-only incomplete pack, English fallback and explicit diagnostics',()=>{
 const extra={id:'de',locale:'de-DE',name:'Test',schema:'iris.locale/1',version:2,
   messages:{'action.open':'Demo','test.unknown':'unused'}};
 const t=create(JSON.stringify([...data,extra]));
 assert.equal(t.resolve('de'),'de');
 assert.equal(t.languages.at(-1).version,2);
 assert.equal(t.text('de','action.open'),'Demo');
 assert.equal(t.text('de','action.save'),'Save');
 assert.equal(t.number('de',12.5),'12,50');
 assert.deepEqual([...t.report('de').missing],[...r.keys].filter(k=>k!=='action.open'));
 assert.deepEqual([...t.report('de').unknown],['test.unknown']);
 assert.throws(()=>t.text('de','test.unknown'),/UNKNOWN_KEY/);
 assert.equal(r.languages.length,2);
});
test('reject malformed, executable or incompatible input',()=>{
 let called=false;
 assert.throws(()=>create({toString(){called=true;return raw}}),/PACK_LIST/);
 assert.equal(called,false);
 for(const patch of [{schema:'iris.locale/2'},{version:0},{name:'<a>'},{messages:{'action.open':'</script>'}},
    {messages:{'action.open':true}},{messages:{'constructor':1}},{locale:'it-IT'},{init:'eval()'}]){
   assert.throws(()=>create(JSON.stringify([{...data[0],...patch},data[1]])));
 }
 for(const bad of [[data[0]],data.concat(data),null,{}])assert.throws(()=>create(JSON.stringify(bad)));
});
