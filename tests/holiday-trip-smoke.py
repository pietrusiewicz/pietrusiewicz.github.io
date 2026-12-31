"""Browser play-through of actual original controls; map source used only to calculate walks."""
import functools,http.server,pathlib,threading,os,math,heapq
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=pathlib.Path(os.environ.get("HOLIDAY_SCREENSHOTS",str(ROOT/"screenshots")))
OUT.mkdir(parents=True,exist_ok=True)
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}"
def position(page):
    m=page.locator("#map-player")
    return float(m.get_attribute("data-x")),float(m.get_attribute("data-z"))
def dist(a,b):return math.hypot(a[0]-b[0],a[1]-b[1])
def yaw(page):return float(page.locator("#world").get_attribute("data-yaw"))
def drag(page,dx,dy=0):
    b=page.locator("#world").bounding_box()
    x=b["x"]+b["width"]*.56;y=b["y"]+b["height"]*.43
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=1);page.mouse.up()
    page.wait_for_timeout(60)
def orient(page,angle):
    for _ in range(24):
        d=(angle-yaw(page)+math.pi)%(2*math.pi)-math.pi
        if abs(d)<.025:return
        drag(page,max(-110,min(110,d/.0045)))
    raise AssertionError("Could not orient camera")
def walk_segment(page,target,tolerance=2.8):
    for _ in range(25):
        a=position(page);d=dist(a,target)
        if d<tolerance:return
        orient(page,math.atan2(target[0]-a[0],-(target[1]-a[1])))
        page.keyboard.down("w");page.wait_for_timeout(min(2700,max(130,(d-tolerance*.5)/8.6*1000)));page.keyboard.up("w")
    raise AssertionError(f"Unable to reach {target}; at {position(page)}")
def route(data,start,target):
    graph={}
    for road in data["roads"]:
      for a,b in road["s"]:
        a=tuple(a);b=tuple(b);graph.setdefault(a,[]).append((b,dist(a,b)));graph.setdefault(b,[]).append((a,dist(a,b)))
    first=min(graph,key=lambda p:dist(p,start));last=min(graph,key=lambda p:dist(p,target))
    q=[(0,first)];cost={first:0};prev={}
    while q:
      c,n=heapq.heappop(q)
      if n==last:break
      if c!=cost[n]:continue
      for b,d in graph[n]:
        if c+d<cost.get(b,math.inf):cost[b]=c+d;prev[b]=n;heapq.heappush(q,(c+d,b))
    assert last in cost,(first,last)
    out=[last]
    while out[-1]!=first:out.append(prev[out[-1]])
    return list(reversed(out))+[tuple(target)]
def visit(page,data,id):
    target=next(p["p"] for p in data["points"] if p["id"]==id)
    path=route(data,position(page),target)
    for i,p in enumerate(path):
        walk_segment(page,p,5 if i==len(path)-1 else 2.8)
    expect(page.locator("#near")).to_have_text(next(p["name"] for p in data["points"] if p["id"]==id))
