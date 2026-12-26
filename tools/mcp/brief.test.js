import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {brief,schema} from './brief.js'

const speaker={name:'Demo',fs:32,qes:.48,qms:5,vas:55,re:3.4,le:1,sd:490,xmax:12,pe:350,disp:3,diam:316,cut:272,depth:192,flange:6,nominalOhm:4}
const example={source:'synthetic',allowDemo:true,count:2,layout:'shared',wire:'parallel',
  limits:{width:900,height:450,depth:500,gap:10},listening:{dist:1,angle:0,environment:'free field'},
  target:{hz:28,metric:'f3',required:false},preferences:['sealed'],
  drivers:[{demo:speaker},{demo:speaker}],amps:[{minOhm:2,watts:50,mode:'continuous',loadOhm:2,hp:0,lp:0}],
  boxes:[{w:720,h:400,d:300,t:18,seats:[{x:185,y:200},{x:535,y:200}]}]}

function run(edit){
  const input=structuredClone(example)
  edit?.(input)
  const r=brief(schema.parse(input))
  if(r.status!=='ready')assert.ok(!r.calculate)
  return r
}

test('ambiguous frequency and amplifier rating require clarification',()=>{
  const r=brief({count:2,target:{hz:28},amps:[{watts:1500}]})
  for(const path of ['target.metric','amps.0.mode','amps.0.loadOhm','wire','layout'])
    assert.ok(r.questions.some(q=>q.path===path))
  assert.equal(r.status,'clarify')
  assert.equal(run(o=>o.target.metric='spl').questions[0].path,'target.db')
})

test('provenance, OCR and consent',()=>{
  assert.equal(run(o=>delete o.allowDemo).status,'clarify')
  const edit=o=>Object.assign(o.drivers[0],{passport:{fs:31},measurement:{fs:32},ocr:{fs:33}})
  const r=run(edit)
  assert.equal(r.status,'clarify')
  assert.equal(r.conflicts[0].unit,'Hz')
  assert.equal(r.conflicts[0].values.ocr,33)
  assert.equal(run(o=>{edit(o);o.drivers[0].select={fs:'ocr'}}).status,'clarify')
  const confirmed=run(o=>{
    for(const d of o.drivers)Object.assign(d,{ocr:{fs:33},ocrVerified:true,select:{fs:'ocr'}})
  })
  assert.equal(confirmed.calculate.variants[0].driver.fs,33)
  const chosen=run(o=>{edit(o);o.drivers[0].select={fs:'measurement'}})
  assert.equal(chosen.status,'ready')
  assert.equal(chosen.origins[0].fs,'measurement')
  assert.throws(()=>schema.parse({limits:{widthCm:90}}))
})

test('shared drivers and wiring',()=>{
  const r=run()
  assert.equal(r.channels[0].volts,10)
  assert.equal(r.calculate.variants[0].params.twin21.wire,'parallel')
  assert.equal(run(o=>o.count=3).status,'blocked')
  assert.equal(run(o=>o.boxes[0].seats.pop()).status,'clarify')
  assert.equal(run(o=>o.amps[0].hp=100).calculate.variants[0].params.hp,100)
  assert.equal(run(o=>{o.amps[0].hp=100;o.amps[0].lp=80}).status,'blocked')
  assert.equal(run(o=>o.wire='independent').status,'blocked')
  assert.equal(run(o=>o.drivers[0].measurement={fs:31}).status,'clarify')
  assert.equal(run(o=>o.drivers[0].demo={...speaker,fs:31}).status,'blocked')
  assert.equal(run(o=>o.amps[0].minOhm=4).violations[0].delta,2)
  assert.equal(run(o=>o.amps[0].mode='peak').status,'clarify')
  assert.equal(run(o=>o.wire='series').status,'clarify')
  assert.equal(run(o=>{o.wire='series';o.amps[0].loadOhm=8}).channels[0].volts,20)
})

test('independent modules have separate loads and stacked dimensions',()=>{
  const r=run(o=>{
    o.layout='duo'
    o.wire='independent'
    o.limits.height=830
    o.amps[0].loadOhm=4
    o.drivers[1].demo={...speaker,name:'Second',nominalOhm:8}
    o.amps.push({minOhm:4,volts:3,hp:80,lp:0})
    o.boxes[0].seats.pop()
    o.boxes.push(o.boxes[0])
  })
  assert.equal(r.envelope.height,830)
  assert.deepEqual(r.channels.map(c=>c.ohm),[4,8])
  assert.equal(r.calculate.variants[1].params.hp,80)
})

test('flange, walls, basket, tube, rib and seat violations in mm',()=>{
  for(const [path,delta,edit] of [
    ['limits.depth',6,o=>o.limits.depth=320],
    ['seat0.edge',5,o=>o.boxes[0].seats[0].x=163],
    ['seat0.edge',1,o=>o.boxes[0].t=40],
    ['seat0.rear',20,o=>o.boxes[0].d=200],
    ['seat1-seat0',26,o=>o.boxes[0].seats[1].x=485],
    ['port.rear',18,o=>o.boxes[0].port={x:360,y:310,diam:70,length:230}],
    ['rib0-seat0',20,o=>o.boxes[0].ribs=[{x:100,y:170,width:110,height:20,depth:100}]]
  ]){
    const v=run(edit).violations.find(v=>v.path.endsWith(path))
    assert.equal(v?.delta,delta,path)
    assert.equal(v.unit,'mm')
  }
})

test('missing limits leave safety incomplete even for a single valid seat',()=>{
  const r=run(o=>{
    o.layout=o.wire='single'
    o.count=1
    o.drivers.pop()
    delete o.drivers[0].demo.pe
    delete o.drivers[0].demo.xmax
    o.boxes[0].seats.pop()
    o.amps[0].loadOhm=4
  })
  assert.equal(r.status,'ready')
  assert.equal(r.safety,'incomplete')
  assert.equal(r.unknown.length,2)
})

test('stdio transfers accepted geometry and unknown limits to Preview',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'iris-brief-'))
  const client=new Client({name:'brief',version:'1'})
  t.after(async()=>{await client.close();await rm(dir,{recursive:true,force:true})})
  await client.connect(new StdioClientTransport({command:process.execPath,
    args:[fileURLToPath(new URL('./server.js',import.meta.url))],env:{...process.env,IRIS_OUTPUT_DIR:dir}}))
  async function call(name,args){
    const r=await client.callTool({name,arguments:args})
    assert.ok(!r.isError,r.content[0].text)
    return JSON.parse(r.content[0].text)
  }
  const input=structuredClone(example)
  input.limits.depth=320
  assert.equal((await call('iris_brief',input)).status,'blocked')
  input.limits.depth=500
  const sealed=await call('iris_brief',input)
  input.boxes[0].port={x:360,y:310,diam:70,length:140}
  for(const d of input.drivers){delete d.demo.pe;delete d.demo.xmax}
  const vented=await call('iris_brief',input)
  assert.equal(vented.safety,'incomplete')
  const {results}=await call('iris_calculate',{variants:[...sealed.calculate.variants,...vented.calculate.variants]})
  for(const [i,r] of results.entries()){
    assert.ok(!r.error,r.error)
    const p=JSON.parse(await readFile(r.files.project,'utf8')).params
    assert.equal(p.volts,10)
    assert.equal(p.twin21.wire,'parallel')
    assert.equal(p.pe,i?0:350)
    assert.equal(p.xmax,i?0:12)
    assert.ok(Math.abs(r.net-[59.729664,59.176216][i])<0.00001)
  }
})
