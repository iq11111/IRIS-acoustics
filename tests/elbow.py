"""L-slot regression. World-coordinate integration independent of IRIS quadrature.

Run python3 tests/elbow.py [dist]. Offline only. Synthetic small-signal model.
"""
from cmath import exp, phase
from itertools import product
from math import cos, sin, sqrt, pi, tau, log10, hypot, dist, degrees, radians, isclose
import os
from pathlib import Path
import sys
import json
import xml.etree.ElementTree as ET

from browser import local_app, download, params, reopen
from playwright.sync_api import expect, sync_playwright


# Normal axis, positive face, increasing plate U and V in world coordinates.
AXES = {"front": (2, False, 0, 1), "back": (2, True, 0, 1),
        "left": (0, False, 2, 1), "right": (0, True, 2, 1),
        "top": (1, False, 0, 2), "bottom": (1, True, 0, 2)}
FREQ = [17, 47, 105, 194]


def near(got, expected, tolerance=1e-8):
    assert isinstance(got, (int, float)) and abs(got-expected) <= tolerance, (got,expected,tolerance)


def simpson(n):
    for i in range(n+1):
        yield i/n, (1 if i in (0,n) else 4 if i % 2 else 2)/(3*n)


def oracle(q, face, edge, *, rear_mid=False, anchors=None):
    # The baffle is a plane here. A directional / shadow model is out of scope.
    size = q["w"], q["h"], q["d"]
    t, height, length = q["t"], q["sh"], q["pl"]
    normal, positive, a, b = AXES[face]
    across, side, _, _ = AXES[edge]
    span = 3-normal-across
    width = size[span]-2*t
    shelf = size[normal]-2*t-height
    rise = length-size[normal]
    free = size[across]-3*t-height-rise
    if rear_mid:
        # Independent partition of the air and stock. Integral from the top
        # inlet through the vertical run and the rear panel opening.
        assert (face,edge)==('back','top')
        w,h,d=size
        z,y=(d/2,h/2) if anchors is None else anchors
        shelf=d-z-2*t-height
        rise=y-t-height/2
        sill=height+t
        free=z-t
        length=(d-z-t)+(y-t-height/2)+t
    assert min(shelf-t,rise)>0 and free >= height
    # Independently partition the cavity into two boards and a column of air.
    cross = width*height
    wood = t*width*(shelf+rise+(sill if rear_mid else 0))
    air = cross*(length-t)
    net = ((size[0]-2*t)*(size[1]-2*t)*(size[2]-2*t)-wood-air)/1e6-q["disp"]-q["brace"]
    leff = length+q["end"]*sqrt(4*cross/pi)
    c = q["speed"]
    fb = c/tau*sqrt(cross/(net*leff))
    mic = [size[0]/2+1000*q["dist"]*sin(radians(q["angle"])),
           size[1]/2, -1000*q["dist"]*cos(radians(q["angle"]))]
    port = [x/2 for x in size]
    port[normal] = size[normal]*positive
    port[across] = size[across]-t-height/2 if side else t+height/2
    if rear_mid:port[1]=y
    driver = [x/2 for x in size]
    dn, dp, da, db = AXES[q.get("driverWall29","front")]
    driver[dn] = size[dn]*dp
    driver[da], driver[db] = q["x"], q["y"]
    def ranges(center, u, v, samples):
        for x,y,weight in samples:
            point = list(center)
            point[u] += x
            point[v] += y
            yield dist(mic,point)/1000, weight
    radius = sqrt(q["sd"]*100/pi)
    cone = list(ranges(driver, da, db,
                ((radius*sqrt(r)*cos(i*tau/32), radius*sqrt(r)*sin(i*tau/32), w/32)
                 for r,w in simpson(24) for i in range(32))))
    slot = list(ranges(port,span,across,
                (((x-.5)*width, (y-.5)*height, wx*wy)
                 for (x,wx),(y,wy) in product(simpson(80),simpson(10)))))
    # SI electrical / mechanical impedances in series with the acoustic load.
    # Two distinct reference cases: ideal walls and the actual starter
    # project (empty cabinet Qa 100 plus viscous losses in the slot).
    assert q["fill"] in ("1","none") and not q.get("fillProfiles")
    assert not any(q.get(k) for k in ("bevelOuter","bevelInner","hp","lp","rib","foam20"))
    rho, area, S = 1.204, cross*1e-6, q["sd"]*1e-4
    ca = net*.001/(rho*c*c)
    ma = rho*leff*.001/area
    ws = tau*q["fs"]
    cms = q["vas"]*.001/(rho*c*c*S*S)
    mms = 1/(cms*ws*ws)
    bl = sqrt(ws*mms*q["re"]/q["qes"])
    ref = rho*S*bl/(tau*q["dist"]*mms*(q["re"]+q["rs"]))
    loss = tau*fb*ca/q["ql"]
    ra = 1/(tau*fb*ca*100) if q["fill"]=="1" else 0
    wetted = 2*(width+height)*.001
    def sample(freq):
        jw = 1j*tau*freq
        def green(points):
            return sum(w*exp(-jw*(r-q["dist"])/c)/r for r,w in points)
        shear = sqrt(rho*1.81e-5*pi*freq) if q.get("portFriction") else 0
        zport = jw*ma + shear*wetted*(length*.001)/area**2
        cavity = 1/(1/(ra+1/(jw*ca))+loss+1/zport)
        zm = ws*mms/q["qms"]+jw*mms+1/(jw*cms)+S*S*cavity
        ze = q["re"]+jw*q["le"]*.001+bl*bl/zm
        v = bl/((ze+q["rs"])*zm)
        pressure = S*v*cavity
        emitted = (S*v-loss*pressure)*green(cone)-pressure/zport*green(slot)
        sound = 1j*rho*freq*emitted
        return [20*log10(abs(sound)/ref), degrees(phase(sound)), abs(ze)]
    return dict(width=width, shelf=shelf, rise=rise, free=free, area=cross,
                air=air, wood=wood, net=net, leff=leff, fb=fb,
                r=dist(port,mic)/1000, center=port, width2=width if span==a else height,
                height2=width if span==b else height, samples=list(map(sample,FREQ)))


