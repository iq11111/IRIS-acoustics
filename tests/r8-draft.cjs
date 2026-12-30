// Headless checks for portable wizard inputs. The browser tests exercise the solver gate.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const draft=require('../src/ui/wizard-draft.cjs');

function sample(step=0){
 return {schema:draft.schema,step,state:{
  v:{fs:'31,70',qts:'0,498',qes:'0,558',volts:'',name:'Мой динамик',disp:'0'},
  watts:false,origin:'Вручную',kind:'vented',kindExplicit:true,planOnly:true,
  pair:'single',wire:'parallel',port:'elbow',dims:null,tsData:null,profile:null
 }};
}

test('Every wizard step preserves the original entries and enclosure choice',()=>{
 for(let step=0;step<4;step++){
  const doc=sample(step),restored=draft.read(JSON.parse(JSON.stringify(doc)));
  assert.equal(restored.step,step);
  assert.deepEqual(restored.state,doc.state);
  assert.equal(restored.state.v.qms,undefined);
  restored.state.v.fs='28';
  assert.equal(doc.state.v.fs,'31,70');
 }
});

test('Invalid or incomplete typed values round-trip as editable text',()=>{
 const doc=sample();
 for(const field of ['sd','vas','re','volts','qms']){
  for(const raw of ['', '0', '−2', '1e', 'abc']){
   doc.state.v[field]=raw;
   assert.equal(draft.read(doc).state.v[field],raw);
  }
 }
});

test('Confirmed choices, measurements and calculated-factor provenance survive a JSON round trip',()=>{
 const doc=sample(3);
 Object.assign(doc.state,{kind:'pi25',piExample:true,qualityR8:{qms:true},
  raw:{qts:.498,qes:.558},tsData:{raw:{qts:.498,qes:.558},choices:{}},
  mount:'front',mountRef:0,coil14:{appliedXmax:7},profile:{d1:250},
  dims:{a:300,b:280},surround:'rubber',signalEdited:true});
 doc.state.v.qms='4,631399999999997';
 assert.deepEqual(draft.read(JSON.parse(JSON.stringify(doc))).state,doc.state);
});

test('Reject incompatible documents atomically',()=>{
 const candidate=sample();
 const malformed=[
  {...candidate,schema:'iris.wizard-draft/2'}, {format:'iris.box-project',params:{}},
  {...candidate,step:-1}, {...candidate,step:4}, {...candidate,step:0.5},
  {...candidate,params:{}}, {...candidate,state:null},
  ...[{v:[]},{v:{fs:34}},{kind:'other'},{kindExplicit:'true'},{piExample:1},
      {pair:'unknown'},{wire:'unknown'},{port:'unknown'},{qualityR8:{qts:1}},
      {qualityR8:{fs:true}},{raw:{fs:Infinity}},{mountRef:NaN},{result:{}},
      {v:JSON.parse('{"constructor":"reserved"}')}]
     .map(fields=>({...candidate,state:{...candidate.state,...fields}}))
 ];
 for(const doc of malformed){const before=structuredClone(doc);assert.throws(()=>draft.read(doc));assert.deepEqual(doc,before)}
});
