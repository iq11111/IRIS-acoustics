"""Deterministic private Q0-compatible kits. Only the audited working tree, no history or reports."""
# SPDX-License-Identifier: AGPL-3.0-only
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT=Path(__file__).resolve().parents[2]
BASE='902e187a32f50310be4a4a413fbdbb2f006dab16'


def run(*args):
    return subprocess.check_output(args, cwd=ROOT)


def digest(b):
    return sha256(b).hexdigest()


def fingerprint(contents, roots):
    chunks=(name+'\0'+digest(contents[name])+'\n' for name in sorted(contents) if name.startswith(roots))
    return digest(''.join(chunks).encode())


def store(out, name, members):
    path=out/('IRIS-3C-'+name+'.zip')
    with ZipFile(path, 'x') as archive:
        for key,data in sorted(members.items()):
            entry=ZipInfo('IRIS-3C/'+key, date_time=(2026,12,28,0,0,0))
            entry.create_system=3
            entry.external_attr=0o100644 << 16
            archive.writestr(entry,data,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(path) as check:
        if check.testzip() is not None or len(check.namelist())!=len(members):
            raise ValueError('Bad package')
    print(digest(path.read_bytes()),path.name,path.stat().st_size,flush=True)


def main(out):
    if run('git','status','--porcelain') or run('git','rev-parse','HEAD^').decode().strip()!=BASE:
        raise ValueError('Expected clean engineering commit directly after Q0')
    revision=run('git','rev-parse','HEAD').decode().strip()
    tree=run('git','rev-parse','HEAD^{tree}').decode().strip()
    checked=run(sys.executable,'-B','tools/audit.py','--list').decode().splitlines()
    if sorted(checked)!=sorted(run('git','ls-files').decode().splitlines()):
        raise ValueError('Review paths first')
    with ZipFile(BytesIO(run('git','archive','--format=zip',revision))) as source:
        contents={k:source.read(k) for k in source.namelist() if not k.endswith('/')}
    if sorted(checked)!=sorted(contents) or any(contents[k]!=(ROOT/k).read_bytes() for k in checked):
        raise ValueError('The checked bytes must match the archived Git tree')
    manifest=dict(schema='iris.duct.source/1',revision=revision,parent=BASE,tree=tree,
                  sourceSHA256=fingerprint(contents,('src/core/','src/modules/')),
                  geometrySHA256=fingerprint(contents,('src/geometry/',)),
                  files={k:digest(contents[k]) for k in sorted(contents)})
    files={'source/'+k:v for k,v in contents.items()}
    files['source-manifest.json']=(json.dumps(manifest,indent=2)+'\n').encode()
    with TemporaryDirectory() as tmp:
        run('node','tools/duct/cases.cjs',revision,tmp)
        work={k:(Path(tmp)/k).read_bytes() for k in ('targets.json','jobs/control.json','jobs/matrix.json','jobs/walls.json')}
    targets=json.loads(work['targets.json'])
    if any(targets[k]!=manifest[k] for k in ('revision','sourceSHA256','geometrySHA256')):
        raise ValueError('Inconsistent host and core pins')
    memo=contents['docs/DUCT-PC.md'].decode()
    for key in ('revision','tree','sourceSHA256','geometrySHA256'):
        memo=memo.replace('@'+key+'@',manifest[key])
    work['README-PC.md']=memo.encode()
    out.mkdir(exist_ok=True,parents=True)
    store(out,'Sources',files)
    store(out,'PC',{**files,**work})


if __name__=='__main__':
    if len(sys.argv)!=2:
        raise SystemExit('python3 -B tools/duct/pack.py fresh-output-dir')
    main(Path(sys.argv[1]).resolve())