def physics(page, base):
    assert not base.get("tsData") and not base.get("stiffeners")
    totals = 0
    for face, edge in product(AXES, repeat=2):
        n, side, u, v = AXES[face]
        if n == AXES[edge][0]:
            continue
        size = 674, 527, 603
        q = dict(base,w=size[0],h=size[1],d=size[2],t=19,sh=29,pl=size[n]+112,
                 x=size[u]/2+8,y=size[v]/2-6,portWall26=face,portEdge29=edge,
                 driverWall29=face,fill="none",portFriction=False,angle=31,dist=1.27,
                 hp=0,lp=0,rs=.35,volts=2.83,bevelInner=0,bevelOuter=0,rib=False)
        expected = oracle(q,face,edge)
        got = page.evaluate("""([q,freq])=>{
         const g=portGeometry(q), f=Elbow29.frame(q), panels=Elbow29.panels(q);
         const results=freq.map(sourceHz13=>simulate({...q,source13:true,sourceHz13}));
         const r=results[0], A=panels.reduce((s,p)=>s+p.w*p.h,0);
         const volume=f.blocks().reduce((s,a)=>s+(a[3]-a[0])*(a[4]-a[1])*(a[5]-a[2]),0);
         const extra={...q,rib:true,ribT:12,ribH:q.sh,ribX:f.W*.42,ribCount:1,
           ribDir:'v',ribUp:true,bevelInner:6,bevelOuter:5,portFriction:true};
         const rib=portGeometry(extra), rr=simulate({...extra,source13:true,sourceHz13:67,phasorTrace15:true});
         const narrow={...q,pl:f.D+f.H-3*q.t-q.sh-9};
         const nr=simulate({...narrow,source13:true,sourceHz13:44});
         const blocked={...narrow,pl:narrow.pl+9};
         let over=false;
         try {simulate({...blocked,pl:blocked.pl+.1})}catch(e){over=e instanceof RangeError}
         return {width:g.sw, shelf:g.shelfLen,rise:g.up,free:g.topGap,area:g.a,air:g.airMm3,
           wood:g.boardsMm3,leff:g.leff,fb:r.fb,r:r.rPort,net:r.net,center:f.path[0],
           width2:f.mouth.w,height2:f.mouth.h,panels:A-(panels.some(o=>o.opening)?g.a:0),
           volume,back:portLength(q,r.net,r.fb),closed:simulate({...blocked,source13:true,sourceHz13:40}).fb,over,
           narrow:nr.gap13.active&&portLength(narrow,nr.net,nr.fb),
           divided:rib.split&&Number.isFinite(rr.rows[0].db)&&rib.ribUp,
           budget:rib.airMm3+rib.boardsMm3+rib.ribsMm3,
           samples:results.map(({rows:[r]})=>[r.db,r.phase,r.z])}
        }""",[q,FREQ])
        for key in expected.keys()-{"samples","center"}:
            near(got[key],expected[key])
        assert got["center"] == expected["center"]
        for (db,ph,z),(db0,ph0,z0) in zip(got["samples"],expected["samples"]):
            near(db,db0,2e-6)
            near((ph-ph0+180)%360-180,0,2e-5)
            near(z,z0)
            totals += 1
        near(got["volume"],expected["wood"]+expected["air"])
        near(got["budget"],got["volume"])
        near(got["back"],q["pl"],1e-6)
        near(got["narrow"],q["pl"]+expected["free"]-9,1e-6)
        assert got["closed"] is None and got["over"] and got["divided"]
        w,h,d = size
        near(got["panels"],2*(w*h+w*(d-38)+(h-38)*(d-38))-expected["area"])
    assert totals == 96
    print("24 orientations, 96 complex responses vs independent SI circuit + Simpson integration,"
          " volume, stock, inverse tuning, split, blocked and invalid legs OK",flush=True)

