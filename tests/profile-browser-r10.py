"""D28-86 via the actual wizard. Supply local HTML files or an optional verified Preview URL."""
import argparse
from contextlib import contextmanager
import ssl
from urllib.request import urlopen
import hashlib
import json
import os
from pathlib import Path


from playwright.sync_api import expect, sync_playwright
from browser import download


# The viewer supplied dimensions, not T/S. These synthetic inputs identify our fixtures.
DRIVER = dict(name="D28-86 synthetic driver", fs="34", vas="39", re="5.3",
              sd="210", qes="0.41", qms="5", le="0.5", pe="150", xmax="8", volts="2.83")
MOUNT = dict(diam="225", cut="187", driverDepth="107", flange="4", disp="1.5",
             t="30", ventDia="11", ventMin="0")
PROFILE = dict(d1="180", d2="155", d3="100", h1="5", h2="22", h3="10", outer="180", curve="10")
FULL = "IRIS-29.2.html"
PUBLIC_SHA = "f2c0bd7fd80f1152097f0dc6e6372036ed30bedc9cfbb7b0c961cd73018c7760"
R9_SHA = "4dfaeeb41b389eeabe290ede6541ef8770a86c94c1aa818fc2da7e76ac5b9634"
PUBLIC = "https://iq11111.github.io/IRIS-acoustics/IRIS-29.2.html"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def field(page, name):
    return page.locator(f'#iw20 [data-w="{name}"]')


def setfields(page, values):
    for k, value in values.items():
        field(page, k).fill(str(value))


def invalid(page):
    return page.locator('#iw20 [data-w][aria-invalid="true"]').evaluate_all(
        "(els) => els.map(el => el.dataset.w)")


def write_result(out, name, data):
    (out/(name+".json")).write_text(json.dumps(data, indent=2, ensure_ascii=False)+"\n", encoding="utf8")


@contextmanager
def open_edition(engine, html, lang="ru", *, live=False):
    with engine.new_context(offline=not live, viewport=dict(width=1470,height=1000)) as context:
        p = context.new_page()
        errors = []
        p.on("pageerror", lambda exc: errors.append(str(exc)))
        p.set_default_timeout(10000)
        if live:
            # Fetch the public bytes through system TLS and pin the accepted release.
            # Retain the actual chooser navigation and page origin in Chromium.
            home = PUBLIC.rsplit("/",1)[0] + "/"
            pins = {PUBLIC: PUBLIC_SHA, home: "fb7c22f3a75da657b55f9d5d8edef0b60b1d497cca192792da52220abdead88f"}
            documents = {}
            def public_get(route):
                req = route.request
                if req.method != "GET" or req.url not in pins:
                    return route.abort()
                with urlopen(req.url, context=ssl.create_default_context(), timeout=45) as response:
                    raw = response.read()
                    assert response.status == 200 and response.geturl() == req.url
                documents[req.url] = sha(raw)
                assert documents[req.url] == pins[req.url], "Public Preview changed"
                route.fulfill(status=200,content_type="text/html; charset=UTF-8",body=raw)
            context.route("https://**/*", public_get)
            p.goto(home,wait_until="domcontentloaded",timeout=60000)
            p.click('article[data-product="Full"] a.open')
            assert documents == pins and p.url == PUBLIC
        else:
            p.goto(html.resolve().as_uri(), wait_until="domcontentloaded", timeout=55000)
        expect(p.locator("#iw20")).to_be_visible()
        if lang == "en":
            p.click("#iwLang29")
        expect(p.locator("html")).to_have_attribute("lang", lang)
        yield p
        assert not errors, errors


def dimensions(page, kind="vented"):
    page.click("#iwClear")
    setfields(page, DRIVER)
    page.click("#iwNext")
    if kind in ('qw','horn','bh') and page.locator('.iwKinds .wave52:not([open])').count():
        page.click('.iwKinds .wave52 summary')
    page.click(f'[data-kind="{kind}"]')
    page.click("#iwNext")
    setfields(page, MOUNT)
    setfields(page, PROFILE)


def show_issue(page):
    page.click("#iwNext")
    expect(page.locator("#iwErr")).to_be_visible()
    return {"invalid": invalid(page), "warning": page.locator("#iwErr").inner_text(),
            "figure": page.locator("#iwFigure small").inner_text(),
            "entered": {key: field(page, key).input_value() for key in (*MOUNT, *PROFILE)}}


