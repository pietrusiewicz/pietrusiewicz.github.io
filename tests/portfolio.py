"""Run with python3 tests/portfolio.py after installing Playwright and Chromium."""
from functools import partial
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_layout(page):
    page.locator(".view-toggle").focus()  # Keyboard access reveals the pilot.
    heights = {}
    for w, h in [(320, 568), (390, 844), (760, 800), (761, 800),
                 (844, 390), (1366, 768), (1440, 900)]:
        page.set_viewport_size(dict(width=w, height=h))
        page.evaluate("window.scrollTo(0,0)")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), w
        card = page.locator("#karta").bounding_box()
        heights[w] = card["height"]
        if h >= 768:
            assert card["y"] + card["height"] <= page.locator(".dock").bounding_box()["y"], w
        assert page.locator(".back-contact a").first.bounding_box()["height"] >= 38
        page.locator("#karta").press("Enter")
        assert page.locator(".front").evaluate("el => el.inert")
        assert page.locator(".project-card").count() == 4
        page.locator("#karta").press("Enter")
    assert abs(heights[760] - heights[761]) < 3


def check_views(page):
    first = page.locator("select").input_value()
    page.reload()
    assert page.locator("select").input_value() != first
    page.locator(".view-toggle").focus()
    for name in ["mamry", "sniardwy", "swiecajty", "dobskie"]:
        page.select_option("select", name)
        page.wait_for_function("key => document.querySelector('.ridges svg')?.dataset.lake === key", arg=name)
        page.locator("summary").click()
        page.wait_for_function("key => { const img = document.querySelector('.credits img'); return img.src.endsWith(key + '.jpg') && img.complete && img.naturalWidth > 0; }", arg=name)
        assert page.locator(".credits img").get_attribute("src").endswith("/assets/lakes/" + name + ".jpg")
        assert page.locator(".credits p[data-lake]:visible").get_attribute("data-lake") == name
        page.keyboard.press("Escape")
    for name in ["goldap", "niegocin", "kisajno", "talty", "mikolajskie", "beldany", "ros", "nidzkie"]:
        page.select_option("select", name)
        page.wait_for_function("key => document.querySelector('.ridges svg')?.dataset.lake === key", arg=name)
        assert page.locator(".physical-water canvas").count() == 1
        # All illustrated tree trunks must touch a filled land path.
        floating = page.locator(".ridges svg").evaluate("""svg => {
          const shore=svg.querySelector(".shore");
          const ground=[...shore.children].filter(n=>n.localName==="path");
          return [...shore.children].filter(n=>n.localName==="g" && n.getAttribute("transform")?.includes("scale(")).filter(n=>{
            const p=n.getAttribute("transform").match(/translate\\(([\\d.]+) ([\\d.]+)\\)/);
            return p&&!ground.some(g=>g.isPointInFill(new DOMPoint(+p[1],+p[2]-.1)));
          }).length;
        }""")
        assert floating == 0, (name, floating)
        assert page.locator(".lake-house").count() == {"niegocin":14, "mikolajskie":29}.get(name,0)
        page.locator("summary").click()
        assert page.locator(".credits img").evaluate("el => el.hidden")
        assert page.locator(".credits p[data-lake]:visible").get_attribute("data-lake") == name
        page.keyboard.press("Escape")
    page.select_option("select", "dobskie")
    page.wait_for_function("document.querySelector('.ridges svg')?.dataset.lake === 'dobskie'")


def check_dock(page):
    page.reload()
    dock = page.locator(".dock")
    assert dock.get_attribute("data-visible") == "false"
    page.mouse.click(100, 40)
    assert dock.get_attribute("data-visible") == "true"
    assert page.locator(".scene").evaluate("el => el.inert")
    page.mouse.click(120, 45)
    assert dock.get_attribute("data-visible") == "false"
    page.mouse.click(900, 750)
    assert dock.get_attribute("data-visible") == "true"
    page.keyboard.press("Escape")
    assert dock.get_attribute("data-visible") == "false"
    assert not page.locator(".scene").evaluate("el => el.inert")
    page.locator(".view-toggle").focus()
    assert dock.get_attribute("data-visible") == "true"


