"""D28-04. Offline UI, exact v29 round trips, actual renderer projections and SVG blanks."""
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
def middle(p):
    m.tab(p,'Корпус')
    for field,val in [('w',1100),('d',900),('x',230)]:
        m.change(p,'#v_'+field,val)
    m.tab(p)
    front.apply(p,plan='centre',width=180,gap=215)
def summary(p,doc):
    return p.evaluate("""q=>{const g=traceMaze(q),r=simulateLine(ProjectInputs2.prepare(q,{}),g);
        return [g.tap,g.length,g.net,r.quarter,r.lineHz,r.wave?.engine]}""",doc['params'])
def action(p,name='',cancel=False,deny=False):
    if not p.locator('#ductOnly26').is_visible():p.click('#transforms23 summary')
    p.click('#ductOnly26')
    if deny:
        expect(p.locator('#mirrorIssue23')).to_be_visible()
        print('REFUSED',p.inner_text('#mirrorIssue23'))
        p.locator('#dialog').screenshot(path=out/'blocked.png')
        p.click('#close')
        return
    assert p.locator('#mirrorApply23').count(),p.inner_text('#dialog')
    d=p.locator('#mirrorPreview23')
    assert d.locator('svg').count()==2 and d.inner_text().count('Smin')==2
    assert d.inner_text().count('Vb')==2 and d.inner_text().count('¼ ≈')==2
    if name:
        p.locator('#dialog').screenshot(path=out/(name+'.png'))
        print(name,d.inner_text().replace('\n',' ')[:500])
        assert p.locator('#dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.click('#mirrorCancel23' if cancel else '#mirrorApply23')
    m.tick(p)
def pair(a,b):
    x,y=a['params'],b['params']
    for k in x.keys()|y.keys():
        if k not in ('boards','exitSide','exitX'):assert x.get(k)==y.get(k),k
    assert y['exitSide']=={'front':'front','left':'right','right':'left'}[x['exitSide']]
    if x['exitSide']=='front':m.near(x['exitX']+y['exitX'],x['w'])
    for c,d in zip(x['boards'],y['boards'],strict=True):
        for j in '12':
            m.near(c['x'+j]+d['x'+j],x['w'])
            m.near(c['z'+j],d['z'+j])
def run(p):
    p.set_default_timeout(18000)
    c=m.start(p);m.tab(p)
    orig=m.save(p,None,'')[0]
    m.change(p,'#fp_x2','476.14')
    a,z=m.save(p,out,'left')
    g=m.measured(p,c,a,z)
    p.screenshot(path=out/'left.png')
    action(p,'preview',cancel=True)
    front.same(p,a,z)
    m.key(p,'Control+z');assert front.state(p)==orig['params']
    m.key(p,'Control+Shift+z');front.same(p,a,z);m.tab(p)
    action(p)
    b,y=m.save(p,out,'right')
    pair(a,b)
    h=m.measured(p,c,b,y)
    p.screenshot(path=out/'right.png')
    assert z!=y and abs(g['tap']-h['tap'])>100
    for k in ['net','l','quarter']:m.near(g[k],h[k])
    m.key(p,'Control+z');front.same(p,a,z)
    m.key(p,'Control+Shift+z');front.same(p,b,y)
    m.reopen(p,b);front.same(p,b,y);m.tab(p)
    p.click('#irisLang29');m.tick(p)
    p.set_viewport_size(dict(width=393,height=880));m.tick(p)
    expect(p.locator('#transforms23 summary')).to_have_text('QW transforms',use_inner_text=True)
    action(p,'mobile-en')
    p.set_viewport_size(dict(width=1500,height=980));p.click('#irisLang29');m.tick(p)
    front.same(p,a,z)
    print('PASS side, cancel, undo, redo, reopen, inverse')
    if edition=='Full':return
    m.tab(p);m.mirror(p,'right',False);front.same(p,b,y)
    m.reopen(p,orig);m.tab(p);front.apply(p)
    blocked,u=m.save(p,out,'blocked')
    action(p,deny=True);front.same(p,blocked,u)
    m.key(p,'Control+z');assert front.state(p)==orig['params']
    m.key(p,'Control+Shift+z');front.same(p,blocked,u)
    middle(p)
    a,z,g=front.capture(p,c,'centre',save=True)
    action(p,'centre-preview')
    b,y,h=front.capture(p,c,'centre-alt',save=True)
    pair(a,b)
    m.near(g['tap'],2266.5);m.near(h['tap'],0)
    assert z!=y
    front.svg(p,b['params'],h,'centre-alt')
    m.tab(p);action(p);front.same(p,a,z)
    front.click(p,'#qwMirrorR3');front.same(p,b,y)
    print('PASS centre, inverse, existing selectors')
    m.reopen(p,orig);m.tab(p,'Корпус')
    p.select_option('#driverWall29','left');m.tick(p);m.tab(p)
    front.apply(p,plan='right')
    a,z,g=front.capture(p,c,'edge-right',save=True)
    front.svg(p,a['params'],g,'edge-right');m.tab(p)
    action(p,'edge-preview')
    b,y,h=front.capture(p,c,'edge-left',save=True)
    pair(a,b)
    m.near(g['tap'],420.05);m.near(h['tap'],1345.69)
    assert z!=y
    front.svg(p,b['params'],h,'edge-left')
    m.reopen(p,b);m.tab(p);action(p);front.same(p,a,z)
    print('PASS edge, side driver fixed, SVG both hands, reopen and inverse')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    with browser.local_app(br,site) as p:run(p)
    br.close()
