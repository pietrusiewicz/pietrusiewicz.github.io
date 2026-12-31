"""Browser smoke test for the reorganized static portfolio entry point."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright

LAKES = ['mamry','sniardwy','swiecajty','dobskie','goldap','niegocin',
         'kisajno','talty','mikolajskie','beldany','ros','nidzkie']
PHOTOS = ['mamry','sniardwy','swiecajty','dobskie']

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

root = Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,args=['--enable-unsafe-swiftshader'])
    for mobile in [False,True]:
        page=browser.new_page(viewport={"width":390 if mobile else 1440,"height":844 if mobile else 900},
                              is_mobile=mobile,has_touch=mobile,reduced_motion="reduce")
        errors=[]; failed=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("response",lambda r: failed.append(r.url) if r.url.startswith("http://127.0.0.1:") and r.status>=400 else None)
        page.route("https://**",lambda route:route.abort())
        page.goto(f"http://127.0.0.1:{server.server_port}/")
        page.wait_for_selector(".ridges svg")
        assert page.locator(".signature").evaluate("img=>img.complete && img.naturalWidth>0")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.locator("#karta").press("Enter")
        assert page.locator(".front").evaluate("el=>el.inert")
        assert page.locator(".project-card").count()==4
        assert page.locator(".project-card").filter(has_text="Goal Atlas").get_attribute("href")=="https://pietrusiewicz.github.io/arcade/goal-atlas/"
        page.locator("#karta").press("Enter")
        if mobile: page.touchscreen.tap(22,25)
        else: page.mouse.click(22,25)
        page.wait_for_function("document.querySelector('.scene').inert")
        picker=page.locator(".dock select")
        for lake in LAKES:
            picker.select_option(lake)
            page.wait_for_function("name=>document.querySelector('.ridges svg')?.dataset.lake===name",arg=lake)
            assert page.locator(".water canvas").count()==1,lake
            assert page.locator(".ridges svg title,.ridges svg [title]").count()==0,lake
        page.locator(".credits summary").click()
        for lake in PHOTOS:
            picker.select_option(lake)
            page.wait_for_function("name=>{const img=document.querySelector('.credits img');return img.src.endsWith('/assets/lakes/'+name+'.jpg')&&img.complete&&img.naturalWidth>0}",arg=lake)
        page.goto(f"http://127.0.0.1:{server.server_port}/atlasgoal/")
        page.wait_for_url("**/arcade/goal-atlas/career.html")
        assert page.title()=="Goal Atlas"
        assert page.locator("[data-arcade-back]").get_attribute("href")=="../"
        assert page.locator("#arcade-xp").count()==1
        assert page.locator("body").evaluate("el=>getComputedStyle(el).backgroundColor")=="rgb(22, 34, 29)"
        page.locator("#career-setup").wait_for(state="visible")
        assert "stadium-surroundings.svg" in page.locator(".career-bg").evaluate("el=>getComputedStyle(el).backgroundImage")
        page.locator("#setup-league").select_option("pl-ekstraklasa-2026")
        assert page.locator("#setup-league option").count()==15
        assert page.locator("#career-club option").count()==19
        page.locator("#career-club").select_option("pl-slask")
        page.locator("#start-career").click()
        assert len(page.locator("#travel-outline").get_attribute("d"))>500
        first_scene=page.locator(".career-bg").get_attribute("data-scene")
        assert first_scene and page.locator(".career-bg").get_attribute("data-club")=="pl-slask"
        page.get_by_role("tab",name="Season",exact=True).click()
        page.locator('#season [data-target="competitions"]').click()
        assert page.locator("#competition-list button").count()==15
        page.get_by_role("tab",name="Season",exact=True).click()
        page.locator('#season [data-target="career-table"]').click()
        assert page.locator("#league-table tr").count()==18
        page.evaluate("localStorage.setItem('virsliga-career-v1', JSON.stringify({version:1,competition:'pl-ekstraklasa-2026',highlights:{m1:'Goal'},results:{m1:{}},trainingDays:['2026-07-14']}))")
        page.goto(f"http://127.0.0.1:{server.server_port}/arcade/")
        assert page.title()=="Beginner3D Arcade"
        page.wait_for_function("document.querySelector('#arcade-xp')?.textContent === '17 XP'")
        assert page.locator(".topbar > a.back-b3d").get_attribute("href")=="https://beginner3d.duckdns.org/"
        assert page.locator(".card").count()==4
        page.get_by_role("button",name="Podróże",exact=True).click()
        assert page.locator(".card:visible h3").inner_text()=="Holiday Trip Simulator"
        page.get_by_role("button",name="Wszystkie",exact=True).click()
        assert page.locator(".card:visible").count()==4
        page.get_by_role("button",name="Eksploracja",exact=True).click()
        assert page.locator(".card:visible").count()==1
        assert page.locator(".card:visible h3").inner_text()=="Kocie osiedle"
        page.locator(".card[data-category='explore']").get_by_role("link",name="Zagraj",exact=True).click()
        page.wait_for_url("**/arcade/cat-estate/")
        page.locator("#cat-start").wait_for(state="visible")
        assert page.locator("canvas").count()==0
        assert page.locator("#arcade-xp").count()==0
        page.locator("[data-arcade-back]").click()
        page.wait_for_url("**/arcade/")
        assert page.locator(".card:visible").count()==4
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.evaluate("localStorage.removeItem('virsliga-career-v1')")
        page.locator(".card[data-category='racing']").get_by_role("link",name="Zagraj",exact=True).click()
        assert page.title()=="Road Racer • Mazury"
        page.locator("#mouse").wait_for(state="visible")
        page.wait_for_function("document.querySelectorAll('#route-select option').length === 4 && !!document.querySelector('#route-select option[value=wegorzewo]')")
        page.locator("#rr-loading").wait_for(state="hidden",timeout=120000)
        assert page.locator(".rr-menu-preview").is_visible()
        assert page.locator("canvas").count()==0
        page.locator("#tab-routes").click()
        assert page.locator("#routes").is_visible()
        page.locator("#route-map-open").click()
        page.locator("#rr-custom-tab").click()
        page.locator("#rr-custom-panel").wait_for(state="visible")
        page.wait_for_function("document.querySelector('#rr-area').value==='wegorzewo' && !document.querySelector('#rr-custom-start').disabled && document.querySelectorAll('#rr-custom-roads path').length>0")
        page.select_option("#rr-area","goldap")
        page.wait_for_function("!document.querySelector('#rr-custom-start').disabled")
        page.locator("#rr-custom-start").select_option("1682532551")
        page.locator("#rr-custom-finish").select_option("11827449458")
        page.wait_for_function("document.querySelector('#rr-custom-status')?.textContent.includes('1,47 km')")
        page.locator("#rr-custom-drive").click()
        page.wait_for_function("typeof route!=='undefined' && route.custom && route.start===1682532551 && typeof previous!=='undefined' && previous==='menu'")
        assert page.locator("#xp-goal").inner_text()=="Trasa własna · rekord lokalny, bez XP"
        page.locator("#tab-routes").click()
        page.locator("#route-select").select_option("goldap")
        page.wait_for_url("**/arcade/road-racer/?route=goldap")
        page.locator("#rr-loading").wait_for(state="hidden",timeout=120000)
        page.wait_for_function("typeof previous!=='undefined' && previous==='menu'")
        page.wait_for_function("document.querySelector('#heading')?.textContent.includes('Gołdap')")
        assert page.locator("#route-select").input_value()=="goldap"
        assert page.locator("#service").inner_text()=="Stan 100%"
        assert page.locator("#sound-mute").count()==1
        page.locator("#arcade-header").wait_for(state="visible")
        assert page.locator("#arcade-xp").inner_text()=="0 XP"
        page.evaluate("localStorage.setItem('rr-02-goldap', '40')")
        page.reload()
        page.wait_for_function("document.querySelector('#arcade-xp')?.textContent === '10 XP'")
        page.locator("canvas").wait_for(state="visible")
        page.locator("#go").click()
        page.locator("#minimap").wait_for(state="visible")
        assert page.locator("#arcade-header").is_hidden()
        assert page.locator("#mini-track").get_attribute("d").startswith("M")
        assert page.locator("#gear").inner_text()=="1"
        assert page.locator("#tachometer").is_visible()
        assert page.locator("#tachometer").get_attribute("aria-valuemax")=="8000"
        assert page.locator("#countdown").is_visible()
        assert page.evaluate("t===0 && s===0")
        page.wait_for_function("countdown===0 && t>.75")
        page.locator("#pause").click()
        page.locator("#arcade-header").wait_for(state="visible")
        page.locator("[data-arcade-back]").click()
        page.wait_for_url("**/arcade/")
        page.wait_for_function("document.querySelector('#arcade-xp')?.textContent === '10 XP'")
        page.evaluate("localStorage.removeItem('rr-02-goldap')")
        page.locator(".card[data-category='sport']").get_by_role("link",name="Zagraj",exact=True).click()
        page.wait_for_url("**/arcade/goal-atlas/career.html")
        assert page.title()=="Goal Atlas"
        page.locator("#setup-league").select_option("pl-wm-iv-2026")
        assert page.locator("#career-club option").count()==17
        page.locator("#career-club").select_option(index=1)
        page.locator("#start-career").click()
        assert len(page.locator("#travel-outline").get_attribute("d"))>500
        assert page.locator(".career-bg").get_attribute("data-scene")!=first_scene
        page.get_by_role("link",name="Return to Arcade").click()
        page.wait_for_url("**/arcade/")
        assert page.title()=="Beginner3D Arcade"
        page.goto(f"http://127.0.0.1:{server.server_port}/atlasgoal/career.html#competitions")
        page.wait_for_url("**/arcade/goal-atlas/career.html#competitions")
        assert page.locator("#competition-list button").count()==15
        assert not errors,errors
        assert not failed,failed
        page.close()
    browser.close()
    print("Asset folder layout: desktop and mobile, 12 SVGs, 4 photos, 4 project cards, no local 404 or JS errors.")
