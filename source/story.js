/* ---------- StackPulse storyline: the screens ----------
   Rules are in storydata.js (SD), drawings in storyart.js (SA), the land and walking in storyworld.js (LAND, WORLD).
   #story covers the app while the story is open (ST.on). When it is time to stack, it steps aside and the normal timer is used (ST.run says for what):
     { k: 'fight', a: attack } | { k: 'trial', id, f, ms } | { k: 'warm' }
   A story stack is saved as an ordinary time (it counts for bests, XP and the boards). Nothing about the story goes into S or a run except the name and time raced (vs).
   Saves: stk_story = { player id ('' = guest): save }, and a copy on the server for players. The copy with the highest n wins. */
const ST = { on: false, run: null, s: null, b: null, page: '', fmt: '333', pick: 'quick', tip: 0 };
const stEl = $('story'), stFace = (look, px) => avatarHtml(look, px), stGold = n => '<span class="st-gold">' + COIN + ' ' + n + '</span>', secs = ms => fmtMs(ms, 2);
const stAll = () => { const a = LS.get('stk_story', {}); return a && typeof a === 'object' && !Array.isArray(a) ? a : {}; };
let stTimer = 0;
function stSave(quiet) {   // quiet: only on this phone
  const s = ST.s; if (!s) return; s.n++; s.at = Date.now(); const all = stAll(); all[ST.p] = s; LS.set('stk_story', all);
  if (!quiet) { clearTimeout(stTimer); stTimer = setTimeout(stPush, 1200); }
}
function stPush() { const p = PLAYERS.find(x => x.id === ST.p), s = ST.s || (p && stAll()[p.id]); if (p && s && navigator.onLine) api('story', { d: s }, p.key).catch(() => {}); }
/* kept in step with players: the first player takes over a guest's story; a removed player's copy leaves the phone; a backup brings back what is newer */
function storyMove(from, to) { const all = stAll(); if (all[from] && !all[to]) { all[to] = all[from]; delete all[from]; LS.set('stk_story', all); } }
function storyDrop(id) { const all = stAll(); if (all[id]) { delete all[id]; LS.set('stk_story', all); } }
function storyRestore(o) { const all = stAll(); let n = 0; if (o && typeof o === 'object') for (const id of Object.keys(o)) { const s = SD.fixSave(o[id]); if (s && /^([a-f0-9]{32})?$/.test(id) && !(all[id] && all[id].n >= s.n)) { all[id] = s; n++; } } if (n) LS.set('stk_story', all); return n; }

/* ---- sounds ---- */
const tune = (l, gap, vol) => l.forEach((f, i) => setTimeout(() => beep(f, .16, vol || .18), i * (gap || 90)));
const SFX = { coin: () => beep(1480, .1, .12), hit: () => tune([220, 160], 60, .3), crit: () => tune([660, 880, 1320], 70), ouch: () => tune([200, 140], 110, .3), win: () => tune([523, 659, 784, 1047], 120), lose: () => tune([392, 330, 262], 180), open: () => tune([784, 1047], 90), up: () => tune([659, 784, 988, 1319], 100), meet: () => tune([330, 311, 330], 80) };

/* ---- opening and closing ---- */
function stShow(page, html, after) {
  if (ST.page === 'world' && page !== 'world') WORLD.stop();
  ST.page = page; stEl.className = 'story on p-' + page; stEl.innerHTML = html; stEl.scrollTop = 0; if (after) after(); const b = stEl.querySelector('.st-body'); if (b) b.scrollTop = 0;
}
const on = (id, f) => { if ($(id)) $(id).onclick = f; };
async function storyOpen() {
  if (T.state === 'running' || ST.on) return;
  reset(); closeSheet(); go('timer'); ST.on = true; ST.p = ACTIVE; ST.b = null; document.body.classList.add('storyon');
  stShow('wait', '<div class="st-mid"><div class="empty">Opening the storyline…</div></div>');
  let s = SD.fixSave(stAll()[ACTIVE]); const p = activeP();
  if (p && navigator.onLine) try {
    const j = await Promise.race([api('story'), new Promise((_, no) => setTimeout(no, 3000))]), o = SD.fixSave(j && j.d);
    if (o && (!s || o.n > s.n)) { s = o; const all = stAll(); all[p.id] = s; LS.set('stk_story', all); } else if (s && (!o || s.n > o.n)) stTimer = setTimeout(stPush, 1500);
  } catch (e) {}
  if (!ST.on) return; ST.s = s; if (s) { stQuest(); stWorld(); } else stIntro();
}
function storyClose() {
  if (ST.s) stSave(); clearTimeout(stTimer); stPush(); WORLD.stop(); ST.on = false; ST.run = null; ST.b = null; ST.s = null; ST.page = '';
  stEl.className = 'story'; stEl.innerHTML = ''; document.body.classList.remove('storyon', 'storyrun');
  const M = mode(); if (M && M.k === 'daily') dailySet(); setState('idle'); renderTimerInfo(); renderWho(); syncSoon(); showPops();
}

/* ---- the start: why, and how hard ---- */
const goldCup = (x, y, n) => SA.pyramid(x, y, n, 34, 30, ['#ffd23f', '#ffb21c', '#ffe27a'], 2.4);
function stIntro() {
  const art = '<svg viewBox="0 0 360 250" class="st-art" aria-hidden="true">' + SA.spikes(180, 130, 60, 190, 18, '#ffd23f', 'opacity=".12"') + SA.G(180, 238, 1, SA.who(botById(14).look, 205, 'front', '#7a0f3a')) + goldCup(64, 238, 3) + goldCup(296, 238, 3) + '</svg>';
  stShow('intro', '<div class="st-mid">' + art + '<h2>The Golden Cup</h2><p>Alpha Rizzler took the Golden Cup and broke it into 7 pieces. Every cup tower in the land fell down, and the spilled cups woke up grumpy.</p><p>Someone fast has to win the pieces back. That’s you.</p><div class="st-btns"><button class="btn" id="stNo">Not now</button><button class="btn main go" id="stGo">Start</button></div></div>',
    () => { on('stNo', storyClose); on('stGo', () => stDiff()); });
}
/* this player's times, from the phone and the server */
function stTimes() {
  const o = {}, best = (myStats().st || {}).best || {};
  for (const f of SD.FS) { o[f] = timesFor(f).filter(r => !r.fast && !r.dnf).map(total); if (best[f] && !o[f].some(m => m <= best[f])) o[f].push(best[f]); }
  return SD.matchPar(o);
}
const diffName = s => s.diff ? SD.LEVELS[s.diff - 1].name : 'Matched to you';
function stDiff() {
  const s = ST.s, par = stTimes(), sl = p => 'Sloshes stack 3-3-3 in about <b>' + fmtMs(p['333'] * SD.MON.slosh.k, 1) + ' s</b>';
  const row = (id, name, text, more, sel) => '<button class="st-pick' + (sel ? ' on' : '') + '" data-d="' + id + '"><b>' + name + '</b><small>' + text + '</small><small class="t">' + more + '</small></button>';
  stShow('diff', '<div class="st-body"><div class="st-head"><button class="st-ib" id="stBack" aria-label="Back">‹</button><h2>How tough should it be?</h2></div>' +
    row(0, '🎯 Match my times', par ? 'Set from your own best times, so it’s a fair fight for you' : 'Stack 3-3-3 once and the game sets itself to your speed', par ? sl(par) : 'Best for a first game', s ? s.diff === 0 : true) +
    '<h3>Or pick a level</h3>' + SD.LEVELS.map(L => row(L.id, L.name, L.text, sl(SD.levelPar(L.id)), s && s.diff === L.id)).join('') + '<p class="muted st-note">You can change this any time in Options. You keep everything you’ve earned.</p></div>',
    () => { on('stBack', () => s ? stMenu('opt') : stIntro()); stEl.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const d = +b.dataset.d; if (d) stSet(d, SD.levelPar(d)); else if (par) stSet(0, par); else stStack({ k: 'warm' }, '333'); }); });
}
function stSet(d, par) {
  if (ST.s) { ST.s.diff = d; ST.s.par = par; ST.s.lose = 0; stSave(); toast('Difficulty: ' + diffName(ST.s)); stWorld(); return; }
  const was = stAll()[ST.p]; ST.s = SD.newSave(d, par); if (was && was.n) ST.s.n = was.n; stSave(); stWorld();
  stTalk(botById(1), ['Oh! You’re awake. I’m Sam. Drag anywhere to walk, or tap a spot to go there.', 'Come and find me by the pink house. Follow the yellow arrow.']);
}

