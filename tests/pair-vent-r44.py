# SPDX-License-Identifier: AGPL-3.0-only
from pathlib import Path
import os,sys,json
from playwright.sync_api import sync_playwright,expect
from browser import download,params
from importlib import import_module
import isobaric as iso
ed=import_module('editions-ui')
ema=import_module('ema-browser')
assert __debug__
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
tick=ema.tick
def startup(page,name):
    ed.desk(page)
    project=json.loads(download(page))
    raw=project['params']
    raw.update(name='IRIS Test',project='Pair side 1 V RMS',source='IRIS',
             w=820,h=420,d=374,t=18,diam=265,depth=145,driverDepth=145,cut=228,flange=6,
             x=196,y=171,vent=True,slot=False,free=False,horn=False,fold="",floor=False,
             walls=[],boards=[],bend=False,rib=False,stiffeners=[],disp=2.5,brace=0,
             fs=36,qes=.46,qms=5,vas=38,re=3.4,le=.55,sd=330,xmax=13,pe=300,
             volts=1,rs=0,hp=0,lp=0,speed=343,fill='none',dist=1,angle=0,
             isobaric='single',twin21=None,isoGap=40,px=410,py=210,pd=70,pl=174,portFriction=True,ql=7,end=.732)
    iso.opening(page,project)
    page.click('#go20_box')
    page.click('#iso29')
    tick(page)
    expect(page.locator('#isoPanel29')).to_be_visible()
    for cmd,ext in [('save','json'),('csv','csv')]:
        (out/(name+'-front.'+ext)).write_bytes(download(page,cmd))
def check(p,name):
    p.on("pageerror",lambda exc: print('PAGEERROR',exc))
    front=params(download(p))
    assert front['vent'] and front['px']==410
    en=name=='Full'
    if en:p.select_option('#irisLang29Menu','en');tick(p)
    wall='right' if en else 'left'
    sign=1 if en else -1
    def stage(f):
        p.click('#isoWall43')
        p.select_option('#isoFace43',f)
    def valid(ok=True):
        state=p.locator('#isoApply43').is_enabled()
        assert state==ok,(state,p.inner_text('#isoPreview43'))
    stage(wall)
    valid()
    for k,v in [('U',130),('Y',130),('Angle',0)]:
        p.fill('#iso'+k+'43',str(v));valid(False)
        p.fill('#iso'+k+'43',str(dict(U=168,Y=171,Angle=sign*45)[k]));valid()
    p.keyboard.press('Escape')
    assert params(download(p))==front
    stage(wall)
    p.fill('#isoU43','168');p.fill('#isoY43','171')
    p.locator('#dialog').screenshot(path=out/(name+'-preview.png'))
    p.click('#isoApply43');tick(p)
    print(name,wall,p.inner_text('#keyNow'),p.inner_text('#isoPath43'),flush=True)
    saved=download(p)
    q=params(saved)
    assert [q[k] for k in ('x','y','angle','driverWall29')]==[168,171,45*sign,wall]
    assert all(q[k]==front[k] for k in ('w','h','d','t','disp','isoGap','isobaric','volts','dist','driverDepth','diam','cut','px','py','pd','pl','end','ql','portFriction'))
    iso.terminals(p,'face','parallel',en)
    p.screenshot(path=out/(name+'-side.png'))
    if name=='Car':
        p.click('#xray');tick(p)
        c=p.locator('#model3d');box=c.bounding_box()
        p.mouse.move(box['x']+82,box['y']+84)
        p.mouse.down();p.mouse.move(box['x']+10,box['y']+87,steps=12);p.mouse.up()
        tick(p);c.screenshot(path=out/'oblique.png')
        assert params(download(p))==q
    p.click('#back22');tick(p);assert params(download(p))==front
    p.click('#next22');tick(p);assert params(download(p))==q
    for k,val in [('Layout','tandem'),('Box','sealed')]:
        p.select_option('#iso'+k+'29',val);tick(p);assert params(download(p))==q
    for wire in ['parallel','series']:
        p.select_option('#isoWire29',wire);tick(p)
        iso.terminals(p,'face',wire,en)
        raw=download(p)
        a=params(raw);csv=download(p,'csv')
        for ext,data in [('json',raw),('csv',csv)]:
            (out/(name+'-'+wire+'.'+ext)).write_bytes(data)
        key=p.inner_text('#keyNow').replace(',','.')
        assert '98.5' in key and '22.7' in key,key
        if wire=='parallel' and name=='Car':
            p.click('button[data-do="port"]:visible');tick(p)
            for field,n in [('pl',287),('px',110)]:
                p.fill('#v_'+field,str(n))
                tick(p)
                assert p.locator('#v_'+field).evaluate('e=>!e.validity.valid')
                p.fill('#v_'+field,str(q[field]));tick(p)
            assert params(download(p))==q
            p.click('#portFriction10');tick(p)
            assert not params(download(p))['portFriction']
            (out/'Car-lossless.csv').write_bytes(download(p,'csv'))
            p.click('#portFriction10');tick(p)
            assert download(p,'csv')==csv
            p.click('button[data-do="size"]:visible');tick(p)
    stage('front');valid(False)
    p.fill('#isoU43','196');valid();p.click('#isoApply43');tick(p)
    assert params(download(p))['driverWall29']=='front'
    if en:p.select_option('#irisLang29Menu','ru');tick(p)
    iso.opening(p,json.loads(raw));tick(p)
    assert params(download(p))==a and download(p,'csv')==csv
    p.reload();p.click('#go20_box');tick(p)
    assert params(download(p))==a and download(p,'csv')==csv
    p.click('#go20_finish');p.click('button[data-do="draw"]:visible');tick(p)
    for ring,center,r in [(p.locator('#isoReview43 svg').first,'150 153',114),(p.locator('#isoPort44'),'410 210',38)]:
        assert ring.locator('circle').nth(int(r==114)).get_attribute('r')==str(r)
        assert ring.locator('g').first.get_attribute('transform')=='translate('+center+')'
    p.locator('#isoPort44').scroll_into_view_if_needed()
    p.locator('#isoReview43').screenshot(path=out/(name+'-review.png'))
    p.click('button[data-do="svg"]:visible');tick(p)
    assert not p.locator('#d21choices').count() and not p.locator('#stock20').count()
    if name=='Car':
        source=json.loads((out/'Car-front.json').read_bytes())
        source['params'].update(px=110,py=340)
        iso.opening(p,source);p.click('#go20_box');tick(p)
        stage('left');valid()
        p.fill('#isoY43','220');valid(False)
        print('collision',p.inner_text('#isoPreview43'))
        p.locator('#dialog').screenshot(path=out/'collision.png')
        p.click('#isoCancel43');assert params(download(p))==source['params']
        stage('left');p.fill('#isoU43','168');valid();p.click('#isoApply43');tick(p)
        for ext,command in [('json','save'),('csv','csv')]:
            (out/('Car-offset.'+ext)).write_bytes(download(p,command))
        p.click('#back22');tick(p);assert params(download(p))==source['params']
    print(name,'PASS')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    for name in sys.argv[3:] or ['Car']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as page:
            page.set_default_timeout(12000)
            startup(page,name)
            check(page,name)
    br.close()
