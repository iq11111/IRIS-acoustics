"""Quarter-wave driver transfer through the real cabinet UI. SI circuit
and Rayleigh integrals are independent of the JS implementation. No
recorded impulse response or in-room calibration is assumed."""
import cmath
from importlib import import_module
import json
import math
import os
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright,expect
from browser import local_app,params,download
from elbow import watch
shape=import_module("driver-shape")
opening,tick=shape.opening,shape.tick


def close(x,y,tol=1.e-7):
    assert abs(x-y)<=tol,(x,y,tol)


def integral(area,k,c,rho,centre,listener,reference):
    a=math.sqrt(area/math.pi)
    # Piston self impedance, dense angular midpoint rule.
    n=4096
    terms=((i+.5)*math.pi/(2*n) for i in range(n))
    imp=2*sum(math.cos(t)**2*(1-cmath.exp(-2j*k*a*math.sin(t))) for t in terms)/n
    # Mean Green's function over a disk in the YZ plane.
    X,Y,Z=[a-b for a,b in zip(centre,listener)]
    nx,ny=48,64
    total=0j
    for i in range(1,nx+1):
        radius=a*i/nx
        weight=(1 if i==nx else 4 if i%2 else 2)*i
        for j in range(ny):
            u=math.tau*j/ny
            r=math.hypot(X,Y+radius*math.sin(u),Z+radius*math.cos(u))
            total+=weight*cmath.exp(-1j*k*(r-reference))/r
    return imp*rho*c/area,2*total/(3*nx*nx*ny)


def independent(page,base):
    # Full end opening, the opposite end is driven. Uniform channel, no
    # displaced solids. A short through-wall run continues to the outer plane.
    q=dict(base,w=920,h=410,d=460,t=18,x=212,y=200,exitZ=230,exitW=424,boards=[],walls=[],
           free=True,fold='qw',driverWall29='left',exitSide='right',brace=0,stiffeners=[],disp=0,
           rs=.3,volts=2.83,dist=2.0,angle=19,fs=34,qes=.44,qms=6.1,vas=45,re=3.3,le=.68,
           sd=480,hp=0,lp=0,loss=.45,tsData=None,speed=343,vent=False,bend=False,slot=False)
    A=(q["d"]-36)*(q["h"]-36)/1e6
    L=.902
    S=q['sd']/1e4
    rho,c=1.204,q['speed']
    ws=q['fs']*math.tau
    C=q['vas']*.001/(rho*c*c*S**2)
    M=1/(C*ws**2)
    R=ws*M/q['qms']
    bl=math.sqrt(ws*M*q['re']/q['qes'])
    m_air=16*rho*(S/math.pi)**1.5/3
    theta=math.radians(q["angle"])
    mic=(.46+q['dist']*math.sin(theta),.205,-q['dist']*math.cos(theta))
    result=page.evaluate("""q=>{
      const g=traceMaze(q),r=simulateLine(q,g);
      return {net:g.net,tap:g.tap,len:g.length,r:r.rDriver,quarter:r.quarter,
        rows:[0,80,100,150,180,215,260,300,330].map(i=>r.rows[i])}
    }""",q)
    close(result['len'],902)
    close(result['tap'],0)
    close(result['net'],A*.884*1000)
    close(result['quarter'],c/(4*L))
    close(result['r'],math.dist((0,.2,.212),mic))
    errors=[0.0]*4
    for row in result['rows']:
        f=row['f']
        s=1j*f*math.tau
        k=s.imag/c
        Zfront,front=integral(S,k,c,rho,(0,.2,.212),mic,q['dist'])
        Zmouth,mouth=integral(A,k,c,rho,(.92,.205,.23),mic,q['dist'])
        Z0=rho*c/A
        prop=(q['loss']*math.log(10)/20*math.sqrt(f/100)+1j*k)*L
        den=cmath.cosh(prop)+Zmouth/Z0*cmath.sinh(prop)
        zin=Z0*(Zmouth+Z0*cmath.tanh(prop))/(Z0+Zmouth*cmath.tanh(prop))
        mech=R+s*(M-m_air)+1/(s*C)+S**2*(zin+Zfront)
        electrical=q['re']+s*q['le']*.001+bl**2/mech
        I=q['volts']/(electrical+q['rs'])
        velocity=bl*I/mech
        pressure=1j*rho*f*S*velocity*(front-mouth/den)
        delta=[abs(row['z']-abs(electrical)),abs(row['exc']-math.sqrt(2)*1000*abs(velocity/s)),
               abs(row['spl']-20*math.log10(abs(pressure)/2e-5)),
               abs(math.remainder(row['phase']-math.degrees(cmath.phase(pressure)),360))]
        for i,(v,tol) in enumerate(zip(delta,[.00002,.00002,.0001,.001])):
            errors[i]=max(errors[i],v)
            assert v<tol,(i,f,v,tol)
    print("Straight side-fed line, independent impedance / peak / SPL / phase max errors",errors,flush=True)
    return q


