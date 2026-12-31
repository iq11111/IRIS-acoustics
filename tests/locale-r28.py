# SPDX-License-Identifier: AGPL-3.0-only
"""Offline file entry. Pass site folder and a separate evidence folder."""
from pathlib import Path
import importlib,os,sys
from playwright.sync_api import sync_playwright,expect
from browser import download
ed=importlib.import_module("editions-ui")
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
def select(p,id,lang):
    s=p.locator('#'+id)
    expect(s).to_be_visible()
    assert s.locator('option').all_text_contents()==['Русский','English']
    s.select_option(lang)
    expect(p.locator('html')).to_have_attribute('lang',lang)
    expect(p.locator('#'+id)).to_have_value(lang)
    expect(p.locator('#'+id)).to_have_accessible_name('Язык' if lang=='ru' else 'Language')
    assert p.evaluate("localStorage.getItem('iris.ui.language')")==lang
def mobile(p,name,*controls):
    p.set_viewport_size({'width':375,'height':812})
    p.wait_for_timeout(180)
    for css in controls:
        b=p.locator(css).bounding_box()
        assert b and b['x']>=0 and b['x']+b['width']<=376 and b['width']>=24,(css,b)
        assert p.locator(css).evaluate('e=>{const b=e.getBoundingClientRect();return e.contains(e.getRootNode().elementFromPoint(b.x+b.width/2,b.y+b.height/2))}'),css
    p.screenshot(path=out/(name+'.png'))
    p.set_viewport_size(ed.VIEW)
def snapshot(p,product,save=False):
    compact=product=='Compact'
    a,b=(ed.save(p),ed.save(p,'csv')) if compact else (download(p),download(p,'csv'))
    assert len(b.splitlines())==514
    if save:
        for ext,raw in [('json',a),('csv',b)]:
            (out/(product+'.'+ext)).write_bytes(raw)
        print(product,'JSON CSV',ed.sha(a),ed.sha(b))
    return a,b
def desktop(p,name):
    expect(p.locator('#iw20')).to_be_visible()
    p.click('#iwClear')
    p.fill('#iw_qts','0,498');p.fill('#iw_qes','0,558')
    q=p.locator('#iw_qms')
    expect(q).to_have_attribute('placeholder','≈ 4,631')
    select(p,'iwLang29Menu','en')
    expect(q).to_have_value('')
    expect(q).to_have_attribute('placeholder','≈ 4.631')
    assert 'Enter' in q.get_attribute('title')
    expect(p.locator('#iwNext')).to_have_text('Next')
    expect(p.locator('#iwModules3')).to_have_text('Modules 3A')
    mobile(p,name+'-wizard','#iwLang29','#iwLang29Menu','#iwClose')
    q.press('Enter')
    assert abs(float(q.input_value())-4.6314)<1e-12
    select(p,'iwLang29Menu','ru')
    expect(q).to_have_attribute('data-quality-origin','calculated')
    assert abs(float(q.input_value().replace(',','.'))-4.6314)<1e-12
    p.click('#iwProject');p.click('#iwClose')
    p.click('#go20_box');p.click('#vented')
    doc,csv=snapshot(p,name,True)
    select(p,'irisLang29Menu','en')
    assert p.evaluate("irisLanguage.english && irisLanguage.locale==='en-US' && irisLanguage.code==='en'")
    assert p.evaluate("irisLanguage.number(4.25)")=='4.25'
    expect(p.locator('#turnBox25 summary')).to_have_text('Rotate box 90°')
    mobile(p,name+'-box','#irisLang29','#irisLang29Menu')
    assert (doc,csv)==snapshot(p,name)
    p.click('#irisLang29')
    expect(p.locator('#irisLang29Menu')).to_have_value('ru')
    p.evaluate("irisLanguage.set(true)")
    ed.choose(p,doc,True)
    expect(p.locator('#toast')).to_be_visible()
    p.wait_for_timeout(350)
    assert (doc,csv)==snapshot(p,name)
    p.evaluate("irisLanguage.set(false)")
    expect(p.locator('#turnBox25 summary')).to_have_text('Поворот корпуса на 90°')
    assert p.evaluate("irisLanguage.number(4.25)")=='4,25'
    if name=='Car':
        p.click('#go20_box');p.click('#qw')
        expect(p.locator('#qwPanel21')).to_contain_text('Путь, м')
        select(p,'irisLang29Menu','en')
        expect(p.locator('#qwPanel21')).to_contain_text('Path, m')
        expect(p.locator('#qwPanel21')).to_contain_text('cm²')
        p.get_by_text('Duct',exact=True).filter(visible=True).first.click()
        p.click('#transforms23 summary')
        expect(p.locator('#ductOnly26')).to_have_text('Path only · left ↔ right')
        p.click('#ductOnly26')
        expect(p.locator('#mirrorPreview23')).to_contain_text('Z peak')
        p.locator('#dialog').screenshot(path=out/'QW-en.png')
        p.click('#mirrorCancel23')
    print(name,'wizard, old API, RU/EN, reopen PASS')
def compact(p):
    ed.act(p,'model-box.vented').click()
    ed.field(p,'port.length_m').fill('231.5')
    a,b=snapshot(p,'Compact',True)
    select(p,'compactLocale28','en')
    expect(ed.act(p,'save')).to_have_text('Save')
    mobile(p,'Compact-en','#compactLocale28','[data-act=lang]')
    assert snapshot(p,'Compact')==(a,b)
    ed.act(p,'lang').click()
    expect(ed.act(p,'save')).to_have_text('Сохранить')
    ed.field(p,'port.length_m').fill('241')
    ed.choose(p,a)
    expect(ed.field(p,'port.length_m')).to_have_value('231,5')
    assert snapshot(p,'Compact')==(a,b)
    select(p,'compactLocale28','en')
    p.reload()
    expect(p.locator('#compactLocale28')).to_have_value('en')
    print('Compact PASS')
def chooser(p):
    ed.home(p,'ru')
    p.click('[data-lang=en]');ed.home(p,'en')
    expect(p.locator('h1')).to_have_text('Choose your IRIS edition')
    assert all(a.get_attribute('href').endswith('#en') for a in p.locator('a.open').all())
    mobile(p,'chooser-en','[data-lang=en]','[data-lang=ru]')
    ed.home(p,'en')
    p.click('[data-lang=ru]');ed.home(p,'ru')
    print('chooser PASS')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for name in sys.argv[3:] or ['Full','Car','Home','Compact','chooser']:
        fname='index.html' if name=='chooser' else ed.PRODUCTS[name]['file']
        with ed.window(br,(site/fname).resolve().as_uri()) as p:
            print('Checking',name)
            if name=='Compact':compact(p)
            elif name=='chooser':chooser(p)
            else:desktop(p,name)
    br.close()
