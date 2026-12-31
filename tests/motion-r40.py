# SPDX-License-Identifier: AGPL-3.0-only
"""Offline regression via the stock menus, drawing and real canvas."""
import importlib,json,os,sys
from pathlib import Path
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright,expect
from browser import download
import elbow
ui=importlib.import_module('driver-shape')
ed=importlib.import_module('editions-ui')
stock=importlib.import_module('driver-walls')
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
import copy,math
tube=importlib.import_module('tube-restore')
def start_page(p,project):
    ed.desk(p)
    p.set_default_timeout(18000)
    ui.opening(p,project)
    c=p.locator('#model3d')
    elbow.watch(c)
    p.click('#go20_box');ui.tick(p)
    return c

def pt(c,x,y,z=0):
    return c.evaluate("""(el,xyz)=>{
        const r=el.getBoundingClientRect(),d=el.testProjection;
        return d.project(...xyz).map((v,i)=>v*(i?r.height/d.height:r.width/d.width)+(i?r.top:r.left))
    }""",[x,y,z])
def grab(p,a,b):
    p.mouse.move(*a);p.mouse.down();p.mouse.move(*b,steps=4);ui.tick(p)
def tick(p):
    ui.tick(p);ui.tick(p)
def sheet(p):
    p.click('#go20_finish');p.click('button[data-do="draw"]:visible');ui.tick(p)
    s=p.locator('#move34 svg');s.scroll_into_view_if_needed()
    return s
def at(s,x,y):
    return s.evaluate('(g,[x,y])=>{const a=new DOMPoint(x,y).matrixTransform(g.getScreenCTM());return [a.x,a.y]}',[x,y])
def read(p):
    return json.loads(download(p))
def axis(d):
    q=d['params']
    return q['x'],q['y']
def old(name):
    return json.loads(Path(__file__).with_name(name).read_bytes())
def regress(p,base):
    c=start_page(p,old('panel-shell-r29.json'))
    s=sheet(p);before=read(p)
    grab(p,at(s,212,195),at(s,154,200))
    print('edge',p.locator('#move34 [role=status]').inner_text(),flush=True)
    p.locator('#move34').screenshot(path=out/'edge.png')
    p.mouse.up();tick(p)
    d=read(p);print('invalid raw X154, border 155.5 ->',axis(d),flush=True)
    if not base:assert d==before
    if d!=before:p.click('#back22');tick(p)
    s.scroll_into_view_if_needed()
    grab(p,at(s,212,195),at(s,258,202))
    p.set_viewport_size(dict(width=1150,height=800));tick(p);p.mouse.up();tick(p)
    d=read(p);print('2D resize ->',axis(d),flush=True)
    if not base:assert d==before
    if d!=before:p.click('#back22');tick(p)
    p.set_viewport_size(ed.VIEW);p.click('#go20_box');p.locator('#modelTab').evaluate('e=>e.click()');tick(p)
    c.scroll_into_view_if_needed()
    grab(p,pt(c,212,195),pt(c,255,200))
    p.mouse.wheel(0,-175);tick(p);p.mouse.up();tick(p)
    d=read(p);print('3D wheel ->',axis(d),flush=True)
    if not base:assert d==before
    if d!=before:p.click('#back22');tick(p)
    doc=old('panel-shell-r29.json')
    doc['params'].update(w=800,h=520,d=420,t=18,vent=True,slot=False,x=145,y=140,depth=88,driverDepth=88,diam=160,cut=126,sd=115,disp=1.2,
        px=400,py=260,pd=70,pl=180,tubeId28=1,portWall26='front')
    ui.opening(p,doc);tube.port(p);p.click('#resetCam');tick(p)
    before=read(p)
    p.click('#cross38')
    p.keyboard.press('Escape');tick(p)
    armed=p.get_attribute('#cross38','aria-pressed')
    print('armed after Escape',armed,flush=True)
    if not base:assert armed=='false'
    c.scroll_into_view_if_needed()
    grab(p,pt(c,400,260),pt(c,800,245,200));p.mouse.up();tick(p)
    d=read(p);print('unarmed destination',d['params'].get('portWall26','front'),flush=True)
    if not base:assert d==before
    if d!=before:p.click('#back22');tick(p)
    tube.port(p);p.click('#cross38');c.scroll_into_view_if_needed()
    grab(p,pt(c,400,260),pt(c,800,245,200))
    p.keyboard.press('Escape');p.mouse.up();tick(p)
    d=read(p);print('Escape in transfer',d['params'].get('portWall26','front'),flush=True)
    if not base:assert d==before
    print('PASS observations',flush=True)
