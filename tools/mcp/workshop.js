import {z} from 'zod'
import {join} from 'node:path'
import {copyFile,mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {createWorker} from 'tesseract.js'
import eng from '@tesseract.js-data/eng'
import rus from '@tesseract.js-data/rus'
import {openIRIS} from './engine.js'
import {folder,nativeViewer,saveModule} from './exports.js'

export async function workshop(o){
  const api=getAPI(),{Format20,RoomShape14:room}=api
  if(o.action==='room'){
    if(!room.valid(o.room))throw Error('Проверьте контур комнаты.')
    return o.points.map(({x,y,z})=>({x,y,z,height:room.height(o.room,x),
      inside:room.inside(o.room,x,y)&&z>=0&&z<=room.height(o.room,x)}))
  }
  const q=api.load(o.project)
  const issues=api.diagnostics()
  if(issues.some(i=>i.level==='bad'))throw Error(JSON.stringify(issues))
  if(o.action==='duo'){
    const upper=api.load(o.upper)
    const checks=api.diagnostics()
    if(checks.some(i=>i.level==='bad'))throw Error(JSON.stringify(checks))
    if([q,upper].some(p=>p.ortho27||p.duo29))throw Error('Нужны два отдельных модуля без ORTHO.')
    const duo29=api.cleanDuo29({active:0,peer:upper,ways:o.ways,mic:o.mic,offset:o.offset})
    const trace=api.pairTrace29([q,upper],duo29)
    const rows=o.frequencies.map(trace.point)
    if(!rows.some(r=>r.sum!=null))throw Error('Нет общей полосы.')
    return {project:Format20.project({...q,duo29}),rows,issues:[...issues,...checks]}
  }
  if(o.action==='cut'){
    const {w,h,kerf,rotate,trim}=o.stock
    if(2*trim>=Math.min(w,h))throw Error('Проверьте отступ.')
    if(q.ortho27)q.nosov26.stock27=o.stock
    const drawings=api.drawings()
    let plan
    if(q.ortho27){
      plan=api.cutPlan27(q,q.nosov26,api.noGeo26(q,q.nosov26),o.stock)
    }else{
      plan=api.layoutSheets20(drawings.rows,{w:w-2*trim,h:h-2*trim,kerf,rotate})
      if(plan.excluded.length)throw Error('Не размещены: '+plan.excluded.join(', '))
      for(const p of plan.pieces){p.left+=trim;p.top+=trim}
    }
    if(!plan.pieces.length)throw Error('Нет деталей.')
    return {pieces:plan.pieces,stock:o.stock,pages:drawings.pages,issues}
  }
  const p=api.working(q,api.ventClearance(q))
  if(o.action==='air'){
    if(q.bp22||q.activePR25||q.ortho27)throw Error('Нужны ЗЯ или ФИ.')
    const model=api.airSources16(p,o.frequencies)
    const field=api.airField16(model,o.points)
    const mix=api.modules.AirMix16.prepare(model,field,'both')
    return {points:o.points,rms:[...mix.rms],rows:model.rows,notes:model.notes,
      frames:o.times.map(time=>({time,value:[...mix.at(time).value]}))}
  }
  if(o.action==='phase'){
    const result=api.modules.Enclosure.simulate(p)
    if(!result.at28)throw Error('Нужен ФИ с несколькими круглыми трубами.')
    return o.frequencies.map(f=>result.at28(f))
  }
  if(q.ortho27||q.fold||q.horn)throw Error('Нет данных движения для этого оформления.')
  const rows=api.rowsMotion29(api.solveModel(p,api.projectLine(p)))
  const samples=o.samples
  const hi=Math.min(1000,rows.at(-1)[0]),lowEdge=Math.max(10,rows[0][0])
  const worker=new Worker(URL.createObjectURL(new Blob(['('+api.physical29.toString()+')()'],{type:'text/javascript'})))
  try{
    return await new Promise((resolve,reject)=>{
      worker.onerror=e=>reject(Error(e.message))
      worker.onmessage=({data})=>{
        if(data.error)return reject(Error(data.error))
        if(data.out)return resolve({...data,out:data.out.map(v=>Array.from(v))})
        const left=new Float32Array(data.count)
        for(let i=0;i<left.length;i++)left[i]=samples[i+data.offset]??0
        worker.postMessage({at:data.at,left})
      }
      worker.postMessage({rows,D:1,h:[1],sr:o.rate,length:samples.length,ratio:o.volts/p.volts,
        lowEdge,lo:Math.max(20,lowEdge+6),hi,start:hi-24,xmax:p.xmax,air:p.airlimit})
    })
  }finally{worker.terminate()}
}

async function printPlan(page,data,dir){
  const {w,h}=data.stock
  const sheets=Math.max(...data.pieces.map(p=>p.sheet))
  const maps=[]
  for(let i=1;i<=sheets;i++){
    const parts=data.pieces.filter(p=>p.sheet===i)
    maps.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'"><rect width="100%" height="100%" fill="white" stroke="black"/>'+
      parts.map(p=>'<rect x="'+p.left+'" y="'+p.top+'" width="'+p.w+'" height="'+p.h+'" fill="#e1eff8" stroke="#10456a"/><text x="'+(p.left+p.w/2)+'" y="'+(p.top+p.h/2)+'" text-anchor="middle" font-size="'+Math.min(32,p.w/3,p.h/2)+'">'+p.idx+'</text>').join('')+'</svg>')
  }
  const pdf=join(dir,'plan.pdf'),csv=join(dir,'cuts.csv')
  const rows=data.pieces.map(p=>[p.idx,p.name,p.sheet,p.left,p.top,p.w,p.h,p.t])
  await writeFile(csv,'\ufeff№;Деталь;Лист;X;Y;Ширина;Высота;Толщина\n'+rows.map(r=>r.join(';')).join('\n'))
  // Render SVG as images in a separate page with scripting disabled.
  const doc=await page.context().browser().newPage({javaScriptEnabled:false})
  try{
    const img=svg=>'<img src="data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')+'">'
    const pages=maps.map((svg,i)=>'<section>Лист '+(i+1)+' · '+w+' × '+h+' мм · пропил '+data.stock.kerf+' мм · схема без масштаба'+img(svg)+'</section>')
    const list=rows.map(r=>'<tr>'+r.map(x=>'<td>'+String(x).replaceAll('&','&amp;').replaceAll('<','&lt;')+'</td>').join('')+'</tr>')
    await doc.setContent('<style>@page{size:A4 landscape;margin:10mm}body{font:13px Arial}section{break-after:page}img{width:100%;height:173mm;object-fit:contain}td{padding:4px;border-bottom:1px solid #ccc}</style>'+
      pages.join('')+data.pages.map(s=>'<section>'+img(s)+'</section>').join('')+
      '<table><thead><tr><th>№</th><th>Деталь</th><th>Лист</th><th>X</th><th>Y</th><th>Ширина</th><th>Высота</th><th>Толщина, мм</th></tr></thead>'+list.join('')+'</table>')
    await doc.pdf({path:pdf,preferCSSPageSize:true,printBackground:true})
  }finally{await doc.close()}
  return {pdf,csv,sheets}
}