def check_mouse(page):
    initial = page.locator("html").get_attribute("data-tryb-pory")
    page.mouse.move(100, 40)
    assert not page.locator(".sky-brightness").evaluate("el => el.classList.contains(\'is-visible\')")
    page.mouse.click(100, 40)
    assert page.locator("html").get_attribute("data-tryb-pory") != initial
    assert page.locator(".sky-brightness").evaluate("el => el.classList.contains(\'is-visible\')")
    assert not page.locator(".scene").evaluate("s => s.inert")
    page.locator(".view-toggle").click()
    assert page.locator(".scene").evaluate("s => s.inert")
    assert page.locator(".flying-cormorant").count() == 0
    field = page.locator(".physical-water")
    before = int(field.get_attribute("data-impulses") or 0)
    page.mouse.click(840, 740, button="right")
    assert int(field.get_attribute("data-impulses") or 0) == before
    page.emulate_media(reduced_motion="no-preference")
    page.wait_for_timeout(100)
    page.mouse.down(button="right")
    page.mouse.up(button="right")
    assert int(field.get_attribute("data-impulses") or 0) == before
    page.mouse.move(840, 740)
    page.mouse.move(850, 740)
    assert int(field.get_attribute("data-impulses") or 0) > before
    page.mouse.down()
    page.mouse.up()
    assert float(field.get_attribute("data-last-power")) == 1.35
    island = page.locator('.shore path[d^="M116 283Q"]')
    island.click(force=True)
    assert page.locator(".flying-cormorant").count() == 0
    assert page.locator('.shore use[href="#snag"]').count() == 4
    assert page.locator(".perched-cormorant").count() == 12
    bird = page.locator(".perched-cormorant").first
    bird.click(force=True)
    assert page.locator(".flying-cormorant").count() == 1
    assert page.locator(".ridges svg .cormorant-flights .flying-cormorant").count() == 1
    page.mouse.move(900, 410)
    page.mouse.wheel(0, -900)
    page.wait_for_function("document.querySelector('[data-zoom=\"0\"]').textContent === '300%'")
    box = page.locator(".landscape").bounding_box()
    assert abs(box["x"] + 1800) < 1 and abs(box["y"] + 820) < 1
    page.mouse.down()
    page.mouse.move(980, 510, steps=5)
    page.mouse.up()
    assert abs(page.locator(".landscape").bounding_box()["x"] - box["x"] - 80) < 1
    page.keyboard.press("0")
    page.keyboard.press("=")
    assert page.locator('[data-zoom="0"]').text_content() == "125%"
    page.keyboard.press("Escape")
    assert not page.locator(".scene").evaluate("s => s.inert")


def check_touch(page):
    page.locator(".tech button").first.tap()
    assert page.locator("output").inner_text() == "Linux"
    assert not page.locator(".front").evaluate("s => s.inert")
    page.touchscreen.tap(20, 25)
    page.wait_for_function("document.querySelector('.scene').inert")
    assert page.locator(".dock").get_attribute("data-visible") == "true"
    client = page.context.new_cdp_session(page)
    for event, y in [("touchStart", 430), ("touchMove", 380),
                     ("touchMove", 300), ("touchEnd", 0)]:
        points = [dict(x=170, y=y)] if y else []
        client.send("Input.dispatchTouchEvent", dict(type=event, touchPoints=points))
    assert page.locator(".flying-cormorant").count() == 0
    assert int(page.locator(".physical-water").get_attribute("data-impulses") or 0) == 0
    assert page.locator(".landscape").bounding_box()["width"] > 390
    page.locator(".view-toggle").tap()
    page.wait_for_function("!document.querySelector('.scene').inert")
    assert not page.locator(".scene").evaluate("s => s.inert")


