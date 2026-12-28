"""Independent head positions, mounted apertures and drilling in a shared volume."""
import json
import os
import math
import sys
import xml.etree.ElementTree as ET
from importlib import import_module
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser import local_app,params,download,reopen
from elbow import watch
bank=import_module("driver-bank")
shape=import_module("driver-shape")
tick,opening=shape.tick,shape.opening


def head_data(q):
    twin=q['twin21']
    return [(v.get('driverWall29','front'),v['x'],v['y']) for v in [q,twin,*twin.get('more',[])]]


def save(page,kind):
    page.click('button[data-do="svg"]:visible')
    with page.expect_download(timeout=90000) as f:
        page.click(f'#d21choices [data-kind="{kind}"]')
    return f.value.path().read_bytes()


def stock(page,q,pdf=False):
    page.click('#go20_finish')
    page.click('button[data-do="draw"]:visible')
    tick(page)
    doc=ET.fromstring(save(page,'svg'))
    names=dict(front='Фасад',back='Задняя стенка',top='Крышка',bottom='Дно',left='Левая стенка',right='Правая стенка')
    assert 'Центры на фасаде' not in ''.join(doc.itertext())
    centres=page.locator('#d21list h3',has_text='Центры динамиков на заготовках').locator('xpath=following-sibling::table[1]')
    lines=centres.evaluate('t=>[...t.rows].slice(1).map(r=>[...r.cells].map(c=>c.textContent))')
    assert len(lines)==len(head_data(q)),lines
    for i,(face,x,y) in enumerate(head_data(q),1):
        a,b=q['t']*int(face in ('left','right')),q['t']*int(face not in ('front','back'))
        panel=doc.find(f'.//*[@data-frame-stock="{face}"]')
        assert panel is not None,face
        circle=panel.find(f'.//*[@data-head-stock29="{i}"]')
        assert circle is not None,(face,i)
        assert abs(float(circle.get('cx'))-x+a)<1e-5
        assert abs(float(circle.get('cy'))-y+b)<1e-5
        row=lines[i-1]
        assert row[:2]==[str(i),names[face]],(face,row)
        for label,local in zip(row[2:],[x-a,y-b]):
            assert abs(float(label.replace(',','.'))-local)<.0050001,(label,local)
            assert label in ''.join(doc.itertext()),label
        assert abs(float(circle.get('r'))-q['cut']/2)<1e-5
    assert len(doc.findall('.//*[@data-head-stock29]'))==len(head_data(q))
    if pdf:
        raw=save(page,'pdf')
        assert raw.startswith(b'%PDF-') and b'%%EOF' in raw[-100:]
    page.click('#go20_box')


def move(page,c,start,end):
    c.scroll_into_view_if_needed()
    a,b=c.evaluate("""(c,args)=>{
     const view=c.testProjection,b=c.getBoundingClientRect();
     return args.map(v=>view.project(...v).map((u,i)=>u+(i?b.top:b.left)))
    }""",[start,end])
    page.mouse.move(*a)
    page.mouse.down()
    page.mouse.move(*b,steps=14)
    page.mouse.up()
    tick(page)


def occlusion(page,c):
    data=shape.demonstration(json.loads(download(page)))
    d=data["params"]
    d.update(w=774.9,h=324,d=457.1,t=18,slot=False,pd=121,pl=416,px=289,py=165,vent=True,
             driverWall29="front",x=157,y=162,diam=275,cut=230,depth=142,driverDepth=142,
             twin21=dict(x=618,y=162,wire="parallel"))
    watch(c)
    page.set_viewport_size(dict(width=1500,height=980))
    samples=[]
    for f in ('right','left'):
        d['portWall26']=f
        opening(page,data)
        page.click('#go20_box')
        if page.locator('#xray').get_attribute('aria-pressed')!='true':
            page.get_by_role('button',name='Разрез',exact=True).first.click()
        expect(page.locator('#xray')).to_have_attribute('aria-pressed','true')
        page.locator('#front').evaluate('e=>e.click()')
        page.mouse.move(7,7)
        tick(page)
        samples.append(c.evaluate("""c=>{
         const d=c.testProjection, [x,y]=d.project(618,162,-6),k=c.width/c.clientWidth,
           r=Math.floor(80*d.scale*k);
         return [r,Array.from(c.getContext('2d').getImageData(Math.round(x*k)-r,Math.round(y*k)-r,2*r,2*r).data)]
        }"""))
    assert samples[0][0]>15 and samples[0][0]==samples[1][0]
    changes=sum(abs(a-b)>4 for a,b in zip(samples[0][1],samples[1][1],strict=True))
    assert changes<8,changes
    print('Side port behind the baffle, changed cone channels',changes,flush=True)


