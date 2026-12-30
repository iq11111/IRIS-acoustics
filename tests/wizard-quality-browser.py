"""Offline D28-82 tests via the wizard and the normal menu. An optional folder receives screenshots."""
import argparse
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from browser import download


def build_sealed(page):
    page.click('#iwNext')
    page.click('[data-kind="sealed"]')
    page.click('#iwNext')
    page.click('#iwSkip')
    expect(page.locator('#iwNext')).to_have_text('Построить короб',timeout=30000)
    page.click('#iwNext')
    expect(page.locator('#iw20')).to_have_count(0)


def run(page, html, output):
    page.goto(html.resolve().as_uri())
    page.click('#iwClear')
    field = lambda name: page.locator('#iw_'+name)
    values = dict(fs=36, vas=38, re=3.2, sd=330, qts='.498', qes='.558')
    for k, value in values.items():
        field(k).fill(str(value))
    qms = field('qms')
    expected = .498*.558/(.558-.498)
    expect(qms).to_have_attribute('placeholder','≈ 4,631')
    expect(qms).to_have_attribute('aria-keyshortcuts','Enter')
    qms.focus()
    qms.press('Tab')
    expect(qms).to_have_value('')
    page.click('#iwLang29')
    expect(qms).to_have_attribute('placeholder','≈ 4.631')
    qms.focus()
    qms.press('Enter')
    expect(qms).to_be_focused()
    expect(qms).to_have_attribute('data-quality-origin','calculated')
    expect(qms).to_have_value('4.6314')
    expect(page.locator('#iwLive')).to_contain_text('calculated')
    if output:
        page.screenshot(path=output/'D28-82-EN-enter.png')
    qms.fill('13.32')
    qms.click()
    expect(qms).to_have_value('13.32')
    expect(qms).to_have_attribute('data-quality-origin','entered')
    page.click('#iwLang29')
    field('qes').fill('.39')
    field('qts').fill('.38')
    qms.click()
    expect(qms).to_have_value('13.32')
    qms.fill('')
    expect(qms).to_have_attribute('placeholder','≈ 14,82')
    field('qes').fill('.38')
    expect(qms).to_have_attribute('placeholder','—')
    qms.click()
    expect(qms).to_have_value('')
    expect(page.locator('#iwLive')).to_contain_text('Qts должна быть меньше')
    field('qts').fill('.498')
    field('qes').fill('.558')
    qms.click()
    expect(qms).to_have_value('4,6314')
    expect(qms).to_have_attribute('data-quality-origin','calculated')
    if output:
        page.screenshot(path=output/'D28-82-RU-click.png')
    build_sealed(page)
    data = download(page)
    saved = json.loads(data)
    params = saved['params']
    assert params['qms'] == expected and expected != float('4.6314')
    assert saved['qualityR8']['inputs']['qms'] == dict(value=expected,origin='calculated')
    # Import in a clean browser context. A no-op loader must not accidentally
    # pass by finding the project that was active before the file was opened.
    fresh = page.context.browser.new_context(offline=True,viewport=dict(width=1350,height=950))
    page = fresh.new_page()
    qms = page.locator("#iw_qms")
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda e:errors.append(str(e)))
    page.goto(html.resolve().as_uri())
    page.click('#iwClose')
    assert 'qualityR8' not in json.loads(download(page))
    with page.expect_file_chooser() as fc:
        page.click('[data-menu="0"]')
        page.click('#menu20 [data-do="open"]')
    fc.value.set_files(dict(name='R8-quality.json',mimeType='application/json',buffer=data))
    loaded = json.loads(download(page))
    assert loaded['qualityR8'] == saved['qualityR8'] and loaded['params']['qms'] == expected
    page.click('[data-menu="0"]')
    page.click('#menu20 [data-do="new"]')
    page.click('#iwProject')
    expect(qms).to_have_attribute('data-quality-origin','calculated')
    expect(qms).to_have_value('4,6314')
    # Existing full T/S records remain unchanged when accepting a redundant
    # arithmetic Q hint. Use the built-in documented synthetic 36 Hz example.
    page.click('#iwClear')
    page.click('#iwMore')
    page.click('#tsExample')
    page.click('#tsApply')
    expect(page.locator('#iw_qts')).to_have_value('')
    build_sealed(page)
    baseline = json.loads(download(page))
    assert baseline['params']['tsData'] and baseline['params']['tsData']['raw']['fs'] == 36
    page.click('[data-menu="0"]')
    page.click('#menu20 [data-do="new"]')
    page.click('#iwProject')
    expect(page.locator('#iw_qts')).to_have_value('')
    page.click('#iw_qts')
    expect(page.locator('#iw_qts')).to_have_attribute('data-quality-origin','calculated')
    build_sealed(page)
    accepted = json.loads(download(page))
    assert accepted['params']['tsData'] == baseline['params']['tsData']
    assert accepted['qualityR8']['inputs']['qts']['origin'] == 'calculated'
    print(json.dumps(dict(product=html.name, input=saved['qualityR8'], exactQms=expected,
                          chromium=page.context.browser.version),ensure_ascii=False))
    assert not errors, errors
    fresh.close()


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('html', type=Path)
    parser.add_argument('--out', type=Path)
    args=parser.parse_args()
    if args.out:
        args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
        page=b.new_page(offline=True,viewport=dict(width=1350,height=950))
        page.set_default_timeout(12000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        run(page,args.html,args.out)
        assert not errors, errors
        b.close()
