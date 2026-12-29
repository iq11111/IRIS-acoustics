"""R2 desktop entry test. No page internals are used to produce a project or a curve."""
import argparse
import copy
import csv
import hashlib
from importlib import import_module
import io
import json
import os
from pathlib import Path
import re
import time

from playwright.sync_api import expect, sync_playwright
import browser
from browser import local_app, download
import journal

ui = import_module("driver-shape")
tick = ui.tick
PRIOR = {
    "703df7cdd624accd90f5c5895c6f09d0d7b531be0912a5fcb6a95834a4d263d2",
    "e339187a0b190a66561614ceba55f4485856fc3dd6f52f32487b9aa9801370c9",
}
ORIGINAL = "7f8b6205392902a70600473fa2783116e56e1b1b62b886cfbc95ac724b1a1f1d"
WRONG = "0f91ad992cbfaee8e2eed375197fa6e37a585b114cf0e0b116a81a8175406866"
TESTS = Path(__file__).resolve().parent


def app_fixture():
    base = json.loads((TESTS/"r1-pair.json").read_bytes())
    base['params'].update(project="A • IRIS R2", twin21=None, rated21=4, pl=186, py=300, px=480)
    return base


def out(f, content):
    if dest:
        (dest/f).write_bytes(content)


def emit(f, content):
    out(f, (json.dumps(content, ensure_ascii=False, indent=2)+"\n").encode())


def note(key, value):
    print(key, value, flush=True)
    results[key] = value


def shot(p, name, selector=".plot"):
    if dest:
        p.locator(selector).first.screenshot(path=dest/(name+".png"), animations="disabled", timeout=30000)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def read(p):
    return json.loads(download(p))


def snap(p, key):
    doc, raw = read(p), download(p, "csv")
    emit(key+".json", doc)
    out(key+".csv", raw)
    q = doc['params']
    note(key, {**{n: q.get(n) for n in ["vent","fold","w","h","d","pl","flare29","volts","fs"]},
               'drivers': 2 if q.get('twin21') else 1, 'csv':sha(raw)})
    assert len(raw.splitlines()) >= 514
    return doc, raw


def put(p, k, v):
    field = p.locator('#v_'+k)
    field.fill(str(v))
    field.press("Tab")
    tick(p)


def click(p, selector):
    p.click(selector)
    tick(p)


def plot(p, k):
    click(p, '#curves [data-k="'+k+'"]')


def box(p):
    click(p, '#go20_box')
    if p.locator('#box10_size').is_visible():
        click(p, '#box10_size')


def load(p, doc):
    ui.opening(p, doc)
    box(p)


def seed(p):
    p.click('#iwProject')
    p.click('#iwClose')
    load(p, app_fixture())
    put(p, 'w', 956)
    p.select_option('#driverCount29','2')
    tick(p)
    p.get_by_role('button',name='Порт',exact=True).first.click()
    put(p,'pl',217)
    click(p,'#bellPreset29')
    box(p)
    plot(p,'db')
    click(p,'#compare')
    click(p,'#z20_31')
    doc, raw = snap(p,'A')
    assert doc['params']['flare29']=={'in':12,'out':12} and sha(raw)==ORIGINAL
    return doc, raw


def expect_same(a,b):
    assert a[0]['params'] == b[0]['params'], [k for k in a[0]['params'].keys()|b[0]['params'].keys()
                                              if a[0]['params'].get(k)!=b[0]['params'].get(k)]
    assert a[1] == b[1], (sha(a[1]),sha(b[1]))


