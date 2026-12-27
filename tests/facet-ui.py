"""Place a woofer and a pipe on real plates. Check paths, fit and drilling."""
from math import cos, sin, radians, log10, hypot, pi, isclose
import os
from pathlib import Path
import xml.etree.ElementTree as ET
from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params, reopen


def frame(page):
    page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")


def close(a,b,tol=2e-7):
    assert isclose(a,b,abs_tol=tol,rel_tol=1e-10),(a,b)


def physics(page, q):
    res=page.evaluate("""q=>{
      const a=window.irisShape29, model=a.model(q),calc=a.calc(q);
      const g=portGeometry(q), result=simulate({...q,source13:true,sourceHz13:77});
      const c=a.cutGeometry29(q,calc.sec),holes=[];
      for(const f of c.faces.values())for(const h of f.holes)
        holes.push({...h,id:f.frame.id,idx:f.i,point:c.point(f.i,h.u,h.v)});
      const sheet=a.sheet(q), axon=a.axon(q);
      if(/NaN|Infinity|undefined/.test(sheet+axon))throw Error('Non-finite drilling coordinates');
      return {rD:result.rDriver, rP:result.rPort, holes, sheet, axon, gap:g.topGap, net:result.net,
        wave:result.rows[0].waves28, spl:result.rows[0].spl,fb:result.fb,eq:g.eq,
        live:a.fit(q), status:a.cuttingError(q), centre:ventClearance(q).minGap,
        panels:model.frames.map(f=>f.id)}
    }""",q)
    assert not res['live'] and not res['status'],res['live'] or res['status']
    assert set(res['panels'])=={'left','right','front','back','top','bottom'}
    assert len(res["holes"])==2
    head,pipe=res["holes"]
    assert head["id"]=="top" and pipe["id"]=="right",(head,pipe)
    W,H,D,t=q['w'],q['h'],q['d'],q['t']
    mic=[W/2+q["dist"]*1000*sin(radians(q["angle"])),H/2,-q["dist"]*1000*cos(radians(q["angle"]))]
    for hole,xyz,r,key in [(head,[q['x'],0,q['y']],q["cut"],'rD'),
                            (pipe,[W,q['py'],q['px']],q['pd']+6,'rP')]:
        for i,x in enumerate(xyz):
            close(hole['point'][i],x)
        close(r,hole['diam'])
        close(hypot(*(a-b for a,b in zip(mic,xyz)))/1000,res[key])
    close(head["u"],q["x"]-t)
    close(head["v"],q["y"])
    close(pipe["u"],q["px"])
    close(pipe["v"],q["py"])
    close(res["gap"],W-t-q["pl"])
    close(res["centre"],H-t-q["depth"])
    s=q["shape29"]
    gross=s["w"]*s["h"]*s["d"]*(1+s["a"]/100)/2e6
    stock=pi*(q["pd"]+6)**2/4*(q["pl"]-t)/1e6
    close(res["net"],gross-q["brace"]-q["disp"]-stock)
    close(res['eq'],q['pd'])
    assert [w["wall"] for w in res['wave']]==['top','right']
    total=sum(complex(w['re'],w['im']) for w in res['wave'])
    close(20*log10(abs(total)/2e-5),res["spl"])
    for k in ['sheet','axon']:
        ET.fromstring(res[k])
    assert 'Правая стенка' in res["sheet"] and 'Крышка' in res["sheet"]
    return res


def test(page):
    click,loc,js=page.click,page.locator,page.evaluate
    click("#iwProject")
    click("#iwClose")
    click("#vented")
    page.get_by_role('button',name="Выбор формы и импорт STL / STEP",exact=True).click()
    loc("#sokind").select_option("wedge")
    for key,x in dict(w=780,h=760,d=850,a=88).items():
        loc("#so"+key).fill(str(x))
        loc("#so"+key).press("Tab")
    click("#soapply29")
    frame(page)
    base=params(download(page))
    js("""()=>{
        const el=document.querySelector('#model3d'), prior=el.risProject;
        el.risProject=data=>{if(data)window.fr={d:data.driver,p:data.outer,faces:data.facets29};prior(data)}
    }""")
    click('#resetCam')
    frame(page)

    def drag(part,to,cancel=False):
        frame(page)
        fr=js('window.fr')
        poly=next(z['poly'] for z in fr['faces'] if z['id']==to)
        dest=[sum(x)/len(x) for x in zip(*poly)]
        b=loc('#model3d').bounding_box()
        top,left=b['y'],b['x']
        page.mouse.move(left+fr[part][0],top+fr[part][1])
        frame(page)
        page.mouse.down()
        page.mouse.move(left+dest[0],top+dest[1],steps=9)
        frame(page)
        if cancel:
            loc("#model3d").dispatch_event("pointercancel",{"pointerId":1,"pointerType":"mouse"})
        page.mouse.up()
        frame(page)
        return params(download(page))

    assert drag('p','right',True)==base
    first=drag('p','right')
    assert first["shape29"]["portFacet"]=="right"
    assert (first['x'],first['y'])==(base['x'],base['y'])
    q=drag('d','top')
    assert q["shape29"]["headFacet"]=="top"
    assert (first["px"],first["py"])==(q["px"],q["py"])
    assert (base['pd'],base['pl'],base['diam'])==(q['pd'],q['pl'],q['diam'])
    data=download(page)
    label=loc("#keyNow").inner_text()
    actual=physics(page,q)
    physics(page,dict(q,dist=2.5,angle=-29))
    click("#back22")
    assert params(download(page))==first
    click("#next22")
    assert params(download(page))==q
    reopen(page,data,label)
    expect(loc("#shapeHead29")).to_have_value("top")
    page.get_by_role('button',name='Порт',exact=True).first.click()
    expect(loc("#shapePipe29")).to_have_value("right")
    for side in ['bottom','left','back','front','top','right']:
        loc("#shapePipe29").select_option(side)
        expect(loc("#shapePipe29")).to_have_value(side)
        now=params(download(page))
        assert now['shape29'].get('portFacet','front')==side
        assert now['shape29']['headFacet']=='top'
        result=js("""q=>{const a=irisShape29,g=a.calc(q),d=a.cutGeometry29(q,g.sec),
            r=simulate({...q,source13:true,sourceHz13:40});
            return [a.fit(q),r.net,r.fb,[...d.faces.values()].flatMap(f=>f.holes.map(h=>f.frame.id))]}""",now)
        assert not result[0] and result[3]==['top',side],(side,result)
        face,holes,ok,net=js('''q=>{
          q={...q,ph29:60};
          const a=irisShape29,g=a.calc(q),d=a.cutGeometry29(q,g.sec),
            r=simulate({...q,source13:true,sourceHz13:40});
          const h=[...d.faces.values()].flatMap(f=>f.holes.map(b=>[f.frame.id,[b.diam,b.diamY]]));
          return [...h[1],a.fit(q),r.net]}''',now)
        assert not ok and face==side and holes==[now["pd"]+6,66],(side,face,holes,ok)
        close(net-result[1],pi*(now['pd']+6)*(now['pd']-60)*(now['pl']-now['t'])/4e6)
        close(result[1],actual['net'])
        assert result[2]>0
    click("#go20_finish")
    click('button[data-do="draw"]:visible')
    expect(loc("#map20 .page20 svg ellipse")).to_have_count(2)
    print("PASS wedge: cancelled drag, top driver, six port faces, paths, coherent pressure, volume, drilling and reopening")


if __name__=="__main__":
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,Path("dist")) as page:
            test(page)
        browser.close()
