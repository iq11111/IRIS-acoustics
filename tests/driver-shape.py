"""Local entry test. Mechanical geometry never supplies acoustic Sd."""
import csv, io, json, math, os, re, sys
from importlib import import_module
import xml.etree.ElementTree as ET
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser import local_app, params, download, reopen


def near(a,b,tol=1e-7):
    assert abs(a-b)<tol,(a,b)


def tick(page):
    page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")


def opening(page,doc,ok=True):
    page.keyboard.press("Escape")
    page.click('[data-menu="0"]')
    with page.expect_file_chooser() as job:
        page.click('#menu20 [data-do="open"]')
    job.value.set_files(dict(name='test.json',mimeType='application/json',buffer=json.dumps(doc).encode()))
    if ok:
        expect(page.locator("#toast")).to_contain_text('Проект открыт')
    tick(page)


def csv_rows(page):
    raw=download(page,'csv')
    return list(csv.reader(io.StringIO(raw.decode('utf-8-sig')),delimiter=';'))


def same(rows,expected):
    assert len(rows)==len(expected) and len(rows)>=513,(len(rows),len(expected))
    for a,b in zip(rows,expected):
        assert a==b,(a,b)


def finish(page,pdf=False,expect_face='front'):
    click=page.click
    click('#go20_finish')
    click('button[data-do="draw"]:visible')
    tick(page)
    assert not page.locator('.cuts20warn').count(),page.locator('.cuts20warn').all_inner_texts()
    assert page.locator('#sheets22 [data-frame-panel]').count(),page.locator('#sheets22').all_inner_texts()[:1]
    click('button[data-do="svg"]:visible')
    with page.expect_download() as job:
        click('#d21choices [data-kind="svg"]')
    raw=job.value.path().read_bytes()
    root=ET.fromstring(raw)
    panels=[n for n in root.iter() if n.attrib.get('data-frame-panel')==expect_face]
    assert len(panels)==1,len(panels)
    marks=[n for n in panels[0].iter() if 'data-drill29' in n.attrib]
    stock=[n for n in root.iter() if n.attrib.get('data-frame-stock')==expect_face or n.attrib.get('data-elbow-stock')==expect_face and any('data-drill29' in a.attrib for a in n.iter())]
    assert len(stock)==1,(expect_face,len(stock))
    drills=[n for n in stock[0].iter() if 'data-drill29' in n.attrib]
    assert len(marks)==len(drills) and len(drills)>0
    print('SVG',expect_face,len(drills),'bolts',stock[0].attrib['transform'],flush=True)
    if pdf:
        click('button[data-do="svg"]:visible')
        with page.expect_download(timeout=90000) as job:
            click('#d21choices [data-kind="pdf"]')
        data=job.value.path().read_bytes()
        assert data.startswith(b'%PDF-') and b'%%EOF' in data[-100:]
        print('PDF',len(data),'bytes',flush=True)
    return stock[0],raw


def demonstration(project,kind='elliptical'):
    q=project['params']
    q.update(name='IRIS Test',project='IRIS '+kind,source='IRIS',
             w=510,h=390,d=410,t=18,diam=275,depth=142,driverDepth=142,cut=230,flange=6,
             x=212,y=195,vent=False,slot=False,free=False,horn=False,fold="",floor=False,
             walls=[],boards=[],bend=False,rib=False,stiffeners=[],disp=2.5,brace=0,
             fs=36,qes=.46,qms=5,vas=38,re=3.4,le=.55,sd=260,xmax=13,pe=300,
             volts=1,rs=0,hp=0,lp=0,speed=343,fill='none',dist=1,angle=0,
             isobaric='single',twin21=None,isoGap=40,px=441,py=210,pd=70,pl=174)
    return project


