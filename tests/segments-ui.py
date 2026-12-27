"""Offline acceptance checks for faceted templates and incomplete stock layouts."""
from collections import defaultdict
import csv
from io import StringIO
import math
import os
from pathlib import Path
import re
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright

from browser import download, local_app, params, reopen


def design(page, kind):
    page.click("#iwProject")
    page.click("#iwClose")
    page.click("#vented")
    expect(page.locator("#keyNow")).to_contain_text("ФИ")
    page.get_by_role("button", name="Выбор формы и импорт STL / STEP", exact=True).click()
    page.select_option("#sokind", kind)
    page.select_option("#sovent", "1")
    if kind == "sphere":
        page.fill("#sow", "620")
        page.press("#sow", "Tab")
        page.check("#sopadOn")
        page.fill("#sopad", "25")
        expect(page.locator("#sopadSVG")).to_be_enabled()
    else:
        for key, value in dict(w=578, h=374, d=344, a=60).items():
            page.fill("#so" + key, str(value))
            page.press("#so" + key, "Tab")
    page.click("#soapply29")
    expect(page.locator("#sokind")).not_to_be_visible()
    project = params(download(page))
    assert project["shape29"]["kind"] == kind and project["vent"]
    assert project["pd"] == 90 and project["pl"] == 260
    drawing(page)
    return project


def drawing(page):
    page.click("#go20_finish")
    page.locator('button[data-do="draw"]:visible').click()


def save(page, target, suffix):
    with page.expect_download(timeout=60000) as pending:
        page.locator(target).click()
    file = pending.value
    assert file.suggested_filename.lower().endswith(suffix), file.suggested_filename
    return file.path().read_bytes()


def template(page, contours, holes):
    svg = ElementTree.fromstring(save(page, "#segSvg29", ".svg"))
    assert svg.tag == "{http://www.w3.org/2000/svg}svg"
    _, _, w, h = map(float, svg.attrib["viewBox"].split())
    for axis, span in zip(("width", "height"), (w, h)):
        size = svg.attrib[axis]
        assert size.endswith("mm") and math.isfinite(span) and span > 0
        assert abs(float(size[:-2]) - span) < .01, (axis, size, span)
    panels = svg.findall(".//{*}polygon")
    assert len(panels) == 2 and sum("stroke-dasharray" in e.attrib for e in panels) == 1
    openings = sorted(2*float(e.attrib["r"]) for e in svg.findall(".//{*}circle")
                      if "stroke-dasharray" not in e.attrib)
    assert openings == sorted(holes), openings
    for polygon in panels:
        pts = [tuple(map(float, s.split(","))) for s in polygon.attrib["points"].split()]
        assert len(pts) >= 3 and all(0 <= x <= w and 0 <= y <= h for x, y in pts)
        side = "внутренняя" if "stroke-dasharray" in polygon.attrib else "наружная"
        assert pts == contours[side], side


def edges(page, pieces, thickness):
    data = save(page, "#segCsv29", ".csv")
    assert data.startswith(b"\xef\xbb\xbf")
    reader = csv.reader(StringIO(data.decode("utf-8-sig")), delimiter=";")
    header, *rows = reader
    assert header[0] == "№" and all(len(row) == len(header) for row in rows), header
    contours = defaultdict(lambda: defaultdict(list))
    mates = {}
    for row in rows:
        number, _, side, edge = row[:4]
        i, neighbor = int(number), int(row[10])
        x, y, u, v, length, angle = map(float, row[4:10])
        t, w, h = map(float, row[11:14])
        assert t == thickness and 0 < length and 0 <= angle < 90, row
        assert abs(math.hypot(u-x, v-y) - length) < .02, row
        assert all(-.01 <= a <= w+.01 and -.01 <= b <= h+.01 for a, b in ((x, y), (u, v)))
        assert i != neighbor and (i, neighbor, side) not in mates, row
        mates[i, neighbor, side] = (length, angle)
        contour = contours[i][side]
        assert int(edge) == len(contour) + 1
        contour.append((x, y))
    assert sorted(contours) == list(range(1, pieces + 1))
    for sides in contours.values():
        assert set(sides) == {"наружная", "внутренняя"}
        assert min(map(len, sides.values())) >= 3
    for (i, j, side), joint in mates.items():
        assert math.dist(joint, mates[j, i, side]) < .0001, (i, j, side)
    return contours


