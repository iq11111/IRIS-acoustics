"""Independent divider geometry, tuning, stock and real pointer events, offline."""
from itertools import product
from math import cos, sin, sqrt, pi, tau, isclose, dist
import json
import os
from pathlib import Path
import re
from browser import local_app, download, params, reopen
from elbow import AXES, watch, project, drag, tick, tab, rotate, point, mobile
from playwright.sync_api import expect, sync_playwright


def near(x, y, tol=1e-6):
    assert isinstance(x, (int,float)) and isclose(x,y,abs_tol=tol,rel_tol=1e-10),(x,y)


def taper(radius, extra, profile):
    # Independent quadrature of the changing cross-section along each lip.
    if not radius or not extra:
        return 0
    n=4096
    s=0
    for i in range(n):
        t=(i+.5)/n
        if profile=='radius':
            a=t*pi/2
            s+=cos(a)*pi/2/(1+extra*(1-cos(a)))
        else:
            s+=1/(1+extra*t)
    return radius*(s/n-1)


def model(page,q):
    return page.evaluate("""q=>{
      const g=portGeometry(q),r=simulate(q);
      const f=Elbow29.frame(q), local=f.local(), b=RISSceneSolids.elbow(local);
      const detail=RISSceneSolids.portDetail(local,b,g),mesh=Mesh13.build(q);
      const solids=mesh.plates.filter(a=>['fin','return','riser','shelf'].includes(a.role));
      return {g,solids,returns:detail.returns,fb:r.fb,net:r.net,
        levels:r.rows.map(v=>v.spl),ribAlerts:mesh.warnings.filter(s=>/Ребро/.test(s))}
    }""",q)


