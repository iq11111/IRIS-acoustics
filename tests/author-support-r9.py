"""Test the author link at the offline HTML entry points. Network navigation is intercepted."""
import argparse
from concurrent.futures import ProcessPoolExecutor
import hashlib
import json
import os
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from browser import download

URL = "https://www.donationalerts.com/r/mikhalych_4130"
PRODUCTS = {"Full": "IRIS-29.2.html", "Car": "IRIS-Car.html",
            "Home": "IRIS-Home.html", "Compact": "IRIS-Compact.html"}
SIZES = {"desktop": {"width": 1440, "height": 950}, "mobile": {"width": 360, "height": 800}}
LABELS = {"ru": "Помощь автору", "en": "Support the author"}
LINK = "a[data-author-support]"

# Inspect the actual focus indicator and the five painted hit points. Shadow DOM
# hit testing starts at the document so a modal covering its host is detected.
GEOMETRY = """a => {
  const r = a.getBoundingClientRect(), style = getComputedStyle(a);
  function hit(x,y) {
    let node = document.elementFromPoint(x,y);
    while (node && node.shadowRoot) {
      const next = node.shadowRoot.elementFromPoint(x,y);
      if (!next || next === node) break;
      node = next;
    }
    return node === a || a.contains(node);
  }
  function luminance(css) {
    const values = css.match(/[0-9.]+/g).map(Number).slice(0,3).map(n => n/255)
        .map(n => n <= .04045 ? n/12.92 : ((n+.055)/1.055)**2.4);
    return values[0]*.2126 + values[1]*.7152 + values[2]*.0722;
  }
  const back=style.backgroundColor;
  // The four product links paint an opaque surface even when the workspace is dark.
  if (!back.startsWith('rgb(')) throw Error('An opaque sampled link background is required: '+back);
  const fg=luminance(style.color), bg=luminance(back);
  const contrast=(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
  return {x:r.x, y:r.y, width:r.width, height:r.height, contrast, background:back,
    screen:[innerWidth, innerHeight], keyboard:a.matches(':focus-visible'),
    outline:style.outlineStyle, outlineWidth:parseFloat(style.outlineWidth),
    shadow:style.boxShadow, color:style.color,
    hit:[[.5,.5],[.2,.5],[.8,.5],[.5,.2],[.5,.8]].every(([x,y])=>hit(r.x+x*r.width,r.y+y*r.height))};
}"""


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


class Traffic:
    def __init__(self, ctx, entry):
        self.allowed = False
        self.entry = entry
        self.visits = []
        self.errors = []
        self.bootstrap = []
        ctx.route("**/*", self.route)
        ctx.route_web_socket("**/*", self.socket)
        ctx.on("page", lambda p: p.on("pageerror", lambda e: self.errors.append(str(e))))

    def route(self, route):
        req = route.request
        if req.url == self.entry or urlsplit(req.url).scheme in ("data", "blob", "about"):
            return route.continue_()
        if self.allowed and req.url == URL and req.method == "GET" and req.is_navigation_request():
            self.visits.append({"url":req.url,"referer":req.headers.get("referer")})
            # No traffic reaches the external service.
            return route.fulfill(status=200, content_type="text/html",
                                 body="<!doctype html><title>Local test endpoint</title><link rel=icon href='data:,'>")
        self.bootstrap.append(req.url)
        route.abort()

    def socket(self, ws):
        self.bootstrap.append(ws.url)
        ws.close()

    def activate(self, page, link, keyboard):
        ctx = page.context
        source_url = page.url
        old = len(self.visits)
        assert len(ctx.pages) == 1 and not self.bootstrap
        self.allowed = True
        try:
            with ctx.expect_page() as pending:
                if keyboard:
                    page.keyboard.press("Enter")
                else:
                    link.click()
            opened = pending.value
            opened.wait_for_load_state("domcontentloaded")
            assert opened.url == URL and opened.title() == "Local test endpoint"
            assert opened.evaluate("window.opener === null && document.referrer === ''")
            assert self.visits[old:] == [{"url": URL, "referer": None}]
            assert len(ctx.pages) == 2
            opened.close()
        finally:
            self.allowed = False
        page.bring_to_front()
        assert page.url == source_url and len(ctx.pages) == 1
        expect(link).to_be_visible()


