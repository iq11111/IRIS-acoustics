"""Nosov editor acceptance test. Only synthetic driver data, local HTML and real UI events."""
import json
import math
from math import sin, cos, tan, radians, degrees, log10, pi, sqrt
from cmath import phase, exp
import os
from pathlib import Path
import sys
from browser import PREVIEW, local_app, download, params
from elbow import tick, drag
from playwright.sync_api import sync_playwright, expect

SMALL = dict(t=8, ratio=2.4, angle=18.1, w=194.4, height=388.8, g=194.4,
             c=299.6, h=113.4, f=173.8,
             stock27=dict(w=2440, h=1220, kerf=3, trim=10, rotate=True))
DRIVER = dict(diam=265, cut=228, driverDepth=145, depth=145, flange=6,
              speed=343, hp=0, lp=0, volts=2.83, rs=0, tsData=None,
              sd=330, fs=36, qes=.46, qms=5, vas=38, re=3.4, le=.9,
              xmax=13, pe=300, ortho27=True, nosov26=SMALL, name="Synthetic 10",
              project="ORTHO 10", dims=None, disp=0, refVolume=-1, mount="front")


def load(page, data):
    page.locator('[data-menu="0"]').click()
    with page.expect_file_chooser() as picker:
        page.locator('#menu20 [data-do="open"]').click()
    picker.value.set_files(dict(name="nosov.json", mimeType="application/json", buffer=data))
    try:
        expect(page.locator("#orthoScene27")).to_be_visible(timeout=12000)
    except AssertionError:
        raise AssertionError(page.locator("#toast").text_content()) from None
    tick(page)


def measure(page):
    return {k:float(page.input_value("#o27_"+k)) for k in ("w","height","g","t","h","c","angle","f")}


def eyes(page):
    canvas=page.locator("#orthoScene27")
    canvas.evaluate("""c=>{
      const cb=c.risProject;
      c.risProject=data=>{c.testPlane=data;cb?.(data)}
    }""")
    page.click("#resetCam")
    tick(page)
    return canvas


def point(canvas, pt):
    canvas.scroll_into_view_if_needed()
    return canvas.evaluate("""(c,pt)=>{
      const r=c.getBoundingClientRect(),[x,y]=c.testPlane.project(...pt);
      return [r.left+x,r.top+y]
    }""",pt)


def gesture(page, canvas, pos, offset, cdp=None):
    start=point(canvas,pos)
    end=[x+y for x,y in zip(start,offset)]
    drag(page,start,end,steps=4,cdp=cdp)
    tick(page)
    return measure(page)


def curve(page):
    with page.expect_download() as job:
        page.click("#o27_csv")
    raw=job.value.path().read_bytes()
    rows=raw.decode("utf-8-sig").splitlines()[1:]
    assert len(rows)==211
    for line in rows:
        assert all(math.isfinite(float(x.replace(",","."))) for x in line.split(";"))
    return raw


