import {z} from 'zod'
import {openIRIS} from './engine.js'
import {calculate,inspectOrCall} from './calculations.js'

const kinds=['sealed','vented','passive','bp4','bp6','horn','qw','bh','ortho']
const metrics=['low','ripple','spl','z','exc','power','air','temperature','volume','area','width','height','depth']
const sign=k=>['spl','z'].includes(k)?-1:1
const pos=z.number().positive(),nn=z.number().nonnegative()
const optionalLimits=z.strictObject(Object.fromEntries(metrics.map(k=>[k,z.number().optional()])))
const box=z.strictObject({w:pos,h:pos,d:pos,t:pos,x:pos,y:pos,px:pos,py:pos,pd:pos.optional(),pl:pos,
  volts:pos,dist:pos,angle:nn,rs:nn,hp:nn.optional(),lp:nn.optional(),speed:pos.optional()})
const coil=z.strictObject({material:z.enum(['cu','al']),ambient:z.number(),mass:pos,rth:pos,winding:pos,
  plate:pos,hz:pos,duration:pos,pause:nn})
const pr=z.strictObject({n:pos.int(),sd:pos,m:pos,cms:pos,add:nn,q:pos,x:pos,disp:nn,depth:pos,diam:pos,cut:pos,
  spots:z.array(z.strictObject({face:z.enum(['back','front','top','bottom','left','right']),u:pos,v:pos})).max(8)})

export function registerOptimizer(server,driver,response){
  server.registerTool('iris_optimize',{
    description:'Сравнить 9 оформлений одной головки на общей сетке. box в мм, dist в м, angle в градусах, volts RMS. limits обязательны при задании, priorities по убыванию важности. low Гц, ripple дБ, spl дБ SPL и z Ом максимизируются по минимуму, exc мм, power Вт, air м/с, temperature °C, volume л, area м². Проверить winner через iris_calculate.',
    inputSchema:{driver,box,band:z.tuple([pos,pos]),limits:optionalLimits.default({}),
      priorities:z.array(z.enum(metrics)).min(1).max(5),budget:z.number().int().min(9).max(54).default(27),
      varyFilters:z.boolean().default(false),strategy:z.enum(['initial','adaptive']).default('adaptive'),stepMm:pos.max(10).default(1),
      tsPct:pos.max(25).default(5),toleranceMm:pos.max(10).default(1),coil:coil.optional(),pr25:pr.optional()}
  },async input=>{
    const {page,browser,buildSha256}=await openIRIS()
    try{return response({buildSha256,...await optimize(page,input)})}
    finally{await browser.close()}
  })
}

// Linear interpolation on the same log-spaced frequency grid, never extrapolate.
export function gridMetrics(rows,grid,kind){
  if(rows[0].f>grid[0]||rows.at(-1).f<grid.at(-1))throw Error('Полоса вне сетки решателя')
  let i=1
  const samples=grid.map(f=>{
    while(rows[i].f<f)i++
    const a=rows[i-1],b=rows[i]
    return k=>Number.isFinite(a[k])&&Number.isFinite(b[k])?a[k]+(b[k]-a[k])*(f-a.f)/(b.f-a.f):NaN
  })
  function extreme(k,fn=Math.max){
    const value=fn(...samples.map(s=>s(k)))
    return Number.isFinite(value)?value:null
  }
  const peak=extreme('spl'),spl=extreme('spl',Math.min)
  if(peak===null||spl===null)throw Error('Нет АЧХ')
  return {low:grid[samples.findIndex(s=>s('spl')>=peak-3)],ripple:peak-spl,spl,z:extreme('z',Math.min),
    exc:extreme('exc'),power:extreme('power'),air:['sealed','passive'].includes(kind)?null:extreme('air')}
}

export function rank(items,keys){
  const valid=items.filter(a=>!a.reasons.length)
  const diff=(a,b,k)=>sign(k)*(a.metrics[k]-b.metrics[k])
  return valid.filter(a=>!valid.some(b=>keys.every(k=>diff(b,a,k)<=0)&&keys.some(k=>diff(b,a,k)<0)))
    .sort((a,b)=>keys.map(k=>diff(a,b,k)).find(Boolean)||a.id-b.id)
    .filter((a,i,list)=>!i||keys.some(k=>diff(a,list[i-1],k)!==0))
}

// Retain only the computational results, without transferring drawings to Node.
async function solve(page,v,driver){
  const handle=await page.evaluateHandle(calculate,{driver,variants:[v],frequencies:[]})
  try{return await handle.evaluate(([r])=>{
    if(r.error)return {error:r.error}
    const {summary,project,curves,drawings}=r
    const area=drawings?.rows?.reduce((sum,[,n,x,y])=>sum+n*x*y/1e6,0)
    const rows=curves.rows.map(({f,spl,z,exc,power,air})=>({f,spl,z,exc,power,air}))
    return {summary,project,rows,area,geo:project.params.ortho27?getAPI().noGeo26(project.params,project.params.nosov26).issues:[]}
  })}finally{await handle.dispose()}
}

