"""Offline application-level exercise. Use file access, controls and actual downloads."""
from pathlib import Path
import sys, os, hashlib, json, math, csv, io
from importlib import import_module
from playwright.sync_api import sync_playwright,expect
from browser import download
from stage2_browser import launch
shape=import_module('driver-shape')
tick=shape.tick
root=Path(__file__).resolve().parents[1]
out=Path(os.environ['EMA_SAMPLES']).resolve() if 'EMA_SAMPLES' in os.environ else None
refs={}
if not __debug__: raise RuntimeError('Assertions required')

def read(rows):
    data=list(csv.reader(io.StringIO(rows.decode('utf-8-sig')),delimiter=';'))[1:]
    return [[float(n.replace(',','.')) for n in row] for row in data]

def near(a,b,eps=6e-7):
    assert math.isfinite(a) and abs(a-b)<=eps,(a,b,eps)

def phase(a,b):
    near(math.remainder(a-b*180/math.pi,360),0)

def worker(p,raw):
    check=p.evaluate(r"""async raw=>{
      const g=JSON.parse(raw).network;
      const url=URL.createObjectURL(new Blob([document.querySelector('#flexCode13').textContent],{type:'text/javascript'}));
      const w=new Worker(url);
      let requestId=0;
      function run(input){
        const ticket={requestId:++requestId,projectRevision:5};
        return new Promise((done,fail)=>{
          const timer=setTimeout(()=>fail(Error('Worker timed out')),30000);
          w.onmessage=({data})=>{
            clearTimeout(timer);
            if(data.ticket?.requestId!==requestId||data.ticket?.projectRevision!==5)return fail(Error('Stale ticket'));
            done(data);
          };
          w.onerror=e=>{clearTimeout(timer);fail(Error(e.message))};
          w.postMessage({type:'ema-si/1',input,ticket})
        });
      }
      try{
        const a=await run(g);
        const b=await run({...g,heads:[]});
        const c=await run(g);
        return [a.type,JSON.stringify(a.result)===raw,b.type,!!b.code&&!!b.path,JSON.stringify(c.result)===raw];
      }finally{w.terminate();URL.revokeObjectURL(url)}
    }""",raw.decode())
    assert check==['ema-response/1',True,'ema-error/1',True,True],check

def snap(p,key):
    report=p.locator('#ema29')
    if not report.evaluate('e=>e.open'):report.locator('summary').click()
    expect(p.locator('#emaFile29')).to_be_enabled()
    # This entry also runs against an isolated Full HTML without a release site.
    with p.expect_download() as pending:
        p.locator('#emaFile29').click(delay=125)
    raw=pending.value.path().read_bytes()
    if key not in refs:worker(p,raw)
    a=json.loads(raw)
    assert a['schema']=='iris.ema.response/1'
    n=len(a['network']['heads'])
    assert len(a['rows'])==513
    expect(report.locator('[data-driver]')).to_have_count(n)
    proj=download(p)
    curve=download(p,'csv')
    table=read(curve)
    for c,t in zip(table,a['rows'],strict=True):
        near(c[0],t['frequency_Hz']);near(c[1],t['relative_dB']);near(c[2],t['spl_dB'])
        near(c[3],abs(complex(*t['impedance_ohm'])));near(c[4],t['peakMax_m']*1e3)
        near(c[5],max(t.get('portVelocityPeak_m_s',0),t.get('gapVelocityPeak_m_s',0)))
        near(c[6],sum(h['coilReLoss_W'] for h in t['heads']))
        phase(c[7],t['transferPhase_rad']);near(c[8],t['delay_s']*1e3);phase(c[9],t['impedancePhase_rad'])
    ref=(hashlib.sha256(raw).hexdigest(),hashlib.sha256(curve).hexdigest())
    assert refs.setdefault(key,ref)==ref,(key,ref,refs[key])
    print(key,n,'heads',a['wiring']['series'],'S',a['wiring']['parallel'],'P',*map(lambda v:v[:16],ref),flush=True)
    if out and key.startswith('case-') and not (out/(key+'.json')).exists():
        out.mkdir(exist_ok=True,parents=True)
        (out/(key+'.json')).write_bytes(proj)
        (out/(key+'.csv')).write_bytes(curve)
        (out/(key+'.si.json')).write_text(json.dumps(a['network'],indent=2)+'\n')
    return a,proj

