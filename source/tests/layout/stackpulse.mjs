// Layout check of every StackPulse screen and pop-up, at 6 sizes, with and without a notch.
//   node stackpulse.mjs [normal|hard|empty|welcome] [picture folder]     (dev server on U, default http://127.0.0.1:8787/)
import { createRequire } from 'node:module'; import { tour, SIZES } from './layout-check.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const MODE = process.argv[2] || 'normal', out = process.argv[3], U = process.env.U || 'http://127.0.0.1:8787/';
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const HARD = MODE === 'hard', EMPTY = MODE === 'empty', NAME = HARD ? 'Wwwwwwwwwwwwwwww' : 'Emma';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

const FMTS = ['333', '363', '66', '1101', 'cyc', 'free'];
/* saved times + a player, put on the phone before the app starts */
function seed({ HARD, NAME, FMTS }) {
  const id = 'a'.repeat(32), key = id + '.' + 'b'.repeat(64), now = Date.now(), times = [];
  FMTS.forEach((f, k) => { for (let i = 0; i < (HARD ? 40 : 7); i++) times.push({ id: f + 'x' + i, f, ms: HARD ? 599999 - i * 7 : 5200 + k * 900 - i * 113, at: now - (60 - i) * 3600e3, pen: i % 5 === 2 ? 2000 : 0, dnf: i % 6 === 4, fast: HARD && i % 4 === 0, p: id, up: 1 }); });
  const look = { body: 'girl', skin: 2, hairStyle: 'long', hairColor: 3, eyes: 1, glasses: 'none', height: 'average', top: 'tee', topColor: 2, bottom: 'jeans', pants: 1, acc: 'none', accColor: 1, freckles: false, num: 7 };
  const p2 = 'c'.repeat(32);
  if (!localStorage.getItem('stk_welcome')) {
    localStorage.setItem('stk_welcome', '1'); localStorage.setItem('stk_times', JSON.stringify(times)); localStorage.setItem('stk_active', JSON.stringify(id));
    localStorage.setItem('stk_players', JSON.stringify([{ key, id, name: NAME, avatar: look, backedUp: 0 }, { key: p2 + '.' + 'd'.repeat(64), id: p2, name: HARD ? 'Mmmmmmmmmmmmmmmm' : 'Liam', avatar: look, backedUp: 1 }]));
  }
}
const pageErrors = [];
async function open({ ua, hash = '', noSeed } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, userAgent: ua, serviceWorkers: 'block' }), page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('stackpulse_lastbuild', 'off'));   // the what's new card has its own test
  if (!noSeed) { if (EMPTY) await page.addInitScript(() => localStorage.setItem('stk_welcome', '1')); else await page.addInitScript(seed, { HARD, NAME, FMTS }); }
  if (!EMPTY && !noSeed) await page.route('**/api/**', async r => {
    const u = new URL(r.request().url()), look = await page.evaluate(() => PLAYERS[0].avatar), j = b => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    const nm = i => HARD ? 'Wwwwwwwwwwwwwww' + i % 10 : ['Ben', 'Olivia', 'Emma', 'Noah', 'Ava'][i % 5];
    if (u.pathname.endsWith('/health')) return j({ build: u.searchParams.get('b') || 'x', label: '9.99' });
    if (u.pathname.endsWith('/me')) return j({ player: { gold: HARD ? 1234567 : 130, id: 'a'.repeat(32), name: NAME, avatar: look, xp: HARD ? 1234567 : 460, level: HARD ? 154 : 2, into: HARD ? 15499 : 260, need: HARD ? 15500 : 300, st: { runs: HARD ? 123456 : 42, streak: HARD ? 1234 : 3, bestStreak: 3, days: 4, pbs: 2, own: HARD ? await page.evaluate(() => Object.fromEntries(SHOP.map(x => [x.id, 1]))) : { sh_fox: 1, acc_party: 1 } }, ach: HARD ? await page.evaluate(() => Object.fromEntries(ACH.map(a => [a.id, Date.now()]))) : { first_run: Date.now(), runs_10: Date.now() } } });
    if (u.searchParams.has('by') && u.searchParams.get('by') !== 'surv') return j({ rows: Array.from({ length: HARD ? 50 : 5 }, (_, i) => ({ rank: i + 1, me: i === 2, code: 'ABCDE' + i % 10, name: nm(i), avatar: look, level: HARD ? 154 : i + 1, n: HARD ? 1234567 - i : 9 - i })), mine: null, players: HARD ? 101 : 5 });
    if (u.pathname.endsWith('/friends/one')) { const x = i => ({ name: nm(i), avatar: look, level: HARD ? 154 : 3 + i, streak: HARD ? 1234 : i, runs: HARD ? 123456 : 42 + i, week: HARD ? 12345 : 7, trophies: HARD ? 43 : 9 - i, bots: HARD ? 14 : i, best: HARD ? { '333': 599999, '363': 599999, '66': 599998, '1101': 599999, cyc: 599999 } : { '333': 4000 + i, cyc: 18000 }, latest: ['scyc_12', 'pb_25', 'all3'] }); return j({ me: x(0), them: x(1) }); }
    if (u.pathname.endsWith('/board')) return j({ rows: Array.from({ length: HARD ? 50 : 5 }, (_, i) => ({ rank: i + 1, me: !HARD && i === 2, name: nm(i), avatar: look, level: HARD ? 154 : i + 1, ms: HARD ? 590000 + i * 7 : 1890 + i * 321 })), mine: { rank: HARD ? 12345 : 3, ms: HARD ? 599999 : 2532 }, players: HARD ? 12345 : 5 });
    if (u.searchParams.get('by') === 'surv') return j({ rows: Array.from({ length: HARD ? 50 : 5 }, (_, i) => ({ rank: i + 1, me: !HARD && i === 2, name: nm(i), avatar: look, level: HARD ? 154 : i + 1, n: HARD ? 1234 - i : 9 - i })), mine: { rank: HARD ? 12345 : 3, n: 7 }, players: HARD ? 12345 : 5 });
    if (u.pathname.includes('/chals')) return j({ waiting: Array.from({ length: HARD ? 3 : 1 }, (_, i) => ({ id: 'ab' + i, f: '1101', ms: HARD ? 599999 : 4321, left: 3 - i, name: nm(i), avatar: look, gear: { cups: 'galaxy', table: 'wood' } })), sent: [0, 1, 2].map(i => ({ f: 'cyc', ms: HARD ? 599999 : 9876, name: nm(i), res: i })) });
    if (u.pathname.includes('/friends')) return j({ code: 'WMQWMW', everyone: true, friends: Array.from({ length: HARD ? 12 : 2 }, (_, i) => ({ name: nm(i), avatar: look, level: HARD ? 154 : 3, code: 'ABCDE' + i % 10, sees: i !== 1 })), asks: Array.from({ length: HARD ? 3 : 1 }, (_, i) => ({ name: nm(i + 2), avatar: look, code: 'BCDEF' + i })), sent: [{ name: nm(4), code: 'CDEFG2' }] });
    return j({ player: null });
  });
  page.on('pageerror', e => pageErrors.push(String(e)));
  await page.goto(U + hash); await page.waitForTimeout(700); return page;
}
/* back to a known place from anywhere, then the screen */
const base = (s, f = '333') => p => p.evaluate(async ([s, f]) => { if (ST.on) storyClose(); localStorage.removeItem('stk_story'); if (welcomeOn) closeWelcome(); closeSheet(); clearTimeout(toast._t); document.getElementById('toast').style.display = 'none'; document.getElementById('upd').classList.remove('on'); swWaiting = null; const pop = document.getElementById('pop'); pop.classList.remove('on'); pop.innerHTML = ''; down.L.clear(); down.R.clear(); cancelAnimationFrame(T.raf); T.state = 'idle'; padsChanged(); S.fmt = f; boardF = f; timesFmt = f; boardScope = 'all'; boardBy = 'time'; boardRange = 'week'; S.bot = 0; S.mode = null; reset(); go(s); renderWho(); await new Promise(r => setTimeout(r, 350)); }, [s, f]);
const M = m => `setMode(${m}); setState('idle');`, HOLD = "setState('ready'); padL.classList.add('down'); padR.classList.add('down');";
const won = (f, m, more = '') => on('timer', `${M(m)} (() => { const keep = TIMES.slice(); start(); const m = T.race.ms - 20; T.t0 = performance.now() - m; stop(T.t0 + m); ${more}; TIMES = keep; saveTimes(); clearTimeout(syncTimer); })()`, f);
const on = (s, code, f) => async p => { await base(s, f)(p); await p.evaluate(code); await p.waitForTimeout(350); };
/* a finished run without waiting for it (nothing is saved for later screens) */
const done = (ms, f, more = '') => on('timer', `(() => { const keep = TIMES.slice(); S.fmt = '${f}'; T.state = 'ready'; setState('ready'); start(); T.t0 = performance.now() - ${ms}; stop(T.t0 + ${ms}); ${more}; TIMES = keep; saveTimes(); clearTimeout(syncTimer); })()`, f);
const toastOn = m => `toast(${JSON.stringify(m)}); clearTimeout(toast._t)`;
const big = HARD ? 599999 : 4321;
/* the storyline: opened with a save (new, or one far along with everything), then the screen */
const FULL = "s.lv = 9; s.xp = 40; s.hp = 57; s.gold = 12345; s.pts = 3; SD.GEAR.forEach(g => { s.own[g.id] = 1; s.on[g.slot] = g.id; }); s.bag = { juice: 12, syrup: 12, pop: 12, cocoa: 12 }; s.sk = { quick: 3, heavy: 3, grip: 2, double: 1 }; s.kills = { slosh: 123, wobblet: 45 }; s.q = 4; s.won = { jaw: 1 };";
const story = (code, more = '') => async p => { await base('timer')(p); await p.evaluate(`(async () => { const s = SD.newSave(0, SD.matchPar({ 333: [${HARD ? 599999 : 9000}] })); ${HARD ? FULL : 's.q = 1;'} ${more}; const all = {}; all[ACTIVE] = s; LS.set('stk_story', all); await storyOpen(); ${code} })()`); await p.waitForTimeout(500); };
const fightDone = (ms, more = '') => story(`stFight('jaw', ''); stStack({ k: 'fight', a: SD.ATK[1] }, '363'); const keep = TIMES.slice(); start(); T.t0 = performance.now() - ${ms}; stop(T.t0 + ${ms}); TIMES = keep; saveTimes(); clearTimeout(syncTimer); ${more}`);
const at = (x, y) => `WORLD.test.move(${x}, ${y});`;
const storyScreens = [
  ['start', "stIntro()"], ['how hard', "stDiff()"], ['how hard bottom', "stDiff(); stEl.scrollTop = 1e5; (stEl.querySelector('.st-body') || stEl).scrollTop = 1e5"], ['meadow', ''], ['by Sam', at(480, 1575)], ['Sam talks', at(480, 1575) + 'stAct()'], ['at the boss', at(600, 262)], ['chest', at(1050, 1340) + 'stAct()'], ['trial sign', at(170, 1010) + 'stAct()'],
  ['before a boss', "stVs('wes')"], ['fight', "stFight('slosh', 'm1')"], ['boss fight', "stFight('wes', '')"], ['fight items', "stFight('wobblet', 'm6'); stItems()"],
  ['won', "stFight('slosh', 'm1'); stWin()"], ['won, level up and gear', "ST.s.xp = SD.xpNeed(ST.s.lv) - 1; ST.s.own = {}; stFight('jaw', ''); stWin()"], ['land saved', 'stLand()'], ['lost', "ST.s.lose = 1; stFight('jaw', ''); stLose()"],
  ...['hero', 'skills', 'bag', 'map', 'opt'].flatMap(m => [['menu ' + m, `stMenu('${m}')`], ['menu ' + m + ' bottom', `stMenu('${m}'); (stEl.querySelector('.st-body') || stEl).scrollTop = 1e5`]]), ['shop', 'stShop()'], ['shop bottom', "stShop(); (stEl.querySelector('.st-body') || stEl).scrollTop = 1e5"],
  ['hit', "stFight('jaw', ''); stHit(SD.ATK[1], " + (HARD ? 599999 : 8123) + ", 9000, { dmg: 123, crit: true, won: true, twice: true, heal: 12, hurt: 0 })"], ['too slow', "stFight('wes', ''); stHit(SD.ATK[2], 98765, 9000, { dmg: 7, won: false, hurt: 12, blocked: true, wind: true })"]
].map(([n, code]) => ({ name: 'Story ' + n, go: story(code) })).concat([
  /* Pyramid Dunes, and the road to it */
  ...[['road open', "stRoad()"], ['road open map', "stMenu('map')"], ['road open map bottom', "stMenu('map'); stEl.querySelector('.st-body').scrollTop = 1e5"], ['meadow saved', 'stLand()'], ['at the gate', at(1100, 262)]].map(([n, code]) => ({ name: 'Story ' + n, go: story(code, 's.won = { jaw: 1, wes: 1 }; s.q = 5') })),
  ...[['dunes', ''], ['Eddie talks', at(430, 1560) + 'stAct()'], ['Penny', 'stShop()'], ['Penny bottom', "stShop(); stEl.querySelector('.st-body').scrollTop = 1e5"], ['sun cup', at(1070, 835) + 'stAct()'], ['shut gate', at(1100, 262) + 'stAct()'], ['before the Cuphinx', "stVs('cuphinx')"], ['riddle', "stFight('cuphinx', ''); ST.b.rd = 1; stTurn()"], ['weak spot', "stFight('mummug', 'd7')"], ['before Pete', "stVs('pete')"], ['Pete', "stFight('pete', '')"], ['dunes saved', 'stLand()'], ['lost in the dunes', "stFight('pete', ''); stLose()"], ['dunes map', "stMenu('map')"], ['dunes items', "stFight('cupcrab', 'd1'); stItems()"],
    ['right answer', "stFight('cuphinx', ''); stHit(SD.ATK[3], " + (HARD ? 599999 : 8123) + ", 9000, { dmg: 123, crit: true, won: true, weak: true, twice: false, heal: 12, hurt: 0 })"]].map(([n, code]) => ({ name: 'Story ' + n, go: story(code, "s.won = { jaw: 1, wes: 1, cuphinx: 1 }; s.q = 5; s.land = 'dunes'; s.qs = { dunes: 3 }; s.v = 2; s.x = 430; s.y = 1600") })),
  /* Frost Peaks, and the road to it */
  ...[['road to frost', "stRoad()"], ['dunes saved, road on', 'stLand()'], ['dunes map, road on', "stMenu('map')"]].map(([n, code]) => ({ name: 'Story ' + n, go: story(code, "s.won = { jaw: 1, wes: 1, cuphinx: 1, pete: 1 }; s.q = 5; s.land = 'dunes'; s.qs = { dunes: 6 }; s.v = 2; s.x = 600; s.y = 262") })),
  ...[['frost', ''], ['Tess talks', at(830, 1572) + 'stAct()'], ['Cam', 'stShop()'], ['Cam bottom', "stShop(); stEl.querySelector('.st-body').scrollTop = 1e5"], ['by a beacon', at(1080, 1100)], ['beacon', at(1080, 1100) + 'stAct()'], ['bridge too early', at(338, 575) + 'stAct()'], ['shut canyon gate', at(100, 262) + 'stAct()'], ['before the Mugmoth', "stVs('mugmoth')"], ['frozen', "stFight('mugmoth', '')"], ['yettle', "stFight('yettle', 'e7')"], ['before Skye', "stVs('skye')"], ['out of breath', "stFight('skye', ''); ST.b.turn = 3; stTurn()"], ['frost saved', 'stLand()'], ['lost in the frost', "stFight('skye', ''); stLose()"], ['frost map', "stMenu('map')"], ['frost map bottom', "stMenu('map'); stEl.querySelector('.st-body').scrollTop = 1e5"], ['frost skills', "stMenu('skills')"], ['frost items', "stFight('icicup', 'e1'); stItems()"], ['frost items bottom', "stFight('icicup', 'e1'); stItems(); $('sheetBox').scrollTop = 1e5"],
    ['ice cracks', "stFight('mugmoth', ''); ST.b.sh = 1; stHit(SD.ATK[1], " + (HARD ? 599999 : 8123) + ", 9000, { dmg: 1234, crit: true, won: true, crack: true, froze: true, twice: false, heal: 0, hurt: 0 })"]].map(([n, code]) => ({ name: 'Story ' + n, go: story(code, "s.won = { jaw: 1, wes: 1, cuphinx: 1, pete: 1, mugmoth: 1 }; s.q = 5; s.land = 'frost'; s.qs = { dunes: 6, frost: 3 }; s.v = 3; s.x = 800; s.y = 1610") })),
  { name: 'Timer story Mugmoth', go: story("stFight('mugmoth', ''); stStack({ k: 'fight', a: SD.ATK[1] }, '363'); " + HOLD, "s.won = { wes: 1, pete: 1 }; s.land = 'frost'; s.qs = { dunes: 6, frost: 4 }") }, { name: 'Timer story beacon', go: story("stStack({ k: 'trial', id: 'b3', f: '66', ms: 12345, fire: true }, '66')", "s.won = { wes: 1, pete: 1 }; s.land = 'frost'; s.qs = { dunes: 6, frost: 3 }") },
  { name: 'Timer story Cupcrab', go: story("stFight('cupcrab', 'd1'); stStack({ k: 'fight', a: SD.ATK[2] }, '66')", "s.won = { wes: 1 }; s.land = 'dunes'; s.qs = { dunes: 1 }") }, { name: 'Timer story Cuphinx', go: story("stFight('cuphinx', ''); stStack({ k: 'fight', a: SD.ATK[1] }, '363'); " + HOLD, "s.won = { wes: 1 }; s.land = 'dunes'; s.qs = { dunes: 4 }") },
  { name: 'Timer story warm-up', go: story("stDiff(); stStack({ k: 'warm' }, '333')") }, { name: 'Timer story trial', go: story("stStack({ k: 'trial', id: 't1', f: '363', ms: 12345 }, '363')") },
  { name: 'Timer story fight', go: story("stFight('slosh', 'm1'); stStack({ k: 'fight', a: SD.ATK[0] }, '333')") }, { name: 'Timer story fight ready', go: story("stFight('wes', ''); stStack({ k: 'fight', a: SD.ATK[1] }, '363'); " + HOLD) },
  { name: 'Finished story hit', go: fightDone(7000) }, { name: 'Finished story too slow', go: fightDone(HARD ? 599999 : 98765) }, { name: 'Finished story DNF', go: fightDone(7000, "document.getElementById('dnfBtn').click()") }, { name: 'Finished story too fast', go: fightDone(500) }
]);
let screens = [
  ...FMTS.map(f => ({ name: 'Timer ' + f, go: base('timer', f) })),
  { name: 'Timer holding', go: on('timer', "setState('hold'); padL.classList.add('down'); padR.classList.add('down')", '1101') },
  { name: 'Timer ready', go: on('timer', "setState('ready'); padL.classList.add('down'); padR.classList.add('down')", '66') },
  { name: 'Timer running', go: on('timer', `T.state='ready'; start(); cancelAnimationFrame(T.raf); (window.showTime || (t => { time.textContent = t; }))('${HARD ? '9:59.99' : '4.32'}')`, '1101') },
  { name: 'Timer running, both pads', go: on('timer', `S.stop='pads'; T.state='ready'; start(); cancelAnimationFrame(T.raf); (window.showTime || (t => { time.textContent = t; }))('${HARD ? '9:59.99' : '4.32'}'); setTimeout(() => S.stop='tap', 100)`, '66') },
  ...['66', '1101', '333'].map(f => ({ name: 'Finished ' + f, go: done(big, f) })),
  { name: 'Finished new best', go: done(1500, '1101') },
  { name: 'Finished +2', go: done(big, '66', "document.getElementById('penBtn').click()") },
  { name: 'Finished DNF', go: done(big, '1101', "document.getElementById('dnfBtn').click()") },
  { name: 'Finished too fast', go: done(500, '66') },
  /* bot races: the longest name, locked and open lists, bar, win and loss */
  { name: 'Timer with a bot', go: on('timer', "S.bot = 3; paintRace()", '333') },
  { name: 'Timer ready with a bot', go: on('timer', "S.bot = 2; setState('ready'); padL.classList.add('down'); padR.classList.add('down')", '1101') },
  { name: 'Timer racing', go: on('timer', "S.bot = 2; T.state='ready'; start(); cancelAnimationFrame(T.raf); T.race.drop = 900; raceTick((T.race.ms - 900) / 2 + 100); showTime('12.34')", '66') },
  { name: 'Timer racing, bot done', go: on('timer', "S.bot = 1; T.state='ready'; start(); cancelAnimationFrame(T.raf); T.race.foe = foeBot(botById(12), T.race); $('raceFill').remove(); paintRace(); raceTick(T.race.ms + 5); showTime('42.34')", 'cyc') },
  { name: 'Finished race won', go: done(1500, '1101', "T.last.b = 12; T.last.id = 'laya1'; showLast()") },
  { name: 'Finished race lost', go: done(98765, 'cyc', "T.last.b = 12; T.last.id = 'laya1'; showLast()") },
  { name: 'Finished race DNF', go: done(9876, '66', "T.last.b = 12; document.getElementById('dnfBtn').click()") },
  { name: 'Finished race too fast', go: done(500, '66', "T.last.b = 14; showLast()") },
  { name: 'Opponents', go: on('timer', 'S.bot = 1; botSheet()', 'cyc') },
  { name: 'Opponents bottom', go: on('timer', "S.bot = 1; botSheet(); document.getElementById('sheetBox').scrollTop = 1e5", 'cyc') },
  /* games */
  { name: 'Play', go: on('timer', 'playSheet()') }, { name: 'Play bottom', go: on('timer', "S.bot = 1; playSheet(); document.getElementById('sheetBox').scrollTop = 1e5") },
  { name: 'Play cups', go: on('timer', 'cupSheet()') }, { name: 'Play bosses', go: on('timer', 'bossSheet()') }, { name: 'Play survival', go: on('timer', 'survSheet()', 'cyc') },
  { name: 'Play gear', go: on('timer', 'gearSheet()') }, { name: 'Play gear bottom', go: on('timer', "gearSheet(); document.getElementById('sheetBox').scrollTop = 1e5") },
  { name: 'Store', go: on('timer', 'storeSheet()') }, { name: 'Store middle', go: on('timer', 'storeSheet(700)') }, { name: 'Store bottom', go: on('timer', 'storeSheet(1e5)') },
  ...['acc_catears', 'bot_24', 'cup_treasure', 'cups_dragon', 'dance_moon', 'sh_lion', 'sh_fox'].map(id => ({ name: 'Store item ' + id, go: on('timer', "itemSheet('" + id + "', () => {})") })),
  { name: 'Play opponents middle', go: on('timer', "botSheet(); document.getElementById('sheetBox').scrollTop = 900") },
  { name: 'Timer daily, a later one', go: on('timer', "(() => { const me = meCache(ACTIVE); if (me) { me.st.daily = { day: dayOf(Date.now()), i: 11, n: 0, parts: [] }; LS.set('stk_me_' + ACTIVE, me); } })(); " + M("{ k: 'daily', day: dayOf(Date.now()) }")) },
  { name: 'Finished a challenge', go: on('timer', "S.mode = null; dailyNow = skip => ({ day: dayOf(Date.now()), i: skip ? 11 : 12, n: 0, parts: [] }); setMode({ k: 'daily', day: dayOf(Date.now()) }); T.state = 'ready'; start(); T.t0 = performance.now() - 12345; stop(T.t0 + 12345)") },
  { name: 'Timer daily', go: on('timer', M("{ k: 'daily', day: dayOf(Date.now()) }")) },
  { name: 'Timer ghost', go: on('timer', M("{ k: 'ghost' }"), '1101') }, { name: 'Timer ghost on Practice', go: on('timer', M("{ k: 'ghost' }"), 'free') },
  { name: 'Timer cup', go: on('timer', M("{ k: 'cup', g: Object.assign(newGame('cup', 'silver', 'abcd', '66'), { w: 1 }) }"), '66') },
  { name: 'Timer cup ready', go: on('timer', M("{ k: 'cup', g: Object.assign(newGame('cup', 'bronze', 'abcd', '1101'), { w: 2 }) }") + HOLD, '1101') },
  { name: 'Timer boss', go: on('timer', M("{ k: 'boss', g: newGame('boss', 12, 'abcd', 'cyc') }"), 'cyc') },
  { name: 'Timer boss ready', go: on('timer', M("{ k: 'boss', g: Object.assign(newGame('boss', 14, 'abcd', 'cyc'), { w: 1 }) }") + HOLD, 'cyc') },
  { name: 'Timer survival ready', go: on('timer', M("{ k: 'surv', rec: 0, g: Object.assign(newGame('surv', 0, 'abcd', 'cyc'), { w: 11 }) }") + HOLD, 'cyc') },
  { name: 'Timer challenge', go: on('timer', M(`{ k: 'chal', id: 'ab', f: '66', ms: ${HARD ? 599999 : 4321}, n: '${NAME}', look: defaultLook(), gear: {}, left: 3 }`), '66') },
  { name: 'Timer challenge ready', go: on('timer', M(`{ k: 'chal', id: 'ab', f: '66', ms: ${HARD ? 599999 : 4321}, n: '${NAME}', look: defaultLook(), gear: {}, left: 2 }`) + HOLD, '66') },
  { name: 'Finished cup race', go: won('66', "{ k: 'cup', g: Object.assign(newGame('cup', 'silver', 'abcd', '66'), { w: 1 }) }") },
  { name: 'Finished cup won', go: won('66', "{ k: 'cup', g: Object.assign(newGame('cup', 'silver', 'abcd', '66'), { w: 3 }) }", 'danceEnd()') },
  { name: 'Finished boss', go: won('cyc', "{ k: 'boss', g: newGame('boss', 12, 'abcd', 'cyc') }", 'danceEnd()') },
  { name: 'Finished survival', go: won('cyc', "{ k: 'surv', rec: 0, g: Object.assign(newGame('surv', 0, 'abcd', 'cyc'), { w: 11 }) }", "document.getElementById('dnfBtn').click()") },
  { name: 'Finished challenge', go: won('66', `{ k: 'chal', id: 'ab', f: '66', ms: ${HARD ? 599999 : 4321}, n: '${NAME}', look: defaultLook(), gear: {}, left: 3 }`, "document.getElementById('dnfBtn').click()") },
  { name: 'Play leave', go: on('timer', M("{ k: 'cup', g: Object.assign(newGame('cup', 'silver', 'abcd', '66'), { w: 1 }) }") + "pickFmt('333')", '66') },
  { name: 'Board survival', go: on('board', "boardBy='surv'; renderBoard()", 'cyc') },
  { name: 'Update banner on timer', go: on('timer', "document.getElementById('upd').classList.add('on')", '66') },
  { name: 'Update banner on settings', go: on('settings', "document.getElementById('upd').classList.add('on')") },
  { name: 'Trophy pop-up', go: on('timer', `(() => { const e = document.getElementById('pop'); e.innerHTML = '<span class="pi">🏅</span><span><b>${HARD ? '5 new trophies!' : 'Trophy: First stack'}</b><small>${HARD ? 'First stack, Warming up, Stacker, 3-3-3, 3-3-3 under 5 · +250 XP' : 'Finish your first timed run · +25 XP'}</small></span>'; e.classList.add('on'); })()`, '66') },
  { name: 'Board 333', go: base('board', '333') }, { name: 'Board 66', go: base('board', '66') }, { name: 'Board 1101', go: base('board', '1101') },
  { name: 'Board all time', go: on('board', "boardRange='all'; renderBoard()", '1101') },
  { name: 'Board friends', go: on('board', "boardScope='friends'; renderBoard()", '66') },
  { name: 'Board friends runs', go: on('board', "boardScope='friends'; boardBy='runs'; renderBoard()") },
  { name: 'Board friends XP', go: on('board', "boardScope='friends'; boardBy='level'; renderBoard()") },
  { name: 'Trophies', go: base('trophies') },
  ...['333', '66', '1101', 'free'].map(f => ({ name: 'Times ' + f, go: base('times', f) })),
  { name: 'Settings', go: base('settings') },
  { name: 'Settings bottom', go: on('settings', "document.getElementById('scr-settings').scrollTop = 1e5") },
  { name: 'Players sheet', go: on('timer', 'playersSheet()') },
  { name: 'New player', go: on('timer', 'editPlayer(null)') },
  { name: 'Add from code', go: on('timer', 'addFromCode()') },
  { name: 'Report a problem', go: on('settings', 'reportSheet()') },
  { name: 'Welcome first run', go: on('timer', 'showWelcome(null, true)') }, ...storyScreens
];
if (!EMPTY) screens.push(
  { name: 'Edit player', go: on('timer', 'editPlayer(PLAYERS[0])') },
  { name: 'Save or move player', go: on('timer', 'movePlayer(PLAYERS[0])') },
  { name: 'Save or move, code shown', go: on('timer', "movePlayer(PLAYERS[0]); document.getElementById('mvCode').click(); PLAYERS[0].backedUp = 0") },
  { name: 'Remove player', go: on('timer', 'removePlayer(PLAYERS[0])') },
  { name: 'Play friend challenges', go: on('timer', 'chalSheet()') }, { name: 'Play friend challenges bottom', go: on('timer', "chalSheet().then(() => { document.getElementById('sheetBox').scrollTop = 1e5; })") },
  { name: 'Play who', go: on('timer', 'chalWho()') }, { name: 'Play send', go: on('timer', "chalSend({ code: 'ABCDE1', name: '" + NAME + "' })") },
  { name: 'Friends', go: on('board', 'friendsSheet()') },
  { name: 'Friends, who sees me', go: on('board', "friendsSheet('', 'who')") },
  { name: 'Friends bottom', go: on('board', "friendsSheet().then(() => { document.getElementById('sheetBox').scrollTop = 1e5; })") },
  { name: 'Compare with a friend', go: on('board', "friendOne('ABCDE1')") },
  { name: 'Compare bottom', go: on('board', "friendOne('ABCDE1').then(() => { document.getElementById('sheetBox').scrollTop = 1e5; })") },
  { name: 'Timer with a friend request', go: on('timer', "asksQuiet = ''; setAsks(12, ACTIVE)", '66') },
  { name: 'Friends, sure', go: on('board', "friendsSheet().then(() => document.querySelector('[data-rm]').click())") },
  { name: 'Remove a time', go: on('times', "document.querySelector('#tlist .x').click()", '1101') });
