"""Reference volumes, inertance, wall losses, UI, wall relocation and machining."""
import json, os, math
from pathlib import Path
from importlib import import_module
from functools import lru_cache
import xml.etree.ElementTree as ET
from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params, reopen

shape = import_module("driver-shape")
pi = math.pi


def close(x, y, absolute=2.e-8, relative=2.e-9):
    assert math.isclose(x, y, abs_tol=absolute, rel_tol=relative), (x, y, x-y)


# No AGM and no implementation quadrature constants. Simpson in angle for
# geometry, midpoint angular averages of distance and reciprocal distance.
def simpson(f, stop, n=320):
    if not stop:
        return 0
    h = stop/n
    return h/3*math.fsum((1 if j in (0,n) else 4 if j%2 else 2)*f(h*j) for j in range(n+1))


@lru_cache(maxsize=16384)
def ellipse(x,y):
    if x == y:
        return pi*x, 1
    n = 384
    r = [math.hypot(x*math.sin(pi*(k+.5)/(2*n)),y*math.cos(pi*(k+.5)/(2*n))) for k in range(n)]
    return pi*math.fsum(r)/n, math.sqrt(x*y)*math.fsum(1/v for v in r)/n


def reference(q, t):
    w, h, L, thick = t['pd'], t.get('ph29') or t['pd'], t['pl'], q['t']
    a = t.get('flare29') or {'out':0,'in':0}
    left, right = a['out'], a['in']
    def area(r):
        return pi*(w+2*r)*(h+2*r)/4
    def integral(R, metric, limit=None):
        if not R:
            return 0
        # Angle from the lip, not from the point of tangency to the bore.
        lo = math.acos(limit/R) if limit is not None else 0
        return simpson(lambda u: R*math.sin(u+lo)*metric(R*(1-math.sin(u+lo))), pi/2-lo)
    area0 = area(0)
    # Blank diameters include the 3 mm land. Count the baffle only once.
    l = max(left-thick,0)
    central = L-max(left,thick)-right
    blank = l*area(left+3) + central*area(3) + right*area(right+3)
    air = integral(left,area,l) + central*area0 + integral(right,area)
    inv = lambda r: area0/area(r)
    wall = lambda r: ellipse(w+2*r,h+2*r)[0]/area(r)**2
    eff = L-left-right
    loss = eff*wall(0)
    for r in (left,right):
        eff += integral(r,inv) + q['end']*.5*math.sqrt(w*h*inv(r))*ellipse(w+2*r,h+2*r)[1]
        loss += integral(r,wall)
    length = {'left':'w','right':'w','top':'h','bottom':'h'}.get(t.get('portWall26'), 'd')
    gap = q[length]-L-thick
    x,y = w+2*right,h+2*right
    P = ellipse(x,y)[0]
    # The extra gap loading is an IRIS model assumption. This verifies
    # implementation and units. It is not a calibration of its validity.
    J = x*y/(4*pi*(x*x+y*y))+math.log(1+6*pi/P)/(2*pi)
    inc = area0*J*max(0,1/gap-P/area(right))
    return dict(S=area0,cut=[w+2*left+6,h+2*left+6],blank=blank/1e6,
                air=air/1e6,length=eff+inc,loss=loss,area=gap*P,extra=inc)


