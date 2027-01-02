/* ---------- StackPulse storyline: the screens ----------
   Rules are in storydata.js (SD), drawings in storyart.js (SA), the lands and walking in storyworld.js (LAND, WORLD).
   What is different in each land (quests, talk, shop, sky, ending) is in TALES, below.
   #story covers the app while the story is open (ST.on). When it is time to stack, it steps aside and the normal timer is used (ST.run says for what):
     { k: 'fight', a: attack } | { k: 'trial', id, f, ms, fire: true for a beacon } | { k: 'warm' }
   A story stack is saved as an ordinary time (it counts for bests, XP and the boards). Nothing about the story goes into S or a run except the name and time raced (vs).
   Saves: stk_story = { player id ('' = guest): save }, and a copy on the server for players. The copy with the highest n wins (SD.newer). */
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
function storyRestore(o) { const all = stAll(); let n = 0; if (o && typeof o === 'object') for (const id of Object.keys(o)) { const s = SD.fixSave(o[id]); if (s && /^([a-f0-9]{32})?$/.test(id) && SD.newer(s, all[id])) { all[id] = s; n++; } } if (n) LS.set('stk_story', all); return n; }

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
    if (o && SD.newer(o, s)) { s = o; const all = stAll(); all[p.id] = s; LS.set('stk_story', all); } else if (s && SD.newer(s, o)) { if (o) s.n = Math.max(s.n, o.n + 1); stTimer = setTimeout(stPush, 1500); }
  } catch (e) {}
  if (!ST.on) return; ST.s = s; if (s) { landGo(s.land); stQuest(); stWorld(); stRoad(); } else stIntro();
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
  const was = stAll()[ST.p]; ST.s = SD.newSave(d, par); if (was && was.n) { ST.s.n = was.n; ST.s.v = was.v || 1; } landGo('meadow'); stSave(); stWorld();
  stTalk(botById(1), ['Oh! You’re awake. I’m Sam. Drag anywhere to walk, or tap a spot to go there.', 'Come and find me by the pink house. Follow the yellow arrow.']);
}

/* ---- the lands: what to do, who says what ---- */
const thingOf = id => LAND.things.find(t => t.id === id), nearest = l => { const h = WORLD.test.hero(); return l.slice().sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]; };
const SLOSH_N = 3, CRAB_N = 4, ICI_N = 4, kills = id => ST.s.kills[id] || 0, SUNS = BUILT.dunes.things.filter(t => t.k === 'cup'), sunsGot = () => SUNS.filter(t => ST.s.open.includes(t.id)).length;
const FIRES = BUILT.frost.things.filter(t => t.k === 'beacon'), firesLit = () => FIRES.filter(t => ST.s.open.includes(t.id)).length;
const qNow = () => LAND.id === 'meadow' ? ST.s.q : ST.s.qs[LAND.id] || 0, qSet = n => { if (LAND.id === 'meadow') ST.s.q = n; else ST.s.qs[LAND.id] = n; };
const leftHere = () => { const s = ST.s, n = LAND.things.filter(t => (t.k === 'chest' && !s.open.includes(t.id)) || (t.k === 'trial' && !s.tr.includes(t.id))).length; return n ? n + (n === 1 ? ' thing' : ' things') + ' left to find' : 'You found everything'; };
const freshLand = () => SD.LANDS.find(l => l.id !== 'meadow' && SD.landOpen(ST.s, l.id) && ST.s.qs[l.id] == null) || null;   // open, and the player has never been there
const roadOut = () => { const to = freshLand(), g = to && LAND.things.find(t => t.k === 'gate' && t.to === to.id); return g ? { g, to } : null; };   // and the gate to it is in this land
/* quest: [title, what to do, where the arrow points] for each step. skip: steps that are already done. last: the step where the land is safe */
const TALES = {
  meadow: {
    last: 5, quest: () => [
      ['Say hello', 'Talk to Sleepy Sam', () => thingOf('sam')], ['Clean up the meadow', 'Beat ' + SLOSH_N + ' Sloshes · ' + Math.min(SLOSH_N, kills('slosh')) + ' of ' + SLOSH_N, () => nearest(WORLD.test.mons().filter(m => m.t === 'slosh')) || thingOf('fountain')],
      ['Good news', 'Go back to Sleepy Sam', () => thingOf('sam')], ['Open the bridge', 'Beat Stackjaw', () => thingOf('jaw')], ['The first piece', 'Beat Wobbly Wes', () => thingOf(ST.s.won.jaw ? 'wes' : 'jaw')],
      roadOut() ? ['Pyramid Dunes is open!', 'Follow the arrow to the gate', () => thingOf('gdunes')] : ['Sippy Meadow is safe!', leftHere(), () => null]],
    skip() { const s = ST.s; if (s.won.wes) s.q = Math.max(s.q, 5); if (s.q === 1 && kills('slosh') >= SLOSH_N) s.q = 2; if (s.q === 3 && s.won.jaw) s.q = 4; },
    says: { jaw: 'Nobody crosses my bridge. Nobody! Unless they’re, um, really fast.', wes: 'You want the Golden Cup piece? Beat me first! Oops. Hang on, dropped one.' },
    again: 'You again! I’ve been practising. I only dropped four cups today. Want a rematch?', giver: stSam, place: 'fountain', art: SA.fountain, rest: 'Health is full. The monsters are back too.',
    shop: { id: 'cleo', name: 'Cleo’s Cup Shop', say: 'Take your time! Nothing here is in a hurry.', wall: '#2a1c63' },
    end: { n: 1, title: 'Sippy Meadow is safe!', say: 'OK, OK, you win! Take the piece. Can you teach me not to drop things?', text: 'The towers stand again, and the first piece of the Golden Cup is yours.', next: 'The gate to <b class="st-y">Pyramid Dunes</b> is open now. It’s just to the right of here.' },
    road: 'The sign points to Pyramid Dunes. The gate is locked, and <b class="st-y">Wobbly Wes</b> has the key. Beat him to open it.'
  },
  dunes: {
    last: 6, quest: () => [
      ['A new land', 'Talk to Steady Eddie by the well', () => thingOf('eddie')], ['Crabby neighbours', 'Beat ' + CRAB_N + ' Cupcrabs · ' + Math.min(CRAB_N, kills('cupcrab')) + ' of ' + CRAB_N, () => nearest(WORLD.test.mons().filter(m => m.t === 'cupcrab')) || thingOf('well')],
      ['Right on time', 'Go back to Steady Eddie', () => thingOf('eddie')], ['The lost Sun Cups', 'Find ' + SUNS.length + ' Sun Cups · ' + sunsGot() + ' of ' + SUNS.length, () => nearest(SUNS.filter(t => !ST.s.open.includes(t.id)))],
      ['The riddle', 'Beat the Cuphinx at the pass', () => thingOf('cuphinx')], ['The second piece', 'Beat Pyramid Pete', () => thingOf(ST.s.won.cuphinx ? 'pete' : 'cuphinx')], 
      roadOut() ? ['Frost Peaks is open!', 'Follow the arrow to the gate', () => thingOf('gfrost')] : ['Pyramid Dunes is safe!', leftHere(), () => null]],
    skip() { const s = ST.s, q = s.qs; if (s.won.pete) q.dunes = 6; if (q.dunes === 1 && kills('cupcrab') >= CRAB_N) q.dunes = 2; if (q.dunes === 3 && sunsGot() === SUNS.length) q.dunes = 4; if (q.dunes === 4 && s.won.cuphinx) q.dunes = 5; },
    says: { cuphinx: 'Answer my riddles to pass. The answer is always an attack. Get it right and it really, really hurts.', pete: 'Welcome to the top! Nobody builds a tower like me. Just, please, no 3-3-3. I hate small ones.' },
    again: 'I rebuilt it all, two cups higher. Want to see if you can still beat me?', giver: stEddie, place: 'well', art: SA.well, rest: 'Health is full. The monsters are back too.',
    shop: { id: 'penny', name: 'Penny’s Bazaar', say: 'Every coin you spend here goes in my jar. Hello, little coin!', wall: '#7a3a1c' },
    end: { n: 2, title: 'Pyramid Dunes is safe!', say: 'Beaten by 3-3-3. I knew it. Here, take the piece. You’ve earned the top of the tower.', text: 'The pyramids stand tall again, and the second piece of the Golden Cup is yours.', next: 'The gate to <b class="st-y">Frost Peaks</b> is open now. It’s just to the right of here. Bring a coat!' },
    hi: [15, ['Tick, tock. You’re right on time! Welcome to Pyramid Dunes. I’m Eddie.', 'The monsters are stronger here, so look for a <b class="st-y">weak spot</b> on your attacks. Come and see me by the well. Follow the yellow arrow.']],
    wait: ['cuphinx', () => 'Halt! Nobody hears my riddles without ' + SUNS.length + ' Sun Cups. ' + (qNow() < 3 ? 'Ask that boy with the glasses. He’s always on time.' : 'You have ' + sunsGot() + '. Off you go!')],
    road: 'The sign points to Frost Peaks. The gate is locked, and <b class="st-y">Pyramid Pete</b> has the key. Beat him to open it.'
  },
  frost: {
    last: 6, quest: () => [
      ['Brrr!', 'Talk to Turbo Tess', () => thingOf('tess')], ['Break the ice', 'Beat ' + ICI_N + ' Icicups · ' + Math.min(ICI_N, kills('icicup')) + ' of ' + ICI_N, () => nearest(WORLD.test.mons().filter(m => m.t === 'icicup')) || thingOf('fire')],
      ['Warm hands', 'Go back to Turbo Tess', () => thingOf('tess')], ['Light the beacons', 'Light ' + FIRES.length + ' beacons · ' + firesLit() + ' of ' + FIRES.length, () => nearest(FIRES.filter(t => !ST.s.open.includes(t.id)))],
      ['Something in the ice', 'Beat the Mugmoth on the bridge', () => thingOf('mugmoth')], ['The third piece', 'Beat Speedy Skye', () => thingOf(ST.s.won.mugmoth ? 'skye' : 'mugmoth')],
      ['Frost Peaks is safe!', leftHere(), () => null]],
    skip() { const s = ST.s, q = s.qs; if (s.won.skye) q.frost = 6; if (q.frost === 1 && kills('icicup') >= ICI_N) q.frost = 2; if (q.frost === 3 && firesLit() === FIRES.length) q.frost = 4; if (q.frost === 4 && s.won.mugmoth) q.frost = 5; },
    says: { mugmoth: 'Hrrmpf. I slept for ten thousand years, and you woke me up for THIS? Good luck getting through my ice.', skye: 'Hi! Bye! That was me, already finished. Nobody beats the Blur! Just, hoo, give me a second. To breathe.' },
    again: 'I’ve been running up and down the mountain. I can do two turns now before I’m out of, hoo, breath. Want a rematch?', giver: stTess, place: 'campfire', art: SA.campfire, rest: 'Nice and warm. Health is full, and the monsters are back.',
    shop: { id: 'cam', name: 'Cam’s Cocoa Cabin', say: 'You made it just before closing! It’s always just before closing.', wall: '#1d4a7a' },
    end: { n: 3, title: 'Frost Peaks is safe!', say: 'Wow. You beat me, and you’re not even puffed! Take the piece. I’m going to lie down in the snow.', text: 'The storm is over, and the third piece of the Golden Cup is yours.', next: 'Next comes <b class="st-y">Ember Canyon</b>. That land is still being built, so its gate stays shut for now. Until then, find what’s left here, or rematch Skye.' },
    hi: [6, ['Wheee! Oh, hi! I’m Tess. Welcome to <b class="st-y">Frost Peaks</b>. Watch the blue ice, it’s super slippery.', 'I kind of crashed my sled, and now everything is dark and snowy. Come and see me! Follow the yellow arrow.']],
    wait: ['mugmoth', () => 'The snow is so thick that you can hardly see the bridge. Something big is snoring on it. ' + (qNow() < 3 ? 'Better talk to Turbo Tess first.' : 'Light all ' + FIRES.length + ' beacons first. You have ' + firesLit() + '.')],
    road: 'The sign points to <b class="st-y">Ember Canyon</b>. That land is still being built, so the gate is shut for now. You haven’t missed anything!'
  }
};
const TALE = () => TALES[LAND.id];
function stQuest() { TALE().skip(); }   // move on when a goal was already reached
const questNow = () => TALE().quest()[qNow()] || ['', '', () => null], questGoal = () => questNow()[2]() || null;

