"""Private R1 source and offline Q0 packets. Run from the clean engineering commit."""
# SPDX-License-Identifier: AGPL-3.0-only
from io import BytesIO
import json
from pathlib import Path
import runpy
import sys
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[2]
base=runpy.run_path(str(ROOT/'tools/chambers/pack.py'))
run,digest,fingerprint,store=(base[k] for k in ('run','digest','fingerprint','store'))


def main(out):
    parent=json.loads((ROOT/'tests/r1-acceptance.json').read_bytes())['base']
    pins=json.loads((ROOT/'tools/q1/pins.json').read_bytes())
    revision=run('git','rev-parse','HEAD').decode().strip()
    tree=run('git','rev-parse','HEAD^{tree}').decode().strip()
    parents=run('git','show','-s','--format=%P',revision).decode().split()
    if parents!=[parent] or run('git','status','--porcelain'):
        raise ValueError('Expected clean R1 checkout and sole parent '+parent)
    allowed={'src/ui/preview.01.inc.js','src/ui/plot.01.inc.js','src/ui/shell.05.inc.html',
             'tools/audit.py','docs/R1.md','docs/R1-PC.md'}
    changes=set(run('git','diff','--no-renames','--name-only',parent,revision).decode().splitlines())
    if not allowed.issubset(changes) or any(not k.startswith(('tests/r1-','tools/r1/')) for k in changes-allowed):
        raise ValueError('Unexpected files outside the R1 change')
    selected=sorted(run(sys.executable,'-B','tools/audit.py','--list').decode().splitlines())
    if selected!=sorted(run('git','ls-files').decode().splitlines()):
        raise ValueError('Unreviewed or missing file')
    with ZipFile(BytesIO(run('git','archive','--format=zip',revision))) as src:
        files={k:src.read(k) for k in src.namelist() if not k.endswith('/')}
    if sorted(files)!=selected or any(files[k]!=(ROOT/k).read_bytes() for k in selected):
        raise ValueError('Not the exact committed source')
    manifest=dict(schema='iris.r1.source/1',revision=revision,parent=parent,tree=tree,
                  sourceSHA256=fingerprint(files,('src/core/','src/modules/')),
                  geometrySHA256=fingerprint(files,('src/geometry/',)),
                  files={k:digest(files[k]) for k in selected})
    for key in ('sourceSHA256','geometrySHA256'):
        if manifest[key]!=pins[key]:
            raise ValueError('Q1 fingerprint changed: '+key)
    source={'source/'+k:v for k,v in files.items()}
    source['source-manifest.json']=(json.dumps(manifest,indent=2)+'\n').encode()
    # Keep exact JavaScript key order and number spelling.
    js="console.log(JSON.stringify(require('./tools/r1/accept.cjs').suite(process.argv[1]).pack))"
    packet=run('node','-e',js,revision)
    memo=files['docs/R1-PC.md'].decode()
    for key in ('revision','tree','parent','sourceSHA256','geometrySHA256'):
        memo=memo.replace('@'+key+'@',manifest[key])
    out.mkdir(parents=True,exist_ok=True)
    store(out,'Sources',source,'IRIS-R1')
    store(out,'PC',{**source,'README-PC.md':memo.encode(),'jobs/spl.json':packet},'IRIS-R1')


if __name__=='__main__':
    if len(sys.argv)!=2:
        raise SystemExit('Usage: python -B tools/r1/pack.py NEW_OUTPUT_PATH')
    main(Path(sys.argv[1]).resolve())
