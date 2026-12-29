"""Real, local file entry. Drag a driver in 3D, track its opening, inspect the
coupled model and save, undo and restore. Observe worker messages and pixels
without replacing calculations. No private input files needed."""
import argparse,csv,hashlib,io,json,math,re
from pathlib import Path
from importlib import import_module
from playwright.sync_api import sync_playwright,expect
from browser import params,download
ed=import_module('editions-ui')
dw=import_module('driver-walls')
ui=import_module('plates-ui')
tick=ui.tick

OBSERVER="""()=>{
  const post=Worker.prototype.postMessage,seen=new WeakSet();
  window.panelWaves=[];
  Worker.prototype.postMessage=function(msg){
    if(!seen.has(this)){
      seen.add(this);
      this.addEventListener('message',e=>{
        const {type,mesh,metrics,sweep}=e.data||{};
        if(type==='sweep'&&mesh?.plates)
          panelWaves.push({type,plates:mesh.plates.map(b=>({face:b.face,holes:b.holes})),n:sweep.length});
        if(type==='point'&&metrics?.mountFace)panelWaves.push({type,metrics})
      })
    }
    return post.apply(this,arguments)
  }
}"""
PIXEL="""([id,x,y])=>{
    const c=document.getElementById('wall3d'),it=c.log.get(id);
    const {im,T,w,h}=it;
    const [u,v]=[T.a*x+T.c*y+T.e,T.b*x+T.d*y+T.f].map(Math.floor);
    return Array.from(c.getContext('2d').getImageData(u,v,1,1).data)
}"""
def note(p,stem,dest):
    p.mouse.move(3,3)
    tick(p)
    p.screenshot(path=dest/(stem+'.png'))

def start(p,mode):
    p.set_default_timeout(30000)
    p.set_viewport_size(dict(width=1536,height=990))
    p.click('#iwProject')
    p.click('#iwClose')
    p.click('#'+mode)
    p.evaluate(ui.PROBE)
    p.evaluate(OBSERVER)

def view(p,face):
    p.click(f'[data-wall="{face}"]')
    tick(p)
    sample=p.evaluate(ui.SAMPLE,face)
    assert sample['cos']>.999999 and sample['hit']>100,(face,sample)
    return sample

def clear(p):
    p.evaluate("()=>document.getElementById('wall3d').log.clear()")

def low(pixel):
    r,g,b,a=pixel
    return a>240 and b<100 and r<50 and g<60

