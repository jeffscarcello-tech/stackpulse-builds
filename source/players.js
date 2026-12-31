/* ---------- StackPulse players, sync, leaderboard, trophies ----------
   The server keeps each player's stats, XP and trophies. This phone keeps only each player's key (id.secret) and a copy for showing offline.
   Runs are saved here first and sent when online (never lost by a bad signal). */
let PLAYERS = LS.get('stk_players', []);   // [{ key, id, name, avatar, backedUp }]
const savePlayers = () => LS.set('stk_players', PLAYERS);
const activeP = () => PLAYERS.find(p => p.id === ACTIVE) || null;
const meCache = id => LS.get('stk_me_' + id, null);
const setMe = pl => { if (pl && pl.id) { LS.set('stk_me_' + pl.id, pl); const p = PLAYERS.find(x => x.id === pl.id); if (p) { p.name = pl.name; p.avatar = pl.avatar; savePlayers(); } } };
const achById = id => ACH.find(a => a.id === id);
const fixedLook = l => fixLook(JSON.parse(JSON.stringify(l || defaultLook())));
const avatarHtml = (look, px) => '<span class="av" style="width:' + px + 'px;height:' + px + 'px">' + bustSVG(fixedLook(look), px) + '</span>';
const ERR = { name_length: 'Names need 2 to 16 letters', name_chars: 'Use letters, numbers and spaces only', name_rude: 'Please pick a different name', locked: 'That item is still locked', slow_down: 'Too many tries. Please wait a bit.', bad_avatar: 'Something is wrong with that avatar', no_player: 'That player was not found', no_gold: 'Not enough gold yet', have_it: 'You have that one already' };

async function api(path, body, key) {
  const h = { 'Content-Type': 'application/json' };
  const k = key || (activeP() && activeP().key); if (k) h['X-Player'] = k;
  const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (!r.ok) { const e = new Error(j.error || 'http_' + r.status); e.code = j.error; e.status = r.status; e.ach = j.ach; throw e; }
  return j;
}

/* ---------- header: who is stacking ---------- */
function renderWho() {
  $('askDot').hidden = !askCount();
  const p = activeP(), me = p && meCache(p.id);
  $('who').innerHTML = p ? avatarHtml(p.avatar, 36) + '<span class="nm">' + esc(p.name) + '</span>' + (me ? '<span class="lv">Lv ' + me.level + '</span>' : '') : '<span class="av" style="width:36px;height:36px;align-items:center;font-size:20px">👤</span><span class="nm">Guest</span>';
  /* one small tip at a time; ✕ hides it (the guest tip for good, the key tip for 3 days) */
  const n = $('nudge'), off = LS.get('stk_nudge_off', {}), now = Date.now();
  const show = (k, text, go, days) => { n.hidden = false; $('nudgeGo').textContent = text; $('nudgeGo').onclick = go; $('nudgeX').onclick = () => { off[k] = days ? now + days * 86400000 : 1e15; LS.set('stk_nudge_off', off); n.hidden = true; }; };
  if (p && askCount() && asksQuiet !== ACTIVE + asksN) { n.hidden = false; $('nudgeGo').textContent = asksN === 1 ? '👋 Someone wants to be your friend' : '👋 ' + asksN + ' friend requests'; $('nudgeGo').onclick = () => friendsSheet(); $('nudgeX').onclick = () => { asksQuiet = ACTIVE + asksN; renderWho(); }; }
  else if (p && chalCount() && chalQuiet !== ACTIVE + chalN) { n.hidden = false; $('nudgeGo').textContent = chalN === 1 ? '⚔️ A friend sent you a time to beat' : '⚔️ ' + chalN + ' friends’ times to beat'; $('nudgeGo').onclick = () => chalSheet(); $('nudgeX').onclick = () => { chalQuiet = ACTIVE + chalN; renderWho(); }; }
  else if (!p && !(off.guest > now)) show('guest', '🏆 Make a player to get on the leaderboard and earn trophies', () => editPlayer(null));
  else if (p && !p.backedUp && mine().length >= 3 && !(off['key_' + p.id] > now)) show('key_' + p.id, '🔑 Save ' + p.name + '’s key so you never lose them', () => movePlayer(p), 3);
  else n.hidden = true;
}
$('who').onclick = () => { if (T.state !== 'running') playersSheet(); };
$('plBtn').onclick = () => playersSheet();

/* ---------- send runs to the server ---------- */
let syncing = false, syncAgain = false, syncTimer = 0;
/* Saved times deleted on this phone that the server still has to hear about: [{ p, rid, run }].
   run: a cup, boss or challenge race that was never sent. It is sent first, so its result stands on the server as it does here. */
