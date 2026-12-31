"""End-to-end cuts: driver placement, blank geometry, saw kerf and conflicts.

Run python3 tests/elbow-sheets.py [dist]. No network or personal data.
"""
from itertools import product, combinations
import json
import os
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

from playwright.sync_api import sync_playwright, expect
from browser import local_app, download, params
from elbow import reference_box, AXES, tab, tick, check_sheet, near, chart_export, drag, watch, point, project, values


def imported(page, raw, q, rejected=False):
    data=json.loads(raw)
    data['params']=q
    page.keyboard.press('Escape')
    page.locator('[data-menu="0"]').click()
    with page.expect_file_chooser() as chooser:
        page.locator('#menu20 [data-do="open"]').click()
    chooser.value.set_files({"name":"path.json","mimeType":"application/json","buffer":json.dumps(data).encode()})
    tick(page)
    current=params(download(page))
    if rejected:
        expect(page.locator("#toast")).to_contain_text("соседние стенки")
        return current
    assert q["project"]==current["project"],(q['project'],current['project'],page.locator('#toast').inner_text())
    return current


def stock(page,kerf=3):
    # Transform both corners. Nesting can rotate a blank through 90 degrees.
    data=page.locator("#map20 .page20").evaluate_all("""sheets=>sheets.map(s=>{
        const svg=s.querySelector('svg'),r=svg.viewBox.baseVal;
        return [r.width,r.height,...[...svg.querySelectorAll('g > title')].map(e=>{
          const p=e.parentNode.firstElementChild.nextElementSibling;
          if(p.tagName!=='rect')return [e.textContent,null];
          const matrix=Array.from(e.parentNode.transform.baseVal).reduce((a,b)=>a.multiply(b.matrix),new DOMMatrix());
          const [x,y,width,height]=['x','y','width','height'].map(k=>Number(p.getAttribute(k)));
          return [e.textContent,...[[x,y],[x+width,y+height]].map(a=>{let b=new DOMPoint(...a).matrixTransform(matrix);return [b.x,b.y]})]
        })]})""")
    count=0
    for W,H,*pieces in data:
        bounds=[]
        for name,a,b in pieces:
            x,y=min(a[0],b[0]),min(a[1],b[1])
            X,Y=max(a[0],b[0]),max(a[1],b[1])
            assert x>=-.0001 and y>=-.0001 and X<W+.0001 and Y<H+.0001 and X-x>0 and Y-y>0,(name,a,b)
            bounds.append((x,y,X,Y,name))
            count+=1
        for a,b in combinations(bounds,2):
            assert max(a[0]-b[2],a[1]-b[3],b[0]-a[2],b[1]-a[3])>=kerf-.001,(a,b)
    return count


def all_sheets(page,raw):
    baseq=params(raw)
    canvas=page.locator('#model3d')
    watch(canvas)
    total=0
    for face,edge in product(AXES,repeat=2):
        n,side,a,b=AXES[face]
        v=AXES[edge][0]
        if v==n:continue
        dims=(740,616,680)
        u=3-n-v
        q=dict(baseq,w=dims[0],h=dims[1],d=dims[2],project='Slot '+face+' '+edge,driverWall29=face,x=dims[a]/2+5,y=dims[b]/2-7,portWall26=face,portEdge29=edge,sh=37,pl=dims[n]+134,sw=dims[u]-36,px=dims[u]/2,py=dims[v]-36.5)
        obj=page.evaluate("""q=>{const m=Mesh13.build(q);return [m.warnings,m.plates.map(p=>[p.id,p.w,p.h,p.holes])] }""",q)
        assert not obj[0] and len(obj[1])==8+int(n==1 and v==0),obj
        # Move the aperture to a perpendicular edge. The span and opening
        # on the drawing must immediately follow the gesture.
        start=next(k for k in AXES if AXES[k][0]==u and AXES[k][1]!=AXES[edge][1])
        original=dict(q,portEdge29=start,sw=dims[v]-36,px=dims[v]/2,py=dims[u]-36.5)
        imported(page,raw,original)
        tab(page,"Порт")
        page.click("#elbowFocus29")
        tick(page)
        before=project(canvas,point(q,face,edge,10))
        assert (before["wall"],before["edge"])==(face,start)
        drag(page,before["hit"],before["goal"],steps=4)
        after=project(canvas)
        assert (after["wall"],after["edge"])==(face,edge),(face,start,edge,after)
        assert page.locator('#elbowWall29').input_value()==face
        assert page.locator('#elbowEdge29').input_value()==edge
        moved=params(download(page))
        for key in ("sw","sh","px","py","pl","x","y"):
            near(moved[key],q[key])
        g=ET.fromstring(check_sheet(page,q,face,edge))
        h=g.findall(".//*[@data-driver-cut]")
        assert len(h)==1 and h[0].get('data-driver-cut')==face
        U=dims[a];V=dims[b];t=q["t"]
        lower=AXES[edge][1]
        dx=(t if n==0 else 0)+(37 if not lower and v==a and n==0 else 55 if not lower and v==a and n==1 else 0)
        dy=(t if n!=2 else 0)+(37 if not lower and v==b and n==0 else 0)
        near(float(h[0].get("cx")),q["x"]-dx)
        near(float(h[0].get("cy")),q["y"]-dy)
        page.click('#go20_finish')
        page.click('button[data-do="draw"]:visible')
        cnt=stock(page)
        assert cnt==8+int(n==1 and v==0),cnt
        page.click('#go20_box')
        total+=cnt
        print('DRAW',face,edge,cnt,'OK, slot, driver, section, bounds and kerf 3mm',flush=True)
    assert total==196
    print("24 exports and 196 blanks verified",flush=True)