def replay(p, historical):
    a=seed(p)
    plot(p,'exc')
    assert not p.locator('#scale31').is_visible()
    click(p,'#sealed')
    box(p)
    put(p,'h',532)
    put(p,'d',404)
    p.select_option('#driverCount29','1')
    tick(p)
    b=snap(p,'B')
    click(p,'#vented')
    back=snap(p,'back-A')
    shot(p,'return')
    p.keyboard.press('Control+z')
    tick(p)
    undo=snap(p,'undo-B')
    p.keyboard.press('Control+Shift+z')
    tick(p)
    redo=snap(p,'redo-A')
    expect_same(undo,b)
    expect_same(redo,back)
    load(p,b[0])
    click(p,'#vented')
    opened=snap(p,'reopen-A')
    expect_same(opened,back)
    if historical:
        bad=back[0]['params']
        assert bad['h']==532 and bad['d']==404 and not bad.get('twin21') and sha(back[1])==WRONG
        assert 'workspaceR2' not in b[0]
        note('witness','historical defect reproduced')
        return
    expect_same(back,a)
    assert len(b[0]['workspaceR2']['slots'])==1
    assert b[0]['workspaceR2']['stored']['vented']['params']==a[0]['params']
    assert opened[0]['workspaceR2']['stored']['sealed']['params']==b[0]['params']
    click(p,'#qw')
    expect(p.locator('#toast')).to_contain_text('одну головку')
    expect_same(snap(p,'noImplicitDownmix'),a)
    click(p,'#sealed')
    click(p,'#qw')
    expect(p.locator('#keyNow')).to_contain_text('ЧВ')
    q=snap(p,'qw')
    click(p,'#vented')
    expect_same(snap(p,'qw-A'),a)
    click(p,'#qw')
    expect_same(snap(p,'back-qw'),q)
    click(p,'#sealed')
    expect_same(snap(p,'back-B'),b)
    note('witness','fixed · exact project and CSV, safe single-driver QW and independent saved pair')


def attach(p,doc):
    with p.expect_file_chooser() as file:
        p.click('#importR2')
    file.value.set_files(dict(name='third.json', mimeType='application/json',buffer=json.dumps(doc).encode()))
    tick(p)


def edit(p):
    click(p,'#go20_speaker')
    click(p,'#s9_ts')
    put(p,'fs',43)
    click(p,'#go20_signal')
    if not p.locator('#v_volts').is_visible():
        click(p,'#unit21')
    put(p,'volts',6)
    put(p,'dist',2)
    box(p)


def painted(p):
    # Check rendered data pixels at canvas resolution, not just legend labels.
    return p.locator('#graph').evaluate("""el=>{
      const buf=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
      const rgb=['ef5724','345ea8','007266','933ba3','ff814a','81b5ff','5ee7c9','d8a4ff'];
      const counts=rgb.map(()=>0),lookup=new Map(rgb.map((k,i)=>[parseInt(k,16),i]));
      for(let j=0;j<buf.length;j+=4){
        const i=lookup.get(buf[j]*65536+buf[j+1]*256+buf[j+2]);
        if(i!==undefined&&buf[j+3]===255)counts[i%4]++;
      }
      return counts.slice(0,4);
    }""")


def lock(p,k,lo,hi):
    plot(p,k)
    p.focus('#limitR2')
    p.press('#limitR2','Enter')
    p.fill('#minR2',str(lo).replace('.',','))
    p.fill('#maxR2',str(hi))
    p.press('#maxR2','Enter')
    tick(p)
    expect(p.locator('#deskR2')).to_have_count(0)
    check_scale(p,(lo,hi))


def check_scale(p, limits):
    b=p.locator('#limitR2')
    expect(b).to_have_attribute('aria-pressed',str(bool(limits)).lower())
    if limits:
        assert [float(b.get_attribute(k)) for k in ('data-low','data-high')]==list(limits)


def assess_readings(p,saved):
    pins=p.locator('.r2-pin:visible').all_inner_texts()
    assert len(pins)==3,pins
    frequency=100.0
    m={'db':1,'spl':2,'z':3,'exc':4,'power':6,'phase':7,'gd':8}
    counts={}
    for k,column in m.items():
        plot(p,k)
        readings=p.locator('.r2-pin:visible').all_inner_texts()
        for name,raw,txt in zip('ABC',saved,readings,strict=True):
            table=csv.reader(io.StringIO(raw.decode('utf-8-sig')),delimiter=';')
            row=list(table)[257]
            assert float(row[0].replace(',','.'))==frequency
            v=float(row[column].replace(',','.'))
            val=float(re.search(r'^(-?[\d.,]+)',txt.split(' · ')[-1]).group(1).replace(',','.'))
            assert name==txt[0] and abs(v-val)<=.00501,(name,k,txt,v,val)
        counts[k]=painted(p)
        assert min(counts[k])>0,(k,counts[k])
        if k in ('db','exc','z'):
            shot(p,'four-'+k)
    note('visible pixels · active/A/B/C',counts)


