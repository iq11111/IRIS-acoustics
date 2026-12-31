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
def pipes(d):
    q=d['params']
    return [q,*q.get('ports20',[])]
def run(p,key):
    p.on('pageerror',lambda err:print('PAGE',err))
    p.set_default_timeout(16000)
    ed.desk(p)
    src=json.loads(Path(__file__).with_name('panel-shell-r29.json').read_bytes())
    three=key.startswith('Three')
    side=key.startswith('Side')
    pair=key.startswith('Two') or side
    model=key.endswith('3D')
    en=pair and not side
    face='left' if side else 'front'
    off=18 if side else 0
    def pipe(n,x,y,pd):
        return dict(px=x+off,py=y+off,pd=pd,pl=170+10*n,tubeId28=n,portWall26=face)
    items=[pipe(1,150,360,70),pipe(3,650,360,100),pipe(2,480,315,80)] if three else (
        [pipe(1,200,360,70),pipe(2,670,310,70)] if pair else [pipe(1,635,345,70)])
    goal=[391.15,360] if three else [600,360] if pair else [400,260]
    src['params'].update(project='R38 '+key,w=800,h=556 if side else 520,d=836 if side else 420,t=18,
        vent=True,slot=False,x=145+off,y=140+off,driverWall29=face,depth=88,driverDepth=88,
        diam=160,cut=126,sd=115,disp=1.2,**items[0])
    if len(items)>1:src['params']['ports20']=items[1:]
    ui.opening(p,src)
    canvas=p.locator('#model3d')
    elbow.watch(canvas)
    tube.port(p)
    if en:p.select_option('#irisLang29Menu','en')
    ui.tick(p)
    def save(suffix):
        data=download(p)
        (out/(key+suffix+'.json')).write_bytes(data)
        return json.loads(data)
    old=save('-before')
    assert [v['pd'] for v in pipes(old)]==[v['pd'] for v in items]
    active=items[-1]
    ident=active['tubeId28']
    def draw():
        p.click('#go20_finish');p.click('button[data-do="draw"]:visible');ui.tick(p)
    if model:
        canvas.scroll_into_view_if_needed()
        canvas.evaluate("""el=>{
           window.words38=[];
           const c=el.getContext('2d'),f=c.fillText;
           c.fillText=function(text,...a){if(/№|Ctrl|mm|мм/.test(text))words38.push(text);return f.call(this,text,...a)}
        }""")
        def point(x,y):
            return canvas.evaluate("""(el,[x,y])=>{
                const r=el.getBoundingClientRect(),d=el.testProjection
                return d.project(x,y,0).map((v,i)=>v*(i?r.height/d.height:r.width/d.width)+(i?r.top:r.left))
            }""",[x,y])
        def status():
            ui.tick(p)
            return ' '.join(p.evaluate('words38.slice(-2)'))
        shot=canvas
    else:
        draw()
        if side:p.set_viewport_size(dict(width=393,height=875))
        card=p.locator('#move34')
        card.scroll_into_view_if_needed()
        svg=card.locator('svg')
        print(key,card.inner_text()[:280],flush=True)
        assert svg.locator('[data-tube38]').count()==len(items)
        def point(x,y):
            return svg.evaluate('(el,[x,y])=>{const d=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return [d.x,d.y]}',[x,y])
        def status():
            ui.tick(p)
            return card.locator('[role=status]').inner_text()
        shot=card
    def start(x,y):
        p.mouse.move(*point(active['px']-off,active['py']-off))
        p.mouse.down()
        # Approach the 391.15 mm gap from the left. From the right the
        # retained 400 mm centre at this zoom can still be within 8 px.
        if three and x>390 and x<395:p.mouse.move(*point(320,350))
        p.mouse.move(*point(x,y),steps=4)
        msg=status();print(key,msg,flush=True)
        return msg
    if not side:
        p.keyboard.down('Control')
        msg=start(150,360) if pair or three else start(155,145)
        assert ('Blocked' in msg or 'Конфликт' in msg or 'пересеч' in msg or 'Check' in msg or 'пересек' in msg),msg
        shot.screenshot(path=out/(key+'-blocked.png'))
        p.mouse.up();p.keyboard.up('Control');ui.tick(p)
        assert json.loads(download(p))==old
    if model:
        start(555,275)
        p.keyboard.press('Escape');p.mouse.up();ui.tick(p)
        assert json.loads(download(p))==old
    x,y=goal
    # At y=262 the projected driver rim y=261.3 beats the panel centre y=260.
    # Verify both targets with distinct probes and release Ctrl in place.
    if not pair and not three:
        assert '261,3' in start(403,262)
        p.keyboard.press('Escape');p.mouse.up();ui.tick(p)
        assert json.loads(download(p))==old
    before=start(x+3,y+(2 if pair or three else -2))
    assert ('№'+str(ident)) in before
    if pair or three:assert ('equal' in before or 'равные' in before),before
    shot.screenshot(path=out/(key+'-snap.png'))
    p.keyboard.down('Control')
    free=status()
    print('ctrl',free,flush=True)
    assert 'Ctrl' in free and before!=free
    p.keyboard.up('Control')
    assert status()==before
    p.mouse.up();ui.tick(p)
    if side:p.set_viewport_size(ed.VIEW)
    after=save('')
    expected=copy.deepcopy(old)
    actual=pipes(after)[-1]
    for k,v in [('px',x+off),('py',y+off)]:
        assert abs(actual[k]-v)<1e-7,(actual[k],v)
        pipes(expected)[-1][k]=actual[k]
    assert after==expected,[(k,expected['params'].get(k),v) for k,v in after['params'].items() if v!=expected['params'].get(k)]
    if model:draw()
    svg=stock.save(p,'svg')
    (out/(key+'.svg')).write_bytes(svg)
    tree=ET.fromstring(svg)
    assert len(tree.findall('.//*[@data-pipe-stock29]'))==len(items)
    for a in pipes(after):
        v,=tree.findall('.//*[@data-pipe-stock29="'+str(a.get('tubeId28',1))+'"]')
        for k,dim in [('cx',a['px']-off),('cy',a['py']-off),('rx',a['pd']/2+3),('ry',a['pd']/2+3)]:
            assert abs(float(v.get(k))-dim)<1e-7
    csv=download(p,'csv')
    assert len(csv.splitlines())==514
    (out/(key+'.csv')).write_bytes(csv)
    p.click('#back22');ui.tick(p);assert json.loads(download(p))==old
    p.click('#next22');ui.tick(p);assert json.loads(download(p))==after
    p.click('#go20_box');ui.tick(p)
    error=canvas.evaluate("""(el,items)=>{
       const d=el.testProjection;
       return Math.max(...items.map(t=>{
         const m=items.length>1?d.tubes28.find(v=>v.id===t.tubeId28):d;
         return Math.max(...[0,t.pl].map(z=>{
            const a=t.portWall26==='left'?d.project(z,t.py,t.px):d.project(t.px,t.py,z),b=z?m.inner:m.outer;
            return Math.hypot(a[0]-b[0],a[1]-b[1])
         }))
       }))
    }""",pipes(after))
    assert error<1e-5,error
    if en:p.select_option('#irisLang29Menu','ru')
    tube.port(p)
    if len(items)>1:
        p.click('[data-pipe28="'+str(ident)+'"]')
        ui.tick(p)
    fields=[p.locator('#v_'+k).input_value() for k in ('px','py','pd','pl')]
    print('active fields',fields,flush=True)
    assert all(abs(float(f)-actual[k])<.00501 for f,k in zip(fields,('px','py','pd','pl')))
    ui.opening(p,after)
    assert json.loads(download(p))==after and download(p,'csv')==csv
    if key=='One3D':
        tube.port(p)
        p.click('#cross38')
        expect(p.locator('#cross38')).to_have_attribute('aria-pressed','true')
        canvas.scroll_into_view_if_needed()
        p.mouse.move(*point(400,260));p.mouse.down()
        dest=canvas.evaluate("""el=>{
          const r=el.getBoundingClientRect(),d=el.testProjection;
          return d.project(800,245,200).map((v,i)=>v*(i?r.height/d.height:r.width/d.width)+(i?r.top:r.left))
        }""")
        p.mouse.move(*dest,steps=10);p.mouse.up();ui.tick(p)
        switched=save('-cross')
        assert switched['params']['portWall26']=='right',switched['params'].get('portWall26')
    print('PASS',key,ident,x,y,'mm, 3D px',error,'SVG, CSV, Undo/Redo and reopen',flush=True)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for key in sys.argv[3:] or ['One3D','Two3D','Three3D','One','Two','Three','Side']:
        name='Full' if key.startswith('Two') else 'Home' if key=='Side' else 'Car'
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:run(p,key)
    br.close()
