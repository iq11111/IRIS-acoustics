# SPDX-License-Identifier: AGPL-3.0-only
"""Real BP4 pane to exported SI response. Run after tools/web.py."""
from pathlib import Path
from importlib import import_module
import os, sys, json, math
from playwright.sync_api import expect,sync_playwright
from browser import download
ed=import_module('editions-ui')
ema=import_module('ema-browser')
chamber=import_module('chamber-browser')
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
tick=ema.tick

def check(p,name):
    en=name=='Full'
    ed.desk(p)
    p.click('#bp422')
    p.click('#go20_box')
    if en:
        p.select_option('#irisLang29Menu','en')
        tick(p)
    def save(ext,cmd='save'):
        x=download(p,cmd)
        (out/(name+ext)).write_bytes(x)
        return x
    old=save('-tube.json')
    tube=save('-tube.csv','csv')
    assert 'slot41' not in json.loads(old)['params']['bp22']
    def port():
        p.click('#go20_box')
        p.click('button[data-do="port"]:visible')
        tick(p)
    port()
    expect(p.locator('#bp41_slot')).to_have_text('Straight slot' if en else 'Прямая щель')
    p.click('#bp41_slot')
    print(name,p.inner_text('#bpPreview41'),flush=True)
    apply=p.locator('#bpApply41')
    for k,v in [('width',0),('width',500),('width',82),('length',12),('length',1000)]:
        p.fill('#bp41_'+k,str(v))
        if v!=82:expect(apply).to_be_disabled()
    assert download(p)==old
    for k,v in [('height',48),('length',214),('end',.7),('qp',27)]:
        p.fill('#bp41_'+k,str(v))
    if en:
        for lang in ['ru','en']:
            p.select_option('#irisLang29Menu',lang);tick(p)
            expect(p.locator('#bp41_slot')).to_have_text('Straight slot' if lang=='en' else 'Прямая щель')
            expect(p.locator('#bp41_width')).to_have_value('82')
    expect(apply).to_be_enabled()
    p.locator('#bpPort41').screenshot(path=out/(name+'-preview.png'))
    apply.click();tick(p)
    print(name,p.inner_text('#bpNow41'),flush=True)
    slot=save('-slot.json')
    q=json.loads(slot)['params']
    a=q['bp22'].pop('slot41')
    assert a==dict(width=82,height=48,length=214,end=.7,qp=27,active=True)
    assert q==json.loads(old)['params']
    q['bp22']['slot41']=a
    curve=save('-slot.csv','csv')
    assert curve!=tube
    ref=p.evaluate("""q=>{
        const input=ChamberProject.fromEffective(ProjectInputs2.prepare(q),{
          frontInset_mm:q.flange+q.xmax,rearInset_mm:q.depth-q.t+q.ventMin,frontRibs_L:0,rearRibs_L:0});
        return JSON.stringify(ChambersSI.solve(input))
    }""",q)
    r=json.loads(ref)
    (out/(name+'-si.json')).write_text(json.dumps(r['network'],indent=2))
    assert q['mount']=='front' and r['topology']=='bp4'
    chamber.check_worker(p,r['network'],ref)
    rows=ema.read(curve)
    assert len(rows)==len(r['rows'])==513
    for t,z in zip(rows,r['rows'],strict=True):
        h=z['heads'][0];u=z['ducts'][0];f=z['radiation'][0]
        expected=[z['frequency_Hz'],z['relative_dB'],z['spl_dB'],math.hypot(*z['impedance_ohm']),
                  h['displacementPeak_m']*1000,u['velocityPeak_m_s'],h['coilReLoss_W'],
                  z['transferPhase_rad'],z['delay_s']*1000,z['impedancePhase_rad'],
                  u['velocityPeak_m_s'],f['spl_dB'],f['phase_rad']]
        for i,(x,y) in enumerate(zip(t,expected,strict=True)):
            (ema.phase if i in [7,9,12] else ema.near)(x,y)
    v=r['volume']
    print(name,'net L',*[c['net_m3']*1000 for c in v['cells']],'Fb',v['cells'][1]['isolated_Hz'],flush=True)
    c=p.locator('#model3d')
    assert c.evaluate('el=>!!el.bp29Anchors.divider&&!el.bp29Anchors.lf')
    c.screenshot(path=out/(name+'-section.png'))
    p.click('#back22');tick(p)
    assert download(p)==old and download(p,'csv')==tube
    p.click('#next22');tick(p)
    assert download(p)==slot and download(p,'csv')==curve
    p.click('#go20_finish');p.click('button[data-do="draw"]:visible')
    sheet=p.locator('#bpReview41')
    expect(sheet).to_be_visible()
    assert not p.locator('#map20').count()
    svg=sheet.locator('svg')
    assert svg.locator('circle').count()==2
    rect=svg.locator('rect').nth(1)
    scale=min(395/q['w'],238/q['h'])
    X=q['w']-q['t']-(q['w']-3*q['t']-q['bp22']['rear']-q['flange']-q['xmax'])/2
    for k,val in [('width',82*scale),('height',48*scale),('x',239+(X-41-q['w']/2)*scale),('y',170-24*scale)]:
        ema.near(float(rect.get_attribute(k)),val)
    svg.screenshot(path=out/(name+'-drawing.png'))
    p.click('button[data-do="svg"]:visible');tick(p)
    assert not p.locator('#d21choices').count()
    port()
    p.click('#bp41_tube')
    apply.click();tick(p)
    assert download(p,'csv')==tube
    p.click('#bp41_slot')
    expect(p.locator('#bp41_width')).to_have_value('82')
    apply.click();tick(p)
    assert download(p)==slot
    if en:p.select_option('#irisLang29Menu','ru')
    ema.load(p,slot)
    assert download(p)==slot and download(p,'csv')==curve
    print('PASS',name,'513 x 13 CSV, worker, Undo/Redo, cutout, export blocked, round return, reopen',flush=True)

with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for name in sys.argv[3:] or ['Car','Full']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as p:check(p,name)
    br.close()