def drag(p,mode,dest):
    loc=p.locator
    click=p.click
    start(p,mode)
    data=dw.shape.demonstration(json.loads(download(p)))
    d=data['params']
    d.update(project='YT28 single',w=540,h=540,d=540,x=268,y=268,cut=148,diam=174,sd=127,
             depth=98,driverDepth=98,disp=1.2,px=125,py=113,pd=60,pl=205,vent=(mode=='vented'),
             flex13={'quality':0,'driverMass':1.75})
    c=loc('#model3d')
    dw.watch(c)
    dw.opening(p,data)
    click('#go20_box');click('#resetCam');tick(p)
    initial=params(download(p))
    click('#wallsTab')
    x0,y0=(initial[z]-initial['t'] for z in ('x','y'))
    view(p,'front')
    front0=p.evaluate(PIXEL,['front',x0,y0])
    view(p,'right')
    right0=p.evaluate(PIXEL,['right',x0,y0])
    assert low(front0) and not low(right0),(front0,right0)
    click('#modelTab')
    click('#resetCam');tick(p)
    dw.move(p,c,[268,268,0],[540,276,266])
    tick(p)
    raw=download(p)
    q=params(raw)
    assert q.get('driverWall29')=='right',(mode,q.get('driverWall29'))
    (dest/(mode+'-YT28.iris')).write_bytes(raw)
    body=download(p,'csv')
    click('#wallsTab');tick(p)
    expect(loc('#wall3d')).to_be_visible()
    expect(loc('#wallAdd')).to_be_disabled()
    expect(loc('#wallDraw')).to_be_disabled()
    x,y=(q[z]-q['t'] for z in ('x','y'))
    view(p,'front')
    front1=p.evaluate(PIXEL,['front',x0,y0])
    if q['vent']:assert low(p.evaluate(PIXEL,['front',q['px']-q['t'],q['py']-q['t']]))
    view(p,'right')
    right1=p.evaluate(PIXEL,['right',x,y])
    assert not low(front1) and low(right1),(front1,right1)
    assert 'Правая' in loc('#wallFoot').inner_text()
    note(p,mode+'-YT28',dest)
    click('#wallFlex13')
    expect(loc('#fxApp')).to_be_visible()
    p.wait_for_function("()=>!document.querySelector('#fxExport').disabled||document.querySelector('#fxStatus.bad')",timeout=120000)
    assert loc('#fxStatus.good').count(),loc('#fxStatus').inner_text()
    click('#fxTabMass')
    expect(loc('#fxMotion14')).to_contain_text('Правая')
    expect(loc('#fxHardware')).to_contain_text('середины толщины стенки установки')
    waves=p.evaluate('()=>panelWaves')
    msg=next(a for a in reversed(waves) if a['type']=='sweep')
    point=next(a for a in reversed(waves) if a['type']=='point')['metrics']
    holes=[(a['face'],h) for a in msg['plates'] for h in a.get('holes',[]) if h.get('role')=='driver']
    assert len(holes)==1 and holes[0][0]=='right',holes
    assert abs(holes[0][1]['r']-.074)<1e-10
    assert point['mountFace']=='right' and point['plateUm']>0 and point['frameUm']>0,point
    note(p,mode+'-reaction',dest)
    with p.expect_download(timeout=30000) as f:click('#fxExport')
    coupled=f.value.path().read_bytes()
    rows=list(csv.reader(io.StringIO(coupled.decode('utf-8-sig')),delimiter=';'))
    assert len(rows)==msg['n']+1 and 'Рама мкм' in rows[0] and len(rows)>20
    assert all(len(r)==len(rows[0]) and all(math.isfinite(float(v.replace(',','.'))) for v in r) for r in rows[1:])
    (dest/(mode+'-assembly.csv')).write_bytes(coupled)
    p.keyboard.press('Escape')
    click('#modelTab');tick(p)
    assert params(download(p))==q
    assert download(p,'csv')==body
    click('#back22');tick(p)
    assert params(download(p))==initial
    click('#next22');tick(p)
    assert params(download(p))==q
    dw.opening(p,json.loads(raw))
    assert params(download(p))==q
    click('#wallsTab')
    view(p,'right')
    assert low(p.evaluate(PIXEL,['right',x,y]))
    click('#modelTab')
    assert download(p,'csv')==body
    return dict(movedTo='right',xy_mm=[q['x'],q['y']],before=[front0,right0],after=[front1,right1],
       aperture=holes[0],assembly=point,csvPoints=msg['n'],csv=hashlib.sha256(body).hexdigest(),undo=True,redo=True,reopen=True)

def choose(p,key):
    p.get_by_role('button',name='Выбор формы и импорт STL / STEP',exact=True).click()
    p.locator('#sokind').select_option(key)
    if p.locator('#sofitSize').is_visible():p.click('#sofitSize')
    expect(p.locator('#soapply29')).to_be_enabled()
    p.click('#soapply29')
    expect(p.locator('#sokind')).not_to_be_visible()
    tick(p)

def face_result(p,wall):
    txt=p.locator(f'#surfaceList29 [data-panel="{wall}"] span').last.inner_text()
    m=re.fullmatch(r'([\d,.]+) мкм · ([\d,.]+) Гц',txt)
    assert m,txt
    return [float(k.replace(',','.')) for k in m.groups()]

