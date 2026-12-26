import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {compareSeries,seriesSchema} from './validation.js'

// All curves are artificial. The baseline uses the same solver, not a physical reference.
const limits={ohm:.1,phaseDeg:2,splDb:.5,peakHz:2,tuningHz:1}
function fixture(kind,project,curve){
  const grid=curve.rows.filter(r=>r.f<=210)
  const rows=grid.map(({f,z,zPhase,spl})=>[f,z,zPhase,spl])
  const control=grid.map(({f})=>[f,8,0])
  const ts=Object.fromEntries(['fs','qes','qms','vas','sd','le','re'].map(k=>[k,project.params[k]]))
  return {kind,project,passport:{...ts,fs:ts.fs+1},measured:ts,
    source:{synthetic:true,model:'demo',sample:'A',origin:'generated',rights:'local',publishCurves:false,publishSummary:false},
    setup:{calibration:'fixture',conditions:'synthetic',wiring:'single',temperatureC:20,
      volts:project.params.volts,distanceM:1,angleDeg:0,volumeL:curve.net},
    policy:{band:[10,200],maxStepHz:3,offsetDb:0,limits,repeat:limits,volumeL:.1,
      basis:'synthetic regression',peaks:kind==='sealed'?[[20,110]]:[[12,34],[36,120]]},
    resistor:{ohm:8,toleranceOhm:.05,phaseDeg:1,before:control,after:structuredClone(control)},
    runs:['first','repeat'].map(id=>({id,rows:structuredClone(rows),...(kind==='vented'?{fbHz:curve.fb}:{})}))}
}
test('Independent arithmetic: complex residuals, offset, drift and ambiguous peaks',()=>{
  const project={params:{fs:35,vas:38,sd:330,re:3,le:1,qms:5,qes:.4,volts:2}}
  const curve={net:40,rows:Array.from({length:191},(_,i)=>({
    f:10+i,z:i===50?8:4,zPhase:0,spl:80
  }))}
  const input=fixture('sealed',project,curve)
  input.policy.offsetDb=-2
  for(const run of input.runs)for(const row of run.rows)row[3]+=2
  const compare=()=>compareSeries(seriesSchema.parse(input),curve).report
  assert.equal(compare().status,'within-limits')
  input.runs[1].rows[120][2]=90
  input.runs[1].rows[50][1]=4
  input.runs[1].rows[51][1]=8
  input.setup.volumeL=42
  const report=compare()
  assert.equal(report.runs[1].peaks[0].differenceHz,1)
  assert.ok(report.findings.some(x=>x.metric==='volumeL'&&x.value===2))
  const m=report.runs[1].metrics
  assert.equal(m.splDb.max,0)
  assert.equal(m.phaseDeg.max,90)
  assert.equal(m.ohm.hz,130)
  assert.ok(Math.abs(m.ohm.max-Math.sqrt(32))<1e-10)
  assert.ok(Math.abs(m.ohm.rms-Math.sqrt(64/191))<1e-10)
  input.runs[1].rows[60][1]=9
  assert.ok(compare().findings.some(x=>x.metric==='peakHz'&&x.value===null))
})
test('Measured series and repeatability via stdio',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'iris-validation-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const client=new Client({name:'validation',version:'1'})
  await client.connect(new StdioClientTransport({command:process.execPath,
    args:[fileURLToPath(new URL('./server.js',import.meta.url))],env:{...process.env,IRIS_OUTPUT_DIR:dir}}))
  t.after(()=>client.close())
  async function call(name,args){
    const reply=await client.callTool({name,arguments:args},undefined,{timeout:180000})
    assert.ok(!reply.isError,reply.content[0].text)
    return JSON.parse(reply.content[0].text)
  }
  const {results}=await call('iris_calculate',{demo:true,variants:[{kind:'sealed',goal:{qtc:.707}},
    {kind:'vented',goal:{fb:35,vb:60}}]})
  for(const entry of results)await t.test(entry.kind,async()=>{
    const read=async file=>JSON.parse(await readFile(file))
    const curve=await read(entry.files.curves)
    const input=fixture(entry.kind,await read(entry.files.project),curve)
    const result=await call('iris_validate',input)
    assert.equal(result.status,'within-limits',JSON.stringify(result.findings))
    assert.equal(result.synthetic,true)
    assert.equal(result.tsDifference.fs,-1)
    assert.equal(result.independentReview,false)
    assert.equal(result.otherEnclosures.length,8)
    assert.equal(result.buildSha256,(await read(result.files.report)).buildSha256)
    assert.deepEqual(await read(result.files.input),input)
    const processed=await read(result.files.processed)
    assert.ok(processed.runs[0].length>100)
    assert.equal(result.runs[0].peaks.length,input.policy.peaks.length)
    const compare=x=>compareSeries(seriesSchema.parse(x),curve).report
    const bad=structuredClone(input)
    bad.runs[1].rows[20][3]+=3
    bad.resistor.after[20][1]=9
    if(entry.kind==='vented')bad.runs[1].fbHz+=4
    const report=compare(bad)
    assert.equal(report.status,'review')
    assert.ok(report.findings.some(x=>x.scope==='control.after'))
    assert.ok(report.findings.some(x=>x.scope.startsWith('repeat.')))
    assert.equal(report.runs[1].metrics.splDb.max,3)
    if(entry.kind==='vented')assert.ok(report.findings.some(x=>x.metric==='tuningHz'))
    const wrap=structuredClone(input)
    wrap.runs[0].rows[10][2]+=360
    assert.ok(compare(wrap).runs[0].metrics.phaseDeg.max<1e-8)
    const shifted=structuredClone(input)
    shifted.runs[1].rows.splice(20,1)
    assert.ok(compare(shifted).repeats.length)
    for(const change of [x=>x.runs.pop(),x=>x.runs[1].rows.reverse(),
      x=>x.runs[0].rows.splice(10,80),x=>delete x.source.rights,x=>delete x.policy.basis,
      x=>x.runs[1].rows[1][0]=10,x=>x.policy.band[1]=2000,x=>x.runs[1].id='first']){
      const invalid=structuredClone(input)
      change(invalid)
      assert.throws(()=>compare(invalid))
    }
  })
})