def body(page,out=None):
    page.set_default_timeout(20000)
    page.on('pageerror',lambda e:print(str(e.stack)[:350],flush=True))
    click=page.click
    loc=page.locator
    def snap(name,selector):
        tick(page)
        if out:loc(selector).screenshot(path=out/(name+'.png'))
    def save(name,raw,ext='.json'):
        if out:(out/(name+ext)).write_bytes(raw)
    def field(k,v):
        loc('#fr_'+k).fill(str(v))
    click('#iwProject')
    click('#iwClose')
    doc=demonstration(json.loads(download(page)))
    opening(page,doc)
    reference=csv_rows(page)
    assert not params(download(page)).get('contour29')
    click('#go20_speaker')
    click('#d21Frame')
    click('#fr_oval')
    for key,w,h in (('frame',320,218),('cone',266,176),('cut',282,186)):
        field(key+'W',w)
        field(key+'H',h)
    field('angle','17,5')
    field('dia',5)
    field('count',8)
    loc('#fr_mode').select_option('ellipse')
    field('pitchX',302)
    field('pitchY',201)
    click('#frMotor29 summary')
    field('d',119)
    field('e',45)
    assert loc('#fr_apply').is_enabled(),loc('#frStatus29').inner_text()
    snap("mechanical-editor","#shapeDriver29")
    with page.expect_download() as job:
        click('#fr_svg')
    template=job.value.path().read_bytes()
    svg=ET.fromstring(template)
    assert svg.attrib['width'].endswith('mm') and svg.attrib['height'].endswith('mm')
    near(float(svg.attrib['width'][:-2]),float(svg.attrib['viewBox'].split()[2]))
    assert b'rotate(17.5)' in template and b'h100' in template
    bores=[n for n in svg.iter() if n.attrib.get('data-driver29')=='cut']
    assert len(bores)==1 and 'A141 93' in bores[0].attrib['d']
    save('oval-template',template,'.svg')
    click('#fr_apply')
    snap('oval-driver','#driverScene21')
    data=download(page)
    save('oval',data)
    q=params(data)
    assert q['sd']==260 and q['contour29']['angle']==17.5 and q['contour29']['frame']['w']==320
    near(q['disp'],2.5)
    near(q['refVolume'],2.5+math.pi*141*93*18/1e6)
    same(csv_rows(page),reference)
    print('Same sealed LF response, phase, excursion, impedance, losses and SPL · oval',flush=True)
    reopen(page,data,loc('#keyNow').inner_text())
    click('#go20_box')
    snap('oval-cabinet','#stage')
    stock,raw=finish(page,True)
    save('oval-assembly',raw,'.svg')
    nodes=[n for n in stock.iter() if n.attrib.get('data-driver29')=='mount']
    assert len(nodes)==1 and 'translate(212 195) rotate(17.5)' in nodes[0].attrib['transform']
    hole=next(n for n in nodes[0] if n.attrib.get('data-drill29')=='1')
    assert hole.attrib['cx']=='151' and hole.attrib['cy']=='0' and hole.attrib['r']=='2.5'
    click('#go20_speaker')
    click('#d21Frame')
    click('#fr_square')
    loc('#fr_ref').select_option('installed')
    field('disp',2.5)
    field('angle',12)
    assert loc('#fr_apply').is_enabled(),loc('#frStatus29').inner_text()
    click('#fr_apply')
    snap('square-driver','#driverScene21')
    square=download(page)
    save("square",square)
    b=params(square)
    c=b['contour29']
    assert c['frame']['kind']=='square' and c['frame']['w']==c['frame']['h']
    assert c['cut']['r']!=c['frame']['r']
    cut=c['cut']
    area=cut['w']**2-(4-math.pi)*cut['r']**2
    near(b['refVolume'],2.5+18*area/1e6)
    same(csv_rows(page),reference)
    print('Same sealed LF response, phase, excursion, impedance, losses and SPL · square',flush=True)
    click('#go20_box')
    snap('square-cabinet','#stage')
    stock,raw=finish(page)
    assert any('A'+str(cut['r'])+' ' in n.attrib.get('d','') for n in stock.iter())
    return doc,data,square