# Independent test using branch impedances, working in metres.
def reference(dr,a):
    """The lower stub and the open folded path load the piston in parallel."""
    c=dr['speed']
    rho=1.204
    S=dr['sd']/1e4
    m=lambda k:a[k]/1000
    b=m('t')
    B=m('w')-2*b
    I=m('height')-2*b
    G=m('g')-b
    E=I+b-m('f')
    A=radians(a['angle'])
    yp=m('c')*cos(A)
    yd=m('h')*cos(A)
    rear=lambda z:G-b/cos(A)-z*tan(A)
    front=lambda z:z*tan(A)-b
    delta=(m('h')*sin(A)-(E*tan(A)+b)/2)*cos(A)+(E-yd)*sin(A)
    Sm=B*front(E)
    r=sqrt(Sm/pi)
    fmax=min(250,c*.25/max(B,G,I-yp),.5*c/(2*pi*r))
    w0=2*pi*dr['fs']
    cms=dr['vas']*.001/(rho*c*c*S*S)
    mass=1/(w0*w0*cms)
    Rms=mass*w0/dr['qms']
    Re=dr['re']
    Bl=sqrt(Re*w0*mass/dr['qes'])
    rs=dr['rs']
    V=dr['volts']
    assert dr.get('tsData') is None and not dr['hp'] and not dr['lp']
    pref=rho*S*Bl*V/(2*pi*mass*(Re+rs))
    def path(src,dest,width,N):
        step=(dest-src)/N
        return [(abs(step),rho*c/(B*width(src+(j+.5)*step))) for j in range(N)]
    def sample(f,N=32):
        omega=f*2*pi
        k=omega/c
        # Closing the bottom gives a purely reactive acoustic impedance.
        down=path(0,yd,rear,N)
        length,z0=down[0]
        Zb=-1j*z0/tan(k*length)
        def refer(z,l,z0):
            t=tan(k*l)
            return z0*(z+1j*z0*t)/(z0+1j*z*t)
        for l,z0 in down[1:]:
            Zb=refer(Zb,l,z0)
        Zt=rho*c/Sm*(.5*(k*r)**2+1j*8*k*r/(3*pi))
        # Given load impedance and input volume velocity, infer terminus flow.
        transfer=1
        for l,z0 in path(E,yp,front,N)+[(G-b,rho*c/(B*(I-yp)))]+path(yp,yd,rear,N):
            transfer/=cos(k*l)+1j*sin(k*l)*Zt/z0
            Zt=refer(Zt,l,z0)
        Zload=1/(1/Zb+1/Zt)
        Zmechanical=Rms+1j*(omega*mass-1/(omega*cms))+Zload*S*S
        Zterminal=Re+1j*omega*dr['le']*.001+Bl*Bl/Zmechanical
        current=V/(Zterminal+rs)
        velocity=current*Bl/Zmechanical
        duct=-S*velocity*(Zload/Zt)*transfer
        pressure=1j*k*rho*c/(4*pi)*(velocity*S+duct*exp(1j*k*delta))
        return f,20*log10(abs(pressure)/2e-5),abs(velocity)/omega*sqrt(2)*1000,degrees(phase(pressure)),20*log10(abs(pressure)/pref),abs(Zterminal),abs(current)**2*Re
    return sample,fmax
def compare(dr,raw):
    f,maxHz=reference(dr,dr['nosov26'])
    s=raw.decode('utf-8-sig').splitlines()
    assert len(s)==212
    worst=[0.0]*7
    conv=[0.0]*7
    def diff(a,b):
        values=[abs(i-j)for i,j in zip(a,b)]
        values[3]=abs((a[3]-b[3]+180)%360-180)
        return values
    for i,line in enumerate(s[1:]):
        row=list(map(float,line.replace(',','.').split(';')))
        assert len(row)==7
        freq=10+(maxHz-10)*i/210
        ideal=f(freq)
        worst=[max(x,y) for x,y in zip(worst,diff(row,ideal))]
        fine=f(freq,128)
        conv=[max(x,y) for x,y in zip(conv,diff(ideal,fine))]
    print('40 Hz (SI reference)',f(40),'band max',maxHz,flush=True)
    print('Max error in 211 samples against independent SI solution f,SPL,Xpeak,phase,relative,impedance,heat',worst,flush=True)
    print('32 vs 128 sections',conv,flush=True)
    # The download has five decimal places, compare at its exact sampling frequencies.
    assert max(worst)<5.0001e-6, worst
    # Grid refinement is a check on the two synthetic cases, not a physical error budget.
    assert conv[1]<.002 and conv[3]<.02 and conv[5]<.01,conv



def verify_stock(page,a):
    page.click("#go20_finish")
    page.click("[data-o=finish]")
    expect(page.locator("#c27_trim")).to_have_value("10")
    with page.expect_download() as pending:
        page.click('[data-c27="csv"]')
    rows=[r.replace(",",".").split(";") for r in pending.value.path().read_text(encoding="utf-8-sig").splitlines()[1:]]
    assert len(rows)==7,rows
    b=a["t"]
    B,I=a["w"]-2*b,a["height"]-2*b
    assert sorted((float(r[3]),float(r[4])) for r in rows)==sorted(
        [(a["w"],a["g"])]*2+[(I,a["g"])]*2+[(I,B),(a["f"]-b,B),(a["c"],B)]), rows
    panel=next(r for r in rows if r[0]=='7')
    assert list(map(float,panel[-3:]))==[DRIVER['cut'],B/2,a['h']],panel
    assert abs(float(panel[-5])-a['angle'])<.001
    for i,r in enumerate(rows):
        x,y,W,H=[float(r[j]) for j in (7,8,10,11)]
        assert x>=10 and y>=10 and x+W<=2430 and y+H<=1210
        for other in rows[:i]:
            if r[6]!=other[6]:
                continue
            u,v,S,T=[float(other[j]) for j in (7,8,10,11)]
            assert max(u-x-W,v-y-H,x-u-S,y-v-T)>=2.999
    with page.expect_download() as pending:
        page.click('[data-c27="pdf"]')
    pdf=pending.value.path().read_bytes()
    assert pdf.startswith(b"%PDF-") and b"%%EOF" in pdf[-100:]
    page.keyboard.press("Escape")
    page.click("#go20_box")
    print("7 pieces, bore, bevel, sheet margins, kerf and PDF OK",flush=True)


