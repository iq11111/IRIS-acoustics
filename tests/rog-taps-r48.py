# SPDX-License-Identifier: AGPL-3.0-only
"""Actual offline QW workflow, modal SI export and physical mounting."""
from pathlib import Path
import os,sys,json,importlib
from playwright.sync_api import sync_playwright,expect
from browser import download
from elbow import watch
ed=importlib.import_module('editions-ui')
tick=importlib.import_module('driver-shape').tick
site,out=map(Path,sys.argv[1:3])
out.mkdir(parents=True,exist_ok=True)

def run(p,name):
    errors=[]
    p.on('pageerror',lambda e:errors.append(e))
    p.set_default_timeout(6000)
    ed.desk(p)
    p.click('#go20_box')
    watch(p.locator('#fold3d'))
    p.click('#qw')
    tick(p)
    p.locator('[data-do="line"]:visible').first.click()
    expect(p.locator('#rogCompare48')).to_have_count(0)
    p.click('#rogLaunch')
    p.fill('#rog_tap','800')
    p.click('#rogApply')
    tick(p)
    if name=='Full':p.select_option('#irisLang29Menu','en')
    button=p.locator('#rogCompare48')
    expect(button).to_have_text('Compare positions' if name=='Full' else 'Сравнить положения')
    def save(key):
        a,b=download(p),download(p,'csv')
        (out/(name+'-'+key+'.json')).write_bytes(a)
        (out/(name+'-'+key+'.csv')).write_bytes(b)
        return a,b
    base=save('start')
    q=json.loads(base[0])['params']
    assert q['flare']=='rogozhin-v1' and abs(q['x']-q['t']-800)<1e-9
    button.click()
    def compare():
        p.fill('#tap48A','500.25' if name=='Full' else '500,25')
        p.fill('#tap48B','1100')
        p.click('#calc48')
        assert not p.inner_text('#warn48'),p.inner_text('#warn48')
        expect(p.locator('#chart48 path')).to_have_count(5)
    p.fill('#tap48A','1')
    p.fill('#tap48B','1510')
    p.click('#calc48')
    assert all(k+' ·' in p.inner_text('#warn48') for k in 'AB')
    assert not p.locator('[data-apply="A"],[data-apply="B"]').count()
    p.locator('#taps48').screenshot(path=out/(name+'-blocked.png'))
    p.keyboard.press('Escape')
    assert (download(p),download(p,'csv'))==base
    button.click()
    if name=='Car':
        p.fill('#tap48A','600,25')
        p.click('#calc48')
        p.click('#taps48 summary')
        assert '6.24e-6' in p.inner_text('#taps48 details')
        p.locator('#taps48 details').screenshot(path=out/'Car-edge.png')
        with p.expect_download() as witness:p.click('#save48')
        (out/'Car-edge.json').write_bytes(witness.value.path().read_bytes())
    compare()
    for n in [1,5,3]:p.click('[data-hz="'+str(n)+'"]')
    print(name,p.inner_text('#hz48'),p.inner_text('#data48'),flush=True)
    p.locator('#taps48').screenshot(path=out/(name+'-study.png'))
    for j in [1,2,3,4,5]:
        p.select_option('#metric48',index=j)
        expect(p.locator('#chart48 path')).to_have_count(5)
    with p.expect_download() as data:p.click('#save48')
    raw=data.value.path().read_bytes()
    (out/(name+'-taps.json')).write_bytes(raw)
    p.click('#close48')
    assert (download(p),download(p,'csv'))==base
    button.click()
    compare()
    p.click('[data-apply="A"]')
    tick(p)
    a,b=save('moved')
    changed=json.loads(a)['params']
    assert changed==dict(q,x=q['t']+500.25) and b!=base[1]
    err=p.locator('#fold3d').evaluate("""(c,q)=>{
       const d=c.testProjection,j=d.project(q.x,q.y,q.depth);
       return Math.hypot(j[0]-d.motor[0],j[1]-d.motor[1])
    }""",changed)
    assert err<1e-7
    p.screenshot(path=out/(name+'-moved.png'))
    for key,expected in [('Control+z',base),('Control+Shift+z',(a,b))]:
        p.keyboard.press(key)
        tick(p)
        assert (download(p),download(p,'csv'))==expected
    p.click('#rogCompare48')
    p.click('[data-apply="third"]')
    tick(p)
    assert abs(json.loads(download(p))['params']['x']-q['t']-1000)<1e-8
    ed.choose(p,a,True)
    tick(p)
    assert (download(p),download(p,'csv'))==(a,b)
    assert not errors,errors
    print('PASS',name,flush=True)

with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for name in sys.argv[3:] or ['Car','Full','Home']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:run(p,name)
    br.close()
