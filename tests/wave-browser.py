"""Chromium, offline. Actual QW entry, prior v29 project and the bundled Flex worker."""
# SPDX-License-Identifier: AGPL-3.0-only
from pathlib import Path
from importlib import import_module
import csv
import io
import json
import math
import os
import subprocess
import sys
import tempfile
from playwright.sync_api import expect, sync_playwright
from browser import download, local_app

ROOT=Path(__file__).resolve().parents[1]
shape=import_module("driver-shape")
dist=Path(sys.argv[1] if len(sys.argv)>1 else "dist")
out=Path(os.environ["IRIS_WAVE_OUT"]) if "IRIS_WAVE_OUT" in os.environ else None
old=Path(os.environ["IRIS_WAVE_OLD"]) if "IRIS_WAVE_OLD" in os.environ else None
eps=json.loads((ROOT/'tests/wave-acceptance.json').read_text())['comparison']['csv']


def check_live_axis(p,doc):
    # Obstruct and restore a passage while an input still has focus.
    # Waiting for blur used to show stale results, move the picker
    # under the pointer and silently edit the previous board.
    q=doc['params']
    board=p.locator('#boardPicker button[data-idx="0"]')
    board.click()
    tag=p.locator('#qwEngine3e')
    field=p.locator('#fp_x2')
    picker=p.locator('#boardPicker')
    height=lambda:tag.evaluate('el=>el.getBoundingClientRect().height')
    start=height()
    assert start>0
    for x,valid in ((round(q['w']-q['t'],4),False),(q['boards'][0]['x2'],True)):
        field.fill(str(x))
        shape.tick(p)
        expect(field).to_be_focused()
        assert p.locator('#csv').is_disabled()!=valid
        msg=tag.inner_text()
        assert ('183,81 мм' in msg)==valid and bool(msg),msg
        assert abs(height()-start)<1
        top=picker.bounding_box()['y']
        field.press("Tab")
        shape.tick(p)
        assert tag.inner_text()==msg and abs(picker.bounding_box()['y']-top)<1
    second=p.locator('#boardPicker button[data-idx="1"]')
    second.click()
    assert second.evaluate('b=>b.classList.contains("on")')
    board.click()
    assert json.loads(download(p))['params']==q
    print('PASS live QW status before blur, stable picker and restored project',flush=True)


def check_cli(spec,cells,name):
    # Pass the browser SI snapshot through the actual Node entry point.
    # The native CLI does not know project units, UI or localized CSV.
    si=dict(spec,profile=False,frequencies_Hz=[10*100**(i/512) for i in range(513)])
    with tempfile.TemporaryDirectory() as tmp:
        src=Path(tmp)/'guide.json'
        src.write_text(json.dumps(si),encoding='utf8')
        result=json.loads(subprocess.check_output(['node','tools/chambers/solve.cjs',str(src)],cwd=ROOT))
    worst=0
    for values,row in zip(cells[1:],result['rows'],strict=True):
        r=row['response']
        field=r['field']
        e=r['electrical']
        expected=[row['frequency_Hz'],field['relative_dB'],field['spl_dB'],math.hypot(*e['impedance_ohm']),
            r['cone']['displacementPeak_m']*1000,r['mouth']['peak_m_s'],r['watts']['coilRe_W'],
            math.degrees(field['transferPhase_rad']),field['delay_s']*1000,
            math.hypot(*row['tapZ_Pa_s_m3'])/1000,math.degrees(e['impedancePhase_rad'])]
        for j,(x,y) in enumerate(zip(values,expected,strict=True)):
            delta=float(x.replace(',','.'))-y
            if j in (7,10):delta=math.remainder(delta,360)
            assert abs(delta)<=eps,(name,row['frequency_Hz'],j,delta)
            worst=max(worst,abs(delta))
    print('PASS CLI vs all 513 x 11 CSV fields',name,'maximum rounding error',worst,flush=True)


