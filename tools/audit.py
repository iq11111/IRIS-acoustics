"""Validate the public source set and print only paths when --list is used."""
import argparse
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
        "docs/MCP.md", "docs/MCP-ROADMAP.md", "tools/mcp/package.json", "tools/mcp/package-lock.json",
        "tools/mcp/server.js", "tools/mcp/engine.js", "tools/mcp/model.js", "tools/mcp/test.js",
        "tools/mcp/tools.js", "tools/mcp/editor.js", "tools/mcp/calculations.js",
        "tools/mcp/exports.js", "tools/mcp/integration.test.js",
        "tools/mcp/methods.test.js",
        "tools/mcp/workshop.js", "tools/mcp/workshop.test.js",
        "tools/mcp/validation.js", "tools/mcp/validation.test.js",
        "tools/mcp/brief.js", "tools/mcp/brief.test.js",
        "tools/mcp/optimize.js", "tools/mcp/optimize.test.js",
        "tools/mcp/kit.js", "tools/mcp/kit.test.js",
        "tools/mcp/baseline-1.6.json", "tools/mcp/lab.js",
        "tools/mcp/capabilities.js", "tools/mcp/capabilities.test.js",
        "tools/mcp/external.js", "tools/mcp/external.test.js",
        "layout.json", "tools/build.py", "tools/audit.py", "tools/package.py",
        "tests/browser.py", "tests/physics.cjs", "tests/builder.py", "tests/catalog.py",
        ".github/ISSUE_TEMPLATE/bug.md", ".github/ISSUE_TEMPLATE/feature.md",
        ".github/ISSUE_TEMPLATE/measurement.md", ".github/PULL_REQUEST_TEMPLATE.md",
        ".github/workflows/preview.yml",
        *("docs/" + name + ".md" for name in
          ("ARCHITECTURE", "BUILD", "MEASUREMENTS", "MODELS", "PRIORITIES", "ROADMAP",
           "RIGHTS", "VALIDATION"))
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
        require("\x00" not in text and not blocked.search(text), "Review sensitive content in " + name)
    require(digest((ROOT / "LICENSE").read_bytes()) ==
            "0d96a4ff68ad6d4b6f1f30f713b18d5184912ba8dd389f86aa7710db079abcb0", "License changed")
    table = (ROOT / "docs/PRIORITIES.md").read_text(encoding="utf8")
    issues = re.findall(r"^\| IR-(\d+) \| [^|]+ \| [^|]+ \| (P[012]) \|", table, re.M)
    require(sorted(int(x) for x, _ in issues) == list(range(1, 123)), "Incomplete ID list")
    require(Counter(k for _, k in issues) == {"P0":59, "P1":55, "P2":8}, "Review priority changes")
    html = next(iter(assemble().values())).decode()
    records = json.loads(html.split("<script>const catalog = ",1)[1].split(";</script>",1)[0])
    require(len(records) == 1 and "const extra24=[];" in html, "Check new catalog data rights")
    check_record(records[0])
    return selected


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list", action="store_true")
    names = public_files()
    print("\n".join(names) if parser.parse_args().list else f"OK: {len(names)} reviewed paths, 122 IDs")
