"""Offline user path for D28-35 to D28-37. Run with an actual standalone HTML."""
import argparse
import copy
import hashlib
import json
import os
from importlib import import_module
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
import browser
from browser import local_app, download

tick = import_module("driver-shape").tick


def snapshot(page):
    doc = json.loads(download(page))
    curve = download(page, "csv")
    assert len(curve.splitlines()) == 514
    return doc, curve


def navigate(page, action):
    page.click(action)
    tick(page)


def keyboard(page, key):
    page.keyboard.press(key)
    tick(page)


def check(page, args):
    page.set_default_timeout(12000)
    navigate(page, "#iwProject")
    navigate(page, "#iwClose")
    navigate(page, "#go20_box")
    navigate(page, "#qw")
    page.select_option("#driverWall29", args.wall)
    tick(page)
    if args.wall == "right":
        # Match the second placement in the recording.
        field = page.locator("#v_x")
        field.fill("228.1")
        field.press("Tab")
        tick(page)
    if args.en:
        navigate(page, "#irisLang29")
        expect(page.locator("html")).to_have_attribute("lang", "en")
    before, curve = snapshot(page)
    source = before["params"]
    assert source["driverWall29"] == args.wall and source["fold"] == "qw"
    if args.out:
        args.out.mkdir(exist_ok=True, parents=True)
        (args.out / "side-qw.json").write_text(json.dumps(before, ensure_ascii=False, indent=2), encoding="utf8")
    navigate(page, "#iso29")
    message = page.locator("#toast").inner_text()
    if args.old:
        assert "фасад" in message or "front" in message
        assert snapshot(page) == (before, curve)
        return
    expect(page.locator("#isoPanel29")).to_be_visible()
    expect(page.locator("#model3d")).to_be_visible()
    assert "фасад" in message.lower() or "front" in message.lower(), message
    if args.out:
        page.screenshot(path=args.out / "side-to-pair.png")
    after, pair_curve = snapshot(page)
    pair = after["params"]
    assert pair["driverWall29"] == "front" and pair["isobaric"] in ("series", "parallel")
    assert pair["fold"] == "" and pair_curve != curve
    for key in ("w", "h", "d", "t", "fs", "vas", "re", "sd", "qes", "qms", "diam", "cut", "driverDepth", "y"):
        assert pair.get(key) == source.get(key), (key, pair.get(key), source.get(key))
    assert after["workspaceR2"]["stored"]["qw"]["params"] == source
    keyboard(page, "Control+z")
    assert snapshot(page) == (before, curve), "one Undo must restore the entire project and curve"
    keyboard(page, "Control+Shift+z")
    assert snapshot(page) == (after, pair_curve), "one Redo must restore the complete pair"
    field = page.locator("#isoGap29")
    field.fill("48.25")
    field.press("Enter")
    tick(page)
    tuned, tuned_curve = snapshot(page)
    assert tuned["params"]["isoGap"] == 48.25
    navigate(page, "#qw")
    restored, result = snapshot(page)
    assert restored["params"] == source and result == curve
    navigate(page, "#iso29")
    returned, result = snapshot(page)
    assert returned == tuned and result == tuned_curve
    if args.en:
        navigate(page, "#irisLang29")
    import_module("driver-shape").opening(page, returned)
    assert json.loads(download(page)) == returned
    # Narrow front, valid side mounting. A failure must keep both history stacks.
    narrow = copy.deepcopy(before)
    narrow.pop("workspaceR2", None)
    narrow["params"].update(w=245, d=876.1, h=410, t=18, free=False, fold="", boards=[], walls=[],
                            vent=False, driverWall29="left", x=438.05, y=205)
    import_module("driver-shape").opening(page, narrow)
    navigate(page, "#go20_box")
    old = snapshot(page)
    assert old[0]["params"]["w"] == 245
    xfield = page.locator("#v_x")
    xfield.fill("413.5")
    xfield.press("Tab")
    tick(page)
    edited = snapshot(page)
    assert edited[0]["params"]["x"] == 413.5
    keyboard(page, "Control+z")
    assert snapshot(page) == old
    navigate(page, "#iso29")
    expect(page.locator("#isoPanel29")).to_have_count(0)
    assert page.locator("#toast").inner_text()
    assert snapshot(page) == old
    keyboard(page, "Control+Shift+z")
    assert snapshot(page) == edited, "rejection must keep the pending Redo"
    keyboard(page, "Control+z")
    assert snapshot(page) == old, "rejection must keep the preceding Undo"
    if args.out:
        (args.out / "pair.json").write_text(json.dumps(returned, ensure_ascii=False, indent=2), encoding="utf8")
    print(json.dumps(dict(product=args.html.name, language="en" if args.en else "ru",
        wall=args.wall, width=source["w"], height=source["h"], depth=source["d"],
        x=pair["x"], y=pair["y"], notice=message,
        sourceCSV=hashlib.sha256(curve).hexdigest(), pairCSV=hashlib.sha256(pair_curve).hexdigest()),
        ensure_ascii=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path)
    parser.add_argument("--wall", default="left", choices=("left", "right"))
    parser.add_argument("--en", action="store_true")
    parser.add_argument("--old", action="store_true")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    browser.HTML = args.html.name
    with sync_playwright() as pw, pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH")) as engine:
        with local_app(engine, args.html.parent) as page:
            check(page, args)