def operate(p,mode,dest):
    click=p.click;loc=p.locator
    start(p,mode)
    choose(p,'wedge')
    saved=download(p)
    inputs=params(saved)
    metric=loc('#keyNow').inner_text()
    click('#wallsTab')
    canvas=loc('#wall3d')
    expect(canvas).to_have_attribute('data-solved','6')
    clear(p);click('#wallOrbit');tick(p)
    expect(canvas).to_have_attribute('data-current','front')
    # Hit-test two physical planes in perspective, not just the button list.
    for face in ['right','top','front','right']:
        pt=p.evaluate(ui.SAMPLE,face)
        assert pt.get('hit',0)>50,pt
        p.mouse.click(*pt['target']);tick(p)
        expect(canvas).to_have_attribute('data-current',face)
        expect(loc(f'[data-panel="{face}"]')).to_have_attribute('aria-pressed','true')
    click('#wallFace');tick(p)
    assert p.evaluate(ui.SAMPLE,'right')['cos']>.999999
    r=canvas.bounding_box()
    x,y=r['x']+r['width']*.5,r['y']+r['height']*.47
    clear(p)
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+120,y+36,steps=10);p.mouse.up();tick(p)
    expect(canvas).to_have_attribute('data-current','right')
    assert p.evaluate(ui.SAMPLE,'right').get('cos',0)<.999
    click('#wallFace');tick(p)
    assert p.evaluate(ui.SAMPLE,'right')['cos']>.999999
    expect(loc('#wallAuto')).to_be_checked()
    loc('#wallAuto').uncheck()
    samples={}
    for pressure in (0,300,600,300):
        loc('#wallPa').fill(str(pressure))
        loc('#wallPa').blur();tick(p)
        amp,hz=face_result(p,'right')
        legend=loc('#wallLegend').inner_text()
        if not pressure:
            assert amp==0 and '0 Па' in legend,(amp,legend)
            assert p.evaluate(ui.SAMPLE,'right')['red']==0
        if pressure==600:
            assert abs(amp-2*samples[300][0])<.025
            assert hz==samples[300][1]
            assert abs(float(legend.split()[-2].replace(',','.'))-2*samples[300][2])<.025
        peak=float(legend.split()[-2].replace(',','.')) if pressure else 0
        samples[pressure]=(amp,hz,peak)
    assert params(download(p))==inputs
    assert loc('#keyNow').inner_text()==metric
    field=loc('#wm_elastic')
    E=float(field.input_value())
    field.fill(str(2*E));field.blur()
    p.wait_for_function("old=>!document.querySelector('[data-panel=right]').textContent.includes(old)",arg=str(hz).replace('.',','))
    tick(p)
    stiff=face_result(p,'right')
    assert abs(stiff[1]/hz-math.sqrt(2))<.002 and stiff[0]<amp,(samples,stiff)
    assert params(download(p))['elastic']==2*E
    click('#back22');tick(p)
    assert params(download(p))==inputs
    assert face_result(p,'right')==[amp,hz]
    click('#next22');tick(p)
    assert face_result(p,'right')==stiff
    click('#back22');tick(p)
    assert face_result(p,'right')==[amp,hz]
    loc('#wallAuto').check()
    click('#irisLang29');tick(p)
    expect(loc('html')).to_have_attribute('lang','en')
    expect(canvas).to_be_visible()
    expect(loc('#surfaceList29')).to_contain_text('Right')
    expect(loc('#projectType20')).to_have_text('Panel stiffness')
    expect(loc('#wallCaution')).to_contain_text('basket reaction')
    expect(loc('#wallFoot')).to_contain_text('µm')
    click('#wallOrbit');tick(p)
    note(p,mode+'-EN',dest)
    text=loc('#surfaceList29').inner_text()
    click('#irisLang29');tick(p)
    click('#flex13');tick(p)
    expect(loc('#fxApp')).not_to_be_visible()
    expect(loc('#toast')).to_contain_text('прямоугольный короб')
    assert not p.evaluate('()=>panelWaves.some(m=>m.type==="sweep")')
    click('#modelTab')
    assert params(download(p))==inputs
    # Reload a real project at a different wall thickness and unchanged
    # internal reference dimensions. Ensure the support map is recomputed.
    thicker=json.loads(saved)
    thicker['params']['t']=inputs['t']+3
    dw.opening(p,thicker)
    q=params(download(p))
    assert q['shape29']['kind']=='wedge' and q['t']==inputs['t']+3
    click('#wallsTab')
    expect(canvas).to_have_attribute('data-solved','6')
    thick=face_result(p,'right')
    assert thick[1]>hz,thick
    click('#modelTab')
    assert params(download(p))==q
    return dict(side=samples,E_GPa=[E,2*E],stiff=stiff,thicker=thick,thickness_mm=q['t'],
          en=text,mouse=True,orbit=True,blockedCoupling=True)

