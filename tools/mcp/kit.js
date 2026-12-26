import {z} from 'zod'
import {join,basename} from 'node:path'
import {readFile,writeFile,readdir,rm} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {openIRIS} from './engine.js'
import {calculate} from './calculations.js'
import {folder,exportResult} from './exports.js'

const pos=z.number().positive().max(20000),nn=z.number().nonnegative().max(20000)
const stock=z.strictObject({material:z.string().trim().min(1).max(64).regex(/^[\p{L}\d][\p{L}\d ._-]*$/u),
  w:pos,h:pos,t:pos,kerf:nn,trim:nn,rotate:z.boolean(),grain:z.enum(['free','A','B'])})
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const json=v=>JSON.stringify(v,null,2)
const csv=rows=>'\ufeff'+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n')
const eps=1e-6
const allowed=(s,turn)=>(!turn||s.rotate)&&(s.grain==='free'||s.grain===(turn?'B':'A'))
function check(ok,message){if(!ok)throw Error(message)}

export function verify(parts,sheets){
  const missing=new Map(parts.map(p=>[p.id,p]))
  check(missing.size===parts.length&&parts.length,'Проверьте номера деталей')
  for(const {stock:s,pieces} of sheets){
    for(const [i,p] of pieces.entries()){
      const a=missing.get(p.id)
      check(a&&a.a===p.a&&a.b===p.b&&a.name===p.name&&a.t===p.t&&p.t===s.t,'Ошибка ведомости '+p.id)
      missing.delete(p.id)
      check(allowed(s,p.turn)&&p.w===(p.turn?p.b:p.a)&&p.h===(p.turn?p.a:p.b),'Поворот '+p.id)
      check(p.x>=s.trim&&p.y>=s.trim&&p.x+p.w<=s.w-s.trim+eps&&p.y+p.h<=s.h-s.trim+eps,'За полями '+p.id)
      for(const q of pieces.slice(0,i))
        check(Math.max(q.x-p.x-p.w,p.x-q.x-q.w,q.y-p.y-p.h,p.y-q.y-q.h)>=s.kerf-eps,'Пересечение или пропил '+p.id)
    }
  }
  check(!missing.size,'Не хватает деталей '+[...missing.keys()].join(', '))
}

// Horizontal strips. Each remnant starts beyond the reserved saw cut.
export function pack(parts,stocks){
  const sheets=[]
  check(new Set(stocks.map(s=>s.t)).size===stocks.length,'Задайте один формат листа на толщину')
  for(const p of [...parts].sort((a,b)=>b.a*b.b-a.a*a.b)){
    const s=stocks.find(s=>s.t===p.t)
    check(s,'Нет листа толщиной '+p.t+' мм')
    const {w,h,kerf:k,trim:m}=s
    const options=[false,true].filter(turn=>allowed(s,turn)).map(turn=>({turn,w:turn?p.b:p.a,h:turn?p.a:p.b}))
      .filter(o=>o.w<=w-2*m&&o.h<=h-2*m).sort((a,b)=>a.w-b.w)
    check(options.length,'Не помещается '+p.id)
    const fresh={stock:s,rows:[],pieces:[],next:m}
    for(const sheet of [...sheets.filter(a=>a.stock===s),fresh]){
      let row,fit
      for(const r of sheet.rows){
        fit=options.find(o=>o.h<=r.h&&r.next+o.w<=w-m)
        if(fit){row=r;break}
      }
      if(!row){
        fit=options.find(o=>sheet.next+o.h<=h-m)
        if(!fit)continue
        row={y:sheet.next,h:fit.h,next:m}
        sheet.rows.push(row)
        sheet.next+=fit.h+k
      }
      if(sheet===fresh)sheets.push(sheet)
      sheet.pieces.push({...p,...fit,x:row.next,y:row.y})
      row.next+=fit.w+k
      break
    }
  }
  verify(parts,sheets)
  for(const sheet of sheets){
    const {stock:{w,h,trim},pieces,rows,next}=sheet
    sheet.used=pieces.reduce((v,p)=>v+p.w*p.h,0)
    sheet.remaining=w*h-sheet.used
    sheet.offcuts=[...rows.map(r=>({x:r.next,y:r.y,w:w-trim-r.next,h:r.h})),
      {x:trim,y:next,w:w-2*trim,h:h-trim-next}].filter(p=>p.w>0&&p.h>0)
    sheet.reusable=sheet.offcuts.reduce((v,p)=>v+p.w*p.h,0)
    check(sheet.remaining>=sheet.reusable-eps,'Баланс листа')
    delete sheet.rows
    delete sheet.next
  }
  return sheets
}

