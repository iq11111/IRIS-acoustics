"""The three shared assertions run in the normal suites and on unmodified historical HTML.
Compatibility mode avoids unrelated labels, drawing controls and later input widgets.
"""
# SPDX-License-Identifier: AGPL-3.0-only
import hashlib
import json
import math
import os
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright
from browser import download, params

HEADER = "TS Parameters File\nFs = 36 Hz\nQms = 5\nQes = 0.45\nRe = 3.8 ohm\nSd = 330 cm²\n"
VAS = "Vas = 0,0582 м³"
FAIL = 17


class WrongValue(AssertionError):
    """Only this exception can count as a measured regression. Infrastructure fails separately."""
    def __init__(self, code, actual):
        super().__init__(code, actual)
        self.code, self.actual = code, actual


def measure(page, selector):
    x = float(page.input_value(selector).replace(',', '.'))
    assert math.isfinite(x)
    return x


def clear_volts(page):
    """Start with the wizard in watts. End in watts after clearing the converted voltage."""
    page.fill('#iw_rated21', '4')
    page.fill('#iw_watts', '25')
    page.click('#iwUnit')
    volts = measure(page, '#iw_volts')
    assert math.isclose(volts, 10, rel_tol=1e-10), volts
    page.fill('#iw_volts', '')
    expect(page.locator('#iw_volts')).to_have_value('')
    page.click('#iwUnit')
    expect(page.locator('#iw_watts')).to_be_visible()
    value = page.input_value('#iw_watts')
    obs = dict(R_ohm=4, power_W=25, voltage_Vrms=volts, after_W=value)
    if value != '':
        raise WrongValue('STALE_WATTS', obs)
    return obs


def open_elbow(page):
    for pick in ('#iwProject', '#iwClose', '#vented'):
        page.click(pick)
    page.get_by_role('button', name='Порт', exact=True).first.click()
    page.click('#elbow')
    return download(page)


def left_without_consent(page, raw):
    """Use the saved project, not a control label, to establish an actual conversion."""
    q = params(raw)
    assert q['bend'] and q['slot'] and q['floor'] and q['pl'] > q['d']
    page.click('#sideLeft22')
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
    keep = page.locator('#keepElbow29')
    confirm = keep.is_visible()
    if confirm:
        expect(page.locator('#modalContent')).to_contain_text('левой стенки')
        keep.click()
    after = params(download(page))
    obs = dict(prompt=confirm, original_mm=q['pl'], final_mm=after['pl'], side=after.get('side22'),
               bend=after['bend'], unchanged=q == after)
    if not confirm and not after['bend'] and after.get('side22') == 'left' and after['pl'] != q['pl']:
        raise WrongValue('SILENT_STRAIGHT_SLOT', obs)
    assert confirm and q == after, obs
    return obs


def paste(page, text):
    if page.locator('#tsPaste').is_hidden():
        page.click('#tsText')
    page.fill('#tsRaw', text)
    expect(page.locator('#tsApply')).to_be_disabled()
    page.click('#tsParse')


def check_volume(page):
    expect(page.locator('#tsApply')).to_be_enabled()
    shown = measure(page, '#ts_vas')
    obs = dict(raw=VAS, expected_L=58.2, displayed_L=shown, applicable=True)
    if not math.isclose(shown, 58.2, rel_tol=1e-10, abs_tol=1e-10):
        raise WrongValue('VAS_UNIT', obs)
    return obs


def run_case(page, trace):
    if trace == 'YT-01':
        page.click('#iwClear')
        page.click('#iwUnit')
        return clear_volts(page)
    if trace == 'YT-07':
        return left_without_consent(page, open_elbow(page))
    if trace == 'IR169':
        page.click('#iwClear')
        page.click('#iwMore')
        paste(page, HEADER + VAS)
        return check_volume(page)
    raise ValueError(trace)


def historical(trace):
    # Opt-in only. Dispatch from the exact selected test. Non-zero on a wrong value,
    # even if the caller happens to be looking at a known broken revision.
    if sys.argv[1:2] != ['--q1-history']:
        return
    if not __debug__ or len(sys.argv) != 4:
        raise RuntimeError('Expected --q1-history HTML NEW-RESULT, Python assertions on')
    path = Path(sys.argv[2]).resolve(strict=True)
    out = Path(sys.argv[3])
    if out.exists():
        raise FileExistsError(out)
    result = dict(trace=trace, test=Path(sys.argv[0]).name,
                  htmlSHA256=hashlib.sha256(path.read_bytes()).hexdigest())
    with sync_playwright() as pw, pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None) as b:
        result['engine'] = b.version
        with b.new_context(offline=True, service_workers='block', viewport=dict(width=1500, height=980)) as ctx:
            page = ctx.new_page()
            faults = []
            page.on('pageerror', lambda exc: faults.append(str(exc)[:150]))
            page.on('websocket', lambda _: faults.append('websocket'))
            page.on('request', lambda req: faults.append('network') if req.url.split(':')[0]
                    not in ('file', 'blob', 'data', 'about') else None)
            page.set_default_timeout(45000)
            page.goto(path.as_uri())
            expect(page.locator('#iw20')).to_be_visible()
            try:
                result.update(status='pass', observed=run_case(page, trace))
            except WrongValue as error:
                result.update(status='fail', code=error.code, observed=error.actual)
            assert not faults, faults
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False)+'\n', encoding='utf8')
    print(json.dumps(result, ensure_ascii=False))
    raise SystemExit(FAIL if result['status']=='fail' else 0)