def compare(p):
    a=seed(p)
    assert a[0]['workspaceR2']['slots'][0]['id']=='A'
    third=app_fixture()
    third['params'].update(project="Independent C",fs=29,pl=166,w=776,h=565,px=580,py=392,volts=14)
    load(p,third)
    expect(p.locator('#keyOld')).to_be_hidden()
    c=snap(p,'independent')
    assert 'workspaceR2' not in c[0]
    load(p,a[0])
    click(p,'#sealed')
    put(p,'h',532)
    put(p,'d',404)
    p.select_option('#driverCount29','1')
    tick(p)
    edit(p)
    b=snap(p,'before-pinB')
    q=b[0]['params']
    assert q['fs']==43 and q['dist']==2 and q['volts']==6
    click(p,'#manageR2')
    p.fill('#labelR2','Closed 6 V')
    click(p,'#pinR2')
    expect(p.locator('#removeR2B')).to_be_visible()
    attach(p,c[0])
    expect(p.locator('#removeR2C')).to_be_visible()
    expect(p.locator('#pinR2')).to_have_count(0)
    shot(p,'desk','#deskR2')
    p.keyboard.press('Escape')
    tick(p)
    pinned=snap(p,'pins')
    expect_same(pinned,b)
    original=pinned[0]['workspaceR2']['slots']
    assert [s['project']['params'] for s in original]==[t[0]['params'] for t in (a,b,c)]
    click(p,'#vented')
    expect_same(snap(p,'restore-driver-A'),a)
    put(p,'d',490)
    click(p,'#go20_signal')
    if not p.locator('#v_volts').is_visible():
        click(p,'#unit21')
    put(p,'volts',8)
    put(p,'dist',1.5)
    box(p)
    live=snap(p,'active-D')
    assert live[0]['workspaceR2']['slots']==original and live[1]!=a[1]
    expect(p.locator('#conditionsR2')).to_contain_text('различаются')
    expect(p.locator('#graphValue')).not_to_contain_text('Δ')
    assess_readings(p,[t[1] for t in (a,b,c)])
    plot(p,'air')
    expect(p.locator('[data-pin="B"]')).to_contain_text('нет величины')
    click(p,'#sealed')
    expect(p.locator('#graphValue')).to_contain_text('нет величины')
    expect_same(snap(p,'restore-driver-B'),b)
    click(p,'#vented')
    expect_same(snap(p,'return-D'),live)
    click(p,'#manageR2')
    click(p,'#removeR2B')
    p.keyboard.press('Escape')
    tick(p)
    assert [s['id'] for s in read(p)['workspaceR2']['slots']]==['A','C']
    for keys,ids in [('Control+z','ABC'),('Control+Shift+z','AC'),('Control+z','ABC')]:
        p.keyboard.press(keys)
        tick(p)
        doc=read(p)
        assert doc['workspaceR2']['slots']==[s for s in original if s['id'] in ids]
    load(p,live[0])
    assert read(p)==live[0]
    scales=dict(db=(-9.5,1.5),exc=(0,2),z=(0,17),gd=(-1,4))
    for k,limits in scales.items():
        plot(p,k)
        check_scale(p,None)
        lock(p,k,*limits)
        expect(p.locator('#outsideR2')).to_be_visible()
    plot(p,'db')
    click(p,'#limitR2')
    p.fill('#minR2','18')
    click(p,'#applyR2')
    expect(p.locator('#warningR2')).to_contain_text('границы')
    p.keyboard.press('Escape')
    check_scale(p,scales['db'])
    shot(p,'range')
    frozen=snap(p,'scales')
    expect_same(frozen,live)
    assert frozen[0]['workspaceR2']['axes']=={k:list(v) for k,v in scales.items()}
    # Optional X limit takes the same physical frequency presets as #band.
    # Manual analysis stays shared even outside the visible graph.
    p.select_option('#band','1000')
    click(p,'#limitR2')
    p.select_option('#endR2','200')
    click(p,'#applyR2')
    expect(p.locator('#band')).to_have_value('200')
    p.fill('#freq','320.1')
    p.press('#freq','Tab')
    tick(p)
    expect(p.locator('#outsideR2')).to_contain_text('→')
    expect(p.locator('#graphValue')).to_contain_text('Вне шкалы')
    plot(p,'exc')
    expect(p.locator('#band')).to_have_value('1000')
    plot(p,'db')
    expect(p.locator('#band')).to_have_value('200')
    locked=snap(p,'locked-xy')
    assert locked[0]['workspaceR2']['axes']['db']==[-9.5,1.5,200]
    assert locked[0]['params']['analysis29']['manual']==320.1
    assert locked[0]['workspaceR2']['slots']==original and locked[1]==live[1]
    p.select_option('#band','500')
    tick(p)
    assert read(p)['workspaceR2']['axes']['db']==[-9.5,1.5,500]
    expect(p.locator('#outsideR2')).not_to_contain_text('→')
    load(p,locked[0])
    plot(p,'db')
    expect(p.locator('#band')).to_have_value('200')
    expect(p.locator('#outsideR2')).to_contain_text('→')
    click(p,'#sealed')
    assert read(p)['params']['analysis29']['manual']==320.1
    expect(p.locator('#band')).to_have_value('200')
    click(p,'#vented')
    expect(p.locator('#band')).to_have_value('200')
    expect(p.locator('#freq')).to_have_attribute('data-hz','320.1')
    load(p,frozen[0])
    put(p,'h',512)
    for k in scales:
        plot(p,k)
        check_scale(p,scales[k])
    click(p,'#limitR2')
    click(p,'#autoR2')
    check_scale(p,None)
    p.keyboard.press('Control+z')
    tick(p)
    check_scale(p,scales['gd'])
    plot(p,'db')
    click(p,'#zAuto31')
    check_scale(p,None)
    expect(p.locator('#zDb31')).to_be_enabled()
    plot(p,'z')
    check_scale(p,scales['z'])
    mobile(p)
    note('comparison','exact slots, JSON, T/S, signal, scales, undo, RU/EN, 100 Hz cursor vs separate CSV')