def check_game(page, mobile):
    page.evaluate("window.originalRandomForGame = Math.random; Math.random = () => .01")
    opener = page.locator("[data-game-open]")
    opener.click()
    game = page.locator("#tech2048")
    grid = page.locator("[data-game-board]")
    assert not game.evaluate("el => el.hidden")
    assert page.locator(".techs").evaluate("el => el.hidden")
    assert grid.locator(".game-tile").count() == 16
    assert grid.locator('[data-value="2"]').count() == 2
    if mobile:
        box = grid.bounding_box()
        client = page.context.new_cdp_session(page)
        y = round(box["y"] + box["height"] * .3)
        for event, x in [("touchStart", .8), ("touchMove", .55), ("touchMove", .2), ("touchEnd", None)]:
            points = [] if x is None else [dict(x=round(box["x"] + box["width"] * x), y=y)]
            client.send("Input.dispatchTouchEvent", dict(type=event, touchPoints=points))
    else:
        page.keyboard.press("ArrowLeft")
    assert page.locator("[data-game-score]").inner_text() == "4"
    assert grid.locator('[data-value="4"]').count() == 1
    page.locator("[data-game-reset]").click()
    assert page.locator("[data-game-score]").inner_text() == "0"
    assert page.locator("[data-game-best]").inner_text() == "4"
    if mobile:
        opener.click()
    else:
        page.keyboard.press("Escape")
    assert game.evaluate("el => el.hidden")
    assert not page.locator(".techs").evaluate("el => el.hidden")
    assert not page.locator(".front").evaluate("el => el.inert")
    page.evaluate("Math.random = window.originalRandomForGame")


def check_ambient(page):
    page.emulate_media(reduced_motion="no-preference")
    for name in ["mamry", "sniardwy", "swiecajty", "dobskie", "goldap", "niegocin", "kisajno", "talty", "mikolajskie", "beldany", "ros", "nidzkie"]:
        page.select_option("select", name)
        page.wait_for_function("key => document.querySelector('.ridges svg')?.dataset.lake === key", arg=name)
        assert page.locator(".lake-texture").count() == 0
        assert page.locator(".lake-reflection").count() == 1
        assert page.locator(".lake-boat,.lake-sailboat,.lake-moored").count() == 0
        assert page.locator(".water > path,.lake-reflection path").count() == 0
        assert page.locator(".lake-reflection stop").count() == 4
        reflection = page.locator(".shore-reflections")
        assert reflection.count() == 1
        assert int(reflection.get_attribute("data-sections")) >= 1
        assert int(reflection.get_attribute("data-shapes")) >= 1
        assert reflection.evaluate("el => getComputedStyle(el).pointerEvents") == "none"
        assert page.locator(".physical-water canvas").count() == 1
        assert page.locator(".reed-wind").count() <= 12
        if name == "sniardwy":
            assert page.locator(".reed-wind").count() > 0
            assert page.locator(".reed-hit").count() > 100
            assert page.locator(".reed-reacting").count() <= 5
        assert page.locator(".lake-reflection").evaluate("el => getComputedStyle(el).animationName") == "lake-shimmer"
    page.select_option("select", "dobskie")
    page.wait_for_function("document.querySelector('.ridges svg')?.dataset.lake === 'dobskie'")
    page.mouse.move(50, 180)
    page.mouse.move(1100, 620)
    assert page.locator(".ridges").evaluate("el => el.style.transform") == ""
    tech = page.locator(".tech button").first
    tech.hover()
    assert page.locator(".tech-heading output").inner_text() == ""
    tech.click()
    assert page.locator(".tech-heading output").inner_text() == "Linux"
    tech.click()
    page.emulate_media(reduced_motion="reduce")
    assert page.locator(".lake-reflection").evaluate("el => getComputedStyle(el).animationName") == "none"


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    handler = partial(QuietHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
        errors = []
        for mobile in [False, True]:
            page = browser.new_page(viewport=dict(width=390, height=844),
                                    has_touch=mobile, is_mobile=mobile,
                                    reduced_motion="no-preference" if mobile else "reduce")
            page.set_default_timeout(4000)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.route("https://**", lambda route: route.abort())
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            if mobile:
                check_touch(page)
                check_game(page, True)
            else:
                check_layout(page)
                check_views(page)
                check_dock(page)
                check_ambient(page)
                check_mouse(page)
                check_game(page, False)
        assert not errors, errors
        browser.close()
        server.shutdown()
        print("Portfolio OK")