def sphere(page):
    q = design(page, "sphere")
    assert q["shape29"]["pad"] == 25 and q["d"] == 465 + 2*q["t"]
    loc = page.locator
    expect(loc("#seg29")).to_be_visible()
    count, part = loc("#segCount29"), loc("#segPart29")
    expect(count).to_have_value("12")
    expect(part).to_have_value("1")
    values = [int(el.get_attribute("value")) for el in count.locator("option").all()]
    assert values == [8, 12, 16, 20, 24], values

    # A 620 mm sphere with a 25% axial slice removed leaves a spherical cap
    # of height 465 mm. Compare gross air volumes before driver/port deductions.
    smooth = math.pi * 465**2 * (310 - 465/3) / 1e6
    samples = []
    for n in values:
        count.select_option(str(n))
        pieces = part.locator("option").count()
        info = loc("#segInfo29").inner_text().replace(",", ".")
        litres = [float(x) for x in re.findall(r"(\d+(?:\.\d+)?)\s*л\b", info)]
        assert any(abs(v - smooth) < .0051 for v in litres), info
        faceted = [v for v in litres if v > smooth + .05]
        assert len(faceted) == 1 and pieces >= n, info
        assert f"Деталей {pieces} " in info, info
        expect(loc("#map20 .page20 polygon")).to_have_count(pieces)
        samples.append((pieces, faceted[0]))
    # Independent reference for eight tangent sectors. Horizontal sections are
    # octagons with apothem a=min(1,sqrt(2)-abs(y)) in radius units. Integrate
    # 8*(sqrt(2)-1)*a² minus the part beyond the front plane at z=-1/2:
    # 2*sqrt(2)*a*(a-1/2)-a²+1/4 whenever a exceeds 1/2.
    eight = (485 * math.sqrt(2) - 638) / 12 * 310**3 / 1e6
    assert abs(samples[0][1] - eight) < .0051, samples
    assert all(n < m and v > u for (n, v), (m, u) in zip(samples, samples[1:])), samples

    count.select_option("8")
    pieces = samples[0][0]
    expect(part.locator("option")).to_have_count(pieces)
    part.select_option("1")
    expect(loc("#segDetail29 svg").first).to_be_visible()
    expect(loc("#segDetail29 table").first).to_be_visible()
    first = loc("#segDetail29").inner_text()
    assert "Ø 96" in first, first
    page.click("#segNext29")
    expect(part).to_have_value("2")
    assert loc("#segDetail29").inner_text() != first
    page.click("#segPrev29")
    expect(part).to_have_value("1")
    assert loc("#segDetail29").inner_text() == first

    face = loc('#segDetail29 svg [data-face29]:not([data-face29="1"])').first
    number = face.get_attribute("data-face29")
    face.click()
    expect(part).to_have_value(number)
    expect(loc("#segDetail29")).to_contain_text(f"№ {number} · вид")
    contours = edges(page, pieces, q["t"])
    for i in (1, pieces):
        part.select_option(str(i))
        template(page, contours[i], [q["cut"], q["pd"] + 6] if i == 1 else [])
    pages = loc("#sheets22 > svg")
    assert pages.count() >= 2
    expect(loc("#sheets22")).to_contain_text("8 секторов до среза")
    page.locator('button[data-do="svg"]:visible').click()
    pdf = save(page, '#d21choices [data-kind="pdf"]', ".pdf")
    sizes = re.findall(rb"/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]", pdf)
    assert pdf.startswith(b"%PDF-") and len(sizes) == pages.count()
    assert all(abs(float(w) - 595.276) < .01 and abs(float(h) - 841.89) < .01
               for w, h in sizes)
    saved = download(page)
    assert params(saved)["shape29"]["segments"] == 8
    count.select_option("12")
    expect(part.locator("option")).to_have_count(samples[1][0])
    page.click("#go20_box")
    reopen(page, saved, loc("#keyNow").inner_text())
    drawing(page)
    expect(count).to_have_value("8")
    expect(part.locator("option")).to_have_count(pieces)
    expect(loc("#map20 .page20 polygon")).to_have_count(pieces)

    page.set_viewport_size({"width": 393, "height": 852})
    expect(loc("#segDetail29 svg")).to_have_count(2)
    for selector in ("html", "#seg29", "#segDetail29"):
        width, content = loc(selector).evaluate("e => [e.clientWidth, e.scrollWidth]")
        assert 0 < width <= 393 and content <= width+1, (selector, width, content)
    page.click("#segNext29")
    expect(part).to_have_value("2")
    page.click("#segPrev29")
    expect(part).to_have_value("1")
    print("Saved sector count, 393 px mobile layout and part selection OK", flush=True)
    print("Segment counts, volumes, navigation, templates, edge list and PDF OK",
          samples, len(sizes), "pages", flush=True)


def partial_stock(page):
    design(page, "front")
    expect(page.locator("#seg29")).not_to_be_visible()
    warnings = page.locator("#map20 .cuts20warn")
    expect(warnings).to_have_count(0)
    # This stock accepts the lid but not the taller front, bottom and side blanks.
    page.fill("#sheet20_w", "600")
    page.fill("#sheet20_h", "300")
    page.click('#stock20 button[type="submit"]')
    expect(warnings).to_contain_text("Не размещены")
    assert page.locator("#map20 .page20").count() > 0
    page.locator('button[data-do="svg"]:visible').click()
    expect(page.locator("#toast")).to_contain_text("Не все детали помещаются")
    expect(page.locator("#d21choices")).not_to_be_visible()
    page.fill("#sheet20_w", "2440")
    page.fill("#sheet20_h", "1220")
    page.click('#stock20 button[type="submit"]')
    expect(warnings).to_have_count(0)
    page.locator('button[data-do="svg"]:visible').click()
    expect(page.locator("#d21choices")).to_be_visible()
    print("Incomplete stock plan blocked, export restored after correction", flush=True)


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        for test in (sphere, partial_stock):
            with local_app(browser, Path("dist")) as page:
                test(page)
        browser.close()
