"""Offline Full. Wizard, real QW controls, mitres, SI, worker, JSON, CSV and drawing exports."""
# SPDX-License-Identifier: AGPL-3.0-only
import csv
import hashlib
import io
import json
import math
import os
import re
import sys
import xml.etree.ElementTree as ET
from importlib import import_module
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from browser import local_app, download
from elbow import watch

wave=import_module('wave-browser')
shape=import_module('driver-shape')
tick=shape.tick
cfg=json.loads(Path(__file__).with_name('rogozhin-acceptance.json').read_text())
dist=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
out=Path(os.environ['IRIS_ROG_OUT']) if 'IRIS_ROG_OUT' in os.environ else None
old=Path(os.environ['IRIS_ROG_OLD']) if 'IRIS_ROG_OLD' in os.environ else None


def store(name,raw):
    if out:(out/name).write_bytes(raw)


def shot(p,name):
    if out:p.screenshot(path=str(out/(name+'.png')))


def tab(p):
    p.locator('[data-do="line"]:visible').first.click()
    tick(p)


def save(p,name):
    raw=download(p)
    table=download(p,'csv')
    store(name+'.json',raw)
    store(name+'.csv',table)
    return json.loads(raw),table


def near(x,y,eps=1e-8):
    assert math.isfinite(x) and abs(x-y)<eps,(x,y)


def check(p,name,L,S,tap,deep=True):
    doc,table=save(p,name)
    q=doc['params']
    assert q['flare']=='rogozhin-v1' and not q['free'] and len(q['walls'])==1
    near(q['x'],tap+q['t'])
    r=p.evaluate("""q=>{
      const g=Maze.structure(q),t=ProjectInputs2.prepare(q,{}),r=simulateLine(t,g);
      const input=WaveProject.fromEffective(t,g,[13,31.41,80,91.2,171.135],true);
      const reference=JSON.stringify(WaveguideSI.solve(input));
      const d=document.querySelector('#fold3d').testProjection,P=d.project;
      const errs=[];
      const near=(a,b)=>errs.push(Math.hypot(a[0]-b[0],a[1]-b[1]));
      near(d.motor,P(q.x,q.y,q.depth));
      near(d.inner,P(q.x,q.t,q.t+q.exitW/2));
      near(d.outer,P(0,q.h/2,q.exitZ));
      near(d.boards[0],P(q.t+g.rog.divider/2,q.t,q.d/2));
      for(const [i,v] of g.path.entries())near(d.rogPath[i],P(v.x,q.t,v.z));
      for(const [i,list] of g.rog.mitres.entries())for(const [j,v] of list.entries())
        near(d.rogMitres[i][j],P(v.x,q.t,v.z));
      return {g,input,reference,errs,wave:r.wave,L:r.lengthMm,net:r.net};
    }""",q)
    assert len(r['errs'])==18 and max(r['errs'])<1e-7,r['errs']
    near(r['L'],L)
    near(r['wave']['tap_m']*1000,tap)
    assert r['wave']['engine']=='waveguide.qw/1'
    g=r['g']
    for s in g['segs']:near(s['area'],S)
    net=(L-q['t'])*S/1e4-q['disp']
    near(r['net'],net,1e-9)
    near(g['rog']['integrated'],net,1e-9)
    si=json.loads(r['reference'])
    near(si['geometry']['cabinet']['net_m3']*1000,net,1e-9)
    assert len(si['geometry']['segments'])==5
    for a,pt in zip(si['geometry']['segments'],g['path'][1:],strict=True):
        near(a['end_m'][0]*1000,pt['x'])
        near(a['end_m'][2]*1000,pt['z'])
    store(name+'-si.json',json.dumps(r['input'],indent=2).encode())
    rows=list(csv.reader(io.StringIO(table.decode('utf-8-sig')),delimiter=';'))
    assert len(rows)==514 and all(len(row)==11 for row in rows)
    if deep:
        wave.check_cli(r['input'],rows,name)
        wave.check_worker(p,r['input'],r['reference'])
    print('PASS',name,'axis, tap, volume, nominal + first effective area',r['L'],g['tap'],g['net'],S,g['segments'][0]['area'],flush=True)
    return doc,table,g


