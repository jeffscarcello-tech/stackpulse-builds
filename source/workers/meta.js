/* StackPulse shared rules: formats, achievements, XP, levels and avatar unlocks.
   Read by BOTH the site Worker (which decides what is earned) and the app (which shows progress).
   Ids are permanent: never rename or reuse one, add new ones at the end. */

export const FORMATS = [
  { id: '333', name: '3-3-3', cups: '9 cups', min: 1000 },
  { id: '363', name: '3-6-3', cups: '12 cups', min: 1400 },
  { id: '66', name: '6-6', cups: '12 cups', min: 1000 },
  { id: '1101', name: '1-10-1', cups: '12 cups', min: 1000 },
  { id: 'cyc', name: 'Cycle', cups: '12 cups', min: 4000 },
  { id: 'free', name: 'Practice', cups: 'any', min: 0 }
];
export const BOARD_FORMATS = ['333', '363', '66', '1101', 'cyc'];
export const MAX_RUN_MS = 10 * 60 * 1000;

/* st (player stats the server keeps): runs, days, streak, bestStreak, pbs, best{f:ms}, fmts{f:n}, today (runs today), hr (local hour of this run),
   ao5{f:ms}, rank{f:n} (best all-time rank), clean (runs in a row with no +2/DNF),
   races, raceWins, raceRow (wins in a row now), bestRow, bots{id:wins}, wonF{f:wins} (race wins per pattern), close (wins by less than CLOSE_MS),
   game (the cup, boss battle or Survival being played), cups{id:wins}, boss{bot id:wins}, surv{f:best rounds}, daily{day,n,parts,done}, dailies (done), ghosts (wins over their own best time), chals (friends' challenges won), gear{cups,table,dance} */
export const CLOSE_MS = 500;
const sub = (f, s) => st => st.best && st.best[f] != null && st.best[f] < s * 1000;
const subP = (f, s) => st => st.best && st.best[f] != null ? [st.best[f] < s * 1000 ? 1 : 0, 1] : [0, 1];
const cnt = (k, n) => ({ test: st => (st[k] || 0) >= n, prog: st => [Math.min(st[k] || 0, n), n] });
const fmtTry = f => ({ test: st => (st.fmts && st.fmts[f] || 0) > 0, prog: st => [Math.min(st.fmts && st.fmts[f] || 0, 1), 1] });
const rankAny = n => ({ test: st => Object.values(st.rank || {}).some(r => r > 0 && r <= n), prog: st => [Object.values(st.rank || {}).some(r => r > 0 && r <= n) ? 1 : 0, 1] });
const inMap = (k, id) => ({ test: st => !!(st[k] && st[k][id]), prog: st => [st[k] && st[k][id] ? 1 : 0, 1] });
const topOf = o => Math.max(0, ...Object.values(o || {}));
const survTo = n => ({ test: st => topOf(st.surv) >= n, prog: st => [Math.min(topOf(st.surv), n), n] });
const beat = id => ({ test: st => !!(st.bots && st.bots[id]), prog: st => [st.bots && st.bots[id] ? 1 : 0, 1] });
export const botsBeaten = st => Object.values(st.bots || {}).filter(n => n > 0).length;
const beatenBefore = st => botsBeaten(st) - (st.bots && st.bots[14] ? 1 : 0);   // everyone except Alpha Rizzler
const wonIn = st => BOARD_FORMATS.filter(f => st.wonF && st.wonF[f] > 0).length;

