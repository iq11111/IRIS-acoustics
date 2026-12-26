import {z} from 'zod'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {openIRIS} from './engine.js'
import {inspectOrCall} from './calculations.js'
import {folder} from './exports.js'

const base=JSON.parse(readFileSync(new URL('./baseline-1.6.json',import.meta.url)))
const pkg=JSON.parse(readFileSync(new URL('./package.json',import.meta.url)))
const cwd=fileURLToPath(new URL('../../',import.meta.url))
const difference=(a,b)=>a.filter(k=>!b.includes(k)).sort()
const diff=(a,b)=>({added:difference(b,a),removed:difference(a,b)})
function revision(){
  const options={cwd,encoding:'utf8',stdio:'pipe',windowsHide:true}
  try{
    execFileSync('git',['ls-files','--error-unmatch','tools/mcp/server.js'],options)
    return execFileSync('git',['rev-parse','HEAD'],options).trim()
  }
  catch{return null}
}

export async function inventory({page,source,buildSha256},tools){
  const observed=await page.evaluate(inspectOrCall,{section:'inventory'})
  const ids=Object.keys(observed).sort(),previous=Object.keys(base.methods)
  const changed=ids.filter(k=>base.methods[k]&&JSON.stringify(base.methods[k])!==JSON.stringify(observed[k]))
  const methods={...diff(previous,ids),changed}
  const operations=[]
  for(const id of [...new Set([...previous,...ids])]){
    const access=!observed[id]||!tools.includes('iris_module')?'unavailable':!base.methods[id]||changed.includes(id)?'unverified':'direct'
    operations.push({id,access,via:access==='direct'?'iris_module':null,
      signature:observed[id]?.[0],native:observed[id]?.[1],previous:changed.includes(id)?base.methods[id]:undefined,
      test:base.methods[id]?'methods.test.js':null})
  }
  const lab=await page.evaluate(()=>{
    const {preview,radiator,clean,wave,cone}=getAPI().lab
    return Object.fromEntries(Object.entries({preview:[preview?.changes,preview?.evaluate,preview?.mainSeries],
        radiator:[radiator,clean],wave:[wave],cone:[cone?.profile,cone?.view,cone?.render,cone?.coilData14,cone?.coilSvg]})
        .map(([k,fns])=>[k,fns.every(f=>typeof f==='function')]))
  })
  for(const [action,id] of Object.entries({preview:'Preview15',radiator:'radiator24',wave:'noWave26',cone:'RISCone9'}))
    operations.push({id,access:lab[action]&&tools.includes('iris_lab')?'direct':'unavailable',via:'iris_lab',action,test:'capabilities.test.js'})
  const commands=[...new Set([...source.matchAll(/\bline\('([\w-]+)'\s*,\s*'[^']+'\s*,\s*'[^']+'/g)].map(m=>m[1]))].sort()
  const queue=['cross23','brace','ports','fins','furniture']
  for(const [index,command] of queue.entries())
    operations.push({id:'editor.'+command,access:commands.includes(command)&&tools.includes('iris_editor')?'editor':'unavailable',
      via:'iris_editor',command,priority:index+1})
  for(const command of commands)if(!queue.includes(command))
    operations.push({id:'editor.'+command,access:'unverified',command})
  operations.push({id:'external.launch',access:'unavailable',reason:'Нет управления внешними приложениями'})
  const modules=[...new Set([...source.matchAll(/\bconst (\w+)\s*=\s*\(\(\)=>\{/g)].map(m=>m[1]).filter(k=>k!=='before'))].sort()
  for(const name of modules)if(!operations.some(op=>op.id===name||op.id.startsWith(name+'.')))
    operations.push({id:name,access:'unverified'})
  const tests={iris_module:'methods',iris_kit:'kit',iris_optimize:'optimize',iris_external:'external',
    iris_lab:'capabilities',iris_capabilities:'capabilities',iris_validate:'validation',iris_brief:'brief',
    iris_calculate:'integration',iris_editor:'integration',iris_reference:'methods'}
  const registry=tools.map(name=>({name,test:tests[name]?tests[name]+'.test.js':
    ['build_box','search_drivers'].includes(name)?'test.js':base.tools.includes(name)?'workshop.test.js':null}))
  return {version:pkg.version,revision:revision(),buildSha256,tools,registry,commands,operations,modules,
    baseline:base,counts:{tools:tools.length,methods:operations.filter(o=>o.via==='iris_module').length},
    drift:{tools:diff(base.tools,tools),methods,modules:diff(base.modules,modules),buildChanged:buildSha256!==base.buildSha256}}
}

export function registerCapabilities(server,root,response,names){
  server.registerTool('iris_capabilities',{
    description:'Сравнить текущие инструменты, сигнатуры и модули Preview с версией 1.6.0. Полный JSON содержит операции, команды редактора, ссылки на тесты и порядок подключения. Тесты не запускаются.',
    inputSchema:{detail:z.boolean().default(false)}
  },async ({detail})=>{
    const engine=await openIRIS()
    try{
      const data=await inventory(engine,[...names].sort())
      const file=join(await folder(root),'capabilities.json')
      await writeFile(file,JSON.stringify(data,null,2))
      const {operations,baseline,...summary}=data
      return response({file,...summary,baselineVersion:baseline.version,
        operations:detail?operations:operations.filter(o=>o.via!=='iris_module'&&(!o.command||o.priority))})
    }finally{await engine.browser.close()}
  })
}
