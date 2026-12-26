import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

const baseline=JSON.parse(readFileSync(new URL('./baseline-1.6.json',import.meta.url)))

// Use the standard builder's digest and filename, including after a version change.
export function preview(cwd=fileURLToPath(new URL('../../',import.meta.url))){
  const python=process.env.IRIS_PYTHON || (process.platform==='win32'?'python':'python3')
  const output=execFileSync(python,['tools/build.py'],{cwd,encoding:'utf8',windowsHide:true,stdio:'pipe'})
  const match=/^([a-f0-9]{64}) (dist\/[^/\\\r\n]+\.html)$/.exec(output.trim())
  if(!match)throw Error('Неожиданный ответ tools/build.py')
  const [,buildSha256,path]=match
  const viewer=resolve(cwd,path)
  const bytes=readFileSync(viewer)
  if(createHash('sha256').update(bytes).digest('hex')!==buildSha256)
    throw Error('Сборка изменилась во время чтения. Повторите запрос.')
  return {viewer,buildSha256,source:bytes.toString('utf8')}
}

export async function openIRIS(build=preview()){
  const {source}=build
  const marker='function initTheme12()'
  if(source.split(marker).length!==2)throw Error('Изменилась точка подключения IRIS. Проверьте адаптер MCP.')
  const browser=await chromium.launch(process.env.IRIS_BROWSER_PATH
    ? {executablePath:process.env.IRIS_BROWSER_PATH}
    : {channel:process.env.IRIS_BROWSER || 'msedge'})
  try{
    const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1440,height:960}})
    page.setDefaultTimeout(5000)
    const bridge=`window.getAPI=()=>({
      approved:${JSON.stringify(baseline.methods)},
      lab:{preview:typeof Preview15==='undefined'?null:Preview15,
        radiator:typeof radiator24==='function'?radiator24:null,
        clean:typeof cleanPr24==='function'?cleanPr24:null,
        wave:typeof noWave26==='function'?noWave26:null,
        cone:typeof RISCone9==='undefined'?null:RISCone9},
      base,designBox,designLine,Format20,catalog,extra24,twinProblem21,valid,driverKeys,fields,
      bp22Default,noDefault26,noGeo26,hearCurve27,projectLine,working,solveModel,QW19,
      portGeometry,ventClearance,evaluateCandidate,validate,syncDriverVolume,fitPort,
      pairTrace29,cleanDuo29,layoutSheets20,cutPlan27,airSources16,airField16,
      RoomShape14,physical29,rowsMotion29,
      current:()=>Format20.project(p),
      load:data=>{
        const q=Format20.migrate(data)
        hiddenMarkers15.clear();lastMaze={};plainShape={...base};replace(q)
        if(p!==q)throw Error('Проверьте размеры и монтаж.')
        if(!q.ortho27&&isElbow(q))showElbow()
        window.loadedProject20?.()
        return q
      },
      diagnostics:()=>p.ortho27?[]:issues.map(i=>({level:i.level,message:i.s})),
      drawings:()=>{
        if(p.ortho27){
          const a=p.nosov26
          const plan=cutPlan27(p,a,noGeo26(p,a),{w:2440,h:1220,trim:0,kerf:3,rotate:true,...p.stock22,...a.stock27})
          return {pages:cutPages27(plan),csv:cutCsv27(plan)}
        }
        const shaped=shape29.active(p)
        const svg=shaped?shape29.sheet(p):p.bp22?bp22Plan(p):DW29.on(p)?dw29Sheet(p):boxDrawing(p,geometry)
        const rows=basicParts(true).map(([k,n,x,y])=>[k,n,x,y,k.startsWith('Ребро ')?p.ribT:
          k.startsWith('Пластина ')?p.fins18?.[Number(k.match(/[0-9]+/)?.[0])-1]?.t:p.t])
        if(!p.fold&&!shaped)for(const [i,r] of p.stiffeners.entries())rows.push(['Ребро стенки '+(i+1),1,ribSize(r),r.h,r.b])
        return {pages:[svg],rows}
      },
      modules:{TsBench,Room9,PR25,Maze,CoilFit,CurveFit9,CurveRecord9,Modes11,Coil14,
        Native:{foamCuts20,fillParameters,portGeometry,portLength,ventClearance,seatCorrection,
          temperatureFactor,acousticPair,driverExtension,motorPoint,motorQes,dimensionDefaults,
          wallResponse,parseZ9,parse24,parseDriver,filterLT18,ltBiquad18,ltStudy18,defaultsHorn18,solveHorn18,
          flowInput18,flowField:(project,f,volts)=>solveFlow18(flowInput18(project,f,volts,5))},
        Floor14,RoomWave14,Environment15,Phasor15,PortAdvice14,Song13,Profile15,QW19,
        DW29,Dock26,PortGap13,Mesh13,Flex13,BraceGeometry,AirMix16,
        Field10:{compute:Field10.compute},Solid:solidTools18(),
        Shape:{calc:shape29.calc,panels:shape29.panels,issues:shape29.issues},
        Enclosure:{designBox,designLine,bp22Default,bp22Layout,bp22Solve,noGeo26,noDefault26,
          simulate,simulateLine,simulateHorn,projectLine,working,solveModel}}
    });`
    // The plate solver's dependency is bundled only in Preview's worker script.
    const worker=source.match(/<script id="flexCode13" type="text\/plain">([\s\S]*?)<\/script>/)?.[1]
    const eigen=worker?.match(/const Eigen13=[\s\S]*?(?=if\(typeof module[^\n]*module\.exports=Eigen13;)/)?.[0]
    if(!eigen)throw Error('Не найден Eigen13 в flexCode13. Проверьте адаптер MCP.')
    const flex=source.lastIndexOf('const Flex13=(()=>{')
    if(flex<0)throw Error('Не найден модуль Flex13.')
    const motion=source.match(/function rowsMotion29\(current29=result\)\{[\s\S]*?return rows\s*\}/)?.[0]
    if(!motion)throw Error('Не найден rowsMotion29.')
    const html=(source.slice(0,flex)+eigen+'\n'+source.slice(flex)).replace(marker,()=>motion+'\n'+bridge+marker)
      .replace('return {open,changes,mainSeries,modeSeries,graph,plot}', 'return {open,changes,mainSeries,modeSeries,graph,plot,evaluate}')
    const context=page.context()
    await context.addInitScript(()=>{localStorage.setItem('iris.welcome20','1')})
    context.on('page',popup=>{if(popup!==page)popup.close().catch(()=>{})})
    await context.routeWebSocket('**/*',socket=>socket.close())
    await context.route('**/*',r=>r.request().url()==='https://iris.invalid/'
      ? r.fulfill({contentType:'text/html; charset=utf-8',body:html}) : r.abort())
    await page.goto('https://iris.invalid/')
    return {...build,browser,page}
  }catch(e){await browser.close();throw e}
}

