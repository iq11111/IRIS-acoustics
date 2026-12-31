# SPDX-License-Identifier: AGPL-3.0-only
import os,sys,json,importlib,math
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import browser,elbow
ui=importlib.import_module('driver-shape')
stock=importlib.import_module('driver-walls')
m=importlib.import_module('qw-mouth')
site,out=map(Path,sys.argv[1:3])
edition=sys.argv[3]
if edition!='Full':browser.HTML='IRIS-'+edition+'.html'
out.mkdir(parents=True,exist_ok=True)
root=Path(__file__).parent
def fixture(spec,vent):
    doc=json.loads((root/'box-turn-r25.json').read_text())
    q=doc['params']
    def head(face,x,y):return dict(x=x,y=y,**({'driverWall29':face} if face!='front' else {}))
    first,second,*more=[head(*d) for d in spec['heads']]
    q.update(first,driverWall29=spec['heads'][0][0])
    q.update(w=spec['w'],h=spec['h'],d=spec['d'],project='D28-05',vent=vent,
             portWall26=spec['port'][0],px=spec['port'][1],py=spec['port'][2],
             twin21=dict(second,wire=spec['wire'],**(dict(more=more) if more else {})))
    if spec['wire'].startswith('sp'):doc['moduleVersions']={'box.ema':1}
    return doc
def opening(p,d):
    ui.opening(p,d)
    assert not p.locator("#editionNotice10").count(),p.inner_text("#editionNotice10")
    p.click('#go20_box')
    ui.tick(p)
def click(p,right=True):
    if not p.locator('#turnBox25').is_visible():m.tab(p,'Корпус')
    if not p.locator('#turnRight25').is_visible():p.click('#turnBox25 summary')
    p.click('#turnRight25' if right else '#turnLeft25')
def same(p,doc,csv):
    a,z=m.save(p,None,'')
    assert a['params']==doc['params'] and z==csv
def heads(q):
    return [q,q['twin21'],*q['twin21'].get('more',[])]
def locations(q):
    return [(d.get('driverWall29','front'),d['x'],d['y']) for d in heads(q)]
def point(q,f,x,y,z):
    a,b,i,j=elbow.AXES[f]
    v=[0]*3
    v[a]=[q['w'],q['h'],q['d']][a]-z if b else z
    v[i],v[j]=x,y
    return v
def check(q,b,right):
    assert q['twin21']['wire']==b['twin21']['wire']
    assert [q['w'],q['h'],q['d']]==[b['h'],b['w'],b['d']]
    def marks(v):
        return locations(v)+([(v['portWall26'],v['px'],v['py'])] if v['vent'] else [])
    for h,k in zip(marks(q),marks(b),strict=True):
        for z in [0,100]:
            x,y,d=point(q,*h,z)
            assert point(b,*k,z)==([q['h']-y,x,d] if right else [y,q['w']-x,d])
def measure(p,c,q,name):
    err=c.evaluate("""(c,q)=>{
      const d=c.testProjection;
      const R=window.r27.slice(-q.n);
      const errors=[d.separation];
      if(R.length!==q.n)throw Error('assemblies '+R.length);
      const diff=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
      R.forEach((h,i)=>h.forEach((v,j)=>errors.push(diff(v,d.project(...q.pos[i][j])))));
      if(q.pipe)errors.push(diff(d.outer,d.project(...q.pipe[0])),diff(d.inner,d.project(...q.pipe[1])));
      return errors
    }""",dict(n=len(heads(q)),pos=[[point(q,*h,z) for z in [0,q['depth']]] for h in locations(q)],
               pipe=[point(q,q['portWall26'],q['px'],q['py'],z) for z in [0,q['pl']]] if q['vent'] else None))
    assert max(err)<1e-5,(name,err)
    v=p.evaluate("""q=>{const r=simulate(ProjectInputs2.prepare(q,{}));return [r.engine3b,r.net,r.fb||r.fc,r.rows.length]}""",q)
    assert v[0]=='ema.rect.shared/1' and v[-1]==513
    p.screenshot(path=out/(name+'.png'))
    print('3D',name,len(heads(q)),max(err),v)
