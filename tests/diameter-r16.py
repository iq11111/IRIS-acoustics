"""D28-96. Exercise the actual canvas, using its public projection for mouse positions."""
# SPDX-License-Identifier: AGPL-3.0-only
import importlib,json,sys,os
from pathlib import Path
import browser
from browser import local_app,download,params
from playwright.sync_api import sync_playwright,expect
ui=importlib.import_module('driver-shape')
tick=ui.tick
site,out=map(Path,sys.argv[1:3])
old='--before' in sys.argv
out.mkdir(parents=True,exist_ok=True)
browser.HTML="IRIS-Car.html"
def run(p):
    for k in ('iwProject','iwClose','go20_box','vented'):p.click('#'+k)
    doc=json.loads(download(p))
    q=doc['params']
    q.update(w=780,h=430,d=495,px=180,py=215,x=535,y=215,pd=149,pl=445,volts=55)
    side='--side' in sys.argv
    if side:q.update(portWall26='left',px=260,pl=400)
    (out/'start.json').write_text(json.dumps(doc,ensure_ascii=False))
    port=p.get_by_role('button',name='Порт',exact=True).first
    ui.opening(p,doc);port.click()
    p.evaluate("""()=>{
      const c=document.querySelector('#model3d'), prev=c.risProject;
      c.risProject=d=>{window.fr=d;prev(d)}
    }""")
    p.click('#resetCam');tick(p)
    c=p.locator('#model3d')
    marks=p.locator('#model3dMarks')
    badge=marks.locator('.diameter16:visible')
    def shot(name):
        tick(p)
        p.screenshot(path=str(out/(name+'.png')),clip=c.bounding_box())
    def start(key):
        tick(p)
        b=c.bounding_box()
        h,o=p.evaluate('k=>[fr.handles[k],fr.outer]',key)
        x,y=b['x']+h[0],b['y']+h[1]
        p.mouse.move(x,y);tick(p)
        p.mouse.down();tick(p)
        print(key,h,o,marks.inner_text().splitlines()[::2] if marks.is_visible() else '-',flush=True)
        return lambda factor:p.mouse.move(x+(factor-1)*(h[0]-o[0]),y+(factor-1)*(h[1]-o[1]),steps=3)
    def rotate(dx):
        b=c.bounding_box()
        x,y=b['x']+55,b['y']+110
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+dx,y,steps=4);p.mouse.up();tick(p)
    def check(label=None,place=None):
        tick(p)
        expect(badge).to_have_count(1,timeout=2500)
        value=badge.inner_text()
        pos=badge.get_attribute('data-place')
        print('label',value,pos,p.input_value('#v_pd'),p.input_value('#v_ph29'))
        if label:assert value==label,(value,label)
        if place:assert pos==place
        assert badge.evaluate("""e=>{
            const r=e.getBoundingClientRect(),b=document.querySelector('#model3d').getBoundingClientRect();
            const [x,y]=fr.outer,dx=b.x+x,dy=b.y+y;
            const gap=([u,v])=>Math.hypot(Math.max(0,r.left-b.x-u,b.x+u-r.right),Math.max(0,r.top-b.y-v,b.y+v-r.bottom));
            const style=getComputedStyle(e);
            return style.pointerEvents==='none'&&style.backgroundColor==='rgb(16, 36, 56)'&&style.position==='absolute'&&
              document.elementFromPoint(b.x+fr.handles[fr.diameter16.key][0],b.y+fr.handles[fr.diameter16.key][1]).id==='model3d'&&
              r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1&&
              (e.dataset.place!=='center'||Math.hypot(r.x+r.width/2-dx,r.y+r.height/2-dy)<2)&&
              Object.values(fr.handles).every(h=>gap(h)>10)&&
              [...e.parentNode.querySelectorAll('.markerChip15')].every(n=>{
                const t=n.getBoundingClientRect();return r.right<=t.x||r.x>=t.right||r.bottom<=t.y||r.y>=t.bottom
              })
        }""")
        return value
    def restored():
        tick(p)
        assert badge.count()==0
        assert not marks.locator('svg g[opacity]').count()
        assert marks.evaluate("e=>[...e.querySelectorAll('.markerChip15')].every(x=>!x.style.opacity)")
    if side:rotate(184)
    move=start('diam1' if side else 'diam2')
    if not old:
        check('Ø 149 мм','near')
        assert 'Резонанс порта' in marks.inner_text()
    shot('pressed')
    move(1.09);tick(p);shot('drag')
    print('fields',p.input_value('#v_pd'),p.input_value('#v_ph29'))
    if not old:check('В 162 мм' if side else 'Ø 162 мм')
    p.mouse.up();tick(p)
    (out/'edited.json').write_bytes(download(p));(out/'edited.csv').write_bytes(download(p,'csv'))
    if old:
        assert not badge.count()
        return
    restored()
    if side:return
    edited=(out/'edited.json').read_bytes()
    p.keyboard.press("Control+z");restored()
    assert params(download(p))==q
    p.keyboard.press("Control+Shift+z");restored()
    assert params(download(p))==params(edited)
    ui.opening(p,json.loads(edited));port.click()
    assert download(p,'csv')==(out/'edited.csv').read_bytes()
    p.get_by_role('button',name='Разрез',exact=True).first.click()
    p.click('#resetCam');tick(p)
    c.hover();p.mouse.wheel(0,-740);tick(p)
    move=start('diam2')
    shot('center');check('Ø 162 мм','center')
    move(.95);tick(p)
    check('Ø '+p.input_value('#v_pd')+' мм','center')
    p.mouse.up();restored()
    p.click('#irisLang29');tick(p)
    move=start('diam0');move(.9);tick(p)
    check('W '+p.input_value('#v_pd')+' mm')
    shot('width');p.mouse.up();restored()
    move=start('diam1');move(.91);tick(p)
    check('H '+p.input_value('#v_ph29')+' mm')
    p.mouse.up();restored()
    move=start('diam2');move(1.03);tick(p)
    check(p.input_value('#v_pd')+' × '+p.input_value('#v_ph29')+' mm')
    p.mouse.up();restored()
    move=start('diam1')
    check()
    c.dispatch_event('pointercancel',{'pointerId':1,'pointerType':'mouse'})
    restored();p.mouse.up()
    p.click('#irisLang29');tick(p)
    q.update(pd=76,py=120,tubeId28=1,pl=210,ports20=[dict(tubeId28=2,px=180,py=299,pd=90,pl=180,portWall26='front')])
    ui.opening(p,doc);port.click()
    p.click('#resetCam');tick(p)
    move=start('diam2');check('№1 · Ø 76 мм','near');p.mouse.up();restored()
    b=c.bounding_box()
    x,y=p.evaluate('fr.tubes28.find(t=>t.id===2).outer')
    p.mouse.click(b['x']+x,b['y']+y);tick(p)
    move=start('diam2');check('№2 · Ø 90 мм','near');move(1.10);tick(p)
    check('№2 · Ø '+p.input_value('#v_pd')+' мм','near');shot('second')
    p.mouse.up();restored()
    pair=download(p);(out/'pair.json').write_bytes(pair)
    result=params(pair)
    assert result['pd']>90 and result['ports20'][0]['pd']==76
    print('PASS drag, undo, reload, section, zoom, oval, cancel, tubes 1/2')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    with local_app(br,site) as p:run(p)
    br.close()
