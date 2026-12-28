"""Toolbar and physical brace rendering on an L-shaped port, via visible controls."""
from pathlib import Path
import os
import sys
from browser import local_app, download, params
from playwright.sync_api import expect, sync_playwright


def tick(page):
    page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")


def verify(page):
    page.click("#iwProject")
    page.click("#iwClose")
    page.click("#vented")
    field=page.locator("#dims")
    expect(field).to_be_visible()
    expect(page.locator("#resizeBox, #simpleToggle")).to_have_count(0)
    expect(page.locator(".plotHead")).to_be_hidden()
    assert page.evaluate("document.getElementById('explode').nextElementSibling.id==='xray'")
    for w in (1500,393,1280):
        page.set_viewport_size(dict(width=w,height=880))
        tick(page)
        rect=field.bounding_box()
        for i in range(2):
            field.click()
            tick(page)
            assert field.bounding_box()['width']==rect['width']
            assert field.evaluate("e=>['none','normal'].includes(getComputedStyle(e,'::before').content)")
        explode=page.locator('#explode').bounding_box()
        cut=page.locator('#xray').bounding_box()
        assert abs(explode['y']-cut['y'])<3 and 0<=cut['x']-explode['x']-explode['width']<=10
    page.click('[data-menu="1"]')
    expect(page.locator("#menu20")).not_to_contain_text("Инженерный вид")
    expect(page.locator("#menu20")).not_to_contain_text("Простой вид")
    expect(page.locator("#menu20")).to_contain_text("Импорт замеров")
    page.keyboard.press("Escape")
    page.get_by_role("button", name="Порт", exact=True).first.click()
    page.click("#elbow")
    page.click("#ribBtn")
    expect(page.locator("#joinRib")).to_have_count(0)
    expect(page.locator("#v_ribH")).to_have_count(0)
    q=params(download(page))
    assert q["rib"]
    boards=page.evaluate("""q=>{
      const boards=[],faces=BraceGeometry.contacts(q,boards);
      return {kinds:boards.map(b=>b.kind),counts:Object.values(faces).map(r=>r.length)}
    }""",q)
    assert {"shelf","riser","rib"}<=set(boards["kinds"]) and max(boards["counts"])>=2
    # Observe the real 2D context. A dashed strip with a round cap created an
    # imaginary overlap at the corner and a disc on the secondary wall.
    page.evaluate("""()=>{
      const ctx=document.querySelector('#wall3d').getContext('2d'),old=ctx.stroke;
      window.contactCaps=[];window.solidsDrawn=[];window.bareFrames=-1;
      const button=document.querySelector('#wallBare'),fill=ctx.fillRect;
      ctx.fillRect=function(x,y,w,h){
        if(bareFrames>=0 && button.getAttribute('aria-pressed')==='false' &&
           x===0 && y===0 && w===this.canvas.clientWidth && h===this.canvas.clientHeight)
          bareFrames++;
        return fill.apply(this,arguments)
      };
      const sample=document.createElement('canvas').getContext('2d');
      const colors=['#fff0c1db','#d6f1ff9c'].map(s=>{sample.strokeStyle=s;return sample.strokeStyle});
      ctx.stroke=function(...args){
        if(this.getLineDash().length)contactCaps.push(this.lineCap);
        if(colors.includes(this.strokeStyle))solidsDrawn.push(this.strokeStyle);
        return old.apply(this,args)
      }
    }""")
    page.click("#wallsTab")
    expect(page.locator("#wallOverlay")).to_contain_text("Сейчас")
    box=page.locator("#wall3d").bounding_box()
    x,y=box["x"]+box["width"]*.22,box["y"]+box["height"]*.18
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+42,y+20)
    page.mouse.up()
    tick(page)
    assert page.evaluate("contactCaps.length && contactCaps.every(c=>c==='butt')")
    assert page.evaluate("new Set(solidsDrawn).size===2")
    button=page.locator("#wallBare")
    expect(button).to_have_text("С рёбрами")
    width=button.bounding_box()['width']
    # Leaving the canvas schedules one last frame with the ribs still enabled.
    # Exercise that path and start counting at the real click, before onclick.
    button.evaluate("""b=>b.addEventListener('click',()=>{
      contactCaps.length=0;solidsDrawn.length=0;bareFrames=0
    },{capture:true,once:true})""")
    button.hover()
    tick(page)
    button.click()
    tick(page)
    expect(button).to_have_text("Без рёбер")
    assert button.bounding_box()['width']==width
    expect(page.locator("#wallOverlay")).to_contain_text("Без рёбер")
    assert page.evaluate("bareFrames > 0"), "The bare canvas did not repaint"
    assert page.evaluate("!contactCaps.length && !solidsDrawn.length")
    button.click()
    tick(page)
    assert page.evaluate("new Set(solidsDrawn).size===2")
    bare_states(page,button,width)
    assert q==params(download(page))
    ortho_history(page)
    print("Controls at 393/1280/1500, flat glue lines, 3D port and rib, reversible comparison OK")