def projection(canvas,pt=(0,0,0)):
    return canvas.evaluate("""(c,p)=>{
    const d=c.testProjection,r=c.getBoundingClientRect(),to=([x,y])=>[x+r.left,y+r.top];
    const P=d.project,o=P(0,0,0);
    const [x,y,z]=[[1,0,0],[0,1,0],[0,0,1]].map(a=>P(...a).map((v,i)=>(v-o[i])/d.scale));
    const eye=[y[1]*z[0]-y[0]*z[1],z[1]*x[0]-z[0]*x[1],x[1]*y[0]-x[0]*y[1]];
    return {eye,goal:to(P(...p)),driver:to(d.driver),wall:d.headWall29,motor:to(d.motor),inner:to(d.inner)};
    }""",pt)
def turn(page,canvas,yaw,pitch=.32):
    x,y,z=projection(canvas)['eye']
    dx=-math.remainder(yaw-math.atan2(x,-z),math.tau)/.009
    dy=(pitch-math.asin(-y))/.0075
    r=canvas.bounding_box()
    X=r['x']+(r['width']-80 if dx<0 else 80)
    Y=r['y']+r['height']*.51
    page.mouse.move(X,Y);page.mouse.down()
    page.mouse.move(X+dx,Y+dy,steps=4);page.mouse.up()
    tick(page)
def drag(page,canvas,to,steps=12):
    info=projection(canvas,to)
    page.mouse.move(*info['driver']);page.mouse.down()
    page.mouse.move(*info['goal'],steps=steps);page.mouse.up()
    tick(page)

def export(page, q, out, stem, pdf=False):
    page.click('#go20_finish')
    page.click('button[data-do="draw"]:visible')
    tick(page)
    if out: page.screenshot(path=str(out/(stem+'5-cut.png')))
    el=page.locator('#sheets22')
    assert el.locator('[data-line-plan29]').count(),el.inner_text()[:360]
    assert not page.locator('.cuts20warn').count(),page.locator('.cuts20warn').all_inner_texts()
    page.click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        page.click('#d21choices [data-kind="svg"]')
    data=job.value.path().read_bytes()
    if out:(out/(stem+'5.svg')).write_bytes(data)
    tree=ET.fromstring(data)
    side=q['driverWall29']
    for feature in ('axon','elevation'):
        view=tree.find('.//*[@data-qw-'+feature+'29="'+side+'"]')
        assert view is not None
        assert ('scale(-1 1)' in view.get('transform','')) == (side=='left')
        if q.get('contour29'):
            assert len(view.findall('.//*[@data-driver29="cut"]'))==1
        else:
            assert len(view.findall('.//{*}circle'))==2
        if feature=='elevation':
            rects=view.findall('.//{*}rect')
            assert len(rects)==2+int(side==q['exitSide'])
            scale=float(rects[0].get('width'))/q['d']
            origin=float(rects[0].get('x'))
            if not q.get('contour29'):
                close(float(view.find('.//{*}circle').get('cx')),origin+q['x']*scale,.001)
            if side==q['exitSide']:
                close(float(rects[-1].get('x')),origin+(q['exitZ']-q['exitW']/2)*scale,.001)
                close(float(rects[-1].get('width')),q['exitW']*scale,.001)
    assert ('Разметка изнутри.' if side=='left' else 'Разметка снаружи.') in ''.join(tree.itertext())
    layout=tree.findall('.//*[@data-line-plan29]')
    assert len(layout)==1 and layout[0].get('data-line-plan29')==side
    assert len(layout[0].findall('.//{*}polyline'))==1
    faces=tree.findall('.//*[@data-frame-stock]')
    assert len(faces)==1 and faces[0].get('data-frame-stock')==side,(len(faces),side)
    blank=faces[0].find('{*}rect')
    left=q['t'];right=q['d']-q['t']
    if side==q['exitSide']:
        if q['x']<q['exitZ']:right=q['exitZ']-q['exitW']/2
        else:left=q['exitZ']+q['exitW']/2
    close(float(blank.get('width')),right-left,.001)
    close(float(blank.get('height')),q['h']-2*q['t'])
    if q.get("contour29"):
        assert len(faces[0].findall('.//*[@data-drill29]'))==q['contour29']['bolts']['count']
        shift=faces[0].find('.//*[@data-driver29="mount"]').get('transform').split(')')[0].split('(')[1]
        x,y=map(float,shift.split())
        close(x,q['x']-left,.001)
        close(y,q['y']-q['t'],.001)
    else:
        holes=faces[0].findall('.//*[@data-head-stock29]')
        assert len(holes)==1
        hole=holes[0]
        close(float(hole.get('r')),q['cut']/2)
        close(float(hole.get('cx')),q['x']-left)
        close(float(hole.get('cy')),q['y']-q['t'])
    if pdf:
        page.click('button[data-do="svg"]:visible')
        with page.expect_download(timeout=90000) as job:
            page.click('#d21choices [data-kind="pdf"]')
        data=job.value.path().read_bytes()
        assert data.startswith(b'%PDF-') and b'%%EOF' in data[-100:]
        if out:(out/(stem+'5.pdf')).write_bytes(data)
    page.click('#go20_box')
    print("Side part",stem,side,round(left,3),round(right,3),"stock/drilling and top plan OK",flush=True)


