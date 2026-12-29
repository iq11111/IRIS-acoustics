"""Release gate at the actual file and chooser entries. No public network or profiles.
Usage after tools/web.py: python3 tests/editions-ui.py chromium [firefox webkit].
"""
import csv
from contextlib import contextmanager
import functools
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import re
from pathlib import Path
import sys
import tempfile
import threading
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from browser import download
from stage2_browser import launch

SITE = Path(__file__).resolve().parents[1] / "dist" / "site"
INFO = json.loads((SITE / "products.json").read_bytes())
PRODUCTS = INFO["products"]
VIEW = {"width": 1440, "height": 940}
MOBILE = {"width": 393, "height": 850}
expect.set_options(timeout=15000)
if not __debug__:
    raise SystemExit("Assertions required")


def sha(b):
    return hashlib.sha256(b).hexdigest()


@contextmanager
def window(br, url, *, origin=None, mobile=False):
    offline = origin is None
    ctx = br.new_context(viewport=MOBILE if mobile else VIEW,
                         offline=offline and br.browser_type.name != 'webkit',
                         service_workers="block", accept_downloads=True)
    log = []
    requests = []

    def route(r):
        name = r.request.url
        item = urlsplit(name)
        if item.scheme in ('blob', 'data', 'about') or offline and item.scheme == 'file':
            return r.continue_()
        if origin and name.startswith(origin) and r.request.resource_type == 'document':
            requests.append(item.path)
            return r.continue_()
        log.append((r.request.resource_type, item.scheme, item.path))
        r.abort()

    def socket(ws):
        log.append('unexpected socket')
        ws.close()

    try:
        ctx.route('**/*', route)
        ctx.route_web_socket('**/*', socket)
        p = ctx.new_page()
        p.set_default_timeout(16000)
        p.on('pageerror', lambda e: log.append(str(e)[:180]))
        p.on('dialog', lambda d: d.accept() if d.type == 'confirm' else log.append(d.type) or d.dismiss())
        p.goto(url)
        yield p
        assert not log, log
        if origin:
            assert requests
    except BaseException:
        print('Diagnostic', p.url.split('/')[-1], log, p.locator('body').inner_text()[-510:], flush=True)
        raise
    finally:
        ctx.close()


@contextmanager
def isolated(br, name):
    item = PRODUCTS[name]
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / item["file"]
        raw = (SITE / path.name).read_bytes()
        assert sha(raw) == item["sha256"] and len(raw) == item["bytes"]
        path.write_bytes(raw)
        with window(br, path.as_uri()) as p:
            assert INFO["preview"] in p.title()
            if name != "Compact":
                expect(p.locator('#iw20')).to_be_visible()
                expect(p.locator('#iwCam24')).to_have_count(0)
            yield p
            assert list(path.parent.iterdir()) == [path]


def act(p, key):
    return p.locator(f'[data-act="{key}"]')


def grab(locator):
    # Blink drops the 11th download in a one-second burst. Model an ordinary
    # press so every export is checked on its first click, even on fast runners.
    with locator.page.expect_download() as pending:
        locator.click(delay=125)
    return pending.value.path().read_bytes()


def save(p, key="save"):
    return grab(act(p, key))


def field(p, key):
    return p.locator(f'[data-field="{key}"]')


def choose(p, data, desktop=False):
    if desktop:
        p.click('[data-menu="0"]')
    with p.expect_file_chooser() as job:
        if desktop:
            p.click('#menu20 [data-do="open"]')
        else:
            act(p, 'open').click()
    job.value.set_files(dict(name='iris.json', mimeType='application/json', buffer=data))


def desk(p):
    p.click('#iwProject')
    p.click('#iwClose')
    expect(p.locator('#iw20')).to_be_hidden()


def key(p):
    return p.locator('.app[lang]').first.get_attribute('lang')