def verify(q, report, *, full=True, legacy=False):
    g=report['g']
    assert g['valid'] and g['fitBend'] and not g['gap13']['active']
    assert not report['ribAlerts'],report['ribAlerts']
    assert all(-400<x<400 for x in report['levels'])
    face=q.get('portWall26','front')
    # The file stores only non-default edges. A top or bottom vent
    # follows the back panel by default, not its own plane.
    edge=q.get('portEdge29') or ('back' if face in ('top','bottom') else 'bottom')
    z,positive,*_=AXES[face]
    v,high,*_=AXES[edge]
    u=3-v-z
    size=(q['w'],q['h'],q['d'])
    t,h,L=q['t'],q['sh'],q['pl']
    W,H,D=size[u],size[v],size[z]
    w=W-2*t
    n,T=q['ribCount'],q['ribT']
    horizontal=q['ribDir']=='h'
    through=q['ribUp']
    assert not horizontal or not through
    shelf=D-2*t-h
    run=shelf+t
    rise=L-D
    outlet=H-2*t-h-rise
    top=H-t-h
    assert min(shelf-t,rise)>0 and outlet-t>=h
    reach=w if horizontal else h
    if not legacy:
        near(q['ribH'],reach)
    R=q['ribH']
    areas=[]
    last=top if horizontal else t
    coords=[q['ribX'],q['ribX2']][:n]
    for x in coords:
        areas.append((x-T/2-last)*reach)
        last=x+T/2
    areas.append(((H-t if horizontal else W-t)-last)*reach)
    assert min(areas)>0
    throat=w*h-n*T*R
    turn=throat if through else w*h
    assert g['split']==(not legacy)
    if legacy:
        areas=[throat]
    assert len(areas)==len(g['areas'])
    for a,b in zip(g['areas'],areas):
        near(a,b)
    near(g['a'],throat)
    near(g['turnArea'],turn)
    near(g['ribLen'],run)
    near(g['up'],rise)
    near(g['shelfLen'],shelf)
    near(g['topGap'],outlet-t)
    # Both lips of the baffle but only one lip on the internal outlet.
    span_front=w if horizontal else w-n*T
    span_inside=w-n*T if through else w
    outer,inner=q['bevelOuter'],q['bevelInner']
    near(g['mouthOuter'],throat+2*outer*span_front)
    near(g['mouthInner'],turn+inner*span_inside)
    near(g['innerCutMm3'],span_inside*inner**2*(1-pi/4 if q['edgeInner']=='radius' else .5))
    near(g['outerCutMm3'],2*span_front*outer**2*(1-pi/4 if q['edgeOuter']=='radius' else .5))
    # No extra subtraction from Vb. The ribs replace only duct air; their
    # first t mm sit in the baffle and are excluded from the cavity budget.
    solid=n*T*R*(shelf+(rise+t+R if through else 0))
    board=w*t*(shelf+rise)-g['innerCutMm3']
    air=w*h*(L-t)+g['innerCutMm3']-solid
    near(g['ribsMm3'],solid)
    near(g['boardsMm3'],board)
    near(g['airMm3'],air)
    near(g['dispMm3'],air+board+solid)
    net=(w*(H-2*t)*(D-2*t)-board-air-solid)/1e6-q['disp']-q['brace']
    near(report['net'],net)
    # Compare the real plate meshes in local mm with independent corner bounds.
    boxes={}
    for m in report['solids']:
        points=[]
        for i,j,k in product([0,1],[0,1],[-.5,.5]):
            x,y,d=[1000*(o+i*m['w']*a+j*m['h']*b+k*m['t']*c)
                   for o,a,b,c in zip(m['o'],m['u'],m['v'],m['n'])]
            world=[x,y,d]
            points.append((world[u],H-world[v] if not high else world[v],D-world[z] if positive else world[z]))
        boxes[m['id']]=[fn(col) for fn in (min,max) for col in zip(*points)]
    wanted={'shelf':[t,top-t,t,W-t,top,run], 'riser':[t,outlet,run-t,W-t,top-t,run]}
    for i,x in enumerate(coords):
        wanted['fin'+str(i+1)]=([t,x-T/2,0,t+R,x+T/2,run] if horizontal
                                 else [x-T/2,top,0,x+T/2,top+R,run])
        if through:
            wanted['return'+str(i+1)]=[x-T/2,outlet,run,x+T/2,top+R,run+R]
    assert boxes.keys()==wanted.keys(),(boxes.keys(),wanted.keys())
    for name,corners in wanted.items():
        for actual,required in zip(boxes[name],corners):
            near(actual,required)
    assert len(report['returns'])==(n if through else 0)
    for x,drawn in zip(coords,report['returns']):
        for actual,required in zip(drawn,[x-T/2,outlet,run,T,rise+t+R,R]):
            near(actual,required)
    if legacy or not full:
        return
    # Approximation under test: parallel inertances, including the two
    # tapered ends; when dividers stop, the riser is a single common duct.
    branch=L if through else run
    shifts=[]
    for i,area in enumerate(areas):
        exposed=(w if i in (0,n) else 0) if horizontal else 2*area/h
        a=outer*exposed/area
        b=inner/h
        corr=q['end']*sqrt(area/pi)*(1/sqrt(1+a)+1/sqrt(1+b))
        corr+=taper(outer,a,q['edgeOuter'])
        if through:
            corr+=taper(inner,b,q['edgeInner'])
        shifts.append(corr)
    length=throat/sum(a/(branch+s) for a,s in zip(areas,shifts))
    if not through:
        length+=throat/turn*(L-branch+taper(inner,inner/h,q['edgeInner']))
    near(g['leff'],length,3e-6)
    fb=q['speed']/tau*sqrt(throat/(net*length))
    near(report['fb'],fb,2e-6)


def opened(page,data):
    page.click('[data-menu="0"]')
    with page.expect_file_chooser() as f:
        page.click('#menu20 [data-do="open"]')
    f.value.set_files({'name':'test.json','mimeType':'application/json','buffer':data})
    tick(page)
    expect(page.locator('#keyNow')).to_contain_text('ФИ')
    if not page.locator('#ribBtn').is_visible():
        page.get_by_role('button',name='Порт',exact=True).first.click()


def edit(page,k,value):
    field=page.locator('#v_'+k)
    field.fill(str(value))
    field.press('Tab')
    tick(page)



def stock(page,q):
    # Compare the exported rectangle dimensions, allowing for sheet rotation.
    page.click('#go20_finish')
    page.click('button[data-do="draw"]:visible')
    titles=page.locator('#map20 .page20 svg g > title')
    expect(titles.first).to_be_attached()
    ribs=titles.evaluate_all("""n=>n.filter(t=>/Ребро (порта|подъёма)/.test(t.textContent)).map(t=>{
       const rect=t.nextElementSibling;
       return [t.textContent,+rect.getAttribute('width'),+rect.getAttribute('height')]
    })""")
    n=q['ribCount']
    assert len(ribs)==n*(1+int(q['ribUp'])),ribs
    assert sum('порт' in name for name,_,_ in ribs)==n
    for name,w,h in ribs:
        length=q['d']-q['t']-q['sh'] if 'порт' in name else q['pl']-q['d']+q['t']+q['ribH']
        assert re.search(r'· 18(?:,0)? мм',name),name
        for found,wanted in zip(sorted([w,h]),sorted([length,q['ribH']])):
            near(found,wanted,.001)
    page.click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        page.click('#d21choices [data-kind="svg"]')
    svg=job.value.path().read_bytes().decode('utf-8')
    assert '<svg' in svg and 'Ребро' in svg and not re.search(r'NaN|undefined|Infinity',svg)
    print('Cut list and exported drawing, complete first and return blanks',ribs,flush=True)


