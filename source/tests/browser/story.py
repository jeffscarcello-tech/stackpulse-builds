# The storyline, played from the start to the boss with real runs on the timer (fresh tests/devserver.mjs).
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
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 900, has_touch=w < 900, accept_downloads=True)
    pg = await ctx.new_page(); pg.set_default_timeout(6000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); t = f'{w}x{h}: '
    await pg.add_init_script("localStorage.getItem('stk_welcome') || localStorage.setItem('stk_welcome','1')")
    await pg.goto(U); await pg.wait_for_timeout(500)
    js = pg.evaluate
    async def txt(q): return ' '.join((await pg.inner_text(q)).split())
    async def click(q): await pg.click(q); await pg.wait_for_timeout(100)
    async def shot(n): await pg.screenshot(path=f'{OUT}/story_{n}_{w}.png')
    # a real run on the pads (keyboard), moving the clock instead of waiting
    async def stack(ms='win'):
        await pg.keyboard.down('Space'); await pg.wait_for_timeout(600); await pg.keyboard.up('Space')
        return await js("ms => { const bt = T.race && T.race.ms, m = ms === 'win' ? bt - 60 : ms === 'lose' ? bt + 420 : ms; T.t0 = performance.now() - m; stop(T.t0 + m); return bt; }", ms)
    async def place(x, y): await js("([x, y]) => WORLD.test.move(x, y)", [x, y]); await pg.wait_for_timeout(120)
    async def talk():   # say yes until nobody is talking
        for _ in range(8):
            if not await js("!!$('stTalk') && !$('stTalk').hidden"): return
            await pg.click('#stTalk .go')
    async def fight(ms='win', limit=40):   # pick the best attack each turn until it ends
        for i in range(limit):
            a = await js("() => { const s = ST.s, b = ST.b, t = SD.stats(s); const storm = SD.ATK[4]; if (s.lv >= 4 && b.en >= SD.enNeed(s, storm)) return 'storm'; if (s.lv >= 3 && s.hp < t.hp * .5) return 'tower'; return 'slam'; }")
            await pg.click(f'[data-a={a}]'); await stack(ms); await pg.click('#resetBtn'); await pg.click('#stNext')
            pgn = await js('ST.page')
            if pgn != 'fight': return pgn
        return 'too long'
    ok(await js('!ST.on && ST.page === ""'), t + 'the story stays closed until it is opened')
    await click('#raceBtn'); ok('Storyline' in await txt('#pStory'), t + 'Storyline is on the Play sheet'); await click('#pStory'); ok('Golden Cup' in await txt('#story'), t + 'it opens with the story')
    await click('#stNo'); ok(await js("!ST.on && getComputedStyle($('story')).display === 'none' && $('raceBtn').offsetParent !== null"), t + 'Not now goes back to the timer')
    await js('storyOpen()'); await click('#stGo')
    # difficulty from one stack, for someone with no times
    ok(await pg.locator('.st-pick').count() == 6 and 'Stack 3-3-3 once' in await txt('.st-pick'), t + 'six ways to set the difficulty'); await shot('diff')
    await js("S.fmt = '66'; renderTimerInfo()"); await click('[data-d="0"]'); ok(await js("ST.run.k === 'warm' && S.fmt === '333'") and 'sets the difficulty' in await txt('#sub'), t + 'no times yet: one 3-3-3 first')
    await js('storyBack()'); ok(await js("ST.page === 'diff' && S.fmt === '66' && !ST.run"), t + 'and you can go back'); await click('[data-d="0"]')
    await stack(500); ok('Too fast' in await txt('#status') and await txt('#resetBtn') == 'Go again', t + 'a slip does not set it'); await click('#resetBtn'); ok(await js("ST.run.k === 'warm' && T.state === 'idle' && TIMES.length === 0"), t + 'and the slip is not kept')
    await stack(9000); ok('sets your speed' in await txt('#status'), t + 'after the stack: ' + await txt('#status')); await click('#resetBtn')
    ok(await js("ST.s.diff === 0 && ST.s.par['333'] === 9900 && ST.s.par['363'] > 9900 && S.fmt === '66' && ST.page === 'world' && TIMES.length === 1"), t + 'the monsters are set from it, and the timer is back on 6-6')
    ok('Sam' in await txt('#stTalk'), t + 'Sam says hello'); await pg.wait_for_function('WORLD.test.ready()'); await pg.wait_for_timeout(200); await shot('talk'); await talk()
    # walking: keys, drag, tap
    x0 = await js('ST.s.y'); await pg.keyboard.down('ArrowUp'); await pg.wait_for_timeout(500); await pg.keyboard.up('ArrowUp'); x1 = await js('ST.s.y'); ok(x1 < x0 - 30, t + f'arrow keys walk ({x0} to {x1})'); await pg.wait_for_timeout(100); ok(await js('T.state') == 'idle', t + 'and the timer behind stays still')
    x0 = await js('ST.s.x'); await pg.mouse.move(w * .4, h * .7); await pg.mouse.down(); await pg.mouse.move(w * .4 + 50, h * .7, steps=4); await pg.wait_for_timeout(400); ok(await js("$('stJoy').classList.contains('live')"), t + 'the stick shows under the finger'); await pg.mouse.up(); x1 = await js('ST.s.x'); ok(x1 > x0 + 25, t + f'dragging walks ({x0} to {x1})')
    await pg.wait_for_timeout(150); x0 = await js('ST.s.x'); x1 = await js('ST.s.x'); ok(x0 == x1, t + 'letting go stops')
    await place(600, 1690); await pg.mouse.click(w / 2 - 60, await js("(() => { const [Z, D, X, Y] = WORLD.test.scale(); return (1690 - Y) * Z; })()")); await pg.wait_for_timeout(900); x1 = await js('ST.s.x'); ok(500 < x1 < 590, t + f'a tap walks there ({x1})')
    g = await js('ST.s.gold'); await place(600, 1520); ok(await js('ST.s.gold') == g + 2, t + 'a coin is picked up once'); await place(600, 1522); ok(await js('ST.s.gold') == g + 2, t + 'not twice')
    # Sam's first quest
    await place(480, 1575); ok(await txt('#stAct') == '💬 Talk', t + 'near Sam the button says Talk'); await click('#stAct'); await talk(); ok(await js('ST.s.q') == 1 and '0 of 3' in await txt('#stQ'), t + 'quest: ' + await txt('#stQ')); await shot('world')
    # a fight by walking into a monster
    await js("(() => { stWorld(1); const m = WORLD.test.mons().find(m => m.t === 'slosh'); WORLD.test.move(m.x + 60, m.y); })()"); await pg.wait_for_function("ST.page === 'fight'", timeout=8000); ok('Slosh' in await txt('.st-box.foe'), t + 'a Slosh that sees you starts a fight'); await shot('fight')
    tm = await txt('[data-a=jab] em'); await click('[data-a=jab]'); ok(await js("$('story').className === 'story' && S.fmt === '333'") and abs(await js('curFoe().ms') / 1000 - float(tm)) < .006, t + f'the timer has the time from the card ({tm})')
    await click('#raceBtn'); ok(await txt('[data-a=jab] em') == tm, t + 'going back does not change it'); await pg.click('[data-a=wall]', force=True); await pg.wait_for_timeout(100); ok(await js("ST.page") == 'fight' and 'level 2' in await txt('#toast'), t + 'a locked attack says when it opens')
    await click('[data-a=jab]'); bt = await stack('lose'); ok('faster' in await txt('#status') and await pg.is_hidden('#delBtn'), t + 'lost: ' + await txt('#status')); await click('#resetBtn')
    ok('Too slow' in await txt('.st-big') and await js('ST.s.hp < 40 && ST.b.hp < ST.b.max'), t + 'too slow: it hits you, and you still do some damage'); await shot('slow'); await click('#stNext')
    await click('[data-a=jab]'); await stack(8000); ok('Critical' in await txt('#status'), t + 'won: ' + await txt('#status')); await click('#penBtn'); ok('Critical' not in await txt('#status'), t + '+2 counts: ' + await txt('#status')); await click('#penBtn'); await click('#dnfBtn'); ok('DNF' in await txt('#status'), t + 'DNF counts: ' + await txt('#status')); await click('#dnfBtn'); await shot('done')
    hp = await js('ST.b.hp'); await click('#resetBtn'); ok('CRITICAL' in await txt('.st-big') or 'Knocked' in await txt('.st-big'), t + 'faster than usual is critical'); ok(await js('ST.b.hp') < hp and await js('ST.b.en') == 2, t + 'damage and energy'); await shot('hit'); await click('#stNext')
    if await js("ST.page") == 'fight': ok(await fight() == 'win', t + 'the first Slosh is beaten')
    ok('You won' in await txt('#story') and await js("ST.s.kills.slosh === 1 && ST.s.down.length === 1 && ST.s.xp === 18"), t + 'XP and a win'); await shot('win'); await click('#stKeep')
    ok(await js("ST.page === 'world' && WORLD.test.mons().filter(m => m.t === 'slosh').length === 4"), t + 'it is gone from the meadow')
    ok(await js("mine().filter(r => r.vs && r.vs.k === 'story').length") >= 2, t + 'the stacks are saved as times')
    # losing
    await js("ST.s.hp = 1; stFight('slosh', 'm2')"); await click('[data-a=jab]'); await stack('lose'); await click('#resetBtn'); await click('#stNext'); ok(await js("ST.page === 'lose' && ST.s.hp === SD.stats(ST.s).hp && !ST.s.down.includes('m2')") and await pg.locator('#stEase').count() == 0, t + 'losing: awake at the fountain, nothing lost'); await click('#stGo')
    await js("ST.s.hp = 1; stFight('slosh', 'm2')"); await click('[data-a=jab]'); await stack('lose'); await click('#resetBtn'); await click('#stNext'); await shot('lose'); p0 = await js("ST.s.par['333']"); await click('#stEase'); ok(await js("ST.s.par['333']") > p0 and await js('ST.s.lose') == 0, t + 'twice in a row: easier monsters are offered'); await js("ST.s.par = SD.matchPar({ 333: [9000] })")
    # two more, then Sam
    for i in (2, 3): await js("i => stFight('slosh', 'm' + i)", i); ok(await fight() == 'win', t + f'Slosh {i} beaten'); await click('#stKeep')
    ok(await js('ST.s.q') == 2, t + 'three beaten: back to Sam'); await place(480, 1575); await click('#stAct'); await talk(); ok(await js("ST.s.q === 3 && ST.s.on.hands === 'grips' && ST.s.lv >= 2"), t + 'Sam gives gloves, gold and XP')
    # fountain, chest, items
    await js('ST.s.hp = 5'); await place(690, 1665); await click('#stAct'); ok(await js("ST.s.hp === SD.stats(ST.s).hp && ST.s.down.length === 0 && WORLD.test.mons().length === LAND.mons.length"), t + 'the fountain heals and the monsters return')
    await place(1050, 1340); await click('#stAct'); ok('Picnic Cape' in await txt('#stTalk'), t + 'a chest with a cape'); await shot('chest'); await click('#stTalk .go'); ok(await js("ST.s.on.back === 'cape' && ST.s.open.includes('c2')"), t + 'and it can be worn'); await js("stWorld()"); await place(1050, 1340); ok(await pg.is_hidden('#stAct'), t + 'an open chest stays open')
    await js("ST.s.hp = 10; stFight('wobblet', 'm6')"); await click('#stItems'); await click('[data-use=juice]'); ok(await js('ST.s.hp > 20 && !ST.s.bag.juice'), t + 'berry juice heals'); await click('#stItems'); await js("ST.s.bag.syrup = 1"); await click('[data-use=syrup]'); ok('each turn' in await txt('#toast'), t + 'one item a turn'); await click('#itX')
    await click('#stRun'); ok(await js("ST.page === 'world'"), t + 'running away works')
    # a cup trial
    await place(170, 1010); await click('#stAct'); await click('#stTalk .go'); pts = await js('ST.s.pts'); await stack('lose'); ok('So close' in await txt('#status'), t + 'trial missed: ' + await txt('#status')); await click('#resetBtn'); await click('#stTalk .go'); await stack('win'); await click('#resetBtn'); ok(await js('ST.s.pts') == pts + 1, t + 'trial done: a skill point'); await click('#stTalk .go')
    # skills
    ok(await js("ST.page === 'menu'") and 'skill point' in await txt('.st-pts'), t + 'on to the skills'); await click('[data-k=heavy]'); await click('#skGo'); ok(await js('ST.s.sk.heavy') == 1, t + 'a skill is learned'); await click('[data-k=streak]'); ok(await pg.is_disabled('#skGo'), t + 'Hot Streak waits for Heavy Cups 2'); await shot('skills')
    for tab in ('hero', 'bag', 'map', 'opt'): await click(f'[data-t={tab}]'); await shot('menu_' + tab)
    # the shop
    await click('#stBack'); await js('ST.s.gold = 60'); await place(868, 1545); ok('Shop' in await txt('#stAct'), t + 'Cleo has a shop'); await click('#stAct'); await click('[data-b=sturdy]'); ok(await js("ST.s.gold === 5 && ST.s.on.cups === 'sturdy'"), t + 'buying cups puts them on'); await click('[data-b=band]'); ok('more gold' in await txt('#toast') and await js("!ST.s.own.band && ST.s.gold === 5"), t + 'too dear: ' + await txt('#toast')); await shot('shop'); await click('#stBack')
    # Stackjaw and the bridge
    await js("while (ST.s.lv < 4) SD.addXp(ST.s, 50); ST.s.hp = SD.stats(ST.s).hp"); await place(640, 582); await click('#stAct'); ok('Stackjaw' in await txt('#story h1'), t + 'Stackjaw blocks the bridge'); await shot('vs'); await click('#stGo'); r = await fight(); ok(r == 'win', t + 'Stackjaw beaten'); ok('Tooth' in await txt('#story'), t + 'and drops his tooth'); await click('#stWear')
    ok(await js("ST.s.q === 4 && ST.s.on.charm === 'tooth' && !LAND.blocked(640, 505, ST.s)"), t + 'the bridge is open')
    await js('stWorld(9e6)'); await place(640, 575); await pg.keyboard.down('ArrowUp'); await pg.wait_for_timeout(1300); await pg.keyboard.up('ArrowUp'); y = await js('ST.s.y'); ok(y < 460, t + f'walking over the bridge ({y})')
    # Wes
    await js("ST.s.hp = SD.stats(ST.s).hp"); await place(600, 262); await click('#stAct'); await click('#stGo'); await click('[data-a=slam]'); ok(await js("!!$('scBody') && !$('scene').hidden"), t + 'Wes stacks his own cups while you race'); await shot('wes'); await stack('lose'); await shot('wes_done'); await click('#resetBtn'); await click('#stNext')
    r = await fight(); ok(r == 'win', t + 'Wobbly Wes beaten'); await click('#stWear'); ok('Sippy Meadow is safe' in await txt('#story'), t + 'the land is saved'); await shot('land'); ok('Go to Pyramid Dunes' in await txt('#stNew'), t + 'and the next land is offered'); await click('#stGo'); ok('Pyramid Dunes is open' in await txt('#stQ') and await js("questGoal().id === 'gdunes'"), t + 'staying: the quest and the arrow point to the gate'); await shot('road'); await click('#stMn'); await click('[data-t=map]'); ok('Go to Pyramid Dunes' in await txt('.st-go') and 'Open! Tap to go' in await pg.text_content('.st-map'), t + 'the map knows'); await shot('map_open')
    await click('#stBack'); await place(600, 262); await click('#stAct'); ok('rematch' in await txt('#stTalk'), t + 'Wes offers a rematch'); await click('#stTalk [data-k="0"]')
    # leaving and coming back, with a player
    s0 = await js('JSON.stringify([ST.s.lv, ST.s.gold, ST.s.own, ST.s.sk, ST.s.won])'); await click('#stMn'); await click('#opExit'); ok(await js("!ST.on && T.state === 'idle' && S.fmt === '66' && !document.body.className.includes('story')") and await pg.is_visible('#raceBtn'), t + 'out of the story, the timer is as it was')
    await js("editPlayer(null)"); await pg.fill('#edName', 'Stacy'); await click('#edGo' if await pg.locator('#edGo').count() else '#sheetBox .btn.main'); await pg.wait_for_timeout(500); ok(await js("!!ACTIVE && !!stAll()[ACTIVE] && !stAll()['']"), t + 'the first player takes over the guest’s story')
    await js('storyOpen()'); await pg.wait_for_function("ST.page === 'world'"); ok(await js('JSON.stringify([ST.s.lv, ST.s.gold, ST.s.own, ST.s.sk, ST.s.won])') == s0, t + 'the story carries on'); await click('#stMn'); await click('#opExit'); await pg.wait_for_timeout(300)
    n = await js("(async () => (await api('story')).d.n)()"); ok(n == await js('stAll()[ACTIVE].n'), t + 'a copy is on the server'); await js("localStorage.removeItem('stk_story')"); await js('storyOpen()'); await pg.wait_for_function("ST.page === 'world'"); ok(await js('JSON.stringify([ST.s.lv, ST.s.gold, ST.s.own, ST.s.sk, ST.s.won])') == s0, t + 'another phone gets it from there')
    # changing the difficulty keeps everything
    await click('#stMn'); await click('#opDiff'); await click('[data-d="5"]'); ok(await js("ST.s.diff === 5 && ST.s.par['333'] === SD.levelPar(5)['333'] && ST.s.lv >= 5"), t + 'Expert, with everything kept'); await click('#stMn'); await click('#opMatch'); ok(await js("ST.s.diff === 0"), t + 'and back to matched')
    # keys: Escape for the menu and out of it, Enter to act
    await pg.keyboard.press('Escape'); ok(await js("ST.page") == 'menu', t + 'Escape opens the menu'); await pg.keyboard.press('Escape'); ok(await js("ST.page") == 'world', t + 'and closes it')
    # ---- the second land. A game finished in the version before it opens with the way there
    await js("storyClose()"); await js("""() => { const a = stAll(), s = a[ACTIVE]; delete s.land; delete s.qs; s.v = 1; s.n++; s.q = 5; s.x = 600; s.y = 262; s.lv = 5; s.xp = 20; s.pts = 1; LS.set('stk_story', a); }"""); s0 = await js('JSON.stringify([stAll()[ACTIVE].lv, stAll()[ACTIVE].gold, stAll()[ACTIVE].own, stAll()[ACTIVE].open, stAll()[ACTIVE].won])')
    await js('storyOpen()'); await pg.wait_for_function("ST.page === 'world'"); ok('Pyramid Dunes' in await txt('#stTalk') and 'Go now' in await txt('#stTalk'), t + 'an old finished game says the gate is open'); ok(await js('JSON.stringify([ST.s.lv, ST.s.gold, ST.s.own, ST.s.open, ST.s.won])') == s0, t + 'with everything kept'); await pg.wait_for_function('WORLD.test.ready()'); await shot('old_game'); await click('#stTalk [data-k="0"]')
    await js("stWorld(9e6)"); await place(780, 225); await pg.keyboard.down('ArrowRight'); await pg.wait_for_function("ST.s.x > 1060", timeout=6000); await pg.keyboard.up('ArrowRight'); await pg.wait_for_timeout(150); ok(await txt('#stAct') == '🚪 Go', t + 'walking to the gate'); await shot('gate'); await click('#stAct')
    ok(await js("ST.s.land === 'dunes' && LAND.id === 'dunes' && ST.s.v === 2 && ST.s.qs.dunes === 0") and 'Eddie' in await txt('#stTalk'), t + 'in Pyramid Dunes, Eddie says hello'); await pg.wait_for_function('WORLD.test.ready()'); await pg.wait_for_timeout(200); await shot('dunes'); await talk(); ok('Eddie' in await txt('#stQ'), t + 'quest: ' + await txt('#stQ'))
    await place(430, 1560); await click('#stAct'); await talk(); ok(await js('ST.s.qs.dunes') == 1 and '0 of 4' in await txt('#stQ'), t + 'quest: ' + await txt('#stQ')); await shot('dunes_village')
    await place(760, 1570); ok('Shop' in await txt('#stAct'), t + 'Penny has a shop'); await click('#stAct'); ok('Penny' in await txt('.st-head') and await pg.locator('[data-b=band]').count() == 0 and await pg.locator('[data-b=clay]').count() == 1, t + 'with her own things'); await js('ST.s.gold = 300'); await js('stShop()'); await click('[data-b=pop]'); await click('[data-b=clay]'); await shot('penny'); ok(await js("ST.s.bag.pop === 1 && ST.s.own.clay === 1 && ST.s.gold === 75"), t + 'pop and Clay Cups bought'); await click('#stBack')
    await js("ST.s.hp = SD.stats(ST.s).hp; stFight('cupcrab', 'd2')"); ok('Weak spot' in await txt('[data-a=wall]') and await pg.locator('.st-mv.weak').count() == 1, t + 'a Cupcrab shows its weak spot'); await shot('crab'); await click('#stItems'); await click('[data-use=pop]'); ok(await js('ST.b.en') == 3, t + 'fizzy pop gives energy'); await click('[data-a=wall]'); await shot('crab_timer'); await stack('win'); await click('#resetBtn'); ok('Weak spot' in await txt('.st-chips'), t + 'and it hurts more'); await click('#stNext')
    if await js("ST.page") == 'fight': ok(await fight() == 'win', t + 'the first Cupcrab is beaten')
    await click('#stKeep')
    for i in (1, 3, 4): await js("i => { ST.s.hp = SD.stats(ST.s).hp; stFight('cupcrab', 'd' + i); }", i); ok(await fight() == 'win', t + f'Cupcrab {i} beaten'); await click('#stKeep')
    await place(1070, 840); ok(await js('ST.s.qs.dunes') == 2, t + 'four beaten: back to Eddie'); ok(await pg.is_hidden('#stAct'), t + 'the Sun Cups are not there yet'); await place(430, 1560); await click('#stAct'); await talk(); ok(await js("ST.s.qs.dunes === 3 && ST.s.on.head === 'hat'") and '0 of 3' in await txt('#stQ'), t + 'quest: ' + await txt('#stQ'))
    await js('stWorld(9e6)'); await place(602, 570); await click('#stAct'); ok('without 3 Sun Cups' in await txt('#stTalk'), t + 'the Cuphinx wants Sun Cups first'); await talk()
    for (i, x, y) in ((1, 1070, 835), (2, 110, 895), (3, 610, 895)):
        await place(x, y); ok('Take' in await txt('#stAct'), t + f'Sun Cup {i}'); await click('#stAct'); await pg.wait_for_timeout(50)
        if i == 1: await shot('suncup')
        await talk()
    ok(await js('ST.s.qs.dunes') == 4 and 'Cuphinx' in await txt('#stQ'), t + 'quest: ' + await txt('#stQ'))
    await place(1085, 1055); await click('#stAct'); ok('6-6' in await txt('#stTalk'), t + 'a new cup trial'); await click('#stTalk [data-k="0"]'); await place(560, 1660); ok('Rest' in await txt('#stAct'), t + 'the well'); await click('#stAct'); ok(await js("ST.s.hp === SD.stats(ST.s).hp && WORLD.test.mons().length === LAND.mons.length"), t + 'heals, and the monsters return'); await js('stWorld(9e6)')
    v = await js("(() => { WORLD.test.move(1010, 1180); return LAND.slow(1010, 1180); })()"); ok(v, t + 'quicksand is slow')
    await place(600, 578); await click('#stAct'); ok('Cuphinx' in await txt('#story h1'), t + 'the Cuphinx'); await shot('sphinx_vs'); await click('#stGo'); ok(await pg.locator('.st-rd').count() == 1 and await pg.locator('.st-mv.weak').count() == 0, t + 'asks a riddle: ' + await txt('.st-rd')); await shot('riddle'); a = await js("SD.weakOf(ST.b)"); await click(f'[data-a={a}]'); await stack('win'); await click('#resetBtn'); ok('Right answer' in await txt('.st-chips'), t + 'the right answer counts'); await shot('answer'); q0 = await js('ST.b.rd'); await click('#stNext'); ok(await js('ST.b.rd') != q0, t + 'and then a new riddle')
    r = await fight(); ok(r == 'win' and 'Riddle Crown' in await txt('#story'), t + 'beaten, and drops her crown'); await click('#stWear'); ok(await js("ST.s.qs.dunes === 5 && ST.s.won.cuphinx === 1 && !LAND.blocked(602, 505, ST.s)"), t + 'the pass is open')
    await js("ST.s.hp = 1; stFight('mummug', 'd11')"); ok('Weak spot' in await txt('[data-a=tower]'), t + 'a Mummug'); await shot('mummug'); await click('[data-a=jab]'); await stack('lose'); await click('#resetBtn'); await click('#stNext'); ok('at the well' in await txt('#story'), t + 'losing here: awake at the well'); await shot('lose_well'); await click('#stGo'); ok(await js("LAND.id === 'dunes' && !LAND.blocked(ST.s.x, ST.s.y, ST.s) && ST.s.y > 1600"), t + 'still in the dunes')
    await js("ST.s.hp = SD.stats(ST.s).hp; stWorld(9e6)"); await place(600, 262); await pg.wait_for_timeout(300); await shot('pete_place'); await click('#stAct'); ok('Pyramid Pete' in await txt('#story h1'), t + 'Pyramid Pete'); await shot('pete_vs'); await click('#stGo'); await shot('pete'); await click('[data-a=jab]'); ok(await js("!!$('scBody') && curFoe().hud[0].startsWith('PETE')"), t + 'stacks his own cups while you race'); await shot('pete_timer'); await stack('win'); await click('#resetBtn'); await click('#stNext')
    r = await fight(); ok(r == 'win', t + 'Pyramid Pete beaten'); await click('#stWear'); ok('Pyramid Dunes is safe' in await txt('#story') and 'Frost Peaks' in await txt('#story') and 'Go to Frost Peaks' in await txt('#stNew'), t + 'the second piece, and the road to the third land'); await shot('land2'); await click('#stGo'); ok('Frost Peaks is open' in await txt('#stQ') and await js("questGoal().id === 'gfrost'"), t + 'the arrow points to the next gate'); await js("stMenu('map')"); ok('Piece 2 of 7' in await pg.text_content('.st-map') or 'You are here' in await pg.text_content('.st-map'), t + 'the map'); await shot('map2')
    await click('[data-t=skills]'); await js("ST.s.pts = 9; for (const k of ['quick','quick','double','start']) ST.s.sk[k] = (ST.s.sk[k] || 0) + 1; stMenu('skills')"); await shot('skills2'); ok(await js("SD.newFight(ST.s, 'slosh').en") >= 2, t + 'Head Start gives energy'); await js("stMenu('map')")
    await pg.click('.st-map [data-go=meadow]'); await pg.wait_for_timeout(150); ok(await js("LAND.id === 'meadow' && ST.s.land === 'meadow' && ST.s.qs.dunes === 6") and await pg.is_hidden('#stTalk'), t + 'the map goes back to the meadow'); ok('Sippy Meadow is safe' in await txt('#stQ'), t + 'which is still safe'); await click('#stMn'); await click('[data-t=map]'); await pg.click('.st-map [data-go=dunes]'); await pg.wait_for_timeout(150); ok(await js("LAND.id === 'dunes'") and await pg.is_hidden('#stTalk'), t + 'tapping a land on the map goes there')
    # ---- the third land, from a game that finished the second one
    await js("storyClose()"); await js("""() => { const a = stAll(), s = a[ACTIVE]; s.land = 'meadow'; s.x = 600; s.y = 1690; s.v = 2; s.n++; LS.set('stk_story', a); }"""); await js('storyOpen()'); await pg.wait_for_function("ST.page === 'world'"); ok('new land' in await txt('#stTalk') and 'Frost Peaks' in await txt('#stTalk'), t + 'told about the new land, also in the meadow'); await click('#stTalk [data-k="0"]')
    s0 = await js('JSON.stringify([ST.s.lv, ST.s.gold, ST.s.own, ST.s.open, ST.s.won])'); await js("stTravel('dunes')"); await js('stWorld(9e6)'); await place(1100, 262); ok(await txt('#stAct') == '🚪 Go', t + 'the gate to the Peaks is open'); await click('#stAct')
    ok(await js("ST.s.land === 'frost' && LAND.id === 'frost' && ST.s.v === 3 && ST.s.qs.frost === 0") and 'Tess' in await txt('#stTalk') and await js('JSON.stringify([ST.s.lv, ST.s.gold, ST.s.own, ST.s.open, ST.s.won])') == s0, t + 'in Frost Peaks with everything kept, Tess says hello'); await pg.wait_for_function('WORLD.test.ready()'); await pg.wait_for_timeout(200); await shot('frost'); await talk(); ok('Tess' in await txt('#stQ'), t + 'quest: ' + await txt('#stQ'))
    await js("stWorld(9e6)"); await place(1080, 1100); await click('#stAct'); ok('Turbo Tess knows' in await txt('#stTalk'), t + 'a cold beacon'); await talk()
    await place(830, 1572); await click('#stAct'); await talk(); ok(await js('ST.s.qs.frost') == 1 and '0 of 4' in await txt('#stQ'), t + 'quest: ' + await txt('#stQ'))
    await place(480, 1615); ok('Shop' in await txt('#stAct'), t + 'Cam has a shop'); await shot('frost_village'); await click('#stAct'); ok('Cocoa' in await txt('.st-head') and await pg.locator('[data-b=clay]').count() == 0 and await pg.locator('[data-b=mitts]').count() == 1, t + 'with warm things'); await js('ST.s.gold = 900'); await js('stShop()'); await click('[data-b=cocoa]'); await click('[data-b=boots]'); await shot('cam'); ok(await js("ST.s.bag.cocoa === 1 && ST.s.own.boots === 1 && ST.s.gold === 475"), t + 'cocoa and boots bought'); await click('#stBack')
    # ice: sliding on, unless you wear the boots
    async def slide():
        await js("stWorld(9e6)"); await place(800, 1275); await pg.keyboard.down('ArrowRight'); await pg.wait_for_timeout(700); x = await js('ST.s.x'); await pg.keyboard.up('ArrowRight'); await pg.wait_for_timeout(500); return await js('ST.s.x') - x
    await js("delete ST.s.on.feet"); a = await slide(); await shot('ice'); await js("ST.s.on.feet = 'boots'"); c = await slide(); ok(a > 18 and c < 15 and a > c + 10, t + f'ice is slippery ({a}), Grip Boots hold ({c})')
    await js("ST.s.hp = 20; stFight('icicup', 'e2')"); ok('Weak spot' in await txt('[data-a=slam]') and await pg.locator('.st-mv.weak').count() == 1, t + 'an Icicup shows its weak spot'); await shot('icicup'); await click('#stItems'); ok(await pg.locator('[data-use=cocoa]').count() == 1, t + 'cocoa in the bag'); await shot('cocoa'); await click('[data-use=cocoa]'); ok(await js('ST.s.hp > SD.stats(ST.s).hp * .8 && !ST.s.bag.cocoa'), t + 'and it heals a lot'); ok(await fight() == 'win', t + 'the first Icicup is beaten'); await click('#stKeep')
    for i in (1, 3, 4): await js("i => { ST.s.hp = SD.stats(ST.s).hp; stFight('icicup', 'e' + i); }", i); ok(await fight() == 'win', t + f'Icicup {i} beaten'); await click('#stKeep')
    ok(await js('ST.s.qs.frost') == 2, t + 'four beaten: back to Tess'); await place(830, 1572); await click('#stAct'); await talk(); ok(await js("ST.s.qs.frost === 3 && ST.s.on.head === 'goggles'") and '0 of 3' in await txt('#stQ'), t + 'quest: ' + await txt('#stQ'))
    await js('stWorld(9e6)'); await place(338, 575); await click('#stAct'); ok('beacons first' in await txt('#stTalk'), t + 'the bridge waits for the beacons'); await shot('snoring'); await talk()
    pts = await js('ST.s.pts'); n = await js('TIMES.length')
    for (i, x, y) in ((1, 1080, 1100), (2, 110, 1090), (3, 690, 640)):
        await js('stWorld(9e6)'); await place(x, y); ok('Light' in await txt('#stAct'), t + f'beacon {i}'); await click('#stAct')
        if i == 1: await shot('beacon'); await pg.click('#stTalk .go'); await stack('lose'); ok('So close' in await txt('#status'), t + 'too slow: ' + await txt('#status')); await shot('beacon_timer'); await click('#resetBtn'); ok('Only smoke' in await txt('#stTalk') and await js('firesLit()') == 0, t + 'only smoke')
        await pg.click('#stTalk .go'); await stack('win'); await pg.click('#resetBtn'); await pg.wait_for_timeout(100); ok(await js('firesLit()') == i, t + 'lit: ' + await txt('#stTalk')); await pg.wait_for_timeout(200)
        if i == 1: await shot('beacon_lit')
        await talk()
    ok(await js('ST.s.qs.frost') == 4 and 'Mugmoth' in await txt('#stQ') and await js('ST.s.pts') == pts and await js('TIMES.length') == n + 4, t + 'quest: ' + await txt('#stQ'))
    await js('ST.s.hp = 5'); await place(690, 1715); ok('Rest' in await txt('#stAct'), t + 'the campfire'); await click('#stAct'); ok(await js("ST.s.hp === SD.stats(ST.s).hp && WORLD.test.mons().length === LAND.mons.length"), t + 'heals, and the monsters return'); await js('stWorld(9e6)')
    await place(338, 575); await pg.wait_for_timeout(200); await shot('mugmoth_place'); await click('#stAct'); ok('Mugmoth' in await txt('#story h1'), t + 'the Mugmoth'); await shot('mugmoth_vs'); await click('#stGo'); ok('Cracks the ice' in await txt('[data-a=slam]') and 'Frozen' in await txt('.st-box.foe'), t + 'is frozen'); await shot('mugmoth'); await click('[data-a=jab]'); await shot('mugmoth_timer'); await stack('win'); await click('#resetBtn'); ok('Frozen ×½' in await txt('.st-chips'), t + 'other attacks do half'); await click('#stNext')
    for i in (1, 2): await click('[data-a=slam]'); await stack('win'); await click('#resetBtn'); ok('Crack!' in await txt('.st-chips'), t + 'Power Slam cracks it'); await shot('crack'); e = await js("ST.b.hp > 0 && ST.b.sh"); await click('#stNext')
    r = await fight(); ok(r == 'win' and 'Mugmoth Helmet' in await txt('#story'), t + 'beaten, and drops its helmet'); await click('#stWear'); ok(await js("ST.s.qs.frost === 5 && ST.s.won.mugmoth === 1 && !LAND.blocked(338, 505, ST.s)"), t + 'the bridge is open')
    await js("ST.s.hp = 1; stFight('yettle', 'e11')"); ok('Weak spot' in await txt('[data-a=jab]'), t + 'a Yettle'); await shot('yettle'); await click('[data-a=slam]'); await stack('lose'); await click('#resetBtn'); await click('#stNext'); ok('at the campfire' in await txt('#story'), t + 'losing here: awake at the campfire'); await shot('lose_fire'); await click('#stGo'); ok(await js("LAND.id === 'frost' && !LAND.blocked(ST.s.x, ST.s.y, ST.s) && ST.s.y > 1600"), t + 'still in the Peaks')
    await js("ST.s.hp = SD.stats(ST.s).hp; stWorld(9e6)"); await place(600, 262); await pg.wait_for_timeout(300); await shot('skye_place'); await click('#stAct'); ok('Speedy Skye' in await txt('#story h1'), t + 'Speedy Skye'); await shot('skye_vs'); await click('#stGo'); await shot('skye'); ok('out of breath' not in await txt('.st-panel'), t + 'fresh at the start'); m0 = await js("ST.b.r = .5, foeMs('363').ms"); await click('[data-a=slam]'); ok(await js("!!$('scBody') && curFoe().hud[0].startsWith('SKYE')"), t + 'stacks her own cups while you race'); await stack('win'); await click('#resetBtn'); await click('#stNext')
    await js("ST.b.turn = 3; stTurn()"); ok('out of breath' in await txt('.st-panel') and await js("ST.b.r = .5, foeMs('363').ms") > m0 * 1.25, t + 'out of breath on the third turn'); await shot('puffed')
    r = await fight(); ok(r == 'win', t + 'Speedy Skye beaten'); await click('#stWear'); ok('Frost Peaks is safe' in await txt('#story') and 'Ember Canyon' in await txt('#story') and await pg.locator('#stNew').count() == 0, t + 'the third piece, and no road that is not there'); await shot('land3'); await click('#stMap'); ok('Four' not in await txt('.st-body') and 'four lands are still being built' in await txt('.st-body'), t + 'the map: ' + (await txt('.st-body'))[-90:]); await shot('map3')
    await click('[data-t=skills]'); await js("ST.s.pts = 9; for (const k of ['grip','wind','breath']) ST.s.sk[k] = Math.max(2, ST.s.sk[k] || 0); ST.s.sk.wind = 1; stMenu('skills')"); h0 = await js('SD.stats(ST.s).hp'); await click('[data-k=heart]'); await click('#skGo'); ok(await js('SD.stats(ST.s).hp') == h0 + 12, t + 'Big Heart gives health'); await shot('skills3'); await js("stMenu('bag')"); await shot('bag3')
    await js('stWorld(9e6)'); await place(100, 262); ok('Look' in await txt('#stAct'), t + 'the gate to the Canyon'); await click('#stAct'); ok('still being built' in await txt('#stTalk'), t + 'says it is still being built'); await shot('canyon'); await talk()
    await js("stTravel('dunes')"); ok(await js("LAND.id === 'dunes' && ST.s.x === 1050 && ST.s.y === 255") and 'Pyramid Dunes is safe' in await txt('#stQ'), t + 'and back to the dunes'); await js("stTravel('frost')"); ok(await pg.is_hidden('#stTalk'), t + 'no second welcome'); await place(500, 262)
    await js('storyClose()'); await pg.wait_for_timeout(300); await js('storyOpen()'); await pg.wait_for_function("ST.page === 'world'"); ok(await js("LAND.id === 'frost' && ST.s.x === 500") and await pg.is_hidden('#stTalk'), t + 'the story opens where it was left')
    # a phone with the app from before the Peaks saves over it on the server: this phone keeps its game
    await js('storyClose()'); await pg.wait_for_timeout(300); await js("(async () => { const o = JSON.parse(JSON.stringify(stAll()[ACTIVE])); o.land = 'meadow'; delete o.qs.frost; o.v = 2; o.n += 500; delete o.own.boots; await api('story', { d: o }); })()"); await js('storyOpen()'); await pg.wait_for_function("ST.page === 'world'"); ok(await js("LAND.id === 'frost' && ST.s.own.boots === 1 && ST.s.qs.frost === 6"), t + 'an older app can’t undo it'); await pg.wait_for_timeout(1900); ok(await js("(async () => { const d = (await api('story')).d; return d.v === 3 && d.land === 'frost'; })()"), t + 'and the server has the right one again')
    # start again keeps the times
    n = await js('TIMES.length'); await click('#stMn'); await click('#opNew'); await click('#itY'); await click('#stGo'); await click('[data-d="1"]'); ok(await js("ST.s.lv === 1 && ST.s.diff === 1 && ST.s.n > 5") and await js('TIMES.length') == n, t + 'starting again: new hero, times kept')
    await talk(); await js('storyClose()'); await pg.reload(); await pg.wait_for_timeout(500); ok('carry on' in (await js("(playSheet(), $('pStory').innerText)")), t + 'the Play sheet says to carry on')
    ok(not errs, t + 'no page errors ' + str(errs)); await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        for w, h in [(390, 844), (375, 667), (1280, 800)]:
            if os.environ.get('ONLY') and os.environ['ONLY'] != f'{w}x{h}': continue
            try: await run(b, w, h)
            except Exception as e: ok(False, f'{w}x{h}: stopped: ' + str(e)[:400])
        await b.close()
    print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED:\n' + '\n'.join(fails))); sys.exit(1 if fails else 0)
asyncio.run(main())
