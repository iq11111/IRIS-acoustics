"""D28-55. Wizard, real pointer, case switching, exports, physical frames, offline.
Build Full / Car / Home / Compact with tools/web.py. R3_OUT is optional.
"""
# SPDX-License-Identifier: AGPL-3.0-only
from importlib import import_module
from pathlib import Path
from xml.etree import ElementTree as ET
import csv
import hashlib
import io
import json
import math
import os
import subprocess

from playwright.sync_api import expect

m = import_module("qw-mouth")
wave = import_module("wave-browser")
tick, tab, key, change, near, raw = m.tick, m.tab, m.key, m.change, m.near, m.download
here = Path(__file__).resolve().parent
fixture = json.loads((here/"qw-front-reference.json").read_bytes())
edge, middle = fixture['projects']
out = Path(os.environ['R3_OUT']) if os.getenv('R3_OUT') else None
if out:
    out.mkdir(parents=True, exist_ok=True)


def shot(p, name):
    if out:
        p.screenshot(path=str(out/(name+'.png')))


def click(p, sel):
    p.click(sel)
    tick(p)


def state(p):
    return json.loads(raw(p))["params"]


def same(p, doc, sheet):
    got = state(p)
    why = {k: (got.get(k), doc['params'].get(k)) for k in got.keys() | doc['params'].keys()
           if got.get(k) != doc['params'].get(k)}
    assert got == doc['params'], str(why)[:520]
    assert raw(p, "csv") == sheet


def apply(p, side="front", plan=None, width=None, gap=None):
    click(p, '[data-qw-exit='+side+']')
    if plan:
        p.select_option('#qwPlanR3', plan)
    for field, val in [('#qwWidthR3',width), ('#qwGapR3',gap)]:
        if val is not None:
            p.fill(field, str(val))
    assert p.locator('#qwApplyR3').is_enabled(), p.locator('#qwWarnR3').inner_text()
    click(p, '#qwApplyR3')
    assert not p.locator('#dialog').is_visible(), p.locator('#qwWarnR3').all_inner_texts()


def capture(p, c, name, ref=None, deep=False, save=False):
    doc, sheet = m.save(p,out if save else None,name)
    q = doc['params']
    assert q['exitSide']=='front' and q['exitZ']==0 and q['fold']=='qw'
    assert doc['version']==29 and not q['stiffeners'] and not q['walls']
    r = p.evaluate("""q=>{
      const g=traceMaze(q),t=ProjectInputs2.prepare(q,{}),r=simulateLine(t,g);
      const input=WaveProject.fromEffective(t,g,[17,37,80,140,323],true);
      const si=WaveguideSI.solve(input);
      return {engine:r.wave.engine,net:g.net,geom:si.geometry,length:g.length,hz:r.quarter,tap:g.tap,
        path:g.path,foot:g.tap29,width:g.openWidth,areas:g.segs.map(o=>o.area),
        input,reference:JSON.stringify(si)}
    }""", q)
    assert r['engine']=='waveguide.qw/1'
    assert len(q['boards']) in (1,4)
    net = ((q['w']-2*q['t'])*(q['d']-2*q['t'])-q['t']*sum(
        math.hypot(b['x1']-b['x2'],b['z1']-b['z2']) for b in q['boards']))*(q['h']-2*q['t'])/1e6-q['disp']
    near(r['net'],net)
    near(r['geom']['length_m']*1000, r['length'])
    near(r['geom']['cabinet']['integratedInside_m3']*1000,net)
    near(r['geom']['cabinet']['net_m3']*1000,net)
    near(r['hz'],q['speed']*250/r['length'])
    near(r['width'],q['exitW'])
    for i,k in ((0,'x'),(2,'z')):
        near(r['geom']['sourceOnAxis_m'][i]*1000,r['foot'][k])
    if ref:
        for tag,val in [('length','L'),('hz','Hz'),('tap','tap'),('net','net'),('width','mouthW')]:
            near(r[tag],ref[val])
        for b,vals in zip(q['boards'],ref['boards'],strict=True):
            for k,v in zip(('x1','z1','x2','z2'),vals,strict=True):
                near(b[k],v)
        for proj,pt in zip(r['path'],ref['axis'],strict=True):
            near(proj['x'],pt[0])
            near(proj['z'],pt[1])
        for area,span in zip(r['areas'],ref['widths'],strict=True):
            near(area,span*(q['h']-2*q['t'])/100)
    # The cylinder, wall break, exact path, outlet and injection marker
    # must project onto the independently checked project coordinates.
    diff = c.evaluate("""(c,{q,r})=>{
        const d=c.testProjection,P=d.project,h=q.exitW/2,x=q.exitX,t=q.t;
        const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
        const wall=q.driverWall29;
        if(d.headWall29!==wall||d.separation!==0)throw Error("bad driver or view");
        const motor=wall==='front'?[q.x,q.y,q.depth]:[wall==='left'?q.depth:q.w-q.depth,q.y,q.x];
        return [dist(d.motor,P(...motor)),dist(d.outer,P(x,q.h/2,0)),
          dist(d.inner,P(r.foot.x,t,r.foot.z)),...r.path.map((a,i)=>dist(d.axisR3[i],P(a.x,t,a.z))),
          ...[0,x-h,x+h,q.w].map((u,i)=>dist(d.frontRunsR3.flat()[i],P(u,t,0))),
          ...q.boards.map((b,i)=>dist(d.boards[i],P((b.x1+b.x2)/2,t,(b.z1+b.z2)/2)))];
    }""", {'q':q,'r':{k:r[k] for k in ('foot','path')}})
    assert max(diff)<.001, diff
    cells=list(csv.reader(io.StringIO(sheet.decode("utf-8-sig")),delimiter=';'))
    assert len(cells)==514 and all(len(row)==11 for row in cells)
    assert all(math.isfinite(float(x.replace(',','.'))) for row in cells[1:] for x in row)
    if deep:
        wave.check_cli(r['input'],cells,name)
        wave.check_worker(p,r['input'],r['reference'])
        case={'x':r['input'],'y':json.loads(r['reference'])}
        z=subprocess.run(['node','-e',"""const z=JSON.parse(require('node:fs').readFileSync(0));
          console.log(JSON.stringify(require('./tests/wave-oracle.cjs').check('front',z.x,z.y)))"""],
          cwd=here.parent,input=json.dumps(case).encode(),check=True,stdout=subprocess.PIPE)
        result=json.loads(z.stdout)
        assert result['maxFraction']<1
        print('independent + worker',name,result['checks'],result['maxFraction'],flush=True)
    if save:
        shot(p,name)
    print(name,q['driverWall29'],q['x'],[round(r[k],7) for k in ('length','tap','net','hz')],
          hashlib.sha256(sheet).hexdigest()[:14],flush=True)
    return doc,sheet,r


