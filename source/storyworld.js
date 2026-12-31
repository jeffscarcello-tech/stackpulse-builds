/* ---------- StackPulse storyline: Sippy Meadow ----------
   LAND is where everything is (units are close to phone points). WORLD walks the player around in it on a canvas and says what is close by.
   Ids of monsters, chests, trials and coins are kept in saves: never move an id to something else. */
const LAND = (() => {
  const W = 1200, H = 1800, RIVER = { y0: 468, y1: 530, x0: 604, x1: 676 }, POND = { x: 880, y: 1080, rx: 128, ry: 74 };
  const PATH = [[600, 1800], [600, 1640], [600, 1420], [560, 1300], [380, 1210], [310, 1090], [350, 960], [540, 880], [740, 810], [800, 700], [720, 600], [640, 540], [640, 450], [620, 360], [600, 280], [600, 190]];
  const things = [
    { k: 'npc', id: 'sam', bot: 1, name: 'Sleepy Sam', x: 440, y: 1560 },
    { k: 'npc', id: 'cleo', bot: 3, name: 'Casual Cleo', x: 868, y: 1500 },
    { k: 'npc', id: 'quinn', bot: 4, name: 'Quick Quinn', x: 706, y: 1330 },
    { k: 'fountain', id: 'fountain', name: 'Fountain', x: 724, y: 1610 },
    { k: 'chest', id: 'c1', x: 170, y: 1380, gold: 15, bag: { juice: 1 } },
    { k: 'chest', id: 'c2', x: 1050, y: 1300, gear: 'cape' },
    { k: 'chest', id: 'c3', x: 160, y: 330, gear: 'sunny' },
    { k: 'chest', id: 'c4', x: 1050, y: 320, gear: 'swift' },
    { k: 'chest', id: 'c5', x: 420, y: 690, gold: 30, bag: { syrup: 1 } },
    { k: 'trial', id: 't1', f: '363', x: 170, y: 960 },
    { k: 'trial', id: 't2', f: '1101', x: 1040, y: 800 },
    { k: 'boss', id: 'jaw', x: 640, y: 512 },
    { k: 'boss', id: 'wes', x: 600, y: 205 }
  ];
  const mons = [['m1', 'slosh', 420, 1330], ['m2', 'slosh', 210, 1180], ['m3', 'slosh', 760, 1210], ['m4', 'slosh', 470, 1040], ['m5', 'slosh', 1060, 1450], ['m6', 'wobblet', 640, 740], ['m7', 'wobblet', 960, 690], ['m8', 'wobblet', 250, 790], ['m9', 'wobblet', 330, 370], ['m10', 'wobblet', 900, 380]].map(a => ({ id: a[0], t: a[1], x: a[2], y: a[3] }));
  const coins = [[600, 1520], [600, 1470], [500, 1262], [450, 1236], [312, 1040], [330, 1000], [610, 855], [660, 838], [786, 660], [752, 624], [640, 420], [634, 390], [300, 1450], [980, 960], [1010, 940], [230, 640], [840, 230], [370, 220]].map((c, i) => ({ id: 'k' + i, x: c[0], y: c[1] }));
  const houses = [{ x: 330, y: 1510, s: 1, c: '#ff3d84' }, { x: 890, y: 1450, s: 1, c: '#ff8a2b' }, { x: 960, y: 1640, s: .85, c: '#2f7bff' }, { x: 240, y: 1660, s: .85, c: '#8c4dff' }];
  const segDist = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
  const pathDist = (x, y) => Math.min(...PATH.slice(1).map((q, i) => segDist(x, y, PATH[i], q)));
  const wet = (x, y, r) => (y > RIVER.y0 - r && y < RIVER.y1 + r && (x < RIVER.x0 + r || x > RIVER.x1 - r)) || Math.hypot((x - POND.x) / (POND.rx + r), (y - POND.y) / (POND.ry + r)) < 1;
  /* trees, rocks, flowers: the same every time */
  let seed = 41; const rn = () => (seed = seed * 16807 % 2147483647) / 2147483647, trees = [], rocks = [];
  const free = (x, y, d) => pathDist(x, y) > d && !wet(x, y, 34) && [...things, ...mons, ...coins].every(t => Math.hypot(t.x - x, t.y - y) > 66) && houses.every(h => Math.hypot(h.x - x, h.y - 40 - y) > 105) && [...trees, ...rocks].every(t => Math.hypot(t.x - x, t.y - y) > 62);
  for (let i = 0; i < 24; i++) for (const x of [26 + rn() * 26, W - 26 - rn() * 26]) { const y = 60 + i * 74 + rn() * 20; if (free(x, y, 60)) trees.push({ x, y, s: .95 + rn() * .3, v: rn() > .5 ? 1 : 0 }); }
  for (let i = 0; i < 15; i++) { const x = 100 + i * 72 + rn() * 20; for (const y of [70 + rn() * 20, H - 14 - rn() * 12]) if (free(x, y, 70)) trees.push({ x, y, s: .95 + rn() * .3, v: rn() > .5 ? 1 : 0 }); }
  for (let i = 0; i < 400 && trees.length < 74; i++) { const x = 90 + rn() * (W - 180), y = 120 + rn() * (H - 200); if (free(x, y, 72)) trees.push({ x, y, s: .8 + rn() * .4, v: rn() > .5 ? 1 : 0 }); }
  for (let i = 0; i < 200 && rocks.length < 12; i++) { const x = 90 + rn() * (W - 180), y = 120 + rn() * (H - 200); if (free(x, y, 60)) rocks.push({ x, y, s: .7 + rn() * .4 }); }
  /* where feet can't go: { x, y, r } */
  const solid = [...trees.map(t => ({ x: t.x, y: t.y - 4, r: 13 * t.s })), ...rocks.map(t => ({ x: t.x, y: t.y - 6, r: 19 * t.s })), ...houses.flatMap(h => [-36, 0, 36].map(d => ({ x: h.x + d * h.s, y: h.y - 22 * h.s, r: 26 * h.s }))),
    ...things.filter(t => t.k !== 'boss').map(t => ({ x: t.x, y: t.y - (t.k === 'fountain' ? 12 : 4), r: { npc: 14, fountain: 46, chest: 20, trial: 26 }[t.k] }))];
  const blocked = (x, y, s) => x < 34 || x > W - 34 || y < 96 || y > H - 24 || wet(x, y, 7) || solid.some(o => Math.hypot(o.x - x, o.y - y) < o.r + 9) || (!s.won.jaw && Math.hypot(x - 640, y - 505) < 44) || Math.hypot(x - 600, y - 200) < 30;
  function ground() {
    const p = SA.p, ST = SA.ST; let s = '<rect width="' + W + '" height="' + H + '" fill="#6fd45c"/>'; seed = 5;
    for (let i = 0; i < 130; i++) s += '<ellipse cx="' + (rn() * W | 0) + '" cy="' + (rn() * H | 0) + '" rx="' + (30 + rn() * 50 | 0) + '" ry="' + (12 + rn() * 16 | 0) + '" fill="#7fe06a" opacity=".7"/>';
    for (let i = 0; i < 380; i++) { const x = rn() * W | 0, y = rn() * H | 0; if (pathDist(x, y) > 40) s += SA.tuft(x, y, '#46ab42'); }
    /* the village square and Wes's ring */
    const line = 'M' + PATH.map((q, i) => i && i < PATH.length - 1 ? [q, [(q[0] + PATH[i + 1][0]) / 2, (q[1] + PATH[i + 1][1]) / 2]] : [q]).map((q, i) => i === 0 ? q[0] : q.length > 1 ? 'Q' + q[0] + ' ' + q[1] : 'L' + q[0]).join(' ');
    const spots = [[600, 1560, 190, 78], [600, 205, 190, 92]], both = (w, c) => '<path d="' + line + '" stroke="' + c + '" stroke-width="' + w + '" fill="none" stroke-linecap="round"/>' + spots.map(a => '<ellipse cx="' + a[0] + '" cy="' + a[1] + '" rx="' + (a[2] + (w - 58) / 2) + '" ry="' + (a[3] + (w - 58) / 2) + '" fill="' + c + '"/>').join('') + '<path d="M600,1540 L440,1570 M700,1540 L870,1512" stroke="' + c + '" stroke-width="' + w * .8 + '" stroke-linecap="round"/>';
    s += both(66, '#b98645') + both(58, '#f0cf8e');
    s += '<ellipse cx="600" cy="205" rx="150" ry="70" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="26 16" opacity=".8"/>';
    /* water */
    const wave = (x, y) => '<path d="M' + x + ',' + y + ' q8,-6 16,0 q8,6 16,0" stroke="#fff" stroke-opacity=".6" stroke-width="3" fill="none" stroke-linecap="round"/>';
    s += p('M-10,' + RIVER.y0 + ' C200,' + (RIVER.y0 - 14) + ' 420,' + (RIVER.y0 + 10) + ' 620,' + RIVER.y0 + ' S1000,' + (RIVER.y0 - 12) + ' ' + (W + 10) + ',' + RIVER.y0 + ' V' + RIVER.y1 + ' C1000,' + (RIVER.y1 + 14) + ' 800,' + (RIVER.y1 - 8) + ' 620,' + RIVER.y1 + ' S200,' + (RIVER.y1 + 14) + ' -10,' + RIVER.y1 + ' Z', '#3aa7f0', ST(3));
    for (let i = 0; i < 24; i++) { const x = 20 + i * 49 + rn() * 14 | 0; if (x < 560 || x > 690) s += wave(x, RIVER.y0 + 18 + rn() * 28 | 0); }
    s += '<ellipse cx="' + POND.x + '" cy="' + POND.y + '" rx="' + POND.rx + '" ry="' + POND.ry + '" fill="#3aa7f0" ' + ST(3) + '/>' + wave(820, 1060) + wave(900, 1100) + wave(890, 1046) + wave(800, 1094) + p('M930,1080 m-16,0 a16,9 0 1 0 32,0 a16,9 0 1 0 -32,0 l16,-3 Z', '#46ab42', ST(2)) + SA.flower(940, 1074, '#ff6fb1');
    /* the bridge */
    s += p('M598,456 H682 V542 H598 Z', '#a4681c', ST(3)) + [0, 1, 2, 3, 4, 5].map(i => '<path d="M598,' + (470 + i * 13) + ' H682" stroke="#6b3a12" stroke-width="2.4"/>').join('') + [598, 682].map(x => '<path d="M' + x + ',448 V550" stroke="' + INK + '" stroke-width="11" stroke-linecap="round"/><path d="M' + x + ',448 V550" stroke="#c2702a" stroke-width="6" stroke-linecap="round"/>').join('');
    for (let i = 0; i < 90; i++) { const x = 40 + rn() * (W - 80) | 0, y = 60 + rn() * (H - 100) | 0; if (pathDist(x, y) > 44 && !wet(x, y, 14)) s += SA.flower(x, y, ['#ff6fb1', '#fff', '#ffd23f', '#c79bff'][i % 4]); }
    return s;
  }
  return { W, H, PATH, things, mons, coins, houses, trees, rocks, solid, blocked, wet, pathDist, ground };
})();