const DELS = LS.get('stk_dels', []), saveDels = () => LS.set('stk_dels', DELS);
const packRun = r => ({ rid: r.id, f: r.f, ms: r.ms, pen: r.pen ? 2000 : 0, dnf: !!r.dnf, at: r.at, day: dayOf(r.at), hr: new Date(r.at).getHours(), b: r.b, g: r.g, gh: r.gh, ch: r.ch });
function deleteTime(r) {
  if (T.last === r) { settleRun(r); T.last = null; }
  TIMES = TIMES.filter(x => x.id !== r.id); saveTimes();
  if (r.p) { DELS.push({ p: r.p, rid: r.id, run: !r.up && (r.g || r.ch) ? packRun(r) : undefined }); saveDels(); syncSoon(50); }   // also for one not marked sent: the server may have it when its answer got lost
  toast(r.p && !navigator.onLine ? 'Time deleted here. It comes off the board when you’re online.' : 'Time deleted');
}
async function sendDels() {
  for (const d of DELS.slice()) {
    const p = PLAYERS.find(x => x.id === d.p);
    try {
      if (p) {
        if (d.run) { await api('runs', { runs: [d.run] }, p.key); d.run = undefined; saveDels(); }
        const j = await api('runs/delete', { rid: d.rid }, p.key); setMe(j.player);
        const lost = (j.lost || []).filter(achById); if (lost.length) popQueue.push({ icon: '🗑', title: 'Time deleted', sub: 'It had earned ' + lost.map(id => achById(id).name).join(', ') + ', so ' + (lost.length === 1 ? 'that trophy is' : 'those trophies are') + ' locked again' });
      }
    } catch (e) { if (e.status !== 400 && e.status !== 401) throw e; }   // offline or busy: keep it for later
    DELS.splice(DELS.indexOf(d), 1); saveDels();
  }
}
function syncSoon(ms) { clearTimeout(syncTimer); syncTimer = setTimeout(sync, ms == null ? 300 : ms); }
async function sync() {
  if (syncing) { syncAgain = true; return; }
  if (!navigator.onLine) return;
  if (DELS.length) {
    syncing = true;
    try { await sendDels(); renderWho(); paintRace(); showPops(); if ($('scr-trophies').classList.contains('on')) renderTrophies(); } catch (e) {} finally { syncing = false; }
  }
  const p = activeP(); if (!p) return;
  const todo = TIMES.filter(r => r.p === p.id && !r.up && !(T.state === 'done' && r === T.last));
  if (!todo.length) return;
  const old = myLevel(), newGear = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => gearAt(a + 1 + i)).flat();
  syncing = true;
  try {
    for (let i = 0; i < todo.length; i += 50) {
      const batch = todo.slice(i, i + 50);
      const j = await api('runs', { runs: batch.map(packRun) });
      for (const r of batch) r.up = 1;
      for (const o of j.runs || []) if (o.race && o.race.first) { const b = botById(o.race.b); popQueue.push({ icon: '🏆', title: 'You beat ' + b.name + '!', sub: 'First win against ' + b.name + ' · +' + botXp(b, true) + ' XP, +' + botGold(b, true) + ' gold' }); }
      for (const o of j.runs || []) if (o.daily) popQueue.push({ icon: '📅', title: o.daily.more ? 'Challenge done!' : 'Daily challenge done!', sub: '+' + o.daily.xp + ' XP, +' + o.daily.gold + ' gold · a new one is ready' });
      saveTimes(); setMe(j.player);
      const got = (j.earned || []).filter(achById);
      if (got.length > 2) popQueue.push({ icon: '🏅', title: got.length + ' new trophies!', sub: got.map(id => achById(id).name).join(', ') + ' · +' + got.reduce((a, id) => a + achById(id).xp, 0) + ' XP, +' + got.reduce((a, id) => a + achGold(achById(id)), 0) + ' gold' });
      else for (const id of got) popQueue.push({ icon: achById(id) ? achById(id).icon : '🏅', title: 'Trophy: ' + (achById(id) ? achById(id).name : id), sub: (achById(id) ? achById(id).desc : '') + ' · +' + achById(id).xp + ' XP, +' + achGold(achById(id)) + ' gold' + unlockText(id) });
      for (const b of BOTS) if (b.ach && got.includes(b.ach)) popQueue.push({ icon: b.id === 14 ? '🐺' : '🤖', title: 'New opponent: ' + b.name, sub: b.title + ' is ready to race you' });
      if (j.levelUp) popQueue.push({ icon: '⬆️', title: 'Level ' + j.levelUp + '!', sub: levelName(j.levelUp) + (j.levelGold ? ' · +' + j.levelGold + ' gold' : '') + (newGear(old, j.levelUp).length ? ' · Unlocked: ' + newGear(old, j.levelUp).join(', ') : '') });
    }
    renderWho(); paintRace(); showPops();
    if ($('scr-trophies').classList.contains('on')) renderTrophies();
  } catch (e) {
    if (e.status === 401) toast('This player could not be found on the server');
  } finally { syncing = false; if (syncAgain) { syncAgain = false; syncSoon(); } }
}
window.addEventListener('online', () => syncSoon(500));
setInterval(() => { if (T.state !== 'running') sync(); }, 60000);

/* ---------- earned pop-ups ---------- */
const popQueue = []; let popping = false;
function unlockText(id) { const u = UNLOCKS.filter(x => x.ach === id); return u.length ? ' · Unlocked a new avatar item!' : ''; }
function showPops() {
  if (popping || !popQueue.length) return;
  if (danceT || ST.on || T.state === 'running' || T.state === 'ready' || T.state === 'hold') { setTimeout(showPops, 1500); return; }
  popping = true;
  const x = popQueue.shift(), el = $('pop');
  el.innerHTML = '<span class="pi">' + x.icon + '</span><span><b>' + esc(x.title) + '</b><small>' + esc(x.sub) + '</small></span>';
  el.classList.add('on'); beep(988, 0.12, 0.2); setTimeout(() => beep(1319, 0.2, 0.2), 130);
  setTimeout(() => { el.classList.remove('on'); setTimeout(() => { popping = false; showPops(); }, 450); }, 3200);
}

