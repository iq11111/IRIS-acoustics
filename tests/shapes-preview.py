"""Shape selector, explicit repairs and material visibility. No network or private input."""
from hashlib import sha256
from pathlib import Path
import math
import os
import re
from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params, reopen


def test(page):
    loc, click = page.locator, page.click
    page.set_default_timeout(45000)
    click("#iwProject")
    click("#iwClose")
    click("#vented")
    panel = lambda: page.get_by_role("button", name="Корпус", exact=True).first.click()

    def choose():
        page.get_by_role("button", name="Выбор формы и импорт STL / STEP", exact=True).click()
        expect(loc("dialog.i18 .i18top h2")).to_have_text("Выбор формы")
        expect(loc("#somatch,#sosave,#sopin,#soreset,#soplay,#somap,#sohistory")).to_have_count(0)
        expect(loc("#soapply29")).to_have_count(1)

    base = params(download(page))
    choose()
    kinds = loc('#sokind option').evaluate_all("aa=>aa.map(x=>x.value).filter(x=>x!=='cad')")
    assert len(set(kinds)) == len(kinds) == 34
    page.keyboard.press("Escape")
    fixes, advice = [], []
    for k in kinds:
        choose()
        loc("#sokind").select_option(k)
        if loc("#sofitSize").is_visible():
            if loc("#soapply29").is_enabled():
                # Retain user-defined geometry for small but legal gaps.
                expect(loc("#sofit29")).to_contain_text("Внутренний выход близок к стенке")
                advice.append(k)
            else:
                expect(loc("#soapply29")).to_be_disabled()
                fixes.append(k)
            click("#sofitSize")
            expect(loc("#sofitSize")).not_to_be_visible()
        expect(loc("#soapply29")).to_be_enabled()
        expect(loc("#soBare")).not_to_be_checked()
        text = loc("#soresult").inner_text().splitlines()[-1]
        assert "ФИ" in text and "нетто" in text and "Fb" in text, (k, text)
        click("#soapply29")
        expect(loc("#sokind")).not_to_be_visible()
        actual = loc("#keyNow").inner_text()
        q = params(download(page))
        for key in ["pd","pl","diam","cut","vent","depth","fs","vas","qes"]:
            assert q[key] == base[key], (k,key,q[key],base[key])
        if k not in ("box","square","cube"):
            assert q["shape29"]["kind"] == k, k
            result = page.evaluate("""q => {
                const a=window.irisShape29, m=a.model(q);
                return {fit:a.fit(q),driver:!!a.mount(q),pipe:!!a.mount(q,true),volume:a.calc(q).L}
            }""", q)
            assert result["volume"] > 0 and not result["fit"] and result["driver"] and result["pipe"],(k,result)
            if k in "tube oval cone frustum ell sphere drop egg dome capsule angled vaulted".split():
                assert q["shape29"]["pad"] >= 1, k
        net, fb = map(lambda x:float(x.replace(",",".")),re.search(r"→ ([\d,\.]+) л нетто · Fb ([\d,\.]+)",text).groups())
        a, b = map(lambda x:float(x.replace(",",".")),re.search(r"([\d,\.]+) л · ([\d,\.]+) Гц",actual).groups())
        assert abs(net-a)<.06 and abs(fb-b)<.06, (k, text, actual)
        # A profile must not turn into six fictitious plates in wall view.
        click("#wallsTab")
        expect(loc("#wall3d")).to_be_visible()
        if k in ("box", "cube", "square"):
            assert not loc("#wall3d").get_attribute("data-profile")
            expect(loc("#wallDraw")).to_be_visible()
        else:
            expect(loc("#wall3d")).to_have_attribute("data-profile",k)
            expect(loc("#wallDraw")).not_to_be_visible()
            fields=page.evaluate("""q => {const a=irisShape29.model(q);return [a.faces.length,a.frames.length]}""",q)
            assert int(loc("#wall3d").get_attribute("data-facets"))==fields[0]
            # Mount targets are a subset of the actual plates. A smooth
            # cabinet can also have a flat end that cannot carry a driver.
            caps = dict(tube=2,oval=2,angled=2,frustum=2,cone=1,dome=1,vaulted=1).get(k,0)
            expect(loc("#surfaceList29 button")).to_have_count(fields[1]+caps)
            expect(loc("#wall3d")).to_have_attribute("data-solved",str(fields[1]+caps))
            expect(loc("#surfaceList29 button[data-status='unsupported']")).to_have_count(0)
            if k=="tower":
                assert fields==[5,5]
                expect(loc("#surfaceList29")).not_to_contain_text("Крышка")
                loc("#surfaceList29 button").filter(has_text="Дно").click()
                expect(loc("#wallFoot")).to_contain_text("мкм")
                click("#wallOrbit")
            box=loc("#wall3d").bounding_box()
            canvas=loc("#wall3d")
            page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(0))))")
            before=canvas.evaluate("c=>c.toDataURL()")
            x,y=box["x"]+box["width"]*.54,box["y"]+box["height"]*.5
            page.mouse.move(x,y);page.mouse.down()
            page.mouse.move(x+55,y+20,steps=3);page.mouse.up()
            page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(0))))")
            assert canvas.evaluate("c=>c.toDataURL()") != before,k
        click("#modelTab")
        assert loc("#keyNow").inner_text()==actual
        assert params(download(page))==q,k
        if q != base:
            click("#back22")
            assert params(download(page)) == base, k
        print(k, actual, "verified", flush=True)
    assert fixes and advice
    print("All 34 shapes applied. Mandatory fixes", fixes, "optional clearance improvements", advice, flush=True)

    page.get_by_role("button",name="Порт",exact=True).first.click()
    click("#elbow")
    panel()
    old = params(download(page))
    assert old["slot"] and old["bend"]
    for apply in [False, True]:
        choose()
        loc("#sokind").select_option("egg")
        expect(loc("#soapply29")).to_be_disabled()
        expect(loc("#sofitSize")).to_have_text("Исправить")
        click("#sofitSize")
        expect(loc("#sostate")).to_contain_text("прямая труба")
        expect(loc("#soresult")).to_contain_text("Яйцо · ФИ")
        if not apply:
            page.keyboard.press("Escape")
            assert params(download(page)) == old
        else:
            click("#soapply29")
            expect(loc("#sokind")).not_to_be_visible()
    data = download(page)
    q = params(data)
    assert q["vent"] and not q["slot"] and not q["bend"] and q["pl"] == old["pl"]
    assert abs(q["pd"]-math.sqrt(4*old["sh"]*(old["w"]-2*old["t"])/math.pi))<=.051
    assert q["shape29"]["kind"] == "egg" and q["shape29"]["pad"] > 0
    assert q["diam"] == old["diam"]
    label = loc("#keyNow").inner_text()
    click("#back22")
    assert params(download(page)) == old
    click("#next22")
    assert params(download(page)) == q
    click("#sealed")
    expect(loc("#keyNow")).to_contain_text("ЗЯ")
    choose()
    expect(loc("#sovent")).to_have_value("0")
    page.keyboard.press("Escape")
    click("#vented")
    expect(loc("#keyNow")).to_contain_text("ФИ")
    expect(loc("#sokind")).not_to_be_visible()
    reopen(page,data,label)
    pixels = {}
    for stock in ["mdf","chip","birch","ply","mdf"]:
        click("#viewOptions")
        click('[data-mat31="'+stock+'"]')
        page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
        pix = page.evaluate("document.querySelector('#model3d').toDataURL()")
        stamp = sha256(pix.encode()).hexdigest()
        assert pixels.setdefault(stock,stamp) == stamp, stock
    assert len(set(pixels.values())) == 4, pixels
    print("PASS cancelled and applied repairs, undo, redo, alignment switches, material rendering and save", flush=True)


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser, Path("dist")) as page:
            test(page)
        browser.close()
