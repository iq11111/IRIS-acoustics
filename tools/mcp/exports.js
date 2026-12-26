import {mkdir,mkdtemp,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
const adapterVersion=JSON.parse(readFileSync(new URL('./package.json',import.meta.url))).version

export async function folder(root){
  await mkdir(root,{recursive:true})
  return mkdtemp(join(root,'iris-'))
}
const json=value=>JSON.stringify(value,null,2)
const csv=rows=>'\ufeff'+rows.map(row=>row.map(cell=>{
  let value=String(cell??'')
  if(typeof cell==='string'&&/^\s*[=+@-]/.test(value))value="'"+value
  return '"'+value.replaceAll('"','""')+'"'
}).join(';')).join('\r\n')

function table(rows){
  const keys=[...new Set(rows.flatMap(r=>Object.keys(r).filter(k=>Number.isFinite(r[k]))))]
  return csv([keys,...rows.map(row=>keys.map(k=>Number.isFinite(row[k])?row[k]:''))])
}

// Bind a private project snapshot to the standard viewer, without its auto-restore.
export function nativeViewer(source,project){
  const init='initTheme12();initDriver9();'
  if(source.split(init).length!==2)throw Error('Проверьте запуск Preview.')
  const payload=JSON.stringify(JSON.stringify(project)).replaceAll('<','\\u003c')
  return source.replace('if(!bridge19.enabled&&!seen&&!p.ortho27)','if(false)')
    .replace('void backup21.init()','void 0')
    .replace(init,()=>`p=Format20.migrate(JSON.parse(${payload}));${init}`)
}

export async function exportResult(root,source,item,run){
  if(item.error)return item
  const {summary,project,curves,drawings}=item
  const dir=await folder(root)
  const files={}
  async function save(key,name,content){
    files[key]=join(dir,name)
    await writeFile(files[key],content)
  }
  await save('project','box.json',json(project))
  if(run)await save('run','run.json',json({adapterVersion,...run,
    units:{length:'mm',volume:'l',sd:'cm2',frequency:'Hz',re:'ohm',volts:'Vrms',pe:'W',room:'m'},
    summary}))
  await save('curves','curves.json',json(curves))
  await save('response','response.csv',table(curves.rows))
  if(curves.room)await save('room','room.csv',table(curves.room.rows))
  await save('model3d','model.html',nativeViewer(source,project))
  if(drawings){
    for(const [i,page] of drawings.pages.entries()){
      await save('drawing'+(i+1),'drawing-'+(i+1)+'.svg',page)
    }
    await save('panels','panels.csv',drawings.csv||csv([
      ['Деталь','Количество','A мм','B мм','Толщина мм'],...drawings.rows]))
  }
  return {...summary,files}
}

export async function saveModule(root,module,result){
  const dir=await folder(root)
  const file=join(dir,'result.json')
  const raw=json(result)
  await writeFile(file,raw)
  if(module==='QW19.search'&&result.ok){
    const candidates=[]
    for(const [i,{params,...rest}] of result.candidates.entries()){
      const path=join(dir,'candidate-'+(i+1)+'.json')
      await writeFile(path,json(params))
      candidates.push({...rest,path})
    }
    return {file,result:{...result,candidates}}
  }
  if(module==='QW19.report'&&result.ok){
    const {svg,csv,...report}=result
    const drawing=join(dir,'vehicle.svg'),panels=join(dir,'vehicle.csv')
    await writeFile(drawing,svg)
    await writeFile(panels,csv)
    return {file,drawing,panels,result:report}
  }
  return raw.length<=18000?{file,result}:{file,keys:Object.keys(result).slice(0,40),length:raw.length}
}
