/* ---------- StackPulse games: daily challenge, ghost, tournament cups, boss battles, Survival, friends' challenges, gear ----------
   The rules (who is next, when a game ends, what today's challenge is, what each level opens) are in workers/meta.js, shared with the server.
   S.mode is what is being played: null (practice, or the bot in S.bot), or { k, p: player, ... }:
     ghost | daily { day } | cup, boss, surv { g: the game before this run, seen: last run counted } | chal { id, f, ms, n, look, gear, left } */
const dayOf = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const raceFmt = () => BOARD_FORMATS.includes(S.fmt) ? S.fmt : '333';
function mode() { if (ST.run) return null; const M = S.mode; return M && M.p === ACTIVE && !(M.k === 'daily' && M.day !== dayOf(Date.now())) ? M : null; }
const setMode = M => { S.mode = M ? Object.assign({ p: ACTIVE }, M) : null; saveS(); };
const myLook = () => activeP() ? activeP().avatar : defaultLook();
const myLevel = () => { const p = activeP(), me = p && meCache(p.id); return me ? me.level : 1; };
const myGear = () => (myStats().st || {}).gear || {};
const stepOf = r => ({ rid: r.id, ms: r.ms + (r.pen || 0), dnf: !!r.dnf, ok: !r.fast && !r.dnf });
const bestMs = f => { const b = bestOf(timesFor(f).filter(r => !r.fast)), a = b ? total(b) : Infinity, s = ((myStats().st || {}).best || {})[f]; const m = Math.min(a, s == null ? Infinity : s); return m === Infinity ? null : m; };

/* ---- the game being played, with the run on screen counted in ---- */
const gameRun = M => T.state === 'done' && T.last && T.last.g && T.last.g.id === M.g.id && M.seen !== T.last.id ? T.last : null;
function liveGame() { const M = mode(); if (!M || !M.g) return null; const r = gameRun(M); return r ? gameStep(M.g, stepOf(r)) : M.g; }
const gameName = g => g.k === 'cup' ? cupById(g.c).name : g.k === 'boss' ? botById(g.c).name : 'Survival';
const plural = (n, w) => n + '\u00a0' + w + (n === 1 ? '' : 's');
const fresh = (k, c, f) => ({ k, g: newGame(k, c, newRid(), f), rec: k === 'surv' ? survBest(f) : 0 });   // rec: the record to beat
const triesN = n => n + (n === 1 ? ' try' : ' tries');
/* count a run for good (Reset was pressed, or the app was closed on the finished run) */
function settleRun(r) {
  const M = mode(); if (!M || !r) return;
  if (M.g && r.g && r.g.id === M.g.id && M.seen !== r.id) {
    M.g = gameStep(M.g, stepOf(r)); M.seen = r.id;
    if (M.g.k === 'surv') { const all = LS.get('stk_surv', {}), me = all[ACTIVE] = all[ACTIVE] || {}; if (M.g.w > (me[M.g.f] || 0)) { me[M.g.f] = M.g.w; LS.set('stk_surv', all); } }
    if (M.g.over) setMode(M.g.won ? null : fresh(M.g.k, M.g.c, M.g.f)); else saveS();
  } else if (M.k === 'chal' && r.ch === M.id && M.seen !== r.id && !r.fast) {
    M.seen = r.id; M.left--; if (raceWon(r) || M.left < 1) setMode(null); else saveS();
  } else if (M.k === 'daily' && dailyNow().i > dailyNow(r).i) dailySet();   // done: on to the next one
}
const survBest = f => Math.max((LS.get('stk_surv', {})[ACTIVE] || {})[f] || 0, ((myStats().st || {}).surv || {})[f] || 0);