def independent_positions(page,base):
    # Different walls for the same source/microphone must not move the
    # listening origin. The surface along the duct has no space for a driver.
    size=(759,711,803)
    total=blocked=0
    worst=[0.,0.,0.]
    for face,edge in product(AXES,repeat=2):
        n=AXES[face][0]
        if n==AXES[edge][0]:
            continue
        for driver,(_,_,u,v) in AXES.items():
            if driver==face:
                continue  # Covered separately, using ideal loss conditions.
            q=dict(base,w=size[0],h=size[1],d=size[2],t=19,sh=31,pl=size[n]+97.5,
                   x=size[u]/2+5,y=size[v]/2-5,portWall26=face,portEdge29=edge,
                   driverWall29=driver,fill="1",portFriction=True,angle=-29,dist=1.36,
                   hp=0,lp=0,rs=.35,volts=2.83,bevelInner=0,bevelOuter=0,rib=False)
            got=page.evaluate("""([q,fs])=>{
             Elbow29.sync(q);
             const problem=DW29.problem(q);
             if(problem)return {problem};
             const all=fs.map(sourceHz13=>simulate({...q,source13:true,sourceHz13}));
             return {fb:all[0].fb,net:all[0].net,r:all[0].rPort,
                     samples:all.map(({rows:[r]})=>[r.db,r.phase,r.z])}
            }""",[q,FREQ])
            if driver==edge:
                assert "Г-порт" in got.get("problem",""),(face,edge,driver,got)
                blocked+=1
                continue
            assert "problem" not in got,(face,edge,driver,got)
            expected=oracle(q,face,edge)
            for k in ("fb","net","r"):
                near(got[k],expected[k])
            for (db,ph,z),(a,b,c) in zip(got["samples"],expected["samples"],strict=True):
                delta=[abs(db-a),abs((ph-b+180)%360-180),abs(z-c)]
                for i,(d,tolerance) in enumerate(zip(delta,[2e-6,2e-5,1e-8])):
                    near(d,0,tolerance)
                    worst[i]=max(worst[i],d)
                total+=1
    assert (total,blocked)==(384,24)
    print("96 admissible independent driver placements, 384 comparisons with losses,"
          " 24 forbidden overlaps. Max errors dB/deg/ohm:",worst,flush=True)


def tick(page):
    page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))")


def watch(canvas):
    # Observe the projection already sent to the issue labels, leaving the renderer untouched.
    canvas.evaluate("""c=>{
      const show=c.risProject;
      c.risProject=data=>{c.testProjection=data;show?.(data)}
    }""")


