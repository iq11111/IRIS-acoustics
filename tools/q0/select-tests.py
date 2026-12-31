"""Q0 report-only. Read the trusted checkout. Do not start, skip or cache tests."""
# SPDX-License-Identifier: AGPL-3.0-only
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import posixpath
import re
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE / 'source' if (HERE/'source/layout.json').is_file() else HERE.parents[1]
CI = '.github/workflows/preview.yml'
PINS = {
    'tools/build.py':'a7364c53ccd0d3a2fc0a31cce058a49be9f81337916b5fbe335c20d81c3af230',
    'tools/products.py':'19a6c42638d7e638dbf139a2b7e0bd2999a7be7685bccb8382c6233408a6bd96',
    'tools/editions.py':'61766a5152e1f9548649cfd5d7a4312b2201006b48649a2d6b2392eb09e413f1',
    CI:'23a3f6d6b0eb513f8be45bd748ce444de43cd9048ca36cffcd33dc0298008920',
    # Preview 14 reviewed against R52. Only preview.build changed from 13 to 14.
    'layout.json':'3199b31a24ef9042a133b3942f18f22b322c5887dd0d9cca6b57d525e50a2455',
    'contracts/editions.json':'91896984035fec6dbd407f3989967d68bd6b2256e3f51735c3eb377bfe095c51'
}
# R29/30/33/47 studies plus chamber -> rect-duct and rect-duct -> acoustic-ops.
GRAPH = '1c02203cfd05a628979f9127ada59384b7744005cea939d4848bf05850ca8a5c'
MODES = ['FAST','MODULE','RELEASE']
TRACES = {
    'YT-01': ('src/ui/wizard.01.inc.js', 'tests/yt-signal.py'),
    'YT-07': ('src/ui/view.03.inc.js', 'tests/yt-slot.py'),
    'IR169': ('src/ui/driver-input.01.inc.js', 'tests/vas-import.py'),
}
# Explicit roots, fast tests, deeper tests, additional engineering gates.
RULES = {
    'signal': ('ui/wizard.01.inc.js ui/wizard.05.inc.js core/bandpass.01.inc.js',
               'yt-signal.py','yt-lt.py analysis-lock.py journal.py bp-review.py',''),
    'elbow': ('ui/view.03.inc.js geometry/elbow.inc.js core/box.01.inc.js',
              'yt-slot.py','elbow.py elbow-sheets.py elbow-ribs.py oval-port.py driver-walls.py journal.py',''),
    'vas': ('ui/driver-input.01.inc.js ui/driver-input.03.inc.js',
            'vas-import.py','catalog.py driver-bank.py language.py journal.py','IR169-108'),
    'plates': ('core/plate-dkt.cjs geometry/panel-domain.inc.js core/flex.01.inc.js geometry/flex-view.01.inc.js',
               'plates.cjs panel-geometry.cjs','panel-loads.cjs plates-ui.py panel-behavior.py shapes.cjs driver-walls.py',
               'panel-geometry-all panels-34'),
    'sealed': ('core/sealed.cjs modules/box-sealed.cjs',
               'sealed.cjs','sealed-browser.py modules.cjs modules-browser.py cutoff.cjs','sealed120 worker47'),
    'vented': ('geometry/tube.cjs core/vented.cjs modules/box-vented.cjs core/boundary.cjs',
               'vented.cjs','port-flare.py port-gap-ui.py cutoff.cjs cutoff-ui.py modules.cjs modules-browser.py',
               'vented216 analytical144 worker47'),
    'ema': ('core/ema-graph.cjs core/ema-flow.cjs core/ema.cjs modules/box-ema.cjs',
            'ema.cjs','ema-browser.py ema-independent.py modules.cjs modules-browser.py','3B-independent worker47'),
    'duct': ('geometry/rect-duct.cjs core/duct-load.cjs core/duct-project.cjs',
             'duct.cjs yt-slot.py','duct-browser.py duct-transport.cjs elbow.py elbow-sheets.py elbow-ribs.py port-gap-ui.py '
             'cutoff.cjs ema.cjs ema-independent.py panel-geometry.cjs','3C-PC 3B-independent worker47'),
    'chambers': ('core/chambers.cjs core/chamber-plan.cjs core/chamber-circuit.cjs geometry/chambers.cjs '
                 'core/chamber-project.cjs core/bandpass.01.inc.js core/flex-worker.07.inc.js '
                 'core/passive.cjs core/passive-project.cjs geometry/passive.cjs core/radiator.01.inc.js',
                 'chambers.cjs chamber-browser.py passive.cjs passive-browser.py',
                 'chamber-transport.cjs chamber-geometry.py chamber-schema.py bp-review.py sealed.cjs ema.cjs duct.cjs '
                 'duct-transport.cjs panel-loads.cjs passive-transport.cjs','3D-PC 3D-legacy PR-PC PR-legacy worker47'),
    'taper': ('geometry/taper.cjs core/webster.cjs core/taper-plan.cjs core/taper.cjs core/taper-project.cjs '
              'core/horn.01.inc.js core/flex-worker.07.inc.js geometry/shape-editor.01.inc.js '
              'ui/plot.01.inc.js ui/frequency.inc.js',
              'taper.cjs taper-browser.py',
              'taper-schema.py taper-transport.cjs wave.cjs wave-transport.cjs wave-browser.py cutoff.cjs analysis-lock.py',
              '3E2-PC 3E2-legacy 3E-PC 3E-legacy worker47'),
    'rogozhin': ('geometry/rogozhin.cjs ui/rogozhin.inc.js ui/linear-study-r51.inc.js geometry/maze.01.inc.js geometry/fold.01.inc.js '
                 'geometry/drawings.01.inc.js geometry/mount.01.inc.js core/wave-project.cjs core/waveguide.cjs '
                 'ui/view.01.inc.js ui/view.03.inc.js ui/history.01.inc.js ui/application.04.inc.js',
                 'rogozhin.cjs rogozhin-browser.py','rogozhin-transport.cjs rog-taps-r48.py rog-taps-r48.cjs bend-r50.py bend-r50.cjs linear-r51.py linear-r51.cjs wave-menu-r52.py wave.cjs wave-browser.py '
                 'wave-transport.cjs taper-transport.cjs journal.py qw-driver.py qw-mouth.py','3E3-PC 3E2-PC 3E-PC worker47'),
    'qw-front': ('geometry/qw-front.cjs ui/qw-front.inc.js core/wave-project.cjs core/measurement.01.inc.js '
                 'geometry/fold.01.inc.js geometry/drawings.01.inc.js geometry/frame-sheets.inc.js '
                 'geometry/driver-wall.01.inc.js',
                 'qw-front.cjs qw-front-browser.py',
                 'qw-front-transport.cjs qw-driver.py qw-mouth.py wave.cjs wave-browser.py rogozhin-transport.cjs',
                 'R3-PC 3E-PC 3E3-PC worker47'),
    'line': ('core/line.01.inc.js core/line-worker.04.inc.js core/flex-worker.07.inc.js core/wave-cell.cjs '
             'geometry/wave-path.cjs core/wave-plan.cjs core/waveguide.cjs core/wave-project.cjs',
             'wave.cjs wave-browser.py qw-mouth.py qw-driver.py',
             'wave-transport.cjs wave-schema.py cutoff.cjs cutoff-ui.py duct.cjs chambers.cjs passive.cjs',
             '3E-PC 3E-legacy D28 worker47'),
}
# Mixed fragments or shared project, geometry and units cannot be bounded by a path alone.
SHARED = {'src/ui/wizard.05.inc.js','src/ui/plot.01.inc.js','src/ui/frequency.inc.js','src/geometry/shape-editor.01.inc.js','src/core/acoustic-ops.cjs','src/core/wave-cell.cjs','src/core/line.01.inc.js','src/core/flex.01.inc.js','src/core/box.01.inc.js',
          'src/core/bandpass.01.inc.js','src/ui/driver-input.03.inc.js'}
