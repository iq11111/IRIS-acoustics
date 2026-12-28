"""D28-63. Run after tools/web.py with python3 tests/cutoff-ui.py chromium firefox webkit.
Use UI downloads, not application globals. No external service or user input.
"""
import csv
import hashlib
import importlib
import io
import json
import math
import re
import sys
from playwright.sync_api import sync_playwright, expect
from browser import download
ui = importlib.import_module('editions-ui')
shape = importlib.import_module('driver-shape')
HALF = -10 * math.log10(2)
# Expected values are from a separate pressure / complex impedance calculation.
# More precise comparisons use the actual digital samples in the CSV or SI file.
CASES = {
    'large': (52., .30, 58.2, 100., 250., 0., 0., 153.0, None),
    'open': (14., .33, 30., 50., 280., 0., 0., None, 'F3_OPEN_LOW'),
    'split': (14., .33, 30., 65., 270., 0., 0., 11.3, 'F3_SPLIT'),
    'hp': (52., .30, 58.2, 100., 250., 60., 0., 155.8, None),
    'lp': (52., .30, 58.2, 100., 250., 0., 90., None, 'F3_NOT_REACHED'),
}
def root(rows):
    assert len(rows) == 513 and rows[0][0] == 10 and rows[-1][0] == 1000
    if rows[0][1] >= HALF:
        return None
    for (a, x), (b, y) in zip(rows, rows[1:]):
        if x < HALF <= y:
            return math.exp(math.log(a) + (math.log(b)-math.log(a)) * (HALF-x)/(y-x))

def check(expected, value, tol):
    if expected is None:
        assert value is None, value
    else:
        assert value is not None and abs(expected - value) <= tol, (expected, value, tol)

def num(s):
    if '—' in s:
        return None
    return float(re.search(r'[\d.,]+',s)[0].replace(',','.'))

def legacy(p, name, refs):
    ui.desk(p)
    p.click('#go20_box')
    p.click('#vented')
    shape.tick(p)
    doc = json.loads(download(p))
    q = doc['params']
    q.update(w=750,h=560,d=560,x=158,y=180,t=18,px=420,py=180,portFriction=False,
             rs=0,volts=1,disp=2.5,refVolume=-1,sd=330,qms=5,le=.45,re=3.4,diam=260,
             depth=130,driverDepth=130,cut=232,dist=1,angle=0,ql=7,end=.732,fill='1',speed=343,
             source='Synthetic',name='IRIS D28-63')
    for key,(fs,qe,vas,d,L,hp,lp,expected,code) in CASES.items():
        q.update(project='F3 '+key,fs=fs,qes=qe,vas=vas,pd=d,pl=L,hp=hp,lp=lp)
        shape.opening(p,doc)
        p.click('#go20_box')
        raw = download(p,'csv')
        rows = list(csv.reader(io.StringIO(raw.decode('utf-8-sig')), delimiter=';'))
        samples = [tuple(float(c.replace(',','.')) for c in r[:2]) for r in rows[1:]]
        actual = root(samples)
        check(expected, actual, .051)
        shown = p.locator('#metrics .stat').last.locator('strong')
        check(actual, num(shown.inner_text()), .051)
        saved = json.loads(download(p))
        assert saved['params']['fs'] == fs
        assert refs.setdefault(('desktop',key),raw) == raw
        guide = p.locator('#cutoffGuide28')
        assert guide.get_attribute('data-notice') == ('yes' if code else 'no')
        if key in ('large','open'):
            p.click('#z20_31')
            check(actual, num(shown.inner_text()), .051)
            p.click('#zAuto31')
            assert download(p,'csv') == raw
            for en in (False, True):
                if en:
                    p.click('#irisLang29')
                guide.focus()
                guide.press('Enter')
                note=p.locator('#modalContent')
                expect(note).to_contain_text('theoretical' if en else 'расчётной полки')
                if key=='open':
                    expect(note).to_contain_text('starts at' if en else 'у левой границы')
                if en:
                    assert not re.search('[А-Яа-яёЁ]',note.inner_text()),note.inner_text()
                p.keyboard.press('Escape')
            p.click('#irisLang29')
            shape.opening(p,saved)
            assert download(p,'csv')==raw
        print(name,'desktop',key,actual,hashlib.sha256(raw).hexdigest()[:10],flush=True)

