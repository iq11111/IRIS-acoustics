"""Offline BP4/BP6 regression. python3 tests/bp-review.py [dist]"""
import os
from pathlib import Path
import sys
from browser import HTML, local_app, params, download, reopen
from playwright.sync_api import expect, sync_playwright

DIST = Path(sys.argv[1] if len(sys.argv)>1 else os.environ.get("IRIS_TEST_DIR","dist"))


def point(page, name, delta=None):
    canvas=page.locator("#model3d")
    # Camera reset and switching into section mode request a repaint.
    # Read the projection for the frame that actually receives the drag.
    page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
    a=canvas.evaluate("(c,k)=>c.bp29Anchors[k]", name)
    assert a, name
    b=canvas.bounding_box()
    x,y=a["pt"][0]+b["x"],a["pt"][1]+b["y"]
    if delta is None:
        page.mouse.click(x,y)
        return
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+delta*a["vec"][0],y+delta*a["vec"][1],steps=2)
    page.mouse.up()
    page.wait_for_function("(k)=>Math.abs(document.querySelector('#model3d').bp29Anchors[k.name].value-k.value)<1.6",
                           arg={"name":name,"value":a["value"]+delta})
    return a["value"]


def pins(page):
    return page.locator("#model3d").evaluate("(c)=>c.bp29Anchors")


def input_number(page,selector,value):
    field=page.locator(selector)
    field.fill(str(value))
    field.press("Tab")


def geometry(page,order):
    page.click("#bp"+str(order)+"22")
    for item in ["viewOptions","dims","explode","xray","magnet","resetCam","wallsTab"]:
        expect(page.locator("#"+item)).to_be_visible()
    page.wait_for_function("()=>document.querySelector('#model3d').bp29Anchors?.divider")
    assert ("lr" in pins(page))==(order==6)
    assert "Камеры и трубы" not in page.locator("body").inner_text()
    page.click("#resetCam")
    point(page,"left",36)
    point(page,"right",38)
    start=pins(page)
    original=params(download(page))
    point(page,"divider",18)
    after=pins(page)
    # Compare the stored span exactly, then both displayed widths independently.
    # Adding SI projections back in mm loses one ulp at 326 + 276.09999999999997.
    changed_box=params(download(page))
    assert (original["w"],original["t"])==(changed_box["w"],changed_box["t"])
    for anchors,box in ((start,original),(after,changed_box)):
        w,t,rear=box["w"]/1000,box["t"]/1000,box["bp22"]["rear"]/1000
        assert anchors["w"]["value"]==box["w"]
        assert anchors["left"]["value"]==rear*1000
        assert anchors["right"]["value"]==(w-2*t-t-rear)*1000
        assert anchors["divider"]["value"]==box["bp22"]["rear"]+box["t"]
    assert after["left"]["value"]>start["left"]["value"] and after["right"]["value"]<start["right"]["value"]
    assert after["left"]["cap"]!=start["left"]["cap"] and after["right"]["cap"]!=start["right"]["cap"]
    for key in ["h","d"]:
        point(page,key,40)
    for key in ["lf"]+(["lr"] if order==6 else []):
        before=pins(page)
        point(page,key,-53)
        changed=pins(page)
        assert before["divider"]["value"]==changed["divider"]["value"]
        assert before[key]["cap"]!=changed[key]["cap"]
        if order==6:
            other="lf" if key=="lr" else "lr"
            assert before[other]["value"]==changed[other]["value"]
        page.keyboard.press("Control+z")
        page.wait_for_function("(a)=>document.querySelector('#model3d').bp29Anchors[a.k].value===a.v",
                               arg={"k":key,"v":before[key]["value"]})
        point(page,key)
        input_number(page,"#bp29num",5000)
        expect(page.locator("#bp29apply")).to_be_disabled()
        input_number(page,"#bp29num",204.5)
        page.click("#bp29apply")
        page.wait_for_function("(k)=>document.querySelector('#model3d').bp29Anchors[k].value===204.5",arg=key)
    # At the inherited 916.1 mm depth a 31 L chamber would be narrower
    # than the tube and its clearances. Check the refusal, then use the
    # original reference depth (380 mm plus the 40 mm drag) for this target.
    if pins(page)["d"]["value"]>900:
        unchanged=params(download(page))
        point(page,"right")
        page.click("#bp29target")
        input_number(page,"#bp22target",31)
        expect(page.locator("#bp22apply")).to_be_disabled()
        expect(page.locator("#bp22test")).not_to_be_empty()
        page.keyboard.press("Escape")
        assert params(download(page))==unchanged
    point(page,"d")
    input_number(page,"#bp29num",420)
    page.click("#bp29apply")
    page.wait_for_function("()=>document.querySelector('#model3d').bp29Anchors.d.value===420")
    point(page,"right")
    page.click("#bp29target")
    input_number(page,"#bp22target",31)
    page.click("#bp22apply")
    page.wait_for_function("()=>document.querySelector('#model3d').bp29Anchors.right.cap.includes('31,00')")
    expect(page.locator("#resizeBox")).to_have_count(0)
    page.wait_for_function("()=>document.querySelector('#model3d').bp29Anchors.w")
    point(page,"w",50)
    page.click("#explode")
    page.click("#explode")
    page.click("#wallsTab")
    expect(page.locator("#bp29plate")).to_contain_text("мкм")
    page.click("#wallAdd")
    expect(page.locator("#wallNumbers")).to_contain_text("1 шт.")
    page.click("#modelTab")
    saved=download(page)
    q=params(saved)
    assert len(q["stiffeners"])==1 and q["bp22"]["order"]==order
    assert q["bp22"]["lf"]==204.5 and (order==4 or q["bp22"]["lr"]==204.5)
    reopen(page,saved,page.locator("#keyNow").inner_text())
    print("BP",order,"drag, exact length, limits, litres, undo, partition, rib, save/reopen OK",flush=True)
    return q


