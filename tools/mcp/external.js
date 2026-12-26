import {z} from 'zod'
import {randomUUID,createHash} from 'node:crypto'
import {mkdir,readFile,writeFile,mkdtemp,lstat} from 'node:fs/promises'
import {join,basename} from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import {openIRIS} from './engine.js'
import {calculate} from './calculations.js'

const programs=['WinISD','BassBox 6 Pro','JBL SpeakerShop']
const kinds=['bp6','bp4','sealed','vented','passive','horn','qw','bh','ortho']
const json=v=>JSON.stringify(v,null,2)
const hash=v=>createHash('sha256').update(v).digest('hex')
const check=(condition,message)=>{if(!condition)throw Error(message)}
const label=z.string().trim().min(1).max(300)
const record=z.record(z.string(),z.unknown())
const receipt=z.strictObject({
  program:z.enum(programs),ticket:z.uuid(),runId:z.uuid(),projectSha256:label,kind:z.enum(kinds),
  driver:record,chambers:z.array(record).max(2),conditions:record,
  version:label,format:label,exportedAt:z.iso.datetime({offset:true}),evidence:label,
  csv:z.string().min(1).max(1000000)
})
const attempt=z.strictObject({program:z.enum(programs),version:label,format:label,
  input:z.enum(['reported','unsupported','failed','untested']),
  calculation:z.enum(['reported','unsupported','failed','untested']),
  output:z.enum(['unsupported','failed','untested']),reason:label,evidence:label})

function matrix(kind,results,mode,attempts){
  return programs.flatMap(program=>kinds.map(k=>{
    const row={program,kind:k,input:'untested',calculation:'untested',output:'untested',
      reason:'Нет протокола стенда для этой схемы'}
    if(k!==kind)return row
    const result=results.find(a=>a.program===program)
    if(result){
      const status=mode==='synthetic'?'synthetic':'reported'
      return {program,kind:k,version:result.version,format:result.format,input:status,calculation:status,
        output:status,evidence:result.evidence}
    }
    const a=attempts.find(a=>a.program===program)
    if(!a)return row
    const entry={...row,...a,mode}
    if(mode==='synthetic')for(const k of ['input','calculation','output'])
      if(entry[k]==='reported')entry[k]='synthetic'
    return entry
  }))
}

export async function prepare(root,{page,buildSha256},{project,mode,band}){
  const [item]=await page.evaluate(calculate,{variants:[{project}],frequencies:[]})
  check(!item.error,item.error)
  const {summary:s,curves}=item,p=item.project.params
  check(!s.issues.some(i=>i.level==='bad'),'Исправьте ошибки геометрии IRIS')
  check(!p.duo29&&!p.twin21&&p.isobaric==='single','Для обмена нужна одна головка')
  const rows=curves.rows
  const [lo,hi]=band??[rows[0].f,Math.min(rows.at(-1).f,s.limitHz??Infinity)]
  check(lo<hi&&lo>=rows[0].f&&hi<=Math.min(rows.at(-1).f,s.limitHz??Infinity),'Полоса вне модели IRIS')
  const reference=rows.filter(r=>r.f>=lo&&r.f<=hi).map(r=>[r.f,r.spl])
  check(reference.length>=3&&reference.every(([f],i)=>!i||f>reference[i-1][0]),'Нужны три или более частоты по возрастанию')
  const driver=Object.fromEntries(['name','fs','qes','qms','vas','re','le','sd','xmax','pe','disp','diam','cut','depth','flange'].map(k=>[k,p[k]]))
  const chambers=p.bp22?await page.evaluate(project=>{
    const api=getAPI(),q=api.Format20.migrate(project),layout=api.modules.Enclosure.bp22Layout(q)
    return ['rear','front'].map(role=>{
      const c=layout[role]
      return {role,netL:c.V,diameterMm:c.D,lengthMm:c.L,tuningHz:c.fb,ql:c.ql,qp:c.qp}
    })
  },item.project):[{role:'main',netL:s.net,...(s.kind==='vented'?{tuningHz:s.fb,lengthMm:p.pl,
    ...(p.slot?{slotMm:[p.sw,p.sh]}:{diameterMm:p.pd})}:{})}]
  const grid=reference.map(([f])=>f)
  const units={fs:'Hz',vas:'L',re:'ohm',le:'mH',sd:'cm²',xmax:'mm',pe:'W',disp:'L',
    diam:'mm',cut:'mm',depth:'mm',flange:'mm',volts:'Vrms',dist:'m',angle:'deg',rs:'ohm',
    hp:'Hz',lp:'Hz',speed:'m/s',qes:'1',qms:'1',ql:'1',qp:'1'}
  const conditions={unit:'dB SPL',frequency:'Hz',volts:p.volts,dist:p.dist,angle:p.angle,
    rs:p.rs,hp:p.hp,lp:p.lp,speed:p.speed,units,environment:'IRIS without Room9',gridSha256:hash(json(grid))}
  const runId=randomUUID(),projectSha256=hash(json(item.project)),kind=s.kind
  const requests=programs.map(program=>({runId,program,ticket:randomUUID(),projectSha256,kind,driver,chambers,conditions}))
  const dir=join(root,'external-'+runId)
  await mkdir(root,{recursive:true})
  await mkdir(dir)
  const save=(file,data)=>writeFile(join(dir,file),data,{flag:'wx'})
  const task={runId,mode,kind,buildSha256,projectSha256,referenceSha256:hash(json(reference)),
    startedAt:new Date().toISOString(),band:[lo,hi],points:grid.length,driver,chambers,conditions,requests,
    warnings:[...s.warnings,...s.issues.map(i=>i.message)],matrix:matrix(kind,[],mode,[])}
  await save('project.json',json(item.project))
  await save('reference.json',json(reference))
  await save('grid.csv','Hz\n'+grid.join('\n'))
  for(const [i,r] of requests.entries())await save('request-'+(i+1)+'.json',json(r))
  await save('task.json',json(task))
  await save('handoff.json',json({mode,runId,kind,requests,grid,project:item.project,
    instructions:'Перенесите данные в программу, сверьте параметры и запишите фактические данные. Не заменяйте отсутствующие результаты расчётом IRIS.'}))
  return {...task,dir}
}

