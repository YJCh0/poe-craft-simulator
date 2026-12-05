from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(4000)
    pg.locator('#cats').scroll_into_view_if_needed(); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/ic1.png')
    print('sprites', pg.locator('.icosprite').count())
    pg.click('#g2'); pg.wait_for_timeout(1500); pg.locator('#cats').scroll_into_view_if_needed(); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/ic2.png'); print('sprites2', pg.locator('.icosprite').count(), errs)
