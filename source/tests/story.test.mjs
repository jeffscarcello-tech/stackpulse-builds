// Storyline rules (storydata.js) and the land (storyworld.js), without a browser: node source/tests/story.test.mjs
import fs from 'node:fs';
import assert from 'node:assert';
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
globalThis.matchMedia = () => ({ matches: true }); globalThis.addEventListener = () => {};
(0, eval)(src('workers/meta.js').replace(/^export /gm, '') + src('avatar.js') + src('storydata.js') + src('storyart.js') + src('storyworld.js') + ';globalThis.SD=SD;globalThis.LAND=LAND;globalThis.SA=SA;globalThis.F=FORMATS;globalThis.BT=BOT_TIMES;');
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
const same = SD.newSave(2, SD.levelPar(2)); assert.deepEqual(SD.fixSave(JSON.parse(JSON.stringify(same))), same, 'a good save comes back unchanged');
assert.ok(JSON.stringify(Object.assign(SD.newSave(0, p), { open: LAND.things.map(t => t.id), coins: LAND.coins.map(t => t.id), down: LAND.mons.map(t => t.id), own: Object.fromEntries(SD.GEAR.map(g => [g.id, 1])) })).length < 3000, 'a full save fits on the server');
/* ---- fights ---- */
s = SD.newSave(0, p); let b = SD.newFight(s, 'slosh'), e = SD.hit(s, b, 'jab', { ms: 6000 }, 9000, .5);
assert.ok(e.won && e.crit && e.dmg > 14 && !e.hurt); assert.equal(b.en, 2); e = SD.hit(s, b, 'jab', { ms: 12000 }, 9000, .5); assert.ok(!e.won && e.dmg > 0 && e.hurt === 8 && s.hp === 32); assert.equal(b.streak, 0);
e = SD.hit(s, b, 'jab', { ms: 0, dnf: true }, 9000, .5); assert.ok(e.dmg === 0 && e.hurt > 0);
b = SD.newFight(s, 'wes'); e = SD.hit(s, b, 'wall', { ms: 20000 }, 9000, .5); assert.ok(e.blocked && e.hurt < 5); s.hp = 10; e = SD.hit(s, b, 'tower', { ms: 7000 }, 12000, .5); assert.equal(e.heal, 12);
s.sk = { quick: 2, double: 1 }; b = SD.newFight(s, 'wes'); assert.ok(!SD.hit(s, b, 'jab', { ms: 7000 }, 9000, 0).twice); assert.ok(SD.hit(s, b, 'jab', { ms: 7000 }, 9000, 0).twice); assert.ok(!SD.hit(s, b, 'jab', { ms: 7000 }, 9000, 0).twice);
s.sk = { grip: 2, wind: 1 }; s.hp = 3; b = SD.newFight(s, 'wes'); e = SD.hit(s, b, 'jab', { ms: 30000 }, 9000, 0); assert.ok(e.wind && !e.lost && s.hp > 10); s.hp = 3; e = SD.hit(s, b, 'jab', { ms: 30000 }, 9000, 0); assert.ok(e.lost && s.hp === 0, 'only once a fight');
s = SD.newSave(0, p); assert.equal(SD.canLearn(s, 'quick'), 'Needs a skill point'); s.pts = 1; assert.equal(SD.canLearn(s, 'quick'), ''); assert.match(SD.canLearn(s, 'double'), /Quick Hands\s2/); assert.match(SD.canLearn(s, 'eye'), /level 5/);
assert.equal(SD.addXp(s, 50 + 80 + 1), 2); assert.equal(s.lv, 3); assert.equal(s.xp, 1); assert.equal(s.pts, 3); assert.equal(s.hp, SD.stats(s).hp);
/* the same story for a slow and a fast player: how often each kind of monster is beaten by someone stacking at their usual speed */
for (const par of [slow, p, fast]) for (const [id, lo, hi] of [['slosh', .95, 1], ['wobblet', .8, 1], ['jaw', .6, 1], ['wes', .5, .97]]) { let w = 0; const q = SD.newSave(0, par), n = 4000; for (let i = 0; i < n; i++) { const usual = par['333'] / 1.1 * (1.03 + .27 * Math.random() * (.5 + Math.random())); if (usual <= SD.foeTime(q, SD.newFight(q, id), '333', Math.random(), Math.random()).ms) w++; } assert.ok(w / n >= lo && w / n <= hi, id + ' ' + w / n); }
/* ---- the land: everything can be walked to from the start, and the far side only past Stackjaw ---- */
const reach = won => { const S = 10, seen = new Set(), q = [[600, 1690]], k = (x, y) => x + ',' + y; seen.add(k(600, 1690)); const sv = { won }; while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { const a = x + dx, c = y + dy; if (!seen.has(k(a, c)) && !LAND.blocked(a, c, sv)) { seen.add(k(a, c)); q.push([a, c]); } } } return (t, d) => [...seen].some(v => { const [x, y] = v.split(',').map(Number); return Math.hypot(t.x - x, t.y - y) < d; }); };
const before = reach({}), after = reach({ jaw: 1 }); assert.ok(!LAND.blocked(600, 1690, { won: {} }));
for (const t of LAND.things) { const d = t.k === 'fountain' ? 90 : t.k === 'boss' ? 70 : 48; assert.ok(after(t, d), 'walk to ' + t.id); assert.equal(before(t, d), t.y > 480, t.id + ' before the bridge opens'); }
for (const t of [...LAND.coins, ...LAND.mons]) { assert.ok(after(t, 20), 'walk to ' + t.id); assert.ok(!LAND.blocked(t.x, t.y, { won: { jaw: 1 } }), t.id + ' stands free'); }
assert.equal(new Set([...LAND.things, ...LAND.coins, ...LAND.mons].map(t => t.id)).size, LAND.things.length + LAND.coins.length + LAND.mons.length, 'ids are unique');
console.log('story tests: all passed (' + LAND.trees.length + ' trees, ' + LAND.rocks.length + ' rocks)');