def link_check(page, traffic, scope, product, theme, lang, size, surface, evidence):
    label = LABELS[lang]
    link = scope.locator(LINK)
    expect(link).to_have_count(1)
    expect(link).to_have_accessible_name(label)
    expect(link).to_have_attribute("aria-label", label)
    expect(link).to_have_attribute("href", URL)
    expect(link).to_have_attribute("target","_blank")
    assert {"noopener","noreferrer"} <= set(link.get_attribute("rel").split())
    assert link.get_attribute("onclick") is None and link.get_attribute("ping") is None
    assert link.get_attribute("download") is None
    page.evaluate("window.scrollTo(0, 0)")
    link.focus()
    page.keyboard.press("Shift+Tab")
    page.keyboard.press("Tab")
    expect(link).to_be_focused()
    g = link.evaluate(GEOMETRY)
    assert g["width"] >= 24 and g["height"] >= 24, (product, surface, g)
    assert -1 <= g["x"] and g["x"]+g["width"] <= g["screen"][0]+1, (product, surface, g)
    assert -1 <= g["y"] <= min(230,g["screen"][1]/3), (product,surface,g)
    assert g["contrast"] >= 4.5, g
    assert g["hit"] and g["keyboard"], (product,surface,g)
    assert g["outline"] not in ("none","hidden") and g["outlineWidth"]>0 or g["shadow"]!="none", g
    if (product,theme,lang,size,surface) in {
        ("Full","dark","ru","desktop","wizard"),("Full","dark","ru","desktop","editor"),
        ("Home","light","en","mobile","wizard"),("Home","light","en","mobile","editor"),
        ("Compact","dark","en","mobile","module")}:
        page.screenshot(path=evidence/f"{product}-{theme}-{lang}-{size}-{surface}.png")
    traffic.activate(page,link,keyboard=size=="desktop")
    return {"product":product,"theme":theme,"language":lang,"size":size,
            "surface":surface,"label":label,"geometry":g}


def set_desktop_theme(p, theme):
    current = p.locator("#theme12").get_attribute("aria-pressed") == "true"
    if current != (theme == "dark"):
        p.click("#theme12")
    expect(p.locator("#theme12")).to_have_attribute("aria-pressed",str(theme=="dark").lower())


def set_desktop_language(p, selector, lang):
    if p.locator("html").get_attribute("lang") != lang:
        p.click(selector)
    expect(p.locator("html")).to_have_attribute("lang",lang)


def modular_download(page, key):
    with page.expect_download() as pend:
        page.locator(f'[data-act="{key}"]').click()
    return pend.value.path().read_bytes()


def external_matrix(engine, entry, product, theme, evidence, records, snapshots):
    with engine.new_context(viewport=SIZES["desktop"],offline=True,color_scheme=theme,
                            service_workers="block",accept_downloads=True) as ctx:
        traffic = Traffic(ctx,entry)
        p = ctx.new_page()
        p.set_default_timeout(10000)
        p.goto(entry)
        if product == "Compact":
            test_module(p,traffic,product,theme,evidence,records,snapshots)
        else:
            expect(p.locator("#iw20")).to_be_visible()
            # Use the actual theme button, then reopen the new-project wizard.
            p.click("#iwClose")
            set_desktop_theme(p,theme)
            p.click("#start20")
            wizard = p.locator("#iw20")
            draft = wizard.locator('[data-w="name"]')
            draft.fill("R9 unsaved draft")
            for lang in LABELS:
                set_desktop_language(p,"#iwLang29",lang)
                for size, viewport in SIZES.items():
                    p.set_viewport_size(viewport)
                    records.append(link_check(p,traffic,wizard,product,theme,lang,size,"wizard",evidence))
                    expect(draft).to_have_value("R9 unsaved draft")
            if product=="Full" and theme=="dark":
                p.click("#iwModules3")
                test_module(p,traffic,product,theme,evidence,records,snapshots)
                p.locator('[data-act="close"]').click()
                expect(draft).to_have_value("R9 unsaved draft")
            p.click("#iwClose")
            p.set_viewport_size(SIZES["desktop"])
            p.click("#go20_box")
            if p.locator("#box10_size").is_visible():
                p.click("#box10_size")
            width = p.locator("#v_w")
            width.fill("479")
            width.press("Tab")
            original_width = width.input_value()
            assert float(original_width.replace(",",".")) == 479
            verify_curve = product=="Full" and theme=="dark"
            if verify_curve:
                initial = {k:download(p,k) for k in ("save","csv")}
                assert json.loads(initial["save"])["params"]["w"] == 479
                assert len(initial["csv"].splitlines())>=514
            for lang in LABELS:
                set_desktop_language(p,"#irisLang29",lang)
                for size, viewport in SIZES.items():
                    p.set_viewport_size(viewport)
                    records.append(link_check(p,traffic,p.locator("body > header"),product,theme,lang,size,"editor",evidence))
                    assert float(width.input_value().replace(",",".")) == 479
            if verify_curve:
                set_desktop_language(p,"#irisLang29","en")
                p.set_viewport_size(SIZES["desktop"])
                after = {k:download(p,k) for k in initial}
                assert after == initial, "Editor JSON/CSV changed"
                snapshots["Full"]={k:sha(v) for k,v in after.items()}
        assert not traffic.bootstrap and not traffic.errors,(product,theme,traffic.bootstrap,traffic.errors)