def reproduce(engine, html, identifier, out, live):
    baseline = {"public12": PUBLIC_SHA, "r9": R9_SHA}[identifier]
    assert sha(html.read_bytes()) == baseline
    with open_edition(engine, html, live=live) as p:
        dimensions(p)
        issue = show_issue(p)
        assert issue["invalid"] == ["d1"] and issue["entered"]["curve"] == "10", issue
        assert "выгиб" in issue["warning"].lower() and "H2" in issue["warning"], issue
        p.locator("#iw20").screenshot(path=out/(identifier+"-before.png"), animations="disabled")
        write_result(out,identifier+"-before",dict(chromium=engine.version, build=baseline, source=PUBLIC if live else "offline",
                     driver=DRIVER, fixture="synthetic T/S; viewer dimensions", **issue))
        print(identifier, issue['invalid'], issue['figure'], flush=True)


def build_project(page):
    assert not page.locator("#iwErr").is_visible(), page.locator("#iwErr").inner_text()
    expect(page.locator("#iwPreview .iwChart")).to_be_visible(timeout=90000)
    page.click("#iwNext")
    expect(page.locator("#iw20")).to_have_count(0,timeout=30000)
    return download(page), download(page, "csv")


def valid_control(engine, html, out, name):
    with open_edition(engine,html) as p:
        dimensions(p)
        setfields(p, {"curve":"4.25"})
        p.click("#iwNext")
        raw, csv = build_project(p)
        project = json.loads(raw)
        assert project['params']['profile15'] == {**{k:float(v) for k,v in PROFILE.items()}, "curve":4.25}
        (out/(name+"-valid-project.json")).write_bytes(raw)
        (out/(name+"-valid.csv")).write_bytes(csv)
        print(name, "valid profile and CSV", sha(csv), flush=True)


def draft_bytes(p):
    with p.expect_download() as pending:
        p.click("#iwSaveDraft")
    return pending.value.path().read_bytes()


def upload(raw):
    return {"name":"r10.json","mimeType":"application/json","buffer":raw}


def assert_marked(p, code, keys):
    expect(p.locator("#iwProfileNote")).to_have_attribute("data-code", code)
    marked = p.locator('#iw20 [aria-invalid="true"][aria-describedby="iwProfileNote"]')
    actual = marked.evaluate_all("(els)=>els.map(el=>el.dataset.w || el.id)")
    assert sorted(actual)==sorted(keys),(code, actual, keys)


def check_fields(p, out, lang, name):
    note=p.locator("#iwProfileNote")
    assert_marked(p,"CONE_CURVE_LIMIT",["curve"])
    expect(note).to_contain_text("4.25" if lang=="en" else "4,25")
    expect(note).to_contain_text("monotonic" if lang=="en" else "монотон")
    p.click("#iwNext")
    expect(field(p,"curve")).to_have_value("10")
    expect(field(p,"curve")).to_have_attribute("aria-invalid","true")
    assert field(p,"d1").get_attribute("aria-invalid")!="true"
    p.locator("#iw20").screenshot(path=out/(name+"-after.png"),animations="disabled")
    message=note.inner_text()
    # Live field changes are real wizard input events and must not require reopening a project.
    valid=0
    for value in ["-4.25","0","4.25"]:
        field(p,"curve").fill(value)
        expect(note).not_to_have_attribute("data-code","CONE_CURVE_LIMIT")
        assert not invalid(p), (value,invalid(p))
        expect(p.locator("#iwFigure small")).to_be_visible()
        valid+=1
    for value in ["-10","-4.26","4.26"]:
        field(p,"curve").fill(value); assert_marked(p,"CONE_CURVE_LIMIT",["curve"])
        expect(field(p,"curve")).to_have_value(value)
    setfields(p,dict(h1="2",h2="30",curve="7.01"))
    assert_marked(p,"CONE_CURVE_LIMIT",["curve"])
    expect(note).to_contain_text("7 mm" if lang == "en" else "7 мм")
    field(p,"curve").fill("7")
    assert not invalid(p)
    setfields(p,dict(curve="0",h1="5",h2="22"))
    errors=[("d1","154","DIAMETER_ORDER",["d1","d2"]),
            ("d3","155","DIAMETER_ORDER",["d2","d3"]),
            ("outer","154","SURROUND_INNER",["outer","d2"]),
            ("outer","181","SURROUND_OUTER",["outer","d1"]),
            ("h1","24","CONE_DEPTH_ORDER",["h1","h2"]),
            ("h3","78","CAP_SEGMENT_HEIGHT",["h2","h3","d3"]),
            ("h3","","PROFILE_INCOMPLETE",["h3"]),
            ("d1","226","PROFILE_FLANGE",["d1","diam"])]
    for key,value,code,fields in errors:
        field(p,key).fill(value)
        assert_marked(p,code,fields)
        expect(field(p,key)).to_have_value(value)
        field(p,key).fill(PROFILE[key])
        assert not invalid(p), (key,invalid(p))
    return dict(profileCases=valid+3+2+len(errors),warning=message)


