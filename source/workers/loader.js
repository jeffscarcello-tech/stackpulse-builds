// StackPulse site Worker (loader) — serves the app installed in D1 by stackpulse-updater,
// plus players, runs, leaderboards and achievements (rules in meta.js, shared with the app).
import { FORMATS, BOARD_FORMATS, MAX_RUN_MS, ACH, XP_RUN, XP_CLEAN, XP_PB, XP_DAY, levelFor, lookLockedBy, botById, botUnlocked, botRace, botXp, botGold, botsBeaten, CLOSE_MS, newGame, gameOk, gameStep, cupById, cupOpen, newDaily, fixDaily, dailyStep, XP_DAILY, XP_MORE, XP_AGAIN, cleanGear, CHAL_TRIES, GOLD, achGold, bossGold, shopById, unlockedLook, fromTimes, fromRank } from './meta.js';
// ---------- Settings ----------
const LOADER = 'l13';                 // loader version (shown in /api/health)
const APP_KIND = 'stackpulse';       // only StackPulse app files can be installed here
const ADMIN_MAX_TRIES = 5;           // wrong admin passwords before that network address is locked out
const ADMIN_LOCK_MIN = 30;           // lockout length in minutes
const NEW_PLAYERS_PER_HOUR = 6;      // new players one network address may make per hour
const NEW_PLAYERS_PER_DAY = 20;      // ... and per day
const RUNS_PER_DAY = 1500;           // most runs one player can send in a day
const STORY_SAVES_PER_DAY = 2000;    // most storyline saves one player can send in a day
const DELETES_PER_DAY = 300;         // most saved times one player can delete in a day
const BOARD_SIZE = 50;               // rows on each leaderboard
const MAX_FRIENDS = 100;             // friends per player
const FRIEND_ADDS_PER_DAY = 40;      // friend codes one player may try per day
const CHALS_PER_DAY = 30;            // challenges one player may send per day
const CHALS_OPEN = 3;                // challenges that can wait between the same two friends, each way
const CHAL_DAYS = 14;                // a challenge nobody plays goes away after this
const MAX_ASKS = 30;                 // friend requests that can wait for one player
// -------------------------------