def svg(p, q, r, name):
    click(p,'#go20_finish')
    click(p,'button[data-do="draw"]:visible')
    shot(p,name+'-cut')
    assert not p.locator('.cuts20warn').count(),p.locator('.cuts20warn').all_inner_texts()
    p.click('button[data-do="svg"]:visible')
    with p.expect_download() as d:
        p.click('#d21choices [data-kind="svg"]')
    data=d.value.path().read_bytes()
    if out:
        (out/(name+'.svg')).write_bytes(data)
    root=ET.fromstring(data)

    def one(where,tag):
        items=where.findall('.//*[@'+tag+']')
        assert len(items)==1, (tag,len(items))
        return items[0]

    t,w,h,depth=q['t'],q['w'],q['h'],q['d']
    side=q['driverWall29']
    lo=q['exitX']-q['exitW']/2
    cut=one(root,'data-qw-mouth-stock')
    assert cut.get('data-qw-mouth-stock')=='front'
    for k,v in zip(('x','y','width','height'),[lo,t,q['exitW'],h-2*t],strict=True):
        near(float(cut.get(k)),v)
    stock=one(root,'data-frame-stock')
    assert stock.get('data-frame-stock')==side
    face=stock if side=='front' else one(root,'data-bore-stock29')
    assert cut in list(face)
    blank=face.find('{*}rect')
    near(float(blank.get('width')),w)
    near(float(blank.get('height')),h)
    hole=one(stock,'data-head-stock29')
    offset=t if side!='front' else 0
    for k,v in zip(('cx','cy','r'),[q['x']-offset,q['y']-offset,q['cut']/2],strict=True):
        near(float(hole.get(k)),v)
    one(root,'data-qw-front-view')
    if side=='front':
        one(root,'data-qw-front-sheet')
    plan=one(root,'data-line-plan29')
    assert plan.get('data-line-plan29')==side
    scale=min(850/w,770/depth)
    x0=(1040-w*scale)/2
    for xy,v in zip(plan.find('{*}polyline').get('points').split(),r['path'],strict=True):
        x,y=map(float,xy.split(','))
        near(x,x0+v['x']*scale)
        near(y,160+v['z']*scale)
    lines=plan.findall('{*}line')
    near(float(lines[0].get('x2')),x0+lo*scale)
    near(float(lines[1].get('x1')),x0+(lo+q['exitW'])*scale)
    if name=='middle':
        p.click('button[data-do="svg"]:visible')
        with p.expect_download(timeout=90000) as pdf:
            p.click('#d21choices [data-kind="pdf"]')
        blob=pdf.value.path().read_bytes()
        assert blob.startswith(b'%PDF-') and b'%%EOF' in blob[-100:]
        if out:
            (out/(name+'.pdf')).write_bytes(blob)
        print('PASS PDF download',len(blob),flush=True)
    print('PASS SVG stock, axis and openings',name,flush=True)
    click(p,'#go20_box')

