"""Offline Chromium tests for both local HTML builds. Run python3 tests/browser.py [dist] [--standard-only]."""

import argparse
import base64
from contextlib import contextmanager
from itertools import combinations
import json
import os
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright

PREVIEW = json.loads((Path(__file__).resolve().parents[1] / "layout.json").read_text(encoding="utf-8"))["preview"]
HTML = "IRIS-" + PREVIEW["release"] + ".html"
OCR_HTML = "IRIS-" + PREVIEW["release"] + "-OCR.html"


@contextmanager
def local_app(browser, folder, ocr=False):
    filename = OCR_HTML if ocr else HTML
    print("Opening", filename, flush=True)
    context = browser.new_context(viewport={"width": 1500, "height": 980}, offline=True)
    errors, requests = [], []
    context.on("request", lambda r: requests.append(r.url.split(":", 1)[0]))
    page = context.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:180]))
    page.on("websocket", lambda ws: requests.append("websocket"))
    page.set_default_timeout(45000)
    try:
        page.goto((folder / filename).resolve(strict=True).as_uri())
        expect(page.locator("#iw20")).to_be_visible()
        expect(page.locator("#iwCam24")).to_have_count(int(ocr))
        yield page
        assert not errors, errors
        unexpected = set(requests) - {"file", "data", "blob", "about"}
        assert not unexpected, f"External request protocols: {unexpected}"
    finally:
        context.close()


def download(page, command="save"):
    page.locator('[data-menu="0"]').click()
    with page.expect_download() as pending:
        page.locator(f'#menu20 [data-do="{command}"]').click()
    return pending.value.path().read_bytes()


def params(data):
    return json.loads(data)["params"]


def new_project(page):
    page.locator("#iwClear").click()
    page.locator("#iwNext").click()
    expect(page.locator("#iwErr")).to_contain_text("Fs")
    values = dict(name="Test 01", fs=34, vas=39, qms=5, qes=0.41, re=3.2,
                  sd=330, le=0.5, pe=150, xmax=8, volts=2.83)
    for key, value in values.items():
        page.locator(f'#iw20 [data-w="{key}"]').fill(str(value))
    page.locator("#iwNext").click()
    page.locator('#iw20 [data-kind="vented"]').click()
    page.locator("#iwNext").click()
    page.locator("#iwSkip").click()
    expect(page.locator("#iwNext")).to_have_text("Построить короб", timeout=30000)
    page.locator("#iwNext").click()
    expect(page.locator("#keyNow")).to_contain_text("ФИ")
    saved = params(download(page))
    for key in ("name", "fs", "vas", "re", "sd"):
        assert saved[key] == values[key], key
    print("Wizard validation and synthetic vented project OK", flush=True)


def check_scanner(page):
    page.locator("#iwCam24").click()
    image = page.evaluate("""() => {
        const c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = 620; c.height = 340;
        g.fillStyle = 'white'; g.fillRect(0, 0, c.width, c.height);
        g.font = 'bold 35px "DejaVu Sans", sans-serif'; g.fillStyle = 'black';
        ['Fs 24.8 Hz', 'Qts 0.46', 'Vas 52.35 L', 'Re 3.2 Ohm', 'Sd 500 cm²', 'Qes 0.51']
            .forEach((line, i) => g.fillText(line, 40, 45+i*48));
        return c.toDataURL('image/png').split(',')[1];
    }""")
    with page.expect_file_chooser() as chooser:
        page.locator("#drop24").click()
    chooser.value.set_files({"name": "synthetic.png", "mimeType": "image/png",
                             "buffer": base64.b64decode(image)})
    expect(page.locator("#status24")).to_contain_text("Сверьте с оригиналом", timeout=90000)
    for key, expected in {"fs": 24.8, "qts": 0.46, "vas": 52.35}.items():
        raw = page.locator(f"#v24_{key}").input_value().replace(",", ".")
        assert raw and float(raw) == expected, f"OCR {key}: {raw}"
    page.keyboard.press("Escape")
    expect(page.locator("#iw20")).to_be_visible()
    print("Offline OCR of a synthetic PNG: Fs, Qts, Vas OK", flush=True)


def reopen(page, data, caption):
    page.keyboard.press("Escape")
    page.locator('[data-menu="0"]').click()
    with page.expect_file_chooser() as chooser:
        page.locator('#menu20 [data-do="open"]').click()
    chooser.value.set_files({"name": "synthetic.json", "mimeType": "application/json", "buffer": data})
    expect(page.locator("#keyNow")).to_have_text(caption)
    before, after = params(data), params(download(page))
    changed = sorted(k for k in before.keys() | after.keys()
                     if k not in before or k not in after or before[k] != after[k])
    assert not changed, f"Project changed during round trip: {changed}"
    print("JSON import and re-export: all project parameters OK", flush=True)


