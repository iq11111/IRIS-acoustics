"""YT-10. Offline LT, electrical and sealed-box CSV / biquad regression.
Run python3 tests/yt-lt.py [dist [example-output-dir]] with a trusted local build.
"""
import cmath
import csv
import io
import json
import math
import os
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright
from browser import download, local_app


def equal(actual, expected, label):
    if not math.isclose(actual, expected, rel_tol=2e-8, abs_tol=2e-8):
        raise AssertionError(f"{label}: {actual} != {expected}")


def export(page, button):
    with page.expect_download() as pending:
        page.click("#lt" + button + "18")
    return pending.value.path().read_text(encoding="utf-8-sig")


def exercise(page, template, connection, lr):
    # Identical drivers, no lining or leakage losses in the sealed reference.
    twin = connection in ("series", "parallel")
    iso = connection == "iso"
    wire = "series" if iso else connection
    data = json.loads(template)
    q = data["params"]
    q.update(project="LT " + connection + " " + lr, fill="none", rs=0.4, hp=0, lp=0, pe=75, volts=10,
             fold="", free=False, walls=[], boards=[], floor=False, rib=False, bend=False,
             diam=316, depth=192, cut=272, driverDepth=192, pd=90, pl=260, ql=7, speed=343,
             w=860, h=410, d=380, x=190, y=205, px=755, py=233, vent=True, slot=False,
             fs=32, vas=55, qes=0.48, qms=5, re=3.4, le=1, sd=490, disp=3, t=18,
             isobaric=wire if iso else "single", twin21=dict(wire=wire, x=530, y=205) if twin else None)
    page.click('[data-menu="0"]')
    with page.expect_file_chooser() as pending:
        page.click('#menu20 [data-do="open"]')
    pending.value.set_files(dict(name="lt.json", mimeType="application/json", buffer=json.dumps(data).encode()))
    expect(page.locator("#toast")).to_contain_text("Проект открыт")
    expect(page.locator("#projectName")).to_have_text(q["project"])
    page.click("#go20_analysis")
    page.locator('[data-do="lt"]:visible').first.click()
    ft, qt, voltage, fx = 22, 0.68, 10, 80
    for name, value in dict(ft=ft, qt=qt, voltage=voltage, fx=fx, amp=8).items():
        page.fill(f'[data-n18="{name}"]', str(value))
    page.select_option('[data-n18="lr"]', lr)
    expect(page.locator("#ltError18")).to_be_hidden()
    summary = page.locator("#ltSummary18").inner_text()
    coefs = list(map(float, export(page, "Bq").strip().splitlines()[-1].split()))
    rows = list(csv.DictReader(io.StringIO(export(page, "Csv")), delimiter=";"))
    page.locator("dialog.i18 .i18top button").click()
    assert {r["model"] for r in rows} == {"ЗЯ", "ЗЯ + LT", "ФИ"}
    # Independent complex arithmetic in SI. Kms and Kbox are parallel springs.
    count = 2 if twin else 1
    ratio = {"series": 2, "parallel": 0.5}.get(wire, 1)
    re, le = q["re"] * ratio, q["le"] * ratio / 1000
    sd = q["sd"] * count / 1e4
    vas = q["vas"] * count / (2 if iso else 1) / 1000
    vb = (q["w"]-2*q["t"])*(q["h"]-2*q["t"])*(q["d"]-2*q["t"])/1e9 - q["disp"]*count/1000
    ws = math.tau * q["fs"]
    k = 1.204 * q["speed"]**2 * sd**2
    mass = k / vas / ws**2
    loss = mass * ws / q["qms"]
    bl = math.sqrt(mass * ws * re / q["qes"])
    wc = math.sqrt(k * (1 / vas + 1 / vb) / mass)
    qc = wc * mass / (loss + bl**2/(re + q["rs"]))
    wt = math.tau * ft

    def lt(s):
        return (s*s + wc*s/qc + wc*wc) / (s*s + wt*s/qt + wt*wt)

    for hz in (10, ft, fx, 180):
        z = cmath.exp(-1j * math.tau * hz/48000)
        b0, b1, b2, a1, a2 = coefs
        biquad = (b0+b1*z+b2*z*z)/(1+a1*z+a2*z*z)
        s = 2 * 48000j * math.tan(math.pi * hz/48000)
        equal(abs(biquad - lt(s)), 0, "48 kHz export")
    base = {}
    for row in rows:
        label = row.pop("model")
        r = {k: float(v) for k, v in row.items()}
        f = r["Hz"]
        s = 1j * math.tau * f
        x = s/(math.tau * fx)
        lr4 = 1 if lr == "none" else ((x*x if lr == "hp" else 1)/(x*x+math.sqrt(2)*x+1))**2
        h = lt(s) if label == "ЗЯ + LT" else 1
        amp = voltage * h * lr4
        equal(r["gain_LT_dB"], 20*math.log10(abs(h)), label + " LT gain")
        equal(r["V_rms"], abs(amp), connection + " " + label + " output V")
        equal(r["W_cu"], re * r["A_rms"]**2, label + " copper W")
        assert r["W_load"] + 2e-8 >= r["W_cu"]
        if label == "ФИ":
            continue
        mechanical = mass*s + loss + mass*wc*wc/s
        load = re + s*le + bl*bl/mechanical
        current = amp/(load + q["rs"])
        equal(r["A_rms"], abs(current), label + " RMS current")
        equal(r["W_load"], (load * current * current.conjugate()).real, label + " terminal W")
        equal(r["mm_peak"], math.sqrt(2)*1000*abs(bl*current/mechanical/s), label + " Xpeak")
        if label == "ЗЯ":
            base[f] = r
        else:
            equal(r["dBSPL"] - base[f]["dBSPL"], 20*math.log10(abs(h)), "SPL gain")
            delta = math.remainder(r["deg"] - base[f]["deg"] - math.degrees(cmath.phase(h)), 360)
            equal(delta, 0, "LT phase")
    assert len(base) > 280 and len(rows) == len(base) * 3
    assert "напряжение" in summary and f'Pe {150 if twin or iso else 75} Вт' in summary
    print(connection, lr, len(rows), "rows, LT, LR4, phase, current, load, heat, Xpeak, Pe, 48 kHz OK", flush=True)


