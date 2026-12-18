from playwright.sync_api import sync_playwright
import time
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(5000)
    pg.evaluate("demoTargets()"); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='#/ai'"); pg.wait_for_timeout(300)  # 1.8: the cost card is on the AI tools page
    pg.fill('#evRuns','15'); pg.select_option('#evMethod','policy')
    t=time.time(); pg.click('#evGo'); pg.wait_for_function("()=>!document.getElementById('evGo').disabled", timeout=300000); print('secs',round(time.time()-t))
    txt=pg.inner_text('#evOut'); i=txt.find('Crafting methods'); print(txt[:120].replace('\n',' | ')); print(txt[i:i+400].replace('\n',' | ') if i>=0 else 'NO METHODS')
    pg.locator('#evOut').scroll_into_view_if_needed(); pg.screenshot(path='/tmp/ui5.png'); print(errs)