/* ---- from one land to another ---- */
function stTravel(id) {
  const s = ST.s, from = LAND.id, first = id !== 'meadow' && s.qs[id] == null; if (!BUILT[id] || !SD.landOpen(s, id)) return;
  landGo(id); s.land = id; if (first) { s.qs[id] = 0; s.v = Math.max(s.v, SD.LANDS.findIndex(l => l.id === id) + 1); } [s.x, s.y] = LAND.from[from] || LAND.start; stQuest(); stSave(); SFX.open(); stWorld(3000);
  if (first && TALE().hi) stTalk(botById(TALE().hi[0]), TALE().hi[1]);
  else toast(SD.landById(id).name);
}
/* the next land is open and the player has never been there: say so, and offer to go */
function stRoad() {
  const to = freshLand(); if (!to) return; const here = roadOut(), b = botById(SD.MON[to.open].bot);
  stTalk(b, here ? 'The gate to <b class="st-y">' + to.name + '</b> is open! Follow the yellow arrow to it, or go there right now.' : '<b class="st-y">' + to.name + '</b> is open! It’s a new land, and you can go there right now.', [['Later', null], ['Go now', () => stTravel(to.id), 1]]);
}

/* ---- the world ---- */
const barHtml = (v, cls, t) => '<div class="st-bar ' + cls + '"><i style="width:' + Math.max(0, Math.min(100, v)) + '%"></i><b>' + t + '</b></div>';
function hudHtml() {
  const s = ST.s, t = SD.stats(s);
  return '<button class="st-me" id="stMe" aria-label="Hero, level ' + s.lv + '">' + stFace(myLook(), 46) + '<em>' + s.lv + '</em></button><div class="st-bars">' + barHtml(100 * s.hp / t.hp, 'hp', '❤️ ' + s.hp + '/' + t.hp) + barHtml(100 * s.xp / SD.xpNeed(s.lv), 'xp', 'XP ' + s.xp + '/' + SD.xpNeed(s.lv)) + '</div>' + stGold(s.gold) + '<button class="st-ib" id="stMn" aria-label="Menu">☰</button>';
}
function paintHud() { if (!$('stHud')) return; const q = questNow(); $('stHud').innerHTML = hudHtml(); $('stQ').innerHTML = '<b>' + q[0] + '</b><small>' + q[1] + '</small>'; on('stMe', () => stMenu('hero')); on('stMn', () => stMenu('opt')); if (ST.s.pts) $('stMe').classList.add('pt'); }
const ACTS = { quest: ['💬', 'Talk'], tips: ['💬', 'Talk'], shop: ['🛒', 'Shop'], fountain: ['💧', 'Rest'], chest: ['🧰', 'Open'], trial: ['⏱️', 'Try'], cup: ['☀️', 'Take'], beacon: ['🔥', 'Light'], boss: ['⚔️', 'Fight'] };
const actOf = t => t.k === 'gate' ? (SD.landOpen(ST.s, t.to) ? ['🚪', 'Go'] : ['🪧', 'Look']) : t.k === 'boss' && !t.guard && ST.s.won[t.id] ? ['💬', 'Talk'] : ACTS[t.role || t.k];
function stWorld(grace) {
  ST.b = null;
  stShow('world', '<canvas id="stCv" aria-label="' + SD.landById(LAND.id).name + '. Drag to walk."></canvas><div class="st-hud" id="stHud"></div><div class="st-quest" id="stQ"></div><div class="st-joy" id="stJoy"><i></i></div><div class="st-acts"><button class="st-round sm" id="stBag"><i>🎒</i>Bag</button><button class="st-round" id="stAct" hidden></button></div><div id="stTalk" class="st-talk" hidden></div>',
    () => { paintHud(); on('stBag', () => stMenu('bag')); on('stAct', stAct); });
  WORLD.start($('stCv'), ST.s, {
    coin: () => { ST.s.gold += 2; SFX.coin(); paintHud(); stSave(true); }, goal: questGoal,
    cups: () => qNow() >= 3, storm: () => firesLit() < FIRES.length,
    bubble: t => t.k === 'gate' ? ((roadOut() || {}).g === t ? 'bubE' : '') : t.role === 'quest' ? (qNow() === 0 || qNow() === 2 ? 'bubE' : '') : 'bubD',
    near: t => { const b = $('stAct'); if (!b) return; b.hidden = !t; if (t) { const a = actOf(t); b.innerHTML = '<i>' + a[0] + '</i>' + a[1]; } },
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
const beaconPic = lit => '<svg viewBox="-50 -124 100 134" width="68" height="91" aria-hidden="true">' + SA.beacon(lit) + '</svg>';
const bigIcon = id => '<span class="st-ic">' + SA.icon(id, 56) + '</span>';
/* give gear and say so; the text and buttons for the talk box */
const gearGot = id => { ST.s.own[id] = 1; const g = SD.gearById(id), w = ST.s.on[g.slot]; return { g, text: '<b class="st-y">' + g.name + '</b><br>' + SD.gearText(g) + (w && w !== id ? '<br><small>You’re wearing ' + SD.gearById(w).name + ' (' + SD.gearText(SD.gearById(w)) + ')</small>' : '') }; };
const wear = id => { const s = ST.s, g = SD.gearById(id), old = SD.stats(s).hp; s.on[g.slot] = id; hpFit(old); };
const hpFit = old => { const s = ST.s, t = SD.stats(s).hp; s.hp = Math.max(1, Math.min(t, s.hp + Math.max(0, t - old))); };   // more health from gear is filled too
const TIPS = { quinn: ['Beat the monster’s time and it can’t hurt you. Too slow, and it hits back.', 'Stack faster than your usual time for a critical hit. The time is written on every attack.', 'Every win in a row gives you energy. Three energy pays for a Cyclone.', 'The fountain fills your health. The monsters come back too, so it’s a good place to train.', 'See a stack of cups with a question mark? Beat its time and you get a skill point.'],
  beard: ['Arr! I be Captain Cupbeard. I followed me map to the sea, but I held it upside down.', 'Every monster here has a weak spot, matey. Look for the yellow words on yer attacks.', 'Cupcrabs hate a good wall, so give ’em a 6-6. Mummugs come undone when ye build up high.', 'Mind the swirly sand. It won’t hurt ye, but it slows ye right down.', 'They say the sand gloves lie past the rock wall, and a fine gold cape too.'],
  ivy: ['I come up here every morning at five. Before breakfast. Before yesterday’s breakfast.', 'Icicups crack when you hit them hard, so use 3-6-3. Yettles are ticklish. A quick 3-3-3 makes them giggle.', 'Slipping on the ice? Cam sells Grip Boots. Or just enjoy it.', 'The Mugmoth is frozen solid. <b class="st-y">Power Slam</b> cracks its ice. Until then, everything else only does half.', 'Skye starts fast, but she’s out of breath every third turn. Save your energy. A Cyclone is what she hates most.', 'I saw two chests up past the crack. One glows like the northern lights.'] };
function stAct() {
  const t = WORLD.near(), s = ST.s; if (!t || !WORLD.running()) return;
  if (t.role === 'shop') { stShop(); return; }
  if (t.role === 'quest') { TALE().giver(); return; }
  if (t.role === 'tips') { const l = TIPS[t.id]; stTalk(botById(t.bot), l[ST.tip++ % l.length], [['Thanks!', null, 1]]); return; }
  if (t.k === 'gate') { if (SD.landOpen(s, t.to) && BUILT[t.to]) stTravel(t.to); else stTalk('<span class="st-ic em">' + (TALE().end.n === SD.LANDS.length ? '🚧' : '🔒') + '</span>', TALE().road, null, 'The gate is shut'); return; }
  if (t.k === 'cup') { s.open.push(t.id); const n = SUNS.length - sunsGot(); stQuest(); stSave(); SFX.up(); paintHud(); stTalk('<svg viewBox="-34 -48 68 62" width="68" height="62" aria-hidden="true">' + SA.sunCup() + '</svg>', n ? 'It’s warm, and it glows a little. ' + plural(n, 'Sun Cup') + ' to go.' : 'That’s all of them! Now the <b class="st-y">Cuphinx</b> has to let you try her riddles. She sits at the gap in the rock wall.', null, 'You found a Sun Cup!'); return; }
  if (t.k === 'fountain') { s.hp = SD.stats(s).hp; s.down = []; WORLD.respawn(); stSave(); SFX.open(); paintHud(); toast(TALE().rest); return; }
  if (t.k === 'chest') {
    s.open.push(t.id); SFX.open(); let text = [], id = t.gear; if (t.gold) { s.gold += t.gold; text.push(t.gold + ' gold'); } if (t.bag) for (const k in t.bag) { s.bag[k] = (s.bag[k] || 0) + t.bag[k]; text.push(SD.ITEMS.find(i => i.id === k).name); }
    const g = id && gearGot(id); stSave(); paintHud();
    stTalk(bigIcon(id || Object.keys(t.bag)[0]), g ? g.text : 'You found <b class="st-y">' + text.join(' and ') + '</b>.', g ? [['Keep it', null], ['Wear it', () => { wear(id); stSave(); stWorld(2000); }, 1]] : null, 'You opened a chest!'); return;
  }
  if (t.k === 'trial') { const ms = Math.round(s.par[t.f] * 1.02), nm = fmtById(t.f).name; stTalk(bigIcon('sunny'), 'Stack <b>' + nm + '</b> in <b class="st-y">' + secs(ms) + '</b> or faster to earn a skill point. Try as often as you like.', [['Not now', null], ['Stack it', () => stStack({ k: 'trial', id: t.id, f: t.f, ms }, t.f), 1]], 'Cup trial'); return; }
  if (t.k === 'boss' && !t.guard && s.won[t.id]) { stTalk(botById(SD.MON[t.id].bot), TALE().again, [['Not now', null], ['Rematch', () => stFight(t.id), 1]]); return; }
  if (t.k === 'beacon') {
    if (qNow() < 3) { stTalk(beaconPic(0), 'It’s full of snow, and ice cold. Maybe Turbo Tess knows how to light it.', null, 'A cold beacon'); return; }
    const ms = Math.round(s.par[t.f] * 1.2); stTalk(beaconPic(0), 'Rub your hands warm with a stack! <b>' + fmtById(t.f).name + '</b> in <b class="st-y">' + secs(ms) + '</b> or faster makes a spark. Try as often as you like.', [['Not now', null], ['Stack it', () => stStack({ k: 'trial', id: t.id, f: t.f, ms, fire: true }, t.f), 1]], 'Light the beacon'); return;
  }
  { const w = TALE().wait; if (w && t.id === w[0] && qNow() < 4) { stTalk('<span class="st-face">' + SA.face(t.id, 68) + '</span>', w[1](), null, SD.MON[t.id].name); return; } }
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
  stTalk(sam, s.q === 5 ? 'The towers are standing again! You’re the best stacker I ever fell asleep watching. The gate to Pyramid Dunes is up the path, past Wes, on the right.' : s.won.jaw ? 'You got past Stackjaw? Wow. Wes is just up the path. He drops a lot of cups.' : 'Stackjaw is tough. Train on Wobblets first, and see what Cleo sells.');
}
function stEddie() {
  const s = ST.s, q = qNow(), ed = botById(15);
  if (q === 0) { qSet(1); stQuest(); stSave(); stTalk(ed, ['A sandstorm knocked every pyramid flat. Then the Cupcrabs moved into our cups. Tick, tock, we’re way behind!', '<b class="st-y">Cupcrabs</b> can’t stand a Cup Wall. When an attack says <b class="st-y">Weak spot</b>, it hits half as hard again.', qNow() === 2 ? 'Hold on, you already beat ' + CRAB_N + '? Talk to me again!' : 'Could you beat ' + CRAB_N + ' Cupcrabs for us?'], [['I’m on it', () => paintHud(), 1]]); return; }
  if (q === 1) { stTalk(ed, 'Still ' + (CRAB_N - kills('cupcrab')) + ' Cupcrabs to go. Rest at the well when you need to. Penny sells new gear too.'); return; }
  if (q === 2) {
    qSet(3); s.gold += 50; const g = gearGot('hat'), up = SD.addXp(s, 80); stQuest(); stSave(); SFX.up();
    stTalk(ed, ['Done, and ahead of schedule! Here’s 50 gold and my explorer hat.' + (up ? ' And you’re <b class="st-y">level ' + s.lv + '</b> now!' : ''), g.text, 'Pyramid Pete has the second piece. The Cuphinx blocks the way to him, and she only talks to people with <b class="st-y">3 Sun Cups</b>.', 'The storm blew the Sun Cups all over the sand. The yellow arrow shows you the closest one. Watch out for Mummugs!'], [['Later', () => paintHud()], ['Wear the hat', () => { wear('hat'); stSave(); paintHud(); }, 1]]); return;
  }
  stTalk(ed, q === 6 ? 'Every pyramid is standing, and right on time. Thank you! The gate to Frost Peaks is up the path, past Pete, on the right.' : q === 5 ? 'You got past the Cuphinx? Pete is just up the path. He’s great at tall towers, but 3-3-3 makes him sweat.' : q === 4 ? 'Three Sun Cups! Go to the gap in the rock wall. Think about her riddles before you pick an attack.' : sunsGot() + ' of ' + SUNS.length + ' Sun Cups. Follow the yellow arrow. You’re doing fine for time.');
}

function stTess() {
  const s = ST.s, q = qNow(), te = botById(6);
  if (q === 0) { qSet(1); stQuest(); stSave(); stTalk(te, ['So. I was racing my sled, no brakes, and I may have hit all three beacons. They went out, and now it won’t stop snowing. Oops!', 'We can’t relight them with <b class="st-y">Icicups</b> everywhere. They’re cold and spiky, but a Power Slam cracks them.', qNow() === 2 ? 'Wait, you already beat ' + ICI_N + '? You’re faster than my sled! Talk to me again!' : 'Could you beat ' + ICI_N + ' Icicups?'], [['I’m on it', () => paintHud(), 1]]); return; }
  if (q === 1) { stTalk(te, (ICI_N - kills('icicup')) + ' more to go! Warm up at the campfire if you’re low. Cam’s hot cocoa is really good too.'); return; }
  if (q === 2) {
    qSet(3); s.gold += 80; const g = gearGot('goggles'), up = SD.addXp(s, 150); stQuest(); stSave(); SFX.up();
    stTalk(te, ['Woo! That was awesome! Here’s 80 gold, and my goggles. I keep crashing in them anyway.' + (up ? ' And you’re <b class="st-y">level ' + s.lv + '</b> now!' : ''), g.text, 'Now light the <b class="st-y">3 beacons</b>. Each one needs a stack to get a spark going. The yellow arrow shows you the closest one.', 'Look out for Yettles. They look scary, but they’re so ticklish.'], [['Later', () => paintHud()], ['Wear the goggles', () => { wear('goggles'); stSave(); paintHud(); }, 1]]); return;
  }
  stTalk(te, q === 6 ? 'No more snowstorm! Race you down the hill? OK, maybe after I fix the sled. Ember Canyon is still being built, by the way.' : q === 5 ? 'You beat the Mugmoth? No way! Skye is just up the path. She’s super fast, but she gets puffed out.' : q === 4 ? 'All the beacons are lit! And, um, there’s a giant frozen mug on the bridge. Power Slam should crack the ice.' : firesLit() + ' of ' + FIRES.length + ' beacons lit. Follow the yellow arrow. Try sliding over the ice, it’s the fast way!');
}

/* ---- bosses: who they are, then fight ---- */
const botMon = id => SD.MON[id].bot && botById(SD.MON[id].bot), monArt = (id, k, x, y, sh) => botMon(id) ? SA.G(x, y, k, SA.who(botMon(id).look, 150)) : SA.G(x, y, k * SA.MB[id].v, SA.M[id]() + SA.shell(sh === undefined ? SD.MON[id].shell : sh));
function stVs(id) {
  const m = SD.MON[id], s = ST.s, low = s.lv < m.lv;
  stShow('vs', '<div class="st-mid"><small class="st-kick">' + thingOf(id).kick + '</small><h1>' + m.name + '</h1><p class="st-sub">' + m.text + '</p><svg viewBox="0 0 360 210" class="st-art" aria-hidden="true">' + SA.spikes(180, 110, 70, 170, 18, '#ff3d84', 'opacity=".25"') + SA.plat(180, 188, 104, LAND.plat) + monArt(id, m.bot ? 1.15 : 1, 180, 190) + '</svg><p class="st-say">“' + TALE().says[id] + '”</p><div class="st-3"><span>❤️<b>' + m.hp + '</b>Health</span><span>⏱️<b>' + secs(s.par['333'] * m.k * ((m.kf || {})['333'] || 1)) + '</b>3-3-3 time</span><span>💥<b>' + m.at + '</b>Hits for</span></div>' +
    '<p class="st-hint' + (low ? ' low' : '') + '">' + m.name + ' is level ' + m.lv + ', you’re level ' + s.lv + '. ' + (low ? 'You could train a bit more first.' : 'You’re ready!') + '</p><div class="st-btns"><button class="btn" id="stNo">Not yet</button><button class="btn main go" id="stGo">Fight</button></div></div>',
    () => { on('stNo', () => stWorld(2000)); on('stGo', () => stFight(id)); });
}

/* ---- a fight ---- */
const roll = b => { const m = SD.MON[b.id]; b.r = Math.random(); b.d = Math.random(); if (m.riddles) b.rd = b.rd == null ? Math.floor(Math.random() * m.riddles.length) : (b.rd + 1 + Math.floor(Math.random() * (m.riddles.length - 1))) % m.riddles.length; };
function stFight(id, mid) { ST.b = SD.newFight(ST.s, id); ST.b.mid = mid || ''; roll(ST.b); stTurn(); }
const sky = (a, b, land) => '<svg class="st-sky" viewBox="0 0 390 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="stSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><rect x="-400" y="-700" width="1200" height="1000" fill="url(#stSky)"/>' + land + '</svg>', INKS = 'stroke="#1b0f45" stroke-width="3"';
const SKY = {
  meadow: sky('#4db8ff', '#c9f0ff', SA.cloud(70, 40, 1) + SA.cloud(250, 20, .8) + '<path d="M-400,130 C-100,40 40,60 130,110 C180,50 250,60 290,106 C330,70 500,20 800,120 V300 H-400 Z" fill="#58c46a" stroke="#1b0f45" stroke-width="3"/><path d="M-400,170 C80,132 160,160 220,154 C290,146 500,170 800,140 V300 H-400 Z" fill="#6fd45c" stroke="#1b0f45" stroke-width="3"/>'),
  frost: sky('#1a2a6c', '#8fd0ee', [[20, '#3dffc0', .5], [44, '#7a8cff', .42], [66, '#39e6ff', .34]].map(a => '<path d="M-400,' + (a[0] + 60) + ' C-200,' + (a[0] - 40) + ' -40,' + (a[0] + 70) + ' 110,' + a[0] + ' S330,' + (a[0] + 50) + ' 800,' + (a[0] - 30) + '" stroke="' + a[1] + '" stroke-width="20" fill="none" opacity="' + a[2] + '"/>').join('') + [[40, 20], [120, 52], [190, 14], [260, 40], [330, 18], [372, 62], [84, 84]].map(a => SA.$c(a[0], a[1], 1.8, '#fff')).join('') + SA.G(36, 148, 1.05, SA.peak('#7f9acb')) + SA.G(338, 146, .9, SA.peak('#8ea6d6')) + '<path d="M-400,140 C-100,104 40,126 130,138 C200,116 250,120 300,136 C420,112 600,104 800,136 V300 H-400 Z" fill="#cfe2f6" ' + INKS + '/>' + SA.G(150, 158, .55, SA.pine(0, 0, 1)) + SA.G(214, 156, .45, SA.pine(0, 0, 1, '#3a79a8')) + '<path d="M-400,182 C80,144 170,174 230,164 C300,154 500,182 800,152 V300 H-400 Z" fill="#eef6ff" ' + INKS + '/>'),
  dunes: sky('#ff9a5c', '#ffe9b0', SA.$c(205, 74, 30, '#fff3b0', INKS) + SA.G(20, 142, 1, SA.bigPyr('#f0bd62')) + SA.G(345, 138, .62, SA.bigPyr('#e6ab52')) + '<path d="M-400,136 C-100,90 40,118 130,132 C200,104 250,112 300,130 C420,104 600,96 800,130 V300 H-400 Z" fill="#eebf70" ' + INKS + '/><path d="M-400,180 C80,140 170,172 230,162 C300,152 500,180 800,150 V300 H-400 Z" fill="#f6d48c" ' + INKS + '/>')
};
/* fx: what just happened (from SD.hit), to show it */
function arena(fx) {
  const b = ST.b, m = SD.MON[b.id], s = ST.s, t = SD.stats(s), num = (x, y, n, c, cls) => '<g class="st-num ' + cls + '">' + SA.T(x, y, n, 46, c, 'stroke="' + INK + '" stroke-width="10" paint-order="stroke" stroke-linejoin="round"') + '</g>', cp = SD.capeOf(s);
  return '<div class="st-arena">' + SKY[LAND.id] + '<svg class="st-actors" viewBox="0 0 390 290" preserveAspectRatio="xMidYMax meet" aria-hidden="true">' + SA.plat(288, 166, 88, LAND.plat) +
    (fx && fx.dmg ? '<g class="st-boom">' + SA.spikes(288, 120, 56, 100, 14, '#ffd23f') + SA.spikes(288, 120, 38, 70, 14, '#fff', SA.ST(2)) + '</g>' : '') + '<g class="st-foe' + (fx ? fx.dead ? ' dead' : fx.dmg ? ' ow' : '' : ' idle') + (fx && fx.hurt ? ' bite' : '') + '">' + monArt(b.id, 1, 288, 168, b.sh) + '</g>' +
    SA.plat(92, 270, 82, LAND.plat) + '<g class="st-hero' + (fx && fx.hurt ? ' ow' : '') + '">' + SA.G(92, 274, 1, SA.who(myLook(), 158, 'back', cp)) + '</g>' +
    (fx && fx.dmg ? num(288, 62, (fx.twice ? '2× ' : '') + '-' + fx.dmg, '#fff', 'n1') : '') + (fx && fx.hurt ? num(92, 118, '-' + fx.hurt, '#ff8a9a', 'n2') : '') + (fx && fx.heal ? num(120, 160, '+' + fx.heal, '#7dffb0', 'n3') : '') + '</svg>' +
    '<div class="st-box foe"><div class="st-fl"><b>' + m.name + '</b><span>Lv ' + m.lv + '</span></div>' + barHtml(100 * b.hp / b.max, 'foe', b.hp + '/' + b.max) + (b.sh ? '<small class="st-ice">' + '🧊'.repeat(b.sh) + ' Frozen</small>' : '') + '</div>' +
    '<div class="st-box you"><div class="st-fl"><b>You</b><span>Lv ' + s.lv + '</span></div>' + barHtml(100 * s.hp / t.hp, 'you', s.hp + '/' + t.hp) + '<div class="st-en" aria-label="Energy ' + b.en + ' of ' + SD.MAX_EN + '">' + [1, 2, 3, 4, 5].map(i => '<i' + (i <= b.en ? ' class="on"' : '') + '></i>').join('') + '<small>Energy</small></div></div></div>';
}
const foeMs = f => SD.foeTime(ST.s, ST.b, f, ST.b.r, ST.b.d), dmgOf = a => { const s = ST.s, sk = { jab: ['quick', .12], slam: ['heavy', .12], wall: ['brick', .2], storm: ['surge', .15] }[a.id] || ['', 0], weak = !SD.MON[ST.b.id].riddles && SD.weakOf(ST.b) === a.id, ice = ST.b.sh && a.id !== 'slam' ? .5 : 1; return Math.round(SD.stats(s).pw * a.m * ice * (weak ? SD.WEAK : 1) * (1 + sk[1] * (s.sk[sk[0]] || 0)) * (s.sk.streak ? 1 + .05 * s.sk.streak * Math.min(5, ST.b.streak) : 1)); };
function stTurn() {
  const s = ST.s, b = ST.b, m = SD.MON[b.id], riddle = m.riddles && m.riddles[b.rd][1], first = b.turn === 1, items = SD.ITEMS.reduce((n, i) => n + (s.bag[i.id] || 0), 0);
  const mv = a => { const lk = s.lv < a.lv, dry = !lk && a.en && b.en < SD.enNeed(s, a), weak = b.sh ? a.id === 'slam' : m.weak === a.id; return '<button class="st-mv' + (lk || dry ? ' lk' : '') + (weak ? ' weak' : '') + '" data-a="' + a.id + '"' + (lk || dry ? ' aria-disabled="true"' : '') + '><i>' + (lk ? '🔒' : a.icon) + '</i><span><b>' + a.name + '</b><small>' + (lk ? 'Opens at level ' + a.lv : fmtById(a.f).name + ' in <em>' + secs(foeMs(a.f).ms) + '</em>') + '</small>' + (weak && !lk ? '<small class="wk">' + (b.sh ? 'Cracks the ice!' : 'Weak spot!') + '</small>' : '') + '<small>' + (lk ? a.text : dry ? 'Needs ' + SD.enNeed(s, a) + ' energy' : { wall: dmgOf(a) + ' damage, blocks', tower: dmgOf(a) + ' damage, heals' }[a.id] || 'About ' + dmgOf(a) + ' damage') + '</small></span></button>'; };
  stShow('fight', arena() + '<div class="st-panel"><h3>' + (riddle ? 'Which attack is this?' : b.sh ? m.name + ' is frozen' : SD.puffed(b) ? m.name + ' is out of breath!' : first ? 'Pick an attack, then stack it' : SD.angry(b) ? m.name + ' is getting faster!' : 'Pick your next attack') + '</h3><p class="st-p">' + (riddle ? '<q class="st-rd">' + riddle + '</q>' : b.sh ? 'Crack the ice with Power Slam. Until then, other attacks only do half.' : SD.puffed(b) ? 'Now’s your chance! This turn is a lot slower.' : 'Beat the time or ' + m.name + ' hits you.') + (b.slow ? ' <b class="st-y">Slowed down!</b>' : '') + '</p><div class="st-mvs">' + SD.ATK.map(mv).join('') + '</div><div class="st-btns"><button class="btn" id="stItems">🎒 Items (' + items + ')</button><button class="btn" id="stRun">🏃 Run away</button></div></div>',
    () => {
      stEl.querySelectorAll('[data-a]').forEach(q => q.onclick = () => { const a = SD.ATK.find(x => x.id === q.dataset.a); if (s.lv < a.lv) { toast(a.name + ' opens at level ' + a.lv); return; } if (a.en && b.en < SD.enNeed(s, a)) { toast('Win ' + plural(SD.enNeed(s, a) - b.en, 'more turn') + ' to fill your energy'); return; } stStack({ k: 'fight', a }, a.f); });
      on('stItems', stItems); on('stRun', () => { stSave(); stWorld(3500); toast('You got away'); });
    });
}
function stItems() {
  const s = ST.s, b = ST.b, used = b.item === b.turn;
  openSheet('<h2>Items</h2><p class="muted">One each turn. Using it doesn’t cost your turn.</p>' + itemRows('Use') + '<div class="sheetbtns"><button class="btn" id="itX">Close</button></div>', box => {
    on('itX', closeSheet); box.querySelectorAll('[data-use]').forEach(q => q.onclick = () => {
      const id = q.dataset.use; if (!s.bag[id]) { toast('You’re out of that. The shop sells more.'); return; } if (used) { toast('One item each turn'); return; }
      if (SD.ITEMS.find(i => i.id === id).heal) { if (!drink(id)) return; } else if (id === 'pop') { if (b.en >= SD.MAX_EN) { toast('Your energy is already full'); return; } b.en = Math.min(SD.MAX_EN, b.en + 2); useUp(id); } else { if (b.slow) { toast('Already slowed down'); return; } b.slow = true; useUp(id); }
      b.item = b.turn; stSave(true); closeSheet(); stTurn();
    });
  });
}
const useUp = id => { const s = ST.s; s.bag[id]--; if (s.bag[id] < 1) delete s.bag[id]; SFX.open(); };
function drink(id) { const s = ST.s, t = SD.stats(s).hp; if (s.hp >= t) { toast('Your health is already full'); return false; } s.hp = Math.min(t, s.hp + Math.round(t * SD.ITEMS.find(i => i.id === id).heal)); useUp(id); return true; }
const itemRows = word => SD.ITEMS.filter(i => !i.land || ST.s.bag[i.id] || ST.s.qs[i.land] != null).map(i => '<div class="st-it"><span class="st-ic">' + SA.icon(i.id) + '</span><span class="tx"><b>' + i.name + ' ×' + (ST.s.bag[i.id] || 0) + '</b><small>' + i.text + '</small></span>' + (word === 'Use' || i.heal ? '<button class="btn small" data-use="' + i.id + '">' + word + '</button>' : '') + '</div>').join('');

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
  if (R.k === 'trial') return foeTime('story', R.fire ? 'the beacon' : 'the cup trial', R.ms, { key: 'trial' + R.id, mon: R.fire ? 'beacon' : 'trial', hud: [] });
  const m = SD.MON[b.id], x = foeMs(R.a.f), t = SD.stats(s), who = botMon(b.id);
  return foeTime('story', m.name, x.ms, { drop: x.drop, key: 'st' + b.id + b.turn + '-' + b.hp + '-' + s.hp, mon: who ? null : b.id, ice: b.sh, look: who ? who.look : undefined, small: true, hud: who ? [m.hud + ' ' + b.hp + '/' + b.max, 'YOU ' + s.hp + '/' + t.hp] : [], bars: [m.name, b.hp / b.max, b.hp + '/' + b.max, s.hp / t.hp, s.hp + '/' + t.hp] });
}
const storyLine = () => { const R = ST.run, s = ST.s; return R.k === 'warm' ? 'One 3-3-3 at your normal speed sets the difficulty' : R.fire ? 'Beat it to light the beacon' : R.k === 'trial' ? 'Beat it for a skill point' : R.a.name + ' · under ' + secs(s.par[R.a.f]) + ' is critical'; };
const storyButton = () => ['‹', { fight: 'Attacks', trial: ST.run.fire ? 'Leave the beacon' : 'Leave the trial', warm: 'Back' }[ST.run.k], ''];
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
  if (R.fire) {
    if (won) { s.open.push(R.id); stQuest(); stSave(); SFX.up(); } stWorld(2500); const n = FIRES.length - firesLit();
    stTalk(beaconPic(won ? 1 : 0), won ? (n ? 'Whoosh! It’s burning again. ' + plural(n, 'beacon') + ' to go.' : 'That’s all ' + FIRES.length + '! The snowstorm stops, and now you can see the bridge. And what’s <b class="st-y">sleeping</b> on it.') : 'Only smoke. You stacked it in ' + secs(ms) + ', and it needs ' + secs(R.ms) + '.', won ? null : [['Later', null], ['Try again', () => stStack(R, R.f), 1]], won ? 'The beacon is lit!' : 'Not yet'); return;
  }
  if (R.k === 'trial') {
    if (won) { s.tr.push(R.id); s.pts++; stSave(); SFX.up(); } stWorld(2500);
    stTalk(bigIcon('sunny'), won ? 'You beat the trial and earned <b class="st-y">1 skill point</b>.' : 'You stacked it in ' + secs(ms) + '. The trial is ' + secs(R.ms) + '.', won ? [['Later', null], ['Pick a skill', () => stMenu('skills'), 1]] : [['Later', null], ['Try again', () => stStack(R, R.f), 1]], won ? 'Trial done!' : 'Not yet'); return;
  }
  const b = ST.b, par = s.par[R.a.f], beat = foeMs(R.a.f).ms, e = SD.hit(s, b, R.a.id, { ms: r.dnf ? 0 : ms, dnf: !!r.dnf }, beat, Math.random()); stSave(true);
  stHit(R.a, r.dnf ? null : ms, par, e);
}
function stHit(a, ms, par, e) {
  const b = ST.b, s = ST.s, m = SD.MON[b.id], d = ms == null ? 0 : Math.abs(par - ms), chips = [];
  if (e.dmg) chips.push(['Damage', e.dmg]); if (e.weak) chips.push([m.riddles ? 'Right answer' : 'Weak spot', '×' + SD.WEAK]); if (e.crack) chips.push(['Ice', 'Crack!']); if (e.iced) chips.push(['Frozen', '×½']); if (e.crit) chips.push(['Critical', '×' + (1.5 + SD.stats(s).cr / 100).toFixed(2).replace(/0$/, '')]); if (e.twice) chips.push(['Double Jab', '×2']); if (e.heal) chips.push(['Healed', '+' + e.heal]); if (e.hurt) chips.push([e.blocked ? 'Blocked to' : 'You took', '-' + e.hurt]); if (e.won && b.streak > 1) chips.push(['In a row', b.streak]);
  const next = e.dead ? 'See your reward' : e.lost ? 'Oh no…' : 'Next turn';
  stShow('fight', arena(e) + '<div class="st-panel mid"><div class="st-big ' + (e.crit ? 'crit' : e.won ? '' : 'bad') + '">' + (e.dead ? 'Knocked out!' : e.crit ? 'CRITICAL HIT!' : e.won ? 'Hit!' : ms == null ? 'DNF' : 'Too slow!') + '</div>' + (ms == null ? '' : '<div class="st-time">' + fmtMs(ms) + '</div>') +
    '<p class="st-p">' + (ms == null ? 'No damage this time. ' + m.name + ' hits you.' : 'Your usual ' + fmtById(a.f).name + ' is ' + secs(par) + '. ' + (d < 5 ? 'Right on it!' : 'You were ' + secs(d) + '\u00a0s ' + (ms <= par ? 'faster.' : 'slower.'))) + (e.wind ? ' <b class="st-y">Second Wind! You’re back up.</b>' : '') + (e.crack && !b.sh ? ' <b class="st-y">The ice is gone!</b>' : '') + (e.froze ? ' <b class="st-y">Brrr! It froze again.</b>' : '') + '</p><div class="st-chips">' + chips.map(c => '<span>' + c[0] + '<b>' + c[1] + '</b></span>').join('') + '</div><button class="btn main wide go" id="stNext">' + next + '</button></div>',
    () => on('stNext', () => { if (e.dead) stWin(); else if (e.lost) stLose(); else { roll(b); stTurn(); } }));
  if (e.crit) SFX.crit(); else if (e.dmg) SFX.hit(); if (e.hurt) setTimeout(SFX.ouch, 500);
}
const confetti = () => { let c = ''; for (let i = 0; i < 26; i++) c += '<i class="cf" style="left:' + (2 + i * 3.8) + '%;background:' + ['#ff3d84', '#ffd23f', '#39e6ff', '#2ee87a', '#8c4dff'][i % 5] + ';animation-delay:' + (i * 7 % 10) / 10 + 's"></i>'; return '<div class="st-conf">' + c + '</div>'; };
function stWin() {
  const s = ST.s, b = ST.b, m = SD.MON[b.id], again = m.boss && s.won[b.id], xp = Math.round(m.xp * (again ? .4 : 1)), gold = Math.round(SD.goldFor(s, b.id, Math.random()) * (again ? .3 : 1)), lv0 = s.lv, drop = m.drop && !s.own[m.drop] ? m.drop : '';
  s.gold += gold; s.kills[b.id] = (s.kills[b.id] || 0) + 1; s.lose = 0; if (b.mid) s.down.push(b.mid); if (m.guard || m.boss) s.won[b.id] = 1; const g = drop && gearGot(drop), up = SD.addXp(s, xp), first = m.boss && !again; stQuest(); stSave(); (up ? SFX.up : SFX.win)();
  const news = SD.ATK.filter(a => a.lv > lv0 && a.lv <= s.lv).map(a => a.icon + ' New attack: <b>' + a.name + '</b> (' + fmtById(a.f).name + ')');
  const next = () => { if (first) stLand(); else stWorld(3000); }, cp = SD.capeOf(s);
  stShow('win', confetti() + '<div class="st-mid"><div class="st-won">You won!</div><svg viewBox="0 0 360 190" class="st-art" aria-hidden="true">' + SA.spikes(180, 110, 60, 170, 16, '#ffd23f', 'opacity=".14"') + SA.plat(180, 170, 88, '#5a3fc0') + SA.G(180, 174, 1, SA.who(myLook(), 162, 'front', cp)) + '</svg>' +
    '<div class="card st-lv"><div class="st-fl"><b>Level ' + s.lv + (up ? ' <em>Level up!</em>' : '') + '</b><span>+' + xp + ' XP</span></div>' + barHtml(100 * s.xp / SD.xpNeed(s.lv), 'xp', s.xp + '/' + SD.xpNeed(s.lv)) + (up ? '<p>' + ['✨ You have <b>' + plural(s.pts, 'skill point') + '</b>', '❤️ Health filled'].concat(news).join('<br>') + '</p>' : '') + '</div>' +
    '<div class="st-3"><span>' + COIN + '<b>+' + gold + '</b>Gold</span>' + (g ? '<span class="rare">' + SA.icon(drop, 40) + '<b>' + g.g.name + '</b>' + SD.gearText(g.g) + '</span>' : '<span>⚔️<b>' + s.kills[b.id] + '</b>' + (s.kills[b.id] === 1 ? m.name : m.pl || m.name + (m.boss || m.guard ? ' wins' : 's')) + ' beaten</span>') + '</div>' +
    '<div class="st-btns">' + (g ? '<button class="btn" id="stKeep">Keep it</button><button class="btn main go" id="stWear">Wear it</button>' : (s.pts && !first ? '<button class="btn" id="stSk">Pick a skill</button>' : '') + '<button class="btn main go" id="stKeep">Keep going</button>') + '</div></div>',
    () => { on('stKeep', next); on('stWear', () => { wear(drop); stSave(); next(); }); on('stSk', () => stMenu('skills')); });
}
/* the end of this land */
function stLand() {
  const e = TALE().end, r = roadOut();
  stShow('win', confetti() + '<div class="st-mid"><small class="st-kick">Piece ' + e.n + ' of 7</small><h1>' + e.title + '</h1><svg viewBox="0 0 360 200" class="st-art" aria-hidden="true">' + SA.spikes(180, 110, 60, 180, 18, '#ffd23f', 'opacity=".2"') + SA.G(180, 190, 1, SA.cup(0, 0, 120, 128, '#ffd23f', 4)) + SA.p('M130,80 l22,18 l-12,20 l26,14', 'none', SA.ST(5)) + '</svg><p class="st-say">“' + e.say + '”</p><p>' + e.text + '</p><p>' + e.next + '</p><div class="st-btns">' +
    (r ? '<button class="btn" id="stGo">Stay a bit</button><button class="btn main go" id="stNew">Go to ' + r.to.name + '</button>' : '<button class="btn" id="stMap">See the map</button><button class="btn main go" id="stGo">Keep exploring</button>') + '</div></div>',
    () => { on('stGo', () => stWorld(2500)); on('stMap', () => stMenu('map')); on('stNew', () => stTravel(r.to.id)); }); SFX.win();
}
/* one step easier: the level below, or 10% slower monsters */
const easier = s => { if (s.diff > 1) { s.diff--; s.par = SD.levelPar(s.diff); } else for (const f of SD.FS) s.par[f] = Math.round(s.par[f] * 1.1); };
function stLose() {
  const s = ST.s, m = SD.MON[ST.b.id]; s.lose++; s.hp = SD.stats(s).hp; [s.x, s.y] = LAND.wake; stSave(); SFX.lose();
  stShow('lose', '<div class="st-mid"><svg viewBox="0 0 360 170" class="st-art" aria-hidden="true">' + SA.G(180, 150, 1.15, TALE().art()) + '</svg><h1>That was a tough one</h1><p>You wake up at the ' + TALE().place + ', feeling fine. You keep all your gold, XP and gear.</p><p class="muted">The shop, a new skill or Tall Tower to heal can all help against ' + m.name + '.</p>' + (s.lose > 1 ? '<button class="btn wide" id="stEase">🌱 Make the monsters a bit slower</button>' : '') + '<div class="st-btns"><button class="btn main go" id="stGo">Keep going</button></div></div>',
    () => { on('stGo', () => stWorld(3000)); on('stEase', () => { easier(s); s.lose = 0; stSave(); toast('Done. Monsters are a bit slower now.'); stWorld(3000); }); });
}

/* ---- the menu: hero, skills, bag, map, options ---- */
const TABS = [['hero', '🧍', 'Hero'], ['skills', '✨', 'Skills'], ['bag', '🎒', 'Bag'], ['map', '🗺️', 'Map'], ['opt', '⚙️', 'Options']];
function stMenu(tab) {
  const names = { hero: 'Hero', skills: 'Skills', bag: 'Bag', map: 'Map', opt: 'Options' };
  stShow('menu', '<div class="st-head"><button class="st-ib" id="stBack" aria-label="Back to the world">‹</button><h2>' + names[tab] + '</h2>' + stGold(ST.s.gold) + '</div><div class="st-body">' + { hero: heroHtml, skills: skillsHtml, bag: bagHtml, map: mapHtml, opt: optHtml }[tab]() + '</div><nav class="st-tabs">' + TABS.map(t => '<button data-t="' + t[0] + '"' + (t[0] === tab ? ' class="on" aria-current="page"' : '') + '><i>' + t[1] + '</i>' + t[2] + '</button>').join('') + '</nav>',
    () => { on('stBack', () => stWorld(2000)); stEl.querySelectorAll('[data-t]').forEach(b => b.onclick = () => stMenu(b.dataset.t)); ({ hero: heroOn, skills: skillsOn, bag: bagOn, map: mapOn, opt: optOn }[tab] || (() => {}))(); });
}
function heroHtml() {
  const s = ST.s, t = SD.stats(s), cp = SD.capeOf(s);
  const slot = ([id, nm]) => { const g = SD.gearById(s.on[id]); return '<button class="st-slot' + (g ? g.r ? ' r' + g.r : '' : ' emp') + '" data-s="' + id + '">' + (g ? SA.icon(g.id, 38) : '<i>+</i>') + '<b>' + (g ? g.name : 'Empty') + '</b><small>' + nm + '</small></button>'; };
  return '<div class="st-hs"><div>' + SD.SLOTS.slice(0, 3).map(slot).join('') + '</div><svg viewBox="-75 -245 150 270" aria-hidden="true"><ellipse cx="0" cy="0" rx="62" ry="15" fill="#3a2f8a" stroke="' + INK + '" stroke-width="3"/>' + SA.who(myLook(), 225, 'front', cp) + '</svg><div>' + SD.SLOTS.slice(3).map(slot).join('') + '</div></div>' +
    '<div class="card"><div class="st-fl"><b>Level ' + s.lv + '</b><span>' + s.xp + ' of ' + SD.xpNeed(s.lv) + ' XP</span></div>' + barHtml(100 * s.xp / SD.xpNeed(s.lv), 'xp', '') + '</div>' +
    '<div class="st-4">' + [['❤️', t.hp, 'Health'], ['💥', t.pw, 'Power'], ['🛡️', t.gd + '%', 'Guard'], ['⏱️', t.sp + '%', 'Slows foes']].map(a => '<span>' + a[0] + '<b>' + a[1] + '</b>' + a[2] + '</span>').join('') + '</div><p class="muted st-note">Tap a slot to change what you wear. You find gear in chests, from bosses and in the shops.</p>';
}
const gearRow = (g, btn) => '<div class="st-it' + (g.r ? ' r' + g.r : '') + '"><span class="st-ic">' + SA.icon(g.id) + '</span><span class="tx"><b>' + g.name + '</b><small>' + SD.gearText(g) + (g.r ? ' · <em>' + SD.RARE[g.r] + '</em>' : '') + '</small></span>' + btn + '</div>';
const wearBtn = g => { const w = ST.s.on[g.slot] === g.id; return '<button class="btn small' + (w ? ' on' : '') + '" data-w="' + g.id + '">' + (w ? 'Take off' : 'Wear') + '</button>'; };
function wearOn(box, again) { box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { const s = ST.s, g = SD.gearById(b.dataset.w); if (s.on[g.slot] === g.id) { delete s.on[g.slot]; hpFit(1e9); } else wear(g.id); stSave(); again(); }); }
function heroOn() {
  stEl.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
    const id = b.dataset.s, l = SD.GEAR.filter(g => g.slot === id && ST.s.own[g.id]);
    openSheet('<h2>' + SD.SLOTS.find(x => x[0] === id)[1] + '</h2>' + (l.map(g => gearRow(g, wearBtn(g))).join('') || '<div class="empty">Nothing for this slot yet.<br>Look in chests and in the shops.</div>') + '<div class="sheetbtns"><button class="btn" id="itX">Close</button></div>', box => { on('itX', closeSheet); wearOn(box, () => { closeSheet(); stMenu('hero'); }); });
  });
}
function skillsHtml() {
  const s = ST.s, k = SD.skillById(ST.pick), n = s.sk[k.id] || 0, why = SD.canLearn(s, k.id);
  const sk = id => { const x = SD.skillById(id), v = s.sk[id] || 0, w = SD.canLearn(s, id), lock = !v && w && w !== 'Needs a skill point'; return '<button class="st-sk' + (v ? ' have' : '') + (!w ? ' can' : '') + (lock ? ' lk' : '') + (ST.pick === id ? ' on' : '') + '" data-k="' + id + '"><i>' + (lock ? '🔒' : x.icon) + '</i><b>' + x.name + '</b><small>' + (lock ? w : v + ' of ' + x.max) + '</small></button>'; };
  return '<div class="st-pts">✨ ' + (s.pts ? '<b>' + plural(s.pts, 'skill point') + '</b> to spend' : 'You get a skill point with every level and every cup trial') + '</div><div class="st-tree">' + ['quick', 'heavy', 'grip', 'double', 'streak', 'wind'].map(sk).join('') + ['start', 'brick', 'breath', 'surge', 'aim', 'heart'].map(sk).join('') + '<div class="w">' + sk('eye') + '</div></div>' +
    '<div class="card"><div class="st-fl"><b>' + k.icon + ' ' + k.name + '</b><span>' + n + ' of ' + k.max + '</span></div><p class="st-p">' + (n ? 'Now: ' + k.text(n) + '.' : '') + (n && n < k.max ? '<br>Next: ' : '') + (n < k.max ? k.text(n + 1) + '.' : '') + '</p><button class="btn wide' + (why ? '' : ' main') + '" id="skGo"' + (why ? ' disabled' : '') + '>' + (why || 'Learn for 1 point') + '</button></div>';
}
function skillsOn() {
  const keep = () => { const y = stEl.querySelector('.st-body').scrollTop; stMenu('skills'); stEl.querySelector('.st-body').scrollTop = y; };
  stEl.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { ST.pick = b.dataset.k; keep(); });
  on('skGo', () => { const s = ST.s; if (SD.canLearn(s, ST.pick)) return; s.pts--; s.sk[ST.pick] = (s.sk[ST.pick] || 0) + 1; stSave(); SFX.up(); keep(); });
}
function bagHtml() {
  const l = SD.GEAR.filter(g => ST.s.own[g.id]);
  return '<h3>Items</h3>' + itemRows('Drink') + '<h3>Gear</h3>' + (l.map(g => gearRow(g, wearBtn(g))).join('') || '<div class="empty">No gear yet. Open chests, beat bosses or visit a shop.</div>');
}
function bagOn() { wearOn(stEl, () => stMenu('bag')); stEl.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { if (!ST.s.bag[b.dataset.use]) { toast('You’re out of that. The shop sells more.'); return; } if (drink(b.dataset.use)) { stSave(); toast('Health ' + ST.s.hp + ' of ' + SD.stats(ST.s).hp); stMenu('bag'); } }); }
/* every land on the map: [name, bot, x, y, colour, side, id in SD.LANDS] */
const LANDS = [['Sippy Meadow', 2, 92, 560, '#6fd45c', '#3c8f3a', 'meadow'], ['Pyramid Dunes', 5, 270, 480, '#ffd98a', '#c99545', 'dunes'], ['Frost Peaks', 7, 92, 396, '#eaf6ff', '#8db8dd', 'frost'], ['Ember Canyon', 10, 270, 316, '#e0603e', '#8a2f22'], ['Circuit City', 11, 92, 232, '#5b62c4', '#20235a'], ['Star Fortress', 12, 270, 152, '#8a63e8', '#4d2fa0'], ['Rizz Tower', 14, 118, 66, '#ffb21c', '#7a4a10']];
function mapHtml() {
  const s = ST.s, T2 = (x, y, t, z, c) => { const w = t.length * z * .6 + 16; return '<rect x="' + (x - w / 2) + '" y="' + (y - z) + '" width="' + w + '" height="' + (z + 8) + '" rx="8" fill="#0b0820" opacity=".9"/>' + SA.T(x, y + 1, t, z, c); };
  const open = LANDS.filter(l => l[6] && SD.landOpen(s, l[6])), fresh = open.find(l => l[6] !== 'meadow' && s.qs[l[6]] == null), go = fresh || open.filter(l => l[6] !== LAND.id).pop(), lock = LANDS.find(l => l[6] && !SD.landOpen(s, l[6]));
  return (go ? '<div class="card st-go"><p>' + (fresh ? '<b>' + go[0] + ' is open!</b> Ready for the next land?' : 'You can go back to any land you’ve opened.') + '</p><button class="btn main wide" data-go="' + go[6] + '">Go to ' + go[0] + '</button></div>' : '<p class="muted st-note st-top">' + (lock ? 'Beat ' + SD.MON[BUILT[LAND.id].boss.id].name + ' to open the gate to ' + lock[0] + '.' : '') + '</p>') +
    '<svg class="st-map" viewBox="0 0 362 640" role="img" aria-label="Map of the seven lands. You are in ' + SD.landById(LAND.id).name + '. ' + plural(SD.LANDS.length, 'land') + ' can be played, the others are still being built."><rect width="362" height="640" rx="18" fill="#1f3f9e"/>' + LANDS.slice(1).map((l, i) => '<path d="M' + LANDS[i][2] + ',' + LANDS[i][3] + ' L' + l[2] + ',' + l[3] + '" stroke="#fff" stroke-width="5" stroke-dasharray="1 12" stroke-linecap="round"/>').join('') +
    LANDS.map((l, i) => {
      const b = botById(l[1]), id = l[6], here = id === LAND.id, can = open.includes(l), x = l[2], y = l[3], face = b.robot ? robotSVG(b.robot, 54) : bustSVG(fixedLook(b.look), 54);
      const word = here ? 'You are here' : !id ? 'Coming later' : !can ? 'Locked' : l === fresh ? 'Open! Tap to go' : s.won[BUILT[id].boss.id] ? 'Saved! Piece ' + (i + 1) + ' of 7' : 'Tap to go';
      return '<g' + (can && !here ? ' data-go="' + id + '" class="st-tap"' : '') + '><ellipse cx="' + x + '" cy="' + (y + 9) + '" rx="84" ry="36" fill="' + l[5] + '" stroke="' + INK + '" stroke-width="3"/><ellipse cx="' + x + '" cy="' + y + '" rx="84" ry="36" fill="' + l[4] + '" stroke="' + INK + '" stroke-width="3"/><g' + (can ? '' : ' opacity=".55"') + '><circle cx="' + x + '" cy="' + (y - 16) + '" r="30" fill="#211a50" stroke="' + (here ? '#ffd23f' : '#fff') + '" stroke-width="4"/>' + face.replace('<svg ', '<svg x="' + (x - 27) + '" y="' + (y - 45) + '" ') + '</g>' + T2(x, y + 32, l[0], 14, '#fff') + T2(x, y + 52, word, 11.5, can ? '#ffd23f' : '#cfd6ff') + '</g>';
    }).join('') + '</svg><p class="muted st-note">' + SD.LANDS.slice(0, -1).map(l => l.name).join(', ') + ' and ' + SD.LANDS[SD.LANDS.length - 1].name + ' are ready to play. The other ' + ['', 'land is', 'two lands are', 'three lands are', 'four lands are'][LANDS.length - SD.LANDS.length] + ' still being built.</p>';
}
function mapOn() { stEl.querySelectorAll('[data-go]').forEach(b => b.onclick = () => stTravel(b.dataset.go)); }
function optHtml() {
  const s = ST.s, row = (id, ic, b, t) => '<button class="item" id="' + id + '"><span class="ic">' + ic + '</span><span class="pt"><b>' + b + '</b><small>' + t + '</small></span></button>';
  return '<div class="card">' + row('opExit', '⏱️', 'Leave the story', 'Back to the timer. Your game is saved.') + '</div><div class="card">' + row('opDiff', '🎚️', 'Difficulty: ' + diffName(s), 'Sloshes stack 3-3-3 in about ' + fmtMs(s.par['333'] * SD.MON.slosh.k, 1) + ' s. Tap to change.') + (stTimes() ? row('opMatch', '🎯', 'Match my times again', 'Got faster? Set the monsters from your best times now') : '') + row('opHow', '❓', 'How to play', 'Walking, fighting, energy and skills') + '</div><div class="card">' + row('opNew', '🔁', 'Start the story again', 'From the beginning, with a new hero') + '</div>';
}
function optOn() {
  on('opExit', storyClose); on('opDiff', stDiff); on('opMatch', () => stSet(0, stTimes()));
  on('opHow', () => openSheet('<h2>How to play</h2><ul class="st-how"><li><b>Walk:</b> drag anywhere, or tap where you want to go. On a computer, use the arrow keys.</li><li><b>Fight:</b> touch a monster. Pick an attack, then stack that pattern with your real cups on the timer.</li><li><b>Beat its time</b> and it can’t hit you. Too slow and it does.</li><li><b>Beat your usual time</b> for a critical hit.</li><li><b>Energy:</b> every turn you win gives 1. Cyclone uses 3.</li><li><b>Tired?</b> The fountain, the well or the campfire fills your health and brings the monsters back.</li><li><b>Weak spot:</b> some monsters have one. That attack hits them half as hard again.</li><li><b>Next land:</b> beat the boss to open its gate. Tap Map to go back to a land you’ve been to.</li></ul><p class="muted">Your stacks here are saved with your other times, so they count for your bests and trophies. Story gold is only for the shops in the story, not the Store.</p><div class="sheetbtns"><button class="btn main" id="itX">Got it</button></div>', () => on('itX', closeSheet)));
  on('opNew', () => openSheet('<h2>Start the story again?</h2><p class="muted">Your hero, gear, gold and skills in the story go back to the start. Your times and trophies stay. You can’t undo this.</p><div class="sheetbtns"><button class="btn" id="itX">Keep my game</button><button class="btn main" id="itY">Start again</button></div>', () => { on('itX', closeSheet); on('itY', () => { closeSheet(); ST.s = null; stIntro(); }); }));
}

