"""Two real UI entry points, independently solved SI impedances and acoustic piston."""
from math import pi, sqrt, hypot, degrees, log10, isclose, isfinite, cos, sin
from cmath import phase, exp
from pathlib import Path
import sys, io, csv, json, os, struct
from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params, reopen


def near(a,b,tol=1e-8):
    assert isclose(a,b,rel_tol=1e-9,abs_tol=tol),(a,b)


def piston_paths(side=None):
    # Independent quadrature of the displaced 70 mm port, in radius
    # (not squared radius), and 48 azimuths. Integrate in the x,y plane.
    # The origin is the baffle centre, listener at 1 m.
    order=10
    sample=[]
    for i in range(order):
        x=cos(pi*(i+.75)/(order+.5))
        for _ in range(10):
            a,b=1,x
            for n in range(2,order+1):
                a,b=b,((2*n-1)*x*b-(n-1)*a)/n
            slope=order*(a-x*b)/(1-x*x)
            x-=b/slope
        r=(x+1)*.5
        w=2*r/((1-x*x)*slope*slope)
        for j in range(48):
            t=j*pi/24
            if side:
                # Global XYZ, direct distance from a disk element to the
                # receiver. The exterior flange seat is 6+40+6 mm out.
                angle=side['angle']*pi/180
                x=(-1 if side['driverWall29']=='left' else 1)*(.245+.052)
                radius=sqrt(.033/pi)*r
                d=hypot(x-sin(angle),-.009+radius*sin(t),.168+radius*cos(t)+cos(angle))
            else:
                d=hypot(.169+.035*r*cos(t),.070+.035*r*sin(t),1)
            sample.append((d,w/48/d))
    near(sum(d*g for d,g in sample),1,1e-12)
    return sample


def coupled(csv_bytes,q):
    # Solve two separate motors with the same velocity. The external air load
    # acts on a single Sd. The gap does not add to the rear chamber.
    rho,c=1.204,343
    S=.033
    ws=2*pi*36
    m=rho*c*c*S*S/(.038*ws*ws)
    b=sqrt(m*ws*3.4/.46)
    series=q['isobaric']=='series'
    motor_count=dict(face=0,back=2,tandem=1)[q.get('isoLayout22','face')]
    bore=pi*.114**2
    v=.454*.324*.338+(.018*bore if motor_count==2 else -.0025)
    vent=q['vent']
    if vent:
        # Plain straight bore. No viscous wall loss for this reference,
        # no port compression, no filling. QL is an independent shunt.
        assert not q['slot'] and not q['portFriction'] and q['ql']==7
        assert [q[k] for k in ['px','py','pd','pl','end']]==[414,250,70,174,.732]
        v-=pi*.038**2*(.174-.018)
        path=piston_paths()
        area=pi*.035**2
        mass=rho*(.174+.732*.070)/area
        compliance=v/(rho*c*c)
        omega_b=1/sqrt(compliance*mass)
        loss=omega_b*compliance/7
    length=motor_count*.145+q["isoGap"]/1000
    side_paths=piston_paths(q) if q.get('driverWall29') in ('left','right') else None
    z0=1-length-.012
    data=list(csv.reader(io.StringIO(csv_bytes.decode('utf-8-sig')),delimiter=';'))
    assert len(data)==514
    worst=[0]*7
    for cells in data[1:]:
        assert len(cells)==10+int(vent)
        f,db,spl,z,x,air,heat,ph,gd,theta,*wall=[float(k.replace(',','.')) for k in cells]
        assert wall==([0.] if vent else [])
        w=2*pi*f
        mechanical=m*(ws/5+1j*(w-ws*ws/w))
        if vent:
            # Independent nodal balance at the box pressure reference.
            vent_y=1/(1j*w*mass)
            box_z=1/(1j*w*compliance+loss+vent_y)
            box=box_z*S*S
        else:
            box=rho*c*c*S*S/(1j*w*v)
        # One winding sees half the rear restoring force in the matched pair.
        coil=3.4+1j*w*.00055
        motional=mechanical+.5*box
        winding=coil+b*b/motional
        ze=(2 if series else .5)*winding
        current=(.5 if series else 1)/winding
        speed=b*current/motional
        xpk=1000*sqrt(2)*abs(speed)/w
        # Exact on-axis integral of one uniformly vibrating circular piston.
        # Factor out the common flight time per IRIS phase convention.
        radius2=S/pi
        k=w/c
        integral=2*(exp(-1j*k*(z0-1))-exp(-1j*k*(sqrt(z0*z0+radius2)-1)))/(1j*k*radius2)
        if side_paths:
            assert not vent and not motor_count and length==.040
            integral=sum(g*exp(-1j*k*(d-1)) for d,g in side_paths)
        flow=S*speed
        if vent:
            inside=flow*box_z
            port=-inside*vent_y
            u=sqrt(2)*abs(port)/area
            field=sum(g*exp(-1j*k*(d-1)) for d,g in path)
            pressure=1j*rho*f*((flow-loss*inside)*integral+port*field)
        else:
            u=0
            pressure=1j*rho*f*flow*integral
        residual=[abs(z-abs(ze)),abs(theta-degrees(phase(ze))),abs(x-xpk),
                  abs(heat-2*3.4*abs(current)**2),abs(air-u),
                  abs(spl-20*log10(abs(pressure)/2e-5)),abs((ph-degrees(phase(pressure))+180)%360-180)]
        assert all(isfinite(t) for t in residual)
        worst=[max(a,b) for a,b in zip(worst,residual)]
    print("Z, angle Z, Xpeak, Re loss, port, SPL, phase:",worst,flush=True)
    assert all(err<=limit for err,limit in zip(worst,[6e-6,3e-5,1e-6,1e-6,1e-6 if vent else 0,3e-5,3e-5])),worst
    return v*1000,omega_b/(2*pi) if vent else None