def project(canvas,pt=None):
    return canvas.evaluate("""(c,pt)=>{
      const d=c.testProjection,r=c.getBoundingClientRect(),to=([x,y])=>[x+r.left,y+r.top];
      const P=d.project,o=P(0,0,0);
      const [x,y,z]=[[1,0,0],[0,1,0],[0,0,1]].map(a=>P(...a).map((v,i)=>(v-o[i])/d.scale));
      const eye=[y[1]*z[0]-y[0]*z[1],z[1]*x[0]-z[0]*x[1],x[1]*y[0]-x[0]*y[1]];
      return {eye, hit:to(d.outer),inner:to(d.inner), wall:d.slot29?.wall,edge:d.slot29?.edge,
       handles:Object.fromEntries(Object.entries(d.handles).map(([k,a])=>[k,to(a)])),
       goal:pt?to(P(...pt)):null}
    }""",pt)


def rotate(page,canvas,start,finish):
    from math import atan2, asin
    page.click("#elbowFocus29")
    tick(page)
    x,y,z=project(canvas)["eye"]
    vector=[0,0,0]
    for k in (start,finish):
        i,sign,_,_=AXES[k]
        vector[i]=1 if sign else -1
    yaw=atan2(vector[0],-vector[2])
    pitch=asin(-vector[1]/sqrt(2))
    dx=-((yaw-atan2(x,-z)+pi)%tau-pi)/.009
    dy=(pitch-asin(-y))/.0075
    rect=canvas.bounding_box()
    X=rect["x"]+(rect["width"]-100 if dx<0 else 100)
    Y=rect["y"]+rect["height"]*.45
    page.mouse.move(X,Y)
    page.mouse.down()
    page.mouse.move(X+dx,Y+dy,steps=6)
    page.mouse.up()
    tick(page)
    camera=project(canvas)
    for k in (start,finish):
        i,sign,_,_=AXES[k]
        assert camera["eye"][i]*(1 if sign else -1)>.55,(start,finish,camera)


def point(q,face,edge,offset=0):
    size=q["w"],q["h"],q["d"]
    n,side,_,_=AXES[face]
    v,high,_,_=AXES[edge]
    pt=[x/2 for x in size]
    pt[n]=side*size[n]
    m=q["t"]+q["sh"]/2+offset
    pt[v]=size[v]-m if high else m
    return pt


def drag(page,origin,end,steps=8,cdp=None):
    if cdp:
        for kind,pt in (("touchStart",origin),("touchMove",end),("touchEnd",None)):
            points=[{"x":pt[0],"y":pt[1]}] if pt else []
            cdp.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":points})
    else:
        page.mouse.move(*origin)
        page.mouse.down()
        page.mouse.move(*end,steps=steps)
        page.mouse.up()
    tick(page)


def check_sheet(page,q,face,edge):
    page.click("#go20_finish")
    page.click('button[data-do="draw"]:visible')
    page.click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        page.click('#d21choices [data-kind="svg"]')
    data=job.value.path().read_bytes()
    assert b"NaN" not in data and b"Infinity" not in data
    svg=ET.fromstring(data)
    panel=svg.find(".//*[@data-elbow-panel]")
    assert (panel.get("data-elbow-panel"),panel.get("data-elbow-edge"))==(face,edge)
    hole=panel.find(".//*[@data-elbow-hole]")
    center=point(q,face,edge)
    size=q["w"],q["h"],q["d"]
    t=q["t"]
    normal,_,u,v=AXES[face]
    span=3-normal-AXES[edge][0]
    width=size[span]-2*t
    for axis,coord,attr in ((u,"x","width"),(v,"y","height")):
        length=width if axis==span else q["sh"]
        off=t if axis==2 or normal==0 else 0
        near(float(hole.get(attr)),length)
        near(float(hole.get(coord)),center[axis]-length/2-off)
    shelf=size[normal]-2*t-q["sh"]
    rise=q["pl"]-size[normal]
    near(float(svg.find(".//*[@data-elbow-board='shelf']").get("width")),shelf)
    near(float(svg.find(".//*[@data-elbow-board='return']").get("height")),rise)
    blanks=panel.findall(".//*[@data-blank]")
    cut=svg.findall(".//*[@data-elbow-stock]")
    assert len(cut)==5+len(blanks)
    assert sorted(s.get("data-elbow-stock") for s in cut)==sorted([*AXES]+[face]*(len(blanks)-1))
    holes=svg.findall(".//*[@data-slot-opening]")
    assert len(holes)==int(normal==2 or normal==1 and span==0)
    assert not holes or holes[0].get("data-slot-opening")==face
    assert len(svg.findall(".//*[@data-driver-cut]"))==1
    area=sum(float(a.get("width"))*float(a.get("height")) for a in blanks)
    if holes:
        area-=width*q["sh"]
    du,dv=t if normal==0 else 0,t if normal!=2 else 0
    near(area,(size[u]-2*du)*(size[v]-2*dv)-width*q["sh"])
    cells=page.locator("#map20 table tbody tr").evaluate_all(
        "rows=>rows.map(row=>[...row.cells].map(c=>c.textContent))")
    pieces=[sorted(map(float,r[2].replace(' ','').replace('\xa0','').replace(',','.').split('×'))) for r in cells]
    assert sorted([width,shelf]) in pieces and sorted([width,rise]) in pieces,cells
    assert len(cells)==7+len(blanks)
    page.click("#go20_box")
    page.get_by_role("button",name="Порт",exact=True).first.click()
    return data