def room(page,order):
    page.click("#go20_space")
    for k in ["music","room","furniture","contour","floor"]:
        expect(page.locator('[data-do="'+k+'"]:visible')).to_have_count(1)
    page.click('[data-do="room"]:visible')
    expect(page.locator("#r9Spl")).to_contain_text("дБ SPL",timeout=60000)
    input_number(page,"#r9Order",3)
    page.click("#r9Single")
    page.check("#r9Heat")
    page.check("#r9Base")
    expect(page.locator("#r9FieldState")).to_contain_text("порядок 3",timeout=60000)
    spl=page.locator("#r9Spl")
    first=spl.inner_text()
    input_number(page,"#r9X",0.9)
    expect(spl).not_to_have_text(first,timeout=30000)
    page.click("#r9Listener")
    second=spl.inner_text()
    input_number(page,"#r9Y",3.1)
    expect(spl).not_to_have_text(second,timeout=30000)
    expect(spl).to_contain_text("дБ SPL")
    print("BP",order,"position check",first,second,spl.inner_text(),flush=True)
    page.click("#r9Save")
    for k,ok in [("furniture","frSave"),("contour","labCsv"),("floor","labCsv")]:
        page.click('[data-do="'+k+'"]:visible')
        expect(page.locator("#"+ok)).to_be_enabled(timeout=90000)
        if k=="furniture":
            expect(page.locator("#frFlat")).not_to_be_checked()
            expect(page.locator("#frStatus")).not_to_contain_text("Ошибка")
        if k=="floor":
            expect(page.locator("body")).to_contain_text("качание по ширине",timeout=60000)
        print("BP",order,k,"OK",flush=True)
        page.keyboard.press("Escape")

def analytical():
    # Reuse the trusted local build loader and the synthetic fixture from
    # physics.cjs. Validate the Green function against the on-axis and
    # asymmetric path lengths used by the enclosure, then a reflected map
    # against direct superposition of individual monopoles.
    import subprocess
    fixture=Path(__file__).with_name("physics.cjs").read_text(encoding="utf-8")
    fixture=fixture[:fixture.index("const pr =")]
    fixture=fixture.replace("script('const DW29='),","between('const Field10=(()=>{','\\n})();')+'\\n})();',script('const DW29='),")
    fixture=fixture.replace("Maze,Room9,bp22Solve","Maze,Room9,Field10,bp22Solve")
    fixture=fixture.replace("    script('function simulate(p) {'),","    'const performance={now:()=>0};',script('function simulate(p) {'),")
    script=r"""
for(const order of [4,6]){
  let maxDB=0,maxDeg=0,maxMap=0;
  for(const angle of [0,27,-35]){
    const p={...bandpass(order),angle,dist:1.75};
    const sample=bp22Solve(p).rows.filter((r,i)=>i%20===0&&r.f<290);
    const drive=bp22Solve({...p,angle:0,dist:1},sample.map(a=>a.f));
    const s={x:2,y:1,z:1},a=angle*Math.PI/180;
    const room={w:4,d:5,h:3,sources:[s],listener:{x:s.x+p.dist*Math.sin(a),y:s.y+p.dist*Math.cos(a),z:1},order:0};
    const out=Room9.simulate(drive,room);
    out.rows.forEach((v,i)=>{
      const r=sample[i];
      maxDB=Math.max(maxDB,Math.abs(v.spl+20*Math.log10(2)-r.spl),Math.abs(v.spl-v.direct));
      const d=(v.phase-r.phase)+360*v.f*p.dist/p.speed;
      maxDeg=Math.max(maxDeg,Math.abs(d-360*Math.round(d/360)));
    });
    const k=drive.rows.findIndex(v=>v.f>41),r=drive.rows[k];
    assert.equal(r.bpPorts.length,order===6?2:1);
    const reflected={...room,order:3,listener:{x:1,y:3,z:1}};
    const map=Field10.compute(drive,reflected,{cols:5,rows:6,f:r.f,z:1});
    const v=Room9.simulate(drive,reflected).rows[k];
    maxMap=Math.max(maxMap,Math.abs(map.values[16]-v.spl));
    let re=0,im=0;
    for(const port of r.bpPorts){
      const one=Room9.simulate({rows:[{f:r.f,spl:r.spl,phase:0}]},{...reflected,sources:[{...s,x:s.x+port.dx}]}).rows[0];
      const mag=10**(one.spl/20),phi=one.phase*Math.PI/180;
      re+=mag*(port.re*Math.cos(phi)-port.im*Math.sin(phi));
      im+=mag*(port.re*Math.sin(phi)+port.im*Math.cos(phi));
    }
    assert.ok(Math.abs(v.spl-20*Math.log10(Math.hypot(re,im)))<1e-8);
  }
  console.log('BP',order,{maxDB,maxDeg,maxMap});
  assert.ok(maxDB<1e-8&&maxDeg<1e-8&&maxMap<1e-4);
}
"""
    subprocess.run(["node","-",str(DIST/HTML)],input=fixture+script,text=True,check=True)

