"""Check opaque text on solid CSS layers in both themes. Excludes disabled controls and textures."""
import os
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright
from browser import local_app


def verify(page):
    loc=page.locator
    click=page.click
    click('#iwProject')
    click('#iwClose')
    def check(group,sel):
        results=loc(sel).evaluate_all("""aa=>{
         function lum([r,g,b]){
          const v=[r,g,b].map(x=>x/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
          return .2126*v[0]+.7152*v[1]+.0722*v[2]
         }
         const parse=s=>s.match(/[\\d.]+/g).map(Number);
         const paint=(v,b)=>v.slice(0,3).map((x,i)=>b[i]+(x-b[i])*(v[3]??1));
         function bg(e){
          if(!e)return [255,255,255];
          const c=parse(getComputedStyle(e).backgroundColor);
          return c.length===3?c:paint(c,bg(e.parentElement))
         }
         return aa.filter(e=>e.getClientRects().length&&!e.disabled).map(e=>{
          const c=getComputedStyle(e),b=bg(e),f=paint(parse(c.color),b);
          const l=lum(f),r=lum(b);
          return [e.id||e.textContent.slice(0,17),+((Math.max(l,r)+.05)/(Math.min(l,r)+.05)).toFixed(6),f.map(Math.round),b.map(Math.round),e.clientWidth,e.scrollWidth];
         })
        }""")
        assert results, group
        failed=[x for x in results if x[1]<4.5 or x[4]+1<x[5]]
        assert not failed,(group,failed)
        print(group,len(results),"controls, minimum contrast",min(x[1] for x in results))
    click('#go20_box')
    click('#vented')
    click('#iso29')
    for theme in ('light','dark'):
        if theme=='dark':click('#theme12')
        click('#go20_box')
        page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
        check('pair-'+theme,'#iso29,#isoPanel29 :is(input,select,span,small),.isoPolarity29,.isoConnection29 :is(dt,dd),#photo29,#resetCam')
        click('#photo29')
        expect(loc('#snapshot29 canvas')).to_be_visible(timeout=30000)
        check('photo-'+theme,'#snapTitle29,#snapSave29,#snapClose29')
        click('#snapClose29')
        click('[data-menu="4"]')
        check('view-'+theme,'#customStage31 input[type=text],#customStage31 label,#customStage31 button')
        page.keyboard.press('Escape')
        click('#go20_speaker')
        check('driver-'+theme,'#d21Frame')
        click('#d21Frame')
        check('editor-'+theme,'#shapeDriver29 :is(button,input,select),#shapeDriver29 :is(label span,.frHint29)')
        loc('#fr_close').hover()
        page.wait_for_timeout(210)
        check('hover-'+theme,'#fr_close')
        click('#fr_close')


if __name__ == "__main__":
    assert __debug__
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else "dist")) as page:
            verify(page)
        browser.close()