export const ACH = [
  Object.assign({ id: 'first_run', icon: '🥤', name: 'First stack', desc: 'Finish your first timed run', xp: 25 }, cnt('runs', 1)),
  Object.assign({ id: 'runs_10', icon: '🔟', name: 'Warming up', desc: 'Finish 10 runs', xp: 50 }, cnt('runs', 10)),
  Object.assign({ id: 'runs_50', icon: '💪', name: 'Stacker', desc: 'Finish 50 runs', xp: 100 }, cnt('runs', 50)),
  Object.assign({ id: 'runs_100', icon: '💯', name: 'Century', desc: 'Finish 100 runs', xp: 150 }, cnt('runs', 100)),
  Object.assign({ id: 'runs_500', icon: '🏗', name: 'Cup machine', desc: 'Finish 500 runs', xp: 300 }, cnt('runs', 500)),
  Object.assign({ id: 'runs_1000', icon: '🏛', name: 'Legend', desc: 'Finish 1,000 runs', xp: 500 }, cnt('runs', 1000)),
  Object.assign({ id: 'fmt_333', icon: '🔺', name: '3-3-3', desc: 'Log a 3-3-3 time', xp: 25 }, fmtTry('333')),
  Object.assign({ id: 'fmt_363', icon: '🔶', name: '3-6-3', desc: 'Log a 3-6-3 time', xp: 25 }, fmtTry('363')),
  Object.assign({ id: 'fmt_cyc', icon: '🔄', name: 'Full cycle', desc: 'Log a Cycle time', xp: 50 }, fmtTry('cyc')),
  { id: 'all3', icon: '🎯', name: 'All-rounder', desc: 'Log a time in 3-3-3, 3-6-3 and Cycle', xp: 75,
    test: st => ['333', '363', 'cyc'].every(f => (st.fmts && st.fmts[f] || 0) > 0), prog: st => [['333', '363', 'cyc'].filter(f => (st.fmts && st.fmts[f] || 0) > 0).length, 3] },
  { id: 's333_5', icon: '⚡', name: '3-3-3 under 5', desc: '3-3-3 in under 5 seconds', xp: 50, test: sub('333', 5), prog: subP('333', 5) },
  { id: 's333_3', icon: '⚡', name: '3-3-3 under 3', desc: '3-3-3 in under 3 seconds', xp: 100, test: sub('333', 3), prog: subP('333', 3) },
  { id: 's333_2', icon: '🔥', name: '3-3-3 under 2', desc: '3-3-3 in under 2 seconds', xp: 250, test: sub('333', 2), prog: subP('333', 2) },
  { id: 's363_6', icon: '⚡', name: '3-6-3 under 6', desc: '3-6-3 in under 6 seconds', xp: 50, test: sub('363', 6), prog: subP('363', 6) },
  { id: 's363_4', icon: '⚡', name: '3-6-3 under 4', desc: '3-6-3 in under 4 seconds', xp: 100, test: sub('363', 4), prog: subP('363', 4) },
  { id: 's363_3', icon: '🔥', name: '3-6-3 under 3', desc: '3-6-3 in under 3 seconds', xp: 250, test: sub('363', 3), prog: subP('363', 3) },
  { id: 'scyc_20', icon: '⚡', name: 'Cycle under 20', desc: 'Cycle in under 20 seconds', xp: 50, test: sub('cyc', 20), prog: subP('cyc', 20) },
  { id: 'scyc_12', icon: '⚡', name: 'Cycle under 12', desc: 'Cycle in under 12 seconds', xp: 100, test: sub('cyc', 12), prog: subP('cyc', 12) },
  { id: 'scyc_8', icon: '🔥', name: 'Cycle under 8', desc: 'Cycle in under 8 seconds', xp: 250, test: sub('cyc', 8), prog: subP('cyc', 8) },
  Object.assign({ id: 'pb_5', icon: '📈', name: 'Getting faster', desc: 'Beat your best time 5 times', xp: 75 }, cnt('pbs', 5)),
  Object.assign({ id: 'pb_25', icon: '🚀', name: 'Always improving', desc: 'Beat your best time 25 times', xp: 200 }, cnt('pbs', 25)),
  Object.assign({ id: 'streak_3', icon: '📅', name: '3-day streak', desc: 'Stack 3 days in a row', xp: 50 }, { test: st => (st.bestStreak || 0) >= 3, prog: st => [Math.min(st.bestStreak || 0, 3), 3] }),
  Object.assign({ id: 'streak_7', icon: '🗓', name: 'Week streak', desc: 'Stack 7 days in a row', xp: 150 }, { test: st => (st.bestStreak || 0) >= 7, prog: st => [Math.min(st.bestStreak || 0, 7), 7] }),
  Object.assign({ id: 'streak_30', icon: '🏆', name: 'Month streak', desc: 'Stack 30 days in a row', xp: 500 }, { test: st => (st.bestStreak || 0) >= 30, prog: st => [Math.min(st.bestStreak || 0, 30), 30] }),
  Object.assign({ id: 'days_10', icon: '☀️', name: 'Regular', desc: 'Stack on 10 different days', xp: 100 }, cnt('days', 10)),
  Object.assign({ id: 'day_25', icon: '🌀', name: 'Big session', desc: 'Finish 25 runs in one day', xp: 75 }, { test: st => (st.today || 0) >= 25, prog: st => [Math.min(st.today || 0, 25), 25] }),
  { id: 'early', icon: '🌅', name: 'Early bird', desc: 'Finish a run before 7 AM', xp: 25, test: st => st.hr != null && st.hr < 7, prog: st => [st.hr != null && st.hr < 7 ? 1 : 0, 1] },
  { id: 'night', icon: '🌙', name: 'Night owl', desc: 'Finish a run after 9 PM', xp: 25, test: st => st.hr != null && st.hr >= 21, prog: st => [st.hr != null && st.hr >= 21 ? 1 : 0, 1] },
  Object.assign({ id: 'clean_20', icon: '✨', name: 'Clean stacker', desc: '20 runs in a row with no +2 or DNF', xp: 75 }, { test: st => (st.bestClean || 0) >= 20, prog: st => [Math.min(st.bestClean || 0, 20), 20] }),
  { id: 'ao5_333_4', icon: '🎚', name: 'Steady 3-3-3', desc: 'Average of 5 under 4 seconds in 3-3-3', xp: 100, test: st => st.ao5 && st.ao5['333'] != null && st.ao5['333'] < 4000, prog: st => [st.ao5 && st.ao5['333'] != null && st.ao5['333'] < 4000 ? 1 : 0, 1] },
  Object.assign({ id: 'top10', icon: '🥉', name: 'Top 10', desc: 'Reach the top 10 on an all-time board', xp: 150 }, rankAny(10)),
  Object.assign({ id: 'top3', icon: '🥈', name: 'Podium', desc: 'Reach the top 3 on an all-time board', xp: 300 }, rankAny(3)),
  Object.assign({ id: 'rank1', icon: '👑', name: 'Number one', desc: 'Hold first place on an all-time board', xp: 500 }, rankAny(1)),
  Object.assign({ id: 'fmt_66', icon: '🔷', name: '6-6', desc: 'Log a 6-6 time', xp: 25 }, fmtTry('66')),
  Object.assign({ id: 'fmt_1101', icon: '🗼', name: '1-10-1', desc: 'Log a 1-10-1 time', xp: 25 }, fmtTry('1101')),
  Object.assign({ id: 'bot_1', icon: '🤖', name: 'First victory', desc: 'Win a race against a bot', xp: 25 }, cnt('raceWins', 1)),
  Object.assign({ id: 'bot_5', icon: '👊', name: 'Bot basher', desc: 'Beat 5 different bots', xp: 100 }, { test: st => botsBeaten(st) >= 5, prog: st => [Math.min(botsBeaten(st), 5), 5] }),
  Object.assign({ id: 'race_25', icon: '🏁', name: 'Racer', desc: 'Win 25 races against bots', xp: 150 }, cnt('raceWins', 25)),
  Object.assign({ id: 'race_row5', icon: '🎳', name: 'Hot streak', desc: 'Win 5 bot races in a row', xp: 75 }, cnt('bestRow', 5)),
  Object.assign({ id: 'race_all5', icon: '🧩', name: 'Pattern master', desc: 'Win a bot race in all 5 patterns', xp: 150 }, { test: st => wonIn(st) >= 5, prog: st => [wonIn(st), 5] }),
  Object.assign({ id: 'race_close3', icon: '📸', name: 'Photo finish', desc: 'Win 3 bot races by less than half a second', xp: 150 }, cnt('close', 3)),
  Object.assign({ id: 'race_row10', icon: '☄️', name: 'Unstoppable', desc: 'Win 10 bot races in a row', xp: 200 }, cnt('bestRow', 10)),
  Object.assign({ id: 'bot_12', icon: '🥷', name: 'Bot hunter', desc: 'Beat 12 different bots', xp: 200 }, { test: st => botsBeaten(st) >= 12, prog: st => [Math.min(botsBeaten(st), 12), 12] }),
  Object.assign({ id: 'beat_zap', icon: '🔌', name: 'Unplugged', desc: 'Beat ZAP-9000', xp: 200 }, beat(11)),
  Object.assign({ id: 'beat_orion', icon: '🌌', name: 'Overlord down', desc: 'Beat Overlord Orion', xp: 250 }, beat(12)),
  Object.assign({ id: 'daily_1', icon: '📅', name: 'Daily player', desc: 'Finish a daily challenge', xp: 50 }, cnt('dailies', 1)),
  Object.assign({ id: 'daily_7', icon: '🗓️', name: 'Daily regular', desc: 'Finish 7 daily challenges', xp: 200 }, cnt('dailies', 7)),
  Object.assign({ id: 'daily_30', icon: '🌞', name: 'Daily legend', desc: 'Finish 30 daily challenges', xp: 600 }, cnt('dailies', 30)),
  Object.assign({ id: 'ghost_1', icon: '👻', name: 'Ghost buster', desc: 'Beat your own ghost', xp: 50 }, cnt('ghosts', 1)),
  Object.assign({ id: 'ghost_10', icon: '🫥', name: 'Ghost hunter', desc: 'Beat your own ghost 10 times', xp: 250 }, cnt('ghosts', 10)),
  Object.assign({ id: 'cup_bronze', icon: '🥉', name: 'Bronze Cup', desc: 'Win the Bronze Cup', xp: 100 }, inMap('cups', 'bronze')),
  Object.assign({ id: 'cup_silver', icon: '🥈', name: 'Silver Cup', desc: 'Win the Silver Cup', xp: 250 }, inMap('cups', 'silver')),
  Object.assign({ id: 'cup_gold', icon: '🥇', name: 'Gold Cup', desc: 'Win the Gold Cup', xp: 500 }, inMap('cups', 'gold')),
  Object.assign({ id: 'cup_alpha', icon: '🏆', name: 'Alpha Cup', desc: 'Win the Alpha Cup', xp: 1000 }, inMap('cups', 'alpha')),
  Object.assign({ id: 'boss_1', icon: '👾', name: 'Boss beater', desc: 'Win a boss battle', xp: 250 }, { test: st => topOf(st.boss) > 0, prog: st => [topOf(st.boss) > 0 ? 1 : 0, 1] }),
  Object.assign({ id: 'boss_alpha', icon: '🐲', name: 'Alpha down', desc: 'Win the boss battle against Alpha Rizzler', xp: 1000 }, inMap('boss', 14)),
  Object.assign({ id: 'surv_5', icon: '🛡️', name: 'Survivor', desc: 'Clear 5 rounds of Survival', xp: 75 }, survTo(5)),
  Object.assign({ id: 'surv_10', icon: '⛰️', name: 'Hard to stop', desc: 'Clear 10 rounds of Survival', xp: 200 }, survTo(10)),
  Object.assign({ id: 'surv_15', icon: '🌋', name: 'Last one standing', desc: 'Clear 15 rounds of Survival', xp: 500 }, survTo(15)),
  Object.assign({ id: 'chal_1', icon: '⚔️', name: 'Challenger', desc: 'Win a friend’s challenge', xp: 100 }, cnt('chals', 1)),
  Object.assign({ id: 'alpha_ready', icon: '⚔️', name: 'Final challenger', desc: 'Beat all 20 other bots', xp: 300 }, { test: st => beatenBefore(st) >= BOTS.length - 1, prog: st => [beatenBefore(st), BOTS.length - 1] }),
  Object.assign({ id: 'beat_alpha', icon: '🐺', name: 'Rizz Slayer', desc: 'Beat the Alpha Rizzler', xp: 1000 }, beat(14))
];

