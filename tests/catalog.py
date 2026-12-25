import sys,os,json,math
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
 p=b.new_page(viewport={'width':1500,'height':980},offline=True)
 errors=[]
 p.set_default_timeout(8000);p.on('pageerror',lambda e:(errors.append(str(e)),print('ERR',e)))
 p.on('request',lambda r:errors.append('unexpected web request') if r.url.startswith('http') else None)
 p.goto(Path(sys.argv[1] if len(sys.argv)>1 else "dist/IRIS-29.1.html").resolve().as_uri())
 el=p.locator;cl=lambda s:el(s).click()
 expect(el('#iw20')).to_be_visible();cl('#iwSample')
 print("Catalog",el("#found").inner_text(),el("#results").inner_text()[:180])
 expect(el("#results button")).to_have_count(1)
 cl('#results button')
 def value(k):
  return el(f'#iw20 [data-w="{k}"]').input_value().replace(",",".")
 assert value("name")=="IRIS Demo 10" and float(value("fs"))==36 and float(value("vas"))==38
 cl('#iwClear');cl('#iwMore');cl('#tsExample')
 print("T/S",el("#tsName").input_value(),el("#tsNotes").inner_text()[:200])
 expect(el('#tsApply')).to_be_enabled()
 cl('#tsApply')
 print("Wizard",[(k,value(k)) for k in ("name","fs","qms","qes","vas","re","sd")])
 assert float(value("fs"))==36
 cl('#iwNext');cl('[data-kind="vented"]');cl('#iwNext');cl('#iwSkip')
 expect(el("#iwNext")).to_have_text("Построить короб",timeout=30000)
 cl('#iwNext');print("built",el("#keyNow").inner_text())
 cl('#bp622');expect(el('#keyNow')).to_contain_text("БП-6");cl('#compare');cl('#bp422')
 print("BP comparison",el('#keyNow').inner_text(),el('#keyOld').inner_text(),el('#graphValue').inner_text())
 expect(el('#keyNow')).to_contain_text("БП-4");expect(el('#keyOld')).to_contain_text('БП-6')
 cl('#go20_finish');cl('[data-do="cross23"]:visible')
 curves=[]
 for v in ('0','6','4'):
  el('#c23case').select_option(v)
  print(v,el('#c23base').inner_text(),'errors',el('#c23error').text_content()[:150],"faults",el('#c23fault').text_content()[:150])
  assert not el('#c23error').text_content().strip()
  print(el('#c23table tbody tr').first.inner_text()[:180])
  if v!='0':
   if not el('#c23package').is_visible():cl('#c23protocol summary')
   with p.expect_download() as item:cl('#c23package')
   data=json.loads(item.value.path().read_bytes())
   assert all(not x['curves'] for x in data['programs'])
   cur=data['current'];pts=cur['points'];print(cur['kind'],cur['speaker'],len(pts),pts[:1],max(pts,key=lambda a:a[1]))
   assert len(pts)>20 and all(math.isfinite(x) and math.isfinite(y) for x,y in pts)
   curves.append(pts)
 assert curves[0]!=curves[1] and not errors,errors
 print('PASS')
 b.close()
