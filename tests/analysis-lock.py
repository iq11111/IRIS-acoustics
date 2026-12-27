"""Analysis cursor, project state and separation from the physical sweep, offline."""
import os
from math import isclose, pi, sqrt
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from browser import local_app, download, params, reopen


def close(v, wanted):
    assert isclose(v, wanted, rel_tol=5e-13, abs_tol=1e-12), (v, wanted)


def bp(q, front):
    b, t = q['bp22'], q['t']
    assert not q['stiffeners'] and q['fill'] in ('none', '1') and not q.get('fillProfiles')
    d, length = (b['df'], b['lf']) if front else (b['dr'], b['lr'])
    width = q['w']-3*t-b['rear'] if front else b['rear']
    litres = width*(q['h']-2*t)*(q['d']-2*t)/1e6
    litres -= pi*(d/2+3)**2*(length-t)/1e6
    litres -= b['extra'] if front else q['disp'] + q['brace']
    return q['speed']/(2*pi)*sqrt((pi*d*d/4)/(litres*(length+b['end']*d)))


def without_cursor(q):
    return {k:v for k,v in q.items() if k != 'analysis29'}


def cursor(page, locked=True, wanted=None):
    lock = page.locator('#analysisLock29')
    expect(lock).to_have_attribute('aria-pressed', str(locked).lower())
    value, graph, slider, text, label, tooltip = page.evaluate("""()=>{
      const el = id=> document.getElementById(id);
      return [+el('freq').dataset.hz, +el('graph').getAttribute('aria-valuenow'),
        10*10**(+el('slider').value/500), el('freqRead29').textContent,
        el('analysisLock29').getAttribute('aria-label'), el('analysisLock29').title]
    }""")
    close(value, graph)
    close(value, slider)
    if wanted is not None:
        close(value, wanted)
    assert label and label == tooltip
    assert text == f"{value:.1f}".replace('.', ','), (text, value)
    return value


def line(page, q):
    length, peak = page.evaluate("""q=>{
      const g=q.free?traceMaze(q):Maze.structure(q);
      return [g.segments.reduce((s,a)=>s+a.len,0),simulateLine(q,g).lineHz]
    }""",q)
    return q['speed']*250/length, peak


def resize(page):
    field = page.locator('#v_h')
    field.fill(str(float(field.input_value())+18.5))
    field.press('Tab')
    return params(download(page))


def meters(page):
    return tuple(page.locator('#'+k).inner_text() for k in ('live', 'bars'))


def drag(page, selector, start, end):
    el = page.locator(selector)
    el.scroll_into_view_if_needed()
    box = el.bounding_box()
    y = box['y']+box['height']/2
    page.mouse.move(box['x']+box['width']*start, y)
    page.mouse.down()
    page.mouse.move(box['x']+box['width']*end, y, steps=6)
    page.mouse.up()