/* XP: every run counts, clean runs and new bests count more. Level 2 needs 200 XP, and each level after needs 100 more than the one before. */
export const XP_RUN = 10, XP_CLEAN = 5, XP_PB = 25, XP_DAY = 10;
export function levelFor(xp) { let lv = 1, need = 200, left = xp || 0; while (left >= need) { left -= need; lv++; need += 100; } return { level: lv, into: left, need }; }
export const LEVEL_NAMES = ['Rookie', 'Stacker', 'Speedster', 'Cup Captain', 'Pyramid Pro', 'Cycle Star', 'Stack Master', 'Grand Stacker', 'Legend'];
export const levelName = lv => LEVEL_NAMES[Math.min(LEVEL_NAMES.length - 1, Math.floor((lv - 1) / 3))];

/* Avatar unlocks (cosmetic only). key/value match the avatar look; ach is what earns it. The server refuses a locked look. */
export const UNLOCKS = [
  { key: 'hairColor', value: 9, ach: 'runs_10' },    // Pink hair
  { key: 'hairColor', value: 10, ach: 'all3' },      // Purple hair
  { key: 'hairColor', value: 11, ach: 'streak_3' },  // Blue hair
  { key: 'hairColor', value: 12, ach: 'pb_5' },      // Teal hair
  { key: 'hairColor', value: 13, ach: 'runs_50' },   // Green hair
  { key: 'hairColor', value: 14, ach: 's333_3' },    // Red hair
  { key: 'glasses', value: 'sun', ach: 's333_5' },   // Shades
  { key: 'glasses', value: 'heart', ach: 'days_10' },// Heart glasses
  { key: 'acc', value: 'phones', ach: 'fmt_cyc' },   // Headphones
  { key: 'acc', value: 'cap', ach: 'runs_100' },     // Cap
  { key: 'top', value: 'jersey', ach: 'streak_7' },  // Jersey
  { key: 'acc', value: 'crown', ach: 'beat_alpha' }  // Crown
];
export const lockFor = (key, value) => UNLOCKS.find(u => u.key === key && u.value === value) || null;
export const lookLockedBy = (look, earned) => { for (const u of UNLOCKS) if (look && look[u.key] === u.value && !(earned && earned[u.ach])) return u.ach; return null; };


