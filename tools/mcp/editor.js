import {z} from 'zod'
import {join,extname} from 'node:path'
import {randomUUID} from 'node:crypto'
import {writeFile} from 'node:fs/promises'
import {openIRIS,preview} from './engine.js'
import {folder,nativeViewer} from './exports.js'

const point=z.object({x:z.number().min(0).max(1439),y:z.number().min(0).max(959)})
export const editorSchema={
  action:z.enum(['open','inspect','click','double','fill','select','check','press','drag','move','wheel','upload','project','close']),
  project:z.record(z.string(),z.unknown()).optional().describe('Проект JSON для open. Без него запускается стандартный начальный проект.'),
  ref:z.number().int().positive().optional().describe('Номер элемента из controls'),
  value:z.string().max(100000).optional().describe('Текст, значение option, true/false или клавиша'),
  at:point.optional(),to:point.optional(),delta:z.number().min(-4000).max(4000).optional(),
  file:z.object({name:z.string().regex(/^[^\\/:*?"<>|]+\.[a-zA-Z0-9]+$/),base64:z.string().max(44000000)}).optional(),
  screenshot:z.boolean().default(false),waitMs:z.number().int().min(0).max(10000).default(100)
}

function inspect(){
  const controls=[]
  const scope=document.querySelector('dialog[open]:modal')||document.body
  window.irisRef??=0
  for(const node of scope.querySelectorAll('button,input,textarea,select,summary,canvas,[role="button"],[contenteditable=true],[tabindex],a[download]')){
    if(!node.getClientRects().length&&node.type!=='file')continue
    if(getComputedStyle(node).visibility==='hidden')continue
    node.dataset.irisRef??=String(++window.irisRef)
    const {x,y,width,height}=node.getBoundingClientRect()
    const label=node.getAttribute('aria-label')||node.title||node.labels?.[0]?.innerText||node.innerText||node.placeholder||node.id
    controls.push({ref:Number(node.dataset.irisRef),id:node.id||undefined,
      type:node.type||node.localName,label:label?.trim().slice(0,120),disabled:node.disabled||undefined,
      menu:node.dataset.menu,command:node.dataset.do,material:node.dataset.mat31,
      value:node.type==='checkbox'||node.type==='radio'?node.checked:node.value?.slice(0,120),
      options:node.options&&Array.from(node.options).slice(0,80).map(o=>[o.value,o.text]),
      bounds:node.localName==='canvas'?[x,y,width,height].map(Math.round):undefined})
  }
  return {text:scope.innerText.slice(0,6000),controls,issues:getAPI().diagnostics()}
}

export function editor(root){
  let session,queue=Promise.resolve()
  async function close(){
    const previous=session
    session=null
    if(previous)await previous.browser.close()
  }
  async function start(project){
    if(session)throw Error('Сначала сохраните проект и закройте текущую сессию.')
    const s=await openIRIS()
    try{
      s.dir=await folder(root)
      s.downloads=[];s.errors=[];s.pending=new Set()
      s.page.on('filechooser',chooser=>{s.chooser=chooser})
      s.page.on('pageerror',e=>s.errors.push(e.message))
      s.page.on('download',download=>{
        const suffix=extname(download.suggestedFilename()).toLowerCase()
        const safe=/^\.(json|csv|svg|txt|png|pdf|jpg|jpeg|zip|wav|stl|dxf|obj|zma|dat|frd|xlsx|html)$/.test(suffix)
        const path=join(s.dir,randomUUID()+(safe?suffix:'.bin'))
        const task=download.saveAs(path).then(()=>s.downloads.push({name:download.suggestedFilename(),path}))
          .catch(e=>s.errors.push(e.message)).finally(()=>s.pending.delete(task))
        s.pending.add(task)
      })
      if(project)await s.page.evaluate(data=>{getAPI().load(data)},project)
      session=s
    }catch(e){await s.browser.close();throw e}
  }
  async function execute({action,project,ref,at,to,value,file,delta,waitMs,screenshot}){
    if(action==='close'){await close();return {closed:true}}
    if(action==='open')await start(project)
    if(!session)throw Error('Сначала вызовите open.')
    const {page,buildSha256,source,dir}=session
    let stale=false
    if(action!=='open'){
      try{stale=preview().buildSha256!==buildSha256}
      catch(error){
        if(action!=='project')throw error
        stale=true
      }
    }
    if(stale&&action!=='project')throw Error('Исходники изменились. Сохраните project, затем close и open.')
    if(action==='project'){
      const data=await page.evaluate(()=>getAPI().current())
      const id=randomUUID()
      const path=join(dir,id+'.json'),model3d=join(dir,id+'.html')
      await writeFile(path,JSON.stringify(data,null,2))
      await writeFile(model3d,nativeViewer(source,data))
      return {stale,buildSha256,path,model3d,project:data}
    }
    const el=ref?page.locator('[data-iris-ref="'+ref+'"]'):null
    if(['fill','select','check'].includes(action)&&!el)throw Error('Требуется ref.')
    if(['fill','select','check','press'].includes(action)&&value===undefined)throw Error('Требуется value.')
    const mouse=page.mouse
    switch(action){
      case 'click':case 'double':{
        const fn=action==='double'?'dblclick':'click'
        if(el)await el[fn]()
        else if(at)await mouse[fn](at.x,at.y)
        else throw Error('Укажите ref или at.')
        break
      }
      case 'fill':await el.fill(value);await el.blur();break
      case 'select':await el.selectOption(value);break
      case 'check':
        if(!['true','false'].includes(value))throw Error('Нужно true или false.')
        await el.setChecked(value==='true');break
      case 'press':await (el||page.keyboard).press(value);break
      case 'drag':case 'move':case 'wheel':
        if(!at)throw Error('Нужны координаты at.')
        await mouse.move(at.x,at.y)
        if(action==='wheel')await mouse.wheel(0,delta??400)
        if(action==='drag'){
          if(!to)throw Error('Нужна конечная точка to.')
          await mouse.down()
          try{await mouse.move(to.x,to.y,{steps:12})}finally{await mouse.up()}
        }
        break
      case 'upload':{
        if(!file)throw Error('Нужен файл.')
        const upload={name:file.name,mimeType:'application/octet-stream',buffer:Buffer.from(file.base64,'base64')}
        if(el)await el.setInputFiles(upload)
        else if(session.chooser)await session.chooser.setFiles(upload)
        else throw Error('Откройте диалог импорта или передайте ref поля файла.')
        session.chooser=null
        break
      }
    }
    if(waitMs)await page.waitForTimeout(waitMs)
    await Promise.all([...session.pending])
    const state=await page.evaluate(inspect)
    const image=screenshot?await page.screenshot({type:'png'}):undefined
    return {...state,buildSha256,awaitingFile:!!session.chooser,downloads:session.downloads.splice(0),errors:session.errors.splice(0),image}
  }
  return {close,call(input){
    const job=queue.then(()=>execute(input))
    queue=job.catch(()=>{})
    return job
  }}
}