def mechanics(page,setups,out=None):
    doc,oval,square=setups
    loc=page.locator
    click=page.click
    def of(data,**kw):
        item=json.loads(data)
        item['params'].update(kw)
        return item
    def save(name,data):
        if out:(out/(name+'.json')).write_bytes(data)
    def box():
        click('#go20_box')
        tick(page)
    def detail(q):
        opening(page,q)
        box()
    def shape():
        click('#go20_speaker')
        click('#d21Frame')
    def field(k,v):
        loc('#fr_'+k).fill(str(v))
    # Same actual T/S, drive, physical position, and displaced volume.
    detail({**doc,'params':{**doc['params'],'vent':True}})
    fi=csv_rows(page)
    for name,data in (('oval',oval),('square',square)):
        detail(of(data,vent=True))
        same(csv_rows(page),fi)
        save('vented-'+name,download(page))
    print('Unchanged vented response with equal Sd, T/S and net Vb · oval and square',flush=True)
    detail(of(oval))
    shape()
    loc('#fr_mode').select_option('manual')
    field('points','151 0\n-151 0\n0 -101\n0 101')
    field('angle',-32)
    assert loc('#fr_apply').is_enabled(),loc('#frStatus29').inner_text()
    click('#fr_apply')
    manual=download(page)
    assert params(manual)['contour29']['bolts']['count']==4
    click('#back22')
    assert params(download(page))==params(oval)
    click('#next22')
    assert params(download(page))==params(manual)
    reopen(page,manual,loc('#keyNow').inner_text())
    click('#go20_speaker')
    click('#s9_size')
    for mount in ['flush','rear','front']:
        page.select_option('#mount',mount)
        alt=params(download(page))
        contour=alt['contour29']
        ref=2.5+math.pi*141*93*18/1e6
        want=ref+(math.pi*160*109*6 if mount=='rear' else -math.pi*141*93*(12 if mount=='flush' else 18))/1e6
        near(alt['disp'],want)
        near(alt['depth'],142+{'rear':24,'flush':6,'front':0}[mount])
        assert contour==params(manual)['contour29'] and alt['sd']==260
    print('Manual hole coordinates, undo/redo, JSON, mount changes and motor projection OK',flush=True)
    for k,v in [('angle',1000),('frame',dict(kind='square',w=210,h=120,r=0)),('bolts',dict(mode='manual',count=1,points=[[0,0]],dia=5,x=200,y=100,start=0))]:
        item=of(oval)
        item['params']['contour29'][k]=v
        old=params(download(page))
        opening(page,item,False)
        assert params(download(page))==old
    detail(of(oval))
    for face in ('right','left','top','bottom','back','front'):
        page.select_option('#driverWall29',face)
        tick(page)
        d=params(download(page))
        assert d['driverWall29']==face,(face,d.get('driverWall29'),loc('#toast').inner_text())
        stock,raw=finish(page,False,face)
        g=next(n for n in stock.iter() if n.attrib.get('data-driver29')=='mount')
        dx=18 if face in ('right','left') else 0
        dy=0 if face in ('front','back') else 18
        xy=re.match(r'translate\(([^ ]+) ([^)]+)\)',g.attrib['transform'])
        near(float(xy[1]),d['x']-dx)
        near(float(xy[2]),d['y']-dy)
        box()
    # A main flange, a round port, and an ellipse on another board.
    # Check local U/V including wall-thickness offsets, even when rotated.
    for face,u,v in [('back',224,203),('right',206,185),('bottom',224,185)]:
        detail(of(oval,vent=True,w=615,h=455,x=224,y=215,px=475,py=136,
                  ports20=[dict(pd=70,ph29=44,pl=110,px=224,py=203,portWall26=face,tubeId28=2)]))
        d=params(download(page))
        assert d['ports20'][0]['portWall26']==face
        import_module('oval-port').check(page,d)
        main,svg=finish(page)
        root=ET.fromstring(svg)
        assert sum('data-tube-cut28' in n.attrib for n in root.iter())==2
        assert sum('data-pipe-stock29' in n.attrib for n in root.iter())==2
        secondary,=[n for n in root.iter() if n.attrib.get('data-bore-stock29')==face]
        for group,target in [(main,(475,136,38,38)),(secondary,(u,v,38,25))]:
            hole,=[n for n in group.iter() if 'data-pipe-stock29' in n.attrib]
            assert tuple(float(hole.attrib[k]) for k in ('cx','cy','rx','ry'))==target,(face,hole.attrib)
        box()
    print('Mixed tube volumes, tuning and front/back/right/bottom stock OK',flush=True)
    # The cabinet must reject invalid drilling, even if the chart is valid.
    for item in (of(oval,x=79),of(oval,vent=True,px=310,py=203),
                 of(oval,stiffeners=[dict(face='front',x1=100,y1=180,x2=290,y2=180,h=30,b=18)])):
        detail(item)
        click('#go20_finish')
        click('button[data-do="draw"]:visible')
        tick(page)
        expect(loc('#map20 .cuts20warn').first).to_be_attached()
        assert not loc('#map20 table').count()
        box()
    print('Six mounting panels, stock offsets, invalid centre/port/brace and malformed projects OK',flush=True)
    detail(of(oval))
    click('#iso29')
    expect(loc('#isoPanel29')).to_be_visible()
    page.select_option('#isoLayout29','back')
    air=math.pi*141*93*(2*142+40)/1e6-2*params(oval)['refVolume']
    expect(loc('#isoFacts29')).to_contain_text(f'{air:.3f}'.replace('.',','))
    save('oval-pair',download(page))
    if out:loc('#stage').screenshot(path=out/'oval-pair.png')
    for kind in ('bp422','bp622'):
        detail(of(oval))
        click('#'+kind)
        tick(page)
        expect(loc('#keyNow')).to_contain_text('БП-')
        save(kind,download(page))
        if out:loc('#stage').screenshot(path=out/(kind+'.png'))
        finish(page,False,'bp')
    print('Oval pair chamber and two bandpass divider sheets OK',flush=True)
    detail(of(oval))
    page.set_viewport_size(dict(width=393,height=852))
    click('#irisLang29')
    shape()
    expect(loc('#frameTitle29')).to_have_text('Driver shape')
    assert loc('#shapeDriver29').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    assert loc('.frBody29').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    loc('#fr_mode').select_option('manual')
    field('points','0 0')
    expect(loc('#fr_apply')).to_be_disabled()
    expect(loc('#fr_svg')).to_be_disabled()
    field('points','151 0\n-151 0')
    expect(loc('#fr_apply')).to_be_enabled()
    click('#fr_apply')
    assert params(download(page))['contour29']['bolts']['points']==[[151,0],[-151,0]]
    click('#d21Frame')
    click('#fr_round')
    assert 'contour29' not in params(download(page))
    click('#back22')
    assert params(download(page))['contour29']['angle']==17.5
    click('#irisLang29')
    expect(loc('#irisLang29')).to_contain_text('EN')
    page.set_viewport_size(dict(width=1500,height=980))
    tick(page)
    print('393px English, invalid drills, recovery and legacy round export OK',flush=True)