def check_model(page,q):
    data=page.evaluate("""p=>{
      const g=traceMaze(p),r=simulateLine(p,g);
      return {net:g.net,l:g.length,t:g.tap,inner:g.tap29,quarter:r.quarter,
              equivalent:g.segs.slice(0,-1).reduce((s,a)=>s+a.len*a.area/1e4,0),
              r:r.rDriver,spl:r.rows[147].spl,exc:r.rows[147].exc,z:r.rows[147].z}
    }""",q)
    t=q['t'];H=q['h']-2*t
    gross=(q['w']-2*t)*(q['d']-2*t)*H/1e6
    wood=sum(math.hypot(b['x1']-b['x2'],b['z1']-b['z2'])*t*H/1e6 for b in q['boards'])
    close(data['net'],gross-wood-q['disp']-q['brace'])
    close(data['net'],data['equivalent'],.000002)
    close(data['quarter'],q['speed']*250/data['l'])
    theta=math.radians(q['angle'])
    mic=(q['w']/2000+q['dist']*math.sin(theta),q['h']/2000,-q['dist']*math.cos(theta))
    X,Z=(q['x'],0) if q.get('driverWall29','front')=='front' else (q['w'] if q['driverWall29']=='right' else 0,q['x'])
    close(data['r'],math.dist((X/1000,q['y']/1000,Z/1000),mic))
    return data


