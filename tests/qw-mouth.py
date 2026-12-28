"""D28-04, D28-55. Offline checks of the reflected and hand-edited duct.
Run after tools/web.py with python3 tests/qw-mouth.py chromium firefox webkit.
The fixtures use the synthetic wizard defaults, never a user's saved project.
"""
import csv
import hashlib
from importlib import import_module
import io
import json
import math
import os
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright

from browser import download, params
from stage2_browser import file_app, launch

m = import_module("qw-driver")
ed = import_module("editions-ui")
near, tick = m.close, m.tick


def tab(p, title="Канал"):
    p.get_by_text(title, exact=True).filter(visible=True).first.click()
    tick(p)


def key(p, k):
    p.keyboard.press(k)
    tick(p)


def change(p, selector, value):
    field = p.locator(selector)
    field.fill(str(value))
    field.press("Tab")
    tick(p)


def start(p):
    ed.desk(p)
    p.click("#go20_box")
    c = p.locator("#fold3d")
    m.watch(c)
    p.click("#qw")
    tick(p)
    return c


def save(p, out, name):
    raw = download(p)
    sheet = download(p, "csv")
    if out:
        (out / (name + ".json")).write_bytes(raw)
        (out / (name + ".csv")).write_bytes(sheet)
    return json.loads(raw), sheet


def reopen(p, doc):
    m.opening(p, doc)
    p.click("#go20_box")
    tick(p)
    assert params(download(p)) == doc["params"]


def visible_tap(q, path):
    """Closest unobstructed foot on the actual polyline. Rectangular
    horizontal dividers only. Segment/slab clipping is independent of
    lineIndex13 (which checks separating axes for any divider angle).
    """
    wall = q["driverWall29"]
    t = q["t"]
    src = complex(q["x"], t) if wall == "front" else complex(t if wall == "left" else q["w"] - t, q["x"])

    def blocked(pt):
        for b in q["boards"]:
            assert b["z1"] == b["z2"]
            x, right = sorted([b["x1"], b["x2"]])
            z = b["z1"]
            lo, hi = 0., 1.
            for a, slope, l, h in ((src.real, (pt-src).real, x, right),
                                    (src.imag, (pt-src).imag, z-t/2, z+t/2)):
                if abs(slope) < 1e-12:
                    if not l < a < h:
                        hi = -1
                        break
                else:
                    u, v = sorted([(l+1e-6-a)/slope, (h-1e-6-a)/slope])
                    lo, hi = max(lo, u), min(hi, v)
            if lo < hi:
                return True
        return False

    points = [complex(r["x"], r["z"]) for r in path[:-1]]
    arclength = 0.
    options = []
    for a, b in zip(points, points[1:]):
        fraction = max(0., min(1., ((src-a)/(b-a)).real))
        for foot in (a+(b-a)*fraction, a, b):
            if not blocked(foot):
                options.append((abs(src-foot), arclength+abs(foot-a), foot))
        arclength += abs(b-a)
    _, tap, foot = min(options, key=lambda r: r[0])
    return tap, foot.real, foot.imag