def rib(p,mode,dest):
    start(p,mode)
    click=p.click;loc=p.locator
    initial=params(download(p))
    click('#wallsTab')
    view(p,'back')
    click('#wallAdd');tick(p)
    expect(loc('#wallNumbers')).to_contain_text('1 шт.')
    saved=download(p)
    after=params(saved)
    assert len(after['stiffeners'])==1 and after['stiffeners'][0]['face']=='back'
    plot=loc('[data-wall=back]').inner_text()
    values=loc('[data-wall=back]').evaluate("el=>[...el.children].slice(1,3).map(c=>c.innerText)")
    assert len(set(values))==2 and '—' not in values,values
    before=loc('#wall3d').screenshot()
    click('#wallBare');tick(p)
    expect(loc('#wallBare')).to_have_attribute('aria-pressed','false')
    bare=loc('#wall3d').screenshot()
    assert bare!=before
    click('#wallBare');tick(p)
    expect(loc('#wallBare')).to_have_attribute('aria-pressed','true')
    assert params(download(p))==after
    click('#back22');tick(p)
    assert params(download(p))==initial
    click('#next22');tick(p)
    assert params(download(p))==after
    click('#modelTab')
    dw.opening(p,json.loads(saved))
    click('#wallsTab')
    view(p,'back')
    assert loc('[data-wall=back]').inner_text()==plot
    note(p,mode+'-rib',dest)
    return dict(rib=after['stiffeners'],values=values,undo=True,redo=True,reopen=True)

def twoCuts(p,mode,dest):
    start(p,mode)
    click=p.click;loc=p.locator
    p.get_by_role('button',name='Выбор формы и импорт STL / STEP',exact=True).click()
    loc('#sokind').select_option('wedge')
    for key,x in dict(w=780,h=760,d=850,a=88).items():
        loc('#so'+key).fill(str(x));loc('#so'+key).press('Tab')
    click('#soapply29');tick(p)
    click('#go20_box')
    loc('#shapeHead29').select_option('left')
    expect(loc('#shapeHead29')).to_have_value('left')
    p.get_by_role('button',name='Порт',exact=True).first.click()
    loc('#shapePipe29').select_option('right')
    expect(loc('#shapePipe29')).to_have_value('right')
    tick(p)
    raw=download(p)
    q=params(raw)
    assert q['shape29']['headFacet']=='left' and q['shape29']['portFacet']=='right'
    # Drawing: the end boards cover the end grain. Their blank centres are
    # measured from the outer edges. The supported area starts t mm in.
    READ="""q=>{
      const a=irisShape29, g=a.calc(q), d=a.cutGeometry29(q,g.sec)
      return {V:g.L,warning:a.fit(q),cuts:[...d.faces.values()].flatMap(f=>f.holes.map(h=>({
        id:f.frame.id,xyz:d.point(f.i,h.u,h.v),diam:h.diam})))}
    }"""
    drill=p.evaluate(READ,q)
    assert not drill['warning'] and len(drill['cuts'])==2,drill
    metrics=loc('#keyNow').inner_text()
    text=download(p,'csv')
    click('#wallsTab')
    expect(loc('#wall3d')).to_have_attribute('data-solved','6')
    for face in ['left','right','front','top','bottom','back']:
        button=loc(f'[data-panel="{face}"]')
        bore=next((v for v in drill['cuts'] if v['id']==face),None)
        assert 'Вырезы '+str(int(bool(bore))) in button.get_attribute('title').split(' · ')
        if bore:
            button.click();tick(p)
            assert button.get_attribute('data-status')=='DKT'
            assert p.evaluate(ui.SAMPLE,face)['hit']>150
            x,y,z=bore['xyz']
            u,v=z-q['t'],y-q['t']
            # Both the cutout centre and two points near the free boundary
            # must be in the cut, two points just beyond in the plate.
            for sign in (-1,1):
                for fraction in (0,.38,.62):
                    rgba=p.evaluate(PIXEL,[face,u+sign*fraction*bore['diam'],v])
                    assert low(rgba)==(fraction<.5),(face,sign,fraction,rgba,bore)
            note(p,mode+'-cut-'+face,dest)
    click('#modelTab')
    assert loc('#keyNow').inner_text()==metrics
    assert download(p,'csv')==text
    assert params(download(p))==q
    click('#back22');tick(p)
    click('#wallsTab')
    expect(loc('[data-panel=right]')).to_have_attribute('title',re.compile('Вырезы 0$'))
    expect(loc('[data-panel=front]')).to_have_attribute('title',re.compile('Вырезы 1$'))
    click('#modelTab')
    click('#next22');tick(p)
    assert params(download(p))==q
    dw.opening(p,json.loads(raw))
    assert p.evaluate(READ,params(download(p)))==drill
    assert download(p,'csv')==text
    (dest/(mode+'-two-panels.iris')).write_bytes(raw)
    return drill

