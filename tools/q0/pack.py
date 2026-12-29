"""Private Q0 transport. Never publish a repository history or collect user projects."""
# SPDX-License-Identifier: AGPL-3.0-only
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = '03965becd6f521d9bdb88ad53cc1c0286b4093ab'
HTML = 'c04634edbed195aaeaa5d679afc9a2f032ea8daefa8bed6882c8fb0ec509ddc4'
PIN = '5cffe82b20d71793b3827fc209703a202968614bb16549ac3c693be9715a5f3d'

def run(*args):
    return subprocess.check_output(args,cwd=ROOT)

def dump(x):
    return (json.dumps(x,indent=2,ensure_ascii=False)+'\n').encode()

def store(path,data):
    with ZipFile(path,'x') as z:
        for name,payload in sorted(data.items()):
            item=ZipInfo('IRIS-Q0/'+name,date_time=(2026,12,28,0,0,0))
            item.create_system=3
            item.external_attr=0o100644 << 16
            z.writestr(item,payload,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(path) as z:
        if z.testzip() is not None:
            raise ValueError('CRC')
    print(sha256(path.read_bytes()).hexdigest(),path.name,path.stat().st_size)

def main(html,out):
    if sha256(html.read_bytes()).hexdigest()!=HTML:
        raise ValueError('Use the original verified Full panel worker fixture')
    if run('git','status','--porcelain') or run('git','rev-parse','HEAD^').decode().strip()!=BASE:
        raise ValueError('Expected clean Q0 commit immediately after panel maps')
    checked=run(sys.executable,'-B','tools/audit.py','--list').decode().splitlines()
    if sorted(checked)!=sorted(run('git','ls-files').decode().splitlines()):
        raise ValueError('Review file list')
    changed=run('git','diff','--name-only',BASE,'HEAD').decode().splitlines()
    if any(k not in ('tools/audit.py','docs/Q0.md') and not k.startswith('tools/q0/') for k in changed):
        raise ValueError('Product or out-of-scope changes')
    with ZipFile(BytesIO(run('git','archive','--format=zip',BASE))) as git:
        data={k:git.read(k) for k in git.namelist() if not k.endswith('/')}
    fingerprint=''.join(k+'\0'+sha256(data[k]).hexdigest()+'\n' for k in sorted(data))
    if len(data)!=459 or sha256(fingerprint.encode()).hexdigest()!='367e56935bc1765a7d2c839259b1af46a386a1a10da2d28a2cf847ff3db49c71':
        raise ValueError('Review source identity')
    data['dist/IRIS-29.2.html']=html.read_bytes()
    commit=run('git','rev-parse','HEAD').decode().strip()
    manifest=dict(schema='iris.q0.source/1',revision=BASE,sourceSHA256=PIN,toolRevision=commit,
                  files={k:sha256(data[k]).hexdigest() for k in sorted(data)})
    kit={k:(HERE/k).read_bytes() for k in
         ('jobs.cjs','q0.cjs','tests.cjs','targets.json','select-tests.py','replay.py','replay.json')}
    kit['source-manifest.json']=dump(manifest)
    kit['README.md']=(ROOT/'docs/Q0.md').read_bytes()
    kit['Q0.patch']=run('git','diff','--no-ext-diff','--binary',BASE,'HEAD')
    kit['selection.json']=run(sys.executable,'-IB','tools/q0/select-tests.py','selftest')
    for name in ('si','modules'):
        expr="const j=require('./tools/q0/jobs.cjs');process.stdout.write(JSON.stringify(j.fixtures('.')[process.argv[1]],null,2)+'\\n')"
        kit['jobs/'+name+'.json']=run('node','-e',expr,name)
    out.mkdir(parents=True,exist_ok=True)
    store(out/'IRIS-Q0-Sources.zip',{'source/'+k:v for k,v in data.items()})
    store(out/'IRIS-Q0-PC.zip',kit)

if __name__=='__main__':
    if len(sys.argv)!=3:
        raise SystemExit('python3 -B tools/q0/pack.py verified-full.html new-directory')
    main(Path(sys.argv[1]),Path(sys.argv[2]))
