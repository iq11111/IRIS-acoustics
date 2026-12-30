"""Offline D28-59 entry test. Run from repo: python tests/tube-restore.py dist/IRIS-29.2.html."""
import argparse
import hashlib
import json
import os
from importlib import import_module
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

from browser import download, params
from journal import wait_history

ui = import_module("driver-shape")
flare = import_module("port-flare")


def persist(folder, name, raw):
    if folder:
        (folder / name).write_bytes(raw)


def put(page, selector, value):
    editor = page.locator(selector)
    editor.fill(str(value))
    editor.press("Tab")
    ui.tick(page)


def port(page):
    page.click("#go20_box")
    page.get_by_role("button", name='Порт',exact=True).first.click()
    expect(page.locator("#flareOut29")).to_be_visible()


def radii(page, out, inside):
    expect(page.locator("#flareOut29")).to_have_value(str(out))
    expect(page.locator("#flareIn29")).to_have_value(str(inside))


def exposure(page, folder, name):
    if folder:
        page.screenshot(path=folder/(name+".png"), animations="disabled")


def read_mode(page):
    return page.locator("#keyNow").inner_text()


def records_ready(page):
    page.click("#backup21")
    wait_history(page)
    # This identifies the exact saved record even if boot selects the wrong design.
    current = page.locator('#b21list .b21step[aria-current="true"]')
    expect(current).to_have_count(1)
    key = current.get_attribute("data-id")
    page.keyboard.press("Escape")
    return key


def load_saved_row(page, key):
    page.click("#backup21")
    row = page.locator(f'.b21item:has(.b21step[data-id="{key}"])')
    expect(row).to_have_count(1)
    if not row.is_visible():
        row.locator("xpath=parent::details/summary").click()
    with page.expect_download() as job:
        row.get_by_role("button", name="JSON", exact=True).click()
    raw = job.value.path().read_bytes()
    page.keyboard.press("Escape")
    ui.opening(page, json.loads(raw))
    return raw


def setup(page, path, chooser):
    page.goto((chooser or path).resolve(strict=True).as_uri())
    if chooser:
        page.locator('article[data-product="Full"] a.open').click()
        assert Path(page.url.split("?")[0]).name == path.name, page.url
    expect(page.locator("#iw20")).to_be_visible()
    page.click("#iwProject")
    page.click("#iwClose")
    page.click("#vented")
    port(page)
    # Picking the mode preserves its own dimensions; fix the fixture explicitly.
    put(page, "#v_pd", 90)
    put(page, "#v_pl", 260)
    put(page, "#flareOut29", 12.5)
    put(page, "#flareIn29", 9)
    radii(page, 12.5, 9)


def save_cut(page, folder):
    page.click("#go20_finish")
    page.click('button[data-do="draw"]:visible')
    ui.tick(page)
    page.click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        page.click('#d21choices [data-kind="svg"]')
    raw = job.value.path().read_bytes()
    assert b'data-bell29' in raw and b'data-tube-cut28' in raw
    persist(folder, "cut.svg", raw)
    port(page)
    return raw


