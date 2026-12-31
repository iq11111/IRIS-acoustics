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
    button=p.locator('#rogBend50')
    expect(button).to_have_text('Rounded return' if name=='Full' else 'Разворот с радиусом')
    base=(download(p),download(p,'csv'))
    for ext,data in zip(['json','csv'],base):(out/(name+'-start.'+ext)).write_bytes(data)
    def save():
        with p.expect_download() as event:p.click('#save50')
        return event.value.path().read_bytes()
    def change(r,ok=True):
        p.fill('#r50',r)
        assert p.is_disabled('#save50')
        p.click('#set50')
        assert bool(p.inner_text('#err50'))!=ok,p.inner_text('#err50')
    button.click()
    zero=save()
    for r in ['9.001','-2','']:
        change(r,False)
        assert save()==zero
    change('4.5' if name=='Full' else '4,5')
    mid=save()
    (out/(name+'-mid.json')).write_bytes(mid)
    change('9')
    a=save()
    assert json.loads(a)['cases'][0]==json.loads(zero)['cases'][0]
    (out/(name+'-bend.json')).write_bytes(a)
    p.locator('#freq50').press('ArrowRight')
    print(name,p.inner_text('#view50'),flush=True)
    p.locator('#bend50').screenshot(path=out/(name+'-bend.png'))
    p.keyboard.press('Control+z')
    assert save()==mid
    p.click('#next50')
    assert save()==a
    change('0')
    assert save()==zero
    p.keyboard.press('Escape')
    assert (download(p),download(p,'csv'))==base
    ed.choose(p,base[0],True)
    tick(p)
    p.locator('[data-do="line"]:visible').first.click()
    button.click()
    def restore(raw):
        with p.expect_file_chooser() as req:p.click('#open50')
        req.value.set_files(dict(name='study.json',mimeType='application/json',buffer=raw))
    doc=json.loads(a)
    doc['source']['t']=20
    restore(json.dumps(doc).encode())
    expect(p.locator('#err50')).not_to_be_empty()
    assert save()==zero
    restore(a)
    expect(p.locator('#r50')).to_have_value('9')
    assert save()==a
    p.click('#close50')
    assert (download(p),download(p,'csv'))==base
    assert not errors,errors
    print(name,'PASS',flush=True)

with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for name in sys.argv[3:] or ['Car','Full','Home']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:run(p,name)
    br.close()
