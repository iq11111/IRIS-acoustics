"""D28-89. Offline UI with an explicit synthetic wedge fixture."""
# SPDX-License-Identifier: AGPL-3.0-only
import importlib,json,os,sys
from pathlib import Path
import browser
from browser import local_app,params,download
from playwright.sync_api import sync_playwright,expect
ui=importlib.import_module('driver-shape')
tube=importlib.import_module('tube-restore')
site,out,fixture=map(Path,sys.argv[1:4])
old='--before' in sys.argv
full='--full' in sys.argv
out.mkdir(exist_ok=True,parents=True)
if not full:browser.HTML='IRIS-Car.html'
def run(p):
    p.set_default_timeout(30000)
    for k in ('iwProject','iwClose','go20_box','vented'):p.click('#'+k)
    simple=json.loads(download(p))
    wedge=json.loads(fixture.read_bytes())
    ui.opening(p,wedge)
    tube.port(p)
    def shot(name):
        p.wait_for_timeout(350)
        p.screenshot(path=str(out/(name+'.png')))
    def save(name):
        b=download(p);q=params(b)
        (out/(name+'.json')).write_bytes(b)
        (out/(name+'.csv')).write_bytes(download(p,'csv'))
        print(name,q.get('flare29'),q['pd'],q['pl'],p.inner_text('#keyNow'))
        return q
    def show():
        p.locator('#bell29').evaluate("el=>el.scrollIntoView({block:'center'})")
    orig=save('start')
    show()
    p.click('#resetCam')
    p.get_by_role('button',name='Разрез',exact=True).first.click()
    box=p.locator('#model3d').bounding_box()
    x,y=box['x']+65,box['y']+box['height']*.62
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+54,y-28,steps=5);p.mouse.up()
    p.mouse.wheel(0,-485);show()
    shot('section')
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x-35,y+77,steps=5);p.mouse.up()
    shot('angle')
    p.get_by_role('button',name='Разрез',exact=True).first.click()
    shot('solid')
    print(p.inner_text('#bellProfile29'))
    if old:
        assert p.locator('[data-radius15]').count()==0
        return
    def drag(key,delta,row=None,cancel=False):
        parent='#bellProfile29' if row is None else f'[data-profile15="{row}"]'
        field=('#flareOut29' if key=='out' else '#flareIn29') if row is None else f'[data-j="{row}"][data-bell="{key}"]'
        handle=p.locator(parent+f' [data-radius15="{key}"]')
        handle.scroll_into_view_if_needed()
        p.wait_for_timeout(180)
        b=handle.bounding_box()
        x,y=b['x']+b['width']/2,b['y']+b['height']/2
        original=float(p.input_value(field))
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x,y-delta,steps=5)
        assert 'NaN' not in p.inner_html(parent)
        assert abs(float(p.input_value(field))-original-delta)<.11,(key,original,delta,p.input_value(field))
        if cancel:p.locator(parent).dispatch_event('pointercancel',{'pointerId':1,'pointerType':'mouse'})
        p.mouse.up()
        ui.tick(p)
        val=float(p.input_value(field))
        print('drag',key,original,delta,val,row)
        return val
    def now():return params(download(p))
    def combo(a,b):
        v=now()
        assert v.get('flare29',{})==({'out':a,'in':b} if a or b else {}),v.get('flare29')
        assert (v['pd'],v['pl'])==(60,176)
        return v
    tube.put(p,'#v_pl',30)
    assert float(p.input_value('#v_pl'))==176
    assert now()==orig
    assert drag('out',-8)==12
    outside=combo(12,20)
    assert drag('in',-11)==9
    both=combo(12,9)
    p.keyboard.press('Control+z');ui.tick(p);assert now()==outside
    p.keyboard.press('Control+Shift+z');ui.tick(p);assert now()==both
    assert drag('out',8,cancel=True)==12
    assert drag('in',180)==9
    assert p.locator('#bellWhy29').inner_text()
    assert drag('out',40)==12
    assert p.locator('#bellWhy29').inner_text()
    assert now()==both
    show();shot('rejected')
    save('edited')
    ui.opening(p,json.loads((out/'edited.json').read_bytes()))
    assert now()==both
    assert download(p,'csv')==(out/'edited.csv').read_bytes()
    tube.port(p)
    p.click('#bellClear29');ui.tick(p)
    combo(0,0)
    assert drag('in',14)==14
    combo(0,14)
    assert drag('out',10)==10
    combo(10,14)
    p.locator('#bellProfile29 [data-radius15="in"]').press('ArrowDown')
    ui.tick(p);combo(10,13)
    print('Undo/Redo, cancel, collision and invalid length, clear, keyboard, reopened JSON and CSV OK')
    if not full:
        p.click('[data-do="ports"]:visible');p.click('#mp20Add')
        expect(p.locator('#mp20Apply')).to_be_enabled()
        assert drag('in',-5,1)==8
        assert drag('out',-2,1)==8
        assert drag('in',200,1)==8
        expect(p.locator('#mp20Apply')).to_be_enabled()
        p.click('#mp20Apply')
        q=save('paired')
        assert q['flare29']=={'out':10,'in':13} and q['ports20'][0]['flare29']=={'out':8,'in':8}
        assert q['ports20'][0]['pl']==176
        return
    p.click('#irisLang29')
    expect(p.locator('#bellProfile29 [data-radius15="in"]')).to_have_attribute('aria-label','Inside radius')
    p.click('#irisLang29')
    simple['params'].update(w=670,h=630,d=625,x=195,y=210,px=481,py=411,pd=120,ph29=60,pl=143,angle=38)
    ui.opening(p,simple);tube.port(p)
    assert drag('out',24)==24
    assert drag('in',12)==12
    oval=save('oval')
    assert oval['ph29']==60 and oval['pd']==120 and oval['pl']==143 and oval['flare29']=={'in':12,'out':24}
    p.get_by_role('button',name='Разрез',exact=True).first.click();show();shot('oval')
    importlib.import_module('port-flare').export(p,[{'tubeId28':1,**oval}])
    print('Full oval SVG/PDF OK')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    with local_app(br,site) as p:run(p)
    br.close()