/* ---------- bots to race ----------
   id is permanent (wins and unlocks point to it): never renumber or reuse one. Listed easiest first.
   s = skill 1 to 10; at = skill in one pattern when it differs; fum = chance of dropping a cup; wob = how much the time varies;
   ach = the trophy that unlocks the bot (none = free); also = an older unlock that still works, so nobody loses a bot they had. */
const L = (body, skin, hairStyle, hairColor, eyes, top, topColor, more) => Object.assign({ body, skin, hairStyle, hairColor, eyes, glasses: 'none', height: 'average', top, topColor, bottom: 'pants', pants: 2, acc: 'none', accColor: 1, freckles: false, num: 7 }, more || {});
export const BOTS = [
  { id: 1, name: 'Sleepy Sam', title: 'The Snoozer', s: 1, fum: 0.15, wob: 0.12, blurb: 'Yawns between cups. Great for your first race.', look: L('boy', 1, 'messy', 2, 4, 'hoodie', 11, { acc: 'beanie', accColor: 6 }) },
  { id: 2, name: 'Wobbly Wes', title: 'The Cup Dropper', s: 2, fum: 0.4, wob: 0.14, blurb: 'Not slow, just clumsy. Drops a cup a lot.', look: L('boy', 3, 'curly', 5, 3, 'tee', 4, { glasses: 'round', freckles: true }) },
  { id: 3, name: 'Casual Cleo', title: 'The Chill One', s: 3, fum: 0.12, wob: 0.09, blurb: 'Relaxed and steady. Keeps you honest.', look: L('girl', 4, 'wavy', 1, 2, 'tee', 7, { acc: 'phones', accColor: 0 }) },
  { id: 4, name: 'Quick Quinn', title: 'The Sprinter', s: 4, fum: 0.12, wob: 0.09, ach: 'runs_10', blurb: 'Light hands and gaining speed.', look: L('girl', 2, 'ponytail', 5, 3, 'jersey', 3, { acc: 'headband', accColor: 0, num: 4 }) },
  { id: 15, name: 'Steady Eddie', title: 'The Metronome', s: 4.6, fum: 0, wob: 0.03, ach: 'runs_50', blurb: 'Same speed, every time. Tick, tock.', look: L('boy', 2, 'sidepart', 3, 0, 'tee', 11, { glasses: 'round' }) },
  { id: 5, name: 'Pyramid Pete', title: 'The Tower Builder', s: 5, at: { '333': 4.2, '66': 5.8, '1101': 6.2 }, fum: 0.1, wob: 0.08, ach: 'fmt_1101', blurb: 'Loves tall stacks. Weaker at 3-3-3.', look: L('boy', 5, 'flattop', 0, 0, 'hoodie', 4, { glasses: 'square' }) },
  { id: 16, name: 'Rocket Rosa', title: 'The All-Rounder', s: 5.3, at: { '66': 5.6, '363': 5.5 }, fum: 0.1, wob: 0.07, ach: 'race_all5', blurb: 'Good at every pattern. No weak spots.', look: L('girl', 3, 'halfup', 14, 2, 'hoodie', 13, { freckles: true }) },
  { id: 6, name: 'Turbo Tess', title: 'The Daredevil', s: 5.6, fum: 0.2, wob: 0.09, ach: 'race_row5', also: 'streak_3', blurb: 'All speed, no brakes. Sometimes crashes.', look: L('girl', 6, 'spacebuns', 10, 1, 'jersey', 6, { num: 99 }) },
  { id: 17, name: 'Racer Ray', title: 'The Regular', s: 5.8, at: { '1101': 6.3 }, fum: 0.08, wob: 0.07, ach: 'race_25', blurb: 'Races all day and never gets tired.', look: L('boy', 6, 'afro', 0, 1, 'jersey', 2, { num: 25 }) },
  { id: 7, name: 'Speedy Skye', title: 'The Blur', s: 6, at: { '333': 7.2, 'cyc': 5.2 }, fum: 0.08, wob: 0.07, ach: 's333_5', blurb: 'A blur at 3-3-3. Runs out of puff in the Cycle.', look: L('girl', 0, 'pixie', 11, 4, 'tee', 1, { acc: 'headband', accColor: 9 }) },
  { id: 18, name: 'Close-Call Cam', title: 'The Photo Finish', s: 6.2, fum: 0.05, wob: 0.08, ach: 'race_close3', blurb: 'It always comes down to the last cup.', look: L('boy', 0, 'mullet', 4, 3, 'tee', 5, { acc: 'headband', accColor: 9 }) },
  { id: 8, name: 'Cycle Cy', title: 'The Marathon Stacker', s: 6.4, at: { '333': 5.6, 'cyc': 7.6 }, fum: 0.06, wob: 0.06, ach: 'scyc_20', blurb: 'Never forgets a step of the Cycle.', look: L('boy', 7, 'dreads', 0, 1, 'hoodie', 12, { acc: 'cap', accColor: 7 }) },
  { id: 19, name: 'Iron Ivy', title: 'The Hard Worker', s: 6.7, at: { 'cyc': 7 }, fum: 0.03, wob: 0.05, ach: 'runs_100', blurb: 'Practised while you were sleeping.', look: L('girl', 4, 'sidetail', 2, 5, 'jersey', 10, { num: 10 }) },
  { id: 9, name: 'Blitz', title: 'The Lightning Rod', s: 7, fum: 0.07, wob: 0.07, ach: 'bot_5', blurb: 'Done before the thunder.', look: L('boy', 1, 'spiky', 6, 4, 'jersey', 1, { num: 88 }) },
  { id: 20, name: 'Comet Kai', title: 'The Unstoppable', s: 7.2, fum: 0.05, wob: 0.05, ach: 'race_row10', blurb: 'Once Kai gets going, look out.', look: L('boy', 3, 'mohawk', 11, 4, 'hoodie', 6) },
  { id: 10, name: 'Titan Tia', title: 'The Unbreakable', s: 7.5, fum: 0, wob: 0.03, ach: 'clean_20', blurb: 'Never drops a cup. Ever.', look: L('girl', 5, 'braids', 0, 0, 'jersey', 5, { acc: 'headband', accColor: 3, num: 1 }) },
  { id: 21, name: 'Shadow Shay', title: 'The Silent One', s: 7.7, fum: 0.03, wob: 0.05, ach: 'bot_12', blurb: 'No sound. No mistakes. Gone.', look: L('girl', 5, 'bob', 0, 5, 'hoodie', 8, { acc: 'beanie', accColor: 8 }) },
  { id: 11, name: 'ZAP-9000', title: 'The Stacking Machine', s: 8, fum: 0.03, wob: 0.03, ach: 's363_6', robot: '#ff3d71', blurb: 'Half machine, all speed.' },
  { id: 12, name: 'Overlord Orion', title: 'The Overlord', s: 8.6, fum: 0.04, wob: 0.05, ach: 'beat_zap', blurb: 'Rules the stacking table. Almost unbeatable.', look: L('boy', 4, 'undercut', 14, 5, 'hoodie', 8, { glasses: 'sun' }) },
  { id: 13, name: 'NOVA', title: 'The Singularity', s: 9.3, fum: 0.02, wob: 0.03, ach: 'beat_orion', robot: '#39e6ff', blurb: 'Faster than light. Nearly.' },
  { id: 14, name: 'Alpha Rizzler', title: 'The Ultimate Boss', s: 10, fum: 0.05, wob: 0.05, ach: 'alpha_ready', blurb: 'Max speed in every pattern. Zero mercy.', look: L('boy', 2, 'quiff', 6, 4, 'hoodie', 8, { glasses: 'sun', acc: 'crown', accColor: 5 }) }
];
export const botById = id => BOTS.find(b => b.id === id) || null;
export const botUnlocked = (b, ach) => !b.ach || !!ach[b.ach] || !!(b.also && ach[b.also]);
/* usual time in seconds for skill 1, 2, ... 10 in each pattern. Skill 10 is Alpha Rizzler: 3 seconds in 3-3-3 (Jeff's pick), everyone else slower. */
export const BOT_TIMES = {
  '333': [38, 25, 17, 12, 9, 7, 5.6, 4.5, 3.7, 3],
  '363': [48, 32, 22, 15.5, 11.7, 9.2, 7.4, 6, 4.9, 4],
  '66': [46, 31, 21, 15, 11.3, 8.9, 7.1, 5.8, 4.75, 3.9],
  '1101': [50, 33, 23, 16, 12.2, 9.6, 7.7, 6.2, 5.1, 4.2],
  'cyc': [120, 80, 55, 40, 31, 25, 20.5, 17, 14, 11.5]
};
export function botUsual(b, f) {   // ms
  const t = BOT_TIMES[f]; if (!t) return null;
  const s = (b.at && b.at[f] || b.s) - 1, i = Math.min(8, Math.floor(s));
  return Math.round(1000 * (t[i] + (t[i + 1] - t[i]) * (s - i)));
}
/* One race. The time comes from the run's own id, so the phone (even offline) and the server always get the same one.
   Only + - * / here: every browser gives the same answer. drop = ms lost to a dropped cup. */
