# SPDX-License-Identifier: AGPL-3.0-only
import importlib,sys,os,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser import download
ed=importlib.import_module('editions-ui')
ui=importlib.import_module('driver-shape')
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
def start(p):
    ed.desk(p)
    p.click('#go20_box')
    fixture=ui.demonstration(json.loads(download(p)),'panels')
    fixture['params'].update(project='R29',refVolume=2.5)
    ui.opening(p,fixture)
    p.click('#go20_box')
    c=p.locator('#model3d')
    c.evaluate("""c=>{
      const show=c.risProject;c.risProject=z=>{c.projection29=z;show(z)}
    }""")
    p.set_viewport_size({'width':1400,'height':905})
    p.wait_for_function("document.getElementById('model3d').projection29!==undefined")
    p.wait_for_timeout(350)
    return p.locator('#model3d')
def run(p,name):
    if name=='Compact':
        expect(ed.act(p,'save')).to_be_visible()
        assert not p.locator('#wallOpen29').count()
        assert b'iris.sealed-panels/1' not in (site/ed.PRODUCTS[name]['file']).read_bytes()
        print('Compact unchanged scope')
        return
    c=start(p)
    q=json.loads(download(p))['params']
    print({k:q.get(k) for k in ['vent','w','x','y','disp','depth','t','rib','free','driverWall29','flange']})
    loc=p.locator
    original=download(p)
    curve=download(p,'csv')
    (out/(name+'-base.json')).write_bytes(original)
    (out/(name+'-base.csv')).write_bytes(curve)
    def checkface(key):
        expect(loc('#wallFace29')).to_have_value(key)
    def pick(key):
        loc('#wallFace29').select_option(key)
        checkface(key)
    def change(mm):
        p.fill('#wallValue29',str(mm));p.click('#wallApply29')
    def edit(key,mm):
        pick(key);change(mm)
        expect(loc('#wallError29')).to_have_text('')
        expect(loc('#wallValue29')).to_have_value(str(mm))
    def save():
        with p.expect_download() as dl:p.click('#wallSave29')
        return dl.value.path().read_bytes()
    def close():
        p.click('#wallExit29')
        expect(loc('#shell29')).to_have_count(0)
    def click3():
        x,y=c.evaluate("""c=>{
          const z=c.projection29,r=c.getBoundingClientRect(),a=z.project(510,195,205);
          return [a[0]*r.width/z.width+r.x,a[1]*r.height/z.height+r.y]
        }""")
        p.mouse.click(x,y,button='right')
        expect(loc('#wallMenu29')).to_be_visible()
    if name=='Car':
        click3();p.screenshot(path=out/'context.png')
        p.click('#wallDismiss29')
        click3();p.click('#wallEdit29')
        checkface('right')
        p.locator('#preview29 polygon[data-face=top]').last.click()
        checkface('top')
        p.click('#wallFlip29');checkface('bottom')
    else:
        if name=='Full':p.select_option('#irisLang29Menu','en')
        p.click('#wallOpen29')
        checkface('front')
    s=loc('#wallStats29')
    expect(s).to_contain_text('510 × 390 × 410')
    if name=='Full':expect(s).to_contain_text('Gross 62.7557')
    if name=='Car':
        for i,f in enumerate(['left','right','top','bottom','front','back']):
            for k in [10,24]:
                edit(f,k)
                size=[510,390,410];size[i//2]+=k-18
                expect(s).to_contain_text(' × '.join(map(str,size)))
                expect(s).to_contain_text('Полость 62,7557 л · Нетто 61,0036 л')
                expect(s).to_contain_text('Fc 45,86 Гц')
                if f=='front':
                    expect(s).to_contain_text('Опорное кольцо 8' if k==10 else 'Выборка под фланец 6')
                    loc('#shell29').screenshot(path=out/('front'+str(k)+'.png'))
                p.click('#wallReset29')
                expect(s).to_contain_text('510 × 390 × 410')
                expect(loc('#wallReset29')).to_be_disabled()
        print('Car all 12 changes and 12 resets PASS')
    edit('left',10);edit('right',24)
    expect(s).to_contain_text('508 × 390 × 410')
    expect(s).to_contain_text('204 × 195')
    p.click('#wallUndo29')
    expect(s).to_contain_text('502 × 390 × 410')
    p.click('#wallRedo29')
    expect(s).to_contain_text('508 × 390 × 410')
    pick('front')
    before=s.inner_text()
    change(25)
    expect(loc('#wallError29')).to_contain_text('24')
    assert before==s.inner_text()
    p.click('#wallCancel29')
    change(0)
    assert loc('#wallError29').inner_text() and before==s.inner_text()
    p.click('#wallCancel29')
    p.fill('#wallValue29','11')
    p.keyboard.press('Escape')
    expect(loc('#wallValue29')).to_have_value('18')
    assert before==s.inner_text()
    p.keyboard.press('Control+z')
    expect(s).to_contain_text('502 × 390 × 410')
    p.keyboard.press('Control+Shift+z')
    expect(s).to_contain_text('508 × 390 × 410')
    edit('front',10)
    loc('#shell29').screenshot(path=out/(name+'-design.png'))
    p.click('#wallExit29')
    p.click('#wallStay29')
    data=save()
    d=json.loads(data)
    assert d['schema']=='iris.sealed-panels/1'
    assert d['base']==json.loads(original)
    assert d['panels_mm']==dict(left=10,right=24,front=10)
    (out/(name+'-design.json')).write_bytes(data)
    close()
    assert original==download(p)
    ed.choose(p,data,True)
    expect(s).to_contain_text('508 × 390 × 402')
    expect(s).to_contain_text('204 × 195')
    assert save()==data
    p.click('#wallReset29')
    expect(s).to_contain_text('508 × 390 × 410')
    p.click('#wallExit29');p.click('#wallDiscard29')
    expect(loc('#shell29')).to_have_count(0)
    assert original==download(p) and curve==download(p,'csv')
    if name=='Car':
        d['panels_mm']['front']=25
        ed.choose(p,json.dumps(d).encode(),True)
        expect(loc('#dialog')).to_be_visible()
        assert not loc('#shell29').count()
        p.click('#close')
        assert original==download(p)
    print(name,'cancel, asymmetric, Undo/Redo, independent JSON reopen, original+CSV exact PASS')
def mobile(b,name):
    ctx=b.new_context(has_touch=True,viewport=ed.VIEW,offline=True,service_workers='block')
    p=ctx.new_page()
    log=[]
    p.on('pageerror',lambda e:log.append(str(e)))
    p.on('request',lambda r:log.append(r.url) if r.url.startswith(('http:','https:')) else None)
    p.goto((site/ed.PRODUCTS[name]['file']).resolve().as_uri())
    ed.desk(p)
    ui.opening(p,json.loads((out/(name+'-base.json')).read_bytes()))
    p.click('#go20_box')
    p.set_viewport_size({'width':375,'height':812})
    p.locator('#wallOpen29').tap(timeout=6000)
    p.locator('#preview29 polygon[data-face=right]').last.tap()
    expect(p.locator('#wallFace29')).to_have_value('right')
    p.fill('#wallValue29','24')
    p.locator('#wallApply29').tap()
    expect(p.locator('#wallStats29')).to_contain_text('516 × 390 × 410')
    assert p.locator('#shell29').evaluate('d=>d.scrollWidth<=d.clientWidth+1')
    p.screenshot(path=out/'touch.png')
    p.locator('#wallExit29').tap()
    p.locator('#wallDiscard29').tap()
    assert not log,log
    ctx.close()
    print('Chromium touch emulation 375px PASS')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for name in sys.argv[3:] or ['Car','Full','Home','Compact']:
        with ed.window(b,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:
            run(p,name)
        if name=='Car':mobile(b,name)
    b.close()