def check(p, q):
    tubes = [q]+(q.get('ports20') or [])
    refs = [reference(q,t) for t in tubes]
    data=p.evaluate("""q=>{
      const g=portGeometry(q),m=simulate(q);
      const samples=(g.parallel20?.map(v=>v.shape)||[g]).map((v,j)=>({
        S:v.a, cut:[v.bell29?.boreX,v.bell29?.boreY], blank:v.dispMm3/1e6,
        air:v.airMm3/1e6,solid:v.boardsMm3/1e6,length:v.leff,area:v.gap13.area,
        extra:v.gap13.extra,R:m.portLoss.parts[j]?.r
      }));
      const holes=Mesh13.build(q).plates.flatMap(p=>p.holes).filter(h=>h.role==='port')
          .map(h=>[h.r*2000,(h.ry??h.r)*2000]);
      const svg=boxDrawing(q,g);
      if(/NaN|undefined|Infinity/.test(svg))throw Error("Invalid drawing");
      const profiles=(svg.match(/data-profile29=/g)||[]).length;
      return {net:m.net,fb:m.fb,spl:m.rows.map(a=>a.spl),vel:m.rows.map(a=>[a.airMean,a.airGap,a.air]),
        holes,samples,profiles,problem:portProblem20(q),inverse:g.parallel20?null:portLength(q,m.net,m.fb)}
    }""",q)
    assert not data['problem'], data['problem']
    net = math.prod(q[k]-2*q['t'] for k in 'whd')/1e6-q.get('disp',0)-q.get('brace',0)-sum(x['blank'] for x in refs)
    close(data['net'],net)
    fb=q['speed']/(2*pi)*math.sqrt(sum(x['S']/x['length'] for x in refs)/net)
    close(data['fb'],fb)
    if len(refs)==1:
        close(data['inverse'],q['pl'],1e-6)
        for avg, gap, peak in data['vel']:
            close(gap,avg*refs[0]['S']/refs[0]['area'])
            close(peak,max(avg,gap))
    assert len(data['samples'])==len(refs)
    for t,found,ref in zip(tubes,data['samples'],refs):
        for k in ('S','blank','air','length','area','extra'):
            close(found[k],ref[k])
        close(found['solid'],ref['blank']-ref['air'])
        R = math.sqrt(1.204*1.81e-5*pi*fb)*1e6*ref['loss']
        close(found['R'],R)
        x,y = ref['cut']
        assert any(abs(X-x)<1e-5 and abs(Y-y)<1e-5 for X,Y in data['holes']),(data['holes'],x,y)
        if t.get('flare29'):
            assert found['cut']==[x,y] and data['profiles']>=2
    assert len(data['spl'])==513 and all(v is not None for v in data['spl'])
    return data


def export(p, tubes):
    p.click("#go20_finish")
    p.click('button[data-do="draw"]:visible')
    shape.tick(p)
    for kind in ('svg','pdf'):
        p.click('button[data-do="svg"]:visible')
        with p.expect_download() as job:
            p.click('#d21choices [data-kind="'+kind+'"]')
        raw=job.value.path().read_bytes()
        if kind=='pdf':
            assert raw.startswith(b'%PDF-') and b'%%EOF' in raw[-150:]
            continue
        xml=ET.fromstring(raw)
        marks=lambda key:{int(n.attrib[key]):n.attrib for n in xml.iter() if key in n.attrib}
        stock,layout,bells=map(marks,('data-pipe-stock29','data-tube-cut28','data-bell29'))
        assert len(stock)==len(layout)==len(tubes)
        for t in tubes:
            i=t['tubeId28']
            assert (i in bells)==bool(t.get('flare29'))
            r=(t.get('flare29') or {}).get('out',0)
            x=t['pd']/2+r+3
            y=(t.get('ph29') or t['pd'])/2+r+3
            close(float(stock[i]['rx']),x);close(float(stock[i]['ry']),y)
            if x!=y:
                close(float(layout[i]['rx'])/float(layout[i]['ry']),x/y)