def replacement(page):
    # Choose the public catalog through the same review form, then supply
    # a synthetic larger mounting envelope. Avoid any external document.
    before=params(download(page))
    page.click("#go20_speaker")
    page.click('[data-o="catalog"]')
    page.fill('#query','JBL S2-1024 4 ohm')
    page.locator("#results button[data-row]").first.click()
    for key,v in (("diam",380),("depth",195),("cut",350),("sd",810)):
        page.fill("#a_"+key,str(v))
    page.fill("#driverTitle","Synthetic 15")
    page.locator("#review button.primary").click()
    expect(page.locator("#dialog")).not_to_be_visible()
    page.click("#go20_box")
    tick(page)
    next_driver=params(download(page))
    a=next_driver["nosov26"]
    assert next_driver["diam"]==380 and a['w']>=380+2*a['t']
    assert a['stock27']==SMALL['stock27'] and a['t']==8
    expect(page.locator("#o27_conflict")).to_be_hidden()
    expect(page.locator('#o27_plot svg')).to_be_visible()
    page.keyboard.press("Control+z")
    tick(page)
    assert params(download(page))==before
    page.keyboard.press("Control+Shift+z")
    tick(page)
    assert params(download(page))==next_driver
    print("Catalog replacement, same stock and one-step undo/redo OK",flush=True)