/* ---- the goal ---- */
const SLOSH_N = 3, thingOf = id => LAND.things.find(t => t.id === id);
function stQuest() {   // move on when a goal was already reached
  const s = ST.s; if (s.won.wes) s.q = Math.max(s.q, 5); if (s.q === 1 && (s.kills.slosh || 0) >= SLOSH_N) s.q = 2; if (s.q === 3 && s.won.jaw) s.q = 4;
}
function questNow() {
  const s = ST.s, left = LAND.things.filter(t => (t.k === 'chest' && !s.open.includes(t.id)) || (t.k === 'trial' && !s.tr.includes(t.id))).length;
  return [
    ['Say hello', 'Talk to Sleepy Sam'], ['Clean up the meadow', 'Beat ' + SLOSH_N + ' Sloshes · ' + Math.min(SLOSH_N, s.kills.slosh || 0) + ' of ' + SLOSH_N], ['Good news', 'Go back to Sleepy Sam'], ['Open the bridge', 'Beat Stackjaw'], ['The first piece', 'Beat Wobbly Wes'],
    ['Sippy Meadow is safe!', left ? plural(left, 'chest') .replace(/chests?$/, left === 1 ? 'thing left to find' : 'things left to find') : 'You found everything']
  ][s.q] || ['', ''];
}
function questGoal() {
  const s = ST.s, W = WORLD.test; if (s.q === 0 || s.q === 2) return thingOf('sam'); if (s.q === 3) return thingOf('jaw'); if (s.q === 4) return thingOf(s.won.jaw ? 'wes' : 'jaw');
  if (s.q === 1) { const h = W.hero(), l = W.mons().filter(m => m.t === 'slosh').sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y)); return l[0] || thingOf('fountain'); }
  return null;
}