def test_module(p,traffic,product,theme,evidence,records,snapshots):
    host = p.locator(".app[lang]")
    p.locator('[data-act="model-box.vented"]').click()
    field = p.locator('[data-field="port.length_m"]')
    field.fill("241")
    field.press("Tab")
    verify_curve = product=="Compact" and theme=="dark"
    if verify_curve:
        initial={k:modular_download(p,k) for k in ("save","csv")}
    for lang in LABELS:
        if host.get_attribute("lang") != lang:
            host.locator('[data-act="lang"]').click()
        expect(host).to_have_attribute("lang",lang)
        for size,viewport in SIZES.items():
            p.set_viewport_size(viewport)
            records.append(link_check(p,traffic,host,product,theme,lang,size,"module",evidence))
            assert float(field.input_value().replace(",","."))==241
    if verify_curve:
        host.locator('[data-act="lang"]').click()  # restore the original RU export locale
        after={k:modular_download(p,k) for k in initial}
        assert after==initial and len(after["csv"].splitlines())>=514
        snapshots["Compact"]={k:sha(v) for k,v in after.items()}


def test_product(product, dist, evidence):
    file = PRODUCTS[product]
    raw = (dist/file).read_bytes()
    records, snapshots = [], {}
    with tempfile.TemporaryDirectory() as isolated:
        entry = Path(isolated)/file
        entry.write_bytes(raw)
        with sync_playwright() as pw, pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH")) as engine:
            version = engine.version
            for theme in ("light", "dark"):
                external_matrix(engine,entry.as_uri(),product,theme,evidence,records,snapshots)
        assert list(entry.parent.iterdir()) == [entry]
    print(product,"passed",flush=True)
    return version,sha(raw),records,snapshots


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dist",type=Path)
    parser.add_argument("evidence",type=Path)
    parser.add_argument("--product",choices=PRODUCTS,action="append")
    parser.add_argument("--jobs",type=int,choices=range(1,5),default=1)
    args=parser.parse_args()
    args.evidence.mkdir(parents=True,exist_ok=True)
    products=args.product or list(PRODUCTS)
    records,snapshots,builds,versions=[],{},{},set()
    with ProcessPoolExecutor(min(args.jobs,len(products))) as pool:
        submitted={name:pool.submit(test_product,name,args.dist,args.evidence) for name in products}
        for product,task in submitted.items():
            version,digest,views,samples=task.result()
            versions.add(version)
            builds[product]=digest
            records.extend(views)
            snapshots.update(samples)
    assert len(versions)==1
    result={"chromium":versions.pop(),"builds":builds,"scope":"offline, network navigation intercepted",
            "visits":len(records),"checks":records,"projects":snapshots}
    name="author-support-"+("-".join(args.product) if args.product else "all")+".json"
    (args.evidence/name).write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
    print("Passed",len(records),"user activations",snapshots,flush=True)


if __name__ == "__main__":
    main()
