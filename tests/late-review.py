"""Offline regression for the public single-file build and ORTHO UI."""
from pathlib import Path
import math
import os
import sys
from browser import local_app, check_graph, params, download
from playwright.sync_api import expect, sync_playwright


def wizard(page):
    page.click("#iwClear")
    page.click("#iwNext")
    bad = page.locator("#iw20 [data-w][aria-invalid=true]")
    keys = bad.evaluate_all("els=>els.map(e=>e.dataset.w)")
    assert {"fs", "re", "sd", "vas"} <= set(keys), keys
    assert not {"le", "pe", "xmax"}.intersection(keys)
    assert page.evaluate("document.activeElement.dataset.w") == keys[0]
    page.click("#iwMore")
    avatar = page.locator("#dialog .tsAvatar22").first
    expect(avatar).to_have_css("background-color", "rgba(0, 0, 0, 0)")
    page.click("#tsXCalc29")
    page.fill("#xWinding29", "21,5")
    page.fill("#xPlate29", "7,5")
    expect(page.locator("#xmax29 output")).to_contain_text("7 мм")
    page.click("#xmax29 [type=submit]")
    expect(page.locator("#ts_xmax")).to_have_value("7")
    page.click("#tsApply")
    expect(page.locator("#iw20 [data-w=xmax]")).to_have_value("7")
    print("Wizard missing fields, focus, transparent avatar, Xmax OK", flush=True)


def csv_rows(page):
    with page.expect_download() as save:
        page.click("#o27_csv")
    rows = save.value.path().read_text(encoding="utf-8-sig").splitlines()
    assert len(rows) == 212
    return [[float(v.replace(",", ".")) for v in r.split(";")] for r in rows[1:]]


