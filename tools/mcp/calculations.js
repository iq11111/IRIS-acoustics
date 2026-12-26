// Executed inside the standard Preview. No JS, selectors or file paths from clients.
export function calculate({driver,demo,variants,room,frequencies}){
  const api=getAPI()
  const {base,Format20,modules:{PR25,Maze,Room9}}=api
  function kindOf(q){
    if(q.ortho27)return 'ortho'
    if(q.bp22)return 'bp'+q.bp22.order
    return q.fold||(q.horn?'horn':q.activePR25?'passive':q.vent?'vented':'sealed')
  }
  function prepare(v,warnings){
    const {kind,params={},project,goal}=v
    const input=v.driver||driver
    if(project){
      if(kind||goal||input||v.turns||v.title)throw Error('Для готового проекта используйте только project и params.')
      const original=Format20.migrate(project)
      const merged={...original,...params}
      if(params.depth!==undefined&&params.driverDepth===undefined)merged.driverDepth=params.depth
      return Format20.migrate(Format20.project(merged))
    }
    if(!kind||(!input&&!demo))throw Error('Задайте kind и driver, готовый project либо явно demo=true.')
    const p={...base,vent:false,volts:2.83,rs:0,project:v.title||kind}
    if(input)Object.assign(p,input,{source:'MCP',driverDepth:input.depth,est:''})
    else warnings.push('Учебные данные IRIS. Сверьте все параметры до изготовления.')
    if(params.depth!==undefined&&params.driverDepth===undefined)p.driverDepth=params.depth
    for(const k of Object.keys(params))if(!Object.hasOwn(base,k))throw Error('Неизвестный параметр IRIS: '+k)
    Object.assign(p,params)
    for(const k of [...api.driverKeys,'t','flange','volts'])
      if(!api.valid(k,p[k]))throw Error('Вне диапазона IRIS: '+k)
    if(p.cut>=p.diam||p.sd>Math.PI*p.diam**2/400)throw Error('Проверьте диаметр, Sd и вырез.')
    const box=kind==='sealed'||kind==='vented'
    const line=kind==='qw'||kind==='bh'
    let q=p
    if(goal){
      if(v.turns!==undefined)throw Error('Задайте turns только для ручной компоновки ЧВ или складного рупора.')
      if(!box&&!line&&kind!=='horn')throw Error('Автоподбор для этого оформления отсутствует. Задайте геометрию.')
      if((goal.port&&kind!=='vented')||(goal.qtc&&kind!=='sealed')||(goal.fb&&kind==='sealed'))
        throw Error('Несовместимые параметры цели.')
      if(p.twin21)throw Error('Для подбора пары используйте build_box или задайте размеры вручную.')
      const r=(box?api.designBox:api.designLine)(p,kind,goal)
      if(!r.q)throw Error(r.reason)
      warnings.push(r.reason,...r.warnings)
      q=r.q
    }else if(box)q.vent=kind==='vented'
    else if(kind==='passive'){
      q.activePR25=true
      if(!q.pr25){
        if(!demo)throw Error('Укажите параметры пассивного излучателя pr25.')
        q.pr25=PR25.preset(q)
        warnings.push('Параметры ПИ оценочные.')
      }
    }else if(kind==='bp4'||kind==='bp6'){
      if(!p.bp22)warnings.push('Стартовые размеры бандпасса IRIS, без оптимизации.')
      q=api.bp22Default(p,Number(kind.at(-1)))
    }else if(kind==='horn')q.horn=true
    else if(line){
      p.fold=kind
      if(!p.free&&!p.walls.length)q=Maze.preset(p,v.turns??3)
    }else if(kind==='ortho'){
      q.ortho27=true
      q.nosov26??=api.noDefault26(p,p.t)
    }
    if(!line&&v.turns!==undefined)throw Error('turns применяется только к ЧВ и складному рупору.')
    if(!goal&&!demo&&!['bp4','bp6','ortho'].includes(kind)&&!line&&
      !['w','h','d'].every(k=>params[k]!==undefined))
      throw Error('Задайте w,h,d либо goal для подбора. Учебные размеры доступны с demo=true.')
    q=Format20.migrate(Format20.project(q))
    if(kindOf(q)!==kind)throw Error('Конфликт флагов оформления и kind.')
    return q
  }
  function solve(v){
    const warnings=[]
    const prepared=prepare(v,warnings)
    if(!prepared.pe||!prepared.xmax)warnings.push('Не заданы Pe или Xmax. Проверка ограничений неполна.')
    const q=api.load(Format20.project(prepared))
    const project=api.current()
    const normalized=Format20.migrate(JSON.parse(JSON.stringify(project)))
    const changed=Object.keys(v.params||{}).filter(k=>JSON.stringify(v.params[k])!==JSON.stringify(normalized[k]))
    if(changed.length)warnings.push('IRIS скорректировала параметры: '+changed.join(', '))
    const kind=kindOf(q)
    if(v.kind&&v.kind!==kind)throw Error('IRIS изменила режим проекта.')
    let data
    if(kind==='ortho'){
      const geo=api.noGeo26(q,q.nosov26)
      const curve=api.hearCurve27(q,geo)
      if(!curve)throw Error(geo.issues.join(' ')||'Недопустимая геометрия ORTHO')
      warnings.push(...geo.issues)
      if(geo.tight)warnings.push('Сверьте зазор магнита.')
      const rows=Array.from({length:513},(_,i)=>{
        const f=10*(curve.limit/10)**(i/512)
        const {db,mm,phase}=curve.sample(f)
        return {f,spl:db,exc:mm,phase}
      })
      data={net:geo.v,limitHz:curve.limit,rows}
    }else{
      data=api.solveModel(api.working(q),api.projectLine(q))
      if(!data?.rows?.length)throw Error('Нет отклика. Проверьте проект.')
    }
    const issues=api.diagnostics()
    const {rows,net,fb,fc,f3,qtc,limitHz,quarter,bp22}=data
    if(!(net>0)||!Number.isFinite(net)||!rows.every(r=>Number.isFinite(r.f)&&Number.isFinite(r.spl)))
      throw Error('Некорректный объём или АЧХ.')
    let field
    if(room){
      if(q.dist!==1||q.angle!==0)throw Error('Для Room9 задайте dist=1 м и angle=0°.')
      field=Room9.simulate(data,{speed:q.speed,...room})
      warnings.push(...field.warnings)
    }
    const samples=(list)=>frequencies.map(f=>{
      if(f<list[0].f||f>list.at(-1).f)return {requested:f,outOfRange:true}
      const nearest=list.reduce((a,b)=>Math.abs(a.f-f)<=Math.abs(b.f-f)?a:b)
      const {f:actual,spl,db,z,phase,exc,air,gd,power}=nearest
      return {requested:f,f:actual,spl,db,z,phase,exc,air,gd,power}
    })
    let drawings
    if(issues.some(i=>i.level==='bad'))warnings.push('Чертёж не выдан до исправления ошибок IRIS.')
    else try{drawings=api.drawings()}catch(e){warnings.push('Раскрой недоступен: '+e.message)}
    return {project,drawings,curves:{...data,room:field},summary:{kind,net,fb,fc,f3,qtc,limitHz,quarter,
      chambers:bp22&&{front:bp22.front.V,rear:bp22.rear.V,peakHz:bp22.peakHz,fHi:bp22.fHi},
      dimensionsMm:q.ortho27?[q.nosov26.w,api.noGeo26(q,q.nosov26).H,q.nosov26.g]:[q.w,q.h,q.d],
      warnings,issues,points:rows.length,samples:samples(rows),
      room:field&&{modeCount:field.modeCount,samples:samples(field.rows)}}}
  }
  return variants.map(v=>{
    try{return JSON.parse(JSON.stringify(solve(v)))}
    catch(e){return {error:e.message,kind:v.kind}}
  })
}