/* ---------- players sheet ---------- */
function playersSheet() {
  const rows = PLAYERS.map(p => { const me = meCache(p.id); return '<div class="prow' + (p.id === ACTIVE ? ' on' : '') + '"><button class="pn" data-sw="' + p.id + '">' + avatarHtml(p.avatar, 44) + '<span style="min-width:0">' + esc(p.name) + (p.id === ACTIVE ? ' ✓' : '') + '<small>' + (me ? 'Level ' + me.level + ' · ' + me.xp + ' XP' : 'Tap to switch') + (p.backedUp ? '' : ' · not saved yet') + '</small></span></button><button class="btn small" data-mv="' + p.id + '" aria-label="Move or save">🔑</button><button class="btn small" data-ed="' + p.id + '" aria-label="Edit">✏️</button></div>'; }).join('');
  openSheet('<h2>Who’s stacking?</h2>' + (rows || '<p class="muted">No players yet. A player gets on the leaderboard, earns trophies and levels, and keeps their times safe online.</p>') +
    '<div class="prow' + (ACTIVE ? '' : ' on') + '"><button class="pn" data-sw="">' + '<span class="av" style="width:44px;height:44px;align-items:center;font-size:22px">👤</span><span>Guest' + (ACTIVE ? '' : ' ✓') + '<small>Times stay on this phone only</small></span></button></div>' +
    '<div class="sheetbtns"><button class="btn main" id="plNew">+ New player</button><button class="btn" id="plAdd">Add from code</button></div>' +
    '<p class="muted" style="font-size:13px;margin-top:12px">Each player’s progress is kept online. This phone keeps a key for each one. Clearing the browser or getting a new phone loses the key, so use 🔑 to save it.</p>',
    box => {
      box.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => switchTo(b.dataset.sw));
      box.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => movePlayer(PLAYERS.find(p => p.id === b.dataset.mv)));
      box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => editPlayer(PLAYERS.find(p => p.id === b.dataset.ed)));
      $('plNew').onclick = () => editPlayer(null);
      $('plAdd').onclick = addFromCode;
    });
}
async function switchTo(id) {
  if (id === ACTIVE) { closeSheet(); return; }
  if (id) {
    const p = PLAYERS.find(x => x.id === id); if (!p) return;
    try { const j = await api('me', null, p.key); setMe(j.player); }
    catch (e) { if (e.status === 401) { toast('That player was not found online'); return; } if (!meCache(id)) { toast('You need to be online to switch players'); return; } }
  }
  ACTIVE = id; LS.set('stk_active', ACTIVE); closeSheet();
  reset(); renderTimerInfo(); renderWho(); syncSoon(); checkAsks();
  const scr = document.querySelector('.screen.on'); if (scr) go(scr.id.replace('scr-', ''));
  toast(id ? 'Now stacking: ' + activeP().name : 'Stacking as guest');
}
function removePlayer(p) {
  openSheet('<h2>Remove ' + esc(p.name) + ' from this phone?</h2><p class="muted">Their progress stays online. To get them back you need their saved key (code, link or file).</p>' + (p.backedUp ? '' : '<p style="color:var(--yellow);font-weight:800;margin-top:8px">⚠️ You have not saved this player’s key yet. Without it, ' + esc(p.name) + ' is gone for good.</p>') +
    '<div class="sheetbtns"><button class="btn" id="rmNo">Keep</button><button class="btn main" id="rmYes">Remove from this phone</button></div>',
    () => { $('rmNo').onclick = closeSheet; $('rmYes').onclick = () => { PLAYERS = PLAYERS.filter(x => x !== p); savePlayers(); storyDrop(p.id); if (ACTIVE === p.id) { ACTIVE = ''; LS.set('stk_active', ''); } closeSheet(); reset(); renderTimerInfo(); renderWho(); toast(p.name + ' removed from this phone'); }; });
}

/* ---------- move / save a player: link, share, file, code ---------- */
function movePlayer(p) {
  if (!p) return;
  const link = location.origin + '/#p=' + p.key;
  const mark = () => { p.backedUp = 1; savePlayers(); renderWho(); };
  openSheet('<h2>Save or move ' + esc(p.name) + '</h2><p class="muted">Keep this somewhere safe, or open it on another phone to stack as ' + esc(p.name) + ' there. Anyone with it can use this player.</p>' +
    '<div class="card" style="margin-top:10px">' +
    '<button class="item" id="mvShare"><span class="ic">📤</span><span><b>Send the link</b><small>Text or email it to yourself</small></span></button>' +
    '<button class="item" id="mvCopy"><span class="ic">🔗</span><span><b>Copy the link</b><small>Paste it into Notes</small></span></button>' +
    '<button class="item" id="mvFile"><span class="ic">💾</span><span><b>Save a key file</b><small>stackpulse-' + esc(p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')) + '.json</small></span></button>' +
    '<button class="item" id="mvCode"><span class="ic">🔢</span><span><b>Show the code</b><small>Type it on the other phone</small></span></button>' +
    '<button class="item" id="mvRm"><span class="ic">🗑</span><span><b>Remove from this phone</b><small>Progress stays online</small></span></button></div>' +
    '<div id="mvOut" class="muted" style="word-break:break-all;font-size:13px"></div><div class="sheetbtns"><button class="btn" id="mvDone">Done</button></div>',
    () => {
      $('mvDone').onclick = closeSheet;
      $('mvShare').onclick = async () => { try { if (navigator.share) { await navigator.share({ title: 'StackPulse player ' + p.name, text: 'Open this to stack as ' + p.name + ' in StackPulse', url: link }); mark(); toast('Sent'); } else { await navigator.clipboard.writeText(link); mark(); toast('Link copied'); } } catch (e) { /* cancelled */ } };
      $('mvCopy').onclick = async () => { try { await navigator.clipboard.writeText(link); mark(); toast('Link copied'); } catch (e) { $('mvOut').textContent = link; mark(); } };
      $('mvFile').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'stackpulse', v: 1, name: p.name, key: p.key })], { type: 'application/json' })); a.download = 'stackpulse-' + p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); mark(); toast('Key file saved'); };
      $('mvCode').onclick = () => { $('mvOut').innerHTML = '<p style="margin-top:8px">Code:</p><p style="font-family:ui-monospace,monospace;color:#fff;font-size:14px;margin-top:4px;user-select:all;-webkit-user-select:all">' + esc(p.key) + '</p>'; mark(); };
      $('mvRm').onclick = () => removePlayer(p);
    });
}
/* one box takes a code, a link, or a key file */
function addFromCode() {
  openSheet('<h2>Add a player</h2><p class="muted">Paste the code or link, or pick the key file.</p><textarea id="adTxt" style="height:90px;margin-top:10px" placeholder="Code or link"></textarea>' +
    '<div class="sheetbtns"><button class="btn" id="adFile">Pick key file</button><button class="btn main" id="adGo">Add player</button></div><input type="file" id="adF" accept=".json,application/json" hidden>',
    () => {
      $('adGo').onclick = () => importKey($('adTxt').value);
      $('adFile').onclick = () => $('adF').click();
      $('adF').onchange = async e => { const f = e.target.files[0]; if (f) importKey(await f.text()); };
    });
}
async function importKey(text) {
  let t = String(text || '');
  try { const d = JSON.parse(t); if (d && d.key) t = d.key; } catch (e) {}
  try { t = decodeURIComponent(t); } catch (e) {}
  const m = /([a-f0-9]{32})[.:]([a-f0-9]{32,64})/.exec(t.toLowerCase());
  if (!m) { toast('That code doesn’t look right'); return false; }
  const key = m[1] + '.' + m[2];
  try {
    const j = await api('me', null, key);
    let p = PLAYERS.find(x => x.id === m[1]);
    if (!p) { p = { key, id: m[1], name: j.player.name, avatar: j.player.avatar, backedUp: 1 }; PLAYERS.push(p); }
    savePlayers(); setMe(j.player);
    ACTIVE = p.id; LS.set('stk_active', ACTIVE); closeSheet(); reset(); renderTimerInfo(); renderWho(); syncSoon(); checkAsks();
    toast('Welcome back, ' + p.name + '!'); return true;
  } catch (e) { toast(e.status === 401 ? 'That player was not found' : 'You need to be online to add a player'); return false; }
}

