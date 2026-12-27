"""Local dialogs must use the active project, aperture and requested tone."""
import json, os, re, sys
from pathlib import Path
from importlib import import_module

from playwright.sync_api import sync_playwright,expect
from browser import local_app, download

driver=import_module("driver-shape")
command=import_module("early-review").command


def enter(page):
    page.click("#iwProject")
    page.click("#iwClose")
    driver.tick(page)


def flow(page):
    enter(page)
    page.click("#vented")
    page.get_by_role('button',name='Порт',exact=True).first.click()
    page.click('#bellPreset29')
    driver.tick(page)
    d=json.loads(download(page))
    assert d['params']['flare29']==dict(out=12,**{'in':12})
    before=download(page,'csv')
    command(page,'Лаборатория IRIS')
    page.click("#to18air")
    expect(page.locator('#flResolution29')).to_contain_text('Снаружи R 12 мм · внутри R 12 мм')
    expect(page.locator('#flResolution29')).to_contain_text('меньше двух ячеек')
    page.select_option('#flGrade','9')
    w=d['params']['pd']
    step=('{:.2f}'.format(w/9)).rstrip('0').rstrip('.').replace('.',',')
    expect(page.locator('#flResolution29')).to_contain_text('шаг '+step+' мм')
    page.keyboard.press('Escape')
    driver.tick(page)
    assert json.loads(download(page))==d and download(page,'csv')==before
    d['params']['ph29']=60
    driver.opening(page,d)
    assert json.loads(download(page))['params']['ph29']==60
    before=download(page,'csv')
    command(page,'Лаборатория IRIS')
    page.click("#to18air")
    expect(page.locator('#flowScope29')).to_contain_text('Для овала')
    expect(page.locator('#fl18')).to_have_count(0)
    page.click('#limitedFlow29 [data-curve29="air"]')
    expect(page.locator('#curves .active')).to_have_attribute('data-k','air')
    command(page,'Воздух · порт и динамик')
    expect(page.locator('#flowScope29')).to_contain_text('овального')
    page.click('#limitedFlow29 [data-curve29="phase"]')
    expect(page.locator('#curves .active')).to_have_attribute('data-k','phase')
    assert download(page,'csv')==before
    print('Local aperture scope, control curves, mesh resolution and JSON OK',flush=True)


def clearance(page):
    enter(page)
    page.click("#vented")
    sample=json.loads(download(page))
    sample["params"].update(w=774.9,h=324,d=457.1,t=18,slot=False,pd=164,pl=416,px=387.5,py=162,
                             x=157,y=162,diam=275,cut=230,depth=142,twin21=dict(x=618,y=162,wire='parallel'),
                             fs=36,qes=.46,qms=5,vas=38,re=3.4,le=.55,sd=330,disp=2.5,volts=1,rated21=2,
                             tsData=None,dims=None,fill='none',portFriction=True)
    driver.opening(page,sample)
    doc=json.loads(download(page))
    before=download(page,"csv")
    command(page,'Лаборатория IRIS')
    page.click("#to18air")
    page.fill("#flFreq","39.56")
    page.fill("#flVolts","1")
    info=page.locator("#flClearance29")
    ref=page.locator("#flSection29")
    expect(info).to_have_attribute("data-layers","0")
    expect(info).to_contain_text("пропустила зазор")
    expect(ref).to_contain_text("В трубе")
    def speeds():
        t=ref.inner_text()
        return [float(n.replace(',','.')) for n in re.findall(r"([0-9]+(?:[.,][0-9]+)?) м/с",t)]
    v=speeds()
    assert len(v)==2 and abs(v[1]-v[0]*164/(4*23.1))<.002,v
    expect(page.locator("#flStatus")).to_contain_text("не разрешает")
    for grade in ["4","7","9"]:
        page.select_option("#flGrade",grade)
        expect(info).to_have_attribute("data-layers","1")
        expect(info).to_contain_text("Один слой")
        expect(ref).to_contain_text("39,56")
        assert speeds()==v
    page.fill("#flVolts","2")
    expect(ref).to_contain_text("В трубе")
    assert all(abs(n-2*x)<.002 for n,x in zip(speeds(),v,strict=True))
    page.keyboard.press("Escape")
    driver.tick(page)
    assert json.loads(download(page))==doc and download(page,"csv")==before
    print("Gap layer indicators and section averages at two voltages OK",flush=True)