def compact_draft(engine,html,raw):
    with engine.new_context(offline=True) as c:
        p=c.new_page(); p.goto(html.resolve().as_uri())
        expect(p.locator("#iw20")).to_have_count(0)
        with p.expect_file_chooser() as chooser: p.click('[data-act="open"]')
        chooser.value.set_files(upload(raw))
        expect(p.locator("#module-status")).to_be_visible()
        expect(p.locator('[data-act="csv"]')).to_have_count(0)
        expect(p.locator('#module-output canvas')).to_have_count(0)
        with p.expect_download() as pending: p.click('[data-act="save"]')
        assert pending.value.path().read_bytes()==raw


def full_case(engine, html, out, compact):
    with open_edition(engine,html) as p:
        dimensions(p)
        result=check_fields(p,out,"ru","Full-RU")
        # Prove a valid field can still be explicitly edited before committing.
        field(p,"curve").fill("+10.00")
        p.locator("#iwOmitProfile").check()
        raw=draft_bytes(p)
        doc=json.loads(raw)
        expected={**PROFILE,"curve":"+10.00"}
        assert doc["schema"]=="iris.wizard-draft/1"
        assert doc["state"]["omitProfileR10"] and {k:doc["state"]["v"][k] for k in PROFILE}==expected
        (out/"omitted-draft-r10.json").write_bytes(raw)
    compact_draft(engine,compact,raw)
    with open_edition(engine,html) as p:
        p.locator("#iwDraftFile").set_input_files(upload(raw))
        expect(p.locator("#iwOmitProfile")).to_be_checked()
        expect(field(p,"curve")).to_have_value("+10.00")
        # Editing a stored measurement does not silently activate that geometry.
        field(p,"curve").fill("4.25")
        expect(p.locator("#iwOmitProfile")).to_be_checked()
        field(p,"curve").fill("+10.00")
        p.click("#iwNext")
        expect(p.locator("#iwProfileResult")).to_contain_text("эскиз",timeout=60000)
        saved,csv=build_project(p)
        data=json.loads(saved)["params"]
        assert data["profile15"] is None and data["profileSketchR10"]==expected
        assert data["vent"] and data["disp"]==1.5 and data["t"]==30 and data["sd"]==210
        p.keyboard.press("Control+z")
        previous=json.loads(download(p))["params"]
        assert previous.get("profileSketchR10") is None and previous["name"]!=DRIVER["name"]
        p.keyboard.press("Control+Shift+z")
        redone=json.loads(download(p))["params"]
        assert redone==data and download(p,"csv")==csv
    with open_edition(engine,html) as p:
        p.click("#iwClose")
        assert json.loads(download(p))["params"]["name"]!=DRIVER["name"]
        p.locator("#file").set_input_files(upload(saved))
        expect(p.locator("#toast")).to_contain_text("Проект открыт")
        assert json.loads(download(p))["params"]==data and download(p,"csv")==csv
        p.click('[data-menu="0"]');p.click('#menu20 [data-do="new"]')
        p.click("#iwProject")
        p.click("#iwNext");p.click('[data-kind="vented"]');p.click("#iwNext")
        assert {k:field(p,k).input_value() for k in PROFILE}==expected
        expect(p.locator("#iwOmitProfile")).to_be_checked()
        # Explicitly apply the corrected measurements and compare a saved real result.
        field(p,"curve").fill("4.25")
        expect(p.locator("#iwOmitProfile")).to_be_checked()
        p.locator("#iwOmitProfile").uncheck()
        p.click("#iwNext")
        corrected,corrected_csv=build_project(p)
        corrected_model=json.loads(corrected)["params"]
        assert corrected_model.get("profileSketchR10") is None
        assert corrected_model["profile15"]["curve"] == 4.25
        assert all(corrected_model["profile15"][k]==float(v) for k,v in PROFILE.items() if k!="curve")
        assert corrected_csv==csv, "With the same T/S and mounting displacement the vented acoustic response changed"
    (out/"omitted-project-r10.json").write_bytes(saved)
    (out/"omitted-project-r10.csv").write_bytes(csv)
    return dict(**result,rawProfile=expected,undoRedo=True,draftReopen=True,projectReopen=True,
                compactBlockedAndPreserved=True,omittedCSV=sha(csv),correctedCSV=sha(corrected_csv))