const WORLD = (() => {
  let cv, cx, s, cb, raf = 0, last = 0, on = false, held = false, Z = 1, D = 1, vw = 0, vh = 0, spr = {}, mons = [], hero = { x: 600, y: 1690, vx: 0, vy: 0, face: 1, back: false, walk: 0 }, goal = null, stick = null, keys = new Set(), safe = 0, near = null, t0 = 0, lookKey = '', bits = [], camX = 0, camY = 0, gen = 0;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
  /* a drawing (SVG inside a box x, y, w, h) made into a picture once */
  function sprite(name, box, svg) {
    const [x, y, w, h] = box, k = Math.min(3, Z * D * (name === 'ground' ? .75 : 1)), g = gen, img = new Image(); spr[name] = { x, y, w, h, c: null };
    img.onload = () => { if (g !== gen) return; const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); spr[name].c = c; };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + Math.round(w * k) + '" height="' + Math.round(h * k) + '" viewBox="' + box.join(' ') + '" font-family="system-ui,sans-serif">' + svg + '</svg>');
  }
  const put = (name, x, y, o) => {   // o: { sx, sy, rot, a }
    const p = spr[name]; if (!p || !p.c) return; o = o || {};
    if (o.a != null) cx.globalAlpha = o.a;
    if (o.sx || o.sy || o.rot) { cx.save(); cx.translate(x, y); if (o.rot) cx.rotate(o.rot); cx.scale(o.sx || 1, o.sy || 1); cx.drawImage(p.c, p.x, p.y, p.w, p.h); cx.restore(); }
    else cx.drawImage(p.c, x + p.x, y + p.y, p.w, p.h);
    if (o.a != null) cx.globalAlpha = 1;
  };
  const HERO_H = 92;
  function heroPics() {
    const cp = s.on.back === 'cape' ? '#ff3d84' : null, k = JSON.stringify([myLook(), cp]); if (k === lookKey && spr.front) return; lookKey = k;
    sprite('front', [-34, -100, 68, 106], SA.who(myLook(), HERO_H, 'front', cp)); sprite('back', [-34, -100, 68, 106], SA.who(myLook(), HERO_H, 'back', cp));
  }
  function pics() {
    gen++; spr = {}; lookKey = '';
    sprite('ground', [0, 0, LAND.W, LAND.H], LAND.ground());
    ['#2fae62', '#38c072'].forEach((c, i) => sprite('tree' + i, [-42, -90, 84, 100], SA.tree(0, 0, 1, c)));
    sprite('rock', [-28, -34, 56, 44], SA.rock(0, 0, 1));
    LAND.houses.forEach((h, i) => sprite('house' + i, [-66, -120, 132, 140], SA.house(0, 0, 1, h.c)));
    sprite('sign', [-42, -52, 84, 60], SA.sign(0, 0, 'SHOP'));
    sprite('fountain', [-68, -104, 136, 128], SA.fountain());
    sprite('chest', [-30, -46, 60, 58], SA.chest(0, 0, 1)); sprite('chestOpen', [-30, -50, 60, 62], SA.chest(0, 0, 1, true));
    sprite('coin', [-10, -10, 20, 20], SA.coin(0, 0, 8));
    sprite('trial', [-42, -66, 84, 72], SA.pyramid(0, 0, 3, 24, 20, ['#ff3d84', '#ffd23f', '#2f7bff']));
    sprite('deco', [-34, -56, 68, 62], SA.pyramid(0, 0, 2, 30, 26, ['#e5242f', '#fff']));
    sprite('slosh', [-60, -112, 120, 132], SA.M.slosh()); sprite('wobblet', [-46, -96, 92, 112], SA.M.wobblet()); sprite('jaw', [-62, -166, 124, 184], SA.M.jaw());
    sprite('bubQ', [-20, -36, 40, 40], SA.bubble(0, 0, '?')); sprite('bubE', [-20, -36, 40, 40], SA.bubble(0, 0, '!', '#ffd23f')); sprite('bubD', [-20, -36, 40, 40], SA.bubble(0, 0, '…'));
    for (const t of LAND.things) if (t.k === 'npc') sprite(t.id, [-34, -100, 68, 106], SA.who(botById(t.bot).look, HERO_H));
    sprite('wes', [-48, -128, 96, 136], SA.who(botById(2).look, 118));
    heroPics();
  }
  function size() {
    if (!cv) return; const r = cv.getBoundingClientRect(); if (!r.width) return;
    vw = r.width; vh = r.height; const d = Math.min(3, devicePixelRatio || 1), z = Math.max(Math.min(1.8, Math.max(.9, Math.min(vw, vh) / 420)), vw / LAND.W, vh / LAND.H), redo = Math.abs(z * d / (Z * D) - 1) > .12 || !spr.ground;
    Z = z; D = d; cv.width = Math.round(vw * D); cv.height = Math.round(vh * D); if (redo) pics();
  }
  const alive = () => { mons = LAND.mons.filter(m => !s.down.includes(m.id)).map(m => ({ id: m.id, t: m.t, hx: m.x, hy: m.y, x: m.x, y: m.y, tx: m.x, ty: m.y, wait: Math.random() * 2, ph: Math.random() * 6, face: 1 })); };
  function step(o, dx, dy) {   // slide along whatever is in the way
    let moved = false;
    if (!LAND.blocked(o.x + dx, o.y + dy, s)) { o.x += dx; o.y += dy; return true; }
    if (dx && !LAND.blocked(o.x + dx, o.y, s)) { o.x += dx; moved = true; }
    if (dy && !LAND.blocked(o.x, o.y + dy, s)) { o.y += dy; moved = true; }
    if (!moved) { const d = Math.hypot(dx, dy); for (const a of [.8, -.8, 1.4, -1.4]) { const c = Math.cos(a), n = Math.sin(a), x = dx * c - dy * n, y = dx * n + dy * c; if (d && !LAND.blocked(o.x + x, o.y + y, s)) { o.x += x * .7; o.y += y * .7; return true; } } }
    return moved;
  }
  function closest() {
    let best = null, bd = 1e9;
    for (const t of LAND.things) {
      if ((t.k === 'chest' && s.open.includes(t.id)) || (t.k === 'trial' && s.tr.includes(t.id)) || (t.id === 'jaw' && s.won.jaw)) continue;
      const d = Math.hypot(t.x - hero.x, t.y - hero.y) - ({ fountain: 40, boss: 26 }[t.k] || 0); if (d < 58 && d < bd) { bd = d; best = t; }
    }
    return best;
  }
  function update(dt, now) {
    let vx = 0, vy = 0;
    if (stick) { const d = Math.hypot(stick.dx, stick.dy), m = Math.min(1, d / 40); if (d > 7) { vx = stick.dx / d * m; vy = stick.dy / d * m; goal = null; } }
    const K = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0), kx = K('arrowright', 'd') - K('arrowleft', 'a'), ky = K('arrowdown', 's') - K('arrowup', 'w');
    if (kx || ky) { const d = Math.hypot(kx, ky); vx = kx / d; vy = ky / d; goal = null; }
    if (goal) { const dx = goal.x - hero.x, dy = goal.y - hero.y, d = Math.hypot(dx, dy); if (d < 8) goal = null; else { vx = dx / d; vy = dy / d; } }
    const sp = 176 * dt, was = [hero.x, hero.y]; hero.move = !!(vx || vy);
    if (hero.move) {
      if (!step(hero, vx * sp, vy * sp)) goal = null; if (goal && Math.hypot(hero.x - was[0], hero.y - was[1]) < sp * .25) { goal.stuck = (goal.stuck || 0) + dt; if (goal.stuck > .5) goal = null; }
      hero.walk += dt * 9; if (Math.abs(vx) > .2) hero.face = vx < 0 ? -1 : 1; hero.back = vy < -.45 && Math.abs(vy) > Math.abs(vx); s.x = Math.round(hero.x); s.y = Math.round(hero.y);
    }
    for (const c of LAND.coins) if (!s.coins.includes(c.id) && Math.hypot(c.x - hero.x, c.y - hero.y) < 30) { s.coins.push(c.id); bits.push({ x: c.x, y: c.y - 20, t: now, txt: '+2' }); cb.coin(c); }
    for (const m of mons) {
      const d = Math.hypot(hero.x - m.x, hero.y - m.y), home = Math.hypot(m.x - m.hx, m.y - m.hy), chase = now > safe && d < 120 && home < 170; m.angry = chase;
      if (chase) { step(m, (hero.x - m.x) / d * 62 * dt, (hero.y - m.y) / d * 62 * dt); m.face = hero.x < m.x ? -1 : 1; }
      else if ((m.wait -= dt) < 0) { const dx = m.tx - m.x, dy = m.ty - m.y, k = Math.hypot(dx, dy); if (k < 5 || !step(m, dx / k * 30 * dt, dy / k * 30 * dt)) { m.wait = 1 + Math.random() * 2; m.tx = m.hx + (Math.random() - .5) * 90; m.ty = m.hy + (Math.random() - .5) * 70; } else m.face = dx < 0 ? -1 : 1; }
      if (now > safe && d < 36) { cb.meet(m); return; }
    }
    const n = closest(); if (n !== near) { near = n; cb.near(n); }
  }
  function draw(now) {
    const w = vw / Z, h = vh / Z, el = now / 1000;
    camX = LAND.W <= w ? (LAND.W - w) / 2 : Math.max(0, Math.min(LAND.W - w, hero.x - w / 2)); camY = LAND.H <= h ? (LAND.H - h) / 2 : Math.max(0, Math.min(LAND.H - h, hero.y - h * .52));
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#6fd45c'; cx.fillRect(0, 0, cv.width, cv.height);
    cx.setTransform(Z * D, 0, 0, Z * D, -camX * Z * D, -camY * Z * D);
    put('ground', 0, 0);
    const see = (x, y) => x > camX - 80 && x < camX + w + 80 && y > camY - 20 && y < camY + h + 170, list = [], add = (y, f) => list.push([y, f]), bob = (p, a) => reduced ? 0 : Math.sin(el * 3 + p) * a;
    for (const c of LAND.coins) if (!s.coins.includes(c.id) && see(c.x, c.y)) put('coin', c.x, c.y - 8 + bob(c.x, 2.5));
    for (const t of LAND.trees) if (see(t.x, t.y)) add(t.y, () => put('tree' + t.v, t.x, t.y, { sx: t.s, sy: t.s }));
    for (const t of LAND.rocks) if (see(t.x, t.y)) add(t.y, () => put('rock', t.x, t.y, { sx: t.s, sy: t.s }));
    LAND.houses.forEach((t, i) => { if (see(t.x, t.y)) add(t.y, () => put('house' + i, t.x, t.y, { sx: t.s, sy: t.s })); });
    add(1472, () => put('sign', 972, 1474));
    for (const q of [[440, 180], [760, 180], [470, 270], [730, 270]]) if (see(q[0], q[1])) add(q[1], () => put('deco', q[0], q[1]));
    for (const t of LAND.things) {
      if (!see(t.x, t.y)) continue;
      if (t.k === 'npc') add(t.y, () => { put(t.id, t.x, t.y, { sy: 1 + bob(t.x, .012) }); const b = cb.bubble(t); if (b) put(b, t.x, t.y - 96 + bob(1, 2.5)); });
      else if (t.k === 'fountain') add(t.y, () => put('fountain', t.x, t.y));
      else if (t.k === 'chest') add(t.y, () => put(s.open.includes(t.id) ? 'chestOpen' : 'chest', t.x, t.y));
      else if (t.k === 'trial') add(t.y, () => { put('trial', t.x, t.y); if (!s.tr.includes(t.id)) put('bubQ', t.x, t.y - 64 + bob(t.x, 2.5)); });
      else if (t.id === 'jaw') { if (!s.won.jaw) add(t.y, () => { put('jaw', t.x, t.y + 14, { sx: .82, sy: .82 * (1 + bob(0, .02)) }); put('bubE', t.x, t.y - 118 + bob(2, 2.5)); }); }
      else add(t.y, () => { put('wes', t.x, t.y, { sy: 1 + bob(1, .012) }); if (!s.won.wes) put('bubE', t.x, t.y - 122 + bob(2, 2.5)); });
    }
    for (const m of mons) if (see(m.x, m.y)) add(m.y, () => { const k = m.t === 'slosh' ? .62 : .66, q = reduced ? 0 : Math.sin(el * (m.t === 'slosh' ? 4 : 6) + m.ph); put(m.t, m.x, m.y, { sx: k * (1 + (m.t === 'slosh' ? q * .05 : 0)), sy: k * (1 - (m.t === 'slosh' ? q * .06 : 0)), rot: m.t === 'wobblet' ? q * .09 : 0 }); if (m.angry) put('bubE', m.x, m.y - (m.t === 'slosh' ? 66 : 62)); });
    add(hero.y, () => { const q = hero.move && !reduced ? hero.walk : 0, blink = now < safe && now / 120 % 2 < 1; put(hero.back ? 'back' : 'front', hero.x, hero.y - Math.abs(Math.sin(q)) * 5, { sx: hero.face, sy: 1, rot: Math.sin(q) * .07, a: blink ? .55 : 1 }); });
    list.sort((a, b) => a[0] - b[0]).forEach(a => a[1]());
    /* which way to the next goal */
    const g = cb.goal(); if (g) { const dx = g.x - hero.x, dy = g.y - hero.y, d = Math.hypot(dx, dy); if (d > 130) { const a = Math.atan2(dy, dx), r = 62 + bob(0, 4); cx.save(); cx.translate(hero.x + Math.cos(a) * r, hero.y - 40 + Math.sin(a) * r); cx.rotate(a); cx.beginPath(); cx.moveTo(15, 0); cx.lineTo(-8, -11); cx.lineTo(-3, 0); cx.lineTo(-8, 11); cx.closePath(); cx.fillStyle = '#ffd23f'; cx.strokeStyle = INK; cx.lineWidth = 3; cx.lineJoin = 'round'; cx.stroke(); cx.fill(); cx.restore(); } }
    if (goal) { cx.beginPath(); cx.ellipse(goal.x, goal.y, 13, 6, 0, 0, 7); cx.strokeStyle = '#fff'; cx.lineWidth = 3; cx.stroke(); }
    bits = bits.filter(b => now - b.t < 900); for (const b of bits) { const k = (now - b.t) / 900; cx.globalAlpha = 1 - k * k; cx.font = '900 17px system-ui,sans-serif'; cx.textAlign = 'center'; cx.lineWidth = 5; cx.strokeStyle = INK; cx.fillStyle = '#ffd23f'; cx.strokeText(b.txt, b.x, b.y - k * 26); cx.fillText(b.txt, b.x, b.y - k * 26); cx.globalAlpha = 1; }
  }
  function frame(now) { if (!on) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!held) update(dt, now); if (on) { draw(now); raf = requestAnimationFrame(frame); } }
  /* one finger: drag to walk (the stick follows the finger), tap to walk there */
  const base = () => $('stJoy');
  function joy(x, y, dx, dy) { const j = base(), k = j && j.firstChild; if (!j) return; if (x == null) { j.style.cssText = ''; k.style.transform = ''; j.classList.remove('live'); return; } j.classList.add('live'); const r = cv.getBoundingClientRect(); j.style.left = x - r.left - 58 + 'px'; j.style.top = y - r.top - 58 + 'px'; j.style.bottom = 'auto'; const d = Math.hypot(dx, dy), m = d > 40 ? 40 / d : 1; k.style.transform = 'translate(' + dx * m + 'px,' + dy * m + 'px)'; }
  function bind() {
    cv.onpointerdown = e => { e.preventDefault(); if (stick || held) return; try { cv.setPointerCapture(e.pointerId); } catch (x) {} stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now() }; };
    cv.onpointermove = e => { if (!stick || e.pointerId !== stick.id) return; stick.dx = e.clientX - stick.x; stick.dy = e.clientY - stick.y; const d = Math.hypot(stick.dx, stick.dy); if (d > 7) stick.drag = true; if (d > 64) { stick.x = e.clientX - stick.dx / d * 64; stick.y = e.clientY - stick.dy / d * 64; } if (stick.drag) joy(stick.x, stick.y, stick.dx, stick.dy); };
    cv.onpointerup = cv.onpointercancel = e => {
      if (!stick || e.pointerId !== stick.id) return; const tap = e.type === 'pointerup' && !stick.drag && performance.now() - stick.t < 400, r = cv.getBoundingClientRect(); stick = null; joy();
      if (tap) goal = { x: (e.clientX - r.left) / Z + camX, y: (e.clientY - r.top) / Z + camY };
    };
    cv.oncontextmenu = e => e.preventDefault(); cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  }
  addEventListener('resize', () => { if (on) size(); });
  return {
    /* show the land in this canvas and start walking; callbacks: coin, meet(monster), near(thing), bubble(npc), goal() */
    start(canvas, save, calls, grace) {
      cv = canvas; cx = cv.getContext('2d'); s = save; cb = calls; bind(); size(); heroPics(); alive(); near = undefined; bits = []; goal = null; stick = null; keys.clear();
      hero.x = s.x; hero.y = s.y; hero.move = false;
      if (LAND.blocked(hero.x, hero.y, s)) { let ok = false; for (let r = 8; r < 200 && !ok; r += 8) for (let a = 0; a < 6.3 && !ok; a += .4) { const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r; if (!LAND.blocked(x, y, s)) { hero.x = x; hero.y = y; ok = true; } } if (!ok) { hero.x = 600; hero.y = 1690; } }
      safe = performance.now() + (grace || 1500); on = true; held = false; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    },
    stop() { on = false; cancelAnimationFrame(raf); stick = null; keys.clear(); goal = null; },
    /* hold: someone is talking (still drawn). pause: the app is out of sight */
    hold() { held = true; keys.clear(); stick = null; goal = null; hero.move = false; joy(); }, free() { held = false; safe = Math.max(safe, performance.now() + 1500); },
    pause() { on = false; cancelAnimationFrame(raf); keys.clear(); stick = null; joy(); },
    resume() { if (on || !cv) return; on = true; size(); last = performance.now(); raf = requestAnimationFrame(frame); },
    respawn() { alive(); }, key(k, dn) { if (dn && !held) keys.add(k); else keys.delete(k); }, near: () => near, running: () => on && !held,
    test: { hero: () => hero, mons: () => mons, move(x, y) { hero.x = x; hero.y = y; s.x = x; s.y = y; }, ready: () => Object.values(spr).every(p => p.c), scale: () => [Z, D, camX, camY] }
  };
})();
