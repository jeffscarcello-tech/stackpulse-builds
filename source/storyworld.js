/* ---------- StackPulse storyline: the lands, and walking in them ----------
   BUILT has every land that can be played. LAND is the one the player is in (landGo changes it); units are close to phone points.
   WORLD walks the player around in LAND on a canvas and says what is close by.
   Ids of monsters, chests, trials, cups and coins are kept in saves and are shared by all lands: never move an id to something else, and never use one twice.
   To add a land: a { ... } for makeLand below, its place in SD.LANDS, its quests, talk and shop in story.js, and its arena in SKY. */
/* d: id, W, H, PATH (the road), things, mons, coins, houses, wall { y0, y1, x0, x1 } (nobody gets past it, except between x0 and x1 where the guard sits), wet(x, y, r), start, wake (after losing), square (kept free of trees), gateR (how much space gates get), from { land: where you come in }, side (the road to the next gate),
     bg, plat (colours), sprites(sprite), sign, deco, pyrs (big pyramids), slow(x, y) (quicksand), ice(x, y, r) (slippery), snow (it snows, harder until the beacons are lit), house (how a house is drawn), ground(tools) */
function makeLand(d) {
  const { W, H, PATH, things, mons, coins, houses, wet } = d, pyrs = d.pyrs || [], guard = things.find(t => t.k === 'boss' && t.guard), boss = things.find(t => t.k === 'boss' && !t.guard);
  const segDist = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
  const lineDist = (P, x, y) => Math.min(...P.slice(1).map((q, i) => segDist(x, y, P[i], q))), pathDist = (x, y) => lineDist(PATH, x, y);
  /* trees, rocks: the same every time. Gates came later, so they clear their own space instead of moving everything */
  let seed = d.seed; const rn = () => (seed = seed * 16807 % 2147483647) / 2147483647; let trees = [], rocks = []; const old = things.filter(t => t.k !== 'gate');
  const free = (x, y, far) => pathDist(x, y) > far && !wet(x, y, 34) && !(d.ice && d.ice(x, y, 26)) && [...old, ...mons, ...coins].every(t => Math.hypot(t.x - x, t.y - y) > 66) && houses.every(h => Math.hypot(h.x - x, h.y - 40 - y) > 105) && pyrs.every(h => Math.abs(h.x - x) > 124 * h.s || y < h.y - 190 * h.s || y > h.y + 40) && [...trees, ...rocks].every(t => Math.hypot(t.x - x, t.y - y) > 62);
  for (let i = 0; i < 24; i++) for (const x of [26 + rn() * 26, W - 26 - rn() * 26]) { const y = 60 + i * 74 + rn() * 20; if (free(x, y, 60)) trees.push({ x, y, s: .95 + rn() * .3, v: rn() > .5 ? 1 : 0 }); }
  for (let i = 0; i < 15; i++) { const x = 100 + i * 72 + rn() * 20; for (const y of [70 + rn() * 20, H - 14 - rn() * 12]) if (free(x, y, 70)) trees.push({ x, y, s: .95 + rn() * .3, v: rn() > .5 ? 1 : 0 }); }
  for (let i = 0; i < 400 && trees.length < d.trees; i++) { const x = 90 + rn() * (W - 180), y = 120 + rn() * (H - 200); if (free(x, y, 72)) trees.push({ x, y, s: .8 + rn() * .4, v: rn() > .5 ? 1 : 0 }); }
  for (let i = 0; i < 200 && rocks.length < 12; i++) { const x = 90 + rn() * (W - 180), y = 120 + rn() * (H - 200); if (free(x, y, 60)) rocks.push({ x, y, s: .7 + rn() * .4 }); }
  const clear = t => lineDist(d.side, t.x, t.y) > 48 && things.every(g => g.k !== 'gate' || Math.hypot(g.x - t.x, g.y - 20 - t.y) > (d.gateR || 78)) && !(d.square && Math.hypot((t.x - d.square[0]) / d.square[2], (t.y - d.square[1]) / d.square[3]) < 1); trees = trees.filter(clear); rocks = rocks.filter(clear);
  /* where feet can't go: { x, y, r } */
  const solid = [...trees.map(t => ({ x: t.x, y: t.y - 4, r: 13 * t.s })), ...rocks.map(t => ({ x: t.x, y: t.y - 6, r: 19 * t.s })), ...houses.flatMap(h => [-36, 0, 36].map(k => ({ x: h.x + k * h.s, y: h.y - 22 * h.s, r: 26 * h.s }))), ...pyrs.flatMap(h => [-70, -35, 0, 35, 70].map(k => ({ x: h.x + k * h.s, y: h.y - 24 * h.s, r: 28 * h.s }))),
    ...(d.ruins || []).map(t => ({ x: t[0], y: t[1] - 6, r: 15 })), ...things.filter(t => t.k === 'gate').flatMap(t => [-38, 0, 38].map(k => ({ x: t.x + k, y: t.y - 6, r: 17 }))), ...things.filter(t => !['boss', 'gate', 'cup'].includes(t.k)).map(t => ({ x: t.x, y: t.y - (t.k === 'fountain' ? 12 : 4), r: { npc: 14, fountain: 46, chest: 20, trial: 26, beacon: 30 }[t.k] }))];
  const blocked = (x, y, s) => x < 34 || x > W - 34 || y < 96 || y > H - 24 || wet(x, y, 7) || solid.some(o => Math.hypot(o.x - x, o.y - y) < o.r + 9) || (!s.won[guard.id] && Math.hypot(x - guard.x, y - guard.y + 7) < 44) || Math.hypot(x - boss.x, y - boss.y + 5) < 30;
  /* the road: a line through PATH, round places and side roads, drawn once wide and once narrow */
  const curve = 'M' + PATH.map((q, i) => i && i < PATH.length - 1 ? [q, [(q[0] + PATH[i + 1][0]) / 2, (q[1] + PATH[i + 1][1]) / 2]] : [q]).map((q, i) => i === 0 ? q[0] : q.length > 1 ? 'Q' + q[0] + ' ' + q[1] : 'L' + q[0]).join(' ');
  const road = (spots, more, dark, light) => [[66, dark], [58, light]].map(([w, c]) => '<path d="' + curve + '" stroke="' + c + '" stroke-width="' + w + '" fill="none" stroke-linecap="round"/><path d="M' + d.side.map(q => q.join(',')).join(' L') + '" stroke="' + c + '" stroke-width="' + w * .8 + '" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' + spots.map(a => '<ellipse cx="' + a[0] + '" cy="' + a[1] + '" rx="' + (a[2] + (w - 58) / 2) + '" ry="' + (a[3] + (w - 58) / 2) + '" fill="' + c + '"/>').join('') + '<path d="' + more + '" stroke="' + c + '" stroke-width="' + w * .8 + '" stroke-linecap="round"/>').join('');
  const ground = () => { seed = d.seed2; return d.ground({ rn, road, pathDist, wave: (x, y) => '<path d="M' + x + ',' + y + ' q8,-6 16,0 q8,6 16,0" stroke="#fff" stroke-opacity=".6" stroke-width="3" fill="none" stroke-linecap="round"/>' }); };
  return Object.assign({}, d, { pyrs, guard, boss, trees, rocks, solid, blocked, pathDist, ground, ruins: d.ruins || [] });
}
const listMons = l => l.map(a => ({ id: a[0], t: a[1], x: a[2], y: a[3] })), listCoins = (k, l) => l.map((c, i) => ({ id: k + i, x: c[0], y: c[1] }));

