"""D28-30/31. Open the offline product, not an isolated component."""
# SPDX-License-Identifier: AGPL-3.0-only
from pathlib import Path
import os,sys,json,importlib,math
import browser
from browser import local_app,download,params
from playwright.sync_api import sync_playwright,expect
ui=importlib.import_module("driver-shape")
site,out=map(Path,sys.argv[1:3])
edition=sys.argv[3]
out.mkdir(exist_ok=True,parents=True)
if edition!='Full':browser.HTML='IRIS-'+edition+'.html'
def tab(p,title):
    p.get_by_text(title,exact=True).filter(visible=True).first.click()
    ui.tick(p)
def run(p):
    p.set_default_timeout(16000)
    for k in ['iwProject','iwClose','go20_box','qw']:p.click('#'+k)
    tab(p,'Канал')
    def save(name):
        data=download(p)
        (out/(name+'.json')).write_bytes(data)
        (out/(name+'.csv')).write_bytes(download(p,'csv'))
        print(name,p.inner_text('#metrics').replace('\n',' / '),flush=True)
        return params(data)
    q=save('folded')
    def check(q,lang='ru',name=None):
        values=p.evaluate("""q=>{
          const g=q.free?traceMaze(q):Maze.structure(q);
          const r=simulateLine(ProjectInputs2.prepare(q,{}),g);
          return [g.path,r.quarter,r.lengthMm,r.leff,r.lineHz,r.wave.engine]
        }""",q)
        points,f,L,eff,peak,engine=values
        axis=sum(math.hypot(a['x']-b['x'],a['z']-b['z']) for a,b in zip(points,points[1:]))
        ideal=q['speed']*250/axis
        assert abs(axis-L)<1e-6 and abs(L-eff)<1e-6 and abs(f-ideal)<1e-8,values
        def fmt(x,d=2):
            s=f'{x:.{d}f}' if x else '—'
            return s.replace('.',',') if lang=='ru' else s
        exp=[fmt(axis/1000,3),fmt(ideal),fmt(ideal*3),fmt(peak)]
        panel=p.locator('#qwPanel21')
        actual=panel.locator('strong').all_text_contents()
        assert exp==actual,(exp,actual)
        assert ('Гц' if lang=='ru' else 'Hz') in panel.inner_text()
        assert not panel.evaluate("""e=>{
          const r=e.getBoundingClientRect(),t=e.parentElement.getBoundingClientRect();
          return r.left<t.left-1||r.right>t.right+1||[...e.querySelectorAll('.stat,strong')].some(el=>
            el.scrollWidth>el.clientWidth+1||el.getBoundingClientRect().bottom>r.bottom+1)
        }"""),(panel.inner_text(),panel.bounding_box())
        if name:p.locator('.monitor').screenshot(path=str(out/(name+'.png')))
        print('OK',engine,lang,L,q['speed'],actual,flush=True)
        return actual
    def runs(n):
        p.click(f'#qwRuns26 button[data-runs="{n}"]')
        ui.tick(p)
        expect(p.locator(f'#qwRuns26 button[data-runs="{n}"]')).to_have_attribute('aria-pressed','true')
    check(q,name='folded')
    if edition=='Car':
        p.screenshot(path=str(out/'overview.png'))
        p.focus('#qwPanel21')
        p.press('#qwPanel21','Enter')
        expect(p.locator('#modalContent')).to_contain_text('3c/(4L)')
        p.locator('#dialog').screenshot(path=str(out/'help.png'))
        p.click('#close')
        assert params(download(p))==q
        # Edit while the field still has focus, including an obstructed path.
        field=p.locator('#fp_x2')
        old=q['boards'][0]['x2']
        for x in (q['w']-q['t'],old-18,old):
            field.fill(str(x));ui.tick(p)
            expect(field).to_be_focused()
            if x==q['w']-q['t']:
                assert p.locator('#csv').is_disabled()
                assert p.locator('#qwPanel21 strong').all_text_contents()==['—']*4
            else:
                trial=json.loads(json.dumps(q))
                trial['boards'][0]['x2']=x
                check(trial)
        field.press('Tab');ui.tick(p)
        assert params(download(p))==q
    runs(1)
    straight=save('run1')
    check(straight)
    assert abs(straight['w']-straight['t']-564.14)<1e-6
    if edition=='Car':
        for i in [2,3]:
            runs(i);check(save('run'+str(i)))
        runs(1)
    tab(p,'Корпус')
    p.fill('#v_w',str(1715+straight['t']));ui.tick(p)
    expect(p.locator('#v_w')).to_be_focused()
    long=dict(straight,w=1715+straight['t'])
    assert check(long)[:3]==['1,715','50,00','150,00']
    p.press('#v_w','Tab');ui.tick(p)
    tab(p,'Канал')
    check(save('ideal'),name='ideal')
    if edition=='Car':
        field=p.locator('#v_speed')
        field.fill('350');ui.tick(p)
        check(dict(long,speed=350))
        field.press('Tab')
        ui.tick(p)
        changed=save('speed')
        assert changed['speed']==350
        oldcsv=download(p,'csv')
        runs(3)
        ui.opening(p,json.loads((out/'speed.json').read_bytes()))
        assert params(download(p))==changed and download(p,'csv')==oldcsv
        check(changed)
    else:changed=long
    p.click('#irisLang29');ui.tick(p)
    check(changed,'en',name='english')
    if edition=='Car':
        p.click('#qwPanel21')
        expect(p.locator('#modalContent')).to_contain_text('350.00 m/s')
        p.click('#close')
        for w in [1211,946,393]:
            p.set_viewport_size(dict(width=w,height=920))
            ui.tick(p)
            check(changed,'en',name='en-'+str(w))
        p.set_viewport_size(dict(width=1500,height=980));ui.tick(p)
        p.click('#irisLang29');ui.tick(p)
        ui.opening(p,json.loads((out/'folded.json').read_bytes()))
        p.click('#go20_box');tab(p,'Канал')
        p.click('#template');ui.tick(p)
        templ=save('template')
        assert not templ['free']
        check(templ)
        tab(p,'Корпус')
        p.click('#bh');ui.tick(p)
        assert p.locator('#qwPanel21').count()==0
        p.click('#vented');ui.tick(p)
        assert p.locator('#qwPanel21').count()==0
    print('PASS',edition,flush=True)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    with local_app(br,site) as p:run(p)
    br.close()