function inventory(rows,id){
  check(rows?.length,'Нет ведомости '+id)
  const parts=[]
  for(const [name,n,a,b,t] of rows){
    check(name&&Number.isInteger(n)&&n>0&&n<=250&&[a,b,t].every(v=>Number.isFinite(v)&&v>0),'Неполная деталь '+name)
    for(let i=0;i<n;i++)parts.push({id:id+String(parts.length+1).padStart(2,'0'),name,a,b,t})
  }
  check(parts.length>=6&&parts.length<=500,'Проверьте состав корпуса '+id)
  return parts
}
function panelDrawing(parts,revision){
  const max=Math.max(...parts.flatMap(p=>[p.a,p.b]))
  const scale=Math.max(1,Math.ceil(max/65))
  const height=12+90*Math.ceil(parts.length/2)
  return '<svg xmlns="http://www.w3.org/2000/svg" width="180mm" height="'+height+'mm" viewBox="0 0 180 '+height+'">'+
    '<text x="4" y="6" font-size="4">'+revision+' · 1:'+scale+' · мм · до обработки</text>'+
    parts.map((p,i)=>{
      const x=4+i%2*90,y=15+90*Math.floor(i/2)
      return '<g data-id="'+p.id+'" transform="translate('+x+' '+y+')"><text font-size="3.5">'+p.id+' · '+p.a+' × '+p.b+' × '+p.t+' · 1 шт.</text>'+
        '<rect y="4" width="'+p.a/scale+'" height="'+p.b/scale+'" fill="#e1eff8" stroke="#174164" stroke-width=".3"/></g>'
    }).join('')+'</svg>'
}

