// Additional AST checks. See docs/SEALED.md for pinned development dependencies.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const acorn=require('acorn'),scope=require('eslint-scope');
const versions={acorn:require('acorn/package.json').version,scope:require('eslint-scope/package.json').version};
assert.deepEqual(versions,{acorn:'8.15.0',scope:'8.4.0'});
const names=['transducer','sealed','sealed-project','project-inputs','worker-revision'];
const deps=[[],[0],[1,0],[2],[]],links=['TransducerSI','SealedSI','SealedProject','ProjectInputs2','WorkerRevision2'];
const allow=['undefined','Infinity','Number','Array','Object','String','Math','Symbol','RangeError','Map','module','require'];
const root=path.join(__dirname,'..','src','core');
function audit(src,i){
 const tree=acorn.parse(src,{ecmaVersion:2022,sourceType:'script',ranges:true});
 assert.equal(tree.body.length,2,'Only the factory and the export may be at file scope');
 const [declaration,output]=tree.body;
 assert.equal(declaration.kind,'const');assert.equal(declaration.declarations.length,1);
 const def=declaration.declarations[0];
 assert.equal(def.id.name,links[i]);assert.equal(def.init.type,'CallExpression');
 assert.equal(output.type,'IfStatement');
 const program=scope.analyze(tree,{ecmaVersion:2022,sourceType:'script'});
 const imports=deps[i].map(j=>links[j]),unresolved=new Set(program.globalScope.through.map(r=>r.identifier.name));
 for(const k of unresolved)assert.ok(allow.includes(k)||imports.includes(k),'Unknown host binding '+k);
 // No mutable singleton in the factory. Mutability belongs to one solve()
 // call or to a clock instance explicitly created outside the solver.
 for(const st of def.init.callee.body.body){
   if(st.type==='VariableDeclaration'){
    assert.equal(st.kind,'const');
    for(const {init:x} of st.declarations){
      const shape=['ArrowFunctionExpression','Literal','BinaryExpression','MemberExpression','Identifier'];
      assert.ok(shape.includes(x?.type)||(x?.type==='CallExpression'&&x.callee.name==='Symbol'),
        'Shared state or effect in the module factory');
    }
   }else if(st.type==='ExpressionStatement')assert.equal(st.directive,'use strict');
   else assert.ok(['FunctionDeclaration','ReturnStatement'].includes(st.type));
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
 assert.deepEqual(importsFound,deps[i].map(j=>'./'+names[j]+'.cjs'));
}
let injected=0;
for(const [i,n] of names.entries()){
 const src=fs.readFileSync(path.join(root,n+'.cjs'),'utf8');
 audit(src,i);
 for(const probe of ['return localStorage.getItem("air");','return p.vent;','return uiModel.re;',
   'return Math.random();','return this.browser;','return module.require("../ui/screen.cjs");',
   'return require("../ui/screen.cjs");','return import("./plugin.cjs");','let activeProject;',
   'const state=Array();','const cache=new Map();','const history=[];','const projectCache={};',
   'return module.exports;','return (()=>{const loader=require;return loader("../ui/form.cjs")})();',
   'return (()=>{const m=module;return m.exports})();','return Math.random;',
   'return (()=>{const {random}=Math;return random()})();','return globalThis.irisShape29;',
   'return fetch("./air.json");','return performance.now();','return new Worker("x");']){
   const body=probe.startsWith('return')?'function accident(){'+probe+'}':probe;
   const altered=src.replace("'use strict';","'use strict';\n"+body);
   assert.notEqual(src,altered);assert.throws(()=>audit(altered,i));injected++;
 }
}
console.log('PASS',names.length,'AST boundaries,',injected,'forbidden dependency/state mutations',versions);
