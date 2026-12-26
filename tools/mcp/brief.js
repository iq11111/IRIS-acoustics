import {z} from 'zod'

const pos=z.number().positive().max(1e9), nn=z.number().nonnegative().max(1e9)
const label=z.string().trim().min(1).max(80).regex(/^[^<>\x00-\x1f]+$/)
const fields={name:label,fs:pos,qes:pos,qms:pos,vas:pos,re:pos,sd:pos,le:nn,xmax:nn,pe:nn,
  disp:nn,diam:pos,cut:pos,depth:pos,flange:pos,nominalOhm:pos}
const units={name:'text',fs:'Hz',qes:'1',qms:'1',vas:'L',re:'ohm',sd:'cm²',le:'mH',xmax:'mm',
  pe:'W',disp:'L',diam:'mm',cut:'mm',depth:'mm',flange:'mm',nominalOhm:'ohm'}
const sources=['passport','measurement','ocr','demo']
const data=z.strictObject(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.describe(units[k])]))).partial()
const evidence=z.strictObject({...Object.fromEntries(sources.map(k=>[k,data.optional()])),
  ocrVerified:z.boolean().optional(),select:z.partialRecord(z.enum(Object.keys(fields)),z.enum(sources)).optional()})
const point=z.strictObject({x:nn,y:nn})
const box=z.strictObject({w:pos,h:pos,d:pos,t:pos,seats:z.array(point).min(1).max(2),
  port:point.extend({diam:pos,length:pos}).optional(),
  ribs:z.array(point.extend({width:pos,height:pos,depth:pos})).max(32).optional()})
const amp=z.strictObject({minOhm:pos,volts:pos,watts:pos,loadOhm:pos,mode:z.enum(['continuous','peak']),
  hp:nn,lp:nn}).partial()
export const schema=z.strictObject({
  source:label.describe('Источник задания и компоновки'),allowDemo:z.boolean(),
  sourceByPath:z.record(z.string().max(100),label).optional().describe('Исключения, например amps.0.watts'),
  count:pos.int(),layout:z.enum(['single','shared','duo']),wire:z.enum(['single','series','parallel','independent']),
  limits:z.strictObject({width:pos,height:pos,depth:pos,gap:nn}).partial().describe('мм, gap с каждой стороны'),
  listening:z.strictObject({dist:pos,angle:nn.max(90),environment:label}).partial().describe('м, градусы, условия'),
  target:z.strictObject({hz:pos,metric:z.enum(['f3','spl']),db:z.number(),required:z.boolean()}).partial(),
  preferences:z.array(label).max(20),drivers:z.array(evidence).max(2),
  amps:z.array(amp).max(2).describe('На канал, Ом, В RMS или Вт, hp/lp в Гц, 0 выключен'),
  boxes:z.array(box).max(2).describe('мм, фасад ЗЯ либо ФИ с круглой трубой, рёбра на задней стенке')
}).partial()

function resolveDriver(e,i,report,ask){
  const driver={},origin={}
  report.origins.push(origin)
  for(const key of Object.keys(fields)){
    const path='drivers.'+i+'.'+key
    const available=sources.filter(s=>e[s]?.[key]!==undefined)
    const values=Object.fromEntries(available.map(s=>[s,e[s][key]]))
    const conflict=new Set(Object.values(values)).size>1
    const selected=e.select?.[key]??(conflict?undefined:available[0])
    if(conflict)report.conflicts.push({path,values,unit:units[key],selected})
    if(!available.length&&!selected&&['pe','xmax'].includes(key)){
      report.unknown.push(path)
      continue
    }
    if(!available.includes(selected)){ask(path,conflict?'Выберите источник в select':'Укажите значение и источник');continue}
    if(selected==='ocr'&&!e.ocrVerified)ask(path,'Сверьте OCR и единицы с паспортом')
    if(selected==='demo'&&!report.input.allowDemo)ask(path,'Нужно согласие на учебные данные')
    origin[key]=selected
    driver[key]=values[selected]
    if(['pe','xmax'].includes(key)&&!driver[key])report.unknown.push(path)
  }
  return driver
}

