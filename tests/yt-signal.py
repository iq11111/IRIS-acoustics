"""YT-01. Drive the offline wizard, Signal editor, history, JSON and pair wiring."""
import json
import math
import os
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright
from browser import download, local_app, params, reopen
from q1_history import clear_volts, historical

if __name__ == "__main__":
    historical("YT-01")


def numeric(page, field, value):
    actual = page.input_value(field)
    assert math.isclose(float(actual.replace(",", ".")), value, rel_tol=1e-10), (field, actual, value)


def wizard(page):
    click, fill, el = page.click, page.fill, page.locator
    click("#iwClear")
    expect(el("#iwPowerInfo")).to_contain_text("2,83 В RMS")
    fill("#iw_volts", "")
    click("#iwSample")
    el("#results [data-row]").first.click()
    expect(el("#iw_volts")).to_have_value("")
    click("#iwClear")
    for field, value in dict(fs=34, vas=39, qms=5, qes=0.41, re=3.2, sd=330, le=0.5, pe=150, xmax=8).items():
        fill("#iw_" + field, str(value))
    click("#iwUnit")
    expect(el("#iw_watts")).to_be_disabled()
    clear_volts(page)
    for raw in ["", "0", "-3", "abc", "501"]:
        if raw:
            fill("#iw_volts", raw)
            click("#iwUnit")
        expect(el("#iw_watts")).to_have_value("")
        click("#iwNext")
        expect(el("#iw_watts")).to_be_focused()
        expect(el("#iw_watts")).to_have_attribute("aria-invalid", "true")
        fill("#iw_watts", raw if raw != "501" else "62501")
        click("#iwUnit")
        expect(el("#iw_volts")).to_have_value("")
        click("#iwNext")
        expect(el("#iw_volts")).to_be_focused()
        expect(el("#iw_volts")).to_have_attribute("aria-invalid", "true")
    for value in ["0,01", "500"]:
        fill("#iw_volts", value)
        click("#iwUnit")
        numeric(page, "#iw_watts", float(value.replace(",", "."))**2 / 4)
        click("#iwUnit")
        numeric(page, "#iw_volts", float(value.replace(",", ".")))
    # Serial pair would turn this otherwise valid 400 V into >500 V.
    click("#iwUnit")
    fill("#iw_watts", "40000")
    click("#iwNext")
    click('[data-kind="sealed"]')
    expect(el("#iwPair")).to_have_count(0)
    click('[data-kind="isobaric"]')
    click("#iwNext")
    page.select_option("#iwWire", "series")
    click("#iwSkip")
    expect(el("#iw_watts")).to_be_focused()
    expect(el("#iwErr")).to_contain_text("500 В RMS")
    fill("#iw_watts", "25")
    click("#iwNext")
    click("#iwNext")
    expect(el("#iwPairNote")).to_contain_text("14,142 В RMS")
    page.select_option("#iwWire", "parallel")
    expect(el("#iwPairNote")).to_contain_text("7,071 В RMS")
    click("#iwBack")
    click('[data-kind="sealed"]')
    click("#iwNext")
    click("#iwSkip")
    expect(el("#iwNext")).to_have_text("Построить короб", timeout=30000)
    expect(el("#iwPreview")).to_contain_text("10 В RMS")
    click("#iwNext")
    expect(el("#keyNow")).to_contain_text("ЗЯ")
    print("Wizard: 4 ohm, 25 W -> 10 V RMS, invalid inputs, limits, pair, build OK", flush=True)