def opening(page,doc):
    page.click('[data-menu="0"]')
    with page.expect_file_chooser() as job:
        page.click('#menu20 [data-do="open"]')
    # A second import may start while a previous success notice is still
    # visible. Wait for this import to replace the notice before editing.
    previous=page.evaluate_handle("document.getElementById('toast').firstChild")
    try:
        job.value.set_files(dict(name='synthetic.json',mimeType='application/json',buffer=json.dumps(doc).encode()))
        page.wait_for_function("""old => {
            const t=document.getElementById('toast');
            return !t.hidden && t.firstChild && t.firstChild!==old;
        }""",arg=previous)
    finally:
        previous.dispose()
    expect(page.locator("#toast")).to_contain_text("Проект открыт")


def terminals(page,mode,wire,en=False):
    # A and B are the two physical drivers. Use a direct truth table so a
    # polarity inversion or an extra jumper cannot pass as a wiring label.
    rows=page.locator('.isoConnection29')
    labels=['Amplifier (+)','Amplifier (-)','Jumper'] if en else ['Усилитель (+)','Усилитель (-)','Перемычка']
    amp={
        ('tandem','parallel'):['A+ and B+','A- and B-'],
        ('tandem','series'):['A+','B-','A- and B+'],
        ('opposed','parallel'):['A+ and B-','A- and B+'],
        ('opposed','series'):['A+','B+','A- and B-']
    }['tandem' if mode=='tandem' else 'opposed', wire]
    if not en:
        amp=[line.replace(' and ',' и ') for line in amp]
    expect(rows.locator('dt')).to_have_text(labels[:len(amp)])
    expect(rows.locator('dd')).to_have_text(amp)
    assert rows.evaluate("e=>[e,...e.querySelectorAll('dt,dd')].every(t=>t.scrollWidth<=t.clientWidth+1)")
    assert page.locator('#isoPanel29 select').evaluate_all("""controls=>{
        const x=controls.map(e=>e.getBoundingClientRect().left);
        return x.length===3 && Math.max(...x)-Math.min(...x)<1;
    }""")
    assert page.locator('#isoLayout29').evaluate("""e=>{
        const c=document.createElement('canvas').getContext('2d'),s=getComputedStyle(e);
        c.font=[s.fontWeight,s.fontSize,s.fontFamily].join(' ');
        return c.measureText(e.selectedOptions[0].text).width+parseFloat(s.paddingLeft)+20<=e.clientWidth;
    }""")


