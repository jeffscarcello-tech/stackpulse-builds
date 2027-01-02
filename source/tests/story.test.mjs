// Storyline rules (storydata.js) and the land (storyworld.js), without a browser: node source/tests/story.test.mjs
import fs from 'node:fs';
import assert from 'node:assert';
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
globalThis.matchMedia = () => ({ matches: true }); globalThis.addEventListener = () => {};
(0, eval)(src('workers/meta.js').replace(/^export /gm, '') + src('avatar.js') + src('storydata.js') + src('storyart.js') + src('storyworld.js') + ';globalThis.SD=SD;globalThis.BUILT=BUILT;globalThis.SA=SA;globalThis.F=FORMATS;globalThis.BT=BOT_TIMES;');
/* ---- difficulty ---- */
assert.equal(SD.matchPar({}), null); assert.equal(SD.matchPar({ 333: [500] }), null, 'a slip under the limit is no time');
let p = SD.matchPar({ 333: [6000, 6100, 6300, 9000] }); assert.equal(p['333'], 6710, 'the middle of the 3 best plus 10%'); for (const f of SD.FS) assert.ok(p[f] > 0);
const slow = SD.matchPar({ 333: [40000] }), fast = SD.matchPar({ 333: [2200], 363: [2600], 66: [2700], 1101: [2900], cyc: [7000] });
for (const f of SD.FS) { assert.ok(slow[f] > p[f] && p[f] > fast[f], f); }
assert.ok(slow['363'] > 40000, 'someone slower than every bot gets slower monsters everywhere');
assert.equal(SD.matchPar({ 363: [8000] })['363'], 8800); for (let i = 1; i < SD.LEVELS.length; i++) for (const f of SD.FS) assert.ok(SD.levelPar(i + 1)[f] < SD.levelPar(i)[f]);
for (let s = 1; s <= 10; s += .7) assert.ok(Math.abs(SD.skillOf('333', SD.timeAt('333', s)) - s) < .01);
/* ---- saves: anything in, something safe out ---- */
for (const bad of [null, 1, 'x', [], {}, { n: 3 }]) assert.equal(SD.fixSave(bad), null);
let s = SD.fixSave({ par: { 333: 'x' }, lv: 900, hp: -5, gold: 'NaN', sk: { quick: 99, no: 1, grip: 2 }, own: { band: 1, zzz: 1 }, on: { head: 'band', hands: 'band', feet: 'sneaks' }, bag: { juice: 2, bad: 3 }, down: 'x', open: [1, 1, 'c1'], q: 50 });
assert.equal(s.lv, 30); assert.equal(s.hp, 1); assert.equal(s.gold, 0); assert.deepEqual(s.sk, { grip: 2 }); assert.deepEqual(s.own, { band: 1 }); assert.deepEqual(s.on, { head: 'band' }); assert.deepEqual(s.bag, { juice: 2 }); assert.deepEqual(s.open, ['1', 'c1']);
const LANDS = Object.values(BUILT), all = k => LANDS.flatMap(L => L[k].map(t => t.id));
const same = SD.newSave(2, SD.levelPar(2)); assert.deepEqual(SD.fixSave(JSON.parse(JSON.stringify(same))), same, 'a good save comes back unchanged');
assert.ok(JSON.stringify(Object.assign(SD.newSave(0, p), { open: all('things'), coins: all('coins'), down: all('mons'), qs: { dunes: 6, frost: 6 }, kills: Object.fromEntries(Object.keys(SD.MON).map(k => [k, 999])), sk: Object.fromEntries(SD.SKILLS.map(k => [k.id, 1])), own: Object.fromEntries(SD.GEAR.map(g => [g.id, 1])) })).length < 4200, 'a full save fits on the server');
/* a game finished in v0.19 keeps everything, and the next land is open for it */
const v1 = Object.assign(JSON.parse(JSON.stringify(SD.newSave(0, p))), { n: 321, lv: 6, gold: 210, q: 5, won: { jaw: 1, wes: 1 }, own: { grips: 1, wescup: 1 }, on: { charm: 'wescup' }, open: ['c1', 'c2'], tr: ['t1'], x: 600, y: 262 }); delete v1.land; delete v1.qs;
const v2 = SD.fixSave(v1); for (const k of Object.keys(v1)) if (k !== 'hp') assert.deepEqual(v2[k], v1[k], 'kept: ' + k); assert.equal(v2.land, 'meadow'); assert.deepEqual(v2.qs, {}); assert.ok(SD.landOpen(v2, 'dunes') && !SD.landOpen(SD.newSave(0, p), 'dunes')); assert.ok(!SD.landOpen(v2, 'frost') && SD.landOpen(Object.assign({}, v2, { won: { wes: 1, pete: 1 } }), 'frost') && !SD.landOpen(v2, 'ember'));
/* in the dunes: the save stays there, but never somewhere that isn't open */
const inD = Object.assign({}, v2, { v: 2, land: 'dunes', qs: { dunes: 3 }, n: 330 }); assert.deepEqual(SD.fixSave(inD), Object.assign({}, inD, { hp: SD.fixSave(inD).hp })); assert.equal(SD.fixSave(Object.assign({}, inD, { won: {} })).land, 'meadow'); assert.equal(SD.fixSave(Object.assign({}, inD, { land: 'zzz' })).land, 'meadow');
/* a phone with an older app can't win over a game that is in a later land */
assert.ok(SD.newer(inD, v2) && SD.newer(inD, Object.assign({}, v2, { n: 9999 })) && !SD.newer(Object.assign({}, v2, { n: 9999 }), inD)); assert.ok(SD.newer(v2, null) && !SD.newer(null, v2) && !SD.newer(v2, v2));
/* a game finished in v0.21 keeps everything, and v goes up with each land, so the app from before a land never wins over it */
const inF = Object.assign({}, inD, { v: 3, land: 'frost', qs: { dunes: 6, frost: 2 }, won: { jaw: 1, wes: 1, cuphinx: 1, pete: 1 }, kills: { icicup: 2 }, x: 800, y: 1600 }); assert.deepEqual(SD.fixSave(inF), Object.assign({}, inF, { hp: SD.fixSave(inF).hp })); assert.equal(SD.fixSave(Object.assign({}, inF, { v: 99 })).v, SD.LANDS.length, 'a land this app does not know lowers v'); assert.ok(SD.newer(inF, Object.assign({}, inD, { n: 99999 })));
/* ---- fights ---- */
s = SD.newSave(0, p); let b = SD.newFight(s, 'slosh'), e = SD.hit(s, b, 'jab', { ms: 6000 }, 9000, .5);
assert.ok(e.won && e.crit && e.dmg > 14 && !e.hurt); assert.equal(b.en, 2); e = SD.hit(s, b, 'jab', { ms: 12000 }, 9000, .5); assert.ok(!e.won && e.dmg > 0 && e.hurt === 8 && s.hp === 32); assert.equal(b.streak, 0);
e = SD.hit(s, b, 'jab', { ms: 0, dnf: true }, 9000, .5); assert.ok(e.dmg === 0 && e.hurt > 0);
b = SD.newFight(s, 'wes'); e = SD.hit(s, b, 'wall', { ms: 20000 }, 9000, .5); assert.ok(e.blocked && e.hurt < 5); s.hp = 10; e = SD.hit(s, b, 'tower', { ms: 7000 }, 12000, .5); assert.equal(e.heal, 12);
s.sk = { quick: 2, double: 1 }; b = SD.newFight(s, 'wes'); assert.ok(!SD.hit(s, b, 'jab', { ms: 7000 }, 9000, 0).twice); assert.ok(SD.hit(s, b, 'jab', { ms: 7000 }, 9000, 0).twice); assert.ok(!SD.hit(s, b, 'jab', { ms: 7000 }, 9000, 0).twice);
s.sk = { grip: 2, wind: 1 }; s.hp = 3; b = SD.newFight(s, 'wes'); e = SD.hit(s, b, 'jab', { ms: 30000 }, 9000, 0); assert.ok(e.wind && !e.lost && s.hp > 10); s.hp = 3; e = SD.hit(s, b, 'jab', { ms: 30000 }, 9000, 0); assert.ok(e.lost && s.hp === 0, 'only once a fight');
s = SD.newSave(0, p); assert.equal(SD.canLearn(s, 'quick'), 'Needs a skill point'); s.pts = 1; assert.equal(SD.canLearn(s, 'quick'), ''); assert.match(SD.canLearn(s, 'double'), /Quick Hands\s2/); assert.match(SD.canLearn(s, 'eye'), /level 5/);
assert.equal(SD.addXp(s, 50 + 80 + 1), 2); assert.equal(s.lv, 3); assert.equal(s.xp, 1); assert.equal(s.pts, 3); assert.equal(s.hp, SD.stats(s).hp);
/* weak spots, riddles, and Pete's tall towers */
s = SD.newSave(0, p); for (const [id, m] of Object.entries(SD.MON)) { b = SD.newFight(s, id); for (const a of ['jab', 'slam', 'wall', 'tower']) { const c = SD.newFight(s, id), q = SD.newSave(0, p); q.hp = 30; e = SD.hit(q, c, a, { ms: 1e9 }, 9000, 0); assert.equal(!!e.weak, SD.weakOf(b) === a, id + ' ' + a); } if (m.riddles) m.riddles.forEach((r, i) => assert.equal(SD.weakOf({ id, rd: i }), r[0])); }
assert.ok(SD.foeTime(s, SD.newFight(s, 'pete'), '66', .5, 1).ms / p['66'] < SD.foeTime(s, SD.newFight(s, 'pete'), '333', .5, 1).ms / p['333']);
s.sk = { start: 2 }; assert.equal(SD.newFight(s, 'slosh').en, 3); for (const k of SD.SKILLS) if (k.need) assert.ok(SD.skillById(k.need[0])); assert.equal(new Set(SD.GEAR.map(g => g.id)).size, SD.GEAR.length);
/* ice on the Mugmoth: half damage until Power Slam has cracked it, and it freezes again once at half health */
s = SD.newSave(0, p); s.hp = 30; b = SD.newFight(s, 'mugmoth'); assert.equal(b.sh, 2); e = SD.hit(s, b, 'jab', { ms: p['333'] + 1 }, 1e9, 0); assert.ok(e.iced && e.dmg === 5 && !e.weak); e = SD.hit(s, b, 'slam', { ms: p['363'] + 1 }, 1e9, 0); assert.ok(e.crack && e.dmg === 14 && b.sh === 1); SD.hit(s, b, 'slam', { ms: p['363'] + 1 }, 1e9, 0); assert.equal(b.sh, 0); assert.ok(SD.hit(s, b, 'wall', { ms: p['66'] + 1 }, 1e9, 0).weak);
b.hp = b.max / 2 + 1; e = SD.hit(s, b, 'jab', { ms: p['333'] + 1 }, 1e9, 0); assert.ok(e.froze && b.sh === 1); SD.hit(s, b, 'slam', { ms: p['363'] + 1 }, 1e9, 0); e = SD.hit(s, b, 'slam', { ms: p['363'] + 1 }, 1e9, 0); assert.ok(!e.froze && b.sh === 0, 'only once');
/* Skye is out of breath every third turn */
b = SD.newFight(s, 'skye'); const sky = [1, 2, 3, 4, 5, 6].map(n => { b.turn = n; return SD.foeTime(s, b, '363', .5, 1).ms; }); assert.ok(sky[2] > sky[0] * 1.25 && sky[5] === sky[2] && sky[3] === sky[0]); assert.ok(SD.hit(s, Object.assign(SD.newFight(s, 'skye'), { en: 5 }), 'storm', { ms: p.cyc }, 1e9, 0).weak);
{ const a = SD.stats(s); s.sk = { heart: 2, aim: 1 }; assert.equal(SD.stats(s).hp, a.hp + 24); assert.equal(SD.stats(s).cr, 10); }
/* the same story for a slow and a fast player: how often each kind of monster is beaten by someone stacking at their usual speed */
for (const par of [slow, p, fast]) for (const [id, lo, hi] of [['slosh', .95, 1], ['wobblet', .8, 1], ['jaw', .6, 1], ['wes', .5, .97], ['cupcrab', .8, 1], ['mummug', .7, 1], ['cuphinx', .55, 1], ['pete', .5, .97], ['icicup', .8, 1], ['yettle', .7, 1], ['mugmoth', .55, 1], ['skye', .3, .97]]) { let w = 0; const q = SD.newSave(0, par), n = 4000; for (let i = 0; i < n; i++) { const usual = par['333'] / 1.1 * (1.03 + .27 * Math.random() * (.5 + Math.random())); if (usual <= SD.foeTime(q, SD.newFight(q, id), '333', Math.random(), Math.random()).ms) w++; } assert.ok(w / n >= lo && w / n <= hi, id + ' ' + w / n); }
/* ---- the lands: everything can be walked to from every way in, and the far side only past the guard ---- */
for (const L of LANDS) {
  const reach = (won, at) => { const S = 10, seen = new Set(), q = [at], k = (x, y) => x + ',' + y; seen.add(k(...at)); const sv = { won }; while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { const a = x + dx, c = y + dy; if (!seen.has(k(a, c)) && !L.blocked(a, c, sv)) { seen.add(k(a, c)); q.push([a, c]); } } } return (t, d) => [...seen].some(v => { const [x, y] = v.split(',').map(Number); return Math.hypot(t.x - x, t.y - y) < d; }); };
  const won = { [L.guard.id]: 1 }, before = reach({}, L.start), after = reach(won, L.start); for (const at of [L.start, L.wake]) assert.ok(!L.blocked(...at, { won: {} }), L.id + ' ' + at); for (const at of Object.values(L.from)) { assert.ok(!L.blocked(...at, { won })); assert.ok(after({ x: at[0], y: at[1] }, 12), 'in from the gate'); }
  for (const t of L.things) { const d = { fountain: 90, boss: 70, gate: 80 }[t.k] || 48; assert.ok(after(t, d), L.id + ': walk to ' + t.id); assert.equal(before(t, d), t.y > 480, t.id + ' before the guard is beaten'); }
  for (const t of [...L.coins, ...L.mons]) { assert.ok(after(t, 20), L.id + ': walk to ' + t.id); assert.ok(!L.blocked(t.x, t.y, { won }), t.id + ' stands free'); }
  assert.ok(SD.landById(L.id) && SD.MON[L.guard.id].guard && SD.MON[L.boss.id].boss); for (const m of L.mons) assert.ok(SD.MON[m.t] && SA.MB[m.t]); for (const t of L.things) if (t.gear) assert.ok(SD.gearById(t.gear)); for (const t of L.things) if (t.to && BUILT[t.to]) assert.ok(BUILT[t.to].from[L.id], 'a way back in');
}
{ const ids = LANDS.flatMap(L => [...L.things, ...L.coins, ...L.mons].map(t => t.id)); assert.equal(new Set(ids).size, ids.length, 'ids are unique over all lands'); }
for (const g of [...SD.GEAR, ...SD.ITEMS]) assert.ok(SA.icon(g.id).length > 130, 'a picture of ' + g.id);
console.log('story tests: all passed (' + LANDS.map(L => L.id + ' ' + L.trees.length + ' trees').join(', ') + ')');