def basic(p,c,label):
    tab(p)
    original,old=m.save(p,None,'old')
    click(p,'[data-qw-exit=front]')
    p.select_option('#qwPlanR3','left')
    expect(p.locator('#qwWarnR3')).to_be_visible()
    expect(p.locator('#qwApplyR3')).to_be_disabled()
    assert 'перекрывает' in p.locator('#qwWarnR3').inner_text()
    click(p,'#qwCancelR3')
    same(p,original,old)
    apply(p)
    doc,data,r=capture(p,c,'edge-'+label,edge,label=='Full',True)
    key(p,'Control+z')
    same(p,original,old)
    key(p,'Control+Shift+z')
    same(p,doc,data)
    m.reopen(p,doc)
    same(p,doc,data)
    tab(p)
    click(p,'#qwMirrorR3')
    expect(p.locator('#qwError28')).to_be_visible()
    same(p,doc,data)
    p.check('#qwWithHead28')
    click(p,'#qwMirrorR3')
    mirrored,mirror,g=capture(p,c,'mirror-'+label,save=label=='Full')
    near(mirrored['params']['x'],edge['w']-edge['x'])
    near(mirrored['params']['exitX'],edge['w']-edge['mouthX'])
    assert mirror==data
    for a,b in zip(r['path'],g['path'],strict=True):
        near(a['x']+b['x'],edge['w'])
        near(a['z'],b['z'])
    p.check('#qwWithHead28')
    click(p,'#qwMirrorR3')
    same(p,doc,data)
    if label=='Full':
        svg(p,doc['params'],r,'edge')
        tab(p,'Корпус')
        click(p,'#sealed')
        assert 'exitX' not in state(p)
        stored=json.loads(raw(p))
        assert stored['workspaceR2']['stored']['qw']['params']==doc['params']
        m.reopen(p,stored)
        click(p,'#qw')
        same(p,doc,data)
    return doc,data


def nested(p,c):
    tab(p)
    apply(p)
    tab(p,'Корпус')
    for field,val in [('w',1100),('d',900),('x',230)]:
        change(p,'#v_'+field,val)
        q=state(p)
        near(q[field],val)
        near(q['exitW'],edge['mouthW'])
        near(q['boards'][0]['z2'],q['d']-q['t']-edge['gap'])
    tab(p)
    apply(p,plan='centre',width=180,gap=215)
    before,first,r=capture(p,c,'middle',middle,True,True)
    expect(p.locator('#qwZones28')).to_be_visible()
    click(p,'[data-qw-zone=after]')
    after,second,g=capture(p,c,'after',save=True)
    near(after['params']['x'],870)
    near(g['tap'],0)
    assert first!=second and r['path']==g['path'] and before['params']['boards']==after['params']['boards']
    near(r['net'],g['net'])
    click(p,'[data-qw-zone=before]')
    same(p,before,first)
    key(p,'Control+z')
    same(p,after,second)
    key(p,'Control+Shift+z')
    same(p,before,first)
    m.reopen(p,before)
    same(p,before,first)
    # A real front-plane drag crosses the opening. An invalid intermediate
    # pointer is never turned into a stored source inside the opening.
    m.m.turn(p,c,0,.22)
    p.mouse.move(*m.m.projection(c,(230,205,0))['goal'])
    p.mouse.down()
    p.mouse.move(*m.m.projection(c,(870,205,0))['goal'],steps=18)
    p.mouse.up()
    tick(p)
    dragged=state(p)
    assert dragged['driverWall29']=='front' and abs(dragged['x']-870)<2,dragged['x']
    assert dragged['boards']==before['params']['boards']
    key(p,'Control+z')
    same(p,before,first)
    svg(p,before['params'],r,'middle')
    return before,first


