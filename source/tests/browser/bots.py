# Bot races at phone, small phone, sideways and desktop sizes (fresh tests/devserver.mjs on :8787).
import asyncio, sys, os
from playwright.async_api import async_playwright
import no_news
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
    ok('Play' in await txt('#raceBtn'), t + 'Play button'); await shot('idle')
    await pg.click('#raceBtn'); await pg.click('#pBot'); await pg.wait_for_timeout(200)
    ok(await pg.locator('.bot').count() == 26 and await pg.locator('.bot.lk').count() == 23, t + '26 bots, 3 free for a guest'); await shot('sheet')
    await pg.evaluate("sheetBox.scrollTop = 1e5"); await pg.wait_for_timeout(100); await shot('sheet_end')
    await pg.click('[data-bot="14"]'); ok('Beat all 20 other bots' in await txt('#toast') and await pg.evaluate("curBot()") is None, t + 'locked boss says how to unlock it')
    lst = await txt('[data-bot="1"] .sk'); ok('Time to beat' in lst and 'Usually' in await txt('[data-bot="14"] .sk'), t + 'time to beat on the list: ' + ' '.join(lst.split()))
    await pg.click('#botClose'); await pg.click('#pBot'); await pg.wait_for_timeout(150); l2 = await txt('[data-bot="1"] .sk'); ok(l2.split()[-1] != lst.split()[-1], t + 'a new time each time the list opens: ' + l2.split()[-1]); lst = l2
    ok('Win 5 bot races in a row' in await txt('[data-bot="6"]'), t + 'Turbo Tess says how to unlock her')
    await pg.click('[data-bot="1"]'); ttb = await txt('#sub .ttb'); ok(lst.split()[-1] == ttb.split()[-1], t + 'same time to beat on the timer: ' + ttb)
    ok('Sleepy Sam' in await txt('#raceBtn'), t + 'bot picked')
    # bar: moves while running, shows when the bot is done, pads stay put
    await pg.keyboard.down('Space'); await pg.wait_for_timeout(750); ok(await pg.is_visible('#raceBar') and await pg.is_visible('#scene') and ttb == await txt('#sub .ttb'), t + 'race bar, bot and time to beat while ready')
    box = "(() => { const s = document.querySelector('#scene svg').getBoundingClientRect(), a = $('status').getBoundingClientRect(); return [s.top, s.bottom, a.top, s.height]; })()"
    g = await pg.evaluate(box); ok(g[0] >= 0 and g[1] <= g[2] and g[3] >= 60, t + f'the bot fits above the words {[round(x) for x in g]}')
    cups0 = await pg.evaluate("[...document.querySelectorAll('.scCup')].map(e => e.getAttribute('transform')).join()"); await pg.keyboard.up('Space')
    ok(abs(await pg.evaluate('T.race.ms / 1000') - float(ttb.split()[-1])) < .0005, t + 'the race uses the time that was shown')
    await pg.evaluate("T.race.drop = 0; T.t0 -= T.race.ms * .4"); await pg.wait_for_timeout(120)
    wd = await pg.evaluate("parseFloat(raceFill.style.width)"); ok(38 < wd < 45, t + f'bar shows the bot part way ({wd:.0f}%)'); await shot('running')
    ok(cups0 != await pg.evaluate("[...document.querySelectorAll('.scCup')].map(e => e.getAttribute('transform')).join()"), t + 'the bot has moved its cups')
    ok(abs(await pg.evaluate("padL.getBoundingClientRect().top") - pads) < 1, t + 'pads did not move')
    await pg.evaluate("T.t0 = performance.now() - T.race.ms - 50"); await pg.wait_for_timeout(120); ok('Done in' in await txt('#raceNow'), t + 'bot finishes first'); ok('Done!' in await pg.evaluate("scTxt.textContent"), t + 'the bot says it is done')
    await pg.keyboard.press('a'); await pg.wait_for_timeout(100); ok('Sleepy Sam won by' in await txt('#status') and await pg.is_hidden('#scene') and not await pg.evaluate("document.body.classList.contains('racing')"), t + 'loss shown, bot leaves'); await shot('lost')
    ok(abs(await pg.evaluate("padL.getBoundingClientRect().top") - pads) < 1, t + 'pads did not move after')
    await pg.click('#resetBtn'); await race('win'); ok('You beat Sleepy Sam by 0.42\u00a0s' in await txt('#status'), t + 'win shown'); await shot('won')
    await pg.click('#penBtn'); ok('won by' in await txt('#status'), t + '+2 turns the win into a loss'); await pg.click('#penBtn'); ok('You beat' in await txt('#status'), t + 'and back')
    await pg.click('#dnfBtn'); ok('DNF, so Sleepy Sam wins' in await txt('#status'), t + 'DNF loses'); await pg.click('#dnfBtn'); await pg.click('#resetBtn')
    v = await pg.evaluate("BOTS.map(b => { const f = '333', u = botUsual(b, f), bot = S.bot; const o = []; let drops = 0; for (let i = 0; i < 400; i++) { const id = nextRid(b, f), x = botRace(b, f, id); o.push(x.ms); drops += x.drop ? 1 : 0; LAST_MS[b.id + ':' + f] = x.ms; delete NEXT[b.id + ':' + f]; } let near = 0; for (let i = 1; i < o.length; i++) if (Math.abs(o[i] - o[i - 1]) < u * .02 - 1) near++; let sw = 0; for (let i = 0; i < 200; i++) { const p = botRace(b, f, nextRid(b, f)).drop; if (!p !== !botRace(b, f, nextRid(b, f, true)).drop) sw++; } delete NEXT[b.id + ':' + f]; delete LAST_MS[b.id + ':' + f]; return [near, sw, Math.abs(drops / 400 - b.fum) < .1, Math.abs(o.reduce((a, c) => a + c) / 400 / u - 1) < .13]; })")
    ok(all(x == [0, 0, True, True] for x in v), t + 'every bot: next time at least 2% different, still as skilled, reopening the list never adds a dropped cup ' + ('' if all(x == [0, 0, True, True] for x in v) else str(v)))
    # Practice has no race; the pick comes back afterwards
    await pg.evaluate("document.querySelector('#fmts [data-f=free]').click()"); ok(await pg.evaluate('curFoe()') is None and 'Play' in await txt('#raceBtn'), t + 'no races on Practice'); await pg.evaluate("document.querySelector('#fmts [data-f=\"333\"]').click()"); ok('Sleepy Sam' in await txt('#raceBtn'), t + 'pick kept')
    # guest wins move to the first player and count on the server
    j = await pg.evaluate("(async () => { const j = await api('player/new', { name: 'Emma', avatar: defaultLook() }); const id = j.player.id; PLAYERS.push({ key: j.key, id, name: 'Emma', avatar: j.player.avatar, backedUp: 1 }); savePlayers(); setMe(j.player); for (const r of TIMES) { r.p = id; r.up = 0; } saveTimes(); ACTIVE = id; LS.set('stk_active', id); await sync(); return meCache(id); })()")
    ok(j['st']['raceWins'] == 1 and j['st']['races'] == 2 and 'bot_1' in j['ach'], t + 'guest race counts for the first player: ' + str(j['st']['bots']))
    ok(await pg.evaluate("popQueue.length + (popping ? 1 : 0)") >= 1 and await pg.evaluate("allWins(1)") == 1, t + 'win is counted once, pop-up queued')
    # 10 runs unlock Quick Quinn
    await pg.evaluate("(async () => { S.bot = 3; for (let i = 0; i < 9; i++) { T.state = 'ready'; start(); const m = T.race.ms - 300; T.t0 = performance.now() - m; stop(T.t0 + m); } reset(); await sync(); })()"); await pg.wait_for_timeout(300)
    ok(await pg.evaluate("botOpen(botById(4)) && allWins(3) === 9"), t + 'Quick Quinn unlocked by 10 runs')
    ok(await pg.evaluate("popQueue.some(p => p.title === 'New opponent: Quick Quinn') || pop.textContent.includes('Quick Quinn')"), t + 'new opponent pop-up')
    await pg.evaluate("popQueue.length = 0"); await pg.evaluate("go('trophies')"); await pg.wait_for_timeout(500); ok('2 of 26' in await txt('#trBots'), t + 'Trophies shows bots beaten'); await pg.wait_for_timeout(3500); await shot('trophies')
    await pg.click('#trBots'); await pg.wait_for_timeout(200); ok('Beaten 9 times' in await txt('#sheetBox'), t + 'wins on the list'); await pg.click('[data-bot="4"]'); ok('Quick Quinn' in await txt('#raceBtn'), t + 'picking from Trophies goes to the timer')
    # guest again: the locked pick is not raced
    await pg.evaluate("switchTo('')"); await pg.wait_for_timeout(200); ok('Play' in await txt('#raceBtn'), t + 'a guest cannot race an unlocked-by-Emma bot'); await pg.evaluate("switchTo(PLAYERS[0].id)"); await pg.wait_for_timeout(400)
    await pg.reload(); await pg.wait_for_timeout(600); ok('Quick Quinn' in await txt('#raceBtn'), t + 'pick kept after reload')
    # offline: still races, sends later
    await ctx.set_offline(True); await race('win'); await pg.click('#resetBtn'); ok(await pg.evaluate("allWins(4)") == 1, t + 'offline win counted on the phone'); await ctx.set_offline(False); await pg.wait_for_timeout(1500)
    ok(await pg.evaluate("winsVs(4)") == 1 and await pg.evaluate("allWins(4)") == 1, t + 'sent when back online')
    await pg.evaluate("go('times')"); ok('beat Quick Quinn' in await txt('#tlist'), t + 'win tag on Times')
    await pg.evaluate("go('timer'); botSheet()"); await pg.click('#botNone'); await race(4000); ok(await pg.evaluate("T.last.b === undefined") and await pg.evaluate("/Tap Reset|Daily challenge/.test($('status').textContent)"), t + 'no bot: plain timer')
    ok(await pg.is_hidden('#scene'), t + 'no bot drawn without a race')
    # the moves in every pattern: one cup at a time, every pile back together at the end, whole pyramids in the middle
    if w == 390:
        mv = await pg.evaluate("BOARD_FORMATS.map(f => { const { states, moved } = sceneSteps(f); const last = states[states.length - 1]; const one = moved.every((m, i) => m.cup < 0 || states[i].filter((q, c) => q !== states[i + 1][c]).length === 1); const piles = new Set(last.map(q => q.x)).size; return [f, moved.length, one, piles, last.length]; })")
        ok(all(x[2] for x in mv) and [x[3] for x in mv] == [3, 3, 2, 3, 3] and [x[4] for x in mv] == [9, 12, 12, 12, 12], t + f'cup moves are right {mv}')
    ok(not errs, t + f'no page errors {errs}'); await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
        for s in [(390, 844), (320, 568), (844, 390), (1280, 800)]: await run(b, *s)
        # every bot's face
        pg = await b.new_page(viewport={'width': 760, 'height': 260}, device_scale_factor=2); await pg.goto(U); await pg.evaluate("document.body.innerHTML = '<div style=\"display:flex;flex-wrap:wrap;gap:8px;padding:8px\">' + BOTS.map(b => '<div style=\"width:96px;text-align:center;font-size:12px\">' + botFace(b, 90) + b.name + '</div>').join('') + '</div>'"); await pg.screenshot(path=f'{OUT}/bots_faces.png'); await b.close()
    print('FAILED: ' + '; '.join(fails) if fails else 'bots: all passed'); sys.exit(1 if fails else 0)
asyncio.run(main())
