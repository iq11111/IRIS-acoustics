"""Preview appearance checks through the file UI. The acoustic reference is unchanged."""
import json
import math
import os
import sys
from pathlib import Path
from importlib import import_module

from playwright.sync_api import expect, sync_playwright
from browser import local_app, params, download, reopen

shape = import_module("driver-shape")


def face(page, angle, elevation=.12):
    canvas=page.locator('#d21Canvas')
    canvas.press("Home")
    box=canvas.bounding_box()
    page.mouse.move(ox:=box["x"]+box["width"]/2, oy:=box["y"]+box["height"]/2)
    page.mouse.down()
    page.mouse.move(ox+(.98-angle)/.011,oy+(elevation-.23)/.009)
    page.mouse.up()
    shape.tick(page)
    # The rear ventilation bore should be visible in the centre of the
    # projected motor. A final full flange layer would cover this point.
    return canvas.evaluate("""c=>{
      const g=c.getContext('2d'), q=c.width/c.clientWidth;
      const pixel=[...g.getImageData(c.width/2,c.height/2-9*q,1,1).data];
      const data=g.getImageData(0,0,c.width,c.height).data;
      let h=0;
      for(let j=0;j<data.length;j+=4)h=Math.imul(h^data[j],16777619);
      return [h,pixel]
    }""")


def inspect(page):
    page.click("#iwProject")
    page.click("#iwClose")
    doc=shape.demonstration(json.loads(download(page)))
    doc["params"].update(sd=118,ventDia=27,disp=.85,driverDepth=89,depth=89,
                         diam=177.8,cut=151,magMaterial="ferrite",blMode="baseline")
    shape.opening(page,doc)
    reference=download(page,'csv')
    ui=page.locator
    for kind in ['round','57','69','square']:
        page.click("#go20_speaker")
        if kind!='round':
            page.click("#d21Frame")
            if kind=='square':
                page.click("#fr_square")
            else:
                page.click("#fr_oval")
                page.click("#fr_"+kind)
                expect(ui("#fr_"+kind)).to_have_attribute("aria-pressed","true")
                assert not ui("#frAdvanced29").evaluate('e=>e.open')
                page.click("#frAdvanced29 summary")
                page.select_option("#fr_basket","stamped")
                assert ui('#fr_frameW').input_value().replace(',','.')==dict(zip(('57','69'),('177.8','228.6')))[kind]
            page.click("#fr_apply")
        page.click("#s9_materials")
        # Only the cone finish and metal choices change here. Mounting and
        # displacement are held at each shape's reference values.
        page.select_option("#cone9","paper")
        page.select_option("#basket29","stamped")
        page.select_option("#magMaterial","ferrite")
        before=download(page,"csv")
        if kind=="round":
            assert before==reference
        paper=face(page,.24)[0]
        page.select_option("#cone9","heavy")
        expect(ui("#heavyCone29")).to_be_visible()
        assert face(page,.24)[0]!=paper
        folded=face(page,2.1)[0]
        page.select_option("#basket29","cast")
        cast=face(page,2.1)[0]
        assert folded!=cast
        page.select_option("#magMaterial","neo")
        assert cast!=face(page,2.1)[0]
        _,pixel=face(page,math.pi,0)
        assert max(pixel[:3])<27 and pixel[3]==255,(kind,pixel)
        assert before==download(page,"csv"),kind
        saved=download(page)
        data=params(saved)
        assert json.loads(saved)['schemaVersion']==2
        assert data["sd"]==118 and data["coneMaterial"]=="heavy" and data["magMaterial"]=="neo"
        assert data["basket29"]=="cast"
        if kind in ("57","69"):
            rim=data["contour29"]["frame"]
            assert [rim["w"],rim["h"]]=={"57":[177.8,127],"69":[228.6,152.4]}[kind]
        shape.opening(page,json.loads(saved))
        assert params(download(page))==data
        print(kind, "front/back, vented pole, basket, magnetic finish, CSV and persistence OK",flush=True)
    page.set_viewport_size(dict(width=393,height=852))
    page.click("#go20_speaker")
    page.click("#d21Frame")
    page.click("#fr_oval")
    page.click("#fr_57")
    assert ui("#shapeDriver29").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    page.click("#fr_custom")
    assert ui("#frAdvanced29").evaluate('e=>e.open')
    assert ui("#fr_frameW").evaluate('e=>document.activeElement===e')
    page.click("#fr_close")
    page.set_viewport_size(dict(width=1500,height=980))
    doc["params"]["sd"]=300
    shape.opening(page,doc)
    page.click("#go20_speaker")
    page.click("#d21Frame")
    page.click("#fr_oval")
    page.click("#fr_57")
    expect(ui("#fr_apply")).to_be_disabled()
    expect(ui("#frStatus29")).to_contain_text('Sd')
    page.click("#fr_close")
    assert params(download(page))['sd']==300
    print("Nominal size never overwrites Sd. Custom and 393 px controls OK")


if __name__=="__main__":
    assert __debug__
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else 'dist')) as page:
            inspect(page)
        browser.close()