// Compare absolute on-grid levels. Never shift levels or extrapolate.
export function curve(reference,csv){
  const lines=csv.trim().split(/\r?\n/)
  if(/^Hz[,;\t]dB SPL$/i.test(lines[0]))lines.shift()
  check(lines.length===reference.length,'Не совпадает число точек')
  const decimal=value=>{
    const s=value.trim().replace(',','.')
    check(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)&&Number.isFinite(Number(s)),'Некорректное число АЧХ')
    return Number(s)
  }
  const rows=lines.map((line,i)=>{
    const fields=line.split(/[;\t]/.test(line)?/[;\t]/:',')
    check(fields.length===2,'Нужны две колонки Hz и dB SPL')
    const [f,spl]=fields.map(decimal),[hz,iris]=reference[i]
    check(Math.abs(f-hz)<=1e-6&&Math.abs(spl)<1000,'Сетка или уровень вне допуска в строке '+(i+1))
    return {f:hz,iris,spl,deltaDb:spl-iris}
  })
  const peak=k=>rows.reduce((a,b)=>a[k]>=b[k]?a:b)
  const a=peak('iris'),b=peak('spl')
  const maxima=k=>rows.filter((r,i)=>i>0&&i<rows.length-1&&r[k]>rows[i-1][k]&&r[k]>=rows[i+1][k])
    .map(r=>({hz:r.f,db:r[k]}))
  return {irisPeaks:maxima('iris'),externalPeaks:maxima('spl'),peakHz:b.f,peakDb:b.spl,irisPeakHz:a.f,irisPeakDb:a.iris,peakShiftHz:b.f-a.f,peakDeltaDb:b.spl-a.iris,
    rmsDb:Math.sqrt(rows.reduce((sum,r)=>sum+r.deltaDb**2,0)/rows.length),
    maxAbsDb:rows.reduce((m,r)=>Math.max(m,Math.abs(r.deltaDb)),0),rows}
}