def check_history(page):
    snapshot = {}
    for material in ("mdf", "birch"):
        page.locator("#viewOptions").click()
        page.locator(f'[data-mat31="{material}"]').click()
        snapshot[material] = params(download(page))
        assert snapshot[material]["panel31"] == material
    assert snapshot["mdf"]["density"] != snapshot["birch"]["density"]
    page.keyboard.press("Control+z")
    assert params(download(page)) == snapshot["mdf"]
    page.keyboard.press("Control+Shift+z")
    restored = params(download(page))
    assert restored == snapshot["birch"]
    print("Material change and keyboard undo/redo OK", flush=True)


def check_graph(page):
    graph = page.locator("#graph")
    expect(graph).to_be_visible()
    page.locator("#band").select_option("20000")
    csv = download(page, "csv")
    assert len(csv.splitlines()) > 50
    page.locator("#z20_31").click()
    expect(page.locator("#zDb31")).to_have_value("-20")
    assert csv == download(page, "csv"), "Zoom changed the exported response"
    for curve in ("spl", "exc", "phase", "power", "db"):
        page.locator(f'#curves [data-k="{curve}"]').click()
        assert page.locator("#zDb31").is_visible() == (curve == "db")
        assert graph.bounding_box()["width"] > 240
    page.locator("#zAuto31").click()
    expect(page.locator("#zAuto31")).to_have_attribute("aria-pressed", "true")
    page.locator("#band").select_option("500")
    print("Graph types, 20 kHz, -20 dB and CSV invariance OK", flush=True)


def check_modes(page):
    modes = {"sealed": "ЗЯ", "vented": "ФИ", "horn": "Рупор", "qw": "ЧВ",
             "bh": "Складной рупор", "bp422": "БП-4", "bp622": "БП-6",
             "passive25": "ПИ"}
    for button, label in modes.items():
        page.locator("#" + button).click()
        expect(page.locator("#keyNow")).to_contain_text(label)
        expect(page.locator("#graphValue")).to_have_text(re.compile(r"-?\d+([.,]\d+)? дБ"))
    page.locator("#nosov26").click()
    expect(page.locator("#ortho27 .ov27").first).to_be_visible()
    print("8 modes with dB readout and Nosov view OK", flush=True)


def check_drawings(page):
    page.locator("#go20_finish").click()
    page.locator('button[data-do="draw"]:visible').click()
    page.locator("#sheet20_kerf").fill("4")
    page.locator('#stock20 button[type="submit"]').click()
    expect(page.locator("#map20 .cuts20warn")).to_have_count(0)
    sheet = page.locator("#map20 .page20 svg")
    expect(sheet).to_have_count(1)
    boxes = sheet.locator("g > rect").evaluate_all("""els => els.map(el =>
        ['x', 'y', 'width', 'height'].map(key => Number(el.getAttribute(key))))""")
    assert len(boxes) == page.locator("#map20 table tr").count() - 1 >= 6
    for x, y, w, h in boxes:
        assert x >= 0 and y >= 0 and w > 0 and h > 0 and x+w <= 2440 and y+h <= 1220
    for (x, y, w, h), (u, v, a, b) in combinations(boxes, 2):
        assert max(u-x-w, x-u-a, v-y-h, y-v-b) >= 4 - 1e-6, "Kerf clearance"
    pages = page.locator("#sheets22 > svg")
    expect(pages.last).to_have_attribute("aria-label", re.compile("Карта распила"))
    assert pages.count() >= 3
    for svg in pages.all():
        _, _, width, height = map(float, svg.get_attribute("viewBox").split())
        assert abs(height/width - 297/210) < 1e-6
    page.locator('button[data-do="svg"]:visible').click()
    with page.expect_download(timeout=60000) as pending:
        page.locator('#d21choices [data-kind="pdf"]').click()
    pdf = pending.value.path().read_bytes()
    sizes = re.findall(rb"/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]", pdf)
    assert pdf.startswith(b"%PDF-") and len(sizes) == pages.count()
    for width, height in sizes:
        assert abs(float(width) - 595.276) < 0.01 and abs(float(height) - 841.89) < 0.01
    page.locator("#go20_box").click()
    print(f"Cutting plan: {len(boxes)} pieces, 4 mm kerf. A4 PDF: {len(sizes)} pages OK", flush=True)


def check_mobile(page):
    page.set_viewport_size({"width": 393, "height": 852})
    graph = page.locator("#graph")
    graph.scroll_into_view_if_needed()
    expect(graph).to_be_in_viewport()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    rect = graph.bounding_box()
    assert rect["x"] >= 0 and rect["width"] > 240 and rect["x"] + rect["width"] <= 394
    print("Mobile viewport 393 × 852 OK", flush=True)