/* ---- today's challenge: what the server has, plus runs still on this phone ---- */
function dailyNow(skip) {
  const day = dayOf(Date.now()), sd = (myStats().st || {}).daily; let d = sd && sd.day === day ? fixDaily(sd) : newDaily(day);
  for (const r of mine()) if (r !== skip && !(ACTIVE && r.up) && dayOf(r.at) === day) d = dailyStep(d, { f: r.f, ms: r.ms + (r.pen || 0), pen: r.pen, dnf: r.dnf, ok: !r.fast && !r.dnf && r.f !== 'free', bot: r.b || 0, won: !!r.b && raceWon(r) });
  return d;
}
const dailyGoal = d => { d = d || dailyNow(); return dailyFor(d.day, d.i); };
const dailyLeft = d => d.n + ' of ' + dailyGoal(d).n;
const dailyWin = i => i ? { xp: XP_MORE, gold: GOLD.more } : { xp: XP_DAILY, gold: GOLD.daily };   // i: how many were done before it
const dailyNext = () => { const a = T.last && dailyNow(T.last), b = a && dailyNow(); return a && b.i > a.i ? b : null; };   // the run on screen finished one: what comes now
/* one line when the run on screen moved it on */
function dailySay() { if (!T.last) return ''; const a = dailyNow(T.last), b = dailyNow(); return b.i > a.i ? '📅 ' + (a.i ? 'Challenge' : 'Daily challenge') + ' done!' : b.n === a.n ? '' : '📅 ' + (b.i ? 'Challenge ' + (b.i + 1) : 'Daily challenge') + ': ' + dailyLeft(b); }

/* ---- who is being raced: everything the drawing and the bar need, or null ---- */
const foeBot = (b, x, more) => Object.assign({}, b, { key: 'b' + b.id, bot: b, ms: x.ms, drop: x.drop, tag: { b: b.id } }, more);
const foeTime = (k, n, ms, more) => Object.assign({ key: k, name: n[0].toUpperCase() + n.slice(1), say: n, bot: null, ms, drop: 0, tag: { vs: { k, n, ms } } }, more);
const hearts = (n, all) => '❤️'.repeat(Math.max(0, n)) + '🖤'.repeat(Math.max(0, all - n));
function curFoe(rid) {
  if (ST.run) return storyFoe();
  const f = S.fmt, M = mode(); if (!BOARD_FORMATS.includes(f)) return null;
  const bot = (b, more) => foeBot(b, botRace(b, f, rid || nextRid(b, f)), more);
  if (M && M.g && M.g.f === f) {
    const g = M.g, tag = { g: { k: g.k, c: g.c, id: g.id } };
    if (g.over) return null;
    if (g.k === 'surv') { const x = foeTime('surv', 'the clock', gameFoe(g, '').ms, { robot: '#39e6ff', hud: ['ROUND', String(g.w + 1)] }); Object.assign(x.tag, tag); x.key += g.w; return x; }
    const b = g.k === 'cup' ? botById(cupById(g.c).bots[g.w]) : botById(g.c), need = bossNeed(b.id);
    const x = bot(b, { hud: g.k === 'cup' ? [cupById(g.c).icon + ' RACE', (g.w + 1) + ' of 4'] : ['BOSS ' + hearts(need - g.w, need), 'YOU ' + hearts(need - g.l, need)], small: g.k === 'boss' });
    Object.assign(x.tag, tag); x.key += g.k + g.w + '-' + g.l; return x;
  }
  if (M && M.k === 'ghost') { const ms = bestMs(f); if (ms == null) return null; const x = foeTime('ghost', 'your ghost', ms, { look: myLook(), ghost: true }); x.tag.gh = 1; return x; }
  if (M && M.k === 'chal' && M.f === f) { const x = foeTime('chal', M.n, M.ms, { look: M.look, gear: M.gear, hud: ['TRIES', hearts(M.left, CHAL_TRIES)], small: true }); x.tag.ch = M.id; x.key += M.id + M.left; return x; }
  if (M && M.k === 'daily') { const G = dailyGoal(); if (G.kind === 'bot' && G.f === f) return bot(botById(G.bot)); }
  const b = (!M || M.k === 'daily') && curBot(); return b ? bot(b) : null;
}
/* the button on the timer: [icon, name, small words] or null */
function modeButton() {
  const M = mode(), f = S.fmt; if (!M) return null;
  if (M.g) { const g = M.g; return [g.k === 'cup' ? cupById(g.c).icon : g.k === 'boss' ? '🐲' : '🛡️', gameName(g), g.k === 'cup' ? 'Race ' + (g.w + 1) + ' of 4' : g.k === 'boss' ? 'You ' + g.w + ', boss ' + g.l : 'Round ' + (g.w + 1)]; }
  if (M.k === 'ghost') return ['👻', 'Your ghost', BOARD_FORMATS.includes(f) && bestMs(f) == null ? 'No time yet' : 'Change'];
  if (M.k === 'chal') return ['⚔️', 'vs ' + M.n, triesN(M.left)];
  if (M.k === 'daily') { const d = dailyNow(); return ['📅', d.i ? 'Challenge ' + (d.i + 1) : 'Daily', dailyLeft(d)]; }
  return null;
}
/* the second line before a race */
function modeLine() {
  if (ST.run) return storyLine();
  const M = mode(); if (!M) return '';
  if (M.g) { const g = M.g, b = g.k === 'surv' ? null : curFoe(); return g.k === 'surv' ? 'Survival · your record ' + plural(survBest(g.f), 'round') : gameName(g) + (g.k === 'cup' ? ' · next is ' + (b ? b.name : '') : ' · first to ' + bossNeed(g.c)); }
  if (M.k === 'ghost') return bestMs(S.fmt) == null ? 'Finish a run first, then race it' : 'Your own best time';
  if (M.k === 'chal') return M.n + ' sent you this time';
  if (M.k === 'daily') return dailyGoal().text;
  return '';
}