def capture(page):
    page.evaluate("""() => {
      const proto=CanvasRenderingContext2D.prototype,c=document.querySelector('#model3d');
      c.probe={arcs:[],text:[],lines:[]};
      for(const k of ['arc','lineTo','moveTo','fillText','roundRect','clearRect']){
        const call=proto[k];
        proto[k]=function(...a){
          if(this.canvas===c){
            const r=c.probe;
            if(k==='clearRect') c.probe={arcs:[],text:[],lines:[]};
            if(k==='arc'&&[4.7,6.5,8,5.4].includes(a[2]))r.arcs.push(a.slice(0,3));
            if(k==='roundRect')r.rect=a.slice(0,4);
            if(k==='fillText'&&/Ø|L /.test(a[0]))r.text.push([a.slice(0,3),r.rect,this.measureText(a[0]).width]);
            if((k==='lineTo'||k==='moveTo')&&this.getLineDash().length>0)r.lines.push(a);
          }
          return call.apply(this,a);
        }
      }
    }""")
def probe(page):
    return page.locator("#model3d").evaluate("(e)=>e.probe")

def reflex(page):
    page.click("#vented")
    page.get_by_role("button",name="Порт",exact=True).first.click()
    capture(page)
    page.click("#xray")
    canvas=page.locator("#model3d")
    def ready():
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
    for d in [90,100]:
        input_number(page,"#v_pd",d)
        ready()
        v=probe(page)
        x,y,_=next(a for a in reversed(v["arcs"]) if a[2]==4.7)
        b=canvas.bounding_box()
        page.mouse.move(b["x"]+x,b["y"]+y)
        ready()
        labels=probe(page)["text"]
        text,rect,width=next(l for l in labels if l[0][0]=="Ø "+str(d)+" мм")
        assert 15<rect[2]-width<18
    input_number(page,"#v_pl",252)
    for old,new in [(252,157),(157,252)]:
        page.mouse.move(2,2)
        ready()
        v=probe(page)
        assert not any("L " in t[0][0] for t in v["text"])
        (x0,y0),(x,y)=v["lines"][-2:]
        b=canvas.bounding_box()
        page.mouse.move(x+b["x"],y+b["y"])
        page.mouse.down()
        page.mouse.move(x0+(x-x0)*new/old+b["x"],y0+(y-y0)*new/old+b["y"],steps=2)
        ready()
        v=probe(page)
        print("Port drag",old,"to",new,flush=True)
        assert any(t[0][0]=="L "+str(new)+" мм" for t in v["text"])
        assert float(page.locator("#v_pl").input_value())==new
        canvas.evaluate("e=>e.probe={arcs:[],text:[],lines:[]}")
        page.mouse.up()
        ready()
        assert not any("L " in t[0][0] for t in probe(page)["text"])
    print("Port diameter and cursor length OK",flush=True)


if __name__=="__main__":
    analytical()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        for order in (6,4):
            with local_app(browser,DIST) as page:
                page.set_default_timeout(45000)
                page.click("#iwProject")
                page.click("#iwClose")
                q=geometry(page,order)
                room(page,order)
        with local_app(browser,DIST) as page:
            page.set_default_timeout(45000)
            page.click("#iwProject")
            page.click("#iwClose")
            reflex(page)
        browser.close()

