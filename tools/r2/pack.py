"""Private R2 source and offline Q0 packets. Run from the clean engineering commit."""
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
    parent='0e7efafc3ef600a20a5c481893a08db0356676b9'
    pins=json.loads((ROOT/'tools/q1/pins.json').read_bytes())
    revision=run('git','rev-parse','HEAD').decode().strip()
    tree=run('git','rev-parse','HEAD^{tree}').decode().strip()
    parents=run('git','show','-s','--format=%P',revision).decode().split()
    if parents!=[parent] or run('git','status','--porcelain'):
        raise ValueError('Expected clean R2 checkout and sole parent '+parent)
    allowed={
        'docs/R2-PC.md',
        'docs/R2.md',
        'layout.json',
        'src/ui/application.04.inc.js',
        'src/ui/chart-r2.inc.js',
        'src/ui/choice-r2.inc.js',
        'src/ui/desktop.02.inc.js',
        'src/ui/enclosure.01.inc.js',
        'src/ui/flex.01.inc.js',
        'src/ui/frequency.inc.js',
        'src/ui/history.01.inc.js',
        'src/ui/plot.01.inc.js',
        'src/ui/plot.03.inc.js',
        'src/ui/project.01.inc.js',
        'src/ui/radiator.01.inc.js',
        'src/ui/session.05.inc.js',
        'src/ui/system.01.inc.js',
        'src/ui/variant-r2.inc.css',
        'src/ui/variants-r2.cjs',
        'src/ui/view.01.inc.js',
        'src/ui/view.03.inc.js',
        'src/ui/wizard-navigation.inc.js',
        'src/ui/wizard.03.inc.js',
        'tests/r2-board.json',
        'tests/r2-browser.py',
        'tests/r2-transport.cjs',
        'tests/r2-variants.cjs',
        'tools/audit.py',
        'tools/q0/select-tests.py',
        'tools/r2/accept.cjs',
        'tools/r2/pack.py',
    }
    changes=set(run('git','diff','--no-renames','--name-only',parent,revision).decode().splitlines())
    if changes!=allowed:
        raise ValueError('Unexpected files outside the R2 change')
    selected=sorted(run(sys.executable,'-B','tools/audit.py','--list').decode().splitlines())
    if selected!=sorted(run('git','ls-files').decode().splitlines()):
        raise ValueError('Unreviewed or missing file')
    with ZipFile(BytesIO(run('git','archive','--format=zip',revision))) as src:
        files={k:src.read(k) for k in src.namelist() if not k.endswith('/')}
    if sorted(files)!=selected or any(files[k]!=(ROOT/k).read_bytes() for k in selected):
        raise ValueError('Not the exact committed source')
    manifest=dict(schema='iris.r2.source/1',revision=revision,parent=parent,tree=tree,
                  sourceSHA256=fingerprint(files,('src/core/','src/modules/')),
                  geometrySHA256=fingerprint(files,('src/geometry/',)),
                  files={k:digest(files[k]) for k in selected})
    for key in ('sourceSHA256','geometrySHA256'):
        if manifest[key]!=pins[key]:
            raise ValueError('Q1 fingerprint changed: '+key)
    source={'source/'+k:v for k,v in files.items()}
    source['source-manifest.json']=(json.dumps(manifest,indent=2)+'\n').encode()
    # Keep exact JavaScript key order and number spelling.
    js="console.log(JSON.stringify(require('./tools/r2/accept.cjs').suite(process.argv[1]).pack))"
    packet=run('node','-e',js,revision)
    memo=files['docs/R2-PC.md'].decode()
    for key in ('revision','tree','parent','sourceSHA256','geometrySHA256'):
        memo=memo.replace('@'+key+'@',manifest[key])
    out.mkdir(parents=True,exist_ok=True)
    store(out,'Sources',source,'IRIS-R2')
    store(out,'PC',{**source,'README-PC.md':memo.encode(),'jobs/variants.json':packet},'IRIS-R2')


if __name__=='__main__':
    if len(sys.argv)!=2:
        raise SystemExit('Usage: python -B tools/r2/pack.py NEW_OUTPUT_PATH')
    main(Path(sys.argv[1]).resolve())