def values(page,q):
    return page.evaluate("""q=>{
      const g=portGeometry(q),r=simulate(q);
      return [r.net,r.fb,g.a,g.up,g.topGap]
    }""",q)


def tab(page,name):
    page.get_by_role("button",name=name,exact=True).first.click()


def tune_and_resize(page):
    """Retune on the actual axis. Do not silently resize a different side."""
    for face in ("right","top","back","bottom","left","front"):
        page.select_option("#elbowWall29",face)
        expect(page.locator("#elbowWall29")).to_have_value(face)
        q=params(download(page))
        size="whd"[AXES[face][0]]
        other=set("whd")-{size}
        tab(page,"Корпус")
        field=page.locator("#v_"+size)
        field.fill(str(q[size]+20))
        field.press("Tab")
        tick(page)
        after=params(download(page))
        assert after["pl"]==q["pl"]+20 and after[size]==q[size]+20,(face,after["pl"])
        assert all(q[k]==after[k] for k in other)
        assert values(page,after)[3]==values(page,q)[3]
        page.keyboard.press("Control+z")
        tick(page)
        assert params(download(page))==q
        net,fb,*_=values(page,q)
        net+=.5
        fb*=.99
        page.click("#tune")
        page.fill("#target",f"{net:.9f}")
        page.fill("#tf",f"{fb:.9f}")
        expect(page.locator("#apply")).to_be_enabled()
        page.click("#apply")
        tick(page)
        changed=params(download(page))
        assert all(changed[k]==q[k] for k in other|{"x","y","sh","sw"})
        assert changed[size]!=q[size]
        net2,fb2,*_=values(page,changed)
        near(net2,net,5e-6)
        near(fb2,fb,5e-6)
        page.keyboard.press("Control+z")
        tick(page)
        assert params(download(page))==q
        tab(page,"Порт")
        print(f"Resize +20 mm and target {net2:.6f} L / {fb2:.6f} Hz on {face}: {size} OK",flush=True)


def handles(page):
    """Both sizing grips should follow their true local axis in screen space."""
    canvas=page.locator("#model3d")
    watch(canvas)
    for face in ("front","right","back","left","top","bottom"):
        page.select_option("#elbowWall29",face)
        page.click("#elbowFocus29")
        tick(page)
        for key,amount,field in (("elbow",20,"pl"),("height",-7,"sh")):
            before=params(download(page))
            shown=project(canvas)
            edge=shown["edge"]
            assert shown["wall"]==face
            x,y=shown["handles"][key]
            axis,high,_,_=AXES[edge]
            vector=[0,0,0]
            vector[axis]=amount*(-1 if high else 1)
            o=project(canvas,[0,0,0])["goal"]
            dest=project(canvas,vector)["goal"]
            drag(page,(x,y),[x+dest[0]-o[0],y+dest[1]-o[1]],steps=4)
            after=params(download(page))
            delta=after[field]-before[field]
            if field=="pl" and (face,edge)==("back","right"):
                # The return would hit the basket after 7 mm. Four intermediate
                # points at 5 mm intervals give one safe preview before refusal.
                assert 0<delta<=7 and page.evaluate("q=>Elbow29.gap(q)",after)>=0,delta
            else:
                near(delta,amount,1.5)
            page.keyboard.press("Control+z")
            tick(page)
            assert params(download(page))==before
    print("12 real handle drags on six panels with basket limit OK",flush=True)


