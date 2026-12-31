"""D28-92. Car, real controls and a reconstructed synthetic three-head project."""
# SPDX-License-Identifier: AGPL-3.0-only
import importlib,json,sys,os
from pathlib import Path
import browser
from browser import local_app,download,params
from playwright.sync_api import sync_playwright,expect
ui=importlib.import_module('driver-shape')
tube=importlib.import_module('tube-restore')
tick=ui.tick
site,out,fixture=map(Path,sys.argv[1:4])
old='--before' in sys.argv
out.mkdir(parents=True,exist_ok=True)
browser.HTML="IRIS-Car.html"
def run(p):
    for k in ('iwProject','iwClose','go20_box','vented'):p.click('#'+k)
    doc=json.loads(fixture.read_bytes())
    port=p.get_by_role('button',name='Порт',exact=True).first
    def load(d):
        ui.opening(p,d);port.click();tick(p)
    load(doc)
    def shot(n):p.screenshot(path=str(out/(n+'.png')))
    def save(n):
        b=download(p);q=params(b)
        (out/(n+'.json')).write_bytes(b)
        (out/(n+'.csv')).write_bytes(download(p,'csv'))
        print(n,p.inner_text('#keyNow'),q.get('shape29',{}).get('portFacet'),[q.get(k) for k in ['px','py','pl','sw','sh','slot','floor','side22']])
        return q
    def act(k):
        if k.startswith('@'):p.select_option('#shapePipe29',k[1:])
        else:p.click('#'+k)
        tick(p)
        why=p.inner_text('#toast') if p.is_visible('#toast') else ''
        print(k,why)
        return why
    q=save('start')
    print(p.evaluate("""q=>{
      const a=irisShape29;
      const f=a.model(q).frames;
      return [a.fit({...q}),f.map(z=>[z.id,z.name,z.mid,z.sx,z.sy,a.depthLimit(q,z,...z.mid,83.5)]),
         [505,230].map(pl=>f.map(z=>a.place({...q,pl},z.id,true,null,true)?.px))];
    }""",q))
    for k in ['slot','floor','elbow','sideLeft22','sideRight22','@front','@bottom','@back','@right']:
        if k=='@right':assert params(download(p))==q
        why=act(k)
        if not old and k!='@right':
            assert ('505' if k.startswith('@') else 'Клин сзади') in why
        if k in ['slot','@front']:shot(k.strip('@'))
    def history(key,expected):
        p.keyboard.press(key);tick(p)
        actual=params(download(p))
        assert actual==expected,[k for k in actual.keys()|expected.keys() if actual.get(k)!=expected.get(k)]
    moved=save('moved')
    assert moved['shape29']['portFacet']=='right' and moved['pl']==505
    if not old:
        history('Control+z',q);history('Control+Shift+z',moved)
    tube.put(p,'#v_pl',230)
    act('@front');short=save('short')
    if old:
        for k in ['floor','slot','sideLeft22']:
            act(k);shot('short'+k)
        save('end')
        return
    assert short['pl']==230 and short['shape29'].get('portFacet','front')=='front'
    for k in ['sideLeft22','sideRight22','elbow']:
        msg=act(k)
        assert ('Г-порт' if k=='elbow' else 'Динамик') in msg
        shot(k)
    assert params(download(p))==short
    act('slot');shot('shortslot');free=save('free')
    assert free['slot'] and not free['floor'] and (free['sw'],free['sh'],free['pl'])==(60,106,230)
    history('Control+z',short);history('Control+Shift+z',free);history('Control+z',short)
    act('floor');shot('shortfloor');floor=save('floor')
    assert floor['slot'] and floor['floor'] and (floor['sw'],floor['sh'],floor['pl'])==(732,65,230)
    assert '89,5' in p.inner_text('#keyNow')
    for state in [free,floor]:
        assert not p.evaluate('q=>irisShape29.fit(q)',state)
    load(json.loads((out/'floor.json').read_bytes()))
    assert save('reload')==floor
    assert (out/'floor.csv').read_bytes()==(out/'reload.csv').read_bytes()
    p.click('#go20_finish');p.click('button[data-do=draw]:visible');tick(p)
    ref=p.locator('#sheets22 [data-slot17="front"]').first
    expect(ref).to_be_attached()
    ref.scroll_into_view_if_needed();shot('drawing')
    p.click('button[data-do=svg]:visible');tick(p)
    assert not p.locator('#d21choices').is_visible()
    print('drawing export guard',p.inner_text('#toast'))
    print('PASS')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    with local_app(br,site) as p:run(p)
    br.close()