def mobile(p):
    click(p,'#irisLang29')
    expect(p.locator('html')).to_have_attribute('lang','en')
    expect(p.locator('#limitR2')).to_have_attribute('aria-label',re.compile('Impedance'))
    expect(p.locator('#conditionsR2')).to_contain_text('Different conditions')
    for w in [393,320]:
        p.set_viewport_size(dict(width=w,height=820))
        tick(p)
        if not p.locator('#manageR2').is_visible():
            click(p,'#go20_analysis')
        p.locator('#manageR2').scroll_into_view_if_needed()
        p.focus('#manageR2')
        p.press('#manageR2','Space')
        expect(p.locator('#deskR2')).to_be_visible()
        expect(p.locator('#titleR2')).to_have_text('Compare projects')
        a=p.locator('#deskR2').evaluate('e=>[e.scrollWidth,e.clientWidth,e.offsetWidth,innerWidth]')
        assert a[0]<=a[1]+1 and a[2]<=a[3],a
        shot(p,'en-menu-'+str(w),'#deskR2')
        p.keyboard.press('Escape')
        p.press('#limitR2','Enter')
        expect(p.locator('#titleR2')).to_contain_text('Impedance')
        p.keyboard.press('Escape')
        tick(p)
        for s in ['#manageR2','#limitR2','#compare','.plot','#conditionsR2','#graph']:
            box=p.locator(s).first.bounding_box()
            assert box and box['x']>=-1 and box['x']+box['width']<=w+1,(w,s,box)
        shot(p,'en-plot-'+str(w))
    p.set_viewport_size(dict(width=1500,height=980))
    click(p,'#irisLang29')
    expect(p.locator('html')).to_have_attribute('lang','ru')


