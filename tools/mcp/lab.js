import {z} from 'zod'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {folder} from './exports.js'
import {run} from './engine.js'

const pos=z.number().positive(),nn=z.number().nonnegative()
const patch=z.strictObject({x:pos,y:pos,px:pos,py:pos,pl:pos,d:pos,lp:nn}).partial()
const radiator=z.strictObject({vb:pos,n:pos.int(),sd:pos,m:pos,add:nn,cms:pos,q:pos,x:nn,ql:pos,u:pos,r:pos})
const coil=z.strictObject({diameter:pos.max(1500),winding:pos.max(1000),plate:pos.max(1000),material:z.enum(['cu','al'])})
const frequencies=z.array(pos.max(20000)).min(1).max(256)
export const labSchema=z.strictObject({
  action:z.enum(['preview','radiator','wave','cone']),project:z.looseObject({params:z.record(z.string(),z.unknown())}),
  patch:patch.optional(),radiator:radiator.optional(),coil:coil.optional(),frequencies:frequencies.optional(),
  targetHz:pos.optional(),segments:z.number().int().min(4).max(64).optional()
}).superRefine((o,ctx)=>{
  const required={preview:['patch'],radiator:['radiator','frequencies'],wave:['frequencies'],cone:['coil']}
  const extra={radiator:'targetHz',wave:'segments'}
  for(const k of required[o.action])if(!o[k])ctx.addIssue({code:'custom',message:'Укажите '+k})
  for(const k of Object.keys(o))if(!['action','project',...required[o.action],extra[o.action]].includes(k))
    ctx.addIssue({code:'custom',message:'Лишнее поле '+k})
})

// Runs in an isolated standard Preview. No editor session or project writes.
export function laboratory(o){
  const api=getAPI(),{lab,Format20}=api
  const q=Format20.migrate(structuredClone(o.project))
  const check=(v,msg)=>{if(!v)throw Error(msg)}
  check([q.fs,q.vas,q.qes,q.qms,q.sd,q.speed,q.re].every(n=>Number.isFinite(n)&&n>0),'Проверьте параметры головки')
  if(o.action==='preview'){
    check(q.vent&&!q.bp22&&!q.horn&&!q.fold&&!q.ortho27&&!q.ports20&&!q.activePR25,'Нужен ФИ с одним портом')
    check(Object.keys(o.patch).some(k=>o.patch[k]!==q[k]),'Нет изменений')
    for(const [k,v] of Object.entries(o.patch))check(api.valid(k,v),'Вне диапазона '+k)
    const next={...structuredClone(q),...o.patch}
    const a=lab.preview.evaluate(q),b=lab.preview.evaluate(next)
    check(a&&b&&Number.isFinite(a.song.peakHz)&&Number.isFinite(b.song.peakHz),'Проверьте геометрию, зазоры и предупреждения ФИ')
    const summary=v=>({net:v.result.net,fb:v.result.fb,f3:v.result.f3,peakHz:v.song.peakHz,peakDb:v.song.peakDb})
    return {before:summary(a),after:summary(b),changes:lab.preview.changes(q,next),
      series:lab.preview.mainSeries(a,b),patch:o.patch}
  }
  if(o.action==='radiator'){
    check(!q.twin21&&q.isobaric==='single','Для лаборатории ПИ нужна одна головка')
    const p=lab.clean(o.radiator)
    const r=lab.radiator(q,p,api.modules.TsBench.air(q))
    const rows=o.frequencies.map(f=>r.point(f))
    check(rows.every(row=>Object.values(row).every(Number.isFinite)),'Некорректная кривая ПИ')
    const mass=o.targetHz?r.addFor(o.targetHz):undefined
    if(o.targetHz)check(Number.isFinite(mass)&&mass>=0,'Цель требует уменьшения исходной массы ПИ')
    return {fb:r.fb,fp:r.fp,addedGrams:mass,rows}
  }
  if(o.action==='wave'){
    check(q.ortho27&&q.nosov26,'Требуется проект ORTHO')
    const g=api.noGeo26(q,q.nosov26)
    check(!g.issues.length,g.issues.join(' '))
    const segments=o.segments??32
    const model=lab.wave(q,g,api.modules.TsBench.air(q),segments)
    check(model,'Волновая модель недоступна')
    check(o.frequencies.every(f=>f>=10&&f<=model.limit),'Полоса 10…'+model.limit+' Гц')
    const rows=o.frequencies.map(f=>model.sample(f))
    check(rows.every(r=>Object.values(r).every(Number.isFinite)),'Некорректная кривая ORTHO')
    return {limitHz:model.limit,segments,rows}
  }
  check(o.action==='cone'&&q.diam>q.cut&&q.cut>0,'Проверьте диаметр и вырез')
  const c=lab.cone,profile=c.profile(q),canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(512,512)
  c.render(profile,c.view(1,0,1,0),image.data,512)
  check(image.data.some(v=>v>0),'Пустая визуализация')
  ctx.putImageData(image,0,0)
  return {coil:c.coilData14(o.coil),svg:c.coilSvg(o.coil),png:canvas.toDataURL().split(',')[1]}
}

export function registerLab(server,root,response){
  server.registerTool('iris_lab',{
    description:'Штатные модели Preview. preview — изменения одного ФИ без записи, patch в мм и lp в Гц. radiator — лаборатория ПИ, wave — волновая ORTHO, frequencies в Гц. cone — PNG диффузора и SVG катушки, размеры в мм. project — полный JSON IRIS.',
    inputSchema:labSchema
  },async o=>{
    const {value,buildSha256}=await run(laboratory,labSchema.parse(o))
    const dir=await folder(root)
    const file=join(dir,'lab.json')
    const {svg,png,...data}=value
    const files={file}
    if(png){
      files.cone=join(dir,'cone.png')
      files.coil=join(dir,'coil.svg')
      await writeFile(files.cone,Buffer.from(png,'base64'))
      await writeFile(files.coil,svg)
    }
    await writeFile(file,JSON.stringify({buildSha256,input:o,result:data},null,2))
    const {series,...summary}=data
    return response({buildSha256,...summary,points:series?.before.points.length,files})
  })
}