/* ---------- avatar + name editor ---------- */
const swatch = c => '<span style="display:block;width:100%;height:100%;border-radius:10px;background:' + c + '"></span>';
const ED_ROWS = [
  ['body', 'Body', BODIES.map(b => [b[0], b[1]])],
  ['skin', 'Skin', SKIN.map((c, i) => [i, swatch(c[1]), 1, c[0]])],
  ['hairStyle', 'Hair', HAIR_STYLES.map(h => [h[0], h[1]])],
  ['hairColor', 'Hair colour', HAIRC.map((c, i) => [i, swatch(c[1]), 1, c[0]])],
  ['eyes', 'Eyes', EYEC.map((c, i) => [i, swatch(c[1]), 1, c[0]])],
  ['glasses', 'Glasses', GLASS_STYLES.map(g => [g[0], g[1]])],
  ['acc', 'Hat & extras', ACC_STYLES.map(a => [a[0], a[1]])],
  ['accColor', 'Extras colour', TOPC.map((c, i) => [i, swatch(c[1]), 1, c[0]])],
  ['top', 'Top', TOP_STYLES.map(t => [t[0], t[1]])],
  ['topColor', 'Top colour', TOPC.map((c, i) => [i, swatch(c[1]), 1, c[0]])],
  ['freckles', 'Freckles', [[false, 'No'], [true, 'Yes']]]
];
function editPlayer(p) {
  const mc = p && meCache(p.id) || {}, earned = mc.ach || {}, own = (mc.st || {}).own || {};
  let look = fixedLook(p ? p.avatar : randomLook());
  const isLocked = (k, v) => { const u = lockFor(k, v); if (u && !earned[u.ach]) return u; const x = SHOP.find(s => s.kind === 'look' && s.key === k && s.value === v); return x && !own[x.id] ? x : null; };
  const clearLocks = () => { look = unlockedLook(look, earned, own); };
  clearLocks();
  openSheet('<h2>' + (p ? 'Edit ' + esc(p.name) : 'New player') + '</h2><div class="ed-prev" id="edPrev"></div>' +
    '<label for="edName">Name</label><input class="txt" id="edName" maxlength="16" autocomplete="off" value="' + esc(p ? p.name : '') + '" placeholder="First name or nickname">' +
    '<p class="muted" style="font-size:12px;margin-top:4px">Shown on the leaderboard. No last names, please. You pick who sees it under Board, Friends.</p>' +
    '<div class="sheetbtns" style="margin-top:8px"><button class="btn small" id="edRnd">🎲 Random look</button></div>' +
    ED_ROWS.map(([k, label, opts]) => '<div class="ed-row"><b>' + label + '</b><div class="opts">' + opts.map(o => '<button class="opt' + (o[2] ? ' sw' : '') + (isLocked(k, o[0]) ? ' lk' : '') + '" data-k="' + k + '" data-v="' + esc(JSON.stringify(o[0])) + '"' + (o[3] ? ' aria-label="' + esc(o[3]) + '"' : '') + '>' + o[1] + '</button>').join('') + '</div></div>').join('') +
    '<div class="sheetbtns"><button class="btn" id="edNo">Cancel</button><button class="btn main" id="edGo">' + (p ? 'Save' : 'Create player') + '</button></div>' + (p ? '' : '<p class="muted" style="font-size:12px;margin-top:10px">Some colours and items are locked. Earn trophies to unlock them, or get them in the Store with gold.</p>'),
    box => {
      const paint = () => {
        $('edPrev').innerHTML = '<span class="av big">' + bustSVG(look, 110) + '</span>';
        box.querySelectorAll('.opt').forEach(b => b.classList.toggle('on', JSON.stringify(look[b.dataset.k]) === b.dataset.v));
      };
      box.querySelectorAll('.opt').forEach(b => b.onclick = () => {
        const k = b.dataset.k, v = JSON.parse(b.dataset.v), u = isLocked(k, v);
        if (u && u.cost) { toast('🔒 ' + u.name + ' is in the Store for ' + u.cost + ' gold'); return; }
        if (u) { const a = achById(u.ach); toast('🔒 Unlock it: ' + (a ? a.name + ' (' + a.desc + ')' : 'earn a trophy')); return; }
        look[k] = v; paint();
      });
      $('edRnd').onclick = () => { const n = look.num; look = fixedLook(randomLook()); look.num = n; clearLocks(); paint(); };
      $('edNo').onclick = closeSheet;
      $('edGo').onclick = async () => {
        const name = $('edName').value.trim();
        if (name.length < 2) { toast('Type a name first'); $('edName').focus(); return; }
        $('edGo').disabled = true;
        try {
          if (p) { const j = await api('player/update', { name, avatar: look }, p.key); setMe(j.player); closeSheet(); renderWho(); toast('Saved'); }
          else {
            const first = !PLAYERS.length;
            const j = await api('player/new', { name, avatar: look });
            const np = { key: j.key, id: j.player.id, name: j.player.name, avatar: j.player.avatar, backedUp: 0 };
            PLAYERS.push(np); savePlayers(); setMe(j.player);
            if (first) { for (const r of TIMES) if (!r.p) { r.p = np.id; r.up = 0; } saveTimes(); storyMove('', np.id); }   // the first player takes over this phone's guest times
            ACTIVE = np.id; LS.set('stk_active', ACTIVE); closeSheet(); reset(); renderTimerInfo(); renderWho(); syncSoon();
            toast('Welcome, ' + np.name + '!');
            const pend = LS.get('stk_pending_friend', ''); if (pend) setTimeout(() => friendsSheet(pend), 600);
          }
        } catch (e) { toast(ERR[e.code] || (navigator.onLine ? 'Could not save. Try again.' : 'You need to be online for this')); }
        finally { const b = $('edGo'); if (b) b.disabled = false; }
      };
      paint();
    });
}

