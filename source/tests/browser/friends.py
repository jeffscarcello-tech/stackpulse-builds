# Friends: two phones, invite link + code, two-way Friends leaderboard, remove. 390 px (and 1280 for layout).
import asyncio, sys, os
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8787/'
OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
PD = """([id, pid, type]) => { document.getElementById(id).dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'touch', bubbles: true, cancelable: true })); }"""
async def runOnce(pg, ms):
    d = lambda id, pid: pg.evaluate(PD, [id, pid, 'pointerdown']); u = lambda pid: pg.evaluate(PD, ['time', pid, 'pointerup'])
    await d('padL', 1); await d('padR', 2); await pg.wait_for_timeout(650); await u(1); await u(2)
    await pg.wait_for_timeout(ms); await d('cover', 3); await u(3); await pg.wait_for_timeout(80); await pg.click('#resetBtn')
async def phone(b, w, h, name, ms, errs, hash=''):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=w < 600, has_touch=w < 600)
    await ctx.add_init_script("localStorage.setItem('stk_welcome','1')")   # the welcome card has its own suite (welcome.py)
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(U + hash); await pg.wait_for_timeout(700)
    await pg.evaluate("window.__STK.editPlayer(null)"); await pg.wait_for_timeout(200)
    await pg.fill('#edName', name); await pg.click('#edGo'); await pg.wait_for_timeout(1000)
    if not hash: await runOnce(pg, ms); await pg.wait_for_timeout(1200)
    return ctx, pg
async def run(b, w, h, tag):
    errs = []
    ca, a = await phone(b, w, h, 'Ann' + tag, 1500, errs)
    await a.evaluate("window.__STK.go('board')"); await a.wait_for_timeout(500)
    await a.click('#bscope button[data-v=friends]'); await a.wait_for_timeout(700)
    ok(await a.is_visible('#frAdd'), f'{w}px: Friends view shows Add a friend')
    ok(await a.evaluate("document.querySelectorAll('#blist .brow').length") == 1, f'{w}px: no friends yet: only me')
    await a.click('#frMine'); await a.wait_for_timeout(800)
    code = (await a.text_content('#frCode')).strip(); ok(len(code) == 6, f'{w}px: my friend code shows ({code})')
    await a.screenshot(path=f'{OUT}/friends_sheet_{w}.png')
    # Ben opens Ann's invite link before he has a player: it waits, then opens after he makes one
    cb, bpg = await phone(b, w, h, 'Ben' + tag, 1200, errs, '#f=' + code)
    ok(await bpg.is_visible('#frIn'), f'{w}px: invite link opens the friends box after making a player')
    ok((await bpg.input_value('#frIn')) == code, f'{w}px: code filled in from the link')
    await bpg.click('#frGo'); await bpg.wait_for_timeout(800)
    ok(('Ann' + tag) in (await bpg.text_content('#toast') or ''), f'{w}px: added toast names the friend')
    ok(('Ann' + tag) in await bpg.text_content('#frList'), f'{w}px: friend listed')
    await bpg.click('#frDone'); await bpg.wait_for_timeout(300)
    await runOnce(bpg, 1200); await bpg.wait_for_timeout(1200)
    # two-way: Ann's friends board now has Ben, sorted by time
    await a.click('#frDone'); await a.wait_for_timeout(300)
    await a.click('#brange button[data-v=all]'); await a.wait_for_timeout(800)
    names = await a.evaluate("[...document.querySelectorAll('#blist .brow .nm b')].map(e => e.textContent)")
    ok(names[:2] == ['Ben' + tag, 'Ann' + tag], f'{w}px: Ann sees Ben on her Friends board, fastest first {names}')
    ok('1 friend' in await a.text_content('#blist'), f'{w}px: count of friends shown')
    await a.screenshot(path=f'{OUT}/friends_board_{w}.png', full_page=True)
    await bpg.evaluate("window.__STK.go('board')"); await bpg.wait_for_timeout(300); await bpg.click('#bscope button[data-v=friends]'); await bpg.wait_for_timeout(800)
    ok(('Ann' + tag) in await bpg.text_content('#blist'), f'{w}px: Ben sees Ann too')
    # wrong and own codes
    await bpg.click('#frAdd'); await bpg.wait_for_timeout(700)
    await bpg.fill('#frIn', 'ZZZZZ2'); await bpg.click('#frGo'); await bpg.wait_for_timeout(500)
    ok('No player has that code' in (await bpg.text_content('#toast') or ''), f'{w}px: unknown code explained')
    # remove (asks Sure? first) is two-way
    await bpg.click('[data-rm]'); await bpg.click('[data-rm]'); await bpg.wait_for_timeout(700)
    ok('No friends yet' in await bpg.text_content('#frList'), f'{w}px: friend removed')
    await a.click('#bscope button[data-v=all]'); await a.click('#bscope button[data-v=friends]'); await a.wait_for_timeout(800)
    ok(('Ben' + tag) not in await a.text_content('#blist'), f'{w}px: removal is two-way')
    over = await a.evaluate("document.documentElement.scrollWidth > innerWidth"); ok(not over, f'{w}px: nothing runs off the side')
    ok(not errs, f'{w}px: no page errors {errs}')
    await ca.close(); await cb.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        await run(b, 390, 844, 'A'); await run(b, 1280, 800, 'B')
        await b.close()
    print('FAILED:' if fails else 'ALL PASSED', fails)
    sys.exit(1 if fails else 0)
asyncio.run(main())
