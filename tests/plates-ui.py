"""Exercise each actual mount/face, including opposite sides, in a standalone
IRIS file. Run after tools/web.py. No injected project state or replacement
solvers. The canvas probe observes the normal draw and checks the final pixels.

python3 -B tests/plates-ui.py chromium --output dist/panels
"""
from pathlib import Path
import argparse,csv,json,re,time
from importlib import import_module
from playwright.sync_api import sync_playwright,expect
from browser import download,params
ed=import_module('editions-ui')
shape=import_module('driver-shape')
tick=shape.tick
named='wedge front twin half tri trap corner corner5'.split()
regular=('box','cube','square')
# Real board count for the presets, independent of the app's result list.
# Prisms use the order in the project. CAD has no single fixed count.
counts=dict(box=6,cube=6,square=6,wedge=6,front=6,twin=6,half=7,tri=5,slant=6,
            trap=6,corner=5,corner5=7,bevel=10,tower=5,taper=6,tetra=4,hex=8,oct=10,
            prism=None,regular=None,barrel=2,semi=3,tube=3,oval=3,angled=3,cone=2,
            frustum=3,sphere=1,ell=1,drop=1,egg=1,dome=2,capsule=1,vaulted=2)
curves=set('barrel semi tube oval angled cone frustum sphere ell drop egg dome capsule vaulted'.split())
# In the test only, remember the transformed textures. Never touch their pixels.
PROBE="""()=>{
 const c=document.querySelector('#wall3d'),g=c.getContext('2d'),draw=g.drawImage;
 c.log=new Map;
 g.drawImage=function(image,x,y,w,h){
   const answer=draw.apply(this,arguments);
   if(image.dataset?.plate)c.log.set(image.dataset.plate,{im:image,T:this.getTransform(),w,h});
   return answer
 }
}"""
SAMPLE="""(id)=>{
 const c=document.getElementById('wall3d'),item=c.log.get(id);
 if(!item)return {error:'missing draw',visible:[...c.log.keys()]};
 const {im,T,w,h}=item;
 const cos=Math.abs(T.a*T.d-T.b*T.c)/Math.max(T.a*T.a+T.b*T.b,T.c*T.c+T.d*T.d);
 const px=c.getContext('2d').getImageData(0,0,c.width,c.height).data,
   tex=im.getContext('2d').getImageData(0,0,im.width,im.height).data;
 let hit=0,blue=0,lo=Infinity,hi=-Infinity,seen=0,spot=null,red=0;
 for(let i=1;i<43;i++)for(let j=1;j<43;j++){
  const u=i/43,v=j/43,x=Math.floor(T.a*w*u+T.c*h*v+T.e),y=Math.floor(T.b*w*u+T.d*h*v+T.f);
  if(x<1||y<1||x>=c.width-1||y>=c.height-1)continue;
  const k=4*(y*c.width+x),t=4*(Math.floor(v*im.height)*im.width+Math.floor(u*im.width));
  const a=px[k],b=px[k+1],d=px[k+2],chroma=Math.max(a,b,d)-Math.min(a,b,d);
  const error=Math.max(Math.abs(a-tex[t]),Math.abs(b-tex[t+1]),Math.abs(d-tex[t+2]));
  seen++;
  if(chroma<45||error>18)continue;
  if(!spot&&i>12&&j>12)spot=[x,y];
  hit++;if(d>a)blue++;if(a>d)red++;
  lo=Math.min(lo,a+2*b+d);hi=Math.max(hi,a+2*b+d)
 }
 let target=null;
 if(spot){
  const r=c.getBoundingClientRect();
  target=[r.left+(spot[0]+.5)*r.width/c.width,r.top+(spot[1]+.5)*r.height/c.height]
 }
 return {cos,hit,blue,red,seen,lo,hi,target,mm:[w,h]}
}"""
def expected(k,q):
    return counts[k] or q['shape29']['n']+2