/* ---- the world ---- */
const barHtml = (v, cls, t) => '<div class="st-bar ' + cls + '"><i style="width:' + Math.max(0, Math.min(100, v)) + '%"></i><b>' + t + '</b></div>';
function hudHtml() {
  const s = ST.s, t = SD.stats(s);
  return '<button class="st-me" id="stMe" aria-label="Hero, level ' + s.lv + '">' + stFace(myLook(), 46) + '<em>' + s.lv + '</em></button><div class="st-bars">' + barHtml(100 * s.hp / t.hp, 'hp', '❤️ ' + s.hp + '/' + t.hp) + barHtml(100 * s.xp / SD.xpNeed(s.lv), 'xp', 'XP ' + s.xp + '/' + SD.xpNeed(s.lv)) + '</div>' + stGold(s.gold) + '<button class="st-ib" id="stMn" aria-label="Menu">☰</button>';
}
function paintHud() { if (!$('stHud')) return; const q = questNow(); $('stHud').innerHTML = hudHtml(); $('stQ').innerHTML = '<b>' + q[0] + '</b><small>' + q[1] + '</small>'; on('stMe', () => stMenu('hero')); on('stMn', () => stMenu('opt')); if (ST.s.pts) $('stMe').classList.add('pt'); }
const ACTS = { sam: ['💬', 'Talk'], quinn: ['💬', 'Talk'], cleo: ['🛒', 'Shop'], fountain: ['💧', 'Rest'], chest: ['🧰', 'Open'], trial: ['⏱️', 'Try'], jaw: ['⚔️', 'Fight'], wes: ['⚔️', 'Fight'] };
function stWorld(grace) {
  ST.b = null;
  stShow('world', '<canvas id="stCv" aria-label="Sippy Meadow. Drag to walk."></canvas><div class="st-hud" id="stHud"></div><div class="st-quest" id="stQ"></div><div class="st-joy" id="stJoy"><i></i></div><div class="st-acts"><button class="st-round sm" id="stBag"><i>🎒</i>Bag</button><button class="st-round" id="stAct" hidden></button></div><div id="stTalk" class="st-talk" hidden></div>',
    () => { paintHud(); on('stBag', () => stMenu('bag')); on('stAct', stAct); });
  WORLD.start($('stCv'), ST.s, {
    coin: () => { ST.s.gold += 2; SFX.coin(); paintHud(); stSave(true); }, goal: questGoal,
    bubble: t => t.id === 'sam' ? (ST.s.q === 0 || ST.s.q === 2 ? 'bubE' : '') : 'bubD',
    near: t => { const b = $('stAct'); if (!b) return; b.hidden = !t; if (t) { const a = t.id === 'wes' && ST.s.won.wes ? ['💬', 'Talk'] : ACTS[t.id] || ACTS[t.k]; b.innerHTML = '<i>' + a[0] + '</i>' + a[1]; } },
    meet: m => { SFX.meet(); stFight(m.t, m.id); }
  }, grace);
}
/* someone talks: lines one after the other, then the buttons ([words, action, main]) */
function stTalk(b, lines, btns, name) {
  const el = $('stTalk'); if (!el) return; WORLD.hold(); let i = 0; lines = [].concat(lines);
  const done = f => { el.hidden = true; el.innerHTML = ''; if (f) f(); if (ST.page === 'world' && $('stTalk') && $('stTalk').hidden) WORLD.free(); };
  const show = () => {
    const last = i >= lines.length - 1, bs = last ? btns || [['OK', null, 1]] : [['Next', null, 1]];
    el.hidden = false; el.innerHTML = '<div class="st-tf">' + (typeof b === 'string' ? b : botFace(b, 68)) + '</div><div class="st-tx"><b>' + esc(name || b.name) + '</b><p>' + lines[i] + '</p><div class="st-btns">' + bs.map((x, k) => '<button class="btn' + (x[2] ? ' main go' : '') + '" data-k="' + k + '">' + x[0] + '</button>').join('') + '</div></div>';
    el.querySelectorAll('[data-k]').forEach(q => q.onclick = () => { if (!last) { i++; show(); } else done(bs[+q.dataset.k][1]); });
  };
  show();
}
const bigIcon = id => '<span class="st-ic">' + SA.icon(id, 56) + '</span>';
/* give gear and say so; the text and buttons for the talk box */
const gearGot = id => { ST.s.own[id] = 1; const g = SD.gearById(id), w = ST.s.on[g.slot]; return { g, text: '<b class="st-y">' + g.name + '</b><br>' + SD.gearText(g) + (w && w !== id ? '<br><small>You’re wearing ' + SD.gearById(w).name + ' (' + SD.gearText(SD.gearById(w)) + ')</small>' : '') }; };
const wear = id => { const s = ST.s, g = SD.gearById(id), old = SD.stats(s).hp; s.on[g.slot] = id; hpFit(old); };
const hpFit = old => { const s = ST.s, t = SD.stats(s).hp; s.hp = Math.max(1, Math.min(t, s.hp + Math.max(0, t - old))); };   // more health from gear is filled too
const TIPS = ['Beat the monster’s time and it can’t hurt you. Too slow, and it hits back.', 'Stack faster than your usual time for a critical hit. The time is written on every attack.', 'Every win in a row gives you energy. Three energy pays for a Cyclone.', 'The fountain fills your health. The monsters come back too, so it’s a good place to train.', 'See a stack of cups with a question mark? Beat its time and you get a skill point.'];
function stAct() {
  const t = WORLD.near(), s = ST.s; if (!t || !WORLD.running()) return;
  if (t.id === 'cleo') { stShop(); return; }
  if (t.id === 'sam') { stSam(); return; }
  if (t.id === 'quinn') { stTalk(botById(4), TIPS[ST.tip++ % TIPS.length], [['Thanks!', null, 1]]); return; }
  if (t.k === 'fountain') { s.hp = SD.stats(s).hp; s.down = []; WORLD.respawn(); stSave(); SFX.open(); paintHud(); toast('Health is full. The monsters are back too.'); return; }
  if (t.k === 'chest') {
    s.open.push(t.id); SFX.open(); let text = [], id = t.gear; if (t.gold) { s.gold += t.gold; text.push(t.gold + ' gold'); } if (t.bag) for (const k in t.bag) { s.bag[k] = (s.bag[k] || 0) + t.bag[k]; text.push(SD.ITEMS.find(i => i.id === k).name); }
    const g = id && gearGot(id); stSave(); paintHud();
    stTalk(bigIcon(id || Object.keys(t.bag)[0]), g ? g.text : 'You found <b class="st-y">' + text.join(' and ') + '</b>.', g ? [['Keep it', null], ['Wear it', () => { wear(id); stSave(); stWorld(2000); }, 1]] : null, 'You opened a chest!'); return;
  }
  if (t.k === 'trial') { const ms = Math.round(s.par[t.f] * 1.02), nm = fmtById(t.f).name; stTalk(bigIcon('sunny'), 'Stack <b>' + nm + '</b> in <b class="st-y">' + secs(ms) + '</b> or faster to earn a skill point. Try as often as you like.', [['Not now', null], ['Stack it', () => stStack({ k: 'trial', id: t.id, f: t.f, ms }, t.f), 1]], 'Cup trial'); return; }
  if (t.id === 'wes' && s.won.wes) { stTalk(botById(2), 'You again! I’ve been practising. I only dropped four cups today. Want a rematch?', [['Not now', null], ['Rematch', () => stFight('wes'), 1]]); return; }
  if (t.k === 'boss') stVs(t.id);
}
function stSam() {
  const s = ST.s, sam = botById(1);
  if (s.q === 0) { s.q = 1; stQuest(); stSave(); stTalk(sam, ['*Yawn* Hello! Alpha Rizzler knocked over our cup towers, and now Sloshes are everywhere.', 'To fight one, you stack your real cups. Beat its time and it can’t touch you.', s.q === 2 ? 'Wait, you already beat 3 Sloshes? Talk to me again!' : 'Could you beat 3 Sloshes for me? I’d do it, but… nap.'], [['I’m on it', () => paintHud(), 1]]); return; }
  if (s.q === 1) { stTalk(sam, 'Still some Sloshes about. ' + (SLOSH_N - (s.kills.slosh || 0)) + ' to go! Rest at the fountain if you get tired.'); return; }
  if (s.q === 2) {
    s.q = 3; s.gold += 20; const g = gearGot('grips'), up = SD.addXp(s, 40); stQuest(); stSave(); SFX.up();
    stTalk(sam, ['You did it! Now I can nap in peace. Here, take 20 gold and my best gloves.' + (up ? ' And look, you’re <b class="st-y">level ' + s.lv + '</b> now!' : ''), g.text, 'One more thing. <b>Stackjaw</b> sits on the bridge, and Wobbly Wes is on the other side with the first piece of the Golden Cup.'], [['Later', () => paintHud()], ['Wear the gloves', () => { wear('grips'); stSave(); paintHud(); }, 1]]); return;
  }
  stTalk(sam, s.q === 5 ? 'The towers are standing again! You’re the best stacker I ever fell asleep watching.' : s.won.jaw ? 'You got past Stackjaw? Wow. Wes is just up the path. He drops a lot of cups.' : 'Stackjaw is tough. Train on Wobblets first, and see what Cleo sells.');
}

/* ---- bosses: who they are, then fight ---- */
const monArt = (id, k, x, y) => id === 'wes' ? SA.G(x, y, k, SA.who(botById(2).look, 150)) : SA.G(x, y, k * { slosh: 1.15, wobblet: 1.3, jaw: 1 }[id], SA.M[id]());
const SAYS = { jaw: 'Nobody crosses my bridge. Nobody! Unless they’re, um, really fast.', wes: 'You want the Golden Cup piece? Beat me first! Oops. Hang on, dropped one.' };
function stVs(id) {
  const m = SD.MON[id], s = ST.s, low = s.lv < m.lv;
  stShow('vs', '<div class="st-mid"><small class="st-kick">' + (id === 'wes' ? 'Boss of Sippy Meadow' : 'Guard of the bridge') + '</small><h1>' + m.name + '</h1><p class="st-sub">' + m.text + '</p><svg viewBox="0 0 360 210" class="st-art" aria-hidden="true">' + SA.spikes(180, 110, 70, 170, 18, '#ff3d84', 'opacity=".25"') + SA.plat(180, 188, 104, '#8fe57a') + monArt(id, id === 'wes' ? 1.15 : 1, 180, 190) + '</svg><p class="st-say">“' + SAYS[id] + '”</p><div class="st-3"><span>❤️<b>' + m.hp + '</b>Health</span><span>⏱️<b>' + secs(s.par['333'] * m.k) + '</b>3-3-3 time</span><span>💥<b>' + m.at + '</b>Hits for</span></div>' +
    '<p class="st-hint' + (low ? ' low' : '') + '">' + m.name + ' is level ' + m.lv + ', you’re level ' + s.lv + '. ' + (low ? 'You could train a bit more first.' : 'You’re ready!') + '</p><div class="st-btns"><button class="btn" id="stNo">Not yet</button><button class="btn main go" id="stGo">Fight</button></div></div>',
    () => { on('stNo', () => stWorld(2000)); on('stGo', () => stFight(id)); });
}

