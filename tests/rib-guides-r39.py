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
def verify(p,doc):
    q=doc['params']
    data=p.evaluate("""q=>{
      const g=portGeometry(q),m=Mesh13.build(q),r=simulate(q);
      return {areas:g.areas,len:g.leff,net:r.net,fb:r.fb,air:g.airMm3,solid:g.ribsMm3,
        stock:m.plates.filter(a=>a.role==='fin')}
    }""",q)
    hor=q['ribDir']=='h'
    positions=[q['ribX'],q['ribX2']][:q['ribCount']]
    start=95 if hor else 201
    gaps=[]
    for x,board in zip(positions,data['stock']):
        gaps.append(x-9-start)
        start=x+9
        dims=board['o']+[board['w'],board['h'],board['t']]
        expected=([418,x,0] if hor else [x,301,0])+[215,100,18]
        assert max(abs(1000*u-v) for u,v in zip(dims,expected))<1e-7,(dims,expected)
    gaps.append((395 if hor else 501)-start)
    A=[100*g for g in gaps]
    assert len(data['areas'])==len(A) and max(abs(x-y) for x,y in zip(data['areas'],A))<1e-7 and len(positions)==len(data['stock']),data
    net=(614*484*384-336*136*197)/1e6-q['disp']-q['brace']
    le=sum(A)/sum(a/(215+.732*math.sqrt(4*a/math.pi)) for a in A)
    fb=343/(2*math.pi)*math.sqrt(sum(A)/(net*le))
    for k,v in dict(net=net,fb=fb,len=le,air=sum(A)*197,solid=1800*len(positions)*197).items():
        assert abs(data[k]-v)<1e-7,(k,v,data)
    assert abs(float(p.get_attribute('#freq','data-hz'))-fb)<1e-6
    print('CHECK',gaps,'net',net,'Leff',le,'Fb',fb,flush=True)