const label=p=>[p.id,p.name,p.a,p.b,p.t,1]
const heading=['ID','Деталь','A мм','B мм','Толщина мм','шт.']
const table=parts=>'<table><thead><tr>'+heading.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+
  parts.map(p=>'<tr data-id="'+p.id+'">'+label(p).map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'

function diagram(w,h,shapes){
  const scale=Math.max(1,Math.ceil(Math.max(w/170,h/165)))
  return '<p>Масштаб 1:'+scale+' · мм · начало слева сверху</p><svg xmlns="http://www.w3.org/2000/svg" width="'+w/scale+'mm" height="'+h/scale+'mm" viewBox="0 0 '+w+' '+h+'"><rect width="100%" height="100%" fill="white" stroke="black" stroke-width="'+scale+'"/>'+shapes+'</svg>'
}

function graph(rows){
  const valid=rows.filter(r=>r.f>0&&Number.isFinite(r.spl))
  check(valid.length>1,'Нет АЧХ')
  const lo=valid[0].f,hi=valid.at(-1).f
  const levels=valid.map(r=>r.spl)
  const bottom=Math.floor(Math.min(...levels)),top=Math.ceil(Math.max(...levels))+1
  const x=f=>40+600*Math.log(f/lo)/Math.log(hi/lo)
  const points=valid.map(r=>x(r.f).toFixed(2)+','+(10+130*(top-r.spl)/(top-bottom)).toFixed(2)).join(' ')
  return '<p>АЧХ · дБ SPL · Гц, логарифмическая шкала · полная сетка в response.csv</p>'+
    '<svg width="100%" viewBox="0 0 680 168"><rect x="40" y="10" width="600" height="130" stroke="#7992a4" fill="none"/>'+
    '<polyline points="'+points+'" fill="none" stroke="#175d84" stroke-width="2"/>'+
    '<text x="0" y="18">'+top+'</text><text x="0" y="140">'+bottom+'</text>'+
    [lo,Math.sqrt(lo*hi),hi].map(f=>'<text y="160" text-anchor="middle" x="'+x(f)+'">'+f.toFixed(1)+'</text>').join('')+'</svg>'
}

function instructions(m){
  const {p,id,kind,parts}=m
  const pair=p.twin21
  const wire=pair?.wire==='series'?'Канал + → +1, −1 → +2, −2 → канал −':
    pair?.wire==='parallel'?'Канал + → +1 и +2, канал − → −1 и −2':'Канал + → +1, канал − → −1'
  const simple=['sealed','vented'].includes(kind)&&!p.slot&&!p.shape29&&p.driverWall29==='front'&&(p.portWall26??'front')==='front'&&p.isobaric==='single'
  const holes=simple?[{x:p.x,y:p.y,d:p.cut,name:'ГД1'},...(pair?[{x:pair.x,y:pair.y,d:p.cut,name:'ГД2'}]:[]),
    ...(p.vent?[{x:p.px,y:p.py,d:p.pd,name:'ФИ'}]:[])]:[]
  for(const a of holes)check([a.x,a.y,a.d].every(Number.isFinite)&&a.d>0&&Math.min(a.x,a.y,p.w-a.x,p.h-a.y)>=a.d/2,'Вырез вне панели '+id)
  const mark=holes.length?'<p>Фасад '+parts[0].id+'</p>'+diagram(p.w,p.h,holes.map(a=>'<circle fill="none" stroke="#14638c" stroke-width="2" cx="'+a.x+'" cy="'+a.y+'" r="'+a.d/2+'"/>').join(''))+
    '<p>'+holes.map(a=>a.name+' Ø'+a.d+' · X '+a.x+' Y '+a.y).join(' / ')+'</p>':'<p>Положение вырезов, перегородок и скосов сверить по штатным чертежам и шаблону головки.</p>'
  return '<h2>'+id+' · '+kind+' · '+m.dimensions.join(' × ')+' мм</h2>'+table(parts)+
    '<p>Головок '+(pair?2:1)+' · '+esc(p.name)+' · '+(p.vent&&!p.slot?'труба Ø'+esc(p.pd)+' × '+esc(p.pl)+' мм':'проверить комплектующие по проекту')+'</p>'+
    '<p>Подключение '+id+' · '+wire+'. Сверить нагрузку, полярность и фильтры.</p>'+mark
}

function mapSheet(sheet,i){
  const {stock:s,pieces,offcuts}=sheet
  return '<h2>Лист '+(i+1)+' · '+esc(s.material)+' '+s.t+' мм · '+s.w+' × '+s.h+'</h2><p>Поле '+s.trim+' · пропил '+s.kerf+' · вдоль X '+s.grain+' · поворот '+(s.rotate?'разрешён с учётом волокон':'запрещён')+'</p>'+
    diagram(s.w,s.h,pieces.map(p=>'<rect fill="#dbeaf2" stroke="#174164" x="'+p.x+'" y="'+p.y+'" width="'+p.w+'" height="'+p.h+'"/><text text-anchor="middle" x="'+(p.x+p.w/2)+'" y="'+(p.y+p.h/2)+'" font-size="'+Math.min(45,p.w/3,p.h/2)+'">'+p.id+'</text>').join(''))+
    '<p>Детали '+(sheet.used/1e6).toFixed(4)+' м². Гарантированные прямоугольные остатки в мм: '+(offcuts.map(o=>o.w+' × '+o.h).join(', ')||'нет')+'</p>'
}

export async function kit(root,engine,input){
  const {page,browser,source,buildSha256}=engine
  const {projects,stock,revision}=input
  const variants=projects.map(project=>({project}))
  const items=await page.evaluate(calculate,{variants,frequencies:[]})
  const modules=[]
  for(const [i,item] of items.entries()){
    check(!item.error,item.error)
    const {summary:s,project,drawings}=item,p=project.params,id='AB'[i]
    check(!s.issues.some(a=>a.level==='bad')&&drawings?.pages?.length,'Ошибка геометрии или нет чертежа '+id)
    check(!p.duo29&&p.isobaric==='single','Передайте отдельные модули без изобарической пары')
    for(const k of ['w','h','d','t','x','y','cut','diam','depth','flange','px','py','pl','pd'])
      check(projects[i].params?.[k]===p[k],'IRIS изменила размер '+id+' '+k)
    check([p.w,p.h,p.d,p.t,p.x,p.y,p.cut,p.diam,p.depth].every(Number.isFinite),'Проверьте размеры '+id)
    check(p.cut>0&&p.cut<p.diam&&p.depth>0,'Проверьте вырез и глубину '+id)
    if(p.twin21)check(['parallel','series'].includes(p.twin21.wire),'Не задано соединение '+id)
    let rows=drawings.rows
    if(p.ortho27)rows=await page.evaluate(project=>{
      const api=getAPI(),q=api.load(project),g=api.noGeo26(q,q.nosov26)
      if(g.issues.length)throw Error(g.issues.join(' '))
      return api.cutPlan27(q,q.nosov26,g,{w:20000,h:20000,trim:0,kerf:0,rotate:false}).pieces.map(v=>[v.name,1,v.x,v.y,v.t])
    },project)
    const parts=inventory(rows,id)
    if(['sealed','vented'].includes(s.kind)&&!p.shape29){
      const expected=[[p.w,p.h],[p.w,p.d-2*p.t],[p.d-2*p.t,p.h-2*p.t]]
      for(const [j,[a,b]] of expected.entries())for(const part of parts.slice(j*2,j*2+2))
        check(part.a===a&&part.b===b&&part.t===p.t,'Расхождение с моделью '+part.id)
      check(parts.length>=6+(p.stiffeners?.length||0),'Нет рёбер')
    }
    if(s.kind==='bp4'||s.kind==='bp6')check(parts.length>=7,'Нет перегородки бандпасса')
    modules.push({id,p,parts,kind:s.kind,dimensions:s.dimensionsMm,issues:s.issues,warnings:s.warnings})
  }
  const parts=modules.flatMap(m=>m.parts)
  const sheets=pack(parts,stock)
  const dir=await folder(root)
  try{
    const rev=revision+'-'+basename(dir)
    const save=(file,data)=>writeFile(join(dir,file),data)
    const section=html=>'<section><header>IRIS · '+rev+' · ПРОВЕРКА · мм</header>'+html+'</section>'
    const links=[]
    for(const [i,m] of modules.entries()){
      const item=items[i]
      const {files}=await exportResult(dir,source,item,{revision:rev,buildSha256,request:{variants:[variants[i]],frequencies:[]}})
      m.path=basename(join(files.project,'..'))
      const legend=m.parts.map(p=>'<div data-part="'+p.id+'">'+label(p).map(esc).join(' · ')+'</div>').join('')
      const model=(await readFile(files.model3d,'utf8')).replace(/<\/body>/i,()=>'<details id="kit-legend" style="position:fixed;bottom:0;left:0;background:white;color:black;z-index:2147483647;max-height:50vh;overflow:auto"><summary>'+rev+' · '+m.id+' · A/B/t мм · шт.</summary>'+legend+'</details></body>')
      check(model.includes(legend),'Не удалось встроить ведомость в модель')
      await writeFile(files.model3d,model)
      if(item.drawings.csv)await save(m.path+'/native-panels.csv',item.drawings.csv)
      await writeFile(files.panels,csv([['Ревизия',...heading],...m.parts.map(p=>[rev,...label(p)])]))
      for(let j=0;j<m.parts.length;j+=4){
        const name='drawing-panels-'+(j/4+1)
        files[name]=join(dir,m.path,name+'.svg')
        await writeFile(files[name],panelDrawing(m.parts.slice(j,j+4),rev))
      }
      const names=['model3d','project','response','run','panels',...Object.keys(files).filter(k=>k.startsWith('drawing'))]
      links.push('<p>'+m.id+' · '+names.map(k=>'<a href="'+m.path+'/'+basename(files[k])+'">'+k+'</a>').join(' · ')+'</p>')
    }
    const header=['Ревизия',...heading,'Лист','X','Y','Поворот °','По X','По Y']
    const cuts=sheets.flatMap((s,i)=>s.pieces.map(p=>[rev,...label(p),i+1,p.x,p.y,p.turn?90:0,p.w,p.h]))
    await save('parts.csv',csv([header,...cuts]))
    const totals=stock.map(s=>({stock:s,count:sheets.filter(a=>a.stock===s).length})).filter(a=>a.count)
    const intro='<h1>Проверка комплекта</h1><p>'+parts.length+' заготовок · '+sheets.length+' листов</p>'+
      totals.map(({stock:s,count})=>'<p>'+esc(s.material)+' '+s.w+' × '+s.h+' × '+s.t+' мм · '+count+' шт.</p>').join('')+
      '<p>Печатать A4 при 100% без подгонки. Измерить контрольную линию 100 мм.</p><div style="width:100mm;border-top:1mm solid black"></div>'+
      '<h2>Порядок сборки</h2><ol><li>Сверить ревизию, толщину, направление материала, пропил и фактические размеры комплектующих.</li><li>Промаркировать заготовки по карте. Проверить диагонали и сделать сухую сборку стенок, перегородок и рёбер.</li><li>Примерить корзины, порты и клеммы. Проверить зазоры, фаски, толщину трубы и диаметры вырезов по шаблонам.</li><li>Выполнить вырезы, вклеить внутренние детали, провести провода, закрыть корпус. Проверить герметичность и полярность до установки головок.</li><li>Проверить каждый модуль отдельно. Для A и B использовать независимые каналы.</li></ol>'+
      '<p>Сверить графики в model.html и замечания IRIS в run.json. Клей, крепёж, уплотнение и провода подобрать вручную. До независимой проверки и пробной сборки выпуск не подтверждён.</p>'+links.join('')
    const html='<!doctype html><meta charset="utf-8"><style>@page{size:A4;margin:13mm}body{font:14px Arial;color:#17364b;margin:auto;max-width:184mm}header{font-weight:bold;border-bottom:1px solid}section+section{break-before:page}td,th{padding:4px;border:1px solid #aaa}table{border-collapse:collapse;width:100%}tr,svg{break-inside:avoid}li{margin:8px}</style>'+
      section(intro)+modules.map((m,i)=>section(instructions(m))+
        section('<h2>'+m.id+' · проверка расчёта</h2>'+graph(items[i].curves.rows)+
          [...m.warnings,...m.issues.map(a=>a.message)].map(text=>'<p>'+esc(text)+'</p>').join(''))+
        Array.from({length:Math.ceil(m.parts.length/4)},(_,j)=>section(panelDrawing(m.parts.slice(j*4,j*4+4),rev))).join('')).join('')+sheets.map((s,i)=>section(mapSheet(s,i))).join('')
    await save('index.html',html)
    const doc=await browser.newPage({javaScriptEnabled:false})
    try{
      await doc.setContent(html)
      const printed=await doc.locator('tr[data-id]').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,c=>c.textContent)))
      check(json(printed)===json(parts.map(p=>label(p).map(String))),'Расхождение печатной ведомости')
      await doc.pdf({path:join(dir,'kit.pdf'),preferCSSPageSize:true,printBackground:true})
    }finally{await doc.close()}
    await save('review.json',json({revision:rev,reviewer:null,offline:null,replay:null,trialAssembly:null,findings:[],corrections:[]}))
    const hashes={}
    for(const file of await readdir(dir,{recursive:true,withFileTypes:true}))if(file.isFile()&&file.name!=='review.json'){
      const path=join(file.parentPath,file.name)
      hashes[path.slice(dir.length+1).replaceAll('\\','/')]=createHash('sha256').update(await readFile(path)).digest('hex')
    }
    const result={revision:rev,buildSha256,ready:false,status:'independent-review',parts,sheets,totals,
      modules:modules.map(({p,...rest})=>rest)}
    await save('manifest.json',json({...result,hashes}))
    return {...result,dir}
  }catch(e){await rm(dir,{recursive:true,force:true});throw e}
}

export function registerKit(server,root,response){
  server.registerTool('iris_kit',{
    description:'Комплект проверки одного или двух независимых проектов IRIS. Листы в мм, один формат на толщину. grain A/B вдоль X или free. Нужны независимая проверка и пробная сборка.',
    inputSchema:{projects:z.array(z.record(z.string(),z.unknown())).min(1).max(2),stock:z.array(stock).min(1).max(16),
      revision:z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/)}
  },async input=>{
    const engine=await openIRIS()
    try{return response(await kit(root,engine,input))}finally{await engine.browser.close()}
  })
}