def ortho(page):
    page.click("#iwProject")
    page.click("#iwClose")
    page.click("#vented")
    assert page.locator("#dock20 [data-go]").evaluate_all(
        "buttons=>buttons.map(b=>b.dataset.go)") == [
        "speaker", "box", "signal", "analysis", "risk", "space", "finish"]
    assert page.locator("#dock20").bounding_box()["x"] > page.locator("main>aside").bounding_box()["x"]
    check_graph(page)
    page.click("#nosov26")
    expect(page.locator("#orthoScene27")).to_be_visible()
    kinds=page.locator("#o27_types button").evaluate_all("a=>a.map(b=>b.dataset.enclosure27)")
    assert len(kinds)==len(set(kinds))==10
    assert set(kinds)=={"sealed","vented","horn","qw","bh","bp422","bp622","passive25","iso29","nosov26"},kinds
    expect(page.locator("[data-enclosure27=iso29]")).to_have_text("Изобарик")
    expect(page.locator("#iris19")).to_have_count(1)
    expect(page.locator("#iris19")).to_be_hidden()
    for control in ("dims", "explode", "xray", "magnet", "resetCam"):
        expect(page.locator("#"+control)).to_be_visible()
    page.click("#wallsTab")
    expect(page.locator("#oside29 .oplate29")).to_have_count(5)
    page.click("#modelTab")
    expect(page.locator(".plot #o27_plot svg")).to_be_visible()
    baseline = csv_rows(page)
    assert all(len(r) == 7 and all(map(math.isfinite, r)) and r[5] > 0 and r[6] > 0 for r in baseline)
    page.click("#o27_20")
    expect(page.locator("#o27_db")).to_have_value("-20")
    page.select_option("#o27_band", "80")
    expect(page.locator("#o27_freq")).to_have_attribute("max", "80")
    for mode in ("db", "mm", "z", "phase", "gd", "power", "relative"):
        page.click("#o27_modes [data-m="+mode+"]")
        expect(page.locator("#o27_plot svg")).to_be_visible()
        if mode == 'gd':
            expect(page.locator('#o27_read')).to_contain_text('мс')
            assert 'NaN' not in page.locator('#o27_plot').inner_html()
    page.click("#o27_assembly")
    expect(page.locator("#o27_limits")).to_be_visible()
    assert csv_rows(page) == baseline
    page.click("#o27_pin")
    page.click("#go20_signal")
    voltage = float(page.input_value("#o27_volts"))
    page.fill("#o27_volts", str(voltage/2))
    page.locator("#o27_volts").blur()
    expect(page.locator("#o27_read")).to_contain_text("Δ")
    reduced = csv_rows(page)
    for a, b in zip(baseline, reduced):
        assert abs(a[1]-b[1]-20*math.log10(2)) < .00002
        assert abs(a[2]-2*b[2]) < .00002
        assert abs(a[4]-b[4]) < .00002 and abs(a[5]-b[5]) < .00002
        assert abs(a[6]-4*b[6]) < .00004
    print("ORTHO 211 frequencies: U/2, stable |Z| and relative dB, SPL -6.0206 dB, X/2, P/4 OK", flush=True)
    page.click("#go20_space")
    page.click("#oextra29 [data-o=music]")
    expect(page.locator("#iris19")).to_be_visible()
    page.click("#hidePlay20")
    expect(page.locator("#iris19")).to_be_hidden()
    page.click("#oextra29 [data-o=room]")
    expect(page.locator("#room9")).to_be_visible()
    limit = float(page.get_attribute("#r9Sweep", "max"))
    assert 0 <= baseline[-1][0]-limit < .1
    expect(page.locator("#r9Spl")).to_contain_text("дБ", timeout=25000)
    # No reflections, one source at exactly 1 m. Room9 must preserve
    # ORTHO's 4π pressure, without an extra ±6 dB normalization error.
    page.uncheck("#r9Reflections")
    page.click("#r9Single")
    xyz = [float(page.input_value("#r9"+k)) for k in "XYZ"]
    page.click("#r9Listener")
    for k, v in zip("XYZ", xyz):
        page.fill("#r9"+k, str(v+(1 if k=="Y" else 0)))
        page.locator("#r9"+k).blur()
    page.fill("#r9Frame", "10")
    page.locator("#r9Frame").blur()
    at_ten = f"{reduced[0][1]:.1f}".replace(".", ",")
    expect(page.locator("#r9Spl")).to_contain_text(at_ten, timeout=30000)
    print("Room9 at 1 m, one ORTHO source and no reflections:", at_ten, "dB SPL", flush=True)
    page.click("#r9Cancel")
    page.click("#go20_box")
    page.click("[data-enclosure27=bh]")
    expect(page.locator("#bhNote29")).to_be_visible()
    expect(page.locator("#graph")).to_be_visible()
    page.keyboard.press("Control+z")
    expect(page.locator("#orthoScene27")).to_be_visible()
    page.keyboard.press("Control+Shift+z")
    expect(page.locator("#bhNote29")).to_be_visible()
    page.keyboard.press("Control+z")
    expect(page.locator("#orthoScene27")).to_be_visible()
    before=params(download(page))
    page.click("[data-enclosure27=iso29]")
    expect(page.locator("#isoLayout29")).to_be_visible()
    expect(page.locator("#iso29")).to_have_attribute("aria-pressed","true")
    pair=params(download(page))
    assert pair["isobaric"]!="single" and not pair.get("ortho27")
    page.keyboard.press("Control+z")
    expect(page.locator("#orthoScene27")).to_be_visible()
    assert params(download(page))==before
    page.keyboard.press("Control+Shift+z")
    expect(page.locator("#isoLayout29")).to_be_visible()
    assert params(download(page))==pair
    print("Single player, Room9 band limit, ORTHO → folded horn and pair, undo and redo OK", flush=True)


if __name__ == "__main__":
    folder = Path(sys.argv[1]) if len(sys.argv)>1 else Path("dist")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        for test in (wizard, ortho):
            with local_app(browser, folder) as page:
                page.set_default_timeout(25000)
                test(page)
        browser.close()
