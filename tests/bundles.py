"""Public products. Verify source closure *and* built bytes in clean directories."""
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'tools'))
import build
import editions
import products
from audit import public_files, check_catalog

if not __debug__:
    raise SystemExit("Tests require assertions")
SITE = ROOT / 'dist' / 'site'
META = json.loads((SITE/'products.json').read_bytes())
ROOM = ('const Room9=', 'const RoomWave14=', 'const RoomPlot14=', 'const RoomShape14=',
        'const RoomFrequencySI=', 'const AxialModule3=', 'function openRoom')
CAR = ('function cabin(s,out)', 'function createQW19(', 'function driverSelection29(',
       'const DoorFit10=', 'const vehicleBridge19=', 'function setupAgent19(')
SLIM = {'src/core/transducer.cjs', 'src/core/network.cjs', 'src/core/piston.cjs',
        'src/modules/registry.cjs', 'src/modules/kit.cjs', 'src/geometry/airbox.cjs',
        'src/ui/curve3a.cjs', 'src/ui/workbench3a.inc.js', 'src/core/sealed.cjs',
        'src/modules/box-sealed.cjs', 'src/geometry/tube.cjs', 'src/core/boundary.cjs',
        'src/core/vented.cjs', 'src/modules/box-vented.cjs', 'tools/compact-host.js',
        'src/ui/locale28.inc.js', 'src/ui/locale28.json'}


def sparse(name, plan, want):
    resources = {'layout.json', 'tools/build.py', 'tools/products.py'}
    command = ['tools/build.py', '--product', name]
    if name == 'Compact':
        resources |= {'contracts/editions.json', 'tools/editions.py'}
        assert plan == SLIM
        # There is no full UI, room source or project adapter in this checkout.
    else:
        assert ('src/room/wave.01.inc.js' in plan) == (name == 'Home')
        assert ('src/ui/application.01.inc.js' in plan) == (name == 'Car')
        assert ('src/core/line-worker.01.inc.js' in plan) == (name == 'Car')
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        for f in plan | resources:
            dst = root/f
            dst.parent.mkdir(exist_ok=True, parents=True)
            dst.write_bytes((ROOT/f).read_bytes())
        cmd = [sys.executable, '-E', '-s', '-S', '-B', *command]
        subprocess.run(cmd, cwd=root, check=True, stdout=subprocess.PIPE)
        assert (root/'dist'/want.name).read_bytes() == want.read_bytes()
        # A missing mandatory numerical dependency must stop the build.
        (root/'src/core/vented.cjs').unlink()
        broken = subprocess.run(cmd, cwd=root, capture_output=True)
        assert broken.returncode != 0 and b'vented.cjs' in broken.stderr


def test():
    approved = set(public_files())
    assert META['preview'] == f'{build.VERSION} Preview №{build.BUILD}'
    assert META['tag'] == f'v{build.VERSION}-preview.{build.BUILD}'
    chooser = (SITE/'index.html').read_bytes()
    assert sha256(chooser).hexdigest() == META['chooserSHA256']
    assert META["published"] is True and META["tagRole"] == "release"
    assert META["channel"] == "preview"
    assert META["source"] == f"preview/{build.VERSION}-{build.BUILD}"
    assert ("/tree/"+META["source"]).encode() in chooser
    assert ("/releases/tag/"+META["tag"]).encode() in chooser
    for term in ("1–10", "one driver", "3B", "Натурная проверка не завершена", "Physical validation is incomplete"):
        assert term.encode() in chooser, term
    items = META['products']
    assert list(items) == ['Car', 'Home', 'Compact', 'Full']
    assert len({r['sha256'] for r in items.values()}) == 4
    names = {'index.html', 'products.json', 'IRIS-source.zip', 'LICENSE.txt', '.nojekyll'}
    assert set(p.name for p in SITE.iterdir()) == names | {r['file'] for r in items.values()}
    assert (SITE/'LICENSE.txt').read_bytes() == (ROOT/'LICENSE').read_bytes()
    with ZipFile(SITE/'IRIS-source.zip') as package:
        prefix = f'IRIS-{build.VERSION}-preview/'
        assert sorted(package.namelist()) == sorted(prefix+f for f in approved)
        for f in approved:
            assert package.read(prefix+f) == (ROOT/f).read_bytes()
    _, orders, files = build.load_sources()
    for name, item in items.items():
        path = SITE/item['file']
        b = path.read_bytes()
        assert b.count(files['src/ui/locale28.inc.js']) == 1
        assert b.count(products.pack_data(files['src/ui/locale28.json'])) == 1
        slim = name == 'Compact'
        assert len(b) == item['bytes'] and sha256(b).hexdigest() == item['sha256']
        assert (f'data-bytes="{len(b)}"').encode() in chooser
        assert (f'download="{path.name}"').encode() in chooser
        assert not re.search(rb'<(?:script|iframe|img)\b[^>]*\bsrc=["\'](?:https?:)?//', b, re.I)
        assert b'importScripts(' not in b and b'/*@iris:' not in b
        for tokens, active in ((ROOM, name in ('Full', 'Home')), (CAR, name in ('Full', 'Car'))):
            for token in tokens:
                assert (token.encode() in b) == active, (name, token)
        for file in ('transducer', 'piston', 'network', 'sealed', 'vented', 'boundary'):
            assert b.count(files['src/core/'+file+'.cjs']) == (1 if slim else 2)
        assert ('box.ema' in item['modules']) == (not slim)
        assert item["modelStage"] == ("3A" if slim else "3B")
        assert item["sharedChamberMaxDrivers"] == (1 if slim else 10)
        assert item["comparisonPins"] == (0 if slim else 3)
        assert item["workspaceR2"] == (None if slim else 1)
        assert bool(item["experimentalEditorPaths"]) == (not slim)
        for mark in (b"const VariantsR2=", b"const ChartR2=", b"const SwitchR2="):
            assert b.count(mark) == (0 if slim else 1)
        assert b' DEV' not in b.split(b'</title>', 1)[0]
        assert (item["modelStage"] + "</title>").encode() in b
        assert META["preview"].encode() in b and META["source"].encode() in b
        for unit in ('ema', 'ema-flow', 'ema-project', 'ema-graph'):
            assert b.count(files['src/core/'+unit+'.cjs']) == (0 if slim else 2)
        assert b.count(files['src/modules/box-ema.cjs']) == (0 if slim else 1)
        if slim:
            assert b'const catalog = ' not in b and b'const Environment15=' not in b
            assert b"connect-src 'none'" in b and b"worker-src 'none'" in b
            plan = set(editions.small(name, item['modules'], public=True)[1])
        else:
            assert b'const Environment15=' in b
            check_catalog(b.split(b'<script>const catalog = ', 1)[1].split(b';</script>', 1)[0])
            plan = set(products.sources(orders['standard'], name))
        assert plan <= approved
        if name == 'Full':
            assert (ROOT/'dist'/path.name).read_bytes() == b
        else:
            assert item['bytes'] < items['Full']['bytes']
            sparse(name, plan, path)
        print(name, len(b), 'bytes,', len(plan), 'selected source files')
    for broken in (b'/*@iris:room*/', b'/*@iris:end*/', b'/*@iris:future*/',
                   b'/*@iris:car*//*@iris:room*//*@iris:end*//*@iris:end*/'):
        try:
            products.regions(broken, 'Full')
        except ValueError:
            continue
        raise AssertionError('Unknown or invalid compile-time region')
    print('PASS release closure, ZIP, no fallback, embedded solver sources and feature exclusions')


if __name__ == '__main__':
    test()
