"""YT29-01. Real offline Full menus. --replay is only for the two pinned pre-fix products."""
from pathlib import Path
import argparse
import csv
import hashlib
from importlib import import_module
import io
import json
import math
import os
import re

from playwright.sync_api import sync_playwright, expect
from browser import local_app, download, HTML

ui = import_module('driver-shape')
rules = json.loads(Path(__file__).with_name('r1-acceptance.json').read_text(encoding='utf8'))['ui']
known_bad = {
    '703df7cdd624accd90f5c5895c6f09d0d7b531be0912a5fcb6a95834a4d263d2',
    '2f3e38f5bcd64a2cd8c82816165ca9ae8f0881d7aa2d075fa91ca9e4875d93a0',
}


def num(s):
    return float(re.search(r'[-+]?\d+(?:[.,]\d+)?', s).group().replace(',', '.'))


def near(got, want, tol='spl_2dp'):
    assert abs(got - want) <= rules[tol], (got, want, tol)


def put(f, data):
    f.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf8')


def freq(p, f):
    p.fill('#freq', str(f))
    p.press('#freq', 'Tab')
    ui.tick(p)
    assert float(p.get_attribute('#graph', 'aria-valuenow')) == f


def at(hz, rows, key='spl_dB'):
    u = math.log10(hz/10)*256
    i = min(511, int(u))
    return rows[i][key] + (rows[i+1][key] - rows[i][key])*(u-i)


def readout(p, rows, f):
    assert float(p.get_attribute('#graph', 'aria-valuenow')) == f
    near(num(p.inner_text('#graphValue')), at(f, rows))
    near(num(p.inner_text('#live strong')), at(f, rows))
    near(num(p.locator('#bars .meter b').first.inner_text()), at(f, rows, 'peakMax_m')*1000)


def exported(p):
    if not p.locator('#ema29').evaluate('e=>e.open'):
        p.locator('#ema29 summary').click()
    with p.expect_download() as job:
        p.locator('#emaFile29').click(delay=125)
    return json.loads(job.value.path().read_bytes())


def verify_csv(raw, rows):
    table = list(csv.reader(io.StringIO(raw.decode('utf-8-sig')), delimiter=';'))
    assert len(rows) == len(table)-1 == 513
    assert table[0][1:3] == ['АЧХ дБ', 'SPL дБ'] and 'Re' in table[0][6]
    for line, q in zip(table[1:], rows, strict=True):
        for i, v in enumerate([q['frequency_Hz'], q['relative_dB'], q['spl_dB'],
                               math.hypot(*q['impedance_ohm']), q['peakMax_m']*1000,
                               q['portVelocityPeak_m_s'], q['coilReLoss_W']]):
            near(float(line[i].replace(',', '.')), v, 'CSV_6dp')
        assert abs(20*math.log10(math.hypot(*q['pressure_Pa'])/20e-6)-q['spl_dB']) < 1e-10


def env_row(p, cls):
    return p.locator('#env15Table tr').filter(has=p.locator('i.'+cls)).locator('td b').inner_text()


