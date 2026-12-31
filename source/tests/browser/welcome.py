# First-time welcome card: iPhone, Android, computer, Home Screen icon, invite link, player link, saved data, Help button.
import asyncio, sys, os
from playwright.async_api import async_playwright
import no_news
U = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8787/'
OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
AND = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
ICON = "Object.defineProperty(navigator, 'standalone', { value: true })"
WAKE = "window.__asks = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.__asks++; return { addEventListener() {}, release: async () => {} }; } } });"
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
async def opened(b, w, h, ua=None, init='', hash=''):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=bool(ua), has_touch=bool(ua), user_agent=ua)
    await ctx.add_init_script(WAKE + init)
    pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.goto(U + hash); await pg.wait_for_timeout(600)
    return ctx, pg
async def fits(pg, tag):
    r = await pg.evaluate("""(() => { const w = document.getElementById('welcome'); const bs = [...w.querySelectorAll('button')].map(b => b.getBoundingClientRect());
      return { side: w.scrollWidth > w.clientWidth || document.documentElement.scrollWidth > innerWidth, small: bs.some(b => b.height < 44), cut: [...w.querySelectorAll('li,p,h2,button')].some(e => { const q = e.getBoundingClientRect(); return q.left < 0 || q.right > innerWidth + 0.5; }) }; })()""")
    ok(not r['side'] and not r['small'] and not r['cut'], f'{tag}: card fits, buttons 44 px or taller {r}')
