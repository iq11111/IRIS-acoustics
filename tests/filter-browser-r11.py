"""Offline R11. Optional second directory contains the unchanged Preview 13 builds."""
# SPDX-License-Identifier: AGPL-3.0-only
import json, math, os, sys, subprocess, re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import browser
from browser import download, params

site=Path(sys.argv[1] if len(sys.argv)>1 else 'dist/site')
base=Path(sys.argv[2]) if len(sys.argv)>2 else None

def ready(p):
    p.wait_for_timeout(450)

def start(p,kind):
    p.set_default_timeout(5000)
    for key in ['iwProject','iwClose','go20_box',kind,'go20_signal']:
        p.click('#'+key)
    ready(p)

def freq(p,hp,lp):
    for k,v in [('hp',hp),('lp',lp)]:
        f=p.locator('#v_'+k)
        f.fill(str(v))
        f.press('Tab')
    ready(p)

def orders(p):
    return tuple(p.input_value('#v_'+k+'Order') for k in ['hp','lp'])

def load(p,src):
    p.locator('#file').set_input_files(dict(name='r11.json',mimeType='application/json',buffer=src))
    ready(p)
    p.click('#go20_signal')

def rows(data):
    return [[float(x.replace(',','.')) for x in line.split(';')] for line in data.decode('utf-8-sig').splitlines()[1:]]

def test(engine,kind,en,full):
    saved=None
    if base and full:
        with browser.local_app(engine,base) as p:
            start(p,kind)
            freq(p,25,200)
            saved=download(p)
            assert 'hpOrder' not in params(saved)
            legacy=download(p,'csv')
    with browser.local_app(engine,site) as p:
        start(p,kind)
        if saved:
            load(p,saved)
            assert download(p,'csv')==legacy and 'hpOrder' not in params(download(p))
        if en:
            p.click('#irisLang29')
            ready(p)
        assert orders(p)==('2','2')
        print(p.locator('#v_hpOrder').evaluate('el=>el.parentNode.innerText'))
        expect(p.locator('#editor')).to_contain_text('Butterworth' if en else 'Баттерворта')
        freq(p,0,0)
        off=download(p,'csv')
        freq(p,25,200)
        p.select_option('#v_hpOrder','1')
        ready(p)
        p.select_option('#v_lpOrder','4')
        ready(p)
        assert orders(p)==('1','4')
        exported=download(p)
        x=params(exported)
        assert [x[k] for k in ['hp','lp','hpOrder','lpOrder']]==[25,200,1,4]
        after=download(p,'csv')
        a,b=rows(off),rows(after)
        assert len(a)==len(b)==513
        for u,v in zip(a,b):
            f=u[0]
            assert v[0]==f and v[3]==u[3] and v[9]==u[9]
            expected=-10*math.log10((1+(25/f)**2)*(1+(f/200)**8))
            for i in (1,2):
                assert abs(v[i]-u[i]-expected)<1e-5,(f,i,v[i]-u[i],expected)
            # Independent first-order poles of LP4 plus HP1. Check phase modulo 360.
            phi=math.atan(25/f)
            delay=25/(25**2+f**2)
            for j in range(4):
                t=math.pi*(.5+(2*j+1)/8)
                c,d=-math.cos(t),f/200-math.sin(t)
                phi-=math.atan2(d,c)
                delay+=c/((c*c+d*d)*200)
            assert abs((v[7]-u[7]-math.degrees(phi)+180)%360-180)<1e-5
            if f==100:
                assert abs(v[8]-u[8]-delay*1000/(2*math.pi))<.003
        assert b[256][0]==100
        print(kind,'513 CSV points, SPL, Z, phase Z OK')
        if not full:return
        p.keyboard.press('Control+z')
        ready(p)
        p.click('#go20_signal')
        assert orders(p)==('1','2'),orders(p)
        p.keyboard.press('Control+Shift+z')
        ready(p)
        p.click('#go20_signal')
        assert orders(p)==('1','4')
        freq(p,0,0)
        assert download(p,'csv')==off
        load(p,exported)
        assert orders(p)==('1','4') and download(p,'csv')==after
        p.fill('#freq','100')
        p.press('#freq','Tab')
        for curve,index in [('spl',2),('phase',7)]:
            p.click('#curves [data-k="'+curve+'"]')
            ready(p)
            txt=p.inner_text('#graphValue')
            read=float(re.search(r'[-+]?\d+(?:[.,]\d+)?',txt).group().replace(',','.'))
            assert abs(read-b[256][index])<.006,(curve,txt,b[256][index])
        print(kind,'undo redo bypass JSON OK')

with sync_playwright() as pw:
    engine=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    test(engine,'vented',False,True)
    test(engine,'sealed',True,True)
    for edition in ['Car','Home']:
        browser.HTML='IRIS-'+edition+'.html'
        test(engine,'vented',edition=='Home',False)
    # Compact already supports a modular SI signal. It has no editor for filters.
    fixture=subprocess.check_output(['node','-e',"""
      const k=require('./src/modules/kit.cjs'),m=require('./src/modules/box-vented.cjs').builtIn();
      const x=m.initial();Object.assign(x.source,{hp_Hz:25,lp_Hz:200,hpOrder:1,lpOrder:4});
      console.log(JSON.stringify(k.setup([k.rect(),m]).start(x)))
    """])
    p=engine.new_page(offline=True)
    p.goto((site/'IRIS-Compact.html').resolve().as_uri())
    p.locator('#module-file').set_input_files(dict(name='signals.json',mimeType='application/json',buffer=fixture))
    expect(p.locator('.metrics .note')).to_contain_text('6 дБ/окт')
    p.click('[data-act=lang]')
    expect(p.locator('.metrics .note')).to_contain_text('24 dB/oct')
    assert p.locator('#v_hpOrder, #v_lpOrder').count()==0
    with p.expect_download() as result:
        p.click('[data-act=save]')
    assert json.loads(result.value.path().read_bytes())==json.loads(fixture)
    print('Compact import, read only, save OK')
    engine.close()