def check_worker(page,spec,ref):
    result=page.evaluate("""async ([q,reference])=>{
        const body=document.querySelector('#flexCode13').textContent;
        const url=URL.createObjectURL(new Blob([body],{type:'text/javascript'}));
        const w=new Worker(url);
        try{
          let requestId=0;
          function run(input) {
            const ticket={requestId:++requestId,projectRevision:requestId===1?7:8};
            return new Promise((done,reject)=>{
              const t=setTimeout(()=>reject(Error('worker timeout')),15000);
              w.onerror=e=>{clearTimeout(t);reject(Error(e.message))};
              w.onmessage=({data})=>{
                clearTimeout(t);
                if(JSON.stringify(ticket)!==JSON.stringify(data.ticket))return reject(Error('ticket mismatch'));
                done(data);
              };
              w.postMessage({type:'waveguide-si/1',input,ticket});
            });
          }
          const a=await run(q),b=await run({...q,driver:{...q.driver,count:2}}),c=await run(q);
          return [a.type,JSON.stringify(a.result)===reference,b.type,b.code,b.path,JSON.stringify(c.result)===reference];
        }finally{w.terminate();URL.revokeObjectURL(url)}
    }""",[spec,ref])
    assert result==["waveguide-response/1",True,"waveguide-error/1","TOPOLOGY","driver.count",True],result


def check(page,name,parallel):
    doc=json.loads(download(page))
    q=doc['params']
    assert doc['version']==29 and 'feed3e' not in q and 'wave' not in q
    csv_bytes=download(page,'csv')
    if old and name in ('qw','side'):
        saved=json.loads((old/(name+'.json')).read_bytes())
        assert q==saved['params'],name+' data mismatch'
        if csv_bytes!=(old/(name+'.csv')).read_bytes():
            raise AssertionError('Old CSV differs from '+name)
    if out:
        (out/(name+'.json')).write_text(json.dumps(doc,ensure_ascii=False,indent=2),encoding='utf8')
        (out/(name+'.csv')).write_bytes(csv_bytes)
    result=page.evaluate("""q=>{
      const g=traceMaze(q),t=ProjectInputs2.prepare(q,{}),r=simulateLine(t,g);
      const input=WaveProject.fromEffective(t,g,[17,37,80,140,323],true);
      const si=WaveguideSI.solve(input), v=si.geometry;
      const other={...t,x:t.x+.75};
      let stale='missing rejection';
      try{WaveProject.fromEffective(other,g)}catch(err){stale=err.code}
      return {wave:r.wave,rows:r.rows.map(t=>[t.f,t.db,t.spl,t.z,t.exc,t.air,t.power,t.phase,t.gd,t.lineZ/1000,t.zPhase]),
         L:r.lengthMm,net:r.net,area:g.segments.at(-1).area,tap:g.tap,cut:r.limitHz,Z:v.cabinet.net_m3,
         axis:v.length_m,volume:v.cabinet.integratedInside_m3,location:v.sourceOnAxis_m,point:g.tap29,
         legacy:simulateLine({...t,contour29:{test:1}},g).wave,
         stale,input,reference:JSON.stringify(si),out:g.mouth};
    }""",q)
    assert result['wave']['engine']=='waveguide.qw/1'
    assert result['wave']['axis']=='traced'
    assert result['legacy']==dict(engine='legacy',reason='SPECIAL_MOUNT')
    assert result['stale']=='INCONSISTENT_PATH'
    assert result['wave']['quadrature']=='v29-gl6'
    assert abs(1000*result['axis']-result['L'])<1e-8
    assert abs(1000*result['Z']-result['net'])<1e-9
    assert abs(result['Z']-result['volume'])<1e-9
    assert abs(1000*result['wave']['tap_m']-result['tap'])<1e-8
    for i,k in ((0,'x'),(2,'z')):
        assert abs(result['location'][i]*1000-result['point'][k])<1e-7
    for i,k in enumerate(['x','y','z']):
        assert abs(result['wave']['mouth_m'][i]*1000-result['out'][k])<1e-7
    cells=list(csv.reader(io.StringIO(csv_bytes.decode('utf-8-sig')),delimiter=';'))
    assert len(cells)==514 and 'Xpeak' in cells[0][4]
    for row,expected in zip(cells[1:],result['rows'],strict=True):
        vals=[float(x.replace(',','.')) for x in row]
        assert len(vals)==len(expected) and all(math.isfinite(x) and abs(x-y)<=eps for x,y in zip(vals,expected)),(vals,expected)
    if parallel:
        check_cli(result['input'],cells,name)
        check_worker(page,result['input'],result['reference'])
        # Independent endpoint system with the actual traced segments, not a synthetic straight path.
        case={'x':result['input'],'y':json.loads(result['reference'])}
        r=subprocess.run(['node','-e',"""const z=JSON.parse(require('node:fs').readFileSync(0));
          console.log(JSON.stringify(require('./tests/wave-oracle.cjs').check('browser',z.x,z.y)))"""],
          input=json.dumps(case).encode(),stdout=subprocess.PIPE,cwd=ROOT,check=True)
        a=json.loads(r.stdout)
        print('Full + worker + independent endpoint system',name,a['checks'],a['maxFraction'],flush=True)
        if out:
            (out/(name+'-si.json')).write_text(json.dumps(result['input']),encoding='utf8')
            (out/(name+'-oracle.json')).write_bytes(r.stdout)
    print('PASS',name,'L, tap, Vb, cutoff',result['L'],result['tap'],result['net'],result['cut'],flush=True)
    return doc,csv_bytes,result