export async function run(fn,arg){
  const {browser,page,viewer,buildSha256}=await openIRIS()
  try{return {value:await page.evaluate(fn,arg),viewer,buildSha256}}
  finally{await browser.close()}
}

export function search({query,limit}){
  const {catalog,extra24,driverKeys}=getAPI()
  return [...catalog,...extra24].filter(d=>d.name?.toLowerCase().includes(query.toLowerCase()))
    .slice(0,limit).map(d=>Object.fromEntries(['name','source',...driverKeys].map(k=>[k,d[k]])))
}

export function design({title,driver,kind,goal,count,wire,thickness,volts}){
  const {base,designBox,Format20,twinProblem21,valid,driverKeys}=getAPI()
  const p={...base,...driver,project:title,source:'MCP',est:'',t:thickness,volts,
    driverDepth:driver.depth,rs:0,fill:'1'}
  for(const key of [...driverKeys,'t','flange','volts'])
    if(!valid(key,p[key]))throw Error('Вне диапазона IRIS: '+key)
  if(p.cut>=p.diam || p.sd>Math.PI*p.diam**2/400)throw Error('Проверьте Sd, вырез и фланец')
  const k=wire==='series'?2:.5
  const input=count===1?p:{...p,sd:p.sd*2,vas:p.vas*2,disp:p.disp*2,pe:p.pe*2,
    re:p.re*k,le:p.le*k,diam:p.diam*Math.SQRT2}
  const result=designBox(input,kind,goal)
  if(!result.q)throw Error(result.reason)
  const q=result.q
  const {t,d}=q
  if(count===2){
    Object.assign(q,driver)
    const r=Math.max(q.diam/2,t+q.cut/2)+3, sep=q.diam+8
    const volume=(q.w-2*t)*(q.h-2*t)*(d-2*t)
    const port=q.vent?q.pd+2*t+10:0
    let best=Infinity,chosen
    for(const vertical of [false,true])for(const side of [false,true]){
      const minW=2*r+(vertical?0:sep)+(side?port:0)
      const minH=2*r+(vertical?sep:0)+(side?0:port)
      for(let w=Math.ceil(minW);w<=Math.min(goal.width||3000,3000);w++){
        const h=Math.max(Math.ceil(minH),Math.round((volume/(w-2*t)/(d-2*t)+2*t)*10)/10)
        if(h>Math.min(goal.height||3000,3000))continue
        const depth=Math.round((volume/(w-2*t)/(h-2*t)+2*t)*10)/10
        if(depth<Math.max(q.depth+t+15,q.vent?q.pl+t+q.pd:0)||depth+q.flange>(goal.depth||3000))continue
        const score=Math.abs(Math.log(depth/d))+.15*Math.abs(Math.log(w/h))
        if(score>=best)continue
        const cx=(w-(side?port:0))/2,cy=(h-(side?0:port))/2
        const dx=vertical?0:sep/2,dy=vertical?sep/2:0
        const a={...q,w,h,d:depth,x:cx-dx,y:cy-dy,twin21:{x:cx+dx,y:cy+dy,wire},
          px:side?w-port/2:w/2,py:side?h/2:h-port/2}
        if(twinProblem21(a))continue
        chosen=a;best=score
      }
    }
    if(!chosen)throw Error('Не удалось разместить пару. Увеличьте объём или допустимые размеры.')
    Object.assign(q,chosen)
  }
  const project=Format20.project(q)
  const restored=Format20.migrate(JSON.parse(JSON.stringify(project)))
  for(const key of [...driverKeys,'w','h','d','x','y','t','vent','flange','volts',...(q.vent?['pd','pl','px','py']:[])])
    if(restored[key]!==q[key])throw Error('Ошибка чтения проекта: '+key)
  if(count===2 && (!restored.twin21||restored.twin21.wire!==wire||twinProblem21(restored)))throw Error('Ошибка размещения пары')
  const {net,fb,fc,qtc,f3}=simulate(restored)
  if(!(net>0)||!Number.isFinite(net)||q.vent&&!(fb>0))throw Error('Некорректный результат IRIS')
  const warnings=result.warnings.slice()
  if(!q.pe||!q.xmax)warnings.push('Для проверки мощности и хода нужны Pe и Xmax.')
  if(count===2)warnings.push('Общая камера, синфазное включение. Подбор по эквивалентным параметрам, итог пересчитан для двух головок.')
  return {project,summary:{title,kind,count,wire:count===2?wire:undefined,
    outerMm:[q.w,q.h,q.d],totalDepthMm:q.d+q.flange,netLitres:net,fbHz:fb,fcHz:fc,qtc,f3Hz:f3,
    port:q.vent?{diameterMm:q.pd,lengthMm:q.pl,x:q.px,y:q.py}:null,warnings}}
}
