"""Exercise profile mounting and cutting through the offline preview."""
from pathlib import Path
import math
import os

from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params, reopen


def test(page):
    loc = page.locator
    click = page.click
    click("#iwProject")
    click("#iwClose")
    click("#vented")
    expect(loc("#keyNow")).to_contain_text("ФИ")

    def design(kind, d=344, fit=False):
        page.get_by_role("button", name="Выбор формы и импорт STL / STEP", exact=True).click()
        loc("#sokind").select_option(kind)
        loc("#sovent").select_option("1")
        for key, value in dict(w=578 if kind == "front" else 591, h=374, d=d, a=60).items():
            field = loc("#so" + key)
            if field.is_visible():
                field.fill(str(value))
                field.press("Tab")
        message = loc("#sofit29").inner_text()
        if fit:
            assert loc("#sofitSize").is_visible(), message
            click("#sofitSize")
            expect(loc("#sofitSize")).not_to_be_visible()
        if loc("#sofitSize").is_visible():
            click("#sofitSize")
        expect(loc("#soapply29")).to_have_text("Применить к коробу")
        click("#soapply29")
        expect(loc("#sokind")).not_to_be_visible()
        data = params(download(page))
        assert data["shape29"]["kind"] == kind
        assert (data["diam"], data["pd"], data["pl"]) == (316, 90, 260)
        result = page.evaluate("""q => {
            const api=window.irisShape29, a=api.calc(q), s=api.start(q);
            const resized={...q,w:q.w+50,d:q.d+40}, b=api.calc(resized);
            return [a.L,api.raw(s).L,b.L,api.raw(api.start(resized)).L,api.fit(q),
                    api.cuttingError(q),api.panels(q,true)];
        }""", data)
        gross, restored, larger, reopened, failure, blocked, rows = result
        assert math.isclose(gross, restored, rel_tol=1e-8), result
        assert math.isclose(larger, reopened, rel_tol=1e-8), result
        if kind == "sphere":
            assert not failure and data["shape29"]["pad"] and not blocked and rows, (result[:6],data["shape29"])
            return
        assert not failure, result
        if kind == "tower":
            # Four sloped triangles and one rectangular base. The mount
            # and tube occupy two holes on the actual fabricated faces.
            assert not blocked and len(rows)==5 and all(r[1]==1 for r in rows),result
            s, faces = page.evaluate("""q=>{
                const a=irisShape29,z=a.segmentPlan(q);
                return [a.start(q),z.parts.map(p=>[p.inner.length,p.holes.length])]
            }""",data)
            assert sorted(t[0] for t in faces)==[3,3,3,3,4] and sum(t[1] for t in faces)==2,faces
            assert math.isclose(gross,s["w"]*s["h"]*s["d"]/3e6,abs_tol=1e-7),s
        elif kind in ("barrel", "semi"):
            assert not blocked and len(rows) == (14 if kind == "barrel" else 10), result
            assert rows[0][0] == "Фасад" and all(r[1] == 1 for r in rows)
        else:
            assert not blocked and len(rows) >= 4, result
        if kind in ("front", "wedge", "twin", "tri", "half", "trap"):
            factor = {"tri": .5, "half": .9}.get(kind, .8)
            volume = (578 if kind == "front" else 591)*374*d*factor/1e6
            assert math.isclose(gross, volume, rel_tol=1e-7), (kind, gross, volume)
        print(kind, round(gross, 4), "L", len(rows), "panel groups", flush=True)

    design("front")
    # Re-opening a stretched cavity must never silently restore the initial
    # volume. Exercise every non-rectangular template, including coupled axes.
    kinds = page.evaluate("""q => {
        const api=window.irisShape29, variants=[];
        const all='wedge front twin half tri trap corner corner5 bevel slant tower taper '+
            'prism hex oct tube barrel oval semi cone frustum sphere ell drop egg dome '+
            'capsule regular tetra angled vaulted';
        for(const kind of all.split(' ')){
            const s={...q.shape29,kind,w:500,h:715,d:410,a:60,n:8};
            const [w,h,d]=api.raw(s).span, t=q.t;
            const size={...q,shape29:s,w:w+2*t+31,h:h+2*t+25,d:d+2*t+17};
            const air=api.calc(size), restored=api.start(size), m=api.raw(restored);
            if(Math.abs(air.L-m.L)>1e-6 ||
                m.span.some((x,i)=>Math.abs(x-[air.W,air.H,air.D][i])>1e-6))
                throw Error(kind+' changed cavity after stretching');
            variants.push(kind)
        }
        const eight=api.apply({...q.shape29,kind:'oct',w:860,h:800,d:860,a:60});
        if(api.fit(eight))throw Error('Missed octagonal facet centre');
        const invalid={...q,shape29:{...q.shape29,kind:'tri'},h:100,d:60,t:24};
        if(api.calc(invalid)!==null)throw Error('Degenerate profile');
        const test={...q,shape29:{...q.shape29,kind:'wedge'},w:536,h:586,d:430,
            diam:300,cut:240,x:150,y:250,vent:false,mount:'flush',flange:10};
        if(!api.fit(test))throw Error('Recess crossing the end board');
        return variants
    }""", params(download(page)))
    assert len(kinds) == 31
    print(len(kinds), "stretched profiles OK")
    # Use the same projected speaker centre as the visible markers. Exercise a
    # real pointer drag across the cabinet from the right-hand elevation.
    page.evaluate("""() => {
        const c = document.querySelector('#model3d'), render = c.risProject;
        c.risProject = data => { if(data) window.testPoint = data.driver; render(data) }
    }""")
    click("#resetCam")
    bounds = loc("#model3d").bounding_box()
    def drag(x, y, dx, dy):
        page.mouse.move(bounds["x"]+x, bounds["y"]+y)
        page.mouse.down()
        page.mouse.move(bounds["x"]+x+dx, bounds["y"]+y+dy, steps=8)
        page.mouse.up()
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    drag(bounds["width"]*.85, bounds["height"]*.48, -120, -28)
    x, y = page.evaluate("window.testPoint")
    drag(x, y, bounds["height"]*.75, 0)
    data = download(page)
    q = params(data)
    assert q["shape29"].get("rear") and q["pl"] == 260, (x, y, q["shape29"])
    label = loc("#keyNow").inner_text()
    design("wedge")
    reopen(page, data, label)
    expect(loc("#shapeHead29")).to_have_value("back")
    loc("#shapeHead29").select_option("front")
    assert not params(download(page))["shape29"].get("rear")
    design("twin")
    design("tri", 475)
    design("trap")
    design("tower", 475, fit=True)
    design("sphere")
    design("barrel", 475)
    design("semi", 475)
    design("half")
    click("#go20_finish")
    click('button[data-do="draw"]:visible')
    expect(loc("#map20")).to_contain_text("Скос")
    assert loc("#map20 table tr").count() == 8
    assert loc("#map20 .page20 svg").count() >= 1
    assert loc("#map20 .page20 svg g > polygon").count() == 2
    print("PASS shape mounting, rear transfer, re-open, volumes and seven-piece cut list")


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser, Path("dist")) as page:
            test(page)
        browser.close()
