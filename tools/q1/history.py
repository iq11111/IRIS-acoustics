"""Run only the three archived behaviour probes after recording selector predictions.

No revision edits. No test skipping or result cache. Files are built from pinned
local Git objects, never via a network checkout or an untrusted revision argument.
"""
# SPDX-License-Identifier: AGPL-3.0-only
import argparse
from hashlib import sha256
import io
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import perf_counter
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
SELECT = ROOT/'tools/q0/select-tests.py'
OLD = '0d57feb3dd58f902fa10179b4773092988a9da14'
FIX = '2fe9af26a78a9d33574904430415dcfea24d7338'
HTML = {
    'bad': (OLD, 'e5d7630967fe4067042d3706daaa06ef8c3978a4993107f23daa0e495ba79a6b'),
    'fixed': (FIX, 'cc9067c808e3793971a45670d71442d06cd498b9503f0fa1b79d01967f06e0c4'),
}
# Deliberately independent of Q0.TRACES. Locate real added lines in the fixed
# patch before asking Q0 anything. These are file projections, not three commits.
CASES = {
    'YT-01': ("delete state.v[asWatts?", 'tests/yt-signal.py', 'STALE_WATTS',
              dict(R_ohm=4,power_W=25,voltage_Vrms=10.0,after_W='25'),
              dict(R_ohm=4,power_W=25,voltage_Vrms=10.0,after_W='')),
    'YT-07': ("if(side22&&isElbow(p))return compareStraightSlot", 'tests/yt-slot.py', 'SILENT_STRAIGHT_SLOT',
              dict(prompt=False,original_mm=520,final_mm=266,side='left',bend=False,unchanged=False),
              dict(prompt=True,original_mm=520,final_mm=520,side=None,bend=True,unchanged=True)),
    'IR169': ("[1000,['м3','m3']]", 'tests/vas-import.py', 'VAS_UNIT',
              dict(raw='Vas = 0,0582 м³',expected_L=58.2,displayed_L=.0582,applicable=True),
              dict(raw='Vas = 0,0582 м³',expected_L=58.2,displayed_L=58.2,applicable=True)),
}


def require(ok, label):
    if not ok:
        raise ValueError(label)


def sha(path):
    return sha256(path.read_bytes()).hexdigest()


def git(*args):
    return subprocess.check_output(['git', '--no-replace-objects', *args], cwd=ROOT)


def save(path, data):
    with path.open('x', encoding='utf8', newline='\n') as stream:
        json.dump(data, stream, indent=2, ensure_ascii=False, allow_nan=False)
        stream.write('\n')


def changed():
    require(git('rev-parse', FIX+'^').decode().strip()==OLD,'not the historical parent')
    opts = ('diff','--no-ext-diff','--no-textconv','--no-renames')
    paths = git(*opts,'--name-only','-z',OLD,FIX).decode().rstrip('\0').split('\0')
    require(len(paths)==179 and 'layout.json' in paths,'need the entire historical diff')
    diff = git(*opts,'--src-prefix=a/','--dst-prefix=b/','-U0',OLD,FIX,'--','src/').decode()
    traces = {k:[] for k in CASES}
    path = hunk = ''
    for line in diff.splitlines():
        if line.startswith('+++ b/'):
            path,hunk = line[6:],''
        elif line.startswith('@@ '):
            hunk = line.split('@@')[1].strip()
        elif line.startswith('+'):
            for key,(needle,*_) in CASES.items():
                if needle in line:
                    require(path in paths and hunk,'unexpected hunk')
                    traces[key].append(dict(path=path,hunk=hunk,addedLineSHA256=sha256(line[1:].encode()).hexdigest()))
    require(all(len(items)==1 for items in traces.values()),'missing or ambiguous repair')
    return paths,{key:values[0] for key,values in traces.items()}


def check_plan(trace,plan,requested):
    target = CASES[trace][1]
    require(plan['effective']==requested and plan['requested']==requested and
            target in plan['direct'] and target in plan['tests'] and 'chromium' in plan['browsers']
            and plan['canSkip'] is False and plan['reportOnly'] is True and not plan['executesTests'],
            'selector has not qualified '+trace)
    return target


