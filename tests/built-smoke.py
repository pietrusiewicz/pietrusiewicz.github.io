"""Browser smoke test of the actual minified release, separate from source tests."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

LAKES = ["mamry","sniardwy","swiecajty","dobskie","goldap","niegocin",
         "kisajno","talty","mikolajskie","beldany","ros","nidzkie"]
root = Path(__file__).resolve().parents[1] / "dist"
with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch()
    for mobile in [False, True]:
        page = browser.new_page(viewport={"width":390 if mobile else 1366,"height":844 if mobile else 768},
                                has_touch=mobile, is_mobile=mobile, reduced_motion="no-preference")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("https://**", lambda route: route.abort())
        page.goto(f"http://127.0.0.1:{server.server_port}/")
        page.wait_for_selector(".ridges svg")
        if mobile:
            page.touchscreen.tap(22,25)
        else:
            page.mouse.click(22,25)
        page.wait_for_function("document.querySelector('.scene').inert")
        picker = page.locator(".dock select")
        for lake in LAKES:
            picker.select_option(lake)
            page.wait_for_function("key=>document.querySelector('.ridges svg')?.dataset.lake===key", arg=lake)
            assert page.locator(".water canvas").count() == 1, lake
            assert page.locator(".bg title,.bg [title]").count() == 0, lake
        assert page.locator(".lake-map-trigger").count() == 1
        page.locator(".view-toggle").click()
        page.wait_for_function("!document.querySelector('.scene').inert")
        page.locator("#karta").press("Enter")
        assert page.locator(".front").evaluate("el=>el.inert")
        assert not errors, errors
        page.close()
    browser.close()
    print("Minified portfolio: desktop and mobile, 12 lakes, water, card, zero page errors.")
