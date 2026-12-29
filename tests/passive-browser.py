"""Offline PR, through the actual editor, local file picker, worker and download actions."""
# SPDX-License-Identifier: AGPL-3.0-only
import json, math, os, sys
from importlib import import_module
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from browser import local_app, download

ema=import_module("ema-browser")
bp=import_module("bp-review")
ch=import_module("chamber-browser")
dist=Path(sys.argv[1] if len(sys.argv)>1 else "dist")
out=Path(os.environ["IRIS_PR_OUT"]) if "IRIS_PR_OUT" in os.environ else None

def start(page):
    page.set_default_timeout(12000)
    for name in ["iwProject","iwClose","passive25","go20_box"]:
        page.click("#"+name)
    ema.tick(page)
    expect(page.locator("#pr25card")).to_be_visible()

def advanced(page):
    if not page.locator("#pi25_more").evaluate("x=>x.open"):
        page.locator("#pi25_more summary").first.click()

def run(page,old):
    start(page)
    assert "3D-2 PR" in page.title()
    label=page.locator("#pi25_engine")
    expect(label).to_contain_text("3Г-2")
    for text in ["one active driver","одна головка"]:
        page.click("#irisLang29")
        ema.tick(page)
        expect(label).to_contain_text(text)
    if old:
        ema.load(page,old[0])
        expect(label).to_contain_text("3Г-2")
        assert json.loads(download(page))["params"]==json.loads(old[0])["params"]
        oldCSV=ema.read(old[1])
        now=ema.read(download(page,"csv"))
        assert len(oldCSV)==len(now)==513
        for a,b in zip(oldCSV,now,strict=True):
            assert len(a)==len(b)==10
            for x,y in zip(a,b,strict=True):
                ema.near(x,y,1.01e-6)
        print("Opened original 3D project. CSV",len(now)*10,"fields",flush=True)
    initial=download(page,"csv")
    bp.input_number(page,"#pi25_add",62.125)
    ema.tick(page)
    heavy=download(page,"csv")
    assert heavy!=initial
    page.keyboard.press("Control+z")
    ema.tick(page)
    assert download(page,"csv")==initial
    page.keyboard.press("Control+Shift+z")
    ema.tick(page)
    assert download(page,"csv")==heavy
    page.select_option("#pi25_face","back")
    ema.tick(page)
    moved=download(page,"csv")
    t0,t1=ema.read(heavy),ema.read(moved)
    assert len(t0)==len(t1)==513
    assert all(a[3:7]==b[3:7] for a,b in zip(t0,t1,strict=True))
    assert any(abs(a[1]-b[1])>.01 and abs(a[7]-b[7])>.01 for a,b in zip(t0,t1,strict=True))
    advanced(page)
    bp.input_number(page,"#pi25_disp",.52)
    bp.input_number(page,"#pi25_x",9)
    ema.tick(page)
    page.click("#pi25_motion")
    ema.tick(page)
    expect(page.locator("#graph")).to_be_visible()
    raw=download(page)
    q=json.loads(raw)["params"]
    assert q["activePR25"] and q["pr25"]["spots"][0]["face"]=="back"
    assert q["pr25"]["disp"]==.52 and q["pr25"]["add"]==62.125 and q["pr25"]["x"]==9
    curve=download(page,"csv")
    assert curve!=moved
    ema.load(page,raw)
    assert download(page,"csv")==curve
    assert json.loads(download(page))["params"]==q
    reference=page.evaluate("""doc=>JSON.stringify(ChambersSI.solve(PassiveProject.fromProject(doc)))""",q)
    si=json.loads(reference)
    assert si["model"]=="chambers.pr/1"
    spec=si["network"]
    ch.check_worker(page,spec,reference)
    data=ema.read(curve)
    assert len(data)==len(si["rows"])==513
    for row,r in zip(data,si["rows"],strict=True):
        a=r["heads"][0]
        assert len(row)==10
        for x,y in zip(row[:7],[r["frequency_Hz"],r["relative_dB"],r["spl_dB"],math.hypot(*r["impedance_ohm"]),
            1000*a["displacementPeak_m"],1000*r["passive"]["displacementPeak_m"],a["coilReLoss_W"]],strict=True):
            ema.near(x,y)
        ema.phase(row[7],r["transferPhase_rad"])
        ema.near(row[8],1000*r["delay_s"])
        ema.phase(row[9],r["impedancePhase_rad"])
    if out:
        out.mkdir(exist_ok=True,parents=True)
        (out/"pr-v29.json").write_bytes(raw)
        (out/"pr.csv").write_bytes(curve)
        (out/"pr-si.json").write_text(json.dumps(spec,indent=2)+"\n",encoding="utf8")
        if old:(out/"pr-before-v29.json").write_bytes(old[0])
    advanced(page)
    bp.input_number(page,"#pi25_target",32)
    page.click("#pi25_fit")
    ema.tick(page)
    expect(page.locator("#pi25_fb")).to_contain_text("32,0")
    advanced(page)
    page.select_option("#pi25_n","2")
    ema.tick(page)
    expect(label).to_contain_text("Прежняя модель")
    assert json.loads(download(page))["params"]["pr25"]["n"]==2
    advanced(page)
    page.select_option("#pi25_n","1")
    ema.tick(page)
    expect(label).to_contain_text("3Г-2")
    print("RU/EN, 62.125 g, undo/redo, right to back, 0.52 L, PR excursion, JSON, worker A/error/A, 5130 CSV values, Fb 32 Hz, legacy two PR and return OK",flush=True)

if __name__=="__main__":
    if not __debug__:raise RuntimeError("Assertions required")
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        print("Chromium",browser.version,flush=True)
        old=None
        if os.environ.get("IRIS_PR_OLD"):
            with local_app(browser,Path(os.environ["IRIS_PR_OLD"])) as p:
                start(p)
                old=download(p),download(p,"csv")
        with local_app(browser,dist) as p:
            run(p,old)
        browser.close()
