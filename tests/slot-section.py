"""D28-83. Offline Chromium: open a real v29 JSON, rotate, toggle section and export.

Run python tests/slot-section.py dist [--all-editions] [--before OLD_DIST].
Use the port view, not the exploded assembly. A 0.10 mm gap is for diagnosis only.
"""
import argparse
import base64
from contextlib import contextmanager
from hashlib import sha256
import json
import math as m
import os
from pathlib import Path
from xml.etree import ElementTree as ET

from playwright.sync_api import expect, sync_playwright
from browser import download, HTML
from elbow import watch, tick

EXAMPLE = Path(__file__).with_suffix('.json').read_bytes()


@contextmanager
def app(br, folder, fn):
    c = br.new_context(viewport={'width':1920,'height':992}, offline=True, accept_downloads=True,
                       device_scale_factor=1, locale='ru-RU', color_scheme='dark', service_workers='block')
    p = c.new_page()
    p.set_default_timeout(25000)
    errors = []
    p.on('request', lambda r: errors.append('request '+r.url[:50]) if not r.url.startswith(('file:', 'blob:', 'data:')) else None)
    p.on('pageerror', lambda e: errors.append(str(e)[:250]))
    p.on('dialog', lambda d: d.accept() if d.type=='confirm' else errors.append(d.message[:96]) or d.dismiss())
    try:
        p.goto((folder/fn).resolve(strict=True).as_uri())
        p.click('#iwProject')
        p.click('#iwClose')
        if p.locator('#theme12').get_attribute('aria-pressed')!='true':
            p.click('#theme12')
        yield p
        assert not errors, errors
    finally:
        c.close()


def load_section(p, raw, edge):
    p.keyboard.press('Escape')
    p.click('[data-menu="0"]')
    with p.expect_file_chooser() as job:
        p.click('#menu20 [data-do="open"]')
    job.value.set_files({'name':'slot-section.json','mimeType':'application/json','buffer':raw})
    tick(p)
    p.click('#go20_box')
    if not p.is_visible('#elbow'):
        p.get_by_role('button', name='Порт', exact=True).first.click()
    c = p.locator('#model3d')
    watch(c)
    if edge:
        expect(p.locator('#elbowWall29')).to_have_value('front')
        expect(p.locator('#elbowEdge29')).to_have_value(edge)
        p.click('#viewElbow')
    elif p.locator('#xray').get_attribute('aria-pressed')!='true':
        p.click('#xray')
    tick(p)
    rect = c.bounding_box()
    p.mouse.move(rect['x']+110, rect['y']+90)
    p.mouse.wheel(0,-147)
    p.mouse.move(2,4)
    tick(p)
    return c


def camera(c):
    return c.evaluate("""c=>{
     const d=c.testProjection;if(!d)return null;
     const P=d.project,o=P(0,0,0),basis=[[1,0,0],[0,1,0],[0,0,1]].map(a=>P(...a).map((v,i)=>(v-o[i])/d.scale)),[x,y,z]=basis;
     const eye=[y[1]*z[0]-y[0]*z[1],z[1]*x[0]-z[0]*x[1],x[1]*y[0]-x[0]*y[1]];
     return {o,basis,eye,scale:d.scale,w:c.clientWidth,h:c.clientHeight,az:Math.atan2(eye[0],-eye[2]),el:Math.asin(-eye[1])}
    }""")


def rotate(p,c,az,el):
    d=camera(c)
    dx=-((az-d['az']+m.pi)%m.tau-m.pi)/.009
    dy=(el-d['el'])/.0075
    rect=c.bounding_box()
    x=rect['x']+(rect['width']-95 if dx<0 else 90)
    y=rect['y']+rect['height']* (.26 if dy>0 else .74)
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x+dx,y+dy,steps=4)
    p.mouse.up()
    p.mouse.move(3,4)
    tick(p)
    got=camera(c)
    assert abs((got['az']-az+m.pi)%m.tau-m.pi)<.0101 and abs(got['el']-el)<.009,(d,got,az,el)
    return got


def capture(c):
    return base64.b64decode(c.evaluate("c=>c.toDataURL('image/png').split(',')[1]"))


def sample(c, mirror):
    # The two witness rays at (az=2.44,el=0.698) hit the motor end cap and
    # the upright. A shelf painted over either gives the wrong wood colour.
    return c.evaluate("""(c,flip)=>{
      const g=c.getContext('2d'),P=c.testProjection.project;
      return [[55.5,40,40],[40,49,140]].map(([x,y,z])=>{
        const [a,b]=P(x,flip?104.1-y:y,z).map(Math.floor);
        const rgba=g.getImageData(a-2,b-2,5,5).data;
        return [0,1,2].map(d=>Math.round(rgba.reduce((s,n,i)=>s+(i%4===d?n:0),0)/25));
      });
    }""", mirror)


