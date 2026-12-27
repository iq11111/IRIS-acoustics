"""The photo is built from the real project, never a live canvas screenshot."""
from importlib import import_module
import os
from pathlib import Path
import struct
import sys

from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params

orbit = import_module("yt-camera")


def custom(page, value):
    page.click('[data-menu="4"]')
    expect(page.locator("#menu20 [data-look31],#menu20 [data-bg31='#ffffff']")).to_have_count(0)
    page.fill("#stageHex31",value)
    page.press("#stageHex31","Enter")
    expect(page.locator("#menu20")).to_be_hidden()
    assert page.evaluate("localStorage.getItem('iris.stage31')") == '#'+value.strip('#').lower()


def verify(page):
    page.click('#iwProject')
    page.click('#iwClose')
    q=params(download(page))
    custom(page,"#0A203F")
    page.click('#theme12')
    expect(page.locator('#stage')).to_have_css("background-color","rgb(10, 32, 63)")
    page.click('[data-menu="4"]')
    page.fill("#stageHex31","no")
    page.press("#stageHex31","Enter")
    expect(page.locator("#menu20")).to_be_visible()
    page.locator("#stagePick31").evaluate("c=>{c.value='#f0cdee';c.dispatchEvent(new Event('input',{bubbles:true}))}")
    expect(page.locator('#stage')).to_have_css("background-color","rgb(240, 205, 238)")
    page.click('[data-bg31="auto"]')
    expect(page.locator('#stage')).to_have_css("background-color","rgb(34, 50, 64)")
    page.click('[data-menu="4"]')
    expect(page.locator("#stagePick31")).to_have_value('#f0cdee')
    page.keyboard.press("Escape")
    assert params(download(page))==q
    custom(page,"30405b")

    # Instrument labels applied to the exported bitmap, independent of the UI strings.
    page.evaluate("""()=>{
      let real=CanvasRenderingContext2D.prototype.fillText;
      window.drawn29=[];
      window.locations29=[];
      CanvasRenderingContext2D.prototype.fillText=function(t,...args){
        if(this.canvas.closest('#snapshot29')){
           drawn29.push(t);locations29.push([t,args[0],args[1]])
        }
        return real.call(this,t,...args)
      }
    }""")
    for kind in orbit.KINDS:
        page.click('#'+kind)
        ortho=kind=='nosov26'
        stage=page.locator('#orthoScene27' if ortho else '#fold3d' if kind in ['qw','bh'] else '#model3d')
        expect(stage).to_be_visible()
        if ortho:
            custom(page,"30405b")
            expect(page.locator('#ortho27 .ov27')).to_have_css("background-color","rgb(48, 64, 91)")
        orbit.observe(stage)
        page.click('#resetCam')
        page.click('#xray')
        pose=orbit.read(page,stage)
        project=params(download(page))
        value=page.locator('#xray').get_attribute('aria-pressed')
        page.evaluate("drawn29.length=0")
        page.locator('#photo29').press('Enter')
        expect(page.locator('#snapshot29 canvas')).to_be_visible(timeout=18000)
        summary=page.locator('#snapshot29 canvas').get_attribute('aria-label')
        assert project['name'] in summary and 'NaN' not in summary and 'undefined' not in summary,summary
        assert 'Custom properties' not in summary
        if kind=='passive25':assert 'ПИ ×' in summary
        if ortho:
            assert 'ПИ ×' not in summary and 'Перегородка' in summary and 'Носова' in summary,summary
        labels=page.evaluate("drawn29")
        assert all(k in labels for k in ['Фасад','Сзади','Слева','Справа','РАСЧЁТНЫЙ SPL','Vas / Sd']),labels
        assert ('Без крышки' if project['fold'] else 'Разрез') in labels
        assert 'Нет расчёта для этой конфигурации' not in labels
        # Each of four side views and the cutaway must have pixels unlike the background.
        pixels=page.locator('#snapshot29 canvas').evaluate("""c=>{
          const g=c.getContext('2d');
          return [[56,270,800,824],[872,270,368,404],[1256,270,368,404],[872,690,368,404],[1256,690,368,404]].map(([l,t,w,h])=>{
            const d=g.getImageData(l+24,t+60,w-48,h-84).data;
            let n=0,base=0;
            for(let i=0;i<d.length;i+=4){
              if(d[i]===48&&d[i+1]===64&&d[i+2]===91)base++;
              if(Math.abs(d[i]-48)+Math.abs(d[i+1]-64)+Math.abs(d[i+2]-91)>34)n++;
            } return [base,n]
          })
        }""")
        assert all(a>500 and b>500 for a,b in pixels),(kind,pixels)
        with page.expect_download() as job:
            page.click('#snapSave29')
        png=job.value.path().read_bytes()
        assert png.startswith(b'\x89PNG\r\n\x1a\n') and struct.unpack('>II',png[16:24])==(1680,2160)
        page.keyboard.press("Escape")
        expect(page.locator('#snapshot29')).to_have_count(0)
        orbit.same(pose,orbit.read(page,stage),kind)
        assert page.locator('#xray').get_attribute('aria-pressed')==value
        assert params(download(page))==project
        print(kind,len(png),summary,flush=True)
    page.click('[data-enclosure27=sealed]')
    page.click('#iso29')
    page.select_option('#isoLayout29','face')
    for wire,title in [('series','Последовательно'),('parallel','Параллельно')]:
        page.select_option('#isoWire29',wire)
        page.evaluate('drawn29.length=locations29.length=0')
        page.click('#photo29')
        expect(page.locator('#snapshot29 canvas')).to_be_visible(timeout=18000)
        positions=page.evaluate('locations29')
        right=[(s,y) for s,x,y in positions if x>840 and 1120<y<1668]
        assert any(s==title for s,y in right),right
        assert any('Vas ' in s and 'Re ' in s for s,y in right),right
        assert all(y<1620 and '…' not in s for s,y in right),right
        assert any(s=='Сигнал' for s,y in right),right
        page.click('#snapClose29')
    page.click('#vented')
    page.reload()
    expect(page.locator('#stage')).to_have_css("background-color","rgb(48, 64, 91)")
    page.click('#irisLang29')
    page.set_viewport_size(dict(width=393,height=852))
    for selector in ["#photo29","#resetCam","#xray","#explode"]:
        b=page.locator(selector).bounding_box()
        assert 0<=b['x']<b['x']+b['width']<=393,(selector,b)
    page.click('#photo29')
    expect(page.locator('#snapshot29 canvas')).to_be_visible()
    expect(page.locator('#snapSave29')).to_have_text("Save PNG")
    assert page.locator('#snapshot29').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    page.click('#snapClose29')
    expect(page.locator('#photo29')).to_be_focused()
    print("Colours, download, live pose/parameters, restart, English, 393 px OK")


if __name__ == "__main__":
    assert __debug__
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else "dist")) as page:
            verify(page)
        browser.close()