export async function scan(image,language){
  const bytes=Buffer.from(image,'base64')
  if(!(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||
    bytes[0]===255&&bytes[1]===216))throw Error('Нужен PNG или JPEG.')
  // Russian datasheets still use Latin symbols for the Thiele-Small parameters.
  const langs=language==='rus'?[eng,rus]:[eng]
  const dir=await mkdtemp(join(tmpdir(),'iris-ocr-'))
  let worker
  try{
    for(const {code,langPath} of langs){
      const file=code+'.traineddata.gz'
      await copyFile(join(langPath,file),join(dir,file))
    }
    worker=await createWorker(langs.map(l=>l.code).join('+'),1,{langPath:dir,cacheMethod:'none',gzip:true})
    const {data}=await worker.recognize(bytes)
    const {page,browser,buildSha256}=await openIRIS()
    let parsed
    try{parsed=await page.evaluate(text=>getAPI().modules.Native.parse24(text),data.text)}
    finally{await browser.close()}
    return {buildSha256,text:data.text,confidence:data.confidence,fields:parsed.data,review:parsed.hints,ocrVerified:false,
      warning:'Черновик OCR. Сверьте каждое число и единицы с паспортом до расчёта.'}
  }finally{
    await worker?.terminate()
    await rm(dir,{recursive:true,force:true})
  }
}