def other_views(page,oval,square,out=None):
    click,loc=page.click,page.locator
    for k,raw in (('passive25',oval),('elbow',square),('qw',square),('bh',oval),('horn',square)):
        doc=json.loads(raw)
        if k=='elbow':doc['params']['vent']=True
        opening(page,doc)
        click('#go20_box')
        if k=='elbow':
            page.get_by_role('button',name='Порт',exact=True).first.click()
        click('#'+k)
        tick(page)
        data=download(page)
        q=params(data)
        assert q.get('contour29')==params(raw)['contour29']
        assert {'passive25':q.get('activePR25'),'elbow':q.get('bend') and q.get('slot'),
                'qw':q.get('fold')=='qw','bh':q.get('fold')=='bh','horn':q.get('horn')}[k],k
        if out:
            name=k+'-'+('oval' if raw==oval else 'square')
            (out/(name+'.json')).write_bytes(data)
            loc('#stage').screenshot(path=out/(name+'.png'))
        stock,svg=finish(page)
        assert len([n for n in stock.iter() if 'data-drill29' in n.attrib])==8
        assert b'NaN' not in svg
        if k=='passive25':
            root=ET.fromstring(svg)
            rad=q['pr25']
            assert sum('data-radiator-stock29' in n.attrib for n in root.iter())==len(rad['spots'])
            for i,spot in enumerate(rad['spots'],1):
                face=spot['face']
                group,=[n for n in root.iter() if n.attrib.get('data-bore-stock29',n.attrib.get('data-frame-stock'))==face]
                mark,=[n for n in group.iter() if n.attrib.get('data-radiator-stock29')==str(i)]
                dx=q['t'] if face in ('left','right') else 0
                dy=0 if face in ('front','back') else q['t']
                for key,target in [('cx',spot['u']-dx),('cy',spot['v']-dy),('r',rad['cut']/2)]:
                    near(float(mark.attrib[key]),target)
        print('Verified mechanical sheet and stock',k,flush=True)