/* ---- a fight ---- */
const roll = b => { b.r = Math.random(); b.d = Math.random(); };
function stFight(id, mid) { ST.b = SD.newFight(ST.s, id); ST.b.mid = mid || ''; roll(ST.b); stTurn(); }
const SKY = '<svg class="st-sky" viewBox="0 0 390 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="stSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4db8ff"/><stop offset="1" stop-color="#c9f0ff"/></linearGradient></defs><rect x="-400" y="-700" width="1200" height="1000" fill="url(#stSky)"/>' + SA.cloud(70, 40, 1) + SA.cloud(250, 20, .8) + '<path d="M-400,130 C-100,40 40,60 130,110 C180,50 250,60 290,106 C330,70 500,20 800,120 V300 H-400 Z" fill="#58c46a" stroke="#1b0f45" stroke-width="3"/><path d="M-400,170 C80,132 160,160 220,154 C290,146 500,170 800,140 V300 H-400 Z" fill="#6fd45c" stroke="#1b0f45" stroke-width="3"/></svg>';
/* fx: what just happened (from SD.hit), to show it */
function arena(fx) {
  const b = ST.b, m = SD.MON[b.id], s = ST.s, t = SD.stats(s), num = (x, y, n, c, cls) => '<g class="st-num ' + cls + '">' + SA.T(x, y, n, 46, c, 'stroke="' + INK + '" stroke-width="10" paint-order="stroke" stroke-linejoin="round"') + '</g>', cp = s.on.back === 'cape' ? '#ff3d84' : null;
  return '<div class="st-arena">' + SKY + '<svg class="st-actors" viewBox="0 0 390 290" preserveAspectRatio="xMidYMax meet" aria-hidden="true">' + SA.plat(288, 166, 88, '#8fe57a') +
    (fx && fx.dmg ? '<g class="st-boom">' + SA.spikes(288, 120, 56, 100, 14, '#ffd23f') + SA.spikes(288, 120, 38, 70, 14, '#fff', SA.ST(2)) + '</g>' : '') + '<g class="st-foe' + (fx ? fx.dead ? ' dead' : fx.dmg ? ' ow' : '' : ' idle') + (fx && fx.hurt ? ' bite' : '') + '">' + monArt(b.id, 1, 288, 168) + '</g>' +
    SA.plat(92, 270, 82, '#8fe57a') + '<g class="st-hero' + (fx && fx.hurt ? ' ow' : '') + '">' + SA.G(92, 274, 1, SA.who(myLook(), 158, 'back', cp)) + '</g>' +
    (fx && fx.dmg ? num(288, 62, (fx.twice ? '2× ' : '') + '-' + fx.dmg, '#fff', 'n1') : '') + (fx && fx.hurt ? num(92, 118, '-' + fx.hurt, '#ff8a9a', 'n2') : '') + (fx && fx.heal ? num(120, 160, '+' + fx.heal, '#7dffb0', 'n3') : '') + '</svg>' +
    '<div class="st-box foe"><div class="st-fl"><b>' + m.name + '</b><span>Lv ' + m.lv + '</span></div>' + barHtml(100 * b.hp / b.max, 'foe', b.hp + '/' + b.max) + '</div>' +
    '<div class="st-box you"><div class="st-fl"><b>You</b><span>Lv ' + s.lv + '</span></div>' + barHtml(100 * s.hp / t.hp, 'you', s.hp + '/' + t.hp) + '<div class="st-en" aria-label="Energy ' + b.en + ' of ' + SD.MAX_EN + '">' + [1, 2, 3, 4, 5].map(i => '<i' + (i <= b.en ? ' class="on"' : '') + '></i>').join('') + '<small>Energy</small></div></div></div>';
}
const foeMs = f => SD.foeTime(ST.s, ST.b, f, ST.b.r, ST.b.d), dmgOf = a => { const s = ST.s, sk = { jab: 'quick', slam: 'heavy' }[a.id]; return Math.round(SD.stats(s).pw * a.m * (1 + .12 * (s.sk[sk] || 0)) * (s.sk.streak ? 1 + .05 * s.sk.streak * Math.min(5, ST.b.streak) : 1)); };
function stTurn() {
  const s = ST.s, b = ST.b, first = b.turn === 1, items = SD.ITEMS.reduce((n, i) => n + (s.bag[i.id] || 0), 0);
  const mv = a => { const lk = s.lv < a.lv, dry = !lk && a.en && b.en < SD.enNeed(s, a); return '<button class="st-mv' + (lk || dry ? ' lk' : '') + '" data-a="' + a.id + '"' + (lk || dry ? ' aria-disabled="true"' : '') + '><i>' + (lk ? '🔒' : a.icon) + '</i><span><b>' + a.name + '</b><small>' + (lk ? 'Opens at level ' + a.lv : fmtById(a.f).name + ' in <em>' + secs(foeMs(a.f).ms) + '</em>') + '</small><small>' + (lk ? a.text : dry ? 'Needs ' + SD.enNeed(s, a) + ' energy' : { wall: dmgOf(a) + ' damage, blocks', tower: dmgOf(a) + ' damage, heals' }[a.id] || 'About ' + dmgOf(a) + ' damage') + '</small></span></button>'; };
  stShow('fight', arena() + '<div class="st-panel"><h3>' + (first ? 'Pick an attack, then stack it' : SD.angry(b) ? SD.MON[b.id].name + ' is getting faster!' : 'Pick your next attack') + '</h3><p class="st-p">Beat the time or ' + SD.MON[b.id].name + ' hits you.' + (b.slow ? ' <b class="st-y">Slowed down!</b>' : '') + '</p><div class="st-mvs">' + SD.ATK.map(mv).join('') + '</div><div class="st-btns"><button class="btn" id="stItems">🎒 Items (' + items + ')</button><button class="btn" id="stRun">🏃 Run away</button></div></div>',
    () => {
      stEl.querySelectorAll('[data-a]').forEach(q => q.onclick = () => { const a = SD.ATK.find(x => x.id === q.dataset.a); if (s.lv < a.lv) { toast(a.name + ' opens at level ' + a.lv); return; } if (a.en && b.en < SD.enNeed(s, a)) { toast('Win ' + plural(SD.enNeed(s, a) - b.en, 'more turn') + ' to fill your energy'); return; } stStack({ k: 'fight', a }, a.f); });
      on('stItems', stItems); on('stRun', () => { stSave(); stWorld(3500); toast('You got away'); });
    });
}
function stItems() {
  const s = ST.s, b = ST.b, used = b.item === b.turn;
  openSheet('<h2>Items</h2><p class="muted">One each turn. Using it doesn’t cost your turn.</p>' + itemRows('Use') + '<div class="sheetbtns"><button class="btn" id="itX">Close</button></div>', box => {
    on('itX', closeSheet); box.querySelectorAll('[data-use]').forEach(q => q.onclick = () => {
      const id = q.dataset.use; if (!s.bag[id]) { toast('You’re out of that. Cleo sells more.'); return; } if (used) { toast('One item each turn'); return; }
      if (id === 'juice') { if (!drink()) return; } else { if (b.slow) { toast('Already slowed down'); return; } b.slow = true; useUp(id); }
      b.item = b.turn; stSave(true); closeSheet(); stTurn();
    });
  });
}
const useUp = id => { const s = ST.s; s.bag[id]--; if (s.bag[id] < 1) delete s.bag[id]; SFX.open(); };
function drink() { const s = ST.s, t = SD.stats(s).hp; if (s.hp >= t) { toast('Your health is already full'); return false; } s.hp = Math.min(t, s.hp + Math.round(t * .4)); useUp('juice'); return true; }
const itemRows = word => SD.ITEMS.map(i => '<div class="st-it"><span class="st-ic">' + SA.icon(i.id) + '</span><span class="tx"><b>' + i.name + ' ×' + (ST.s.bag[i.id] || 0) + '</b><small>' + i.text + '</small></span>' + (word === 'Use' || i.id === 'juice' ? '<button class="btn small" data-use="' + i.id + '">' + word + '</button>' : '') + '</div>').join('');

