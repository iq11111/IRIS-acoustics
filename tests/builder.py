"""Build contracts, without proprietary input files."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from audit import check_record, public_files, check_catalog
from build import VERSION, BUILD, NAMES, assemble, load_sources


class Preview(unittest.TestCase):
    def test_rebuild(self):
        a, b = assemble(), assemble()
        self.assertEqual(a, b)
        self.assertEqual(list(a), [NAMES[0]])
        self.assertNotIn(b"localOcr29", a[NAMES[0]])
        self.assertIn(b"function simulate(p)", a[NAMES[0]])

    def test_public_version(self):
        html = assemble()[NAMES[0]].decode()
        tag = f"{VERSION} Preview №{BUILD}"
        self.assertIn(f"<title>IRIS Wavecraft · {tag} ·", html)
        self.assertIn(f"By МИХАЛЫЧ <i>{tag}</i>", html)
        self.assertIn(f"<small>IRIS {tag}</small>", html)
        self.assertIn(f"IRIS {VERSION}'", html)
        self.assertNotIn("@IRIS_", html)
        self.assertNotIn("29.1 Preview", html)
        # The reader must cover the existing schema and extended mounts.
        # The browser tests exercise actual save/open and a future schema.
        contract = html.split("const Format20=", 1)[1].split("const storage=", 1)[0]
        self.assertIn("key='iris.box-project', revision=1", contract)
        self.assertIn("schemaVersion:", contract)
        self.assertIn("version:29,params", contract)
        self.assertIn("from>3", contract)
        self.assertIn("schemaVersion:Drivers29.distributed(params)||params.flare29||params.ports20?.some(t=>t.flare29)?3:extended?2:revision", contract)
        # R2 checks the validated project for a second, conflicting active
        # setup before returning it. Require that the checked value survives.
        migration = contract.split("function migrate(data){", 1)[1]
        self.assertEqual(migration.count("validate(q)"), 1)
        self.assertRegex(migration, r"const result=validate\(q\);\s*const w=result\.workspaceR2;\s*"
                                    r"if\(w&&\(VariantsR2\.stored\(result,VariantsR2\.kind\(result\)\)"
                                    r"[^\n]+throw Error\([^\n]+\s*return result\s*\}")

    def test_worker_reuse(self):
        _, orders, files = load_sources()
        for marker in (b"const CoilFit=", b"const TsBench=", b"function simulateLine(p,g)", b"const Floor14="):
            found = [k for k, v in files.items() if marker in v]
            self.assertEqual(len(found), 1, marker)
            self.assertGreaterEqual(orders["standard"].count(found[0]), 2)

    def test_local_catalog_keeps_current_project_reader(self):
        # No private input. Substitute marked lines for the two catalogue
        # slots. The separate tamper test exercises the file check.
        from unittest.mock import patch
        from build import LOCAL_CATALOG
        spec, _, files = load_sources()
        parts = spec["compatibility"]
        self.assertEqual(len(LOCAL_CATALOG), 2)
        lines = {0: {}, 1: {}}
        for path in LOCAL_CATALOG:
            i, start, stop = parts[path]
            self.assertEqual(start, stop)
            lines[i][start] = ("// LOCAL " + path + "\n").encode()
        i, start, stop = spec["engine"]
        lines[i][start] = b"const localOcr29=null;\n"
        def fixture(path, i):
            end = max([spec["engine"][2]] + [e for _, _, e in parts.values()])
            return b"".join(lines[i].get(n, b"\n") for n in range(1, end+1))
        with patch("build.checked", side_effect=fixture):
            outputs = assemble(local_dir=Path("fixtures"))
        self.assertEqual(len(outputs), 2)
        for product in outputs.values():
            self.assertIn(files["src/ui/application.03.inc.js"], product)
            self.assertIn(f"Preview №{BUILD}".encode(), product)
            for name in LOCAL_CATALOG:
                self.assertIn(("// LOCAL " + name).encode(), product)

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

    def test_catalog_locked(self):
        table = assemble()[NAMES[0]].decode().split("<script>const catalog = ",1)[1].split(";</script>",1)[0]
        check_catalog(table)
        for before, after in (("Замеры IRIS", "Unknown"), ("Alpine", "Other"),
                              ("https://support.jbl.com/", "https://other.invalid/"),
                              ('"qtsSpec":', '"qts":'), ('"travelPP":12,', '"travelPP":11,'),
                              ('"brand":"SEAS"', '"brand":"НОЭМА"'),
                              ('"category":', '"extra":1,"category":')):
            with self.assertRaises(ValueError):
                check_catalog(table.replace(before, after, 1))

    def test_public_files(self):
        for path in public_files():
            self.assertNotIn(path.split("/")[0], {"private", "dist"})


if __name__ == "__main__":
    unittest.main()
