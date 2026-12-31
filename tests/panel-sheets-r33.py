# SPDX-License-Identifier: AGPL-3.0-only
import importlib,sys,os,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from pypdf import PdfReader
ed=importlib.import_module('editions-ui')
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
def case(name,face):
    key=name+'-'+face
    en=name=='Full'
    base=json.loads(Path(__file__).with_name('panel-shell-r29.json').read_bytes())
    vent=face!='sealed'
    base['params'].update(project='R33 <test> & "view"',vent=vent)
    m=dict(left=10,right=24,top=12,bottom=20,front=10 if not vent else 24,back=22)
    doc=dict(base=base,panels_mm=m,schema='iris.sealed-panels/1')
    if vent:
        x,y={'back':(425,136),'front':(425,136),'top':(198,283),'left':(273,136)}[face]
        base['params'].update(px=x,py=y)
        if face!='front':base['params']['portWall26']=face
        doc.update(schema='iris.vented-panels/1',tube_kg_m3=1400)
    buf=json.dumps(doc,ensure_ascii=False).encode()
    with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:
        ed.desk(p)
        if en:p.select_option('#irisLang29Menu','en')
        ed.choose(p,buf,True)
        p.click('#sheets33 summary')
        card=p.locator('#paper33')
        expect(card).to_contain_text('508 × 386 × '+str(396+m['front']))
        assert card.locator('.list33').count()==7
        pick=lambda f:p.select_option('#sheets33 select',f)
        current='front' if not vent else face
        pick(current)
        expect(card.locator('article')).to_have_attribute('data-part',current)
        card.screenshot(path=out/(key+'.png'))
        before=card.inner_text()
        p.fill('#wallValue29','16')
        expect(p.locator('#sheets33 button')).to_be_disabled()
        assert not card.locator('article').count()
        p.click('#wallCancel29')
        assert card.inner_text()==before
        p.fill('#wallValue29','16');p.click('#wallApply29')
        changed=card.inner_text()
        assert changed!=before and '× 16' in changed
        p.click('#wallUndo29');assert card.inner_text()==before
        p.click('#wallRedo29');assert card.inner_text()==changed
        p.click('#wallUndo29');assert card.inner_text()==before
        if not vent:
            p.set_viewport_size(dict(width=375,height=810))
            assert card.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            p.set_viewport_size(dict(width=1400,height=900))
        with p.expect_download() as dl:p.click('#sheets33 button')
        dest=out/(key+'.html')
        dl.value.save_as(dest)
        assert dl.value.suggested_filename=='IRIS-panels-A4.html'
        with p.expect_download() as dl:p.click('#wallSave29')
        saved=dl.value.path().read_bytes()
        assert json.loads(saved)==doc
        (out/(key+'.json')).write_bytes(saved)
        p.click('#wallExit29');ed.choose(p,saved,True)
        p.click('#sheets33 summary');pick(current)
        assert card.inner_text()==before
    with ed.window(br,dest.resolve().as_uri()) as p:
        assert p.locator('script,img,iframe,object,link,test,form,a').count()==0
        assert '<test> & "view"' in p.locator('body').inner_text()
        p.emulate_media(media='print')
        assert p.locator('article').count()==7
        assert p.locator('svg').count()==6
        assert p.locator('.notice33').count()==7
        sizes=p.locator('article').evaluate_all('els=>els.map(e=>[e.scrollWidth,e.clientWidth,e.scrollHeight])')
        assert all(a<=b+1 and h<711 for a,b,h in sizes),sizes
        part=p.locator('[data-part='+current+']')
        text=part.inner_text()
        u,v={'sealed':(204,189),'front':(417,130),'back':(91,130),'top':(190,109),'left':(119,118)}[face]
        assert 'U '+str(u)+' · V '+str(v) in text,text
        assert part.locator('g[data-hole]').count()==(2 if face=='front' else 1)
        assert ('Ø230 / Ø275 × 8' if not vent else 'Ø275 × 6') in p.locator('[data-part=front]').inner_text()
        target=out/(key+'.pdf')
        p.pdf(path=str(target),prefer_css_page_size=True,print_background=True)
        pdf=PdfReader(target)
        assert len(pdf.pages)==7,len(pdf.pages)
        for j,page in enumerate(pdf.pages):
            assert abs(float(page.mediabox.width)*25.4/72-297)<1 and abs(float(page.mediabox.height)*25.4/72-210)<1
            assert ('fabrication' if en else 'изготовлению') in page.extract_text(),j
        print(key,'PASS 7 A4',max(h for a,b,h in sizes),'px, undo/redo/reopen, U/V',u,v,flush=True)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for k in sys.argv[3:] or ['Car-sealed','Car-front','Full-back','Home-top','Car-left']:
        case(*k.split('-'))
    br.close()