/* ---- stacking: hand over to the timer, and take the result back ---- */
function stStack(run, f) {
  if (ST.page === 'world') WORLD.stop(); ST.page = 'stack'; ST.run = run; ST.fmt = S.fmt; S.fmt = f; T.last = null; T.state = 'idle';
  stEl.className = 'story'; document.body.classList.add('storyrun'); go('timer'); showTime(fmtMs(0)); setState('idle'); renderTimerInfo(); wake();
}
function stEnd() {
  ST.run = null; S.fmt = ST.fmt; clearTimeout(T.holdTimer); T.last = null; document.body.classList.remove('storyrun'); $('pb').textContent = '⭐ New personal best!'; showTime(fmtMs(0)); setState('idle'); renderTimerInfo(); syncSoon();
}
function storyBack() { const r = ST.run; stEnd(); if (r.k === 'fight') stTurn(); else if (r.k === 'trial') stWorld(2000); else stDiff(); }
/* who is raced in this stack (the same shape as games.js curFoe) */
function storyFoe() {
  const R = ST.run, s = ST.s, b = ST.b; if (R.k === 'warm') return null;
  if (R.k === 'trial') return foeTime('story', 'the cup trial', R.ms, { key: 'trial' + R.id, mon: 'trial', hud: [] });
  const m = SD.MON[b.id], x = foeMs(R.a.f), t = SD.stats(s), wes = b.id === 'wes';
  return foeTime('story', m.name, x.ms, { drop: x.drop, key: 'st' + b.id + b.turn + '-' + b.hp + '-' + s.hp, mon: wes ? null : b.id, look: wes ? botById(2).look : undefined, small: true, hud: wes ? ['WES ' + b.hp + '/' + b.max, 'YOU ' + s.hp + '/' + t.hp] : [], bars: [m.name, b.hp / b.max, b.hp + '/' + b.max, s.hp / t.hp, s.hp + '/' + t.hp] });
}
const storyLine = () => { const R = ST.run, s = ST.s; return R.k === 'warm' ? 'One 3-3-3 at your normal speed sets the difficulty' : R.k === 'trial' ? 'Beat it for a skill point' : R.a.name + ' · under ' + secs(s.par[R.a.f]) + ' is critical'; };
const storyButton = () => ['‹', { fight: 'Attacks', trial: 'Leave the trial', warm: 'Back' }[ST.run.k], ''];
function storySay() {
  const r = T.last, R = ST.run; if (!r) return ''; if (r.fast) return 'Too fast to count. Was it a slip?'; if (R.k === 'warm') return r.dnf ? 'DNF. Have another go' : 'Nice! That sets your speed';
  const x = raceOf(r), d = Math.abs(total(r) - x.ms), by = secs(d) + '\u00a0s'; if (r.dnf) return R.k === 'fight' ? 'DNF, so ' + x.name + ' gets a hit in' : 'DNF. Have another go';
  return x.won ? (R.k === 'fight' && total(r) <= ST.s.par[R.a.f] ? '⚡ Critical hit! ' + by + ' faster' : '✅ You did it, by ' + by) : R.k === 'fight' ? x.name + ' was ' + by + ' faster' : 'So close! ' + by + ' too slow';
}
const storySub = () => { const x = raceOf(T.last); return 'Time to beat ' + fmtMs(x.ms); };
const storyLabel = () => T.last && (T.last.fast || (T.last.dnf && ST.run.k !== 'fight')) ? 'Go again' : 'Continue';
function storyDone() {
  const r = T.last, R = ST.run, s = ST.s;
  if (r.fast) { TIMES = TIMES.filter(x => x !== r); saveTimes(); }   // a slip: it never happened
  if (r.fast || (r.dnf && R.k !== 'fight')) { T.last = null; showTime(fmtMs(0)); $('pb').textContent = '⭐ New personal best!'; setState('idle'); renderTimerInfo(); return; }
  const ms = total(r), won = raceWon(r); stEnd();
  if (R.k === 'warm') { stSet(0, SD.matchPar({ 333: [ms] })); return; }
  if (R.k === 'trial') {
    if (won) { s.tr.push(R.id); s.pts++; stSave(); SFX.up(); } stWorld(2500);
    stTalk(bigIcon('sunny'), won ? 'You beat the trial and earned <b class="st-y">1 skill point</b>.' : 'You stacked it in ' + secs(ms) + '. The trial is ' + secs(R.ms) + '.', won ? [['Later', null], ['Pick a skill', () => stMenu('skills'), 1]] : [['Later', null], ['Try again', () => stStack(R, R.f), 1]], won ? 'Trial done!' : 'Not yet'); return;
  }
  const b = ST.b, par = s.par[R.a.f], beat = foeMs(R.a.f).ms, e = SD.hit(s, b, R.a.id, { ms: r.dnf ? 0 : ms, dnf: !!r.dnf }, beat, Math.random()); stSave(true);
  stHit(R.a, r.dnf ? null : ms, par, e);
}
function stHit(a, ms, par, e) {
  const b = ST.b, s = ST.s, m = SD.MON[b.id], d = ms == null ? 0 : Math.abs(par - ms), chips = [];
  if (e.dmg) chips.push(['Damage', e.dmg]); if (e.crit) chips.push(['Critical', '×' + (1.5 + SD.stats(s).cr / 100).toFixed(2).replace(/0$/, '')]); if (e.twice) chips.push(['Double Jab', '×2']); if (e.heal) chips.push(['Healed', '+' + e.heal]); if (e.hurt) chips.push([e.blocked ? 'Blocked to' : 'You took', '-' + e.hurt]); if (e.won && b.streak > 1) chips.push(['In a row', b.streak]);
  const next = e.dead ? 'See your reward' : e.lost ? 'Oh no…' : 'Next turn';
  stShow('fight', arena(e) + '<div class="st-panel mid"><div class="st-big ' + (e.crit ? 'crit' : e.won ? '' : 'bad') + '">' + (e.dead ? 'Knocked out!' : e.crit ? 'CRITICAL HIT!' : e.won ? 'Hit!' : ms == null ? 'DNF' : 'Too slow!') + '</div>' + (ms == null ? '' : '<div class="st-time">' + fmtMs(ms) + '</div>') +
    '<p class="st-p">' + (ms == null ? 'No damage this time. ' + m.name + ' hits you.' : 'Your usual ' + fmtById(a.f).name + ' is ' + secs(par) + '. ' + (d < 5 ? 'Right on it!' : 'You were ' + secs(d) + '\u00a0s ' + (ms <= par ? 'faster.' : 'slower.'))) + (e.wind ? ' <b class="st-y">Second Wind! You’re back up.</b>' : '') + '</p><div class="st-chips">' + chips.map(c => '<span>' + c[0] + '<b>' + c[1] + '</b></span>').join('') + '</div><button class="btn main wide go" id="stNext">' + next + '</button></div>',
    () => on('stNext', () => { if (e.dead) stWin(); else if (e.lost) stLose(); else { roll(b); stTurn(); } }));
  if (e.crit) SFX.crit(); else if (e.dmg) SFX.hit(); if (e.hurt) setTimeout(SFX.ouch, 500);
}
const confetti = () => { let c = ''; for (let i = 0; i < 26; i++) c += '<i class="cf" style="left:' + (2 + i * 3.8) + '%;background:' + ['#ff3d84', '#ffd23f', '#39e6ff', '#2ee87a', '#8c4dff'][i % 5] + ';animation-delay:' + (i * 7 % 10) / 10 + 's"></i>'; return '<div class="st-conf">' + c + '</div>'; };
function stWin() {
  const s = ST.s, b = ST.b, m = SD.MON[b.id], again = m.boss && s.won[b.id], xp = Math.round(m.xp * (again ? .4 : 1)), gold = Math.round(SD.goldFor(s, b.id, Math.random()) * (again ? .3 : 1)), lv0 = s.lv, drop = m.drop && !s.own[m.drop] ? m.drop : '';
  s.gold += gold; s.kills[b.id] = (s.kills[b.id] || 0) + 1; s.lose = 0; if (b.mid) s.down.push(b.mid); if (b.id === 'jaw' || b.id === 'wes') s.won[b.id] = 1; const g = drop && gearGot(drop), up = SD.addXp(s, xp), first = b.id === 'wes' && !again; stQuest(); stSave(); (up ? SFX.up : SFX.win)();
  const news = SD.ATK.filter(a => a.lv > lv0 && a.lv <= s.lv).map(a => a.icon + ' New attack: <b>' + a.name + '</b> (' + fmtById(a.f).name + ')');
  const next = () => { if (first) stLand(); else stWorld(3000); }, cp = s.on.back === 'cape' ? '#ff3d84' : null;
  stShow('win', confetti() + '<div class="st-mid"><div class="st-won">You won!</div><svg viewBox="0 0 360 190" class="st-art" aria-hidden="true">' + SA.spikes(180, 110, 60, 170, 16, '#ffd23f', 'opacity=".14"') + SA.plat(180, 170, 88, '#5a3fc0') + SA.G(180, 174, 1, SA.who(myLook(), 162, 'front', cp)) + '</svg>' +
    '<div class="card st-lv"><div class="st-fl"><b>Level ' + s.lv + (up ? ' <em>Level up!</em>' : '') + '</b><span>+' + xp + ' XP</span></div>' + barHtml(100 * s.xp / SD.xpNeed(s.lv), 'xp', s.xp + '/' + SD.xpNeed(s.lv)) + (up ? '<p>' + ['✨ You have <b>' + plural(s.pts, 'skill point') + '</b>', '❤️ Health filled'].concat(news).join('<br>') + '</p>' : '') + '</div>' +
    '<div class="st-3"><span>' + COIN + '<b>+' + gold + '</b>Gold</span>' + (g ? '<span class="rare">' + SA.icon(drop, 40) + '<b>' + g.g.name + '</b>' + SD.gearText(g.g) + '</span>' : '<span>⚔️<b>' + s.kills[b.id] + '</b>' + m.name + (s.kills[b.id] === 1 ? '' : m.boss ? ' wins' : m.name.endsWith('sh') ? 'es' : 's') + ' beaten</span>') + '</div>' +
    '<div class="st-btns">' + (g ? '<button class="btn" id="stKeep">Keep it</button><button class="btn main go" id="stWear">Wear it</button>' : (s.pts && !first ? '<button class="btn" id="stSk">Pick a skill</button>' : '') + '<button class="btn main go" id="stKeep">Keep going</button>') + '</div></div>',
    () => { on('stKeep', next); on('stWear', () => { wear(drop); stSave(); next(); }); on('stSk', () => stMenu('skills')); });
}
/* the end of this land */
function stLand() {
  stShow('win', confetti() + '<div class="st-mid"><small class="st-kick">Piece 1 of 7</small><h1>Sippy Meadow is safe!</h1><svg viewBox="0 0 360 200" class="st-art" aria-hidden="true">' + SA.spikes(180, 110, 60, 180, 18, '#ffd23f', 'opacity=".2"') + SA.G(180, 190, 1, SA.cup(0, 0, 120, 128, '#ffd23f', 4)) + SA.p('M130,80 l22,18 l-12,20 l26,14', 'none', SA.ST(5)) + '</svg><p class="st-say">“OK, OK, you win! Take the piece. Can you teach me not to drop things?”</p><p>The towers stand again, and the first piece of the Golden Cup is yours. The road to Pyramid Dunes opens next.</p><p class="muted">That’s the end of the story so far. You can keep exploring, finish the trials and rematch Wes.</p><div class="st-btns"><button class="btn" id="stMap">See the map</button><button class="btn main go" id="stGo">Keep exploring</button></div></div>',
    () => { on('stGo', () => stWorld(2500)); on('stMap', () => stMenu('map')); }); SFX.win();
}
/* one step easier: the level below, or 10% slower monsters */
const easier = s => { if (s.diff > 1) { s.diff--; s.par = SD.levelPar(s.diff); } else for (const f of SD.FS) s.par[f] = Math.round(s.par[f] * 1.1); };
function stLose() {
  const s = ST.s, m = SD.MON[ST.b.id]; s.lose++; s.hp = SD.stats(s).hp; s.x = 660; s.y = 1660; stSave(); SFX.lose();
  stShow('lose', '<div class="st-mid"><svg viewBox="0 0 360 170" class="st-art" aria-hidden="true">' + SA.G(180, 150, 1.15, SA.fountain()) + '</svg><h1>That was a tough one</h1><p>You wake up at the fountain, feeling fine. You keep all your gold, XP and gear.</p><p class="muted">Cleo’s shop, a new skill or Tall Tower to heal can all help against ' + m.name + '.</p>' + (s.lose > 1 ? '<button class="btn wide" id="stEase">🌱 Make the monsters a bit slower</button>' : '') + '<div class="st-btns"><button class="btn main go" id="stGo">Keep going</button></div></div>',
    () => { on('stGo', () => stWorld(3000)); on('stEase', () => { easier(s); s.lose = 0; stSave(); toast('Done. Monsters are a bit slower now.'); stWorld(3000); }); });
}

