# SPDX-License-Identifier: AGPL-3.0-only
# Offline Chromium. See tests/pair-side-r43.cjs for exact 3D and Fc checks.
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
             w=490,h=360,d=374,t=18,diam=265,depth=145,driverDepth=145,cut=228,flange=6,
             x=245,y=180,vent=False,slot=False,free=False,horn=False,fold="",floor=False,
             walls=[],boards=[],bend=False,rib=False,stiffeners=[],disp=2.5,brace=0,
             fs=36,qes=.46,qms=5,vas=38,re=3.4,le=.55,sd=330,xmax=13,pe=300,
             volts=1,rs=0,hp=0,lp=0,speed=343,fill='none',dist=1,angle=0,
             isobaric='single',twin21=None,isoGap=40,px=414,py=250,pd=70,pl=174)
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
    iso.coupled(download(p,'csv'),front)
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
    assert all(q[k]==front[k] for k in ('w','h','d','t','disp','isoGap','isobaric','volts','dist','driverDepth','diam','cut'))
    iso.terminals(p,'face','parallel',en)
    p.screenshot(path=out/(name+'-side.png'))
    if name=='Car':
        p.click('#xray');tick(p)
        c=p.locator('#model3d');box=c.bounding_box()
        p.mouse.move(box['x']+82,box['y']+84)
        p.mouse.down();p.mouse.move(box['x']+263,box['y']+87,steps=12);p.mouse.up()
        tick(p);c.screenshot(path=out/'oblique.png')
        assert params(download(p))==q
    p.click('#back22');tick(p);assert params(download(p))==front
    p.click('#next22');tick(p);assert params(download(p))==q
    for k,val in [('Layout','tandem'),('Box','vented')]:
        p.select_option('#iso'+k+'29',val);tick(p);assert params(download(p))==q
    for wire in ['parallel','series']:
        p.select_option('#isoWire29',wire);tick(p)
        iso.terminals(p,'face',wire,en)
        raw=download(p)
        a=params(raw);csv=download(p,'csv')
        for ext,data in [('json',raw),('csv',csv)]:
            (out/(name+'-'+wire+'.'+ext)).write_bytes(data)
        net,_=iso.coupled(csv,a)
        fc=36*(1+19/net)**.5
        key=p.inner_text('#keyNow').replace(',','.')
        assert f'{net:.1f}' in key and f'{fc:.1f}' in key,key
        print(name,wire,net,fc,flush=True)
        if wire=='parallel' and name=='Car':
            stage(wall);p.fill('#isoAngle43','-60');valid();p.click('#isoApply43');tick(p)
            oblique=download(p,'csv')
            assert oblique!=csv
            iso.coupled(oblique,params(download(p)))
            (out/'Car-60.csv').write_bytes(oblique)
            p.click('#back22');tick(p);assert params(download(p))==a
    stage('front');valid();p.click('#isoApply43');tick(p)
    assert params(download(p))['driverWall29']=='front'
    if en:p.select_option('#irisLang29Menu','ru');tick(p)
    iso.opening(p,json.loads(raw));tick(p)
    assert params(download(p))==a and download(p,'csv')==csv
    p.reload()
    p.click('#go20_box');tick(p)
    assert params(download(p))==a and download(p,'csv')==csv,'reload'
    if name=='Car':
        for bad in [dict(driverDepth=480,depth=480),dict(ventMin=330),dict(isoGap=26),dict(cut=0),dict(driverWall29='top'),dict(isoLayout22='back'),dict(disp=50),dict(vent=True,slot=True)]:
            doc=json.loads(raw);doc['params'].update(bad)
            p.click('[data-menu="0"]')
            with p.expect_file_chooser() as job:p.click('#menu20 [data-do="open"]')
            job.value.set_files(dict(name='reject.json',mimeType='application/json',buffer=json.dumps(doc).encode()))
            tick(p)
            print(bad,p.inner_text('#toast')[:160])
            assert 'Не удалось' in p.inner_text('#toast'),bad
            p.keyboard.press('Escape')
            assert params(download(p))==a
    p.click('#go20_finish');p.click('button[data-do="draw"]:visible');tick(p)
    ring=p.locator('#isoReview43 svg').first
    assert ring.locator('circle').nth(1).get_attribute('r')=='114'
    assert ring.locator('g').first.get_attribute('transform')=='translate(150 153)'
    p.locator('#isoReview43').screenshot(path=out/(name+'-review.png'))
    p.click('button[data-do="svg"]:visible');tick(p)
    assert not p.locator('#d21choices').count()
    print(name,'PASS')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    for name in sys.argv[3:] or ['Car']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as page:
            page.set_default_timeout(12000)
            startup(page,name)
            check(page,name)
    br.close()