def controls(page):
    page.check("#elbowLock29")
    before=params(download(page))
    page.select_option("#elbowWall29","top")
    q=params(download(page))
    assert q["portWall26"]=="top" and q["pl"]==before["pl"]
    assert values(page,q)[3]==before["pl"]-q["h"]
    page.uncheck("#elbowLock29")
    page.select_option("#elbowWall29","right")
    page.select_option("#elbowEdge29","bottom")
    q=params(download(page))
    page.click("#ribBtn")
    expect(page.locator("#joinRib")).to_have_count(0)
    expect(page.locator("#v_ribH")).to_have_count(0)
    rib=params(download(page))
    assert rib["rib"] and rib["ribH"]==rib["sh"]
    a=values(page,rib)
    near(a[0],values(page,q)[0])
    near(a[2],(q["sw"]-rib["ribT"])*q["sh"])
    page.select_option("#elbowWall29","front")
    moved=params(download(page))
    assert moved.get("portWall26","front")=="front" and moved["ribX"]==moved["w"]/2
    near(values(page,moved)[2],(moved["sw"]-rib["ribT"])*q["sh"])
    page.click("#ribBtn")
    print("Fixed L, side divider and cross-section after transfer OK",flush=True)


def mobile(page):
    page.set_viewport_size({"width":393,"height":852})
    cdp=page.context.new_cdp_session(page)
    cdp.send("Emulation.setTouchEmulationEnabled",{"enabled":True})
    canvas=page.locator("#model3d")
    watch(canvas)
    page.click("#elbowFocus29")
    canvas.scroll_into_view_if_needed()
    tick(page)
    x,y,z=project(canvas)["eye"]
    from math import atan2, asin
    dx=-(pi/4-atan2(x,-z))/.009
    dy=-asin(-y)/.0075
    rect=canvas.bounding_box()
    X=rect["x"]+rect["width"]-33
    Y=rect["y"]+rect["height"]*.4
    drag(page,(X,Y),(X+dx,Y+dy),cdp=cdp)
    q=params(download(page))
    canvas.scroll_into_view_if_needed()
    tick(page)
    data=project(canvas,point(q,"right","bottom"))
    assert data["eye"][0]>.55 and data["eye"][2]<-.55,data
    # Cancel an already valid preview, then try the gesture again.
    for event,pt in (("touchStart",data["hit"]),("touchMove",data["goal"]),
                     ("touchCancel",None)):
        pts=[{"x":pt[0],"y":pt[1]}] if pt else []
        cdp.send("Input.dispatchTouchEvent",{"type":event,"touchPoints":pts})
        tick(page)
        if event=="touchMove":
            assert project(canvas)["wall"]=="right",project(canvas)
    assert project(canvas)["wall"]=="front"
    assert params(download(page))==q
    canvas.scroll_into_view_if_needed()
    data=project(canvas,point(q,"right","bottom"))
    drag(page,data["hit"],data["goal"],cdp=cdp)
    assert project(canvas)["wall"]=="right"
    assert params(download(page))["portWall26"]=="right"
    print("Touch transfer and touchCancel at 393 CSS px OK",flush=True)


def chart_export(page,q):
    data=download(page,"csv")
    header,*body=data.decode("utf-8-sig").splitlines()
    assert "АЧХ дБ" in header and "Фаза град" in header
    expected=page.evaluate("q=>simulate(q).rows.map(r=>[r.f,r.db,r.z,r.phase,r.air])",q)
    assert len(body)==len(expected) and len(body)>100
    for row,numbers in zip(body,expected):
        fields=row.replace(",",".").split(";")
        for idx,value in zip([0,1,3,7,5],numbers):
            near(float(fields[idx]),value,5.1e-7)
    return data