def measured(p, c, doc, sheet):
    q = doc["params"]
    g = p.evaluate("""q=>{
      const g=traceMaze(q);
      if (g.error) throw Error(g.error);
      const r=simulateLine(q,g);
      return {layout:qwLayout26(q),tap:g.tap,foot:g.tap29,path:g.path,mouth:g.mouth,
              width:g.openWidth,area:g.segs.at(-1).area,warning:g.warnings,
              segments:g.segs.map(s=>[s.len,s.area,s.turnDeg]),bend:g.bendDeg,
              curve:r.rows.map(s=>[s.f,s.db,s.spl,s.z,s.exc,s.air,s.power,s.phase,s.gd])}
    }""", q)
    expected = m.check_model(p, q)  # gross - wood - displacement, integral, c/4L, r
    assert not p.evaluate("q=>DW29.problem(q)", q)
    assert 0 <= g["tap"] <= expected["l"] - q["t"]
    near(g["mouth"]["z"], q["exitZ"])
    near(g["mouth"]["x"], 0 if q["exitSide"] == "left" else q["w"])
    near(g["width"], q["exitW"])
    near(g["area"], q["exitW"]*(q["h"]-2*q["t"])/100)
    length = sum(math.hypot(a["x"]-b["x"], a["z"]-b["z"])
                 for a, b in zip(g["path"], g["path"][1:]))
    near(length, expected["l"])
    if g["layout"]:
        tap, x, z = visible_tap(q, g["path"])
        near(g["tap"], tap)
        near(g["foot"]["x"], x)
        near(g["foot"]["z"], z)
    else:
        assert any("свободном плане" in w for w in g["warning"])
        a, b = g["path"][:2]
        assert g["tap"] == 0 or abs(g["tap"]-math.hypot(a["x"]-b["x"],a["z"]-b["z"])) < 1e-6
        pt = b if g["tap"] else a
        x, z = pt["x"], pt["z"]
    deviations = c.evaluate("""(c,{q,x,z})=>{
        const d=c.testProjection,P=d.project;
        const diff=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
        if(d.headWall29!==q.driverWall29||d.separation!==0)throw Error("bad head or view");
        const motor=q.driverWall29==='front'?[q.x,q.y,q.depth]:
                    [q.driverWall29==='left'?q.depth:q.w-q.depth,q.y,q.x];
        return [diff(d.motor,P(...motor)),diff(d.inner,P(x,q.t,z)),
            diff(d.outer,P(q.exitSide==='left'?0:q.w,q.h/2,q.exitZ)),
            ...q.boards.map((b,i)=>diff(d.boards[i],P((b.x1+b.x2)/2,q.t,(b.z1+b.z2)/2)))]
    }""", {"q":q,"x":x,"z":z})
    assert max(deviations) < .001, deviations
    raw = list(csv.reader(io.StringIO(sheet.decode("utf-8-sig")), delimiter=";"))
    assert len(raw) == len(g["curve"])+1 == 514
    for row, model in zip(raw[1:], g["curve"], strict=True):
        for field, value in zip(row, model):
            near(float(field.replace(",", ".")), value, 5.01e-7)
    print("QW",q["driverWall29"],q["exitSide"],q["x"],"L tap Vb quarter",
          [round(expected[k],6) for k in ("l","t","net","quarter")],
          "CSV",hashlib.sha256(sheet).hexdigest()[:10],flush=True)
    return {**g, **expected}



def nodal_line(q,g):
    """Independent check of the exported side-fed model. For each
    uniform span stamp its *admittance* into a pressure system, solve
    all nodes for a unit flow at the tap, then close the driver loop.
    This does not validate the acoustic reduction of an arbitrary cavity.
    """
    import cmath
    S, rho, c = q["sd"]/1e4, 1.204, q["speed"]
    assert not q["hp"] and not q["lp"] and not q.get("tsData") and not q.get("source13")
    assert q["driverWall29"] in ("left", "right")
    nominal = math.tau*q["fs"]
    spring = rho*c*c*S*S/(q["vas"]/1000.)
    mass = spring/(nominal*nominal)
    damping = nominal*mass/q["qms"]
    force = math.sqrt(nominal*mass*q["re"]/q["qes"])
    free_air = 16*rho*(S/math.pi)**1.5/3
    theta = math.radians(q["angle"])
    mic = (q["w"]/2000+q["dist"]*math.sin(theta),q["h"]/2000,-q["dist"]*math.cos(theta))
    head = (0 if q["driverWall29"]=="left" else q["w"]/1000, q["y"]/1000, q["x"]/1000)
    end = tuple(g["mouth"][k]/1000. for k in ("x","y","z"))
    # Split only at the injection plane. x is measured from the
    # upstream termination. Keep the through-wall section in the circuit.
    path, x, tap = [], 0., g["tap"]
    for length, area, _ in g["segments"]:
        if x+1e-7 < tap < x+length-1e-7:
            path.append((tap-x,area))
            path.append((x+length-tap,area))
        else:
            path.append((length,area))
        x += length
    n = len(path)+1
    nodes = [0.]
    for length, _ in path:
        nodes.append(nodes[-1]+length)
    where = min(range(n),key=lambda k:abs(nodes[k]-tap))
    near(nodes[where],tap,1.01e-7)
    area = path[-1][1]/1e4
    maxima = [0.]*6
    for sample in (0,52,95,134,147,167,202,240,285,334):
        f, _,spl,z,exc,air,heat,phase,_ = g["curve"][sample]
        s = 1j*math.tau*f
        Zout, out = m.integral(area,s.imag/c,c,rho,end,mic,q["dist"])
        Zrad, direct = m.integral(S,s.imag/c,c,rho,head,mic,q["dist"])
        gamma = q["loss"]*math.log(10)/20*math.sqrt(f/100)+s/c
        a = [0j]*n
        cross = []
        for j,(length,section) in enumerate(path):
            y0 = section/1e4/(rho*c)
            yl = y0/cmath.tanh(gamma*length/1000)
            a[j] += yl
            a[j+1] += yl
            cross.append(-y0/cmath.sinh(gamma*length/1000))
        # The blind end has no shunt. Dissipative radiation at the mouth.
        a[-1] += 1/Zout
        pressure = [0j]*n
        pressure[where] = 1
        for j in range(1,n):
            v = cross[j-1]/a[j-1]
            a[j] -= v*cross[j-1]
            pressure[j] -= v*pressure[j-1]
        pressure[-1] /= a[-1]
        for j in range(n-2,-1,-1):
            pressure[j] = (pressure[j]-cross[j]*pressure[j+1])/a[j]
        mech = spring/s + damping + s*(mass-free_air) + S*S*(pressure[where]+Zrad)
        Z = q["re"]+s*q["le"]/1000+force**2/mech
        I = q["volts"]/(Z+q["rs"])
        velocity = force*I/mech
        U = -S*velocity*pressure[-1]/Zout
        P = 1j*rho*f*(S*velocity*direct+U*out)
        errors = [abs(abs(Z)-z), abs(math.sqrt(2)*abs(velocity/s)*1000-exc),
                  abs(math.sqrt(2)*abs(U)/area-air), abs(abs(I)**2*q["re"]-heat),
                  abs(20*math.log10(abs(P)/2e-5)-spl),
                  abs(math.remainder(math.degrees(cmath.phase(P))-phase,360))]
        for j,(delta,limit) in enumerate(zip(errors,(2e-5,2e-5,5e-5,2e-4,1e-4,1e-3))):
            assert delta<limit,(f,j,delta,limit)
            maxima[j]=max(maxima[j],delta)
    print("Nodal 10 samples, max errors (ohm, mm, m/s peak, W, dB, deg)",
          ["%.3g"%x for x in maxima],flush=True)


