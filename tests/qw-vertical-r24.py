"""D28-02. Offline UI, exact v29 round trips, actual renderer projections and SVG blanks."""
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
    q=a['params']
    assert b['params']==dict(q,y=q['h']-q['y'])
    assert b['params']['y']!=q['y']
def transform(p,name=None,cancel=False,center=False,deny=False):
    if not p.locator('#mirror24').is_visible():p.click('#transforms23 summary')
    p.click('#mirror24')
    if deny:
        expect(p.locator('#mirrorIssue23')).to_be_visible()
        print('refusal',p.inner_text('#mirrorIssue23'))
        p.click('#close')
        return
    assert p.locator('#mirrorApply23').count(),p.inner_text('#modalContent')
    assert p.locator('#mirrorPreview23 svg').count()==2
    assert p.locator('#mirrorApply23').is_disabled()==center
    if name:
        p.locator('#dialog').screenshot(path=str(out/(name+'.png')))
        assert p.locator('#dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.click('#mirrorCancel23' if cancel or center else '#mirrorApply23')
    m.tick(p)
def height(p,y):
    if not p.locator('#v_y').is_visible():m.tab(p,'Корпус')
    m.change(p,'#v_y',y)
    m.tab(p)
def run(p):
    p.set_default_timeout(12000)
    c=m.start(p);m.tab(p)
    orig,ocsv=m.save(p,out,'original')
    transform(p,center=True);front.same(p,orig,ocsv)
    height(p,182)
    doc,csv=m.save(p,out,'above')
    assert doc['params']['y']==182
    a=m.measured(p,c,doc,csv)
    p.screenshot(path=str(out/'above.png'))
    transform(p,'preview',cancel=True)
    front.same(p,doc,csv)
    m.key(p,'Control+z');front.same(p,orig,ocsv)
    m.key(p,'Control+Shift+z');front.same(p,doc,csv);m.tab(p)
    transform(p)
    b,data=m.save(p,out,'below')
    mirrored(doc,b)
    m.check_pair(a,m.measured(p,c,b,data))
    assert data==csv
    p.screenshot(path=str(out/'below.png'))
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
    print('PASS centered, cancel, 3D, 513 rows, history, reopen, double vertical mirror, EN')
    if edition=='Full':return
    m.tab(p,'Корпус')
    p.select_option('#driverWall29','left');m.tick(p);m.tab(p)
    height(p,185)
    left,ls=m.save(p,out,'left-upper')
    assert left['params']['driverWall29']==left['params']['exitSide']=='left'
    s=m.measured(p,c,left,ls)
    m.m.export(p,left['params'],out,'left-upper');m.tab(p)
    transform(p,'side-preview')
    lower,rs=m.save(p,out,'left-lower')
    mirrored(left,lower)
    m.check_pair(s,m.measured(p,c,lower,rs))
    assert ls==rs
    m.m.export(p,lower['params'],out,'left-lower')
    m.tab(p);transform(p);front.same(p,left,ls)
    print('PASS side blank and driver bore, both heights')
    m.reopen(p,orig);m.tab(p)
    front.apply(p);height(p,180)
    d0,s0,g0=front.capture(p,c,'front-upper',save=True)
    front.svg(p,d0['params'],g0,'front-upper');m.tab(p)
    transform(p,'front-preview')
    d1,s1,g1=front.capture(p,c,'front-lower',save=True)
    mirrored(d0,d1)
    assert s0==s1
    front.svg(p,d1['params'],g1,'front-lower')
    m.tab(p);transform(p);front.same(p,d0,s0)
    print('PASS R3 front mouth, through-cut, axis, reversed twice')
    m.reopen(p,doc);m.tab(p)
    for n in [1,2,6]:
        p.click(f'[data-runs="{n}"]');m.tick(p)
        height(p,184)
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