// Front-mounted baskets are bounded by the cut cylinder. Rear ribs use inner coordinates.
function inspectBox(b,i,drivers,gap,check){
  const {w,h,d,t,port,seats,ribs=[]}=b
  const test=(key,a,b)=>check('boxes.'+i+'.'+key,a,b,'mm')
  const W=w-2*t,H=h-2*t,D=d-2*t
  for(const [key,n] of Object.entries({W,H,D}))test(key,Math.max(0.01,gap),n)
  const parts=seats.map(({x,y},j)=>{
    const a=drivers[j]
    return {x,y,r:a.cut/2,outer:a.diam/2,z:a.depth,id:'seat'+j}
  })
  if(port)parts.push({...port,r:port.diam/2,outer:port.diam/2,z:port.length,id:'port'})
  for(const [j,p] of parts.entries()){
    const edge=Math.min(p.x,w-p.x,p.y,h-p.y)
    test(p.id+'.edge',Math.max(p.outer,t+p.r)+gap,edge)
    test(p.id+'.rear',p.z+Math.max(gap,p.id==='port'?2*p.r:0.01),d-t)
    if(p.id==='port')test('port.length',t,p.z)
    for(const a of parts.slice(0,j))
      test(p.id+'-'+a.id,p.outer+a.outer+gap,Math.hypot(p.x-a.x,p.y-a.y))
  }
  const stiffeners=ribs.map(({x,y,width,height,depth},j)=>{
    const id='rib'+j
    test(id+'.edge',gap,Math.min(x,y,W-x-width,H-y-height,D-depth))
    for(const p of parts){
      const dx=Math.max(x+t-p.x,p.x-x-t-width,0),dy=Math.max(y+t-p.y,p.y-y-t-height,0)
      const radial=Math.hypot(dx,dy)-p.r
      test(id+'-'+p.id,Math.max(gap,p.id==='port'&&radial<=0?2*p.r:0),Math.max(radial,d-t-depth-p.z))
    }
    for(const a of ribs.slice(0,j))
      test(id+'-rib',gap,Math.max(a.x-x-width,x-a.x-a.width,a.y-y-height,y-a.y-a.height))
    return {face:'back',x1:x,y1:y+height/2,x2:x+width,y2:y+height/2,b:height,h:depth}
  })
  return {w,h,d,t,...seats[0],stiffeners,...(port?{px:port.x,py:port.y,pd:port.diam,pl:port.length}:{})}
}