def inspect(p,k,mode,q,dest,shots=False):
    canvas=p.locator('#wall3d')
    profile=k not in regular
    p.click('#wallsTab')
    expect(canvas).to_be_visible()
    if profile:
        expect(canvas).to_have_attribute('data-profile',k)
        expect(canvas).to_have_attribute('data-pending','0',timeout=120000)
        p.click('#wallOrbit')
    tick(p);p.mouse.move(3,3);tick(p)
    selector='#surfaceList29 button' if profile else '#wallPanel [data-wall]'
    data=p.locator(selector).evaluate_all("""ns=>ns.map(e=>({id:e.dataset.panel||e.dataset.wall,
      status:e.dataset.status||(e.children[2].textContent.includes('—')?'unsupported':'Ritz'),
      label:e.innerText,hint:e.title}))""")
    total=expected(k,q)
    assert len(data)==len({x['id'] for x in data})==total,(k,total,data)
    shell=int(k in curves)
    if profile:
        assert int(canvas.get_attribute('data-shells'))==shell,k
        assert int(canvas.get_attribute('data-solved'))==total,(k,data)
        assert p.locator('.shell29').count()==shell,k
        assert not p.locator('#wallDraw').is_visible()
    else:
        expect(p.locator('#wallDraw')).to_be_enabled()
    legend=p.locator('#wallLegend').inner_text()
    assert re.search(r'мкм|µm',legend),legend
    prefix=dest/(mode+'-'+k)
    if shots:
        canvas.screenshot(path=str(prefix.with_suffix('.png')))
        p.screenshot(path=str(prefix.with_name(prefix.name+'-screen.png')))
    target='top' if k in ('trap','corner','corner5') else 'right'
    for i,d in enumerate(data):
        assert d['status'] in ('DKT','Ritz'),(k,d)
        btn=p.locator(selector).nth(i)
        p.evaluate("()=>document.getElementById('wall3d').log.clear()")
        btn.click();tick(p)
        if profile:
            assert btn.get_attribute('aria-pressed')=='true'
            assert canvas.get_attribute('data-current')==d['id']
        else:
            assert 'picked' in btn.get_attribute('class')
        v=p.evaluate(SAMPLE,d['id'])
        assert v.get('hit',0)>=15 and v['cos']>.999999,(k,d,v)
        assert v['hi']>v['lo'] or v['blue']==v['hit'],(k,d,v)
        d['view']=v
        d['focus']=p.locator('#wallFoot').inner_text()
        assert 'мкм' in d['focus'] and 'Гц' in d['focus'],d
        assert p.locator('#wallLegend').inner_text()==legend
        if d['id']==target and shots:
            canvas.screenshot(path=str(prefix.with_name(prefix.name+'-focus.png')))
    if profile:
        p.click('#wallOrbit');tick(p)
    p.click('#modelTab');tick(p)
    return dict(mode=mode,key=k,expected=total,solved=sum(x['status']!='unsupported' for x in data),
                drawn=sum(x['view']['hit']>0 for x in data),unsupportedFlat=0,
                unsupportedShell=shell,legend=legend,panels=data)

def matrix(browser,config,mode):
    dest=config.output
    with ed.isolated(browser,config.edition) as p:
        p.set_viewport_size(dict(width=1536,height=970))
        p.set_default_timeout(45000)
        p.click('#iwProject');p.click('#iwClose')
        if p.locator('html').get_attribute('data-theme')!='dark':p.click('#theme12')
        p.click('#'+mode)
        original=params(download(p))
        assert original['vent']==(mode=='vented')
        p.evaluate(PROBE)
        def choose():
            p.get_by_role('button',name='Выбор формы и импорт STL / STEP',exact=True).click()
            expect(p.locator('#sokind')).to_be_visible()
        choose()
        choices=p.locator('#sokind option').evaluate_all("ns=>ns.map(e=>e.value)")
        assert set(choices)==set(counts)|{'cad'} and len(choices)==35
        p.keyboard.press('Escape')
        for k in config.cases or counts:
            clock=time.monotonic()
            path=dest/(mode+'-'+k+'.json')
            if path.exists():
                assert json.loads(path.read_bytes())['app']==config.sha
                continue
            choose();p.locator('#sokind').select_option(k)
            if p.locator('#sofitSize').is_visible():p.click('#sofitSize')
            expect(p.locator('#soapply29')).to_be_enabled()
            p.click('#soapply29')
            expect(p.locator('#sokind')).not_to_be_visible()
            saved=download(p);q=params(saved)
            assert q['vent']==original['vent']
            assert (q.get('shape29') or {}).get('kind','box')==('box' if k in regular else k)
            metric=p.locator('#keyNow').inner_text()
            try:
                case=inspect(p,k,mode,q,dest,config.shots and k in named)
            except BaseException:
                p.screenshot(path=str(path.with_suffix('.error.png')))
                raise
            assert p.locator('#keyNow').inner_text()==metric
            assert params(download(p))==q, k
            if q!=original:
                p.click('#back22');tick(p)
                assert params(download(p))==original,(mode,k,'undo')
            case.update(app=config.sha,edition=config.edition,browser=config.engine,version=browser.version,
                        acoustic=metric,elapsed=round(time.monotonic()-clock,2))
            path.with_suffix('.iris').write_bytes(saved)
            path.write_text(json.dumps(case,indent=1,ensure_ascii=False)+'\n')
            print(mode,k,case['drawn'],'plates',case['unsupportedShell'],'shells',case['elapsed'],'s',flush=True)
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('engine',choices=['chromium','webkit','firefox'])
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--shots',action='store_true')
    parser.add_argument('--edition',choices=['Full','Home','Car'],default='Full')
    parser.add_argument('--mode',choices=['sealed','vented'])
    parser.add_argument('--cases',nargs='+',choices=counts)
    cfg=parser.parse_args()
    cfg.output.mkdir(exist_ok=True,parents=True)
    cfg.sha=ed.PRODUCTS[cfg.edition]['sha256']
    modes=[cfg.mode] if cfg.mode else ['sealed','vented']
    with sync_playwright() as pw:
        with ed.launch(pw,cfg.engine) as b:
            print(cfg.edition,cfg.engine,b.version,cfg.sha,flush=True)
            for mode in modes:matrix(b,cfg,mode)
    data=[]
    for name in modes:
        for k in cfg.cases or counts:
            case=json.loads((cfg.output/(name+'-'+k+'.json')).read_bytes())
            data.append(case)
    with (cfg.output/'summary.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f)
        labels=['mode','key','expected','solved','drawn','unsupportedFlat','unsupportedShell']
        w.writerow(labels);w.writerows([[z[label] for label in labels] for z in data])
    print('PASS',len(data),'projects',sum(z['drawn'] for z in data),'verified texture draws',flush=True)
if __name__=='__main__':main()