/* ---- words after a run ---- */
function gameSay() {
  const M = mode(), g = M && M.g && gameRun(M) ? liveGame() : null; if (!g || !g.over) return '';
  if (g.k === 'surv') return g.w ? '🛡️ You cleared ' + plural(g.w, 'round') + (g.w > M.rec ? '. New record!' : '') : 'The clock won. Try again!';
  if (g.won) return (g.k === 'cup' ? cupById(g.c).icon + ' You won the ' : '🏆 Boss beaten: ') + gameName(g) + '!';
  return g.k === 'cup' ? 'Out in race ' + (g.w + 1) + ' of 4' : gameName(g) + ' wins the battle';
}
function gameSub() {
  const M = mode(), r = T.last; if (!M || !r || r.fast) return '';
  if (M.g && gameRun(M)) {
    const g = liveGame(), x = raceOf(r);
    if (g.over) return (x.bot ? x.bot.name + '’s time ' : 'Time to beat ') + fmtMs(x.ms) + (g.k === 'surv' ? '  ·  record ' + plural(Math.max(g.w, survBest(g.f)), 'round') : '');
    if (g.k === 'surv') return 'Round ' + (g.w + 1) + ' is next: beat ' + fmtMs(survMs(g.f, g.w + 1));
    return g.k === 'cup' ? g.w + ' of 4 won. Next is ' + botById(cupById(g.c).bots[g.w]).name : 'You ' + g.w + ', ' + gameName(g) + ' ' + g.l + '. First to ' + bossNeed(g.c) + ' wins';
  }
  if (M.k === 'chal' && r.ch === M.id) { const x = raceOf(r); return x.won ? 'We’ll tell ' + M.n + ' you beat it' : M.left > 1 ? triesN(M.left - 1) + ' left' : 'That was your last try'; }
  return '';
}
function resetLabel() {
  if (ST.run) return storyLabel();
  const M = mode(), r = T.last; if (!M || !r) return 'Reset';
  if (M.g && gameRun(M)) { const g = liveGame(); return r.fast ? 'Go again' : !g.over ? 'Next race' : g.won ? 'Done' : 'Try again'; }
  if (M.k === 'chal' && r.ch === M.id) return r.fast || (!raceWon(r) && M.left > 1) ? 'Try again' : 'Done';
  if (M.k === 'daily' && dailyNext()) return 'Next';
  return 'Reset';
}

