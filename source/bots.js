/* ---------- StackPulse bots: pick an opponent, race it, win or lose ----------
   Who the bots are, their times and what unlocks them is in workers/meta.js (the server checks every win with the same code). */
function robotSVG(col, px) {
  return '<svg class="bust" width="' + px + '" height="' + px + '" viewBox="-56 -214 112 112" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    TL(0, -190, 0, -200, 3, '#9aa0b4') + C(0, -203, 6, col) + R(-46, -158, 10, 24, 4, '#7d84a0') + R(36, -158, 10, 24, 4, '#7d84a0') +
    P('M-44,-98 C-44,-116 -30,-120 0,-120 C30,-120 44,-116 44,-98 Z', '#7d84a0') + R(-38, -190, 76, 68, 16, '#d8dbe8') + R(-29, -174, 58, 26, 11, '#1b0f45') +
    C(-13, -161, 6.5, col, 0) + C(13, -161, 6.5, col, 0) + C(-11, -163, 2, '#fff', 0) + C(15, -163, 2, '#fff', 0) +
    PN('M-14,-136 H14 M-14,-140 V-132 M-5,-140 V-132 M5,-140 V-132 M14,-140 V-132', 'none', ' stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"') + '</svg>';
}
const botFace = (b, px) => b.mon ? '<span class="av" style="width:' + px + 'px;height:' + px + 'px">' + storyMon(b.mon, px) + '</span>' : b.robot ? '<span class="av" style="width:' + px + 'px;height:' + px + 'px">' + robotSVG(b.robot, px) + '</span>' : avatarHtml(b.look, px);
const myStats = () => { const p = activeP(); return p && meCache(p.id) || { st: {}, ach: {} }; };
const myOwn = () => (myStats().st || {}).own || {};
const botOpen = b => botUnlocked(b, myStats().ach || {}, myOwn());
/* the bot being raced now: none on Practice, and none if this player hasn't unlocked the one picked earlier */
function curBot() { const b = botById(S.bot); return b && BOARD_FORMATS.includes(S.fmt) && botOpen(b) ? b : null; }

/* a saved run that was a race: { bot (null for a ghost, the Survival clock or a friend), name, ms (the time to beat), won }, or null */
function raceOf(r) {
  const vs = r && r.vs, bot = r && !vs && r.b && botById(r.b), ms = vs ? vs.ms : bot ? botRace(bot, r.f, r.id).ms : null;
  return ms == null ? null : { bot: bot || null, name: vs ? vs.n : bot.name, ms, won: !r.fast && !r.dnf && total(r) <= ms };
}
const capFirst = s => s[0].toUpperCase() + s.slice(1);
const raceWon = r => { const x = raceOf(r); return !!x && x.won; };
/* wins: what the server has, plus runs still waiting to be sent (a guest's are all on the phone) */
const winsVs = id => ((myStats().st || {}).bots || {})[id] || 0;
const waitingWins = id => !botOpen(botById(id)) ? 0 : mine().filter(r => r.b === id && !(ACTIVE && r.up) && raceWon(r)).length;
const allWins = id => winsVs(id) + waitingWins(id);

/* The next race's run id, one per bot and pattern: made before the run, so the time to beat is known, and used up by it.
   Each new time is at least 2% away from the last one. Opening the list gives new times too, but keeps "drops a cup" as it was,
   so nobody can open and close it until a bot is having a bad day. */
