"""D28-36 auxiliary UI routes. Supply the actual standalone HTML. --observe records old behavior."""
import argparse
import json
import math
import os
from importlib import import_module
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from browser import download, params

opening = import_module("driver-shape").opening
here = Path(__file__).resolve().parent


def run(page, path):
    page.goto(path.resolve(strict=True).as_uri())
    page.click("#iwProject")
    page.click("#iwClose")
    src = json.loads((here / "tube-restore.json").read_bytes())
    src["params"].update(w=960, h=650, d=560, x=200, y=230, pd=75, pl=188,
                         ph29=None, px=730, py=160, flare29=None, slot=False,
                         bend=False, floor=False, ports20=None, vent=True, twin21=None)
    src["params"].pop("workspaceR2", None)
    src.pop("workspaceR2", None)
    result = {}

    def saved():
        return params(download(page))

    def port_tab():
        page.click("#go20_box")
        page.get_by_role("button", name="Порт", exact=True).first.click()

    def speaker_tab():
        page.click("#go20_speaker")
        page.click("#s9_size")

    def group_doc():
        doc = json.loads(json.dumps(src))
        doc['params'].update(vent=False, twin21=dict(x=560,y=230,wire="parallel"))
        return doc

    # Adding a second tube is a specific physical topology. Selecting a single
    # slot must not make one tube vanish from the active geometry and solver.
    doc = json.loads(json.dumps(src))
    doc['params']['ports20'] = [dict(tubeId28=2,portWall26="front",pd=65,pl=145,px=640,py=460)]
    opening(page, doc)
    port_tab()
    before = saved()
    page.click("#slot")
    result["multiTubeBlocked"] = saved() == before

    # Alternate pair selector in the Speaker tab, with two independently placed heads.
    opening(page, group_doc())
    before = saved()
    speaker_tab()
    page.select_option("#isobaric", "series")
    result["bankPreserved"] = saved() == before
    result["wireReflected"] = page.input_value("#isobaric") == before['isobaric']

    opening(page, group_doc())
    before = saved()
    page.click("#go20_box")
    page.click("#nosov26")
    result["orthoGroupBlocked"] = not page.locator('#o27_height').count() and saved() == before

    if page.locator("#leave27").is_visible():
        page.click("#leave27")

    # Single side-mounted head to an internal partition. Undo and redo must
    # restore panel coordinates, ordering, both chamber ports and the R2 bank.
    doc = json.loads(json.dumps(src))
    doc['params'].update(driverWall29='right',vent=False)
    opening(page, doc)
    before = saved()
    page.click("#go20_box")
    page.click("#bp422")
    bp4 = saved()
    result["bp4"] = (bp4.get("bp22") or {}).get("order") == 4 and bp4["driverWall29"] == "front"
    result["cabinetRetained"] = all(bp4[k] == before[k] for k in ("w","h","d"))
    page.click("#back22")
    result["undoBP4"] = saved() == before
    page.click("#next22")
    result["redoBP4"] = saved() == bp4
    page.click("#bp622")
    bp6 = saved()
    result["bp6"] = (bp6.get("bp22") or {}).get("order") == 6
    page.click("#bp422")
    recovered = saved()
    result["parkedChambers"] = bp4["bp22"] == recovered["bp22"]
    opening(page, src)
    page.click("#go20_box")
    page.click("#passive25")
    base_pr = saved()
    if base_pr.get("activePR25"):
        initial = base_pr['pr25']
        page.click("#pi25_more summary")
        page.select_option("#pi25_n", "2")
        pair = saved()['pr25']
        result["prCount"] = pair['n'] == 2 and pair['spots'][0] == initial['spots'][0]
        page.click("#back22")
        result["undoPR"] = saved()['pr25'] == initial
        page.click("#next22")
        result["redoPR"] = saved()['pr25'] == pair
    else:
        result["prCount"] = False
    opening(page, src)
    page.click("#go20_box")
    page.get_by_role("button", name="Выбор формы и импорт STL / STEP", exact=True).click()
    page.select_option("#sokind","wedge")
    page.select_option("#sovent","0")
    expect(page.locator("#soapply29")).to_be_enabled()
    page.click("#soapply29")
    wedge = saved().get("shape29")
    result["shapeApplied"] = bool(wedge and wedge["kind"] == "wedge")
    page.click("#back22")
    result["undoShape"] = not saved().get("shape29")
    page.click("#next22")
    result["redoShape"] = saved().get("shape29") == wedge

    doc = json.loads(json.dumps(src))
    doc["params"].update(vent=False,w=690,h=385,x=345,y=192)
    opening(page,doc)
    page.click("#go20_box")
    one = saved()
    page.select_option("#driverCount29","2")
    result["repackOffersChoice"] = saved() == one and page.locator("#growHeads29").is_visible()
    if result["repackOffersChoice"]:
        page.click("#growHeads29")
        result["repackApplied"] = bool(saved().get("twin21"))
        page.click("#back22")
        result["undoRepack"] = saved() == one
    # First activation must validate even when every driver is on the front.
    # The inactive vent passes through the second head at exactly its centre.
    doc = group_doc()
    doc['params'].update(px=560, py=230)
    opening(page, doc)
    page.click("#go20_box")
    before = download(page)
    page.click("#vented")
    result["frontGroupPortBlocked"] = download(page) == before
    # A legacy sealed project can already specify a passive membrane. Its
    # chosen position must survive both successful activation and refusal.
    assert base_pr.get('pr25'), 'A real preset is needed for the PR fixtures'
    for blocked in (True, False):
        doc = json.loads(json.dumps(src))
        pr = json.loads(json.dumps(base_pr['pr25']))
        if blocked:
            pr['spots'][0] = dict(face='front',u=doc['params']['x'],v=doc['params']['y'])
        doc['params'].update(vent=False,pr25=pr)
        opening(page, doc)
        page.click("#go20_box")
        before = download(page)
        page.click("#passive25")
        if blocked:
            result["storedPrConflictBlocked"] = download(page) == before
        else:
            current = saved()
            result["storedPrSpotRetained"] = current['activePR25'] and current['pr25'] == pr
    return result