export function botRace(b, f, rid) {
  const usual = botUsual(b, f); if (!usual) return null;
  let h = 2166136261; for (const c of b.id + ':' + f + ':' + rid) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rand = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clean = usual * (1 + b.wob * (rand() + rand() - 1) * 2);
  const drop = rand() < b.fum ? Math.round(clean * (0.12 + 0.2 * rand())) : 0;
  return { ms: Math.round(clean) + drop, drop };
}
/* XP: a bonus the first time each bot is beaten, a little for every win after that */
export const XP_WIN = 5;
export const botXp = b => 20 * Math.round(b.s);

/* ---------- games: tournament cups, boss battles, Survival ----------
   A game is a chain of runs that carry the same game id. gameStep() moves it on by one run; the phone (even offline) and the server both use it, so they always agree.
   A game: { k: 'cup' | 'boss' | 'surv', c: cup id or boss bot id, id, f, w: races won, l: races lost, over, won }. Cup ids and boss bot ids are permanent. */
export const CUPS = [
  { id: 'bronze', name: 'Bronze Cup', icon: '🥉', bots: [1, 2, 3, 4] },
  { id: 'silver', name: 'Silver Cup', icon: '🥈', bots: [15, 16, 6, 17], needs: 'bronze' },
  { id: 'gold', name: 'Gold Cup', icon: '🥇', bots: [18, 19, 20, 21], needs: 'silver' },
  { id: 'alpha', name: 'Alpha Cup', icon: '🏆', bots: [11, 12, 13, 14], needs: 'gold' }
];
export const cupById = id => CUPS.find(c => c.id === id) || null;
export const cupOpen = (c, st) => !c.needs || !!(st.cups && st.cups[c.needs]);
export const BOSSES = [10, 11, 12, 13, 14];
export const bossNeed = id => id === 14 ? 3 : 2;   // wins it takes: best of 5 for Alpha Rizzler, best of 3 for the others
/* Survival: the time to beat for each round, 12% less every time. Starts at the second-slowest bot's time. */
export const survMs = (f, round) => Math.round(1000 * BOT_TIMES[f][1] * 0.88 ** (round - 1) / 10) * 10;
export const newGame = (k, c, id, f) => ({ k, c, id, f, w: 0, l: 0, over: false, won: false });
export const gameOk = (k, c, f) => BOARD_FORMATS.includes(f) && (k === 'cup' ? !!cupById(c) : k === 'boss' ? BOSSES.includes(c) : k === 'surv');
/* who (or what time) is next: { bot, ms, drop } */
export function gameFoe(g, rid) {
  if (g.k === 'surv') return { bot: null, ms: survMs(g.f, g.w + 1), drop: 0 };
  const bot = botById(g.k === 'cup' ? cupById(g.c).bots[Math.min(3, g.w)] : g.c);
  return Object.assign({ bot }, botRace(bot, g.f, rid));
}
/* x: { rid, ms (with any +2), dnf, ok (counts: not too fast) } */
export function gameStep(g, x) {
  if (g.over || (!x.ok && !x.dnf)) return g;
  const won = !x.dnf && x.ms <= gameFoe(g, x.rid).ms, n = Object.assign({}, g);
  if (won) n.w++; else n.l++;
  if (g.k === 'cup') { n.won = n.w >= 4; n.over = n.won || n.l > 0; }
  else if (g.k === 'boss') { n.won = n.w >= bossNeed(g.c); n.over = n.won || n.l >= bossNeed(g.c); }
  else n.over = n.l > 0;
  return n;
}

