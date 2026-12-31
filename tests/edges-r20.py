"""D28-87. Offline menu → profile → dimension overlay. Use different output folders for baseline and candidate."""
# SPDX-License-Identifier: AGPL-3.0-only
import os,sys,json,hashlib,importlib
from pathlib import Path
import browser
from browser import download,params,local_app
from playwright.sync_api import sync_playwright,expect
ui=importlib.import_module("driver-shape")
site,out=map(Path,sys.argv[1:3])
out.mkdir(parents=True,exist_ok=True)
car=sys.argv[3]=='Car'
if car:browser.HTML='IRIS-Car.html'
old='--before' in sys.argv
def run(p):
    p.set_default_timeout(9000)
    for k in ('iwProject','iwClose','go20_box','vented'):p.click('#'+k)
    p.evaluate("""()=>{
      const c=document.querySelector('#model3d'),fn=c.risProject;
      c.risProject=d=>{window.edges=d?.wedgeLabels||[];fn(d)}
    }""")
    def shot(name):
        ui.tick(p)
        p.wait_for_timeout(320)
        p.locator('#model3d').screenshot(path=str(out/(name+'.png')))
    def checked(q,lang):
        labels=p.evaluate("window.edges")
        assert labels
        expected=p.evaluate("""q=>{
          const a=irisShape29,m=a.calc(q),s=m.sec,g=a.cutGeometry29(q,s);
          const values=[s.plan?q.h:q.w];
          for(const e of s.strips)if(values.every(x=>Math.abs(x-e.L)>1e-6))values.push(e.L);
          const cuts=a.panels(q,true);
          if(cuts.length){
            const doc=new DOMParser().parseFromString(a.sheet(q),'image/svg+xml');
            const points=doc.querySelector('polygon[fill="#b3d4d7"]').points;
            const k=Math.min(389/g.blank[0],367/g.blank[1]);
            if(points.length!==s.outer.length)throw Error('profile vertices');
            for(let i=0;i<points.length;i++){
              const b=points[i],c=points[(i+1)%points.length];
              // SVGPointList uses float32 CSS pixels.
              if(Math.abs(Math.hypot(b.x-c.x,b.y-c.y)/k-s.strips[i].L)>.001)throw Error('A4 mismatch')
            }
            for(const [i,e] of s.strips.entries()){
              const [,count,w,h]=cuts[i];
              if(count!==1||Math.abs((s.plan?w:h)-e.L)>1e-7||Math.abs((s.plan?h:w)-g.width)>1e-7)
                throw Error('stock mismatch')
            }
          }
          return {values,stock:cuts.length,blocked:a.cuttingError(q)}
        }""",q)
        sizes=[a['mm'] for a in labels if not a['span']]
        assert len(sizes)==len(expected['values']) and all(abs(x-y)<1e-6 for x,y in zip(sorted(sizes),sorted(expected['values']))),(labels,expected)
        assert any(a['span'] and abs(a['mm']-q['d'])<1e-7 for a in labels)==(q['shape29']['kind'] in ('trap','regular'))
        b=p.locator('#model3d').bounding_box()
        for i,a in enumerate(labels):
            assert (' мм' if lang=='ru' else ' mm') in a['text'],a
            assert abs(float(a['text'].split()[-2].replace(',','.'))-a['mm'])<=.005001,a
            assert a['rx']<=a['x']<=b['width']-a['rx'] and a['ry']<=a['y']<=b['height']-a['ry']
            for other in labels[:i]:
                assert any(abs(a[k]-other[k])>a['r'+k]+other['r'+k] for k in ['x','y'])
        print(lang,[a['text'] for a in labels],expected,flush=True)
    def design(kind,a):
        p.get_by_role('button',name='Выбор формы и импорт STL / STEP',exact=True).click()
        p.select_option('#sokind',kind)
        p.select_option('#sovent','1')
        print('menu',p.locator('#sokind option:enabled').evaluate_all('els=>els.map(e=>e.value)'),kind,a,flush=True)
        for key,value in dict(w=880,h=600,d=566,a=a).items():
            f=p.locator('#so'+key)
            if f.is_visible():
                f.fill(str(value))
                f.press('Tab')
        if p.locator('#sofitSize').is_visible():p.click('#sofitSize')
        expect(p.locator('#soapply29')).to_have_text('Применить к коробу')
        p.click('#soapply29')
        expect(p.locator('#sokind')).not_to_be_visible()
        p.click('#resetCam')
        name=kind+str(a)
        shot(name)
        raw=download(p)
        q=params(raw)
        assert q['shape29']['kind']==kind and (kind=='regular' or abs(q['shape29']['a']-a)<1e-9)
        (out/(name+'.json')).write_bytes(raw)
        csv=download(p,'csv')
        (out/(name+'.csv')).write_bytes(csv)
        assert len(csv.splitlines())>=513
        print(name,p.inner_text('#keyNow'),hashlib.sha256(csv).hexdigest(),flush=True)
        if not old:checked(q,"ru")
        return q
    for kind,a in ([('half',60),('half',74),('trap',66),('corner5',52)] if car else [('trap',66)]):
        q=design(kind,a)
    b=p.locator('#model3d').bounding_box()
    x,y=b['x']+.83*b['width'],b['y']+.58*b['height']
    p.mouse.move(x,y)
    p.mouse.down();p.mouse.move(x-116,y-69,steps=8);p.mouse.up()
    p.mouse.wheel(0,-140)
    p.click('#irisLang29')
    shot('en-rotate')
    if not old:checked(q,'en')
    assert q==params(download(p))
    p.click('#dims')
    ui.tick(p)
    assert not p.evaluate('window.edges.length')
    p.click('#dims')
    ui.tick(p)
    if not old:checked(q,"en")
    assert q==params(download(p))
    if not old and car:
        p.click('#irisLang29')
        ui.tick(p)
        r=design('regular',52)
        assert r['shape29']['n']==7
        assert sum(not x['span'] for x in p.evaluate('window.edges'))==2
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    with local_app(br,site) as p:run(p)
    br.close()
