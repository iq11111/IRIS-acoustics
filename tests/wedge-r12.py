"""D28-88/87. Run against a local Car HTML, not the public site."""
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
def fixture(base,second=False):
    obj=json.loads(base)
    q=obj['params']
    w,h,d,a,D=(925,451,496,80,455.61883167316364) if second else (680,430,472.61818734563565,65.6,428.6620904485418)
    shape=dict(kind='wedge',w=w-36,h=h-36,d=D,a=a,n=8,vent=True,headFacet='top',portFacet='top',
               grid=0,plane=2,slice=50,sx=50,sy=43,sz=50,px=50,py=75,pz=50)
    q.update(w=w,h=h,d=d,t=18,x=166 if second else 145,y=190 if second else 156,
             diam=254,cut=0,disp=0,depth=130,driverDepth=130,dims=None,shape29=shape,
             twin21=None if second else dict(x=543,y=156,wire='parallel'),
             px=480 if second else 340,py=190 if second else 156,pd=90 if second else 110,pl=260,
             vent=True,slot=False,bend=False,sd=339.8,project='R12 synthetic '+('87' if second else '88'))
    return obj

def capture(p,s):
    p.wait_for_timeout(480)
    p.screenshot(path=str(out/(s+'.png')))

def run(p):
    p.set_default_timeout(8000)
    for k in ('iwProject','iwClose','go20_box','vented'):p.click('#'+k)
    base=download(p)
    if '--rect' in sys.argv:
        for twin in (False,True):
            obj=fixture(base)
            q=obj['params']
            q.update(shape29=None,cut=220)
            if not twin:q['twin21']=None
            ui.opening(p,obj)
            p.click('#go20_box')
            saved=params(download(p))
            assert not saved.get('shape29') and bool(saved.get('twin21'))==twin
            if not twin:
                browser.check_drawings(p)
                continue
            p.click('#go20_finish')
            p.click('button[data-do=draw]:visible')
            p.fill('#sheet20_kerf','4')
            p.click('#stock20 button[type=submit]')
            expect(p.locator('#map20 .cuts20warn')).to_have_count(0)
            centres=p.locator('#map20 [data-head-stock29]').evaluate_all('es=>es.map(e=>[e.cx.baseVal.value,e.cy.baseVal.value,e.r.baseVal.value])')
            assert centres==[[145,156,110],[543,156,110]],centres
            # Paired baffle has a local origin and may be rotated. Compare in stock mm.
            boxes=p.locator('#map20 .page20 svg g > rect').evaluate_all(r"""es=>es.map(e=>{
              // Read the actual SVG text. Chromium SVGMatrix translations are float32.
              const shift=(x,y)=>{
              for(let g=e;g!==e.ownerSVGElement;g=g.parentElement){
                const t=g.getAttribute('transform')
                if(!t)continue
                const v=t.match(/^translate\(([0-9.]+) ([0-9.]+)\)(?: translate\(([0-9.]+) 0\) rotate\(90\))?$/)
                if(!v)throw Error(t)
                if(v[3])[x,y]=[+v[3]-y,x]
                x+=+v[1];y+=+v[2]
              }
              return {x,y}}
              const [x,y,w,h]=['x','y','width','height'].map(k=>+e.getAttribute(k))
              const a=shift(x,y),b=shift(x+w,y+h)
              return [Math.min(a.x,b.x),Math.min(a.y,b.y),Math.max(a.x,b.x),Math.max(a.y,b.y)]
            })""")
            assert len(boxes)==6,boxes
            for i,(x,y,u,v) in enumerate(boxes):
                assert u>x and v>y and x>=-1e-6 and y>=-1e-6 and u<=2440.000001 and v<=1220.000001
                for X,Y,U,V in boxes[:i]:
                    assert max(X-u,x-U,Y-v,y-V)>=4-1e-6,boxes
            print('Twin rectangle, 4 mm kerf and local drill centres OK',centres)
        return
    p.evaluate('''()=>{
      const c=document.querySelector('#model3d'), project=c.risProject;
      c.risProject=d=>{window.wedge=d?.wedgeLabels||[];project(d)}
    }''')
    for second in (False,True):
        obj=fixture(base,second)
        name='87' if second else '88'
        (out/(name+'.json')).write_text(json.dumps(obj,indent=2,ensure_ascii=False))
        ui.opening(p,obj)
        p.click('#go20_box')
        p.click('#resetCam')
        capture(p,name+'-3d')
        q=params(download(p))
        if not old:
            labels=p.evaluate('window.wedge.map(a=>a.mm)')
            for size in [q['d'],396.9715214050136 if second else 311.68494770312725]:
                assert any(abs(size-x)<1e-7 for x in labels),labels
            overlap=p.evaluate("""()=>{
                const b=document.querySelector('#model3d').getBoundingClientRect();
                return window.wedge.some(a=>[...document.querySelectorAll('#model3dMarks .markerChip15')].some(c=>{
                  const r=c.getBoundingClientRect(),x=b.left+a.x,y=b.top+a.y;
                  return r.left<x+a.rx&&r.right>x-a.rx&&r.top<y+a.ry&&r.bottom>y-a.ry
                }))
            }""")
            assert not overlap
        print(name,p.inner_text('#keyNow'),p.evaluate("""q=>{
          const a=irisShape29,b=a.calc(q),g=a.cutGeometry29(q,b.sec)
          return [b.L,b.sec.outer,a.fit(q),a.cuttingError(q),[...g.faces.values()].flatMap(x=>x.holes)]
        }""",q))
        (out/(name+'.csv')).write_bytes(download(p,'csv'))
        p.click('#go20_finish')
        p.click('button[data-do="draw"]:visible')
        capture(p,name+'-a4')
        print('warn',p.locator('#map20 .cuts20warn').all_inner_texts())
        p.locator('#sheet20_w').scroll_into_view_if_needed()
        capture(p,name+'-stock')
        p.click('button[data-do="svg"]:visible')
        print('can export',p.locator('#d21choices').is_visible(),p.inner_text('#toast'))
        assert p.locator('#d21choices').is_visible()==(old and second)
        if not old:
            expect(p.locator('#map20')).to_contain_text('диаметр выреза')
            expect(p.locator('#sheets22')).to_contain_text('396,97' if second else '311,68')
            if not second:expect(p.locator('#sheets22')).to_contain_text('8,00 мм')
        if old and second:
            with p.expect_download() as file:p.click('#d21choices [data-kind=svg]')
            ET.fromstring(file.value.path().read_bytes())
            print('Original single missing cut exported SVG')
        p.keyboard.press('Escape')
        p.click('#go20_box')
        if old:continue
        if second:
            edit87(p)
        else:
            drill88(p,obj)