/* ---- the shops ---- */
function stShop() {
  const s = ST.s, sh = TALE().shop, keeper = LAND.things.find(t => t.role === 'shop'), here = x => (x.shop || 'cleo') === sh.id, cols = ['#ff3d84', '#ffd23f', '#39e6ff', '#2ee87a', '#ff8a2b', '#8c4dff'], buy = (id, c, has) => has ? '<button class="btn small on" disabled>Yours</button>' : '<button class="btn small st-buy' + (s.gold < c ? ' no' : '') + '" data-b="' + id + '">' + COIN + ' ' + c + '</button>';
  stShow('menu', '<div class="st-head"><button class="st-ib" id="stBack" aria-label="Back to the world">‹</button><h2>' + sh.name + '</h2>' + stGold(s.gold) + '</div><div class="st-body"><svg viewBox="0 0 362 132" class="st-keep" aria-hidden="true"><rect width="362" height="132" rx="18" fill="' + sh.wall + '"/>' + [42, 82].map(y => '<rect x="14" y="' + y + '" width="334" height="7" rx="3" fill="#7a4a1e" ' + SA.ST(2) + '/>').join('') + [34, 70, 106, 256, 292, 328].map((x, i) => SA.cup(x, 42, 24, 20, cols[i], 2) + SA.cup(x, 82, 24, 20, cols[5 - i], 2)).join('') + '<svg x="0" y="0" width="362" height="106">' + SA.G(181, 192, 1, SA.who(botById(keeper.bot).look, 185)) + '</svg><rect y="102" width="362" height="30" rx="8" fill="#a4681c" ' + SA.ST(3) + '/></svg><p class="st-say">“' + sh.say + '”</p><h3>To drink and pour</h3>' +
    SD.ITEMS.filter(i => !i.shop || here(i)).map(i => '<div class="st-it"><span class="st-ic">' + SA.icon(i.id) + '</span><span class="tx"><b>' + i.name + (s.bag[i.id] ? ' <em>×' + s.bag[i.id] + '</em>' : '') + '</b><small>' + i.text + '</small></span>' + buy(i.id, i.cost) + '</div>').join('') + '<h3>Gear</h3>' + SD.GEAR.filter(g => g.cost && here(g)).map(g => gearRow(g, buy(g.id, g.cost, s.own[g.id]))).join('') + '</div>',
    () => {
      on('stBack', () => stWorld(2000)); stEl.querySelectorAll('[data-b]').forEach(b => b.onclick = () => {
        const id = b.dataset.b, i = SD.ITEMS.find(x => x.id === id), g = SD.gearById(id), c = (i || g).cost; if (s.gold < c) { toast('You need ' + (c - s.gold) + ' more gold. Monsters and chests have some.'); return; }
        const y = stEl.querySelector('.st-body').scrollTop, w = g && s.on[g.slot]; s.gold -= c; if (i) s.bag[id] = (s.bag[id] || 0) + 1; else { s.own[id] = 1; if (!w) wear(id); } stSave(); SFX.coin(); toast(i || w ? (i || g).name + ' added to your bag' : 'Now wearing ' + g.name); stShop(); stEl.querySelector('.st-body').scrollTop = y;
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