def inclined(page,oval,square,out=None):
    click=page.click
    loc=page.locator
    for name,raw in [('oval',oval),('square',square)]:
        opening(page,json.loads(raw))
        click('#go20_box')
        click('#nosov26')
        tick(page)
        expect(loc('#o27_conflict')).to_be_hidden()
        expect(loc('#o27_plot svg')).to_be_visible()
        data=download(page)
        q=params(data)
        if out:
            (out/(name+'-ortho.json')).write_bytes(data)
            loc('#orthoScene27').screenshot(path=out/(name+'-ortho.png'))
        a=q['nosov26']
        shape=q['contour29']
        assert shape==params(raw)['contour29']
        B=a['w']-2*a['t']
        phi=math.radians(shape['angle'])
        c,s=math.cos(phi),math.sin(phi)
        v=shape['frame']
        # Compare the projection of the actual flange with the panel,
        # independently of the app's fit helper.
        if name=='oval':
            width,height=math.hypot(v['w']*c,v['h']*s),math.hypot(v['w']*s,v['h']*c)
        else:
            width=height=(v['w']-2*v['r'])*(c+s)+2*v['r']
        assert width<=B and min(a['h'],a['c']-a['h'])>=height/2,(a,width,height)
        click('#go20_finish')
        click('[data-o=finish]')
        expect(loc('#c27 [data-drill29]')).to_have_count(24)
        expect(loc('#c27 [data-ortho-panel29]')).to_have_count(1)
        expect(loc('#c27 svg').nth(2)).to_contain_text('Вырез и крепёж')
        with page.expect_download() as pending:
            click('[data-c27="csv"]')
        rows=[r.replace(",",".").split(";") for r in pending.value.path().read_text(encoding="utf-8-sig").splitlines()]
        assert len(rows)==8 and all(len(row)==28 for row in rows)
        r=next(r for r in rows if r[0]=='7')
        assert r[23]==shape['cut']['kind']
        assert [float(r[i]) for i in [19,22,24,25,26]]==[shape['cut'][k] for k in ['w','h','r']]+[shape['angle'],shape['bolts']['dia']]
        holes=[list(map(float,pt.split())) for pt in r[27].split(' | ')]
        assert len(holes)==8
        if name=='oval':
            for i,(x,y) in enumerate(holes):
                l=math.tau*i/8
                u,v=151*math.cos(l),100.5*math.sin(l)
                near(x,B/2+u*c-v*s,6e-6)
                near(y,a['c']-a['h']+u*s+v*c,6e-6)
        pose=loc('#c27 [data-ortho-panel29]').evaluate("""p=>{
            const mat=p.getCTM(),m=p.ownerSVGElement.getCTM().inverse().multiply(mat)
            return [...p.querySelectorAll('[data-drill29]')].map(c=>{
                const u=new DOMPoint(+c.getAttribute('cx'),+c.getAttribute('cy')).matrixTransform(p.ownerSVGElement.getCTM().inverse().multiply(c.getCTM()))
                return [u.x-m.e,u.y-m.f]
            })
        }""")
        k=min(940/float(r[12]),528/float(r[13]))
        for (u,v),(x,y) in zip(pose,holes):
            X,Y=(-x,-y) if int(r[9]) else (-y,x)
            near(u/k,X,.002)
            near(v/k,Y,.002)
        with page.expect_download() as pending:
            click('[data-c27="pdf"]')
        pdf=pending.value.path().read_bytes()
        assert pdf.startswith(b"%PDF-") and b"%%EOF" in pdf[-100:]
        page.keyboard.press("Escape")
        click('#go20_box')
        page.fill('#o27_w',str(math.floor(width)+2*a['t']-1))
        loc('#o27_w').blur()
        tick(page)
        expect(loc('#o27_conflict')).to_be_visible()
        expect(loc('#finish27')).to_be_disabled()
        click('#o27_fix')
        expect(loc('#o27_conflict')).to_be_hidden()
        expect(loc('#finish27')).to_be_enabled()
        click('#go20_speaker')
        click('[data-o="shape"]')
        near(float(loc('#fr_angle').input_value().replace(',','.')),shape['angle'])
        loc('#fr_angle').fill('90')
        click('#fr_apply')
        assert params(download(page))['contour29']['angle']==90
        click('#back22')
        assert params(download(page))['contour29']==shape
        print(name,'ORTHO inclined flange, support, bevel, PDF, stock, CSV, clearance, editor, undo OK',flush=True)



