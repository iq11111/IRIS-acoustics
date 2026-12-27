"""Faceted curved boxes share one closed air volume, drilling and response."""
import math
import os
from pathlib import Path
from browser import local_app, params, download, reopen
from playwright.sync_api import expect, sync_playwright


def close(a,b):
    assert math.isclose(a,b,abs_tol=1e-6,rel_tol=1e-9),(a,b)


def volume(mesh):
    # Independent tetrahedra, evaluated on exactly the mesh the chooser draws.
    total=0.
    for tri in mesh["f"]:
        a,b,c=(mesh["v"][i] for i in tri)
        total+=sum(a[i]*(b[(i+1)%3]*c[(i+2)%3]-b[(i+2)%3]*c[(i+1)%3]) for i in range(3))
    return abs(total)/6e6


def verify(page,q):
    data=page.evaluate("""q=>{
      const a=irisShape29, body=a.calc(q), plan=a.segmentPlan(q);
      const r=simulate({...q,source13:true,sourceHz13:60});
      const drills=plan.parts.flatMap(f=>f.holes.map(h=>({
        id:f.key,pt:f.origin.map((x,i)=>x+f.u[i]*h.x+f.v[i]*h.y+q.t),...h})));
      return {air:body.airMesh,L:body.L, smooth:body.smooth, bounds:body.bounds,span:plan.span,litres:plan.volume,
        drills,fault:a.cuttingError(q),net:r.net,fb:r.fb,spl:r.rows[0].spl}
    }""",q)
    assert not data['fault'] and data["fb"]>0 and math.isfinite(data["spl"]),data.get('fault')
    close(data["L"],volume(data["air"]))
    close(data["litres"],data["L"])
    for a,b in zip(data["bounds"]["span"],data["span"]):
        close(a,b)
    stock=(q["pl"]-q["t"])*math.pi*(q["pd"]+6)**2/4e6
    close(data["net"],data["L"]-stock-q["disp"]-q["brace"])
    assert abs(data["net"]+stock+q["disp"]+q["brace"]-data["smooth"])>.01
    plan={f["id"]:f for f in data["drills"]}
    assert len(plan)==2 and len(data["drills"])==2 and "right" in plan
    for a,b in zip(plan["right"]["pt"],[data["bounds"]["high"][0],q["py"],q["px"]]):
        close(a,b)
    close(plan["right"]["d"],q['pd']+6)
    if "top" in plan:
        for a,b in zip(plan["top"]["pt"],[q["x"],data["bounds"]["low"][1],q["y"]]):
            close(a,b)
        close(plan['top']['d'],q['cut'])
    return data