def load(p,raw):
    p.click('[data-menu="0"]')
    with p.expect_file_chooser() as job:
        p.click('#menu20 [data-do="open"]')
    job.value.set_files(dict(name='iris.json',mimeType='application/json',buffer=raw))
    expect(p.locator('#toast')).to_contain_text('Проект открыт')
    tick(p)
    p.click('#go20_box')
    tick(p)

def language(p):
    p.click('#irisLang29')
    tick(p)
    p.click('#go20_box')
    expect(p.locator('#ema29 summary')).to_contain_text('Per driver')
    if not p.locator('#ema29').evaluate('e=>e.open'):p.locator('#ema29 summary').click()
    expect(p.locator('#emaValues29')).to_contain_text('RMS values')
    p.click('#irisLang29')
    tick(p)
    p.click('#go20_box')
    expect(p.locator('#ema29 summary')).to_contain_text('По головкам')

def history(p,saved):
    ed=import_module('editions-ui')
    journal=import_module('journal')
    p.click('#backup21')
    journal.wait_history(p)
    box=p.locator('#b21list [data-project="EMA four"]')
    if not box.evaluate('el=>el.open'):box.locator('summary').click()
    focus=box.locator('.b21step[aria-current="true"]')
    expect(focus).to_have_count(1)
    uid=focus.get_attribute('data-id')
    assert json.loads(ed.grab(p.locator('#b21json')))==saved
    p.keyboard.press('Escape')
    p.select_option('#driverWire29','series')
    tick(p)
    p.click('#backup21')
    journal.wait_history(p)
    if not box.evaluate('el=>el.open'):box.locator('summary').click()
    target=box.locator('.b21step[data-id="'+uid+'"]')
    expect(target).to_have_attribute('aria-current','false')
    target.click()
    expect(target).to_have_attribute('aria-current','true')
    assert json.loads(ed.grab(p.locator('#b21json')))==saved
    p.keyboard.press('Escape')
    p.click('#go20_box')
    tick(p)
    assert json.loads(download(p))==saved
    expect(p.locator('#driverWire29')).to_have_value('sp5')
    print('PASS mixed history, restore and JSON',flush=True)