/* ---------- friends: share a 6-letter code; the other player says yes; each picks which friends see their scores ---------- */
const FR_ERR = { own_code: 'That’s your own code', no_such_code: 'No player has that code. Check the letters.', bad_code: 'Codes have 6 letters and numbers', too_many: 'You have the most friends allowed (100)', they_full: 'They have the most friends allowed (100)', slow_down: 'Too many tries today. Try again tomorrow.' };
/* how many friend requests are waiting: a number on the Board tab and a tip on the timer */
let asksN = 0, asksFor = '', asksQuiet = '';   // asksQuiet: the tip was closed for this player and number
function setAsks(n, id) { asksN = n || 0; asksFor = id; const d = $('askDot'); d.hidden = !askCount(); d.textContent = asksN; renderWho(); }
const askCount = () => asksFor === ACTIVE ? asksN : 0;
async function checkAsks() { const p = activeP(); if (!p) { setAsks(0, ''); return; } if (!navigator.onLine || T.state === 'running') return; try { const j = await api('me', null, p.key); if (activeP() === p) { chalNews(j); setAsks(j.asks, p.id); paintRace(); } } catch (e) {} }
setInterval(checkAsks, 300000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkAsks(); });

async function friendsSheet(prefill, to) {
  const p = activeP();
  if (!p) { toast('Make a player first'); editPlayer(null); return; }
  openSheet('<h2>Friends</h2><div id="frAsks"></div><p class="muted">Friends see each other’s scores and progress. Someone who types your code has to wait for your yes.</p><div class="card" style="margin-top:10px;text-align:center"><div class="muted" style="font-weight:800">' + esc(p.name) + '’s friend code</div><div class="fcode" id="frCode">······</div><div class="sheetbtns" style="margin-top:6px"><button class="btn main" id="frShare">📤 Send invite</button><button class="btn" id="frCopy">Copy code</button></div></div>' +
    '<label for="frIn">Add a friend’s code</label><input class="txt code" id="frIn" maxlength="7" autocomplete="off" autocapitalize="characters" placeholder="ABC123" value="' + esc(prefill || '') + '"><div class="sheetbtns"><button class="btn main" id="frGo">Ask to be friends</button></div><div id="frSent"></div>' +
    '<h3 id="frWho">Who sees my scores</h3><div class="card" id="frList"><div class="empty">Loading…</div></div><div class="card" id="frEvery" hidden></div><div class="sheetbtns"><button class="btn" id="frDone">Done</button></div>',
    box => {
      box.scrollTop = 0;
      $('frDone').onclick = () => { closeSheet(); if ($('scr-board').classList.contains('on')) renderBoard(); };
      $('frGo').onclick = () => addFriend($('frIn').value);
      $('frIn').onkeydown = e => { if (e.key === 'Enter') addFriend($('frIn').value); };
    });
  try { paintFriends(await api('friends')); if (to === 'who' && $('frWho')) $('frWho').scrollIntoView(); } catch (e) { if ($('frList')) $('frList').innerHTML = '<div class="empty">' + (navigator.onLine ? 'Couldn’t load friends. Try again.' : 'You need to be online for friends.') + '</div>'; }
}
const onOff = (attr, on, label) => '<div class="seg" role="group" aria-label="' + esc(label) + '"><button ' + attr + ' data-v="0" class="' + (on ? '' : 'on') + '" aria-pressed="' + !on + '">Off</button><button ' + attr + ' data-v="1" class="' + (on ? 'on' : '') + '" aria-pressed="' + !!on + '">On</button></div>';
function paintFriends(j) {
  const p = activeP(); if (p) setAsks((j.asks || []).length, p.id);
  if (!$('frCode') || !p) return;
  const link = location.origin + '/#f=' + j.code;
  $('frCode').textContent = j.code;
  $('frShare').onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'Race me on StackPulse', text: 'Add me on StackPulse so we can race on the leaderboard! My friend code is ' + j.code, url: link }); else { await navigator.clipboard.writeText(link); toast('Invite link copied'); } } catch (e) {} };
  $('frCopy').onclick = async () => { try { await navigator.clipboard.writeText(j.code); toast('Code copied'); } catch (e) { toast('Your code is ' + j.code); } };
  /* one change at a time; the screen always shows what the server saved */
  const send = async (op, body, say) => { try { const n = await api('friends/' + op, body); if (activeP() === p) paintFriends(n); if (say) toast(say); } catch (e) { toast(FR_ERR[e.code] || (navigator.onLine ? 'Couldn’t save that. Try again.' : 'You need to be online for this')); } };
  $('frAsks').innerHTML = (j.asks || []).map(f => '<div class="card ask"><div class="prow">' + avatarHtml(f.avatar, 44) + '<span class="pn" style="cursor:default"><span>' + esc(f.name) + ' wants to be friends<small>Only say yes to someone you know</small></span></span></div><div class="sheetbtns" style="margin-top:6px"><button class="btn" data-no="' + esc(f.code) + '" data-nm="' + esc(f.name) + '">No thanks</button><button class="btn main" data-yes="' + esc(f.code) + '" data-nm="' + esc(f.name) + '">Yes</button></div></div>').join('');
  $('frAsks').querySelectorAll('[data-yes]').forEach(b => b.onclick = () => send('answer', { code: b.dataset.yes, yes: true }, '👋 ' + b.dataset.nm + ' is now your friend!'));
  $('frAsks').querySelectorAll('[data-no]').forEach(b => b.onclick = () => send('answer', { code: b.dataset.no, yes: false }, 'OK, not added'));
  $('frSent').innerHTML = (j.sent || []).map(f => '<div class="prow"><span class="pn" style="cursor:default"><span>' + esc(f.name) + '<small>Waiting for their yes</small></span></span><button class="btn small" data-cx="' + esc(f.code) + '">Cancel</button></div>').join('');
  $('frSent').querySelectorAll('[data-cx]').forEach(b => b.onclick = () => send('cancel', { code: b.dataset.cx }));
  $('frList').innerHTML = j.friends.length ? j.friends.map(f => '<div class="fr"><div class="prow"><button class="pn" data-one="' + esc(f.code || '') + '">' + avatarHtml(f.avatar, 44) + '<span class="cut">' + esc(f.name) + '<small>Compare ›</small></span></button><button class="btn small" data-rm="' + esc(f.code || '') + '" data-nm="' + esc(f.name) + '">Remove</button></div><div class="frsee"><span>Can see my scores</span>' + onOff('data-see="' + esc(f.code || '') + '"', f.sees, esc(f.name) + ' can see my scores') + '</div></div>').join('') : '<div class="empty">No friends yet. Send your code to a friend, or type theirs above.</div>';
  $('frList').querySelectorAll('[data-one]').forEach(b => b.onclick = () => friendOne(b.dataset.one, true));
  $('frList').querySelectorAll('[data-see]').forEach(b => b.onclick = () => send('see', { code: b.dataset.see, see: b.dataset.v === '1' }));
  $('frList').querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; }
    send('remove', { code: b.dataset.rm }, b.dataset.nm + ' removed');
  });
  const E = $('frEvery'); E.hidden = false;
  E.innerHTML = '<div class="set"><div class="l"><b>🌎 Everyone board</b><small>On: anyone with the app can see ' + esc(p.name) + '’s name, avatar and best times. Off: only the friends you allow.</small></div>' + onOff('data-ev', j.everyone, 'Show me on the Everyone board') + '</div>' +
    (j.everyone && j.friends.some(f => !f.sees) ? '<p class="frwarn">A friend you turned off could still look on the Everyone board without their player. To be sure, turn this off too.</p>' : '');
  E.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => send('everyone', { on: b.dataset.v === '1' }));
}
async function addFriend(code) {
  const c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length !== 6) { toast(FR_ERR.bad_code); return false; }
  try { const j = await api('friends/add', { code: c }); LS.set('stk_pending_friend', ''); paintFriends(j); if ($('frIn')) $('frIn').value = ''; toast(j.already ? j.added + ' is already your friend' : j.waiting ? 'Asked ' + j.added + '. You’re friends when they say yes.' : '👋 ' + j.added + ' is now your friend!'); return true; }
  catch (e) { toast(FR_ERR[e.code] || (navigator.onLine ? 'Couldn’t add. Try again.' : 'You need to be online to add a friend')); return false; }
}
/* me next to one friend: totals and best times, the better one lit up */
async function friendOne(code, back) {
  openSheet('<div id="f1"><div class="empty">Loading…</div></div><div class="sheetbtns"><button class="btn" id="f1Back">' + (back ? '‹ Friends' : 'Close') + '</button></div>', box => { box.scrollTop = 0; $('f1Back').onclick = () => back ? friendsSheet() : closeSheet(); });
  let j; try { j = await api('friends/one', { code }); } catch (e) { if ($('f1')) $('f1').innerHTML = '<div class="empty">' + (e.code === 'not_friends' ? 'You’re not friends any more.' : navigator.onLine ? 'Couldn’t load that. Try again.' : 'You need to be online for this.') + '</div>'; return; }
  if (!$('f1')) return;
  const a = j.me, b = j.them, face = x => '<div>' + avatarHtml(x.avatar, 64) + '<b>' + esc(x.name) + '</b></div>';
  const line = (label, x, y, show, low) => { const n = x != null && y != null && x !== y, me = low ? x < y : x > y; return '<div class="vs"><b' + (n && me ? ' class="up"' : '') + '>' + show(x) + '</b><span>' + label + '</span><b' + (n && !me ? ' class="up"' : '') + '>' + show(y) + '</b></div>'; };
  const num = v => v == null ? '—' : Number(v).toLocaleString(), tm = v => v == null ? '—' : fmtMs(v);
  $('f1').innerHTML = '<div class="vshead">' + face(a) + '<i>vs</i>' + face(b) + '</div>' + (b.none ? '<div class="empty">No scores to show from ' + esc(b.name) + ' yet.</div>' :
    '<div class="card">' + line('Level', a.level, b.level, num) + line('Runs this week', a.week, b.week, num) + line('All runs', a.runs, b.runs, num) + line('Day streak', a.streak, b.streak, num) + line('Trophies', a.trophies, b.trophies, num) + line('Bots beaten', a.bots, b.bots, num) + '</div>' +
    '<div class="sheetbtns" style="margin:0 0 10px"><button class="btn main" id="f1Ch">⚔️ Challenge ' + esc(b.name) + '</button></div><h3>Best times</h3><div class="card">' + BOARD_FORMATS.map(f => line(esc(fmtById(f).name), a.best[f], b.best[f], tm, true)).join('') + '</div>' +
    (b.latest.filter(achById).length ? '<h3>' + esc(b.name) + '’s newest trophies</h3><div class="card">' + b.latest.filter(achById).map(id => '<div class="ach"><div class="ai">' + achById(id).icon + '</div><div class="at"><b>' + esc(achById(id).name) + '</b><small>' + esc(achById(id).desc) + '</small></div></div>').join('') + '</div>' : ''));
  if ($('f1Ch')) $('f1Ch').onclick = () => chalSend({ code, name: b.name });
}
$('frAdd').onclick = () => friendsSheet();
$('frMine').onclick = () => friendsSheet('', 'who');