def drill88(p,obj):
    p.click('#go20_speaker')
    p.click('#s9_size')
    p.fill('#v_cut','220')
    p.press('#v_cut','Tab')
    ui.tick(p)
    saved=download(p)
    q=params(saved)
    assert (q['cut'],q['x'],q['twin21']['x'])==(220,145,543)
    (out/'88-valid.json').write_bytes(saved)
    p.click('#go20_finish')
    p.click('button[data-do=draw]:visible')
    p.locator('#sheets22 > svg').first.scroll_into_view_if_needed()
    p.evaluate("document.querySelector('#blueprint').scrollTop=0")
    capture(p,'88-valid-a4')
    assert not p.locator('#map20 .cuts20warn').count()
    expect(p.locator('#map20 .page20 svg ellipse')).to_have_count(3)
    # Force 90° by using a sheet too narrow to fit a horizontal lid.
    p.fill('#sheet20_w','540')
    p.click('#stock20 button[type=submit]')
    ui.tick(p)
    assert not p.locator('#map20 .cuts20warn').count()
    group=p.locator('#map20 svg g:has(ellipse)').first
    x,y,w,h=group.locator('rect').first.evaluate('e=>["x","y","width","height"].map(k=>+e.getAttribute(k))')
    assert abs(w-311.68494770312725)<1e-7 and h==644
    drills=group.locator('ellipse').evaluate_all('es=>es.map(e=>["cx","cy","rx","ry"].map(k=>+e.getAttribute(k)))')
    for (cx,cy,rx,ry),u,r in zip(drills,[127,525,322],[110,110,58]):
        assert abs(cx-x-w+156)<1e-7 and cy-y==u and rx==ry==r
    p.locator('#sheet20_w').scroll_into_view_if_needed()
    capture(p,'88-rotated')
    p.click('button[data-do=svg]:visible')
    with p.expect_download() as file:p.click('#d21choices [data-kind=svg]')
    raw=file.value.path().read_bytes()
    ET.fromstring(raw)
    assert b'NaN' not in raw and b'Infinity' not in raw
    (out/'88-valid.svg').write_bytes(raw)
    print('Valid manual cut, rotated stock and exported SVG OK',drills)
    p.click('#go20_box')
    obj['params']['cut']=240
    ui.opening(p,obj)
    p.click('#go20_finish')
    p.click('button[data-do=draw]:visible')
    expect(p.locator('#map20')).to_contain_text('стык')
    p.click('button[data-do=svg]:visible')
    assert not p.locator('#d21choices').is_visible()
    p.click('#go20_box')
    print('Real 1 mm breach blocked')
def edit87(p):
    p.click('#irisLang29')
    ui.tick(p)
    p.click('#go20_finish')
    p.click('button[data-do=draw]:visible')
    expect(p.locator('#map20')).to_contain_text('cutout diameter')
    capture(p,'87-en')
    p.click('#go20_box')
    if p.locator('#box10_size').is_visible():p.click('#box10_size')
    p.fill('#v_d','501')
    p.press('#v_d','Tab')
    ui.tick(p)
    q=params(download(p))
    assert q['d']==501,q['d']
    D=465
    for _ in range(16):
        m=D*.2/415
        D=501-18*(1+math.hypot(1,m)+m)
    depth=501-451*m
    def check():
        ui.tick(p)
        values=p.evaluate('window.wedge.map(a=>a.mm)')
        for v in [501,depth]:assert any(abs(v-x)<1e-7 for x in values),values
    check()
    b=p.locator('#model3d').bounding_box()
    x,y=b['x']+.8*b['width'],b['y']+.56*b['height']
    p.mouse.move(x,y)
    p.mouse.down();p.mouse.move(x-70,y-30,steps=6);p.mouse.up()
    p.mouse.wheel(0,-100)
    capture(p,'87-rotate')
    check()
    print('Edited depth, rotation and zoom OK',depth)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    with local_app(br,site) as p:run(p)
    br.close()