def cuts(p,q,name):
    import xml.etree.ElementTree as ET
    p.click('#go20_finish')
    p.click('button[data-do="draw"]:visible')
    ui.tick(p)
    assert not p.locator('.cuts20warn').count()
    raw=stock.save(p,'svg')
    (out/(name+'.svg')).write_bytes(raw)
    tree=ET.fromstring(raw)
    assert len(tree.findall('.//*[@data-head-stock29]'))==len(heads(q))
    assert len(tree.findall('.//*[@data-pipe-stock29]'))==int(q['vent'])
    marks=locations(q)
    if q['vent']:marks.append((q['portWall26'],q['px'],q['py']))
    for idx,(f,x,y) in enumerate(marks,1):
        a,b,i,j=elbow.AXES[f]
        dx=q['t'] if a==0 else 0
        dy=q['t'] if a!=2 else 0
        part,=tree.findall('.//*[@data-frame-stock="'+f+'"]')+tree.findall('.//*[@data-bore-stock29="'+f+'"]')
        pipe=idx>len(heads(q))
        hole,=part.findall('.//*[@data-pipe-stock29]' if pipe else './/*[@data-head-stock29="'+str(idx)+'"]')
        blank=part.find('{*}rect')
        dims=q['w'],q['h'],q['d']
        for el,key,target in [(blank,'width',dims[i]-2*dx),(blank,'height',dims[j]-2*dy),(hole,'cx',x-dx),(hole,'cy',y-dy),(hole,'rx' if pipe else 'r',q['pd']/2+3 if pipe else q['cut']/2)]:
            elbow.near(float(el.get(key)),target,1e-6)
    parts=p.locator('#map20 svg g > rect').evaluate_all("rs=>rs.map(r=>['width','height'].map(k=>+r.getAttribute(k)))")
    w,h,d,t=q['w'],q['h'],q['d'],q['t']
    assert sorted(sorted(a) for a in parts)==sorted(sorted(a) for a in [[w,h],[w,d-2*t],[d-2*t,h-2*t]]*2),parts
    p.screenshot(path=out/(name+'-cut.png'))
    p.click('#go20_box')
    print('SVG + 6 blanks',name,len(marks))
def rotate(p,q,right,name='',cancel=False):
    click(p,right)
    assert p.locator('#turnApply25').count(),p.inner_text('#dialog')
    assert p.locator('#turnPreview25 [data-mount27]').count()==2*(len(heads(q))+int(q['vent']))
    assert p.locator('#dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    if name:p.locator('#dialog').screenshot(path=out/(name+'.png'))
    p.click('#turnCancel25' if cancel else '#turnApply25')
    ui.tick(p)
def run(p):
    p.set_default_timeout(16000)
    m.ed.desk(p)
    p.click('#go20_box')
    c=p.locator('#model3d')
    elbow.watch(c)
    p.evaluate("""()=>{
      const build=RISSceneSolids.assembly;
      window.r27=[];
      RISSceneSolids.assembly=function(q,m,g,P,...args){
        if(g.canvas.id==='model3d'){
          r27.push([P(q.x,q.y,0),P(q.x,q.y,q.depth)]);
          if(r27.length>40)r27.shift()
        }
        return build.call(this,q,m,g,P,...args)
      }
    }""")
    for s in json.loads((root/'array-turn-r27.json').read_text()):
        n=s['n']
        v=n!=2 if edition=='Car' else n==2
        name=('tube' if v else 'sealed')+str(n)
        right=n!=2
        opening(p,fixture(s,v))
        doc,csv=m.save(p,out,name)
        q=doc['params']
        assert locations(q)==list(map(tuple,s['heads'])) and q['twin21']['wire']==s['wire']
        measure(p,c,q,name)
        if n==4:
            rotate(p,q,right,'cancel',True)
            same(p,doc,csv)
        rotate(p,q,right,name+'-preview')
        after,data=m.save(p,out,name+'-turned')
        b=after['params']
        check(q,b,right)
        measure(p,c,b,name+'-turned')
        assert csv==data and len(csv.splitlines())==514
        if n==4:
            m.key(p,'Control+z');same(p,doc,csv)
            m.key(p,'Control+Shift+z');same(p,after,data)
            opening(p,after);same(p,after,data)
            print('cancel, undo/redo, JSON OK')
        cuts(p,b,name+'-turned')
        if n==10:
            p.click('#irisLang29');ui.tick(p)
            p.set_viewport_size(dict(width=393,height=880));ui.tick(p)
            rotate(p,b,not right,'mobile-en')
            p.set_viewport_size(dict(width=1500,height=980));p.click('#irisLang29');ui.tick(p)
        elif n==2:
            for _ in range(3):rotate(p,b,right)
        else:rotate(p,b,not right)
        same(p,doc,csv)
        print('PASS inverse or four turns',name)
    d=fixture(json.loads((root/'array-turn-r27.json').read_text())[0],True)
    d['params']['flare29']={'out':8,'in':6}
    opening(p,d)
    doc,csv=m.save(p,out,'blocked')
    assert doc['params']['flare29']['out']==8 and len(heads(doc['params']))==2
    click(p)
    expect(p.locator('#turnIssue25')).to_be_visible()
    print(p.inner_text('#turnIssue25'))
    p.locator('#dialog').screenshot(path=out/'blocked.png')
    p.click('#close')
    same(p,doc,csv)
    print('PASS unsupported topology unchanged')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    with browser.local_app(br,site) as p:run(p)
    br.close()