def matrix(page,base):
    # All local panel frames, nonintegral dimensions and off-centre dividers.
    count=0
    size=(480.5,524.25,552.75)
    for face,edge in product(AXES,repeat=2):
        z=AXES[face][0]
        v=AXES[edge][0]
        if z==v:
            continue
        W,H,D=size[3-z-v],size[v],size[z]
        t,h=18,76.8
        w=W-2*t
        for n,mode in product((1,2),('stop','through','horizontal')):
            horizontal=mode=='horizontal'
            first=H-t-h if horizontal else t
            span=h if horizontal else w
            a=dict(base,w=size[0],h=size[1],d=size[2],t=t,sw=w,sh=h,pl=D+125.75,
                   vent=True,slot=True,bend=True,floor=True,portWall26=face,portEdge29=edge,
                   px=W/2,py=H-t-h/2,driverWall29='front',x=240,y=245,
                   diam=195,sd=177,cut=170,depth=85,driverDepth=85,disp=1.5,brace=.25,
                   bevelInner=8,bevelOuter=17,edgeOuter='radius' if n==1 else 'chamfer',
                   edgeInner='chamfer' if n==1 else 'radius',rib=True,ribT=12.25,
                   ribX=first+span*.23,ribX2=first+span*.67,
                   ribUp=mode=='through',ribH=w if horizontal else h,
                   ribCount=n,ribDir='h' if horizontal else 'v')
            try:
                verify(a,model(page,a))
            except Exception:
                print('Failed frame:',face,edge,n,mode,flush=True)
                raise
            count+=1
    assert count==144
    print(count,'off-centre divider sets, 24 directions, curved and chamfered sections OK',flush=True)

