# SPDX-License-Identifier: AGPL-3.0-only
"""Actual offline QW workflow, modal SI export and linear area comparison."""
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
    if name=='Full':p.select_option('#irisLang29Menu','en')
    button=p.locator('#linear51')
    expect(button).to_have_text('Straight QW · variable area' if name=='Full' else 'Прямой ЧВ · переменное сечение')
    if name=='Car':
        doc=json.loads(download(p))
        doc['params'].update(sd=65,diam=130,cut=110,depth=68,driverDepth=68,disp=.25,vas=9,fs=60,name='R51 synthetic 130')
        ed.choose(p,json.dumps(doc).encode(),True)
        tick(p)
        p.locator('[data-do="line"]:visible').first.click()
    base=(download(p),download(p,'csv'))
    for ext,data in zip(['json','csv'],base):(out/(name+'-start.'+ext)).write_bytes(data)
    button.click()
    def save():
        assert not p.is_disabled('#save51'),(p.inner_text('#err51'),errors)
        with p.expect_download() as event:p.click('#save51')
        return event.value.path().read_bytes()
    def change(values,ok):
        for k,v in values.items():p.fill('#line51'+k,str(v))
        assert p.is_disabled('#save51')
        p.click('#calc51')
        assert bool(p.inner_text('#err51'))!=ok,(p.inner_text('#err51'),errors)
        assert p.is_disabled('#save51')!=ok
    doc=json.loads(save())
    assert doc['profile']['F']==50 and doc['params']['A']==648
    for bad in [0,-100,3]:change({'A':bad},False)
    p.click('#undo51')
    assert json.loads(save())==doc
    change({'A':648,'x':5},False)
    change({'x':570,'L':70},False)
    change({'L':1715,'A':100,'B':300,'D':100} if name=='Car' else {'L':1715},True)
    if name=='Car':assert 'Xmax' in p.inner_text('#dim51')
    a=save()
    (out/(name+'-up.json')).write_bytes(a)
    assert json.loads(a)['profile']['volume_L']==(34.3 if name=='Car' else 138.915)
    p.locator('#probe51').press('End')
    for i in range(4):
        p.select_option('#metric51',index=i)
        expect(p.locator('#graph51 path')).to_have_count(3)
    p.select_option('#metric51',index=0)
    p.locator('#probe51').press('Home')
    p.locator('#study51').screenshot(path=out/(name+'-up.png'))
    p.click('#swap51')
    b=save()
    (out/(name+'-down.json')).write_bytes(b)
    assert json.loads(a)['uniform']==json.loads(b)['uniform']
    assert json.loads(a)['linear']!=json.loads(b)['linear']
    print(name,p.inner_text('#out51'),flush=True)
    p.keyboard.press('Control+z')
    assert save()==a
    p.click('#redo51')
    assert save()==b
    change({'A':200,'B':200} if name=='Car' else {'A':810,'B':810},True)
    uniform=json.loads(save())
    assert uniform['linear']==uniform['uniform']==json.loads(a)['uniform']
    p.keyboard.press('Escape')
    assert (download(p),download(p,'csv'))==base
    ed.choose(p,base[0],True)
    tick(p)
    p.locator('[data-do="line"]:visible').first.click()
    button.click()
    def restore(raw):
        with p.expect_file_chooser() as req:p.click('#open51')
        req.value.set_files(dict(name='linear.json',mimeType='application/json',buffer=raw))
    doc=json.loads(b)
    doc['drive']['diam_mm']=10000
    restore(json.dumps(doc).encode())
    expect(p.locator('#err51')).not_to_be_empty()
    doc=json.loads(b)
    doc['linear']=None
    restore(json.dumps(doc).encode())
    expect(p.locator('#line51A')).to_have_value(str(doc['params']['A']))
    assert save()==b
    p.click('#close51')
    assert (download(p),download(p,'csv'))==base
    assert not errors,errors
    print(name,'PASS',flush=True)

with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for name in sys.argv[3:] or ['Car','Full','Home']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:run(p,name)
    br.close()