async def first_time(b, name, w, h, ua, title, has, hasnt):
    t = f'{name} {w}x{h}'; ctx, pg = await opened(b, w, h, ua)
    x = await pg.inner_text('#welcome')
    ok(title in x and all(s in x for s in has) and not any(s in x for s in hasnt), f'{t}: shows its own Home Screen steps')
    ok(await pg.evaluate('window.__asks') == 0, f'{t}: phone is asked for nothing while the card is open')
    await fits(pg, t + ' first'); await pg.screenshot(path=f'{OUT}/welcome1_{name}_{w}x{h}.png')
    await pg.reload(); await pg.wait_for_timeout(500); ok(title in await pg.inner_text('#welcome'), f'{t}: reload on the first card shows it again')
    await pg.click('#wlHere'); await pg.wait_for_timeout(150)
    second = await pg.inner_text('#welcome'); ok('Your first run' in second, f'{t}: second card follows'); await fits(pg, t + ' second')
    await pg.screenshot(path=f'{OUT}/welcome2_{name}_{w}x{h}.png')
    await pg.reload(); await pg.wait_for_timeout(500); ok(await pg.is_visible('#welcome'), f'{t}: not finished, so it is still there after a reload')
    await pg.click('#wlHere')
    # Space presses the card's button; it must not start the timer behind it
    await pg.focus('#wlGo'); await pg.keyboard.down('Space'); await pg.wait_for_timeout(700)
    ok(await pg.evaluate('window.__STK.T.state') == 'idle', f'{t}: Space does not start the timer behind the card'); await pg.keyboard.up('Space'); await pg.wait_for_timeout(200)
    ok(await pg.is_hidden('#welcome') and await pg.evaluate("window.__STK.T.state") == 'idle', f'{t}: Get started closes the card')
    ok(await pg.evaluate('window.__asks') >= 1, f'{t}: keep-screen-on is asked for after the card')
    if h < 600: await pg.click('.tabs button[data-s=settings]'); await pg.click('#plBtn')   # sideways has no Guest button, so the card says Settings, Players
    else: await pg.click('#who')
    await pg.wait_for_timeout(200); ok(await pg.is_visible('#plNew') and ('Settings, Players' if h < 600 else 'Guest at the top') in second, f'{t}: the card\'s way to + New player works')
    await pg.reload(); await pg.wait_for_timeout(500); ok(await pg.is_hidden('#welcome'), f'{t}: never comes back')
    # Help button
    await pg.click('.tabs button[data-s=settings]'); await pg.click('#wlBtn'); await pg.wait_for_timeout(150)
    ok(title in await pg.inner_text('#welcome'), f'{t}: Settings button shows it again'); await pg.click('#wlHere'); await pg.click('#wlGo')
    ok(await pg.is_visible('#scr-settings'), f'{t}: closes back to Settings')
    ok(not pg.errs, f'{t}: no page errors {pg.errs}'); await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        jobs = [first_time(b, 'computer', 1280, 800, None, 'put it on your phone', ['iPhone:', 'Android:', U.split('/')[2]], [])]
        for w, h in [(390, 844), (360, 640), (844, 390)]:
            jobs.append(first_time(b, 'iphone', w, h, IOS, 'put it on your Home Screen', ['Share', '•••', 'in Safari'], ['Install app']))
            jobs.append(first_time(b, 'android', w, h, AND, 'put it on your Home Screen', ['Install app', '⋮'], ['Share', 'Safari']))
        await asyncio.gather(*jobs)   # separate phones, so they can run at the same time
        # Home Screen icon: straight to the second card
        ctx, pg = await opened(b, 390, 844, IOS, ICON); ok('Your first run' in await pg.inner_text('#welcome') and not await pg.query_selector('#wlHere'), 'icon: straight to the second card')
        await pg.click('#wlCode'); await pg.wait_for_timeout(200); ok(await pg.is_visible('#adTxt') and await pg.is_hidden('#welcome'), 'icon: player code button opens the code box'); ok(not pg.errs, f'icon: no page errors {pg.errs}'); await ctx.close()
        # someone to befriend, with a real friend code and a real player link
        ctx, ann = await opened(b, 390, 844, IOS, "localStorage.setItem('stk_welcome','1');")
        await ann.evaluate('window.__STK.editPlayer(null)'); await ann.fill('#edName', 'Ann W'); await ann.click('#edGo'); await ann.wait_for_timeout(900)
        key = await ann.evaluate('window.__STK.getPlayers()[0].key'); await ann.evaluate('window.__STK.friendsSheet()'); await ann.wait_for_timeout(700); code = (await ann.text_content('#frCode')).strip(); await ctx.close()
        # invite link: code on the first card, still there after a reload, then typed in by following the card's words from the icon
        ctx, pg = await opened(b, 390, 844, IOS, '', '#f=' + code); ok(code in await pg.inner_text('#wlInvite'), f'invite: friend code shows on the card ({code})'); await fits(pg, 'invite')
        ok('Make a player first' not in (await pg.text_content('#toast') or ''), 'invite: no pop-up over the card'); await pg.screenshot(path=f'{OUT}/welcome_invite.png', full_page=True)
        await pg.reload(); await pg.wait_for_timeout(500); ok(code in await pg.inner_text('#wlInvite'), 'invite: code still shows after a reload')
        await pg.click('#wlHere'); await pg.click('#wlGo'); await pg.wait_for_timeout(100); ok('Make a player first' in (await pg.text_content('#toast') or ''), 'invite: staying in the browser carries on with the invite'); await ctx.close()
        ctx, pg = await opened(b, 390, 844, IOS, ICON); await pg.click('#wlGo'); await pg.click('#who'); await pg.click('#plNew'); await pg.fill('#edName', 'Ben W'); await pg.click('#edGo'); await pg.wait_for_timeout(900)
        await pg.click('.tabs button[data-s=board]'); await pg.click('#bscope button[data-v=friends]'); await pg.click('#frAdd'); await pg.wait_for_timeout(500); await pg.fill('#frIn', code); await pg.click('#frGo'); await pg.wait_for_timeout(700)
        ok('Ann W' in await pg.text_content('#frSent'), 'invite: typing the code from the icon, as the card says, asks the friend'); await ctx.close()
        # never shown: player link, or anything already saved
        ctx, pg = await opened(b, 390, 844, IOS, '', '#p=' + key); await pg.wait_for_timeout(600); ok(await pg.is_hidden('#welcome') and len(await pg.evaluate('window.__STK.active()')) == 32, 'player link: no card, player opens'); await ctx.close()
        for k, v in [('stk_times', '[{"id":"a","f":"333","ms":3000,"at":1,"pen":0,"dnf":false,"p":"","up":0}]'), ('stk_set', '{"fmt":"cyc"}')]:
            ctx, pg = await opened(b, 390, 844, IOS, f"localStorage.setItem('{k}', '{v}');"); ok(await pg.is_hidden('#welcome'), f'already used ({k}): no card'); ok(not pg.errs, f'already used: no page errors {pg.errs}'); await ctx.close()
        await b.close()
    print('FAILED:' if fails else 'ALL PASSED', fails)
    sys.exit(1 if fails else 0)
asyncio.run(main())
