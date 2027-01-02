/* ---------- StackPulse storyline: the rules (no drawing, no screen) ----------
   Every fight is real stacking: pick an attack, stack its pattern, and beat the monster's time.
   A monster's time is the player's own usual time ("par") times the monster's k, so the story is as hard for a beginner as for an expert.
   Ids (monsters, gear, skills, items, chests, trials) are kept in saves: never rename or reuse one, add new ones at the end. */
const SD = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), FS = ['333', '363', '66', '1101', 'cyc'];
  /* ---- how fast is this player? skill 1 to 10 on the same curve as the bots ---- */
  const timeAt = (f, s) => { const t = BOT_TIMES[f], x = clamp(s, 1, 10) - 1, i = Math.min(8, Math.floor(x)); return 1000 * (t[i] + (t[i + 1] - t[i]) * (x - i)); };
  function skillOf(f, ms) {
    const t = BOT_TIMES[f], x = ms / 1000; if (x >= t[0]) return 1; if (x <= t[9]) return 10;
    for (let i = 0; i < 9; i++) if (x <= t[i] && x >= t[i + 1]) return i + 1 + (t[i] - x) / (t[i] - t[i + 1]);
    return 1;
  }
  const minOf = f => (FORMATS.find(x => x.id === f) || {}).min || 1000;
  const LEVELS = [
    { id: 1, name: 'Beginner', s: 2, text: 'Just learning to stack' },
    { id: 2, name: 'Easy', s: 3.3, text: 'You know the patterns' },
    { id: 3, name: 'Medium', s: 4.8, text: 'You stack quite often' },
    { id: 4, name: 'Hard', s: 6.5, text: 'You’re really quick' },
    { id: 5, name: 'Expert', s: 8.2, text: 'Contest speed' }
  ];
  const levelPar = id => { const L = LEVELS.find(x => x.id === id) || LEVELS[2]; return Object.fromEntries(FS.map(f => [f, Math.round(timeAt(f, L.s))])); };
  /* from best times: the middle one of the 3 best (so one slip of the finger can't set it), plus 10%. Patterns without a time are worked out from the others.
     times: { '333': [ms, ...] }. Returns null when there is nothing to go on. */
  function matchPar(times) {
    const par = {}, sk = [];
    for (const f of FS) {
      const l = (times[f] || []).filter(m => m >= minOf(f)).sort((a, b) => a - b).slice(0, 3); if (!l.length) continue;
      const m = l[Math.floor(l.length / 2)] * 1.1; par[f] = Math.round(m); sk.push(skillOf(f, m));
    }
    if (!sk.length) return null;
    const s = sk.reduce((a, b) => a + b, 0) / sk.length, slow = Math.max(1, ...FS.map(f => par[f] ? par[f] / timeAt(f, 1) : 1));   // slower than the whole curve: stretch it
    for (const f of FS) if (!par[f]) par[f] = Math.round(timeAt(f, s) * slow);
    return par;
  }

  /* ---- attacks: one for each pattern ---- */
  const ATK = [
    { id: 'jab', f: '333', name: 'Quick Jab', icon: '⚡', m: 1, lv: 1, text: 'Fast and simple' },
    { id: 'slam', f: '363', name: 'Power Slam', icon: '🔨', m: 1.45, lv: 1, text: 'Hits harder' },
    { id: 'wall', f: '66', name: 'Cup Wall', icon: '🛡️', m: 0.9, lv: 2, text: 'Blocks a hit' },
    { id: 'tower', f: '1101', name: 'Tall Tower', icon: '💚', m: 0.8, lv: 3, text: 'Heals you' },
    { id: 'storm', f: 'cyc', name: 'Cyclone', icon: '🌀', m: 4, lv: 4, en: 3, text: 'Huge hit' }
  ];
  /* ---- the lands that can be played, in order ---- open: what has to be won before the road there opens */
  const LANDS = [{ id: 'meadow', name: 'Sippy Meadow' }, { id: 'dunes', name: 'Pyramid Dunes', open: 'wes' }, { id: 'frost', name: 'Frost Peaks', open: 'pete' }], landById = id => LANDS.find(l => l.id === id) || null;
  const landOpen = (s, id) => { const l = landById(id); return !!l && (!l.open || !!s.won[l.open]); };
  /* ---- monsters ---- k: how its time compares to the player's par (kf: different for some patterns). weak: the attack that hits it harder. riddles: [attack, riddle], a new weak spot every turn. shell: layers of ice: half damage until Power Slam has cracked them all, and one layer comes back at half health. puff: out of breath (30% slower) every so many turns. pl: more than one of them */
  const MON = {
    slosh: { name: 'Slosh', lv: 1, hp: 32, at: 8, k: 1.4, xp: 18, gold: [7, 11], pl: 'Sloshes', text: 'A cranky puddle in a pink cup' },
    wobblet: { name: 'Wobblet', lv: 3, hp: 52, at: 11, k: 1.26, xp: 28, gold: [11, 16], text: 'Never stands still, never says sorry' },
    jaw: { name: 'Stackjaw', lv: 4, hp: 120, at: 14, k: 1.16, xp: 65, gold: [35, 35], drop: 'tooth', guard: true, text: 'Guards the bridge. Bites.' },
    wes: { name: 'Wobbly Wes', lv: 5, hp: 270, at: 17, k: 1.1, xp: 160, gold: [90, 90], drop: 'wescup', boss: true, bot: 2, hud: 'WES', drops: 0.35, text: 'The Cup Dropper' },
    cupcrab: { name: 'Cupcrab', lv: 5, hp: 125, at: 17, k: 1.3, xp: 50, gold: [14, 20], weak: 'wall', text: 'Moved into a cup. Won’t move out' },
    mummug: { name: 'Mummug', lv: 7, hp: 180, at: 21, k: 1.22, xp: 70, gold: [20, 27], weak: 'tower', text: 'All wrapped up in itself' },
    cuphinx: { name: 'The Cuphinx', lv: 8, hp: 480, at: 25, k: 1.14, xp: 190, gold: [80, 80], drop: 'crown', guard: true, text: 'Asks riddles. Hates answers.',
      riddles: [['jab', 'Three small towers in a row. Nothing else is as quick to stack.'], ['slam', 'A tall one in the middle, with a small twin on each side.'], ['wall', 'Two towers, just the same. Stand behind them and you’re safe.'], ['tower', 'One big tower of ten, and one lonely cup on each side.']] },
    pete: { name: 'Pyramid Pete', lv: 9, hp: 840, at: 27, k: 1.1, kf: { 66: 0.94, 1101: 0.94 }, xp: 340, gold: [180, 180], drop: 'capstone', boss: true, bot: 5, hud: 'PETE', weak: 'jab', text: 'The Tower Builder' },
    icicup: { name: 'Icicup', lv: 9, hp: 290, at: 32, k: 1.26, xp: 105, gold: [26, 34], weak: 'slam', text: 'Cold, spiky and easy to crack' },
    yettle: { name: 'Yettle', lv: 11, hp: 410, at: 38, k: 1.2, xp: 140, gold: [34, 44], weak: 'jab', text: 'Half yeti, half kettle. Very ticklish' },
    mugmoth: { name: 'The Mugmoth', lv: 12, hp: 1150, at: 44, k: 1.13, xp: 380, gold: [140, 140], drop: 'tusk', guard: true, weak: 'wall', shell: 2, text: 'Asleep in the ice. Was.' },
    skye: { name: 'Speedy Skye', lv: 13, hp: 2700, at: 50, k: 1.1, kf: { 333: 0.95 }, xp: 620, gold: [300, 300], drop: 'blur', boss: true, bot: 7, hud: 'SKYE', weak: 'storm', puff: 3, text: 'The Blur' }
  };
  /* ---- gear ---- shop: who sells it ('cleo' when it only has a cost). cape: its colour. pw power, gd % less damage taken, hp health, sp % more time to beat monsters, cr % bigger critical hits, au % more gold, ice: no slipping */
  const WEAK = 1.5;
  const SLOTS = [['head', 'Head'], ['hands', 'Hands'], ['feet', 'Feet'], ['back', 'Back'], ['cups', 'Cups'], ['charm', 'Charm']];
  const GEAR = [
    { id: 'band', slot: 'head', name: 'Headband', hp: 10, cost: 40 },
    { id: 'grips', slot: 'hands', name: 'Grippy Gloves', pw: 2, cost: 45 },
    { id: 'sneaks', slot: 'feet', name: 'Dash Shoes', sp: 4, cost: 60 },
    { id: 'sturdy', slot: 'cups', name: 'Sturdy Cups', pw: 3, cost: 55 },
    { id: 'cape', slot: 'back', name: 'Picnic Cape', gd: 8, cape: '#ff3d84' },
    { id: 'swift', slot: 'hands', name: 'Swift Gloves', pw: 3, cr: 25, r: 1 },
    { id: 'sunny', slot: 'cups', name: 'Sunny Cups', pw: 6, r: 1 },
    { id: 'cap', slot: 'head', name: 'Speed Cap', hp: 14, sp: 4, cost: 110, r: 1 },
    { id: 'cloud', slot: 'feet', name: 'Cloud Runners', sp: 8, cost: 140, r: 1 },
    { id: 'bell', slot: 'charm', name: 'Lucky Bell', au: 25, cost: 90 },
    { id: 'tooth', slot: 'charm', name: 'Stackjaw’s Tooth', cr: 30, r: 1 },
    { id: 'wescup', slot: 'charm', name: 'Wes’s Lucky Cup', pw: 5, hp: 15, r: 2 },
    { id: 'hat', slot: 'head', name: 'Explorer Hat', hp: 18, gd: 4 },
    { id: 'wraps', slot: 'hands', name: 'Mummy Wraps', pw: 5, hp: 8, cost: 170, shop: 'penny' },
    { id: 'skims', slot: 'feet', name: 'Sand Skimmers', sp: 10, hp: 10, cost: 210, r: 1, shop: 'penny' },
    { id: 'clay', slot: 'cups', name: 'Clay Cups', pw: 8, cost: 190, shop: 'penny' },
    { id: 'pack', slot: 'back', name: 'Water Pack', hp: 22, gd: 6, cost: 150, shop: 'penny' },
    { id: 'royal', slot: 'back', name: 'Pharaoh’s Cape', hp: 10, gd: 14, r: 1, cape: '#ffb21c' },
    { id: 'storms', slot: 'hands', name: 'Sandstorm Gloves', pw: 7, cr: 30, r: 1 },
    { id: 'scarab', slot: 'charm', name: 'Lucky Scarab', pw: 3, au: 30, r: 1 },
    { id: 'crown', slot: 'head', name: 'Riddle Crown', hp: 26, sp: 5, r: 1 },
    { id: 'capstone', slot: 'cups', name: 'Pete’s Golden Cups', pw: 13, hp: 10, r: 2 },
    { id: 'goggles', slot: 'head', name: 'Snow Goggles', hp: 34, gd: 5 },
    { id: 'mitts', slot: 'hands', name: 'Yeti Mitts', pw: 10, hp: 12, cost: 320, shop: 'cam' },
    { id: 'boots', slot: 'feet', name: 'Grip Boots', sp: 13, hp: 16, ice: 1, cost: 380, r: 1, shop: 'cam' },
    { id: 'icecups', slot: 'cups', name: 'Ice Cups', pw: 16, cost: 360, shop: 'cam' },
    { id: 'scarf', slot: 'charm', name: 'Cosy Scarf', hp: 26, gd: 5, cost: 280, shop: 'cam' },
    { id: 'aurora', slot: 'back', name: 'Northern Cape', hp: 20, gd: 18, r: 1, cape: '#2fd6b5' },
    { id: 'frosty', slot: 'hands', name: 'Frostbite Gloves', pw: 12, cr: 35, r: 1 },
    { id: 'globe', slot: 'charm', name: 'Snow Globe', pw: 6, sp: 4, au: 20, r: 1 },
    { id: 'tusk', slot: 'head', name: 'Mugmoth Helmet', hp: 44, gd: 7, r: 1 },
    { id: 'blur', slot: 'feet', name: 'Skye’s Blur Boots', pw: 4, hp: 16, sp: 18, r: 2 }
  ];
  const gearById = id => GEAR.find(g => g.id === id) || null, RARE = ['', 'Rare', 'Epic'];
  const gearText = g => [g.pw && 'Power +' + g.pw, g.hp && 'Health +' + g.hp, g.gd && g.gd + '% less damage', g.sp && 'Monsters ' + g.sp + '% slower', g.cr && 'Critical hits +' + g.cr + '%', g.au && g.au + '% more gold', g.ice && 'No slipping on ice'].filter(Boolean).join(' · ');
  /* ---- things to use in a fight ---- heal: how much health it gives. land: only shown once the player has been there */
  const ITEMS = [{ id: 'juice', name: 'Berry juice', icon: '🧃', cost: 20, heal: .4, text: 'Gives back 40% of your health' }, { id: 'syrup', name: 'Slow syrup', icon: '🍯', cost: 25, text: 'The monster is 40% slower on its next turn' }, { id: 'pop', name: 'Fizzy pop', icon: '🥤', cost: 35, shop: 'penny', land: 'dunes', text: 'Gives you 2 energy' }, { id: 'cocoa', name: 'Hot cocoa', icon: '☕', cost: 45, heal: .8, shop: 'cam', land: 'frost', text: 'Gives back 80% of your health' }];
  /* ---- skills ---- need: [skill, level] */
  const SKILLS = [
    { id: 'quick', name: 'Quick Hands', icon: '⚡', max: 3, text: n => 'Quick Jab hits ' + 12 * n + '% harder' },
    { id: 'heavy', name: 'Heavy Cups', icon: '🔨', max: 3, text: n => 'Power Slam hits ' + 12 * n + '% harder' },
    { id: 'grip', name: 'Steady Grip', icon: '🛡️', max: 3, text: n => 'You take ' + 8 * n + '% less damage' },
    { id: 'double', name: 'Double Jab', icon: '💨', max: 1, need: ['quick', 2], text: () => 'Beat the monster with two Quick Jabs in a row and the second one hits twice' },
    { id: 'streak', name: 'Hot Streak', icon: '🔥', max: 3, need: ['heavy', 2], text: n => 'Each win in a row adds ' + 5 * n + '% damage, up to 5 wins' },
    { id: 'wind', name: 'Second Wind', icon: '💚', max: 1, need: ['grip', 2], text: () => 'Once a fight, get back up with a third of your health' },
    { id: 'eye', name: 'Storm Eye', icon: '🌀', max: 1, lv: 5, text: () => 'Cyclone needs 1 less energy' },
    { id: 'start', name: 'Head Start', icon: '🔋', max: 2, need: ['double', 1], text: n => 'Start every fight with ' + n + ' more energy' },
    { id: 'brick', name: 'Solid Wall', icon: '🧱', max: 3, need: ['streak', 1], text: n => 'Cup Wall hits ' + 20 * n + '% harder' },
    { id: 'breath', name: 'Deep Breath', icon: '🌿', max: 3, need: ['wind', 1], text: n => 'Tall Tower heals ' + 6 * n + '% more of your health' },
    { id: 'surge', name: 'Big Storm', icon: '🌪️', max: 3, need: ['start', 1], text: n => 'Cyclone hits ' + 15 * n + '% harder' },
    { id: 'aim', name: 'Sharp Eye', icon: '🎯', max: 3, need: ['brick', 1], text: n => 'Critical hits are ' + 10 * n + '% bigger' },
    { id: 'heart', name: 'Big Heart', icon: '💖', max: 3, need: ['breath', 1], text: n => 'You have ' + 12 * n + ' more health' }
  ];
  const skillById = id => SKILLS.find(k => k.id === id), MAX_EN = 5;
  function canLearn(s, id) {   // '' = yes, or why not
    const k = skillById(id), n = s.sk[id] || 0;
    if (n >= k.max) return 'Learned'; if (k.lv && s.lv < k.lv) return 'Needs level ' + k.lv;
    if (k.need && (s.sk[k.need[0]] || 0) < k.need[1]) return 'Needs ' + skillById(k.need[0]).name + '\u00a0' + k.need[1];
    return s.pts > 0 ? '' : 'Needs a skill point';
  }

  /* ---- the save ---- v is the number of the last land the player has opened (1: Sippy Meadow). An app that doesn't know that land lowers it, so it can't win over such a save */
  const xpNeed = lv => 50 + 30 * (lv - 1), MAX_LV = 30;
  const newSave = (diff, par) => ({ v: 1, n: 1, at: 0, diff, par, lv: 1, xp: 0, hp: 40, gold: 15, pts: 0, sk: {}, own: {}, on: {}, bag: { juice: 1 }, x: 600, y: 1690, q: 0, kills: {}, down: [], open: [], coins: [], tr: [], won: {}, lose: 0, land: 'meadow', qs: {} });   // q: the meadow's quest, qs: { land: quest } for the others
  /* a save from storage or the server: every field there and of the right kind */
  function fixSave(o) {
    if (!o || typeof o !== 'object' || !o.par) return null;
    const b = newSave(0, null), num = (v, d, lo, hi) => Number.isFinite(+v) && v !== null ? clamp(+v, lo, hi) : d, map = (m, ok) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {}).filter(([k, v]) => ok(k, v))), ids = l => Array.isArray(l) ? [...new Set(l.map(String))].slice(0, 200) : [];
    const s = { v: Math.round(num(o.v, 1, 1, LANDS.length)), n: num(o.n, 1, 1, 1e9), at: num(o.at, 0, 0, 1e15), diff: num(o.diff, 3, 0, 5), par: {} };
    const std = levelPar(3); for (const f of FS) s.par[f] = Math.round(num(o.par[f], std[f], minOf(f), 600000));
    s.lv = Math.round(num(o.lv, 1, 1, MAX_LV)); s.xp = Math.round(num(o.xp, 0, 0, 1e6)); s.gold = Math.round(num(o.gold, 0, 0, 1e6)); s.pts = Math.round(num(o.pts, 0, 0, 99));
    s.sk = map(o.sk, (k, v) => skillById(k) && Number.isInteger(v) && v > 0 && v <= skillById(k).max); s.own = map(o.own, k => gearById(k)); s.on = map(o.on, (k, v) => gearById(v) && gearById(v).slot === k && s.own[v]);
    s.bag = map(o.bag, (k, v) => ITEMS.some(i => i.id === k) && Number.isInteger(v) && v > 0 && v < 1000); s.kills = map(o.kills, (k, v) => MON[k] && Number.isInteger(v)); s.won = map(o.won, () => true);
    s.x = num(o.x, b.x, 0, 1e4); s.y = num(o.y, b.y, 0, 1e4); s.q = Math.round(num(o.q, 0, 0, 9)); s.lose = num(o.lose, 0, 0, 99);
    for (const k of ['down', 'open', 'coins', 'tr']) s[k] = ids(o[k]);
    s.qs = map(o.qs, (k, v) => landById(k) && k !== 'meadow' && landOpen(s, k) && Number.isInteger(v) && v >= 0 && v < 100); s.land = s.qs[o.land] != null ? o.land : 'meadow'; if (o.land && o.land !== s.land) { s.x = b.x; s.y = b.y; }
    s.hp = Math.round(num(o.hp, 40, 1, stats(s).hp)); return s;
  }
  /* which of two copies to keep */
  const newer = (a, b) => !b || (a && (a.v - b.v || a.n - b.n) > 0);
  function stats(s) {
    const t = { hp: 40 + 8 * (s.lv - 1) + 12 * (s.sk.heart || 0), pw: 10 + 2 * (s.lv - 1), gd: 8 * (s.sk.grip || 0), sp: 0, cr: 10 * (s.sk.aim || 0), au: 0 };
    for (const id of Object.values(s.on)) { const g = gearById(id); if (g) for (const k in t) t[k] += g[k] || 0; }
    t.gd = Math.min(60, t.gd); return t;
  }
  function addXp(s, n) { let up = 0; s.xp += n; while (s.lv < MAX_LV && s.xp >= xpNeed(s.lv)) { s.xp -= xpNeed(s.lv); s.lv++; s.pts++; up++; } if (up) s.hp = stats(s).hp; return up; }   // a new level fills the health

  /* ---- a fight ---- */
  const newFight = (s, id) => ({ id, hp: MON[id].hp, max: MON[id].hp, en: 1 + (s.sk.start || 0), streak: 0, jab: 0, slow: false, wind: false, turn: 1, sh: MON[id].shell || 0 });
  const weakOf = b => { const m = MON[b.id]; return b.sh ? '' : m.riddles ? m.riddles[b.rd || 0][0] : m.weak || ''; };
  const enNeed = (s, a) => a.en ? a.en - (s.sk.eye || 0) : 0;
  const puffed = b => !!MON[b.id].puff && b.turn % MON[b.id].puff === 0;
  const angry = b => MON[b.id].boss && b.hp <= b.max / 2;
  /* the monster's time for this turn. r, d: two random numbers 0 to 1 (its mood, and whether it drops a cup) */
  function foeTime(s, b, f, r, d) {
    const m = MON[b.id], t = s.par[f] * m.k * ((m.kf || {})[f] || 1) * (angry(b) ? 0.95 : 1) * (puffed(b) ? 1.3 : 1) * (0.94 + 0.12 * r) * (1 + stats(s).sp / 100) * (b.slow ? 1.4 : 1), drop = m.drops && d < m.drops ? t * 0.15 : 0;
    return { ms: Math.round(t + drop), drop: Math.round(drop) };
  }
  /* what one stack does. run: { ms (with +2), dnf }, foe: the time to beat. Changes b and s.hp; returns what to show. */
  function hit(s, b, atkId, run, foe, r) {
    const a = ATK.find(x => x.id === atkId), t = stats(s), par = s.par[a.f], won = !run.dnf && run.ms <= foe, crit = won && run.ms <= par, e = { won, crit, dmg: 0, twice: false, heal: 0, hurt: 0, blocked: false, wind: false, dead: false, lost: false };
    b.en -= enNeed(s, a); b.slow = false;
    if (!run.dnf) {
      let d = t.pw * a.m * clamp(par / run.ms, 0.6, 1.4);
      if (a.id === 'jab') d *= 1 + 0.12 * (s.sk.quick || 0); if (a.id === 'slam') d *= 1 + 0.12 * (s.sk.heavy || 0); if (a.id === 'wall') d *= 1 + 0.2 * (s.sk.brick || 0); if (a.id === 'storm') d *= 1 + 0.15 * (s.sk.surge || 0);
      if (b.sh) { if (a.id === 'slam') { b.sh--; e.crack = true; } else { d *= 0.5; e.iced = true; } } else
      if (weakOf(b) === a.id) { d *= WEAK; e.weak = true; }
      if (s.sk.streak) d *= 1 + 0.05 * s.sk.streak * Math.min(5, b.streak);
      if (crit) d *= 1.5 + t.cr / 100;
      if (won && a.id === 'jab' && s.sk.double && b.jab >= 1) { d *= 2; e.twice = true; }
      e.dmg = Math.max(1, Math.round(d)); b.hp = Math.max(0, b.hp - e.dmg);
      if (MON[b.id].shell && !b.re && b.hp > 0 && b.hp <= b.max / 2) { b.re = true; b.sh++; e.froze = true; }
    }
    b.jab = won && a.id === 'jab' ? (e.twice ? 0 : b.jab + 1) : 0; b.streak = won ? b.streak + 1 : 0; if (won) b.en = Math.min(MAX_EN, b.en + 1);
    if (a.id === 'tower' && !run.dnf) { const h = Math.min(t.hp - s.hp, Math.round(t.hp * (won ? 0.3 : 0.15) * (1 + 0.2 * (s.sk.breath || 0)))); s.hp += h; e.heal = h; }
    e.dead = b.hp <= 0;
    if (!won && !e.dead) {   // too slow: the monster gets its hit in
      let h = MON[b.id].at * (0.9 + 0.2 * r) * (1 - t.gd / 100); if (a.id === 'wall' && !run.dnf) { h *= 0.25; e.blocked = true; }
      e.hurt = Math.max(1, Math.round(h)); s.hp = Math.max(0, s.hp - e.hurt);
      if (s.hp <= 0 && s.sk.wind && !b.wind) { b.wind = e.wind = true; s.hp = Math.round(t.hp / 3); }
      e.lost = s.hp <= 0;
    }
    b.turn++; return e;
  }
  const goldFor = (s, id, r) => { const g = MON[id].gold; return Math.round((g[0] + (g[1] - g[0]) * r) * (1 + stats(s).au / 100)); };
  const capeOf = s => (gearById(s.on.back) || {}).cape || null;
  const noSlip = s => !!(gearById(s.on.feet) || {}).ice;
  return { noSlip, LANDS, landById, landOpen, newer, WEAK, weakOf, capeOf, puffed, clamp, FS, timeAt, skillOf, LEVELS, levelPar, matchPar, ATK, MON, SLOTS, GEAR, gearById, gearText, RARE, ITEMS, SKILLS, skillById, canLearn, xpNeed, newSave, fixSave, stats, addXp, newFight, enNeed, angry, foeTime, hit, goldFor, MAX_EN };
})();