function resize(p,factor){
  for(const key of ['w','h','d','x','y','px','py'])p[key]*=factor
  if(p.bp22)p.bp22.rear*=factor
  if(p.nosov26){p.nosov26.w*=factor;p.nosov26.g*=factor}
  for(const wall of p.walls||[])for(const key of ['x1','y1','x2','y2'])if(Number.isFinite(wall[key]))wall[key]*=factor
}

function refine(project,amount,varyFilters){
  const copy=structuredClone(project),p=copy.params
  resize(p,1+amount)
  p.x*=1-amount/3
  if(p.vent){p.pl*=1-amount;p.pd*=1+amount/2}
  if(p.bp22){
    p.bp22.lf*=1-amount
    if(p.bp22.order===6)p.bp22.lr*=1+amount
  }
  if(p.pr25)p.pr25.add=Math.max(0,(p.pr25.add+p.pr25.m)*(1+amount)-p.pr25.m)
  if(p.horn)p.len*=1+amount
  if(varyFilters)for(const key of ['hp','lp'])if(p[key])p[key]*=1+amount
  return copy
}

function rounded(project,step){
  const copy=structuredClone(project),p=copy.params
  function snap(obj,keys){
    if(obj)for(const k of keys)if(Number.isFinite(obj[k]))obj[k]=Number((Math.round(obj[k]/step)*step).toFixed(6))
  }
  snap(p,['w','h','d','x','y','px','py','pl','pd'])
  snap(p.bp22,['rear','lf','lr','df','dr'])
  snap(p.nosov26,['w','g'])
  for(const w of p.walls||[])snap(w,['x1','x2','y1','y2'])
  return copy
}

