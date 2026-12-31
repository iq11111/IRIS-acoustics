"""Car D28-90, synthetic input. Run from source with site and output paths."""
# SPDX-License-Identifier: AGPL-3.0-only
from pathlib import Path
import os,sys,json,math,importlib
import xml.etree.ElementTree as ET
import browser
from playwright.sync_api import sync_playwright,expect
from browser import download,local_app,params
ui=importlib.import_module('driver-shape')
site=Path(sys.argv[1])
out=Path(sys.argv[2])
out.mkdir(exist_ok=True,parents=True)
old='--before' in sys.argv
browser.HTML='IRIS-Car.html'

def numbers(p,q):
    r=p.evaluate("""q=>{
      const a=irisShape29;
      function check(v){
        const reason=a.fit(v);
        if(reason)return {reason};
        const s=a.solverSnapshot(v),g=a.cutGeometry29(v,a.calc(v).sec);
        const holes=[...g.faces.values()].flatMap(f=>f.holes.map(h=>[f.frame.id,h.diam,g.point(f.i,h.u,h.v)]));
        const raw={...v,source13:true,sourceHz13:77};
        const result=simulate(raw),prepared=simulate({...raw,...structuredClone(s)});
        if(JSON.stringify(result.rows)!==JSON.stringify(prepared.rows))throw Error('prepared input');
        return {holes,ports:result.ports20,net:result.net,fb:result.fb,spl:result.rows[0].spl,wave:result.rows[0].waves28}
      }
      const all={wedge:check(q)};
      for(const kind of ['front','twin','trap','barrel']){
        const v={...q,twin21:null,diam:160,cut:140,x:190,y:160,
          ports20:[{...q.ports20[0],px:490,py:280,pl:140}],shape29:{...q.shape29,kind,a:80}};
        all[kind]=check(v)
      }
      for(const [wall,x,y] of [['bottom',340,100],['back',232,215],['top',145,156],['front',448,340]]){
        const v={...q,ports20:[{...q.ports20[0],portWall26:wall,px:x,py:y}]};
        if(wall==='front')v.ports20[0].pl=450;
        all[wall+'-check']=check(v)
      }
      const packet=a.solverSnapshot(q);
      let failures=0;
      for(const change of [s=>delete s.pipes,s=>s.pipes.reverse(),s=>s.pipes[1].reach=0,s=>s.pipes[1].n=[0,0,0]]){
        const data=structuredClone(packet);change(data.apertures29);
        try{simulate({...q,...data})}catch(e){if(e.code==='MISSING_PREPARATION')failures++}
      }
      if(failures!==4)throw Error('bad frames accepted');
      all.unequal=check({...q,ports20:[{...q.ports20[0],pd:50,pl:135,flare29:null}]});
      all.oval=check({...q,ports20:[{...q.ports20[0],ph29:40}]});
      all.third=check({...q,ports20:[...q.ports20,{...q.ports20[0],tubeId28:3}]});
      return all
    }""",q)
    (out/'results.json').write_text(json.dumps(r,indent=2,ensure_ascii=False))
    for k,res in r.items():print(k,res.get('reason') or [res['fb'],res['net']])
    a=r['wedge']
    for k in ('wedge','front','twin','trap','bottom-check','unequal'):assert 'reason' not in r[k],k
    for k in ('barrel','top-check','front-check','oval','third'):assert r[k].get('reason'),k
    assert a['holes'][2][:2]==['top',106] and a['holes'][3][:2]==['front',106]
    assert [v['wall'] for v in a['wave']]==['top','top','front']
    for item in r.values():
        if 'ports' not in item:continue
        assert len(item['holes']) in (3,4)
        for (_,_,point),t in zip(item['holes'][-2:],item['ports']):
            assert abs(math.dist(point,[340,215,-1000])/1000-t['r'])<1e-8
        assert abs(20*math.log10(abs(sum(complex(z['re'],z['im']) for z in item['wave']))/2e-5)-item['spl'])<1e-8

def fixture(base):
    obj=json.loads(base)
    q=obj['params']
    w,h,d,a,D=(680,430,472.61818734563565,65.6,428.6620904485418)
    shape=dict(kind='wedge',w=w-36,h=h-36,d=D,a=a,n=8,vent=True,headFacet='top',portFacet='top',
               grid=0,plane=2,slice=50,sx=50,sy=43,sz=50,px=50,py=75,pz=50)
    q.update(w=w,h=h,d=d,t=18,x=145,y=156,
             diam=254,cut=0,disp=0,depth=130,driverDepth=130,dims=None,shape29=shape,
             twin21=dict(x=543,y=156,wire='parallel'),
             px=340,py=156,pd=60,pl=176,
             vent=True,slot=False,bend=False,sd=339.8,project='R13 synthetic')
    return obj

