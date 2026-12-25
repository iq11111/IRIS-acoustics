"""Assemble IRIS with Python 3.10+ stdlib. No downloads, no code execution."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import tempfile

ROOT = Path(__file__).resolve().parents[1]
NAMES = ("IRIS-29.1.html", "IRIS-29.1-OCR.html")
EXPECTED = (
    "ab172d5f8cb35d312269e5cad84d74371b50f36dd9e9967b4594fd7b8c2ce61f",
    "0fafbfc53166e17a2397ea1dcb60013221ded52ff3f4712bc731c1e2623117fa",
)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def checked(path, index):
    data = path.read_bytes()
    if digest(data) != EXPECTED[index]:
        raise ValueError("Wrong IRIS 29.1 baseline: " + NAMES[index])
    return data


def load_sources():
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
    if not set(spec["compatibility"]) <= paths:
        raise ValueError("Unknown compatibility slot")
    files = {}
    for name in sorted(paths):
        p = ROOT / name
        if not p.resolve().is_relative_to(ROOT / "src") or p.is_symlink():
            raise ValueError("Invalid source path")
        files[name] = p.read_bytes()
        files[name].decode("utf-8")
    return spec, orders, files


def assemble(baseline=None, ocr_from=None):
    spec, orders, files = load_sources()
    lines = {}
    if baseline:
        for i, name in enumerate(NAMES):
            lines[i] = checked(baseline / name, i).splitlines(keepends=True)
    elif ocr_from:
        lines[1] = checked(ocr_from, 1).splitlines(keepends=True)

    def segment(location):
        i, first, last = location
        if not 1 <= first <= last <= len(lines[i]):
            raise ValueError("Invalid baseline interval")
        return b"".join(lines[i][first - 1:last])

    if baseline:
        for path, location in spec["compatibility"].items():
            files[path] = segment(location)
    if lines:
        files["@ocr-engine"] = segment(spec["engine"])
    built = {}
    for i, edition in enumerate(orders):
        if i == 1 and not lines:
            continue
        data = b"".join(files[k] for k in orders[edition])
        if (b"const localOcr29=" in data) != bool(i):
            raise ValueError("Unexpected OCR payload")
        if baseline and digest(data) != EXPECTED[i]:
            raise ValueError("Not byte-identical to baseline: " + NAMES[i])
        built[NAMES[i]] = data
    return built


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ocr-from", type=Path, help="Local 29.1 OCR HTML, verified by SHA-256")
    mode.add_argument("--baseline-dir", type=Path, help="Reproduce both original files and check SHA-256")
    parser.add_argument("--check", action="store_true", help="Compare against existing outputs, write nothing")
    args = parser.parse_args()
    target = ROOT / ("private/verified" if args.baseline_dir else "dist")
    built = assemble(args.baseline_dir, args.ocr_from)
    if target.resolve() != target:
        parser.error("Output directory must not be a symlink")
    if args.baseline_dir and target == args.baseline_dir.resolve():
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