def offline(page):
    click = page.click
    key = page.keyboard.press
    lock, target = page.locator('#analysisLock29'), page.locator('#analysisTarget29')
    click('#iwProject')
    click('#iwClose')
    # A legacy document without the optional preferences must load in auto mode.
    original_caption = page.inner_text('#keyNow')
    original = download(page)
    q = params(original)
    assert q['fold']=='qw' and 'analysis29' not in q
    a, b = line(page, q)
    cursor(page, True, a)
    expect(target).to_have_value('quarter')
    target.select_option('line')
    assert a != b
    cursor(page, True, b)
    target.select_option('quarter')
    cursor(page, True, a)
    print('Quarter wave and input impedance refer to distinct targets', a, b, flush=True)

    click('#vented')
    before = params(download(page))
    fb = page.evaluate('q=>simulate(q).fb', before)
    cursor(page, True, fb)
    assert abs(fb-round(fb, 1)) > .0001
    expect(page.locator('#analysisTag29')).to_have_text('Fb')
    sweep = download(page, 'csv')
    old = meters(page)
    field = page.locator('#freq')
    field.fill('73.1')
    field.press('Tab')
    cursor(page, False, 73.1)
    assert all(x != y for x,y in zip(old,meters(page)))
    assert without_cursor(params(download(page))) == before
    assert sweep == download(page,'csv')
    lock.press('Space')
    cursor(page, True, fb)
    assert meters(page)==old
    key('Control+z')
    cursor(page, False, 73.1)
    key('Control+Shift+z')
    cursor(page, True, fb)
    lock.press('Enter')
    cursor(page, False, fb)
    lock.press('Enter')
    cursor(page, True, fb)
    for selector in ('#slider','#graph'):
        drag(page,selector,.38,.61)
        picked = cursor(page, False)
        assert picked != fb
        key('Control+z')
        cursor(page, True, fb)
        key('Control+Shift+z')
        cursor(page, False,picked)
        lock.click()
        cursor(page, True, fb)
    page.locator('#slider').press('ArrowRight')
    cursor(page, False, round(fb+.1,1))
    page.locator('#slider').press('Home')
    cursor(page, False, 10)
    page.locator('#slider').press('End')
    cursor(page, False, 1000)
    field.press('ArrowDown')
    cursor(page, False, 999.9)
    # A final manual gesture must reach autosave even after all geometry timers settle.
    page.wait_for_function("()=>JSON.parse(localStorage.getItem('iris.boxlab.v29'))?.analysis29?.manual===999.9")
    lock.press('Space')
    cursor(page, True, fb)
    assert sweep == download(page,'csv') and params(download(page)) == before
    print('Fb precise, live SPL / Z / excursion, keyboard, chart and slider drag, undo, identical geometry and CSV OK',fb, flush=True)
    after = resize(page)
    fb2 = page.evaluate('q=>simulate(q).fb',after)
    assert abs(fb2-fb) > .001
    cursor(page, True, fb2)
    field.fill('73.1')
    field.press('Tab')
    resize(page)
    cursor(page, False, 73.1)
    click('#sealed')
    cursor(page, False, 73.1)
    data = download(page)
    q = params(data)
    assert q['analysis29']['manual']==73.1
    caption = page.inner_text('#keyNow')
    lock.click()
    fc = page.evaluate('q=>simulate(q).fc',q)
    cursor(page, True, fc)
    q2 = resize(page)
    fc2 = page.evaluate('q=>simulate(q).fc',q2)
    assert fc != fc2
    cursor(page, True, fc2)
    reopen(page,data,caption)
    cursor(page, False, 73.1)
    lock.click()
    cursor(page, True, fc)
    assert without_cursor(q) == params(download(page))
    print('Manual persists across geometry, mode and files. Exact Fc before and after resize', fc, fc2, flush=True)

    click('#bp622')
    cursor(page, False)
    expect(lock).to_be_disabled()
    expect(target).to_have_value('')
    q = params(download(page))
    for side in ('front','rear'):
        target.select_option(side)
        cursor(page,True,bp(q,side=='front'))
    data = download(page)
    caption = page.inner_text('#keyNow')
    mobile(page)
    click('#bp422')
    cursor(page,True,bp(params(download(page)),True))
    reopen(page,data,caption)
    expect(target).to_have_value('rear')
    cursor(page,True,bp(q,False))
    click('#passive25')
    q = params(download(page))
    cursor(page, True, page.evaluate('q=>simulate(q).fb',q))
    click('#horn')
    expect(lock).to_be_disabled()  # default conical horn has no exponential cutoff
    cursor(page,False)
    click('#bh')
    expect(lock).to_be_disabled()
    target.select_option('quarter')
    cursor(page, True, line(page,params(download(page)))[0])
    reopen(page, original, original_caption)
    cursor(page,True,a)
    click('#nosov26')
    expect(page.locator('#orthoScene27')).to_be_visible()
    f=page.locator('#o27_freq')
    expect(f).to_be_enabled()
    f.press('ArrowRight')
    expected=float(f.input_value())
    assert expected>60
    saved=download(page)
    close(params(saved)['analysis29']['ortho'],expected)
    click('[data-enclosure27=vented]')
    expect(page.locator('#model3d')).to_be_visible()
    cursor(page,True)
    click('#go20_box')
    if not page.locator('#nosov26').is_visible():
        page.get_by_role('button',name='Корпус',exact=True).first.click()
    click('#nosov26')
    expect(f).to_be_enabled()
    close(float(f.input_value()),expected)
    print('Separate manual ORTHO cursor survives a mode change',expected,flush=True)
    print('Chambers, passive radiator, explicit line choices, no invented resonance and legacy profile OK',flush=True)


