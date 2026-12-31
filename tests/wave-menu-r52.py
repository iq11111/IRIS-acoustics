# SPDX-License-Identifier: AGPL-3.0-only
"""R52. Capture the previous build first. Compare the real user exports offline."""
from pathlib import Path
import sys,os,json,importlib
from playwright.sync_api import sync_playwright,expect
from browser import download
ed=importlib.import_module('editions-ui')
tick=importlib.import_module('driver-shape').tick
site,out=map(Path,sys.argv[1:3])
out.mkdir(parents=True,exist_ok=True)

def export(p,folder,key):
    a,b=download(p),download(p,'csv')
    assert len(b.splitlines())==514
    (folder/(key+'.json')).write_bytes(a)
    (folder/(key+'.csv')).write_bytes(b)
    return a,b

def capture(br):
    for kind in ['qw','bh','horn','rog']:
        with ed.window(br,(site/ed.PRODUCTS['Car']['file']).resolve().as_uri()) as p:
            ed.desk(p)
            p.click('#go20_box')
            p.click('#qw' if kind=='rog' else '#'+kind)
            tick(p)
            if kind=='rog':
                p.locator('[data-do="line"]:visible').first.click()
                p.click('#rogLaunch');p.fill('#rog_tap','800');p.click('#rogApply')
                tick(p)
            a,b=export(p,out,kind)
            q=json.loads(a)['params']
            assert (q['horn'] and not q['fold']) if kind=='horn' else q['fold']==('qw' if kind=='rog' else kind)
            if kind=='rog':assert q['flare']=='rogozhin-v1'
            print('captured',kind,len(a),len(b),flush=True)
def check(br,old):
    def prior(key):
        return tuple((old/(key+'.'+ext)).read_bytes() for ext in ['json','csv'])
    for name,width,kind in [('Car',375,'qw'),('Full',1440,'bh'),('Home',393,'horn'),('Compact',375,None)]:
        if len(sys.argv)>4 and name not in sys.argv[4:]:continue
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:
            p.set_default_timeout(8000)
            p.set_viewport_size(dict(width=width,height=875))
            loc=p.locator
            if not kind:
                expect(loc('[data-act="open"]')).to_be_visible()
                expect(loc('.wave52,#linear51,[data-kind="bh"],#bh,#qw,#horn')).to_have_count(0)
                print('Compact PASS',flush=True)
                continue
            en=name=='Full'
            if en:p.click('#iwLang29')
            p.click('#iwProject')
            p.click('#iwNext')
            group=loc('.iwKinds .wave52')
            summary=group.locator('summary')
            expect(group).to_have_count(1)
            expect(summary).to_contain_text('Waveguides' if en else 'Волноводы')
            expect(loc('.iwKinds>button')).to_have_count(6)
            expect(loc('.iwKinds [data-kind]')).to_have_count(9)
            assert not group.evaluate('d=>d.open')
            selected=loc('.iwKinds [aria-pressed=true]').get_attribute('data-kind')
            summary.press('Enter')
            assert group.evaluate('d=>d.open')
            expect(group.locator('button')).to_have_count(3)
            expect(group).to_contain_text('separate' if en else 'отдельное')
            assert loc('.iwKinds [aria-pressed=true]').get_attribute('data-kind')==selected
            assert group.evaluate('d=>d.scrollWidth<=d.clientWidth+1 && d.getBoundingClientRect().right<=innerWidth')
            p.keyboard.press('Tab')
            expect(group.locator('[data-kind=qw]')).to_be_focused()
            pick="bh" if name=="Car" else kind
            button=group.locator('[data-kind='+pick+']')
            button.press('Space')
            expect(button).to_have_attribute('aria-pressed','true')
            summary.press('Space')
            expect(summary.locator('.chosen52.'+pick)).to_be_visible()
            summary.press('Enter')
            loc('.iwKinds').screenshot(path=out/(name+'-wizard.png'))
            p.click('#iwNext');p.click('#iwBack')
            expect(button).to_be_visible()
            expect(button).to_have_attribute('aria-pressed','true')
            p.click('#iwNext');p.click('#iwSkip')
            expect(loc('#iwPreview .iwFacts')).to_be_visible(timeout=30000)
            print(name,'preview',p.inner_text('#iwPreview')[:100],flush=True)
            if name=='Car':
                p.click('#iwSkip')
                assert (download(p),download(p,'csv'))==prior('qw')
                p.click('#go20_box')
                p.click('#qw')
            else:
                p.click('#iwNext')
                expect(loc('#iw20')).to_have_count(0)
                applied=json.loads(download(p))['params']
                assert (applied['horn'] and not applied['fold']) if kind=='horn' else applied['fold']==kind
                p.click('#go20_box')
            tick(p)
            expect(loc('#'+kind)).to_have_attribute('aria-pressed','true')
            panel=loc('#enclosure')
            assert panel.evaluate('n=>n.scrollWidth<=n.clientWidth+1')
            panel.screenshot(path=out/(name+'-panel.png'))
            p.set_viewport_size(ed.VIEW)
            tick(p)
            for key in ([kind,'rog'] if name=='Car' else [kind]):
                a,b=prior(key)
                ed.choose(p,a,True)
                tick(p)
                p.click('#go20_box')
                expect(loc('#'+kind)).to_have_attribute('aria-pressed','true')
                got=export(p,out,key)
                assert got==(a,b),(name,key,'reopen',got[0]==a,got[1]==b)
                header=panel.locator('summary')
                header.press('Enter')
                expect(panel.locator('#'+kind)).to_be_hidden()
                header.press('Enter')
                expect(panel.locator('#'+kind)).to_be_visible()
                assert download(p)==a
                print(name,key,'old JSON and CSV exact',flush=True)
            if name=='Car':
                loc('#bh').press('Enter')
                tick(p)
                expect(loc('#bh')).to_have_attribute('aria-pressed','true')
                after=export(p,out,'to-bh')
                assert json.loads(after[0])['params']['fold']=='bh' and after[1]!=b
                for keypress,target in [('Control+z',(a,b)),('Control+Shift+z',after)]:
                    p.keyboard.press(keypress);tick(p)
                    assert (download(p),download(p,'csv'))==target
                p.click('#qw');tick(p)
                assert json.loads(download(p))['params']==json.loads(a)['params'] and download(p,'csv')==b
                p.locator('[data-do="line"]:visible').first.click()
                p.click('#linear51')
                expect(loc('#study51')).to_be_visible()
                p.keyboard.press('Escape')
                assert download(p,'csv')==b
            print(name,'PASS',flush=True)
with sync_playwright() as pw,pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH')) as br:
    if len(sys.argv)==3:capture(br)
    else:check(br,Path(sys.argv[3]))