def run(page):
    loc,js,click=page.locator,page.evaluate,page.click
    def tick():
        js("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
    click("#iwProject")
    click("#iwClose")
    click("#vented")
    def choose():
        page.get_by_role('button',name="Выбор формы и импорт STL / STEP",exact=True).click()
    choose()
    loc("#sokind").select_option("sphere")
    loc("#sow").fill("830")
    loc("#sow").press("Tab")
    loc("#sopad").fill("18")
    click("#soapply29")
    tick()
    base=params(download(page))
    js("""()=>{
        const el=document.querySelector('#model3d'), prior=el.risProject;
        el.risProject=data=>{if(data)window.fr=data;prior(data)}
    }""")
    click('#resetCam')
    tick()

    def move(q,is_pipe,side):
        # Find a visible side of the curved surface (there is no plate yet).
        fr=js("""([q,isPipe,id])=>{
            const {project:P,scale,driver,outer}=window.fr;
            const o=P(0,0,0), x=P(1,0,0),z=P(0,0,1),y=P(0,1,0);
            const ca=(x[0]-o[0])/scale,sa=(z[0]-o[0])/scale,ce=(y[1]-o[1])/scale;
            const se=((x[1]-o[1])*sa-(z[1]-o[1])*ca)/scale;
            const eye=[sa*ce,-se,-ca*ce],ctr=P(q.w/2,q.h/2,q.w/2-(q.w-2*q.t)*q.shape29.pad/100);
            const dir=id==='right'?[1,0]:[0,-1];
            for(let t=.39;t<=.55;t+=.008){
              const aim=dir.map((v,i)=>ctr[i]+v*scale*q.w*t);
              const f=irisShape29.identify(q,P,eye,aim,isPipe);
              if(f?.id===id&&!f.at)return {pt:isPipe?outer:driver,aim}
            }
            return {eye,ctr,scale}
        }""",[q,is_pipe,side])
        assert 'aim' in fr,fr
        b=loc("#model3d").bounding_box()
        def cursor(p,n):
            page.mouse.move(b["x"]+p[0],b["y"]+p[1],steps=n)
        assert js("v=>document.elementFromPoint(...v)?.id",[b["x"]+fr["pt"][0],b["y"]+fr["pt"][1]])=="model3d"
        cursor(fr["pt"],1)
        tick()
        page.mouse.down()
        cursor(fr["aim"],8)
        tick()
        page.mouse.up()
        tick()
        now=params(download(page))
        assert now["shape29"].get("portFacet" if is_pipe else "headFacet")==side,(fr,now["shape29"])
        return now
    first=move(base,True,"right")
    a=verify(page,first)
    second=move(first,False,"top")
    b=verify(page,second)
    d,h,vol=js('''q=>{
      const v={...q,ph29:60},a=irisShape29;
      const t=a.segmentPlan(v).parts.flatMap(f=>f.holes).find(t=>t.dy&&t.d!==t.dy);
      return [t.d,t.dy,simulate({...v,source13:true,sourceHz13:60}).net]
    }''',second)
    assert sorted([d,h])==sorted([second['pd']+6,66])
    close(vol-b['net'],math.pi*(second['pd']+6)*(second['pd']-60)*(second['pl']-second['t'])/4e6)
    assert a["net"]!=b["net"] and a["fb"]!=b["fb"] and a["spl"]!=b["spl"]
    expect(loc("#builtSize29")).to_contain_text("Габариты сборки")
    saved=download(page)
    label=loc("#keyNow").inner_text()
    click("#back22")
    assert params(download(page))==first
    click("#next22")
    assert params(download(page))==second
    reopen(page,saved,label)
    choose()
    expect(loc("#sofit29")).to_contain_text("Габариты сборки")
    expect(loc("#sopadSVG")).to_be_disabled()
    click("#soapply29")
    tick()
    verify(page,params(download(page)))
    click("#go20_finish")
    click('button[data-do="draw"]:visible')
    expect(loc("#segWarn29")).to_contain_text("АЧХ и объём рассчитаны по сегментам")
    assert "Правая стенка" in loc("#segPart29").inner_text() and "Крышка" in loc("#segPart29").inner_text()
    loc("#segCount29").select_option("8")
    expect(loc("#segCount29")).to_have_value('8')
    changed=params(download(page))
    c=verify(page,changed)
    assert c["net"]!=b["net"] and c["fb"]!=b["fb"]
    # Enable dense fibre through the same UI that displayed the prepared
    # box. A paint failure here must fail the browser run.
    click("#go20_box")
    page.get_by_role("button",name="Наполнение",exact=True).click()
    click("#amount10_4")
    tick()
    expect(loc("#xray")).to_have_attribute("aria-pressed","true")
    assert params(download(page))["fill"]=="4"
    print("PASS sphere with two new cuts: pointer, drill positions, sum of tetrahedra, Vb, Fb, SPL, undo, JSON and updated subdivision")


def cad_mount(page):
    loc,js,click=page.locator,page.evaluate,page.click
    # Rectangular closed air cavity with two triangles on each plane.
    pts=[(x*840,y*710,z*550) for z in [0,1] for x,y in [(0,0),(1,0),(1,1),(0,1)]]
    facets=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    stl=['solid cavity']
    for a,b,c,d in facets:
        for tri in [[a,b,c],[a,c,d]]:
            stl.extend(['facet normal 0 0 0','outer loop'])
            stl.extend('vertex %s %s %s'%pts[i] for i in tri)
            stl.extend(['endloop','endfacet'])
    stl.append('endsolid cavity')
    click("#iwProject")
    click("#iwClose")
    click("#vented")
    page.get_by_role('button',name="Выбор формы и импорт STL / STEP",exact=True).click()
    click("#soimport summary")
    loc('#sofile').set_input_files({"name":"air.stl","mimeType":"model/stl","buffer":"\n".join(stl).encode()})
    expect(loc('#sokind')).to_have_value('cad')
    expect(loc('#soBare')).not_to_be_visible()
    expect(loc('#soapply29')).to_be_enabled()
    click('#soapply29')
    expect(loc("#shapeHead29 option")).to_have_count(6)
    page.select_option("#shapeHead29","top")
    page.get_by_role('button',name='Порт',exact=True).first.click()
    page.select_option("#shapePipe29","right")
    after=download(page)
    q=params(after)
    assert q["shape29"]['kind']=='cad' and q["shape29"]["headFacet"]=='top' and q["shape29"]["portFacet"]=='right'
    val=js("""q=>{const a=irisShape29,g=a.calc(q),r=simulate({...q,source13:true,sourceHz13:70});
        return [g.L,a.fit(q),a.cuttingError(q),r.net,r.fb]}""",q)
    close(val[0],840*710*550/1e6)
    assert not val[1] and "САПР" in val[2] and 0<val[3]<val[0] and val[4]>0,val
    reopen(page,after,loc("#keyNow").inner_text())
    print('PASS imported convex STL: six mounting panels, known air volume, separate source positions, no invented cutting list')


def conflict(page):
    loc,click=page.locator,page.click
    click("#iwProject")
    click("#iwClose")
    click("#vented")
    page.get_by_role('button',name="Выбор формы и импорт STL / STEP",exact=True).click()
    loc("#sokind").select_option("cone")
    for key,x in dict(w=830,h=1230).items():
        loc("#so"+key).fill(str(x))
        loc("#so"+key).press("Tab")
    loc("#sopad").fill("22")
    click("#soapply29")
    # Move the first cutout close to the taper, while the smooth pad
    # still fits. The inner mitres after segmentation need extra space.
    loc("#v_y").fill("900")
    loc("#v_y").press("Tab")
    before=params(download(page))
    close(before['y'],900)
    page.get_by_role("button",name="Порт",exact=True).first.click()
    loc("#shapePipe29").select_option("top")
    expect(loc("#leaveFacet29")).to_be_visible()
    click("#leaveFacet29")
    assert params(download(page))==before
    loc("#shapePipe29").select_option("top")
    click("#applyFacet29")
    after=params(download(page))
    assert after["shape29"]["portFacet"]=="top" and after["y"]!=before["y"]
    assert all(before[k]==after[k] for k in ("w","h","d","t","pl","pd","diam","cut","depth"))
    assert not page.evaluate("q=>irisShape29.cuttingError(q)",after)
    click("#back22")
    assert params(download(page))==before
    print("PASS cone: additional driver adjustment requires explicit confirmation, cancel and undo are lossless")


if __name__=="__main__":
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,Path("dist")) as page:
            run(page)
        with local_app(browser,Path('dist')) as page:
            cad_mount(page)
        with local_app(browser,Path("dist")) as page:
            conflict(page)
        browser.close()