def reference_box(page):
    # The historical route requires locked L = 520 < W, and a 7 mm
    # clearance to the basket. Do not inherit the current QW starter depth.
    page.click("#vented")
    doc=json.loads(download(page))
    fixture=dict(w=560,h=410,d=380,t=18,x=207,y=205,diam=316,depth=192,
                 px=459,py=293,pd=90,pl=260,sh=106,sw=60)
    doc['params'].update(fixture)
    page.locator('[data-menu="0"]').click()
    with page.expect_file_chooser() as chooser:
        page.locator('#menu20 [data-do="open"]').click()
    chooser.value.set_files(dict(name="box.json",mimeType="application/json",buffer=json.dumps(doc).encode()))
    expect(page.locator("#toast")).to_contain_text("Проект открыт")
    current=params(download(page))
    assert all(current[k]==v for k,v in fixture.items()),current
    page.click("#go20_box")


def routes(page,raw):
    canvas=page.locator("#model3d")
    watch(canvas)
    q=params(raw)
    page.check("#elbowLock29")
    page.select_option("#elbowWall29","right")
    expect(page.locator("#toast")).to_contain_text("длина L")
    assert params(download(page))==q
    page.uncheck("#elbowLock29")
    page.select_option("#elbowEdge29","top")
    expect(page.locator("#toast")).to_contain_text("пересекает")
    assert params(download(page))==q
    seen=set()
    for face,edge in (("right","bottom"),("back","right"),("left","bottom"),
                      ("top","back"),("front","bottom"),("bottom","right"),
                      ("right","bottom"),("front","bottom")):
        old=q
        start=q.get("portWall26","front")
        rotate(page,canvas,start,face)
        before=project(canvas,point(q,face,edge,12))
        drag(page,before["hit"],before["goal"])
        actual=project(canvas,point(q,face,edge))
        assert (actual["wall"],actual["edge"])==(face,edge),(before,actual)
        assert dist(actual["hit"],actual["goal"])<1e-5
        raw=download(page)
        q=params(raw)
        assert q["bend"] and q["slot"] and q["floor"]
        assert q.get("portWall26","front")==face
        dims=q["w"],q["h"],q["d"]
        axis=AXES[face][0]
        near(q["pl"],dims[axis]+140)
        near(q["sw"],dims[3-axis-AXES[edge][0]]-2*q["t"])
        assert all(old[k]==q[k] for k in ("w","h","d","t","x","y","sh"))
        values=page.evaluate("""q=>{
            const r=simulate(q);
            return [r.net,r.fb,r.rows[154].db,r.rows[154].phase]
        }""",q)
        assert all(abs(n)<1e5 for n in values)
        # Reproduce the actual front driver, offset from the slot on each wall.
        expected=oracle(q,face,edge)
        near(values[0],expected["net"])
        near(values[1],expected["fb"])
        response=page.evaluate('''([q,freq])=>freq.map(sourceHz13=>{
           const s=simulate({...q,source13:true,sourceHz13}).rows[0];return [s.db,s.phase,s.z]
        })''',[q,FREQ])
        for (db,ph,z),(db0,ph0,z0) in zip(response,expected["samples"]):
            near(db,db0,2e-6)
            near((ph-ph0+180)%360-180,0,2e-5)
            near(z,z0)
        print(f"Drag {start} -> {face}/{edge}   {q['sw']} x {q['sh']} mm   L {q['pl']} mm   "
              f"net {values[0]:.6f} L   Fb {values[1]:.6f} Hz",flush=True)
        if face in seen:
            continue
        seen.add(face)
        page.keyboard.press("Control+z")
        assert params(download(page))==old
        page.keyboard.press("Control+Shift+z")
        assert params(download(page))==q
        caption=page.locator("#keyNow").inner_text()
        reopen(page,raw,caption)
        chart_export(page,q)
        check_sheet(page,q,face,edge)
    assert len(seen)==6
    print("All six real mouse transfers, undo/redo, validation, JSON and SVG sheet geometry OK",flush=True)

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
            page.get_by_role("button", name="Порт", exact=True).first.click()
            page.click("#elbow")
            raw=download(page)
            physics(page,params(raw))
            independent_positions(page,params(raw))
            routes(page,raw)
        with local_app(browser,folder) as page:
            page.click("#iwProject")
            page.click("#iwClose")
            reference_box(page)
            tab(page,"Порт")
            page.click("#elbow")
            tune_and_resize(page)
            controls(page)
            mobile(page)
        with local_app(browser,folder) as page:
            page.click("#iwProject")
            page.click("#iwClose")
            reference_box(page)
            tab(page,"Порт")
            page.click("#elbow")
            handles(page)
        browser.close()
