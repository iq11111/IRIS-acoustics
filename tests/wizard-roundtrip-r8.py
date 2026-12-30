"""Exercise the offline wizard and its actual file menu in the desktop editions."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

import browser


def uploaded(raw):
    return {"name": "wizard.json", "mimeType": "application/json", "buffer": raw}


def shot(page, path):
    page.locator("#iw20").screenshot(path=path, animations="disabled")


def download_draft(page):
    with page.expect_download() as pending:
        page.locator("#iwSaveDraft").click()
    return pending.value.path().read_bytes()


def field(page, key):
    return page.locator("#iw_" + key)


def prepare_draft(page, folder):
    page.click("#iwClear")
    field(page, "fs").fill("31,7")
    field(page, "qts").fill("0,498")
    field(page, "qes").fill("0,558")
    qms = field(page, "qms")
    expect(qms).to_have_value("")
    qms.focus()
    expect(qms).to_have_value("")
    qms.press("Enter")
    assert math.isclose(float(qms.input_value().replace(",", ".")), 4.6314, abs_tol=1e-13, rel_tol=0)
    expect(qms).to_have_attribute("data-quality-origin", "calculated")
    page.click("#iwLater")
    page.click('[data-kind="vented"]')
    page.click("#iwNext")
    page.click("#iwSkip")
    preview = page.locator("#iwPreview")
    for missing in ("Vas", "Re", "Sd"):
        expect(preview).to_contain_text(missing)
    expect(page.locator("#iw20 .iwChart")).to_have_count(0)
    shot(page, folder / "draft.png")
    raw = download_draft(page)
    doc = json.loads(raw)
    assert doc.get("schema") == "iris.wizard-draft/1" and "params" not in doc
    (folder / "portable-draft.json").write_bytes(raw)
    return raw


def restore_draft(page, raw):
    page.click("#iwProject")
    page.click("#iwClose")
    before = browser.download(page)
    before_csv = browser.download(page, "csv")
    page.click('[data-menu="0"]')
    with page.expect_file_chooser() as chooser:
        page.click('#menu20 [data-do="open"]')
    chooser.value.set_files(uploaded(raw))
    expect(page.locator("#iw20")).to_be_visible()
    page.click('[data-step20="0"]')
    assert field(page, "fs").input_value() == "31,7"
    for name in ("vas", "re", "sd"):
        expect(field(page, name)).to_have_value("")
    expect(field(page, "qms")).to_have_attribute("data-quality-origin", "calculated")
    page.click("#iwClose")
    assert json.loads(browser.download(page)) == json.loads(before)
    assert browser.download(page, "csv") == before_csv


def finish_draft(page, raw, folder, kind, site):
    page.click('[data-step20="0"]')
    page.click("#iwClear")
    page.locator("#iwDraftFile").set_input_files(uploaded(raw))
    page.click('[data-step20="0"]')
    for key, value in {"vas":"58.2", "sd":"346", "re":"4.2"}.items():
        field(page, key).fill(value)
    qms = field(page, "qms")
    expect(qms).to_have_attribute("data-quality-origin", "calculated")
    page.click("#iwNext")
    expect(page.locator('[data-kind="vented"]')).to_have_attribute("aria-pressed","true")
    if kind != "vented":
        page.click('[data-kind="' + kind + '"]')
    page.click("#iwNext")
    page.click("#iwSkip")
    expect(page.locator("#iwPreview .iwChart")).to_be_visible(timeout=60000)
    page.click("#iwNext")
    expect(page.locator("#iw20")).to_have_count(0)
    raw_project = browser.download(page)
    before_csv = browser.download(page, "csv")
    project = json.loads(raw_project)
    for key, value in {"vas":58.2, "fs":31.7, "re":4.2, "sd":346, "qes":.558, "qms":4.6314}.items():
        assert math.isclose(project["params"][key], value, rel_tol=1e-14, abs_tol=1e-14), key
    assert len(before_csv.splitlines()) >= 514
    # Use a fresh profile. A rejected open must never pass by re-exporting the original project.
    with browser.local_app(page.context.browser, site) as reopened:
        reopened.click("#iwClose")
        assert json.loads(browser.download(reopened))["params"]["fs"] != 31.7
        reopened.locator("#file").set_input_files(uploaded(raw_project))
        expect(reopened.locator("#toast")).to_contain_text("Проект открыт")
        restored = json.loads(browser.download(reopened))
        assert restored["params"] == project["params"] and restored["qualityR8"] == project["qualityR8"]
        assert project["qualityR8"]["inputs"]["qms"]["origin"] == "calculated"
        assert browser.download(reopened, "csv") == before_csv
    (folder / (kind + "-completed.json")).write_bytes(raw_project)
    return hashlib.sha256(before_csv).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--baseline", type=Path, help="Previous engineering Full HTML for CSV comparison")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw, pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH")) as engine:
        with browser.local_app(engine, args.site) as page:
            raw = prepare_draft(page, args.out)
        with engine.new_context(offline=True) as context:
            page = context.new_page()
            page.goto((args.site / "IRIS-Compact.html").resolve().as_uri())
            with page.expect_file_chooser() as chooser:
                page.click('[data-act="open"]')
            chooser.value.set_files(uploaded(raw))
            expect(page.locator("#module-status")).to_be_visible()
            expect(page.locator('[data-act="csv"]')).to_have_count(0)
            expect(page.locator('#module-output canvas')).to_have_count(0)
            with page.expect_download() as pending:
                page.click('[data-act="save"]')
            assert pending.value.path().read_bytes() == raw
            print("Compact preserves the draft bytes, calculation unavailable", flush=True)
        cases = [("IRIS-29.2.html", "sealed", "ru"), ("IRIS-Car.html", "vented", "en")]
        for product, kind, lang in cases:
            browser.HTML = product
            with browser.local_app(engine, args.site) as page:
                if lang == "en":
                    page.click("#iwLang29")
                expect(page.locator("html")).to_have_attribute("lang", lang)
                restore_draft(page, raw)
                page.click("#start20")
                digest = finish_draft(page, raw, args.out, kind, args.site)
                print(product, lang, kind, "CSV SHA-256", digest, flush=True)
            if args.baseline:
                browser.HTML = args.baseline.name
                with browser.local_app(engine, args.baseline.parent) as page:
                    page.click("#iwProject")
                    page.click("#iwClose")
                    project = (args.out / (kind + "-completed.json")).read_bytes()
                    page.locator("#file").set_input_files(uploaded(project))
                    expect(page.locator("#keyNow")).to_contain_text("ЗЯ" if kind == "sealed" else "ФИ")
                    # Saving via the menu waits for the imported data to reach the editor.
                    assert json.loads(browser.download(page))["params"]["fs"] == 31.7
                    assert hashlib.sha256(browser.download(page, "csv")).hexdigest() == digest
                    print("R7 CSV matches", kind, flush=True)


if __name__ == "__main__":
    main()