def run(p):
    p.set_default_timeout(12000)
    p.click('#iwProject');p.click('#iwClose');p.click('#vented')
    port=p.get_by_role('button',name='Порт',exact=True).first
    port.click()
    before = params(download(p))
    csv = download(p,'csv')
    raw=check(p,before)
    p.click('#bellPreset29')
    shape.tick(p)
    profile=json.loads(download(p))
    assert profile['schemaVersion']==3
    q=profile['params']
    assert q['flare29']=={'out':12,'in':12}
    for lang in ('en','ru'):
        p.click('#irisLang29')
        expect(p.locator('html')).to_have_attribute('lang',lang)
        expect(p.locator('#bellTitle29')).to_have_text('Tube flares' if lang=='en' else 'Раструбы трубы')
        expect(p.locator('#bellPreset29')).to_have_text('Both R12' if lang=='en' else 'Оба R12')
        expect(p.locator('#bell29 label').first).to_contain_text('Outside · R, mm' if lang=='en' else 'Снаружи · R, мм')
        expect(p.locator('#portGap13')).to_contain_text('Gap peak' if lang=='en' else 'Пик в зазоре')
        assert params(download(p))==q
    full=check(p,q)
    assert abs(full['fb']-raw['fb'])>.2 and full['net']<raw['net']
    assert max(abs(a-b) for a,b in zip(raw['spl'],full['spl']))>.1
    p.keyboard.press('Control+z')
    assert params(download(p))==before
    p.keyboard.press('Control+Shift+z')
    assert params(download(p))==q
    reopen(p,download(p),p.locator('#keyNow').inner_text())
    port.click()
    p.click('#bellClear29');shape.tick(p)
    assert params(download(p))==before and download(p,'csv')==csv
    print('Zero profile returns old parameters and byte-identical CSV. Undo and reload OK.',flush=True)
    def enter(selector,value):
        el=p.locator(selector);el.fill(str(value));el.press('Enter');shape.tick(p)
    enter('#flareIn29',19.5)
    enter('#flareOut29',22)
    valid = params(download(p))
    assert valid['flare29']=={'out':22,'in':19.5}
    check(p,valid)
    for value in (290,-1,'',79):
        enter('#flareIn29',value)
        assert p.locator('#bellWhy29').inner_text()
        assert params(download(p))==valid
    # Insufficient length must not clip the radius or commit a partial edit.
    enter('#v_pl',27)
    assert params(download(p))==valid
    bad={**profile,'params':{**q,'flare29':{'in':150,'out':160}}}
    shape.opening(p,bad,False)
    expect(p.locator('#toast')).not_to_contain_text('Проект открыт')
    assert params(download(p))==valid
    print('Separate edits, overlapping ends, negative, empty and collision checks OK.',flush=True)
    simple={**before,'w':670,'h':630,'d':625,'x':195,'y':210,
      'px':481,'py':411,'pd':120,'ph29':60,'pl':143,'angle':38}
    vals=[]
    for face in ['front','back','left','right','top','bottom']:
        test={**simple,'portWall26':face,'flare29':{'in':11.5,'out':24}}
        vals.append(check(p,test))
        shape.opening(p,{**profile,'params':test})
        assert params(download(p))['flare29']==test['flare29']
    assert len({tuple(round(y,8) for y in v['spl']) for v in vals})>=4
    for v in vals:
        close(v['net'],vals[0]['net']);close(v['fb'],vals[0]['fb'])
    for radii in [(0,18),(9,0),(24,17),(14.6,19.5)]:
        check(p,{**simple,'pl':594,'flare29':dict(zip(['in','out'],radii))})
    print('6 walls, integrated mass / friction / air and material, 4 close-wall cases, inverse L and 513 velocities per curve OK.',flush=True)
    shape.opening(p,{**profile,'params':valid})
    port.click()
    p.click('[data-do="ports"]:visible')
    p.click('#mp20Add')
    for key,value in [('ph29',44),('pd',70),('pl',110)]:
        p.locator(f'#mp20Fields [data-j="1"][data-k="{key}"]').fill(str(value))
    for k,v in [('out',7),('in',8)]:
        p.locator(f'#mp20Fields [data-j="1"][data-bell="{k}"]').fill(str(v))
    p.click('#mp20Fit')
    expect(p.locator('#mp20Apply')).to_be_enabled()
    p.click('#mp20Apply')
    mixed=params(download(p))
    assert mixed['flare29']==valid['flare29'] and mixed['ports20'][0]['flare29']=={'out':7,'in':8}
    check(p,mixed)
    reopen(p,download(p),p.locator('#keyNow').inner_text())
    export(p,[mixed,*mixed['ports20']])
    p.click('#go20_box')
    port.click()
    expect(p.locator('#portGap13')).to_contain_text('№2')
    mixed_doc=json.loads(download(p))
    shape.opening(p,profile)
    assert params(download(p))==q
    port.click()
    p.click('#elbow')
    if p.locator('#replaceElbow29').is_visible():
        p.click('#replaceElbow29')
    shape.tick(p)
    elbow=json.loads(download(p))
    assert elbow['params']['bend']
    shape.opening(p,mixed_doc)
    expect(p.locator('#portGap13')).to_contain_text('№2')
    shape.opening(p,elbow)
    assert json.loads(download(p))==elbow
    expect(p.locator('#portGap13')).not_to_contain_text('№2')
    shape.opening(p,mixed_doc)
    assert json.loads(download(p))==mixed_doc
    port.click()
    print('Two ducts → single duct → elbow → two ducts. No stale parallel channel.',flush=True)
    p.set_viewport_size(dict(width=393,height=852))
    shape.tick(p)
    assert p.locator('#bell29').evaluate('e=>e.scrollWidth<=e.clientWidth+1&&e.clientWidth>150')
    print('Independent mixed tube edits, SVG/PDF, two panel holes and stock blanks, narrow screen OK.')


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,Path("dist")) as page:
            run(page)
        browser.close()
