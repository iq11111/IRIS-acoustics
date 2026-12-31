# SPDX-License-Identifier: AGPL-3.0-only
"""Offline Chromium, R29 document and a real per-face change. No internal app API."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json,os,sys,importlib,math
ed=importlib.import_module('editions-ui')
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
def run(p,name):
    ed.desk(p)
    en=name=='Full'
    if en:p.select_option('#irisLang29Menu','en')
    base=json.loads(Path(__file__).with_name('panel-shell-r29.json').read_bytes())
    doc={'schema':'iris.sealed-panels/1','base':base,'panels_mm':{'left':10,'right':24,'front':10}}
    card=p.locator('#response30')
    def select(f):p.select_option('#wallFace29',f)
    def read(k):
        return float(p.locator('[data-result30="'+k+'"]').inner_text().split()[0].replace(',','.'))
    def apply(t):
        p.fill('#wallValue29',str(t));p.click('#wallApply29')
        expect(p.locator('#wallError29')).to_have_text('')
    def save():
        with p.expect_download() as job:p.click('#wallSave29')
        return job.value.path().read_bytes()
    def open_doc(data):
        ed.choose(p,data,True)
        expect(card).to_be_visible()
        assert not p.locator('[data-result30=f]').count()
    def close():
        p.click('#wallExit29')
        expect(p.locator('#shell29')).to_have_count(0)
    def shot(s):
        card.scroll_into_view_if_needed()
        card.screenshot(path=out/(name+'-'+s+'.png'))
    def exact(t):
        D=4e9*(t/1000)**3/(12*(1-.3**2))
        f=math.pi/2*math.sqrt(D/(720*t/1000))*(1/.474**2+1/.374**2)
        # Independent Navier coefficient evaluated offline for the reference case.
        w=56.37438639682822*(18/t)**3
        for k,x in [('d',D),('f',f),('w',w),('plate',.508*.374*(t/1000)*720)]:
            assert abs(read(k)-x)<.000501,(t,k,read(k),x)
        return tuple(read(k) for k in ('d','f','w','plate','shell'))
    open_doc(json.dumps(doc).encode())
    expect(card).to_contain_text('cutout' if en else 'вырезом')
    assert read('ring')==.103
    shot('ring')
    select('top')
    assert not p.locator('[data-result30=d]').count()
    p.click('#assume30')
    expect(card).to_contain_text('1 Pa' if en else '1 Па')
    ref=exact(18)
    apply(10);thin=exact(10);shot('10')
    apply(24);thick=exact(24);shot('24')
    assert thin[-1]<ref[-1]<thick[-1]
    p.click('#wallUndo29');assert exact(10)==thin
    p.click('#wallRedo29');assert exact(24)==thick
    select('right')
    expect(card).to_contain_text('15')
    assert not p.locator('[data-result30=f],[data-result30=w]').count()
    assert read('d')==thick[0]
    shot('thick')
    select('front');apply(24)
    assert not p.locator('[data-result30=d],[data-result30=ring]').count()
    assert read('rebate')==.077
    shot('rebate')
    raw=save()
    doc['panels_mm'].update(front=24,top=24)
    assert json.loads(raw)==doc
    (out/(name+'-plate.json')).write_bytes(raw)
    close();open_doc(raw);select('top')
    expect(p.locator('#assume30')).to_have_attribute('aria-pressed','false')
    p.click('#assume30');assert exact(24)[:4]==thick[:4]
    assert save()==raw
    p.click('#wallReset29')
    assert exact(18)[:4]==ref[:4]
    p.click('#wallUndo29')
    assert save()==raw
    close()
    if not en:
        for tag in ['mdf','ply','absent']:
            data=json.loads(raw);q=data['base']['params']
            if tag=='absent':del q['elastic']
            else:q['panel31']=tag
            open_doc(json.dumps(data).encode());select('top')
            if tag=='mdf':
                assert exact(24)[:4]==thick[:4]
                assert not p.locator('#assume30').count()
            else:
                assert not p.locator('[data-result30=d],#assume30').count()
                expect(card).to_contain_text('Фанера' if tag=='ply' else 'Недостаточно')
            assert json.loads(save())==data
            close()
    print(name,'PASS 18,10,24 nm and kg, history, front and thick refusal, JSON',ref,thin,thick)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for name in sys.argv[3:] or ['Car','Full']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:
            run(p,name)
    br.close()
