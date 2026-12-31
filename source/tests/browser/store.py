# Gold, the Store and deleting a saved time (fresh tests/devserver.mjs).
import asyncio, sys, os
from playwright.async_api import async_playwright
import no_news
sys.path.insert(0, os.path.dirname(__file__))
import games
from games import ok, phone, fails
games.U = U = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8787/'
async def run(b, w, h):
    A = await phone(b, w, h); t, js, txt, click = A.t, A.js, A.txt, A.click
    shot = lambda n: A.pg.screenshot(path=f'{games.OUT}/store_{n}_{w}.png')
    wait = A.pg.wait_for_timeout
    # guest: sees the Store, is told to make a player
    await click('#raceBtn'); await click('#pStore'); ok('Make a player to earn gold' in await txt('#sheetBox') and await A.pg.locator('.good').count() == await js("SHOP.length"), t + 'guest sees the Store'); await click('[data-buy="acc_party"]'); ok(await A.pg.is_visible('#itNew') and not await A.pg.locator('#itBuy').count(), t + 'guest cannot buy'); await js("closeSheet()")
    # a guest's time is deleted from this phone
    await A.quick(9000); await js("go('times')"); await wait(100); await click('#tlist .x'); ok('gone for good' in await txt('#sheetBox'), t + 'guest is asked first'); await click('#shYes'); ok('No 3-3-3 times yet' in await txt('#tlist') and await js("DELS.length") == 0, t + 'guest time deleted'); await js("go('timer')")
    await A.player('Emma')
    # play a little, then rich enough by winning with many first wins (server gold)
    await A.quick(9000); await A.quick(8800); await A.sync(); g = await js("goldNow()"); ok(g > 0, t + f'gold earned by playing: {g}')
    # ---- delete a saved time ----
    await A.quick(3100); p = await A.st(); ok(p['st']['best']['333'] == 3100, t + 'a mistake is on the board'); xp1 = p['xp']; lost = [a for a in p['ach'] if a.startswith('s333')]
    await js("popQueue.length = 0; go('times')"); await wait(400); ok('Saved one by mistake' in await txt('#thint'), t + 'the list says how'); await shot('times')
    await A.pg.locator('#tlist .row', has_text='3.100').locator('.x').click(); await wait(100); ok('comes off the leaderboard' in await txt('#sheetBox'), t + 'says what happens'); await shot('delete'); await click('#shNo'); ok('3.100' in await txt('#tlist'), t + 'Keep keeps it')
    await A.pg.locator('#tlist .row', has_text='3.100').locator('.x').click(); await click('#shYes'); await wait(700)
    p = await js("(async () => (await api('me')).player)()"); ok('3.100' not in await txt('#tlist') and p['st']['best']['333'] == 8800 and p['xp'] < xp1 and await js("DELS.length") == 0, t + 'gone here and on the server'); ok(lost and not any(a in p['ach'] for a in lost), t + f'its trophies go too {lost}')
    await js("boardRange = 'week'; boardScope = 'all'; boardBy = 'time'; go('board')"); await wait(400); ok('8.800' in await txt('#blist .me') , t + 'the board shows the real best')
    # offline: it waits, then goes
    await js("go('timer')"); await A.quick(4000); await A.sync(); await A.pg.context.set_offline(True); await js("go('times')"); await wait(200); await A.pg.locator('#tlist .row', has_text='4.000').locator('.x').click(); await click('#shYes'); ok('when you’re online' in await txt('#toast') and await js("DELS.length") == 1, t + 'offline: it waits')
    await A.pg.context.set_offline(False); await A.sync(); await wait(500); await A.sync(); p = await A.st(); ok(p['st']['best']['333'] == 8800 and await js("DELS.length") == 0, t + 'sent when back online')
    # an old time that is only on the server (this phone lost its list) can be deleted too
    await js("TIMES = []; saveTimes(); go('times')"); await wait(600); ok('8.800' in await txt('#tlist') and '9.000' in await txt('#tlist'), t + 'times from the server are listed'); await A.pg.locator('#tlist .row', has_text='8.800').locator('.x').click(); await click('#shYes'); await wait(700); p = await A.st(); ok(p['st']['best']['333'] == 9000 and '8.800' not in await txt('#tlist'), t + 'and deleted')
    # the bin right after a run
    await js("go('timer')"); await A.race(7000); await click('#delBtn'); await wait(300); ok(await js("T.state") == 'idle' and not await js("mine().some(r => r.ms === 7000)"), t + 'bin after a run')
    # a loss in a cup: deleting it from the list does not give the race back
    await js("S.fmt = '333'; startGame('cup', 'bronze')"); await A.quick(); gid = await js("S.mode.g.id"); await js("go('times')"); await wait(200); await click('#tlist .x'); ok('keeps its result' in await txt('#sheetBox'), t + 'a cup race says the result stays'); await click('#shYes'); await wait(700); await A.sync(); p = await A.st(); ok(p['st']['game']['id'] == gid and p['st']['game']['w'] == 1 and await js("S.mode.g.w") == 1, t + 'the cup goes on, here and on the server'); await js("setMode(null)")
    # ---- Store ----
    await js("go('timer')")
    while await js("goldNow()") < 130: await js("(() => { S.bot = [1,2,3,15,4,5][(window.zz = (window.zz || 0) + 1) % 6]; setMode(null); })()"); await A.quick(4500); await A.sync()
    await js("popQueue.length = 0; go('timer')"); await click('#raceBtn'); ok('to spend' in await txt('#pStore'), t + await txt('#pStore')); await click('#pStore'); await shot('store'); await js("sheetBox.scrollTop = 700"); await wait(80); await shot('store2'); await js("sheetBox.scrollTop = 1e5"); await wait(80); await shot('store3')
    await click('[data-buy="sh_lion"]'); ok('more to go' in await txt('#sheetBox') and await A.pg.is_disabled('#itBuy'), t + 'too dear: says how much is missing'); await shot('item_dear'); await click('#itBack')
    g = await js("goldNow()"); await click('[data-buy="acc_catears"]'); await shot('item'); await click('#itBuy'); await wait(400); ok('It’s yours' in await txt('#sheetBox') and await js("goldNow()") == g - 60, t + 'bought cat ears'); await click('#itUse'); await wait(400); ok(await js("activeP().avatar.acc") == 'catears', t + 'worn'); await js("go('timer')"); await wait(60); await shot('worn')
    await js("storeSheet()"); await wait(60); ok('Yours' in await txt('[data-buy="acc_catears"]'), t + 'shown as yours'); await click('[data-buy="bot_22"]'); await click('#itBuy'); await wait(400); await click('#itUse'); ok('Penny Saver' in await txt('#raceBtn'), t + 'race the new bot'); await A.race(); ok('You beat Penny Saver' in await txt('#status'), t + await txt('#status')); await click('#resetBtn'); p = await A.st(); ok(p['st']['bots'].get('22') == 1, t + 'server counts it')
    # locked things point to the Store
    await js("botSheet()"); ok('In the Store for 120' in await txt('[data-bot="23"]') and 'XP' in await txt('[data-bot="23"]'), t + 'bot list: ' + await txt('[data-bot="23"]')); await shot('bots'); await click('[data-bot="23"]'); ok('Captain Cupbeard' in await txt('#sheetBox') and await A.pg.is_visible('#itBack'), t + 'opens the item'); await click('#itBack'); ok('Pick an opponent' in await txt('#sheetBox'), t + 'back to the list')
    await js("cupSheet()"); await click('[data-cup="treasure"]'); ok('Treasure Cup' in await txt('#sheetBox') and await A.pg.locator('#itBuy').count() == 1, t + 'cup points to the Store'); await js("gearSheet()"); await shot('gear'); await click('.gr[data-v="dragon"]'); ok('Dragon cups' in await txt('#sheetBox'), t + 'gear points to the Store')
    await js("editPlayer(activeP())"); await js("document.querySelector('.opt[data-v=\"&quot;wizard&quot;\"]') || 0"); await A.pg.locator('.opt', has_text='Wizard hat').click(); ok('in the Store for 150 gold' in await txt('#toast'), t + 'editor says where'); await js("closeSheet()")
    # everything owned: shelf, all looks
    await js("(() => { const me = meCache(ACTIVE); me.st.own = Object.fromEntries(SHOP.map(x => [x.id, 1])); setMe(me); storeSheet(); })()"); await wait(80); await shot('all_owned'); await js("closeSheet(); $('trophies').innerHTML = shelfCard(myStats().st); document.querySelectorAll('.screen').forEach(x => x.classList.toggle('on', x.id === 'scr-trophies'))"); await wait(60); ok(await A.pg.locator('.shelfrow svg').count() == 5, t + 'shelf'); await shot('shelf')
    ok(not A.pg.errs, t + f'no page errors {A.pg.errs}'); await A.pg.context.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
        for s in ([tuple(map(int, os.environ['ONLY'].split('x')))] if os.environ.get('ONLY') else [(390, 844), (320, 568), (844, 390), (1280, 800)]): await run(b, *s)
        await b.close()
    print('FAILS:', fails); sys.exit(1 if fails else 0)
asyncio.run(main())
