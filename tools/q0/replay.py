"""Three short, version-independent reproductions. No full suite, no page patches."""
# SPDX-License-Identifier: AGPL-3.0-only
import hashlib, json, math, os, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __debug__:
    raise SystemExit("Do not disable assertions")
PINS = [
    ('0d57feb3dd58f902fa10179b4773092988a9da14','e5d7630967fe4067042d3706daaa06ef8c3978a4993107f23daa0e495ba79a6b'),
    ('03965becd6f521d9bdb88ad53cc1c0286b4093ab','c04634edbed195aaeaa5d679afc9a2f032ea8daefa8bed6882c8fb0ec509ddc4')]
def saved(p):
    p.click('[data-menu="0"]')
    with p.expect_download() as a:
        p.click('#menu20 [data-do="save"]')
    return json.loads(a.value.path().read_bytes())['params']
def tick(p):
    p.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
def run(p):
    click, fill, val=p.click,p.fill,p.input_value
    click('#iwClear')
    click('#iwUnit')
    fill('#iw_rated21','4')
    fill('#iw_watts','25')
    click('#iwUnit')
    volts=val('#iw_volts')
    assert float(volts.replace(',','.'))==10
    fill('#iw_volts','')
    click('#iwUnit')
    v={'voltage_Vrms':volts,'wattsAfterClearing':val('#iw_watts')}
    click('#iwClear')
    click('#iwMore')
    click('#tsText')
    fill('#tsRaw','TS Parameters File\nFs = 36 Hz\nQms = 5\nQes = 0.45\nRe = 3.8 ohm\nSd = 330 cm²\nVas = 0,0582 м³')
    click('#tsParse')
    tick(p)
    vas={'text':'0,0582 м³','display_L':val('#ts_vas'),'applicable':p.is_enabled('#tsApply')}
    click('#tsBack')
    click('#iwProject')
    click('#iwClose')
    click('#vented')
    p.get_by_role('button',name='Порт',exact=True).first.click()
    click('#elbow')
    first=saved(p)
    assert first['slot'] and first['floor'] and first['bend']
    click('#sideLeft22')
    tick(p)
    confirm=p.locator('#keepElbow29').is_visible()
    if confirm:
        click('#keepElbow29')
    last=saved(p)
    side=dict(prompt=confirm,originalLength_mm=first['pl'],length_mm=last['pl'],side=last.get('side22'),
              bend=last['bend'],unchanged=first==last)
    return {'YT-01':v,'IR169':vas,'YT-07':side}
def main(old,current,out):
    result=[]
    with sync_playwright() as pw, pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None) as b:
        for (commit,sha),name in zip(PINS,(old,current)):
            f=Path(name).resolve(strict=True)
            assert hashlib.sha256(f.read_bytes()).hexdigest()==sha
            with b.new_context(offline=True,service_workers='block',viewport=dict(width=1500,height=980)) as ctx:
                p=ctx.new_page()
                errors=[]
                p.on("pageerror",lambda err:errors.append(str(err)[:100]))
                p.on('request',lambda r:errors.append('unexpected request') if r.url.split(':')[0] not in ['file','about','blob','data'] else None)
                p.set_default_timeout(16000)
                t=time.perf_counter()
                p.goto(f.as_uri())
                outcome=run(p)
                assert not errors,errors
                result.append(dict(commit=commit,sha256=sha,chromium=b.version,elapsed_s=round(time.perf_counter()-t,3),results=outcome))
                print(outcome,flush=True)
    a,c=[x['results'] for x in result]
    assert a['YT-01']['wattsAfterClearing']=='25' and c['YT-01']['wattsAfterClearing']==''
    assert a['IR169']['applicable'] and c['IR169']['applicable']
    def liters(item):return float(item['IR169']['display_L'].replace(',','.'))
    assert math.isclose(liters(a),.0582,rel_tol=1e-10) and math.isclose(liters(c),58.2,rel_tol=1e-10)
    assert not a['YT-07']['prompt'] and not a['YT-07']['bend'] and a['YT-07']['side']=='left'
    assert c['YT-07']['prompt'] and c['YT-07']['unchanged'] and c['YT-07']['bend']
    Path(out).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
if __name__=='__main__':
    main(*sys.argv[1:])
