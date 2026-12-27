"""Run offline with python3 tests/early-review.py [dist]. No user files or audio."""
import math
import os
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright
from browser import local_app, params


def command(page, label):
    expect(page.locator("dialog[open]")).to_have_count(0)
    if label == "добавление динамика":
        page.keyboard.press("Control+k")
    else:
        page.click('[data-menu="3"]')
    page.fill("#query14", label)
    page.press("#query14", "Enter")


def commands_and_coil(page):
    command(page, "добавление динамика")
    expect(page.locator("dialog[open]")).to_have_count(0)
    expect(page.locator("#driverCount29")).to_be_visible()
    expect(page.locator("#growHeads29, [data-remove-head='1']")).to_be_visible(timeout=12000)
    if page.locator("#growHeads29").count():
        page.click("#growHeads29")
    expect(page.locator("#driverCount29")).to_have_value("2")
    page.locator("#driverCount29").blur()
    page.keyboard.press("Control+z")
    expect(page.locator("#driverCount29")).to_have_value("1")
    command(page, "настройки порта")
    expect(page.locator("#pane10_port")).to_be_visible()
    for query in ("Xmax", "voice coil"):
        command(page, query)
        for winding, plate, estimate in [(30, 10, 10), (20, 8, 6)]:
            page.fill("#c14_winding", str(winding))
            page.fill("#c14_plate", str(plate))
            page.click("#c14_calc")
            expect(page.locator("#c14_estimate")).to_contain_text(f"±{estimate},000 мм")
            expect(page.locator("#c14_accept")).to_be_hidden()
        page.click("#c14_cancel")
    print("IR-01/10/57/63/64 «Добавить динамик», порт, Xmax ±10 и ±6 мм")