if (HARD) for (const [n, s, m] of [['timer', 'timer', 'You need to be online to switch players'], ['locked item', 'edit', '🔒 Unlock it: All-rounder (Log a time in 3-3-3, 3-6-3 and Cycle)'], ['email', 'settings', 'If no email opened, write to support@shotpulse.app'], ['add code', 'code', 'You need to be online to add a player'], ['friends', 'friends', 'Too many tries today. Try again tomorrow.']])
  screens.push({ name: 'Message, ' + n, go: on(s === 'timer' || s === 'settings' ? s : 'timer', ({ edit: 'editPlayer(null);', code: 'addFromCode();', friends: 'friendsSheet();' }[s] || '') + toastOn(m)) });
const sizes = [...SIZES, ['SE in Safari', 375, 553], ['393 in Safari', 393, 660, { t: 0, b: 0, l: 0, r: 0 }], ['sideways in Safari', 734, 331]];
const opts = { browser, sizes, themes: ['dark'], dialog: '#sheet.on,#welcome.on', settle: 130, allow: (await import('./allow.mjs')).default };
let list = [], errors = [], part = process.env.ONLY; if (part) screens = screens.filter(s => new RegExp(part).test(s.name));
if (process.env.PART) { const [i, n] = process.env.PART.split('/').map(Number); screens = screens.filter((_, k) => k % n === i - 1); }   // PART=1/3: a third of the screens, to run parts side by side
if (MODE === 'welcome') {
  for (const [n, ua] of [['iPhone', IPHONE], ['Android', ANDROID], ['Computer', undefined]]) {
    const r = await tour({ ...opts, open: () => open({ ua, noSeed: true, hash: '#f=WMQWMW' }), out: out && out + '-' + n, screens: [{ name: 'Welcome ' + n, go: async () => {} }, { name: 'Welcome first run ' + n, go: p => p.click('#wlHere') }] }); list.push(...r.list); errors.push(...r.errors);
  }
} else { const r = await tour({ ...opts, open: () => open({}), screens, out }); list = r.list; errors = r.errors; }
/* the hand pads are not buttons, so the checker doesn't know them: both must be wholly on screen, above the tabs, with nothing scrolled */
if (MODE !== 'welcome' && (!part || /pads/.test(part))) { const page = await open({}); for (const s of screens.filter(s => /^(Timer|Finished)/.test(s.name))) { await s.go(page); for (const [n, w, h] of sizes) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(60); const g = await page.evaluate(() => ({ pad: Math.max(...['padL', 'padR'].map(i => document.getElementById(i).getBoundingClientRect().bottom)), high: Math.min(...['padL', 'padR'].map(i => document.getElementById(i).offsetHeight)), tabs: document.getElementById('tabs').getBoundingClientRect().top })); if (g.pad > g.tabs + 1 || g.high < 90) { const line = 'pads: end at ' + Math.round(g.pad) + ', tabs start at ' + Math.round(g.tabs) + ', ' + g.high + ' high'; list.push(line); console.log('FAIL ' + s.name + ': ' + line + '   [' + n + ']'); } } } }
await browser.close(); process.exit(list.length || errors.length || pageErrors.length ? 1 : 0);
