import {z} from 'zod'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {run} from './engine.js'
import {calculate} from './calculations.js'
import {folder} from './exports.js'

const num=z.number(),pos=num.positive(),label=z.string().trim().min(1).max(200)
const ts=z.strictObject({fs:pos,qes:pos,qms:pos,vas:pos,re:pos,le:num.nonnegative(),sd:pos})
const band=z.tuple([pos,pos])
const limits=z.strictObject({ohm:pos,phaseDeg:pos,splDb:pos,peakHz:pos,tuningHz:pos})
const control=z.array(z.tuple([pos,pos,num])).min(3).max(10000)
export const seriesSchema=z.strictObject({
  kind:z.enum(['sealed','vented']),project:z.record(z.string(),z.unknown()),
  passport:ts,measured:ts,
  source:z.strictObject({synthetic:z.boolean(),model:label,sample:label,origin:label,rights:label,
    publishCurves:z.boolean(),publishSummary:z.boolean()}),
  setup:z.strictObject({calibration:label,conditions:label,wiring:label,temperatureC:num,
    volts:pos,distanceM:pos,angleDeg:num,volumeL:pos}),
  policy:z.strictObject({band,maxStepHz:pos,offsetDb:num,limits,repeat:limits,volumeL:pos,
    basis:label,peaks:z.array(band).min(1).max(2)}),
  resistor:z.strictObject({ohm:pos,toleranceOhm:pos,phaseDeg:pos,before:control,after:control}),
  runs:z.array(z.strictObject({id:label,fbHz:pos.optional(),
    rows:z.array(z.tuple([pos,pos,num,num])).min(3).max(10000)})).min(2).max(8)
})

const rad=Math.PI/180
function point(f,z,phase,spl){
  const re=z*Math.cos(phase*rad),im=z*Math.sin(phase*rad)
  if(![f,z,re,im,spl].every(Number.isFinite)||z<=0)throw Error('Некорректная точка кривой.')
  return {f,re,im,z,phase,spl}
}

