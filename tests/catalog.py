import sys,os,json,math
from pathlib import Path
from browser import HTML
from playwright.sync_api import sync_playwright,expect

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
 p=b.new_page(viewport={'width':1500,'height':980},offline=True)
 errors=[]
 p.set_default_timeout(45000);p.on('pageerror',lambda e:(errors.append(str(e)),print('ERR',e)))
 p.on('request',lambda r:errors.append('unexpected web request') if r.url.startswith('http') else None)
 p.goto(Path(sys.argv[1] if len(sys.argv)>1 else Path("dist")/HTML).resolve().as_uri())
 el=p.locator;cl=lambda s:el(s).click()
 expect(el('#iw20')).to_be_visible();cl('#iwSample')
 print("Catalog",el("#found").inner_text(),el("#results").inner_text()[:180])
 # A partial entry must never retain values from the previous selection.
 hits=el('#results button[data-row]')
 expect(hits).to_have_count(137)
 el('#src').select_option(label='Замеры IRIS')
 expect(hits).to_have_count(72)
 el('#catKind').select_option(label='Сабвуфер')
 expect(hits).to_have_count(23)
 el('#catReady').check()
 expect(hits).to_have_count(22)
 el('#catKind').select_option(value='')
 expect(hits).to_have_count(68)
 el('#query').fill('25gdn3')
 expect(hits).to_have_count(1)
 expect(hits).to_contain_text('25 гдн')
 el('#query').fill('нет-этой-модели')
 cl('#catReset')
 expect(hits).to_have_count(137)
 data=json.loads(Path(sys.argv[1] if len(sys.argv)>1 else Path("dist")/HTML).read_text(encoding="utf-8").split('<script>const catalog = ',1)[1].split(';</script>',1)[0])
 passport=data[73:]
 assert len(passport)==64 and len({d["url"] for d in passport})==59
 for maker,count in (("JBL",11),("НОЭМА",21),("SEAS",12),("Eminence",20)):
  btn=el(f'#icBrands [data-factory="{maker}"]')
  btn.click()
  expect(hits).to_have_count(count)
  expect(btn).to_have_attribute('aria-pressed','true')
  expect(el('#src')).to_have_value('Заводской паспорт')
  expect(el('#results .icSource')).to_have_count(count)
 el('#src').select_option(label='Заводской паспорт')
 el('#catReady').check()
 expect(hits).to_have_count(len(passport))
 for ohms in ('2 Ом','4 ohm','2Ω'):
  el('#query').fill('JBL S2-1024 '+ohms)
  expect(hits).to_have_count(1)
  expect(hits).to_contain_text('SSI '+ohms[0]+' Ом')
 el('#query').fill('noema 200gdn37-8')
 expect(hits).to_have_count(2)
 cl('#icBrands [data-factory=JBL]')
 cl('#catReset')
 expect(hits).to_have_count(137)
 opened=blocked=specs=0
 for pos,i in enumerate([*range(73,len(data)),*range(73)]):
  d=data[i]
  if pos:cl('#iwSample')
  if d.get('url'):
   anchor=el('#results .icSource').nth(i-73)
   expect(anchor).to_have_attribute('href',d['url'])
   expect(anchor).to_have_attribute('target','_blank')
   expect(anchor).to_have_attribute('rel','noopener noreferrer')
  expect(hits.nth(i)).to_contain_text(d['name'])
  hits.nth(i).click()
  expect(el('#iw20 [data-w="name"]')).to_have_value(d['name'])
  vals=el('#iw20 [data-w]').evaluate_all('(xs)=>Object.fromEntries(xs.map(x=>[x.dataset.w,x.value]))')
  for key in ('fs','re','sd','le','vas','qms','qes','qts','pe','xmax'):
   field=vals.get(key,'').replace(',','.')
   if key==d.get('derived22') or key not in d:
    assert not field,(d['name'],key,field)
   else:
    assert field and math.isclose(float(field),d[key],abs_tol=1e-7),(d['name'],key,field,d[key])
  if d.get('url'):
   expect(el('#iwSource a')).to_have_attribute('href',d['url'])
   expect(el('#iwSource')).to_contain_text(d['name'])
   assert '≈' in el('#iw_qts').get_attribute('placeholder'),d['name']
   if 'dia' in d:expect(el('#iwSource')).to_contain_text('Sd ≈')
   if 'travelPP' in d:expect(el('#iwSource')).to_contain_text('IEC 268-5')
   specs+=1
   if specs%10==0:print('Datasheets',specs,flush=True)
  if d.get('notice'):expect(el('#iwSource')).to_contain_text(d['notice'])
  if d['source']=='Синтетический пример':break
  cl('#iwNext')
  at=el('#iw20 [aria-current=step]')
  if not d.get('fs') or 'Phoenix Sport 300' in d['name']:
   expect(at).to_contain_text('Динамик')
   expect(el('#iwErr')).to_contain_text('Fs' if not d.get('fs') else 'Qts')
   blocked+=1
   if 'Phoenix Sport 300' in d['name']:
    el('#iw_qts').fill('')
    cl('#iw_qts')
    cl('#iwNext')
    expect(at).to_contain_text('Оформление')
    cl('#iwBack')
  else:
   expect(at).to_contain_text('Оформление')
   opened+=1
   cl('#iwBack')
 assert (opened,blocked,specs)==(132,4,64)
 print('Catalog wizard checks',opened,'advanced,',blocked,'require input',flush=True)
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