def right(p):
    doc=old('panel-shell-r29.json')
    doc['params'].update(project='R40 right',w=550,h=556,d=836,t=18,vent=True,slot=False,
        x=163,y=158,driverWall29='right',depth=88,driverDepth=88,diam=160,cut=126,sd=115,
        px=618,py=378,pd=70,pl=180,tubeId28=1,portWall26='right')
    c=start_page(p,doc)
    tube.port(p)
    before=read(p)
    p.click('#cross38')
    p.get_by_role('button',name='Корпус',exact=True).first.click()
    p.get_by_role('button',name='Порт',exact=True).first.click()
    assert p.get_attribute('#cross38','aria-pressed')=='false'
    p.select_option('#irisLang29Menu','en');tick(p)
    p.locator('#front').evaluate('e=>e.click()')
    c.scroll_into_view_if_needed();tick(p)
    b=c.bounding_box()
    x=b['x']+b['width']-82;y=b['y']+b['height']*.5
    grab(p,[x,y],[x-133,y+24]);p.mouse.up();tick(p)
    c.evaluate("""el=>{
      const g=el.getContext('2d'),fn=g.fillText;window.labels40=[];
      g.fillText=function(t,...a){if(String(t).includes('№1 · '))labels40.push(t);return fn.call(this,t,...a)}
    }""")
    def side(u,v):return pt(c,550,v,u)
    def readout():
        tick(p)
        return p.evaluate('labels40.at(-1)')
    def scale():
        u,v=side(0,0);a,b=side(1,0);c1,d=side(0,1)
        return abs((a-u)*(d-v)-(b-v)*(c1-u))/math.hypot(c1-u,d-v)
    def probe(step,read_center,shot):
        for px,lock in [(6,False),(4,True),(7,True),(9,False)]:
            p.mouse.move(*step(px))
            yes=read_center()
            assert yes==lock,(px,yes,readout())
        print(shot,'6 off / 4 on / 7 held / 9 off')
    for i in range(2):
        c.scroll_into_view_if_needed()
        if i:
            oldscale=scale()
            p.mouse.move(*side(418,278));p.mouse.wheel(0,-260)
            for _ in range(10):
                tick(p)
                if scale()>oldscale*1.15:break
            assert scale()>oldscale*1.15
        sx=scale()
        print('scale 3D',sx)
        grab(p,side(618,378),side(510,333))
        def locked():
            msg=readout();print('3D',msg,flush=True)
            return '418 ×' in msg
        probe(lambda px:side(418+px/sx,333),locked,'3D')
        p.mouse.move(*side(421,281))
        msg=readout();print('competing rim',msg)
        assert '418 × 279.3' in msg
        p.mouse.move(*side(421,278));assert '418 × 279.3' in readout()
        c.screenshot(path=out/('side'+str(i)+'.png'))
        p.keyboard.down('Control');assert 'Ctrl' in readout()
        p.keyboard.up('Control');assert '418 × 278' in readout()
        if i==0:
            c.evaluate("c=>c.releasePointerCapture(1)")
            p.mouse.move(*side(420,275));p.mouse.up();tick(p)
            assert read(p)==before
        else:
            p.mouse.up();tick(p)
    actual=download(p)
    expected=copy.deepcopy(before);expected['params'].update(px=418,py=278)
    assert json.loads(actual)==expected
    (out/'right3D.json').write_bytes(actual)
    p.click('#back22');tick(p)
    assert read(p)==before
    s=sheet(p)
    scales=[]
    for width in [1320,455]:
        p.set_viewport_size(dict(width=width,height=880));tick(p);s.scroll_into_view_if_needed()
        sx=s.evaluate('el=>el.getScreenCTM().a')
        print('scale 2D',sx);scales.append(sx)
        grab(p,at(s,600,360),at(s,510,315))
        def ghost():
            tick(p)
            return s.evaluate("""s=>{
               const a=s.querySelector('[data-preview34]').transform.baseVal.getItem(0).matrix;
               return [a.e,a.f]
            }""")
        probe(lambda px:at(s,400+px/sx,315),lambda:abs(ghost()[0]-400)<.01,'2D')
        p.mouse.move(*at(s,403,260));assert ghost()==[400,260]
        msg=p.locator('#move34 [role=status]').inner_text()
        print(msg,flush=True)
        assert 'Blank X 400 · Y 260' in msg and 'Box X 418 · Y 278' in msg
        if width==1320:
            p.locator('#move34').screenshot(path=out/'right.png')
            p.keyboard.press('Escape');p.mouse.up();tick(p)
            assert read(p)==before
        else:
            p.mouse.up();tick(p)
    assert abs(scales[0]-scales[1])>.04
    assert download(p)==actual
    p.set_viewport_size(ed.VIEW);tick(p)
    svg=stock.save(p,'svg')
    v,=ET.fromstring(svg).findall('.//*[@data-pipe-stock29="1"]')
    assert [float(v.get(a)) for a in ['cx','cy','rx']]==[400,260,38]
    (out/'right.svg').write_bytes(svg)
    (out/'right.csv').write_bytes(download(p,'csv'))
    p.click('#back22');tick(p);assert read(p)==before
    p.click('#next22');tick(p);assert read(p)==expected
    print('PASS right, same project in both views, history, SVG, CSV')
