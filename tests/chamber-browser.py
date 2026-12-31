"""Full, file:// only. Real editor, action history, downloads and built-in worker."""
import json,math,os,sys
from importlib import import_module
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser import local_app,download
ema=import_module("ema-browser")
bp=import_module("bp-review")
dist=Path(sys.argv[1] if len(sys.argv)>1 else "dist")
out=Path(os.environ["IRIS_3D_EXAMPLES"]) if "IRIS_3D_EXAMPLES" in os.environ else None


def check_worker(page,spec,ref):
    result=page.evaluate("""async ([q,reference])=>{
        const body=document.querySelector('#flexCode13').textContent;
        const url=URL.createObjectURL(new Blob([body],{type:'text/javascript'}));
        const w=new Worker(url);
        try{
          let requestId=0;
          function run(input) {
            const ticket={requestId:++requestId,projectRevision:requestId===1?7:8};
            return new Promise((done,reject)=>{
              const t=setTimeout(()=>reject(Error('worker timeout')),15000);
              w.onerror=e=>{clearTimeout(t);reject(Error(e.message))};
              w.onmessage=({data})=>{
                clearTimeout(t);
                if(JSON.stringify(ticket)!==JSON.stringify(data.ticket))return reject(Error('ticket mismatch'));
                done(data);
              };
              w.postMessage({type:'chambers-si/1',input,ticket});
            });
          }
          const a=await run(q),b=await run({...q,heads:[]}),c=await run(q);
          return [a.type,JSON.stringify(a.result)===reference,b.type,b.code,b.path,JSON.stringify(c.result)===reference];
        }finally{w.terminate();URL.revokeObjectURL(url)}
    }""",[spec,ref])
    assert result==["chambers-response/1",True,"chambers-error/1","CARDINALITY","heads",True],result


def variant(info,kind):
    q=info["params"]
    # 3C starter used 2*t+1.12*diam and 2*t+1.14*diam rounded up.
    # R7 keeps the current external box on switching if it fits. Pin the
    # historical fixture dimensions here, after testing that live project.
    assert q['diam']==316 and q['t']==18 and q['bp22']['rear']==290
    q.update(w=470,h=390,d=397,x=235,y=195)
    if kind=="cut":
        q.update(cut=0)
    else:
        def oval(w,h):
            return dict(kind='ellipse',w=w,h=h,r=0)
        frame=dict(frame=oval(320,240),cut=oval(284,212),cone=oval(260,193),angle=0,
                   bolts=dict(mode='mid',count=8,x=302,y=227,dia=5,start=0),motor=None)
        q.update(diam=320,h=310,d=415,cut=284,y=155,contour29=frame,refVolume=3)
    return info