def reference_checks(page):
    # Load trusted modules in a separate closure without exposing app internals.
    root = Path(__file__).resolve().parents[1] / "src"
    names = ("core/coil.01", "room/profile.02", "room/shape.01",
             "room/floor.01", "room/floor.02", "room/floor.03",
             "room/images.01", "room/modes.01", "room/environment.01", "core/phasor.01")
    modules = "\n".join((root / (n+".inc.js")).read_text(encoding="utf-8") for n in names)
    entries = [("ui/project.01.inc.js", "filterLT18", "ltBiquad18"),
               ("geometry/shape-editor.01.inc.js", "furnitureGeometry18", "openRoom18")]
    for path, first, after in entries:
        code = (root / path).read_text(encoding="utf-8")
        modules += "\n" + code[code.index("function "+first+"("):code.index("function "+after+"(")]
    data = page.evaluate("() => {\n" + modules + r"""
        const t=10*Math.log(2);
        // 4 ohms at 20 C. Both heating and cooling intervals are a half-life.
        const heat=Coil14.calibrate({cold:4,hot:4.152,cooled:4.076,ambient:20,
            material:'cu',heatW:10,onTime:t,offTime:t});
        const r={w:4,d:5,h:3,rise:2,ridge:.25,poly:[[0,0],[4,0],[4,2],[2,2],[2,5],[0,5]]};
        const heights=['flat','shed','gable'].map(roof=>RoomShape14.height({...r,roof},1));
        const l=[RoomShape14.valid(r),RoomShape14.inside(r,1,4),RoomShape14.inside(r,3,4)];
        const profile15={d1:200,d2:160,d3:40,h1:10,h2:10,h3:10};
        const v=Profile15.chamber({horn:true,profile15,vtc:27},1);
        const angle=Profile15.geometry({profile15:{...profile15,h2:70,h3:62,outer:180}});
        const m=Profile15.movement(368.1,10,2);
        const noX=Profile15.movement(330,0,2);
        const cabin=Environment15.parse("20 89\n40 90\n80 91",'cabin');
        const reference=Environment15.parse("20 83\n40 84\n80 85",'reference');
        const cfg={distance:2,room:{reflections:false,order:0,
              source:{x:1,y:2,z:1},listener:{x:3,y:2,z:1}},car:'difference',cabin,reference};
        const input=[{f:40,spl:90},{f:100,spl:90}];
        const e=Environment15.solve(input,cfg);
        const changed=Environment15.solve(input,{...cfg,mic:'rear'});
        const calibration=Environment15.solve(input,{...cfg,car:'estimate'});
        const cancel=Phasor15.sum([[1,0],[-1,0]]);
        const pair=Phasor15.sum([[1,0],[0,1]]);
        let rejected=false;
        try{Environment15.parse("Freq(Hz) SPL(dB)\n20 89\n40 90\n80 91",'correction')}catch(e){rejected=true}
        const G=furnitureGeometry18();
        const room={w:5,d:4,h:3,roof:'flat',rise:0,ridge:.5,
            poly:[[0,0],[5,0],[5,4],[0,4]],sources:[],listener:{x:1,y:3,z:1}};
        const obj={kind:'case',x:2,y:2,w:1,d:.5,h:2,a:0};
        const geo=(item)=>G.analyze({items:[item],room,angles:[]},{});
        const shelf=geo(obj), moved=geo({...obj,x:3,a:90}), clipped=geo({...obj,x:.1});
        const niche=geo({...obj,niche:true});
        const box={w:.4,h:.6,d:.3,left:.2,right:.2,bottom:.35};
        const desk={items:[{...obj,kind:'desk',h:.75,w:2,d:1,monitor:true}],
            room:{...room,sources:[{}]},angles:[0]};
        G.seat(desk,box,0,0,-1);
        G.move(desk,box,0,{x:3,a:90});
        const tilt=desk.angles[0],source=desk.room.sources[0];
        const lt=lr=>filterLT18(80,45,.8,{ft:45,qt:.8,fx:80,lr});
        const unity=lt('none'),lp=lt('lp'),hp=lt('hp');
        return {shelf,moved,clipped,niche,source,tilt,unity,lp,hp,rejected,
            heat,heights,l,v:v.vtc,angle,m,noX,sd:Profile15.sdFromDiameter(200),
            rows:e.rows,changed:changed.rows[0].gainCar,cut:calibration.rows[1].gainCar,cancel,pair};
    }""")
    close = math.isclose
    for key, value in dict(tau=10, rise=10, rth=2, capacity=5).items():
        assert close(data["heat"][key], value)
    assert data["l"] == [True, True, False] and data["heights"] == [3, 3.5, 5]
    assert close(data["v"], 1 + .1*math.pi)
    assert data["angle"]["angle"] == 45 and data["angle"]["width"] == 10
    assert data["angle"]["rise"] == 8
    assert close(data["sd"], math.pi*100)
    assert close(data["m"]["vd"], 368.1) and close(data["m"]["atFrequency"], 73.62)
    assert data["noX"]["vd"] is None
    row, high = data["rows"]
    assert close(row["ground"], 90 - 20*math.log10(2))
    assert close(row["free"], 90 - 20*math.log10(4))
    assert close(row["room"], row["free"])
    assert row["car"] == 96 and high["car"] is None
    assert data["changed"] is None and data["cut"] is None
    assert data["cancel"]["amp"] == 0 and data["cancel"]["db"] is None
    assert close(data["pair"]["amp"], math.sqrt(2)) and data["pair"]["phase"] == 45
    assert data["rejected"]
    for row in [data["shelf"], data["moved"]]:
        assert not row["errors"] and row["vol"] == 60 and row["free"] == 59
    assert data["clipped"]["errors"] and 59 < data["niche"]["free"] < 60
    assert data["tilt"] == 90
    for axis, value in dict(x=2.5,y=1.2,z=1.1).items():
        assert close(data["source"][axis], value)
    assert data["unity"]["g"] == 1 and data["unity"]["phase"] == 0
    assert data["lp"]["g"] == data["hp"]["g"] == .5
    print("IR-02/05/06/14–22/26/27/41/44 thermal, geometry, REW, phasors, furniture, LT")


