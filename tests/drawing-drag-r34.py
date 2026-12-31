# SPDX-License-Identifier: AGPL-3.0-only
import importlib,json,sys,os,copy
from pathlib import Path
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright,expect
from browser import download
ed=importlib.import_module('editions-ui')
stock=importlib.import_module('driver-walls')
ui=importlib.import_module('driver-shape')
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
def draw(p):
    p.click('#go20_finish')
    p.click('button[data-do="draw"]:visible')
    ui.tick(p)
def fixture(key):
    doc=json.loads(Path(__file__).with_name('panel-shell-r29.json').read_bytes())
    q=doc['params']
    if key=='brace':q.update(stiffeners=[dict(face='front',x1=392,y1=35,x2=392,y2=295,b=18,h=30)])
    if key=='pair':q.update(w=850,h=450,twin21=dict(x=625,y=220,wire='parallel'))
    if key=='side':q.update(driverWall29='left',d=555)
    if key=='pipe':
        q.update(vent=True,px=425,py=155)
        doc['workspaceR2']=json.loads(Path(__file__).with_name('r2-board.json').read_bytes())['workspaceR2']
    return doc
def gesture(p,n,u,v,mode='mouse',abort=False,shot=None):
    card=p.locator('#move34')
    card.scroll_into_view_if_needed()
    head=card.locator('[data-head34="'+str(n)+'"]')
    a,b=head.evaluate("""(g,a)=>{
      const m=g.ownerSVGElement.getScreenCTM(), t=g.transform.baseVal.getItem(0).matrix;
      return [[t.e,t.f],a].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m).toJSON())
    }""",[u,v])
    if mode!='touch':
        p.mouse.move(a['x'],a['y'])
        p.mouse.down()
        p.mouse.move(b['x'],b['y'],steps=8)
    else:
        c=p.context.new_cdp_session(p)
        def touch(k,xy=None):
            c.send('Input.dispatchTouchEvent',dict(type='touch'+k,touchPoints=[dict(x=xy['x'],y=xy['y'])] if xy else []))
        touch('Start',a)
        touch('Move',b)
    ui.tick(p)
    status=card.locator('[role=status]').inner_text()
    print(status,flush=True)
    if mode!='click':
        assert card.locator('[data-preview34]').is_visible(),status
    if shot:card.screenshot(path=out/(shot+'.png'))
    if mode!='touch':
        if abort:p.keyboard.press('Escape')
        p.mouse.up()
    else:
        touch('Cancel' if abort else 'End')
        c.detach()
    ui.tick(p)
    return status

def sol(p,d):
    return p.evaluate("""q=>{const r=simulate(ProjectInputs2.prepare(q,{}));return [r.net,r.fb||r.fc,r.rows.length]}""",d)
def save(p,name):
    data=download(p)
    (out/(name+'.json')).write_bytes(data)
    csv=download(p,'csv')
    (out/(name+'.csv')).write_bytes(csv)
    assert len(csv.splitlines())==514
    return json.loads(data),csv