def check_pair(left, right):
    for key in ("l","t","net","quarter","r","width","area","bend"):
        near(left[key], right[key], 1e-6)
    for a,b in zip(left["segments"], right["segments"], strict=True):
        for x,y in zip(a,b,strict=True):
            near(x,y,1e-6)
    for a,b in zip(left["curve"],right["curve"],strict=True):
        for x,y in zip(a,b,strict=True):
            near(x,y,1e-6)


def manual(p, c, out):
    # Complete independent reproducer on an untouched preview. No new
    # control is used here. The old result is 1171 mm instead of 1906 mm.
    doc = json.loads(download(p))
    q = doc["params"]
    p.select_option("#driverWall29","left")
    tick(p)
    left, a = save(p,out,"manual-left")
    before = measured(p,c,left,a)
    reopen(p,doc)
    tab(p)
    for i,board in enumerate(q["boards"]):
        p.click('#boardPicker button[data-idx="%d"]'%i)
        for j in ([2,1] if i%2 == 0 else [1,2]):
            change(p,"#fp_x%d"%j,round(q["w"]-board["x%d"%(3-j)],3))
    tab(p,"Корпус")
    p.select_option("#driverWall29","right")
    tick(p)
    right, b = save(p,out,"manual-right")
    assert right["params"]["driverWall29"] == right["params"]["exitSide"] == "right"
    pair = m.check_model(p,right["params"])
    print("Manual mirror L/mm",before["l"],pair["l"],"tap/mm",before["t"],pair["t"],flush=True)
    near(before["l"],pair["l"])
    near(before["t"],pair["t"])
    assert a == b
    check_pair(before,measured(p,c,right,b))
    return doc


def mirror(p, side, include=False):
    p.locator("#qwWithHead28").set_checked(include)
    p.locator("[data-qw-exit="+side+"]").press("Enter")
    tick(p)


def resize_check(p, out, name):
    p.set_viewport_size(ed.MOBILE)
    tick(p)
    section = p.locator("#qwOutlet28")
    section.scroll_into_view_if_needed()
    assert section.evaluate("""s=>[s,...s.querySelectorAll("button,label,p")].every(b=>{
        const r=b.getBoundingClientRect();
        return !r.width || r.left>=0&&r.right<=innerWidth+1&&b.scrollWidth<=b.clientWidth+1
    })""")
    if out:
        section.screenshot(path=str(out/(name+".png")))
    p.set_viewport_size(ed.VIEW)
    tick(p)

def blocked(p, old, csv):
    expect(p.locator("#qwError28")).to_be_visible()
    assert params(download(p)) == old["params"] and download(p,"csv") == csv
    expect(p.locator("[data-qw-exit=left]")).to_have_attribute("aria-pressed","true")


