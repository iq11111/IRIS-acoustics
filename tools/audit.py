"""Validate the public source set and print only paths when --list is used."""
import argparse
import base64
from collections import Counter
import json
import math
from pathlib import Path
import re
from build import ROOT, assemble, load_sources, digest


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def check_record(d):
    require(d.get("source") == "Синтетический пример", "Unreviewed catalog source")
    require(isinstance(d.get("name"), str) and d["name"].strip(), "Missing driver name")
    for k in ("fs", "vas", "qes", "qms", "re", "le", "sd", "pe", "xmax", "diam", "cut", "depth"):
        x = d.get(k)
        require(type(x) in (float, int) and math.isfinite(x) and x > 0, "Invalid " + k)
    require(d["cut"] < d["diam"], "Cutout outside frame")
    require(d["sd"] <= math.pi * (d["diam"]/20)**2, "Check Sd units")


# Exact, manually reviewed snapshot. Never source measurements from a live link during build.
CATALOG_SHA256 = "fa0d6cf84272911e37f8914af8f100695faa8b69043371d07a6aae1b587ebb60"
LIMITS = {"fs": (1, 2000), "qes": (.01, 100), "qms": (.01, 300),
          "qts": (.001, 100), "re": (.01, 500), "sd": (1, 10000),
          "vas": (.001, 10000), "le": (0, 100), "xmax": (0, 150), "pe": (0, 50000)}
REQUIRED = {"fs", "qes", "qms", "vas", "re", "sd"}


# Snapshot of individual numerical specifications. External documents stay on factory sites.
SPEC_HASH = "7a8847fb9e2981eac8a06f041067a31dc89018307db3adf5f5dcdff5982633dc"
SITES = {
    "JBL": ("https://support.jbl.com/on/demandware.static/",),
    "НОЭМА": ("https://noema.ru/wp-content/uploads/",),
    "SEAS": ("https://www.seas.no/images/", "https://seas.no/images/"),
    "Eminence": ("https://eminence.com/products/",),
}


def frozen(rows):
    return digest(json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))


def check_passports(rows):
    require(Counter(d["brand"] for d in rows) == {"JBL": 11, "НОЭМА": 21, "SEAS": 12, "Eminence": 20},
            "Unexpected manufacturer coverage")
    require(len({d["url"] for d in rows}) == 59, "Unexpected number of references")
    numbers = {**LIMITS, "rated21": (.1, 200), "dia": (1, 1300), "diam": (20, 1300),
               "cut": (1, 1300), "disp": (0, 600), "depth": (5, 1000),
               "qtsSpec": (.001, 100), "travelPP": (.01, 300), "longTerm": (1, 50000)}
    del numbers["qts"]
    text = {"name", "brand", "category", "source", "url", "note"}
    for d in rows:
        require(d["source"] == "Заводской паспорт" and d["name"].startswith(d["brand"]+" "), "Provenance")
        require(d["category"] in {"Сабвуфер", "НЧ", "Мидбас", "СЧ", "Широкополосный"}, "Type")
        require(d["url"].startswith(SITES[d["brand"]]) and ".." not in d["url"] and
                re.fullmatch(r"https://[A-Za-z0-9._%/-]+(?:#page=[1-9]\d*)?", d["url"]), "Reference")
        require((REQUIRED | {"qtsSpec", "rated21", "le", "xmax"}) <= set(d) <= set(numbers) | text,
                "Invalid datasheet schema")
        for key in text - {"url"}:
            value = d.get(key, "")
            require(isinstance(value, str) and len(value) < 200 and not re.search(r"[<>@\\]|https?:", value),
                    "Unexpected text in " + key)
        for key in set(numbers) & set(d):
            v, (lo, hi) = d[key], numbers[key]
            require(type(v) in (float, int) and math.isfinite(v) and lo <= v <= hi, "Invalid " + key)
        if "diam" in d:
            require(d["diam"] > d.get("cut", 0) and d["sd"] <= math.pi*(d["diam"]/20)**2, "Basket")
        if d["brand"] == "НОЭМА":
            require(round(math.pi*(d["dia"]/20)**2, 2) == d["sd"] and "pe" not in d, "Effective area")
        if d["brand"] == "SEAS":
            require(2*d["xmax"] == d["travelPP"] and d["longTerm"] > 0 and "pe" not in d, "IEC / travel")
        # Consistency check for published precision up to half a hundredth per Q.
        # It never replaces Qes or Qms. The model calculates Qts from these two.
        def qt(delta):
            a, b = d["qes"] + delta, d["qms"] + delta
            return a*b/(a+b)
        require(qt(-.005) - .005 <= d["qtsSpec"] <= qt(.005) + .005, "Review factory Qts")
    require(frozen(rows) == SPEC_HASH, "Review changed factory data and references")