/* ---------- leaderboard ---------- */
/* what friends can race on. week: has a This week board too */
const RACES = [{ id: 'time', name: '⏱ Fastest', week: 1, fm: 1, all: 1 }, { id: 'surv', name: '🛡️ Survival', fm: 1, all: 1, one: 'round', many: 'rounds', none: 'Survival rounds' }, { id: 'runs', name: '🥤 Runs', week: 1, one: 'run', many: 'runs' }, { id: 'level', name: '⭐ XP', one: 'XP', many: 'XP' }, { id: 'trophies', name: '🎖 Trophies', week: 1, one: 'trophy', many: 'trophies' }, { id: 'bots', name: '🤖 Bots beaten', one: 'bot', many: 'bots', none: 'bots beaten' }];
let boardBy = 'time';
let boardF = null, boardRange = LS.get('stk_brange', 'week'), boardScope = LS.get('stk_bscope', 'all');
async function renderBoard() {
  const f = boardF || (BOARD_FORMATS.includes(S.fmt) ? S.fmt : '333');
  renderFormats($('bfmts'), f, id => { boardF = id; renderBoard(); });
  $('bfmts').querySelectorAll('.chip').forEach(b => { if (!BOARD_FORMATS.includes(b.dataset.f)) b.remove(); });
  $('brange').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === boardRange); b.onclick = () => { boardRange = b.dataset.v; LS.set('stk_brange', boardRange); renderBoard(); }; });
  $('bscope').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === boardScope); b.onclick = () => { boardScope = b.dataset.v; LS.set('stk_bscope', boardScope); renderBoard(); }; });
  const friends = boardScope === 'friends';
  $('frbar').hidden = !friends;
  const R = RACES.find(x => x.id === boardBy && (friends || x.all)) || RACES[0], timed = R.id === 'time', week = !!R.week && boardRange === 'week';
  $('bby').hidden = false; $('bfmts').hidden = !R.fm; $('brange').hidden = !R.week;
  $('bby').innerHTML = RACES.filter(x => friends || x.all).map(x => '<button class="chip' + (x === R ? ' on' : '') + '" data-by="' + x.id + '">' + x.name + '</button>').join('');
  $('bby').querySelectorAll('button').forEach(b => b.onclick = () => { boardBy = b.dataset.by; renderBoard(); }); showPicked($('bby'));
  showPicked($('bfmts'));
  const L = $('blist');
  if (friends && !activeP()) { L.innerHTML = '<div class="empty">Make a player, then add friends to race them here.</div>'; return; }
  if (!navigator.onLine) { L.innerHTML = '<div class="empty">You’re offline. The leaderboard shows when you’re back online. Your runs are saved and will be sent.</div>'; return; }
  L.innerHTML = '<div class="empty">Loading…</div>';
  try {
    const j = await api(timed ? 'board?f=' + f + '&range=' + boardRange + (friends ? '&scope=friends' : '') : 'board?by=' + R.id + (R.fm ? '&f=' + f + (friends ? '&scope=friends' : '') : '&range=' + boardRange));
    if ((boardF && boardF !== f) || !$('bby').querySelector('.on[data-by="' + R.id + '"]') || (boardScope === 'friends') !== friends) return;
    const row = r => '<' + (r.code && !r.me ? 'button' : 'div') + ' class="brow' + (r.me ? ' me' : '') + '"' + (r.code && !r.me ? ' data-one="' + esc(r.code) + '"' : '') + '><div class="rk' + (r.rank <= 3 ? ' g' + r.rank : '') + '">' + (r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank) + '</div>' + avatarHtml(r.avatar, 40) + '<div class="nm"><b>' + esc(r.name) + '</b><small>Level ' + r.level + '</small></div><div class="tm">' + (timed ? fmtMs(r.ms) : r.n.toLocaleString() + '<small> ' + (r.n === 1 ? R.one : R.many) + '</small>') + '</div></' + (r.code && !r.me ? 'button' : 'div') + '>';
    let h = j.rows.length ? j.rows.map(row).join('') : '<div class="empty">No ' + (timed ? esc(fmtById(f).name) + ' times' : R.none || R.many) + (week ? ' this week' : '') + ' yet' + (friends ? ' from you or your friends.' : '. Be the first!') + '</div>';
    if (j.mine && !j.rows.some(r => r.me)) { const p = activeP(); h += '<div class="bnote">…</div>' + row({ rank: j.mine.rank, me: true, name: p ? p.name : 'You', avatar: p ? p.avatar : defaultLook(), level: p && meCache(p.id) ? meCache(p.id).level : 1, ms: j.mine.ms, n: j.mine.n }); }
    h += '<div class="bnote">' + (timed ? (week ? 'Best time this week. A new week starts Monday.' : 'Best time ever.') : week ? 'Since Monday. A new week starts every Monday.' : 'All time.') + (friends ? ' You and ' + (j.players - 1) + ' friend' + (j.players === 2 ? '' : 's') + '.' + (j.rows.some(r => r.code && !r.me) ? ' Tap a friend to compare.' : '') : !week ? ' ' + j.players + ' stacker' + (j.players === 1 ? '' : 's') + ' on this board.' : '') + (activeP() ? '' : '<br><b>Make a player to join the board.</b>') + (j.off ? '<br><b>' + esc(activeP().name) + ' is hidden from this board.</b> Change it under 👋 Friends, 🔒 Who sees me.' : '') + '</div>';
    L.innerHTML = h;
    L.querySelectorAll('[data-one]').forEach(b => b.onclick = () => friendOne(b.dataset.one));
  } catch (e) { L.innerHTML = '<div class="empty">Couldn’t load the leaderboard. Try again in a moment.</div>'; }
}

