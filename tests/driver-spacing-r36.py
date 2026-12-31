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
import copy
def heads(d):
    q=d['params']
    t=q['twin21']
    return [q,t,*t.get('more',[])]
def case(p,key):
    ed.desk(p)
    src=json.loads(Path(__file__).with_name('panel-shell-r29.json').read_bytes())
    five,vertical,side=key=='Full',key=='Home',key=='Side'
    wall='left' if side else 'front'
    off=18 if side else 0
    points=[1030,370,150,550,810] if five else [640,355,160] if vertical else [650,330,150]
    index=3 if five else 1
    pos=lambda u:(180,u) if vertical else (u,180)
    def placement(u):
        a,b=pos(u)
        return dict(x=a+off,y=b+off,**({'driverWall29':wall} if side else {}))
    q=src['params']
    q.update(project='R36 '+key,w=1240 if five else 550 if vertical else 800,h=800 if vertical else 410,
             d=836 if side else 410,vent=vertical,px=425,py=300,diam=160,sd=115,depth=88,
             driverDepth=88,cut=126,disp=1.2,twin21=dict(**placement(points[1]),wire='parallel',
             more=list(map(placement,points[2:]))),**placement(points[0]))
    ui.opening(p,src)
    canvas=p.locator('#model3d')
    elbow.watch(canvas)
    p.click('#go20_box')
    if five:p.select_option('#irisLang29Menu','en')
    ui.tick(p)
    base=download(p)
    (out/(key+'-before.json')).write_bytes(base)
    old=json.loads(base)
    assert [(h['x']-off,h['y']-off) for h in heads(old)]==list(map(pos,points))
    target=590 if five else 400
    def draw():
        p.click('#go20_finish')
        p.click('button[data-do="draw"]:visible')
        ui.tick(p)
    if five:
        canvas.scroll_into_view_if_needed()
        p.evaluate("""()=>{
          window.seen36=[];
          const g=document.querySelector('#model3d').getContext('2d'),print=g.fillText;
          g.fillText=function(text,...a){if(/Gaps|Margins|equal spacing|Ctrl/.test(text))seen36.push(text);return print.call(this,text,...a)}
        }""")
        def point(x,y):
            return canvas.evaluate("""(el,[x,y])=>{
              const r=el.getBoundingClientRect(),d=el.testProjection;
              return d.project(x,y,0).map((v,i)=>v*(i?r.height/d.height:r.width/d.width)+(i?r.top:r.left))
            }""",[x,y])
        p.mouse.move(*point(550,180))
        p.mouse.down()
        p.mouse.move(*point(593,182),steps=5)
        ui.tick(p)
        canvas.screenshot(path=out/'Full-3D.png')
        p.keyboard.down('Control');ui.tick(p)
        p.keyboard.up('Control');ui.tick(p)
        msg=p.evaluate('seen36.slice(-7)')
        print('3D',msg,flush=True)
        assert any('Ctrl' in t for t in msg) and 'Gaps 4 × 60' in msg[-1]
        p.mouse.up()
        ui.tick(p)
        draw()
    else:
        draw()
        if vertical:p.set_viewport_size(dict(width=393,height=880))
        card=p.locator('#move34')
        card.scroll_into_view_if_needed()
        svg=card.locator('svg')
        def point(x,y):
            return svg.evaluate('(el,[x,y])=>{const d=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return [d.x,d.y]}',[x,y])
        def guide():
            ui.tick(p)
            text=card.locator('[role=status]').inner_text()
            print(key,text,flush=True)
            return text
        def spans():
            return svg.locator('[data-gaps36] path[stroke-width]').evaluate_all(
                "paths=>paths.filter(e=>e.getAttribute('stroke')!=='white').map(e=>e.getAttribute('d').split('M')[1])")
        if key=='Car':
            p.keyboard.down('Control')
            p.mouse.move(*point(330,180));p.mouse.down()
            p.mouse.move(*point(220,180))
            assert not spans() and 'пересек' in guide().lower()
            p.mouse.up();p.keyboard.up('Control')
            assert json.loads(download(p))==old
        p.mouse.move(*point(*pos(points[index])))
        p.mouse.down()
        p.mouse.move(*point(*((183,403) if vertical else (403,183))),steps=4)
        message=guide()
        if vertical:
            assert 'Все 4 × 80' in message
            assert spans()==['180 0L180 80','180 240L180 320','180 480L180 560','180 720L180 800'],spans()
        else:
            assert 'Просветы 2 × 90' in message and 'Поля 2 × 70' in message
            assert spans()==['230 180L320 180','480 180L570 180','0 180L70 180','730 180L800 180'],spans()
        card.screenshot(path=out/(key+'-guides.png'))
        p.keyboard.down('Control')
        assert 'Ctrl' in guide() and not spans()
        p.keyboard.up('Control')
        assert message==guide()
        p.mouse.up()
        ui.tick(p)
        assert not spans()
        if vertical:p.set_viewport_size(ed.VIEW)
    raw=download(p);d=json.loads(raw)
    (out/(key+'.json')).write_bytes(raw)
    expected=copy.deepcopy(old)
    heads(expected)[index].update(placement(target))
    assert d==expected,[(h['x'],h['y']) for h in heads(d)]
    data=stock.save(p,'svg')
    (out/(key+'.svg')).write_bytes(data)
    tree=ET.fromstring(data)
    assert len(tree.findall('.//*[@data-head-stock29]'))==len(points)
    points[index]=target
    for j,u in enumerate(points,1):
        hole,=tree.findall('.//*[@data-head-stock29="'+str(j)+'"]')
        assert [float(hole.get(k)) for k in ('cx','cy','r')]==[*pos(u),63]
    p.click('#back22');ui.tick(p);assert json.loads(download(p))==old
    p.click('#next22');ui.tick(p);assert json.loads(download(p))==d
    if five:p.select_option('#irisLang29Menu','ru')
    ui.opening(p,d);assert json.loads(download(p))==d
    print('PASS',key,points,'SVG, undo, redo, reopen',flush=True)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for key in sys.argv[3:] or ['Car','Home','Full','Side']:
        name='Car' if key=='Side' else key
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as page:
            case(page,key)
    br.close()