def drawings(p,g,q,lang):
    p.click('#go20_finish')
    p.click('button[data-do="draw"]:visible')
    tick(p)
    expect(p.locator('#sheets22 [data-rog-plan]')).to_have_count(1)
    assert not p.locator('.cuts20warn').count(),p.locator('.cuts20warn').all_inner_texts()
    assert p.locator('#sheets22 [data-rog-mitre]').count()>=2
    p.locator('#sheets22 [data-rog-plan]').scroll_into_view_if_needed()
    shot(p,'plan-'+lang)
    for kind in (['svg','pdf'] if lang=='ru' else ['svg']):
        p.click('button[data-do="svg"]:visible')
        with p.expect_download(timeout=45000) as job:
            p.click('#d21choices [data-kind="'+kind+'"]')
        raw=job.value.path().read_bytes()
        store('plan-'+lang+'.'+kind,raw)
        if kind=='pdf':
            assert raw.startswith(b'%PDF-') and b'%%EOF' in raw[-150:]
            continue
        root=ET.fromstring(raw)
        assert len(root.findall('.//*[@data-rog-cut]'))==2
        assert len(root.findall('.//*[@data-rog-bevel="45"]'))==1
        key='Лабиринт Рогожина' if lang=='ru' else 'Rogozhin labyrinth'
        words=' '.join(root.itertext())
        assert key in words,key
        if lang=='en':
            assert '45° mitre · short edge ' in words and 'Скос 45°' not in words,words
        else:
            assert 'Скос 45°' in words and '45° mitre · short edge ' not in words,words
        # Use actual exported stock, including rotations on the sheets.
        stock={}
        for line in root.itertext():
            match=re.match(r'^№\s*(\d+)\s*·.*·\s*([\d.,\s]+)×\s*([\d.,\s]+)\s*(мм|mm)$',line.strip())
            if not match:continue
            idx=int(match.group(1))
            assert idx not in stock
            stock[idx]=sorted(float(''.join(t.split()).replace(',','.')) for t in match.groups()[1:3])
        w,h,d,t=(q[x] for x in ['w','h','d','t'])
        H,D=h-2*t,d-2*t
        want=[(w,h)]*2+[(w,D)]*2+[(D,H),((d-t)/2,H),(w-2*t-q['exitW'],H)]+[(g['rog']['span'],H)]*2
        assert sorted(stock)==list(range(1,10)),stock
        for i,expected in enumerate(want,1):
            for side,size in zip(stock[i],sorted(expected),strict=True):near(side,size,.0050001)
        def points(el):
            return [complex(*map(float,p.split(','))) for p in el.attrib['points'].split()]
        v=points(root.find('.//*[@data-rog-axis]'))
        ref=[complex(a['x'],a['z']) for a in g['path']]
        scale=(v[1]-v[0])/(ref[1]-ref[0])
        near(scale.imag,0)
        assert scale.real>0
        def verify(drawing,model):
            for x,y in zip(drawing,model,strict=True):
                near(abs((x-v[0])/scale+ref[0]-y),0,1e-7)
        verify(v,ref)
        for i,mitre in enumerate(g['rog']['mitres']):
            pts=points(root.find('.//*[@data-rog-cut="'+str(i)+'"]'))
            verify(pts,[complex(a['x'],a['z']) for a in mitre])
    print('PASS finish, actual cut list, projected SVG axis and mitres',lang,flush=True)
    p.click('#go20_box')
    tick(p)

