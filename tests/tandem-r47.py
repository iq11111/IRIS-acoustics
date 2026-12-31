# SPDX-License-Identifier: AGPL-3.0-only
"""Synthetic measured gas volumes in a real R29 source. No app hooks."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json,os,sys,importlib
from browser import download
from isobaric import opening
ed=importlib.import_module('editions-ui')
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
def run(p,name):
    errors=[]
    p.on('pageerror',lambda e:errors.append(e))
    p.set_default_timeout(6000)
    ed.desk(p)
    opening(p,json.loads(Path(__file__).with_name('panel-shell-r29.json').read_bytes()))
    p.click('#go20_box')
    en=name=='Full'
    if en:p.select_option('#irisLang29Menu','en')
    before=download(p),download(p,'csv')
    def export(k):
        with p.expect_download() as job:p.click('#'+k+'47')
        return job.value.path().read_bytes()
    def apply(ok):
        p.click('#apply47')
        why=p.inner_text('#error47')
        assert bool(why)!=ok,why
        assert p.is_disabled('#save47')!=ok
        if not ok:
            assert not p.is_visible('#plot47')
            print('reject',why)
    def close():
        p.click('#exit47')
        expect(p.locator('#study47')).to_have_count(0)
    p.click('#inner47')
    assert ('Internal tandem' if en else 'Внутренний тандем') in p.inner_text('#title47')
    for key,value in [('length_mm',160),('bore_mm',300),('wall_mm',18),('projection_mm',8),('clear_mm',10)]:
        p.fill('#'+key+'47',str(value))
    apply(False)
    p.fill('#link_L47','9.558' if en else '9,558')
    p.fill('#rear_L47','45.221')
    apply(True)
    for wire in ['series','parallel']:
        if wire=='parallel':
            p.select_option('#wire47',wire)
            apply(True)
        raw=export('save')
        data=export('response')
        assert json.loads(raw)['design']['wiring']==wire
        r=json.loads(data)
        assert r['network']['connection']==wire and len(r['rows'])==129
        assert r['rows'][0]['radiation'][0]['id']=='h2'
        assert not p.locator('#study47 [data-do="svg"]').count()
        (out/(name+'-'+wire+'.json')).write_bytes(raw)
        (out/(name+'-'+wire+'-si.json')).write_bytes(data)
        print(name,wire,p.inner_text('#read47'))
    p.click('#undo47')
    assert p.input_value('#wire47')=='series'
    p.click('#redo47')
    assert export('response')==data
    p.focus('#point47');p.keyboard.press('End')
    assert '200' in p.inner_text('#read47')
    p.locator('#study47 summary').click()
    rings=p.locator('#front47 circle')
    assert [float(v.get_attribute('r')) for v in rings.all()]==[168,150,137.5,115]
    assert all((v.get_attribute('cx'),v.get_attribute('cy'))==('212','195') for v in rings.all())
    p.locator('#front47').screenshot(path=out/(name+'-front.png'))
    p.locator('#study47 summary').click()
    p.locator('#plot47').screenshot(path=out/(name+'-plot.png'))
    p.locator('#study47').evaluate('d=>d.scrollTop=0')
    p.locator('#study47').screenshot(path=out/(name+'-study.png'))
    p.locator('#section47').screenshot(path=out/(name+'-drawing.png'))
    if name=='Car':
        p.fill('#length_mm47','150')
        assert not p.input_value('#rear_L47') and not p.input_value('#link_L47')
        apply(False)
        p.click('#reset47')
        p.fill('#link_L47','18');apply(False)
        p.click('#reset47')
        assert export('response')==data
    p.keyboard.press('Escape')
    expect(p.locator('#study47')).to_have_count(0)
    assert (download(p),download(p,'csv'))==before
    p.reload()
    p.click('#go20_box')
    ed.choose(p,raw,True)
    expect(p.locator('#section47')).to_be_visible()
    assert export('response')==data
    assert json.loads(export('save'))==json.loads(raw)
    close()
    assert (download(p),download(p,'csv'))==before
    assert not errors,errors
    print('PASS',name)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for name in sys.argv[3:] or ['Car','Full','Home']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:run(p,name)
    br.close()