def bare_states(page,button,width):
    for _ in range(2):
        for label in ("С рёбрами","Без рёбер"):
            page.mouse.move(0,0)
            expect(button).to_have_text(label)
            # Sample after the hover transition has ended in both themes.
            button.evaluate("e=>Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{}))).then(()=>true)")
            tick(page)
            state=button.evaluate("""e=>[e.offsetWidth, getComputedStyle(e,'::before').content,
              getComputedStyle(e,'::after').content,getComputedStyle(e).backgroundColor,
              getComputedStyle(e).boxShadow]""")
            assert state==[round(width),'none','none','rgba(0, 0, 0, 0)','none'],state
            button.click()
        page.click("#theme12")
        tick(page)
    print("Comparison, both themes and states. No pseudo-element, background or shadow")


def plate_modes(page):
    # Independent SI reference. Dimensions from the flat cutting blanks,
    # simply supported rectangular plates with no perforations or stiffeners.
    import math
    q=params(download(page))
    a=q["nosov26"]
    b=a["t"]
    t=b/1000
    inner_w=a["w"]-2*b
    inner_h=a["height"]-2*b
    blanks=[(inner_h,a["g"]),(a["w"],a["g"]),(inner_h,inner_w),(a["f"]-b,inner_w),(a["c"],inner_w)]
    c=t*math.sqrt(q["elastic"]*1e9/(12*q["density"]*(1-q["nu"]**2)))
    expected=[math.pi/2*c*((1000/u)**2+(1000/v)**2) for u,v in blanks]
    rows=page.locator(".oplate29 b")
    expect(rows).to_have_count(5)
    visible=[float(r.split()[0].replace(',','.')) for r in rows.all_inner_texts()]
    assert all(abs(m-n)<=.5001 for m,n in zip(visible,expected)),(visible,expected)
    expect(rows.first.locator("xpath=../..")).to_contain_text("Вырез, рёбра, крепления и масса головки не учтены")
    expect(page.locator("#wallBare")).to_be_hidden()
    print("ORTHO",b,"mm, f11",visible,"Hz")
    return q


def ortho_history(page):
    page.click("#modelTab")
    page.click("#go20_box")
    if not page.locator("#nosov26").is_visible():
        page.get_by_role("button",name="Корпус",exact=True).first.click()
    page.click("#nosov26")
    expect(page.locator("#orthoScene27")).to_be_visible()
    page.click("#wallsTab")
    q=plate_modes(page)
    page.click("#modelTab")
    field=page.locator("#o27_t")
    expect(field).to_be_visible()
    field.fill(str(q["nosov26"]["t"]+1))
    field.press("Tab")
    tick(page)
    page.click("#wallsTab")
    q2=plate_modes(page)
    assert q2["nosov26"]["t"]==q["nosov26"]["t"]+1
    page.click("#backup21")
    expect(page.locator("#b21msg")).to_contain_text("Сохранено в браузере",timeout=35000)
    page.locator("#b21list summary").first.click()
    page.locator("#b21list .b21step").nth(1).click()
    expect(field).to_have_value(str(q["nosov26"]["t"]))
    with page.expect_download() as saved:
        page.click("#b21json")
    assert params(saved.value.path().read_bytes())==q
    page.keyboard.press("Escape")
    page.reload()
    expect(page.locator("#orthoScene27")).to_be_visible()
    assert params(download(page))==q
    page.click("#wallsTab")
    assert plate_modes(page)==q
    print("ORTHO previous revision, JSON and restart OK")

if __name__=="__main__":
    assert __debug__
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,Path(sys.argv[1]) if len(sys.argv)>1 else Path("dist")) as page:
            verify(page)
        browser.close()