def run(p):
    p.set_default_timeout(10000)
    assert '3E-1 QW' in p.title()
    for key in ['iwProject','iwClose','go20_box','qw']:p.click('#'+key)
    shape.tick(p)
    if old:
        shape.opening(p,json.loads((old/'qw.json').read_bytes()))
        p.click('#go20_box')
        shape.tick(p)
    def tab(title):
        p.get_by_text(title,exact=True).filter(visible=True).first.click()
        shape.tick(p)
    tab('Канал')
    tag=p.locator('#qwEngine3e')
    expect(tag).to_be_visible()
    expect(tag).to_contain_text('3Д-1')
    doc,original,a=check(p,'qw',True)
    check_live_axis(p,doc)
    tab('Корпус')
    p.select_option('#driverWall29','left')
    shape.tick(p)
    doc,left,b=check(p,'side',True)
    assert original!=left and a['L']==b['L'] and a['tap']!=b['tap']
    tab('Канал')
    p.locator('#qwWithHead28').set_checked(True)
    p.locator('[data-qw-exit=right]').press('Enter')
    shape.tick(p)
    doc,right,c=check(p,'reflected',False)
    assert doc['params']['exitSide']==doc['params']['driverWall29']=='right'
    assert left==right and abs(b['tap']-c['tap'])<1e-7
    shape.opening(p,doc)
    p.click('#go20_box')
    shape.tick(p)
    assert json.loads(download(p))['params']==doc['params']
    assert download(p,'csv')==right
    tab('Канал')
    for lang,txt in [('en','3E-1'),('ru','3Д-1')]:
        p.click('#irisLang29')
        shape.tick(p)
        expect(tag).to_contain_text(txt)
        expect(tag).to_contain_text('939.87 mm' if lang=='en' else '939,87 мм')
        expect(p.locator('#qwInfo26')).to_contain_text('4 runs' if lang=='en' else '4 хода')
        if out:
            tag.scroll_into_view_if_needed()
            p.screenshot(path=str(out/(lang+'.png')))
    assert download(p,'csv')==right
    print('PASS user entry, localized diagnostics, origin, mirror, save/open, CSV and worker ticket/error/retry',flush=True)


if __name__=='__main__':
    if out:out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        with local_app(b,dist) as page:run(page)
        b.close()