def case(name,key):
    tag=name+'-'+key
    with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:
        ed.desk(p)
        ui.opening(p,fixture(key))
        p.click('#go20_box')
        if name=='Full':p.select_option('#irisLang29Menu','en')
        a,old=save(p,tag+'-base')
        q=a['params']
        draw(p)
        card=p.locator('#move34')
        if key=='brace':
            assert q['stiffeners'] and not card.locator('svg').count(),card.inner_text()
            print('Braced box, read only')
            return
        expect(card).to_contain_text('Move driver' if name=='Full' else 'Переместить динамик')
        n=2 if key=='pair' else 1
        x,y={'pipe':(174,168),'pair':(564,281),'side':(318,147),'front':(276,219)}[key]
        off=18 if key=='side' else 0
        mode='touch' if key=='side' else 'mouse'
        if key=='pipe':
            assert len(a['workspaceR2']['slots'])>=2
        if key=='side':
            p.set_viewport_size(dict(width=393,height=880))
            ui.tick(p)
            assert card.evaluate('c=>c.scrollWidth<=c.clientWidth+1')
        if key in ('pipe','side'):
            gesture(p,n,x,y,mode,True)
            assert json.loads(download(p))==a
        if key=='pipe':gesture(p,1,q['x'],q['y'],'click')
        if key!='side':
            # On all three attempts the centre is on the panel. The rim is not clear.
            u,v={'pipe':(332,168),'front':(80,200),'pair':(390,245)}[key]
            status=gesture(p,n,u,v,shot=tag+'-blocked')
            assert 'Отпустите' not in status and 'Release' not in status
            assert json.loads(download(p))==a
        card.screenshot(path=out/(tag+'-before.png'))
        status=gesture(p,n,x,y,mode,shot=tag+'-moving')
        assert 'Отпустите' in status or 'Release' in status
        b,csv=save(p,tag)
        r=b['params']
        after=r['twin21'] if n==2 else r
        assert abs(after['x']-x-off)<.001 and abs(after['y']-y-off)<.001,after
        expected=copy.deepcopy(a)
        d=expected['params']
        if n==2:d=d['twin21']
        d.update(x=after['x'],y=after['y'])
        assert b==expected,[(k,r.get(k),q.get(k)) for k in r if r.get(k)!=q.get(k)][:4]
        assert sol(p,q)==sol(p,r) and sol(p,r)[2]==513
        assert card.locator('[role=status]').inner_text().startswith('№'+str(n)+' ·')
        card.screenshot(path=out/(tag+'-after.png'))
        if key=='side':p.set_viewport_size(ed.VIEW)
        data=stock.save(p,'svg')
        (out/(tag+'.svg')).write_bytes(data)
        tree=ET.fromstring(data)
        assert not tree.findall('.//*[@data-head34]')
        assert len(tree.findall('.//*[@data-head-stock29]'))==n
        part,=tree.findall('.//*[@data-frame-stock="'+q['driverWall29']+'"]')
        mark,=part.findall('.//*[@data-head-stock29="'+str(n)+'"]')
        for k,target in [('cx',x),('cy',y),('r',115)]:
            assert abs(float(mark.get(k))-target)<.001
        if key=='pipe':
            tube,=part.findall('.//*[@data-pipe-stock29]')
            assert [float(tube.get(k)) for k in ('cx','cy','rx')]==[425,155,38]
        if key=='pair':
            fixed,=part.findall('.//*[@data-head-stock29="1"]')
            assert [float(fixed.get(k)) for k in ('cx','cy')]==[212,195]
        p.click('#back22')
        ui.tick(p)
        assert json.loads(download(p))==a
        if key=='pipe':
            gesture(p,n,332,168)
            assert p.locator('#next22').is_enabled()
        p.click('#next22')
        ui.tick(p)
        assert json.loads(download(p))==b
        import elbow
        canvas=p.locator('#model3d')
        elbow.watch(canvas)
        p.evaluate("""()=>{
          const build=RISSceneSolids.assembly;
          window.seen34=[];
          RISSceneSolids.assembly=function(q,m,g,P,...rest){
            if(g.canvas.id==='model3d')seen34.push(P(q.x,q.y,0));
            return build.call(this,q,m,g,P,...rest)
          }
        }""")
        p.click('#go20_box')
        ui.tick(p)
        err=canvas.evaluate("""(c,q)=>{
            const target=c.testProjection.project(...q),actual=seen34.at(-1);
            return Math.hypot(target[0]-actual[0],target[1]-actual[1])
        }""",[0,after['y'],after['x']] if off else [after['x'],after['y'],0])
        assert err<1e-5,err
        p.screenshot(path=out/(tag+'-3d.png'))
        if name=='Full':p.select_option('#irisLang29Menu','ru')
        ui.opening(p,b)
        assert json.loads(download(p))==b and download(p,'csv')==csv
        print('PASS',tag,'mm',after['x'],after['y'],'3D px error',err,'net/tuning/rows',sol(p,r),'same CSV',csv==old,flush=True)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for k in sys.argv[3:] or ['Car-pipe','Full-pair','Home-side','Car-front','Car-brace']:
        case(*k.split('-'))
    br.close()