def control(page):
    page.click('#iwProject')
    page.click('#iwClose')
    project=json.loads(download(page))
    raw=project['params']
    raw.update(name='IRIS Test',project='Pair check 1 V RMS',source='IRIS',
             w=490,h=360,d=374,t=18,diam=265,depth=145,driverDepth=145,cut=228,flange=6,
             x=245,y=180,vent=False,slot=False,free=False,horn=False,fold="",floor=False,
             walls=[],boards=[],bend=False,rib=False,stiffeners=[],disp=2.5,brace=0,
             fs=36,qes=.46,qms=5,vas=38,re=3.4,le=.55,sd=330,xmax=13,pe=300,
             volts=1,rs=0,hp=0,lp=0,speed=343,fill='none',dist=1,angle=0,
             isobaric='single',twin21=None,isoGap=40,px=414,py=250,pd=70,pl=174)
    opening(page,project)
    page.click('#go20_box')
    page.click('#iso29')
    expect(page.locator('#iso29')).to_have_attribute('aria-pressed','true')
    expect(page.locator('#xray')).to_have_attribute('aria-pressed','true')
    before=params(download(page))
    loc=page.locator
    assert before['isobaric']=='parallel'
    for item in ('face','back','tandem'):
        page.select_option('#isoLayout29',item)
        for wire in ('series','parallel'):
            page.select_option('#isoWire29',wire)
            out=download(page)
            q=params(out)
            assert q.get('isoLayout22','face')==item and q['isobaric']==wire
            assert [q[k] for k in ('sd','vas','pe','re','le')]==[330,38,300,3.4,.55]
            v,fb=coupled(download(page,'csv'),q)
            assert fb is None
            expect(loc('#keyNow')).to_contain_text(f"{v:.1f}".replace('.',','))
            n={'face':0,'back':2,'tandem':1}[item]
            estimated=pi*.114**2*(40+n*145)-n*(2.5+pi*.114**2*18)
            expect(loc('#isoFacts29')).to_contain_text(f"{estimated:.3f}".replace('.',','))
            expect(loc('.isoPolarity29')).to_contain_text("Одинаковая" if n==1 else "Разверните")
            terminals(page,item,wire)
            frame=page.evaluate("q=>RISSceneSolids.mounting(q)",q)
            near(frame['tip'],-40-12-max(1,n)*145)
            if n==1:
                near(frame['front']-(frame['mate']+145),40)
            if n==2:
                near(frame['front']-145-(frame['mate']+145),40)
            if not n:
                near(frame['front']-(frame['mate']+6),40)
            print(item,wire,"Vb",v,"coupling",estimated,flush=True)
            if len(sys.argv)>2:
                folder=Path(sys.argv[2]);folder.mkdir(exist_ok=True,parents=True)
                (folder/f'pair-{item}-{wire}.json').write_bytes(out)
        reopen(page,out,loc('#keyNow').inner_text())
        expect(loc('#isoLayout29')).to_have_value(item)
        expect(loc('#isoWire29')).to_have_value('parallel')
    # Exercise the same six loads through the visible vented-pair editor.
    # Test the summed pressure at the listener as well as the electrical
    # terminals. The 1 V and 1 m conventions are kept fixed throughout.
    base={**project,"params":{**before,"portFriction":False,"ql":7,"end":.732}}
    opening(page,base)
    expect(loc('#isoLayout29')).to_have_value('face')
    expect(loc('#isoWire29')).to_have_value('parallel')
    expect(loc('#isoBox29')).to_have_value('sealed')
    page.select_option('#isoBox29','vented')
    expect(loc('#isoBox29')).to_have_value('vented')
    for item in ('face','back','tandem'):
        page.select_option('#isoLayout29',item)
        for wire in ('series','parallel'):
            page.select_option('#isoWire29',wire)
            q=params(download(page))
            assert q.get('isoLayout22','face')==item and q['isobaric']==wire and q['vent'], (item, wire, q.get('isoLayout22','face'), q['isobaric'], q['vent'])
            v,fb=coupled(download(page,'csv'),q)
            for val in [v,fb]:
                expect(loc('#keyNow')).to_contain_text(f'{val:.1f}'.replace('.',','))
            print('Vented',item,wire,'Vb',v,'Fb',fb,flush=True)
    # Profile contribution comes from an explicit measurement only.
    sample={**project,"params":{**before,"isoLayout22":"back","profile15":
        dict(d1=220,d2=200,d3=70,h1=2,h2=30,h3=30)}}
    opening(page,sample)
    volume=pi*.114**2*18+(pi*220**2*2/4+pi*28*(10000+3500+1225)/3)/1e6
    expect(loc("#isoFacts29")).to_contain_text(f"{volume:.3f}".replace('.',','))
    expect(loc("#keyNow")).to_contain_text(f"{.454*.324*338+volume:.1f}".replace('.',','))
    page.select_option('#isoLayout29','face')
    loc('#isoGap29').fill('0')
    loc('#isoGap29').press('Tab')
    expect(loc('#isoIssue29')).to_contain_text("1 до 500")
    expect(loc('#isoGap29')).to_have_value("40")
    loc('#isoGap29').fill('51.2')
    loc('#isoGap29').press('Tab')
    expect(loc('#isoGap29')).to_have_value("51.2")
    page.click('#back22')
    expect(loc('#isoGap29')).to_have_value("40")
    page.click('#next22')
    expect(loc('#isoGap29')).to_have_value("51.2")
    page.select_option('#isoBox29','vented')
    expect(loc('#keyNow')).to_contain_text("ФИ")
    vented=download(page)
    assert params(vented)['isobaric']=='parallel'
    page.click('#vented')
    expect(loc('#isoPanel29')).to_have_count(0)
    assert params(download(page))['isobaric']=='single'
    page.click('#back22')
    assert params(download(page))==params(vented)
    page.set_viewport_size(dict(width=393,height=852))
    expect(loc('#isoLayout29')).to_be_visible()
    assert loc('#isoPanel29').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    for mode in ('face','tandem','back'):
        page.select_option('#isoLayout29',mode)
        for wire in ('series','parallel'):
            page.select_option('#isoWire29',wire)
            terminals(page,mode,wire)
    page.click('#irisLang29')
    expect(loc('#isoPanel29')).to_have_attribute('aria-label','Isobaric')
    for mode in ('back','face','tandem'):
        page.select_option('#isoLayout29',mode)
        for wire in ('series','parallel'):
            page.select_option('#isoWire29',wire)
            terminals(page,mode,wire,True)
    print('Terminal and jumper labels in RU and EN, both polarities and all six arrangements at 393px OK')
    expect(loc('#iso29')).to_have_text('Isobaric')
    page.select_option('#isoLayout29','tandem')
    expect(loc('.isoPolarity29')).to_contain_text('matching')
    print('Profile, clearance, undo/redo, vented pair, exit, English and 393 px OK',flush=True)