SMOKE = {'tests/builder.py','tests/physics.cjs','tests/browser.py'}
FULL = {'workflow:all','build+verify:all','Q1-history','Q1-types','regression50','golden52','worker47','IR169-108','sealed120',
        'vented216','analytical144','architecture','3B-independent','D28','panels-34','panel-geometry-all',
        '3C-PC','3D-PC','3D-legacy','PR-PC','PR-legacy','3E-PC','3E-legacy','3E2-PC','3E2-legacy','3E3-PC','R1-PC','R2-PC','R3-PC','panel-browser-matrix','offline-4-editions','RU-EN-json-csv-history','rights-and-integrity'}
BROWSERS = ['chromium','firefox','webkit']

def index():
    # Refuse to load changed planners. These routines only read assembly plans.
    for file, pin in PINS.items():
        path = ROOT / file
        if path.resolve() != path or sha256(path.read_bytes()).hexdigest() != pin:
            raise ValueError('review planner: '+file)
    sys.path.insert(0, str(ROOT/'tools'))
    import build, products, editions
    _, orders, files = build.load_sources()
    plans = {k: Counter(products.sources(orders['standard'], k)) for k in products.FEATURES}
    plans['Compact'] = Counter(list(editions.plan(editions.profiles()['Compact'])) + [products.LOCALE_JS, products.LOCALE_DATA, 'tools/compact-host.js'])
    plans['OCR-layout'] = Counter(orders['ocr'])
    edges = {}
    for file, data in files.items():
        if not file.endswith('.cjs'):
            continue
        code = data.decode('utf8')
        literal = editions.STATIC.findall(code)
        if len(literal) != len(re.findall(r'\brequire\s*\(',code)) or re.search(r'\bimport\b\s*[({*]',code):
            raise ValueError('unknown import: '+file)
        edges[file] = sorted(posixpath.normpath(posixpath.join(posixpath.dirname(file),d)) for d in literal)
    if sha256(json.dumps(edges,sort_keys=True).encode()).hexdigest() != GRAPH:
        raise ValueError('review changed CJS graph')
    if any(d not in edges for deps in edges.values() for d in deps):
        raise ValueError('missing dependency')
    return plans, edges

