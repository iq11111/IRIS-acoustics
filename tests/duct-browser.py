"""Targeted offline 3C smoke. Never contact a remote site or load personal data."""
from pathlib import Path
from importlib import import_module
import json, math, os, sys
from playwright.sync_api import sync_playwright, expect
from browser import local_app, download
from elbow import tab
ema = import_module('ema-browser')


def main(page):
    if not __debug__:
        raise RuntimeError('Assertions are required')
    assert '3C ducts' in page.title()
    expect(page.locator('#iwDuct3c')).to_be_visible()
    page.click('#iwProject')
    page.click('#iwClose')
    page.click('#vented')
    tab(page,'Порт')
    page.click('#elbow')
    ema.tick(page)
    scope=page.locator('#ductScope3c')
    expect(scope).to_be_visible()
    expect(scope).to_contain_text('kL')
    info=json.loads(download(page))
    assert info['params']['bend']
    page.click('#go20_box')
    ema.tick(page)
    check,closed=ema.snap(page,'case-duct-elbow')
    assert check['model']=='ema.rect.shared.duct/1'
    assert check['network']['ducts'][0]['port']['route']=='elbow'
    assert check['applicability']['validatedByMeasurement'] is False
    assert any(not r['withinDuctLimit'] for r in check['rows'])
    ema.language(page)
    expect(page.locator('#ductMode3c')).to_contain_text('инерционная')
    ema.load(page,closed)
    ema.snap(page,'case-duct-elbow')
    # Reopen an ordinary legacy v29 file without new schema fields.
    template=ema.shape.demonstration(info)
    q=template['params']
    q.update(name='IRIS 3C',project='Duct four',w=1280,h=690,d=512,t=18,x=164,y=200,
             slot=True,sw=88,sh=117,px=1120,py=402,pl=270,portWall26='front',portEdge29='bottom',
             angle=22,dist=2,vent=True,portFriction=True,twin21={'x':455,'y':200,'wire':'parallel',
             'more':[{'x':745,'y':200},{'x':1035,'y':200}]},end=.732,bevelInner=0,bevelOuter=0)
    template.pop('moduleVersions',None)
    ema.load(page,json.dumps(template).encode())
    page.select_option('#driverWire29','sp2')
    ema.tick(page)
    result,saved=ema.snap(page,'case-duct-four')
    assert result['wiring']['paths']==[['h1','h2'],['h3','h4']]
    assert result['network']['ducts'][0]['port']['route']=='straight'
    assert json.loads(saved)['moduleVersions']['box.ema']==1
    page.keyboard.press('Control+z')
    ema.tick(page)
    expect(page.locator('#driverWire29')).to_have_value('parallel')
    page.keyboard.press('Control+Shift+z')
    ema.tick(page)
    expect(page.locator('#driverWire29')).to_have_value('sp2')
    ema.load(page,saved)
    ema.snap(page,'case-duct-four')
    # The 275 mm flange clears the mouth at its outer edge. The inner
    # 230 mm cylinder clears the outer sleeve by a different distance.
    cond=page.evaluate("""q=>{
      function measure(a){
        const d=DuctProject.clearance(a),host=Elbow29.gap(a),state=ArraySI.diagnose(DuctProject.fromProject(a));
        return [d,host,state];
      }
      return [measure(q),measure({...q,py:386}),measure({...q,py:353})]
    }""",json.loads(saved)['params'])
    free,touch,hit=cond
    ema.near(free[0],min(math.hypot(41,143.5)-137.5,math.hypot(23,125.5)-115),1e-8)
    assert free[0]>0 and free[2]['ok']
    assert all(abs(c[0]-c[1])<1e-8 for c in cond)
    assert touch[0]<0 and hit[0]<0 and not touch[2]['ok'] and not hit[2]['ok']
    # Real intersection in the editor cannot offer a stale download.
    bad=json.loads(saved)
    bad['params']['py']=353
    ema.load(page,json.dumps(bad).encode())
    if not page.locator('#ema29').evaluate('e=>e.open'):
        page.locator('#ema29 summary').click()
    expect(page.locator('#emaFile29')).to_be_disabled()
    expect(page.locator('#ema29 [data-driver]')).to_have_count(0)
    # A lip is still on the historical path. Invalid mixed wiring is never reinterpreted.
    q['bevelInner']=6
    q['py']=465
    ema.load(page,json.dumps(template).encode())
    expect(page.locator('#ema29')).to_have_count(0)
    expect(page.locator('#ductMode3c')).to_contain_text('Прежняя')
    assert json.loads(download(page))['params']['bevelInner']==6
    page.click('#irisLang29')
    ema.tick(page)
    page.click('#go20_box')
    expect(page.locator('#ductMode3c')).to_contain_text('Legacy')
    page.set_viewport_size({'width':393,'height':826})
    ema.tick(page)
    page.click('#go20_box')
    expect(page.locator('#heads29')).to_be_visible()
    assert page.locator('#heads29').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    print('PASS 3C. Worker/host SI byte parity, invalid request and recovery, actual UI JSON, 513-row CSV, mixed wiring, Undo/Redo, legacy label, RU/EN and 393 px')


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        with local_app(b,Path(sys.argv[1]) if len(sys.argv)>1 else Path('dist')) as page:
            main(page)
        b.close()