export function brief(input){
  const {count,layout,wire,limits={},listening={},target={},drivers=[],amps=[],boxes=[]}=input
  const report={input,units:{drivers:units,boxes:'mm',limits:'mm',dist:'m',angle:'deg',hz:'Hz',db:'dB SPL',
    minOhm:'ohm',loadOhm:'ohm',watts:'W',volts:'Vrms',hp:'Hz',lp:'Hz',count:'pcs',other:'categorical'},
    origins:[],questions:[],conflicts:[],violations:[],unknown:[],channels:[]}
  const ask=(path,message)=>report.questions.push({path,message})
  function check(path,required,available,unit){
    if(required>available)report.violations.push({path,required,available,delta:required-available,unit})
  }
  function need(obj,keys,prefix=''){
    for(const k of keys)if(obj[k]===undefined)ask(prefix+k,'Уточните '+prefix+k)
  }
  need(input,['source','count','layout','wire'])
  need(limits,['width','height','depth','gap'],'limits.')
  need(listening,['dist','angle','environment'],'listening.')
  need(target,['hz','required'],'target.')
  if(!target.metric)ask('target.metric','Нижняя граница −3 дБ или уровень SPL на заданной частоте?')
  if(target.metric==='spl')need(target,['db'],'target.')
  const shared=layout==='shared',duo=layout==='duo',n=duo?2:1
  const expected=layout==='single'?1:2
  if(layout&&count&&count!==expected)report.violations.push({path:'count',expected,count,delta:Math.abs(count-expected),unit:'pcs'})
  if(layout&&wire&&!(shared?['parallel','series']:duo?['independent']:['single']).includes(wire))
    report.violations.push({path:'wire',layout,wire})
  if(!layout&&!drivers.length)ask('drivers','Укажите параметры каждой головки')
  if(layout)for(const [k,v,size] of [['drivers',drivers,expected],['amps',amps,n],['boxes',boxes,n]])
    if(v.length!==size)ask(k,'Нужно записей: '+size)
  const ds=drivers.map((e,i)=>resolveDriver(e,i,report,ask))
  if(shared&&ds.length===2&&!report.questions.some(q=>q.path.startsWith('drivers.')))for(const k of Object.keys(fields))
    if(ds[0][k]!==ds[1][k])report.violations.push({path:'shared.'+k,values:ds.map(d=>d[k]),unit:units[k]})
  for(const [i,a] of ds.entries()){
    if(a.cut>=a.diam)report.violations.push({path:'drivers.'+i+'.cut',delta:a.cut-a.diam,unit:'mm',rule:'cut < diam'})
    check('drivers.'+i+'.sd',a.sd,Math.PI*a.diam**2/400,'cm²')
  }
  const variants=[]
  for(let i=0;i<n;i++){
    const a=amps[i],b=boxes[i],driver=ds[i],prefix='amps.'+i+'.'
    if(!a)continue
    need(a,['minOhm','hp','lp'],prefix)
    if(a.lp&&a.hp>=a.lp)report.violations.push({path:prefix+'hp',rule:'hp < lp',delta:a.hp-a.lp,unit:'Hz'})
    const ohm=driver?.nominalOhm*(shared?(wire==='series'?2:wire==='parallel' ? 0.5 : NaN):1)
    check(prefix+'minOhm',a.minOhm,ohm,'ohm')
    let volts=a.volts
    if(!volts){
      need(a,['watts','loadOhm','mode'],prefix)
      if(a.mode==='peak'||(a.loadOhm&&ohm&&a.loadOhm!==ohm))
        ask(prefix+'volts','Нужно напряжение RMS или непрерывная мощность на фактической номинальной нагрузке')
      else if(a.mode==='continuous'&&a.watts&&a.loadOhm)volts=Math.sqrt(a.watts*a.loadOhm)
    }
    if(volts&&ohm)report.channels.push({index:i,ohm,volts,source:a.volts?'input':'sqrt(W × ohm)'})
    if(!b)continue
    if(b.seats.length!==(shared?2:1)){ask('boxes.'+i+'.seats','Проверьте число посадочных мест');continue}
    const group=shared?ds:[driver]
    if(!driver||group.length!==b.seats.length||report.questions.length)continue
    const params=inspectBox(b,i,group,limits.gap,check)
    if(shared)params.twin21={...b.seats[1],wire}
    Object.assign(params,{volts,hp:a.hp,lp:a.lp,dist:listening.dist,angle:listening.angle,rs:0})
    const {nominalOhm,...speaker}=driver
    speaker.pe??=0
    speaker.xmax??=0
    variants.push({kind:b.port?'vented':'sealed',driver:speaker,params})
  }
  if(boxes.length===n&&ds.length===expected&&ds.every(d=>d.flange)&&limits.gap!==undefined){
    const reserve=2*limits.gap
    report.envelope={width:Math.max(...boxes.map(b=>b.w))+reserve,
      height:boxes.reduce((sum,b)=>sum+b.h,0)+reserve+(duo?limits.gap:0),
      depth:Math.max(...boxes.map((b,i)=>b.d+ds[i].flange))+reserve}
    for(const [k,v] of Object.entries(report.envelope))if(Number.isFinite(v))check('limits.'+k,v,limits[k],'mm')
  }
  report.status=report.violations.length?'blocked':report.questions.length?'clarify':'ready'
  report.safety=report.unknown.length||!ds.length||ds.length!==count?'incomplete':'pending-simulation'
  if(report.status==='ready')report.calculate={variants,frequencies:[target.hz]}
  return report
}

export function registerBrief(server,response){
  server.registerTool('iris_brief',{
    description:'Проверить ТЗ до iris_calculate. Передайте известные поля, уточните questions, покажите conflicts и violations. Только ready даёт calculate. Для duo модули считаются отдельно. Учебные данные только с явным согласием.',
    inputSchema:schema
  },async input=>response(brief(input)))
}