const BUILT = {};
/* ---- 1: Sippy Meadow ---- */
BUILT.meadow = (() => {
  const W = 1200, H = 1800, RIVER = { y0: 468, y1: 530, x0: 604, x1: 676 }, POND = { x: 880, y: 1080, rx: 128, ry: 74 };
  const PATH = [[600, 1800], [600, 1640], [600, 1420], [560, 1300], [380, 1210], [310, 1090], [350, 960], [540, 880], [740, 810], [800, 700], [720, 600], [640, 540], [640, 450], [620, 360], [600, 280], [600, 190]];
  const things = [
    { k: 'npc', id: 'sam', bot: 1, name: 'Sleepy Sam', role: 'quest', x: 440, y: 1560 },
    { k: 'npc', id: 'cleo', bot: 3, name: 'Casual Cleo', role: 'shop', x: 868, y: 1500 },
    { k: 'npc', id: 'quinn', bot: 4, name: 'Quick Quinn', role: 'tips', x: 706, y: 1330 },
    { k: 'fountain', id: 'fountain', name: 'Fountain', x: 724, y: 1610 },
    { k: 'chest', id: 'c1', x: 170, y: 1380, gold: 15, bag: { juice: 1 } },
    { k: 'chest', id: 'c2', x: 1050, y: 1300, gear: 'cape' },
    { k: 'chest', id: 'c3', x: 160, y: 330, gear: 'sunny' },
    { k: 'chest', id: 'c4', x: 1050, y: 320, gear: 'swift' },
    { k: 'chest', id: 'c5', x: 420, y: 690, gold: 30, bag: { syrup: 1 } },
    { k: 'trial', id: 't1', f: '363', x: 170, y: 960 },
    { k: 'trial', id: 't2', f: '1101', x: 1040, y: 800 },
    { k: 'boss', id: 'jaw', guard: true, kick: 'Guard of the bridge', x: 640, y: 512 },
    { k: 'boss', id: 'wes', kick: 'Boss of Sippy Meadow', x: 600, y: 205 },
    { k: 'gate', id: 'gdunes', to: 'dunes', word: 'Dunes', x: 1128, y: 222 }
  ];
  const mons = listMons([['m1', 'slosh', 420, 1330], ['m2', 'slosh', 210, 1180], ['m3', 'slosh', 760, 1210], ['m4', 'slosh', 470, 1040], ['m5', 'slosh', 1060, 1450], ['m6', 'wobblet', 640, 740], ['m7', 'wobblet', 960, 690], ['m8', 'wobblet', 250, 790], ['m9', 'wobblet', 330, 370], ['m10', 'wobblet', 900, 380]]);
  const coins = listCoins('k', [[600, 1520], [600, 1470], [500, 1262], [450, 1236], [312, 1040], [330, 1000], [610, 855], [660, 838], [786, 660], [752, 624], [640, 420], [634, 390], [300, 1450], [980, 960], [1010, 940], [230, 640], [840, 230], [370, 220]]);
  const houses = [{ x: 330, y: 1510, s: 1, c: '#ff3d84' }, { x: 890, y: 1450, s: 1, c: '#ff8a2b' }, { x: 960, y: 1640, s: .85, c: '#2f7bff' }, { x: 240, y: 1660, s: .85, c: '#8c4dff' }];
  const wet = (x, y, r) => (y > RIVER.y0 - r && y < RIVER.y1 + r && (x < RIVER.x0 + r || x > RIVER.x1 - r)) || Math.hypot((x - POND.x) / (POND.rx + r), (y - POND.y) / (POND.ry + r)) < 1;
  const ground = ({ rn, road, pathDist, wave }) => {
    const p = SA.p, ST = SA.ST; let s = '<rect width="' + W + '" height="' + H + '" fill="#6fd45c"/>';
    for (let i = 0; i < 130; i++) s += '<ellipse cx="' + (rn() * W | 0) + '" cy="' + (rn() * H | 0) + '" rx="' + (30 + rn() * 50 | 0) + '" ry="' + (12 + rn() * 16 | 0) + '" fill="#7fe06a" opacity=".7"/>';
    for (let i = 0; i < 380; i++) { const x = rn() * W | 0, y = rn() * H | 0; if (pathDist(x, y) > 40) s += SA.tuft(x, y, '#46ab42'); }
    /* the village square and Wes's ring */
    s += road([[600, 1560, 190, 78], [600, 205, 190, 92]], 'M600,1540 L440,1570 M700,1540 L870,1512', '#b98645', '#f0cf8e');
    s += '<ellipse cx="600" cy="205" rx="150" ry="70" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="26 16" opacity=".8"/>';
    /* water */
    s += p('M-10,' + RIVER.y0 + ' C200,' + (RIVER.y0 - 14) + ' 420,' + (RIVER.y0 + 10) + ' 620,' + RIVER.y0 + ' S1000,' + (RIVER.y0 - 12) + ' ' + (W + 10) + ',' + RIVER.y0 + ' V' + RIVER.y1 + ' C1000,' + (RIVER.y1 + 14) + ' 800,' + (RIVER.y1 - 8) + ' 620,' + RIVER.y1 + ' S200,' + (RIVER.y1 + 14) + ' -10,' + RIVER.y1 + ' Z', '#3aa7f0', ST(3));
    for (let i = 0; i < 24; i++) { const x = 20 + i * 49 + rn() * 14 | 0; if (x < 560 || x > 690) s += wave(x, RIVER.y0 + 18 + rn() * 28 | 0); }
    s += '<ellipse cx="' + POND.x + '" cy="' + POND.y + '" rx="' + POND.rx + '" ry="' + POND.ry + '" fill="#3aa7f0" ' + ST(3) + '/>' + wave(820, 1060) + wave(900, 1100) + wave(890, 1046) + wave(800, 1094) + p('M930,1080 m-16,0 a16,9 0 1 0 32,0 a16,9 0 1 0 -32,0 l16,-3 Z', '#46ab42', ST(2)) + SA.flower(940, 1074, '#ff6fb1');
    /* the bridge */
    s += p('M598,456 H682 V542 H598 Z', '#a4681c', ST(3)) + [0, 1, 2, 3, 4, 5].map(i => '<path d="M598,' + (470 + i * 13) + ' H682" stroke="#6b3a12" stroke-width="2.4"/>').join('') + [598, 682].map(x => '<path d="M' + x + ',448 V550" stroke="' + INK + '" stroke-width="11" stroke-linecap="round"/><path d="M' + x + ',448 V550" stroke="#c2702a" stroke-width="6" stroke-linecap="round"/>').join('');
    for (let i = 0; i < 90; i++) { const x = 40 + rn() * (W - 80) | 0, y = 60 + rn() * (H - 100) | 0; if (pathDist(x, y) > 44 && !wet(x, y, 14)) s += SA.flower(x, y, ['#ff6fb1', '#fff', '#ffd23f', '#c79bff'][i % 4]); }
    return s;
  };
  return makeLand({ id: 'meadow', W, H, PATH, things, mons, coins, houses, wet, ground, seed: 41, seed2: 5, trees: 74, bg: '#6fd45c', plat: '#8fe57a', start: [600, 1690], wake: [660, 1660], from: { dunes: [1060, 250] }, side: [[700, 215], [1130, 222]],
    sign: [972, 1474, 'SHOP'], deco: [[440, 180], [760, 180], [470, 270], [730, 270]],
    sprites(sprite) {
      ['#2fae62', '#38c072'].forEach((c, i) => sprite('tree' + i, [-42, -90, 84, 100], SA.tree(0, 0, 1, c))); sprite('rock', [-28, -34, 56, 44], SA.rock(0, 0, 1)); sprite('fountain', [-68, -104, 136, 128], SA.fountain());
    } });
})();

