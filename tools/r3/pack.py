"""Reproducible engineering R3 carrier. No Git history or user projects."""
# SPDX-License-Identifier: AGPL-3.0-only
from io import BytesIO
import json
from pathlib import Path
import runpy
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[2]
shared=runpy.run_path(str(ROOT/'tools/chambers/pack.py'))
run,digest,fingerprint,store=(shared[k] for k in ('run','digest','fingerprint','store'))
BASE='f4aaa99ce6cc4d57e99c518118ec00564c30bde5'
PARENT='3278cab1e78b0237fc406048b691e893402f8595'
REVIEW=set('''tests/builder.py tests/editions-ui.py tests/ema-browser.py
tests/r2-browser.py tests/sealed-architecture.cjs'''.split())


def main(out):
    revision,tree,*parents=run('git','show','--format=%H %T %P','-s','HEAD').decode().split()
    if parents!=[PARENT] or run('git','status','--porcelain'):
        raise ValueError('Expected clean R3 checkout and sole parent '+PARENT)
    if run('git','rev-parse',PARENT+'^').decode().strip()!=BASE:
        raise ValueError('Unexpected engineering base')
    def delta(a,b):
        return set(run('git','diff','--no-renames','--name-only',a,b).decode().splitlines())
    if delta(BASE,PARENT)!=REVIEW:
        raise ValueError('Unexpected P12 test integration')
    pins=json.loads((ROOT/'tests/qw-front-pins.json').read_bytes())
    if pins['parent']!=PARENT:
        raise ValueError('Mismatched checkpoint')
    changed=delta(PARENT,revision)
    if {k for k in changed if k.startswith(('src/core/','src/modules/','src/geometry/'))}!=pins['previous'].keys():
        raise ValueError('Unreviewed WaveCore dependencies')
    for k,h in pins['previous'].items():
        if h is not None and digest(run('git','show',PARENT+':'+k))!=h:
            raise ValueError('Parent blob: '+k)
    selected=sorted(run(sys.executable,'-B','tools/audit.py','--list').decode().splitlines())
    if selected!=sorted(run('git','ls-files').decode().splitlines()):
        raise ValueError('Review paths and clean the checkout')
    with ZipFile(BytesIO(run('git','archive','--format=zip',revision))) as src:
        files={k:src.read(k) for k in src.namelist() if not k.endswith('/')}
    if sorted(files)!=selected or any(files[k]!=(ROOT/k).read_bytes() for k in selected):
        raise ValueError('Expected exact committed source')
    manifest=dict(schema='iris.front.source/1',revision=revision,parent=PARENT,tree=tree,engineeringBase=BASE,
                  changed=sorted(changed),sourceSHA256=fingerprint(files,('src/core/','src/modules/')),
                  geometrySHA256=fingerprint(files,('src/geometry/',)),
                  files={k:digest(files[k]) for k in selected})
    for key in ('sourceSHA256','geometrySHA256'):
        if manifest[key]!=pins[key]:
            raise ValueError('R3 fingerprint changed: '+key)
    source={'source/'+k:v for k,v in files.items()}
    source['source-manifest.json']=(json.dumps(manifest,indent=2)+'\n').encode()
    memo=files['docs/R3-PC.md'].decode()
    for key in ('revision','tree','parent','sourceSHA256','geometrySHA256'):
        memo=memo.replace('@'+key+'@',manifest[key])
    with TemporaryDirectory() as tmp:
        js="require('./tools/chambers/cases.cjs').write(require('./tools/chambers/front-cases.cjs').suite,process.argv[1],process.argv[2])"
        run('node','-e',js,revision,tmp)
        pc={**source,'README-PC.md':memo.encode()}
        for k in ('targets.json','jobs/control.json','jobs/front.json','jobs/rejected.json'):
            pc[k]=(Path(tmp)/k).read_bytes()
    pc['SHA256SUMS.txt']=''.join(digest(pc[k])+'  '+k+'\n' for k in sorted(pc)).encode()
    out.mkdir(parents=True,exist_ok=True)
    store(out,'Sources',source,'IRIS-R3')
    store(out,'PC',pc,'IRIS-R3')


if __name__=='__main__':
    if len(sys.argv)!=2:
        raise SystemExit('Usage: python -B tools/r3/pack.py NEW_OUTPUT_PATH')
    main(Path(sys.argv[1]).resolve())
