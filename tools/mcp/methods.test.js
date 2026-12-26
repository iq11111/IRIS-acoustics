import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {z} from 'zod'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js'
import {openIRIS} from './engine.js'
import {registerIRIS} from './tools.js'

const near=(x,y,tol=1e-7)=>Number.isFinite(x)&&Math.abs(x-y)<tol
const same=y=>x=>{assert.deepEqual(x,y);return true}
const positive=x=>Number.isFinite(x)&&x>0

test('iris_module',async t=>{
  // Reuse a single pristine build for speed. Exercise the SDK, JSON round trip and files.
  const dir=await mkdtemp(join(tmpdir(),'iris-methods-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const {browser,page,buildSha256}=await openIRIS()
  t.after(()=>browser.close())
  const server=new McpServer({name:'iris',version:'1'})
  const client=new Client({name:'methods',version:'1'})
  const [a,b]=InMemoryTransport.createLinkedPair()
  registerIRIS(server,dir,z.object({}),data=>({content:[{type:'text',text:JSON.stringify(data)}]}),
    async (fn,input)=>({value:await page.evaluate(fn,input),buildSha256}))
  await server.connect(a)
  await client.connect(b)
  t.after(()=>client.close())
  async function call(name,input){
    const reply=await client.callTool({name,arguments:JSON.parse(JSON.stringify(input))})
    if(reply.isError)throw Error(reply.content[0].text)
    const data=JSON.parse(reply.content[0].text)
    assert.equal(data.buildSha256,buildSha256)
    return data
  }
  const {signatures,tsExample:ts}=await call('iris_reference',{})
  assert.equal(signatures['AirMix16.period'],'fs')
  assert.equal(signatures['PR25.axis'],'k')
  assert.equal(signatures['Coil14.simulate'],'p,data')
  for(const name of Object.keys(signatures)){
    if(/^(DW29|Dock26)\./.test(name)&&!['DW29.local','DW29.point','Dock26.pos','Dock26.fit','Dock26.box'].includes(name))
      assert.equal(signatures[name],name==='DW29.axes'?'f':'q',name)
  }
  const {project}=await call('iris_reference',{section:'project'})
  const {sample}=await call('iris_reference',{section:'vehicle'})
  const tested=new Set()
  async function check(module,args,verify){
    assert.ok(!tested.has(module),module)
    tested.add(module)
    let result
    await t.test(module,async ()=>{
      const {file}=await call('iris_module',{module,args})
      result=JSON.parse(await readFile(file,'utf8'))
      assert.ok(args.length<=signatures[module].split(',').length,module)
      assert.ok(verify(result),String(verify)+' '+JSON.stringify(result)?.slice(0,200))
    })
    return result
  }

  const q={...project.params,...ts,w:490,h:360,d:374,t:18,diam:265,depth:145,driverDepth:145,
    cut:228,x:199.5,y:166.5,xmax:13,pe:300,disp:2.5,volts:2.83,rs:0,vent:false}
  const vent={...q,vent:true,px:400,py:180,pl:160}
  const room={w:5,d:4,h:3,speed:343,rt60:.5,listener:{x:1,y:2,z:1},
    sources:[{x:0,y:2,z:1}],alpha:Array(6).fill(.2),order:1}
  const rows=[40,60,80].map(f=>({f,spl:90,phase:0}))
  const curve=f=>{
    const x=q.qms*(f/q.fs-q.fs/f),z=q.re*q.qms/q.qes/(1+x*x)
    const r=q.re+z,i=2*Math.PI*f*q.le/1000-x*z
    return [f,Math.hypot(r,i),Math.atan2(i,r)*180/Math.PI]
  }
  await check('TsBench.air',[q],same(1.204))
  await check('TsBench.branch',[q,1000],same([3.4,.9]))
  await check('TsBench.free',[q,36],v=>near(v,curve(36)[1]))
  const landmarks=await check('TsBench.landmarks',[{...q,tsData:{raw:{le:.9},fit:{branches:[{r:4,l:.9}]}}}],
    v=>v.fmin>36&&v.f3z>v.fmin&&v.zmin>3.4)
  const tsOut=await check('TsBench.solve',[ts],v=>near(v.values.qts,5*.46/5.46)&&v.params.fs===36)
  await check('TsBench.restore',[tsOut?.record,q],v=>v.raw.fs===36&&!v.inactive)
  await check('TsBench.inactive',[tsOut?.record],v=>v.inactive&&v.raw.fs===36)
  await check('Room9.simulate',[{rows},{...room,reflections:false}],v=>near(v.rows[0].spl,90-20*Math.log10(2)))

  const spot={face:'back',u:245,v:180}
  const pr={n:1,sd:300,m:80,cms:1,add:20,q:4,x:12,disp:.5,depth:50,diam:245,cut:221,spots:[spot]}
  await check('PR25.axis',['left'],same(0))
  await check('PR25.dims',[q,'top'],same([490,374,360]))
  await check('PR25.pos',[q,spot],same([245,180,374]))
  await check('PR25.border',[q,pr,'back'],same([128.5,128.5]))
  await check('PR25.conflict',[q,pr,0],same(''))
  await check('PR25.clampPoint',[q,pr,{...spot,u:-10}],v=>v.u===128.5)
  await check('PR25.fault',[q,pr],same(''))
  await check('PR25.buried',[q,pr],same(false))
  await check('PR25.layout',[q,pr],v=>same([spot])(v.spots))
  await check('PR25.best',[q,pr,0,'back'],same(spot))
  await check('PR25.preset',[q],v=>v.spots.length===v.n&&v.n>0)
  await check('PR25.clean',[pr],v=>v.m===80&&v.spots[0].u===245)
  await check('PR25.model',[pr,.000001,50],v=>near(v.fp,50/Math.PI)&&near(v.load,1900000/(100*Math.PI)**2-80))
  await check('PR25.project',[q,'front',[[2,0,0,1],[0,3,0,2]],0,[5,11]],v=>v.det===6&&same([2,3])(v.uv))

  const fold={...q,fold:'qw'}
  await check('Maze.target',[fold],v=>v.inlet===495&&near(v.length,343*250/38))
  const line=await check('Maze.preset',[fold,3],v=>v.walls.length===3)
  await check('Maze.structure',[line],v=>v.lanes.length===4)
  await check('Maze.bounds',[line,0],v=>v.min===37&&v.max>v.min)
  await check('CoilFit.fit',[{...ts,...landmarks}],v=>v.branches.length>0&&v.branches.every(b=>positive(b.r)&&positive(b.l)))
  await check('CoilFit.at',[{branches:[{r:4,l:1}]},4000],same([2,2]))
  const pts=Array.from({length:200},(_,i)=>curve(5*4000**(i/199)))
  const fit=await check('CurveFit9.fit',[pts,ts],v=>near(v.params.fs,36,.1)&&near(v.params.re,3.4,.05))
  await check('CurveFit9.predict',[q,null,36],v=>v.every((x,i)=>near(x,curve(36)[i+1]))&&v.length===2)
  const record=await check('CurveRecord9.make',[q,fit,false],v=>v.record.fromZ9&&near(v.params.fs,36,.1))
  await check('CurveRecord9.restore',[record?.record,{...q,...record?.params}],v=>v.fromZ9&&!v.inactive)
  await check('CurveRecord9.valid',[{mode:'free',name:'test',pts,total:200}],v=>same(pts)(v.pts))
  await check('CurveRecord9.compact',[pts,60],v=>v.length<=60&&v[0][0]===5&&v.at(-1)[0]===20000)
  await check('CurveRecord9.boxAt',[[{f:10,z:4,zPhase:0},{f:40,z:8,zPhase:20}],20],v=>near(v[0],6)&&near(v[1],10))
  await check('CurveRecord9.wrap',[270],same(-90))

  const mode={nx:1,ny:0,nz:0}
  await check('Modes11.list',[room],v=>near(v.modes[0].f,34.3))
  await check('Modes11.frequency',[room,mode],v=>near(v,34.3))
  await check('Modes11.shape',[room,mode,{x:2.5,y:1,z:1}],v=>near(v,0))
  await check('Modes11.nodes',[room,mode],v=>same([2.5])(v.x))
  await check('Modes11.analyze',[room,mode],v=>near(v.f,34.3))
  await check('Modes11.room',[room],v=>v.volume===60&&v.area===94)
  const alpha=await check('Modes11.alpha',[room,.5],v=>v>0&&v<1)
  await check('Modes11.rt60',[room,alpha],v=>near(v,.5))
  const coil={material:'cu',ambient:20,mass:10,rth:2,winding:18,plate:8,hz:50,
    duration:1,pause:1,cold:4,hot:4.4,cooled:4.2,heatW:10,onTime:60,offTime:30}
  await check('Coil14.settings',[coil],v=>v.mode==='mass'&&v.mass===10)
  await check('Coil14.xmax',[coil],same(5))
  await check('Coil14.calibrate',[coil],v=>near(v.tau,30/Math.log(2)))
  await check('Coil14.constants',[coil],v=>positive(v.capacity)&&near(v.tau,2*v.capacity))
  await check('Coil14.simulate',[q,coil],v=>v.rows.length>2&&v.end.temp>20)
  const floor=await check('Floor14.settings',[{}],v=>positive(v.panel.slab.t))
  await check('Floor14.solve',[room,{},rows],v=>v.rows.length===3&&v.selected.f===60)
  await check('Floor14.rt',[room,{}],v=>v.volume===60)
  await check('Floor14.modes',[5,4,floor?.panel.slab],v=>v.length>=16&&positive(v[0].f))
  await check('Floor14.geometry',[room],v=>v.total===94)
  await check('RoomWave14.solve',[room,[60],{quality:0}],v=>v.rows[0].f===60&&near(v.rows[0].db,20*Math.log10(Math.hypot(v.rows[0].re,v.rows[0].im))))
  await check('RoomWave14.modes',[room,{quality:0}],v=>positive(v.modes[0].f))
  await check('Environment15.settings',[{}],v=>v.speed===343)
  await check('Environment15.solve',[rows],v=>v.rows.length===3&&Number.isFinite(v.rows[0].ground))
  await check('Environment15.parse',['Freq(Hz) Correction(dB)\n20 0\n40 1\n80 -2\n160 1\n300 0','correction'],v=>v.points.length===5)
  const demo=await check('Phasor15.defaults',[q,60],v=>v.src.length===2)
  await check('Phasor15.validate',[demo],v=>v.hz===60&&v.mode==='demo')
  await check('Phasor15.sum',[[[3,0],[0,4]]],v=>v.amp===5)
  await check('Phasor15.solve',[demo,null,false,60],v=>v.rows.length>10&&v.probe.f===60)
  await check('Phasor15.diff',[-170,170],same(20))
  await check('Phasor15.wrap',[365],same(5))
  await check('Phasor15.parse29',[rows.map(r=>r.f+' 90 0').join('\n')],v=>v.length===3)
  await check('PortAdvice14.suggest',[vent],v=>v.length>0&&v[0].q.vent)
  await check('Song13.analyze',[vent],v=>positive(v.peakHz)&&v.rows.length>10)
  await check('Song13.onAxis',[vent,null,null,null,[200,300]],v=>v.length===2&&v[0].f===200)

  const profile={d1:250,d2:210,d3:60,h1:10,h2:50,h3:35}
  const horn={...q,horn:true,profile15:profile}
  await check('Profile15.clean',[profile],v=>v.curve===0&&v.d1===250)
  const geo=await check('Profile15.geometry',[horn],v=>v.rise===15)
  await check('Profile15.atRadius',[geo,0],v=>near(v,35))
  const volume=await check('Profile15.volume',[geo],v=>positive(v.cc)&&near(v.litres,v.cc/1000))
  await check('Profile15.sdFromDiameter',[200],v=>near(v,100*Math.PI))
  await check('Profile15.movement',[330,13,5],v=>v.vd===429&&v.atFrequency===165)
  await check('Profile15.chamber',[horn,1],v=>near(v.vtc,1+volume.litres))
  await check('QW19.clean',[sample],same(sample))
  const search=await check('QW19.search',[sample],v=>v.ok&&v.candidates.length>0)
  await check('QW19.report',[sample,search?.candidates[0].params],v=>v.ok&&v.svg.includes('<svg')&&v.csv.length>50)

  const side={...q,driverWall29:'right',x:180}
  await check('DW29.key',[side],same('right'))
  await check('DW29.eligible',[side],same(true))
  await check('DW29.on',[side],same(true))
  await check('DW29.dim',[side],same([374,360,490]))
  await check('DW29.local',[side],v=>v.w===374&&v.d===490&&v.driverWall29==='front')
  await check('DW29.point',[side],same([490,166.5,180]))
  await check('DW29.axes',['right'],same([2,1,0]))
  await check('DW29.border',[side],same(150.5))
  await check('DW29.problem',[side],same(''))
  const dock={...vent,portWall26:'right',px:230}
  const top={...dock,portWall26:'top'}
  await check('Dock26.active',[dock],same(true))
  await check('Dock26.side',[dock],same(true))
  await check('Dock26.flat',[top],same(true))
  await check('Dock26.width',[dock],same(374))
  await check('Dock26.height',[top],same(374))
  await check('Dock26.length',[dock],same(490))
  await check('Dock26.eligible',[dock],same(true))
  await check('Dock26.pos',[dock],same([490,180,230]))
  await check('Dock26.box',[dock],same([330,132,182,472,228,278]))
  await check('Dock26.gap',[dock],v=>near(v,Math.hypot(16.5,37)))
  await check('Dock26.u',[dock],same(96))
  await check('Dock26.v',[dock],same(96))
  await check('Dock26.fit',[{...dock,px:0},true],v=>v.px===66)
  await check('Dock26.bounds',[{...dock,px:0}],same(false))

  const tight={...vent,pl:346}
  const gap=await check('PortGap13.geometry',[tight],v=>v.active&&v.clearance===10)
  const zGap=await check('PortGap13.impedance',[gap,1.204,300],v=>positive(v.R)&&positive(v.X))
  await check('PortGap13.circuit',[gap,1.204,1,null,300],v=>near(v.R,zGap.R)&&near(v.X,300+zGap.X))
  await check('PortGap13.solve',[tight,null,gap?.leff0+gap?.extra,346],v=>near(v,346,.001))
  const mesh=await check('Mesh13.build',[q],v=>v.plates.length===6&&v.seams.length===12)
  const opt=await check('Flex13.settings',[{quality:0}],v=>v.quality===0&&positive(v.glueE))
  const model=await check('Flex13.prepare',[q,null,opt],v=>v.blocks.length===6&&v.shapes.length>0)
  await check('Flex13.matrix',[mesh,q,opt],v=>positive(v.mass)&&v.M.length===v.N**2&&v.K.every(Number.isFinite))
  const source=await check('Enclosure.simulate',[{...q,source13:true,sourceHz13:60}],v=>near(v.net,47.218448)&&v.rows[0].f===60)
  const state=await check('Flex13.response',[model,60,source?.rows[0].source13,true],
    v=>near(v.delta,v.spl-v.baseline)&&v.Qr.length===model.shapes.length)
  await check('Flex13.fields',[model,state],v=>v.length===6&&v.every(x=>positive(x.peak)&&x.map.length===x.cols*x.rows))
  await check('Flex13.mass14',[q,{totalKg:2},10],v=>v.system===12)
  await check('Flex13.resetDriver14',[{totalKg:2,quality:1}],v=>v.totalKg===0&&v.quality===1)

  const brace={...q,stiffeners:[{face:'back',x1:20,y1:150,x2:400,y2:150,b:18,h:30}]}
  await check('BraceGeometry.conflict',[brace,0],same(''))
  await check('BraceGeometry.ventGap',[brace,0,30],same(181))
  await check('BraceGeometry.mask',[brace,0,200,200,168],same(true))
  await check('BraceGeometry.contacts',[{...brace,stiffeners:[{...brace.stiffeners[0],x1:0}]}],v=>v.left.length===1)
  await check('AirMix16.period',[[40,60]],same(.05))
  await check('AirMix16.spectrum',[40,80,20],same([40,60,80]))
  const air={width:.5,height:.4,apertures:[{shape:'disk',x:.2,y:.2,w:.2,area:.03}],
    rows:[{f:60,flows:[[.03,0]]}]}
  await check('AirMix16.grid',[air,true,.1,0,[.5,.5]],v=>v.points.length===972&&near(v.point.x,.25))
  await check('AirMix16.prepare',[air,[{cone:[3,4,0,0,0,0],port:[0,0,0,0,0,0]}],'cone',0],
    v=>v.rms[0]===5&&near(v.at.vd,Math.SQRT2))
  await check('Field10.compute',[{rows},room,{f:60,z:1,cols:5,rows:4,fast:true}],v=>v.cols===5&&v.rows===4&&v.f===60)

  const solid={kind:'cube',vent:false,w:200,h:200,d:200,a:50,n:6,sx:25,sy:25,sz:25,
    px:75,py:75,pz:75,plane:1,slice:50,grid:0}
  await check('Solid.check',[true,'ok'],same(true))
  await check('Solid.clean',[solid],same(solid))
  const cube=await check('Solid.shape',[solid],v=>near(v.L,8)&&v.f.length===16)
  await check('Solid.body',[cube],v=>near(v.L,8)&&same([200,200,200])(v.span))
  const stl=Buffer.alloc(84+50*cube.f.length)
  stl.writeUInt32LE(cube.f.length,80)
  cube.f.forEach((face,i)=>face.flatMap(j=>cube.v[j]).forEach((x,k)=>stl.writeFloatLE(x,96+50*i+4*k)))
  await check('Solid.readSTL',[[...stl],1,false],v=>v.f.length===16&&v.v.length===10)
  await check('Solid.inspect',[cube],v=>v.length===1&&v[0].f.length===16)
  await check('Solid.extract',[cube,false],v=>v.v.length===10&&v.f.length===16)
  await check('Solid.inside',[[100,100,100],cube],same(true))
  await check('Solid.dimensions',['cube'],same(['w']))
  await check('Solid.wave',[cube,solid,343,null,5],v=>near(v.litres,8)&&v.history.length===6&&near(v.time,5*v.dt))
  await check('Solid.sub',[[4,1,2],[1,1,3]],same([3,0,-1]))
  await check('Solid.dot',[[1,2,3],[4,5,6]],same(32))
  await check('Solid.cross',[[1,0,0],[0,1,0]],same([0,0,1]))
  const shaped={...q,d:800,h:600,y:400,shape29:{...solid,kind:'tri'}}
  await check('Shape.calc',[shaped],v=>v.exact&&near(v.L,v.W*v.H*v.D/2e6))
  await check('Shape.panels',[shaped,true],v=>v.length===4&&v.at(-1)[1]===2)
  await check('Shape.issues',[{...q,shape29:solid}],v=>v.some(i=>i.level==='warn'&&i.message.length>0))

  await check('Enclosure.designBox',[q,'sealed',{vb:50}],v=>v.q&&!v.q.vent&&v.q.w>q.diam)
  await check('Enclosure.designLine',[q,'qw',{}],v=>v.q.fold==='qw'&&v.q.walls.length>0)
  const bp=await check('Enclosure.bp22Default',[q,4],v=>v.bp22.order===4)
  await check('Enclosure.bp22Layout',[bp],v=>positive(v.front.V)&&positive(v.rear.V))
  await check('Enclosure.bp22Solve',[bp],v=>positive(v.f3)&&v.rows.length>10)
  const ortho=await check('Enclosure.noDefault26',[q,16],v=>v.t===16&&positive(v.w))
  await check('Enclosure.noGeo26',[q,ortho],v=>positive(v.area)&&v.B===ortho.w-32)
  const path=await check('Enclosure.projectLine',[line],v=>!v.error&&v.segments.length>2)
  await check('Enclosure.simulateLine',[line,path],v=>near(v.net,108.31054,.001)&&positive(v.quarter))
  await check('Enclosure.simulateHorn',[horn],v=>near(v.f3,50.9594154,.001))
  await check('Enclosure.working',[{...q,thermal:'hot',hotRe:6.8}],v=>near(v.re,6.8)&&near(v.qes,.92))
  await check('Enclosure.solveModel',[q],v=>near(v.f3,67.9708014,.001)&&near(v.net,47.218448))

  await check('Native.foamCuts20',[q],v=>v[0][0]===67&&v[0][5]===145)
  await check('Native.fillParameters',[{...q,fill:'3'}],v=>v.gamma===1.08&&v.qa===10)
  const port=await check('Native.portGeometry',[vent],v=>near(v.a,Math.PI*45**2)&&v.leff>160)
  const tuning=343/(2*Math.PI)*Math.sqrt(port.a/(50*port.leff))
  await check('Native.portLength',[vent,50,tuning],v=>near(v,160,.001))
  await check('Native.ventClearance',[q],v=>v.gap===211)
  await check('Native.seatCorrection',['front',18,6,265,228],v=>near(v,-Math.PI*114**2*18/1e6))
  await check('Native.temperatureFactor',[{...q,coilTemp:70}],v=>v>1&&v<1.3)
  await check('Native.acousticPair',[{...q,isobaric:'series'}],v=>v.vas===19&&v.re===6.8)
  await check('Native.driverExtension',[q],same(6))
  await check('Native.motorPoint',[q],v=>v.gain===1&&positive(v.bl))
  await check('Native.motorQes',[q,2],v=>near(v,.92))
  await check('Native.dimensionDefaults',[q],v=>v.f===6&&v.piston==='cone')
  await check('Native.wallResponse',[454,324,18,q,[],60],v=>positive(v.hz)&&v.map.length===825)
  await check('Native.parseZ9',['20 4 0\n30 5 0\n40 6 0\n50 7 0\n60 8 0'],v=>v.length===5&&v[2][1]===6)
  const lt={voltage:2.83,ft:40,qt:.7,fx:100,lr:'none'}
  await check('Native.filterLT18',[50,40,.7,lt],v=>v.g===1&&v.phase===0)
  await check('Native.ltBiquad18',[40,.7,lt],v=>near(v[0],1)&&v[1]===v[3]&&v[2]===v[4])
  await check('Native.ltStudy18',[q,lt],v=>v.series.length>=2&&near(v.closed.net,47.218448))
  const hornSettings=await check('Native.defaultsHorn18',[q],v=>positive(v.height)&&positive(v.gap))
  await check('Native.solveHorn18',[q,hornSettings],v=>positive(v.limit)&&v.rows.length>10)
  await check('Native.flowInput18',[vent,50,2.83,5],v=>positive(v.Q)&&v.f===50)
  await check('Native.flowField',[vent,50,2.83],v=>positive(v.steps)&&positive(v.peak))
  await check('Native.parse24',['Fs 36 Hz\nVas 38 L'],v=>v.data.fs===36&&v.data.vas===38)
  await check('Native.parseDriver',['[Driver]\nFs=36\nVas=0.038'],v=>v.fs===36&&v.vas===38)
  assert.deepEqual([...tested].sort(),Object.keys(signatures).sort())
  assert.equal(tested.size,175)
  for(const [module,args] of [['Solid.check',[false,'fail']],['Solid.readSTL',[[256],1,false]],
    ['PR25.project',[q,'front','code']],['Solid.wave',[cube,solid,343,null,-1]],['',[]],['constructor',[]]])
    await assert.rejects(call('iris_module',{module,args}))
})
