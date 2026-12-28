"""Offline, exercise real module entry points. python3 tests/modules-browser.py chromium [dist]"""
from pathlib import Path
import importlib, json, hashlib, subprocess, sys, math, contextlib, csv, io, re
from playwright.sync_api import sync_playwright,expect
from stage2_browser import file_app,launch
from browser import download,HTML
root=Path(__file__).resolve().parents[1]
dist=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'dist'
engine=sys.argv[1] if len(sys.argv)>1 else 'chromium'
info=json.loads((dist/'editions.json').read_bytes())
host=importlib.import_module('sealed-browser').HOST
vent=host.replace('SealedSI','VentedSI').replace('sealed-','vented-')
theory=json.loads((root/'tests/vented-acceptance.json').read_bytes())['theory']
legacy=json.loads((root/'examples/legacy-3a.json').read_bytes())
expect.set_options(timeout=18000)
cases={}
def sha(b):return hashlib.sha256(b).hexdigest()
def compare(a,b,r=''):
    if type(a) in (float,int):
        assert type(b) in (float,int)
        unit=next((k for k in ['ohm','Pa','dB','rad','W','m','s','m3'] if r.endswith('_'+k)),r)
        absolute,relative=theory.get(unit,theory['default'])
        assert math.isfinite(b) and abs(a-b)<=absolute+relative*max(abs(a),abs(b)),(r,a,b)
        return 1
    if isinstance(a,list):
        assert isinstance(b,list) and len(a)==len(b)
        return sum(compare(v,w,r) for v,w in zip(a,b))
    if isinstance(a,dict):
        assert a.keys()==b.keys()
        return sum(compare(v,b[k],k) for k,v in a.items())
    assert a==b,(r,a,b)
    return 0
def node(spec):
    code="""const m=require('./src/modules/box-'+process.argv[1]+'.cjs').builtIn();
    const x=m.initial();
    const reg=require('./src/modules/kit.cjs'),host=reg.setup([reg.rect(),m]);
    console.log(JSON.stringify([x,host.registry.run(host.start(x)).result]));"""
    return json.loads(subprocess.check_output(['node','-e',code,spec],cwd=root))
def act(p,k):return p.locator('[data-act="'+k+'"]')
def field(p,k):return p.locator('[data-field="'+k+'"]')
def switch(p,k):return p.locator('[data-toggle="'+k+'"]')
def save(p,k='save'):
    with p.expect_download() as e:act(p,k).click()
    return e.value.path().read_bytes()
def pick(p,data,editor=False):
    if editor:p.click('[data-menu="0"]')
    with p.expect_file_chooser() as job:
        if editor:p.click('#menu20 [data-do="open"]')
        else:act(p,'open').click()
    job.value.set_files(dict(name='project.json',mimeType='application/json',buffer=data))
    if editor:expect(p.locator('#module3a')).to_be_visible()
    expect(p.locator('#module-status')).to_be_attached()
def width(p):
    for w in [393,1320]:
        p.set_viewport_size(dict(width=w,height=880))
        assert p.locator('.app[lang]').first.evaluate("""a=>[...a.querySelectorAll('header,.content,.card')].every(e=>e.scrollWidth<=e.clientWidth+1)""")
def same(p,kind,tag):
    b=save(p,'si')
    data=json.loads(b);assert len(data['rows'])==513
    csv_b=save(p,'csv');rows=list(csv.reader(io.StringIO(csv_b.decode('utf-8-sig'))))
    assert rows[0][0]=='frequency_Hz' and len(rows)==514
    assert [float(row[0]) for row in rows[1:]]==[v['frequency_Hz'] for v in data['rows']]
    assert all(len(r)==len(rows[0]) for r in rows)
    if kind=='vented':
        col=rows[0].index('portFlow_re_m3_s')
        assert [float(row[col]) for row in rows[1:]]==[v['portFlow_m3_s'][0] for v in data['rows']]
    stamp=(sha(b),sha(csv_b));assert cases.setdefault(kind,stamp)==stamp,(tag,kind,stamp,cases)
    return data
@contextlib.contextmanager
def local(br,name):
    f=dist/info[name]['file']
    assert sha(f.read_bytes())==info[name]['sha256']
    if name=='Full':
        with file_app(br,dist) as p:yield p
        return
    c=br.new_context(offline=engine!='webkit',viewport=dict(width=1320,height=880))
    logs=[]
    def route(r):
        proto=r.request.url.split(':')[0]
        if proto in ['file','blob','data','about']:r.continue_()
        else:logs.append(proto);r.abort()
    try:
        c.route('**/*',route)
        p=c.new_page();p.set_default_timeout(30000)
        p.on('pageerror',lambda e:logs.append(str(e)))
        p.on('websocket',lambda ws:logs.append('socket'))
        p.goto(f.as_uri())
        yield p
        assert not logs,logs
    finally:c.close()
def exercise(p,name):
    models=info[name]['modules']
    for k in ['sealed','vented']:
        button=act(p,'model-box.'+k)
        if 'box.'+k not in models:
            expect(button).to_have_count(0);continue
        button.click()
        expect(p.locator('#module-status')).to_be_hidden()
        x=same(p,k,name)
        for i in [1,2,3,4,5,6]+([7,8] if k=='vented' else [])+[0]:
            act(p,'axis-'+str(i)).click()
            expect(act(p,'axis-'+str(i))).to_have_attribute('aria-pressed','true')
        plot=p.locator('#module-output canvas')
        plot.focus()
        plot.press('Home');plot.press('ArrowRight')
        expect(plot).to_have_attribute('aria-valuenow','1')
        plot.press('End');expect(plot).to_have_attribute('aria-valuenow','512')
        assert x['schema']=='iris.'+k+'.response/1'
    act(p,'lang').click();width(p);act(p,'lang').click()
    print('PASS',name,'curves, CSV and SI, keyboard, 393/1320, bilingual',flush=True)
