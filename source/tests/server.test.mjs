// Server tests: updater installs dist/app.json into a fake D1, loader serves it.
import fs from 'node:fs';
import assert from 'node:assert';
import { fakeD1 } from './fakeD1.mjs';
const dist = new URL('../../dist/', import.meta.url);
const appText = fs.readFileSync(new URL('app.json', dist), 'utf8');
const buildTxt = fs.readFileSync(new URL('build.txt', dist), 'utf8');
globalThis.fetch = async url => {
  const u = String(url);
  if (u.includes('/test/build.txt')) return new Response(buildTxt);
  if (u.includes('/test/app.json')) return new Response(appText);
  return new Response('nf', { status: 404 });
};
const updater = (await import('../workers/updater.js')).default;
const loader = (await import('../workers/loader.js')).default;
const db = fakeD1(), env = { TEST_DB: db, DB: db };
let r = await loader.fetch(new Request('https://x/'), env); assert.match(await r.text(), /Almost ready/);
const tasks = []; await updater.scheduled({}, env, { waitUntil: p => tasks.push(p) }); await Promise.all(tasks);
assert.equal((await db.prepare("SELECT v FROM appmeta WHERE k='ghbuild'").first()).v, buildTxt.trim());
tasks.length = 0; await updater.scheduled({}, env, { waitUntil: p => tasks.push(p) }); await Promise.all(tasks);
assert.match((await db.prepare("SELECT v FROM appmeta WHERE k='ghlast'").first()).v, /up_to_date/);
await new Promise(r => setTimeout(r, 10));
const app = JSON.parse(appText);
for (const [p, type] of [['/', 'text/html'], ['/sw.js', 'javascript'], ['/manifest.webmanifest', 'manifest'], ['/icon.svg', 'svg'], ['/icon-192.png', 'png'], ['/icon-512.png', 'png'], ['/apple-touch-icon.png', 'png']]) {
  r = await loader.fetch(new Request('https://x' + p), env); assert.equal(r.status, 200, p); assert.ok(r.headers.get('content-type').includes(type), p);
}
r = await loader.fetch(new Request('https://x/'), env); const html = await r.text();
assert.ok(html.includes('v' + app.label) && html.includes(app.build), 'version shown');
assert.equal(r.headers.get('X-Frame-Options'), 'DENY');
const tag = r.headers.get('ETag'); assert.ok(tag);
r = await loader.fetch(new Request('https://x/', { headers: { 'If-None-Match': tag } }), env); assert.equal(r.status, 304);
r = await loader.fetch(new Request('https://x/api/health'), env); const h = await r.json(); assert.equal(h.build, app.build); assert.equal(h.ok, true); assert.equal(h.app, 'stackpulse');
// webhook signature
env.HOOK_SECRET = 'abc123';
r = await updater.fetch(new Request('https://u/hook', { method: 'POST', body: '{}', headers: { 'X-GitHub-Event': 'ping', 'X-Hub-Signature-256': 'sha256=00' } }), env, { waitUntil() {} });
assert.equal(r.status, 401);
const body = '{"zen":"x"}'; const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('abc123'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
const sig = 'sha256=' + Buffer.from(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))).toString('hex');
r = await updater.fetch(new Request('https://u/hook', { method: 'POST', body, headers: { 'X-GitHub-Event': 'ping', 'X-Hub-Signature-256': sig } }), env, { waitUntil() {} });
assert.equal(await r.text(), 'pong');
// admin: no password set refuses; lockout after 5 wrong tries
const tryPw = async pw => { const fd = new FormData(); fd.append('pw', pw); fd.append('f', new Blob([appText]), 'app.json'); return (await loader.fetch(new Request('https://x/admin', { method: 'POST', body: fd, headers: { 'CF-Connecting-IP': '1.2.3.4' } }), env)).text(); };
assert.match(await tryPw('x'), /Wrong password/);
env.ADMIN_PASSWORD = 'right';
for (let i = 0; i < 4; i++) await tryPw('nope');
assert.match(await tryPw('right'), /Too many/);
const fd = new FormData(); fd.append('pw', 'right'); fd.append('f', new Blob([appText]), 'app.json');
assert.match(await (await loader.fetch(new Request('https://x/admin', { method: 'POST', body: fd, headers: { 'CF-Connecting-IP': '5.6.7.8' } }), env)).text(), /Installed/);
// wrong app refused
const fd2 = new FormData(); fd2.append('pw', 'right'); fd2.append('f', new Blob([JSON.stringify({ app: 'other', html: 'x', build: 'b' })]), 'a.json');
assert.match(await (await loader.fetch(new Request('https://x/admin', { method: 'POST', body: fd2, headers: { 'CF-Connecting-IP': '5.6.7.9' } }), env)).text(), /not a StackPulse/);
// ---------- players, runs, boards, achievements ----------
const { ACH, UNLOCKS } = await import('../workers/meta.js');
assert.equal(new Set(ACH.map(a => a.id)).size, ACH.length, 'achievement ids unique');
for (const u of UNLOCKS) assert.ok(ACH.some(a => a.id === u.ach), 'unlock points to a real achievement: ' + u.ach);
const call = async (path, o = {}) => { const r = await loader.fetch(new Request('https://x/api/' + path, { method: o.body ? 'POST' : 'GET', body: o.body ? JSON.stringify(o.body) : undefined, headers: Object.assign({ 'CF-Connecting-IP': o.ip || '9.9.9.9' }, o.key ? { 'X-Player': o.key } : {}) }), env); return { status: r.status, j: await r.json() }; };
const look = { body: 'girl', skin: 2, hairStyle: 'long', hairColor: 2, eyes: 0, glasses: 'none', height: 'average', top: 'hoodie', topColor: 0, bottom: 'pants', pants: 0, acc: 'none', accColor: 1, freckles: false, num: 7 };
let x = await call('player/new', { body: { name: 'Bad Fuck3r', avatar: look } }); assert.equal(x.j.error, 'name_rude');
x = await call('player/new', { body: { name: 'A', avatar: look } }); assert.equal(x.j.error, 'name_length');
x = await call('player/new', { body: { name: 'Emma', avatar: Object.assign({}, look, { hairColor: 9 }) } }); assert.equal(x.status, 403); assert.equal(x.j.error, 'locked');
x = await call('player/new', { body: { name: 'Emma', avatar: look } }); assert.equal(x.status, 200); const emma = x.j.key; assert.match(emma, /^[a-f0-9]{32}\.[a-f0-9]{64}$/);
x = await call('me', { key: emma.slice(0, 33) + '0'.repeat(64) }); assert.equal(x.status, 401, 'wrong secret refused');
x = await call('me', { key: emma }); assert.equal(x.j.player.name, 'Emma'); assert.equal(x.j.player.xp, 0);
const run = (rid, f, ms, day, extra) => Object.assign({ rid, f, ms, day, at: Date.now(), pen: 0, dnf: false, hr: 12 }, extra || {});
x = await call('runs', { key: emma, body: { runs: [run('aaaa1', '333', 4200, '2026-12-10')] } });
assert.ok(x.j.earned.includes('first_run') && x.j.earned.includes('fmt_333') && x.j.earned.includes('s333_5'), 'first run earns ' + x.j.earned);
const xp1 = x.j.player.xp; assert.ok(xp1 > 0);
x = await call('runs', { key: emma, body: { runs: [run('aaaa1', '333', 4200, '2026-12-10')] } }); assert.ok(x.j.runs[0].dup, 'same run twice is ignored'); assert.equal(x.j.player.xp, xp1); assert.equal(x.j.earned.length, 0);
x = await call('runs', { key: emma, body: { runs: [run('aaaa2', '333', 500, '2026-12-10')] } }); assert.equal(x.j.runs[0].counted, false, 'too fast is not counted on boards');
x = await call('runs', { key: emma, body: { runs: [run('aaaa3', '333', 3900, '2026-12-11'), run('aaaa4', '333', 3800, '2026-12-12')] } });
assert.ok(x.j.runs[1].pb); assert.equal(x.j.player.st.streak, 3); assert.equal(x.j.player.st.best['333'], 3800); assert.equal(x.j.player.st.pbs, 2);
assert.ok(x.j.earned.includes('streak_3'), 'streak_3 earned');
x = await call('runs', { key: emma, body: { runs: [run('aaaa5', '333', 3700, '2026-12-14')] } }); assert.equal(x.j.player.st.streak, 1, 'missed a day resets the streak'); assert.equal(x.j.player.st.bestStreak, 3);
x = await call('runs', { key: emma, body: { runs: [run('aaaa6', '333', 3000, '2026-12-14', { pen: 2000 })] } }); assert.equal(x.j.player.st.best['333'], 3700, '+2 counts in the time'); assert.equal(x.j.player.st.clean, 0);
// unlock now allowed (streak_3 -> blue hair), still locked one refused
x = await call('player/update', { key: emma, body: { avatar: Object.assign({}, look, { hairColor: 11 }) } }); assert.equal(x.status, 200);
x = await call('player/update', { key: emma, body: { avatar: Object.assign({}, look, { acc: 'cap' }) } }); assert.equal(x.status, 403);
// second player, boards
x = await call('player/new', { body: { name: 'Max', avatar: look } }); const max = x.j.key;
await call('runs', { key: max, body: { runs: [run('bbbb1', '333', 2500, '2026-12-14'), run('bbbb2', '363', 5000, '2026-12-14')] } });
x = await call('board?f=333&range=all', { key: emma }); assert.equal(x.j.rows.length, 2); assert.equal(x.j.rows[0].name, 'Max'); assert.equal(x.j.rows[1].me, true); assert.equal(x.j.mine.rank, 2);
x = await call('board?f=333&range=week'); assert.equal(x.j.rows[0].ms, 2500); assert.ok(x.j.resets > Date.now());
x = await call('board?f=363&range=all', { key: emma }); assert.equal(x.j.rows.length, 1); assert.equal(x.j.mine, null);
x = await call('board?f=free'); assert.equal(x.status, 400);
x = await call('me', { key: max }); assert.equal(x.j.player.st.rank['333'], 1); assert.ok(x.j.player.ach.rank1, 'rank1 earned');
// 6-6 and 1-10-1: own bests, own boards (all time and week), too-fast rule, and no effect on the other formats
x = await call('player/new', { ip: '5.5.5.5', body: { name: 'Pat', avatar: look } }); const pat = x.j.key;
for (const [f, a] of [['66', 'dddd'], ['1101', 'eeee']]) {
  x = await call('runs', { key: pat, body: { runs: [run(a + '1', f, 4000, '2026-12-14'), run(a + '2', f, 3500, '2026-12-14'), run(a + '3', f, 900, '2026-12-14')] } });
  assert.deepEqual(x.j.runs.map(r => [r.ok, r.counted, r.pb]), [[true, true, true], [true, true, true], [true, false, false]], f + ' runs accepted, too fast one kept off the board');
  assert.equal(x.j.earned.filter(id => id === 'fmt_' + f).length, 1, f + ' trophy earned once'); assert.ok(x.j.player.ach['fmt_' + f]);
  if (f === '66') assert.ok(!x.j.player.ach.fmt_1101, '1-10-1 trophy waits for a 1-10-1 time');
  assert.equal(x.j.player.st.best[f], 3500); assert.equal(x.j.player.st.fmts[f], 3);
  for (const range of ['all', 'week']) { x = await call('board?f=' + f + '&range=' + range, { key: pat }); assert.equal(x.status, 200); assert.deepEqual(x.j.rows.map(r => [r.name, r.ms]), [['Pat', 3500]], f + ' ' + range + ' board'); assert.equal(x.j.mine.rank, 1); }
}
assert.equal(x.j.rows.length, 1); x = await call('me', { key: pat }); assert.equal(x.j.player.st.best['333'], undefined); assert.ok(!x.j.player.ach.all3);
// a 6-6 time from before the trophies existed: earned with the next run, whatever its format
{ const id = pat.slice(0, 32), row = await db.prepare('SELECT ach, xp FROM players WHERE id = ?1').bind(id).first(), a = JSON.parse(row.ach); delete a.fmt_66;
  await db.prepare('UPDATE players SET ach = ?2 WHERE id = ?1').bind(id, JSON.stringify(a)).run();
  x = await call('runs', { key: pat, body: { runs: [run('ffff1', 'free', 4000, '2026-12-14')] } }); assert.deepEqual(x.j.earned, ['fmt_66'], 'older 6-6 time earns the trophy on the next run'); assert.equal(x.j.player.xp, row.xp + 40);
  x = await call('runs', { key: pat, body: { runs: [run('ffff2', '66', 4000, '2026-12-14')] } }); assert.deepEqual(x.j.earned, [], 'never earned twice'); }
