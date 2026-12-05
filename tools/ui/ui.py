from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(5000)
    # click first currency button (transmutation/alch)
    btns=pg.locator('#catBody button[data-a]')
    print('cur buttons',btns.count())
    pg.click('#catBody button[data-a="alch"]'); pg.wait_for_timeout(300)
    print('toast:',pg.locator('#toast').get_attribute('class'), pg.locator('#toast').inner_text()[:200])
    pg.screenshot(path='/tmp/ui1.png')
    for v in ['nat','infl','ess','bench','veil','eldX']:
        pg.select_option('#poolSrc',v); pg.wait_for_timeout(200)
        print(v, pg.locator('#poolNote').inner_text()[:150], pg.locator('#poolT tr.fam').count())
    pg.select_option('#poolSrc','nat'); pg.check('#poolAll'); pg.wait_for_timeout(200)
    print('all tiers rows', pg.locator('#poolT tr').count())
    pg.locator('#poolSec').scroll_into_view_if_needed(); pg.screenshot(path='/tmp/ui2.png')
    print('errs',errs)