def run(p):
    p.set_default_timeout(24000)
    p.on("pageerror",lambda err:print("JS ERROR",err))
    for k in ('iwProject','iwClose','go20_box','vented'):p.click('#'+k)
    obj=fixture(download(p))
    obj['params'].update(pd=60,pl=176,px=340,py=239.05375,flare29={'in':20,'out':20},project='R13 synthetic')
    (out/'input.json').write_text(json.dumps(obj,ensure_ascii=False,indent=2))
    ui.opening(p,obj)
    def shot(name):
        p.wait_for_timeout(400)
        p.screenshot(path=str(out/(name+'.png')))
    def info():
        q=params(download(p))
        issue=p.evaluate('q=>window.irisShape29.fit(q)',q)
        print(p.inner_text('#keyNow'),q['shape29'].get('portFacet'),q.get('ports20'),issue)
        return q,issue
    p.evaluate('''()=>{
        const el=document.getElementById('model3d'),next=el.risProject;
        el.risProject=d=>{window.lastTubes=d?.tubes28;next(d)}
    }''')
    q0,why=info()
    assert not why
    (out/'one.csv').write_bytes(download(p,'csv'))
    def edit():
        importlib.import_module('tube-restore').port(p)
        p.click('[data-do="ports"]:visible')
    edit()
    print('primary',p.input_value('[data-wall28="0"]'))
    p.click('#mp20Add')
    print('second',p.input_value('[data-wall28="1"]'),p.inner_text('#mp20Preview'))
    if not old:expect(p.locator('[data-wall28="1"]')).to_have_value('back')
    p.select_option('[data-wall28="1"]','front')
    print('front',p.inner_text('#mp20Preview'))
    if not old:
        expect(p.locator('#mp20Apply')).to_be_enabled()
        assert p.input_value('[data-wall28="0"]')=='top'
        assert set(p.locator('[data-wall28="1"] option').evaluate_all('es=>es.map(e=>e.value)'))==set('front back left right top bottom'.split())
        for k,x in [('px',448),('py',340)]:p.fill(f'#mp20Fields [data-j="1"][data-k="{k}"]',str(x))
    shot('dialog')
    p.click('#mp20Apply')
    shot('two')
    q2,why=info()
    if old:
        assert why and q2['ports20'] and q2['ports20'][0]['px']==448
        return
    assert not why and q2['twin21']==q0['twin21'] and q2['shape29']==q0['shape29']
    assert q2['ports20'][0]['px']==448 and q2['ports20'][0]['py']==340
    assert p.evaluate('lastTubes.map(x=>x.wall)')==['top','front']
    two=download(p)
    (out/'two.json').write_bytes(two)
    csv=download(p,'csv')
    (out/'two.csv').write_bytes(csv)
    numbers(p,q2)
    p.get_by_role('button',name='Разрез',exact=True).first.click()
    shot('inside')
    p.get_by_role('button',name='Разрез',exact=True).first.click()
    edit()
    def set2(x,y):
        for k,z in [('px',x),('py',y)]:p.fill(f'#mp20Fields [data-j="1"][data-k="{k}"]',str(z))
    p.select_option('[data-wall28="1"]','bottom')
    set2(340,100)
    expect(p.locator('#mp20Apply')).to_be_enabled()
    p.select_option('[data-wall28="1"]','top')
    assert p.input_value('#mp20Fields [data-j="1"][data-k="py"]')=='100'
    set2(340,239.05375)
    expect(p.locator('#mp20Apply')).to_be_disabled()
    expect(p.locator('#mp20Preview')).to_contain_text('Перекрытие')
    shot('blocked')
    p.click('#mp20Cancel')
    assert params(download(p))==q2
    p.keyboard.press('Control+z');ui.tick(p)
    assert params(download(p))==q0
    p.keyboard.press('Control+Shift+z');ui.tick(p)
    assert params(download(p))==q2
    print('Rejected overlap, Undo and Redo OK')
    ui.opening(p,json.loads(two))
    assert params(download(p))==q2
    assert download(p,'csv')==csv
    print('Reopened exact JSON and CSV')
    edit()
    p.click('#mp20Fields [data-out="1"]')
    p.click('#mp20Apply')
    assert params(download(p))==q0
    assert download(p,'csv')==(out/'one.csv').read_bytes()
    print('Back to exact single')
    valid=json.loads(two)
    valid['params']['cut']=220
    ui.opening(p,valid)
    p.click('#go20_finish');p.click('button[data-do=draw]:visible')
    expect(p.locator('#map20 .cuts20warn')).to_have_count(0)
    expect(p.locator('#map20 .page20 svg g ellipse')).to_have_count(4)
    shot('a4')
    p.click('button[data-do=svg]:visible')
    with p.expect_download() as file:p.click('#d21choices [data-kind=svg]')
    ET.fromstring(file.value.path().read_bytes())
    print('A4 and stock, 4 holes and parsed SVG')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    with local_app(br,site) as p:run(p)
    br.close()
