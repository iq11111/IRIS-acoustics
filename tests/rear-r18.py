"""D28-53 offline browser exercise, supplied R17 rectangular fixture."""
# SPDX-License-Identifier: AGPL-3.0-only
import os,sys,json,importlib,math
from pathlib import Path
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright,expect
import browser,elbow
from browser import params,download,local_app,reopen
ui=importlib.import_module('driver-shape')
site,out,fixture=map(Path,sys.argv[1:4])
car=sys.argv[4]=='Car'
if car:browser.HTML='IRIS-Car.html'
out.mkdir(parents=True,exist_ok=True)

def verify(p,q,mid):
    ref=elbow.oracle(q,q['portWall26'],q.get('portEdge29','back'),rear_mid=mid)
    got=p.evaluate("""([q,mid,hz])=>{
      let a=DuctProject.fromProject(q);
      if(mid)a=RectDuctSI.rearVariant(a,q.sh/1000);
      a.frequencies_Hz=hz;
      const r=ArraySI.solve(a);
      return [r.volume.net_m3*1000,r.alignment.fb_Hz,r.rows.map(v=>[v.relative_dB,v.transferPhase_rad*180/Math.PI,Math.hypot(...v.impedance_ohm)])]
    }""",[q,mid,elbow.FREQ])
    elbow.near(got[0],ref['net']);elbow.near(got[1],ref['fb'])
    for (db,ph,z),(d,a,v) in zip(got[2],ref['samples'],strict=True):
        elbow.near(db,d,2e-6);elbow.near((ph-a+180)%360-180,0,2e-5);elbow.near(z,v)
    print('Independent 4-point pressure, phase, impedance',q['portWall26'],mid,*got[:2])

def run(p):
    for k in ['iwProject','iwClose','go20_box','vented']:p.click('#'+k)
    doc=json.loads(fixture.read_bytes())
    def shot(n):p.screenshot(path=str(out/(n+'.png')))
    def save(k,sel):
        with p.expect_download() as task:p.click('#'+sel)
        data=task.value.path().read_bytes()
        (out/k).write_bytes(data)
        return data
    ui.opening(p,doc);elbow.tab(p,'Порт')
    raw=download(p);q=params(raw)
    assert q['portWall26']=='back' and q['portEdge29']=='top'
    verify(p,q,False)
    p.click('#viewElbow');ui.tick(p);shot('rear')
    p.select_option('#elbowEdge29','bottom')
    expect(p.locator('#toast')).to_contain_text('пересекает')
    shot('blocked');assert params(download(p))==q
    p.click('#rearStudy18')
    expect(p.locator('#midResult18')).to_contain_text('173,212')
    shot('study')
    verify(p,q,True)
    network=save('study.json','midSave18')
    assert json.loads(network)['ducts'][0]['port']['route']=='rear-mid'
    svg=ET.fromstring(save('study.svg','midSheet18'))
    line=svg.find(".//*[@data-mid-path]")
    assert len(line.get('points').split())==4
    p.locator('#midResult18 svg').screenshot(path=str(out/'sheet.png'))
    p.fill('#midHeight18','231');p.click('#midApply18')
    expect(p.locator('#midError18')).to_contain_text('BAD_REAR_LEGS')
    expect(p.locator('#midHeight18')).to_have_value('34')
    assert p.is_disabled('#midUndo18')
    p.fill('#midHeight18','42');p.click('#midApply18')
    p.click('#midUndo18');expect(p.locator('#midHeight18')).to_have_value('34')
    p.click('#midRedo18');expect(p.locator('#midHeight18')).to_have_value('42')
    p.set_input_files('#midFile18',str(out/'study.json'))
    expect(p.locator('#midHeight18')).to_have_value('34')
    assert save('reopen.json','midSave18')==network
    p.set_input_files('#midFile18',str(fixture))
    expect(p.locator('#midError18')).to_contain_text('rear-mid')
    p.click('#close');assert params(download(p))==q
    print('PASS study JSON, rejection, Undo/Redo, sketch, isolated main state')
    if not car:return
    (out/'rear.svg').write_bytes(elbow.check_sheet(p,q,'back','top'))
    p.select_option('#elbowWall29','top');ui.tick(p)
    p.select_option('#elbowEdge29','back');ui.tick(p)
    p.click('#viewElbow');ui.tick(p);shot('top')
    top=download(p);(out/'top.json').write_bytes(top);qt=params(top)
    assert qt['portWall26']=='top' and qt.get('portEdge29','back')=='back'
    verify(p,qt,False)
    label=p.inner_text('#keyNow')
    p.keyboard.press('Control+z');ui.tick(p);assert params(download(p))==q
    p.keyboard.press('Control+Shift+z');ui.tick(p);assert params(download(p))==qt
    reopen(p,top,label)
    (out/'top.svg').write_bytes(elbow.check_sheet(p,qt,'top','back'))
    print('PASS rear and top stock, openings, cut list, JSON and history')

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    with local_app(b,site) as p:run(p)
    b.close()