def mixed_stock(page,raw):
    imported(page,raw,dict(params(raw),project="Sheet selection"))
    tab(page,"Порт")
    page.select_option("#elbowWall29","right")
    tick(page)
    for k in ("ribBtn","ribUp","ribTwo"):
        page.click("#"+k)
    page.fill("#v_ribT","12")
    page.press("#v_ribT","Tab")
    tick(page)
    q=params(download(page))
    assert q["ribT"]==12 and q["ribUp"]
    page.click("#go20_finish")
    page.click('button[data-do="draw"]:visible')
    def panels():
        return page.locator("#map20 .page20").evaluate_all("""sheets=>sheets.map(s=>
            [s.querySelector('h3').textContent,...[...s.querySelectorAll('g > title')].map(e=>e.textContent)])""")
    pages=panels()
    assert len(pages)==2 and stock(page)==12
    assert all(("Ребро" in v)==("12 мм" in s[0]) for s in pages for v in s[1:])
    def change(w,h,kerf):
        for k,size in zip(("w","h","kerf"),(w,h,kerf)):
            page.fill("#sheet20_"+k,str(size))
        page.locator("#rot20").uncheck()
        page.click("#stock20 button")
        tick(page)
    change(380,440,3)
    expect(page.locator("#map20 .cuts20warn")).to_contain_text("Не размещены")
    page.click('button[data-do="svg"]:visible')
    expect(page.locator("#toast")).to_contain_text("Не все детали помещаются")
    assert not page.locator("#d21choices[open]").count()
    change(1210,680,4)
    assert stock(page,kerf=4)==12 and len(panels())>=3
    assert page.locator("#map20 .page20 svg g[transform*='rotate']").count()==0
    page.click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        page.click('#d21choices [data-kind="svg"]')
    svg=ET.fromstring(job.value.path().read_bytes())
    holes=svg.findall(".//*[@data-driver-cut]")
    assert len(holes)==1 and holes[0].get('data-driver-cut')=='front'
    assert len(svg.findall(".//*[@data-elbow-stock]"))==6
    assert params(download(page))["stock22"]==dict(w=1210,h=680,kerf=4,rotate=False)
    page.click("#go20_box")
    print("18 / 12 mm stock, partial layout blocked, recovery without rotation and 4 mm kerf OK",flush=True)


def blocked(page,raw):
    q=params(raw)
    pair=dict(q,stiffeners=[dict(face='left',x1=41,y1=235,x2=260,y2=235,b=18,h=32)])
    start=imported(page,raw,pair)
    tab(page,"Порт")
    page.select_option("#elbowWall29","right")
    expect(page.locator("#toast")).to_contain_text("ребро")
    assert params(download(page))==start
    # Open a bad historical layout for repair. Never issue cutting instructions.
    bad=dict(pair,portWall26="right",portEdge29="bottom",pl=q["w"]+140)
    saved=imported(page,raw,bad)
    assert saved["portWall26"]=="right"
    page.click("#go20_finish")
    page.click('button[data-do="draw"]:visible')
    expect(page.locator("#map20 .cuts20warn").first).to_be_attached()
    assert not page.locator("#map20 table").count()
    page.click("#go20_box")
    print("Brace conflict: invalid switch and unsafe cut list blocked",flush=True)


