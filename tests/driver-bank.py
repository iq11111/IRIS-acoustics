"""Common chamber, identical front-mounted pistons. No microphone data.
Exercise the downloadable app, drive it through the public UI and compare
its numerical outputs with a per-driver circuit and a separate area integral.
"""
import cmath
from importlib import import_module
import json
import math
import os
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright, expect
from browser import local_app, params, download, reopen
from elbow import watch
shape = import_module("driver-shape")
opening, tick = shape.opening, shape.tick


def points(q):
    twin = q.get("twin21")
    return [(v["x"], v["y"]) for v in ([q, twin, *twin.get("more", [])] if twin else [q])]


def equal(left, right, tol=1e-7):
    assert abs(left-right) <= tol, (left, right, tol)


def physics(page, q):
    """Independent per-coil network, complex acoustic sum at one microphone."""
    q = dict(q, vent=False, hp=0, lp=0, speed=343, fill='none', angle=23, dist=1.7, rs=.31,
             foam20=None, pe=250, le=.45, disp=2, tsData=None, brace=0)
    pts = points(q)
    count = len(pts)
    assert count in (2, 3, 10)
    rho, c, t = 1.204, q["speed"], q["t"]
    volume = math.prod(q[k]-2*t for k in ("w", "h", "d")) / 1e9 - q["disp"]*count/1000
    S = q["sd"]*1e-4
    K = rho*c*c*S*S
    w0 = math.tau*q["fs"]
    mass = K/(q["vas"]*.001*w0*w0)
    stiffness = mass*w0*w0 + count*K/volume
    resistance = mass*w0/q["qms"]
    bl = math.sqrt(q["re"]*mass*w0/q["qes"])
    radius = math.sqrt(S/math.pi)
    # Independent Simpson quadrature in r, with a trapezoid rule in angle.
    # Front reference delay dist/c is subtracted in the main graph.
    theta = math.radians(q["angle"])
    mic = (q["w"]/2000+q["dist"]*math.sin(theta), q["h"]/2000, -q["dist"]*math.cos(theta))
    circles = []
    twin=q['twin21']
    for (x,y),head in zip(pts,[q,twin,*twin.get('more',[])],strict=True):
        # Each local panel has two axes in world coordinates. No IRIS projection code.
        u,v=x*.001,y*.001
        origin,n={'front':((u,v,0),2),'back':((u,v,q['d']*.001),2),
                  'left':((0,v,u),0),'right':((q['w']*.001,v,u),0),
                  'top':((u,0,v),1),'bottom':((u,q['h']*.001,v),1)}[head.get("driverWall29","front")]
        delta=[a-b for a,b in zip(mic,origin)]
        height=delta.pop(n)
        b=math.hypot(*delta)
        data = []
        for j in range(1, 41):
            r = radius*j/40
            coeff = [2,4][j%2] if j<40 else 1
            for i in range(48):
                d = math.sqrt(height**2 + r*r + b*b - 2*b*r*math.cos(math.tau*i/48))
                data.append((d, 2*j*coeff/(3*40**2*48*d)))
        circles.append(data)
    for wire in ('series', 'parallel'):
        q['twin21']['wire']=wire
        for hz in (19.5, 37, 61.25, 173, 301):
            result = page.evaluate("""q => {
                const r=simulate(q);
                return {net:r.net, row:r.rows[0], fc:r.fc}
            }""", dict(q, source13=True, sourceHz13=hz))
            row = result['row']
            equal(result['net'], volume*1000)
            equal(result['fc'], math.sqrt(stiffness/mass)/math.tau)
            s = 1j*math.tau*hz
            M = mass*s+resistance+stiffness/s
            Z = q['re']+s*q['le']*.001+bl**2/M
            load = Z*count if wire=='series' else Z/count
            current = q['volts']/(q['rs']+load)
            coil = current if wire=='series' else current/count
            v = bl*coil/M
            equal(row['exc'], math.sqrt(2)*1000*abs(v/s))
            equal(row['power'], count*q['re']*abs(coil)**2)
            equal(row['z'], abs(load))
            equal(row['zPhase'], math.degrees(cmath.phase(load)))
            pressure = 1j*rho*hz*S*v*sum(sum(a*cmath.exp(-s*(d-q['dist'])/c)
                                                       for d,a in one) for one in circles)
            equal(row['spl'],20*math.log10(abs(pressure)/2e-5),.00002)
            equal(math.remainder(row['phase']-math.degrees(cmath.phase(pressure)),360),0,.0001)
    print(count, "drivers: coil current, peak displacement, Vb, Fc, |Z| and phase, copper W, off-axis SPL and phase OK",flush=True)


