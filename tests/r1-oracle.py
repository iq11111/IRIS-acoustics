"""Small independent R1 targets from 3B nodal analysis and the 18 × 64 radiation integral.

Only the input netlists come from the JS fixture builder. No IRIS solver values
are used to construct targets. --export requires a *new* file. The default run
checks the pinned targets and then checks the JS implementation separately.
"""
# SPDX-License-Identifier: AGPL-3.0-only
import argparse
import cmath
from hashlib import sha256
import json
import math
from pathlib import Path
import runpy
import subprocess

ROOT=Path(__file__).resolve().parents[1]
oracle=runpy.run_path(str(ROOT/'tests/ema-independent.py'))
RULES=json.loads((ROOT/'tests/r1-acceptance.json').read_bytes())
KEYS={
    'pressure_Pa':'Pa', 'conePressure_Pa':'Pa', 'leakPressure_Pa':'Pa',
    'portPressure_Pa':'Pa', 'pressureRms_Pa':'Pa', 'spl_dB':'dB',
    'impedance_ohm':'ohm', 'terminalVoltage_V':'V', 'current_A':'A',
    'terminalActive_W':'W', 'coilReLoss_W':'W', 'peakMax_m':'m',
    'pressurePhase_rad':'rad',
}


def target(job):
    g=job['input']
    ref=oracle['components'](g)
    disks,port=oracle['observers'](g,ref)
    rows=[]
    R=g['models'][0]['ts']['re_ohm']
    for i,f in enumerate(g['frequencies_Hz']):
        current,amps,vel,_,term,pbox,flow,_=oracle['solve'](g,ref,f)
        factor=1j*ref['rho']*f
        cones=factor*ref['S']*sum(vel*disks[:,i])
        leak=factor*ref['G']*pbox*disks[:,i].mean()
        mouth=factor*flow*port[i]
        total=cones+leak+mouth
        values={
            'pressure_Pa':total, 'conePressure_Pa':cones, 'leakPressure_Pa':leak,
            'pressureRms_Pa':abs(total), 'spl_dB':20*math.log10(abs(total)/2e-5),
            'impedance_ohm':term/current, 'terminalVoltage_V':term, 'current_A':current,
            'terminalActive_W':(term*current.conjugate()).real,
            'coilReLoss_W':R*sum(abs(j)**2 for j in amps),
            'peakMax_m':math.sqrt(2)*max(abs(vel))/(math.tau*f),
            'pressurePhase_rad':cmath.phase(total),
        }
        if ref['pipe']:
            values['portPressure_Pa']=mouth
        row=[f]
        for k in KEYS:
            v=values.get(k)
            row.append(None if v is None else [float(v.real),float(v.imag)] if isinstance(v,complex) else float(v))
        rows.append(row)
    return dict(id=job['id'], net_m3=ref['gas'], values=rows)


def verify_targets(a,b):
    assert list(a)==list(b) and a['schema']==b['schema'] and a['columns']==b['columns']
    for left,right in zip(a['jobs'],b['jobs'],strict=True):
        assert left['id']==right['id']
        oracle['near']('m3',left['net_m3'],right['net_m3'],left['id'])
        for x,y in zip(left['values'],right['values'],strict=True):
            assert x[0]==y[0]
            for unit,v,w in zip(KEYS.values(),x[1:],y[1:],strict=True):
                if w is None:
                    assert v is None
                else:
                    oracle['near'](unit,v,complex(*w) if isinstance(w,list) else w,left['id'])
    return summary()


def summary():
    ans=dict(comparisons=sum(oracle['counts'].values()),max_error=oracle['maxima'].copy())
    for group in ('counts','maxima','worst'):
        oracle[group].clear()
    return ans


def check_core(root,raw,jobs):
    cmd="""const api=require('./src/core/ema.cjs'),jobs=JSON.parse(require('node:fs').readFileSync(0));
           process.stdout.write(JSON.stringify(jobs.map(({input})=>api.solve(input))));"""
    data=subprocess.check_output(['node','-e',cmd],input=raw,cwd=root)
    for j,result in zip(jobs,json.loads(data),strict=True):
        oracle['check'](dict(key=j['id'],g=j['input'],result=result))
    return dict(**summary(),compactJSON_SHA256=sha256(data).hexdigest())


def from_browser(folder):
    # Compare the actual exported records point by point up to the first
    # axial limit. Nothing beyond it is promoted to a validated prediction.
    points=0
    for wire in ['parallel','series']:
        data=json.loads((folder/(wire+'-si.json')).read_bytes())
        rows=[r for r in data['rows'] if r['withinAxialLimit'] and r['withinDuctLimit']]
        g=data['network']
        g['frequencies_Hz']=[r['frequency_Hz'] for r in rows]
        want=target(dict(id=wire,input=g))
        for got,ref in zip(rows,want['values'],strict=True):
            assert got['frequency_Hz']==ref[0]
            for (k,unit),value in zip(KEYS.items(),ref[1:],strict=True):
                oracle['near'](unit,got[k],complex(*value) if isinstance(value,list) else value,wire+' '+k)
        assert len(rows)>256 and rows[256]['frequency_Hz']==100
        points+=len(rows)
    return dict(points=points,**summary())


def main(args):
    raw=subprocess.check_output(['node','tools/r1/cases.cjs'],cwd=ROOT)
    jobs=json.loads(raw)
    result=dict(schema='iris.spl.targets/1',columns=[list(item) for item in KEYS.items()],jobs=list(map(target,jobs)))
    if args.export:
        with args.export.open('x',encoding='utf8',newline='\n') as fh:
            json.dump(result,fh,allow_nan=False,separators=(',',':'))
            fh.write('\n')
        return
    pinned=json.loads((ROOT/'tests/r1-targets.json').read_bytes())
    report={'target_regeneration':verify_targets(pinned,result)}
    for label in ['public','base']:
        historic=getattr(args,label)
        if historic:
            rev=subprocess.check_output(['git','rev-parse','HEAD'],cwd=historic).decode().strip()
            assert rev==RULES[label] and not subprocess.check_output(['git','status','--porcelain'],cwd=historic)
            report[label]=dict(commit=rev,**check_core(historic,raw,jobs))
    report['candidate']=check_core(ROOT,raw,jobs)
    if args.ui:
        report['browser']=from_browser(args.ui)
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    for option in ['--export','--ui','--public','--base']:
        parser.add_argument(option,type=Path)
    main(parser.parse_args())
