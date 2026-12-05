from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(5000)
    pg.select_option('#cls','Ring'); pg.wait_for_timeout(300)
    opts=pg.eval_on_selector_all('#base option','e=>e.map(o=>o.value+"|"+o.textContent)'); print([o for o in opts if 'Two-Stone' in o])
    v=[o for o in opts if 'Fire/Cold' in o][0].split('|')[0]; pg.select_option('#base',v); pg.click('#newBtn'); pg.wait_for_timeout(300)
    print(pg.inner_text('#tip')[:200].replace('\n',' | '))
    print(errs)