def exercise(p, c, doc, out, detailed):
    reopen(p,doc)
    front, src = save(p,out,"front")
    ref = measured(p,c,front,src)
    tab(p)
    mirror(p,"right")
    fixed, moved = save(p,out,"fixed")
    assert fixed["params"]["exitSide"] == "right"
    assert fixed["params"]["x"] == front["params"]["x"]
    q = measured(p,c,fixed,moved)
    near(ref["l"],q["l"])
    near(ref["net"],q["net"])
    assert abs(ref["t"]-q["t"])>10 and src!=moved
    assert abs(ref["curve"][147][7]-q["curve"][147][7]) > .01
    key(p,"Control+z")
    assert params(download(p)) == front["params"]
    tab(p,"Корпус")
    if detailed:
        m.turn(p,c,-.81,.24)
        m.drag(p,c,(0,205,440))
    else:
        p.select_option("#driverWall29","left")
        tick(p)
    left, a = save(p,out,"left")
    q = left["params"]
    assert q["exitSide"] == q["driverWall29"] == "left"
    start_data = measured(p,c,left,a)
    near(start_data["l"], ref["l"])
    assert abs(start_data["t"]-ref["t"])>10
    tab(p)
    if out:
        p.screenshot(path=str(out/"left.png"))
    expect(p.locator("#qwZones28")).to_be_hidden()
    mirror(p,"right")
    blocked(p,left,a)
    expect(p.locator("#qwError28")).to_contain_text("корзин")
    if detailed:
        p.click('#boardPicker button[data-idx="1"]')
        change(p,"#fp_x1",q["t"])
        blocked(p,left,a)
        p.click("#clearPanels")
        tick(p)
        blocked(p,left,a)
        key(p,"Control+z")
        assert params(download(p)) == front["params"]
        key(p,"Control+Shift+z")
        assert params(download(p)) == q
        tab(p)
        p.click("#irisLang29")
        expect(p.locator("#qwState28")).to_contain_text("before the outlet")
        p.click("#qwOutlet28 summary")
        expect(p.locator("#qwOutlet28 details")).to_contain_text("Front outlets")
        mirror(p,"right")
        blocked(p,left,a)
        text=p.locator("#qwError28").inner_text()
        assert "basket" in text.lower() or "divider" in text.lower(),text
        resize_check(p,out,"mobile-en")
        p.click("#irisLang29")
        expect(p.locator("#qwState28")).to_contain_text("до устья")
    mirror(p,"right",True)
    right, b = save(p,out,"right")
    u = right["params"]
    assert u["driverWall29"] == u["exitSide"] == "right"
    assert u["x"] == q["x"] and u["angle"] == q["angle"]
    for i,j in zip(u["boards"],q["boards"],strict=True):
        for k in ("x1","x2"):
            near(i[k]+j[k],q["w"])
        for k in ("z1","z2"):
            near(i[k],j[k])
    assert a == b
    check_pair(start_data,measured(p,c,right,b))
    if out:
        p.screenshot(path=str(out/"right.png"))
    key(p,"Control+z")
    assert params(download(p)) == q and download(p,"csv") == a
    key(p,"Control+Shift+z")
    assert params(download(p)) == u and download(p,"csv") == b
    reopen(p,right)
    assert download(p,"csv") == b
    tab(p)
    mirror(p,"left",True)
    assert params(download(p)) == q
    print("PASS front held fixed, side collision, symmetric pair, JSON, CSV, 3D, undo/redo",flush=True)
    if not detailed:
        return a
    nodal_line(q,start_data)
    m.export(p,q,out,"left",True)
    reopen(p,right)
    m.export(p,u,out,"right",True)
    angles=p.evaluate("""([a,b])=>{
        function run(q){
          const g=traceMaze(q),r=simulateLine(q,g);
          return {r:r.rDriver,phase:r.rows.map(x=>x.phase),db:r.rows.map(x=>x.db)}
        }
        return [run({...a,angle:23}),run({...b,angle:-23}),run({...b,angle:23})]
    }""",[q,u])
    near(angles[0]["r"],angles[1]["r"])
    assert abs(angles[2]["r"]-angles[0]["r"])>.01
    for series in ("phase","db"):
        assert max(abs(x-y) for x,y in zip(angles[0][series],angles[2][series]))>.1
        for x,y in zip(angles[0][series],angles[1][series],strict=True):
            near(x,y,1e-6)
    print("PASS ±23° reflected listener, change at fixed off-axis listener",flush=True)
    return a


