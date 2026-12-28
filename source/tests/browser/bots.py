# Bot races at phone, small phone, sideways and desktop sizes (fresh tests/devserver.mjs on :8787).
import asyncio, sys, os
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8787/'
OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
async def run(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=w < 900, has_touch=w < 900)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script("localStorage.getItem('stk_welcome') || localStorage.setItem('stk_welcome','1')")
    await pg.goto(U); await pg.wait_for_timeout(600); t = f'{w}x{h}: '
    shot = lambda n: pg.screenshot(path=f'{OUT}/bots_{n}_{w}.png')
    txt = lambda s: pg.inner_text(s)
    # a run of ms against the picked bot, by moving the clock instead of waiting
    async def race(ms, fmt=None):
        await pg.keyboard.down('Space'); await pg.wait_for_timeout(750); await pg.keyboard.up('Space')
        r = await pg.evaluate("ms => { const bt = T.race && T.race.ms; const m = ms === 'win' ? bt - 420 : ms === 'lose' ? bt + 420 : ms; T.t0 = performance.now() - m; stop(T.t0 + m); return bt; }", ms); await pg.wait_for_timeout(80); return r
    pads = await pg.evaluate("padL.getBoundingClientRect().top")
    ok('Race a bot' in await txt('#raceBtn'), t + 'Race a bot button'); await shot('idle')
    await pg.click('#raceBtn'); await pg.wait_for_timeout(200)
    ok(await pg.locator('.bot').count() == 14 and await pg.locator('.bot.lk').count() == 11, t + '14 bots, 3 free for a guest'); await shot('sheet')
    await pg.evaluate("sheetBox.scrollTop = 1e5"); await pg.wait_for_timeout(100); await shot('sheet_end')
    await pg.click('[data-bot="14"]'); ok('Beat all 13 other bots' in await txt('#toast') and await pg.evaluate("curBot()") is None, t + 'locked boss says how to unlock it')
    await pg.click('[data-bot="1"]'); ok('Sleepy Sam' in await txt('#raceBtn'), t + 'bot picked')
    # bar: moves while running, shows when the bot is done, pads stay put
    await pg.keyboard.down('Space'); await pg.wait_for_timeout(750); ok(await pg.is_visible('#raceBar'), t + 'race bar while ready'); await pg.keyboard.up('Space')
    await pg.evaluate("T.race.drop = 0; T.t0 -= T.race.ms * .4"); await pg.wait_for_timeout(120)
    wd = await pg.evaluate("parseFloat(raceFill.style.width)"); ok(38 < wd < 45, t + f'bar shows the bot part way ({wd:.0f}%)'); await shot('running')
    ok(abs(await pg.evaluate("padL.getBoundingClientRect().top") - pads) < 1, t + 'pads did not move')
    await pg.evaluate("T.t0 = performance.now() - T.race.ms - 50"); await pg.wait_for_timeout(120); ok('Done in' in await txt('#raceNow'), t + 'bot finishes first')
    await pg.keyboard.press('a'); await pg.wait_for_timeout(100); ok('Sleepy Sam won by' in await txt('#status'), t + 'loss shown'); await shot('lost')
    ok(abs(await pg.evaluate("padL.getBoundingClientRect().top") - pads) < 1, t + 'pads did not move after')
    await pg.click('#resetBtn'); await race('win'); ok('You beat Sleepy Sam by 0.42\u00a0s' in await txt('#status'), t + 'win shown'); await shot('won')
    await pg.click('#penBtn'); ok('won by' in await txt('#status'), t + '+2 turns the win into a loss'); await pg.click('#penBtn'); ok('You beat' in await txt('#status'), t + 'and back')
    await pg.click('#dnfBtn'); ok('DNF, so Sleepy Sam wins' in await txt('#status'), t + 'DNF loses'); await pg.click('#dnfBtn'); await pg.click('#resetBtn')
    # Practice has no race; the pick comes back afterwards
    await pg.evaluate("document.querySelector('#fmts [data-f=free]').click()"); ok(await pg.is_hidden('#raceBtn'), t + 'no races on Practice'); await pg.evaluate("document.querySelector('#fmts [data-f=\"333\"]').click()"); ok('Sleepy Sam' in await txt('#raceBtn'), t + 'pick kept')
    # guest wins move to the first player and count on the server
    j = await pg.evaluate("(async () => { const j = await api('player/new', { name: 'Emma', avatar: defaultLook() }); const id = j.player.id; PLAYERS.push({ key: j.key, id, name: 'Emma', avatar: j.player.avatar, backedUp: 1 }); savePlayers(); setMe(j.player); for (const r of TIMES) { r.p = id; r.up = 0; } saveTimes(); ACTIVE = id; LS.set('stk_active', id); await sync(); return meCache(id); })()")
    ok(j['st']['raceWins'] == 1 and j['st']['races'] == 2 and 'bot_1' in j['ach'], t + 'guest race counts for the first player: ' + str(j['st']['bots']))
    ok(await pg.evaluate("popQueue.length + (popping ? 1 : 0)") >= 1 and await pg.evaluate("allWins(1)") == 1, t + 'win is counted once, pop-up queued')
    # 10 runs unlock Quick Quinn
    await pg.evaluate("(async () => { S.bot = 3; for (let i = 0; i < 9; i++) { T.state = 'ready'; start(); const m = T.race.ms - 300; T.t0 = performance.now() - m; stop(T.t0 + m); } reset(); await sync(); })()"); await pg.wait_for_timeout(300)
    ok(await pg.evaluate("botOpen(botById(4)) && allWins(3) === 9"), t + 'Quick Quinn unlocked by 10 runs')
    ok(await pg.evaluate("popQueue.some(p => p.title === 'New opponent: Quick Quinn') || pop.textContent.includes('Quick Quinn')"), t + 'new opponent pop-up')
    await pg.evaluate("popQueue.length = 0"); await pg.evaluate("go('trophies')"); await pg.wait_for_timeout(500); ok('2 of 14' in await txt('#trBots'), t + 'Trophies shows bots beaten'); await pg.wait_for_timeout(3500); await shot('trophies')
    await pg.click('#trBots'); await pg.wait_for_timeout(200); ok('Beaten 9 times' in await txt('#sheetBox'), t + 'wins on the list'); await pg.click('[data-bot="4"]'); ok('Quick Quinn' in await txt('#raceBtn'), t + 'picking from Trophies goes to the timer')
    # guest again: the locked pick is not raced
    await pg.evaluate("switchTo('')"); await pg.wait_for_timeout(200); ok('Race a bot' in await txt('#raceBtn'), t + 'a guest cannot race an unlocked-by-Emma bot'); await pg.evaluate("switchTo(PLAYERS[0].id)"); await pg.wait_for_timeout(400)
    await pg.reload(); await pg.wait_for_timeout(600); ok('Quick Quinn' in await txt('#raceBtn'), t + 'pick kept after reload')
    # offline: still races, sends later
    await ctx.set_offline(True); await race('win'); await pg.click('#resetBtn'); ok(await pg.evaluate("allWins(4)") == 1, t + 'offline win counted on the phone'); await ctx.set_offline(False); await pg.wait_for_timeout(1500)
    ok(await pg.evaluate("winsVs(4)") == 1 and await pg.evaluate("allWins(4)") == 1, t + 'sent when back online')
    await pg.evaluate("go('times')"); ok('beat Quick Quinn' in await txt('#tlist'), t + 'win tag on Times')
    await pg.evaluate("go('timer'); botSheet()"); await pg.click('#botNone'); await race(4000); ok(await pg.evaluate("T.last.b === undefined") and 'Tap Reset' in await txt('#status'), t + 'no bot: plain timer')
    ok(not errs, t + f'no page errors {errs}'); await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
        for s in [(390, 844), (320, 568), (844, 390), (1280, 800)]: await run(b, *s)
        # every bot's face
        pg = await b.new_page(viewport={'width': 760, 'height': 260}, device_scale_factor=2); await pg.goto(U); await pg.evaluate("document.body.innerHTML = '<div style=\"display:flex;flex-wrap:wrap;gap:8px;padding:8px\">' + BOTS.map(b => '<div style=\"width:96px;text-align:center;font-size:12px\">' + botFace(b, 90) + b.name + '</div>').join('') + '</div>'"); await pg.screenshot(path=f'{OUT}/bots_faces.png'); await b.close()
    print('FAILED: ' + '; '.join(fails) if fails else 'bots: all passed'); sys.exit(1 if fails else 0)
asyncio.run(main())
