"""Build the four public, offline products and their static bilingual chooser."""
import argparse
import json
import os
from pathlib import Path
import re
import tempfile

import build
import editions
import products
from audit import public_files
from package import archive

ROOT = build.ROOT
OUT = ROOT / "dist" / "site"
VERSION = f"{build.VERSION} Preview №{build.BUILD}"
BRANCH = f"{build.VERSION}-{build.BUILD}"
TAG = f"{build.VERSION}-preview.{build.BUILD}"
USER = ("Car", "Home", "Compact", "Full")


def actions(item):
    name = item["file"]
    count = item["bytes"]
    unit, exp = ("KB", 3) if count < 1_000_000 else ("MB", 6)
    # Exact decimal MB/KB, no assumptions about transfer compression.
    size = f"{count / (10**exp):.{exp}f}".rstrip("0").rstrip(".")
    ru = f"{count:,}".replace(",", "\u202f")
    return f'''<div class="file" data-bytes="{count}">
     <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h8l5 5v15H5V2zM14 2v6h5M10 12l-2 2 2 2m4-4 2 2-2 2"/></svg>
     <span lang="ru" title="{ru} байт">{size.replace(".", ",")} {unit}</span><span lang="en" title="{count:,} bytes">{size} {unit}</span>
     <span class="bytes">· {VERSION}</span>
    </div>
    <div class="actions">
     <a class="open" href="./{name}"><span lang="ru">Открыть</span><span lang="en">Open</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
     </a>
     <a class="download" href="./{name}" download="{name}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>
      <span lang="ru">Скачать</span><span lang="en">Download</span>
     </a>
    </div>'''


def launcher(manifest):
    brand = (ROOT / "src/ui/shell.02.inc.html").read_text(encoding="utf-8")
    image, = re.findall(r'<img[^>]+>', brand)
    wordmark, = re.findall(r'<svg .*?</svg>', brand, re.S)
    wordmark = re.sub(r'<style>.*?</style>', '', wordmark, flags=re.S)
    page = (ROOT / "tools/chooser.html").read_text(encoding="utf-8")
    page = page.replace('@LOCALES@', ''.join(products.locale_files().values()))
    for key, value in {"VERSION": VERSION, "BRANCH": BRANCH, "TAG": TAG,
                       "FULLFILE": manifest["Full"]["file"], "LOGO": image,
                       "WORDMARK": wordmark}.items():
        page = page.replace("@" + key + "@", value)
    for product in USER:
        page = page.replace("@" + product.upper() + "@", actions(manifest[product]))
    if re.search(r"@[A-Z_]+@", page):
        raise ValueError("Unresolved template slot")
    return page.encode()


def assemble():
    allow = set(public_files())
    spec, orders, files = build.load_sources()
    output, manifest = {}, {}
    profiles = editions.profiles()
    for product in USER:
        name = products.FILES[product].replace('@IRIS_VERSION@', build.VERSION)
        if product == "Compact":
            modules = profiles["Compact"]
            html, plan = editions.small(product, modules, public=True)
            features = []
        else:
            features = sorted(products.FEATURES[product])
            plan = products.sources(orders["standard"], product)
            modules = profiles["Full"] if "room" in features else profiles["Compact"]
            html = build.assemble(product=product)[name]
        if (not set(plan) <= allow or b'@IRIS_' in html or b'/*@iris:' in html or
                b'const localOcr29=' in html or VERSION.encode() not in html):
            raise ValueError('Unexpected dependency, version or template: '+name)
        if not all(('src/'+editions.ENTRY[k][0]) in plan for k in modules):
            raise ValueError("Incomplete roots: " + name)
        for key in ("src/core/sealed.cjs", "src/core/vented.cjs", "src/core/network.cjs"):
            if html.count(files[key]) != (1 if product == "Compact" else 2):
                raise ValueError("Missing or duplicated shared core " + key)
        linked = product != "Compact"
        for module in ("ema", "ema-graph", "ema-flow", "ema-project"):
            src = files["src/core/" + module + ".cjs"]
            if html.count(src) != (2 if linked else 0):
                raise ValueError("Incorrect network dependency " + module)
        if html.count(files["src/modules/box-ema.cjs"]) != int(linked):
            raise ValueError("Incorrect network descriptor count")
        output[name] = html
        manifest[product] = dict(file=name, bytes=len(html), sha256=build.digest(html),
                                 features=features, modules=modules+(["box.ema"] if linked else []),
                                 modelStage="3B" if linked else "3A",
                                 sharedChamberMaxDrivers=10 if linked else 1,
                                 comparisonPins=3 if linked else 0,
                                 workspaceR2=1 if linked else None,
                                 experimentalEditorPaths=(["ducts-3C", "BP4", "BP6-parallel", "PR-single",
                                    "QW", "Webster-horn", "Rogozhin-single"] if linked else []))
    page = launcher(manifest)
    output["index.html"] = page
    meta = dict(schema="iris.products/1", preview=VERSION, source="preview/"+BRANCH,
                channel="preview", published=True, tagRole="release",
                tag="v"+TAG, chooserSHA256=build.digest(page), products=manifest)
    output["products.json"] = (json.dumps(meta, indent=2, ensure_ascii=False)+"\n").encode()
    output["LICENSE.txt"] = (ROOT/"LICENSE").read_bytes()
    output["IRIS-source.zip"] = archive(allow)
    output[".nojekyll"] = b""
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    output = assemble()
    if OUT.resolve() != OUT:
        raise ValueError("Output directory links not allowed")
    for name, content in output.items():
        file = OUT / name
        if file.is_symlink():
            raise ValueError("Output link " + name)
        if args.check:
            if file.read_bytes() != content:
                raise ValueError("Stale " + name)
        else:
            OUT.mkdir(exist_ok=True, parents=True)
            with tempfile.NamedTemporaryFile(dir=OUT, delete=False) as tmp:
                tmp.write(content)
            os.replace(tmp.name, file)
        print(build.digest(content), len(content), name)


if __name__ == "__main__":
    main()