def lifecycle(p):
    c=start_page(p,old('panel-shell-r29.json'))
    before=read(p)
    label=p.locator('#precision40')
    expect(label).to_have_text('Точная установка')
    label.focus();p.keyboard.press('Enter')
    expect(p.locator('#centerX')).to_be_visible()
    p.locator('#centerX').focus();p.keyboard.press('Enter');tick(p)
    atcenter=read(p)
    assert axis(atcenter)==(255,195)
    c.scroll_into_view_if_needed()
    grab(p,pt(c,255,195),pt(c,200,180))
    p.keyboard.press('Control+z');tick(p);p.mouse.up();tick(p)
    assert read(p)==before
    assert not c.evaluate('c=>c.hasPointerCapture(1)')
    p.keyboard.press('Control+Shift+z');tick(p)
    assert read(p)==atcenter
    p.click('#back22');tick(p)
    p.select_option('#irisLang29Menu','en');tick(p)
    expect(label).to_have_text('Precise placement')
    label.focus();p.keyboard.press('Enter');tick(p)
    if not p.locator('#centerX').is_visible():p.keyboard.press('Enter')
    p.locator('#precision40').locator('..').screenshot(path=out/'menu.png')
    s=sheet(p)
    grab(p,at(s,212,195),at(s,255,193))
    p.locator('#modelTab').evaluate('e=>e.click()')
    tick(p);p.mouse.up();tick(p)
    assert read(p)==before
    c.scroll_into_view_if_needed()
    grab(p,pt(c,212,195),pt(c,250,201))
    p.set_viewport_size(dict(width=1060,height=812));tick(p);p.mouse.up();tick(p)
    assert read(p)==before
    c.scroll_into_view_if_needed()
    grab(p,pt(c,212,195),pt(c,255,195))
    p.evaluate("window.dispatchEvent(new Event('blur'))")
    p.mouse.up();tick(p)
    assert read(p)==before
    c.scroll_into_view_if_needed()
    grab(p,pt(c,212,195),pt(c,254,195))
    p.mouse.up();tick(p)
    assert read(p)==atcenter
    print('PASS exact keyboard, project undo during drag, sheet switch, resize, blur, fresh gesture')

with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for key in sys.argv[3:] or ['after','right','lifecycle']:
        name='Full' if key=='right' else 'Car'
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:
            if key=='lifecycle':lifecycle(p)
            elif key=='right':right(p)
            else:regress(p,key=='before')
    br.close()