def lining(page,q):
    tab(page,"Наполнение")
    page.click("#fm20open")
    page.click("#fm20all")
    page.click("#fm20apply")
    expect(page.locator("#foamDialog20")).to_be_hidden()
    after=params(download(page))
    assert all(after[k]==q[k] for k in ("driverWall29","x","y","portWall26","pl","sh"))
    # The entire bottom is inside the duct and is deliberately skipped.
    assert set(after["foam20"])==set(AXES)-{"bottom"},after["foam20"]
    use=page.evaluate("""q=>{
      const foam=foamGeometry20(q), result=simulate(q);
      return [foam.parts.map(a=>a.box),foam.solid,result.net,result.fb]
    }""",after)
    boxes,solid,net,fb=use
    # Cartesian envelopes of the upward facing 316 mm driver, the slot and
    # its unrestricted outlet in the 560 x 410 x 380 mm standard enclosure.
    keepouts=[[122,18,32,438,192,348],[18,340,18,542,392,362],[18,166,18,70,340,362]]
    def volume(a):
        return (a[3]-a[0])*(a[4]-a[1])*(a[5]-a[2])/1e6
    for i,a in enumerate(boxes):
        assert volume(a)>0
        for other in boxes[:i]+keepouts:
            assert any(a[d+3]<=other[d] or a[d]>=other[d+3] for d in range(3)),(a,other)
    near(sum(map(volume,boxes)),9.8506)
    near(solid,sum(map(volume,boxes))*.005)
    near(net,52.538112-solid)
    assert fb>0
    page.keyboard.press("Control+z")
    tick(page)
    assert params(download(page))==q
    tab(page,"Порт")


def plate_editor(page,raw):
    imported(page,raw,dict(params(raw),project="Side plate"))
    tab(page,"Порт")
    page.select_option("#elbowWall29","right")
    tick(page)
    page.click("#sideRight22")
    expect(page.locator("#modalContent")).to_contain_text("Выход будет на фасаде")
    page.click("#keepElbow29")
    base=params(download(page))
    assert base["portWall26"]=="right" and not base.get("fins18")
    page.click("#plateEdit29")
    expect(page.locator("#finMap18")).to_be_visible()
    page.click("#finApply18")
    tick(page)
    saved=params(download(page))
    assert len(saved["fins18"])==1
    page.click("#ribBtn")
    expect(page.locator("#finMap18")).to_be_visible()
    page.fill('#finFields18 [data-f="z2"]',"475")
    page.click("#finApply18")
    tick(page)
    changed=params(download(page))
    assert changed["fins18"][0]["z2"]==475 and changed["portWall26"]=="right"
    net,fb,*_=values(page,changed)
    net0,fb0,*_=values(page,base)
    near(net,net0)
    assert fb<fb0
    throat=page.evaluate("q=>portGeometry(q).fin18.minArea",changed)
    text=f"{throat/100:.2f}".replace(".",",")
    expect(page.locator("#bendNote")).to_contain_text(text)
    expect(page.locator("#ribCard")).to_contain_text(text)
    page.keyboard.press("Control+z")
    tick(page)
    assert params(download(page))==saved
    print("Non-front unfolded editor, in-place plate edits, minimum section and undo OK",flush=True)


