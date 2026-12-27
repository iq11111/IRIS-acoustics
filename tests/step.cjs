// node tests/step.cjs [--fixture]. Synthetic dimensions in mm.
'use strict';
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const faces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
const box=(x,y,z,w,h,d,top=d)=>[
 [x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],
 [x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+top],[x,y+h,z+top]];
const outside=box(0,0,0,500,500,500),inside=box(40,40,40,400,300,300,100);
function step(unit=1,solids=[outside,inside]){
 const s=["ISO-10303-21;","HEADER;","FILE_DESCRIPTION(('Synthetic'),'2;1');","FILE_NAME('synthetic','',(''),(''),'','','');","FILE_SCHEMA(('AUTOMOTIVE_DESIGN'));","ENDSEC;","DATA;"];
 let id=0;
 function add(entity){s.push('#'+(++id)+'='+entity+';');return '#'+id}
 add('(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT('+(unit===1?'.MILLI.':'$')+',.METRE.))');
 for(const vertices of solids){
  const points=vertices.map(x=>add("CARTESIAN_POINT('',("+x.map(v=>(v/unit).toFixed(6)).join(',')+"))"));
  const ids=faces.map(f=>{
   const loop=add("POLY_LOOP('',("+f.map(i=>points[i]).join(',')+"))");
   const border=add("FACE_OUTER_BOUND('',"+loop+",.T.)");
   return add("FACE('',("+border+"))")
  });
  const shell=add("CLOSED_SHELL('',("+ids.join(',')+"))");
  add("FACETED_BREP('',"+shell+")")
 }
 return s.concat("ENDSEC;","END-ISO-10303-21;").join('\n')
}
if(process.argv.includes('--fixture')){process.stdout.write(step(1000));process.exit(0)}
const read=name=>fs.readFileSync(path.resolve(__dirname,'../src',name),'utf8');
const lead=read("ui/project.01.inc.js"),i=lead.lastIndexOf("function solidTools18(){");
assert.ok(i>=0);
const {T,parser}=vm.runInNewContext([lead.slice(i),read('geometry/shapes.01.inc.js'),
 read('geometry/step.inc.js'),'({T:solidTools18(),parser:planarStep29})'].join('\n'),{TextDecoder},
 {timeout:5000,contextCodeGeneration:{strings:false,wasm:false}});
const parse=src=>parser.read(new TextEncoder().encode(src).buffer,10,T);
function stl(solid){
 const text=['solid air'];
 for(const [a,b,c,d] of faces)for(const tri of [[a,b,c],[a,c,d]]){
  text.push('facet normal 0 0 0','outer loop',...tri.map(i=>'vertex '+solid[i].join(' ')),'endloop','endfacet')
 }
 text.push('endsolid air');
 return T.body(T.readSTL(new TextEncoder().encode(text.join('\n')).buffer,1,false))
}
for(const unit of [1,1000]){
 const file=parse(step(unit));
 assert.equal(file.scale,unit);assert.equal(file.shells.length,2);
 for(const [index,solid,reference] of [[0,outside,125],[1,inside,24]]){
  const actual=T.body(file.select(index,false)),other=stl(solid);
  assert.ok(Math.abs(actual.L-reference)<1e-10);
  assert.ok(Math.abs(actual.L-other.L)<1e-10);
  assert.equal(actual.f.length,12);
  assert.ok(Math.abs(T.body(file.select(index,true)).L-24)<1e-10);
 }
 assert.throws(()=>file.select(2,false));
}
const specimen=step();
const reject=(src,regex,walls=false)=>assert.throws(()=>parse(src).select(0,walls),regex);
reject(specimen.replaceAll('CLOSED_SHELL','OPEN_SHELL'),/CLOSED_SHELL/);
reject(specimen.replace('CLOSED_SHELL(\'\',(#12,','CLOSED_SHELL(\'\',('),/ребро/);
reject(specimen.replace('FACE(\'\',(#11))',"ADVANCED_FACE('',(#11),#900,.T.);#900=CYLINDRICAL_SURFACE('',#901,10.)"),/CYLINDRICAL_SURFACE/);
reject(specimen.replace('#1=','#1=DIRECTION(\'\',(1.,0.,0.));#1='),/Повтор/);
reject(specimen.replace('500.000000,0.000000,0.000000','500.000000,0.000000,2.000000'),/Неплоская/);
reject(specimen.replace('DATA;',"DATA;\n#800=(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT($,.METRE.));"),/разные единицы/);
reject(step(1,[outside,box(600,0,0,400,300,300)]),/внутри/,true);
reject(step(1,[outside]),/две/,true);
console.log("STEP mm/m: cube 125 L, wedge 24 L, STL and nested shells agree, eight malformed/unsupported cases rejected.");

