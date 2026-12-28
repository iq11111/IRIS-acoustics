"""Archive only reviewed public sources. No generated builds or private inputs."""
from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from audit import public_files
from build import ROOT, VERSION, digest


def archive(names):
    buf = BytesIO()
    with ZipFile(buf, "w") as z:
        for name in sorted(names):
            info = ZipInfo(f"IRIS-{VERSION}-preview/" + name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, (ROOT/name).read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    return buf.getvalue()


if __name__ == "__main__":
    names = public_files()
    target = ROOT / "dist" / f"IRIS-{VERSION}-preview-source.zip"
    if target.resolve() != target:
        raise ValueError("Linked destination")
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(archive(names))
    print(digest(target.read_bytes()), target.name, len(names))