def browser_test(page, args):
    dest = args.out
    setup(page, args.html, args.chooser)
    before = download(page)
    q = params(before)
    assert q['flare29'] == {'out':12.5, 'in':9} and q['pl']==260 and q['pd']==90
    persist(dest, "project.json", before)
    csv = download(page, "csv")
    persist(dest, "response.csv", csv)
    if not args.smoke:
        geo = flare.check(page, q)
        persist(dest, "geometry.json", (json.dumps(geo, ensure_ascii=False, indent=2)+"\n").encode())
        save_cut(page, dest)
    key = records_ready(page)
    exposure(page, dest, "saved")
    print("saved", read_mode(page), q['flare29'], hashlib.sha256(csv).hexdigest(), flush=True)
    page.reload()
    expect(page.locator("#backup21")).to_be_visible()
    if args.historical:
        expect(page.locator("#keyNow")).to_contain_text("ЧВ")
        exposure(page, dest, "resumed")
        recovered = load_saved_row(page, key)
        assert params(recovered) == q
        persist(dest, "recovered.json", recovered)
        port(page)
        radii(page, 12.5, 9)
        assert download(page, "csv") == csv
        print("Historical witness: cold reload chose QW; original journal JSON restored the full project and CSV.", flush=True)
        return
    expect(page.locator("#keyNow")).to_contain_text("ФИ")
    port(page)
    radii(page, 12.5, 9)
    exposure(page, dest, "resumed")
    assert download(page) == before and download(page, "csv") == csv
    if args.smoke:
        print("Edition smoke: exact cold restart and CSV.", flush=True)
        return
    # Keep the outer end distinct. One explicit zero must survive unrelated edits.
    put(page, "#flareIn29", 0)
    put(page, "#v_pl", 258)
    page.click("#go20_speaker")
    port(page)
    radii(page, 12.5, 0)
    page.keyboard.press("Control+z")
    ui.tick(page)
    assert params(download(page))['pl']==260
    page.keyboard.press("Control+Shift+z")
    ui.tick(page)
    assert params(download(page))['pl']==258
    port(page)
    field = page.locator("#flareOut29")
    field.fill("13.25")
    with page.expect_download() as job:
        field.press("Control+s")
    keyed = job.value.path().read_bytes()
    assert params(keyed)['flare29']=={'in':0,'out':13.25}
    print("Focused Ctrl+S exported the pending valid edit.", flush=True)
    # No Tab, blur or artificial pagehide. The actual reload must flush the edit.
    page.locator("#flareIn29").fill("6.75")
    page.reload()
    port(page)
    radii(page, 13.25, 6.75)
    print("Focused page reload restored both valid ends.", flush=True)
    ui.opening(page, json.loads(keyed))
    port(page)
    radii(page, 13.25, 0)
    put(page, "#v_ph29", 60)
    expect(page.locator("#v_ph29")).to_have_value("60")
    put(page, "#flareOut29", 0)
    put(page, "#flareIn29", 7.5)
    oval = params(download(page))
    assert oval['ph29']==60 and oval['flare29']=={'in':7.5,'out':0}
    page.click("#compare")
    print("Pinned oval design.", flush=True)
    page.click("#go20_box")
    if not page.locator("#sealed").is_visible():
        page.get_by_role("button", name="Корпус", exact=True).first.click()
    page.click("#sealed")
    print("Switched to sealed.", flush=True)
    stash = json.loads(download(page))['workspaceR2']
    assert stash['stored']['vented']['params']==oval
    assert stash['slots'][0]['project']['params']['flare29']==oval['flare29']
    records_ready(page)
    page.reload()
    expect(page.locator("#keyNow")).to_contain_text("ЗЯ")
    page.click("#vented")
    port(page)
    radii(page, 0, 7.5)
    assert params(download(page))==oval
    # Insufficient straight length must show a reason and retain both ends.
    put(page, "#flareIn29", 300)
    expect(page.locator("#bellWhy29")).not_to_have_text("")
    assert params(download(page))==oval
    # A rejected shortcut may not export the previous valid state as a success.
    attempts = []
    def observed(job):
        attempts.append(job.suggested_filename)
    page.on("download", observed)
    page.locator("#flareIn29").fill("300")
    page.locator("#flareIn29").press("Control+s")
    expect(page.locator("#bellWhy29")).not_to_have_text("")
    ui.tick(page)
    assert not attempts, attempts
    page.remove_listener("download", observed)
    print("Oval in saved variant and independent A snapshot survived cold restart.", flush=True)
    # Secondary port only: the first is round with both ends cleared.
    page.click("#bellClear29")
    page.click("#round29")
    page.click('[data-do="ports"]:visible')
    page.click("#mp20Add")
    for key, value in [("ph29",44), ("pd",70), ("pl",110)]:
        page.locator(f'#mp20Fields [data-j="1"][data-k="{key}"]').fill(str(value))
    for key, value in [("out",7), ("in",8)]:
        page.locator(f'#mp20Fields [data-j="1"][data-bell="{key}"]').fill(str(value))
    page.click("#mp20Fit")
    page.click("#mp20Apply")
    multi = params(download(page))
    assert not multi.get('flare29') and multi['ports20'][0]['flare29']=={'in':8,'out':7}
    records_ready(page)
    page.reload()
    port(page)
    assert params(download(page))==multi
    print("Full: unrelated size and screen, explicit single zero, Undo/Redo, focused Ctrl+S, pending reload, oval, saved variant, pinned snapshot, invalid radius and secondary port passed.", flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path)
    parser.add_argument("--chooser", type=Path, help="exercise the offline published chooser before opening Full")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--historical", action="store_true", help="require the known pre-fix cold restart failure and recover from history")
    parser.add_argument("--smoke", action="store_true", help="cold restart and CSV on a specialized edition")
    args=parser.parse_args()
    if not __debug__:
        parser.error("run without -O")
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    expect.set_options(timeout=30000)
    with sync_playwright() as pw:
        chromium=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        context=chromium.new_context(offline=True, viewport={"width":1500,"height":980})
        page=context.new_page()
        errors, remote=[],[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        context.on("request",lambda r:remote.append(r.url) if r.url.startswith(("http:","https:","ws:","wss:")) else None)
        try:
            browser_test(page, args)
            assert not remote and not errors, (remote, errors)
        finally:
            chromium.close()


if __name__=="__main__":
    main()