/* ---------- daily challenge ----------
   The day (YYYY-MM-DD on the player's phone) decides the goal, so everyone has the same one. Missing a day costs nothing. */
export const XP_DAILY = 75, XP_AGAIN = 20;   // XP_AGAIN: winning a cup, boss battle or friend's challenge (the first time also earns a trophy)
const DAILY_BOTS = [2, 3, 4, 15, 5, 16, 6, 17];
export const dayNo = day => Math.round(Date.parse(day + 'T12:00:00Z') / 86400000 - 0.5);
export function dailyFor(day) {
  const d = dayNo(day), kind = d % 5, wk = Math.floor(d / 5), f = BOARD_FORMATS[(d + wk) % 5];
  const nm = FORMATS.find(x => x.id === f).name;
  if (kind === 0) { const bot = botById(DAILY_BOTS[(wk * 3) % 8]); return { kind: 'bot', f, bot: bot.id, n: 1, icon: '🤖', text: 'Beat ' + bot.name + ' in ' + nm }; }
  if (kind === 1) return { kind: 'runs', f, n: 8, icon: '🥤', text: 'Finish 8 runs of ' + nm };
  if (kind === 2) { const t = Math.round(BOT_TIMES[f][2 + wk % 2] * 1.05); return { kind: 'clean', f, n: 3, t: t * 1000, icon: '✨', text: '3 clean ' + nm + ' runs under ' + t + ' seconds' }; }
  if (kind === 3) return { kind: 'wins', f, n: 3, icon: '🏁', text: 'Win 3 bot races in ' + nm };
  return { kind: 'mix', f: '333', n: 3, icon: '🧩', text: 'Finish a run in 3 different patterns' };
}
export const newDaily = day => ({ day, n: 0, parts: [], done: false });
/* x: { f, ms (with any +2), pen, dnf, ok, bot (id or 0), won } */
export function dailyStep(d, x) {
  const G = dailyFor(d.day); if (d.done || !x.ok) return d;
  const n = Object.assign({}, d);
  if (G.kind === 'mix') { if (d.parts.includes(x.f)) return d; n.parts = d.parts.concat(x.f); n.n = n.parts.length; }
  else {
    if (x.f !== G.f) return d;
    if (G.kind === 'bot' && !(x.won && x.bot === G.bot)) return d;
    if (G.kind === 'wins' && !(x.won && x.bot)) return d;
    if (G.kind === 'clean' && (x.pen || x.ms >= G.t)) return d;
    n.n++;
  }
  n.done = n.n >= G.n; return n;
}

