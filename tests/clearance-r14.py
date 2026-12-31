"""D28-91. Offline Chromium, Car edition. Synthetic dimensions, no measured driver."""
# SPDX-License-Identifier: AGPL-3.0-only
from pathlib import Path
import importlib,json,sys,os
import browser
from browser import local_app,params,download
from playwright.sync_api import sync_playwright
browser.HTML="IRIS-Car.html"
ui=importlib.import_module('driver-shape')
tube=importlib.import_module('tube-restore')
site,folder=map(Path,sys.argv[1:3])
old='--before' in sys.argv
folder.mkdir(exist_ok=True,parents=True)
def run(p):
    for k in ('iwProject','iwClose','go20_box','vented'):p.click('#'+k)
    obj=json.loads(download(p))
    q=obj['params']
    q.update(w=768,x=130,y=150,cut=220,diam=250,depth=130,driverDepth=130,
             twin21=dict(x=384,y=150,more=[dict(x=638,y=156)],wire='parallel'),
             pd=138,pl=695,px=309.80441,py=310.74546,project='D28-91 synthetic')
    q.update(h=430,d=472.61818734563565,t=18,sd=339.8,disp=0,dims=None,vent=True,slot=False,bend=False,flare29={'out':20,'in':20})
    q['shape29']=dict(kind='wedge',w=732,h=394,d=428.6620904485418,a=65.6,n=8,vent=True,
                      headFacet='top',portFacet='left',grid=0,plane=2,slice=50,sx=50,sy=43,sz=50,px=50,py=75,pz=50)
    (folder/'start.json').write_text(json.dumps(obj,ensure_ascii=False,indent=2))
    ui.opening(p,obj)
    def state():
        raw=download(p)
        q=params(raw)
        print(p.inner_text('#keyNow'),q['px'],q['py'],q['pl'],q.get('flare29'),p.evaluate("q=>irisShape29.fit(q)",q))
        return q
    q0=state()
    p.evaluate("""()=>{
      const c=document.querySelector('#model3d'), prior=c.risProject;
      c.risProject=d=>{if(d)window.fr=d;prior(d)};
      const ask=c.risFacet29;
      c.risFacet29=(...args)=>{const v=ask(...args);window.attempt=[args,!!v];return v};
      const t=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(...a){
        if(this.canvas===c&&/места|стенк|Дно|Фасад|Крышка|магнит|корзин|Провер|Задняя|Боковина|труб|Динамик|Левая/i.test(a[0]))window.text14=a[0];
        return t.apply(this,a)
      }
    }""")
    p.click('#resetCam')
    def tick():p.wait_for_timeout(320)
    tick()
    box=p.locator('#model3d').bounding_box()
    x,y=box['x']+55,box['y']+box['height']*.58
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+229,y-28,steps=6);p.mouse.up();tick()
    print('faces',p.evaluate('fr.facets29.map(x=>x.id)'))
    tube.port(p);p.mouse.move(x+229,y-28);p.mouse.wheel(0,-320);tick()
    def drag(x,y,name):
        tick()
        p.evaluate('window.attempt=window.text14=null')
        b=p.locator('#model3d').bounding_box()
        start,end=p.evaluate("([x,y])=>[fr.outer,fr.panel(x,y)]",[x,y])
        p.mouse.move(b['x']+start[0],b['y']+start[1]);tick()
        p.mouse.down()
        p.mouse.move(b['x']+end[0],b['y']+end[1],steps=5);tick()
        result=p.evaluate('[attempt,text14]')
        print(name,result)
        p.screenshot(path=str(folder/(name+'.png')))
        p.mouse.up();tick()
        return result
    def accepted(x,y,name,ok):
        (args,v),msg=drag(x,y,name)
        assert args[:2]==['left',True] and not args[3] and v==ok,(name,v,ok)
        assert max(abs(u-w) for u,w in zip(args[2],[x,y]))<.15
        if not ok:
            expected={'flare-bottom':'Дно','motor':'магнит','floor':'Дно','slope':'Задняя стенка'}
            assert ('Нет места' if old else expected[name]) in msg
            if not old and name in ('flare-bottom','floor'):
                y_actual=args[2][1]
                assert abs(args[5]['short']-(y_actual+(92 if name=='flare-bottom' else 72)-412))<.0001

    accepted(300,330,'flare-bottom',False)
    accepted(250,302,'flare',not old)
    if not old:
        p.keyboard.press('Control+z');tick()
    assert state()==q0
    (folder/'start.csv').write_bytes(download(p,'csv'))
    tube.port(p)
    p.click('#bellClear29');tick();plain=state()
    assert not plain.get('flare29')
    accepted(302.90743,314.96744,'plain1',True)
    accepted(265.08576,317.67719,'plain2',True)
    mid=state()
    (folder/'plain.csv').write_bytes(download(p,'csv'))
    accepted(180,305,'under',not old)
    if not old:
        good=state()
        assert abs(good['px']-180)<.15
        (folder/'under.json').write_bytes(download(p))
        (folder/'under.csv').write_bytes(download(p,'csv'))
        accepted(156,180,'motor',False)
        accepted(180,350,'floor',False)
        accepted(374,315,'slope',False)
        assert state()==good
        p.keyboard.press('Control+z');tick();assert state()==mid
        p.keyboard.press('Control+Shift+z');tick();assert state()==good
        ui.opening(p,json.loads((folder/'under.json').read_text()))
        assert state()==good and download(p,'csv')==(folder/'under.csv').read_bytes()
    else:assert state()==mid
    tube.port(p);tube.put(p,'#v_pl',505)
    assert state()['pl']==505
    accepted(157,290,'short',not old)
    if not old:
        p.click('#go20_finish');p.click('button[data-do=draw]:visible')
        print('holes',p.locator('#map20 .page20 svg g ellipse').count())
        assert p.locator('#map20 .page20 svg g ellipse').count()==4
        p.screenshot(path=str(folder/'drawing.png'))
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    with local_app(br,site) as p:run(p)
    br.close()
