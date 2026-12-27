"""Independent quadrature plus offline pointer, project and drawing checks for oval ducts."""
from math import cos, sin, sqrt, fsum, hypot, pi, isclose
from pathlib import Path
import xml.etree.ElementTree as ET
import os
from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params, reopen


def near(x, y, tol=2e-8):
    assert isclose(x, y, rel_tol=2e-10, abs_tol=tol), (x, y)


def ref(tube, q):
    # Independent angular quadrature (no AGM, elliptic functions or IRIS helpers).
    n = 4096
    w, h = tube['pd'], tube.get('ph29') or tube['pd']
    angles = [(i+.5)*pi/(2*n) for i in range(n)]
    length = [hypot(w*cos(x), h*sin(x)) for x in angles]
    perimeter = pi*fsum(length)/n
    ratio = sqrt(w*h)*fsum(1/d for d in length)/n
    effective = tube['pl'] + q['end']*sqrt(w*h)*ratio
    displaced = pi*(w+6)*(h+6)*(tube['pl']-q['t'])/4e6
    return pi*w*h/4, perimeter, ratio, effective, displaced


def check(page, q):
    geo = page.evaluate("""q=>{
      const g=portGeometry(q),m=simulate(q);
      const drawing=boxDrawing(q,g);
      if(/NaN|undefined|Infinity/.test(drawing))throw Error("Invalid drawing");
      const samples=(g.parallel20?.map(v=>v.shape)||[g]).map(h=>
        [h.a,h.perimeters[0],h.shapeFactor,h.leff,h.dispMm3/1e6,h.gap13.active]);
      const holes=Mesh13.build(q).plates.flatMap(p=>p.holes)
        .filter(h=>h.role==='port').map(h=>[h.r*2000,(h.ry??h.r)*2000]);
      const axes=Array.from(new DOMParser().parseFromString(drawing,'image/svg+xml')
        .querySelectorAll('ellipse'),e=>parseFloat(e.getAttribute('rx'))/parseFloat(e.getAttribute('ry')));
      return {net:m.net, fb:m.fb, spl:m.rows.map(a=>a.spl), holes, axes, samples, reason:portProblem20(q)}
    }""",q)
    assert not geo['reason'], geo['reason']
    pipes = [q]+(q.get('ports20') or [])
    refs = [ref(t,q) for t in pipes]
    assert len(geo['samples']) == len(refs)
    for tube, found, theory in zip(pipes,geo['samples'],refs):
        assert not found[-1], 'test needs an unobstructed outlet'
        for i in range(5):
            near(found[i],theory[i])
        width, height = tube['pd']+6,(tube.get('ph29') or tube['pd'])+6
        assert any(abs(w-width)<1e-5 and abs(h-height)<1e-5 for w,h in geo['holes']),geo['holes']
        if width != height and not q.get('portWall26') and len(pipes)==1:
            assert any(abs(a-width/height)<.002 for a in geo['axes']), geo['axes']
    net = (q['w']-2*q['t'])*(q['h']-2*q['t'])*(q['d']-2*q['t'])/1e6
    net -= q.get('disp',0)+q.get('brace',0)+sum(x[4] for x in refs)
    near(geo['net'],net)
    fb = q['speed']/(2*pi)*sqrt(sum(x[0]/x[3] for x in refs)/net)
    near(geo['fb'],fb)
    assert len(geo['spl'])>500 and all(x is not None for x in geo['spl'])
    return geo


def tick(page):
    page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")


