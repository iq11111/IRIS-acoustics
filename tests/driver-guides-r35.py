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
def setup(p,name):
    ed.desk(p)
    src=json.loads(Path(__file__).with_name('panel-shell-r29.json').read_bytes())
    if name=='Full':src['params'].update(w=850,h=450,twin21=dict(x=625,y=220,wire='parallel'))
    if name=='Home':src['params'].update(vent=True,px=425,py=155)
    ui.opening(p,src)
    elbow.watch(p.locator('#model3d'))
    p.click('#go20_box')
    if name=='Full':p.select_option('#irisLang29Menu','en')
    ui.tick(p)
def sheet(p,name):
    p.click('#go20_finish')
    p.click('button[data-do="draw"]:visible')
    card=p.locator('#move34')
    card.scroll_into_view_if_needed()
    svg=card.locator('svg')
    def pos(x,y):
        return svg.evaluate('(g,[x,y])=>{const a=new DOMPoint(x,y).matrixTransform(g.getScreenCTM());return [a.x,a.y]}',[x,y])
    def grab(x,y):
        p.mouse.move(*pos(x,y));p.mouse.down()
    def check(x,y,n,move=None,shot=None):
        if move:p.mouse.move(*pos(*move))
        ui.tick(p)
        a,b,k=svg.evaluate("""g=>{
          const t=g.querySelector('[data-preview34]').transform.baseVal.getItem(0).matrix;
          return [t.e,t.f,g.querySelector('[data-guide35]').getAttribute('d').split('M').length-1]
        }""")
        msg=card.locator('[role=status]').inner_text()
        print(name,a,b,k,msg,flush=True)
        assert abs(a-x)<.001 and abs(b-y)<.001 and n==k
        if shot:card.screenshot(path=out/(shot+'.png'))
    before=json.loads(download(p))
    if name=='Full':
        grab(625,220)
        check(580,195,1,(580,197),'en-axis')
        check(487,195,2,(490,196),'en-rim')
        p.keyboard.down('Control')
        check(490,196,0)
        p.keyboard.up('Control')
        check(487,195,2)
        check(487,225,2,(489,222),'en-both')
        p.mouse.up()
        after=json.loads(download(p))
        q=after['params']
        assert q['x']==212 and q['y']==195 and q['twin21']==dict(x=487,y=225,wire='parallel')
        return
    if name=='Home':
        p.set_viewport_size(dict(width=393,height=880));ui.tick(p)
        toggle=p.locator('#toggle35')
        toggle.scroll_into_view_if_needed()
        c=p.context.new_cdp_session(p)
        def touch(k,xy=None):
            c.send('Input.dispatchTouchEvent',dict(type='touch'+k,touchPoints=[dict(x=xy[0],y=xy[1])] if xy else []))
        r=toggle.bounding_box()
        touch('Start',(r['x']+30,r['y']+17));touch('End')
        expect(toggle).to_have_attribute('aria-pressed','false')
        touch('Start',pos(212,195));touch('Move',pos(180,198))
        check(180,198,0,shot='off-phone')
        touch('End')
        assert abs(json.loads(download(p))['params']['y']-198)<.001
        expect(toggle).to_have_attribute('aria-pressed','false')
        toggle.click()
        expect(toggle).to_have_attribute('aria-pressed','true')
        grab(180,198)
        check(230,195,1,(230,197))
        p.mouse.up()
        assert json.loads(download(p))['params']['y']==195
        return
    assert 'Ctrl' in p.locator('#magnet').get_attribute('title')
    grab(212,195)
    check(255,170,1,(258,170),'one-axis')
    check(195,195,1,(195,192))
    check(255,195,2,(258,198),'both')
    p.keyboard.down('Control');check(258,198,0)
    p.keyboard.up('Control');check(255,195,2)
    p.keyboard.press('Escape');p.mouse.up()
    assert json.loads(download(p))==before
    grab(212,195)
    check(155.5,234.5,2,(159,232),'edge')
    p.evaluate("window.dispatchEvent(new Event('blur'))")
    p.mouse.up()
    assert json.loads(download(p))==before
    scales=[]
    for width in [1250,455]:
        p.set_viewport_size(dict(width=width,height=880))
        card.scroll_into_view_if_needed()
        scale=svg.evaluate('g=>g.getScreenCTM().a')
        scales.append(scale)
        print('CSS px/mm',scale,flush=True)
        grab(212,195)
        x=lambda z:255+z/scale
        for px,lock in [(6,False),(4,True),(7,True),(9,False)]:
            check(255 if lock else x(px),219,int(lock),(x(px),219))
        svg.evaluate('s=>s.releasePointerCapture(1)')
        p.mouse.move(*pos(198,172));p.mouse.up()
        assert json.loads(download(p))==before
    assert abs(scales[0]-scales[1])>.04
    p.set_viewport_size(ed.VIEW)
    card.scroll_into_view_if_needed()
    p.keyboard.down('Control')
    grab(212,195)
    check(258,198,0,(258,198),'ctrl')
    p.keyboard.up('Control')
    check(255,195,2)
    p.mouse.up()
    after=json.loads(download(p))
    assert [after['params'][k] for k in ['x','y']]==[255,195]
    stockfile=stock.save(p,'svg')
    (out/'center.svg').write_bytes(stockfile)
    hole,=ET.fromstring(stockfile).findall('.//*[@data-head-stock29]')
    assert [float(hole.get(k)) for k in ('cx','cy','r')]==[255,195,115]
    p.click('#back22');assert json.loads(download(p))==before
    p.click('#next22');assert json.loads(download(p))==after
    (out/'center.json').write_text(json.dumps(after,ensure_ascii=False),encoding='utf8')
    ui.opening(p,after)
    assert json.loads(download(p))==after