def run(page, touch):
    cdp=None
    if touch:
        page.set_viewport_size(dict(width=393,height=852))
        cdp=page.context.new_cdp_session(page)
        cdp.send("Emulation.setTouchEmulationEnabled",{"enabled":True})
    tag=f'{PREVIEW["release"]} Preview №{PREVIEW["build"]}'
    expect(page.locator("#iw20 .iwHead small")).to_have_text("IRIS "+tag)
    expect(page.locator("#iw20 .iwHead small")).to_be_visible()
    page.click("#iwProject")
    page.click("#iwClose")
    assert tag in page.title()
    expect(page.locator("#wavecraft i")).to_have_text(tag)
    expect(page.locator("#wavecraft i")).to_be_visible()
    expect(page.locator("#wavecraft small")).to_contain_text("By МИХАЛЫЧ")
    if touch:
        for width in (320,360,374,401,414,393):
            page.set_viewport_size(dict(width=width,height=852))
            logo=page.locator("#wavecraft").bounding_box()
            theme=page.locator("#theme12").bounding_box()
            assert abs(logo['y']+logo['height']/2-theme['y']-theme['height']/2)<3, width
            assert theme['x']+theme['width']<=width
    original=json.loads(download(page))
    original['params'].update(DRIVER)
    # ORTHO should not silently move a parked roof driver to the front.
    original['params'].update(w=560,h=410,d=380,t=18,driverWall29="top",x=280,y=190,
                              portWall26="right",vent=True,bend=True,slot=True,floor=True,
                              fold="",horn=False,stiffeners=[],rib=False,portEdge29="bottom",
                              sw=344,sh=34,pl=700,px=190,py=375,free=False)
    load(page,json.dumps(original).encode())
    canvas=eyes(page)
    expect(page.locator("#o27_conflict")).to_be_visible()
    expect(page.locator("#o27_csv")).to_be_disabled()
    expect(page.locator("#finish27")).to_be_disabled()
    expect(page.locator("#o27_plot svg")).to_have_count(0)
    assert params(download(page))['nosov26']==SMALL
    page.click("#o27_fix")
    tick(page)
    expect(page.locator("#o27_conflict")).to_be_hidden()
    expect(page.locator("#o27_plot svg")).to_be_visible()
    expect(page.locator("#finish27")).to_be_enabled()
    a=measure(page)
    w,H,g=a['w'],a['height'],a['g']
    assert w-2*a['t']>=265 and a['t']==8 and a['angle']==18.1
    assert 265/2<=a['h']<=a['c']-265/2
    fit=download(page)
    assert params(fit)['nosov26']['stock27']==SMALL['stock27']
    page.keyboard.press("Control+z");tick(page)
    expect(page.locator("#o27_conflict")).to_be_visible()
    assert params(download(page))['nosov26']==SMALL
    page.keyboard.press("Control+Shift+z");tick(page)
    assert params(download(page))==params(fit)
    before=curve(page) if not touch else None
    theta=math.radians(a['angle'])
    checks=[('height',[w/2,0,g/2],[0,-39],1),
            ('height',[w/2,0,g/2],[0,20],-1),
            ('w',[0,H/2,0],[-34,-3],1),('g',[w,H/2,g],[35,-4],1),
            ('h',[w/2,H-a['t']-a['h']*math.cos(theta),a['h']*math.sin(theta)],[5,-14],1)]
    for i,(key,pos,delta,sign) in enumerate(checks):
        v=gesture(page,canvas,pos,delta,cdp)
        print("touch" if touch else "mouse",key,a[key],"->",v[key],flush=True)
        assert sign*(v[key]-a[key])>5,(key,a,v)
        for k in {'height','w','g','t','angle','h'}-{key}:
            assert v[k]==a[k],(k,v,a)
        expect(page.locator("#o27_conflict")).to_be_hidden()
        expect(page.locator('#o27_plot svg')).to_be_visible()
        if not i and not touch:
            after=curve(page)
            assert after!=before
            item=download(page)
            compare(params(fit),before)
            compare(params(item),after)
            verify_stock(page,v)
            assert params(download(page))==params(item)
        page.keyboard.press("Control+z");tick(page)
        assert measure(page)==a
    if touch:
        assert params(download(page))==params(fit)
        return
    assert curve(page)==before
    pos=point(canvas,[w/2,0,g/2])
    page.mouse.move(*pos);page.mouse.down()
    page.mouse.move(pos[0],pos[1]-34,steps=3);tick(page)
    assert measure(page)['height']>H
    page.keyboard.press("Escape");page.mouse.up();tick(page)
    assert params(download(page))==params(fit)
    limited=gesture(page,canvas,[0,H/2,0],[90,8])
    assert 265<=limited['w']-2*limited['t']<265.2,limited
    page.keyboard.press("Control+z");tick(page)
    assert measure(page)==a
    page.fill('#o27_height','720.5');page.locator('#o27_height').blur();tick(page)
    resized=measure(page)
    assert resized['height']==720.5 and resized['f']>a['f']
    expect(page.locator('#o27_plot svg')).to_be_visible()
    page.fill('#o27_w','190');page.locator('#o27_w').blur();tick(page)
    expect(page.locator("#o27_conflict")).to_be_visible()
    expect(page.locator("#o27_csv")).to_be_disabled()
    page.click('#irisLang29')
    expect(page.locator('#o27_fix')).to_have_text('Fit cabinet')
    expect(page.locator('#o27_fit')).to_have_text('Fit driver')
    assert tag in page.title()
    page.click('#o27_fit');tick(page)
    expect(page.locator('#o27_plot svg')).to_be_visible()
    page.click('#irisLang29')
    page.click('[data-enclosure27=sealed]')
    expect(canvas).to_have_count(0)
    load(page,fit)
    assert params(download(page))==params(fit) and curve(page)==before
    page.click("[data-enclosure27=vented]")
    expect(page.locator('#model3d')).to_be_visible()
    back=params(download(page))
    for k in ('driverWall29','portWall26','w','h','d','x','y','pl','sh','sw','slot','bend','vent'):
        assert back.get(k)==original['params'][k], (k,back.get(k),original['params'][k])
    page.click("#go20_box")
    if not page.locator("#nosov26").is_visible():
        page.get_by_role("button",name="Корпус",exact=True).first.click()
    page.click("#nosov26")
    expect(page.locator("#orthoScene27")).to_be_visible()
    tick(page)
    assert measure(page)==a and curve(page)==before
    print("Top driver and L-port retained on ORTHO/FI switch",flush=True)
    print("Resize limits, cancel, mm, English, project reload, 211 identical samples OK",flush=True)
    replacement(page)


if __name__=="__main__":
    if not __debug__:
        raise RuntimeError("Run tests without -O")
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        for touch in (False,True):
            with local_app(browser,Path(sys.argv[1]) if len(sys.argv)>1 else Path('dist')) as page:
                run(page,touch)
        browser.close()
    print("Nosov editor OK",flush=True)