def zone(p,c,doc,out):
    split=dict(doc["params"],w=680,d=1050,t=18,h=410,exitZ=425,exitW=140,
               driverWall29="left",exitSide="left",x=754,y=205,project="QW split",
               disp=2,boards=[dict(x1=18,z1=z,x2=410,z2=z) for z in (346,504)],walls=[])
    reopen(p,{**doc,"params":split})
    tab(p)
    expect(p.locator("#qwZones28")).to_be_visible()
    resize_check(p,out,"mobile-ru")
    pairs=[]
    for part in ("before","after"):
        tab(p)
        p.click("[data-qw-zone="+part+"]")
        tick(p)
        sub, sheet = save(p,out,part)
        q=sub["params"]
        assert q["driverWall29"]==q["exitSide"]=="left"
        margin=q["exitW"]/2+q["diam"]/2
        assert (q["x"]-q["exitZ"])*(1 if part=="after" else -1) >= margin
        exp=measured(p,c,sub,sheet)
        nodal_line(q,exp)
        pairs.append(exp)
        assert exp["layout"] is None
        if out:
            p.screenshot(path=str(out/(part+".png")))
        m.export(p,q,out,part)
        reopen(p,sub)
        assert download(p,"csv")==sheet
    near(pairs[0]["net"],pairs[1]["net"])
    assert abs(pairs[0]["t"]-pairs[1]["t"])>10
    assert abs(pairs[0]["curve"][147][7]-pairs[1]["curve"][147][7])>.01
    tab(p)
    mirror(p,"right",True)
    refl, sheet=save(p,out,"after-right")
    assert refl["params"]["exitSide"] == refl["params"]["driverWall29"] == "right"
    check_pair(pairs[1],measured(p,c,refl,sheet))
    print("PASS split sheet, both spans, through-wall area, net, phase, handoff",flush=True)



def runs(p, doc):
    """Serial templates and an L with a sealed-off corner. Mirror the
    geometry and the driver. Restore exactly, including board endpoints.
    """
    reopen(p,doc)
    tab(p)
    for n in range(1,7):
        p.click('#qwRuns26 button[data-runs="%d"]'%n)
        tick(p)
        expect(p.locator('#qwRuns26 button[data-runs="%d"]'%n)).to_have_attribute("aria-pressed","true")
        orig, a = save(p,None,"")
        q=orig["params"]
        other="right" if q["exitSide"]=="left" else "left"
        mirror(p,other,True)
        restored,b=save(p,None,"")
        u=restored["params"]
        assert u["exitSide"]==other,(n,p.locator("#qwError28").text_content())
        near(q["x"]+u["x"],q["w"])
        assert a==b,(n,"asymmetric CSV")
        values=p.evaluate("""([l,r,n])=>{
          const test=(q)=>{
            const layout=qwLayout26(q),g=traceMaze(q);
            if(!layout||layout.n!==n||g.error)throw Error(g.error||"bad layout");
            const v=simulateLine(q,g);
            return [g.length,g.tap,g.net,g.isolated||0,g.segs.at(-1).area,
                    ...v.rows.flatMap(o=>[o.z,o.db,o.phase])];
          };
          const shuffled=q=>({...q,boards:q.boards.map(b=>({x1:b.x2,z1:b.z2,x2:b.x1,z2:b.z1})).reverse()});
          return [l,r,...(n>2?[shuffled(l),shuffled(r)]:[])].map(test)
        }""",[q,u,n])
        for actual in values[1:]:
            for x,y in zip(values[0],actual,strict=True):
                near(x,y,1e-6)
        mirror(p,q["exitSide"],True)
        assert params(download(p))==q
        print("PASS template",n,"mirror, reverse, reopen-ready geometry",flush=True)


def main():
    with sync_playwright() as pw:
        for engine in sys.argv[1:] or ["chromium"]:
            br=launch(pw,engine)
            out=Path(os.environ["QW_OUTPUT"]) if os.getenv("QW_OUTPUT") else None
            if out:
                out=out/engine
                out.mkdir(parents=True,exist_ok=True)
            if os.getenv("QW_BASELINE"):
                with file_app(br,Path(os.environ["QW_BASELINE"])) as p:
                    manual(p,start(p),None)
                br.close()
                continue
            refs=[]
            for name in ("Full","Car","Home"):
                with ed.isolated(br,name) as p:
                    p.set_viewport_size({"width":1500,"height":980})
                    c=start(p)
                    deep=name=="Full"
                    plan=manual(p,c,out) if deep else json.loads(download(p))
                    refs.append(exercise(p,c,plan,out if deep else None,deep))
                    if deep:
                        zone(p,c,plan,out)
                        runs(p,plan)
            assert refs[1]==refs[2]
            print("PASS",engine,"Full / Car / Home. Compact excludes QW.",flush=True)
            br.close()


if __name__=="__main__":
    main()
