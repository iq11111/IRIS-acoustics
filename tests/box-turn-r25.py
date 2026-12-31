# SPDX-License-Identifier: AGPL-3.0-only
import os,sys,json,math,importlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import browser,elbow
from browser import download
ui=importlib.import_module('driver-shape')
stock=importlib.import_module('driver-walls')
m=importlib.import_module("qw-mouth")
site,out=map(Path,sys.argv[1:3])
edition=sys.argv[3]
if edition!='Full':browser.HTML='IRIS-'+edition+'.html'
out.mkdir(parents=True,exist_ok=True)
def fixture(doc,vent=False,side=False):
    q=ui.demonstration(doc)['params']
    q.update(project="IRIS D28-03",w=680,h=430,d=530,t=18,driverWall29='left' if side else 'front',
             x=202.75,y=183.5,vent=vent,px=480.25,py=355.5,portWall26='top' if side else 'front',
             pd=74,pl=205,angle=0,ph29=None,flare29=None,ports20=None,refVolume=2.5)
    return doc
def start(p):
    p.set_default_timeout(18000)
    m.ed.desk(p)
    p.click('#go20_box')
    c=p.locator('#model3d')
    elbow.watch(c)
    return c
def turn(p,right=True,name='',cancel=False,deny=False):
    if not p.locator('#turnBox25').is_visible():m.tab(p,'Корпус')
    if not p.locator('#turnRight25').is_visible():p.click('#turnBox25 summary')
    p.click('#turnRight25' if right else '#turnLeft25')
    if deny:
        expect(p.locator('#turnIssue25')).to_be_visible()
        print(p.inner_text('#turnIssue25'))
        p.click('#close')
        return
    assert p.locator('#turnApply25').count(),p.inner_text('#dialog')
    if name:
        p.locator('#dialog').screenshot(path=out/(name+'.png'))
        assert p.locator('#dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.click('#turnCancel25' if cancel else '#turnApply25')
    ui.tick(p)
def openbox(p,doc):
    ui.opening(p,doc)
    p.click('#go20_box')
    ui.tick(p)
def measure(p,c,doc,name):
    q=doc['params']
    v=p.evaluate("""q=>{const r=simulate(ProjectInputs2.prepare(q,{}));return [r.net,r.leff,r.fc||r.fb,r.rDriver,r.rPort]}""",q)
    print(name,[q[k] for k in ['w','h','driverWall29','x','y']],q.get('portWall26'),q['px'],q['py'],v)
    def point(f,u,v,z):
        a,b,i,j=elbow.AXES[f]
        x=[0]*3
        x[a]=[q['w'],q['h'],q['d']][a]-z if b else z
        x[i],x[j]=u,v
        return x
    pts={'motor':point(q['driverWall29'],q['x'],q['y'],q['depth'])}
    if q['vent']:
        for k,z in [('outer',0),('inner',q['pl'])]:
            pts[k]=point(q.get('portWall26','front'),q['px'],q['py'],z)
    errors=c.evaluate("""(c,ps)=>{const d=c.testProjection;
        return [d.separation,...Object.entries(ps).map(([k,xyz])=>{
            const b=d.project(...xyz);return Math.hypot(b[0]-d[k][0],b[1]-d[k][1])
        })]}""",pts)
    assert max(errors)<1e-5,(pts,errors)
    p.screenshot(path=out/(name+'.png'))
    return v
def cuts(p,q,name):
    import xml.etree.ElementTree as ET
    p.click('#go20_finish')
    p.click('button[data-do="draw"]:visible')
    ui.tick(p)
    assert not p.locator('.cuts20warn').count()
    raw=stock.save(p,'svg')
    (out/(name+'.svg')).write_bytes(raw)
    root=ET.fromstring(raw)
    for k,g,x,y,r in [('data-head-stock29','driverWall29','x','y',q['cut']/2),('data-pipe-stock29','portWall26','px','py',q['pd']/2+3)]:
        if x=='px' and not q['vent']:continue
        f=q.get(g,'front')
        a,b,i,j=elbow.AXES[f]
        dx=q['t'] if a==0 else 0
        dy=q['t'] if a!=2 else 0
        parts=root.findall('.//*[@data-frame-stock="'+f+'"]')+root.findall('.//*[@data-bore-stock29="'+f+'"]')
        assert len(parts)==1,(name,f,len(parts))
        shape,=parts[0].findall('.//*[@'+k+']')
        blank=parts[0].find('{*}rect')
        whd=q['w'],q['h'],q['d']
        for el,key,target in [(blank,'width',whd[i]-2*dx),(blank,'height',whd[j]-2*dy),(shape,'cx',q[x]-dx),(shape,'cy',q[y]-dy),(shape,'r' if x=='x' else 'rx',r)]:
            elbow.near(float(el.get(key)),target,1e-6)
    # Six blanks in the map, with cap joints on the new top and bottom.
    parts=p.locator('#map20 svg g > rect').evaluate_all("rs=>rs.map(r=>['width','height'].map(k=>+r.getAttribute(k)))")
    w,h,d,t=q['w'],q['h'],q['d'],q['t']
    assert sorted(sorted(a) for a in parts)==sorted(sorted(a) for a in [[w,h],[w,d-2*t],[d-2*t,h-2*t]]*2),parts
    p.screenshot(path=out/(name+'-cut.png'))
    p.click('#go20_box')
    print('SVG and blanks OK',name)
def same(p,doc,csv):
    got,data=m.save(p,None,'')
    a,b=got['params'],doc['params']
    assert a==b,[(k,a.get(k),b.get(k)) for k in a.keys()|b.keys() if a.get(k)!=b.get(k)]
    assert data==csv
def run(p):
    c=start(p)
    raw=download(p)
    for name,v,s in [('tube',True,True),('sealed',False,False),('front',True,False)]:
        if name=='front' and edition=='Full':continue
        openbox(p,fixture(json.loads(raw),v,s))
        doc,csv=m.save(p,out,name)
        q=doc['params']
        a=measure(p,c,doc,name)
        right=name!='sealed'
        if s:
            turn(p,True,'cancel',True)
            same(p,doc,csv)
        turn(p,right,name+'-preview')
        after,data=m.save(p,out,name+'-turned')
        b=after['params']
        expected=dict(q,w=430,h=680,x=246.5 if right else 183.5,y=202.75 if right else 477.25)
        if s:expected.update(driverWall29='top',portWall26='right',px=355.5,py=480.25)
        elif v:expected.update(px=74.5,py=480.25)
        assert expected==b,[(k,expected.get(k),b.get(k)) for k in expected.keys()|b.keys() if b.get(k)!=expected.get(k)]
        r=measure(p,c,after,name+'-turned')
        for x,y in zip(a,r,strict=True):
            if x is not None:elbow.near(x,y)
        assert data==csv and len(data.splitlines())==514
        if s:
            m.key(p,'Control+z');same(p,doc,csv)
            m.key(p,'Control+Shift+z');same(p,after,data)
            openbox(p,after);same(p,after,data)
            print('PASS cancel, history, JSON')
        if edition=='Car':cuts(p,b,name+'-turned')
        if s:
            p.click('#irisLang29');ui.tick(p)
            p.set_viewport_size(dict(width=393,height=880));ui.tick(p)
            expect(p.locator('#turnBox25 summary')).to_have_text('Rotate box 90°',use_inner_text=True)
            turn(p,False,'mobile-en')
            p.set_viewport_size(dict(width=1500,height=980));p.click('#irisLang29');ui.tick(p)
        else:
            for _ in range(3 if not v and edition=='Car' else 1):turn(p,right if not v and edition=='Car' else not right)
        same(p,doc,csv)
        print('PASS inverse or four turns',name)
    if edition=='Car':
        # An existing supported flared tube is intentionally outside this operation.
        d=fixture(json.loads(raw),True,False)
        d['params']['flare29']={'out':8,'in':6}
        openbox(p,d)
        rejected,z=m.save(p,out,'flared')
        assert rejected['params']['flare29']['out']==8
        turn(p,deny=True)
        same(p,rejected,z)
        print('PASS refused without editing')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    with browser.local_app(br,site) as p:run(p)
    br.close()
