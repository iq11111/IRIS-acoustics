# SPDX-License-Identifier: AGPL-3.0-only
import importlib, sys, os, json, math, re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from browser import download
ed=importlib.import_module('editions-ui')
ui=importlib.import_module('driver-shape')
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
def run(p,name):
    ed.desk(p)
    en=name=='Full'
    fixture=json.loads(Path(__file__).with_name('panel-shell-r29.json').read_bytes())
    fixture['params'].update(vent=True,project='R31',portWall26='back',px=425,py=136)
    ui.opening(p,fixture)
    p.click('#go20_box')
    if en:p.select_option('#irisLang29Menu','en')
    src=download(p)
    csv=download(p,'csv')
    (out/(name+'-base.json')).write_bytes(src)
    (out/(name+'-base.csv')).write_bytes(csv)
    q=json.loads(src)['params']
    assert (q['px'],q['py'],q['portWall26'],q['pl'])==(425,136,'back',174)
    p.click('#wallOpen29')
    loc=p.locator
    dlg=loc('#shell29')
    expect(dlg).to_be_visible()
    pick=lambda f:p.select_option('#wallFace29',f)
    pick('back')
    v=loc('#vent31')

    def apply(t):
        p.fill('#wallValue29',str(t))
        p.click('#wallApply29')
    def save():
        with p.expect_download() as job:p.click('#wallSave29')
        return job.value.path().read_bytes()
    def check(b,left=18,density=None):
        expect(loc('#wallError29')).to_have_text('')
        expect(loc('#response30')).to_contain_text('tube opening' if en else 'под трубу')
        assert not loc('#assume30,[data-result30=f]').count()
        assert loc('#preview29 g[data-face=back] circle').count()==2
        text=v.inner_text().replace(',','.')
        length=156+b
        target=343/(2*math.pi)*math.sqrt(math.pi*.035**2/((length+51.24)*.001*(.474*.354*.374-q['disp']/1000-math.pi*.038**2*.156)))
        assert abs(float(re.search(r'Fb ([0-9.]+)',text)[1])-target)<.00501,text
        for key in [str(length)+' ',str(length+51.24),'Ø76 · '+str(407+left)+' × 136','0.70769','218 ']:
            assert key in text,(key,text)
        expect(loc('#wallStats29')).to_contain_text(str(492+left)+' × 390 × '+str(392+b))
        if density:
            kg=math.pi*(.038**2-.035**2)*length/1000*density
            assert str(round(kg,4)) in text,text
        print(name,b,left,density,text.splitlines()[0],flush=True)
    check(18)
    p.fill('#density31','1400')
    apply(10);check(10,18,1400)
    loc('#shell29').screenshot(path=out/(name+'-rear10.png'))
    p.click('#wallUndo29');check(18)
    expect(loc('#density31')).to_have_value('')
    p.click('#wallRedo29');check(10,18,1400)
    apply(24);check(24,18,1400)
    pick('left');apply(10);pick('back');check(24,10,1400)
    pick('left');apply(24);pick('back');check(24,24,1400)
    apply(91);expect(loc('#wallError29')).not_to_be_empty()
    p.click('#wallCancel29');check(24,24,1400)
    p.fill('#density31','-5')
    p.click('#wallApply29')
    expect(loc('#wallError29')).not_to_be_empty()
    p.click('#wallCancel29');check(24,24,1400)
    loc('#response30').screenshot(path=out/(name+'-mass.png'))
    data=save()
    (out/(name+'-design.json')).write_bytes(data)
    d=json.loads(data)
    assert d['schema']=='iris.vented-panels/1' and d['panels_mm']==dict(back=24,left=24) and d['tube_kg_m3']==1400
    assert d['base']['params']==q
    p.click('#wallExit29')
    assert download(p)==src and download(p,'csv')==csv
    ed.choose(p,data,True);expect(dlg).to_be_visible();check(24,24,1400)
    loc('#shell29').screenshot(path=out/(name+'-rear24.png'))
    assert save()==data
    p.click('#wallExit29')
    d['base']['params'].update(px=212,py=195,pl=300)
    (out/(name+'-collision.json')).write_text(json.dumps(d,ensure_ascii=False),encoding='utf-8')
    ed.choose(p,json.dumps(d).encode(),True)
    err=loc('[role=alert]').filter(has_text='projections overlap' if en else 'Проекции трубы')
    expect(err).to_be_visible()
    p.screenshot(path=out/(name+'-collision.png'))
    p.keyboard.press('Escape')
    assert not dlg.count()
    assert download(p)==src and download(p,'csv')==csv
    print(name,'PASS undo redo reject cancel reopen and base intact')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for name in sys.argv[3:] or ['Car','Full','Home']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:
            run(p,name)
    br.close()
