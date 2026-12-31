"""D28-54, offline. Test the actual two grips, save, restore and plate sketch."""
# SPDX-License-Identifier: AGPL-3.0-only
import json,sys,os,math,importlib
from pathlib import Path
from xml.etree import ElementTree as ET
import browser,elbow
from browser import local_app,download,params
from playwright.sync_api import sync_playwright,expect
site,out,fixture=map(Path,sys.argv[1:4])
if sys.argv[4]=='Car':browser.HTML='IRIS-Car.html'
out.mkdir(parents=True,exist_ok=True)
ui=importlib.import_module('driver-shape')

def check(p,network,q):
    port=network['ducts'][0]['port']
    z,y=[port['anchors'][k]*1000 for k in ('inletZ_m','outletY_m')]
    expected=elbow.oracle(dict(q,sh=port['sections'][0]['height_m']*1000),'back','top',rear_mid=True,anchors=(z,y))
    got=p.evaluate("""([n,f])=>{
      const r=ArraySI.solve({...n,frequencies_Hz:f});
      return [r.volume.net_m3*1000,r.alignment.fb_Hz,r.duct.effectiveLength_m*1000,
        r.rows.map(a=>[a.relative_dB,a.transferPhase_rad*180/Math.PI,Math.hypot(...a.impedance_ohm)])]
    }""",[network,elbow.FREQ])
    for key,v in zip(['net','fb','leff'],got[:3]):elbow.near(v,expected[key])
    for (db,ph,z0),(d,a,v) in zip(got[3],expected['samples'],strict=True):
        elbow.near(db,d,2e-6);elbow.near((ph-a+180)%360-180,0,2e-5);elbow.near(z0,v)
    print('independent SI',z,y,got[:3])

def run(p):
    p.on('pageerror',lambda e:print('page error',e))
    for k in ('iwProject','iwClose','go20_box','vented'):p.click('#'+k)
    ui.opening(p,json.loads(fixture.read_bytes()));elbow.tab(p,'Порт')
    before=params(download(p));p.click('#rearStudy18')
    fields=['#inlet19','#outlet19','#midHeight18']
    def values():return tuple(float(p.input_value(x)) for x in fields)
    def shot(n):p.screenshot(path=str(out/(n+'.png')))
    def save(name):
        with p.expect_download() as job:p.click('#midSheet18' if name.endswith('.svg') else '#midSave18')
        b=job.value.path().read_bytes();(out/name).write_bytes(b);return b
    def load(name):
        p.set_input_files('#midFile18',str(out/name))
    def drag(axis,mm,cancel=False):
        sel=p.locator('[data-grip="'+axis+'"]')
        sel.scroll_into_view_if_needed()
        x,y,k=sel.evaluate("""el=>{
         let r=el.getBoundingClientRect();
         return [r.x+r.width/2,r.y+r.height/2,document.querySelector('#route19 [data-route-section]').getScreenCTM().a/1000]
        }""")
        p.mouse.move(x,y);p.mouse.down()
        p.mouse.move(x+(axis=='z')*mm*k,y+(axis=='y')*mm*k,steps=3);ui.tick(p)
        print('dragging',axis,mm,values(),p.inner_text('#midError18'))
        assert p.is_disabled('#midSave18')
        if cancel:p.keyboard.press('Escape')
        p.mouse.up();ui.tick(p)
        assert not p.is_disabled('#midSave18')
    def enter(z,y,s):
        for k,v in zip(fields,(z,y,s)):p.fill(k,str(v))
        assert p.is_disabled('#midSave18')
        p.click('#midApply18');ui.tick(p)
    assert values()==(320,310,34)
    shot('initial')
    fixed=save('fixed.json')
    drag('z',-60);a=values()
    assert abs(a[0]-260)<2 and a[1:]==(310,34),a
    drag('y',80);b=values()
    assert abs(b[1]-390)<2 and b[0]==a[0],b
    shot('drag')
    dragged=save('drag.json')
    check(p,json.loads(dragged),before)
    p.click('#midUndo18');assert values()==a
    p.click('#midRedo18');assert values()==b
    drag('z',20,True);assert values()==b
    drag('y',-360);assert values()==b
    shot('blocked')
    assert save('after-block.json')==dragged
    p.click('#midUndo18');assert values()==a
    p.click('#midRedo18');assert values()==b
    enter(260,390,34)
    assert values()==(260,390,34)
    expect(p.locator('#read19')).to_contain_text('19,64')
    assert p.locator('#read19 polyline').count()==1
    snap=save('offset.json');check(p,json.loads(snap),before)
    svg=ET.fromstring(save('offset.svg'))
    path=svg.find(".//*[@data-mid-path]").get('points').split()
    for s,pair in zip(path,[(.26,.035),(.605,.035),(.605,.39),(.64,.39)],strict=True):
        for v,x in zip(s.split(','),pair):elbow.near(float(v),x)
    p.locator('#midResult18 svg').screenshot(path=str(out/'sketch.png'))
    enter(300.5,393.04,44);assert values()==(300.5,393.04,44)
    check(p,json.loads(save('fractional.json')),before)
    p.click('#center19');assert values()==(320,310,44)
    p.click('#close');assert params(download(p))==before
    p.click('#rearStudy18');load('offset.json')
    expect(p.locator('#outlet19')).to_have_value('390')
    assert save('reloaded.json')==snap
    damaged=json.loads(snap)
    damaged['ducts'][0]['port']['anchors']['inletZ_m']+=.02
    p.set_input_files('#midFile18',dict(name='inconsistent.json',mimeType='application/json',buffer=json.dumps(damaged).encode()))
    expect(p.locator('#midError18')).to_contain_text('PATH_LENGTH')
    assert save('after-tamper.json')==snap
    load('fixed.json');expect(p.locator('#outlet19')).to_have_value('310')
    assert save('fixed-again.json')==fixed
    p.click('#close');assert params(download(p))==before
    print('PASS two grip edits, cancellation, rejection, exact inputs, independent pressure, SI and A4')

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    with local_app(b,site) as page:run(page)
    b.close()
