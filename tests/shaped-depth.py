"""Paint-order regression with real IRIS templates, actual project I/O and pixel probes."""
import importlib, json, sys, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser import params,download
from stage2_browser import file_app,launch

WEDGE=dict(kind="wedge",a=68,w=742,h=456,d=500,vent=True,portFacet="top",
           n=7,sx=50,sy=43,sz=50,px=50,py=75,pz=50,plane=2,slice=50,grid=0)
PIXELS=r"""([base,k,top])=>{
  const a=window.irisShape29, N=660;
  let q=structuredClone(base);
  const m=q.shape29?a.mount(q):null, u=m?m.u:[1,0,0], v=m?m.v:[0,1,0];
  const point=m?m.point:(x,y,z)=>[x,y,z];
  const head=(q,x)=>point(x,q.y,q.depth-.5*RISSceneSolids.mounting(q).dims.e);
  if(!top){
    // Put two smaller baskets and one central duct into the known clear
    // circle of the original driver. Coordinates preserve the real face basis.
    const cx=q.x,cy=q.y;
    let message='';
    for(const [delta,diam,cut,pd,depth,pl] of [[90,78,66,50,95,140],[82,70,56,44,74,108],[72,64,52,40,58,86],[65,56,46,36,46,75]]){
      const offset=delta*(m?.sx??1);
      Object.assign(q,{diam,cut,pd,depth,driverDepth:depth,pl,px:cx,py:cy,x:cx-offset,y:cy,
        twin21:{x:cx+offset,y:cy,wire:'parallel'},dims:null,disp:.12,refVolume:-1,flange:4,
        vent:true,slot:false,bend:false,driverWall29:'front',portWall26:'front',ventMin:1,ventDia:0,
        ports20:null,contour29:null,ph29:null,flare29:null});
      message=m?a.fit({...q}):'';
      if(!message)break;
    }
    if(message)throw Error(k+': '+message);
  }
  if(m&&a.fit({...q}))throw Error(a.fit({...q}));
  const rows=[];
  for(const sign of [-1,1])for(const theta of (top?[.35]:[Math.asin(.18),Math.asin(.14)])){
    // Look sideways along a real panel axis. The near motor, the duct and
    // the opposite motor have overlapping projections but do not intersect.
    const eye=u.map((x,i)=>sign*x*Math.cos(theta)-v[i]*Math.sin(theta));
    const az=Math.atan2(eye[0],-eye[2]),el=-Math.asin(eye[1]);
    const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
    const near=sign>0?q.twin21.x:q.x,far=sign>0?q.x:q.twin21.x;
    const orbit=RISSceneSolids.frame(q,0,N,N,16,RISSceneSolids.mounting(q),null);
    const {X,Y,scale}=RISSceneSolids.place(orbit,N,N,1,ca,sa,ce,se);
    function pixel([x,y,z]){
      x-=q.w/2;y-=q.h/2;z-=q.d/2;
      return [Math.round(X+scale*(ca*x+sa*z)),Math.round(Y+scale*(ce*y+se*(sa*x-ca*z)))];
    }
    const coords=[pixel(head(q,near)),pixel(head(q,far))];
    function paint(project){
      const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true});
      const draw=makeScene(canvas,null,null,null,null,null,{size:N,project,options:{bg:'#223240',material:'ply',dims:false}});
      draw(az,el,true);
      return coords.map(([x,y])=>Array.from(g.getImageData(x-2,y-2,5,5).data));
    }
    const withBoth=paint(q),noPipe=paint({...q,vent:false});
    const nearOnly=paint({...q,x:near,twin21:null}),farOnly=paint({...q,x:far,twin21:null});
    const delta=(x,y)=>x.reduce((s,n,i)=>s+Math.abs(n-y[i]),0)/x.length;
    rows.push({sign,theta,coords,
      nearSame:delta(withBoth[0],noPipe[0]),nearVisible:delta(withBoth[0],farOnly[0]),
      farSame:delta(withBoth[1],nearOnly[1]),farBlocked:delta(withBoth[1],noPipe[1])});
  }
  return rows
}"""


def probe_geometry(p,q):
    # A legacy call on the page has access to a complete shape builder.
    # An untrusted partial snapshot must not borrow a default front plane.
    p.evaluate("""q=>{
      if(!q.shape29)return;
      const snapshot=irisShape29.solverSnapshot(q);
      const project={...q,source13:true,sourceHz13:77};
      const raw=simulate(project),ready=simulate({...project,...snapshot});
      const pick=x=>[x.gross,x.net,x.fb,x.rDriver,x.rPort,x.rows[0].spl,x.rows[0].phase];
      if(!(raw.net>0&&Number.isFinite(raw.rows[0].spl))||JSON.stringify(pick(raw))!==JSON.stringify(pick(ready)))
         throw Error("Raw and prepared geometry differ");
      delete snapshot.apertures29.head;
      try{simulate({...project,...snapshot})}
      catch(e){if(e.code==='MISSING_PREPARATION'&&e.path==='apertures29')return;throw e}
      throw Error("Missing driver plane was ignored")
    }""",q)

