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
    side,vertical=key=='Side',key=='Home'
    full,port,edge=key=='Full',key=='Port',key=='Edge'
    pair=key=='Pair'
    off=18 if side else 0
    values=[1030,370,150,550,810] if full else [640,355,160] if vertical else [650,330,150]
    after=[1020,360,140,580,800] if full else [640,400,160]
    if pair:
        values=[510,165]
        after=[(80+380/3)+(160+380/3),80+380/3]
    if edge:values=[400,240,82]
    q=src['params']
    def placement(i,x):
        u,v=(180,x) if vertical else (x,180)
        if edge:v=[90,300,90][i]
        return dict(x=u+off,y=v+off,**({'driverWall29':'left'} if side else {}))
    first,second,*more=[placement(i,x) for i,x in enumerate(values)]
    q.update(project='R37 '+key,w=700 if pair else 1160 if full else 550 if vertical else 482 if edge else 800,h=800 if vertical else 410,
             d=836 if side else 410,vent=vertical or port,px=490 if port else 425,py=180 if port else 300,diam=160,
             sd=115,depth=88,driverDepth=88,cut=126,disp=1.2,twin21=dict(**second,wire='series' if pair else 'parallel',more=more),**first)
    ui.opening(p,src)
    if full:p.select_option('#irisLang29Menu','en')
    p.click('#go20_finish')
    p.click('button[data-do="draw"]:visible')
    ui.tick(p)
    def save(suffix):
        data=download(p)
        (out/(key+suffix+'.json')).write_bytes(data)
        return json.loads(data)
    old=save('-before')
    assert [(d['x'],d['y']) for d in heads(old)]==[(placement(i,x)['x'],placement(i,x)['y']) for i,x in enumerate(values)]
    def sol(d):
        return p.evaluate("""q=>{const r=simulate(ProjectInputs2.prepare(q,{}));return [r.net,r.fb||r.fc,r.rows.length]}""",d['params'])
    oldsol=sol(old)
    if vertical:p.set_viewport_size(dict(width=393,height=880))
    btn=p.locator('#distribute37')
    dialog=p.locator('#row37')
    anchor,axis=p.locator('#anchor37'),p.locator('#axis37')
    ok=dialog.locator('button').last
    status=dialog.locator('[role=status]')
    btn.click()
    expect(dialog).to_be_visible()
    print(key,status.inner_text(),flush=True)
    if edge or port:
        expect(ok).to_be_disabled()
        assert ('отступ' if edge else 'порт') in status.inner_text().lower()
        dialog.screenshot(path=out/(key+'-reject.png'))
        dialog.locator('button').first.click()
        assert json.loads(download(p))==old
        print('PASS',key,'refused',flush=True)
        return
    expect(ok).to_be_enabled()
    assert ('126,67' if pair else '60' if full else '80') in status.inner_text()
    if key=='Car':
        anchor.select_option('3')
        expect(ok).to_be_disabled()
        assert '150' in status.inner_text() and '160' in status.inner_text()
        dialog.screenshot(path=out/'anchor-refused.png')
        p.keyboard.press('Escape')
        expect(dialog).not_to_be_visible()
        assert json.loads(download(p))==old
        btn.click()
        axis.select_option('y')
        expect(ok).to_be_disabled()
        axis.select_option('x')
    if vertical:anchor.select_option('3')
    p.keyboard.down('Control')
    expect(ok).to_be_enabled()
    p.keyboard.up('Control')
    dialog.screenshot(path=out/(key+'-group.png'))
    ok.click()
    ui.tick(p)
    if vertical:p.set_viewport_size(ed.VIEW)
    d=save('')
    expected=copy.deepcopy(old)
    for i,(h,x) in enumerate(zip(heads(expected),after)):h.update(placement(i,x))
    assert d==expected,[(h['x'],h['y']) for h in heads(d)]
    assert sol(d)==oldsol and oldsol[-1]==513
    csv=download(p,'csv')
    assert len(csv.splitlines())==514
    (out/(key+'.csv')).write_bytes(csv)
    data=stock.save(p,'svg')
    (out/(key+'.svg')).write_bytes(data)
    tree=ET.fromstring(data)
    assert len(tree.findall('.//*[@data-head-stock29]'))==len(values)
    for j,u in enumerate(after,1):
        hole,=tree.findall('.//*[@data-head-stock29="'+str(j)+'"]')
        assert [float(hole.get(k)) for k in ('cx','cy','r')]==([180,u,63] if vertical else [u,180,63])
    btn.click()
    expect(ok).to_be_disabled()
    dialog.locator('button').first.click()
    p.click('#back22');ui.tick(p);assert json.loads(download(p))==old
    p.click('#next22');ui.tick(p);assert json.loads(download(p))==d
    canvas=p.locator('#model3d')
    elbow.watch(canvas)
    p.evaluate("""()=>{
      const build=RISSceneSolids.assembly;
      window.centres37=[];
      RISSceneSolids.assembly=function(q,m,g,P,...rest){
        if(g.canvas.id==='model3d')centres37.push(P(q.x,q.y,0));
        return build.call(this,q,m,g,P,...rest)
      }
    }""")
    p.click('#go20_box')
    ui.tick(p)
    coords=[[0,h['y'],h['x']] if side else [h['x'],h['y'],0] for h in heads(d)]
    err=canvas.evaluate("""(c,pts)=>Math.max(...pts.map((p,i)=>{
        const target=c.testProjection.project(...p),actual=centres37.slice(-pts.length)[i];
        return Math.hypot(target[0]-actual[0],target[1]-actual[1])
    }))""",coords)
    assert err<1e-5,err
    canvas.screenshot(path=out/(key+'-3d.png'))
    if full:p.select_option('#irisLang29Menu','ru')
    ui.opening(p,d)
    assert json.loads(download(p))==d and download(p,'csv')==csv
    print('PASS',key,after,'3D px',err,'SVG, history, reopen, net, Hz, rows',oldsol,flush=True)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for key in sys.argv[3:] or ['Car','Home','Full','Side','Edge','Port','Pair']:
        name=key if key in ('Full','Home') else 'Car'
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as page:
            case(page,key)
    br.close()
