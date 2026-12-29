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
BASE='c83d6dcec877e10131788b0ded4e7938ceebb398'
CHAMBERS='1fcd67ed561552de9519e54fc4bbba382b2843e9'


def run(*args):
    return subprocess.check_output(args, cwd=ROOT)


def digest(b):
    return sha256(b).hexdigest()


def fingerprint(contents, roots):
    chunks=(name+'\0'+digest(contents[name])+'\n' for name in sorted(contents) if name.startswith(roots))
    return digest(''.join(chunks).encode())


def store(out, name, members, prefix):
    path=out/(prefix+'-'+name+'.zip')
    with ZipFile(path, 'x') as archive:
        for key,data in sorted(members.items()):
            entry=ZipInfo(prefix+'/'+key, date_time=(2026,12,28,0,0,0))
            entry.create_system=3
            entry.external_attr=0o100644 << 16
            archive.writestr(entry,data,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(path) as check:
        if check.testzip() is not None or len(check.namelist())!=len(members):
            raise ValueError('Bad package')
    print(digest(path.read_bytes()),path.name,path.stat().st_size,flush=True)


def main(out, passive=False, wave=False, taper=False, rogozhin=False):
    parent='03c1c6ed3c6b5cbbaff3ec7f9c6355467d833023' if wave else CHAMBERS if passive else BASE
    prefix='IRIS-3E' if wave else 'IRIS-3D2' if passive else 'IRIS-3D'
    schema='iris.waveguide.source/1' if wave else 'iris.passive.source/1' if passive else 'iris.chambers.source/1'
    if taper:
        parent='573dd607cbae4ab9984581e9ea42c476356e4b91'
        prefix='IRIS-3E2P'
        schema='iris.taper.source/1'
    if rogozhin:
        parent='0266759f5e4d872190d9efcc2ac34c1007ce4996'
        prefix='IRIS-3E3'
        schema='iris.rogozhin.source/1'
    if run('git','status','--porcelain') or run('git','rev-parse','HEAD^').decode().strip()!=parent:
        raise ValueError('Expected clean engineering commit directly after '+parent)
    revision=run('git','rev-parse','HEAD').decode().strip()
    tree=run('git','rev-parse','HEAD^{tree}').decode().strip()
    checked=run(sys.executable,'-B','tools/audit.py','--list').decode().splitlines()
    if sorted(checked)!=sorted(run('git','ls-files').decode().splitlines()):
        raise ValueError('Review paths first')
    with ZipFile(BytesIO(run('git','archive','--format=zip',revision))) as source:
        contents={k:source.read(k) for k in source.namelist() if not k.endswith('/')}
    if sorted(checked)!=sorted(contents) or any(contents[k]!=(ROOT/k).read_bytes() for k in checked):
        raise ValueError('The checked bytes must match the archived Git tree')
    manifest=dict(schema=schema,revision=revision,parent=parent,tree=tree,
                  sourceSHA256=fingerprint(contents,('src/core/','src/modules/')),
                  geometrySHA256=fingerprint(contents,('src/geometry/',)),
                  files={k:digest(contents[k]) for k in sorted(contents)})
    files={'source/'+k:v for k,v in contents.items()}
    files['source-manifest.json']=(json.dumps(manifest,indent=2)+'\n').encode()
    with TemporaryDirectory() as tmp:
        generator='rogozhin-cases' if rogozhin else 'taper-cases' if taper else 'wave-cases' if wave else 'passive-cases' if passive else 'cases'
        run('node','tools/chambers/'+generator+'.cjs',revision,tmp)
        jobs=['control','smoke']+(['matrix','guards'] if wave or taper else ['matrix'] if passive else ['band','pair'])
        if rogozhin:
            jobs=['control','smoke','matrix','guards','preset','rejected']
        work={k:(Path(tmp)/k).read_bytes() for k in ['targets.json']+['jobs/'+j+'.json' for j in jobs]}
    targets=json.loads(work['targets.json'])
    if any(targets[k]!=manifest[k] for k in ('revision','sourceSHA256','geometrySHA256')):
        raise ValueError('Inconsistent host and core pins')
    memo=contents['docs/ROGOZHIN-PC.md' if rogozhin else 'docs/TAPER-PC.md' if taper else 'docs/WAVE-PC.md' if wave else 'docs/PASSIVE-PC.md' if passive else 'docs/CHAMBERS-PC.md'].decode()
    for key in ('revision','tree','sourceSHA256','geometrySHA256'):
        memo=memo.replace('@'+key+'@',manifest[key])
    if passive:
        memo=memo.replace('(STAGE3D2.md)','(source/docs/STAGE3D2.md)')
    if wave:
        memo=memo.replace('(STAGE3E.md)','(source/docs/STAGE3E.md)')
    if taper:
        memo=memo.replace('(STAGE3E2.md)','(source/docs/STAGE3E2.md)')
    if rogozhin:
        memo=memo.replace('(STAGE3E3.md)','(source/docs/STAGE3E3.md)')
    work['README-PC.md']=memo.encode()
    out.mkdir(exist_ok=True,parents=True)
    store(out,'Sources',files,prefix)
    store(out,'PC',{**files,**work},prefix)


if __name__=='__main__':
    if len(sys.argv)!=2 and not (len(sys.argv)==3 and sys.argv[1] in ('--pr','--wave','--taper','--rogozhin')):
        raise SystemExit('python3 -B tools/chambers/pack.py [--pr|--wave|--taper|--rogozhin] fresh-output-dir')
    mode=sys.argv[1] if len(sys.argv)==3 else None
    main(Path(sys.argv[-1]).resolve(),mode=='--pr',mode=='--wave',mode=='--taper',mode=='--rogozhin')