# YT-10 / IR-44. Independent examples, not measurements from the source pages.
# https://www.linkwitzlab.com/filters.htm (section 9, pole-zero substitution)
# https://www.linkwitzlab.com/thor_splmax.htm (separate voltage/current limits)
def db(value):
    return 20 * math.log10(abs(value))


def denominator(f, f0):
    # exp(+j omega t), Q = 1/sqrt(2). The common (2*pi)^2 cancels.
    return complex(f0**2 - f**2, math.sqrt(2)*f*f0)


def from_export(coefs, f):
    # Map analog Hz to the bilinear filter's digital angle, without fitting
    # or rounding to the log-spaced CSV bins. Nyquist represents f -> infinity.
    z = -1 if math.isinf(f) else cmath.exp(-2j * math.atan(math.pi*f/48000))
    b0, b1, b2, a1, a2 = coefs
    return (b0 + b1*z + b2*z*z) / (1 + a1*z + a2*z*z)


def reference(page, template, electrical):
    data = json.loads(template)
    q = data["params"]
    # 50 L net, Vas/Vb=3, Fc/Fs=2. No series resistance, lining, LR or HP/LP.
    # The two trials share Fc and Qtc. Only the first is an ideal two-pole box.
    qms = 2/3 if electrical else 5
    qes = 1/(2*math.sqrt(2)-1/qms)
    # At 30 Hz choose Xm/Rm = -2, so Zmot/Re = (Qms/Qes)*(1+2j)/5.
    # Solve for the winding resistance and series inductance to make Z=6+j8.
    re = 6/(1 + qms/qes/5) if electrical else 4
    le = 1000*(8 - 2*(6-re))/(math.tau*30) if electrical else 0
    q.update(project="LT reference " + ("load" if electrical else "ideal"),
             name="Synthetic 60 Hz", fill="none", rs=0, hp=0, lp=0, volts=2.83,
             fold="", free=False, walls=[], boards=[], floor=False, rib=False,
             bend=False, vent=False, slot=False, isobaric="single", twin21=None,
             w=536, h=436, d=306, t=18, disp=4, brace=0, x=268, y=218,
             diam=265, driverDepth=145, depth=145, cut=228, px=463, py=180,
             pd=70, pl=145, speed=343, angle=0, dist=1, fs=30, vas=150, sd=330,
             qms=qms, qes=qes, re=re, le=le, pe=150, xmax=20)
    page.click('[data-menu="0"]')
    with page.expect_file_chooser() as picker:
        page.click('#menu20 [data-do="open"]')
    picker.value.set_files(dict(name="control.json", mimeType="application/json",
                                buffer=json.dumps(data).encode()))
    expect(page.locator("#projectName")).to_have_text(q["project"])
    saved = json.loads(download(page))["params"]
    page.click("#go20_analysis")
    page.locator('[data-do="lt"]:visible').first.click()
    for k, v in dict(ft=30, qt=1/math.sqrt(2), voltage=2.83, amp=8, endHz=120).items():
        page.fill(f'[data-n18="{k}"]', str(v))
    page.select_option('[data-n18="lr"]', 'none')
    expect(page.locator("#ltError18")).to_be_hidden()
    cards = page.locator("#ltSummary18 .i18card")
    expect(cards.nth(1)).to_contain_text("ЗЯ + LT")
    expect(cards.nth(1)).to_contain_text("напряжение")
    expect(cards.first).not_to_contain_text("напряжение")
    page.fill('[data-n18="amp"]', '12')
    expect(cards.nth(1)).not_to_contain_text("напряжение")
    page.fill('[data-n18="amp"]', '8')
    expect(cards.nth(1)).to_contain_text("напряжение")
    bq, raw = export(page, "Bq"), export(page, "Csv")
    coefs = list(map(float, bq.strip().splitlines()[-1].split()))
    rows = list(csv.DictReader(io.StringIO(raw), delimiter=";"))
    page.click("#ltSave18")
    project = download(page)
    settings = json.loads(project)["params"]["lt18"]
    assert settings["lr"] == "none"
    for key, v in dict(ft=30, qt=1/math.sqrt(2), voltage=2.83, amp=8, endHz=120).items():
        equal(settings[key], v, "saved LT "+key)
    if len(sys.argv) > 2:
        target = Path(sys.argv[2])
        target.mkdir(exist_ok=True, parents=True)
        stem = "LT-load" if electrical else "LT-ideal"
        (target/(stem+".json")).write_bytes(project)
        (target/(stem+".csv")).write_text(raw, encoding="utf-8-sig")
        (target/(stem+"-48k.txt")).write_text(bq, encoding="utf-8")

    # Check the operational LT branch, both sides of 30 and 60 Hz included.
    base = {float(r["Hz"]): r for r in rows if r["model"] == "ЗЯ"}
    boosted = {float(r["Hz"]): r for r in rows if r["model"] == "ЗЯ + LT"}
    assert base.keys() == boosted.keys() and len(base)>200
    print(q["project"], len(boosted), "frequency pairs checked via CSV")
    for f, r in boosted.items():
        h = denominator(f, 60)/denominator(f, 30)
        equal(float(r["gain_LT_dB"]), db(h), "analog gain")
        equal(float(r["dBSPL"])-float(base[f]["dBSPL"]), db(h), "SPL gain")
        delta = float(r["deg"])-float(base[f]["deg"])-math.degrees(cmath.phase(h))
        equal(math.remainder(delta,360), 0, "phase change")
        load = re + 1j*math.tau*f*le/1000 + re*(30/qes)/(30/qms+1j*(f-60**2/f))
        current = 2.83*h/load
        equal(float(r["V_rms"]), abs(2.83*h), "RMS voltage")
        equal(float(r["A_rms"]), abs(current), "RMS current")
        equal(float(r["W_load"]), (2.83*h*current.conjugate()).real, "terminal W")
        equal(float(r["W_cu"]), re*abs(current)**2, "copper W")

    # Exact frequencies from the exported DSP and the solver's single-Hz mode.
    # The standard CSV has neither exactly 30 Hz nor exactly 60 Hz.
    exact = page.evaluate("""q => {
        const response = simulate({...q, source13:true, sourceHz13:30});
        const {f, z, zPhase, power} = response.rows[0];
        return [response.fc, response.qtc, f, z, zPhase, power];
    }""", saved)
    fc, qc, freq, z, deg, loss = exact
    equal(fc, 60, "Fc")
    equal(qc, 1/math.sqrt(2), "Qtc")
    equal(freq, 30, "probe frequency")
    h30 = from_export(coefs, 30)
    if not electrical:
        for f, expected in [(30,9.29418925714),(60,2.74701056942)]:
            h = from_export(coefs, f)
            equal(db(h), expected, "gain dB")
            equal(math.degrees(cmath.phase(h)), -46.68614334, "phase degrees")
            print(f"{f} Hz: {db(h):+.6f} dB, {math.degrees(cmath.phase(h)):.6f} deg")
        equal(db(from_export(coefs, 0)), 12.04119982656, "DC dB")
        equal(db(from_export(coefs, math.inf)), 0, "high asymptote dB")
        ideal = -(30**2)/denominator(30,60)
        equal(db(ideal*h30), -3.01029995664, "corrected ideal response at Ft")
        print("LT DC +12.0412 dB, HF 0 dB, ideal sealed response at 30 Hz -3.0103 dB")
        return

    load = cmath.rect(z, math.radians(deg))
    equal(abs(load-(6+8j)), 0, "complex load at 30 Hz")
    volts = 2.83*abs(h30)
    amps = math.sqrt(loss/re)*abs(h30)
    # 4 ohms is a separate rating convention, not the winding resistance.
    nominal = volts**2/4
    apparent = volts*amps
    active = (volts*(volts/load).conjugate()).real
    copper = loss*abs(h30)**2
    equal(volts, 8.2507969312061, "V RMS")
    equal(amps, .82507969312061, "A RMS")
    equal(nominal, 17.0189125, "4 ohm equivalent W")
    equal(apparent, 6.807565, "VA")
    equal(active, 4.084539, "terminal W")
    equal(active, amps**2*load.real, "terminal W via I")
    assert 0 < copper < active < apparent < nominal
    # Independent RMS threshold checks. The application's limit input is voltage only.
    for vmax, imax, flags in [(8,.8,(True,True)),(8,1,(True,False)),
                              (9,.8,(False,True)),(9,1,(False,False))]:
        assert (volts>vmax, amps>imax) == flags
    print(f"30 Hz at 6+j8 ohm: {volts:.7f} V RMS, {amps:.8f} A RMS, "
          f"{apparent:.6f} VA, {active:.6f} W, {copper:.6f} W winding, "
          f"4 ohm rating {nominal:.7f} W. Both 8 V / 0.8 A exceeded.")


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run tests without python -O")
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        with local_app(b, Path(sys.argv[1] if len(sys.argv) > 1 else "dist")) as p:
            p.set_default_timeout(9000)
            p.click("#iwClose")
            original = download(p)
            reference(p, original, electrical=False)
            reference(p, original, electrical=True)
            for connection, lr in [("single", "none"), ("series", "none"), ("parallel", "none"),
                                   ("parallel", "lp"), ("iso", "hp")]:
                exercise(p, original, connection, lr)
        b.close()