def cad_samples(p):
    # Synthetic air volumes. Exercise the import and actual project route, too.
    pts=[(x*840,y*710,z*(550-170*y)) for z in [0,1] for x,y in [(0,0),(1,0),(1,1),(0,1)]]
    facets=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    stl=['solid cavity']
    for a,b,c,d in facets:
        for tri in [[a,b,c],[a,c,d]]:
            stl.extend(['facet normal 0 0 0','outer loop'])
            stl.extend('vertex %s %s %s'%pts[i] for i in tri)
            stl.extend(['endloop','endfacet'])
    stl.append('endsolid cavity')
    step=subprocess.check_output(['node',str(Path(__file__).with_name('step.cjs')),'--fixture'])
    for ext,raw in [('stl','\n'.join(stl).encode()),('step',step)]:
        p.get_by_role('button',name='Выбор формы и импорт STL / STEP',exact=True).click()
        p.click('#soimport summary')
        p.locator('#sofile').set_input_files({'name':'test.'+ext,'mimeType':'model/'+ext,'buffer':raw})
        expect(p.locator('#sokind')).to_have_value('cad')
        if ext=='step':
            expect(p.locator('#soPart option')).to_have_count(2)
            p.select_option('#soPart','0')
        expect(p.locator('#soapply29')).to_be_enabled()
        p.click('#soapply29')
        expect(p.locator('#sokind')).not_to_be_visible()
        q=params(download(p))
        assert q['shape29']['kind']=='cad'
        probe_geometry(p,q)
        yield 'import-'+ext,q,False
        p.click('#back22')

def fixtures(p,output=None):
    p.click('#iwProject');p.click('#iwClose');p.click('#vented')
    def start():
        p.get_by_role("button",name="Выбор формы и импорт STL / STEP",exact=True).click()
        expect(p.locator('#sokind')).to_be_visible()
    base=json.loads(download(p))
    start()
    kinds=p.locator('#sokind option').evaluate_all("aa=>aa.map(x=>x.value).filter(x=>x!=='cad')")
    assert len(set(kinds))==len(kinds)==34
    p.keyboard.press('Escape')
    for k in kinds:
        start()
        p.locator('#sokind').select_option(k)
        if p.locator('#sofitSize').is_visible():p.click('#sofitSize')
        p.click('#soapply29')
        expect(p.locator('#sokind')).not_to_be_visible()
        doc=json.loads(download(p))
        probe_geometry(p,doc['params'])
        if output:(output/(k+'.json')).write_text(json.dumps(doc))
        yield k,doc['params'],False
        if doc['params']!=base['params']:p.click('#back22')
    yield from cad_samples(p)
    w=dict(base);q=dict(w['params']);w['params']=q
    q.update(w=778,h=492,d=536,x=172,y=248,t=18,driverDepth=142,depth=142,diam=246,cut=210,dims=None,
             refVolume=-1,disp=2.5,stiffeners=[],twin21={'x':606,'y':248,'wire':'parallel'},
             shape29=WEDGE,px=389,py=110,pd=106,pl=416,vent=True,slot=False,bend=False,
             driverWall29='front',portWall26='front',ventMin=4,ports20=None)
    importlib.import_module('driver-shape').opening(p,w)
    if p.locator('#xray').get_attribute('aria-pressed')!='true':p.click('#xray')
    actual=params(download(p))
    assert actual['shape29']['portFacet']=='top' and actual['twin21']['x']==606
    if output:(output/'top-wedge.json').write_text(json.dumps(w))
    probe_geometry(p,actual)
    yield 'top-wedge',actual,True

def run(page,items):
    failures=[]
    for k,q,top in items:
        try:
            rows=page.evaluate(PIXELS,[q,k,top])
            print(k,json.dumps(rows,separators=(',',':')),flush=True)
            for sign in (-1,1):
                # Require identical foregrounds at both inclinations. Dark-on-dark
                # areas need a second sample away from the specular shadow.
                hits=[x for x in rows if x['sign']==sign]
                assert len(hits)==(1 if top else 2)
                if (any(x['nearSame']>1 or x['farSame']>1 or x['farBlocked']<3 or
                        x['nearVisible']<=x['nearSame'] for x in hits) or
                        max(x['nearVisible'] for x in hits)<3):
                    failures.append([k,sign])
        except Exception as e:
            print(k,'FAILED',str(e)[:184],flush=True);failures.append([k,'invalid'])
    print('Failures',failures,flush=True)
    assert not failures,failures
if __name__=='__main__':
    with sync_playwright() as pw:
        engine=sys.argv[2] if len(sys.argv)>2 else 'chromium'
        browser=launch(pw,engine)
        expect.set_options(timeout=18000)
        print('Browser',engine,browser.version,flush=True)
        with file_app(browser,Path(sys.argv[1]) if len(sys.argv)>1 else Path('dist')) as page:
            run(page,fixtures(page))
        browser.close()
