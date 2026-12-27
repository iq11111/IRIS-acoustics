"""Chromium end-to-end checks for the real board, SVG and acoustic volume."""
from pathlib import Path
import math
import os
import re
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params, reopen


def test(page):
    loc = page.locator
    page.click("#iwProject")
    page.click("#iwClose")
    page.click("#vented")
    expect(loc("#keyNow")).to_contain_text("ФИ")

    def editor():
        page.get_by_role("button", name="Выбор формы и импорт STL / STEP", exact=True).click()
        expect(loc("#sokind")).to_be_visible()

    editor()
    loc("#sokind").select_option("sphere")
    loc("#sovent").select_option("1")
    loc("#sow").fill("620")
    loc("#sow").press("Tab")
    loc("#sopadOn").check()
    loc("#sopad").fill("1")
    expect(loc("#sopadSVG")).to_be_disabled()
    loc("#sopadAuto").click()
    expect(loc("#sopadSVG")).to_be_enabled()
    print("Selected depth", loc("#sopad").input_value(), flush=True)
    loc("#sopad").fill("25")
    expect(loc("#sopadSVG")).to_be_enabled()
    before = math.pi*620**3/6e6
    lost = before*.25**2*(3-2*.25)
    gross = before-lost
    volume = loc("#sopadVolume").inner_text().replace(",", ".")
    for value in (before, lost, gross):
        assert f"{value:.3f}" in volume, volume
    with page.expect_download() as downloaded:
        page.click("#sopadSVG")
    svg = ElementTree.fromstring(downloaded.value.path().read_bytes())
    assert svg.get("width").endswith("mm") and svg.get("height").endswith("mm")
    contours = svg.findall(".//{*}polygon")
    assert len(contours) == 1
    pts = [tuple(map(float, s.split(","))) for s in contours[0].get("points").split()]
    center = 10 + math.sqrt(3)*155
    for x, y in pts:
        assert abs(math.hypot(x-center, y-center) - (center-10)) < .001
    holes = [float(g.get("r"))*2 for g in svg.findall(".//{*}circle")
             if not g.get("stroke-dasharray")]
    assert len(holes) == 2, holes
    page.click("#soapply29")
    expect(loc("#sokind")).not_to_be_visible()
    expect(loc("#keyNow")).to_contain_text("ФИ")
    data = download(page)
    q = params(data)
    assert q["shape29"]["pad"] == 25
    assert q["d"] == 465 + 2*q["t"]
    assert holes == [q["cut"], q["pd"]+6], holes
    assert q["pl"] == 260 and q["pd"] == 90 and q["diam"] == 316
    air = page.evaluate("""q => {
        const a = window.irisShape29;
        const b = a.padLayout(q);
        const invalid = {...q, x:b.x0, y:b.y0};
        return [a.calc(q).L, a.fit(q), a.fit(invalid), a.fit({...q,pl:1000})]
    }""", q)
    assert math.isclose(air[0], gross, rel_tol=1e-10)
    assert not air[1] and air[2] and air[3], air
    port = math.pi/4*(q["pd"]+6)**2*(q["pl"]-q["t"])/1e6
    net = gross-q["disp"]-q["brace"]-port
    label = loc("#keyNow").inner_text()
    displayed = float(re.search(r"([0-9.,]+)\s*л", label)[1].replace(",", "."))
    assert abs(displayed-net) <= .050001, (label, net)
    print("Sphere, L", before, lost, gross, net, label, flush=True)
    page.click("#back22")
    expect(loc("#stageTitle20")).not_to_contain_text("Сфера")
    page.click("#next22")
    expect(loc("#keyNow")).to_have_text(label)
    page.click("#padEdit29")
    expect(loc("#sopadOn")).to_be_checked()
    expect(loc("#sopad")).to_have_value("25")
    expect(loc("#sopadVolume")).to_contain_text(volume.replace(".", ","))
    loc("#sopad").fill("32")
    expect(loc("#sopadVolume")).not_to_contain_text(volume.replace(".", ","))
    loc("#sopadOn").uncheck()
    expect(loc("#sopadSettings")).not_to_be_visible()
    loc("#sokind").select_option("box")
    expect(loc("#sopads")).not_to_be_visible()
    page.click("#soapply29")
    expect(loc("#sokind")).not_to_be_visible()
    reopen(page, data, label)
    print("PASS board profile, fit, SVG, net volume, undo/redo and file import")


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser, Path("dist")) as page:
            test(page)
        browser.close()