def room_checks(page):
    # Evaluate the pure timing function outside the app closure as well as
    # exercising the rendered controls in the actual file below.
    module = Path(__file__).resolve().parents[1] / "src/ui/flex.03.inc.js"
    src = module.read_text(encoding="utf-8")
    timing = src[src.index("function bassTiming14("):src.index("function bassHelp14(")]
    a, b, sloped, crooked = page.evaluate("() => {" + timing + """
        const r={w:8,d:6,h:5,roof:'flat',poly:[[0,0],[8,0],[8,6],[0,6]],speed:340,
            listener:{x:1,y:4,z:2},sources:[{enabled:false},{x:1,y:2,z:2,enabled:true}]};
        const a=bassTiming14(r,.6);
        r.listener.x=r.sources[1].x=.5;
        return [a,bassTiming14(r,1.2),bassTiming14({...r,roof:'shed',rise:1},.6),
            bassTiming14({...r,poly:[[0,0],[8,0],[8,5],[0,6]]},.6)];
    }""")
    assert a["wall"] == 0 and a["channel"] == 2 and a["direct"] == 2
    assert math.isclose(a["lag"], 1000*(math.sqrt(8)-2)/340)
    assert math.isclose(b["arrival"], 1000*math.sqrt(5)/340)
    assert math.isclose(a["rise90"], .2) and math.isclose(b["rise90"], .4)
    assert "lag" not in sloped and "lag" not in crooked
    command(page, "контур и потолок")
    help_box = page.locator("#labBassHelp")
    help_box.locator("summary").click(timeout=30000)
    expect(help_box).to_contain_text("Кратчайшее отражение")
    page.fill("#labRT", "0.9")
    page.press("#labRT", "Tab")
    expect(help_box).to_contain_text("300,0 мс", timeout=30000)
    expect(help_box).to_have_attribute("open", "")
    page.click("#labSixty")
    expect(page.locator("#labF")).to_have_value("60")
    page.click("#labCancel")
    print("IR-08/29 60 Hz, reflected paths, 90 % pressure rise, RT60 change")


# Revision history lives in the browser. The backup folder was removed in Preview 2.
def backups(page):
    page.evaluate("() => {window.showDirectoryPicker = () => {throw Error('Unexpected folder request')}}")
    page.click("#go20_box")
    page.click("#bp622")
    expect(page.locator("#keyNow")).to_contain_text("БП-6")
    command(page, "восстановление проекта")
    page.click("#b21now")
    latest = page.locator("#b21list .b21item").first
    expect(latest.locator("small")).to_contain_text("БП-6")
    with page.expect_download() as job:
        latest.get_by_text("JSON", exact=True).click()
    assert job.value.suggested_filename.startswith("IRIS-29-копия-")
    bp = params(job.value.path().read_bytes())["bp22"]
    assert bp["order"] == 6
    expect(page.locator("#b21dir, #b21stop, #b21diskInfo")).to_have_count(0)
    expect(page.locator("#b21depth")).to_have_value("100")
    expect(page.locator("#backupDialog21 h2")).to_have_text("Автосохранение и история")
    with page.expect_download() as job:
        page.click("#b21json")
    assert params(job.value.path().read_bytes())["bp22"] == bp
    expect(page.locator("#b21msg")).to_contain_text("Сохранено в браузере")
    page.keyboard.press("Escape")
    page.evaluate("localStorage.setItem('iris.boxlab.v29','{bad')")
    page.reload()
    expect(page.locator("#keyNow")).to_contain_text("БП-6")
    assert page.evaluate("JSON.parse(localStorage.getItem('iris.boxlab.v29')).bp22") == bp
    print("IR-48/49/64 Project history, manual JSON and IndexedDB recovery")


def run(folder):
    assert __debug__
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(browser, folder) as page:
            page.click("#iwProject")
            page.click("#iwClose")
            page.click("#vented")
            expect(page.locator("#keyNow")).to_contain_text("ФИ")
            reference_checks(page)
            commands_and_coil(page)
            room_checks(page)
            backups(page)
        browser.close()


if __name__ == "__main__":
    run(Path(sys.argv[1] if len(sys.argv)>1 else "dist"))