/* ---- the menu: hero, skills, bag, map, options ---- */
const TABS = [['hero', '🧍', 'Hero'], ['skills', '✨', 'Skills'], ['bag', '🎒', 'Bag'], ['map', '🗺️', 'Map'], ['opt', '⚙️', 'Options']];
function stMenu(tab) {
  const names = { hero: 'Hero', skills: 'Skills', bag: 'Bag', map: 'Map', opt: 'Options' };
  stShow('menu', '<div class="st-head"><button class="st-ib" id="stBack" aria-label="Back to the world">‹</button><h2>' + names[tab] + '</h2>' + stGold(ST.s.gold) + '</div><div class="st-body">' + { hero: heroHtml, skills: skillsHtml, bag: bagHtml, map: mapHtml, opt: optHtml }[tab]() + '</div><nav class="st-tabs">' + TABS.map(t => '<button data-t="' + t[0] + '"' + (t[0] === tab ? ' class="on" aria-current="page"' : '') + '><i>' + t[1] + '</i>' + t[2] + '</button>').join('') + '</nav>',
    () => { on('stBack', () => stWorld(2000)); stEl.querySelectorAll('[data-t]').forEach(b => b.onclick = () => stMenu(b.dataset.t)); ({ hero: heroOn, skills: skillsOn, bag: bagOn, opt: optOn }[tab] || (() => {}))(); });
}
function heroHtml() {
  const s = ST.s, t = SD.stats(s), cp = s.on.back === 'cape' ? '#ff3d84' : null;
  const slot = ([id, nm]) => { const g = SD.gearById(s.on[id]); return '<button class="st-slot' + (g ? g.r ? ' r' + g.r : '' : ' emp') + '" data-s="' + id + '">' + (g ? SA.icon(g.id, 38) : '<i>+</i>') + '<b>' + (g ? g.name : 'Empty') + '</b><small>' + nm + '</small></button>'; };
  return '<div class="st-hs"><div>' + SD.SLOTS.slice(0, 3).map(slot).join('') + '</div><svg viewBox="-75 -245 150 270" aria-hidden="true"><ellipse cx="0" cy="0" rx="62" ry="15" fill="#3a2f8a" stroke="' + INK + '" stroke-width="3"/>' + SA.who(myLook(), 225, 'front', cp) + '</svg><div>' + SD.SLOTS.slice(3).map(slot).join('') + '</div></div>' +
    '<div class="card"><div class="st-fl"><b>Level ' + s.lv + '</b><span>' + s.xp + ' of ' + SD.xpNeed(s.lv) + ' XP</span></div>' + barHtml(100 * s.xp / SD.xpNeed(s.lv), 'xp', '') + '</div>' +
    '<div class="st-4">' + [['❤️', t.hp, 'Health'], ['💥', t.pw, 'Power'], ['🛡️', t.gd + '%', 'Guard'], ['⏱️', t.sp + '%', 'Slows foes']].map(a => '<span>' + a[0] + '<b>' + a[1] + '</b>' + a[2] + '</span>').join('') + '</div><p class="muted st-note">Tap a slot to change what you wear. You find gear in chests, from bosses and at Cleo’s shop.</p>';
}
const gearRow = (g, btn) => '<div class="st-it' + (g.r ? ' r' + g.r : '') + '"><span class="st-ic">' + SA.icon(g.id) + '</span><span class="tx"><b>' + g.name + '</b><small>' + SD.gearText(g) + (g.r ? ' · <em>' + SD.RARE[g.r] + '</em>' : '') + '</small></span>' + btn + '</div>';
const wearBtn = g => { const w = ST.s.on[g.slot] === g.id; return '<button class="btn small' + (w ? ' on' : '') + '" data-w="' + g.id + '">' + (w ? 'Take off' : 'Wear') + '</button>'; };
function wearOn(box, again) { box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { const s = ST.s, g = SD.gearById(b.dataset.w); if (s.on[g.slot] === g.id) { delete s.on[g.slot]; hpFit(1e9); } else wear(g.id); stSave(); again(); }); }
function heroOn() {
  stEl.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
    const id = b.dataset.s, l = SD.GEAR.filter(g => g.slot === id && ST.s.own[g.id]);
    openSheet('<h2>' + SD.SLOTS.find(x => x[0] === id)[1] + '</h2>' + (l.map(g => gearRow(g, wearBtn(g))).join('') || '<div class="empty">Nothing for this slot yet.<br>Look in chests and at Cleo’s shop.</div>') + '<div class="sheetbtns"><button class="btn" id="itX">Close</button></div>', box => { on('itX', closeSheet); wearOn(box, () => { closeSheet(); stMenu('hero'); }); });
  });
}
function skillsHtml() {
  const s = ST.s, k = SD.skillById(ST.pick), n = s.sk[k.id] || 0, why = SD.canLearn(s, k.id);
  const sk = id => { const x = SD.skillById(id), v = s.sk[id] || 0, w = SD.canLearn(s, id), lock = !v && w && w !== 'Needs a skill point'; return '<button class="st-sk' + (v ? ' have' : '') + (!w ? ' can' : '') + (lock ? ' lk' : '') + (ST.pick === id ? ' on' : '') + '" data-k="' + id + '"><i>' + (lock ? '🔒' : x.icon) + '</i><b>' + x.name + '</b><small>' + (lock ? w : v + ' of ' + x.max) + '</small></button>'; };
  return '<div class="st-pts">✨ ' + (s.pts ? '<b>' + plural(s.pts, 'skill point') + '</b> to spend' : 'You get a skill point with every level and every cup trial') + '</div><div class="st-tree">' + ['quick', 'heavy', 'grip', 'double', 'streak', 'wind'].map(sk).join('') + '<div class="w">' + sk('eye') + '</div></div>' +
    '<div class="card"><div class="st-fl"><b>' + k.icon + ' ' + k.name + '</b><span>' + n + ' of ' + k.max + '</span></div><p class="st-p">' + (n ? 'Now: ' + k.text(n) + '.' : '') + (n && n < k.max ? '<br>Next: ' : '') + (n < k.max ? k.text(n + 1) + '.' : '') + '</p><button class="btn wide' + (why ? '' : ' main') + '" id="skGo"' + (why ? ' disabled' : '') + '>' + (why || 'Learn for 1 point') + '</button></div>';
}
function skillsOn() {
  const keep = () => { const y = stEl.querySelector('.st-body').scrollTop; stMenu('skills'); stEl.querySelector('.st-body').scrollTop = y; };
  stEl.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { ST.pick = b.dataset.k; keep(); });
  on('skGo', () => { const s = ST.s; if (SD.canLearn(s, ST.pick)) return; s.pts--; s.sk[ST.pick] = (s.sk[ST.pick] || 0) + 1; stSave(); SFX.up(); keep(); });
}
function bagHtml() {
  const l = SD.GEAR.filter(g => ST.s.own[g.id]);
  return '<h3>Items</h3>' + itemRows('Drink') + '<h3>Gear</h3>' + (l.map(g => gearRow(g, wearBtn(g))).join('') || '<div class="empty">No gear yet. Open chests, beat bosses or visit Cleo.</div>');
}
function bagOn() { wearOn(stEl, () => stMenu('bag')); stEl.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { if (!ST.s.bag.juice) { toast('You’re out of that. Cleo sells more.'); return; } if (drink()) { stSave(); toast('Health ' + ST.s.hp + ' of ' + SD.stats(ST.s).hp); stMenu('bag'); } }); }
const LANDS = [['Sippy Meadow', 2, 92, 560, '#6fd45c', '#3c8f3a'], ['Pyramid Dunes', 5, 270, 480, '#ffd98a', '#c99545'], ['Frost Peaks', 7, 92, 396, '#eaf6ff', '#8db8dd'], ['Ember Canyon', 10, 270, 316, '#e0603e', '#8a2f22'], ['Circuit City', 11, 92, 232, '#5b62c4', '#20235a'], ['Star Fortress', 12, 270, 152, '#8a63e8', '#4d2fa0'], ['Rizz Tower', 14, 118, 66, '#ffb21c', '#7a4a10']];
function mapHtml() {
  const s = ST.s, T2 = (x, y, t, z, c) => { const w = t.length * z * .6 + 16; return '<rect x="' + (x - w / 2) + '" y="' + (y - z) + '" width="' + w + '" height="' + (z + 8) + '" rx="8" fill="#0b0820" opacity=".9"/>' + SA.T(x, y + 1, t, z, c); };
  return '<svg class="st-map" viewBox="0 0 362 640" role="img" aria-label="Map of the seven lands. You are in Sippy Meadow. The other lands are still being built."><rect width="362" height="640" rx="18" fill="#1f3f9e"/>' + LANDS.slice(1).map((l, i) => '<path d="M' + LANDS[i][2] + ',' + LANDS[i][3] + ' L' + l[2] + ',' + l[3] + '" stroke="#fff" stroke-width="5" stroke-dasharray="1 12" stroke-linecap="round"/>').join('') +
    LANDS.map((l, i) => { const b = botById(l[1]), here = !i, x = l[2], y = l[3], face = b.robot ? robotSVG(b.robot, 54) : bustSVG(fixedLook(b.look), 54); return '<ellipse cx="' + x + '" cy="' + (y + 9) + '" rx="84" ry="36" fill="' + l[5] + '" stroke="' + INK + '" stroke-width="3"/><ellipse cx="' + x + '" cy="' + y + '" rx="84" ry="36" fill="' + l[4] + '" stroke="' + INK + '" stroke-width="3"/><g' + (here ? '' : ' opacity=".55"') + '><circle cx="' + x + '" cy="' + (y - 16) + '" r="30" fill="#211a50" stroke="' + (here ? '#ffd23f' : '#fff') + '" stroke-width="4"/>' + face.replace('<svg ', '<svg x="' + (x - 27) + '" y="' + (y - 45) + '" ') + '</g>' + T2(x, y + 32, l[0], 14, '#fff') + T2(x, y + 52, here ? s.won.wes ? 'Saved! Piece 1 of 7' : 'You are here' : 'Coming later', 11.5, here ? '#ffd23f' : '#cfd6ff'); }).join('') + '</svg><p class="muted st-note">Sippy Meadow is ready to play. The other six lands are still being built.</p>';
}
function optHtml() {
  const s = ST.s, row = (id, ic, b, t) => '<button class="item" id="' + id + '"><span class="ic">' + ic + '</span><span class="pt"><b>' + b + '</b><small>' + t + '</small></span></button>';
  return '<div class="card">' + row('opExit', '⏱️', 'Leave the story', 'Back to the timer. Your game is saved.') + '</div><div class="card">' + row('opDiff', '🎚️', 'Difficulty: ' + diffName(s), 'Sloshes stack 3-3-3 in about ' + fmtMs(s.par['333'] * SD.MON.slosh.k, 1) + ' s. Tap to change.') + (stTimes() ? row('opMatch', '🎯', 'Match my times again', 'Got faster? Set the monsters from your best times now') : '') + row('opHow', '❓', 'How to play', 'Walking, fighting, energy and skills') + '</div><div class="card">' + row('opNew', '🔁', 'Start the story again', 'From the beginning, with a new hero') + '</div>';
}
function optOn() {
  on('opExit', storyClose); on('opDiff', stDiff); on('opMatch', () => stSet(0, stTimes()));
  on('opHow', () => openSheet('<h2>How to play</h2><ul class="st-how"><li><b>Walk:</b> drag anywhere, or tap where you want to go. On a computer, use the arrow keys.</li><li><b>Fight:</b> touch a monster. Pick an attack, then stack that pattern with your real cups on the timer.</li><li><b>Beat its time</b> and it can’t hit you. Too slow and it does.</li><li><b>Beat your usual time</b> for a critical hit.</li><li><b>Energy:</b> every turn you win gives 1. Cyclone uses 3.</li><li><b>Tired?</b> The fountain fills your health and brings the monsters back.</li></ul><p class="muted">Your stacks here are saved with your other times, so they count for your bests and trophies. Story gold is only for Cleo’s shop, not the Store.</p><div class="sheetbtns"><button class="btn main" id="itX">Got it</button></div>', () => on('itX', closeSheet)));
  on('opNew', () => openSheet('<h2>Start the story again?</h2><p class="muted">Your hero, gear, gold and skills in the story go back to the start. Your times and trophies stay. You can’t undo this.</p><div class="sheetbtns"><button class="btn" id="itX">Keep my game</button><button class="btn main" id="itY">Start again</button></div>', () => { on('itX', closeSheet); on('itY', () => { closeSheet(); ST.s = null; stIntro(); }); }));
}

