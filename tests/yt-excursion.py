"""YT-02, YT-04 and YT-05. Offline UI tests. Pass --baseline to observe the old behaviour."""
from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright, expect
from browser import local_app


def verify(page, baseline):
    page.click("#iwClear")
    page.click("#iwNext")
    expect(page.locator("#iwErr")).to_contain_text("Fs")
    assert page.evaluate("document.activeElement.getAttribute('aria-invalid')") == "true"
    page.click("#iwMore")
    page.fill("#ts_xmax", "12,5")
    page.click("#tsXCalc29")
    page.fill("#xWinding29", "21,5")
    page.fill("#xPlate29", "7,5")
    expect(page.locator("#xmax29 output")).to_contain_text("7 мм")
    submit = page.locator("#xmax29 [type=submit]")
    if baseline:
        print("Old form", submit.inner_text(), submit.is_enabled())
        page.press("#xPlate29", "Enter")
        print("Known Xmax after Enter", page.locator("#ts_xmax").input_value())
    else:
        expect(submit).to_be_disabled()
        page.press("#xPlate29", "Enter")
        expect(page.locator("#xmax29")).to_be_visible()
        page.click("#xmax29 [type=button]")
        expect(page.locator("#ts_xmax")).to_have_value("12,5")
        page.fill("#ts_xmax", "")
        page.click("#tsXCalc29")
        page.fill("#xWinding29", "7,5")
        page.fill("#xPlate29", "21,5")
        expect(submit).to_be_enabled()
        submit.click()
        expect(page.locator("#ts_xmax")).to_have_value("7")
    page.click("#tsBack")
    page.click("#iwSample")
    page.click("#icBrands [data-factory=JBL]")
    page.locator("#results button[data-row]").first.click()
    name = page.locator('#iw20 [data-w=name]').input_value()
    assert name.startswith("JBL")
    page.click("#iwNext")
    page.click('[data-kind="vented"]')
    page.click("#iwNext")
    page.click("#iwSkip")
    expect(page.locator("#iwNext")).to_have_text("Построить короб", timeout=45000)
    page.click("#iwNext")
    expect(page.locator("#keyNow")).to_contain_text("ФИ")
    page.click('#curves [data-k="exc"]')
    print(name, page.locator('#keyNow').inner_text(), page.locator("#bars").inner_text()[:60], flush=True)
    if not baseline:
        note = page.locator("#excNoteYT")
        expect(note).to_be_visible()
        expect(note).to_contain_text("Xpeak = √2")
        expect(note).to_contain_text("Xpp = 2")
        expect(page.locator("#bars")).to_contain_text("Xpeak")
        page.click("#irisLang29")
        expect(note).to_contain_text("one-way")
        page.click('#curves [data-k="z"]')
        expect(note).to_be_hidden()


if __name__ == "__main__":
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(b, Path(sys.argv[1] if len(sys.argv)>1 else "dist")) as page:
            verify(page, "--baseline" in sys.argv)
        b.close()
