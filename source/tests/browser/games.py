# The games: daily challenge, ghost, cups, boss battles, Survival, friends' challenges, gear (fresh tests/devserver.mjs).
import asyncio, sys, os
from playwright.async_api import async_playwright
import no_news
U = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8787/'
OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
fails = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
class Phone:
    def __init__(s, pg, t, w): s.pg, s.t, s.w = pg, t, w
    async def js(s, c, a=None): return await s.pg.evaluate(c, a)
    async def txt(s, q): return ' '.join((await s.pg.inner_text(q)).split())
    async def click(s, q): await s.pg.click(q); await s.pg.wait_for_timeout(120)
    async def shot(s, n): await s.pg.screenshot(path=f'{OUT}/games_{n}_{s.w}.png')
    # a run through the real pads (keyboard), by moving the clock instead of waiting
    async def race(s, ms='win'):
        await s.pg.keyboard.down('Space'); await s.pg.wait_for_timeout(620); await s.pg.keyboard.up('Space')
        r = await s.js("ms => { const bt = T.race && T.race.ms, m = ms === 'win' ? bt - 420 : ms === 'lose' ? bt + 420 : ms; T.t0 = performance.now() - m; stop(T.t0 + m); return bt; }", ms); await s.pg.wait_for_timeout(60); return r
    async def quick(s, ms='win'):   # no pads
        await s.js("async ms => { T.state = 'ready'; start(); const m = ms === 'win' ? T.race.ms - 420 : ms === 'lose' ? T.race.ms + 420 : ms; T.t0 = performance.now() - m; stop(T.t0 + m); reset(); }", ms)
    async def sync(s): await s.js("(async () => { while (syncing) await new Promise(r => setTimeout(r, 30)); await sync(); })()")
    async def st(s): await s.sync(); return await s.js("(async () => { const j = await api('me'); setMe(j.player); return j.player; })()")
    async def player(s, name):
        await s.js("async name => { const j = await api('player/new', { name, avatar: defaultLook() }), id = j.player.id; PLAYERS.push({ key: j.key, id, name, avatar: j.player.avatar, backedUp: 1 }); savePlayers(); setMe(j.player); ACTIVE = id; LS.set('stk_active', id); reset(); renderTimerInfo(); renderWho(); }", name)
async def phone(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=w < 900, has_touch=w < 900)
    pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.add_init_script("localStorage.getItem('stk_welcome') || localStorage.setItem('stk_welcome','1')")
    await pg.goto(U); await pg.wait_for_timeout(500); return Phone(pg, f'{w}x{h}: ', w)
