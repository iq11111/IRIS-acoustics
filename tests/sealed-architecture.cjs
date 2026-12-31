// Additional AST checks. See docs/SEALED.md for pinned development dependencies.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const acorn=require('acorn'),scope=require('eslint-scope');
const versions={acorn:require('acorn/package.json').version,scope:require('eslint-scope/package.json').version};
assert.deepEqual(versions,{acorn:'8.15.0',scope:'8.4.0'});
const core=require('./independence.cjs');
const extras=[
 ['plate-dkt','PlateDKT29',[]],
 ['../geometry/panel-response-r30','PanelResponseR30',[]],
 ['../geometry/panel-sheets-r33','PanelSheets33',['PanelResponseR30']],
 ['../geometry/panel-shell-r29','WallShellR29',[]],
 ['../geometry/inner-tandem-r47','Tandem47',['WallShellR29','SealedProject','ChambersSI']],
 ['../geometry/hardware-order','HardwareOrder29',[]],
 ['../geometry/rogozhin','Rogozhin3e',[]],
 ['../room/frequency','RoomFrequencySI',[]],
 ['../modules/registry','ModuleAPI3',['NetworkSI']],
 ['../modules/kit','ModuleKit3',['ModuleAPI3','TransducerSI']],
 ['../modules/box-sealed','SealedModule3',['ModuleKit3','SealedSI']],
 ['../modules/box-vented','VentedModule3',['ModuleKit3','VentedSI']],
 ['../modules/box-ema','ArrayModule3B',['ModuleAPI3','ModuleKit3','ArraySI']],
 ['../modules/axial','AxialModule3',['ModuleAPI3','RoomFrequencySI']],
 ['../ui/curve3a','CurveView3',[]],
 ['../ui/variants-r2','VariantsR2',[]],
 ['../ui/wizard-quality','WizardQualityR8',[]],
 ['../ui/wizard-draft','WizardDraftR8',[]]
];
const names=[...core.names,...extras.map(e=>e[0])],links=[...core.links,...extras.map(e=>e[1])];
const deps=[...core.deps,...extras.map(e=>e[2].map(n=>links.indexOf(n)))];
const request=(i,j)=>{
 if(i<core.names.length)return core.request(i,j);
 const here=path.posix.dirname(path.posix.join('src/core',names[i]));
 const relative=path.posix.relative(here,path.posix.join('src/core',names[j]+'.cjs'));
 return relative.startsWith('.')?relative:'./'+relative;
};
const layout=JSON.parse(fs.readFileSync(path.join(__dirname,'../layout.json')));
const seen=new Set();
for(const [i,n] of names.entries()){
 const key=path.posix.join('src/core',n+'.cjs');
 assert.equal(layout.order.filter(x=>x===key).length,key==='src/core/wave-cell.cjs'?3:i<core.names.length?2:1,key);
 assert.ok(layout.previewOnly.includes(key),key);
 for(const d of deps[i]){
   assert.ok(d>=0&&d<i,'Not a DAG');
   const input=path.posix.join('src/core',names[d]+'.cjs');
   assert.ok(layout.order.lastIndexOf(input)<layout.order.lastIndexOf(key),'Main order '+n);
   if(i<core.names.length)assert.ok(layout.order.indexOf(input)<layout.order.indexOf(key),'Worker order '+n);
 }
 assert(!seen.has(key));seen.add(key);
}
for(const f of ['core','geometry','room','modules','ui']){
 for(const file of fs.readdirSync(path.join(__dirname,'../src',f)).filter(x=>x.endsWith('.cjs'))){
   assert(seen.has('src/'+f+'/'+file),'Missing boundary test for '+file);
 }
}
const allow=['undefined','Infinity','Number','Array','Object','String','Math','Symbol','RangeError','Map','module','require'];
const root=path.join(__dirname,'..','src','core');
// R2 has a private list of alignment names and a read-only membership index.
// Only the reviewed construction is allowed. Frozen constants must be pure
// literal trees, including nested containers. No other module gets this rule.
function frozenData(x){
 if(x?.type==='Literal')return !x.regex;
 if(x?.type!=='CallExpression'||x.callee.type!=='MemberExpression'||x.callee.computed||
   x.callee.object.name!=='Object'||x.callee.property.name!=='freeze'||x.arguments.length!==1)return false;
 const data=x.arguments[0];
 if(data.type==='ArrayExpression')return data.elements.every(frozenData);
 return data.type==='ObjectExpression'&&data.properties.every(p=>p.type==='Property'&&p.kind==='init'&&
   !p.computed&&!p.method&&!p.shorthand&&frozenData(p.value));
}
// The wizard modules have no imports. Their tables are data, not caches.
// Match the reviewed declarations and uses independently of whitespace/comments.
function tokens(code){
 return [...acorn.tokenizer(code,{ecmaVersion:2022})].map(t=>[t.type.label,t.value]);
}
function wizardBoundary(src,def,output,program,draft){
 const nodeTokens=n=>tokens(src.slice(n.start,n.end));
 const exact=(node,expected)=>assert.deepEqual(nodeTokens(node),tokens(expected));
 const fn=def.init.callee, factory=program.acquire(fn);
 assert.equal(fn.type,'ArrowFunctionExpression');
 assert.equal(fn.params.length+def.init.arguments.length,0);
 exact(output,"if(typeof module==='object'&&module.exports)module.exports="+def.id.name+";");
 const result=fn.body.body.at(-1);
 exact(result,draft?'return Object.freeze({schema,maxBytes,read,profileKeys,profileSketch,checkProfileUse})':
   'return {keys,candidate,display,record,read};');
 const tables=draft?{
   formats:"{kind:['','sealed','vented','pi25','qw','horn','bh','bp4','bp6'],pair:['single','face','back','tandem'],wire:['series','parallel'],port:['tube','floor','elbow','slot']}",
   profileKeys:"Object.freeze(['d1','d2','d3','h1','h2','h3','outer','curve'])"
 }:{keys:"['qts','qes','qms']"};
 for(const [name,expected] of Object.entries(tables)){
   const binding=factory.set.get(name);
   assert.equal(binding.defs.length,1);
   exact(binding.defs[0].node.init,expected);
 }
 // Track the resolved identifiers, not unrelated properties named "keys".
 const parents=new Map();
 function visit(n,parent){
   if(!n?.type)return;
   parents.set(n,parent);
   for(const v of Object.values(n))if(Array.isArray(v))v.forEach(x=>visit(x,n));else visit(v,n);
 }
 visit(fn);
 for(const ref of program.globalScope.through){
   const id=ref.identifier, call=parents.get(id);
   if(!call)continue; // outside factory: exact CommonJS guard above
   if(id.name==='Error'){
     assert.ok(call.callee===id&&parents.get(call).type==='ThrowStatement');
   }else if(id.name==='structuredClone'){
     assert.ok(draft&&call.callee===id);
     exact(call,'structuredClone(s)');
   }else assert.ok(['Object','Array','Number','String','undefined'].includes(id.name),'Wizard host '+id.name);
 }
 if(draft){
   for(const r of factory.set.get('formats').references.filter(r=>r.isRead())){
     const call=parents.get(r.identifier),use=parents.get(call);
     if(use.type==='SpreadElement')exact(call,'Object.keys(formats)');
     else exact(use,'for(const [k,allowed] of Object.entries(formats))if(!allowed.includes(s[k]))invalid();');
   }
 }else{
   // keys is exposed by the existing API. Internally only iterate or query it.
   for(const r of factory.set.get('keys').references.filter(r=>r.isRead())){
     const id=r.identifier,use=parents.get(id);
     if(use.type==='ForOfStatement'&&use.right===id)continue;
     if(use.type==='Property'&&parents.get(use)===result.argument)continue;
     exact(parents.get(use),'keys.includes(key)');
   }
 }
 return Object.keys(tables);
}
function audit(src,i){
 const tree=acorn.parse(src,{ecmaVersion:2022,sourceType:'script',ranges:true});
 assert.equal(tree.body.length,2,'Only the factory and the export may be at file scope');
 const [declaration,output]=tree.body;
 assert.equal(declaration.kind,'const');assert.equal(declaration.declarations.length,1);
 const def=declaration.declarations[0];
 assert.equal(def.id.name,links[i]);assert.equal(def.init.type,'CallExpression');
 assert.equal(output.type,'IfStatement');
 const program=scope.analyze(tree,{ecmaVersion:2022,sourceType:'script'});
 const draft=names[i]==='../ui/wizard-draft',wizard=draft||names[i]==='../ui/wizard-quality';
 const tables=wizard?wizardBoundary(src,def,output,program,draft):[];
 const variants=names[i]==='../ui/variants-r2';
 const imports=deps[i].map(j=>links[j]),unresolved=new Set(program.globalScope.through.map(r=>r.identifier.name));
 for(const k of unresolved)assert.ok(allow.includes(k)||imports.includes(k)||(wizard&&k==='Error')||(draft&&k==='structuredClone')||(variants&&['Set','structuredClone'].includes(k))||(names[i]==='../modules/registry'&&['JSON','Set'].includes(k))||(names[i]==='plate-dkt'&&['Set','Float64Array','Uint8Array'].includes(k))||(names[i]==='../geometry/hardware-order'&&k==='Set'),'Unknown host binding '+k);
 // No mutable singleton in the factory. Mutability belongs to one solve()
 // call or to a clock instance explicitly created outside the solver.
 let kindIndex;
 for(const st of def.init.callee.body.body){
   if(st.type==='VariableDeclaration'){
    assert.equal(st.kind,'const');
    for(const {id,init:x} of st.declarations){
      if(names[i]==='../geometry/panel-shell-r29'&&id.name==='faces'){
        assert.ok(frozenData(x));
        assert.deepEqual(tokens(src.slice(x.start,x.end)),tokens("Object.freeze(['left','right','top','bottom','front','back'])"));
        continue;
      }
      if(tables.includes(id.name))continue; // already checked in wizardBoundary
      if(variants){
        if(id.name==='types'){
          assert.ok(x.type==='ArrayExpression'&&x.elements.length>0&&
            x.elements.every(e=>e?.type==='Literal'&&typeof e.value==='string'));
          continue;
        }
        if(id.name==='kinds'){
          assert.equal(src.slice(x.start,x.end),"new Set([...types,...types.map(k=>'upper.'+k)])");
          kindIndex=x;
          continue;
        }
        if(frozenData(x))continue;
      }
      const shape=['ArrowFunctionExpression','Literal','BinaryExpression','MemberExpression','Identifier'];
      assert.ok(shape.includes(x?.type)||(x?.type==='CallExpression'&&x.callee.name==='Symbol'),
        'Shared state or effect in the module factory');
    }
   }else if(st.type==='ExpressionStatement')assert.equal(st.directive,'use strict');
   else assert.ok(['FunctionDeclaration','ReturnStatement'].includes(st.type));
 }
 if(variants){
   assert.ok(kindIndex);
   const factory=program.acquire(def.init.callee);
   for(const ref of factory.set.get('types').references.filter(r=>r.isRead()))
     assert.ok(ref.identifier.start>=kindIndex.start&&ref.identifier.end<=kindIndex.end,'Private type list escaped');
   for(const ref of factory.set.get('kinds').references.filter(r=>r.isRead()))
     assert.ok(src.startsWith('kinds.has(',ref.identifier.start),'Mutable membership index');
 }
 const importsFound=[];
 function walk(node,parent){
   if(!node||typeof node!=='object')return;
   if(['ImportExpression','WithStatement','ThisExpression'].includes(node.type))assert.fail('Dynamic dependency');
   if(node.type==='Identifier'&&node.name==='require')
      assert.ok(parent.type==='CallExpression'&&parent.callee===node,'Aliased loader');
   if(node.type==='Identifier'&&node.name==='module'){
      const guard=parent.type==='UnaryExpression'&&parent.operator==='typeof';
      assert.ok(guard||(parent.type==='MemberExpression'&&parent.object===node),'Aliased host');
   }
   if(node.type==='Identifier'&&node.name==='Math'){
      assert.ok(parent.type==='MemberExpression'&&parent.object===node&&!parent.computed&&
        parent.property.name!=='random','Nondeterministic solver');
   }
   if(node.type==='Identifier'&&['require','module',...imports].includes(node.name))
      assert.ok(node.start>=def.init.callee.end,'Host operation inside the factory');
   if(node.type==='MemberExpression'&&node.object.name==='module'&&
      (node.computed||node.property.name!=='exports'))assert.fail('Inaccessible host binding');
   if(node.type==='CallExpression'&&node.callee.name==='require'){
      assert.equal(node.arguments.length,1);assert.equal(node.arguments[0].type,'Literal');
      importsFound.push(node.arguments[0].value);
   }
   for(const v of Object.values(node))if(typeof v==='object')walk(v,node);
 }
 walk(tree);
 assert.deepEqual(importsFound,deps[i].map(j=>request(i,j)));
}
let injected=0;
for(const [i,n] of names.entries()){
 const src=fs.readFileSync(path.join(root,n+'.cjs'),'utf8');
 audit(src,i);
 const checks=n==='../ui/variants-r2'?['return kinds.add("alias");','return types.pop();',
   'const table=Object.freeze({values:[]});','const memo=Object.freeze(new Set());']:[];
 if(n==='../geometry/panel-shell-r29'){
   for(const fake of ["['left','right','top','bottom','front','back']","Object.freeze(['left'])","Object.freeze([globalThis.face])"]){
     const altered=src.replace("Object.freeze(['left','right','top','bottom','front','back'])",fake);
     assert.notEqual(src,altered);assert.throws(()=>audit(altered,i));injected++;
   }
 }
 if(n==='../ui/wizard-draft')checks.push('return formats;', 'return formats.kind.pop();',
   'return Object.entries(formats);','return structuredClone;', 'return document.body;');
 if(n==='../ui/wizard-quality')checks.push('return keys;', 'return keys.sort();',
   'return keys[0]="x";', 'return structuredClone({});', 'return document.body;');
 // Neither wizard source has a strict-mode directive. Always inject inside
 // the real factory, after the original directive if present.
 const block=acorn.parse(src,{ecmaVersion:2022}).body[0].declarations[0].init.callee.body;
 const at=block.body[0].directive==='use strict'?block.body[0].end:block.start+1;
 for(const probe of [...checks,'return localStorage.getItem("air");','return p.vent;','return uiModel.re;',
   'return Math.random();','return this.browser;','return module.require("../ui/screen.cjs");',
   'return require("../ui/screen.cjs");','return import("./plugin.cjs");','let activeProject;',
   'const state=Array();','const cache=new Map();','const history=[];','const projectCache={};',
   'return module.exports;','return (()=>{const loader=require;return loader("../ui/form.cjs")})();',
   'return (()=>{const m=module;return m.exports})();','return Math.random;',
   'return (()=>{const {random}=Math;return random()})();','return globalThis.irisShape29;',
   'return fetch("./air.json");','return performance.now();','return new Worker("x");']){
   const body=probe.startsWith('return')?'function accident(){'+probe+'}':probe;
   const altered=src.slice(0,at)+'\n'+body+'\n'+src.slice(at);
   assert.notEqual(src,altered);assert.throws(()=>audit(altered,i));injected++;
 }
}
console.log('PASS',names.length,'AST boundaries,',injected,'forbidden dependency/state mutations',versions);
