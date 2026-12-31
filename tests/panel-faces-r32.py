# SPDX-License-Identifier: AGPL-3.0-only
"""Open a normal v29 file, edit the separate design and check actual SVG geometry."""
import importlib,sys,os,json,re,math
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from browser import download
ed=importlib.import_module('editions-ui')
ui=importlib.import_module('driver-shape')
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
cases={
 'front':(425,136,'left','417 × 136','417 × 136','X/Y',218),
 'left':(273,136,'front','255 × 118','265 × 136','Z/Y',318),
 'right':(273,136,'front','255 × 118','265 × 136','Z/Y',318),
 'top':(198,283,'left','190 × 265','190 × 283','X/Z',198),
 'bottom':(198,283,'left','190 × 265','190 × 283','X/Z',198)}
def run(p,name,face):
    ed.desk(p)
    key=name+'-'+face
    x,y,perp,local,outer,axes,gap=cases[face]
    fixture=json.loads(Path(__file__).with_name('panel-shell-r29.json').read_bytes())
    fixture['params'].update(vent=True,project='R32 '+key,px=x,py=y)
    if face!='front':fixture['params']['portWall26']=face
    ui.opening(p,fixture)
    p.click('#go20_box')
    if name=='Full':p.select_option('#irisLang29Menu','en')
    origin=download(p)
    raw=json.loads(origin)['params']
    assert (raw.get('portWall26','front'),raw['px'],raw['py'])==(face,x,y)
    if face=='front':assert 'portWall26' not in raw
    (out/(key+'-base.json')).write_bytes(origin)
    p.click('#wallOpen29')
    loc=p.locator
    if not loc('#shell29').count():print(loc('body').inner_text()[-360:])
    def pick(f):p.select_option('#wallFace29',f)
    def apply(t):
        p.fill('#wallValue29',str(t));p.click('#wallApply29')
        expect(loc('#wallError29')).to_have_text('')
    def save():
        with p.expect_download() as job:p.click('#wallSave29')
        return job.value.path().read_bytes()
    def check(t,shift=False):
        expect(loc('#wallFace29')).to_have_value(face)
        assert not loc('#assume30,[data-result30=f]').count()
        v=loc('#vent31').inner_text().replace(',','.')
        assert axes in v and str(gap)+' ' in v and str(t+156)+' ' in v,v
        if shift:assert local in v and outer in v,(face,v)
        fb=float(re.search('Fb ([0-9.]+)',v)[1])
        assert abs(fb-{10:29.589903,18:29.059670,24:28.680186}[t])<.00501,v
        mouth=loc('#preview29 g[data-outlet=true][data-face='+face+']')
        assert mouth.locator('circle').count()==2
        assert abs(float(mouth.locator('circle').first.get_attribute('r'))-38)<1e-10
        # Projection of the physical outlet from independent face coordinates.
        u,v=x-18,y-18
        X,Y,Z={'front':(u,v,-t),'left':(-t,v,u),'right':(474+t,v,u),
               'top':(u,-t,v),'bottom':(u,354+t,v)}[face]
        sign=-1 if face in ['left','bottom'] else 1
        dx,dy=(sign*(.866*X+.5*Z),.94*Y+.171*X-.296*Z)
        a,b,c,d,e,f=map(float,mouth.get_attribute('transform')[7:-1].replace(',',' ').split())
        assert abs(dx-e)<1e-8 and abs(dy-f)<1e-8 and abs(a*d-b*c)>.1
        expect(loc('#response30')).to_contain_text('tube opening' if name=='Full' else 'под трубу')
        bars=loc('#section29 g[data-sleeve='+face+'] rect')
        assert bars.count()==2
        for i in range(2):
            dims=[float(bars.nth(i).get_attribute(a)) for a in ['width','height']]
            assert all(abs(a-b)<1e-7 for a,b in zip(dims,([156+t,3] if face=='front' else [3,156+t]))),dims
        print(key,t,shift,fb,flush=True)
    check(18);apply(10);check(10)
    if face=='front':
        assert loc('[data-result30=ring]').count()==1
        loc('#shell29').screenshot(path=out/(key+'-ring.png'))
    apply(24);check(24)
    if face=='front':
        assert loc('[data-result30=rebate]').count()==1
        p.click('#wallUndo29');check(10)
        p.click('#wallRedo29');check(24)
    pick(perp);apply(10);pick(face);check(24,True)
    loc('#shell29').screenshot(path=out/(key+'-24.png'))
    data=save()
    (out/(key+'-design.json')).write_bytes(data)
    d=json.loads(data)
    assert d['panels_mm']=={face:24,perp:10} and d['base']['params']==raw
    p.click('#wallExit29')
    ed.choose(p,data,True);expect(loc('#shell29')).to_be_visible();check(24,True)
    assert save()==data
    p.click('#wallExit29')
    if face in ['front','left']:
        d['base']['params'].update(dict(px=376,py=195) if face=='front' else dict(px=92,py=195,pl=310))
        ed.choose(p,json.dumps(d).encode(),True)
        expect(loc('[role=alert]').filter(has_text='projections overlap' if name=='Full' else 'Проекции трубы')).to_be_visible()
        assert not loc('#shell29').count()
        p.keyboard.press('Escape')
    assert download(p)==origin
    print(key,'PASS',flush=True)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for spec in sys.argv[3:] or ['Car-front','Car-left','Car-right','Car-top','Car-bottom','Full-front','Home-top']:
        name,face=spec.split('-')
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:run(p,name,face)
    br.close()