// Keep measured frequencies. Interpolate the reference in rectangular coordinates.
function residuals(actual,reference){
  let j=0
  return actual.map(a=>{
    while(j+2<reference.length&&reference[j+1].f<a.f)j++
    const b=reference[j],c=reference[j+1],t=(a.f-b.f)/(c.f-b.f)
    if(t<0||t>1)throw Error('Экстраполяция запрещена.')
    const lerp=k=>b[k]+t*(c[k]-b[k])
    const re=lerp('re'),im=lerp('im'),z=Math.hypot(re,im)
    if(!(z>0))throw Error('Нулевой опорный импеданс.')
    const phase=Math.atan2(im,re)/rad
    return {f:a.f,re:a.re-re,im:a.im-im,ohm:Math.hypot(a.re-re,a.im-im),
      magnitudeOhm:a.z-z,levelDb:20*Math.log10(a.z/z),
      phaseDeg:Math.atan2(Math.sin((a.phase-phase)*rad),Math.cos((a.phase-phase)*rad))/rad,
      splDb:a.spl-lerp('spl')}
  })
}
function stats(rows,key){
  let sum=0,max=-1,hz
  for(const row of rows){
    const value=Math.abs(row[key])
    sum+=value*value
    if(value>max){max=value;hz=row.f}
  }
  if(!Number.isFinite(sum)||!rows.length)throw Error('Недостаточно корректных точек.')
  return {rms:Math.sqrt(sum/rows.length),max,hz,count:rows.length}
}
function peak(rows,[lo,hi]){
  const range=rows.filter(p=>p.f>=lo&&p.f<=hi)
  const peaks=range.filter((p,i)=>i>0&&i<range.length-1&&p.z>range[i-1].z&&p.z>range[i+1].z)
  if(peaks.length!==1||range.some(p=>p.z>peaks[0].z))return null
  return {hz:peaks[0].f,ohm:peaks[0].z}
}
const causes={
  ohm:'Проверьте сопротивление проводов, нагрев и калибровку.',
  phaseDeg:'Проверьте полярность и задержку каналов.',
  splDb:'Сверьте расстояние, напряжение и калибровку микрофона.',
  peakHz:'Проверьте частотное разрешение, монтаж и герметичность.',
  tuningHz:'Сверьте длину порта, зазор и метод определения Fb.',
  volumeL:'Сверьте вытеснение и чистый объём.'
}
export function compareSeries(input,curve){
  const {kind,policy,resistor,runs,setup,source}=input
  const [lo,hi]=policy.band
  if(lo>=hi||policy.peaks.length!==(kind==='vented'?2:1)||
    policy.peaks.some(([a,b],i)=>a>=b||a<lo||b>hi||i&&a<policy.peaks[i-1][1]))
    throw Error('Проверьте полосу и окна пиков импеданса.')
  if(new Set(runs.map(r=>r.id)).size!==runs.length)throw Error('Нужны разные коды проходов.')
  const findings=[]
  function check(scope,metric,value,limit,hz){
    if(!Number.isFinite(value)||Math.abs(value)>limit)
      findings.push({scope,metric,value,limit,hz,check:causes[metric]})
  }
  function select(rows,name){
    if(rows[0].f>lo||rows.at(-1).f<hi)throw Error(name+': неполный охват полосы.')
    for(let i=1;i<rows.length;i++){
      const gap=rows[i].f-rows[i-1].f
      if(gap<=0||rows[i].f>lo&&rows[i-1].f<hi&&gap>policy.maxStepHz)
        throw Error(name+': порядок частот или пропуск в строке '+(i+1))
    }
    const selected=rows.filter(p=>p.f>=lo&&p.f<=hi)
    if(selected.length<3)throw Error(name+': мало точек в полосе.')
    return selected
  }
  const model=curve.rows.map(p=>point(p.f,p.z,p.zPhase,p.spl))
  if(model[0].f>lo||model.at(-1).f<hi)throw Error('Полоса выходит за пределы модели.')
  check('setup','volumeL',setup.volumeL-curve.net,policy.volumeL)
  const controls={}
  for(const stage of ['before','after']){
    const scope='control.'+stage
    const rows=select(resistor[stage].map(([f,z,phase])=>point(f,z,phase,0)),scope)
    const delta=rows.map(p=>({f:p.f,ohm:p.z-resistor.ohm,phaseDeg:Math.atan2(p.im,p.re)/rad}))
    controls[stage]={}
    for(const [key,limit] of [['ohm',resistor.toleranceOhm],['phaseDeg',resistor.phaseDeg]]){
      const metric=controls[stage][key]=stats(delta,key)
      check(scope,key,metric.max,limit,metric.hz)
    }
  }
  const passes=runs.map(r=>{
    if((kind==='vented')!==(r.fbHz!=null))throw Error('fbHz обязателен только для ФИ.')
    const all=r.rows.map(([f,z,phase,spl])=>point(f,z,phase,spl+policy.offsetDb))
    const rows=select(all,r.id)
    if(rows.some(p=>p.re<0))findings.push({scope:r.id,metric:'negativeRe',check:causes.phaseDeg})
    return {all,rows,fbHz:r.fbHz,id:r.id}
  })
  const processed={model,runs:[],repeats:[]}
  function compare(a,b,scope,tolerance,store){
    const delta=residuals(a.rows,b.all)
    store.push(delta)
    const metrics={}
    for(const key of ['ohm','magnitudeOhm','levelDb','phaseDeg','splDb']){
      const m=metrics[key]=stats(delta,key)
      if(tolerance[key])check(scope,key,m.max,tolerance[key],m.hz)
    }
    const peaks=policy.peaks.map(window=>{
      const actual=peak(a.rows,window),reference=peak(b.all,window)
      const differenceHz=actual&&reference?actual.hz-reference.hz:null
      check(scope,'peakHz',differenceHz,tolerance.peakHz,actual?.hz)
      return {window,actual,reference,differenceHz}
    })
    const tuningHz=kind==='vented'?a.fbHz-b.fbHz:null
    if(kind==='vented')check(scope,'tuningHz',tuningHz,tolerance.tuningHz)
    return {scope,metrics,peaks,tuningHz,excluded:a.all.length-a.rows.length}
  }
  const comparisons=passes.map(a=>compare(a,{all:model,fbHz:curve.fb},'model.'+a.id,policy.limits,processed.runs))
  const repeats=[]
  for(let i=1;i<passes.length;i++)for(let j=0;j<i;j++)
    repeats.push(compare(passes[i],passes[j],'repeat.'+i+'-'+j,policy.repeat,processed.repeats))
  const report={status:findings.length?'review':'within-limits',synthetic:source.synthetic,
    model:source.model,sample:source.sample,units:{frequency:'Hz',impedance:'ohm',phase:'deg',spl:'dB',volume:'l'},
    tsDifference:Object.fromEntries(Object.keys(input.measured).map(k=>[k,input.measured[k]-input.passport[k]])),
    uncertainty:'not-estimated',otherEnclosures:['sealed','vented','passive','bp4','bp6','horn','qw','bh','ortho'].filter(k=>k!==kind),
    independentReview:false,kind,policy,controls,runs:comparisons,repeats,findings,
    volumeL:curve.net,modelFbHz:curve.fb??null,runIds:runs.map(r=>r.id),
    limitations:['Проверена одна серия одного экземпляра. Остальные модели и режимы не оценены.',
      'Пики модуля импеданса не идентифицируют механическую моду. Причины расхождений требуют проверки.',
      'Нет автоматического подтверждения T/S, прав, независимого повтора или разрешения на публикацию.']}
  return {report,processed}
}

export function registerValidation(server,root,response){
  server.registerTool('iris_validate',{
    description:'Сравнить серию ЗЯ или ФИ с расчётом IRIS по измеренным T/S. rows: [Гц, Ом, градусы, дБ SPL], контроль: [Гц, Ом, градусы]. Задайте полосу и допуски заранее. Отчёт локальный.',
    inputSchema:seriesSchema
  },async input=>{
    const {project,measured,setup,kind}=input
    const params={...measured,tsData:null,volts:setup.volts,dist:setup.distanceM,angle:setup.angleDeg}
    const {value:[result],buildSha256}=await run(calculate,{variants:[{project,params}],frequencies:[40]})
    if(result.error)throw Error(result.error)
    const q=result.project.params
    if(result.summary.kind!==kind||q.twin21||q.duo29||q.isobaric!=='single')
      throw Error('Нужен соответствующий проект ЗЯ или ФИ с одной головкой.')
    if(result.summary.issues.some(i=>i.level==='bad')||Object.keys(params).some(k=>q[k]!==params[k]))
      throw Error('Проверьте геометрию, T/S и условия расчёта.')
    const {report,processed}=compareSeries(input,result.curves)
    report.projectWarnings=!!(result.summary.issues.length||result.summary.warnings.length)
    Object.assign(report,{buildSha256,algorithm:'series-1',warnings:result.summary.warnings,
      issues:result.summary.issues})
    const dir=await folder(root),files={}
    for(const [name,data] of Object.entries({input,project:result.project,processed,report})){
      files[name]=join(dir,name+'.json')
      await writeFile(files[name],JSON.stringify(data,null,2))
    }
    return response({...report,files})
  })
}