def module_ui(p, name):
    if name != 'Compact':
        p.click('#iwModules3')
    expect(act(p, 'model-box.vented')).to_be_visible()
    expect(p.locator('#module-status')).to_be_hidden()
    expect(p.locator('[data-toggle="environment.axial"]')).to_have_count(
        int('environment.axial' in PRODUCTS[name]['modules']))


def curves(p, refs, model):
    raw, sheet = save(p, 'si'), save(p, 'csv')
    rows = json.loads(raw)['rows']
    table = list(csv.reader(io.StringIO(sheet.decode('utf-8-sig'))))
    assert len(rows) == 513 and len(table) == 514
    assert [float(r[0]) for r in table[1:]] == [r['frequency_Hz'] for r in rows]
    pair = (sha(raw), sha(sheet))
    assert refs.setdefault(model, pair) == pair, (model, refs[model], pair)


def locked(p, b, text=None):
    choose(p, b)
    status = p.locator('#module-status')
    expect(status).to_be_visible()
    if text:
        expect(status).to_contain_text(text)
    for k in ('si', 'csv', 'portable'):
        expect(act(p, k)).to_have_count(0)
    expect(p.locator('#module-output canvas')).to_have_count(0)
    assert save(p) == b


def modules(br):
    refs = {}
    for name in ('Full', 'Home', 'Car', 'Compact'):
        with isolated(br, name) as p:
            module_ui(p, name)
            assert key(p) == 'ru'
            act(p, 'lang').click()
            assert key(p) == 'en'
            p.set_viewport_size(MOBILE)
            assert p.locator('.app[lang]').first.evaluate(
                """a=>[...a.querySelectorAll('header,.content,.card')].every(e=>e.scrollWidth<=e.clientWidth+1)""")
            p.set_viewport_size(VIEW)
            for m in ['sealed', 'vented']:
                act(p, 'model-box.' + m).click()
                curves(p, refs, m)
            field(p, 'port.length_m').fill('231.5')
            curves(p, refs, 'edited')
            if name == 'Full':
                portable = save(p, 'portable')
                assert len(json.loads(portable)['modules']) == 3
                p.locator('[data-toggle="environment.axial"]').click()
                field(p, 'width_m').fill('3.6')
                curves(p, refs, 'edited')
                with_room = b'\xef\xbb\xbf' + save(p) + b'\r\n'
                expect(act(p, 'portable')).to_have_count(0)
                p.locator('[data-toggle="environment.axial"]').click()
                expect(act(p, 'portable')).to_have_count(0)
                curves(p, refs, 'edited')
                save(p)
            elif name == 'Home':
                choose(p, with_room)
                expect(field(p, 'width_m')).to_have_value(re.compile(r'^3[.,]6$'))
                curves(p, refs, 'edited')
            else:
                save(p)
                locked(p, with_room, 'environment.axial')
                choose(p, portable)
                expect(field(p, 'port.length_m')).to_have_value('231.5')
                curves(p, refs, 'edited')
                if name == 'Compact':
                    field(p, 'port.length_m').fill('243')
                    curves(p, refs, 'returned')
                    back = save(p)
                    p.reload()
                    expect(act(p, 'resume')).to_be_visible()
                    act(p, 'resume').click()
                    expect(field(p, 'port.length_m')).to_have_value('243')
            print('Isolated', name, 'RU/EN · SI + CSV · module graph OK', flush=True)

    with isolated(br, 'Full') as p:
        module_ui(p, 'Full')
        choose(p, back)
        expect(field(p, 'port.length_m')).to_have_value('243')
        curves(p, refs, 'returned')
        choose(p, with_room)
        expect(field(p, 'width_m')).to_have_value(re.compile(r'^3[.,]6$'))
        curves(p, refs, 'edited')
    print('513 points per curve · exact bytes within browser', refs, flush=True)


def space(p, command='space'):
    p.click('#go20_space')
    p.click(f'[data-do="{command}"]')