export async function optimize(page,input){
  const {driver,box,band:[lo,hi],budget,limits,priorities,stepMm,tsPct,toleranceMm,coil,pr25,strategy='adaptive'}=input
  if(lo>=hi||lo<10||hi>1000)throw Error('Нужна возрастающая полоса в пределах 10–1000 Гц')
  if(coil&&(coil.hz<lo||coil.hz>hi))throw Error('Частота нагрева вне полосы')
  if(box.hp&&box.lp&&box.hp>=box.lp)throw Error('ФВЧ должен быть ниже ФНЧ')
  const grid=Array.from({length:65},(_,i)=>i===64?hi:lo*(hi/lo)**(i/64))
  const conditions={volts:box.volts,rs:box.rs,angle:box.angle,dist:box.dist,speed:box.speed??343}
  if(!input.varyFilters)Object.assign(conditions,{hp:box.hp??0,lp:box.lp??0})
  const trials=[],projects=[],sensitivity=[]
  const report={input,grid,conditions,trials,sensitivity,stop:'budget',strategy,
    safety:driver.xmax&&driver.pe?'check-model-limits':'incomplete',
    order:priorities.map(key=>({key,direction:sign(key)>0?'min':'max'}))}
  if(limits.width<driver.diam){
    const reason='Ширина меньше диаметра фланца при фронтальной установке'
    return {...report,status:'incompatible',stop:reason,families:kinds.map(kind=>({kind,accepted:0,reasons:[reason]}))}
  }
  async function evaluate(v,kind){
    const reasons=[]
    try{
      const r=await solve(page,v,v.project?undefined:driver)
      if(r.error)throw Error(r.error)
      const {summary:s,project,rows,area,geo}=r,p=project.params
      if(s.kind!==kind)throw Error('Смена оформления')
      for(const [k,value] of Object.entries(conditions))if(p[k]!==value)throw Error('Изменилось условие '+k)
      if(s.limitHz&&hi>s.limitHz)throw Error('Предел модели '+s.limitHz+' Гц')
      reasons.push(...geo,...s.issues.filter(i=>i.level==='bad').map(i=>i.message))
      const [width,height,d]=s.dimensionsMm
      const m={...gridMetrics(rows,grid,kind),width,height,depth:d+p.flange,volume:s.net,
        area:Number.isFinite(area)&&area>0?area:null,temperature:null}
      const warnings=[...s.warnings,...s.issues.filter(i=>i.level!=='bad').map(i=>i.message)]
      if(coil&&kind!=='ortho')try{
        const heat=await page.evaluate(inspectOrCall,{module:'Coil14.simulate',args:[p,coil]})
        if(!Number.isFinite(heat.hot?.temp))throw Error('Нет температуры')
        m.temperature=heat.hot.temp
        m.afterPause=heat.end.temp
        if(heat.stopped)reasons.push('Coil14 остановил нагрев до конца сигнала')
      }catch(e){warnings.push(e.message)}
      for(const k of new Set([...Object.keys(limits),...priorities])){
        if(!Number.isFinite(m[k]))reasons.push('Нет показателя '+k)
        else if(sign(k)*(m[k]-limits[k])>0)reasons.push(k+' вне предела на '+Math.abs(m[k]-limits[k]))
      }
      if(m.low===lo)warnings.push('Уровень −3 дБ достигнут на краю полосы. Уточните нижнюю границу.')
      if(s.chambers)m.chambers=s.chambers
      if(kind==='passive'&&p.pr25)m.addedMass=p.pr25.add
      if(p.hp&&p.lp&&p.hp>=p.lp)reasons.push('ФВЧ ≥ ФНЧ')
      if(driver.xmax&&m.exc>driver.xmax)reasons.push('Xmax')
      if(driver.pe&&m.power>driver.pe)reasons.push('Pe')
      return {metrics:m,project,reasons,warnings,filters:{hp:p.hp,lp:p.lp}}
    }catch(e){return {reasons:[e.message]}}
  }
  const visits=new Map()
  const seeds={},active=kinds.filter(k=>k!=='passive'||pr25)
  for(let id=0;id<budget;id++){
    const round=Math.floor(id/active.length)
    let kind=active[id%active.length],parent
    if(round){
      const front=rank(trials,priorities)
      if(strategy==='adaptive'&&round>=2&&front.length){
        parent=front[(id-2*active.length)%Math.min(3,front.length)]
        kind=parent.kind
      }else parent=seeds[kind]
    }
    const key=parent?.id??kind
    const visit=visits.get(key)??0
    if(round)visits.set(key,visit+1)
    const amount=(visit%2?1:-1)*.12/(1+Math.floor(visit/2))
    const params={...box,...conditions}
    if(kind==='passive')params.pr25=pr25
    if(round&&!parent)resize(params,1+amount)
    const variant=parent?{project:rounded(refine(projects[parent.id],amount,input.varyFilters),stepMm)}:{kind,params}
    const {project,...trial}=await evaluate(variant,kind)
    projects.push(project)
    trials.push({id,kind,parent:parent?.id,amount:round?amount:0,...trial})
    if(project&&!seeds[kind])seeds[kind]=trials[id]
  }
  report.families=kinds.map(kind=>{
    const group=trials.filter(a=>a.kind===kind)
    return {kind,attempts:group.length,accepted:group.filter(a=>!a.reasons.length).length,
      reasons:group.length?[...new Set(group.flatMap(a=>a.reasons))]:['Нет параметров ПИ pr25']}
  })
  const front=rank(trials,priorities)
  report.front=front.map(a=>a.id)
  report.rounding=[]
  const verified=[]
  for(const candidate of front){
    const project=rounded(projects[candidate.id],stepMm)
    const result=await evaluate({project},candidate.kind)
    const p=result.project?.params
    if(p){
      const snapped=rounded(result.project,stepMm).params
      if(['w','h','d','x','y',...(p.vent?['px','py','pd','pl']:[])].some(k=>Math.abs(p[k]-snapped[k])>1e-6)||
        ['bp22','nosov26','walls'].some(k=>JSON.stringify(p[k])!==JSON.stringify(snapped[k])))
        result.reasons.push('Решатель изменил округлённые размеры')
    }
    report.rounding.push({id:candidate.id,reasons:result.reasons,metrics:result.metrics})
    if(!result.reasons.length)verified.push({id:candidate.id,kind:candidate.kind,...result})
  }
  const finalists=rank(verified,priorities)
  report.winner=finalists[0]
  if(!report.winner)return {...report,status:'exhausted'}
  const {winner}=report
  const delta=m=>Object.fromEntries(priorities.map(k=>[k,m[k]-winner.metrics[k]]))
  report.alternatives=finalists.slice(1).map(a=>{
    const p=a.project.params
    const geometry=Object.fromEntries(['w','h','d','t','x','y','hp','lp',
      ...(p.vent?['px','py','pd','pl']:[]),...(p.bp22?['bp22']:[]),
      ...(p.pr25?['pr25']:[]),...(p.horn?['len','s1','s2']:[]),
      ...(p.fold?['walls']:[]),...(p.ortho27?['nosov26']:[])].map(k=>[k,p[k]]))
    return {id:a.id,kind:a.kind,geometry,metrics:a.metrics,delta:delta(a.metrics)}
  })
  for(const mode of ['ts','dimensions'])for(const direction of [-1,1]){
    const project=structuredClone(winner.project),p=project.params
    if(mode==='ts')for(const k of ['fs','vas','qes','qms'])p[k]*=1+direction*tsPct/100
    else {
      for(const k of ['w','h','d'])p[k]+=direction*toleranceMm
      if(p.nosov26)for(const k of ['w','g'])p.nosov26[k]+=direction*toleranceMm
    }
    const {metrics,reasons}=await evaluate({project},winner.kind)
    sensitivity.push({mode,direction,metrics,reasons,delta:metrics&&delta(metrics)})
  }
  report.counts={search:trials.length,rounding:report.rounding.length,sensitivity:sensitivity.length}
  return {...report,status:'verified'}
}