def side(p,c):
    tab(p,'Корпус')
    m.m.turn(p,c,-.81,.24)
    m.m.drag(p,c,(0,205,440))
    old,data=m.save(p,None,'old')
    q=old['params']
    assert q['driverWall29']==q['exitSide']=='left'
    near(q['x'],438.05)
    assert hashlib.sha256(data).hexdigest()=='c338affb15e24007ea93f7e1f57af6a6d9834d0142d282624034137e613f664d'
    tab(p)
    apply(p)
    first,a,r=capture(p,c,'side',deep=True,save=True)
    q=first['params']
    assert q['driverWall29']=='left'
    near(q['x'],438.05)
    near(r['tap'],438.05-q['t'])
    p.check('#qwWithHead28')
    click(p,'#qwMirrorR3')
    right,b,s=capture(p,c,'side-right')
    assert right['params']['driverWall29']=='right'
    near(r['tap'],s['tap'])
    assert a==b
    key(p,'Control+z')
    same(p,first,a)
    svg(p,q,r,'side')
    tab(p)
    apply(p,'left')
    samewall=state(p)
    assert samewall['exitSide']==samewall['driverWall29']=='left' and 'exitX' not in samewall
    near(samewall['x'],q['x'])
    key(p,'Control+z')
    same(p,first,a)
    m.reopen(p,first)
    same(p,first,a)
    return first,a


def touch(p,c):
    tab(p)
    apply(p)
    doc,ref=m.save(p,None,'t')
    tab(p,'Корпус')
    m.m.turn(p,c,0,.18)
    m.m.drag(p,c,(180,205,0))
    moved,data,r=capture(p,c,'drag-on-front',save=True)
    q=moved['params']
    assert q['driverWall29']=='front' and abs(q['x']-180)<2
    assert ref!=data and q['boards']==doc['params']['boards']
    near(r['tap'],0)
    key(p,'Control+z')
    same(p,doc,ref)
    m.m.turn(p,c,-.81,.24)
    m.m.drag(p,c,(0,205,440))
    moved,data,r=capture(p,c,'drag-to-side',save=True)
    q=moved['params']
    assert q['driverWall29']=='left' and q['x']==438.05
    near(r['tap'],q['x']-q['t'])
    assert ref!=data and q['boards']==doc['params']['boards']
    # Grab the baffle plane at the recorded centre, not the raised rim.
    # On the same wall the editor preserves the grab offset.
    p.mouse.move(*m.m.projection(c,(0,205,q['x']))['goal'])
    p.mouse.down()
    p.mouse.move(*m.m.projection(c,(0,205,351))['goal'],steps=10)
    p.mouse.up()
    tick(p)
    s=state(p)
    assert s['driverWall29']=='left' and abs(s['x']-351)<2,s['x']
    key(p,'Control+z')
    same(p,moved,data)
    p.select_option('#driverWall29','right')
    tick(p)
    right,b,k=capture(p,c,'transfer-right',save=True)
    assert right['params']['driverWall29']=='right'
    near(k['tap'],r['length']-q['x'])
    assert b!=data and right['params']['boards']==q['boards']
    key(p,'Control+z')
    same(p,moved,data)
    tab(p)
    click(p,'#waveBtn')
    expect(p.locator('#waveMap')).to_be_visible(timeout=18000)
    print('PASS 2D',p.locator('#modalContent p').first.inner_text(),flush=True)
    shot(p,'modal-2d')
    key(p,'Escape')
    same(p,moved,data)
    return moved,data


def physical(p,c):
    # Fresh scheme created through the UI. Only the worker's messages and
    # projected coordinates are observed by the test.
    monitor=import_module('panel-behavior')
    tab(p)
    apply(p)
    doc,ref=m.save(p,None,'physical')
    p.evaluate(monitor.ui.PROBE)
    p.evaluate(monitor.OBSERVER)
    click(p,'#wallsTab')
    expect(p.locator('#wallDraw')).to_be_disabled()
    monitor.view(p,'front')
    q=doc['params']
    for x in (q['x'],q['exitX']):
        assert monitor.low(p.evaluate(monitor.PIXEL,['front',x-q['t'],q['y']-q['t']]))
    shot(p,'holes')
    click(p,'#wallFlex13')
    expect(p.locator('#fxApp')).to_be_visible()
    p.wait_for_function("()=>!document.querySelector('#fxExport').disabled||document.querySelector('#fxStatus.bad')",timeout=78000)
    assert p.locator('#fxStatus.good').count(),p.locator('#fxStatus').inner_text()
    records=p.evaluate('()=>panelWaves')
    sweep=next(m for m in records if m['type']=='sweep')
    holes=[(a['face'],h) for a in sweep['plates'] for h in a.get('holes',[])]
    print('Worker plate openings',holes,flush=True)
    for role in ('port','driver'):
        got=[(k,r) for k,r in holes if r.get('role')==role]
        assert len(got)==1 and got[0][0]=='front',got
        hole=got[0][1]
        if role=='port':
            near(hole['x'],q['exitX']/1000)
            near(hole['w'],q['exitW']/1000)
            near(hole['h'],(q['h']-2*q['t'])/1000)
        else:
            near(hole['r'],q['cut']/2000)
    shot(p,'worker')
    key(p,'Escape')
    click(p,'#modelTab')
    same(p,doc,ref)
    return doc,ref