def profile_matrix(page,oval,square,out,full=False):
    click,loc=page.click,page.locator
    page.set_default_timeout(70000)
    def choose():
        click('#go20_box')
        page.get_by_role("button", name="Выбор формы и импорт STL / STEP", exact=True).click()
    problems=[]
    for name,data in [('oval',oval),('square',square)]:
        doc=json.loads(data)
        doc['params']['vent']=True
        opening(page,doc)
        base=params(download(page))
        choose()
        kinds=loc('#sokind option').evaluate_all("aa=>aa.map(x=>x.value).filter(x=>x!=='cad')")
        page.keyboard.press("Escape")
        assert len(set(kinds))==len(kinds)==34
        # The full 68-case sweep is selectable for release checks.
        for k in (kinds if full else ['wedge','tower','taper','tetra','sphere']):
            choose()
            loc('#sokind').select_option(k)
            if loc('#sofitSize').is_visible():click('#sofitSize')
            if loc("#soapply29").is_disabled():
                print(name,k,"REJECT",loc('#soresult').inner_text()[-196:],flush=True)
                problems.append([name,k,"apply"])
                page.keyboard.press("Escape")
                continue
            expected=loc("#soresult").inner_text().splitlines()[-1]
            click('#soapply29')
            tick(page)
            if loc('#sokind').is_visible():
                print(name,k,'BLOCK',loc('#soresult').inner_text()[-196:],flush=True)
                problems.append([name,k,"blocked"])
                page.keyboard.press("Escape")
                continue
            project=download(page)
            q=params(project)
            assert q['contour29']==base['contour29']
            assert all(q[key]==base[key] for key in 'fs qes qms re vas sd pd pl t disp depth'.split()),k
            actual=loc("#keyNow").inner_text()
            net,fb=map(lambda x:float(x.replace(",",".")),re.search(r"→ ([\d,\.]+) л нетто · Fb ([\d,\.]+)",expected).groups())
            a,b=map(lambda x:float(x.replace(",",".")),re.search(r"([\d,\.]+) л · ([\d,\.]+) Гц",actual).groups())
            assert abs(net-a)<.06 and abs(fb-b)<.06,(name,k,expected,actual)
            if k not in ['cube','square','box']:
                assert q['shape29']['kind']==k
                r=page.evaluate("""q=>{
                    const a=irisShape29,f=a.fit(q),why=a.cuttingError(q),m=simulate({...q,source13:true,sourceHz13:55});
                    try {
                      return [f,why,m.gross,m.net,m.fb,why?0:a.sheet(q).split("data-drill29").length-1,a.calc(q).L]
                    }catch(e){return [f,String(e),m.gross,m.net,m.fb,0,a.calc(q).L]}
                }""",q)
                if r[0] or r[1] or r[5]<8:problems.append([name,k,r[:2],r[5]])
                near(r[2],r[6],5e-4)
                near(r[3],r[2]-q['disp']-math.pi*(q['pd']+6)**2*(q['pl']-q['t'])/4e6,5e-4)
                print(name,k,round(a,2),round(b,2),'drills',r[5],r[0],r[1], flush=True)
                if k in ('tower','taper','tetra'):
                    # Check cabinet bounds, outlet area and position with
                    # the panel's own assembly coordinates. Shallow auto
                    # fits previously left 0.025 mm at one edge.
                    clear,reference,active,count,offset=page.evaluate("""q=>{
                       const a=irisShape29,g=portGeometry(q),z=a.segmentPlan(q),p=a.mount(q).point(q.x,q.y);
                       const f=z.parts.find(f=>f.holes.some(h=>h.shape)),h=f.holes.find(h=>h.shape);
                       const d=p.map((v,i)=>v-q.t-f.origin[i]-h.x*f.u[i]-h.y*f.v[i]);
                       return [g.topGap,g.gap13.reference,g.gap13.active,z.parts.length,Math.hypot(...d)]
                    }""",q)
                    assert count=={'tower':5,'taper':6,'tetra':4}[k]
                    near(offset,0,1e-5)
                    near(reference,q['pd']/4,1e-6)
                    assert clear>=reference and not active,(name,k,clear,reference)
                    if out:(out/(k+'-'+name+'.json')).write_bytes(project)
                    if k=='tetra':
                        click('#go20_finish')
                        click('button[data-do="draw"]:visible')
                        tick(page)
                        expect(loc('#segCount29')).to_have_count(0)
                        expect(loc('#segInfo29')).to_contain_text("Деталей 4")
                        expect(loc('#sheets22 [data-frame-panel=profile] [data-drill29]')).to_have_count(8)
                        with page.expect_download() as job:
                            click('#segCsv29')
                        raw=job.value.path().read_text(encoding='utf-8-sig')
                        assert 'drill D 5 XY' in raw and q['contour29']['cut']['kind'] in raw
                        with page.expect_download() as job:
                            click('#segSvg29')
                        xml=ET.fromstring(job.value.path().read_bytes())
                        assert xml.get('width').endswith('mm')
                        assert sum(1 for n in xml.iter() if n.get('data-drill29'))==8
                        page.keyboard.press('Escape')
            else:
                print(name,k,round(a,2),round(b,2),'basic',flush=True)
            if q!=base:
                click('#back22')
                tick(page)
                assert params(download(page))==base,(name,k)
    assert not problems,problems
    print('Profile matrix OK', '68 cases' if full else '10 cases',flush=True)

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        args=[x for x in sys.argv[1:] if x!='--all-shapes']
        path=Path(args[0] if args else 'dist')
        out=Path(args[1]) if len(args)>1 else None
        if out:out.mkdir(exist_ok=True,parents=True)
        with local_app(browser,path) as page:
            setups=body(page,out)
            mechanics(page,setups,out)
            other_views(page,*setups[1:],out)
            inclined(page,*setups[1:],out)
            profile_matrix(page,*setups[1:],out,full='--all-shapes' in sys.argv)
        browser.close()