def module(p,name,refs):
    ui.module_ui(p,name)
    ui.act(p,'model-box.vented').click()
    doc=json.loads(ui.save(p))
    # Preserve optional modules so the same result can also be tested with room enabled.
    data={m['id']:m['data'] for m in doc['modules']}
    g=data['geometry.rect']
    g.update(outer_m=[.75,.56,.56], wall_m=.018,x_m=.158,y_m=.18,driver_m3=.0025)
    v=data['box.vented']
    v['port'].update(x_m=.420,y_m=.18,wallFriction=False)
    for key,(fs,qe,vas,d,L,hp,lp,expected,code) in CASES.items():
        v['driver'].update(fs_Hz=fs,qes=qe,vas_m3=vas/1000,le_H=.00045)
        v['port'].update(bore_m=d/1000,length_m=L/1000)
        v['source'].update(hp_Hz=hp,lp_Hz=lp)
        ui.choose(p,json.dumps(doc).encode())
        expect(ui.field(p,'port.length_m')).to_have_value(str(int(L)))
        raw=ui.save(p,'si')
        r=json.loads(raw)
        assert r['schema']=='iris.vented.response/1'
        f=r['alignment']['f3_Hz']
        obs=[(u['frequency_Hz'],u['relative_dB']) for u in r['rows']]
        check(root(obs),f,1e-9)
        check(expected,f,.051)
        notes=[a['code'] for a in r['diagnostics'] if a['code'].startswith('F3_')]
        assert notes==([code] if code else []),(key,notes)
        calc=p.locator('[data-metric="f3"] span')
        check(f,num(calc.inner_text()),.006)
        assert refs.setdefault(('SI',key),raw)==raw
        sheet=ui.save(p,'csv')
        assert refs.setdefault(('CSV',key),sheet)==sheet
        # Compare independent desktop CSV values to this rendering at ALL bins.
        alternate=csv.reader(io.StringIO(refs['desktop',key].decode('utf-8-sig')),delimiter=';')
        next(alternate)
        for (hz,db),row in zip(obs,alternate,strict=True):
            check(hz,float(row[0].replace(',','.')),5.01e-7)
            check(db,float(row[1].replace(',','.')),5.01e-7)
        if key=='open':
            for en in (False,True):
                if en:
                    ui.act(p,'lang').click()
                expect(p.locator('.card.notes')).to_contain_text('starts at' if en else 'у левой границы')
            ui.act(p,'lang').click()
        if key=='large' and name in ('Home','Full'):
            # Room overlay reads outputs. It cannot redefine a box transfer.
            toggle=p.locator('[data-toggle="environment.axial"]')
            toggle.click()
            ui.field(p,'width_m').fill('3.6')
            assert ui.save(p,'si')==raw and ui.save(p,'csv')==sheet
            toggle.click()
        print(name,'module',key,f,hashlib.sha256(sheet).hexdigest()[:10],flush=True)

def main():
    with sync_playwright() as pw:
        for engine in sys.argv[1:] or ['chromium']:
            br=ui.launch(pw,engine);refs={}
            for name in ('Full','Car','Home','Compact'):
                if name!='Compact':
                    with ui.isolated(br,name) as p:
                        legacy(p,name,refs)
                with ui.isolated(br,name) as p:
                    module(p,name,refs)
            print('PASS',engine,'3 desktop + 4 module entry points ×',len(CASES),'curves, RU/EN, JSON, CSV, room and zoom')
            br.close()
if __name__=='__main__':
    main()
