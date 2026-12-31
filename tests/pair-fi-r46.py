from pathlib import Path
import os,sys,json
from playwright.sync_api import sync_playwright,expect
from browser import download,params
from importlib import import_module
import isobaric as iso
ed=import_module('editions-ui')
tick=import_module('ema-browser').tick
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
def start(p):
    ed.desk(p)
    project=json.loads(download(p))
    q=project['params']
    q.update(name='IRIS Test',project='Pair rear wedge 1 V RMS',source='IRIS',
             w=620,h=360,d=374,t=18,diam=265,depth=145,driverDepth=145,cut=228,flange=6,
             x=201,y=171,vent=True,px=464,py=204,pd=70,pl=174,ph29=None,ql=7,end=.732,portFriction=True,flare29=None,portWall26="front",slot=False,free=False,horn=False,fold="",floor=False,
             walls=[],boards=[],bend=False,rib=False,stiffeners=[],disp=2.5,brace=0,
             fs=36,qes=.46,qms=5,vas=38,re=3.4,le=.55,sd=330,xmax=13,pe=300,
             volts=1,rs=0,hp=0,lp=0,speed=343,fill='none',dist=1,angle=0,
             isobaric='single',twin21=None,isoGap=40,ventMin=10,ventDia=20)
    iso.opening(p,project)
    p.click('#go20_box')
    tick(p)
def shape(p):
    p.get_by_role("button",name="Выбор формы и импорт STL / STEP",exact=True).click()
    p.select_option('#sokind','wedge')
    tick(p)