/* ---- win dance: your own player, in the space above the words ---- */
let danceT = 0;
function danceEnd() { clearTimeout(danceT); if (!danceT) return; danceT = 0; $('scene').innerHTML = ''; $('scene').hidden = true; document.body.classList.remove('racing'); }
function winDance() {
  const cols = gearItem('cups', myGear().cups).c;
  $('scene').innerHTML = danceHtml(gearItem('dance', myGear().dance).id) + Array.from({ length: 14 }, (_, i) => '<i class="cf" style="left:' + (4 + i * 7) + '%;background:' + cols[i % 3] + ';animation-delay:' + (i * 7 % 10) / 10 + 's"></i>').join('');
  $('scene').hidden = false; document.body.classList.add('racing'); scenePlace();
  clearTimeout(danceT); danceT = setTimeout(danceEnd, 3400);
}
const danceHtml = id => '<div class="dance d-' + id + '">' + fullSVG(fixedLook(myLook()), 120) + '</div>';

/* ---- starting and leaving ---- */
const gameStarted = () => { const M = mode(), g = M && M.g ? liveGame() : null; return g && !g.over && g.w + g.l > 0 ? g : null; };
/* ask first when a cup, boss battle or Survival run is under way */
function leaving(go) {
  const g = gameStarted(); if (!g) { go(); return; }
  openSheet('<h2>Leave this game?</h2><p class="muted">' + esc(gameName(g)) + ': ' + plural(g.w, g.k === 'surv' ? 'round' : 'race') + ' won so far. If you leave, it starts again from the beginning next time.</p><div class="sheetbtns"><button class="btn" id="lvYes">Leave</button><button class="btn main" id="lvNo">Keep playing</button></div>',
    () => { $('lvNo').onclick = closeSheet; $('lvYes').onclick = () => { settleRun(T.last); setMode(null); closeSheet(); go(); }; });
}
function play(M, f) { if (T.state === 'running') return; leaving(() => { reset(); if (f) S.fmt = f; setMode(M); closeSheet(); setState('idle'); go('timer'); }); }
const startGame = (k, c) => { const f = raceFmt(); play(fresh(k, c, f), f); };
function pickFmt(f) {
  if (ST.run || T.state === 'running' || f === S.fmt) return;
  leaving(() => { reset(); S.fmt = f; const M = mode(); if (M && M.g) setMode(BOARD_FORMATS.includes(f) ? fresh(M.k, M.g.c, f) : null); else if (M && M.k === 'chal') setMode(null); saveS(); reset(); renderTimerInfo(); });
}
function startDaily() {
  if (T.state === 'running') return;
  leaving(() => { reset(); setMode({ k: 'daily', day: dayOf(Date.now()) }); dailySet(); closeSheet(); setState('idle'); go('timer'); });
}
/* the pattern and bot that today's challenge needs now */
function dailySet() {
  const G = dailyGoal(); if (G.kind === 'wins' && !botOpen(botById(S.bot) || BOTS[BOTS.length - 1])) S.bot = 1;
  if (G.f && G.kind !== 'mix') S.fmt = G.f; saveS();
}