def scenario(page):
    click=page.click
    click('#iwProject')
    click('#iwClose')
    click('#vented')
    page.get_by_role('button',name='Порт',exact=True).first.click()
    click('#elbow')
    raw=json.loads(download(page))
    # Synthetic driver. This exercises the port dimensions without claiming
    # a real driver's F3 or copying any measured response.
    raw['params'].update(w=293,h=477,d=302,t=18,sw=257,sh=60,pl=553.4,px=146.5,py=429,
        x=146.5,y=175,diam=245,cut=218,sd=314,depth=117,driverDepth=117,disp=0,brace=0,
        bevelInner=8,bevelOuter=17,edgeOuter='radius',edgeInner='radius',rib=True,
        ribT=18,ribX=146.5,ribUp=True,ribH=30,ribCount=1,ribDir='v')
    opened(page,json.dumps(raw).encode())
    data=download(page)
    q=params(data)
    assert q['rib'] and q['ribH']==30 and q['sh']==60
    verify(q,model(page,q),legacy=True)
    expect(page.locator('#joinRib')).to_be_visible()
    click('#joinRib')
    expect(page.locator('#joinRib')).to_have_count(0)
    assert params(download(page))['ribH']==60
    page.keyboard.press('Control+z')
    assert params(download(page))==q
    page.keyboard.press('Control+Shift+z')
    assert params(download(page))['ribH']==60
    print('Legacy partial divider: load unchanged, explicit conversion, undo and redo OK',flush=True)
    click('#ribBtn')
    click('#ribBtn')
    expect(page.locator('#joinRib')).to_have_count(0)
    expect(page.locator('#v_ribH')).to_have_count(0)
    click('#ribUp')

    def check():
        tick(page)
        q=params(download(page))
        r=model(page,q)
        verify(q,r)
        near(float(page.get_attribute('#freq','data-hz')),r['fb'],1e-10)
        expect(page.locator('#ribCard')).to_contain_text(f"{r['g']['a']/100:.2f}".replace('.',','))
        return q,r

    for h,area,target in [(60,143.40,59.40709),(49,117.11,52.12646),(57,136.23,57.42025)]:
        if h!=60:
            edit(page,'sh',h)
        q,r=check()
        near(r['g']['a']/100,area)
        near(r['fb'],target,.00001)
        print(h,'mm',area,'cm²',round(r['net'],6),'L',round(r['fb'],6),'Hz',flush=True)
    # Recreate the 72.1 Hz label from the report. Internally Fb is not 72.1.
    edit(page,'sh',78.7)
    high,shifted=check()
    hz=shifted['fb']
    assert 72.05<hz<72.15 and abs(hz-72.1)>.0001,hz
    expect(page.locator('#freqRead29')).to_have_text('72,1')
    expect(page.locator('#metrics')).to_contain_text('72,1')
    click('#irisLang29')
    expect(page.locator('#freqRead29')).to_have_text('72.1')
    expect(page.locator('#ribFit29')).to_contain_text('Full slot height')
    expect(page.locator('#analysisLock29')).to_have_attribute('aria-label',re.compile('Stop tracking'))
    click('#irisLang29')
    sweep=download(page,'csv')
    page.fill('#freq','73.1')
    page.press('#freq','Tab')
    expect(page.locator('#analysisLock29')).to_have_attribute('aria-pressed','false')
    expect(page.locator('#freqRead29')).to_have_text('73,1')
    assert download(page,'csv')==sweep
    edit(page,'sh',57)
    near(float(page.get_attribute('#freq','data-hz')),73.1)
    page.press('#analysisLock29','Enter')
    near(float(page.get_attribute('#freq','data-hz')),r['fb'],1e-10)
    print('Exact Fb',hz,'shown as 72.1, manual 73.1 survives geometry changes, relock OK',flush=True)
    before=download(page,'csv')
    click('#ribLow')
    low,short=check()
    near(short['fb'],58.52602,.00001)
    near(short['net'],r['net'])
    near(short['g']['turnArea'],14649)
    assert short['g']['ribsMm3']<r['g']['ribsMm3'] and short['g']['airMm3']>r['g']['airMm3']
    assert max(abs(a-b) for a,b in zip(r['levels'],short['levels']))>.1
    assert download(page,'csv')!=before
    click('#ribUp')
    assert download(page,'csv')==before
    print('Same Vb, different material, clear riser and reversible SPL/CSV change',flush=True)

    canvas=page.locator('#model3d')
    watch(canvas)
    click('#elbowFocus29')
    tick(page)
    def move(k,delta):
        diagram=project(canvas)
        assert not any(key.startswith('ribH') for key in diagram['handles'])
        x,y=diagram['handles'][k]
        origin=project(canvas,[0,0,0])['goal']
        dest=project(canvas,delta)['goal']
        drag(page,(x,y),[x+dest[0]-origin[0],y+dest[1]-origin[1]],steps=4)
    # A full-height centred divider and the four-way slot button formerly
    # shared the same projected position at every zoom.
    pose=project(canvas)
    assert dist(pose['handles']['ribX'],pose['hit'])>=25.99
    move('height',[0,-7,0])
    q,r=check()
    near(q['sh'],64,.75)
    move('ribX',[21,0,0])
    moved,r=check()
    near(moved['ribX']-q['ribX'],21,.75)
    near(moved['sh'],q['sh'])
    assert moved['ribH']==q['ribH']
    print('3D height and transverse drag with no independent depth handle OK',flush=True)
    click('#ribTwo')
    q,r=check()
    assert q['ribCount']==2 and q['ribUp']
    click('#ribHorizontal')
    expect(page.locator('#ribUp')).to_have_count(0)
    q,r=check()
    assert not q['ribUp'] and q['ribH']==257 and q['ribDir']=='h'
    edit(page,'sh',55)
    q,r=check()
    near(q['sh'],55)
    saved=q
    edit(page,'sh',35)
    assert params(download(page))==saved
    click('#ribOne')
    q,r=check()
    page.get_by_role('button',name='Корпус',exact=True).first.click()
    edit(page,'w',313)
    page.get_by_role('button',name='Порт',exact=True).first.click()
    q,r=check()
    near(q['ribH'],277)
    click('#ribVertical')
    click('#ribUp')
    q,r=check()
    assert q['ribH']==55 and q['ribUp']
    saved=download(page)
    caption=page.inner_text('#keyNow')
    reopen(page,saved,caption)
    print('Single and double, both orientations, wall resize, invalid clearance, project file OK',flush=True)
    return q