def roof_resize(page):
    """Keep sub-mm Z offsets across a live resize, removal and re-addition."""
    page.set_viewport_size(dict(width=1920,height=994))
    page.click('#iwProject')
    page.click('#iwClose')
    c=page.locator('#model3d')
    watch(c)
    data=shape.demonstration(json.loads(download(page)))
    data['params'].update(w=819,h=464,d=382,t=18,vent=True,slot=False,
        x=145,y=191,driverWall29='top',diam=254,cut=234,depth=151,driverDepth=151,
        twin21=dict(x=402.1,y=187.5,driverWall29='top',wire='parallel',
                    more=[dict(x=664.9,y=194.8,driverWall29='top')]),
        px=191,py=302,portWall26='right',pd=188,pl=624)
    opening(page,data)
    page.click('#go20_box')
    if page.locator('#xray').get_attribute('aria-pressed')!='true':
        page.click('#xray')
    expect(page.locator('#magnet')).to_have_attribute('aria-pressed','true')
    page.locator('#front').evaluate('e=>e.click()')
    tick(page)
    # Turn to the right side from the front using the actual orbit gesture.
    r=c.bounding_box()
    x,y=r['x']+r['width']-97,r['y']+r['height']*.51
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x-math.pi/.018,y+.32/.0075,steps=6)
    page.mouse.up()
    tick(page)
    original=params(download(page))
    # The far edge is clear of the port label and the driver hit zones.
    a,b=c.evaluate("""c=>{
        const d=c.testProjection,r=c.getBoundingClientRect();
        return [382,354].map(z=>{
            const [x,y]=d.project(409.5,122.96,z);
            return [r.left+x*r.width/d.width,r.top+y*r.height/d.height]
        })
    }""")
    page.mouse.move(*a)
    tick(page)
    assert 'resize' in c.evaluate('c=>c.style.cursor')
    page.mouse.down()
    page.mouse.move(*b,steps=6)
    tick(page)
    page.mouse.up()
    tick(page)
    out=download(page)
    q=params(out)
    assert abs(q['d']-354)<=2,q['d']  # integer CSS pixels at low zoom
    z=q['d']/2
    assert head_data(q)==[('top',145,z),('top',402.1,z-3.5),('top',664.9,z+3.8)],head_data(q)
    assert q['px']==z and q['py']==302
    page.click('#back22')
    assert params(download(page))==original
    page.click('#next22')
    assert params(download(page))==q
    opening(page,json.loads(out))
    assert params(download(page))==q
    page.click('#go20_box')
    page.click('[data-remove-head="2"]')
    expect(page.locator('#driverCount29')).to_have_value('2')
    assert head_data(params(download(page)))==head_data(q)[:2]
    page.click('[data-do="twin"]:visible')
    expect(page.locator('#driverCount29')).to_have_value('3')
    added=params(download(page))
    assert head_data(added)==head_data(q)[:2]+[('top',684,z)]
    depth=page.locator('#editor input[data-k="d"]')
    for size in (400,353,370):
        depth.fill(str(size))
        tick(page)
    depth.press('Tab')
    result=params(download(page))
    assert head_data(result)==[('top',145,185),('top',402.1,181.5),('top',684,185)]
    assert result['px']==185 and result['d']==370
    depth.fill('248')
    depth.press('Tab')
    assert params(download(page))==result
    stock(page,result)
    print('Roof bank, depth drag, undo/redo, load, remove/add, typed sizes, blocked edge and SVG OK',flush=True)