/* ---------- trophies ---------- */
async function renderTrophies() {
  const p = activeP(), el = $('trophies');
  if (!p) { el.innerHTML = '<h2>Trophies</h2><div class="card empty">Make a player to earn trophies, XP and levels, and to unlock new avatar colours and items.<div class="sheetbtns"><button class="btn main" id="trNew">+ New player</button></div></div>' + achList({}, {}); $('trNew').onclick = () => editPlayer(null); return; }
  const draw = me => {
    me = me || { level: 1, into: 0, need: 100, xp: 0, st: {}, ach: {} };
    const n = Object.keys(me.ach || {}).length;
    el.innerHTML = '<div class="card"><div class="hero">' + avatarHtml(p.avatar, 84) + '<div style="flex:1;min-width:0"><h2>' + esc(p.name) + '</h2><div class="muted" style="font-weight:800">Level ' + me.level + ' · ' + levelName(me.level) + '</div>' +
      '<div class="xpbar"><i style="width:' + Math.round(100 * me.into / me.need) + '%"></i></div><div class="muted" style="font-size:12px">' + me.into + ' / ' + me.need + ' XP to level ' + (me.level + 1) + '</div></div></div>' +
      '<div class="stats" style="margin-top:12px"><div class="stat"><b>' + (me.st.streak || 0) + '🔥</b><span>Day streak</span></div><div class="stat"><b>' + (me.st.runs || 0) + '</b><span>Runs</span></div><div class="stat"><b>' + n + '/' + ACH.length + '</b><span>Trophies</span></div></div><button class="btn" id="trBots" style="width:100%;margin-top:10px">🤖 Bots beaten: ' + botsBeaten(me.st || {}) + ' of ' + BOTS.length + '</button><button class="btn" id="trGear" style="width:100%;margin-top:10px">🎨 My cups, table and dance</button><button class="btn" id="trStore" style="width:100%;margin-top:10px">🛍️ Store · ' + (me.gold || 0).toLocaleString() + ' ' + COIN + '</button></div>' + shelfCard(me.st || {}) +
      achList(me.ach || {}, me.st || {});
    $('trBots').onclick = botSheet; $('trGear').onclick = gearSheet; $('trStore').onclick = () => storeSheet();
  };
  draw(meCache(p.id));
  if (navigator.onLine) { try { const j = await api('me'); setMe(j.player); if ($('scr-trophies').classList.contains('on') && activeP() === p) draw(j.player); } catch (e) {} }
}
function achList(ach, st) {
  const got = ACH.filter(a => ach[a.id]).sort((a, b) => ach[b.id] - ach[a.id]), left = ACH.filter(a => !ach[a.id]);
  const unl = id => { const u = UNLOCKS.filter(x => x.ach === id); return u.length ? '<br>🎁 Unlocks ' + u.map(x => x.key === 'hairColor' ? HAIRC[x.value][0].toLowerCase() + ' hair' : (x.key === 'glasses' ? GLASS_STYLES : x.key === 'acc' ? ACC_STYLES : TOP_STYLES).find(o => o[0] === x.value)[1].toLowerCase()).join(', ') : ''; };
  const opp = id => BOTS.filter(b => b.ach === id).map(b => '<br>🤖 Unlocks ' + esc(b.name)).join('');
  return '<h3>Earned</h3><div class="card">' + (got.length ? got.map(a => '<div class="ach"><div class="ai">' + a.icon + '</div><div class="at"><b>' + esc(a.name) + '</b><small>' + esc(a.desc) + ' · ' + new Date(ach[a.id]).toLocaleDateString() + unl(a.id) + opp(a.id) + '</small></div><div class="px">+' + a.xp + ' XP<br>+' + achGold(a) + ' ' + COIN + '</div></div>').join('') : '<div class="empty">None yet. Finish a run to earn your first!</div>') + '</div>' +
    '<h3>Still to earn</h3><div class="card">' + left.map(a => { const pr = a.prog(st || {}); return '<div class="ach lock"><div class="ai">' + a.icon + '</div><div class="at"><b>🔒 ' + esc(a.name) + '</b><small>' + esc(a.desc) + unl(a.id) + opp(a.id) + '</small>' + (pr[1] > 1 ? '<div class="prog"><i style="width:' + Math.round(100 * pr[0] / pr[1]) + '%"></i></div><small>' + pr[0] + ' / ' + pr[1] + '</small>' : '') + '</div><div class="px">+' + a.xp + ' XP<br>+' + achGold(a) + ' ' + COIN + '</div></div>'; }).join('') + '</div>';
}