def press(page,button):page.get_by_role("button",name=button,exact=True).click()
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(**({"channel":"chrome"} if os.name=="nt" else ({"executable_path":os.environ["CHROMIUM_PATH"]} if "CHROMIUM_PATH" in os.environ else {})),headless=True,args=["--no-sandbox","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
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
      page.wait_for_function("!!window.HOLIDAY_OSM")
      data=page.evaluate("window.HOLIDAY_OSM")
      assert len(data["roads"])==134 and len(data["buildings"])==176 and len(data["water"])==1
      assert any(b["id"]==305602687 and len(b["p"])>10 for b in data["buildings"])
      assert any(r["name"]=="Kūrmājas prospekts" for r in data["roads"])
      page.locator("[data-kind=car]" if label=="desktop" else "[data-kind=plane]").click()
      press(page,"Rozpocznij podróż →")
      if label=="mobile":
        expect(page.locator("#world")).to_have_attribute("data-stage","departure")
        press(page,"Pomiń podróż")
      else: press(page,"Dotrzyj na miejsce →")
      expect(page.locator("#dialog-title")).to_have_text("Dzień dobry, podróżniku!")
      press(page,"Zwiedzam");expect(page.locator("#world canvas")).to_be_visible()
      expect(page.locator("#wallet")).to_have_text("30 €" if label=="desktop" else "23 €")
      expect(page.locator("#map-svg")).to_have_attribute("data-roads","134")
      expect(page.locator(".osm-attribution")).to_be_visible()
      page.wait_for_timeout(250)
      page.screenshot(path=str(OUT/f"holiday-osm-tpp-{label}.png"))
      if label=="desktop":
        page.locator("#world canvas").hover(position={"x":500,"y":400})
        for i in range(4): page.mouse.wheel(0,-120)
        expect(page.locator("#world")).to_have_attribute("data-camera","fpp")
        expect(page.locator("#world")).to_have_attribute("data-avatar","false")
        a=yaw(page);drag(page,100,-45)
        assert abs(yaw(page)-a)>.3 and float(page.locator("#world").get_attribute("data-pitch"))>.12
        pos=position(page);angle=yaw(page)
        page.keyboard.down("w");page.wait_for_timeout(850);page.keyboard.up("w")
        new=position(page);assert (new[0]-pos[0])*math.sin(angle)-(new[1]-pos[1])*math.cos(angle)>1.5
        page.screenshot(path=str(OUT/"holiday-osm-fpp-desktop.png"))
        drag(page,-100,45)
        for i in range(4): page.mouse.wheel(0,120)
        expect(page.locator("#world")).to_have_attribute("data-camera","tpp")
        expect(page.locator("#world")).to_have_attribute("data-avatar","true")
        a=yaw(page);drag(page,75,30);assert abs(yaw(page)-a)>.2
        # Camera reset using the real drag control, then actual street graph walk.
        drag(page,-75,-30)
      else:
        page.locator("#camera-mode").tap()
        expect(page.locator("#world")).to_have_attribute("data-camera","fpp")
        expect(page.locator("#world")).to_have_attribute("data-avatar","false")
        cdp=page.context.new_cdp_session(page);b=page.locator("#world").bounding_box();x=b["x"]+b["width"]*.55;y=b["y"]+b["height"]*.48
        a=yaw(page);cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
        cdp.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x+65,"y":y-30}]})
        cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]});page.wait_for_timeout(150)
        assert abs(yaw(page)-a)>.18
        page.screenshot(path=str(OUT/"holiday-osm-fpp-mobile.png"))
        page.locator("#camera-mode").tap()
        expect(page.locator("#world")).to_have_attribute("data-camera","tpp")
        btn=page.get_by_role("button",name="Idź do przodu");b=btn.bounding_box();pos=position(page)
        cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":b["x"]+b["width"]/2,"y":b["y"]+b["height"]/2}]});page.wait_for_timeout(650)
        cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]});assert dist(pos,position(page))>1
      print(label,"camera and map PASS",flush=True)
      # A complete walk on desktop; mobile independently proves map activity & early return.
      visit(page,data,"map");page.keyboard.press("e");press(page,"Zapisz w dzienniku");print(label,"map task PASS",flush=True)
      if label=="desktop":
        visit(page,data,"museum");page.locator("#interact").click();press(page,"Kup bilet 8 €");expect(page.locator("#wallet")).to_have_text("22 €")
        page.locator("#interact").click();press(page,"Wróć");expect(page.locator("#wallet")).to_have_text("22 €")
        print(label,"museum PASS",flush=True)
        if os.environ.get("HOLIDAY_FULL_ROUTE")=="1":
          visit(page,data,"photo");page.locator("#interact").click();press(page,"Zapisz zdjęcie")
          expect(page.locator("#progress")).to_have_text("3 / 3")
        else: expect(page.locator("#progress")).to_have_text("2 / 3")
        page.screenshot(path=str(OUT/"holiday-osm-museum-desktop.png"))
      else:expect(page.locator("#progress")).to_have_text("1 / 3")
      page.locator("#pause").click();old=page.locator("#clock").inner_text();page.wait_for_timeout(1500);expect(page.locator("#clock")).to_have_text(old);press(page,"Wznów")
      visit(page,data,"return");page.locator("#interact").click();press(page,"Zakończ dzień");print(label,"return PASS",flush=True)
      expect(page.locator("#summary-title")).to_have_text("Podróż zakończona");page.screenshot(path=str(OUT/f"holiday-osm-summary-{label}.png"))
      press(page,"Zaplanuj następną podróż →");page.locator("[data-kind=coach]").click()
      press(page,"Rozpocznij podróż →");press(page,"Dotrzyj na miejsce →");press(page,"Zwiedzam")
      expect(page.locator("#wallet")).to_have_text("36 €");expect(page.locator("#progress")).to_have_text("0 / 3")
      page.locator("#pause").click();press(page,"Zacznij od nowa")
      expect(page.locator("#menu")).to_be_visible();expect(page.locator("canvas")).to_have_count(0)
      assert not errors,errors;assert not bad,bad
      print(label,"PASS",flush=True);page.close()
    browser.close()
finally: server.shutdown()
