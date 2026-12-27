"""U/A in a port and U/(P*g) at its inner end. Synthetic small-signal test."""
import json
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from browser import local_app, download, params


def load(page, data):
    page.keyboard.press('Escape')
    page.locator('[data-menu="0"]').click()
    with page.expect_file_chooser() as picker:
        page.locator('#menu20 [data-do="open"]').click()
    picker.value.set_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
    page.wait_for_function('d => Math.abs(+document.getElementById("v_d").value - d)<.001', arg=data['params']['d'])


def test(page):
    page.click('#iwProject')
    page.click('#iwClose')
    page.click('#vented')
    data=json.loads(download(page))
    q=data['params']
    q.update(w=774.9,h=324,t=18,slot=False,pd=164,pl=416,px=387.5,py=162,
             x=157,y=162,diam=275,cut=230,depth=142,twin21=dict(x=618,y=162,wire='parallel'),
             fs=36,qes=.46,qms=5,vas=38,re=3.4,le=.55,sd=330,disp=2.5,volts=1,rated21=2,
             tsData=None,dims=None,fill='none',portFriction=True)
    for gap in (23.1,41,85):
        q['d']=q['pl']+q['t']+gap
        load(page,data)
        actual=params(download(page))
        assert actual['pd']==164 and actual['pl']==416
        res=page.evaluate("""q=>{const r=simulate(q);return [r.fb,r.gap13,r.rows.map(v=>[v.air,v.airMean,v.airGap])]}""",actual)
        fb,g,rows=res
        ratio=164/(4*gap)
        assert len(rows)==513 and g['active']==(gap<41)
        assert abs(g['area']-math.pi*164*gap)<1e-7
        assert abs(g['reference']-41)<1e-10
        assert fb<g['fb0'] if gap<41 else abs(fb-g['fb0'])<1e-10
        for air,tube,wall in rows:
            assert tube>0 and abs(wall-tube*ratio)<1e-9
            assert abs(air-max(wall,tube))<1e-9
        expect(page.locator('#bars')).to_contain_text('Пик в зазоре' if gap<41 else 'Пик в трубе')
        before=download(page,'csv')
        page.locator('#curves [data-k="air"]').click()
        label=page.locator('#airRegional29')
        if gap<41:
            page.get_by_role('button',name='Порт',exact=True).first.click()
            expect(label).to_contain_text('Штриховая')
            expect(page.locator('#portGap13')).to_contain_text('× 1,77')
            assert 'Пик в трубе' in page.locator('#portGap13').inner_text()
            a=page.locator('#portGap13').inner_text()
            page.locator('#slider').press('End')
            assert page.locator('#portGap13').inner_text()!=a
        else:
            expect(label).to_be_hidden()
        assert download(page,'csv')==before
        print(f'Gap {gap:g} mm, U/A and U/(P*g) at all 513 points. Ratio {ratio:.7f}. Fb {fb:.6f} Hz')


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
        with local_app(browser,Path('dist')) as pg:
            test(pg)
        browser.close()