def guard_case(engine,html,out):
    with open_edition(engine,html,lang="en") as p:
        dimensions(p,"horn")
        assert_marked(p,"CONE_CURVE_LIMIT",["curve"])
        expect(p.locator("#iwOmitProfile")).not_to_be_visible()
        expect(p.locator("#iwProfileNote")).to_contain_text("4.25")
        p.click("#iwNext")
        expect(p.locator("#iw_curve")).to_have_value("10")
        p.click("#iwProceed")
        expect(p.locator("#iwPreview .iwChart")).to_have_count(0)
        expect(p.locator("#iwPreview .iwAlert")).to_be_visible()
        expect(p.locator("#iwNext")).to_be_disabled()
        p.click("#iwBack")
        p.click("#iwSkip")
        expect(p.locator("#iwPreview .iwAlert")).to_be_visible()
        expect(p.locator("#iwNext")).to_be_disabled()
        p.click("#iwBack")
        p.click('[data-step20="1"]');p.click('[data-kind="sealed"]');p.click("#iwNext")
        p.locator("#iwOmitProfile").check()
        field(p,"cut").fill("230")
        p.click("#iwNext")
        expect(field(p,"cut")).to_have_attribute("aria-invalid","true")
        p.click("#iwProceed")
        expect(p.locator("#iwPreview .iwChart")).to_have_count(0)
        expect(p.locator("#iwPreview .iwAlert")).to_be_visible()
        expect(p.locator("#iwNext")).to_be_disabled()
        p.click("#iwBack")
        field(p,"cut").fill("187")
        p.click("#iwNext")
        expect(p.locator("#iwProfileResult")).to_contain_text("sketch",ignore_case=True,timeout=60000)
        saved,csv=build_project(p)
        data=json.loads(saved)["params"]
        assert not data["vent"] and data["profile15"] is None and data["profileSketchR10"]==PROFILE
        return dict(hornBlocked=True,invalidMountBlocked=True,sealed=True,sealedCSV=sha(csv))


