"""Build private Q1 source and control kits from the reviewed engineering commit."""
# SPDX-License-Identifier: AGPL-3.0-only
from io import BytesIO
import json
from pathlib import Path
import runpy
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
base = runpy.run_path(str(ROOT/'tools/chambers/pack.py'))
run, digest, fingerprint, store = (base[k] for k in ('run','digest','fingerprint','store'))


def main(out):
    pins = json.loads((ROOT/'tools/q1/pins.json').read_bytes())
    parent = pins['parent']
    revision = run('git','rev-parse','HEAD').decode().strip()
    tree = run('git','rev-parse','HEAD^{tree}').decode().strip()
    parents = run('git','show','-s','--format=%P',revision).decode().split()
    if parents != [parent] or run('git','status','--porcelain'):
        raise ValueError('Expected clean Q1 checkout and sole parent '+parent)
    allowed = {
        'docs/Q1.md','docs/Q1-PC.md','package.json','package-lock.json','tools/audit.py',
        'tools/q0/select-tests.py','tests/q1-contract.cjs','tests/q1-selection.py',
        'tests/q1_history.py','tests/yt-signal.py','tests/yt-slot.py','tests/vas-import.py'
    }
    changed = set(run('git','diff','--no-renames','--name-only',parent,revision).decode().splitlines())
    if not changed or any(k not in allowed and not k.startswith('tools/q1/') for k in changed):
        raise ValueError('Unexpected file outside the reviewed Q1 change')
    checked = sorted(run(sys.executable,'-B','tools/audit.py','--list').decode().splitlines())
    if checked != sorted(run('git','ls-files').decode().splitlines()):
        raise ValueError('Unreviewed or missing file')
    with ZipFile(BytesIO(run('git','archive','--format=zip',revision))) as source:
        contents = {k:source.read(k) for k in source.namelist() if not k.endswith('/')}
    if checked != sorted(contents) or any(contents[k] != (ROOT/k).read_bytes() for k in checked):
        raise ValueError('Working files differ from Git bytes')
    manifest = dict(schema='iris.q1.source/1',revision=revision,parent=parent,tree=tree,
                    sourceSHA256=fingerprint(contents,('src/core/','src/modules/')),
                    geometrySHA256=fingerprint(contents,('src/geometry/',)),
                    files={k:digest(contents[k]) for k in checked})
    if any(manifest[k] != pins[k] for k in ('sourceSHA256','geometrySHA256')):
        raise ValueError('Core or geometry changed')
    run(sys.executable,'-B','tools/q1/builds.py')
    files = {'source/'+k:v for k,v in contents.items()}
    files['source-manifest.json'] = (json.dumps(manifest,indent=2)+'\n').encode()
    # Preserve the exact prior JS number spellings and key order.
    js = ("const api=require('./tools/q1/accept.cjs');"
          "for(const [key,bytes] of api.snapshot('.',api.targets(process.argv[1])))"
          "console.log(JSON.stringify([key.split(require('node:path').sep).join('/'),bytes.toString('utf8')]))")
    extra = {key:data.encode() for key,data in map(json.loads,run('node','-e',js,revision).decode().splitlines())}
    if set(extra) != {'jobs/control.json','targets.json'}:
        raise ValueError('Unexpected packet')
    memo = contents['docs/Q1-PC.md'].decode()
    for k in ('revision','tree','parent','sourceSHA256','geometrySHA256'):
        memo = memo.replace('@'+k+'@',manifest[k])
    extra['README-PC.md'] = memo.encode()
    for name in ('package.json','package-lock.json'):
        extra['checks/'+name] = contents[name]
    out.mkdir(parents=True,exist_ok=True)
    store(out,'Sources',files,'IRIS-Q1')
    store(out,'PC',{**files,**extra},'IRIS-Q1')


if __name__ == '__main__':
    if len(sys.argv)!=2:
        raise SystemExit('Usage: python -B tools/q1/pack.py NEW_OUTPUT_PATH')
    main(Path(sys.argv[1]).resolve())