const NEXT = {}, LAST_MS = {};
function nextRid(b, f, fresh) {
  const k = b.id + ':' + f, was = NEXT[k];
  if (was && !fresh) return was;
  const old = was && botRace(b, f, was), last = old ? old.ms : LAST_MS[k], gap = botUsual(b, f) * 0.02;
  for (let i = 0; i < 1000; i++) {
    const id = newRid(), x = botRace(b, f, id);
    if ((last == null || Math.abs(x.ms - last) >= gap) && (!old || !old.drop === !x.drop)) return NEXT[k] = id;
  }
  return NEXT[k] = was || newRid();
}
function raceId() {
  const x = curFoe(), b = x && x.bot; if (!b) return newRid();
  const id = nextRid(b, S.fmt), k = b.id + ':' + S.fmt; LAST_MS[k] = botRace(b, S.fmt, id).ms; delete NEXT[k];
  return id;
}
function raceStart() { const x = curFoe(T.rid); T.race = x ? { foe: x, ms: x.ms, drop: x.drop, fin: false } : null; }
/* how far the bot is, 0 to 1. A dropped cup holds it at half way for a moment. */
function raceAt(R, el) { const run = R.ms - R.drop, half = run / 2; return el < half ? el / run : el < half + R.drop ? 0.5 : Math.min(1, (el - R.drop) / run); }
function raceTick(el) {
  const R = T.race; if (!R || !$('raceFill')) return;
  if (R.fin) { sceneDraw(1, 0, true, el); return; }
  if (R.foe.mon && el < R.ms) { $('raceFill').style.width = 100 * el / R.ms + '%'; $('raceNow').textContent = 'Time left ' + ((R.ms - el) / 1000).toFixed(1) + '\u00a0s'; sceneDraw(el / R.ms, 0, false, el); return; }
  $('raceFill').style.width = 100 * raceAt(R, el) + '%';
  const run = R.ms - R.drop, oops = R.drop && el >= run / 2 && el < run / 2 + R.drop, p = raceAt(R, el);
  $('raceNow').textContent = oops ? 'Dropped a cup!' : sceneUp(S.fmt)(p) ? 'Stacking up' : 'Stacking down';
  sceneDraw(p, oops ? (el - run / 2) / R.drop : 0, false);
  if (el >= R.ms) { R.fin = true; $('raceBar').classList.add('fin'); $('raceNow').textContent = (R.foe.mon ? 'Time’s up at ' : 'Done in ') + fmtMs(R.ms); beep(330, 0.2, 0.2); }
}
function raceSay() {
  if (ST.run) return storySay();
  const x = raceOf(T.last); if (!x) return T.last && dailySay() || '';
  if (T.last.fast) return 'Too fast to count as a race';
  const g = gameSay(); if (g) return g;
  if (T.last.dnf) return 'DNF, so ' + x.name + ' wins';
  const d = Math.abs(total(T.last) - x.ms), by = d < 10 ? d + '\u00a0ms' : fmtMs(d, 2) + (d < 60000 ? '\u00a0s' : '');
  return x.won ? (d ? '🏆 You beat ' + x.name + ' by ' + by : '🏆 A tie! It counts as your win') : capFirst(x.name) + ' won by ' + by;
}
function raceSub() { if (ST.run) return storySub(); const g = gameSub(); if (g) return g; const x = raceOf(T.last), d = dailySay(); if (!x.bot || d) return capFirst(x.name) + '’s\u00a0time\u00a0' + fmtMs(x.ms) + (d ? '  ·  ' + d : ''); const n = allWins(x.bot.id); return x.bot.name + '’s\u00a0time\u00a0' + fmtMs(x.ms) + '  ·  ' + (n ? n + '\u00a0win' + (n === 1 ? '' : 's') + ' so far' : 'No wins yet'); }

/* the button (before a run) and the bar (during one) */
function paintRace() {
  const st = T.state, b = st === 'done' ? null : curFoe(), x = st === 'done' ? raceOf(T.last) : null, live = st === 'running' ? T.race : b, scr = $('scr-timer').classList;
  scr.toggle('race', !!x && !T.last.fast); scr.toggle('won', !!x && x.won); scr.toggle('lost', !!x && !x.won);
  $('raceBtn').hidden = st !== 'idle';
  $('raceBar').hidden = !live || !['hold', 'ready', 'running'].includes(st);
  const show = ST.run ? (st === 'running' && T.race ? T.race.foe : curFoe()) : $('raceBar').hidden ? null : st === 'running' ? T.race.foe : b;
  if (st !== 'done') paintSub();
  if (st !== 'done' || !x || !x.won) danceEnd();
  if (!danceT) sceneShow(show); if (show && st !== 'running') { if (ST.run && x) sceneEnd(show, x.won); else sceneDraw(0, 0, false); }
  if (st === 'idle' && ST.run) { const m = storyButton(); $('raceBtn').innerHTML = m[0] + ' <b>' + m[1] + '</b>'; }
  else if (st === 'idle') {
    const m = modeButton(), day = dailyNow();
    $('raceBtn').innerHTML = m ? (b && !b.ghost && b.name !== 'The clock' ? botFace(b, 32) : m[0]) + '<b>' + esc(m[1]) + '</b><small>' + esc(m[2]) + '</small>' : b ? botFace(b, 32) + '<b>vs ' + esc(b.name) + '</b><small>Change</small>' : '🎮 <b>Play</b><small>' + (chalCount() ? '⚔️ ' + chalCount() + ' waiting' : '📅 ' + dailyLeft(day)) + '</small>';
  }
  if (st === 'hold' || st === 'ready' || (st === 'running' && T.race && !$('raceFill'))) {
    const w = T.race && st === 'running' ? T.race.foe : b; $('raceBar').classList.remove('fin');
    $('raceBar').innerHTML = w ? botFace(w, 40) + '<div class="rb"><div class="rl"><b>' + esc(w.name) + '</b><span id="raceNow">Ready</span></div><div class="rt"><i id="raceFill"></i></div></div>' : '';
  }
}