def transitions(page,raw):
    q=params(raw)
    # A linked plate must be repositioned before validating the shorter leg.
    for i,(plate,face,dest,axis,coord) in enumerate((
        (dict(x1=515,x2=515,z1=21,z2=141,t=18,link29="right"), "front","right","x2",335),
        (dict(x1=30,x2=30,z1=580,z2=700,t=18,link29="back"), "right","front","z2",520))):
        item=dict(q,project="Plate "+str(i),portWall26=face,fins18=[plate],
                  pl=q["d" if face=="front" else "w"]+140)
        original=imported(page,raw,item)
        tab(page,"Порт")
        page.select_option("#elbowWall29",dest)
        tick(page)
        after=params(download(page))
        assert after.get("portWall26","front")==dest and after["fins18"][0][axis]==coord
        page.keyboard.press("Control+z")
        tick(page)
        assert params(download(page))==original

    # The last case also exercises the return-board field and tuning dialog.
    for size in (125,151):
        page.fill("#bendUp",str(size))
        page.press("#bendUp","Tab")
        tick(page)
        after=params(download(page))
        assert after["pl"]==after["w"]+size
        assert after["fins18"][0]["z2"]==after["pl"]
    active=imported(page,raw,item)
    net,fb,*_=values(page,active)
    tab(page,"Корпус")
    page.click("#tune")
    page.fill("#target",f"{net+.2:.9f}")
    page.fill("#tf",f"{fb*1.01:.9f}")
    expect(page.locator("#apply")).to_be_enabled()
    page.click("#apply")
    tick(page)
    changed=params(download(page))
    near(changed["fins18"][0]["z2"],changed["pl"])
    new_net,new_fb,*_=values(page,changed)
    near(new_net,net+.2,5e-6)
    near(new_fb,fb*1.01,5e-6)

    # Converting back to a tube must not place it inside an offset driver.
    original=imported(page,raw,dict(q,x=359,y=180,project="Offset"))
    tab(page,"Порт")
    page.click("#tube")
    tick(page)
    after=params(download(page))
    assert not after["slot"] and after["x"]==359 and after["y"]==180
    assert (after["px"]-359)**2+(after["py"]-180)**2>=(after["diam"]/2+after["pd"]*.59)**2
    assert not page.evaluate("q=>portProblem20(q)",after)
    page.keyboard.press("Control+z")
    tick(page)
    assert params(download(page))==original
    # Inactive invalid pairs must not break the next switch back to vented.
    invalid=dict(original,vent=False,project="Invalid",portWall26="right",portEdge29="left")
    assert imported(page,raw,invalid,rejected=True)==original
    print("Linked plates, offset driver, tube conversion and invalid hidden slot import OK",flush=True)


def top_driver(page,raw):
    q=params(raw)
    imported(page,raw,q)
    tab(page,"Порт")
    page.select_option("#elbowWall29","right")
    tab(page,"Корпус")
    page.select_option("#driverWall29","top")
    tick(page)
    q=params(download(page))
    assert q["driverWall29"]=="top" and q["portWall26"]=="right"
    tab(page,"Порт")
    svg=check_sheet(page,q,"right","bottom")
    assert ET.fromstring(svg).find(".//*[@data-driver-cut]").get("data-driver-cut")=="top"
    chart_export(page,q)
    page.click("#go20_analysis")
    page.locator('[data-do="lt"]:visible').first.click()
    expect(page.locator("#ltError18")).to_be_hidden()
    message=page.locator("#ltWarn18").inner_text()
    assert "щель 344 × 34 мм" in message and "пересеч" not in message,message
    expect(page.locator("#ltBasic18")).to_contain_text("52,5 л · 29 Гц")
    page.locator("dialog.i18 .i18top button").click()
    page.click("#go20_box")
    tab(page,"Порт")
    lining(page,q)
    for key in ("ribBtn","ribUp","ribTwo"):
        page.click("#"+key)
    tick(page)
    q=params(download(page))
    assert q["ribCount"]==2 and q["ribUp"]
    page.click("#go20_finish")
    page.click('button[data-do="draw"]:visible')
    assert stock(page)==12
    page.click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        page.click('#d21choices [data-kind="pdf"]')
    pdf=job.value.path().read_bytes()
    assert pdf.startswith(b"%PDF-") and b"%%EOF" in pdf[-100:]
    print("Driver up, slot on right, two through ribs, layout and PDF verified",flush=True)


if __name__=="__main__":
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    folder=Path(sys.argv[1]) if len(sys.argv)>1 else Path("dist")
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,folder) as page:
            page.click("#iwProject")
            page.click("#iwClose")
            reference_box(page)
            tab(page,"Порт")
            page.click("#elbow")
            raw=download(page)
            all_sheets(page,raw)
            plate_editor(page,raw)
            transitions(page,raw)
            mixed_stock(page,raw)
            blocked(page,raw)
            top_driver(page,raw)
        browser.close()
