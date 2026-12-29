"""Offline Chromium round-trip. Execute from the repository after tools/build.py."""
from pathlib import Path
from importlib import import_module
from playwright.sync_api import sync_playwright,expect
import csv,json,io,math,os,sys
from browser import local_app,download
bp=import_module("bp-review")
dist=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
def open_bp(browser,order):
    with local_app(browser,dist) as page:
        page.set_default_timeout(13000)
        page.click('#iwProject')
        page.click('#iwClose')
        bp.geometry(page,order)
if __name__=='__main__':
    bp.analytical()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        for order in [4,6]:open_bp(browser,order)
        browser.close()