export async function compare(root,{runId,results=[],attempts=[]}){
  const dir=join(root,'external-'+z.uuid().parse(runId))
  check(!(await lstat(dir)).isSymbolicLink(),'Недопустимый каталог запуска')
  const read=async file=>{
    const path=join(dir,file)
    check((await lstat(path)).isFile(),'Нужен обычный файл')
    return readFile(path,'utf8')
  }
  const task=JSON.parse(await read('task.json'))
  const raw=await read('reference.json')
  check(task.runId===runId&&task.referenceSha256===hash(raw)&&task.projectSha256===hash(await read('project.json')),
    'Изменены данные контрольного запуска')
  const ref=JSON.parse(raw)
  for(const a of attempts){
    check(a.calculation!=='reported'||a.input==='reported','Нельзя подтвердить расчёт без ввода проекта')
  }
  const entries=[...results,...attempts]
  check(new Set(entries.map(r=>r.program)).size===entries.length,'Повтор программы')
  const seen=new Set(),comparisons=[]
  for(const r of results){
    const request=task.requests.find(q=>q.program===r.program)
    check(request,'Неизвестная программа')
    for(const key of Object.keys(request))check(isDeepStrictEqual(request[key],r[key]),r.program+' — неверное поле '+key)
    const time=Date.parse(r.exportedAt)
    check(time>=Date.parse(task.startedAt)&&time<=Date.now(),'Устаревшая или будущая выгрузка')
    const {rows,...stats}=curve(ref,r.csv)
    check(!rows.every(row=>row.deltaDb===0)||task.mode==='synthetic','Кривая совпадает с IRIS. Проверьте происхождение')
    const digest=hash(json(rows.map(x=>x.spl)))
    check(!seen.has(digest),'Одинаковые АЧХ требуют проверки происхождения')
    seen.add(digest)
    comparisons.push({program:r.program,version:r.version,format:r.format,evidence:r.evidence,
      exportedAt:r.exportedAt,rawSha256:hash(r.csv),...stats,rows})
  }
  const missing=programs.filter(p=>!results.some(r=>r.program===p))
  const status=missing.length?'incomplete':task.mode==='synthetic'?'synthetic':'review'
  const out=await mkdtemp(join(dir,'report-'))
  const report={runId,kind:task.kind,mode:task.mode,status,validated:false,missing,
    matrix:matrix(task.kind,results,task.mode,attempts),comparisons}
  await writeFile(join(out,'input.json'),json({runId,results,attempts}))
  await writeFile(join(out,'report.json'),json(report))
  for(const c of comparisons){
    const lines=c.rows.map(row=>[row.f,row.iris,row.spl,row.deltaDb].join(';'))
    await writeFile(join(out,'levels-'+(programs.indexOf(c.program)+1)+'.csv'),
      ['Hz;IRIS dB SPL;External dB SPL;Delta dB',...lines].join('\n'))
  }
  return {...report,reportId:basename(out),dir:out,comparisons:comparisons.map(({rows,...summary})=>summary)}
}

const reportRef=z.strictObject({runId:z.uuid(),reportId:z.string().regex(/^report-[a-zA-Z0-9_-]{6}$/)})

export async function combine(root,reports){
  const matrixRows=matrix('',[],'',[])
  const seen=new Set()
  let mode
  for(const entry of reports){
    const {runId,reportId}=reportRef.parse(entry)
    const folder=join(root,'external-'+runId),dir=join(folder,reportId),file=join(dir,'report.json')
    check((await lstat(folder)).isDirectory()&&(await lstat(dir)).isDirectory()&&(await lstat(file)).isFile(),
      'Проверьте каталог отчёта')
    const report=JSON.parse(await readFile(file,'utf8'))
    check(report.runId===runId&&kinds.includes(report.kind)&&!seen.has(report.kind),'Нужен один отчёт на оформление')
    check(!mode||mode===report.mode,'Нельзя смешивать стенд и синтетические проверки')
    mode=report.mode
    seen.add(report.kind)
    for(const row of matrixRows.filter(r=>r.kind===report.kind)){
      const data=report.matrix.find(r=>r.program===row.program&&r.kind===row.kind)
      check(data,'Не хватает строки матрицы')
      Object.assign(row,data,{source:file})
      if(!data.reason)delete row.reason
    }
  }
  const dir=await mkdtemp(join(root,'matrix-'))
  const result={mode,validated:false,matrix:matrixRows,dir}
  await writeFile(join(dir,'matrix.json'),json(result))
  return result
}

export function registerExternal(server,root,response){
  server.registerTool('iris_external',{
    description:'Подготовить контрольный проект и сравнить внешние АЧХ WinISD, BassBox 6 Pro и JBL SpeakerShop. prepare требует project и mode. compare требует runId, results и/или attempts. matrix объединяет reports по оформлениям. Только файловый обмен, без управления программами.',
    inputSchema:{action:z.enum(['prepare','compare','matrix']),project:record.optional(),mode:z.enum(['synthetic','bench']).optional(),
      band:z.tuple([z.number().positive(),z.number().positive()]).optional(),runId:z.uuid().optional(),
      reports:z.array(reportRef).min(1).max(9).optional(),results:z.array(receipt).max(3).optional(),attempts:z.array(attempt).max(3).optional()}
  },async o=>{
    if(o.action==='matrix'){
      check(o.reports&&Object.keys(o).length===2,'Нужен только список reports')
      return response(await combine(root,o.reports))
    }
    check(!o.reports,'reports доступно только для matrix')
    if(o.action==='compare'){
      check(o.runId&&!o.project&&!o.mode&&!o.band,'Укажите только runId и результаты запуска')
      return response(await compare(root,o))
    }
    check(o.project&&o.mode&&!o.runId&&!o.results&&!o.attempts,'Нужны project, mode и при необходимости band')
    const engine=await openIRIS()
    try{return response(await prepare(root,engine,o))}finally{await engine.browser.close()}
  })
}