def model(p):
    c=p.locator('#model3d')
    c.scroll_into_view_if_needed()
    before=json.loads(download(p))
    p.evaluate("""()=>{
      window.labels35=[];
      window.events35=[];
      for(const k of ['pointermove','pointerdown','pointerup'])document.querySelector('#model3d').addEventListener(k,e=>events35.push([k,e.clientX,e.clientY,e.ctrlKey]),true);
      const g=document.querySelector('#model3d').getContext('2d'),old=g.fillText;
      g.fillText=function(t,...args){if(String(t).startsWith('№1 · '))labels35.push(t);return old.call(this,t,...args)}
    }""")
    def point(x,y):
        return c.evaluate("""(el,[x,y])=>{
          const r=el.getBoundingClientRect(),d=el.testProjection;
          return d.project(x,y,0).map((v,i)=>v*(i?r.height/d.height:r.width/d.width)+(i?r.top:r.left))
        }""",[x,y])
    def grab():
        p.mouse.move(*point(212,195));p.mouse.down()
    def label(what,shot=None):
        ui.tick(p)
        msg=p.evaluate('labels35.at(-1)')
        print('3D',msg,flush=True)
        assert msg and what in msg
        if shot:c.screenshot(path=out/(shot+'.png'))
    if before['params'].get('twin21'):
        p.mouse.move(*point(625,220));p.mouse.down()
        p.mouse.move(*point(490,196))
        ui.tick(p)
        c.screenshot(path=out/'3d-pair.png')
        p.mouse.up()
        d=json.loads(download(p))['params']
        assert (d['x'],d['y'])==(212,195) and d['twin21']==dict(x=487,y=195,wire='parallel'),d['twin21']
        return
    grab();p.mouse.move(*point(258,198))
    label('X центр','3d-snap')
    p.keyboard.down('Control');label('Ctrl','3d-free')
    p.keyboard.up('Control');label('Y центр')
    p.keyboard.press('Escape');p.mouse.up()
    assert json.loads(download(p))==before
    scale=c.evaluate('el=>el.testProjection.scale')
    p.mouse.move(*point(212,195));p.mouse.wheel(0,-260)
    p.wait_for_function("s=>document.querySelector('#model3d').testProjection.scale>1.2*s",arg=scale)
    assert c.evaluate('el=>el.testProjection.scale')>1.2*scale
    grab();p.mouse.move(*point(258,198))
    label('X центр','3d-zoom')
    p.keyboard.down('Control');label('Ctrl')
    p.mouse.up();p.keyboard.up('Control')
    after=json.loads(download(p))
    print('Saved after Ctrl',after['params']['x'],after['params']['y'],p.evaluate("events35.slice(-3)"),p.locator('#toast').inner_text(),flush=True)
    assert abs(after['params']['x']-258)<.001 and abs(after['params']['y']-198)<.001
    p.click('#back22');assert json.loads(download(p))==before
    p.click('#next22');assert json.loads(download(p))==after
    p.click('#back22')
    grab();p.mouse.move(*point(80,201))
    label('Конфликт','3d-refuse')
    p.mouse.up()
    assert json.loads(download(p))==before and p.locator('#next22').is_enabled()
    p.click('#magnet')
    expect(p.locator('#magnet')).to_have_attribute('aria-pressed','false')
    grab();p.mouse.move(*point(258,198))
    label('свободно');p.mouse.up()
    q=json.loads(download(p))['params']
    assert abs(q['x']-258)<.001 and abs(q['y']-198)<.001
    p.click('#go20_finish')
    p.click('button[data-do="draw"]:visible')
    expect(p.locator('#toggle35')).to_have_attribute('aria-pressed','false')

with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for k in sys.argv[3:] or ['Car','Full','Home','3D','Pair3D']:
        name='Car' if k=='3D' else 'Full' if k=='Pair3D' else k
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as page:
            setup(page,name)
            if k.endswith('3D'):model(page)
            else:sheet(page,k)
            print('PASS',k,flush=True)
    br.close()