def forecast():
    paths,edits = changed()
    selector = runpy.run_path(str(SELECT))
    state = selector['index']()
    def ask(mode,names):
        return selector['report'](mode,names,state)
    for key,detail in edits.items():
        for mode in ('FAST','MODULE'):
            plan=ask(mode,[detail['path']])
            check_plan(key, plan, mode)
            detail[mode]=plan
    full=ask('FAST',paths)
    require(full['effective']=='RELEASE' and not full['canSkip'] and full['cache']=='uncached'
            and all(t[1] in full['tests'] for t in CASES.values()),'unsafe combined plan')
    names=['tools/q0/select-tests.py','tools/q1/history.py','tests/q1_history.py','tests/browser.py',
           *[t[1] for t in CASES.values()]]
    return dict(schema='iris.q1.prediction/1', reportOnly=True, canSkip=False,
                files={p:sha(ROOT/p) for p in names}, repairs=edits, fullDiff=full)


def judge(trace,phase,rc,result):
    _,test,code,bad,fixed=CASES[trace]
    wrong = phase=='bad'
    require(result['trace']==trace and result['test']==Path(test).name and
            result['htmlSHA256']==HTML[phase][1], 'wrong probe, case or build')
    require(rc==(17 if wrong else 0) and result['status']==('fail' if wrong else 'pass')
            and result.get('code')==(code if wrong else None), 'unexpected verdict '+trace)
    # Reject 0 for false, true for 1, NaN, extra keys, a wrong physical unit, etc.
    encode = lambda x: json.dumps(x, sort_keys=True, allow_nan=False)
    require(encode(result['observed'])==encode(bad if wrong else fixed),'wrong symptom '+trace)


def build(phase, dest):
    rev,pin=HTML[phase]
    with ZipFile(io.BytesIO(git('archive','--format=zip',rev))) as archive:
        require(all(not Path(f).is_absolute() and '..' not in Path(f).parts
                    for f in archive.namelist()),'unexpected archive path')
        archive.extractall(dest)
    subprocess.run([sys.executable,'-B','tools/build.py'],cwd=dest,check=True,timeout=300)
    html, = (dest/'dist').glob('*.html')
    require(sha(html)==pin,'wrong HTML '+phase)
    return html


def run(directory):
    require(__debug__ and not os.getenv('PYTHONOPTIMIZE'), 'enable Python assertions')
    directory.mkdir(parents=True)
    prediction=forecast()
    save(directory/'selection.json',prediction)  # frozen before the first browser starts
    results={}
    with TemporaryDirectory(prefix='iris-q1-') as work:
        for phase,(revision,pin) in HTML.items():
            html=build(phase, Path(work)/phase)
            probes={}
            for trace,repair in prediction['repairs'].items():
                test=check_plan(trace,repair['FAST'],'FAST')
                result=directory/(phase+'-'+trace+'.json')
                start=perf_counter()
                proc=subprocess.run([sys.executable,'-B',test,'--q1-history',str(html),str(result)],
                                     cwd=ROOT,timeout=600)
                seconds=perf_counter()-start
                require(result.is_file(),'missing observation (browser or locator error) '+trace)
                observed=json.loads(result.read_text(encoding='utf8'))
                judge(trace,phase,proc.returncode,observed)
                probes[trace]=dict(seconds=seconds,exit=proc.returncode,fileSHA256=sha(result),**observed)
            require(sha(html)==pin,'historical HTML was modified')
            results[phase]=dict(revision=revision,htmlSHA256=pin,probes=probes)
    require(len({r['engine'] for item in results.values() for r in item['probes'].values()})==1,
            'browser changed between runs')
    require(forecast()==prediction,'selection changed during replay')
    save(directory/'history.json',dict(schema='iris.q1.observed/1',ok=True,reportOnly=True,canSkip=False,
          fullReleaseRun=False,selectorSHA256=sha(directory/'selection.json'),results=results))
    print('3 measured failures and 3 passes. Report only. No tests skipped by Q0.')


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('new_output_directory',type=Path)
    run(ap.parse_args().new_output_directory.resolve())
