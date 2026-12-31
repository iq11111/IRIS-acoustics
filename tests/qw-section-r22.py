"""D28-32. Run against the offline product with an empty browser profile."""
# SPDX-License-Identifier: AGPL-3.0-only
from pathlib import Path
import os,sys,json,importlib
import browser
from browser import local_app,download,params
from playwright.sync_api import sync_playwright,expect
ui=importlib.import_module("driver-shape")
site,out=map(Path,sys.argv[1:3])
edition=sys.argv[3]
out.mkdir(exist_ok=True,parents=True)
if edition!='Full':browser.HTML='IRIS-'+edition+'.html'

def run(p):
    p.set_default_timeout(19000)
    for k in ['iwProject','iwClose','go20_box','qw']:p.click('#'+k)
    def tab():
        p.get_by_text('Канал',exact=True).filter(visible=True).first.click()
        ui.tick(p)
    tab()
    panel=p.locator('#qwPanel21')
    section=panel.locator('.section22')
    def check(name,*terms):
        text=section.inner_text()
        for t in terms:assert t in text,(t,text)
        assert panel.locator('strong').count()==4
        assert not panel.evaluate("""e=>[e,...e.querySelectorAll('span')].some(n=>n.scrollWidth>n.clientWidth+1)""")
        print(name,text.replace('\n',' / '),flush=True)
        p.locator('.monitor').screenshot(path=str(out/(name+'.png')))
    def save(name):
        raw=download(p)
        (out/(name+'.json')).write_bytes(raw)
        csv=download(p,'csv')
        (out/(name+'.csv')).write_bytes(csv)
        assert len(csv.splitlines())==514
        return params(raw),csv
    check('folded','734,98 см²','196,52 × 374 мм','ΣSd 490 см²','Smin/ΣSd 1,5')
    save('folded')
    field=p.locator('#fp_x2')
    if edition=='Car':
        field.fill('564.14');ui.tick(p)
        assert p.locator('#csv').is_disabled() and 'Smin' not in section.inner_text()
        check('blocked','проходимость')
    field.fill('476.14');ui.tick(p)
    expect(field).to_be_focused()
    check('turn','329,12 см²','88 × 374 мм','0,67')
    field.press('Tab');ui.tick(p)
    q,csv=save('turn')
    assert q['boards'][0]['x2']==476.14
    panel.press('Enter')
    body=p.locator('#modalContent')
    expect(body).to_contain_text('поворот 1')
    expect(body).to_contain_text('Устье · 196,53 × 374 мм')
    if edition=='Car':
        # The project grid is sampled at full precision, independently inspect the exported velocity.
        rows=[[float(v.replace(',','.')) for v in line.split(';')[:6]] for line in csv.decode('utf-8-sig').splitlines()[1:]]
        cutoff=p.evaluate('q=>simulateLine(ProjectInputs2.prepare(q,{}),traceMaze(q)).limitHz',q)
        f,*_,v=max((r for r in rows if r[0]<min(cutoff,q['speed']*500/(q['h']-2*q['t']))),key=lambda r:r[5])
        def n(x):return f'{x:.2f}'.rstrip('0').rstrip('.').replace('.',',')
        expect(body).to_contain_text(n(v)+' м/с пик при '+n(f)+' Гц')
        expect(body).to_contain_text(n(q['volts'])+' V RMS')
        print('CSV peak',v,f,q['volts'],flush=True)
        p.locator('#dialog').screenshot(path=str(out/'details.png'))
    p.click('#close')
    p.click('#go20_speaker');p.click('#s9_ts')
    sd=p.locator('#v_sd')
    sd.fill('300');ui.tick(p)
    expect(sd).to_be_focused()
    check('smaller','329,12 см²','ΣSd 300 см²','Smin/ΣSd 1,1')
    sd.press('Tab');ui.tick(p)
    small,curves=save('smaller')
    assert small['sd']==300 and csv!=curves
    if edition=='Car':
        ui.opening(p,json.loads((out/'turn.json').read_bytes()))
        check('reopen','ΣSd 490 см²','0,67')
        assert params(download(p))==q and download(p,'csv')==csv
        ui.opening(p,json.loads((out/'smaller.json').read_bytes()))
        assert params(download(p))==small and download(p,'csv')==curves
    p.click('#irisLang29');ui.tick(p)
    check('english','329.12 cm²','88 × 374 mm','ΣSd 300 cm²','Smin/ΣSd 1.1')
    if edition=='Car':
        panel.click()
        expect(body).to_contain_text('turn 1')
        expect(body).to_contain_text('one active driver')
        p.click('#close')
        for w in [1211,946,393]:
            p.set_viewport_size(dict(width=w,height=920));ui.tick(p)
            check('en-'+str(w),'329.12 cm²')
        p.set_viewport_size(dict(width=1500,height=980));ui.tick(p)
        p.click('#irisLang29');ui.tick(p)
        ui.opening(p,json.loads((out/'folded.json').read_bytes()))
        p.click('#go20_box');tab()
        for n in [1,2,3]:
            p.click(f'#qwRuns26 button[data-runs="{n}"]');ui.tick(p)
            save('run'+str(n))
            check('run'+str(n),'ΣSd 490 см²','374 мм')
        ui.opening(p,json.loads((out/'folded.json').read_bytes()))
        p.click('#go20_box');tab()
        p.click('#template');ui.tick(p)
        templ,_=save('template')
        assert not templ['free']
        check('template','734,98 см²','196,52 × 374 мм')
        p.get_by_text('Корпус',exact=True).filter(visible=True).first.click()
        p.click('#bh');ui.tick(p)
        expect(p.locator('#metrics')).to_contain_text('неприменимо')
        p.click('#vented');ui.tick(p)
        assert not p.locator('.section22').count()
    print('PASS',edition,flush=True)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    with local_app(br,site) as p:run(p)
    br.close()