/* ---- the Play sheet ---- */
const playRow = (id, icon, name, text, more) => '<button class="item" id="' + id + '"><span class="ic">' + icon + '</span><span class="pt"><b>' + name + '</b><small>' + text + '</small>' + (more || '') + '</span></button>';
function playSheet() {
  if (T.state === 'running') return;
  const d = dailyNow(), G = dailyGoal(d), f = raceFmt(), nm = esc(fmtById(f).name), st = myStats().st || {}, best = bestMs(f), M = mode(), wait = chalCount();
  openSheet('<h2>Play</h2><div class="card day' + (d.i ? ' ok' : '') + '">' + playRow('pDaily', G.icon, d.i ? 'Challenge ' + (d.i + 1) : 'Daily challenge', esc(G.text) + ' · +' + dailyWin(d.i).xp + ' XP, +' + dailyWin(d.i).gold + ' ' + COIN, '<span class="prog"><i style="width:' + Math.round(100 * Math.min(1, d.n / G.n)) + '%"></i></span><small>' + dailyLeft(d) + (d.i ? ' · ✓ ' + d.i + ' done today' : '') + '</small>') + '</div><div class="card advc">' + playRow('pStory', '📖', 'Storyline', stAll()[ACTIVE] ? 'Level ' + (+stAll()[ACTIVE].lv || 1) + ' hero · carry on in ' + ((SD.landById(stAll()[ACTIVE].land) || SD.LANDS[0]).name) : 'Explore, fight monsters with real stacks, beat the boss') + '</div><div class="card">' +
    playRow('pBot', '🤖', 'Race a bot', 'Pick from ' + BOTS.length + ' opponents') +
    playRow('pGhost', '👻', 'Race your ghost', best == null ? 'Finish a ' + nm + ' run first' : 'Beat your own ' + nm + ' best, ' + fmtMs(best)) +
    playRow('pCup', '🏆', 'Tournament cups', 'Beat 4 bots in a row to win a cup') +
    playRow('pBoss', '🐲', 'Boss battles', 'Take all the hearts of a top bot') +
    playRow('pSurv', '🛡️', 'Survival', survBest(f) ? 'Beat the clock. Your record: ' + plural(survBest(f), 'round') : 'Beat the clock. It gets faster every round') +
    playRow('pChal', '⚔️', 'Challenge a friend', wait ? '<b class="hot">' + wait + ' waiting for you</b>' : 'Send your time to a friend to beat') +
    playRow('pStore', '🛍️', 'Store', 'You have ' + goldNow().toLocaleString() + ' ' + COIN + ' to spend') +
    playRow('pGear', '🎨', 'My cups, table and dance', 'From levels and the Store') + '</div>' +
    '<div class="sheetbtns">' + (M || curBot() ? '<button class="btn" id="pNone">Just me, no race</button>' : '') + '<button class="btn" id="pClose">Close</button></div>',
    box => {
      box.scrollTop = 0;
      $('pDaily').onclick = startDaily; $('pStory').onclick = storyOpen; $('pBot').onclick = botSheet; $('pCup').onclick = cupSheet; $('pBoss').onclick = bossSheet; $('pSurv').onclick = survSheet; $('pChal').onclick = chalSheet; $('pGear').onclick = gearSheet; $('pStore').onclick = () => storeSheet(); $('pClose').onclick = closeSheet;
      $('pGhost').onclick = () => { if (best == null) toast('Finish a ' + fmtById(f).name + ' run first, then race it'); else play({ k: 'ghost' }, f); };
      if ($('pNone')) $('pNone').onclick = () => { leaving(() => { S.bot = 0; play(null); }); };
    });
}
const backBtn = '<div class="sheetbtns"><button class="btn" id="gmBack">‹ Play</button></div>';
const opened = box => { box.scrollTop = 0; $('gmBack').onclick = playSheet; };
const inFmt = () => 'You’re racing ' + esc(fmtById(raceFmt()).name) + '. To change it, pick another pattern on the timer first.';
function cupSheet() {
  const st = myStats().st || {};
  openSheet('<h2>Tournament cups</h2><p class="muted">Beat 4 bots in a row, each one faster. One loss and you’re out. ' + inFmt() + '</p>' + CUPS.map(c => {
    const open = cupOpen(c, st), n = (st.cups || {})[c.id] || 0;
    return '<button class="bot cupr' + (open ? '' : ' lk') + '" data-cup="' + c.id + '"><span class="big">' + c.icon + '</span><span class="bi"><b>' + (open ? '' : '🔒 ') + c.name + '</b><small>' + (open ? n ? '🏆 Won ' + plural(n, 'time') : 'Not won yet' : c.shop ? 'In the Store for ' + shopById(c.shop).cost + ' ' + COIN : 'Win the ' + cupById(c.needs).name + ' first') + ' · win +' + c.gold + ' ' + COIN + '</small><span class="faces">' + c.bots.map(i => botFace(botById(i), 34)).join('') + '</span></span></button>';
  }).join('') + backBtn, box => { opened(box); box.querySelectorAll('[data-cup]').forEach(b => b.onclick = () => { const c = cupById(b.dataset.cup); if (!cupOpen(c, st) && c.shop) { itemSheet(c.shop, cupSheet); return; } if (!cupOpen(c, st)) { toast('🔒 ' + (ACTIVE ? '' : 'Make a player, then: ') + 'Win the ' + cupById(c.needs).name + ' first'); return; } startGame('cup', c.id); }); });
}
function bossSheet() {
  const st = myStats().st || {};
  openSheet('<h2>Boss battles</h2><p class="muted">Every race you win takes a heart from the boss. Every loss takes one from you. ' + inFmt() + '</p>' + BOSSES.map(id => {
    const b = botById(id), open = botOpen(b), n = (st.boss || {})[id] || 0, a = b.ach && achById(b.ach);
    return '<button class="bot' + (open ? '' : ' lk') + (id === 14 ? ' boss' : '') + '" data-boss="' + id + '">' + botFace(b, 52) + '<span class="bi"><b>' + (open ? '' : '🔒 ') + esc(b.name) + '</b><small>' + hearts(bossNeed(id), 0) + ' Best of ' + (bossNeed(id) * 2 - 1) + '</small><small' + (n ? ' class="win"' : '') + '>' + (open ? n ? '🏆 Beaten ' + plural(n, 'time') : 'Not beaten yet' : 'To unlock: ' + esc(a.desc)) + '</small></span></button>';
  }).join('') + backBtn, box => { opened(box); box.querySelectorAll('[data-boss]').forEach(el => el.onclick = () => { const b = botById(+el.dataset.boss); if (!botOpen(b)) { toast('🔒 ' + (ACTIVE ? '' : 'Make a player, then: ') + achById(b.ach).desc); return; } startGame('boss', b.id); }); });
}
function survSheet() {
  const f = raceFmt();
  openSheet('<h2>Survival</h2><p class="muted">Beat the clock. It gets faster after every round, and one miss ends it. ' + inFmt() + '</p><div class="stats" style="margin-top:12px;grid-template-columns:1fr 1fr"><div class="stat"><b>' + survBest(f) + '</b><span>Your record in rounds</span></div><div class="stat"><b>' + fmtMs(survMs(f, 1)) + '</b><span>Round 1 time</span></div></div><div class="sheetbtns"><button class="btn" id="svBoard">🏆 Leaderboard</button><button class="btn main" id="svGo">Start</button></div>' + backBtn,
    box => { opened(box); $('svGo').onclick = () => startGame('surv', 0); $('svBoard').onclick = () => { closeSheet(); boardBy = 'surv'; boardF = f; go('board'); }; });
}

