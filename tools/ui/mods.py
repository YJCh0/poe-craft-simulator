import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page(viewport={'width':1440,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_timeout(5000)
        tip=lambda: pg.inner_text('#tip')
        print('START', (await tip()).replace('\n',' | ')[-120:])
        names=await pg.eval_on_selector_all('#catBody button[data-a]', 'els=>els.map(e=>e.dataset.a)'); print(names[:16])
        for a in ['alch','chaos','chaos','exalt']:
            sel=f'#catBody button[data-a="{a}"]'
            if await pg.query_selector(sel):
                await pg.click(sel); await pg.wait_for_timeout(300)
                print(a,'| msg:',await pg.inner_text('#msg'),'| tip:',(await tip()).replace('\n',' | ')[-200:])
        print('errors',errs[:3]); await b.close()
asyncio.run(main())
