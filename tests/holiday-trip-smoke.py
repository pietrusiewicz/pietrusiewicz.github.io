"""Browser play-through of the actual game entry; no state mutation."""
import functools,http.server,pathlib,threading,os
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=pathlib.Path(os.environ.get("HOLIDAY_SCREENSHOTS",str(ROOT/"screenshots")))
OUT.mkdir(parents=True,exist_ok=True)
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}"
def walk(page,x,z):
    m=page.locator("#map-player")
    for axis,target,positive,negative in [("x",x,"d","a"),("z",z,"s","w")]:
        for _ in range(10):
            delta=target-float(m.get_attribute("data-"+axis))
            if abs(delta)<1.9: break
            key=positive if delta>0 else negative
            page.keyboard.down(key)
            page.wait_for_timeout(min(1500,max(150,abs(delta)/7.8*1000)))
            page.keyboard.up(key)
        else: raise AssertionError(f"Unable to reach {axis}:{target}; actual {m.get_attribute('data-'+axis)}")
def press(page,button):
    page.get_by_role("button",name=button,exact=True).click()
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(**({"channel":"chrome"} if os.name=="nt" else {"executable_path":os.environ.get("CHROMIUM_PATH","/usr/bin/chromium")}),headless=True,args=["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"])
    for label,viewport in [("desktop",{"width":1365,"height":920}),("mobile",{"width":390,"height":844})]:
      page=browser.new_page(viewport=viewport,has_touch=label=="mobile",is_mobile=label=="mobile")
      errors=[]; bad=[]
      page.on("pageerror",lambda e: errors.append(str(e)))
      page.on("response",lambda r:bad.append(str(r.status)+" "+r.url) if r.status>=400 else None)
      page.goto(base+"/arcade/")
      expect(page.locator(".card:visible")).to_have_count(3)
      press(page,"Podróże")
      expect(page.locator(".card:visible h3")).to_have_text("Holiday Trip Simulator")
      page.locator(".card:visible .button").click()
      expect(page).to_have_title("Holiday Trip Simulator")
      expect(page.locator("[data-arcade-back]")).to_have_attribute("href","../")
      assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
      page.screenshot(path=str(OUT/f"holiday-menu-{label}.png"),full_page=True)
      page.locator("[data-kind=car]" if label=="desktop" else "[data-kind=plane]").click()
      press(page,"Rozpocznij podróż →")
      expect(page.locator("#journey")).to_be_visible()
      expect(page.locator("#journey-route")).to_contain_text("Kowno" if label=="desktop" else "przesiadka")
      press(page,"Dotrzyj na miejsce →")
      expect(page.locator("#dialog-title")).to_have_text("Dzień dobry, podróżniku!")
      press(page,"Zwiedzam")
      expect(page.locator("#world canvas")).to_be_visible()
      expect(page.locator("#wallet")).to_have_text("30 €" if label=="desktop" else "23 €")
      page.wait_for_timeout(250)
      if label=="desktop":
        page.locator("#world canvas").hover(position={"x":500,"y":400})
        for i in range(4): page.mouse.wheel(0,-120)
        expect(page.locator("#world")).to_have_attribute("data-camera","fpp")
        expect(page.locator("#world")).to_have_attribute("data-avatar","false")
        page.screenshot(path=str(OUT/"holiday-first-person-desktop.png"))
        for i in range(4): page.mouse.wheel(0,120)
        expect(page.locator("#world")).to_have_attribute("data-camera","tpp")
        expect(page.locator("#world")).to_have_attribute("data-avatar","true")
      else:
        page.locator("#camera-mode").tap()
        expect(page.locator("#world")).to_have_attribute("data-camera","fpp")
        expect(page.locator("#world")).to_have_attribute("data-avatar","false")
        page.locator("#camera-mode").tap()
        expect(page.locator("#world")).to_have_attribute("data-camera","tpp")
      if label=="mobile":
        btn=page.get_by_role("button",name="Idź na północ")
        b=btn.bounding_box()
        cdp=page.context.new_cdp_session(page)
        z0=float(page.locator("#map-player").get_attribute("data-z"))
        cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":b["x"]+b["width"]/2,"y":b["y"]+b["height"]/2}]})
        page.wait_for_timeout(600)
        cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        assert float(page.locator("#map-player").get_attribute("data-z"))<z0-1
      walk(page,-18,0);expect(page.locator("#near")).to_have_text("Tablica z mapą")
      page.keyboard.press("e");press(page,"Zapisz w dzienniku")
      walk(page,0,-16);expect(page.locator("#near")).to_have_text("Muzeum portowe")
      page.locator("#interact").click();press(page,"Kup bilet 8 €")
      expect(page.locator("#wallet")).to_have_text("22 €" if label=="desktop" else "15 €")
      page.locator("#interact").click();press(page,"Wróć")
      expect(page.locator("#wallet")).to_have_text("22 €" if label=="desktop" else "15 €")
      walk(page,24,0);expect(page.locator("#near")).to_have_text("Widok na port")
      page.locator("#interact").click();press(page,"Zapisz zdjęcie")
      expect(page.locator("#progress")).to_have_text("3 / 3")
      page.screenshot(path=str(OUT/f"holiday-game-{label}.png"))
      page.locator("#pause").click()
      old=page.locator("#clock").inner_text();page.wait_for_timeout(1500);expect(page.locator("#clock")).to_have_text(old)
      press(page,"Wznów")
      walk(page,-18,18);expect(page.locator("#near")).to_have_text("Punkt powrotu")
      page.locator("#interact").click();press(page,"Zakończ dzień")
      expect(page.locator("#summary-title")).to_have_text("Podróż zakończona")
      expect(page.locator("#summary-stats")).to_contain_text("3 / 3")
      page.screenshot(path=str(OUT/f"holiday-summary-{label}.png"))
      press(page,"Zaplanuj następną podróż →")
      page.locator("[data-kind=coach]").click()
      press(page,"Rozpocznij podróż →");press(page,"Dotrzyj na miejsce →");press(page,"Zwiedzam")
      expect(page.locator("#wallet")).to_have_text("36 €");expect(page.locator("#progress")).to_have_text("0 / 3")
      page.locator("#pause").click();press(page,"Zacznij od nowa")
      expect(page.locator("#menu")).to_be_visible();expect(page.locator("canvas")).to_have_count(0)
      assert not errors,errors
      assert not bad,bad
      print(label,"PASS",flush=True);page.close()
    browser.close()
finally: server.shutdown()