def full(br):
    with local(br,'Full') as p:
        p.click('#iwLang29')
        expect(p.locator('#iwModules3')).to_have_text('Modules 3A')
        p.click('#iwModules3')
        expect(act(p,'model-box.vented')).to_have_text('Vented box')
        for k,entry in [('sealed',host),('vented',vent)]:
            q,want=node(k)
            a=json.loads(p.evaluate(entry,q))
            print('PASS main & worker A/B/A vs Node',k,compare(want,a),'numerical fields',flush=True)
        exercise(p,'Full')
        act(p,'axis-1').click()
        expect(p.locator('#module-output .legend')).to_contain_text('Port')
        switch(p,'environment.axial').click()
        field(p,'width_m').fill('3.6')
        expect(p.locator('#module-output .legend')).to_contain_text('47.6')
        a=save(p)
        assert any(z['id']=='environment.axial' and z['data']['width_m']==3.6 for z in json.loads(a)['modules'])
        same(p,'vented','room enabled')
        switch(p,'environment.axial').click()
        same(p,'vented','room disabled')
        switch(p,'environment.axial').click()
        expect(field(p,'width_m')).to_have_value('3.6')
        same(p,'vented','room restored')
        field(p,'port.length_m').fill('')
        expect(p.locator('#module-status')).to_contain_text('number')
        expect(act(p,'save')).to_be_disabled();expect(act(p,'csv')).to_have_count(0)
        # An unfinished value in another alignment must never block this model.
        act(p,'model-box.sealed').click()
        same(p,'sealed','other draft')
        expect(act(p,'save')).to_be_disabled()
        act(p,'model-box.vented').click()
        expect(field(p,'port.length_m')).to_have_value('')
        expect(act(p,'csv')).to_have_count(0)
        field(p,'port.length_m').fill('370')
        expect(p.locator('#module-status')).to_contain_text('wall')
        expect(act(p,'si')).to_have_count(0)
        field(p,'port.length_m').fill('231,5')
        result=json.loads(save(p,'si'))
        assert result['alignment']['fb_Hz']<34.17
        switch(p,'box.vented').click()
        expect(p.locator('#module-status')).to_contain_text('disabled')
        expect(act(p,'si')).to_have_count(0)
        disabled=save(p)
        switch(p,'box.vented').click()
        expect(field(p,'port.length_m')).to_have_value('231.5')
        assert json.loads(save(p,'si'))==result
        save(p)
        pick(p,disabled)
        expect(p.locator('#module-status')).to_contain_text('disabled')
        switch(p,'box.vented').click()
        assert json.loads(save(p,'si'))==result
        save(p);act(p,'close').click()
        p.click('#iwLang29')
        p.click('#iwProject');p.click('#iwClose')
        importlib.import_module('driver-shape').opening(p,legacy)
        saved=json.loads(download(p))
        original=download(p,'csv')
        p.click('[data-menu="0"]');p.click('#menu20 [data-do="modules3"]')
        act(p,'snapshot').click()
        expect(p.locator('#module-status')).to_be_hidden()
        result=same(p,'vented','editor project')
        snap=save(p);snapdoc=json.loads(snap)
        assert snapdoc['active']=='box.vented'
        assert [x['id'] for x in snapdoc['modules'] if x['id'].startswith('box.')]==['box.vented']
        act(p,'close').click()
        pick(p,a,True)
        expect(field(p,'width_m')).to_have_value('3.6')
        same(p,'vented','full reopened')
        act(p,'close').click()
        assert json.loads(download(p))==saved
        assert download(p,'csv')==original
        print('PASS snapshot, profile JSON, room round-trip, disabled module, invalid draft, v29 unchanged',flush=True)
        return a
def compact(br,room):
    with local(br,'Compact') as p:
        exercise(p,'Compact')
        assert switch(p,'environment.axial').count()==0
        standard=save(p)
        raw=b'\xef\xbb\xbf \n'+room+b'\r\n'
        pick(p,raw)
        expect(p.locator('#module-status')).to_contain_text('environment.axial')
        expect(act(p,'si')).to_have_count(0)
        assert save(p)==raw
        source=json.loads(standard)
        source['modules'].append({'id':'lab.unknown','version':'1.0.0','enabled':True,
            'data':{'secret':'<img src=x onerror=alert(1)>','number':90071992547409931237}})
        unknown=json.dumps(source,indent=2).encode()+b' \n'
        pick(p,unknown)
        expect(p.locator('#module-status')).to_contain_text('lab.unknown')
        assert save(p)==unknown
        assert p.locator('img').count()==0
        pick(p,standard)
        expect(p.locator('#module-status')).to_be_hidden()
        same(p,'vented','compact reopen')
        print('PASS missing module, exact original byte recovery, no fallback, untrusted metadata',flush=True)
    with local(br,'Sealed') as p:
        exercise(p,'Sealed')
        pick(p,standard)
        expect(p.locator('#module-status')).to_contain_text('box.vented')
        assert save(p)==standard
        expect(act(p,'si')).to_have_count(0)
    with local(br,'Vented') as p:
        exercise(p,'Vented')
with sync_playwright() as pw:
 br=launch(pw,engine)
 try:
    print('Engine',engine,br.version,flush=True)
    room=full(br)
    compact(br,room)
    print('PASS identical complete curves & exports within engine',cases,flush=True)
 finally:br.close()