def home_case(engine,html,out):
    with open_edition(engine,html,"en") as p:
        dimensions(p)
        result=check_fields(p,out,"en","Home-EN")
        # Use A–G to set a real non-conical shape. The relationship belongs to
        # that form and must lead the user to the A–G control.
        p.click("#iwAG"); p.select_option("#dm_piston","flat"); p.click("#dm_apply")
        expect(p.locator("#iwProfileNote")).to_have_attribute("data-code","PROFILE_PISTON")
        expect(p.locator("#iwAG")).to_have_attribute("aria-invalid","true")
        assert field(p,"d1").get_attribute("aria-invalid")!="true"
        # Changing the flange invalidates full A-G details; the explicitly
        # selected piston shape must survive and stay off the cone path.
        field(p,"diam").fill("226")
        expect(p.locator("#iwProfileNote")).to_have_attribute("data-code","PROFILE_PISTON")
        expect(p.locator("#iwAG")).to_have_attribute("aria-invalid","true")
        # A–G calculates its own displacement for the flat fixture. For this
        # separate profile-only test explicitly re-enter the supplied 1.5 L.
        # Both mounting edits must preserve the chosen physical piston shape.
        field(p,"disp").fill(MOUNT["disp"])
        expect(p.locator("#iwProfileNote")).to_have_attribute("data-code","PROFILE_PISTON")
        p.locator("#iwOmitProfile").check()
        sketch_draft=draft_bytes(p)
        draft=json.loads(sketch_draft)["state"]
        assert draft["v"]["diam"]=="226" and draft["profilePistonR10"]=="flat"
        assert draft["omitProfileR10"] is True
        p.locator("#iwOmitProfile").uncheck()
        p.click("#iwAG")
        expect(p.locator("#dm_a")).to_have_value("226")
        expect(p.locator("#dm_piston")).to_have_value("flat")
        p.select_option("#dm_piston","cone");p.click("#dm_apply")
        expect(p.locator("#iwProfileNote")).not_to_have_attribute("data-code","PROFILE_PISTON")
        expect(p.locator("#iwFigure small")).to_be_visible()
    with open_edition(engine,html,"en") as p:
        p.locator("#iwDraftFile").set_input_files(upload(sketch_draft))
        expect(p.locator("#iwProfileNote")).to_have_attribute("data-code","PROFILE_PISTON")
        expect(p.locator("#iwOmitProfile")).to_be_checked()
        expect(field(p,"diam")).to_have_value("226")
        p.click("#iwNext")
        saved,_=build_project(p)
        data=json.loads(saved)["params"]
        assert data["diam"]==226 and data["profile15"] is None and data.get("dims") is None
        assert data["profileSketchR10"]["piston"]=="flat" and data["profileSketchR10"]["curve"]=="0"
        (out/"flat-sketch-project-r10.json").write_bytes(saved)
        (out/"flat-sketch-draft-r10.json").write_bytes(sketch_draft)
    with open_edition(engine,html,"en") as p:
        p.click("#iwClose")
        p.locator("#file").set_input_files(upload(saved))
        assert json.loads(download(p))["params"]==data
        p.click('[data-menu="0"]');p.click('#menu20 [data-do="new"]');p.click("#iwProject")
        p.click("#iwNext");p.click('[data-kind="vented"]');p.click("#iwNext")
        expect(p.locator("#iwProfileNote")).to_have_attribute("data-code","PROFILE_PISTON")
        expect(p.locator("#iwOmitProfile")).to_be_checked()
        p.click("#iwAG")
        expect(p.locator("#dm_a")).to_have_value("226")
        expect(p.locator("#dm_piston")).to_have_value("flat")
    return dict(**result,flatShapeAG=True,flatAfterFlangeEdit=True,explicitCone=True,
                flatShapeInDraftAndProject=True,flatFromReopenedProject=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out",type=Path)
    parser.add_argument("--public",type=Path,help="Verified public Preview 12 Full HTML")
    parser.add_argument("--r9",type=Path,help="Engineering R9 Full HTML")
    parser.add_argument("--live",action="store_true",help="Also request and verify the actual published Full via HTTPS")
    parser.add_argument("--control",type=Path,help="Build the valid vented comparison fixture")
    parser.add_argument("--control-name",default="reference")
    parser.add_argument("--dist",type=Path,help="R10 directory containing the four standalone editions")
    parser.add_argument("--product",choices=["Full","Car","Home"],action="append")
    args=parser.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw, pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH")) as engine:
        if args.dist:
            for product in args.product or ["Full","Car","Home"]:
                path=args.dist/({"Full":FULL,"Car":"IRIS-Car.html","Home":"IRIS-Home.html"}[product])
                if product=="Full": outcome=full_case(engine,path,args.out,args.dist/"IRIS-Compact.html")
                elif product=="Car": outcome=guard_case(engine,path,args.out)
                else: outcome=home_case(engine,path,args.out)
                write_result(args.out,product+"-browser-r10",dict(build=sha(path.read_bytes()),chromium=engine.version,**outcome))
                print(product,"passed",outcome,flush=True)
        if args.public:
            reproduce(engine,args.public,"public12",args.out,args.live)
        if args.control:
            valid_control(engine,args.control,args.out,args.control_name)
        if args.r9:
            reproduce(engine,args.r9,"r9",args.out,False)


if __name__ == "__main__":
    main()