def run(p,key):
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.set_default_timeout(16000)
    ed.desk(p)
    src=json.loads(Path(__file__).with_name('panel-shell-r29.json').read_bytes())
    one=key=='One'
    hor=key=='Horizontal'
    en=not one
    src['params'].update(project='R39 '+key,w=650,h=520,d=420,t=18,
        vent=True,slot=True,x=150,y=126,depth=88,driverDepth=88,diam=160,cut=126,sd=115,disp=1.2,
        px=468 if hor else 351,py=245 if hor else 351,sw=100 if hor else 300,sh=300 if hor else 100,
        pl=215,rib=True,ribDir='h' if hor else 'v',ribH=100,ribT=18,ribCount=1 if one else 2,
        ribX=185 if hor else 291,ribX2=305 if hor else 411)
    ui.opening(p,src)
    canvas=p.locator('#model3d')
    elbow.watch(canvas)
    p.click("#go20_box")
    p.get_by_role("button", name='Порт',exact=True).first.click()
    if en:p.select_option('#irisLang29Menu','en')
    ui.tick(p)
    print('guide',p.locator('#guides39').inner_text(),errors)
    def save(suffix):
        data=download(p)
        (out/(key+suffix+'.json')).write_bytes(data)
        return json.loads(data)
    old=save('-before')
    base=old['params']
    verify(p,old)
    if not one:p.click('#mirror39')
    if key=='Two':p.locator('.ribBox').screenshot(path=out/'controls.png')
    canvas.scroll_into_view_if_needed()
    canvas.evaluate("""el=>{
        window.words39=[];
        const c=el.getContext('2d'),f=c.fillText;
        c.fillText=function(text,...a){if(/Ctrl|mm|мм|Check/.test(text))words39.push(text);return f.call(this,text,...a)}
    }""")
    def point(z):
        return canvas.evaluate("""(el,[x,y])=>{
             const r=el.getBoundingClientRect(),d=el.testProjection
             return d.project(x,y,0).map((v,i)=>v*(i?r.height/d.height:r.width/d.width)+(i?r.top:r.left))
        }""",[458,z] if hor else [z,341])
    def status():
        ui.tick(p)
        msg=' '.join(p.evaluate('words39.slice(-2)'))
        print(key,msg,errors,flush=True)
        return msg
    def start(v,dest):
        p.mouse.move(*point(v));p.mouse.down()
        p.mouse.move(*point(dest),steps=4)
        return status()
    k='ribX2' if hor else 'ribX'
    u=base[k]
    mid=245 if hor else 351
    msg=start(u,mid-153 if one else mid+5)
    assert '0.1' in msg or '0,1' in msg,msg
    canvas.screenshot(path=out/(key+'-blocked.png'))
    p.mouse.up();ui.tick(p)
    assert json.loads(download(p))==old
    if not one:
        p.keyboard.down('Control')
        msg=start(u,mid+(50 if hor else -50))
        assert '91 / 82 / 91' in msg
        canvas.screenshot(path=out/(key+'-linked.png'))
        p.keyboard.press('Escape');p.mouse.up();p.keyboard.up('Control');ui.tick(p)
        assert json.loads(download(p))==old
    msg=start(u,mid+3 if one else mid+(51 if hor else -51))
    canvas.screenshot(path=out/(key+'-snap.png'))
    assert ('141 / 141' if one else '88 / 88 / 88') in msg
    p.keyboard.down('Control')
    assert 'Ctrl' in status()
    p.keyboard.up('Control')
    assert status()==msg
    p.mouse.up();ui.tick(p)
    after=save('')
    expected=copy.deepcopy(old)
    expected['params']['ribX']=mid if one else mid-53
    if not one:expected['params']['ribX2']=mid+53
    assert expected==after
    verify(p,after)
    def projection():
        return canvas.evaluate("""(el,q)=>{
          const d=el.testProjection;
          return d.ribs.map(([x,y],i)=>{
            const a=i?q.ribX2:q.ribX,b=q.ribDir==='h'?d.project(q.px,a,0):d.project(a,q.py,0);
            return Math.hypot(x-b[0],y-b[1])
          })
        }""",after['params'])
    error=projection()
    assert len(error)==base['ribCount'] and max(error)<1e-6,error
    canvas.screenshot(path=out/(key+'-after.png'))
    p.click('#go20_finish');p.click('button[data-do="draw"]:visible');ui.tick(p)
    svg=stock.save(p,'svg')
    (out/(key+'.svg')).write_bytes(svg)
    tree=ET.fromstring(svg)
    rects=[[float(r.get(k)) for k in ('x','y','width','height')] for r in tree.findall('.//{*}rect') if all(r.get(k) is not None and r.get(k).replace('.','').replace('-','').isdigit() for k in ('x','y','width','height'))]
    q=after['params']
    for v in [q['ribX'],q['ribX2']][:base['ribCount']]:
        assert ([418,v-9,100,18] if hor else [v-9,301,18,100]) in rects
    csv=download(p,'csv')
    assert len(csv.splitlines())==514
    (out/(key+'.csv')).write_bytes(csv)
    p.click('#back22');ui.tick(p);assert json.loads(download(p))==old
    p.click('#next22');ui.tick(p);assert json.loads(download(p))==after
    if en:p.select_option('#irisLang29Menu','ru')
    ui.opening(p,after)
    assert json.loads(download(p))==after
    if key=='Two':
        p.click('#go20_box')
        if not p.locator('#mirror39').is_visible():p.get_by_role("button", name='Порт',exact=True).first.click()
        assert p.locator('#mirror39').get_attribute('aria-pressed')=='false', 'Reopen must reset pair mode'
        p.click('#magnet')
        canvas.scroll_into_view_if_needed()
        msg=start(404,414)
        p.mouse.up();ui.tick(p)
        free=save('-individual')
        # Free mouse coordinates carry CSS subpixel error. Check the saved value exactly in the model.
        assert abs(free['params']['ribX2']-414)<.001
        expected['params']['ribX2']=free['params']['ribX2']
        assert free==expected
        verify(p,free)
    assert not errors,errors
    print('PASS',key,'3D',error,'SVG JSON CSV Undo Redo reopen')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for key in sys.argv[3:] or ['One','Two','Horizontal']:
        name='Full' if key.startswith('Two') else 'Home' if key=='Horizontal' else 'Car'
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:run(p,key)
    br.close()