async def run(b, w, h):
    A = await phone(b, w, h); t, js, txt, click, shot = A.t, A.js, A.txt, A.click, A.shot
    ok('Play' in await txt('#raceBtn') and '📅' in await txt('#raceBtn'), t + 'Play button with today: ' + await txt('#raceBtn')); await shot('idle')
    await click('#raceBtn'); await shot('play')
    # a guest: ghost needs a time, only the first cup is open
    await click('#pGhost'); ok('first, then race it' in await txt('#toast'), t + 'ghost asks for a run first')
    await click('#pCup'); ok(await A.pg.locator('.cupr.lk').count() == 5, t + 'three cups locked, and the two from the Store'); await click('[data-cup="alpha"]'); ok('Win the Gold Cup first' in await txt('#toast'), t + 'locked cup says why'); await click('#gmBack')
    await click('#pBoss'); ok(await A.pg.locator('.bot.lk').count() == 5, t + 'bosses locked for a guest'); await shot('boss_list'); await click('#gmBack'); await click('#pClose')
    await A.player('Emma')
    # ghost
    await A.quick(30000); await click('#raceBtn'); await click('#pGhost')
    ok('Time to beat 30.000' in await txt('#sub') and 'Your ghost' in await txt('#raceBtn'), t + 'ghost time is my best')
    await A.pg.keyboard.down('Space'); await A.pg.wait_for_timeout(620); await shot('ghost_ready'); await A.pg.keyboard.up('Space')
    await js("T.t0 -= 12000"); await A.pg.wait_for_timeout(100); await shot('ghost_run'); await js("T.t0 = performance.now() - 31000; stop(T.t0 + 31000)")
    ok('Your ghost won by 1.00' in await txt('#status'), t + 'ghost wins: ' + await txt('#status')); await click('#resetBtn')
    await A.race(29000); ok('You beat your ghost by 1.00' in await txt('#status') and await A.pg.is_visible('.dance'), t + 'beat the ghost, win dance'); await shot('dance')
    await click('#resetBtn'); ok('29.000' in await txt('#sub') and await A.pg.is_hidden('#scene'), t + 'the ghost got faster')
    ok((await A.st())['st']['ghosts'] == 1, t + 'server counts it')
    # cup
    await js("S.fmt = '333'; startGame('cup', 'bronze')"); await A.pg.wait_for_timeout(100)
    ok('Bronze Cup' in await txt('#raceBtn') and 'Race 1 of 4' in await txt('#raceBtn') and 'Sleepy Sam' in await txt('#sub') or w < 380 or h < 400, t + 'cup race 1: ' + await txt('#sub'))
    await A.pg.keyboard.down('Space'); await A.pg.wait_for_timeout(620); await shot('cup_ready'); await A.pg.keyboard.up('Space'); await js("(() => { const m = T.race.ms - 420; T.t0 = performance.now() - m; stop(T.t0 + m); })()")
    ok('Next race' == await txt('#resetBtn') and '1 of 4 won' in await A.pg.text_content('#sub') and await A.pg.is_hidden('#delBtn'), t + 'one down: ' + await A.pg.text_content('#sub'))
    await click('#dnfBtn'); ok('Out in race 1' in await txt('#status') and await txt('#resetBtn') == 'Try again', t + 'DNF ends the cup'); await click('#dnfBtn'); await click('#resetBtn')
    # leaving asks first; staying keeps it
    await js("document.querySelector('#fmts [data-f=\"66\"]').click()"); ok('Leave this game?' in await txt('#sheetBox'), t + 'asks before leaving'); await shot('leave'); await click('#lvNo'); ok(await js("S.fmt === '333' && S.mode.g.w === 1"), t + 'stayed in the cup')
    await A.race(400); ok('Too fast' in await txt('#status') and await txt('#resetBtn') == 'Go again', t + 'a slip changes nothing'); await click('#resetBtn')
    await A.quick(); await A.race(); await A.pg.reload(); await A.pg.wait_for_timeout(500); ok(await js("S.mode.g.w") == 3, t + 'closed on a finished run: still counted')
    await A.race(); ok('You won the Bronze Cup' in await txt('#status') and await txt('#resetBtn') == 'Done', t + 'cup won'); await shot('cup_won'); await click('#resetBtn')
    p = await A.st(); ok(p['st']['cups'] == {'bronze': 1} and 'cup_bronze' in p['ach'], t + 'server agrees'); ok(await js("mode()") is None and await js("cupOpen(cupById('silver'), myStats().st)"), t + 'next cup opens')
    # a lost cup starts over; locked bots raced in a cup are not "beaten"
    await js("startGame('cup', 'silver')"); await A.quick(); await A.race('lose'); ok('Out in race 2 of 4' in await txt('#status'), t + 'out: ' + await txt('#status')); await click('#resetBtn'); ok(await js("S.mode.g.w === 0 && S.mode.g.c === 'silver'"), t + 'fresh start')
    p = await A.st(); ok('silver' not in p['st']['cups'] and '16' not in p['st']['bots'], t + 'no free unlocks')
    # Survival
    await js("S.fmt = '333'; startGame('surv', 0)"); await A.quick(); await A.quick(); ok('Round 3' in await txt('#raceBtn'), t + 'round 3'); 
    await A.pg.keyboard.down('Space'); await A.pg.wait_for_timeout(620); await shot('surv_ready'); await A.pg.keyboard.up('Space'); await js("(() => { const m = T.race.ms + 420; T.t0 = performance.now() - m; stop(T.t0 + m); })()")
    ok('You cleared 2 rounds. New record!' in await txt('#status'), t + 'survival over: ' + await txt('#status')); await shot('surv_over'); await click('#resetBtn')
    p = await A.st(); ok(p['st']['surv'] == {'333': 2} and await js("survBest('333')") == 2, t + 'record saved')
    await js("setMode(null); boardBy = 'surv'; boardScope = 'all'; go('board')"); await A.pg.wait_for_timeout(400); ok('2 rounds' in await txt('#blist') and 'Emma' in await txt('#blist'), t + 'on the Survival board'); await shot('board')
    # daily, on a day of each kind
    r = await js("""(() => { const out = []; for (let i = 0; i < 5; i++) { const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), G = dailyFor(day); let d = newDaily(day), n = 0;
        while (!d.i && n < 20) { const f = G.kind === 'mix' ? BOARD_FORMATS[n] : G.f; d = dailyStep(d, { f, ms: G.t ? G.t - 1 : 9999, pen: 0, dnf: false, ok: true, bot: G.bot || 3, won: true }); n++; } out.push([G.kind, n, G.n, d.i === 1]); } return out; })()""")
    ok(len({x[0] for x in r}) == 5 and all(x[3] and x[1] == x[2] for x in r), t + f'all five kinds can be finished {r}')
    G = await js("dailyFor(dayOf(Date.now()), 0)"); await js("go('timer'); startDaily()"); ok('Daily' in await txt('#raceBtn') or await js("dailyNow().i"), t + 'daily: ' + G['text'])
    for i in range(12):
        if await js("dailyNow().i"): break
        await js("S.fmt = dailyGoal().kind === 'mix' ? BOARD_FORMATS[" + str(i) + " % 5] : dailyGoal().f"); await A.quick('win' if G['kind'] in ('bot', 'wins') else G.get('t', 40000) - 500)
    p = await A.st(); ok(p['st']['dailies'] == 1 and p['st']['daily']['i'] == 1 and 'daily_1' in p['ach'], t + 'daily finished on the server')
    # the next challenge is there at once: its pattern and goal are set, and it can be finished too
    G2 = await js("dailyGoal()"); ok(G2['text'] != G['text'] and G2['kind'] != G['kind'], t + 'a new challenge: ' + G2['text']); ok('Challenge 2' in await txt('#raceBtn') and '0 of' in await txt('#raceBtn'), t + 'the button shows it: ' + await txt('#raceBtn')); ok(G2['kind'] == 'mix' or await js("S.fmt") == G2['f'], t + 'its pattern is picked'); await shot('challenge2')
    await click('#raceBtn'); ok('Challenge 2' in await txt('.card.day') and '1 done today' in await txt('.card.day') and '+40 XP' in await txt('.card.day') and '26' in await txt('#pBot'), t + 'Play shows the new one'); await shot('play_done'); await click('#pDaily')
    for i in range(12):
        last = await js("dailyNow().n + 1 >= dailyGoal().n"); k = G2['kind']
        await js("dailyGoal().kind === 'mix' && (S.fmt = BOARD_FORMATS[" + str(i) + " % 5])")
        if last: break
        await A.quick('win' if k in ('bot', 'wins') else G2.get('t', 40000) - 500)
    await A.pg.keyboard.down('Space'); await A.pg.wait_for_timeout(620); await A.pg.keyboard.up('Space')
    await js("ms => { const m = ms || T.race.ms - 420; T.t0 = performance.now() - m; stop(T.t0 + m); }", 0 if G2['kind'] in ('bot', 'wins') else G2.get('t', 40000) - 500); await A.pg.wait_for_timeout(80)
    ok('Challenge done!' in await A.pg.text_content('#status') + await A.pg.text_content('#sub') and await txt('#resetBtn') == 'Next', t + 'finished: ' + await A.pg.text_content('#status') + ' / ' + await A.pg.text_content('#sub')); await shot('challenge_done')
    await A.pg.evaluate("danceEnd()"); await click('#resetBtn'); ok('Challenge 3' in await txt('#raceBtn'), t + 'on to the third'); p = await A.st(); ok(p['st']['daily']['i'] == 2 and p['st']['dailies'] == 1 and p['st']['dailyAll'] == 2, t + 'server counts it as an extra one'); await js("setMode(null)"); await click('#raceBtn')
    # gear
    await click('#pGear'); await shot('gear'); lv = p['level']; await click('.gr[data-v="neon"]'); ok('opens at level 20' in await txt('#toast'), t + 'locked gear says when')
    await click('.gr[data-v="ocean"]'); await A.pg.wait_for_timeout(300); p = await A.st(); ok(p['st']['gear'].get('cups') == 'ocean', t + f'gear saved (level {lv})'); await js("closeSheet()")
    # boss, unlocked by hand on the phone and with the trophy put in by the test server is not possible: use the rules directly
    r = await js("(() => { let g = newGame('boss', 14, 'abcd1', '333'), n = 0; while (!g.over) { g = gameStep(g, { rid: 'abcde' + n++, ms: n % 2 ? 1 : 9e5, dnf: false, ok: true }); } return [g.w, g.l, g.won, n]; })()"); ok(r == [3, 2, True, 5], t + f'Alpha is best of 5 {r}')
    await js("(() => { const p = activeP(), me = meCache(p.id); me.ach = Object.fromEntries(ACH.map(a => [a.id, 1])); setMe(me); S.fmt = '333'; startGame('boss', 13); })()"); await A.quick(); await A.quick('lose')
    ok('You 1, boss 1' in await txt('#raceBtn'), t + 'boss at 1 all'); await A.pg.keyboard.down('Space'); await A.pg.wait_for_timeout(620); await shot('boss_ready'); await A.pg.keyboard.up('Space'); await js("(() => { const m = T.race.ms - 20; T.t0 = performance.now() - m; stop(T.t0 + m); })()")
    ok('Boss beaten' in await txt('#status'), t + 'boss beaten: ' + await txt('#status')); await click('#resetBtn'); p = await A.st(); ok(p['st']['boss'] == {}, t + 'the server does not count a boss that is still locked')
    # a friend's challenge
    B = await phone(b, w, h); await B.player('Liam')
    code = (await js("api('friends')"))['code']; await B.js("c => api('friends/add', { code: c })", code); bc = (await B.js("api('friends')"))['code']; await js("c => api('friends/answer', { code: c, yes: true })", bc)
    await js("chalSheet()"); await A.pg.wait_for_timeout(500); await click('#chNew'); await A.pg.wait_for_timeout(400); await A.pg.click('#cwList [data-i]'); await A.pg.wait_for_timeout(150); await shot('chal_send'); await A.pg.click('[data-f="333"][data-w="best"]'); await A.pg.wait_for_timeout(500)
    ok('Sent' in await txt('#toast') and 'Waiting' in await txt('#chOut'), t + 'sent: ' + await txt('#toast'))
    await B.js("checkAsks()"); await B.pg.wait_for_timeout(300); ok('sent you a time to beat' in await B.pg.text_content('#nudge') and '⚔️ 1' in await B.txt('#raceBtn'), t + 'friend is told')
    await B.js("chalSheet()"); await B.pg.wait_for_timeout(500); await B.shot('chal_in'); await B.click('[data-go]')
    await B.pg.keyboard.down('Space'); await B.pg.wait_for_timeout(620); await B.shot('chal_ready'); await B.pg.keyboard.up('Space'); await B.js("(() => { const m = T.race.ms + 500; T.t0 = performance.now() - m; stop(T.t0 + m); })()")
    ok('Emma won by' in await B.txt('#status') and '2 tries left' in await B.pg.text_content('#sub'), t + 'first try lost'); await B.click('#resetBtn'); await B.race(); ok('You beat Emma' in await B.txt('#status'), t + 'beaten'); await B.click('#resetBtn')
    p = await B.st(); ok(p['st']['chals'] == 1 and 'chal_1' in p['ach'], t + 'server agrees'); await js("popQueue.length = 0; checkAsks()"); await A.pg.wait_for_timeout(400)
    ok('Liam beat your time' in await A.pg.text_content('#pop') + str(await js("popQueue.map(x => x.title)")), t + 'sender hears about it'); await js("checkAsks()"); await A.pg.wait_for_timeout(200); ok(not (await js("api('me')"))['results'], t + 'only once')
    ok(not A.pg.errs and not B.pg.errs, t + f'no page errors {A.pg.errs + B.pg.errs}'); await A.pg.context.close(); await B.pg.context.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
        for s in ([tuple(map(int, os.environ['ONLY'].split('x')))] if os.environ.get('ONLY') else [(390, 844), (320, 568), (844, 390), (1280, 800)]): await run(b, *s)
    print('FAILED: ' + '; '.join(fails) if fails else 'games: all passed'); sys.exit(1 if fails else 0)
if __name__ == "__main__": asyncio.run(main())
