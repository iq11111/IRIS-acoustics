"""YT-07. L-shaped front port, conversion safety, import, geometry and drawing."""
import json
import math
import os
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
from browser import local_app, download, params, reopen
from playwright.sync_api import expect, sync_playwright


def numbers(page, q):
    return page.evaluate("""q=>{
      const g=portGeometry(q), r=simulate(q);
      const blocked={...q,pl:q.d+q.h-3*q.t-q.sh}, over={...blocked,pl:blocked.pl+1};
      const collision={...q,pl:blocked.pl-10,depth:q.d-2*q.t-q.sh+1};
      let refused=false;
      try{simulate(over)}catch(e){refused=e instanceof RangeError}
      return {
        g,net:r.net,fb:r.fb,move:Dock26.eligible(q),
        gap:ventClearance(q).minGap,collision:ventClearance(collision),
        contact:portGeometry(blocked).gap13.blocked,closedFb:simulate(blocked).fb,
        noRise:portGeometry({...q,pl:q.d}).fitBend,over:portGeometry(over).fitBend,refused
      };
    }""",q)


def check_physics(page, q):
    assert q["slot"] and q["floor"] and q["bend"]
    assert not any(q.get(k) for k in ("rib","fins18","bevelInner","bevelOuter","foam20","stiffeners","twin21"))
    assert q["fill"] in ("none", "1") and not q.get("fillProfiles")
    data = numbers(page, q)
    g = data["g"]
    w,h,d,t,sh,length = (q[k] for k in ("w","h","d","t","sh","pl"))
    width = w - 2*t
    shelf = d-2*t-sh
    rise = length-d
    area = width*sh
    assert g["fitBend"] and g["valid"] and data["move"]
    assert g["up"] == rise and g["shelfLen"] == shelf
    assert g["a"] == g["turnArea"] == area
    assert g["topGap"] == h-3*t-sh-rise >= sh
    # Direct partition into the air column and two boards in the cavity.
    excluded = width*(sh*(length-t)+t*(shelf+rise))
    assert g["dispMm3"] == excluded == g["airMm3"] + g["boardsMm3"]
    net_l = (width*(h-2*t)*(d-2*t)-excluded)/1e6-q["disp"]-q["brace"]
    leff_mm = length+q["end"]*math.sqrt(4*area/math.pi)
    fb_hz = q["speed"]/(2*math.pi)*math.sqrt(area/(net_l*leff_mm))
    for predicted,actual in [(net_l,data["net"]), (leff_mm,g["leff"]), (fb_hz,data["fb"])]:
        assert math.isclose(predicted,actual,rel_tol=1e-10), (predicted,actual)
    assert data["gap"] > 0 and data["collision"]["minGap"] < 0, data["collision"]
    assert "вертикальная стенка" in data["collision"]["obstacle"].lower()
    assert not data["noRise"] and not data["over"] and data["refused"]
    assert data["contact"] and data["closedFb"] is None
    print(f"YT-07 front slot {area} mm², {excluded/1e6:.6f} L displaced, "
          f"{net_l:.6f} L net, {leff_mm:.6f} mm effective, {fb_hz:.6f} Hz. "
          "Collision, blocked and invalid geometries OK", flush=True)
    return (width,shelf,rise)


def check_import(page, raw):
    for change in ({"portEdge29":"front"},{"portWall26":"right","portEdge29":"left"},
                   {"portWall26":"back","portEdge29":"front"}):
        data=json.loads(raw)
        data["params"].update(change)
        page.locator('[data-menu="0"]').click()
        with page.expect_file_chooser() as chooser:
            page.locator('#menu20 [data-do="open"]').click()
        chooser.value.set_files({"name":"unsupported.json","mimeType":"application/json",
                                 "buffer":json.dumps(data).encode("utf-8")})
        expect(page.locator("#toast")).to_contain_text("Для Г-порта нужен")
        assert params(download(page)) == params(raw)
    print("YT-07 non-adjacent wall imports rejected, current project unchanged", flush=True)


def check_conversion(page, raw):
    q = params(raw)
    expect(page.locator("#elbowWall29")).to_have_value("front")
    expect(page.locator("#elbowEdge29")).to_have_value("bottom")
    page.click("#sideLeft22")
    expect(page.locator("#modalContent")).to_contain_text("левой стенки")
    page.click("#keepElbow29")
    assert params(download(page)) == q
    page.click("#sideRight22")
    expect(page.locator("#modalContent")).to_contain_text("правой стенки")
    rows = page.locator("#slotCompare29 tbody tr").evaluate_all(
        "rows=>rows.map(row=>[...row.cells].slice(1).map(c=>c.textContent))")
    page.click("#replaceElbow29")
    straight=params(download(page))
    assert straight["side22"] == "right" and not straight["bend"] and not straight["floor"]
    assert straight["pl"] != q["pl"] and straight.get("portWall26","front") == "front"
    for index, obj in enumerate((q,straight)):
        actual = page.evaluate("""q=>{
          const g=portGeometry(q),r=simulate(q);return [q.pl,g.a/100,r.net,r.fb]
        }""",obj)
        for row,(value,places) in enumerate(zip(actual,(1,2,3,2))):
            displayed=float(rows[row][index].replace(",","."))
            assert abs(displayed-value) <= .5*10**(-places)+1e-8, (row,displayed,value)
    page.keyboard.press("Control+z")
    assert params(download(page)) == q
    print("YT-07 conversion preview, cancel, apply and undo OK",flush=True)


def check_drawing(page, dims):
    width, shelf, rise = dims
    page.click("#go20_finish")
    page.click('button[data-do="draw"]:visible')
    page.click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        page.click('#d21choices [data-kind="svg"]')
    drawing = ET.fromstring(job.value.path().read_bytes())
    text = " ".join(drawing.itertext())
    assert "Г-образный порт" in text or "Г-порта" in text, text[:300]
    table = page.locator("#map20 table").text_content()
    for label, dimension in (("Полка порта",shelf),("Подъём Г-порта",rise)):
        assert label in table and label in text, label
        assert any(v in table for v in (f"{width} × {dimension}", f"{dimension} × {width}")),table
    print("YT-07 SVG and cutting table include the shelf and riser", flush=True)


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    folder=Path(sys.argv[1]) if len(sys.argv)>1 else Path("dist")
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(b,folder) as page:
            page.click("#iwProject")
            page.click("#iwClose")
            page.click("#vented")
            page.get_by_role("button",name="Порт",exact=True).first.click()
            page.click("#elbow")
            raw=download(page)
            dims=check_physics(page,params(raw))
            check_conversion(page,raw)
            label=page.locator("#keyNow").inner_text()
            page.click("#tube")
            reopen(page,raw,label)
            check_import(page,raw)
            check_drawing(page,dims)
        b.close()