def segments(p,mode,dest):
    start(p,mode)
    click=p.click;loc=p.locator
    p.get_by_role('button',name='Выбор формы и импорт STL / STEP',exact=True).click()
    loc('#sokind').select_option('sphere')
    for key,x in dict(w=830,pad=18).items():
        loc('#so'+key).fill(str(x));loc('#so'+key).press('Tab')
    click('#soapply29')
    click('#go20_box')
    click('#wallsTab')
    expect(loc('.shell29')).to_be_visible()
    expect(loc('#wall3d')).to_have_attribute('data-solved','1')
    click('#modelTab')
    click('#go20_box')
    loc('#shapeHead29').select_option('top')
    expect(loc('#shapeHead29')).to_have_value('top')
    p.get_by_role('button',name='Порт',exact=True).first.click()
    loc('#shapePipe29').select_option('right')
    expect(loc('#shapePipe29')).to_have_value('right')
    tick(p)
    raw=download(p)
    q=params(raw)
    assert q['shape29']['kind']=='sphere' and q['shape29']['cuts29']
    plan=p.evaluate("""q=>{
      const a=irisShape29,z=a.segmentPlan(q);
      return {count:z.parts.length,cuts:z.parts.flatMap(p=>p.holes),net:z.volume,fit:a.fit(q)}
    }""",q)
    assert plan['count']>14 and not plan['fit'] and len(plan['cuts'])==2,plan
    before=loc('#keyNow').inner_text()
    click('#wallsTab')
    canvas=loc('#wall3d')
    expect(canvas).to_have_attribute('data-pending','0',timeout=150000)
    expect(canvas).to_have_attribute('data-solved',str(plan['count']))
    expect(canvas).to_have_attribute('data-shells','0')
    buttons=loc('#surfaceList29 button')
    assert buttons.count()==plan['count']
    ids=buttons.evaluate_all("xs=>xs.map(x=>x.dataset.panel)")
    assert len(set(ids))==len(ids)
    for j,key in enumerate(ids):
        b=buttons.nth(j)
        assert 'Вырезы '+str(int(key in ['top','right'])) in b.get_attribute('title').split(' · '),(key,b.get_attribute('title'))
        clear(p);b.click();tick(p)
        expect(canvas).to_have_attribute('data-current',key)
        sample=p.evaluate(ui.SAMPLE,key)
        assert sample.get('hit',0)>=15 and sample['cos']>.999999,(key,sample)
    click('#wallOrbit')
    note(p,mode+'-faceted',dest)
    click('#modelTab')
    assert params(download(p))==q
    assert loc('#keyNow').inner_text()==before
    (dest/(mode+'-segmented.iris')).write_bytes(raw)
    result=dict(count=plan['count'],drawn=len(ids),volume=plan['net'],panels=ids)
    # Load a denser instance with tiny residual facets. The viewer must
    # finish the right job even if the user changes views in the meantime.
    fine=json.loads(raw)
    fine['params']['shape29']['segments']=24
    dw.opening(p,fine)
    fineRaw=download(p)
    assert params(fineRaw)['shape29']['segments']==24
    click('#wallsTab')
    click('#modelTab')
    click('#wallsTab')
    expect(canvas).to_have_attribute('data-pending','0',timeout=240000)
    expect(canvas).to_have_attribute('data-panels','218')
    expect(canvas).to_have_attribute('data-solved','214')
    stopped=loc('#surfaceList29 [data-status=unsupported]')
    assert stopped.count()==4
    for j in range(4):
        stopped.nth(j).click();tick(p)
        expect(loc('#wallFoot')).to_contain_text('Пролёт не превышает толщину')
        assert 'мкм' not in loc('#wallFoot').inner_text()
    result['fine']=dict(expected=218,solved=214,unsupported=4)
    click('#modelTab')
    assert params(download(p))==params(fineRaw)
    (dest/(mode+'-limitations.iris')).write_bytes(fineRaw)
    return result

