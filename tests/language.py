"""RU / EN in the actual offline app. Test without a network or user files."""
from pathlib import Path
import os, re, sys
from browser import local_app, download, params
from playwright.sync_api import sync_playwright, expect


def run(page, mobile=False):
    el, click = page.locator, page.click
    if mobile:
        page.set_viewport_size(dict(width=390, height=844))
    def onscreen(selector):
        box = el(selector).bounding_box()
        assert box and 0 <= box['x'] < box['x']+box['width'] <= page.viewport_size['width']+1, (selector,box)
    expect(el('#iwLang29')).to_have_text('EN')
    expect(el('#iwLang29')).to_have_css('background-color','rgb(8, 109, 112)')
    expect(el('#iwLang29')).to_have_css('color','rgb(255, 255, 255)')
    onscreen('#iwLang29')
    click('#iwLang29')
    expect(el('html')).to_have_attribute('lang','en')
    expect(el('#iwNext')).to_have_text('Next')
    onscreen('#iwLang29')
    click('#iwClear')
    click('#iwNext')
    expect(el('#iw20 [data-w=fs]')).to_have_attribute('aria-invalid','true')
    click('#iwProject')
    driver = el('#iw20 [data-w=name]')
    driver.fill('Проект 112 · Сабвуфер')
    click('#iwLang29')
    expect(driver).to_have_value('Проект 112 · Сабвуфер')
    expect(el('#iwNext')).to_have_text('Далее')
    click('#iwLang29')
    expect(driver).to_have_value('Проект 112 · Сабвуфер')
    expect(el('#iw20')).not_to_contain_text('Введите параметры из паспорта')
    if not mobile:
        click('#iwSample')
        expect(el('#results button[data-row]')).to_have_count(137)
        expect(el('#results')).to_contain_text('НОЭМА')
        el('#results button[data-row]').last.click()
    click('#iwClose')
    onscreen('#irisLang29')
    expect(el('#dock20 [data-go]')).to_have_text(['Driver','Box','Signal','Analysis','Risks','Room','Finish'])
    if mobile:
        print('PASS mobile language controls and wizard')
        return
    click('#vented')
    before = params(download(page))
    for action in ('[data-bg31="#eef1f4"]','[data-bg31=auto]'):
        click('[data-menu="4"]')
        expect(el('#stagePick31')).to_be_visible()
        expect(el('#menu20 [data-look31],#menu20 [data-bg31="#ffffff"]')).to_have_count(0)
        click(action)
    click('#resetCam')
    assert page.evaluate("localStorage.getItem('iris.stage31')") == 'auto'
    assert params(download(page)) == before
    click('#irisLang29')
    expect(el('#go20_box')).to_contain_text('Короб')
    assert params(download(page)) == before
    click('#irisLang29')
    assert params(download(page)) == before
    page.get_by_role('button',name='Shape & import STL / STEP',exact=True).click()
    expect(el('#soCompare')).to_contain_text('Woofer and midbass selection')
    el('#sokind').select_option('wedge')
    expect(el('#sokind option:checked')).to_have_text('Rear wedge')
    click('#soCompare summary')
    expect(el('#soDr0')).to_contain_text('Peak excursion')
    page.keyboard.press('Escape')
    for tab in ['speaker','box','signal','analysis','risk','space','finish']:
        click('#go20_'+tab)
        page.wait_for_timeout(80)
        print(tab, el('main>aside').inner_text()[:100].replace('\n',' / '), flush=True)
    click('button[data-do="draw"]:visible')
    expect(el('#sheets22')).to_contain_text('Cutting layout')
    assert page.evaluate("""() => irisLanguage.svg('<svg><text>Порт &amp; ФИ</text></svg>')""") == '<svg><text>Port &amp; BR</text></svg>'
    page.reload()
    expect(el('html')).to_have_attribute('lang','en')
    expect(el('#irisLang29')).to_have_text('RU')
    if el('#iwClose').is_visible():
        click('#iwClose')
    click('#irisLang29')
    expect(el('html')).to_have_attribute('lang','ru')
    expect(el('#go20_finish')).to_contain_text('Финиш')
    print("PASS offline wizard, catalogue, saved values, drawings, all tabs and RU restore")


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError("Run Python without -O")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        for mobile in (False, True):
            with local_app(browser, Path(sys.argv[1] if len(sys.argv)>1 else 'dist')) as page:
                page.set_default_timeout(45000)
                run(page,mobile)
        browser.close()