def check(p,name):
    before=params(download(p))
    def apply():
        shape(p)
        print(name,p.inner_text('#sofit29'),flush=True)
        assert p.is_enabled('#soapply29')
        p.click('#soapply29');tick(p)
    def pair():
        p.click('#iso29');tick(p)
        print('Pair',p.inner_text('#toast')[:160])
        expect(p.locator('#isoPanel29')).to_be_visible()
    if name=='Car':
        pair()
        prior=params(download(p))
        shape(p)
        p.fill('#sod','236');p.press('#sod','Tab');tick(p)
        print(p.inner_text('#sofit29'))
        assert p.is_disabled('#soapply29') and 'скоса' in p.inner_text('#sofit29')
        p.screenshot(path=out/'collision.png')
        p.keyboard.press('Escape');tick(p)
        assert params(download(p))==prior
        apply()
    else:
        apply()
        prior=params(download(p))
        pair()
    a=params(download(p))
    assert a['isobaric']=='parallel' and a['shape29']['kind']=='wedge' and a['vent']
    assert all(a[k]==before[k] for k in ('x','y','driverDepth','w','h','disp','isoGap','volts','pl','pd','px','py'))
    p.click('#back22');tick(p)
    assert params(download(p))==prior
    p.click('#next22');tick(p)
    assert params(download(p))==a
    en=name=='Full'
    if en:p.select_option('#irisLang29Menu','en');tick(p)
    print(p.inner_text('#isoWedge45'),flush=True)
    assert ('wedge' if en else 'клин') in p.inner_text('#isoWedge45')
    assert not p.locator('#isoWall43').count()
    def save(tag):
        raw=download(p);data=download(p,'csv')
        for ext,b in [('json',raw),('csv',data)]:
            (out/(name+'-'+tag+'.'+ext)).write_bytes(b)
        return raw,data,params(raw)
    for wire in ['parallel','series']:
        p.select_option('#isoWire29',wire);tick(p)
        iso.terminals(p,'face',wire,en)
        raw,data,q=save(wire)
        assert q['isobaric']==wire and q['shape29']==a['shape29']
        key=p.inner_text('#keyNow').replace(',','.')
        assert '48.0' in key and '32.6' in key,key
    p.screenshot(path=out/(name+'-box.png'))
    if name=='Car':
        p.select_option('#isoBox29','sealed');tick(p)
        closed=params(download(p))
        assert not closed['vent'] and closed['shape29']['kind']=='wedge'
        p.select_option('#isoBox29','vented');tick(p)
        assert params(download(p))==q and download(p,'csv')==data
        p.click('button[data-do="port"]:visible');tick(p)
        for field,n in [('pl',213),('px',332)]:
            p.fill('#v_'+field,str(n));tick(p)
            print(field,p.inner_text('#toast'))
            assert p.locator('#v_'+field).evaluate('e=>!e.validity.valid')
            p.fill('#v_'+field,str(q[field]));tick(p)
        assert params(download(p))==q
        def change(field,n):
            p.fill('#v_'+field,str(n));p.press('#v_'+field,'Tab');tick(p)
        change('px',415)
        save('offset')
        change('px',464)
        change('pl',194)
        raw,data,q=save('long')
        assert q['pl']==194 and q['px']==464
        p.click('button[data-do="size"]:visible');tick(p)
        shape(p)
        p.fill('#soa','75');p.press('#soa','Tab');tick(p)
        assert p.is_enabled('#soapply29'),p.inner_text('#sofit29')
        p.click('#soapply29');tick(p)
        raw,data,q=save('slope')
        assert q['shape29']['a']==75 and q['pl']==194
        p.click('#xray');tick(p)
        c=p.locator('#model3d');box=c.bounding_box()
        c.screenshot(path=out/'section.png')
        p.mouse.move(box['x']+82,box['y']+84)
        p.mouse.down();p.mouse.move(box['x']+235,box['y']+85,steps=12);p.mouse.up()
        tick(p);c.screenshot(path=out/'side.png')
        p.mouse.move(box['x']+235,box['y']+85)
        p.mouse.down();p.mouse.move(box['x']+463,box['y']+90,steps=12);p.mouse.up()
        tick(p);c.screenshot(path=out/'rear.png')
        assert params(download(p))==q
    if en:p.select_option('#irisLang29Menu','ru');tick(p)
    iso.opening(p,json.loads(raw));tick(p)
    assert params(download(p))==q and download(p,'csv')==data
    p.reload();p.click('#go20_box');tick(p)
    assert params(download(p))==q and download(p,'csv')==data
    if name=='Car':
        bad=json.loads(raw)
        bad['params'].update(angle=80,dist=.25)
        p.click('[data-menu="0"]')
        with p.expect_file_chooser() as dialog:p.click('#menu20 [data-do="open"]')
        dialog.value.set_files(dict(name='rejected.json',mimeType='application/json',buffer=json.dumps(bad).encode()))
        tick(p)
        assert 'Слушатель' in p.inner_text('#toast'),p.inner_text('#toast')
        p.keyboard.press('Escape')
        assert params(download(p))==q
    if en:p.select_option('#irisLang29Menu','en');tick(p)
    p.click('#go20_finish');p.click('button[data-do="draw"]:visible');tick(p)
    sheet=p.locator('#isoReview45')
    rings=sheet.locator('svg').first.locator('circle')
    assert rings.count()==3,rings.count()
    for i,u,v,r in [(1,183,171,114),(2,446,204,38)]:
        for field,target in [('cx',31+u*410/584),('cy',82+v*410/584),('r',r*410/584)]:
            assert abs(float(rings.nth(i).get_attribute(field))-target)<1e-7
    assert ('Rear wedge' if en else 'Клин сзади') in sheet.inner_text()
    sheet.locator('svg').first.screenshot(path=out/(name+'-review.png'))
    p.click('button[data-do="svg"]:visible');tick(p)
    assert not p.locator('#d21choices').count()
    print('PASS',name)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    for name in sys.argv[3:] or ['Car']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as page:
            page.set_default_timeout(5400)
            errors=[]
            page.on('pageerror',lambda e:errors.append(e))
            start(page)
            check(page,name)
            assert not errors,errors
    br.close()
