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
    const {kind,project,goal}=v
    if(v.ocrVerified===false)throw Error('OCR: сверьте значения и единицы с паспортом.')
    const params={...v.params}
    for(const [key,unit] of Object.entries(v.units||{})){
      const scale=['w','h','d','t','x','y','diam','cut','depth','driverDepth','flange','xmax','pd','pl','px','py'].includes(key)
        ?{mm:1,cm:10}:['vas','disp'].includes(key)?{l:1,m3:1000}
        :key==='sd'?{cm2:1,mm2:.01}:key==='volts'?{Vrms:1}:key==='pe'?{W:1}:key==='re'?{ohm:1}:{}
      if(!Object.hasOwn(scale,unit)||!Number.isFinite(params[key]))
        throw Error('Проверьте значение и единицу params.'+key+': '+unit)
      params[key]*=scale[unit]
    }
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
    const optimize=goal&&['passive','bp4','bp6','ortho'].includes(kind)
    if(goal&&!optimize){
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
      if(!p.bp22&&!optimize)warnings.push('Стартовые размеры бандпасса IRIS, без оптимизации.')
      q=api.bp22Default(p,Number(kind.at(-1)))
    }else if(kind==='horn')q.horn=true
    else if(line){
      p.fold=kind
      if(!p.free&&!p.walls.length)q=Maze.preset(p,v.turns??3)
    }else if(kind==='ortho'){
      q.ortho27=true
      q.nosov26??=api.noDefault26(p,p.t)
    }
    if(optimize){
      if(goal.port||goal.qtc||kind==='ortho'&&goal.fb)throw Error('Несовместимая цель.')
      let best,accepted=0,last
      const target=goal.vb&&kind!=='ortho'?Math.cbrt((goal.vb+p.disp)*1e6/
        ((q.w-2*q.t)*(q.h-2*q.t)*(q.d-2*q.t))):1
      for(const size of [...new Set([1,target,target*.85,target*1.1,target*1.25])])
        for(const tune of [1,.75,1.25])try{
          let a=structuredClone(q)
          if(a.ortho27){
            const n=a.nosov26
            n.w*=size;n.g*=tune
          }else{
            for(const k of ['w','h','d'])a[k]=Math.round(2*q.t+(q[k]-2*q.t)*size)
            a.x=a.w/2;a.y=a.h/2
            if(a.bp22){
              const b=a.bp22
              b.rear=Math.round(b.rear*size);b.lf=Math.round(b.lf*tune)
              if(b.order===6)b.lr=Math.round(b.lr*tune)
            }else{
              a.pr25.add=Math.max(0,(a.pr25.m+a.pr25.add)*tune-a.pr25.m)
              a.pr25=PR25.layout(a,a.pr25,true)
            }
          }
          a=Format20.migrate(Format20.project(a))
          let net,fb,low,dims
          if(a.ortho27){
            const n=a.nosov26,g=api.noGeo26(a,n)
            if(g.issues.length)continue
            const curve=api.hearCurve27(a,g)
            if(!curve)continue
            net=g.v;dims=[n.w,g.H,n.g]
            const levels=Array.from({length:64},(_,i)=>curve.sample(10*(curve.limit/10)**(i/63)).db)
            const index=levels.findIndex(x=>x>=Math.max(...levels)-3)
            low=index<0?null:10*(curve.limit/10)**(index/63)
          }else{
            const trial=api.evaluateCandidate(a)
            if(!trial?.result||trial.issues.some(i=>i.level==='bad'))continue
            const r=trial.result
            net=r.net;fb=r.fb??r.bp22?.front?.fb;low=r.f3
            dims=[a.w,a.h,a.d+a.flange]
          }
          if(dims.some((d,i)=>d>([goal.width,goal.height,goal.depth][i]??Infinity)))continue
          const error=(x,y)=>y?Math.abs(Math.log(x/y)):0
          const score=error(net,goal.vb)+error(fb,goal.fb)+(goal.vb||goal.fb?0:low)
          if(!(net>0&&low>0&&Number.isFinite(score)))continue
          accepted++
          if(!best||score<best.score)best={a,score,net,fb}
        }catch(err){last=err.message}
      if(!best)throw Error(last||'Нет допустимого варианта на сетке. Проверьте размеры и цели.')
      q=best.a
      warnings.push('Локальный подбор, допустимых вариантов: '+accepted+'. V = '+best.net.toFixed(2)+' л'+
        (best.fb?' · Fb = '+best.fb.toFixed(2)+' Гц':'')+'. Сверьте отклонение от цели.')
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
  const api=getAPI()
  const {modules,base,fields,Format20,bp22Default,noDefault26}=api
  const adapters={
    'Coil14.simulate':'p,data',
    'PortAdvice14.suggest':'p',
    'Song13.analyze':'p,g=null,r=null',
    'Song13.onAxis':'p,g=null,r=null,a=null,frequencies',
    'PortGap13.geometry':'p,g=null',
    'PortGap13.solve':'p,b=null,L,nominal',
    'PortGap13.circuit':'gap,rho,baseMass,wallZ=null,omega',
    'BraceGeometry.mask':'p,index,spec,x,y',
    'Shape.issues':'q',
    'Solid.readSTL':'bytes,unit,walls',
    'Solid.wave':'mesh,s,c,sigmaOverride,steps=0',
    'PR25.project':'p,face,matrix2x4,sep=0,xy',
    'PR25.model':'a,Cab,hz',
    'Phasor15.solve':'data,project,detail=false,hz',
    'AirMix16.prepare':'model,field,kind,time',
    'AirMix16.grid':'m,face,depth,channel,uv'
  }
  const methods=new Map(),observed={}
  const approved=api.approved
  for(const [name,obj] of Object.entries(modules)){
    for(const [key,fn] of Object.entries(obj)){
      if(typeof fn!=='function'||key==='html')continue
      const id=name+'.'+key,text=String(fn)
      const native=text.match(/^(\w+)\s*=>/)?.[1]??text.match(/^[^(]*\(([^)]*)\)/)?.[1]?.trim()??''
      const signature=adapters[id]??native.slice(0,150)
      observed[id]=[signature,native]
      if(Object.hasOwn(approved,id)&&approved[id][0]===signature&&approved[id][1]===native)
        methods.set(id,[obj,fn])
    }
  }
  if(section==='inventory'&&module===undefined)return observed
  if(module!==undefined){
    if(!methods.has(module))throw Error('Неизвестный метод. См. iris_reference.')
    const [obj,fn]=methods.get(module)
    // Callbacks stay inside Preview. Only data crosses the JSON boundary.
    const [p,b,c,d,e]=args
    const issues=[]
    switch(module){
      case 'Coil14.simulate': {
        const line=api.projectLine(p),info=api.ventClearance(p)
        args[2]=(re,hz)=>api.solveModel(api.working({...p,thermal:'hot',hotRe:re,
          source13:true,sourceHz13:hz},info),line)?.rows?.[0]
        break
      }
      case 'PortAdvice14.suggest': {
        const initial=api.evaluateCandidate(structuredClone(p))
        if(!initial?.result)throw Error('Проверьте исходный проект ФИ.')
        args[1]=q=>{
          const n=api.validate(structuredClone(q))
          api.syncDriverVolume(n)
          if(!api.fitPort(n)||['x','y','px','py','pl','d','ribX','ribX2','lp'].some(k=>n[k]!==q[k]))return null
          const a=api.evaluateCandidate(n)
          if(!a?.result||a.issues.some(i=>i.level==='bad'||!initial.issues.some(j=>j.s===i.s)))return null
          const input=api.working(n,a.cooling),g=api.portGeometry(n)
          return {song:modules.Song13.analyze(input,g,a.result),result:a.result,input,g}
        }
        break
      }
      case 'Song13.analyze':
      case 'Song13.onAxis':
        args[2]??=modules.Enclosure.simulate(p)
        args[1]??=api.portGeometry(p)
        if(module==='Song13.onAxis')args[3]??=modules.Song13.analyze(p,args[1],args[2])
        break
      case 'PortGap13.geometry': {
        const g=b??api.portGeometry(p)
        // portGeometry already applied the outlet correction.
        args[1]=g.gap13?.active?{...g,leff:g.gap13.leff0}:g
        break
      }
      case 'PortGap13.solve': args[1]??=api.portGeometry(p);args[4]=api.portGeometry;break
      case 'PortGap13.circuit':
        if(d!=null){
          if(!Number.isFinite(d.R)||!Number.isFinite(d.X))throw Error('wallZ: {R,X}')
          args[3]=()=>({...d})
        }
        break
      case 'Shape.issues': args[1]=(message,level)=>issues.push({message,level});break
      case 'Solid.readSTL':
        if(!Array.isArray(p)||!p.every(x=>Number.isInteger(x)&&x>=0&&x<=255))throw Error('STL: нужны байты 0–255.')
        args[0]=Uint8Array.from(p).buffer
        break
      case 'PR25.project':
        if(!Array.isArray(c)||c.length!==2||!c.every(r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)))
          throw Error('Нужна матрица проекции 2×4.')
        args[2]=(x,y,z)=>c.map(([a,b,c,d])=>a*x+b*y+c*z+d)
        args[3]??=0
        break
    }
    let result=await fn.apply(obj,args)
    switch(module){
      case 'Solid.check': return true
      case 'Shape.issues': return issues
      case 'BraceGeometry.ventGap': if(result===Infinity)return null;break
      case 'BraceGeometry.mask':
        if(![d,e].every(Number.isFinite))throw Error('Задайте координаты x и y.')
        return result(d,e)
      case 'PortGap13.circuit':
        if(!Number.isFinite(e)||e<=0||typeof result!=='function')throw Error('Задайте активный зазор или wallZ и частоту в рад/с.')
        result=result(e)
        break
      case 'PR25.project':
        if(!result.det)throw Error('Вырожденная проекция.')
        if(e!=null){
          if(!Array.isArray(e)||e.length!==2||!e.every(Number.isFinite))throw Error('Нужны две координаты.')
          result.uv=result.uv(e)
        }
        break
      case 'PR25.model':
        if(c!=null){
          if(!Number.isFinite(c)||c<=0)throw Error('Нужна положительная частота в Гц.')
          result.load=result.load(c)
        }
        break
      case 'Phasor15.solve': if(d!=null)result.probe=result.probe(d);break
      case 'AirMix16.prepare': if(d!=null)result.at=result.at(d);break
      case 'AirMix16.grid': if(e!=null)result.point=result.point(...e);break
      case 'Solid.wave':
        if(e!=null){
          if(!Number.isInteger(e)||e<0||e>1000)throw Error('Допустимо 0–1000 шагов.')
          result.pressure=result.advance(e*result.dt)
        }
        break
    }
    if(result===undefined)throw Error('Метод не вернул данные.')
    if(typeof result==='number'&&!Number.isFinite(result))throw Error('Нет конечного численного результата.')
    return JSON.parse(JSON.stringify(result,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):
      v instanceof Map||v instanceof Set?[...v]:v))
  }
  if(section==='vehicle')return {sample:modules.QW19.sample,schema:modules.QW19.schema}
  if(section==='project')return {project:Format20.project(base),bp4:bp22Default(base,4).bp22,
    bp6:bp22Default(base,6).bp22,pr25:modules.PR25.preset(base),nosov26:noDefault26(base,16)}
  const signatures=Object.fromEntries([...methods.keys()].map(id=>[id,observed[id][0]]))
  return {fields,tsExample:modules.TsBench.example,tsFields:modules.TsBench.fields,signatures}
}
