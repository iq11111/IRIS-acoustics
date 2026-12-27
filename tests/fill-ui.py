"""Run python3 tests/fill-ui.py after building the standard offline edition."""
from pathlib import Path
import math
import os

from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params, reopen


# Draw only material to a transparent canvas, under the same projection as
# makeScene. Erase the independently projected inner cavity and allow one
# antialiased edge pixel. The former rectangular block leaves a large remnant.
SILHOUETTES = """q=>{
 const api=window.irisShape29, canvas=document.createElement('canvas');
 canvas.width=canvas.height=240;
 const g=canvas.getContext('2d',{willReadFrequently:true});
 const kinds='wedge front twin half tri trap corner corner5 bevel slant tower taper '+
   'prism hex oct tube barrel oval semi cone frustum sphere ell drop egg dome '+
   'capsule regular tetra angled vaulted';
 const layer={mm:25,phi:95,sigma:10500};
 const alpha=()=>g.getImageData(0,0,240,240).data;
 let count=0;
 for(const kind of kinds.split(' ')){
   const s={...q.shape29,kind,w:500,h:715,d:410,a:60,n:8};
   if(api.supportsPad({shape29:s}))s.pad=25;
   if(['wedge','slant','twin'].includes(kind))s.rear=true;
   const [w,h,d]=api.raw(s).span,t=q.t;
   const p={...q,shape29:s,w:w+2*t+31,h:h+2*t+25,d:d+2*t+17};
   const a=api.calc(p),{W,H,D,sec,m}=a;
   const vertices=sec?[t,(sec.plan?p.h:p.w)-t].flatMap(b=>sec.inner.map(([u,v])=>
      sec.plan?[u,b,v]:[b,v,u])):m.v.map(([x,y,z])=>
      [t+W*x/m.span[0],t+H*(1-y/m.span[1]),t+D*z/m.span[2]]);
   for(const [yaw,pitch] of [[1.05,.34],[-2.15,-.54]]){
     const ca=Math.cos(yaw),sa=Math.sin(yaw),se=Math.sin(pitch),ce=Math.cos(pitch);
     const z=222/Math.hypot(p.w,p.h,p.d);
     const P=(x,y,d)=>[120+z*(ca*(x-p.w/2)+sa*(d-p.d/2)),
       120+z*(ce*(y-p.h/2)+se*(sa*(x-p.w/2)-ca*(d-p.d/2)))];
     const path=new Path2D();
     for(const pt of api.hull(vertices.map(v=>P(...v))))path.lineTo(...pt);
     path.closePath();
     for(const fill of ['2','3','4','1']){
       const foam20=fill==='1'?{back:layer,top:layer,left:layer}:null;
       g.clearRect(0,0,240,240);
       foamPaint20({...p,fill,foam20},g,P,z,sa,se,ca,ce,0);
       if(!alpha().some((x,i)=>i%4===3&&x>30))throw Error('Missing '+kind+' '+fill);
       g.save();g.globalCompositeOperation='destination-out';g.fill(path);
       g.lineWidth=2.5;g.stroke(path);g.restore();
       if(alpha().some((x,i)=>i%4===3&&x>20))throw Error('Leak '+kind+' '+fill+' '+yaw);
       count++;
     }
   }
 }
 return count;
}"""


# Run the solver actually embedded in the separate vibration worker.
WORKER = r"""async q=>{
 const code=document.getElementById('flexCode13').textContent+
   '\nonmessage=({data})=>{const r=simulate(data);postMessage([r.net,r.netEq,r.f3])}';
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
 const w=new Worker(url);
 try{
   const r=simulate(q);
   const answer=await new Promise((resolve,reject)=>{
     w.onerror=e=>reject(Error(e.message));
     w.onmessage=e=>resolve(e.data);
     w.postMessage({...q,airShapeLitres29:r.gross,liningAir29:r.foamCalc20})
   });
   return [[r.net,r.netEq,r.f3],answer];
 }finally{w.terminate();URL.revokeObjectURL(url)}
}"""


