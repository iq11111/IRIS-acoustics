#!/usr/bin/env python3
"""IR-169. Three UI routes x 36 synthetic T/S cases. No external files or services.

Run python3 tests/vas-import.py [chromium|firefox|webkit] [optional-new-report.json].
"""
import hashlib, json, math, os, sys
from pathlib import Path

from browser import HTML, PREVIEW, local_app, download, params
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[2]).resolve() if len(sys.argv)>2 else None
if out and out.exists(): raise FileExistsError(out)
PIN = hashlib.sha256((root/"dist"/HTML).read_bytes()).hexdigest()
label = f"{PREVIEW['release']} Preview №{PREVIEW['build']}"
header="TS Parameters File\nFs = 36 Hz\nQms = 5\nQes = 0.45\nRe = 3.8 ohm\nSd = 330 cm²\n"
scans=[('58.2 L',58.2),('0,0582 m³',58.2),('0,0582 м³',58.2),('2 ft³',2*(.3048**3)*1e3),('2 vague',None),('58200 см³',58.2),
 ('0.0582м^3',58.2),('58.2',58.2),('5.82e4 мл',58.2),('58200000 mm³',58.2),('58,2 дм³',58.2),('1000 in^3',(.0254**3)*1e6),('2,5 литра',2.5),('58,2 cm²',None),('4 см³/Вт',None),('2 m³\nVas = 2L',None),
 ('0,0582 м³ Qes = 0.45',58.2),('58200 cc',58.2)]
cases=[('Vas = '+s,v) for s,v in scans]+[('Vas [м³] = 0.0582',58.2),('Vas (m³) 0.0582 m³',58.2),('Vas [м³] 0.0582 л',None),('Fs;Vas [см³];Sd\n36;58200;330',58.2),('Fs\tVas\tSd\n36\t0,0582 м³\t330',58.2),('Vas,Fs,Sd\n58.2,36,330',58.2),('Fs;Vas [unknown];Sd\n36;58.2;330',None),('Vas (L) = 58,2',58.2),
 ('Vas;0,0582;м³',58.2),('Vas = 0,0582, м³',58.2),('Vas;0,0582;vague',None),
 ('Vas\t0,0582\tм³',58.2),('Vas = 58.2 L ; Sd = 330 cm2',58.2),
 ('Vas=58200 см^3',58.2),('Vas = 58.2 L/Hz',None),('Vas [л] = 58,2 л',58.2),
 ('Vas = 2 cu ft',2*(.3048**3)*1e3),('Vas = 0.0582 ㎥',58.2)]
report=dict(hash=PIN,cases=[],header=header,uitests=[])
def inputfile(s):
 return {'name':'test.txt','mimeType':'text/plain','buffer':s.encode()}
def val(s):
 return None if not s else float(s.replace(',','.'))
def check(w,target):
 assert math.isclose(val(w),target,rel_tol=1e-10,abs_tol=1e-10),(w,target)
def paste(p,s):
 if p.locator('#tsPaste').is_hidden():p.click('#tsText')
 p.fill('#tsRaw',s)
 expect(p.locator('#tsApply')).to_be_disabled()
 p.click('#tsParse')
def browsercheck(p,mode,i,s,target):
 if i==0: print('Start',mode,len(cases),flush=True)
 ok=target!=None
 if mode=='open':
  if not ok:p.evaluate("document.getElementById('toast').hidden=true")
  p.set_input_files('#file',inputfile(header+s))
  if not ok:
   expect(p.locator('#toast')).to_be_visible()
   error=p.inner_text('#toast');assert 'Vas' in error,error
   expect(p.locator('#tsMeter')).to_be_hidden()
   return dict(mode=mode,src=s,expected_L=None,error=error)
  expect(p.locator('#tsMeter')).to_be_visible()
 else:
  p.click('#iwClear');p.click('#iwMore')
  if mode=='paste':paste(p,header+s)
  elif mode=='txt':p.set_input_files('#tsRead',inputfile(header+s))
  p.wait_for_function("() => document.querySelector('#ts_vas').value || document.querySelector('#tsFileError').textContent")
 shown=p.input_value('#ts_vas');err=p.inner_text('#tsFileError')
 assert p.is_enabled('#tsApply')==ok,(shown,err,p.inner_text('#tsNotes')[:170])
 wizard=None
 if ok:
  check(shown,target)
  assert not err
  for k,v in dict(fs=36,qms=5,qes=.45,re=3.8,sd=330).items():check(p.input_value('#ts_'+k),v)
  if mode!='open':
   p.click('#tsApply');wizard=p.input_value('#iw20 [data-w=vas]');check(wizard,target)
  else:p.click('#tsBack')
 else:
  assert 'Vas' in err and not shown,(err,shown)
  p.click('#tsBack')
 return dict(mode=mode,src=s,expected_L=target,text=shown,error=err,entered_L=val(wizard))
