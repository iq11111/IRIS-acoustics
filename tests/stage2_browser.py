"""Network-isolated file entry for the stage 2 browser regressions."""
from contextlib import contextmanager
import os
from playwright.sync_api import expect
from browser import HTML,local_app

def launch(pw,engine):
    options={}
    if engine=='chromium':
        options['executable_path']=os.getenv('CHROMIUM_PATH')
    elif engine=='webkit':
        options['executable_path']=pw.webkit.executable_path
    elif engine!='firefox':
        raise ValueError('Use chromium, firefox or webkit')
    return getattr(pw,engine).launch(**options)

@contextmanager
def file_app(browser,folder):
    if browser.browser_type.name!='webkit':
        with local_app(browser,folder) as p:
            yield p
        return
    # In WebKit, offline emulation also denies local file streams. Instead
    # allow only local protocols, and fail on any attempted network use.
    c=browser.new_context(viewport=dict(width=1500,height=980))
    allowed={'file','blob','data','about'}
    errors=[];blocked=[]
    def route(r):
        proto=r.request.url.split(':',1)[0]
        if proto in allowed:
            r.continue_()
        else:
            blocked.append(proto);r.abort()
    def socket(s):
        blocked.append('websocket');s.close()
    try:
        c.route('**/*',route);c.route_web_socket('**/*',socket)
        p=c.new_page()
        p.set_default_timeout(45000)
        p.on('pageerror',lambda e: errors.append(str(e)[:160]))
        p.goto((folder/HTML).resolve(strict=True).as_uri())
        expect(p.locator('#iw20')).to_be_visible()
        expect(p.locator('#iwCam24')).to_have_count(0)
        yield p
        assert not errors and not blocked,(errors,blocked)
    finally:
        c.close()