def mobile(p,mode,dest):
    start(p,mode)
    click=p.click;loc=p.locator
    choose(p,'corner5')
    saved=params(download(p))
    click('#wallsTab')
    expect(loc('#wall3d')).to_have_attribute('data-solved','7')
    p.set_viewport_size(dict(width=393,height=854))
    tick(p)
    b=loc('#surfaceList29 [data-panel=top]')
    b.scroll_into_view_if_needed();b.focus()
    p.keyboard.press('Enter')
    expect(b).to_have_attribute('aria-pressed','true')
    expect(loc('#wall3d')).to_have_attribute('data-current','top')
    loc('#wall3d').scroll_into_view_if_needed()
    tick(p)
    state=p.evaluate("""()=>{
      const box=key=>{const r=document.querySelector(key).getBoundingClientRect();return [r.width,r.height,r.left,r.right]};
      return {panel:box('#wall3d'),legend:box('#wallLegend'),screen:innerWidth,page:document.documentElement.scrollWidth}
    }""")
    assert state['panel'][0]>270 and state['panel'][1]>120 and state['page']<=state['screen']+2,state
    assert state['legend'][2]>=-1 and state['legend'][3]<=state['screen']+1,state
    sample=p.evaluate(ui.SAMPLE,'top')
    assert sample['cos']>.999 and sample['hit']>80,sample
    note(p,mode+'-mobile',dest)
    loc('#modelTab').click()
    p.set_viewport_size(dict(width=1536,height=990))
    assert params(download(p))==saved
    return state

def main():
    a=argparse.ArgumentParser()
    a.add_argument('browser',choices=['chromium','webkit','firefox'])
    a.add_argument('--edition',choices=['Full','Car','Home'],default='Full')
    a.add_argument('--output',type=Path,required=True)
    a.add_argument('--only',nargs='+')
    cfg=a.parse_args();dest=cfg.output
    dest.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw,ed.launch(pw,cfg.browser) as br:
        result=dict(app=ed.PRODUCTS[cfg.edition]['sha256'],browser=cfg.browser,version=br.version,edition=cfg.edition)
        cases=[('YT28-'+mode,drag,mode) for mode in ('sealed','vented')]
        cases.extend([('panel',operate,'sealed'),('rib',rib,'sealed'),('cuts',twoCuts,'vented'),('segments',segments,'vented'),('mobile',mobile,'vented')])
        for name,fn,mode in cases:
            if cfg.only and name not in cfg.only:continue
            print('check',name,br.version,flush=True)
            with ed.isolated(br,cfg.edition) as p:
                try: result[name]=fn(p,mode,dest)
                except Exception:
                    p.screenshot(path=dest/(name+'-error.png'))
                    print('message',p.locator('#toast').inner_text(),flush=True)
                    raise
            (dest/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
            print('passed',name,flush=True)
if __name__=='__main__':main()