def check_view(p, c, tag, *, old=False, mirror=False, out=None):
    rgb = {}
    for name,az,el in [('behind',2.44,.698),('above',2.44,.825),('below',2.44,-.699),
                       ('side',1.578,.35),('rear',3.10,.025)]:
        rotate(p,c,az,-el if mirror else el)
        rgb[name]=sample(c,mirror)
        if out:
            (out/(tag+'-'+name+'.png')).write_bytes(capture(c))
    print(tag, rgb, flush=True)
    def motor(name):
        r,g,b = rgb[name][0]
        return b>r+5 and r<95
    def timber(name):
        r,g,b = rgb[name][0]
        return r>b+45 and r>145
    assert motor('above') and motor('side'), rgb
    assert timber('below') and timber('rear'), rgb
    # The return face is lighter than the long shelf at this unlabelled
    # patch. Leave headroom for texture rasterisation and sub-pixel shifts.
    if old:
        assert timber('behind') and rgb['above'][1][1]<180, rgb
    else:
        assert motor('behind'), ('shelf covers rear of motor',rgb)
        assert min(rgb[k][1][1] for k in ['behind','above'])>192, ('shelf covers return',rgb)


def main_case(p, tag, old, out):
    c = load_section(p, EXAMPLE, 'bottom')
    raw = download(p)
    q = json.loads(raw)['params']
    assert q==json.loads(EXAMPLE)['params'], 'mutated project'
    curve = download(p, 'csv')
    model = p.evaluate("""q=>{
      const g=portGeometry(q), f=Elbow29.frame(q), b=RISSceneSolids.elbow(f.local()), r=simulate(q);
      return {g,f,b,mount:RISSceneSolids.mounting(q),lips:RISSceneSolids.portDetail(f.local(),b,g),r}
    }""",q)
    assert abs(model['g']['topGap']-.1)<1e-8 and model['b']['up']==61 and len(model['r']['rows'])==513
    check_view(p,c,tag,old=old,out=out)
    p.click('#xray')
    tick(p)
    expect(p.locator('#xray')).to_have_attribute('aria-pressed','false')
    rotate(p,c,.51,.33)
    solid = capture(c)
    p.click('#xray')
    tick(p)
    expect(p.locator('#xray')).to_have_attribute('aria-pressed','true')
    assert download(p)==raw and download(p,'csv')==curve
    p.click('#go20_finish')
    p.click('button[data-do="draw"]:visible')
    p.click('button[data-do="svg"]:visible')
    with p.expect_download() as job:
        p.click('#d21choices [data-kind="svg"]')
    svg = job.value.path().read_bytes()
    panel = ET.fromstring(svg).find(".//*[@data-elbow-panel]")
    assert (panel.get('data-elbow-panel'),panel.get('data-elbow-edge'))==('front','bottom')
    stock = p.locator('#map20 table').text_content().encode()
    result = dict(project=raw, csv=curve, svg=svg, stock=stock, solid=solid,
                  geometryAndResponse=json.dumps(model,sort_keys=True).encode())
    return {k:sha256(b).hexdigest() for k,b in result.items()}


def suite(br, folder, old, args):
    result = {}
    for name in (['IRIS-Home.html',HTML,'IRIS-Car.html'] if args.all_editions else ['IRIS-Home.html']):
        tag = ('before-' if old else 'after-') + Path(name).stem
        with app(br,folder,name) as p:
            result[name]=main_case(p,tag,old,args.out)
    for edge,overrides in [('top',dict(portEdge29='top',y=64.1)),(None,dict(bend=False,pl=110))]:
        doc=json.loads(EXAMPLE)
        doc['params'].update(overrides)
        with app(br,folder,'IRIS-Home.html') as p:
            c=load_section(p,json.dumps(doc).encode(),edge)
            saved=download(p)
            q=json.loads(saved)['params']
            assert all(q.get(k)==v for k,v in overrides.items()),q
            if edge:
                check_view(p,c,'mirror-before' if old else 'mirror-after',old=old,mirror=True,out=args.out)
            else:
                rotate(p,c,2.44,.698)
                result['straight']=sha256(capture(c)).hexdigest()
            assert download(p)==saved
    return result


if __name__=='__main__':
    if not __debug__:
        raise RuntimeError('Run without -O')
    parser = argparse.ArgumentParser()
    parser.add_argument('dist',type=Path)
    parser.add_argument('--before',type=Path,help='Optional unmodified R3 build with the defect')
    parser.add_argument('--all-editions',action='store_true',help='Also check Full and Car')
    parser.add_argument('--out',type=Path,help='Save raw canvas captures')
    args=parser.parse_args()
    if args.out:
        args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        try:
            baseline=suite(br,args.before,True,args) if args.before else None
            final=suite(br,args.dist,False,args)
            if baseline:
                assert baseline==final,(baseline,final)
            print(json.dumps(dict(ok=True,beforeCompared=bool(baseline),digests=final)))
        finally:
            br.close()