with sync_playwright() as pw:
 engine=sys.argv[1] if len(sys.argv)>1 else 'chromium'
 assert engine in ['chromium','firefox','webkit']
 b=getattr(pw,engine).launch(**({'executable_path':os.getenv('CHROMIUM_PATH')} if engine=='chromium' else {'executable_path':pw.webkit.executable_path} if engine=='webkit' else {}))
 report['engine']=engine;report['version']=b.version
 if engine=='webkit':
  # WebKit's offline emulation also denies access to file streams.
  from contextlib import contextmanager
  @contextmanager
  def local_app(b,folder):
   c=b.new_context(viewport={'width':1500,'height':980})
   attempts=[];errors=[]
   c.route('**/*',lambda route:route.continue_() if route.request.url.split(':')[0] in ('file','blob','data','about') else route.abort())
   c.on('request',lambda r:attempts.append(r.url.split(':')[0]))
   p=c.new_page();p.on('pageerror',lambda e: errors.append(str(e)))
   p.on('websocket',lambda v:attempts.append('websocket'))
   try:
    p.goto((folder/HTML).as_uri())
    expect(p.locator('#iw20')).to_be_visible()
    expect(p.locator('#iwCam24')).to_have_count(0)
    yield p
    assert not errors and set(attempts)<={'file','data','blob','about'},(errors,attempts)
   finally:c.close()
 for mode in ('paste','txt','open'):
  with local_app(b,root/'dist') as p:
   p.set_default_timeout(15000)
   assert label in p.title()
   expect(p.locator('#iw20 .iwHead small')).to_have_text('IRIS '+label)
   expect(p.locator('#iwVas8')).to_contain_text('Vas')
   if mode=='open':
    p.click('#iwProject');p.click('#iwClose')
    before=params(download(p))
   for i,(s,v) in enumerate(cases):report['cases'].append(browsercheck(p,mode,i,s,v))
   if mode=='open':assert before==params(download(p))
 for language in ('ru','en'):
  with local_app(b,root/'dist') as p:
   p.set_viewport_size(dict(width=393,height=844))
   if language=='en':p.click('#iwLang29')
   expect(p.locator('html')).to_have_attribute('lang',language)
   expect(p.locator('#iwVas8')).to_contain_text('datasheet' if language=='en' else 'паспортом')
   p.click('#iwClear');p.click('#iwMore')
   paste(p,header+'Vas = 58.2 L')
   expect(p.locator('#tsApply')).to_be_enabled()
   paste(p,header+'Vas = 2 vague')
   expect(p.locator('#tsApply')).to_be_disabled()
   check(p.input_value('#ts_vas'),58.2)
   msg=p.locator('#tsFileError');msg.scroll_into_view_if_needed()
   rect=msg.bounding_box()
   assert 'Vas' in msg.inner_text() and rect and rect['x']>=-1 and rect['x']+rect['width']<395,(msg.inner_text(),rect)
   if language=='en':assert 'was not imported' in msg.inner_text(),msg.inner_text()
   report['uitests'].append(dict(lang=language,error=msg.inner_text(),readable=True,previousDisabled=True,correctable=True))
   paste(p,header+'Vas = 0,061 м³')
   expect(p.locator('#tsApply')).to_be_enabled()
   p.click('#tsApply');check(p.input_value('#iw20 [data-w=vas]'),61)
 b.close()

assert len(report['cases'])==3*36 and len(report['uitests'])==2
if out:
 with out.open('x',encoding='utf8') as f: json.dump(report,f,ensure_ascii=False,indent=2)
print("IR-169 OK",engine,report["version"],len(report["cases"]),"checks and",len(report['uitests']),"narrow screens")