def transfers(page):
    """The central move button must never drag a nearby divider."""
    click=page.click
    click('#iwProject')
    click('#iwClose')
    click('#vented')
    tab(page,'Порт')
    click('#elbow')
    canvas=page.locator('#model3d')
    watch(canvas)
    raw=json.loads(download(page))
    # At a 45 degree yaw the right rib used to lie inside the central
    # move button's hit area. Its position changed instead of the wall.
    raw['params'].update(w=640,h=524,d=552,t=18,sw=604,sh=76.8,pl=678,px=320,py=467.6,
        x=240,y=245,diam=195,sd=177,cut=170,depth=85,driverDepth=85,disp=1.5,brace=.25,
        bevelOuter=17,bevelInner=8,edgeOuter='radius',edgeInner='radius',
        ribDir='v',rib=True,ribT=18,ribH=76.8,ribX=124,ribX2=287,ribCount=2,ribUp=True)
    opened(page,json.dumps(raw).encode())

    def check():
        q=params(download(page))
        data=model(page,q)
        verify(q,data)
        near(float(page.get_attribute('#freq','data-hz')),data['fb'],1e-10)
        assert q['ribCount']==2 and q['ribT']==18
        return q

    def gaps(q):
        hor=q['ribDir']=='h'
        width=q['sh' if hor else 'sw']
        first=q['py' if hor else 'px']-width/2
        span=width-2*q['ribT']
        return [(q[k]-first-(i+.5)*q['ribT'])/span for i,k in enumerate(['ribX','ribX2'])]

    q=check()
    route=(("right","bottom"),("back","right"),("left","bottom"),("top","back"),
           ("front","bottom"),("bottom","right"),("right","bottom"),("front","bottom"))
    for hor in [False,True]:
        if hor:
            click('#ribHorizontal')
            tick(page)
            q=check()
            edit(page,'ribX',round(q['ribX']-3.5,1))
            q=check()
        start=q.get('portWall26','front')
        baseline=download(page,'csv')
        ratio=gaps(q)
        assert not all(abs(u-v)<1e-5 for u,v in zip(ratio,[1/3,2/3]))
        for face,edge in route:
            rotate(page,canvas,start,face)
            before=project(canvas,point(q,face,edge,12))
            other=[pt for k,pt in before['handles'].items() if k!='slotMove29']
            assert min(dist(pt,before['hit']) for pt in other)>=25.99
            drag(page,before['hit'],before['goal'],5)
            after=project(canvas)
            assert (after['wall'],after['edge'])==(face,edge),(face,edge,after)
            old,q=q,check()
            assert q['ribUp']==(not hor)
            for got,wanted in zip(gaps(q),ratio):
                near(got,wanted,1e-9)
            if start=='front' and face=='right':
                # The narrow-vent correction used to reset even deliberately
                # shifted positions, using the cabinet width instead of its depth.
                click('#check')
                tick(page)
                row=page.locator('#detail .fixLine').filter(has_text='Узкая щель')
                row.locator('button').click()
                tick(page)
                improved=check()
                assert improved['sh']>q['sh'] and improved['sw']/improved['sh']<=6
                for got,wanted in zip(gaps(improved),ratio):
                    near(got,wanted,1e-9)
                page.keyboard.press('Control+z')
                tick(page)
                assert check()==q
                click('#go20_box')
                tab(page,'Порт')
            if start=='front':
                page.keyboard.press('Control+z')
                tick(page)
                assert check()==old
                page.keyboard.press('Control+Shift+z')
                tick(page)
                assert check()==q
            start=face
        assert baseline==download(page,'csv')
    click('#ribVertical')
    click('#ribOne')
    tick(page)
    q=params(download(page))
    assert q['ribCount']==1 and q['ribX']==q['w']/2 and q['ribH']==q['sh']
    mobile(page)
    moved=params(download(page))
    near(moved['ribX'],q['d']/2)
    near(moved['ribH'],q['sh'])
    verify(moved,model(page,moved))
    print('16 transfers with two offset ribs, all six walls, history, tuning and CSV OK',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        with local_app(browser,Path('dist')) as page:
            q=scenario(page)
            stock(page,q)
            matrix(page,q)
        with local_app(browser,Path('dist')) as page:
            transfers(page)
        browser.close()