def sheets(page, q, pdf=False):
    page.click('#go20_finish')
    page.click('button[data-do="draw"]:visible')
    tick(page)
    page.click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        page.click('#d21choices [data-kind="svg"]')
    root=ET.fromstring(job.value.path().read_bytes())
    centers=root.findall(".//*[@data-head-stock29]")
    assert len(centers)==len(points(q)),(len(centers),len(points(q)))
    for i, ((x,y),el) in enumerate(zip(points(q),centers,strict=True),1):
        assert int(el.get('data-head-stock29'))==i
        equal(float(el.get("cx")),x)
        equal(float(el.get("cy")),y)
        equal(float(el.get("r")),q['cut']/2)
    if q["vent"]:
        assert len(root.findall(".//*[@data-pipe-stock29]"))==1
    if pdf:
        page.click('button[data-do="svg"]:visible')
        with page.expect_download(timeout=90000) as job:
            page.click('#d21choices [data-kind="pdf"]')
        raw=job.value.path().read_bytes()
        assert raw.startswith(b'%PDF-') and b'%%EOF' in raw[-100:]
    print("Machining centres, radii, quantity, tube, SVG and requested PDF OK",flush=True)


def multiple_contours(page,template):
    from copy import deepcopy
    for kind in ('oval','square'):
        trial=deepcopy(template)
        trial['params'].update(name='IRIS '+kind,project='Common baffle',sd=118,diam=177.8,
          cut=151,depth=89,driverDepth=89,ventDia=18,disp=1.1,twin21=None,vent=False,
          x=175,y=166,w=935,h=340,t=18,d=262,rated21=4,volts=2.83)
        opening(page,trial)
        page.click('#go20_speaker')
        page.click('#d21Frame')
        page.click('#fr_'+kind)
        if kind=='oval':page.click('#fr_69')
        page.click('#fr_apply')
        page.click('#go20_box')
        page.select_option('#driverCount29','3')
        expect(page.locator('[data-remove-head]')).to_have_count(3)
        expect(page.locator('dialog[open]')).to_have_count(0)
        data=download(page)
        q=params(data)
        assert q['sd']==118
        assert points(q)[0]==(175,166)
        opening(page,json.loads(data))
        assert params(download(page))==q
        page.click('#go20_finish')
        page.click('button[data-do="draw"]:visible')
        tick(page)
        page.click('button[data-do="svg"]:visible')
        with page.expect_download() as job:
            page.click('#d21choices [data-kind="svg"]')
        root=ET.fromstring(job.value.path().read_bytes())
        panel=root.find('.//*[@data-frame-stock="front"]')
        assert panel is not None
        mounts=panel.findall('.//*[@data-driver29="mount"]')
        assert len(mounts)==3
        for (x,y),el in zip(points(q),mounts,strict=True):
            tx,ty=map(float,el.get('transform').split(')')[0].split('(')[1].split())
            equal(x,tx,.001)
            equal(y,ty,.001)
            assert len(el.findall('.//*[@data-drill29]'))==q['contour29']['bolts']['count']
            assert len(el.findall('.//*[@data-driver29="cut"]'))==1
        print(kind,"three contours, mounting centres, drill counts and round trip OK",flush=True)


