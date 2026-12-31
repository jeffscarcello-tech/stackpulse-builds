# Players, sync, leaderboard and trophies against the local site (tests/devserver.mjs on :8787). 390 and 1280 px.
import asyncio, sys, os
from playwright.async_api import async_playwright
import no_news
U = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8787/'
OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
PD = """([id, pid, type]) => { document.getElementById(id).dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'touch', bubbles: true, cancelable: true })); }"""
async def runOnce(pg, hold_ms=1300):
    d = lambda id, pid: pg.evaluate(PD, [id, pid, 'pointerdown']); u = lambda pid: pg.evaluate(PD, ['time', pid, 'pointerup'])
    await d('padL', 1); await d('padR', 2); await pg.wait_for_timeout(650); await u(1); await u(2)
    await pg.wait_for_timeout(hold_ms); await d('cover', 3); await u(3); await pg.wait_for_timeout(80)
    await pg.click('#resetBtn')
async def run(b, w, h, tag):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=w < 600, has_touch=w < 600)
    await ctx.add_init_script("localStorage.setItem('stk_welcome','1')")   # the welcome card has its own suite (welcome.py)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(U); await pg.wait_for_timeout(700)
    ok(await pg.is_visible('#nudge'), f'{w}px: guest sees the make-a-player nudge')
    await runOnce(pg)   # a guest time, taken over by the first player
    await pg.click('#nudgeGo'); await pg.wait_for_timeout(300)
    ok(await pg.is_visible('#edName'), f'{w}px: editor opens')
    await pg.screenshot(path=f'{OUT}/editor_{w}.png')
    # the avatar stays pinned at the top while the options scroll
    await pg.evaluate("document.getElementById('sheetBox').scrollTop = 600"); await pg.wait_for_timeout(200)
    pin = await pg.evaluate("(() => { const b = document.getElementById('sheetBox').getBoundingClientRect(), p = document.querySelector('#edPrev svg').getBoundingClientRect(); return { top: p.top - b.top, h: p.height, scrolled: document.getElementById('sheetBox').scrollTop }; })()")
    ok(pin['scrolled'] > 300 and 0 <= pin['top'] <= 30 and pin['h'] > 80, f'{w}px: avatar stays at the top while scrolling {pin}')
    await pg.click('.opt[data-k=topColor] >> nth=3'); await pg.wait_for_timeout(100)
    ok(await pg.evaluate("window.getComputedStyle(document.querySelector('#edPrev')).position") == 'sticky', f'{w}px: preview is pinned')
    await pg.screenshot(path=f'{OUT}/editor_scrolled_{w}.png')
    await pg.evaluate("document.getElementById('sheetBox').scrollTop = 0")
    # locked item says how to unlock
    await pg.click('.opt.lk >> nth=0'); await pg.wait_for_timeout(150)
    ok('Unlock' in (await pg.text_content('#toast') or ''), f'{w}px: locked item explains how to unlock')
    await pg.fill('#edName', 'Sh1t'); await pg.click('#edGo'); await pg.wait_for_timeout(500)
    ok('different name' in (await pg.text_content('#toast') or ''), f'{w}px: rude name refused')
    await pg.fill('#edName', 'Emma ' + tag); await pg.click('#edGo'); await pg.wait_for_timeout(1200)
    act = await pg.evaluate("window.__STK.active()"); ok(len(act) == 32, f'{w}px: player created and active')
    ok(await pg.evaluate("window.__STK.getTimes().every(r => r.p === window.__STK.active())"), f'{w}px: guest time moved to the first player')
    await pg.wait_for_timeout(1500)
    ok(await pg.evaluate("window.__STK.getTimes().every(r => r.up === 1)"), f'{w}px: runs sent to the server')
    ok('First stack' in (await pg.text_content('#pop') or ''), f'{w}px: trophy pop-up shows')
    await pg.screenshot(path=f'{OUT}/pop_{w}.png')
    for i in range(3): await runOnce(pg, 1100 - i * 100)
    await pg.wait_for_timeout(1200)
    await pg.evaluate("window.__STK.go('board')"); await pg.wait_for_timeout(800)
    rows = await pg.evaluate("document.querySelectorAll('#blist .brow').length"); ok(rows >= 1, f'{w}px: board shows rows ({rows})')
    ok(await pg.evaluate("!!document.querySelector('#blist .brow.me')"), f'{w}px: my row is highlighted')
    await pg.screenshot(path=f'{OUT}/board_{w}.png', full_page=True)
    await pg.click('#brange button[data-v=all]'); await pg.wait_for_timeout(600)
    ok('Best time ever' in await pg.text_content('#blist'), f'{w}px: all-time board')
    # 6-6 and 1-10-1 have their own boards; Practice has none
    for f, nm in [('66', '6-6'), ('1101', '1-10-1')]:
        await pg.click(f'#bfmts .chip[data-f="{f}"]'); await pg.wait_for_timeout(500); ok(f'No {nm} times' in await pg.text_content('#blist') or tag == 'B', f'{w}px: {nm} board starts empty')
        await pg.evaluate("window.__STK.go('timer')"); await pg.click(f'#fmts .chip[data-f="{f}"]'); await runOnce(pg, 1200); await pg.wait_for_timeout(1500)
        await pg.evaluate("window.__STK.go('board')"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate("document.querySelectorAll('#blist .brow.me').length") == 1, f'{w}px: my {nm} time is on the {nm} board')
        await pg.screenshot(path=f'{OUT}/board_{f}_{w}.png')
    ok(await pg.evaluate("[...document.querySelectorAll('#bfmts .chip')].map(b => b.dataset.f).join()") == '333,363,66,1101,cyc', f'{w}px: board formats')
    await pg.evaluate("window.__STK.go('trophies')"); await pg.wait_for_timeout(800)
    t = await pg.text_content('#trophies'); ok(all('Log a ' + n + ' time' in t.split('Still to earn')[0] for n in ('6-6', '1-10-1')), f'{w}px: 6-6 and 1-10-1 trophies are under Earned')
    ok('Level' in t and 'First stack' in t and 'Still to earn' in t, f'{w}px: trophies screen')
    await pg.screenshot(path=f'{OUT}/trophies_{w}.png', full_page=True)
    over = await pg.evaluate("document.documentElement.scrollWidth > innerWidth"); ok(not over, f'{w}px: trophies fit the width')
    # backup nudge, then move by link into a fresh phone
    await pg.evaluate("window.__STK.go('timer')")
    ok('Save' in (await pg.text_content('#nudge') or ''), f'{w}px: key backup nudge shows')
    await pg.click('#nudgeX'); ok(await pg.is_hidden('#nudge'), f'{w}px: x hides the key tip')
    key = await pg.evaluate("window.__STK.getPlayers()[0].key")
    ctx2 = await b.new_context(viewport={'width': w, 'height': h}); pg2 = await ctx2.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
    await pg2.goto(U + '#p=' + key); await pg2.wait_for_timeout(1500)
    ok(await pg2.evaluate("window.__STK.active()") == act, f'{w}px: link moves the player to another phone')
    ok('#p=' not in pg2.url, f'{w}px: key removed from the address bar')
    # code paste on a third phone
    pg3 = await (await b.new_context(viewport={'width': w, 'height': h})).new_page()
    await pg3.goto(U); await pg3.wait_for_timeout(600)
    ok(await pg3.evaluate("(k) => window.__STK.importKey('my code: ' + k)", key), f'{w}px: pasted code adds the player')
    ok(not await pg3.evaluate("window.__STK.importKey('nope')"), f'{w}px: bad code refused')
    # switch to guest and back via the sheet
    await pg.click('#who'); await pg.wait_for_timeout(300)
    await pg.screenshot(path=f'{OUT}/players_{w}.png')
    await pg.click('[data-sw=""]'); await pg.wait_for_timeout(500); ok(await pg.evaluate("window.__STK.active()") == '', f'{w}px: switch to guest')
    await pg.click('#who'); await pg.wait_for_timeout(300); await pg.click(f'[data-sw="{act}"]'); await pg.wait_for_timeout(700)
    ok(await pg.evaluate("window.__STK.active()") == act, f'{w}px: switch back')
    # reload keeps the player
    await pg.reload(); await pg.wait_for_timeout(800); ok(await pg.evaluate("window.__STK.active()") == act, f'{w}px: reload keeps the player')
    # edit: rename works
    await pg.click('#who'); await pg.wait_for_timeout(300); await pg.click(f'[data-ed="{act}"]'); await pg.wait_for_timeout(300)
    await pg.fill('#edName', 'Em ' + tag); await pg.click('#edGo'); await pg.wait_for_timeout(800)
    ok(('Em ' + tag) in await pg.text_content('#who'), f'{w}px: rename shows in the header')
    # remove from this phone
    await pg.evaluate("window.__STK.movePlayer(window.__STK.getPlayers()[0])"); await pg.wait_for_timeout(200); await pg.click('#mvRm'); await pg.wait_for_timeout(200)
    ok('not saved' in await pg.text_content('#sheetBox'), f'{w}px: remove warns the key was never saved')
    await pg.click('#rmYes'); await pg.wait_for_timeout(300); ok(await pg.evaluate("window.__STK.getPlayers().length") == 0, f'{w}px: removed from this phone')
    ok(not errs, f'{w}px: no page errors {errs}')
    await ctx.close(); await ctx2.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        await run(b, 390, 844, 'A'); await run(b, 1280, 800, 'B')
        await b.close()
    print('FAILED:' if fails else 'ALL PASSED', fails)
    sys.exit(1 if fails else 0)
asyncio.run(main())