/* ---- 2: Pyramid Dunes ---- */
BUILT.dunes = (() => {
  const W = 1200, H = 1800, WALL = { y0: 462, y1: 536, x0: 556, x1: 648 }, POND = { x: 905, y: 1640, rx: 136, ry: 66 }, PITS = [[1010, 1180, 84, 40], [190, 1130, 74, 36], [830, 400, 78, 34]];
  const PATH = [[40, 1610], [200, 1610], [420, 1600], [620, 1560], [800, 1440], [880, 1300], [820, 1180], [640, 1090], [440, 1040], [280, 940], [250, 800], [370, 690], [520, 640], [602, 570], [602, 440], [610, 340], [600, 280], [600, 190]];
  const things = [
    { k: 'npc', id: 'eddie', bot: 15, name: 'Steady Eddie', role: 'quest', x: 400, y: 1530 },
    { k: 'npc', id: 'penny', bot: 22, name: 'Penny Saver', role: 'shop', x: 742, y: 1540 },
    { k: 'npc', id: 'beard', bot: 23, name: 'Captain Cupbeard', role: 'tips', x: 700, y: 1310 },
    { k: 'fountain', id: 'well', name: 'Well', x: 560, y: 1690 },
    { k: 'chest', id: 'c6', x: 1090, y: 1420, gold: 45, bag: { pop: 1 } },
    { k: 'chest', id: 'c7', x: 130, y: 1270, gear: 'scarab' },
    { k: 'chest', id: 'c8', x: 1080, y: 620, gold: 70, bag: { juice: 1, syrup: 1 } },
    { k: 'chest', id: 'c9', x: 150, y: 300, gear: 'storms' },
    { k: 'chest', id: 'c10', x: 1060, y: 380, gear: 'royal' },
    { k: 'trial', id: 't3', f: '66', x: 1085, y: 1010 },
    { k: 'trial', id: 't4', f: 'cyc', x: 130, y: 620 },
    { k: 'cup', id: 'u1', name: 'Sun Cup', x: 1070, y: 800 }, { k: 'cup', id: 'u2', name: 'Sun Cup', x: 110, y: 860 }, { k: 'cup', id: 'u3', name: 'Sun Cup', x: 610, y: 860 },
    { k: 'boss', id: 'cuphinx', guard: true, kick: 'Keeper of the pass', x: 602, y: 512 },
    { k: 'boss', id: 'pete', kick: 'Boss of Pyramid Dunes', x: 600, y: 205 },
    { k: 'gate', id: 'gmeadow', to: 'meadow', word: 'Meadow', x: 72, y: 1600 },
    { k: 'gate', id: 'gfrost', to: 'frost', word: 'Peaks', x: 1128, y: 222 }
  ];
  const mons = listMons([['d1', 'cupcrab', 150, 1400], ['d2', 'cupcrab', 560, 1410], ['d3', 'cupcrab', 980, 1340], ['d4', 'cupcrab', 520, 1180], ['d5', 'cupcrab', 740, 1050], ['d6', 'cupcrab', 1040, 1530], ['d7', 'mummug', 400, 880], ['d8', 'mummug', 940, 690], ['d9', 'mummug', 180, 720], ['d10', 'mummug', 690, 740], ['d11', 'mummug', 320, 380], ['d12', 'mummug', 900, 300]]);
  const coins = listCoins('y', [[280, 1610], [340, 1606], [690, 1516], [740, 1480], [872, 1360], [882, 1240], [740, 1138], [690, 1110], [360, 1000], [320, 970], [244, 860], [300, 750], [450, 660], [602, 420], [606, 380], [960, 1000], [1000, 890], [880, 560], [200, 440], [830, 220]]);
  const houses = [{ x: 300, y: 1500, s: .9, c: '#e0a05c' }, { x: 830, y: 1500, s: .9, c: '#d9744a' }, { x: 190, y: 1740, s: .8, c: '#c98a4a' }], pyrs = [{ x: 860, y: 920, s: 1.25 }, { x: 330, y: 1290, s: .85 }, { x: 350, y: 270, s: .8 }, { x: 860, y: 180, s: .62 }];
  const wet = (x, y, r) => (y > WALL.y0 - r && y < WALL.y1 + r && (x < WALL.x0 + r || x > WALL.x1 - r)) || Math.hypot((x - POND.x) / (POND.rx + r), (y - POND.y) / (POND.ry + r)) < 1;
  const slow = (x, y) => PITS.some(a => Math.hypot((x - a[0]) / a[2], (y - a[1]) / a[3]) < 1);
  const ground = ({ rn, road, pathDist, wave }) => {
    const p = SA.p, ST = SA.ST; let s = '<rect width="' + W + '" height="' + H + '" fill="#f6d48c"/>';
    for (let i = 0; i < 110; i++) s += '<ellipse cx="' + (rn() * W | 0) + '" cy="' + (rn() * H | 0) + '" rx="' + (40 + rn() * 70 | 0) + '" ry="' + (10 + rn() * 14 | 0) + '" fill="#fbe2a8" opacity=".75"/>';
    for (let i = 0; i < 120; i++) { const x = rn() * W | 0, y = rn() * H | 0, w = 24 + rn() * 34 | 0; s += '<path d="M' + x + ',' + y + ' q' + w / 2 + ',-12 ' + w + ',0 q' + w / 2 + ',10 ' + w + ',0" stroke="#dcb063" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>'; }
    s += road([[520, 1600, 210, 76], [600, 205, 190, 92]], 'M520,1590 L400,1548 M640,1570 L742,1556 M560,1600 L560,1700', '#b57f3c', '#e9b76b');
    s += '<ellipse cx="600" cy="205" rx="150" ry="70" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="26 16" opacity=".8"/>';
    /* quicksand: it slows you down */
    for (const a of PITS) s += '<ellipse cx="' + a[0] + '" cy="' + a[1] + '" rx="' + a[2] + '" ry="' + a[3] + '" fill="#d99f4e" stroke="#a8722c" stroke-width="3"/>' + [.72, .46, .2].map(k => '<ellipse cx="' + (a[0] + 4) + '" cy="' + (a[1] + 3) + '" rx="' + a[2] * k + '" ry="' + a[3] * k + '" fill="none" stroke="#a8722c" stroke-width="3" stroke-dasharray="' + 60 * k + ' 14" stroke-linecap="round" opacity=".8"/>').join('');
    /* the oasis: green round the water */
    s += '<ellipse cx="' + POND.x + '" cy="' + POND.y + '" rx="' + (POND.rx + 44) + '" ry="' + (POND.ry + 34) + '" fill="#8fd862" stroke="#5fae45" stroke-width="3"/>'; for (let i = 0; i < 40; i++) { const a = i * .157, k = 22 + rn() * 14; s += SA.tuft(POND.x + Math.cos(a) * (POND.rx + k) | 0, POND.y + Math.sin(a) * (POND.ry + k * .8) + 6 | 0, '#3c9a45'); }
    s += '<ellipse cx="' + POND.x + '" cy="' + POND.y + '" rx="' + POND.rx + '" ry="' + POND.ry + '" fill="#3aa7f0" ' + ST(3) + '/>' + wave(820, 1630) + wave(910, 1670) + wave(930, 1616) + wave(960, 1650) + SA.flower(790, 1700, '#ff6fb1') + SA.flower(1040, 1600, '#fff');
    /* the rock wall with one way through */
    const top = (x0, x1, a) => { let t = ''; const n = Math.round((x1 - x0) / 46); for (let i = 1; i <= n; i++) t += ' L' + Math.round(x0 + (x1 - x0) * (i - .5) / n) + ',' + (a - 10 - rn() * 12 | 0) + ' L' + Math.round(x0 + (x1 - x0) * i / n) + ',' + (a + rn() * 6 | 0); return t; };
    for (const [x0, x1] of [[-12, WALL.x0], [WALL.x1, W + 12]]) {
      s += p('M' + x0 + ',' + WALL.y1 + ' V' + WALL.y0 + top(x0, x1, WALL.y0) + ' V' + WALL.y1 + ' Z', '#c98648', ST(3.4)) + '<path d="M' + x0 + ',' + (WALL.y0 + 24) + ' H' + x1 + ' V' + WALL.y1 + ' H' + x0 + ' Z" fill="#a8652f"/>' + '<path d="M' + x0 + ',' + (WALL.y0 + 24) + ' H' + x1 + '" ' + ST(2.4) + '/>';
      for (let x = x0 + 30; x < x1 - 16; x += 58) s += '<path d="M' + (x + rn() * 12 | 0) + ',' + (WALL.y0 + 32) + ' v' + (14 + rn() * 26 | 0) + '" stroke="' + INK + '" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>';
      s += '<path d="M' + x0 + ',' + WALL.y1 + ' H' + x1 + '" ' + ST(3.4) + '/>';
    }
    for (let i = 0; i < 60; i++) { const x = 40 + rn() * (W - 80) | 0, y = 60 + rn() * (H - 100) | 0; if (pathDist(x, y) > 44 && !wet(x, y, 20)) s += i % 3 ? '<ellipse cx="' + x + '" cy="' + y + '" rx="5" ry="3.4" fill="#c79a5b" stroke="#8a6230" stroke-width="1.6"/>' : SA.tuft(x, y, '#a89a3c'); }
    return s;
  };
  return makeLand({ id: 'dunes', W, H, PATH, things, mons, coins, houses, pyrs, wet, slow, ground, seed: 97, seed2: 11, trees: 46, bg: '#f6d48c', plat: '#ffe0a0', start: [170, 1640], wake: [500, 1672], from: { meadow: [170, 1640], frost: [1050, 255] }, side: [[700, 215], [1130, 222]],
    sign: [852, 1526, 'SHOP'], deco: [[440, 180], [760, 180], [470, 270], [730, 270]], ruins: [[520, 560, 62], [686, 560, 78], [520, 420, 70], [690, 420, 54]],
    sprites(sprite) {
      sprite('tree0', [-36, -92, 92, 100], SA.palm(0, 0, 1)); sprite('tree1', [-32, -80, 64, 88], SA.cactus(0, 0, 1)); sprite('rock', [-28, -34, 56, 44], SA.rock(0, 0, 1, '#d09a5c')); sprite('fountain', [-68, -112, 136, 134], SA.well());
      BUILT.dunes.pyrs.forEach((h, i) => sprite('pyr' + i, [-112, -156, 232, 182], SA.bigPyr(['#f0bd62', '#e6ab52'][i % 2]))); BUILT.dunes.ruins.forEach((h, i) => sprite('ruin' + i, [-22, -96, 44, 106], SA.ruin(h[2]))); sprite('cup', [-32, -48, 64, 64], SA.sunCup());
    } });
})();
/* ---- 3: Frost Peaks ---- */
BUILT.frost = (() => {
  const W = 1200, H = 1800, GAP = { y0: 466, y1: 538, x0: 296, x1: 380 }, ICE = [[905, 1275, 176, 84], [585, 905, 158, 66], [1010, 700, 120, 54], [770, 330, 150, 56]];
  const PATH = [[1160, 1612], [1000, 1612], [800, 1600], [600, 1560], [420, 1480], [300, 1360], [270, 1230], [380, 1120], [580, 1060], [800, 1010], [900, 890], [820, 770], [640, 700], [440, 660], [338, 590], [338, 440], [370, 350], [470, 280], [600, 190]];
  const things = [
    { k: 'npc', id: 'tess', bot: 6, name: 'Turbo Tess', role: 'quest', x: 830, y: 1530 },
    { k: 'npc', id: 'cam', bot: 18, name: 'Close-Call Cam', role: 'shop', x: 470, y: 1580 },
    { k: 'npc', id: 'ivy', bot: 19, name: 'Iron Ivy', role: 'tips', x: 400, y: 1300 },
    { k: 'fountain', id: 'fire', name: 'Campfire', x: 690, y: 1660 },
    { k: 'chest', id: 'c11', x: 1100, y: 1250, gold: 90, bag: { cocoa: 1 } },
    { k: 'chest', id: 'c12', x: 110, y: 1480, gear: 'globe' },
    { k: 'chest', id: 'c13', x: 130, y: 640, gold: 120, bag: { juice: 1, pop: 1 } },
    { k: 'chest', id: 'c14', x: 1070, y: 380, gear: 'frosty' },
    { k: 'chest', id: 'c15', x: 900, y: 150, gear: 'aurora' },
    { k: 'trial', id: 't5', f: '333', x: 620, y: 1290 },
    { k: 'trial', id: 't6', f: '1101', x: 1095, y: 900 },
    { k: 'beacon', id: 'b1', f: '333', name: 'Beacon', x: 1080, y: 1050 }, { k: 'beacon', id: 'b2', f: '363', name: 'Beacon', x: 110, y: 1040 }, { k: 'beacon', id: 'b3', f: '66', name: 'Beacon', x: 690, y: 590 },
    { k: 'boss', id: 'mugmoth', guard: true, kick: 'Asleep on the bridge', x: 338, y: 512 },
    { k: 'boss', id: 'skye', kick: 'Boss of Frost Peaks', x: 600, y: 205 },
    { k: 'gate', id: 'gsand', to: 'dunes', word: 'Dunes', x: 1128, y: 1600 },
    { k: 'gate', id: 'gember', to: 'ember', word: 'Canyon', x: 72, y: 222 }
  ];
  const mons = listMons([['e1', 'icicup', 960, 1470], ['e2', 'icicup', 690, 1440], ['e3', 'icicup', 140, 1290], ['e4', 'icicup', 780, 1390], ['e5', 'icicup', 430, 1000], ['e6', 'icicup', 720, 1120], ['e7', 'yettle', 250, 920], ['e8', 'yettle', 985, 835], ['e9', 'yettle', 560, 800], ['e10', 'yettle', 260, 700], ['e11', 'yettle', 200, 360], ['e12', 'yettle', 960, 290]]);
  const coins = listCoins('z', [[940, 1612], [880, 1608], [520, 1540], [470, 1512], [284, 1310], [270, 1260], [440, 1096], [500, 1078], [860, 1260], [905, 1275], [950, 1290], [880, 930], [872, 850], [740, 736], [540, 905], [630, 905], [338, 440], [350, 400], [720, 330], [820, 330]]);
  const houses = [{ x: 560, y: 1480, s: .9, c: '#ff8a2b' }, { x: 930, y: 1700, s: .85, c: '#e5484d' }, { x: 300, y: 1690, s: .8, c: '#8c6cff' }, { x: 180, y: 1590, s: .8, c: '#2f9e8f' }], pyrs = [{ x: 860, y: 620, s: 1 }, { x: 170, y: 820, s: .8 }, { x: 420, y: 880, s: .62 }, { x: 250, y: 160, s: .6 }, { x: 740, y: 120, s: .5 }];
  const wet = (x, y, r) => y > GAP.y0 - r && y < GAP.y1 + r && (x < GAP.x0 + r || x > GAP.x1 - r);
  const ice = (x, y, r) => ICE.some(a => Math.hypot((x - a[0]) / (a[2] + (r || 0)), (y - a[1]) / (a[3] + (r || 0))) < 1);
  const ground = ({ rn, road, pathDist }) => {
    const p = SA.p, ST = SA.ST; let s = '<rect width="' + W + '" height="' + H + '" fill="#e9f3fe"/>';
    for (let i = 0; i < 120; i++) s += '<ellipse cx="' + (rn() * W | 0) + '" cy="' + (rn() * H | 0) + '" rx="' + (40 + rn() * 70 | 0) + '" ry="' + (12 + rn() * 16 | 0) + '" fill="' + (i % 3 ? '#fbfdff' : '#d6e6f8') + '" opacity=".8"/>';
    for (let i = 0; i < 70; i++) { const x = rn() * W | 0, y = rn() * H | 0, w = 26 + rn() * 30 | 0; s += '<path d="M' + x + ',' + y + ' q' + w / 2 + ',-11 ' + w + ',0" stroke="#b5cbe6" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>'; }
    s += road([[680, 1610, 210, 76], [600, 205, 190, 92]], 'M700,1570 L830,1548 M560,1580 L470,1596 M690,1620 L690,1700', '#8ba6cb', '#bfd2ea');
    s += '<ellipse cx="600" cy="205" rx="150" ry="70" fill="#a8defa" stroke="#fff" stroke-width="7" stroke-dasharray="26 16"/>';
    /* frozen lakes: slippery */
    for (const a of ICE) s += '<ellipse cx="' + a[0] + '" cy="' + (a[1] + 5) + '" rx="' + (a[2] + 9) + '" ry="' + (a[3] + 8) + '" fill="#fff" stroke="#9dbbe0" stroke-width="3"/><ellipse cx="' + a[0] + '" cy="' + a[1] + '" rx="' + a[2] + '" ry="' + a[3] + '" fill="#8fd4f7" stroke="#4f95cf" stroke-width="3"/>' +
      [[-.5, -.3, .34], [.1, .3, .3], [.35, -.35, .26], [-.3, .45, .2]].map(q => '<path d="M' + (a[0] + a[2] * q[0] | 0) + ',' + (a[1] + a[3] * q[1] | 0) + ' l' + (a[2] * q[2] | 0) + ',' + (-a[3] * .22 | 0) + '" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>').join('') + '<path d="M' + (a[0] - a[2] * .1 | 0) + ',' + (a[1] - 6) + ' l14,9 l-6,12 l18,10 M' + (a[0] - a[2] * .1 + 14 | 0) + ',' + (a[1] + 3) + ' l20,-8" stroke="#4f95cf" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/>';
    /* the deep crack, and the bridge of ice */
    const edge = (a, up) => { let q = ''; const n = 30; for (let i = 0; i <= n; i++) q += (i ? ' L' : '') + Math.round(-12 + (W + 24) * i / n) + ',' + Math.round(a + (i % 2 ? 7 : -5) * up + rn() * 5); return q; }, hi = edge(GAP.y0, -1), lo = edge(GAP.y1, 1);
    s += p('M' + hi + ' L' + lo.split(' L').reverse().join(' L') + ' Z', '#2b5fae', ST(3.2)) + '<path d="M' + hi + '" stroke="#fff" stroke-width="7" fill="none" stroke-linejoin="round"/><path d="M' + hi.replace(/,(\d+)/g, (m, y) => ',' + (+y + 17)) + '" stroke="#7fb9ef" stroke-width="17" fill="none" stroke-linejoin="round"/><path d="M' + hi.replace(/,(\d+)/g, (m, y) => ',' + (+y + 38)) + '" stroke="#173a78" stroke-width="18" fill="none" opacity=".7"/>';
    s += p('M' + (GAP.x0 - 8) + ',452 C' + (GAP.x0 + 6) + ',480 ' + (GAP.x0 + 6) + ',520 ' + (GAP.x0 - 8) + ',552 H' + (GAP.x1 + 8) + ' C' + (GAP.x1 - 6) + ',520 ' + (GAP.x1 - 6) + ',480 ' + (GAP.x1 + 8) + ',452 Z', '#bfeaff', ST(3.2)) + [474, 496, 518].map(y => '<path d="M' + (GAP.x0 + 10) + ',' + y + ' H' + (GAP.x1 - 10) + '" stroke="#6fb4e6" stroke-width="3" stroke-linecap="round"/>').join('') + '<path d="M' + (GAP.x0 + 14) + ',462 V470 M' + (GAP.x0 + 14) + ',482 V490" stroke="#fff" stroke-width="5" stroke-linecap="round"/>';
    for (let i = 0; i < 70; i++) { const x = 40 + rn() * (W - 80) | 0, y = 60 + rn() * (H - 100) | 0; if (pathDist(x, y) > 44 && !wet(x, y, 20) && !ice(x, y, 20)) s += i % 3 ? '<ellipse cx="' + x + '" cy="' + y + '" rx="6" ry="3.6" fill="#a9bedb" opacity=".8"/>' : SA.tuft(x, y, '#6fa58f'); }
    return s;
  };
  return makeLand({ id: 'frost', W, H, PATH, things, mons, coins, houses, pyrs, wet, ice, ground, snow: true, house: SA.cabin, seed: 53, seed2: 23, trees: 78, bg: '#e9f3fe', plat: '#d3ecff', start: [1040, 1640], wake: [610, 1650], gateR: 130, square: [680, 1610, 230, 90], from: { dunes: [1040, 1640] }, side: [[500, 215], [70, 230]],
    sign: [630, 1508, 'SHOP'], deco: [[440, 180], [760, 180], [470, 270], [730, 270]], ruins: [[272, 560, 66], [404, 560, 82], [270, 448, 74], [408, 448, 58]],
    sprites(sprite) {
      sprite('tree0', [-36, -92, 72, 100], SA.pine(0, 0, 1)); sprite('tree1', [-36, -92, 72, 100], SA.pine(0, 0, 1, '#3a79a8')); sprite('rock', [-28, -40, 56, 50], SA.rock(0, 0, 1, '#8fa3c9') + SA.p('M-17,-19 L-4,-29 L15,-23 L12,-16 L5,-19 L-2,-14 L-9,-18 Z', '#fff', SA.ST(2))); sprite('fountain', [-64, -84, 128, 110], SA.campfire());
      BUILT.frost.pyrs.forEach((h, i) => sprite('pyr' + i, [-112, -158, 232, 184], SA.peak(['#8ea6d6', '#7f9acb'][i % 2]))); BUILT.frost.ruins.forEach((h, i) => sprite('ruin' + i, [-22, -96, 44, 106], SA.iceSpike(h[2]))); [0, 1].forEach(o => sprite('beacon' + o, [-50, -126, 100, 142], SA.beacon(o)));
    } });
})();
let LAND = BUILT.meadow;
const landGo = id => (LAND = BUILT[id] || BUILT.meadow);