def env(p, rows, wire, path, replay):
    p.click('#go20_space')
    p.click('[data-do="space"]')
    expect(p.locator('#env15Status')).to_contain_text('RMS')
    assert num(p.input_value('#env15Hz')) == 100
    status = p.inner_text('#env15Status span')
    actual, expected = num(status), math.hypot(*rows[256]['terminalVoltage_V'])
    print(wire, status, 'SI', expected, flush=True)
    assert abs(expected-10) < 1e-10
    p.locator('#env15Status').screenshot(path=path/(wire+'-status.png'))
    if replay:
        near(actual, 10*math.sqrt(.5 if wire == 'parallel' else 2), 'volts_2dp')
        assert abs(actual-expected) > 2
    else:
        near(actual, expected, 'volts_2dp')
    ref = rows[256]['spl_dB']
    near(num(env_row(p, 'outdoor')), ref - 20*math.log10(2), 'environment_1dp')
    near(num(env_row(p, 'car')), ref, 'environment_1dp')
    if not replay and wire == 'parallel':
        p.click('#env15Double')
        ui.tick(p)
        near(num(env_row(p, 'outdoor')), ref - 40*math.log10(2), 'environment_1dp')
        p.click('#env15OneMetre')
        ui.tick(p)
        near(num(env_row(p, 'outdoor')), ref, 'environment_1dp')
        p.click('#env15 [data-envtab="car"]')
        p.select_option('#env15_car', 'estimate')
        p.fill('#env15_carVolume', '4.2')
        p.press('#env15_carVolume', 'Tab')
        ui.tick(p)
        assert env_row(p, 'car').strip() == '—', p.inner_text('#env15Table')
        p.fill('#env15Hz', '20')
        p.press('#env15Hz', 'Tab')
        ui.tick(p)
        gain = 20*math.log10(343**2/(math.tau*4.2*20**2))
        near(num(env_row(p, 'car')), at(20, rows)+gain, 'environment_1dp')
        near(num(p.inner_text('#env15Status span')), 10, 'volts_2dp')
        p.locator('#env15Table').screenshot(path=path/'cabin.png')
        print('20 Hz cabin estimate', env_row(p, 'car'), '100 Hz outside estimate', flush=True)
    p.click('#env15Close')
    p.click('#go20_box')
    return actual


def inspect_label(p, out):
    note = p.locator('#splNoteR1')
    expect(note).to_be_visible()
    for text in ['20 мкПа RMS', '2π', 'до фильтров', 'без комнаты и салона']:
        expect(note).to_contain_text(text)
    p.locator('.card.plot').screenshot(path=out/'spl-ru.png')
    p.click('#irisLang29')
    expect(note).to_contain_text('20 µPa RMS')
    expect(note).to_contain_text('no room or cabin')
    p.set_viewport_size({'width':393,'height':851})
    ui.tick(p)
    expect(note).to_be_visible()
    assert note.evaluate('e=>e.getBoundingClientRect().right<=innerWidth && e.getBoundingClientRect().left>=0')
    p.locator('.card.plot').screenshot(path=out/'spl-en-mobile.png')
    p.set_viewport_size({'width':1500,'height':980})
    p.click('#irisLang29')
    expect(note).to_contain_text('20 мкПа RMS')
    p.click('#curves [data-k=z]')
    expect(note).to_be_hidden()
    p.click('#curves [data-k=spl]')
    expect(note).to_be_visible()

def one(p, doc, out):
    q = doc['params']
    q.update(vent=False, x=465, volts=5, rated21=4)
    ui.opening(p, doc)
    p.click('#curves [data-k=spl]')
    freq(p, 100)
    original = download(p, 'csv')
    p.click('#go20_signal')
    if not p.locator('#watts21').is_visible():
        p.click('#unit21')
    assert float(p.input_value('#ohms21')) == 4
    p.fill('#watts21', '25')
    p.press('#watts21', 'Tab')
    ui.tick(p)
    p.click('#unit21')
    assert num(p.input_value('#v_volts')) == 10
    changed = download(p, 'csv')
    for data, name in [(original, '5V'), (changed, '10V')]:
        (out/('sealed-'+name+'.csv')).write_bytes(data)
    first, last = [list(csv.reader(io.StringIO(raw.decode('utf-8-sig')), delimiter=';'))[1:]
                   for raw in (original, changed)]
    assert len(first) == len(last) == 513
    for a, b in zip(first, last):
        assert a[0] == b[0] and a[3] == b[3]
        assert abs((num(b[2])-num(a[2])) - 20*math.log10(2)) < 1.0001e-6
    assert json.loads(download(p))['params']['volts'] == 10
    print('sealed, Re=Rnom=4 ohm, 5->10 V RMS by 25 W nominal, 513 SPL deltas and |Z|', flush=True)
    return [hashlib.sha256(raw).hexdigest() for raw in (original, changed)]


