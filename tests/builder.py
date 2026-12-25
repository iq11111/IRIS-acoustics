"""Build contracts, without proprietary input files."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from audit import check_record, public_files
from build import NAMES, assemble, load_sources


class Preview(unittest.TestCase):
    def test_rebuild(self):
        a, b = assemble(), assemble()
        self.assertEqual(a, b)
        self.assertEqual(list(a), [NAMES[0]])
        self.assertNotIn(b"localOcr29", a[NAMES[0]])
        self.assertIn(b"function simulate(p)", a[NAMES[0]])

    def test_worker_reuse(self):
        _, orders, files = load_sources()
        for marker in (b"const CoilFit=", b"const TsBench=", b"function simulateLine(p,g)", b"const Floor14="):
            found = [k for k, v in files.items() if marker in v]
            self.assertEqual(len(found), 1, marker)
            self.assertGreaterEqual(orders["standard"].count(found[0]), 2)

    def test_ocr_tamper(self):
        with TemporaryDirectory() as directory:
            bad = Path(directory) / NAMES[1]
            bad.write_bytes(b"This is not the 29.1 OCR kit.")
            with self.assertRaisesRegex(ValueError, "Wrong IRIS"):
                assemble(ocr_from=bad)

    def test_inputs(self):
        for value in (0, -1, True, "38", float("nan")):
            with self.assertRaisesRegex(ValueError, "Invalid vas"):
                check_record(dict(name="Demo", source="Синтетический пример", fs=36, vas=value))

    def test_public_files(self):
        for path in public_files():
            self.assertNotIn(path.split("/")[0], {"private", "dist"})


if __name__ == "__main__":
    unittest.main()