def inventory():
    tests = set(re.findall(r'tests/[\w-]+\.(?:py|cjs)', (ROOT/CI).read_text(encoding='utf8')))
    return tests | {'tests/q1-contract.cjs','tests/q1-selection.py','tests/r1-spl.cjs','tests/r1-spl-browser.py','tests/r1-transport.cjs','tests/r2-browser.py','tests/r2-variants.cjs','tests/r2-transport.cjs'} | {'tests/'+f for f in 'plates.cjs panel-geometry.cjs panel-loads.cjs panel-behavior.py plates-ui.py duct.cjs duct-browser.py duct-transport.cjs chambers.cjs chamber-transport.cjs chamber-geometry.py chamber-browser.py chamber-schema.py passive.cjs passive-browser.py passive-transport.cjs wave.cjs wave-browser.py wave-transport.cjs wave-schema.py taper.cjs taper-schema.py taper-browser.py taper-transport.cjs rogozhin.cjs rogozhin-transport.cjs rogozhin-browser.py rog-taps-r48.py rog-taps-r48.cjs bend-r50.py bend-r50.cjs linear-r51.py linear-r51.cjs wave-menu-r52.py qw-front.cjs qw-front-browser.py qw-front-transport.cjs'.split()}

def report(mode, files, state, fault=None):
    names = sorted({p.replace('\\','/').removeprefix('./') for p in files})
    why = []
    if fault or not names:
        why.append(fault or 'missing change list')
    plans, edges = state
    uses = {n:{k:p[n] for k,p in plans.items()} for n in names}
    impact = set(names)
    while True:
        extra = {n for n, dep in edges.items() if impact.intersection(dep)} - impact
        if not extra:
            break
        impact.update(extra)
    covered, direct, deep, groups, gates = set(), set(), set(), [], set()
    for group, (roots, fast, more, external) in RULES.items():
        match = impact.intersection('src/'+x for x in roots.split())
        if match:
            groups.append(group)
            covered.update(match)
            direct.update('tests/'+f for f in fast.split())
            deep.update('tests/'+f for f in more.split())
            gates.update(external.split())
    for n in names:
        if n not in covered or n in SHARED or not any(uses[n].values()):
            why.append('shared/unreviewed: '+n)
    # Repeated host/worker fragments need worker parity even if the changed source is unique.
    repeated = any(v>1 for p in uses.values() for v in p.values())
    if repeated:
        gates.add('worker47')
        direct.add('tests/sealed-browser.py')
    if impact.intersection(edges):
        direct.add('tests/sealed-architecture.cjs')
    contract = 'src/core/webster.cjs' in impact
    if contract:
        direct.add('tests/q1-contract.cjs')
        gates.add('Q1-types')
    if any(p.get('Compact') for p in uses.values()):
        direct.update(['tests/modules.cjs','tests/bundles.py'])
        deep.add('tests/editions-ui.py')
    try:
        all_tests = inventory()
    except (OSError, UnicodeError):
        why.append('unreadable CI workflow, manual full inventory required')
        all_tests = set()
    if not (direct | deep | SMOKE) <= all_tests:
        why.append('review test inventory')
    support = {'tests/q1_history.py','tests/browser.py','tools/q1/history.py',
               'tools/q1/webster-contract.cjs','tools/q1/type-probes.cjs','tools/q1/tsconfig.json',
               'package.json','package-lock.json'}
    missing = sorted(n for n in all_tests | support if not (ROOT/n).is_file() or (ROOT/n).is_symlink())
    if missing:
        why.append('unavailable test or prerequisite: '+', '.join(missing))
    effective = 'RELEASE' if why else mode
    tests = direct | SMOKE
    if effective!='FAST':
        tests.update(deep)
    if effective=='RELEASE':
        tests.update(all_tests)
        gates.update(FULL)
    web = any(p.startswith(('src/ui/','src/geometry/')) and not p.endswith('.cjs')
              or 'worker' in p or p.endswith(('.html','.css')) for p in impact)
    return dict(schema='iris.q0.selection/1',reportOnly=True,executesTests=False,canSkip=False,
                requested=mode,effective=effective,widenedBecause=why,paths=names,uses=uses,
                consumers=sorted(impact-set(names)),groups=groups,repeated=repeated,
                direct=sorted(direct),tests=sorted(tests),
                engineeringGates=sorted(gates if effective!='FAST' else set()),
                prerequisites=['audit','build affected products','verify artifact hashes','install test dependencies'],
                browsers=BROWSERS if web or effective=='RELEASE' else ['chromium'],
                typeChecks=['npm run q1:types'] if contract or effective=='RELEASE' else [],
                missing=missing,reuseResults=False,cacheKey=None,
                cache='uncached' if effective=='RELEASE' else 'no cache decisions')