def environment(p, kind):
    space(p)
    p.click(f'#env15 [data-envtab="{kind}"]')
    if kind == 'room':
        p.fill('[data-envkey="room.w"]', '5.7')
    else:
        p.select_option('#env15_car', 'estimate')
        p.fill('#env15_carVolume', '4.2')
    p.click('#env15Save')
    expect(p.locator('#env15')).to_have_count(0)
    return download(p)


def door(p, depth):
    space(p, 'door')
    expect(p.locator('#saveDoor10')).to_be_visible()
    for k, v in dict(up=depth+10, down=depth-5, spacer=20, front=20, trim=50, margin=10).items():
        p.fill('#door10-'+k, str(v))
    out = p.locator('#doorFit10 output')
    # WebKit can join pre-line text in innerText and put the SVG labels on
    # separate lines. Require the three labelled readings, not line offsets.
    expect(out).to_be_visible()
    expect(out).to_contain_text(
        'Зазор при поднятом стекле 30 мм При опущенном 15 мм '
        'Перед обшивкой 10 мм По указанным размерам запас соблюдён.',
        use_inner_text=True)
    expect(out).to_contain_text('15 мм – 20 мм')
    p.fill('#door10-spacer', '12')
    expect(out).to_have_class('bad')
    p.fill('#door10-spacer', '20')
    p.click('#saveDoor10')
    expect(p.locator('#doorFit10')).to_have_count(0)
    return download(p)


def recover(p, b, module):
    choose(p, b, True)
    expect(p.locator('#editionNotice10')).to_contain_text(module)
    assert grab(p.locator('#original10')) == b
    p.click('#dismiss10')
    expect(p.locator('#editionNotice10')).to_have_count(0)


def legacy(br):
    refs = {}
    for name in ('Full', 'Car', 'Home'):
        with isolated(br, name) as p:
            desk(p)
            p.click('#vented')
            raw, csv_file = download(p), download(p, 'csv')
            q = json.loads(raw)['params']
            assert refs.setdefault('neutral', json.loads(raw)) == json.loads(raw)
            assert refs.setdefault('csv', sha(csv_file)) == sha(csv_file)
            assert 'moduleVersions' not in json.loads(raw)
            space(p)
            tabs = p.locator('#env15 [data-envtab]').evaluate_all('a=>a.map(b=>b.dataset.envtab)')
            assert set(tabs) == {'outdoor', *PRODUCTS[name]['features']}, tabs
            p.click('#env15Close')
            if name == 'Full':
                fitted = door(p, q['driverDepth'])
                assert json.loads(fitted)['moduleVersions'] == {'door.fit': 1}
                assert download(p, 'csv') == csv_file
                space(p, 'door')
                p.click('#deleteDoor10')
                expect(p.locator('#doorFit10')).to_have_count(0)
                room = environment(p, 'room')
                assert json.loads(room)['moduleVersions'] == {'room.legacy': 1}
                assert json.loads(room)['params']['environment15']['room']['w'] == 5.7
                assert download(p, 'csv') == csv_file
            elif name == 'Car':
                recover(p, room, 'room.legacy')
                previous = json.loads(room)
                previous.pop('moduleVersions')
                recover(p, json.dumps(previous).encode(), 'room.legacy')
                assert json.loads(download(p)) == json.loads(raw)
                assert download(p, 'csv') == csv_file
                auto = environment(p, 'car')
                assert json.loads(auto)['moduleVersions'] == {'cabin.legacy': 1}
                assert json.loads(auto)['params']['environment15']['carVolume'] == 4.2
                assert download(p, 'csv') == csv_file
                choose(p, fitted, True)
                space(p, 'door')
                expect(p.locator('#door10-spacer')).to_have_value('20')
                p.click('#closeDoor10')
            else:
                recover(p, auto, 'cabin.legacy')
                recover(p, fitted, 'door.fit')
                unknown = {**json.loads(raw), 'moduleVersions': {'future': 2}}
                recover(p, json.dumps(unknown).encode(), 'future')
                assert json.loads(download(p)) == json.loads(raw)
                assert download(p, 'csv') == csv_file
                choose(p, room, True)
                space(p)
                p.click('[data-envtab="room"]')
                expect(p.locator('[data-envkey="room.w"]')).to_have_value('5.7')
                p.click('#env15Close')
            print('Isolated', name, 'desktop · environments · exact recovery OK', flush=True)
    with isolated(br, 'Compact') as p:
        locked(p, room)
    return raw, room, auto

class LocalHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def site():
    handler = functools.partial(LocalHandler, directory=SITE)
    srv = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    try:
        yield 'http://127.0.0.1:%d/' % srv.server_port
    finally:
        srv.shutdown()
        srv.server_close()
        thread.join()


def card(p, name):
    return p.locator(f'article[data-product="{name}"]')


def home(p, lang):
    expect(p.locator('article')).to_have_count(4)
    expect(p.locator('html')).to_have_attribute('lang', lang)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    for k, item in PRODUCTS.items():
        item_card = card(p, k)
        expect(item_card.locator('.file')).to_have_attribute('data-bytes', str(item['bytes']))
        expect(item_card.locator('.bytes')).to_contain_text(INFO['preview'])
        n = item['bytes']
        label = str(n / (1000 if n < 10**6 else 10**6)).removesuffix('.0')
        if lang == 'ru':
            label = label.replace('.', ',')
        assert label in item_card.locator('.file').inner_text()
        for css in ('.download', '.open'):
            b = item_card.locator(css)
            expect(b).to_be_visible()
            pos = b.bounding_box()
            assert pos['width'] >= 80 and pos['height'] >= 42, pos


def site_entries(br, url):
    with window(br, url, origin=url, mobile=True) as p:
        home(p, 'ru')
        for w in [320, 393, 768, 1090, 1440]:
            p.set_viewport_size(dict(width=w, height=830))
            for lang in ['en', 'ru']:
                p.click('[data-lang="'+lang+'"]')
                home(p, lang)
                p.click('#about')
                expect(p.locator('#method')).to_be_visible()
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
                p.click('#about')
        p.set_viewport_size(MOBILE)
        p.click('[data-lang="en"]')
        for name, item in PRODUCTS.items():
            home(p, 'en')
            payload = grab(card(p, name).locator('.download'))
            assert len(payload) == item['bytes'] and sha(payload) == item['sha256']
            card(p, name).locator('.open').click()
            p.wait_for_url(url + item['file'] + '*')
            assert INFO['preview'] in p.title()
            if name == 'Compact':
                expect(act(p, 'editions')).to_contain_text('All editions')
                act(p, 'editions').click()
            else:
                expect(p.locator('#iwEditions10')).to_have_text('All editions')
                assert sha(grab(p.locator('#iwDownload8'))) == item['sha256']
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
                p.click('#iwEditions10')
            print('Card', name, 'open, download, return, EN on 393px OK', flush=True)
        home(p, 'en')
        assert grab(p.locator('a[download][href="./IRIS-source.zip"]')) == (SITE / 'IRIS-source.zip').read_bytes()
        p.click('[data-lang="ru"]')
        p.goto(url + 'index.html')
        p.wait_for_url(url + PRODUCTS['Full']['file'] + '?from=index')
        expect(p.locator('#chooseEdition10')).to_be_visible()
        p.click('#chooseEdition10')
        home(p, 'ru')