const WORLD = (() => {
  let cv, cx, s, cb, raf = 0, last = 0, on = false, held = false, Z = 1, D = 1, vw = 0, vh = 0, spr = {}, mons = [], hero = { x: 600, y: 1690, vx: 0, vy: 0, face: 1, back: false, walk: 0 }, goal = null, stick = null, keys = new Set(), safe = 0, near = null, t0 = 0, lookKey = '', drawn = null, bits = [], camX = 0, camY = 0, gen = 0;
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
    const cp = SD.capeOf(s), k = JSON.stringify([myLook(), cp]); if (k === lookKey && spr.front) return; lookKey = k;
    sprite('front', [-34, -100, 68, 106], SA.who(myLook(), HERO_H, 'front', cp)); sprite('back', [-34, -100, 68, 106], SA.who(myLook(), HERO_H, 'back', cp));
  }
  function pics() {
    gen++; spr = {}; lookKey = ''; drawn = LAND;
    sprite('ground', [0, 0, LAND.W, LAND.H], LAND.ground());
    LAND.sprites(sprite);
    LAND.houses.forEach((h, i) => sprite('house' + i, [-66, -120, 132, 140], (LAND.house || SA.house)(0, 0, 1, h.c)));
    sprite('sign', [-42, -52, 84, 60], SA.sign(0, 0, LAND.sign[2]));
    sprite('chest', [-30, -46, 60, 58], SA.chest(0, 0, 1)); sprite('chestOpen', [-30, -50, 60, 62], SA.chest(0, 0, 1, true));
    sprite('coin', [-10, -10, 20, 20], SA.coin(0, 0, 8));
    sprite('trial', [-42, -66, 84, 72], SA.pyramid(0, 0, 3, 24, 20, ['#ff3d84', '#ffd23f', '#2f7bff']));
    sprite('deco', [-34, -56, 68, 62], SA.pyramid(0, 0, 2, 30, 26, ['#e5242f', '#fff']));
    for (const id of new Set([...LAND.mons.map(m => m.t), LAND.guard.id])) sprite(id, SA.MB[id].box, SA.M[id]() + SA.shell(SD.MON[id].shell));
    sprite('bubQ', [-20, -36, 40, 40], SA.bubble(0, 0, '?')); sprite('bubE', [-20, -36, 40, 40], SA.bubble(0, 0, '!', '#ffd23f')); sprite('bubD', [-20, -36, 40, 40], SA.bubble(0, 0, '…'));
    for (const t of LAND.things) if (t.k === 'gate') for (const o of [0, 1]) sprite(t.id + o, [-64, -108, 128, 124], SA.gate(t.word, o)); else if (t.k === 'npc') sprite(t.id, [-34, -100, 68, 106], SA.who(botById(t.bot).look, HERO_H));
    sprite('boss', [-48, -128, 96, 136], SA.who(botById(SD.MON[LAND.boss.id].bot).look, 118));
    heroPics();
  }
  function size() {
    if (!cv) return; const r = cv.getBoundingClientRect(); if (!r.width) return;
    vw = r.width; vh = r.height; const d = Math.min(3, devicePixelRatio || 1), z = Math.max(Math.min(1.8, Math.max(.9, Math.min(vw, vh) / 420)), vw / LAND.W, vh / LAND.H), redo = Math.abs(z * d / (Z * D) - 1) > .12 || !spr.ground || drawn !== LAND;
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
      if ((t.k === 'chest' && s.open.includes(t.id)) || (t.k === 'trial' && s.tr.includes(t.id)) || (t.k === 'beacon' && s.open.includes(t.id)) || (t.k === 'cup' && (s.open.includes(t.id) || !cb.cups())) || (t.guard && s.won[t.id])) continue;
      const d = Math.hypot(t.x - hero.x, t.y - hero.y) - ({ fountain: 40, boss: 26, gate: 34 }[t.k] || 0); if (d < 58 && d < bd) { bd = d; best = t; }
    }
    return best;
  }
  function update(dt, now) {
    let vx = 0, vy = 0;
    if (stick) { const d = Math.hypot(stick.dx, stick.dy), m = Math.min(1, d / 40); if (d > 7) { vx = stick.dx / d * m; vy = stick.dy / d * m; goal = null; } }
    const K = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0), kx = K('arrowright', 'd') - K('arrowleft', 'a'), ky = K('arrowdown', 's') - K('arrowup', 'w');
    if (kx || ky) { const d = Math.hypot(kx, ky); vx = kx / d; vy = ky / d; goal = null; }
    if (goal) { const dx = goal.x - hero.x, dy = goal.y - hero.y, d = Math.hypot(dx, dy); if (d < 8) goal = null; else { vx = dx / d; vy = dy / d; } }
    /* ice: the feet follow slowly and slide on */
    const ice = LAND.ice && LAND.ice(hero.x, hero.y) && !SD.noSlip(s); if (ice) { const k = Math.min(1, dt * 2.6); hero.vx += (vx * 1.15 - hero.vx) * k; hero.vy += (vy * 1.15 - hero.vy) * k; if (Math.hypot(hero.vx, hero.vy) > .06) { vx = hero.vx; vy = hero.vy; } else { hero.vx = vx; hero.vy = vy; } } else { hero.vx = vx; hero.vy = vy; }
    const sp = 176 * dt * (LAND.slow && LAND.slow(hero.x, hero.y) ? .5 : 1), was = [hero.x, hero.y]; hero.move = !!(vx || vy);
    if (hero.move) {
      if (!step(hero, vx * sp, vy * sp)) { goal = null; hero.vx = hero.vy = 0; } if (goal && Math.hypot(hero.x - was[0], hero.y - was[1]) < sp * .25) { goal.stuck = (goal.stuck || 0) + dt; if (goal.stuck > .5) goal = null; }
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
    camX = LAND.W <= w ? (LAND.W - w) / 2 : Math.max(0, Math.min(LAND.W - w, hero.x - w / 2)); camY = LAND.H <= h ? (LAND.H - h) / 2 : Math.max(-64, Math.min(LAND.H - h, hero.y - h * .52));
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = LAND.bg; cx.fillRect(0, 0, cv.width, cv.height);
    cx.setTransform(Z * D, 0, 0, Z * D, -camX * Z * D, -camY * Z * D);
    put('ground', 0, 0);
    const see = (x, y) => x > camX - 80 && x < camX + w + 80 && y > camY - 20 && y < camY + h + 170, list = [], add = (y, f) => list.push([y, f]), bob = (p, a) => reduced ? 0 : Math.sin(el * 3 + p) * a;
    for (const c of LAND.coins) if (!s.coins.includes(c.id) && see(c.x, c.y)) put('coin', c.x, c.y - 8 + bob(c.x, 2.5));
    for (const t of LAND.trees) if (see(t.x, t.y)) add(t.y, () => put('tree' + t.v, t.x, t.y, { sx: t.s, sy: t.s }));
    for (const t of LAND.rocks) if (see(t.x, t.y)) add(t.y, () => put('rock', t.x, t.y, { sx: t.s, sy: t.s }));
    LAND.houses.forEach((t, i) => { if (see(t.x, t.y)) add(t.y, () => put('house' + i, t.x, t.y, { sx: t.s, sy: t.s })); });
    LAND.pyrs.forEach((t, i) => { if (t.x > camX - 160 && t.x < camX + w + 160 && see(camX, t.y)) add(t.y, () => put('pyr' + i, t.x, t.y, { sx: t.s, sy: t.s })); }); LAND.ruins.forEach((t, i) => { if (see(t[0], t[1])) add(t[1], () => put('ruin' + i, t[0], t[1])); });
    add(LAND.sign[1] - 2, () => put('sign', LAND.sign[0], LAND.sign[1]));
    for (const q of LAND.deco) if (see(q[0], q[1])) add(q[1], () => put('deco', q[0], q[1]));
    for (const t of LAND.things) {
      if (!see(t.x, t.y)) continue;
      if (t.k === 'npc') add(t.y, () => { put(t.id, t.x, t.y, { sy: 1 + bob(t.x, .012) }); const b = cb.bubble(t); if (b) put(b, t.x, t.y - 96 + bob(1, 2.5)); });
      else if (t.k === 'fountain') add(t.y, () => put('fountain', t.x, t.y));
      else if (t.k === 'chest') add(t.y, () => put(s.open.includes(t.id) ? 'chestOpen' : 'chest', t.x, t.y));
      else if (t.k === 'trial') add(t.y, () => { put('trial', t.x, t.y); if (!s.tr.includes(t.id)) put('bubQ', t.x, t.y - 64 + bob(t.x, 2.5)); });
      else if (t.k === 'cup') { if (!s.open.includes(t.id) && cb.cups()) add(t.y, () => put('cup', t.x, t.y - 4 + bob(t.x, 3))); }
      else if (t.k === 'beacon') add(t.y, () => { const o = s.open.includes(t.id) ? 1 : 0; put('beacon' + o, t.x, t.y, o ? { sy: 1 + bob(t.x, .02) } : null); if (!o && cb.cups()) put('bubE', t.x, t.y - 72 + bob(t.x, 2.5)); });
      else if (t.k === 'gate') add(t.y, () => { const o = SD.landOpen(s, t.to) && BUILT[t.to] ? 1 : 0; put(t.id + o, t.x, t.y); const b = cb.bubble(t); if (b) put(b, t.x, t.y - 110 + bob(1, 2.5)); });
      else if (t.guard) { if (!s.won[t.id]) add(t.y, () => { const k = SA.MB[t.id]; put(t.id, t.x, t.y + 14, { sx: k.w, sy: k.w * (1 + bob(0, .02)) }); put('bubE', t.x, t.y - k.by + bob(2, 2.5)); }); }
      else add(t.y, () => { put('boss', t.x, t.y, { sy: 1 + bob(1, .012) }); if (!s.won[t.id]) put('bubE', t.x, t.y - 122 + bob(2, 2.5)); });
    }
    for (const m of mons) if (see(m.x, m.y)) add(m.y, () => {
      const K = SA.MB[m.t], k = K.w, q = reduced ? 0 : Math.sin(el * (K.move === 'squash' ? 4 : 6) + m.ph), sq = K.move === 'squash';
      put(m.t, m.x + (K.move === 'side' ? q * 3 : 0), m.y, { sx: k * (1 + (sq ? q * .05 : 0)), sy: k * (1 - (sq ? q * .06 : 0)), rot: K.move === 'rock' ? q * .09 : K.move === 'side' ? q * .05 : 0 }); if (m.angry) put('bubE', m.x, m.y - K.by);
    });
    add(hero.y, () => { const q = hero.move && !reduced ? hero.walk : 0, blink = now < safe && now / 120 % 2 < 1; put(hero.back ? 'back' : 'front', hero.x, hero.y - Math.abs(Math.sin(q)) * 5, { sx: hero.face, sy: 1, rot: Math.sin(q) * .07, a: blink ? .55 : 1 }); });
    list.sort((a, b) => a[0] - b[0]).forEach(a => a[1]());
    /* snow: every flake keeps falling in its own lane, and moves with the land */
    if (LAND.snow && !reduced) { const n = cb.storm() ? 150 : 46, v = cb.storm() ? 2.1 : 1, W2 = w + 40, H2 = h + 40; for (let i = 0; i < n; i++) { const a = i * 97.13 % 1, r = 1.6 + i % 4 * .8, x = ((i * 137.5 + el * (14 + i % 5 * 9) * v - camX) % W2 + W2) % W2 + camX - 20, y = ((i * 71.3 + a * 40 + el * (38 + i % 7 * 9) * v - camY) % H2 + H2) % H2 + camY - 20; cx.beginPath(); cx.arc(x + Math.sin(el * 1.4 + i) * 6, y, r, 0, 7); cx.fillStyle = i % 2 ? '#fff' : '#a9c6ea'; cx.fill(); } }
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
    /* show LAND in this canvas and start walking; callbacks: coin, meet(monster), near(thing), bubble(npc or gate), goal(), cups() (are the lost cups, or the cold beacons, ready to be found?), storm() (does it snow hard?) */
    start(canvas, save, calls, grace) {
      cv = canvas; cx = cv.getContext('2d'); s = save; cb = calls; bind(); size(); heroPics(); alive(); near = undefined; bits = []; goal = null; stick = null; keys.clear();
      hero.x = s.x; hero.y = s.y; hero.move = false; hero.vx = hero.vy = 0;
      if (LAND.blocked(hero.x, hero.y, s)) { let ok = false; for (let r = 8; r < 200 && !ok; r += 8) for (let a = 0; a < 6.3 && !ok; a += .4) { const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r; if (!LAND.blocked(x, y, s)) { hero.x = x; hero.y = y; ok = true; } } if (!ok) [hero.x, hero.y] = LAND.start; }
      safe = performance.now() + (grace || 1500); on = true; held = false; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    },
    stop() { on = false; cancelAnimationFrame(raf); stick = null; keys.clear(); goal = null; },
    /* hold: someone is talking (still drawn). pause: the app is out of sight */
    hold() { held = true; keys.clear(); stick = null; goal = null; hero.move = false; hero.vx = hero.vy = 0; joy(); }, free() { held = false; safe = Math.max(safe, performance.now() + 1500); },
    pause() { on = false; cancelAnimationFrame(raf); keys.clear(); stick = null; joy(); },
    resume() { if (on || !cv) return; on = true; size(); last = performance.now(); raf = requestAnimationFrame(frame); },
    respawn() { alive(); }, key(k, dn) { if (dn && !held) keys.add(k); else keys.delete(k); }, near: () => near, running: () => on && !held,
    test: { hero: () => hero, mons: () => mons, move(x, y) { hero.x = x; hero.y = y; s.x = x; s.y = y; }, ready: () => Object.values(spr).every(p => p.c), scale: () => [Z, D, camX, camY] }
  };
})();
