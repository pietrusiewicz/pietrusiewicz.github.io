"""Focused browser regression: python3 tests/lake_map.py (Playwright Chromium)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def check_map(page, mobile):
    page.wait_for_selector(".lake-map-trigger", state="attached")
    assert page.locator(".sky-brightness").evaluate("el => el.inert")
    assert page.locator("#lake-map-panel").is_hidden()
    assert page.locator(".lake-map-basemap image").count()==0
    # Hide the card by tapping the sky, not a feature in the lake.
    if mobile:
        page.touchscreen.tap(22, 32)
    else:
        page.mouse.click(22, 32)
    page.wait_for_function("document.querySelector('.scene').inert")
    trigger=page.locator(".lake-map-trigger")
    if mobile:
        trigger.tap()
    else:
        trigger.hover()
    panel=page.locator("#lake-map-panel")
    assert panel.is_visible()
    assert panel.locator("[data-map-lake]").count()==12
    assert 0<panel.locator(".lake-map-basemap image").count()<=9
    assert panel.get_by_text("© OpenStreetMap contributors").is_visible()
    if mobile:
        assert panel.bounding_box()["x"]>=0
    assert panel.locator(".is-selected").count()==1
    marker=panel.locator('[data-map-lake="goldap"]')
    if mobile:
        marker.locator(".lake-map-label-bg").tap()
    else:
        marker.locator(".lake-map-label-bg").click()
    page.wait_for_function("document.querySelector('.ridges svg')?.dataset.lake==='goldap'")
    assert page.locator(".dock select").input_value()=="goldap"
    assert panel.is_hidden()
    assert page.locator(".scene").evaluate("s => s.inert")
    # Reopen with keyboard and close without revealing the card.
    trigger.focus()
    trigger.press("Enter")
    assert panel.is_visible()
    assert panel.locator('[data-map-lake="goldap"]').get_attribute("aria-pressed")=="true"
    trigger.press("Escape")
    assert panel.is_hidden()
    assert page.locator(".scene").evaluate("s => s.inert")
    page.keyboard.press("Escape")
    page.wait_for_function("!document.querySelector('.scene').inert")
    assert page.locator(".sky-brightness").evaluate("el => el.inert")

if __name__=="__main__":
    root=Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=str(root))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
        errors=[]
        for mobile in [False,True]:
            page=browser.new_page(viewport={"width":390 if mobile else 1366,"height":844 if mobile else 768},
                                  has_touch=mobile,is_mobile=mobile,reduced_motion="reduce")
            page.set_default_timeout(5000)
            page.on("pageerror",lambda e: errors.append(str(e)))
            page.route("https://**",lambda route:route.abort())
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            check_map(page,mobile)
            page.close()
        browser.close()
        assert not errors,errors
        print("Lake map desktop + touch OK")
