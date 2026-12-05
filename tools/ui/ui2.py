import asyncio
from playwright.async_api import async_playwright
A=open('/tmp/itemA.txt').read()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page(viewport={'width':1400,'height':1800}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_timeout(6000)
        await pg.click('#impA'); await pg.fill('#pasteTxt', A); await pg.click('#pasteGo'); await pg.wait_for_timeout(400)
        await pg.click('#editBtn'); await pg.wait_for_timeout(300)
        await pg.click('[data-roll="0"]'); await pg.click('[data-frac="1"]'); await pg.click('[data-del="2"]')
        # open a pool family and add a tier
        await pg.click('#poolT tr.fam >> nth=0'); await pg.wait_for_timeout(300)
        await pg.click('#poolT [data-add] >> nth=0'); await pg.wait_for_timeout(300)
        print(await pg.inner_text('#msg')); print(await pg.inner_text('#tip'))
        el=await pg.query_selector('#tip'); await el.screenshot(path='/tmp/tip2.png'); print(errs); await b.close()
asyncio.run(main())
