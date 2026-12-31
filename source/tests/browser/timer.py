# Timer flow at phone (390) and desktop (1280) sizes against the local site (tests/devserver.mjs on :8787).
import asyncio, sys, os
from playwright.async_api import async_playwright
import no_news
U = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8787/'
OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
PD = """([id, pid, type]) => { const el = document.getElementById(id); el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'touch', bubbles: true, cancelable: true, isPrimary: pid === 1 })); }"""
async def run(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=w < 600, has_touch=w < 600, user_agent=IPHONE if w < 600 else None)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(U); await pg.wait_for_timeout(800)
    # a new person clicks through the welcome card first
    await pg.click('#wlHere'); await pg.click('#wlGo'); ok(await pg.is_hidden('#welcome'), f'{w}px: welcome card clicks through to the timer')
    st = lambda: pg.evaluate("window.__STK.T.state")
    down = lambda id, pid: pg.evaluate(PD, [id, pid, 'pointerdown'])
    up = lambda pid: pg.evaluate(PD, ['time', pid, 'pointerup'])
    # pads are big and tap-sized
    for pid in ['padL', 'padR']:
        bb = await (await pg.query_selector('#' + pid)).bounding_box(); ok(bb['height'] >= 100 and bb['width'] >= 100, f'{w}px: {pid} is big ({round(bb["width"])}x{round(bb["height"])})')
    # the hands look like hands: four separate fingers, a thumb lower down on the inner side, wholly inside the pad and clear of the words
    hands = await pg.evaluate("""['padL', 'padR'].map(id => { const pad = document.getElementById(id), svg = pad.querySelector('svg'), path = document.querySelector('#hand>path'); if (!path) return null;
      const runs = y => { let n = 0, was = false; for (let x = 0; x <= 106; x += .5) { const q = path.isPointInFill(new DOMPoint(x, y)); if (q && !was) n++; was = q; } return n; };
      const r = document.createRange(); r.selectNodeContents(pad.lastChild); const t = r.getBoundingClientRect(), s = svg.getBoundingClientRect(), b = pad.getBoundingClientRect();
      return { fingers: runs(40), withThumb: runs(63), thumbRight: svg.getScreenCTM().a > 0, high: Math.round(s.height), inside: s.left >= b.left && s.right <= b.right && s.top >= b.top + 3 && t.bottom <= b.bottom - 3 && s.bottom <= t.top + 1 }; })""")
    ok(all(hands) and all(x['fingers'] == 4 and x['withThumb'] >= 2 and x['inside'] and x['high'] >= 64 for x in hands) and hands[0]['thumbRight'] and not hands[1]['thumbRight'], f'{w}px: pads show a left and a right hand with fingers and thumb {hands}')
    await pg.screenshot(path=f'{OUT}/timer_idle_{w}.png')
    # nothing on the timer screen overlaps (the guest tip once covered the format buttons in iPhone Safari)
    if w < 600:
        lay = await pg.evaluate("(() => { const ids = ['fmts','nudge','status','time','acts','pads']; const r = ids.map(i => document.getElementById(i)).filter(e => e && e.offsetParent).map(e => [e.id, e.getBoundingClientRect()]); const bad = []; for (let i = 0; i + 1 < r.length; i++) if (r[i][1].bottom > r[i + 1][1].top + 1) bad.push(r[i][0] + '/' + r[i + 1][0]); const c = document.querySelector('#fmts .chip').getBoundingClientRect(); return { bad, chipH: c.height }; })()")
        ok(not lay['bad'] and lay['chipH'] >= 40, f'{w}x{h}: timer screen items do not overlap {lay}')
        ok(await pg.evaluate("document.getElementById('padL').getBoundingClientRect().bottom <= document.getElementById('tabs').getBoundingClientRect().top + 1"), f'{w}x{h}: pads sit fully above the tab bar')
        await pg.click('#nudgeX'); ok(await pg.is_hidden('#nudge'), f'{w}px: x hides the guest tip')
        await pg.reload(); await pg.wait_for_timeout(500); ok(await pg.is_hidden('#nudge'), f'{w}px: guest tip stays hidden after reload')
    # one hand only: nothing happens
    await down('padL', 1); await pg.wait_for_timeout(800); ok(await st() == 'idle', f'{w}px: one hand stays idle')
    # both hands: hold (red) then ready (green)
    await down('padR', 2); await pg.wait_for_timeout(100); ok(await st() == 'hold', f'{w}px: both hands -> hold')
    await pg.wait_for_timeout(600); ok(await st() == 'ready', f'{w}px: held 0.55 s -> ready')
    ok('ready' in await pg.evaluate("document.getElementById('time').className"), f'{w}px: time turns green')
    await pg.screenshot(path=f'{OUT}/timer_ready_{w}.png')
    # lift one hand: starts
    await up(1); await pg.wait_for_timeout(50); ok(await st() == 'running', f'{w}px: lifting a hand starts the timer')
    await up(2)
    ok(await pg.evaluate("getComputedStyle(document.getElementById('cover')).display") == 'block', f'{w}px: whole screen is a stop button while running')
    await pg.wait_for_timeout(1300)
    await pg.screenshot(path=f'{OUT}/timer_running_{w}.png')
    await down('cover', 3); await up(3); await pg.wait_for_timeout(100)
    ok(await st() == 'done', f'{w}px: tap stops the timer')
    ms = await pg.evaluate("window.__STK.T.ms"); ok(1250 <= ms <= 1700, f'{w}px: time is right ({ms} ms)')
    ok(await pg.evaluate("window.__STK.getTimes().length") == 1, f'{w}px: time saved')
    ok(await pg.is_visible('#resetBtn'), f'{w}px: Reset shows')
    ok(await pg.evaluate("document.getElementById('pb').classList.contains('on')"), f'{w}px: first-time badge shows')
    await pg.screenshot(path=f'{OUT}/timer_done_{w}.png')
    # hands back down while done (auto reset off): stays done
    await down('padL', 4); await down('padR', 5); await pg.wait_for_timeout(700); ok(await st() == 'done', f'{w}px: needs Reset before next run'); await up(4); await up(5)
    # +2 and DNF
    await pg.click('#penBtn'); ok((await pg.text_content('#time')).endswith('+'), f'{w}px: +2 shows')
    ok(await pg.evaluate("window.__STK.getTimes()[0].pen") == 2000, f'{w}px: +2 saved')
    await pg.click('#dnfBtn'); ok(await pg.text_content('#time') == 'DNF', f'{w}px: DNF shows')
    await pg.click('#dnfBtn')
    await pg.click('#resetBtn'); ok(await st() == 'idle' and await pg.text_content('#time') == '0.000', f'{w}px: Reset clears to 0.000')
    # false start: lift before green
    await down('padL', 6); await down('padR', 7); await pg.wait_for_timeout(200); await up(6); await pg.wait_for_timeout(100); await up(7)
    ok(await st() == 'idle', f'{w}px: lifting before green does not start')
    # too-fast run is flagged; quick taps in the first 0.15 s are ignored
    await down('padL', 8); await down('padR', 9); await pg.wait_for_timeout(650); await up(8); await up(9)
    await down('cover', 10); await up(10); ok(await st() == 'running', f'{w}px: tap in first 0.15 s ignored')
    await pg.wait_for_timeout(500); await down('cover', 11); await up(11); await pg.wait_for_timeout(100)
    ok(await pg.evaluate("document.getElementById('warn').classList.contains('on')"), f'{w}px: under-a-second 3-3-3 is flagged')
    await pg.click('#delBtn'); ok(await pg.evaluate("window.__STK.getTimes().length") == 1, f'{w}px: delete removes the run')
    # keyboard Space (desktop)
    await pg.keyboard.down('Space'); await pg.wait_for_timeout(650); ok(await st() == 'ready', f'{w}px: Space held -> ready')
    await pg.keyboard.up('Space'); await pg.wait_for_timeout(1200); await pg.keyboard.press('a'); ok(await st() == 'done', f'{w}px: key stops')
    await pg.click('#resetBtn')
    # stop with both pads + auto reset (must lift before the next run arms)
    await pg.evaluate("window.__STK.go('settings')"); await pg.click('#setStop button[data-v=pads]'); await pg.click('#setAuto button[data-v=\"1\"]')
    await pg.screenshot(path=f'{OUT}/settings_{w}.png', full_page=True)
    await pg.evaluate("window.__STK.go('timer')")
    await down('padL', 12); await down('padR', 13); await pg.wait_for_timeout(650); await up(12); await up(13); await pg.wait_for_timeout(1200)
    ok(await pg.evaluate("getComputedStyle(document.getElementById('cover')).display") == 'none', f'{w}px: pads mode has no tap cover')
    await down('padL', 14); await down('padR', 15); await pg.wait_for_timeout(50); ok(await st() == 'done', f'{w}px: both pads stop')
    await pg.wait_for_timeout(800); ok(await st() == 'done', f'{w}px: hands still down after stop do not re-arm')
    await up(14); await up(15); await down('padL', 16); await down('padR', 17); await pg.wait_for_timeout(700); ok(await st() == 'ready', f'{w}px: auto reset after lifting')
    await up(16); await up(17); await pg.wait_for_timeout(300); await down('padL', 18); await down('padR', 19); await up(18); await up(19)
    # format switch + times screen
    await pg.click('#fmts .chip[data-f=cyc]'); ok(await pg.evaluate("window.__STK.S.fmt") == 'cyc', f'{w}px: format switches')
    await pg.evaluate("window.__STK.go('times')"); await pg.click('#tfmts .chip[data-f=\"333\"]'); await pg.wait_for_timeout(200)
    rows = await pg.evaluate("document.querySelectorAll('#tlist .row').length"); ok(rows >= 3, f'{w}px: times list shows runs ({rows})')
    await pg.screenshot(path=f'{OUT}/times_{w}.png', full_page=True)
    # 6-6 and 1-10-1: pick each by tapping, time a run, see it in its own history; every chip can be reached
    names = await pg.evaluate("[...document.querySelectorAll('#tfmts .chip')].map(b => b.dataset.f).join()"); ok(names == '333,363,66,1101,cyc,free', f'{w}px: formats in order ({names})')
    INVIEW = "(q) => { const r = document.querySelector(q), c = r.querySelector('.chip.on').getBoundingClientRect(), a = r.getBoundingClientRect(); return c.left >= a.left - 1 && c.right <= a.right + 1; }"
    for f, nm in [('66', '6-6'), ('1101', '1-10-1')]:
        await pg.evaluate("window.__STK.go('timer')"); await pg.click(f'#fmts .chip[data-f="{f}"]')
        ok(nm + ' · 12 cups' in await pg.text_content('#sub'), f'{w}px: {nm} picked, says 12 cups')
        ok(await pg.evaluate(INVIEW, '#fmts'), f'{w}px: {nm} chip fully on screen')
        await pg.screenshot(path=f'{OUT}/timer_{f}_{w}x{h}.png')
        await pg.wait_for_timeout(100); await down('padL', 20); await down('padR', 21); await pg.wait_for_timeout(650); await up(20); await up(21); await pg.wait_for_timeout(1300); await down('padL', 22); await down('padR', 23); await up(22); await up(23); await pg.wait_for_timeout(100)
        ok(await pg.evaluate("(() => { const r = window.__STK.getTimes().at(-1); return r.f + (r.fast ? ' fast' : ''); })()") == f, f'{w}px: {nm} run saved as {nm}, not flagged')
        await pg.evaluate("window.__STK.go('times')"); await pg.click(f'#tfmts .chip[data-f="{f}"]'); await pg.wait_for_timeout(100)
        ok(await pg.evaluate("document.querySelectorAll('#tlist .row').length") == 1, f'{w}px: {nm} history shows just its run')
    await pg.evaluate("window.__STK.go('timer')")
    first = await pg.evaluate("(() => { const r = document.getElementById('fmts'); r.scrollLeft = 0; return r.querySelector('.chip').getBoundingClientRect().left >= r.getBoundingClientRect().left - 1; })()"); ok(first, f'{w}px: first chip can be scrolled to')
    await pg.click('#fmts .chip[data-f=free]'); ok(await pg.evaluate(INVIEW, '#fmts'), f'{w}px: last chip fully on screen when picked')
    await pg.reload(); await pg.wait_for_timeout(600); ok(await pg.evaluate("window.__STK.S.fmt") == 'free' and await pg.evaluate(INVIEW, '#fmts'), f'{w}px: picked chip is on screen after reopening')
    # reload keeps times and settings
    n = await pg.evaluate("window.__STK.getTimes().length"); await pg.reload(); await pg.wait_for_timeout(600)
    ok(await pg.evaluate("window.__STK.getTimes().length") == n and await pg.evaluate("window.__STK.S.stop") == 'pads', f'{w}px: reload keeps times and settings')
    # report a problem
    url = await pg.evaluate("window.__STK.reportUrl('a\\nb', 'c')")
    ok(url.startswith('mailto:support@shotpulse.app?subject=StackPulse%20problem%20(stk-') and '%0D%0A' in url and '%0A%0D' not in url.replace('%0D%0A', ''), f'{w}px: report email address, subject, CRLF')
    # tap targets on settings
    await pg.evaluate("window.__STK.go('settings')")
    small = await pg.evaluate("[...document.querySelectorAll('#scr-settings button, .tabs button')].filter(b=>b.offsetParent && b.getBoundingClientRect().height<40).length")
    ok(small == 0, f'{w}px: every settings button at least 40 px tall')
    over = await pg.evaluate("document.documentElement.scrollWidth > innerWidth"); ok(not over, f'{w}px: nothing runs off the side')
    ok(not errs, f'{w}px: no page errors {errs}')
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        await run(b, 390, 844); await run(b, 1280, 800)
        await run(b, 844, 390)
        await run(b, 390, 664)   # iPhone Safari with its toolbars showing
        await b.close()
    print('FAILED:' if fails else 'ALL PASSED', fails)
    sys.exit(1 if fails else 0)
asyncio.run(main())