def heat_fields(page):
    command(page,'Нагрев и остывание')
    page.select_option('#c14_material','cu')
    page.select_option('#c14_mode','mass')
    for fld,v in [('ambient',20),('mass',20),('rth',2),('duration',10),('pause',0)]:
        page.fill('#c14_'+fld,str(v))


def thermal(page):
    enter(page)
    for order in [4,6]:
        page.click('#bp'+str(order)+'22')
        driver.tick(page)
        saved=json.loads(download(page))
        rows=driver.csv_rows(page)
        assert 'Мощность' in rows[0][6]
        assert saved['params']['bp22']['order']==order
        heat_fields(page)
        for hz in [10,100]:
            page.fill('#c14_hz',str(hz))
            page.click('#c14_run')
            expect(page.locator('#c14_result .c14cards')).to_be_visible(timeout=35000)
            page.locator('#c14_time').press('Home')
            watts=page.locator('#c14_at').inner_text()
            observed=float(re.search(r'Тепло\s+([0-9.,]+)\s+Вт',watts)[1].replace(',','.'))
            row=next(c for c in rows[1:] if float(c[0].replace(',','.'))==hz)
            reference=float(row[6].replace(',','.'))
            assert abs(observed-reference)<.005002,(hz,watts,reference)
        page.fill('#c14_hz','46.97')
        page.click('#c14_run')
        choices=page.locator('#c14_result [data-hz29]')
        expect(choices).to_have_count(2)
        expect(page.locator('#c14_result .c14cards')).to_have_count(0)
        expect(page.locator('#c14_hz')).to_have_value('46.97')
        left,right=[float(x.get_attribute('data-hz29')) for x in choices.all()]
        assert left<46.97<right
        choices.nth(1).press('Enter')
        assert float(page.input_value('#c14_hz'))==right
        expect(page.locator('#c14_result .c14cards')).to_have_count(0)
        page.click('#c14_run')
        expect(page.locator('#c14_result .c14cards')).to_be_visible(timeout=35000)
        page.click('#c14_cancel')
        assert json.loads(download(page))==saved
        print('BP',order,': exact 10/100 Hz, explicit off-grid confirmation, no project mutation',flush=True)


def group(page):
    enter(page)
    d=driver.demonstration(json.loads(download(page)))
    d['params'].update(w=774.9,h=324,t=18,d=457.1,x=185,y=162,vent=True,pd=94,px=650,
                      py=231,pl=340,portWall26='front',rated21=4,volts=10)
    driver.opening(page,d)
    page.click('#go20_box')
    page.click('[data-do="twin"]:visible')
    expect(page.locator('#driverCount29')).to_have_value('2')
    old=json.loads(download(page))
    command(page,'Воздух · порт и динамик')
    expect(page.locator('#flowScope29')).to_contain_text('групп')
    page.keyboard.press('Escape')
    heat_fields(page)
    page.fill('#c14_hz','100')
    page.click('#c14_run')
    expect(page.locator('#c14_result')).to_contain_text('расчёт группы')
    expect(page.locator('#c14_result .c14cards')).to_have_count(0)
    page.click('#c14_cancel')
    assert json.loads(download(page))==old
    print('Ordinary group: per-coil heating and single-cone map withheld, JSON OK',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
        for test in (flow,clearance,thermal,group):
            with local_app(browser,Path(sys.argv[1] if len(sys.argv)>1 else 'dist')) as pg:
                test(pg)
        browser.close()
