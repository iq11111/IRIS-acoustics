"""Offline transfer to a front horn through the ordinary driver-profile editor."""
import argparse
import json
import math
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from browser import download, local_app, params


def open_profile(page):
    page.click('[data-menu="3"]')
    page.fill("#query14", "Профиль диффузора")
    page.press("#query14", "Enter")
    expect(page.locator("#pf15_curve")).to_be_visible()


def run(page):
    for key in ("iwProject", "iwClose", "go20_box", "horn"):
        page.click("#" + key)
    source = params(download(page))
    assert source["horn"] and source["diam"] >= 180
    open_profile(page)
    fields = dict(d1=180, d2=155, d3=100, h1=5, h2=22, h3=10, outer=180, curve=10)
    for key, value in fields.items():
        page.fill("#pf15_" + key, str(value))
    page.check("#pf15_use")
    page.fill("#pf15_rest", "0.5")
    expect(page.locator("#pf15_error")).to_have_attribute("data-code", "CONE_CURVE_LIMIT")
    expect(page.locator("#pf15_error")).to_contain_text("4,25")
    expect(page.locator('#pf15_box [aria-invalid="true"]')).to_have_count(1)
    expect(page.locator("#pf15_curve")).to_have_attribute("aria-invalid", "true")
    expect(page.locator("#pf15_save")).to_be_disabled()
    page.click("#pf15_cancel")
    current = params(download(page))
    assert current["vtc"] == source["vtc"]
    assert current.get("profile15") == source.get("profile15")

    open_profile(page)
    fields["h3"] = 10.000000012345
    fields["curve"] = 4.25
    for key, value in fields.items():
        page.fill("#pf15_" + key, str(value))
    # Select an explicit surround with no assumed roll contribution.
    page.select_option("#pf15_surround", value="unknown")
    page.check("#pf15_use")
    page.fill("#pf15_rest", "0.5")
    expect(page.locator("#pf15_save")).to_be_enabled()
    page.click("#pf15_save")
    first = params(download(page))
    # Independent midpoint quadrature of an axisymmetric cross-section, mm^3 -> litres.
    g = fields
    radius, cap, cone = g["d1"]/2, g["d3"]/2, g["d2"]/2
    rise = g["h2"] - g["h3"]
    sphere = (cap**2+rise**2)/(2*rise)
    def depth(r):
        if r < cap:
            return g["h3"] + sphere - math.sqrt(sphere**2-r*r)
        if r <= cone:
            u = (r-cap)/(cone-cap)
            return g["h2"]+(g["h1"]-g["h2"])*u+4*g["curve"]*u*(1-u)
        return g["h1"]
    n = 36_000
    dr = radius/n
    litres = sum(2*math.pi*(i+.5)*dr*depth((i+.5)*dr)*dr for i in range(n))/1e6
    assert abs(first["vtc"] - (.5 + litres)) < 2e-8
    assert first["profile15"]["h3"] == g["h3"]
    # Saving again without edits must preserve the measured double and Vtc.
    open_profile(page)
    expect(page.locator("#pf15_h3")).to_have_value(str(g["h3"]))
    page.click("#pf15_save")
    second = params(download(page))
    assert second["profile15"] == first["profile15"]
    assert second["vtc"] == first["vtc"]
    return dict(invalidField="curve", excludedVtc=source["vtc"],
                expectedValidVtcL=.5+litres, observedValidVtcL=second["vtc"], preservedH3Mm=second["profile15"]["h3"])


def reopen_flat_sketch(page, file):
    page.click("#iwClose")
    page.locator("#file").set_input_files(str(file.resolve()))
    loaded = params(download(page))
    assert loaded["profileSketchR10"]["piston"] == "flat" and not loaded.get("dims")
    open_profile(page)
    for key, text in loaded["profileSketchR10"].items():
        if key != "piston":
            page.fill("#pf15_" + key, text)
    expect(page.locator("#pf15_error")).to_have_attribute("data-code", "PROFILE_PISTON")
    expect(page.locator("#pf15_save")).to_be_disabled()
    page.click("#pf15_cancel")
    page.click("#go20_speaker")
    page.click("#d21Dims")
    expect(page.locator("#dm_piston")).to_have_value("flat")
    page.select_option("#dm_piston", "cone")
    page.click("#dm_apply")
    expect(page.locator("#dm_piston")).to_be_hidden()
    current = params(download(page))
    assert current["dims"]["piston"] == "cone"
    open_profile(page)
    for key, text in loaded["profileSketchR10"].items():
        if key != "piston":
            page.fill("#pf15_" + key, text)
    expect(page.locator("#pf15_save")).to_be_enabled()
    page.click("#pf15_save")
    applied = params(download(page))
    assert "profileSketchR10" not in applied
    assert applied["profile15"]["d1"] == 180
    return dict(restoredShape="flat", explicitChange="cone", appliedProfile=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dist", type=Path)
    parser.add_argument("--flat-project", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw, pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH")) as browser:
        with local_app(browser, args.dist) as p:
            print(json.dumps(run(p)))
        if args.flat_project:
            with local_app(browser, args.dist) as p:
                print(json.dumps(reopen_flat_sketch(p, args.flat_project)))
