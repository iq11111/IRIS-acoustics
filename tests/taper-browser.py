"""Offline Full. Select Horn in Box, open Channel and exercise real v29 files."""
# SPDX-License-Identifier: AGPL-3.0-only
import csv
import io
import json
import math
import os
import subprocess
import sys
import tempfile
from importlib import import_module
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser import download, local_app

ROOT=Path(__file__).resolve().parents[1]
DIST=Path(sys.argv[1] if len(sys.argv)>1 else "dist")
OUT=Path(os.environ["IRIS_TAPER_OUT"]) if "IRIS_TAPER_OUT" in os.environ else None
OLD=Path(os.environ["IRIS_TAPER_OLD"]) if "IRIS_TAPER_OLD" in os.environ else None
shape=import_module("driver-shape")
eps=json.loads((ROOT/'tests/taper-acceptance.json').read_bytes())['comparison']['csv']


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
              w.postMessage({type:'taper-si/1',input,ticket});
            });
          }
          const a=await run(q),b=await run({...q,driver:{...q.driver,count:2}}),c=await run(q);
          return [a.type,JSON.stringify(a.result)===reference,b.type,b.code,b.path,JSON.stringify(c.result)===reference];
        }finally{w.terminate();URL.revokeObjectURL(url)}
    }""",[spec,ref])
    assert result==["taper-response/1",True,"taper-error/1","TOPOLOGY","driver.count",True],result



def channel(p):
    if not p.locator('#con').is_visible():
        p.get_by_text('Канал',exact=True).filter(visible=True).first.click()
    shape.tick(p)
    expect(p.locator('#hornEngine3e')).to_be_visible()


def csv_check(spec,table,key):
    # The UI displays two decimals. The SI CLI receives the full 513-point grid.
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/'input.json'
        path.write_text(json.dumps(spec),encoding='utf8')
        body=json.loads(subprocess.check_output(['node','tools/chambers/solve.cjs',str(path)],cwd=ROOT))
    assert body['model']=='horn.front/1' and body['listener']['quadrature']=='v29-gl6'
    lines=list(csv.reader(io.StringIO(table.decode('utf-8-sig')),delimiter=';'))
    assert len(lines)==514 and 'Xpeak' in lines[0][4] and len(lines[0])==12
    maximum=0
    for row,data in zip(body['rows'],lines[1:],strict=True):
        b=row['response']
        e=b['electrical']
        f=b['field']
        assert f['front_Pa'] is None and f['mouth_Pa']==f['sum_Pa']
        values=[row['frequency_Hz'],f['relative_dB'],f['spl_dB'],math.hypot(*e['impedance_ohm']),
                1000*b['cone']['displacementPeak_m'],b['mouth']['peak_m_s'],b['watts']['coilRe_W'],
                math.degrees(f['transferPhase_rad']),1000*f['delay_s'],b['watts']['selfRadiation_W'],
                math.sqrt(2)*math.hypot(*b['tap']['right_m3_s'])/body['geometry']['inlet_m2'],
                math.degrees(e['impedancePhase_rad'])]
        for j,(t,u) in enumerate(zip(data,values,strict=True)):
            err=float(t.replace(',','.'))-u
            if j in (7,11):err=math.remainder(err,360)
            assert abs(err)<=eps,(key,values[0],j,err)
            maximum=max(maximum,abs(err))
    print('PASS CLI vs CSV',key,513*12,'values, max rounding',maximum,flush=True)


def state(page,key,compare=False):
    channel(page)
    expect(page.locator('#hornEngine3e')).to_contain_text('3Д-2')
    doc=json.loads(download(page))
    q=doc['params']
    assert q['horn'] and q['profile'] in ('con','exp') and 'taper' not in q and doc['version']==29
    table=download(page,'csv')
    if OLD and key in ('con','exp'):
        assert q==json.loads((OLD/(key+'.json')).read_bytes())['params']
        assert table==(OLD/(key+'.csv')).read_bytes()
        print('PASS prior Full JSON params and exact CSV bytes',key,flush=True)
    info=page.evaluate("""q=>{
      const t=ProjectInputs2.prepare(q,{}),s=TaperProject.fromEffective(t),d=TaperProject.dimensions(t);
      const k=TaperProject.project(t);
      const cells=[0,.25,.5,.75,1].map(x=>d.radius_m(x));
      const probe={...s,stations_m:[0,d.length_m*.5],frequencies_Hz:[15,33,78,99,218]};
      return {route:k.taper,cells,net:k.net,s,probe,ref:JSON.stringify(TaperSI.solve(probe)),
        excluded:TaperProject.exclusion({...t,centres18:45})};
    }""",q)
    assert info['route']['engine']=='horn.front/1' and info['excluded']=='RECTANGULAR_LAB'
    a,b=[math.sqrt(q[k]/1e4/math.pi) for k in ('s1','s2')]
    for i,x in enumerate(info['cells']):
        y=a+(b-a)*i/4 if q['profile']=='con' else a*(b/a)**(i/4)
        assert abs(y-x)<1e-12
    route=info['route']
    assert abs(route['axis_m']-q['len']/100)<1e-12
    assert abs(route['mouth_m'][2]+route['spacing_m']+route['axis_m'])<1e-12
    if compare:
        csv_check(info['s'],table,key)
        check_worker(page,info['probe'],info['ref'])
    if OUT:
        (OUT/(key+'.json')).write_bytes(json.dumps(doc,indent=2,ensure_ascii=False).encode())
        (OUT/(key+'.csv')).write_bytes(table)
        (OUT/(key+'-si.json')).write_text(json.dumps(info['s'],indent=2),encoding='utf8')
    return doc,table,info['net']


def labs(p,net):
    p.click('#hornQuick18')
    expect(p.locator('#hrLegacy18')).to_contain_text('Прежняя модель')
    def ctrl(name):
        return p.locator('#hornExp18 [data-n18="'+name+'"]')
    def number(label):
        row=p.locator('#hrData tr').filter(has_text=label)
        return float(row.locator('td').last.inner_text().replace(',','.').replace('\xa0',''))
    ctrl('profile').select_option('exp')
    for name,value in [('width',320),('height',320),('gap',75),('depth',20),('len',65),('s2','240.00000000000003')]:
        ctrl(name).fill(str(value))
    assert ctrl('s2').evaluate("el=>el.valueAsNumber")>240
    for side in ('front','rear'):
        ctrl('side').select_option(side)
        if side=='rear':
            ctrl('centres').fill('520')
        for place in ('outside','inside'):
            ctrl('placement').select_option(place)
            shape.tick(p)
            expect(p.locator('#hrFault')).to_be_empty()
            assert number('Горло S₁')==240
            assert number('Канал, л')==15.6
            volume=number('Задняя камера Vrc')
            removed=(15.6+(2.048 if side=='front' else 0)) if place=='inside' else 0
            assert abs(volume-(net-removed))<.005000001,(side,place,net,removed,volume)
            if OUT and place=='inside':
                p.locator('#hrData').screenshot(path=OUT/(side+'-inside.png'))
            print('PASS classic horn',side,place,'channel 15.6 L, rear',volume,flush=True)
    p.click('#hrSave')
    expect(p.locator('#hrStatus')).to_contain_text('добавлен')
    p.locator('dialog.i18 .i18top button').click()
    shape.tick(p)
    doc=json.loads(download(p))
    settings=doc['params']['horn18']
    assert settings['side']=='rear' and settings['placement']=='inside' and settings['s2']>240
    shape.opening(p,doc)
    p.click('#go20_box')
    channel(p)
    p.click('#hornQuick18')
    assert number('Канал, л')==15.6 and number('Задняя камера Vrc')==volume
    p.locator('dialog.i18 .i18top button').click()
    if OUT:
        (OUT/'lab.json').write_text(json.dumps(doc,ensure_ascii=False,indent=2),encoding='utf8')


def run(p):
    p.set_default_timeout(10000)
    assert '3E-2 Webster' in p.title()
    for key in ['iwProject','iwClose','go20_box','horn']:p.click('#'+key)
    shape.tick(p)
    if OLD:
        shape.opening(p,json.loads((OLD/'con.json').read_bytes()))
        p.click('#go20_box')
    channel(p)
    if not p.locator('#con').evaluate("b=>b.classList.contains('active')"):p.click('#con')
    cone,ct,cn=state(p,'con',True)
    p.click('#exp')
    exp,et,en=state(p,'exp',True)
    assert cone['params']|{'profile':'exp'}==exp['params'] and ct!=et and cn==en
    for key,doc,table in [('back22',cone,ct),('next22',exp,et)]:
        p.click('#'+key)
        shape.tick(p)
        assert json.loads(download(p))['params']==doc['params']
        assert download(p,'csv')==table
    print('PASS Undo + Redo, rear volume stays fixed',flush=True)
    shape.opening(p,exp)
    p.click('#go20_box')
    channel(p)
    assert json.loads(download(p))['params']==exp['params'] and download(p,'csv')==et
    tag=p.locator('#hornEngine3e')
    p.locator('#v_s2').fill('240.00000000000003')
    shape.tick(p)
    expect(tag).to_contain_text('15,60 л')
    print('PASS near-cylinder in editor',tag.inner_text(),flush=True)
    p.locator('#v_s2').fill('100')
    shape.tick(p)
    expect(tag).to_contain_text('не меньше')
    expect(p.locator('#csv')).to_be_disabled()
    for key,value in [('s2',800),('s1',200),('len',78)]:
        t=p.locator('#v_'+key)
        t.fill(str(value))
        t.press('Tab')
        shape.tick(p)
    expect(p.locator('#csv')).to_be_enabled()
    expect(tag).to_contain_text('33,76 л')
    expect(tag).to_contain_text('48,51 Гц')
    expect(p.locator('#freqRead29')).to_have_text('48,51')
    assert abs(float(p.locator('#freq').get_attribute('data-hz'))-48.51154541817916)<1e-11
    assert abs(float(p.locator('#graph').get_attribute('aria-valuenow'))-48.51154541817916)<1e-11
    assert '48,51' in p.locator('#graph').get_attribute('aria-valuetext')
    if OUT:
        tag.click()
        tag.scroll_into_view_if_needed()
        p.mouse.move(6,80)
        shape.tick(p)
        p.screenshot(path=OUT/'exponential.png')
    _,current,net=state(p,'transition',True)
    assert net==en
    for label in ['33.76 L','33,76 л']:
        p.click('#irisLang29')
        shape.tick(p)
        expect(tag).to_contain_text(label)
        expect(p.locator('#freqRead29')).to_have_text('48.51' if ' L' in label else '48,51')
        expect(tag).to_contain_text('48.51 Hz' if ' L' in label else '48,51 Гц')
    assert download(p,'csv')==current
    labs(p,net)
    assert download(p,'csv')==current
    print('PASS reopening, invalid mouth and correction, RU/EN, transfer and worker retry',flush=True)


if __name__=='__main__':
    if OUT:OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        print('Chromium',b.version,flush=True)
        with local_app(b,DIST) as page:run(page)
        b.close()