/* ---------- gear: cup colours, table and win dance, opened by level. Ids are permanent. ---------- */
export const GEAR = {
  cups: [
    { id: 'classic', name: 'Classic', lv: 1, c: ['#ff3d84', '#39e6ff', '#ffd23f'] }, { id: 'ocean', name: 'Ocean', lv: 2, c: ['#1f7bff', '#19c5b5', '#9fe8ff'] },
    { id: 'lava', name: 'Lava', lv: 4, c: ['#ff3b2f', '#ff8a2b', '#ffd23f'] }, { id: 'jungle', name: 'Jungle', lv: 6, c: ['#2e9a58', '#8fe03a', '#c98a4a'] },
    { id: 'candy', name: 'Candy', lv: 8, c: ['#ff9ecf', '#fff3b0', '#b8a4ff'] }, { id: 'galaxy', name: 'Galaxy', lv: 11, c: ['#8c4dff', '#ff4fa3', '#4b5dff'] },
    { id: 'gold', name: 'Gold', lv: 15, c: ['#ffcf33', '#ffe58a', '#e0a100'] }, { id: 'neon', name: 'Neon', lv: 20, c: ['#39ff6a', '#ff2bd6', '#fff72b'] }],
  table: [
    { id: 'night', name: 'Night', lv: 1, c: ['#2e2668', '#4a3f94'] }, { id: 'wood', name: 'Wood', lv: 3, c: ['#9a5f33', '#6b3f1f'] }, { id: 'grass', name: 'Grass', lv: 5, c: ['#3fae4c', '#256b2f'] },
    { id: 'ice', name: 'Ice', lv: 7, c: ['#bdefff', '#6fc3e6'] }, { id: 'stage', name: 'Stage', lv: 10, c: ['#d3154f', '#ffd23f'] }, { id: 'gold', name: 'Gold', lv: 14, c: ['#ffcf33', '#a87600'] }],
  dance: [
    { id: 'cheer', name: 'Cheer', lv: 1 }, { id: 'bounce', name: 'Bounce', lv: 2 }, { id: 'wiggle', name: 'Wiggle', lv: 4 }, { id: 'spin', name: 'Spin', lv: 6 },
    { id: 'robot', name: 'Robot', lv: 9 }, { id: 'flip', name: 'Flip', lv: 12 }]
};
export const gearItem = (kind, id) => GEAR[kind].find(x => x.id === id) || GEAR[kind][0];
export const cleanGear = (g, level) => { const o = {}; for (const k of Object.keys(GEAR)) { const it = GEAR[k].find(x => x.id === (g && g[k])); if (it && it.lv <= level) o[k] = it.id; } return o; };
export const gearAt = level => Object.keys(GEAR).flatMap(k => GEAR[k].filter(x => x.lv === level).map(x => x.name + ' ' + (k === 'cups' ? 'cups' : k)));
export const CHAL_TRIES = 3;