def check_viewer(browser, html, mobile=False):
    """Exercise the actual embedded HTML with scripts enabled and forms forbidden."""
    from tempfile import TemporaryDirectory
    size = {"width": 393, "height": 852} if mobile else {"width": 1500, "height": 870}
    context = browser.new_context(offline=True, viewport=size, has_touch=mobile)
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda e: errors.append(e.message[:150]))
    page.on("console", lambda m: errors.append(m.text[:150])
            if "blocked form submission" in m.text.lower() else None)
    try:
        with TemporaryDirectory() as tmp:
            host = Path(tmp) / "preview.html"
            host.write_text('<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style>'
                            f'<iframe sandbox="allow-scripts" src="{html.resolve(strict=True).as_uri()}"></iframe>',
                            encoding="utf-8")
            page.goto(host.as_uri())
            f = page.frame_locator("iframe")
            at = f.locator('#iw20 [aria-current="step"]')
            forward = f.locator("#iwNext")
            def advance():
                if mobile:
                    forward.tap()
                else:
                    forward.click()

            expect(forward).to_be_visible()
            # A project must advance exactly one step without HTML submission.
            f.locator("#iwProject").click()
            advance()
            expect(at).to_contain_text("Оформление")
            f.locator("#iwBack").click()
            expect(at).to_contain_text("Динамик")
            f.locator("#iwClear").click()
            advance()
            expect(f.locator("#iwErr")).to_contain_text("Fs")
            expect(at).to_contain_text("Динамик")
            f.locator("#iwSample").click()
            choices = f.locator("#results button")
            expect(choices.first).to_be_visible()
            if f.locator('#src option').filter(has_text='Замеры IRIS').count():
                f.locator('#query').fill('black bass 12')
                expect(choices).to_have_count(1)
                expect(choices).to_contain_text('Phoenix Black Bass 12')
            elif choices.count() > 1:
                f.locator("#src").select_option(label="WinISD")
                expect(choices.first).to_contain_text("WinISD")
            choices.first.click()
            forward.press("Enter")
            expect(at).to_contain_text("Оформление")
            f.locator("#iwBack").click()
            f.locator("#iwClear").click()
            for k, v in dict(fs="36", qes="0,46", qms="5", vas="38", re="3,4",
                             sd="330", le="0,9", xmax="13", pe="300", volts="2,83").items():
                f.locator(f'#iw20 input[data-w="{k}"]').fill(v)
            f.locator('#iw20 input[data-w="volts"]').press("Enter")
            expect(at).to_contain_text("Оформление")
            f.locator('[data-kind="vented"]').click()
            advance()
            expect(at).to_contain_text("Размеры")
            advance()
            expect(f.locator("#iwProceed")).to_be_visible()
            f.locator("#iwProceed").click()
            expect(forward).to_have_text("Построить короб", timeout=35000)
            advance()
            expect(f.locator("#iw20")).to_have_count(0)
            expect(f.locator("#keyNow")).to_contain_text("ФИ")
            assert not errors, errors
            print("Sandboxed wizard, project, validation, catalog, keyboard, box OK",
                  html.name, size["width"], flush=True)
    finally:
        if errors:
            print("Viewer errors", errors, flush=True)
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", nargs="?", type=Path, default=Path("dist"))
    parser.add_argument("--standard-only", action="store_true", help="Round-trip locally without OCR")
    args = parser.parse_args()
    folder = args.folder
    if not __debug__:
        raise RuntimeError("Run Python without -O to enable regression assertions")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        check_viewer(browser, folder / HTML)
        if not args.standard_only:
            check_viewer(browser, folder / OCR_HTML, mobile=True)
        with local_app(browser, folder) as page:
            new_project(page)
            check_history(page)
            check_graph(page)
            check_drawings(page)
            data = download(page)
            caption = page.locator("#keyNow").inner_text()
            check_modes(page)
        if not args.standard_only:
            with local_app(browser, folder, ocr=True) as page:
                check_scanner(page)
                reopen(page, data, caption)
                check_graph(page)
                page.locator("#bp622").click()
                expect(page.locator("#keyNow")).to_contain_text("БП-6")
                data = download(page)
                caption = page.locator("#keyNow").inner_text()
        with local_app(browser, folder) as page:
            reopen(page, data, caption)
            check_mobile(page)
        browser.close()
    route = "standard → standard" if args.standard_only else "standard → OCR → standard"
    print(f"PASS: {route}, no external page requests or page errors")


if __name__ == "__main__":
    main()
