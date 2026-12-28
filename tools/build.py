"""Assemble IRIS with Python 3.10+ stdlib. No downloads, no code execution."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
import tempfile

ROOT = Path(__file__).resolve().parents[1]
BASELINE = ("IRIS-29.1.html", "IRIS-29.1-OCR.html")
PREVIEW = json.loads((ROOT / "layout.json").read_text(encoding="utf-8"))["preview"]
VERSION, BUILD = PREVIEW["release"], PREVIEW["build"]
if not re.fullmatch(r"[0-9]+\.[0-9]+", VERSION) or type(BUILD) is not int or BUILD < 1:
    raise ValueError("Invalid preview version")
NAMES = (f"IRIS-{VERSION}.html", f"IRIS-{VERSION}-OCR.html")
# The catalogue is data. Taking the entire historical UI and defaults
# along with it would silently remove newer optional JSON fields.
LOCAL_CATALOG = {"src/catalog/records.01.inc.js", "src/catalog/extra.01.inc.js"}
EXPECTED = (
    "ab172d5f8cb35d312269e5cad84d74371b50f36dd9e9967b4594fd7b8c2ce61f",
    "0fafbfc53166e17a2397ea1dcb60013221ded52ff3f4712bc731c1e2623117fa",
)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def checked(path, index):
    data = path.read_bytes()
    if digest(data) != EXPECTED[index]:
        raise ValueError("Wrong IRIS 29.1 baseline: " + BASELINE[index])
    return data


def load_sources(product=None):
    spec = json.loads((ROOT / "layout.json").read_text(encoding="utf-8"))
    if spec["version"] != 1:
        raise ValueError("Unknown source layout")
    orders = {}
    for edition in ("standard", "ocr"):
        orders[edition] = [
            path for item in spec["order"]
            for path in ([item] if isinstance(item, str) else item[edition])
        ]
    if "@ocr-engine" in orders["standard"] or orders["ocr"].count("@ocr-engine") != 1:
        raise ValueError("Misplaced OCR dependency")
    paths = set(orders["ocr"] + orders["standard"]) - {"@ocr-engine"}
    if not (set(spec["compatibility"]) | set(spec["originalOnly"])) <= paths:
        raise ValueError("Unknown compatibility slot")
    if product is not None:
        from products import sources
        paths = set(sources(orders["standard"], product))
    files = {}
    for name in sorted(paths):
        p = ROOT / name
        if not p.resolve().is_relative_to(ROOT / "src") or p.is_symlink():
            raise ValueError("Invalid source path")
        files[name] = p.read_bytes()
        files[name].decode("utf-8")
    return spec, orders, files


def assemble(baseline=None, ocr_from=None, local_dir=None, *, product="Full"):
    from products import sources, render, FILES
    if product == "Compact" and not any((baseline, ocr_from, local_dir)):
        from editions import profiles, small
        html, _ = small(product, profiles()[product], public=True)
        return {FILES[product]: html}
    if product not in ("Full", "Car", "Home") or (product != "Full" and any((baseline, ocr_from, local_dir))):
        raise ValueError("Unsupported desktop product or resource mode")
    spec, orders, files = load_sources(None if product == "Full" else product)
    if sum(p is not None for p in (baseline, ocr_from, local_dir)) > 1:
        raise ValueError("Choose only one resource mode")
    resource_dir = baseline or local_dir
    lines = {}
    if resource_dir:
        for i, name in enumerate(BASELINE):
            lines[i] = checked(resource_dir / name, i).splitlines(keepends=True)
    elif ocr_from:
        lines[1] = checked(ocr_from, 1).splitlines(keepends=True)

    def segment(location):
        i, first, last = location
        if not 1 <= first <= last <= len(lines[i]):
            raise ValueError("Invalid baseline interval")
        return b"".join(lines[i][first - 1:last])

    if resource_dir:
        if not LOCAL_CATALOG.issubset(spec["compatibility"]):
            raise ValueError("Missing catalogue segment")
        for path, location in spec["compatibility"].items():
            if baseline or path in LOCAL_CATALOG:
                files[path] = segment(location)
    if baseline:
        # These modules were added after the byte-exact historical build.
        for path in spec.get("previewOnly", []):
            files[path] = b""
        for path, location in spec["originalOnly"].items():
            files[path] = segment(location)
    if lines:
        files["@ocr-engine"] = segment(spec["engine"])
    # Do not rewrite numerical data, project schema identifiers or user content.
    # Historical assembly keeps its own labels and verified filenames.
    for path in files:
        if path == "@ocr-engine":
            continue
        version = b"29.1" if baseline else VERSION.encode("ascii")
        files[path] = (files[path].replace(b"@IRIS_VERSION@", version)
                       .replace(b"@IRIS_BUILD@", str(BUILD).encode("ascii"))
                       .replace(b"@IRIS_NEW_CREATOR@", b"" if baseline else b",'IRIS " + version + b"'"))
        if not baseline:
            files[path] = render(path, files[path], product, version)
    built = {}
    for i, edition in enumerate(orders):
        if i == 1 and not lines:
            continue
        plan = orders[edition] if baseline else sources(orders[edition], product)
        data = b"".join(files[k] for k in plan)
        if (b"const localOcr29=" in data) != bool(i):
            raise ValueError("Unexpected OCR payload")
        if baseline and digest(data) != EXPECTED[i]:
            raise ValueError("Not byte-identical to baseline: " + BASELINE[i])
        name = (BASELINE if baseline else NAMES)[i]
        if product != "Full":
            name = FILES[product]
        built[name] = data
    return built


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ocr-from", type=Path, help="Local 29.1 OCR HTML, verified by SHA-256")
    mode.add_argument("--baseline-dir", type=Path, help="Reproduce both original files and check SHA-256")
    mode.add_argument("--local-dir", type=Path, help="Local 29.1 resources with the current wizard, private output")
    parser.add_argument("--check", action="store_true", help="Compare against existing outputs, write nothing")
    parser.add_argument("--product", choices=["Full", "Car", "Home", "Compact"], default="Full",
                        help="Build only this product from its declared sources")
    args = parser.parse_args()
    target = ROOT / ("private/verified" if args.baseline_dir else "private/current" if args.local_dir else "dist")
    built = assemble(args.baseline_dir, args.ocr_from, args.local_dir, product=args.product)
    if target.resolve() != target:
        parser.error("Output directory must not be a symlink")
    if any(d and target == d.resolve() for d in (args.baseline_dir, args.local_dir)):
        parser.error("Input and output folders must differ")
    for name, data in built.items():
        path = target / name
        if path.is_symlink() or (args.ocr_from and path.resolve() == args.ocr_from.resolve()):
            parser.error("Refusing to overwrite a linked or input file")
        if args.check:
            if not path.is_file() or path.read_bytes() != data:
                raise SystemExit("Missing or stale build: " + name)
        else:
            target.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=target, delete=False) as out:
                out.write(data)
            os.replace(out.name, path)
        print(digest(data), path.relative_to(ROOT).as_posix())


if __name__ == "__main__":
    main()
