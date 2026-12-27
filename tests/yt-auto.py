"""YT-03. Offline wizard test using published 18LW2600/8 data, no manufacturer files.
Reference: https://www.eighteensound.it/en/products/lf-driver/18-0/8/18lw2600
2.83 V RMS. Driver displacement is undocumented here and deliberately left blank.
The checks cover software and elementary geometry, not real-world SPL or Xmax.
"""
import math
import os
from pathlib import Path
import re
import sys

from browser import local_app, params, download
from playwright.sync_api import expect, sync_playwright


def number(s):
    return float(s.split()[0].replace(",", "."))


def test(page):
    click, fill, locator = page.click, page.fill, page.locator
    click("#iwClear")
    for k, v in dict(fs=31, vas=187, re=4.9, qms=11.7, qes=.30, qts=.29,
                     sd=1225, le=3.42, pe=1500, xmax=14.8, volts=2.83).items():
        fill(f'#iw20 [data-w="{k}"]', str(v))
    click("#iwNext")
    click('#iw20 [data-kind="vented"]')
    click("#iwNext")
    for k, v in dict(diam=462, cut=416, driverDepth=231, flange=23, t=18).items():
        fill(f'#iw20 [data-w="{k}"]', str(v))
    click("#iwSkip")

    def check(net, fb, f3, edge):
        expect(locator("#iwNext")).to_have_text("Построить короб", timeout=45000)
        v, f, f_half, _ = locator("#iwPreview .iwFacts b").all_text_contents()
        # The UI rounds net volume to 0.01 L and frequencies to 0.1 Hz.
        assert abs(number(v) - net) < .02, v
        assert abs(number(f) - fb) < .06, f
        assert abs(number(f_half) - f3) < .06, f_half
        click("#iwRank summary")
        text = locator("#iwRank").inner_text()
        assert "Xpeak" in text and "Мощность на Re" in text and "задержка около Fb" in text
        entries = [number(v) for v in locator("#iwRank tr td:first-of-type").all_text_contents()]
        assert len(entries) == 9 and abs(sum(entries[:-1]) - entries[-1]) < .005
        # The preference uses the contiguous band's grid edge, not interpolated F3.
        assert abs(entries[2] - 2.4 * math.log2(edge / 31)) < .005, entries
        print("YT-03", v, f, "F3", f_half, "score", entries[-1], flush=True)
        return entries[-1]

    check(186.65, 39.6, 35.9, 36.2)
    page.set_viewport_size({"width": 393, "height": 845})
    click("#iwVentBounds summary")
    click("#iwLang29")
    expect(locator("#iwRank")).to_contain_text("Effective port length")
    for selector in ("#iwRank", "#iwVentBounds", ".iwBody"):
        assert locator(selector).evaluate("el => el.scrollWidth <= el.clientWidth+1")
    assert not re.search("[а-яё]", locator("#iwRank").inner_text(), re.I)
    click("#iwLang29")

    # Holding Fb alone formerly favoured an isolated low-frequency peak.
    fill("#iw_fb", "21")
    click("#iwCalc")
    auto = check(159.25, 21, 67.2, 67.3)
    expect(locator("#iwBandEdge")).to_contain_text("67,3 Гц")
    fill("#iw_ventVb", "785,4")
    click("#iwCalc")
    forced = check(785.39, 21, 20.5, 68.5)
    assert auto < forced
    expect(locator("#iwPreview")).to_contain_text("есть провал")
    click("#iwLang29")
    expect(locator("#iwBandEdge")).to_contain_text("passband")
    click("#iwLang29")

    # The manufacturer's recommendation and an alternative at the same Fb.
    fill("#iw_fb", "33")
    fill("#iw_ventVb", "200")
    click("#iwCalc")
    check(200.01, 33, 32.4, 32.5)
    fill("#iw_ventVb", "0")
    click("#iwCalc")
    expect(locator("#iw_ventVb")).to_be_focused()
    expect(locator("#iw_ventVb")).to_have_attribute("aria-invalid", "true")
    expect(locator("#iwRank")).to_have_count(0)
    fill("#iw_ventVb", "130")
    fill("#iw_maxWidth", "300")
    click("#iwCalc")
    expect(locator("#iwPreview")).to_contain_text("фасад")
    expect(locator("#iwNext")).to_have_text("Пересчитать")
    fill("#iw_maxWidth", "620")
    fill("#iw_maxHeight", "530")
    fill("#iw_maxDepth", "545")
    click("#iwCalc")
    check(130.01, 33, 48.6, 48.7)
    click("#iwNext")
    saved = params(download(page))
    w, h, d, t, pd, pl = (saved[k] for k in ("w", "h", "d", "t", "pd", "pl"))
    assert w <= 620 and h <= 530 and d + 23 <= 545
    assert saved["disp"] == 0 and saved["volts"] == 2.83
    # Independently check shell volume, 3 mm tube walls, and Helmholtz
    # frequency for this straight, unobstructed duct with no stuffing.
    gross = (w - 2*t)*(h - 2*t)*(d - 2*t)
    volume = (gross - math.pi*(pd+6)**2/4*(pl-t))*1e-9
    area = math.pi*(pd/1000)**2/4
    length = (pl + .732*pd)/1000
    assert abs(volume*1000 - 130) < .03
    assert abs(343/(2*math.pi)*math.sqrt(area/(length*volume)) - 33) < .05
    print("PASS YT-03 bounds, manual targets, net volume, tuning, ranking, RU/EN")


if __name__ == "__main__":
    with sync_playwright() as pl:
        browser = pl.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        with local_app(browser, Path(sys.argv[1] if len(sys.argv) > 1 else "dist")) as page:
            test(page)
        browser.close()