def persistence(p):
    p.click('#iwProject')
    p.click('#iwClose')
    # No extension in legacy projects. It is not introduced simply by opening.
    base=app_fixture()
    base['params']['project']='Journal R2'
    load(p,base)
    first=snap(p,'classic')
    assert 'workspaceR2' not in first[0]
    click(p,'#compare')
    click(p,'#sealed')
    put(p,'d',456)
    lock(p,'exc',0,8)
    saved=snap(p,'point')
    click(p,'#backup21')
    journal.wait_history(p)
    group=p.locator('#b21list [data-project="Journal R2"]')
    if not group.evaluate('el=>el.open'):
        group.locator('summary').click()
    point=group.locator('.b21step[aria-current="true"]')
    expect(point).to_have_count(1)
    uid=point.get_attribute('data-id')
    p.keyboard.press('Escape')
    put(p,'d',560)
    click(p,'#compare')
    click(p,'#backup21')
    journal.wait_history(p)
    if not group.evaluate('el=>el.open'):
        group.locator('summary').click()
    target=group.locator('.b21step[data-id="'+uid+'"]')
    expect(target).to_have_attribute('aria-current','false')
    target.click()
    expect(target).to_have_attribute('aria-current','true')
    with p.expect_download() as job:
        p.click('#b21json')
    assert json.loads(job.value.path().read_bytes())==saved[0]
    p.keyboard.press('Escape')
    p.reload()
    expect(p.locator('#v_d')).to_have_value('456')
    expect(p.locator('#keyOld')).to_be_visible()
    plot(p,'exc')
    check_scale(p,(0,8))
    revived=snap(p,'revived')
    assert revived==saved
    click(p,'#vented')
    expect_same(snap(p,'history-vented'),first)
    click(p,'#manageR2')
    wrong=copy.deepcopy(first[0])
    wrong['moduleVersions']={'future.car':9}
    attach(p,wrong)
    expect(p.locator('#warningR2')).to_contain_text('future.car')
    expect(p.locator('#removeR2B')).to_have_count(0)
    p.keyboard.press('Escape')
    before=read(p)
    invalid=copy.deepcopy(saved[0])
    invalid['workspaceR2']['slots'][0]['project']['workspaceR2']=copy.deepcopy(saved[0]['workspaceR2'])
    ui.opening(p,invalid,False)
    expect(p.locator('#toast')).to_contain_text('Не удалось открыть')
    assert read(p)==before
    # A valid leaf must not shadow the active alignment in the parked bank.
    conflict=copy.deepcopy(saved[0])
    active={k:v for k,v in conflict.items() if k!='workspaceR2'}
    assert not active['params']['vent']
    conflict['workspaceR2']['stored']['sealed']=active
    ui.opening(p,conflict,False)
    expect(p.locator('#toast')).to_contain_text('Conflicting variants')
    assert read(p)==before
    # Restore a raw schema-0 file after another project. No stale pin or bank.
    classic={k:v for k,v in base.items() if k not in ('schemaVersion','format')}
    classic['params']['project']='IRIS classic'
    load(p,classic)
    expect(p.locator('#keyOld')).to_be_hidden()
    plot(p,'exc')
    check_scale(p,None)
    legacy=read(p)
    assert 'workspaceR2' not in legacy and legacy['params']['project']=='IRIS classic'
    note('history','selected snapshot, downloaded history JSON and reload exact, invalid leaf/module blocked, classic project independent')


def wizard(p):
    p.click('#iwProject')
    p.click('#iwClose')
    load(p,app_fixture())
    click(p,'#compare')
    click(p,'#sealed')
    lock(p,'gd',-20,38)
    original=read(p)
    for keep in (True,False):
        p.click('#start20')
        expect(p.locator('#iw20')).to_be_visible()
        click(p,'#iwClear')
        values=dict(name='Second build',fs=34,vas=39,qms=5,qes=.41,re=3.2,
                    sd=330,le=.5,pe=150,xmax=8,volts=2.83)
        for k,v in values.items():
            p.fill(f'#iw20 [data-w="{k}"]',str(v))
        p.click('#iwNext')
        p.click('#iw20 [data-kind="sealed"]')
        p.click('#iwNext')
        p.click('#iwSkip')
        expect(p.locator("#iwNext")).to_have_text("Построить короб",timeout=30000)
        expect(p.locator('#keepR2')).to_be_checked()
        if not keep:
            p.uncheck('#keepR2')
        else:
            p.locator('#keepR2').scroll_into_view_if_needed()
            shot(p,'carry','#iw20')
        click(p,'#iwNext')
        expect(p.locator('#keyNow')).to_contain_text('ЗЯ')
        built=read(p)
        assert built['params']['name']=='Second build' and built['params']['volts']==2.83
        if keep:
            w=built['workspaceR2']
            assert not w['stored'] and w['axes']==original['workspaceR2']['axes']
            assert w['slots']==original['workspaceR2']['slots']
            click(p,'#manageR2')
            click(p,'#pinR2')
            expect(p.locator('#removeR2B')).to_be_visible()
            p.keyboard.press('Escape')
            slots=read(p)['workspaceR2']['slots']
            assert slots[0]==w['slots'][0] and slots[1]['project']['params']==built['params']
        else:
            assert 'workspaceR2' not in built
            expect(p.locator('#keyOld')).to_be_hidden()
    note('wizard','new project keeps only pins and scales with explicit option, clean start works')