# Analytic unperforated lining on a pyramid. One interval is removed at
# the base by the floor. The opposite slope clips another at the vertex.
def pyramid_check(page,q):
    for w,h,d,mm in [(720,680,600,25),(660,350,800,15),(864,770,484,45)]:
        measured=page.evaluate("""([q,w,h,d,mm])=>{
           const s={...q.shape29,kind:'tower',vent:false,w,h,d,a:60,n:8};
           const p={...q,shape29:s,w:w+2*q.t,h:h+2*q.t,d:d+2*q.t,fill:'1',vent:false,
                    cut:0,diam:0,ventMin:0,ventDia:0,driverDepth:0,depth:0,contour29:null};
           const layer={mm,phi:90,sigma:10500};
           const layout=keys=>foamShape29.layout({...p,foam20:Object.fromEntries(keys.map(k=>[k,layer]))});
           const a=irisShape29.calc(p);
           return [layout(['back']),layout(['left','right']).faces,layout(['right']).faces,
                   foamShape29.shell(a,p).map(f=>f.wall)]
        }""",[q,w,h,d,mm])
        layer,sides,single,walls=measured
        assert sorted(walls)==['back','bottom','front','left','right'],walls
        a=d/2
        length=math.hypot(h,a)
        high=h-mm*a/length
        low=mm*max(0,h*h-a*a)/(2*a*length)
        area=w*length*(high**2-low**2)/(2*h*h*1e6)
        assert math.isclose(area,layer["area"],abs_tol=1e-8),(area,layer)
        assert math.isclose(area*mm*.1,layer["solid"],abs_tol=1e-8)
        # The first sheet owns the joint. The second reaches only up to
        # the first sheet's inner face. Each side alone has the same area.
        b=w/2
        slope=math.hypot(h,b)
        high=h-mm*b/slope
        low=mm*max(0,h*h-b*b)/(2*b*slope)
        def side(prior):
            return d*slope*(high**2-(low+prior*slope/(2*b))**2)/(2*h*h*1e6)
        assert math.isclose(sides['left'],side(0),abs_tol=1e-8),sides
        assert math.isclose(single['right'],side(0),abs_tol=1e-8),single
        assert math.isclose(sides['right'],side(mm),abs_tol=1e-8),sides
    print("Pyramid side mapping, analytic rear lining and displacement OK",flush=True)


# The vertex indices of the smooth sphere are not valid indices into the
# assembled faces after a second mounting pad. Erase each interior polygon
# separately so the oracle does not need the painter's projected hull.
CELLS = """q=>{
 const c=document.createElement('canvas'); c.width=c.height=288;
 const g=c.getContext('2d',{willReadFrequently:true});
 const layer={mm:25,phi:94,sigma:10500};
 const data=[];
 for(const kind of ['tower','taper','tetra','sphere']){
   const s={...q.shape29,kind,w:830,h:600,d:574,a:60,n:8,vent:false};
   if(kind==='sphere')Object.assign(s,{pad:18,cuts29:{right:0,top:6},headFacet:'top'});
   const [x,y,z]=irisShape29.raw(s).span,t=q.t;
   const p={...q,shape29:s,w:x+2*t,h:y+2*t,d:z+2*t};
   const a=irisShape29.calc(p),shell=foamShape29.shell(a,p);
   if(!a.cells||shell.some(f=>!['front','back','left','right','bottom','top'].includes(f.wall)))throw Error(kind);
   for(const [yaw,pitch] of [[1.05,.34],[-2.15,-.54],[0,0],[Math.PI/2,0],[0,-Math.PI/2]]){
     const ca=Math.cos(yaw),sa=Math.sin(yaw),se=Math.sin(pitch),ce=Math.cos(pitch);
     const k=254/Math.hypot(p.w,p.h,p.d);
     const P=(x,y,z)=>[144+k*(ca*(x-p.w/2)+sa*(z-p.d/2)),
       144+k*(ce*(y-p.h/2)+se*(sa*(x-p.w/2)-ca*(z-p.d/2)))];
     const polygons=a.cells.map(f=>{
       const v=new Path2D();for(const pt of f.under)v.lineTo(...P(...pt));v.closePath();return v
     });
     const alpha=()=>g.getImageData(0,0,288,288).data.filter((v,i)=>i%4===3&&v>30).length;
     for(const fill of ['1','2','3','4']){
       const foam20=fill==='1'?{back:layer,left:layer,right:layer}:null;
       g.clearRect(0,0,288,288);
       foamPaint20({...p,fill,foam20},g,P,k,sa,se,ca,ce,0);
       const n=alpha();
       g.save();g.globalCompositeOperation='destination-out';g.lineWidth=2.5;
       for(const v of polygons){g.fill(v);g.stroke(v)}
       g.restore();
       data.push([kind,yaw,pitch,fill,n,alpha()])
     }
   }
 }
 return data
}"""