def test(page):
    page.set_default_timeout(12000)
    page.on('pageerror',lambda e: print(e.stack[:440],flush=True))
    page.click('#iwProject')
    page.click('#iwClose')
    c=page.locator('#model3d')
    watch(c)
    data=shape.demonstration(json.loads(download(page)))
    d=data['params']
    d.update(name='IRIS test',project='Two walls',w=720,h=500,d=540,
             x=190,y=248,diam=174,sd=127,depth=88,driverDepth=88,cut=148,disp=1.2,
             px=360,py=300,pd=72,pl=183,vent=True,twin21=dict(x=530,y=250,wire='parallel'))
    opening(page,data)
    page.click('#go20_box')
    page.click('#resetCam')
    tick(page)
    before=params(download(page))
    move(page,c,[190,248,0],[190,0,254])
    after=params(download(page))
    assert head_data(after)[0][0]=='top',head_data(after)
    assert head_data(after)[1:]==head_data(before)[1:]
    move(page,c,[530,250,0],[720,249,230])
    pair=download(page)
    q=params(pair)
    assert json.loads(pair)['schemaVersion']==3
    assert head_data(q)[0]==head_data(after)[0],head_data(q)
    assert head_data(q)[1][0]=='right',head_data(q)
    assert abs(q['twin21']['x']-230)<2
    print('Dragged the first driver to the top, second to the side',head_data(q),flush=True)
    page.keyboard.press('Control+z')
    tick(page)
    assert params(download(page))==after
    page.keyboard.press('Control+Shift+z')
    tick(page)
    assert params(download(page))==q
    reopen(page,pair,page.locator('#keyNow').inner_text())
    page.reload()
    page.click('#go20_box')
    assert params(download(page))==q
    stock(page,q,True)
    page.click('[data-remove-head="0"]')
    promoted=params(download(page))
    assert promoted['driverWall29']=='right' and promoted['x']==q['twin21']['x']
    assert 'twin21' not in promoted
    page.click('[data-do="twin"]:visible')
    expect(page.locator('#driverCount29')).to_have_value('2')
    assert all(f=='right' for f,x,y in head_data(params(download(page))))
    print('Round trip, drill sheet, PDF, undo and promotion, add to side OK',flush=True)
    for vent in (False,True):
        d.update(driverWall29='top',x=360,y=256,twin21=None,vent=vent)
        opening(page,data)
        page.click('#go20_box')
        page.click('[data-do="twin"]:visible')
        expect(page.locator('#driverCount29')).to_have_value('2')
        assert all(f=='top' for f,x,y in head_data(params(download(page))))
        last=None
        for f in ('right','back','bottom','left','front','top'):
            page.select_option('#headWall29_1',f)
            tick(page)
            val=params(download(page))
            heads=head_data(val)
            assert [v[0] for v in heads]==['top',f],heads
            computed=page.evaluate("""q=>{
              const r=simulate(q);
              return [r.net,r.fb||r.fc,r.rows[112].z,r.rows[161].exc,r.rows[211].power]
            }""",val)
            assert all(math.isfinite(z) for z in computed)
            if last:
                assert max(abs(u-v) for u,v in zip(computed,last))<1e-9
            last=computed
            if vent and f in ('back','bottom','top','left','front'):
                stock(page,val)
            if not vent:
                bank.physics(page,val)
        print('Six wall choices and unchanged lumped response, vent =',vent,flush=True)
    page.get_by_role('button',name='Порт',exact=True).first.click()
    for action in ('slot','floor','elbow','sideLeft22','sideRight22','tube'):
        page.click('#'+action)
        tick(page)
        if page.locator('#replaceElbow29').is_visible():
            page.click('#replaceElbow29')
            tick(page)
        elif page.locator('dialog[open]').count():
            page.keyboard.press('Escape')
            tick(page)
        val=params(download(page))
        mode='tube' if not val['slot'] else 'elbow' if val['bend'] else 'floor' if val['floor'] else {'left':'sideLeft22','right':'sideRight22'}.get(val.get('side22'),'slot')
        assert mode==action,(mode,action,page.locator('#toast').inner_text())
        assert [f for f,x,y in head_data(val)]==['top','top']
        assert len(download(page,'csv').splitlines())>=514
        print(action,'and two top-mounted drivers OK',flush=True)
    # Opposite motors would intersect in this shallow box. Never move a head through the other.
    d.update(vent=False,driverWall29='front',d=175,x=360,y=250,twin21=dict(x=560,y=250,wire='series'))
    opening(page,data)
    page.click('#go20_box')
    page.select_option('#headWall29_1','back')
    tick(page)
    keep=params(download(page))
    assert head_data(keep)[1][0]=='back'
    page.click('[data-pick-head="1"]')
    page.fill('#headPos29 input[name="x"]','360')
    page.fill('#headPos29 input[name="y"]','250')
    page.click('#headPos29 button')
    expect(page.locator('#heads29 [role=status]')).to_contain_text('пересекаются')
    assert params(download(page))==keep
    page.set_viewport_size(dict(width=393,height=852))
    page.click('#go20_box')
    assert page.locator('#heads29').evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    print('Opposed basket collision rejected. Mobile controls fit at 393 px',flush=True)
    occlusion(page,c)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
        with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else 'dist')) as pg:
            test(pg)
        with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else 'dist')) as pg:
            roof_resize(pg)
        browser.close()