def matrix(p):
    # Descending counts preserve the known non-overlapping ten-head layout.
    count=0
    for n in range(10,0,-1):
        if n<10:
            p.select_option('#driverCount29',str(n))
            tick(p)
        expect(p.locator('#driverCount29')).to_have_value(str(n))
        keys={1:'parallel'}
        if n>1:
            keys[n]='series'
            keys.update({k:'sp'+str(k) for k in range(2,n) if n%k==0})
            assert p.locator('#driverWire29 option').evaluate_all('xs=>xs.map(x=>x.value)')==list(keys.values())
        for k,wire in keys.items():
            if n>1:
                p.select_option('#driverWire29',wire)
                tick(p)
                expect(p.locator('#driverWire29')).to_have_value(wire)
            if not p.locator('#ema29').evaluate('e=>e.open'):p.locator('#ema29 summary').click()
            expect(p.locator('#ema29 [data-driver]')).to_have_count(n)
            expect(p.locator('#emaFile29')).to_be_enabled()
            expect(p.locator('.emaLead29')).to_contain_text(str(k)+'S × '+str(n//k)+'P')
            raw=json.loads(download(p))
            near(raw['params']['rated21'],4*k*k/n)
            if n>1:assert raw['params']['twin21']['wire']==wire
            else:assert 'twin21' not in raw['params']
            assert ('box.ema' in raw.get('moduleVersions',{})) == (wire.startswith('sp'))
            count+=1
        if n>1:
            p.select_option('#driverWire29','parallel')
            tick(p)
    assert count==27
    print('PASS Full interactive wiring choices',count,flush=True)

def test(p,name,engine):
    ed=import_module('editions-ui')
    assert '3B' in p.title()
    ed.desk(p)
    template=shape.demonstration(json.loads(download(p)))
    q=template['params']
    q.update(name='IRIS synthetic',project='EMA four',w=1540,h=650,d=480,x=157,y=170,
         pd=80,px=1401,py=482,pl=220,volts=2.83,rs=.31,rated21=4,vas=58.2,
         angle=23,dist=2.1,fill='1',portFriction=True,le=.9,sd=330,vent=True,end=.732,
         driverWall29='front')
    load(p,json.dumps(template).encode())
    one,_=snap(p,'case-one')
    p.select_option('#driverCount29','4')
    tick(p)
    expect(p.locator('#driverCount29')).to_have_value('4')
    expect(p.locator('#driverWire29')).to_have_value('parallel')
    p.select_option('#driverWire29','sp2')
    tick(p)
    expect(p.locator('#driverWire29')).to_have_value('sp2')
    a,data=snap(p,'case-four-vented')
    loaded=json.loads(data)
    assert loaded['moduleVersions']['box.ema']==1 and loaded['params']['rated21']==4
    assert a['wiring']['paths']==[['h1','h2'],['h3','h4']]
    p.keyboard.press('Control+z');tick(p)
    expect(p.locator('#driverWire29')).to_have_value('parallel')
    assert json.loads(download(p))['params']['rated21']==1
    p.keyboard.press('Control+Shift+z');tick(p)
    expect(p.locator('#driverWire29')).to_have_value('sp2')
    assert json.loads(download(p))==loaded
    p.click('[data-remove-head="1"]')
    expect(p.locator('#heads29 [role=status]')).to_contain_text('соединение')
    assert json.loads(download(p))==loaded
    load(p,data)
    snap(p,'case-four-vented')
    assert json.loads(download(p))==loaded
    language(p)
    unknown=dict(loaded,moduleVersions={'box.ema':73})
    ed.recover(p,json.dumps(unknown,ensure_ascii=False,indent=2).encode(),'box.ema')
    assert json.loads(download(p))==loaded
    noversion=dict(loaded)
    del noversion['moduleVersions']
    ed.recover(p,json.dumps(noversion).encode(),'box.ema')
    assert json.loads(download(p))==loaded
    p.click('#sealed');tick(p)
    b,sz=snap(p,'case-four-sealed')
    assert not b['network']['ducts']
    near(b['volume']['net_m3']-a['volume']['net_m3'],a['duct']['displacement_m3'],1e-12)
    p.select_option('#driverWire29','series');tick(p)
    p.select_option('#driverCount29','10');tick(p)
    expect(p.locator('#driverCount29')).to_have_value('10')
    assert p.locator('#driverWire29 option').evaluate_all("xs=>xs.map(x=>x.value)") == ['parallel','series','sp2','sp5']
    p.select_option('#driverWire29','sp5');tick(p)
    t,tenRaw=snap(p,'case-ten-sealed')
    assert t['wiring']['series']==5 and t['wiring']['parallel']==2
    near(json.loads(tenRaw)['params']['rated21'],10)
    p.set_viewport_size(ed.MOBILE)
    p.click('#go20_box');tick(p)
    expect(p.locator('#heads29')).to_be_visible()
    assert p.locator('#heads29').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    if not p.locator('#ema29').evaluate('e=>e.open'):p.locator('#ema29 summary').click()
    expect(p.locator('#ema29 [data-driver]')).to_have_count(10)
    assert p.locator('#ema29').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    if os.getenv('EMA_INSPECT') and name=='Full' and engine=='chromium':
        p.locator('#ema29').screenshot(path=str(Path(os.environ['EMA_INSPECT'])/'heads.png'))
    p.set_viewport_size(ed.VIEW)
    p.click('#go20_box')
    p.select_option('#driverWire29','sp2');tick(p)
    ten=json.loads(download(p))
    assert ten['workspaceR2']['stored']['vented']['params']==loaded['params']
    p.click('#vented');tick(p)
    # R2 recalls the saved, valid four-head alignment instead of overwriting it.
    expect(p.locator('#driverCount29')).to_have_value('4')
    _,recalled=snap(p,'case-four-vented')
    back=json.loads(recalled)
    assert back['params']==loaded['params']
    assert back['workspaceR2']['stored']['sealed']['params']==ten['params']
    # A legacy single-alignment file has no stored vented variant. Its first
    # switch must still exercise the original ten-head basket/port collision.
    del ten['workspaceR2']
    load(p,json.dumps(ten).encode())
    expect(p.locator('#driverCount29')).to_have_value('10')
    if not p.locator('#ema29').evaluate('e=>e.open'):p.locator('#ema29 summary').click()
    expect(p.locator('#ema29 [data-driver]')).to_have_count(10)
    expect(p.locator('#emaFile29')).to_be_enabled()
    prior=json.loads(download(p))
    assert prior['params']['vent'] is False
    p.click('#vented');tick(p)
    expect(p.locator('#toast')).to_contain_text('Проверьте посадку перед сменой оформления')
    expect(p.locator('#driverCount29')).to_have_value('10')
    assert json.loads(download(p))==prior
    # The rejected switch leaves a valid sealed project. Verify its SI state,
    # then explicitly load a legacy vented design with the same collision.
    if not p.locator('#ema29').evaluate('e=>e.open'):p.locator('#ema29 summary').click()
    expect(p.locator('#emaFile29')).to_be_enabled()
    expect(p.locator('#ema29 [data-driver]')).to_have_count(10)
    ten['params']['vent']=True
    load(p,json.dumps(ten).encode())
    if not p.locator('#ema29').evaluate('e=>e.open'):p.locator('#ema29 summary').click()
    conflict=json.loads(download(p))
    bad=conflict['params']
    assert bad['vent'] and (bad['px'],bad['py'])==(ten['params']['px'],ten['params']['py'])
    assert any(math.hypot(h['x']-bad['px'],h['y']-bad['py']) < (bad['diam']+bad['pd'])/2
               for h in [bad,bad['twin21'],*bad['twin21']['more']])
    expect(p.locator('#emaFile29')).to_be_disabled()
    expect(p.locator('#ema29 [data-driver]')).to_have_count(0)
    bad.update(px=950,py=580)
    load(p,json.dumps(conflict).encode())
    t,raw=snap(p,'case-ten-vented')
    assert t['wiring']['series']==2 and t['wiring']['parallel']==5
    near(json.loads(raw)['params']['rated21'],1.6)
    load(p,tenRaw)
    assert json.loads(download(p))==json.loads(tenRaw)
    if name=='Full':
        history(p,json.loads(tenRaw))
        matrix(p)
    print('PASS desktop, wiring, CSV, 393 px, unknown version, undo, RU/EN',name,engine,flush=True)
    return data
def run(engine):
    ed=import_module('editions-ui')
    refs.clear()
    with sync_playwright() as pw:
        br=launch(pw,engine)
        try:
            for name in ['Full','Car','Home']:
                with ed.isolated(br,name) as p:
                    probe=test(p,name,engine)
            with ed.isolated(br,'Compact') as p:
                ed.locked(p,probe)
                assert p.locator('#heads29').count()==0
                for token in ['ArraySI=', 'EMAGraphSI=', 'EMAFlowSI=', 'ArrayModule3B=', 'ArrayProject=']:
                    assert token not in p.content(),token
                print('PASS Compact rejects and preserves desktop bytes',flush=True)
        finally:br.close()
if __name__=='__main__':
    for engine in sys.argv[1:] or ('chromium','firefox','webkit'):run(engine)
