import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {openIRIS} from './engine.js'
import {calculate} from './calculations.js'
import {pack,verify,kit} from './kit.js'

const sheet={w:1000,h:700,trim:10,kerf:4,rotate:true,grain:'free',material:'МДФ',t:18}
const parts=['A01','A02'].map(id=>({id,a:650,b:480,t:18,name:'Панель'}))

test('stock thickness, direction, kerf, trim, leftovers and rotation',()=>{
  const plan=pack(parts,[sheet])
  assert.equal(plan.length,1)
  assert.equal(plan[0].remaining,1000*700-2*650*480)
  assert.ok(plan[0].pieces.every(p=>p.turn))
  assert.equal(pack(parts,[{...sheet,grain:'A'}]).length,2)
  assert.equal(pack(parts,[{...sheet,rotate:false}]).length,2)
  assert.equal(pack(parts,[{...sheet,kerf:21}]).length,2)
  assert.throws(()=>pack(parts,[{...sheet,trim:120}]))
  assert.throws(()=>pack(parts,[{...sheet,t:16}]))
  assert.equal(pack([...parts,{...parts[0],id:'B01',t:16}],[sheet,{...sheet,t:16}]).length,2)
})

test('cross checks reject missing, duplicated, changed, overlapping or out-of-bounds blanks',()=>{
  for(const change of [p=>p.pop(),p=>p[1].id=p[0].id,p=>p[0].a++,p=>p[1].x--,
    p=>p[0].y=0,p=>p[1].t++,p=>p[0].turn=false]){
    const plan=pack(parts,[sheet])
    change(plan[0].pieces)
    assert.throws(()=>verify(parts,plan))
  }
})

test('two-module kit opens offline and reproduces the calculation',async t=>{
  const root=await mkdtemp(join(tmpdir(),'iris-kit-'))
  const engine=await openIRIS()
  const {page,browser}=engine
  t.after(async()=>{await browser.close();await rm(root,{recursive:true,force:true})})
  const params={w:560,h:410,d:380,t:18,x:207,y:205}
  const items=await page.evaluate(calculate,{demo:true,frequencies:[],variants:['sealed','vented'].map(kind=>({kind,params}))})
  const input={projects:items.map(r=>r.project),stock:[{...sheet,w:2440,h:1220}],revision:'R5'}
  const result=await kit(root,engine,input)
  assert.equal(result.ready,false)
  assert.equal(result.parts.length,12)
  const read=file=>readFile(join(result.dir,file),'utf8')
  assert.equal((await read('parts.csv')).trim().split('\n').length,13)
  assert.ok((await readFile(join(result.dir,'kit.pdf'))).subarray(0,5).toString()==='%PDF-')
  await page.context().setOffline(true)
  const check=await browser.newPage({offline:true})
  const external=[]
  check.on('request',req=>{if(/^https?:/.test(req.url()))external.push(req.url())})
  await check.goto(pathToFileURL(join(result.dir,'index.html')).href)
  assert.equal(await check.locator('tr[data-id]').count(),12)
  assert.equal(await check.locator('circle').count(),3)
  assert.match(await read('index.html'),/ГД1 Ø272 · X 207 Y 205/)
  assert.match(await read('index.html'),/ФИ Ø90 · X 459 Y 293/)
  for(const part of result.parts){
    const row=await check.locator('tr[data-id="'+part.id+'"] td').allTextContents()
    assert.deepEqual(row,[part.id,part.name,part.a,part.b,part.t,1].map(String))
    assert.equal(await check.locator('g[data-id="'+part.id+'"]').count(),1)
  }
  for(const [i,m] of result.modules.entries()){
    const raw=await read(m.path+'/box.json')
    const [again]=await page.evaluate(calculate,{frequencies:[],variants:[{project:JSON.parse(raw)}]})
    assert.equal(again.summary.net,items[i].summary.net)
    await check.goto(pathToFileURL(join(result.dir,m.path,'model.html')).href)
    assert.equal(await check.locator('#kit-legend [data-part]').count(),6)
    assert.ok(await check.locator('canvas').count())
  }
  assert.deepEqual(external,[])
  await assert.rejects(kit(root,engine,{...input,stock:[{...sheet,w:100}]}))
  const broken=structuredClone(input)
  broken.projects[0].params.x=1
  await assert.rejects(kit(root,engine,broken))
})
