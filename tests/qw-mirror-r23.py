"""D28-01. Offline UI, exact v29 round trips, actual renderer projections and SVG blanks."""
# SPDX-License-Identifier: AGPL-3.0-only
import browser,os,sys,math,json,importlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

m=importlib.import_module("qw-mouth")
front=importlib.import_module("qw-front-browser")
site,out=map(Path,sys.argv[1:3])
edition=sys.argv[3]
if edition!='Full':browser.HTML='IRIS-'+edition+'.html'
out.mkdir(parents=True,exist_ok=True)
front.out=out
def mirrored(a,b):
    x,y=a['params'],b['params']
    for k in x.keys()|y.keys():
        if k not in ['x','driverWall29','exitSide','exitX','boards']:assert x.get(k)==y.get(k),k
    rev={'left':'right','right':'left','front':'front'}
    assert y['driverWall29']==rev[x['driverWall29']] and y['exitSide']==rev[x['exitSide']]
    m.near(y['x'],x['w']-x['x'] if x['driverWall29']=='front' else x['x'])
    if x['exitSide']=='front':m.near(y['exitX']+x['exitX'],x['w'])
    for s,t in zip(x['boards'],y['boards'],strict=True):
        for n in ['1','2']:
            m.near(s['x'+n]+t['x'+n],x['w'])
            assert s['z'+n]==t['z'+n]
def transform(p,name=None,cancel=False,deny=False):
    if not p.locator('#mirror23').is_visible():p.click('#transforms23 summary')
    p.click('#mirror23')
    if deny:
        expect(p.locator('#mirrorIssue23')).to_be_visible()
        print('refusal',p.inner_text('#mirrorIssue23'))
        p.click('#close')
        return
    assert p.locator('#mirrorApply23').count(),p.inner_text('#modalContent')
    assert p.locator('#mirrorPreview23 svg').count()==2
    if name:
        p.locator('#dialog').screenshot(path=str(out/(name+'.png')))
        assert p.locator('#dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.click('#mirrorCancel23' if cancel else '#mirrorApply23')
    m.tick(p)
def run(p):
    p.set_default_timeout(17000)
    c=m.start(p);m.tab(p)
    orig=m.save(p,None,'')[0]
    m.change(p,'#fp_x2','476.14')
    doc,csv=m.save(p,out,'asym')
    a=m.measured(p,c,doc,csv)
    p.screenshot(path=str(out/'before.png'))
    transform(p,'preview',cancel=True)
    front.same(p,doc,csv)
    transform(p)
    b,data=m.save(p,out,'asym-mirror')
    mirrored(doc,b)
    m.check_pair(a,m.measured(p,c,b,data))
    assert data==csv
    p.screenshot(path=str(out/'after.png'))
    m.key(p,'Control+z');front.same(p,doc,csv)
    m.key(p,'Control+Shift+z');front.same(p,b,data)
    m.reopen(p,b);front.same(p,b,data);m.tab(p)
    p.click('#irisLang29');m.tick(p)
    p.set_viewport_size(dict(width=393,height=880));m.tick(p)
    expect(p.locator('#transforms23 summary')).to_have_text('QW transforms',use_inner_text=True)
    transform(p,'mobile-en')
    p.set_viewport_size(dict(width=1500,height=980))
    p.click('#irisLang29');m.tick(p)
    front.same(p,doc,csv)
    print('PASS cancel, reflected axis, volume, 3D, 513 rows, history, reopen, double mirror, EN')
    if edition=='Full':return
    # The separate D28-04 control still leaves the driver fixed by default.
    m.reopen(p,orig);m.tab(p)
    m.mirror(p,'right',False)
    old,other=m.save(p,None,'')
    assert old['params']['x']==orig['params']['x'] and old['params']['exitSide']=='right'
    m.key(p,'Control+z');m.tab(p,'Корпус')
    p.select_option('#driverWall29','left');m.tick(p);m.tab(p)
    left,ls=m.save(p,out,'left')
    assert left['params']['driverWall29']==left['params']['exitSide']=='left'
    s=m.measured(p,c,left,ls)
    transform(p,'side-preview')
    right,rs=m.save(p,out,'right')
    mirrored(left,right)
    m.check_pair(s,m.measured(p,c,right,rs))
    assert ls==rs
    m.m.export(p,right['params'],out,'right')
    m.tab(p);m.mirror(p,'left',True)
    front.same(p,left,ls)
    m.m.export(p,left['params'],out,'left')
    print('PASS side and earlier outlet controls, actual left/right blank and drill hole')
    m.reopen(p,orig);m.tab(p)
    front.apply(p)
    d0,s0,g0=front.capture(p,c,'front',save=True)
    transform(p,'front-preview')
    d1,s1,g1=front.capture(p,c,'front-mirror',save=True)
    mirrored(d0,d1)
    assert s0==s1
    front.svg(p,d1['params'],g1,'front-mirror')
    m.tab(p);transform(p);front.same(p,d0,s0)
    print('PASS R3 front, through-cut, axis, reversed twice')
    m.reopen(p,orig);m.tab(p)
    for n in [1,2,3,5,6]:
        p.click(f'[data-runs="{n}"]');m.tick(p)
        d0,s0=m.save(p,None,'')
        transform(p)
        d1,s1=m.save(p,None,'')
        mirrored(d0,d1)
        assert s0==s1
        transform(p);front.same(p,d0,s0)
        print('PASS runs',n)
    p.click('#template');m.tick(p)
    no,ns=m.save(p,out,'template')
    assert not no['params']['free']
    transform(p,deny=True)
    front.same(p,no,ns)
    m.key(p,'Control+z');front.same(p,d0,s0)
    print('PASS refusal preserves history')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    with browser.local_app(br,site) as p:run(p)
    br.close()