def run(page):
    click=page.click
    loc=page.locator
    js=page.evaluate
    click("#iwProject")
    click("#iwClose")
    click("#vented")
    port=page.get_by_role('button',name="Порт",exact=True).first
    port.click()
    js("""()=>{
        const el=document.querySelector('#model3d'), prior=el.risProject;
        el.risProject=data=>{if(data)window.fr=data;prior(data)}
    }""")
    click('#resetCam')
    tick(page)
    first=params(download(page))
    assert first.get('ph29') is None
    original=check(page,first)

    def drag(k,ratio):
        tick(page)
        b=loc('#model3d').bounding_box()
        f=js("""()=>({h:fr.handles,o:fr.outer})""")
        p=f["h"][k]
        o=f['o']

        def cursor(r,steps=1):
            page.mouse.move(b["x"]+o[0]+r*(p[0]-o[0]),b["y"]+o[1]+r*(p[1]-o[1]),steps=steps)

        cursor(1)
        tick(page)
        page.mouse.down()
        cursor(ratio,5)
        tick(page)
        page.mouse.up()
        tick(page)
        return params(download(page))

    a=drag('diam0',1.18)
    b=drag('diam1',.84)
    c=drag('diam2',1.12)
    assert a['pd']>first['pd'] and a['ph29']==first['pd']
    assert b['pd']==a['pd'] and b['ph29']<a['ph29']
    assert c['pd']>b['pd'] and c['ph29']>b['ph29']
    near(c['pd']/c['ph29'],b['pd']/b['ph29'],.000002)
    v=check(page,c)
    assert max(abs(x-y) for x,y in zip(v['spl'],original['spl']))>.1
    print('3 handles and independent area/perimeter/mass, net Vb, Fb, SPL', c['pd'],c['ph29'],v['net'],v['fb'],flush=True)
    data=download(page)
    reopen(page,data,loc("#keyNow").inner_text())
    port.click()
    click('#round29')
    q=params(download(page))
    assert 'ph29' not in q
    check(page,q)
    # Same area, distinct end mass; swapping both axes leaves mass invariant.
    simple={**first,'w':670,'h':630,'d':625,'x':195,'y':210,
            'px':481,'py':411,'pd':120,'ph29':60,'pl':143,'angle':38}
    s=check(page,simple)
    rev=check(page,{**simple,'pd':60,'ph29':120})
    near(s['net'],rev['net'])
    near(s['fb'],rev['fb'])
    disk=check(page,{**simple,'pd':sqrt(7200),'ph29':None})
    assert abs(disk['fb']-s['fb'])>.03
    faces=['front','back','left','right','top','bottom']
    vals=[check(page,{**simple,'portWall26':wall}) for wall in faces]
    for v in vals:
        near(v['net'],s['net'])
        near(v['fb'],s['fb'])
    assert len({tuple(round(y,8) for y in v['spl']) for v in vals})>=4
    print('6 walls, same area vs circle, reversed axes and listener response OK',flush=True)
    # A circle tangent to the short axis can clear a tall ellipse horizontally;
    # reducing the vertical distance below the sum of radii cannot.
    fail=js("""q=>[0,1,2].map(n=>portProblem20({...q,pd:40,ph29:120,
        ports20:[{pd:40,px:q.px+(n?0:60),py:q.py+[0,91,100][n],pl:78,tubeId28:2}]}))""",simple)
    assert not fail[0] and fail[1] and not fail[2], fail
    click('[data-do="ports"]:visible')
    click('#mp20Add')
    expect(loc('.mpTube')).to_have_count(2)
    for key,value in [('ph29',44),('pd',70),('pl',110)]:
        loc(f'#mp20Fields [data-j="1"][data-k="{key}"]').fill(str(value))
    click('#mp20Fit')
    tick(page)
    expect(loc('#mp20Apply')).to_be_enabled()
    click('#mp20Apply')
    tick(page)
    mixed=params(download(page))
    assert not mixed.get('ph29') and mixed['ports20'][0].get('ph29')==44
    check(page,mixed)
    reopen(page,download(page),loc("#keyNow").inner_text())
    click("#go20_finish")
    click('button[data-do="draw"]:visible')
    tick(page)
    click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        click('#d21choices [data-kind="svg"]')
    pages=[job.value.path().read_bytes()]
    cuts=[node for item in pages for node in ET.fromstring(item).iter() if 'data-tube-cut28' in node.attrib]
    assert len(cuts)==2,len(cuts)
    ellipse=next(node for node in cuts if node.tag.endswith("ellipse"))
    near(float(ellipse.attrib['rx'])/float(ellipse.attrib['ry']),76/50)
    click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        click('#d21choices [data-kind="pdf"]')
    pdf=job.value.path().read_bytes()
    assert pdf.startswith(b"%PDF-") and b"%%EOF" in pdf[-100:]
    print('Mixed round and oval, clearances, axis-specific holes, save/open and PDF OK')


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,Path("dist")) as page:
            run(page)
        browser.close()
