"""Reproducible sealed reference. Optional second argument writes the generated JSON and CSV."""
import csv
import io
import json
import cmath
from math import sqrt, pi, degrees, isfinite
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect
from browser import local_app, download


def opened(page, raw):
    page.click('[data-menu="0"]')
    with page.expect_file_chooser() as pending:
        page.click('#menu20 [data-do="open"]')
    pending.value.set_files(dict(name="sealed.json", mimeType="application/json", buffer=raw))
    expect(page.locator("#toast")).to_contain_text("Проект открыт")
    expect(page.locator("#keyNow")).to_contain_text("ЗЯ")


def analytical(out):
    # SI. Linear sealed enclosure with no lining, Le=0, negligible leakage.
    rows=list(csv.reader(io.StringIO(out.decode("utf-8-sig")),delimiter=";"))
    assert len(rows)==514 and rows[0][3]=="Z Ом", (len(rows),rows[0])
    assert "Xpeak" in rows[0][4] and "Re" in rows[0][6]
    v=.454*.324*.338-.0025
    ws=2*pi*36
    wc=ws*sqrt(1+.038/v)
    m=1.204*343**2*.033**2/(.038*ws**2)
    bl=sqrt(m*ws*3.4/.46)
    worst=[0.0]*5
    for cells in rows[1:]:
        f,db,spl,z,x,air,heat,phase,gd,theta = [float(c.replace(",", ".")) for c in cells]
        w=2*pi*f
        zm=m*(ws/5+1j*(w-wc**2/w))
        ze=3.4+bl**2/zm
        i=1/ze
        speed=i*bl/zm
        xpeak=1000*sqrt(2)*abs(speed)/w
        residual=[abs(z-abs(ze)),abs(theta-degrees(cmath.phase(ze))),abs(x-xpeak),
                  abs(heat-3.4*abs(i)**2),abs(air)]
        assert all(isfinite(t) for t in residual)
        worst=[max(a,b) for a,b in zip(residual,worst)]
    print("Reference",v*1000,wc/(2*pi),"max errors (ohm, deg, mm, W, m/s)",worst)
    assert all(a<=b for a,b in zip(worst,[5e-6,2e-5,1e-6,1e-6,0]))


def test(page):
    page.click('#iwProject')
    page.click('#iwClose')
    project=json.loads(download(page))
    p=project['params']
    p.update(name='IRIS Reference',project='YT-06 sealed 1 V RMS',source='IRIS',
             w=490,h=360,d=374,t=18,diam=265,depth=145,driverDepth=145,cut=228,
             x=245,y=180,vent=False,slot=False,free=False,horn=False,fold="",floor=False,
             walls=[],boards=[],bend=False,rib=False,stiffeners=[],disp=2.5,brace=0,
             fs=36,qes=.46,qms=5,vas=38,re=3.4,le=0,sd=330,xmax=13,pe=300,
             volts=1,rs=0,hp=0,lp=0,speed=343,fill='none',dist=1,angle=0,
             isobaric='single',twin21=None)
    opened(page,json.dumps(project).encode())
    print('project',page.locator('#keyNow').inner_text(),flush=True)
    raw=download(page)
    out=download(page,'csv')
    analytical(out)
    opened(page,raw)
    assert json.loads(download(page))['params']==json.loads(raw)['params']
    if len(sys.argv)>2:
        target=Path(sys.argv[2]);target.mkdir(exist_ok=True,parents=True)
        (target/'YT-06-sealed.json').write_bytes(raw)
        (target/'YT-06-sealed.csv').write_bytes(out)


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else 'dist')) as page:
            test(page)
        browser.close()