def run(page, out):
    page.on('pageerror', lambda e:print(e.stack[:420],flush=True))
    page.set_default_timeout(12000)
    page.click('#iwProject')
    page.click('#iwClose')
    tick(page)
    template = shape.demonstration(json.loads(download(page)))
    multiple_contours(page,template)
    d=template['params']
    d.update(name='IRIS · Test 275',project='Two drivers',w=774.9,h=324,t=18,d=457.1,x=185,y=162,
             vent=True,pd=94,px=650,py=231,pl=340,portWall26='front',rated21=4,volts=10)
    opening(page,template)
    page.click('#go20_box')
    page.click('[data-do="twin"]:visible')
    expect(page.locator("dialog[open]")).to_have_count(0)
    expect(page.locator("#driverCount29")).to_have_value('2')
    expect(page.locator("[data-remove-head]")).to_have_count(2)
    two=download(page)
    q=params(two)
    assert len(points(q))==2 and q['rated21']==2 and q['volts']==10
    for k in ('w','h','d','x','y','px','py','pd','pl'):
        equal(q[k],d[k])
    assert json.loads(two)['schemaVersion']==1
    assert (q['twin21']['x']-q['px'])**2+(q['twin21']['y']-q['py'])**2>((q['pd']+q['diam'])/2)**2
    if out:
        page.mouse.move(2,2)
        page.screenshot(path=str(out/'two5.png'))
    # Read a v0 legacy pair and save it in the established schema.
    legacy=json.loads(two)
    legacy.pop('schemaVersion')
    legacy.pop('format')
    legacy['app']='RIS BoxLab'
    opening(page,legacy)
    previous=json.loads(download(page))
    assert previous['schemaVersion']==1 and previous['params']==q
    # A future document may carry unknown data. Never erase the current pair.
    future=dict(previous,schemaVersion=4,params=dict(q,x=215))
    opening(page,future,False)
    expect(page.locator("#toast")).to_contain_text('схема проекта')
    assert params(download(page))==q
    print("Schema 0 to 1, future data rejected without replacement OK",flush=True)
    # Removal and restoration from a legacy two-driver document.
    opening(page,json.loads(two))
    page.click('#go20_box')
    page.click('[data-remove-head="0"]')
    assert points(params(download(page)))==points(q)[1:]
    page.keyboard.press('Control+z')
    tick(page)
    assert params(download(page))==q
    sheets(page,q)
    page.click('#go20_box')
    page.select_option('#driverCount29','10')
    expect(page.locator('#growHeads29')).to_be_visible()
    assert params(download(page))==q
    page.click('#growHeads29')
    expect(page.locator('#driverCount29')).to_have_value('10')
    expect(page.locator('[data-remove-head]')).to_have_count(10)
    expect(page.locator('[data-do=twin]:visible')).to_be_disabled()
    if out:
        page.screenshot(path=str(out/'ten5.png'))
    data=download(page)
    before=params(data)
    assert json.loads(data)['schemaVersion']==2 and len(points(before))==10
    # Startup validates the saved group before loading the drawing module.
    page.reload()
    page.click('#go20_box')
    expect(page.locator('#driverCount29')).to_have_value('10')
    expect(page.locator('[data-remove-head]')).to_have_count(10)
    assert params(download(page))==before
    equal(before['rated21'],.4)
    for j,(x,y) in enumerate(points(before)):
        for u,v in points(before)[:j]:
            assert math.hypot(x-u,y-v)>=before['diam']-.001
    opening(page,json.loads(data))
    assert params(download(page))==before
    physics(page,params(data))
    sheets(page,before,True)
    page.click('#go20_box')
    page.select_option('#driverWire29','series')
    seq=params(download(page))
    equal(seq['rated21'],40)
    equal(seq['volts'],10)
    page.click('[data-remove-head="4"]')
    after=params(download(page))
    assert points(after)==points(seq)[:4]+points(seq)[5:]
    equal(after['rated21'],36)
    page.keyboard.press('Control+z')
    tick(page)
    assert params(download(page))==seq
    page.keyboard.press('Control+Shift+z')
    tick(page)
    assert params(download(page))==after
    for bad in ([dict(x=100,y=100)]*9,[dict(x=-5,y=100)],[dict(x="11",y=100)]):
        invalid=json.loads(data)
        invalid["params"]["twin21"]["more"]=bad
        opening(page,invalid,False)
        assert params(download(page))==after
    print("Inline 2 to 10, resize opt-in, remove first and middle, load, undo and redo OK",flush=True)
    # Independently move the third driver. Keep the two original centres.
    d.update(project='Three heads',vent=False,w=1440,h=680,x=220,y=330,twin21=None)
    opening(page,template)
    page.click('#go20_box')
    page.select_option('#driverCount29','3')
    expect(page.locator('[data-remove-head]')).to_have_count(3)
    def edit(x,y):
        if not page.locator('#headPos29').count():
            page.click('[data-pick-head="2"]')
        page.fill('#headPos29 input[name="x"]',str(x))
        page.fill('#headPos29 input[name="y"]',str(y))
        page.click('#headPos29 button')
        tick(page)
    original=params(download(page))
    edit(220,330)
    expect(page.locator('#heads29 [role=status]')).not_to_be_empty()
    assert original==params(download(page))
    edit(1100,330)
    now=params(download(page))
    assert points(now)==points(original)[:2]+[(1100,330)]
    physics(page,params(download(page)))
    canvas=page.locator('#model3d')
    watch(canvas)
    page.select_option('#driverWire29','series')
    tick(page)
    line=canvas.evaluate("""c=>{
        const D=c.testProjection, b=c.getBoundingClientRect();
        return [1100,1170].map(x=>D.project(x,330,-D.separation).map((u,i)=>u+(i?b.top:b.left)))
    }""")
    page.mouse.move(*line[0])
    page.mouse.down()
    page.mouse.move(*line[1],steps=5)
    page.mouse.up()
    tick(page)
    dragged=params(download(page))
    assert points(dragged)[:2]==points(now)[:2]
    equal(points(dragged)[2][0],1170,2)
    print("Individual third-driver drag in 3D OK",flush=True)
    page.set_viewport_size(dict(width=393,height=852))
    page.click('#go20_box')
    expect(page.locator('#heads29')).to_be_visible()
    assert page.locator('#heads29').evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    if out: page.screenshot(path=str(out/'bank-phone5.png'))
    page.click('[data-remove-head="1"]')
    expect(page.locator('#driverCount29')).to_have_value("2")
    page.click('[data-remove-head="0"]')
    expect(page.locator('#driverCount29')).to_have_value("1")
    expect(page.locator('[data-remove-head]')).to_have_count(0)
    print("Inline 393 px and removal to one OK",flush=True)


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else 'dist')) as page:
            run(page,Path(sys.argv[2]) if len(sys.argv)>2 else None)
        browser.close()