def scenario(page,order):
    page.set_default_timeout(15000)
    assert "3D BP" in page.title()
    for name in ["iwProject","iwClose","bp"+str(order)+"22","go20_box"]:
        page.click("#"+name)
    label=page.locator("#bp3dNetwork")
    ru="БП4 · один выход" if order==4 else "БП6 · параллельные выходы"
    en="BP4 · one outlet" if order==4 else "BP6 · parallel outlets"
    expect(label).to_be_visible()
    expect(label).to_contain_text(ru)
    for text in [en,ru]:
        page.click("#irisLang29")
        ema.tick(page)
        expect(label).to_contain_text(text)
    old=download(page,"csv")
    loss=page.locator(".bp22loss")
    if not loss.evaluate("e=>e.open"):
        loss.locator("summary").click()
    bp.input_number(page,"#bp22_qf",10.375)
    ema.tick(page)
    curve=download(page,"csv")
    assert curve!=old
    raw=download(page)
    info=json.loads(raw)
    q=info["params"]
    assert q["bp22"]["qf"]==10.375
    assert not q["stiffeners"] and q["isobaric"]=="single" and q["thermal"]=="cold"
    page.keyboard.press("Control+z")
    ema.tick(page)
    assert download(page,"csv")==old
    page.keyboard.press("Control+Shift+z")
    ema.tick(page)
    assert download(page,"csv")==curve
    ema.load(page,raw)
    assert download(page,"csv")==curve
    assert json.loads(download(page))["params"]==q
    # Reconstruct only this fixture's explicitly checked geometrical conditions
    # from the plain saved file. Never access an editor closure or patch app code.
    ref=page.evaluate("""data=>{
       const s=ProjectInputs2.prepare(data);
       const extras={frontInset_mm:(s.mount==='front'?s.flange:0)+s.xmax,
         rearInset_mm:Math.max(0,s.depth-s.t)+s.ventMin,frontRibs_L:0,rearRibs_L:0};
       const input=ChamberProject.fromEffective(s,extras);
       return JSON.stringify(ChambersSI.solve(input));
    }""",q)
    r=json.loads(ref)
    network=r["network"]
    assert network["topology"]==("bp4" if order==4 else "bp6-parallel")
    check_worker(page,network,ref)
    table=ema.read(curve)
    assert len(table)==len(r["rows"])==513
    assert not r["applicability"]["validatedByMeasurement"]
    count=0
    for t,row in zip(table,r["rows"],strict=True):
        h=row["heads"][0]
        ema.near(t[0],row["frequency_Hz"])
        ema.near(t[1],row["relative_dB"])
        ema.near(t[2],row["spl_dB"])
        ema.near(t[3],math.hypot(*row["impedance_ohm"]))
        ema.near(t[4],1000*h["displacementPeak_m"])
        ema.near(t[5],max(d["velocityPeak_m_s"] for d in row["ducts"]))
        ema.near(t[6],h["coilReLoss_W"])
        ema.phase(t[7],row["transferPhase_rad"])
        ema.near(t[8],1000*row["delay_s"])
        ema.phase(t[9],row["impedancePhase_rad"])
        assert len(t)==(13 if order==4 else 16)
        for i,(port,source) in enumerate(zip(row["ducts"],row["radiation"],strict=True)):
            ema.near(t[10+i*3],port["velocityPeak_m_s"])
            ema.near(t[11+i*3],source["spl_dB"])
            ema.phase(t[12+i*3],source["phase_rad"])
        count+=len(t)
    name="bp"+str(order)
    if out:
        out.mkdir(parents=True,exist_ok=True)
        (out/(name+"-v29.json")).write_bytes(raw)
        (out/(name+".csv")).write_bytes(curve)
        (out/(name+"-si.json")).write_text(json.dumps(network,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    if order==4:
        for item,expected in [("cut","32,6 Гц — 107,5 Гц"),("oval","36,3 Гц — 121,6 Гц")]:
            # 3C reference obtained from the saved file with QL=10.375, not the initial 7.
            obj=variant(json.loads(raw),item)
            assert obj["params"]["bp22"]["qf"]==10.375
            ema.load(page,json.dumps(obj).encode())
            expect(page.locator("#bp22band")).to_contain_text(expected)
            expect(label).to_be_visible()
            if item=="cut":
                expect(label).to_contain_text("Вырез не задан")
            reloaded=json.loads(download(page))
            assert reloaded["params"]["cut"]==obj["params"]["cut"]
            assert ("contour29" in reloaded["params"])==("contour29" in obj["params"])
            if item=="oval":
                assert reloaded["params"]["contour29"]==obj["params"]["contour29"]
            assert len(ema.read(download(page,"csv")))==513
            print("legacy",item,expected,"OK",flush=True)
    if order==6:
        # Never let an unknown route enter the v29 default parallel BP6.
        incompatible=json.loads(raw)
        incompatible["params"]["bp22"].update(topology="bp6-series",ducts=[{"from":"rear","to":"front"}])
        supplied=json.dumps(incompatible,ensure_ascii=False).encode("utf8")
        page.click('[data-menu="0"]')
        with page.expect_file_chooser() as job:
            page.click('#menu20 [data-do="open"]')
        job.value.set_files(dict(name="future.json",mimeType="application/json",buffer=supplied))
        expect(page.locator("#editionNotice10")).to_contain_text("параллельный БП6")
        with page.expect_download() as saved:
            page.click("#original10")
        assert supplied==saved.value.path().read_bytes()
        page.click("#dismiss10")
        assert json.loads(download(page))["params"]==q
        assert download(page,"csv")==curve
        print("unsupported BP topology: byte-exact original, previous project and CSV intact",flush=True)
        doc=json.loads(raw)
        v=doc["params"]
        v.update(w=634,driverDepth=36,depth=36,x=317)
        v["bp22"].update(dr=85,lr=293,qr=10.375,extra=3)
        ema.load(page,json.dumps(doc).encode())
        expect(page.locator("#bp22band")).to_contain_text("полное гашение")
        rows=ema.read(download(page,"csv"))
        assert len(rows)==513 and all(r[1]==r[2]==-240 and r[3]>0 and r[10]>0 and r[13]>0 for r in rows)
        v["angle"]=30
        ema.load(page,json.dumps(doc).encode())
        expect(page.locator("#bp22band")).not_to_contain_text("гашение")
        assert max(r[2] for r in ema.read(download(page,"csv")))>0
        print("BP6: full cancellation on the axis and off-axis recovery OK",flush=True)
    print(name,"RU/EN, undo/redo, file re-open, worker (good/bad/good), CSV",count,"values",flush=True)


if __name__=="__main__":
    if not __debug__:
        raise RuntimeError("Assertions required")
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        print("Chromium",browser.version,flush=True)
        for order in [4,6]:
            with local_app(browser,dist) as handler:
                scenario(handler,order)
        browser.close()