def test(page):
    loc = page.locator

    def button(name):
        page.get_by_role("button", name=name, exact=True).click()

    page.click("#iwProject")
    page.click("#iwClose")
    page.click("#sealed")
    button("Выбор формы и импорт STL / STEP")
    loc("#sokind").select_option("wedge")
    loc("#sovent").select_option("0")
    for field, value in [("w", 440), ("h", 374), ("d", 480), ("a", 60)]:
        control = loc("#so" + field)
        control.fill(str(value))
        control.press("Tab")
    page.click("#soapply29")
    button("Наполнение")
    page.evaluate("""()=>{
        const paint=foamShape29.paint;
        window.paintedFill=[];
        foamShape29.paint=(p,...args)=>{
           paintedFill.push([p.shape29.kind,p.fill]);return paint(p,...args)
        }
    }""")
    for level in ("2", "3", "4"):
        page.click("#amount10_" + level)
        expect(loc("#xray")).to_have_attribute("aria-pressed", "true")
        page.wait_for_function(
            "level=>paintedFill.some(([k,v])=>k==='wedge'&&v===level)", arg=level)
    q = params(download(page))
    assert q["fill"] == "4"
    report = page.evaluate("""q=>['1','2','3','4'].map(fill=>{
        const r=simulate({...q,fill});return [r.gross,r.net,r.netEq,r.qa]
    })""", q)
    gross = 440 * 374 * 480 * .8 / 1e6
    for (volume, net, eq, loss), gain, qa in zip(
            report, (1, 1.04, 1.08, 1.2), (100, 50, 10, 5)):
        assert math.isclose(volume, gross, rel_tol=1e-10)
        assert math.isclose(net, gross-q["disp"]-q["brace"], rel_tol=1e-10)
        assert math.isclose(eq, net*gain, rel_tol=1e-10) and loss == qa
    print("Wedge", gross, "L, calibrated gamma and Qa OK", flush=True)

    page.click("#fm20open")
    page.click('[data-foamwall="back"]')
    expect(loc("#fm20area")).to_contain_text("Площадь с вырезами")
    page.click("#fm20apply")
    data = download(page)
    lined = params(data)
    assert "liningAir29" not in lined
    # A full-thickness sheet on this rear slope loses a triangular end
    # allowance of thickness * tan(slope) measured along the sheet.
    mm = lined["foam20"]["back"]["mm"]
    length = math.hypot(374, 192) - mm * 192/374
    area = 440 * length / 1e6
    measured = page.evaluate("q=>simulate(q).foamCalc20", lined)
    assert math.isclose(measured["area"], area, abs_tol=1e-8), measured
    assert math.isclose(measured["solid"], area*mm*.005, abs_tol=1e-8)
    ui, worker = page.evaluate(WORKER, lined)
    assert all(math.isclose(x, y, rel_tol=1e-10) for x, y in zip(ui, worker))
    assert math.isclose(ui[0], report[-1][1]-measured["solid"], abs_tol=1e-8)
    label = loc("#keyNow").inner_text()
    page.click("#back22")
    assert not params(download(page)).get("foam20")
    page.click("#next22")
    reopen(page, data, label)
    print("Rear layer, displacement, worker, undo and save OK", flush=True)

    pyramid_check(page,q)
    cells=page.evaluate(CELLS,q)
    assert len(cells)==80
    for item in cells:
        assert item[-2]>10 and item[-1]==0,item
    print(len(cells),"section and coating checks on pyramids and a sphere with two extra pads")
    count = page.evaluate(SILHOUETTES, q)
    assert count == 31 * 2 * 4
    print(count, "material silhouettes inside varied cavities OK", flush=True)
    button("Корпус")
    button("Выбор формы и импорт STL / STEP")
    loc("#sokind").select_option("sphere")
    loc("#sow").fill("620")
    loc("#sow").press("Tab")
    loc("#sopadOn").check()
    loc("#sopad").fill("25")
    page.click("#soapply29")
    button("Наполнение")
    page.click("#amount10_2")
    page.click("#amount10_4")
    page.wait_for_function("()=>paintedFill.some(([k,v])=>k==='sphere'&&v==='4')")
    page.click("#fm20open")
    page.click("#fm20all")
    expect(loc("#fm20area")).to_contain_text("Эквивалентная площадь")
    page.click("#fm20apply")
    print("PASS sphere with pad, live section and lining chooser")


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser, Path("dist")) as page:
            test(page)
        browser.close()