def check_catalog(table):
    rows = json.loads(table)
    require(len(rows) == 137, "Unexpected number of records")
    require(len({r["name"].casefold() for r in rows}) == len(rows), "Duplicate driver or variant")
    check_passports(rows[73:])
    rows = rows[:73]
    check_record(rows[-1])
    complete = conflicts = 0
    for d in rows[:-1]:
        require(d["source"] == "Замеры IRIS", "Unreviewed source")
        require(set(d) <= set(LIMITS) | {"name", "source", "category", "notice", "derived22"},
                "Unapproved metadata")
        require(d["category"] in {"Сабвуфер", "Мидбас", "СЧ", "ВЧ", "Коаксиальные"}, "Type")
        for value in (d["name"], d.get("notice", "")):
            require(isinstance(value, str) and len(value) < 140 and
                    not re.search(r"[<>@/\\]|https?:", value.replace("T/S", "")), "Unexpected free text")
        require(d["name"].strip(), "Missing driver model")
        for k in set(d) & set(LIMITS):
            v = d[k]
            lo, hi = LIMITS[k]
            require(type(v) in (float, int) and math.isfinite(v) and lo <= v <= hi, "Invalid " + k)
        if REQUIRED <= set(d):
            complete += 1
            qt = d["qes"] * d["qms"] / (d["qes"] + d["qms"])
            if abs(d.get("qts", qt) - qt) > max(.0015, qt * .01):
                conflicts += 1
                require("Qts" in d.get("notice", ""), "Missing Qts warning")
            if "derived22" in d:
                require(d["derived22"] in ("qes", "qms") and
                        math.isclose(d["qts"], qt, abs_tol=.00001), "Invalid derived Q")
        else:
            require(d.get("notice"), "Missing partial data warning")
    require((complete, conflicts) == (69, 1), "Review catalog coverage")
    require(frozen(rows) == CATALOG_SHA256, "Review new snapshot and rights")