/* ---- friends' challenges ---- */
let chalN = 0, chalFor = '', chalQuiet = '';
const chalCount = () => chalFor === ACTIVE ? chalN : 0;
const setChals = n => { chalN = n || 0; chalFor = ACTIVE; };
const CH_ERR = { chal_full: '3 challenges are already waiting for them. Let them play first.', slow_down: 'That’s a lot of challenges today. Try again tomorrow.', no_time: 'You need a saved time in that pattern first', not_friends: 'You’re not friends any more' };
const netErr = e => CH_ERR[e.code] || (navigator.onLine ? 'That didn’t work. Try again.' : 'You need to be online for this');
/* tries used on this phone that the server hasn't heard about yet */
const triesHere = id => mine().filter(r => r.ch === id && !r.up && !r.fast).length;
async function chalSheet() {
  const p = activeP(); if (!p) { toast('Make a player first'); editPlayer(null); return; }
  openSheet('<h2>Friend challenges</h2><p class="muted">Send a friend your time. They get ' + CHAL_TRIES + ' tries to beat it, racing a drawing of you.</p><div id="chIn"><div class="empty">Loading…</div></div><div class="sheetbtns"><button class="btn main" id="chNew">⚔️ Challenge a friend</button></div><div id="chOut"></div>' + backBtn, box => { opened(box); $('chNew').onclick = chalWho; });
  const paint = j => {
    if (activeP() !== p) return; const list = j.waiting.map(c => Object.assign({}, c, { left: c.left - triesHere(c.id) })).filter(c => c.left > 0);
    setChals(list.length); renderWho(); paintRace(); if (!$('chIn')) return;
    $('chIn').innerHTML = list.map((c, i) => '<div class="card ask" style="margin-top:12px"><div class="prow">' + avatarHtml(c.avatar, 48) + '<span class="pn" style="cursor:default"><span>Beat ' + esc(c.name) + '’s ' + fmtMs(c.ms) + '<small>' + esc(fmtById(c.f).name) + ' · ' + triesN(c.left) + ' left</small></span></span></div><div class="sheetbtns" style="margin-top:6px"><button class="btn" data-no="' + esc(c.id) + '">No thanks</button><button class="btn main" data-go="' + i + '">Race</button></div></div>').join('') || '<div class="empty">Nothing waiting for you right now.</div>';
    $('chIn').querySelectorAll('[data-no]').forEach(b => b.onclick = async () => { try { paint(await api('chals/no', { id: b.dataset.no })); } catch (e) { toast(netErr(e)); } });
    $('chIn').querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const c = list[+b.dataset.go]; play({ k: 'chal', id: c.id, f: c.f, ms: c.ms, n: c.name, look: c.avatar, gear: c.gear, left: c.left }, c.f); });
    $('chOut').innerHTML = j.sent.length ? '<h3>Sent by you</h3><div class="card">' + j.sent.map(c => '<div class="prow"><span class="pn" style="cursor:default"><span>' + esc(c.name) + '<small>' + esc(fmtById(c.f).name) + ' · ' + fmtMs(c.ms) + '</small></span></span><span class="muted" style="font-weight:800">' + ['Waiting', 'Beat it!', 'You won'][c.res] + '</span></div>').join('') + '</div>' : '';
  };
  try { await sync(); paint(await api('chals')); } catch (e) { if ($('chIn')) $('chIn').innerHTML = '<div class="empty">' + netErr(e) + '</div>'; }
}
async function chalWho() {
  openSheet('<h2>Who do you want to challenge?</h2><div class="card" id="cwList"><div class="empty">Loading…</div></div><div class="sheetbtns"><button class="btn" id="cwBack">‹ Back</button></div>', () => { $('cwBack').onclick = chalSheet; });
  try {
    const j = await api('friends'); if (!$('cwList')) return;
    $('cwList').innerHTML = j.friends.length ? j.friends.map((x, i) => '<div class="prow"><button class="pn" data-i="' + i + '">' + avatarHtml(x.avatar, 44) + '<span>' + esc(x.name) + '<small>Level ' + x.level + '</small></span></button></div>').join('') : '<div class="empty">No friends yet.<div class="sheetbtns"><button class="btn main" id="cwAdd">👋 Add a friend</button></div></div>';
    if ($('cwAdd')) $('cwAdd').onclick = () => friendsSheet();
    $('cwList').querySelectorAll('[data-i]').forEach(b => b.onclick = () => chalSend(j.friends[+b.dataset.i]));
  } catch (e) { if ($('cwList')) $('cwList').innerHTML = '<div class="empty">' + netErr(e) + '</div>'; }
}
function chalSend(x) {
  const last = f => timesFor(f).filter(r => !r.fast && !r.dnf).pop(), rows = BOARD_FORMATS.filter(f => bestMs(f) != null);
  openSheet('<h2>Challenge ' + esc(x.name) + '</h2><p class="muted">Pick the time to send. ' + esc(x.name) + ' sees it and your avatar.</p><div class="card" style="margin-top:10px">' + (rows.map(f => '<div class="chrow"><b>' + esc(fmtById(f).name) + '</b><button class="btn small" data-f="' + f + '" data-w="best"><small>Best</small>' + fmtMs(bestMs(f)) + '</button>' + (last(f) ? '<button class="btn small" data-f="' + f + '" data-w="last"><small>Last</small>' + fmtMs(total(last(f))) + '</button>' : '<span></span>') + '</div>').join('') || '<div class="empty">Finish a run first, then send it.</div>') + '</div><div class="sheetbtns"><button class="btn" id="csBack">‹ Back</button></div>',
    box => {
      box.scrollTop = 0; $('csBack').onclick = chalWho;
      box.querySelectorAll('[data-f]').forEach(b => b.onclick = async () => {
        box.querySelectorAll('[data-f]').forEach(q => { q.disabled = true; });
        try { await sync(); const j = await api('chals/send', { code: x.code, f: b.dataset.f, which: b.dataset.w }); chalSheet(); toast('⚔️ Sent ' + fmtMs(j.ms) + ' to ' + j.to); }
        catch (e) { toast(netErr(e)); box.querySelectorAll('[data-f]').forEach(q => { q.disabled = false; }); }
      });
    });
}
/* from the "me" check: challenges waiting, and how the ones I sent ended */
function chalNews(j) {
  setChals(j.chals); const list = j.results || []; if (!list.length) return;
  for (const r of list) popQueue.push({ icon: '⚔️', title: r.beaten ? r.name + ' beat your time!' : 'Your time held!', sub: r.beaten ? 'In ' + fmtById(r.f).name + '. Send a faster one?' : r.name + ' couldn’t beat your ' + fmtById(r.f).name + ' time' });
  showPops(); api('chals/seen', {}).catch(() => {});
}

