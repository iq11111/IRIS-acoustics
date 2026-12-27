"""Offline test of STEP shell selection, door clearances and JSON save."""
import os
from pathlib import Path
import re
import subprocess
import sys
from browser import local_app, download, params, reopen
from playwright.sync_api import expect, sync_playwright


def test(page):
    loc=page.locator
    fixture=subprocess.check_output(["node",str(Path(__file__).with_name("step.cjs")),"--fixture"])
    page.set_default_timeout(45000)
    page.click("#iwProject")
    page.click("#iwClose")
    page.click("#sealed")
    expect(loc("#keyNow")).to_contain_text("ЗЯ")
    before=params(download(page))
    page.click('button[data-do="solid"]:visible')
    page.click("#soimport summary")
    loc("#sofile").set_input_files({"name":"nested.step","mimeType":"model/step","buffer":fixture})
    expect(loc("#soPart")).to_be_visible(timeout=30000)
    expect(loc("#soPart option")).to_have_count(2)
    expect(loc("#soUnitNote")).to_contain_text("1000")
    expect(loc("#sosize")).to_contain_text("125")
    loc("#soPart").select_option("1")
    expect(loc("#sosize")).to_contain_text("24")
    expect(loc("#sopreviewNote")).to_contain_text("STEP")
    page.click("#soCompare summary")
    expect(loc("#soDcommon")).to_contain_text("24")
    print("Selected wedge",loc("#soDcommon").inner_text(),flush=True)
    for i in range(3):
        choice=loc("#soDd"+str(i))
        choice.select_option(str(i))
        expect(loc("#soDr"+str(i))).to_contain_text("Пиковый ход")
    def put(s,val):
        loc("#soD"+s).fill(str(val))
    put("c0",210)
    put("z0",126)
    put("v0",1.5)
    a=loc("#soDr0")
    print("A",a.inner_text(),flush=True)
    expect(a).to_contain_text("22,500 л")
    def excursion():
        return re.search(r"Пиковый ход ([\d,]+) мм",a.inner_text())[1]
    x=excursion()
    put("mech",6)
    expect(a).to_contain_text("16,500 л")
    assert excursion()!=x, a.inner_text()
    x=excursion()
    put("hole",212)
    put("gap",100)
    expect(a).to_contain_text("До стекла -26,0 мм ⚠")
    put("gap",160)
    expect(a).to_contain_text("До стекла 34,0 мм")
    assert excursion()==x and "⚠" not in a.inner_text().split("До стекла")[-1]
    print("Glass clearance and displacement",a.inner_text(),flush=True)
    loc("#sowalls").select_option("1")
    expect(loc("#soPart")).to_be_hidden()
    expect(loc("#sosize")).to_contain_text("24")
    # A too-small air body is retained only after explicit sketch consent.
    expect(loc("#sosave")).to_have_count(0)
    if loc("#soBare").is_visible():
        expect(loc("#soapply29")).to_be_disabled()
        loc("#soBare").check()
    page.click("#soapply29")
    expect(loc("#sokind")).not_to_be_visible()
    data=download(page)
    after=params(data)
    shape=after["shape29"]
    assert shape["kind"]=="cad" and shape["cad"]["step"] and shape["cad"]["walls"]
    assert len(shape["cad"]["f"])==12 and shape["cad"]["unit"]==1000
    assert all(before[k]==after[k] for k in ["name","diam","depth","fs","vas","qes","qms"])
    page.click("#back22")
    assert params(download(page))==before
    page.click("#next22")
    assert params(download(page))==after
    reopen(page,data,page.locator("#keyNow").inner_text())
    page.click('button[data-do="solid"]:visible')
    expect(loc("#sosize")).to_contain_text("24")
    expect(loc("#sopreviewNote")).to_contain_text("STEP")
    print("STEP, three choices and JSON roundtrip OK",flush=True)


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else "dist")) as page:
            test(page)
        browser.close()