x = await call('board?f=333&range=all'); assert.ok(!x.j.rows.some(r => r.name === 'Pat'), '3-3-3 board untouched');
// friends: codes, two-way add, friends-only boards
x = await call('player/new', { ip: '6.6.6.6', body: { name: 'Zed', avatar: look } }); const zed = x.j.key;
await call('runs', { key: zed, body: { runs: [run('cccc1', '333', 2000, '2026-12-14')] } });
x = await call('friends', { key: emma }); const emmaCode = x.j.code; assert.match(emmaCode, /^[A-Z2-9]{6}$/); assert.equal(x.j.friends.length, 0);
x = await call('friends', { key: emma }); assert.equal(x.j.code, emmaCode, 'code stays the same');
x = await call('friends/add', { key: emma, body: { code: emmaCode } }); assert.equal(x.j.error, 'own_code');
x = await call('friends/add', { key: emma, body: { code: 'ZZZZZZ' } }); assert.equal(x.status, 404);
x = await call('board?f=333&range=all&scope=friends', { key: emma }); assert.equal(x.j.rows.length, 1, 'no friends: just me'); assert.equal(x.j.rows[0].me, true);
x = await call('board?f=333&range=all&scope=friends'); assert.equal(x.status, 401);
x = await call('friends/add', { key: max, body: { code: emmaCode.toLowerCase().slice(0, 3) + '-' + emmaCode.slice(3) } }); assert.equal(x.j.added, 'Emma', 'code typed in lower case with a dash works'); assert.equal(x.j.waiting, true);
// nothing is shared until Emma says yes
assert.equal(x.j.friends.length, 0); assert.deepEqual(x.j.sent, [{ name: 'Emma', code: emmaCode }]); const maxCode = x.j.code;
x = await call('board?f=333&range=all&scope=friends', { key: max }); assert.deepEqual(x.j.rows.map(r => r.name), ['Max'], 'asking shows nothing yet');
x = await call('friends/one', { key: max, body: { code: emmaCode } }); assert.equal(x.status, 403); x = await call('friends/see', { key: max, body: { code: emmaCode, see: false } }); assert.equal(x.status, 403);
x = await call('friends/answer', { key: max, body: { code: emmaCode, yes: true } }); assert.equal(x.j.friends.length, 0, 'the asker cannot say yes for the other side');
x = await call('me', { key: emma }); assert.equal(x.j.asks, 1); x = await call('friends', { key: emma }); assert.equal(x.j.asks[0].name, 'Max'); assert.equal(x.j.friends.length, 0);
// no: Max is not told, asking again stays a no, and cancelling then asking again too
x = await call('friends/answer', { key: emma, body: { code: maxCode, yes: false } }); assert.equal(x.j.asks.length, 0);
x = await call('friends', { key: max }); assert.equal(x.j.sent.length, 1, 'still just waiting');
x = await call('friends/add', { key: max, body: { code: emmaCode } }); assert.equal(x.j.waiting, true); x = await call('friends/cancel', { key: max, body: { code: emmaCode } }); assert.equal(x.j.sent.length, 0);
x = await call('friends/add', { key: max, body: { code: emmaCode } }); assert.equal(x.j.sent.length, 1); assert.equal((await call('me', { key: emma })).j.asks, 0, 'never bothered again');
// Emma changes her mind by typing Max's code: friends at once
x = await call('friends/add', { key: emma, body: { code: maxCode } }); assert.equal(x.j.waiting, undefined); assert.equal(x.j.friends[0].name, 'Max'); assert.equal((await call('friends', { key: max })).j.sent.length, 0);
x = await call('friends', { key: emma }); assert.equal(x.j.friends.length, 1); assert.equal(x.j.friends[0].name, 'Max', 'adding is two-way');
x = await call('board?f=333&range=all&scope=friends', { key: emma }); assert.deepEqual(x.j.rows.map(r => r.name), ['Max', 'Emma']); assert.equal(x.j.mine.rank, 2);
x = await call('board?f=333&range=week&scope=friends', { key: emma }); assert.deepEqual(x.j.rows.map(r => r.name), ['Max', 'Emma'], 'week friends board leaves out Zed');
x = await call('board?f=333&range=all', { key: emma }); assert.ok(x.j.rows.some(r => r.name === 'Zed'), 'everyone board still has Zed');
// friend races and side by side
for (const [by, range] of [['runs', 'all'], ['runs', 'week'], ['level', 'all'], ['trophies', 'all'], ['trophies', 'week']]) { x = await call('board?by=' + by + '&range=' + range, { key: emma }); assert.equal(x.status, 200); assert.deepEqual(x.j.rows.map(r => r.name).sort(), ['Emma', 'Max'], by + ' ' + range); assert.ok(x.j.rows[0].n >= x.j.rows[1].n && x.j.rows[1].n > 0); assert.equal(x.j.rows.find(r => !r.me).code, maxCode); }
x = await call('board?by=runs&range=all', { key: emma }); assert.equal(x.j.rows[0].name, 'Emma'); assert.equal(x.j.rows[1].n, 2);
x = await call('board?by=bots', { key: emma }); assert.equal(x.j.rows.length, 0, 'nobody at nought'); x = await call('board?by=xx', { key: emma }); assert.equal(x.status, 400); x = await call('board?by=runs'); assert.equal(x.status, 401);
x = await call('friends/one', { key: emma, body: { code: maxCode } }); assert.equal(x.j.them.name, 'Max'); assert.equal(x.j.them.best['333'], 2500); assert.equal(x.j.them.week, 2); assert.ok(x.j.them.latest.length === 3);
assert.deepEqual(Object.keys(x.j.them).sort(), ['avatar', 'best', 'bots', 'latest', 'level', 'name', 'runs', 'streak', 'trophies', 'week'], 'a friend gets totals only: no id, dates or times of day');
assert.equal(x.j.me.streak, 0, 'an old streak shows 0');
// Emma keeps her scores from Max: gone for him everywhere, with nothing said; Emma still sees Max; Zed is not affected
x = await call('friends/see', { key: emma, body: { code: maxCode, see: false } }); assert.equal(x.j.friends[0].sees, false);
const maxSees = async () => { const o = {}; for (const u of ['f=333&range=all&scope=friends', 'f=333&range=week&scope=friends', 'f=333&range=all', 'f=333&range=week', 'by=runs&range=all', 'by=runs&range=week', 'by=level', 'by=trophies']) o[u] = (await call('board?' + u, { key: max })).j; return o; };
for (const [u, b] of Object.entries(await maxSees())) { assert.ok(!b.rows.some(r => r.name === 'Emma'), 'Max cannot see Emma on ' + u); assert.ok(b.rows.some(r => r.me)); }
x = await call('friends/one', { key: max, body: { code: emmaCode } }); assert.deepEqual(Object.keys(x.j.them).sort(), ['avatar', 'name', 'none']);
x = await call('friends', { key: max }); assert.equal(x.j.friends[0].level, null); assert.ok(!/hid|mine/.test(JSON.stringify(Object.keys(x.j.friends[0]))), 'Max is not told'); assert.equal(x.j.friends[0].sees, true);
x = await call('board?f=333&range=all&scope=friends', { key: emma }); assert.deepEqual(x.j.rows.map(r => r.name), ['Max', 'Emma'], 'Emma still sees Max and herself');
x = await call('board?f=333&range=all', { key: zed }); assert.ok(x.j.rows.some(r => r.name === 'Emma'));
// off the Everyone board: gone for all but friends who may see
x = await call('friends/everyone', { key: emma, body: { on: false } }); assert.equal(x.j.everyone, false);
for (const range of ['all', 'week']) { for (const k of [zed, undefined, emma]) { x = await call('board?f=333&range=' + range, k ? { key: k } : {}); assert.ok(!x.j.rows.some(r => r.name === 'Emma')); } assert.equal(x.j.mine, null); assert.equal(x.j.off, true); }
await call('friends/see', { key: emma, body: { code: maxCode, see: true } }); x = await call('board?f=333&range=all&scope=friends', { key: max }); assert.ok(x.j.rows.some(r => r.name === 'Emma'), 'friends still see her'); x = await call('board?f=333&range=all', { key: max }); assert.ok(!x.j.rows.some(r => r.name === 'Emma'));
x = await call('friends/everyone', { key: emma, body: { on: true } }); assert.equal(x.j.everyone, true); x = await call('board?f=333&range=all', { key: emma }); assert.ok(x.j.rows.some(r => r.me)); assert.equal(x.j.off, false);
await call('friends/see', { key: emma, body: { code: maxCode, see: false } });
x = await call('friends/remove', { key: emma, body: { code: x.j.rows.length && (await call('friends', { key: max })).j.code } }); assert.equal(x.j.friends.length, 0);
x = await call('friends', { key: max }); assert.equal(x.j.friends.length, 0, 'removing is two-way');
// a removed friend can't let themselves back in, and the hidden choice is still there after a new yes
await call('friends/add', { key: max, body: { code: emmaCode } }); x = await call('friends', { key: max }); assert.equal(x.j.friends.length, 0);
x = await call('friends/answer', { key: emma, body: { code: maxCode, yes: true } }); assert.equal(x.j.friends[0].sees, false); x = await call('friends/add', { key: max, body: { code: emmaCode } }); assert.equal(x.j.already, true);
// ---------- bots ----------
{ const { BOTS, BOT_TIMES, BOARD_FORMATS, FORMATS, botRace, botUsual, botXp, botGold, botById, MAIN_BOTS, SHOP, lookLockedBy } = await import('../workers/meta.js');
  const NAMES = ['Sleepy Sam', 'Wobbly Wes', 'Casual Cleo', 'Quick Quinn', 'Pyramid Pete', 'Turbo Tess', 'Speedy Skye', 'Cycle Cy', 'Blitz', 'Titan Tia', 'ZAP-9000', 'Overlord Orion', 'NOVA', 'Alpha Rizzler', 'Steady Eddie', 'Rocket Rosa', 'Racer Ray', 'Close-Call Cam', 'Iron Ivy', 'Comet Kai', 'Shadow Shay', 'Penny Saver', 'Captain Cupbeard', 'Wizard Wren', 'Midas Max', 'GLITCH'];
  assert.deepEqual(NAMES.map((_, i) => botById(i + 1).name), NAMES, 'bot ids never move'); assert.equal(BOTS.length, NAMES.length); assert.ok(BOTS.every((b, i) => !i || b.s > BOTS[i - 1].s), 'easiest first'); const LAST = BOTS.length - 1; assert.equal(BOTS[LAST].id, 14);
  assert.ok(ACH.find(a => a.id === 'alpha_ready').desc.includes(' ' + (MAIN_BOTS.length - 1) + ' ')); assert.equal(new Set(BOTS.filter(b => b.ach).map(b => b.ach)).size, MAIN_BOTS.length - 3, 'each locked bot has its own trophy');
  assert.ok(BOTS.every(b => !b.ach || ACH.some(a => a.id === b.ach)), 'every locked bot has a real trophy'); assert.equal(MAIN_BOTS.filter(b => !b.ach).length, 3); assert.ok(BOTS.every(b => !b.shop || !b.ach && SHOP.find(s => s.id === b.shop).bot === b.id), 'Store bots are in the Store');
  for (const b of BOTS) { assert.equal(botXp(b), 10 * Math.round(b.s), 'XP goes up in step with skill'); assert.equal(botXp(b, true), 2 * botXp(b)); assert.equal(botGold(b), Math.round(b.s)); } assert.equal(botXp(botById(14)), 10 * botXp(botById(1)));
  for (const f of BOARD_FORMATS) {
    const min = FORMATS.find(x => x.id === f).min, avg = BOTS.map(b => { let s = 0; for (let i = 0; i < 4000; i++) { const x = botRace(b, f, 'r' + i); assert.ok(Number.isInteger(x.ms) && x.ms > min * 1.2, b.name + ' ' + f + ' ' + x.ms); assert.deepEqual(x, botRace(b, f, 'r' + i)); s += x.ms; } return s / 4000; });
    BOTS.forEach((b, i) => assert.ok(Math.abs(avg[i] / botUsual(b, f) - 1) < 0.12, b.name + ' runs near the time shown'));
    if (f === '333') assert.equal(botUsual(BOTS[LAST], f), 3000, 'Alpha: 3 seconds in 3-3-3');
    assert.ok(avg[LAST] < Math.min(...avg.slice(0, LAST)), 'Alpha is the fastest at ' + f);
    // whole-number skill always wins most races against the skill below it
    for (const [hi, lo] of [[2, 1], [3, 2], [4, 3], [9, 4], [11, 9], [13, 11], [14, 13]]) { let w = 0; for (let i = 0; i < 2000; i++) if (botRace(botById(hi), f, 'h' + i).ms < botRace(botById(lo), f, 'l' + i).ms) w++; assert.ok(w > 1100, botById(hi).name + ' beats ' + botById(lo).name + ' ' + w); }
  }
  // every bot can be unlocked: play as a very fast stacker, only ever racing bots that are open
  x = await call('player/new', { ip: '8.8.8.1', body: { name: 'Racer', avatar: look } }); const rk = x.j.key; let n = 0; const rid = () => 'race' + (++n);
  const race = async (b, f, id, ms, extra) => (await call('runs', { key: rk, body: { runs: [run(id, f, ms, '2026-12-14', Object.assign({ b }, extra || {}))] } })).j;
  let id = rid(), j = await race(14, '333', id, 1100); assert.equal(j.runs[0].race, undefined, 'a win against a locked bot does not count'); assert.equal(j.player.st.raceWins, 0); assert.equal(j.runs[0].counted, true, 'the run itself still counts');
  id = rid(); let bt = botRace(botById(1), '333', id).ms; j = await race(1, '333', id, bt + 1); assert.deepEqual(j.runs[0].race, { b: 1, won: false, first: false });
  id = rid(); bt = botRace(botById(1), '333', id).ms; const x0 = j.player.xp; j = await race(1, '333', id, bt); assert.deepEqual(j.runs[0].race, { b: 1, won: true, first: true }, 'a tie is a win'); assert.ok(j.earned.includes('bot_1')); assert.equal(j.player.xp - x0, 15 + botXp(botById(1), true) + 25);
  { const i = rid(), a = j.player, b = (await race(1, '333', i, botRace(botById(1), '333', i).ms - 1)).player; assert.equal(b.xp - a.xp, 15 + botXp(botById(1)) + (b.st.pbs - a.st.pbs) * 25, 'a repeat win pays by skill'); }
  id = rid(); bt = botRace(botById(1), '333', id).ms; j = await race(1, '333', id, bt - 1000, { pen: 2000 }); assert.equal(j.runs[0].race.won, false, '+2 counts'); assert.equal(j.player.st.raceRow, 0);
  j = await race(1, '333', rid(), 5000, { dnf: true }); assert.equal(j.runs[0].race.won, false, 'DNF loses');
  j = await race(1, '333', rid(), 500); assert.equal(j.runs[0].race, undefined, 'too fast is not a race');
  j = await race(1, 'free', rid(), 5000); assert.equal(j.runs[0].race, undefined, 'no races on Practice');
  j = await race(99, '333', rid(), 5000); assert.equal(j.runs[0].race, undefined); j = await race('x', '333', rid(), 5000); assert.equal(j.runs[0].ok, true);
  await call('runs', { key: rk, body: { runs: [run('stra1', 'cyc', 7000, '2026-12-15'), run('stra2', '1101', 2000, '2026-12-16'), run('stra3', '363', 2000, '2026-12-17')] } });
  await call('runs', { key: rk, body: { runs: Array.from({ length: 21 }, (_, i) => run('clea' + i, '333', 2500, '2026-12-17')) } });
  let me = (await call('me', { key: rk })).j.player; const order = [];
  // the slower unlocks: a win in every pattern, close wins, 25 wins, 10 in a row, 50 and 100 runs, 12 bots
  { const by = async (gap, f) => { const i = rid(); me = (await race(1, f, i, botRace(botById(1), f, i).ms - gap)).player; return me; }, c0 = me.st.close;
    await by(500, '333'); assert.equal(me.st.close, c0, 'half a second is not close'); await by(499, '333'); assert.equal(me.st.close, c0 + 1); await by(-1, '333'); assert.equal(me.st.close, c0 + 1, 'a close loss is no win'); assert.equal(me.st.raceRow, 0);
    for (const f of BOARD_FORMATS) { assert.ok(!me.ach.race_all5); await by(5000, f); } assert.ok(me.ach.race_all5, 'a win in all 5 patterns');
    for (let i = 0; i < 4; i++) await by(5000, '333'); assert.ok(!me.ach.race_row10); await by(5000, '333'); assert.ok(me.ach.race_row10, '10 in a row');
    while (!me.ach.race_close3) await by(100, '66'); assert.equal(me.st.close, 3); while (me.st.raceWins < 25) { assert.ok(!me.ach.race_25); await by(5000, 'cyc'); } assert.ok(me.ach.race_25);
    let k = 0; while (!me.ach.runs_100) me = (await call('runs', { key: rk, body: { runs: [run('many' + (++k), '333', 2500, '2026-12-17')] } })).j.player; assert.equal(me.st.runs, 100); }
  for (let g = 0; g < 20 && order.length < MAIN_BOTS.length; g++) for (const b of MAIN_BOTS) if (!order.includes(b.id) && (!b.ach || me.ach[b.ach])) { me = (await race(b.id, 'cyc', rid(), 4100)).player; assert.ok(me.st.bots[b.id], b.name + ' beaten'); order.push(b.id); }
  assert.equal(order.length, MAIN_BOTS.length, 'all bots reachable without the Store'); assert.equal(order.at(-1), 14, 'Alpha comes last'); assert.ok(me.ach.beat_alpha && me.ach.alpha_ready && me.ach.race_row5);
  x = await call('player/update', { key: rk, body: { avatar: Object.assign({}, look, { acc: 'crown' }) } }); assert.equal(x.status, 200, 'crown unlocked');
  x = await call('player/update', { key: emma, body: { avatar: Object.assign({}, look, { acc: 'crown' }) } }); assert.equal(x.status, 403, 'crown locked for others');
  // Turbo Tess: 5 race wins in a row, and the old 3-day streak still opens her
  { const { botUnlocked } = await import('../workers/meta.js'), tess = botById(6);
    assert.equal(botUnlocked(tess, {}), false); assert.ok(botUnlocked(tess, { race_row5: 1 }) && botUnlocked(tess, { streak_3: 1 })); assert.equal(botUnlocked(botById(14), { streak_3: 1 }), false);
    const k = (await call('player/new', { ip: '8.8.8.2', body: { name: 'Tessa', avatar: look } })).j.key, go = async (b, i) => (await call('runs', { key: k, body: { runs: [run('tess' + i, '333', 2500, '2026-12-14', { b })] } })).j;
    assert.equal((await go(6, 0)).runs[0].race, undefined, 'Tess locked at first');
    let r; for (let i = 1; i <= 5; i++) r = await go(1, i); assert.ok(r.earned.includes('race_row5')); assert.deepEqual((await go(6, 6)).runs[0].race, { b: 6, won: true, first: true }, 'Tess open after 5 in a row'); }
  // a player saved before bots existed
  const old = JSON.parse((await db.prepare('SELECT st FROM players WHERE id = ?1').bind(emma.slice(0, 32)).first()).st); for (const k of ['races', 'raceWins', 'raceRow', 'bestRow', 'bots', 'wonF', 'close']) delete old[k];
  await db.prepare('UPDATE players SET st = ?2 WHERE id = ?1').bind(emma.slice(0, 32), JSON.stringify(old)).run();
  id = rid(); x = await call('runs', { key: emma, body: { runs: [run(id, '333', 3000, '2026-12-15', { b: 2 })] } }); assert.equal(x.j.player.st.bots[2], 1, 'older player can race'); assert.equal(x.j.player.st.best['333'], 3000);
}
// ---------- games: cups, boss battles, Survival, daily, ghost, gear, friends' challenges ----------
{
  const M = await import('../workers/meta.js'), { newGame, gameFoe, gameStep, CUPS, BOSSES, survMs, BOTS, BOT_TIMES, BOARD_FORMATS, botById, botRace, dailyFor, dailyStep, newDaily, GEAR } = M;
  let n = 0; const rid = () => 'game' + (++n), old = '2026-12-01', mk = async (name, ip) => (await call('player/new', { ip, body: { name, avatar: look } })).j.key, me = async k => (await call('me', { key: k })).j.player;
  const send = async (k, f, ms, extra, day, r) => (await call('runs', { key: k, body: { runs: [run(r || rid(), f, ms, day || old, extra)] } })).j;
  // play a whole game on the server: the result of each race is W or L
  const playGame = async (key, k, c, f, plan) => { let g = newGame(k, c, 'gid' + (++n), f), j; for (const w of plan) { const r = rid(), t = gameFoe(g, r).ms, ms = w === 'W' ? t : t + 1; j = await send(key, f, ms, { g: { k, c, id: g.id }, b: gameFoe(g, r).bot ? gameFoe(g, r).bot.id : undefined }, old, r); g = gameStep(g, { rid: r, ms, dnf: false, ok: true }); assert.deepEqual([j.runs[0].game && j.runs[0].game.w, j.runs[0].game && j.runs[0].game.over], [g.w, g.over], k + ' agrees with the phone'); } return j; };
  assert.ok(CUPS.every(c => c.bots.every(b => botById(b))) && BOSSES.every(botById)); for (const c of CUPS) { const s = c.bots.map(b => botById(b).s); assert.ok(s.every((x, i) => !i || x > s[i - 1]), c.name + ' gets harder'); }
  const gk = await mk('Gamer', '8.8.9.1');
  let j = await playGame(gk, 'cup', 'bronze', '333', 'WWWL'); assert.deepEqual(j.player.st.cups, {}, 'one loss ends the cup');
  j = await playGame(gk, 'cup', 'bronze', '333', 'WWWW'); assert.equal(j.player.st.cups.bronze, 1); assert.ok(j.earned.includes('cup_bronze'));
  const x1 = j.player.xp; j = await playGame(gk, 'cup', 'bronze', '333', 'WWWW'); assert.equal(j.player.st.cups.bronze, 2);
  j = await send(gk, '333', 1500, { g: { k: 'cup', c: 'gold', id: 'gidgold' } }); assert.equal(j.runs[0].game, undefined, 'gold is locked until silver');
  for (const g of [{ k: 'cup', c: 'nope', id: 'gidbad1' }, { k: 'boss', c: 1, id: 'gidbad2' }, { k: 'x', id: 'gidbad3' }, { k: 'surv', id: 'BAD!' }, 'x', 5, []]) { j = await send(gk, '333', 1500, { g }); assert.equal(j.runs[0].ok, true); assert.equal(j.runs[0].game, undefined); }
  j = await send(gk, 'free', 5000, { g: { k: 'surv', c: 0, id: 'gidfree' } }); assert.equal(j.runs[0].game, undefined, 'no games on Practice');
  j = await playGame(gk, 'cup', 'silver', 'cyc', 'WWWW'); assert.equal(j.player.st.cups.silver, 1); assert.equal(j.player.st.bots[16], undefined, 'a locked bot raced in a cup is not beaten');
  // one tie in the middle, DNF loses, too fast changes nothing
  { const g = newGame('surv', 0, 'abcd', '333'); assert.equal(gameStep(g, { rid: 'a', ms: 1, ok: false, dnf: false }), g); assert.ok(gameStep(g, { rid: 'a', ms: 1, ok: false, dnf: true }).over); assert.equal(gameStep(g, { rid: 'a', ms: survMs('333', 1), ok: true }).w, 1); }
  j = await playGame(gk, 'surv', 0, '66', 'WWWWWL'); assert.equal(j.player.st.surv['66'], 5); assert.ok(j.earned.length === 0 && j.player.ach.surv_5); j = await playGame(gk, 'surv', 0, '66', 'WL'); assert.equal(j.player.st.surv['66'], 5, 'record kept');
  for (const f of BOARD_FORMATS) { assert.equal(survMs(f, 1), BOT_TIMES[f][1] * 1000); assert.ok(survMs(f, 15) > M.FORMATS.find(x => x.id === f).min, 'round 15 can be played in ' + f); }
  j = await playGame(gk, 'boss', 14, '333', '').catch(() => null); j = await send(gk, '333', 1500, { g: { k: 'boss', c: 14, id: 'gidboss' } }); assert.equal(j.runs[0].game, undefined, 'a locked boss cannot be battled');
  await db.prepare("UPDATE players SET ach = json_set(ach, '$.alpha_ready', 1) WHERE id = ?1").bind(gk.slice(0, 32)).run();
  j = await playGame(gk, 'boss', 14, '333', 'WLWLL'); assert.deepEqual(j.player.st.boss, {}); j = await playGame(gk, 'boss', 14, '333', 'WLWLW'); assert.equal(j.player.st.boss[14], 1); assert.ok(j.earned.includes('boss_1') && j.earned.includes('boss_alpha'));
  // Survival boards: everyone, friends, hidden from one friend, off the Everyone board
  const lk = await mk('Lena', '8.8.9.2'); await playGame(lk, 'surv', 0, '66', 'WWL'); const surv = async (k, scope) => (await call('board?by=surv&f=66' + (scope || ''), { key: k })).j;
  j = await surv(lk); assert.deepEqual(j.rows.map(r => [r.rank, r.name, r.n, r.me]), [[1, 'Gamer', 5, false], [2, 'Lena', 2, true]]); assert.deepEqual(j.mine, { rank: 2, n: 2 }); assert.equal(j.players, 2); assert.ok(j.rows.every(r => !r.code && !r.pid));
  assert.equal((await call('board?by=surv&f=free')).status, 400); assert.equal((await call('board?by=surv&f=66&scope=friends')).status, 401); assert.equal((await call('board?by=surv&f=66')).j.mine, null);
  assert.deepEqual((await surv(lk, '&scope=friends')).rows.map(r => r.name), ['Lena']);
  const code = async k => (await call('friends', { key: k })).j.code, gc = await code(gk), lc = await code(lk);
  x = await call('chals/send', { key: gk, body: { code: lc, f: '66' } }); assert.equal(x.j.error, 'not_friends', 'only friends can be challenged');
  await call('friends/add', { key: lk, body: { code: gc } }); await call('friends/answer', { key: gk, body: { code: lc, yes: true } });
  assert.deepEqual((await surv(lk, '&scope=friends')).rows.map(r => r.name), ['Gamer', 'Lena']);
  await call('friends/see', { key: gk, body: { code: lc, see: false } }); assert.deepEqual((await surv(lk)).rows.map(r => r.name), ['Lena']); assert.equal((await surv(lk)).mine.rank, 1); assert.deepEqual((await surv(lk, '&scope=friends')).rows.map(r => r.name), ['Lena']); await call('friends/see', { key: gk, body: { code: lc, see: true } });
  await call('friends/everyone', { key: gk, body: { on: false } }); assert.deepEqual((await surv(lk)).rows.map(r => r.name), ['Lena']); assert.equal((await surv(gk)).off, true); await call('friends/everyone', { key: gk, body: { on: true } });
  // challenges
  assert.equal((await call('chals')).status, 401); x = await call('chals/send', { key: gk, body: { code: lc, f: 'free' } }); assert.equal(x.status, 400); x = await call('chals/send', { key: lk, body: { code: gc, f: 'cyc' } }); assert.equal(x.j.error, 'no_time');
  await send(gk, '363', 5000); await send(gk, '363', 7000); x = await call('chals/send', { key: gk, body: { code: lc, f: '363', which: 'last', ms: 1 } }); assert.equal(x.j.ms, 7000, 'the time comes from the server'); x = await call('chals/send', { key: gk, body: { code: lc, f: '363' } }); assert.equal(x.j.ms, 5000);
  await call('chals/send', { key: gk, body: { code: lc, f: '333' } }); x = await call('chals/send', { key: gk, body: { code: lc, f: '333' } }); assert.equal(x.j.error, 'chal_full'); assert.equal((await call('me', { key: lk })).j.chals, 3);
  x = await call('chals', { key: lk }); assert.ok(x.j.waiting.every(c => c.name === 'Gamer' && c.left === 3 && !JSON.stringify(c).includes(gk.slice(0, 32)))); const [slow, fast, third] = [x.j.waiting.find(c => c.ms === 7000), x.j.waiting.find(c => c.ms === 5000), x.j.waiting.find(c => c.f === '333')];
  j = await send(lk, '363', 7001, { ch: slow.id }); assert.deepEqual(j.runs[0].chal, { won: false, left: 2 }); j = await send(lk, '363', 900, { ch: slow.id }); assert.equal(j.runs[0].chal, undefined, 'a slip is not a try'); j = await send(lk, '66', 5000, { ch: slow.id }); assert.equal(j.runs[0].chal, undefined, 'wrong pattern');
  j = await send(gk, '363', 5000, { ch: slow.id }); assert.equal(j.runs[0].chal, undefined, 'only the friend it was sent to'); j = await send(lk, '363', 5000, { ch: slow.id, pen: 2000 }); assert.deepEqual(j.runs[0].chal, { won: true, left: 0 }, 'a tie with +2 wins'); assert.ok(j.earned.includes('chal_1'));
  for (const left of [2, 1, 0]) { j = await send(lk, '363', 6000, { ch: fast.id, dnf: left === 1 }); assert.deepEqual(j.runs[0].chal, { won: false, left }); } j = await send(lk, '363', 3000, { ch: fast.id }); assert.equal(j.runs[0].chal, undefined, 'no 4th try');
  x = await call('chals/no', { key: gk, body: { id: third.id } }); assert.equal((await call('me', { key: lk })).j.chals, 1, 'the sender cannot refuse it for them'); await call('chals/no', { key: lk, body: { id: third.id } });
  x = await call('me', { key: gk }); assert.deepEqual(x.j.results.map(r => [r.name, r.f, r.beaten]).sort(), [['Lena', '363', false], ['Lena', '363', true]]); assert.ok(!/7000|ms/.test(JSON.stringify(x.j.results)), 'no times in the news');
  assert.deepEqual((await call('chals', { key: gk })).j.sent.map(c => c.res).sort(), [0, 1, 2], 'a "no thanks" looks like waiting');
  await call('friends/see', { key: lk, body: { code: gc, see: false } }); assert.deepEqual((await call('me', { key: gk })).j.results, [], 'a friend who hides scores gives no results'); assert.deepEqual((await call('chals', { key: gk })).j.sent.map(c => c.res), [0, 0, 0]); await call('friends/see', { key: lk, body: { code: gc, see: true } });
  await call('chals/seen', { key: gk, body: {} }); assert.deepEqual((await call('me', { key: gk })).j.results, []);
  await call('friends/remove', { key: lk, body: { code: gc } }); assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM chals').first()).n, 0, 'gone when they stop being friends');
  // daily: every kind can be done; the server counts it once, whatever the clock says
  for (let i = 0; i < 60; i++) { const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), all = Array.from({ length: 12 }, (_, k) => dailyFor(day, k)); assert.deepEqual(all[0], dailyFor(day), 'the first one is the daily challenge'); for (let k = 0; k < 12; k++) { const G = all[k]; assert.deepEqual(G, dailyFor(day, k)); assert.ok(!k || G.kind !== all[k - 1].kind, 'the next one is a different kind'); assert.ok(BOARD_FORMATS.includes(G.f) && G.n > 0 && G.text.length < 60); if (G.t) assert.ok(G.t > 6000, 'a beginner can do it: ' + G.text); if (G.bot) assert.ok(botById(G.bot).s <= 6.5); } }
  assert.equal(new Set(Array.from({ length: 5 }, (_, i) => dailyFor('2027-03-0' + (i + 1)).kind)).size, 5);
  { const day = new Date().toISOString().slice(0, 10), dk = await mk('Daisy', '8.8.9.3'); let G = dailyFor(day); const go = async (i, d) => { const r = rid(), bot = G.bot || 1, f = G.kind === 'mix' ? BOARD_FORMATS[i % 5] : G.f; return send(dk, f, G.t ? G.t - 1 : botRace(botById(bot), f, r).ms, { b: bot }, d, r); };
    let p, done = 0; for (let i = 0; i < G.n; i++) { p = await go(i, day); if (p.runs[0].daily) done++; assert.deepEqual([p.player.st.daily.i, p.player.st.daily.n], i + 1 < G.n ? [0, i + 1] : [1, 0], G.text); } assert.equal(done, 1); assert.equal(p.player.st.dailies, 1); assert.ok(p.earned.includes('daily_1')); assert.deepEqual(p.runs[0].daily, { more: false, xp: M.XP_DAILY, gold: M.GOLD.daily });
    // the next one is there at once, and the one after that; only the first counts as the daily one
    for (let k = 1; k < 4; k++) { G = dailyFor(day, k); let d; for (let i = 0; i < 12 && !d; i++) { p = await go(i, day); d = p.runs[0].daily; } assert.deepEqual(d, { more: true, xp: M.XP_MORE, gold: M.GOLD.more }, G.text); assert.deepEqual([p.player.st.daily.i, p.player.st.dailies, p.player.st.dailyAll, p.player.st.spree], [k + 1, 1, k + 1, k + 1]); }
    // someone who had finished today's one before v0.18 gets the next one too, and keeps their count
    await db.prepare("UPDATE players SET st = json_remove(json_set(st, '$.dailies', 6, '$.daily', json(?2)), '$.dailyAll', '$.spree') WHERE id = ?1").bind(dk.slice(0, 32), JSON.stringify({ day, n: 3, parts: [], done: true })).run();
    G = dailyFor(day, 1); { let d; for (let i = 0; i < 12 && !d; i++) { p = await go(i, day); d = p.runs[0].daily; } assert.equal(d.more, true); assert.deepEqual([p.player.st.daily.i, p.player.st.dailies, p.player.st.dailyAll], [2, 6, 7]); }
    p = await go(0, '2027-12-25'); assert.equal(p.player.st.daily.day, day, 'a day far ahead does not count'); p = await go(0, '2026-01-01'); assert.equal(p.player.st.daily.day, day); }
  // ghost: counts when a run beats their own best
  await send(lk, '1101', 9000, { gh: 1 }); assert.equal((await me(lk)).st.ghosts, 0, 'nothing to beat yet'); await send(lk, '1101', 9000, { gh: 1 }); assert.equal((await me(lk)).st.ghosts, 0); j = await send(lk, '1101', 8999, { gh: 1 }); assert.equal(j.player.st.ghosts, 1); assert.ok(j.earned.includes('ghost_1'));
  // gear by level; a locked or made-up item is left out; an update without gear keeps it
  const nk = await mk('Newbie', '8.8.9.4'); x = await call('player/update', { key: nk, body: { name: 'Newbie', avatar: look, gear: { cups: 'neon', table: 'night', dance: 'zzz', x: 1 } } }); assert.deepEqual(x.j.player.st.gear, { table: 'night' });
  await db.prepare('UPDATE players SET xp = 999999 WHERE id = ?1').bind(nk.slice(0, 32)).run(); await call('player/update', { key: nk, body: { name: 'Newbie', avatar: look, gear: { cups: 'neon', dance: 'flip' } } }); await call('player/update', { key: nk, body: { name: 'Newb', avatar: look } }); assert.deepEqual((await me(nk)).st.gear, { cups: 'neon', dance: 'flip' });
  for (const k of Object.keys(GEAR)) { assert.equal(GEAR[k][0].lv, 1); assert.equal(new Set(GEAR[k].map(x => x.id)).size, GEAR[k].length); }
  // a player saved before games existed
  await db.prepare("UPDATE players SET st = json_remove(st, '$.game', '$.cups', '$.boss', '$.surv', '$.daily', '$.dailies', '$.ghosts', '$.chals', '$.gear') WHERE id = ?1").bind(nk.slice(0, 32)).run(); j = await playGame(nk, 'cup', 'bronze', '333', 'WWWW'); assert.equal(j.player.st.cups.bronze, 1, 'older player can play');
}
// ---------- gold, the Store and deleting a saved time ----------
{
  const M = await import('../workers/meta.js'), { SHOP, GEAR, CUPS, GOLD, botById, botRace, botXp, botGold, achGold, levelFor, cupOpen } = M;
  let n = 0; const rid = () => 'gold' + (++n), mk = async (name, ip) => (await call('player/new', { ip, body: { name, avatar: look } })).j.key, me = async k => (await call('me', { key: k })).j.player;
  const send = async (k, f, ms, day, extra, r) => (await call('runs', { key: k, body: { runs: [run(r || rid(), f, ms, day, extra)] } })).j, buy = (k, id) => call('store/buy', { key: k, body: { id } }), del = (k, r) => call('runs/delete', { key: k, body: { rid: r } });
  const give = (k, g) => db.prepare("UPDATE players SET st = json_set(st, '$.gold', ?2) WHERE id = ?1").bind(k.slice(0, 32), g).run();
  // the list: ids once each, every item points to something real that points back
  assert.equal(new Set(SHOP.map(s => s.id)).size, SHOP.length);
  for (const s of SHOP) { assert.ok(Number.isInteger(s.cost) && s.cost > 0 && s.name.length < 20, s.id); if (s.kind === 'bot') assert.equal(botById(s.bot).shop, s.id); if (s.kind === 'cup') assert.equal(CUPS.find(c => c.id === s.cup).shop, s.id); if (s.kind === 'gear') assert.equal(GEAR[s.gear].find(g => g.id === s.value).shop, s.id); if (s.kind === 'look') assert.ok(!UNLOCKS.some(u => u.key === s.key && u.value === s.value)); }
  assert.deepEqual([...Object.values(GEAR).flat(), ...CUPS, ...M.BOTS].filter(q => q.shop).map(q => q.shop).sort(), SHOP.filter(s => ['gear', 'cup', 'bot'].includes(s.kind)).map(s => s.id).sort());
  // earning: first run of a day, trophies, and levels once each
  const g = await mk('Goldie', '8.8.7.1'); assert.equal((await me(g)).gold, 0);
  let j = await send(g, '333', 9000, '2026-12-14'), lvl = j.player.level - 1; assert.equal(j.player.gold, GOLD.day + j.earned.reduce((s, id) => s + achGold(ACH.find(a => a.id === id)), 0) + GOLD.level * lvl); assert.equal(j.levelGold, GOLD.level * lvl);
  { let r = rid(), a = j.player; j = await send(g, '333', botRace(botById(3), '333', r).ms, '2026-12-14', { b: 3 }, r); assert.ok(j.runs[0].race.first); const extra = j.earned.reduce((s, id) => s + achGold(ACH.find(q => q.id === id)), 0) + j.levelGold + (j.player.st.pbs - a.st.pbs) * GOLD.pb; assert.equal(j.player.gold - a.gold, botGold(botById(3), true) + extra); }
  // buying: signed in, real item, enough gold, once only, and never twice for one lot of gold
  assert.equal((await call('store/buy', { body: { id: 'acc_party' } })).status, 401); assert.equal((await buy(g, 'nope')).j.error, 'no_item'); await give(g, 100);
  x = await buy(g, 'sh_lion'); assert.equal(x.j.error, 'no_gold'); assert.equal(x.j.player.gold, 100); assert.equal((await call('player/update', { key: g, body: { avatar: Object.assign({}, look, { acc: 'party' }) } })).status, 403, 'not bought yet');
  { const two = await Promise.all([buy(g, 'acc_catears'), buy(g, 'acc_propeller'), buy(g, 'acc_catears')]); assert.equal(two.filter(t => t.status === 200).length, 1, '60 + 80 does not fit in 100'); }
  await give(g, 1000); const before = (await me(g)).gold; x = await buy(g, 'acc_party'); assert.equal(x.j.player.gold, before - 40); assert.equal(x.j.player.st.own.acc_party, 1); assert.equal((await buy(g, 'acc_party')).j.error, 'have_it'); assert.equal((await me(g)).gold, before - 40, 'not paid twice');
  assert.equal((await call('player/update', { key: g, body: { avatar: Object.assign({}, look, { acc: 'party' }) } })).status, 200); assert.equal((await call('player/new', { ip: '8.8.7.9', body: { name: 'Cheat', avatar: Object.assign({}, look, { acc: 'halo' }) } })).status, 403);
  // a Store bot, cup and gear are refused until bought
  await give(g, 5000); let r = rid(); j = await send(g, '333', 3000, '2026-12-14', { b: 22 }, r); assert.equal(j.runs[0].race, undefined); await buy(g, 'bot_22'); j = await send(g, '333', 3000, '2026-12-14', { b: 22 }); assert.deepEqual(j.runs[0].race, { b: 22, won: true, first: true });
  assert.ok(!cupOpen(CUPS.find(c => c.id === 'treasure'), j.player.st)); j = await send(g, '333', 1500, '2026-12-14', { g: { k: 'cup', c: 'treasure', id: 'tcup1' } }); assert.equal(j.runs[0].game, undefined); await buy(g, 'cup_treasure'); const g0 = (await me(g)); for (let i = 0; i < 4; i++) j = await send(g, '333', 1500, '2026-12-14', { g: { k: 'cup', c: 'treasure', id: 'tcup2' } }); assert.ok(j.runs[0].game.won && j.earned.includes('cup_treasure')); assert.ok(j.player.gold >= g0.gold + 35 + 60);
  x = await call('player/update', { key: g, body: { gear: { cups: 'dragon', dance: 'disco' } } }); assert.deepEqual(x.j.player.st.gear, {}); await buy(g, 'dance_disco'); x = await call('player/update', { key: g, body: { gear: { cups: 'dragon', dance: 'disco' } } }); assert.deepEqual(x.j.player.st.gear, { dance: 'disco' });
  assert.equal(JSON.parse((await db.prepare('SELECT st FROM players WHERE id = ?1').bind(g.slice(0, 32)).first()).st).own, undefined, 'what is owned lives in its own table');
  // someone from before gold gets it for the trophies they already have, once, also when the Store is the first thing they use
  const o = await mk('Oldie', '8.8.7.2'); await send(o, '333', 9000, '2026-12-14'); await db.prepare("UPDATE players SET st = json_remove(st, '$.gold', '$.lvGold') WHERE id = ?1").bind(o.slice(0, 32)).run();
  const og = (await me(o)).gold; assert.ok(og > 0); assert.equal((await buy(o, 'sh_lion')).j.error, 'no_gold'); assert.equal((await me(o)).gold, og); j = await send(o, '333', 9500, '2026-12-14'); assert.equal(j.player.gold, og);
  // ---- deleting ----
  const d = await mk('Delia', '8.8.7.3'), day = new Date().toISOString().slice(0, 10), rows = async rg => (await call('board?f=333&range=' + rg)).j.rows.filter(q => q.name === 'Delia').map(q => q.ms);
  await send(d, '333', 9000, day, {}, 'keep1'); const was = await me(d); j = await send(d, '333', 2500, day, {}, 'oops1'); assert.ok(j.earned.includes('s333_3') || j.earned.some(id => id.startsWith('s333_')), 'a wrong time earns trophies'); assert.deepEqual(await rows('all'), [2500]); assert.deepEqual(await rows('week'), [2500]);
  assert.equal((await call('runs/delete', { body: { rid: 'oops1' } })).status, 401); assert.equal((await del(g, 'oops1')).j.gone, false, 'only your own'); assert.deepEqual(await rows('all'), [2500]); assert.equal((await del(d, "x' OR 1")).status, 400);
  assert.deepEqual((await call('runs?f=333', { key: d })).j.runs.map(q => q.rid), ['oops1', 'keep1']); assert.equal((await call('runs?f=333')).status, 401);
  x = await del(d, 'oops1'); assert.equal(x.j.gone, true); assert.deepEqual(await rows('all'), [9000]); assert.deepEqual(await rows('week'), [9000]);
  { const p = x.j.player; assert.equal(p.st.best['333'], 9000); assert.equal(p.st.runs, 1); assert.equal(p.st.pbs, 0); assert.ok(x.j.lost.some(id => id.startsWith('s333_'))); for (const id of x.j.lost) assert.ok(!p.ach[id]); const kept = Object.keys(p.ach).filter(id => !was.ach[id]), up = kept.reduce((s, id) => s + ACH.find(a => a.id === id).xp, 0); assert.equal(p.xp, was.xp + up, 'the XP it gave is gone'); }
  assert.equal((await del(d, 'oops1')).j.gone, false, 'twice is harmless'); assert.equal((await me(d)).xp, x.j.player.xp);
  // delete and send again, over and over, gives nothing extra
  { const a = await me(d); for (let i = 0; i < 5; i++) { r = 'loop' + i; await send(d, '333', botRace(botById(3), '333', r).ms, day, { b: 3 }, r); await del(d, r); } const b = await me(d), more = Object.keys(b.ach).filter(id => !a.ach[id]).map(id => ACH.find(q => q.id === id)); assert.equal(b.xp - a.xp, more.reduce((s, q) => s + q.xp, 0)); assert.ok(b.gold - a.gold <= more.reduce((s, q) => s + achGold(q), 0) + GOLD.level * (b.st.lvGold - a.st.lvGold)); assert.equal(b.st.raceWins, a.st.raceWins); assert.equal(b.st.bots[3], undefined); }
  // the last time in a pattern: off the boards altogether; the day's last run takes the day bonus with it
  await send(d, '66', 8000, day, {}, 'only66'); x = await del(d, 'only66'); assert.equal(x.j.player.st.best['66'], undefined); assert.ok(x.j.lost.includes('fmt_66')); assert.equal((await call('board?f=66&range=all')).j.rows.some(q => q.name === 'Delia'), false);
  x = await del(d, 'keep1'); assert.equal(x.j.player.st.days, 0); assert.deepEqual(await rows('all'), []);
  // average of 5 is worked out again
  for (const [i, ms] of [5000, 5100, 5200, 5300, 5400, 1500].entries()) await send(d, '333', ms, day, {}, 'avg' + i); assert.equal((await me(d)).st.ao5['333'], 5200); x = await del(d, 'avg5'); assert.equal(x.j.player.st.ao5['333'], 5200); x = await del(d, 'avg4'); assert.equal(x.j.player.st.ao5['333'], undefined);
  // gold already spent is not owed: it stops at nothing, and the item stays
  { const s = await mk('Spendy', '8.8.7.4'); await send(s, '333', 2500, day, {}, 'big1'); const had = (await me(s)).gold; assert.ok(had >= 50); await buy(s, 'sh_fox'); x = await del(s, 'big1'); assert.ok(x.j.player.gold >= 0); assert.equal(x.j.player.st.own.sh_fox, 1); }
  // a look that a lost trophy had opened comes off; a run saved before v0.18 can be deleted too
  { const u = UNLOCKS.find(q => M.fromTimes(q.ach)); if (u) { await db.prepare('UPDATE players SET avatar = ?2, ach = ?3, st = json_set(st, ?4, 1) WHERE id = ?1').bind(d.slice(0, 32), JSON.stringify(Object.assign({}, look, { [u.key]: u.value })), JSON.stringify({ [u.ach]: 5 }), '$.x').run(); await send(d, '363', 9000, day, {}, 'zz01'); x = await del(d, 'zz01'); assert.notEqual(x.j.player.avatar[u.key], u.value); } }
  await send(d, '363', 9000, day, {}, 'pre18'); await db.prepare("DELETE FROM runfx WHERE rid = 'pre18'").run(); x = await del(d, 'pre18'); assert.equal(x.j.gone, true); assert.equal(x.j.player.st.best['363'], undefined);
}
// ---- the storyline save (v0.19): the newest wins, only its owner sees it, and it gives nothing ----
{
  const mk = async (name, ip) => (await call('player/new', { ip, body: { name, avatar: look } })).j.key;
  const a = await mk('Storya', '8.8.9.1'), b = await mk('Storyb', '8.8.9.2'), post = (key, d) => call('story', { key, body: { d } });
  assert.equal((await call('story', {})).status, 401); assert.equal((await call('story', { key: a })).j.d, null);
  assert.equal((await post(a, { v: 1, n: 5, lv: 3 })).j.kept, true); assert.deepEqual((await call('story', { key: a })).j.d, { v: 1, n: 5, lv: 3 });
  assert.equal((await post(a, { v: 1, n: 5, lv: 1 })).j.kept, false, 'the same number is not newer'); assert.equal((await post(a, { v: 1, n: 4, lv: 1 })).j.n, 5); assert.equal((await call('story', { key: a })).j.d.lv, 3);
  assert.equal((await post(a, { v: 1, n: 6, lv: 4 })).j.n, 6); assert.equal((await call('story', { key: b })).j.d, null, 'nobody else’s');
  for (const bad of [null, [], 'x', { n: 0 }, { n: 1.5 }, { lv: 2 }, { n: 1e12 }]) assert.equal((await post(a, bad)).status, 400);
  assert.equal((await post(a, { n: 9, junk: 'x'.repeat(7000) })).status, 413);
  const p = (await call('me', { key: a })).j.player; assert.equal(p.xp, 0); assert.equal(p.st.story, undefined);
}
// rate limit on new players
let last; for (let i = 0; i < 8; i++) last = await call('player/new', { ip: '7.7.7.7', body: { name: 'Kid' + i, avatar: look } });
assert.equal(last.status, 429);
console.log('server tests: all passed');