def body(p, out, replay):
    p.click('#iwProject')
    p.click('#iwClose')
    doc = ui.demonstration(json.loads(download(p)))
    doc['params'].update(project='IRIS R1 Diagnostic', name='IRIS R1', w=930, h=448, d=360, x=222, y=224,
       dist=1, angle=0, pd=76, pl=200, px=465, py=380, fs=36, qes=.46, qms=5, vas=58.2, re=4, le=.55, sd=330,
       rated21=4, volts=10, rs=0, hp=0, lp=0, fill='1', vent=True, end=.732, driverWall29='front')
    ui.opening(p, doc)
    p.click('#go20_box')
    p.select_option('#driverCount29', '2')
    ui.tick(p)
    expect(p.locator('#driverCount29')).to_have_value('2')
    p.click('#curves [data-k=spl]')
    freq(p, 100)
    result = {}
    for wire in ['parallel', 'series']:
        if wire == 'series':
            p.select_option('#driverWire29', wire)
            ui.tick(p)
        data = exported(p)
        rows = data['rows']
        saved = json.loads(download(p))
        assert saved['params']['twin21']['wire'] == wire
        put(out/(wire+'-project.json'), saved)
        put(out/(wire+'-si.json'), data)
        raw = download(p, 'csv')
        (out/(wire+'.csv')).write_bytes(raw)
        verify_csv(raw, rows)
        readout(p, rows, 100)
        p.locator('#slider').press('ArrowRight')
        ui.tick(p)
        readout(p, rows, 100.1)
        freq(p, 100)
        assert raw == download(p, 'csv')
        shown = env(p, rows, wire, out, replay)
        q = rows[256]
        result[wire] = dict(reported_V=shown, terminal_V=math.hypot(*q['terminalVoltage_V']),
             SPL_dB=q['spl_dB'], active_W=q['terminalActive_W'], copper_W=q['coilReLoss_W'],
             csv=hashlib.sha256(raw).hexdigest(), si=hashlib.sha256(json.dumps(data,sort_keys=True).encode()).hexdigest())
        print(wire, result[wire], flush=True)
        if not replay and wire == 'parallel':
            inspect_label(p, out)
        if not replay and wire == 'series':
            ui.opening(p, saved)
            assert raw == download(p, 'csv')
            print('series saved JSON reopened with byte-identical CSV', flush=True)
    result['sealed_csv'] = one(p, doc, out)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--replay', action='store_true')
    parser.add_argument('--ref', type=Path, help='compare numeric exports against an earlier evidence directory')
    args = parser.parse_args()
    digest = hashlib.sha256((args.folder/HTML).read_bytes()).hexdigest()
    if args.replay:
        assert digest in known_bad, digest
    args.out.mkdir(exist_ok=True, parents=True)
    expect.set_options(timeout=30000)
    with sync_playwright() as pw, pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH')) as browser:
        print('offline', browser.version, digest, 'old' if args.replay else 'candidate', flush=True)
        with local_app(browser, args.folder) as page:
            page.set_default_timeout(45000)
            try:
                record = body(page,args.out,args.replay)
                put(args.out/'witness.json', dict(sha256=digest, browser=browser.version,
                    replay=args.replay, observations=record))
                if args.ref:
                    for name in ['parallel.csv','series.csv','sealed-5V.csv','sealed-10V.csv',
                                 'parallel-si.json','series-si.json']:
                        assert (args.ref/name).read_bytes() == (args.out/name).read_bytes(), name
                    print('all four CSV files and two native SI exports byte-identical', flush=True)
            except Exception:
                page.screenshot(path=args.out/'debug.png')
                print(page.locator('#toast').all_text_contents(),flush=True)
                raise
        print('confirmed historical display error' if args.replay else 'correct terminal display', flush=True)