// Only public computation methods on the fixed set of solver modules from engine.js.
export async function inspectOrCall({module,args,section}){
  const {modules,base,fields,Format20,bp22Default,noDefault26}=getAPI()
  const methods=new Map()
  for(const [name,obj] of Object.entries(modules)){
    for(const [key,fn] of Object.entries(obj)){
      if(typeof fn==='function'&&key!=='html')methods.set(name+'.'+key,[obj,fn])
    }
  }
  if(module){
    if(!methods.has(module))throw Error('Неизвестный метод. См. iris_reference.')
    const [obj,fn]=methods.get(module)
    const result=await fn.apply(obj,args)
    if(result===undefined)throw Error('Метод не вернул данные.')
    return JSON.parse(JSON.stringify(result))
  }
  if(section==='vehicle')return {sample:modules.QW19.sample,schema:modules.QW19.schema}
  if(section==='project')return {project:Format20.project(base),bp4:bp22Default(base,4).bp22,
    bp6:bp22Default(base,6).bp22,pr25:modules.PR25.preset(base),nosov26:noDefault26(base,16)}
  const signatures=Object.fromEntries([...methods].map(([key,[,fn]])=>{
    const text=String(fn)
    const args=text.match(/^[^(]*\(([^)]*)\)/)?.[1]??text.split('=>')[0]
    return [key,args.slice(0,150).trim()]
  }))
  return {fields,tsExample:modules.TsBench.example,tsFields:modules.TsBench.fields,signatures}
}