/* ---- gear ---- */
const GEAR_NAMES = { cups: 'Cup colours', table: 'Table', dance: 'Win dance' };
const cupIcon = c => '<svg viewBox="-12 -20 24 22" width="26" height="24" aria-hidden="true">' + scCup(c) + '</svg>';
function gearPreview(g) {
  const c = gearItem('cups', g.cups).c, t = gearItem('table', g.table).c, at = [[-22, 0, 0], [0, 0, 1], [22, 0, 2], [-11, -18, 1], [11, -18, 2], [0, -36, 0]];
  return danceHtml(gearItem('dance', g.dance).id) + '<svg viewBox="-60 -58 120 74" width="150" height="92" aria-hidden="true"><rect x="-56" y="0" width="112" height="13" rx="6" fill="' + t[0] + '" stroke="' + t[1] + '" stroke-width="2"/>' + at.map(p => '<g transform="translate(' + p[0] + ',' + p[1] + ')">' + scCup(c[p[2]]) + '</g>').join('') + '</svg>';
}
function gearSheet() {
  const p = activeP(), lv = myLevel(), g = Object.assign({ cups: 'classic', table: 'night', dance: 'cheer' }, myGear());
  openSheet('<h2>My cups, table and dance</h2><p class="muted">You see them in every race, and friends see them in your challenges. You’re level ' + lv + '.</p><div class="ed-prev gearp" id="grPrev"></div>' +
    Object.keys(GEAR).map(k => '<div class="ed-row"><b>' + GEAR_NAMES[k] + '</b><div class="opts wrap">' + GEAR[k].map(x => '<button class="opt gr' + (gearOpen(x, lv, myOwn()) ? '' : ' lk') + '" data-k="' + k + '" data-v="' + x.id + '">' + (k === 'cups' ? '<span class="gc">' + x.c.map(cupIcon).join('') + '</span>' : k === 'table' ? '<span class="gt" style="background:' + x.c[0] + ';border-color:' + x.c[1] + '"></span>' : '') + x.name + '<small>' + (gearOpen(x, lv, myOwn()) ? '&nbsp;' : x.shop ? shopById(x.shop).cost + ' ' + COIN : 'Level ' + x.lv) + '</small></button>').join('') + '</div></div>').join('') + backBtn,
    box => {
      opened(box);
      const paint = () => { $('grPrev').innerHTML = gearPreview(g); box.querySelectorAll('.gr').forEach(b => b.classList.toggle('on', g[b.dataset.k] === b.dataset.v)); };
      box.querySelectorAll('.gr').forEach(b => b.onclick = async () => {
        const k = b.dataset.k, it = gearItem(k, b.dataset.v), old = g[k];
        if (it.shop && !myOwn()[it.shop]) { itemSheet(it.shop, gearSheet); return; }
        if (it.lv > lv) { toast('🔒 ' + (p ? '' : 'Make a player, then: ') + it.name + ' opens at level ' + it.lv); return; }
        if (!p) { toast('Make a player to change these'); return; }
        g[k] = it.id; paint();
        try { const j = await api('player/update', { name: p.name, avatar: p.avatar, gear: g }, p.key); setMe(j.player); }
        catch (e) { g[k] = old; if ($('grPrev')) paint(); toast(navigator.onLine ? 'Could not save. Try again.' : 'You need to be online for this'); }
      });
      paint();
    });
}