def mobile(page):
    for w in (1280,950,900,393,320):
        page.set_viewport_size(dict(width=w,height=880))
        page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
        assert page.evaluate("""()=>{
          const el = id=> document.getElementById(id);
          const btn=el('analysisLock29').getBoundingClientRect(), box=el('freq').closest('.monitor');
          const digits=el('freqRead29').getBoundingClientRect(), target=el('analysisTarget29').getBoundingClientRect();
          const clear=n=>{const s=getComputedStyle(n);return parseFloat(s.borderWidth)===0 &&
            s.backgroundColor==='rgba(0, 0, 0, 0)' && s.boxShadow==='none'};
          return [el('freq'),el('freqRead29'),el('freq').closest('label')].every(clear) &&
            btn.width>=28 && btn.height>=28 && btn.right<=innerWidth+1 &&
            box.scrollWidth<=box.clientWidth+1 && digits.right<=btn.left &&
            (target.right<=digits.left || target.bottom<=digits.top)
        }"""), w
    page.set_viewport_size(dict(width=1500,height=980))
    print('Transparent digits and lock layout at 320–1280 CSS px OK',flush=True)


def themes(page):
    """Check the readout in each language, theme, input state and width."""
    click, loc, js = page.click, page.locator, page.evaluate
    click('#iwProject')
    click('#iwClose')
    click('#vented')
    field,lock=loc('#freq'),loc('#analysisLock29')
    before=params(download(page))
    fb=cursor(page,True)
    baseline=download(page,'csv')

    def check(locked):
        page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
        expect(lock).to_have_attribute('aria-pressed',str(locked).lower())
        expected=fb if locked else 73.1
        close(float(field.get_attribute('data-hz')),expected)
        text=f"{expected:.1f}"
        expect(loc('#freqRead29')).to_have_text(text.replace('.',',') if lang=='ru' else text)
        flags=js("""()=>{
            const el=k=>document.getElementById(k), lock=el('analysisLock29'), f=el('freq'), d=el('freqRead29');
            const label=d.closest('label'), box=f.closest('.monitor'), style=t=>getComputedStyle(t);
            const br=lock.getBoundingClientRect(), mr=box.getBoundingClientRect();
            const clear=t=>style(t).boxShadow==='none' && style(t).backgroundColor==='rgba(0, 0, 0, 0)' &&
                style(t).borderTopWidth==='0px';
            return [box.scrollWidth<=box.clientWidth+1,label.getBoundingClientRect().right<=br.left+1,
                br.right<=innerWidth+.01,br.bottom<=mr.bottom+1&&br.top>=mr.top-1,
                style(d).visibility==='visible',br.width>=28&&br.height>=28,
                [d,f,label].every(clear),d.scrollWidth<=d.clientWidth+1,
                lock.title===lock.getAttribute('aria-label')&&lock.title.length>12,
                style(lock.querySelector('.locked29')).display!=='none',
                style(lock.querySelector('.unlocked29')).display!=='none',label.textContent.trim()]
        }""")
        assert all(flags[:9]) and flags[9:11]==[locked,not locked],(dark,lang,w,flags)
        assert ('Гц' if lang=='ru' else 'Hz') in flags[-1],flags

    for dark,lang in [(False,'ru'),(True,'ru'),(True,'en'),(False,'en')]:
        page.set_viewport_size(dict(width=1500,height=980))
        if js("()=>document.documentElement.lang")!=lang:
            click("#irisLang29")
        if js("()=>document.documentElement.dataset.theme==='dark'")!=dark:
            click("#theme12")
        assert js("()=>document.documentElement.dataset.theme==='dark'")==dark
        assert js("()=>document.documentElement.lang")==lang
        for w in [1280,950,900,393,320]:
            page.set_viewport_size(dict(width=w,height=880))
            check(True)
            field.fill('73.1')
            field.press('Tab')
            expect(lock).to_be_focused()
            assert js("()=>getComputedStyle(document.activeElement).outlineStyle!=='none'")
            check(False)
            lock.press('Space' if w in [320,1280] else 'Enter')
            check(True)
    page.set_viewport_size(dict(width=1500,height=980))
    click('#irisLang29')
    assert download(page,'csv')==baseline
    assert params(download(page))==before
    print('60 lock presentations, two themes, localized units, visible focus, CSV and geometry OK',flush=True)


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        with local_app(browser,Path('dist')) as page:
            offline(page)
        with local_app(browser,Path('dist')) as page:
            themes(page)
        browser.close()