/* ---------- boot ---------- */
const firstTime = needsWelcome();   // decided before anything below is saved
(async () => {
  const m = /#p=([a-f0-9]{32}\.[a-f0-9]{32,64})/i.exec(location.hash);
  if (m) { history.replaceState(null, '', '/'); await importKey(m[1]); }
  const fm = /#f=([A-Za-z0-9]{6})/.exec(location.hash);
  if (fm) { history.replaceState(null, '', '/'); LS.set('stk_pending_friend', fm[1].toUpperCase()); }
  const pend = () => { const c = LS.get('stk_pending_friend', ''); if (c) { if (activeP()) friendsSheet(c); else toast('Make a player first, then you can add your friend'); } };
  if (firstTime) showWelcome(pend); else pend();
})();
{ const M = mode(), r = M && mine().filter(x => M.g ? x.g && x.g.id === M.g.id : x.ch && x.ch === M.id).pop(); if (r) settleRun(r); }   // closed on a finished run: count it
setState('idle'); renderTimerInfo(); renderWho(); wake(); syncSoon(1500); setTimeout(checkAsks, 1200);
window.__STK = { T, S, down, padsChanged, start, stop, reset, fmtMs, ao5, bestOf, total, getTimes: () => TIMES, getPlayers: () => PLAYERS, active: () => ACTIVE, reportInfo, reportUrl, reportSheet, go, FORMATS, sync, importKey, friendsSheet, friendOne, checkAsks, addFriend, editPlayer, playersSheet, movePlayer, renderBoard, renderTrophies, showWelcome, playSheet, storeSheet, itemSheet, deleteTime, dailyNow, dels: () => DELS, welcomeOn: () => welcomeOn, ST, SD, LAND, WORLD, storyOpen, storyClose, stMenu, stWorld, stFight, stWin, stLand, stShop, stVs, stTalk };