def editor(page):
    click, fill, el = page.click, page.fill, page.locator
    data = download(page)
    saved = params(data)
    caption = el("#keyNow").inner_text()
    assert saved["volts"] == 10 and saved["rated21"] == 4 and "watts" not in saved
    click("#go20_signal")
    numeric(page, "#watts21", 25)
    expect(el("#powerHint21")).to_contain_text("Мощность на Re")
    click("#unit21")
    for raw in ["", "0", "-1", "501"]:
        fill("#v_volts", raw)
        click("#unit21")
        expect(el("#watts21")).to_have_value("")
        expect(el("#powerHint21")).to_contain_text("Ввод не применён")
        fill("#watts21", raw if raw != "501" else "62501")
        click("#unit21")
        expect(el("#v_volts")).to_have_value("")
        expect(el("#v_volts")).to_have_attribute("aria-invalid", "true")
    click("#go20_box")
    click("#viewOptions")
    click('[data-mat31="mdf"]')
    click("#go20_signal")
    expect(el("#v_volts")).to_have_value("")
    downloads = []
    page.on("download", lambda d: downloads.append(d.suggested_filename))
    click('[data-menu="0"]')
    click('#menu20 [data-do="save"]')
    expect(el("#toast")).to_contain_text("перед сохранением")
    assert not downloads, "Invalid draft saved"
    click("#revert21")
    numeric(page, "#v_volts", 10)
    fill("#v_volts", "8")
    el("#v_volts").blur()
    assert params(download(page))["volts"] == 8
    page.keyboard.press("Control+z")
    numeric(page, "#v_volts", 10)
    page.keyboard.press("Control+Shift+z")
    numeric(page, "#v_volts", 8)
    click("#unit21")
    numeric(page, "#watts21", 16)
    fill("#watts21", "25")
    el("#watts21").blur()
    expect(el("#powerHint21")).to_contain_text("10 В RMS")
    page.keyboard.press("Control+z")
    numeric(page, "#watts21", 16)
    page.keyboard.press("Control+Shift+z")
    numeric(page, "#watts21", 25)
    fill("#ohms21", "8")
    el("#ohms21").blur()
    numeric(page, "#watts21", 25)
    assert math.isclose(params(download(page))["volts"], math.sqrt(200), rel_tol=1e-12)
    fill("#ohms21", "0")
    el("#ohms21").blur()
    expect(el("#watts21")).to_have_value("")
    expect(el("#watts21")).to_be_disabled()
    click("#revert21")
    numeric(page, "#ohms21", 8)
    reopen(page, data, caption)
    before = params(download(page))
    assert before == saved
    for invalid in [None, 0, -1, "", 501]:
        bad = json.loads(data)
        bad["params"]["volts"] = invalid
        click('[data-menu="0"]')
        with page.expect_file_chooser() as pending:
            click('#menu20 [data-do="open"]')
        pending.value.set_files({"name": "invalid.json", "mimeType": "application/json",
                                 "buffer": json.dumps(bad).encode()})
        expect(el("#toast")).to_contain_text("Некорректное поле volts")
        assert params(download(page)) == saved
    print("Signal: invalid drafts, blocked save, correction, history, JSON round trip and rejection OK", flush=True)


def wiring(page):
    for wire, load in [("series", 8), ("parallel", 2)]:
        page.click("#go20_box")
        if not page.locator("#isoWire29").count():
            page.click("#iso29")
        page.select_option("#isoWire29", wire)
        project = params(download(page))
        assert project["rated21"] == load and project["isobaric"] == wire
        assert math.isclose(project["volts"], math.sqrt(25 * load), rel_tol=1e-12)
    page.click("#go20_signal")
    numeric(page, "#watts21", 25)
    page.click("#unit21")
    page.click("#go20_box")
    page.select_option("#isoWire29", "series")
    page.click("#go20_signal")
    numeric(page, "#v_volts", math.sqrt(50))
    page.click("#unit21")
    numeric(page, "#watts21", 6.25)
    print("Isobaric connection: constant nominal W or constant RMS V as selected OK", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser, Path(sys.argv[1] if len(sys.argv) > 1 else "dist")) as page:
            page.set_default_timeout(8000)
            wizard(page)
            editor(page)
            wiring(page)
        browser.close()