/* ---- Cleo's shop ---- */
function stShop() {
  const s = ST.s, cols = ['#ff3d84', '#ffd23f', '#39e6ff', '#2ee87a', '#ff8a2b', '#8c4dff'], buy = (id, c, has) => has ? '<button class="btn small on" disabled>Yours</button>' : '<button class="btn small st-buy' + (s.gold < c ? ' no' : '') + '" data-b="' + id + '">' + COIN + ' ' + c + '</button>';
  stShow('menu', '<div class="st-head"><button class="st-ib" id="stBack" aria-label="Back to the world">‹</button><h2>Cleo’s Cup Shop</h2>' + stGold(s.gold) + '</div><div class="st-body"><svg viewBox="0 0 362 132" class="st-keep" aria-hidden="true"><rect width="362" height="132" rx="18" fill="#2a1c63"/>' + [42, 82].map(y => '<rect x="14" y="' + y + '" width="334" height="7" rx="3" fill="#7a4a1e" ' + SA.ST(2) + '/>').join('') + [34, 70, 106, 256, 292, 328].map((x, i) => SA.cup(x, 42, 24, 20, cols[i], 2) + SA.cup(x, 82, 24, 20, cols[5 - i], 2)).join('') + '<svg x="0" y="0" width="362" height="106">' + SA.G(181, 192, 1, SA.who(botById(3).look, 185)) + '</svg><rect y="102" width="362" height="30" rx="8" fill="#a4681c" ' + SA.ST(3) + '/></svg><p class="st-say">“Take your time! Nothing here is in a hurry.”</p><h3>To drink and pour</h3>' +
    SD.ITEMS.map(i => '<div class="st-it"><span class="st-ic">' + SA.icon(i.id) + '</span><span class="tx"><b>' + i.name + (s.bag[i.id] ? ' <em>×' + s.bag[i.id] + '</em>' : '') + '</b><small>' + i.text + '</small></span>' + buy(i.id, i.cost) + '</div>').join('') + '<h3>Gear</h3>' + SD.GEAR.filter(g => g.cost).map(g => gearRow(g, buy(g.id, g.cost, s.own[g.id]))).join('') + '</div>',
    () => {
      on('stBack', () => stWorld(2000)); stEl.querySelectorAll('[data-b]').forEach(b => b.onclick = () => {
        const id = b.dataset.b, i = SD.ITEMS.find(x => x.id === id), g = SD.gearById(id), c = (i || g).cost; if (s.gold < c) { toast('You need ' + (c - s.gold) + ' more gold. Monsters and chests have some.'); return; }
        const y = stEl.querySelector('.st-body').scrollTop, w = g && s.on[g.slot]; s.gold -= c; if (i) s.bag[id] = (s.bag[id] || 0) + 1; else { s.own[id] = 1; if (!w) wear(id); } stSave(); SFX.coin(); toast(i ? i.name + ' is in your bag' : g.name + (w ? ' is in your bag' : ' is on')); stShop(); stEl.querySelector('.st-body').scrollTop = y;
      });
    });
}