def public_files():
    spec, orders, files = load_sources()
    actual = {f.relative_to(ROOT).as_posix() for f in (ROOT / "src").rglob("*") if f.is_file()}
    require(actual == set(files), "Unlisted or missing module")
    require(not any(x.startswith("src/ocr/") for x in orders["standard"]), "OCR leak")
    for area in ("core", "geometry", "ui", "room", "catalog"):
        paths = lambda ed: [k for k in orders[ed] if k.startswith("src/" + area + "/")]
        require(set(paths("standard")) & set(paths("ocr")), "Empty shared area " + area)
        if area in ("core", "room", "geometry"):
            require(paths("standard") == paths("ocr"), "Divergent solvers " + area)
    selected = sorted(set(files) | {
        "README.md", "CONTRIBUTING.md", "LICENSE", ".gitignore", ".gitattributes",
        "package.json", "package-lock.json",
        "layout.json", "tools/build.py", "tools/audit.py", "tools/package.py",
        "docs/PREVIEW12.md", "docs/PREVIEW13.md", "docs/PREVIEW14.md", "docs/R3.md", "docs/R3-PC.md", "tools/r3/pack.py", "tools/chambers/front-cases.cjs",
        "tests/qw-front.cjs", "tests/qw-front-fixture.cjs", "tests/qw-front-reference.json",
        "tests/qw-front-pins.json", "tests/qw-front-p12.json", "tests/qw-front-browser.py",
        "tests/qw-front-transport.cjs",
        "docs/R2.md", "docs/R2-PC.md", "tools/r2/accept.cjs", "tools/r2/pack.py",
        "tests/r2-browser.py", "tests/r2-board.json", "tests/r2-variants.cjs", "tests/r2-transport.cjs",
        "docs/R1.md", "docs/R1-PC.md", "tools/r1/accept.cjs", "tools/r1/cases.cjs", "tools/r1/pack.py",
        "tests/r1-acceptance.json", "tests/r1-oracle.py", "tests/r1-pair.json", "tests/r1-spl-browser.py",
        "tests/r1-spl.cjs", "tests/r1-targets.json", "tests/r1-transport.cjs",
        "docs/Q1.md", "docs/Q1-PC.md", "tools/q1/accept.cjs", "tools/q1/pins.json",
        "tools/q1/webster-contract.cjs", "tools/q1/type-probes.cjs", "tools/q1/tsconfig.json",
        "tools/q1/pack.py", "tools/q1/builds.py", "tools/q1/history.py",
        "tests/q1-contract.cjs", "tests/q1_history.py", "tests/q1-selection.py",
        "docs/Q0.md", "tools/q0/jobs.cjs", "tools/q0/q0.cjs", "tools/q0/targets.json",
        "tools/q0/tests.cjs", "tools/q0/select-tests.py", "tools/q0/pack.py",
        "tools/q0/replay.py", "tools/q0/replay.json",
        "tests/vented-acceptance.json", "tests/ema-acceptance.json", "tests/ema.cjs", "tests/ema-cases.cjs", "tests/ema-browser.py", "tests/ema-independent.py",
        "docs/VENTED-ACCEPTANCE.md", "docs/CUTOFF.md", "docs/QW-MOUTH.md", "docs/PANELS.md",
        "tests/independence.cjs",
        "tests/duct.cjs", "tests/duct-acceptance.json", "tests/duct-fixtures.cjs",
        "tests/duct-transport.cjs", "tests/duct-oracle.cjs", "tests/duct-browser.py",
        "tools/duct/pack.py", "tools/duct/runner.cjs", "tools/duct/accept.cjs", "tools/duct/cases.cjs",
        "docs/DUCT-PC.md", "docs/STAGE3C.md",
        "contracts/chambers-si.schema.json", "docs/CHAMBERS-PC.md", "docs/STAGE3D.md",
        "examples/bp4.json", "examples/bp6-parallel.json", "examples/bp6-series.json", "examples/iso-sealed.json",
        "tools/chambers/pack.py", "tools/chambers/cases.cjs", "tools/chambers/accept.cjs",
        "tools/chambers/solve.cjs", "tools/chambers/replay.cjs",
        "tests/chambers.cjs", "tests/chamber-pins.json", "tests/chamber-fixtures.cjs", "tests/chamber-oracle.cjs",
        "tests/chamber-acceptance.json", "tests/chamber-transport.cjs", "tests/chamber-browser.py",
        "tests/chamber-geometry.py", "tests/chamber-schema.py",
        "contracts/taper-si.schema.json", "examples/taper-flow.json", "examples/horn-front.json", "examples/qw-smooth.json",
        "docs/STAGE3E3.md", "docs/ROGOZHIN-PC.md", "tools/chambers/rogozhin-cases.cjs",
        "tests/rogozhin.cjs", "tests/rogozhin-browser.py", "tests/rogozhin-transport.cjs",
        "tests/rog-taps-r48.py", "tests/rog-taps-r48.cjs",
        "tests/bend-r50.py", "tests/bend-r50.cjs", "tests/linear-r51.py", "tests/linear-r51.cjs",
        "tests/transport-history-r49.json", "tests/taper-packets-r49.json",
        "tests/rogozhin-fixture.cjs", "tests/rogozhin-acceptance.json",
        "docs/STAGE3E2.md", "docs/TAPER-PC.md", "tools/chambers/taper-cases.cjs", "tools/chambers/replay-taper.cjs",
        "tests/taper.cjs", "tests/taper-fixture.cjs", "tests/taper-pins.json", "tests/taper-oracle.cjs",
        "tools/chambers/taper-portable.cjs", "tests/taper-reference.json",
        "tests/taper-acceptance.json", "tests/taper-browser.py", "tests/taper-transport.cjs", "tests/taper-schema.py",
        "contracts/waveguide-si.schema.json", "examples/wave-flow.json", "examples/qw-drive.json",
        "docs/STAGE3E.md", "docs/WAVE-PC.md", "tools/chambers/wave-cases.cjs", "tools/chambers/replay-wave.cjs",
        "tests/wave.cjs", "tests/wave-fixture.cjs", "tests/wave-pins.json", "tests/wave-oracle.cjs",
        "tests/wave-acceptance.json", "tests/wave-browser.py", "tests/wave-transport.cjs", "tests/wave-schema.py",
        "tests/passive-acceptance.json", "tests/passive-pins.json", "examples/pr-single.json",
        "tools/chambers/replay-passive.cjs", "tools/chambers/passive-cases.cjs",
        "tests/passive-fixtures.cjs", "tests/passive-oracle.cjs", "tests/passive.cjs",
        "tests/passive-transport.cjs", "tests/passive-browser.py", "docs/PASSIVE-PC.md", "docs/STAGE3D2.md",
        "tests/panel-acceptance.json", "tests/plates.cjs", "tests/panel-geometry.cjs", "tests/panel-loads.cjs", "tests/panel-behavior.py", "tests/plates-ui.py",
        "tests/vented.cjs", "tests/cutoff.cjs", "tests/cutoff-ui.py", "tests/qw-mouth.py",
        "contracts/vented-si.schema.json", "contracts/ema-si.schema.json", "docs/STAGE3B.md", "examples/ema-four.json",
        "examples/vented.json",
        "contracts/editions.json",
        "tools/editions.py", "tools/products.py", "tools/compact-host.js", "tools/web.py", "tools/chooser.html",
        "tests/editions-ui.py", "tests/bundles.py",
        "contracts/module-project.schema.json",
        "tests/modules.cjs",
        "tests/modules-browser.py",
        "examples/legacy-3a.json",
        "docs/STAGE3A.md",
        "docs/MODULES-3A.md", "docs/EDITIONS.md",
        "docs/REFERENCE-3A.md",
        "tests/stage2_browser.py", "tests/sealed-browser.py", "tests/shaped-depth.py", "tests/hardware-order.cjs",
        "tests/sealed.cjs", "tests/sealed-architecture.cjs", "tests/sealed-oracle.cjs", "tests/sealed-acceptance.json",
        "docs/SEALED-ACCEPTANCE.md", "docs/SEALED.md", "docs/SEALED-REFERENCES.md",
        "contracts/sealed-si.schema.json", "examples/sealed.json", "examples/solve.cjs",
        "tests/browser.py", "tests/physics.cjs", "tests/builder.py", "tests/vas-import.py", "tests/catalog.py",
        "tests/shapes.cjs", "tests/shape-ui.py", "tests/platforms.cjs", "tests/pad-ui.py",
        "tests/segments.cjs", "tests/segments-ui.py", "tests/fill-ui.py",
        "tests/early-review.py", "tests/late-review.py", "tests/bp-review.py", "tests/step.cjs", "tests/delay.cjs", "tests/step-ui.py", "tests/language.py",
        "tests/yt-auto.py",
        "tests/yt-camera.py",
        "tests/yt-excursion.py",
        "tests/yt-lt.py",
        "tests/yt-reference.py",
        "tests/yt-signal.py",
        "tests/yt-slot.py",
        "tests/elbow.py",
        "docs/FILTERS-R11.md", "tests/filter-r11.cjs", "tests/filter-browser-r11.py",
        "tests/wedge-r12.cjs", "tests/wedge-r12.py",
        "tests/edges-r20.cjs", "tests/edges-r20.py",
        "tests/qw-panel-r21.cjs", "tests/qw-panel-r21.py",
        "tests/qw-section-r22.cjs", "tests/qw-section-r22.py",
        "tests/qw-mirror-r23.cjs", "tests/qw-mirror-r23.py",
        "tests/qw-vertical-r24.cjs", "tests/qw-vertical-r24.py",
        "tests/box-turn-r25.cjs", "tests/box-turn-r25.py", "tests/box-turn-r25.json",
        "tests/locale-r28.cjs", "tests/locale-r28.py",
        "tests/panel-shell-r29.cjs", "tests/panel-shell-r29.py", "tests/panel-shell-r29.json",
        "tests/panel-faces-r32.cjs", "tests/panel-faces-r32.py",
        "tests/panel-sheets-r33.cjs", "tests/panel-sheets-r33.py",
        "tests/drawing-drag-r34.py", "tests/driver-guides-r35.py", "tests/driver-guides-r35.cjs",
        "tests/driver-row-r37.py", "tests/driver-row-r37.cjs",
        "tests/pipe-guides-r38.py", "tests/pipe-guides-r38.cjs",
        "tests/rib-guides-r39.py", "tests/rib-guides-r39.cjs",
        "tests/motion-r40.py",
        "tests/bp-slot-r41.cjs", "tests/bp-slot-r41.py",
        "tests/bp-parallel-r42.cjs", "tests/bp-parallel-r42.py", "tests/pair-side-r43.py", "tests/pair-side-r43.cjs",
        "tests/pair-fi-r46.py", "tests/pair-fi-r46.cjs", "tests/pair-fi-oracle-r46.py",
        "tests/tandem-r47.py", "tests/tandem-r47.cjs", "tests/tandem-oracle-r47.py",
        "tests/pair-wedge-r45.cjs", "tests/pair-wedge-r45.py", "tests/pair-wedge-oracle-r45.py",
        "tests/pair-vent-r44.cjs", "tests/pair-vent-r44.py", "tests/pair-vent-oracle-r44.py",
        "tests/driver-spacing-r36.py", "tests/driver-spacing-r36.cjs",
        "tests/vented-panels-r31.cjs", "tests/vented-panels-r31.py",
        "tests/panel-response-r30.cjs", "tests/panel-response-r30.py",
        "tests/array-turn-r27.cjs", "tests/array-turn-r27.json", "tests/array-turn-r27.py",
        "tests/qw-path-r26.cjs", "tests/qw-path-r26.py",
        "tests/multi-r13.py", "tests/multi-r13.cjs",
        "tests/rear-r19.cjs", "tests/rear-r19.py", "tests/rear-r18.cjs", "tests/rear-r18.py", "tests/slot-r17.cjs", "tests/slot-r17.py", "tests/diameter-r16.py", "tests/flare-r15.py", "tests/flare-r15.cjs", "tests/clearance-r14.py", "tests/clearance-r14.cjs",
        "docs/PROFILE-R10.md", "tests/profile-sketch-r10.cjs", "tests/profile-diagnostics-r10.cjs", "tests/profile-browser-r10.py", "tests/profile-editor-r10.py",
        "tests/author-support-r9.py", "tests/author-support-r9.cjs", "tests/author-support-controls.json",
        "docs/WIZARD-R8.md", "tests/wizard-roundtrip-r8.py", "tests/wave-menu-r52.py", "tests/wizard-quality-browser.py", "tests/wizard-quality-r8.cjs", "tests/r8-draft.cjs",
        "docs/R7-CONTROLS.md", "docs/TRANSITIONS.md", "tests/mount-transfer-r7.cjs", "tests/transition-controls.py", "tests/transition-browser.py",
        "tests/tube-restore.cjs", "tests/tube-restore.py", "tests/tube-restore.json",
        "tests/slot-section.cjs", "tests/slot-section.py", "tests/slot-section.json", "docs/SLOT-SECTION.md",
        "tests/elbow-sheets.py",
        "tests/journal.py",
        "tests/elbow-ribs.py",
        "tests/analysis-lock.py",
        "tests/oval-port.py",
        "tests/curved-mount.py",
        "tests/facet-ui.py",
        "tests/shapes-preview.py",
        "tests/toolbar.py", "tests/snapshot.py", "tests/isobaric.py", "tests/contour.cjs", "tests/driver-look.py", "tests/driver-bank.py", "tests/port-flare.py", "tests/lab-routing.py", "tests/driver-walls.py", "tests/port-gap-ui.py", "tests/qw-driver.py", "tests/driver-shape.py", "tests/ui-ink.py",
        "tests/nosov.py", "tests/nosov.cjs",
        "docs/NOSOV.md",
        "docs/DRIVERS.md",
        "docs/PORT-ENDS.md",
        "docs/FEEDBACK.md",
        "docs/ELBOW.md",
        ".github/ISSUE_TEMPLATE/bug.md", ".github/ISSUE_TEMPLATE/feature.md",
        ".github/ISSUE_TEMPLATE/measurement.md", ".github/PULL_REQUEST_TEMPLATE.md",
        ".github/workflows/preview.yml",
        *("docs/" + name + ".md" for name in
          ("ARCHITECTURE", "BUILD", "MEASUREMENTS", "MODELS", "PRIORITIES", "ROADMAP",
           "RIGHTS", "VALIDATION", "REVIEW"))
    })
    blocked = re.compile(
        r"(?i)(?:[a-z]:\\(?:users|windows)\\|(?<![\w.])/(?:home|workspace|mnt/data|users|tmp)/|"
        r"[\w.+-]+@[\w-]+\.[\w-]+|gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{25,}|"
        r"-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[A-Z0-9]{16}|[a-z0-9+/]{140,}|"
        r"data:image/(?:png|jpeg);base64,[A-Za-z0-9+/]{16,})")
    for name in selected:
        p = ROOT / name
        require(not p.is_symlink() and p.resolve() == p, "Link in " + name)
        text = p.read_text(encoding="utf8")
        # Allow only the reviewed, metadata-free Wavecraft emblem, exactly once.
        # All other files and the surrounding HTML get the complete scan.
        if name == "src/ui/shell.02.inc.html":
            urls = re.findall(r'data:image/png;base64,([A-Za-z0-9+/]+=*)', text)
            require(len(urls) == 1, "Expected one IRIS emblem")
            png = base64.b64decode(urls[0], validate=True)
            require(digest(png) == "4ade76fb06646c033710b3d814cfa51098d70bb57bb491a791639909a46ff777",
                    "Unexpected brand image")
            text = text.replace("data:image/png;base64,"+urls[0], "", 1)
        require("\x00" not in text and not blocked.search(text), "Review sensitive content in " + name)
    require(digest((ROOT / "LICENSE").read_bytes()) ==
            "0d96a4ff68ad6d4b6f1f30f713b18d5184912ba8dd389f86aa7710db079abcb0", "License changed")
    table = (ROOT / "docs/PRIORITIES.md").read_text(encoding="utf8")
    issues = re.findall(r"^\| IR-(\d+) \| [^|]+ \| [^|]+ \| (P[012]) \|", table, re.M)
    require(sorted(int(x) for x, _ in issues) == list(range(1, 130)), "Incomplete ID list")
    require(Counter(k for _, k in issues) == {"P0":61, "P1":57, "P2":11}, "Review priority changes")
    review = (ROOT / "docs/REVIEW.md").read_text(encoding="utf8")
    review_ids = re.findall(r"^\| IR-(\d+) \|", review, re.M)
    require(list(map(int, review_ids)) == list(range(1,130)), "Incomplete review")
    html = next(iter(assemble().values())).decode()
    require(html.count("<script>const catalog = ") == 1 and "const extra24=[];" in html,
            "Check new catalog data rights")
    check_catalog(html.split("<script>const catalog = ",1)[1].split(";</script>",1)[0])
    return selected


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list", action="store_true")
    names = public_files()
    print("\n".join(names) if parser.parse_args().list else f"OK: {len(names)} reviewed paths, 129 IDs")