def contour_pairs(page, path):
    # Build real oval and radiused-square projects with the standard driver UI.
    shape=import_module("driver-shape")
    page.goto(path.resolve(strict=True).as_uri())
    _,oval,square=shape.body(page)
    observations={}
    for raw in (oval,square):
        shape.opening(page,json.loads(raw))
        page.click("#go20_box")
        page.click("#iso29")
        expect(page.locator("#isoPanel29")).to_be_visible()
        page.select_option("#isoLayout29","back")
        q=params(download(page))
        cut=q["contour29"]["cut"]
        area=(math.pi*cut["w"]*cut["h"]/4 if cut["kind"]=="ellipse"
              else cut["w"]*cut["h"]-(4-math.pi)*cut["r"]**2)
        litres=area*(2*q["driverDepth"]+q["isoGap"])/1e6-2*q["refVolume"]
        expect(page.locator("#isoFacts29")).to_contain_text(f"{litres:.3f}".replace(".",","))
        observations[cut["kind"]]=litres
    assert set(observations)=={"ellipse","square"}
    print(json.dumps({"couplingLitres":observations}))


if __name__ == "__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("html", type=Path)
    ap.add_argument("--observe",action="store_true")
    ap.add_argument("--contours",action="store_true")
    args=ap.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        ctx=browser.new_context(offline=True, viewport={"width":1500,"height":960}, accept_downloads=True)
        page=ctx.new_page()
        faults=[]
        page.on("pageerror",lambda err:faults.append(str(err)))
        page.set_default_timeout(8000)
        if args.contours:
            contour_pairs(page,args.html)
            assert not faults
            browser.close()
            raise SystemExit(0)
        result=run(page,args.html)
        print(json.dumps(dict(result=result,errors=faults),ensure_ascii=False))
        assert args.observe or all(result.values()) and not faults
        browser.close()