def run(p):
    p.set_default_timeout(12000)
    assert '3E-3 Rogozhin · panel maps' in p.title()
    for key in ['iwProject','iwClose','go20_box']:p.click('#'+key)
    watch(p.locator('#fold3d'))
    p.click('#qw')
    tick(p)
    tab(p)
    base,original=save(p,'old')
    assert base['params']['flare']=='flat'
    if old:
        assert base['params']==json.loads((old/'qw.json').read_bytes())['params']
        assert original==(old/'qw.csv').read_bytes()
        assert hashlib.sha256(original).hexdigest()==cfg['parentDemo']['oldCsvSHA256']
    shot(p,'start')
    p.locator('#rogLaunch').press('Enter')
    expect(p.locator('#rogThird')).to_be_checked()
    expect(p.locator('#rog_S')).to_have_value('706.86')
    p.fill('#rog_S','490')
    expect(p.locator('#rogProblem')).to_contain_text('магнитом')
    expect(p.locator('#rogApply')).to_be_disabled()
    shot(p,'invalid')
    p.click('#rogCancel')
    assert json.loads(download(p))['params']==base['params'] and download(p,'csv')==original
    p.click('#rogLaunch')
    shot(p,'draft')
    p.click('#rogApply')
    tick(p)
    expect(p.locator('#rogEdit')).to_be_visible()
    shot(p,'ru')
    d1,c1,g1=check(p,'default',3000,706.86,1000)
    for hz in ['28,58','85,75','142,92']:expect(p.locator('#rogReference')).to_contain_text(hz)
    p.keyboard.press('Control+z')
    tick(p)
    assert json.loads(download(p))['params']==base['params'] and download(p,'csv')==original
    p.keyboard.press('Control+Shift+z')
    tick(p)
    assert json.loads(download(p))['params']==d1['params'] and download(p,'csv')==c1
    # A real orbit gesture changes the camera but never the tap, stock or pressure.
    canvas=p.locator('#fold3d')
    view="c=>c.testProjection.rogPath"
    before=canvas.evaluate(view)
    b=canvas.bounding_box()
    x,y=b['x']+.18*b['width'],b['y']+.22*b['height']
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x+88,y+96,steps=12)
    p.mouse.up()
    tick(p)
    assert canvas.evaluate(view)!=before
    assert canvas.evaluate("""(c,q)=>{
      const d=c.testProjection;
      for(const X of [0,q.w])for(const Y of [0,q.h])for(const Z of [0,q.d]){
        const [x,y]=d.project(X,Y,Z);
        if(!(x>=0&&x<=c.clientWidth&&y>=0&&y<=c.clientHeight))return false;
      }
      return true;
    }""",d1['params'])
    shot(p,'orbit')
    assert json.loads(download(p))['params']==d1['params'] and download(p,'csv')==c1
    p.click('#compare')
    p.click('#rogEdit')
    p.fill('#rog_L','3287.123456')
    p.fill('#rog_S','765.125')
    p.fill('#rog_t','19')
    p.fill('#rog_h','416')
    expect(p.locator('#rogThird')).to_be_checked()
    p.click('#rogApply')
    tick(p)
    d2,c2,g2=check(p,'long',3287.123456,765.125,3287.123456/3,False)
    assert c1!=c2
    expect(p.locator('#keyOld')).to_be_visible()
    p.click('#compare')
    p.click('#rogEdit')
    p.fill('#rog_tap','1520')
    expect(p.locator('#rogApply')).to_be_disabled()
    expect(p.locator('#rogThird')).not_to_be_checked()
    p.fill('#rog_tap','833.378912')
    p.click('#rogApply')
    tick(p)
    d3,c3,g3=check(p,'manual',3287.123456,765.125,833.378912)
    assert c2!=c3 and g2['net']==g3['net'] and g2['path']==g3['path']
    p.click('#rogEdit')
    expect(p.locator('#rogThird')).not_to_be_checked()
    p.click('#rogApply')
    tick(p)
    assert json.loads(download(p))['params']==d3['params']
    p.click('#irisLang29')
    tick(p)
    expect(p.locator('#rogNameLine')).to_have_text('Rogozhin labyrinth')
    expect(p.locator('#qwEngine3e')).to_contain_text('833.38 mm')
    expect(p.locator('#rogReference')).to_contain_text('Ideal guide')
    shot(p,'en')
    p.click('#rogEdit')
    p.fill('#rog_S','200')
    expect(p.locator('#rogProblem')).to_contain_text('magnet')
    p.click('#rogCancel')
    assert download(p,'csv')==c3
    drawings(p,g3,d3['params'],'en')
    p.click('#irisLang29')
    tick(p)
    shape.opening(p,d1)
    p.click('#go20_box')
    tick(p)
    assert json.loads(download(p))['params']==d1['params'] and download(p,'csv')==c1
    drawings(p,g1,d1['params'],'ru')
    for patch in [dict(flare='rogozhin-v2'),dict(exitSide='right'),dict(x=26),dict(walls=[]),dict(free=True),dict(fill='4')]:
        shape.opening(p,{**d1,'params':{**d1['params'],**patch}},ok=False)
        tick(p)
        assert json.loads(download(p))['params']==d1['params']
        assert download(p,'csv')==c1
    shape.opening(p,d3)
    p.click('#go20_box')
    tick(p)
    assert json.loads(download(p))['params']==d3['params'] and download(p,'csv')==c3
    tab(p)
    p.click('#rogEdit')
    p.click('#rogThird')
    p.click('#rogApply')
    tick(p)
    assert download(p,'csv')==c2
    p.locator('[data-do="size"]:visible').first.click()
    tick(p)
    p.click('#sealed')
    tick(p)
    assert json.loads(download(p))['params']['flare']!='rogozhin-v1'
    p.click('#qw')
    tick(p)
    tab(p)
    assert json.loads(download(p))['params']==d2['params'] and download(p,'csv')==c2
    print('PASS rotation, isolated change to sealed and restoration of the preset',flush=True)
    p.click('#rogDetach')
    p.click('#rogLeave')
    tick(p)
    assert json.loads(download(p))['params']['flare']=='flat'
    shape.opening(p,base)
    p.click('#go20_box')
    tick(p)
    assert json.loads(download(p))['params']==base['params'] and download(p,'csv')==original
    print('PASS project, unchanged v29, RU/EN, Undo/Redo, manual x and precision, restore, blocked imports',flush=True)


if __name__=='__main__':
    if out:out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        with local_app(browser,dist) as page:
            try:run(page)
            except Exception:
                shot(page,'failure')
                raise
        browser.close()
