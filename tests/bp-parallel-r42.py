# SPDX-License-Identifier: AGPL-3.0-only
"""Run from source with tests/bp-parallel-r42.py dist/site OUTPUT [Car Full Home]."""
from pathlib import Path
from importlib import import_module
import os,sys,json,math
from playwright.sync_api import expect,sync_playwright
from browser import download
ed=import_module('editions-ui')
ema=import_module('ema-browser')
chamber=import_module('chamber-browser')
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
tick=ema.tick
def check(p,name):
    p.set_default_timeout(6500)
    ed.desk(p)
    p.click('#bp622')
    def port():
        p.click('#go20_box')
        p.click('button[data-do="port"]:visible')
        tick(p)
    port()
    en=name=='Full'
    if en:p.select_option('#irisLang29Menu','en');tick(p)
    expect(p.locator('#bpRear42')).to_have_text('Rear · left' if en else 'Задняя · слева')
    original=download(p)
    base=json.loads(original)['params']
    assert base['bp22']['order']==6
    print(name,base['bp22'],flush=True)
    def save(kind):
        raw=download(p)
        csv=download(p,'csv')
        q=json.loads(raw)['params']
        assert q['mount']=='front'
        assert {**q,'bp22':base['bp22']}==base
        b=q['bp22']
        assert all(b[k]==v for k,v in base['bp22'].items())
        ref=p.evaluate("""q=>{
          const input=ChamberProject.fromEffective(ProjectInputs2.prepare(q),{
            frontInset_mm:q.flange+q.xmax,rearInset_mm:q.depth-q.t+q.ventMin,frontRibs_L:0,rearRibs_L:0});
          return JSON.stringify(ChambersSI.solve(input))
        }""",q)
        r=json.loads(ref)
        assert r['topology']=='bp6-parallel'
        v=r['volume']
        for i,a in enumerate(v['routes']):
            assert a['seat']==a['from']==['front','rear'][i] and a['to']=='outside'
            assert bool(a.get('slot'))==(kind[i]=='S')
        band=p.locator('#bp22band').text_content()
        print(name,kind,'editor band',band,flush=True)
        assert band
        rows=ema.read(csv)
        assert len(rows)==len(r['rows'])==513
        for t,z in zip(rows,r['rows'],strict=True):
            h=z['heads'][0]
            expected=[z['frequency_Hz'],z['relative_dB'],z['spl_dB'],math.hypot(*z['impedance_ohm']),
                     h['displacementPeak_m']*1000,max(u['velocityPeak_m_s'] for u in z['ducts']),h['coilReLoss_W'],
                     z['transferPhase_rad'],z['delay_s']*1000,z['impedancePhase_rad']]
            for u,f in zip(z['ducts'],z['radiation'],strict=True):
                expected.extend([u['velocityPeak_m_s'],f['spl_dB'],f['phase_rad']])
            for j,(x,y) in enumerate(zip(t,expected,strict=True)):
                (ema.phase if j in [7,9,12,15] else ema.near)(x,y)
        print(name,kind,'rear/front L, Hz',[(c['net_m3']*1000,c['isolated_Hz']) for c in v['cells']],flush=True)
        for ext,val in [('.json',raw),('.csv',csv),('-si.json',json.dumps(r['network'],indent=2).encode())]:
            (out/(name+'-'+kind+ext)).write_bytes(val)
        if kind=='SS':chamber.check_worker(p,r['network'],ref)
        canvas=p.locator('#model3d')
        pins=canvas.evaluate('el=>Object.keys(el.bp29Anchors)')
        assert 'divider' in pins and ('lf' in pins)==(kind[0]=='T') and ('lr' in pins)==(kind[1]=='T'),pins
        if kind!='TT':
            if kind=='SS':
                canvas.screenshot(path=out/(name+'-section.png'))
            p.click('#go20_finish');p.click('button[data-do="draw"]:visible')
            sheet=p.locator('#bpReview41')
            expect(sheet).to_be_visible()
            assert not p.locator('#map20').count()
            svg=sheet.locator('svg')
            k=min(395/q['w'],238/q['h'])
            assert svg.locator('circle').count()==2+kind.count('T')
            ix=1
            for i,key in enumerate(['frontSlot42','rearSlot42']):
                if kind[i]=='T':continue
                slot=b[key]
                x=q['t']+(b['rear']-q['depth']+q['t']-q['ventMin'])/2 if i else q['w']-q['t']-(q['w']-3*q['t']-b['rear']-q['flange']-q['xmax'])/2
                rect=svg.locator('rect').nth(ix);ix+=1
                for key,val in [('width',slot['width']*k),('height',slot['height']*k),('x',239+(x-slot['width']/2-q['w']/2)*k),('y',170-slot['height']/2*k)]:
                    ema.near(float(rect.get_attribute(key)),val)
            if kind=='SS':svg.screenshot(path=out/(name+'-drawing.png'))
            p.click('button[data-do="svg"]:visible');tick(p)
            assert not p.locator('#d21choices').count()
            port()
        return raw,csv
    apply=p.locator('#bpApply41')
    def commit():
        expect(apply).to_be_enabled()
        apply.click();tick(p)
    def fill(k,x):p.fill('#bp41_'+k,str(x))
    tt=save('TT')
    fill('end',.82)
    commit()
    b=json.loads(download(p))['params']['bp22']
    assert b['end']==.82 and b['rearEnd42']==base['bp22']['end']
    p.click('#back22');tick(p);assert download(p)==original
    port()
    def choose(side):
        p.click('#bp'+side+'42')
        p.click('#bp41_slot')
    choose('Rear')
    for field,num in [('width',0),('width',160),('width',58),('length',13),('length',980)]:
        fill(field,num)
        if num!=58:expect(apply).to_be_disabled()
    p.click('#bpCancel42')
    assert download(p)==original
    choose('Rear')
    for k,x in zip(['width','height','length','end','qp'],[58,69,328,.64,23]):fill(k,x)
    if en:
        for lang in ['ru','en']:
            p.select_option('#irisLang29Menu',lang);tick(p)
            expect(p.locator('#bp41_width')).to_have_value('58')
    commit()
    ts=save('TS')
    choose('Front')
    for k,x in zip(['width','height','length','end','qp'],[82,48,214,.70,27]):fill(k,x)
    p.locator('#bpPort41').screenshot(path=out/(name+'-preview.png'))
    commit()
    ss=save('SS')
    assert json.loads(ss[0])['params']['bp22']['rearSlot42']==json.loads(ts[0])['params']['bp22']['rearSlot42']
    p.click('#back22');tick(p);assert download(p)==ts[0] and download(p,'csv')==ts[1]
    p.click('#next22');tick(p);assert download(p)==ss[0] and download(p,'csv')==ss[1]
    port()
    p.click('#bpRear42');p.click('#bp41_tube');commit()
    st=save('ST')
    assert json.loads(ss[0])['params']['bp22']['frontSlot42']==json.loads(st[0])['params']['bp22']['frontSlot42']
    p.click('#bpFront42');p.click('#bp41_tube');commit()
    assert download(p,'csv')==tt[1]
    v=json.loads(download(p))['params']['bp22']
    assert not v['frontSlot42']['active'] and not v['rearSlot42']['active']
    if en:p.select_option('#irisLang29Menu','ru');tick(p)
    for raw,csv in (ss,st,ts,tt):
        ema.load(p,raw)
        assert download(p)==raw and download(p,'csv')==csv
    if name=='Car':
        ema.load(p,ss[0]);p.click('#go20_box');p.click('#bp422');tick(p)
        assert download(p)==ss[0] and download(p,'csv')==ss[1]
    print('PASS',name,'TT TS SS ST, 4 x 513 x 16 CSV, worker, Undo/Redo, cancel, actual openings, SVG blocked, reopen',flush=True)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    for name in sys.argv[3:] or ['Car','Full','Home']:
        with ed.window(br,(site/ed.PRODUCTS[name]['file']).resolve().as_uri()) as page:check(page,name)
    br.close()