def layouts(p):
    p.click('#iwProject')
    p.click('#iwClose')
    load(p,app_fixture())
    versions={}
    for k in ('vented','sealed','horn','qw','bh','bp422','bp622','passive25'):
        box(p)
        click(p,'#'+k)
        expect(p.locator('#'+k)).to_have_attribute('aria-pressed','true')
        versions[k]=snap(p,'first-'+k)
        if k=='bp622':
            click(p,'#compare')
    assert len(versions['passive25'][0]['workspaceR2']['stored'])==7
    click(p,'#nosov26')
    expect(p.locator('#orthoScene27')).to_be_visible()
    p.press('#o27_freq','ArrowRight')
    click(p,'[data-enclosure27="sealed"]')
    expect(p.locator('#sealed')).to_have_attribute('aria-pressed','true')
    for k in versions:
        box(p)
        click(p,'#'+k)
        restored=snap(p,'again-'+k)
        before=versions[k][0]['params'].copy()
        before['analysis29']=restored[0]['params']['analysis29']
        assert restored[0]['params']==before,(k,[f for f in set(restored[0]['params'])|set(before) if before.get(f)!=restored[0]['params'].get(f)])
        assert restored[1]==versions[k][1]
        expect(p.locator('#keyOld')).to_contain_text('БП-6')
    saved=read(p)
    load(p,saved)
    assert read(p)==saved
    click(p,'#nosov26')
    expect(p.locator('#orthoScene27')).to_be_visible()
    assert float(p.input_value('#o27_freq'))==saved['params']['analysis29']['ortho']
    click(p,'[data-enclosure27="passive25"]')
    expect_same(snap(p,'ortho-leave'),(saved,versions['passive25'][1]))
    note('routes','eight alignments, BP6 pin, ORTHO, manual cursor and reopen')


def run(case,p):
    p.on('pageerror',lambda e:print("browser error",str(e)[:140],flush=True))
    p.set_default_timeout(11500)
    try:
        if case=='wizard':
            wizard(p)
        elif case=='layouts':
            layouts(p)
        elif case=='replay':
            replay(p,args.expect_old)
        elif case=='compare':
            compare(p)
        elif case=='persistence':
            persistence(p)
    except Exception:
        print('Visible notices',p.locator('#toast,#warningR2').all_text_contents(),flush=True)
        if dest:
            p.screenshot(path=dest/'failure.png',animations='disabled')
        raise


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--html',type=Path,default=Path('dist')/browser.HTML)
    parser.add_argument('--evidence',type=Path)
    parser.add_argument('--case',choices=['replay','compare','persistence','wizard','layouts','all'],default='all')
    parser.add_argument('--expect-old',action='store_true')
    args=parser.parse_args()
    dest=args.evidence
    if dest:
        dest.mkdir(parents=True,exist_ok=True)
    browser.HTML=args.html.name
    results={}
    note('html',sha(args.html.read_bytes()))
    if args.expect_old:
        assert args.case=='replay' and results['html'] in PRIOR
    start=time.monotonic()
    with sync_playwright() as pw,pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH')) as b:
        note('chromium',b.version)
        cases=['replay','compare','persistence','wizard','layouts'] if args.case=='all' else [args.case]
        for c in cases:
            with local_app(b,args.html.parent) as page:
                run(c,page)
    note('seconds',round(time.monotonic()-start,3))
    emit('results.json',results)