let appCache = null, appChecked = 0;
async function ensure(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS appmeta (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS apppart (ver TEXT NOT NULL, i INTEGER NOT NULL, d TEXT NOT NULL, PRIMARY KEY (ver, i))').run();
}
const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/* ---------- app files ---------- */
async function loadApp(db) {
  if (appCache && Date.now() - appChecked < 15000) return appCache;
  await ensure(db);
  const m = await db.prepare("SELECT v FROM appmeta WHERE k = 'cur'").first();
  appChecked = Date.now();
  if (!m) return (appCache = null);
  const cur = JSON.parse(m.v);
  if (appCache && appCache.ver === cur.ver) return appCache;
  const rows = (await db.prepare('SELECT d FROM apppart WHERE ver = ?1 ORDER BY i').bind(cur.ver).all()).results || [];
  if (rows.length !== cur.n) return appCache;
  try { const b = JSON.parse(rows.map(r => r.d).join('')); b.ver = cur.ver; appCache = b; } catch (e) {}
  return appCache;
}
const b64bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const NOFRAME = { 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "frame-ancestors 'none'" };
const res = (body, type, extra) => new Response(body, { headers: Object.assign({ 'Content-Type': type, 'Cache-Control': 'no-cache' }, extra || {}) });

/* ---------- players, runs, boards ---------- */
let tablesReady = false;
async function tables(db) {
  if (tablesReady) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, sh TEXT NOT NULL, name TEXT NOT NULL, avatar TEXT NOT NULL, xp INTEGER NOT NULL DEFAULT 0, st TEXT NOT NULL, ach TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, seen INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS runs (pid TEXT NOT NULL, rid TEXT NOT NULL, f TEXT NOT NULL, ms INTEGER NOT NULL, pen INTEGER NOT NULL, dnf INTEGER NOT NULL, ok INTEGER NOT NULL, at INTEGER NOT NULL, sat INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY (pid, rid))'),
    db.prepare('CREATE INDEX IF NOT EXISTS runs_week ON runs (f, ok, sat)'),
    db.prepare('CREATE TABLE IF NOT EXISTS bests (pid TEXT NOT NULL, f TEXT NOT NULL, ms INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (pid, f))'),
    db.prepare('CREATE INDEX IF NOT EXISTS bests_f ON bests (f, ms)'),
    db.prepare('CREATE TABLE IF NOT EXISTS ratelimit (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (a, b))'),
    db.prepare('CREATE TABLE IF NOT EXISTS fcodes (code TEXT PRIMARY KEY, pid TEXT NOT NULL UNIQUE)'),
    /* fasks: a asked to be b's friend (st 0 waiting, 1 b said no, 2 b said no and a took it back). fhide: a keeps their scores from b. offboard: not on the Everyone board. */
    db.prepare('CREATE TABLE IF NOT EXISTS fasks (a TEXT NOT NULL, b TEXT NOT NULL, st INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, PRIMARY KEY (a, b))'),
    db.prepare('CREATE INDEX IF NOT EXISTS fasks_b ON fasks (b, st)'),
    db.prepare('CREATE TABLE IF NOT EXISTS fhide (a TEXT NOT NULL, b TEXT NOT NULL, PRIMARY KEY (a, b))'),
    db.prepare('CREATE TABLE IF NOT EXISTS offboard (pid TEXT PRIMARY KEY)'),
    /* survs: most Survival rounds cleared. chals: a sent b one of their times to beat (tries used; res 0 waiting, 1 b beat it, 2 b did not, 3 b said no thanks; seen: a was told). */
    db.prepare('CREATE TABLE IF NOT EXISTS survs (pid TEXT NOT NULL, f TEXT NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (pid, f))'),
    db.prepare('CREATE INDEX IF NOT EXISTS survs_f ON survs (f, n)'),
    db.prepare('CREATE TABLE IF NOT EXISTS chals (id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, f TEXT NOT NULL, ms INTEGER NOT NULL, at INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0, res INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE INDEX IF NOT EXISTS chals_b ON chals (b, res)'),
    db.prepare('CREATE INDEX IF NOT EXISTS chals_a ON chals (a, res)'),
    /* runfx: what a run gave (JSON: x XP, g gold, pb, gh, b bot beaten, c close win), so deleting it can take the same back. owned: Store items and what was paid; gold left = st.gold - the sum of cost. */
    db.prepare('CREATE TABLE IF NOT EXISTS runfx (pid TEXT NOT NULL, rid TEXT NOT NULL, d TEXT NOT NULL, PRIMARY KEY (pid, rid))'),
    db.prepare('CREATE TABLE IF NOT EXISTS owned (pid TEXT NOT NULL, item TEXT NOT NULL, cost INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (pid, item))'),
    /* stories: a copy of each player's storyline save (the app makes and reads it; here it is only text). n goes up with every save. */
    db.prepare('CREATE TABLE IF NOT EXISTS stories (pid TEXT PRIMARY KEY, n INTEGER NOT NULL, d TEXT NOT NULL, at INTEGER NOT NULL)')
  ]);
  tablesReady = true;
}
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('stackpulse:' + t)))].map(b => b.toString(16).padStart(2, '0')).join('');
async function hit(db, k, max, ms) {   // true when over the limit
  const now = Date.now(), r = await db.prepare('SELECT n, until FROM ratelimit WHERE k = ?1').bind(k).first();
  if (!r || r.until < now) { await db.prepare('INSERT OR REPLACE INTO ratelimit (k, n, until) VALUES (?1, 1, ?2)').bind(k, now + ms).run(); return false; }
  if (r.n >= max) return true;
  await db.prepare('UPDATE ratelimit SET n = n + 1 WHERE k = ?1').bind(k).run(); return false;
}
/* names: short, plain, and nothing rude (children use this) */
const BAD = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'penis', 'vagina', 'sex', 'porn', 'nigg', 'fag', 'slut', 'whore', 'rape', 'nazi', 'hitler', 'kill', 'die', 'butt', 'poop', 'pee', 'damn', 'hell', 'crap', 'bastard', 'asshole', 'arse', 'retard', 'kys', 'boob', 'tits', 'anal', 'cum', 'wank', 'twat', 'piss'];
function cleanName(v) {
  const n = String(v || '').replace(/[\u0000-\u001f<>"\x60\\]/g, '').replace(/\s+/g, ' ').trim();
  if (n.length < 2 || n.length > 16) return { err: 'name_length' };
  if (!/^[\p{L}\p{N} ._'-]+$/u.test(n)) return { err: 'name_chars' };
  const flat = n.toLowerCase().replace(/0/g, 'o').replace(/1|!/g, 'i').replace(/3/g, 'e').replace(/4|@/g, 'a').replace(/5|\$/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '');
  if (BAD.some(w => w.length > 3 ? flat.includes(w) : new RegExp('(^|[^a-z])' + w + '([^a-z]|$)').test(n.toLowerCase()))) return { err: 'name_rude' };
  return { name: n };
}
const LOOK_KEYS = { body: ['girl', 'boy'], skin: 8, hairStyle: 'str', hairColor: 15, eyes: 6, glasses: 'str', height: ['short', 'average', 'tall'], top: 'str', topColor: 14, bottom: 'str', pants: 10, acc: 'str', accColor: 14, freckles: 'bool', num: 100 };
function cleanLook(l) {
  if (!l || typeof l !== 'object') return null;
  const o = {};
  for (const [k, t] of Object.entries(LOOK_KEYS)) {
    const v = l[k];
    if (Array.isArray(t)) { if (!t.includes(v)) return null; o[k] = v; }
    else if (t === 'str') { if (typeof v !== 'string' || !/^[a-z]{2,12}$/.test(v)) return null; o[k] = v; }
    else if (t === 'bool') o[k] = !!v;
    else { if (!Number.isInteger(v) || v < 0 || v >= t) return null; o[k] = v; }
  }
  return o;
}
const KEY_RE = /^([a-f0-9]{32})\.([a-f0-9]{32,64})$/;
async function auth(request, db) {
  const m = KEY_RE.exec(request.headers.get('X-Player') || '');
  if (!m) return null;
  await tables(db);
  const p = await db.prepare('SELECT * FROM players WHERE id = ?1').bind(m[1]).first();
  if (!p || p.sh !== await sha(m[2])) return null;
  return p;
}
/* a player's stats with every field there. Someone from before gold gets the gold for the trophies they already have. */
function statsOf(p) {
  const raw = JSON.parse(p.st), st = Object.assign(blankStats(), raw);
  if (raw.gold == null) { const ach = JSON.parse(p.ach); st.gold = ACH.reduce((n, a) => n + (ach[a.id] ? achGold(a) : 0), 0); st.lvGold = levelFor(p.xp).level; }
  return st;
}
async function ownedBy(db, pid) {
  const rows = (await db.prepare('SELECT item, cost FROM owned WHERE pid = ?1').bind(pid).all()).results || [];
  return { own: Object.fromEntries(rows.map(r => [r.item, 1])), spent: rows.reduce((n, r) => n + r.cost, 0) };
}
async function pub(db, id) {
  const p = await db.prepare('SELECT * FROM players WHERE id = ?1').bind(id).first(), { own, spent } = await ownedBy(db, id);
  const st = Object.assign(statsOf(p), { own }), ach = JSON.parse(p.ach), lv = levelFor(p.xp);
  return { gold: Math.max(0, st.gold - spent), id: p.id, name: p.name, avatar: JSON.parse(p.avatar), xp: p.xp, level: lv.level, into: lv.into, need: lv.need, st, ach };
}
const blankStats = () => ({ runs: 0, days: 0, streak: 0, bestStreak: 0, lastDay: null, today: 0, pbs: 0, clean: 0, bestClean: 0, best: {}, fmts: {}, ao5: {}, rank: {}, hr: null, races: 0, raceWins: 0, raceRow: 0, bestRow: 0, bots: {}, wonF: {}, close: 0, game: null, cups: {}, boss: {}, surv: {}, daily: null, dailies: 0, ghosts: 0, chals: 0, gear: {}, dailyAll: 0, spree: 0, gold: 0, lvGold: 1 });
const dayBefore = d => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); };
const fmtOf = id => FORMATS.find(f => f.id === id);
async function body(request) { try { const t = await request.text(); if (t.length > 200000) return null; return JSON.parse(t); } catch (e) { return null; } }

async function newPlayer(request, env) {
  const db = env.DB; await tables(db);
  const b = await body(request); if (!b) return json({ error: 'bad_request' }, 400);
  const nm = cleanName(b.name); if (nm.err) return json({ error: nm.err }, 400);
  const look = cleanLook(b.avatar); if (!look) return json({ error: 'bad_avatar' }, 400);
  if (lookLockedBy(look, {})) return json({ error: 'locked', ach: lookLockedBy(look, {}) }, 403);
  const ip = request.headers.get('CF-Connecting-IP') || 'x';
  if (await hit(db, 'np1:' + ip, NEW_PLAYERS_PER_HOUR, 3600000) || await hit(db, 'np24:' + ip, NEW_PLAYERS_PER_DAY, 86400000)) return json({ error: 'slow_down' }, 429);
  const id = hex(16), secret = hex(32), now = Date.now();
  await db.prepare('INSERT INTO players (id, sh, name, avatar, xp, st, ach, created, seen) VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6, ?7, ?7)').bind(id, await sha(secret), nm.name, JSON.stringify(look), JSON.stringify(blankStats()), '{}', now).run();
  return json({ key: id + '.' + secret, player: await pub(db, id) });
}
async function updatePlayer(request, env) {
  const db = env.DB, p = await auth(request, db); if (!p) return json({ error: 'no_player' }, 401);
  const b = await body(request); if (!b) return json({ error: 'bad_request' }, 400);
  let name = p.name, look = JSON.parse(p.avatar); const { own } = await ownedBy(db, p.id);
  if (b.name != null) { const nm = cleanName(b.name); if (nm.err) return json({ error: nm.err }, 400); name = nm.name; }
  if (b.avatar != null) { look = cleanLook(b.avatar); if (!look) return json({ error: 'bad_avatar' }, 400); const lk = lookLockedBy(look, JSON.parse(p.ach), own); if (lk) return json({ error: 'locked', ach: lk }, 403); }
  await db.prepare('UPDATE players SET name = ?2, avatar = ?3, seen = ?4 WHERE id = ?1').bind(p.id, name, JSON.stringify(look), Date.now()).run();
  if (b.gear != null) await db.prepare("UPDATE players SET st = json_set(st, '$.gear', json(?2)) WHERE id = ?1").bind(p.id, JSON.stringify(cleanGear(b.gear, levelFor(p.xp).level, own))).run();   // only the gear: a run saved at the same moment is kept
  return json({ player: await pub(db, p.id) });
}
/* The app sends finished runs (one or a batch, oldest first). The server checks each, updates stats/XP/bests, and decides achievements. */
async function postRuns(request, env) {
  const db = env.DB, p = await auth(request, db); if (!p) return json({ error: 'no_player' }, 401);
  const b = await body(request); if (!b || !Array.isArray(b.runs) || b.runs.length > 50) return json({ error: 'bad_request' }, 400);
  if (await hit(db, 'runs:' + p.id, RUNS_PER_DAY, 86400000)) return json({ error: 'slow_down' }, 429);
  const st = statsOf(p), ach = JSON.parse(p.ach), { own } = await ownedBy(db, p.id); st.own = own;   // own is taken out again before saving
  let xp = p.xp; const now = Date.now(), out = [], earned = [];
  for (const r of b.runs) {
    const f = fmtOf(r && r.f);
    const rid = String(r && r.rid || '');
    if (!f || !/^[a-z0-9]{4,24}$/.test(rid) || !Number.isInteger(r.ms) || r.ms < 0 || r.ms > MAX_RUN_MS || !/^\d{4}-\d{2}-\d{2}$/.test(r.day || '')) { out.push({ rid, ok: false, why: 'bad' }); continue; }
    const pen = r.pen ? 2000 : 0, dnf = r.dnf ? 1 : 0, ok = f.id !== 'free' && !dnf && r.ms >= f.min ? 1 : 0;
    const at = Math.min(Number(r.at) || now, now + 86400000);
    const ins = await db.prepare('INSERT OR IGNORE INTO runs (pid, rid, f, ms, pen, dnf, ok, at, sat, day) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)').bind(p.id, rid, f.id, r.ms, pen, dnf, ok, at, now, r.day).run();
    if (!ins.meta || !ins.meta.changes) { out.push({ rid, ok: true, dup: true }); continue; }
    const xp0 = xp, gold0 = st.gold, fx = {}; let dayXp = 0;
    st.runs++; st.fmts[f.id] = (st.fmts[f.id] || 0) + 1; xp += XP_RUN;
    if (pen || dnf) st.clean = 0; else { st.clean++; xp += XP_CLEAN; }
    st.bestClean = Math.max(st.bestClean, st.clean);
    const dn = await db.prepare('SELECT COUNT(*) AS n FROM runs WHERE pid = ?1 AND day = ?2').bind(p.id, r.day).first();
    if (dn && dn.n === 1) { st.days++; dayXp = XP_DAY; }
    if (!st.lastDay || r.day > st.lastDay) { st.streak = st.lastDay && dayBefore(r.day) === st.lastDay ? st.streak + 1 : 1; st.lastDay = r.day; st.today = 0; }
    if (r.day === st.lastDay) st.today++;
    st.bestStreak = Math.max(st.bestStreak, st.streak);
    st.hr = Number.isInteger(r.hr) && r.hr >= 0 && r.hr < 24 ? r.hr : null;
    let pb = false;
    if (ok && BOARD_FORMATS.includes(f.id)) {
      const tot = r.ms + pen;
      if (st.best[f.id] == null || tot < st.best[f.id]) {
        if (st.best[f.id] != null) { st.pbs++; xp += XP_PB; st.gold += GOLD.pb; fx.pb = 1; if (r.gh) { st.ghosts++; fx.gh = 1; } }
        pb = true; st.best[f.id] = tot;
        await db.prepare('INSERT OR REPLACE INTO bests (pid, f, ms, at) VALUES (?1, ?2, ?3, ?4)').bind(p.id, f.id, tot, now).run();
        const rk = await db.prepare('SELECT COUNT(*) AS n FROM bests b JOIN players q ON q.id = b.pid WHERE b.f = ?1 AND b.ms < ?2 AND q.hidden = 0 AND q.id NOT IN (SELECT pid FROM offboard)').bind(f.id, tot).first();
        const rank = (rk ? rk.n : 0) + 1; st.rank[f.id] = st.rank[f.id] ? Math.min(st.rank[f.id], rank) : rank;
      }
      const last = (await db.prepare('SELECT ms, pen, dnf FROM runs WHERE pid = ?1 AND f = ?2 AND (ok = 1 OR dnf = 1) ORDER BY at DESC, rowid DESC LIMIT 5').bind(p.id, f.id).all()).results || [];
      if (last.length === 5) { const t = last.map(x => x.dnf ? Infinity : x.ms + x.pen).sort((a, b) => a - b); if (t[3] !== Infinity) st.ao5[f.id] = Math.round((t[1] + t[2] + t[3]) / 3); }
    }
    /* a race against a bot: the bot's time is worked out here again, and a bot this player hasn't unlocked never counts */
    let race;
    const bot = Number.isInteger(r.b) ? botById(r.b) : null;
    if (bot && BOARD_FORMATS.includes(f.id) && (ok || dnf) && botUnlocked(bot, ach, own)) {
      const lead = botRace(bot, f.id, rid).ms - r.ms - pen, won = !dnf && lead >= 0, first = won && !st.bots[bot.id];
      st.races++;
      if (won) { st.raceWins++; st.raceRow++; st.bestRow = Math.max(st.bestRow, st.raceRow); st.bots[bot.id] = (st.bots[bot.id] || 0) + 1; st.wonF[f.id] = (st.wonF[f.id] || 0) + 1; if (lead < CLOSE_MS) { st.close++; fx.c = 1; } fx.b = bot.id; xp += botXp(bot, first); st.gold += botGold(bot, first); } else st.raceRow = 0;
      race = { b: bot.id, won, first }; fx.r = 1;
    }
    /* what deleting this run takes back: not the first-run-of-the-day bonus, which goes only with the day's last run */
    fx.x = xp - xp0; fx.g = st.gold - gold0; if (dayXp) { xp += dayXp; st.gold += GOLD.day; }
    await db.prepare('INSERT OR REPLACE INTO runfx (pid, rid, d) VALUES (?1, ?2, ?3)').bind(p.id, rid, JSON.stringify(fx)).run();
    /* cups, boss battles, Survival: the run moves its game on by one step, worked out here again */
    const tot = r.ms + pen, g = r.g; let game, chal;
    if (g && typeof g === 'object' && /^[a-z0-9]{4,24}$/.test(g.id || '') && gameOk(g.k, g.c, f.id)) {
      const open = g.k === 'cup' ? cupOpen(cupById(g.c), st) : g.k === 'boss' ? botUnlocked(botById(g.c), ach, own) : true;
      const was = st.game && st.game.id === g.id ? st.game : open ? newGame(g.k, g.k === 'surv' ? 0 : g.c, g.id, f.id) : null;
      if (was && was.k === g.k && was.f === f.id && !was.over) {
        const n = st.game = gameStep(was, { rid, ms: tot, dnf, ok });
        if (n.k === 'surv' && n.w > (st.surv[f.id] || 0)) { st.surv[f.id] = n.w; await db.prepare('INSERT OR REPLACE INTO survs (pid, f, n, at) VALUES (?1, ?2, ?3, ?4)').bind(p.id, f.id, n.w, now).run(); }
        if (n.won) { const box = n.k === 'cup' ? st.cups : st.boss; box[n.c] = (box[n.c] || 0) + 1; if (box[n.c] > 1) xp += XP_AGAIN; st.gold += n.k === 'cup' ? cupById(n.c).gold : bossGold(n.c); }
        game = { k: n.k, c: n.c, w: n.w, l: n.l, over: n.over, won: n.won };
      }
    }
    /* a friend's challenge: a few tries to beat the time they sent */
    if (typeof r.ch === 'string' && (ok || dnf)) {
      const c = await db.prepare('SELECT * FROM chals WHERE id = ?1 AND b = ?2 AND f = ?3 AND res = 0').bind(r.ch, p.id, f.id).first();
      if (c) {
        const won = !dnf && tot <= c.ms, end = won ? 1 : c.tries + 1 >= CHAL_TRIES ? 2 : 0;
        await db.prepare('UPDATE chals SET tries = tries + 1, res = ?2 WHERE id = ?1').bind(c.id, end).run();
        if (won) { if (st.chals++) xp += XP_AGAIN; st.gold += GOLD.chal; }
        chal = { won, left: end ? 0 : CHAL_TRIES - c.tries - 1 };
      }
    }
    /* today's challenge (the day on the player's phone; a day that is far off never counts) */
    const off = (Date.parse(r.day + 'T12:00:00Z') - now) / 86400000; let daily;
    if (off < 1.6 && off > -7 && (!st.daily || r.day >= st.daily.day)) {
      const was = st.daily && st.daily.day === r.day ? fixDaily(st.daily) : newDaily(r.day);
      st.daily = dailyStep(was, { f: f.id, ms: tot, pen, dnf, ok, bot: bot ? bot.id : 0, won: !!bot && BOARD_FORMATS.includes(f.id) && !!ok && tot <= botRace(bot, f.id, rid).ms });
      if (st.daily.i > was.i) {   // the first of the day is the daily challenge; the ones after it are extra
        const more = was.i > 0; if (!more) st.dailies++; st.dailyAll = Math.max(st.dailyAll, st.dailies - (more ? 0 : 1)) + 1; st.spree = Math.max(st.spree, st.daily.i);
        daily = { more, xp: more ? XP_MORE : XP_DAILY, gold: more ? GOLD.more : GOLD.daily }; xp += daily.xp; st.gold += daily.gold;
      }
    }
    for (const a of ACH) if (!ach[a.id] && a.test(st)) { ach[a.id] = now; xp += a.xp; st.gold += achGold(a); earned.push(a.id); }
    out.push({ rid, ok: true, counted: !!ok, pb, race, game, chal, daily });
  }
  st.hr = null; delete st.own;
  const lvNow = levelFor(xp).level, lvPaid = Math.max(0, lvNow - st.lvGold); st.gold += GOLD.level * lvPaid; st.lvGold = Math.max(st.lvGold, lvNow);   // each level pays once, even after a deleted time
  await db.prepare('UPDATE players SET st = ?2, ach = ?3, xp = ?4, seen = ?5 WHERE id = ?1').bind(p.id, JSON.stringify(st), JSON.stringify(ach), xp, now).run();
  return json({ runs: out, earned, levelUp: lvNow > levelFor(p.xp).level ? lvNow : 0, levelGold: GOLD.level * lvPaid, player: await pub(db, p.id) });
}
/* the player's own saved times in one pattern (newest 300, and the best one), so a wrong one can be found on any phone */
async function myRuns(request, env, url) {
  const db = env.DB, p = await auth(request, db); if (!p) return json({ error: 'no_player' }, 401);
  const f = fmtOf(url.searchParams.get('f')); if (!f) return json({ error: 'bad_format' }, 400);
  const get = async (where, order, n) => (await db.prepare('SELECT rid, ms, pen, dnf, at FROM runs WHERE pid = ?1 AND f = ?2' + where + ' ORDER BY ' + order + ' LIMIT ' + n).bind(p.id, f.id).all()).results || [];
  const list = await get('', 'at DESC, rowid DESC', 300), best = (await get(' AND ok = 1', 'ms + pen', 1))[0];
  if (best && !list.some(r => r.rid === best.rid)) list.push(best);
  return json({ f: f.id, runs: list });
}
/* Delete one saved time: off every board, with the XP and gold it gave. Trophies that only this time earned go too. The result of a cup, boss battle or friend's challenge stands. */
async function deleteRun(request, env) {
  const db = env.DB, p = await auth(request, db); if (!p) return json({ error: 'no_player' }, 401);
  const b = await body(request), rid = String(b && b.rid || ''); if (!/^[a-z0-9]{4,24}$/.test(rid)) return json({ error: 'bad_request' }, 400);
  if (await hit(db, 'del:' + p.id, DELETES_PER_DAY, 86400000)) return json({ error: 'slow_down' }, 429);
  const run = await db.prepare('SELECT * FROM runs WHERE pid = ?1 AND rid = ?2').bind(p.id, rid).first();
  const del = run && await db.prepare('DELETE FROM runs WHERE pid = ?1 AND rid = ?2').bind(p.id, rid).run();
  if (!del || !del.meta.changes) return json({ gone: false, lost: [], player: await pub(db, p.id) });
  const row = await db.prepare('SELECT d FROM runfx WHERE pid = ?1 AND rid = ?2').bind(p.id, rid).first();
  const fx = row ? JSON.parse(row.d) : { x: XP_RUN + (run.pen || run.dnf ? 0 : XP_CLEAN), g: 0 };   // a run from before v0.18
  const st = statsOf(p), ach = JSON.parse(p.ach), f = run.f, { own, spent } = await ownedBy(db, p.id), lost = [];
  let xp = p.xp - fx.x, gold = st.gold - fx.g;
  const less = (o, k) => { o[k] = Math.max(0, (o[k] || 0) - 1); };
  less(st, 'runs'); less(st.fmts, f); if (run.day === st.lastDay) less(st, 'today');
  if (fx.pb) less(st, 'pbs'); if (fx.gh) less(st, 'ghosts'); if (fx.c) less(st, 'close'); if (fx.r) less(st, 'races');
  if (fx.b) { less(st, 'raceWins'); less(st.wonF, f); less(st.bots, fx.b); if (!st.bots[fx.b]) delete st.bots[fx.b]; }
  if (!(await db.prepare('SELECT 1 AS x FROM runs WHERE pid = ?1 AND day = ?2 LIMIT 1').bind(p.id, run.day).first())) { less(st, 'days'); xp -= XP_DAY; if (row) gold -= GOLD.day; }
  let steady = null;   // best average of 5 that is left
  if (BOARD_FORMATS.includes(f)) {
    const left = (await db.prepare('SELECT ms, pen, dnf FROM runs WHERE pid = ?1 AND f = ?2 AND (ok = 1 OR dnf = 1) ORDER BY at, rowid').bind(p.id, f).all()).results || [], t = left.map(x => x.dnf ? Infinity : x.ms + x.pen);
    delete st.ao5[f];
    for (let i = 5; i <= t.length; i++) { const s = t.slice(i - 5, i).sort((a, c) => a - c); if (s[3] === Infinity) continue; const a = Math.round((s[1] + s[2] + s[3]) / 3); if (steady == null || a < steady) steady = a; if (i === t.length) st.ao5[f] = a; }
    if (run.ok && st.best[f] === run.ms + run.pen) {
      const best = await db.prepare('SELECT ms + pen AS ms, sat FROM runs WHERE pid = ?1 AND f = ?2 AND ok = 1 ORDER BY ms + pen, sat LIMIT 1').bind(p.id, f).first();
      if (!best) { delete st.best[f]; delete st.rank[f]; await db.prepare('DELETE FROM bests WHERE pid = ?1 AND f = ?2').bind(p.id, f).run(); }
      else if (best.ms !== st.best[f]) {
        st.best[f] = best.ms; await db.prepare('INSERT OR REPLACE INTO bests (pid, f, ms, at) VALUES (?1, ?2, ?3, ?4)').bind(p.id, f, best.ms, best.sat).run();
        st.rank[f] = (await db.prepare('SELECT COUNT(*) AS n FROM bests b JOIN players q ON q.id = b.pid WHERE b.f = ?1 AND b.ms < ?2 AND q.hidden = 0 AND q.id NOT IN (SELECT pid FROM offboard)').bind(f, best.ms).first()).n + 1;
      }
    }
  }
  for (const a of ACH) if (ach[a.id] && (a.id === 'ao5_333_4' ? f === '333' && !(steady < 4000 && steady != null) : fromTimes(a.id) ? !a.test(st) : fromRank(a.id) && ach[a.id] === run.sat && !a.test(st))) { delete ach[a.id]; xp -= a.xp; gold -= achGold(a); lost.push(a.id); }
  st.gold = Math.max(spent, gold);   // what was bought stays bought
  await db.batch([
    db.prepare('UPDATE players SET st = ?2, ach = ?3, xp = ?4, avatar = ?5 WHERE id = ?1').bind(p.id, JSON.stringify(st), JSON.stringify(ach), Math.max(0, xp), JSON.stringify(unlockedLook(JSON.parse(p.avatar), ach, own))),
    db.prepare('DELETE FROM runfx WHERE pid = ?1 AND rid = ?2').bind(p.id, rid)
  ]);
  return json({ gone: true, lost, player: await pub(db, p.id) });
}
/* the Store: one statement checks the gold and takes it, so two taps or two phones can never spend the same gold */
async function buy(request, env) {
  const db = env.DB, p = await auth(request, db); if (!p) return json({ error: 'no_player' }, 401);
  const b = await body(request), x = shopById(String(b && b.id || '')); if (!x) return json({ error: 'no_item' }, 400);
  const st = statsOf(p);
  await db.prepare("UPDATE players SET st = json_set(st, '$.gold', ?2, '$.lvGold', ?3) WHERE id = ?1 AND json_extract(st, '$.gold') IS NULL").bind(p.id, st.gold, st.lvGold).run();
  const ins = await db.prepare("INSERT OR IGNORE INTO owned (pid, item, cost, at) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT json_extract(st, '$.gold') FROM players WHERE id = ?1) - (SELECT COALESCE(SUM(cost), 0) FROM owned WHERE pid = ?1) >= ?3").bind(p.id, x.id, x.cost, Date.now()).run();
  if (!ins.meta || !ins.meta.changes) return json({ error: (await ownedBy(db, p.id)).own[x.id] ? 'have_it' : 'no_gold', player: await pub(db, p.id) }, 400);
  return json({ bought: x.id, player: await pub(db, p.id) });
}
const weekStart = now => { const d = new Date(now); const dow = (d.getUTCDay() + 6) % 7; d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - dow); return d.getTime(); };
async function board(request, env, url) {
  const db = env.DB; await tables(db);
  if (url.searchParams.get('by') === 'surv') return survBoard(request, env, url);
  if (url.searchParams.has('by')) return friendRace(request, env, url);
  const f = url.searchParams.get('f'), range = url.searchParams.get('range') === 'week' ? 'week' : 'all';
  if (!BOARD_FORMATS.includes(f)) return json({ error: 'bad_format' }, 400);
  const me = await auth(request, db);
  const friendsOnly = url.searchParams.get('scope') === 'friends';
  if (friendsOnly && !me) return json({ error: 'no_player' }, 401);
  /* friends board: me and the friends who let me see their scores. Everyone board: not the players who turned it off, nor a player who keeps their scores from me. */
  const SEEN = ' AND NOT EXISTS (SELECT 1 FROM fhide h WHERE h.a = p.id AND h.b = ?9)';
  const F = (friendsOnly ? ' AND (p.id = ?9 OR p.id IN (SELECT b FROM friends WHERE a = ?9))' : ' AND p.id NOT IN (SELECT pid FROM offboard)') + SEEN;
  const meId = me ? me.id : '-';
  const off = !friendsOnly && !!me && !!(await db.prepare('SELECT 1 AS x FROM offboard WHERE pid = ?1').bind(me.id).first());
  let rows, mine = null;
  if (range === 'all') {
    rows = (await db.prepare('SELECT b.pid, b.ms, p.name, p.avatar, p.xp FROM bests b JOIN players p ON p.id = b.pid WHERE b.f = ?1 AND p.hidden = 0' + F + ' ORDER BY b.ms, b.at LIMIT ?2').bind(f, BOARD_SIZE, null, null, null, null, null, null, meId).all()).results || [];
    if (me && !off) { const b = await db.prepare('SELECT ms FROM bests WHERE pid = ?1 AND f = ?2').bind(me.id, f).first(); if (b) { const r = await db.prepare('SELECT COUNT(*) AS n FROM bests b JOIN players p ON p.id = b.pid WHERE b.f = ?1 AND b.ms < ?2 AND p.hidden = 0' + F).bind(f, b.ms, null, null, null, null, null, null, meId).first(); mine = { rank: r.n + 1, ms: b.ms }; } }
  } else {
    const ws = weekStart(Date.now());
    rows = (await db.prepare('SELECT r.pid, MIN(r.ms + r.pen) AS ms, p.name, p.avatar, p.xp FROM runs r JOIN players p ON p.id = r.pid WHERE r.f = ?1 AND r.ok = 1 AND r.sat >= ?2 AND p.hidden = 0' + F + ' GROUP BY r.pid ORDER BY ms LIMIT ?3').bind(f, ws, BOARD_SIZE, null, null, null, null, null, meId).all()).results || [];
    if (me && !off) { const b = await db.prepare('SELECT MIN(ms + pen) AS ms FROM runs WHERE pid = ?1 AND f = ?2 AND ok = 1 AND sat >= ?3').bind(me.id, f, ws).first(); if (b && b.ms != null) { const r = await db.prepare('SELECT COUNT(*) AS n FROM (SELECT r.pid, MIN(r.ms + r.pen) AS m FROM runs r JOIN players p ON p.id = r.pid WHERE r.f = ?1 AND r.ok = 1 AND r.sat >= ?2 AND p.hidden = 0' + F + ' GROUP BY r.pid) WHERE m < ?3').bind(f, ws, b.ms, null, null, null, null, null, meId).first(); mine = { rank: r.n + 1, ms: b.ms }; } }
  }
  const players = friendsOnly ? (await db.prepare('SELECT COUNT(*) AS n FROM friends WHERE a = ?1').bind(meId).first()).n + 1 : (await db.prepare('SELECT COUNT(*) AS n FROM bests WHERE f = ?1 AND pid NOT IN (SELECT pid FROM offboard)').bind(f).first()).n;
  const codes = friendsOnly ? await friendCodes(db, meId) : {};
  return json({ f, range, scope: friendsOnly ? 'friends' : 'all', off, rows: rows.map((r, i) => ({ rank: i + 1, me: !!(me && r.pid === me.id), code: codes[r.pid], name: r.name, avatar: JSON.parse(r.avatar), level: levelFor(r.xp).level, ms: r.ms })), mine, players, resets: range === 'week' ? weekStart(Date.now()) + 7 * 86400000 : null });
}
/* ---------- friends ----------
   A short code per player. Typing a code only asks: the other player has to say yes before either sees anything (children use this, and codes get passed on).
   Being friends is two-way; each player can then keep their own scores from any one friend. A refusal or a hidden friend is never announced to the other side. */
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
async function myCode(db, pid) {
  const r = await db.prepare('SELECT code FROM fcodes WHERE pid = ?1').bind(pid).first();
  if (r) return r.code;
  for (let i = 0; i < 8; i++) {
    const code = [...crypto.getRandomValues(new Uint8Array(6))].map(b => CODE_ABC[b % CODE_ABC.length]).join('');
    const ins = await db.prepare('INSERT OR IGNORE INTO fcodes (code, pid) VALUES (?1, ?2)').bind(code, pid).run();
    if (ins.meta && ins.meta.changes) return code;
    const again = await db.prepare('SELECT code FROM fcodes WHERE pid = ?1').bind(pid).first(); if (again) return again.code;
  }
  throw new Error('no_code');
}
/* most Survival rounds in one pattern: everyone, or me and my friends. Same privacy rules as the time boards. */
async function survBoard(request, env, url) {
  const db = env.DB, me = await auth(request, db), f = url.searchParams.get('f'), friendsOnly = url.searchParams.get('scope') === 'friends', meId = me ? me.id : '-';
  if (!BOARD_FORMATS.includes(f)) return json({ error: 'bad_format' }, 400);
  if (friendsOnly && !me) return json({ error: 'no_player' }, 401);
  const W = ' FROM survs s JOIN players p ON p.id = s.pid WHERE s.f = ?1 AND p.hidden = 0 AND NOT EXISTS (SELECT 1 FROM fhide h WHERE h.a = p.id AND h.b = ?2)' + (friendsOnly ? ' AND (p.id = ?2 OR p.id IN (SELECT b FROM friends WHERE a = ?2))' : ' AND p.id NOT IN (SELECT pid FROM offboard)');
  const rows = (await db.prepare('SELECT s.pid, s.n, p.name, p.avatar, p.xp' + W + ' ORDER BY s.n DESC, s.at LIMIT ' + BOARD_SIZE).bind(f, meId).all()).results || [];
  const off = !friendsOnly && !!me && !!(await db.prepare('SELECT 1 AS x FROM offboard WHERE pid = ?1').bind(meId).first());
  const my = me && !off && await db.prepare('SELECT n FROM survs WHERE pid = ?1 AND f = ?2').bind(meId, f).first();
  const above = async n => (await db.prepare('SELECT COUNT(*) AS n' + W + ' AND s.n > ?3').bind(f, meId, n).first()).n;
  const codes = friendsOnly ? await friendCodes(db, meId) : {};
  const list = rows.map(r => ({ me: r.pid === meId, code: codes[r.pid], name: r.name, avatar: JSON.parse(r.avatar), level: levelFor(r.xp).level, n: r.n }));
  list.forEach((r, i) => { r.rank = i && list[i - 1].n === r.n ? list[i - 1].rank : i + 1; });
  return json({ by: 'surv', f, range: 'all', scope: friendsOnly ? 'friends' : 'all', off, rows: list, mine: my ? { rank: await above(my.n) + 1, n: my.n } : null, players: friendsOnly ? await friendCount(db, meId) + 1 : await above(0) });
}
/* ---------- friends' challenges: "beat my time". Only between friends who both said yes. The sender learns only whether it was beaten, never a time. ---------- */
const chalAlive = () => Date.now() - CHAL_DAYS * 86400000;
const CH_WAIT = 'SELECT COUNT(*) AS n FROM chals WHERE b = ?1 AND res = 0 AND at > ?2';
async function chalView(db, pid) {
  const inn = (await db.prepare('SELECT c.id, c.f, c.ms, c.tries, p.name, p.avatar, p.st FROM chals c JOIN players p ON p.id = c.a WHERE c.b = ?1 AND c.res = 0 AND c.at > ?2 ORDER BY c.at').bind(pid, chalAlive()).all()).results || [];
  /* a "no thanks", and any result of a friend who hides their scores from this player, looks the same as waiting */
  const sent = (await db.prepare('SELECT c.f, c.ms, p.name, CASE WHEN EXISTS (SELECT 1 FROM fhide h WHERE h.a = c.b AND h.b = c.a) THEN 0 ELSE c.res END AS res FROM chals c JOIN players p ON p.id = c.b WHERE c.a = ?1 AND c.at > ?2 ORDER BY c.at DESC LIMIT 20').bind(pid, chalAlive()).all()).results || [];
  return { waiting: inn.map(c => ({ id: c.id, f: c.f, ms: c.ms, left: CHAL_TRIES - c.tries, name: c.name, avatar: JSON.parse(c.avatar), gear: JSON.parse(c.st).gear || {} })), sent: sent.map(c => ({ f: c.f, ms: c.ms, name: c.name, res: c.res === 3 ? 0 : c.res })) };
}
async function chalApi(request, env, op) {
  const db = env.DB, p = await auth(request, db); if (!p) return json({ error: 'no_player' }, 401);
  if (op === '' && request.method === 'GET') return json(await chalView(db, p.id));
  if (request.method !== 'POST') return json({ error: 'not_found' }, 404);
  const b = await body(request); if (!b) return json({ error: 'bad_request' }, 400);
  if (op === 'no') { await db.prepare('UPDATE chals SET res = 3 WHERE id = ?1 AND b = ?2 AND res = 0').bind(String(b.id || ''), p.id).run(); return json(await chalView(db, p.id)); }
  if (op === 'seen') { await db.prepare('UPDATE chals SET seen = 1 WHERE a = ?1 AND res IN (1, 2)').bind(p.id).run(); return json({ ok: true }); }
  if (op === 'send') {
    const code = normCode(b.code), f = String(b.f || '');
    if (code.length !== 6 || !BOARD_FORMATS.includes(f)) return json({ error: 'bad_request' }, 400);
    const t = await db.prepare('SELECT f.b AS id, p.name FROM fcodes c JOIN friends f ON f.b = c.pid AND f.a = ?2 JOIN players p ON p.id = c.pid WHERE c.code = ?1').bind(code, p.id).first();
    if (!t) return json({ error: 'not_friends' }, 403);
    const run = await db.prepare('SELECT ms + pen AS ms FROM runs WHERE pid = ?1 AND f = ?2 AND ok = 1 ORDER BY ' + (b.which === 'last' ? 'at DESC, rowid DESC' : 'ms + pen') + ' LIMIT 1').bind(p.id, f).first();
    if (!run) return json({ error: 'no_time' }, 400);
    if ((await db.prepare('SELECT COUNT(*) AS n FROM chals WHERE a = ?1 AND b = ?2 AND res IN (0, 3) AND at > ?3').bind(p.id, t.id, chalAlive()).first()).n >= CHALS_OPEN) return json({ error: 'chal_full' }, 400);
    if (await hit(db, 'ch:' + p.id, CHALS_PER_DAY, 86400000)) return json({ error: 'slow_down' }, 429);
    await db.batch([
      db.prepare('DELETE FROM chals WHERE at < ?1').bind(chalAlive() - 30 * 86400000),
      db.prepare('INSERT INTO chals (id, a, b, f, ms, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(hex(8), p.id, t.id, f, run.ms, Date.now())
    ]);
    return json(Object.assign({ to: t.name, ms: run.ms }, await chalView(db, p.id)));
  }
  return json({ error: 'not_found' }, 404);
}
const normCode = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
async function friendCodes(db, pid) { return Object.fromEntries(((await db.prepare('SELECT c.pid, c.code FROM friends f JOIN fcodes c ON c.pid = f.b WHERE f.a = ?1').bind(pid).all()).results || []).map(r => [r.pid, r.code])); }
/* everything the friends screen shows. hid: they keep their scores from me; the app gets the same answer as for a friend with no runs, so nobody is told they were left out. */
async function friendView(db, pid) {
  const all = async sql => (await db.prepare(sql).bind(pid).all()).results || [];
  const fr = await all('SELECT p.name, p.avatar, p.xp, c.code, EXISTS (SELECT 1 FROM fhide h WHERE h.a = f.b AND h.b = ?1) AS hid, EXISTS (SELECT 1 FROM fhide h WHERE h.a = ?1 AND h.b = f.b) AS mine FROM friends f JOIN players p ON p.id = f.b LEFT JOIN fcodes c ON c.pid = f.b WHERE f.a = ?1 ORDER BY p.name COLLATE NOCASE');
  const asks = await all('SELECT p.name, p.avatar, c.code FROM fasks k JOIN players p ON p.id = k.a JOIN fcodes c ON c.pid = k.a WHERE k.b = ?1 AND k.st = 0 ORDER BY k.at');
  const sent = await all('SELECT p.name, c.code FROM fasks k JOIN players p ON p.id = k.b JOIN fcodes c ON c.pid = k.b WHERE k.a = ?1 AND k.st < 2 ORDER BY k.at');
  return { code: await myCode(db, pid), everyone: !(await db.prepare('SELECT 1 AS x FROM offboard WHERE pid = ?1').bind(pid).first()),
    friends: fr.map(r => ({ name: r.name, avatar: JSON.parse(r.avatar), level: r.hid || !r.xp ? null : levelFor(r.xp).level, code: r.code, sees: !r.mine })),
    asks: asks.map(r => ({ name: r.name, avatar: JSON.parse(r.avatar), code: r.code })), sent };
}
const friendCount = async (db, pid) => (await db.prepare('SELECT COUNT(*) AS n FROM friends WHERE a = ?1').bind(pid).first()).n;
async function makeFriends(db, a, b) {
  const now = Date.now();
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO friends (a, b, at) VALUES (?1, ?2, ?3)').bind(a, b, now),
    db.prepare('INSERT OR IGNORE INTO friends (a, b, at) VALUES (?1, ?2, ?3)').bind(b, a, now),
    db.prepare('DELETE FROM fasks WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)').bind(a, b)
  ]);
}
const weekRuns = async (db, pid) => (await db.prepare('SELECT COUNT(*) AS n FROM runs WHERE pid = ?1 AND sat >= ?2').bind(pid, weekStart(Date.now())).first()).n;
/* what one friend may see of another: totals and bests only. Never dates, times of day or a list of runs. */
async function progressOf(db, p) {
  const st = Object.assign(blankStats(), JSON.parse(p.st)), ach = JSON.parse(p.ach);
  const live = st.lastDay && st.lastDay >= new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);   // a streak that has ended shows 0 (2 days: time zones)
  return { name: p.name, avatar: JSON.parse(p.avatar), level: levelFor(p.xp).level, streak: live ? st.streak : 0, runs: st.runs, week: await weekRuns(db, p.id), trophies: Object.keys(ach).length, bots: botsBeaten(st), best: st.best, latest: Object.keys(ach).sort((a, b) => ach[b] - ach[a]).slice(0, 3) };
}
async function friendsApi(request, env, op) {
  const db = env.DB, p = await auth(request, db); if (!p) return json({ error: 'no_player' }, 401);
  if (op === '' && request.method === 'GET') return json(await friendView(db, p.id));
  if (request.method !== 'POST') return json({ error: 'not_found' }, 404);
  const b = await body(request); if (!b) return json({ error: 'bad_request' }, 400);
  if (op === 'everyone') {
    await (b.on ? db.prepare('DELETE FROM offboard WHERE pid = ?1') : db.prepare('INSERT OR IGNORE INTO offboard (pid) VALUES (?1)')).bind(p.id).run();
    return json(await friendView(db, p.id));
  }
  const code = normCode(b.code);
  if (code.length !== 6) return json({ error: 'bad_code' }, 400);
  if (op === 'add' && await hit(db, 'fr:' + p.id, FRIEND_ADDS_PER_DAY, 86400000)) return json({ error: 'slow_down' }, 429);
  const t = await db.prepare('SELECT p.* FROM fcodes c JOIN players p ON p.id = c.pid WHERE c.code = ?1').bind(code).first();
  if (!t) return json({ error: 'no_such_code' }, 404);
  if (t.id === p.id) return json({ error: 'own_code' }, 400);
  const row = async (sql, a, c) => db.prepare(sql).bind(a, c).first();
  const friends = !!(await row('SELECT 1 AS x FROM friends WHERE a = ?1 AND b = ?2', p.id, t.id));
  if (op === 'add') {
    if (friends) return json(Object.assign({ added: t.name, already: true }, await friendView(db, p.id)));
    if (await friendCount(db, p.id) >= MAX_FRIENDS) return json({ error: 'too_many' }, 400);
    const theirs = await row('SELECT st FROM fasks WHERE a = ?1 AND b = ?2', t.id, p.id);
    if (theirs && theirs.st < 2) {   // they asked first and I typed their code: that is a yes from both
      if (await friendCount(db, t.id) >= MAX_FRIENDS) return json({ error: 'they_full' }, 400);
      await makeFriends(db, p.id, t.id); return json(Object.assign({ added: t.name }, await friendView(db, p.id)));
    }
    if (!(await row('SELECT 1 AS x FROM fasks WHERE a = ?1 AND b = ?2', p.id, t.id)) && (await db.prepare('SELECT COUNT(*) AS n FROM fasks WHERE b = ?1 AND st = 0').bind(t.id).first()).n >= MAX_ASKS) return json({ error: 'slow_down' }, 429);
    await myCode(db, p.id);
    /* asking again after a no stays a no, and looks the same as waiting */
    await db.prepare('INSERT INTO fasks (a, b, st, at) VALUES (?1, ?2, 0, ?3) ON CONFLICT (a, b) DO UPDATE SET st = MIN(st, 1)').bind(p.id, t.id, Date.now()).run();
    return json(Object.assign({ added: t.name, waiting: true }, await friendView(db, p.id)));
  }
  if (op === 'answer') {
    const ask = await row('SELECT st FROM fasks WHERE a = ?1 AND b = ?2 AND st = 0', t.id, p.id);
    if (!ask) return json(Object.assign({ gone: !friends }, await friendView(db, p.id)));
    if (b.yes) {
      if (await friendCount(db, p.id) >= MAX_FRIENDS) return json({ error: 'too_many' }, 400);
      if (await friendCount(db, t.id) >= MAX_FRIENDS) return json({ error: 'they_full' }, 400);
      await makeFriends(db, p.id, t.id);
    } else await db.prepare('UPDATE fasks SET st = 1 WHERE a = ?1 AND b = ?2').bind(t.id, p.id).run();
    return json(await friendView(db, p.id));
  }
  if (op === 'cancel') {
    await db.batch([
      db.prepare('DELETE FROM fasks WHERE a = ?1 AND b = ?2 AND st = 0').bind(p.id, t.id),
      db.prepare('UPDATE fasks SET st = 2 WHERE a = ?1 AND b = ?2').bind(p.id, t.id)
    ]);
    return json(await friendView(db, p.id));
  }
  if (op === 'remove') {   // a "keep my scores from them" choice stays, in case they become friends again
    await db.batch([
      db.prepare('DELETE FROM chals WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)').bind(p.id, t.id),
      db.prepare('DELETE FROM friends WHERE a = ?1 AND b = ?2').bind(p.id, t.id),
      db.prepare('DELETE FROM friends WHERE a = ?1 AND b = ?2').bind(t.id, p.id)
    ]);
    return json(await friendView(db, p.id));
  }
  if (!friends) return json({ error: 'not_friends' }, 403);
  if (op === 'see') {
    await (b.see ? db.prepare('DELETE FROM fhide WHERE a = ?1 AND b = ?2') : db.prepare('INSERT OR IGNORE INTO fhide (a, b) VALUES (?1, ?2)')).bind(p.id, t.id).run();
    return json(await friendView(db, p.id));
  }
  if (op === 'one') {
    const hid = await row('SELECT 1 AS x FROM fhide WHERE a = ?1 AND b = ?2', t.id, p.id);
    return json({ me: await progressOf(db, p), them: hid || !t.xp ? { name: t.name, avatar: JSON.parse(t.avatar), none: true } : await progressOf(db, t) });
  }
  return json({ error: 'not_found' }, 404);
}
/* the other friends boards: runs, level, trophies, bots beaten (by=...), for me and the friends who let me see */
async function friendRace(request, env, url) {
  const db = env.DB, me = await auth(request, db); if (!me) return json({ error: 'no_player' }, 401);
  const by = url.searchParams.get('by'), week = url.searchParams.get('range') === 'week' && (by === 'runs' || by === 'trophies'), ws = weekStart(Date.now());
  if (!['runs', 'level', 'trophies', 'bots'].includes(by)) return json({ error: 'bad_board' }, 400);
  const ps = (await db.prepare('SELECT p.* FROM players p WHERE p.hidden = 0 AND (p.id = ?1 OR (p.id IN (SELECT b FROM friends WHERE a = ?1) AND NOT EXISTS (SELECT 1 FROM fhide h WHERE h.a = p.id AND h.b = ?1)))').bind(me.id).all()).results || [];
  const wk = by === 'runs' && week ? Object.fromEntries(((await db.prepare('SELECT pid, COUNT(*) AS n FROM runs WHERE sat >= ?2 AND (pid = ?1 OR pid IN (SELECT b FROM friends WHERE a = ?1)) GROUP BY pid').bind(me.id, ws).all()).results || []).map(r => [r.pid, r.n])) : {};
  const score = p => { const st = JSON.parse(p.st), ach = JSON.parse(p.ach); return by === 'level' ? p.xp : by === 'bots' ? botsBeaten(st) : by === 'trophies' ? Object.values(ach).filter(t => !week || t >= ws).length : week ? wk[p.id] || 0 : st.runs; };
  const codes = await friendCodes(db, me.id);
  const rows = ps.map(p => ({ me: p.id === me.id, code: codes[p.id], name: p.name, avatar: JSON.parse(p.avatar), level: levelFor(p.xp).level, n: score(p) })).filter(r => r.n > 0).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  rows.forEach((r, i) => { r.rank = i && rows[i - 1].n === r.n ? rows[i - 1].rank : i + 1; });   // a tie shares the place
  return json({ by, range: week ? 'week' : 'all', scope: 'friends', rows, mine: null, players: await friendCount(db, me.id) + 1 });
}
async function api(request, env, op, url) {
  if (op === 'player/new' && request.method === 'POST') return newPlayer(request, env);
  if (op === 'me') {
    const db = env.DB, p = await auth(request, db); if (!p) return json({ error: 'no_player' }, 401);
    const res = (await db.prepare('SELECT c.f, c.res, q.name FROM chals c JOIN players q ON q.id = c.b WHERE c.a = ?1 AND c.res IN (1, 2) AND c.seen = 0 AND NOT EXISTS (SELECT 1 FROM fhide h WHERE h.a = c.b AND h.b = c.a) LIMIT 5').bind(p.id).all()).results || [];
    return json({ player: await pub(db, p.id), asks: (await db.prepare('SELECT COUNT(*) AS n FROM fasks WHERE b = ?1 AND st = 0').bind(p.id).first()).n, chals: (await db.prepare(CH_WAIT).bind(p.id, chalAlive()).first()).n, results: res.map(r => ({ f: r.f, name: r.name, beaten: r.res === 1 })) });
  }
  if (op === 'player/update' && request.method === 'POST') return updatePlayer(request, env);
  if (op === 'runs' && request.method === 'POST') return postRuns(request, env);
  if (op === 'runs') return myRuns(request, env, url);
  if (op === 'runs/delete' && request.method === 'POST') return deleteRun(request, env);
  if (op === 'store/buy' && request.method === 'POST') return buy(request, env);
  if (op === 'board') return board(request, env, url);
  if (op === 'chals' || op.startsWith('chals/')) return chalApi(request, env, op.slice(6).replace(/^\//, ''));
  if (op === 'friends' || op.startsWith('friends/')) return friendsApi(request, env, op.slice(8).replace(/^\//, ''));
  if (op === 'story') return story(request, env);
  return json({ error: 'not_found' }, 404);
}

/* ---------- the storyline save ----------
   Nothing in it touches XP, gold, trophies or the boards, so it is kept as the app sent it. The highest n wins: an older phone can't undo a newer game. */
const STORY_MAX = 6000;
async function story(request, env) {
  const db = env.DB, p = await auth(request, db); if (!p) return json({ error: 'no_player' }, 401);
  const old = await db.prepare('SELECT n, d FROM stories WHERE pid = ?1').bind(p.id).first();
  if (request.method !== 'POST') return json({ d: old ? JSON.parse(old.d) : null });
  if (await hit(db, 'story:' + p.id, STORY_SAVES_PER_DAY, 86400000)) return json({ error: 'slow_down' }, 429);
  const b = await body(request), d = b && b.d;
  if (!d || typeof d !== 'object' || Array.isArray(d) || !Number.isInteger(d.n) || d.n < 1 || d.n > 1e9) return json({ error: 'bad_request' }, 400);
  const text = JSON.stringify(d); if (text.length > STORY_MAX) return json({ error: 'too_big' }, 413);
  if (old && old.n >= d.n) return json({ n: old.n, kept: false });
  await db.prepare('INSERT INTO stories (pid, n, d, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (pid) DO UPDATE SET n = ?2, d = ?3, at = ?4 WHERE stories.n < ?2').bind(p.id, d.n, text, Date.now()).run();
  return json({ n: d.n, kept: true });
}

/* ---------- /admin: manual install (backup path; updates normally come from GitHub) ---------- */
const ADMIN_PAGE = '<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>StackPulse admin</title>' +
  '<body style="font-family:-apple-system,sans-serif;max-width:480px;margin:30px auto;padding:0 16px">' +
  '<h2>StackPulse — manual install</h2><p>Backup only. Updates normally install by themselves from GitHub.</p>' +
  '<form method=post enctype=multipart/form-data><p>Password<br><input name=pw type=password style="width:100%;padding:10px"></p>' +
  '<p>app.json file<br><input name=f type=file accept=".json,application/json"></p><p><button style="padding:12px 20px">Install</button></p></form>';
async function adminInstall(request, env) {
  const db = env.DB; await ensure(db);
  await db.prepare('CREATE TABLE IF NOT EXISTS admin_fail (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)').run();
  const ip = request.headers.get('CF-Connecting-IP') || 'x', now = Date.now();
  const f0 = await db.prepare('SELECT n, until FROM admin_fail WHERE ip = ?1').bind(ip).first();
  if (f0 && f0.until > now) return res('Too many wrong passwords. Try again later.', 'text/plain', NOFRAME);
  const fd = await request.formData();
  if (!env.ADMIN_PASSWORD || fd.get('pw') !== env.ADMIN_PASSWORD) {
    const n = (f0 ? f0.n : 0) + 1;
    await db.prepare('INSERT OR REPLACE INTO admin_fail (ip, n, until) VALUES (?1, ?2, ?3)').bind(ip, n >= ADMIN_MAX_TRIES ? 0 : n, n >= ADMIN_MAX_TRIES ? now + ADMIN_LOCK_MIN * 60000 : 0).run();
    return res('Wrong password', 'text/plain', NOFRAME);
  }
  await db.prepare('DELETE FROM admin_fail WHERE ip = ?1').bind(ip).run();
  const f = fd.get('f'); if (!f || typeof f === 'string') return res('No file', 'text/plain', NOFRAME);
  const text = await f.text(); let b;
  try { b = JSON.parse(text); } catch (e) { return res('Not a valid app file', 'text/plain', NOFRAME); }
  if (b.app !== APP_KIND || typeof b.html !== 'string' || !b.build) return res('That is not a StackPulse app file', 'text/plain', NOFRAME);
  const PART = 50000, ver = String(b.build).replace(/[^A-Za-z0-9]/g, '').slice(0, 14) + Date.now().toString(36), n = Math.ceil(text.length / PART);
  for (let i = 0; i < n; i += 8) { const st = []; for (let j = i; j < Math.min(n, i + 8); j++) st.push(db.prepare('INSERT OR REPLACE INTO apppart (ver, i, d) VALUES (?1, ?2, ?3)').bind(ver, j, text.slice(j * PART, (j + 1) * PART))); await db.batch(st); }
  await db.prepare("INSERT OR REPLACE INTO appmeta (k, v) VALUES ('cur', ?1)").bind(JSON.stringify({ ver, n })).run();
  await db.prepare('DELETE FROM apppart WHERE ver != ?1').bind(ver).run();
  appCache = null;
  return res('Installed ' + b.build + ' (GitHub updates still install newer builds)', 'text/plain', NOFRAME);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), p = url.pathname;
    if (p === '/admin') return request.method === 'POST' ? adminInstall(request, env) : res(ADMIN_PAGE, 'text/html; charset=utf-8', NOFRAME);
    if (p.startsWith('/api/') && p !== '/api/health') { try { return await api(request, env, p.slice(5), url); } catch (e) { return json({ error: 'server', msg: String(e && e.message || e).slice(0, 200) }, 500); } }
    const app = await loadApp(env.DB);
    if (p === '/api/health') {
      const g = await env.DB.prepare("SELECT v FROM appmeta WHERE k = 'ghlast'").first().catch(() => null);
      return json({ ok: !!app, app: APP_KIND, build: app ? app.build : null, label: app ? app.label : null, loader: LOADER, updater: g ? JSON.parse(g.v) : null });
    }
    if (!app) return res('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="font-family:-apple-system,sans-serif;text-align:center;padding:60px 20px;background:#0b0820;color:#fff"><h2>StackPulse</h2><p>Almost ready — the first version is being installed. Try again in a minute.</p>', 'text/html; charset=utf-8');
    if (p === '/' || p === '/index.html') {
      const tag = '"' + app.ver + '"';
      if (request.headers.get('If-None-Match') === tag) return new Response(null, { status: 304, headers: Object.assign({ ETag: tag }, NOFRAME) });
      return res(app.html, 'text/html; charset=utf-8', Object.assign({ ETag: tag }, NOFRAME));
    }
    if (p === '/sw.js') return res(app.sw, 'application/javascript; charset=utf-8');
    if (p === '/manifest.webmanifest') return res(app.manifest, 'application/manifest+json');
    if (p === '/icon.svg') return res(app.icon_svg, 'image/svg+xml');
    if (p === '/icon-192.png') return res(b64bytes(app.i192), 'image/png');
    if (p === '/icon-512.png') return res(b64bytes(app.i512), 'image/png');
    if (p === '/apple-touch-icon.png' || p === '/apple-touch-icon-precomposed.png') return res(b64bytes(app.apple), 'image/png');
    const f = app.files && app.files[p];
    if (f) return res(b64bytes(f.b64), f.type);
    return new Response('Not found', { status: 404 });
  }
};