def run(page, out):
    page.set_default_timeout(12000)
    page.on('pageerror',lambda e:print(e.stack[:440],flush=True))
    page.click('#iwProject')
    page.click('#iwClose')
    page.click('#go20_box')
    cv=page.locator('#fold3d')
    watch(cv)
    page.click('#qw')
    tick(page)
    template=json.loads(download(page))
    q=template['params']
    q.update(x=370.39,y=172.75)
    opening(page,template)
    page.click('#go20_box')
    tick(page)
    first=params(download(page))
    assert len(first['boards'])==3 and first['exitSide']=='left'
    reference=check_model(page,first)
    for x in (185,300,367,370.39,390,405):
        c=check_model(page,dict(first,x=x))
        close(c['l'],reference['l'])
        close(c['quarter'],reference['quarter'])
    print("Meander, full path through bend, no length jump",reference['l'],reference['quarter'],flush=True)
    turn(page,cv,.81,.24)
    drag(page,cv,(first['w'],205,225))
    if out:
        page.mouse.move(2,2)
        page.screenshot(path=str(out/'qw5-right.png'))
    doc=download(page)
    right=params(doc)
    assert right['driverWall29']=='right'
    assert json.loads(doc)['schemaVersion']==2
    assert right['boards']==q['boards']
    close(right['x'],225,.2)
    close(right['y'],205,.2)
    expect(page.locator('#driverWall29')).to_have_value('right')
    expect(page.locator('#centerX')).to_have_text('По Z')
    page.click('#irisLang29')
    expect(page.locator('#centerX')).to_have_text('Along Z')
    expect(page.locator('#v_x').locator('xpath=../..')).to_contain_text('Centre Z')
    page.click('#irisLang29')
    assert params(download(page))==right
    m=check_model(page,right)
    close(reference['net'],m['net'])
    close(reference['l'],m['l'])
    assert abs(m['t']-reference['t'])>10
    for key in ('r','z','exc','spl'):
        assert abs(m[key]-reference[key])>.0001,(key,m,reference)
    info=projection(cv,(q['w']-q['depth'],right['y'],right['x']))
    close(math.dist(info['goal'],info['motor']),0,.001)
    csv=download(page,'csv')
    page.keyboard.press('Control+z')
    tick(page)
    assert params(download(page))==first
    page.keyboard.press('Control+Shift+z')
    tick(page)
    assert params(download(page))==right
    opening(page,json.loads(doc))
    page.click('#go20_box')
    assert params(download(page))==right and download(page,'csv')==csv
    info=projection(cv,(q['w'],205,260))
    page.mouse.move(*info['driver']);page.mouse.down()
    page.mouse.move(*info['goal'],steps=5)
    page.evaluate("""() => {
        const c=document.querySelector('#fold3d');
        c.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:1}))
    }""")
    page.mouse.up()
    tick(page)
    assert params(download(page))==right
    drag(page,cv,(q['w'],205,272))
    later=params(download(page))
    assert later['driverWall29']=='right' and later['x']>245
    assert download(page,'csv')!=csv
    drag(page,cv,(280,205,0))
    assert params(download(page)).get('driverWall29','front')=='front'
    turn(page,cv,-.81,.32)
    drag(page,cv,(0,205,440))
    left=params(download(page))
    assert left['driverWall29']=='left'
    l=check_model(page,left)
    close(l['l'],m['l'])
    assert l['t']>m['t']+100
    print("3D front/right/return/left, listener coordinates, Vb, quarter, tap, CSV, undo, redo, cancel OK",flush=True)
    export(page,left,out,'left',True)
    page.select_option('#driverWall29','right')
    tick(page)
    chosen=params(download(page))
    assert chosen['driverWall29']=='right'
    export(page,chosen,out,'right')
    problems=page.evaluate("""p=>[
       {...p,driverWall29:'right',x:p.boards[1].z1},
       {...p,driverWall29:'left',x:p.exitZ},
       {...p,driverWall29:'left',x:p.exitZ-p.exitW/2-5},
       {...p,driverWall29:'right',x:10}
    ].map(a=>traceMaze(a).error)""",right)
    assert all(problems),problems
    print("Blocked divider, mouth, split edge and rim",problems,flush=True)
    straight=independent(page,right)
    invalid=dict(straight,driverWall29='right')
    assert page.evaluate('q=>!!traceMaze(q).error',invalid)
    opening(page,{**template,'params':straight})
    page.click('#go20_box')
    expect(page.locator('#driverWall29')).to_have_value('left')
    page.select_option('#driverWall29','right')
    expect(page.locator('#driverWall29')).to_have_value('left')
    # A custom outlet may leave a second strip beyond it.
    split=dict(straight,w=680,d=1050,exitZ=425,exitW=140,exitSide='left',x=754,y=205,
               project='QW split',disp=2,
               boards=[dict(x1=18,z1=z,x2=410,z2=z) for z in (346,504)])
    opening(page,{**template,'params':split})
    page.click('#go20_box')
    after=params(download(page))
    assert after['driverWall29']=='left' and after['x']>after['exitZ']+after['exitW']/2
    close(after['x']-495,259)
    export(page,after,out,'after')
    # A rejected coordinate must leave the previous drawing intact and
    # allow the subsequent valid coordinate without resetting the editor.
    page.fill('#v_x','425')
    page.press('#v_x','Tab')
    tick(page)
    assert params(download(page))==after
    page.fill('#v_x','785')
    page.press('#v_x','Tab')
    tick(page)
    close(params(download(page))['x'],785)
    assert page.locator('#v_x').evaluate('e=>e.checkValidity()')
    # Fit a nominal 6x9 rim to an existing side panel and verify bolt marks.
    after.update(sd=122,diam=185,cut=155,driverDepth=86,depth=86,ventDia=18)
    opening(page,{**template,'params':after})
    page.click('#go20_speaker')
    page.click('#d21Frame')
    page.click('#fr_oval')
    page.click('#fr_69')
    page.click('#fr_apply')
    page.click('#go20_box')
    oval=params(download(page))
    assert oval['driverWall29']=='left' and oval['sd']==122
    export(page,oval,out,'side-oval')
    print("Side oval, coordinate rejection, recovery and EN labels OK",flush=True)
    # Original non-free project retains its wall coordinates on conversion.
    legacy=dict(first,free=False,driverWall29='front',x=225,y=205)
    assert len(legacy["walls"])==3
    opening(page,{**template,'params':legacy})
    page.click('#go20_box')
    page.select_option('#driverWall29','right')
    tick(page)
    moved=params(download(page))
    assert moved['free'] and moved['driverWall29']=='right'
    for a,b in zip(legacy['walls'],moved['boards'],strict=True):
        close(a['z'],b['z1'],.02)
    page.set_viewport_size(dict(width=393,height=852))
    page.click('#go20_box')
    page.select_option('#driverWall29','front')
    expect(page.locator('#driverWall29')).to_have_value('front')
    print("Legacy wall layout to free plan and 393 px selector OK",flush=True)


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else 'dist')) as page:
            run(page,Path(sys.argv[2]) if len(sys.argv)>2 else None)
        browser.close()