def guards(p,c):
    tab(p)
    apply(p)
    doc,data=m.save(p,None,'t')
    q=doc['params']
    for delta,why in [
        ({'boards':[dict(q['boards'][0],x2=320)]},'перегородкам'),
        ({'exitX':q['exitX']-1},'перегородкам'),
        ({'exitZ':q['exitW']/2},'перегородкам'),
        ({'x':350},'перекрывает'),
        ({'cut':300},'пересекает'),
        ({'brace':1},'рёбер'),
    ]:
        m.m.opening(p,dict(doc,params=dict(q,**delta)),False)
        text=p.locator('#toast').inner_text()
        print('invalid',list(delta)[0],text[:130],flush=True)
        assert why in text,text
        same(p,doc,data)
    tab(p)
    p.locator('[data-qw-exit=front]').press('Enter')
    tick(p)
    p.select_option('#qwPlanR3','centre')
    p.fill('#qwGapR3','380')
    expect(p.locator('#qwApplyR3')).to_be_disabled()
    expect(p.locator('#qwWarnR3')).to_contain_text('сквозной')
    key(p,'Escape')
    same(p,doc,data)
    for lang in ['ru','en']:
        if lang=='en':
            click(p,'#irisLang29')
        m.resize_check(p,out,'outlets-'+lang)
        p.set_viewport_size(m.ed.MOBILE)
        click(p,'[data-qw-exit=front]')
        form=p.locator('#qwFormR3')
        assert form.evaluate("""s=>[s,...s.querySelectorAll('select,button,input,p,svg')].every(a=>{
          const r=a.getBoundingClientRect();return !r.width||r.left>=0&&r.right<=innerWidth+1
        })""")
        expect(form).to_contain_text('Ось' if lang=='ru' else 'Axis')
        shot(p,'front-modal-'+lang)
        p.select_option('#qwPlanR3','left')
        expect(p.locator('#qwWarnR3')).to_contain_text('Фланец' if lang=='ru' else 'rim covers')
        expect(p.locator('#qwApplyR3')).to_be_disabled()
        click(p,'#qwCancelR3')
        p.set_viewport_size(m.ed.VIEW)
        tick(p)
    click(p,'#irisLang29')
    same(p,doc,data)
    print('PASS malformed documents, blocked geometry, RU / EN at 393px',flush=True)
    return doc,data

def main():
    only=os.getenv('R3_CASE','')
    result={}
    with m.sync_playwright() as pw:
        b=m.launch(pw,'chromium')
        try:
            for label,run,edition in [
                ('edge',basic,'Full'),('nested',nested,'Full'),('side',side,'Full'),
                ('touch',touch,'Full'),('guards',guards,'Full'),('physical',physical,'Full'),
                ('car',basic,'Car'),('home',basic,'Home')]:
                if only and label not in only.split(','):
                    continue
                with m.ed.isolated(b,edition) as p:
                    p.set_viewport_size({'width':1500,'height':980})
                    p.set_default_timeout(6500)
                    p.on("pageerror",lambda e:print("page error",str(e.stack)[:550],flush=True))
                    try:
                        c=m.start(p)
                        result[label]=run(p,c,edition) if run==basic else run(p,c)
                    except Exception:
                        shot(p,'failure-'+label)
                        print('FAIL',label,p.locator('body').inner_text()[-380:],flush=True)
                        raise
            if not only:
                assert result['edge'][1]==result['car'][1]==result['home'][1]
                with m.ed.isolated(b,'Compact') as p:
                    m.ed.locked(p,json.dumps(result['nested'][0]).encode())
                print('PASS Compact blocked, no data loss. Full / Car / Home equal CSV.',flush=True)
        finally:
            b.close()


if __name__=='__main__':
    main()