def wizard(page):
    loc=page.locator
    page.click('#iwClear')
    for field,value in dict(fs=34,vas=39,qms=5,qes=.41,re=3.2,sd=330,le=.5,pe=150,xmax=8).items():
        page.fill('#iw_'+field,str(value))
    page.click('#iwNext')
    expect(loc('#iwPair,#iwWire,#iwPairPanel')).to_have_count(0)
    page.click('[data-kind="isobaric"]')
    expect(loc('[data-kind][aria-pressed=true]')).to_have_count(1)
    page.click('#iwNext')
    page.select_option('#iwIsoBase','sealed')
    page.select_option('#iwWire','series')
    page.click('#iwSkip')
    expect(loc('#iwNext')).to_be_enabled(timeout=30000)
    assert loc('#iwNext').text_content()=="Построить короб",loc('#iwPreview').inner_text()
    page.click('#iwNext')
    expect(loc('#isoLayout29')).to_have_value('face')
    expect(loc('#isoWire29')).to_have_value('series')
    expect(loc('#isoBox29')).to_have_value('sealed')
    terminals(page,'face','series')
    page.select_option('#isoLayout29','back')
    q=params(download(page))
    assert q['isobaric']=='series' and q['isoLayout22']=='back' and q['sd']==330
    print("Wizard tile to editor, pair orientation and project export OK",flush=True)


def transitions(page):
    # Leaving a pair is a single history entry, including wiring and signal.
    page.click('#iwProject')
    page.click('#iwClose')
    raw=json.loads(download(page))
    for k,target in enumerate(('bp422','bp622','passive25','nosov26')):
        doc=json.loads(json.dumps(raw))
        series=k%2==0
        doc['params'].update(vent=not series,slot=False,horn=False,fold='',free=False,
          floor=False,boards=[],walls=[],stiffeners=[],bend=False,rib=False,
          w=510,h=390,d=410,x=212,y=195,px=440,py=220,pd=70,pl=174,
          isobaric='series' if series else 'parallel',isoLayout22='back' if series else 'tandem',
          isoGap=46.375,rated21=8 if series else 2,volts=2.83)
        opening(page,doc)
        page.click('#go20_box')
        expect(page.locator('#isoPanel29')).to_be_visible()
        original=params(download(page))
        page.click('#'+target)
        expect(page.locator('#isoPanel29')).not_to_be_visible()
        out=params(download(page))
        assert out['isobaric']=='single' and not out.get('twin21')
        near(out['rated21'],4)
        near(out['volts'],original['volts'])
        for key in ('sd','fs','re','vas','qes','qms','le','xmax','pe'):
            assert out[key]==original[key]
        if target.startswith('bp'):
            assert out['bp22']['order']==int(target[2])
        elif target=='passive25':
            assert out['activePR25'] and out['pr25']['n']>=1
        else:
            assert out['ortho27']
        page.keyboard.press('Control+z')
        expect(page.locator('#isoPanel29')).to_be_visible()
        assert params(download(page))==original
        page.keyboard.press('Control+Shift+z')
        assert params(download(page))==out
        if target=='nosov26':
            page.keyboard.press('Control+z')
    print("Pair → BP4, BP6, PR, ORTHO. Restored exact wiring, dimensions and signal with Undo and Redo",flush=True)


if __name__=="__main__":
    assert __debug__
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        for f in (transitions,control,wizard):
            with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else 'dist')) as page:
                f(page)
        browser.close()
