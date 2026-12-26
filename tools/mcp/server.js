import {registerIRIS} from './tools.js'
import {modelHTML} from './model.js'
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js'
import {z} from 'zod'
import {run,design,search} from './engine.js'
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,join} from 'node:path'

class IrisServer extends McpServer {
  names=new Set()
  registerTool(name,options,handler){
    const registration=super.registerTool(name,options,handler)
    this.names.add(name)
    return registration
  }
}
const server=new IrisServer({name:'iris-acoustics',version:'1.7.0'})
const pos=z.number().positive(),optional=z.number().nonnegative().default(0)
const label=z.string().trim().min(1).max(80).regex(/^[^<>\x00-\x1f]+$/)
const response=data=>({content:[{type:'text',text:JSON.stringify(data,null,2)}]})
const root=resolve(process.env.IRIS_OUTPUT_DIR||fileURLToPath(new URL('../../private/boxes/',import.meta.url)))

const driver=z.object({
      name:label,fs:pos.describe('Гц'),qes:pos,qms:pos,vas:pos.describe('л'),re:pos.describe('Ом'),
      sd:pos.describe('см²'),le:optional.describe('мГн'),xmax:optional.describe('мм'),pe:optional.describe('Вт'),
      diam:pos.describe('Наружный диаметр фланца'),cut:pos.describe('Диаметр выреза'),
      depth:pos.describe('Монтажная глубина'),flange:pos.describe('Толщина фланца'),
      disp:z.number().nonnegative().describe('Вытеснение одной головки, л')
    }).strict().describe('Параметры одной головки')
registerIRIS(server,root,driver,response,run,server.names)

server.registerTool('search_drivers',{
  description:'Поиск по названию в каталоге IRIS. Для сборки дополните данные геометрией из паспорта. Не угадывайте размеры.',
  inputSchema:{query:label,limit:z.number().int().min(1).max(40).default(10)}
},async input=>response((await run(search,input)).value))

server.registerTool('build_box',{
  description:'Рассчитать и сохранить проект IRIS, SVG фасада 1:1, CSV раскроя и интерактивную 3D-модель HTML (files.model3d). Один или два одинаковых динамика в общей камере. Размеры в мм. Уточните недостающие параметры у пользователя. Возвращает абсолютные пути, Ш×В×Г и акустические показатели.',
  inputSchema:{
    title:label.default('IRIS MCP'),
    driver,
    kind:z.enum(['sealed','vented']).describe('ЗЯ или ФИ с круглой трубой'),
    count:z.union([z.literal(1),z.literal(2)]).default(1),
    wire:z.enum(['parallel','series']).optional(),
    thickness:pos.default(18),volts:pos.default(2.83).describe('Напряжение RMS, В'),
    goal:z.object({vb:pos.optional().describe('Чистый объём всей камеры, л'),
      fb:pos.optional().describe('Настройка ФИ, Гц'),qtc:pos.optional().describe('Добротность ЗЯ'),
      width:pos.optional(),height:pos.optional(),depth:pos.optional()
    }).strict().default({}).describe('Максимальные наружные размеры с учётом выступа фланца. Неуказанные цели подбирает IRIS.')
  }
},async input=>{
  const {kind,count,wire,goal}=input
  if(count===2&&!wire)throw Error('Для пары задайте wire: parallel или series')
  if(kind==='sealed'?goal.fb:goal.qtc)throw Error('Fb применима только к ФИ, Qtc только к ЗЯ')
  const {value:{project,summary},viewer,buildSha256}=await run(design,input)
  const {w,h,d,t,x,y,diam,cut,twin21,vent,px,py,pd}=project.params
  const mm=n=>+n.toFixed(4)
  const holes=[{x,y,diam,cut}]
  if(twin21)holes.push({x:twin21.x,y:twin21.y,diam,cut})
  if(vent)holes.push({x:px,y:py,diam:pd,cut:pd})
  for(const [i,a] of holes.entries()){
    if(Math.min(a.x,w-a.x,a.y,h-a.y)+.001<Math.max(a.diam/2,t+a.cut/2)||
      holes.slice(0,i).some(b=>Math.hypot(a.x-b.x,a.y-b.y)<(a.diam+b.diam)/2))
      throw Error('Вырез или фланец заходит на соседнюю деталь. Измените габариты.')
  }
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">
<rect width="${w}" height="${h}" fill="#f7f4ed" stroke="black"/>
<rect x="${t}" y="${t}" width="${w-2*t}" height="${h-2*t}" fill="none" stroke="#aaa" stroke-dasharray="3 2"/>
${holes.map(a=>`<g transform="translate(${a.x} ${a.y})">
<circle r="${a.diam/2}" fill="#d5e4e6" stroke="#206071" stroke-dasharray="3 2"/>
<circle r="${a.cut/2}" fill="white" stroke="#132f39" stroke-width=".4"/>
<path d="M-3 0H3M0 -3V3" stroke="black" stroke-width=".3"/>
<text text-anchor="middle" y="${a.cut*.23}" font-family="Arial" font-size="${Math.min(9,a.cut/8)}">Ø ${a.cut}</text></g>`).join('\n')}
</svg>`
  const panels=[['Деталь','Количество','Ширина мм','Высота мм','Толщина мм'],
    ['Фасад',1,w,h,t],['Задняя стенка',1,w,h,t],['Боковины',2,mm(d-2*t),h,t],
    ['Верх и дно',2,mm(w-2*t),mm(d-2*t),t],[],
    ['Вырез','X от левого края мм','Y от верхнего края мм','Диаметр мм'],
    ...holes.map((a,i)=>[i<count?'Динамик '+(i+1):'Порт',mm(a.x),mm(a.y),a.cut])]
  if(vent)summary.warnings.push('Диаметр порта акустический. Уточните вырез по наружному диаметру реальной трубы или фланца.')
  await mkdir(root,{recursive:true})
  const dir=await mkdtemp(join(root,'iris-'))
  const files={model3d:join(dir,'model.html'),project:join(dir,'box.json'),front:join(dir,'front.svg'),panels:join(dir,'panels.csv')}
  await Promise.all([writeFile(files.model3d,modelHTML(project.params,summary)),writeFile(files.project,JSON.stringify(project,null,2)),writeFile(files.front,svg),
    writeFile(files.panels,'\ufeff'+panels.map(row=>row.join(';')).join('\r\n'))])
  return response({...summary,files,viewer,buildSha256})
})
await server.connect(new StdioServerTransport())
