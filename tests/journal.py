"""Exercise browser history with separate project names, short edits and >100 revisions."""
import os
from pathlib import Path
import sys
from browser import local_app, params
from playwright.sync_api import sync_playwright, expect


def rename(page, name):
    page.click("#title")
    page.fill("#newName", name)
    page.click("#accept")
    expect(page.locator("#title")).to_contain_text(name)


def wait_history(page):
    expect(page.locator("#b21msg")).to_contain_text("Сохранено в браузере", timeout=35000)


def walk(page):
    page.click("#iwProject")
    page.click("#iwClose")
    page.click("#sealed")
    rename(page, "Control A")
    page.fill("#v_h", "520")
    page.press("#v_h", "Tab")
    page.click("#backup21")
    wait_history(page)
    label = '#b21list [data-project="Control A"]'
    a = page.locator(label)
    expect(a.locator("summary")).to_contain_text("Подробнее")
    expect(a.locator(".b21step").first).not_to_be_visible()
    a.locator("summary").click()
    expect(a.locator(".b21step").first).to_contain_text("520")
    before = a.locator(".b21step").count()
    page.select_option("#b21depth", "all")
    page.keyboard.press("Escape")
    rename(page, "Control B")
    # Use real input + change events. Each transaction is faster than the debounce.
    def edits(lo, count):
        page.evaluate("""async ([lo, n])=>{
          for(let i=0;i<n;++i){
            const field=document.querySelector('#v_h');
            field.focus();field.value=String(lo+i);
            field.dispatchEvent(new Event('input',{bubbles:true}));
            field.dispatchEvent(new Event('change',{bubbles:true}));
            field.blur();await Promise.resolve()
          }
        }""", [lo, count])
        page.click("#backup21")
        wait_history(page)
    edits(601, 104)
    b = page.locator('#b21list [data-project="Control B"]')
    b.locator("summary").click()
    expect(b.locator(".b21step").first).to_contain_text("704")
    n = b.locator(".b21step").count()
    assert n >= 105, n
    expect(a.locator(".b21step")).to_have_count(before)
    page.select_option("#b21depth", "100")
    page.keyboard.press("Escape")
    edits(705, 1)
    expect(b.locator(".b21step")).to_have_count(100)
    page.select_option("#b21depth", "50")
    page.keyboard.press("Escape")
    edits(706, 2)
    expect(b.locator(".b21step")).to_have_count(50)
    expect(a.locator(".b21step")).to_have_count(before)
    b.locator("summary").click()
    for i in [3, 0, 7]:
        target = b.locator(".b21step").nth(i)
        target.click()
        expect(page.locator("#v_h")).to_have_value(str(707-i))
        expect(target).to_have_attribute("aria-current", "true")
        expect(b.locator(".b21step")).to_have_count(50)
    with page.expect_download() as job:
        page.click("#b21json")
    assert params(job.value.path().read_bytes())["h"] == 700
    page.keyboard.press("Escape")
    page.reload()
    expect(page.locator("#v_h")).to_have_value("700")
    page.click("#backup21")
    expect(page.locator("#b21depth")).to_have_value("50")
    expect(b.locator(".b21step")).to_have_count(50)
    a.locator("summary").click()
    a.locator(".b21step").first.click()
    expect(page.locator("#v_h")).to_have_value("520")
    page.keyboard.press("Escape")
    page.keyboard.press("Control+z")
    expect(page.locator("#v_h")).to_have_value("700")
    page.set_viewport_size(dict(width=393,height=850))
    page.click("#backup21")
    expect(a.locator("summary")).to_be_visible()
    assert page.locator("#backupDialog21").evaluate("d=>d.scrollWidth<=d.clientWidth+1")
    a.locator("summary").click()
    a.locator(".b21step").first.click()
    expect(page.locator("#backupDialog21")).to_have_count(0)
    expect(page.locator("#v_h")).to_have_value("520")
    print("100/all/50, rapid edits, selection, JSON, reload, undo and mobile OK")


if __name__ == "__main__":
    assert __debug__
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser, Path(sys.argv[1] if len(sys.argv)>1 else "dist")) as page:
            walk(page)
        browser.close()
