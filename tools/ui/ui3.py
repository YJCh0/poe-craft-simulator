from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(5000)
    pg.select_option('#cls','Ring'); pg.wait_for_timeout(300)
    opts=pg.eval_on_selector_all('#base option','e=>e.map(o=>o.value+"|"+o.textContent)'); v=[o for o in opts if 'Two-Stone' in o][0].split('|')[0]
    pg.select_option('#base',v); pg.click('#newBtn'); pg.wait_for_timeout(300)
    pg.click('#catBody button[data-a="alch"]'); pg.wait_for_timeout(200)
    pg.click('#catBody button[data-a="mist"]'); pg.wait_for_timeout(300)
    print('toast:',pg.inner_text('#toast')); print('slot:',pg.inner_text('#slotView')[:300])
    pg.click('#catBody button[data-a="chaos"]'); pg.wait_for_timeout(300); print('after chaos:',pg.inner_text('#toast'))
    pg.locator('.tipstage').scroll_into_view_if_needed(); pg.screenshot(path='/tmp/ui3.png'); print(errs)