/* ---- keys on a computer ---- */
addEventListener('keydown', e => {
  if (!ST.on || ST.run || $('sheet').classList.contains('on')) { if (ST.on && !ST.run && e.key === 'Escape') closeSheet(); return; } const k = e.key.toLowerCase(), talk = $('stTalk') && !$('stTalk').hidden;
  if (ST.page === 'world' && !talk) { if (/^arrow|^[wasd]$/.test(k)) { e.preventDefault(); WORLD.key(k, true); } else if ((k === 'enter' || k === ' ' || k === 'e') && !e.repeat) { e.preventDefault(); stAct(); } else if (k === 'escape') stMenu('opt'); return; }
  if ((k === 'enter' || k === ' ') && !(document.activeElement && stEl.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON')) { const b = stEl.querySelector('.go'); if (b) { e.preventDefault(); if (!e.repeat) b.click(); } }
  else if (k === 'escape' && $('stBack')) $('stBack').click();
});
addEventListener('keyup', e => WORLD.key(e.key.toLowerCase(), false)); addEventListener('blur', () => { for (const k of ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd']) WORLD.key(k, false); });
document.addEventListener('visibilitychange', () => { if (!ST.on || ST.page !== 'world') return; if (document.hidden) { WORLD.pause(); stSave(); clearTimeout(stTimer); stPush(); } else WORLD.resume(); });