/* pick an opponent */
function botSheet() {
  const f = BOARD_FORMATS.includes(S.fmt) ? S.fmt : '333', now = mode() ? null : curBot(), me = myStats();
  const row = b => {
    const open = botOpen(b), n = allWins(b.id), a = b.ach && achById(b.ach), pr = a && a.prog(me.st || {});
    return '<button class="bot' + (now === b ? ' on' : '') + (open ? '' : ' lk') + (b.id === 14 ? ' boss' : '') + '" data-bot="' + b.id + '">' + botFace(b, 52) + '<span class="bi"><b>' + (open ? '' : '🔒 ') + esc(b.name) + '</b><small>' + esc(b.title) + ' · skill\u00a0' + botLevel(b) + '</small>' +
      '<small class="pay">' + (n ? 'Win' : 'First win') + ' +' + botXp(b, !n) + '\u00a0XP, +' + botGold(b, !n) + '\u00a0' + COIN + '</small>' + (open ? '<small>' + esc(b.blurb) + '</small>' + (n ? '<small class="win">🏆 Beaten ' + n + ' time' + (n === 1 ? '' : 's') + '</small>' : '') : b.shop ? '<small>In the Store for ' + shopById(b.shop).cost + ' ' + COIN + '</small>' : '<small>To unlock: ' + esc(a.desc) + (pr[1] > 1 ? ' (' + pr[0] + '\u00a0of\u00a0' + pr[1] + ')' : '') + '</small>') +
      '</span><span class="sk"><small>' + (open ? 'Time to beat' : 'Usually') + '</small>' + (open ? fmtMs(botRace(b, f, nextRid(b, f, true)).ms) : fmtMs(botUsual(b, f), 1)) + '</span></button>';
  };
  openSheet('<h2>Pick an opponent</h2><p class="muted">The bot starts when you lift your hands. Beat its ' + esc(fmtById(f).name) + ' time to win. Its time changes every race. Harder bots give more XP and gold.</p>' +
    (ACTIVE ? '' : '<p style="color:var(--yellow);font-weight:800;margin-top:8px">Make a player to unlock more bots and keep your wins.</p>') +
    '<div class="sheetbtns" style="margin-bottom:10px"><button class="btn" id="botNone">No bot, just me</button><button class="btn" id="botClose">‹ Play</button></div>' + BOTS.map(row).join(''),
    box => {
      const pickBot = id => { if (T.state === 'running') return; leaving(() => { S.bot = id; play(null, id ? f : null); }); };
      $('botNone').onclick = () => pickBot(0); $('botClose').onclick = playSheet;
      box.scrollTop = 0;
      box.querySelectorAll('[data-bot]').forEach(el => el.onclick = () => {
        const b = botById(+el.dataset.bot);
        if (!botOpen(b) && b.shop) { itemSheet(b.shop, botSheet); return; }
        if (!botOpen(b)) { const a = achById(b.ach); toast('🔒 ' + (ACTIVE ? '' : 'Make a player, then: ') + a.desc); return; }
        pickBot(b.id);
      });
    });
}
$('raceBtn').onclick = () => ST.run ? storyBack() : playSheet();