export function registerWorkshop(server,root,response){
  const obj=z.record(z.string(),z.unknown()),num=z.number(),pos=num.positive()
  const way=z.object({fx:num.min(0).max(20000).default(300),gain:num.default(0),delay:num.default(0),
    mute:z.boolean().default(false),flip:z.boolean().default(false),fr:z.array(z.tuple([pos,num,num])).optional()})
  const points=z.array(z.object({x:num,y:num,z:num})).min(1).max(256)
  const freq=z.array(pos).min(1).max(128)
  const stock=z.object({w:pos.max(12500).default(2440),h:pos.max(12500).default(1220),
    rotate:z.boolean().default(true),kerf:num.min(0).max(30).default(3),trim:num.min(0).default(0)})
  server.registerTool('iris_ocr',{description:'Локальный OCR паспорта динамика. PNG/JPEG в base64 без префикса. Проверьте числа и единицы.',
    inputSchema:{image:z.string().max(16000000),language:z.enum(['eng','rus']).default('eng')}},
    async ({image,language})=>response(await scan(image,language)))
  const actions={
    duo:['Два отдельных короба IRIS, нижний project и верхний upper. fx в Гц, gain в дБ, delay в мс. Суммарная АЧХ и модель.',
      {project:obj,upper:obj,ways:z.tuple([way,way]).prefault([{},{}]),mic:pos.default(1),offset:num.default(0),frequencies:freq.default([40,80,160,300,500])}],
    cut:['Раскрой проекта IRIS. Лист, пропил и отступ в мм. PDF, CSV и координаты деталей.',{project:obj,stock:stock.prefault({})}],
    air:['Поле скоростей воздуха ЗЯ и ФИ. Точки в м, время в с, частоты в Гц.',
      {project:obj,points,frequencies:z.array(num.min(10).max(1000)).min(1).max(32),times:z.array(num).min(1).max(128)}],
    phase:['Фазы головки и нескольких круглых труб ФИ в заданных точках, Гц.',{project:obj,frequencies:freq}],
    motion:['Ход и скорость воздуха по нормированным моно PCM отсчётам. rate в Гц, volts в В RMS.',
      {project:obj,samples:z.array(num.min(-1).max(1)).min(2).max(262144),rate:num.int().min(3000).max(96000),volts:pos.max(500)}],
    room:['Проверка точек и высоты потолка комнаты IRIS в метрах. poly — контур из пар [x,y].',
      {room:z.object({w:pos,d:pos,h:pos}).passthrough(),points}]
  }
  for(const [action,[description,inputSchema]] of Object.entries(actions)){
    server.registerTool('iris_'+action,{description,inputSchema},async input=>{
      const {page,browser,source,buildSha256}=await openIRIS()
      try{
        const data=await page.evaluate(workshop,{...input,action})
        if(action==='cut'){
          const dir=await folder(root)
          const files=await printPlan(page,data,dir)
          return response({buildSha256,...files,pieces:data.pieces,issues:data.issues})
        }
        const output=await saveModule(root,action,data)
        if(action==='duo'){
          output.model=join(output.file,'..','duo.html')
          output.project=join(output.file,'..','duo.json')
          await writeFile(output.model,nativeViewer(source,data.project))
          await writeFile(output.project,JSON.stringify(data.project))
        }
        return response({buildSha256,...output})
      }finally{await browser.close()}
    })
  }
}
