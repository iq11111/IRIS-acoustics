"""YT-08. Check the projection used for hit targets through real offline controls."""
from math import atan2, isclose, pi
import os
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params

DIST = Path(sys.argv[1] if len(sys.argv) > 1 else "dist")
KINDS = ("vented", "sealed", "horn", "qw", "bh", "bp422", "bp622", "passive25", "nosov26")


def tick(page):
    page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")


def observe(canvas):
    # Use the projected unit vectors, not pixel colours or the zoom input.
    canvas.evaluate("""c=>{
        if (c.orbitProbe) return;
        const projectBefore=c.risProject;
        c.orbitProbe={};
        c.risProject=data=>{
          if(data){
            const {width,height,scale,project}=data,o=project(0,0,0);
            const axis=[[1,0,0],[0,1,0],[0,0,1]].flatMap(q=>
              project(...q).map((v,i)=>(v-o[i])/scale));
            c.orbitProbe={scale,axis,origin:[o[0]-width/2,o[1]-height/2]};
          }
          projectBefore?.(data);
        };
    }""")


def read(page, canvas):
    tick(page)
    v = canvas.evaluate("c=>c.orbitProbe")
    assert v and v.get("scale", 0) > 0, v
    return v


def same(a, b, label):
    for field in ("axis", "origin"):
        assert all(isclose(x,y,abs_tol=1e-7) for x,y in zip(a[field], b[field])), (label,field,a,b)
    assert isclose(a["scale"], b["scale"], abs_tol=1e-9), (label,a,b)


def drag(page, canvas, dx, dy, cdp, pan=False):
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    x = box["x"] + box["width"] * (0.24 if dx > 0 else 0.76)
    y = box["y"] + box["height"] * 0.18
    if cdp:
        for kind, points in [("touchStart", [{"x": x, "y": y}]),
                             ("touchMove", [{"x": x + dx, "y": y + dy}]),
                             ("touchEnd", [])]:
            cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
    else:
        page.mouse.move(x, y)
        btn = "middle" if pan else "left"
        page.mouse.down(button=btn)
        page.mouse.move(x + dx, y + dy)
        page.mouse.up(button=btn)
    return read(page, canvas)


def run(page, touch):
    page.set_default_timeout(12000)
    cdp = None
    if touch:
        page.set_viewport_size({"width": 393, "height": 852})
        cdp = page.context.new_cdp_session(page)
        cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True})
    page.click("#iwProject")
    page.click("#iwClose")
    wall = page.locator("#wall3d")
    observe(wall)
    for kind in KINDS:
        page.click("#" + kind)
        is_nosov = kind == "nosov26"
        canvas = page.locator("#orthoScene27" if is_nosov else
                              "#fold3d" if kind in ("qw", "bh") else "#model3d")
        expect(canvas).to_be_visible()
        observe(canvas)
        page.click("#resetCam")
        first = read(page, canvas)
        project = params(download(page)) if kind == "vented" else None
        page.click("#xray")
        same(first, read(page, canvas), (kind, "cut"))
        page.click("#xray")
        current = first
        for i in range(4):
            previous = current
            current = drag(page, canvas, pi / 2 / .009, 0, cdp)
            assert abs(current["scale"] - first["scale"]) < 1e-9, (kind,i,first,current)
            def azimuth(v):
                return atan2(v["axis"][4], v["axis"][0])
            step = (azimuth(current)-azimuth(previous)+pi) % (2*pi)-pi
            # Chromium may quantise touch positions by one CSS pixel.
            assert abs(abs(step)-pi/2) < .012, (kind,i,step,current)
        assert max(abs(a-b) for a,b in zip(first["axis"], current["axis"])) < .04
        rotated = drag(page, canvas, -45, 17, cdp)
        assert rotated["scale"] == first["scale"] and rotated["axis"] != current["axis"]
        if kind == "vented" and not touch:
            pan = drag(page, canvas, 11, 9, None, pan=True)
            assert pan["origin"] != rotated["origin"]
            page.mouse.wheel(0,-90)
            page.wait_for_function("s=>document.querySelector('#model3d').orbitProbe.scale>s",
                                   arg=pan["scale"])
            rotated = read(page, canvas)
        page.click("#wallsTab")
        target = canvas if is_nosov else wall
        expect(target).to_be_visible()
        same(rotated, read(page, target), (kind,"walls"))
        moved = drag(page, target, -60, 14, cdp)
        assert moved["scale"] == rotated["scale"] and moved["axis"] != rotated["axis"]
        page.click("#modelTab")
        same(moved, read(page, canvas), (kind,"return"))
        page.click("#xray")
        same(moved, read(page, canvas), (kind,"cut again"))
        page.click("#xray")
        page.click("#resetCam")
        same(first, read(page, canvas), (kind,"reset"))
        if project:
            assert params(download(page)) == project, "Camera changed the project"
        print("YT-08", "touch" if touch else "mouse", kind, "360° and switches OK", flush=True)


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        for touch in (False, True):
            with local_app(browser, DIST) as page:
                run(page, touch)
        browser.close()