def handoff(br, url, raw, room, auto):
    with window(br, url, origin=url) as p:
        home(p, 'ru')
        previous = json.loads(raw)['params']
        previous['project'] = 'Previous Full'
        old = {**previous, 'project': 'Legacy Full'}
        p.evaluate("""([a,b])=>{
            localStorage.setItem('iris.boxlab.v29',JSON.stringify(a));
            localStorage.setItem('iris.boxlab.v27',JSON.stringify(b))
        }""", [previous, old])
        card(p, 'Full').locator('.open').click()
        expect(p.locator('#title')).to_have_text('Previous Full')
        p.click('#chooseEdition10')
        for name, data, module in [('Car', room, 'room.legacy'), ('Home', auto, 'cabin.legacy')]:
            home(p, 'ru')
            card(p, name).locator('.open').click()
            desk(p)
            expect(p.locator('#title')).not_to_contain_text('Legacy Full')
            p.click('#title')
            p.fill('#newName', 'Local ' + name)
            p.click('#accept')
            expect(p.locator('#title')).to_have_text('Local ' + name)
            choose(p, data, True)
            expect(p.locator('#editionNotice10')).to_contain_text(module)
            p.click('#transfer10')
            expect(p.locator('#acceptTransfer10')).to_be_visible()
            assert p.evaluate("sessionStorage.getItem('iris.transfer.10')") is None
            if name == 'Car':
                expect(p.locator('#title')).to_have_text('Previous Full')
            p.click('#acceptTransfer10')
            expect(p.locator('#editionNotice10')).to_have_count(0)
            expect(p.locator('#title')).to_have_text(json.loads(data)['params']['project'])
            restored = json.loads(download(p))
            target = json.loads(data)
            assert restored['moduleVersions'] == target['moduleVersions']
            assert restored['params']['environment15'] == target['params']['environment15']
            p.click('#chooseEdition10')
            card(p, name).locator('.open').click()
            expect(p.locator('#title')).to_have_text('Local ' + name)
            p.click('#chooseEdition10')
        home(p, 'ru')
        assert json.loads(p.evaluate("localStorage.getItem('iris.boxlab.v27')")) == old
        keys = p.evaluate("Object.keys(localStorage)")
        assert {'iris.boxlab.v29', 'iris.boxlab.v29.Home', 'iris.boxlab.v29.Car'} <= set(keys)
        print('Previous Full resume · isolated autosave · explicit two-way handoff OK', flush=True)



def autosaves(br, url):
    """Switch through the real selector. An invalid draft must not wipe the good copy."""
    with window(br, url, origin=url) as p:
        slots = {}
        for j, name in enumerate(PRODUCTS):
            card(p, name).locator('.open').click()
            module_ui(p, name)
            act(p, 'model-box.vented').click()
            value = str(216 + j)
            field(p, 'port.length_m').fill(value)
            expect(p.locator('#autoStatus')).to_contain_text('Автосохранено')
            slots[name] = value
            field(p, 'port.length_m').fill('')
            expect(p.locator('#module-status')).to_be_visible()
            expect(p.locator('#autoStatus')).to_contain_text('не сохранена')
            if name == 'Compact':
                act(p, 'editions').click()
            else:
                act(p, 'close').click()
                p.click('#iwEditions10')
            home(p, 'ru')
        for name, want in slots.items():
            card(p, name).locator('.open').click()
            if name != 'Compact':
                p.click('[data-menu="0"]')
                p.click('#menu20 [data-do="modules3"]')
            expect(act(p, 'resume')).to_be_visible()
            act(p, 'resume').click()
            expect(field(p, 'port.length_m')).to_have_value(want)
            expect(act(p, 'csv')).to_be_visible()
            if name == 'Compact':
                act(p, 'editions').click()
            else:
                act(p, 'close').click()
                p.click('#chooseEdition10')
            home(p, 'ru')
        print('Four separate autosaves · invalid drafts cannot replace good copies', flush=True)


def test(pw, engine):
    br = launch(pw, engine)
    try:
        print('Testing', engine, br.version, INFO['preview'], flush=True)
        with site() as url:
            site_entries(br, url)
            autosaves(br, url)
            modules(br)
            data = legacy(br)
            handoff(br, url, *data)
    finally:
        br.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for engine in sys.argv[1:] or ['chromium']:
            test(pw, engine)