def selftest(state):
    plans, edges = state
    def ask(*names, mode='FAST'):
        return report(mode,names,state)
    def must(ok, name):
        if not ok:
            raise ValueError('failed: '+name)
    for dep in ('src/ui/locale28.inc.js','src/ui/locale28.json'):
        locale = ask(dep)
        must(locale['effective']=='RELEASE' and not locale['canSkip'] and
             all(locale['uses'][dep][k]==1 for k in ['Full','Car','Home','Compact']),
             'review locale dependencies in all offline products')
    observed = {}
    for tag,(path,test) in TRACES.items():
        r=ask(path)
        must(test in r['direct'] and test in r['tests'] and r['effective']=='FAST' and
             r['browsers']==BROWSERS and not r['canSkip'], tag)
        observed[tag] = dict(path=path,test=test,selected=r['tests'])
    r=ask('src/core/line.01.inc.js')
    must([r['uses'][r['paths'][0]][k] for k in ['Full','Car','Home','Compact']]==[3,3,2,0] and
         r['effective']=='RELEASE','line')
    r=ask(r'src\geometry\tube.cjs',mode='MODULE')
    must('src/core/vented.cjs' in r['consumers'] and 'src/modules/box-ema.cjs' in r['consumers'] and
         set(r['groups'])=={'vented','ema','duct','chambers'} and 'tests/ema-independent.py' in r['tests'] and
         r['repeated'] and r['effective']=='MODULE' and 'worker47' in r['engineeringGates'],'tube to EMA')
    duct=ask('src/geometry/rect-duct.cjs',mode='MODULE')
    must(duct['effective']=='MODULE' and '3C-PC' in duct['engineeringGates'] and
         {'tests/duct.cjs','tests/duct-browser.py','tests/duct-transport.cjs','tests/elbow-sheets.py'}<=set(duct['tests']) and
         'src/modules/box-ema.cjs' in duct['consumers'] and 'src/core/duct-project.cjs' in duct['consumers']
         and [duct['uses'][duct['paths'][0]][k] for k in ['Full','Car','Home','Compact']]==[2,2,2,0],
         'duct to geometry, host, worker and box.ema')
    pr=ask('src/geometry/passive.cjs',mode='MODULE')
    must(pr['effective']=='MODULE' and 'PR-PC' in pr['engineeringGates'] and
         'src/core/chambers.cjs' in pr['consumers'] and 'src/core/passive-project.cjs' in pr['consumers'] and
         {'tests/passive.cjs','tests/passive-transport.cjs','tests/passive-browser.py'}<=set(pr['tests']) and
         [pr['uses'][pr['paths'][0]][k] for k in ['Full','Car','Home','Compact']]==[2,2,2,0],
         'passive geometry, plenum, main and worker')
    chamber=ask('src/geometry/chambers.cjs',mode='MODULE')
    must(chamber['effective']=='MODULE' and '3D-PC' in chamber['engineeringGates'] and
         '3D-legacy' in chamber['engineeringGates'] and 'src/core/chambers.cjs' in chamber['consumers'] and
         {'tests/chambers.cjs','tests/chamber-browser.py','tests/chamber-transport.cjs',
          'tests/chamber-geometry.py','tests/physics.cjs'}<=set(chamber['tests']) and
         [chamber['uses'][chamber['paths'][0]][k] for k in ['Full','Car','Home','Compact']]==[2,2,2,0],
         'chamber geometry to plan, engine, host and worker')
    a=ask('src/core/plate-dkt.cjs',mode='MODULE')
    must('tests/panel-loads.cjs' in a['tests'] and 'tests/ema.cjs' not in a['tests'] and
         not a['uses'][a['paths'][0]]['Compact'],'plates')
    wave=ask('src/geometry/wave-path.cjs',mode='MODULE')
    must(wave['effective']=='MODULE' and {'3E-legacy','3E-PC','worker47'}<=set(wave['engineeringGates'])
         and {'tests/wave.cjs','tests/wave-browser.py','tests/wave-schema.py','tests/wave-transport.cjs',
              'tests/qw-mouth.py','tests/qw-driver.py'}<=set(wave['tests'])
         and {'src/core/wave-plan.cjs','src/core/waveguide.cjs','src/core/wave-project.cjs'}<=set(wave['consumers'])
         and [wave['uses'][wave['paths'][0]][k] for k in ['Full','Car','Home','Compact']]==[2,2,2,0],
         'guide headless, main and worker')
    taper=ask('src/geometry/taper.cjs',mode='MODULE')
    must(taper['effective']=='MODULE' and {'3E2-PC','3E2-legacy','3E-PC','worker47'}<=set(taper['engineeringGates'])
         and {'tests/taper.cjs','tests/taper-browser.py','tests/taper-schema.py','tests/taper-transport.cjs',
              'tests/wave.cjs','tests/physics.cjs'}<=set(taper['tests'])
         and {'src/core/taper-plan.cjs','src/core/webster.cjs','src/core/taper.cjs',
              'src/core/taper-project.cjs'}<=set(taper['consumers'])
         and 'tests/taper.cjs' in wave['tests']
         and [taper['uses'][taper['paths'][0]][k] for k in ['Full','Car','Home','Compact']]==[2,2,2,0],
         'taper profiles to SI motor, host and worker')
    front=ask('src/geometry/qw-front.cjs',mode='MODULE')
    must('R3-PC' in front['engineeringGates'] and not front['canSkip'] and
         'src/core/wave-project.cjs' in front['consumers'] and
         {'tests/qw-front.cjs','tests/qw-front-browser.py','tests/qw-front-transport.cjs'}<=set(front['tests']) and
         [front['uses'][front['paths'][0]][k] for k in ['Full','Car','Home','Compact']]==[2,2,2,0],
         'front QW returns share geometry between main and worker, absent from Compact')
    guide=ask('src/geometry/rogozhin.cjs',mode='MODULE')
    must(guide['effective']=='MODULE' and '3E3-PC' in guide['engineeringGates']
         and {'tests/rogozhin.cjs','tests/rogozhin-browser.py','tests/rogozhin-transport.cjs',
              'tests/rog-taps-r48.py','tests/rog-taps-r48.cjs','tests/bend-r50.py','tests/bend-r50.cjs','tests/linear-r51.py','tests/linear-r51.cjs','tests/wave-menu-r52.py',
              'tests/wave.cjs','tests/wave-browser.py'}<=set(guide['tests'])
         and [guide['uses'][guide['paths'][0]][k] for k in ['Full','Car','Home','Compact']]==[1,1,1,0],
         'Rogozhin geometry to Full, Car and Home, no extra Compact code')
    cell=ask('src/core/wave-cell.cjs')
    must(cell['effective']=='RELEASE' and
         [cell['uses'][cell['paths'][0]][k] for k in ['Full','Car','Home','Compact']]==[3,3,2,0],
         'shared optimized trunk, host and worker')
    must(ask('src/core/acoustic-ops.cjs')['effective']=='RELEASE','shared phasors')
    typed=ask('src/core/webster.cjs')
    must(typed['effective']=='FAST' and 'tests/q1-contract.cjs' in typed['direct']
         and typed['typeChecks']==['npm run q1:types'] and not typed['reuseResults'],
         'Webster SI contract')
    for path,test in [('src/ui/wizard.05.inc.js','tests/yt-signal.py'),
                      ('src/ui/driver-input.03.inc.js','tests/vas-import.py')]:
        common=ask(path)
        must(common['effective']=='RELEASE' and test in common['direct'],'shared handler '+path)
    pair=ask(*(p for p,_ in TRACES.values()))
    must(all(t in pair['direct'] for _,t in TRACES.values()),'union')
    for n in ('layout.json','src/modules/registry.cjs','src/ui/project.01.inc.js','contracts/vented-si.schema.json',
              'src/core/project-basis.cjs','src/geometry/airbox.cjs','unknown','../outside'):
        must(ask(n)['effective']=='RELEASE',n)
    release=ask('src/core/sealed.cjs',mode='RELEASE')
    must(not ask()['canSkip'] and ask()['effective']=='RELEASE' and release['cache']=='uncached'
         and release['browsers']==BROWSERS and inventory()<=set(release['tests'])
         and all((ROOT/n).is_file() for n in release['tests']),'uncached release')
    must(report('FAST',['layout.json'],({},{}),'pin mismatch')['effective']=='RELEASE','fault')
    return dict(reportOnly=True,traces=observed,cjsFiles=len(edges),edges=sum(map(len,edges.values())),
                uses={k:sum(v.values()) for k,v in plans.items()},fullEntries=len(release['tests']),
                tube=r,plate=a,duct=duct,chamber=chamber,passive=pr,wave=wave,taper=taper,rogozhin=guide,ok=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode',choices=MODES+['selftest'])
    parser.add_argument('paths',nargs='*')
    args=parser.parse_args()
    try:
        data=index()
    except (ValueError, OSError, ImportError, KeyError, TypeError, RuntimeError, IndexError) as error:
        if args.mode=='selftest':
            raise
        result=report(args.mode,args.paths,({},{}),'unresolved graph: '+str(error))
    else:
        result=selftest(data) if args.mode=='selftest' else report(args.mode,args.paths,data)
    print(json.dumps(result,indent=2,ensure_ascii=False))
